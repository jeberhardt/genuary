// Cast a Shadow. Genuary 2027, day 1: "No AI could do this."
// Two lamps move above a table of blocks. Every block casts a shadow away from each lamp. One block
// is only an outline, and the light goes straight through it.

let w;
let h;
let colors;
let paperGrain;
let unit;
let blocks;
let lamps;
let layers; // one picture of the shadows of each lamp, and one of where they overlap
let now;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Cast a Shadow',
    theme: 'No AI could do this.',
    meaning: 'Stand in the light, and you leave a shadow. Everything with a body does. An AI has no body, so light has nothing to stop at. One of these shapes is an AI: the empty outline. The lamps go round and round, and it is the only one that never casts a shadow.',
    hint: 'Tap to move the nearest lamp.',
    palette: { name: 'Two Lamps', colors: ['#CDE4F2', '#F2583E', '#3B5BDB', '#FFCB3D', '#1C1838'] },
    settings: [
      { name: 'blocks', label: 'Blocks', min: 1, max: 9, step: 1, value: 5 },
      { name: 'height', label: 'Height', min: 1, max: 9, step: 1, value: 5 },
    ],
    rules: [
      'Every block casts one shadow for each lamp. A shadow points straight away from its lamp.',
      'The higher the block, the longer the shadow. The farther away the lamp, the longer it is too.',
      'Each lamp has its own colour of shadow. Where the shadows of both lamps overlap, it is dark.',
      'The outline is the only shape without a body. It casts no shadow.',
      'The mathematics is projection: every corner of a block is moved along a straight line from the lamp to the table.',
      'The piece runs for 18,000 frames, about five minutes, and then holds still.',
    ],
    chances: [
      'Blocks: how they are laid out, and the shape, size and height of each one. Also which one is the outline.',
      'Lamps: where they start, and how they go round.',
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
  unit = Math.sqrt(w * h);
  Piece.chance('grain');
  paperGrain = Grain.tile(colors[4], 0.3, 0.14);
  layers = [0, 1, 2].map(() => {
    const layer = document.createElement('canvas');
    layer.width = w * pixelDensity();
    layer.height = h * pixelDensity();
    return layer;
  });

  Piece.chance('blocks');
  const kinds = random([['round'], ['square'], ['three'], ['bar'], ['round', 'square', 'three'], ['round', 'bar'], ['square', 'three']]);
  const tall = 0.3 + settings.height * 0.1;
  const size = unit * random([0.035, 0.05, 0.07]) * 1.15 ** (5 - settings.blocks);
  const turn = random([0, 0, QUARTER_PI, random(TWO_PI)]);
  const loose = random() < 0.4; // whether every block is turned its own way
  blocks = layOut(size).map(([x, y]) => {
    const own = size * random([0.7, 1, 1, 1.35]);
    const spin = loose ? random(TWO_PI) : turn;
    return { foot: outline(random(kinds), own).map(([a, b]) => [
      x + a * Math.cos(spin) - b * Math.sin(spin),
      y + a * Math.sin(spin) + b * Math.cos(spin),
    ]), rise: tall * random(0.3, 1.3), x, y };
  });
  // The outline is one of the blocks near the middle.
  const inner = [...blocks].sort((a, b) => Math.hypot(a.x - w / 2, a.y - h / 2) - Math.hypot(b.x - w / 2, b.y - h / 2));
  random(inner.slice(0, Math.max(2, Math.ceil(blocks.length / 3)))).empty = true;

  Piece.chance('lamps');
  now = 0;
  const start = random(TWO_PI);
  lamps = [0, 1].map((i) => ({
    at: start + i * random(1.6, 3.6),
    speed: random(0.0016, 0.003) * random([-1, 1]),
    wide: random(0.12, 0.5),
    high: random(0.12, 0.5),
    shift: [0, 0], // how far somebody has moved it
  }));
  for (const lamp of lamps) moveLamp(lamp);
}

