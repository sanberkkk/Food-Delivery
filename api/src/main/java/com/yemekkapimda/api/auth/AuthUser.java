package com.yemekkapimda.api.auth;

/**
 * Doğrulanmış istek sahibi. JWT'den okunur; veritabanına gitmeden yetki kontrolü yapılır.
 *
 * @param accountId user_account.id (UUID metin)
 * @param userId    bağlı app_user.id — adres girilmeden önce null
 * @param hubId     KITCHEN hesabının mutfağı — diğer rollerde null
 */
public record AuthUser(String accountId, String email, Role role, String userId, String hubId) {
}
