// The Long Way Home. Genuary 2027, day 1: "No AI could do this."
// The shop is next door to your house. This road goes from one to the other and passes every single
// square of the town on the way, once each.

const REST = 200; // frames a finished walk stays

let w;
let h;
let colors;
let paperGrain;
let cols;
let rows;
let cell;
let left;
let top_;
let lean; // which streets the town likes best
let road; // squares in the order they are passed
let gone; // squares walked so far
let pace;
let wait;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'The Long Way Home',
    theme: 'No AI could do this.',
    meaning: 'Ask an AI for the way, and it gives you the fastest one. Here that would be a single step, because the shop is right next to the house. But it’s a nice evening, and nobody is waiting. Only people go past every door in town for no reason at all.',
    hint: 'Tap a square to move the house there and set off again.',
    palette: { name: 'Evening Walk', colors: ['#175C4C', '#FF8552', '#F9DC5C', '#F3F0E0', '#0C2B2A'] },
    settings: [
      { name: 'town', label: 'Town', min: 1, max: 9, step: 1, value: 5 },
      { name: 'pace', label: 'Pace', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'The walk starts at the house and ends at the shop next door.',
      'It passes every square exactly once. It never crosses itself and never goes back.',
      'The colour changes after each third of the way.',
      'To plan a walk like this, all blocks of four squares are joined into a tree, which has branches but no loops. The walk goes around the outside of the tree, always with the tree on the same side, until it is back where it started.',
      'The mathematics is a Hamiltonian cycle, a round trip that visits every place once: en.wikipedia.org/wiki/Hamiltonian_path',
      'After a short rest, somebody else sets off in another town. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Town: how many squares there are, and whether its streets run across, down, in rings, outwards, or anywhere.',
      'Walks: how the tree branches, and where the house is.',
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
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);

  Piece.chance('town');
  const wanted = random([3, 4, 5, 7, 9, 12]) * 1.18 ** (settings.town - 5);
  cell = Math.min(w, h) / (Math.max(2, Math.round(wanted)) * 2 + 0.5);
  cols = Math.floor((w / cell - 0.4) / 2);
  rows = Math.floor((h / cell - 0.4) / 2);
  left = (w - cols * 2 * cell) / 2;
  top_ = (h - rows * 2 * cell) / 2;
  lean = random(['across', 'down', 'rings', 'rings', 'outwards', 'anywhere', 'anywhere']);

  Piece.chance('walks'); // last, because it carries on while the piece runs
  pace = (cols * rows * 4 * (0.5 + settings.pace * 0.1)) / 1000;
  setOff([floor(random(cols * 2)), floor(random(rows * 2))]);
}

// Joins all blocks into a tree, the best streets first. Streets that would close a loop are left out.
function plantTree() {
  const streets = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const block = y * cols + x;
      if (x + 1 < cols) streets.push({ a: block, b: block + 1, flat: true, rank: rankOf(x + 1, y + 0.5, true) });
      if (y + 1 < rows) streets.push({ a: block, b: block + cols, flat: false, rank: rankOf(x + 0.5, y + 1, false) });
    }
  }
  streets.sort((p, q) => p.rank - q.rank);
  const group = Array.from({ length: cols * rows }, (_, i) => i);
  const root = (i) => {
    let at = i;
    while (group[at] !== at) at = group[at];
    return at;
  };
  const tree = { right: new Set(), down: new Set() };
  for (const { a, b, flat } of streets) {
    const [p, q] = [root(a), root(b)];
    if (p === q) continue;
    group[p] = q;
    (flat ? tree.right : tree.down).add(a);
  }
  return tree;
}

// A street that runs the way the town likes comes early, give or take some luck.
function rankOf(x, y, flat) {
  const [dx, dy] = [x - cols / 2, y - rows / 2];
  const level = Math.abs(dx) < Math.abs(dy); // above or below the middle
  const liked = { across: flat, down: !flat, rings: flat === level, outwards: flat !== level, anywhere: true }[lean];
  return random() + (liked ? 0 : 0.8);
}

