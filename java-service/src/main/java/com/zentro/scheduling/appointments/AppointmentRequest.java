package com.zentro.scheduling.appointments;

import jakarta.validation.constraints.NotBlank;

public record AppointmentRequest(
        String appointmentId,
        @NotBlank String patientId,
        @NotBlank String patientName,
        int patientAge,
        String patientGender,
        String patientCity,
        Boolean feverActive,
        String feverType,
        @NotBlank String date,
        @NotBlank String time,
        String type,
        String status,
        @NotBlank String clinician,
        String department,
        String location,
        String notes,
        String actorId
) {
}
