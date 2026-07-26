from cyborgdb import Client, EncryptedIndex
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

try:
    print("--- Client Attributes ---")
    client = Client(api_key=KEY, base_url=URL)
    for x in dir(client):
        if not x.startswith("_"):
            print(x)
            
    print("\n--- EncryptedIndex Attributes ---")
    for x in dir(EncryptedIndex):
        if not x.startswith("_"):
            print(x)
            
except Exception as e:
    print(f"Error: {e}")
