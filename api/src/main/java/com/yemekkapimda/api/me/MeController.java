package com.yemekkapimda.api.me;

import com.yemekkapimda.api.auth.Access;
import com.yemekkapimda.api.auth.AuthInterceptor;
import com.yemekkapimda.api.auth.AuthUser;
import com.yemekkapimda.api.auth.Role;
import com.yemekkapimda.api.user.PreferenceService;
import com.yemekkapimda.api.user.SubscriptionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** contracts/openapi.yaml → tag "me". Yalnızca USER rolü. */
@RestController
@RequestMapping("/api/v1/me")
@Access(Role.USER)
public class MeController {

    /** Türkiye sınırları; harita dışı hatalı pinleri erken reddetmek için. */
    public record AddressBody(@DecimalMin("35.0") @DecimalMax("43.0") double lat,
                              @DecimalMin("25.0") @DecimalMax("45.0") double lng,
                              @Size(max = 80) String neighborhood) {
    }

    public record PreferencesBody(@NotNull @Size(max = 14) List<String> allergens, boolean severeAllergy,
                                  boolean consent, @Size(max = 40) String consentVersion,
                                  @Size(max = 200) Map<String, Integer> dishScores) {
    }

    public record SubscriptionBody(@NotNull @Size(min = 1, max = 5) List<String> days, int mealsPerDay) {
    }

    private final MeService me;
    private final PreferenceService preferences;
    private final SubscriptionService subscriptions;
    private final WeekOrderService orders;
    private final FeedbackService feedback;

    public MeController(MeService me, PreferenceService preferences, SubscriptionService subscriptions, WeekOrderService orders, FeedbackService feedback) {
        this.me = me;
        this.preferences = preferences;
        this.subscriptions = subscriptions;
        this.orders = orders;
        this.feedback = feedback;
    }

    @GetMapping("/address")
    public MeService.Address address(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user) {
        return me.address(user);
    }

    @PutMapping("/address")
    public MeService.Address putAddress(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                        @Valid @RequestBody AddressBody body) {
        return me.putAddress(user, body.lat(), body.lng(), body.neighborhood());
    }

    @GetMapping("/preferences")
    public PreferenceService.Preferences preferences(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user) {
        return preferences.get(me.userId(user));
    }

    @PutMapping("/preferences")
    public PreferenceService.Preferences putPreferences(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                                        @Valid @RequestBody PreferencesBody body) {
        return preferences.save(me.userId(user), body.allergens(), body.severeAllergy(), body.consent(),
                body.consentVersion(), body.dishScores(), user.accountId());
    }

    @GetMapping("/weeks/{weekId}/order")
    public WeekOrderService.Order order(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                        @org.springframework.web.bind.annotation.PathVariable("weekId") String weekId) {
        return orders.get(weekId, me.userId(user));
    }

    public record SwapBody(@jakarta.validation.constraints.NotBlank String dishId) {}

    @GetMapping("/weeks/{weekId}/alternatives")
    public List<WeekOrderService.Dish> alternatives(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
            @org.springframework.web.bind.annotation.PathVariable("weekId") String weekId,
            @org.springframework.web.bind.annotation.RequestParam("date") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate date) {
        return orders.alternatives(weekId, me.userId(user), date);
    }

    @PutMapping("/weeks/{weekId}/order/items/{date}")
    public WeekOrderService.Order swap(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
            @org.springframework.web.bind.annotation.PathVariable("weekId") String weekId,
            @org.springframework.web.bind.annotation.PathVariable("date") @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate date,
            @Valid @RequestBody SwapBody body) {
        return orders.swap(weekId, me.userId(user), date, body.dishId());
    }

    public record FeedbackBody(@jakarta.validation.constraints.NotBlank @Size(max = 32) String orderItemId,
                               @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(5) int score) {}

    @org.springframework.web.bind.annotation.PostMapping("/feedback")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void feedback(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user, @Valid @RequestBody FeedbackBody body) {
        feedback.save(me.userId(user), body.orderItemId(), body.score());
    }

    @GetMapping("/subscription")
    public SubscriptionService.Subscription subscription(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user) {
        return subscriptions.get(me.userId(user));
    }

    @PutMapping("/subscription")
    public SubscriptionService.Subscription putSubscription(@RequestAttribute(AuthInterceptor.ATTR) AuthUser user,
                                                            @Valid @RequestBody SubscriptionBody body) {
        return subscriptions.save(me.userId(user), body.days(), body.mealsPerDay());
    }
}
