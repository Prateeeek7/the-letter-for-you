// The whole message travels inside the link, after the "#".
// Browsers never send that part to a server, so nobody but the recipient gets it.
//
//   #r.<message>                      open rose
//   #k.<envelope>.<salt+iv+cipher>    rose locked with a question

import { songLink } from './looks.js';

const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (text) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const pipe = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// First byte says whether the rest is compressed.
async function squeeze(obj) {
  const raw = enc.encode(JSON.stringify(obj));
  if ('CompressionStream' in window) {
    try {
      const small = await pipe(raw, new CompressionStream('deflate-raw'));
      if (small.length < raw.length) return Uint8Array.of(1, ...small);
    } catch { /* fall through to plain */ }
  }
  return Uint8Array.of(0, ...raw);
}
async function unsqueeze(bytes) {
  const body = bytes.slice(1);
  const raw = bytes[0] === 1 ? await pipe(body, new DecompressionStream('deflate-raw')) : body;
  return JSON.parse(dec.decode(raw));
}

// "  The Beach! " and "the beach" should both open it.
const normal = (answer) =>
  answer.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

export const usableAnswer = (answer) => normal(answer).length > 0;

async function keyFor(answer, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normal(answer)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
export const LIMITS = { name: 30, letter: 1500, note: 120, notes: 8, close: 120, question: 100, stars: 24 };

// Short names for the look, so links stay as small as they can.
const LOOK = { color: 'c', flower: 'g', scene: 'b', tune: 's', paper: 'v', hand: 'h', stamp: 'l' };
const packLook = (msg) => Object.fromEntries(Object.entries(LOOK).map(([k, s]) => [s, msg[k]]));

function clean(m) {
  return {
    to: text(m.t, LIMITS.name),
    from: text(m.f, LIMITS.name),
    letter: text(m.m, LIMITS.letter),
    notes: (Array.isArray(m.p) ? m.p : []).slice(0, LIMITS.notes).map((n) => text(n, LIMITS.note)).filter(Boolean),
    close: text(m.e, LIMITS.close),
    stars: text(m.n, LIMITS.stars),
    song: songLink(text(m.o, 300)),
    ...Object.fromEntries(Object.entries(LOOK).map(([k, s]) => [k, text(m[s], 12)])),
    until: Number.isFinite(m.u) ? m.u : 0,
  };
}

export async function makeHash(msg, lock) {
  const body = {
    t: msg.to, f: msg.from, m: msg.letter, p: msg.notes, e: msg.close,
    n: msg.stars || undefined, o: msg.song || undefined, u: msg.until || undefined, ...packLook(msg),
  };
  if (!lock) return '#r.' + toB64(await squeeze(body));

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(lock.answer, salt);
  const secret = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await squeeze(body)));
  // Only what the closed envelope shows stays readable.
  const cover = { t: msg.to, f: msg.from.slice(0, 1), ...packLook(msg), u: msg.until || undefined, q: lock.question, n: secret.length };
  return '#k.' + toB64(await squeeze(cover)) + '.' + toB64(Uint8Array.of(...salt, ...iv, ...secret));
}

// → null when there is no rose in the link; throws when the link is damaged.
export async function readHash(hash) {
  const [kind, a, b] = hash.replace(/^#/, '').split('.');
  if (kind === 'r' && a) return { msg: clean(await unsqueeze(fromB64(a))) };
  if (kind === 'k' && a && b) {
    const cover = await unsqueeze(fromB64(a));
    const box = fromB64(b);
    if (box.length !== 28 + cover.n) throw new Error('damaged link'); // cut short on the way
    return {
      msg: clean(cover),
      question: text(cover.q, LIMITS.question),
      async unlock(answer) {
        const key = await keyFor(answer, box.slice(0, 16));
        try {
          const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(16, 28) }, key, box.slice(28));
          return clean(await unsqueeze(new Uint8Array(raw)));
        } catch { return null; }
      },
    };
  }
  if (kind === 'r' || kind === 'k') throw new Error('damaged link');
  return null;
}
