// Everything the sender can choose from. Keys end up in links, so never rename them.

export const COLORS = {
  red:    { name: 'Red', says: 'I love you', deep: '#3d0212', main: '#b80d28', edge: '#f2485a', paper: '#fff1ea' },
  blush:  { name: 'Pink', says: 'You make me happy', deep: '#b23a62', main: '#f58ea6', edge: '#ffd9dc', paper: '#3a0d1f' },
  coral:  { name: 'Coral', says: 'I can’t stop thinking about you', deep: '#7d1c0c', main: '#f4633f', edge: '#ffc39a', paper: '#2c0a03' },
  gold:   { name: 'Yellow', says: 'You’re my favourite person', deep: '#b8600a', main: '#fbbc2e', edge: '#fff0a8', paper: '#3b2003' },
  ivory:  { name: 'White', says: 'Always, and only you', deep: '#c9b0a2', main: '#f3e8df', edge: '#ffffff', paper: '#37222a' },
  violet: { name: 'Violet', says: 'It was love at first sight', deep: '#2a0b4a', main: '#8b45c9', edge: '#dfb4ff', paper: '#fbeeff' },
  blue:   { name: 'Blue', says: 'There’s nobody else like you', deep: '#0b1650', main: '#3f6fdc', edge: '#b5d6ff', paper: '#f2f6ff' },
  wine:   { name: 'Black cherry', says: 'I’m yours, completely', deep: '#120309', main: '#4d0c22', edge: '#a33a58', paper: '#ffe9ec' },
};

