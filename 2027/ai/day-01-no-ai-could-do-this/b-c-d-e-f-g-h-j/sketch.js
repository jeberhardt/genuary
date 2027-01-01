// B C D E F G H J. Genuary 2027, day 1: "No AI could do this."
// The theme read as a spelling rule: an alphabet with no A and no I. Two holes show where they would go.

// How often each letter turns up in English, in percent. Source: en.wikipedia.org/wiki/Letter_frequency
const OFTEN = {
  A: 8.2, B: 1.5, C: 2.8, D: 4.3, E: 12.7, F: 2.2, G: 2, H: 6.1, I: 7, J: 0.15, K: 0.77, L: 4, M: 2.4,
  N: 6.7, O: 7.5, P: 1.9, Q: 0.095, R: 6, S: 6.3, T: 9.1, U: 2.8, V: 0.98, W: 2.4, X: 0.15, Y: 2, Z: 0.074,
};
// Every letter as strokes in a square of 100, drawn with a pen 24 wide.
const STROKES = {
  B: 'M16 12V88M16 12H55A19 19 0 0 1 55 50H16M55 50H62A19 19 0 0 1 62 88H4', C: 'M84 30A38 38 0 1 0 84 70',
  D: 'M16 12V88H42A38 38 0 0 0 42 12H4', E: 'M90 12H16V88H90M16 50H78', F: 'M90 12H16V100M16 50H76',
  G: 'M84 30A38 38 0 1 0 88 54H54', H: 'M16 0V100M84 0V100M16 50H84', J: 'M78 0V57A31 31 0 0 1 16 57',
  K: 'M16 0V100M86 -4L16 62M44 36L90 104', L: 'M16 0V88H92', M: 'M14 100V10L50 66L86 10V100',
  N: 'M16 100V12L84 88V0', O: 'M50 12A38 38 0 1 0 50.1 12Z', P: 'M16 100V12H58A23 23 0 0 1 58 58H16',
  Q: 'M50 12A38 38 0 1 0 50.1 12ZM54 56L94 98', R: 'M16 100V12H58A21 21 0 0 1 58 54H16M52 54L86 104',
  S: 'M86 32C86 16 70 12 50 12C28 12 16 18 16 31C16 46 30 48 50 50C72 52 84 56 84 69C84 82 70 88 50 88C28 88 14 84 14 68',
  T: 'M2 12H98M50 12V100', U: 'M16 0V54A34 34 0 0 0 84 54V0', V: 'M13 -4L50 94L87 -4',
  W: 'M10 -4L29 92L50 30L71 92L90 -4', X: 'M10 -4L90 104M90 -4L10 104', Y: 'M10 -4L50 54L90 -4M50 50V100',
  Z: 'M6 12H84L16 88H94',
};
const SWAP = 64; // frames for two letters to change places

let root; // how the window is cut up
let slots; // one for each letter of the alphabet
let now;
let nextSwap;
let colors;
let forms;
let edge;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'B C D E F G H J',
    theme: 'No AI could do this.',
    meaning: 'This takes the theme as a spelling rule: no “A”, no “I”. Cross those two out of the alphabet and you can’t spell “AI” at all. They are some of the busiest letters in English, so they leave two big holes.',
    hint: 'Tap a letter to push it into one of the holes.',
    palette: { name: 'Type Case', colors: ['#D8CBF3', '#FF5A2C', '#00665F', '#FFC81E', '#1D1A22'] },
    settings: [
      { name: 'breathing', label: 'How much the letters grow and shrink', min: 0, max: 10, step: 1, value: 5 },
      { name: 'evenness', label: 'How even their sizes are', min: 0, max: 10, step: 1, value: 4 },
    ],
    rules: [
      'The window is cut into 26 pieces, one for each letter of the alphabet. A and I are left empty.',
      'The more often a letter is used in English, the bigger its piece. The sizes are evened out a little, or you would never find Z. The counts are from en.wikipedia.org/wiki/Letter_frequency',
      'The mathematics is a treemap. The letters are split into two groups, and the window is cut so that each side is as big as its group. Each side is then cut the same way, until every letter has its own piece.',
      'Writing that leaves out a letter on purpose is called a lipogram. Georges Perec wrote a whole novel, La Disparition, without the letter E.',
      'Every few seconds two letters change places, and often one of them is a hole. The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Layout: the order of the letters, and where each cut divides them. The best of 60 layouts is kept, so that no piece is too thin.',
      'Colours: the two colours of each letter.',
      'Movement: which letters change places and when, and the rhythm in which each one grows and shrinks.',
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
  edge = Math.sqrt(w * h) * 0.0035;
  forms = Object.fromEntries(Object.entries(STROKES).map(([letter, strokes]) => [letter, new Path2D(strokes)]));
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.22, 0.55);

  Piece.chance('layout'); // last, because it carries on while the piece runs
  now = 0;
  slots = Object.keys(OFTEN).map((letter) => {
    const ground = random([1, 2, 3, 4]);
    const ink = random({ 1: [3, 4, 0], 2: [3, 0, 1], 3: [1, 2, 4], 4: [1, 3, 0] }[ground]);
    return { letter, ground, ink, area: OFTEN[letter] ** (1 - settings.evenness * 0.08), at: random(1), pace: 1 / random(300, 700), since: 1e6, was: null };
  });
  // Of 60 layouts, keep the one whose thinnest piece is the least thin.
  let best;
  for (let i = 0; i < 60; i += 1) {
    root = divide(shuffle(slots), w / h);
    arrange(w, h, { breathing: 0 });
    const thinnest = Math.max(...slots.map(({ box: [, , wide, high] }) => Math.max(wide / high, high / wide)));
    if (!best || thinnest < best.thinnest) best = { root, thinnest };
  }
  root = best.root;
  nextSwap = 120;
  arrange(w, h, settings);
}

