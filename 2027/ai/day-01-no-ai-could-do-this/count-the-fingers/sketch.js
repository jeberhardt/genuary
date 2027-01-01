// Count the Fingers. Genuary 2027, day 1: "No AI could do this."
// A crowd of hands counts in binary on its fingers. Some of the hands have the wrong number of them.

const MOVE = 26; // frames a finger takes to move
const CHECK = 16; // frames to count one finger
const KEEP = 700; // frames a mark stays

let hands;
let unit;
let now;
let nextCheck;
let colors;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Count the Fingers',
    theme: 'No AI could do this.',
    meaning: 'For years, the easiest way to spot an AI picture was to count the fingers. It could paint like anyone, and still not manage what a small child knows: a hand has five. Some of these hands are wrong in the same way.',
    hint: 'Tap a hand to count its fingers. Wrong ones get circled.',
    palette: { name: 'Show of Hands', colors: ['#F6B8A6', '#E8432E', '#2E5EAA', '#FFD166', '#231F3A'] },
    settings: [
      { name: 'hands', label: 'Hands', min: 3, max: 30, step: 1, value: 14 },
      { name: 'wrong', label: 'Wrong hands in every ten', min: 0, max: 10, step: 1, value: 4 },
    ],
    rules: [
      'Every hand has a palm, a thumb and some fingers. Right hands have five in all. Wrong ones have three, four, six or seven, and sometimes two thumbs.',
      'All of them are counting. Each finger is either up or down, so one hand with five fingers can count from 0 to 31, and a hand with seven could reach 127.',
      'The mathematics is Gray code, a way of counting in binary where only one digit changes at each step. So only one finger moves at a time. More about it: en.wikipedia.org/wiki/Gray_code',
      'A few numbers would be rude to show somebody. Those are skipped, which is the one time two fingers move together.',
      'When a hand is checked, it stops counting, holds up every finger and gets a dot on each. Five gets a tick, and anything else gets a circle.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Hands: where each one is, its size, tilt, colours and sleeve, and whether it is a left or a right.',
      'Mistakes: which hands are wrong, and how.',
      'Counting: the number each hand starts from, and how fast it counts.',
      'Checks: which hand is checked next when nobody taps.',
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
  unit = Math.sqrt(w * h);
  colors = palette.colors;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.2, 0.5);

  Piece.chance('hands'); // last, because it carries on while the piece runs
  now = 0;
  hands = [];
  const count = settings.hands;
  const base = unit * 0.5 / Math.sqrt(count + 1);
  const wrong = shuffle(Array.from({ length: count }, (_, i) => i < Math.round((count * settings.wrong) / 10)));
  for (let i = 0; i < count; i += 1) {
    const depth = i / Math.max(1, count - 1); // from the back, which is higher up, to the front
    let best;
    for (let k = 0; k < 14; k += 1) {
      const x = w * random(0.04, 0.96);
      const y = h * (0.31 + depth * 0.55) + random(-0.05, 0.05) * h;
      const room = Math.min(1e9, ...hands.map((o) => (o.x - x) ** 2 + ((o.y - y) * 1.1) ** 2));
      if (!best || room > best.room) best = { x, y, room };
    }
    const fingers = wrong[i] ? random([3, 4, 6, 6, 7]) : 5;
    const twoThumbs = wrong[i] && fingers > 4 && random() < 0.35;
    const color = random([1, 2, 3, 3, 1, 4]);
    const hand = {
      x: best.x, y: best.y, size: base * random(0.8, 1.2) * (0.85 + depth * 0.35),
      tilt: random(-0.3, 0.3) + (best.x / w - 0.5) * 0.35, flip: random() < 0.5 ? -1 : 1,
      color, sleeve: random([1, 2, 3, 4].filter((c) => c !== color)), stripes: random() < 0.4, cuff: random(0.5, 1.1),
      fingers, twoThumbs, number: floor(random(2 ** fingers)),
      every: floor(random(50, 130)), wait: floor(random(130)),
      up: new Array(fingers).fill(1), sway: random(1), pace: 1 / random(260, 520),
      checked: -1e6, wobble: random(100),
    };
    while (!isPolite(hand, code(hand))) hand.number = (hand.number + 1) % 2 ** fingers;
    hand.goal = code(hand);
    hand.up = hand.goal.slice();
    hands.push(hand);
  }
  nextCheck = 90;
}

// ---- Counting ---------------------------------------------------------------------------------

