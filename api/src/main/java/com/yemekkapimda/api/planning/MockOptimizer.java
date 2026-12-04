package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.yemekkapimda.api.planning.OptimizerDtos.AssignmentOut;
import com.yemekkapimda.api.planning.OptimizerDtos.DayResult;
import com.yemekkapimda.api.planning.OptimizerDtos.DaySolverInfo;
import com.yemekkapimda.api.planning.OptimizerDtos.DishIn;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuConstraints;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuItem;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveResponse;
import com.yemekkapimda.api.planning.OptimizerDtos.Unassignable;
import com.yemekkapimda.api.planning.OptimizerDtos.UserIn;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Python servisi olmadan backend'i uçtan uca çalıştırmak için sahte optimizer (yk.optimizer-mode=mock).
 * Gerçek optimizer ile aynı sözleşmeyi döndürür ve güvenlik kurallarına uyar (alerjen, ağır alerji/hub,
 * günde tek yemek) — böylece SafetyValidator ve kayıt yolu da gerçek gibi test edilir.
 * Kalite iddiası yoktur: açgözlü küme örtüsü, CP-SAT yok, minimum parti gözetilmez.
 * Aynı istek her zaman aynı yanıtı üretir (deterministik).
 */
public final class MockOptimizer {

    public SolveResponse solve(SolveRequest req) {
        long t0 = System.nanoTime();
        MenuConstraints c = req.constraints();
        int days = c == null ? 5 : c.days();
        int maxDaily = c == null ? 4 : Math.max(1, c.maxDailyDishes());
        int maxWeek = c == null ? 8 : Math.max(maxDaily, c.maxWeekMenu());
        int maxRepeat = c == null ? 2 : Math.max(1, c.maxRepeat());
        int neutral = c == null ? Scoring.NEUTRAL : c.neutralScore();
        int penalty = c == null ? 40 : c.varietyPenalty();
        Set<String> hubFlags = new HashSet<>(req.hubAllergenFlags() == null ? List.of() : req.hubAllergenFlags());

        List<DishIn> dishes = new ArrayList<>(req.dishes());
        dishes.sort(Comparator.comparing(DishIn::id));
        Map<String, Set<String>> dishAllergens = new HashMap<>();
        dishes.forEach(d -> dishAllergens.put(d.id(), new HashSet<>(d.allergens() == null ? List.of() : d.allergens())));

        List<Unassignable> unassignable = new ArrayList<>();
        Map<String, List<String>> safe = new LinkedHashMap<>();
        Set<String> seenRefs = new HashSet<>();
        for (UserIn u : req.users()) {
            List<String> allergies = u.allergies() == null ? List.of() : u.allergies();
            if (!seenRefs.add(u.ref())) {
                unassignable.add(new Unassignable(u.ref(), "DUPLICATE_REF"));
                continue;
            }
            if (!Scoring.hubSafe(hubFlags, allergies, u.severe())) {
                unassignable.add(new Unassignable(u.ref(), "HUB_CROSS_CONTACT"));
                continue;
            }
            List<String> ok = dishes.stream().map(DishIn::id)
                    .filter(id -> Scoring.dishSafe(dishAllergens.get(id), allergies)).toList();
            if (ok.isEmpty()) {
                unassignable.add(new Unassignable(u.ref(), "NO_SAFE_DISH"));
                continue;
            }
            safe.put(u.ref(), ok);
        }
        Map<String, UserIn> inputByRef = new HashMap<>();
        req.users().forEach(u -> inputByRef.putIfAbsent(u.ref(), u));
        Map<String, Map<String, Integer>> scores = new HashMap<>();
        req.users().forEach(u -> scores.put(u.ref(), u.scores() == null ? Map.of() : u.scores()));

        Set<String> weekMenu = new LinkedHashSet<>();
        Map<String, Integer> repeats = new HashMap<>();
        List<DayResult> dayResults = new ArrayList<>();
        List<AssignmentOut> assignments = new ArrayList<>();
        ArrayNode violations = JsonNodeFactory.instance.arrayNode();
        long objective = 0;
        long scoreSum = 0;

        for (int day = 0; day < days; day++) {
            Map<String, List<String>> dailySafe = new LinkedHashMap<>();
            for (var entry : safe.entrySet()) {
                if (inputByRef.get(entry.getKey()).wantsDay(day)) dailySafe.put(entry.getKey(), entry.getValue());
            }
            // 1) Günün menüsü: henüz yemeği olmayan kullanıcıları en çok kapsayan yemeği ekle (açgözlü küme örtüsü).
            List<String> menu = new ArrayList<>();
            Set<String> uncovered = new LinkedHashSet<>(dailySafe.keySet());
            boolean strict = true; // önce tekrar sınırına uyan yemeklerle örtmeyi dene
            while (!uncovered.isEmpty()) {
                String best = pickDish(dishes, day, menu, weekMenu, maxWeek, uncovered, dailySafe, scores, repeats,
                        maxRepeat, neutral, strict);
                if (best == null) {
                    if (strict) {
                        strict = false; // tekrar sınırı yüzünden kalanlar: güvenlik korunur, kalite ihlali yazılır
                        continue;
                    }
                    break;
                }
                menu.add(best);
                weekMenu.add(best);
                final String chosen = best;
                final boolean byRepeat = strict;
                uncovered.removeIf(ref -> dailySafe.get(ref).contains(chosen)
                        && (!byRepeat || repeats.getOrDefault(ref + "#" + chosen, 0) < maxRepeat));
            }
            // Örtü tamamsa, kalan çeşit hakkını puan artışı çeşit cezasını aşan yemeklerle doldur.
            while (menu.size() < maxDaily) {
                String best = null;
                long bestGain = penalty;
                for (DishIn cand : dishes) {
                    String dish = cand.id();
                    if (menu.contains(dish) || (weekMenu.size() >= maxWeek && !weekMenu.contains(dish))) {
                        continue;
                    }
                    long gain = 0;
                    for (Map.Entry<String, List<String>> e : dailySafe.entrySet()) {
                        String ref = e.getKey();
                        if (!e.getValue().contains(dish) || repeats.getOrDefault(ref + "#" + dish, 0) >= maxRepeat) {
                            continue;
                        }
                        int current = Integer.MIN_VALUE;
                        for (String m : menu) {
                            if (e.getValue().contains(m) && repeats.getOrDefault(ref + "#" + m, 0) < maxRepeat) {
                                current = Math.max(current, scores.get(ref).getOrDefault(m, neutral));
                            }
                        }
                        int candidate = scores.get(ref).getOrDefault(dish, neutral);
                        gain += current == Integer.MIN_VALUE ? candidate : Math.max(0, candidate - current);
                    }
                    if (gain > bestGain) {
                        best = dish;
                        bestGain = gain;
                    }
                }
                if (best == null) {
                    break;
                }
                menu.add(best);
                weekMenu.add(best);
            }
            if (menu.size() > maxDaily) {
                violations.add(violation("MAX_DAILY_DISHES", "QUALITY", day,
                        "Mock: herkese güvenli yemek için " + menu.size() + " çeşit gerekti"));
            }

            // 2) Atama: kullanıcıya menüdeki en yüksek puanlı güvenli yemek; tekrar sınırını mümkünse koru.
            Map<String, Integer> portions = new LinkedHashMap<>();
            menu.forEach(m -> portions.put(m, 0));
            for (Map.Entry<String, List<String>> e : dailySafe.entrySet()) {
                String ref = e.getKey();
                String pick = null;
                int pickScore = Integer.MIN_VALUE;
                boolean pickWithinRepeat = false;
                for (String dish : menu) {
                    if (!e.getValue().contains(dish)) {
                        continue;
                    }
                    boolean within = repeats.getOrDefault(ref + "#" + dish, 0) < maxRepeat;
                    int s = scores.get(ref).getOrDefault(dish, neutral);
                    if (pick == null || (within && !pickWithinRepeat) || (within == pickWithinRepeat && s > pickScore)) {
                        pick = dish;
                        pickScore = s;
                        pickWithinRepeat = within;
                    }
                }
                if (pick == null) {
                    // Haftalık çeşit sınırı yüzünden bu kullanıcıya güvenli yemek kalmadı.
                    violations.add(violation("NO_SAFE_DISH_IN_MENU", "SERVICE", day, "Mock: " + ref));
                    continue;
                }
                if (!pickWithinRepeat) {
                    violations.add(violation("MAX_REPEAT", "QUALITY", day, "Mock: " + ref + " " + pick));
                }
                repeats.merge(ref + "#" + pick, 1, Integer::sum);
                portions.merge(pick, 1, Integer::sum);
                assignments.add(new AssignmentOut(ref, day, pick, pickScore));
                objective += pickScore;
                scoreSum += pickScore;
            }
            objective -= (long) penalty * menu.size();
            List<MenuItem> items = portions.entrySet().stream()
                    .filter(x -> x.getValue() > 0).map(x -> new MenuItem(x.getKey(), x.getValue())).toList();
            dayResults.add(new DayResult(day, items,
                    new DaySolverInfo("MOCK", 0, null, null, 0, false, false, 0)));
        }

        long ideal = 0;
        for (Map.Entry<String, List<String>> e : safe.entrySet()) {
            int best = e.getValue().stream().mapToInt(d -> scores.get(e.getKey()).getOrDefault(d, neutral)).max().orElse(0);
            for (int day = 0; day < days; day++) if (inputByRef.get(e.getKey()).wantsDay(day)) ideal += best;
        }
        double seconds = (System.nanoTime() - t0) / 1e9;
        boolean safetyOk = true;
        for (var v : violations) {
            if ("SAFETY".equals(v.path("severity").asText())) {
                safetyOk = false;
            }
        }
        ObjectNode validation = JsonNodeFactory.instance.objectNode();
        validation.put("ok", safetyOk && violations.isEmpty());
        validation.set("violations", violations);
        ObjectNode stats = JsonNodeFactory.instance.objectNode()
                .put("users", req.users().size())
                .put("assignableUsers", safe.size())
                .put("profiles", safe.size())
                .put("maxVariables", 0)
                .put("seconds", seconds)
                .put("objective", objective)
                .put("idealUpperBound", ideal)
                .put("fallbackDays", 0)
                .put("mock", true);
        if (ideal > 0) {
            stats.put("qualityPct", Math.round(1000.0 * scoreSum / ideal) / 10.0);
        } else {
            stats.putNull("qualityPct");
        }
        String status = violations.isEmpty() ? "OK" : "DEGRADED";
        return new SolveResponse(req.hubId(), req.weekId(), status, new ArrayList<>(weekMenu), dayResults,
                assignments, unassignable, validation, stats);
    }

