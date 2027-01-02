// Square the Circle. Genuary 2027, day 1: "No AI could do this."
// Fill a circle with squares. Every new one is the biggest that still fits. There is always a gap
// left, so the work never ends.

const SMALL = 3; // the smallest square, in dots
const FULL = 300; // frames a circle stays once its gaps are too small to see

let w;
let h;
let colors;
let paperGrain;
let circles;
let across; // the size of a circle
let fine; // dots across a circle, to measure the gaps with
let pace;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Square the Circle',
    theme: 'No AI could do this.',
    meaning: 'Fill the circle with squares. The first ones are easy, and a fast computer can add millions more. But no AI will ever put in the last one, because there isn’t one. However small the squares get, a straight side never fits a curve, and the number never reaches 100.',
    hint: 'Tap a circle to start it again with a square where you tapped.',
    palette: { name: 'Square Peg', colors: ['#F3A712', '#F8F1E0', '#E4572E', '#3D7FC4', '#1C1B33'] },
    settings: [
      { name: 'circles', label: 'Circles', min: 1, max: 9, step: 1, value: 1 },
      { name: 'speed', label: 'Speed', min: 1, max: 5, step: 1, value: 3 },
    ],
    rules: [
      'The first square goes anywhere in the circle.',
      'After that, every new square is the biggest one that still fits, without turning and without covering another.',
      'Each square is a little smaller than the last, or the same size. When the squares have shrunk by more than a quarter, the next colour starts.',
      'The number shows how much of the circle is covered. It is rounded down.',
      'The mathematics is exhaustion: filling a shape with simpler ones, closer and closer, without an end. The ancient Greeks measured circles this way: en.wikipedia.org/wiki/Method_of_exhaustion',
      'The name comes from an old puzzle, to draw a square as big as a circle with only a ruler and a compass. In 1882 it was proved that nobody can.',
      'When the gaps are too small to see, a circle starts again. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Circles: how many there are and how far each one is turned.',
      'First squares: where they go, how big they are and which colour they have.',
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

  Piece.chance('circles');
  const wanted = settings.circles > 1 ? settings.circles : random([1, 1, 1, 2, 2, 3]);
  const cols = Math.round((wanted * w) / Math.min(w, h));
  const rows = Math.round((wanted * h) / Math.min(w, h));
  const side = Math.min(w / cols, h / rows);
  across = side * 0.94;
  fine = Math.round(560 / wanted ** 0.6);
  pace = settings.speed;

  Piece.chance('first squares'); // last, because every new start is chosen while the piece runs
  now = 0;
  circles = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const one = { x: w / 2 + (i - (cols - 1) / 2) * side, y: h / 2 + (j - (rows - 1) / 2) * side };
      begin(one);
      circles.push(one);
    }
  }
}

// Empties a circle and puts the first square in.
function begin(one, place) {
  one.turn = place ? one.turn : random(-QUARTER_PI, QUARTER_PI);
  const angle = random(TWO_PI);
  const far = Math.sqrt(random()) * 0.3;
  one.spot = place || [0.5 + Math.cos(angle) * far, 0.5 + Math.sin(angle) * far];
  one.part = random([0.15, 0.3, 0.5, 0.8, 1]);
  one.ink = floor(random(3));
  one.squares = null;
  one.count = 0;
  one.since = now;
}

// Works out every square at once. They are shown one by one.
function fillCircle(one) {
  const free = new Uint8Array(fine * fine);
  let dots = 0;
  for (let j = 0; j < fine; j += 1) {
    for (let i = 0; i < fine; i += 1) {
      const inside = Math.hypot(i + 0.5 - fine / 2, j + 0.5 - fine / 2) < fine / 2;
      free[j * fine + i] = inside ? 1 : 0;
      dots += inside ? 1 : 0;
    }
  }
  one.squares = [];
  let covered = 0;
  let ink = one.ink;
  let first = 0;
  const put = (x, y, size) => {
    for (let j = y; j < y + size; j += 1) free.fill(0, j * fine + x, j * fine + x + size);
    covered += size * size;
    if (size < first * 0.75) ink += 1;
    if (!one.squares.length || size < first * 0.75) first = size;
    one.squares.push({ x, y, size, ink, covered: covered / dots });
  };
  const [x, y] = one.spot.map((v) => v * fine);
  // The biggest square around that spot, or a part of it.
  const reach = 0.5 - Math.max(Math.abs(one.spot[0] - 0.5), Math.abs(one.spot[1] - 0.5));
  let size = Math.floor(reach * 2 * fine);
  const fits = (s) => [[-1, -1], [1, -1], [-1, 1], [1, 1]]
    .every(([a, b]) => Math.hypot(x + (a * s) / 2 - fine / 2, y + (b * s) / 2 - fine / 2) < fine / 2 - 1);
  while (size > 8 && !fits(size)) size -= 1;
  size = Math.max(8, Math.floor(size * one.part));
  put(Math.round(x - size / 2), Math.round(y - size / 2), size);
  fillGaps(free, put);
}

