package com.zentro.scheduling.audit;

import java.util.regex.Pattern;

final class AuditMetadataSanitizer {
    private static final Pattern SENSITIVE_JSON = Pattern.compile(
            "(?i)(\\\"(?:name|email|phone|address|symptoms?|notes?|medications?|diagnosis|message|body)\\\"\\s*:\\s*\\\")(.*?)(\\\")"
    );
    private static final Pattern EMAIL = Pattern.compile("(?i)\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b");
    private static final Pattern PHONE = Pattern.compile("(?<!\\w)(?:\\+?\\d[\\d .()-]{7,}\\d)(?!\\w)");

    private AuditMetadataSanitizer() {
    }

    static String sanitize(String metadata) {
        if (metadata == null || metadata.isBlank()) {
            return null;
        }
        String sanitized = SENSITIVE_JSON.matcher(metadata).replaceAll("$1[REDACTED]$3");
        sanitized = EMAIL.matcher(sanitized).replaceAll("[REDACTED_EMAIL]");
        sanitized = PHONE.matcher(sanitized).replaceAll("[REDACTED_PHONE]");
        return sanitized.length() > 4000 ? sanitized.substring(0, 4000) : sanitized;
    }
}