const mix = (a, b, k) => '#' + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// A named colour, or any "#rrggbb" the sender mixed themselves.
export function colorOf(key) {
  if (!/^#[0-9a-f]{6}$/i.test(key)) return COLORS[key] || COLORS.red;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(key.slice(i, i + 2), 16) / 255);
  const light = r * 0.3 + g * 0.59 + b * 0.11;
  return {
    name: 'Your own colour', says: 'I picked this one just for you',
    deep: mix(key, '#14040c', light > 0.6 ? 0.5 : 0.74), main: key, edge: mix(key, '#ffffff', 0.5),
    paper: light > 0.5 ? '#2b1220' : '#fff3ee',
  };
}

export const FLOWERS = {
  rose:      { name: 'Rose', a: 'a rose', icon: '🌹', color: 'red' },
  peony:     { name: 'Peony', a: 'a peony', icon: '🌸', color: 'blush', says: 'I wish you a happy life' },
  tulip:     { name: 'Tulip', a: 'a tulip', icon: '🌷', color: 'coral', says: 'I meant every word' },
  lily:      { name: 'Lily', a: 'a lily', icon: '🌺', color: 'ivory', says: 'It’s good to be near you' },
  lotus:     { name: 'Lotus', a: 'a lotus', icon: '🪷', color: 'blush', says: 'We came through it' },
  sunflower: { name: 'Sunflower', a: 'a sunflower', icon: '🌻', color: 'gold', says: 'I turn towards you' },
  daisy:     { name: 'Daisy', a: 'a daisy', icon: '🌼', color: 'ivory', says: 'You make things simple' },
};

// top/mid/low: the sky. orb: moon or sun, [x, y, size] around the flower.
export const SCENES = {
  moon:   { name: 'Moonlit hill', kind: 0, top: '#130d25', mid: '#331b40', low: '#7a2f4a', orb: '#f7d8c2', at: [0.42, 0.42, 1.95],
    hillA: '#3f2148', hillB: '#23142f', grassA: '#0c0913', grassB: '#1e2824', light: '#ffffff', stars: 1 },
  sea:    { name: 'Sunset sea', kind: 1, top: '#41265f', mid: '#c9516b', low: '#ffb46b', orb: '#ffe3a6', at: [0.3, -0.75, 1.3],
    hillA: '#8c3f6b', hillB: '#3a1c4c', grassA: '#1f0d24', grassB: '#5a2c3c', light: '#fff0e2', stars: 0.35 },
  aurora: { name: 'Northern lights', kind: 2, top: '#050b1f', mid: '#0b2440', low: '#1c5a6a', orb: '#dff5ee', at: [1.5, 1.35, 0.42],
    hillA: '#2b4a66', hillB: '#0c1a2c', grassA: '#050a12', grassB: '#17333a', light: '#eef8ff', stars: 1 },
  snow:   { name: 'First snow', kind: 3, top: '#1c2a52', mid: '#51679d', low: '#b9c3e2', orb: '#f4f6ff', at: [-0.7, 0.75, 1.15],
    hillA: '#a9b8dc', hillB: '#dfe6f7', grassA: '#8d9cc6', grassB: '#f4f7ff', light: '#f2f5ff', stars: 0.6 },
  meadow: { name: 'Morning meadow', kind: 4, top: '#4c9bd8', mid: '#a5d6ee', low: '#fff0c9', orb: '#fff6d6', at: [-1.15, 1.0, 0.62],
    hillA: '#8fc08a', hillB: '#4d9150', grassA: '#1f5a33', grassB: '#9ccf5f', light: '#fffaf0', stars: 0, day: 1 },
  city:   { name: 'City lights', kind: 5, top: '#0c1030', mid: '#2a2459', low: '#a4506f', orb: '#ffe7c9', at: [-1.0, 1.15, 0.6],
    hillA: '#2b2352', hillB: '#120e2a', grassA: '#070612', grassB: '#1d1c33', light: '#fff6f0', stars: 0.5 },
};

export const TUNES = {
  box: 'Music box', piano: 'Slow piano', sunny: 'Sunny strings', late: 'Late night', air: 'Night air',
  canon: 'Canon in D', elise: 'Für Elise', birthday: 'Happy Birthday', none: 'No music',
};

export const PAPERS = {
  blush: { name: 'Blush', c: '#f1d7cc', ink: '#3b1826', wax: '#a90f2a' },
  cream: { name: 'Cream', c: '#f3ead6', ink: '#33261a', wax: '#8c1c2c' },
  kraft: { name: 'Kraft', c: '#c79d72', ink: '#2e1a0b', wax: '#7b1a1f' },
  sage:  { name: 'Sage', c: '#b9c8ae', ink: '#1f2c1e', wax: '#b06a1f' },
  sky:   { name: 'Sky', c: '#bcd0e6', ink: '#17243d', wax: '#24407c' },
  night: { name: 'Midnight', c: '#2b2747', ink: '#f6e7d2', wax: '#b98a3a' },
};

export const HANDS = {
  hand:   { name: 'Everyday', css: 'Caveat, Kalam, cursive', size: 1 },
  neat:   { name: 'Neat', css: 'Kalam, cursive', size: 0.84 },
  formal: { name: 'Formal', css: '"Petit Formal Script", Kalam, cursive', size: 0.74 },
  typed:  { name: 'Typewriter', css: '"Special Elite", "Courier New", monospace', size: 0.76 },
  book:   { name: 'Printed', css: 'Rosarivo, Georgia, serif', size: 0.8 },
};

export const STAMPS = { initial: 'Initial', heart: '♥', star: '★', moon: '☾', forever: '∞', flower: '✿' };

// "Our song": only well-known music sites, so a link can't smuggle anything else in.
const MUSIC_SITES = ['spotify.com', 'youtube.com', 'youtu.be', 'music.apple.com', 'soundcloud.com', 'jiosaavn.com', 'gaana.com', 'spotify.link'];
export function songLink(text) {
  try {
    const u = new URL(/^https?:/i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
    if (u.protocol !== 'https:' || u.username || u.port) return '';
    u.searchParams.delete('si'); // tracking id
    return MUSIC_SITES.some((s) => u.hostname === s || u.hostname.endsWith('.' + s)) ? u.href : '';
  } catch { return ''; }
}
