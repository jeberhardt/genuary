// Fridge Door. Genuary 2027, day 1: "No AI could do this."
// Children's crayon drawings on a fridge. They are drawn as you watch, by a hand that wobbles.

const PACE = 4; // dots the crayon moves in a frame
const DOT = 0.012; // how far apart the dots are, where 1 is the short side of a page
const FALL = 46; // frames an old drawing takes to drop away

let unit;
let colors;
let paperGrain;
let inkGrain;
let crayons; // for every colour, a light and a hard press
let density;
let door; // the seam and the handle
let pages;
let age;
let now;
let nextPage;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Fridge Door',
    theme: 'No AI could do this.',
    meaning: 'These drawings aren’t good, and that was never the point. They go up on the fridge because of who made them. An AI can draw a better house, but it can’t be four years old, and it can’t be yours.',
    hint: 'Tap a drawing to take it down and get a new one.',
    palette: { name: 'Crayon Box', colors: ['#45B5A6', '#E4472F', '#FFC533', '#FFF5DF', '#2B2453'] },
    settings: [
      { name: 'pages', label: 'Drawings', min: 2, max: 16, step: 1, value: 8 },
      { name: 'age', label: 'Age of the artists', min: 2, max: 10, step: 1, value: 5 },
    ],
    rules: [
      'Every page gets a subject: a family, a house, a cat, a car, flowers, a rainbow, a monster or just a scribble.',
      'Each subject is a list of lines to aim for. The crayon follows them from first to last, in the order a child might draw them.',
      'The hand never quite gets there. It drifts at random and is always being pulled back to the line, which is called an Ornstein–Uhlenbeck process. More about it: en.wikipedia.org/wiki/Ornstein–Uhlenbeck_process',
      'Age sets how hard the pull is and how big the wobble is. Younger artists also do more scribbles.',
      'Crayon only sticks to the high parts of rough paper. The roughness belongs to the paper, so the same gaps show through every line that crosses them.',
      'After a while the drawing that has been up longest comes down, and a new one goes up.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Pages: their size and tilt, and the magnets.',
      'Drawings: the subject, everything in it, the colours, and some of the letters being back to front.',
      'Hand: every wobble.',
      'Paper: where it is rough.',
      'Grain: the specks in the background and in the ink.',
    ],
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
  colors = Piece.lightAt(3, palette.colors);
  unit = Math.sqrt(w * h);
  density = pixelDensity();
  age = settings.age;
  now = 0;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);
  inkGrain = Grain.tile(colors[0], 0.2, 0.3);
  Piece.chance('paper');
  crayons = makeCrayons();

  Piece.chance('pages');
  layOut(w, h, settings.pages);

  Piece.chance('drawings'); // last, because it carries on while the piece runs
  const fresh = shuffle(pages.map((_, i) => i)).slice(0, 2);
  const subjects = subjectsFor(pages.length);
  pages.forEach((page, i) => {
    startDrawing(page, subjects[i]);
    if (!fresh.includes(i)) while (page.at < page.dots.length) crayonOn(page, 500);
    page.since = -1e6 + i;
  });
  nextPage = 700;
}

// Pages go in rows. The seam between the freezer and the fridge falls between two of them.
function layOut(w, h, count) {
  const edge = unit * 0.025;
  const right = unit * 0.1; // room for the handles
  const wide = w - right - edge;
  const rows = Math.max(1, Math.round(Math.sqrt((count * h * 1.1) / wide)));
  const tall = (h - edge * 2) / rows;
  const seam = rows > 1 ? edge + tall * (rows > 3 ? 2 : 1) : h * 0.08;
  door = { seam, handle: w - right * 0.62, thick: right * 0.34, w, h };
  pages = [];
  for (let row = 0; row < rows; row += 1) {
    const from = Math.round((row * count) / rows);
    const many = Math.round(((row + 1) * count) / rows) - from;
    const shares = Array.from({ length: many }, () => random(0.8, 1.25));
    const all = shares.reduce((sum, share) => sum + share, 0);
    let x = edge;
    for (const share of shares) {
      const room = (share / all) * wide;
      const upright = room < tall;
      const short = Math.min(upright ? room : tall, (upright ? tall : room) / 1.3) * random(0.88, 0.95);
      const [pw, ph] = upright ? [short, short * 1.3] : [short * 1.3, short];
      pages.push({
        x: x + room / 2 + random(-0.5, 0.5) * (room - pw) * 0.6, y: edge + tall * (row + 0.5) + random(-0.2, 0.5) * (tall - ph) * 0.6,
        w: pw, h: ph, short, tilt: random(-0.07, 0.07), old: null,
        magnets: makeMagnets(pw / short),
      });
      x += room;
    }
  }
}

