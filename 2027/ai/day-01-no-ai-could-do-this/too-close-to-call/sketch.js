// Too Close to Call. Genuary 2027, day 1: "No AI could do this."
// A pendulum swings over some magnets. Every point gets the colour of the magnet it ends at from there.

const CELLS = 140000; // about how many points are worked out
const TICK = 0.045; // how much time passes in one step of a swing
const LIMIT = 900; // steps before giving up
const SPREAD = 760; // frames to work out a whole picture
const SWING = 2; // steps the pendulums take in a frame
const TAIL = 260; // frames a finished pair stays up

let w;
let h;
let colors;
let paperGrain;
let inkGrain;
let cell;
let cols;
let rows;
let unit; // pixels to one unit of distance
let middle;
let magnets;
let drag; // how quickly the swinging dies down
let band; // steps in one stripe
let picture;
let context2;
let image;
let inks; // the colour of every magnet, in an even and an odd stripe
let level; // the size of the blocks being worked out
let at; // the next block
let done; // blocks worked out so far
let due; // blocks that should be done by now
let first; // the blocks done at once, before anything is shown
let blocks; // blocks at every size together
let pairs; // pendulums on show
let now;
let nextPair;
let nextNudge;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Too Close to Call',
    theme: 'No AI could do this.',
    meaning: 'AI is a machine for predicting, and some things can’t be predicted. Let go of this pendulum, and then let go of it again a hair’s breadth away, and it can end up somewhere else entirely. Nobody can measure finely enough to say where.',
    hint: 'Tap to let go of two pendulums, almost in the same place.',
    palette: { name: 'Toss-Up', colors: ['#BFE0D3', '#F2553D', '#6A42AD', '#FFB81C', '#1B1A2E'] },
    settings: [
      { name: 'stripes', label: 'Stripes', min: 0, max: 10, step: 1, value: 5 },
      { name: 'zoom', label: 'Zoom', min: 1, max: 9, step: 1, value: 3 },
    ],
    rules: [
      'A pendulum hangs over a table with a few magnets on it. Each magnet pulls it, its own weight pulls it back to the middle, and it slowly loses speed.',
      'Sooner or later it stops over one of the magnets. The point where it was let go gets that magnet’s colour. That is done for every point in the picture. With five or six magnets, some share a colour.',
      'The stripes count time. Each one means that the pendulum took a little longer to settle.',
      'The mathematics is chaos, or sensitive dependence on where you start. In the smooth areas you can guess the answer. Where the colours are finely mixed, the smallest difference changes it. Borders like these are called fractal basin boundaries. More about them: en.wikipedia.org/wiki/Basin_of_attraction',
      'The picture starts as large blocks and is worked out again in smaller and smaller ones. In the mixed areas, each closer look changes the answer.',
      'The two pendulums start a five-hundredth of a unit apart. After a while somebody moves a magnet, and everything is worked out again.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Magnets: how many there are, where they stand, how strong they are and which colours they get.',
      'Pendulum: how quickly it loses speed.',
      'Hands: where the pendulums are let go, and which magnet gets moved, when and where to.',
      'Grain: the specks in the background and in the ink.',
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
  inkGrain = Grain.tile(colors[0], 0.18, 0.3);

  cell = Math.sqrt((w * h) / CELLS);
  cols = Math.ceil(w / cell);
  rows = Math.ceil(h / cell);
  unit = (Math.sqrt(w * h) * (0.7 + settings.zoom * 0.1)) / 5;
  band = 90 - settings.stripes * 7;
  picture = document.createElement('canvas');
  picture.width = cols;
  picture.height = rows;
  context2 = picture.getContext('2d');
  image = context2.createImageData(cols, rows);

  Piece.chance('pendulum');
  drag = random(0.1, 0.24);

  Piece.chance('magnets');
  placeMagnets();
  findEdges();
  makeInks(settings.stripes);

  Piece.chance('hands'); // last, because it carries on while the piece runs
  pairs = [];
  now = 0;
  const count = (size) => Math.ceil(cols / size) * Math.ceil(rows / size);
  first = count(16) + count(8);
  blocks = first + count(4) + count(2) + count(1);
  begin();
  nextPair = 240;
  nextNudge = 2400;
}

