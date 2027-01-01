// Trust Me. Genuary 2027, day 1: "No AI could do this."
// Every square plays fair with its neighbours or cheats them, then copies whichever neighbour did best.

const TURN = 36; // frames from one round to the next
const CHANGE = 16; // frames a square takes to change colour

// Terms that give lively patterns: how many neighbours count, whether a square also plays itself, what a
// cheat gets, and the share of squares that cheat at the start, or 0 for just a few.
const TERMS = [
  { near: 8, self: 1, gain: 1.9, share: 0 },
  { near: 8, self: 1, gain: 1.65, share: 0.2 },
  { near: 8, self: 0, gain: 1.63, share: 0 },
  { near: 8, self: 0, gain: 1.35, share: 0.2 },
  { near: 4, self: 1, gain: 1.9, share: 0 },
  { near: 4, self: 0, gain: 1.4, share: 0 },
];

let cell;
let cols;
let rows;
let left;
let top_;
let colors;
let paperGrain;
let inkGrain;
let terms;
let around; // steps to each neighbour
let cheats; // 1 for a cheat, 0 for a fair player
let before; // the same, one round ago
let old; // and two rounds ago
let now;
let nextSlip; // the round when somebody cheats for no reason

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Trust Me',
    theme: 'No AI could do this.',
    meaning: 'Trust only works between people who could let each other down. An AI can tell you who to trust, but it can’t do the trusting for you. Here every square has to choose, and whole neighbourhoods form and fall apart.',
    hint: 'Tap to make a square change its mind.',
    palette: { name: 'Neighbours', colors: ['#2C4FA3', '#F5C6D0', '#F0A31C', '#E0452F', '#161A36'] },
    settings: [
      { name: 'size', label: 'Squares across the short side', min: 31, max: 151, step: 10, value: 81 },
    ],
    rules: [
      'Every square is fair or a cheat. In each round it plays once with each neighbour. Some neighbourhoods count the corners and some don’t, and in some a square plays itself too.',
      'Two fair players get 1 point each. A cheat gets more than that from a fair player, who gets nothing. Two cheats get nothing.',
      'Then every square copies whoever scored most among itself and its neighbours. In a tie it stays as it was. That is the whole rule.',
      'The background colour shows squares that stay fair, and the darkest shows squares that keep cheating. The second colour has just become fair, and the third has just started cheating.',
      'The mathematics is game theory: this is the prisoner’s dilemma, played on a grid. Martin Nowak and Robert May found in 1992 that fair players can survive by sticking together, and that the borders make patterns like carpets. More about it: doi.org/10.1038/359826a0',
      'The first cheats are placed symmetrically, so the pattern is too. From time to time one square changes its mind for no reason, and the symmetry breaks from there.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Terms: one of six sets, which say who counts as a neighbour and whether a cheat gets 1.35, 1.4, 1.63, 1.65 or 1.9 points.',
      'Scale: how big the squares are, give or take a third.',
      'Start: where the first cheats are, and which way the pattern is mirrored or turned.',
      'Slips: who changes their mind for no reason, and when.',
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
  colors = palette.colors;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[1], 0.14, 0.3);

  // An odd number each way, so that there is a middle square.
  Piece.chance('scale');
  cell = (Math.min(w, h) / settings.size) * random([0.75, 1, 1, 1.35]);
  cols = Math.ceil(w / cell / 2) * 2 + 1;
  rows = Math.ceil(h / cell / 2) * 2 + 1;
  left = (w - cols * cell) / 2;
  top_ = (h - rows * cell) / 2;

  Piece.chance('terms');
  terms = random(TERMS);
  around = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].slice(0, terms.near);

  Piece.chance('start');
  cheats = new Uint8Array(cols * rows);
  placeCheats();
  before = cheats.slice();
  old = cheats.slice();
  const head = floor(random(14, 60));
  for (let i = 0; i < head; i += 1) playRound();

  Piece.chance('slips'); // last, because it carries on while the piece runs
  now = 0;
  nextSlip = floor(random(16, 30));
}

