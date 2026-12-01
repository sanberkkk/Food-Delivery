package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.catalog.CatalogRepository.Dish;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.geo.HubRepository.Hub;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.user.UserRepository.User;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekService.Week;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Okuma modelleri: kullanıcı menüsü, mutfak üretim listesi, operasyon ekranı, özet. */
@Service
public class PlanQueryService {
    private static final String[] DAY_NAMES = {"Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"};
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM", Locale.forLanguageTag("tr"));

    public record DayLabel(int day, String name, String date) {
    }

    public record DishOption(String dishId, String name, int portions, boolean safe, List<String> allergens) {
    }

    public record AssignedDish(String dishId, String name, int score, String source) {
    }

    public record UserDay(DayLabel day, AssignedDish assigned, List<DishOption> options) {
    }

    public record UserMenu(String weekId, String weekLabel, String status, String userId, String userName,
                           String hubId, String hubName, String hubReason, List<UserDay> days) {
    }

    public record KitchenItem(String dishId, String name, int portions, List<String> allergens) {
    }

    public record KitchenDay(DayLabel day, List<KitchenItem> items, int total) {
    }

    public record KitchenHub(String hubId, String name, String neighborhood, int dailyCapacity, int users,
                             List<String> allergenFlags, List<KitchenDay> days, List<String> weekMenu) {
    }

    public record JobView(long id, String hubId, String status, int attempts, String resultStatus, JsonNode stats,
                          JsonNode validation, String lastError, OffsetDateTime finishedAt) {
    }

    /** Minimum partinin altında kalan yemek. Onay olmadan hafta CONFIRMED olamaz. */
    public record ShortBatch(String hubId, String hubName, int day, String dayName, String date, String dishId,
                             String dishName, int portions, int minBatch) {
    }

    private final JdbcClient jdbc;
    private final WeekService weeks;
    private final CatalogRepository catalog;
    private final HubRepository hubs;
    private final UserRepository users;
    private final ObjectMapper json;

    public PlanQueryService(JdbcClient jdbc, WeekService weeks, CatalogRepository catalog, HubRepository hubs,
                            UserRepository users, ObjectMapper json) {
        this.jdbc = jdbc;
        this.weeks = weeks;
        this.catalog = catalog;
        this.hubs = hubs;
        this.users = users;
        this.json = json;
    }

    public static DayLabel label(LocalDate start, int day) {
        return new DayLabel(day, DAY_NAMES[day], start.plusDays(day).format(DATE));
    }

    public UserMenu userMenu(String weekId, String userId) {
        Week week = weeks.get(weekId);
        User user = users.get(userId);
        Map<String, Dish> dishes = catalog.dishes().stream().collect(Collectors.toMap(Dish::id, Function.identity()));
        List<Map<String, Object>> ha = jdbc.sql("""
                        select hub_id, reason from hub_assignment where week_id = :w and user_id = :u""")
                .param("w", weekId).param("u", userId).query().listOfRows();
        String hubId = ha.isEmpty() ? null : (String) ha.get(0).get("hub_id");
        String reason = ha.isEmpty() ? null : (String) ha.get(0).get("reason");
        Hub hub = hubId == null ? null : hubs.hub(hubId);

        Map<Integer, AssignedDish> assigned = new HashMap<>();
        jdbc.sql("select day, dish_id, score, source from meal_assignment where week_id = :w and user_id = :u")
                .param("w", weekId).param("u", userId)
                .query(rs -> {
                    Dish d = dishes.get(rs.getString("dish_id"));
                    assigned.put(rs.getInt("day"), new AssignedDish(rs.getString("dish_id"),
                            d == null ? rs.getString("dish_id") : d.name(), rs.getInt("score"), rs.getString("source")));
                });
        Map<Integer, List<DishOption>> options = new HashMap<>();
        if (hubId != null) {
            jdbc.sql("select day, dish_id, portions from menu_day where week_id = :w and hub_id = :h order by portions desc")
                    .param("w", weekId).param("h", hubId)
                    .query(rs -> {
                        Dish d = dishes.get(rs.getString("dish_id"));
                        options.computeIfAbsent(rs.getInt("day"), k -> new ArrayList<>()).add(new DishOption(
                                d.id(), d.name(), rs.getInt("portions"),
                                Scoring.dishSafe(d.allergens(), user.allergies()), new ArrayList<>(d.allergens())));
                    });
        }
        List<UserDay> days = new ArrayList<>();
        for (int i = 0; i < OptimizationJobService.DAYS; i++) {
            days.add(new UserDay(label(week.startsOn(), i), assigned.get(i), options.getOrDefault(i, List.of())));
        }
        return new UserMenu(week.id(), week.label(), week.status().name(), user.id(), user.name(), hubId,
                hub == null ? null : hub.name(), reason, days);
    }

