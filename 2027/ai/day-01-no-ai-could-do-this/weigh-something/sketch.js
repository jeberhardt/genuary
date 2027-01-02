// Weigh Something. Genuary 2027, day 1: "No AI could do this."
// A mobile. Every bar hangs from the one point where both of its sides pull equally hard. Change one
// shape, and every bar above it has to find its balance again.

const SHAPES = ['disc', 'half', 'square', 'diamond', 'three'];

let w;
let h;
let colors;
let paperGrain;
let mobiles;
let now;
let nextSwap;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Weigh Something',
    theme: 'No AI could do this.',
    meaning: 'Hold out your hands, with an apple in one and a feather in the other. You don’t work anything out. You just feel which is heavier. An AI can look up what an apple weighs, but it has never been pulled down by anything, and it weighs nothing itself.',
    hint: 'Tap a shape to swap it for a heavier or lighter one.',
    palette: { name: 'Counterweight', colors: ['#F7B718', '#E43D30', '#1F5FBF', '#FFF6E3', '#17171F'] },
    settings: [
      { name: 'shapes', label: 'Shapes', min: 1, max: 9, step: 1, value: 5 },
      { name: 'breeze', label: 'Breeze', min: 0, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'All the shapes are cut from the same sheet, so a shape that is twice as large is twice as heavy.',
      'Every bar hangs from the point where it is level. If one side is three times as heavy, its arm is a third as long.',
      'Now and then a shape is swapped for a heavier or a lighter one. The bar above it tips, and its string slides along until it is level again. So do all the bars above that.',
      'The bars turn in the breeze, so you see them longer and shorter.',
      'The mathematics is the law of the lever: weight times distance is the same on both sides. Alexander Calder built the first mobiles in the 1930s: en.wikipedia.org/wiki/Mobile_(sculpture)',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Mobile: how many shapes there are, how the bars branch, and the form, weight and colour of every shape.',
      'Breeze: how far and how fast every bar turns.',
      'Swaps: which shape is swapped, when, and for what weight.',
      'Grain: the specks.',
    ],
    length: 18000,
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

function build({ width, height, settings, palette }) {
  [w, h] = [width, height];
  colors = palette.colors;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);

  Piece.chance('mobile');
  const count = Math.max(2, Math.round(random([3, 4, 5, 6, 7]) * 1.15 ** (settings.shapes - 5)));
  const branch = random(['chain', 'even', 'any', 'any']);
  const kinds = random([SHAPES, SHAPES, ['disc'], ['half', 'disc'], ['three', 'diamond'], ['square']]);
  const heavy = random([3, 5, 8]); // how much the heaviest shape weighs, if the lightest is 1
  const wide = Math.max(1, Math.round((w / h) * random([0.6, 0.9])));
  mobiles = Array.from({ length: wide }, (_, i) => ({
    top: hang(count, branch, kinds, heavy, 0),
    x: ((i + 0.5) * w) / wide,
    room: w / wide,
  }));
  for (const mobile of mobiles) {
    mobile.levels = levelsOf(mobile.top);
    settle(mobile.top, 1);
  }

  Piece.chance('breeze');
  now = 0;
  const strength = settings.breeze / 9;
  for (const bar of mobiles.flatMap(({ top }) => barsOf(top))) {
    bar.sway = strength * random(0.5, 1.4);
    bar.beat = random(0.004, 0.011);
    bar.start = random(TWO_PI);
  }

  Piece.chance('swaps'); // last, because it carries on while the piece runs
  nextSwap = 200;
}

// Either one shape, or a bar with something on both sides.
function hang(count, branch, kinds, heavy, level) {
  if (count === 1) {
    const weight = random([1, heavy, random(1, heavy)]);
    return { level, kind: random(kinds), ink: floor(random(1, 5)), weight, goal: weight };
  }
  const first = { chain: 1, even: Math.floor(count / 2), any: floor(random(1, count)) }[branch];
  const parts = [hang(first, branch, kinds, heavy, level + 1), hang(count - first, branch, kinds, heavy, level + 1)];
  if (branch === 'chain' ? level % 2 : random() < 0.5) parts.reverse();
  return { level, parts, share: 0.5 };
}

const barsOf = (node) => (node.parts ? [node, ...node.parts.flatMap(barsOf)] : []);
const shapesOf = (node) => (node.parts ? node.parts.flatMap(shapesOf) : [node]);
const levelsOf = (node) => (node.parts ? 1 + Math.max(...node.parts.map(levelsOf)) : 0);
const weightOf = (node) => (node.parts ? weightOf(node.parts[0]) + weightOf(node.parts[1]) : node.weight);

// Slides the string of every bar towards the point of balance. `share` is the left part of the bar.
function settle(node, part) {
  if (!node.parts) return;
  const [a, b] = node.parts.map(weightOf);
  node.share += (b / (a + b) - node.share) * part;
  for (const one of node.parts) settle(one, part);
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  for (const { top } of mobiles) {
    for (const shape of shapesOf(top)) shape.weight += (shape.goal - shape.weight) * 0.12;
    settle(top, 0.022);
  }
  if (now >= nextSwap) {
    swap(random(shapesOf(random(mobiles).top)));
    nextSwap = now + floor(random(160, 340));
  }
}

