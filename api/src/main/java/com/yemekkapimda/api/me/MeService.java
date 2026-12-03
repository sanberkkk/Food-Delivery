package com.yemekkapimda.api.me;

import com.yemekkapimda.api.auth.AccountRepository;
import com.yemekkapimda.api.auth.AuthUser;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.geo.HubRepository;
import com.yemekkapimda.api.planning.HubAssignmentService;
import com.yemekkapimda.api.user.UserRepository;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Oturumdaki hesabı app_user kaydına bağlar ve adres işlemlerini yürütür.
 * Kullanıcı id'si belirteçten değil veritabanından okunur: adres ilk kez girildiğinde hesap yeni bağlanır
 * ve eldeki belirteçte bu bilgi henüz yoktur.
 */
@Service
public class MeService {

    public record Address(String userId, double lat, double lng, String neighborhood, String h3R7, String h3R8,
                          String h3R9, String hubId, String hubName, String reason, String source,
                          String effectiveFrom) {
    }

    private final AccountRepository accounts;
    private final UserRepository users;
    private final HubRepository hubs;
    private final HubAssignmentService hubAssignment;
    private final WeekService weeks;

    public MeService(AccountRepository accounts, UserRepository users, HubRepository hubs,
                     HubAssignmentService hubAssignment, WeekService weeks) {
        this.accounts = accounts;
        this.users = users;
        this.hubs = hubs;
        this.hubAssignment = hubAssignment;
        this.weeks = weeks;
    }

    /** Hesaba bağlı app_user; adres girilmemişse 409 ADDRESS_REQUIRED. */
    public String userId(AuthUser me) {
        String id = account(me).userId();
        if (id == null) {
            throw ApiException.conflict("ADDRESS_REQUIRED", "Önce teslimat adresinizi haritadan seçin");
        }
        return id;
    }

    public Address address(AuthUser me) {
        return view(users.get(userId(me)));
    }

    @Transactional
    public Address putAddress(AuthUser me, double lat, double lng, String neighborhood) {
        AccountRepository.Account account = account(me);
        String nb = neighborhood == null || neighborhood.isBlank() ? null : neighborhood.trim();
        String id = account.userId();
        if (id == null) {
            id = UUID.randomUUID().toString();
            // Önce bekleme listesi olarak açılır; hizmet alanındaysa hemen aboneye çevrilir.
            users.insert(id, account.displayName(), nb == null ? "Haritadan seçildi" : nb, lat, lng, "WAITLIST",
                    List.of(), false, Map.of());
            accounts.linkUser(account.id(), id);
        } else {
            users.updateLocation(id, lat, lng, nb);
        }
        UserRepository.User u = users.get(id);
        HubAssignmentService.Match m = hubAssignment.preview(u, hubs.activeHubs());
        if (m.hubId() != null && "WAITLIST".equals(u.source())) {
            users.promoteToSubscriber(id);
            u = users.get(id);
        }
        return view(u);
    }

    private Address view(UserRepository.User u) {
        HubAssignmentService.Match m = hubAssignment.preview(u, hubs.activeHubs());
        String hubName = m.hubId() == null ? null
                : hubs.activeHubs().stream().filter(h -> h.id().equals(m.hubId())).map(HubRepository.Hub::name)
                .findFirst().orElse(null);
        // Bu haftanın hub ataması cut-off'ta yapılır; sonrasında yapılan değişiklik gelecek haftaya yansır.
        String effective = weeks.current().status().preferencesEditable() ? "THIS_WEEK" : "NEXT_WEEK";
        return new Address(u.id(), u.lat(), u.lng(), u.neighborhood(), u.h3r7(), u.h3r8(), u.h3r9(), m.hubId(),
                hubName, m.hubId() == null ? m.reason() : "ATANABILIR", u.source(), effective);
    }

    private AccountRepository.Account account(AuthUser me) {
        return accounts.findById(me.accountId()).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                "UNAUTHENTICATED", "Hesap bulunamadı; tekrar giriş yapın"));
    }
}
