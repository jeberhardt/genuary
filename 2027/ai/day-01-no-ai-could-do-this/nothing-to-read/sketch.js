// Nothing to Read. Genuary 2027, day 1: "No AI could do this."
// A letter in an invented hand. The words repeat the way real words do, and none of them means anything.

const PEN = 6; // pieces of line written in each frame
const REST = 260; // frames a finished page stays
const TURN = 70; // frames it takes to change pages
const LENGTH = 18000;
// The basic movements of the pen, as places across and up from the line. Each letter starts from one of these.
const MOVES = [
  [[0, 0], [0.22, 1], [0.34, 0.7], [0.4, 0]], // one arch
  [[0, 0], [0.2, 1], [0.34, 0.05], [0.5, 1], [0.66, 0]], // two arches
  [[0.1, 0.4], [0.42, 0.8], [0.24, 1.05], [0.04, 0.5], [0.24, -0.02], [0.5, 0.2]], // an eye
  [[0.5, 0.85], [0.2, 1], [0.02, 0.45], [0.22, 0], [0.5, 0.7], [0.56, 0.05]], // a bowl
  [[0.06, 0.3], [0.36, 1.4], [0.3, 2.2], [0.14, 1.9], [0.14, 0.6], [0.3, 0]], // a tall loop
  [[0.1, 0.9], [0.28, 0.2], [0.24, -1], [0.04, -1.1], [0.1, -0.5], [0.46, 0.3]], // a low loop
  [[0.02, 0.9], [0.1, 0.1], [0.3, 0.05], [0.44, 0.9], [0.5, 0.05]], // a cup
  [[0.1, 0.5], [0.22, 2], [0.2, 0.3], [0.32, 0]], // a tall stem
  [[0.05, 0.1], [0.3, 1], [0.38, 0.5], [0.12, 0.05], [0.36, 0.02]], // a hook
];

let S; // the height of a small letter
let letters;
let vocabulary;
let weights;
let page; // everything that will be written on this page, in order
let at; // how far the pen has got: which stroke, and how far along it
let words; // where each finished word is
let sheet;
let oldSheet;
let since; // frames since this page was finished
let age;
let nib;
let colors;
let hurried;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Nothing to Read',
    theme: 'No AI could do this.',
    meaning: 'Give an AI a page it can’t read and it will usually tell you what it says anyway. It was made to find meaning, and here there isn’t any. A person can look at this, enjoy the line, and leave it at that.',
    hint: 'Tap a word to have it crossed out and written again.',
    palette: { name: 'Exercise Book', colors: ['#CFE4DA', '#E4544B', '#8FBBAE', '#F4B63F', '#1B2A4E'] },
    settings: [
      { name: 'size', label: 'Size of the writing', min: 6, max: 24, step: 1, value: 16 },
      { name: 'slant', label: 'Slant', min: -4, max: 10, step: 1, value: 4 },
      { name: 'haste', label: 'Haste', min: 0, max: 10, step: 1, value: 4 },
    ],
    rules: [
      'This is asemic writing: writing without meaning. The alphabet, the words and the handwriting are all invented for this page. More about it: en.wikipedia.org/wiki/Asemic_writing',
      'An alphabet of 15 letters is made from nine basic movements of the pen, such as an arch, a bowl or a tall loop.',
      'The mathematics is Zipf’s law. In real languages the second most common word turns up about half as often as the first, the third a third as often, and so on, and common words are short. The 90 words here follow the same rule, which is why it feels as if you could almost read it.',
      'The line is thick or thin depending on its direction, as it is with a broad pen held at a fixed angle.',
      'The writer sometimes changes their mind and crosses a word out, or underlines one in red.',
      'When the page is full it is signed, and a new one begins in a new alphabet. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Alphabet: the shape of every letter.',
      'Words: how each one is spelled, and which comes next.',
      'Hand: the small differences each time a letter is written, and how the lines drift.',
      'Changes of mind: which words are crossed out or underlined.',
      'Grain: the specks in the paper and in the ink.',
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

function build({ width: w, height: h, settings, palette }) {
  colors = palette.colors;
  S = Math.sqrt(w * h) * settings.size * 0.00125;
  nib = S * 0.21;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.22, 0.6);

  Piece.chance('writing'); // last, because it carries on while the piece runs
  sheet = null;
  startPage(w, h, settings);
  const half = page.length * random(0.5, 0.7);
  while (at.stroke < half) write();
  age = TURN;
}

function startPage(w, h, settings) {
  oldSheet = sheet;
  sheet = document.createElement('canvas');
  sheet.width = w * pixelDensity();
  sheet.height = h * pixelDensity();
  sheet.getContext('2d').scale(pixelDensity(), pixelDensity());
  hurried = 0.5 + settings.haste * 0.12;
  invent();
  words = [];
  page = compose(w, h, settings);
  at = { stroke: 0, point: 0 };
  since = 0;
  age = 0;
}

