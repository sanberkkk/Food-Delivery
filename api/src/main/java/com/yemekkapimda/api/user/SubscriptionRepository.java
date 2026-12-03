package com.yemekkapimda.api.user;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Array;
import java.util.Arrays;
import java.util.List;

/** subscription tablosu (V101). Satır yoksa varsayılan takvim döner. */
@Repository
public class SubscriptionRepository {
    public static final List<String> WEEKDAYS = List.of("MON", "TUE", "WED", "THU", "FRI");

    public record Schedule(List<String> days, int mealsPerDay) {
    }

    private final JdbcClient jdbc;

    public SubscriptionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Schedule get(String userId) {
        return jdbc.sql("select days, meals_per_day from subscription where user_id = :u")
                .param("u", userId)
                .query((rs, i) -> {
                    Array a = rs.getArray("days");
                    String[] days = (String[]) a.getArray();
                    return new Schedule(sortWeekdays(Arrays.asList(days)), rs.getInt("meals_per_day"));
                })
                .optional()
                .orElse(new Schedule(WEEKDAYS, 1));
    }

    public List<Integer> dayIndexes(String userId) {
        return get(userId).days().stream().map(WEEKDAYS::indexOf).toList();
    }

    public void save(String userId, List<String> days, int mealsPerDay) {
        // Postgres dizisi metin olarak gönderilir ('{MON,TUE}'); değerler doğrulanmış sabitlerdir.
        String literal = "{" + String.join(",", sortWeekdays(days)) + "}";
        jdbc.sql("""
                        insert into subscription (user_id, days, meals_per_day) values (:u, cast(:d as text[]), :m)
                        on conflict (user_id) do update
                          set days = excluded.days, meals_per_day = excluded.meals_per_day, updated_at = now()""")
                .param("u", userId).param("d", literal).param("m", mealsPerDay)
                .update();
    }

    static List<String> sortWeekdays(List<String> days) {
        return WEEKDAYS.stream().filter(days::contains).toList();
    }
}
