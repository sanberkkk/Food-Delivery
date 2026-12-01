package com.yemekkapimda.api.week;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Haftalık döngü durum makinesi.
 * DRAFT (tercih penceresi) → LOCKED (cut-off, hesaplama) → OPTIMIZED (değişim penceresi)
 * → CONFIRMED (final kilit, mutfağa gitti) → IN_PRODUCTION → DELIVERED.
 * LOCKED → DRAFT yalnızca hesaplama başarısız olursa yeniden açmak içindir.
 */
public enum WeekStatus {
    DRAFT, LOCKED, OPTIMIZED, CONFIRMED, IN_PRODUCTION, DELIVERED;

    private static final Map<WeekStatus, Set<WeekStatus>> NEXT = Map.of(
            DRAFT, EnumSet.of(LOCKED),
            LOCKED, EnumSet.of(OPTIMIZED, DRAFT),
            OPTIMIZED, EnumSet.of(CONFIRMED),
            CONFIRMED, EnumSet.of(IN_PRODUCTION),
            IN_PRODUCTION, EnumSet.of(DELIVERED),
            DELIVERED, EnumSet.noneOf(WeekStatus.class));

    public boolean canMoveTo(WeekStatus to) {
        return NEXT.get(this).contains(to);
    }

    public boolean preferencesEditable() {
        return this == DRAFT;
    }

    public boolean swapsAllowed() {
        return this == OPTIMIZED;
    }
}