function makeMagnets(wide) {
  const one = (x) => ({ x, y: random(0.05, 0.08), kind: random(['disc', 'disc', 'square', 'heart', 'star']), color: random([1, 2, 4, 0]), turn: random(-0.4, 0.4) });
  return random() < 0.7 ? [one(wide / 2 + random(-0.08, 0.08))] : [one(0.1), one(wide - 0.1)];
}

// Rough paper, as a tile. Pressing lightly only reaches the highest parts.
function makeCrayons() {
  const size = 192;
  const rough = new Float32Array(size * size);
  const noise_ = Float32Array.from({ length: size * size }, () => random());
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) sum += noise_[((y + dy + size) % size) * size + ((x + dx + size) % size)];
      }
      rough[y * size + x] = sum / 9;
    }
  }
  return colors.map((paint) => [0.52, 0.4].map((level) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    const image = context.createImageData(size, size);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(paint.slice(i, i + 2), 16));
    for (let i = 0; i < rough.length; i += 1) {
      const cover = Math.max(0, Math.min(1, (rough[i] - level) / 0.07 + 0.5));
      image.data.set([r, g, b, cover * 235], i * 4);
    }
    context.putImageData(image, 0, 0);
    return context.createPattern(canvas, 'repeat');
  }));
}

// ---- Drawings ---------------------------------------------------------------------------------

const SUBJECTS = { family, house, cat, car, flowers, rainbow, monster, scribble };

// Every subject once before any comes round again. Scribbles are for the very young.
function subjectsFor(count) {
  const list = [];
  const names = Object.keys(SUBJECTS).filter((one) => one !== 'scribble' || age < 7);
  while (list.length < count) list.push(...shuffle(names));
  return list.slice(0, count).map((one) => (random() < (4 - age) * 0.25 ? 'scribble' : one));
}

function startDrawing(page, subject) {
  page.subject = subject;
  page.canvas = document.createElement('canvas');
  page.canvas.width = Math.ceil(page.w * density);
  page.canvas.height = Math.ceil(page.h * density);
  page.context = page.canvas.getContext('2d');
  page.context.lineCap = 'round';
  page.context.lineJoin = 'round';
  const lines = [];
  SUBJECTS[subject](lines, page.w / page.short, page.h / page.short);
  page.dots = lines.flatMap(wobble);
  page.at = 0;
  page.since = now;
}

// Turns a line to aim for into the line that gets drawn. The hand drifts, and is pulled back.
function wobble({ color: paint, points, wide }) {
  const pull = 0.03 + age * 0.012;
  const shake = 0.011 / (age + 1.2);
  let [dx, dy, vx, vy] = [randomGaussian() * shake, randomGaussian() * shake, 0, 0];
  const dots = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / DOT));
    for (let k = i ? 1 : 0; k <= count; k += 1) {
      vx = vx * 0.8 + randomGaussian() * shake;
      vy = vy * 0.8 + randomGaussian() * shake;
      dx += vx - dx * pull;
      dy += vy - dy * pull;
      dots.push({ x: x0 + ((x1 - x0) * k) / count + dx, y: y0 + ((y1 - y0) * k) / count + dy, paint, wide, first: !dots.length });
    }
  }
  return dots;
}

