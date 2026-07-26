import pandas as pd
import json
import os

input_file = 'medicine_details.xlsx'
output_file = 'src/app/api/chat/medicines.json'

try:
    # Read Excel file
    df = pd.read_excel(input_file)
    
    # Convert to list of dicts
    medicines = df.to_dict(orient='records')
    
    # Clean NaN values
    medicines = [{k: (v if pd.notna(v) else "") for k, v in m.items()} for m in medicines]
    
    # Ensure directory exists
    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    
    # Write to JSON
    with open(output_file, 'w') as f:
        json.dump(medicines, f, indent=2)
        
    print(f"Successfully converted {len(medicines)} records to {output_file}")

except Exception as e:
    print(f"Error: {e}")
