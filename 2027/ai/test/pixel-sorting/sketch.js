// Cloudbinding. Genuary 2027, day 15: "Pixel sorting."
// An ikat cloth whose pixels sort themselves along its threads, then find their way home.
//
// Each pixel is one whole number: its home row in the upper half, its place in the dye order in the
// lower half. Sorting by the lower half melts the pattern, and sorting by the upper half restores it.
// Movement only compares and swaps whole numbers, so it is the same in every browser.

const BUNDLE = 3; // threads dyed together
const GROW = 110; // frames an opening takes to open
const SHRINK = 200; // and to close
const TAP_LIFE = 900;
const LENGTH = 18000;
const [WOVEN, DOWN, UP] = [0, 1, 2]; // what a pixel is doing: going home, or sorting one way or the other

let cell; // device pixels across one pixel of the cloth
let cols;
let rows;
let panelWidth;
let pixels; // the cloth, one thread after another
let modes; // what each place in the cloth is doing
let slack; // how far each thread runs past the edge of an opening
let still; // passes since each thread last changed
let openings;
let passes;
let toneColors; // the colour of every place in the dye order
let picture;
let pictureData;
let weave;
let grain;

function setup() {
  Piece.setup({
    version: '1',
    day: 15,
    title: 'Cloudbinding',
    theme: 'Pixel sorting.',
    hint: 'Tap the cloth to melt its pattern there. Tap a melted place to mend it.',
    palette: { name: 'Dye Bath', colors: ['#E6EBCB', '#F4A62A', '#D4214F', '#5B2A86', '#0F2A2E'] },
    // Passes come in pairs. With an odd number, pixels passing each other would flicker in every frame.
    settings: [
      { name: 'threads', label: 'Fineness of the cloth', min: 120, max: 280, step: 20, value: 200 },
      { name: 'openings', label: 'Melted places at once', min: 0, max: 10, step: 1, value: 4 },
      { name: 'passes', label: 'Sorting passes in each frame', min: 2, max: 6, step: 2, value: 2 },
    ],
    rules: [
      'The cloth is an ikat, called abrbandi or “cloud binding” in Central Asia. Bundles of lengthwise threads are bound and dyed before weaving, and the pattern mirrors itself along them. The threads never line up perfectly, so its edges blur. The motifs here are original, built around the ram’s horns of older cloths. More about the craft: asianartnewspaper.com/central-asian-ikats',
      'Each column of pixels is one thread. A pixel can move only along its own thread, by swapping places with the pixel next to it. None is ever added, lost or recoloured.',
      'Melted places open and close across the cloth. Inside one, neighbours swap if they are out of dye order, which follows the palette from first colour to last.',
      'Everywhere else, neighbours swap if they are out of their woven order, so the pattern puts itself back together.',
      'The mathematics is odd-even transposition sort. Odd pairs compare, then even pairs, over and over. However mixed up a thread of n pixels is, n passes are always enough to sort it.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Pattern: the motif in each panel, its proportions and its dye colours.',
      'Binding: how far each bundle and each thread slips, which blurs the edges.',
      'Dye: the small differences in depth of colour along each thread.',
      'Openings: where and when the cloth melts, how large each place is, and which way its threads sort.',
      'Tapped openings: the size and sorting direction of each one you make.',
      'Grain: the specks over the cloth.',
    ],
    length: LENGTH,
    build,
    step,
    tap,
    render,
  });
}

function draw() {
  Piece.draw();
}

// ---- Building ---------------------------------------------------------------------------------

function build({ width: w, height: h, pixelDensity: density, settings, palette }) {
  // Whole device pixels keep every thread the same width.
  cell = Math.max(1, Math.round((Math.sqrt(w * h) * density) / settings.threads));
  cols = Math.ceil((w * density) / cell);
  rows = Math.ceil((h * density) / cell);
  panelWidth = 2 * Math.round(settings.threads / 7.2) + 1;
  passes = 0;
  modes = new Uint8Array(cols * rows);
  still = new Uint8Array(cols);

  dyeCloth();

  Piece.chance('openings');
  slack = Float32Array.from({ length: cols }, () => random(-1, 1) * random());
  openings = [];
  const life = 1100;
  const start = random(1);
  for (let i = 0; settings.openings && i < (LENGTH / life) * settings.openings; i += 1) {
    const born = Math.round(50 + (i * life) / settings.openings);
    // Golden-ratio steps keep each opening well away from the ones before it.
    const across = (start + i * 0.618034) % 1;
    openings.push(makeOpening(across * cols, random(0.1, 0.9) * rows, born, life + random(-150, 150)));
  }

  toneColors = mixTones(palette.colors);
  picture = document.createElement('canvas');
  picture.width = cols;
  picture.height = rows;
  pictureData = picture.getContext('2d').createImageData(cols, rows);
  weave = weaveTile(palette.colors);
  Piece.chance('grain');
  grain = Grain.tile(palette.colors[4], 0.3, 0.16);
}

