package com.yemekkapimda.api.me;

import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.planning.PlanQueryService;
import com.yemekkapimda.api.planning.OptimizationJobService;
import com.yemekkapimda.api.user.SubscriptionRepository;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class WeekOrderService {
    public record Dish(String dishId, String name, List<String> allergens) {}
    public record Item(LocalDate date, Boolean scheduled, Dish dish, String source, String productionStatus, String orderItemId, Integer feedbackScore) {}
    public record Order(String weekId, String status, String hubId, String hubName, String hubReason,
                        OffsetDateTime cutoffAt, List<Item> items) {}

    private final WeekService weeks;
    private final PlanQueryService plans;
    private final SubscriptionRepository subscriptions;
    private final CatalogRepository catalog;
    private final JdbcClient jdbc;
    private final com.yemekkapimda.api.planning.SwapService swaps;
    private final com.yemekkapimda.api.geo.HubRepository hubs;
    private final com.yemekkapimda.api.planning.ProductionService production;
    private final FeedbackService feedback;

    public WeekOrderService(WeekService weeks, PlanQueryService plans, SubscriptionRepository subscriptions,
                            CatalogRepository catalog, JdbcClient jdbc,
                            com.yemekkapimda.api.planning.SwapService swaps,
                            com.yemekkapimda.api.geo.HubRepository hubs, com.yemekkapimda.api.planning.ProductionService production, FeedbackService feedback) {
        this.weeks = weeks;
        this.plans = plans;
        this.subscriptions = subscriptions;
        this.catalog = catalog;
        this.jdbc = jdbc;
        this.swaps = swaps;
        this.hubs = hubs;
        this.production = production;
        this.feedback = feedback;
    }

    private int dayIndex(WeekService.Week week, LocalDate date) {
        long day = java.time.temporal.ChronoUnit.DAYS.between(week.startsOn(), date);
        if (day < 0 || day >= OptimizationJobService.DAYS) {
            throw com.yemekkapimda.api.common.ApiException.badRequest("INVALID_DATE", "Tarih bu haftanın çalışma günlerinde olmalı");
        }
        return (int) day;
    }

    public List<Dish> alternatives(String weekId, String userId, LocalDate date) {
        var week = weeks.get(weekId);
        int day = dayIndex(week, date);
        if (!week.status().swapsAllowed()) return List.of();
        var menu = plans.userMenu(weekId, userId);
        var entry = menu.days().get(day);
        if (entry.assigned() == null || menu.hubId() == null) return List.of();
        var hub = hubs.hub(menu.hubId());
        int fromPortions = entry.options().stream()
                .filter(o -> o.dishId().equals(entry.assigned().dishId()))
                .mapToInt(PlanQueryService.DishOption::portions).findFirst().orElse(0);
        if (fromPortions - 1 < hub.minBatch()) return List.of();
        return entry.options().stream().filter(o -> o.safe() && !o.dishId().equals(entry.assigned().dishId())
                        && o.portions() + 1 <= hub.dailyCapacity())
                .map(o -> new Dish(o.dishId(), o.name(), o.allergens())).toList();
    }

    public Order swap(String weekId, String userId, LocalDate date, String dishId) {
        var week = weeks.get(weekId);
        swaps.swap(weekId, userId, dayIndex(week, date), dishId);
        return get(weekId, userId);
    }

    public Order get(String weekId, String userId) {
        var week = "current".equals(weekId) ? weeks.current() : weeks.get(weekId);
        var plan = plans.userMenu(week.id(), userId);
        List<Integer> schedule = week.status() == WeekStatus.DRAFT && weeks.current().id().equals(week.id())
                ? subscriptions.dayIndexes(userId)
                : jdbc.sql("select scheduled_days from hub_assignment where week_id = :w and user_id = :u")
                        .param("w", week.id()).param("u", userId)
                        .query((rs, i) -> List.of((Integer[]) rs.getArray("scheduled_days").getArray()))
                        .optional().orElse(null);
        Map<String, CatalogRepository.Dish> dishes = catalog.dishes().stream()
                .collect(Collectors.toMap(CatalogRepository.Dish::id, d -> d));
        Map<Integer, Integer> scores = feedback.scores(week.id(), userId);
        List<Item> items = new ArrayList<>();
        boolean visible = week.status() != WeekStatus.DRAFT && week.status() != WeekStatus.LOCKED;
        for (int day = 0; day < OptimizationJobService.DAYS; day++) {
            var assigned = visible ? plan.days().get(day).assigned() : null;
            var d = assigned == null ? null : dishes.get(assigned.dishId());
            Dish dish = d == null ? null : new Dish(d.id(), d.name(), List.copyOf(d.allergens()));
            Boolean scheduled = schedule == null ? null : schedule.contains(day);
            items.add(new Item(week.startsOn().plusDays(day), scheduled, dish, dish == null ? null : assigned.source(), dish == null || plan.hubId() == null ? null : production.status(week, plan.hubId(), day),
                    dish == null ? null : week.id() + ":" + day, dish == null ? null : scores.get(day)));
        }
        return new Order(week.id(), week.status().name(), plan.hubId(), plan.hubName(), plan.hubReason(), week.cutoffAt(), items);
    }
}
