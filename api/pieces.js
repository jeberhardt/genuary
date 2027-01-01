// Saves and lists pieces. Anyone can save, and a saved piece is public right away.
// GET  /api/pieces/?id=…       one piece, with every value needed to reproduce it
// GET  /api/pieces/?sketch=…   the newest pieces (sketch is optional)
// POST /api/pieces/            { sketch, version, values } -> { id, url }
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const PROJECT = '0lg90b7w';
const API = `https://${PROJECT}.api.sanity.io/v2025-02-19/data`;
// Pieces saved from preview deployments stay out of the public collection.
const DATASET = process.env.VERCEL_ENV === 'production' ? 'production' : 'preview';

const MAX_BODY_BYTES = 64 * 1024;
const MAX_COLORS = 32;
const PAGE_SIZE = 60;
// Limits for everyone together. No visitor details are stored, so there is no limit per person.
const LIMITS = [{ minutes: 10, saves: 40 }, { minutes: 24 * 60, saves: 400 }];

// A day's folder, or one idea's folder inside it.
const SKETCH = /^\d{4}\/ai\/day-\d{2}(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)?$/;
const VERSION = /^[\w.-]{1,20}$/;
const ID = /^piece-[0-9a-f]{32}$/;
const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

const SUMMARY = '"id": _id, sketch, version, seed, colors, "savedAt": _createdAt';

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function GET(request) {
  return respond(async () => {
    const params = new URL(request.url).searchParams;
    const id = params.get('id');
    if (id !== null) {
      if (!ID.test(id)) throw new Refusal(404, 'That piece was not found.');
      const piece = await query(`*[_type == "piece" && _id == $id][0]{${SUMMARY}, commit, values}`, { id });
      if (!piece) throw new Refusal(404, 'That piece was not found.');
      return json({ ...piece, values: JSON.parse(piece.values) }, 200, cached);
    }
    const sketch = params.get('sketch');
    if (sketch !== null && !SKETCH.test(sketch)) throw new Refusal(400, 'Unknown sketch.');
    const filter = sketch === null ? '' : ' && sketch == $sketch';
    const pieces = await query(
      `*[_type == "piece"${filter}] | order(_createdAt desc)[0...${PAGE_SIZE}]{${SUMMARY}}`,
      sketch === null ? {} : { sketch },
    );
    return json({ pieces }, 200, cached);
  });
}

export async function POST(request) {
  return respond(async () => {
    const token = process.env.SANITY_WRITE_TOKEN;
    if (!token) throw new Refusal(503, 'Saving is not available right now.');
    const piece = readPiece(await readJson(request));

    // The id comes from the contents, so saving the same piece twice stores it once.
    const _id = `piece-${createHash('sha256').update(JSON.stringify(piece)).digest('hex').slice(0, 32)}`;
    const saved = { id: _id, url: `/${piece.sketch}/?piece=${_id}` };
    if (await query('defined(*[_id == $id][0]._id)', { id: _id })) return json(saved, 200);

    await checkLimits();
    const commit = process.env.VERCEL_GIT_COMMIT_SHA; // the exact code that made the piece
    const document = { _id, _type: 'piece', ...piece, ...(commit && { commit }) };
    await sanity(`/mutate/${DATASET}?visibility=sync`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ mutations: [{ createIfNotExists: document }] }),
    });
    return json(saved, 201);
  });
}

async function readJson(request) {
  // Requiring JSON makes browsers block saves sent from other websites.
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Refusal(415, 'Send JSON.');
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new Refusal(413, 'This piece is too large to save.');
  try {
    return JSON.parse(text);
  } catch {
    throw new Refusal(400, 'Send JSON.');
  }
}

function readPiece(body) {
  const { sketch, version, values } = body ?? {};
  if (typeof sketch !== 'string' || !SKETCH.test(sketch) || !existsSync(join(process.cwd(), sketch, 'index.html'))) {
    throw new Refusal(400, 'Unknown sketch.');
  }
  if (typeof version !== 'string' || !VERSION.test(version)) throw new Refusal(400, 'The version is not valid.');
  if (values === null || typeof values !== 'object' || Array.isArray(values)) {
    throw new Refusal(400, 'The values are missing.');
  }
  if (!Number.isSafeInteger(values.seed)) throw new Refusal(400, 'The seed must be a whole number.');
  const colors = values.palette?.colors;
  if (!Array.isArray(colors) || !colors.length || colors.length > MAX_COLORS
    || !colors.every((c) => typeof c === 'string' && COLOR.test(c))) {
    throw new Refusal(400, 'The palette must be a list of hex colours.');
  }
  // Values are kept as JSON text: every sketch has its own settings, and Sanity limits how many
  // different field names a dataset can hold.
  return { sketch, version, seed: values.seed, colors, values: JSON.stringify(values) };
}

async function checkLimits() {
  const counts = await Promise.all(LIMITS.map(({ minutes }) => query(
    'count(*[_type == "piece" && _createdAt > $since])',
    { since: new Date(Date.now() - minutes * 60_000).toISOString() },
  )));
  if (LIMITS.some(({ saves }, i) => counts[i] >= saves)) {
    throw new Refusal(429, 'Too many pieces are being saved. Please try again later.');
  }
}

async function query(groq, params) {
  const search = new URLSearchParams({ query: groq });
  for (const [name, value] of Object.entries(params)) search.set(`$${name}`, JSON.stringify(value));
  return (await sanity(`/query/${DATASET}?${search}`)).result;
}

async function sanity(path, options) {
  const response = await fetch(API + path, { ...options, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Sanity answered ${response.status}: ${(await response.text()).slice(0, 500)}`);
  return response.json();
}

const cached = { 'cache-control': 'public, max-age=0, s-maxage=10' };

function json(body, status, headers = { 'cache-control': 'no-store' }) {
  return Response.json(body, { status, headers });
}

async function respond(handler) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: 'Something went wrong. Please try again.' }, 502);
  }
}
