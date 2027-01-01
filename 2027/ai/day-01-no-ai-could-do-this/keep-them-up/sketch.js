// Keep Them Up. Genuary 2027, day 1: "No AI could do this."
// A long exposure of somebody juggling. Every throw leaves a thread of light, and no two are the same.

const HOLD = 0.62; // how much of a beat a ball spends in the hand
const GHOSTS = 26; // flashes of each ball that are still visible
const FLASH = 3; // frames between flashes
const FALL = 110; // frames a dropped pattern takes to clear
const FADE = 150; // frames an old exposure takes to fade

let W;
let H;
let size; // the width of the juggler's reach
let beat; // frames in a beat
let pattern;
let balls;
let landing; // which ball lands on which beat
let now; // frames since this pattern began
let count; // beats since this pattern began
let lastBeat;
let dropped; // the frame of a slip, or -1
let hands;
let exposure; // threads of light from this pattern
let old; // and from the one before, fading
let oldAge;
let paperGrain;
let inkGrain;
let colors;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Keep Them Up',
    theme: 'No AI could do this.',
    meaning: 'An AI can write down every number in a juggling pattern. Keeping the balls up takes two hands that see, reach and correct themselves, throw after throw. Each thread of light here is one throw, and no two are quite the same.',
    hint: 'Tap to make the juggler slip. They start again with another pattern.',
    palette: { name: 'Long Exposure', colors: ['#10272B', '#F2B33D', '#EF6A4C', '#74CFC0', '#FBF3DF'] },
    settings: [
      { name: 'balls', label: 'Most balls at once', min: 3, max: 8, step: 1, value: 6 },
      { name: 'beat', label: 'Frames in a beat', min: 12, max: 30, step: 1, value: 17 },
      { name: 'shake', label: 'Unsteadiness', min: 0, max: 10, step: 1, value: 5 },
    ],
    rules: [
      'Two hands throw in turn, one throw on each beat. The picture is a long exposure: each ball leaves a thread of light and a few fading flashes.',
      'The pattern is written in siteswap, the number notation that jugglers use. Each number says how many beats later that ball is thrown again. Odd numbers cross to the other hand and even ones come back to the same hand. The columns of dots at the bottom are the numbers, and the bright one is being thrown now.',
      'The mathematics is that a pattern works only if no two balls land on the same beat. To check, add to each number its place in the list, then divide by the length of the list. All the remainders must be different. The average of the numbers is always the number of balls. More about it: cs.unc.edu/~helser/juggler-0.81/siteswap.html',
      'Higher numbers need more time in the air. Height grows with the square of that time, as it does for real balls.',
      'Hands aren’t machines, so each throw is slightly off and the next catch has to move to meet it. This is what an AI can describe and can’t do.',
      'After a while the juggler stops and begins another pattern. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Patterns: the number of balls, the numbers in each pattern, and how long it goes on.',
      'Throws: how far each one is from where it was meant to go.',
      'Grain: the specks in the background and in the light.',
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

function build({ width: w, height: h, settings, palette }) {
  [W, H] = [w, h];
  size = Math.min(w * 0.92, h * 0.85);
  beat = settings.beat;
  colors = palette.colors;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(colors[0], 0.25, 0.5);

  Piece.chance('juggling'); // last, because it carries on while the piece runs
  exposure = null;
  begin(settings);
  for (let i = 0; i < beat * 42; i += 1) step({ settings });
}

const inMod = (n, m) => ((n % m) + m) % m;

// Draws patterns by chance until one passes the test and is worth watching.
function makePattern(most) {
  for (;;) {
    const ballCount = floor(random(3, most + 1));
    const period = floor(random(3, 8));
    const landings = shuffle(Array.from({ length: period }, (_, i) => i));
    const throws = landings.map((to, i) => to - i + period * floor(random(0, 4)));
    const sum = throws.reduce((a, b) => a + b, 0);
    if (sum !== ballCount * period || Math.min(...throws) < 1 || Math.max(...throws) > ballCount + 4) continue;
    if (new Set(throws).size < 3 && random() < 0.85) continue;
    return throws;
  }
}

function begin({ balls: most }) {
  old = exposure;
  oldAge = 0;
  exposure = document.createElement('canvas');
  exposure.width = W * pixelDensity();
  exposure.height = H * pixelDensity();
  exposure.getContext('2d').scale(pixelDensity(), pixelDensity());
  pattern = makePattern(most);
  pattern.heights = [...new Set(pattern)].filter((n) => n !== 2).sort((a, b) => b - a);
  balls = [];
  landing = new Map();
  now = 0;
  count = 0;
  dropped = -1;
  lastBeat = floor(random(60, 100));
  hands = [0, 1].map((side) => ({ from: place(side, 1, 0), to: place(side, 1, 0), start: 0, end: 1 }));
  const highest = Math.max(...pattern.filter((n) => n !== 2), 3);
  pattern.lift = (H * 0.62) / (highest - HOLD) ** 2; // the highest throw just fits
}

// Where a hand throws from (inner) or catches (outer), give or take `off`.
function place(side, outer, off) {
  const reach = size * (outer ? 0.4 : 0.09) + off;
  return [W / 2 + (side ? reach : -reach), H * 0.78 + Math.abs(off) * 0.3];
}

// ---- Juggling ---------------------------------------------------------------------------------

function throwBall(shake) {
  const height = pattern[count % pattern.length];
  const side = count % 2;
  const wobble = () => random(-1, 1) * random(0, 1) * shake * size * (0.008 + height * 0.0012);
  let ball = landing.get(count);
  landing.delete(count);
  const from = place(side, 0, wobble());
  if (!ball) {
    ball = { at: from };
    balls.push(ball);
  }
  const air = (height - HOLD) * beat;
  const to = place((count + height) % 2, 1, wobble());
  Object.assign(ball, { from, to, start: now, air, rise: height === 2 ? size * 0.02
    : pattern.lift * (height - HOLD) ** 2 * (1 + random(-0.005, 0.005) * shake), height });
  landing.set(count + height, ball);
  // The hand goes to meet the ball it catches next.
  const next = landing.get(count + 2);
  hands[side] = { from, to: next ? next.to : place(side, 1, 0), start: now, end: now + (2 - HOLD) * beat };
  if (height !== 2) expose(ball);
}

const toneOf = (height) => (height === 2 ? 4 : [1, 2, 3][pattern.heights.indexOf(height) % 3]);

function along(ball, t) {
  return [ball.from[0] + (ball.to[0] - ball.from[0]) * t, ball.from[1] + (ball.to[1] - ball.from[1]) * t - 4 * ball.rise * t * (1 - t)];
}

// Adds the whole path of one throw to the exposure.
function expose(ball) {
  const pen = exposure.getContext('2d');
  const points = Array.from({ length: 41 }, (_, i) => along(ball, i / 40));
  for (const [width, alpha] of [[size * 0.012, 0.1], [size * 0.0028, 0.75]]) {
    pen.globalAlpha = alpha;
    pen.lineWidth = Math.max(1, width);
    pen.strokeStyle = colors[toneOf(ball.height)];
    pen.beginPath();
    points.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](...p));
    pen.stroke();
  }
}

