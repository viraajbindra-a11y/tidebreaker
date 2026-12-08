// ===================== 02b MUSIC: the TIDEBREAKER soundtrack, played live with Web Audio (no audio files, every melody original) =====================
// Adds two globals and nothing else:
//   mf(midi) -> Hz
//   Music.play(name, opts)  start a song, crossfading from the current one (opts.fade = seconds)      Music.stop(fadeSec = 0.6)
//   Music.cur  (song playing, or null)     Music.intensity  (0..3: the fight raises it, play() resets it)     Music.tick()  (every 25 ms)
//   Music.sting(name)  one-shot cinematic hits: impact riser title reveal success fail tick       Music.duck(level, seconds)
//   Music.scheduleUntil(t)  runs the scheduler up to audio time t without timers (dev/music/test.html uses it)
// Needs Sound.ac / Sound.music (02-audio.js), Save.data.music / Save.data.potato, and World.envName when it exists.
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const Music = (() => {
  const LOOK = 0.18;                                   // seconds of music scheduled ahead of the audio clock
  let A = null, B = null, cur = null, pendFade = 0.03; // the audio context, the shared bus, the current song's player, fade-in for the next song
  const players = [];                                  // songs being played: the current one plus any still fading out
  const SONGS = {}, SEQS = [];                         // every song, and every parsed melody (the test page checks their bar lengths)
  const lite = () => typeof Save !== 'undefined' && !!(Save.data && Save.data.potato);   // potato mode: fewer voices per note
  const musicOn = () => typeof Save === 'undefined' || !Save.data || Save.data.music !== false;
  const clampI = v => Math.max(0, Math.min(3, Math.round(+v || 0)));

  // ---------- node helpers: every source is given a stop time, so nothing keeps running ----------
  const G = v => { const g = A.createGain(); g.gain.value = v; return g; };
  function OSC(type, f, t, end, det) {
    const o = A.createOscillator(); o.type = type; o.frequency.value = f; o.frequency.setValueAtTime(f, t);
    if (det) o.detune.value = det;
    o.start(t); o.stop(end); return o;
  }
  function BQ(type, f, q) { const x = A.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q !== undefined) x.Q.value = q; return x; }
  function NZ(t, end) { const s = A.createBufferSource(); s.buffer = B.noise; s.loop = true; s.start(t, Math.random() * 1.8); s.stop(end); return s; }
  function PAN(v, dest) { let n; if (A.createStereoPanner) { n = A.createStereoPanner(); n.pan.value = v; } else n = G(1); n.connect(dest); return n; }
  function WS(curve) { const w = A.createWaveShaper(); w.curve = curve; return w; }
  // percussive envelope: a quick attack, then a fall to near silence after `dec` seconds
  function perc(g, t, pk, dec, a = 0.002) { const P = g.gain; P.setValueAtTime(0, t); P.linearRampToValueAtTime(pk, t + a); P.setTargetAtTime(0, t + a, dec / 6.5); return t + a + dec; }
  // held envelope: attack a, decay toward s*pk, release r after dur; returns when it is silent
  function adsr(g, t, a, d, s, r, dur, pk) {
    const P = g.gain, off = t + Math.max(dur, a + 0.01);
    P.setValueAtTime(0, t); P.linearRampToValueAtTime(pk, t + a);
    if (s < 1) P.setTargetAtTime(pk * s, t + a, Math.max(d, 0.01) / 3);
    P.setTargetAtTime(0, off, Math.max(r, 0.01) / 5); return off + r;
  }
  // a voice's output: a channel of its player (out, duck, L, R, dL, dR), plus reverb send r (1..3) and delay send d
  function route(p, g, ch, r, d) { g.connect(p[ch] || p.out); if (r) g.connect(p['r' + r]); if (d) g.connect(p.d1); }
  // sidechain: kicks briefly lower the "duck" channel (pads and basses), which then swells back
  function pump(p, t, depth, rel) { if (p.duck === p.out) return; const P = p.duck.gain; P.setTargetAtTime(depth, t, 0.004); P.setTargetAtTime(1, t + 0.035, rel / 3); }
  // mono voices (808, reese, wobble, guitar): a new note quickly silences the one before it
  function cut(q, t) {
    if (!q || q.end <= t) return;
    try { for (const g of q.gs) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.007); } for (const o of q.os) o.stop(Math.min(q.end, t + 0.05)); } catch (e) { }
  }

  // ---------- the shared bus, rebuilt whenever Sound.ac or Sound.music changes ----------
  function curve(k, n = 2048) { const c = new Float32Array(n), d = Math.tanh(k); for (let i = 0; i < n; i++) c[i] = Math.tanh(k * (i / (n - 1) * 2 - 1)) / d; return c; }
  function impulse(sec) { // stereo hall: decaying noise that darkens as it fades
    const sr = A.sampleRate, len = Math.max(1, Math.floor(sr * sec)), buf = A.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const x = i / len; lp += (0.9 - 0.75 * x) * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-5.5 * x) * (1 - x) * Math.min(1, i / (sr * 0.008)); }
    }
    return buf;
  }
  function bus() {
    const ac = Sound.ac;
    if (B && B.ac === ac && B.dest === Sound.music) return B;
    for (const p of players) killPlayer(p);
    players.length = 0; cur = null; A = ac;
    const b = B = { ac, dest: Sound.music };
    const len = Math.floor(ac.sampleRate * 2), nb = ac.createBuffer(1, len, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    b.noise = nb; b.sat = curve(2.2); b.hard = curve(5);
    // master: mix -> glue compressor -> makeup -> duck (Music.duck) -> Sound.music
    b.mix = G(1); const c = b.glue = ac.createDynamicsCompressor();
    c.threshold.value = -16; c.knee.value = 10; c.ratio.value = 3; c.attack.value = 0.006; c.release.value = 0.2;
    b.make = G(0.8); b.dk = G(1);
    b.mix.connect(c); c.connect(b.make); b.make.connect(b.dk); b.dk.connect(Sound.music);
    // reverb send (low-cut so the bass stays dry) into a generated hall
    b.rvIn = G(1); const rhp = BQ('highpass', 220, 0.7), cv = ac.createConvolver(); cv.buffer = impulse(lite() ? 1.4 : 2.4);
    const rvOut = G(0.8); b.rvIn.connect(rhp); rhp.connect(cv); cv.connect(rvOut); rvOut.connect(b.mix);
    // tempo-synced ping-pong delay whose repeats get darker
    b.dlIn = G(1); const dhp = BQ('highpass', 320, 0.7), d1 = ac.createDelay(2), d2 = ac.createDelay(2), x12 = G(0.5), x21 = G(0.55), dlp = BQ('lowpass', 3000, 0.6), ret = G(0.42), rs = G(0.25);
    d1.delayTime.value = d2.delayTime.value = 0.3;
    b.dlIn.connect(dhp); dhp.connect(d1); d1.connect(x12); x12.connect(d2); d2.connect(dlp); dlp.connect(x21); x21.connect(d1);
    d1.connect(PAN(-0.7, ret)); d2.connect(PAN(0.7, ret)); ret.connect(b.mix); ret.connect(rs); rs.connect(b.rvIn);
    b.setDelay = sec => { const t = ac.currentTime; for (const d of [d1, d2]) d.delayTime.setTargetAtTime(Math.min(1.9, sec), t, 0.03); };
    // stings get their own path that Music.duck() does not lower; `sp` lets them use the same instruments as songs
    b.st = G(1); b.st.connect(Sound.music);
    const sp = b.sp = { out: b.st, duck: b.st, v: {} };
    sp.L = sp.dL = PAN(-0.5, b.st); sp.R = sp.dR = PAN(0.5, b.st);
    for (const [k, v] of [['r1', 0.12], ['r2', 0.3], ['r3', 0.65]]) { sp[k] = G(v); sp[k].connect(b.rvIn); }
    sp.d1 = G(0.6); sp.d1.connect(b.dlIn); sp.hb = BQ('highpass', 7000, 0.7); sp.hb.connect(b.st);
    return b;
  }

  // ---------- players: one per song playing; each has its own gain bus so songs can crossfade ----------
  function newPlayer(name, t0, fade) {
    const song = SONGS[name], vol = song.vol || 1;
    const p = { name, song, s: 0, b: 0, st: 0, nextT: t0, I: clampI(M.intensity), v: {}, keep: [], fadeEnd: 0, kill: 0, done: false, err: 0, sd: 60 / song.bpm / 4 };
    p.out = G(vol); p.rvF = G(vol); p.dlF = G(vol);
    let dst = B.mix;
    if (song.lofi) { const lp = BQ('lowpass', song.lofi, 0.5); lp.connect(B.mix); dst = lp; } // lo-fi songs are low-passed as a whole
    p.out.connect(dst); p.rvF.connect(B.rvIn); p.dlF.connect(B.dlIn);
    for (const g of [p.out, p.rvF, p.dlF]) { const P = g.gain; P.setValueAtTime(0, t0 - 0.03); if (fade > 0.04) P.setTargetAtTime(vol, t0 - 0.03, fade / 4); else P.linearRampToValueAtTime(vol, t0); }
    p.duck = G(1); p.duck.connect(p.out);
    p.L = PAN(-0.5, p.out); p.R = PAN(0.5, p.out); p.dL = PAN(-0.6, p.duck); p.dR = PAN(0.6, p.duck);
    p.r1 = G(0.12); p.r2 = G(0.3); p.r3 = G(0.62); for (const g of [p.r1, p.r2, p.r3]) g.connect(p.rvF);
    p.d1 = G(1); p.d1.connect(p.dlF);
    p.hb = BQ('highpass', song.hatF || 7200, 0.7); p.hb.connect(PAN(0.22, p.out)); p.hb.connect(p.r1); // shared hi-hat filter
    B.setDelay((song.dly || 3) * p.sd);
    if (song.setup) try { song.setup(p, t0); } catch (e) { M.lastErr = e; }
    return p;
  }
  function fadeOut(p, sec) {
    if (p.fadeEnd) return;
    const t = A.currentTime + 0.01; sec = Math.max(0.03, sec);
    for (const g of [p.out, p.rvF, p.dlF]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 5); }
    p.fadeEnd = t + sec; p.kill = p.fadeEnd + 0.3; // notes already scheduled ring out under the fade
  }
  function killPlayer(p) {
    for (const n of p.keep) try { n.stop(); } catch (e) { }
    try { p.out.disconnect(); p.rvF.disconnect(); p.dlF.disconnect(); } catch (e) { }
  }
  // intensity went up at a bar line: a crash (and a hit at fury) marks the change
  function rise(p, t, I) { X.crash(p, t, 0.9); if (I >= 2) { X.taiko(p, t, 1); X.impact(p, t, 0.35); } }
  function schedule(p, tEnd) {
    const song = p.song, sd = p.sd, sw = song.swing ? (song.swing - 0.5) * 2 * sd : 0;
    while (p.nextT < tEnd) {
      if (p.fadeEnd && p.nextT >= p.fadeEnd) { p.done = true; return; }
      if (song.len && p.s >= song.len) { p.done = true; p.kill = p.nextT + (song.tail || 3); if (cur === p) { cur = null; M.cur = null; } return; }
      const s = p.s; p.st = s & 15; p.b = s >> 4;
      if (p.st === 0) { // intensity is read at each bar line so changes land on the beat
        const want = clampI(M.intensity);
        if (want > p.I && s > 0 && song.rise !== false) try { (song.rise || rise)(p, p.nextT, want); } catch (e) { M.lastErr = e; }
        p.I = want;
      }
      try { song.step(p, s, p.nextT + (s & 1 ? sw : 0)); } catch (e) { p.err++; M.lastErr = e; }
      p.s++; p.nextT += sd;
    }
  }
  function scheduleUntil(tEnd) {
    if (typeof Sound === 'undefined' || !Sound.ac || !Sound.music) return;
    bus();
    const now = A.currentTime;
    if (M.cur && (!cur || cur.name !== M.cur)) {
      if (SONGS[M.cur]) { cur = newPlayer(M.cur, now + 0.06, pendFade); players.push(cur); pendFade = 0.03; } else M.cur = null;
    }
    for (let i = players.length - 1; i >= 0; i--) {
      const p = players[i];
      if (p.kill && now >= p.kill) { killPlayer(p); players.splice(i, 1); if (p === cur) cur = null; continue; }
      if (p.done) continue;
      if (p.nextT < now + 0.01) p.nextT = now + 0.04; // fell behind (sleeping tab, music switched off): skip ahead, never burst
      schedule(p, tEnd);
    }
  }
  function duck(level = 0.5, sec = 1.5) {
    if (typeof Sound === 'undefined' || !Sound.ac || !Sound.music) return;
    bus(); const P = B.dk.gain, t = A.currentTime, l = Math.max(0, Math.min(1, +level || 0));
    P.cancelScheduledValues(t); P.setTargetAtTime(l, t, 0.05); P.setTargetAtTime(1, t + Math.max(0.05, +sec || 0), 0.25);
  }

  // ---------- compact notation ----------
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function nm(s) { const m = /^([A-G])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
  // melody: 'D5:6 E5:2 .:2 F5+A5:4! G5:2~ A5:2 | ...'  length in 16th steps (default: the previous one), '.' rest,
  // '+' stacks notes, '!' accent, '?' soft, '~' glides into the next note (which is then not re-struck), '|' marks a bar line
  function seq(str, tr = 0, name = '') {
    const at = {}, bars = []; let s = 0, L = 4, prev = null;
    for (const tok of str.trim().split(/\s+/)) {
      if (tok === '|') { bars.push(s); continue; }
      const m = /^([^:!?~]+)(?::([\d.]+))?([!?~]*)$/.exec(tok); if (!m) throw new Error('bad token ' + tok + ' in ' + name);
      if (m[2]) L = +m[2];
      if (m[1] === '.') { prev = null; s += L; continue; }
      const ns = m[1].split('+').map(x => nm(x) + tr), fl = m[3];
      if (prev && prev.gl && prev.glTo === undefined) { prev.glTo = ns[0]; prev.glAt = s - prev.s; prev.l += L; prev = null; }
      else { const e = { s, n: ns, l: L, v: fl.includes('!') ? 1.2 : fl.includes('?') ? 0.6 : 1, gl: fl.includes('~') }; (at[s] = at[s] || []).push(e); prev = e; }
      s += L;
    }
    const q = { len: s, at, bars, name }; SEQS.push(q); return q;
  }
  const melo = (p, sq, pos, f) => { const e = sq.at[pos % sq.len]; if (e) for (const x of e) f(x, x.l * p.sd); };
  // drum lane: one char per 16th: 'X' 1.25, 'x' 1, 'o' .7, '-' .4, '.' rest, a digit = a roll of that many hits inside the step
  function dr(str) { const v = [], r = []; for (const c of str.replace(/[\s|]/g, '')) { const k = 'Xxo-'.indexOf(c), n = c >= '2' && c <= '9' ? +c : 1; v.push(k >= 0 ? [1.25, 1, 0.7, 0.4][k] : n > 1 ? 0.8 : 0); r.push(n); } return { v, r }; }
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], 5: [0, 7, 12], dim: [0, 3, 6] };
  function ch(name) { const m = /^([A-G])(#|b)?(.*)$/.exec(name), q = m && QUAL[m[3]]; if (!q) throw new Error('bad chord ' + name); return { r: (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, q, name }; }
  const prog = s => s.trim().split(/\s+/).map(ch);
  const rootIn = (c, lo) => lo + ((c.r - lo) % 12 + 12) % 12;                                     // the chord's root at or above `lo`
  // close voicing around `ctr` (5-note chords drop their fifth, to save voices)
  const near = (c, ctr) => (c.q.length > 4 ? c.q.filter(i => i !== 7) : c.q).map(i => { const lo = ctr - 6; return lo + ((c.r + i - lo) % 12 + 12) % 12; }).sort((a, b) => a - b);

  // ---------- instruments: X.name(p, t, ...) plays one note on player p (or the sting path) at audio time t ----------
  const X = {
    kick(p, t, v = 1, o = {}) { // sine with a fast pitch drop, plus a beater click small speakers can hear
      const f0 = o.f0 || 165, f1 = o.f1 || 48, dec = o.dec || 0.36, s = OSC('sine', f0, t, t + dec + 0.05), g = G(0);
      s.frequency.exponentialRampToValueAtTime(f1, t + (o.pd || 0.07)); s.frequency.exponentialRampToValueAtTime(f1 * 0.82, t + dec);
      const P = g.gain; P.setValueAtTime(0, t); P.linearRampToValueAtTime(0.42 * v, t + 0.002); P.setTargetAtTime(0, t + 0.045, dec / 5.5);
      s.connect(g); g.connect(p.out);
      const c = OSC('triangle', 2600, t, t + 0.03), cg = G(0); c.frequency.exponentialRampToValueAtTime(320, t + 0.012);
      cg.gain.setValueAtTime(Math.max(0.001, (o.click || 0.13) * v), t); cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.016); c.connect(cg); cg.connect(p.out);
      if (o.pump !== 0) pump(p, t, o.pump || 0.42, o.rel || 0.16);
    },
    b808(p, t, m, dur, v = 1, o = {}) { // long sine bass with a punch, optional glide, saturated so laptops can hear it
      cut(p.m808, t);
      const f = mf(m), end = t + dur + 0.1, s = OSC('sine', f * (o.punch || 2.2), t, end), pre = G(o.drive || 0.55), sh = WS(B.sat), lp = BQ('lowpass', o.lp || 1600, 0.7), g = G(0);
      s.frequency.exponentialRampToValueAtTime(f, t + 0.035);
      if (o.gl !== undefined) { const ga = t + Math.max(0.04, o.ga || 0); s.frequency.setValueAtTime(f, ga); s.frequency.exponentialRampToValueAtTime(mf(o.gl), ga + (o.gt || 0.07)); }
      const P = g.gain, pk = 0.28 * v; P.setValueAtTime(0, t); P.linearRampToValueAtTime(pk, t + 0.004); P.setTargetAtTime(pk * (o.sus ?? 0.55), t + 0.05, Math.max(0.05, dur * 0.6)); P.setTargetAtTime(0, t + dur, 0.025);
      s.connect(pre); pre.connect(sh); sh.connect(lp); lp.connect(g); g.connect(p[o.ch] || p.out);
      p.m808 = { gs: [g], os: [s], end };
    },
    snare(p, t, v = 1, o = {}) { // noise + tone; o.gate = gated-reverb plateau (80s), o.dec = length
      const dec = o.dec || 0.17, gate = o.gate || 0, end = t + (gate ? gate + 0.1 : dec + 0.05), n = NZ(t, end), hp = BQ('highpass', o.hp || 1100, 0.6), g = G(0);
      if (gate) { const P = g.gain; P.setValueAtTime(0, t); P.linearRampToValueAtTime(0.28 * v, t + 0.001); P.setTargetAtTime(0.11 * v, t + 0.002, 0.018); P.setTargetAtTime(0, t + gate, 0.007); }
      else perc(g, t, 0.24 * v, dec, 0.001);
      n.connect(hp); hp.connect(g); route(p, g, o.ch, o.r ?? 2);
      const s = OSC('triangle', o.tone || 205, t, t + 0.14), sg = G(0); s.frequency.exponentialRampToValueAtTime((o.tone || 205) * 0.72, t + 0.08);
      perc(sg, t, 0.26 * v, 0.1, 0.001); s.connect(sg); sg.connect(p[o.ch] || p.out);
      if (gate && !lite()) for (const side of ['L', 'R']) { // the "room": two decorrelated noise tails, cut off hard
        const z = NZ(t, end), bp = BQ('bandpass', 1900, 0.5), zg = G(0), P = zg.gain;
        P.setValueAtTime(0, t); P.linearRampToValueAtTime(0.1 * v, t + 0.012); P.setTargetAtTime(0, t + gate, 0.007); z.connect(bp); bp.connect(zg); zg.connect(p[side]);
      }
    },
    clap(p, t, v = 1, o = {}) { // three quick bursts and a tail through one band-pass
      const n = NZ(t, t + 0.35), bp = BQ('bandpass', o.f || 1250, 0.9), g = G(0), P = g.gain, k = 0.7 * v;
      P.setValueAtTime(0, t);
      for (let i = 0; i < 3; i++) { const ti = t + i * 0.0105; P.setValueAtTime(k, ti); P.setTargetAtTime(0, ti + 0.0005, 0.0035); }
      P.setValueAtTime(k * 1.1, t + 0.032); P.setTargetAtTime(0, t + 0.033, (o.dec || 0.16) / 5);
      n.connect(bp); bp.connect(g); route(p, g, o.ch, o.r ?? 2);
    },
    hat(p, t, v = 1, open = 0) { // noise through the player's shared hi-hat filter
      const dec = open ? 0.3 : 0.045, n = NZ(t, t + dec + 0.03), g = G(0);
      perc(g, t, (open ? 0.09 : 0.12) * v, dec, 0.001); n.connect(g); g.connect(p.hb);
    },
    roll(p, t, n, span, v = 0.8) { for (let i = 0; i < n; i++) X.hat(p, t + i * span / n, v * (0.6 + 0.4 * i / n)); },
    crash(p, t, v = 1, dec = 2.4) {
      const n = NZ(t, t + dec + 0.05), hp = BQ('highpass', 3800, 0.5), g = G(0);
      perc(g, t, 0.12 * v, dec, 0.003); n.connect(hp); hp.connect(g); route(p, g, 'out', 2);
    },
    taiko(p, t, v = 1, k = 1, ch) { // big drum: falling sine body + skin slap, lots of hall
      const f = 100 * k, o = OSC('sine', f * 1.25, t, t + 1.1), g = G(0); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.35);
      perc(g, t, 0.38 * v, 1, 0.003); o.connect(g); route(p, g, ch, 3);
      const n = NZ(t, t + 0.2), lp = BQ('lowpass', 900, 0.8), ng = G(0); perc(ng, t, 0.25 * v, 0.14, 0.001); n.connect(lp); lp.connect(ng); route(p, ng, ch, 2);
    },
    tom(p, t, m, v = 1, ch) {
      const f = mf(m), o = OSC('sine', f * 1.3, t, t + 0.55), g = G(0); o.frequency.exponentialRampToValueAtTime(f * 0.75, t + 0.3);
      perc(g, t, 0.33 * v, 0.5); o.connect(g); route(p, g, ch, 2);
      const n = NZ(t, t + 0.07), lp = BQ('lowpass', 2500, 0.7), ng = G(0); perc(ng, t, 0.1 * v, 0.05, 0.001); n.connect(lp); lp.connect(ng); ng.connect(p[ch] || p.out);
    },
    timp(p, t, m, v = 1, roll = 0) { // timpani: tuned body + overtone + mallet (roll = short hits for a roll)
      const f = mf(m), dec = roll ? 0.45 : 1.4, o = OSC('sine', f * 1.02, t, t + dec + 0.1), g = G(0);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.12); perc(g, t, 0.3 * v, dec, 0.004); o.connect(g); route(p, g, 'out', 3);
      if (!roll) { const o2 = OSC('triangle', f * 1.5, t, t + 0.5), g2 = G(0); perc(g2, t, 0.06 * v, 0.4, 0.004); o2.connect(g2); g2.connect(p.out); }
      const n = NZ(t, t + 0.08), lp = BQ('lowpass', 1500, 0.7), ng = G(0); perc(ng, t, 0.12 * v, 0.05, 0.001); n.connect(lp); lp.connect(ng); ng.connect(p.out);
    },
    cowbell(p, t, m, v = 1, o = {}) { // TR-808 style: two squares at 540/800 Hz ratio, pitched like a sampler would
      const r = Math.pow(2, (m - 72.6) / 12), dec = o.dec || 0.3, end = t + dec + 0.08;
      const a = OSC('square', 540 * r, t, end), b = OSC('square', 800 * r, t, end), bp = BQ('bandpass', Math.min(1700 * r, 9000), 0.9), g = G(0), P = g.gain;
      P.setValueAtTime(0, t); P.linearRampToValueAtTime(0.18 * v, t + 0.0015); P.setTargetAtTime(0.063 * v, t + 0.0015, 0.012); P.setTargetAtTime(0, t + 0.04, dec / 5);
      a.connect(bp); b.connect(bp); bp.connect(g); route(p, g, o.ch, 2, o.d);
    },
    lead(p, t, m, dur, v = 1, o = {}) { // supersaw lead: detuned saws, delayed vibrato, optional glide (o.from)
      const f = mf(m), n = lite() ? Math.min(2, o.n || 3) : (o.n || 3), rel = o.rel || 0.14, end = t + dur + rel + 0.05;
      const lp = BQ('lowpass', o.cut || 5000, o.q || 0.8), g = G(0), dets = n >= 3 ? [-15, 0, 15] : n === 2 ? [-9, 9] : [0];
      let vg = null;
      if (dur > 0.25 && o.vib !== 0) { const l = OSC('sine', o.vr || 5.4, t, end); vg = G(0); l.connect(vg); vg.gain.setValueAtTime(0, t + 0.16); vg.gain.linearRampToValueAtTime(o.vib || 16, t + 0.5); }
      for (const d of dets) {
        const s = OSC(o.wave || 'sawtooth', o.from ? mf(o.from) : f, t, end, d);
        if (o.from) s.frequency.exponentialRampToValueAtTime(f, t + (o.gt || 0.06));
        if (vg) vg.connect(s.detune); s.connect(lp);
      }
      lp.connect(g); adsr(g, t, o.att || 0.01, 0.3, o.sus ?? 0.8, rel, dur, (o.lvl || 0.11) * v * (n < 3 ? 1.25 : 1));
      route(p, g, o.ch, o.r ?? 2, o.d ?? 1);
    },
    pluck(p, t, m, v = 1, o = {}) { // filtered saw/square with a snappy filter envelope (arps, pizzicato, zaps with o.blip)
      const f = mf(m), dec = o.dec || 0.28, end = t + dec + 0.06, lp = BQ('lowpass', o.f0 || 4200, o.q || 4), g = G(0);
      lp.frequency.setValueAtTime(o.f0 || 4200, t); lp.frequency.setTargetAtTime(o.f1 || 500, t, (o.fd || 0.12) / 3);
      const s = OSC(o.wave || 'sawtooth', o.blip ? f * 2 : f, t, end); if (o.blip) s.frequency.exponentialRampToValueAtTime(f, t + 0.025);
      s.connect(lp); lp.connect(g); perc(g, t, (o.lvl || 0.12) * v, dec, 0.002); route(p, g, o.ch, o.r ?? 1, o.d ?? 1);
    },
    brass(p, t, ms, dur, v = 1, o = {}) { // saw stacks with a brassy filter "blat" and a pitch scoop; o.low = darker, o.att = swell
      const per = lite() || ms.length >= 3 ? 1 : 2, att = o.att || 0.018, rel = o.rel || 0.16, end = t + Math.max(dur, att) + rel + 0.06, lp = BQ('lowpass', 300, o.q || 1.2), g = G(0), F = lp.frequency;
      F.setValueAtTime(o.low ? 200 : 350, t); F.linearRampToValueAtTime(o.cut || 2600, t + att + 0.03); F.setTargetAtTime(o.base || 1100, t + att + 0.05, 0.2);
      for (const m of ms) for (let k = 0; k < per; k++) {
        const d = per === 1 ? 0 : k ? 8 : -8, s = OSC('sawtooth', mf(m), t, end);
        s.detune.setValueAtTime(d - 30, t); s.detune.linearRampToValueAtTime(d, t + 0.06); s.connect(lp);
      }
      lp.connect(g); adsr(g, t, att, 0.25, o.sus ?? 0.7, rel, dur, (o.lvl || 0.17) * v / Math.sqrt(ms.length * per) * (per === 1 ? 1.3 : 1));
      route(p, g, o.ch, o.r ?? 2, o.d || 0);
    },
    strings(p, t, ms, dur, v = 1, o = {}) { // wide saw ensemble (two detuned sides), shared vibrato; o.duck = pumped; o.trem = tremolo rate
      const sides = lite() ? [[o.duck ? 'duck' : 'out', 0]] : [[o.duck ? 'dL' : 'L', -9], [o.duck ? 'dR' : 'R', 9]];
      const att = o.att ?? 0.4, rel = o.rel ?? 0.6, end = t + Math.max(dur, att) + rel + 0.1, l = OSC('sine', o.vr || 4.8, t, end), vg = G(o.vib ?? 9); l.connect(vg);
      let tg = null;
      if (o.trem) { const tl = OSC('sine', o.trem, t, end), td = G(0.45); tg = G(1); tl.connect(td); td.connect(tg.gain); }
      for (const [chn, sd] of sides) {
        const lp = BQ('lowpass', o.cut || 2200, 0.5), g = G(0);
        for (const m of ms) { const s = OSC(o.wave || 'sawtooth', mf(m), t, end, sd + Math.random() * 6 - 3); vg.connect(s.detune); s.connect(lp); }
        lp.connect(g); adsr(g, t, att, 0.5, 0.85, rel, dur, (o.lvl || 0.075) * v / Math.sqrt(ms.length) * (sides.length === 1 ? 1.4 : 1));
        if (tg) { g.connect(tg); } else route(p, g, chn, o.r ?? 3);
      }
      if (tg) route(p, tg, o.duck ? 'duck' : 'out', o.r ?? 3);
    },
    choir(p, t, ms, dur, v = 1, o = {}) { // "aah" / "ooh": saws through vowel formant band-passes, two sides
      const L = lite(), sides = L ? [['out', 0]] : [['L', -7], ['R', 7]], att = o.att ?? 0.5, rel = o.rel ?? 0.8, end = t + Math.max(dur, att) + rel + 0.1;
      const fm = o.vow === 'o' ? [[400, 1, 6], [800, 0.45, 8], [2400, 0.12, 10]] : [[760, 1, 7], [1150, 0.6, 9], [2750, 0.25, 11]];
      const l = OSC('sine', 5.1, t, end), vg = G(o.vib ?? 11); l.connect(vg);
      for (const [chn, sd] of sides) {
        const sum = G(1), g = G(0);
        for (const m of ms) { const s = OSC('sawtooth', mf(m), t, end, sd + Math.random() * 6 - 3); vg.connect(s.detune); s.connect(sum); }
        for (const [ff, w, q] of (L ? fm.slice(0, 2) : fm)) { const bp = BQ('bandpass', ff, q); sum.connect(bp); if (w === 1) bp.connect(g); else { const wg = G(w); bp.connect(wg); wg.connect(g); } }
        adsr(g, t, att, 0.6, 0.9, rel, dur, (o.lvl || 0.38) * v * (o.vow === 'o' ? 0.7 : 1) / Math.sqrt(ms.length) * (L ? 1.4 : 1)); route(p, g, chn, o.r ?? 3);
      }
    },
    ep(p, t, ms, dur, v = 1, o = {}) { // electric piano: 2-operator FM with a bright bark that mellows, plus tape wobble
      const end = t + dur + 0.5, w = OSC('sine', 0.55, t, end), wg = G(o.wow ?? 7); w.connect(wg);
      ms.forEach((m, i) => {
        const f = mf(m), c = OSC('sine', f, t, end), md = OSC('sine', f, t, end), mg = G(0), g = G(0), pk = (o.lvl || 0.18) * v / Math.sqrt(ms.length);
        mg.gain.setValueAtTime(f * (o.bright || 1.6), t); mg.gain.setTargetAtTime(f * 0.25, t, 0.25); md.connect(mg); mg.connect(c.frequency); wg.connect(c.detune);
        const P = g.gain; P.setValueAtTime(0, t); P.linearRampToValueAtTime(pk, t + 0.004); P.setTargetAtTime(pk * 0.3, t + 0.004, 0.6); P.setTargetAtTime(0, t + dur, 0.09);
        c.connect(g); route(p, g, i % 2 ? 'L' : 'R', 2);
      });
    },
    piano(p, t, m, dur, v = 1, o = {}) { // triangle + saw through a closing filter; low notes ring longer
      const f = mf(m), dk = Math.max(0.8, 3.2 - (m - 40) * 0.045), end = t + Math.min(dur + 0.35, dk * 1.6 + 0.1);
      const a = OSC('triangle', f, t, end, 3), b = OSC('sawtooth', f, t, end, -4), bg = G(0.35), lp = BQ('lowpass', Math.min(f * 9, 9000), 0.4), g = G(0);
      lp.frequency.setValueAtTime(Math.min(f * 9, 9000), t); lp.frequency.setTargetAtTime(Math.max(f * 2.2, 300), t, 0.35);
      a.connect(lp); b.connect(bg); bg.connect(lp); lp.connect(g);
      const P = g.gain, pk = (o.lvl || 0.2) * v * (1 + Math.max(0, m - 62) * 0.03); P.setValueAtTime(0, t); P.linearRampToValueAtTime(pk, t + 0.003); P.setTargetAtTime(0, t + 0.003, dk / 4.5); P.setTargetAtTime(0, t + dur, 0.08);
      route(p, g, m < 55 ? 'L' : m > 71 ? 'R' : 'out', o.r ?? 3);
    },
    bass(p, t, m, dur, v = 1, o = {}) { // plucky saw bass (synthwave octaves, driving 8ths)
      const s = OSC(o.wave || 'sawtooth', mf(m), t, t + dur + 0.08), lp = BQ('lowpass', o.f0 || 1400, o.q || 3), g = G(0);
      lp.frequency.setValueAtTime(o.f0 || 1400, t); lp.frequency.setTargetAtTime(o.f1 || 260, t, 0.05);
      s.connect(lp); lp.connect(g); adsr(g, t, 0.004, 0.12, 0.6, 0.04, dur, (o.lvl || 0.26) * v); g.connect(p[o.ch || 'duck']);
    },
    sub(p, t, m, dur, v = 1, o = {}) { const s = OSC('sine', mf(m), t, t + dur + 0.12), g = G(0); adsr(g, t, o.att || 0.01, 0.2, 0.85, 0.06, dur, (o.lvl || 0.22) * v); s.connect(g); g.connect(p[o.ch || 'duck']); },
    reese(p, t, m, dur, v = 1, o = {}) { // drum & bass reese: two saws drifting apart, moving filter, grit, clean sub
      cut(p.mReese, t);
      const f = mf(m), end = t + dur + 0.08, a = OSC('sawtooth', f, t, end, -14), b = OSC('sawtooth', f, t, end), lp = BQ('lowpass', o.cut || 380, 2.5), sh = WS(B.sat), g = G(0);
      b.detune.setValueAtTime(10, t); b.detune.linearRampToValueAtTime(26, t + dur);
      lp.frequency.setValueAtTime(o.cut || 380, t); lp.frequency.linearRampToValueAtTime(o.cut2 || 950, t + dur * 0.7);
      a.connect(lp); b.connect(lp); lp.connect(sh); sh.connect(g); adsr(g, t, 0.012, 0.2, 0.9, 0.05, dur, 0.1 * v); g.connect(p.duck);
      const sb = OSC('sine', f / 2, t, end), sg = G(0); adsr(sg, t, 0.01, 0.2, 0.9, 0.05, dur, 0.2 * v); sb.connect(sg); sg.connect(p.duck);
      p.mReese = { gs: [g, sg], os: [a, b, sb], end };
    },
    wob(p, t, m, dur, cyc, v = 1, o = {}) { // dubstep wobble: resonant low-pass swept by a tempo-locked curve, distorted, plus sub
      cut(p.mWob, t);
      const f = mf(m), end = t + dur + 0.06, a = OSC('sawtooth', f, t, end), lp = BQ('lowpass', o.lo || 110, o.q || 9), sh = WS(B.hard), cab = BQ('lowpass', 3400, 0.7), g = G(0);
      const N = Math.max(8, Math.min(512, Math.ceil(dur / cyc * 24))), cv = new Float32Array(N), lo = o.lo || 110, hi = o.hi || 2600;
      for (let i = 0; i < N; i++) cv[i] = lo * Math.pow(hi / lo, (1 - Math.cos(i / (N - 1) * dur / cyc * 2 * Math.PI)) / 2);
      lp.frequency.setValueCurveAtTime(cv, t, dur);
      a.connect(lp); const os = [a];
      if (!lite()) { const b = OSC('square', f, t, end, 9), bg = G(0.6); b.connect(bg); bg.connect(lp); os.push(b); }
      lp.connect(sh); sh.connect(cab); cab.connect(g); adsr(g, t, 0.006, 0.1, 1, 0.03, dur, 0.09 * v); g.connect(p.duck);
      const sb = OSC('sine', m >= 40 ? f / 2 : f, t, end), sg = G(0); adsr(sg, t, 0.006, 0.1, 1, 0.03, dur, 0.17 * v); sb.connect(sg); sg.connect(p.duck); os.push(sb);
      p.mWob = { gs: [g, sg], os, end };
    },
    amp(p, chn) { // one distorted amp + cab per player side, shared by every chord (like strings into one amp)
      const k = 'amp' + chn; if (p[k]) return p[k];
      const inp = G(1), pre = G(7), sh = WS(B.hard), hp = BQ('highpass', 95, 0.7), pk = BQ('peaking', 1700, 1), lp = BQ('lowpass', 3600, 0.9), post = G(0.1);
      pk.gain.value = 4; sh.oversample = lite() ? 'none' : '2x';
      inp.connect(pre); pre.connect(sh); sh.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(post); post.connect(p[chn] || p.out); post.connect(p.r1);
      return (p[k] = inp);
    },
    gtr(p, t, m, dur, v = 1, o = {}) { // power chord (root, fifth, octave); o.mute = palm-muted chug
      cut(p.mGtr, t);
      const sides = lite() ? ['out'] : ['L', 'R'], rel = o.mute ? 0.02 : 0.08, end = t + dur + rel + 0.04, gs = [], os = [];
      for (const chn of sides) {
        const g = G(0), P = g.gain, into = o.mute ? BQ('lowpass', 700, 0.8) : g;
        if (o.mute) into.connect(g);
        for (const iv of (o.iv || [0, 7, 12])) { const s = OSC('sawtooth', mf(m + iv), t, end, chn === 'R' ? 7 : chn === 'L' ? -5 : 0); s.connect(into); os.push(s); }
        P.setValueAtTime(0, t); P.linearRampToValueAtTime(0.5 * v, t + 0.002); P.setTargetAtTime(0, t + dur, rel / 4);
        g.connect(X.amp(p, chn)); gs.push(g);
      }
      p.mGtr = { gs, os, end };
    },
    bell(p, t, m, v = 1, o = {}) { // FM bell: inharmonic modulator whose brightness dies away
      const f = mf(m), dec = o.dec || 1.6, end = t + dec + 0.05, c = OSC('sine', f, t, end), md = OSC('sine', f * 3.5, t, end), mg = G(0), g = G(0);
      mg.gain.setValueAtTime(f * 2.2, t); mg.gain.setTargetAtTime(0, t, dec / 5); md.connect(mg); mg.connect(c.frequency);
      c.connect(g); perc(g, t, (o.lvl || 0.16) * v, dec, 0.002); route(p, g, o.ch, 2, o.d ?? 1);
    },
    riser(p, t, dur, v = 1, o = {}) { // noise sweep + rising saw
      const n = NZ(t, t + dur + 0.15), bp = BQ('bandpass', 300, 1.8), g = G(0);
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(o.top || 7000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((o.lvl || 0.17) * v, t + dur); g.gain.setTargetAtTime(0, t + dur, 0.03);
      n.connect(bp); bp.connect(g); route(p, g, 'out', 3);
      if (o.tone !== 0) {
        const s = OSC('sawtooth', o.f0 || 120, t, t + dur + 0.15), lp = BQ('lowpass', 2500, 1), tg = G(0); s.frequency.exponentialRampToValueAtTime(o.f1 || 960, t + dur);
        tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(0.06 * v, t + dur); tg.gain.setTargetAtTime(0, t + dur, 0.03); s.connect(lp); lp.connect(tg); route(p, tg, 'out', 2);
      }
    },
    impact(p, t, v = 1) { // sub boom + falling noise burst with a long hall
      const s = OSC('sine', 90, t, t + 2.2), g = G(0); s.frequency.exponentialRampToValueAtTime(27, t + 1.6); perc(g, t, 0.4 * v, 2, 0.004); s.connect(g); g.connect(p.out);
      const n = NZ(t, t + 1.3), lp = BQ('lowpass', 2400, 0.8), ng = G(0); lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(80, t + 1.1);
      perc(ng, t, 0.24 * v, 1.2, 0.002); n.connect(lp); lp.connect(ng); route(p, ng, 'out', 3);
    },
    drone(p, t, m, dur, v = 1, o = {}) { // dark breathing drone
      const f = mf(m), end = t + dur + 1.6, a = OSC('sawtooth', f, t, end, -6), b = OSC('sawtooth', f, t, end, 7), lp = BQ('lowpass', 140, 4), g = G(0), F = lp.frequency;
      F.setValueAtTime(140, t); F.linearRampToValueAtTime(o.peak || 560, t + dur * 0.5); F.linearRampToValueAtTime(160, t + dur);
      a.connect(lp); b.connect(lp); lp.connect(g); adsr(g, t, o.att || 1.6, 1, 1, 1.4, dur, (o.lvl || 0.1) * v); route(p, g, 'out', 3);
    },
    tick(p, t, v = 1, hi = 1) { // clock tick / woodblock
      const n = NZ(t, t + 0.05), bp = BQ('bandpass', hi ? 3400 : 2300, 9), g = G(0);
      perc(g, t, 0.9 * v, 0.03, 0.0008); n.connect(bp); bp.connect(g); route(p, g, hi ? 'R' : 'L', 1);
    },
    crackle(p, t, v = 1) { const n = NZ(t, t + 0.012), hp = BQ('highpass', 2500, 0.7), g = G(0); perc(g, t, 0.05 * v, 0.004, 0.0003); n.connect(hp); hp.connect(g); g.connect(Math.random() < 0.5 ? p.L : p.R); },
  };

  // ---------- the TIDEBREAKER main theme (8 bars, D minor) and its major-key twin ----------
  const T_MIN = 'D5:6 E5:2 F5:2 A5:6 | G5:3 F5:3 D5:10 | C5:6 D5:2 F5:2 C6:6 | Bb5:3 A5:3 G5:10 | D5:6 E5:2 F5:2 A5:6 | D6:6 C6:2 Bb5:4 A5:4 | G5:3 A5:3 Bb5:6 A5:2 G5:2 | A5:8 G5:2 F5:2 E5:2 C#5:2';
  const THEME = seq(T_MIN, 0, 'theme'), THEME_M = seq(T_MIN.replace(/F(\d)/g, 'F#$1').replace(/C(\d)/g, 'C#$1').replace(/Bb/g, 'B'), 0, 'theme major');
  const P_TH = prog('Dm Bb F C Dm Bb Gm A'), P_THM = prog('D G F#m G D Bm Em A');

  // ---------- title: epic hybrid-orchestral anthem, 90 BPM half-time, D minor ----------
  const P_TI = prog('Dm Dm Bb C');
  SONGS.title = {
    bpm: 90, vol: 1, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, fb = p.b < 20 ? p.b : 4 + (p.b - 4) % 16, alt = p.b >= 20 && ((p.b - 4) >> 4) % 2 === 1;
      if (fb < 4) return titleIntro(p, fb, st, t, sd);
      const big = fb >= 12 || I >= 2, tb = (fb - 4) % 8, c = P_TH[tb], r = rootIn(c, 33);
      if (fb === 4 && st === 0) X.impact(p, t, p.b === 4 ? 0.7 : 0.35);
      if (st === 0 && (tb === 0 || (big && tb === 4))) X.crash(p, t, tb ? 0.6 : 1);
      // half-time drums
      if (st === 0 || st === 10 || (big && st === 7)) X.kick(p, t, st ? 0.8 : 1, { dec: 0.45 });
      if (st === 8) { X.snare(p, t, 1, { dec: 0.3, r: 3, tone: 180 }); X.taiko(p, t, 0.8); }
      if (big || I >= 1) { if (st % 2 === 0) X.hat(p, t, st % 4 ? 0.45 : 0.75); else if (I >= 1) X.hat(p, t, 0.3); }
      if (big && (st === 4 || st === 12 || st === 14)) X.taiko(p, t, 0.6, st === 14 ? 1.3 : 1.1, st === 4 ? 'L' : 'R');
      if (tb === 7 && st >= 12) X.tom(p, t, 50 - (st - 12) * 3, 0.8 + (st - 12) * 0.1, st & 1 ? 'L' : 'R');
      // bass, strings, choir, brass
      if (st === 0) X.sub(p, t, r, sd * 9, 1); else if (st === 10) X.sub(p, t, r, sd * 6, 0.8);
      if (big && st % 2 === 0) X.bass(p, t, r + 12, sd * 1.6, st % 4 ? 0.5 : 0.8, { f0: 900, f1: 250, lvl: 0.12 });
      if (st === 0) X.strings(p, t, near(c, big ? 64 : 60), sd * 16, big ? 1.1 : 0.9, { cut: big ? 3200 : 2200, att: 0.25, duck: 1 });
      if (st === 0 && (big || I >= 1)) X.choir(p, t, near(c, 57), sd * 16, 1, { att: 0.35 });
      if (st === 0 || st === 10 || (big && (st === 6 || st === 14))) X.brass(p, t, near(c, 55), sd * (st === 0 ? 3 : 2), st === 0 ? 1 : 0.75);
      if (big && st % 2 === 0 && !lite()) { const v = near(c, 67); X.pluck(p, t, v[(st >> 1) % v.length], 0.6, { dec: 0.16, f0: 3000, f1: 600, q: 2, ch: st % 4 ? 'L' : 'R', d: 0 }); }
      // the theme on a big lead (doubled by brass in the big half, an octave up at fury)
      melo(p, THEME, tb * 16 + st, (e, d) => {
        const m = e.n[0] - (alt && !big ? 12 : 0);
        X.lead(p, t, m, d, 1);
        if (big) X.brass(p, t, [m - 12], d, 0.8, { att: 0.04, sus: 0.9, cut: 2800 });
        if (I >= 2 && !lite()) X.lead(p, t, m + 12, d, 0.45, { n: 2 });
      });
      if (fb === 19 && st === 8) X.riser(p, t, sd * 8, 0.8);
    },
  };
  function titleIntro(p, fb, st, t, sd) {
    const c = P_TI[fb];
    if (st === 0) { X.strings(p, t, near(c, 57), sd * 16, 0.8, { att: 1.2, cut: 1500 }); X.sub(p, t, rootIn(c, 33), sd * 15, 0.7, { att: 0.3 }); }
    if (st === 0 && fb >= 1) X.choir(p, t, near(c, 57), sd * 16, 0.8, { att: 0.9, vow: 'o' });
    if (st === 0 && fb >= 2) X.brass(p, t, near(c, 50), sd * 16, 0.9, { att: 1.2, low: 1, cut: 1400, base: 900, sus: 0.9 });
    const tk = [[0], [0, 8], [0, 6, 8, 12, 14], [0, 2, 4, 6, 8, 10, 12, 13, 14, 15]][fb];
    if (tk.includes(st)) X.taiko(p, t, 0.5 + 0.12 * fb + (fb === 3 ? st * 0.02 : 0), 1, st % 4 === 2 ? 'L' : st % 4 ? 'R' : undefined);
    if (fb < 2) melo(p, THEME, st, (e) => X.bell(p, t, e.n[0], 0.9)); // the first notes of the theme, on bells
    if (fb === 3 && st === 0) X.riser(p, t, sd * 16, 1);
  }

  // ---------- fight plumbing: 2 intro bars, then a 16-bar cycle (A = groove, B = hook) ----------
  const fpos = p => p.b < 2 ? { intro: true, fb: 0, ib: p.b, cb: p.b } : { intro: false, fb: (p.b - 2) % 16, ib: -1, cb: (p.b - 2) % 4 };
  function trans(p, t, q, st, sd) { // crashes on section starts, a snare fill before them, a riser into the hook when hot
    if (q.intro) {
      if (q.ib === 0 && (st === 0 || st === 8)) X.taiko(p, t, st ? 0.5 : 0.7, 1);
      if (q.ib === 1 && [0, 6, 8, 12, 14].includes(st)) X.taiko(p, t, 0.45 + st * 0.025, 1, st % 4 ? 'L' : st ? 'R' : undefined);
      if (q.ib === 1 && st === 0) X.riser(p, t, sd * 16, 0.9);
      return;
    }
    const fb = q.fb;
    if (st === 0 && (fb === 0 || fb === 8)) X.crash(p, t, fb ? 0.75 : 1);
    if (st === 0 && fb === 0) X.impact(p, t, 0.45);
    if ((fb === 7 || fb === 15) && st >= 12) { X.snare(p, t, 0.3 + (st - 12) * 0.15, { dec: 0.1, r: 1 }); if (st >= 14) X.snare(p, t + sd / 2, 0.45 + (st - 14) * 0.15, { dec: 0.1, r: 1 }); }
    if (fb === 7 && st === 0 && p.I >= 1) X.riser(p, t, sd * 16, 0.6);
  }

  // ---------- fight_harbor (crab, night harbor): hybrid trap / orchestral, 140 BPM half-time, C minor ----------
  const HB = {
    prog: prog('Cm Ab Fm G'),
    hook: seq('C6:3 Bb5:3 G5:2 Eb5:2 F5:2 G5:4 | Ab5:3 G5:3 Eb5:2 C5:8 | F5:3 G5:3 Ab5:2 C6:4 Bb5:2 Ab5:2 | G5:6 F5:2 D5:4 B4:4', 0, 'harbor hook'),
    b808: seq('C2:10 C2:4~ Eb2:2 | Ab1:10 Ab1:6 | F1:7 F1:3 F1:4~ Ab1:2 | G1:6 G1:4 G1:4~ G2:2', 0, 'harbor 808'),
    hats: [dr('x.x.x.x.x.x.x.x.'), dr('x.x.x.x.x.x.x3x.'), dr('x.x.x.x.x.x.x.x.'), dr('x.x.x.x.x.4.x3x2')],
    hats16: [dr('xoxoxoxoxoxoxoxo'), dr('xoxoxoxoxoxox3x3'), dr('xoxoxoxoxoxoxoxo'), dr('xoxox3xox4xo3o4o')],
  };
  SONGS.fight_harbor = {
    bpm: 140, vol: 0.85, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = HB.prog[cb], secB = !q.intro && q.fb >= 8, hot = secB || I >= 1;
      if (!q.intro || q.ib === 1) melo(p, HB.b808, cb * 16 + st, (e, d) => { X.b808(p, t, e.n[0], d, 1, { gl: e.glTo, ga: (e.glAt || 0) * sd, drive: 0.6 }); X.kick(p, t, 1); });
      if (!q.intro && st === 8) { X.clap(p, t, 1); if (I >= 1) X.snare(p, t, 0.6, { dec: 0.12 }); }
      if (I >= 1 && cb === 3 && st === 15) X.clap(p, t, 0.6);
      const hp = hot && !q.intro ? HB.hats16[cb] : HB.hats[cb], hv = hp.v[st];
      if (hv) { if (hp.r[st] > 1) X.roll(p, t, hp.r[st], sd, hv); else X.hat(p, t, hv * (q.intro ? 0.7 : 1)); }
      if (I >= 1 && st === 14 && cb & 1) X.hat(p, t, 0.7, 1);
      // orchestra
      if (st === 0) X.strings(p, t, near(c, 60), sd * 16, 0.8, { cut: 1800, duck: 1 });
      if (st === 0 && I >= 2) X.choir(p, t, near(c, 57), sd * 16, 1);
      if (!q.intro && (cb % 2 === 0 || I >= 1) && (st === 0 || st === 3 || st === 6)) X.brass(p, t, near(c, 60), sd * 2, st ? 0.8 : 1.05);
      if (q.intro && q.ib === 0 && st === 0) X.brass(p, t, near(c, 55), sd * 30, 0.9, { att: 1.5, low: 1, cut: 1500 });
      if (hot && !q.intro) { const v = near(c, 67); X.pluck(p, t, v[[0, 1, 2, 1][st & 3]] + (st >= 8 && st < 12 ? 12 : 0), st & 1 ? 0.45 : 0.7, { dec: 0.14, f0: 3200, f1: 500, q: 2, ch: st & 2 ? 'L' : 'R', d: 0 }); }
      // the hook: in section B, and everywhere once the fight heats up
      if (hot && !q.intro) melo(p, HB.hook, cb * 16 + st, (e, d) => { X.lead(p, t, e.n[0], d, 1); if (I >= 2) X.brass(p, t, [e.n[0] - 12], d, 0.75, { att: 0.03, sus: 0.85 }); });
      if (I >= 2 && (st === 0 || st === 6 || st === 12)) X.taiko(p, t, 0.7, 1, st === 6 ? 'L' : st === 12 ? 'R' : undefined);
      trans(p, t, q, st, sd);
    },
  };

  // ---------- fight_storm (electric eel, thunderstorm): electro / dubstep, 150 BPM half-time, E minor ----------
  const SM = {
    prog: prog('Em C D B'), roots: [40, 36, 38, 35],
    hook: seq('E5:2 B4:2 E5:2 F#5:2 G5:4 F#5:2 E5:2 | E5:6 D5:2 C5:4 B4:4 | D5:2 A4:2 D5:2 E5:2 F#5:4 E5:2 D5:2 | D#5:8 F#5:4 B4:4', 0, 'storm hook'),
    // wobble phrases: [start step, length, interval above the root, steps per wobble]
    wob: [[[0, 4, 0, 2], [4, 2, 12, 1], [6, 2, 0, 0.5], [10, 4, 0, 4 / 3], [14, 2, 7, 1]],
          [[0, 3, 0, 1], [3, 3, 0, 1.5], [6, 2, 12, 2], [10, 2, 0, 0.5], [12, 4, 0, 4]]],
  };
  SONGS.fight_storm = {
    bpm: 150, vol: 0.85, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = SM.prog[cb], r = SM.roots[cb], secB = !q.intro && q.fb >= 8, full = !q.intro || q.ib === 1;
      if (full && (st === 0 || (I >= 1 && st === 10) || (cb & 1 && st === 11) || (I >= 1 && cb === 3 && st === 14))) X.kick(p, t, 1, { f1: 44 });
      if (!q.intro && st === 8) { X.snare(p, t, 1.15, { dec: 0.28, r: 3, tone: 185 }); X.clap(p, t, 0.7); }
      if (st % 2 === 0 || I >= 1) X.hat(p, t, st % 4 === 2 ? 0.9 : st & 1 ? 0.35 : 0.55);
      if (I >= 2 && st % 4 === 2) X.hat(p, t, 0.5, 1);
      if (full) for (const w of SM.wob[(p.b >> 1) & 1]) if (w[0] === st) X.wob(p, t, r + w[2], w[1] * sd, w[3] * sd, q.intro ? 0.7 : 1);
      // zappy arps
      if (secB || I >= 1 || q.intro) { const v = near(c, 76), nts = [v[0], v[1], v[2], v[0] + 12]; X.pluck(p, t, nts[[0, 1, 2, 3, 2, 1, 2, 3][st & 7]], 0.55, { blip: 1, wave: 'square', dec: 0.12, f0: 5200, f1: 900, q: 8, ch: st & 1 ? 'L' : 'R' }); }
      if (st === 0) X.strings(p, t, near(c, 55), sd * 16, 0.7, { cut: 1500, duck: 1 });
      if (st === 0 && I >= 2) X.choir(p, t, near(c, 60), sd * 16, 0.9);
      if (I >= 1 && st === 4 && cb === 0) X.pluck(p, t, 96, 0.6, { blip: 1, dec: 0.5, f0: 9000, f1: 300, q: 12, ch: 'L', d: 1 }); // lightning zap
      if (secB || (!q.intro && I >= 1)) melo(p, SM.hook, cb * 16 + st, (e, d) => { X.lead(p, t, e.n[0], d, 1, { cut: 5200 }); if (I >= 2) X.lead(p, t, e.n[0] + 12, d, 0.4, { n: 1, wave: 'square', cut: 3500 }); });
      trans(p, t, q, st, sd);
    },
  };

  // ---------- fight_fog (shark, foggy dawn): drum & bass, 172 BPM, G minor ----------
  const FG = {
    prog: prog('Gm Eb Cm D'), pad: prog('Gm9 Ebmaj7 Cm9 D7'),
    hook: seq('D5:2 .:1 D5:1 Eb5:4 D5:2 Bb4:2 A4:4 | G4:6 Bb4:2 A4:4 G4:4 | C5:2 .:1 C5:1 D5:4 Eb5:2 D5:2 C5:4 | A4:6 F#4:2 A4:4 D5:4', 0, 'fog hook'),
    reese: seq('G2:6 G2:4 F2:3 G2:3 | Eb2:10 Eb2:3 F2:3 | C2:6 C2:4 D2:3 Eb2:3 | D2:10 D2:3 A1:3', 0, 'fog reese'),
    kick: [dr('x.........x.....'), dr('x.........x..x..'), dr('x.........x.....'), dr('x.....x...x.....')],
    snr: dr('....x.......x...'), ghost: dr('.......-.-....-.'), ghost2: dr('..-....-.-..-.--'),
  };
  SONGS.fight_fog = {
    bpm: 172, vol: 0.88, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = FG.prog[cb], secB = !q.intro && q.fb >= 8, full = !q.intro || q.ib === 1;
      if (full) {
        const kv = FG.kick[cb].v[st]; if (kv) X.kick(p, t, kv, { dec: 0.28, f0: 180, f1: 50 });
        if (FG.snr.v[st]) X.snare(p, t, 1, { dec: 0.16, tone: 210, r: 2 });
        const gv = (I >= 1 ? FG.ghost2 : FG.ghost).v[st]; if (gv) X.snare(p, t, gv * 0.8, { dec: 0.07, r: 0 });
      }
      if (st % 2 === 0) X.hat(p, t, st % 4 ? 0.8 : 0.5); else if (I >= 1 || secB) X.hat(p, t, 0.32);
      if (I >= 2 && st % 4 === 0) X.hat(p, t, 0.35, 1);
      if (full) melo(p, FG.reese, cb * 16 + st, (e, d) => X.reese(p, t, e.n[0], d, 1));
      else if (st === 0) X.reese(p, t, 43, sd * 16, 0.7, { cut: 200, cut2: 500 });
      if (st === 0) X.strings(p, t, near(FG.pad[cb], 57), sd * 16, 0.75, { cut: 1300, duck: 1, att: 0.3 });
      if (st === 0 && I >= 2) X.choir(p, t, near(c, 62), sd * 16, 0.9, { vow: 'o' });
      if (!q.intro && (st === 6 || st === 14) && (secB || I >= 1)) X.pluck(p, t, near(c, 67)[st === 6 ? 0 : 1], 0.6, { dec: 0.2, f0: 2600, f1: 400, q: 6, ch: st === 6 ? 'L' : 'R' });
      if (secB || (!q.intro && I >= 1)) melo(p, FG.hook, cb * 16 + st, (e, d) => { X.lead(p, t, e.n[0], d, 1, { cut: 3800, vib: 10 }); if (I >= 2) X.lead(p, t, e.n[0] + 12, d, 0.4, { n: 1, cut: 4500 }); });
      if (I >= 2 && (st === 0 || st === 10)) X.taiko(p, t, 0.55, 1.1);
      trans(p, t, q, st, sd);
    },
  };

  // ---------- fight_dusk (flying wyvern, sunset): synthwave / outrun, 118 BPM, A minor ----------
  const DK = {
    prog: prog('Am F C G'),
    hook: seq('E5:4 A5:4 B5:2 C6:4 B5:2 | A5:6 G5:2 F5:4 E5:4 | G5:4 C6:4 D6:2 E6:4 D6:2 | B5:8 G5:4 D6:4', 0, 'dusk hook'),
  };
  SONGS.fight_dusk = {
    bpm: 118, vol: 1.2, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = DK.prog[cb], r = rootIn(c, 33), secB = !q.intro && q.fb >= 8, full = !q.intro || q.ib === 1;
      if (full && (st === 0 || st === 8 || (I >= 1 && (st === 4 || st === 12)) || (st === 10 && cb === 3))) X.kick(p, t, 1, { dec: 0.32 });
      if (!q.intro && (st === 4 || st === 12)) { X.snare(p, t, 0.85, { gate: 0.24, r: 3 }); if (I >= 2) X.clap(p, t, 0.6); }
      if (st % 4 === 2) X.hat(p, t, 0.6, 1); else if (I >= 1 || secB) X.hat(p, t, st & 1 ? 0.3 : 0.5);
      // octave bass, pumped by the kick
      if (full) { if (I >= 1 || secB) X.bass(p, t, r + (st & 1 ? 12 : 0), sd * 0.9, st & 1 ? 0.7 : 1, { f0: 1800, f1: 300, lvl: 0.2 }); else if (st % 2 === 0) X.bass(p, t, r + (st & 2 ? 12 : 0), sd * 1.7, 1, { f0: 1600, f1: 300, lvl: 0.2 }); }
      if (secB || I >= 1 || q.intro) { const v = near(c, 69), nts = [v[0], v[1], v[2], v[0] + 12]; X.pluck(p, t, nts[[0, 1, 2, 3, 2, 1, 2, 3][st & 7]], 0.5, { dec: 0.22, f0: 3800, f1: 700, q: 3, ch: st & 1 ? 'L' : 'R' }); }
      if (st === 0) X.strings(p, t, near(c, 62), sd * 16, 0.9, { cut: 2600, duck: 1, att: 0.15, vib: 6 });
      if (st === 0 && I >= 2) X.choir(p, t, near(c, 64), sd * 16, 0.8);
      // the soaring hook, gliding between nearby notes
      if (secB || (!q.intro && I >= 1)) melo(p, DK.hook, cb * 16 + st, (e, d) => {
        const m = e.n[0], from = p.v.lm; p.v.lm = m;
        X.lead(p, t, m, d, 1, { from: from && from !== m && Math.abs(from - m) < 8 ? from : undefined, gt: 0.05, cut: 4800, vib: 18 });
        if (I >= 2) X.lead(p, t, m - 12, d, 0.45, { n: 1, wave: 'square', cut: 2400 });
      });
      if (!q.intro && (q.fb === 3 || q.fb === 11) && st >= 12) X.tom(p, t, [57, 53, 50, 45][st - 12], 0.9, st & 1 ? 'L' : 'R');
      trans(p, t, q, st, sd);
    },
  };

  // ---------- fight_reef (giant squid, eerie teal reef): drift phonk, 135 BPM half-time, F minor ----------
  const RF = {
    prog: prog('Fm Db Bbm C'),
    bell: seq('F5:2 F5:1 Ab5:2 F5:1 C6:2 F5:2 Ab5:1 G5:1 Eb5:2 F5:2 | F5:2 F5:1 Ab5:2 F5:1 Db6:2 C6:2 Ab5:1 G5:1 F5:2 Eb5:2 | F5:2 F5:1 Ab5:2 F5:1 Bb5:2 Db6:2 C6:1 Bb5:1 Ab5:2 F5:2 | E5:2 E5:1 G5:2 E5:1 C6:2 Bb5:2 G5:1 E5:1 G5:2 C6:2', 0, 'reef cowbell'),
    b808: seq('F1:3 F1:3 F1:4 F1:4~ Ab1:2 | Db2:3 Db2:3 Db2:4 Db2:4~ C2:2 | Bb1:3 Bb1:3 Bb1:4 Bb1:4~ Db2:2 | C2:3 C2:3 C2:4 C2:2 E2:2 G2:2', 0, 'reef 808'),
    eerie: seq('C6:8 Db6:8 | Bb5:8 Ab5:8 | F5:8 G5:4 Ab5:4 | G5:16', 0, 'reef eerie'),
    hats: dr('x.x.x.x.x.x.x3x.'), hats2: dr('x.x.x.x.x.x.3.x.'), hats16: dr('xxx.x3xxx.xx3.x3'),
  };
  SONGS.fight_reef = {
    bpm: 135, vol: 0.9, dly: 3, hatF: 6000,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = RF.prog[cb], secB = !q.intro && q.fb >= 8, full = !q.intro || q.ib === 1;
      if (full) melo(p, RF.b808, cb * 16 + st, (e, d) => { X.b808(p, t, e.n[0], d, 0.55, { gl: e.glTo, ga: (e.glAt || 0) * sd, drive: 2.6, lp: 2600, sus: 0.8 }); if (st === 0 || st === 6 || (I >= 1 && st === 10)) X.kick(p, t, 0.95, { dec: 0.3 }); });
      if (!q.intro && st === 8) { X.snare(p, t, 0.9, { dec: 0.2, r: 2 }); X.clap(p, t, 0.9); }
      const hp = I >= 1 ? RF.hats16 : (cb & 1 ? RF.hats2 : RF.hats), hv = hp.v[st];
      if (hv) { if (hp.r[st] > 1) X.roll(p, t, hp.r[st], sd, hv); else X.hat(p, t, hv); }
      if ((I >= 1 || secB) && st === 12 && cb & 1) X.hat(p, t, 0.7, 1);
      // the cowbell hook is this track's identity: it plays all the time, with delay throws in section B
      melo(p, RF.bell, cb * 16 + st, (e) => { X.cowbell(p, t, e.n[0], secB ? 1 : 0.85, { d: secB ? 1 : 0, ch: (st & 3) === 3 ? 'R' : undefined }); if (I >= 2 && !lite()) X.cowbell(p, t, e.n[0] - 12, 0.5, { dec: 0.2 }); });
      if (st === 0) X.choir(p, t, near(c, 60), sd * 16, I >= 1 ? 0.9 : 0.6, { vow: 'o', att: 0.6 });
      if (st === 0 && cb === 0) X.bell(p, t, 84 + [0, 1, 3, -1][(p.b >> 2) & 3], 0.4, { dec: 2.5 });
      if (I >= 2) melo(p, RF.eerie, cb * 16 + st, (e, d) => X.lead(p, t, e.n[0], d, 0.8, { n: 1, wave: 'sine', vib: 40, vr: 6.5, cut: 3000, lvl: 0.16 }));
      if (I >= 2 && (st === 0 || st === 8)) X.taiko(p, t, 0.6, 0.9);
      trans(p, t, q, st, sd);
    },
  };

  // ---------- boss (the titan from the Rift): metal-orchestral, 160 BPM, D minor ----------
  const BS = {
    prog: prog('Dm Bb Gm A'),
    // '!' = open power chord, the rest are palm-muted chugs
    riff: seq('D2:1! D2:1 D2:1 F2:2! D2:1 D2:1 Eb2:3! D2:1 D2:1 D2:2! C3:2! | Bb2:1! Bb2:1 Bb2:1 D3:2! Bb2:1 Bb2:1 C3:3! Bb2:1 Bb2:1 Bb2:2! A2:2! | G2:1! G2:1 G2:1 Bb2:2! G2:1 G2:1 A2:3! G2:1 G2:1 G2:2! F2:2! | A2:1! A2:1 A2:1 C3:2! A2:1 A2:1 Bb2:3! A2:2! G#2:2! A2:2!', 0, 'boss riff'),
    hook: seq('A4:4 D5:4 C#5:2 D5:2 E5:2 F5:2 | F5:6 E5:2 D5:4 Bb4:4 | G4:4 Bb4:4 D5:4 G5:4 | F5:4 E5:4 C#5:4 A4:4', 0, 'boss hook'),
  };
  SONGS.boss = {
    bpm: 160, vol: 0.9, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, q = fpos(p), cb = q.cb, c = BS.prog[cb], secB = !q.intro && q.fb >= 8, full = !q.intro || q.ib === 1;
      let acc = false;
      if (full) melo(p, BS.riff, cb * 16 + st, (e, d) => { const open = e.v > 1; acc = open; X.gtr(p, t, e.n[0], open ? d * 0.95 : sd * 0.7, open ? 1 : 0.8, { mute: !open }); });
      else if (st === 0) X.gtr(p, t, 38, sd * 15, 0.9);
      // drums: double-kick runs when it gets heavy
      const dbl = I >= 2 || (I >= 1 && cb === 3) || (secB && cb >= 2);
      if (full) { if (dbl) X.kick(p, t, st & 1 ? 0.75 : 0.95, { dec: 0.16, f0: 190, f1: 56, click: 0.35, pump: 0.6 }); else if (acc || st % 4 === 0) X.kick(p, t, 0.95, { dec: 0.2, f0: 190, f1: 52, click: 0.3 }); }
      if (!q.intro && ((I >= 1 || secB) ? (st === 4 || st === 12) : st === 8)) X.snare(p, t, 1.1, { dec: 0.22, tone: 190, r: 2 });
      if (full && st % 2 === 0) X.hat(p, t, st % 4 ? 0.45 : 0.7);
      if (!q.intro && st === 0 && (q.fb % 2 === 0 || I >= 2)) X.crash(p, t, 0.8);
      if (st === 0 || (I >= 2 && st % 4 === 0)) X.taiko(p, t, 0.8, 0.9, st === 4 ? 'L' : st === 12 ? 'R' : undefined);
      // choir and brass
      if (st === 0) X.choir(p, t, near(c, I >= 1 ? 60 : 55), sd * 16, I >= 2 ? 1.1 : 0.8, { vow: I >= 1 ? 'a' : 'o', att: 0.25, rel: 0.4 });
      if (st === 0 && I >= 2 && !lite()) X.choir(p, t, near(c, 69), sd * 16, 0.8, { att: 0.25, rel: 0.4 });
      if ((I >= 1 || secB) && acc && !q.intro) X.brass(p, t, near(c, 53), sd * 2, 0.9, { low: 1 });
      if (st === 0 && I >= 2) { const r = rootIn(c, 38); X.brass(p, t, [r, r + 7], sd * 16, 0.8, { att: 0.2, low: 1, sus: 0.9, cut: 1200 }); }
      // the hook: brass in section B, brass + lead at fury
      if (!q.intro && (I >= 2 || secB)) melo(p, BS.hook, cb * 16 + st, (e, d) => { X.brass(p, t, [e.n[0]], d, 1, { att: 0.03, sus: 0.85, cut: 3000 }); if (I >= 2) X.lead(p, t, e.n[0] + 12, d, 0.85, { cut: 4000 }); });
      trans(p, t, q, st, sd);
    },
  };

  // ---------- tension: cutscene suspense, 70 BPM, quiet enough for dialogue ----------
  SONGS.tension = {
    bpm: 70, vol: 0.6, dly: 4, rise: false,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, b = p.b;
      if (st === 0 && b % 4 === 0) { X.drone(p, t, 26, sd * 64, 1, { peak: 420 }); X.drone(p, t, 38, sd * 64, 0.6, { peak: 900, att: 3 }); }
      if (st === 0 || st === 3 || (I >= 1 && (st === 8 || st === 11))) X.sub(p, t, 38, sd * 1.3, st % 8 ? 0.6 : 0.9, { ch: 'out', lvl: 0.3 }); // heartbeat
      if (I >= 1 || st % 2 === 0) X.tick(p, t, st % 4 === 0 ? 0.5 : 0.35, (I >= 1 ? st : st >> 1) & 1);
      if (st === 0 && b % 2 === 0) X.strings(p, t, [[69, 70], [76, 77], [73, 74], [67, 68]][(b >> 1) % 4], sd * 28, 0.8, { att: 2.6, rel: 2.2, cut: 4200, vib: 22, vr: 3.2, lvl: 0.06, trem: I >= 2 ? 9 : 0 });
      if (I >= 1 && st === 0 && b % 2 === 1) X.taiko(p, t, 0.45, 0.8);
      if (I >= 1 && st === 0 && b % 4 === 2) X.brass(p, t, [38, 45, 51], sd * 24, 0.7, { att: 2, low: 1, cut: 900, base: 600, sus: 1, rel: 1.5 });
      if (I >= 2 && st === 0 && b % 4 === 3) X.riser(p, t, sd * 16, 0.6);
    },
  };

  // ---------- heroic: robot launch. A 4-bar build, then the theme on brass with driving drums (the theme section loops) ----------
  const P_BUILD = prog('Dm Bb C A');
  SONGS.heroic = {
    bpm: 120, vol: 1, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, fb = p.b < 12 ? p.b : 4 + (p.b - 4) % 8;
      if (fb < 4) return heroBuild(p, fb, st, t, sd);
      const tb = fb - 4, c = P_TH[tb], r = rootIn(c, 33), big = tb >= 4 || I >= 1 || p.b >= 12;
      if (st === 0 && tb === 0) { X.impact(p, t, p.b === 4 ? 0.8 : 0.4); X.crash(p, t, 1); }
      if (st === 0 && tb === 4) X.crash(p, t, 0.8);
      if (st === 0 || st === 8 || st === 10 || (big && st === 6)) X.kick(p, t, st === 0 ? 1 : 0.85, { dec: 0.35 });
      if (st === 4 || st === 12) X.snare(p, t, 1, { dec: 0.22, r: 3, tone: 195 });
      if (st % 2 === 0) X.hat(p, t, st % 4 ? 0.55 : 0.8); else if (I >= 1) X.hat(p, t, 0.3);
      if (st === 0 || st === 8 || (big && st === 14)) X.taiko(p, t, 0.7, 1, st === 14 ? 'R' : undefined);
      if (tb === 7 && st >= 12) X.tom(p, t, 52 - (st - 12) * 3, 1, st & 1 ? 'L' : 'R');
      if (st % 2 === 0) X.bass(p, t, r + (st % 4 ? 12 : 0), sd * 1.8, 1, { f0: 1100, f1: 250, lvl: 0.18 });
      { const v = near(c, 62); X.pluck(p, t, v[[0, 1, 2, 1][st & 3]] + (st & 8 ? 12 : 0), st & 1 ? 0.4 : 0.6, { dec: 0.12, f0: 2600, f1: 500, q: 1.5, ch: st & 2 ? 'L' : 'R', d: 0 }); }
      if (st === 0) X.strings(p, t, near(c, 64), sd * 16, 1, { cut: 3000, att: 0.2, duck: 1 });
      if (st === 0 && big) X.choir(p, t, near(c, 59), sd * 16, 1);
      if (st === 0 || st === 10) X.brass(p, t, near(c, 55), sd * 3, 0.9);
      melo(p, THEME, tb * 16 + st, (e, d) => {
        const m = e.n[0];
        X.brass(p, t, [m], d, 1.15, { att: 0.03, sus: 0.9, cut: 3400 }); X.lead(p, t, m, d, 0.55);
        if ((I >= 2 || p.b >= 12) && !lite()) X.lead(p, t, m + 12, d, 0.35, { n: 2 });
      });
    },
  };
  function heroBuild(p, fb, st, t, sd) {
    const c = P_BUILD[fb];
    if (st === 0) { X.timp(p, t, rootIn(c, 38), 1); X.sub(p, t, rootIn(c, 33), sd * 15, 0.8); }
    X.pluck(p, t, rootIn(c, 50), 'x--x--x-x--x--x-'[st] === 'x' ? 0.85 : 0.45, { dec: 0.12, f0: 2200, f1: 400, q: 1.5, d: 0, r: 1 }); // low strings, spiccato
    if (fb >= 1 && st === 0) { X.brass(p, t, near(c, 50), sd * 16, 0.8 + fb * 0.1, { att: 1.2, low: 1, cut: 1600, sus: 0.95 }); X.choir(p, t, near(c, 57), sd * 16, 0.7, { vow: 'o', att: 0.8 }); }
    if (fb >= 2 && st % 2 === 0) X.taiko(p, t, 0.35 + st * 0.03 + (fb - 2) * 0.2, 1, st % 4 ? 'L' : 'R');
    if (fb >= 2 && st === 0) X.strings(p, t, near(c, 72), sd * 16, 0.7, { att: 0.8, cut: 3500 });
    if (fb === 2 && st === 0) X.riser(p, t, sd * 32, 1, { lvl: 0.14 });
    if (fb === 3) { X.snare(p, t, 0.25 + st * 0.04, { dec: 0.08, r: 2 }); if (st >= 8) X.snare(p, t + sd / 2, 0.3 + st * 0.04, { dec: 0.08, r: 2 }); }
    if (fb === 3 && st % 4 === 0) X.brass(p, t, near(c, 57 + st / 2), sd * 3, 0.9 + st * 0.03);
  }

  // ---------- victory: a 6-second fanfare on the theme's opening, D major, then it stops ----------
  const VIC = seq('D5:6 E5:2 F#5:2 A5:6 | B5:3 A5:3 G5:2 A5:4 C#6:4 | D6:16', 0, 'victory');
  SONGS.victory = {
    bpm: 120, vol: 0.85, len: 48, tail: 3.6, fadeIn: 0.02, rise: false,
    step(p, s, t) {
      const st = p.st, sd = p.sd, bar = p.b, c = ch(bar === 0 ? 'D' : bar === 1 ? (st < 8 ? 'G' : 'A') : 'D');
      melo(p, VIC, s, (e, d) => { X.brass(p, t, [e.n[0]], d, 1.2, { att: 0.02, sus: 0.9, cut: 3600 }); X.lead(p, t, e.n[0], d, 0.6); });
      if (st === 0 || (bar === 1 && st === 8)) { X.brass(p, t, near(c, 57), sd * (bar === 2 ? 16 : 7), 0.9, { low: 1 }); X.strings(p, t, near(c, 66), sd * (bar === 2 ? 20 : 8), 0.9, { att: 0.08 }); }
      if (bar === 0 && st % 4 === 0) X.snare(p, t, 0.45, { dec: 0.1 });
      if (s === 0) { X.crash(p, t, 0.7); X.kick(p, t, 1); X.timp(p, t, 38, 1); }
      if (bar === 1 && st >= 8) { const k = st - 8; X.timp(p, t, 33, 0.35 + k * 0.06, 1); X.timp(p, t + sd / 2, 33, 0.38 + k * 0.06, 1); X.snare(p, t, 0.3 + k * 0.07, { dec: 0.06 }); X.snare(p, t + sd / 2, 0.33 + k * 0.07, { dec: 0.06 }); }
      if (s === 32) {
        X.crash(p, t, 0.9); X.kick(p, t, 0.8); X.taiko(p, t, 0.9); X.timp(p, t, 38, 1.1); X.impact(p, t, 0.3);
        X.choir(p, t, [62, 66, 69, 74], sd * 18, 1); X.sub(p, t, 38, sd * 16, 1); X.bell(p, t, 86, 0.6); X.bell(p, t + sd * 2, 93, 0.4);
      }
    },
  };

  // ---------- hangar: lo-fi chill hip-hop for menus and dialogue, 84 BPM swung, C major ----------
  const LF = {
    ep: prog('Fmaj9 Em7 Dm9 Cmaj9'), roots: [41, 40, 38, 36],
    mel: seq('A5:4 G5:2 E5:4 C5:2 D5:4 | B4:6 C5:2 D5:4 G5:4 | F5:4 E5:2 C5:4 A4:2 C5:4 | E5:8 D5:4 .:4', 0, 'hangar melody'),
    kick: [dr('x......x..x.....'), dr('x.........x..x..')], snr: dr('....x.......x...'), hat: dr('x.o.x.o-x.o.x.o-'),
  };
  SONGS.hangar = {
    bpm: 84, swing: 0.6, vol: 0.67, dly: 3, hatF: 6000, lofi: 4600, rise: false,
    setup(p, t0) { // vinyl hiss under everything
      const n = A.createBufferSource(), bp = BQ('bandpass', 5000, 0.4), g = G(0.0045);
      n.buffer = B.noise; n.loop = true; n.connect(bp); bp.connect(g); g.connect(p.out); n.start(t0); p.keep.push(n);
    },
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, b = p.b, cb = b % 4;
      if (LF.kick[b & 1].v[st]) { X.kick(p, t, 0.75, { dec: 0.3, f0: 120, f1: 45, click: 0.08, pump: 0.75 }); X.sub(p, t, LF.roots[cb], sd * (st === 0 ? 6.5 : 3), 0.8, { lvl: 0.28 }); }
      if (LF.snr.v[st]) X.snare(p, t, 0.6, { dec: 0.16, hp: 1600, tone: 230, r: 2 });
      const hv = LF.hat.v[st]; if (hv) X.hat(p, t, hv * 0.7); else if (I >= 1 && Math.random() < 0.3) X.hat(p, t, 0.25);
      if (st === 0) X.ep(p, t, near(LF.ep[cb], 62), sd * 15, 1);
      if (st === 10 && cb & 1) X.ep(p, t, near(LF.ep[cb], 62).slice(1), sd * 5, 0.5);
      if (b % 8 >= 4 || I >= 1) melo(p, LF.mel, cb * 16 + st, (e) => X.bell(p, t, e.n[0], 0.55, { dec: 1.2, lvl: 0.12 }));
      if (Math.random() < 0.3) X.crackle(p, t + Math.random() * sd, 0.5 + Math.random());
    },
  };

  // ---------- sad: piano and strings, the theme as a gentle solo, hopeful (D major) at the end; 66 BPM ----------
  const SD = { intro: prog('Dm Bb'), outro: prog('Bb C F D'), mel: seq('D5:8 F5:8 | E5:8 G5:8 | A5:8 C6:4 A5:4 | D5:6 E5:2 F#5:2 A5:6', 0, 'sad ending') };
  SONGS.sad = {
    bpm: 66, vol: 1.2, dly: 4, rise: false,
    step(p, s, t) {
      const st = p.st, sd = p.sd, fb = p.b % 14;
      let c, mel = null, mp = 0;
      if (fb < 2) c = SD.intro[fb];
      else if (fb < 10) { c = P_TH[fb - 2]; mel = THEME; mp = (fb - 2) * 16 + st; }
      else { c = SD.outro[fb - 10]; mel = SD.mel; mp = (fb - 10) * 16 + st; }
      if (st % 2 === 0) { const r = rootIn(c, 38), th = c.q[1]; X.piano(p, t, r + [0, 7, 12, 12 + th, 19, 12 + th, 12, 7][st >> 1], sd * 3, st === 0 ? 0.75 : 0.5); }
      if (mel) melo(p, mel, mp, (e, d) => X.piano(p, t, e.n[0], d, 0.9 + Math.random() * 0.1));
      if (st === 0 && fb >= 6) X.strings(p, t, near(c, fb >= 10 ? 62 : 57), sd * 16, fb >= 10 ? 0.9 : 0.6, { att: 1.2, rel: 1.2, cut: 1800, vib: 8 });
      if (st === 0 && fb === 13) X.bell(p, t, 81, 0.5, { dec: 2.4 });
    },
  };

  // ---------- ending (credits): the theme in D major, a full uplifting arrangement; 48 bars at 100 BPM (about 2 minutes) ----------
  const EN = {
    intro: prog('D G Bm A'), bridge: prog('Bm G D A Bm G Em A'), outro: prog('D G D D'),
    bmel: seq('F#5:6 E5:2 D5:4 B4:4 | D5:6 E5:2 B4:8 | A4:6 D5:2 F#5:8 | E5:12 .:4 | F#5:6 G5:2 A5:4 B5:4 | D6:6 B5:2 G5:8 | G5:6 F#5:2 E5:4 B5:4 | A5:8 G5:2 F#5:2 E5:2 C#5:2', 0, 'ending bridge'),
  };
  SONGS.ending = {
    bpm: 100, vol: 1, dly: 3,
    step(p, s, t) {
      const st = p.st, sd = p.sd, I = p.I, fb = p.b % 48;
      // sections: 0 intro, 1 theme on bells, 2 theme on lead + drums, 3 bridge, 4 climax (brass + choir), 5 high bells, 6 outro
      let sec, c, mel = null, mp = 0;
      if (fb < 4) { sec = 0; c = EN.intro[fb]; }
      else if (fb < 20) { sec = fb < 12 ? 1 : 2; const k = (fb - 4) % 8; c = P_THM[k]; mel = THEME_M; mp = k * 16 + st; }
      else if (fb < 28) { sec = 3; c = EN.bridge[fb - 20]; mel = EN.bmel; mp = (fb - 20) * 16 + st; }
      else if (fb < 44) { sec = fb < 36 ? 4 : 5; const k = (fb - 28) % 8; c = P_THM[k]; mel = THEME_M; mp = k * 16 + st; }
      else { sec = 6; c = EN.outro[fb - 44]; }
      const r = rootIn(c, 33), full = sec === 2 || sec === 4 || sec === 5;
      // drums
      if (sec === 1) { if (st === 0 || st === 8) X.kick(p, t, 0.8, { dec: 0.3 }); if (st === 12) X.clap(p, t, 0.5); if (st % 2 === 0) X.hat(p, t, 0.45); }
      if (full) { if (st === 0 || st === 8 || st === 10) X.kick(p, t, 1, { dec: 0.33 }); if (st === 4 || st === 12) X.snare(p, t, 0.9, { dec: 0.2, r: 3 }); if (st % 2 === 0 || I >= 1 || sec === 5) X.hat(p, t, st & 1 ? 0.3 : st % 4 ? 0.5 : 0.75); }
      if (sec === 3) { if (st === 0 || st === 10) X.kick(p, t, 0.9, { dec: 0.4 }); if (st === 8) X.snare(p, t, 1, { dec: 0.28, r: 3 }); if (st % 4 === 2) X.hat(p, t, 0.5, 1); }
      if (st === 0 && (fb === 12 || fb === 20 || fb === 36 || (sec === 4 && (fb - 28) % 4 === 0))) X.crash(p, t, sec === 4 ? 1 : 0.8);
      if (sec === 4 && (st === 0 || st === 8)) X.taiko(p, t, 0.7, 1);
      if (fb === 44 && st === 0) { X.crash(p, t, 0.8); X.kick(p, t, 1); }
      if ([11, 19, 27, 35, 43].includes(fb) && st >= 12) X.tom(p, t, 52 - (st - 12) * 3, 0.8, st & 1 ? 'L' : 'R');
      if (fb === 27 && st === 0) X.riser(p, t, sd * 16, 0.8);
      // bass
      if (sec === 1 || sec === 3 || (sec === 6 && fb < 47)) { if (st === 0 || (st === 8 && sec !== 6)) X.sub(p, t, r, sd * (sec === 6 ? (fb === 46 ? 28 : 15) : 7), 0.9); }
      else if (full && st % 2 === 0) X.bass(p, t, r + (st % 4 ? 12 : 0), sd * 1.8, 1, { f0: 1200, f1: 280, lvl: 0.18 });
      // harmony
      if (st === 0 && fb !== 47) {
        const long = fb === 46 ? 30 : 15;
        if (sec === 0 || sec === 1 || sec === 6) X.ep(p, t, near(c, 62), sd * long, 0.9, { wow: 3 });
        if (sec !== 1) X.strings(p, t, near(c, sec === 4 || sec === 5 ? 66 : 62), sd * (long + 1), sec >= 2 && sec <= 5 ? 1 : 0.6, { att: sec === 0 || sec === 6 ? 0.8 : 0.3, cut: sec === 4 ? 3200 : 2400, duck: full ? 1 : 0 });
        if (sec === 3 || sec === 4) X.choir(p, t, near(c, 59), sd * 16, 1);
      }
      if ((sec === 1 || sec === 5) && st % 2 === 0) { const v = near(c, 69); X.pluck(p, t, v[(st >> 1) % v.length], 0.5, { dec: 0.2, f0: 3000, f1: 600, q: 2, ch: st & 2 ? 'L' : 'R' }); }
      // melody: bells, then the lead, the bridge counter-melody, brass at the climax, high bells to wind down
      if (mel) melo(p, mel, mp, (e, d) => {
        const m = e.n[0];
        if (sec === 1) X.bell(p, t, m, 1, { dec: 1.4, lvl: 0.18 });
        else if (sec === 2) X.lead(p, t, m, d, 0.95);
        else if (sec === 3) { X.lead(p, t, m, d, 0.7, { n: 2, cut: 3000 }); X.bell(p, t, m + 12, 0.4, { dec: 1 }); }
        else if (sec === 4) { X.brass(p, t, [m], d, 1.1, { att: 0.03, sus: 0.9, cut: 3400 }); X.lead(p, t, m, d, 0.6); if (!lite()) X.lead(p, t, m + 12, d, 0.35, { n: 2 }); }
        else { X.bell(p, t, m + 12, 0.8, { dec: 1.2 }); X.lead(p, t, m, d, 0.45, { n: 2 }); }
      });
      if (fb === 0 || fb === 2 || fb === 44 || fb === 45) melo(p, THEME_M, st, (e) => X.bell(p, t, e.n[0], 0.7, { dec: 1.6 }));
    },
  };

  // ---------- which fight track goes with which place ----------
  const ENV_SONG = { harbor: 'fight_harbor', dawn: 'fight_harbor', day: 'fight_harbor', storm: 'fight_storm', fog: 'fight_fog', dusk: 'fight_dusk', reef: 'fight_reef', rift: 'boss' };

  // ---------- stings: one-shot cinematic hits on the music bus (not lowered by Music.duck) ----------
  const STING = {
    impact(sp, t) { X.impact(sp, t, 0.7); X.brass(sp, t, [26, 38, 45, 50], 0.9, 0.9, { low: 1, cut: 1300, base: 400, rel: 0.7, r: 3 }); X.taiko(sp, t, 0.8, 0.8); X.crash(sp, t, 0.6); duck(0.45, 1.3); },
    riser(sp, t) {
      X.riser(sp, t, 2, 2.4, { lvl: 0.16, f0: 90, f1: 1400 });
      const n = NZ(t, t + 2.1), hp = BQ('highpass', 4000, 0.5), g = G(0); // reversed-cymbal swell
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 2); g.gain.setTargetAtTime(0, t + 2, 0.02); n.connect(hp); hp.connect(g); route(sp, g, 'out', 2);
    },
    title(sp, t) { X.impact(sp, t, 0.7); X.taiko(sp, t, 0.7, 0.8); X.choir(sp, t + 0.05, [50, 57, 62, 65], 2.4, 1.1, { att: 0.6, rel: 1.2 }); X.strings(sp, t, [38, 50, 57, 62, 65], 2.4, 0.85, { att: 0.4, rel: 1.4, cut: 2500 }); X.bell(sp, t + 0.4, 74, 0.6); duck(0.4, 3); },
    reveal(sp, t) { X.taiko(sp, t, 0.8, 0.9, 'L'); X.taiko(sp, t + 0.18, 0.75, 0.95, 'R'); X.taiko(sp, t + 0.5, 0.9, 0.75); X.brass(sp, t + 0.5, [26, 38, 39, 45], 1.6, 1, { att: 0.25, low: 1, cut: 1100, base: 700, sus: 1, rel: 0.8, r: 3 }); X.impact(sp, t + 0.5, 0.55); duck(0.45, 2.4); },
    success(sp, t) {
      [62, 66, 69, 74].forEach((m, i) => { X.brass(sp, t + i * 0.075, [m], 0.16, 1.2, { att: 0.01 }); X.bell(sp, t + i * 0.075, m + 12, 0.8, { dec: 1 }); });
      X.brass(sp, t + 0.3, [62, 66, 69, 74], 0.7, 1.3, { att: 0.02, rel: 0.4 }); X.crash(sp, t + 0.3, 0.5);
    },
    fail(sp, t) { X.brass(sp, t, [26, 38, 39, 44], 0.9, 0.8, { low: 1, att: 0.01, cut: 900, base: 300, rel: 0.6 }); X.taiko(sp, t, 0.7, 0.7); X.sub(sp, t, 26, 0.9, 1, { lvl: 0.3 }); },
    tick(sp, t) { X.tick(sp, t, 2, 1); const s = OSC('sine', 1760, t, t + 0.08), g = G(0); perc(g, t, 0.08, 0.06, 0.001); s.connect(g); g.connect(sp.out); },
  };

  // ---------- public API ----------
  const M = {
    cur: null, intensity: 0, lastErr: null,
    play(name, opts) {
      try {
        const n = resolve(name); if (!n || n === M.cur) return;
        M.intensity = 0;
        const fade = opts && opts.fade != null ? Math.max(0, +opts.fade || 0) : 0.8, had = !!(cur && !cur.done);
        if (cur && A) fadeOut(cur, fade);
        cur = null; M.cur = n;
        pendFade = SONGS[n].fadeIn != null ? SONGS[n].fadeIn : had ? fade : 0.03;
        if (typeof Sound !== 'undefined' && Sound.ac && musicOn()) scheduleUntil(Sound.ac.currentTime + LOOK);
      } catch (e) { M.lastErr = e; }
    },
    stop(fadeSec = 0.6) {
      try { if (cur && A) fadeOut(cur, fadeSec); cur = null; M.cur = null; } catch (e) { M.lastErr = e; }
    },
    tick() {
      try { if (typeof Sound === 'undefined' || !Sound.ac || !musicOn()) return; scheduleUntil(Sound.ac.currentTime + LOOK); } catch (e) { M.lastErr = e; }
    },
    sting(name) {
      try {
        if (typeof Sound === 'undefined' || !Sound.ac || !Sound.music || !musicOn() || !STING[name]) return;
        bus(); STING[name](B.sp, A.currentTime + 0.02);
      } catch (e) { M.lastErr = e; }
    },
    duck(level, sec) { try { duck(level, sec); } catch (e) { M.lastErr = e; } },
    scheduleUntil(t) { try { scheduleUntil(t); } catch (e) { M.lastErr = e; } },
    songs: () => Object.keys(SONGS), stings: () => Object.keys(STING),
    _dbg: { players, SEQS, SONGS, bus: () => B, X: () => X, reset() { for (const p of players) killPlayer(p); players.length = 0; cur = null; M.cur = null; M.intensity = 0; B = null; } },
  };
  function resolve(name) {
    if (name === 'fight') { const e = typeof World !== 'undefined' && World ? World.envName : null; return ENV_SONG[e] || 'fight_harbor'; }
    return typeof name === 'string' && SONGS[name] ? name : null;
  }
  return M;
})();
