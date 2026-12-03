package com.yemekkapimda.api.me;

import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.planning.ProductionService;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Service
public class FeedbackService {
    private final JdbcClient jdbc;
    private final WeekService weeks;
    private final ProductionService production;

    public FeedbackService(JdbcClient jdbc, WeekService weeks, ProductionService production) {
        this.jdbc = jdbc;
        this.weeks = weeks;
        this.production = production;
    }

    public Map<Integer, Integer> scores(String weekId, String userId) {
        Map<Integer, Integer> result = new HashMap<>();
        jdbc.sql("select day, score from meal_feedback where week_id=:w and user_id=:u")
                .param("w", weekId).param("u", userId)
                .query(rs -> { result.put(rs.getInt("day"), rs.getInt("score")); });
        return result;
    }

    @Transactional
    public void save(String userId, String orderItemId, int score) {
        if (orderItemId == null || !orderItemId.matches("[0-9]{4}-W[0-9]{2}:[0-4]"))
            throw ApiException.badRequest("INVALID_ORDER_ITEM", "Geçersiz öğün kimliği");
        if (score < 1 || score > 5)
            throw ApiException.badRequest("INVALID_SCORE", "Puan 1 ile 5 arasında olmalı");
        String[] parts = orderItemId.split(":");
        String weekId = parts[0];
        int day = Integer.parseInt(parts[1]);
        weeks.get(weekId);
        jdbc.sql("select id from week where id=:w for update").param("w", weekId).query(String.class).single();
        var week = weeks.get(weekId);
        String hub = jdbc.sql("select hub_id from meal_assignment where week_id=:w and user_id=:u and day=:d")
                .param("w", weekId).param("u", userId).param("d", day).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("öğün"));
        if (!"DELIVERED".equals(production.status(week, hub, day)))
            throw ApiException.conflict("MEAL_NOT_DELIVERED", "Yalnızca teslim edilen öğünler puanlanabilir");
        jdbc.sql("""
                insert into meal_feedback(week_id,user_id,day,score) values (:w,:u,:d,:s)
                on conflict(week_id,user_id,day) do update set score=excluded.score, updated_at=now()
                """).param("w", weekId).param("u", userId).param("d", day).param("s", score).update();
    }
}
