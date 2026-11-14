package com.mathacademy;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

import java.util.Locale;

@SpringBootApplication
@ConfigurationPropertiesScan
public class MathAcademyApplication {

    public static void main(String[] args) {
        // Bean Validation messages ("ne doit pas être vide"…) follow the default locale: the interface is in French.
        Locale.setDefault(Locale.FRANCE);
        SpringApplication.run(MathAcademyApplication.class, args);
    }
}
