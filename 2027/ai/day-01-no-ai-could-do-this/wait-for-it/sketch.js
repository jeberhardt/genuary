// Wait for It. Genuary 2027, day 1: "No AI could do this."
// A train of gears, each turning a few times slower than the one before. The last one rings a bell.

const TURN = 240; // frames the first gear takes to go round
const PUSH = 300; // frames a push lasts
const HASTE = 8; // how much faster a push makes it

let w;
let h;
let colors;
let paperGrain;
let inkGrain;
let tooth; // the length of one tooth and one gap, along the edge
let gears; // in order, the first being the one that is driven
let turned; // how far the first gear has gone, in turns
let speed;
let pushed; // frames left of a push

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Wait for It',
    theme: 'No AI could do this.',
    meaning: 'Speed is what AI is best at. It answers in seconds and never has to wait. This bell rings when the last gear has gone round once, and being clever won’t bring that any closer. All there is to do is wait.',
    hint: 'Tap to give the gears a push. It won’t help much.',
    palette: { name: 'Clockwork', colors: ['#D8472F', '#F4B933', '#F6E7CA', '#1F7F7A', '#22172C'] },
    settings: [
      { name: 'gears', label: 'Gears', min: 4, max: 36, step: 1, value: 24 },
    ],
    rules: [
      'The first gear goes round once every four seconds.',
      'Every gear has a small gear fixed to its middle, and the small one turns the next big one. With 8 teeth turning 32, the next gear goes round four times slower.',
      'The mathematics is exponential growth. Every gear multiplies the wait, so a handful more of them takes it from minutes to millions of years. The label on each gear says how long it takes to go round once.',
      'All the painted lines pointed straight up when the piece began. The ones that still do belong to gears that are moving too slowly to see.',
      'A tap makes everything turn eight times faster for about five seconds.',
      'The idea comes from Arthur Ganson’s sculpture Machine with Concrete, where a motor turns a train of gears and the last one is set in a block of concrete. More about it: makezine.com/article/craft/arthur-gansons-machine-with-concrete/',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still. The bell will not have rung.',
    ],
    chances: [
      'Gears: how many teeth each one has, its colour and the pattern cut out of it.',
      'Path: where the train starts and which way it goes, without running into itself.',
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

function build({ width, height, settings, palette }) {
  w = width;
  h = height;
  colors = Piece.lightAt(2, palette.colors);
  turned = 0;
  speed = 1;
  pushed = 0;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.2, 0.4);

  Piece.chance('gears');
  gears = [];
  for (let i = 0; i < settings.gears; i += 1) {
    const last = gears[i - 1];
    gears.push({
      teeth: floor(random(22, 42)), small: floor(random(7, 10)),
      color: random([1, 2, 3, 4].filter((c) => !last || c !== last.color)),
      pattern: random(['windows', 'windows', 'holes', 'spokes', 'plain']), windows: floor(random(4, 8)),
    });
  }
  // The last one is big and plain, to carry the bell.
  const [driver, last] = gears.slice(-2);
  Object.assign(last, { teeth: 44, pattern: 'plain', color: driver.color === 4 ? 3 : 4 });
  Piece.chance('path');
  const area = gears.reduce((sum, gear) => sum + (gear.teeth / (2 * Math.PI)) ** 2 * Math.PI, 0);
  tooth = Math.sqrt((w * h * 0.95) / area);
  while (!layOut()) tooth *= 0.98;
  gears.forEach(mesh);
  gears.forEach((gear, i) => {
    gear.big = cutGear(gear);
    gear.little = cutGear({ teeth: gear.small, pattern: 'plain' });
    gear.label = duration((gear.slower * TURN) / 60);
    gear.side = sideOf(i);
  });
}

const radius = (teeth) => (teeth * tooth) / (2 * Math.PI);

