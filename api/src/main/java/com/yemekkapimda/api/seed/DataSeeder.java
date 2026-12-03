package com.yemekkapimda.api.seed;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yemekkapimda.api.auth.DemoAccounts;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.user.ConsentRepository;
import com.yemekkapimda.api.user.ConsentTexts;
import com.yemekkapimda.api.geo.H3Service;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.week.WeekService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Boş veritabanına demo verisi yükler (scripts/seed-source ile üretilmiş istanbul.json).
 * Sağlık verisi yüklenirken şifrelenir; H3 hücreleri Java'da hesaplanır.
 */
@Component
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final JdbcClient jdbc;
    private final ObjectMapper json;
    private final H3Service h3;
    private final UserRepository users;
    private final WeekService weeks;
    private final AppProperties props;
    private final TransactionTemplate tx;
    private final DemoAccounts demoAccounts;
    private final ConsentRepository consents;

    public DataSeeder(JdbcClient jdbc, ObjectMapper json, H3Service h3, UserRepository users, WeekService weeks,
                      AppProperties props, TransactionTemplate tx, DemoAccounts demoAccounts,
                      ConsentRepository consents) {
        this.jdbc = jdbc;
        this.json = json;
        this.h3 = h3;
        this.users = users;
        this.weeks = weeks;
        this.props = props;
        this.tx = tx;
        this.demoAccounts = demoAccounts;
        this.consents = consents;
    }

    @Override
    public void run(ApplicationArguments args) {
        long n = jdbc.sql("select count(*) from allergen").query(Long.class).single();
        if (n == 0) {
            tx.executeWithoutResult(status -> seed());
        } else {
            // Veri zaten varsa (eski bir geliştirme veritabanı) yalnızca eksik demo hesaplarını ekle.
            tx.executeWithoutResult(status -> demoAccounts.ensure());
        }
    }

    /** Demo: tüm iş verisini sil ve yeniden yükle. */
    @Transactional
    public void reset() {
        jdbc.sql("""
                truncate table user_account, consent, subscription, meal_assignment, menu_day, optimization_job, hub_assignment,
                    week_batch_approval,
                    week_transition, week,
                    user_preference, user_health, app_user, hub_candidate, hub_allergen_flag, service_area, hub,
                    dish_ingredient, dish, ingredient_allergen, ingredient, allergen cascade""").update();
        // Hafta bölümleri (partition) default dışında kalanlar da boşaltıldı; tablolar kalabilir.
        seed();
    }

    @Transactional
    public void seed() {
        JsonNode root = read();
        for (JsonNode a : root.get("allergens")) {
            jdbc.sql("insert into allergen (id, name) values (:id, :name)")
                    .param("id", a.get("id").asText()).param("name", a.get("name").asText()).update();
        }
        for (JsonNode i : root.get("ingredients")) {
            jdbc.sql("insert into ingredient (id, name) values (:id, :name)")
                    .param("id", i.get("id").asText()).param("name", i.get("name").asText()).update();
            for (JsonNode a : i.get("allergens")) {
                jdbc.sql("insert into ingredient_allergen (ingredient_id, allergen_id) values (:i, :a)")
                        .param("i", i.get("id").asText()).param("a", a.asText()).update();
            }
        }
        for (JsonNode d : root.get("dishes")) {
            jdbc.sql("insert into dish (id, name, description, region) values (:id, :name, :desc, :region)")
                    .param("id", d.get("id").asText()).param("name", d.get("name").asText())
                    .param("desc", d.get("description").asText()).param("region", d.get("region").asText())
                    .update();
            for (JsonNode ing : d.get("ingredientIds")) {
                jdbc.sql("insert into dish_ingredient (dish_id, ingredient_id) values (:d, :i)")
                        .param("d", d.get("id").asText()).param("i", ing.asText()).update();
            }
        }
        for (JsonNode h : root.get("hubs")) {
            double lat = h.get("lat").asDouble();
            double lng = h.get("lng").asDouble();
            H3Service.Cells c = h3.cells(lat, lng);
            jdbc.sql("""
                            insert into hub (id, name, neighborhood, lat, lng, h3_r8, h3_r9, daily_capacity,
                                             max_daily_dishes, max_week_menu, min_batch, service_ring)
                            values (:id, :name, :nb, :lat, :lng, :r8, :r9, :cap, :maxd, :maxw, :minb, :ring)""")
                    .param("id", h.get("id").asText()).param("name", h.get("name").asText())
                    .param("nb", h.get("neighborhood").asText()).param("lat", lat).param("lng", lng)
                    .param("r8", c.r8()).param("r9", c.r9()).param("cap", h.get("dailyCapacity").asInt())
                    .param("maxd", h.get("maxDailyDishes").asInt()).param("maxw", h.path("maxWeekMenu").asInt(8))
                    .param("minb", h.path("minBatch").asInt(3)).param("ring", h.path("serviceRing").asInt(4))
                    .update();
            for (JsonNode f : h.get("allergenFlags")) {
                jdbc.sql("insert into hub_allergen_flag (hub_id, allergen_id) values (:h, :a)")
                        .param("h", h.get("id").asText()).param("a", f.asText()).update();
            }
            int ring = h.path("serviceRing").asInt(4);
            for (String cell : h3.disk(c.r8(), ring)) {
                jdbc.sql("insert into service_area (hub_id, h3_cell) values (:h, :c)")
                        .param("h", h.get("id").asText()).param("c", cell).update();
            }
        }
        for (JsonNode c : root.get("hubCandidates")) {
            H3Service.Cells cells = h3.cells(c.get("lat").asDouble(), c.get("lng").asDouble());
            jdbc.sql("""
                            insert into hub_candidate (id, name, neighborhood, lat, lng, h3_r8)
                            values (:id, :name, :nb, :lat, :lng, :r8)""")
                    .param("id", c.get("id").asText()).param("name", c.get("name").asText())
                    .param("nb", c.get("neighborhood").asText()).param("lat", c.get("lat").asDouble())
                    .param("lng", c.get("lng").asDouble()).param("r8", cells.r8())
                    .update();
        }
        int order = 0;
        for (JsonNode u : root.get("users")) {
            List<String> allergies = new ArrayList<>();
            u.get("allergies").forEach(a -> allergies.add(a.asText()));
            Map<String, Integer> likes = new LinkedHashMap<>();
            u.get("likes").fields().forEachRemaining(e -> likes.put(e.getKey(), e.getValue().asInt()));
            users.insert(u.get("id").asText(), u.get("name").asText(), u.get("neighborhood").asText(),
                    u.get("lat").asDouble(), u.get("lng").asDouble(), u.get("source").asText(), allergies,
                    u.get("severeAllergy").asBoolean(), likes);
            if (!allergies.isEmpty()) {
                // Sentetik kullanıcılar: alerjisi olanlar için rıza kaydı da tutulur (gerçekte kullanıcı onaylar).
                consents.record(u.get("id").asText(), ConsentTexts.HEALTH_DATA, ConsentTexts.HEALTH_DATA_CURRENT,
                        true, "seed");
            }
            // Kayıt sırası = kapasite önceliği; seed'de sabit ve deterministik olsun.
            jdbc.sql("update app_user set created_at = timestamp '2026-10-01 09:00' + make_interval(mins => :m) where id = :id")
                    .param("m", order++).param("id", u.get("id").asText()).update();
        }
        createUpcomingWeek();
        demoAccounts.ensure();
        log.info("Demo verisi yüklendi: {} kullanıcı", users.count());
    }

    /** Bir sonraki Pazartesi başlayan hafta; cut-off önceki Perşembe 23:59 (geçtiyse bir sonraki hafta). */
    void createUpcomingWeek() {
        ZoneId zone = ZoneId.of(props.zone());
        LocalDate today = LocalDate.now(zone);
        LocalDate monday = today.with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        OffsetDateTime cutoff = cutoffFor(monday, zone);
        if (!OffsetDateTime.now(zone).isBefore(cutoff)) {
            monday = monday.plusWeeks(1);
            cutoff = cutoffFor(monday, zone);
        }
        String id = String.format("%d-W%02d", monday.get(IsoFields.WEEK_BASED_YEAR),
                monday.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
        DateTimeFormatter month = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.forLanguageTag("tr"));
        LocalDate friday = monday.plusDays(4);
        String label = monday.getDayOfMonth() + "–" + friday.getDayOfMonth() + " " + friday.format(month);
        weeks.create(id, label, monday, cutoff);
    }

    static OffsetDateTime cutoffFor(LocalDate monday, ZoneId zone) {
        return monday.minusDays(4).atTime(LocalTime.of(23, 59)).atZone(zone).toOffsetDateTime();
    }

    private JsonNode read() {
        try (InputStream in = new ClassPathResource("seed/istanbul.json").getInputStream()) {
            return json.readTree(in);
        } catch (IOException e) {
            throw new IllegalStateException("seed/istanbul.json okunamadı", e);
        }
    }
}
