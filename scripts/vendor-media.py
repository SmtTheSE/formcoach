#!/usr/bin/env python3
"""Self-host the CC0 Open Exercise Illustrations frames the catalog uses.

Downloads each studio-render frame referenced in public/data/app-data.json,
resizes it to fit 600x800, re-encodes WebP (q80) into public/media/oi/, and
rewrites the catalog URLs to the local, base-relative path (media/oi/...).
CC0 1.0 allows copying and modification without attribution; the source is
still credited in NOTICE.md and on the Credits page.

Usage: python3 scripts/vendor-media.py   (run after merge-catalog.py)
"""
from __future__ import annotations

import io
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data/app-data.json"
OUT = ROOT / "public/media/oi"
MARK = "/open-exercise-illustrations@"
UA = {"User-Agent": "sokkyamal-catalog-build/1.0"}


def local_name(url: str) -> str:
    # .../open-exercise-illustrations@<sha>/images/<exercise>/<frame>.webp -> <exercise>/<frame>.webp
    tail = url.split("/images/", 1)[1]
    return tail


def fetch(url: str) -> tuple[str, bool]:
    rel = local_name(url)
    dest = OUT / rel
    if dest.exists():
        return url, True
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im.thumbnail((600, 800), Image.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.save(dest, "WEBP", quality=80, method=6)
        return url, True
    except Exception as exc:  # keep the remote URL if a download fails
        print(f"  failed {url}: {exc}", file=sys.stderr)
        return url, False


def main() -> None:
    data = json.loads(DATA.read_text())
    urls = sorted({
        u
        for e in data["exercises"]
        for u in ((e.get("media") or {}).get("frames") or []) + [(e.get("media") or {}).get("poster") or ""]
        if MARK in u
    })
    print(f"{len(urls)} studio-render frames")
    with ThreadPoolExecutor(max_workers=8) as pool:
        ok = dict(pool.map(fetch, urls))
    rewrite = {u: f"media/oi/{local_name(u)}" for u, good in ok.items() if good}
    for e in data["exercises"]:
        m = e.get("media")
        if not m:
            continue
        if m.get("frames"):
            m["frames"] = [rewrite.get(u, u) for u in m["frames"]]
        if m.get("poster"):
            m["poster"] = rewrite.get(m["poster"], m["poster"])
        if m.get("source") == "open_illustrations" and all(not str(u).startswith("http") for u in m.get("frames") or []):
            m["local"] = True
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    size = sum(p.stat().st_size for p in OUT.rglob("*.webp"))
    print(f"self-hosted {len(rewrite)}/{len(urls)} frames, {size / 1e6:.1f} MB in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
