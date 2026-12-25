import asyncio
import importlib.util
import json
import os
import sys
import tempfile
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
os.environ["DASHHUB_DATA"] = str(Path(tempfile.mkdtemp()).resolve())
sys.path.insert(0, str(HERE.parents[1] / "server"))
spec = importlib.util.spec_from_file_location("mauritius_plugin", HERE / "plugin.py")
mu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mu)


def page(body="", banner="<!-- no warning -->"):
    return f"""<h1>Menu</h1><div class="left_content"> <p>other</p></div>
<div class="left_content"> <!-- LEFT part contents --> <div class="warning"> <!-- CYCLONE WARNING --> {banner}
<p><span class="darkgrey"></span><marquee style="width: 630px"><a href="x"><span style="color: #0000FF">Radar images temporarily unavailable</span></a>
 | <a href="y"><span style="color: #FF0000">Special Communique for Mauritius</span></a> </marquee></p> <!----> </div> <!-- END CYCLONE WARNING -->
<div class="sep"></div> {body} </div> <div class="clear"></div> </div> <!-- END CONTENT OF WEBSITE --> <div>Footer</div>"""


FORECAST = page("""<h1>Forecast Bulletin - Mauritius </h1> <p><p><strong>Weather news for Mauritius issued at 04h30.<br /> <br /> General situation:</strong></p>
<p><br /> A light, moist airstream.<br /> <strong>Forecast for the next 24 hours:</strong></p> <p>Fair weather this morning.<br />Showers to the South.<br />Maximum 32 &deg;C.</p></p>""")
SPECIAL = page("""<h1>Special Weather Bulletin</h1> <p>Thu, Dec 24, 2026<br/><table><tr><td> <p>Port-Louis</p> </td><td>34 &deg;C</td></tr></table></p>""")
CYCLONE = page("<h1>Cyclone Bulletin</h1><p>Cyclone warning Class III is in force in Mauritius.</p><p>There is no change in its track.</p>")

quiet = mu.weather({"cyclone": page(), "rain": page(), "special": page(), "forecast": FORECAST})
assert (quiet["level"], quiet["kind"]) == ("calm", None), quiet
assert quiet["forecast"]["brief"] == "Fair weather this morning.\nShowers to the South.\nMaximum 32 °C.", quiet["forecast"]
assert quiet["forecast"]["title"] == "Forecast Bulletin - Mauritius" and "Footer" not in quiet["forecast"]["text"]
assert quiet["notices"] == [{"text": "Radar images temporarily unavailable", "red": False}, {"text": "Special Communique for Mauritius", "red": True}]
hot = mu.weather({"cyclone": page(), "rain": page(), "special": SPECIAL, "forecast": FORECAST})
assert (hot["level"], hot["title"]) == ("notice", "Special Weather Bulletin") and "Port-Louis · 34 °C" in hot["text"]
storm = mu.weather({"cyclone": CYCLONE, "rain": page(), "special": SPECIAL, "forecast": FORECAST})
assert (storm["level"], storm["kind"], storm["title"]) == ("alert", "cyclone", "Cyclone Bulletin"), "a cyclone goes before everything"
strip = mu.weather({"cyclone": page(banner="<h2>Cyclone Warning Class I</h2>"), "rain": page(), "special": page(), "forecast": FORECAST})
assert strip["level"] == "alert" and strip["title"] == "Cyclone Warning Class I", "announced in the banner only"
over = mu.weather({"cyclone": page("<p>There is no cyclone warning in force.</p>"), "rain": page(), "special": page(), "forecast": FORECAST})
assert over["level"] == "calm"
wet = mu.weather({"cyclone": page(), "rain": page("<p>A torrential rain warning is in force until 16h00.</p>"), "special": page(), "forecast": FORECAST})
assert (wet["level"], wet["kind"]) == ("alert", "rain")
try:
    mu.bulletin("<html>Maintenance</html>")
    raise SystemExit("an unknown page must not read as quiet weather")
except ValueError:
    pass


def cut(id, place, district, start, end, streets="ROYAL RD ET LES ALENTOURS."):
    return {"id": id, "locality": place, "streets": streets, "district": district, "from": start, "to": end}


POWER = {"today": [cut("a", "PETIT RAFFRAY", "rivieredurempart", "2026-12-24T15:00:00.000Z", "2026-12-24T17:00:00.000Z"), {"id": "broken"}],
         "future": [cut("b", "ROSE HILL", "plainewilhems", "2026-12-26T05:00:00.000Z", "2026-12-26T09:00:00.000Z"),
                    cut("c", "CUREPIPE", "plainewilhems", "2026-12-27T05:00:00.000Z", "2026-12-27T09:00:00.000Z", "AVE FORÊT")]}
