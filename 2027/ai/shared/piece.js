// Runs a sketch under the three rules, and adds the control panel. See README.md in this folder.
window.Piece = (() => {
  const MAX_EVENTS = 500;
  const MAX_SIDE = 6000;
  const HEX = /^#[0-9a-f]{6}$/i;
  const STEPS_PER_DRAW = 600; // how much of a replay to run before letting the page respond

  let sketch; // the definition passed to setup()
  let values; // everything needed to reproduce the piece
  let palettes;
  let canvas;
  let ui;
  let nextEvent = 0; // the first recorded event that hasn't been applied yet
  let target = 0; // the frame to replay up to
  let playing = true;
  let framed = false; // true while showing a piece at the size it was recorded at, scaled to fit

  // ---- Chance -------------------------------------------------------------------------------

  // Starts the recorded chance for one named decision. Each name gets its own sequence from the
  // seed, so changing how much chance one decision uses doesn't disturb the others.
  function chance(name) {
    let hash = 2166136261;
    for (const character of `${values.seed}/${name}`) {
      hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    }
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = (hash ^ (hash >>> 13)) >>> 0;
    randomSeed(hash);
    noiseSeed(hash);
  }

  // The only chance that isn't drawn from the seed is the choice of the seed itself, and it is recorded.
  const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1e8;

  // ---- Address ------------------------------------------------------------------------------

  // The address carries the seed, so that reloading or sharing it starts from the same one. When the
  // day's page picked this idea, `of` is how many it picked from: the idea is number seed % of.
  const address = new URLSearchParams(location.search);
  const addressSeed = () => (/^\d{1,8}$/.test(address.get('seed') ?? '') ? Number(address.get('seed')) : null);

  function rememberSeed() {
    for (const name of ['piece', 'of']) if (values.seed !== addressSeed()) address.delete(name);
    address.set('seed', values.seed);
    history.replaceState(null, '', `?${address}`);
  }

  // Where this idea sits among the day's ideas, on pages that load the day's ideas.js.
  function place() {
    const ideas = window.DAY?.ideas ?? [];
    const index = ideas.findIndex(({ folder }) => location.pathname.split('/').includes(folder));
    if (index < 0) return null;
    const of = Number(address.get('of'));
    const picked = of > 0 && values.seed === addressSeed() && values.seed % of === index;
    return { index, count: ideas.length, text: picked
      ? `${index + 1} of ${of}, picked at random by the seed: ${values.seed} divided by ${of} leaves ${index}`
      : `${index + 1} of ${ideas.length}` };
  }

  // ---- Recorded values ----------------------------------------------------------------------

  function windowSize() {
    return {
      width: Math.min(MAX_SIDE, Math.max(1, window.innerWidth)),
      height: Math.min(MAX_SIDE, Math.max(1, window.innerHeight)),
      // Whole steps of 0.25 keep the value readable. Above 2 the extra detail isn't visible.
      pixelDensity: Math.min(2, Math.max(1, Math.round(window.devicePixelRatio * 4) / 4)),
    };
  }

  // Saved values can come from anyone, so this refuses whatever the sketch couldn't have made itself.
  function check(candidate) {
    const within = (n, min, max) => typeof n === 'number' && n >= min && n <= max;
    const { seed, palette, settings, width, height, pixelDensity, frame, events } = candidate;
    const ok = Number.isSafeInteger(seed) && seed >= 0
      && typeof palette?.name === 'string' && palette.name.length <= 40
      && Array.isArray(palette.colors) && palette.colors.length === 5 && palette.colors.every((c) => HEX.test(c))
      && sketch.settings.every(({ name, min, max }) => within(settings?.[name], min, max))
      && within(width, 1, MAX_SIDE) && within(height, 1, MAX_SIDE) && within(pixelDensity, 0.5, 3)
      && Number.isInteger(frame) && within(frame, 0, sketch.length)
      && Array.isArray(events) && events.length <= MAX_EVENTS
      && events.every((e, i) => Array.isArray(e) && e.length === 4 && Number.isInteger(e[0])
        && within(e[0], i ? events[i - 1][0] : 0, sketch.length)
        && e[1] === 'tap' && within(e[2], 0, 1) && within(e[3], 0, 1));
    if (!ok) throw new Error("Those values don't fit this sketch.");
    return structuredClone(candidate);
  }

  // ---- Running ------------------------------------------------------------------------------

  // Starts again from frame 0 and replays up to `frame`, so the result depends only on the values.
  function rebuild(frame = values.frame) {
    target = frame;
    values.frame = 0;
    nextEvent = 0;
    if (pixelDensity() !== values.pixelDensity) pixelDensity(values.pixelDensity);
    if (width !== values.width || height !== values.height) resizeCanvas(values.width, values.height, true);
    sketch.build(values);
    fit();
    ui.update();
  }

  function advance() {
    const { events } = values;
    while (nextEvent < events.length && events[nextEvent][0] <= values.frame) {
      const [, , x, y] = events[nextEvent];
      nextEvent += 1;
      sketch.tap?.(x * values.width, y * values.height, nextEvent);
    }
    sketch.step?.(values);
    values.frame += 1;
  }

  function drawFrame() {
    if (values.frame < target) {
      const stop = Math.min(target, values.frame + STEPS_PER_DRAW);
      while (values.frame < stop) advance();
      if (values.frame < target) return; // keep the last picture until the replay catches up
    } else if (playing && values.frame < sketch.length) {
      advance();
      target = values.frame;
    }
    sketch.render(values);
    ui.tick();
  }

  // Shows the canvas at its recorded size, or scales the finished picture to fit the window.
  function fit() {
    const scale = framed ? Math.min(innerWidth / values.width, innerHeight / values.height) : 1;
    canvas.style.width = `${values.width * scale}px`;
    canvas.style.height = `${values.height * scale}px`;
    document.body.style.background = values.palette.colors[0];
  }

  function onResize() {
    if (framed) return fit();
    const size = windowSize();
    if (Object.keys(size).every((key) => size[key] === values[key])) return;
    Object.assign(values, size);
    rebuild(target);
  }

  function onTap(event) {
    if (!event.isPrimary || event.button !== 0 || values.events.length >= MAX_EVENTS) return;
    if (values.frame < target || values.frame >= sketch.length) return;
    const box = canvas.getBoundingClientRect();
    const fraction = (n) => Math.min(1, Math.max(0, Math.round(n * 1e4) / 1e4));
    const tap = [values.frame, 'tap',
      fraction((event.clientX - box.left) / box.width), fraction((event.clientY - box.top) / box.height)];
    values.events.splice(nextEvent, 0, tap);
    setPlaying(true);
  }

  function toggleFullScreen() {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    change?.catch(() => {}); // the browser can refuse, and the piece carries on in the window
  }

  function setPlaying(on) {
    playing = on;
    ui.update();
  }

  // Shows recorded values exactly, holding on the frame they were recorded at.
  function apply(recorded) {
    values = check(recorded);
    framed = true;
    playing = false;
    rebuild();
  }

  // ---- Panel --------------------------------------------------------------------------------

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function buildPanel() {
    const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });

    const caption = el('span', { className: 'piece-caption' });
    const fits = () => (sketch.meaning
      ? [el('h2', { textContent: 'How it fits the theme' }), el('p', { textContent: sketch.meaning })] : []);
    const open = el('button', { type: 'button', className: 'piece-open' }, caption, el('span', { className: 'piece-more', textContent: 'Controls and rules' }));
    const panel = el('section', { className: 'piece-panel', hidden: true });
    panel.setAttribute('aria-label', 'Controls and rules');
    const show = (on) => {
      panel.hidden = !on;
      open.hidden = on;
      if (corner) corner.hidden = on;
      intro?.remove();
      (on ? close : open).focus({ preventScroll: true });
    };
    const close = button('Close', () => show(false));
    open.onclick = () => show(true);

    const swatches = palettes.map((palette) => {
      const input = el('input', { type: 'radio', name: 'palette', onchange: () => {
        values.palette = structuredClone(palette);
        rebuild(target);
      } });
      const strip = el('span', { className: 'piece-strip' }, ...palette.colors.map((color) => {
        const chip = el('span');
        chip.style.background = color;
        return chip;
      }));
      return { palette, input, label: el('label', { className: 'piece-palette' }, input, strip, palette.name) };
    });

    const sliders = sketch.settings.map(({ name, label, min, max, step }) => {
      const output = el('output');
      const input = el('input', { type: 'range', min, max, step, oninput: () => {
        values.settings[name] = Number(input.value);
        output.textContent = input.value;
      }, onchange: () => rebuild(target) });
      return { name, input, output, label: el('label', { className: 'piece-slider' }, el('span', {}, label, output), input) };
    });

    const play = button('', () => setPlaying(!playing));
    const again = button('Play from start', () => { rebuild(0); setPlaying(true); });
    const fresh = button('New piece', () => {
      framed = false;
      Object.assign(values, windowSize(), { seed: newSeed(), events: [] });
      rememberSeed();
      rebuild(0);
      setPlaying(true);
    });
    const actions = el('div', { className: 'piece-actions' }, fresh, again, play);
    if (document.fullscreenEnabled) actions.append(button('Full screen (F)', toggleFullScreen));

    const ideas = place();
    const links = [];
    const allIdeas = () => el('a', { href: '../?all', textContent: `All ${ideas.count} ideas` });
    const corner = ideas ? allIdeas() : null;
    if (ideas) {
      corner.className = 'piece-ideas';
      const other = el('a', { href: `../?not=${window.DAY.ideas[ideas.index].folder}`, textContent: 'Another idea at random' });
      links.push(el('nav', { className: 'piece-links' }, allIdeas(), other));
      document.body.append(corner);
    }

    const record = el('dl');
    const saveSlot = el('div');
    panel.append(
      el('header', {}, el('div', {}, el('h1', { textContent: sketch.title }),
        el('p', { textContent: `Day ${sketch.day}. ${sketch.theme}` })), close),
      ...fits(),
      el('p', { textContent: sketch.hint }),
      actions,
      ...links,
      saveSlot,
      el('fieldset', {}, el('legend', { textContent: 'Palette' }), ...swatches.map((s) => s.label)),
      ...sliders.map((s) => s.label),
      el('h2', { textContent: 'Rules' }),
      el('ol', {}, ...sketch.rules.map((rule) => el('li', { textContent: rule }))),
      el('h2', { textContent: 'Where chance enters' }),
      el('ul', {}, ...sketch.chances.map((text) => el('li', { textContent: text }))),
      el('h2', { textContent: 'Values of this piece' }),
      el('p', { textContent: 'The same rules with these values always make this piece.' }),
      record,
    );
    document.body.append(open, panel);

    // What the piece has to do with the theme, shown over it at first. Closing it, or tapping the piece, puts it away.
    const intro = sketch.meaning ? el('section', { className: 'piece-intro' }) : null;
    if (intro) {
      const putAway = () => {
        intro.remove();
        open.hidden = false;
        if (corner) corner.hidden = false;
      };
      intro.setAttribute('aria-label', 'About this piece');
      intro.append(
        el('h1', { textContent: sketch.title }),
        el('p', { className: 'piece-theme', textContent: `Day ${sketch.day}. ${sketch.theme}` }),
        el('p', { textContent: sketch.meaning }),
        el('p', { textContent: sketch.hint }),
        button('See the piece', () => { putAway(); open.focus({ preventScroll: true }); }),
      );
      open.hidden = true;
      if (corner) corner.hidden = true;
      canvas.addEventListener('pointerdown', () => { if (intro.isConnected) putAway(); });
      document.body.append(intro);
    }

    const time = () => `${values.frame} of ${sketch.length}`;
    let frameCell;
    const list = () => {
      const { seed, palette, settings, width, height, pixelDensity: density, events } = values;
      const rows = [
        ['Seed', seed],
        ...(ideas ? [['Idea', place().text]] : []),
        ['Palette', `${palette.name}: ${palette.colors.join(' ')}`],
        ...sketch.settings.map(({ name, label }) => [label, settings[name]]),
        ['Canvas', `${width} × ${height}, pixel density ${density}`],
        ['Frame', time()],
        ['Taps (frame: across, down)', events.length
          ? events.map(([frame, , x, y]) => `${frame}: ${x}, ${y}`).join('; ') : 'None'],
        ['Version', `${sketch.version}, p5.js ${p5.VERSION ?? p5.prototype.VERSION}`],
      ];
      record.replaceChildren(...rows.flatMap(([name, value]) => [el('dt', { textContent: name }), el('dd', { textContent: value })]));
      frameCell = [...record.querySelectorAll('dd')][rows.findIndex(([name]) => name === 'Frame')];
    };

    return {
      saveSlot,
      update() {
        const { seed, palette, settings } = values;
        document.body.style.setProperty('--piece-paper', palette.colors[0]);
        document.body.style.setProperty('--piece-ink', palette.colors[4]);
        caption.textContent = `Seed ${seed}, ${palette.name}`;
        play.textContent = playing ? 'Pause' : 'Play';
        for (const s of swatches) s.input.checked = s.palette.name === palette.name;
        for (const s of sliders) {
          s.input.value = settings[s.name];
          s.output.textContent = settings[s.name];
        }
        list();
        shownTaps = values.events.length;
      },
      tick() {
        if (values.events.length !== shownTaps) this.update();
        else if (!panel.hidden) frameCell.textContent = time();
      },
    };
  }
  let shownTaps = 0;

  // ---- Start --------------------------------------------------------------------------------

  // Call from the sketch's setup().
  function setup(definition) {
    sketch = { settings: [], length: 36000, ...definition };
    palettes = [sketch.palette, ...window.SHARED_PALETTES];
    values = {
      seed: addressSeed() ?? newSeed(),
      palette: structuredClone(sketch.palette),
      settings: Object.fromEntries(sketch.settings.map(({ name, value }) => [name, value])),
      ...windowSize(),
      frame: 0,
      events: [],
    };
    if (!address.has('piece')) rememberSeed();
    pixelDensity(values.pixelDensity);
    canvas = createCanvas(values.width, values.height).elt;
    frameRate(60); // the same pace on faster screens
    ui = buildPanel();
    rebuild(0);

    canvas.addEventListener('pointerdown', onTap);
    let waiting;
    window.addEventListener('resize', () => {
      clearTimeout(waiting);
      waiting = setTimeout(onResize, 150);
    });
    window.addEventListener('keydown', (event) => {
      if (event.key.toLowerCase() !== 'f' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.matches?.('input:not([type=radio], [type=range]), textarea, select, [contenteditable]')) return;
      toggleFullScreen();
    });

    // The save control appears on pages that load save-piece.js.
    window.SavePiece?.init({
      version: sketch.version,
      getValues: recorded,
      applyValues: apply,
      container: ui.saveSlot,
    });
  }

  const recorded = () => structuredClone(values);

  // For pieces with paper or labels in them: puts the lightest colour at `light` and the darkest last,
  // whichever palette is chosen. A palette already in that order comes back as it was.
  function lightAt(light, colors) {
    const bright = (hex) => [[1, 0.299], [3, 0.587], [5, 0.114]]
      .reduce((sum, [i, share]) => sum + parseInt(hex.slice(i, i + 2), 16) * share, 0);
    const list = [...colors];
    const swap = (from, to) => { [list[from], list[to]] = [list[to], list[from]]; };
    swap(list.indexOf([...list].sort((a, b) => bright(b) - bright(a))[0]), light);
    swap(list.indexOf([...list].sort((a, b) => bright(a) - bright(b))[0]), list.length - 1);
    return list;
  }

  return { setup, draw: drawFrame, chance, apply, values: recorded, lightAt };
})();