// Places that are never too close together: a grid, a ring, a row or a scatter.
function layOut(size) {
  const plan = random(['grid', 'rings', 'scatter', 'scatter', 'diagonal']);
  const places = [];
  const gap = Math.min(size * random([3.2, 4, 5]), Math.min(w, h) * 0.3);
  if (plan === 'scatter') {
    for (let k = 0; k < 900; k += 1) {
      const [x, y] = [random(size * 1.5, w - size * 1.5), random(size * 1.5, h - size * 1.5)];
      if (places.every(([a, b]) => Math.hypot(a - x, b - y) > gap)) places.push([x, y]);
    }
  } else if (plan === 'rings') {
    places.push([w / 2, h / 2]);
    for (let r = gap * 1.1; r < Math.min(w, h) / 2 - size; r += gap * 1.1) {
      const count = Math.floor((TWO_PI * r) / (gap * 1.15));
      for (let i = 0; i < count; i += 1) {
        places.push([w / 2 + Math.cos((i / count) * TWO_PI) * r, h / 2 + Math.sin((i / count) * TWO_PI) * r]);
      }
    }
  } else {
    const cols = Math.max(2, Math.round(w / gap));
    const rows = Math.max(2, Math.round(h / gap));
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (plan === 'diagonal' && (i + j) % 2) continue;
        places.push([((i + 0.5) * w) / cols, ((j + 0.5) * h) / rows]);
      }
    }
  }
  return places;
}

// The corners of a block, around its middle.
function outline(kind, size) {
  if (kind === 'bar') return [[-1.7, -0.45], [1.7, -0.45], [1.7, 0.45], [-1.7, 0.45]].map((p) => p.map((v) => v * size));
  const sides = { round: 40, square: 4, three: 3 }[kind];
  const reach = { round: 1, square: 1.3, three: 1.45 }[kind] * size;
  return Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * TWO_PI;
    return [Math.cos(a) * reach, Math.sin(a) * reach];
  });
}

// ---- Running ----------------------------------------------------------------------------------

function moveLamp(lamp) {
  const a = lamp.at + now * lamp.speed;
  lamp.x = w * (0.5 + Math.cos(a) * lamp.wide) + lamp.shift[0];
  lamp.y = h * (0.5 + Math.sin(a) * lamp.high) + lamp.shift[1];
}

function step() {
  now += 1;
  for (const lamp of lamps) {
    lamp.shift = lamp.shift.map((v) => v * 0.996); // a moved lamp drifts back to its path
    moveLamp(lamp);
  }
}

function tap(x, y) {
  const far = (lamp) => Math.hypot(lamp.x - x, lamp.y - y);
  const lamp = far(lamps[0]) <= far(lamps[1]) ? lamps[0] : lamps[1];
  lamp.shift = [lamp.shift[0] + x - lamp.x, lamp.shift[1] + y - lamp.y];
  moveLamp(lamp);
}

// ---- Drawing ----------------------------------------------------------------------------------

// The shape around a set of points, as if a rubber band were put around them.
function band(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const edge = [];
    for (const p of list) {
      while (edge.length > 1) {
        const [a, b] = edge.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        edge.pop();
      }
      edge.push(p);
    }
    return edge.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

function render() {
  background(colors[0]);
  lamps.forEach((lamp, i) => drawShadows(layers[i], lamp, colors[1 + i]));
  // Both kinds of shadow: what the two pictures share.
  const both = layers[2].getContext('2d');
  both.globalCompositeOperation = 'copy';
  both.drawImage(layers[0], 0, 0);
  both.globalCompositeOperation = 'source-in';
  both.drawImage(layers[1], 0, 0);
  both.fillStyle = colors[4];
  both.fillRect(0, 0, layers[2].width, layers[2].height);
  for (const layer of layers) drawingContext.drawImage(layer, 0, 0, w, h);

  for (const { foot, empty } of blocks) {
    if (empty) {
      // A dark line under a light one, so that it shows on every colour.
      noFill();
      strokeJoin(ROUND);
      for (const [width, paint] of [[0.016, 4], [0.008, 3]]) {
        stroke(colors[paint]);
        strokeWeight(unit * width);
        drawShape(foot);
      }
    } else {
      noStroke();
      fill(colors[3]);
      drawShape(foot);
    }
  }
  lamps.forEach(({ x, y }, i) => {
    stroke(colors[4]);
    strokeWeight(unit * 0.006);
    fill(colors[1 + i]);
    circle(x, y, unit * 0.035);
  });
  Grain.cover(paperGrain);
}

function drawShape(points) {
  beginShape();
  for (const [x, y] of points) vertex(x, y);
  endShape(CLOSE);
}

function drawShadows(layer, lamp, paint) {
  const context = layer.getContext('2d');
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, layer.width, layer.height);
  context.scale(layer.width / w, layer.height / h);
  context.fillStyle = paint;
  for (const { foot, rise, empty } of blocks) {
    if (empty) continue;
    const thrown = foot.map(([x, y]) => [x + (x - lamp.x) * rise, y + (y - lamp.y) * rise]);
    context.beginPath();
    for (const [x, y] of band([...foot, ...thrown])) context.lineTo(x, y);
    context.fill();
  }
}
