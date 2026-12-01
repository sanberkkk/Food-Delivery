package com.yemekkapimda.api.common;

import com.yemekkapimda.api.config.AppProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * KVKK: alerji listesi (sağlık verisi) AES-256-GCM ile şifrelenir.
 * Biçim: [12 bayt IV][şifreli metin + 16 bayt etiket]. Anahtar sürümü ayrı sütunda tutulur.
 */
@Component
public class HealthDataCipher {
    private static final int IV_LEN = 12;
    private static final int TAG_BITS = 128;
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public HealthDataCipher(AppProperties props) {
        byte[] raw = Base64.getDecoder().decode(props.healthKey());
        if (raw.length != 32) {
            throw new IllegalStateException("yk.health-key 32 bayt (base64) olmalı");
        }
        this.key = new SecretKeySpec(raw, "AES");
    }

    public byte[] encrypt(List<String> allergies) {
        try {
            byte[] iv = new byte[IV_LEN];
            random.nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ct = c.doFinal(String.join(",", allergies).getBytes(StandardCharsets.UTF_8));
            return ByteBuffer.allocate(IV_LEN + ct.length).put(iv).put(ct).array();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("sağlık verisi şifrelenemedi", e);
        }
    }

    public List<String> decrypt(byte[] blob) {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, blob, 0, IV_LEN));
            String s = new String(c.doFinal(blob, IV_LEN, blob.length - IV_LEN), StandardCharsets.UTF_8);
            List<String> out = new ArrayList<>();
            for (String part : s.split(",")) {
                if (!part.isBlank()) {
                    out.add(part.trim());
                }
            }
            return out;
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("sağlık verisi çözülemedi (anahtar değişmiş olabilir)", e);
        }
    }
}
