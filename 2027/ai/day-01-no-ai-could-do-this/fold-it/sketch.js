// Fold It. Genuary 2027, day 1: "No AI could do this."
// A square sheet of paper, printed on one side. One corner at a time is brought to another point, and
// the paper decides the rest.

const FOLD = 56; // frames for one fold
const PAUSE = 26; // frames between two folds
const KEEP = 150; // frames a finished figure stays
const PRINTS = ['stripes', 'halves', 'dots', 'steps', 'rings'];

let w;
let h;
let colors;
let paperGrain;
let sheets;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Fold It',
    theme: 'No AI could do this.',
    meaning: 'Take a sheet of paper. Bring one corner over to another, and press. A child can do it, and no AI can, because it has no fingers and there is no paper where it lives. It can describe every fold perfectly and never once crease a page.',
    hint: 'Tap a sheet to fold it once more.',
    palette: { name: 'Folding Paper', colors: ['#4B3F9E', '#F7B801', '#F35B3C', '#FBF3E4', '#1B1540'] },
    settings: [
      { name: 'sheets', label: 'Sheets', min: 1, max: 9, step: 1, value: 5 },
      { name: 'folds', label: 'Folds', min: 1, max: 7, step: 1, value: 3 },
    ],
    rules: [
      'Every fold brings one corner of the figure to another corner, to the middle of a side, or to the middle of the figure.',
      'That leaves only one place for the crease: halfway between the two points, straight across. Only creases that run along, across or diagonally over the paper are made.',
      'Everything on the corner’s side of the crease turns over, all layers at once. The back of the paper is plain, and the front has a print.',
      'After a few folds the sheet is opened again, in the opposite order. The dark lines are the creases that stay behind.',
      'The mathematics is reflection. Every fold is a mirror, and the crease is where the mirror stands. Paper folding can solve problems that a ruler and compass can’t: en.wikipedia.org/wiki/Mathematics_of_paper_folding',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Sheets: how many there are, their prints and colours, and how they lie on the table.',
      'Folds: which corner goes where, and how many times.',
      'Grain: the specks.',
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
  colors = palette.colors;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);

  Piece.chance('sheets');
  const wanted = Math.max(1, Math.round(random([1, 1, 2, 2, 3]) * 1.15 ** (settings.sheets - 5)));
  const cols = Math.max(1, Math.round((wanted * w) / Math.min(w, h)));
  const rows = Math.max(1, Math.round((wanted * h) / Math.min(w, h)));
  const [wide, high] = [w / cols, h / rows];
  const room = Math.min(wide, high);
  const lie = random([0, QUARTER_PI, QUARTER_PI / 2, null]); // null: each its own way
  const alike = random() < 0.4 ? random(PRINTS) : null;
  sheets = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const turn = lie ?? random(TWO_PI);
      const inks = shuffle([0, 1, 2, 3]); // the print, the back and the table
      sheets.push({
        x: (i + 0.5) * wide,
        y: (j + 0.5) * high,
        wide,
        high,
        room,
        turn,
        inks,
        print: alike ?? random(PRINTS),
      });
    }
  }

  Piece.chance('folds'); // last, because it carries on while the piece runs
  now = 0;
  for (const sheet of sheets) {
    sheet.most = settings.folds;
    takeSheet(sheet);
    // Some have been folded before anybody looks.
    for (let k = floor(random(3)); k > 0; k -= 1) if (planFold(sheet)) finishFold(sheet);
    sheet.wait = floor(random(10, 60));
    lookAt(sheet, 1);
  }
}

// A flat sheet: one layer that covers the whole square. `to` says where a point of the paper is now.
function takeSheet(sheet) {
  const [c, s] = [Math.cos(sheet.turn), Math.sin(sheet.turn)];
  sheet.layers = [{ edge: [[-1, -1], [1, -1], [1, 1], [-1, 1]], to: [c, s, -s, c, 0, 0] }];
  sheet.past = [];
  sheet.moving = null;
  sheet.opening = false;
  sheet.creases = [];
  sheet.folds = Math.max(1, sheet.most + floor(random(-1, 2)));
  sheet.view ??= [0, 0, 1];
}

// Moves closer as the figure gets smaller, so that it always fills its place.
function lookAt(sheet, part) {
  const points = outlineOf(sheet.moving && sheet.opening ? sheet.moving.before : sheet.layers);
  const [left, right] = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))];
  const [high, low] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
  const goal = [(left + right) / 2, (high + low) / 2, (sheet.room * 0.82) / Math.max(right - left, low - high)];
  sheet.view = sheet.view.map((v, i) => v + (goal[i] - v) * part);
}

