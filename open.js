// Opens a message, and nothing else.
import { readHash, usableAnswer } from './link.js';
import { isShort, lengthen } from './short.js';
import { $, wait, calm, music, view, stage, loadScene, paint, flowerOf, stampOf } from './common.js';

const body = document.body;
let msg = null;            // the message being opened
let run = 0;               // goes up whenever we leave a screen, so old steps stop
let notesLeft = [];
let busy = false;

const waitText = (ms) => {
  const m = Math.ceil(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), s = Math.ceil(ms / 1000);
  const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
  if (d) return n(d, 'day') + (h ? ` and ${n(h, 'hour')}` : '');
  if (h) return n(h, 'hour') + (m % 60 ? ` and ${n(m % 60, 'minute')}` : '');
  return ms > 60000 ? n(m, 'minute') : n(s, 'second');
};

function start(rose) {
  const me = ++run;
  msg = rose.msg;
  busy = false;
  paint(msg, true);
  stage.scene?.reset(false);
  const env = $('envelope');
  env.className = '';
  $('note').classList.remove('show');
  $('hud').classList.remove('show', 'held');
  $('address').textContent = msg.to || 'You';
  $('address').style.setProperty('--fit', Math.min(1, 16 / (msg.to.length || 1))); // long names get smaller, not cut off
  document.querySelectorAll('.mono').forEach((t) => { t.textContent = stampOf(msg); });
  $('ask').hidden = true;
  $('askNo').textContent = '';
  $('seal').disabled = true;
  $('hint').textContent = '';
  view('sealed');

  const unseal = () => {
    env.classList.remove('locked');
    $('ask').hidden = true;
    $('seal').disabled = false;
    $('sealedTop').textContent = msg.from ? `${msg.from} sent you something` : 'Someone sent you something';
    $('hint').textContent = 'Press and hold the seal';
  };
  const gate = () => {
    if (me !== run) return;
    if (!rose.unlock) return unseal();
    env.classList.add('locked');
    $('sealedTop').textContent = 'Only you can open this';
    $('hint').textContent = '';
    $('askText').textContent = rose.question;
    $('reply').value = '';
    $('ask').hidden = false;
    $('ask').onsubmit = async (e) => {
      e.preventDefault();
      if (!usableAnswer($('reply').value)) return;
      $('askNo').textContent = 'Checking…';
      const opened = await rose.unlock($('reply').value);
      if (me !== run) return;
      if (!opened) { $('askNo').textContent = 'That’s not it. Try another way of saying it.'; return; }
      msg = opened;
      rose.unlock = null;
      paint(msg, true);
      document.querySelectorAll('.mono').forEach((t) => { t.textContent = stampOf(msg); });
      unseal();
      $('seal').focus({ preventScroll: true });
    };
  };
  const tick = () => {
    if (me !== run) return;
    const left = msg.until - Date.now();
    if (left <= 0) return gate();
    env.classList.add('locked');
    $('sealedTop').textContent = 'Not yet';
    $('hint').textContent = `This opens in ${waitText(left)}`;
    setTimeout(tick, Math.min(left, 1000));
  };
  tick();
}

function setupSeal() {
  const seal = $('seal');
  let timer = 0;
  const let_go = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    seal.classList.remove('holding');
    $('hint').textContent = 'Keep holding until it breaks';
  };
  seal.addEventListener('pointerdown', (e) => {
    if (seal.disabled || timer) return;
    seal.setPointerCapture(e.pointerId);
    music.wake();
    seal.classList.add('holding');
    navigator.vibrate?.(12);
    timer = setTimeout(() => { timer = 0; seal.classList.remove('holding'); breakSeal(); }, 950);
  });
  for (const t of ['pointerup', 'pointercancel']) seal.addEventListener(t, let_go);
  // Safari on iPhone only unlocks sound when the finger lifts.
  seal.addEventListener('pointerup', () => { if (msg) music.wake(); });
  seal.addEventListener('contextmenu', (e) => e.preventDefault());
  // Keyboard and screen readers press rather than hold.
  seal.addEventListener('click', (e) => { if (e.detail === 0) breakSeal(); });
}

