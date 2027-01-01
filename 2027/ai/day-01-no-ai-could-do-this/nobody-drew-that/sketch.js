// Nobody Drew That. Genuary 2027, day 1: "No AI could do this."
// Discs on a grid, with pieces left out so that large shapes seem to lie on top. The shapes are never drawn.
//
// Movement uses only + - * /, so it is the same in every browser. Math.sin and Math.cos shape the edges
// of the discs when they are drawn, and nothing that moves depends on them.

const MOVE = 80; // frames a corner takes to reach its next disc
const MAX_AREA = 15; // in grid squares

let spacing;
let cols;
let rows;
let left;
let top_;
let discs;
let shapes;
let wanted;
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Nobody Drew That',
    theme: 'No AI could do this.',
    meaning: 'The large shapes aren’t on the screen. The code only leaves gaps in some discs, and your eyes fill in the rest. An AI can leave the gaps, but only a person looking can see the shapes appear.',
    hint: 'Tap a disc to pull the corner of an invisible shape onto it.',
    palette: { name: 'Blind Spot', colors: ['#EBC7BD', '#D92B4B', '#F6A21E', '#17706E', '#2B1740'] },
    settings: [
      { name: 'across', label: 'Discs across the short side', min: 5, max: 12, step: 1, value: 8 },
      { name: 'shapes', label: 'Invisible shapes', min: 0, max: 6, step: 1, value: 3 },
      { name: 'size', label: 'Disc size', min: 50, max: 96, step: 2, value: 80 },
    ],
    rules: [
      'The only things drawn are discs on a square grid. Parts of some discs are left out. No large shape is ever drawn, and its edges do not exist between the discs.',
      'You see shapes anyway, often a little brighter than the paper. Your visual system makes them up to explain the missing parts. Code can work out where they would be, but the seeing is yours. The psychologist Gaetano Kanizsa made this effect famous in 1955. More about it: pmc.ncbi.nlm.nih.gov/articles/PMC2567430',
      'Every corner of an invisible shape rests on the centre of a disc. One corner at a time moves to another disc. Shapes always bulge outwards and never overlap.',
      'The mathematics is Pick’s theorem. If all corners sit on grid points, the area is the number of points inside, plus half the number on the edge, minus one. The piece counts discs this way to keep each shape between 2 and 15 grid squares.',
      'After a few moves a shape closes up, its discs become whole, and another opens somewhere else. Set the number of shapes to 0 to see that nothing was there.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Discs: the colour of each one, and the slight wobble of its edge.',
      'Shapes: where each one opens, how many corners it has, which corner moves, where it goes, and how long it rests.',
      'Grain: the specks in the paper and in the ink.',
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
  spacing = Math.min(w, h) / settings.across;
  // One ring of discs runs past the edges, so the grid has no border.
  cols = Math.ceil(w / spacing) + 1;
  rows = Math.ceil(h / spacing) + 1;
  left = (w - (cols - 1) * spacing) / 2;
  top_ = (h - (rows - 1) * spacing) / 2;

  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.22, 0.6);

  Piece.chance('discs');
  discs = [1, 2, 3, 4].map(() => new Path2D());
  const drift = [random(100), random(100)];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      // Neighbours tend to share a colour, with some strays.
      const field = noise(drift[0] + col * 0.24, drift[1] + row * 0.24) + random(-0.07, 0.07);
      const color = field < 0.4 ? 3 : field < 0.5 ? 0 : field < 0.57 ? 1 : 2;
      addDisc(discs[color], left + col * spacing, top_ + row * spacing, (spacing * settings.size) / 200);
    }
  }

  Piece.chance('shapes'); // last, because it carries on while the piece runs
  shapes = [];
  wanted = settings.shapes;
  for (let i = 0; i < wanted; i += 1) openShape(true);
}

function addDisc(path, x, y, r) {
  const [a, b] = [random(6.283), random(6.283)];
  for (let i = 0; i < 72; i += 1) {
    const angle = (i / 72) * 2 * Math.PI;
    const edge = r * (1 + 0.006 * Math.sin(angle * 3 + a) + 0.004 * Math.sin(angle * 7 + b));
    path[i ? 'lineTo' : 'moveTo'](x + Math.cos(angle) * edge, y + Math.sin(angle) * edge);
  }
  path.closePath();
}

// ---- Shapes on the grid -----------------------------------------------------------------------

const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const isConvex = (p) => p.every((_, i) => turn(p[i], p[(i + 1) % p.length], p[(i + 2) % p.length]) > 0);

function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

// Pick's theorem: the area from counting grid points.
function pickArea(polygon) {
  let inside = 0;
  let edge = 0;
  for (let x = 0; x < cols; x += 1) {
    for (let y = 0; y < rows; y += 1) {
      const sides = polygon.map((p, i) => turn(p, polygon[(i + 1) % polygon.length], [x, y]));
      if (sides.every((s) => s > 0)) inside += 1;
      else if (sides.every((s) => s >= 0)) edge += 1;
    }
  }
  return inside + edge / 2 - 1;
}