// For every dot, `room` is the biggest free square with its last corner there. Squares are taken from
// the biggest down. A dot that has lost room since then is measured again.
function fillGaps(free, put) {
  const room = new Uint16Array(fine * fine);
  const measure = (i, j) => {
    const k = j * fine + i;
    if (!free[k]) return 0;
    if (!i || !j) return 1;
    return 1 + Math.min(room[k - 1], room[k - fine], room[k - fine - 1]);
  };
  let most = 0;
  for (let j = 0; j < fine; j += 1) {
    for (let i = 0; i < fine; i += 1) {
      room[j * fine + i] = measure(i, j);
      most = Math.max(most, room[j * fine + i]);
    }
  }
  for (let size = most; size >= SMALL; size -= 1) {
    for (let k = 0; k < room.length; k += 1) {
      if (room[k] < size) continue;
      const [x, y] = [(k % fine) - size + 1, Math.floor(k / fine) - size + 1];
      put(x, y, size);
      // Only dots less than one square further on can have lost room.
      for (let j = y; j < Math.min(fine, y + size * 2); j += 1) {
        for (let i = x; i < Math.min(fine, x + size * 2); i += 1) room[j * fine + i] = measure(i, j);
      }
    }
  }
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  const next = circles.find((one) => !one.squares);
  if (next) fillCircle(next); // one in a frame, because it takes a while
  for (const one of circles) {
    if (!one.squares) continue;
    const age = now - one.since;
    // Slowly at first, so that the rule can be seen, and then faster and faster.
    const due = Math.floor((age * pace) / 60 + ((age * pace) / 420) ** 3);
    if (one.count < one.squares.length) {
      one.count = Math.min(one.squares.length, 1 + due);
      one.ready = now;
    } else if (now - one.ready > FULL) {
      begin(one);
    }
  }
}

function tap(x, y) {
  const one = circles.find((other) => Math.hypot(x - other.x, y - other.y) < across * 0.46);
  if (!one) return;
  const [dx, dy] = [(x - one.x) / across, (y - one.y) / across];
  const [c, s] = [Math.cos(-one.turn), Math.sin(-one.turn)];
  begin(one, [0.5 + dx * c - dy * s, 0.5 + dx * s + dy * c]);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  noStroke();
  for (const one of circles) {
    fill(colors[4]);
    circle(one.x, one.y, across);
    if (!one.squares) continue;
    const dot = across / fine;
    const gap = across * 0.0022;
    push();
    translate(one.x, one.y);
    rotate(one.turn);
    translate(-across / 2, -across / 2);
    for (let i = 0; i < one.count; i += 1) {
      const { x, y, size, ink } = one.squares[i];
      fill(colors[1 + (ink % 3)]);
      const edge = Math.min(gap, size * dot * 0.12);
      square(x * dot + edge, y * dot + edge, size * dot - edge * 2);
    }
    writeNumber(one, dot);
    pop();
  }
  Grain.cover(paperGrain);
}

// How much is covered, in the biggest square.
function writeNumber({ squares, count }, dot) {
  const shown = squares.slice(0, count);
  const big = shown.reduce((a, b) => (b.size > a.size ? b : a));
  const part = Math.floor(shown[shown.length - 1].covered * 1000) / 10;
  fill(colors[4]);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(big.size * dot * 0.27);
  text(`${part.toFixed(1)}%`, (big.x + big.size / 2) * dot, (big.y + big.size / 2) * dot);
}
