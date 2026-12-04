package com.yemekkapimda.api.geo;

import com.fasterxml.jackson.databind.JsonNode;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.geo.HubRepository.Candidate;
import com.yemekkapimda.api.geo.HubRepository.Hub;
import com.yemekkapimda.api.planning.OptimizerClient;
import com.yemekkapimda.api.planning.OptimizerDtos.CandidateIn;
import com.yemekkapimda.api.planning.OptimizerDtos.DemandCell;
import com.yemekkapimda.api.planning.OptimizerDtos.MclpRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Harita verisi (H3 res 8 talep hücreleri, hub halkaları) ve hub yeri seçimi (MCLP). */
@Service
public class GeoService {

    public record DemandCellView(String cell, long users, long waitlist, boolean covered) {
    }

    public record HubView(String id, String name, String neighborhood, double lat, double lng, String cell,
                          int serviceRing, int dailyCapacity, List<String> allergenFlags, List<String> ringCells,
                          Long usersInRingSql) {
    }

    public record MapData(List<DemandCellView> demand, List<HubView> hubs, List<Candidate> candidates,
                          Map<String, Object> stats) {
    }

    private final JdbcClient jdbc;
    private final HubRepository hubs;
    private final H3Service h3;
    private final OptimizerClient optimizer;

    public GeoService(JdbcClient jdbc, HubRepository hubs, H3Service h3, OptimizerClient optimizer) {
        this.jdbc = jdbc;
        this.hubs = hubs;
        this.h3 = h3;
        this.optimizer = optimizer;
    }

    private Set<String> coveredCells(List<Hub> hubList) {
        Set<String> covered = new HashSet<>();
        for (Hub h : hubList) {
            covered.addAll(h3.disk(h.h3r8(), h.serviceRing()));
        }
        return covered;
    }

    public MapData map() {
        List<Hub> hubList = hubs.activeHubs();
        Set<String> covered = coveredCells(hubList);
        Map<String, Long> sqlCoverage = hubs.sqlCoverage();
        List<DemandCellView> demand = jdbc.sql("select cell, users, waitlist from v_demand_r8 order by users desc")
                .query((rs, i) -> new DemandCellView(rs.getString("cell"), rs.getLong("users"),
                        rs.getLong("waitlist"), covered.contains(rs.getString("cell"))))
                .list();
        List<HubView> hubViews = hubList.stream().map(h -> new HubView(h.id(), h.name(), h.neighborhood(), h.lat(),
                h.lng(), h.h3r8(), h.serviceRing(), h.dailyCapacity(), new ArrayList<>(h.allergenFlags()),
                h3.disk(h.h3r8(), h.serviceRing()), sqlCoverage.get(h.id()))).toList();
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("cells", demand.size());
        stats.put("gapCells", demand.stream().filter(d -> !d.covered()).count());
        stats.put("usersInGap", demand.stream().filter(d -> !d.covered()).mapToLong(DemandCellView::users).sum());
        stats.put("waitlist", demand.stream().mapToLong(DemandCellView::waitlist).sum());
        stats.put("extensions", hubs.extensions());
        return new MapData(demand, hubViews, hubs.candidates(), stats);
    }

    public record HeatCell(String cell, long count) {
    }

    /** Talep ısı haritası. res 7 şehir, res 8 hub. Talep kullanıcı konumundadır; weekId haftayı doğrular. */
    public List<HeatCell> heatmap(int res) {
        if (res != H3Service.RES_CITY && res != H3Service.RES_HUB) {
            throw ApiException.badRequest("RES", "res 7 veya 8 olmalı");
        }
        String view = res == H3Service.RES_CITY ? "v_demand_r7" : "v_demand_r8";
        return jdbc.sql("select cell, users from " + view + " order by users desc")
                .query((rs, i) -> new HeatCell(rs.getString("cell"), rs.getLong("users")))
                .list();
    }

    /** Sabit k yeni mutfakla, mevcut hub'ların kapsamadığı talebi en çoklayan adayları seç. */
    public JsonNode mclp(int k, int ring) {
        if (k < 1 || k > 10) {
            throw ApiException.badRequest("K_RANGE", "k 1 ile 10 arasında olmalı");
        }
        List<Hub> hubList = hubs.activeHubs();
        List<DemandCell> demand = jdbc.sql("select cell, users from v_demand_r8")
                .query((rs, i) -> new DemandCell(rs.getString("cell"), rs.getLong("users"))).list();
        List<CandidateIn> candidates = hubs.candidates().stream()
                .filter(c -> !"REJECTED".equals(c.status()))
                .map(c -> new CandidateIn(c.id(), c.h3r8())).toList();
        return optimizer.mclp(new MclpRequest(demand, candidates, hubList.stream().map(Hub::h3r8).toList(),
                ring, k, 10.0));
    }
}