// Two convex shapes are apart if some edge of one has all of the other on its far side.
function apart(a, b) {
  const splits = (p, q) => p.some((v, i) => q.every((u) => turn(v, p[(i + 1) % p.length], u) < 0));
  return splits(a, b) || splits(b, a);
}

const freeOf = (polygon, self) =>
  shapes.every((other) => other === self || apart(polygon, hull([...other.from, ...other.to])));

function fits(polygon) {
  if (polygon.length < 3 || !isConvex(polygon)) return false;
  const area = pickArea(polygon);
  if (area < 2 || area > MAX_AREA) return false;
  // No slivers: every shape stays reasonably thick for its length.
  const longest = Math.max(...polygon.flatMap((a) => polygon.map((b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)));
  return area * 3.2 > longest;
}

function openShape(atOnce) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const x = floor(random(0, cols - 2));
    const y = floor(random(0, rows - 2));
    const count = random([3, 3, 4, 4, 5, 6]);
    const polygon = hull(Array.from({ length: count }, () =>
      [Math.min(cols - 2, 1 + x + floor(random(5))), Math.min(rows - 2, 1 + y + floor(random(5)))]));
    if (polygon.length !== count || !fits(polygon) || pickArea(polygon) < 4 || !freeOf(polygon)) continue;
    const heart = [0, 1].map((axis) => Math.round(polygon.reduce((sum, p) => sum + p[axis], 0) / count));
    shapes.push({
      from: atOnce ? polygon : polygon.map(() => heart),
      to: polygon,
      t: atOnce ? MOVE : 0,
      rest: floor(random(40, 160)),
      moves: floor(random(5, 12)),
      closing: false,
    });
    return;
  }
}

function moveCorner(shape, corner, place) {
  const next = shape.to.map((p, i) => (i === corner ? place : p));
  if (!fits(next) || !freeOf(hull([...shape.to, ...next]), shape)) return false;
  Object.assign(shape, { from: shape.to, to: next, t: 0, rest: floor(random(40, 140)) });
  return true;
}

function step() {
  for (const shape of shapes) {
    if (shape.t < MOVE) {
      shape.t += 1;
    } else if (shape.rest > 0) {
      shape.rest -= 1;
    } else if (shape.moves > 0) {
      shape.moves -= 1;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const corner = floor(random(shape.to.length));
        const [x, y] = shape.to[corner];
        const place = [x + floor(random(-3, 4)), y + floor(random(-3, 4))];
        if (place[0] < 1 || place[1] < 1 || place[0] > cols - 2 || place[1] > rows - 2) continue;
        if ((place[0] !== x || place[1] !== y) && moveCorner(shape, corner, place)) break;
      }
    } else if (!shape.closing) {
      const heart = [0, 1].map((axis) => Math.round(shape.to.reduce((sum, p) => sum + p[axis], 0) / shape.to.length));
      Object.assign(shape, { from: shape.to, to: shape.to.map(() => heart), t: 0, rest: 30, closing: true });
    } else {
      shape.gone = true;
    }
  }
  shapes = shapes.filter((shape) => !shape.gone);
  if (shapes.length < wanted && random() < 0.04) openShape(false);
}

function tap(x, y) {
  const place = [Math.round((x - left) / spacing), Math.round((y - top_) / spacing)];
  const corners = shapes.filter((s) => !s.closing && s.t >= MOVE).flatMap((shape) => shape.to.map((p, corner) =>
    ({ shape, corner, distance: (p[0] - place[0]) ** 2 + (p[1] - place[1]) ** 2 })));
  corners.sort((a, b) => a.distance - b.distance);
  for (const { shape, corner, distance } of corners) if (distance && moveCorner(shape, corner, place)) return;
}

// ---- Drawing ----------------------------------------------------------------------------------

function render({ width: w, height: h, palette }) {
  background(palette.colors[0]);
  const context = drawingContext;
  context.save();
  // Limits the ink to everywhere except the shapes. This is the only trace of them.
  for (const { from, to, t } of shapes) {
    const s = t / MOVE;
    const ease = s * s * s * (s * (s * 6 - 15) + 10);
    const outside = new Path2D();
    outside.rect(0, 0, w, h);
    to.forEach((p, i) => {
      const x = left + (from[i][0] + (p[0] - from[i][0]) * ease) * spacing;
      const y = top_ + (from[i][1] + (p[1] - from[i][1]) * ease) * spacing;
      outside[i ? 'lineTo' : 'moveTo'](x, y);
    });
    outside.closePath();
    context.clip(outside, 'evenodd');
  }
  const ink = context.createPattern(inkGrain, 'repeat');
  ink.setTransform(new DOMMatrix().scale(1 / pixelDensity()));
  discs.forEach((path, i) => {
    context.fillStyle = palette.colors[i + 1];
    context.fill(path);
    context.fillStyle = ink;
    context.fill(path);
  });
  context.restore();
  Grain.cover(paperGrain);
}
