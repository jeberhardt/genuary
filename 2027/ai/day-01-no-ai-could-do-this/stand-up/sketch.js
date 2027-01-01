// Stand Up. Genuary 2027, day 1: "No AI could do this."
// A stadium crowd doing the wave. Nobody leads it: each person only watches the people nearby.
//
// Who stands, and when, is worked out in whole numbers once the seats are laid out. Sines place the seats
// and turn the people, and the crowd's decisions use distances rounded to whole numbers.

const REACH = 3; // how many seats away people watch
const PUSH = 26; // frames a person who stands keeps nudging the others
const UP = 15; // frames to stand up
const HOLD = 34; // frame at which they start to sit down
const DOWN = 62; // frame at which they are sitting again
const RECOVER = 190; // frames before they will stand again
const FORGET = 1500; // frames it takes to stop being bored by one wave
const POSES = 12;

let seat; // the width of a seat
let middle; // the middle of the stadium
let people;
let standing; // everyone who has reacted and not yet recovered
let aisles;
let innerRadius;
let outerRadius;
let sprites;
let now;
let nextTry;
let backdrop;
let paperGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Stand Up',
    theme: 'No AI could do this.',
    meaning: 'A stadium wave needs thousands of bodies in seats, each deciding to get up because the people beside them did. An AI has no seat, no neighbours and nothing to stand up with. It can only draw the crowd.',
    hint: 'Tap the crowd to get a group on its feet. If enough people see it, a wave starts.',
    palette: { name: 'Home Game', colors: ['#9CCB86', '#E5383B', '#FFC93C', '#FBF4E4', '#1F2A5A'] },
    settings: [
      { name: 'seats', label: 'Seats across', min: 18, max: 40, step: 1, value: 27 },
      { name: 'mood', label: 'How willing people are', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'To do this, you need a body, a seat and thousands of people who don’t know each other. The stadium is a full ring. Most of it is out of view, so a wave that leaves on one side can come back on the other.',
      'Each person watches the seats up to three away, and close neighbours count most. When enough of them are standing, that person stands too, throws up their arms and sits down.',
      'People notice a wave coming from their left-hand side of the picture more than from the right, so it usually travels clockwise.',
      'After standing, a person needs about three seconds before they will do it again. Each wave also bores them for a while, so waves die out in the end.',
      'The mathematics is an excitable medium, the kind of model used for forest fires and heart tissue. Illés Farkas, Dirk Helbing and Tamás Vicsek used it in 2002 to explain real stadium waves. They found that a few dozen people can start one, and that it moves about 20 seats a second. This one is slower, so that you can watch it: arxiv.org/abs/cond-mat/0210073',
      'A few people are reading the paper and never stand.',
      'The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Stadium: where the pitch and the aisles are.',
      'People: their shirts and heads, which seats are empty, who is reading, how quickly each one reacts and how easily they are persuaded.',
      'Attempts: when and where a group in the crowd tries to start a wave, and how many join in. Small groups usually fail.',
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
  seat = Math.sqrt(w * h) / settings.seats;

  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  const inkGrain = Grain.tile(palette.colors[0], 0.16, 0.5);

  Piece.chance('stadium');
  const size = Math.max(h, w * 0.75);
  middle = { x: w * random(0.25, 0.75), y: h + size * random(0.1, 0.25) };
  innerRadius = middle.y - h + size * random(0.12, 0.2);
  const far = Math.sqrt(Math.max(middle.x, w - middle.x) ** 2 + middle.y ** 2);
  const rowCount = Math.ceil((far - innerRadius) / (seat * 0.82)) + 2;
  outerRadius = innerRadius + rowCount * seat * 0.82;
  const aisleCount = floor(random(12, 19));
  const firstAisle = random(6.283);
  aisles = Array.from({ length: aisleCount }, (_, i) => (firstAisle + (i / aisleCount) * 2 * Math.PI) % (2 * Math.PI));

  Piece.chance('people');
  const blocks = aisles.map(() => ({ shirt: random([1, 1, 2, 3, 4]), striped: random() < 0.3, other: random([1, 2, 3, 4]) }));
  const rows = [];
  people = [];
  for (let r = rowCount - 1; r >= 0; r -= 1) { // from the back, so that the front rows are drawn on top
    const radius = innerRadius + (r + 0.35) * seat * 0.82;
    const count = Math.floor((2 * Math.PI * radius) / seat);
    const offset = random(6.283 / count);
    rows[r] = { radius, count, offset, seats: new Array(count).fill(null) };
    for (let i = 0; i < count; i += 1) {
      const angle = offset + (i / count) * 2 * Math.PI;
      const block = (((angle - aisles[0]) / (2 * Math.PI)) * aisleCount + aisleCount * 2) % aisleCount;
      const fromAisle = Math.min(block % 1, 1 - (block % 1)) * ((2 * Math.PI) / aisleCount) * radius;
      const empty = random() < 0.025;
      const mix = random();
      const { shirt, striped, other } = blocks[Math.floor(block)];
      const wears = mix < 0.2 ? random([1, 2, 3, 4]) : striped && r % 4 < 2 ? other : shirt;
      const person = {
        r, i, angle,
        x: middle.x + Math.cos(angle) * radius,
        y: middle.y + Math.sin(angle) * radius,
        shirt: wears,
        head: random([0, 1, 2, 3, 3].filter((c) => c !== wears)),
        reading: random() < 0.006,
        reaction: floor(random(9, 19)),
        stubborn: random(0.8, 1.2),
        sway: random(1),
        pace: 1 / random(160, 420),
        nudges: 0, // how strongly the people nearby are standing right now
        clock: 0, // frames since they decided to stand, or 0
        bored: 0,
        last: 0,
        watchers: [],
      };
      if (empty || fromAisle < seat * 0.8) continue;
      rows[r].seats[i] = person;
      people.push(person);
    }
  }
  introduce(rows, settings.mood);
  for (const person of people) {
    person.visible = person.x > -seat * 2 && person.x < w + seat * 2 && person.y > -seat * 2 && person.y < h + seat * 3;
  }
  makeSprites(palette.colors, inkGrain);
  paintBackdrop(w, h, palette.colors, rows);

  Piece.chance('attempts'); // last, because it carries on while the piece runs
  standing = [];
  now = 0;
  nextTry = 0;
  const opening = people.filter((p) => p.visible);
  const first = random(opening);
  rouse(first.x, first.y, seat * 4.5);
  nextTry = floor(random(500, 900));
  for (let i = 0; i < 70; i += 1) moveCrowd();
}

// Works out who watches whom, and how much each person counts to each other.
function introduce(rows, mood) {
  for (const person of people) {
    let total = 0;
    for (let r = person.r - REACH; r <= person.r + REACH; r += 1) {
      const row = rows[r];
      if (!row) continue;
      const nearest = Math.round(((person.angle - row.offset) / (2 * Math.PI)) * row.count);
      for (let k = -REACH - 1; k <= REACH + 1; k += 1) {
        const other = row.seats[(nearest + k + row.count) % row.count];
        if (!other || other === person) continue;
        const distance = Math.sqrt((other.x - person.x) ** 2 + (other.y - person.y) ** 2) / seat;
        if (distance > REACH + 0.3) continue;
        const side = k < 0 ? 1 : k > 0 ? 0.45 : 0.8;
        const weight = Math.round((100 * side) / (0.6 + distance));
        other.watchers.push([person, weight]);
        total += weight;
      }
    }
    person.needed = Math.round(total * (0.36 - mood * 0.022) * person.stubborn);
  }
}

// ---- The wave ---------------------------------------------------------------------------------

function decide(person, patience = 1) {
  if (person.clock || person.reading) return;
  const bored = Math.max(0, person.bored - (now - person.last) / FORGET);
  if (person.nudges < person.needed * (1 + bored * 0.16) * patience) return;
  person.clock = 1;
  person.bored = bored + 1;
  person.last = now;
  standing.push(person);
}

function rouse(x, y, radius) {
  for (const person of people) {
    const dx = person.x - x;
    const dy = person.y - y;
    if (dx * dx + dy * dy < radius * radius) decide(person, 0);
  }
}

function moveCrowd() {
  for (const person of [...standing]) {
    person.clock += 1;
    const up = person.clock - person.reaction;
    if (up === 0) {
      for (const [other, weight] of person.watchers) {
        other.nudges += weight;
        decide(other);
      }
    } else if (up === PUSH) {
      for (const [other, weight] of person.watchers) other.nudges -= weight;
    } else if (up >= RECOVER) {
      person.clock = 0;
    }
  }
  standing = standing.filter((person) => person.clock);
  now += 1;
}

function step() {
  if (now >= nextTry) {
    const person = random(people);
    rouse(person.x, person.y, seat * random(1.5, 4.5));
    nextTry = now + floor(random(400, 1000));
  }
  moveCrowd();
}

function tap(x, y) {
  rouse(x, y, seat * 3.6);
}

// ---- Drawing ----------------------------------------------------------------------------------

// Every shirt and head in every pose, drawn once.
function makeSprites(colors, inkGrain) {
  sprites = [];
  const scale = pixelDensity();
  const side = Math.ceil(seat * 3 * scale);
  for (let shirt = 1; shirt < 5; shirt += 1) {
    for (let head = 0; head < 4; head += 1) {
      for (let pose = 0; pose <= POSES; pose += 1) { // the last pose is reading the paper
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = side;
        const pen = canvas.getContext('2d');
        pen.scale(scale * seat, scale * seat);
        pen.translate(1.5, 2.3);
        drawPerson(pen, colors, shirt, head, pose === POSES ? 0 : pose / (POSES - 1), pose === POSES);
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalCompositeOperation = 'source-atop';
        pen.fillStyle = pen.createPattern(inkGrain, 'repeat');
        pen.fillRect(0, 0, side, side);
        (sprites[shirt * 4 + head] ??= []).push(canvas);
      }
    }
  }
}

// One person, in units of one seat, with the seat's edge at 0, 0.
function drawPerson(pen, colors, shirt, head, up, reading) {
  const rise = -0.5 * up;
  pen.lineWidth = 0.06;
  pen.strokeStyle = colors[4];
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  // Arms, from hanging down to straight up, behind the body.
  if (up > 0) {
    for (const sideways of [-1, 1]) {
      const angle = -1.2 + up * 2.55;
      const hand = [sideways * (0.33 + Math.cos(angle) * 0.62), rise - 0.5 - Math.sin(angle) * 0.72];
      for (const [width, color] of [[0.28, colors[4]], [0.17, shirt === 4 ? colors[3] : colors[shirt]]]) {
        pen.strokeStyle = color;
        pen.lineWidth = width;
        pen.beginPath();
        pen.moveTo(sideways * 0.3, rise - 0.45);
        pen.lineTo(...hand);
        pen.stroke();
      }
      pen.fillStyle = colors[head];
      pen.strokeStyle = colors[4];
      pen.lineWidth = 0.05;
      pen.beginPath();
      pen.arc(...hand, 0.12, 0, 7);
      pen.fill();
      pen.stroke();
    }
  }
  pen.lineWidth = 0.06;
  pen.fillStyle = colors[shirt];
  pen.strokeStyle = shirt === 4 ? colors[3] : colors[4];
  pen.beginPath();
  pen.moveTo(-0.45, 0.6);
  pen.lineTo(-0.45, rise - 0.25);
  pen.bezierCurveTo(-0.45, rise - 0.72, 0.45, rise - 0.72, 0.45, rise - 0.25);
  pen.lineTo(0.45, 0.6);
  pen.fill();
  pen.stroke();
  pen.strokeStyle = colors[4];
  pen.fillStyle = colors[head];
  pen.beginPath();
  pen.arc(0, rise - 0.76, 0.25, 0, 7);
  pen.fill();
  pen.stroke();
  if (reading) {
    pen.fillStyle = colors[3];
    pen.fillRect(-0.52, -0.78, 1.04, 0.66);
    pen.strokeRect(-0.52, -0.78, 1.04, 0.66);
    pen.beginPath();
    pen.moveTo(0, -0.78);
    pen.lineTo(0, -0.12);
    for (const x of [-0.42, 0.1]) {
      for (const y of [-0.62, -0.46, -0.3]) {
        pen.moveTo(x, y);
        pen.lineTo(x + 0.32, y);
      }
    }
    pen.stroke();
  }
}

// The pitch, the steps and the aisles, which never change.
function paintBackdrop(w, h, colors, rows) {
  backdrop = document.createElement('canvas');
  backdrop.width = w * pixelDensity();
  backdrop.height = h * pixelDensity();
  const pen = backdrop.getContext('2d');
  pen.scale(pixelDensity(), pixelDensity());
  pen.fillStyle = colors[4];
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = colors[0];
  pen.lineWidth = seat * 0.08;
  for (const { radius } of rows) {
    for (const aisle of aisles) {
      const half = (seat * 0.5) / radius;
      pen.beginPath();
      pen.arc(middle.x, middle.y, radius, aisle - half, aisle + half);
      pen.stroke();
    }
  }
  const disc = (radius, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(middle.x, middle.y, radius, 0, 7);
    pen.fill();
  };
  disc(innerRadius - seat * 0.35, colors[3]);
  disc(innerRadius - seat * 0.9, colors[0]);
  pen.strokeStyle = colors[3];
  pen.lineWidth = seat * 0.12;
  pen.beginPath();
  pen.arc(middle.x, middle.y, innerRadius - seat * 1.7, 0, 7);
  pen.stroke();
}

function render({ width: w, height: h }) {
  const context = drawingContext;
  context.drawImage(backdrop, 0, 0, w, h);
  const scale = pixelDensity();
  const fine = scale * seat; // pixels in one seat
  for (const person of people) {
    if (!person.visible) continue;
    const up = person.clock - person.reaction;
    let height = 0;
    if (person.clock && up > 0 && up < DOWN) {
      const t = up < UP ? up / UP : up < HOLD ? 1 : 1 - (up - HOLD) / (DOWN - HOLD);
      height = t * t * (3 - 2 * t);
    }
    const sway = (Math.abs(((now * person.pace + person.sway) % 1) - 0.5) - 0.25) * 0.3;
    const pose = person.reading ? POSES : Math.round(height * (POSES - 1));
    const lean = person.angle + Math.PI / 2 + sway * 0.35;
    const [c, s] = [Math.cos(lean) * scale, Math.sin(lean) * scale];
    context.setTransform(c, s, -s, c, person.x * scale, person.y * scale);
    // Most people are sitting, and copying only the part of the picture they fill is much faster.
    const [x, y, across, down] = pose === 0 ? [0.95, 1.2, 1.1, 1.75] : [0.2, 0, 2.6, 2.95];
    context.drawImage(sprites[person.shirt * 4 + person.head][pose], x * fine, y * fine, across * fine, down * fine,
      (x - 1.5) * seat, (y - 2.3) * seat, across * seat, down * seat);
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  Grain.cover(paperGrain);
}
