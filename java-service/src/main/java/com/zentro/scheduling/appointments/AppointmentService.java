package com.zentro.scheduling.appointments;

import com.zentro.scheduling.audit.AuditEventRequest;
import com.zentro.scheduling.audit.AuditService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AppointmentService {

    private static final int DEFAULT_LIMIT = 50;

    private final AppointmentRepository repository;
    private final AuditService auditService;

    public AppointmentService(AppointmentRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public AppointmentsEnvelope findAppointments(String filter, int limit) {
        String resolvedFilter = filter == null || filter.isBlank() ? "upcoming" : filter.toLowerCase(Locale.ROOT);
        int resolvedLimit = limit <= 0 ? DEFAULT_LIMIT : Math.min(limit, 250);
        LocalDate today = LocalDate.now();

        List<AppointmentEntity> filtered = repository.findAll(Sort.by("appointmentDate").ascending().and(Sort.by("appointmentTime").ascending()))
                .stream()
                .filter(appointment -> matchesFilter(appointment, resolvedFilter, today))
                .limit(resolvedLimit)
                .toList();

        return new AppointmentsEnvelope(
                filtered.stream().map(AppointmentResponse::fromEntity).toList(),
                buildStats(filtered),
                resolvedFilter,
                Instant.now().toString(),
                "java-scheduling-service"
        );
    }

    @Transactional
    public AppointmentResponse createAppointment(AppointmentRequest request) {
        LocalDate appointmentDate = parseDate(request.date());
        LocalTime appointmentTime = parseTime(request.time());
        if (repository.existsByClinicianIgnoreCaseAndAppointmentDateAndAppointmentTimeAndStatus(
                request.clinician(), appointmentDate, appointmentTime, AppointmentStatus.SCHEDULED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Appointment slot is unavailable");
        }
        AppointmentEntity entity = new AppointmentEntity();
        entity.setAppointmentId(resolveAppointmentId(request.appointmentId()));
        entity.setPatientId(request.patientId());
        entity.setPatientName(request.patientName());
        entity.setPatientAge(request.patientAge());
        entity.setPatientGender(defaultString(request.patientGender(), "Unknown"));
        entity.setPatientCity(defaultString(request.patientCity(), "Zentro Clinic"));
        entity.setFeverActive(Boolean.TRUE.equals(request.feverActive()));
        entity.setFeverType(request.feverType());
        entity.setAppointmentDate(appointmentDate);
        entity.setAppointmentTime(appointmentTime);
        entity.setType(defaultString(request.type(), "Consultation"));
        entity.setStatus(AppointmentStatus.fromExternal(request.status()));
        entity.setClinician(request.clinician());
        entity.setDepartment(defaultString(request.department(), "General Medicine"));
        entity.setLocation(defaultString(request.location(), "Zentro Care Hub"));
        entity.setNotes(request.notes());

        AppointmentEntity saved = repository.save(entity);
        auditService.record(new AuditEventRequest(
                "appointment.booked",
                defaultString(request.actorId(), request.patientId()),
                "patient",
                "book",
                "appointment",
                saved.getAppointmentId(),
                "success",
                null,
                "{\"date\":\"" + saved.getAppointmentDate() + "\",\"time\":\"" + saved.getAppointmentTime() + "\"}"
        ));
        return AppointmentResponse.fromEntity(saved);
    }

    @Transactional
    public AppointmentResponse cancelAppointment(String appointmentId, CancelAppointmentRequest request) {
        AppointmentEntity entity = repository.findById(appointmentId)
                .orElseThrow(() -> new EntityNotFoundException("Appointment not found: " + appointmentId));
        entity.setStatus(AppointmentStatus.CANCELLED);
        if (request != null && request.reason() != null && !request.reason().isBlank()) {
            String existingNotes = entity.getNotes() == null ? "" : entity.getNotes() + "\n";
            entity.setNotes(existingNotes + "Cancellation reason: " + request.reason());
        }

        AppointmentEntity saved = repository.save(entity);
        auditService.record(new AuditEventRequest(
                "appointment.cancelled",
                request == null ? "system" : defaultString(request.actorId(), "system"),
                "patient",
                "cancel",
                "appointment",
                appointmentId,
                "success",
                null,
                "{\"reason\":\"" + (request == null ? "" : defaultString(request.reason(), "")) + "\"}"
        ));
        return AppointmentResponse.fromEntity(saved);
    }

    private static boolean matchesFilter(AppointmentEntity appointment, String filter, LocalDate today) {
        return switch (filter) {
            case "all" -> true;
            case "past", "completed" -> appointment.getAppointmentDate().isBefore(today)
                    || appointment.getStatus() == AppointmentStatus.COMPLETED;
            case "cancelled" -> appointment.getStatus() == AppointmentStatus.CANCELLED;
            default -> !appointment.getAppointmentDate().isBefore(today)
                    && appointment.getStatus() == AppointmentStatus.SCHEDULED;
        };
    }

    private static AppointmentStats buildStats(List<AppointmentEntity> appointments) {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        byStatus.put("Scheduled", countStatus(appointments, AppointmentStatus.SCHEDULED));
        byStatus.put("Completed", countStatus(appointments, AppointmentStatus.COMPLETED));
        byStatus.put("Cancelled", countStatus(appointments, AppointmentStatus.CANCELLED));
        byStatus.put("NoShow", countStatus(appointments, AppointmentStatus.NO_SHOW));

        Map<String, Long> byType = appointments.stream()
                .sorted(Comparator.comparing(AppointmentEntity::getType))
                .collect(Collectors.groupingBy(AppointmentEntity::getType, LinkedHashMap::new, Collectors.counting()));

        return new AppointmentStats(appointments.size(), byStatus, byType);
    }

    private static long countStatus(List<AppointmentEntity> appointments, AppointmentStatus status) {
        return appointments.stream().filter(appointment -> appointment.getStatus() == status).count();
    }

    private static String resolveAppointmentId(String appointmentId) {
        if (appointmentId != null && !appointmentId.isBlank()) {
            return appointmentId;
        }
        return "APT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }

    private static LocalDate parseDate(String value) {
        return LocalDate.parse(value);
    }

    private static LocalTime parseTime(String value) {
        List<DateTimeFormatter> formatters = List.of(
                DateTimeFormatter.ofPattern("HH:mm"),
                DateTimeFormatter.ofPattern("HH:mm:ss"),
                DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH)
        );
        for (DateTimeFormatter formatter : formatters) {
            try {
                return LocalTime.parse(value.toUpperCase(Locale.ROOT), formatter);
            } catch (DateTimeParseException ignored) {
                // Try the next known UI/API time shape.
            }
        }
        throw new IllegalArgumentException("Invalid appointment time: " + value);
    }

    private static String defaultString(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
