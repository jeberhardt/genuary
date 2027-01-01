// Made by Hand. Genuary 2027, day 1: "No AI could do this."
// A piece of hyperbolic crochet, worked in one long spiral. It has more edge than can lie flat, so it ruffles.
//
// The yarn is pulled into place with + - * / and Math.sqrt only, which give the same answer in every
// browser. That matters here, because a tiny difference early on would change every later fold.

const RING = 6; // stitches in the first ring
const GROW = 3; // frames for each stitch
const LENGTH = 9000;
const PASSES = 3; // times the yarn is tightened in each frame
const CELLS = 8192; // slots in the table that finds stitches near each other
const TURN = [0.9999955, 0.003]; // cosine and sine of the turn in each frame
const TILT = [0.83, 0.5578]; // cosine and sine of the angle it is seen from
const SHADES = 7;

let unit;
let limit;
let count;
let x, y, z; // where each stitch is
let px, py, pz; // and where it was one frame ago
let under; // the stitch each one is worked into
let rounds;
let yarn; // the colour of each stitch
let plan; // the colour of each round
let sinceExtra;
let spin;
let reach; // from the middle to the farthest stitch, smoothed
let table, chain;
let shades;
let ballAt;
let paperGrain;
let yarnGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Made by Hand',
    theme: 'No AI could do this.',
    meaning: 'Nearly all real crochet is still worked by hand, one stitch at a time, because machines struggle with it. An AI can work out how the ruffles fold, as this does, but it can’t pick up a hook and make you one.',
    hint: 'Tap the crochet to push it. It springs back into different folds.',
    palette: { name: 'Yarn Basket', colors: ['#33224A', '#FF6B57', '#3CB8B2', '#F7B92E', '#FFF1DC'] },
    settings: [
      { name: 'every', label: 'Stitches before each extra one', min: 2, max: 7, step: 1, value: 3 },
      { name: 'stitches', label: 'Stitches in all', min: 400, max: 1600, step: 100, value: 1300 },
    ],
    rules: [
      'Knitting machines are centuries old, but nearly all true crochet is still worked by hand, because each stitch is made in the air with one hook. Researchers have built a prototype that can crochet simple fabric. This is only a picture of some. More about it: fibre2fashion.com/industry-article/10040 and hsbi.de/publikationsserver/record/4792',
      'The piece starts from a ring of six stitches and is worked in one long spiral. Each new stitch goes into the next stitch of the round below.',
      'After every few stitches, two go into the same place. So each round is longer than the last by the same proportion, and there is soon too much edge to lie flat.',
      'The mathematics is the hyperbolic plane, a surface that spreads out faster than paper does. In 1997 the mathematician Daina Taimina found that crochet could make lasting models of it that people can hold. More about them: pi.math.cornell.edu/~dtaimina/hypplanes.htm',
      'Nobody draws the folds. Every stitch tries to stay one stitch from its neighbours, the fabric resists sharp bends, and stitches can’t pass through each other. The ruffles are what is left.',
      'The yarn comes from the ball in the corner, which shrinks as it is used. The piece runs for 9,000 frames, about two and a half minutes, and then holds still.',
    ],
    chances: [
      'Hand: each new stitch lands slightly off, which decides which way the ruffles fold.',
      'Yarn: the order of the colours, how many rounds each one lasts, and the corner where the ball sits.',
      'Grain: the specks in the background and in the yarn.',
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
  unit = Math.min(w, h);
  limit = settings.stitches;

  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  yarnGrain = Grain.tile(palette.colors[0], 0.25, 0.45);
  shades = makeShades(palette.colors);

  Piece.chance('yarn');
  ballAt = [random() < 0.5 ? 0.1 : 0.9, random(0.08, 0.16)];
  plan = [];
  let color = random([1, 2, 3, 4]);
  while (plan.length < 60) {
    const lasts = random([1, 1, 2, 2, 3, 4]);
    for (let i = 0; i < lasts; i += 1) plan.push(color);
    color = random([1, 2, 3, 4].filter((c) => c !== color));
  }

  [x, y, z, px, py, pz] = Array.from({ length: 6 }, () => new Float64Array(limit));
  under = new Int32Array(limit);
  rounds = new Int32Array(limit);
  yarn = new Uint8Array(limit);
  table = new Int32Array(CELLS);
  chain = new Int32Array(limit);
  spin = [1, 0];
  reach = 3;
  sinceExtra = 0;

  Piece.chance('hand'); // last, because it carries on while the piece runs
  count = 0;
  const ring = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]];
  for (const [a, b] of ring) {
    place(a, random(-0.05, 0.05), b);
    under[count - 1] = -1;
    yarn[count - 1] = plan[0];
  }
  // A few rounds are already done when the piece opens.
  for (let i = 0; i < 60 * GROW; i += 1) step({ frame: i });
}

