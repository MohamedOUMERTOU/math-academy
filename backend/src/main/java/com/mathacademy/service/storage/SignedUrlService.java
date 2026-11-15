package com.mathacademy.service.storage;

import com.mathacademy.config.AcademyProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

/**
 * Issues and verifies short-lived HMAC-SHA256 signed URLs for protected files, the local
 * equivalent of S3 pre-signed URLs. Lets {@code <video>} / {@code <iframe>} load files without a Bearer header.
 */
@Service
public class SignedUrlService {

    public static final String FILES_PATH = "/api/public/files";

    private final byte[] secret;
    private final long ttlSeconds;
    private final Clock clock;

    @Autowired
    public SignedUrlService(AcademyProperties properties) {
        this(properties, Clock.systemUTC());
    }

    SignedUrlService(AcademyProperties properties, Clock clock) {
        this.secret = properties.storage().signedUrlSecret().getBytes(StandardCharsets.UTF_8);
        this.ttlSeconds = properties.storage().signedUrlTtlSeconds();
        this.clock = clock;
    }

    public record SignedUrl(String url, Instant expiresAt) {
    }

    public SignedUrl sign(String key, String downloadName) {
        Instant expiresAt = clock.instant().plusSeconds(ttlSeconds);
        long exp = expiresAt.getEpochSecond();
        String url = UriComponentsBuilder.fromPath(FILES_PATH)
                .queryParam("key", key)
                .queryParam("exp", exp)
                .queryParam("sig", signature(key, exp))
                .queryParamIfPresent("name", Optional.ofNullable(downloadName))
                .encode()
                .toUriString();
        return new SignedUrl(url, expiresAt);
    }

    /** True when the signature matches and the link has not expired. */
    public boolean verify(String key, long exp, String sig) {
        if (key == null || sig == null || clock.instant().getEpochSecond() > exp) {
            return false;
        }
        byte[] expected = signature(key, exp).getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(expected, sig.getBytes(StandardCharsets.UTF_8));
    }

    private String signature(String key, long exp) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] raw = mac.doFinal((key + "|" + exp).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC not available", e);
        }
    }
}
