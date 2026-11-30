#!/usr/bin/env python3
"""Give exercises without their own demonstration the closest demonstrated one.

For each fully detailed row that has no studio render and no video, pick the
most similar row that does, and store it as `demo` ({id, name, reason, media}).
The app shows it with a clear "Similar: <name>" label, never as the exact move.
Only the id is stored; the app fills in the demo's media when the catalog loads.

Matching, strictest first:
  1. name variant  - same core movement name once modifiers ("3/4", "decline",
                     "weighted", equipment words...) are removed;
  2. close match   - shares the primary muscles, movement pattern and either the
                     equipment or most name words.
  3. same muscles  - no demo of the movement exists: a real demo that trains the
                     same primary muscles, body part and movement pattern.
Rows with no muscle or body-part data keep the muscle map.

Usage: python3 scripts/link-demos.py   (after vendor-media.py / vendor-videos.py)
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data/app-data.json"
OVERRIDES = ROOT / "scripts/demo-overrides.json"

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

# Movement families: a same-muscles demo must share the family when the name has one.
FAMILY_WORDS = {
    "pull": {"pulldown", "pull", "chin", "pullup", "row", "rowing", "lever", "jalon", "remo", "pullback", "traction"},
    "pullover": {"pullover"},
    "kickback": {"kickback", "patada", "patadas", "trasera", "traseras"},
    "abduct": {"abductor", "abduction", "adductor", "adduction"},
    "curl": {"curl"},
    "olympic": {"clean", "snatch", "jerk"},
    "backext": {"hyperextension", "superman"},
    "reardelt": {"rear", "reverse"},
    "neck": {"neck", "head"},
    "press": {"press", "push", "pushup", "dip", "bench", "ohp", "lento", "avanti"},
    "raise": {"raise", "rise", "fly", "flye", "crossover", "crosses", "crossess", "butterfly"},
    "squat": {"squat", "lunge", "step", "split", "pistol"},
    "hinge": {"deadlift", "rdl", "swing", "hyperextension", "good", "thrust", "bridge"},
    "core": {"crunch", "plank", "situp", "sit", "twist", "rotation", "rollout", "hollow", "tuck"},
    "stretch": {"stretch", "mobility", "roll", "foam", "yoga", "pose", "release", "reach", "pancake", "sphinx"},
    "cardio": {"run", "running", "jog", "cycling", "bike", "treadmill", "elliptical", "rower", "skip", "rope", "sprint", "walk"},
    "jump": {"jump", "hop", "bound", "plyo", "burpee", "jack"},
    "superman": {"superman"},
    "carry": {"carry", "walk", "farmer"},
    "shrug": {"shrug"},
    "calf": {"calf", "heel"},
    "wrist": {"wrist", "grip", "forearm"},
}


# Families narrow enough that sharing one is evidence on its own (muscle tags often disagree).
SPECIFIC = {"abduct", "pullover", "kickback", "superman", "shrug", "calf", "wrist", "curl", "olympic", "backext", "reardelt", "neck"}


def families(name: str) -> set[str]:
    ws = set(words(name))
    return {f for f, keys in FAMILY_WORDS.items() if ws & keys}


STEM = {"dead lift": "deadlift", "deadbug": "dead bug", "step ups": "step up", "step-up": "step up", "smr": "foam roll", "blackroll": "foam roll", "foam roller": "foam roll", "skipping": "jump rope", "fly's": "fly", "flys": "fly", "bicycling": "cycling", "pushup": "push up", "push-ups": "push up", "cross-over": "crossover", "cross over": "crossover", "situp": "sit up", "sit-up": "sit up", "pushup": "push up", "push-up": "push up", "pullup": "pull up",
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

    linked = {"name": 0, "close": 0, "muscle": 0}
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
        # Same muscles: no demo of this movement exists, so show a real demo that trains the same primary
        # muscles in the same body region and movement pattern. Labelled "Same muscles", never "similar".
        if not match and (prim or e.get("bodyPart")):
            ew = set(words(e["name"]["en"])) - MODIFIERS
            ef = families(e["name"]["en"])
            best, best_score = None, 0.0
            for d in demos:
                dp = set(d.get("primaryMuscles") or [])
                # Community body-part/pattern tags are unreliable; a shared movement keyword outranks them.
                same_family = bool(ef & families(d["name"]["en"]))
                if not same_family and e.get("bodyPart") and d.get("bodyPart") and e["bodyPart"] != d["bodyPart"]:
                    continue
                if not same_family and e.get("pattern") and d.get("pattern") and e["pattern"] != d["pattern"]:
                    continue
                shared_fam = ef & families(d["name"]["en"])
                dw = set(words(d["name"]["en"])) - MODIFIERS
                if prim and not (prim & dp) and not (shared_fam and (shared_fam & SPECIFIC or ew & dw)):
                    continue
                if not prim and not (e.get("bodyPart") and e.get("bodyPart") == d.get("bodyPart")):
                    continue
                if ef and not (ef & families(d["name"]["en"])):
                    continue
                if not (ef & SPECIFIC) <= families(d["name"]["en"]):
                    continue
                muscle = len(prim & dp) / len(prim | dp) if prim and dp else 0.3
                name = len(ew & dw) / len(ew | dw) if ew and dw else 0.0
                fw, dfw = set(words(e["name"]["en"])), set(words(d["name"]["en"]))
                name = 0.7 * name + 0.3 * (len(fw & dfw) / len(fw | dfw))
                equip = 1.0 if d.get("equipment") and d.get("equipment") == e.get("equipment") else 0.0
                render = 0.05 if (d.get("media") or {}).get("source") == "open_illustrations" else 0.0
                # Names without a movement keyword need a shared word, so odd muscle tags cannot pick the demo.
                if not ef and name == 0:
                    continue
                if not ef and not prim:
                    continue
                score = 0.45 * muscle + 0.45 * name + 0.1 * equip + render
                if score > best_score:
                    best, best_score = d, score
            if best:
                match, reason = best, "muscle"
        # Name words: rows without muscle data (name-only) are placed by what their name says, with the same
        # movement-family guard. Only clear overlaps count, and they are labelled "Similar".
        if not match:
            ew = set(words(e["name"]["en"])) - MODIFIERS
            ef = families(e["name"]["en"])
            best, best_score = None, 0.0
            for d in demos:
                dw = set(words(d["name"]["en"])) - MODIFIERS
                if not ew or not dw or not ((ew & dw) - BENIGN):
                    continue
                df = families(d["name"]["en"])
                if ef and not (ef & df):
                    continue
                if not (ef & SPECIFIC) <= df:
                    continue
                if not ef and df and not (ew & dw & set().union(*(FAMILY_WORDS[f] for f in df))):
                    continue
                jac = len(ew & dw) / len(ew | dw)
                cover = len(ew & dw) / len(dw)  # how much of the demo's name is in this one
                equip = 0.1 if d.get("equipment") and d.get("equipment") == e.get("equipment") else 0.0
                score = 0.5 * jac + 0.4 * cover + equip
                if (jac >= 0.34 or cover == 1.0) and score > best_score:
                    best, best_score = d, score
            if best:
                match, reason = best, "close"
        if match:
            e["demo"] = {"id": match["id"], "name": match["name"]["en"], "reason": reason}
            linked[reason] += 1

    # Hand-picked demos for rows the matcher cannot place (scripts/demo-overrides.json).
    by_id = {e["id"]: e for e in rows}
    overrides = {k: v for k, v in json.loads(OVERRIDES.read_text()).items() if not k.startswith("_")} if OVERRIDES.exists() else {}
    for eid, o in overrides.items():
        e, d = by_id.get(eid), by_id.get(o["demo"])
        if not e or not d or not has_demo(d) or o.get("reason") not in ("close", "muscle"):
            raise SystemExit(f"demo-overrides.json: bad entry {eid} -> {o}")
        if has_demo(e):
            continue
        if "demo" not in e:
            linked[o["reason"]] += 1
        e["demo"] = {"id": d["id"], "name": d["name"]["en"], "reason": o["reason"]}

    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    left = sum(1 for e in rows if e.get("coverage") == "full" and not has_demo(e) and "demo" not in e)
    print(f"similar demos: {linked['name']} by name variant, {linked['close']} close matches, {linked['muscle']} same-muscle; {left} detailed rows keep the muscle map")


if __name__ == "__main__":
    main()