function place(a, b, c) {
  x[count] = px[count] = a;
  y[count] = py[count] = b;
  z[count] = pz[count] = c;
  count += 1;
}

// ---- Crochet ----------------------------------------------------------------------------------

function addStitch(every) {
  const last = count - 1;
  let into = last < RING ? last - RING + 1 : under[last];
  if (last >= RING) {
    sinceExtra += 1;
    if (sinceExtra > every) sinceExtra = 0; // a second stitch in the same place
    else into += 1;
  }
  // It lands beyond the stitch it goes into, away from the round below that.
  const below = under[into];
  let dx = x[into] - (below < 0 ? 0 : x[below]);
  let dy = y[into] - (below < 0 ? 0 : y[below]);
  let dz = z[into] - (below < 0 ? 0 : z[below]);
  const size = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const along = 0.45;
  dx = (dx / size) * 0.8 + (x[last] - x[into]) * along;
  dy = (dy / size) * 0.8 + (y[last] - y[into]) * along;
  dz = (dz / size) * 0.8 + (z[last] - z[into]) * along;
  place(x[into] + dx + random(-0.1, 0.1), y[into] + dy + random(-0.14, 0.14), z[into] + dz + random(-0.1, 0.1));
  under[count - 1] = into;
  rounds[count - 1] = rounds[into] + 1;
  yarn[count - 1] = plan[rounds[count - 1]];
}

// Moves two stitches towards being `rest` apart. With `push`, it only ever moves them away.
function link(a, b, rest, strength, push) {
  const dx = x[b] - x[a];
  const dy = y[b] - y[a];
  const dz = z[b] - z[a];
  const dd = dx * dx + dy * dy + dz * dz;
  if (push && dd >= rest * rest) return;
  const d = Math.sqrt(dd) || 1e-6;
  const move = ((d - rest) / d) * strength * 0.5;
  x[a] += dx * move;
  y[a] += dy * move;
  z[a] += dz * move;
  x[b] -= dx * move;
  y[b] -= dy * move;
  z[b] -= dz * move;
}

function tighten() {
  for (let i = 0; i < count; i += 1) {
    const u = under[i];
    if (i > 0) link(i - 1, i, 1, 0.8);
    if (i > 1) link(i - 2, i, 1.75, 0.25, true);
    if (u < 0) continue;
    link(u, i, 1, 0.8);
    if (u > 0) link(u - 1, i, 1.25, 0.2, true);
    if (under[u] >= 0) link(under[u], i, 1.9, 0.3, true);
  }
  link(0, RING - 1, 1, 0.8);
}

const slot = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (CELLS - 1);

// Keeps stitches that aren't neighbours from passing through each other.
function keepApart() {
  const size = 1.15;
  table.fill(-1);
  for (let i = 0; i < count; i += 1) {
    const a = Math.floor(x[i] / size);
    const b = Math.floor(y[i] / size);
    const c = Math.floor(z[i] / size);
    for (let da = -1; da < 2; da += 1) {
      for (let db = -1; db < 2; db += 1) {
        for (let dc = -1; dc < 2; dc += 1) {
          for (let j = table[slot(a + da, b + db, c + dc)]; j >= 0; j = chain[j]) {
            if (i - j > 2 && under[i] !== j && under[i] !== j + 1 && under[i] !== j - 1) link(j, i, size, 0.5, true);
          }
        }
      }
    }
    const home = slot(a, b, c);
    chain[i] = table[home];
    table[home] = i;
  }
}

