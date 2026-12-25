"""Water, breaks and breathing. Everything stays on this PC, and nothing here is medical advice."""
import datetime as dt
import time

from dashhub import keyart
from dashhub.activity_native import IdleProbe
from dashhub.api import Plugin, action, button, field

KEEP_DAYS = 366
WEEK = 7
AWAY = 300  # this long without the keyboard or the mouse is a break already taken
STILL = 60  # up to this the person is still there, reading or watching
MAX_GLASS = 2000
BREAKS = ("eyes", "move")


def hour(text, fallback):
    try:
        return dt.time.fromisoformat(str(text or ""))
    except ValueError:
        return fallback


def within(now, start, end):
    return start <= now < end if start <= end else now >= start or now < end


class Wellbeing(Plugin):
    id = "wellbeing"
    name = "wellbeing.name"
    description = "wellbeing.description"
    icon = "heart"
    interval = 20
    always = True  # the time at the screen counts while no page shows it
    private_storage = True

    settings = [
        field("goal", "wellbeing.goal", kind="range", default=2000, min=500, max=4000, step=100, plus="ml", quick=True, help="wellbeing.goal_help"),
        field("glass", "wellbeing.glass", kind="range", default=250, min=50, max=1000, step=50, plus="ml", quick=True),
        field("unit", "wellbeing.unit", kind="select", default="ml", choices=[["ml", "wellbeing.unit_ml"], ["oz", "wellbeing.unit_oz"]], quick=True),
        field("water", "wellbeing.remind_water", kind="bool", default=True, help="wellbeing.remind_help"),
        field("every", "wellbeing.water_every", kind="number", default=60, min=15, max=480, when="water"),
        field("from", "wellbeing.from", default="09:00", when="water"),
        field("to", "wellbeing.to", default="21:00", when="water"),
        field("breaks", "wellbeing.remind_breaks", kind="bool", default=True, help="wellbeing.breaks_help"),
        field("eyes", "wellbeing.eyes_every", kind="number", default=20, min=0, max=240, when="breaks"),
        field("move", "wellbeing.move_every", kind="number", default=50, min=0, max=240, when="breaks"),
    ]
    widgets = [
        dict(type="wellbeing.water", label="wellbeing.water_today", icon="water", w=4, h=4, may=["wellbeing.drink", "wellbeing.undo"],
             keywords=["water", "drink", "hydration", "health", "eau", "santé"], fields=[]),
        dict(type="wellbeing.breaks", label="wellbeing.breaks_title", icon="eye", w=4, h=4, may=["wellbeing.rested"],
             keywords=["break", "eyes", "stretch", "posture", "health", "pause", "santé"], fields=[]),
        dict(type="wellbeing.breathe", label="wellbeing.breathe", icon="leaf", w=4, h=4, may=[],
             keywords=["breathe", "calm", "relax", "stress", "respirer"], fields=[
                 field("pattern", "wellbeing.pattern", kind="select", default="5-0-5-0", choices=[
                     ["5-0-5-0", "wellbeing.pattern_calm"], ["4-4-4-4", "wellbeing.pattern_box"], ["4-7-8-0", "wellbeing.pattern_sleep"]]),
             ]),
    ]
    presets = [button("wellbeing.drink", "water", "wellbeing.drink")]
    stream_deck_support = {"wellbeing.water": "keys", "wellbeing.breaks": "keys"}

    clock = staticmethod(time.time)

    async def start(self):
        self.probe = getattr(self, "probe", None) or IdleProbe()
        self.days = await self.storage.get("days", {})
        self.worked = dict.fromkeys(BREAKS, 0.0)
        self.told = set()
        self.seen = self.asked = self.clock()
        self._publish()

    async def configure(self):
        self._publish()

    async def poll(self):
        now = self.clock()
        idle = self.probe.sample().idle_seconds
        spent, self.seen = min(max(0.0, now - self.seen), 2 * self.interval), now
        here = idle is None or idle < STILL
        for kind in BREAKS:
            if idle is not None and idle >= AWAY:
                self._rested(kind)
            elif here:
                self.worked[kind] += spent
        # Nobody gets reminded by an extension they never put on a page.
        if here and any(kind.startswith("wellbeing.") for kind in self.host.usage.types):
            self._remind(now)
        self._publish()

    def _remind(self, now):
        if self.config.get("breaks", True):
            due = [k for k in BREAKS if (every := self._every(k)) and self.worked[k] >= every and k not in self.told]
            self.told.update(due)
            if due:
                kind = due[-1]  # standing up rests the eyes as well
                self.notify(self.t(f"wellbeing.{kind}_now"), self.t(f"wellbeing.{kind}_how"), actions=[{"do": "wellbeing.rested", "kind": kind}])
                return
        local = dt.datetime.fromtimestamp(now)
        if (self.config.get("water", True) and self._drunk() < self._goal() and now - self.asked >= max(15, float(self.config.get("every") or 60)) * 60
                and within(local.time(), hour(self.config.get("from"), dt.time(9)), hour(self.config.get("to"), dt.time(21)))):
            self.asked = now
            self.notify(self.t("wellbeing.water_now"), self.t("wellbeing.water_how", left=self._said(self._goal() - self._drunk())),
                        actions=[{"do": "wellbeing.drink"}])

    @action("drink", "wellbeing.drink", icon="water", fields=[field("ml", "wellbeing.amount", kind="number", min=1, max=MAX_GLASS, help="wellbeing.amount_help")])
    async def drink(self, ml=None):
        amount = int(float(ml or self.config.get("glass") or 250))
        if not 0 < amount <= MAX_GLASS:
            raise ValueError(self.t("wellbeing.amount_wrong"))
        self.days.setdefault(self._today(), []).append(amount)
        await self._save()

    @action("undo", "wellbeing.undo", icon="undo")
    async def undo(self):
        if self.days.get(self._today()):
            self.days[self._today()].pop()
            await self._save()

    @action("rested", "wellbeing.rested", icon="check", fields=[
        field("kind", "wellbeing.which_break", kind="select", default="move", choices=[["eyes", "wellbeing.eyes"], ["move", "wellbeing.move"]])])
    async def rested(self, kind="move"):
        for one in BREAKS if kind != "eyes" else ("eyes",):
            self._rested(one)
        self._publish()

    def _rested(self, kind):
        self.worked[kind] = 0.0
        self.told.discard(kind)

    def _today(self):
        return dt.datetime.fromtimestamp(self.clock()).date().isoformat()

    def _every(self, kind):
        value = self.config.get(kind)
        return max(0.0, float({"eyes": 20, "move": 50}[kind] if value is None or value == "" else value)) * 60

    def _goal(self):
        return int(self.config.get("goal") or 2000)

    def _drunk(self, day=None):
        return sum(self.days.get(day or self._today(), []))

    def _said(self, ml):
        if self.config.get("unit") == "oz":
            return f"{ml / 29.5735:.0f} fl oz"
        return f"{ml / 1000:.2f}".rstrip("0").rstrip(".") + " L" if ml >= 1000 else f"{ml} ml"

    async def _save(self):
        self.asked = self.clock()
        self.days = {day: self.days[day] for day in sorted(self.days)[-KEEP_DAYS:] if self.days[day]}
        await self.storage.set("days", self.days)
        self._publish()

    def _publish(self):
        today = dt.date.fromisoformat(self._today())
        drunk, goal = self._drunk(), self._goal()
        self.publish({
            "ml": drunk, "goal": goal, "part": round(min(1, drunk / goal), 3), "said": self._said(drunk), "goal_said": self._said(goal),
            "glass": self._said(int(self.config.get("glass") or 250)), "reached": drunk >= goal,
            "week": [round(min(1, self._drunk((today - dt.timedelta(days=n)).isoformat()) / goal), 2) for n in range(WEEK - 1, -1, -1)],
            "today": today.isoformat(),
            "breaks": [{"kind": k, "every": round(every / 60), "left": max(0, round((every - self.worked[k]) / 60)), "due": self.worked[k] >= every}
                       for k in BREAKS if (every := self._every(k))],
        })

    def stream_deck(self, w, wide, high):
        s = self.host.state.get(self.id) or {}
        if w.get("type") == "wellbeing.breaks":
            return {"faces": [{"t": "words", "text": self.t(f"wellbeing.{b['kind']}"), "top": self.t("wellbeing.now") if b["due"] else f"{b['left']} min",
                               "icon": "eye" if b["kind"] == "eyes" else "walk", "fill": "on" if b["due"] else None,
                               "do": [{"do": "wellbeing.rested", "kind": b["kind"]}]} for b in s.get("breaks", [])] or keyart.away("eye")["faces"]}
        return {"faces": [{"t": "ring", "ratio": keyart.part(s.get("part", 0)), "text": s.get("said", ""), "do": [{"do": "wellbeing.drink"}]}]}
