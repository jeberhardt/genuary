// Keep Off the Grass. Genuary 2027, day 1: "No AI could do this."
// People cross a field from gate to gate. Each one likes to walk where others have walked, and the
// grass grows back. The paths that come out of it are nobody’s plan.

const POINTS = 170000; // about how many points are drawn
const PACE = 0.55; // squares walked in a frame
const FOOT = 0.07; // how much one step wears the ground
const BLUR = 3; // frames between two looks at the ground
const QUIET = 180; // frames without a footstep before new grass comes up
const CROWDED = 16; // the most gates there can be

let w;
let h;
let colors;
let paperGrain;
let cell;
let cols;
let rows;
let worn; // how worn every square is, from 0 to 1
let pull; // how much every square attracts people
let sight; // how far people see a path, in squares
let taste; // how much they care about paths
let regrow; // part of the wear that is left after a frame
let sprout; // frames new grass takes to cover bare ground
let lastStep; // the frame of the last footstep on every square
let tufts; // where the new grass comes up in every square
let stripes; // how closely the stripes in the grass follow each other
let gates;
let people;
let now;
let nextChange;
let picture;
let context2;
let image;
let inks;
let seen; // the wear when people last looked
let fresh; // how far new grass had come up at that look, from 0 to 1
let stale; // whether the ground has to be drawn again
let fine; // points drawn across one square

