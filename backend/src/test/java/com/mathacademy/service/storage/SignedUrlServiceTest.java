package com.mathacademy.service.storage;

import com.mathacademy.config.AcademyProperties;
import org.junit.jupiter.api.Test;
import org.springframework.web.util.UriComponents;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SignedUrlServiceTest {

    private static final Instant NOW = Instant.parse("2026-01-01T10:00:00Z");

    private static AcademyProperties props() {
        return new AcademyProperties(
                List.of("http://localhost"),
                new AcademyProperties.Keycloak("http://kc", "realm", "client", "secret"),
                new AcademyProperties.Storage("local", "./storage", "0123456789abcdef0123456789abcdef", 600, null),
                new AcademyProperties.Enrollment(50));
    }

    private static String param(UriComponents uri, String name) {
        return URLDecoder.decode(uri.getQueryParams().getFirst(name), StandardCharsets.UTF_8);
    }

    @Test
    void signedUrlVerifiesUntilExpiry() {
        SignedUrlService service = new SignedUrlService(props(), Clock.fixed(NOW, ZoneOffset.UTC));
        SignedUrlService.SignedUrl signed = service.sign("courses/1/lessons/2/2026/01/a.pdf", "a.pdf");
        UriComponents uri = UriComponentsBuilder.fromUriString(signed.url()).build();

        String key = param(uri, "key");
        long exp = Long.parseLong(param(uri, "exp"));
        String sig = param(uri, "sig");

        assertThat(uri.getPath()).isEqualTo(SignedUrlService.FILES_PATH);
        assertThat(signed.expiresAt()).isEqualTo(NOW.plusSeconds(600));
        assertThat(service.verify(key, exp, sig)).isTrue();

        SignedUrlService later = new SignedUrlService(props(), Clock.fixed(NOW.plusSeconds(601), ZoneOffset.UTC));
        assertThat(later.verify(key, exp, sig)).isFalse();
    }

    @Test
    void tamperedKeyOrExpiryIsRejected() {
        SignedUrlService service = new SignedUrlService(props(), Clock.fixed(NOW, ZoneOffset.UTC));
        SignedUrlService.SignedUrl signed = service.sign("courses/1/file.pdf", null);
        UriComponents uri = UriComponentsBuilder.fromUriString(signed.url()).build();
        long exp = Long.parseLong(param(uri, "exp"));
        String sig = param(uri, "sig");

        assertThat(service.verify("courses/2/file.pdf", exp, sig)).isFalse();
        assertThat(service.verify("courses/1/file.pdf", exp + 3600, sig)).isFalse();
        assertThat(service.verify("courses/1/file.pdf", exp, sig + "x")).isFalse();
    }
}
