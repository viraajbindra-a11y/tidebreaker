// ===================== 02 AUDIO: procedural sfx + original music =====================
const Sound = {
  ac: null, master: null, sfx: null, music: null, amb: null, noiseBuf: null, distCurve: null, rainGain: null,
  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
    this.master = ac.createGain(); this.master.connect(comp);
    this.sfx = ac.createGain(); this.sfx.connect(this.master);
    this.music = ac.createGain(); this.music.connect(this.master);
    this.amb = ac.createGain(); this.amb.connect(this.master);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = Math.tanh(x * 6); }
    this.distCurve = c;
    this.applyVolume(); this.startAmbience();
    setInterval(() => Music.tick(), 25);
  },
  applyVolume() {
    if (!this.ac) return;
    this.master.gain.value = Save.data.mute ? 0 : Save.data.vol;
    this.music.gain.value = Save.data.music ? 0.5 : 0;
  },
  now() { return this.ac ? this.ac.currentTime : 0; },
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); },
  osc(type, f0, f1, t, dur, vol, dest, a = 0.005) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    this.env(g, t, a, vol, dur); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05); return o;
  },
  noise(t, dur, vol, ftype, f0, f1, q = 1, dest, a = 0.005) {
    const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; s.loopStart = Math.random(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    this.env(g, t, a, vol, dur); s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
  },
  startAmbience() {
    const ac = this.ac;
    const rain = ac.createBufferSource(); rain.buffer = this.noiseBuf; rain.loop = true;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    const g = this.rainGain = ac.createGain(); g.gain.value = 0.07;
    rain.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.amb); rain.start();
    const sea = ac.createBufferSource(); sea.buffer = this.noiseBuf; sea.loop = true;
    const slp = ac.createBiquadFilter(); slp.type = 'lowpass'; slp.frequency.value = 280;
    const sg = ac.createGain(); sg.gain.value = 0.18;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 0.1; lfo.connect(lg); lg.connect(sg.gain); lfo.start();
    sea.connect(slp); slp.connect(sg); sg.connect(this.amb); sea.start();
  },
  setRain(v) { if (this.rainGain) this.rainGain.gain.setTargetAtTime(v, this.ac.currentTime, 1.2); },
  // ---- effects ----
  play(name, a, b) { if (!this.ac || !SFX[name]) return; try { SFX[name](this.now(), a, b); } catch (e) { } },
};
Input.firstInputHooks.push(() => Sound.unlock());