// An alphabet and a vocabulary. Later words in the list are rarer and tend to be longer.
function invent() {
  letters = Array.from({ length: 15 }, (_, i) => {
    const move = MOVES[i < MOVES.length ? i : floor(random(MOVES.length))];
    const wide = random(0.8, 1.35);
    return {
      points: move.map(([x, y]) => [(x + random(-0.05, 0.05)) * wide, y * random(0.88, 1.12)]),
      wide: 0.68 * wide,
      extra: random() < 0.2 ? random(['dot', 'bar']) : null,
    };
  });
  vocabulary = Array.from({ length: 90 }, (_, rank) => {
    const long = Math.max(1, Math.round(1.5 + Math.sqrt(rank) * 0.62 + random(-1, 1.6)));
    return Array.from({ length: long }, () => floor(random() ** 1.5 * letters.length));
  });
  weights = [];
  let sum = 0;
  for (let rank = 1; rank <= vocabulary.length; rank += 1) {
    sum += 1 / rank;
    weights.push(sum);
  }
}

function nextWord() {
  const pick = random(weights.at(-1));
  return vocabulary[weights.findIndex((total) => pick <= total)];
}

// ---- Writing ----------------------------------------------------------------------------------

// Turns a word into strokes of the pen, starting at x on the line at y.
function spell(word, x, y, size, slant) {
  const points = [];
  const extras = [];
  let along = x;
  for (const index of word) {
    const letter = letters[index];
    const grow = 1 + random(-0.1, 0.1) * hurried;
    for (const [a, b] of letter.points) {
      const px = a + random(-0.045, 0.045) * hurried;
      const py = b * grow + random(-0.06, 0.06) * hurried;
      points.push([along + (px + py * slant) * size, y - py * size]);
    }
    if (letter.extra === 'dot') {
      const px = along + (0.25 + 1.55 * slant) * size;
      extras.push([[px, y - 1.55 * size], [px + size * 0.09, y - 1.5 * size]]);
    } else if (letter.extra === 'bar') {
      extras.push([[along + (-0.05 + 1.3 * slant) * size, y - 1.25 * size], [along + (0.6 + 1.3 * slant) * size, y - (1.4 + random(-0.1, 0.1)) * size]]);
    }
    along += letter.wide * size;
  }
  points.push([along + size * random(0.1, 0.3 + hurried * 0.25), y - size * random(0.05, 0.35)]);
  return { strokes: [points, ...extras], end: along + size * 0.2 };
}

const ink = (points, color = 4, width = 1) => ({ points: flow(points), color, width });

// A smooth curve through a list of points (a Catmull-Rom spline), cut into short pieces.
function flow(p) {
  if (p.length < 3) return p.length === 2 ? [0, 0.25, 0.5, 0.75, 1].map((t) => [p[0][0] + (p[1][0] - p[0][0]) * t, p[0][1] + (p[1][1] - p[0][1]) * t]) : p;
  const out = [];
  for (let i = 0; i < p.length - 1; i += 1) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < 6; k += 1) {
      const t = k / 6;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
    }
  }
  out.push(p.at(-1));
  return out;
}

function scratch([x0, y0, x1, y1]) {
  const points = [];
  const turns = Math.max(3, Math.round((x1 - x0) / S / 0.55));
  for (let i = 0; i <= turns; i += 1) {
    points.push([x0 + ((x1 - x0) * i) / turns + random(-0.1, 0.1) * S, (i % 2 ? y0 : y1) + random(-0.15, 0.15) * S]);
  }
  return ink(points);
}

// Plans a whole page: a date, a greeting, paragraphs and a signature.
function compose(w, h, { slant: lean }) {
  const slant = lean * 0.07;
  const line = S * 3.7;
  const left = Math.max(w * 0.13, S * 4);
  const right = w - Math.max(w * 0.05, S * 2);
  const strokes = [];
  const lay = (word, x, y, size = S) => {
    const { strokes: made, end } = spell(word, x, y, size, slant);
    words.push({ box: [x, y - size * 1.3, end, y + size * 0.3], from: strokes.length, size });
    made.forEach((points) => strokes.push(ink(points, 4, size / S)));
    words.at(-1).to = strokes.length;
    return end;
  };
  let y = line * 1.3;
  lay(nextWord().concat(nextWord()), right - S * 7, y);
  y += line * 2;
  lay(nextWord(), lay(vocabulary[floor(random(10, 40))], left, y, S * 1.15) + S * 0.8, y, S * 1.15);
  y += line;
  const last = h - line * 2.3;
  while (y < last) {
    // One paragraph.
    let linesLeft = floor(random(3, 8));
    let x = left + S * 3;
    while (linesLeft > 0 && y < last) {
      const stop = linesLeft === 1 ? left + (right - left) * random(0.2, 0.8) : right;
      const drift = random(-0.006, 0.006);
      while (x < stop) {
        const word = nextWord();
        const wide = word.reduce((sum, i) => sum + letters[i].wide * S, 0);
        if (x + wide > right) break;
        const base = y + (x - left) * drift;
        const end = lay(word, x, base);
        const mood = random();
        if (mood < 0.022) strokes.push(scratch(words.at(-1).box));
        else if (mood < 0.05 && word.length > 2) strokes.push(ink([[x, base + S * 0.55], [(x + end) / 2, base + S * 0.7], [end, base + S * 0.5]], 1, 0.8));
        x = end + S * random(0.55, 0.85);
      }
      x = left;
      y += line;
      linesLeft -= 1;
    }
    if (random() < 0.5) y += line;
  }
  // The signature, with a flourish under it.
  const from = left + (right - left) * random(0.35, 0.5);
  const end = lay(vocabulary[floor(random(20, 90))].concat(nextWord()), from, h - line * 1.05, S * 1.5);
  strokes.push(ink([[end, h - line * 1.1], [end + S * 2, h - line * 1.5], [end, h - line * 0.65], [from, h - line * 0.55], [(from + end) / 2, h - line * 0.75], [end + S * 2.5, h - line * 0.7]], 4, 1.2));
  return strokes;
}

