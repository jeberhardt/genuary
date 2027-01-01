// The page for a day that has several ideas. It opens one at random, or lists them all at ?all.
// It needs the day's ideas.js first. See README.md in this folder.
(() => {
  const { day, theme, ideas } = window.DAY;
  const asked = new URLSearchParams(location.search);

  if (!asked.has('all')) {
    // The seed is the only chance here, and it goes into the address of the idea it picks.
    const current = ideas.length > 1 ? asked.get('not') : null; // "another idea" shouldn't be the same one
    let seed;
    do seed = crypto.getRandomValues(new Uint32Array(1))[0] % 1e8;
    while (ideas[seed % ideas.length].folder === current);
    location.replace(`${ideas[seed % ideas.length].folder}/?seed=${seed}&of=${ideas.length}`);
    return;
  }

  const el = (tag, props, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('main').replaceChildren(
      el('h1', { textContent: theme }),
      el('p', {}, `Genuary 2027, day ${day}. ${ideas.length} ideas for one theme.`),
      el('nav', {}, el('a', { href: './', textContent: 'Pick one at random' }), el('a', { href: '/', textContent: 'All days' })),
      el('ol', {}, ...ideas.map(({ folder, title, about }) => el('li', {}, el('a', { href: `${folder}/` },
        el('img', { src: `${folder}/preview.png`, alt: '', loading: 'lazy', width: 800, height: 800 }),
        el('h2', { textContent: title }),
        el('p', { textContent: about }))))),
    );
  });
})();
