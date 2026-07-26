from cyborgdb import Client
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

try:
    client = Client(api_key=KEY, base_url=URL) # We know base_url works
    print("Client methods:", dir(client))
except Exception as e:
    print(f"Init failed: {e}")
