#!/usr/bin/env python3
"""Build slim app data + compressed stills and animations for FormCoach."""
from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace/kaggle-exercise-animations")
OUT = Path("/workspace/formcoach-web/public")
ASSET = OUT / "assets"
DATA = OUT / "data"

ANIM_SIZE = 320
ANIM_STEP = 2
ANIM_QUALITY = 35
ANIM_METHOD = 4
STILL_SIZE = 512
STILL_QUALITY = 80
ICON_SIZE = 384
ICON_QUALITY = 80


def resize_canvas(im: Image.Image, size: int) -> Image.Image:
    im = im.convert("RGBA")
    im.thumbnail((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - im.width) // 2
    y = (size - im.height) // 2
    canvas.paste(im, (x, y), im)
    return canvas


def encode_animation(src: Path, dest: Path) -> tuple[str, int, int]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        n = getattr(im, "n_frames", 1)
        frames = []
        dur = im.info.get("duration") or 90
        for i in range(0, n, ANIM_STEP):
            im.seek(i)
            frames.append(resize_canvas(im, ANIM_SIZE))
        if not frames:
            raise RuntimeError(f"no frames: {src}")
        duration = int(dur) * ANIM_STEP
        frames[0].save(
            dest,
            format="WEBP",
            save_all=True,
            append_images=frames[1:],
            duration=duration,
            loop=0,
            quality=ANIM_QUALITY,
            method=ANIM_METHOD,
        )
    return (str(dest.relative_to(OUT)), dest.stat().st_size, len(frames))


def encode_still(src: Path, dest: Path, size: int, quality: int) -> tuple[str, int]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        frame = resize_canvas(im, size)
        frame.save(dest, format="WEBP", quality=quality, method=4)
    return (str(dest.relative_to(OUT)), dest.stat().st_size)


def build_json() -> None:
    import numpy as np
    import pandas as pd
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    bundle = json.loads((ROOT / "preview.json").read_text())
    bundle_en = json.loads((ROOT / "preview.en.json").read_text())
    catalog = json.loads((ROOT / "exercise-list.json").read_text())

    exercises_out = []
    for raw in bundle["exercises"]:
        equipment = raw.get("equipment")
        is_bw = bool(raw.get("is_bodyweight"))
        equipment_key = "bodyweight" if equipment is None or is_bw else equipment

        def pattern_of(row: dict) -> str:
            if row.get("category") == "cardio" or row.get("body_part") == "full_body":
                return "conditioning"
            if row.get("category") == "stretching" or row.get("body_part") == "core":
                return "core"
            if row.get("body_part") in {"upper_legs", "lower_legs"}:
                return "legs"
            if row.get("body_part") == "chest":
                return "push"
            if row.get("body_part") == "shoulders":
                return "push" if row.get("force_type") != "pull" else "pull"
            if row.get("body_part") == "back" or row.get("force_type") == "pull":
                return "pull"
            if row.get("force_type") == "push":
                return "push"
            if row.get("body_part") == "upper_arms":
                return "pull" if "curl" in row["id"] or "row" in row["id"] else "push"
            return "core"

        variants = (raw.get("images") or {}).get("classic") or ["start", "peak"]
        item = {
            "id": raw["id"],
            "name": {
                "en": raw["name_en"],
                "de": raw["name_de"],
                "es": raw["name_es"],
                "fr": raw["name_fr"],
            },
            "description": {
                "en": raw["description_en"],
                "de": raw.get("description_de", ""),
                "es": raw.get("description_es", ""),
                "fr": raw.get("description_fr", ""),
            },
            "instructions": {
                "en": raw.get("instructions_en", []),
                "de": raw.get("instructions_de", []),
                "es": raw.get("instructions_es", []),
                "fr": raw.get("instructions_fr", []),
            },
            "tips": {
                "en": raw.get("tips_en", []),
                "de": raw.get("tips_de", []),
                "es": raw.get("tips_es", []),
                "fr": raw.get("tips_fr", []),
            },
            "category": raw["category"],
            "forceType": raw["force_type"],
            "mechanic": raw["mechanic"],
            "difficulty": raw["difficulty"],
            "bodyPart": raw["body_part"],
            "equipment": equipment_key,
            "equipmentRaw": equipment,
            "equipmentAlternatives": raw.get("equipment_alternatives") or [],
            "additionalEquipment": raw.get("additional_required_equipment") or [],
            "isBodyweight": is_bw,
            "isUnilateral": bool(raw.get("is_unilateral")),
            "goals": raw.get("goals") or [],
            "tags": raw.get("tags") or [],
            "primaryMuscles": raw.get("primary_muscles") or [],
            "secondaryMuscles": raw.get("secondary_muscles") or [],
            "relations": raw.get("relations") or [],
            "met": raw["met"],
            "animation": bool(raw.get("animation")),
            "animationType": raw.get("animation_type"),
            "classicVariants": variants,
            "pattern": pattern_of(raw),
            "synonyms": raw.get("synonyms") or [],
        }
        exercises_out.append(item)

    # TF-IDF neighbours
    def doc(e: dict) -> str:
        parts = [
            e["name"]["en"],
            e["description"]["en"],
            " ".join(e["instructions"]["en"]),
            " ".join(e["tips"]["en"]),
            " ".join(e["tags"]),
            " ".join(e["goals"]),
            " ".join(e["primaryMuscles"]),
            " ".join(e["secondaryMuscles"]),
            e["bodyPart"],
            e["category"],
            e["equipment"],
            e["forceType"],
            e["mechanic"],
        ]
        return " ".join(parts)

    vectorizer = TfidfVectorizer(stop_words="english", min_df=1, ngram_range=(1, 2))
    tfidf = vectorizer.fit_transform([doc(e) for e in exercises_out])
    sim = cosine_similarity(tfidf)
    similar: dict[str, list] = {}
    ids = [e["id"] for e in exercises_out]
    for i, eid in enumerate(ids):
        order = np.argsort(sim[i])[::-1]
        neighbours = []
        for j in order:
            if j == i:
                continue
            neighbours.append({"id": ids[j], "score": round(float(sim[i, j]), 3)})
            if len(neighbours) == 5:
                break
        similar[eid] = neighbours

    from collections import Counter

    preview_cat = Counter(e["category"] for e in exercises_out)
    catalog_cat = Counter(e["category"] for e in catalog["exercises"])
    muscle_ids = list(bundle["muscles"].keys())
    prim = Counter(m for e in exercises_out for m in e["primaryMuscles"])
    sec = Counter(m for e in exercises_out for m in e["secondaryMuscles"])
    muscle_coverage = []
    for mid, meta in bundle["muscles"].items():
        muscle_coverage.append({
            "id": mid,
            "name": meta["name_en"],
            "region": meta.get("region"),
            "asPrimary": int(prim.get(mid, 0)),
            "asSecondary": int(sec.get(mid, 0)),
            "image": meta.get("image"),
        })
    muscle_coverage.sort(key=lambda r: (-r["asPrimary"], -(r["asPrimary"] + r["asSecondary"]), r["name"]))

    insights = {
        "previewCount": len(exercises_out),
        "catalogCount": catalog["count"],
        "share": round(len(exercises_out) / catalog["count"], 4),
        "bodyweight": sum(1 for e in exercises_out if e["isBodyweight"]),
        "unilateral": sum(1 for e in exercises_out if e["isUnilateral"]),
        "animations": sum(1 for e in exercises_out if e["animation"]),
        "met": {
            "min": min(e["met"] for e in exercises_out),
            "max": max(e["met"] for e in exercises_out),
            "mean": round(sum(e["met"] for e in exercises_out) / len(exercises_out), 2),
        },
        "byCategory": dict(preview_cat),
        "byBodyPart": dict(Counter(e["bodyPart"] for e in exercises_out)),
        "byDifficulty": dict(Counter(e["difficulty"] for e in exercises_out)),
        "byForce": dict(Counter(e["forceType"] for e in exercises_out)),
        "byMechanic": dict(Counter(e["mechanic"] for e in exercises_out)),
        "byEquipment": dict(Counter(e["equipment"] for e in exercises_out)),
        "byGoal": dict(Counter(g for e in exercises_out for g in e["goals"])),
        "byTag": dict(Counter(t for e in exercises_out for t in e["tags"])),
        "catalogByCategory": dict(catalog_cat),
        "muscleCoverage": muscle_coverage,
        "relations": {
            "total": sum(len(e["relations"]) for e in exercises_out),
            "inside": sum(1 for e in exercises_out for r in e["relations"] if r.get("to") in set(ids)),
        },
        "qualityNotes": [
            "supraspinatus reuses lateral-deltoid.webp artwork",
            "cat-cow and running ship a single main still instead of start/peak",
        ],
    }

    app = {
        "meta": {
            "schemaVersion": bundle.get("schema_version"),
            "generatedAt": bundle.get("generated_at"),
            "source": bundle.get("source"),
            "locales": bundle.get("locales"),
            "previewCount": len(exercises_out),
            "catalogCount": catalog["count"],
            "license": "CC BY-NC 4.0",
            "credit": "Exercise data & images: RepDB (https://repdb.co)",
            "repdbUrl": "https://repdb.co",
            "datasetUrl": "https://www.kaggle.com/datasets/sergeiargutin/exercise-animations",
            "kaggleNotebook": "https://www.kaggle.com/code/sittminthar/formcoach-exercise-eda-smart-workout-planner",
            "kaggleDataset": "sergeiargutin/exercise-animations",
        },
        "enumLabels": bundle_en.get("enum_labels", {}),
        "muscles": bundle["muscles"],
        "equipment": bundle["equipment"],
        "exercises": exercises_out,
        "similar": similar,
        "insights": insights,
    }
    DATA.mkdir(parents=True, exist_ok=True)
    path = DATA / "app-data.json"
    path.write_text(json.dumps(app, ensure_ascii=False, separators=(",", ":")))
    print(f"wrote {path} ({path.stat().st_size/1024:.1f} KB)")


def main() -> int:
    build_json()
    jobs_anim: list[tuple[Path, Path]] = []
    jobs_still: list[tuple[Path, Path, int, int]] = []

    bundle = json.loads((ROOT / "preview.json").read_text())
    for e in bundle["exercises"]:
        eid = e["id"]
        jobs_anim.append((ROOT / "images" / "animations" / f"{eid}.webp", ASSET / "anim" / "male" / f"{eid}.webp"))
        jobs_anim.append((ROOT / "female" / "images" / "animations" / f"{eid}.webp", ASSET / "anim" / "female" / f"{eid}.webp"))
        variants = (e.get("images") or {}).get("classic") or ["start", "peak"]
        for v in variants:
            jobs_still.append((ROOT / "images" / "classic" / f"{eid}-{v}.webp", ASSET / "still" / "male" / f"{eid}-{v}.webp", STILL_SIZE, STILL_QUALITY))
            jobs_still.append((ROOT / "female" / "images" / "classic" / f"{eid}-{v}.webp", ASSET / "still" / "female" / f"{eid}-{v}.webp", STILL_SIZE, STILL_QUALITY))

    for mid, meta in bundle["muscles"].items():
        src = ROOT / "images" / "muscles" / meta["image"]
        if src.is_file():
            jobs_still.append((src, ASSET / "muscles" / meta["image"], ICON_SIZE, ICON_QUALITY))
    for eid, meta in bundle["equipment"].items():
        src = ROOT / "images" / "equipment" / meta["image"]
        if src.is_file():
            jobs_still.append((src, ASSET / "equipment" / meta["image"], ICON_SIZE, ICON_QUALITY))

    # stills first (fast), then animations
    still_ok = 0
    with ProcessPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(encode_still, s, d, sz, q): (s, d) for s, d, sz, q in jobs_still}
        for fut in as_completed(futs):
            s, d = futs[fut]
            try:
                rel, size = fut.result()
                still_ok += 1
            except Exception as err:
                print(f"STILL FAIL {s}: {err}", file=sys.stderr)
                return 1
    print(f"stills encoded: {still_ok}")

    anim_ok = 0
    anim_bytes = 0
    with ProcessPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(encode_animation, s, d): (s, d) for s, d in jobs_anim}
        for i, fut in enumerate(as_completed(futs), start=1):
            s, d = futs[fut]
            try:
                rel, size, frames = fut.result()
                anim_ok += 1
                anim_bytes += size
                print(f"  [{i}/{len(jobs_anim)}] {rel}  {size/1024:.0f} KB  {frames}f")
            except Exception as err:
                print(f"ANIM FAIL {s}: {err}", file=sys.stderr)
                return 1
    print(f"animations encoded: {anim_ok}, total {anim_bytes/1e6:.1f} MB")
    # summary
    def du(p: Path) -> int:
        return sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) if p.exists() else 0
    print("asset totals:")
    for label, p in [
        ("anim", ASSET / "anim"),
        ("still", ASSET / "still"),
        ("muscles", ASSET / "muscles"),
        ("equipment", ASSET / "equipment"),
        ("data", DATA),
        ("assets+data", OUT),
    ]:
        print(f"  {label:12s} {du(p)/1e6:.2f} MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
