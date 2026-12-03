package com.yemekkapimda.api.auth;

import com.yemekkapimda.api.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.regex.Pattern;

@Service
public class AuthService {
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]{1,64}@[^@\\s]+\\.[^@\\s]{2,}$");
    public static final int MIN_PASSWORD = 8;
    public static final int MAX_PASSWORD = 128;
    /** Bilinmeyen e-postada da aynı süre harcansın diye (hesap var mı sızmasın). */
    private static final String DUMMY_HASH = PasswordHasher.hash("zamanlama-esitleme-icin");

    public record TokenResponse(String accessToken, String tokenType, long expiresIn, String role, String accountId,
                                String userId, String hubId) {
    }

    private final AccountRepository accounts;
    private final JwtService jwt;

    public AuthService(AccountRepository accounts, JwtService jwt) {
        this.accounts = accounts;
        this.jwt = jwt;
    }

    /** Kayıt her zaman USER rolüyle yapılır; KITCHEN/ADMIN hesaplarını yalnızca yönetim açar. */
    public TokenResponse register(String email, String password, String displayName) {
        String e = normalizeEmail(email);
        if (!EMAIL.matcher(e).matches() || e.length() > 254) {
            throw ApiException.badRequest("INVALID_EMAIL", "Geçerli bir e-posta adresi girin");
        }
        if (password == null || password.length() < MIN_PASSWORD || password.length() > MAX_PASSWORD) {
            throw ApiException.badRequest("WEAK_PASSWORD",
                    "Şifre " + MIN_PASSWORD + "–" + MAX_PASSWORD + " karakter olmalı");
        }
        String name = displayName == null || displayName.isBlank() ? e.substring(0, e.indexOf('@')) : displayName.trim();
        if (!accounts.insert(e, PasswordHasher.hash(password), Role.USER, name, null, null)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Bu e-posta ile kayıtlı bir hesap var");
        }
        AccountRepository.Account created = accounts.findByEmail(e).orElseThrow();
        return token(created.toAuthUser());
    }

    public TokenResponse login(String email, String password) {
        String e = normalizeEmail(email);
        AccountRepository.Account a = accounts.findByEmail(e).orElse(null);
        boolean ok = PasswordHasher.matches(password == null ? "" : password, a == null ? DUMMY_HASH : a.passwordHash());
        if (a == null || !ok) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "E-posta veya şifre hatalı");
        }
        accounts.touchLogin(a.id());
        return token(a.toAuthUser());
    }

    private TokenResponse token(AuthUser user) {
        JwtService.Token t = jwt.issue(user);
        return new TokenResponse(t.value(), "Bearer", jwt.ttl().toSeconds(), user.role().name(), user.accountId(),
                user.userId(), user.hubId());
    }

    static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
