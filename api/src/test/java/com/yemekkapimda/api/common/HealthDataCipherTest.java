package com.yemekkapimda.api.common;

import com.yemekkapimda.api.config.AppProperties;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class HealthDataCipherTest {
    static AppProperties props(String key) {
        return new AppProperties("http://x", 1, 1, 1, 1, "", "Europe/Istanbul", key, 1, true, "", 40, 2);
    }

    private final HealthDataCipher cipher = new HealthDataCipher(props("ZGV2LW9ubHkta2V5LWRvLW5vdC11c2UtaW4tcHJvZCE="));

    @Test
    void roundTrip() {
        assertThat(cipher.decrypt(cipher.encrypt(List.of("sut", "gluten")))).containsExactly("sut", "gluten");
        assertThat(cipher.decrypt(cipher.encrypt(List.of()))).isEmpty();
    }

    @Test
    void randomIvMakesCiphertextDifferent() {
        assertThat(cipher.encrypt(List.of("sut"))).isNotEqualTo(cipher.encrypt(List.of("sut")));
    }

    @Test
    void wrongKeyFails() {
        byte[] blob = cipher.encrypt(List.of("sut"));
        HealthDataCipher other = new HealthDataCipher(props("YW5vdGhlci1rZXktMzItYnl0ZXMtbG9uZy4uLi4uLi4="));
        assertThatThrownBy(() -> other.decrypt(blob)).isInstanceOf(IllegalStateException.class);
    }
}
