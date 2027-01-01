// Copies every sketch into dist/ and writes a gallery page that links to them.
// A sketch is any folder that contains an index.html.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const notSketches = new Set(['pieces', 'test']); // published, but not listed as sketches
const notPublished = new Set(['api', 'dist', 'node_modules', 'scripts']);

const visible = (name) => !name.startsWith('.') && name !== 'node_modules';
const folders = (dir) =>
  readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && visible(e.name)).map((e) => e.name);

function findSketches(dir) {
  if (existsSync(join(dir, 'index.html'))) return [readSketch(dir)];
  return folders(dir).filter((name) => !notSketches.has(name)).flatMap((name) => findSketches(join(dir, name)));
}

function readSketch(dir) {
  const path = relative(root, dir).split(sep).join('/');
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1].trim(); // already HTML-escaped
  const day = basename(dir).match(/^(?:day-?|jan)(\d+)/i)?.[1];
  return {
    href: path.split('/').map(encodeURIComponent).join('/') + '/',
    title: title || escapeHtml(basename(dir)),
    day: day ? Number(day) : null,
    year: path.split('/')[0], // sketches live in a folder named for their year
    preview: existsSync(join(dir, 'preview.png')),
  };
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function card({ href, title, day, preview }) {
  const image = preview ? `<span class="frame"><img src="${href}preview.png" alt="" loading="lazy"></span>` : '';
  return `<li><a href="${href}">${image}<span class="day">${day ?? ''}</span><span class="title">${title}</span></a></li>`;
}

function page(sketches) {
  const years = [...new Set(sketches.map((s) => s.year))].sort().reverse();
  const sections = years.map((year) => {
    const cards = sketches.filter((s) => s.year === year)
      .sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || a.href.localeCompare(b.href));
    return `<section><h2>${year}</h2><ol>\n${cards.map(card).join('\n')}\n</ol></section>`;
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Genuary sketches</title>
<style>
  :root { color-scheme: light dark; --line: light-dark(#d4d4d4, #3a3a3a); --frame: light-dark(#efefef, #1d1d1d); }
  body { margin: 0; padding: 2rem clamp(1rem, 4vw, 4rem) 4rem; font: 1rem/1.4 system-ui, sans-serif; background: light-dark(#fff, #111); color: light-dark(#111, #eee); }
  h1 { font-size: 2rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.25rem; margin: 3rem 0 1rem; padding-top: .75rem; border-top: 1px solid var(--line); }
  p { margin: 0; }
  a { color: inherit; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 2rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr)); }
  li a { display: grid; grid-template-columns: auto 1fr; gap: .6rem; text-decoration: none; }
  li a:hover .title, li a:focus-visible .title { text-decoration: underline; }
  .frame { grid-column: 1 / -1; aspect-ratio: 1; background: var(--frame); overflow: hidden; }
  .frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .day { font-variant-numeric: tabular-nums; font-weight: 700; }
</style>
</head>
<body>
<header>
<h1>Genuary sketches</h1>
<p>Code sketches for <a href="https://genuary.art/">Genuary</a>. See the <a href="/pieces/">pieces that viewers saved</a>.</p>
</header>
<main>
${sections.join('\n')}
</main>
</body>
</html>
`;
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);

const published = folders(root).filter((name) => !notPublished.has(name));
for (const name of published) {
  cpSync(join(root, name), join(dist, name), {
    recursive: true,
    filter: (source) => visible(basename(source)),
  });
}

const sketches = published.filter((name) => !notSketches.has(name)).flatMap((name) => findSketches(join(root, name)));
writeFileSync(join(dist, 'index.html'), page(sketches));
console.log(`Built ${sketches.length} sketches into dist/`);
