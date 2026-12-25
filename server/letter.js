// Keeps scrambled letters for short links. It only ever sees a file name and unreadable bytes:
// the key is in the part of the link after "#", which browsers don't send.
//
//   GET /api/letter?id=…   anyone with a link
//   PUT /api/letter?id=…   the writing page, within the limits below
import { createHash } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { getCache } from '@vercel/functions';

const MAX = 32 * 1024; // the longest letter is well under this

// The free plan allows 2,000 saves a month, and going over switches the storage off for 30 days,
// which would stop every short link. So stay well under. Past a limit, people get the long link.
const PER_DAY = 50;
const PER_PERSON = 12;
const DAY = 86400;

// Counted twice: here, which is instant, and in Vercel's shared cache, which outlives this copy of the server.
let today = '', here = new Map();
async function allowed(req) {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== today) { today = day; here = new Map(); }
  const who = createHash('sha256').update(`${day} ${req.headers['x-real-ip'] || ''}`).digest('hex').slice(0, 24); // never the address itself
  const limits = [[`${day}:all`, PER_DAY], [`${day}:${who}`, PER_PERSON]];

  // Look and count in one go, so a burst of requests can't all slip through.
  if (limits.some(([k, max]) => (here.get(k) || 0) >= max)) return false;
  for (const [k] of limits) here.set(k, (here.get(k) || 0) + 1);

  try {
    const shared = getCache({ namespace: 'theletterforyou' });
    const before = await Promise.all(limits.map(([k]) => shared.get(k)));
    console.log(`saved today, before this: ${before[0] ?? 0} (this server: ${here.get(limits[0][0]) - 1})`);
    if (limits.some(([, max], i) => (Number(before[i]) || 0) >= max)) return false;
    await Promise.all(limits.map(([k], i) => {
      const n = Math.max((Number(before[i]) || 0) + 1, here.get(k));
      here.set(k, n);
      return shared.set(k, n, { ttl: DAY });
    }));
  } catch (err) { console.warn('shared count', err?.message); }
  return true;
}

const ownPage = (req) => {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
};

async function read(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

export default async function letter(req, res) {
  const end = (status, body, headers = {}) => {
    res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
    res.end(body);
  };
  const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
  if (!/^[0-9a-f]{32}$/.test(id)) return end(400);
  const file = `letters/${id}`;

  try {
    if (req.method === 'GET') {
      const found = await get(file, { access: 'private' });
      if (!found || found.statusCode !== 200) return end(404);
      const bytes = Buffer.from(await new Response(found.stream).arrayBuffer());
      // A short stay at the edge: fewer reads, and a deleted letter is gone within minutes.
      return end(200, bytes, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=0, s-maxage=300' });
    }
    if (req.method === 'PUT') {
      if (!ownPage(req)) return end(403);
      const bytes = await read(req);
      if (!bytes) return end(413);
      if (bytes.length < 29) return end(400);
      if (!(await allowed(req))) return end(429);
      await put(file, bytes, { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/octet-stream' });
      return end(201);
    }
    return end(405, undefined, { Allow: 'GET, PUT' });
  } catch (err) {
    console.error('letter', req.method, err?.name, err?.message);
    return end(502);
  }
}
