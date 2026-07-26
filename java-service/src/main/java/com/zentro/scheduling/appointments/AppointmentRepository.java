package com.zentro.scheduling.appointments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.time.LocalTime;

public interface AppointmentRepository extends JpaRepository<AppointmentEntity, String> {
    boolean existsByClinicianIgnoreCaseAndAppointmentDateAndAppointmentTimeAndStatus(
            String clinician,
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            AppointmentStatus status
    );
}
