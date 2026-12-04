package com.yemekkapimda.api.web;

import com.yemekkapimda.api.auth.Access;
import com.yemekkapimda.api.auth.AuthInterceptor;
import com.yemekkapimda.api.auth.AuthUser;
import com.yemekkapimda.api.auth.Role;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.planning.PlanQueryService;
import com.yemekkapimda.api.planning.ProductionService;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

@RestController
@RequestMapping("/api/v1/kitchen/hubs")
@Access(Role.KITCHEN)
public class KitchenController {
    public record ProductionDay(String hubId, String hubName, LocalDate weekStart, LocalDate date,
                                String status, int capacityPortions, List<String> allergenFlags,
                                List<PlanQueryService.KitchenItem> items) {}
    private final WeekService weeks;
    private final PlanQueryService plans;
    private final ProductionService production;

    public KitchenController(WeekService weeks, PlanQueryService plans, ProductionService production) {
        this.weeks = weeks;
        this.plans = plans;
        this.production = production;
    }

    @GetMapping("/{hubId}/production")
    public ProductionDay production(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                    @PathVariable("hubId") String hubId,
                                    @RequestParam(value = "date", required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate date) {
        if (!hubId.equals(user.hubId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Yalnızca kendi mutfağınızı görebilirsiniz");
        }
        var week = weeks.current();
        if (date == null) {
            var today = LocalDate.now(ZoneId.of("Europe/Istanbul"));
            date = !today.isBefore(week.startsOn()) && !today.isAfter(week.startsOn().plusDays(4))
                    ? today : week.startsOn();
        }
        long day = ChronoUnit.DAYS.between(week.startsOn(), date);
        if (day < 0 || day > 4) throw ApiException.badRequest("INVALID_DATE", "Tarih bu haftanın çalışma günlerinde olmalı");
        var hub = plans.kitchen(week.id()).stream().filter(h -> h.hubId().equals(hubId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("mutfak"));
        boolean visible = switch (week.status()) {
            case CONFIRMED, IN_PRODUCTION, DELIVERED -> true;
            default -> false;
        };
        return new ProductionDay(hubId, hub.name(), week.startsOn(), date, production.status(week, hubId, (int) day),
                hub.dailyCapacity(), hub.allergenFlags(), visible ? hub.days().get((int) day).items() : List.of());
    }

    @PostMapping("/{hubId}/production/{date}/start")
    public ProductionDay start(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                               @PathVariable("hubId") String hubId,
                               @PathVariable("date") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate date) {
        return change(user, hubId, date, false);
    }

    @PostMapping("/{hubId}/production/{date}/deliver")
    public ProductionDay deliver(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                 @PathVariable("hubId") String hubId,
                                 @PathVariable("date") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate date) {
        return change(user, hubId, date, true);
    }

    private ProductionDay change(AuthUser user, String hubId, LocalDate date, boolean deliver) {
        if (!hubId.equals(user.hubId())) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Yalnızca kendi mutfağınızı yönetebilirsiniz");
        var week = weeks.current();
        long day = ChronoUnit.DAYS.between(week.startsOn(), date);
        if (day < 0 || day > 4) throw ApiException.badRequest("INVALID_DATE", "Geçersiz üretim günü");
        production.change(week.id(), hubId, (int) day, deliver, user.email());
        return production(user, hubId, date);
    }
}