function placeMagnets() {
  const count = random([2, 3, 3, 4, 4, 5, 6]);
  const ring = random() < 0.5;
  const turn = random(TWO_PI);
  const reach = [(w / unit) * 0.36, (h / unit) * 0.36];
  middle = ring ? [0, 0] : [random(-0.4, 0.4), random(-0.4, 0.4)];
  magnets = [];
  const order = shuffle([0, 1, 2, 3]);
  for (let i = 0; i < count; i += 1) {
    let place;
    for (let k = 0; k < 60; k += 1) {
      place = ring
        ? [Math.cos(turn + (i / count) * TWO_PI) * 1.1, Math.sin(turn + (i / count) * TWO_PI) * 1.1]
        : [random(-1, 1) * Math.min(1.5, reach[0]), random(-1, 1) * Math.min(1.5, reach[1])];
      if (magnets.every(({ x, y }) => Math.hypot(x - place[0], y - place[1]) > 0.85)) break;
    }
    magnets.push({ x: place[0], y: place[1], pull: ring && random() < 0.6 ? 1 : random(0.85, 1.2), color: order[i % 4] });
  }
}

function makeInks(stripes) {
  const rgb = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  inks = magnets.map(({ color: paint }) => [rgb[paint], stripes ? mix(rgb[paint], rgb[4], 0.26) : rgb[paint]]);
  inks.push([rgb[4], rgb[4]]);
}

// ---- Swinging ---------------------------------------------------------------------------------

// One step of a swing. Changes `bob`, and returns its energy of movement.
function swing(bob) {
  let ax = -0.42 * (bob.x - middle[0]) - drag * bob.vx;
  let ay = -0.42 * (bob.y - middle[1]) - drag * bob.vy;
  for (const { x, y, pull } of magnets) {
    const dx = x - bob.x;
    const dy = y - bob.y;
    const dd = dx * dx + dy * dy + 0.09;
    const force = pull / (dd * Math.sqrt(dd));
    ax += dx * force;
    ay += dy * force;
  }
  bob.vx += ax * TICK;
  bob.vy += ay * TICK;
  bob.x += bob.vx * TICK;
  bob.y += bob.vy * TICK;
  return bob.vx * bob.vx + bob.vy * bob.vy;
}

// How high a place is. Every magnet makes a dip, and the bob rolls downhill.
function heightAt(px, py) {
  let height = 0.21 * ((px - middle[0]) ** 2 + (py - middle[1]) ** 2);
  for (const { x, y, pull } of magnets) height -= pull / Math.sqrt((x - px) ** 2 + (y - py) ** 2 + 0.09);
  return height;
}

// Finds the lowest way out of every dip. A bob that can’t climb that high stays in.
function findEdges() {
  for (const one of magnets) {
    one.edge = Infinity;
    for (const other of magnets) {
      if (other === one) continue;
      let top = -Infinity;
      for (let t = 0; t <= 1; t += 0.05) top = Math.max(top, heightAt(lerp(one.x, other.x, t), lerp(one.y, other.y, t)));
      one.edge = Math.min(one.edge, top - 0.02);
    }
  }
}

// Which magnet it is caught by, or -1.
function caughtBy(bob, energy) {
  for (let i = 0; i < magnets.length; i += 1) {
    const { x, y, edge } = magnets[i];
    if ((x - bob.x) ** 2 + (y - bob.y) ** 2 < 0.12) return energy / 2 + heightAt(bob.x, bob.y) < edge ? i : -1;
  }
  return -1;
}

const bobAt = (px, py) => ({ x: (px - w / 2) / unit, y: (py - h / 2) / unit, vx: 0, vy: 0 });

// ---- Working out the picture ------------------------------------------------------------------

function begin() {
  level = 16;
  at = 0;
  done = 0;
  due = first;
}

