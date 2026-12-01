package com.yemekkapimda.api.seed;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;

class DataSeederTest {
    @Test
    void cutoffIsPreviousThursday2359() {
        var c = DataSeeder.cutoffFor(LocalDate.of(2026, 11, 23), ZoneId.of("Europe/Istanbul"));
        assertThat(c.toLocalDate()).isEqualTo(LocalDate.of(2026, 11, 19));
        assertThat(c.getHour()).isEqualTo(23);
        assertThat(c.getMinute()).isEqualTo(59);
    }
}
