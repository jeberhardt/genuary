// Your Mother’s Eyes. Genuary 2027, day 1: "No AI could do this."
// Every face has two parents in the row above it. Each part of the face is copied from one parent or
// the other, and nothing is made up.

const PARTS = ['wall', 'skin', 'head', 'hair', 'eyes', 'nose', 'mouth'];
const KINDS = { wall: 3, skin: 3, head: 4, hair: 5, eyes: 5, nose: 4, mouth: 5 };

let w;
let h;
let colors;
let paperGrain;
let many; // faces in a row
let wide;
let high;
let rows;
let count; // rows there have been
let odds; // how likely a stranger is
let drift; // pixels the page moves in a frame
let moved;
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Your Mother’s Eyes',
    theme: 'No AI could do this.',
    meaning: 'People look at a baby and say that it has its mother’s eyes and its grandfather’s chin. An AI can make a new face in a second, but nobody will ever say that about it. It wasn’t born, it has no mother, and no one in the room has its nose.',
    hint: 'Tap a face to send in a stranger, and look for their nose further down.',
    palette: { name: 'Family Album', colors: ['#F7B538', '#DB3A34', '#2A9D8F', '#FCEFD5', '#22223B'] },
    settings: [
      { name: 'faces', label: 'Faces', min: 1, max: 9, step: 1, value: 5 },
      { name: 'strangers', label: 'Strangers', min: 0, max: 9, step: 1, value: 3 },
    ],
    rules: [
      'Everybody has two parents: the two faces that touch theirs in the row above.',
      'A face has seven parts: the wall behind it, skin, head, hair, eyes, nose and mouth. Each part is copied from one of the parents, and a coin decides which.',
      'Nothing new is ever made up, so if you see a nose, somebody above had it too.',
      'After some generations the families start to look alike. Now and then a stranger joins, with seven parts of their own.',
      'The mathematics is heredity by chance, or genetic drift: parts spread or die out by luck alone. More about it: en.wikipedia.org/wiki/Genetic_drift',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Families: how many faces there are in a row, and the seven parts of everybody in the first one.',
      'Births: which parent every part comes from.',
      'Strangers: when one joins, and what they look like.',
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

  Piece.chance('families');
  const wanted = random([3, 3, 4, 5, 6]) * 1.18 ** (settings.faces - 5);
  many = Math.max(2, Math.round((wanted * w) / Math.min(w, h)));
  wide = w / many;
  high = wide;
  drift = high / 190;
  moved = 0;
  now = 0;
  count = 0;

  Piece.chance('births'); // last, because it carries on while the piece runs
  rows = [];
  const clans = floor(random(2, 5));
  const elders = Array.from({ length: clans }, stranger);
  const first = Array.from({ length: many }, () => ({ ...random(elders) }));
  rows.push({ number: count, faces: first });
  count += 1;
  odds = (settings.strangers * 0.15) / many;
  while (rows.length < h / high + 2) addRow();
}

function stranger() {
  const face = {};
  for (const part of PARTS) face[part] = floor(random(KINDS[part]));
  return face;
}

// Who the parents are depends on whether the row is shifted by half a face.
function addRow() {
  const before = rows[rows.length - 1];
  const row = { number: count, coins: [], guests: [] };
  for (let i = 0; i < many; i += 1) {
    row.coins.push(PARTS.map(() => floor(random(2))));
    row.guests.push(random() < odds ? stranger() : null);
  }
  row.faces = bear(before, row);
  rows.push(row);
  count += 1;
}

function bear(before, { number, coins, guests }) {
  return coins.map((coin, i) => {
    if (guests[i]) return guests[i];
    const parents = number % 2 ? [i, (i + 1) % many] : [(i + many - 1) % many, i];
    const face = {};
    PARTS.forEach((part, k) => {
      face[part] = before.faces[parents[coin[k]]][part];
    });
    return face;
  });
}

// ---- Running ----------------------------------------------------------------------------------

