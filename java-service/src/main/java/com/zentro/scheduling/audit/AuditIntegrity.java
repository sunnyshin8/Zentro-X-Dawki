package com.zentro.scheduling.audit;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

final class AuditIntegrity {
    static final String GENESIS = "GENESIS";

    private AuditIntegrity() {
    }

    static String eventHash(AuditEventEntity event) {
        return sha256(String.join("|",
                safe(event.getId()), safe(event.getEventType()), safe(event.getActorId()),
                safe(event.getActorRole()), safe(event.getAction()), safe(event.getResourceType()),
                safe(event.getResourceId()), safe(event.getOutcome()), safe(event.getCorrelationId()),
                safe(event.getMetadata()), safe(event.getCreatedAt()), safe(event.getPreviousHash())));
    }

    static boolean verify(List<AuditEventEntity> events) {
        String expectedPrevious = GENESIS;
        for (AuditEventEntity event : events) {
            if (!MessageDigest.isEqual(expectedPrevious.getBytes(StandardCharsets.UTF_8),
                    safe(event.getPreviousHash()).getBytes(StandardCharsets.UTF_8))) {
                return false;
            }
            String calculated = eventHash(event);
            if (!MessageDigest.isEqual(calculated.getBytes(StandardCharsets.UTF_8),
                    safe(event.getEventHash()).getBytes(StandardCharsets.UTF_8))) {
                return false;
            }
            expectedPrevious = event.getEventHash();
        }
        return true;
    }

    static String hmac(String content, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(content.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception exception) {
            throw new IllegalStateException("Could not sign audit export", exception);
        }
    }

    private static String sha256(String content) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(content.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private static String safe(Object value) {
        return value == null ? "" : value.toString();
    }
}