// Finds a place for every gear. Each one has to touch the small gear before it, and stay clear of
// all the others. When it gets stuck it goes back a few gears and tries another way.
function layOut() {
  let tries = 400;
  const edge = tooth * 0.9;
  const fits = (i, x, y) => {
    const r = radius(gears[i].teeth);
    if (x < r + edge || y < r + edge || x > w - r - edge || y > h - r - edge) return false;
    for (let j = 0; j < i - 1; j += 1) {
      // It may cover part of the gear two before it, but not its middle.
      const room = r + radius(gears[j].teeth) * (j === i - 2 ? 0.5 : 1) + tooth * 0.5;
      if ((gears[j].x - x) ** 2 + (gears[j].y - y) ** 2 < room * room) return false;
    }
    return true;
  };
  const place = (i) => {
    if (i === gears.length) return true;
    const spots = [];
    const last = gears[i - 1];
    const turn = random(TWO_PI);
    for (let k = 0; k < 28; k += 1) {
      const angle = turn + (k / 28) * TWO_PI;
      const reach = last && radius(last.small + gears[i].teeth);
      const x = last ? last.x + Math.cos(angle) * reach : random(w);
      const y = last ? last.y + Math.sin(angle) * reach : random(h);
      if (!fits(i, x, y)) continue;
      // Keeping near the edges and the other gears leaves the most room for later.
      const near = gears.slice(0, Math.max(0, i - 1)).map((gear) => Math.hypot(gear.x - x, gear.y - y) - radius(gear.teeth));
      const r = radius(gears[i].teeth);
      const walls = [x, y, w - x, h - y].sort((p, q) => p - q);
      spots.push({ x, y, loose: Math.min(...near, walls[1]) + walls[0] - r + random(r * 0.3) });
    }
    spots.sort((p, q) => p.loose - q.loose);
    for (const { x, y } of spots.slice(0, 6)) {
      tries -= 1;
      if (tries < 0) return false;
      gears[i].x = x;
      gears[i].y = y;
      if (place(i + 1)) return true;
    }
    return false;
  };
  return place(0);
}

// Turns each gear so that its teeth fall between those of the small gear that drives it.
function mesh(gear, i) {
  const last = gears[i - 1];
  if (!last) {
    Object.assign(gear, { start: 0, slower: 1, way: 1 });
    return;
  }
  const angle = Math.atan2(gear.y - last.y, gear.x - last.x);
  const along = ((angle - last.start) * last.small) / TWO_PI;
  gear.start = angle + Math.PI + ((along - Math.floor(along) + 0.5) * TWO_PI) / gear.teeth;
  gear.slower = (last.slower * gear.teeth) / last.small;
  gear.way = -last.way;
}

// The outline of a gear, with whatever is cut out of it.
function cutGear({ teeth, pattern, windows }) {
  const path = new Path2D();
  const r = radius(teeth);
  const deep = tooth * 0.3;
  const one = TWO_PI / teeth;
  for (let i = 0; i < teeth; i += 1) {
    for (const [at, out] of [[-0.29, -1], [-0.14, 1], [0.14, 1], [0.29, -1]]) {
      const angle = (i + at) * one;
      path.lineTo(Math.cos(angle) * (r + deep * out), Math.sin(angle) * (r + deep * out));
    }
  }
  path.closePath();
  const inner = r * 0.42;
  const outer = r - tooth * 1.05;
  const count = pattern === 'spokes' ? 3 : windows;
  for (let i = 0; i < count && pattern !== 'plain'; i += 1) {
    const angle = (i / count) * TWO_PI;
    if (pattern === 'holes') {
      const middle = (inner + outer) / 2;
      const size = Math.min((outer - inner) * 0.42, (middle * Math.PI * 0.72) / count);
      path.moveTo(Math.cos(angle) * middle + size, Math.sin(angle) * middle);
      path.arc(Math.cos(angle) * middle, Math.sin(angle) * middle, size, 0, TWO_PI);
    } else {
      const gap = tooth * 0.34;
      const half = Math.PI / count;
      path.moveTo(Math.cos(angle - half + gap / inner) * inner, Math.sin(angle - half + gap / inner) * inner);
      path.arc(0, 0, outer, angle - half + gap / outer, angle + half - gap / outer);
      path.arc(0, 0, inner, angle + half - gap / inner, angle - half + gap / inner, true);
      path.closePath();
    }
  }
  return path;
}

// Labels go on the side of a gear that the next one doesn't cover.
function sideOf(i) {
  const [gear, next] = [gears[i], gears[i + 1]];
  if (!next) return { x: 0, y: 0 };
  const far = Math.hypot(gear.x - next.x, gear.y - next.y);
  const out = radius(gear.teeth) * 0.52;
  return { x: ((gear.x - next.x) / far) * out, y: ((gear.y - next.y) / far) * out };
}

