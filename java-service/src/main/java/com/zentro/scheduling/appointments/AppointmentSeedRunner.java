package com.zentro.scheduling.appointments;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Component
public class AppointmentSeedRunner implements ApplicationRunner {

    private final AppointmentRepository repository;
    private final PatientSeedProperties properties;
    private final ObjectMapper objectMapper;

    public AppointmentSeedRunner(
            AppointmentRepository repository,
            PatientSeedProperties properties,
            ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!properties.enabled()) {
            return;
        }
        if (repository.count() > 0) {
            return;
        }

        Path dataPath = resolvePatientDataPath();
        if (dataPath == null) {
            return;
        }

        JsonNode patients = objectMapper.readTree(dataPath.toFile()).path("patients");
        if (!patients.isArray() || patients.isEmpty()) {
            return;
        }

        List<AppointmentEntity> seedAppointments = new ArrayList<>();
        int index = 0;
        for (JsonNode patient : patients) {
            if (index >= 36) {
                break;
            }

            JsonNode info = patient.path("personalInfo");
            JsonNode address = patient.path("address");
            JsonNode history = patient.path("medicalHistory");
            String patientId = text(patient, "patientId", "PAT-" + (index + 1));
            String name = (text(info, "firstName", "Patient") + " " + text(info, "lastName", "")).trim();
            String firstCondition = firstCondition(history);
            int offset = (index % 18) - 6;
            AppointmentStatus status = offset < 0 ? AppointmentStatus.COMPLETED : AppointmentStatus.SCHEDULED;
            String type = appointmentType(firstCondition, text(history, "riskLevel", ""));

            AppointmentEntity entity = new AppointmentEntity();
            entity.setAppointmentId("APT-" + patientId + "-" + String.format("%03d", index + 1));
            entity.setPatientId(patientId);
            entity.setPatientName(name);
            entity.setPatientAge(info.path("age").asInt(0));
            entity.setPatientGender(text(info, "gender", "Unknown"));
            entity.setPatientCity(text(address, "city", "Clinic"));
            entity.setFeverActive(hasFeverSignal(firstCondition));
            entity.setFeverType(entity.isFeverActive() ? firstCondition : null);
            entity.setAppointmentDate(LocalDate.now().plusDays(offset));
            entity.setAppointmentTime(LocalTime.of(9 + (index % 8), (index % 4) * 15));
            entity.setType(type);
            entity.setStatus(status);
            entity.setClinician(clinicianFor(type, index));
            entity.setDepartment(departmentFor(type));
            entity.setLocation("Zentro Care Hub - " + entity.getPatientCity());
            entity.setNotes("Seeded from trusted Zentro patient dataset for scheduling demos.");
            seedAppointments.add(entity);
            index++;
        }

        repository.saveAll(seedAppointments);
    }

    private Path resolvePatientDataPath() {
        List<Path> candidates = List.of(
                Path.of(properties.patientDataPath() == null ? "patients-database.json" : properties.patientDataPath()),
                Path.of("patients-database.json"),
                Path.of("../patients-database.json")
        );
        return candidates.stream().filter(Files::exists).findFirst().orElse(null);
    }

    private static String text(JsonNode node, String field, String fallback) {
        String value = node.path(field).asText();
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String firstCondition(JsonNode history) {
        JsonNode conditions = history.path("majorConditions");
        if (conditions.isArray() && !conditions.isEmpty()) {
            return text(conditions.get(0), "condition", "General Follow-up");
        }
        return "General Follow-up";
    }

    private static boolean hasFeverSignal(String condition) {
        String normalized = condition.toLowerCase();
        return normalized.contains("fever") || normalized.contains("dengue")
                || normalized.contains("malaria") || normalized.contains("influenza");
    }

    private static String appointmentType(String condition, String riskLevel) {
        String normalized = condition.toLowerCase();
        if (normalized.contains("cardiac") || normalized.contains("heart") || normalized.contains("hypertension")) {
            return "Cardiology Consultation";
        }
        if (normalized.contains("cancer") || normalized.contains("tumor")) {
            return "Oncology Follow-up";
        }
        if (normalized.contains("diabetes")) {
            return "Endocrinology Review";
        }
        if ("high".equalsIgnoreCase(riskLevel) || "critical".equalsIgnoreCase(riskLevel)) {
            return "High-Risk Care Review";
        }
        return "General Checkup";
    }

    private static String departmentFor(String type) {
        if (type.contains("Cardiology")) {
            return "Cardiology";
        }
        if (type.contains("Oncology")) {
            return "Oncology";
        }
        if (type.contains("Endocrinology")) {
            return "Endocrinology";
        }
        return "General Medicine";
    }

    private static String clinicianFor(String type, int index) {
        String[] general = {"Dr. Sarah Chen", "Dr. Ananya Rao", "Dr. Michael Brown"};
        if (type.contains("Cardiology")) {
            return "Dr. Michael Brown";
        }
        if (type.contains("Oncology")) {
            return "Dr. Priya Menon";
        }
        if (type.contains("Endocrinology")) {
            return "Dr. Arjun Mehta";
        }
        return general[index % general.length];
    }
}
