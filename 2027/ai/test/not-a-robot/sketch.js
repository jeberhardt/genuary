// Not a Robot. Genuary 2027, day 1: "No AI could do this."
// One of those tests that asks you to choose pictures, except that these questions have no answer.

const BAR = 0.3; // how alike a picture and a question must be before the pointer chooses it
const FLIP = 26; // frames a picture takes to turn over
const ANSWER = 170; // frames an answer stays up
const PATIENCE = 420; // frames the pointer waits after a tap

// Every question, and where it sits on the five scales: warm, round, busy, high, heavy.
const QUESTIONS = [
  ['feel like Tuesday', [-0.5, -0.6, 0.1, -0.3, 0.3]],
  ['smell like Sunday', [0.9, 0.6, -0.3, -0.1, 0.2]],
  ['are keeping a secret', [-0.4, -0.3, -0.8, -0.2, 0.5]],
  ['would make a good friend', [0.8, 0.7, 0.1, -0.3, 0.2]],
  ['sound like a cello', [0.7, 0.5, -0.5, -0.5, 0.9]],
  ['have forgotten something', [-0.2, 0.3, -0.5, 0.6, -0.5]],
  ['are sorry', [-0.7, 0.5, -0.6, -0.6, 0.1]],
  ['are nearly home', [0.8, 0.1, 0.3, 0.3, -0.2]],
  ['you would miss', [0.7, 0.3, -0.5, 0.1, -0.5]],
  ['remind you of an aunt', [0.6, 0.4, 0.8, -0.4, 0.3]],
  ['are pretending', [0.3, -0.5, 0.7, 0.5, -0.4]],
  ['need a rest', [-0.5, 0.1, 0.7, -0.5, 0.8]],
  ['are about to laugh', [0.7, 0.8, 0.6, 0.5, -0.5]],
  ['were better before', [-0.6, -0.5, 0.4, 0.1, 0.4]],
  ['look left-handed', [0.1, -0.7, -0.3, 0.6, -0.2]],
  ['taste purple', [-0.3, 0.9, 0.4, 0.2, 0.1]],
];

const ANSWERS = [
  'Close.', 'Are you sure?', 'Fair enough.', 'We’ll take your word for it.', 'Nobody has said that before.',
  'Everyone says that.', 'Interesting.', 'Three people in ten agree.', 'One person in ten agrees.', 'Try to feel it more.',
  'It was, until you looked.', 'Your aunt disagrees.',
];

