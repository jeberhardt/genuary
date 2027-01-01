// The save control shared by every sketch. See README.md in this folder.
window.SavePiece = (() => {
  const API = '/api/pieces/';

  function init({ version, getValues, applyValues, container = document.body }) {
    const sketch = location.pathname.replace(/^\/|\/(index\.html)?$/g, '');
    const root = document.createElement('div');
    root.className = 'save-piece';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Save piece';
    const gallery = link(`/pieces/?sketch=${encodeURIComponent(sketch)}`, 'Saved pieces');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    root.append(button, ' ', gallery, status);
    container.append(root);

    button.addEventListener('click', async () => {
      button.disabled = true;
      status.textContent = 'Saving…';
      try {
        const saved = await request(API, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sketch, version, values: getValues() }),
        });
        status.replaceChildren('Saved. ', link(saved.url, 'Link to this piece'));
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });

    const id = new URLSearchParams(location.search).get('piece');
    return id ? open(id) : Promise.resolve();

    async function open(pieceId) {
      status.textContent = 'Opening the saved piece…';
      try {
        const piece = await request(`${API}?id=${encodeURIComponent(pieceId)}`);
        if (piece.sketch !== sketch) throw new Error('That piece belongs to another sketch.');
        // Anyone can save, so accept only the values this sketch has, in the same shape.
        if (!sameShape(getValues(), piece.values)) throw new Error("That piece doesn't fit this sketch.");
        applyValues(piece.values);
        status.textContent = piece.version === version
          ? 'Showing a saved piece.'
          : 'This piece was saved with another version of the sketch, so it may look different.';
      } catch (error) {
        status.textContent = error.message;
      }
    }
  }

  // Lists may differ in length and content, because palettes and recorded events do.
  function sameShape(expected, actual) {
    if (Array.isArray(expected) || Array.isArray(actual)) return Array.isArray(expected) && Array.isArray(actual);
    if (expected === null || actual === null || typeof expected !== 'object') {
      return expected === null || actual === null ? expected === actual : typeof expected === typeof actual;
    }
    if (typeof actual !== 'object') return false;
    const names = Object.keys(expected);
    return names.length === Object.keys(actual).length
      && names.every((name) => Object.hasOwn(actual, name) && sameShape(expected[name], actual[name]));
  }

  async function request(url, options) {
    let response;
    try {
      response = await fetch(url, options);
    } catch {
      throw new Error("Couldn't reach the site. Please try again.");
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error ?? 'Something went wrong. Please try again.');
    return body;
  }

  function link(href, text) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    return a;
  }

  return { init };
})();
