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
    kind = exercise.get("mediaKind")
    coverage = 3 if kind == "video" else 2 if kind == "image_loop" else 1 if exercise.get("hasShowcase") else 0
    return (-coverage, exercise.get("name", {}).get("en") or exercise["id"])


def main() -> None:
    data = json.loads(SRC.read_text())
    visuals = [e for e in data["exercises"] if e.get("hasShowcase") or e.get("mediaKind") in {"video", "image_loop", "image"}]
    visuals.sort(key=rank)
    slice_ = visuals[:PREVIEW_N]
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