function makeOpening(x, y, born, life) {
  return {
    x,
    y,
    halfWidth: panelWidth * random(0.45, 1.25),
    halfHeight: rows * random(0.18, 0.42),
    way: floor(random(4)), // down, up, alternating strips, or both ways from the middle
    strip: BUNDLE * floor(random(2, 5)),
    born,
    closes: born + Math.round(life) - SHRINK,
  };
}

// Weaves the pattern into `pixels`, with every pixel at home.
function dyeCloth() {
  Piece.chance('pattern');
  const inks = shuffle([0, 1, 2, 3, 4]);
  const designs = [0, 1].map((i) => makeDesign(i ? [inks[2], inks[0], inks[4], inks[1], inks[3]] : inks));
  const repeat = Math.round(panelWidth * random(1.5, 1.95)); // the distance between mirror lines, doubled
  const shift = random(repeat);
  const left = Math.floor(cols / 2 - panelWidth / 2); // a panel sits in the middle of the cloth

  Piece.chance('binding');
  const bundleSlips = [];
  const threadSlips = [];
  for (let i = 0; i < cols; i += 1) {
    if (i % BUNDLE === 0) bundleSlips.push(wander(26, 2.6));
    threadSlips.push(wander(14, 1.7));
  }

  Piece.chance('dye');
  pixels = new Uint32Array(cols * rows);
  for (let x = 0; x < cols; x += 1) {
    const panel = Math.floor((x - left) / panelWidth);
    const kind = Math.abs(panel) % 2;
    const inPanel = x - left - panel * panelWidth;
    const middle = (panelWidth - 1) / 2;
    const across = Math.round(Math.abs(inPanel - middle) / BUNDLE) * BUNDLE / middle;
    const bundle = bundleSlips[Math.floor(x / BUNDLE)];
    const depth = wander(22, 0.3);
    const fleck = wander(3, 0.22);
    for (let y = 0; y < rows; y += 1) {
      const along = y + shift + bundle[y] + threadSlips[x][y] + (kind * repeat) / 2;
      const turn = (along / repeat) % 1;
      const color = designs[kind](Math.min(1, across), Math.abs(turn * 2 - 1));
      const tone = Math.min(0.999, Math.max(0, 0.5 + depth[y] + fleck[y] + random(-0.12, 0.12)));
      pixels[x * rows + y] = ((y << 16) | (color * 256 + Math.floor(tone * 256))) >>> 0;
    }
  }
}

// A value for each row that drifts between random points, `gap` rows apart.
function wander(gap, size) {
  const values = new Float32Array(rows);
  let from = random(-size, size);
  let to = random(-size, size);
  for (let y = 0; y < rows; y += 1) {
    const t = (y % gap) / gap;
    if (y && y % gap === 0) {
      from = to;
      to = random(-size, size);
    }
    values[y] = from + (to - from) * t;
  }
  return values;
}

// Returns a function that gives the colour of a place in a panel. `x` runs from the middle of the
// panel to its edge and `y` from the middle of the motif to the mirror line, both from 0 to 1.
function makeDesign([ground, rim, body, heart, accent]) {
  const pointed = random() < 0.5;
  const size = random(0.66, 0.74);
  const wide = random(0.88, 0.98);
  const horn = random(0.27, 0.33);
  const teeth = floor(random(3, 6));
  const almond = random() < 0.5;
  const shape = (x, y) => (pointed ? x + y : Math.sqrt(x * x + y * y * (0.55 + 0.45 * y)));
  const wave = (t) => Math.abs((t % 1) * 2 - 1);

  return (x, y) => {
    const d = shape(x / wide, y / size);
    if (d < 1) {
      if (d > 0.87) return rim;
      if (d > 0.77) return ground;
      if (d > 0.5) {
        // Small drops ride in the body, on a ring around the heart.
        const drop = Math.abs(x - 0.33) * 1.5 + Math.abs(y - 0.29) * 2.4;
        return drop < 0.26 ? accent : body;
      }
      if (d > 0.42) return ground;
      if (almond ? x * 2.6 + y * 1.5 < 0.24 : x < 0.1 && y < 0.17) return rim;
      return d > 0.28 ? heart : accent;
    }
    // Ram's horns grow from a stem where two motifs meet, and curl back towards it.
    const fromMirror = (1 - y) * 1.75;
    const curl = Math.sqrt((x - 0.42) ** 2 + (fromMirror - horn) ** 2);
    if (x < 0.1 || (x < 0.42 && fromMirror < 0.13)) return rim;
    if (curl < horn && curl > horn - 0.13 && (x > 0.42 || fromMirror < horn)) return rim;
    if (curl < horn - 0.17) return accent;
    // Combs line the edges of the panel.
    if (x > 1 - 0.22 * wave(y * teeth)) return heart;
    return ground;
  };
}

