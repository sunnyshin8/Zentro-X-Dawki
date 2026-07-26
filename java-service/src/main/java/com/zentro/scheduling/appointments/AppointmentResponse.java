package com.zentro.scheduling.appointments;

import java.time.format.DateTimeFormatter;

public record AppointmentResponse(
        String appointmentId,
        String patientId,
        String patientName,
        int patientAge,
        String patientGender,
        String patientCity,
        FeverStatus feverStatus,
        String date,
        String time,
        String type,
        String status,
        String clinician,
        String department,
        String location,
        String notes
) {
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

    static AppointmentResponse fromEntity(AppointmentEntity entity) {
        return new AppointmentResponse(
                entity.getAppointmentId(),
                entity.getPatientId(),
                entity.getPatientName(),
                entity.getPatientAge(),
                entity.getPatientGender(),
                entity.getPatientCity(),
                new FeverStatus(entity.isFeverActive(), entity.getFeverType()),
                entity.getAppointmentDate().toString(),
                entity.getAppointmentTime().format(TIME_FORMAT),
                entity.getType(),
                entity.getStatus().externalName(),
                entity.getClinician(),
                entity.getDepartment(),
                entity.getLocation(),
                entity.getNotes()
        );
    }
}
