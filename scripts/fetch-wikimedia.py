#!/usr/bin/env python3
"""Find openly licensed exercise images on Wikimedia Commons for review.

Usage:
  python3 scripts/fetch-wikimedia.py [--limit N] [--all-detailed] [--min-score 0.6]

Only rows without a studio render are searched (default: fully detailed rows
with no media at all; --all-detailed also includes rows that only have wger
reference media). Results go to scripts/cache/wikimedia-candidates.json and a
visual review page scripts/cache/wikimedia-review.html. Nothing reaches the app
until you list approved files in scripts/wikimedia-approved.json:

  { "goblet-squat": "File:Goblet squat.jpg", ... }

Licence policy: only CC0, public domain, CC BY and CC BY-SA files are kept.
Anything marked NC (non-commercial) or ND (no derivatives), or without a
clear licence, is dropped. CC BY / BY-SA files must keep the author credit,
which is stored with each candidate and shown in the app.

Politeness: official API, one request per second, maxlag honoured, generic
client name (set WIKIMEDIA_CONTACT to append contact details to it).
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data/app-data.json"
OUT = ROOT / "scripts/cache/wikimedia-candidates.json"
REVIEW = ROOT / "scripts/cache/wikimedia-review.html"
API = "https://commons.wikimedia.org/w/api.php"
UA = "sokkyamal-catalog-build/1.0 (open exercise catalog)" + (
    f" {os.environ['WIKIMEDIA_CONTACT']}" if os.environ.get("WIKIMEDIA_CONTACT") else ""
)

DELAY = 1.5  # seconds between requests

STOP = {
    "the", "a", "an", "with", "and", "on", "of", "to", "for", "in", "one", "single", "alternating",
    "exercise", "exercises", "machine", "version", "variation", "position",
}


def allowed_license(short: str, url: str) -> bool:
    s = (short or "").lower()
    u = (url or "").lower()
    text = f"{s} {u}"
    if not s and not u:
        return False
    if re.search(r"\bnc\b|non-?commercial|\bnd\b|no-?deriv|fair use|copyrighted|all rights reserved", text):
        return False
    return bool(
        re.search(r"cc0|public domain|\bpd\b|pdm|cc[- ]by(-sa)?[- ]?\d|cc[- ]by(-sa)?\b|creativecommons\.org/(licenses/by(-sa)?/|publicdomain)", text)
    )


def strip_html(s: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def tokens(s: str) -> set[str]:
    return {t for t in re.findall(r"[a-z]+", s.lower()) if len(t) > 2 and t not in STOP}


def get(params: dict) -> dict:
    params = {**params, "format": "json", "formatversion": "2", "maxlag": "5"}
    url = f"{API}?{urllib.parse.urlencode(params)}"
    for attempt in range(5):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = json.load(r)
            if data.get("error", {}).get("code") == "maxlag":
                time.sleep(5 * (attempt + 1))
                continue
            return data
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 503):
                wait = int(exc.headers.get("Retry-After") or 0) or 10 * (attempt + 1)
                print(f"  rate limited, waiting {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except Exception as exc:  # transient network error
            if attempt == 4:
                raise
            print(f"  retry: {exc}", file=sys.stderr)
            time.sleep(2 ** attempt)
    return {}


FILETYPE = "bitmap"  # set to "video" by --videos


def search(name: str) -> list[dict]:
    pages = search_query(f'"{name}" filetype:{FILETYPE}')
    if not pages:
        time.sleep(DELAY)
        pages = search_query(f"{name} exercise filetype:{FILETYPE}")
    return pages


def search_query(q: str) -> list[dict]:
    data = get({
        "action": "query",
        "generator": "search",
        "gsrsearch": q,
        "gsrnamespace": "6",
        "gsrlimit": "8",
        "prop": "imageinfo|categories",
        "cllimit": "30",
        "clshow": "!hidden",
        "iiprop": "url|extmetadata|mime|size",
        "iiurlwidth": "640",
        "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|UsageTerms",
    })
    return (data.get("query") or {}).get("pages") or []


FITNESS = re.compile(
    r"exercis|workout|fitness|gym|calisthenic|strength training|weight ?training|bodyweight|"
    r"stretch|yoga|pilates|aerobic|physical training|bodybuilding|powerlifting|crossfit|kettlebell|dumbbell|barbell",
    re.I,
)


def score(name: str, page: dict) -> float:
    """Share of the exercise name's words that appear in the file title (descriptions are too noisy)."""
    want = tokens(name)
    if not want:
        return 0.0
    title = re.sub(r"^File:|\.[a-z0-9]+$", "", page.get("title", ""), flags=re.I)
    return len(want & tokens(title)) / len(want)


