package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.planning.SafetyValidator.Meal;
import com.yemekkapimda.api.planning.SafetyValidator.UserFacts;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class SafetyValidatorTest {
    private final Map<String, UserFacts> users = Map.of(
            "ayse", new UserFacts(List.of("sut"), true),
            "can", new UserFacts(List.of(), false));
    private final Map<String, Set<String>> dishes = Map.of(
            "manti", Set.of("gluten", "sut", "yumurta"),
            "fasulye", Set.of());

    private List<Meal> clean() {
        List<Meal> m = new ArrayList<>();
        for (int d = 0; d < 2; d++) {
            m.add(new Meal("ayse", d, "fasulye"));
            m.add(new Meal("can", d, "manti"));
        }
        return m;
    }

    @Test
    void checksOnlySelectedDays() {
        var schedule = Map.of("ayse", List.of(0), "can", List.of(1));
        var meals = List.of(new Meal("ayse", 0, "fasulye"), new Meal("can", 1, "manti"));
        assertThat(SafetyValidator.check(meals, users, dishes, Set.of(), users.keySet(), 2, schedule)).isEmpty();
        assertThat(SafetyValidator.check(clean(), users, dishes, Set.of(), users.keySet(), 2, schedule))
                .anyMatch(e -> e.startsWith("TAKVIM_DISI"));
    }

    @Test
    void cleanPlanPasses() {
        assertThat(SafetyValidator.check(clean(), users, dishes, Set.of(), Set.of("ayse", "can"), 2)).isEmpty();
    }

    @Test
    void allergenIsCaught() {
        List<Meal> m = clean();
        m.set(0, new Meal("ayse", 0, "manti"));
        assertThat(SafetyValidator.check(m, users, dishes, Set.of(), Set.of("ayse", "can"), 2))
                .anyMatch(e -> e.startsWith("ALERJEN"));
    }

    @Test
    void crossContactMissingAndDuplicateAreCaught() {
        List<Meal> m = clean();
        m.remove(m.size() - 1);
        m.add(new Meal("ayse", 0, "fasulye"));
        List<String> errors = SafetyValidator.check(m, users, dishes, Set.of("sut"), Set.of("ayse", "can"), 2);
        assertThat(errors).anyMatch(e -> e.startsWith("CAPRAZ_BULASMA"));
        assertThat(errors).anyMatch(e -> e.startsWith("EKSIK"));
        assertThat(errors).anyMatch(e -> e.startsWith("CIFT_ATAMA"));
    }
}