// Ways to aim: a line, a loop that overshoots, and colouring in.
const aim = (lines, paint, points, wide = 1) => lines.push({ color: paint, points, wide });

function loop_(lines, paint, x, y, rx, ry = rx, wide = 1) {
  const start = random(-2.2, -1);
  aim(lines, paint, Array.from({ length: 25 }, (_, i) => [x + Math.cos(start + i * 0.275) * rx, y + Math.sin(start + i * 0.275) * ry]), wide);
}

const oval = (x, y, rx, ry = rx) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.3927) * rx, y + Math.sin(i * 0.3927) * ry]);
const block = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

// Back and forth across a shape, sometimes stopping short and sometimes going over the edge.
function colourIn(lines, paint, corners, gap = 0.032) {
  const angle = random(-1.1, -0.5);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turned = corners.map(([x, y]) => [x * c + y * s, y * c - x * s]);
  const ys = turned.map(([, y]) => y);
  const points = [];
  let right = false;
  for (let y = Math.min(...ys) + gap / 2; y < Math.max(...ys); y += gap * random(0.7, 1.3)) {
    const across = [];
    turned.forEach(([x0, y0], i) => {
      const [x1, y1] = turned[(i + 1) % turned.length];
      if (y0 <= y !== y1 <= y) across.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
    });
    if (across.length < 2) continue;
    const ends = [Math.min(...across) + random(-0.018, 0.024), Math.max(...across) + random(-0.024, 0.018)];
    if (right) ends.reverse();
    right = !right;
    for (const x of ends) points.push([x * c - y * s, x * s + y * c]);
  }
  if (points.length > 1) aim(lines, paint, points, 1.25);
}

function sun(lines, w) {
  const left = random() < 0.5;
  const x = left ? 0.02 : w - 0.02;
  aim(lines, 2, Array.from({ length: 9 }, (_, i) => [x + Math.cos(i * 0.196) * 0.2 * (left ? 1 : -1), 0.02 + Math.sin(i * 0.196) * 0.2]), 1.2);
  colourIn(lines, 2, [[x, 0.02], ...Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * 0.314) * 0.18 * (left ? 1 : -1), 0.02 + Math.sin(i * 0.314) * 0.18])]);
  for (let i = 0; i < 5; i += 1) {
    const [cx, cy] = [Math.cos(0.12 + i * 0.33) * (left ? 1 : -1), Math.sin(0.12 + i * 0.33)];
    aim(lines, 2, [[x + cx * 0.25, 0.02 + cy * 0.25], [x + cx * 0.36, 0.02 + cy * 0.36]], 1.2);
  }
}

function grass(lines, w, y) {
  const points = [];
  for (let x = 0.04; x < w - 0.04; x += 0.035) points.push([x, y + random(0.01, 0.04)], [x + 0.014, y - random(0.02, 0.06)]);
  aim(lines, 0, points, 1.1);
}

function face(lines, x, y, r, paint = 4) {
  for (const side of [-1, 1]) loop_(lines, paint, x + side * r * 0.36, y - r * 0.15, r * 0.07);
  aim(lines, paint, Array.from({ length: 7 }, (_, i) => [x + Math.cos(0.3 + i * 0.42) * r * 0.55, y + r * 0.1 + Math.sin(0.3 + i * 0.42) * r * 0.45]));
}

// Capital letters, each as strokes in a square.
const LETTERS = {
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.2, 0.6], [0.8, 0.6]]],
  C: [[[1, 0.15], [0.5, 0], [0, 0.5], [0.5, 1], [1, 0.85]]],
  D: [[[0, 0], [0, 1]], [[0, 0], [0.8, 0.2], [0.9, 0.7], [0, 1]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]],
  M: [[[0, 1], [0.1, 0], [0.5, 0.7], [0.9, 0], [1, 1]]],
  O: [[[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5], [0.5, 0]]],
  S: [[[1, 0.1], [0.3, 0], [0.1, 0.35], [0.9, 0.6], [0.7, 1], [0, 0.9]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0.1, 0.9], [0.9, 0.9], [1, 0]]],
  R: [[[0, 1], [0, 0], [0.9, 0.2], [0, 0.5], [1, 1]]],
};

