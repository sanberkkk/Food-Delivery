package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.catalog.CatalogRepository.Dish;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ScoringTest {
    private final Dish manti = new Dish("manti", "Mantı", "", "", List.of("un", "yumurta", "kiyma", "yogurt"),
            Set.of("gluten", "sut", "yumurta"));

    @Test
    void directDishScoreWins() {
        assertThat(Scoring.score(Map.of("manti", 5, "yogurt", 1), manti)).isEqualTo(50);
    }

    @Test
    void ingredientAverageWhenNoDirectScore() {
        assertThat(Scoring.score(Map.of("yogurt", 1, "kiyma", 4), manti)).isEqualTo(25);
    }

    @Test
    void neutralWhenNothingKnown() {
        assertThat(Scoring.score(Map.of(), manti)).isEqualTo(Scoring.NEUTRAL);
    }

    @Test
    void allergenAndCrossContactRules() {
        assertThat(Scoring.dishSafe(manti.allergens(), List.of("sut"))).isFalse();
        assertThat(Scoring.dishSafe(manti.allergens(), List.of("susam"))).isTrue();
        assertThat(Scoring.hubSafe(Set.of("sut"), List.of("sut"), true)).isFalse();
        assertThat(Scoring.hubSafe(Set.of("sut"), List.of("sut"), false)).isTrue();
    }
}
