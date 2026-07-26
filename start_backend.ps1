$env:PYTHONPATH="."
.\backend\venv\Scripts\uvicorn backend.main:app --reload --port 8000