def fitness_context(page: dict) -> bool:
    """The file must be about exercise: a fitness word in its title or one of its categories."""
    cats = " ".join(c.get("title", "") for c in page.get("categories") or [])
    return bool(FITNESS.search(page.get("title", "") + " " + cats))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="stop after N exercises (0 = all)")
    ap.add_argument("--all-detailed", action="store_true", help="also search rows that only have wger reference media")
    ap.add_argument("--min-score", type=float, default=0.75, help="share of name words that must appear in the file title")
    ap.add_argument("--videos", action="store_true", help="search for videos (WebM/Ogg) instead of images")
    args = ap.parse_args()
    global FILETYPE, OUT, REVIEW
    if args.videos:
        FILETYPE = "video"
        OUT = ROOT / "scripts/cache/wikimedia-video-candidates.json"
        REVIEW = ROOT / "scripts/cache/wikimedia-video-review.html"

    data = json.loads(DATA.read_text())
    rows = []
    for e in data["exercises"]:
        if e.get("coverage") != "full":
            continue
        src = (e.get("media") or {}).get("source")
        if src == "open_illustrations":
            continue
        if src and not args.all_detailed:
            continue
        rows.append(e)
    if args.limit:
        rows = rows[: args.limit]

    existing = json.loads(OUT.read_text()) if OUT.exists() else {}
    print(f"searching {len(rows)} exercises ({UA})")
    for i, e in enumerate(rows, 1):
        name = e["name"]["en"]
        if e["id"] in existing:
            continue
        found = []
        for page in search(name):
            info = (page.get("imageinfo") or [{}])[0]
            meta = info.get("extmetadata") or {}
            lic = strip_html((meta.get("LicenseShortName") or {}).get("value", ""))
            lic_url = (meta.get("LicenseUrl") or {}).get("value", "")
            if not allowed_license(lic, lic_url):
                continue
            want_mime = "video/" if args.videos else "image/"
            mime = str(info.get("mime", ""))
            if (info.get("width") or 0) < (320 if args.videos else 400) or not (mime.startswith(want_mime) or (args.videos and mime == "application/ogg")):
                continue
            sc = score(name, page)
            if sc < args.min_score or not fitness_context(page):
                continue
            found.append({
                "title": page.get("title"),
                "page": info.get("descriptionurl"),
                "url": info.get("url"),
                "thumb": info.get("thumburl"),
                "kind": "video" if args.videos else "image",
                "width": info.get("width"),
                "height": info.get("height"),
                "license": lic,
                "licenseUrl": lic_url,
                "author": strip_html((meta.get("Artist") or {}).get("value", ""))[:160],
                "score": round(sc, 2),
            })
        found.sort(key=lambda c: -c["score"])
        existing[e["id"]] = {"name": name, "candidates": found[:4]}
        print(f"[{i}/{len(rows)}] {name}: {len(found)} candidate(s)")
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(existing, indent=1, ensure_ascii=False))
        time.sleep(DELAY)

    write_review(existing)
    n = sum(1 for v in existing.values() if v["candidates"])
    print(f"done: {n}/{len(existing)} exercises have candidates -> {OUT.relative_to(ROOT)}, review: {REVIEW.relative_to(ROOT)}")


def write_review(found: dict) -> None:
    cards = []
    for eid, v in found.items():
        if not v["candidates"]:
            continue
        imgs = "".join(
            f'<figure><a href="{html.escape(c["page"] or "")}" target="_blank" rel="noreferrer">'
            f'<img loading="lazy" src="{html.escape(c["thumb"] or c["url"] or "")}" alt=""></a>'
            f'<figcaption><code>"{html.escape(eid)}": "{html.escape(c["title"] or "")}"</code><br>'
            f'{html.escape(c["license"])} · {html.escape(c["author"] or "unknown author")} · score {c["score"]}</figcaption></figure>'
            for c in v["candidates"]
        )
        cards.append(f'<section><h2>{html.escape(v["name"])} <small>{html.escape(eid)}</small></h2><div class="row">{imgs}</div></section>')
    REVIEW.write_text(
        "<!doctype html><meta charset=utf-8><title>Wikimedia candidates</title>"
        "<style>body{font:14px system-ui;margin:24px;background:#111;color:#eee}section{margin-bottom:28px}"
        ".row{display:flex;gap:12px;flex-wrap:wrap}figure{margin:0;width:240px}img{width:240px;height:240px;object-fit:contain;background:#000}"
        "figcaption{font-size:11px;color:#aaa;word-break:break-all}code{color:#8fd}small{color:#888;font-weight:400}</style>"
        "<h1>Wikimedia Commons candidates</h1><p>Copy the line under a good image into scripts/wikimedia-approved.json, "
        "then rebuild with scripts/merge-catalog.py.</p>" + "".join(cards)
    )


if __name__ == "__main__":
    main()