// Pictures of things. Each is a place on the five scales, then a list of simple pieces, back to front.
// Colours are 'a' and 'b', which change, 'd' for dark and 'l' for light. The ground is at y = 0.
const THINGS = {
  chair: [[0, -0.7, -0.3, -0.3, -0.1], [['bar', 'd', -0.2, -0.3, 0.05, 0.3], ['bar', 'd', 0.16, -0.3, 0.05, 0.3], ['bar', 'a', -0.24, -0.68, 0.1, 0.4, 0.03], ['bar', 'b', -0.24, -0.34, 0.49, 0.09, 0.03]]],
  kettle: [[0.8, 0.7, 0, -0.3, 0.4], [['ring', 'd', 0, -0.44, 0.2, 0.05], ['poly', 'a', 0.1, -0.14, 0.38, -0.4, 0.43, -0.36, 0.24, -0.04], ['oval', 'a', 0, -0.2, 0.25, 0.2], ['bar', 'b', -0.1, -0.43, 0.2, 0.06, 0.03], ['oval', 'd', 0, -0.45, 0.04, 0.04]]],
  house: [[0.5, -0.7, 0.2, 0, 0.7], [['bar', 'a', -0.28, -0.38, 0.56, 0.38], ['poly', 'b', -0.36, -0.36, 0, -0.7, 0.36, -0.36], ['bar', 'd', -0.05, -0.22, 0.13, 0.22], ['bar', 'l', -0.21, -0.28, 0.1, 0.1]]],
  tree: [[-0.2, 0.7, 0.1, 0.4, 0.5], [['bar', 'd', -0.035, -0.4, 0.07, 0.4], ['oval', 'a', 0, -0.52, 0.24, 0.26], ['oval', 'b', -0.08, -0.56, 0.06, 0.06], ['oval', 'b', 0.09, -0.46, 0.06, 0.06]]],
  lamp: [[0.9, 0, -0.5, 0.3, -0.2], [['bar', 'd', -0.02, -0.5, 0.04, 0.5], ['bar', 'd', -0.14, -0.05, 0.28, 0.05, 0.02], ['poly', 'a', -0.13, -0.74, 0.13, -0.74, 0.24, -0.44, -0.24, -0.44]]],
  stairs: [[-0.5, -1, 0.7, 0.4, 0.6], [['bar', 'a', -0.36, -0.14, 0.72, 0.14], ['bar', 'b', -0.18, -0.28, 0.54, 0.14], ['bar', 'a', 0, -0.42, 0.36, 0.14], ['bar', 'b', 0.18, -0.56, 0.18, 0.14]]],
  cup: [[0.8, 0.5, -0.6, -0.5, -0.2], [['ring', 'b', 0.2, -0.2, 0.1, 0.05], ['bar', 'a', -0.2, -0.36, 0.38, 0.34, 0.08], ['bar', 'b', -0.27, -0.04, 0.54, 0.05, 0.02]]],
  fish: [[-0.6, 0.6, 0, 0.1, -0.3], [['poly', 'b', 0.16, -0.32, 0.38, -0.48, 0.38, -0.16], ['oval', 'a', -0.03, -0.32, 0.28, 0.16], ['oval', 'd', -0.18, -0.35, 0.025, 0.025]]],
  hills: [[-0.3, 0.8, 0, -0.5, 1], [['dome', 'a', -0.2, 0, 0.34, 0.5], ['dome', 'b', 0.22, 0, 0.3, 0.3]]],
  boat: [[0, 0.1, 0, 0, 0.1], [['bar', 'd', -0.02, -0.72, 0.03, 0.55], ['poly', 'a', 0.04, -0.7, 0.3, -0.24, 0.04, -0.24], ['poly', 'l', -0.05, -0.6, -0.25, -0.24, -0.05, -0.24], ['poly', 'b', -0.36, -0.18, 0.36, -0.18, 0.22, 0, -0.22, 0]]],
  door: [[-0.3, -0.8, -0.8, 0, 0.4], [['bar', 'd', -0.22, -0.72, 0.44, 0.72], ['bar', 'a', -0.17, -0.67, 0.34, 0.67], ['oval', 'b', 0.1, -0.32, 0.03, 0.03]]],
  ladder: [[-0.1, -0.8, 0.8, 0.9, -0.5], [['bar', 'a', -0.15, -0.8, 0.05, 0.8], ['bar', 'a', 0.1, -0.8, 0.05, 0.8], ['bar', 'b', -0.12, -0.7, 0.24, 0.05], ['bar', 'b', -0.12, -0.54, 0.24, 0.05], ['bar', 'b', -0.12, -0.38, 0.24, 0.05], ['bar', 'b', -0.12, -0.22, 0.24, 0.05]]],
  balloon: [[0.5, 1, -0.5, 1, -1], [['bar', 'd', -0.006, -0.42, 0.012, 0.36], ['oval', 'a', 0, -0.58, 0.18, 0.21], ['oval', 'l', -0.07, -0.66, 0.035, 0.05]]],
  cactus: [[0.4, 0.4, 0.3, 0.2, 0], [['bar', 'a', -0.27, -0.46, 0.1, 0.24, 0.05], ['bar', 'a', -0.27, -0.3, 0.27, 0.1, 0.05], ['bar', 'a', 0.17, -0.56, 0.1, 0.24, 0.05], ['bar', 'a', 0, -0.42, 0.27, 0.1, 0.05], ['bar', 'a', -0.08, -0.7, 0.16, 0.7, 0.08], ['oval', 'b', 0, -0.7, 0.05, 0.05]]],
  suitcase: [[0.2, -0.3, -0.3, -0.5, 0.7], [['ring', 'd', 0, -0.42, 0.09, 0.04], ['bar', 'a', -0.3, -0.42, 0.6, 0.42, 0.06], ['bar', 'b', -0.2, -0.42, 0.06, 0.42], ['bar', 'b', 0.14, -0.42, 0.06, 0.42]]],
  cloud: [[-0.9, 0.9, 0, 0.9, -0.3], [['oval', 'a', -0.14, -0.5, 0.15, 0.13], ['oval', 'a', 0.05, -0.56, 0.18, 0.18], ['bar', 'a', -0.3, -0.5, 0.6, 0.15, 0.075], ['bar', 'b', -0.16, -0.28, 0.02, 0.1], ['bar', 'b', 0, -0.24, 0.02, 0.1], ['bar', 'b', 0.16, -0.28, 0.02, 0.1]]],
};

