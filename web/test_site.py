"""The website in site/: everything on it that can be tapped, dragged or drawn on, on a desk and on a phone. GitHub is played by a fixture."""
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "site"
BASE = "https://github.com/TusharDwarka/DodoHub/releases/download/v9.8.7/"
FILES = ("DodoHub_9.8.7_x64-setup.exe", "DodoHub_9.8.7_x64-setup.exe.sig", "DodoHub-Companion.apk", "DodoHub_9.8.7_aarch64.dmg", "DodoHub_9.8.7_x64.dmg",
         "DodoHub_9.8.7_amd64.deb", "DodoHub-9.8.7-1.x86_64.rpm", "DodoHub_9.8.7_amd64.AppImage", "DodoHub_9.8.7_amd64.AppImage.zsync")
RELEASE = {"tag_name": "v9.8.7", "assets": [{"name": n, "size": 36_500_000, "browser_download_url": BASE + n} for n in FILES]}
# The header Cloudflare sends, so what it would refuse fails here too.
POLICY = next(line.split(":", 1)[1].strip() for line in (ROOT / "_headers").read_text("utf-8").splitlines() if "Content-Security-Policy" in line)


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", POLICY)
        super().end_headers()

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
problems = []


def open_page(browser, answer=True, **options):
    page = browser.new_page(**options)
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" and "api.github.com" not in m.location.get("url", "") else None)
    page.route("https://api.github.com/**", lambda r: r.fulfill(body=json.dumps(RELEASE), content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
               if answer else r.fulfill(status=403, body="{}"))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.wait_for_timeout(300)
    return page


def worn(page, i):
    """Waits for look i: the page changes inside a view transition, which takes a slow machine a moment."""
    expect(page.locator("[data-swatches] button").nth(i)).to_have_attribute("aria-pressed", "true")


def clear(page):
    """In every look the name stays clear of the words below it. For a page that has not been scrolled."""
    for i in [*range(1, 8), 0]:
        page.evaluate("i => document.querySelectorAll('[data-swatches] button')[i].click()", i)
        worn(page, i)
        gap = page.evaluate("document.querySelector('.lead').getBoundingClientRect().top - document.querySelector('.word').getBoundingClientRect().bottom")
        assert gap >= 8, f"look {i}: {gap} px between the name and the text"


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = open_page(browser, viewport={"width": 1280, "height": 800}, user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
    text = lambda selector: page.locator(selector).first.inner_text()

    clear(page)
    links = {a["pattern"]: a["href"].removeprefix(BASE) for a in page.eval_on_selector_all("[data-asset]", "all => all.map(a => ({pattern: a.dataset.asset, href: a.href}))")}
    assert set(links.values()) == {n for n in FILES if not n.endswith((".sig", ".zsync"))}, links
    assert page.locator("[data-main]").get_attribute("href") == BASE + FILES[0] and text("[data-version]") == "9.8.7"

    playing = lambda: page.evaluate("document.documentElement.hasAttribute('data-playing')")
    assert playing()
    page.locator(".record").click()
    assert not playing() and page.locator(".t-player .main").get_attribute("aria-pressed") == "false", "one record, seen twice"
    page.locator("[data-skip='1']").click()
    assert text("[data-title]") == "Night Ferry" and text("[data-at]") == "0:00"
    page.locator("[data-skip='-1']").click()
    page.locator("[data-skip='-1']").click()
    assert text("[data-title]") == "Cane Fields"

    for _ in range(4):
        page.locator("[data-water]").click()
    assert text("[data-litres]") == "2 L" and "Two litres" in text("[data-popup]")
    page.locator("[data-water]").click()
    assert text("[data-litres]") == "0 L"
    page.locator("[data-range]").fill("75")
    assert text("[data-volume]") == "75%"

    ink = page.locator("[data-ink]")
    ink.scroll_into_view_if_needed()
    box = ink.bounding_box()
    page.mouse.move(box["x"] + 60, box["y"] + 110)
    page.mouse.down()
    page.mouse.move(box["x"] + 120, box["y"] + 130, steps=6)
    page.mouse.up()
    page.mouse.move(box["x"] + 20, box["y"] + 20)
    assert ink.locator("path").count() == 1 and ink.locator("path").get_attribute("d").count("L") == 6
    page.locator("[data-wipe]").click()
    assert ink.locator("path").count() == 0 and page.locator("[data-hint]").is_visible()

    page.locator(".t-clock").click()
    assert page.locator("[data-dialog]").is_visible() and page.locator("[data-dialog] .flip").count() == 3
    page.keyboard.press("Escape")
    assert page.locator("[data-dialog]").is_hidden()

    on = lambda name: page.evaluate("n => [...document.querySelectorAll('[data-screen]')].findIndex(s => s.querySelector('.w-' + n))", name)
    app = lambda name: page.locator(".app", has_text=name)
    page.locator(".pad").scroll_into_view_if_needed()
    page.wait_for_timeout(900)
    a, b = app("Browser").bounding_box(), page.locator(".box").nth(1).bounding_box()
    page.mouse.move(a["x"] + 20, a["y"] + 20)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=8)
    page.mouse.up()
    assert on("browser") == 1 and "Laptop" in page.locator("[data-moved]").text_content()
    app("Music").focus()
    page.keyboard.press("Enter")
    assert on("music") == 0 and app("Music").evaluate("e => e === document.activeElement"), "the keyboard moves a window and stays on it"

    ground = lambda: page.evaluate("getComputedStyle(document.body).backgroundColor")
    seen = set()
    for i in range(page.locator("[data-swatches] button").count()):
        page.locator("[data-swatches] button").nth(i).click()
        worn(page, i)
        for _ in range(2):
            seen.add(ground())
            # Every colour that ends up behind plain text, against that text.
            worst = page.evaluate("""() => {
                const box = document.body.appendChild(document.createElement("i"));
                const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
                const light = (name) => { box.style.color = `var(${name})`; c.fillStyle = "#000"; c.fillStyle = getComputedStyle(box).color; c.fillRect(0, 0, 1, 1);
                    return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); };
                const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
                const all = [["--text", "--c4"], ["--text", "--c5"], ["--text", "--ground"], ["--soft", "--c5"], ["--soft", "--ground"]].map(([a, b]) => [ratio(a, b), a, b]);
                box.remove();
                return all.sort((x, y) => x[0] - y[0])[0];
            }""")
            assert worst[0] >= 4.5, f"look {i}: {worst}"
            shade = page.locator("[data-shade]")
            other = "Dark version" if shade.inner_text() == "Light version" else "Light version"
            shade.click()
            expect(shade).to_have_text(other)
    assert len(seen) == 16, "every look has a dark and a light version"
    page.close()

    phone = open_page(browser, answer=False, viewport={"width": 390, "height": 844}, has_touch=True, user_agent="Mozilla/5.0 (Linux; Android 14)")
    assert phone.evaluate("document.documentElement.scrollWidth") == 390, "nothing sticks out on a phone"
    assert phone.locator("[data-main]").inner_text() == "Get the Android app"
    assert phone.locator("[data-main]").get_attribute("href").endswith("/releases/latest"), "without GitHub's answer the release page opens"
    clear(phone)
    assert phone.evaluate("document.querySelector('.dodo').getBoundingClientRect().left - document.querySelector('.word > :last-child').getBoundingClientRect().right") > 0
    small = phone.eval_on_selector_all("button, .btn", "all => all.filter(e => e.offsetParent && Math.min(e.offsetWidth, e.offsetHeight) < 29).map(e => e.outerHTML.slice(0, 80))")
    assert not small, small
    browser.close()

assert not problems, problems
print("site: ok")
