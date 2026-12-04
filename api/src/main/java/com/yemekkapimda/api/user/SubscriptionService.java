package com.yemekkapimda.api.user;

import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;

/**
 * Sabit haftalık abonelik takvimi. Ödeme entegrasyonu prototipte yok: durum (ACTIVE/UNPAID/CANCELED)
 * yalnızca okunur. Takvim, haftanın siparişleri oluşturulurken (Hafta 3) kullanılacak.
 */
@Service
public class SubscriptionService {

    public record Subscription(List<String> days, int mealsPerDay, String status, boolean editable) {
    }

    private final SubscriptionRepository subscriptions;
    private final WeekService weeks;
    private final JdbcClient jdbc;

    public SubscriptionService(SubscriptionRepository subscriptions, WeekService weeks, JdbcClient jdbc) {
        this.subscriptions = subscriptions;
        this.weeks = weeks;
        this.jdbc = jdbc;
    }

    public Subscription get(String userId) {
        SubscriptionRepository.Schedule s = subscriptions.get(userId);
        return new Subscription(s.days(), s.mealsPerDay(), status(userId), weeks.current().status().preferencesEditable());
    }

    @org.springframework.transaction.annotation.Transactional
    public Subscription save(String userId, List<String> days, int mealsPerDay) {
        String weekId = weeks.current().id();
        jdbc.sql("select id from week where id = :id for update").param("id", weekId).query(String.class).single();
        if (!weeks.get(weekId).status().preferencesEditable()) {
            throw ApiException.conflict("SUBSCRIPTION_LOCKED",
                    "Bu haftanın siparişleri kilitlendi; değişiklik bir sonraki haftanın tercih penceresinde yapılabilir");
        }
        validateDays(days);
        if (mealsPerDay != 1) {
            throw ApiException.badRequest("MEALS_PER_DAY_UNSUPPORTED", "Şimdilik günde yalnızca bir öğün destekleniyor");
        }
        subscriptions.save(userId, days, mealsPerDay);
        return get(userId);
    }

    static void validateDays(List<String> days) {
        if (days == null || days.isEmpty()) {
            throw ApiException.badRequest("INVALID_DAYS", "En az bir gün seçin");
        }
        if (new HashSet<>(days).size() != days.size()) {
            throw ApiException.badRequest("INVALID_DAYS", "Aynı gün iki kez seçilmiş");
        }
        for (String d : days) {
            if (!SubscriptionRepository.WEEKDAYS.contains(d)) {
                throw ApiException.badRequest("INVALID_DAYS", "Geçersiz gün: " + d + " (MON–FRI)");
            }
        }
    }

    private String status(String userId) {
        return jdbc.sql("select subscription_status from app_user where id = :id").param("id", userId)
                .query(String.class).optional().orElse("NONE");
    }
}
