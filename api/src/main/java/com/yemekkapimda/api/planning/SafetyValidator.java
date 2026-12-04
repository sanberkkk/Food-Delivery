package com.yemekkapimda.api.planning;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Savunma derinliği: optimizer kendi doğrulamasını yapsa da sonuç, Spring tarafında
 * optimizer'dan bağımsız bu kodla tekrar kontrol edilir. İhlal varsa menü yayınlanmaz.
 */
public final class SafetyValidator {

    public record Meal(String userId, int day, String dishId) {
    }

    public record UserFacts(List<String> allergies, boolean severe) {
    }

    private SafetyValidator() {
    }

    public static List<String> check(Collection<Meal> meals, Map<String, UserFacts> users,
                                     Map<String, Set<String>> dishAllergens, Set<String> hubFlags,
                                     Set<String> expectedUsers, int days) {
        return check(meals, users, dishAllergens, hubFlags, expectedUsers, days, Map.of());
    }

    public static List<String> check(Collection<Meal> meals, Map<String, UserFacts> users,
                                     Map<String, Set<String>> dishAllergens, Set<String> hubFlags,
                                     Set<String> expectedUsers, int days, Map<String, List<Integer>> schedules) {
        List<String> errors = new ArrayList<>();
        Map<String, Integer> perUserDay = new HashMap<>();
        for (Meal m : meals) {
            UserFacts u = users.get(m.userId());
            Set<String> da = dishAllergens.get(m.dishId());
            if (u == null) {
                errors.add("bilinmeyen kullanıcı " + m.userId());
                continue;
            }
            if (da == null) {
                errors.add("bilinmeyen yemek " + m.dishId());
                continue;
            }
            if (!Scoring.dishSafe(da, u.allergies())) {
                errors.add("ALERJEN: " + m.userId() + " gün " + m.day() + " " + m.dishId());
            }
            if (!Scoring.hubSafe(hubFlags, u.allergies(), u.severe())) {
                errors.add("CAPRAZ_BULASMA: " + m.userId());
            }
            if (m.day() < 0 || m.day() >= days || (schedules.containsKey(m.userId()) && !schedules.get(m.userId()).contains(m.day()))) {
                errors.add("TAKVIM_DISI: " + m.userId() + " gün " + m.day());
            }
            perUserDay.merge(m.userId() + "#" + m.day(), 1, Integer::sum);
        }
        Set<String> seen = new HashSet<>();
        for (Map.Entry<String, Integer> e : perUserDay.entrySet()) {
            if (e.getValue() > 1) {
                errors.add("CIFT_ATAMA: " + e.getKey());
            }
            seen.add(e.getKey());
        }
        for (String u : expectedUsers) {
            for (int d = 0; d < days; d++) {
                if ((!schedules.containsKey(u) || schedules.get(u).contains(d)) && !seen.contains(u + "#" + d)) {
                    errors.add("EKSIK: " + u + " gün " + d);
                }
            }
        }
        return errors;
    }
}
