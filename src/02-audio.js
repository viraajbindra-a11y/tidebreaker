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
  fosc(type, f0, f1, t, dur, vol, ftype, ff, q = 1, a = 0.01) { // one oscillator through one filter (motors, servos, creaks)
    const ac = this.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    f.type = ftype; f.frequency.value = ff; f.Q.value = q; this.env(g, t, a, vol, dur); o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05); return o;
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
  growl(t, p = 1) { // a short throaty snarl as a monster winds up: detuned saws rattled by a fast wobble, through the roar's distortion
    const ac = Sound.ac, dur = 0.6, base = 70 * p, sh = ac.createWaveShaper(), bp = ac.createBiquadFilter(), g = ac.createGain();
    sh.curve = Sound.distCurve; bp.type = 'bandpass'; bp.Q.value = 1.3; bp.frequency.setValueAtTime(300 * p, t); bp.frequency.linearRampToValueAtTime(700 * p, t + dur * 0.35); bp.frequency.linearRampToValueAtTime(260, t + dur);
    Sound.env(g, t, 0.07, 0.42, dur); sh.connect(bp); bp.connect(g); g.connect(Sound.sfx);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.type = 'square'; lfo.frequency.value = rand(18, 26); lg.gain.value = base * 0.16; lfo.connect(lg); lfo.start(t); lfo.stop(t + dur + 0.05);
    for (const det of [1, 1.018, 0.5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * det * 0.9, t); o.frequency.linearRampToValueAtTime(base * det * 1.2, t + dur * 0.3); o.frequency.linearRampToValueAtTime(base * det * 0.8, t + dur); lg.connect(o.frequency); o.connect(sh); o.start(t); o.stop(t + dur + 0.05); }
    Sound.noise(t, dur, 0.12, 'bandpass', 520 * p, 300, 1.4, null, 0.05);
  },
  glass(t) { for (let i = 0; i < 8; i++) Sound.osc('triangle', rand(2400, 5200), rand(1800, 3000), t + i * 0.015, 0.25, 0.05); Sound.noise(t, 0.4, 0.32, 'highpass', 2500, 1200, 0.8); },
  heartbeat(t) { Sound.osc('sine', 62, 40, t, 0.14, 0.42); Sound.osc('sine', 56, 38, t + 0.21, 0.17, 0.34); },
  // ---- a giant robot's weight (3D fights) ----
  stomp(t, k = 1, side = 1) { // a footfall: a sub-bass thud through the hull, the ankle clunking as it takes the load, a slap of sea, sometimes the frame creaking
    const kk = Math.min(1.5, k), r = (side > 0 ? 1 : 0.93) * rand(0.96, 1.04);
    Sound.osc('sine', 64 * r, 26, t, 0.5 + 0.15 * kk, 0.45 * kk);                                          // the thud you feel
    Sound.osc('triangle', 128 * r, 52, t, 0.17, 0.15 * kk);                                                 // the part small speakers can play
    Sound.noise(t, 0.38, 0.15 * kk, 'lowpass', 560, 70, 0.9);                                               // rumble
    Sound.noise(t + 0.012, 0.22, 0.05 * kk, 'bandpass', 1300, 520, 1.1);                                  // sea slapping round the shin
    for (const f of [176, 268, 403]) Sound.osc('triangle', f * r, f * 0.92, t + 0.035, 0.16, 0.02 * kk); // the ankle joint clunking home
    if (chance(0.12 + 0.18 * kk)) SFX.creak(t + rand(0.06, 0.14), 0.7 * kk);
  },
  creak(t, k = 1) { // metal groaning under load: a sawtooth rasped by a fast square wobble (stick-slip), through a narrow band
    const ac = Sound.ac, dur = rand(0.24, 0.4), f0 = rand(140, 220), o = Sound.fosc('sawtooth', f0, f0 * rand(0.7, 0.86), t, dur, 0.28 * k, 'bandpass', rand(1200, 1900), 6, 0.05);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.type = 'square'; lfo.frequency.value = rand(22, 36); lg.gain.value = f0 * 0.14; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
  },
  turn(t, k = 1, amt = 1) { // big servos slewing the frame round: a motor whine winding up, gear chatter under it (heavier frames growl lower)
    const f = (95 + 45 * amt) / Math.sqrt(k); Sound.fosc('sawtooth', f, f * 1.45, t, 0.42, 0.075 * Math.min(1.3, k), 'lowpass', 900, 2, 0.08);
    Sound.noise(t, 0.38, 0.03 * k, 'bandpass', 2400, 3200, 3, null, 0.06);
  },
  windup(t, k = 1) { // hydraulics loading a punch: a hiss of pressure, a servo spinning up, then a clunk as the arm locks back
    Sound.noise(t, 0.17, 0.09 * k, 'bandpass', 650, 1900, 1.3, null, 0.02);
    Sound.fosc('sawtooth', 105, 200, t, 0.15, 0.05 * k, 'lowpass', 1300, 1.5, 0.02);
    Sound.osc('sine', 170, 78, t + 0.09, 0.08, 0.16 * k); Sound.noise(t + 0.09, 0.05, 0.08 * k, 'lowpass', 1400, 400, 0.8);
  },
};