const SFX = {
  step(t, k = 1) { Sound.osc('sine', 70, 32, t, 0.32, 0.5 * k); Sound.noise(t, 0.35, 0.16 * k, 'bandpass', 900, 300, 0.8); },
  whoosh(t, p = 1) { Sound.noise(t, 0.2, 0.22, 'bandpass', 300 * p, 1400 * p, 1.6, null, 0.04); },
  servo(t) { Sound.osc('sawtooth', 140, 230, t, 0.16, 0.05); },
  hit(t, pow = 1) {
    Sound.osc('sine', 110, 38, t, 0.45 * pow + 0.1, 0.8 * Math.min(pow, 1.4));
    Sound.noise(t, 0.25, 0.5 * Math.min(pow, 1.3), 'lowpass', 3000, 200, 0.7);
    Sound.noise(t, 0.3, 0.3, 'bandpass', 420, 160, 3); // fleshy squelch
    Sound.osc('square', 210, 90, t, 0.12, 0.08);
  },
  clang(t, pow = 1) {
    for (const f of [520, 787, 1170, 1630]) Sound.osc('triangle', f * rand(0.97, 1.03), f * 0.96, t, 0.6, 0.1 * pow);
    Sound.noise(t, 0.08, 0.35, 'highpass', 2000, 2000, 0.7);
    Sound.osc('sine', 90, 50, t, 0.25, 0.35 * pow);
  },
  parry(t) { SFX.clang(t, 1.2); Sound.osc('sine', 880, 1760, t + 0.02, 0.5, 0.18); Sound.osc('sine', 1320, 2640, t + 0.06, 0.6, 0.1); },
  hurt(t) { SFX.clang(t, 0.8); Sound.noise(t, 0.4, 0.3, 'lowpass', 1800, 150, 1); Sound.osc('sawtooth', 160, 60, t, 0.3, 0.12); },
  roar(t, size = 1, pitch = 1) {
    const ac = Sound.ac, dur = 1.1 + size * 0.9, base = 85 * pitch;
    const sh = ac.createWaveShaper(); sh.curve = Sound.distCurve;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(350, t); bp.frequency.linearRampToValueAtTime(1100 * pitch, t + dur * 0.3); bp.frequency.linearRampToValueAtTime(300, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * size, t + 0.18);
    g.gain.setValueAtTime(0.32 * size, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    sh.connect(bp); bp.connect(g); g.connect(Sound.sfx);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 7 + rand(3); lg.gain.value = base * 0.08; lfo.connect(lg); lfo.start(t); lfo.stop(t + dur);
    for (const det of [0.99, 1, 1.013, 0.5]) {
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * det * 0.8, t); o.frequency.linearRampToValueAtTime(base * det * 1.35, t + dur * 0.35); o.frequency.linearRampToValueAtTime(base * det * 0.7, t + dur);
      lg.connect(o.frequency); o.connect(sh); o.start(t); o.stop(t + dur + 0.05);
    }
    Sound.noise(t, dur, 0.22 * size, 'bandpass', 700 * pitch, 400, 1.2, null, 0.15);
  },
  thunder(t, close = 1) {
    if (close > 0.6) Sound.noise(t, 0.25, 0.35, 'highpass', 1500, 600, 0.5);
    Sound.noise(t + 0.05, 2.6, 0.5 * close, 'lowpass', 600, 60, 0.6, null, 0.06);
    Sound.osc('sine', 50, 28, t, 1.6, 0.35 * close, null, 0.05);
  },
  charge(t, dur = 0.5) { Sound.osc('sine', 180, 1100, t, dur, 0.12, null, 0.05); Sound.osc('sawtooth', 90, 550, t, dur, 0.04, null, 0.05); },
  plasma(t) { Sound.osc('sawtooth', 1400, 110, t, 0.45, 0.22); Sound.noise(t, 0.35, 0.3, 'bandpass', 3000, 400, 1); Sound.osc('sine', 200, 60, t, 0.4, 0.4); },
  missile(t) { Sound.noise(t, 0.5, 0.18, 'bandpass', 600, 2400, 2); Sound.osc('square', 300, 120, t, 0.08, 0.06); },
  dart(t) { Sound.osc('square', 2200, 400, t, 0.12, 0.08); Sound.noise(t, 0.1, 0.15, 'highpass', 4000, 1500, 1); },
  boom(t, s = 1) { Sound.noise(t, 0.8 * s + 0.3, 0.6, 'lowpass', 1600, 70, 0.7); Sound.osc('sine', 80, 26, t, 0.9 * s, 0.7); },
  zap(t) {
    Sound.osc('sawtooth', 120, 90, t, 0.45, 0.15); Sound.noise(t, 0.45, 0.25, 'highpass', 3000, 6000, 1);
    for (let i = 0; i < 6; i++) Sound.osc('square', rand(200, 900), rand(80, 300), t + i * 0.05, 0.05, 0.06);
  },
  splash(t, s = 1) { Sound.noise(t, 0.6 * s + 0.2, 0.35 * Math.min(s, 1.5), 'lowpass', 2400, 300, 0.6, null, 0.02); },
  dashSfx(t) { Sound.noise(t, 0.35, 0.3, 'bandpass', 400, 2200, 1.5, null, 0.02); Sound.osc('sawtooth', 80, 160, t, 0.3, 0.08); },
  ui(t, k = 0) { Sound.osc('sine', [660, 880, 990, 440][k] || 660, null, t, 0.08, 0.12); },
  confirm(t) { Sound.osc('square', 523, null, t, 0.08, 0.06); Sound.osc('square', 784, null, t + 0.07, 0.12, 0.06); },
  radio(t) { Sound.noise(t, 0.12, 0.08, 'bandpass', 2200, 1800, 2); },
  alarm(t) { Sound.osc('square', 740, null, t, 0.12, 0.05); Sound.osc('square', 560, null, t + 0.14, 0.12, 0.05); },
  ultStart(t) { Sound.osc('sawtooth', 60, 600, t, 0.9, 0.15, null, 0.1); Sound.osc('sine', 120, 1200, t, 0.9, 0.2, null, 0.1); Sound.noise(t, 0.9, 0.2, 'bandpass', 200, 4000, 1, null, 0.2); },
  grab(t) { Sound.noise(t, 0.4, 0.3, 'lowpass', 900, 200, 1); SFX.clang(t, 0.6); },
  hiss(t) { Sound.noise(t, 0.45, 0.05, 'highpass', 3500, 5200, 0.7, null, 0.02); },                       // hydraulics venting
  thud(t, k = 1) { Sound.osc('sine', 46, 22, t, 0.7, 0.75 * k); Sound.noise(t, 0.5, 0.22 * k, 'lowpass', 420, 70, 0.8); }, // a monster's footfall
  glass(t) { for (let i = 0; i < 8; i++) Sound.osc('triangle', rand(2400, 5200), rand(1800, 3000), t + i * 0.015, 0.25, 0.05); Sound.noise(t, 0.4, 0.32, 'highpass', 2500, 1200, 0.8); },
  heartbeat(t) { Sound.osc('sine', 62, 40, t, 0.14, 0.42); Sound.osc('sine', 56, 38, t + 0.21, 0.17, 0.34); },
};

