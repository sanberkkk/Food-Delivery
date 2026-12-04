package com.yemekkapimda.api.web;

import com.yemekkapimda.api.auth.*;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.geo.GeoService;
import com.yemekkapimda.api.geo.H3Service;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.planning.OptimizationJobService;
import com.yemekkapimda.api.planning.PlanQueryService;
import com.yemekkapimda.api.planning.ProductionService;
import com.yemekkapimda.api.seed.DataSeeder;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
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
    private final GeoService geo;
    private final HubRepository hubs;
    private final H3Service h3;
    private final DataSeeder seeder;

    public AdminController(ApiController legacy, WeekService weeks, OptimizationJobService jobs,
                           PlanQueryService plans, JdbcClient jdbc, AppProperties props, ProductionService production,
                           GeoService geo, HubRepository hubs, H3Service h3, DataSeeder seeder) {
        this.legacy = legacy;
        this.weeks = weeks;
        this.jobs = jobs;
        this.plans = plans;
        this.jdbc = jdbc;
        this.props = props;
        this.production = production;
        this.geo = geo;
        this.hubs = hubs;
        this.h3 = h3;
        this.seeder = seeder;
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

    @GetMapping("/heatmap")
    public List<GeoService.HeatCell> heatmap(@RequestParam int res, @RequestParam(required = false) String weekId) {
        resolveWeek(weekId);
        return geo.heatmap(res);
    }

    @GetMapping("/hubs")
    public List<Map<String, Object>> hubs() {
        return hubs.activeHubs().stream().map(h -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("hubId", h.id());
            row.put("name", h.name());
            row.put("cell", h.h3r8());
            row.put("serviceRing", h.serviceRing());
            row.put("serviceCells", h3.disk(h.h3r8(), h.serviceRing()));
            return row;
        }).toList();
    }

    @GetMapping("/optimization-runs")
    public List<Map<String, Object>> optimizationRuns(@RequestParam(required = false) String weekId) {
        String id = resolveWeek(weekId);
        return plans.jobs(id).stream().map(j -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", Long.toString(j.id()));
            row.put("hubId", j.hubId());
            row.put("weekId", id);
            row.put("status", j.status());
            if (j.resultStatus() != null) {
                row.put("resultStatus", j.resultStatus());
            }
            row.put("attempts", j.attempts());
            if (j.stats() != null && j.stats().hasNonNull("seconds")) {
                row.put("seconds", j.stats().get("seconds").asDouble());
            }
            if (j.stats() != null && j.stats().has("qualityPct") && !j.stats().get("qualityPct").isNull()) {
                row.put("qualityPct", j.stats().get("qualityPct").asDouble());
            }
            row.put("validationOk", j.validation() != null && j.validation().path("ok").asBoolean(false));
            row.put("lastError", j.lastError());
            row.put("finishedAt", j.finishedAt() == null ? null : j.finishedAt().toString());
            return row;
        }).toList();
    }

    /** Demo: bir sonraki güvenli adıma geç (kilit, yeniden dene, istisna onayı veya mutfağa gönder). */
    @PostMapping("/demo/advance")
    @Transactional
    public WeekService.Week advance(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user) {
        requireDemo();
        WeekService.Week current = lockCurrent();
        switch (current.status()) {
            case DRAFT -> jobs.lockAndEnqueue(current.id(), user.email());
            case LOCKED -> {
                var list = plans.jobs(current.id());
                boolean failed = list.stream().anyMatch(j -> "FAILED".equals(j.status()));
                boolean pending = list.stream().anyMatch(j -> "QUEUED".equals(j.status()) || "RUNNING".equals(j.status()));
                if (failed) {
                    jobs.retryFailed(current.id());
                } else if (pending || list.isEmpty()) {
                    throw ApiException.conflict("STILL_RUNNING", "Optimizasyon bitmeden hafta ilerletilemez");
                } else {
                    weeks.transition(current.id(), WeekStatus.OPTIMIZED, user.email(), "demo ilerlet");
                }
            }
            case OPTIMIZED -> {
                if (!plans.shortBatches(current.id()).isEmpty() && !plans.batchApproved(current.id())) {
                    plans.approveShortBatches(current.id(), user.email());
                } else {
                    plans.requireBatchApprovalForConfirm(current.id());
                    weeks.transition(current.id(), WeekStatus.CONFIRMED, user.email(), "demo ilerlet");
                }
            }
            default -> throw ApiException.conflict("NOT_ADVANCABLE",
                    "Üretim ve teslimat mutfak panelinden ilerler");
        }
        return weeks.get(current.id());
    }

    @PostMapping("/demo/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset() {
        requireDemo();
        seeder.reset();
    }

    private void requireDemo() {
        if (!props.demoMode()) {
            throw ApiException.conflict("DEMO_DISABLED", "Manuel demo işlemleri kapalı");
        }
    }

    private WeekService.Week lockCurrent() {
        WeekService.Week current = weeks.current();
        jdbc.sql("select id from week where id=:w for update").param("w", current.id()).query(String.class).single();
        return weeks.get(current.id());
    }

    private String resolveWeek(String weekId) {
        if (weekId == null || weekId.isBlank()) {
            return weeks.current().id();
        }
        if (!weekId.matches("\\d{4}-W\\d{2}")) {
            throw ApiException.badRequest("WEEK_ID", "hafta kimliği YYYY-Www biçiminde olmalı");
        }
        return weeks.get(weekId).id();
    }

    private void require(WeekService.Week week, WeekStatus expected) {
        if (week.status() != expected) throw ApiException.conflict("INVALID_STATUS", "Hafta durumu değişti; sayfayı yenileyin");
    }
}
