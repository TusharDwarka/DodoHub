import asyncio
import html
import json
import re
import secrets
import sys
import time
from collections import deque
from datetime import datetime, timedelta, timezone

from . import i18n

SPOTS = ["top-right", "top-left", "center", "bottom-right", "bottom-left"]
POWERSHELL = "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe"

PAGE = """<!doctype html><meta charset="utf-8"><title>DodoHub</title><style>
html{overflow:hidden;background:#141011}
body{margin:0;color:#d8d0cd;font:13px/1.4 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
body{display:flex;flex-direction:column;gap:3px;padding:14px 18px 16px;overflow-wrap:anywhere;animation:in 280ms cubic-bezier(.16,1,.3,1)}
header{display:flex;align-items:center;gap:7px;margin-bottom:5px;color:#a0978f;font-size:12px;font-weight:600}
b{font-size:15px;font-weight:600;white-space:pre-line}
p{margin:0;color:#a0978f;white-space:pre-line}
p:empty{display:none}
@keyframes in{from{opacity:0;transform:translateY(6px)}}
@media (prefers-reduced-motion:reduce){body{animation:none}}
</style><header><svg width="18" height="18" viewBox="0 0 320 320" aria-hidden="true"><clipPath id="p"><rect x="8" y="8" width="304" height="304" rx="65"/></clipPath><g clip-path="url(#p)"><path d="M0,0H320V320H0Z" fill="#14878a"/><path d="M136,58 C178,58 206,86 204,126 C202,158 184,172 184,198 C184,228 222,244 222,300 L222,420 L58,420 L58,300 C58,246 86,218 86,178 C86,160 74,148 74,122 C74,86 98,58 136,58 Z" fill="#f3e8d4"/><path d="M178,92 C214,76 276,88 280,142 C281,166 272,184 258,193 C257,174 247,164 229,161 C209,158 192,164 178,158 C190,138 190,112 178,92 Z" fill="#f58b45"/><path d="M148,106 A12,12 0 1 1 148,130 A12,12 0 1 1 148,106 Z" fill="#0b3a49"/></g></svg>DodoHub</header>
<b>TITLE</b><p>BODY</p>BUTTONS
<script>addEventListener("load",()=>{document.title="h"+Math.ceil(document.body.getBoundingClientRect().height)})</script>"""


CHOICES = """<style>
nav{display:flex;gap:6px;margin-top:10px}
button{flex:1;min-height:32px;padding:6px 10px;border:0;border-radius:8px;background:#2a2426;color:#d8d0cd;font:inherit;font-weight:600;cursor:pointer}
button:first-child{background:#0b6b6f;color:#fff}
button:hover{filter:brightness(1.15)}
button:focus-visible{outline:2px solid #d8d0cd;outline-offset:2px}
button:disabled{opacity:.5;cursor:default}
</style><nav>LIST</nav><script>document.querySelector("nav").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
document.querySelectorAll("nav button").forEach(x=>x.disabled=true);fetch("/overlay/answer?id="+encodeURIComponent(KEY)+"&button="+b.dataset.i,{method:"POST"})})</script>"""

MESSAGES = {}
ANSWERS = {}
TOASTS = {}
BUBBLES = {}
OWN = deque(maxlen=20)  # clickable notifications: their sender tells the screens itself, so the mirror of the PC's notifications skips them
_listening = None


def page(key):
    title, body, buttons = MESSAGES.get(key, ("DodoHub", "", []))
    choices = "".join(f'<button type="button" data-i="{i}">{html.escape(label)}</button>' for i, label in enumerate(buttons))
    parts = {"TITLE": html.escape(title), "BODY": html.escape(body),
             "BUTTONS": CHOICES.replace("LIST", choices).replace("KEY", json.dumps(key)) if buttons else ""}
    return re.sub("TITLE|BODY|BUTTONS", lambda m: parts[m.group()], PAGE)


def show(port, title, body, position, seconds, buttons=(), key=None):
    try:
        seconds = min(max(float(seconds), 1), 600 if buttons else 60)
    except (TypeError, ValueError):
        seconds = 5
    key = key or str(time.time_ns())
    # The text waits here for the window to ask for it: a long message does not fit in an address.
    MESSAGES[key] = (title or body, body if title else "", list(buttons))
    for old in list(MESSAGES)[:-8]:
        del MESSAGES[old]
    url = f"http://127.0.0.1:{port}/overlay?id={key}"
    event = {"event": "overlay", "url": url, "position": position if position in SPOTS else SPOTS[0], "seconds": seconds}
    if buttons:
        event["buttons"] = True
    print("DASHHUB " + json.dumps(event), file=sys.__stdout__, flush=True)