function letters(lines, word, x, y, size, paint = 4) {
  [...word].forEach((letter, i) => {
    const back = random() < 0.28;
    const left = x + (i - word.length / 2) * size * 1.15;
    const drop = random(-0.15, 0.15) * size;
    for (const strokes of LETTERS[letter]) {
      aim(lines, paint, strokes.map(([u, v]) => [left + (back ? 1 - u : u) * size * 0.8, y + drop + v * size]), 0.9);
    }
  });
}

function family(lines, w, h) {
  const ground = h - 0.09;
  sun(lines, w);
  grass(lines, w, ground + 0.03);
  const count = Math.round(w / 0.33);
  const names = shuffle(['MUM', 'DAD', 'ME', 'CAT', 'MUM']).slice(0, count);
  const space = (w - 0.1) / count;
  names.forEach((who, i) => {
    const x = 0.05 + space * (i + 0.5);
    const tall = { MUM: 0.52, DAD: 0.58, ME: 0.38, CAT: 0.24 }[who] * random(0.9, 1.1);
    const r = tall * 0.21;
    const top_ = ground - tall;
    const paint = random([0, 1, 4]);
    if (who === 'CAT') {
      smallCat(lines, x, ground, 0.2, paint);
    } else {
      loop_(lines, 4, x, top_ + r, r);
      face(lines, x, top_ + r, r);
      const neck = top_ + r * 2;
      const hip = neck + tall * 0.34;
      const skirt = random() < 0.5;
      const body = skirt ? [[x, neck], [x + r * 1.1, hip], [x - r * 1.1, hip]] : block(x - r * 0.6, neck, r * 1.2, hip - neck);
      aim(lines, paint, [...body, body[0]]);
      colourIn(lines, paint, body);
      for (const side of [-1, 1]) {
        aim(lines, 4, [[x + side * r * 0.4, hip], [x + side * r * 0.5, ground], [x + side * r * 1, ground]]);
        aim(lines, 4, [[x + side * r * 0.4, neck + tall * 0.07], [x + side * space * 0.44, neck + tall * random(0.05, 0.22)]]);
      }
      // Hair: long, spiky or curly.
      const long = random([0.3, 1, 1.7]);
      for (let k = -3; k <= 3; k += 1) {
        const a = -Math.PI / 2 + k * 0.36;
        aim(lines, random() < 0.7 ? 4 : 1, [[x + Math.cos(a) * r, top_ + r + Math.sin(a) * r], [x + Math.cos(a) * r * 1.25, top_ + r + Math.sin(a) * r * 1.25 + r * (long - 0.5) * Math.abs(k) * 0.3]]);
      }
    }
    letters(lines, who, x, Math.max(0.3, top_ - 0.16), 0.062, random([1, 4]));
  });
}

function house(lines, w, h) {
  const ground = h - 0.14;
  const wide = Math.min(0.56, w * 0.5);
  const x = w * 0.5 - wide / 2 + random(-0.06, 0.06);
  const y = ground - 0.38;
  const [wall, roof] = shuffle([0, 1, 2]);
  aim(lines, 4, [[x + wide * 0.72, y - 0.1], [x + wide * 0.72, y - 0.3], [x + wide * 0.88, y - 0.3], [x + wide * 0.88, y - 0.03]]);
  const smoke = Array.from({ length: 40 }, (_, i) => [x + wide * 0.8 + i * 0.004 + Math.cos(i * 0.7) * 0.035, y - 0.34 - i * 0.0062 + Math.sin(i * 0.7) * 0.035]);
  aim(lines, 4, smoke.filter(([, v]) => v > 0.05), 0.8);
  aim(lines, 4, [...block(x, y, wide, 0.38), [x, y]]);
  const top_ = [[x - 0.05, y], [x + wide / 2, y - 0.27], [x + wide + 0.05, y]];
  aim(lines, roof, [...top_, top_[0]]);
  colourIn(lines, roof, top_);
  aim(lines, 4, [[x + wide * 0.4, ground], [x + wide * 0.4, ground - 0.2], [x + wide * 0.62, ground - 0.2], [x + wide * 0.62, ground]]);
  colourIn(lines, wall, block(x + wide * 0.41, ground - 0.19, wide * 0.2, 0.18));
  for (const at of [0.08, 0.7]) {
    const [u, v, s] = [x + wide * at, y + 0.07, wide * 0.22];
    aim(lines, 4, [...block(u, v, s, s), [u, v]]);
    aim(lines, 4, [[u + s / 2, v], [u + s / 2, v + s]], 0.8);
    aim(lines, 4, [[u, v + s / 2], [u + s, v + s / 2]], 0.8);
  }
  grass(lines, w, ground + 0.05);
  sun(lines, w);
  flower(lines, x - 0.13, ground + 0.03, 0.2, wall || 1);
  if (w > 1.1) flower(lines, x + wide + 0.16, ground + 0.03, 0.24, roof || 1);
}