let now;
let colors;
let paperGrain;
let inkGrain;
let place; // where everything goes
let questions; // the questions in the order they will be asked
let asks; // how many have been asked
let asked; // the frame this question was asked
let pictures;
let before; // the pictures on the other side
let answer;
let answered; // the frame it was answered, or -1
let hand; // the pointer
let plan; // what the pointer still has to do
let touched; // the frame of the last tap

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Not a Robot',
    theme: 'No AI could do this.',
    meaning: 'Websites set small tests to keep machines out, and machines now pass them more often than people do. So here are some harder ones. Nobody can mark your answer, because the only thing to go on is how it feels to you.',
    hint: 'Tap the pictures you think fit, then Verify.',
    palette: { name: 'Checkpoint', colors: ['#F2894A', '#2B7A8C', '#F9E3BC', '#C8342F', '#211B33'] },
    settings: [
      { name: 'across', label: 'Pictures across the short side', min: 2, max: 7, step: 1, value: 4 },
      { name: 'doubt', label: 'Doubt', min: 0, max: 10, step: 1, value: 5 },
    ],
    rules: [
      'Each question comes with a new set of pictures: everyday things, in front of a sky, with some ground to stand on.',
      'When nobody taps, a pointer has a go. It has no feelings about Tuesdays, so it does what a computer would do and compares numbers.',
      'Every picture has a score for how warm, round, busy, high and heavy it is. Every question has the same five scores, which were simply made up. That makes each one an arrow in a space with five directions.',
      'The mathematics is cosine similarity, which measures how nearly two arrows point the same way. The pointer chooses a picture when the answer is above 0.3. AI models compare words and pictures like this too. More about it: en.wikipedia.org/wiki/Cosine_similarity',
      'The closer a picture is to that line, the longer the pointer hovers. When it is very close, it changes its mind. Doubt sets how much.',
      'What the test says at the end is picked at random. There is no way to pass, and no way to fail.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Questions: the order they come in.',
      'Pictures: the things, how many, their size and colours, the sky and the ground.',
      'Pointer: how it moves, how long it hovers, and what the test says at the end.',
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
  colors = Piece.lightAt(2, palette.colors);
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.2, 0.4);

  const unit = Math.sqrt(w * h);
  const edge = Math.round(Math.min(w, h) * 0.035);
  const gap = Math.round(edge * 0.45);
  const big = Math.min(unit * 0.082, (w - edge * 2) * 0.108);
  const head = edge + big * 2.78;
  const size = (Math.min(w, h) - edge * 2 + gap) / settings.across;
  const columns = Math.max(1, Math.round((w - edge * 2 + gap) / size));
  const rows = Math.max(1, Math.round((h - head - edge + gap) / size));
  place = {
    w, h, edge, gap, big, head, columns, rows,
    wide: (w - edge * 2 + gap) / columns, tall: (h - head - edge + gap) / rows,
    button: { x: w - edge - big * 2.5, y: edge + big * 1.58, w: big * 2.5, h: big * 0.86 },
  };

  Piece.chance('questions');
  questions = shuffle(QUESTIONS);

  Piece.chance('pictures'); // last, because it carries on while the piece runs
  now = 0;
  asks = -1;
  pictures = null;
  touched = -1e6;
  hand = { x: w * 0.8, y: h * 0.9, from: [w * 0.8, h * 0.9], to: [w * 0.8, h * 0.9], start: 0, frames: 1, press: -1e6 };
  ask(settings);
  asked = -FLIP * 4; // the first set is already the right way up
}

