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
     * @param user    doğrulanmış kullanıcı; belirteç yok/geçersizse null
     */
    public static Decision decide(Access rule, boolean apiV1, AuthUser user) {
        if (rule == null) {
            // Eski demo uçları (/api/...) şimdilik açık; /api/v1'de kural unutulduysa kapalı.
            return apiV1 ? Decision.MISSING_RULE : Decision.ALLOW;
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
