package com.yemekkapimda.api.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {
    private static final byte[] SECRET = "test-secret-test-secret-test-secret!!".getBytes(StandardCharsets.UTF_8);
    private static final Instant NOW = Instant.parse("2026-12-03T10:00:00Z");
    private final ObjectMapper json = new ObjectMapper();

    private JwtService at(Instant now) {
        return new JwtService(SECRET, Duration.ofHours(12), Clock.fixed(now, ZoneOffset.UTC), json);
    }

    private final AuthUser ayse = new AuthUser("acc-1", "ayse@yemekkapimda.test", Role.USER, "user-ayse", null);

    @Test
    void issuedTokenVerifiesToSameUser() {
        JwtService jwt = at(NOW);
        assertThat(jwt.verify(jwt.issue(ayse).value())).contains(ayse);
        AuthUser kitchen = new AuthUser("acc-2", "m@x.test", Role.KITCHEN, null, "hub-kadikoy");
        assertThat(jwt.verify(jwt.issue(kitchen).value())).contains(kitchen);
    }

    @Test
    void changedRoleBreaksSignature() {
        JwtService jwt = at(NOW);
        String[] p = jwt.issue(ayse).value().split("\\.");
        String payload = new String(Base64.getUrlDecoder().decode(p[1]), StandardCharsets.UTF_8).replace("\"USER\"", "\"ADMIN\"");
        String forged = p[0] + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes()) + "." + p[2];
        assertThat(jwt.verify(forged)).isEmpty();
    }

    @Test
    void algNoneAndGarbageAreRejected() {
        JwtService jwt = at(NOW);
        String[] p = jwt.issue(ayse).value().split("\\.");
        String none = Base64.getUrlEncoder().withoutPadding().encodeToString("{\"alg\":\"none\"}".getBytes()) + "." + p[1] + ".";
        assertThat(jwt.verify(none)).isEmpty();
        assertThat(jwt.verify("abc")).isEmpty();
        assertThat(jwt.verify("a.b.c")).isEmpty();
        assertThat(jwt.verify(null)).isEmpty();
    }

    @Test
    void otherSecretIsRejected() {
        String token = at(NOW).issue(ayse).value();
        JwtService other = new JwtService("another-secret-another-secret-12345".getBytes(), Duration.ofHours(12),
                Clock.fixed(NOW, ZoneOffset.UTC), json);
        assertThat(other.verify(token)).isEmpty();
    }

    @Test
    void expiresAfterTtlPlusSkew() {
        String token = at(NOW).issue(ayse).value();
        assertThat(at(NOW.plus(Duration.ofHours(11))).verify(token)).isPresent();
        assertThat(at(NOW.plus(Duration.ofHours(12)).plusSeconds(31)).verify(token)).isEmpty();
    }

    @Test
    void shortSecretFailsFast() {
        assertThatThrownBy(() -> new JwtService("short".getBytes(), Duration.ofHours(1), Clock.systemUTC(), json))
                .isInstanceOf(IllegalStateException.class);
    }
}
