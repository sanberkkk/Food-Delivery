package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.catalog.CatalogRepository.Dish;

import java.util.Map;
import java.util.Set;

/** Saf kurallar: puan ve güvenlik. Test edilebilir olsun diye statik. */
public final class Scoring {
    /** Optimizer'a giden puanlar ×10 tam sayı (CP-SAT tam sayı ister). */
    public static final int SCALE = 10;
    public static final int NEUTRAL = 3 * SCALE;

    private Scoring() {
    }

    /** Yemeğe doğrudan puan varsa o; yoksa malzeme puanlarının ortalaması; yoksa nötr (3). */
    public static int score(Map<String, Integer> likes, Dish dish) {
        Integer direct = likes.get(dish.id());
        if (direct != null) {
            return direct * SCALE;
        }
        int sum = 0;
        int n = 0;
        for (String ing : dish.ingredientIds()) {
            Integer s = likes.get(ing);
            if (s != null) {
                sum += s;
                n++;
            }
        }
        return n == 0 ? NEUTRAL : Math.round((float) sum * SCALE / n);
    }

    public static boolean dishSafe(Set<String> dishAllergens, java.util.Collection<String> userAllergies) {
        for (String a : userAllergies) {
            if (dishAllergens.contains(a)) {
                return false;
            }
        }
        return true;
    }

    /** Ağır alerjisi olan kullanıcı, o alerjeni işleyen mutfağa atanmaz (çapraz bulaşma). */
    public static boolean hubSafe(Set<String> hubFlags, java.util.Collection<String> userAllergies, boolean severe) {
        if (!severe) {
            return true;
        }
        for (String a : userAllergies) {
            if (hubFlags.contains(a)) {
                return false;
            }
        }
        return true;
    }
}