const questionNow = () => questions[asks % questions.length];

function ask({ doubt }) {
  asks += 1;
  asked = now;
  answer = '';
  answered = -1;
  before = pictures;
  pictures = [];
  const names = [];
  while (names.length < place.columns * place.rows) names.push(...shuffle(Object.keys(THINGS)));
  for (let row = 0; row < place.rows; row += 1) {
    for (let column = 0; column < place.columns; column += 1) {
      pictures.push(takePicture(names.pop(), row, column));
    }
  }
  plan = planVisits(doubt);
}

// A picture, and its place on the five scales.
function takePicture(thing, row, column) {
  const sky = random([0, 1, 2, 2, 3, 4]);
  const ground = random([0, 1, 2, 3, 4].filter((c) => c !== sky));
  const free = [0, 1, 2, 3].filter((c) => c !== sky);
  const a = random(free);
  const count = random([1, 1, 1, 1, 2, 3]);
  const size = count === 1 ? random(0.78, 1) : random(0.5, 0.6);
  const scores = THINGS[thing][0].map((value) => value + random(-0.3, 0.3));
  scores[0] += [0.4, -0.6, 0.3, 0.6, -0.5][sky];
  scores[2] += (count - 1) * 0.45;
  scores[4] += (size - 0.85) * 1.5;
  return {
    thing, row, column, sky, ground, a, b: random(free.filter((c) => c !== a)), count, size, scores,
    level: random(0.78, 0.88), x: random(-0.05, 0.05), flip: random() < 0.5 ? -1 : 1,
    sun: random() < 0.4 ? { x: random(0.15, 0.85), y: random(0.14, 0.3), r: random(0.06, 0.13), color: random(free) } : null,
    chosen: false, changed: -1e6, byHand: false,
  };
}

// How nearly two arrows point the same way: 1 is exactly, 0 is at right angles, -1 is opposite.
function similarity(p, q) {
  const along = (u, v) => u.reduce((sum, value, i) => sum + value * v[i], 0);
  return along(p, q) / Math.sqrt(along(p, p) * along(q, q));
}

// The pointer skips what is clearly wrong, and hovers over what is nearly right.
function planVisits(doubt) {
  const visits = [];
  for (const picture of pictures) {
    const over = similarity(picture.scores, questionNow()[1]) - BAR;
    if (over < -0.03 - doubt * 0.02) continue;
    const close = Math.exp(-((over / (0.02 + doubt * 0.012)) ** 2));
    const presses = (over > 0 ? 1 : 0) + (close > 0.5 && doubt ? 2 : 0);
    visits.push({ picture, presses, hover: Math.round(12 + random(14) + close * doubt * 16) });
  }
  // Down the rows, back and forth, as an eye would go.
  return visits.sort((p, q) => p.picture.row - q.picture.row
    || (p.picture.column - q.picture.column) * (p.picture.row % 2 ? -1 : 1));
}

// ---- Running ----------------------------------------------------------------------------------

function step({ settings }) {
  now += 1;
  const t = Math.min(1, (now - hand.start) / hand.frames);
  const eased = t * t * t * (10 - 15 * t + 6 * t * t);
  hand.x = hand.from[0] + (hand.to[0] - hand.from[0]) * eased;
  hand.y = hand.from[1] + (hand.to[1] - hand.from[1]) * eased;

  if (answered >= 0) {
    if (now - answered > ANSWER) ask(settings);
    return;
  }
  if (now - asked < FLIP * 3 || now - touched < PATIENCE || t < 1) return;
  const visit = plan[0];
  if (visit && visit.picture.byHand) {
    plan.shift(); // somebody has already decided this one
  } else if (!hand.goal) {
    hand.goal = visit || 'button';
    const { x, y, w, h } = visit ? frameOf(visit.picture) : place.button;
    moveTo(x + w * random(0.4, 0.7), y + h * random(0.45, 0.75));
    hand.wait = visit ? visit.hover : 40;
  } else if (hand.wait > 0) {
    hand.wait -= 1;
  } else if (hand.goal === 'button') {
    hand.press = now;
    hand.goal = null;
    verify();
  } else if (visit.presses > 0) {
    hand.press = now;
    choose(visit.picture);
    visit.presses -= 1;
    hand.wait = visit.presses ? 34 : 8;
  } else {
    plan.shift();
    hand.goal = null;
  }
}