function placeCheats() {
  const [mx, my] = [(cols - 1) / 2, (rows - 1) / 2];
  const symmetry = random(['mirror', 'mirror', 'turn', 'both', 'side']);
  const reach = Math.min(mx, my) * random(0.2, 0.95);
  const all = symmetry === 'both' ? 8 : symmetry === 'side' ? 2 : 4;
  const count = terms.share ? (cols * rows * terms.share) / all : floor(random(1, 6));
  const [wide, high] = terms.share ? [symmetry === 'mirror' || symmetry === 'side' ? mx : Math.max(mx, my), symmetry === 'mirror' || symmetry === 'side' ? my : Math.max(mx, my)] : [reach, reach];
  const mark = (x, y) => {
    if (x >= 0 && y >= 0 && x < cols && y < rows) cheats[y * cols + x] = 1;
  };
  for (let i = 0; i < count; i += 1) {
    const x = Math.round(random(-wide, wide));
    const y = Math.round(random(-high, high));
    const places = {
      side: [[x, y], [-x, y]],
      mirror: [[x, y], [-x, y], [x, -y], [-x, -y]],
      turn: [[x, y], [-y, x], [-x, -y], [y, -x]],
      both: [[x, y], [-x, y], [x, -y], [-x, -y], [y, x], [-y, x], [y, -x], [-y, -x]],
    }[symmetry];
    for (const [a, b] of places) mark(mx + a, my + b);
  }
}

// ---- Playing ----------------------------------------------------------------------------------

function playRound() {
  // Everybody's score: fair neighbours are worth 1 to a fair player and more to a cheat.
  const score = new Float32Array(cols * rows);
  const next = new Uint8Array(cols * rows);
  const isIn = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const at = y * cols + x;
      let fair = terms.self * (1 - cheats[at]);
      for (const [a, b] of around) if (isIn(x + a, y + b)) fair += 1 - cheats[at + b * cols + a];
      score[at] = cheats[at] ? fair * terms.gain : fair;
    }
  }
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const at = y * cols + x;
      let best = at;
      let tie = cheats[at];
      for (const [a, b] of around) {
        if (!isIn(x + a, y + b)) continue;
        const other = at + b * cols + a;
        if (score[other] > score[best]) [best, tie] = [other, cheats[other]];
        else if (score[other] === score[best] && cheats[other] !== tie) tie = cheats[at]; // a tie changes nobody
      }
      next[at] = tie;
    }
  }
  old = before;
  before = cheats;
  cheats = next;
}

function step() {
  now += 1;
  if (now % TURN) return;
  const round = now / TURN;
  if (round >= nextSlip) {
    change(floor(random(cols)), floor(random(rows)));
    nextSlip = round + floor(random(20, 50));
  }
  playRound();
}

function change(x, y) {
  cheats[y * cols + x] = 1 - cheats[y * cols + x];
}

function tap(x, y) {
  change(Math.min(cols - 1, Math.max(0, floor((x - left) / cell))), Math.min(rows - 1, Math.max(0, floor((y - top_) / cell))));
}

// ---- Drawing ----------------------------------------------------------------------------------

// Fair, just turned fair, just turned cheat, cheat.
const toneOf = (is, was) => (is ? (was ? 4 : 2) : (was ? 1 : 0));

function render() {
  background(colors[0]);
  const context = drawingContext;
  const t = Math.min(1, (now % TURN) / CHANGE);
  const grow = now < TURN ? 1 : t * t * (3 - 2 * t);
  const fresh = [1, 2, 3, 4, 0].map(() => new Path2D());
  const under = [1, 2, 3, 4, 0].map(() => new Path2D());
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const at = y * cols + x;
      const tone = toneOf(cheats[at], before[at]);
      const last = toneOf(before[at], old[at]);
      const [px, py] = [left + x * cell, top_ + y * cell];
      // A square changes colour from its middle outwards.
      if (last !== tone && grow < 1) {
        under[last].rect(px, py, cell + 0.5, cell + 0.5);
        const size = cell * grow;
        fresh[tone].rect(px + (cell - size) / 2, py + (cell - size) / 2, size, size);
      } else {
        under[tone].rect(px, py, cell + 0.5, cell + 0.5);
      }
    }
  }
  for (const paths of [under, fresh]) {
    paths.forEach((path, tone) => {
      context.fillStyle = colors[tone];
      context.fill(path);
    });
  }
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}
