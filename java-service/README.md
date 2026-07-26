# Zentro Java Scheduling Service

Spring Boot microservice for the Java tier shown in the Zentro system design.
It owns strict appointment state and audit/compliance events while the Python
service owns CyborgDB vector retrieval and Gemini RAG.

## Responsibilities

- `GET /api/appointments?filter=upcoming&limit=50`
- `POST /api/appointments`
- `PATCH /api/appointments/{appointmentId}/cancel`
- `GET /api/audit/events?limit=50`
- `POST /api/audit/events`
- `GET /actuator/health`

## Local Run

This service requires Java 17+ and Maven.

```bash
cd java-service
mvn spring-boot:run
```

By default it runs on `http://localhost:8081` and uses a local H2 database at
`java-service/data/zentro-scheduling`. It seeds demo appointments from
`patients-database.json`.

## PostgreSQL Mode

Set these environment variables before starting:

```bash
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/zentro
export SPRING_DATASOURCE_USERNAME=zentro
export SPRING_DATASOURCE_PASSWORD=zentro_password
export SPRING_DATASOURCE_DRIVER=org.postgresql.Driver
```

The Next.js BFF talks to this service through `JAVA_SERVICE_URL`, defaulting to
`http://localhost:8081`.
