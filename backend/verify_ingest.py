from cyborgdb import Client
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")
KEY_FILE = Path("backend/index_key.bin")

try:
    print("Init Client...")
    client = Client(api_key=KEY, base_url=URL)
    
    if not KEY_FILE.exists():
        print("Key file missing!")
        exit(1)
        
    key = KEY_FILE.read_bytes()
    
    # Check Patient Records
    print("\n--- Checking patient-records ---")
    try:
        idx = client.load_index("patient-records", key)
        # Assuming list_ids or similar exists to count, or just query
        results = idx.query(query_contents="diabetes", top_k=1)
        print(f"Query 'diabetes' results: {len(results)}")
        if results:
            print(f"Sample: {results[0]}")
    except Exception as e:
        print(f"Patient check failed: {e}")

    # Check Medical Knowledge
    print("\n--- Checking medical-knowledge ---")
    try:
        idx = client.load_index("medical-knowledge", key)
        results = idx.query(query_contents="fever", top_k=1)
        print(f"Query 'fever' results: {len(results)}")
        if results:
            print(f"Sample: {results[0]}")
    except Exception as e:
        print(f"Medical check failed: {e}")

except Exception as e:
    print(f"Global error: {e}")
