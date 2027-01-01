// A Ring for Every Beat. Genuary 2027, day 1: "No AI could do this."
// A tree that grows one ring for each heartbeat. A stand-in heart beats until the viewer taps their pulse.
//
// Beats are counted in frames and timed with + - * / only, so the rhythm is the same in every browser.
// Sines shape the rings when they are made, and nothing depends on those shapes later except the next ring.

const POINTS = 150; // around a ring
const WIDTH = 10; // of an average ring, in tree units
const TAKE_OVER = 240; // frames without a tap before the stand-in heart takes over again
const SWELL = 34; // frames a new ring takes to grow
const SPARE = 1.15; // how much larger the picture of finished rings is than the window
const LENGTH = 18000;

let rings;
let edge; // the tree's outline, as a distance from the middle in each direction
let now;
let lastBeat;
let nextBeat;
let lastTap;
let recent; // the last few gaps between beats
let breath;
let pull; // the direction growth leans towards
let knots;
let cracks;
let paperGrain;
let inkGrain;
let drift;
let layer; // a picture of the finished rings
let settled; // the number of rings in the picture, once the newest has finished growing

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'A Ring for Every Beat',
    theme: 'No AI could do this.',
    meaning: 'A tree adds a ring each year. This one adds a ring each time a heart beats, and an AI doesn’t have a heart. A made-up one keeps time until you tap along with yours, and then the rings are really yours.',
    hint: 'Find your pulse at your wrist or neck, then tap the tree each time your heart beats.',
    palette: { name: 'Heartwood', colors: ['#BFD7E6', '#E2415A', '#FF9A62', '#FBE2BC', '#3A1228'] },
    settings: [
      { name: 'rate', label: 'Stand-in heart, beats a minute', min: 45, max: 140, step: 5, value: 70 },
      { name: 'variation', label: 'How much the stand-in heart varies', min: 0, max: 10, step: 1, value: 6 },
    ],
    rules: [
      'Every heartbeat adds one ring to the tree, the way each year adds one to a real tree.',
      'The longer the gap between two beats, the wider the ring. Differences are exaggerated, because they are only hundredths of a second.',
      'A beat that comes sooner than the one before gets the palette’s second colour, a later one the third, and an even one the fourth.',
      'An AI has no heart, so a stand-in beats until you tap. Your beats grow dark rings. If you stop for four seconds, the stand-in carries on, and your rings stay inside the tree.',
      'The tree leans a little towards the place you tap.',
      'The mathematics is heart rate variability. A healthy heart isn’t a metronome: the gaps between its beats keep changing, partly with each breath. The stand-in adds a breathing wave, a slower wave and some chance. More about it: pmc.ncbi.nlm.nih.gov/articles/PMC5624990',
      'The view pulls back as the tree grows. The piece runs for 18,000 frames, about five minutes, and then holds still. It is a drawing and not a medical tool.',
    ],
    chances: [
      'Tree: where its middle sits, how its outline bulges, where its knots are, and where it cracks.',
      'Rings: the unevenness of each one.',
      'Stand-in heart: the depth and speed of its breathing, and a small change in every gap.',
      'Grain: the specks in the paper and in the wood.',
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

function build({ palette, settings }) {
  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.2, 0.5);

  Piece.chance('tree');
  drift = { x: random(0.32, 0.68), y: random(0.36, 0.64), seed: random(1000) };
  knots = Array.from({ length: floor(random(1, 4)) }, () =>
    ({ angle: random(6.283), from: floor(random(4, 50)), size: random(0.5, 1.1), spread: random(0.1, 0.2) }));
  cracks = Array.from({ length: floor(random(1, 3)) }, () => ({
    angle: random(6.283), start: random(0.02, 0.3), end: random(0.7, 1.25), width: random(0.003, 0.009),
    bends: Array.from({ length: 15 }, () => random(-0.016, 0.016)),
  }));
  breath = { at: random(1), pace: 1 / random(200, 300), depth: random(0.7, 1.3), slow: random(1), slowPace: 1 / random(600, 1100) };

  Piece.chance('heart'); // last, because it carries on while the piece runs
  rings = [];
  settled = 0;
  layer = null;
  edge = new Float64Array(POINTS).fill(3);
  pull = { x: 0, y: 0 };
  recent = [];
  lastTap = -1e6;
  // The stand-in has been beating for a while when the piece opens.
  now = -2200;
  lastBeat = now;
  nextBeat = now + 1;
  while (now < 0) step({ settings });
}

