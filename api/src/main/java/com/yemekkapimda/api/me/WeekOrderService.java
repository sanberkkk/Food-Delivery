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
    public record Item(LocalDate date, Boolean scheduled, Dish dish, String source) {}
    public record Order(String weekId, String status, String hubId, String hubName, String hubReason,
                        OffsetDateTime cutoffAt, List<Item> items) {}

    private final WeekService weeks;
    private final PlanQueryService plans;
    private final SubscriptionRepository subscriptions;
    private final CatalogRepository catalog;
    private final JdbcClient jdbc;

    public WeekOrderService(WeekService weeks, PlanQueryService plans, SubscriptionRepository subscriptions,
                            CatalogRepository catalog, JdbcClient jdbc) {
        this.weeks = weeks;
        this.plans = plans;
        this.subscriptions = subscriptions;
        this.catalog = catalog;
        this.jdbc = jdbc;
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
        List<Item> items = new ArrayList<>();
        boolean visible = week.status() != WeekStatus.DRAFT && week.status() != WeekStatus.LOCKED;
        for (int day = 0; day < OptimizationJobService.DAYS; day++) {
            var assigned = visible ? plan.days().get(day).assigned() : null;
            var d = assigned == null ? null : dishes.get(assigned.dishId());
            Dish dish = d == null ? null : new Dish(d.id(), d.name(), List.copyOf(d.allergens()));
            Boolean scheduled = schedule == null ? null : schedule.contains(day);
            items.add(new Item(week.startsOn().plusDays(day), scheduled, dish, dish == null ? null : assigned.source()));
        }
        return new Order(week.id(), week.status().name(), plan.hubId(), plan.hubName(), plan.hubReason(), week.cutoffAt(), items);
    }
}