function setup() {
  Piece.setup({
    version: '2',
    day: 1,
    title: 'Keep Off the Grass',
    theme: 'No AI could do this.',
    meaning: 'The best path across a field is not designed by anyone, clever or artificial. It takes feet. Each person goes a little out of their way to walk where others have, and together they wear a network of paths that none of them had in mind.',
    hint: 'Tap to open a new gate.',
    palette: { name: 'Short Cut', colors: ['#C6D64B', '#8DB53C', '#FBF0DA', '#F0592B', '#1E3A34'] },
    settings: [
      { name: 'people', label: 'People', min: 10, max: 120, step: 10, value: 70 },
      { name: 'grass', label: 'Grass growth', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'Each person walks from one gate to another. They head for their gate, but they are also drawn to worn ground nearby.',
      'Every step wears the grass down. Where nobody has walked for a few seconds, new grass comes up in tufts, until the ground is green again.',
      'Those are all the rules. Direct paths appear first. Then paths that lie close together pull at each other and join, so that everyone walks a little further on a better path.',
      'The cream and orange ground is the most worn. The stripes in the grass show how strongly each place attracts people, like the height lines on a map.',
      'The mathematics is an active walker model, in which walkers change the ground and the ground changes their walk. It follows “Modelling the evolution of human trail systems” by Dirk Helbing, Joachim Keltsch and Péter Molnár (Nature, 1997): arxiv.org/abs/cond-mat/9805158',
      'From time to time one gate closes and another opens. The old paths grow over while people wear new ones.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Gates: how many there are, where they stand and how busy each one is.',
      'People: how large the field is, how far they see a path, how much they like one, and how quickly the grass grows and where its tufts come up. Also how close together the stripes are.',
      'Walks: who goes where, and which gates close and open.',
      'Grain: the specks in the ground.',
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
  paperGrain = Grain.tile(colors[4], 0.35, 0.16);

  Piece.chance('people');
  cell = Math.sqrt((w * h) / random([5000, 9000, 14000, 20000]));
  cols = Math.ceil(w / cell);
  rows = Math.ceil(h / cell);
  worn = new Float32Array(cols * rows);
  pull = new Float32Array(cols * rows);
  seen = new Float32Array(cols * rows);
  lastStep = new Float32Array(cols * rows).fill(-QUIET);
  fresh = new Float32Array(cols * rows);
  stale = true;
  fine = Math.max(2, Math.round(Math.sqrt(POINTS / (cols * rows))));
  picture = document.createElement('canvas');
  picture.width = cols * fine;
  picture.height = rows * fine;
  context2 = picture.getContext('2d');
  image = context2.createImageData(picture.width, picture.height);
  const ink = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  inks = colors.map(ink);

  sight = random([3, 4.5, 6, 8]);
  taste = random([1.5, 2.5, 4]);
  stripes = random([0.8, 1.3, 1.9]);
  sprout = 1200 / settings.grass;
  regrow = 1 - settings.grass * random(0.0003, 0.0007);
  tufts = Array.from(worn, () => [random(0.2, 0.8), random(0.2, 0.8)]);

  Piece.chance('gates');
  placeGates();

  Piece.chance('walks'); // last, because it carries on while the piece runs
  now = 0;
  nextChange = 2400;
  people = [];
  for (let i = 0; i < settings.people; i += 1) {
    const one = {};
    sendOff(one);
    const t = random();
    one.x = lerp(one.x, one.to.x, t);
    one.y = lerp(one.y, one.to.y, t);
    people.push(one);
  }
}

// Gates stand around the edge, on a ring with one in the middle, in two or three groups, or anywhere.
function placeGates() {
  const plan = random(['edge', 'ring', 'groups', 'anywhere']);
  const count = random([5, 7, 9, 12, 16]);
  const groups = [0, 1, 2].slice(0, random([2, 3])).map(() => [random(0.15, 0.85), random(0.15, 0.85)]);
  const turn = random(TWO_PI);
  gates = [];
  for (let i = 0; i < count; i += 1) {
    let place;
    for (let k = 0; k < 40; k += 1) {
      if (plan === 'ring') {
        const a = turn + (i / count) * TWO_PI;
        const reach = i ? 0.42 : 0;
        place = [0.5 + Math.cos(a) * reach, 0.5 + Math.sin(a) * reach];
      } else if (plan === 'anywhere') {
        place = [random(0.08, 0.92), random(0.08, 0.92)];
      } else if (plan === 'groups') {
        const middle = groups[i % groups.length];
        place = middle.map((v) => constrain(v + random(-0.3, 0.3), 0.06, 0.94));
      } else {
        const t = random(0.08, 0.92);
        place = random([[0.05, t], [0.95, t], [t, 0.05], [t, 0.95]]);
      }
      if (gates.every(({ x, y }) => Math.hypot(x / cols - place[0], y / rows - place[1]) > 0.13)) break;
    }
    openGate(place[0] * cols, place[1] * rows);
  }
}

function openGate(x, y) {
  gates.push({ x, y, busy: random(0.4, 1.6) });
}

// ---- Walking ----------------------------------------------------------------------------------

// Busier gates are picked more often.
function pickGate(not) {
  const open = gates.filter((gate) => gate !== not);
  let left = random(open.reduce((sum, { busy }) => sum + busy, 0));
  return open.find(({ busy }) => (left -= busy) < 0) || open[0];
}

function sendOff(one) {
  const from = pickGate();
  one.to = pickGate(from);
  one.x = from.x + random(-1, 1);
  one.y = from.y + random(-1, 1);
}

function step() {
  now += 1;
  for (let i = 0; i < worn.length; i += 1) {
    worn[i] *= regrow;
    if (now - lastStep[i] > QUIET + sprout) worn[i] = 0; // the grass is back
  }
  if (now % BLUR === 1) spread();
  for (const one of people) walk(one);
  if (now >= nextChange) {
    const gone = gates.splice(floor(random(gates.length)), 1)[0];
    openGate(random(0.06, 0.94) * cols, random(0.06, 0.94) * rows);
    redirect(gone);
    nextChange = now + floor(random(1500, 2600));
  }
}

function walk(one) {
  const dx = one.to.x - one.x;
  const dy = one.to.y - one.y;
  const far = Math.hypot(dx, dy);
  if (far < 1.5) {
    sendOff(one);
    return;
  }
  const i = Math.max(1, Math.min(cols - 2, Math.floor(one.x)));
  const j = Math.max(1, Math.min(rows - 2, Math.floor(one.y)));
  const k = j * cols + i;
  let gx = (pull[k + 1] - pull[k - 1]) * sight * sight * taste;
  let gy = (pull[k + cols] - pull[k - cols]) * sight * sight * taste;
  const steep = Math.hypot(gx, gy);
  const most = 0.9 * Math.min(1, far / (sight * 2)); // nobody is pulled away from their gate
  if (steep > most) {
    gx *= most / steep;
    gy *= most / steep;
  }
  const vx = dx / far + gx;
  const vy = dy / far + gy;
  const size = Math.hypot(vx, vy) || 1;
  one.x += (vx / size) * PACE;
  one.y += (vy / size) * PACE;
  tread(one.x, one.y);
}

// A footstep lands on four squares, mostly on the nearest.
function tread(x, y) {
  const i = Math.max(0, Math.min(cols - 2, Math.floor(x - 0.5)));
  const j = Math.max(0, Math.min(rows - 2, Math.floor(y - 0.5)));
  const fx = Math.max(0, Math.min(1, x - 0.5 - i));
  const fy = Math.max(0, Math.min(1, y - 0.5 - j));
  for (let n = 0; n < 4; n += 1) {
    const k = (j + (n >> 1)) * cols + i + (n % 2);
    const weight = (n % 2 ? fx : 1 - fx) * (n >> 1 ? fy : 1 - fy);
    worn[k] += (1 - worn[k]) * FOOT * weight;
    if (weight > 0.1) lastStep[k] = now;
  }
}

// People going to or coming from a gate that closed pick another.
function redirect(gone) {
  for (const one of people) if (one.to === gone) one.to = pickGate();
}

// Blurs the worn ground, so that a path can be noticed from some way off.
function spread() {
  const keep = Math.exp(-1.4 / sight);
  const part = (1 - keep) / (1 + keep);
  const one = new Float32Array(cols * rows);
  const two = new Float32Array(cols * rows);
  // Twice, because one blur of this kind sees further along the grid than across it.
  for (const from of [worn, two]) {
    sweep(from, one, cols, rows, 1, cols, keep, part);
    sweep(one, two, rows, cols, cols, 1, keep, part);
  }
  const catchUp = now > 1 ? 0.12 : 1; // so that the stripes drift instead of jumping
  for (let i = 0; i < pull.length; i += 1) pull[i] += (two[i] - pull[i]) * catchUp;
  seen.set(worn);
  for (let i = 0; i < fresh.length; i += 1) fresh[i] = constrain((now - lastStep[i] - QUIET) / sprout, 0, 1);
  stale = true;
}

// One direction of the blur: once there and once back along every line.
function sweep(from, to, length, lines, next, nextRow, keep, part) {
  for (let l = 0; l < lines; l += 1) {
    const start = l * nextRow;
    let sum = 0;
    for (let i = 0, k = start; i < length; i += 1, k += next) {
      sum = sum * keep + from[k];
      to[k] = sum * part;
    }
    sum = 0;
    for (let i = length - 1, k = start + i * next; i >= 0; i -= 1, k -= next) {
      to[k] += sum * keep * part;
      sum = sum * keep + from[k];
    }
  }
}

function tap(x, y) {
  openGate(x / cell, y / cell);
  if (gates.length > CROWDED) redirect(gates.shift());
  for (const one of people) if (random() < 0.3) one.to = gates[gates.length - 1];
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  if (stale) drawGround();
  context.imageSmoothingEnabled = true;
  context.drawImage(picture, 0, 0, cols * cell, rows * cell);
  Grain.cover(paperGrain);
  noStroke();
  fill(colors[4]);
  for (const { x, y } of people) circle(x * cell, y * cell, cell * 0.95);
  for (const { x, y, busy } of gates) {
    const size = cell * (2.6 + busy * 1.6);
    fill(colors[4]);
    circle(x * cell, y * cell, size);
    fill(colors[2]);
    circle(x * cell, y * cell, size * 0.45);
  }
}

// Turns wear and pull into flat colours, a few points to every square.
function drawGround() {
  stale = false;
  const wide = picture.width;
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const wear = between(seen, x, y);
      const grown = wear > 0.2 && isGrass(x, y);
      let ink = Math.floor(-Math.log(between(pull, x, y) + 1e-20) * stripes) % 2;
      if (grown) ink = 1;
      else if (wear > 0.55) ink = 3;
      else if (wear > 0.2) ink = 2;
      const k = (y * wide + x) * 4;
      image.data[k] = inks[ink][0];
      image.data[k + 1] = inks[ink][1];
      image.data[k + 2] = inks[ink][2];
      image.data[k + 3] = 255;
    }
  }
  context2.putImageData(image, 0, 0);
}

// Whether new grass has come up at a fine point. Every quiet square has a round tuft that grows until
// it covers the square.
function isGrass(x, y) {
  const fx = (x + 0.5) / fine;
  const fy = (y + 0.5) / fine;
  const i = Math.min(cols - 1, Math.floor(fx));
  const j = Math.min(rows - 1, Math.floor(fy));
  for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1); b += 1) {
    for (let a = Math.max(0, i - 1); a <= Math.min(cols - 1, i + 1); a += 1) {
      const k = b * cols + a;
      const size = fresh[k];
      if (size && (fx - a - tufts[k][0]) ** 2 + (fy - b - tufts[k][1]) ** 2 < size * size) return true;
    }
  }
  return false;
}

// The value at a fine point, blended from the four squares around it.
function between(field, x, y) {
  const fx = Math.max(0, Math.min(cols - 1.001, x / fine - 0.5));
  const fy = Math.max(0, Math.min(rows - 1.001, y / fine - 0.5));
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const k = j * cols + i;
  const a = field[k] + (field[k + 1] - field[k]) * (fx - i);
  const b = field[k + cols] + (field[k + cols + 1] - field[k + cols]) * (fx - i);
  return a + (b - a) * (fy - j);
}