function smallCat(lines, x, ground, size, paint) {
  loop_(lines, paint, x, ground - size * 0.42, size * 0.5, size * 0.27);
  loop_(lines, paint, x - size * 0.5, ground - size * 0.8, size * 0.28);
  for (const u of [-0.3, -0.1, 0.15, 0.35]) aim(lines, paint, [[x + u * size, ground - size * 0.2], [x + u * size, ground]]);
  aim(lines, paint, [[x + size * 0.45, ground - size * 0.5], [x + size * 0.75, ground - size * 0.8], [x + size * 0.65, ground - size * 1.1]]);
}

function cat(lines, w, h) {
  const paint = random([1, 2, 0]);
  const [x, y] = [w / 2 + 0.05, h * 0.6];
  const body = Math.min(0.3, w * 0.27);
  loop_(lines, paint, x + 0.08, y, body, 0.17);
  colourIn(lines, paint, oval(x + 0.08, y, body * 0.95, 0.16));
  for (const u of [-0.7, -0.35, 0.35, 0.7]) aim(lines, 4, [[x + 0.08 + u * body, y + 0.13], [x + 0.08 + u * body, y + 0.33], [x + 0.03 + u * body, y + 0.34]]);
  const [hx, hy, r] = [x - body * 0.85, y - 0.2, 0.17];
  loop_(lines, 4, hx, hy, r);
  for (const side of [-1, 1]) aim(lines, 4, [[hx + side * r * 0.9, hy - r * 0.5], [hx + side * r * 0.85, hy - r * 1.6], [hx + side * r * 0.25, hy - r]]);
  face(lines, hx, hy, r);
  for (const side of [-1, 1]) {
    for (const up of [-0.05, 0.02, 0.09]) aim(lines, 4, [[hx + side * r * 0.5, hy + 0.03 + up * 0.5], [hx + side * r * 1.5, hy + 0.02 + up]], 0.7);
  }
  aim(lines, paint, Array.from({ length: 12 }, (_, i) => [x + 0.08 + body + Math.sin(i * 0.5) * 0.06, y - 0.05 - i * 0.027]), 1.6);
  letters(lines, 'CAT', w * 0.68, 0.16, 0.1, random([1, 4]));
}

