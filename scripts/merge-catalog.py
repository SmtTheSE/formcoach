#!/usr/bin/env python3
"""Merge openly licensed exercise catalogs into public/data/app-data.json.

Sources and licences are recorded per row. free-exercise-db *text* is used
(Unlicense). Its images are not used: the maintainer cannot license them
(see yuhonas/free-exercise-db#2).

Commercial build: only sources that allow commercial use are read (Unlicense,
CC0, CC BY, CC BY-SA). No non-commercial dataset is an input, and the build
fails if any row carries a source whose licence is marked NC.
Fetch inputs first with scripts/fetch-sources.py.
"""
from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(os.environ.get("FORMCOACH_SOURCES", "/tmp/ex-sources"))
OUT = ROOT / "public/data/app-data.json"

EK_SHA = "446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6"
OI_SHA = "2786aefa4b36a08faeca8114e0d1eb0af3ef6732"
FEDB_SHA = "f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5"

EK_CDN = f"https://cdn.jsdelivr.net/gh/everkinetic/data@{EK_SHA}/src/images-web"
OI_CDN = f"https://cdn.jsdelivr.net/gh/hitmanrepo/open-exercise-illustrations@{OI_SHA}"

SOURCES = {
    "fedb": {
        "id": "fedb",
        "label": "yuhonas/free-exercise-db (text only)",
        "url": "https://github.com/yuhonas/free-exercise-db",
        "license": "Unlicense",
        "licenseUrl": "https://unlicense.org/",
        "note": "JSON fields (name, muscles, equipment, level, instructions) are used. Images are not used because their provenance is undocumented.",
        "commit": FEDB_SHA,
    },
    "everkinetic": {
        "id": "everkinetic",
        "label": "Everkinetic",
        "url": "https://github.com/everkinetic/data",
        "license": "CC BY-SA 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "note": "Official start/end illustrations. Attribution required; adaptations must be CC BY-SA 4.0.",
        "commit": EK_SHA,
        "attribution": "Exercise illustrations from Everkinetic (https://github.com/everkinetic/data), CC BY-SA 4.0. Changes: none; displayed via CDN and optional CSS crossfade.",
    },
    "open_illustrations": {
        "id": "open_illustrations",
        "label": "Open Exercise Illustrations",
        "url": "https://github.com/hitmanrepo/open-exercise-illustrations",
        "license": "CC0 1.0",
        "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
        "note": "AI-generated start/end WebP frames, public domain. Not coaching or medical advice.",
        "commit": OI_SHA,
    },
    "wikimedia": {
        "id": "wikimedia",
        "label": "Wikimedia Commons",
        "url": "https://commons.wikimedia.org",
        "license": "Per file (CC0, public domain, CC BY, CC BY-SA)",
        "licenseUrl": "https://commons.wikimedia.org/wiki/Commons:Licensing",
        "note": "Hand-approved files only (scripts/wikimedia-approved.json). Author and licence are kept on each row.",
    },
    "wger": {
        "id": "wger",
        "label": "wger Workout Manager",
        "url": "https://wger.de",
        "license": "Creative Commons (per entry)",
        "licenseUrl": "https://wger.de/en/software/license",
        "note": "Exercise data, images and videos from the public wger API, licensed per item (typically CC BY-SA 4.0, also CC BY-SA 3.0, CC BY 4.0, or CC0). Linked, not copied into this repo.",
        "api": "https://wger.de/api/v2/exerciseinfo/",
    },
}

