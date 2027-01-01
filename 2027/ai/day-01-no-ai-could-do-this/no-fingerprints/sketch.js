// No Fingerprints. Genuary 2027, day 1: "No AI could do this."
// Invented fingerprints develop on a surface. Each one grows from a few specks, ridge by ridge.

const COLS = 116; // the small grid that each print grows on
const ROWS = 156;
const FINE = 4; // how much finer the finished picture is
const R = 4; // reach of the filter, in grid squares
const ANGLES = 32;
const ROUNDS = 60; // passes until a print is finished
const MOST = 13; // prints on the surface at once
const FADE = 200; // frames an old print takes to fade

let prints;
let filters;
let unit;
let now;
let nextPrint;
let lastColor;
let paperGrain;
let inkGrain;
let inks;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'No Fingerprints',
    theme: 'No AI could do this.',
    meaning: 'A fingerprint is proof that somebody was there. An AI has read about touching things and has never touched one, so the prints here are all invented. The only real ones are on your screen.',
    hint: 'Tap anywhere to leave a print.',
    palette: { name: 'Evidence', colors: ['#F7F1E1', '#FF7A3D', '#2D6CDF', '#E23E7A', '#14213D'] },
    settings: [
      { name: 'size', label: 'Size of the prints', min: 50, max: 160, step: 10, value: 100 },
      { name: 'ridge', label: 'Width of the ridges', min: 55, max: 90, step: 5, value: 65 },
    ],
    rules: [
      'An AI has read about touching things, and has never touched one. These prints are invented. They belong to nobody, and your own finger is never recorded.',
      'Each print is an arch, a loop or a whorl, the three families that real fingerprints fall into.',
      'The mathematics is the zero-pole model, by Barry Sherlock and Donald Monro in 1993. Ridges turn half a circle around each core, and half a circle the other way around each delta, where three sets of ridges meet. Adding those turns together gives the direction of the ridges everywhere. More about it: ar5iv.org/abs/1708.02158',
      'A print starts as a few specks. Again and again, every point looks along its ridge direction and becomes more like what it finds there, and less like what lies a little to each side. Ridges grow until they meet, and where they don’t quite fit, one splits or stops. Those accidents are what make a real print unique.',
      'When there are more than 13 prints, the oldest fades. The piece runs for 12,000 frames, over three minutes, and then holds still.',
    ],
    chances: [
      'Prints: when and where each one lands, its size, angle, colour and family, and where its cores and deltas are. Prints that land by themselves choose the emptiest of six places.',
      'Ridges: where the first specks are.',
      'Pressure: which parts of each print are faint.',
      'Grain: the specks in the paper and in the ink.',
    ],
    length: 12000,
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

function build({ width: w, height: h, settings, palette }) {
  unit = Math.sqrt(w * h);
  inks = palette.colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.24, 0.6);
  filters = makeFilters(settings.ridge / 10);

  Piece.chance('prints'); // last, because it carries on while the piece runs
  prints = [];
  lastColor = 0;
  now = 0;
  // One large print and several others are there when the piece opens.
  addPrint(w * random(0.3, 0.7), h * random(0.3, 0.7), settings.size, 1.75);
  for (let i = 0; i < 7; i += 1) addPrint(...clearPlace(w, h), settings.size);
  for (const print of prints) while (print.round < ROUNDS) grow(print);
  nextPrint = 60;
}

// One filter for each direction: a wave across the ridges, strongest in the middle.
function makeFilters(period) {
  return Array.from({ length: ANGLES }, (_, a) => {
    const angle = (a / ANGLES) * Math.PI;
    const values = new Float32Array((2 * R + 1) ** 2);
    let sum = 0;
    let bell = 0;
    const bells = [];
    for (let j = -R, k = 0; j <= R; j += 1) {
      for (let i = -R; i <= R; i += 1, k += 1) {
        const across = -i * Math.sin(angle) + j * Math.cos(angle);
        bells[k] = Math.exp(-(i * i + j * j) / 9);
        values[k] = bells[k] * Math.cos((across * 2 * Math.PI) / period);
        sum += values[k];
        bell += bells[k];
      }
    }
    const level = values.map((v, k) => v - (bells[k] * sum) / bell); // so that plain areas stay plain
    const strength = level.reduce((total, v) => total + Math.abs(v), 0);
    return level.map((v) => (v * 2.5) / strength);
  });
}

