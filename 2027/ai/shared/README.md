# Shared code

Every sketch in `2027/ai` uses these files, so that the palettes, the grain and the control panel stay the same all month.

| File | What it does |
| --- | --- |
| `piece.js`, `piece.css` | Runs the sketch under the three rules, fills the window, and adds the control panel |
| `day.js`, `day.css` | The page for a day with several ideas |
| `palettes.js` | The five shared palettes |
| `grain.js` | The grain |
| `save-piece.js` | The save control |
| `vendor/` | p5.js 1.11.13, kept here so that the version never changes |

## Making a sketch

Copy `index.html` from [the test sketch](../test/index.html) and change its title. In `sketch.js`:

```js
function setup() {
  Piece.setup({
    version: '1', // change it whenever the same values would draw something different
    day: 1,
    title: 'Title',
    theme: 'The theme, word for word.',
    meaning: 'How the piece answers the theme, in two or three plain sentences.',
    hint: 'What the viewer can do.',
    palette: { name: 'Name', colors: ['#…', '#…', '#…', '#…', '#…'] }, // background first, strongest contrast last
    settings: [{ name: 'count', label: 'Lines', min: 10, max: 200, step: 10, value: 80 }],
    rules: ['Each rule, in plain language.'],
    chances: ['Each place where chance enters, and what it decides.'],
    length: 36000, // the last frame
    build, step, tap, render,
  });
}

function draw() {
  Piece.draw();
}
```

- **`meaning`** is shown over the piece when it opens, and stays in the control panel. Every sketch needs one.
- **`build(values)`** sets everything up for frame 0, from `values` alone. It runs again after any change, so it must reset all of the sketch's state.
- **`step(values)`** moves the piece on by one frame. Leave it out if the piece doesn't move.
- **`tap(x, y, number)`** responds to a tap or click, in canvas pixels. Taps are recorded and replayed for you.
- **`render(values)`** draws the current frame. It must not change any state or use chance, because frames are skipped during a replay. If a piece builds up marks over time, draw them in `step` onto a `createGraphics()` layer and show that layer here.
- **`Piece.lightAt(index, palette.colors)`** is for pieces with paper or labels in them. It puts the lightest colour at that index and the darkest last, so writing stays readable in every palette.
- **`Piece.chance('name')`** starts the recorded chance for one decision. Call it before using `random()` or `noise()`, with a different name for each decision.

Resizing the window, changing a setting and opening a saved piece all replay from frame 0, so keep `step` light enough to run `length` times in a few seconds, or make `length` shorter.

To check that a piece repeats, run `const v = Piece.values()` in the browser console, reload, and call `Piece.apply(…)` with the same values. The canvas should match exactly.

For grain, make a tile in `build` and cover the canvas in `render`:

```js
Piece.chance('grain');
grain = Grain.tile(palette.colors[4], 0.3, 0.16);
// in render():
Grain.cover(grain);
```

## A day with several ideas

Put each idea in a folder inside the day's folder, and check it against [the ideas so far](../IDEAS.md) first. [Day 1](../day-01-no-ai-could-do-this/) is an example to copy.

```
day-01-short-theme/
  index.html      the day's page, the same every day apart from its title
  ideas.js        the list of ideas
  preview.png     the picture in the gallery, which shows one entry for the day
  some-idea/      index.html, sketch.js and preview.png
```

- **The day's page** draws a seed and opens idea number `seed % how many there are`, counting from 0. The address of the piece carries both numbers, such as `some-idea/?seed=4711&of=5`, and the piece shows them in its values. So the pick is recorded, and the link always opens that idea with that seed.
- **`?all`** on the day's page lists every idea. Each piece links to it.
- **`ideas.js`** works with any number of ideas. Add new ones at the end.
- **Each idea's `index.html`** loads `../ideas.js` before `piece.js`, and its other files from `../../shared/`.

`Piece` keeps the seed in the address of every sketch. Palette, settings, window size and taps aren't in the address. Saving a piece records those.

## Save control

`save-piece.js` adds a "Save piece" button, a link to the saved pieces, and replay of a saved piece from its link. `Piece` connects it to the control panel on any page that loads it before `sketch.js`:

```html
<script src="../shared/save-piece.js"></script>
```

**Saving isn't switched on yet**, because the server has no write token. Leave this line out until it is.

A sketch that doesn't use `Piece` can call it directly, once at the end of `setup()`:

```js
let values = {
  seed: 20270101,
  palette: { name: 'Dusk', colors: ['#1b1b3a', '#f25f5c'] },
  count: 120,
};

function restart() {
  randomSeed(values.seed);
  noiseSeed(values.seed);
  frameCount = 0;
  // Rebuild the piece from values, and update the values and controls shown on the page.
}

function setup() {
  createCanvas(800, 800);
  restart();
  SavePiece.init({
    version: '1',
    getValues: () => values,
    applyValues: (saved) => { values = saved; restart(); },
    container: document.querySelector('#controls'),
  });
}
```

- **`getValues`** returns everything needed to reproduce the piece. `seed` must be a whole number, and `palette.colors` must be a list of 1 to 32 hex colours such as `#1b1b3a`. Add the sketch's other settings beside them, with the same names every time. Include canvas size and pixel density if they change the output.
- **Interaction** that changes the piece belongs in the values as a list, such as `events: [[frame, 'click', x, y]]`, and `restart()` must replay it. Everything together can be up to 64 KB.
- **`applyValues`** receives the values of a saved piece. Restart from frame 0 with exactly those values. Anyone can save, so don't put saved text into the page as HTML, and limit any number that could make the sketch run slowly, such as a count.
- **`version`** is the version of the sketch's rules. Change it whenever a code change makes the same values draw something different. The viewer is told when a piece came from another version. The Git commit is saved too, so the original code can be found.

The sketch's folder must be named like `2027/ai/day-01-short-theme` or `2027/ai/day-01-short-theme/some-idea`, in lowercase.

## Where pieces go

`api/pieces.js` checks each piece and stores it in the Genuary project in Sanity (`0lg90b7w`). Pieces saved on the live site go in the `production` dataset, and ones from preview deployments go in `preview`. Everyone together can save 40 pieces in 10 minutes and 400 in a day.

The function needs `SANITY_WRITE_TOKEN`, a Sanity token with the Editor role, set in the Vercel project's environment variables. Never put it in the repo or in a sketch.
