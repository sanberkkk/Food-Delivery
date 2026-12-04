package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.catalog.CatalogRepository.Dish;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.geo.HubRepository.Hub;
import com.yemekkapimda.api.planning.OptimizerDtos.AssignmentOut;
import com.yemekkapimda.api.planning.OptimizerDtos.DayResult;
import com.yemekkapimda.api.planning.OptimizerDtos.DishIn;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuConstraints;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuItem;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveResponse;
import com.yemekkapimda.api.planning.OptimizerDtos.UserIn;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.user.UserRepository.User;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Hub başına optimizasyon işleri. Kuyruk = optimization_job tablosu.
 * İşler idempotenttir: aynı (hafta, hub) için yeniden çalıştırmak öncekinin üzerine yazar.
 */
@Service
public class OptimizationJobService {
    private static final Logger log = LoggerFactory.getLogger(OptimizationJobService.class);
    public static final int DAYS = 5;

    public record Job(long id, String weekId, String hubId, int attempts) {
    }

    private final JdbcClient jdbc;
    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate tx;
    private final CatalogRepository catalog;
    private final HubRepository hubs;
    private final UserRepository users;
    private final HubAssignmentService assignment;
    private final WeekService weeks;
    private final OptimizerClient optimizer;
    private final AppProperties props;
    private final ObjectMapper json;

    public OptimizationJobService(JdbcClient jdbc, JdbcTemplate jdbcTemplate, TransactionTemplate tx,
                                  CatalogRepository catalog, HubRepository hubs, UserRepository users,
                                  HubAssignmentService assignment, WeekService weeks, OptimizerClient optimizer,
                                  AppProperties props, ObjectMapper json) {
        this.jdbc = jdbc;
        this.jdbcTemplate = jdbcTemplate;
        this.tx = tx;
        this.catalog = catalog;
        this.hubs = hubs;
        this.users = users;
        this.assignment = assignment;
        this.weeks = weeks;
        this.optimizer = optimizer;
        this.props = props;
        this.json = json;
    }

    /** Cut-off: tercihleri kilitle, kullanıcıları hub'lara dağıt, hub başına iş kuyruğa ekle. */
    @Transactional
    public int lockAndEnqueue(String weekId, String actor) {
        weeks.transition(weekId, WeekStatus.LOCKED, actor, "tercihler kilitlendi");
        Map<String, List<User>> byHub = assignment.assignForWeek(weekId);
        jdbc.sql("delete from week_batch_approval where week_id = :w").param("w", weekId).update();
        jdbc.sql("delete from meal_assignment where week_id = :w").param("w", weekId).update();
        jdbc.sql("delete from menu_day where week_id = :w").param("w", weekId).update();
        jdbc.sql("delete from optimization_job where week_id = :w").param("w", weekId).update();
        int n = 0;
        for (Map.Entry<String, List<User>> e : byHub.entrySet()) {
            if (e.getValue().isEmpty()) {
                continue;
            }
            jdbc.sql("insert into optimization_job (week_id, hub_id) values (:w, :h)")
                    .param("w", weekId).param("h", e.getKey()).update();
            n++;
        }
        if (n == 0) {
            weeks.transition(weekId, WeekStatus.OPTIMIZED, "system", "atanacak kullanıcı yok");
        }
        return n;
    }

    /** Kuyruktan bir iş al (birden çok API örneği güvenle paralel çalışır). */
    @Transactional
    public Optional<Job> claim(String workerId) {
        return jdbc.sql("""
                        update optimization_job
                           set status = 'RUNNING', attempts = attempts + 1, locked_by = :me, locked_at = now()
                         where id = (select id from optimization_job
                                      where status = 'QUEUED' and run_after <= now()
                                      order by id for update skip locked limit 1)
                        returning id, week_id, hub_id, attempts""")
                .param("me", workerId)
                .query((rs, i) -> new Job(rs.getLong("id"), rs.getString("week_id"), rs.getString("hub_id"),
                        rs.getInt("attempts")))
                .optional();
    }

    /** Çöken worker'ın bıraktığı işleri geri kuyruğa al. */
    public int reapStale() {
        return jdbc.sql("""
                        update optimization_job set status = 'QUEUED', locked_by = null
                         where status = 'RUNNING' and locked_at < now() - interval '5 minutes'""")
                .update();
    }

