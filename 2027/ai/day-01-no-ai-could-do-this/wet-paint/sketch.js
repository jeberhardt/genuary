// Wet Paint. Genuary 2027, day 1: "No AI could do this."
// A freshly painted wall, a sign that says not to touch it, and people who do.

const FINE = 330; // grid squares along the side of a square window
const MARKS = 12; // finger marks before the wall is painted again
const LENGTH = 18000;
// The letters on the sign, as strokes in a square of 100.
const STROKES = {
  A: 'M10 100L50 6L90 100M26 68H74', C: 'M84 30A38 38 0 1 0 84 70', D: 'M16 12V88H42A38 38 0 0 0 42 12H10',
  E: 'M88 12H16V88H88M16 50H76', H: 'M16 0V100M84 0V100M16 50H84', I: 'M50 0V100', N: 'M16 100V10L84 90V0',
  O: 'M50 12A38 38 0 1 0 50.1 12Z', P: 'M16 100V12H58A23 23 0 0 1 58 58H16', T: 'M4 12H96M50 12V100',
  U: 'M16 0V54A34 34 0 0 0 84 54V0', W: 'M8 0L29 90L50 30L71 90L92 0',
};

let cols;
let rows;
let cell;
let paint; // the colour of every square, as red, green and blue
let fresh; // the same, as it was first painted
let thick; // how thick the paint is
let smooth; // and how thick it was at first
let fingers;
let drips;
let marks;
let roller; // where the roller has got to, or -1
let now;
let nextHand;
let lastTouch;
let dirty; // the part of the picture to redraw: left, top, right, bottom
let canvas2;
let image;
let wall;
let sign;
let colors;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Wet Paint',
    theme: 'No AI could do this.',
    meaning: 'The sign says not to touch. An AI does as it’s told, or politely explains why it can’t help. People read “wet paint” and put a finger on it to check. This one is for everyone who has ever done that.',
    hint: 'Do not tap the paint.',
    palette: { name: 'Fresh Coat', colors: ['#EFE6D2', '#F0563B', '#F7A823', '#1E9C93', '#26314F'] },
    settings: [
      { name: 'fingers', label: 'Size of the fingers', min: 5, max: 16, step: 1, value: 10 },
      { name: 'people', label: 'How many people pass by', min: 0, max: 10, step: 1, value: 5 },
    ],
    rules: [
      'The wall is painted in wide curved bands, like the supergraphics that covered walls in the 1960s and 70s. Brush marks run along each band.',
      'A finger picks up some of the paint it crosses and leaves some of what it carries. It scrapes the middle thin, so the wall shows through, and pushes up a ridge on each side.',
      'The mathematics is thin-film flow. A layer of paint on a wall slides down at a speed that goes with the square of its thickness: twice as thick, four times as fast. So thick drips run, leave some paint behind, get thinner and stop.',
      'People pass by from time to time, and some of them can’t help it either.',
      'After 12 marks, somebody paints the wall again. The sign stays up. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Wall: where the bands curve, how wide they are and their colours.',
      'Sign: where it hangs, and how crooked it is.',
      'Fingers: how many touch at once, and the direction, length and bend of each smear.',
      'Passers-by: when and where they touch.',
      'Drips: where they start and how thick they are.',
      'Grain: the specks in the wall and in the paint.',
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

function build({ width: w, height: h, palette }) {
  colors = palette.colors;
  const rgb = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  wall = rgb[0];
  cell = Math.sqrt(w * h) / FINE;
  cols = Math.ceil(w / cell);
  rows = Math.ceil(h / cell);

  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.14, 0.4);

  Piece.chance('wall');
  paintWall(rgb);

  Piece.chance('sign');
  const size = Math.min(w * 0.5, h * 0.34, Math.sqrt(w * h) * 0.36);
  sign = { x: w * random(0.34, 0.66), y: h * random(0.28, 0.5), size, tilt: random(-0.09, 0.09), tape: [random(-0.2, 0.2), random(-0.2, 0.2)] };

  canvas2 = document.createElement('canvas');
  canvas2.width = cols;
  canvas2.height = rows;
  image = canvas2.getContext('2d').createImageData(cols, rows);
  dirty = [0, 0, cols, rows];

  Piece.chance('people'); // last, because it carries on while the piece runs
  now = 0;
  fingers = [];
  drips = [];
  marks = 0;
  lastTouch = 0;
  roller = -1;
  nextHand = 50;
  for (let i = 0; i < 3; i += 1) touch(cols * random(0.1, 0.9), rows * random(0.1, 0.9));
  while (fingers.length || drips.length) moveAll();
}

