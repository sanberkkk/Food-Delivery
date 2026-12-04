package com.yemekkapimda.api.auth;

import java.util.Arrays;

/**
 * Yetki kararı; HTTP'den bağımsız olduğu için birim testiyle doğrulanır.
 * Karar yolu değil uç noktanın (controller metodunun) ek açıklamasına göre verilir; böylece
 * "/api/v1//admin" gibi yol oyunları kuralı atlatamaz.
 */
public final class AccessPolicy {

    public enum Decision { ALLOW, UNAUTHENTICATED, FORBIDDEN, MISSING_RULE }

    private AccessPolicy() {
    }

    /**
     * @param rule    metottaki, yoksa sınıftaki {@link Access}; hiç yoksa null
     * @param apiV1   uç nokta /api/v1 altında mı (sınıfın @RequestMapping'ine göre)
     * @param demoMode eski demo uçları etkin mi
     * @param user    doğrulanmış kullanıcı; belirteç yok/geçersizse null
     */
    public static Decision decide(Access rule, boolean apiV1, boolean demoMode, AuthUser user) {
        if (rule == null) {
            // Eski uçlar sadece yerel demo modunda açık; v1 her zaman yetki kuralı ister.
            return !apiV1 && demoMode ? Decision.ALLOW : Decision.MISSING_RULE;
        }
        if (rule.open()) {
            return Decision.ALLOW;
        }
        if (user == null) {
            return Decision.UNAUTHENTICATED;
        }
        Role[] allowed = rule.value();
        if (allowed.length == 0 || Arrays.asList(allowed).contains(user.role())) {
            return Decision.ALLOW;
        }
        return Decision.FORBIDDEN;
    }
}