// Seconds in the largest unit that suits them.
function duration(seconds) {
  const units = [[31557600e9, 'billion years'], [31557600e6, 'million years'], [31557600, 'years'], [86400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds']];
  const [size, unit] = units.find(([length]) => seconds >= length * 1.5) || units[6];
  const count = seconds / size;
  return `${count < 10 && size >= 31557600e6 ? count.toFixed(1) : Math.round(count).toLocaleString('en')} ${unit}`;
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  pushed = Math.max(0, pushed - 1);
  speed += ((pushed ? HASTE : 1) - speed) * 0.05;
  turned += speed / TURN;
}

function tap() {
  pushed = PUSH;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  context.lineCap = 'butt';
  for (const gear of gears) drawGear(context, gear);
  drawBell(context, gears[gears.length - 1]);
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
  gears.slice(0, -1).forEach((gear) => drawLabel(context, [gear.label], gear.x + gear.side.x, gear.y + gear.side.y));
  drawWait(context, gears[gears.length - 1]);
}

function drawGear(context, gear) {
  const gone = ((turned / gear.slower) % 1) * TWO_PI * gear.way;
  const r = radius(gear.teeth);
  const light = gear.color === 4 || gear.color === 3;
  const layers = [
    [gear.big, colors[gear.color], r],
    [gear.little, light ? colors[2] : colors[4], 0],
  ];
  for (const [path, paint, mark] of layers) {
    // A flat shadow, always falling the same way.
    context.save();
    context.translate(gear.x + tooth * 0.16, gear.y + tooth * 0.26);
    context.rotate(gear.start + gone);
    context.globalAlpha = 0.28;
    context.fillStyle = colors[4];
    context.fill(path, 'evenodd');
    context.restore();

    context.save();
    context.translate(gear.x, gear.y);
    context.rotate(gear.start + gone);
    context.fillStyle = paint;
    context.fill(path, 'evenodd');
    context.restore();

    // The painted line, which pointed straight up at the start.
    if (!mark) continue;
    context.save();
    context.translate(gear.x, gear.y);
    context.rotate(gone);
    context.fillStyle = light ? colors[2] : colors[0];
    context.fillRect(-tooth * 0.17, -r + tooth * 0.42, tooth * 0.34, r);
    context.restore();
  }
  context.fillStyle = colors[gear.color];
  context.beginPath();
  context.arc(gear.x, gear.y, tooth * 0.32, 0, TWO_PI);
  context.fill();
}

function drawBell(context, gear) {
  const size = radius(gear.teeth) * 0.62;
  const paint = gear.color === 1 ? 2 : 1;
  context.save();
  context.translate(gear.x, gear.y - size * 0.35);
  context.scale(size, size);
  for (const [dx, dy, alpha, color] of [[0.05, 0.08, 0.28, 4], [0, 0, 1, paint]]) {
    context.globalAlpha = alpha;
    context.fillStyle = colors[color];
    context.beginPath();
    context.arc(dx, dy - 0.72, 0.1, 0, TWO_PI);
    context.fill();
    context.beginPath();
    context.arc(dx, dy + 0.52, 0.14, 0, TWO_PI);
    context.fill();
    context.beginPath();
    context.moveTo(dx - 0.62, dy + 0.46);
    context.bezierCurveTo(dx - 0.3, dy + 0.2, dx - 0.5, dy - 0.66, dx, dy - 0.66);
    context.bezierCurveTo(dx + 0.5, dy - 0.66, dx + 0.3, dy + 0.2, dx + 0.62, dy + 0.46);
    context.closePath();
    context.fill();
  }
  context.restore();
}

function drawLabel(context, lines, x, y, size = Math.max(9, tooth * 0.52)) {
  context.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const wide = Math.max(...lines.map((text) => context.measureText(text).width)) + size * 1.1;
  const tall = size * (1.25 * lines.length + 0.5);
  const left = Math.max(size * 0.4, Math.min(w - wide - size * 0.4, x - wide / 2));
  const top_ = Math.max(size * 0.4, Math.min(h - tall - size * 0.4, y - tall / 2));
  context.fillStyle = colors[2];
  context.strokeStyle = colors[4];
  context.lineWidth = size * 0.12;
  context.beginPath();
  context.roundRect(left, top_, wide, tall, size * 0.25);
  context.fill();
  context.stroke();
  context.fillStyle = colors[4];
  lines.forEach((text, i) => context.fillText(text, left + wide / 2, top_ + size * (0.92 + i * 1.25)));
}

// How long there is to go, to the second.
function drawWait(context, gear) {
  const left = Math.max(0, ((gear.slower - turned) * TURN) / 60);
  const two = (value) => String(Math.floor(value)).padStart(2, '0');
  const years = Math.floor(left / 31557600);
  const rest = left - years * 31557600;
  const clock = `${Math.floor(rest / 86400)} days ${two((rest % 86400) / 3600)}:${two((rest % 3600) / 60)}:${two(rest % 60)}`;
  const lines = ['Rings in', ...(years ? [`${years.toLocaleString('en')} years`] : []), clock];
  drawLabel(context, lines, gear.x, gear.y + radius(gear.teeth) * 0.62, Math.max(12, tooth * 0.72));
}