// Blends each colour slightly towards its neighbours in the palette, so a sorted thread is a smooth ramp.
function mixTones(colors) {
  const rgb = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const tones = new Uint32Array(5 * 256);
  for (let i = 0; i < tones.length; i += 1) {
    const color = i >> 8;
    const lean = ((i & 255) / 255 - 0.5) * 0.9;
    const other = rgb[Math.min(4, Math.max(0, color + Math.sign(lean)))];
    const [r, g, b] = rgb[color].map((n, k) => Math.round(n + (other[k] - n) * Math.abs(lean)));
    tones[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return tones;
}

// One over-and-under of the weave: a shadow beside each thread and a faint rib across it.
function weaveTile(colors) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = cell * 2;
  const ctx = tile.getContext('2d');
  const line = Math.max(1, Math.round(cell / 5));
  const box = (color, alpha, ...at) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(...at);
  };
  for (const i of [0, 1]) {
    box(colors[4], 0.24, (i + 1) * cell - line, 0, line, cell * 2);
    box(colors[0], 0.13, i * cell, 0, line, cell * 2);
    box(colors[4], 0.2, i * cell, (i + 1) * cell - line, cell, line);
  }
  return tile;
}

// ---- Moving -----------------------------------------------------------------------------------

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const openness = (o, frame) => ease((frame - o.born) / GROW) * (1 - ease((frame - o.closes) / SHRINK));

function step({ frame, settings }) {
  // A quarter of the threads look up what to do in each frame, which keeps replays quick.
  const active = [];
  for (const o of openings) {
    if (frame < o.born || frame > o.closes + SHRINK + 4) continue;
    active.push({ ...o, open: openness(o, frame) });
  }
  for (let x = frame % 4; x < cols; x += 4) plan(x, active);

  for (let i = 0; i < settings.passes; i += 1) {
    for (let x = 0; x < cols; x += 1) if (still[x] < 2) pass(x, passes % 2);
    passes += 1;
  }
}

// Works out which parts of a thread are melted.
function plan(x, active) {
  const first = x * rows;
  const thread = plan.thread?.length === rows ? plan.thread : (plan.thread = new Uint8Array(rows));
  thread.fill(WOVEN);
  for (const o of active) {
    const dx = (x - o.x) / o.halfWidth;
    if (dx * dx >= 1) continue;
    const reach = o.open * o.halfHeight * Math.sqrt(1 - dx * dx) * (1 + slack[x] * 0.45);
    const top = Math.max(0, Math.round(o.y - reach));
    const bottom = Math.min(rows, Math.round(o.y + reach));
    if (bottom - top < 2) continue;
    let way = o.way === 1 ? UP : DOWN;
    if (o.way === 2 && Math.floor(Math.abs(x - Math.round(o.x)) / o.strip) % 2) way = UP;
    thread.fill(way, top, bottom);
    if (o.way === 3) thread.fill(UP, Math.min(bottom, Math.max(top, Math.round(o.y + slack[x] * 9))), bottom);
  }
  for (let y = 0; y < rows; y += 1) {
    if (modes[first + y] !== thread[y]) {
      modes.set(thread, first);
      still[x] = 0;
      return;
    }
  }
}

// Compares every other pair of neighbours in a thread, and swaps the ones that are out of order.
function pass(x, odd) {
  const first = x * rows;
  const last = first + rows - 1;
  let swapped = false;
  for (let i = first + odd; i < last; i += 2) {
    const mode = modes[i];
    if (mode !== modes[i + 1]) continue;
    const a = pixels[i];
    const b = pixels[i + 1];
    const wrong = mode === WOVEN ? a > b : mode === DOWN ? (a & 0xffff) > (b & 0xffff) : (a & 0xffff) < (b & 0xffff);
    if (wrong) {
      pixels[i] = b;
      pixels[i + 1] = a;
      swapped = true;
    }
  }
  still[x] = swapped ? 0 : still[x] + 1;
}

function tap(px, py, number) {
  const { pixelDensity: density, frame } = Piece.values();
  const x = Math.min(cols - 1, Math.floor((px * density) / cell));
  const y = Math.min(rows - 1, Math.floor((py * density) / cell));
  if (modes[x * rows + y] !== WOVEN) {
    // Mend every opening that covers this place.
    for (const o of openings) {
      const dx = (x - o.x) / o.halfWidth;
      if (dx * dx >= 1 || frame < o.born || frame > o.closes) continue;
      const reach = openness(o, frame) * o.halfHeight * Math.sqrt(1 - dx * dx) * 1.45;
      if (Math.abs(y - o.y) <= reach) o.closes = frame;
    }
    return;
  }
  Piece.chance(`tap ${number}`);
  openings.push(makeOpening(x, y, frame, TAP_LIFE));
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  const ctx = drawingContext;
  const out = new Uint32Array(pictureData.data.buffer);
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0, i = x * rows, j = x; y < rows; y += 1, i += 1, j += cols) out[j] = toneColors[pixels[i] & 0xffff];
  }
  picture.getContext('2d').putImageData(pictureData, 0, 0);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture, 0, 0, cols * cell, rows * cell);
  ctx.fillStyle = ctx.createPattern(weave, 'repeat');
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  Grain.cover(grain);
}