    public void requeue(long jobId) {
        jdbc.sql("update optimization_job set status = 'QUEUED', attempts = greatest(attempts - 1, 0) where id = :id")
                .param("id", jobId).update();
    }

    /** İşi çalıştır: veri hazırla → optimizer → bağımsız doğrulama → tek işlemde yaz. */
    public void process(Job job) {
        long t0 = System.currentTimeMillis();
        try {
            Hub hub = hubs.hub(job.hubId());
            Map<String, List<Integer>> schedules = new HashMap<>();
            jdbc.sql("select user_id, scheduled_days from hub_assignment where week_id = :w and hub_id = :h")
                    .param("w", job.weekId()).param("h", job.hubId())
                    .query(rs -> {
                        Integer[] days = (Integer[]) rs.getArray("scheduled_days").getArray();
                        schedules.put(rs.getString("user_id"), List.of(days));
                    });
            Set<String> wanted = schedules.keySet();
            List<User> hubUsers = users.all().stream().filter(u -> wanted.contains(u.id())).toList();
            List<Dish> dishes = catalog.dishes();

            // Takma adlandırma: optimizer gerçek kimlik görmez.
            Map<String, String> refToUser = new LinkedHashMap<>();
            List<UserIn> in = new ArrayList<>();
            for (int i = 0; i < hubUsers.size(); i++) {
                User u = hubUsers.get(i);
                String ref = "p" + i;
                refToUser.put(ref, u.id());
                Map<String, Integer> scores = new HashMap<>();
                for (Dish d : dishes) {
                    scores.put(d.id(), Scoring.score(u.likes(), d));
                }
                in.add(new UserIn(ref, u.allergies(), u.severe(), scores, schedules.get(u.id())));
            }
            SolveRequest req = new SolveRequest(hub.id(), job.weekId(),
                    dishes.stream().map(d -> new DishIn(d.id(), new ArrayList<>(d.allergens()))).toList(),
                    new ArrayList<>(hub.allergenFlags()), in,
                    new MenuConstraints(DAYS, hub.maxDailyDishes(), hub.maxWeekMenu(), hub.minBatch(),
                            hub.dailyCapacity(), null, props.maxRepeat(), props.varietyPenalty(), Scoring.NEUTRAL),
                    props.optimizerTimeLimitSec(), props.optimizerWorkers(), true);

            SolveResponse res = optimizer.solve(req);
            if (res == null) {
                throw new IllegalStateException("optimizer boş yanıt döndü");
            }

            // Spring tarafında bağımsız güvenlik doğrulaması.
            Map<String, SafetyValidator.UserFacts> facts = new HashMap<>();
            hubUsers.forEach(u -> facts.put(u.id(), new SafetyValidator.UserFacts(u.allergies(), u.severe())));
            Map<String, Set<String>> dishAllergens = new HashMap<>();
            dishes.forEach(d -> dishAllergens.put(d.id(), d.allergens()));
            List<SafetyValidator.Meal> meals = new ArrayList<>();
            for (AssignmentOut a : res.assignments()) {
                String userId = refToUser.get(a.ref());
                meals.add(new SafetyValidator.Meal(userId == null ? a.ref() : userId, a.day(), a.dishId()));
            }
            Set<String> expected = new HashSet<>(refToUser.values());
            res.unassignable().forEach(x -> expected.remove(refToUser.get(x.ref())));
            List<String> errors = SafetyValidator.check(meals, facts, dishAllergens, hub.allergenFlags(), expected, DAYS, schedules);
            if (!errors.isEmpty() || "FAILED".equals(res.status())) {
                throw new IllegalStateException("Doğrulama başarısız, menü yayınlanmadı: "
                        + String.join("; ", errors.subList(0, Math.min(5, errors.size()))));
            }

            tx.executeWithoutResult(status -> persist(job, hub, res, refToUser));
            log.info("job={} hub={} users={} status={} {}ms", job.id(), hub.id(), hubUsers.size(), res.status(),
                    System.currentTimeMillis() - t0);
        } catch (RuntimeException e) {
            fail(job, e);
        }
        completeWeekIfDone(job.weekId());
    }

