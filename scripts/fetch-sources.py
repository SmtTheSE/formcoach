#!/usr/bin/env python3
"""Download the openly licensed source catalogs that merge-catalog.py reads.

Usage: python3 scripts/fetch-sources.py [CACHE_DIR]
CACHE_DIR defaults to $FORMCOACH_SOURCES or /tmp/ex-sources.

Only commercially usable sources are fetched (Unlicense, CC0, CC BY, CC BY-SA).
No non-commercial dataset is downloaded or referenced.
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from pathlib import Path

EK_SHA = "446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6"
OI_SHA = "2786aefa4b36a08faeca8114e0d1eb0af3ef6732"
FEDB_SHA = "f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5"
UA = {"User-Agent": "sokkyamal-catalog-build/1.0"}


def get_json(url: str):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as exc:  # network hiccup: retry with backoff
            if attempt == 3:
                raise
            print(f"  retry {url}: {exc}", file=sys.stderr)
            time.sleep(2 ** attempt)


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FORMCOACH_SOURCES", "/tmp/ex-sources"))
    out.mkdir(parents=True, exist_ok=True)

    print("free-exercise-db (text only)")
    fedb = get_json(f"https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@{FEDB_SHA}/dist/exercises.json")
    (out / "fedb-exercises.json").write_text(json.dumps(fedb))

    print("everkinetic")
    ek = get_json(f"https://cdn.jsdelivr.net/gh/everkinetic/data@{EK_SHA}/dist/exercises.json")
    (out / "everkinetic-exercises.json").write_text(json.dumps(ek))
    tree = get_json(f"https://api.github.com/repos/everkinetic/data/git/trees/{EK_SHA}?recursive=1")
    web = [i["path"] for i in tree["tree"] if i["path"].startswith("src/images-web/")]
    (out / "everkinetic-web-files.txt").write_text("\n".join(web))

    print("open exercise illustrations")
    oi = get_json(f"https://cdn.jsdelivr.net/gh/hitmanrepo/open-exercise-illustrations@{OI_SHA}/exercises.json")
    (out / "open-illust.json").write_text(json.dumps(oi))

    print("wger exerciseinfo")
    rows = []
    url = "https://wger.de/api/v2/exerciseinfo/?limit=200&offset=0"
    while url:
        page = get_json(url)
        rows.extend(page.get("results") or [])
        url = page.get("next")
        print(f"  {len(rows)} / {page.get('count')}")
    (out / "wger-exerciseinfo-all.json").write_text(json.dumps(rows))
    print(f"done -> {out}")


if __name__ == "__main__":
    main()
