// What the opening page and the writing page share: the flower on screen, the music and the look.
import { Music } from './music.js';
import { colorOf, FLOWERS, SCENES, PAPERS, HANDS, STAMPS } from './looks.js';

export const $ = (id) => document.getElementById(id);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const music = new Music();
export const view = (name) => { document.body.dataset.view = name; };

// scene stays null until the 3D has loaded, and for good where WebGL isn't available.
export const stage = { scene: null };
let look = { flower: 'rose', color: 'red', scene: 'moon' };

export async function loadScene(full) {
  try {
    const m = await import('./scene.js');
    const s = new m.RoseScene($('stage'), { calm });
    s.setFlower(look.flower);
    s.setColor(look.color, true);
    s.setScene(look.scene, true);
    s.reset(full());
    stage.scene = s;
  } catch (e) {
    console.warn('No 3D here, showing the words only.', e);
  }
}

export const has = (set, key) => (Object.hasOwn(set, key) ? key : Object.keys(set)[0]);
export const flowerOf = (m) => FLOWERS[has(FLOWERS, m.flower)];

// Puts a whole look on the page: flower, colour, sky, envelope, seal and handwriting.
export function paint(m, now) {
  const next = { flower: has(FLOWERS, m.flower), color: m.color || 'red', scene: has(SCENES, m.scene) };
  const { scene } = stage;
  if (scene) {
    if (next.flower !== look.flower) scene.setFlower(next.flower);
    if (next.color !== look.color) scene.setColor(next.color, now);
    if (next.scene !== look.scene) scene.setScene(next.scene, now);
  }
  look = next;
  const c = colorOf(m.color), p = PAPERS[has(PAPERS, m.paper)], h = HANDS[has(HANDS, m.hand)], sky = SCENES[next.scene];
  const vars = { deep: c.deep, main: c.main, edge: c.edge, onpetal: c.paper, env: p.c, envink: p.ink, wax: p.wax, hand: h.css, handsize: h.size,
    veil: sky.day || next.scene === 'snow' ? '#1a1027a6' : '#1a102766', sky: `linear-gradient(${sky.top},${sky.mid} 50%,${sky.low} 80%,${sky.hillB} 81%)` };
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty('--' + k, v);
}

// What's pressed into the wax. U+FE0E keeps phones from drawing it as an emoji.
export const stampOf = (m) => {
  const k = has(STAMPS, m.stamp);
  return k === 'initial' ? [...(m.from || m.to || '♥')][0].toUpperCase() : STAMPS[k] + '\uFE0E';
};
