package com.yemekkapimda.api.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.config.AppProperties;
import com.yemekkapimda.api.geo.GeoService;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.planning.HubAssignmentService;
import com.yemekkapimda.api.planning.OptimizationJobService;
import com.yemekkapimda.api.planning.OptimizerClient;
import com.yemekkapimda.api.planning.PlanQueryService;
import com.yemekkapimda.api.planning.SwapService;
import com.yemekkapimda.api.seed.DataSeeder;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.week.WeekService;
import com.yemekkapimda.api.week.WeekStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class ApiController {

    private final CatalogRepository catalog;
    private final UserRepository users;
    private final HubRepository hubs;
    private final HubAssignmentService hubAssignment;
    private final WeekService weeks;
    private final OptimizationJobService jobs;
    private final SwapService swaps;
    private final PlanQueryService queries;
    private final GeoService geo;
    private final OptimizerClient optimizer;
    private final DataSeeder seeder;
    private final AppProperties props;

    public ApiController(CatalogRepository catalog, UserRepository users, HubRepository hubs,
                         HubAssignmentService hubAssignment, WeekService weeks, OptimizationJobService jobs,
                         SwapService swaps, PlanQueryService queries, GeoService geo, OptimizerClient optimizer,
                         DataSeeder seeder, AppProperties props) {
        this.catalog = catalog;
        this.users = users;
        this.hubs = hubs;
        this.hubAssignment = hubAssignment;
        this.weeks = weeks;
        this.jobs = jobs;
        this.swaps = swaps;
        this.queries = queries;
        this.geo = geo;
        this.optimizer = optimizer;
        this.seeder = seeder;
        this.props = props;
    }

    // ------------------------------------------------------------ özet ve katalog
    @GetMapping("/overview")
    public Map<String, Object> overview() {
        return queries.overview();
    }

    @GetMapping("/catalog")
    public Map<String, Object> catalog() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("allergens", catalog.allergens());
        out.put("ingredients", catalog.ingredients());
        out.put("dishes", catalog.dishes());
        return out;
    }

    // ------------------------------------------------------------ kullanıcılar
    @GetMapping("/users")
    public List<UserRepository.UserSummary> users() {
        return users.summaries();
    }

    /** Demo profili. Üretimde yalnızca kullanıcının kendisi (kimlik doğrulama ile) görebilir. */
    @GetMapping("/users/{id}")
    public Map<String, Object> user(@PathVariable String id) {
        UserRepository.User u = users.get(id);
        HubAssignmentService.Match m = hubAssignment.preview(u, hubs.activeHubs());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", u);
        out.put("hubPreview", m);
        out.put("editable", weeks.current().status().preferencesEditable());
        return out;
    }

    public record PreferencesBody(@NotNull @Size(max = 14) List<String> allergies, boolean severe,
                                  @NotNull Map<String, Integer> likes, boolean consent) {
    }

    @PutMapping("/users/{id}/preferences")
    public Map<String, Object> savePreferences(@PathVariable String id, @Valid @RequestBody PreferencesBody body) {
        if (!weeks.current().status().preferencesEditable()) {
            throw ApiException.conflict("PREFERENCES_LOCKED",
                    "Tercih penceresi kapalı; bu haftanın tercihleri kilitlendi");
        }
        if (!body.allergies().isEmpty() && !body.consent()) {
            throw ApiException.badRequest("CONSENT_REQUIRED",
                    "Alerji bilgisi sağlık verisidir; kaydetmek için açık rıza gerekli (KVKK m.6)");
        }
        Set<String> known = catalog.allergens().stream().map(CatalogRepository.Allergen::id).collect(Collectors.toSet());
        for (String a : body.allergies()) {
            if (!known.contains(a)) {
                throw ApiException.badRequest("UNKNOWN_ALLERGEN", "Bilinmeyen alerjen: " + a);
            }
        }
        users.get(id);
        users.saveHealth(id, body.allergies(), body.severe());
        users.saveLikes(id, body.likes());
        return user(id);
    }

    public record WaitlistBody(@DecimalMin("35.0") @DecimalMax("43.0") double lat,
                               @DecimalMin("25.0") @DecimalMax("45.0") double lng,
                               @Size(max = 80) String name) {
    }

    @PostMapping("/waitlist")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> waitlist(@Valid @RequestBody WaitlistBody body) {
        String id = "waitlist-" + UUID.randomUUID().toString().substring(0, 8);
        String name = body.name() == null || body.name().isBlank() ? "Bekleme listesi" : body.name();
        users.insert(id, name, "Haritadan pin", body.lat(), body.lng(), "WAITLIST", List.of(), false, Map.of());
        return Map.of("id", id);
    }

    // ------------------------------------------------------------ haftalık döngü
    @GetMapping("/weeks/current")
    public Map<String, Object> currentWeek() {
        WeekService.Week w = weeks.current();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("week", w);
        out.put("jobs", queries.jobs(w.id()));
        out.put("transitions", weeks.transitions(w.id()));
        out.put("assignmentReasons", queries.assignmentReasons(w.id()));
        out.put("shortBatches", queries.shortBatches(w.id()));
        out.put("batchApproved", queries.batchApproved(w.id()));
        return out;
    }

    /** Cut-off'u elle tetikle (normalde CutoffScheduler yapar). */
    @PostMapping("/weeks/current/lock")
    public Map<String, Object> lock() {
        WeekService.Week w = weeks.current();
        int n = jobs.lockAndEnqueue(w.id(), "admin");
        return Map.of("weekId", w.id(), "jobs", n);
    }

    public record TransitionBody(@NotNull WeekStatus to) {
    }

    @PostMapping("/weeks/current/transition")
    public Map<String, Object> transition(@Valid @RequestBody TransitionBody body) {
        if (body.to() == WeekStatus.LOCKED) {
            return lock();
        }
        if (body.to() == WeekStatus.OPTIMIZED) {
            throw ApiException.conflict("SYSTEM_ONLY", "OPTIMIZED durumuna yalnızca optimizasyon işleri bitince geçilir");
        }
        WeekService.Week w = weeks.current();
        if (body.to() == WeekStatus.CONFIRMED) {
            queries.requireBatchApprovalForConfirm(w.id());
        }
        String note = body.to() == WeekStatus.CONFIRMED && queries.batchApproved(w.id())
                ? "minimum parti istisnası onaylı"
                : null;
        weeks.transition(w.id(), body.to(), "admin", note);
        return currentWeek();
    }

    @PostMapping("/weeks/current/batch-approval")
    public Map<String, Object> approveShortBatches() {
        WeekService.Week w = weeks.current();
        queries.approveShortBatches(w.id(), "admin");
        return currentWeek();
    }

    @PostMapping("/weeks/current/retry-failed")
    public Map<String, Object> retryFailed() {
        WeekService.Week w = weeks.current();
        return Map.of("requeued", jobs.retryFailed(w.id()));
    }

    @GetMapping("/weeks/current/menu")
    public PlanQueryService.UserMenu menu(@RequestParam String userId) {
        return queries.userMenu(weeks.current().id(), userId);
    }

    public record SwapBody(@NotNull String userId, @Min(0) @Max(6) int day, @NotNull String dishId) {
    }

    @PostMapping("/weeks/current/swap")
    public PlanQueryService.UserMenu swap(@Valid @RequestBody SwapBody body) {
        String weekId = weeks.current().id();
        swaps.swap(weekId, body.userId(), body.day(), body.dishId());
        return queries.userMenu(weekId, body.userId());
    }

    @GetMapping("/weeks/current/kitchen")
    public List<PlanQueryService.KitchenHub> kitchen() {
        return queries.kitchen(weeks.current().id());
    }

    // ------------------------------------------------------------ coğrafya
    @GetMapping("/geo/map")
    public GeoService.MapData map() {
        return geo.map();
    }

    @PostMapping("/geo/mclp")
    public JsonNode mclp(@RequestParam(defaultValue = "1") int k, @RequestParam(defaultValue = "4") int ring) {
        return geo.mclp(k, ring);
    }

    // ------------------------------------------------------------ operasyon
    @GetMapping("/ops/system")
    public Map<String, Object> system() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("optimizerUp", optimizer.healthy());
        out.put("optimizerUrl", props.optimizerUrl());
        out.put("optimizerMode", optimizer.mock() ? "mock" : "real");
        out.put("dbExtensions", hubs.extensions());
        out.put("jobConcurrency", props.jobConcurrency());
        out.put("timeLimitSec", props.optimizerTimeLimitSec());
        out.put("demoMode", props.demoMode());
        return out;
    }

    @PostMapping("/demo/reset")
    public Map<String, Object> reset() {
        if (!props.demoMode()) {
            throw ApiException.conflict("DEMO_DISABLED", "Demo modu kapalı");
        }
        seeder.reset();
        return overview();
    }
}
