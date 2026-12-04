package com.yemekkapimda.api.web;

import com.yemekkapimda.api.auth.*;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.planning.OptimizationJobService;
import com.yemekkapimda.api.planning.PlanQueryService;
import com.yemekkapimda.api.planning.ProductionService;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
@Access(Role.ADMIN)
public class AdminController {
    public record Command(String weekId, String operation) {}
    private final ApiController legacy;
    private final WeekService weeks;
    private final OptimizationJobService jobs;
    private final PlanQueryService plans;
    private final JdbcClient jdbc;
    private final AppProperties props;
    private final ProductionService production;

    public AdminController(ApiController legacy, WeekService weeks, OptimizationJobService jobs,
                           PlanQueryService plans, JdbcClient jdbc, AppProperties props, ProductionService production) {
        this.legacy = legacy;
        this.weeks = weeks;
        this.jobs = jobs;
        this.plans = plans;
        this.jdbc = jdbc;
        this.props = props;
        this.production = production;
    }

    @GetMapping("/dashboard")
    public Map<String,Object> dashboard() {
        var week = weeks.current();
        var kitchens = plans.kitchen(week.id());
        var days = kitchens.stream().flatMap(h -> h.days().stream().map(d -> Map.of(
                "hubId", h.hubId(), "date", d.day().date(), "status", production.status(week, h.hubId(), d.day().day()), "portions", d.total()))).toList();
        return Map.of("planning", legacy.currentWeek(), "system", legacy.system(), "map", legacy.map(), "kitchens", kitchens, "productionDays", days);
    }

    @PostMapping("/dashboard/command")
    @Transactional
    public Map<String,Object> command(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user, @RequestBody Command cmd) {
        if (!props.demoMode()) throw ApiException.conflict("DEMO_DISABLED", "Manuel demo işlemleri kapalı");
        var current = weeks.current();
        if (!current.id().equals(cmd.weekId()) || cmd.operation() == null) throw ApiException.conflict("WEEK_CHANGED", "Sayfayı yenileyin");
        jdbc.sql("select id from week where id=:w for update").param("w",current.id()).query(String.class).single();
        var w = weeks.get(current.id());
        switch (cmd.operation()) {
            case "LOCK" -> {
                require(w, WeekStatus.DRAFT);
                jobs.lockAndEnqueue(w.id(), user.email());
            }
            case "RETRY" -> {
                require(w, WeekStatus.LOCKED);
                jobs.retryFailed(w.id());
            }
            case "APPROVE" -> {
                require(w, WeekStatus.OPTIMIZED);
                plans.approveShortBatches(w.id(), user.email());
            }
            case "CONFIRM" -> {
                require(w, WeekStatus.OPTIMIZED);
                plans.requireBatchApprovalForConfirm(w.id());
                weeks.transition(w.id(), WeekStatus.CONFIRMED, user.email(), "menü mutfağa gönderildi");
            }
            default -> throw ApiException.badRequest("INVALID_COMMAND", "Geçersiz işlem");
        }
        return Map.of("ok", true);
    }

    private void require(WeekService.Week week, WeekStatus expected) {
        if (week.status() != expected) throw ApiException.conflict("INVALID_STATUS", "Hafta durumu değişti; sayfayı yenileyin");
    }
}
