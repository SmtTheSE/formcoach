#!/usr/bin/env python3
"""HEAD/GET-check every remote media URL in public/data/app-data.json.

Repairs wger easy-thumbnail posters (*.ext.400x400_q85.*) by falling back to the
original image, and drops any remote URL that does not return an image/video.
"""
from __future__ import annotations

import concurrent.futures
import json
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data" / "app-data.json"
REPORT = ROOT / "scripts" / "cache" / "media-check.json"
UA = "FormCoach media-check/1.0 (+https://smtthese.github.io/formcoach/)"
THUMB_RE = re.compile(
    r"^(?P<orig>https://wger\.de/media/.+\.(?:png|jpe?g|webp|gif|avif|jfif|PNG|JPE?G|WEBP))"
    r"\.\d+x\d+_q\d+\.(?:png|jpe?g|jpg|webp)$",
    re.I,
)


def collect(data: dict) -> list[str]:
    urls: list[str] = []
    seen: set[str] = set()
    for e in data["exercises"]:
        m = e.get("media") or {}
        for u in [m.get("poster"), m.get("videoUrl"), *(m.get("frames") or [])]:
            if u and str(u).startswith("http") and u not in seen:
                seen.add(u)
                urls.append(u)
    return urls


def probe(url: str) -> dict:
    def one(method: str) -> tuple[int, str, int]:
        req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, "Accept": "*/*"})
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return resp.status, (resp.headers.get("Content-Type") or ""), int(resp.headers.get("Content-Length") or 0)
        except urllib.error.HTTPError as exc:
            ctype = exc.headers.get("Content-Type") if exc.headers else ""
            return exc.code, ctype or "", 0
        except Exception as exc:
            return 0, f"{type(exc).__name__}:{exc}"[:160], 0

    status, ctype, length = one("HEAD")
    if status in (0, 403, 404, 405, 501) or status >= 400:
        gstatus, gctype, glength = one("GET")
        if gstatus and gstatus < 400:
            status, ctype, length = gstatus, gctype, glength
        elif status in (0, 403, 405, 501) or (status >= 400 and gstatus):
            status, ctype, length = gstatus, gctype, glength
    kind = (ctype or "").split(";")[0].strip().lower()
    media_ok = kind.startswith("image/") or kind.startswith("video/") or kind in {"application/octet-stream", ""}
    ok = 200 <= status < 400 and media_ok
    return {"url": url, "ok": ok, "status": status, "type": ctype, "length": length}


def check_all(urls: list[str], workers: int = 24) -> dict[str, dict]:
    out: dict[str, dict] = {}
    fail = 0
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        for i, row in enumerate(pool.map(probe, urls), 1):
            out[row["url"]] = row
            if not row["ok"]:
                fail += 1
            if i % 200 == 0 or i == len(urls):
                print(f"  {i}/{len(urls)} fail={fail} {time.time()-t0:.1f}s", flush=True)
    return out


def original_from_thumb(url: str) -> str | None:
    m = THUMB_RE.match(url or "")
    return m.group("orig") if m else None