WGER_LICENSE = {
    1: ("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/"),
    2: ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
    3: ("CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
    4: ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
}

def license_id(val):
    if val is None:
        return None
    if isinstance(val, dict):
        return val.get("id")
    return val


MODIFIERS = {
    "incline", "decline", "close", "close-grip", "wide", "wide-grip", "reverse",
    "seated", "standing", "lying", "kneeling", "bent-over", "bent", "over",
    "smith", "cable", "machine", "dumbbell", "barbell", "kettlebell",
    "one-arm", "one-legged", "single-leg", "single-arm", "alternating",
    "decline", "hammer", "preacher", "concentration", "overhead", "behind",
    "front", "rear", "lateral", "upright", "sumo", "romanian", "deficit",
    "pause", "isometric", "stability", "bosu", "band", "bands", "trx",
    "smith-machine", "ez", "ez-bar",
    "diamond", "walking", "stiff", "stiff-leg", "stiff-legged",
    "scissor", "flutter", "jump", "clap", "pike", "hindu", "archer",
    "landmine", "goblet", "hack", "leg-press", "good-morning",
    "db", "bulgarian", "curtsy", "cossack", "sissy", "pistol",
}

EQUIP_MAP = {
    "body only": "bodyweight",
    "body": "bodyweight",
    "none": "bodyweight",
    "none (bodyweight exercise)": "bodyweight",
    "bodyweight": "bodyweight",
    "dumbbell": "dumbbell",
    "dumbbells": "dumbbell",
    "barbell": "barbell",
    "kettlebell": "kettlebell",
    "kettlebells": "kettlebell",
    "cable": "cable",
    "cable machine": "cable",
    "machine": "machine",
    "bands": "resistance_band",
    "band": "resistance_band",
    "resistance band": "resistance_band",
    "e-z curl bar": "ez_bar",
    "ez bar": "ez_bar",
    "ez-bar": "ez_bar",
    "sz-bar": "ez_bar",
    "medicine ball": "medicine_ball",
    "exercise ball": "swiss_ball",
    "swiss ball": "swiss_ball",
    "foam roll": "foam_roller",
    "foam roller": "foam_roller",
    "pull-up bar": "pull_up_bar",
    "pull up bar": "pull_up_bar",
    "bench": "flat_bench",
    "incline bench": "incline_bench",
    "gym mat": "bodyweight",
    "other": "other",
    "ab wheel": "ab_wheel",
    "ab-wheel": "ab_wheel",
}

MUSCLE_MAP = {
    "abdominals": "rectus_abdominis",
    "abs": "rectus_abdominis",
    "core": "rectus_abdominis",
    "rectus abdominis": "rectus_abdominis",
    "obliques": "obliques",
    "obliquus externus abdominis": "obliques",
    "biceps": "biceps_brachii",
    "biceps brachii": "biceps_brachii",
    "brachialis": "brachialis",
    "triceps": "triceps_brachii",
    "triceps brachii": "triceps_brachii",
    "chest": "pectoralis_major",
    "pecs": "pectoralis_major",
    "pectoralis major": "pectoralis_major",
    "shoulders": "anterior_deltoid",
    "delts": "anterior_deltoid",
    "deltoids": "anterior_deltoid",
    "front delts": "anterior_deltoid",
    "anterior deltoid": "anterior_deltoid",
    "side delts": "lateral_deltoid",
    "rear delts": "posterior_deltoid",
    "lats": "latissimus_dorsi",
    "latissimus": "latissimus_dorsi",
    "latissimus dorsi": "latissimus_dorsi",
    "middle back": "rhomboids",
    "upper back": "trapezius",
    "traps": "trapezius",
    "trapezius": "trapezius",
    "lower back": "erector_spinae",
    "erector spinae": "erector_spinae",
    "quadriceps": "quadriceps",
    "quads": "quadriceps",
    "quadriceps femoris": "quadriceps",
    "hamstrings": "hamstrings",
    "biceps femoris": "hamstrings",
    "glutes": "gluteus_maximus",
    "gluteus maximus": "gluteus_maximus",
    "gluteus medius": "gluteus_medius",
    "calves": "gastrocnemius",
    "gastrocnemius": "gastrocnemius",
    "soleus": "soleus",
    "forearms": "forearm_flexors",
    "forearm flexors": "forearm_flexors",
    "adductors": "adductors",
    "abductors": "gluteus_medius",
    "neck": "neck",
    "serratus anterior": "serratus_anterior",
    "hip flexors": "hip_flexors",
}

MUSCLE_LABELS = {
    "rectus_abdominis": "Abs",
    "obliques": "Obliques",
    "biceps_brachii": "Biceps",
    "brachialis": "Brachialis",
    "triceps_brachii": "Triceps",
    "pectoralis_major": "Chest",
    "anterior_deltoid": "Front Delts",
    "lateral_deltoid": "Side Delts",
    "posterior_deltoid": "Rear Delts",
    "latissimus_dorsi": "Lats",
    "rhomboids": "Rhomboids",
    "trapezius": "Traps",
    "erector_spinae": "Lower Back",
    "quadriceps": "Quadriceps",
    "hamstrings": "Hamstrings",
    "gluteus_maximus": "Glutes",
    "gluteus_medius": "Glute Medius",
    "gastrocnemius": "Calves",
    "soleus": "Soleus",
    "forearm_flexors": "Forearms",
    "adductors": "Adductors",
    "neck": "Neck",
    "serratus_anterior": "Serratus",
    "hip_flexors": "Hip Flexors",
}

BODY_FROM_MUSCLE = {
    "pectoralis_major": "chest",
    "latissimus_dorsi": "back",
    "rhomboids": "back",
    "trapezius": "back",
    "erector_spinae": "back",
    "anterior_deltoid": "shoulders",
    "lateral_deltoid": "shoulders",
    "posterior_deltoid": "shoulders",
    "biceps_brachii": "upper_arms",
    "brachialis": "upper_arms",
    "triceps_brachii": "upper_arms",
    "forearm_flexors": "lower_arms",
    "quadriceps": "upper_legs",
    "hamstrings": "upper_legs",
    "gluteus_maximus": "upper_legs",
    "gluteus_medius": "upper_legs",
    "adductors": "upper_legs",
    "hip_flexors": "upper_legs",
    "gastrocnemius": "lower_legs",
    "soleus": "lower_legs",
    "rectus_abdominis": "core",
    "obliques": "core",
    "serratus_anterior": "core",
    "neck": "shoulders",
}

EQUIP_LABELS = {
    "bodyweight": "Bodyweight",
    "dumbbell": "Dumbbell",
    "barbell": "Barbell",
    "kettlebell": "Kettlebell",
    "cable": "Cable",
    "machine": "Machine",
    "resistance_band": "Resistance band",
    "ez_bar": "EZ bar",
    "medicine_ball": "Medicine ball",
    "swiss_ball": "Swiss ball",
    "foam_roller": "Foam roller",
    "pull_up_bar": "Pull-up bar",
    "flat_bench": "Flat bench",
    "incline_bench": "Incline bench",
    "ab_wheel": "Ab wheel",
    "other": "Other",
}

LEVEL_MAP = {
    "beginner": "beginner",
    "intermediate": "intermediate",
    "expert": "advanced",
    "advanced": "advanced",
    "novice": "beginner",
}

CATEGORY_MAP = {
    "strength": "strength",
    "stretching": "stretching",
    "plyometrics": "plyometrics",
    "powerlifting": "powerlifting",
    "olympic weightlifting": "olympic",
    "olympic": "olympic",
    "strongman": "strongman",
    "cardio": "cardio",
    "conditioning": "cardio",
}


def slugify(name: str) -> str:
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "exercise"


def norm_name(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    s = s.lower().replace("&", " and ")
    s = s.replace("_", " ").replace("/", " ")
    s = re.sub(r"[^a-z0-9\s-]", " ", s)
    s = s.replace("-", " ")
    for a, b in (
        ("dumbbells", "dumbbell"),
        ("kettlebells", "kettlebell"),
        ("barbells", "barbell"),
        ("push ups", "push up"),
        ("pushup", "push up"),
        ("sit ups", "sit up"),
        ("situp", "sit up"),
        ("pull ups", "pull up"),
        ("pullups", "pull up"),
        ("chin ups", "chin up"),
        ("with ", " "),
        ("using ", " "),
        ("db ", "dumbbell "),
        ("bb ", "barbell "),
    ):
        s = s.replace(a, b)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def tokens(s: str) -> set[str]:
    return set(norm_name(s).split())


def modifiers_of(s: str) -> set[str]:
    return tokens(s) & MODIFIERS


def name_score(a: str, b: str) -> float:
    na, nb = norm_name(a), norm_name(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    sa = " ".join(sorted(na.split()))
    sb = " ".join(sorted(nb.split()))
    if sa == sb:
        return 0.99
    return SequenceMatcher(None, sa, sb).ratio()


def can_merge(a: str, b: str, threshold: float = 0.93) -> bool:
    if norm_name(a) == norm_name(b):
        return True
    ma, mb = modifiers_of(a), modifiers_of(b)
    if ma != mb and (ma - mb or mb - ma):
        # allow if the only difference is already in the other name as a synonym we normalized away
        if name_score(a, b) >= 0.98:
            return True
        return False
    return name_score(a, b) >= threshold


def strip_html(s: str) -> str:
    s = unescape(s or "")
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"</p>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def map_equip(raw: str | None) -> str | None:
    if raw is None:
        return None
    key = re.sub(r"\s+", " ", raw.lower().strip())
    if not key or key in {"", "null"}:
        return None
    return EQUIP_MAP.get(key, EQUIP_MAP.get(key.replace("-", " "), slugify(key).replace("-", "_")))


def map_muscle(raw: str | None) -> str | None:
    if not raw:
        return None
    key = re.sub(r"\s+", " ", raw.lower().strip())
    return MUSCLE_MAP.get(key, MUSCLE_MAP.get(key.replace("-", " "), slugify(key).replace("-", "_")))


def map_level(raw: str | None) -> str | None:
    if not raw:
        return None
    return LEVEL_MAP.get(raw.lower().strip(), raw.lower().strip())


def map_category(raw: str | None) -> str:
    if not raw:
        return "strength"
    return CATEGORY_MAP.get(raw.lower().strip(), "strength")


def loc(en: str | list | None):
    if en is None:
        return None
    if isinstance(en, list):
        return {"en": en, "de": [], "es": [], "fr": []}
    return {"en": en, "de": "", "es": "", "fr": ""}


def source_entry(key: str, role: str, extra: dict | None = None) -> dict:
    meta = SOURCES[key]
    row = {
        "id": meta["id"],
        "label": meta["label"],
        "url": meta["url"],
        "license": meta["license"],
        "licenseUrl": meta["licenseUrl"],
        "role": role,
    }
    if extra:
        row.update(extra)
    return row


def infer_pattern(body: str | None, muscles: list[str], category: str) -> str:
    if category in {"cardio", "plyometrics"}:
        return "conditioning"
    if category == "stretching":
        return "core" if body == "core" else ("legs" if body in {"upper_legs", "lower_legs"} else "conditioning")
    legs = {"upper_legs", "lower_legs"}
    push_m = {"pectoralis_major", "anterior_deltoid", "lateral_deltoid", "triceps_brachii"}
    pull_m = {"latissimus_dorsi", "rhomboids", "trapezius", "biceps_brachii", "posterior_deltoid", "erector_spinae"}
    if body in legs or any(m in {"quadriceps", "hamstrings", "gluteus_maximus", "gastrocnemius"} for m in muscles):
        if not any(m in push_m or m in pull_m for m in muscles[:1]):
            return "legs"
        if body in legs:
            return "legs"
    if body == "core" or (muscles and muscles[0] in {"rectus_abdominis", "obliques"}):
        return "core"
    if body == "chest" or (muscles and muscles[0] in push_m):
        return "push"
    if body == "back" or (muscles and muscles[0] in pull_m):
        return "pull"
    if body == "shoulders":
        return "push"
    if body in {"upper_arms"}:
        return "push" if "triceps_brachii" in muscles else "pull"
    return "push"


def wger_en(ex: dict) -> dict:
    for t in ex.get("translations") or []:
        lang = t.get("language")
        if lang == 2 or (isinstance(lang, dict) and lang.get("id") == 2):
            return t
    return (ex.get("translations") or [{}])[0]


def load_json(path: Path):
    return json.loads(path.read_text())


def empty_base() -> dict:
    """Skeleton for fields that used to be seeded from a prior dataset."""
    return {
        "exercises": [],
        "muscles": {},
        "equipment": {},
        "enumLabels": {
            "force_type": {"dynamic": "Dynamic", "pull": "Pull", "push": "Push", "static": "Static"},
            "mechanic": {"compound": "Compound", "isolation": "Isolation"},
        },
        "insights": {"relations": {"total": 0, "inside": 0, "targets": 0, "targetsInCatalog": 0}},
        "inventory": {"app": {"relationTargets": 0}},
        "meta": {"locales": ["de", "en", "es", "fr"]},
        "similar": {},
        "relationTargets": {},
    }


def build_similar(exercises: list[dict]) -> dict:
    """Nearest neighbours by shared primary muscles, pattern and equipment."""
    pool = [e for e in exercises if e.get("primaryMuscles")]
    out: dict = {}
    for e in pool:
        pm = set(e["primaryMuscles"])
        sm = set(e.get("secondaryMuscles") or [])
        hits = []
        for o in pool:
            if o is e:
                continue
            shared = pm & set(o["primaryMuscles"])
            if not shared:
                continue
            score = len(shared) / len(pm | set(o["primaryMuscles"]))
            score += 0.1 * len(sm & set(o.get("secondaryMuscles") or []))
            if o.get("pattern") == e.get("pattern"):
                score += 0.15
            if o.get("equipment") == e.get("equipment"):
                score += 0.1
            hits.append((round(min(score, 1.0), 3), o["id"]))
        hits.sort(key=lambda h: (-h[0], h[1]))
        out[e["id"]] = [{"id": i, "score": sc} for sc, i in hits[:6]]
    return out


def load_wikimedia() -> dict:
    """Approved Wikimedia Commons images: exercise id -> candidate (from the review cache)."""
    approved_path = ROOT / "scripts/wikimedia-approved.json"
    cache_path = ROOT / "scripts/cache/wikimedia-candidates.json"
    if not approved_path.exists():
        return {}
    approved = json.loads(approved_path.read_text())
    out = {}
    # Self-contained entries (title, url, page, license, author, kind) need no review cache.
    for eid, entry in approved.items():
        if isinstance(entry, dict):
            lic = entry.get("license", "")
            if re.search(r"\b(NC|ND)\b", lic):
                sys.exit(f"wikimedia-approved.json: {eid} has a non-commercial or no-derivatives licence ({lic})")
            out[eid] = {**entry, "licenseUrl": entry.get("licenseUrl", "").replace("http://", "https://", 1)}
    if not cache_path.exists():
        return out
    cache = json.loads(cache_path.read_text())
    video_cache_path = ROOT / "scripts/cache/wikimedia-video-candidates.json"
    if video_cache_path.exists():
        for eid, v in json.loads(video_cache_path.read_text()).items():
            cache.setdefault(eid, {"candidates": []})["candidates"] = (cache.get(eid) or {}).get("candidates", []) + v.get("candidates", [])
    for eid, title in approved.items():
        if isinstance(title, dict):
            continue
        for c in (cache.get(eid) or {}).get("candidates") or []:
            if c.get("title") == title:
                out[eid] = c
    return out


def build():
    existing = empty_base()
    wikimedia = load_wikimedia()
    fedb = load_json(CACHE / "fedb-exercises.json")
    ever = load_json(CACHE / "everkinetic-exercises.json")
    oi_wrap = load_json(CACHE / "open-illust.json")
    oi = oi_wrap["exercises"]
    oi_variants = oi_wrap.get("variants") or []
    wger = load_json(CACHE / "wger-exerciseinfo-all.json")
    ek_files = set()
    web_list = CACHE / "everkinetic-web-files.txt"
    if web_list.exists():
        ek_files = {p.strip().split("/")[-1] for p in web_list.read_text().splitlines() if p.strip()}

    # --- candidates ---
    class Cand:
        __slots__ = ("origin", "id", "name", "aliases", "payload")

        def __init__(self, origin, id, name, aliases, payload):
            self.origin = origin
            self.id = id
            self.name = name
            self.aliases = aliases
            self.payload = payload

    cands: list[Cand] = []

    for e in fedb:
        name = e.get("name") or e.get("id", "").replace("_", " ")
        cands.append(Cand("fedb", e.get("id") or slugify(name), name, [e.get("id", "")], e))

    for e in ever:
        name = e.get("title") or e.get("name") or ""
        cands.append(Cand("everkinetic", str(e.get("name") or e.get("id")), name, [str(e.get("name") or "")], e))

    for e in oi:
        aliases = list(e.get("aliases") or [])
        cands.append(Cand("open_illustrations", e["id"], e["name"], aliases, e))
    for v in oi_variants:
        # alias row that reuses another exercise's images
        cands.append(Cand("open_illustrations", v["id"], v["name"], [v.get("imageOf", "")], {**v, "_variant_of": v.get("imageOf")}))

    for e in wger:
        tr = wger_en(e)
        name = tr.get("name") or f"wger-{e['id']}"
        aliases = [a.get("alias") if isinstance(a, dict) else str(a) for a in (tr.get("aliases") or [])]
        cands.append(Cand("wger", str(e["id"]), name, aliases, e))

    # --- cluster ---
    clusters: list[list[Cand]] = []
    used = [False] * len(cands)
    # Index by normalized name for exact matches
    by_norm: dict[str, list[int]] = defaultdict(list)
    for i, c in enumerate(cands):
        by_norm[norm_name(c.name)].append(i)
        for a in c.aliases:
            if a:
                by_norm[norm_name(a.replace("_", " ").replace("-", " "))].append(i)

    def is_used(i):
        return used[i]

    # First pass: start a cluster from each unused row
    order = list(range(len(cands)))
    for i in order:
        if used[i]:
            continue
        cluster = [cands[i]]
        used[i] = True
        names = [cands[i].name, *cands[i].aliases]
        # exact norm matches
        seen = {i}
        queue_names = list(names)
        changed = True
        while changed:
            changed = False
            candidates_idx = set()
            for n in queue_names:
                for j in by_norm.get(norm_name(n.replace("_", " ")), []):
                    if not used[j]:
                        candidates_idx.add(j)
            # also fuzzy against nearby? only exact index + scan remaining same-origin? 
            # For fuzzy, scan unused of other origins — too slow if naive 2000^2.
            # Restrict fuzzy to unused with shared first token.
            first = tokens(cands[i].name)
            if first:
                # we'll handle fuzzy in a second tighter pass below
                pass
            for j in list(candidates_idx):
                if used[j]:
                    continue
                other = cands[j]
                if any(can_merge(n, other.name) or any(can_merge(n, a) for a in other.aliases if a) for n in names):
                    used[j] = True
                    cluster.append(other)
                    names.append(other.name)
                    queue_names.append(other.name)
                    changed = True
                    seen.add(j)
        clusters.append(cluster)

    # Fuzzy pass: attach leftover singles to existing clusters if high score and modifiers match
    leftovers = [i for i, u in enumerate(used) if not u]
    # map first token -> cluster ids
    cluster_index = []
    for ci, cl in enumerate(clusters):
        keys = set()
        for c in cl:
            keys |= tokens(c.name)
        cluster_index.append(keys)

    still = []
    for i in leftovers:
        c = cands[i]
        best = None
        best_s = 0.0
        ct = tokens(c.name)
        for ci, cl in enumerate(clusters):
            if not (ct & cluster_index[ci]):
                continue
            for o in cl:
                sc = name_score(c.name, o.name)
                if sc > best_s:
                    best_s = sc
                    best = ci
                    best_o = o
        if best is not None and can_merge(c.name, best_o.name, threshold=0.93):
            clusters[best].append(c)
            used[i] = True
            cluster_index[best] |= tokens(c.name)
        else:
            still.append(c)
            used[i] = True
            clusters.append([c])
            cluster_index.append(tokens(c.name))

    # --- materialize exercises ---
    muscles_out: dict = dict(existing.get("muscles") or {})
    equipment_out: dict = dict(existing.get("equipment") or {})
    enum_labels = json.loads(json.dumps(existing.get("enumLabels") or {}))

    def ensure_muscle(mid: str):
        if mid not in muscles_out:
            muscles_out[mid] = {
                "name_en": MUSCLE_LABELS.get(mid, mid.replace("_", " ").title()),
                "image": "",
            }
        enum = enum_labels.setdefault("muscle", {})
        if mid not in enum:
            enum[mid] = muscles_out[mid]["name_en"]

    def ensure_equip(eid: str):
        if eid not in equipment_out:
            equipment_out[eid] = {
                "name_en": EQUIP_LABELS.get(eid, eid.replace("_", " ").title()),
                "image": "",
            }
        enum = enum_labels.setdefault("equipment", {})
        if eid not in enum:
            enum[eid] = equipment_out[eid]["name_en"]

    def ek_urls(e: dict) -> list[str]:
        paths = e.get("img") or []
        urls = []
        for p in paths:
            name = Path(p).name  # bench-press-1.png
            if ek_files and name not in ek_files:
                continue
            urls.append(f"{EK_CDN}/{name}")
        return urls

    def oi_urls(e: dict) -> list[str]:
        images = e.get("images") or {}
        # variant?
        if e.get("_variant_of"):
            # find parent later; handled at cluster level
            pass
        frames = e.get("frames") or []
        urls = []
        for key in ("start", "mid", "end", "hold"):
            if images.get(key):
                urls.append(f"{OI_CDN}/{images[key]}")
        if not urls and frames:
            for key in frames:
                if images.get(key):
                    urls.append(f"{OI_CDN}/{images[key]}")
        return urls

    oi_by_id = {e["id"]: e for e in oi}

    exercises = []
    used_ids: set[str] = set()

    def unique_id(base: str) -> str:
        s = slugify(base)
        if s not in used_ids:
            used_ids.add(s)
            return s
        n = 2
        while f"{s}-{n}" in used_ids:
            n += 1
        used_ids.add(f"{s}-{n}")
        return f"{s}-{n}"

    for cl in clusters:
        by_o = defaultdict(list)
        for c in cl:
            by_o[c.origin].append(c)

        fed = by_o["fedb"][0].payload if by_o["fedb"] else None
        ek = by_o["everkinetic"][0].payload if by_o["everkinetic"] else None
        oic = by_o["open_illustrations"][0].payload if by_o["open_illustrations"] else None
        wg = by_o["wger"][0].payload if by_o["wger"] else None

        if oic and oic.get("_variant_of") and oic["_variant_of"] in oi_by_id:
            oic = {**oi_by_id[oic["_variant_of"]], "name": oic.get("name") or oi_by_id[oic["_variant_of"]]["name"]}

        raw_name = (
            (fed or {}).get("name")
            or (oic or {}).get("name")
            or (ek or {}).get("title")
            or (wger_en(wg).get("name") if wg else None)
            or "Exercise"
        )
        if wg and not fed and not oic and not ek:
            raw_name = wger_en(wg).get("name") or raw_name
        eid = unique_id(raw_name)
        name = loc(raw_name)
        if wg:
            tr = wger_en(wg)
            # try other translations
            loc_map = {"en": raw_name, "de": "", "es": "", "fr": ""}
            for t in wg.get("translations") or []:
                lang = t.get("language")
                lid = lang if isinstance(lang, int) else (lang or {}).get("id")
                # wger: 1 de, 2 en, 4 es, 12? fr? we'll map common
                code = {1: "de", 2: "en", 4: "es", 12: "fr", 3: "fr"}.get(lid)
                if code and t.get("name"):
                    loc_map[code] = t["name"]
            name = loc_map

        sources = []
        if fed:
            sources.append(source_entry("fedb", "data"))
        if ek:
            sources.append(source_entry("everkinetic", "media" if ek.get("img") else "data", {
                "attribution": SOURCES["everkinetic"]["attribution"]
            }))
        if oic:
            sources.append(source_entry("open_illustrations", "media"))
        if wg:
            lic = WGER_LICENSE.get(license_id(wg.get("license")), (SOURCES["wger"]["license"], SOURCES["wger"]["licenseUrl"]))
            author = wg.get("license_author") or ""
            sources.append(source_entry("wger", "data", {
                "license": lic[0],
                "licenseUrl": lic[1],
                "author": author,
                "wgerId": wg.get("id"),
            }))

        # fields
        category = map_category(
            (fed or {}).get("category")
        )
        level = map_level(
            (fed or {}).get("level")
            or (oic or {}).get("level")
        )
        equip_raw = (
            (fed or {}).get("equipment")
            or ((oic or {}).get("equipmentLabel"))
            or ((ek or {}).get("equipment") or [None])[0] if ek and isinstance(ek.get("equipment"), list) else (ek or {}).get("equipment")
        )
        if wg and not equip_raw:
            eqs = wg.get("equipment") or []
            equip_raw = eqs[0]["name"] if eqs and isinstance(eqs[0], dict) else None
        equipment = map_equip(equip_raw if isinstance(equip_raw, str) else None)
        if oic and not equipment:
            eqlist = oic.get("equipment") or []
            if eqlist:
                equipment = map_equip(eqlist[0].replace("-", " "))
        if wg and not equipment:
            eqs = wg.get("equipment") or []
            if eqs:
                equipment = map_equip(eqs[0]["name"] if isinstance(eqs[0], dict) else str(eqs[0]))

        is_bw = False
        if equipment == "bodyweight" or (isinstance(equip_raw, str) and map_equip(equip_raw) == "bodyweight"):
            is_bw = True
        if equipment is None and is_bw:
            equipment = "bodyweight"

        prim: list[str] = []
        sec: list[str] = []
        if not prim and fed:
            prim = [m for m in (map_muscle(x) for x in (fed.get("primaryMuscles") or [])) if m]
            sec = [m for m in (map_muscle(x) for x in (fed.get("secondaryMuscles") or [])) if m]
        if not prim and oic:
            mus = oic.get("muscles") or {}
            prim = [m for m in (map_muscle(x) for x in (mus.get("primary") or [])) if m]
            sec = [m for m in (map_muscle(x) for x in (mus.get("secondary") or [])) if m]
        if not prim and ek:
            p = ek.get("primary")
            prim = [m for m in [map_muscle(p) if isinstance(p, str) else None] if m]
            sec = [m for m in (map_muscle(x) for x in (ek.get("secondary") or [])) if m]
        if not prim and wg:
            prim = [m for m in (map_muscle(x.get("name_en") or x.get("name")) for x in (wg.get("muscles") or [])) if m]
            sec = [m for m in (map_muscle(x.get("name_en") or x.get("name")) for x in (wg.get("muscles_secondary") or [])) if m]

        for m in prim + sec:
            ensure_muscle(m)
        if equipment:
            ensure_equip(equipment)

        body = BODY_FROM_MUSCLE.get(prim[0]) if prim else None
        force = (fed or {}).get("force")
        mechanic = (fed or {}).get("mechanic") or (oic or {}).get("category")

        instructions = None
        if fed and fed.get("instructions"):
            instructions = loc(fed["instructions"])
        elif ek and ek.get("steps"):
            instructions = loc(ek["steps"])
        elif wg:
            desc = strip_html(wger_en(wg).get("description") or "")
            steps = [s.strip() for s in re.split(r"\n+", desc) if s.strip()]
            if steps:
                instructions = loc(steps)

        description = None
        if ek and ek.get("primer"):
            description = loc(ek["primer"])

        tips = None

        # media priority: realistic CC0 studio renders first, then wger video/photos, then line art
        media = None
        if media is None and oic:
            frames = oi_urls(oic)
            if frames:
                media = {
                    "kind": "image_loop" if len(frames) >= 2 else "image",
                    "source": "open_illustrations",
                    "license": "CC0 1.0",
                    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
                    "credit": "Open Exercise Illustrations, CC0 1.0 (AI-generated, not coaching advice)",
                    "frames": frames,
                    "poster": frames[0],
                    "local": False,
                }
        if media is None and wg:
            videos = [v for v in (wg.get("videos") or []) if v.get("video") and license_id(v.get("license")) in WGER_LICENSE]
            images = [im for im in (wg.get("images") or []) if im.get("image") and license_id(im.get("license")) in WGER_LICENSE]
            if videos:
                v = next((x for x in videos if x.get("is_main")), videos[0])
                lic = WGER_LICENSE[license_id(v["license"])]
                poster = None
                if images:
                    im = next((x for x in images if x.get("is_main")), images[0])
                    # Use the original image. wger easy-thumbnail URLs
                    # (*.png.400x400_q85.jpg) are unreliable.
                    poster = im.get("image")
                media = {
                    "kind": "video",
                    "source": "wger",
                    "license": lic[0],
                    "licenseUrl": lic[1],
                    "credit": f"{v.get('license_author') or 'wger contributors'} / wger, {lic[0]}",
                    "author": v.get("license_author") or "",
                    "videoUrl": v["video"],
                    "poster": poster,
                    "local": False,
                }
            elif images:
                # two+ images as loop if possible, else still
                images_sorted = sorted(images, key=lambda x: (not x.get("is_main"), x.get("id") or 0))
                frames = []
                for im in images_sorted:
                    thumbs = im.get("thumbnails") or {}
                    # prefer full image for detail, medium as default frame
                    frames.append(im.get("image"))
                lic = WGER_LICENSE[license_id(images_sorted[0]["license"])]
                author = images_sorted[0].get("license_author") or "wger contributors"
                media = {
                    "kind": "image_loop" if len(frames) >= 2 else "image",
                    "source": "wger",
                    "license": lic[0],
                    "licenseUrl": lic[1],
                    "credit": f"{author} / wger, {lic[0]}",
                    "author": author,
                    "frames": frames[:4],
                    "poster": frames[0],
                    "local": False,
                }
        if media is None and ek:
            frames = ek_urls(ek)
            if frames:
                media = {
                    "kind": "image_loop" if len(frames) >= 2 else "image",
                    "source": "everkinetic",
                    "license": "CC BY-SA 4.0",
                    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
                    "credit": SOURCES["everkinetic"]["attribution"],
                    "frames": frames,
                    "poster": frames[0],
                    "local": False,
                }

        has_fields = bool(equipment or prim or instructions)
        coverage = "full" if (has_fields and (equipment or is_bw) and (prim or body)) else "manifest"
        # If we enriched a manifest row with muscles+equipment, it becomes full
        if coverage == "manifest" and has_fields and (equipment or is_bw) and (prim or body):
            coverage = "full"

        pattern = infer_pattern(body, prim, category)

        row = {
            "id": eid,
            "name": name if isinstance(name, dict) else loc(name),
            "category": category,
            "coverage": coverage,
            "animation": bool(media and media["kind"] == "video" and media.get("local")),
            "hasShowcase": bool(media),
            "mediaKind": media["kind"] if media else "none",
        }
        if description:
            row["description"] = description if isinstance(description, dict) else loc(description)
        if instructions:
            row["instructions"] = instructions if isinstance(instructions, dict) else loc(instructions)
        if tips:
            row["tips"] = tips
        if force:
            row["forceType"] = force
        if mechanic:
            row["mechanic"] = mechanic
        if level:
            row["difficulty"] = level
        if body:
            row["bodyPart"] = body
        if equipment:
            row["equipment"] = equipment
        if equip_raw and isinstance(equip_raw, str):
            row["equipmentRaw"] = equip_raw
        row["isBodyweight"] = bool(is_bw or equipment == "bodyweight")
        if (oic or {}).get("unilateral"):
            row["isUnilateral"] = True
        if prim:
            row["primaryMuscles"] = prim
        if sec:
            row["secondaryMuscles"] = sec
        if pattern:
            row["pattern"] = pattern
        synonyms: list[str] = []
        for c in cl:
            if c.name and c.name != (row["name"]["en"] if isinstance(row["name"], dict) else row["name"]):
                synonyms.append(c.name)
            synonyms.extend([a for a in c.aliases if a and isinstance(a, str)])
        # unique
        seen_syn = set()
        clean_syn = []
        main_n = norm_name(row["name"]["en"])
        for s in synonyms:
            n = norm_name(s)
            if not n or n == main_n or n == eid or n in seen_syn:
                continue
            seen_syn.add(n)
            clean_syn.append(s.replace("_", " "))
        if clean_syn:
            row["synonyms"] = clean_syn[:12]
        wm = wikimedia.get(eid)
        wm_video = bool(wm) and wm.get("kind") == "video"
        # An approved Commons video may replace a wger photo, never a studio render or a video.
        if wm and (not media or (wm_video and media.get("source") != "open_illustrations" and media.get("kind") != "video")):
            sources = [x for x in sources if x.get("id") != "wikimedia"]
            sources.append(source_entry("wikimedia", "media", {
                "license": wm["license"],
                "licenseUrl": wm["licenseUrl"],
                "author": wm.get("author") or "",
            }))
            media = {
                "kind": "video" if wm_video else "image",
                "source": "wikimedia",
                "license": wm["license"],
                "licenseUrl": wm["licenseUrl"],
                "credit": f"{wm.get('author') or 'Unknown author'} / Wikimedia Commons, {wm['license']}",
                "author": wm.get("author") or "",
                "frames": [] if wm_video else [wm.get("thumb") or wm["url"]],
                "poster": wm.get("thumb") or wm["url"],
                "page": wm.get("page"),
                "local": False,
            }
            if wm_video:
                media["videoUrl"] = wm["url"]
            row["hasShowcase"] = True
            row["mediaKind"] = media["kind"]
        row["sources"] = sources
        if media:
            row["media"] = media

        exercises.append(row)

    exercises.sort(key=lambda e: (0 if e.get("mediaKind") == "video" and e.get("animation") else 1 if e.get("mediaKind") == "video" else 2 if e.get("mediaKind") == "image_loop" else 3 if e.get("hasShowcase") else 4, e["name"]["en"].lower()))

    # insights
    def count_by(key, pred=None):
        c = Counter()
        for e in exercises:
            if pred and not pred(e):
                continue
            v = e.get(key)
            if v:
                c[v] += 1
        return dict(c)

    full = [e for e in exercises if e["coverage"] == "full"]
    video_n = sum(1 for e in exercises if e.get("mediaKind") == "video")
    local_video_n = sum(1 for e in exercises if e.get("animation"))
    loop_n = sum(1 for e in exercises if e.get("mediaKind") == "image_loop")
    image_n = sum(1 for e in exercises if e.get("mediaKind") == "image")
    none_n = sum(1 for e in exercises if e.get("mediaKind") == "none")
    showcase_n = sum(1 for e in exercises if e.get("hasShowcase"))

    mets = [e["met"] for e in exercises if isinstance(e.get("met"), (int, float))]
    muscle_cov = []
    for mid, info in sorted(muscles_out.items()):
        muscle_cov.append({
            "id": mid,
            "name": info.get("name_en") or mid,
            "region": info.get("region"),
            "asPrimary": sum(1 for e in exercises if mid in (e.get("primaryMuscles") or [])),
            "asSecondary": sum(1 for e in exercises if mid in (e.get("secondaryMuscles") or [])),
            "image": info.get("image") or None,
        })

    insights = {
        "previewCount": local_video_n,
        "catalogCount": len(exercises),
        "manifestOnlyCount": len(exercises) - len(full),
        "share": (showcase_n / len(exercises)) if exercises else 0,
        "bodyweight": sum(1 for e in exercises if e.get("isBodyweight")),
        "unilateral": sum(1 for e in exercises if e.get("isUnilateral")),
        "animations": local_video_n,
        "videos": video_n,
        "imageLoops": loop_n,
        "stills": image_n,
        "noMedia": none_n,
        "showcaseCount": showcase_n,
        "fullCount": len(full),
        "met": {
            "min": min(mets) if mets else 0,
            "max": max(mets) if mets else 0,
            "mean": (sum(mets) / len(mets)) if mets else 0,
        },
        "byCategory": count_by("category"),
        "byBodyPart": count_by("bodyPart"),
        "byDifficulty": count_by("difficulty"),
        "byForce": count_by("forceType"),
        "byMechanic": count_by("mechanic"),
        "byEquipment": count_by("equipment"),
        "byGoal": {},
        "byTag": {},
        "byMediaKind": dict(Counter(e.get("mediaKind") or "none" for e in exercises)),
        "catalogByCategory": count_by("category"),
        "previewByCategory": count_by("category", pred=lambda e: e.get("animation")),
        "muscleCoverage": muscle_cov,
        "relations": existing["insights"]["relations"],
        "qualityNotes": [
            f"Merged catalog has {len(exercises)} unique exercises after fuzzy name matching.",
            f"Visual coverage: {showcase_n} with a showcase ({video_n} video, {loop_n} start/end loops, {image_n} stills, {none_n} none).",
            f"{len(full)} rows have enough equipment/muscle fields for the planner.",
            "free-exercise-db images were not used (undocumented provenance; see Credits).",
            "ExerciseDB was not used (redistribution of its media is forbidden).",
        ],
    }

    # fill body/equipment enums
    enum_labels.setdefault("body_part", existing.get("enumLabels", {}).get("body_part") or {})
    for bp, label in {
        "chest": "Chest", "back": "Back", "shoulders": "Shoulders", "upper_arms": "Upper arms",
        "lower_arms": "Lower arms", "upper_legs": "Upper legs", "lower_legs": "Lower legs",
        "core": "Core", "full_body": "Full body",
    }.items():
        enum_labels["body_part"].setdefault(bp, label)
    enum_labels.setdefault("category", existing.get("enumLabels", {}).get("category") or {})
    for cid, label in {
        "strength": "Strength", "stretching": "Stretching", "plyometrics": "Plyometrics",
        "powerlifting": "Powerlifting", "olympic": "Olympic", "strongman": "Strongman",
        "cardio": "Cardio",
    }.items():
        enum_labels["category"].setdefault(cid, label)
    enum_labels.setdefault("difficulty", existing.get("enumLabels", {}).get("difficulty") or {})
    for lid, label in {"beginner": "Beginner", "intermediate": "Intermediate", "advanced": "Advanced"}.items():
        enum_labels["difficulty"].setdefault(lid, label)

    def is_nc(lic: str | None) -> bool:
        return bool(lic) and "NC" in lic.upper().replace("-", " ").split()
    nc_rows = sum(
        1 for e in exercises
        if any(is_nc(s.get("license")) for s in e.get("sources") or [])
        or is_nc((e.get("media") or {}).get("license"))
    )
    if nc_rows:
        sys.exit(f"refusing to write: {nc_rows} rows carry a non-commercial licence")

    inventory = {
        "sourceRoot": "merged-open-catalog",
        "sourceFiles": [
            {
                "path": "yuhonas/free-exercise-db",
                "kind": "fedb",
                "rows": len(fedb),
                "inApp": sum(1 for e in exercises if any(s.get("id") == "fedb" for s in e.get("sources") or [])),
                "shipped": True,
                "shippedAs": "text fields only",
                "note": "Images omitted; licence of photographs is not granted by the maintainer.",
            },
            {
                "path": "everkinetic/data",
                "kind": "everkinetic",
                "rows": len(ever),
                "inApp": sum(1 for e in exercises if any(s.get("id") == "everkinetic" for s in e.get("sources") or [])),
                "shipped": True,
                "shippedAs": "jsDelivr CDN links",
                "note": "CC BY-SA 4.0 illustrations, linked not vendored.",
            },
            {
                "path": "hitmanrepo/open-exercise-illustrations",
                "kind": "open_illustrations",
                "rows": len(oi),
                "inApp": sum(1 for e in exercises if any(s.get("id") == "open_illustrations" for s in e.get("sources") or [])),
                "shipped": True,
                "shippedAs": "jsDelivr CDN links",
                "note": "CC0 start/end WebP frames.",
            },
            {
                "path": "wger.de API",
                "kind": "wger",
                "rows": len(wger),
                "inApp": sum(1 for e in exercises if any(s.get("id") == "wger" for s in e.get("sources") or [])),
                "shipped": True,
                "shippedAs": "hotlinked media + merged text",
                "note": "Per-item Creative Commons licences preserved on each row.",
            },
        ],
        "checks": [
            {"name": "every-row-has-id-and-name", "expected": True, "actual": all(e.get("id") and e.get("name", {}).get("en") for e in exercises), "ok": all(e.get("id") and e.get("name", {}).get("en") for e in exercises)},
            {"name": "unique-ids", "expected": True, "actual": len({e["id"] for e in exercises}) == len(exercises), "ok": len({e["id"] for e in exercises}) == len(exercises)},
            {"name": "no-non-commercial-sources", "expected": 0, "actual": nc_rows, "ok": nc_rows == 0},
        ],
        "allChecksPassed": True,
        "app": {
            "exercises": len(exercises),
            "fullDetail": len(full),
            "manifestOnly": len(exercises) - len(full),
            "showcase": showcase_n,
            "videos": video_n,
            "imageLoops": loop_n,
            "stills": image_n,
            "noMedia": none_n,
            "muscles": len(muscles_out),
            "equipment": len(equipment_out),
            "relationTargets": existing["inventory"]["app"].get("relationTargets", 0),
        },
    }
    inventory["allChecksPassed"] = all(c["ok"] for c in inventory["checks"])

    # keep similar map for known ids
    similar = build_similar(exercises)

    meta = dict(existing.get("meta") or {})
    meta.update({
        "schemaVersion": 3,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "merged-open-catalog",
        "previewCount": local_video_n,
        "catalogCount": len(exercises),
        "license": "Multiple, all commercial-use compatible; see Credits. SokKyaMal Sketch animations are original. Everkinetic and most wger media CC BY-SA.",
        "credit": "free-exercise-db (text), Everkinetic, Open Exercise Illustrations, and wger contributors. Sketch animations by SokKyaMal.",
        "sources": list(SOURCES.values()),
        "coverage": {
            "total": len(exercises),
            "video": video_n,
            "imageLoop": loop_n,
            "image": image_n,
            "none": none_n,
            "showcase": showcase_n,
            "plannerReady": len(full),
        },
    })

    out = {
        "meta": meta,
        "enumLabels": enum_labels,
        "muscles": muscles_out,
        "equipment": equipment_out,
        "relationTargets": existing.get("relationTargets"),
        "exercises": exercises,
        "similar": similar,
        "insights": insights,
        "inventory": inventory,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print("wrote", OUT, "bytes", OUT.stat().st_size)
    print("total", len(exercises), "full", len(full))
    print("video", video_n, "(local", local_video_n, ")", "loops", loop_n, "stills", image_n, "none", none_n, "showcase", showcase_n)
    print("clusters from cands", len(cands), "->", len(clusters))
    print("origins in catalog:")
    for key in SOURCES:
        n = sum(1 for e in exercises if any(s.get("id") == key or s.get("id") == SOURCES[key]["id"] for s in e.get("sources") or []))
        print(" ", key, n)


if __name__ == "__main__":
    build()
