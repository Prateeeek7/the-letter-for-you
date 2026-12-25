// Played live with Web Audio, so there are no files to load. The pieces are original,
// apart from three old melodies that are in the public domain.

// Chords are semitones above the root, one per bar, played in the order given by `arp`
// as [beat, which note]. The melody is [beat, semitones, length] over the whole loop.
const EIGHTHS = [0, 1, 2, 3, 2, 1, 2, 1].map((k, i) => [i / 2, k]);
const D = [-12, -5, 0, 4], A = [-17, -5, -1, 2], BM = [-15, -8, -3, 0], FM = [-20, -8, -5, -1], G = [-19, -12, -7, -3];
const AM6 = [-24, -17, -12], E6 = [-29, -17, -13];
const line = (from, notes) => notes.map((n, i) => [from + i, n, 1]);
const TUNES = {
  box: {
    root: 67, bpm: 104, beats: 3, voice: 'box',
    chords: [[0, 7, 16], [-3, 4, 12], [-7, 0, 9], [-5, 2, 11], [0, 7, 16], [-8, 4, 11], [-7, 0, 9], [-5, 2, 7]],
    melody: [[0, 16, 2], [2, 14, 1], [3, 12, 3], [6, 9, 2], [8, 12, 1], [9, 14, 3], [12, 16, 2], [14, 19, 1],
      [15, 16, 3], [18, 14, 1], [19, 12, 1], [20, 9, 1], [21, 11, 3]],
  },
  piano: {
    root: 60, bpm: 66, beats: 4, voice: 'piano',
    chords: [[-12, -5, 4, 7], [-15, -8, 0, 4], [-7, 0, 5, 9], [-5, 2, 7, 11]],
    melody: [[1, 16, 2], [3, 14, 1], [4, 12, 3], [9, 17, 1.5], [10.5, 16, 1.5], [12, 14, 2], [14, 11, 2]],
  },
  air: {
    root: 57, bpm: 50, beats: 4, voice: 'air',
    chords: [[-12, 0, 7, 16], [-8, 4, 11, 16], [-15, 4, 9, 12], [-7, 0, 9, 14]],
    melody: [[2, 28, 2], [7, 23, 2], [11, 24, 1], [13, 21, 3]],
  },
  sunny: {
    root: 60, bpm: 116, beats: 4, voice: 'pluck',
    arp: [[0, 0], [1, 1], [1, 2], [1.5, 3], [2.5, 3], [3, 1], [3, 2], [3.5, 3]],
    chords: [[-12, 0, 4, 7], [-17, -1, 2, 7], [-15, 0, 4, 9], [-19, 0, 5, 9], [-12, 0, 4, 7], [-17, -1, 2, 7], [-19, 0, 5, 9], [-17, -1, 5, 7]],
    melody: [[0, 16, 1], [1, 19, 1], [2.5, 16, 1], [4, 14, 1.5], [6, 11, 1], [8, 12, 1], [9, 16, 1], [10.5, 21, 1], [12, 19, 2],
      [16, 16, 1], [17, 19, 1], [18.5, 24, 1], [20, 23, 1.5], [22, 19, 1], [24, 21, 1], [25, 19, 1], [26.5, 16, 1], [28, 14, 3]],
  },
  late: {
    root: 58, bpm: 74, beats: 4, voice: 'piano', drums: true,
    arp: [[0, 0], [0.02, 1], [0.04, 2], [0.06, 3], [2.5, 1], [2.52, 2], [2.54, 3]],
    chords: [[-12, 4, 7, 11], [-15, 0, 4, 7], [-10, 0, 5, 9], [-17, 2, 5, 9]],
    melody: [[1.5, 14, 0.5], [2, 16, 1.5], [5, 12, 1], [6.5, 11, 1], [9.5, 12, 0.5], [10, 17, 1.5], [13, 14, 1], [14.5, 9, 1]],
  },
  canon: {
    root: 62, bpm: 58, beats: 2, voice: 'piano', arp: [[0, 0], [0.5, 1], [1, 2], [1.5, 3]],
    chords: [D, A, BM, FM, G, D, G, A, D, A, BM, FM, G, D, G, A],
    melody: [16, 14, 12, 11, 9, 7, 9, 11, 12, 11, 9, 7, 5, 4, 5, 7].map((n, i) => [i * 2, n, 2]),
  },
  elise: {
    root: 69, bpm: 250, beats: 6, voice: 'piano', arp: [[0, 0], [1, 1], [2, 2]],
    chords: [[], AM6, E6, AM6, [], AM6, E6, AM6],
    melody: [
      ...line(0, [7, 6, 7, 2, 5, 3]), [6, 0, 3], ...line(9, [-9, -5, 0]), [12, 2, 3], ...line(15, [-5, -1, 2]),
      [18, 3, 3], ...line(21, [-5, 7, 6]),
      ...line(24, [7, 6, 7, 2, 5, 3]), [30, 0, 3], ...line(33, [-9, -5, 0]), [36, 2, 3], ...line(39, [-5, 3, 2]),
      [42, 0, 3], [46, 7, 1], [47, 6, 1]],
  },
  birthday: {
    root: 60, bpm: 112, beats: 3, voice: 'box', arp: [[0, 0], [1, 1], [2, 2]],
    chords: [[], [0, 4, 7], [-5, 2, 5], [-5, 2, 5], [0, 4, 7], [0, 4, 7], [-7, 0, 9], [-5, 4, 7], [0, 4, 7]],
    melody: [[2, 7, 0.75], [2.75, 7, 0.25], [3, 9, 1], [4, 7, 1], [5, 12, 1], [6, 11, 2], [8, 7, 0.75], [8.75, 7, 0.25],
      [9, 9, 1], [10, 7, 1], [11, 14, 1], [12, 12, 2], [14, 7, 0.75], [14.75, 7, 0.25], [15, 19, 1], [16, 16, 1], [17, 12, 1],
      [18, 11, 1], [19, 9, 1], [20, 17, 0.75], [20.75, 17, 0.25], [21, 16, 1], [22, 12, 1], [23, 14, 1], [24, 12, 3]],
  },
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Music {
  #ctx; #out; #wet; #timer; #next = 0; #bar = 0; #tune; #muted = false; #noise;

  #open() {
    if (this.#ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = (this.#ctx = new C());
    this.#out = ctx.createGain();
    this.#out.gain.value = this.#muted ? 0 : 0.8;
    this.#out.connect(ctx.destination);

    // A small, soft hall made from decaying noise.
    const len = ctx.sampleRate * 2.6;
    const hall = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = hall.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    const verb = ctx.createConvolver();
    verb.buffer = hall;
    this.#wet = ctx.createGain();
    this.#wet.gain.value = 0.35;
    this.#wet.connect(verb).connect(this.#out);
  }

  // Must be called from a tap, or phones keep the page silent.
  wake() {
    this.#open();
    this.#ctx?.resume().catch(() => {});
  }

  #tone(freq, at, len, vol, { attack = 0.004, type = 'sine' } = {}) {
    const ctx = this.#ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g);
    g.connect(this.#out);
    g.connect(this.#wet);
    o.start(at);
    o.stop(at + len + 0.05);
  }

  #note(voice, midi, at, len, vol) {
    const f = hz(midi);
    if (voice === 'box') {
      this.#tone(f, at, 1.7, vol);
      this.#tone(f * 3.01, at, 0.5, vol * 0.22);
      this.#tone(f * 5.4, at, 0.12, vol * 0.12);
    } else if (voice === 'piano') {
      this.#tone(f, at, 2.2 + len * 0.6, vol, { type: 'triangle' });
      this.#tone(f * 2, at, 1.2, vol * 0.3);
      this.#tone(f * 3, at, 0.6, vol * 0.1);
    } else if (voice === 'pluck') {
      this.#tone(f, at, 1, vol, { type: 'triangle' });
      this.#tone(f * 2, at, 0.45, vol * 0.4);
      this.#tone(f * 4, at, 0.09, vol * 0.2);
    } else {
      this.#tone(f, at, len + 2.5, vol, { attack: 1.1 });
      this.#tone(f * 1.004, at, len + 2.5, vol * 0.7, { attack: 1.4, type: 'triangle' });
    }
  }

  #hiss(at, len, vol) {
    const ctx = this.#ctx;
    if (!this.#noise) {
      this.#noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = this.#noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.#noise;
    f.type = 'highpass';
    f.frequency.value = 3800;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(this.#out);
    src.start(at);
    src.stop(at + len);
  }

  #schedule() {
    const t = this.#tune;
    const beat = 60 / t.bpm;
    while (this.#next < this.#ctx.currentTime + 1.2) {
      const bar = this.#bar % t.chords.length;
      const chord = t.chords[bar];
      if (t.voice === 'air') {
        for (const n of chord) this.#note('air', t.root + n, this.#next, t.beats * beat, 0.045);
      } else {
        const arp = t.arp || (t.voice === 'box' ? [[0, 0], [1, 1], [2, 2]] : EIGHTHS);
        for (const [at, k] of arp) {
          if (chord[k] === undefined) continue;
          this.#note(t.voice, t.root + chord[k], this.#next + at * beat, 1, k ? 0.05 : 0.08);
        }
      }
      if (t.drums) {
        for (const at of [0, 2.5]) this.#tone(52, this.#next + at * beat, 0.28, 0.35);
        for (const at of [1, 3]) this.#hiss(this.#next + at * beat, 0.16, 0.05);
        for (let i = 0; i < 8; i++) this.#hiss(this.#next + (i / 2 + (i % 2) * 0.08) * beat, 0.04, 0.018);
      }
      for (const [at, n, len] of t.melody) {
        if (Math.floor(at / t.beats) !== bar) continue;
        const v = t.voice === 'air' ? 'box' : t.voice;
        this.#note(v, t.root + n, this.#next + (at - bar * t.beats) * beat, len, t.voice === 'air' ? 0.04 : 0.12);
      }
      this.#next += t.beats * beat;
      this.#bar++;
    }
  }

  play(name) {
    this.stop();
    this.wake();
    if (!this.#ctx) return;
    if (!TUNES[name]) { // no tune picked, but the petals still chime
      this.#out.gain.setTargetAtTime(this.#muted ? 0 : 0.8, this.#ctx.currentTime + 1, 0.05);
      return;
    }
    this.#tune = TUNES[name];
    this.#bar = 0;
    this.#next = this.#ctx.currentTime + 0.15;
    this.#out.gain.cancelScheduledValues(0);
    this.#out.gain.setTargetAtTime(this.#muted ? 0 : 0.8, this.#ctx.currentTime, 0.05);
    this.#schedule();
    this.#timer = setInterval(() => this.#schedule(), 400);
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = 0;
    // Notes already queued fade out instead of ringing over the next thing.
    if (this.#ctx) this.#out.gain.setTargetAtTime(0, this.#ctx.currentTime, 0.12);
  }

  get muted() { return this.#muted; }
  set muted(on) {
    this.#muted = on;
    if (this.#ctx) this.#out.gain.setTargetAtTime(on ? 0 : 0.8, this.#ctx.currentTime, 0.08);
  }

  // A page in the background shouldn't keep singing.
  hush(on) {
    if (this.#ctx) (on ? this.#ctx.suspend() : this.#ctx.resume()).catch(() => {});
  }

  chime(step = 0) {
    if (!this.#ctx) return;
    const now = this.#ctx.currentTime;
    const scale = [0, 4, 7, 12, 14, 16, 19, 24];
    [0, 7].forEach((n, i) => this.#note('box', 72 + scale[step % 8] + n, now + i * 0.09, 1, 0.08));
  }

  crack() {
    if (!this.#ctx) return;
    const ctx = this.#ctx;
    const len = ctx.sampleRate * 0.16;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 6 * (Math.random() > 0.6 ? 1 : 0.2);
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    f.type = 'bandpass';
    f.frequency.value = 1900;
    g.gain.value = 0.7;
    src.buffer = buf;
    src.connect(f).connect(g).connect(this.#out);
    src.start();
  }
}
