package com.mathacademy.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/** Typed view of the {@code academy.*} settings in application.yml (all overridable by env vars). */
@Validated
@ConfigurationProperties(prefix = "academy")
public record AcademyProperties(
        @NotEmpty List<String> corsAllowedOrigins,
        @Valid @NotNull Keycloak keycloak,
        @Valid @NotNull Storage storage,
        @Valid @NotNull Enrollment enrollment) {

    public record Keycloak(@NotBlank String serverUrl, @NotBlank String realm,
                           @NotBlank String clientId, @NotBlank String clientSecret) {
    }

    public record Storage(@NotBlank String type, @NotBlank String localRoot,
                          @NotBlank @Size(min = 32, message = "must be at least 32 characters") String signedUrlSecret,
                          @Min(30) long signedUrlTtlSeconds,
                          @Valid S3 s3) {
    }

    /** S3-compatible store (MinIO). {@code publicEndpoint} is the URL browsers use for pre-signed links. */
    public record S3(@NotBlank String endpoint, @NotBlank String publicEndpoint, @NotBlank String region,
                     @NotBlank String accessKey, @NotBlank String secretKey, @NotBlank String bucket,
                     boolean createBucket) {
    }

    public record Enrollment(@Min(0) @Max(100) int cancelMaxProgress) {
    }
}