function moveTo(x, y) {
  const far = Math.hypot(x - hand.x, y - hand.y) / Math.sqrt(place.w * place.h);
  Object.assign(hand, { from: [hand.x, hand.y], to: [x, y], start: now, frames: Math.round(16 + 46 * Math.sqrt(far)) });
}

function choose(picture) {
  picture.chosen = !picture.chosen;
  picture.changed = now;
}

function verify() {
  answered = now;
  answer = pictures.some((picture) => picture.chosen) ? random(ANSWERS) : 'None of them? All right.';
}

const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function tap(x, y) {
  if (answered >= 0) return;
  touched = now;
  hand.goal = null;
  if (inside(x, y, place.button)) {
    verify();
    return;
  }
  const picture = pictures.find((one) => inside(x, y, frameOf(one)));
  if (!picture) return;
  choose(picture);
  picture.byHand = true;
}

// ---- Drawing ----------------------------------------------------------------------------------

const frameOf = ({ row, column }) => ({
  x: place.edge + column * place.wide, y: place.head + row * place.tall, w: place.wide - place.gap, h: place.tall - place.gap,
});

function render() {
  background(colors[0]);
  const context = drawingContext;
  context.lineCap = 'butt';
  context.lineJoin = 'miter';
  pictures.forEach((picture, i) => {
    // Each picture turns over like a card, a little after the one before it.
    const t = (now - asked - (picture.row + picture.column) * 4) / FLIP;
    const shown = t < 0.5 && before ? before[i] : picture;
    const turn = t > 0 && t < 1 ? Math.abs(Math.cos(t * Math.PI)) : 1;
    drawPicture(context, shown, turn);
  });
  drawHead(context);
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
  drawPointer(context);
}

