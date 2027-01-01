// Right of Way. Genuary 2027, day 26: "Fast and slow things share one space."
// Fast lines part around slow discs, and every line that brushes past turns the disc a little.
//
// Movement uses only + - * / and Math.sqrt, which give the same answer in every browser. Math.sin and
// Math.cos can differ in the last digit, so they are used for drawing only, where that can't add up.

const TRAIL = 110; // how many past positions a fast line keeps
const WARM_UP = 240; // steps the fast lines take before frame 0, so the piece opens in full flow
const MAX_DROPPED = 10;

let unit; // pixels in one unit, so that a phone and a desktop get the same density
let W; // the space, in units
let H;
let fast;
let slow;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 26,
    title: 'Right of Way',
    theme: 'Fast and slow things share one space.',
    hint: 'Tap an empty place to drop a slow disc into the traffic. Tap a disc to spin it.',
    palette: { name: 'Rush Hour', colors: ['#D5D3EA', '#FF6B35', '#8E1F4F', '#2E8F6B', '#1B1633'] },
    settings: [
      { name: 'fast', label: 'Fast lines', min: 40, max: 260, step: 10, value: 190 },
      { name: 'slow', label: 'Slow discs', min: 2, max: 14, step: 1, value: 8 },
      { name: 'speed', label: 'Speed of the fast lines', min: 2, max: 14, step: 1, value: 7 },
    ],
    rules: [
      'Each fast line has its own lane. It crosses the space at a constant speed, then comes back in on the side where it started.',
      'Lanes are grouped into bands, and neighbouring bands run in opposite directions.',
      'A fast line bends around a slow disc the way water bends around a stone, then returns to its lane. If the flows around several discs ever hold a line in place, it starts its lane again.',
      'Each line that brushes past pushes the disc very slightly. Traffic in opposite directions on its two sides makes the disc turn.',
      'A disc is tethered to where it began, marked by a dotted circle. It gives way a little, and never overlaps another disc for long.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Bands: how wide each one is, and which way the first one runs.',
      'Lanes: small shifts from even spacing, where each line starts, its speed, length, thickness and colour.',
      'Discs: where they begin, their size, pattern, colours and starting angle.',
      'Dropped discs: the size, pattern and colours of each disc you add.',
      'Grain: the specks in the paper and in the ink, and the slight wobble of each disc’s edge.',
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
  unit = Math.sqrt(w * h) / 1000;
  W = w / unit;
  H = h / unit;

  Piece.chance('discs');
  slow = [];
  placeDiscs(settings.slow);

  Piece.chance('bands');
  const bands = [];
  let direction = random() < 0.5 ? -1 : 1;
  for (let y = 0; y < H;) {
    const size = random(90, 260);
    bands.push({ bottom: y + size, direction });
    y += size;
    direction = -direction;
  }

  Piece.chance('lanes');
  fast = [];
  for (let i = 0; i < settings.fast; i += 1) {
    const lane = ((i + 0.5 + random(-0.3, 0.3)) / settings.fast) * H;
    const shade = random();
    fast.push({
      lane,
      direction: bands.find((band) => lane <= band.bottom).direction,
      x: random(W),
      y: lane,
      speed: settings.speed * random(0.65, 1.35),
      reach: Math.floor(random(0.25, 1) * TRAIL),
      weight: random() < 0.15 ? random(4, 6.5) : random(1.4, 3),
      color: shade < 0.64 ? 4 : shade < 0.76 ? 1 : shade < 0.88 ? 2 : 3,
      xs: new Float64Array(TRAIL),
      ys: new Float64Array(TRAIL),
      age: 0,
      lastX: -1e6,
      head: 0,
      count: 0,
    });
  }
  for (let i = 0; i < WARM_UP; i += 1) for (const line of fast) moveFast(line);
  for (const disc of slow) disc.push = disc.pushX = disc.pushY = 0;

  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.2, 0.75);
}

function placeDiscs(count) {
  const short = Math.min(W, H);
  const order = shuffle([0, 1, 2, 3, 4]); // so that no pattern crowds out the others
  for (let i = 0; i < count; i += 1) {
    // One large disc, a few middling ones, and the rest small.
    let r = short * (i === 0 ? random(0.22, 0.27) : i < 4 ? random(0.1, 0.16) : random(0.035, 0.08));
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const x = random(W * 0.08, W * 0.92);
      const y = random(H * 0.08, H * 0.92);
      if (slow.every((d) => Math.sqrt((d.x - x) ** 2 + (d.y - y) ** 2) > d.r + r + 45)) {
        slow.push(makeDisc(x, y, r, order[i % 5]));
        break;
      }
      if (attempt % 40 === 39) r *= 0.9;
    }
  }
}