// Goes around the tree once.
function setOff([sx, sy]) {
  const tree = plantTree();
  const right = (x, y) => tree.right.has(y * cols + x);
  const down = (x, y) => tree.down.has(y * cols + x);
  // The squares that one square leads to. There are always two.
  const next = ([x, y]) => {
    const [bx, by] = [x >> 1, y >> 1];
    const found = [];
    const upper = y % 2 === 0;
    const leftHalf = x % 2 === 0;
    const streetAcross = upper ? by > 0 && down(bx, by - 1) : down(bx, by);
    const streetBeside = leftHalf ? bx > 0 && right(bx - 1, by) : right(bx, by);
    found.push(streetAcross ? [x, y + (upper ? -1 : 1)] : [x + (leftHalf ? 1 : -1), y]);
    found.push(streetBeside ? [x + (leftHalf ? -1 : 1), y] : [x, y + (upper ? 1 : -1)]);
    return found;
  };
  road = [[sx, sy]];
  let before = null;
  let at = road[0];
  const way = floor(random(2));
  while (road.length < cols * rows * 4) {
    const choice = next(at);
    const to = before ? choice.find(([x, y]) => x !== before[0] || y !== before[1]) : choice[way];
    before = at;
    at = to;
    road.push(at);
  }
  gone = 0;
  wait = 0;
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  if (gone < road.length - 1) {
    gone = Math.min(road.length - 1, gone + pace);
    return;
  }
  wait += 1;
  if (wait > REST) setOff([floor(random(cols * 2)), floor(random(rows * 2))]);
}

function tap(x, y) {
  const [i, j] = [Math.floor((x - left) / cell), Math.floor((y - top_) / cell)];
  setOff([constrain(i, 0, cols * 2 - 1), constrain(j, 0, rows * 2 - 1)]);
}

// ---- Drawing ----------------------------------------------------------------------------------

const middleOf = ([x, y]) => [left + (x + 0.5) * cell, top_ + (y + 0.5) * cell];

function render() {
  background(colors[0]);
  drawRoad(0, road.length - 1, colors[4], 0.16);
  const third = (road.length - 1) / 3;
  for (let i = 2; i >= 0; i -= 1) {
    if (gone > i * third) drawRoad(i * third, Math.min(gone, (i + 1) * third), colors[1 + i], 0.66);
  }
  drawHouse(...middleOf(road[0]));
  const [x, y] = middleOf(road[road.length - 1]);
  noStroke();
  fill(colors[4]);
  circle(x, y, cell * 0.6);
  fill(colors[3]);
  circle(x, y, cell * 0.3);
  const [px, py] = placeAt(gone);
  fill(colors[4]);
  circle(px, py, cell * 0.36);
  Grain.cover(paperGrain);
}

function placeAt(far) {
  const i = Math.min(road.length - 2, Math.floor(far));
  const [ax, ay] = middleOf(road[i]);
  const [bx, by] = middleOf(road[i + 1]);
  return [lerp(ax, bx, far - i), lerp(ay, by, far - i)];
}

function drawRoad(from, to, paint, part) {
  const context = drawingContext;
  context.strokeStyle = paint;
  context.lineWidth = cell * part;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(...placeAt(from));
  // Corners are rounded, so that the road looks walked.
  for (let i = Math.floor(from) + 1; i < to; i += 1) {
    const end = i + 1 < to ? placeAt(i + 0.5) : placeAt(Math.min(to, i + 0.5));
    context.quadraticCurveTo(...middleOf(road[i]), ...end);
  }
  context.lineTo(...placeAt(to));
  context.stroke();
}

function drawHouse(x, y) {
  const size = cell * 0.34;
  noStroke();
  fill(colors[4]);
  rect(x - size * 0.8, y - size * 0.2, size * 1.6, size * 1.1);
  triangle(x - size * 1.15, y - size * 0.1, x + size * 1.15, y - size * 0.1, x, y - size * 1.15);
  fill(colors[1]);
  rect(x - size * 0.22, y + size * 0.25, size * 0.44, size * 0.65);
}
