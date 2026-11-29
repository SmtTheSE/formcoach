# FormCoach

<img src="docs/logo-lockup.png" alt="FormCoach" width="400" />

A static exercise library and **rule-based** workout planner. The catalog is a merge of openly licensed sources: [RepDB](https://repdb.co) (708 names and 30 official animated clips, CC BY-NC 4.0), [free-exercise-db](https://github.com/yuhonas/free-exercise-db) text (Unlicense), [Everkinetic](https://github.com/everkinetic/data) illustrations (CC BY-SA 4.0), [Open Exercise Illustrations](https://github.com/hitmanrepo/open-exercise-illustrations) (CC0), and [wger](https://wger.de) (per-item Creative Commons). ExerciseDB and paid APIs are not used.

**Live site:** https://smtthese.github.io/formcoach/

**Kaggle notebook:** [FormCoach: Exercise EDA + Smart Workout Planner](https://www.kaggle.com/code/sittminthar/formcoach-exercise-eda-smart-workout-planner)

## Features

- **Library** — the merged catalog in a virtualized sortable table or a virtualized 2-column mobile grid. The default view is the 917 rows that have a visual; a **Show all (2,658)** toggle (persisted as `?show=all` in the URL) reveals the rest. Search is ranked (exact and prefix first). Filter by muscle, equipment, and whether a row has a showcase.
- **Showcases** — official RepDB 960×960 H.264 clips where we have them; otherwise start/end illustration loops (CSS crossfade) or stills from Everkinetic, Open Exercise Illustrations, or wger, lazy-loaded from jsDelivr or wger. Videos autoplay (muted, looping) when on screen; start/end loops crossfade about every 0.9s. A Motion toggle (on by default) can pause them; reduced-motion is honoured unless the toggle is turned on. Still-image rows are labelled and sorted after animated ones. Failed images never show a broken-image icon. Detail-drawer media loads eagerly.
- **Planner** — programs every planner-ready row (equipment and muscles present), not only the original 30, and prefers exercises that have a visual. Swap a movement, share the plan as a URL, or print it.
- **Dataset & Credits** — source counts, licences, and the rows we refused to import (undocumented free-exercise-db photographs; ExerciseDB terms forbid redistribution).
- **Insights** — coverage computed from the merged JSON (video, loop, still, none).

## What’s in the data

Coverage of the current merged build (also shown on the Credits page):

| | Count |
| --- | ---: |
| Unique exercises after name matching | 2,658 |
| With a licensed showcase | 917 |
| Video (30 local RepDB + linked wger clips) | 120 |
| Start/end image loops | 575 |
| Still image only | 222 |
| No licensed visual | 1,741 |
| Planner-ready (equipment + muscles) | 1,152 |

All 708 original RepDB ids are kept. Media from Everkinetic, Open Exercise Illustrations, and wger is **linked** (jsDelivr or wger.de), not copied into the repo, so the repository stays well under 300 MB. Official RepDB 960×960 clips remain vendored.

Rebuild the merge with `python3 scripts/merge-catalog.py` (expects cached source JSON under `/tmp/ex-sources` and the RepDB seed at `scripts/cache/repdb-app-data.json`).

## Architecture

```mermaid
flowchart LR
  subgraph source [RepDB download]
    MAN[exercise-list.json — 708 names]
    JSON[preview.json — 30 full records]
    ART[Official WebP stills and 960px animations]
  end
  subgraph build [Build]
    PREP[prepare-data.py]
    VITE[Vite + React + TypeScript]
    TEST[Vitest planner rules]
  end
  subgraph site [GitHub Pages]
    LIB[Library]
    PLAN[Planner]
    DATA[Dataset]
    INS[Insights]
    ABOUT[About]
  end
  MAN --> PREP
  JSON --> PREP
  ART --> PREP
  PREP --> VITE
  VITE --> TEST
  VITE --> LIB
  VITE --> PLAN
  VITE --> DATA
  VITE --> INS
  VITE --> ABOUT
```

The site is fully static. `HashRouter` keeps client routes working on GitHub Pages under `/formcoach/`. A GitHub Actions workflow runs lint, unit tests, and the production build, then deploys with `actions/deploy-pages`.

## Data pipeline

```bash
python3 scripts/prepare-data.py   # original RepDB pack → scripts/cache/repdb-app-data.json (first import)
python3 scripts/merge-catalog.py  # merge open sources into public/data/app-data.json
python3 scripts/build-preview.py  # first-paint slice → public/data/app-data-preview.json
python3 scripts/check-media.py    # HEAD/GET every remote URL; repair or drop failures
```

## How to run

```bash
npm install
npm run dev          # Vite dev server
npm test             # planner unit tests
npm run lint
npm run build        # output in dist/ with base /formcoach/
npm run preview
```

Requires Node 22+. Everything used here is free: no paid APIs, no paid GitHub features beyond public Pages.

## Licence and credit

See **Credits** on the site and `NOTICE.md` for the full list.

- FormCoach source code: MIT (`LICENSE`). The MIT grant does not cover third-party exercise media.
- RepDB footage and the original 30 detailed records: [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), non-commercial.
- free-exercise-db **text**: Unlicense. Its photographs are not used.
- Everkinetic illustrations: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Attribution required; adaptations of the artwork must stay CC BY-SA.
- Open Exercise Illustrations: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- wger: Creative Commons **per item** (usually CC BY-SA 4.0). Attribution and share-alike as marked on the row.

This project is not affiliated with Supabase. The interface is only *inspired* by a compact product dashboard — no Supabase marks are used.
