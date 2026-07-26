import requests
import json

URL = "http://127.0.0.1:8000/seed"
DATA = {
    "index_name": "medical-knowledge",
    "data": [
        "Influenza (flu) is a viral infection that attacks your respiratory system. Symptoms include fever, chills, muscle aches, cough, congestion, runny nose, headaches, and fatigue.",
        "COVID-19 affects different people in different ways. Most infected people will develop mild to moderate illness and recover without hospitalization. Common symptoms: fever, cough, tiredness, loss of taste or smell.",
        "Diabetes is a chronic (long-lasting) health condition that affects how your body turns food into energy. Symptoms include urinating often, feeling very thirsty, losing weight without trying, and blurry vision.",
        "Hypertension (high blood pressure) is a common condition in which the long-term force of the blood against your artery walls is high enough that it may eventually cause health problems, such as heart disease.",
        "To prevent the spread of infections: wash hands often, cover mouth when coughing, avoid close contact with sick people, and stay home if you are feeling unwell."
    ]
}

try:
    print(f"Seeding data to {URL}...")
    response = requests.post(URL, json=DATA)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
