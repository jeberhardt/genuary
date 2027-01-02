// Clap Along. Genuary 2027, day 1: "No AI could do this."
// Every tile is a pair of hands. Each pair claps in its own time, and a clap next door makes it clap a
// little sooner. Nobody leads, but after a while whole rows clap together.

let w;
let h;
let colors;
let paperGrain;
let cols;
let rows;
let size;
let hands;
let pull; // how much a clap next door hurries everyone
let inks; // tile colours, from just after a clap to just before the next
let now;
let nextStop;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Clap Along',
    theme: 'No AI could do this.',
    meaning: 'At the end of a concert, everyone claps in their own time. Then, with nobody in charge, the whole hall falls into one beat. It takes hands, and it takes sitting next to each other. An AI has neither, so it can count the claps but never join in.',
    hint: 'Tap to clap there.',
    palette: { name: 'Encore', colors: ['#1F7A54', '#F9E3B4', '#F26A3D', '#F7A1C4', '#15203B'] },
    settings: [
      { name: 'size', label: 'Crowd', min: 1, max: 9, step: 1, value: 5 },
      { name: 'pull', label: 'Listening', min: 0, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'Every tile has two hands, each half a circle. They open, they close, and when they meet, that is a clap.',
      'Everybody claps in nearly the same time, but not at the same moment.',
      'When somebody next to you claps, you hurry, and the nearer you are to your own clap, the more you hurry.',
      'The colour behind the hands shows how long ago they clapped. People who clap together have the same colour.',
      'The mathematics is coupled oscillators, things with a beat of their own that nudge each other. Real audiences fall into step too: physics.aps.org/story/v5/st27',
      'Now and then a part of the crowd loses the beat and has to find it again.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Crowd: how many people there are, which way they hold their hands and which colours they have.',
      'Beats: when each person claps first, and how fast.',
      'Breaks: who loses the beat, and when.',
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

  Piece.chance('crowd');
  const wanted = random([4, 6, 8, 11, 15]) * 1.2 ** (settings.size - 5);
  cols = Math.max(2, Math.round((wanted * w) / Math.min(w, h)));
  rows = Math.max(2, Math.round((wanted * h) / Math.min(w, h)));
  size = [w / cols, h / rows];
  const hold = random(['flat', 'up', 'turns', 'any']);
  const mix = shuffle([0, 1, 2, 3]);
  inks = mix.slice(0, 3);
  pull = settings.pull * 0.022;

  Piece.chance('beats');
  const beat = random(120, 170);
  const uneven = random([0.01, 0.03, 0.06]);
  hands = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const turned = { flat: 0, up: 1, turns: (i + j) % 2, any: floor(random(2)) }[hold];
      hands.push({ i, j, turned, at: random(), rate: (1 + random(-uneven, uneven)) / beat });
    }
  }

  Piece.chance('breaks'); // last, because it carries on while the piece runs
  now = 0;
  nextStop = 1500;
  for (let k = 0; k < 260; k += 1) clapOn();
}

// ---- Clapping ---------------------------------------------------------------------------------

function clapOn() {
  const loud = [];
  for (const one of hands) {
    one.at += one.rate;
    if (one.at >= 1) loud.push(one);
  }
  // A clap can set off the next one, and that one the next.
  for (let k = 0; k < loud.length; k += 1) {
    loud[k].at = 0;
    for (const other of beside(loud[k])) {
      if (other.at === 0) continue; // it has just clapped too
      const before = other.at;
      other.at += other.at ** 2 * pull;
      if (before < 1 && other.at >= 1) loud.push(other);
    }
  }
}

function beside({ i, j }) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([a, b]) => [i + a, j + b])
    .filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows)
    .map(([a, b]) => hands[b * cols + a]);
}

function step() {
  now += 1;
  clapOn();
  if (now >= nextStop) {
    const [x, y, far] = [random(cols), random(rows), Math.max(cols, rows) * random(0.15, 0.4)];
    for (const one of hands) if (Math.hypot(one.i - x, one.j - y) < far) one.at = random(0.02, 0.98);
    nextStop = now + floor(random(700, 1500));
  }
}

function tap(x, y) {
  const one = hands[Math.min(rows - 1, Math.floor(y / size[1])) * cols + Math.min(cols - 1, Math.floor(x / size[0]))];
  one.at = 1;
  for (const other of beside(one)) other.at = Math.max(other.at, 0.985);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  noStroke();
  const [wide, high] = size;
  for (const { i, j, turned, at } of hands) {
    const band = Math.min(2, Math.floor(at * 3));
    fill(colors[inks[band]]);
    rect(i * wide, j * high, wide + 0.5, high + 0.5);
    push();
    translate((i + 0.5) * wide, (j + 0.5) * high);
    if (turned) rotate(HALF_PI);
    // Half a circle on either side. They are furthest apart halfway between two claps.
    const reach = turned ? high : wide;
    const across = Math.min(wide, high) * 0.62;
    const apart = Math.sin(Math.min(1, at) * PI) ** 0.8 * (reach - across) * 0.5;
    fill(colors[4]);
    arc(-apart - 0.3, 0, across, across, HALF_PI, PI + HALF_PI);
    arc(apart + 0.3, 0, across, across, -HALF_PI, HALF_PI);
    pop();
  }
  Grain.cover(paperGrain);
}
