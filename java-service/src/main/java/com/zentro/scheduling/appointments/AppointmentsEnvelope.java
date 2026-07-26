package com.zentro.scheduling.appointments;

import java.util.List;

public record AppointmentsEnvelope(
        List<AppointmentResponse> appointments,
        AppointmentStats stats,
        String filter,
        String retrievedAt,
        String source
) {
}