// ---------------- music (original compositions) ----------------
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const Ins = {
  kick(t, v = 1) { Sound.osc('sine', 150, 42, t, 0.28, 0.9 * v, Sound.music); },
  snare(t, v = 1) { Sound.noise(t, 0.16, 0.45 * v, 'highpass', 1400, 900, 0.6, Sound.music); Sound.osc('triangle', 190, 140, t, 0.08, 0.3 * v, Sound.music); },
  hat(t, v = 1) { Sound.noise(t, 0.035, 0.18 * v, 'highpass', 7500, 7500, 0.8, Sound.music); },
  tom(t, m) { Sound.osc('sine', mf(m), mf(m) * 0.6, t, 0.3, 0.5, Sound.music); },
  bass(t, m, d = 0.16, v = 1) {
    const ac = Sound.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = mf(m); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + d); f.Q.value = 4;
    Sound.env(g, t, 0.005, 0.32 * v, d); o.connect(f); f.connect(g); g.connect(Sound.music); o.start(t); o.stop(t + d + 0.05);
  },
  power(t, m, d = 0.2, v = 1) {
    const ac = Sound.ac, sh = ac.createWaveShaper(), f = ac.createBiquadFilter(), g = ac.createGain();
    sh.curve = Sound.distCurve; f.type = 'lowpass'; f.frequency.value = 2400;
    Sound.env(g, t, 0.006, 0.11 * v, d); sh.connect(f); f.connect(g); g.connect(Sound.music);
    for (const [iv, det] of [[0, 1], [7, 1], [12, 1.003], [0, 0.997]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m + iv) * det; o.connect(sh); o.start(t); o.stop(t + d + 0.05); }
  },
  lead(t, m, d = 0.3, v = 1) {
    const ac = Sound.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = mf(m); o2.frequency.value = mf(m) * 1.004;
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = mf(m) * 0.012; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    f.type = 'lowpass'; f.frequency.value = 3200; Sound.env(g, t, 0.02, 0.09 * v, d);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(Sound.music);
    for (const x of [o, o2, l]) { x.start(t); x.stop(t + d + 0.05); }
  },
  pad(t, ms, d = 2, v = 1) {
    const ac = Sound.ac, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 1100;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d);
    f.connect(g); g.connect(Sound.music);
    for (const m of ms) for (const det of [0.995, 1.005]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m) * det; o.connect(f); o.start(t); o.stop(t + d + 0.05); }
  },
  bell(t, m, v = 1) { Sound.osc('sine', mf(m), null, t, 1.2, 0.09 * v, Sound.music); Sound.osc('sine', mf(m) * 2.76, null, t, 0.5, 0.03 * v, Sound.music); },
};
// Fight theme in D minor. Chord roots per bar: Dm Bb F C | Dm Bb Gm A
const FIGHT_ROOTS = [38, 34, 41, 36, 38, 34, 43, 33];
const FIGHT_MELODY = [ // [bar, step, midi, len(steps)]  — original heroic motif
  [0, 0, 74, 3], [0, 4, 77, 2], [0, 6, 81, 4], [0, 12, 79, 2], [0, 14, 77, 2],
  [1, 0, 77, 6], [1, 8, 74, 2], [1, 10, 72, 2], [1, 12, 74, 4],
  [2, 0, 72, 3], [2, 4, 76, 2], [2, 6, 81, 6], [2, 14, 79, 2],
  [3, 0, 79, 8], [3, 8, 76, 4], [3, 12, 72, 4],
  [4, 0, 74, 3], [4, 4, 77, 2], [4, 6, 81, 4], [4, 12, 84, 4],
  [5, 0, 82, 6], [5, 8, 81, 2], [5, 10, 79, 2], [5, 12, 77, 4],
  [6, 0, 79, 4], [6, 4, 82, 4], [6, 8, 86, 8],
  [7, 0, 85, 6], [7, 8, 81, 4], [7, 12, 76, 4],
];
const RIFF = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0];
const SONGS = {
  fight: {
    bpm: 132, step(s, t, M) {
      const st = s % 16, bar = Math.floor(s / 16) % 8, root = FIGHT_ROOTS[bar], d = 60 / this.bpm / 4, hot = M.intensity;
      if (st % 8 === 0 || st === 10 || (hot > 0 && st === 14)) Ins.kick(t);
      if (st === 4 || st === 12) Ins.snare(t);
      if (st % 2 === 0) Ins.hat(t, st % 4 === 0 ? 1 : 0.6); else if (hot > 1) Ins.hat(t, 0.4);
      Ins.bass(t, root + (st % 4 === 2 ? 12 : 0), d * 0.9, st % 4 === 0 ? 1 : 0.7);
      if (RIFF[st]) Ins.power(t, root + 12, d * (st === 6 ? 3.5 : 2.5));
      if (Math.floor(s / 128) % 2 === 1 || hot > 0) for (const n of FIGHT_MELODY) if (n[0] === bar && n[1] === st) Ins.lead(t, n[2], n[3] * d, 1);
      if (st === 0 && bar === 0 && Math.floor(s / 16) % 16 === 0) Ins.pad(t, [62, 65, 69], d * 32, 0.8);
    }
  },
  boss: {
    bpm: 144, step(s, t, M) {
      const st = s % 16, bar = Math.floor(s / 16) % 4, roots = [38, 39, 38, 36], root = roots[bar], d = 60 / this.bpm / 4;
      if (st % 4 === 0 || st === 7 || st === 15) Ins.kick(t);
      if (st === 4 || st === 12) Ins.snare(t, 1.1);
      Ins.hat(t, st % 2 ? 0.4 : 0.9);
      Ins.bass(t, root + (st % 8 === 6 ? 13 : 0), d * 0.9);
      if ([0, 3, 6, 8, 11, 14].includes(st)) Ins.power(t, root + 12, d * 2.6, 1.1);
      if (bar % 2 === 1 && st === 0) Ins.lead(t, 86, d * 6, 0.8); if (bar % 2 === 1 && st === 8) Ins.lead(t, 87, d * 8, 0.8);
      if (st === 0 && bar === 0) Ins.pad(t, [50, 53, 56], d * 64, 1);
    }
  },
  title: {
    bpm: 70, step(s, t) {
      const st = s % 32, bar = Math.floor(s / 32) % 4, roots = [38, 34, 36, 33], d = 60 / this.bpm / 4;
      if (st === 0) { Ins.pad(t, [roots[bar] + 24, roots[bar] + 27 + (bar === 3 ? 1 : 0), roots[bar] + 31], d * 32, 1.2); Ins.kick(t, 0.8); Ins.bass(t, roots[bar], d * 24, 0.8); }
      if (st === 16) Ins.tom(t, roots[bar] + 12);
      if (st % 8 === 4) Ins.bell(t, [74, 77, 81, 79][(s / 8 | 0) % 4], 0.6);
    }
  },
  hangar: {
    bpm: 100, step(s, t) {
      const st = s % 16, bar = Math.floor(s / 16) % 4, roots = [41, 38, 34, 36], r = roots[bar], d = 60 / this.bpm / 4;
      const arp = [0, 7, 12, 15, 19, 15, 12, 7]; Ins.bell(t, r + 24 + arp[st % 8] - (bar === 1 ? 0 : 0), 0.35);
      if (st === 0) { Ins.pad(t, [r + 12, r + 16 - (bar === 1 ? 1 : 0), r + 19], d * 16, 0.7); Ins.bass(t, r, d * 8, 0.6); }
      if (st === 8) Ins.kick(t, 0.4);
    }
  },
  victory: {
    bpm: 120, len: 48, step(s, t, M) {
      const d = 60 / this.bpm / 4, seq = { 0: 74, 3: 74, 6: 77, 8: 81, 16: 79, 20: 81, 24: 86 };
      if (seq[s]) { Ins.lead(t, seq[s], d * (s === 24 ? 20 : 3), 1.2); Ins.power(t, seq[s] - 24, d * (s === 24 ? 20 : 3)); }
      if (s === 24) { Ins.kick(t); Ins.pad(t, [62, 66, 69, 74], d * 24, 1.2); }
      if (s < 24 && s % 4 === 0) Ins.snare(t, 0.6);
    }
  },
  ending: {
    bpm: 84, step(s, t) {
      const st = s % 16, bar = Math.floor(s / 16) % 4, roots = [38, 46, 43, 45], r = roots[bar], d = 60 / this.bpm / 4;
      if (st === 0) { Ins.pad(t, [r + 12, r + 16, r + 19], d * 16, 1); Ins.bass(t, r, d * 12, 0.6); }
      const mel = [[0, 78], [4, 81], [8, 83], [12, 81]]; for (const [ms, m] of mel) if (st === ms && bar % 2 === 0) Ins.bell(t, m, 0.7);
      if (st % 4 === 2) Ins.bell(t, r + 31, 0.25);
    }
  },
};
SONGS.fight.bpm = 132;
const Music = {
  cur: null, step: 0, nextT: 0, intensity: 0,
  play(name) { if (this.cur === name) return; this.cur = name; this.step = 0; this.intensity = 0; this.nextT = Sound.ac ? Sound.ac.currentTime + 0.12 : 0; },
  stop() { this.cur = null; },
  tick() {
    const ac = Sound.ac; if (!ac || !this.cur || !Save.data.music) { if (ac) this.nextT = ac.currentTime + 0.1; return; }
    const song = SONGS[this.cur]; if (!song) return;
    if (this.nextT < ac.currentTime) this.nextT = ac.currentTime + 0.05;
    while (this.nextT < ac.currentTime + 0.15) {
      try { song.step(this.step, this.nextT, this); } catch (e) { }
      this.nextT += 60 / song.bpm / 4; this.step++;
      if (song.len && this.step >= song.len) { this.cur = null; break; }
    }
  },
};
