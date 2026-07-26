package com.zentro.scheduling.appointments;

import java.util.Map;

public record AppointmentStats(
        int total,
        Map<String, Long> byStatus,
        Map<String, Long> byType
) {
}
