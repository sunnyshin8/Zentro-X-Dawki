import requests
import json

URL = "http://127.0.0.1:8000/chat"
DATA = {
    "query": "What are the symptoms of flu?",
    "index_name": "medical-knowledge"
}

try:
    print(f"Sending chat query to {URL}...")
    response = requests.post(URL, json=DATA)
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
except Exception as e:
    print(f"Error: {e}")