// ---- Folding ----------------------------------------------------------------------------------

const placed = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f];

// First one move, then another.
const after = ([a, b, c, d, e, f], [A, B, C, D, E, F]) => [
  A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F,
];

// Turns over at a crease. At 1 the flap lies flat, at 0 it stands up, and at -1 it has turned over.
function turnOver({ nx, ny, far }, part) {
  const k = part - 1;
  return [1 + k * nx * nx, k * nx * ny, k * nx * ny, 1 + k * ny * ny, -k * far * nx, -k * far * ny];
}

// The corners of the whole figure, as if a rubber band were put around it.
function outlineOf(layers) {
  const points = layers.flatMap(({ edge, to }) => edge.map((p) => placed(to, p)));
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const line_ = [];
    for (const p of list) {
      while (line_.length > 1) {
        const [a, b] = line_.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0.002) break;
        line_.pop();
      }
      line_.push(p);
    }
    return line_.slice(0, -1);
  };
  return [...half(points), ...half(points.reverse())];
}

function areaOf(points) {
  let sum = 0;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    sum += ax * by - bx * ay;
  });
  return Math.abs(sum) / 2;
}

// Picks a corner and where it goes. Folds that hardly change anything are passed over.
function planFold(sheet) {
  const figure = outlineOf(sheet.layers);
  const count = figure.length;
  const middle = [0, 1].map((k) => figure.reduce((sum, p) => sum + p[k], 0) / count);
  const halfway = figure.map((p, i) => [0, 1].map((k) => (p[k] + figure[(i + 1) % count][k]) / 2));
  const whole = areaOf(figure);
  for (let tries = 0; tries < 60; tries += 1) {
    const corner = random(figure);
    const goal = random([random(figure), random(figure), random(halfway), middle]);
    const gap = Math.hypot(goal[0] - corner[0], goal[1] - corner[1]);
    if (gap < 0.25) continue;
    const [nx, ny] = [(corner[0] - goal[0]) / gap, (corner[1] - goal[1]) / gap];
    // Creases run along, across or diagonally over the paper.
    const slant = (Math.atan2(ny, nx) - sheet.turn) / QUARTER_PI;
    if (Math.abs(slant - Math.round(slant)) > 0.001) continue;
    const crease = { nx, ny, far: (nx * (corner[0] + goal[0]) + ny * (corner[1] + goal[1])) / 2 };
    const flap = cut([{ edge: figure, to: [1, 0, 0, 1, 0, 0] }], crease, 1);
    const share = flap.length ? areaOf(flap[0].edge) / whole : 0;
    if (share < 0.06 || share > 0.51) continue;
    sheet.moving = { crease, stay: cut(sheet.layers, crease, -1), flap: cut(sheet.layers, crease, 1), before: sheet.layers, t: 0 };
    return true;
  }
  return false;
}