// Which fingers are up for a number, in Gray code.
function code({ number, fingers }) {
  const gray = number ^ (number >> 1);
  return Array.from({ length: fingers }, (_, i) => (gray >> i) & 1);
}

// Besides the thumbs, one finger up on its own is fine only if it is the first or the last.
function isPolite({ twoThumbs }, ups) {
  const row = ups.slice(1, twoThumbs ? -1 : undefined);
  const up = row.flatMap((on, i) => (on ? [i] : []));
  return up.length !== 1 || up[0] === 0 || up[0] === row.length - 1;
}

function step() {
  now += 1;
  for (const hand of hands) {
    const since = now - hand.checked;
    const busy = since < hand.fingers * CHECK + 150;
    if (!busy) {
      hand.wait -= 1;
      if (hand.wait <= 0) {
        do hand.number = (hand.number + 1) % 2 ** hand.fingers;
        while (!isPolite(hand, code(hand)));
        hand.wait = hand.every;
      }
    }
    hand.goal = busy ? hand.up.map(() => 1) : code(hand);
    const rising = hand.up.some((up, i) => hand.goal[i] && up < 0.9);
    for (let i = 0; i < hand.fingers; i += 1) {
      if (!hand.goal[i] && rising) continue; // fingers go up before others come down
      const change = hand.goal[i] - hand.up[i];
      hand.up[i] += Math.max(-1 / MOVE, Math.min(1 / MOVE, change));
    }
  }
  if (now >= nextCheck) {
    const waiting = hands.filter((hand) => now - hand.checked > KEEP);
    if (waiting.length) check(random(waiting));
    nextCheck = now + floor(random(220, 420));
  }
}

function check(hand) {
  if (now - hand.checked > hand.fingers * CHECK + 60) hand.checked = now;
}

function tap(x, y) {
  for (let i = hands.length - 1; i >= 0; i -= 1) {
    const hand = hands[i];
    const [dx, dy] = [(x - hand.x) / hand.size, (y - hand.y) / hand.size];
    if (Math.abs(dx) < 0.75 && dy > -2.1 && dy < 0.3) {
      check(hand);
      return;
    }
  }
}

// ---- Drawing ----------------------------------------------------------------------------------

// Every finger as where it joins, which way it points, how long it is and how wide.
function shape({ fingers, twoThumbs }) {
  const thumb = { x: -0.4, y: -0.3, angle: -0.95, long: 0.8, wide: 0.29 };
  const between = fingers - (twoThumbs ? 2 : 1);
  const list = [thumb];
  for (let i = 0; i < between; i += 1) {
    const t = between === 1 ? 0.5 : i / (between - 1);
    const wide = Math.min(0.27, 0.99 / between);
    list.push({
      x: -0.5 + wide / 2 + t * (1 - wide), y: -0.98 + Math.abs(t - 0.45) * 0.12, angle: (t - 0.5) * 0.5,
      long: 0.98 - Math.abs(t - 0.42) ** 1.5 * 0.85, wide,
    });
  }
  if (twoThumbs) list.push({ ...thumb, x: 0.4, angle: 0.95 });
  return list;
}

function render({ width: w, height: h }) {
  background(colors[0]);
  const context = drawingContext;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const hand of hands) drawHand(context, hand, h);
  for (const hand of hands) drawMark(context, hand);
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}

const leanOf = (hand) => hand.tilt + (Math.abs(((now * hand.pace + hand.sway) % 1) - 0.5) - 0.25) * 0.14;

function enter(context, hand) {
  context.save();
  context.translate(hand.x, hand.y);
  context.rotate(leanOf(hand));
  context.scale(hand.size * hand.flip, hand.size);
}

function capsule(context, wide, from, to) {
  context.beginPath();
  context.roundRect(-wide / 2, -to, wide, to + from, wide / 2);
}