    /** Kapsanmamış kullanıcıları en çok kapsayan yemek; eşitlikte toplam puan. Hiçbiri kapsamıyorsa null. */
    private static String pickDish(List<DishIn> dishes, int day, List<String> menu, Set<String> weekMenu, int maxWeek,
                                   Set<String> uncovered, Map<String, List<String>> safe,
                                   Map<String, Map<String, Integer>> scores, Map<String, Integer> repeats,
                                   int maxRepeat, int neutral, boolean strict) {
        String best = null;
        long bestCover = 0;
        long bestScore = Long.MIN_VALUE;
        for (int k = 0; k < dishes.size(); k++) {
            // Günden güne başlangıcı kaydır: aynı puanda farklı günler farklı yemek seçsin.
            String dish = dishes.get((k + day) % dishes.size()).id();
            if (menu.contains(dish) || (weekMenu.size() >= maxWeek && !weekMenu.contains(dish))) {
                continue;
            }
            long cover = 0;
            long score = 0;
            for (String ref : uncovered) {
                if (safe.get(ref).contains(dish)
                        && (!strict || repeats.getOrDefault(ref + "#" + dish, 0) < maxRepeat)) {
                    cover++;
                    score += scores.get(ref).getOrDefault(dish, neutral);
                }
            }
            if (cover > bestCover || (cover == bestCover && cover > 0 && score > bestScore)) {
                best = dish;
                bestCover = cover;
                bestScore = score;
            }
        }
        return best;
    }

    private static ObjectNode violation(String kind, String severity, int day, String detail) {
        return JsonNodeFactory.instance.objectNode()
                .put("kind", kind).put("severity", severity).put("day", day).put("detail", detail);
    }
}