    private void persist(Job job, Hub hub, SolveResponse res, Map<String, String> refToUser) {
        jdbc.sql("delete from week_batch_approval where week_id = :w").param("w", job.weekId()).update();
        jdbc.sql("delete from menu_day where week_id = :w and hub_id = :h")
                .param("w", job.weekId()).param("h", hub.id()).update();
        jdbc.sql("delete from meal_assignment where week_id = :w and hub_id = :h")
                .param("w", job.weekId()).param("h", hub.id()).update();
        List<Object[]> menuRows = new ArrayList<>();
        for (DayResult d : res.days()) {
            for (MenuItem m : d.menu()) {
                menuRows.add(new Object[]{job.weekId(), hub.id(), d.day(), m.dishId(), m.portions(),
                        d.solver() == null ? null : d.solver().status()});
            }
        }
        jdbcTemplate.batchUpdate("""
                insert into menu_day (week_id, hub_id, day, dish_id, portions, solver_status)
                values (?, ?, ?, ?, ?, ?)""", menuRows);
        Map<Integer, Boolean> fallbackDays = new HashMap<>();
        for (DayResult d : res.days()) {
            fallbackDays.put(d.day(), d.solver() != null && d.solver().fallback());
        }
        List<Object[]> mealRows = new ArrayList<>();
        for (AssignmentOut a : res.assignments()) {
            String source = Boolean.TRUE.equals(fallbackDays.get(a.day())) ? "GREEDY" : "OPTIMIZER";
            mealRows.add(new Object[]{job.weekId(), refToUser.get(a.ref()), a.day(), hub.id(), a.dishId(), a.score(),
                    source});
        }
        jdbcTemplate.batchUpdate("""
                insert into meal_assignment (week_id, user_id, day, hub_id, dish_id, score, source)
                values (?, ?, ?, ?, ?, ?, ?)""", mealRows);
        // Optimizer'ın atayamadıkları (ör. yemek bulunamadı) hub_assignment'ta işaretlenir.
        res.unassignable().forEach(x -> jdbc.sql("""
                        update hub_assignment set reason = :r where week_id = :w and user_id = :u""")
                .param("r", "OPTIMIZER_" + x.reason()).param("w", job.weekId()).param("u", refToUser.get(x.ref()))
                .update());
        jdbc.sql("""
                        update optimization_job
                           set status = 'DONE', result_status = :rs, stats = cast(:stats as jsonb),
                               validation = cast(:val as jsonb), last_error = null, finished_at = now()
                         where id = :id""")
                .param("rs", res.status()).param("stats", toJson(res.stats())).param("val", toJson(res.validation()))
                .param("id", job.id())
                .update();
    }

    private void fail(Job job, RuntimeException e) {
        boolean retry = job.attempts() < props.jobMaxAttempts();
        log.warn("job={} hub={} attempt={} hata: {}", job.id(), job.hubId(), job.attempts(), e.toString());
        // Üstel geri çekilme: 10 sn, 20 sn, 40 sn ...
        long backoffSec = 10L * (1L << Math.max(0, job.attempts() - 1));
        jdbc.sql("""
                        update optimization_job
                           set status = :st, last_error = :err, locked_by = null,
                               run_after = now() + make_interval(secs => :backoff),
                               finished_at = case when :st = 'FAILED' then now() else null end
                         where id = :id""")
                .param("st", retry ? "QUEUED" : "FAILED")
                .param("err", e.getMessage() == null ? e.toString() : e.getMessage())
                .param("backoff", (double) backoffSec)
                .param("id", job.id())
                .update();
    }

    private void completeWeekIfDone(String weekId) {
        long open = jdbc.sql("select count(*) from optimization_job where week_id = :w and status <> 'DONE'")
                .param("w", weekId).query(Long.class).single();
        if (open > 0) {
            return;
        }
        try {
            if (weeks.get(weekId).status() == WeekStatus.LOCKED) {
                weeks.transition(weekId, WeekStatus.OPTIMIZED, "system", "tüm hub menüleri hazır");
            }
        } catch (ApiException e) {
            // Başka bir iş aynı anda geçişi yaptı (iyimser kilit) — sorun değil.
            log.debug("hafta tamamlama yarışı: {}", e.getMessage());
        }
    }

    /** Başarısız işleri yeniden kuyruğa al (operasyon ekranından). */
    public int retryFailed(String weekId) {
        return jdbc.sql("""
                        update optimization_job set status = 'QUEUED', attempts = 0, run_after = now(), last_error = null
                         where week_id = :w and status = 'FAILED'""")
                .param("w", weekId).update();
    }

    private String toJson(Object o) {
        try {
            return json.writeValueAsString(o);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
