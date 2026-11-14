package com.mathacademy.service;

import java.util.Locale;

/** Builds case-insensitive "contains" patterns for LIKE queries (escape character: backslash). */
public final class SearchPatterns {

    private SearchPatterns() {
    }

    public static String contains(String query) {
        return "%" + escapeLike(query.trim().toLowerCase(Locale.ROOT)) + "%";
    }

    static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
