package com.yemekkapimda.api.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

/**
 * HS256 imzalı JWT üretir ve doğrular (RFC 7519). Yalnızca HS256 kabul edilir; "alg": "none" veya başka
 * algoritma içeren belirteçler reddedilir. İmza sabit zamanlı karşılaştırılır.
 */
@Component
public class JwtService {
    public static final String ISSUER = "yemekkapimda";
    private static final Duration CLOCK_SKEW = Duration.ofSeconds(30);
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64D = Base64.getUrlDecoder();

    private final byte[] secret;
    private final Duration ttl;
    private final Clock clock;
    private final ObjectMapper json;

    /** İki kurucu olduğu için Spring'e hangisini kullanacağı açıkça söylenir (diğeri testler için). */
    @Autowired
    public JwtService(AuthProperties props, Clock clock, ObjectMapper json) {
        this(decodeSecret(props.jwtSecret()), Duration.ofMinutes(props.tokenTtlMinutes() > 0 ? props.tokenTtlMinutes() : 720),
                clock, json);
    }

    JwtService(byte[] secret, Duration ttl, Clock clock, ObjectMapper json) {
        if (secret.length < 32) {
            throw new IllegalStateException("yk.auth.jwt-secret en az 32 bayt (base64) olmalı");
        }
        this.secret = secret.clone();
        this.ttl = ttl;
        this.clock = clock;
        this.json = json;
    }

    public record Token(String value, Instant expiresAt) {
    }

    public Token issue(AuthUser user) {
        Instant now = clock.instant();
        Instant exp = now.plus(ttl);
        ObjectNode header = json.createObjectNode().put("alg", "HS256").put("typ", "JWT");
        ObjectNode claims = json.createObjectNode()
                .put("iss", ISSUER)
                .put("sub", user.accountId())
                .put("email", user.email())
                .put("role", user.role().name())
                .put("iat", now.getEpochSecond())
                .put("exp", exp.getEpochSecond());
        if (user.userId() != null) {
            claims.put("uid", user.userId());
        }
        if (user.hubId() != null) {
            claims.put("hub", user.hubId());
        }
        String signingInput = encode(header) + "." + encode(claims);
        return new Token(signingInput + "." + B64.encodeToString(sign(signingInput)), exp);
    }

    /** Geçerli belirteç → kullanıcı; imza, algoritma, yayıncı veya süre hatalıysa boş. */
    public Optional<AuthUser> verify(String token) {
        if (token == null) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3) {
            return Optional.empty();
        }
        try {
            JsonNode header = json.readTree(B64D.decode(parts[0]));
            if (!"HS256".equals(header.path("alg").asText())) {
                return Optional.empty();
            }
            byte[] expected = sign(parts[0] + "." + parts[1]);
            if (!MessageDigest.isEqual(expected, B64D.decode(parts[2]))) {
                return Optional.empty();
            }
            JsonNode c = json.readTree(B64D.decode(parts[1]));
            if (!ISSUER.equals(c.path("iss").asText()) || !c.path("exp").canConvertToLong()) {
                return Optional.empty();
            }
            Instant exp = Instant.ofEpochSecond(c.get("exp").asLong());
            if (!clock.instant().isBefore(exp.plus(CLOCK_SKEW))) {
                return Optional.empty();
            }
            Role role = Role.valueOf(c.path("role").asText());
            String sub = c.path("sub").asText(null);
            if (sub == null || sub.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(new AuthUser(sub, c.path("email").asText(null), role,
                    c.path("uid").asText(null), c.path("hub").asText(null)));
        } catch (IllegalArgumentException | java.io.IOException e) {
            // bozuk base64 / JSON / bilinmeyen rol
            return Optional.empty();
        }
    }

    public Duration ttl() {
        return ttl;
    }

    private String encode(JsonNode node) {
        try {
            return B64.encodeToString(json.writeValueAsBytes(node));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private byte[] sign(String input) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(input.getBytes(StandardCharsets.US_ASCII));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 kullanılamıyor", e);
        }
    }

    static byte[] decodeSecret(String b64) {
        if (b64 == null || b64.isBlank()) {
            throw new IllegalStateException("yk.auth.jwt-secret tanımlı değil (YK_JWT_SECRET)");
        }
        return Base64.getDecoder().decode(b64.trim());
    }
}