function car(lines, w, h) {
  const paint = random([0, 1, 2]);
  const ground = h * 0.74;
  const long = w * 0.74;
  const x = (w - long) / 2;
  const roof = [[x + long * 0.24, ground - 0.28], [x + long * 0.34, ground - 0.47], [x + long * 0.7, ground - 0.47], [x + long * 0.8, ground - 0.28]];
  aim(lines, 4, roof);
  for (const u of [0.35, 0.56]) loop_(lines, 4, x + long * (u + 0.07), ground - 0.37, 0.055);
  for (const u of [0.35, 0.56]) face(lines, x + long * (u + 0.07), ground - 0.37, 0.055);
  const body = block(x, ground - 0.28, long, 0.2);
  aim(lines, paint, [...body, body[0]]);
  colourIn(lines, paint, body);
  for (const u of [0.22, 0.76]) {
    for (const r of [0.1, 0.075, 0.04]) loop_(lines, 4, x + long * u, ground - 0.06, r, r, 1.2);
  }
  aim(lines, 4, [[0.05, ground + 0.07], [w - 0.05, ground + 0.07]], 1.3);
  loop_(lines, 2, x + long * 0.97, ground - 0.2, 0.035, 0.035, 1.4);
  for (let i = 0; i < 3; i += 1) loop_(lines, 4, x - 0.02 - i * 0.03, ground - 0.1 - i * 0.07, 0.03 + i * 0.012, 0.03 + i * 0.012, 0.8);
  sun(lines, w);
}

function flower(lines, x, ground, tall, paint) {
  const y = ground - tall;
  const r = 0.03 + tall * 0.07;
  aim(lines, 0, [[x, ground], [x + 0.01, y]], 1.2);
  loop_(lines, 0, x + 0.05, ground - tall * 0.35, 0.045, 0.02);
  const petals = floor(random(5, 8));
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * TWO_PI;
    loop_(lines, paint, x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, r * 0.75, r * 0.75, 1.1);
  }
  colourIn(lines, paint === 2 ? 4 : 2, oval(x, y, r * 0.8), 0.02);
}

function flowers(lines, w, h) {
  grass(lines, w, h - 0.1);
  const count = Math.round(w / 0.24);
  for (let i = 0; i < count; i += 1) flower(lines, (w * (i + 0.5)) / count, h - 0.08, random(0.3, h * 0.6), random([1, 2, 4, 1]));
  sun(lines, w);
}

function rainbow(lines, w, h) {
  const r = Math.min(w * 0.44, h * 0.62);
  const y = Math.min(h - 0.16, h * 0.5 + r * 0.55);
  [1, 2, 0, 4, 1].forEach((paint, i) => {
    for (const extra of [0, 0.028]) {
      const size = r - i * 0.062 - extra;
      const points = Array.from({ length: 21 }, (_, k) => [w / 2 - Math.cos((k / 20) * Math.PI) * size, y - Math.sin((k / 20) * Math.PI) * size]);
      aim(lines, paint, extra ? points.reverse() : points, 1.5);
    }
  });
  for (const side of [-1, 1]) {
    for (const [u, v] of [[-0.07, 0], [0.07, 0], [0, -0.05]]) loop_(lines, 4, w / 2 + side * (r - 0.14) + u, y + 0.03 + v, 0.07, 0.055);
  }
}

function monster(lines, w, h) {
  const paint = random([0, 1, 4]);
  const ink = paint === 4 ? 1 : 4;
  const [x, y] = [w / 2, h * 0.5];
  const [rx, ry] = [Math.min(0.3, w * 0.3), 0.27];
  loop_(lines, paint, x, y, rx, ry, 1.3);
  const legs = floor(random(3, 8));
  for (let i = 0; i < legs; i += 1) {
    const u = ((i + 0.5) / legs - 0.5) * 1.5 * rx;
    aim(lines, paint, [[x + u, y + ry * 0.85], [x + u * 1.2, y + ry + 0.14], [x + u * 1.2 + 0.05, y + ry + 0.14]], 1.2);
  }
  for (const side of [-1, 1]) {
    aim(lines, paint, [[x + side * rx, y], [x + side * (rx + 0.13), y - 0.16]], 1.2);
    for (const a of [-0.5, 0, 0.5]) aim(lines, paint, [[x + side * (rx + 0.13), y - 0.16], [x + side * (rx + 0.13) + Math.sin(a) * 0.07, y - 0.16 - Math.cos(a) * 0.07]]);
  }
  const eyes = floor(random(1, 6));
  for (let i = 0; i < eyes; i += 1) {
    const u = x + (eyes === 1 ? 0 : (i / (eyes - 1) - 0.5) * rx * 1.2);
    loop_(lines, ink, u, y - 0.1, 0.05);
    colourIn(lines, ink, oval(u, y - 0.1, 0.02), 0.012);
  }
  const teeth = Array.from({ length: 11 }, (_, i) => [x + (i / 10 - 0.5) * rx * 1.3, y + 0.07 + (i % 2) * 0.07]);
  aim(lines, ink, [...block(x - rx * 0.65, y + 0.06, rx * 1.3, 0.09), [x - rx * 0.65, y + 0.06]]);
  aim(lines, ink, teeth);
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.3;
    aim(lines, 2, [[x + Math.cos(a) * rx, y + Math.sin(a) * ry], [x + Math.cos(a) * rx * 1.3, y + Math.sin(a) * ry * 1.35]], 1.5);
  }
}

