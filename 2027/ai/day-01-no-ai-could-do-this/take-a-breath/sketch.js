// Take a Breath. Genuary 2027, day 1: "No AI could do this."
// Everyone breathes in until they bump into somebody. Then both breathe out, and there is room again.

let w;
let h;
let colors;
let paperGrain;
let bodies;
let sides; // directions in which a body is flat. None makes it round
let smallest;
let speed;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Take a Breath',
    theme: 'No AI could do this.',
    meaning: 'In, and out. You have done it some twenty thousand times since this time yesterday, mostly without noticing. An AI has never done it once. It can’t sigh, or hold its breath, or stop to catch it. Stay here for a minute and breathe along with one of these.',
    hint: 'Tap to add someone, or tap someone to make them breathe out.',
    palette: { name: 'Fresh Air', colors: ['#0E7C7B', '#F7E8C8', '#F0644B', '#6CC3B5', '#1B1F3B'] },
    settings: [
      { name: 'bodies', label: 'Bodies', min: 1, max: 9, step: 1, value: 5 },
      { name: 'speed', label: 'Speed', min: 1, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'Everyone breathes in, and gets bigger, until they touch somebody or the edge of the page.',
      'If two bodies touch, both breathe out until they are small. Then they breathe in again.',
      'Everyone has one colour while breathing in and another while breathing out. The large shape behind them shows how big their last breath was.',
      'Nobody is given a size. How deeply you can breathe depends on when your neighbours do.',
      'The mathematics is packing: how things fill a space without overlapping. Here the packing never settles, because everyone keeps making room.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Bodies: their shape, which way they are turned, how many there are and where they are.',
      'Breaths: how fast everyone breathes, and where in a breath they start.',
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

  Piece.chance('bodies');
  const flat = random([0, 2, 2, 2, 3]); // round, four-sided or six-sided
  const turn = random([0, QUARTER_PI, random(PI)]);
  sides = Array.from({ length: flat }, (_, i) => [Math.cos(turn + (i * PI) / flat), Math.sin(turn + (i * PI) / flat)]);
  const unit = Math.sqrt(w * h);
  const gap = unit * random([0.1, 0.14, 0.2, 0.28]) * 1.18 ** (5 - settings.bodies);
  smallest = gap * 0.13;
  speed = (settings.speed * unit) / 5200;
  bodies = [];
  const inRows = random() < 0.25;
  if (inRows) {
    const [cols, rows] = [Math.max(2, Math.round(w / gap / 1.3)), Math.max(2, Math.round(h / gap / 1.3))];
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) bodies.push({ x: ((i + 0.5) * w) / cols, y: ((j + 0.5) * h) / rows });
  } else {
    for (let k = 0; k < 1500; k += 1) {
      const [x, y] = [random(w), random(h)];
      if (Math.min(x, y, w - x, h - y) < gap * 0.4) continue;
      if (bodies.every((one) => Math.hypot(one.x - x, one.y - y) > gap)) bodies.push({ x, y });
    }
  }

  Piece.chance('breaths'); // last, because newcomers are given a speed while the piece runs
  now = 0;
  for (const one of bodies) wakeUp(one);
  for (let i = 0; i < 900; i += 1) breathe();
}

function wakeUp(one) {
  one.size = smallest * random(1, 1.6);
  one.in = true;
  one.peak = 0;
  one.speed = random(0.6, 1.5);
}

// How far apart two bodies are, measured the way their shape grows.
function spanOf(dx, dy) {
  if (!sides.length) return Math.hypot(dx, dy);
  return Math.max(...sides.map(([a, b]) => Math.abs(dx * a + dy * b)));
}

// How far the edge of the page is, measured the same way.
function edgeOf({ x, y }) {
  const near = [x, w - x, y, h - y];
  if (!sides.length) return Math.min(...near);
  // A shape reaches furthest sideways at one of its corners.
  const corner = cornersOf(1);
  const across = Math.max(...corner.map((p) => p[0]));
  const down = Math.max(...corner.map((p) => p[1]));
  return Math.min(near[0] / across, near[1] / across, near[2] / down, near[3] / down);
}

// The corners of a body, around its middle.
function cornersOf(size) {
  const count = sides.length * 2;
  const reach = size / Math.cos(PI / count);
  const first = Math.atan2(sides[0][1], sides[0][0]) + PI / count;
  return Array.from({ length: count }, (_, i) => [Math.cos(first + (i * TWO_PI) / count) * reach, Math.sin(first + (i * TWO_PI) / count) * reach]);
}

// ---- Breathing --------------------------------------------------------------------------------

function breathe() {
  for (const one of bodies) {
    if (one.in) one.size += speed * one.speed;
    else one.size -= Math.max(speed * 0.6, (one.size - smallest) * 0.022);
    if (!one.in && one.size <= smallest) one.in = true;
  }
  for (let i = 0; i < bodies.length; i += 1) {
    const one = bodies[i];
    if (one.in && one.size >= edgeOf(one)) breatheOut(one);
    for (let k = i + 1; k < bodies.length; k += 1) {
      const other = bodies[k];
      if (!one.in && !other.in) continue;
      const room = spanOf(one.x - other.x, one.y - other.y);
      if (one.size + other.size < room) continue;
      for (const body of [one, other]) if (body.in) breatheOut(body);
    }
  }
}

function breatheOut(one) {
  one.in = false;
  one.peak = one.size;
}

function step() {
  now += 1;
  breathe();
}

function tap(x, y) {
  const found = bodies.find((one) => spanOf(one.x - x, one.y - y) < Math.max(one.size, smallest * 1.5));
  if (found) {
    if (found.in) breatheOut(found);
    return;
  }
  const one = { x, y };
  wakeUp(one);
  one.size = 0;
  bodies.push(one);
  if (bodies.length > 120) bodies.shift();
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  noStroke();
  for (const one of bodies) drawBody(one, one.peak, colors[3]);
  for (const one of bodies) drawBody(one, one.size, colors[one.in ? 1 : 2]);
  for (const one of bodies) drawBody(one, Math.min(one.size, smallest * 0.8), colors[4]);
  Grain.cover(paperGrain);
}

function drawBody({ x, y }, size, paint) {
  fill(paint);
  if (!sides.length) {
    circle(x, y, size * 2);
    return;
  }
  beginShape();
  for (const [dx, dy] of cornersOf(size)) vertex(x + dx, y + dy);
  endShape(CLOSE);
}
