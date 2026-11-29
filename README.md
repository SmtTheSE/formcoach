# SokKyaMal

> Launch status and owner to-dos: [docs/LAUNCH.md](docs/LAUNCH.md)

<img src="docs/logo-lockup.png" alt="SokKyaMal" width="400" />

An exercise library and **rule-based** workout planner. Every exercise is shown as a **SokKyaMal sketch**: an original figure animation generated in the browser from joint-angle key poses, with the working limbs highlighted. Exercise text comes from openly licensed sources that all allow commercial use: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) text (Unlicense), [Everkinetic](https://github.com/everkinetic/data) (CC BY-SA 4.0), [Open Exercise Illustrations](https://github.com/hitmanrepo/open-exercise-illustrations) (CC0), and [wger](https://wger.de) (per-item Creative Commons, no NC items). No non-commercial dataset, ExerciseDB, or paid API is used.

## Features

- **Library** — the merged catalog in a virtualized sortable table or a 2-column mobile grid. The default view is the 916 fully detailed rows (muscles + equipment); **Show all (2,243)** (persisted as `?show=all`) reveals the rest. Search is ranked (exact and prefix first). Filter by muscle, equipment, category, and level.
- **SokKyaMal sketches** — flat-style animated illustrations (shaped body, clothing, shoes, face; male and female figures) with the exercise's primary and secondary muscles highlighted on the body, and a faint ghost of the end position in the detail view. 36 motion templates (squat, hinge, bench, pull-up, row, curl, lunge, plank, …) mapped from each exercise's name, pattern, and equipment, with props (barbell, dumbbell, kettlebell, cable, band) and scenery (bench, bar, seat). One shared `requestAnimationFrame` loop drives every visible sketch; off-screen sketches stop. Light/dark themes and a Motion toggle that respects reduced-motion. All templates can be reviewed at `#/sketches`.
- **Realistic visuals first** — exercises with an Open Exercise Illustrations studio render (CC0, 416 rows) show it as a start/end loop; wger photos and clips are kept as an optional, credited reference in the detail view.
- **3D demonstrations** — every other exercise is played on a 3D studio mannequin (grey figure, charcoal shorts, dark studio, matching the CC0 renders) (Quaternius Universal Base Characters, CC0) posed by the same 36 templates: hinge-based limb posing on the measured rig axes, grips per exercise (overhand, underhand, neutral, flat), finger curl, two-point floor contact, muscle regions tinted from each exercise's primary/secondary muscles, and studio-lit equipment. One shared WebGL renderer paints every visible card; three.js is lazy-loaded. The SVG sketch is the fallback.
- **Muscle map** — original front/back body map that highlights primary and secondary muscles in the detail drawer.
- **Reference media (optional)** — where an openly licensed photo or clip exists, the drawer offers it in a collapsed "Reference" panel with its credit and licence. It is never the primary visual.
- **Planner** — programs every planner-ready row. Swap a movement, share the plan as a URL, or print it.
- **Dataset, Credits, Insights** — source counts, licences, build checks, and coverage charts.

## What's in the data

| | Count |
| --- | ---: |
| Unique exercises after name matching | 2,243 |
| With a SokKyaMal sketch | 2,243 |
| Planner-ready (equipment + muscles) | 916 |
| Optional reference media (video / loop / still) | 92 / 373 / 223 |

Reference media is **linked** (jsDelivr or wger.de), not copied into the repo.

## Data pipeline

```bash
python3 scripts/fetch-sources.py /tmp/ex-sources                          # download open sources (pinned commits + wger API)
FORMCOACH_SOURCES=/tmp/ex-sources python3 scripts/merge-catalog.py        # merge → public/data/app-data.json
python3 scripts/build-preview.py                                          # first-paint slice → public/data/app-data-preview.json
python3 scripts/check-media.py                                            # HEAD/GET every remote URL; repair or drop failures
```

### Wikimedia Commons (optional, review-first)

```bash
python3 scripts/fetch-wikimedia.py --limit 50   # search Commons for rows without a studio render
open scripts/cache/wikimedia-review.html        # look at the candidates
# copy good lines into scripts/wikimedia-approved.json, e.g. {"goblet-squat": "File:Goblet squat.jpg"}
FORMCOACH_SOURCES=/tmp/ex-sources python3 scripts/merge-catalog.py && python3 scripts/build-preview.py
```

Only CC0, public-domain, CC BY and CC BY-SA files are kept (NC/ND dropped); a file must match the exercise name in its title and sit in a fitness context. Approved images show in the drawer's credited Reference panel. Commons rate-limits automated search, so the scraper backs off (Retry-After) and resumes from its cache.

`merge-catalog.py` exits without writing if any row or media item carries a non-commercial (NC) licence, and the Dataset page shows that check.

## How to run

```bash
npm install
npm run dev          # Vite dev server
npm test             # planner, search, and sketch unit tests
npm run lint
npm run build        # output in dist/ with base /formcoach/
npm run preview
```

Requires Node 22+.

## Licence and credit

See **Credits** on the site and `NOTICE.md` for the full list.

- SokKyaMal source code, sketch engine and poses, and muscle map: MIT (`LICENSE`).
- free-exercise-db **text**: Unlicense. Its photographs are not used.
- Everkinetic illustrations: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Attribution required; adaptations of the artwork must stay CC BY-SA.
- Open Exercise Illustrations: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- wger: Creative Commons **per item** (CC BY-SA 4.0, CC BY-SA 3.0, CC BY 4.0, or CC0). Attribution and share-alike as marked on the row.
