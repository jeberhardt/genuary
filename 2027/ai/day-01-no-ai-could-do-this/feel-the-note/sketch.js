// Feel the Note. Genuary 2027, day 1: "No AI could do this."
// A violin bow sets a metal plate shaking. Sand hops away from the parts that move and gathers where
// the plate is still, so every note leaves its own drawing.

const LOOKS = 220; // squares along each side of the map of the shaking
const LOUD = 12; // the most ways of shaking that are heard at once
const DULL = 5; // how blurred one note is with the next
const HOP = 0.02; // the longest hop, in plates

let w;
let h;
let colors;
let paperGrain;
let plate; // its shape, its size and the ways it can shake
let across; // size of the plate in pixels
let shake; // how far every place on the plate moves, up or down
let loudest;
let sand;
let bow; // where the plate is bowed
let now;
let nextNote;
let picture;
let isNew; // whether the plate has to be drawn again

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Feel the Note',
    theme: 'No AI could do this.',
    meaning: 'An AI can read everything ever written about music and still not feel a note, because it has no body to feel it with. This sand has never read a word. The plate shakes under it, and it knows exactly where to go.',
    hint: 'Tap the plate to bow it there. Every place gives another note.',
    palette: { name: 'Blue Steel', colors: ['#E3A72F', '#3A6EA8', '#23416E', '#FFF3D6', '#141B2D'] },
    settings: [
      { name: 'sand', label: 'Sand', min: 2000, max: 12000, step: 1000, value: 8000 },
      { name: 'pitch', label: 'Pitch', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'A metal plate can only shake in certain ways, each with its own pitch. Its shape decides which.',
      'A bow makes it sound at one place and one pitch. Ways of shaking that are close to that pitch, and that move a lot at that place, answer the loudest. They are added together.',
      'Every grain of sand hops in a random direction. Where the plate moves a lot it hops far, and where the plate is still it hardly moves. That is the only rule for the sand.',
      'The sand ends up in the places that never move. The two metal colours show which parts go up while the others go down.',
      'The mathematics is standing waves. The shaking is worked out as for ripples in a shallow tray, which is simpler than real metal, so the figures are close cousins of the real ones.',
      'These are called Chladni figures, after Ernst Chladni, who drew many of them in the 1780s with a bow and sand: www.whipplemuseum.cam.ac.uk/explore-whipple-collections/acoustics/ernst-chladni-physicist-musician-and-musical-instrument-maker',
      'A new note is played every ten seconds or so. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Plate: its shape.',
      'Notes: where the bow goes, how high the note is and how long it lasts.',
      'Sand: where every grain starts, and every hop.',
      'Grain: the specks in the metal.',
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
  colors = Piece.lightAt(3, palette.colors);
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.18);

  Piece.chance('plate');
  plate = random([makeSheet, makeSheet, makeDisc, makeDisc, makeHalf, makeTriangle])(settings.pitch);

  Piece.chance('notes');
  const notes = [];
  for (let i = 0; i < 40; i += 1) notes.push({ spot: random(), x: random(), y: random(), high: random(), long: floor(random(520, 760)) });
  plate.notes = notes;
  plate.played = 0;

  Piece.chance('sand'); // last, because it carries on while the piece runs
  shake = new Float32Array(LOOKS * LOOKS);
  picture = document.createElement('canvas');
  picture.width = 880;
  picture.height = 880;
  sand = [];
  while (sand.length < settings.sand) {
    const grain = { x: random(-0.5, 0.5), y: random(-0.5, 0.5) };
    if (plate.inside(grain.x, grain.y)) sand.push(grain);
  }
  now = 0;
  playNext();
}

// The plates are all one unit across, with the middle at 0, 0. Every way of shaking, or mode, has a
// pitch and a height at every place.

// A sheet as wide and as high as the screen, with waves that fit along each side.
function makeSheet(pitch) {
  across = Math.max(w, h);
  const wide = w / across;
  const high = h / across;
  const modes = [];
  for (let n = 0; n < 26; n += 1) {
    for (let m = 0; m < 26; m += 1) {
      const a = (n * PI) / wide;
      const b = (m * PI) / high;
      modes.push({ pitch: a * a + b * b, at: (x, y) => Math.cos(a * (x + wide / 2)) * Math.cos(b * (y + high / 2)) });
    }
  }
  const inside = (x, y) => Math.abs(x) < wide / 2 && Math.abs(y) < high / 2;
  const spots = [[0, 0], [wide / 2, high / 2], [0, high / 2], [wide / 2, 0]];
  return { modes, inside, spots, low: 10 + pitch * 1.5, high: 30 + pitch * 5 };
}

