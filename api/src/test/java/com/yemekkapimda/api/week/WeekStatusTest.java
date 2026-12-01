package com.yemekkapimda.api.week;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class WeekStatusTest {

    @Test
    void happyPathIsAllowed() {
        assertThat(WeekStatus.DRAFT.canMoveTo(WeekStatus.LOCKED)).isTrue();
        assertThat(WeekStatus.LOCKED.canMoveTo(WeekStatus.OPTIMIZED)).isTrue();
        assertThat(WeekStatus.OPTIMIZED.canMoveTo(WeekStatus.CONFIRMED)).isTrue();
        assertThat(WeekStatus.CONFIRMED.canMoveTo(WeekStatus.IN_PRODUCTION)).isTrue();
        assertThat(WeekStatus.IN_PRODUCTION.canMoveTo(WeekStatus.DELIVERED)).isTrue();
    }

    @Test
    void skippingOrGoingBackIsRejected() {
        assertThat(WeekStatus.DRAFT.canMoveTo(WeekStatus.OPTIMIZED)).isFalse();
        assertThat(WeekStatus.OPTIMIZED.canMoveTo(WeekStatus.DRAFT)).isFalse();
        assertThat(WeekStatus.DELIVERED.canMoveTo(WeekStatus.DRAFT)).isFalse();
        // Hesaplama başarısız olursa yeniden açılabilir:
        assertThat(WeekStatus.LOCKED.canMoveTo(WeekStatus.DRAFT)).isTrue();
    }

    @Test
    void windows() {
        assertThat(WeekStatus.DRAFT.preferencesEditable()).isTrue();
        assertThat(WeekStatus.LOCKED.preferencesEditable()).isFalse();
        assertThat(WeekStatus.OPTIMIZED.swapsAllowed()).isTrue();
        assertThat(WeekStatus.CONFIRMED.swapsAllowed()).isFalse();
    }
}
