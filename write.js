// The writing page, open to everyone. Links lead to open.html, which only opens a message.
import { makeHash, usableAnswer, LIMITS } from './link.js';
import { shorten } from './short.js';
import { COLORS, colorOf, FLOWERS, SCENES, TUNES, PAPERS, HANDS, STAMPS, songLink } from './looks.js';
import { MOODS, MORE_HINTS } from './moods.js';
import { $, calm, music, stage, loadScene, paint, has, flowerOf, stampOf } from './common.js';

const opener = new URL(window.OPENER, location.href).href;
let sealed = {}; // the last link made, so sealing the same letter twice doesn't store it twice
const LETTERS = Object.values(MOODS).map((m) => m.letter);
const mood = () => MOODS[has(MOODS, picked('mood'))];
const PETAL = '<svg viewBox="0 0 26 30" aria-hidden="true"><path d="M13 29C7 27 1 19 1 11 1 4 6 1 13 2c7-1 12 2 12 9 0 8-6 16-12 18z"/></svg>';

function addNote(value = '', focus = false) {
  const list = $('notes');
  if (list.children.length >= LIMITS.notes) return;
  const li = document.createElement('li');
  li.innerHTML = PETAL + '<input maxlength="120" aria-label="Petal note"><button type="button" aria-label="Remove this petal">×</button>';
  const input = li.querySelector('input');
  input.value = value;
  li.querySelector('button').onclick = () => { li.remove(); tidy(); save(); };
  list.append(li);
  tidy();
  if (focus) input.focus();
}
const tidy = () => {
  $('addNote').hidden = $('notes').children.length >= LIMITS.notes;
  const hints = [...mood().hints, ...MORE_HINTS];
  $('notes').querySelectorAll('input').forEach((i, n) => { i.placeholder = hints[n]; });
};
const noteValues = () => [...$('notes').querySelectorAll('input')].map((i) => i.value.trim());
const picked = (name) => document.querySelector(`input[name=${name}]:checked`)?.value;

