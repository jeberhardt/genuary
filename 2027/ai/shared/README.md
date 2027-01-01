# Save control

`save-piece.js` adds a "Save piece" button, a link to the saved pieces, and replay of a saved piece from its link. Every sketch uses it.

Load it before the sketch, then call it once at the end of `setup()`:

```html
<script src="../shared/save-piece.js"></script>
<script src="sketch.js"></script>
```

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

The sketch's folder must be named like `2027/ai/day-01-short-theme`, in lowercase.

## Where pieces go

`api/pieces.js` checks each piece and stores it in the Genuary project in Sanity (`0lg90b7w`). Pieces saved on the live site go in the `production` dataset, and ones from preview deployments go in `preview`. Everyone together can save 40 pieces in 10 minutes and 400 in a day.

The function needs `SANITY_WRITE_TOKEN`, a Sanity token with the Editor role, set in the Vercel project's environment variables. Never put it in the repo or in a sketch.
