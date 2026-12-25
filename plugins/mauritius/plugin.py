"""Mauritius: planned power cuts, weather and cyclone bulletins, public holidays and what the rupee is worth."""
import asyncio
import hashlib
import html
import json
import re
import time
import unicodedata
from datetime import datetime, timedelta, timezone

import aiohttp

from dashhub import i18n, place
from dashhub.api import Plugin, action, button, field, read_capped

clock = time.time

POWER = "https://raw.githubusercontent.com/MrSunshyne/mauritius-dataset-electricity/main/data/power-outages.latest.json"
METEO = "https://metservice.intnet.mu/"
RATES = "https://open.er-api.com/v6/latest/MUR"
HOLIDAYS = "https://calendar.google.com/calendar/ical/{lang}.mu%23holiday%40group.v.calendar.google.com/public/basic.ics"
HEADERS = {"User-Agent": "DodoHub (Mauritius extension)"}
MAX_BYTES = 2_000_000
MAX_TEXT = 6000
TOLD = 200
RETRY = 300
# The island has kept UTC+4 all year since 2009, and Windows ships no time zone database for Python.
MU = timezone(timedelta(hours=4))

EVERY = {"weather": 600, "power": 1800, "rates": 6 * 3600, "holidays": 24 * 3600}
BULLETINS = (("cyclone", "warning-bulletin-cyclone.php"), ("rain", "warning-bulletin-torrential-rain.php"), ("special", "warning-bulletin-special-weather.php"))
FORECAST = {"en": "forecast-bulletin-english-mauritius.php", "fr": "forecast-bulletin-french-mauritius.php"}
DISTRICTS = [["", "mauritius.whole_island"], ["blackriver", "Black River"], ["flacq", "Flacq"], ["grandport", "Grand Port"], ["moka", "Moka"],
             ["pamplemousses", "Pamplemousses"], ["plainewilhems", "Plaines Wilhems"], ["portlouis", "Port Louis"],
             ["rivieredurempart", "Rivière du Rempart"], ["savanne", "Savanne"], ["rodrigues", "Rodrigues"]]
CURRENCIES = ("USD", "EUR", "GBP", "INR", "ZAR", "AED", "AUD", "CAD", "CHF", "CNY", "JPY", "SGD")

SMALL = re.compile(r"\b(And|De|Des|Du|Et|La|Le|Les|Of|Une?)\b")
NOTHING = re.compile(r"\bno\b[^.]{0,60}\b(warning|bulletin|cyclone)|\b(terminated|lifted|no longer in force)\b", re.I)
CLASS = re.compile(r"class\s+(?:IV|I{1,3}|[1-4])\b", re.I)


def plain(markup):
    """The words of a piece of page, one line per paragraph, break or table row."""
    markup = re.sub(r"(?s)<!--.*?-->|<(script|style)\b.*?</\1>", " ", markup)
    markup = re.sub(r"(?is)<tr\b.*?</tr>", lambda row: "<br>" + " · ".join(filter(None, (" ".join(re.sub(r"<[^>]*>|&nbsp;", " ", cell).split())
                                                                                      for cell in re.split(r"(?i)</t[dh]>", row[0])))) + "<br>", markup)
    markup = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|h\d|li)>", "\n", re.sub(r"\s+", " ", markup))
    lines = (" ".join(line.split()) for line in html.unescape(re.sub(r"<[^>]*>", " ", markup)).split("\n"))
    return "\n".join(line for line in lines if line)[:MAX_TEXT]


def bulletin(page):
    """The parts of a Meteorological Services page: its heading, its text, the banner above and the links that scroll in it."""
    main = page[page.rfind('<div class="left_content">'):].split("<!-- END CONTENT OF WEBSITE", 1)[0]
    if '<div class="sep">' not in main:
        raise ValueError("the page of the Meteorological Services has changed")
    banner, body = main.split('<div class="sep">', 1)
    heading = re.search(r"(?s)<h1[^>]*>(.*?)</h1>", body)
    links = [{"text": plain(text), "red": "#FF0000" in text.upper()} for text in re.findall(r"(?s)<a\b[^>]*>(.*?)</a>", banner)]
    return {"title": plain(heading[1]) if heading else "", "text": plain(re.sub(r"(?s)^[^<]*</div>|<h1[^>]*>.*?</h1>", " ", body)),
            "banner": plain(re.sub(r"(?s)<marquee.*?</marquee>", " ", banner)), "links": [link for link in links if link["text"]]}


def in_force(words):
    """The cyclone and torrential rain pages are empty in quiet weather. Whatever they say otherwise counts, unless it says that nothing is in force."""
    return bool(words) and bool(CLASS.search(words) or not NOTHING.search(words[:300]))