def close():
    print("DASHHUB " + json.dumps({"event": "overlay_close"}), file=sys.__stdout__, flush=True)


def wait(on_answer, count, seconds):
    key = secrets.token_urlsafe(12)
    ANSWERS[key] = (on_answer, count)
    asyncio.get_running_loop().call_later(seconds, forget, key)
    return key


def forget(key):
    ANSWERS.pop(key, None)
    TOASTS.pop(key, None)
    for nid in [n for n, (k, _) in BUBBLES.items() if k == key]:
        del BUBBLES[nid]


def answered(key, index):
    on_answer, count = ANSWERS.get(key, (None, 0))
    if not 0 <= index < count:
        return False
    forget(key)
    on_answer(index)
    return True


def toast_xml(title, body, buttons=(), key="", tap=False):
    if tap:
        return toast_xml(title, body).replace("<toast>", f'<toast launch="{html.escape(f"{key}:0")}">', 1)
    actions = "".join(f'<action content="{html.escape(label)}" arguments="{html.escape(f"{key}:{i}")}" activationType="background"/>'
                      for i, label in enumerate(buttons))
    return (f"<toast><visual><binding template=\"ToastGeneric\"><text>{html.escape(title)}</text><text>{html.escape(body)}</text></binding></visual>"
            + (f"<actions>{actions}</actions>" if actions else "") + "</toast>")


def toast_clicked(loop, argument):
    key, _, index = str(argument).rpartition(":")
    if index.isdigit():
        loop.call_soon_threadsafe(answered, key, int(index))


def _toast(title, body, buttons=(), key="", seconds=0, loop=None, tap=False):
    from winsdk.windows.data.xml.dom import XmlDocument
    from winsdk.windows.ui.notifications import ToastActivatedEventArgs, ToastNotification, ToastNotificationManager

    doc = XmlDocument()
    doc.load_xml(toast_xml(title, body, buttons, key, tap))
    notification = ToastNotification(doc)
    if buttons:
        notification.expiration_time = datetime.now(timezone.utc) + timedelta(seconds=seconds)
        notification.add_activated(lambda _, args: toast_clicked(loop, ToastActivatedEventArgs._from(args).arguments))
        # The click handler lives as long as the notification object does.
        TOASTS[key] = notification
    # Windows only shows toasts from an app it knows: the installed DodoHub, or PowerShell when run from the sources.
    app = "com.dodohub.desktop" if getattr(sys, "frozen", False) else POWERSHELL
    ToastNotificationManager.create_toast_notifier(app).show(notification)


def bubble_actions(buttons, tap=False):
    # "default" is the click on the notification itself.
    return [part for i, label in enumerate(buttons) for part in ("default" if tap else str(i), label)]


def bubble_signal(member, body):
    if member == "ActionInvoked" and len(body) == 2 and body[0] in BUBBLES:
        key, ids = BUBBLES[body[0]]
        if body[1] in ids:
            answered(key, ids.index(body[1]))


async def notify(title, body, buttons=(), on_answer=None, seconds=60, port=None, tap=None):
    """`tap` says what a click on the notification itself does, and `on_answer` does it."""
    if tap:
        buttons = [tap]
        OWN.append((title, body))
    key = wait(on_answer, len(buttons), seconds) if buttons else ""
    if sys.platform == "win32":
        return await asyncio.to_thread(_toast, title, body, buttons, key, seconds, asyncio.get_running_loop(), bool(tap))
    if sys.platform == "darwin" and buttons:
        if port is not None:
            return show(port, title, body, "top-right", 8 if tap else seconds, buttons, key)
        forget(key)
        if not tap:
            raise RuntimeError(i18n.t("core.needs_the_dashhub_app"))
    if sys.platform == "darwin":
        script = f"display notification {json.dumps(body, ensure_ascii=False)} with title {json.dumps(title, ensure_ascii=False)}"
        process = await asyncio.create_subprocess_exec("osascript", "-e", script)
        await process.wait()
        return
    from . import dbus

    global _listening
    if buttons and _listening is not (connection := await dbus.bus()):
        await dbus.on_signal("type='signal',interface='org.freedesktop.Notifications',member='ActionInvoked'", bubble_signal)
        _listening = connection
    reply = await dbus.call("org.freedesktop.Notifications", "/org/freedesktop/Notifications", "org.freedesktop.Notifications", "Notify",
                            "susssasa{sv}i", ["DodoHub", 0, "", title, body, actions := bubble_actions(buttons, bool(tap)), {}, int(seconds * 1000) if buttons and not tap else -1])
    if buttons:
        BUBBLES[reply[0]] = key, actions[::2]