// A round plate, with waves that run around it and out from the middle.
function makeDisc(pitch) {
  across = Math.min(w, h) * 0.94;
  const inside = (x, y) => x * x + y * y < 0.25;
  const spots = [[0, 0], [0, 0.49], [0.3, 0], [0.2, 0.2]];
  return { modes: makeRipples([0, HALF_PI], 0), inside, spots, low: 13 + pitch * 1.5, high: 32 + pitch * 4 };
}

// Half of a round plate, lying on its straight side. Only even ripples fit on it.
function makeHalf(pitch) {
  across = Math.min(w, h * 1.9) * 0.97;
  const inside = (x, y) => y < 0.25 && x * x + (y - 0.25) ** 2 < 0.25;
  const spots = [[0, 0.24], [0, -0.24], [0.48, 0.24], [0, 0]];
  return { modes: makeRipples([0], 0.25), inside, spots, low: 13 + pitch * 1.5, high: 32 + pitch * 4 };
}

function makeRipples(sides, down) {
  const modes = [];
  for (let m = 0; m < 18; m += 1) {
    for (const k of stillRims(m, 42)) {
      const out = Float32Array.from({ length: 202 }, (_, i) => bessel(m, (k * i) / 200));
      const radial = (r) => out[Math.min(200, Math.round(r * 400))];
      const loud = 1 / Math.max(...out.map(Math.abs));
      for (const side of m ? sides : [0]) {
        modes.push({ pitch: 4 * k * k, at: (x, y) => loud * radial(Math.hypot(x, y - down)) * Math.cos(m * Math.atan2(y - down, x) - side) });
      }
    }
  }
  return modes;
}

// A plate with three equal sides. A wave and its five reflections fit together on it.
function makeTriangle(pitch) {
  const side = Math.min(w, h / 0.866) * 0.96;
  across = side;
  const rise = Math.sqrt(3) / 2;
  const modes = [];
  for (let n = 0; n < 16; n += 1) {
    for (let m = 0; m <= n; m += 1) {
      const kx = TWO_PI * n * (2 / 3);
      const waves = [];
      const vx = kx - (TWO_PI * m) / 3;
      const vy = (TWO_PI * m) / Math.sqrt(3);
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.floor(i / 2) * TWO_PI) / 3;
        const fy = i % 2 ? -vy : vy;
        waves.push([vx * Math.cos(a) - fy * Math.sin(a), vx * Math.sin(a) + fy * Math.cos(a)]);
      }
      for (const turn of [0, HALF_PI]) {
        modes.push({
          pitch: vx * vx + vy * vy,
          at: (x, y) => waves.reduce((sum, [a, b]) => sum + Math.cos(a * (x + 0.5) + b * (rise / 2 - y) - turn), 0) / 3,
        });
      }
    }
  }
  const inside = (x, y) => y < rise / 2 && y > -rise / 2 + Math.abs(x) * 2 * rise;
  return { modes, inside, spots: [[0, rise / 6], [0, 0.42], [0.47, 0.42], [0, -0.35]], low: 14 + pitch * 1.5, high: 32 + pitch * 4 };
}

// A Bessel function: the shape of a ripple on something round.
function bessel(m, x) {
  let sum = 0;
  for (let i = 0; i < 48; i += 1) {
    const t = ((i + 0.5) / 48) * PI;
    sum += Math.cos(m * t - x * Math.sin(t));
  }
  return sum / 48;
}

// The ripples that are level where they reach the rim.
function stillRims(m, most) {
  const slope = (x) => bessel(m - 1, x) - bessel(m + 1, x);
  const found = m ? [] : [0];
  let before = slope(0.3);
  for (let x = 0.5; x < most; x += 0.2) {
    const after = slope(x);
    if (before * after < 0) found.push(x - 0.2 + (0.2 * before) / (before - after));
    before = after;
  }
  return found;
}

// ---- Playing ----------------------------------------------------------------------------------

