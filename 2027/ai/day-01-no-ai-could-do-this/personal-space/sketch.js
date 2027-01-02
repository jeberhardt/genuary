// Personal Space. Genuary 2027, day 1: "No AI could do this."
// Everybody owns the ground that is nearest to them, and walks to the middle of it. When someone new
// squeezes in, everyone else moves up.

let w;
let h;
let colors;
let paperGrain;
let crowd;
let most; // people there is room for
let calm; // the part of the way to the middle that is walked in a frame
let plan; // how the ground is striped, and which colours go together
let now;
let nextGuest;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Personal Space',
    theme: 'No AI could do this.',
    meaning: 'You can’t stand where I’m standing. Every body needs a place of its own, and a bit of room around it. An AI takes up no room at all. A million copies of it fit in here, and nobody would have to move over.',
    hint: 'Tap to squeeze somebody in.',
    palette: { name: 'Packed Lift', colors: ['#FFB59E', '#D7263D', '#1B998B', '#FFF1D6', '#2E294E'] },
    settings: [
      { name: 'people', label: 'People', min: 1, max: 9, step: 1, value: 5 },
      { name: 'hurry', label: 'Hurry', min: 1, max: 9, step: 1, value: 4 },
    ],
    rules: [
      'Everybody owns the ground that is nearer to them than to anyone else. People who need more room get more of it.',
      'Everybody walks to the middle of their own ground. That changes the ground next door, so the neighbours have to move too.',
      'The colour shows how many neighbours someone has: four or fewer, five, six, or more than six.',
      'Every few seconds somebody new comes in. When it is full, somebody leaves first.',
      'The mathematics is a Voronoi diagram, which divides ground by who is nearest. Walking to the middle again and again is called Lloyd’s algorithm, and it slowly leads to honeycombs: en.wikipedia.org/wiki/Lloyd%27s_algorithm',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Ground: how many people fit, how many stripes everyone has and which colours go together.',
      'People: where they stand at the start, and how much room each one needs.',
      'Guests: who comes, where they squeeze in, and who leaves.',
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
  calm = settings.hurry * 0.008;
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);

  Piece.chance('ground');
  most = Math.max(3, Math.round(random([5, 8, 12, 18, 28, 40]) * 1.2 ** (settings.people - 5)));
  plan = {
    bands: random([1, 2, 3, 5]),
    inks: shuffle([0, 1, 2, 3]),
    uneven: random([0, 0.25, 0.5]),
  };

  Piece.chance('people');
  crowd = [];
  const start = Math.ceil(most * 0.7);
  for (let i = 0; i < start; i += 1) letIn(random(w), random(h));
  for (let i = 0; i < 12; i += 1) moveUp(0.5);

  Piece.chance('guests'); // last, because it carries on while the piece runs
  now = 0;
  nextGuest = 90;
}

function letIn(x, y) {
  const need = 1 + random(-plan.uneven, plan.uneven * 1.6);
  crowd.push({ x, y, need, room: 0, ground: [] });
}

// ---- Moving up --------------------------------------------------------------------------------

function moveUp(part) {
  const usual = (w * h) / crowd.length / 9;
  crowd.forEach((one) => {
    one.room += (1 - one.room) * 0.06; // a newcomer makes room for themselves bit by bit
    one.weight = usual * one.need ** 2 * one.room - usual * (1 - one.room);
  });
  for (const one of crowd) one.ground = groundOf(one);
  for (const one of crowd) {
    if (one.ground.length < 3) continue;
    const [x, y] = middleOf(one.ground);
    one.x += (x - one.x) * part;
    one.y += (y - one.y) * part;
  }
}

// Starts with the whole page and cuts off everything that belongs to someone else. Every corner keeps
// the neighbour on the side that starts there, or null for the edge of the page.
function groundOf(one) {
  let ground = [[0, 0, null], [w, 0, null], [w, h, null], [0, h, null]];
  for (const other of crowd) {
    if (other === one) continue;
    const [dx, dy] = [other.x - one.x, other.y - one.y];
    const limit = (other.x ** 2 + other.y ** 2 - one.x ** 2 - one.y ** 2 + one.weight - other.weight) / 2;
    const over = ground.map(([x, y]) => x * dx + y * dy - limit);
    if (over.every((v) => v <= 0)) continue;
    const kept = [];
    ground.forEach((a, i) => {
      const next = (i + 1) % ground.length;
      const b = ground[next];
      if (over[i] <= 0) kept.push(a);
      if (over[i] <= 0 !== over[next] <= 0) {
        const t = over[i] / (over[i] - over[next]);
        // Where the page is left, the new side starts. Where it is entered again, the old one goes on.
        kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, over[i] <= 0 ? other : a[2]]);
      }
    });
    ground = kept;
    if (!ground.length) break;
  }
  return ground;
}

function middleOf(ground) {
  let area = 0;
  let x = 0;
  let y = 0;
  ground.forEach(([ax, ay], i) => {
    const [bx, by] = ground[(i + 1) % ground.length];
    const cross = ax * by - bx * ay;
    area += cross * 3;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  });
  return Math.abs(area) < 0.01 ? ground[0] : [x / area, y / area];
}

function step() {
  now += 1;
  if (now >= nextGuest) {
    if (crowd.length >= most) crowd.splice(floor(random(crowd.length)), 1);
    letIn(random(w), random(h));
    nextGuest = now + floor(random(150, 330));
  }
  moveUp(calm);
}

function tap(x, y) {
  if (crowd.length >= most + 12) crowd.shift();
  letIn(x, y);
  moveUp(0);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render() {
  background(colors[4]);
  const gap = Math.sqrt(w * h) * 0.009;
  strokeJoin(ROUND);
  for (const { x, y, ground } of crowd) {
    if (ground.length < 3) continue;
    const sides = new Set(ground.map((corner) => corner[2]).filter(Boolean)).size;
    const kind = Math.max(0, Math.min(3, sides - 4));
    const inks = [colors[plan.inks[kind]], colors[4]];
    for (let i = 0; i < plan.bands; i += 1) {
      const part = 1 - i / plan.bands;
      fill(inks[i % 2]);
      stroke(i ? inks[i % 2] : colors[4]);
      strokeWeight(i ? 0.5 : gap);
      beginShape();
      for (const [ax, ay] of ground) vertex(x + (ax - x) * part, y + (ay - y) * part);
      endShape(CLOSE);
    }
    // The person
    const near = Math.min(...ground.map(([ax, ay], i) => {
      const [bx, by] = ground[(i + 1) % ground.length];
      return Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / (Math.hypot(bx - ax, by - ay) || 1);
    }));
    noStroke();
    fill(inks[plan.bands % 2]);
    circle(x, y, Math.min((near * 1.15) / plan.bands, Math.sqrt(w * h) * 0.2));
  }
  Grain.cover(paperGrain);
}
