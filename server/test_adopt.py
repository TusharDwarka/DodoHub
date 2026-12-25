"""python server/test_adopt.py: the first start next to a DashHub install."""
import json
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from dashhub import place  # noqa: E402
from dashhub.adopt import OLD_ID, adopt  # noqa: E402
from dashhub.paths import APP_ID  # noqa: E402

with tempfile.TemporaryDirectory() as tmp:
    old, new = Path(tmp) / OLD_ID, Path(tmp) / APP_ID
    assert not adopt(new) and not new.exists(), "nothing to bring over"
    for folder in ("icons", "plugins", "storage", "hooks"):
        (old / folder).mkdir(parents=True)
    (old / "icons" / "a.png").write_bytes(b"png")
    (old / "plugins" / "weather.json").write_text('{"city": "Rose Hill"}')
    (old / "plugins" / "push.json").write_text("{}")
    (old / "pin.json").write_text('{"pin": "hash"}')
    (old / "hooks" / "x.py").write_text("")
    deck = {"theme": {"accent": "#3366cc", "look": {"id": "graphite"}, "css": "a{}"}, "pages": [{"id": "p", "name": "Mine", "widgets": []}],
            "profiles": [{"id": "work", "pages": []}, {"id": "all", "pages": ["p"]}], "defaultProfile": "all"}
    (old / "deck.json").write_text(json.dumps(deck))
    (old / "settings.json").write_text(json.dumps({"port": 40000, "language": "fr", "onboarded": True, "casts": [{"ip": "10.0.0.2"}]}))
    live = sqlite3.connect(old / "storage" / "notes.db")
    live.execute("PRAGMA journal_mode=WAL")
    live.execute("CREATE TABLE n (t)")
    live.execute("INSERT INTO n VALUES ('hi')")
    live.commit()

    place.MAURITIUS = False
    abroad = Path(tmp) / "abroad"
    (abroad / OLD_ID).mkdir(parents=True)
    (abroad / OLD_ID / "deck.json").write_text(json.dumps(deck))
    assert adopt(abroad / APP_ID)
    assert json.loads((abroad / APP_ID / "deck.json").read_text("utf-8"))["pages"] == deck["pages"], "no Mauritius page elsewhere"
    place.MAURITIUS = True
    assert adopt(new)
    got = json.loads((new / "deck.json").read_text("utf-8"))
    assert got["pages"][:-1] == deck["pages"], "every page comes over as it was"
    island = got["pages"][-1]
    assert {w["type"] for w in island["widgets"]} >= {"mauritius.power", "mauritius.weather"} and island["requires"] == "mauritius"
    assert [p["pages"] for p in got["profiles"]] == [[], ["p", island["id"]]], "added where the app opens"
    assert got["theme"]["look"]["id"] == "lagoon" and "css" not in got["theme"]
    assert got["theme"]["previous"] == deck["theme"], "one click brings the old look back"
    assert json.loads((new / "settings.json").read_text("utf-8")) == {"language": "fr", "onboarded": True}
    assert (new / "icons" / "a.png").read_bytes() == b"png" and (new / "plugins" / "weather.json").exists()
    assert (new / "pin.json").exists(), "a screen locked with a PIN stays locked"
    assert not (new / "plugins" / "push.json").exists() and not (new / "hooks").exists()
    copy = sqlite3.connect(new / "storage" / "notes.db")
    assert copy.execute("SELECT t FROM n").fetchall() == [("hi",)], "read through the journal of a running DashHub"
    copy.close()
    live.close()
    assert json.loads((old / "deck.json").read_text()) == deck, "the original is untouched"

    (new / "deck.json").unlink()
    assert not adopt(new), "settings alone are enough to leave it alone"
    assert not adopt(Path(tmp) / "elsewhere"), "only the app's own folder"
print("adopt ok")
