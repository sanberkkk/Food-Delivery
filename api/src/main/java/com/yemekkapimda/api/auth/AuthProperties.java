package com.yemekkapimda.api.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param jwtSecret         HS256 anahtarı, base64, en az 32 bayt. Üretimde .env / gizli yönetiminden gelir.
 * @param tokenTtlMinutes   erişim belirtecinin ömrü
 * @param demoPassword      yalnızca demo modunda oluşturulan örnek hesapların şifresi
 * @param demoUsers         demo USER hesabı açılacak seed kullanıcıları (user-selen → selen@yemekkapimda.test)
 */
@ConfigurationProperties(prefix = "yk.auth")
public record AuthProperties(String jwtSecret, int tokenTtlMinutes, String demoPassword, java.util.List<String> demoUsers) {
}
