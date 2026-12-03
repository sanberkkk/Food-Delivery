package com.yemekkapimda.api.user;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;

/** consent tablosu (V101): yalnızca ekleme yapılır, geçmiş korunur. */
@Repository
public class ConsentRepository {

    public record Consent(String kind, String textVersion, boolean granted, String actor, OffsetDateTime at) {
    }

    private final JdbcClient jdbc;

    public ConsentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Consent> latest(String userId, String kind) {
        return jdbc.sql("""
                        select kind, text_version, granted, actor, at from consent
                        where user_id = :u and kind = :k order by at desc, id desc limit 1""")
                .param("u", userId).param("k", kind)
                .query((rs, i) -> new Consent(rs.getString("kind"), rs.getString("text_version"),
                        rs.getBoolean("granted"), rs.getString("actor"), rs.getObject("at", OffsetDateTime.class)))
                .optional();
    }

    public void record(String userId, String kind, String textVersion, boolean granted, String actor) {
        jdbc.sql("""
                        insert into consent (user_id, kind, text_version, granted, actor)
                        values (:u, :k, :v, :g, :a)""")
                .param("u", userId).param("k", kind).param("v", textVersion).param("g", granted).param("a", actor)
                .update();
    }
}