function swap(shape) {
  shape.goal = shape.goal > 2.4 ? random(0.7, 1.4) : random(3.5, 8);
}

function tap(x, y) {
  let best = null;
  for (const mobile of mobiles) {
    for (const { shape, x: sx, y: sy, size } of planOut(mobile).shapes) {
      const far = Math.hypot(x - sx, y - sy - size);
      if (!best || far < best.far) best = { shape, far };
    }
  }
  swap(best.shape);
}

// ---- Laying out -------------------------------------------------------------------------------

// The form of a shape never changes how large it is, so weight is all that counts.
const sizeOf = (shape, unit) => Math.sqrt(shape.weight) * unit;

// How far something reaches to the left and right of its string.
function reachOf(node, unit) {
  if (!node.parts) {
    const size = sizeOf(node, unit) * { disc: 1, half: 1.42, square: 0.89, diamond: 1.26, three: 1.35 }[node.kind];
    return { left: size, right: size };
  }
  const [a, b] = node.parts.map((one) => reachOf(one, unit));
  const span = a.right + b.left + unit * 0.25;
  const arm = span * node.share;
  return { left: Math.max(arm + a.left, b.left - (span - arm)), right: Math.max(span - arm + b.right, a.right - arm), span };
}

// Works out where everything hangs, and how large it can be.
function planOut(mobile) {
  const reach = reachOf(mobile.top, 1);
  const unit = Math.min((mobile.room * 0.94) / (reach.left + reach.right), (Math.min(w, h) * 0.8) / Math.sqrt(8) / Math.sqrt(mobile.levels + 1));
  const lowest = Math.max(...shapesOf(mobile.top).map((shape) => sizeOf(shape, unit)));
  const drop = Math.min((h * 0.86 - lowest * 2) / mobile.levels, h * 0.3);
  const found = { bars: [], shapes: [] };
  const start = mobile.x + ((reach.left - reach.right) / 2) * unit;
  const high = (h - drop * mobile.levels - lowest * 2) * 0.4;
  place(mobile.top, start, high, drop, unit, found);
  found.from = [start, high];
  return found;
}

function place(node, x, y, drop, unit, found) {
  if (!node.parts) {
    found.shapes.push({ shape: node, x, y, size: sizeOf(node, unit) });
    return;
  }
  const { span } = reachOf(node, unit);
  const [a, b] = node.parts.map(weightOf);
  const pull = (b * (1 - node.share) - a * node.share) / (a + b); // more than 0 if the right side is too heavy
  const tilt = Math.atan(pull * 1.6);
  const seen = Math.cos(Math.sin(now * node.beat + node.start) * node.sway * 0.8);
  const arms = [-span * node.share, span * (1 - node.share)].map((arm) => [x + arm * Math.cos(tilt) * seen, y + arm * Math.sin(tilt)]);
  found.bars.push({ x, y, arms, drop });
  node.parts.forEach((one, i) => place(one, arms[i][0], arms[i][1] + drop, drop, unit, found));
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const thick = Math.sqrt(w * h) * 0.016;
  for (const mobile of mobiles) {
    const { bars, shapes, from } = planOut(mobile);
    stroke(colors[4]);
    noFill();
    strokeWeight(thick * 0.55);
    line(from[0], 0, ...from);
    for (const { x, y, arms, drop } of bars) {
      strokeWeight(thick * 0.55);
      for (const [ax, ay] of arms) line(ax, ay, ax, ay + drop);
      strokeWeight(thick);
      line(...arms[0], ...arms[1]);
      fill(colors[4]);
      circle(x, y, thick * 1.6);
      noFill();
    }
    noStroke();
    for (const { shape, x, y, size } of shapes) drawShape(shape, x, y, size);
  }
  Grain.cover(paperGrain);
}

// All five forms have the same area as a disc of this size, and hang from their top.
function drawShape({ kind, ink }, x, y, size) {
  const area = PI * size * size;
  fill(colors[ink]);
  if (kind === 'disc') circle(x, y + size, size * 2);
  if (kind === 'half') arc(x, y, size * 2 * Math.SQRT2, size * 2 * Math.SQRT2, 0, PI);
  if (kind === 'square') {
    const side = Math.sqrt(area);
    square(x - side / 2, y, side);
  }
  if (kind === 'diamond') {
    const half = Math.sqrt(area / 2);
    quad(x, y, x + half, y + half, x, y + half * 2, x - half, y + half);
  }
  if (kind === 'three') {
    const side = Math.sqrt((area * 4) / Math.sqrt(3));
    triangle(x, y, x - side / 2, y + side * 0.866, x + side / 2, y + side * 0.866);
  }
}