function step({ frame }) {
  if (frame % GROW === 0 && count < limit) addStitch(Piece.values().settings.every);
  for (let i = 0; i < count; i += 1) {
    const vx = (x[i] - px[i]) * 0.86;
    const vy = (y[i] - py[i]) * 0.86;
    const vz = (z[i] - pz[i]) * 0.86;
    px[i] = x[i];
    py[i] = y[i];
    pz[i] = z[i];
    x[i] += vx;
    y[i] += vy;
    z[i] += vz;
  }
  for (let pass = 0; pass < PASSES; pass += 1) tighten();
  keepApart();

  // Stay in the middle of the picture.
  let [mx, my, mz, far] = [0, 0, 0, 0];
  for (let i = 0; i < count; i += 1) {
    mx += x[i] / count;
    my += y[i] / count;
    mz += z[i] / count;
  }
  for (let i = 0; i < count; i += 1) {
    x[i] -= mx; px[i] -= mx;
    y[i] -= my; py[i] -= my;
    z[i] -= mz; pz[i] -= mz;
    far = Math.max(far, x[i] * x[i] + y[i] * y[i] + z[i] * z[i]);
  }
  reach += (Math.sqrt(far) - reach) * 0.03;

  const [c, s] = spin;
  const turned = [c * TURN[0] - s * TURN[1], s * TURN[0] + c * TURN[1]];
  const size = Math.sqrt(turned[0] * turned[0] + turned[1] * turned[1]);
  spin = [turned[0] / size, turned[1] / size];
}

const zoomNow = () => (unit * 0.55) / (reach + 0.8);

function tap(tx, ty) {
  const { width: w, height: h } = Piece.values();
  const zoom = zoomNow();
  const [c, s] = spin;
  const ax = (tx - w / 2) / zoom;
  const ay = (ty - h / 2) / zoom;
  const wide = reach * 0.4;
  for (let i = 0; i < count; i += 1) {
    const side = c * x[i] + s * z[i];
    const deep = c * z[i] - s * x[i];
    const dx = side - ax;
    const dy = TILT[0] * y[i] - TILT[1] * deep - ay;
    const near = 1 - (dx * dx + dy * dy) / (wide * wide);
    if (near <= 0) continue;
    // Away from the viewer, and a little outwards from the finger.
    const force = near * 0.11 * reach;
    const back = -force * TILT[0];
    px[i] -= back * -s + (dx / wide) * force * 0.5 * c;
    py[i] -= -force * TILT[1];
    pz[i] -= back * c + (dx / wide) * force * 0.5 * s;
  }
}

// ---- Drawing ----------------------------------------------------------------------------------

// Each yarn from shadow to light, mixed from the palette's own darkest and lightest colours.
function makeShades(colors) {
  const rgb = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const [dark, pale] = light(rgb[0]) < light(rgb[4]) ? [rgb[0], rgb[4]] : [rgb[4], rgb[0]];
  return rgb.map((c) => Array.from({ length: SHADES }, (_, i) => {
    const t = i / (SHADES - 1);
    const [to, share] = t < 0.7 ? [dark, 0.72 * (1 - t / 0.7)] : [pale, (t - 0.7) * 0.9];
    return `rgb(${c.map((v, k) => Math.round(v + (to[k] - v) * share)).join()})`;
  }));
}

