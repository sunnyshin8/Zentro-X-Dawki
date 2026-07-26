from cyborgdb import Client
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

try:
    print("Init Client...")
    client = Client(api_key=KEY, base_url=URL)
    print("Client initialized.")
    
    index = "test-index"
    print(f"Setting index_name to {index}...")
    try:
        client.index_name = index
        print("Set index_name attribute.")
    except Exception as e:
        print(f"Could not set attribute: {e}")

    print("Attempting upsert...")
    try:
        # Try upserting a simple string
        client.upsert(["This is a test document."])
        print("Upsert successful.")
    except Exception as e:
        print(f"Upsert failed: {e}")

except Exception as e:
    print(f"Global error: {e}")
