package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductionService {
    private final JdbcClient jdbc;
    private final WeekService weeks;

    public ProductionService(JdbcClient jdbc, WeekService weeks) {
        this.jdbc = jdbc;
        this.weeks = weeks;
    }

    public String status(WeekService.Week week, String hub, int day) {
        if (week.status() == WeekStatus.DELIVERED) return "DELIVERED";
        return jdbc.sql("select status from kitchen_production where week_id=:w and hub_id=:h and day=:d")
                .param("w", week.id()).param("h", hub).param("d", day).query(String.class).optional()
                .orElse(week.status() == WeekStatus.IN_PRODUCTION ? "CONFIRMED" : week.status().name());
    }

    @Transactional
    public void change(String weekId, String hub, int day, boolean deliver, String actor) {
        jdbc.sql("select id from week where id=:w for update").param("w", weekId).query(String.class).single();
        var week = weeks.get(weekId);
        if (week.status() != WeekStatus.CONFIRMED && week.status() != WeekStatus.IN_PRODUCTION)
            throw ApiException.conflict("PRODUCTION_CLOSED", "Üretim için hafta onaylanmış olmalı");
        if (!weeks.current().id().equals(weekId)) throw ApiException.conflict("WEEK_CHANGED", "Hafta değişti");
        if (day < 0 || day > 4) throw ApiException.badRequest("INVALID_DATE", "Geçersiz üretim günü");
        long portions = jdbc.sql("select coalesce(sum(portions),0) from menu_day where week_id=:w and hub_id=:h and day=:d")
                .param("w", weekId).param("h", hub).param("d", day).query(Long.class).single();
        if (portions == 0) throw ApiException.conflict("NO_PRODUCTION", "Bu gün için üretim yok");
        String current = status(week, hub, day);
        String next = deliver ? "DELIVERED" : "IN_PRODUCTION";
        if (current.equals(next)) return;
        if (!current.equals(deliver ? "IN_PRODUCTION" : "CONFIRMED"))
            throw ApiException.conflict("INVALID_PRODUCTION_STATUS", "Geçersiz üretim geçişi");
        jdbc.sql("""
                insert into kitchen_production(week_id,hub_id,day,status,actor) values (:w,:h,:d,:s,:a)
                on conflict(week_id,hub_id,day) do update set status=excluded.status, actor=excluded.actor, updated_at=now()
                """).param("w",weekId).param("h",hub).param("d",day).param("s",next).param("a",actor).update();
        if (week.status() == WeekStatus.CONFIRMED)
            weeks.transition(weekId, WeekStatus.IN_PRODUCTION, actor, "ilk üretim günü başladı");
        if (deliver) {
            long remaining = jdbc.sql("""
                    select count(*) from (select distinct hub_id,day from menu_day where week_id=:w and portions>0) m
                    left join kitchen_production p on p.week_id=:w and p.hub_id=m.hub_id and p.day=m.day
                    where p.status is distinct from 'DELIVERED'
                    """).param("w",weekId).query(Long.class).single();
            if (remaining == 0) weeks.transition(weekId, WeekStatus.DELIVERED, actor, "tüm üretim günleri teslim edildi");
        }
    }
}
