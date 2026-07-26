from cyborgdb import EncryptedIndex
import inspect

try:
    print(f"EncryptedIndex Init: {inspect.signature(EncryptedIndex.__init__)}")
except Exception as e:
    print(f"Could not get signature: {e}")