read = mu.cuts(POWER)
assert [c["place"] for c in read] == ["Petit Raffray", "Rose Hill", "Curepipe"] and read[0]["streets"] == "Royal Rd et les Alentours", read

ICS = """BEGIN:VCALENDAR\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270201\r
DESCRIPTION:Public holiday\r
SUMMARY:Abolition of Sl\r
 avery\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270310\r
DESCRIPTION:Public holiday\\nDate is tentative and may change.\r
SUMMARY:Eid al-Fitr (tentative)\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270530\r
DESCRIPTION:Observance\\nTo hide observances\\, go to Google Calendar Settings\r
SUMMARY:Mother's Day\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270102\r
DESCRIPTION:Jour férié\r
SUMMARY:New Year (Day 2)\r
END:VEVENT\r
END:VCALENDAR"""
assert mu.holidays(ICS) == [{"day": "2027-01-02", "name": "New Year (Day 2)", "unsure": False}, {"day": "2027-02-01", "name": "Abolition of Slavery", "unsure": False},
                            {"day": "2027-03-10", "name": "Eid al-Fitr", "unsure": True}], mu.holidays(ICS)
assert mu.rates({"rates": {"USD": 0.02, "EUR": 0, "INR": 2, "XXX": 5}}) == {"USD": 50.0, "INR": 0.5}


class FakeHost:
    def __init__(self):
        self.data, self.state, self.plugins, self.said = Path(os.environ["DASHHUB_DATA"]), {}, {}, []

    def set_state(self, key, value):
        self.state[key] = value

    def notify(self, app, title, body="", sticky=False, **more):
        self.said.append((title, body, sticky))


async def main():
    host, clock = FakeHost(), [datetime(2026, 12, 25, 6, tzinfo=mu.timezone.utc).timestamp()]
    mu.clock = lambda: clock[0]
    answers = {mu.POWER: json.dumps(POWER), mu.RATES: json.dumps({"rates": {"USD": 0.02}}), mu.HOLIDAYS.format(lang="en"): ICS,
               **{mu.METEO + path: page() for _, path in mu.BULLETINS}, mu.METEO + mu.FORECAST["en"]: FORECAST}
    asked = []

    def plugin(**config):
        p = mu.Mauritius(host, HERE)
        host.plugins[p.id], p.config = p, {f["key"]: f.get("default") for f in p.settings} | config

        async def get(url):
            asked.append(url)
            if answers[url] is None:
                raise OSError("no network")
            return answers[url]

        p._get = get
        return p

    p = plugin()
    await p.start()
    state = await p.poll()
    assert state["cuts"] == 2 and not state["area"] and [c["id"] for c in state["power"]] == ["b", "c"], "the cut that ended is gone"
    assert [h["day"] for h in state["holidays"]][0] == "2027-01-02" and state["rates"]["USD"] == 50 and not state["failed"]
    assert not host.said, "quiet weather and no district chosen: nothing to say"
    n = len(asked)
    await p.poll()
    assert len(asked) == n, "nothing is asked again before its time"

    p.config["district"] = "plainewilhems"
    p.config["place"] = "foret, nowhere"
    state = await p.poll()
    assert [c["near"] for c in state["power"]] == [False, True], "accents and case do not matter"
    assert host.said == [(p.t("mauritius.power_cut_in", place="Curepipe"), "27/12 09:00 - 13:00. Ave Forêt", False)], host.said
    await p.poll()
    assert len(host.said) == 1, "told once"

    answers[mu.METEO + "warning-bulletin-cyclone.php"] = CYCLONE
    clock[0] += 600
    state = await p.poll()
    assert state["weather"]["level"] == "alert" and host.said[1][0] == "Cyclone Bulletin" and host.said[1][2] is True

    answers[mu.METEO + "warning-bulletin-cyclone.php"] = None
    seen = state["read"]["weather"]
    clock[0] += 600
    state = await p.poll()
    assert state["failed"] == ["weather"] and state["weather"]["level"] == "alert" and state["read"]["weather"] == seen, "the last answer stays, with its age"
    assert p.status()[0] == "warn" and p.t("mauritius.source_weather") in p.status()[1]

    answers[mu.METEO + "warning-bulletin-cyclone.php"] = CYCLONE
    again = plugin(district="plainewilhems", place="forêt")
    await again.start()
    await again.poll()
    assert len(host.said) == 2, "a restart does not repeat a warning"
    assert again.wanted() and not plugin(tell_weather=False).wanted() and plugin(tell_weather=False, district="moka").wanted()


asyncio.run(main())
print("mauritius ok")
