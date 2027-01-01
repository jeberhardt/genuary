// It Takes Years. Genuary 2027, day 1: "No AI could do this."
// A glaze is stretched over a pot and cracks as it ages. The piece under most tension breaks next,
// and a crack runs until it meets an older one.

const STRIDE = 0.007; // length of one step of a crack
const SPEED = 2; // steps a crack grows in a frame, at each end
const REDRAW = 5; // frames between two looks at how the cracks have aged
const REST = 700; // frames a finished glaze stays

let w;
let h;
let colors;
let paperGrain;
let unit;
let finish; // how small the pieces get
let crooked;
let glaze; // everything about the pot that is cracking now
let now;
let seenAt; // the frame the cracks were last looked at
let stale; // whether the picture has to be drawn again
let picture;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'It Takes Years',
    theme: 'No AI could do this.',
    meaning: 'An AI is made all at once, and it does not grow old. A glazed pot does. It cracks a little at a time, for years, and the oldest cracks are the darkest. Nobody can draw that in, or hurry it. It has to be lived through.',
    hint: 'Tap a piece to crack it.',
    palette: { name: 'Old Celadon', colors: ['#8CC3A7', '#E4E3C5', '#3F8376', '#E08A2C', '#2B2320'] },
    settings: [
      { name: 'pieces', label: 'Pieces', min: 1, max: 9, step: 1, value: 5 },
      { name: 'crooked', label: 'Crookedness', min: 0, max: 9, step: 1, value: 3 },
    ],
    rules: [
      'The glaze is stretched tight. The piece that is under most tension cracks next: a large piece, or one where the pull is strong.',
      'A crack starts in the middle of its piece and runs both ways. It takes the shortest way across that fits the pull in the glaze, and stops when it meets an older crack.',
      'Close to an older crack there is only tension along it, so the new one turns to meet it at a right angle.',
      'When a piece breaks in two, the larger part keeps its colour and the smaller part takes the next colour.',
      'Cracks begin thin and golden. They widen and darken as they age, so the thickest lines are the oldest.',
      'The mathematics is hierarchical subdivision: every crack divides a piece that older cracks have left.',
      'Potters in China made such cracks on purpose. Ge ware has thick dark ones and thin brown ones together, a pattern called “gold thread and iron wire”. One in the Metropolitan Museum of Art: www.metmuseum.org/art/collection/search/52683',
      'When no piece is under enough tension to break, the glaze rests, and then a new pot takes its place. The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Pull: which way it runs, around which points, and where it is strongest.',
      'Cracks: whether they keep to the pull, and every small turn they take.',
      'Grain: the specks in the glaze.',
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
  colors = Piece.lightAt(1, palette.colors);
  unit = Math.sqrt(w * h);
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.35, 0.15);
  picture = document.createElement('canvas');
  const sharp = pixelDensity();
  picture.width = w * sharp;
  picture.height = h * sharp;
  finish = 0.02 * 0.72 ** settings.pieces;
  crooked = settings.crooked * 0.012;
  now = 0;

  Piece.chance('pull'); // last, because every new pot is chosen while the piece runs
  newGlaze();
}

// Places are in units: the picture is about one unit wide and one high.
function newGlaze() {
  const [wide, high] = [w / unit, h / unit];
  const spot = () => [random(0.1, 0.9) * wide, random(0.1, 0.9) * high];
  glaze = {
    born: now,
    field: random(['straight', 'around', 'around', 'between', 'waves']),
    points: [spot(), spot()],
    turn: random(PI),
    bend: random(0.5, 1.6),
    beat: random(4, 9),
    keeps: random() < 0.6, // whether cracks keep to the pull, or only to the shape of their piece
    strong: spot(), // where the pull is strongest
    uneven: random([0, 0, 2, 5]),
    size: random([1, 1, 2, 4]),
    thick: 0,
    pieces: [],
    growing: [],
    cracks: [],
    done: 0,
  };
  glaze.thick = Math.min(0.0075, 0.1 * Math.sqrt(finish * glaze.size));
  const edge = [];
  const around = [[-0.01, -0.01], [wide + 0.01, -0.01], [wide + 0.01, high + 0.01], [-0.01, high + 0.01]];
  around.forEach(([x, y], i) => {
    const [nx, ny] = around[(i + 1) % 4];
    for (let t = 0; t < 1; t += 0.05) edge.push([lerp(x, nx, t), lerp(y, ny, t)]);
  });
  addPiece(edge, 0);
  stale = true;
  seenAt = now;
}

function addPiece(edge, ink) {
  const piece = { edge, ink, busy: false, ...measure(edge) };
  piece.tension = piece.area * (1 + glaze.uneven * Math.exp(-5 * Math.hypot(piece.x - glaze.strong[0], piece.y - glaze.strong[1])));
  glaze.pieces.push(piece);
}

