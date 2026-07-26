from cyborgdb import Client, EncryptedIndex
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

try:
    print("Init Client...")
    client = Client(api_key=KEY, base_url=URL)
    
    print("Init EncryptedIndex...")
    # Trying likely signatures
    try:
        index = EncryptedIndex(index_name="test-index", client=client)
        print("Initialized EncryptedIndex(index_name, client)")
        
        print("Attempting upsert on index...")
        index.upsert(["Test doc"])
        print("Upsert successful!")
    except Exception as e:
        print(f"Failed pattern 1: {e}")
        
except Exception as e:
    print(f"Global error: {e}")
