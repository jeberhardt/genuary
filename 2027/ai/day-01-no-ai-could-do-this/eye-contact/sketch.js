// Eye Contact. Genuary 2027, day 1: "No AI could do this."
// Every eye looks at the other eyes it can see, one after another. When two eyes look at each other at
// the same moment, they stay that way for a while.

let w;
let h;
let colors;
let paperGrain;
let eyes;
let patience; // about how long an eye looks at another
let bond; // about how long two eyes stay together
let pairs; // how many pairs there have been
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Eye Contact',
    theme: 'No AI could do this.',
    meaning: 'Look someone in the eye, and they look back. That takes two people, in one place, at one moment. An AI can recognise millions of eyes in pictures, but it has none of its own, so nobody has ever met its gaze. Here every eye is searching for one that looks back.',
    hint: 'Tap an eye, and it will look at you.',
    palette: { name: 'Glance', colors: ['#F26B5B', '#FFF4DF', '#FFC93C', '#1F9E9A', '#231942'] },
    settings: [
      { name: 'eyes', label: 'Eyes', min: 1, max: 9, step: 1, value: 5 },
      { name: 'patience', label: 'Patience', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'Every eye looks at one other eye. It can’t look past an eye that is in the way, or meet one across a bar.',
      'After a while it looks at the next one it can see, from the nearest to the farthest, and then starts again.',
      'If two eyes are looking at each other, they have met. They take the same colour, a bar joins them, and they stop searching.',
      'Eyes that have met are no longer looked at by the others. After some time they let go and search again.',
      'The mathematics is matching: joining things in pairs when each of them can only see some of the others. Nobody plans the pairs here, so some eyes are usually left alone.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Eyes: how many there are, how big they are and where they sit.',
      'Looks: where every eye looks first, how long each look lasts and how long a pair stays together.',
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
  patience = 14 + settings.patience * 7;
  bond = 260 + settings.patience * 60;

  Piece.chance('eyes');
  eyes = [];
  const scale = 1.35 ** (5 - settings.eyes);
  const plan = random(['grid', 'bricks', 'mixed', 'mixed', 'mixed']);
  if (plan === 'mixed') scatter(scale);
  else lineUp(plan, scale);
  for (const eye of eyes) eye.sees = whatItSees(eye);

  Piece.chance('looks'); // last, because it carries on while the piece runs
  now = 0;
  pairs = 0;
  for (const eye of eyes) {
    eye.at = floor(random(100));
    eye.look = [0, 0];
    eye.met = null;
    eye.until = floor(random(10, patience));
  }
}

// Rows of eyes of one size.
function lineUp(plan, scale) {
  const size = Math.min(w, h) / Math.max(2, Math.round(random([3, 4, 5, 7]) / scale));
  const cols = Math.max(1, Math.round(w / size));
  const rows = Math.max(1, Math.round(h / size));
  const [dx, dy] = [w / cols, h / rows];
  for (let j = 0; j < rows; j += 1) {
    const shift = plan === 'bricks' && j % 2 ? 0.5 : 0;
    for (let i = 0; i < cols - (shift ? 1 : 0); i += 1) {
      eyes.push({ x: (i + 0.5 + shift) * dx, y: (j + 0.5) * dy, size: Math.min(dx, dy) * 0.43 });
    }
  }
}

// Big eyes first, then smaller ones wherever they fit.
function scatter(scale) {
  const unit = Math.sqrt(w * h) * scale;
  const biggest = random([0.28, 0.21, 0.15, 0.1]);
  for (let size = unit * biggest; size > unit * 0.032; size *= 0.72) {
    for (let k = 0; k < 90; k += 1) {
      const [x, y] = [random(w), random(h)];
      const edge = Math.min(x, y, w - x, h - y);
      if (edge > size * 1.06 && eyes.every((o) => Math.hypot(o.x - x, o.y - y) > (o.size + size) * 1.08)) eyes.push({ x, y, size });
    }
  }
}

// The eyes with nothing in between, nearest first.
function whatItSees(eye) {
  const clear = (other) => eyes.every((block) => {
    if (block === eye || block === other) return true;
    const [dx, dy] = [other.x - eye.x, other.y - eye.y];
    const t = ((block.x - eye.x) * dx + (block.y - eye.y) * dy) / (dx * dx + dy * dy);
    if (t <= 0 || t >= 1) return true;
    return Math.hypot(eye.x + dx * t - block.x, eye.y + dy * t - block.y) > block.size + barOf(eye, other) / 2;
  });
  const far = (other) => Math.hypot(other.x - eye.x, other.y - eye.y) - other.size;
  return eyes.filter((other) => other !== eye && clear(other)).sort((a, b) => far(a) - far(b)).slice(0, 8);
}

// The width of the bar between two eyes.
const barOf = (a, b) => Math.min(a.size, b.size) * 0.7;

// ---- Looking ----------------------------------------------------------------------------------

function step() {
  now += 1;
  for (const eye of eyes) {
    if (now >= eye.until) {
      if (eye.met) letGo(eye);
      eye.shy = false;
      lookOn(eye);
    }
  }
  for (const eye of eyes) {
    const other = eye.target;
    if (other && !eye.met && !other.met && !other.shy && other.target === eye && settled(eye) && settled(other) && isOpen(eye, other)) meet(eye, other);
    const goal = eye.target ? towards(eye, eye.target) : [0, 0];
    eye.look = eye.look.map((v, i) => v + (goal[i] - v) * 0.16);
  }
}

// Whether the line between two eyes crosses no bar.
function isOpen(a, b) {
  const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return !eyes.some((c) => {
    const d = c.met;
    return d && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  });
}

function towards(eye, other) {
  const far = Math.hypot(other.x - eye.x, other.y - eye.y);
  return [(other.x - eye.x) / far, (other.y - eye.y) / far];
}

function settled(eye) {
  const goal = towards(eye, eye.target);
  return Math.hypot(goal[0] - eye.look[0], goal[1] - eye.look[1]) < 0.15;
}

// Goes on to the next free eye.
function lookOn(eye) {
  const free = eye.sees.filter((other) => !other.met && !other.shy);
  eye.until = now + floor(random(0.7, 1.5) * patience);
  if (!free.length) {
    eye.target = null;
    return;
  }
  eye.at = (eye.at + 1) % free.length;
  eye.target = free[eye.at];
}

function meet(a, b) {
  const until = now + floor(random(0.6, 1.6) * bond);
  pairs += 1;
  for (const eye of [a, b]) {
    eye.ink = 2 + (pairs % 2);
    eye.since = now;
    eye.until = until;
  }
  a.met = b;
  b.met = a;
}

function letGo(eye) {
  const other = eye.met;
  eye.met = null;
  other.met = null;
  other.until = now + 1;
}

function tap(x, y) {
  const eye = eyes.find((other) => Math.hypot(other.x - x, other.y - y) < other.size);
  if (!eye) return;
  if (eye.met) letGo(eye);
  eye.target = null; // it looks straight out
  eye.shy = true;
  eye.until = now + 300;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  for (const eye of eyes) {
    const other = eye.met;
    if (!other || eyes.indexOf(eye) > eyes.indexOf(other)) continue;
    const t = Math.min(1, (now - eye.since) / 20);
    const [mx, my] = [(eye.x + other.x) / 2, (eye.y + other.y) / 2];
    stroke(colors[eye.ink]);
    strokeCap(SQUARE);
    strokeWeight(barOf(eye, other));
    if (t === 1) {
      line(eye.x, eye.y, other.x, other.y);
    } else {
      line(lerp(eye.x, mx, t), lerp(eye.y, my, t), eye.x, eye.y);
      line(lerp(other.x, mx, t), lerp(other.y, my, t), other.x, other.y);
    }
  }
  noStroke();
  eyes.forEach(drawEye);
  Grain.cover(paperGrain);
}

// Four circles, one in the other, that all lean towards what the eye is looking at.
function drawEye({ x, y, size, look, met, ink, shy }) {
  const rings = [
    [1, met ? colors[ink] : colors[4], 0],
    [0.76, colors[1], 0.2],
    [0.46, shy ? colors[0] : met ? colors[ink] : colors[4], 0.45],
    [0.22, met || shy ? colors[4] : colors[1], 0.6],
  ];
  for (const [part, paint, lean] of rings) {
    fill(paint);
    circle(x + look[0] * size * lean, y + look[1] * size * lean, size * 2 * part);
  }
}