// Catches up with the blocks that are due. Every size is half the one before. This is done while
// drawing, so that going back to a saved moment doesn’t work out pictures that nobody will see.
function workOut() {
  for (; done < due && level >= 1; done += 1) {
    const across = Math.ceil(cols / level);
    const i = (at % across) * level;
    const j = Math.floor(at / across) * level;
    const bob = bobAt((i + level / 2) * cell, (j + level / 2) * cell);
    let steps = 0;
    let caught = -1;
    while (caught < 0 && steps < LIMIT) {
      const energy = swing(bob);
      steps += 1;
      if (energy < 8) caught = caughtBy(bob, energy);
    }
    const ink = inks[caught < 0 ? magnets.length : caught][Math.floor(steps / band) % 2];
    for (let y = j; y < Math.min(rows, j + level); y += 1) {
      for (let x = i; x < Math.min(cols, i + level); x += 1) {
        const k = (y * cols + x) * 4;
        image.data[k] = ink[0];
        image.data[k + 1] = ink[1];
        image.data[k + 2] = ink[2];
        image.data[k + 3] = 255;
      }
    }
    at += 1;
    if (at >= across * Math.ceil(rows / level)) {
      level /= 2;
      at = 0;
    }
  }
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  due = Math.min(blocks, due + Math.ceil(blocks / SPREAD));
  for (const pair of pairs) {
    if (pair.ended) continue;
    for (const bob of pair.bobs) {
      if (bob.caught) continue;
      for (let i = 0; i < SWING; i += 1) {
        const energy = swing(bob);
        bob.trail.push([bob.x, bob.y]);
        bob.rest = energy < 0.002 ? bob.rest + 1 : 0;
      }
      bob.caught = bob.rest > 12 || bob.trail.length > LIMIT * 1.6;
    }
    if (pair.bobs.every((bob) => bob.caught)) pair.ended = now;
  }
  pairs = pairs.filter((pair) => !pair.ended || now - pair.ended < TAIL);
  if (now >= nextPair) {
    if (!pairs.length) release(w * random(0.08, 0.92), h * random(0.08, 0.92));
    nextPair = now + floor(random(500, 900));
  }
  if (now >= nextNudge) {
    const magnet = random(magnets);
    magnet.x = Math.max(-1.9, Math.min(1.9, magnet.x + random(-0.7, 0.7)));
    magnet.y = Math.max(-1.9, Math.min(1.9, magnet.y + random(-0.7, 0.7)));
    findEdges();
    pairs = [];
    begin();
    nextNudge = now + floor(random(2000, 3000));
  }
}

function release(x, y) {
  const one = { ...bobAt(x, y), trail: [], rest: 0, caught: false };
  pairs = [...pairs.slice(-1), { bobs: [one, { ...one, x: one.x + 0.002, trail: [] }], ended: 0 }];
}

function tap(x, y) {
  release(x, y);
}

// ---- Drawing ----------------------------------------------------------------------------------

const onScreen = ([x, y]) => [w / 2 + x * unit, h / 2 + y * unit];

function render() {
  background(colors[0]);
  const context = drawingContext;
  workOut();
  context2.putImageData(image, 0, 0);
  context.imageSmoothingEnabled = true;
  context.drawImage(picture, 0, 0, cols * cell, rows * cell);
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
  for (const pair of pairs) drawPair(context, pair);
}

function drawPair(context, { bobs, ended }) {
  const size = Math.sqrt(w * h);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.globalAlpha = ended ? Math.min(1, (TAIL - (now - ended)) / 60) : 1;
  bobs.forEach(({ trail }, i) => {
    if (!trail.length) return;
    for (const [width, paint] of [[0.0075, i ? 4 : 0], [0.0035, i ? 0 : 4]]) {
      context.strokeStyle = colors[paint];
      context.lineWidth = size * width;
      context.beginPath();
      for (const point of trail) context.lineTo(...onScreen(point));
      context.stroke();
    }
  });
  bobs.forEach(({ x, y }, i) => {
    context.beginPath();
    context.arc(...onScreen([x, y]), size * 0.014, 0, TWO_PI);
    context.fillStyle = colors[i ? 0 : 4];
    context.strokeStyle = colors[i ? 4 : 0];
    context.lineWidth = size * 0.004;
    context.fill();
    context.stroke();
  });
  context.globalAlpha = 1;
}
