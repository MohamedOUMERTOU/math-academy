package com.mathacademy.dto;

import com.mathacademy.enums.ResourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** External resource (YouTube/Vimeo video or web page). */
public record ResourceLinkRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 1000) @Pattern(regexp = "^https?://.+", message = "must be an http(s) URL") String url,
        ResourceType type) {
}
