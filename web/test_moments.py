"""python web/test_moments.py: the full-screen clock, the pop-up over it, writing by hand, water, and windows sent to another screen."""
import json
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright
from test_ui import free_port, start

WIDGETS = [
    {"id": "flip", "type": "clock", "x": 0, "y": 0, "w": 6, "h": 5, "design": "flip", "seconds": True},
    {"id": "water", "type": "wellbeing.water", "x": 6, "y": 0, "w": 5, "h": 5},
    {"id": "draw", "type": "notes.list", "x": 11, "y": 0, "w": 5, "h": 5, "show": "draw", "list": "Sketch"},
    {"id": "note", "type": "notes.list", "x": 0, "y": 5, "w": 5, "h": 5, "show": "note", "list": "Desk", "paper": "yellow"},
    {"id": "car", "type": "gallery", "x": 5, "y": 5, "w": 4, "h": 5, "design": "cutout", "caption": "Mine"},
    {"id": "screens", "type": "windows.screens", "x": 9, "y": 5, "w": 7, "h": 5},
]
DESK = {
    "list": [{"id": "1", "app": "a.exe", "name": "Writer", "title": "Letter", "min": False, "active": True, "on": 0},
             {"id": "2", "app": "b.exe", "name": "Player", "title": "Song", "min": False, "active": False, "on": 1}],
    "screens": [{"id": "left", "name": "Left", "area": [0, 0, 1920, 1080], "primary": True}, {"id": "right", "name": "Right", "area": [1920, 0, 1920, 1080], "primary": False}],
}
# Stays in place of the list the server sends of the windows really open here.
GIVE = """(desk) => {
    const { state, effect } = window.DashHub;
    window.dropDesk?.();
    window.dropDesk = effect(() => { if (state.value.windows_open !== desk) state.value = { ...state.value, windows_open: desk }; });
}"""


def clock(page):
    assert page.locator(".tile .flip").count() == 2
    page.get_by_role("button", name="Fill the screen with this clock").click()
    full = page.locator(".full-clock-layer")
    full.locator(".flip").nth(1).wait_for()
    for wide, high in ((1280, 800), (412, 892), (844, 390)):
        page.set_viewport_size({"width": wide, "height": high})
        page.wait_for_timeout(120)
        cards = [full.locator(".flip").nth(n).bounding_box() for n in (0, 1)]
        assert all(c["x"] >= 0 and c["y"] >= 0 and c["x"] + c["width"] <= wide and c["y"] + c["height"] <= high for c in cards), (wide, high, cards)
        assert (cards[0]["y"] == cards[1]["y"]) == (wide > high), "beside each other on a wide screen, above each other on a tall one"
        assert sum(c["width"] * c["height"] for c in cards) > 0.36 * wide * high, "the clock fills the screen"
    page.set_viewport_size({"width": 1280, "height": 800})


def popup(page, base):
    asked = page.request.post(f"{base}/api/admin/run", data={"actions": [{"do": "flow.notify", "title": "Over the clock", "body": "Still seen"}]})
    assert asked.ok, asked.text()
    banner = page.locator(".banner.show")
    banner.wait_for()
    page.wait_for_timeout(700)
    box = banner.bounding_box()
    at = [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2]
    assert abs(at[0] - 640) < 60, "in the middle of the top edge"
    assert page.evaluate("([x, y]) => !!document.elementFromPoint(x, y).closest('.banner')", at), "above the full-screen clock"
    banner.click()
    page.wait_for_selector(".banner.show", state="detached")
    page.keyboard.press("Escape")
    page.wait_for_selector(".full-clock-layer", state="detached")


