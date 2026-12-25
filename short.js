// Short links: #<16 letters and numbers>
// The code makes two things: the name the letter is stored under, and the key that scrambles it.
// Only the name is ever sent, and the key can't be worked out from it.

const enc = new TextEncoder();
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; // nothing chat apps trip over
const SIZE = 16;

function newCode() {
  let code = '';
  while (code.length < SIZE)
    for (const b of crypto.getRandomValues(new Uint8Array(SIZE)))
      if (b < 248 && code.length < SIZE) code += ABC[b % 62]; // 248 = 62 × 4, so every letter is equally likely
  return code;
}

async function split(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const from = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: enc.encode(info) });
  const name = new Uint8Array(await crypto.subtle.deriveBits(from('letter name'), base, 128));
  return {
    url: new URL(`./api/letter?id=${[...name].map((b) => b.toString(16).padStart(2, '0')).join('')}`, import.meta.url),
    key: await crypto.subtle.deriveKey(from('letter key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  };
}

// Stores a long "#…" and gives back a short one. Throws if it can't be saved.
export async function shorten(hash) {
  const code = newCode();
  const { url, key } = await split(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(hash)));
  const res = await fetch(url, {
    method: 'PUT', body: Uint8Array.of(...iv, ...secret), signal: AbortSignal.timeout(9000),
  });
  if (res.status !== 201) throw new Error(`not saved (${res.status})`);
  return '#' + code;
}

export const isShort = (hash) => /^#[A-Za-z0-9]+$/.test(hash);

// → the long "#…". Throws 'damaged', 'gone' or 'offline'.
export async function lengthen(hash) {
  if (hash.length !== SIZE + 1) throw new Error('damaged');
  const { url, key } = await split(hash.slice(1));
  let bytes;
  for (let go = 0; !bytes; go++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (res.status === 404) throw new Error('gone');
      if (!res.ok) throw new Error('offline');
      bytes = new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (err.message === 'gone') throw err;
      if (go === 1) throw new Error('offline');
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
  } catch { throw new Error('damaged'); }
}