// Two families of bands: arcs around a corner, and straight runs that they turn into.
function paintWall(rgb) {
  paint = new Float32Array(cols * rows * 3);
  thick = new Float32Array(cols * rows);
  const short = Math.min(cols, rows);
  const mid = [cols * random(0.36, 0.64), rows * random(0.38, 0.62)];
  const turn = [random() < 0.5 ? -1 : 1, random() < 0.5 ? -1 : 1];
  const inner = short * random(0.08, 0.2);
  const bands = [];
  let at = inner;
  let last = 0;
  const color = () => {
    last = random([1, 2, 3, 4].filter((c) => c !== last));
    return last;
  };
  const ground = color();
  while (at < (cols + rows) * 1.2) {
    at += short * random(0.07, 0.17);
    bands.push({ to: at, color: color() });
  }
  const seed = random(1000);
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      // Inside the corner the bands are arcs. Beyond it, they carry on straight across or straight down.
      const dx = (i - mid[0]) * turn[0];
      const dy = (j - mid[1]) * turn[1];
      let across;
      let along;
      if (dx > 0 && dy > 0) {
        across = Math.sqrt(dx * dx + dy * dy);
        along = Math.atan2(dy, dx) * across * 0.6;
      } else if (dx > 0) [across, along] = [dx, dy];
      else if (dy > 0) [across, along] = [dy, dx + 900];
      else [across, along] = [-j - 9, i];
      const n = j * cols + i;
      const grainAcross = Math.abs(across); // the ground is brushed from side to side
      const wander = (noise(seed + along * 0.012, across * 0.01) - 0.5) * 3;
      const band = across + wander < inner ? null : bands.find((b) => across + wander < b.to);
      const edge = band ? Math.min(...bands.map((b) => Math.abs(across + wander - b.to)), across + wander - inner) : 9;
      const streak = noise(seed + grainAcross * 0.55, along * 0.012 + 50);
      const fine = noise(seed + grainAcross * 1.7 + 90, along * 0.03);
      thick[n] = Math.max(0.46, 0.62 + (streak - 0.5) * 0.5 + (fine - 0.5) * 0.36) + Math.max(0, 1 - edge / 2.2) * 0.22;
      const tint = 1 + (streak - 0.5) * 0.12;
      // Blends the two colours on the square that the edge runs through.
      const which = band ? bands.indexOf(band) : -1;
      const here = rgb[which < 0 ? ground : band.color];
      const after = (which < 0 ? inner : band.to) - across - wander;
      const before = which < 0 ? 9 : across + wander - (which ? bands[which - 1].to : inner);
      const next = after < 0.5 ? rgb[bands[which + 1]?.color ?? ground] : before < 0.5 ? rgb[which ? bands[which - 1].color : ground] : here;
      const share = Math.max(0, 0.5 - Math.min(after, before));
      for (let k = 0; k < 3; k += 1) paint[n * 3 + k] = Math.min(255, (here[k] + (next[k] - here[k]) * share) * tint);
    }
  }
  fresh = paint.slice();
  smooth = thick.slice();
}

// ---- Touching ---------------------------------------------------------------------------------

function touch(x, y) {
  const size = Piece.values().settings.fingers * 0.9;
  const count = random([1, 1, 1, 2, 3]);
  const angle = random(6.283);
  const bend = random(-0.02, 0.02);
  const long = Math.min(cols, rows) * random(0.14, 0.42);
  for (let k = 0; k < count; k += 1) {
    const beside = (k - (count - 1) / 2) * size * 2.5;
    fingers.push({
      x: x - Math.sin(angle) * beside, y: y + Math.cos(angle) * beside, angle, bend, size: size * random(0.88, 1.08),
      left: long * random(0.8, 1.1), long, speed: random(2.2, 4.2), held: null,
    });
  }
  marks += 1;
  lastTouch = now;
}

function mark(x0, y0, x1, y1) {
  dirty = [Math.min(dirty[0], x0), Math.min(dirty[1], y0), Math.max(dirty[2], x1), Math.max(dirty[3], y1)];
}

