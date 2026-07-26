package com.zentro.scheduling.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/audit/export")
public class AuditExportController {
    private final AuditService service;
    private final ObjectMapper objectMapper;
    private final String accessKey;
    private final String signingKey;

    public AuditExportController(AuditService service, ObjectMapper objectMapper,
            @Value("${dawki.audit.export-access-key:}") String accessKey,
            @Value("${dawki.audit.export-signing-key:}") String signingKey) {
        this.service = service;
        this.objectMapper = objectMapper;
        this.accessKey = accessKey;
        this.signingKey = signingKey;
    }

    @GetMapping
    public ResponseEntity<?> export(@RequestHeader(value = "X-Audit-Export-Key", required = false) String suppliedKey)
            throws JsonProcessingException {
        if (accessKey.isBlank() || signingKey.isBlank()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Audit export is not configured."));
        }
        if (suppliedKey == null || !MessageDigest.isEqual(accessKey.getBytes(StandardCharsets.UTF_8),
                suppliedKey.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Forbidden"));
        }

        List<AuditEventEntity> entities = service.exportEvents();
        List<AuditEventResponse> events = entities.stream().map(AuditEventResponse::fromEntity).toList();
        boolean chainValid = AuditIntegrity.verify(entities);
        String generatedAt = Instant.now().toString();
        String signedPayload = objectMapper.writeValueAsString(Map.of(
                "generatedAt", generatedAt, "chainValid", chainValid, "events", events));
        return ResponseEntity.ok(Map.of(
                "generatedAt", generatedAt,
                "algorithm", "SHA-256-chain+HMAC-SHA256",
                "chainValid", chainValid,
                "events", events,
                "signedPayload", signedPayload,
                "signature", AuditIntegrity.hmac(signedPayload, signingKey)));
    }
}
