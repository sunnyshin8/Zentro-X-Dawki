# Zentro Microservices System Design

This implementation follows the attached system design by separating Zentro into
three backend responsibilities.

## Runtime Tiers

### Next.js BFF and UI

- UI pages and Material UI components stay in `src/app` and `src/components`.
- `/api/chat` forwards medical AI questions to the Python CyborgDB RAG service.
- `/api/clinician/appointments` forwards strict appointment operations to the
  Java scheduling service.
- The BFF keeps local fallback behavior for demos when a downstream service is
  offline.

### Python AI Microservice

- Location: `backend/main.py`
- Health: `GET /health`
- RAG chat: `POST /chat`
- Vector search: `POST /search`
- Uses CyborgDB for semantic retrieval from trusted medical data.
- Retrieves the top 5 records by default before Gemini answers.
- The prompt explicitly tells Gemini to use only retrieved trusted context and
  avoid inventing medicines, doses, side effects, or contraindications.

### Java Scheduling and Audit Microservice

- Location: `java-service`
- Health: `GET /actuator/health`
- Scheduling:
  - `GET /api/appointments?filter=upcoming&limit=50`
  - `POST /api/appointments`
  - `PATCH /api/appointments/{appointmentId}/cancel`
- Audit:
  - `GET /api/audit/events?limit=50`
  - `POST /api/audit/events`
- Defaults to H2 for local development.
- Supports PostgreSQL by setting `SPRING_DATASOURCE_URL`,
  `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, and
  `SPRING_DATASOURCE_DRIVER=org.postgresql.Driver`.

## Data Flow

```text
Browser / Mobile Client
  -> Next.js pages and BFF API routes
    -> Python FastAPI + CyborgDB + Gemini for medical RAG
    -> Java Spring Boot for appointment scheduling and audit events
      -> PostgreSQL in production, H2 fallback for local development
```

## Why CyborgDB Is Used

CyborgDB is used for meaning-based search over medical data. It turns trusted
medicine and patient records into vectors, so a symptom phrase such as "skull is
throbbing" can retrieve records related to headache even when the exact keyword
does not appear. This is also the safety layer for RAG: Gemini receives only the
trusted records retrieved from CyborgDB before composing an answer.

## Local Startup

```bash
# Terminal 1: Python AI service
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2: Java scheduling service
cd java-service
mvn spring-boot:run

# Terminal 3: Next.js app
npm install
npm run dev
```

Useful environment variables:

```env
BACKEND_URL=http://localhost:8000
JAVA_SERVICE_URL=http://localhost:8081
CYBORG_API_KEY=your_cyborg_key
CYBORG_URL=https://api.cyborg.co
GOOGLE_AI_STUDIO_API_KEY=your_gemini_key
```