def rewrite(data: dict, first: dict[str, dict]) -> tuple[dict, dict]:
    """Return (stats, url_results_after). Mutates data."""
    repaired_posters = 0
    dropped_urls = 0
    showcase_before = sum(1 for e in data["exercises"] if e.get("hasShowcase"))
    extra: dict[str, dict] = {}

    def status_of(url: str) -> dict:
        if url in first:
            return first[url]
        if url in extra:
            return extra[url]
        row = probe(url)
        extra[url] = row
        return row

    for e in data["exercises"]:
        m = e.get("media")
        if not m:
            continue
        # Prefer the original wger image over easy-thumbnail derivatives.
        poster = m.get("poster")
        orig = original_from_thumb(poster) if poster else None
        if orig:
            info = status_of(orig)
            if info["ok"]:
                m["poster"] = orig
                repaired_posters += 1
            elif poster and not status_of(poster)["ok"]:
                m.pop("poster", None)
                dropped_urls += 1
                repaired_posters += 1
        elif poster and str(poster).startswith("http") and not status_of(poster)["ok"]:
            m.pop("poster", None)
            dropped_urls += 1

        frames = []
        for frame in m.get("frames") or []:
            cand = original_from_thumb(frame) or frame
            if not str(cand).startswith("http"):
                frames.append(cand)
                continue
            info = status_of(cand)
            if info["ok"]:
                if cand != frame:
                    repaired_posters += 1
                frames.append(cand)
            else:
                dropped_urls += 1
        if "frames" in m:
            m["frames"] = frames

        video = m.get("videoUrl")
        if video and str(video).startswith("http") and not status_of(video)["ok"]:
            m.pop("videoUrl", None)
            dropped_urls += 1

        kind = m.get("kind")
        local = m.get("local")
        has_video = local or m.get("videoUrl")
        has_frames = bool(m.get("frames"))
        has_poster = bool(m.get("poster"))
        if kind == "video" and not has_video:
            if has_frames or has_poster:
                m["kind"] = "image_loop" if len(m.get("frames") or []) >= 2 else "image"
            else:
                e["media"] = None
        elif kind in {"image", "image_loop"} and not has_frames and not has_poster:
            e["media"] = None
        if e.get("media") is None:
            e["hasShowcase"] = False
            e["mediaKind"] = "none"
        else:
            mm = e["media"]
            if mm.get("kind") == "image_loop" and len(mm.get("frames") or []) < 2:
                mm["kind"] = "image"
            if mm.get("kind") == "image" and len(mm.get("frames") or []) >= 2:
                mm["kind"] = "image_loop"
            e["hasShowcase"] = True
            e["mediaKind"] = mm["kind"]
            if not mm.get("poster") and mm.get("frames"):
                mm["poster"] = mm["frames"][0]

    # Refresh derived insight counts if present
    showcase = sum(1 for e in data["exercises"] if e.get("hasShowcase"))
    kinds = Counter(e.get("mediaKind") or "none" for e in data["exercises"])
    if "insights" in data and isinstance(data["insights"], dict):
        data["insights"]["showcaseCount"] = showcase
        data["insights"]["mediaByKind"] = {
            "video": kinds.get("video", 0),
            "image_loop": kinds.get("image_loop", 0),
            "image": kinds.get("image", 0),
            "none": kinds.get("none", 0),
        }
    stats = {
        "repairedPosters": repaired_posters,
        "droppedUrls": dropped_urls,
        "showcaseBefore": showcase_before,
        "showcaseAfter": showcase,
        "byKindAfter": dict(kinds),
    }
    return stats, {**first, **extra}


def main() -> int:
    print("Loading", DATA)
    data = json.loads(DATA.read_text())
    urls = collect(data)
    print(f"Checking {len(urls)} unique remote URLs")
    first = check_all(urls)
    fails = [r for r in first.values() if not r["ok"]]
    thumbs = [u for u in urls if original_from_thumb(u)]
    before = {
        "checked": len(urls),
        "ok": len(urls) - len(fails),
        "fail": len(fails),
        "byStatus": dict(Counter(r["status"] for r in fails)),
        "thumbnailPosters": len(thumbs),
        "failures": [
            {"url": r["url"], "status": r["status"], "type": r["type"]} for r in fails
        ],
    }
    print(f"Before: {before['ok']} ok, {before['fail']} fail, {before['thumbnailPosters']} wger thumbnail URLs")
    stats, after_map = rewrite(data, first)
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    after_urls = collect(data)
    # Re-check only new originals that were not in the first pass; report leftover fails in the rewritten set
    leftover = [after_map.get(u) or probe(u) for u in after_urls]
    leftover_fail = [r for r in leftover if not r.get("ok")]
    after = {
        "checked": len(after_urls),
        "ok": len(after_urls) - len(leftover_fail),
        "fail": len(leftover_fail),
        "failures": [{"url": r["url"], "status": r.get("status"), "type": r.get("type")} for r in leftover_fail],
        **stats,
    }
    report = {"before": before, "after": after}
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, indent=2))
    print(f"After:  {after['ok']} ok, {after['fail']} fail, repaired {stats['repairedPosters']} posters, dropped {stats['droppedUrls']}")
    print(f"Showcase {stats['showcaseBefore']} -> {stats['showcaseAfter']}  kinds={stats['byKindAfter']}")
    print("Wrote", DATA, "and", REPORT)
    return 0 if after["fail"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