function drawHead(context) {
  const { edge, big, w, button } = place;
  const font = (size) => `800 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  context.fillStyle = colors[4];
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.font = font(big * 0.42);
  context.fillText('Select all the squares that', edge, edge + big * 0.22);

  // The question, made smaller if it doesn't fit.
  context.font = font(big);
  const words = questionNow()[0];
  context.font = font(big * Math.min(1, (w - edge * 2) / context.measureText(words).width));
  context.fillText(words, edge, edge + big * 1.22);

  const pressed = answered >= 0;
  context.fillStyle = pressed ? colors[2] : colors[4];
  context.fillRect(button.x, button.y, button.w, button.h);
  context.fillStyle = pressed ? colors[4] : colors[2];
  context.textAlign = 'center';
  context.font = font(big * 0.44);
  context.fillText('Verify', button.x + button.w / 2, button.y + button.h * 0.68);
  context.textAlign = 'left';
  context.fillStyle = colors[4];
  const count = pictures.filter((picture) => picture.chosen).length;
  const line = pressed ? answer : `Test ${asks + 1}. ${count ? `${count} chosen` : 'None chosen'}`;
  context.font = font(big * 0.44);
  const room = button.x - edge * 2;
  context.font = font(big * 0.44 * Math.min(1, room / context.measureText(line).width));
  context.fillText(line, edge, button.y + button.h * 0.68);
}

function drawPicture(context, picture, turn) {
  const { x, y, w, h } = frameOf(picture);
  const t = Math.min(1, (now - picture.changed) / 12);
  const chosen = picture.chosen ? t : 1 - t;
  const shrink = 1 - 0.13 * chosen * (2 - chosen);
  context.save();
  context.translate(x + w / 2, y + h / 2);
  context.scale(turn, 1);
  if (chosen > 0) {
    context.fillStyle = colors[2];
    context.globalAlpha = chosen;
    context.fillRect(-w / 2, -h / 2, w, h);
    context.globalAlpha = 1;
  }
  context.scale(shrink, shrink);
  context.beginPath();
  context.rect(-w / 2, -h / 2, w, h);
  context.clip();
  context.fillStyle = shade(picture.sky);
  context.fillRect(-w / 2, -h / 2, w, h);
  if (picture.sun) {
    context.fillStyle = colors[picture.sun.color];
    context.beginPath();
    context.arc((picture.sun.x - 0.5) * w, (picture.sun.y - 0.5) * h, picture.sun.r * Math.min(w, h), 0, 7);
    context.fill();
  }
  const ground = (picture.level - 0.5) * h;
  context.fillStyle = shade(picture.ground);
  context.fillRect(-w / 2, ground, w, h);
  const size = Math.min(w, h) * picture.size;
  for (let i = 0; i < picture.count; i += 1) {
    context.save();
    context.translate((picture.x + (i - (picture.count - 1) / 2) * (0.84 / picture.count)) * w, ground + h * 0.03);
    context.scale(size * picture.flip, size);
    for (const piece of THINGS[picture.thing][1]) drawPiece(context, piece, picture);
    context.restore();
  }
  context.restore();
  if (chosen > 0) drawTick(context, x + w * 0.13, y + h * 0.13, Math.min(w, h) * 0.13 * chosen);
}

// The background colour would vanish as a sky, so it is mixed with the light one.
function shade(index) {
  return index === 0 ? lerpColor(color(colors[0]), color(colors[2]), 0.45).toString() : colors[index];
}

function drawPiece(context, [kind, paint, ...n], { sky, ground, a, b }) {
  // Dark pieces turn light on a dark sky or ground, and light ones turn dark on a light sky.
  const dark = sky === 4 || ground === 4 ? 2 : 4;
  const index = { a, b, d: dark === a || dark === b ? 0 : dark, l: a === 2 || b === 2 || sky === 2 ? 4 : 2 }[paint];
  context.fillStyle = colors[index];
  context.strokeStyle = colors[index];
  context.beginPath();
  if (kind === 'bar') context.roundRect(n[0], n[1], n[2], n[3], n[4] || 0);
  if (kind === 'oval') context.ellipse(n[0], n[1], n[2], n[3], 0, 0, 7);
  if (kind === 'dome') context.ellipse(n[0], n[1], n[2], n[3], 0, Math.PI, Math.PI * 2);
  if (kind === 'poly') for (let i = 0; i < n.length; i += 2) context.lineTo(n[i], n[i + 1]);
  if (kind === 'ring') {
    context.arc(n[0], n[1], n[2], 0, 7);
    context.lineWidth = n[3];
    context.stroke();
    return;
  }
  context.fill();
}

function drawTick(context, x, y, r) {
  context.fillStyle = colors[4];
  context.beginPath();
  context.arc(x, y, r, 0, 7);
  context.fill();
  context.strokeStyle = colors[2];
  context.lineWidth = r * 0.28;
  context.beginPath();
  context.moveTo(x - r * 0.45, y + r * 0.02);
  context.lineTo(x - r * 0.1, y + r * 0.36);
  context.lineTo(x + r * 0.5, y - r * 0.34);
  context.stroke();
}

function drawPointer(context) {
  const size = Math.sqrt(place.w * place.h) * 0.06 * (now - hand.press < 8 ? 0.82 : 1);
  context.save();
  context.translate(hand.x, hand.y);
  context.scale(size, size);
  context.beginPath();
  for (const [x, y] of [[0, 0], [0, 1], [0.24, 0.78], [0.4, 1.15], [0.56, 1.08], [0.4, 0.72], [0.72, 0.7]]) context.lineTo(x, y);
  context.closePath();
  context.lineJoin = 'round';
  context.strokeStyle = colors[2];
  context.lineWidth = 0.17;
  context.stroke();
  context.fillStyle = colors[4];
  context.fill();
  context.restore();
}
