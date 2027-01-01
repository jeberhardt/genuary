// Will It Stop? Genuary 2027, day 1: "No AI could do this."
// Each strip is the printed history of one small Turing machine, a program on an endless tape.
//
// The machines use whole numbers only, so they run the same way in every browser.

const TAPE = 30; // tape cells across a strip
const TRIAL = 1500; // steps in the trial run
const MIDDLE = 40; // where the trial run starts on its longer tape
const PATIENCE = 5000; // steps before a strip is cut
const REST = 360; // frames a finished strip stays
const SLIDE = 70; // frames it takes to slide away
const SHAPES = [[5, 2], [4, 3], [3, 4], [4, 4], [3, 3]]; // states and symbols
const [RUNNING, STOPPED, CUT] = [0, 1, 2];

let W;
let strips;
let speed;
let inks; // palette colours as numbers
let paperGrain;
let inkGrain;

function setup() {
  Piece.setup({
    version: '1',
    day: 1,
    title: 'Will It Stop?',
    theme: 'No AI could do this.',
    meaning: 'Each strip is a small computer program running. It is proven that no method, and so no AI, can look at every possible program and say whether it will ever stop. All anyone can do is let it run and watch.',
    hint: 'Guess whether a strip will stop. Tap it to cut it off and load a new program.',
    palette: { name: 'Punch Card', colors: ['#F2E6C4', '#E8623A', '#3F8F8B', '#E9A6B3', '#22243D'] },
    settings: [
      { name: 'strips', label: 'Programs at once', min: 2, max: 9, step: 1, value: 5 },
      { name: 'speed', label: 'Paper speed', min: 1, max: 6, step: 1, value: 2 },
    ],
    rules: [
      'Each strip is one program: a Turing machine, the simplest kind of computer. It has an endless tape of blank cells and a few rules. Each rule says what to write, whether to move up or down one cell, and which rule comes next. One rule says stop.',
      'The tape runs across the strip. Every step prints it again, a little further along, so the strip is the program’s whole history. Each colour is a symbol on the tape, and the darkest line is where the program was working.',
      'A solid end means that the program stopped by itself. A zigzag end means that it needed more paper than the strip has, or was cut off after 5,000 steps. Then we don’t know whether it would ever have stopped.',
      'The mathematics is the halting problem. In 1936 Alan Turing proved that no method can look at every program and say whether it will stop. That limit holds for people, computers and AI alike. Some programs can be settled one by one: it took until 2024 to prove that the longest-running five-rule, two-symbol program that stops does so after 47,176,870 steps. More about it: wiki.bbchallenge.org/wiki/BB(5)',
      'Each program is made at random, then given a trial run of up to 1,500 steps. It is thrown away if it stops within 32 steps, runs out of paper within 700, barely moves, or falls into an exact loop. The trial can’t say whether the others ever stop.',
      'A finished strip rests, slides away, and makes room for another. The piece runs for 36,000 frames, about ten minutes, and then holds still.',
    ],
    chances: [
      'Strips: how wide each one is, which side it is fed from, and how far it has run when the piece opens.',
      'Programs: how many rules and symbols each has, and everything the rules say.',
      'Colours: which colour stands for which symbol in each program.',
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
  W = w;
  speed = (settings.speed * Math.sqrt(w * h)) / 1600;
  inks = palette.colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));

  Piece.chance('grain');
  paperGrain = Grain.tile(palette.colors[4], 0.3, 0.16);
  inkGrain = Grain.tile(palette.colors[0], 0.2, 0.55);

  Piece.chance('strips');
  const shares = Array.from({ length: settings.strips }, (_, i) => (i === 0 ? random(2.4, 3.2) : random(0.7, 1.7)));
  const order = shuffle(shares);
  const total = order.reduce((a, b) => a + b, 0);
  const gap = (h * 0.16) / (settings.strips + 1);
  let y = gap;
  strips = order.map((share) => {
    const size = ((h - gap * (settings.strips + 1)) * share) / total;
    const cell = size / TAPE;
    const room = Math.ceil(w / cell) + 2;
    const film = document.createElement('canvas'); // the last `room` columns, one pixel to a cell
    film.width = room;
    film.height = TAPE;
    const strip = { y, size, cell, room, film, pen: film.getContext('2d'), mirrored: random() < 0.5, head: random(0.3, 0.95) };
    y += size + gap;
    return strip;
  });

  Piece.chance('programs'); // last, because it carries on while the piece runs
  for (const strip of strips) {
    load(strip);
    const columns = (strip.head * w) / strip.cell;
    while (strip.printed < columns && strip.state === RUNNING) printColumn(strip);
  }
}

// ---- Programs ---------------------------------------------------------------------------------

function makeProgram() {
  const [states, symbols] = random(SHAPES);
  const stop = floor(random(1, states * symbols)); // never the very first rule
  const rules = Array.from({ length: states * symbols }, (_, i) => ({
    write: floor(random(symbols)),
    move: random() < 0.5 ? -1 : 1,
    next: i === stop ? -1 : floor(random(states)),
  }));
  return { symbols, rules };
}

const start = (program, length, at) => ({ ...program, tape: new Uint8Array(length), at, rule: 0, steps: 0 });

// Takes one step, and says what state the program is in afterwards.
function advance(run) {
  const { write, move, next } = run.rules[run.rule * run.symbols + run.tape[run.at]];
  run.tape[run.at] = write;
  run.at += move;
  run.steps += 1;
  if (next < 0) return STOPPED;
  run.rule = next;
  return run.at < 0 || run.at >= run.tape.length ? CUT : RUNNING;
}

// A trial run weeds out programs that end at once or repeat exactly, and returns where to start the
// others so that their marks sit in the middle of the strip, or -1. Brent's method finds the repeats:
// it compares each moment with one remembered moment, and remembers a new one at every power of two.
function tryOut(program) {
  const run = start(program, MIDDLE * 2, MIDDLE);
  let memory = { at: -1, rule: -1, tape: run.tape };
  let renew = 1;
  let low = MIDDLE;
  let high = MIDDLE;
  let state = RUNNING;
  while (run.steps < TRIAL && state === RUNNING) {
    state = advance(run);
    low = Math.min(low, run.at);
    high = Math.max(high, run.at);
    if (high - low >= TAPE) {
      if (run.steps < 700) return -1;
      if (run.at === low) low += 1; // leave out the step that ran off the paper
      else high -= 1;
      break;
    }
    if (run.at === memory.at && run.rule === memory.rule && run.tape.every((s, i) => s === memory.tape[i])) return -1;
    if (run.steps === renew) {
      memory = { at: run.at, rule: run.rule, tape: run.tape.slice() };
      renew *= 2;
    }
  }
  if (state === STOPPED ? run.steps < 32 : high - low < TAPE * 0.4) return -1;
  return Math.min(TAPE - 1, Math.max(0, MIDDLE - low + Math.floor((TAPE - 1 - (high - low)) / 2)));
}

function load(strip) {
  let program = makeProgram();
  let at = tryOut(program);
  for (let i = 0; i < 20000 && at < 0; i += 1) {
    program = makeProgram();
    at = tryOut(program);
  }
  // Blank tape is usually the palette's lightest or darkest colour. The worked cell always contrasts with it.
  const ground = random([0, 0, 4, 4, 1, 2, 3]);
  const others = shuffle([1, 2, 3].map((c) => (c === ground ? 0 : c)));
  Object.assign(strip, {
    run: start(program, TAPE, Math.max(0, at)), colors: [ground, ...others, ground === 4 ? 0 : 4],
    state: RUNNING, printed: 0, fed: 0, idle: 0,
  });
}

// Prints the tape as one more column, then lets the program take a step.
function printColumn(strip) {
  const { run, pen, room } = strip;
  const column = pen.createImageData(1, TAPE);
  for (let i = 0; i < TAPE; i += 1) {
    column.data.set([...inks[strip.colors[i === run.at ? 4 : run.tape[i]]], 255], i * 4);
  }
  pen.putImageData(column, strip.printed % room, 0);
  strip.printed += 1;
  strip.state = advance(run);
  if (run.steps >= PATIENCE && strip.state === RUNNING) strip.state = CUT;
}

// ---- Moving -----------------------------------------------------------------------------------

function step() {
  for (const strip of strips) {
    if (strip.state === RUNNING) {
      strip.fed += speed / strip.cell;
      while (strip.fed >= 1 && strip.state === RUNNING) {
        strip.fed -= 1;
        printColumn(strip);
      }
    } else {
      strip.idle += 1;
      if (strip.idle > REST + SLIDE) load(strip);
    }
  }
}

function tap(x, y) {
  const strip = strips.find((s) => y >= s.y && y <= s.y + s.size);
  if (!strip) return;
  if (strip.state === RUNNING) strip.state = CUT;
  strip.idle = Math.max(strip.idle, REST - 30);
}

// ---- Drawing ----------------------------------------------------------------------------------

function render({ palette }) {
  background(palette.colors[0]);
  const context = drawingContext;
  const snap = (n) => Math.round(n * pixelDensity()) / pixelDensity();
  const grainInk = context.createPattern(inkGrain, 'repeat');
  grainInk.setTransform(new DOMMatrix().scale(1 / pixelDensity()));

  for (const strip of strips) {
    const { size, cell, room, film, printed, state } = strip;
    const cap = size * 0.3;
    const away = Math.max(0, strip.idle - REST) / SLIDE;
    const printedTo = printed * cell;
    // The printing end moves across the window, then holds still while the paper moves instead.
    const end = snap(Math.min(printedTo, W - cap * 1.5) - away * away * (W + cap));
    const origin = end - printedTo; // where the strip began

    context.save();
    context.translate(strip.mirrored ? W : 0, strip.y);
    context.scale(strip.mirrored ? -1 : 1, 1);

    // The printed part, in the two pieces that the film is stored in.
    context.imageSmoothingEnabled = false;
    const first = Math.max(0, printed - room);
    const split = first + room - (first % room);
    for (const [from, to] of [[first, Math.min(split, printed)], [split, printed]]) {
      if (to <= from) continue;
      const x = snap(origin + from * cell);
      context.drawImage(film, from % room, 0, to - from, TAPE, x, 0, snap(origin + to * cell) - x, size);
    }

    // The edges of the paper.
    context.fillStyle = palette.colors[4];
    const line = Math.max(1, size * 0.008);
    context.fillRect(0, 0, Math.max(0, end), line);
    context.fillRect(0, size - line, Math.max(0, end), line);

    context.beginPath();
    if (state === STOPPED) {
      context.moveTo(end, 0);
      context.lineTo(end + cap * 0.35, 0);
      context.arc(end + cap * 0.35, size / 2, size / 2, -Math.PI / 2, Math.PI / 2);
      context.lineTo(end, size);
    } else if (state === CUT) {
      const teeth = 9;
      context.moveTo(end, 0);
      for (let i = 0; i < teeth; i += 1) {
        context.lineTo(end + cap * 0.32, ((i + 0.5) / teeth) * size);
        context.lineTo(end, ((i + 1) / teeth) * size);
      }
    } else {
      context.rect(end, 0, Math.max(1.5, cell * 0.8), size);
    }
    context.fill();
    context.fillStyle = grainInk;
    context.fill();
    context.restore();
  }
  // Specks of paper over the ink. On bare paper they don't show.
  Grain.cover(inkGrain);
  Grain.cover(paperGrain);
}
