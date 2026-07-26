from cyborgdb import Client
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")

KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

print(f"Connecting to {URL} with key starting {KEY[:5]}...")
try:
    client = Client(api_key=KEY, base_url=URL)
    print("Client initialized!")
except Exception as e:
    print(f"Failed: {e}")
