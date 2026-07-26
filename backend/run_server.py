
import uvicorn
import os
from dotenv import load_dotenv

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent.parent))

if __name__ == "__main__":
    load_dotenv("backend/.env")
    print("Starting Uvicorn Server via runner...")
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=False, log_level="info")