const LOOKS = ['mood', 'flower', 'color', 'scene', 'tune', 'paper', 'hand', 'stamp'];
function draft() {
  return {
    to: $('to').value.trim(), from: $('from').value.trim(), letter: $('letter').value.trim(),
    notes: noteValues().filter(Boolean), close: $('close').value.trim(), stars: $('stars').value.trim(), song: songLink($('song').value),
    until: $('untilOn').checked && $('until').value ? new Date($('until').value).getTime() : 0,
    ...Object.fromEntries(LOOKS.map((k) => [k, picked(k)])),
  };
}
function choose(name, value) {
  if (name === 'color' && /^#/.test(value || '')) { $('mix').value = value; $('own').value = value; }
  const el = document.querySelector(`input[name=${name}][value="${CSS.escape(value || '')}"]`) || document.querySelector(`input[name=${name}]`);
  el.checked = true;
}
function save() {
  try { localStorage.setItem('petalpost', JSON.stringify({ ...draft(), notes: noteValues(), song: $('song').value, until: 0 })); } catch { /* private mode */ }
}
function restore(d) {
  $('to').value = d.to || '';
  $('from').value = d.from || '';
  $('letter').value = d.letter || '';
  $('close').value = d.close || '';
  $('notes').textContent = '';
  (d.notes?.length ? d.notes : ['', '', '']).forEach((n) => addNote(n));
  $('stars').value = d.stars || '';
  $('song').value = d.song || '';
  const m = MOODS[has(MOODS, d.mood)];
  for (const k of LOOKS) choose(k, d[k] || (k === 'mood' ? 'love' : m[k]));
  tidy();
}

// What's missing, in words, and the field to put the cursor in.
function trouble(d) {
  if (!d.to) return ['Add the name of the person it’s for.', 'to'];
  if (!d.letter) return ['Write a few words in the letter first.', 'letter'];
  if ($('song').value.trim() && !d.song) return ['That song link doesn’t look right. Paste one from Spotify, YouTube, Apple Music, SoundCloud, JioSaavn or Gaana.', 'song'];
  if ($('lockOn').checked && !$('question').value.trim()) return ['Add the question that unlocks it.', 'question'];
  if ($('lockOn').checked && !usableAnswer($('answer').value)) return ['Add the answer, using letters or numbers.', 'answer'];
  if ($('untilOn').checked && !d.until) return ['Pick the day it opens.', 'until'];
  if ($('untilOn').checked && d.until <= Date.now()) return ['Pick a day that’s still to come.', 'until'];
  return null;
}
function ready() {
  const d = draft(), t = trouble(d);
  $('problem').textContent = t ? t[0] : '';
  if (!t) return d;
  $(t[1]).focus();
  return null;
}

let hello = '';
let listening = false;
function listen(on) {
  listening = on;
  $('listen').textContent = on ? 'Stop' : 'Listen';
  on ? music.play(picked('tune')) : music.stop();
}

function recolor() {
  const d = draft(), c = colorOf(d.color), f = flowerOf(d);
  paint(d);
  $('meaning').textContent = d.flower === 'rose' ? `${c.name}: “${c.says}.”` : `A ${f.name.toLowerCase()} says “${f.says}.”`;
  $('mini').lastElementChild.textContent = stampOf(d);
  $('stars').placeholder = d.to || 'Their name';
  $('close').placeholder = mood().close;
}
const unfold = (from = 0.45) => { const { scene } = stage; if (scene && !calm) { scene.bloom = from; scene.bloomTo(1, 2.2); } };

function setupComposer() {
  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const chips = (id, name, set, label = (v) => v.name, css = () => '') => {
    $(id).setAttribute('role', 'radiogroup');
    $(id).innerHTML = Object.entries(set).map(([k, v], i) =>
      `<label><input type="radio" name="${name}" value="${k}"${i ? '' : ' checked'}><span style="${esc(css(v))}">${label(v)}</span></label>`).join('');
  };
  chips('moods', 'mood', MOODS);
  chips('flowers', 'flower', FLOWERS);
  chips('tunes', 'tune', TUNES, (v) => v);
  chips('hands', 'hand', HANDS, undefined, (v) => `font-family:${v.css};font-size:${v.size * 1.35}rem`);
  chips('stamps', 'stamp', STAMPS, (v) => (v === 'Initial' ? v : v + '\uFE0E'));
  document.querySelectorAll('[name=stamp]').forEach((i) => i.setAttribute('aria-label', i.value));
  $('papers').innerHTML = Object.entries(PAPERS).map(([k, p]) =>
    `<label title="${p.name}"><input type="radio" name="paper" value="${k}" aria-label="${p.name}"><span style="background:${p.c}"></span></label>`).join('');
  $('scenes').innerHTML = Object.entries(SCENES).map(([k, p]) =>
    `<label><input type="radio" name="scene" value="${k}"><span><i style="background:radial-gradient(circle at ${50 + p.at[0] * 24}% ${44 - p.at[1] * 22}%,${p.orb} ${p.at[2] * 9}px,#0000 ${p.at[2] * 9 + 1}px),linear-gradient(${p.top},${p.mid} 45%,${p.low} 74%,${p.hillB} 75%)"></i>${p.name}</span></label>`).join('');
  $('colors').innerHTML = Object.entries(COLORS).map(([k, c]) =>
    `<label title="${c.name}"><input type="radio" name="color" value="${k}" aria-label="${c.name}"><span style="--c:${c.main};--d:${c.deep};--e:${c.edge}"></span></label>`).join('')
    + '<label title="Mix your own"><input type="radio" name="color" id="own" value="#e0559a" aria-label="Your own colour"><span class="own"></span><input type="color" id="mix" value="#e0559a" aria-label="Mix your own colour"></label>';

  $('mix').addEventListener('input', () => { $('own').value = $('mix').value; $('own').checked = true; recolor(); });
  $('mix').addEventListener('click', () => { $('own').checked = true; recolor(); });
  $('form').addEventListener('change', (e) => {
    const { name, value } = e.target;
    if (name === 'mood') {
      const m = MOODS[value];
      for (const k of ['flower', 'color', 'scene', 'tune', 'paper', 'stamp']) choose(k, m[k]);
      // swap our own words for the new feeling's, never theirs
      if (LETTERS.includes($('letter').value)) $('letter').value = m.letter;
      tidy();
      if (listening) listen(true);
    }
    if (name === 'flower') choose('color', FLOWERS[value].color);
    recolor();
    if (['mood', 'flower', 'color'].includes(name)) unfold(name === 'color' ? 0.55 : 0.1);
    if (name === 'tune') listen(value !== 'none');
    save();
  });
  $('shuffle').onclick = () => {
    const any = (set) => { const k = Object.keys(set); return k[Math.floor(Math.random() * k.length)]; };
    for (const [k, set] of [['flower', FLOWERS], ['color', COLORS], ['scene', SCENES], ['paper', PAPERS], ['stamp', STAMPS], ['hand', HANDS]]) choose(k, any(set));
    recolor();
    unfold(0.1);
    save();
  };
  for (const id of ['to', 'from']) $(id).addEventListener('input', recolor);
  $('form').addEventListener('input', () => { $('problem').textContent = ''; save(); });
  $('listen').onclick = () => listen(!listening && picked('tune') !== 'none');
  $('addNote').onclick = () => addNote('', true);
  $('lockOn').onchange = (e) => { $('lockBox').hidden = !e.target.checked; if (e.target.checked) $('question').focus(); };
  $('untilOn').onchange = (e) => { $('untilBox').hidden = !e.target.checked; };

  $('starter').onclick = () => {
    const box = $('letter');
    if (box.value.trim() && !LETTERS.includes(box.value) && !confirm('Replace what you’ve written?')) return;
    box.value = mood().letter;
    save();
  };

  $('form').onsubmit = async (e) => {
    e.preventDefault();
    const d = ready();
    if (!d) return;
    listen(false);
    const lock = $('lockOn').checked ? { question: $('question').value.trim(), answer: $('answer').value } : null;
    $('make').disabled = true;
    try {
      const same = JSON.stringify([d, lock]);
      if (sealed.same !== same) {
        const long = await makeHash(d, lock);
        // If it can't be saved, the long link still works on its own.
        const short = await shorten(long).catch((err) => { console.warn(err); return null; });
        sealed = { same: short && same, url: opener + (short || long), short: !!short };
      }
      const { url, short } = sealed;
      $('link').value = url;
      $('doneTitle').textContent = `${d.to}’s ${flowerOf(d).name.toLowerCase()} is ready`;
      $('doneNote').textContent = [
        lock ? 'Only the right answer opens it, and there’s no way to recover it without one.' : 'Anyone you give this link to can open it.',
        short ? 'The letter is stored scrambled, and only this link can unscramble it.'
          : 'The short link couldn’t be made just now, so this is the long one. It works the same.',
      ].join(' ');
      $('copy').textContent = 'Copy link';
      $('share').hidden = !navigator.share;
      hello = `I left something for you ${flowerOf(d).icon}`;
      $('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(`${hello}\n${url}`);
      $('done').showModal();
    } catch (err) {
      console.error(err);
      $('problem').textContent = lock && !window.crypto?.subtle
        ? 'Locking needs a secure (https) page. Turn the lock off, or open this page over https.'
        : 'The link couldn’t be made. Try again.';
    } finally { $('make').disabled = false; }
  };
  // The real page, in a frame, so what you see is exactly what they get.
  $('preview').onclick = async () => {
    const d = ready();
    if (!d) return;
    listen(false);
    const frame = document.createElement('iframe');
    frame.title = 'Preview of your message';
    frame.allow = 'autoplay';
    frame.src = opener + (await makeHash({ ...d, until: 0 }));
    stage.scene?.pause(true);
    $('previewBox').prepend(frame);
    $('previewBox').showModal();
  };
  $('exit').onclick = () => $('previewBox').close();
  $('previewBox').onclose = () => {
    $('previewBox').querySelector('iframe')?.remove();
    stage.scene?.pause(false);
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('link').value); } catch { $('link').select(); document.execCommand('copy'); }
    $('copy').textContent = 'Copied';
  };
  $('share').onclick = () => navigator.share({ text: hello, url: $('link').value }).catch(() => {});
  $('closeDone').onclick = () => $('done').close();
}

const drafted = () => { try { return JSON.parse(localStorage.getItem('petalpost')) || {}; } catch { return {}; } };

setupComposer();
restore(drafted());
recolor();
document.addEventListener('visibilitychange', () => music.hush(document.hidden));
await loadScene(() => true);