// Round and round, which is where everybody starts.
function scribble(lines, w, h) {
  for (const paint of shuffle([0, 1, 2, 4]).slice(0, floor(random(2, 4)))) {
    const [x, y, r] = [w * random(0.38, 0.62), h * random(0.4, 0.6), random(0.2, 0.34)];
    const [p, q, lean] = [random(0.55, 0.8), random(0.83, 1.02), random(TWO_PI)];
    aim(lines, paint, Array.from({ length: 130 }, (_, i) => [
      x + Math.sin(i * p * 0.5 + lean) * r * (0.5 + 0.5 * Math.sin(i * 0.05)) + Math.sin(i * 0.043) * w * 0.12,
      y + Math.cos(i * q * 0.5) * r * 0.9 + Math.cos(i * 0.031) * h * 0.08,
    ]), 1.3);
  }
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  for (const page of pages) {
    if (page.at < page.dots.length && now - page.since > FALL + 20) crayonOn(page, PACE);
    if (page.old && now - page.since > FALL) page.old = null;
  }
  if (now >= nextPage) {
    const finished = pages.filter((page) => page.at >= page.dots.length);
    if (finished.length) renew(finished.reduce((p, q) => (p.since < q.since ? p : q)));
    nextPage = now + floor(random(360, 600));
  }
}

// Draws the next few dots, joined up. Two passes: a light wide one and a hard narrow one.
function crayonOn(page, count) {
  const { context, dots, short } = page;
  const scale_ = short * density;
  const end = Math.min(dots.length, page.at + count);
  const thick = Math.max(0.017, 2 / short);
  while (page.at < end) {
    const { paint, wide } = dots[page.at];
    let to = page.at + 1;
    while (to < end && !dots[to].first) to += 1;
    const from = dots[page.at].first ? page.at : page.at - 1;
    for (const [press, width] of [[0, 1.25], [1, 0.8]]) {
      context.strokeStyle = crayons[paint][press];
      context.lineWidth = thick * wide * width * scale_;
      context.beginPath();
      context.moveTo(dots[from].x * scale_, dots[from].y * scale_);
      for (let i = from; i < to; i += 1) context.lineTo(dots[i].x * scale_ + 0.01, dots[i].y * scale_);
      context.stroke();
    }
    page.at = to;
  }
}

function renew(page) {
  page.old = page.canvas;
  const others = pages.map((one) => one.subject);
  const fresh = subjectsFor(8).filter((one) => !others.includes(one));
  startDrawing(page, fresh[0] || random(Object.keys(SUBJECTS).filter((one) => one !== page.subject)));
}

function tap(x, y) {
  for (let i = pages.length - 1; i >= 0; i -= 1) {
    const page = pages[i];
    const [c, s] = [Math.cos(page.tilt), Math.sin(page.tilt)];
    const [dx, dy] = [x - page.x, y - page.y];
    if (Math.abs(dx * c + dy * s) > page.w / 2 || Math.abs(dy * c - dx * s) > page.h / 2) continue;
    if (!page.old) renew(page);
    return;
  }
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  context.lineCap = 'butt';
  context.lineJoin = 'miter';
  drawDoor(context);
  Grain.cover(paperGrain);
  for (const page of pages) {
    const since = now - page.since;
    const t = page.old || since < FALL ? Math.min(1, since / FALL) : 1;
    drawPage(context, page, page.canvas, t < 1 ? 1 + 0.25 * (1 - t) ** 3 : 1, 0, page.old ? Math.min(1, t * 2.5) : 1);
  }
  for (const page of pages) {
    if (page.old) drawPage(context, page, page.old, 1, Math.min(1, (now - page.since) / FALL), 1);
  }
  for (const page of pages) for (const magnet of page.magnets) drawMagnet(context, page, magnet);
  Grain.cover(inkGrain);
}

