// Runs the save function against an in-memory stand-in for Sanity: npm test
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { GET, POST } from '../api/pieces.js';

const sketch = '2027/ai/day-01-test';
const site = mkdtempSync(join(tmpdir(), 'genuary-'));
mkdirSync(join(site, sketch), { recursive: true });
writeFileSync(join(site, sketch, 'index.html'), '');
process.chdir(site);

let documents;
let recentSaves;
beforeEach(() => {
  documents = new Map();
  recentSaves = 0;
  process.env.SANITY_WRITE_TOKEN = 'test-token';
  globalThis.fetch = async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.includes('/mutate/')) {
      assert.equal(options.headers.authorization, 'Bearer test-token');
      const document = JSON.parse(options.body).mutations[0].createIfNotExists;
      documents.set(document._id, document);
      return Response.json({});
    }
    const groq = searchParams.get('query');
    if (groq.startsWith('count')) return Response.json({ result: recentSaves });
    const document = documents.get(JSON.parse(searchParams.get('$id')));
    if (groq.startsWith('defined')) return Response.json({ result: Boolean(document) });
    return Response.json({ result: document ? { ...document, id: document._id } : null });
  };
});

const values = { seed: 42, palette: { name: 'Dusk', colors: ['#112233', '#ffeeaa'] }, count: 12, events: [[3, 'click', 0.1]] };
const save = (change = {}, headers = { 'content-type': 'application/json' }) =>
  POST(new Request('https://site.test/api/pieces/', { method: 'POST', headers, body: JSON.stringify({ sketch, version: '1', values, ...change }) }));
const open = (id) => GET(new Request(`https://site.test/api/pieces/?id=${id}`));

test('a saved piece opens with exactly the values it was saved with', async () => {
  const response = await save();
  assert.equal(response.status, 201);
  const { id, url } = await response.json();
  assert.equal(url, `/${sketch}/?piece=${id}`);
  assert.deepEqual((await (await open(id)).json()).values, values);
});

test('a piece made from one of a day\'s ideas can be saved', async () => {
  const idea = `${sketch}/some-idea`;
  mkdirSync(join(site, idea), { recursive: true });
  writeFileSync(join(site, idea, 'index.html'), '');
  const { id, url } = await (await save({ sketch: idea })).json();
  assert.equal(url, `/${idea}/?piece=${id}`);
  assert.equal((await save({ sketch: `${idea}/deeper` })).status, 400);
});

test('saving the same piece twice stores it once', async () => {
  const first = await (await save()).json();
  const second = await save();
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), first);
  assert.equal(documents.size, 1);
});

test('refuses anything that is not a piece', async () => {
  const refused = [
    [{ sketch: '2027/ai/day-02-missing' }, 400],
    [{ sketch: '../../etc' }, 400],
    [{ version: '<b>' }, 400],
    [{ values: null }, 400],
    [{ values: { ...values, seed: '42' } }, 400],
    [{ values: { ...values, palette: { colors: ['red; x'] } } }, 400],
    [{ values: { ...values, events: 'x'.repeat(70_000) } }, 413],
  ];
  for (const [change, status] of refused) assert.equal((await save(change)).status, status, JSON.stringify(change).slice(0, 80));
  assert.equal((await save({}, { 'content-type': 'text/plain' })).status, 415);
  assert.equal(documents.size, 0);
});

test('stops saving when there are too many, or when there is no token', async () => {
  recentSaves = 1000;
  assert.equal((await save()).status, 429);
  delete process.env.SANITY_WRITE_TOKEN;
  assert.equal((await save()).status, 503);
  assert.equal(documents.size, 0);
});

test('answers 404 for a piece that does not exist', async () => {
  assert.equal((await open('piece-' + '0'.repeat(32))).status, 404);
  assert.equal((await open('drafts.x')).status, 404);
});
