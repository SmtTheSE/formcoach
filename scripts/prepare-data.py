#!/usr/bin/env python3
"""Build FormCoach app data and web assets from the local RepDB download.

Does not invent fields. Ships every catalog row (708) and every fully
described preview exercise (30). Animations are encoded to 960px H.264
from the official animated WebP when the total stays under budget;
otherwise the official 512px MP4 exports are used.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace/kaggle-exercise-animations")
OUT = Path("/workspace/formcoach-web/public")
ASSET = OUT / "assets"
DATA = OUT / "data"

# Repo budget for media (keep git under ~100 MB, no LFS).
VIDEO_BUDGET = 70 * 1024 * 1024
THUMB_SIZES = (128, 256)

def file_count(path: Path, pattern: str) -> int:
    return len(list(path.glob(pattern))) if path.exists() else 0

def du(path: Path) -> int:
    if not path.exists():
        return 0
    if path.is_file():
        return path.stat().st_size
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file())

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

def resize_square(im: Image.Image, size: int) -> Image.Image:
    im = im.convert("RGBA")
    im.thumbnail((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - im.width) // 2
    y = (size - im.height) // 2
    canvas.paste(im, (x, y), im)
    return canvas

def write_thumb(src: Path, dest: Path, size: int) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        frame = resize_square(im, size)
        frame.save(dest, format="WEBP", quality=90, method=4)

def encode_960_mp4(src_webp: Path, dest_mp4: Path) -> tuple[str, int, int]:
    """Decode official 960px animated WebP with Pillow, encode H.264 CRF 18."""
    dest_mp4.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="fc960-") as raw:
        td = Path(raw)
        with Image.open(src_webp) as im:
            n = getattr(im, "n_frames", 1)
            dur = im.info.get("duration") or 50
            for i in range(n):
                im.seek(i)
                im.convert("RGB").save(td / f"f{i:04d}.png")
        fps = 1000 / dur if dur else 20
        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-framerate", str(fps),
            "-i", str(td / "f%04d.png"),
            "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-crf", "18", "-preset", "veryfast",
            "-movflags", "+faststart",
            str(dest_mp4),
        ]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0 or not dest_mp4.is_file():
            raise RuntimeError(f"ffmpeg failed for {src_webp}: {r.stderr[-800:]}")
        return (str(dest_mp4), dest_mp4.stat().st_size, n)

def build_json() -> dict:
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    bundle = json.loads((ROOT / "preview.json").read_text())
    bundle_en = json.loads((ROOT / "preview.en.json").read_text())
    catalog = json.loads((ROOT / "exercise-list.json").read_text())

    preview_by_id = {e["id"]: e for e in bundle["exercises"]}
    catalog_ids = [e["slug"] for e in catalog["exercises"]]

    exercises_out: list[dict] = []
    for row in catalog["exercises"]:
        eid = row["slug"]
        raw = preview_by_id.get(eid)
        if raw is None:
            exercises_out.append({
                "id": eid,
                "name": {
                    "en": row["name_en"],
                    "de": row["name_de"],
                    "es": row["name_es"],
                    "fr": row["name_fr"],
                },
                "category": row["category"],
                "coverage": "manifest",
                "animation": False,
            })
            continue

        equipment = raw.get("equipment")
        is_bw = bool(raw.get("is_bodyweight"))
        equipment_key = "bodyweight" if equipment is None or is_bw else equipment
        variants = (raw.get("images") or {}).get("classic") or ["start", "peak"]
        exercises_out.append({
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
            "coverage": "full",
        })

    full = [e for e in exercises_out if e["coverage"] == "full"]

    def doc(e: dict) -> str:
        return " ".join([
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
        ])

    vectorizer = TfidfVectorizer(stop_words="english", min_df=1, ngram_range=(1, 2))
    tfidf = vectorizer.fit_transform([doc(e) for e in full])
    sim = cosine_similarity(tfidf)
    similar: dict[str, list] = {}
    ids = [e["id"] for e in full]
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

    preview_cat = Counter(e["category"] for e in full)
    catalog_cat = Counter(e["category"] for e in catalog["exercises"])
    prim = Counter(m for e in full for m in e["primaryMuscles"])
    sec = Counter(m for e in full for m in e["secondaryMuscles"])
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

    locale_counts = {}
    for loc, path in [
        ("bundled", ROOT / "preview.json"),
        ("en", ROOT / "preview.en.json"),
        ("de", ROOT / "preview.de.json"),
        ("es", ROOT / "preview.es.json"),
        ("fr", ROOT / "preview.fr.json"),
    ]:
        payload = json.loads(path.read_text())
        locale_counts[loc] = len(payload.get("exercises", []))

    relation_targets = bundle.get("relation_targets") or {}
    rt_in_catalog = sum(1 for k in relation_targets if k in set(catalog_ids))
    rt_in_preview = sum(1 for k in relation_targets if k in set(ids))

    # Source inventory — every file class in the download.
    source_files = [
        {
            "path": "exercise-list.json",
            "kind": "catalog_manifest",
            "fields": ["slug", "name_en", "name_de", "name_es", "name_fr", "category"],
            "rows": len(catalog["exercises"]),
            "countField": catalog.get("count"),
            "inApp": len(exercises_out),
            "match": len(catalog["exercises"]) == len(exercises_out) == catalog.get("count"),
        },
        {
            "path": "preview.json",
            "kind": "full_preview_bundle",
            "rows": locale_counts["bundled"],
            "muscles": len(bundle["muscles"]),
            "equipment": len(bundle["equipment"]),
            "relationTargets": len(relation_targets),
            "inApp": len(full),
            "match": locale_counts["bundled"] == len(full) == 30,
        },
        {
            "path": "preview.en.json",
            "kind": "locale_preview",
            "rows": locale_counts["en"],
            "inApp": len(full),
            "match": locale_counts["en"] == len(full),
            "note": "English copy is already merged into preview.json; not loaded as extra rows.",
        },
        {
            "path": "preview.de.json",
            "kind": "locale_preview",
            "rows": locale_counts["de"],
            "inApp": len(full),
            "match": locale_counts["de"] == len(full),
            "note": "German copy is already merged into preview.json.",
        },
        {
            "path": "preview.es.json",
            "kind": "locale_preview",
            "rows": locale_counts["es"],
            "inApp": len(full),
            "match": locale_counts["es"] == len(full),
            "note": "Spanish copy is already merged into preview.json.",
        },
        {
            "path": "preview.fr.json",
            "kind": "locale_preview",
            "rows": locale_counts["fr"],
            "inApp": len(full),
            "match": locale_counts["fr"] == len(full),
            "note": "French copy is already merged into preview.json.",
        },
        {
            "path": "images/animations/*.webp",
            "kind": "official_animation_webp",
            "files": file_count(ROOT / "images/animations", "*.webp"),
            "resolution": "960x960",
            "bytes": du(ROOT / "images/animations"),
            "shippedAs": "transcoded H.264 MP4 when under budget, else not copied (215 MB source)",
        },
        {
            "path": "female/images/animations/*.webp",
            "kind": "official_animation_webp",
            "files": file_count(ROOT / "female/images/animations", "*.webp"),
            "resolution": "960x960",
            "bytes": du(ROOT / "female/images/animations"),
            "shippedAs": "transcoded H.264 MP4 when under budget",
        },
        {
            "path": "exports/*.mp4",
            "kind": "official_animation_mp4",
            "files": file_count(ROOT / "exports", "*.mp4"),
            "resolution": "512x512",
            "bytes": du(ROOT / "exports") - du(ROOT / "exports/female") - sum(p.stat().st_size for p in (ROOT / "exports").glob("*.gif")),
            "shippedAs": "fallback / grid source if 960px encode exceeds budget",
        },
        {
            "path": "exports/female/*.mp4",
            "kind": "official_animation_mp4",
            "files": file_count(ROOT / "exports/female", "*.mp4"),
            "resolution": "512x512",
        },
        {
            "path": "exports/*.gif + exports/female/*.gif",
            "kind": "official_animation_gif",
            "files": file_count(ROOT / "exports", "*.gif") + file_count(ROOT / "exports/female", "*.gif"),
            "resolution": "512x512",
            "bytes": sum(p.stat().st_size for p in ROOT.rglob("*.gif")),
            "shipped": False,
            "note": "Same 512px resolution as the official MP4s at ~171 MB. Not shipped.",
        },
        {
            "path": "images/classic/*.webp",
            "kind": "classic_stills",
            "files": file_count(ROOT / "images/classic", "*.webp"),
            "resolution": "1024x1024",
            "bytes": du(ROOT / "images/classic"),
            "shipped": True,
            "note": "Copied at native resolution. cat-cow and running ship a single 'main' still.",
        },
        {
            "path": "female/images/classic/*.webp",
            "kind": "classic_stills",
            "files": file_count(ROOT / "female/images/classic", "*.webp"),
            "resolution": "1024x1024",
            "bytes": du(ROOT / "female/images/classic"),
            "shipped": True,
        },
        {
            "path": "images/muscles/*.webp",
            "kind": "muscle_lookup_art",
            "files": file_count(ROOT / "images/muscles", "*.webp"),
            "lookups": len(bundle["muscles"]),
            "shipped": True,
            "note": "27 muscle lookups; 26 unique files. supraspinatus reuses lateral-deltoid.webp.",
        },
        {
            "path": "images/equipment/*.webp",
            "kind": "equipment_lookup_art",
            "files": file_count(ROOT / "images/equipment", "*.webp"),
            "lookups": len(bundle["equipment"]),
            "shipped": True,
        },
        {
            "path": "images/muscle_heatmap/",
            "kind": "heatmap_demo",
            "files": sum(1 for p in (ROOT / "images/muscle_heatmap").rglob("*") if p.is_file()),
            "bytes": du(ROOT / "images/muscle_heatmap"),
            "shipped": False,
            "note": "Demo overlays + 2.9 MB base image. Not exercise rows. Documented, not packaged.",
        },
        {
            "path": "screenshots-preview/",
            "kind": "notebook_screenshots",
            "files": file_count(ROOT / "screenshots-preview", "*.png"),
            "shipped": False,
            "note": "Kaggle notebook captures included in the download, not exercise data.",
        },
        {
            "path": "index.html",
            "kind": "dataset_preview_page",
            "files": 1,
            "shipped": False,
            "note": "Upstream HTML preview. Replaced by this app.",
        },
    ]

    checks = [
        {
            "name": "exercise-list.json count field equals row count",
            "expected": catalog.get("count"),
            "actual": len(catalog["exercises"]),
            "ok": catalog.get("count") == len(catalog["exercises"]) == 708,
        },
        {
            "name": "app loads every catalog row",
            "expected": 708,
            "actual": len(exercises_out),
            "ok": len(exercises_out) == 708,
        },
        {
            "name": "all 30 preview ids appear in the catalog",
            "expected": 30,
            "actual": len(set(preview_by_id) & set(catalog_ids)),
            "ok": set(preview_by_id).issubset(set(catalog_ids)),
        },
        {
            "name": "full-detail rows in the app",
            "expected": 30,
            "actual": len(full),
            "ok": len(full) == 30,
        },
        {
            "name": "manifest-only rows in the app",
            "expected": 678,
            "actual": sum(1 for e in exercises_out if e["coverage"] == "manifest"),
            "ok": sum(1 for e in exercises_out if e["coverage"] == "manifest") == 678,
        },
        {
            "name": "muscle lookups",
            "expected": 27,
            "actual": len(bundle["muscles"]),
            "ok": len(bundle["muscles"]) == 27,
        },
        {
            "name": "equipment lookups",
            "expected": 20,
            "actual": len(bundle["equipment"]),
            "ok": len(bundle["equipment"]) == 20,
        },
        {
            "name": "relation targets all resolve in the catalog",
            "expected": len(relation_targets),
            "actual": rt_in_catalog,
            "ok": rt_in_catalog == len(relation_targets) and rt_in_preview == 0,
        },
        {
            "name": "locale preview files each have 30 exercises",
            "expected": 30,
            "actual": locale_counts,
            "ok": all(v == 30 for v in locale_counts.values()),
        },
    ]

    insights = {
        "previewCount": len(full),
        "catalogCount": len(exercises_out),
        "manifestOnlyCount": sum(1 for e in exercises_out if e["coverage"] == "manifest"),
        "share": round(len(full) / len(exercises_out), 4),
        "bodyweight": sum(1 for e in full if e["isBodyweight"]),
        "unilateral": sum(1 for e in full if e["isUnilateral"]),
        "animations": sum(1 for e in full if e["animation"]),
        "met": {
            "min": min(e["met"] for e in full),
            "max": max(e["met"] for e in full),
            "mean": round(sum(e["met"] for e in full) / len(full), 2),
        },
        "byCategory": dict(Counter(e["category"] for e in full)),
        "byBodyPart": dict(Counter(e["bodyPart"] for e in full)),
        "byDifficulty": dict(Counter(e["difficulty"] for e in full)),
        "byForce": dict(Counter(e["forceType"] for e in full)),
        "byMechanic": dict(Counter(e["mechanic"] for e in full)),
        "byEquipment": dict(Counter(e["equipment"] for e in full)),
        "byGoal": dict(Counter(g for e in full for g in e["goals"])),
        "byTag": dict(Counter(t for e in full for t in e["tags"])),
        "catalogByCategory": dict(catalog_cat),
        "previewByCategory": dict(preview_cat),
        "muscleCoverage": muscle_coverage,
        "relations": {
            "total": sum(len(e["relations"]) for e in full),
            "inside": sum(1 for e in full for r in e["relations"] if r.get("to") in set(ids)),
            "targets": len(relation_targets),
            "targetsInCatalog": rt_in_catalog,
        },
        "qualityNotes": [
            "supraspinatus reuses lateral-deltoid.webp artwork",
            "cat-cow and running ship a single main still instead of start/peak",
            "manifest-only rows have slug, multilingual name, and category only — no invented muscles, equipment, or level",
        ],
    }

    inventory = {
        "sourceRoot": "kaggle dataset sergeiargutin/exercise-animations",
        "sourceFiles": source_files,
        "checks": checks,
        "allChecksPassed": all(c["ok"] for c in checks),
        "app": {
            "exercises": len(exercises_out),
            "fullDetail": len(full),
            "manifestOnly": sum(1 for e in exercises_out if e["coverage"] == "manifest"),
            "muscles": len(bundle["muscles"]),
            "equipment": len(bundle["equipment"]),
            "relationTargets": len(relation_targets),
        },
    }

    app = {
        "meta": {
            "schemaVersion": bundle.get("schema_version"),
            "generatedAt": bundle.get("generated_at"),
            "source": bundle.get("source"),
            "locales": bundle.get("locales"),
            "previewCount": len(full),
            "catalogCount": len(exercises_out),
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
        "relationTargets": relation_targets,
        "exercises": exercises_out,
        "similar": similar,
        "insights": insights,
        "inventory": inventory,
    }
    DATA.mkdir(parents=True, exist_ok=True)
    path = DATA / "app-data.json"
    path.write_text(json.dumps(app, ensure_ascii=False, separators=(",", ":")))
    print(f"wrote {path} ({path.stat().st_size/1024:.1f} KB)  exercises={len(exercises_out)} full={len(full)}")
    failed = [c for c in checks if not c["ok"]]
    if failed:
        print("CHECK FAILURES:", failed, file=sys.stderr)
        raise SystemExit(2)
    return bundle

def copy_stills_and_lookups(bundle: dict) -> None:
    still_jobs: list[tuple[Path, Path]] = []
    for e in bundle["exercises"]:
        eid = e["id"]
        variants = (e.get("images") or {}).get("classic") or ["start", "peak"]
        for v in variants:
            still_jobs.append((ROOT / "images" / "classic" / f"{eid}-{v}.webp", ASSET / "still" / "male" / f"{eid}-{v}.webp"))
            still_jobs.append((ROOT / "female" / "images" / "classic" / f"{eid}-{v}.webp", ASSET / "still" / "female" / f"{eid}-{v}.webp"))
    missing = [str(s) for s, _ in still_jobs if not s.is_file()]
    if missing:
        raise SystemExit(f"missing stills: {missing}")
    # Copy native 1024 stills verbatim (no downscale).
    for src, dest in still_jobs:
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
    print(f"stills copied at native resolution: {len(still_jobs)}")

    # 2x thumbs for table (44px) and compact cells.
    thumb_n = 0
    for src, dest in still_jobs:
        rel = dest.relative_to(ASSET / "still")
        for size in THUMB_SIZES:
            thumb_dest = ASSET / "thumb" / str(size) / rel
            write_thumb(src, thumb_dest, size)
            thumb_n += 1
    print(f"thumbs written: {thumb_n}")

    # Muscle + equipment art at native size.
    n = 0
    for mid, meta in bundle["muscles"].items():
        src = ROOT / "images" / "muscles" / meta["image"]
        if src.is_file():
            dest = ASSET / "muscles" / meta["image"]
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
            n += 1
    for eid, meta in bundle["equipment"].items():
        src = ROOT / "images" / "equipment" / meta["image"]
        if src.is_file():
            dest = ASSET / "equipment" / meta["image"]
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
            n += 1
    print(f"lookup images copied: {n}")

def install_videos(bundle: dict) -> str:
    """Return '960' or '512' depending on which set is shipped."""
    jobs: list[tuple[Path, Path]] = []
    official: list[tuple[Path, Path]] = []
    for e in bundle["exercises"]:
        eid = e["id"]
        jobs.append((ROOT / "images" / "animations" / f"{eid}.webp", ASSET / "video" / "male" / f"{eid}.mp4"))
        jobs.append((ROOT / "female" / "images" / "animations" / f"{eid}.webp", ASSET / "video" / "female" / f"{eid}.mp4"))
        official.append((ROOT / "exports" / f"{eid}.mp4", ASSET / "video" / "male" / f"{eid}.mp4"))
        official.append((ROOT / "exports" / "female" / f"{eid}.mp4", ASSET / "video" / "female" / f"{eid}.mp4"))

    tmp = Path(tempfile.mkdtemp(prefix="fc-video-960-"))
    mapped: list[tuple[Path, Path]] = []
    for src, final in jobs:
        mapped.append((src, tmp / final.relative_to(ASSET / "video")))

    ok = 0
    total = 0
    with ProcessPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(encode_960_mp4, s, d): (s, d) for s, d in mapped}
        for i, fut in enumerate(as_completed(futs), start=1):
            s, d = futs[fut]
            try:
                _, size, frames = fut.result()
                ok += 1
                total += size
                print(f"  [{i}/{len(mapped)}] {d.name}  {size/1024:.0f} KB  {frames}f")
            except Exception as err:
                print(f"960 ENCODE FAIL {s}: {err}", file=sys.stderr)
                total = VIDEO_BUDGET + 1
                break

    print(f"960px encodes: {ok}/{len(mapped)}  {total/1e6:.2f} MB")
    if ok == len(mapped) and total <= VIDEO_BUDGET:
        for _, tmp_path in mapped:
            dest = ASSET / "video" / tmp_path.relative_to(tmp)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(tmp_path, dest)
        shutil.rmtree(tmp, ignore_errors=True)
        print("shipping 960px H.264 (from official animated WebP)")
        return "960"
    shutil.rmtree(tmp, ignore_errors=True)
    print("960px set exceeds budget or failed; shipping official 512px MP4s (no re-encode)")
    for src, dest in official:
        if not src.is_file():
            raise SystemExit(f"missing official mp4: {src}")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
    return "512"

def main() -> int:
    # Replace previous downscaled animations (old 320px webp).
    old_anim = ASSET / "anim"
    if old_anim.exists():
        shutil.rmtree(old_anim)
        print("removed downscaled public/assets/anim")

    bundle = build_json()
    copy_stills_and_lookups(bundle)
    variant = install_videos(bundle)

    # Record which video variant shipped.
    inv_path = DATA / "app-data.json"
    app = json.loads(inv_path.read_text())
    app["meta"]["videoResolution"] = 960 if variant == "960" else 512
    app["meta"]["videoSource"] = (
        "Official 960px animated WebP transcoded to H.264 CRF 18"
        if variant == "960"
        else "Official 512px H.264 MP4 exports (copied, not re-encoded)"
    )
    app["inventory"]["video"] = {
        "resolution": app["meta"]["videoResolution"],
        "files": file_count(ASSET / "video" / "male", "*.mp4") + file_count(ASSET / "video" / "female", "*.mp4"),
        "bytes": du(ASSET / "video"),
        "source": app["meta"]["videoSource"],
    }
    inv_path.write_text(json.dumps(app, ensure_ascii=False, separators=(",", ":")))

    print("asset totals:")
    for label, p in [
        ("video", ASSET / "video"),
        ("still", ASSET / "still"),
        ("thumb", ASSET / "thumb"),
        ("muscles", ASSET / "muscles"),
        ("equipment", ASSET / "equipment"),
        ("data", DATA),
        ("fonts", OUT / "fonts"),
        ("public", OUT),
    ]:
        print(f"  {label:12s} {du(p)/1e6:.2f} MB")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