def brief(text):
    """What the sky does next, without the opening lines of a forecast."""
    lines = text.split("\n")
    start = next((i + 1 for i, line in enumerate(lines) if re.search(r"24 (hours|heures)", line, re.I)), 1)
    return "\n".join(lines[start:start + 4])


def weather(pages):
    read = {kind: bulletin(page) for kind, page in pages.items()}
    out = {"level": "calm", "kind": None, "title": "", "text": "",
           "forecast": {"title": read["forecast"]["title"], "text": read["forecast"]["text"], "brief": brief(read["forecast"]["text"])}, "notices": read["cyclone"]["links"][:8]}
    for kind, _ in BULLETINS:
        page = read[kind]
        words = "\n".join(part for part in (page["banner"], page["text"]) if part) if kind == "cyclone" else page["text"]
        if words if kind == "special" else in_force(words):
            return {**out, "level": "notice" if kind == "special" else "alert", "kind": kind, "title": page["title"] or page["banner"].split("\n")[0], "text": words}
    return out


def fold(text):
    return "".join(c for c in unicodedata.normalize("NFD", str(text or "").lower()) if c.isalnum() or c == ",")


def named(text):
    text = " ".join(str(text or "").split()).strip(" .")
    if text.isupper():
        text = SMALL.sub(lambda m: m[0].lower(), text.title())
    return text[:1].upper() + text[1:]


def stamp(value):
    return int(datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp())


def cuts(raw):
    out = {}
    for row in [*raw["today"], *raw["future"]]:
        try:
            cut = {"id": str(row["id"]), "place": named(row["locality"]), "streets": named(row.get("streets")), "district": str(row["district"]),
                   "start": stamp(row["from"]), "end": stamp(row["to"])}
        except (KeyError, TypeError, ValueError):
            continue
        out[cut["id"]] = cut
    return sorted(out.values(), key=lambda c: (c["start"], c["place"]))


def holidays(ics):
    out = {}
    for event in re.sub(r"\r?\n[ \t]", "", ics).split("BEGIN:VEVENT")[1:]:
        fields = dict(re.findall(r"(?m)^(DTSTART|SUMMARY|DESCRIPTION)[^:\r\n]*:([^\r\n]*)", event))
        said = fields.get("DESCRIPTION", "")
        # The same calendar lists observances, such as Mother's Day, that are working days.
        if not said.startswith(("Public holiday", "Jour férié")) or not re.fullmatch(r"\d{8}", fields.get("DTSTART", "")):
            continue
        name = re.sub(r"\\(.)", r"\1", fields.get("SUMMARY", ""))
        # The day of a feast set by the moon is confirmed late. Its description then has a second line, and its name a note in brackets.
        unsure = "\\n" in said
        if unsure:
            name = re.sub(r"\s*\([^)]*\)$", "", name)
        day = f"{fields['DTSTART'][:4]}-{fields['DTSTART'][4:6]}-{fields['DTSTART'][6:]}"
        out[day, name] = {"day": day, "name": name, "unsure": unsure}
    return [out[key] for key in sorted(out)]


def rates(raw):
    worth = raw["rates"]
    return {code: round(1 / worth[code], 6) for code in CURRENCIES if isinstance(worth.get(code), (int, float)) and worth[code] > 0}