def by_hand(page, base):
    page.locator('.tile[data-id="draw"] .key').click()
    pad = page.locator(".nt-pad")
    pad.wait_for()
    page.wait_for_timeout(400)
    box = pad.bounding_box()
    for up in (0.3, 0.6):
        page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * up)
        page.mouse.down()
        page.mouse.move(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * up, steps=6)
        page.mouse.up()
    page.get_by_role("button", name="Undo", exact=True).click()
    page.get_by_role("button", name="Done", exact=True).click()
    page.wait_for_function("window.DashHub.state.value.notes_ink?.sketch?.d.split('M').length === 2")
    assert page.locator('.tile[data-id="draw"] svg path').get_attribute("d").startswith("M")

    page.locator('.tile[data-id="note"] .nt-add').click()
    page.locator("textarea.nt-field").fill("Kept without Save")
    page.locator(".sheet-close").click()
    page.locator('.tile[data-id="note"] .nt-body', has_text="Kept without Save").wait_for()
    page.locator('.tile[data-id="note"] .key').click()
    page.locator("textarea.nt-field").fill("Thrown away")
    page.get_by_role("button", name="Cancel", exact=True).click()
    page.wait_for_selector(".sheet.show", state="detached")
    page.locator('.tile[data-id="note"] .key').click()
    assert page.locator("textarea.nt-field").input_value() == "Kept without Save"
    page.locator(".sheet-close").click()


def water(page):
    tile = page.locator('.tile[data-id="water"]')
    tile.locator(".wb-pour").click()
    tile.get_by_text("250 ml", exact=True).first.wait_for()
    tile.locator(".wb-said b", has_text="250 ml").wait_for()
    tile.get_by_role("button", name="Take back the last glass").click()
    tile.locator(".wb-said b", has_text="0 ml").wait_for()


def screens(page):
    asked = []

    def answer(route):
        asked.append(json.loads(route.request.post_data or "{}"))
        route.fulfill(status=200, content_type="application/json", body='{"ok": true}')

    # Never the windows of whoever runs this.
    page.route("**/api/do/screens", answer)
    page.evaluate(GIVE, DESK)
    writer = page.get_by_role("button", name="Writer, Letter")
    there = page.locator('[data-screen="1"]').bounding_box()
    box = writer.bounding_box()
    page.mouse.move(box["x"] + 20, box["y"] + 20)
    page.mouse.down()
    page.mouse.move(there["x"] + there["width"] / 2, there["y"] + there["height"] - 12, steps=8)
    page.mouse.up()
    page.locator('[data-screen="1"]').get_by_role("button", name="Writer, Letter").wait_for()
    page.evaluate(GIVE, DESK)
    page.get_by_role("button", name="Player, Song").click()
    page.get_by_role("button", name="Move Player to screen 1. Left").click(position={"x": 30, "y": 90})
    page.get_by_role("button", name="Left half").click()
    page.wait_for_timeout(100)
    assert [(a["do"], a["id"], a.get("monitor"), a.get("place")) for a in asked] == [
        ("windows.window_send", "1", "right", ""), ("windows.window_send", "2", "left", ""), ("windows.window_send", "2", "left", "left")], asked


def main():
    with tempfile.TemporaryDirectory(prefix="dodohub-moments-", ignore_cleanup_errors=True) as directory:
        port = free_port()
        base = f"http://127.0.0.1:{port}"
        server = start(Path(directory), port)
        errors = []
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch()
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                page.set_default_timeout(9_000)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(f"{base}/edit")
                page.wait_for_selector(".ed-grid")
                put = page.evaluate("""async (widgets) => {
                    const deck = structuredClone(window.DashHub.deck.value);
                    deck.pages = [{ id: "moments", name: "Moments", icon: "clock", widgets }];
                    deck.profiles = [];
                    return (await fetch("/api/admin/deck", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(deck) })).status;
                }""", WIDGETS)
                assert put == 200, put
                page.goto(f"{base}/")
                page.wait_for_selector('.tile[data-id="screens"]')
                car = page.locator('.tile[data-id="car"]')
                car.get_by_text("Mine").wait_for()
                assert car.evaluate("(el) => getComputedStyle(el).backgroundImage + getComputedStyle(el).backgroundColor") == "nonergba(0, 0, 0, 0)", "a cut-out stands on the page"
                clock(page)
                popup(page, base)
                by_hand(page, base)
                water(page)
                screens(page)
                browser.close()
        finally:
            server.terminate()
            try:
                server.wait(10)
            except subprocess.TimeoutExpired:
                server.kill()
    assert not errors, errors
    print("moments: ok")


if __name__ == "__main__":
    main()
