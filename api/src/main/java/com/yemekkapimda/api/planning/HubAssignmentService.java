package com.yemekkapimda.api.planning;

import com.yemekkapimda.api.geo.H3Service;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.geo.HubRepository.Hub;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.user.UserRepository.User;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Kullanıcı → hub eşleştirmesi (H3 grid mesafesi).
 * Kural sırası: hizmet halkası içinde mi → çapraz bulaşma güvenli mi → en yakın hub →
 * hub kapasitesi doluysa sıradaki güvenli hub → hiçbiri yoksa kapasite bekleme listesi.
 */
@Service
public class HubAssignmentService {

    public record Match(String userId, String hubId, long distance, String reason) {
    }

    private final H3Service h3;
    private final HubRepository hubs;
    private final UserRepository users;
    private final JdbcClient jdbc;

    public HubAssignmentService(H3Service h3, HubRepository hubs, UserRepository users, JdbcClient jdbc) {
        this.h3 = h3;
        this.hubs = hubs;
        this.users = users;
        this.jdbc = jdbc;
    }

    /** Kapasiteyi hesaba katmadan, tek kullanıcı için en yakın güvenli hub (önizleme). */
    public Match preview(User u, List<Hub> hubList) {
        List<Match> options = options(u, hubList);
        if (options.isEmpty()) {
            return new Match(u.id(), null, -1, reasonWithoutHub(u, hubList));
        }
        return options.get(0);
    }

    List<Match> options(User u, List<Hub> hubList) {
        List<Match> out = new ArrayList<>();
        for (Hub h : hubList) {
            long d = h3.distance(u.h3r8(), h.h3r8());
            if (d > h.serviceRing()) {
                continue;
            }
            if (!Scoring.hubSafe(h.allergenFlags(), u.allergies(), u.severe())) {
                continue;
            }
            out.add(new Match(u.id(), h.id(), d, "HALKA_ICINDE"));
        }
        out.sort(Comparator.comparingLong(Match::distance).thenComparing(Match::hubId));
        return out;
    }

    private String reasonWithoutHub(User u, List<Hub> hubList) {
        boolean inAnyRing = hubList.stream().anyMatch(h -> h3.distance(u.h3r8(), h.h3r8()) <= h.serviceRing());
        return inAnyRing ? "CAPRAZ_BULASMA" : "KAPSAMA_DISI";
    }

    /**
     * Kilit anında tüm aktif aboneleri hub'lara dağıtır ve hub_assignment'a yazar.
     * Öncelik: kayıt sırası (önce gelen önce hizmet alır); mesafe eşitlikte belirleyici.
     */
    @Transactional
    public Map<String, List<User>> assignForWeek(String weekId) {
        List<Hub> hubList = hubs.activeHubs();
        Map<String, Integer> load = new HashMap<>();
        Map<String, List<User>> byHub = new HashMap<>();
        hubList.forEach(h -> byHub.put(h.id(), new ArrayList<>()));
        jdbc.sql("delete from hub_assignment where week_id = :w").param("w", weekId).update();
        for (User u : users.all()) {
            String hubId = null;
            String reason;
            if (!"SUBSCRIBER".equals(u.source())) {
                reason = "BEKLEME_LISTESI";
            } else if (!"ACTIVE".equals(u.subscriptionStatus())) {
                reason = "ODEME_" + u.subscriptionStatus();
            } else {
                List<Match> opts = options(u, hubList);
                reason = opts.isEmpty() ? reasonWithoutHub(u, hubList) : "KAPASITE_DOLU";
                for (Match m : opts) {
                    Hub h = hubList.stream().filter(x -> x.id().equals(m.hubId())).findFirst().orElseThrow();
                    int used = load.getOrDefault(h.id(), 0);
                    if (used < h.dailyCapacity()) {
                        load.put(h.id(), used + 1);
                        hubId = h.id();
                        reason = "ATANDI";
                        byHub.get(h.id()).add(u);
                        break;
                    }
                }
            }
            jdbc.sql("insert into hub_assignment (week_id, user_id, hub_id, reason) values (:w, :u, :h, :r)")
                    .param("w", weekId).param("u", u.id()).param("h", hubId).param("r", reason)
                    .update();
        }
        return byHub;
    }
}
