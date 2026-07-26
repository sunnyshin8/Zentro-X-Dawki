package com.zentro.scheduling.review;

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
@RequestMapping("/api/clinical-reviews")
public class ClinicalReviewController {

    private final ClinicalReviewService service;

    public ClinicalReviewController(ClinicalReviewService service) {
        this.service = service;
    }

    @GetMapping
    public List<ClinicalReviewResponse> list(
            @RequestParam(defaultValue = "OPEN") String status,
            @RequestParam(defaultValue = "50") int limit
    ) {
        return service.list(status, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ClinicalReviewResponse create(@Valid @RequestBody ClinicalReviewRequest request) {
        return service.createOrGet(request);
    }

    @PatchMapping("/{reviewId}")
    public ClinicalReviewResponse update(
            @PathVariable String reviewId,
            @Valid @RequestBody ClinicalReviewUpdateRequest request
    ) {
        return service.update(reviewId, request);
    }
}

