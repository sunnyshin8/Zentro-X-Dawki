import cyborgdb
import inspect

print("CyborgDB Package Dir:", cyborgdb.__path__)
print("CyborgDB Dir:", dir(cyborgdb))

try:
    from cyborgdb import client
    print("cyborgdb.client content:", dir(client))
except ImportError as e:
    print("Could not import cyborgdb.client:", e)

try:
    import cyborgdb.client
    print("Imported cyborgdb.client successfully")
except ImportError as e:
    print("Could not direct import cyborgdb.client:", e)
