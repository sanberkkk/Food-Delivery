package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.catalog.CatalogRepository.Dish;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.geo.HubRepository.Hub;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.user.UserRepository.User;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * Değişim penceresi: kullanıcı yalnızca kendi hub'ının o günkü menüsündeki güvenli yemekler
 * arasında geçiş yapar. Çeşit sayısı değişmez; porsiyonlar yer değiştirir.
 * Kurallar: hedef yemek kapasiteyi aşamaz, kaynak yemek minimum partinin altına düşemez.
 */
@Service
public class SwapService {
    private final JdbcClient jdbc;
    private final WeekService weeks;
    private final UserRepository users;
    private final HubRepository hubs;
    private final CatalogRepository catalog;

    public SwapService(JdbcClient jdbc, WeekService weeks, UserRepository users, HubRepository hubs,
                       CatalogRepository catalog) {
        this.jdbc = jdbc;
        this.weeks = weeks;
        this.users = users;
        this.hubs = hubs;
        this.catalog = catalog;
    }

    @Transactional
    public void swap(String weekId, String userId, int day, String dishId) {
        jdbc.sql("select id from week where id = :w for update").param("w", weekId)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("hafta"));
        WeekService.Week week = weeks.get(weekId);
        if (!week.status().swapsAllowed()) {
            throw ApiException.conflict("SWAP_WINDOW_CLOSED",
                    "Değişim yalnızca menü hazır (OPTIMIZED) iken yapılabilir; şu an: " + week.status());
        }
        java.util.List<Map<String, Object>> rows = jdbc.sql("""
                        select hub_id, dish_id from meal_assignment
                        where week_id = :w and user_id = :u and day = :d for update""")
                .param("w", weekId).param("u", userId).param("d", day)
                .query().listOfRows();
        if (rows.isEmpty()) {
            throw ApiException.notFound("bu gün için atama");
        }
        Map<String, Object> current = rows.get(0);
        String hubId = (String) current.get("hub_id");
        String fromDish = (String) current.get("dish_id");
        if (fromDish.equals(dishId)) {
            return;
        }
        Hub hub = hubs.hub(hubId);
        // İlgili menü satırlarını kilitle (eşzamanlı değişimlerde porsiyon sayısı tutarlı kalsın).
        Map<String, Integer> portions = new java.util.HashMap<>();
        jdbc.sql("""
                        select dish_id, portions from menu_day
                        where week_id = :w and hub_id = :h and day = :d for update""")
                .param("w", weekId).param("h", hubId).param("d", day)
                .query(rs -> {
                    portions.put(rs.getString("dish_id"), rs.getInt("portions"));
                });
        if (!portions.containsKey(dishId)) {
            throw ApiException.conflict("NOT_ON_MENU", "Bu yemek o gün hub menüsünde yok; çeşit eklenemez");
        }
        User u = users.get(userId);
        Dish dish = catalog.dishes().stream().filter(d -> d.id().equals(dishId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("yemek " + dishId));
        if (!Scoring.dishSafe(dish.allergens(), u.allergies())) {
            throw ApiException.conflict("ALLERGEN", "Bu yemek alerjen içeriyor");
        }
        if (portions.get(dishId) + 1 > hub.dailyCapacity()) {
            throw ApiException.conflict("CAPACITY", "Bu yemeğin kapasitesi dolu");
        }
        if (portions.get(fromDish) - 1 < hub.minBatch()) {
            throw ApiException.conflict("MIN_BATCH",
                    "Mevcut yemeğin partisi " + hub.minBatch() + " porsiyonun altına düşer; değişim yapılamıyor");
        }
        jdbc.sql("""
                        update menu_day set portions = portions + :delta
                        where week_id = :w and hub_id = :h and day = :d and dish_id = :dish""")
                .param("delta", -1).param("w", weekId).param("h", hubId).param("d", day).param("dish", fromDish)
                .update();
        jdbc.sql("""
                        update menu_day set portions = portions + :delta
                        where week_id = :w and hub_id = :h and day = :d and dish_id = :dish""")
                .param("delta", 1).param("w", weekId).param("h", hubId).param("d", day).param("dish", dishId)
                .update();
        jdbc.sql("""
                        update meal_assignment set dish_id = :dish, score = :score, source = 'SWAP', updated_at = now()
                        where week_id = :w and user_id = :u and day = :d""")
                .param("dish", dishId).param("score", Scoring.score(u.likes(), dish))
                .param("w", weekId).param("u", userId).param("d", day)
                .update();
    }
}
