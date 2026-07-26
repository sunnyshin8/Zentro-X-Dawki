import pandas as pd
import os

files = ["medicine_details.xlsx", "medicine_age_reference_cleaned.xlsx"]

for f in files:
    if os.path.exists(f):
        print(f"\n--- Inspecting {f} ---")
        try:
            df = pd.read_excel(f, nrows=5)
            print("Columns:", df.columns.tolist())
            print("First row:", df.iloc[0].to_dict())
        except Exception as e:
            print(f"Error reading {f}: {e}")
    else:
        print(f"File {f} not found.")