async function breakSeal() {
  if ($('seal').disabled) return;
  const me = run;
  $('seal').disabled = true;
  navigator.vibrate?.([20, 40, 30]);
  music.wake();
  music.crack();
  if (msg.tune !== 'none') body.classList.add('music');
  setTimeout(() => { if (me === run) music.play(msg.tune); }, 500);
  $('hint').textContent = '';
  $('sealedTop').textContent = '\u00a0';
  $('envelope').classList.add('broke');
  await wait(calm ? 50 : 550);
  $('envelope').classList.add('open');
  await wait(calm ? 50 : 1650);
  if (me === run) letter(false);
}

async function letter(again) {
  const me = ++run;
  const paper = $('paper'), words = [];
  const fill = (el, text) => {
    el.textContent = '';
    for (const part of text.split(/(\s+)/)) {
      if (!part.trim()) { el.append(part); continue; }
      const s = document.createElement('span');
      s.textContent = part;
      el.append(s);
      words.push(s);
    }
  };
  fill($('dear'), msg.to ? `${msg.to},` : '');
  fill($('words'), msg.letter);
  fill($('sign'), msg.from);
  paper.classList.remove('dust');
  paper.scrollTop = 0;
  $('turn').classList.remove('show');
  $('turn').textContent = again ? `Back to the ${flowerOf(msg).name.toLowerCase()}` : `Turn it into ${flowerOf(msg).a}`;
  $('turn').onclick = () => {
    $('turn').onclick = null; // a double tap must not start it twice
    again ? finale(true) : intoRose();
  };
  view('letter');

  let skip = calm || again;
  paper.onclick = () => { skip = true; };
  if (!skip) await wait(900);
  const pace = Math.min(170, 16000 / words.length);
  for (const w of words) {
    if (me !== run) return;
    w.classList.add('in');
    if (skip) continue;
    // follow the writing down the page
    const low = w.offsetTop + w.offsetHeight - paper.offsetTop + 40;
    if (low > paper.scrollTop + paper.clientHeight) paper.scrollTo({ top: low - paper.clientHeight * 0.6, behavior: 'smooth' });
    await wait(/[.!?…।]$/.test(w.textContent) ? pace * 3 : pace);
  }
  $('turn').classList.add('show');
}

async function intoRose() {
  const me = ++run;
  $('turn').textContent = stage.scene ? $('turn').textContent : 'One moment…';
  await sceneReady; // on a slow connection the 3D may still be on its way
  if (me !== run) return;
  if (!stage.scene) { notesLeft = [...msg.notes]; view('rose'); return hud(); }
  const r = $('paper').getBoundingClientRect();
  $('paper').classList.add('dust');
  $('turn').classList.remove('show');
  busy = true;
  const gathered = stage.scene.gather(r);
  await wait(900);
  if (me !== run) return;
  view('rose');
  await gathered;
  if (me !== run) return;
  await stage.scene.bloomTo(1, 6);
  if (me !== run) return;
  busy = false;
  notesLeft = [...msg.notes];
  hud();
}

function hud() {
  const n = notesLeft.length;
  const first = n === msg.notes.length;
  $('hudText').textContent = !n ? (msg.notes.length ? 'That was the last one' : 'It’s yours')
    : first ? (n === 1 ? 'One petal has something written on it' : `${n} petals have something written on them`)
      : n === 1 ? 'One more' : `${n} more`;
  $('pull').textContent = n ? 'Pull a petal' : 'Look up';
  $('pull').onclick = () => (notesLeft.length ? pull() : finale(false));
  $('hud').classList.add('show');
}