function step() {
  now += 1;
  moved += drift;
  if (moved >= high) {
    moved -= high;
    rows.shift();
    addRow();
  }
}

// The same coins are used again, so only what comes from the stranger changes.
function tap(x, y) {
  const at = Math.min(rows.length - 1, Math.floor((y + moved) / high));
  const row = rows[at];
  const shift = row.number % 2 ? 0.5 : 0;
  const i = (Math.floor(x / wide - shift) + many) % many;
  const guest = stranger();
  if (row.guests) row.guests[i] = guest;
  row.faces[i] = guest;
  for (let k = at + 1; k < rows.length; k += 1) rows[k].faces = bear(rows[k - 1], rows[k]);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[0]);
  noStroke();
  rows.forEach((row, at) => {
    const shift = row.number % 2 ? 0.5 : 0;
    for (let i = shift ? -1 : 0; i < many; i += 1) {
      push();
      translate((i + shift + 0.5) * wide, (at + 0.5) * high - moved);
      scale(wide / 100);
      drawFace(row.faces[(i + many) % many]);
      pop();
    }
  });
  Grain.cover(paperGrain);
}

// Drawn in a square of 100 by 100, around the middle. Colours are picked so that a face always stands
// out from its wall.
function drawFace({ wall, skin, head, hair, eyes, nose, mouth }) {
  const skins = [0, 1, 2, 3].filter((ink) => ink !== wall);
  const face = colors[skins[skin]];
  const ink = colors[4];
  const light = colors[skins[skin] === 3 ? wall : 3];
  fill(colors[wall]);
  rect(-50, -50, 100.6, 100.6);

  fill(ink);
  if (hair === 1) circle(0, -12, 82);
  if (hair === 2) triangle(-34, -8, 34, -8, 0, -49);
  if (hair === 3) for (const x of [-24, 0, 24]) circle(x, -31, 27);
  if (hair === 4) rect(-35, -44, 70, 40);

  fill(face);
  if (head === 0) circle(0, 4, 72);
  if (head === 1) rect(-32, -30, 64, 68);
  if (head === 2) {
    arc(0, 4, 68, 74, 0, PI);
    rect(-34, -28, 68, 33);
  }
  if (head === 3) {
    arc(0, 4, 68, 74, PI, TWO_PI);
    rect(-34, 3, 68, 34);
  }
  if (hair === 4) {
    fill(ink);
    rect(-35, -40, 70, 17);
  }

  for (const side of [-1, 1]) drawEye(eyes, side, ink, light);
  fill(ink);
  if (nose === 0) triangle(0, -6, -8, 13, 8, 13);
  if (nose === 1) rect(-3, -8, 6, 21);
  if (nose === 2) circle(0, 8, 12);
  if (nose === 3) arc(0, 6, 20, 16, 0, PI);

  if (mouth === 0) arc(0, 20, 34, 22, 0, PI);
  if (mouth === 1) rect(-16, 22, 32, 5);
  if (mouth === 2) circle(0, 25, 13);
  if (mouth === 3) arc(0, 31, 32, 20, PI, TWO_PI);
  if (mouth === 4) {
    rect(-17, 19, 34, 13);
    fill(light);
    for (const x of [-14, -4, 6]) rect(x, 21, 8, 9);
  }
}

function drawEye(kind, side, ink, light) {
  const x = side * 15;
  fill(kind === 1 || kind === 3 ? ink : light);
  if (kind === 0) circle(x, -10, 20);
  if (kind === 1) circle(x, -10, 11);
  if (kind === 2) arc(x, -7, 24, 24, PI, TWO_PI);
  if (kind === 3) rect(x - 9, -13, 18, 6);
  if (kind === 4) quad(x - 12, -10, x, -19, x + 12, -10, x, -1);
  fill(ink);
  if (kind === 0) circle(x, -10, 9);
  if (kind === 2) arc(x, -7, 11, 11, PI, TWO_PI);
  if (kind === 4) circle(x, -10, 8);
}
