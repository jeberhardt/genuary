// Two Left Over. Genuary 2027, day 1: "No AI could do this."
// A chessboard has lost two squares of one colour. Every domino covers one square of each colour, so
// two squares of the other colour always stay empty, however long the dominoes swing around.

const SWING = 18; // frames a domino takes to swing
const SPARE = 90; // frames the two gaps stay when they are as close as they can get

let w;
let h;
let colors;
let paperGrain;
let cols;
let rows;
let cell;
let left;
let top_;
let partner; // the other half of the domino on every square, -1 for a gap, -2 for a lost square
let gaps; // the two empty squares
let call; // where somebody wants a gap to go
let turn; // whose turn it is
let swing; // the domino that is moving
let wait;
let pause; // frames between two swings
let apart; // moves left in which the gaps wander
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Two Left Over',
    theme: 'No AI could do this.',
    meaning: 'Cover this board with dominoes. It looks possible, but no AI will ever do it, however clever it gets, and neither will anyone else. Two squares will always be left over. Mathematicians proved it with one short argument: count the round squares, then count the plain ones.',
    hint: 'Tap a square to call the nearest gap there.',
    palette: { name: 'Toy Box', colors: ['#F6E7C8', '#FF5C39', '#F4A7B9', '#0B8F6A', '#201A2E'] },
    settings: [
      { name: 'size', label: 'Board', min: 1, max: 9, step: 1, value: 5 },
      { name: 'speed', label: 'Speed', min: 1, max: 5, step: 1, value: 3 },
    ],
    rules: [
      'The board is a chessboard. Its squares are round and plain by turns. Two of the plain ones are missing, and are marked with a cross.',
      'A domino covers two squares that touch, so always one round square and one plain one.',
      'There are two more round squares than plain ones. That is why two round squares are always empty. They are marked with a ring.',
      'To fill a gap, the domino beside it swings around its plain end. That opens a new gap where it came from.',
      'The two gaps try to meet, because one more domino would fit if they ever touched. They never do.',
      'A domino’s colour shows which way its round end points.',
      'The mathematics is a proof by colouring. It is known as the mutilated chessboard problem: en.wikipedia.org/wiki/Mutilated_chessboard_problem',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Board: how many squares there are, which two are missing, and how the dominoes lie at the start.',
      'Moves: now and then, a gap goes somewhere else than towards the other one.',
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
  paperGrain = Grain.tile(colors[0], 0.3, 0.16);

  Piece.chance('board');
  const short = random([4, 6, 6, 8, 8, 10, 12]) + (settings.size - 5) * 2;
  const least = Math.max(4, short);
  cell = (Math.min(w, h) * 0.95) / least;
  cols = w < h ? least : Math.floor((w * 0.97) / cell);
  rows = w < h ? Math.floor((h * 0.97) / cell) : least;
  left = (w - cols * cell) / 2;
  top_ = (h - rows * cell) / 2;

  // Now and then the missing squares cut a board apart. Then others are taken out.
  do {
    partner = new Array(cols * rows).fill(-1);
    loseSquares(random(['corners', 'corners', 'anywhere']));
    layDominoes(random(['flat', 'rings', 'steps', 'any']), random() < 0.5);
    gaps = partner.flatMap((other, i) => (other === -1 ? [i] : []));
  } while (gaps.length !== 2);
  pause = [40, 22, 10, 4, 0][settings.speed - 1];

  Piece.chance('moves'); // last, because it carries on while the piece runs
  now = 0;
  turn = 0;
  swing = null;
  wait = 30;
  apart = 6;
  call = [null, null];
}

const isRound = (i) => ((i % cols) + Math.floor(i / cols)) % 2 === 1;

function beside(i) {
  const [x, y] = [i % cols, Math.floor(i / cols)];
  const near = [];
  if (x + 1 < cols) near.push(i + 1);
  if (y + 1 < rows) near.push(i + cols);
  if (x > 0) near.push(i - 1);
  if (y > 0) near.push(i - cols);
  return near;
}

function loseSquares(lost) {
  const plain = partner.map((_, i) => i).filter((i) => !isRound(i));
  const corners = [0, cols - 1, cols * (rows - 1), cols * rows - 1].filter((i) => !isRound(i));
  const pick = lost === 'corners' && corners.length > 1 ? shuffle(corners) : shuffle(plain);
  partner[pick[0]] = -2;
  partner[pick[1]] = -2;
}