function makeDisc(x, y, r, pattern) {
  const main = random([1, 2, 3]);
  const second = random([1, 2, 3].filter((c) => c !== main).concat(4));
  return {
    x, y, homeX: x, homeY: y, r, fullR: r,
    vx: 0, vy: 0, spin: 0,
    push: 0, pushX: 0, pushY: 0, // what passing lines did during this frame
    angle: random(6.283),
    pattern,
    main, second,
    wobble: [random(6.283), random(6.283), random(0.003, 0.008), random(0.002, 0.005)],
  };
}

// ---- Moving -----------------------------------------------------------------------------------

function step() {
  for (const line of fast) moveFast(line);
  for (const disc of slow) moveSlow(disc);
  keepApart();
  slow = slow.filter((disc) => !(disc.leaving && disc.r < 1));
}

function moveFast(line) {
  // Two half steps follow the small discs more closely.
  for (let half = 0; half < 2; half += 1) {
    // The flow past a cylinder, added up over every disc, as if the line were carried by water.
    let fx = 1;
    let fy = 0;
    for (const { x, y, r } of slow) {
      const dx = line.x - x;
      const dy = line.y - y;
      const dd = Math.max(dx * dx + dy * dy, r * r, 1);
      const pull = (r * r) / (dd * dd);
      fx -= pull * (dx * dx - dy * dy);
      fy -= pull * 2 * dx * dy;
    }
    fx *= line.direction;
    fy *= line.direction;
    let blocked = 0;

    // Close to a disc, ease off whatever still heads straight at it, so lines curve and don't kink.
    for (const { x, y, r } of slow) {
      const dx = line.x - x;
      const dy = line.y - y;
      const reach = r * 1.5 + 12;
      const dd = dx * dx + dy * dy;
      const inward = dx * fx + dy * fy;
      if (dd > reach * reach || inward >= 0 || dd === 0) continue;
      const ease = Math.min(1, (reach - Math.sqrt(dd)) / (reach - r - 4));
      const headOn = (inward * inward) / (dd * (fx * fx + fy * fy)); // 1 when dead ahead, 0 when passing
      fx -= (dx * inward * ease) / dd;
      fy -= (dy * inward * ease) / dd;
      // Dead ahead there is no way round to follow, so turn towards the nearer side.
      fy += (dy < 0 ? -0.5 : 0.5) * ease * headOn * headOn;
      blocked = Math.max(blocked, ease * headOn);
    }
    fy += (line.lane - line.y) * 0.0016 * (1 - blocked);
    const size = Math.sqrt(fx * fx + fy * fy) || 1;
    const stride = line.speed / 2 / size;
    line.x += fx * stride;
    line.y += fy * stride;

    for (const disc of slow) {
      const dx = line.x - disc.x;
      const dy = line.y - disc.y;
      const near = disc.r + 16;
      const dd = dx * dx + dy * dy;
      if (dd > near * near) continue;
      const d = Math.sqrt(dd) || 1;
      disc.push += (dx * fy - dy * fx) / size / d;
      disc.pushX += fx / size;
      disc.pushY += fy / size;
      const edge = disc.r + 3 + line.weight / 2;
      if (d < edge) {
        line.x = disc.x + (dx / d) * edge;
        line.y = disc.y + (dy / d) * edge;
      }
    }
  }

  line.head = (line.head + 1) % TRAIL;
  line.xs[line.head] = line.x;
  line.ys[line.head] = line.y;
  line.count = Math.min(line.count + 1, line.reach);

  // Very rarely, the flows around several discs cancel out and hold a line in place. Send it round again.
  line.age += 1;
  let held = false;
  if (line.age % 90 === 0) {
    held = Math.abs(line.x - line.lastX) < line.speed * 4;
    line.lastX = line.x;
  }

  // Come back in once the whole line has left the space.
  const room = line.speed * line.reach + 20;
  if (held || (line.direction > 0 ? line.x > W + room : line.x < -room)) {
    line.x = line.direction > 0 ? -20 : W + 20;
    line.y = line.lane;
    line.lastX = line.x;
    line.count = 0;
  }
}

function moveSlow(disc) {
  disc.spin = disc.spin * 0.98 + (disc.push * 0.0016) / Math.max(disc.r, 30);
  disc.angle += disc.spin;
  const give = 0.12 / Math.max(disc.r, 30);
  disc.vx = disc.vx * 0.97 + disc.pushX * give + (disc.homeX - disc.x) * 0.00006;
  disc.vy = disc.vy * 0.97 + disc.pushY * give + (disc.homeY - disc.y) * 0.00006;
  disc.x += disc.vx;
  disc.y += disc.vy;
  disc.r += ((disc.leaving ? 0 : disc.fullR) - disc.r) * 0.05;
  disc.push = disc.pushX = disc.pushY = 0;
}