function drawHand(context, hand, h) {
  enter(context, hand);
  const line = hand.color === 4 ? colors[0] : colors[4];
  const skin = colors[hand.color];
  context.lineWidth = 0.045;

  // Arm and sleeve, down past the bottom of the window.
  const far = (h - hand.y) / hand.size + 2;
  context.fillStyle = skin;
  context.strokeStyle = line;
  context.beginPath();
  context.rect(-0.31, -0.2, 0.62, far);
  context.fill();
  context.stroke();
  context.fillStyle = colors[hand.sleeve];
  context.strokeStyle = hand.sleeve === 4 ? colors[0] : colors[4];
  context.beginPath();
  context.roundRect(-0.46, hand.cuff, 0.92, far, 0.08);
  context.fill();
  context.stroke();
  if (hand.stripes) {
    context.fillStyle = hand.sleeve === 3 ? colors[2] : colors[3];
    for (let y = hand.cuff + 0.22; y < far; y += 0.44) context.fillRect(-0.44, y, 0.88, 0.2);
  }

  const parts = shape(hand);
  context.fillStyle = skin;
  context.strokeStyle = line;
  parts.forEach(({ x, y, angle, long, wide }, i) => {
    const up = hand.up[i] ** 2 * (3 - 2 * hand.up[i]);
    const length = long * (0.24 + 0.76 * up);
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    capsule(context, wide * 0.94, 0.3, length);
    context.fill();
    context.stroke();
    // The creases where it bends.
    if (up > 0.5) {
      context.lineWidth = 0.025;
      context.globalAlpha = up * 2 - 1;
      for (const at of [0.42, 0.7]) {
        context.beginPath();
        context.moveTo(-wide * 0.22, -long * at);
        context.lineTo(wide * 0.22, -long * at);
        context.stroke();
      }
      context.globalAlpha = 1;
      context.lineWidth = 0.045;
    }
    context.restore();
  });

  // The palm covers where the fingers join.
  context.beginPath();
  context.moveTo(-0.31, 0.16);
  context.bezierCurveTo(-0.44, -0.05, -0.53, -0.3, -0.5, -0.9);
  context.quadraticCurveTo(0, -1.12, 0.5, -0.9);
  context.bezierCurveTo(0.53, -0.3, 0.44, -0.05, 0.31, 0.16);
  context.fill();
  context.stroke();
  context.fillRect(-0.285, 0, 0.57, 0.3);
  context.lineWidth = 0.032;
  for (const [a, b, c] of [
    [[-0.38, -0.62], [0, -0.58], [0.2, -0.38]],
    [[0.4, -0.72], [0.1, -0.56], [-0.12, -0.82]],
    [[-0.3, -0.58], [-0.02, -0.4], [-0.1, -0.02]],
  ]) {
    context.beginPath();
    context.moveTo(...a);
    context.quadraticCurveTo(...b, ...c);
    context.stroke();
  }
  context.restore();
}

// Dots while counting, then a tick or a circle.
function drawMark(context, hand) {
  const since = now - hand.checked - MOVE;
  if (since < 0 || since > KEEP) return;
  enter(context, hand);
  const counting = hand.fingers * CHECK;
  const fade = Math.min(1, (KEEP - since) / 60);
  const ink = hand.color === 1 ? colors[4] : colors[1];
  context.globalAlpha = fade;
  if (since < counting + 124) {
    context.globalAlpha = Math.min(1, (counting + 124 - since) / 20);
    shape(hand).forEach(({ x, y, angle, long, wide }, i) => {
      const t = Math.min(1, (since - i * CHECK) / 8);
      if (t <= 0) return;
      const tip = long - wide * 0.5;
      context.fillStyle = hand.color === 4 ? colors[3] : colors[4];
      context.beginPath();
      context.arc(x + Math.sin(angle) * tip, y - Math.cos(angle) * tip, wide * 0.27 * t, 0, 7);
      context.fill();
    });
    context.globalAlpha = fade;
  }
  const t = Math.min(1, Math.max(0, (since - counting) / 34));
  if (t > 0) {
    for (const [width, color] of [[0.19, colors[0]], [0.1, ink]]) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      if (hand.fingers === 5) {
        // A tick on the palm.
        const points = [[-0.26, -0.46], [-0.06, -0.24], [0.32, -0.74]];
        const first = Math.min(1, t / 0.35);
        context.moveTo(...points[0]);
        context.lineTo(points[0][0] + 0.2 * first, points[0][1] + 0.22 * first);
        if (t > 0.35) {
          const second = (t - 0.35) / 0.65;
          context.lineTo(points[1][0] + 0.38 * second, points[1][1] - 0.5 * second);
        }
      } else {
        // A circle that doesn't quite meet, drawn in one go.
        for (let k = 0; k <= 60 * t; k += 1) {
          const angle = -2 + (k / 60) * 6.9;
          const swell = 1 + Math.sin(angle * 2 + hand.wobble) * 0.03 + k * 0.0012;
          context.lineTo(Math.cos(angle) * 1.05 * swell, -0.92 + Math.sin(angle) * 1.26 * swell);
        }
      }
      context.stroke();
    }
  }
  context.restore();
  context.globalAlpha = 1;
}