function tapRose(x, y) {
  if (body.dataset.view !== 'rose' || !stage.scene) return;
  if (stage.scene.held) return dropNote();
  if (busy || !notesLeft.length) return;
  const m = stage.scene.petalAt(x, y);
  if (m) pull(m);
}

async function pull(m) {
  if (busy) return;
  busy = true;
  $('pull').onclick = null;
  const me = run;
  const words = notesLeft.shift();
  $('hud').classList.remove('show');
  music.chime(msg.notes.length - notesLeft.length - 1);
  navigator.vibrate?.(10);
  const width = Math.min(innerWidth * 0.9, 480, innerHeight * 0.74);
  await stage.scene?.pluck(m || stage.scene.nextPetal(), width);
  if (me !== run) return;
  const p = $('note').firstElementChild;
  p.textContent = words;
  p.style.width = `${width * 0.64}px`;
  // as big as the petal allows for this many letters
  p.style.setProperty('--size', `${Math.max(15, Math.min(width * 0.092, width * Math.sqrt(0.46 / words.length)))}px`);
  $('hud').classList.add('held');
  $('note').classList.add('show');
  $('hudText').textContent = '';
  $('pull').textContent = 'Let it go';
  $('pull').onclick = dropNote;
  $('hud').classList.add('show');
  busy = false;
}

async function dropNote() {
  if (busy) return;
  busy = true;
  $('pull').onclick = null;
  const me = run;
  $('note').classList.remove('show');
  $('hud').classList.remove('show', 'held');
  await wait(calm ? 0 : 350);
  await stage.scene?.release();
  if (me !== run) return;
  busy = false;
  hud();
}

function finale(again) {
  run++;
  $('hud').classList.remove('show');
  $('closing').textContent = msg.close;
  $('closing').hidden = !msg.close;
  $('closing').classList.toggle('long', msg.close.length > 45);
  $('closingFrom').textContent = msg.from;
  $('ourSong').hidden = !msg.song;
  if (msg.song) $('ourSong').href = msg.song;
  view('end');
  if (!again) {
    $('end').style.transitionDelay = '0s';
    stage.scene?.writeInStars(msg.stars || msg.to || '♥');
  }
}

// ---------------------------------------------------------------- start

function nothing(title, words) {
  run++;
  paint({}, true);
  stage.scene?.reset(true);
  $('brokenTitle').textContent = title;
  $('brokenText').textContent = words;
  view('broken');
}

async function route() {
  body.classList.remove('music');
  music.stop();
  $('retry').hidden = true;
  const asked = location.hash;
  let rose;
  try { rose = await readHash(isShort(asked) ? await lengthen(asked) : asked); } catch (err) {
    if (location.hash !== asked) return; // another link was opened meanwhile
    if (err.message === 'offline') {
      nothing('Your letter couldn’t load', 'It’s still there. Check your connection, then try again.');
      $('retry').hidden = false;
      return;
    }
    if (err.message === 'gone') return nothing('This letter can’t be found', 'The link may have a letter missing, or the message was taken down. Ask them to send it again.');
    return nothing('This link lost a piece', 'Part of it went missing on the way. Ask them to send it again, and open it by tapping it instead of typing it out.');
  }
  if (location.hash !== asked) return;
  if (!rose) return nothing('There’s no message here', 'If someone sent you one, open it from the full link they gave you.');
  start(rose);
}

document.fonts?.load('italic 40px Rosarivo').catch(() => {}); // the stars need it later
setupSeal();
$('again').onclick = () => letter(true);
$('ourSong').onclick = () => music.stop();
$('mute').onclick = () => {
  music.muted = !music.muted;
  $('mute').setAttribute('aria-pressed', music.muted);
};
document.addEventListener('visibilitychange', () => music.hush(document.hidden));
addEventListener('hashchange', route);
$('retry').onclick = route;
await route();
const sceneReady = loadScene(() => body.dataset.view === 'broken').then(() => {
  if (stage.scene) stage.scene.onTap = tapRose;
});
