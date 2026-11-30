#!/usr/bin/env python3
"""Build a first-paint catalog slice so the library can render before app-data.json."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "public" / "data" / "app-data.json"
DEST = ROOT / "public" / "data" / "app-data-preview.json"
PREVIEW_N = 32


def rank(exercise: dict) -> tuple[int, str]:
    # Lead with realistic media, then fully detailed rows (matches the Library order).
    full = 1 if exercise.get("coverage") == "full" else 0
    m = exercise.get("media") or {}
    media = 6 if m.get("source") == "open_illustrations" else 4 if m.get("kind") == "video" and m.get("videoUrl") else 2 if exercise.get("demo") else 0
    return (-(media + full), (exercise.get("name", {}).get("en") or exercise["id"]).lower())


def main() -> None:
    data = json.loads(SRC.read_text())
    visuals = list(data["exercises"])
    by_id = {e["id"]: e for e in data["exercises"]}
    visuals.sort(key=rank)
    slice_ = visuals[:PREVIEW_N]
    for e in slice_:
        if e.get("demo") and e["demo"]["id"] in by_id:
            e["demo"] = {**e["demo"], "media": by_id[e["demo"]["id"]].get("media")}
    preview = {
        "meta": {**data["meta"], "partial": True, "partialCount": len(slice_)},
        "enumLabels": data.get("enumLabels", {}),
        "muscles": data.get("muscles", {}),
        "equipment": data.get("equipment", {}),
        "relationTargets": {},
        "exercises": slice_,
        "similar": {},
        "insights": data.get("insights", {}),
        "inventory": data.get("inventory", {}),
    }
    DEST.write_text(json.dumps(preview, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"wrote {DEST.relative_to(ROOT)} ({DEST.stat().st_size} bytes, {len(slice_)} exercises)")
    print("first ids:", ", ".join(e["id"] for e in slice_[:8]))


if __name__ == "__main__":
    main()
