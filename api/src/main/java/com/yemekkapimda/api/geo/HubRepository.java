package com.yemekkapimda.api.geo;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

@Repository
public class HubRepository {

    public record Hub(String id, String name, String neighborhood, double lat, double lng, String h3r8,
                      int dailyCapacity, int maxDailyDishes, int maxWeekMenu, int minBatch, int serviceRing,
                      Set<String> allergenFlags) {
    }

    public record Candidate(String id, String name, String neighborhood, double lat, double lng, String h3r8,
                            String status) {
    }

    private final JdbcClient jdbc;

    public HubRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Hub> activeHubs() {
        Map<String, Set<String>> flags = new HashMap<>();
        jdbc.sql("select hub_id, allergen_id from hub_allergen_flag")
                .query(rs -> {
                    flags.computeIfAbsent(rs.getString("hub_id"), k -> new TreeSet<>()).add(rs.getString("allergen_id"));
                });
        return jdbc.sql("""
                        select id, name, neighborhood, lat, lng, h3_r8, daily_capacity, max_daily_dishes,
                               max_week_menu, min_batch, service_ring
                        from hub where active order by id""")
                .query((rs, i) -> new Hub(rs.getString("id"), rs.getString("name"), rs.getString("neighborhood"),
                        rs.getDouble("lat"), rs.getDouble("lng"), rs.getString("h3_r8"), rs.getInt("daily_capacity"),
                        rs.getInt("max_daily_dishes"), rs.getInt("max_week_menu"), rs.getInt("min_batch"),
                        rs.getInt("service_ring"), flags.getOrDefault(rs.getString("id"), Set.of())))
                .list();
    }

    public Hub hub(String id) {
        return activeHubs().stream().filter(h -> h.id().equals(id)).findFirst()
                .orElseThrow(() -> com.yemekkapimda.api.common.ApiException.notFound("hub " + id));
    }

    public List<Candidate> candidates() {
        return jdbc.sql("select id, name, neighborhood, lat, lng, h3_r8, status from hub_candidate order by id")
                .query((rs, i) -> new Candidate(rs.getString("id"), rs.getString("name"), rs.getString("neighborhood"),
                        rs.getDouble("lat"), rs.getDouble("lng"), rs.getString("h3_r8"), rs.getString("status")))
                .list();
    }

    public List<String> extensions() {
        return new ArrayList<>(jdbc.sql("select extname from pg_extension where extname in ('postgis','h3','h3_postgis') order by extname")
                .query(String.class).list());
    }

    /** h3-pg kuruluysa SQL tarafında hesaplanan kapsama (R__geo_analytics.sql); değilse boş. */
    public Map<String, Long> sqlCoverage() {
        Map<String, Long> out = new HashMap<>();
        boolean exists = jdbc.sql("select count(*) from pg_views where viewname = 'v_hub_coverage'")
                .query(Long.class).single() > 0;
        if (!exists) {
            return out;
        }
        jdbc.sql("select hub_id, users_in_ring from v_hub_coverage")
                .query(rs -> {
                    out.put(rs.getString("hub_id"), rs.getLong("users_in_ring"));
                });
        return out;
    }
}
