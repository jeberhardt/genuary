// Before It Melts. Genuary 2027, day 1: "No AI could do this."
// Ice pops melt in the sun. Heat soaks in from the edges, square by square, and the meltwater drips off.
//
// The heat uses only + - * /, so the pops melt the same way in every browser.

const COLS = 32; // the grid of each ice pop, with an empty square all round
const ROWS = 56;
const BATCH = 4; // frames between updates of the heat
const LATENT = 7; // heat that turns a square to water, compared with warming it up
const DROPS = 6; // places along the bottom where water gathers
const SLIDE = 60;
const LENGTH = 18000;

let pops;
let gap;
let cell;
let top_;
let counter;
let drips;
let puddles;
let now;
let sky; // where the sun is
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Before It Melts',
    theme: 'No AI could do this.',
    meaning: 'This shows exactly how an ice pop melts, one small square at a time. What it’s like to eat one on a hot day, racing the drips down your wrist, is something an AI can only repeat from people who have.',
    hint: 'Tap an ice pop to take a bite.',
    palette: { name: 'Corner Shop', colors: ['#FFDA55', '#FF4A7D', '#2BADDD', '#FFF8EC', '#43204F'] },
    settings: [
      { name: 'pops', label: 'Ice pops', min: 1, max: 7, step: 1, value: 3 },
      { name: 'heat', label: 'Heat of the day', min: 1, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'Each ice pop is a grid of small frozen squares. Warm air heats the squares it touches, and heat passes from each square to its neighbours.',
      'The mathematics is the heat equation, with melting. Ice has to take in a lot more heat to turn to water than it took to warm up, so the pop melts slowly from the outside in. Corners touch more air, so they go first and everything turns round. This kind of moving edge is called a Stefan problem. More about it: en.wikipedia.org/wiki/Stefan_problem',
      'Water gathers at six places along the bottom. When a drop is big enough it falls into a puddle, which slowly dries up.',
      'A bite takes out real squares, and lets the warm air in.',
      'When only a little is left on the stick, a new ice pop takes its place. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Ice pops: the flavours, how their colours are layered, and how far each has melted when the piece opens.',
      'Sky: where the sun is.',
      'Air: which parts of each ice pop get a little more sun.',
      'Bites: which ice pops already have one, and the unevenness of each bite.',
      'Grain: the specks in the background and in the ice.',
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

function build({ width: w, height: h, settings, palette }) {
  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.2, 0.5);

  // As many ice pops as fit comfortably, up to the number asked for.
  const count = Math.max(1, Math.min(settings.pops, Math.round(w / (h * 0.17))));
  gap = w / count;
  counter = h * 0.84;
  cell = Math.min((gap * 0.76) / (COLS - 2), (h * 0.62) / (ROWS - 2));
  top_ = counter - h * 0.13 - cell * ROWS;

  Piece.chance('ice'); // last, because it carries on while the piece runs
  sky = [random(0.1, 0.9), random(-0.02, 0.14)];
  now = 0;
  drips = [];
  puddles = Array.from({ length: count }, (_, i) => ({ x: gap * (i + 0.5), water: 0, color: 1, ripple: 99 }));
  pops = puddles.map((_, i) => makePop(i));
  const ages = shuffle(pops.map((_, i) => i));
  pops.forEach((pop, i) => {
    pop.age = SLIDE;
    if (random() < 0.6) bite(pop, COLS * random(0.15, 0.85), ROWS * random(0.03, 0.2));
    const head = ((ages[i] + random(0.2, 0.8)) / count) * 210;
    for (let k = 0; k < head; k += 1) melt(pop, 4);
    for (let place = 0; place < DROPS; place += 1) pop.hanging[place] = random(0.9);
    Object.assign(puddles[i], { water: Math.min(pop.melted * 0.4, 400), color: bottomOf(pop) });
  });
  drips = [];
}

function makePop(index) {
  const heat = new Float32Array(COLS * ROWS).fill(LATENT);
  const sun = new Float32Array(COLS * ROWS);
  const seed = random(1000);
  const round = (COLS - 2) / 2;
  let squares = 0;
  for (let j = 1; j < ROWS - 1; j += 1) {
    for (let i = 1; i < COLS - 1; i += 1) {
      sun[j * COLS + i] = 0.55 + noise(seed + i * 0.16, j * 0.16) * 0.9 + (1 - j / ROWS) * 0.25;
      const x = Math.abs(i + 0.5 - COLS / 2);
      const y = j + 0.5 - 1 - round;
      const corner = [Math.max(0, x - round + 3), Math.max(0, j + 0.5 - (ROWS - 1) + 3)];
      const beyond = y < 0 ? Math.sqrt(x * x + y * y) - round : Math.sqrt(corner[0] ** 2 + corner[1] ** 2) - 3;
      const filled = Math.min(1, 0.5 - beyond); // squares on the edge start partly filled, so the edge is smooth
      if (filled <= 0) continue;
      heat[j * COLS + i] = filled < 1 ? LATENT * (1 - filled) : -1;
      squares += 1;
    }
  }
  const flavours = shuffle([1, 2, 3, 4]);
  return {
    index, heat, sun, squares, melted: 0, left: squares, age: 0,
    flavours, layers: random(['plain', 'bands', 'bands', 'halves', 'tip', 'core']), lean: random(-0.05, 0.05),
    hanging: new Float32Array(DROPS), path: null,
  };
}

// ---- Melting ----------------------------------------------------------------------------------

function melt(pop, warmth) {
  const { heat, sun } = pop;
  const before = heat.slice();
  const flux = warmth * 0.05;
  pop.left = 0;
  for (let j = 1; j < ROWS - 1; j += 1) {
    for (let i = 1; i < COLS - 1; i += 1) {
      const at = j * COLS + i;
      if (before[at] >= LATENT) continue;
      const own = Math.min(0, before[at]);
      let gain = 0;
      for (const near of [at - 1, at + 1, at - COLS, at + COLS]) {
        if (before[near] >= LATENT) gain += flux * sun[at];
        else gain += (Math.min(0, before[near]) - own) * 0.2;
      }
      heat[at] = before[at] + gain;
      if (heat[at] >= LATENT) {
        pop.melted += 1;
        pop.hanging[Math.min(DROPS - 1, Math.floor(((i - 1) / (COLS - 2)) * DROPS))] += 0.055;
      } else {
        pop.left += 1;
      }
    }
  }
  pop.path = null;
}

function bite(pop, x, y) {
  const r = COLS * 0.2;
  const teeth = [-0.95, 0, 0.95].map((k) => [x + k * r * 0.9 + random(-0.6, 0.6), y + Math.abs(k) * r * -0.3 + random(-0.6, 0.6)]);
  for (let j = 1; j < ROWS - 1; j += 1) {
    for (let i = 1; i < COLS - 1; i += 1) {
      if (teeth.some(([a, b]) => (i + 0.5 - a) ** 2 + (j + 0.5 - b) ** 2 < r * r * 0.5)) pop.heat[j * COLS + i] = LATENT;
    }
  }
  pop.path = null;
}

// The lowest ice above one of the places where water gathers, or -1.
function lowest(pop, place) {
  const i = 1 + Math.floor(((place + 0.5) / DROPS) * (COLS - 2));
  for (let j = ROWS - 2; j > 0; j -= 1) if (pop.heat[j * COLS + i] < LATENT) return j;
  return -1;
}

const bottomOf = ({ layers, flavours }) => flavours[layers === 'bands' ? 2 : 0];

const placeX = (place) => (((place + 0.5) / DROPS) * (COLS - 2) + 1 - COLS / 2) * cell;
const dropSize = () => cell * 1.25;

function step({ settings }) {
  now += 1;
  for (const pop of pops) {
    pop.age += 1;
    if (pop.leaving) pop.leaving += 1;
    if (pop.leaving > SLIDE) {
      pops[pop.index] = makePop(pop.index);
      continue;
    }
    if (pop.age < SLIDE || (now + pop.index) % BATCH) continue;
    melt(pop, settings.heat);
    if (pop.left < pop.squares * 0.1 && !pop.leaving) pop.leaving = 1;
    for (let place = 0; place < DROPS; place += 1) {
      if (pop.hanging[place] < 1) continue;
      pop.hanging[place] = 0;
      const row = lowest(pop, place);
      drips.push({
        pop: pop.index, color: bottomOf(pop), speed: 0,
        x: gap * (pop.index + 0.5) + (row < 0 ? 0 : placeX(place)), y: top_ + (row < 0 ? ROWS : row + 1) * cell + dropSize(),
      });
    }
  }
  for (const drip of drips) {
    drip.speed += cell * 0.035;
    drip.y += drip.speed;
    if (drip.y < floorY()) continue;
    drip.landed = true;
    const puddle = puddles[drip.pop];
    puddle.water += 18;
    puddle.color = drip.color;
    puddle.ripple = 0;
  }
  drips = drips.filter((drip) => !drip.landed);
  for (const puddle of puddles) {
    puddle.water *= 0.9994;
    puddle.ripple += 1;
  }
}

const floorY = () => counter + cell * 3.4;

function tap(x, y) {
  const pop = pops[Math.min(pops.length - 1, Math.floor(x / gap))];
  if (pop.age < SLIDE || pop.leaving) return;
  bite(pop, (x - gap * (pop.index + 0.5)) / cell + COLS / 2, (y - top_) / cell);
}

// ---- Drawing ----------------------------------------------------------------------------------

// Traces the edge of the ice. This is marching squares: each little square of four neighbours gives a piece
// of the edge, placed by how far each neighbour has melted, and the pieces are then joined end to end.
function outline({ heat }) {
  const ice = (i, j) => 1 - Math.min(1, Math.max(0, heat[j * COLS + i] / LATENT));
  const next = new Map();
  const points = new Map();
  const across = (i, j) => { // the edge point between (i, j) and (i + 1, j)
    const [a, b] = [ice(i, j), ice(i + 1, j)];
    const key = (j * COLS + i) * 2;
    points.set(key, [i + 0.5 + (0.5 - a) / (b - a), j + 0.5]);
    return key;
  };
  const down = (i, j) => {
    const [a, b] = [ice(i, j), ice(i, j + 1)];
    const key = (j * COLS + i) * 2 + 1;
    points.set(key, [i + 0.5, j + 0.5 + (0.5 - a) / (b - a)]);
    return key;
  };
  for (let j = 0; j < ROWS - 1; j += 1) {
    for (let i = 0; i < COLS - 1; i += 1) {
      const corners = (ice(i, j) >= 0.5) + 2 * (ice(i + 1, j) >= 0.5) + 4 * (ice(i + 1, j + 1) >= 0.5) + 8 * (ice(i, j + 1) >= 0.5);
      if (corners === 0 || corners === 15) continue;
      const [t, r, b, l] = [() => across(i, j), () => down(i + 1, j), () => across(i, j + 1), () => down(i, j)];
      // Each piece runs with the ice on its right.
      const pieces = {
        1: [[t, l]], 2: [[r, t]], 3: [[r, l]], 4: [[b, r]], 5: [[t, l], [b, r]], 6: [[b, t]], 7: [[b, l]],
        8: [[l, b]], 9: [[t, b]], 10: [[r, t], [l, b]], 11: [[r, b]], 12: [[l, r]], 13: [[t, r]], 14: [[l, t]],
      }[corners];
      for (const [from, to] of pieces) next.set(from(), to());
    }
  }
  const path = new Path2D();
  while (next.size) {
    const first = next.keys().next().value;
    const loop = [];
    for (let key = first; next.has(key);) {
      loop.push(points.get(key));
      const to = next.get(key);
      next.delete(key);
      key = to;
    }
    // Curves through the middle of each piece, so the edge looks wet and not cut.
    loop.forEach((p, n) => {
      const q = loop[(n + 1) % loop.length];
      const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (n === 0) path.moveTo(...mid);
      else path.quadraticCurveTo(...p, ...mid);
    });
    const [p, q] = [loop[0], loop[1 % loop.length]];
    path.quadraticCurveTo(...p, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    path.closePath();
  }
  return path;
}

function render({ width: w, height: h, palette }) {
  const { colors } = palette;
  background(colors[0]);
  const context = drawingContext;
  // The sun.
  context.fillStyle = colors[3];
  context.beginPath();
  context.arc(w * sky[0], h * sky[1], Math.min(w, h) * 0.2, 0, 7);
  context.fill();
  context.fillStyle = colors[4];
  context.fillRect(0, counter, w, h);

  for (const puddle of puddles) {
    const r = Math.sqrt(puddle.water) * cell * 0.62;
    const wet = puddle.color === 4 ? 1 : puddle.color;
    context.fillStyle = colors[wet];
    for (const [dx, size] of [[0, 1], [-0.72, 0.62], [0.66, 0.7]]) {
      context.beginPath();
      context.ellipse(puddle.x + dx * r, floorY() + Math.abs(dx) * r * 0.06, r * size, r * size * 0.24, 0, 0, 7);
      context.fill();
    }
    if (puddle.ripple < 30 && r > cell * 3) {
      const t = puddle.ripple / 30;
      context.globalAlpha = 1 - t;
      context.strokeStyle = colors[wet === 3 ? 2 : 3];
      context.lineWidth = cell * 0.25;
      context.beginPath();
      context.ellipse(puddle.x, floorY(), r * 0.75 * t, r * 0.18 * t, 0, 0, 7);
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  for (const pop of pops) drawPop(context, pop, colors, h);
  for (const drip of drips) {
    context.fillStyle = colors[drip.color];
    drawDrop(context, drip.x, drip.y, dropSize(), Math.min(2, drip.speed / cell / 0.35));
  }
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}

function drawDrop(context, x, y, r, tail) {
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI);
  context.quadraticCurveTo(x - r * 0.9, y - r, x, y - r * (1.4 + tail));
  context.quadraticCurveTo(x + r * 0.9, y - r, x + r, y);
  context.fill();
}

function drawPop(context, pop, colors, h) {
  // New ones drop in from above, and old sticks are pulled out the same way.
  const ease = (t) => t * t * (3 - 2 * t);
  const away = (1 - ease(Math.min(1, pop.age / SLIDE))) + ease(Math.min(1, (pop.leaving ?? 0) / SLIDE));
  context.save();
  context.translate(gap * (pop.index + 0.5), counter + cell * 1.5 - away * h);
  context.rotate(pop.lean);
  context.translate(0, top_ - counter - cell * 1.5);

  const thick = cell * 5.4;
  const foot = counter - top_ + cell * 1.5;
  context.fillStyle = colors[3];
  context.strokeStyle = colors[4];
  context.lineWidth = Math.max(1.5, cell * 0.32);
  context.beginPath();
  context.roundRect(-thick / 2, cell * 17, thick, foot - cell * 17, [thick / 2, thick / 2, cell, cell]);
  context.fill();
  context.stroke();

  // Water gathering along the bottom.
  const [main, second, third] = pop.flavours;
  context.fillStyle = colors[bottomOf(pop)];
  for (let place = 0; place < DROPS; place += 1) {
    const row = lowest(pop, place);
    if (row < 0 || pop.hanging[place] < 0.1) continue;
    const r = dropSize() * Math.sqrt(pop.hanging[place]);
    const y = (row + 0.1) * cell;
    context.beginPath();
    context.moveTo(placeX(place) - r * 1.05, y);
    context.quadraticCurveTo(placeX(place) - r, y + r * 0.3, placeX(place) - r, y + r * pop.hanging[place] * 1.6);
    context.arc(placeX(place), y + r * pop.hanging[place] * 1.6, r, Math.PI, 0, true);
    context.quadraticCurveTo(placeX(place) + r, y + r * 0.3, placeX(place) + r * 1.05, y);
    context.fill();
  }

  pop.path ??= outline(pop);
  context.scale(cell, cell);
  context.translate(-COLS / 2, 0);
  context.save();
  context.clip(pop.path);
  context.fillStyle = colors[main];
  context.fillRect(0, 0, COLS, ROWS);
  context.fillStyle = colors[second];
  if (pop.layers === 'bands') {
    context.fillRect(0, ROWS * 0.34, COLS, ROWS);
    context.fillStyle = colors[third];
    context.fillRect(0, ROWS * 0.67, COLS, ROWS);
  } else if (pop.layers === 'halves') {
    context.fillRect(COLS / 2, 0, COLS, ROWS);
  } else if (pop.layers === 'tip') {
    context.fillRect(0, 0, COLS, ROWS * 0.42);
  } else if (pop.layers === 'core') {
    context.beginPath();
    context.roundRect(7, 7, COLS - 14, ROWS - 13, 9);
    context.fill();
  }
  // Two grooves, and light down one side.
  context.fillStyle = colors[4];
  context.globalAlpha = 0.16;
  for (const x of [COLS * 0.33, COLS * 0.67]) {
    context.beginPath();
    context.roundRect(x - 1.3, 11, 2.6, ROWS - 18, 1.3);
    context.fill();
  }
  context.globalAlpha = 0.1;
  context.fillRect(COLS * 0.8, 0, COLS, ROWS);
  context.fillStyle = '#ffffff';
  context.globalAlpha = 0.5;
  context.beginPath();
  context.roundRect(3.6, 14, 1.7, ROWS * 0.34, 0.85);
  context.roundRect(3.6, 14 + ROWS * 0.37, 1.7, 2.6, 0.85);
  context.fill();
  context.restore();
  context.globalAlpha = 1;
  context.strokeStyle = colors[4];
  context.lineWidth = 0.34;
  context.stroke(pop.path);
  context.restore();
}
