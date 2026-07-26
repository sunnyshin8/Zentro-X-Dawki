import json
import pandas as pd
from cyborgdb import Client
import os
from pathlib import Path
from dotenv import load_dotenv

# Load env from backend/.env
load_dotenv("backend/.env")

KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")
KEY_FILE = Path("backend/index_key.bin")

if not KEY:
    print("Error: CYBORG_API_KEY not found.")
    exit(1)

def get_index_key():
    if KEY_FILE.exists():
        print(f"Loading existing key from {KEY_FILE}")
        return KEY_FILE.read_bytes()
    else:
        print(f"Generating new key and saving to {KEY_FILE}")
        key = Client.generate_key()
        KEY_FILE.write_bytes(key)
        return key

def get_index(client, index_name, key):
    # Try to create, if fails, load
    try:
        print(f"Attempting to create index {index_name}...")
        return client.create_index(index_name, key)
    except Exception as e:
        print(f"Creation failed ({e}), attempting to load...")
        try:
            return client.load_index(index_name, key)
        except Exception as e2:
            print(f"Load failed: {e2}")
            return None

def ingest_patients():
    index_name = "patient-records"
    print(f"\n--- Ingesting Patients into {index_name} ---")
    
    try:
        client = Client(api_key=KEY, base_url=URL)
        key = get_index_key()
        index = get_index(client, index_name, key)
        
        if not index:
            print("Failed to get index.")
            return

        with open("patients-database.json", "r") as f:
            data = json.load(f)
        
        patients = data.get("patients", [])
        documents = []
        for p in patients:
            info = p.get("personalInfo", {})
            history = p.get("medicalHistory", {})
            
            name = f"{info.get('firstName')} {info.get('lastName')}"
            patient_id = p.get("patientId") # Using patientId as document ID if unique
            
            age = info.get("age")
            conditions = ", ".join([c.get("condition") for c in history.get("majorConditions", [])])
            meds = ", ".join([m.get("name") for m in history.get("currentMedications", [])])
            
            text = f"Patient: {name}, Age: {age}, Gender: {info.get('gender')}, Conditions: {conditions}, Meds: {meds}. Details: {json.dumps(p)}"
            
            # EncryptedIndex upsert expects specific format. 
            # Case 1: List of dicts with 'id' and 'contents' (which gets embedded)
            doc = {
                "id": str(patient_id), # Ensure ID is string
                "contents": text,
                "metadata": {"type": "patient", "name": name}
            }
            documents.append(doc)
            
        # Batch upsert
        batch_size = 10
        for i in range(0, len(documents), batch_size):
            batch = documents[i:i+batch_size]
            print(f"Upserting batch {i} to {i+batch_size}...")
            index.upsert(batch)
            
        print("Patient ingestion complete.")
        
    except Exception as e:
        print(f"Error ingesting patients: {e}")

def ingest_medicines():
    index_name = "medical-knowledge"
    print(f"\n--- Ingesting Medicines into {index_name} ---")
    
    try:
        client = Client(api_key=KEY, base_url=URL)
        key = get_index_key()
        index = get_index(client, index_name, key)
        
        if not index:
            print("Failed to get index.")
            return

        files = ["medicine_details.xlsx"]
        for file in files:
            if not os.path.exists(file):
                print(f"Skipping {file} (not found)")
                continue
            
            print(f"Reading {file}...")
            df = pd.read_excel(file)
            documents = []
            
            for idx, row in df.iterrows():
                row_text = ", ".join([f"{col}: {val}" for col, val in row.items() if pd.notna(val)])
                
                # Generate a stable ID if possible, or use row index
                doc_id = f"med_{idx}"
                if "Medicine Name" in row:
                    doc_id = f"med_{row['Medicine Name']}_{idx}"
                
                doc = {
                    "id": doc_id,
                    "contents": row_text,
                    "metadata": {"type": "medicine", "source": file}
                }
                documents.append(doc)
            
            print(f"Found {len(documents)} records in {file}")
            
            batch_size = 20
            for i in range(0, len(documents), batch_size):
                batch = documents[i:i+batch_size]
                print(f"Upserting batch {i} to {i+batch_size}...")
                index.upsert(batch)
                
    except Exception as e:
        print(f"Error processing medicines: {e}")

if __name__ == "__main__":
    ingest_patients()
    ingest_medicines()