function render({ width: w, height: h, palette }) {
  const { colors } = palette;
  background(colors[0]);
  const context = drawingContext;
  const zoom = zoomNow();
  const [c, s] = spin;
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const sz = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const deep = c * z[i] - s * x[i];
    sx[i] = w / 2 + (c * x[i] + s * z[i]) * zoom;
    sy[i] = h / 2 + (TILT[0] * y[i] - TILT[1] * deep) * zoom;
    sz[i] = TILT[1] * y[i] + TILT[0] * deep;
  }
  const working = count < limit;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  if (working) drawBall(context, w, h, colors);

  const faces = [];
  for (let i = RING; i < count; i += 1) {
    const u = under[i];
    const before = i === RING ? u : under[i - 1];
    faces.push([i, i === RING ? i : i - 1, u, before, sz[i] + sz[i - 1] + sz[u] + sz[before]]);
  }
  faces.sort((a, b) => a[4] - b[4]);

  for (const [a, b, u, v, depth] of faces) {
    // How much the fabric faces the light, whichever side is showing.
    const e1 = [sx[a] - sx[v], sy[a] - sy[v], (sz[a] - sz[v]) * zoom];
    const e2 = [sx[b] - sx[u], sy[b] - sy[u], (sz[b] - sz[u]) * zoom];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const size = Math.hypot(...n) || 1;
    const facing = Math.abs(n[0] * -0.35 + n[1] * -0.5 + n[2] * 0.79) / size;
    const lit = 0.18 + facing * 0.5 + (depth / 4 / reach) * 0.42;
    const tone = Math.max(1, Math.min(SHADES - 1, Math.round(lit * (SHADES - 1))));
    const own = shades[yarn[a]];

    context.fillStyle = context.strokeStyle = own[Math.max(0, tone - 3)];
    context.lineWidth = zoom * 0.3;
    context.beginPath();
    context.moveTo(sx[a], sy[a]);
    context.lineTo(sx[b], sy[b]);
    context.lineTo(sx[v], sy[v]);
    context.lineTo(sx[u], sy[u]);
    context.closePath();
    context.fill();
    context.stroke();

    // The stitch itself: two legs of yarn that meet in the stitch below.
    const fx = (sx[u] + sx[v]) / 2;
    const fy = (sy[u] + sy[v]) / 2;
    context.strokeStyle = own[tone];
    context.lineWidth = zoom * 0.36;
    context.beginPath();
    context.moveTo(sx[a] + (sx[b] - sx[a]) * 0.12, sy[a] + (sy[b] - sy[a]) * 0.12);
    context.lineTo(fx, fy);
    context.lineTo(sx[b] + (sx[a] - sx[b]) * 0.12, sy[b] + (sy[a] - sy[b]) * 0.12);
    context.stroke();
  }
  if (working) drawHook(context, sx[count - 1], sy[count - 1], zoom, w, h, colors);

  Grain.cover(yarnGrain);
  Grain.cover(paperGrain);
}

const ballRadius = () => unit * 0.085 * Math.cbrt(Math.max(0.03, 1 - count / limit));

function drawBall(context, w, h, colors) {
  const r = ballRadius();
  const color = yarn[count - 1];
  const bx = w * ballAt[0];
  const by = h * ballAt[1];
  context.fillStyle = shades[color][4];
  context.beginPath();
  context.arc(bx, by, r, 0, 7);
  context.fill();
  context.save();
  context.clip();
  context.strokeStyle = shades[color][2];
  context.lineWidth = Math.max(1, unit * 0.003);
  context.translate(bx, by);
  context.rotate(count * 0.02); // it turns as the yarn is pulled
  for (let k = 0; k < 3; k += 1) {
    context.rotate(2.1);
    for (let j = -3; j <= 3; j += 1) {
      context.beginPath();
      context.ellipse(0, r * 1.1, r * 1.3, r * (1.1 + j * 0.16), 0, Math.PI, 2 * Math.PI);
      context.stroke();
    }
  }
  context.restore();
}

function drawHook(context, hx, hy, zoom, w, h, colors) {
  const color = yarn[count - 1];
  const bx = w * ballAt[0];
  const by = h * ballAt[1];
  context.strokeStyle = shades[color][4];
  context.lineWidth = Math.max(1.5, Math.min(zoom * 0.3, unit * 0.007));
  context.beginPath();
  context.moveTo(bx, by + ballRadius());
  context.bezierCurveTo(bx, by + h * 0.25, hx, hy - h * 0.25, hx, hy);
  context.stroke();

  // The hook follows the newest stitch, held from the side away from the ball.
  const side = ballAt[0] < 0.5 ? 1 : -1;
  const long = unit * 0.3;
  const thick = unit * 0.013;
  context.save();
  context.translate(hx, hy);
  context.rotate(side * 0.75);
  for (const [color2, extra] of [[colors[0], unit * 0.008], [colors[4], 0]]) {
    context.strokeStyle = color2;
    context.lineWidth = thick + extra;
    context.beginPath();
    context.moveTo(0, -long);
    context.lineTo(0, 0);
    context.lineTo(side * -thick * 0.9, -thick * 1.1);
    context.stroke();
  }
  context.restore();
}
