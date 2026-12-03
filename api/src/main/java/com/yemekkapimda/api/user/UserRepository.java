package com.yemekkapimda.api.user;

import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.common.HealthDataCipher;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.geo.H3Service;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class UserRepository {

    /** Kullanıcı + çözülmüş sağlık verisi + beğeniler. */
    public record User(String id, String name, String neighborhood, double lat, double lng,
                       String h3r7, String h3r8, String h3r9, String source, String subscriptionStatus,
                       List<String> allergies, boolean severe, Map<String, Integer> likes) {
    }

    public record UserSummary(String id, String name, String neighborhood, String source) {
    }

    private final JdbcClient jdbc;
    private final HealthDataCipher cipher;
    private final H3Service h3;
    private final AppProperties props;

    public UserRepository(JdbcClient jdbc, HealthDataCipher cipher, H3Service h3, AppProperties props) {
        this.jdbc = jdbc;
        this.cipher = cipher;
        this.h3 = h3;
        this.props = props;
    }

    public List<UserSummary> summaries() {
        return jdbc.sql("select id, display_name, neighborhood, source from app_user order by created_at, id")
                .query((rs, i) -> new UserSummary(rs.getString("id"), rs.getString("display_name"),
                        rs.getString("neighborhood"), rs.getString("source")))
                .list();
    }

    public long count() {
        return jdbc.sql("select count(*) from app_user").query(Long.class).single();
    }

    public User get(String id) {
        List<User> users = load("where u.id = :id", Map.of("id", id));
        if (users.isEmpty()) {
            throw ApiException.notFound("kullanıcı " + id);
        }
        return users.get(0);
    }

    public List<User> all() {
        return load("", Map.of());
    }

    private List<User> load(String where, Map<String, Object> params) {
        Map<String, Map<String, Integer>> likes = new HashMap<>();
        jdbc.sql("select user_id, item_id, score from user_preference")
                .query(rs -> {
                    likes.computeIfAbsent(rs.getString("user_id"), k -> new HashMap<>())
                            .put(rs.getString("item_id"), rs.getInt("score"));
                });
        List<User> out = new ArrayList<>();
        jdbc.sql("""
                        select u.id, u.display_name, u.neighborhood, u.lat, u.lng, u.h3_r7, u.h3_r8, u.h3_r9,
                               u.source, u.subscription_status, h.allergies_enc, h.severe
                        from app_user u left join user_health h on h.user_id = u.id
                        """ + where + " order by u.created_at, u.id")
                .params(params)
                .query(rs -> {
                    byte[] enc = rs.getBytes("allergies_enc");
                    String id = rs.getString("id");
                    out.add(new User(id, rs.getString("display_name"), rs.getString("neighborhood"),
                            rs.getDouble("lat"), rs.getDouble("lng"), rs.getString("h3_r7"), rs.getString("h3_r8"),
                            rs.getString("h3_r9"), rs.getString("source"), rs.getString("subscription_status"),
                            enc == null ? List.of() : cipher.decrypt(enc), rs.getBoolean("severe"),
                            likes.getOrDefault(id, Map.of())));
                });
        return out;
    }

    @Transactional
    public void insert(String id, String name, String neighborhood, double lat, double lng, String source,
                       List<String> allergies, boolean severe, Map<String, Integer> likes) {
        H3Service.Cells c = h3.cells(lat, lng);
        jdbc.sql("""
                        insert into app_user (id, display_name, neighborhood, lat, lng, h3_r7, h3_r8, h3_r9, source,
                                              subscription_status)
                        values (:id, :name, :nb, :lat, :lng, :r7, :r8, :r9, :source, :sub)""")
                .param("id", id).param("name", name).param("nb", neighborhood).param("lat", lat).param("lng", lng)
                .param("r7", c.r7()).param("r8", c.r8()).param("r9", c.r9()).param("source", source)
                .param("sub", "SUBSCRIBER".equals(source) ? "ACTIVE" : "NONE")
                .update();
        // Alerjisi olmayan kullanıcı için sağlık verisi satırı tutulmaz (KVKK: veri en aza indirme).
        if (!allergies.isEmpty()) {
            saveHealth(id, allergies, severe);
        }
        saveLikes(id, likes);
    }

    /** Adres değişikliği: koordinat ve H3 hücreleri yeniden hesaplanır. */
    @Transactional
    public void updateLocation(String id, double lat, double lng, String neighborhood) {
        H3Service.Cells c = h3.cells(lat, lng);
        jdbc.sql("""
                        update app_user set lat = :lat, lng = :lng, h3_r7 = :r7, h3_r8 = :r8, h3_r9 = :r9,
                                            neighborhood = coalesce(:nb, neighborhood)
                        where id = :id""")
                .param("id", id).param("lat", lat).param("lng", lng)
                .param("r7", c.r7()).param("r8", c.r8()).param("r9", c.r9()).param("nb", neighborhood)
                .update();
    }

    /** Bekleme listesinden aboneliğe geçiş (adres hizmet alanına girdiğinde). */
    public void promoteToSubscriber(String id) {
        jdbc.sql("""
                        update app_user set source = 'SUBSCRIBER', subscription_status = 'ACTIVE'
                        where id = :id and source = 'WAITLIST'""")
                .param("id", id).update();
    }

    /** Rıza geri çekildiğinde veya alerji listesi boşaltıldığında sağlık verisi silinir. */
    public void deleteHealth(String userId) {
        jdbc.sql("delete from user_health where user_id = :id").param("id", userId).update();
    }

    @Transactional
    public void saveHealth(String userId, List<String> allergies, boolean severe) {
        jdbc.sql("""
                        insert into user_health (user_id, allergies_enc, severe, key_version, consent_at)
                        values (:id, :enc, :severe, :kv, now())
                        on conflict (user_id) do update
                          set allergies_enc = excluded.allergies_enc, severe = excluded.severe,
                              key_version = excluded.key_version, updated_at = now()""")
                .param("id", userId).param("enc", cipher.encrypt(allergies)).param("severe", severe)
                .param("kv", props.healthKeyVersion())
                .update();
    }

    @Transactional
    public void saveLikes(String userId, Map<String, Integer> likes) {
        jdbc.sql("delete from user_preference where user_id = :id").param("id", userId).update();
        for (Map.Entry<String, Integer> e : new LinkedHashMap<>(likes).entrySet()) {
            int score = Math.max(1, Math.min(5, e.getValue()));
            jdbc.sql("insert into user_preference (user_id, item_id, score) values (:u, :i, :s)")
                    .param("u", userId).param("i", e.getKey()).param("s", score).update();
        }
    }
}
