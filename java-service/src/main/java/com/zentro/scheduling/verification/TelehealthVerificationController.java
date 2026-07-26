package com.zentro.scheduling.verification;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/telehealth-verifications")
public class TelehealthVerificationController {

    private final TelehealthVerificationService service;

    public TelehealthVerificationController(TelehealthVerificationService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TelehealthVerificationResponse create(@Valid @RequestBody TelehealthVerificationRequest request) {
        return service.createOrGet(request);
    }

    @GetMapping("/{verificationId}")
    public TelehealthVerificationResponse get(@PathVariable String verificationId) {
        return service.get(verificationId);
    }

    @GetMapping
    public List<TelehealthVerificationResponse> listForPatient(
            @RequestParam String patientId,
            @RequestParam(defaultValue = "25") int limit
    ) {
        return service.listForPatient(patientId, limit);
    }

    @PatchMapping("/{verificationId}")
    public TelehealthVerificationResponse update(
            @PathVariable String verificationId,
            @Valid @RequestBody TelehealthVerificationUpdateRequest request
    ) {
        return service.update(verificationId, request);
    }
}