// ---- Beating ----------------------------------------------------------------------------------

const wave = (t) => 1 - 4 * Math.abs((t % 1) - 0.5); // a triangle wave from -1 to 1

function step({ settings }) {
  if (now >= nextBeat && now - lastTap > TAKE_OVER) {
    addRing(false);
    const average = 3600 / settings.rate;
    const vary = settings.variation / 100;
    breath.at += average * breath.pace;
    breath.slow += average * breath.slowPace;
    const change = wave(breath.at) * breath.depth * vary + wave(breath.slow) * vary * 0.6 + random(-0.5, 0.5) * vary;
    nextBeat = now + Math.max(12, Math.round(average * (1 + change)));
  }
  now += 1;
}

function tap(x, y) {
  if (now - lastBeat < 12) return; // faster than any heart, so a slip of the finger
  const { width: w, height: h } = Piece.values();
  const dx = x - drift.x * w;
  const dy = y - drift.y * h;
  const distance = Math.sqrt(dx * dx + dy * dy) || 1;
  pull.x += (dx / distance - pull.x) * 0.15;
  pull.y += (dy / distance - pull.y) * 0.15;
  lastTap = now;
  addRing(true);
  nextBeat = now + TAKE_OVER;
}

function addRing(yours) {
  const gap = Math.min(now - lastBeat, 120);
  const before = recent.at(-1) ?? gap;
  recent.push(gap);
  if (recent.length > 12) recent.shift();
  const usual = recent.reduce((a, b) => a + b, 0) / recent.length;
  const thickness = WIDTH * Math.min(2.4, Math.max(0.4, 1 + 5 * (gap / usual - 1)));
  lastBeat = now;

  const n = rings.length;
  const late = new Float64Array(POINTS); // where the pale early wood gives way to the dark line
  const inner = edge;
  edge = new Float64Array(POINTS);
  for (let i = 0; i < POINTS; i += 1) {
    const angle = (i / POINTS) * 2 * Math.PI;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const bulge = noise(drift.seed + c * 1.1 + 5, s * 1.1 + 5, n * 0.02) - 0.5;
    const rough = noise(drift.seed + c * 7 + 50, s * 7 + 50, n * 0.5) - 0.5;
    let grow = 1 + bulge * 1.5 + rough * 0.5 + (pull.x * c + pull.y * s) * 0.45;
    for (const knot of knots) {
      const away = Math.abs(((angle - knot.angle + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / knot.spread;
      const age = (n - knot.from) / 14;
      if (age > 0) grow += knot.size * Math.exp(-away * away - (age - 1) * (age - 1));
    }
    edge[i] = inner[i] + thickness * Math.max(0.15, grow);
    late[i] = edge[i] - Math.min((edge[i] - inner[i]) * 0.6, (1.1 + (rough + 0.5) * 2.2) * (yours ? 1.8 : 1));
  }
  const change = gap - before;
  rings.push({ yours, born: now, tone: change < -0.5 ? 1 : change > 0.5 ? 2 : 3, outer: trace(edge), early: trace(late), reach: Math.max(...edge) });
}

function trace(distances) {
  const path = new Path2D();
  distances.forEach((d, i) => {
    const angle = (i / POINTS) * 2 * Math.PI;
    path[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * d, Math.sin(angle) * d);
  });
  path.closePath();
  return path;
}

// ---- Drawing ----------------------------------------------------------------------------------

function paintRing(context, { outer, early, tone, yours }, colors) {
  const over = context.globalCompositeOperation === 'destination-over';
  const parts = [[outer, yours ? colors[tone] : colors[4]], [early, yours ? colors[4] : colors[tone]]];
  for (const [path, color] of over ? parts.reverse() : parts) {
    context.fillStyle = color;
    context.fill(path);
  }
}

// Keeps every ring but the newest as a picture, so that a big tree draws as fast as a small one. New rings
// go underneath, always from the middle out, so the picture is the same whenever it was started.
function addToLayer(level, size, colors, w, h) {
  if (!layer || layer.level !== level) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * SPARE * pixelDensity());
    canvas.height = Math.ceil(h * SPARE * pixelDensity());
    const context = canvas.getContext('2d');
    context.scale(pixelDensity(), pixelDensity());
    context.translate(drift.x * w * SPARE, drift.y * h * SPARE);
    context.scale(size, size);
    context.globalCompositeOperation = 'destination-over';
    layer = { level, canvas, context, count: 0 };
  }
  for (; layer.count < rings.length - 1; layer.count += 1) paintRing(layer.context, rings[layer.count], colors);
}

function render({ width: w, height: h, palette }) {
  // Between beats nothing changes, so the last picture stays.
  const resting = now - lastBeat > SWELL;
  if (resting && settled === rings.length) return;
  settled = resting ? rings.length : 0;

  background(palette.colors[0]);
  const { colors } = palette;
  const context = drawingContext;
  const grown = Math.min(1, (now - lastBeat) / SWELL);
  const ease = 1 - (1 - grown) ** 3;
  const before = rings.at(-2)?.reach ?? 1;
  const reach = before + (rings.at(-1).reach - before) * ease;

  // The view pulls back once the tree would spill too far past the window.
  const room = Math.sqrt(w * w + h * h) * 0.44;
  const zoom = room / Math.max(reach, room * 0.6);

  // The finished rings, drawn a little large so that they only ever shrink.
  const level = Math.floor(Math.log(Math.max(rings.at(-1).reach / (room * 0.6), 1)) / Math.log(SPARE));
  const size = room / (room * 0.6 * SPARE ** level);
  addToLayer(level, size, colors, w, h);

  context.save();
  context.translate(drift.x * w, drift.y * h);
  context.scale(zoom, zoom);
  // The newest ring grows out from under the one before.
  context.save();
  context.scale(reach / rings.at(-1).reach, reach / rings.at(-1).reach);
  paintRing(context, rings.at(-1), colors);
  context.restore();
  context.drawImage(layer.canvas, (-drift.x * w * SPARE) / size, (-drift.y * h * SPARE) / size,
    layer.canvas.width / size / pixelDensity(), layer.canvas.height / size / pixelDensity());
  context.fillStyle = colors[4];
  for (const crack of cracks) {
    context.beginPath();
    const last = crack.bends.length - 1;
    for (let k = 0; k <= last * 2; k += 1) {
      const i = k <= last ? k : last * 2 - k;
      const u = i / last;
      const half = crack.width * 4 * u * (1 - u) * (k <= last ? 1 : -1) * before;
      const angle = crack.angle + crack.bends[i];
      const bark = edge[Math.round((angle / (2 * Math.PI)) * POINTS + POINTS) % POINTS] * 0.94;
      const radius = Math.min(bark * (0.9 + u * 0.1), before * 0.72 * (crack.start + (crack.end - crack.start) * u));
      context.lineTo(Math.cos(angle) * radius - Math.sin(angle) * half, Math.sin(angle) * radius + Math.cos(angle) * half);
    }
    context.fill();
  }
  const whole = rings.at(-1);
  context.scale(reach / whole.reach, reach / whole.reach);
  const specks = context.createPattern(inkGrain, 'repeat');
  specks.setTransform(context.getTransform().inverse()); // one speck to one device pixel
  context.fillStyle = specks;
  context.fill(whole.outer);
  context.restore();
  Grain.cover(paperGrain);
}