// ---- Prints -----------------------------------------------------------------------------------

function addPrint(x, y, size, scale = random(0.7, 1.15)) {
  lastColor = random([1, 2, 3, 4].filter((c) => c !== lastColor));
  const family = random(['arch', 'loop', 'loop', 'whorl', 'whorl']);
  const side = random() < 0.5 ? -1 : 1;
  const mid = [COLS / 2 + random(-8, 8), ROWS * random(0.4, 0.5)];
  const gap = random(7, 22);
  const cores = family === 'whorl' ? [[mid[0], mid[1] - gap / 2], [mid[0] + random(-5, 5), mid[1] + gap / 2]] : [mid];
  const deltas = family === 'whorl'
    ? [[COLS * random(0.02, 0.14), ROWS * random(0.72, 0.85)], [COLS * random(0.86, 0.98), ROWS * random(0.72, 0.85)]]
    : [[COLS * (0.5 + side * random(0.32, 0.42)), ROWS * random(0.7, 0.82)]];
  const bend = random(0.8, 1.5);
  // Turns the whole field so that a loop opens downwards, and a whorl's ridges circle its middle.
  const upright = (family === 'loop' ? side * -0.2 : Math.PI / 2)
    + deltas.reduce((sum, [a, b]) => sum + Math.atan2(mid[1] - b, mid[0] - a), 0) / 2;

  const inside = []; // the grid squares in the print, and which filter each one uses
  const soft = [random(100), random(100)];
  const press = new Float32Array(COLS * ROWS);
  for (let j = R; j < ROWS - R; j += 1) {
    for (let i = R; i < COLS - R; i += 1) {
      const u = (i / COLS) * 2 - 1;
      const v = (j / ROWS) * 2 - 1;
      const edge = 1 - (Math.abs(u * 1.1) ** 2.4 + Math.abs(v * 1.06) ** 2.4) + (noise(soft[0] + i * 0.05, soft[1] + j * 0.05) - 0.5) * 0.3;
      if (edge <= 0.04) continue;
      let angle;
      if (family === 'arch') {
        const t = Math.max(0, 1 - Math.abs(v - 0.15) * 1.1);
        angle = Math.atan(bend * t * Math.sin(u * Math.PI) * 1.2);
      } else {
        const turn = ([a, b]) => Math.atan2(j - b, i - a);
        angle = ((family === 'loop' ? 0 : cores.reduce((sum, c) => sum + turn(c), 0)) - deltas.reduce((sum, d) => sum + turn(d), 0)) / 2;
        angle += upright;
        if (family === 'loop') {
          // The turn around a loop's core happens over the top of it, which leaves the legs side by side.
          const around = Math.atan2(i - mid[0], mid[1] - j); // 0 is straight up
          angle += Math.sign(around) * (Math.PI / 2) * Math.sin(Math.min(Math.PI / 2, Math.abs(around) * 0.9));
        }
      }
      const slot = ((Math.round((angle / Math.PI) * ANGLES) % ANGLES) + ANGLES) % ANGLES;
      inside.push(j * COLS + i, slot);
      press[j * COLS + i] = Math.min(1, edge * 5) * Math.min(1, 0.35 + noise(soft[1] + i * 0.03, soft[0] + j * 0.03) * 1.5);
    }
  }
  const values = new Float32Array(COLS * ROWS);
  for (let s = 0; s < 14; s += 1) {
    const at = Math.floor(random(inside.length / 2)) * 2;
    values[inside[at]] = 1;
  }
  const canvas = document.createElement('canvas');
  canvas.width = COLS * FINE;
  canvas.height = ROWS * FINE;
  prints.push({
    x, y, angle: random(-0.7, 0.7), size: (unit * 0.0031 * scale * size) / 100,
    color: lastColor, inside, press, values, canvas, round: 0, ready: values, readyRound: 0, drawn: null, fading: 0,
  });
  const staying = prints.filter((p) => !p.fading);
  if (staying.length > MOST) staying[0].fading = 1;
}