class Mauritius(Plugin):
    id = "mauritius"
    name = "mauritius.name"
    description = "mauritius.description"
    icon = "map-pin"
    scope = "network"
    opt_in = not place.MAURITIUS  # on by itself for a PC set to that time zone, one switch away for the others
    on_demand = True
    always = True
    interval = 60

    settings = [
        field("district", "mauritius.district", kind="select", default="", choices=DISTRICTS, quick=True, help="mauritius.district_help"),
        field("place", "mauritius.place", default="", quick=True, help="mauritius.place_help"),
        field("tell_weather", "mauritius.tell_weather", kind="bool", default=True, help="mauritius.tell_weather_help"),
        field("tell_power", "mauritius.tell_power", kind="bool", default=True, help="mauritius.tell_power_help"),
    ]
    widgets = [
        dict(type="mauritius.weather", may=[], label="mauritius.warnings", icon="alert", w=6, h=4, fields=[]),
        dict(type="mauritius.power", may=[], label="mauritius.power_cuts", icon="bolt", w=6, h=4, fields=[]),
        dict(type="mauritius.holidays", may=[], label="mauritius.holidays", icon="calendar", w=4, h=4, fields=[]),
        dict(type="mauritius.rates", may=[], label="mauritius.rates", icon="coin", w=4, h=4, fields=[
            field("currencies", "mauritius.currencies", kind="multi", default=["USD", "EUR", "GBP", "INR", "ZAR", "AUD"], choices=[[c, c] for c in CURRENCIES]),
        ]),
    ]
    presets = [button("mauritius.check_now", "refresh", "mauritius.refresh")]

    async def start(self):
        self.due, self.data, self.read, self.failed = dict.fromkeys(EVERY, 0), {}, {}, {}
        self.told = await self.storage.get("told", [])
        self.lang = None

    async def configure(self):
        self.publish(self._state())

    def wanted(self):
        return bool(self.config.get("tell_weather") or (self.config.get("tell_power") and self._area()))

    def status(self):
        if self.failed:
            return "warn", self.t("mauritius.cant_reach", names=", ".join(self.t(f"mauritius.source_{name}") for name in sorted(self.failed)))
        return None

    async def poll(self):
        lang = "fr" if i18n.current() == "fr" else "en"
        if lang != self.lang:
            self.lang = lang
            self.due.update(weather=0, holidays=0)
        due = [name for name in EVERY if clock() >= self.due[name]]
        await asyncio.gather(*(self._read(name) for name in due))
        state = self._state()
        await self._tell(state)
        return state

    @action("refresh", "mauritius.check_now", icon="refresh")
    async def check(self):
        self.due = dict.fromkeys(EVERY, 0)

    async def _get(self, url):
        async with self.http.get(url, headers=HEADERS) as r:
            if r.status != 200:
                raise ValueError(f"{url} answered {r.status}")
            raw = await read_capped(r, MAX_BYTES)
        if len(raw) > MAX_BYTES:
            raise ValueError(f"{url} sent too much")
        return raw.decode("utf-8", "replace")

    async def _read(self, name):
        try:
            if name == "weather":
                wanted = (*BULLETINS, ("forecast", FORECAST[self.lang]))
                pages = await asyncio.gather(*(self._get(METEO + path) for _, path in wanted))
                self.data[name] = weather({kind: page for (kind, _), page in zip(wanted, pages)})
            elif name == "power":
                self.data[name] = cuts(json.loads(await self._get(POWER)))
            elif name == "rates":
                self.data[name] = rates(json.loads(await self._get(RATES)))
            else:
                self.data[name] = holidays(await self._get(HOLIDAYS.format(lang=self.lang)))
        except (aiohttp.ClientError, asyncio.TimeoutError, OSError, ValueError, KeyError, TypeError) as error:
            self.failed[name] = repr(error)
            self.due[name] = clock() + RETRY
            return
        self.failed.pop(name, None)
        self.read[name] = int(clock())
        self.due[name] = clock() + EVERY[name]

    def _area(self):
        return self.config.get("district") or fold(self.config.get("place")).strip(",")

    def _near(self, cut):
        """In the chosen district, and naming one of the chosen places when there are any."""
        places = [p for p in fold(self.config.get("place")).split(",") if p]
        said = fold(f"{cut['place']} {cut['streets']}")
        return self.config.get("district") in (None, "", cut["district"]) and (not places or any(p in said for p in places))

    def _state(self):
        now = clock()
        today = datetime.fromtimestamp(now, MU).strftime("%Y-%m-%d")
        out = {"read": dict(self.read), "failed": sorted(self.failed), "area": bool(self._area())}
        if "weather" in self.data:
            out["weather"] = self.data["weather"]
        if "power" in self.data:
            out["power"] = [{**cut, "near": self._near(cut)} for cut in self.data["power"] if cut["end"] > now]
            out["cuts"] = sum(cut["near"] for cut in out["power"])
        if "holidays" in self.data:
            out["holidays"] = [h for h in self.data["holidays"] if h["day"] >= today][:20]
        if "rates" in self.data:
            out["rates"] = self.data["rates"]
        return out

    async def _tell(self, state):
        """One notification per bulletin and per power cut, also across restarts."""
        news, near = [], []
        sky = state.get("weather")
        if self.config.get("tell_weather") and sky and sky["level"] == "alert":
            news.append((f"{sky['kind']} {hashlib.sha1(sky['text'].encode()).hexdigest()[:16]}", sky["title"] or self.t(f"mauritius.{sky['kind']}"), " ".join(sky["text"].split())[:220]))
        if self.config.get("tell_power") and self._area():
            near = [cut for cut in state.get("power", ()) if cut["near"] and cut["id"] not in self.told]
        news = [item for item in news if item[0] not in self.told]
        if not news and not near:
            return
        self.told = [*self.told, *(item[0] for item in news), *(cut["id"] for cut in near)][-TOLD:]
        await self.storage.set("told", self.told)
        for _, title, body in news:
            self.notify(title, body, sticky=True, kind="attention")
        if len(near) > 2:
            self.notify(self.t("mauritius.n_power_cuts", n=len(near)), ", ".join(dict.fromkeys(cut["place"] for cut in near))[:220])
            return
        for cut in near:
            start, end = (datetime.fromtimestamp(cut[k], MU) for k in ("start", "end"))
            self.notify(self.t("mauritius.power_cut_in", place=cut["place"]), f"{start:%d/%m %H:%M} - {end:%H:%M}. {cut['streets']}"[:220])
