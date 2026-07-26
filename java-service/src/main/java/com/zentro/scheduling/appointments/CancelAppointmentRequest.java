package com.zentro.scheduling.appointments;

public record CancelAppointmentRequest(
        String reason,
        String actorId
) {
}
