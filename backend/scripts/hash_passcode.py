"""Create the value for ADMIN_PASSCODE_HASH.

    python scripts/hash_passcode.py            (asks for the passcode, hidden)
    python scripts/hash_passcode.py "my pass"  (passcode on the command line)
"""
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.security import hash_passcode  # noqa: E402

if len(sys.argv) > 1:
    passcode = sys.argv[1]
else:
    passcode = getpass.getpass("New passcode: ")
    if passcode != getpass.getpass("Repeat it: "):
        sys.exit("The two passcodes did not match.")

if not passcode:
    sys.exit("The passcode cannot be empty.")
print(hash_passcode(passcode))