function drawDoor(context) {
  const { seam, handle, thick, w, h } = door;
  context.fillStyle = colors[4];
  context.fillRect(0, seam - unit * 0.004, w, unit * 0.008);
  context.globalAlpha = 0.16;
  context.fillRect(0, seam + unit * 0.004, w, unit * 0.014);
  context.globalAlpha = 1;
  const long = Math.min(unit * 0.5, (h - seam) * 0.6);
  for (const [y, tall] of [[seam - unit * 0.035 - Math.min(long * 0.5, seam * 0.7), Math.min(long * 0.5, seam * 0.7)], [seam + unit * 0.045, long]]) {
    for (const [dx, dy, alpha, paint] of [[thick * 0.3, thick * 0.35, 0.22, 4], [0, 0, 1, 3]]) {
      context.globalAlpha = alpha;
      context.fillStyle = colors[paint];
      context.beginPath();
      context.roundRect(handle + dx, y + dy, thick, tall, thick / 2);
      context.fill();
    }
    context.fillStyle = colors[4];
    context.fillRect(handle + thick * 0.42, y + thick, thick * 0.16, tall - thick * 2);
  }
}

// A page, its shadow, and how far it has fallen.
function drawPage(context, page, canvas, grow, fall, alpha) {
  context.save();
  context.translate(page.x, page.y + fall * fall * (door.h + page.h));
  context.rotate(page.tilt + fall * page.tilt * 8);
  context.scale(grow, grow);
  const { w, h } = page;
  const drop = unit * (0.006 + (grow - 1) * 0.08);
  context.globalAlpha = 0.24 * alpha;
  context.fillStyle = colors[4];
  context.fillRect(-w / 2 + drop, -h / 2 + drop, w, h);
  context.globalAlpha = alpha;
  context.fillStyle = colors[3];
  context.fillRect(-w / 2, -h / 2, w, h);
  context.drawImage(canvas, -w / 2, -h / 2, w, h);
  context.restore();
}

function drawMagnet(context, page, { x, y, kind, color: paint, turn }) {
  const size = unit * 0.017;
  context.save();
  context.translate(page.x, page.y);
  context.rotate(page.tilt);
  context.translate(x * page.short - page.w / 2, y * page.short - page.h / 2);
  context.rotate(turn);
  for (const [d, alpha, fill] of [[size * 0.25, 0.3, 4], [0, 1, paint]]) {
    context.globalAlpha = alpha;
    context.fillStyle = colors[fill];
    context.beginPath();
    if (kind === 'disc') context.arc(d, d, size, 0, 7);
    if (kind === 'square') context.roundRect(d - size * 0.9, d - size * 0.9, size * 1.8, size * 1.8, size * 0.25);
    if (kind === 'star') {
      for (let i = 0; i < 10; i += 1) {
        const r = size * (i % 2 ? 0.62 : 1.35);
        context.lineTo(d + Math.sin(i * 0.6283) * r, d - Math.cos(i * 0.6283) * r);
      }
    }
    if (kind === 'heart') {
      context.moveTo(d, d + size * 1.1);
      context.bezierCurveTo(d - size * 2, d - size * 0.2, d - size * 0.9, d - size * 1.5, d, d - size * 0.5);
      context.bezierCurveTo(d + size * 0.9, d - size * 1.5, d + size * 2, d - size * 0.2, d, d + size * 1.1);
    }
    context.fill();
  }
  context.restore();
}