    public List<KitchenHub> kitchen(String weekId) {
        Week week = weeks.get(weekId);
        Map<String, Dish> dishes = catalog.dishes().stream().collect(Collectors.toMap(Dish::id, Function.identity()));
        Map<String, Map<Integer, List<KitchenItem>>> rows = new LinkedHashMap<>();
        jdbc.sql("""
                        select hub_id, day, dish_id, portions from menu_day
                        where week_id = :w and portions > 0 order by hub_id, day, portions desc""")
                .param("w", weekId)
                .query(rs -> {
                    Dish d = dishes.get(rs.getString("dish_id"));
                    rows.computeIfAbsent(rs.getString("hub_id"), k -> new HashMap<>())
                            .computeIfAbsent(rs.getInt("day"), k -> new ArrayList<>())
                            .add(new KitchenItem(d.id(), d.name(), rs.getInt("portions"), new ArrayList<>(d.allergens())));
                });
        Map<String, Long> userCounts = new HashMap<>();
        jdbc.sql("select hub_id, count(*) n from hub_assignment where week_id = :w and hub_id is not null group by hub_id")
                .param("w", weekId)
                .query(rs -> {
                    userCounts.put(rs.getString("hub_id"), rs.getLong("n"));
                });
        List<KitchenHub> out = new ArrayList<>();
        for (Hub h : hubs.activeHubs()) {
            Map<Integer, List<KitchenItem>> byDay = rows.getOrDefault(h.id(), Map.of());
            List<KitchenDay> days = new ArrayList<>();
            java.util.TreeSet<String> weekMenu = new java.util.TreeSet<>();
            for (int i = 0; i < OptimizationJobService.DAYS; i++) {
                List<KitchenItem> items = byDay.getOrDefault(i, List.of());
                items.forEach(it -> weekMenu.add(it.name()));
                days.add(new KitchenDay(label(week.startsOn(), i), items,
                        items.stream().mapToInt(KitchenItem::portions).sum()));
            }
            out.add(new KitchenHub(h.id(), h.name(), h.neighborhood(), h.dailyCapacity(),
                    userCounts.getOrDefault(h.id(), 0L).intValue(), new ArrayList<>(h.allergenFlags()), days,
                    new ArrayList<>(weekMenu)));
        }
        return out;
    }

    public List<JobView> jobs(String weekId) {
        return jdbc.sql("""
                        select id, hub_id, status, attempts, result_status, stats::text stats, validation::text validation,
                               last_error, finished_at
                        from optimization_job where week_id = :w order by hub_id""")
                .param("w", weekId)
                .query((rs, i) -> new JobView(rs.getLong("id"), rs.getString("hub_id"), rs.getString("status"),
                        rs.getInt("attempts"), rs.getString("result_status"), parse(rs.getString("stats")),
                        parse(rs.getString("validation")), rs.getString("last_error"),
                        rs.getObject("finished_at", OffsetDateTime.class)))
                .list();
    }

    public List<ShortBatch> shortBatches(String weekId) {
        return jdbc.sql("""
                        select m.hub_id, h.name hub_name, m.day, w.starts_on, m.dish_id, d.name dish_name,
                               m.portions, h.min_batch
                        from menu_day m
                                 join hub h on h.id = m.hub_id
                                 join dish d on d.id = m.dish_id
                                 join week w on w.id = m.week_id
                        where m.week_id = :w and m.portions > 0 and m.portions < h.min_batch
                        order by h.name, m.day, d.name""")
                .param("w", weekId)
                .query((rs, i) -> {
                    int day = rs.getInt("day");
                    DayLabel label = label(rs.getObject("starts_on", LocalDate.class), day);
                    return new ShortBatch(rs.getString("hub_id"), rs.getString("hub_name"), day, label.name(),
                            label.date(), rs.getString("dish_id"), rs.getString("dish_name"),
                            rs.getInt("portions"), rs.getInt("min_batch"));
                })
                .list();
    }

    public boolean batchApproved(String weekId) {
        Long n = jdbc.sql("select count(*) from week_batch_approval where week_id = :w")
                .param("w", weekId).query(Long.class).single();
        return n != null && n > 0;
    }

    /** Kısa parti varsa ve admin onaylamadıysa CONFIRMED geçişini durdurur. */
    public void requireBatchApprovalForConfirm(String weekId) {
        List<ShortBatch> shorts = shortBatches(weekId);
        if (shorts.isEmpty() || batchApproved(weekId)) {
            return;
        }
        throw ApiException.conflict("BATCH_APPROVAL_REQUIRED",
                shorts.size() + " yemek minimum partinin altında. Operasyon sayfasından onaylayın; "
                        + "onay olmadan hafta mutfağa gönderilemez.");
    }

    @Transactional
    public void approveShortBatches(String weekId, String actor) {
        Week w = weeks.get(weekId);
        if (w.status() != com.yemekkapimda.api.week.WeekStatus.OPTIMIZED) {
            throw ApiException.conflict("BATCH_APPROVAL_WINDOW", "Onay yalnızca menü hazırken verilebilir");
        }
        if (shortBatches(weekId).isEmpty()) {
            throw ApiException.badRequest("NOTHING_TO_APPROVE", "Minimum partinin altında yemek yok");
        }
        jdbc.sql("""
                        insert into week_batch_approval (week_id, actor) values (:w, :a)
                        on conflict (week_id) do update set actor = excluded.actor, approved_at = now()""")
                .param("w", weekId).param("a", actor).update();
    }

    public Map<String, Long> assignmentReasons(String weekId) {
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.sql("select reason, count(*) n from hub_assignment where week_id = :w group by reason order by n desc")
                .param("w", weekId)
                .query(rs -> {
                    out.put(rs.getString("reason"), rs.getLong("n"));
                });
        return out;
    }

    public Map<String, Object> overview() {
        Week week = weeks.current();
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> counts = jdbc.sql("""
                        select count(*) users,
                               count(*) filter (where source = 'SUBSCRIBER') subscribers,
                               count(*) filter (where source = 'WAITLIST') waitlist,
                               (select count(*) from hub where active) hubs,
                               (select count(*) from dish where active) dishes
                        from app_user""").query().singleRow();
        out.put("week", week);
        out.putAll(counts);
        out.put("mealsAssigned", jdbc.sql("select count(*) from meal_assignment where week_id = :w")
                .param("w", week.id()).query(Long.class).single());
        out.put("assignmentReasons", assignmentReasons(week.id()));
        return out;
    }

    private JsonNode parse(String s) {
        if (s == null) {
            return null;
        }
        try {
            return json.readTree(s);
        } catch (Exception e) {
            return null;
        }
    }

}
