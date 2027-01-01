# genuary

Sketches for [Genuary](https://genuary.art/), published at [genuary.eberhardt.ca](https://genuary.eberhardt.ca/) as a static site on Vercel.

## Adding a sketch

Put it in its own folder with an `index.html`. For 2027, that is `2027/ai/day-01-short-theme/`. The next deployment adds it to the gallery page, with nothing to register.

- A day can hold several ideas, each in a folder inside the day's folder. The gallery shows one entry for the day. See [2027/ai/shared](2027/ai/shared/README.md).
- The gallery uses the page's `<title>` as the sketch's name.
- Add a `preview.png` to give it a thumbnail.
- Files shared between sketches can live in any folder beside them, such as `2027/ai/shared/`.
- Add the shared save control, described in [2027/ai/shared](2027/ai/shared/README.md), so viewers can save pieces. They are listed at `/pieces/`.

Sketches in a folder named `test` are published but not listed in the gallery.

The top-level `scripts/` and `api/` folders are not published as pages.

## Building locally

`npm run build` writes the site to `dist/`. It needs Node 20 or later and has no dependencies.