// The size of a piece, its middle, and the direction in which it is longest.
function measure(edge) {
  let area = 0;
  let x = 0;
  let y = 0;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  const [ox, oy] = edge[0];
  edge.forEach(([ax, ay], i) => {
    const next = edge[(i + 1) % edge.length];
    const [px, py, qx, qy] = [ax - ox, ay - oy, next[0] - ox, next[1] - oy];
    const cross = px * qy - qx * py;
    area += cross / 2;
    x += ((px + qx) * cross) / 6;
    y += ((py + qy) * cross) / 6;
    xx += ((px * px + px * qx + qx * qx) * cross) / 12;
    yy += ((py * py + py * qy + qy * qy) * cross) / 12;
    xy += ((px * qy + 2 * px * py + 2 * qx * qy + qx * py) * cross) / 24;
  });
  x /= area;
  y /= area;
  const long = Math.atan2(2 * (xy / area - x * y), xx / area - x * x - (yy / area - y * y)) / 2;
  return { area: Math.abs(area), x: x + ox, y: y + oy, long };
}

// ---- Cracking ---------------------------------------------------------------------------------

// Which way the pull runs at a place.
function pullAt(x, y) {
  const { field, points, turn, bend, beat } = glaze;
  const [a, b] = points.map(([px, py]) => Math.atan2(y - py, x - px));
  if (field === 'around') return a;
  if (field === 'between') return (a + b) / 2;
  if (field === 'waves') return turn + bend * Math.sin((x * Math.cos(turn) + y * Math.sin(turn)) * beat);
  return turn;
}

function step() {
  now += 1;
  for (const crack of glaze.growing) {
    crack.grown += SPEED;
    if (crack.grown >= crack.length) breakPiece(crack);
  }
  glaze.growing = glaze.growing.filter(({ grown, length }) => grown < length);
  if (!glaze.done) {
    // The first cracks come slowly. Small pieces break faster, because there are more of them.
    const many = glaze.cracks.length;
    if ((now - glaze.born) % Math.max(2, Math.round(26 / (1 + many * 0.06))) === 0) crackNext();
  } else if (now - glaze.done > REST) {
    newGlaze();
  }
  if (now - seenAt >= REDRAW) {
    seenAt = now;
    stale = true;
  }
}

function crackNext() {
  let most = null;
  for (const piece of glaze.pieces) if (!piece.busy && (!most || piece.tension > most.tension)) most = piece;
  if (most && most.tension > finish * glaze.size * 0.5) startCrack(most, most.x, most.y);
  else if (!glaze.growing.length) glaze.done = now;
}

