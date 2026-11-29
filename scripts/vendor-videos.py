#!/usr/bin/env python3
"""Self-host the exercise videos the catalog uses (wger, approved Wikimedia), re-encoded for the web.

Each clip (CC BY-SA, per item) is downloaded once, trimmed to 10 s, scaled to
at most 540 px wide, stripped of audio and encoded as H.264 MP4 with a JPEG
poster into public/media/video/. The catalog row is rewritten to the local,
base-relative files and keeps the author, licence, original URL and a note of
the changes, as CC BY-SA 4.0 requires. Adapted clips stay CC BY-SA 4.0.

Usage: python3 scripts/vendor-videos.py   (after merge-catalog.py)
Requires ffmpeg on PATH.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data/app-data.json"
OUT = ROOT / "public/media/video"
UA = {"User-Agent": "sokkyamal-catalog-build/1.0"}
CHANGES = "re-encoded, trimmed to 10 s, resized, audio removed"


def encode(job: tuple[str, str]) -> tuple[str, bool]:
    eid, url = job
    mp4 = OUT / f"{eid}.mp4"
    jpg = OUT / f"{eid}.jpg"
    if mp4.exists() and jpg.exists():
        return eid, True
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "src"
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r, open(src, "wb") as f:
                shutil.copyfileobj(r, f)
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-t", "10", "-an",
                 "-vf", "scale='min(540,iw)':-2:flags=lanczos,fps=24",
                 "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p",
                 "-movflags", "+faststart", str(mp4)],
                check=True,
            )
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-ss", "0.5", "-i", str(mp4), "-frames:v", "1", "-q:v", "5", str(jpg)],
                check=True,
            )
            return eid, True
        except Exception as exc:  # keep the remote clip if anything fails
            print(f"  failed {eid}: {exc}", file=sys.stderr)
            mp4.unlink(missing_ok=True)
            jpg.unlink(missing_ok=True)
            return eid, False


def main() -> None:
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is required")
    OUT.mkdir(parents=True, exist_ok=True)
    data = json.loads(DATA.read_text())
    jobs = []
    for e in data["exercises"]:
        m = e.get("media") or {}
        if m.get("source") in ("wger", "wikimedia") and m.get("kind") == "video":
            url = m.get("sourceUrl") or m.get("videoUrl") or ""
            if url.startswith("http"):
                jobs.append((e["id"], url))
    print(f"{len(jobs)} clips")
    with ThreadPoolExecutor(max_workers=3) as pool:
        done = dict(pool.map(encode, jobs))
    for e in data["exercises"]:
        m = e.get("media") or {}
        if done.get(e["id"]):
            m["sourceUrl"] = m.get("sourceUrl") or m["videoUrl"]
            m["videoUrl"] = f"media/video/{e['id']}.mp4"
            m["poster"] = f"media/video/{e['id']}.jpg"
            m["local"] = True
            m["changes"] = CHANGES
            if "(adapted:" not in m.get("credit", ""):
                m["credit"] = f"{m.get('credit', 'Contributors')} (adapted: {CHANGES})"
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    size = sum(p.stat().st_size for p in OUT.glob("*"))
    print(f"self-hosted {sum(done.values())}/{len(jobs)} clips, {size / 1e6:.1f} MB in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