// The part of every layer that is on one side of a crease.
function cut(layers, { nx, ny, far }, side) {
  const found = [];
  for (const { edge, to } of layers) {
    const over = edge.map((p) => {
      const [x, y] = placed(to, p);
      return side * (x * nx + y * ny - far);
    });
    const kept = [];
    edge.forEach((a, i) => {
      const next = (i + 1) % edge.length;
      const b = edge[next];
      if (over[i] >= 0) kept.push(a);
      if (over[i] > 1e-9 && over[next] < -1e-9 || over[i] < -1e-9 && over[next] > 1e-9) {
        const t = over[i] / (over[i] - over[next]);
        kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    if (kept.length > 2 && areaOf(kept) > 0.0005) found.push({ edge: kept, to });
  }
  return found;
}

function finishFold(sheet) {
  const { crease, stay, flap, before } = sheet.moving;
  const mirror = turnOver(crease, -1);
  sheet.layers = [...stay, ...flap.map(({ edge, to }) => ({ edge, to: after(to, mirror) })).reverse()];
  sheet.past.push({ crease, stay, flap, before });
  sheet.moving = null;
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  for (const sheet of sheets) {
    lookAt(sheet, 0.07);
    if (sheet.moving) {
      sheet.moving.t += 1 / FOLD;
      if (sheet.moving.t < 1) continue;
      if (sheet.opening) {
        sheet.layers = sheet.moving.before;
        sheet.moving = null;
        sheet.wait = sheet.past.length ? 4 : 70;
      } else {
        finishFold(sheet);
        sheet.wait = sheet.past.length >= sheet.folds ? KEEP : PAUSE;
      }
    } else if (sheet.wait > 0) {
      sheet.wait -= 1;
    } else if (sheet.opening) {
      if (sheet.past.length) sheet.moving = { ...sheet.past.pop(), t: 0 };
      else takeSheet(sheet);
    } else if (sheet.past.length >= sheet.folds || !planFold(sheet)) {
      sheet.creases = sheet.layers.map(({ edge }) => edge);
      sheet.opening = true;
    }
  }
}

function tap(x, y) {
  const sheet = sheets.find((one) => Math.abs(x - one.x) < one.wide / 2 && Math.abs(y - one.y) < one.high / 2);
  if (!sheet || sheet.moving) return;
  sheet.opening = false;
  if (sheet.past.length < 8 && planFold(sheet)) sheet.folds = Math.max(sheet.folds, sheet.past.length + 1);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  for (const sheet of sheets) {
    const [mx, my, zoom] = sheet.view;
    noStroke();
    fill(colors[sheet.inks[3]]);
    rect(sheet.x - sheet.wide / 2, sheet.y - sheet.high / 2, sheet.wide + 0.5, sheet.high + 0.5);
    push();
    drawingContext.beginPath();
    drawingContext.rect(sheet.x - sheet.wide / 2, sheet.y - sheet.high / 2, sheet.wide, sheet.high);
    drawingContext.clip();
    translate(sheet.x, sheet.y);
    scale(zoom);
    translate(-mx, -my);
    if (sheet.moving) {
      const { crease, stay, flap, t } = sheet.moving;
      const eased = t * t * (3 - 2 * t);
      const part = Math.cos(PI * (sheet.opening ? 1 - eased : eased));
      const move = turnOver(crease, part);
      const lifted = flap.map(({ edge, to }) => ({ edge, to: after(to, move) }));
      for (const layer of stay) drawLayer(sheet, layer);
      for (const layer of part < 0 ? lifted.reverse() : lifted) drawLayer(sheet, layer);
    } else {
      for (const layer of sheet.layers) drawLayer(sheet, layer);
    }
    pop();
  }
  Grain.cover(paperGrain);
}

function drawLayer(sheet, { edge, to }) {
  const context = drawingContext;
  const [a, b, c, d] = to;
  const front = a * d - b * c > 0;
  if (Math.abs(a * d - b * c) < 0.004) return; // seen from the side
  context.save();
  context.transform(...to);
  context.beginPath();
  for (const [x, y] of edge) context.lineTo(x, y);
  context.closePath();
  context.fillStyle = colors[sheet.inks[front ? 0 : 2]];
  context.fill();
  if (front || sheet.opening) context.clip();
  if (front) drawPrint(context, sheet);
  if (sheet.opening) {
    context.strokeStyle = colors[4];
    context.lineWidth = 0.016;
    context.beginPath();
    for (const [first, ...rest] of sheet.creases) {
      context.moveTo(...first);
      for (const [x, y] of rest) context.lineTo(x, y);
      context.closePath();
    }
    context.stroke();
  }
  context.restore();
  // The edge of the paper, equally thick however far the flap has turned
  context.beginPath();
  for (const p of edge) context.lineTo(...placed(to, p));
  context.closePath();
  context.strokeStyle = colors[4];
  context.lineWidth = (sheet.room * 0.008) / sheet.view[2];
  context.lineJoin = 'round';
  context.stroke();
}

function drawPrint(context, { print: kind, inks }) {
  context.fillStyle = colors[inks[1]];
  if (kind === 'stripes') for (let i = -4; i < 4; i += 1) context.fillRect(-1, i / 4, 2, 0.125);
  if (kind === 'halves') context.fillRect(-1, -1, 1, 2);
  if (kind === 'steps') for (let j = 0; j < 4; j += 1) for (let i = j % 2; i < 4; i += 2) context.fillRect(-1 + i / 2, -1 + j / 2, 0.5, 0.5);
  if (kind === 'dots') {
    for (let j = 0; j < 5; j += 1) {
      for (let i = 0; i < 5; i += 1) {
        context.beginPath();
        context.arc(-0.8 + i * 0.4, -0.8 + j * 0.4, 0.12, 0, TWO_PI);
        context.fill();
      }
    }
  }
  if (kind === 'rings') {
    for (let r = 5; r > 0; r -= 1) {
      context.fillStyle = colors[inks[r % 2]];
      context.beginPath();
      context.arc(-1, -1, r * 0.48, 0, TWO_PI);
      context.fill();
    }
  }
}