// Drags a fingertip one square along. What it holds is kept as a small picture of the paint under it.
function drag(finger) {
  const { size } = finger;
  const r = Math.ceil(size * 1.45);
  const side = 2 * r + 1;
  const [cx, cy] = [Math.round(finger.x), Math.round(finger.y)];
  finger.held ??= new Float32Array(side * side * 3).fill(-1);
  const { held } = finger;
  const press = Math.min(1, finger.left / 12);
  for (let j = -r, n = 0; j <= r; j += 1) {
    for (let i = -r; i <= r; i += 1, n += 1) {
      const x = cx + i;
      const y = cy + j;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const d = Math.sqrt(i * i + j * j) / size;
      if (d > 1.42) continue;
      const at = y * cols + x;
      if (d > 1) {
        // The ridge that is pushed up around the fingertip.
        const ridge = 1 - Math.abs(d - 1.18) / 0.24;
        if (ridge > 0) thick[at] = Math.max(thick[at], Math.min(1.5, 0.75 + ridge * 0.7 * press));
        continue;
      }
      if (held[n * 3] < 0) for (let k = 0; k < 3; k += 1) held[n * 3 + k] = paint[at * 3 + k];
      for (let k = 0; k < 3; k += 1) {
        const under = paint[at * 3 + k];
        const carried = held[n * 3 + k];
        paint[at * 3 + k] = under + (carried - under) * 0.78;
        held[n * 3 + k] = carried + (under - carried) * 0.16;
      }
      // Skin has ridges too, so the scrape is streaky.
      const beside = -i * Math.sin(finger.angle) + j * Math.cos(finger.angle);
      const streak = 0.19 + 0.2 * Math.sin(beside * 1.9 + finger.long);
      thick[at] += (streak + d * d * 0.28 - thick[at]) * 0.5 * press;
    }
  }
  mark(cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2);
}

function moveAll() {
  for (const finger of fingers) {
    for (let travelled = 0; travelled < finger.speed && finger.left > 0; travelled += 1) {
      drag(finger);
      finger.x += Math.cos(finger.angle);
      finger.y += Math.sin(finger.angle);
      finger.angle += finger.bend;
      finger.left -= 1;
      if (random() < 0.012) startDrip(finger);
    }
    if (finger.left <= 0) startDrip(finger);
  }
  fingers = fingers.filter((finger) => finger.left > 0);

  for (const drip of drips) {
    drip.move += drip.thick * drip.thick * 0.3; // the square of its thickness
    while (drip.move >= 1) {
      drip.move -= 1;
      drip.y += 1;
      drip.x += random(-0.12, 0.12);
      drip.thick -= 0.011;
      spread(drip);
    }
  }
  drips = drips.filter((drip) => drip.thick > 0.45 && drip.y < rows + 5);
}

function startDrip({ x, y, size, angle }) {
  const side = random() < 0.5 ? -1 : 1;
  const px = x - Math.sin(angle) * size * 1.1 * side;
  const py = y + Math.cos(angle) * size * 1.1 * side;
  const at = (Math.min(rows - 1, Math.max(0, Math.round(py))) * cols + Math.min(cols - 1, Math.max(0, Math.round(px)))) * 3;
  drips.push({ x: px, y: py, thick: random(0.6, 1.5), wide: random(1.8, 3.2), move: 0, color: [paint[at], paint[at + 1], paint[at + 2]] });
}

