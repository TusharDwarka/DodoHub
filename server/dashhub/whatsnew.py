import os
import re

import aiohttp

REPO = os.getenv("DASHHUB_RELEASES_REPO", "TusharDwarka/DodoHub")
LEAD = re.compile(r"\*\*(.+?)\*\*")
LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")
TIMEOUT = aiohttp.ClientTimeout(total=10)
_notes = {}


def plain(text):
    return LINK.sub(r"\1", text).replace("**", "").replace("`", "").strip().rstrip(":")


def highlights(body):
    sections, keep = [], True
    for line in body.splitlines():
        if line.startswith("## "):
            keep = not line[3:].strip().lower().startswith("download")
        elif keep and line.startswith("### "):
            sections.append({"title": re.sub(r"^\W+", "", line[4:]).strip(), "items": []})
        elif keep and line.startswith("- "):
            lead = LEAD.match(line[2:])
            if not sections:
                sections.append({"title": "", "items": []})
            sections[-1]["items"].append(plain(lead.group(1) if lead else line[2:]))
    return [s for s in sections if s["items"]]


async def release(tag):
    if tag not in _notes:
        url = f"https://api.github.com/repos/{REPO}/releases/tags/{tag}"
        async with aiohttp.ClientSession(timeout=TIMEOUT) as http:
            async with http.get(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "DodoHub"}) as r:
                r.raise_for_status()
                _notes[tag] = highlights((await r.json()).get("body") or "")
    return _notes[tag]
