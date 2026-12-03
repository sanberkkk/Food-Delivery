package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

/** optimizer/app/models.py ile birebir aynı JSON sözleşmesi. */
public final class OptimizerDtos {
    private OptimizerDtos() {
    }

    public record DishIn(String id, List<String> allergens) {
    }

    /** ref: takma ad — optimizer kullanıcının adını/konumunu görmez. */
    public record UserIn(String ref, List<String> allergies, boolean severe, Map<String, Integer> scores,
                         List<Integer> days) {
        public UserIn(String ref, List<String> allergies, boolean severe, Map<String, Integer> scores) {
            this(ref, allergies, severe, scores, null);
        }
        public boolean wantsDay(int day) { return days == null || days.contains(day); }
    }

    public record MenuConstraints(int days, int maxDailyDishes, int maxWeekMenu, int minBatch, int dailyCapacity,
                                  Integer maxPortionsPerDish, int maxRepeat, int varietyPenalty, int neutralScore) {
    }

    public record SolveRequest(String hubId, String weekId, List<DishIn> dishes, List<String> hubAllergenFlags,
                               List<UserIn> users, MenuConstraints constraints, double timeLimitSec, int workers,
                               boolean useSolver) {
    }

    public record MenuItem(String dishId, int portions) {
    }

    public record DaySolverInfo(String status, double objective, Double bound, Double gapPct, double seconds,
                                boolean fallback, boolean minBatchRelaxed, int variables) {
    }

    public record DayResult(int day, List<MenuItem> menu, DaySolverInfo solver) {
    }

    public record AssignmentOut(String ref, int day, String dishId, int score) {
    }

    public record Unassignable(String ref, String reason) {
    }

    public record SolveResponse(String hubId, String weekId, String status, List<String> weekMenu,
                                List<DayResult> days, List<AssignmentOut> assignments,
                                List<Unassignable> unassignable, JsonNode validation, JsonNode stats) {
    }

    public record DemandCell(String cell, double weight) {
    }

    public record CandidateIn(String id, String cell) {
    }

    public record MclpRequest(List<DemandCell> demand, List<CandidateIn> candidates, List<String> existingHubCells,
                              int ring, int k, double timeLimitSec) {
    }
}