// A drip leaves a narrow film behind it and carries a round bead in front.
function spread(drip) {
  const r = Math.ceil(drip.wide * 1.3);
  const [cx, cy] = [Math.round(drip.x), Math.round(drip.y)];
  for (let j = -r; j <= r; j += 1) {
    for (let i = -r; i <= r; i += 1) {
      const d = Math.sqrt(i * i + j * j) / (drip.wide * (0.6 + drip.thick * 0.45));
      const x = cx + i;
      const y = cy + j;
      if (d > 1 || x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const at = y * cols + x;
      for (let k = 0; k < 3; k += 1) paint[at * 3 + k] += (drip.color[k] - paint[at * 3 + k]) * 0.8;
      thick[at] = j > 0 ? Math.max(thick[at], 0.8 + 0.6 * Math.sqrt(1 - d * d)) : 0.75 + 0.35 * Math.sqrt(1 - d * d);
    }
  }
  mark(cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2);
}

function step({ settings }) {
  now += 1;
  if (now >= nextHand) {
    if (settings.people && roller < 0 && marks < MARKS) touch(cols * random(0.05, 0.95), rows * random(0.05, 0.95));
    nextHand = now + floor(random(120, 420) * (6 / (settings.people + 1)));
  }
  moveAll();
  if (roller < 0 && marks >= MARKS && now - lastTouch > 240) roller = 0;
  if (roller >= 0) {
    const from = Math.floor(roller);
    roller += cols / 210;
    const to = Math.min(cols, Math.floor(roller));
    for (let j = 0; j < rows; j += 1) {
      for (let i = from; i < to; i += 1) {
        const at = j * cols + i;
        thick[at] = smooth[at];
        for (let k = 0; k < 3; k += 1) paint[at * 3 + k] = fresh[at * 3 + k];
      }
    }
    mark(from - 1, 0, to + 1, rows);
    drips = drips.filter((drip) => drip.x > roller + 4);
    if (roller > cols * 1.2) {
      roller = -1;
      marks = 0;
    }
  }
}

function tap(x, y) {
  touch(x / cell, y / cell);
}

// ---- Drawing ----------------------------------------------------------------------------------

// Lights the paint from the top left: slopes that face the light shine, and the others are in shade.
function light() {
  const [x0, y0, x1, y1] = [Math.max(0, dirty[0]), Math.max(0, dirty[1]), Math.min(cols, dirty[2]), Math.min(rows, dirty[3])];
  if (x1 <= x0 || y1 <= y0) return;
  const { data } = image;
  for (let j = y0; j < y1; j += 1) {
    const up = j > 0 ? cols : 0;
    for (let i = x0; i < x1; i += 1) {
      const at = j * cols + i;
      const t = thick[at];
      const slope = t * 2 - thick[i > 0 ? at - 1 : at] - thick[at - up];
      const cover = Math.min(1, Math.max(0, (t - 0.12) * 3));
      const shade = Math.max(-0.5, Math.min(0.5, slope * 0.5));
      const shine = slope > 0.34 ? Math.min(0.75, (slope - 0.34) * 1.6) : 0;
      for (let k = 0; k < 3; k += 1) {
        const c = wall[k] + (paint[at * 3 + k] - wall[k]) * cover;
        const lit = shade > 0 ? c + (255 - c) * shade * 0.5 : c * (1 + shade);
        data[at * 4 + k] = lit + (255 - lit) * shine;
      }
      data[at * 4 + 3] = 255;
    }
  }
  canvas2.getContext('2d').putImageData(image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  dirty = [cols, rows, 0, 0];
}

function render({ height: h }) {
  light();
  const context = drawingContext;
  context.imageSmoothingEnabled = true;
  context.drawImage(canvas2, 0, 0, cols * cell, rows * cell);
  Grain.cover(inkGrain);
  drawSign(context);
  if (roller >= 0) drawRoller(context, h);
  Grain.cover(paperGrain);
}

function words(context, text, y, high, pen) {
  const wide = high * 0.78;
  const space = (letter) => (letter === ' ' ? 0.55 : letter === 'I' ? 0.5 : 1) * wide * 1.24;
  const total = [...text].reduce((sum, letter) => sum + space(letter), 0) - wide * 0.24;
  let x = -total / 2;
  for (const letter of text) {
    if (STROKES[letter]) {
      context.save();
      context.translate(letter === 'I' ? x - wide * 0.37 : x, y);
      context.scale(wide / 100, high / 100);
      context.lineWidth = pen;
      context.stroke(new Path2D(STROKES[letter]));
      context.restore();
    }
    x += space(letter);
  }
}

function drawSign(context) {
  const { x, y, size, tilt, tape } = sign;
  const high = size * 0.68;
  context.save();
  context.translate(x, y);
  context.rotate(tilt);
  context.fillStyle = colors[4];
  context.globalAlpha = 0.28;
  context.fillRect(-size / 2 + size * 0.02, -high / 2 + size * 0.03, size, high);
  context.globalAlpha = 1;
  context.fillStyle = colors[0];
  context.fillRect(-size / 2, -high / 2, size, high);
  context.strokeStyle = colors[4];
  context.lineCap = 'butt';
  context.lineJoin = 'miter';
  context.miterLimit = 5;
  context.lineWidth = size * 0.014;
  context.strokeRect(-size * 0.465, -high / 2 + size * 0.035, size * 0.93, high - size * 0.07);
  context.strokeStyle = colors[1];
  words(context, 'WET', -high * 0.37, high * 0.27, 23);
  words(context, 'PAINT', -high * 0.04, high * 0.22, 23);
  context.strokeStyle = colors[4];
  words(context, 'DO NOT TOUCH', high * 0.27, high * 0.095, 17);
  // Two bits of tape.
  context.fillStyle = colors[2];
  context.globalAlpha = 0.82;
  for (const side of [0, 1]) {
    context.save();
    context.translate((side ? 1 : -1) * size * 0.47, -high * 0.47);
    context.rotate((side ? 0.75 : -0.75) + tape[side]);
    context.fillRect(-size * 0.09, -size * 0.03, size * 0.18, size * 0.06);
    context.restore();
  }
  context.globalAlpha = 1;
  context.restore();
}

// A tall roller that crosses the wall, with its handle below.
function drawRoller(context, h) {
  const x = Math.min(roller, cols * 1.2) * cell;
  const wide = Math.sqrt(cols * rows) * cell * 0.055;
  context.fillStyle = colors[4];
  context.fillRect(x + wide * 0.35, h * 0.9, wide * 0.3, h * 0.1);
  context.fillStyle = colors[3];
  context.fillRect(x, -5, wide, h * 0.93);
  context.fillStyle = colors[0];
  context.globalAlpha = 0.35;
  context.fillRect(x + wide * 0.18, -5, wide * 0.16, h * 0.93);
  context.globalAlpha = 1;
}
