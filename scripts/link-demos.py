#!/usr/bin/env python3
"""Give exercises without their own demonstration the closest demonstrated one.

For each fully detailed row that has no studio render and no video, pick the
most similar row that does, and store it as `demo` ({id, name, reason, media}).
The app shows it with a clear "Similar: <name>" label, never as the exact move.

Matching, strictest first:
  1. name variant  - same core movement name once modifiers ("3/4", "decline",
                     "weighted", equipment words...) are removed;
  2. close match   - shares the primary muscles, movement pattern and either the
                     equipment or most name words.
Rows with no good match keep the muscle map.

Usage: python3 scripts/link-demos.py   (after vendor-media.py / vendor-videos.py)
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data/app-data.json"

MODIFIERS = {
    "3", "4", "34", "half", "quarter", "partial", "full", "single", "one", "two", "arm", "arms", "leg", "legs",
    "alternate", "alternating", "incline", "decline", "flat", "seated", "standing", "lying", "kneeling",
    "weighted", "assisted", "band", "banded", "resistance", "cable", "machine", "smith", "dumbbell", "dumbbells",
    "barbell", "kettlebell", "ez", "bar", "plate", "medicine", "ball", "stability", "exercise", "bosu", "wide",
    "narrow", "close", "grip", "reverse", "neutral", "underhand", "overhand", "with", "on", "the", "a", "to",
    "and", "of", "in", "from", "variation", "version", "slow", "pause", "paused", "tempo", "custom",
}

# Same movement, different everyday name. Applied to the core name (after modifiers are removed).
SYNONYMS = {
    "hip bridge": "glute bridge", "bridge": "glute bridge", "hip thrust": "glute bridge",
    "front plank": "plank", "forearm plank": "plank", "elbow plank": "plank",
    "hyperextension": "back extension", "cross over": "crossover", "crossover fly": "crossover",
    "abdominal crunch": "crunch", "ab crunch": "crunch", "sit up": "sit up",
    "bicep curl": "biceps curl", "tricep extension": "triceps extension", "tricep pushdown": "triceps pushdown",
    "pulldown": "lat pulldown", "pull down": "lat pulldown", "lat pull down": "lat pulldown",
    "chin up": "chin up", "pull up": "pull up", "dip": "dip", "wall ball": "wall ball",
    "jumping jack": "jumping jack", "burpee": "burpee", "superman": "superman",
    "jalon al pecho": "lat pulldown", "remo": "row", "sentadilla": "squat", "zancada": "lunge",
    "kniebeuge": "squat", "liegesttz": "push up", "klimmzug": "pull up",
}

# Words that describe a variant without changing the movement.
BENIGN = {
    "abdominal", "ab", "basic", "standard", "regular", "classic", "bodyweight", "body", "weight", "free", "simple",
    "traditional", "conventional", "normal", "straight", "hd", "ol", "nb", "db", "bb", "kb", "trx", "rope", "floor",
    "ground", "mat", "gym", "home", "strict", "controlled", "static", "dynamic", "hold", "isometric", "power", "light",
    "heavy", "high", "low", "bench", "box", "pec", "chest", "glute", "hip", "lat", "triceps", "tricep", "biceps", "bicep",
}

STEM = {"situp": "sit up", "sit-up": "sit up", "pushup": "push up", "push-up": "push up", "pullup": "pull up",
        "pull-up": "pull up", "chinup": "chin up", "chin-up": "chin up", "flye": "fly", "flyes": "fly", "flies": "fly"}


def words(name: str) -> list[str]:
    s = unicodedata.normalize("NFKD", name.lower().replace("’", "'")).encode("ascii", "ignore").decode()
    for k, v in STEM.items():
        s = s.replace(k, v)
    out = []
    for w in re.findall(r"[a-z]+", s):
        if len(w) > 4 and w.endswith(("ches", "shes", "xes", "sses")):
            w = w[:-2]  # crunches -> crunch, presses -> press
        elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]  # curls -> curl, raises -> raise
        out.append(w)
    return out


def core(name: str) -> str:
    c = " ".join(w for w in words(name) if w not in MODIFIERS)
    return SYNONYMS.get(c, c)


def same_region(a: dict, b: dict) -> bool:
    """Same body part and movement pattern, or shared primary muscles where body part is missing."""
    if a.get("bodyPart") and b.get("bodyPart"):
        return a["bodyPart"] == b["bodyPart"] and (not (a.get("pattern") and b.get("pattern")) or a["pattern"] == b["pattern"])
    pa, pb = set(a.get("primaryMuscles") or []), set(b.get("primaryMuscles") or [])
    return bool(pa & pb)


def has_demo(e: dict) -> bool:
    m = e.get("media") or {}
    return m.get("source") == "open_illustrations" or (m.get("kind") == "video" and bool(m.get("videoUrl")))


def main() -> None:
    data = json.loads(DATA.read_text())
    rows = data["exercises"]
    demos = [e for e in rows if has_demo(e)]
    by_core: dict[str, list[dict]] = {}
    for e in demos:
        by_core.setdefault(core(e["name"]["en"]), []).append(e)

    def pick(cands: list[dict], target: dict) -> dict:
        # Prefer the closest wording (fewest unshared words), then studio renders, same equipment, shorter names.
        tw = set(words(target["name"]["en"]))
        return sorted(
            cands,
            key=lambda c: (
                len(set(words(c["name"]["en"])) ^ tw),
                0 if (c.get("media") or {}).get("source") == "open_illustrations" else 1,
                0 if c.get("equipment") == target.get("equipment") else 1,
                len(c["name"]["en"]),
            ),
        )[0]

    linked = {"name": 0, "close": 0}
    for e in rows:
        e.pop("demo", None)
        if has_demo(e):
            continue
        detailed = e.get("coverage") == "full"
        prim = set(e.get("primaryMuscles") or [])
        c = core(e["name"]["en"])
        match, reason = None, ""
        if c and c in by_core:
            # Same core name is not enough when modifiers carried meaning ("Leg Curl" vs "Reverse Cable Curl"):
            # where both rows have the data, they must share primary muscles and body part. A distinctive
            # multi-word core ("mountain climber") is trusted even when community muscle tags disagree.
            ok = by_core[c] if len(c.split()) >= 2 else [
                d for d in by_core[c]
                if (not (prim and d.get("primaryMuscles")) or prim & set(d["primaryMuscles"]) or same_region(e, d))
                and (not (e.get("bodyPart") and d.get("bodyPart")) or e["bodyPart"] == d["bodyPart"])
            ]
            if ok:
                match, reason = pick(ok, e), "name"
        # Name containment: the demo's whole core name appears in this one ("Abdominal Crunch" -> "Crunch").
        # Only when the extra words are plain descriptors, so "Squat Thrust" never becomes "Squat".
        if not match and c:
            cw = set(c.split())
            ok = [
                d for k, ds in by_core.items() if k and set(k.split()) < cw and cw - set(k.split()) <= BENIGN for d in ds
                if same_region(e, d)
            ]
            if ok:
                best_len = max(len(core(d["name"]["en"]).split()) for d in ok)
                match, reason = pick([d for d in ok if len(core(d["name"]["en"]).split()) == best_len], e), "name"
        # Close matches need muscle data and must share most of the name, not just muscles.
        if not match and prim and detailed:
            ew = set(words(e["name"]["en"])) - MODIFIERS
            best, best_score = None, 0.0
            for d in demos:
                dp = set(d.get("primaryMuscles") or [])
                if not dp or not (prim & dp) or d.get("pattern") != e.get("pattern"):
                    continue
                muscle = len(prim & dp) / len(prim | dp)
                dw = set(words(d["name"]["en"])) - MODIFIERS
                name = len(ew & dw) / len(ew | dw) if ew and dw else 0.0
                equip = 1.0 if d.get("equipment") and d.get("equipment") == e.get("equipment") else 0.0
                score = 0.5 * muscle + 0.35 * name + 0.15 * equip
                if name >= 0.6 and muscle >= 0.5 and score > best_score:
                    best, best_score = d, score
            if best and best_score >= 0.6:
                match, reason = best, "close"
        if match:
            e["demo"] = {"id": match["id"], "name": match["name"]["en"], "reason": reason, "media": match["media"]}
            linked[reason] += 1

    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    left = sum(1 for e in rows if e.get("coverage") == "full" and not has_demo(e) and "demo" not in e)
    print(f"similar demos: {linked['name']} by name variant, {linked['close']} close matches; {left} detailed rows keep the muscle map")


if __name__ == "__main__":
    main()
