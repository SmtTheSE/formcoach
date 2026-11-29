# FormCoach

<img src="docs/logo-lockup.png" alt="FormCoach" width="400" />

A static exercise library and **rule-based** workout planner built on the [RepDB](https://repdb.co) catalog. The app loads **every named row the dataset ships** (708), and the 30 fully described exercises that include official form footage.

**Live site:** https://smtthese.github.io/formcoach/

**Kaggle notebook:** [FormCoach: Exercise EDA + Smart Workout Planner](https://www.kaggle.com/code/sittminthar/formcoach-exercise-eda-smart-workout-planner)

## Features

- **Library** — all 708 catalog rows in a sortable table or card grid. Search, category, and a “Has footage” filter. The 30 full records open a detail panel with instructions and motion; manifest-only rows show a “Preview not included” state (name and category only — no invented fields).
- **Motion** — 960×960 H.264 clips transcoded from the official animated WebP (CRF 18), with 1024×1024 stills as posters. Clips lazy-load through IntersectionObserver and pause off-screen. Reduced-motion users get stills. Table cells use 2× WebP thumbs.
- **Planner** — a form on the left and a weekly board on the right. It programs only the 30 fully described exercises. Swap a movement, share the plan as a URL, or print it.
- **Dataset** — raw-file row counts vs what the app loaded, plus integrity checks that they match.
- **Insights** — catalog-vs-preview coverage computed from the shipped JSON.
- **About** — dataset credit, CC BY-NC 4.0 licence, and planner limits.

## What’s in the data

| Source | Rows in the download | Rows in the app |
| --- | ---: | ---: |
| `exercise-list.json` catalog manifest | 708 | 708 |
| `preview.json` fully described exercises | 30 | 30 |
| Muscle lookups | 27 | 27 |
| Equipment lookups | 20 | 20 |

The manifest lists slug, multilingual name, and category only. A Dataset page in the app repeats these counts and the checks.

Official 960×960 animated WebP sources are ~215 MB, so they are transcoded rather than copied. Official 512×512 GIFs (~171 MB) are duplicates of the MP4 exports and are not shipped. A muscle-heatmap demo and notebook screenshots in the download are inventory-listed, not packaged as exercise rows.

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
python3 scripts/prepare-data.py
```

Writes `public/data/app-data.json` (708 exercises, lookups, insights, inventory, TF-IDF neighbours for the 30), copies 1024px stills and lookup art at native resolution, builds 2× thumbs, and encodes 960px H.264 clips when the set stays under the repository budget.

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

**Exercise data & images: RepDB (https://repdb.co)**

The data and artwork are [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Non-commercial only. See `NOTICE.md`.

The FormCoach source code is MIT-licensed (see `LICENSE`). The MIT grant does not apply to the RepDB material.

This project is not affiliated with Supabase. The interface is only *inspired* by a compact product dashboard — no Supabase marks are used.
