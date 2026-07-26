
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import os
from pathlib import Path
from dotenv import load_dotenv

try:
    from cyborgdb import Client
except ImportError:
    Client = None

try:
    from backend.medication_knowledge import MedicationKnowledgeRepository
except ModuleNotFoundError:
    from medication_knowledge import MedicationKnowledgeRepository

local_env = Path(__file__).with_name(".env")
if local_env.is_file() and os.access(local_env, os.R_OK):
    load_dotenv(dotenv_path=local_env)

app = FastAPI()

CYBORG_API_KEY = os.getenv("CYBORG_API_KEY")
CYBORG_URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")
GOOGLE_API_KEY = os.getenv("GOOGLE_AI_STUDIO_API_KEY")
KEY_FILE = Path(__file__).parent / "index_key.bin"

if not CYBORG_API_KEY:
    print("Warning: CYBORG_API_KEY not found in environment variables.")
if not GOOGLE_API_KEY:
    print("Warning: GOOGLE_AI_STUDIO_API_KEY not found.")

# Initialize Cyborg Client
try:
    client = Client(api_key=CYBORG_API_KEY, base_url=CYBORG_URL) if Client and CYBORG_API_KEY else None
except Exception as e:
    print(f"Failed to initialize Cyborg client: {e}")
    client = None

def get_index_key():
    if KEY_FILE.exists():
        return KEY_FILE.read_bytes()
    return None

medication_repository = MedicationKnowledgeRepository()

class IngestRequest(BaseModel):
    index_name: str
    data: list[dict] # Changed to list of dicts

class SearchRequest(BaseModel):
    index_name: str
    query: str
    k: int = 5 # Changed default k to 5

class ChatRequest(BaseModel):
    query: str
    index_name: str = "medical-knowledge" # Default index
    k: int = Field(default=5, ge=1, le=10)

@app.get("/")
def read_root():
    return {"message": "Zentro CyborgDB + LangChain Backend Service"}

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "cyborgdb_configured": client is not None,
        "cyborgdb_enabled": False,
        "gemini_configured": bool(GOOGLE_API_KEY),
        "index_key_present": KEY_FILE.exists(),
        "service": "python-cyborgdb-rag"
    }

@app.post("/ingest")
def ingest_data(request: IngestRequest):
    # This endpoint is deprecated/simplified for now as we have a dedicated script
    raise HTTPException(status_code=501, detail="Use backend/ingest_real_data.py script for ingestion")

@app.post("/search")
def search_data(request: SearchRequest):
    raise HTTPException(
        status_code=503,
        detail="Legacy ungoverned search is disabled. Use the approval-gated medication knowledge endpoint.",
    )


@app.get("/knowledge/medications")
def search_medication_knowledge(query: str, limit: int = 5):
    """Return current, clinically approved medication information with source provenance."""
    safe_limit = min(max(limit, 1), 10)
    results = medication_repository.search(query, safe_limit)
    return {
        "query": query,
        "records": [
            {
                "record_id": result.record_id,
                "generic_name": result.generic_name,
                "summary": result.summary,
                "labelled_uses": result.labelled_uses,
                "warnings": result.warnings,
                "protocol_version": result.protocol_version,
                "sources": result.sources,
            }
            for result in results
        ],
        "records_retrieved": len(results),
        "retrieval_mode": "approval-gated-medication-knowledge",
        "disclaimer": "General medication information only; not a medicine recommendation or dose.",
    }

@app.post("/chat")
def chat_endpoint(request: ChatRequest):
    raise HTTPException(
        status_code=503,
        detail=(
            "Ungoverned medical generation is disabled. Dawki currently provides workflow navigation "
            "and approval-gated medication information only."
        ),
    )