// Where a ball was at a given frame of its present throw.
function ballAt(ball, frame) {
  const t = (frame - ball.start) / ball.air;
  if (t <= 1 || dropped >= 0) return along(ball, t); // nobody catches once the pattern is dropped
  // Carried from the catch to the next throw, dipping a little on the way.
  const u = Math.min(1, (t - 1) * ball.air / (HOLD * beat));
  const inner = place(ball.to[0] > W / 2 ? 1 : 0, 0, 0);
  return [ball.to[0] + (inner[0] - ball.to[0]) * u, ball.to[1] + (inner[1] - ball.to[1]) * u + size * 0.16 * u * (1 - u)];
}

function step({ settings }) {
  oldAge += 1;
  if (dropped < 0 && now % beat === 0 && count < lastBeat) {
    throwBall(settings.shake);
    count += 1;
  }
  now += 1;
  const done = dropped >= 0 ? now - dropped > FALL : count >= lastBeat && now > (lastBeat + 12) * beat;
  if (done) begin(settings);
}

function tap() {
  if (dropped < 0) dropped = now;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  const context = drawingContext;
  if (old && oldAge < FADE) {
    context.globalAlpha = 1 - oldAge / FADE;
    context.drawImage(old, 0, 0, W, H);
  }
  context.globalAlpha = 1;
  context.drawImage(exposure, 0, 0, W, H);

  const r = size * 0.032;
  for (const ball of balls) {
    context.fillStyle = colors[toneOf(ball.height)];
    const since = now - ball.start;
    for (let k = Math.min(GHOSTS, Math.floor(since / FLASH)); k >= 1; k -= 1) {
      const flash = now - (now % FLASH) - k * FLASH;
      if (flash < ball.start) continue;
      const [x, y] = ballAt(ball, flash);
      context.globalAlpha = 0.55 * (1 - k / (GHOSTS + 1)) ** 1.5;
      context.beginPath();
      context.arc(x, y, r * (1 - k / GHOSTS / 2), 0, 7);
      context.fill();
    }
    context.globalAlpha = 1;
    context.fillStyle = colors[4];
    const [x, y] = ballAt(ball, now);
    context.beginPath();
    context.arc(x, y, r, 0, 7);
    context.fill();
    context.fillStyle = colors[toneOf(ball.height)];
    context.beginPath();
    context.arc(x, y, r * 0.72, 0, 7);
    context.fill();
  }

  // Hands: cups that carry each ball in and go back out for the next.
  context.strokeStyle = colors[4];
  context.lineCap = 'round';
  context.lineWidth = size * 0.012;
  hands.forEach((hand, side) => {
    const t = Math.min(1, (now - hand.start) / (hand.end - hand.start));
    const s = t * t * (3 - 2 * t);
    let x = hand.from[0] + (hand.to[0] - hand.from[0]) * s;
    let y = hand.from[1] + (hand.to[1] - hand.from[1]) * s - size * 0.05 * s * (1 - s);
    const held = dropped < 0 && balls.find((b) => (b.to[0] > W / 2 ? 1 : 0) === side && now > b.start + b.air);
    if (held) [x, y] = ballAt(held, now);
    context.beginPath();
    context.arc(x, y, r * 1.5, 0.25, Math.PI - 0.25);
    context.stroke();
  });

  drawNotation(context);
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}

// Siteswap as columns of dots.
function drawNotation(context) {
  const dot = Math.min(size * 0.014, H * 0.009);
  const wide = dot * 4.2;
  const left = W / 2 - ((pattern.length - 1) * wide) / 2;
  pattern.forEach((height, i) => {
    const current = count > 0 && inMod(count - 1, pattern.length) === i && dropped < 0;
    context.fillStyle = current ? colors[4] : colors[toneOf(height)];
    context.globalAlpha = current ? 1 : 0.7;
    for (let k = 0; k < height; k += 1) {
      context.beginPath();
      context.arc(left + i * wide, H * 0.905 + dot - k * dot * 1.5, dot * (current ? 0.72 : 0.55), 0, 7);
      context.fill();
    }
  });
  context.globalAlpha = 1;
}
