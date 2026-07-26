from cyborgdb import Client, EncryptedIndex
import inspect
import sys

with open("backend/inspect_out.txt", "w") as f:
    f.write("--- Client ---\n")
    try:
        f.write(f"Init: {inspect.signature(Client.__init__)}\n")
    except:
        f.write("Init: (could not get signature)\n")
    
    for x in dir(Client):
        if not x.startswith("_"):
            f.write(f"{x}\n")
            
    f.write("\n--- EncryptedIndex ---\n")
    try:
        f.write(f"Init: {inspect.signature(EncryptedIndex.__init__)}\n")
    except:
        f.write("Init: (could not get signature)\n")

    for x in dir(EncryptedIndex):
        if not x.startswith("_"):
            f.write(f"{x}\n")
