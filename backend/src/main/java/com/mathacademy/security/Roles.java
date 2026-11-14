package com.mathacademy.security;

/** Keycloak realm role names (as they appear in the token, without the ROLE_ prefix). */
public final class Roles {

    public static final String ADMIN = "ADMIN";
    public static final String TEACHER = "TEACHER";
    public static final String STUDENT = "STUDENT";

    private Roles() {
    }
}
