import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dashhub import place  # noqa: E402

assert place.city("Indian/Mauritius").startswith("Port Louis")
assert place.city("America/New_York") == "New York"
assert place.city("America/Argentina/Buenos_Aires") == "Buenos Aires"
assert place.city("Etc/UTC") == place.city("UTC") == place.city("") == place.HOME
assert place.ZONE == "" or "/" in place.ZONE or place.ZONE.isalpha(), place.ZONE
if sys.platform != "win32":
    before = os.environ.get("TZ")
    os.environ["TZ"] = "Indian/Mauritius"
    assert place.zone() == "Indian/Mauritius"
    os.environ.pop("TZ") if before is None else os.environ.update(TZ=before)
print("place: ok", place.ZONE or "no zone", "->", place.CITY)
