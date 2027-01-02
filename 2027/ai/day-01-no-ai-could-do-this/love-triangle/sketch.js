// Love Triangle. Genuary 2027, day 1: "No AI could do this."
// Three people stand at the corners of a triangle. Each one walks towards the next, who is walking
// towards somebody else. Every few steps, a new triangle is drawn between them.

const BEAT = 9; // frames between two triangles

let w;
let h;
let colors;
let paperGrain;
let triangles;
let stride; // the part of the way that is walked between two triangles
let most; // triangles drawn inside each other
let now;
let nextTurn;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Love Triangle',
    theme: 'No AI could do this.',
    meaning: 'She loves him, he loves someone else, and that one loves her. They all walk straight towards the one they love, and so they go round and round and nobody gets there until the very end. An AI can write you a love letter in a second. It can’t do anything this foolish.',
    hint: 'Tap a triangle, and everyone in it falls for the other one.',
    palette: { name: 'Valentine', colors: ['#F7C6C9', '#C81D4E', '#FF7F50', '#FFF2E0', '#3A0F3D'] },
    settings: [
      { name: 'size', label: 'Triangles', min: 1, max: 9, step: 1, value: 5 },
      { name: 'stride', label: 'Steps', min: 1, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'There is one person at every corner of a triangle. Everybody heads straight for the next person around it.',
      'They all walk the same part of the way, and a new triangle is drawn between them in the other colour. Then they look up and head for that person again.',
      'Nobody walks in a curve. The curves come from everybody’s target moving.',
      'The mathematics is the curve of pursuit, also called the mice problem: en.wikipedia.org/wiki/Mice_problem',
      'After a while, the three in one triangle fall for the other person, and it all starts again the other way round.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Triangles: how the page is divided, and which colours each triangle has.',
      'Hearts: who loves whom, and when they change their minds.',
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

  Piece.chance('triangles');
  stride = (0.04 + settings.stride * 0.015) * random([0.7, 1, 1.5]);
  most = Math.min(44, Math.ceil(Math.log(0.03) / Math.log(1 - 1.5 * stride)));
  const size = 1.25 ** (5 - settings.size);
  const pairs = random([[[4, 3], [1, 0]], [[1, 3], [4, 0]], [[1, 0], [2, 3]], [[4, 0], [4, 2]], [[1, 3], [2, 4], [0, 4]]]);
  triangles = random([fanOut, lineUp, lineUp, shake, shake])(size).map((corners, i) => ({ corners, inks: pairs[i % pairs.length] }));

  Piece.chance('hearts'); // last, because it carries on while the piece runs
  now = 0;
  const flow = random([true, true, false]); // whether neighbours turn opposite ways, so that curves run on
  const all = random() < 0.5;
  triangles.forEach((one, i) => {
    one.way = flow ? (i % 2) : floor(random(2));
    one.since = -(all ? 0 : floor(random(160)));
    one.under = null;
  });
  nextTurn = 560;
}

// Triangles around one point.
function fanOut() {
  const [x, y] = [w * random(0.25, 0.75), h * random(0.25, 0.75)];
  const edge = [[0, 0], [w / 2, 0], [w, 0], [w, h / 2], [w, h], [w / 2, h], [0, h], [0, h / 2]];
  const used = random() < 0.5 ? edge : edge.filter((_, i) => i % 2 === 0);
  return used.map((p, i) => [[x, y], p, used[(i + 1) % used.length]]);
}

// A grid of points, with every square cut in two.
function lineUp(size, loose = 0) {
  const wanted = random([1, 2, 2, 3, 4]) / size;
  const cols = Math.max(1, Math.round((wanted * w) / Math.min(w, h)));
  const rows = Math.max(1, Math.round((wanted * h) / Math.min(w, h)));
  const points = [];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) {
      points.push([
        (i + (i > 0 && i < cols ? random(-loose, loose) : 0)) * (w / cols),
        (j + (j > 0 && j < rows ? random(-loose, loose) : 0)) * (h / rows),
      ]);
    }
  }
  const star = random() < 0.6; // whether the cuts meet in stars or all lean the same way
  const found = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const a = points[j * (cols + 1) + i];
      const b = points[j * (cols + 1) + i + 1];
      const c = points[(j + 1) * (cols + 1) + i + 1];
      const d = points[(j + 1) * (cols + 1) + i];
      if (star && (i + j) % 2) found.push([a, b, d], [c, d, b]);
      else found.push([a, b, c], [c, d, a]);
    }
  }
  return found;
}

function shake(size) {
  return lineUp(size, 0.33);
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  if (now >= nextTurn) {
    fallAgain(random(triangles));
    nextTurn = now + floor(random(500, 900) / triangles.length) + 24;
  }
}

function fallAgain(one) {
  if (now - one.since < BEAT * 6) return;
  one.under = { way: one.way, count: countOf(one) };
  one.way = 1 - one.way;
  one.since = now;
}

const countOf = ({ since }) => Math.min(most, Math.floor((now - since) / BEAT));

function tap(x, y) {
  const side = ([ax, ay], [bx, by]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const one = triangles.find(({ corners: [a, b, c] }) => {
    const sides = [side(a, b), side(b, c), side(c, a)];
    return sides.every((s) => s >= 0) || sides.every((s) => s <= 0);
  });
  if (one) fallAgain(one);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  strokeJoin(ROUND);
  strokeWeight(1);
  noStroke();
  for (const one of triangles) {
    strokeWeight(1);
    const count = countOf(one);
    if (one.under && count < most) drawWalk(one, one.under.way, one.under.count, 0);
    drawWalk(one, one.way, count, ((now - one.since) % BEAT) / BEAT);
    drawPeople(one, count);
  }
  Grain.cover(paperGrain);
}

const walked = (points, way, part) => points.map(([x, y], i) => {
  const [tx, ty] = points[(i + (way ? 1 : 2)) % 3];
  return [x + (tx - x) * part, y + (ty - y) * part];
});

function drawWalk({ corners, inks }, way, count) {
  let points = corners;
  for (let i = 0; i <= count; i += 1) {
    fill(colors[inks[i % 2]]);
    if (!i) stroke(colors[inks[0]]); // closes the hairline between two triangles
    triangle(...points.flat());
    noStroke();
    points = walked(points, way, stride);
  }
}

// The three people, while they are still on their way.
function drawPeople({ corners, inks, way, since }, count) {
  if (count >= most) return;
  let points = corners;
  for (let i = 0; i < count; i += 1) points = walked(points, way, stride);
  points = walked(points, way, (stride * ((now - since) % BEAT)) / BEAT);
  const size = Math.sqrt(w * h) * 0.016;
  stroke(colors[inks[0]]);
  strokeWeight(size * 0.3);
  fill(colors[inks[1]]);
  for (const [x, y] of points) circle(x, y, size);
  noStroke();
}