function keepApart() {
  for (let i = 0; i < slow.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const a = slow[i];
      const b = slow[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const overlap = a.r + b.r + 14 - d;
      if (overlap <= 0) continue;
      const share = (b.r * b.r) / (a.r * a.r + b.r * b.r); // the smaller disc gives way more
      const shift = (overlap * 0.1) / d;
      a.x += dx * shift * share;
      a.y += dy * shift * share;
      b.x -= dx * shift * (1 - share);
      b.y -= dy * shift * (1 - share);
    }
  }
}

function tap(px, py, number) {
  const x = px / unit;
  const y = py / unit;
  const touched = slow.find((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < Math.max(d.r, 24) ** 2);
  if (touched) {
    touched.spin += touched.spin < 0 ? -0.14 : 0.14;
    return;
  }
  Piece.chance(`dropped disc ${number}`);
  const disc = makeDisc(x, y, random(0.04, 0.09) * Math.min(W, H), Math.floor(random(5)));
  disc.r = 1;
  disc.dropped = true;
  slow.push(disc);
  const dropped = slow.filter((d) => d.dropped && !d.leaving);
  if (dropped.length > MAX_DROPPED) dropped[0].leaving = true;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render({ palette }) {
  const { colors } = palette;
  const ctx = drawingContext;
  background(colors[0]);
  Grain.cover(paperGrain);
  ctx.save();
  ctx.scale(unit, unit);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const grain = ctx.createPattern(inkGrain, 'repeat');
  grain.setTransform(new DOMMatrix().scale(1 / (unit * pixelDensity())));
  for (const disc of slow) drawHome(ctx, disc, colors);
  for (const line of fast) drawFast(ctx, line, colors);
  for (const disc of slow) drawDisc(ctx, disc, colors, grain);
  ctx.restore();
}

function drawHome(ctx, disc, colors) {
  ctx.strokeStyle = colors[4];
  ctx.lineWidth = 1.6;
  ctx.setLineDash([0.1, 7]);
  ctx.beginPath();
  ctx.arc(disc.homeX, disc.homeY, disc.r, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawFast(ctx, line, colors) {
  // Drawn in overlapping pieces that thin out towards the tail.
  const { xs, ys, head, count, weight } = line;
  const pieces = 6;
  ctx.strokeStyle = colors[line.color];
  const at = (k) => (head - k + TRAIL) % TRAIL;
  for (let p = 0; p < pieces; p += 1) {
    const from = Math.floor((p * (count - 1)) / pieces);
    const to = Math.floor(((p + 1) * (count - 1)) / pieces);
    if (to <= from) continue;
    ctx.lineWidth = weight * (1 - (p / pieces) * 0.85);
    ctx.beginPath();
    ctx.moveTo(xs[at(from)], ys[at(from)]);
    for (let k = from + 1; k <= to; k += 1) ctx.lineTo(xs[at(k)], ys[at(k)]);
    ctx.stroke();
  }
}

function discEdge(ctx, disc, r) {
  const [a, b, c, d] = disc.wobble;
  ctx.beginPath();
  for (let i = 0; i < 72; i += 1) {
    const t = (i / 72) * TWO_PI;
    const edge = r * (1 + c * Math.sin(2 * t + a) + d * Math.sin(5 * t + b));
    ctx.lineTo(edge * Math.cos(t), edge * Math.sin(t));
  }
  ctx.closePath();
}

function drawDisc(ctx, disc, colors, grain) {
  const { r } = disc;
  ctx.save();
  ctx.translate(disc.x, disc.y);
  ctx.rotate(disc.angle);
  discEdge(ctx, disc, r);
  ctx.clip();
  ctx.fillStyle = colors[disc.main];
  ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
  ctx.fillStyle = ctx.strokeStyle = colors[disc.second];
  PATTERNS[disc.pattern](ctx, r);
  ctx.fillStyle = grain;
  ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
  ctx.restore();
}

// Every pattern is lopsided, so that a slow turn can be seen.
const PATTERNS = [
  function half(ctx, r) {
    ctx.fillRect(-r * 1.1, 0, r * 2.2, r * 1.1);
  },
  function bars(ctx, r) {
    for (let i = 0; i < 5; i += 1) ctx.fillRect(-r * 1.1, r * (i * 0.2 + 0.02), r * 2.2, r * 0.1);
  },
  function quarter(ctx, r) {
    ctx.fillRect(0, 0, r * 1.1, r * 1.1);
  },
  function arcs(ctx, r) {
    ctx.lineWidth = r * 0.1;
    ctx.lineCap = 'butt';
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (i * 0.2 + 0.02), 0, PI);
      ctx.stroke();
    }
  },
  function moon(ctx, r) {
    ctx.beginPath();
    ctx.arc(r * 0.36, 0, r * 0.48, 0, TWO_PI);
    ctx.fill();
  },
];
