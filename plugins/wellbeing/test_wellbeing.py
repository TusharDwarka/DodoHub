"""python plugins/wellbeing/test_wellbeing.py: glasses, the day's change, and reminders that keep quiet."""
import asyncio
import datetime as dt
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "server"), str(Path(__file__).parent)]
from plugin import Wellbeing, within  # noqa: E402

store, told = {}, []


class Storage:
    async def get(self, key, default=None):
        return store.get(key, default)

    async def set(self, key, value):
        store[key] = value


def at(day, clock):
    return dt.datetime.fromisoformat(f"{day} {clock}").timestamp()


async def main():
    host = SimpleNamespace(state={}, usage=SimpleNamespace(types=frozenset()), set_state=lambda k, v: host.state.__setitem__(k, v))
    p = Wellbeing(host, None)
    p.__dict__["storage"], p.config = Storage(), {}
    p.notify = lambda title, body="", **more: told.append((title, more["actions"][0]["do"]))
    now, idle = [at("2026-03-02", "10:00")], [0.0]
    p.clock, p.probe = lambda: now[0], SimpleNamespace(sample=lambda: SimpleNamespace(idle_seconds=idle[0]))
    await p.start()

    async def work(minutes):
        for _ in range(int(minutes * 60 / p.interval)):
            now[0] += p.interval
            await p.poll()

    s = lambda: host.state["wellbeing"]  # noqa: E731
    await p.drink()
    await p.drink(ml=500)
    assert (s()["ml"], s()["said"], s()["part"], s()["week"][-1]) == (750, "750 ml", 0.375, 0.38), s()
    await p.undo()
    assert s()["ml"] == 250
    for wrong in (-5, 5000):
        try:
            await p.drink(ml=wrong)
            raise AssertionError("accepted")
        except ValueError:
            pass

    await work(70)
    assert not told, "no widget on a page, no reminder"
    await p.rested()
    host.usage.types = frozenset({"wellbeing.water"})
    p.asked = now[0]
    await work(21)
    assert [do for _, do in told] == ["wellbeing.rested"], told
    await work(5)
    assert len(told) == 1, "said once"
    idle[0] = 400
    await work(1)
    assert all(not b["due"] and b["left"] == b["every"] for b in s()["breaks"]), "away from the PC is a break"
    p.config, idle[0] = {"breaks": False}, 0
    told.clear()
    await work(61)
    assert [do for _, do in told] == ["wellbeing.drink"], told
    p.config = {"breaks": False, "goal": 200}
    await work(70)
    assert len(told) == 1, "the goal is reached"
    p.config = {"breaks": False}
    now[0] = at("2026-03-02", "23:00")
    await work(70)
    assert len(told) == 1, "not at night"

    now[0] = at("2026-03-03", "09:30")
    await p.poll()
    assert s()["ml"] == 0 and s()["week"][-2] == 0.12 and s()["today"] == "2026-03-03", s()
    p.config = {"unit": "oz", "eyes": 0}
    await p.drink(ml=355)
    assert s()["said"] == "12 fl oz" and [b["kind"] for b in s()["breaks"]] == ["move"]
    assert store["days"] == {"2026-03-02": [250], "2026-03-03": [355]}


assert within(dt.time(23), dt.time(22), dt.time(6)) and not within(dt.time(12), dt.time(22), dt.time(6))
asyncio.run(main())
print("wellbeing: ok")
