package com.zentro.scheduling.appointments;

import com.zentro.scheduling.audit.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AppointmentServiceTest {

    private AppointmentRepository repository;
    private AppointmentService service;

    @BeforeEach
    void setUp() {
        repository = mock(AppointmentRepository.class);
        service = new AppointmentService(repository, mock(AuditService.class));
    }

    @Test
    void scheduledClinicianSlotCannotBeDoubleBooked() {
        when(repository.existsByClinicianIgnoreCaseAndAppointmentDateAndAppointmentTimeAndStatus(
                "Dr. Sarah Chen",
                LocalDate.parse("2026-07-22"),
                LocalTime.parse("10:30"),
                AppointmentStatus.SCHEDULED
        )).thenReturn(true);

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.createAppointment(request())
        );

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(repository, never()).save(org.mockito.ArgumentMatchers.any());
    }

    private static AppointmentRequest request() {
        return new AppointmentRequest(
                null,
                "patient-1",
                "Test Patient",
                0,
                "Unknown",
                "Zentro Clinic",
                false,
                null,
                "2026-07-22",
                "10:30",
                "Consultation",
                "Scheduled",
                "Dr. Sarah Chen",
                "General Medicine",
                "Zentro Care Hub",
                "Test booking",
                "patient-1"
        );
    }
}
