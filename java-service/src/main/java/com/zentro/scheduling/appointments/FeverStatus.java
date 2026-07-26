package com.zentro.scheduling.appointments;

public record FeverStatus(
        boolean hasActiveFever,
        String feverType
) {
}