// Writes one short piece of line.
function write() {
  const stroke = page[at.stroke];
  const [a, b] = [stroke.points[at.point], stroke.points[at.point + 1]];
  const pen = sheet.getContext('2d');
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  pen.strokeStyle = colors[stroke.color];
  pen.lineCap = 'round';
  pen.lineWidth = nib * stroke.width * (0.3 + 0.85 * Math.abs(Math.sin(angle + 0.7)));
  pen.beginPath();
  pen.moveTo(...a);
  pen.lineTo(...b);
  pen.stroke();
  at.point += 1;
  if (at.point >= stroke.points.length - 1) {
    at.point = 0;
    at.stroke += 1;
  }
}

function step({ width: w, height: h, settings }) {
  age += 1;
  for (let i = 0; i < PEN && at.stroke < page.length; i += 1) write();
  if (at.stroke >= page.length) {
    since += 1;
    if (since > REST) startPage(w, h, settings);
  }
}

// Crosses out the nearest finished word, then writes another above it.
function tap(x, y) {
  let best;
  for (const word of words) {
    if (word.to > at.stroke || word.crossed) continue;
    const [x0, y0, x1, y1] = word.box;
    const away = Math.max(x0 - x, 0, x - x1) ** 2 + Math.max(y0 - y, 0, y - y1) ** 2;
    if (!best || away < best.away) best = { word, away };
  }
  if (!best || best.away > (S * 3) ** 2) return;
  const { word } = best;
  word.crossed = true;
  const { strokes } = spell(nextWord(), word.box[0] + S * 0.3, word.box[1] - S * 0.45, S * 0.7, Piece.values().settings.slant * 0.07);
  const added = [scratch(word.box), ...strokes.map((points) => ink(points, 1, 0.75))];
  // The pen finishes the stroke it is on first.
  const place = at.point ? at.stroke + 1 : at.stroke;
  page.splice(place, 0, ...added);
  for (const other of words) if (other.to > at.stroke) other.to += added.length;
  since = 0;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render({ width: w, height: h }) {
  background(colors[0]);
  const context = drawingContext;
  // Ruled lines and a margin.
  const line = S * 3.7;
  context.fillStyle = colors[2];
  const thin = Math.max(1, S * 0.06);
  for (let y = line * 1.3; y < h; y += line) context.fillRect(0, y + S * 0.12, w, thin);
  context.fillStyle = colors[1];
  const margin = Math.max(w * 0.13, S * 4) - S * 1.2;
  context.fillRect(margin, 0, thin * 1.3, h);
  context.fillRect(margin + thin * 4, 0, thin * 1.3, h);

  const turned = Math.min(1, age / TURN);
  if (oldSheet && turned < 1) {
    context.globalAlpha = 1 - turned;
    context.drawImage(oldSheet, 0, 0, w, h);
    context.globalAlpha = 1;
  }
  context.drawImage(sheet, 0, 0, w, h);
  Grain.cover(inkGrain);
  if (at.stroke < page.length) drawPen(context);
  Grain.cover(paperGrain);
}

function drawPen(context) {
  const [x, y] = page[at.stroke].points[at.point];
  const long = S * 11;
  context.save();
  context.translate(x, y);
  context.rotate(0.62);
  context.fillStyle = colors[4];
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(S * 0.5, -S * 1.7);
  context.lineTo(-S * 0.5, -S * 1.7);
  context.fill();
  context.fillStyle = colors[3];
  context.beginPath();
  context.roundRect(-S * 0.55, -long, S * 1.1, long - S * 1.6, [S * 0.5, S * 0.5, 0, 0]);
  context.fill();
  context.fillStyle = colors[1];
  context.fillRect(-S * 0.55, -S * 2.6, S * 1.1, S * 0.5);
  context.restore();
}
