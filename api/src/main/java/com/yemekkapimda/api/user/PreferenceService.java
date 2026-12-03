package com.yemekkapimda.api.user;

import com.yemekkapimda.api.catalog.CatalogRepository;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.week.WeekService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Alerji + beğeni kaydı ve KVKK rızası. Hem /api/v1/me/preferences hem eski demo ucu bunu kullanır,
 * böylece kural tek yerde durur:
 * <ul>
 *   <li>Yalnızca hafta DRAFT iken (409 PREFERENCES_LOCKED).</li>
 *   <li>Alerji varsa geçerli metin sürümüne açık rıza zorunlu (400 CONSENT_REQUIRED, 409 CONSENT_OUTDATED).</li>
 *   <li>Alerji listesi boşaltılırsa veya rıza geri çekilirse sağlık verisi silinir.</li>
 * </ul>
 */
@Service
public class PreferenceService {

    public record Preferences(List<String> allergens, boolean severeAllergy, boolean consent, String consentVersion,
                              OffsetDateTime consentAt, String currentConsentVersion, Map<String, Integer> dishScores,
                              boolean editable) {
    }

    private final UserRepository users;
    private final ConsentRepository consents;
    private final CatalogRepository catalog;
    private final WeekService weeks;

    public PreferenceService(UserRepository users, ConsentRepository consents, CatalogRepository catalog,
                             WeekService weeks) {
        this.users = users;
        this.consents = consents;
        this.catalog = catalog;
        this.weeks = weeks;
    }

    public Preferences get(String userId) {
        UserRepository.User u = users.get(userId);
        var latest = consents.latest(userId, ConsentTexts.HEALTH_DATA).orElse(null);
        boolean valid = latest != null && latest.granted()
                && ConsentTexts.HEALTH_DATA_CURRENT.equals(latest.textVersion());
        return new Preferences(u.allergies(), u.severe(), valid,
                latest == null ? null : latest.textVersion(), latest == null ? null : latest.at(),
                ConsentTexts.HEALTH_DATA_CURRENT, u.likes(), weeks.current().status().preferencesEditable());
    }

    @Transactional
    public Preferences save(String userId, List<String> allergens, boolean severe, boolean consent,
                            String consentVersion, Map<String, Integer> dishScores, String actor) {
        users.get(userId); // 404 değilse devam
        if (!weeks.current().status().preferencesEditable()) {
            throw ApiException.conflict("PREFERENCES_LOCKED",
                    "Tercih penceresi kapalı; bu haftanın tercihleri kilitlendi");
        }
        List<String> cleanAllergens = List.copyOf(new LinkedHashSet<>(allergens == null ? List.of() : allergens));
        validateAllergens(cleanAllergens);
        Map<String, Integer> scores = dishScores == null ? Map.of() : dishScores;
        validateScores(scores);

        var latest = consents.latest(userId, ConsentTexts.HEALTH_DATA).orElse(null);
        boolean hadValidConsent = latest != null && latest.granted()
                && ConsentTexts.HEALTH_DATA_CURRENT.equals(latest.textVersion());

        if (!cleanAllergens.isEmpty()) {
            if (!consent) {
                throw ApiException.badRequest("CONSENT_REQUIRED",
                        "Alerji bilgisi sağlık verisidir; kaydetmek için açık rıza gerekli (KVKK m.6)");
            }
            if (!ConsentTexts.HEALTH_DATA_CURRENT.equals(consentVersion)) {
                throw ApiException.conflict("CONSENT_OUTDATED",
                        "Rıza metni güncellendi; lütfen güncel metni (" + ConsentTexts.HEALTH_DATA_CURRENT
                                + ") okuyup yeniden onaylayın");
            }
            if (!hadValidConsent) {
                consents.record(userId, ConsentTexts.HEALTH_DATA, ConsentTexts.HEALTH_DATA_CURRENT, true, actor);
            }
            users.saveHealth(userId, cleanAllergens, severe);
        } else {
            users.deleteHealth(userId);
            if (!consent && latest != null && latest.granted()) {
                consents.record(userId, ConsentTexts.HEALTH_DATA, latest.textVersion(), false, actor);
            }
        }
        users.saveLikes(userId, scores);
        return get(userId);
    }

    private void validateAllergens(List<String> allergens) {
        Set<String> known = catalog.allergens().stream().map(CatalogRepository.Allergen::id).collect(Collectors.toSet());
        for (String a : allergens) {
            if (!known.contains(a)) {
                throw ApiException.badRequest("UNKNOWN_ALLERGEN", "Bilinmeyen alerjen: " + a);
            }
        }
    }

    private void validateScores(Map<String, Integer> scores) {
        if (scores.isEmpty()) {
            return;
        }
        Set<String> dishes = catalog.dishes().stream().map(CatalogRepository.Dish::id).collect(Collectors.toSet());
        for (Map.Entry<String, Integer> e : scores.entrySet()) {
            if (!dishes.contains(e.getKey())) {
                throw ApiException.badRequest("UNKNOWN_DISH", "Bilinmeyen yemek: " + e.getKey());
            }
            if (e.getValue() == null || e.getValue() < 1 || e.getValue() > 5) {
                throw ApiException.badRequest("INVALID_SCORE", "Puan 1–5 arası olmalı: " + e.getKey());
            }
        }
    }
}
