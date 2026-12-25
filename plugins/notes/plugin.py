import json
import re
import secrets

from aiohttp import web

from dashhub import keyart
from dashhub.api import Plugin, action, button, field

MAX_LISTS = 50
MAX_ITEMS = 200
MAX_TEXT = 200
MAX_NOTE = 4000
MAX_INK = 16000  # numbers in one drawing, two for each point
INK_SIDE = 1000  # drawings are this wide, whatever the screen

LIST = field("list", "notes.list", kind="remote", url="/p/notes/lists", custom=True, help="notes.list_help")


def key_of(name):
    return re.sub(r"[\W_]+", "_", " ".join(str(name or "").split()).lower()).strip("_") or "main"


def clean(text, limit):
    return " ".join(str(text or "").split())[:limit]


def drawing(ink):
    """What a finger or a pen drew: {"high": n, "lines": [[x, y, x, y, …], …]}, or nothing for an empty sheet."""
    ink = json.loads(ink) if isinstance(ink, str) and ink else ink
    if not ink:
        return None
    high, lines = int(ink["high"]), [[int(n) for n in line] for line in ink["lines"]]
    if not 100 <= high <= 4 * INK_SIDE or any(len(line) < 2 or len(line) % 2 for line in lines) or sum(map(len, lines)) > MAX_INK:
        raise ValueError
    if any(not 0 <= n <= (high if at % 2 else INK_SIDE) for line in lines for at, n in enumerate(line)):
        raise ValueError
    return {"high": high, "lines": lines} if lines else None


class Notes(Plugin):
    id = "notes"
    scope = "network"
    name = "notes.name"
    description = "notes.description"
    icon = "note"
    private_storage = True

    widgets = [
        dict(type="notes.list", label="notes.checklist", icon="list", w=4, h=4,
             may=["notes.add", "notes.toggle", "notes.clear_done", "notes.set_note", "notes.set_ink"],
             keywords=["note", "memo", "write", "draw", "sketch", "paper", "sticky", "handwriting", "écrire", "dessin"], fields=[
                 LIST,
                 field("show", "notes.show", kind="select", default="checklist", choices=[
                     ["checklist", "notes.show_checklist"], ["note", "notes.show_note"], ["draw", "notes.show_drawing"]]),
                 field("paper", "notes.paper", kind="select", default="", choices=[
                     ["", "notes.paper_none"], ["yellow", "notes.paper_yellow"], ["white", "notes.paper_white"], ["lined", "notes.paper_lined"],
                     ["grid", "notes.paper_grid"], ["night", "notes.paper_night"]]),
                 field("hand", "notes.handwriting", kind="bool", default=False),
             ]),
    ]
    stream_deck_support = {"notes.list": "keys"}

    presets = [
        button("notes.clear_done_items", "trash", "notes.clear_done"),
    ]

    async def start(self):
        self.lists = await self.storage.get("lists", {})
        self.ink = await self.storage.get("ink", {})
        self._publish()
        self._publish_ink()

    def routes(self):
        return [("GET", "lists", self._lists_route)]

    async def _lists_route(self, _):
        return web.json_response([{"value": l["name"], "label": l["name"] or self.t("notes.notes")} for l in self.lists.values()])

    @action("add", "notes.add_an_item", icon="plus", fields=[LIST, field("text", "notes.item")])
    async def add(self, list="", text=""):
        text = clean(text, MAX_TEXT)
        if not text:
            raise ValueError(self.t("notes.write_something"))
        notes = self._list(list)
        if len(notes["items"]) >= MAX_ITEMS:
            raise ValueError(self.t("notes.list_is_full"))
        notes["items"].append({"id": secrets.token_hex(4), "text": text, "done": False})
        await self._save()

    @action("toggle", "notes.tick_an_item", icon="check", fields=[LIST, field("item", "notes.item", help="notes.item_help")])
    async def toggle(self, list="", item=""):
        items = self.lists.get(key_of(list), {}).get("items", [])
        wanted = str(item or "").strip()
        found = next((i for i in items if i["id"] == wanted), None) or next((i for i in items if i["text"].casefold() == wanted.casefold()), None)
        if not found:
            raise ValueError(self.t("notes.item_not_found"))
        found["done"] = not found["done"]
        await self._save()

    @action("clear_done", "notes.clear_done_items", icon="trash", fields=[LIST])
    async def clear_done(self, list=""):
        notes = self.lists.get(key_of(list))
        if notes:
            notes["items"] = [i for i in notes["items"] if not i["done"]]
            await self._save()

    @action("set_note", "notes.write_the_note", icon="note", fields=[LIST, field("text", "notes.note", kind="textarea")])
    async def set_note(self, list="", text=""):
        lines = [" ".join(line.split()) for line in str(text or "").strip().splitlines()]
        self._list(list)["note"] = "\n".join(lines)[:MAX_NOTE]
        await self._save()

    @action("set_ink", "notes.draw", hidden=True, fields=[LIST, field("ink", "notes.drawing")])
    async def set_ink(self, list="", ink=""):
        try:
            drawn = drawing(ink)
        except (KeyError, TypeError, ValueError):
            raise ValueError(self.t("notes.drawing_too_big")) from None
        key = key_of(list)
        if key not in self.ink and len(self.ink) >= MAX_LISTS:
            raise ValueError(self.t("notes.too_many_lists"))
        self.ink = {**{k: v for k, v in self.ink.items() if k != key}, **({key: drawn} if drawn else {})}
        await self.storage.set("ink", self.ink)
        self._publish_ink()

    def _list(self, name):
        key = key_of(name)
        if key not in self.lists:
            if len(self.lists) >= MAX_LISTS:
                raise ValueError(self.t("notes.too_many_lists"))
            self.lists[key] = {"name": clean(name, MAX_TEXT), "note": "", "items": []}
        return self.lists[key]

    async def _save(self):
        self.lists = {k: l for k, l in self.lists.items() if l["items"] or l["note"]}
        await self.storage.set("lists", self.lists)
        self._publish()

    def _publish(self):
        self.publish({
            "lists": {k: {**l, "left": sum(not i["done"] for i in l["items"])} for k, l in self.lists.items()},
            "left": sum(not i["done"] for l in self.lists.values() for i in l["items"]),
        })

    def _publish_ink(self):
        # On its own: ticking an item must not send every drawing again.
        self.publish({key: {"high": ink["high"], "d": "".join("M" + " ".join(map(str, line)) + ("h0" if len(line) == 2 else "") for line in ink["lines"])}
                      for key, ink in self.ink.items()}, part="ink")

    def stream_deck(self, w, wide, high):
        notes = ((self.host.state.get("notes") or {}).get("lists") or {}).get(key_of(w.get("list")))
        if not notes:
            return keyart.away("note")
        if w.get("show") == "note":
            return {"faces": keyart.say(notes["note"], wide * high)} if notes["note"] else keyart.away("note")
        return {"faces": [{"t": "words", "text": i["text"], "icon": "check" if i["done"] else None, "off": i["done"],
                           "do": [{"do": "notes.toggle", "list": w.get("list") or "", "item": i["id"]}]} for i in notes["items"][:wide * high]]}
