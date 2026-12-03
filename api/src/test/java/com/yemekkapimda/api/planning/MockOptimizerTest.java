package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.planning.OptimizerDtos.AssignmentOut;
import com.yemekkapimda.api.planning.OptimizerDtos.DishIn;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuConstraints;
import com.yemekkapimda.api.planning.OptimizerDtos.MenuItem;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveResponse;
import com.yemekkapimda.api.planning.OptimizerDtos.UserIn;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class MockOptimizerTest {
    private static final List<DishIn> DISHES = List.of(
            new DishIn("mercimek", List.of()),
            new DishIn("manti", List.of("gluten", "sut")),
            new DishIn("karniyarik", List.of()),
            new DishIn("sutlac", List.of("sut")));

    private static SolveRequest request() {
        List<UserIn> users = List.of(
                new UserIn("p0", List.of("sut"), true, Map.of("manti", 50)),   // hub süt işliyor → atanamaz
                new UserIn("p1", List.of("gluten"), false, Map.of("karniyarik", 50)),
                new UserIn("p2", List.of(), false, Map.of("manti", 50, "sutlac", 40)),
                new UserIn("p3", List.of("sut"), false, Map.of()));
        return new SolveRequest("hub-1", "2026-W50", DISHES, List.of("sut"), users,
                new MenuConstraints(5, 2, 8, 3, 90, null, 2, 40, 30), 10, 2, true);
    }

    @Test
    void outputPassesTheIndependentSafetyValidator() {
        SolveResponse res = new MockOptimizer().solve(request());

        assertThat(res.unassignable()).extracting(OptimizerDtos.Unassignable::ref).containsExactly("p0");
        Map<String, SafetyValidator.UserFacts> facts = new HashMap<>();
        request().users().forEach(u -> facts.put(u.ref(), new SafetyValidator.UserFacts(u.allergies(), u.severe())));
        Map<String, Set<String>> dishAllergens = new HashMap<>();
        DISHES.forEach(d -> dishAllergens.put(d.id(), new HashSet<>(d.allergens())));
        List<SafetyValidator.Meal> meals = res.assignments().stream()
                .map(a -> new SafetyValidator.Meal(a.ref(), a.day(), a.dishId())).toList();

        assertThat(SafetyValidator.check(meals, facts, dishAllergens, Set.of("sut"), Set.of("p1", "p2", "p3"), 5))
                .isEmpty();
    }

    @Test
    void portionsMatchAssignmentsAndRespectDailyLimit() {
        SolveResponse res = new MockOptimizer().solve(request());
        int portions = res.days().stream().mapToInt(d -> d.menu().stream().mapToInt(MenuItem::portions).sum()).sum();
        assertThat(portions).isEqualTo(res.assignments().size());
        assertThat(res.days()).allSatisfy(d -> assertThat(d.menu().size()).isLessThanOrEqualTo(2));
        assertThat(res.days()).allSatisfy(d -> assertThat(d.solver().status()).isEqualTo("MOCK"));
    }

    @Test
    void sameRequestSameAnswer() {
        List<AssignmentOut> a = new MockOptimizer().solve(request()).assignments();
        List<AssignmentOut> b = new MockOptimizer().solve(request()).assignments();
        assertThat(a).isEqualTo(b);
    }
}
