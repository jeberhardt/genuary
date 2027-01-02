// Break the Rule. Genuary 2027, day 1: "No AI could do this."
// Every tile looks at the two tiles before it and follows one rule. If nobody ever breaks the rule,
// the page stays blank. One broken tile sets off everything you see.

const ROW = 15; // frames for one new row
const WAVE = 2; // frames for a change to reach the next row

let w;
let h;
let colors;
let paperGrain;
let many; // tiles in a row
let wide; // size of a tile
let high; // from one row to the next
let long; // the way the rows go
let side; // the length of a row
let quarter; // how far the picture is turned, in quarter turns
let kind; // the shape of the tiles
let habit; // how the breaks are spread over a row
let diesOut; // whether every break comes to an end in a row this long
let rows; // rows of tiles that can be seen, oldest first
let count; // how many rows there have been
let waves; // changes on their way down
let trouble; // how often somebody breaks the rule
let nextBreak;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Break the Rule',
    theme: 'No AI could do this.',
    meaning: 'A machine does what its rule says, every time. Here that gives you nothing: the rule turns blank tiles into more blank tiles, for ever. The picture only starts when someone breaks the rule, on one tile, for no good reason. The machine can’t do that. You can.',
    hint: 'Tap a tile to break the rule there.',
    palette: { name: 'Troublemaker', colors: ['#FF9DB5', '#2D2E9E', '#FFF3DC', '#E4361F', '#1A1333'] },
    settings: [
      { name: 'size', label: 'Tile size', min: 1, max: 5, step: 1, value: 3 },
      { name: 'trouble', label: 'Trouble', min: 0, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'Every tile follows from the two tiles next to it in the row before.',
      'If those two are the same, the tile is blank. If one is blank, the tile copies the other. If they have two different colours, the tile gets the third colour.',
      'So blank tiles only ever lead to blank tiles.',
      'Now and then somebody breaks the rule and colours one tile anyway. It is marked with a dot. Every tile after it keeps to the rule again, and the triangles are what follows.',
      'The mathematics is a cellular automaton. This rule draws the Sierpinski triangle, a shape made of smaller copies of itself: en.wikipedia.org/wiki/Sierpi%C5%84ski_triangle',
      'In a row of 8, 16, 32 or 64 tiles, a break always dies out, and the page goes blank again. In other rows it never ends.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Tiles: their shape, how many there are in a row, and which way the rows go.',
      'Breaks: when somebody breaks the rule, on which tile and with which colour.',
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
  kind = random(['triangle', 'triangle', 'diamond', 'round', 'arch']);
  quarter = random([0, 0, 1, 2, 3]);
  [side, long] = quarter % 2 ? [h, w] : [w, h];
  const wanted = side / (Math.sqrt(w * h) / (random([8, 10, 12, 16, 16, 20, 24, 32]) * 1.4 ** (3 - settings.size)));
  many = [6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64].reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a));
  wide = side / many;
  high = wide * { triangle: 0.866, diamond: 0.5, round: 0.866, arch: 0.75 }[kind];
  diesOut = [8, 16, 32, 64].includes(many);
  habit = random(['one', 'one', 'two', diesOut ? 'two' : 'even']); // evenly spread breaks die out at once there

  trouble = settings.trouble;

  rows = [];
  count = 0;
  while (rows.length < long / high + 3) addRow();
  waves = [];
  now = 0;

  Piece.chance('breaks'); // last, because it carries on while the piece runs
  nextBreak = 45;
}

// A row knows its number, its tiles and which of them broke the rule.
function addRow() {
  const row = { number: count, tiles: new Uint8Array(many), broken: new Uint8Array(many) };
  if (rows.length) follow(rows[rows.length - 1], row);
  rows.push(row);
  count += 1;
}

// The rule. Colours are the numbers 1, 2 and 3, and 0 is blank. For those, "exclusive or" says just
// what the rule says: two the same give 0, 0 changes nothing, and two colours give the third.
function follow(before, row) {
  for (let i = 0; i < many; i += 1) {
    const [a, b] = row.number % 2 ? [i, (i + 1) % many] : [(i + many - 1) % many, i];
    row.tiles[i] = before.tiles[a] ^ before.tiles[b] ^ row.broken[i];
  }
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  if (now % ROW === 0) {
    addRow();
    rows.shift();
  }
  if (now % WAVE === 0) {
    for (const wave of waves) {
      const at = wave.number - rows[0].number;
      if (at > 0 && at < rows.length) follow(rows[at - 1], rows[at]);
      wave.number += 1;
    }
    waves = waves.filter(({ number }) => number < count);
  }
  if (trouble && now >= nextBreak) {
    breakSome(now < 60 ? 2 : Math.floor(random(0.1, 0.6) * rows.length));
    nextBreak = now + floor((random(1.6, 4) * (diesOut ? 0.6 : 1) * many * ROW) / trouble);
  }
}

// Somebody breaks the rule on one tile, or on a few of one row.
function breakSome(at) {
  const first = floor(random(many));
  const paint = floor(random(1, 4));
  const times = { one: 1, two: 2, even: many % 4 ? 2 : 4 }[habit];
  const gap = habit === 'even' ? many / times : floor(random(2, many / 2));
  for (let k = 0; k < times; k += 1) breakTile(rows[at], (first + k * gap) % many, habit === 'even' && k % 2 ? (paint % 3) + 1 : paint);
}

function breakTile(row, i, paint) {
  row.broken[i] ^= paint;
  row.tiles[i] ^= paint;
  waves.push({ number: row.number + 1 });
}

function tap(x, y) {
  const [u, v] = turnBack(x, y);
  const at = Math.floor((v + high + (now % ROW) * (high / ROW)) / high);
  const row = rows[Math.max(0, Math.min(rows.length - 1, at))];
  const shift = row.number % 2 ? 0.5 : 0;
  breakTile(row, (Math.floor(u / wide - shift) + many) % many, floor(random(1, 4)));
}

// From a place on the screen to a place on the turned picture.
function turnBack(x, y) {
  return [[x, y], [y, w - x], [w - x, h - y], [h - y, x]][quarter];
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  push();
  translate(...[[0, 0], [w, 0], [w, h], [0, h]][quarter]);
  rotate(quarter * HALF_PI);
  noStroke();
  const moved = ((now % ROW) / ROW) * high;
  rows.forEach((row, at) => {
    const shift = row.number % 2 ? 0.5 : 0;
    const y = (at - 1) * high - moved;
    for (let i = shift ? -1 : 0; i < many; i += 1) {
      const k = (i + many) % many;
      drawTile((i + shift) * wide, y, row.tiles[k], row.broken[k]);
    }
  });
  pop();
  Grain.cover(paperGrain);
}

function drawTile(x, y, ink, broken) {
  const middle = x + wide / 2;
  if (!ink) {
    fill(colors[4]);
    circle(middle, y + high / 2, wide * 0.07);
    return;
  }
  fill(colors[ink]);
  if (kind === 'triangle') triangle(middle, y, x, y + high, x + wide, y + high);
  if (kind === 'diamond') quad(middle, y - high / 2, x + wide, y + high / 2, middle, y + high * 1.5, x, y + high / 2);
  if (kind === 'round') circle(middle, y + high / 2, wide * 0.98);
  if (kind === 'arch') {
    rect(x, y + high / 2, wide, high / 2 + 0.5);
    arc(middle, y + high / 2, wide, high, PI, TWO_PI);
  }
  if (broken) {
    fill(colors[ink === 1 ? 2 : 4]);
    circle(middle, y + high * (kind === 'triangle' ? 0.64 : 0.5), wide * 0.3);
  }
}
