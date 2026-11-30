# Notices

## SokKyaMal muscle map (original work, MIT)

The anatomical front/back muscle map (`src/components/MuscleMap.tsx`) and the
social image (`public/og.png`, built around a CC0 studio render) were created for
this project.

## Commercial-use policy

Only sources whose licence permits commercial use are inputs to the catalog
build (`scripts/fetch-sources.py` → `scripts/merge-catalog.py`). The build exits
without writing if any row or media item carries a non-commercial (NC) licence.
CC BY and CC BY-SA items must keep their attribution; CC BY-SA items must be
shared alike if adapted.

## free-exercise-db text (Unlicense)

Names, instructions, muscles, equipment, and level from
[yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db)
are dedicated to the public domain under the [Unlicense](https://unlicense.org/).

**Photographs in that repository are not used.** The maintainer has said they do
not know the origin of the images and cannot grant a licence
(https://github.com/yuhonas/free-exercise-db/issues/2).

## Everkinetic illustrations (CC BY-SA 4.0)

Start and end illustrations are from [everkinetic/data](https://github.com/everkinetic/data),
licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Credit: Everkinetic (Greg Priday). Currently used for exercise text only; its illustrations are not shown.
Changes: none. The app may crossfade the two official frames in the browser;
no derivative image or video file is shipped. ShareAlike applies to adaptations
of the artwork, not to the SokKyaMal application code.

## Open Exercise Illustrations (CC0 1.0)

The studio-render frames the catalog uses are self-hosted as resized WebP copies in `public/media/oi/` (CC0 permits copying and modification).


Start/end WebP frames from
[hitmanrepo/open-exercise-illustrations](https://github.com/hitmanrepo/open-exercise-illustrations)
are released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
They are AI-generated and are not coaching or medical advice.

## wger Workout Manager (Creative Commons, per item)

Exercise text, images, and videos come from the public wger API
(https://wger.de/api/v2/). Each item carries its own licence, most often
CC BY-SA 4.0, and sometimes CC BY-SA 3.0, CC BY 4.0, or CC0 1.0.
Author and licence are stored on the exercise row. Exercise **videos** are
self-hosted in `public/media/video/` as adapted copies (re-encoded, trimmed to
10 s, resized, audio removed); each keeps its author credit and original URL,
and the adapted clips are shared under the same CC BY-SA 4.0 licence. Reference
photos are linked from wger.de. Application code for wger itself is AGPL and is
not used here.

## Wikimedia Commons (hand-approved, per file)

Hand-approved files are listed in `scripts/wikimedia-approved.json` with their
title, page, author and licence. These currently include short exercise
demonstration videos by **FitnessScape** (CC BY 3.0,
https://creativecommons.org/licenses/by/3.0/), front-crawl swimming clips by
**It is a wonderful world** (CC BY-SA 4.0,
https://creativecommons.org/licenses/by-sa/4.0/; the adapted copies stay
CC BY-SA 4.0) and a diaphragmatic-breathing animation by **Girabbit85** (CC0),
all from Wikimedia Commons. They are
self-hosted in `public/media/video/` as adapted copies (re-encoded, resized,
audio removed); each row credits the author, links the Commons file page and
notes the changes. Files with a pending deletion or licence review on Commons
are not used.

## Not included

No non-commercial (CC BY-NC) dataset, image, or video is included.
ExerciseDB / AscendAPI media is not used. Its terms forbid caching, bulk
download, and redistribution (https://edb-docs.up.railway.app/docs/api-terms-of-use).
