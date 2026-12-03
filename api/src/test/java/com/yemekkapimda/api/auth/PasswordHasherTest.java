package com.yemekkapimda.api.auth;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordHasherTest {
    @Test
    void hashVerifiesOnlyTheSamePassword() {
        String h = PasswordHasher.hash("demo12345", 1_000);
        assertThat(h).startsWith("pbkdf2-sha256$1000$");
        assertThat(PasswordHasher.matches("demo12345", h)).isTrue();
        assertThat(PasswordHasher.matches("demo12346", h)).isFalse();
    }

    @Test
    void saltMakesEveryHashDifferent() {
        assertThat(PasswordHasher.hash("demo12345", 1_000)).isNotEqualTo(PasswordHasher.hash("demo12345", 1_000));
    }

    @Test
    void malformedStoredValueNeverMatches() {
        assertThat(PasswordHasher.matches("x", "garbage")).isFalse();
        assertThat(PasswordHasher.matches("x", null)).isFalse();
        assertThat(PasswordHasher.matches(null, PasswordHasher.hash("x", 1_000))).isFalse();
    }

    @Test
    void defaultUsesOwaspIterationCount() {
        assertThat(PasswordHasher.hash("x")).startsWith("pbkdf2-sha256$600000$");
    }
}
