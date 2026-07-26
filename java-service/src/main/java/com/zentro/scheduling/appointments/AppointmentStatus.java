package com.zentro.scheduling.appointments;

public enum AppointmentStatus {
    SCHEDULED("Scheduled"),
    COMPLETED("Completed"),
    CANCELLED("Cancelled"),
    NO_SHOW("No-show");

    private final String externalName;

    AppointmentStatus(String externalName) {
        this.externalName = externalName;
    }

    public String externalName() {
        return externalName;
    }

    public static AppointmentStatus fromExternal(String value) {
        if (value == null || value.isBlank()) {
            return SCHEDULED;
        }

        String normalized = value.trim().replace("-", "_").replace(" ", "_").toUpperCase();
        if ("UPCOMING".equals(normalized) || "IN_PROGRESS".equals(normalized)) {
            return SCHEDULED;
        }
        if ("NO_SHOW".equals(normalized) || "NOSHOW".equals(normalized)) {
            return NO_SHOW;
        }
        return AppointmentStatus.valueOf(normalized);
    }
}