// Works out the whole crack at once. It is shown growing afterwards.
function startCrack(piece, x, y) {
  piece.busy = true;
  let [sx, sy] = [x, y];
  // The middle of a bent piece can lie outside it. Then the crack starts just inside the edge.
  for (let k = 0; k < 20 && !isInside(piece.edge, sx, sy); k += 1) {
    const [a, b] = [random(piece.edge), random(piece.edge)];
    [sx, sy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }
  const pull = pullAt(sx, sy);
  const over = piece.long + HALF_PI;
  const bothWays = (way, follow) => [run(piece, sx, sy, way, follow), run(piece, sx, sy, way + PI, follow)];
  const works = (halves) => halves.every((half) => half);
  const size = (halves) => halves[0].path.length + halves[1].path.length;
  const ways = glaze.keeps ? [bothWays(pull, true), bothWays(pull + HALF_PI, true)] : [bothWays(over, true)];
  let halves = ways.filter(works).sort((a, b) => size(a) - size(b))[0];
  // A crack that would wind round and round, or run on and on, goes straight across instead.
  if (!halves || size(halves) * STRIDE > 2.2 * Math.sqrt(piece.area) + 0.02) {
    const straight = bothWays(over, false);
    if (works(straight)) halves = straight;
  }
  if (!halves) {
    piece.tension = 0;
    return;
  }
  const crack = { piece, halves, grown: 0, born: now, length: Math.max(...halves.map(({ path }) => path.length)) };
  glaze.growing.push(crack);
  glaze.cracks.push(crack);
}

// One end of a crack, from its start to the edge of its piece.
function run({ edge }, x, y, start, follow) {
  const path = [[x, y]];
  let along = start;
  let stray = 0;
  let last = pullAt(x, y);
  for (let i = 0; i < 420; i += 1) {
    const [px, py] = path[path.length - 1];
    // The pull has no front or back, so only its change matters. A change of half a turn is none.
    const pull = pullAt(px, py);
    let change = (pull - last) % PI;
    if (change > HALF_PI) change -= PI;
    if (change < -HALF_PI) change += PI;
    last = pull;
    if (follow) along += change;
    if (Math.abs(along - start) > 2.4) return null;
    stray = stray * 0.9 + random(-1, 1) * crooked;
    let heading = along + stray * 2;
    const near = nearest(edge, px, py);
    const reach = 0.035;
    if (near.far < reach && i > 2) {
      let off = near.angle - heading;
      off = Math.atan2(Math.sin(off), Math.cos(off));
      if (Math.abs(off) < 1.3) heading += off * (1 - near.far / reach);
    }
    const next = [px + Math.cos(heading) * STRIDE, py + Math.sin(heading) * STRIDE];
    const hit = meets(edge, [px, py], next);
    if (hit) {
      path.push(hit.at);
      return { path, side: hit.side };
    }
    path.push(next);
  }
  return null;
}

// Cuts a piece in two along a crack.
function breakPiece({ piece, halves }) {
  const [one, two] = halves;
  const cut = [...one.path].reverse().concat(two.path.slice(1)); // from side one to side two
  const { edge } = piece;
  const n = edge.length;
  const walk = (from, to) => {
    const part = [];
    for (let i = (from + 1) % n, k = 0; k < n; i = (i + 1) % n, k += 1) {
      part.push(edge[i]);
      if (i === to) break;
    }
    return part;
  };
  let parts;
  if (one.side === two.side) {
    const [ax, ay] = edge[one.side];
    const nearer = Math.hypot(cut[0][0] - ax, cut[0][1] - ay) < Math.hypot(cut[cut.length - 1][0] - ax, cut[cut.length - 1][1] - ay);
    const forward = nearer ? cut : [...cut].reverse();
    parts = [[...forward], [...walk(one.side, one.side), ...forward]];
  } else {
    parts = [[...cut, ...walk(two.side, one.side)], [...[...cut].reverse(), ...walk(one.side, two.side)]];
  }
  glaze.pieces = glaze.pieces.filter((other) => other !== piece);
  const areas = parts.map((part) => measure(part).area);
  parts.forEach((part, i) => addPiece(part, areas[i] >= areas[1 - i] ? piece.ink : (piece.ink + 1) % 3));
  stale = true;
}

function tap(x, y) {
  const piece = glaze.pieces.find(({ edge, busy }) => !busy && isInside(edge, x / unit, y / unit));
  if (piece) startCrack(piece, x / unit, y / unit);
}

// ---- Shapes -----------------------------------------------------------------------------------

function isInside(edge, x, y) {
  let inside = false;
  for (let i = 0, j = edge.length - 1; i < edge.length; j = i, i += 1) {
    const [ax, ay] = edge[i];
    const [bx, by] = edge[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// How far away the edge is, and in which direction.
function nearest(edge, x, y) {
  let far = Infinity;
  let angle = 0;
  for (let i = 0; i < edge.length; i += 1) {
    const [ax, ay] = edge[i];
    const [bx, by] = edge[(i + 1) % edge.length];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const [ex, ey] = [ax + dx * t - x, ay + dy * t - y];
    const d = Math.hypot(ex, ey);
    if (d < far) {
      far = d;
      angle = Math.atan2(ey, ex);
    }
  }
  return { far, angle };
}

// Where a step crosses the edge, if it does.
function meets(edge, [px, py], [qx, qy]) {
  let first = null;
  for (let i = 0; i < edge.length; i += 1) {
    const [ax, ay] = edge[i];
    const [bx, by] = edge[(i + 1) % edge.length];
    const bottom = (qx - px) * (by - ay) - (qy - py) * (bx - ax);
    if (!bottom) continue;
    const t = ((ax - px) * (by - ay) - (ay - py) * (bx - ax)) / bottom;
    const s = ((ax - px) * (qy - py) - (ay - py) * (qx - px)) / bottom;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1 && (!first || t < first.t)) {
      first = { t, side: i, at: [px + (qx - px) * t, py + (qy - py) * t] };
    }
  }
  return first;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  if (stale) drawGlaze();
  drawingContext.drawImage(picture, 0, 0, w, h);
  drawingContext.lineCap = 'round';
  for (const crack of glaze.growing) drawCrack(drawingContext, crack);
  Grain.cover(paperGrain);
}

function drawGlaze() {
  stale = false;
  const context = picture.getContext('2d');
  context.setTransform(picture.width / w, 0, 0, picture.height / h, 0, 0);
  context.clearRect(0, 0, w, h);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const { edge, ink } of glaze.pieces) {
    context.beginPath();
    for (const [x, y] of edge) context.lineTo(x * unit, y * unit);
    context.closePath();
    context.fillStyle = colors[ink];
    context.strokeStyle = colors[ink];
    context.lineWidth = 0.7;
    context.fill();
    context.stroke();
  }
  // The youngest first, so that old cracks lie on top.
  for (let i = glaze.cracks.length - 1; i >= 0; i -= 1) {
    if (glaze.cracks[i].grown >= glaze.cracks[i].length) drawCrack(context, glaze.cracks[i]);
  }
}

function drawCrack(context, { halves, grown, born }) {
  const age = Math.max(0, seenAt - born);
  const old = Math.min(1, age / 1500);
  context.strokeStyle = colors[age > 500 ? 4 : 3];
  context.lineWidth = unit * (0.0032 + glaze.thick * old * old);
  for (const { path } of halves) {
    context.beginPath();
    for (let i = 0; i < Math.min(path.length, grown + 1); i += 1) context.lineTo(path[i][0] * unit, path[i][1] * unit);
    context.stroke();
  }
}