function playNext() {
  const { spot, x, y, high, long } = plate.notes[plate.played % plate.notes.length];
  plate.played += 1;
  if (spot < 0.5) {
    bow = plate.spots[Math.floor(spot * 2 * plate.spots.length)];
  } else {
    bow = [x - 0.5, y - 0.5];
    for (let i = 0; i < 9 && !plate.inside(...bow); i += 1) bow = bow.map((v) => v * 0.8);
  }
  play(high);
  nextNote = now + long;
}

// Adds up the ways of shaking that answer this note the loudest, and maps the result.
function play(high) {
  const pitch = lerp(plate.low, plate.high, high) ** 2;
  const answers = plate.modes.map((mode) => {
    const off = pitch - mode.pitch;
    return { mode, loud: (mode.at(...bow) * off) / (off * off + DULL * DULL * 4) };
  });
  answers.sort((a, b) => Math.abs(b.loud) - Math.abs(a.loud));
  answers.length = LOUD;
  let sum = 0;
  let count = 0;
  for (let j = 0; j < LOOKS; j += 1) {
    for (let i = 0; i < LOOKS; i += 1) {
      const x = (i + 0.5) / LOOKS - 0.5;
      const y = (j + 0.5) / LOOKS - 0.5;
      let move = 0;
      if (plate.inside(x, y)) {
        for (const { mode, loud } of answers) move += loud * mode.at(x, y);
        sum += move * move;
        count += 1;
      }
      shake[j * LOOKS + i] = move;
    }
  }
  loudest = Math.sqrt(sum / count) * 1.6;
  isNew = true;
}

const shakeAt = (x, y) => shake[Math.floor((y + 0.5) * LOOKS) * LOOKS + Math.floor((x + 0.5) * LOOKS)];

function step() {
  now += 1;
  if (now >= nextNote) playNext();
  // Half of the sand hops in every frame.
  for (let i = now % 2; i < sand.length; i += 2) {
    const grain = sand[i];
    const far = Math.min(1, Math.abs(shakeAt(grain.x, grain.y)) / loudest) * HOP;
    const turn = random(TWO_PI);
    const x = grain.x + Math.cos(turn) * far;
    const y = grain.y + Math.sin(turn) * far;
    if (plate.inside(x, y)) {
      grain.x = x;
      grain.y = y;
    }
  }
}

function tap(x, y) {
  const spot = [(x - w / 2) / across, (y - h / 2) / across];
  if (!plate.inside(...spot)) return;
  bow = spot;
  play(random());
  nextNote = now + 700;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  if (isNew) drawPlate();
  const left = w / 2 - across / 2;
  const top_ = h / 2 - across / 2;
  context.drawImage(picture, left, top_, across, across);
  Grain.cover(paperGrain);
  noStroke();
  fill(colors[3]);
  const size = Math.max(1.5, Math.sqrt(w * h) * 0.0042);
  for (const { x, y } of sand) context.fillRect(w / 2 + x * across - size / 2, h / 2 + y * across - size / 2, size, size);
  fill(colors[0]);
  stroke(colors[4]);
  strokeWeight(Math.sqrt(w * h) * 0.005);
  circle(w / 2 + bow[0] * across, h / 2 + bow[1] * across, Math.sqrt(w * h) * 0.026);
}

// Two colours of metal: one for the parts that go up, one for the parts that go down.
function drawPlate() {
  isNew = false;
  const context = picture.getContext('2d');
  const size = picture.width;
  const image = context.createImageData(size, size);
  const inks = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const x = (i + 0.5) / size - 0.5;
      const y = (j + 0.5) / size - 0.5;
      if (!plate.inside(x, y)) continue;
      const ink = inks[smoothShake(x, y) > 0 ? 1 : 2];
      const k = (j * size + i) * 4;
      image.data[k] = ink[0];
      image.data[k + 1] = ink[1];
      image.data[k + 2] = ink[2];
      image.data[k + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

// The shaking between the places on the map.
function smoothShake(x, y) {
  const fx = constrain((x + 0.5) * LOOKS - 0.5, 0, LOOKS - 1.01);
  const fy = constrain((y + 0.5) * LOOKS - 0.5, 0, LOOKS - 1.01);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const k = j * LOOKS + i;
  const a = lerp(shake[k], shake[k + 1], fx - i);
  const b = lerp(shake[k + LOOKS], shake[k + LOOKS + 1], fx - i);
  return lerp(a, b, fy - j);
}
