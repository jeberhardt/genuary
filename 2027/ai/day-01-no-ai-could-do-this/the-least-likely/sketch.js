// The Least Likely. Genuary 2027, day 1: "No AI could do this."
// Every tile looks around and picks the colour that it sees the least. Tiles that try to be different
// end up making stripes together.

let w;
let h;
let colors;
let paperGrain;
let cols;
let rows;
let cell;
let tiles;
let around; // the places a tile looks at
let inks;
let pace; // tiles that choose in a frame
let fad; // the size of a fad
let now;
let nextFad;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'The Least Likely',
    theme: 'No AI could do this.',
    meaning: 'A chatbot writes by asking which word is most likely to come next. That is how it sounds like everybody. These tiles do the opposite: each one looks around and picks whatever is least likely. It’s what people do when they’re tired of what everyone else is doing.',
    hint: 'Tap to start a fad and watch it go out of fashion.',
    palette: { name: 'Contrary', colors: ['#F9D24A', '#3A2A8C', '#F2654A', '#FDF3DC', '#181430'] },
    settings: [
      { name: 'tiles', label: 'Tiles', min: 1, max: 9, step: 1, value: 5 },
      { name: 'pace', label: 'Speed', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'At the start, every tile has the same colour.',
      'One after another, in no fixed order, tiles look at the tiles around them and change to the colour they see the least. If two are equally rare, they keep the one they have, or pick either.',
      'Nobody plans the stripes. A stripe is simply a place where everyone is surrounded by something else.',
      'Now and then a fad comes along, and a whole patch of tiles turns the same. It never lasts.',
      'The mathematics is a minority game, where you win by being in the smaller group. Magnets with neighbours that push each other away settle in the same kind of stripes.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Tiles: how many there are, how many colours, and which way and how far a tile looks.',
      'Turns: which tile chooses next, and how ties are broken.',
      'Fads: when one comes, where, and in which colour.',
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

  Piece.chance('tiles');
  const wanted = random([11, 15, 20, 27, 34]) * 1.2 ** (settings.tiles - 5);
  cell = Math.min(w, h) / Math.round(wanted);
  cols = Math.ceil(w / cell);
  rows = Math.ceil(h / cell);
  around = random([lookRound, lookRound, lookAcross, lookSlant])(random(wanted > 24 ? [2.3, 3.2, 3.2] : [1.5, 1.5, 2.3]));
  inks = shuffle(random([[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [0, 4], [2, 4], [0, 1, 2], [1, 2, 3]]));
  tiles = new Uint8Array(cols * rows);

  Piece.chance('turns'); // last, because it carries on while the piece runs
  now = 0;
  pace = Math.ceil((cols * rows * settings.pace) / 700);
  fad = random(0.14, 0.26) * Math.min(cols, rows);
  nextFad = 700;
}

// The tiles within reach, on all sides.
function lookRound(far) {
  const places = [];
  for (let y = -4; y <= 4; y += 1) for (let x = -4; x <= 4; x += 1) if ((x || y) && Math.hypot(x, y) < far) places.push([x, y]);
  return places;
}

// Further one way than the other, so that the stripes agree on a direction.
function lookAcross(far) {
  const flat = random() < 0.5;
  return lookRound(far * 1.35).filter(([x, y]) => Math.abs(flat ? x : y) < far * 0.75);
}

function lookSlant(far) {
  const way = random([-1, 1]);
  return lookRound(far * 1.3).filter(([x, y]) => Math.abs(x + way * y) < far);
}

// ---- Choosing ---------------------------------------------------------------------------------

function step() {
  now += 1;
  for (let k = 0; k < pace; k += 1) choose(floor(random(cols)), floor(random(rows)));
  if (now >= nextFad) {
    startFad(random(cols), random(rows));
    nextFad = now + floor(random(360, 800));
  }
}

// The page has no edge for a tile: what is past one side is the other side.
function choose(x, y) {
  const seen = inks.map(() => 0);
  for (const [dx, dy] of around) seen[tiles[((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols)]] += 1;
  const fewest = Math.min(...seen);
  const own = tiles[y * cols + x];
  if (seen[own] === fewest && random() < 0.96) return;
  const rare = seen.flatMap((count, i) => (count === fewest ? [i] : []));
  tiles[y * cols + x] = random(rare);
}

function startFad(x, y) {
  const ink = floor(random(inks.length));
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < fad) tiles[j * cols + i] = ink;
  }
}

function tap(x, y) {
  startFad(x / cell, y / cell);
}

// ---- Drawing ----------------------------------------------------------------------------------

const inkAt = (x, y) => tiles[((y + rows) % rows) * cols + ((x + cols) % cols)];

// A tile joins up with neighbours of its own colour. Where two neighbours share another colour, the
// corner between them is rounded off and filled with that colour.
function render() {
  background(colors[0]);
  const context = drawingContext;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const own = inkAt(x, y);
      context.fillStyle = colors[inks[own]];
      context.fillRect(x * cell, y * cell, cell + 0.6, cell + 0.6);
    }
  }
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const own = inkAt(x, y);
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const other = inkAt(x + dx, y);
        if (other !== own && inkAt(x, y + dy) === other) cutCorner(context, x, y, dx, dy, colors[inks[other]]);
      }
    }
  }
  Grain.cover(paperGrain);
}

function cutCorner(context, x, y, dx, dy, paint) {
  const [cx, cy] = [(x + (dx + 1) / 2) * cell, (y + (dy + 1) / 2) * cell];
  const size = cell / 2;
  context.fillStyle = paint;
  context.beginPath();
  context.moveTo(cx - dx * size, cy);
  context.quadraticCurveTo(cx - dx * size * 0.45, cy - dy * size * 0.01, cx - dx * size * 0.29, cy - dy * size * 0.29);
  context.quadraticCurveTo(cx - dx * size * 0.01, cy - dy * size * 0.45, cx, cy - dy * size);
  context.lineTo(cx + dx * 0.4, cy - dy * size);
  context.lineTo(cx + dx * 0.4, cy + dy * 0.4);
  context.lineTo(cx - dx * size, cy + dy * 0.4);
  context.fill();
}
