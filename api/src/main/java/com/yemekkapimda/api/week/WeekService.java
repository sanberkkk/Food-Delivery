package com.yemekkapimda.api.week;

import com.yemekkapimda.api.common.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class WeekService {

    public record Week(String id, String label, LocalDate startsOn, OffsetDateTime cutoffAt, WeekStatus status,
                       int version) {
    }

    public record Transition(String from, String to, String actor, String note, OffsetDateTime at) {
    }

    private final JdbcClient jdbc;

    public WeekService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Planlanan (henüz teslim edilmemiş) en yeni hafta. */
    public Week current() {
        return jdbc.sql("""
                        select id, label, starts_on, cutoff_at, status, version from week
                        order by starts_on desc limit 1""")
                .query((rs, i) -> new Week(rs.getString("id"), rs.getString("label"),
                        rs.getObject("starts_on", LocalDate.class), rs.getObject("cutoff_at", OffsetDateTime.class),
                        WeekStatus.valueOf(rs.getString("status")), rs.getInt("version")))
                .optional()
                .orElseThrow(() -> ApiException.notFound("hafta"));
    }

    public Week get(String id) {
        return jdbc.sql("select id, label, starts_on, cutoff_at, status, version from week where id = :id")
                .param("id", id)
                .query((rs, i) -> new Week(rs.getString("id"), rs.getString("label"),
                        rs.getObject("starts_on", LocalDate.class), rs.getObject("cutoff_at", OffsetDateTime.class),
                        WeekStatus.valueOf(rs.getString("status")), rs.getInt("version")))
                .optional()
                .orElseThrow(() -> ApiException.notFound("hafta " + id));
    }

    /** Yeni hafta + o haftanın meal_assignment bölümü (partition). */
    @Transactional
    public void create(String id, String label, LocalDate startsOn, OffsetDateTime cutoffAt) {
        if (!id.matches("\\d{4}-W\\d{2}")) {
            throw ApiException.badRequest("WEEK_ID", "hafta kimliği YYYY-Www biçiminde olmalı");
        }
        jdbc.sql("insert into week (id, label, starts_on, cutoff_at) values (:id, :label, :s, :c)")
                .param("id", id).param("label", label).param("s", startsOn).param("c", cutoffAt)
                .update();
        String partition = "meal_assignment_" + id.toLowerCase().replace('-', '_');
        // id doğrulandı (yalnızca rakam ve W) — SQL enjeksiyonu riski yok.
        jdbc.sql("create table if not exists " + partition
                + " partition of meal_assignment for values in ('" + id + "')").update();
        audit(id, null, WeekStatus.DRAFT, "system", "hafta oluşturuldu");
    }

    /**
     * Geçiş kurala uygun değilse 409. Aynı duruma geçiş idempotenttir (no-op).
     * İyimser kilit: eşzamanlı iki geçişten yalnızca biri kazanır.
     */
    @Transactional
    public boolean transition(String weekId, WeekStatus to, String actor, String note) {
        Week w = get(weekId);
        if (w.status() == to) {
            return false;
        }
        if (!w.status().canMoveTo(to)) {
            throw ApiException.conflict("ILLEGAL_TRANSITION",
                    "Geçersiz durum geçişi: " + w.status() + " → " + to);
        }
        int n = jdbc.sql("""
                        update week set status = :to, version = version + 1, updated_at = now()
                        where id = :id and version = :v""")
                .param("to", to.name()).param("id", weekId).param("v", w.version())
                .update();
        if (n == 0) {
            throw ApiException.conflict("CONCURRENT_UPDATE", "Hafta başka bir işlem tarafından güncellendi");
        }
        audit(weekId, w.status(), to, actor, note);
        return true;
    }

    public List<Transition> transitions(String weekId) {
        return jdbc.sql("""
                        select from_status, to_status, actor, note, at from week_transition
                        where week_id = :id order by id desc limit 50""")
                .param("id", weekId)
                .query((rs, i) -> new Transition(rs.getString("from_status"), rs.getString("to_status"),
                        rs.getString("actor"), rs.getString("note"), rs.getObject("at", OffsetDateTime.class)))
                .list();
    }

    private void audit(String weekId, WeekStatus from, WeekStatus to, String actor, String note) {
        jdbc.sql("""
                        insert into week_transition (week_id, from_status, to_status, actor, note)
                        values (:w, :f, :t, :a, :n)""")
                .param("w", weekId).param("f", from == null ? null : from.name()).param("t", to.name())
                .param("a", actor).param("n", note)
                .update();
    }
}