// Of a few places drawn by chance, the one farthest from every other print.
function clearPlace(w, h) {
  let best;
  for (let i = 0; i < 6; i += 1) {
    const place = [w * random(0.04, 0.96), h * random(0.04, 0.96)];
    const room = Math.min(...prints.map((p) => (p.x - place[0]) ** 2 + (p.y - place[1]) ** 2));
    if (!best || room > best.room) best = { place, room };
  }
  return best.place;
}

function grow(print) {
  const { inside, values } = print;
  const next = new Float32Array(COLS * ROWS);
  for (let n = 0; n < inside.length; n += 2) {
    const at = inside[n];
    const filter = filters[inside[n + 1]];
    let sum = 0;
    for (let j = -R, k = 0; j <= R; j += 1) {
      const row = at + j * COLS;
      for (let i = -R; i <= R; i += 1, k += 1) sum += filter[k] * values[row + i];
    }
    next[at] = sum > 1 ? 1 : sum < -1 ? -1 : sum;
  }
  print.values = next;
  print.round += 1;
  // The picture is renewed every fifth pass, which looks the same and is much lighter to draw.
  if (print.round % 5 === 0) Object.assign(print, { ready: next, readyRound: print.round });
}

function step({ width: w, height: h, settings }) {
  now += 1;
  if (now >= nextPrint) {
    addPrint(...clearPlace(w, h), settings.size);
    nextPrint = now + floor(random(260, 600));
  }
  if (now % 2 === 0) for (const print of prints) if (print.round < ROUNDS) grow(print);
  for (const print of prints) if (print.fading) print.fading += 1;
  prints = prints.filter((print) => print.fading <= FADE);
}

function tap(x, y) {
  addPrint(x, y, Piece.values().settings.size);
}

// ---- Drawing ----------------------------------------------------------------------------------

// Turns the grid into smooth ridges, by blending between its squares and keeping what is high enough.
function develop(print) {
  const { canvas, ready: values, press, color } = print;
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(canvas.width, canvas.height);
  const [r, g, b] = inks[color];
  const shown = Math.min(1, print.readyRound / 10);
  for (let y = 0; y < canvas.height - FINE; y += 1) {
    const j = Math.floor(y / FINE);
    const v = (y % FINE) / FINE;
    for (let x = 0; x < canvas.width - FINE; x += 1) {
      const at = j * COLS + Math.floor(x / FINE);
      const pressed = press[at];
      if (!pressed) continue;
      const u = (x % FINE) / FINE;
      const value = (values[at] * (1 - u) + values[at + 1] * u) * (1 - v) + (values[at + COLS] * (1 - u) + values[at + COLS + 1] * u) * v;
      const ink = (value + (pressed - 1) * 0.5) * 2.6 + 0.3;
      if (ink <= 0) continue;
      const to = (y * canvas.width + x) * 4;
      image.data[to] = r;
      image.data[to + 1] = g;
      image.data[to + 2] = b;
      image.data[to + 3] = Math.min(1, ink) * 255 * shown * (Math.abs(value) < 0.02 ? 0 : 1);
    }
  }
  pen.putImageData(image, 0, 0);
  print.drawn = values;
}

function render({ palette }) {
  background(palette.colors[0]);
  const context = drawingContext;
  for (const print of prints) {
    if (print.drawn !== print.ready) develop(print);
    context.save();
    context.globalAlpha = 1 - print.fading / (FADE + 1);
    context.translate(print.x, print.y);
    context.rotate(print.angle);
    context.scale(print.size, print.size);
    context.drawImage(print.canvas, -COLS / 2, -ROWS / 2, COLS, ROWS);
    context.restore();
  }
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}
