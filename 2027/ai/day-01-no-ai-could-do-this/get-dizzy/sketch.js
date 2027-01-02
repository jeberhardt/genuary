// Get Dizzy. Genuary 2027, day 1: "No AI could do this."
// Rings inside rings, cut like a pie. Every ring turns a little faster than the one around it, so the
// same few pieces make arms, whirls and stars.

let w;
let h;
let colors;
let paperGrain;
let wheels;
let speed;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Get Dizzy',
    theme: 'No AI could do this.',
    meaning: 'Spin round on the spot and then stop. The room keeps turning, because of a few drops of liquid in your ears. An AI has no ears, no head and no room to stand in, so nothing can make it dizzy. Look at the middle of a wheel for a while and see who goes first.',
    hint: 'Tap a wheel to make it turn the other way.',
    palette: { name: 'Fairground', colors: ['#FFF0D9', '#E5344B', '#12A5A0', '#FFB52E', '#251B4B'] },
    settings: [
      { name: 'rings', label: 'Rings', min: 1, max: 9, step: 1, value: 5 },
      { name: 'speed', label: 'Speed', min: 0, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'A wheel is made of rings. Every ring is cut into the same number of equal pieces.',
      'Each ring turns a little faster than the ring around it, always by the same amount.',
      'That is all. The arms and stars are only the edges of the pieces, lining up and drifting apart.',
      'The mathematics is rotation by a fraction. Whenever each ring is a simple fraction of a turn ahead of the next, such as a half or a third, the pieces line up into straight rays or even blocks for a moment.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Wheels: how many there are, where the middle is, and the number of rings, pieces and colours.',
      'Start: how far each wheel has turned already, and which way it goes.',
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
  speed = settings.speed * 0.00042;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);

  Piece.chance('wheels');
  const wanted = random([1, 1, 2, 2, 3, 4]);
  const cols = Math.max(1, Math.round((wanted * w) / Math.min(w, h)));
  const rows = Math.max(1, Math.round((wanted * h) / Math.min(w, h)));
  const [wide, high] = [w / cols, h / rows];
  const alike = random() < 0.5; // whether all wheels have the same pieces
  const rings = random({ 1: [9, 13, 18, 26], 2: [7, 10, 14], 3: [6, 8, 10], 4: [5, 7] }[wanted]) * (0.5 + settings.rings * 0.1);
  const middle = wanted === 1 && random() < 0.5 ? [random(0.2, 0.8), random(0.2, 0.8)] : [0.5, 0.5];
  const plan = makePieces();
  wheels = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const [x, y] = [i * wide, j * high];
      const [mx, my] = [x + wide * middle[0], y + high * middle[1]];
      const reach = Math.max(...[[x, y], [x + wide, y], [x, y + high], [x + wide, y + high]].map(([a, b]) => Math.hypot(a - mx, b - my)));
      wheels.push({ x, y, wide, high, mx, my, reach, rings: Math.max(3, Math.round(rings)), ...(alike ? plan : makePieces()) });
    }
  }

  Piece.chance('start');
  now = 0;
  const together = random() < 0.35;
  const first = random(0.05, 0.95);
  wheels.forEach((wheel, i) => {
    wheel.lead = (together ? first : random()) * TWO_PI;
    wheel.way = together && i % 2 ? -1 : random([-1, 1]);
    wheel.pace = wheel.way;
    wheel.whole = 0;
  });
}

// How many pieces a ring has, and their colours.
function makePieces() {
  const inks = shuffle([0, 1, 2, 3, 4]).slice(0, random([2, 2, 3, 4]));
  return { inks, pieces: inks.length * (inks.length === 2 ? random([1, 2, 3]) : 1) };
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  for (const wheel of wheels) {
    wheel.pace += (wheel.way - wheel.pace) * 0.03;
    wheel.lead += wheel.pace * speed;
    wheel.whole += wheel.pace * speed * 2;
  }
}

function tap(x, y) {
  const wheel = wheels.find((one) => x >= one.x && y >= one.y && x < one.x + one.wide && y < one.y + one.high);
  if (wheel) wheel.way *= -1;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  noStroke();
  for (const wheel of wheels) {
    const context = drawingContext;
    context.save();
    context.beginPath();
    context.rect(wheel.x, wheel.y, wheel.wide, wheel.high);
    context.clip();
    drawWheel(wheel);
    context.restore();
  }
  Grain.cover(paperGrain);
}

// From the largest ring to the smallest. Each one covers the middle of the one before.
function drawWheel({ mx, my, reach, rings, pieces, inks, lead, whole }) {
  const part = TWO_PI / pieces;
  for (let i = 0; i < rings; i += 1) {
    const size = reach * 2 * (1 - i / rings);
    const turn = whole + i * lead;
    for (let k = 0; k < pieces; k += 1) {
      fill(colors[inks[k % inks.length]]);
      arc(mx, my, size, size, turn + k * part, turn + (k + 1) * part + 0.004, PIE);
    }
  }
}
