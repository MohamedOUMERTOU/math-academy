package com.mathacademy.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Swagger UI (dev profile): paste an access token in "Authorize". */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI mathAcademyOpenApi() {
        return new OpenAPI()
                .info(new Info().title("Math Academy API").version("1.0.0")
                        .description("REST API secured by Keycloak (OAuth2 / OIDC, JWT bearer tokens)"))
                .addSecurityItem(new SecurityRequirement().addList("bearer-jwt"))
                .components(new Components().addSecuritySchemes("bearer-jwt",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")));
    }
}