// Lays as many dominoes as fit. A new one may push others over to make room.
function layDominoes(habit, backwards) {
  const middle = [(cols - 1) / 2, (rows - 1) / 2];
  const order = (i) => {
    const near = beside(i).filter((n) => partner[n] !== -2);
    const [x, y] = [i % cols - middle[0], Math.floor(i / cols) - middle[1]];
    const flat = { flat: true, rings: Math.abs(x) < Math.abs(y), steps: (i + Math.floor(i / cols)) % 4 < 2, any: random() < 0.5 }[habit];
    return shuffle(near).sort((a, b) => (Math.abs(a - i) === 1) === (Math.abs(b - i) === 1) ? 0 : (Math.abs(a - i) === 1) === flat ? -1 : 1);
  };
  const choices = partner.map((_, i) => order(i));
  const place = (i, tried) => {
    for (const free of [true, false]) {
      for (const n of choices[i]) {
        if (tried.has(n) || (free && partner[n] !== -1)) continue;
        tried.add(n);
        if (partner[n] === -1 || place(partner[n], tried)) {
          partner[n] = i;
          partner[i] = n;
          return true;
        }
      }
    }
    return false;
  };
  const rounds = partner.map((_, i) => i).filter(isRound);
  if (backwards) rounds.reverse();
  for (const i of habit === 'any' ? shuffle(rounds) : rounds) place(i, new Set());
  // A round square that was pushed aside for good is a gap.
  for (const i of rounds) if (partner[i] >= 0 && partner[partner[i]] !== i) partner[i] = -1;
}

// ---- Moving -----------------------------------------------------------------------------------

const steps = (a, b) => Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));

function step() {
  now += 1;
  if (swing) {
    swing.t += 1;
    if (swing.t >= SWING) swing = null;
    return;
  }
  if (wait > 0) {
    wait -= 1;
    return;
  }
  moveGap(turn);
  turn = 1 - turn;
  wait = pause;
  if (!apart && !call[0] && !call[1] && steps(...gaps) <= 2) {
    wait = SPARE;
    apart = floor(random(8, 24));
  } else if (apart) {
    apart -= 1;
  }
}

// The domino beside the gap that helps most swings into it.
function moveGap(which) {
  const gap = gaps[which];
  const goal = call[which] ?? gaps[1 - which];
  const moves = beside(gap).filter((n) => partner[n] >= 0).map((n) => ({ hinge: n, from: partner[n] }));
  if (!moves.length) return;
  const astray = (apart && call[which] === null) || random() < 0.2;
  const ranked = shuffle(moves).sort((a, b) => (astray ? 0 : steps(a.from, goal) - steps(b.from, goal)));
  const { hinge, from } = ranked[0];
  swing = { hinge, from, to: gap, t: 0 };
  partner[gap] = hinge;
  partner[hinge] = gap;
  partner[from] = -1;
  gaps[which] = from;
  if (call[which] !== null && steps(from, call[which]) <= 1) call[which] = null;
}

function tap(x, y) {
  const [i, j] = [Math.floor((x - left) / cell), Math.floor((y - top_) / cell)];
  if (i < 0 || j < 0 || i >= cols || j >= rows) return;
  const goal = j * cols + i;
  call[steps(gaps[0], goal) <= steps(gaps[1], goal) ? 0 : 1] = goal;
  wait = 0;
}

// ---- Drawing ----------------------------------------------------------------------------------

const middleOf = (i) => [left + ((i % cols) + 0.5) * cell, top_ + (Math.floor(i / cols) + 0.5) * cell];

function render() {
  background(colors[4]);
  noStroke();
  partner.forEach((other, i) => {
    if (other === -1) drawGap(i);
    if (other === -2) drawLost(i);
    if (other >= 0 && !isRound(i) && !(swing && swing.hinge === i)) drawDomino(i, angleTo(i, other));
  });
  if (swing) {
    const start = angleTo(swing.hinge, swing.from);
    let way = angleTo(swing.hinge, swing.to) - start;
    way = Math.atan2(Math.sin(way), Math.cos(way));
    const t = swing.t / SWING;
    drawDomino(swing.hinge, start + way * t * t * (3 - 2 * t));
  }
  Grain.cover(paperGrain);
}

function angleTo(a, b) {
  const [ax, ay] = middleOf(a);
  const [bx, by] = middleOf(b);
  return Math.atan2(by - ay, bx - ax);
}

// A ring marks an empty round square.
function drawGap(i) {
  noFill();
  stroke(colors[0]);
  strokeWeight(cell * 0.07);
  circle(...middleOf(i), cell * 0.66);
  noStroke();
}

// A cross marks a missing plain square.
function drawLost(i) {
  const [x, y] = middleOf(i);
  const size = cell * 0.2;
  stroke(colors[0]);
  strokeWeight(cell * 0.07);
  line(x - size, y - size, x + size, y + size);
  line(x - size, y + size, x + size, y - size);
  noStroke();
}

// A domino has a plain end and a round end.
function drawDomino(hinge, angle) {
  const size = cell * 0.47;
  const way = Math.round(angle / HALF_PI + 4) % 4;
  push();
  translate(...middleOf(hinge));
  rotate(angle);
  fill(colors[way]);
  rect(-size, -size, size + cell, size * 2);
  circle(cell, 0, size * 2);
  fill(colors[4]);
  circle(cell, 0, size * 0.7);
  pop();
}
