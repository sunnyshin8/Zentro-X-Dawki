package com.zentro.scheduling.appointments;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "zentro.seed")
public record PatientSeedProperties(String patientDataPath, boolean enabled) {
}