// Splits a run of letters in two again and again, somewhere near the middle of its weight.
function divide(list, shape) {
  if (list.length === 1) return list[0];
  const total = list.reduce((sum, s) => sum + s.area, 0);
  const aim = total * random(0.38, 0.62);
  let cut = 1;
  let first = list[0].area;
  while (cut < list.length - 1 && first + list[cut].area / 2 < aim) {
    first += list[cut].area;
    cut += 1;
  }
  const upright = shape > random(0.8, 1.1); // cut across the longer side
  const share = first / total;
  return {
    upright,
    one: divide(list.slice(0, cut), upright ? shape * share : shape / share),
    two: divide(list.slice(cut), upright ? shape * (1 - share) : shape / (1 - share)),
  };
}

// ---- Moving -----------------------------------------------------------------------------------

const isHole = ({ letter }) => letter === 'A' || letter === 'I';
const smooth = (t) => t * t * (3 - 2 * t);

// Works out the size of every piece, then where it goes.
function arrange(w, h, { breathing }) {
  for (const slot of slots) {
    const beat = smooth(Math.abs(((now * slot.pace + slot.at) % 1) * 2 - 1)) - 0.5;
    const t = smooth(Math.min(1, slot.since / SWAP));
    const area = slot.was === null ? slot.area : slot.was + (slot.area - slot.was) * t;
    slot.now = area * (1 + beat * breathing * 0.11);
  }
  const weigh = (node) => {
    if (!node.one) return node.now;
    node.now = weigh(node.one) + weigh(node.two);
    return node.now;
  };
  const place = (node, x, y, wide, high) => {
    if (!node.one) {
      node.box = [x, y, wide, high];
      return;
    }
    const share = node.one.now / node.now;
    if (node.upright) {
      place(node.one, x, y, wide * share, high);
      place(node.two, x + wide * share, y, wide * (1 - share), high);
    } else {
      place(node.one, x, y, wide, high * share);
      place(node.two, x, y + high * share, wide, high * (1 - share));
    }
  };
  weigh(root);
  place(root, 0, 0, w, h);
}

function swap(a, b) {
  if (a === b || a.since < SWAP || b.since < SWAP) return;
  for (const slot of [a, b]) Object.assign(slot, { was: slot.area, old: { letter: slot.letter, ground: slot.ground, ink: slot.ink }, since: 0 });
  for (const name of ['letter', 'ground', 'ink', 'area']) [a[name], b[name]] = [b[name], a[name]];
}

function step({ width: w, height: h, settings }) {
  now += 1;
  for (const slot of slots) slot.since += 1;
  if (now >= nextSwap) {
    const a = random() < 0.6 ? random(slots.filter(isHole)) : random(slots);
    swap(a, random(slots));
    nextSwap = now + floor(random(90, 220));
  }
  arrange(w, h, settings);
}

function tap(x, y) {
  const slot = slots.find(({ box: [a, b, wide, high] }) => x >= a && x < a + wide && y >= b && y < b + high);
  if (!slot || isHole(slot)) return;
  // The nearer of the two holes.
  const away = ({ box: [a, b, wide, high] }) => (a + wide / 2 - x) ** 2 + (b + high / 2 - y) ** 2;
  const holes = slots.filter(isHole).sort((a, b) => away(a) - away(b));
  swap(slot, holes[0]);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  for (const slot of slots) {
    const t = slot.since / SWAP;
    // The old letter folds away towards the middle of its piece, and the new one opens out.
    if (t < 0.5) drawLetter(context, slot.old, slot.box, 1 - smooth(t * 2));
    else drawLetter(context, slot, slot.box, t < 1 ? smooth(t * 2 - 1) : 1);
  }
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}

function drawLetter(context, { letter, ground, ink }, [x, y, wide, high], open) {
  if (!STROKES[letter] || open <= 0) return;
  const w = Math.max(0, wide - edge * 2);
  const h = Math.max(0, high - edge * 2);
  const flat = w > h; // folds along its shorter side
  context.save();
  context.translate(x + wide / 2, y + high / 2);
  context.scale(flat ? 1 : open, flat ? open : 1);
  context.fillStyle = colors[ground];
  context.fillRect(-w / 2, -h / 2, w, h);
  const margin = Math.min(w, h) * 0.1;
  context.translate(-w / 2 + margin, -h / 2 + margin);
  context.scale((w - margin * 2) / 100, (h - margin * 2) / 100);
  context.beginPath();
  context.rect(0, 0, 100, 100);
  context.clip();
  context.strokeStyle = colors[ink];
  context.lineCap = 'butt';
  context.lineJoin = 'miter';
  context.lineWidth = 24;
  context.miterLimit = 8;
  context.stroke(forms[letter]);
  context.restore();
}
