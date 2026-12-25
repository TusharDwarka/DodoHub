"""First start next to a DashHub install: bring its pages, icons and data over. DashHub's own folder is only read."""
import json
import shutil
import sqlite3
from contextlib import closing
from copy import deepcopy

from . import place, themes
from .paths import APP_ID, DATA, read_json, write_json

OLD_ID = "com.dashhub.desktop"
# Tied to that install, not to the person: its port, paired screens, notification keys, agent hooks and log.
KEEP = ("language", "time_format", "keyboard", "disabled", "opted", "others", "api_limits", "autostart", "onboarded")
SKIP = {"push.json", "push.db"}


def adopt(data=DATA):
    """True when something came over. Runs once: a data folder that already has pages or settings is left alone."""
    old = data.parent / OLD_ID
    if data.name != APP_ID or any((data / name).exists() for name in ("deck.json", "settings.json")):
        return False
    deck = read_json(old / "deck.json", None)
    if not isinstance(deck, dict) or not deck.get("pages"):
        return False
    data.mkdir(parents=True, exist_ok=True)
    for folder in ("icons", "photos", "videos", "extensions", "plugins"):
        if (old / folder).is_dir():
            shutil.copytree(old / folder, data / folder, dirs_exist_ok=True, ignore=lambda _, names: SKIP & set(names))
    for name in ("states.json", "vars.json", "pin.json", "streamdeck.json"):
        if (old / name).is_file():
            shutil.copy2(old / name, data / name)
    for db in (old / "storage").glob("*.db"):
        if db.name not in SKIP:
            (data / "storage").mkdir(exist_ok=True)
            # DashHub may be running: SQLite's own backup reads a consistent copy, a file copy would miss its journal.
            with closing(sqlite3.connect(f"{db.as_uri()}?mode=ro", uri=True)) as src, closing(sqlite3.connect(data / "storage" / db.name)) as out:
                src.backup(out)
    theme = deck.setdefault("theme", {})
    before = {k: deepcopy(theme[k]) for k in ("look", "accent", "css") if k in theme}
    deck["theme"] = {**{k: v for k, v in theme.items() if k not in ("css", "previous")}, "look": deepcopy(themes.DEFAULT),
                     "accent": themes.DEFAULT["accent"], **({"previous": before} if before.get("look") else {})}
    if place.MAURITIUS:
        _add_island(deck)
    settings = read_json(old / "settings.json", {})
    # The deck goes last: until it is there, an interrupted copy starts over.
    write_json(data / "settings.json", {k: settings[k] for k in KEEP if k in settings})
    write_json(data / "deck.json", deck)
    return True


def _add_island(deck):
    """The ready-made Mauritius page, last in the profile that opens first."""
    from .catalogue import BY_ID
    from .deck import new_id, page

    template = BY_ID["mauritius"]
    island = page("Mauritius", template.icon, [
        {"id": new_id(), "type": kind, "x": x, "y": y, "w": w, "h": h, **props, **({"requires": kind.split(".")[0]} if "." in kind else {})}
        for kind, x, y, w, h, props in template.slots])
    deck["pages"].append({**island, "requires": "mauritius"})
    for profile in deck.get("profiles") or []:
        if profile.get("id") == deck.get("defaultProfile"):
            profile.setdefault("pages", []).append(island["id"])


def at_start():
    try:
        if adopt():
            print("DashHub was found on this computer: its pages, icons and data were copied.")
    except (OSError, ValueError, sqlite3.Error, shutil.Error, json.JSONDecodeError) as error:
        print(f"DashHub's pages could not be copied: {error!r}")
