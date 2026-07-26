from cyborgdb import Client
import os
from dotenv import load_dotenv

load_dotenv("backend/.env")
KEY = os.getenv("CYBORG_API_KEY")
URL = os.getenv("CYBORG_URL", "https://api.cyborg.co")

try:
    print("Init Client...")
    client = Client(api_key=KEY, base_url=URL)
    
    print("Calling get_index...")
    if hasattr(client, 'get_index'):
        idx = client.get_index("patient-records")
        print(f"Returned type: {type(idx)}")
        print(f"Attributes: {dir(idx)}")
    else:
        print("Client has no get_index method.")

except Exception as e:
    print(f"Error: {e}")
