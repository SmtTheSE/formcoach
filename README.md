# FormCoach

A static exercise library and **rule-based** workout planner built on the [RepDB](https://repdb.co) 30-exercise preview pack. Dark-first dashboard UI, official (recompressed) WebP animations, and an honest look at what a 30-row sample can and cannot do.

**Live site:** https://smtthese.github.io/formcoach/

**Kaggle notebook:** [FormCoach: Exercise EDA + Smart Workout Planner](https://www.kaggle.com/code/sittminthar/formcoach-exercise-eda-smart-workout-planner)

![FormCoach library](docs/preview/library.png)

![Card grid](docs/preview/library-cards.png)

![Planner](docs/preview/planner.png)

![Insights](docs/preview/insights.png)

## Features

- **Exercise library** — table and card views, search, and filters for muscle, equipment, category, and level. Male/female artwork toggle. Animations lazy-load on hover; stills only when the user prefers reduced motion.
- **Detail drawer** — muscles worked, equipment, MET, instructions and tips in English, German, Spanish, and French, official relation edges (most point *outside* this preview), and precomputed TF-IDF neighbours.
- **Smart Workout Planner** — goal, equipment preset, days per week, and minutes per session produce a weekly plan with the same rule-based logic as the notebook. Swap a movement, share the plan as a URL, or print / save as PDF.
- **Insights** — catalog-vs-preview coverage, muscle gaps, equipment mix, and other figures computed from the shipped JSON only. No invented fields.
- **About** — dataset credit, licence, and links.

## What’s in the data

This is a **30-exercise preview of a 708-exercise catalog** (4.2%). All 30 have male and female stills plus motion clips. 26 of 30 are strength work; there is no advanced row; Olympic and plyometrics are absent; hamstrings never appear as a primary target; 60 of 62 official relation edges point outside the pack.

## Architecture

```mermaid
flowchart LR
  subgraph source [RepDB preview pack]
    JSON[preview.json + catalog manifest]
    ART[Official WebP stills and animations]
  end
  subgraph build [Build]
    PREP[prepare-data.py<br/>clean JSON, TF-IDF, compress assets]
    VITE[Vite + React + TypeScript]
    TEST[Vitest planner rules]
  end
  subgraph site [GitHub Pages]
    LIB[Library]
    PLAN[Planner]
    INS[Insights]
    ABOUT[About]
  end
  JSON --> PREP
  ART --> PREP
  PREP --> VITE
  VITE --> TEST
  VITE --> LIB
  VITE --> PLAN
  VITE --> INS
  VITE --> ABOUT
```

The site is fully static. `HashRouter` keeps client routes working on GitHub Pages under the `/formcoach/` base path. A GitHub Actions workflow runs lint, unit tests, and the production build, then deploys with `actions/deploy-pages`.

## Data pipeline

```bash
python3 scripts/prepare-data.py
```

Reads the local RepDB preview pack, writes `public/data/app-data.json` (exercises, multilingual text, lookups, insights, TF-IDF neighbours), and recompresses artwork into `public/assets/` (320px animations, 512px stills, no MP4s). Original animations are ~200 MB; the web set is about 17 MB.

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

This project is not affiliated with Supabase. The interface is only *inspired* by a dark, compact dashboard — no Supabase marks are used.
