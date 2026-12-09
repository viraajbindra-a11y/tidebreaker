// ===================== 23 CINE: story cutscenes in the real arena, comm portraits, quick-time events =====================
// A scene is a generator function (function*): it runs a little every frame and uses the helpers on S (a Cine) to frame
// camera shots, say lines, move the real robot and monster and run quick-time events (QTEs) that use the same buttons as
// the fight. Scenes play inside the fight itself, so a scene hands straight over to the fight (and back) with no loading.

// ---------- who talks ----------
const CAST = {
  p1: { kind: 'pilot', get name() { return Run.pilot || 'PILOT'; }, get col() { try { return mechCols(Run.mech).glow; } catch (e) { return '#5ff3ff'; } }, tag: 'PILOT 1' },
  p2: { kind: 'pilot2', get name() { return (MECHS[Run.mech] || MECHS.aegis).copilot || crewOf().name; }, get col() { return crewOf().col; }, get tag() { return crewOf().tag || 'PILOT 2'; } }, // the co-pilot of the robot you picked (23d)
  cmd: { kind: 'cmd', name: 'CMDR. HALVERSEN', col: '#ffb347', tag: 'HARBOR CONTROL' },
  doc: { kind: 'doc', name: 'DR. MAREN', col: '#7dffc0', tag: 'RIFT RESEARCH' },
  evac: { kind: 'radio', name: 'SOLANO EVAC 3', col: '#9ecbff', tag: 'RESCUE FLIGHT' },
  narr: { kind: 'narr', name: '', col: '#e4ecf4' },
};
function storyText(s) { const md = MECHS[Run.mech] || MECHS.aegis; return String(s).replace(/\{P\}/g, Run.pilot || 'PILOT').replace(/\{C\}/g, md.copilot || 'ECHO').replace(/\{M\}/g, md.name).replace(/\{W\}/g, () => keyWord('weapon')).replace(/\{U\}/g, () => keyWord('ult')); }
function keyWord(act) { return Input.touchMode ? (act === 'ult' ? 'the OVERDRIVE button' : 'the WEAPON button') : qteKey(act); } // {W} / {U} in a line: the button the player actually uses
const cueSting = n => { try { if (Music.sting) Music.sting(n); } catch (e) { } };

Object.assign(SFX, { // small sounds the scenes need
  blip(t, p = 1) { Sound.osc('square', 1150 * p, 1080 * p, t, 0.022, 0.012); },
  sonar(t) { Sound.osc('sine', 1480, 1450, t, 1.5, 0.09); Sound.osc('sine', 1480, 1450, t + 0.42, 1.1, 0.03); },
  powerdown(t) { Sound.osc('sawtooth', 420, 28, t, 2.0, 0.07); Sound.noise(t, 1.4, 0.05, 'lowpass', 900, 70, 0.7); },
  powerup(t) { Sound.osc('sawtooth', 36, 440, t, 1.8, 0.05); Sound.osc('sine', 60, 660, t, 1.6, 0.06); },
  qte(t) { Sound.osc('square', 880, null, t, 0.05, 0.05); Sound.osc('square', 1320, null, t + 0.07, 0.08, 0.05); },
  qteOk(t) { [784, 988, 1175, 1568].forEach((fr, i) => Sound.osc('triangle', fr, null, t + i * 0.045, 0.28, 0.08)); },
  qteBad(t) { Sound.osc('sawtooth', 170, 80, t, 0.4, 0.09); Sound.osc('square', 150, 70, t, 0.35, 0.05); },
  mash(t) { Sound.osc('square', rand(520, 640), null, t, 0.03, 0.025); },
  quake(t, s = 1) { Sound.noise(t, 2.2 * s, 0.35, 'lowpass', 160, 40, 0.8, null, 0.3); Sound.osc('sine', 38, 24, t, 2 * s, 0.5); },
});

// ---------- the buttons a scene presses for a robot (instead of the player's) ----------
class CineCtl {
  constructor() { this.down = new Set(); this.prev = new Set(); this.holds = new Set(); this.taps = new Set(); this.mv = [0, 0]; this.cy = 0; }
  step() { this.prev = this.down; this.down = new Set(this.holds); for (const a of this.taps) this.down.add(a); this.taps.clear(); } // once per step, before the robot reads it
  held(a) { return this.down.has(a); } hit(a) { return this.down.has(a) && !this.prev.has(a); } up(a) { return !this.down.has(a) && this.prev.has(a); }
  move() { return this.mv; } get camYaw() { return this.cy; }
}

// ---------- quick-time events: which key to show ----------
const QTE_KEY = { block: ['SHIFT', 'LB'], dash: ['SPACE', 'B'], punch: ['J', 'A'], grab: ['E', 'UP'], ult: ['Q', 'RB'], kick: ['R', 'RIGHT'], rocket: ['K', 'X'], weapon: ['L', 'Y'] };
function qteKey(act) { if (Input.touchMode) return 'TAP'; const k = QTE_KEY[act] || ['?', '?']; return Input.padOn ? k[1] : k[0]; }
const qteEase = () => ({ rookie: 1.45, pilot: 1, legend: 0.82 }[Run.diff] || 1);
const advHit = () => Input.pressed.has('Enter') || Input.pressed.has('NumpadEnter') || Input.pressed.has('Space') || Input.pressed.has('PadA') || (Input.mouse.click && !(Input.mouse.x > W - 190 && Input.mouse.y < 70));

// ---------- where things are (for camera shots) ----------
const _hv = { v: null };
function cineHead(E, up = 0) { // world position of a fighter's head (follows the animation)
  const R = E && E._r3;
  if (R && R.head && R.root) { R.root.updateMatrixWorld(true); const v = _hv.v || (_hv.v = new THREE.Vector3()); R.head.getWorldPosition(v); return [v.x, v.y + up, v.z]; }
  if (E && E.team === 'kaiju' && E.hurtSpheres) { const h = E.hurtSpheres(), p = h[h.length - 1] || E.aimPoint(); return [p.x, p.y + up, p.z]; }
  if (E && E.center) { const c = E.center(); return [c.x, c.y + 100 + up, c.z]; }
  return [E.x || 0, (E.y || 0) + up, E.z || 0];
}
const cHead = (E, up) => () => cineHead(E, up);            // look at / follow a head
const cAt = (E, f = 0, u = 0, s = 0) => ({ e: E, f, u, s }); // a spot in front (+f) / above (+u) / to the right (+s) of a fighter, following it
const EASE = { io: easeInOut, o: easeOut, i: easeIn, lin: t => clamp(t, 0, 1), s: smooth };
const lerpS = (v, e) => Array.isArray(v) ? lerp(v[0], v[1], e) : v;

class Cine {
  constructor(host, script, o = {}) {
    this.host = host; this.o = o; this.t = 0; this.dt = 1 / 60; this.done = false; this.skipping = false; this.skipHold = 0; this.skipHint = o.skip === false ? 0 : 3.5; // the skip hint shows for a moment at the start
    this.bars = o.barsIn ? 1 : 0; this.barsWant = o.bars === false ? 0 : 1;
    this.fade = o.fade || 0; this.fadeWant = this.fade; this.fadeSpd = 1.6; this.fadeCol = '#000';
    this.ln = null; this.q = null; this.flash = null; this.card = null; this.endTitle = null; this.camOn = false; this.camNow = null; this.shotS = null;
    this.tasks = []; this.gripped = new Set(); this.slowed = false; this.stats = { perfect: 0, ok: 0, miss: 0 };
    if (!host.cineProps) host.cineProps = new Map();
    if (typeof CFX !== 'undefined') CFX.cine(true, o.dof !== false); // film grade + soft-focus lens while a scene runs
    this.gen = script(this);
  }
  get f() { return this.host; }
  // ---------- running ----------
  step(rdt) {
    if (this.done) return;
    this.dt = rdt; this.t += rdt;
    const keys = Input.down.has('Enter') || Input.down.has('NumpadEnter') || Input.down.has('Escape') || Input.down.has('PadStart');
    const tapSkip = Input.mouse.click && Input.mouse.x > W - 190 && Input.mouse.y < 70;
    if (this.o.skip !== false && !this.skipping) {
      if (keys) { this.skipHold += rdt; this.skipHint = 1.8; } else this.skipHold = Math.max(0, this.skipHold - rdt * 3);
      if (this.skipHold > 0.8 || tapSkip) this.skip();
    }
    this.skipHint = Math.max(0, this.skipHint - rdt);
    this.bars = approach(this.bars, this.barsWant, rdt * 1.6); this.fade = approach(this.fade, this.fadeWant, rdt * this.fadeSpd);
    for (let i = this.tasks.length - 1; i >= 0; i--) { let r; try { r = this.tasks[i](rdt); } catch (e) { reportError(e); r = true; } if (r === true) this.tasks.splice(i, 1); }
    this.updateLine(rdt); this.updateQte(rdt); this.updateCam();
    if (this.flash) { this.flash.t += rdt; if (this.flash.t > this.flash.life) this.flash = null; }
    let guard = this.skipping ? 3000 : 1;
    while (guard-- > 0 && !this.done) {
      let r; try { r = this.gen.next(); } catch (e) { reportError(e); r = { done: true }; }
      if (r.done) { this.finish(); break; }
      if (!this.skipping) break;
    }
  }
  skip() { if (this.skipping) return; this.skipping = true; this.ln = null; this.card = null; this.endTitle = null; if (this.q) this.endQte(true, 'skip'); this.fade = this.fadeWant = 0; Sound.play('ui', 2); }
  finish() {
    if (this.done) return; this.done = true; this.camOn = false; this.ln = null; this.q = null; this.tasks = [];
    const f = this.host; if (this.slowed && f.slow !== undefined) { f.slow = 1; f.slowT = 0; }
    if (typeof CFX !== 'undefined') CFX.cine(false);
    if (this.o.onEnd) { try { this.o.onEnd(this); } catch (e) { reportError(e); } }
  }
  // ---------- waiting ----------
  *wait(s) { const end = this.t + s; while (this.t < end && !this.skipping) yield; }
  *until(fn, max = 8) { const end = this.t + max; while (!this.skipping && this.t < end && !fn()) yield; }
  task(fn) { this.tasks.push(fn); }
  // ---------- speech ----------
  say(who, text, o = {}) {
    if (this.skipping) return;
    const s = storyText(text), c = CAST[who] || CAST.narr;
    this.ln = { who, text: s, t: 0, cps: o.cps || (c.kind === 'narr' ? 34 : 46), hold: o.hold !== undefined ? o.hold : clamp(0.9 + s.length * 0.038, 1.6, 4.6), done: false, typed: 0, talk: 0, out: 0 };
    if (c.kind !== 'narr') Sound.play('radio');
  }
  *line(who, text, o) { this.say(who, text, o); while (!this.skipping && this.ln && !this.ln.done) yield; }
  updateLine(rdt) {
    const L = this.ln; if (!L) return;
    if (L.done) { L.out += rdt; if (L.out > 0.4) this.ln = null; return; }
    L.t += rdt; const n = Math.min(L.text.length, Math.floor(L.t * L.cps)), typeT = L.text.length / L.cps;
    if (n > L.typed) { L.typed = n; const ch = L.text[n - 1]; if (ch && ch !== ' ' && n % 3 === 0 && L.who !== 'narr') Sound.play('blip', L.who === 'cmd' ? 0.8 : L.who === 'doc' ? 1.15 : 1); }
    L.talk = n < L.text.length ? 1 : 0;
    if (!this.q && advHit()) { if (n < L.text.length) L.t = typeT + 0.001; else L.done = true; }
    if (L.t > typeT + L.hold) L.done = true;
  }
  // ---------- title cards ----------
  *title(n, title, sub, col) {
    this.fade = this.fadeWant = 1; this.card = { n, title, sub, col: col || '#3ad7ff', t0: this.t }; cueSting('title');
    yield* this.wait(3.3); if (this.card) this.card.out = this.t; this.fadeWant = 0; this.fadeSpd = 0.85;
  }
  bigTitle(text, sub) { this.endTitle = { text, sub, t0: this.t }; }
  // ---------- camera ----------
  cam(s) { this.shotS = Object.assign({ t0: this.t, dur: 3, ease: 'io' }, s); this.camOn = true; this.host.cineCockpit = false; this.updateCam(); }
  *shot(s) { this.cam(s); yield* this.wait(s.hold !== undefined ? s.hold : s.dur); }
  cockpit(on = true) { this.host.cineCockpit = on; if (on) this.camOn = false; if (typeof CFX !== 'undefined') CFX.dofWant = on || this.o.dof === false ? 0 : 1; }
  pt(v) {
    if (!v) return [0, 0, 0];
    if (typeof v === 'function') return v();
    if (Array.isArray(v)) return v;
    if (v.e) { const E = v.e, c = Math.cos(E.yaw || 0), n = Math.sin(E.yaw || 0), f = v.f || 0, s = v.s || 0; return [E.x + f * c + s * n, Math.max(0, E.y || 0) + (v.u || 0), E.z - f * n + s * c]; }
    if (v.x !== undefined) return [v.x, v.y || 0, v.z];
    return [0, 0, 0];
  }
  updateCam() {
    const s = this.shotS; if (!s || !this.camOn) return;
    const u = s.dur > 0 ? clamp((this.t - s.t0) / s.dur, 0, 1) : 1, e = (EASE[s.ease] || easeInOut)(u);
    let px, py, pz, lx, ly, lz;
    if (s.orbit) { // circle a fighter or a point: a = angles (relative to the fighter's facing when rel is set), d = distance, h = height
      const c = this.pt(s.orbit.e ? s.orbit : s.orbit.x !== undefined || Array.isArray(s.orbit) || typeof s.orbit === 'function' ? s.orbit : cAt(s.orbit)), base = s.rel ? (s.rel.yaw || 0) : 0, a = base + lerpS(s.a, e), d = lerpS(s.d, e);
      px = c[0] + Math.cos(a) * d; pz = c[2] - Math.sin(a) * d; py = typeof s.h === 'function' ? s.h(e) : lerpS(s.h, e); const l = this.pt(s.l || c); lx = l[0]; ly = l[1]; lz = l[2];
    } else {
      const A = s.from || s, B = s.to || A, pa = this.pt(A.p), pb = B === A ? pa : this.pt(B.p), la = this.pt(A.l), lb = B === A ? la : this.pt(B.l);
      px = lerp(pa[0], pb[0], e); py = lerp(pa[1], pb[1], e); pz = lerp(pa[2], pb[2], e); lx = lerp(la[0], lb[0], e); ly = lerp(la[1], lb[1], e); lz = lerp(la[2], lb[2], e);
    }
    if (s.sway) { const k = s.sway, t = this.t; px += Math.sin(t * 0.9) * k + Math.sin(t * 2.3) * k * 0.3; py += Math.sin(t * 1.3) * k * 0.5; pz += Math.cos(t * 0.7) * k; lx += Math.sin(t * 1.1) * k * 0.4; ly += Math.cos(t * 1.7) * k * 0.3; }
    this.camNow = { px, py, pz, lx, ly, lz, fov: s.fov !== undefined ? lerpS(s.fov, e) : 50, roll: s.roll !== undefined ? lerpS(s.roll, e) : 0, snap: true, k: 60 };
    if (typeof CFX !== 'undefined') { CFX.focusAt(Math.hypot(lx - px, ly - py, lz - pz)); if (this.o.dof !== false && !this.host.cineCockpit) CFX.dofWant = s.dof === false ? 0 : 1; } // the lens focuses on what the shot looks at
  }
  // ---------- actors ----------
  grip(M) { const c = M.cineCtl || (M.cineCtl = new CineCtl()); M.inv = Math.max(M.inv || 0, 999); this.gripped.add(M); return c; } // the scene drives this robot
  gripK(K) { K.cineHold = true; K.inv = 999; this.gripped.add(K); }                                                       // ...or this monster (no AI)
  pose(M, p) { this.grip(M); if (M.state !== 'cine') M.set('cine'); M.cinePose = p; M.vx = M.vz = 0; }
  unpose(M) { M.cinePose = null; M.cineFace = null; if (M.state === 'cine' || M.state === 'win') M.set('idle'); }
  walk(M, x, z, o = {}) { // walk the robot to a spot (returns a handle; .done when it gets there)
    const c = this.grip(M), h = { done: false }; if (M.state !== 'idle' && M.state !== 'walk') M.set('idle'); M.cinePose = null;
    this.task(() => { const dx = x - M.x, dz = z - M.z, d = Math.hypot(dx, dz); if (d < (o.near || 45) || h.stop || M.state === 'cine') { c.mv = [0, 0]; h.done = true; return true; } c.cy = yawTo(dx, dz); c.mv = [0, clamp(d / 220, 0.35, 1) * (o.speed || 1)]; });
    return h;
  }
  *walkTo(M, x, z, o) { const h = this.walk(M, x, z, o); yield* this.until(() => h.done, o && o.max || 8); h.stop = true; }
  tap(M, act) { this.grip(M).taps.add(act); }
  hold(M, act, on = true) { const c = this.grip(M); if (on) c.holds.add(act); else c.holds.delete(act); }
  kgo(K, x, z, sp = 320) { this.gripK(K); K.cineGo = { x, z, sp }; }
  kface(K, T, rate) { this.gripK(K); K.cineFace = T; if (rate) K.cineTurn = rate; }
  kanim(K, o, rate = 6) { const A = K.cineAnim || (K.cineAnim = {}); for (const k in o) A[k] = [o[k], rate]; }
  kmove(K, id) { // the monster performs one of its real attacks (it cannot hurt anyone during a scene)
    const mv = K.d3.moves.find(m => m.id === id); if (!mv) return false; this.gripK(K); K.cineGo = null; K.startMove(mv); return true;
  }
  prop(key, o) { const m = this.host.cineProps; const p = Object.assign(m.get(key) || { key, x: 0, y: 0, z: 0, yaw: 0 }, o); m.set(key, p); return p; }
  unprop(key) { this.host.cineProps.delete(key); }
  slow(v) { const f = this.host; if (f.slow === undefined) return; this.slowed = v < 1; f.slow = v; f.slowT = v < 1 ? 99 : 0; if (typeof CFX !== 'undefined' && CFX.prevSlow) CFX.prevSlow = { s: v, t: f.slowT }; }
  // ---------- quick-time events ----------
  *qte(spec) {
    if (this.skipping) return true;
    const ez = qteEase(), s = Object.assign({ type: 'press', act: 'punch', time: 1.5, slow: 0.3, label: '' }, spec);
    s.time *= s.type === 'mash' || s.type === 'hold' ? Math.sqrt(ez) : ez;
    if (s.need) s.need = Math.max(4, Math.round(s.need * (Run.diff === 'rookie' ? 0.7 : Run.diff === 'legend' ? 1.15 : 1)));
    if (s.hold) s.hold *= Run.diff === 'rookie' ? 0.8 : 1;
    if (Input.touchMode && s.type === 'hold') { s.type = 'mash'; s.need = s.need || 9; }
    const f = this.host, was = f.slow; if (s.slow < 1 && was !== undefined) { this.slowed = true; f.slow = s.slow; f.slowT = 99; }
    this.q = { s, t: 0, v: 0, res: null, pulse: 0, grade: null }; Sound.play('qte'); cueSting('tick');
    while (this.q && this.q.res === null) yield;
    const q = this.q, ok = q ? q.res : true, grade = q ? q.grade : 'skip'; this.q = null;
    if (this.slowed && was !== undefined) { f.slow = s.after || 1; f.slowT = s.after ? 99 : 0; this.slowed = !!s.after; }
    if (grade !== 'skip') {
      this.flash = { text: ok ? (grade === 'perfect' ? 'PERFECT!' : 'NICE!') : 'MISSED!', col: ok ? (grade === 'perfect' ? '#ffd23a' : '#7ff') : '#ff4a4a', t: 0, life: 0.95 };
      Sound.play(ok ? 'qteOk' : 'qteBad'); cueSting(ok ? 'success' : 'fail');
      if (typeof CFX !== 'undefined') { if (ok) { CFX.impact(grade === 'perfect' ? 3 : 2); CFX.zoom(0.8, 0.35); CFX.speed(0.35); } else { CFX.flash('#ff2a2a', 0.2); Cam.shake(0.6); } }
      if (ok && grade === 'perfect') { this.stats.perfect++; if (typeof Medals !== 'undefined') Medals.add('qtePerfect'); } else if (ok) this.stats.ok++; else this.stats.miss++;
    }
    this.lastQ = { ok, grade }; return ok;
  }
  endQte(ok, grade) { const q = this.q; if (!q || q.res !== null) return; q.res = !!ok; q.grade = ok ? (grade || 'good') : 'miss'; }
  updateQte(rdt) {
    const q = this.q; if (!q || q.res !== null) return;
    const s = q.s, tap = Input.touchMode && Input.mouse.click; q.t += rdt; q.pulse = Math.max(0, q.pulse - rdt * 6);
    const pressed = a => hit3(a) || tap, held = a => held3(a);
    switch (s.type) {
      case 'press': if (pressed(s.act)) this.endQte(true, q.t < s.time * 0.55 ? 'perfect' : 'good'); else if (q.t > s.time) this.endQte(false); break;
      case 'timing': { // a ring closes on the button: press as it lands
        const e = q.t / s.time - 1;
        if (pressed(s.act)) { if (Math.abs(e) <= 0.1) this.endQte(true, 'perfect'); else if (e >= -0.34 && e <= 0.22) this.endQte(true, 'good'); else this.endQte(false); }
        else if (e > 0.26) this.endQte(false); break;
      }
      case 'mash': if (pressed(s.act)) { q.v += 1 / s.need; q.pulse = 1; Sound.play('mash'); } q.v = Math.max(0, q.v - rdt * (s.decay !== undefined ? s.decay : 0.1)); if (q.v >= 1) this.endQte(true, q.t < s.time * 0.6 ? 'perfect' : 'good'); else if (q.t > s.time) this.endQte(false); break;
      case 'hold': if (held(s.act)) { q.v += rdt / s.hold; q.pulse = 0.5; } else q.v = Math.max(0, q.v - rdt * 0.9); if (q.v >= 1) this.endQte(true, q.t < s.time * 0.7 ? 'perfect' : 'good'); else if (q.t > s.time) this.endQte(false); break;
      case 'dir': {
        const L = hit3('left') || hit('navLeft') || (tap && Input.mouse.x < W / 2), R = hit3('right') || hit('navRight') || (tap && Input.mouse.x >= W / 2);
        if (L || R) this.endQte((s.dir === 'left') === !!L && !(L && R), q.t < s.time * 0.5 ? 'perfect' : 'good'); else if (q.t > s.time) this.endQte(false); break;
      }
    }
  }
  // ---------- drawing ----------
  drawProps(rdt) { for (const p of this.host.cineProps.values()) { if (p.hide) continue; const fn = CINE_PROPS[p.kind]; if (!fn) continue; try { fn(p, rdt); } catch (e) { reportError(e); p.hide = true; } } }
  draw() {
    const bh = Math.round(H * 0.12 * this.bars);
    if (this.q && !R3.potato) { const pul = 0.5 + 0.5 * Math.sin(this.t * 16), g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, `rgba(255,40,60,${0.16 + 0.08 * pul})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } // danger: the screen edges pulse red
    if (bh > 0) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
    if (this.fade > 0.003) { ctx.save(); ctx.globalAlpha = Math.min(1, this.fade); ctx.fillStyle = this.fadeCol; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (this.card) this.drawCard();
    if (this.endTitle) this.drawEndTitle();
    if (this.ln) this.drawLine(bh);
    if (this.q) this.drawQte();
    if (this.flash) { const F2 = this.flash, u = F2.t / F2.life, s = u < 0.15 ? lerp(1.7, 1, u / 0.15) : 1; txtGlow(F2.text, W / 2, H * 0.44, 50 * s, '#fff', F2.col, 'center', FONT_D, Math.min(1, (1 - u) * 3), 6); }
    if (this.o.skip !== false && !this.skipping) {
      const a = Input.touchMode ? 0.85 : clamp(this.skipHint * 1.5, 0, 0.9);
      if (a > 0.02) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(W - 186, 18, 168, 40); ctx.fillStyle = '#ffd23a'; ctx.fillRect(W - 186, 54, 168 * clamp(this.skipHold / 0.8, 0, 1), 4);
        txt(Input.touchMode ? 'TAP TO SKIP {>}' : Input.padOn ? 'HOLD START: SKIP' : 'HOLD ENTER: SKIP', W - 102, 38, 13, '#fff', 'center', FONT_M, 1, 2); ctx.restore(); }
    }
  }
  drawCard() {
    const C = this.card, age = this.t - C.t0, a = C.out ? clamp(1 - (this.t - C.out) / 0.7, 0, 1) : clamp(age * 2, 0, 1);
    if (a <= 0) { this.card = null; return; }
    const w = 560 * easeOut(clamp(age * 1.1, 0, 1));
    txt('CHAPTER ' + C.n, W / 2, H * 0.37, 18, '#9fdcff', 'center', FONT_M, a, 12);
    txtGlow(C.title, W / 2, H * 0.47, 66, '#fff', C.col, 'center', FONT_D, a, 8);
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.col; ctx.fillRect(W / 2 - w / 2, H * 0.535, w, 2); ctx.restore();
    txt(C.sub, W / 2, H * 0.58, 16, '#ffd0a0', 'center', FONT_M, a, 5);
  }
  drawEndTitle() {
    const E = this.endTitle, a = clamp((this.t - E.t0) * 0.8, 0, 1);
    txtGlow(E.text, W / 2, H * 0.42, 96, '#eaf6ff', '#3ad7ff', 'center', FONT_D, a, 12);
    if (E.sub) txt(E.sub, W / 2, H * 0.52, 18, '#ffcf8a', 'center', FONT_M, clamp((this.t - E.t0 - 1.2) * 0.8, 0, 1), 6);
  }
  drawLine(bh) {
    const L = this.ln, c = CAST[L.who] || CAST.narr, a = L.done ? clamp(1 - L.out / 0.4, 0, 1) : Math.min(1, L.t * 8);
    const shown = L.text.slice(0, Math.min(L.text.length, Math.floor(L.t * L.cps))), band = Math.max(bh, 92);
    ctx.save(); ctx.globalAlpha = a;
    if (bh < 60) { const g = ctx.createLinearGradient(0, H - 170, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)'); ctx.fillStyle = g; ctx.fillRect(0, H - 170, W, 170); }
    if (c.kind === 'narr') {
      const ls = wrapLines(shown, W * 0.7, 22, FONT_M), y0 = H - band / 2 - (ls.length - 1) * 14;
      ls.forEach((l, i) => txt(l, W / 2, y0 + i * 28, 22, '#e8eef6', 'center', FONT_M, 1, 1));
    } else {
      const ps = 112, px = 34, py = H - band - ps * 0.6;
      drawPortrait(L.who, px, py, ps, L.talk, this.t);
      const tx = px + ps + 24, ty = H - band + 18; ctx.font = '15px ' + FONT_D; const nw = ctx.measureText(c.name).width;
      txt(c.name, tx, ty, 15, c.col, 'left', FONT_D, 1, 2); if (c.tag) txt(c.tag, tx + nw + c.name.length * 2 + 22, ty + 1, 11, '#8fa3b6', 'left', FONT_M, 1, 3);
      wrapLines(shown, W - tx - 70, 20, FONT_M).slice(0, 3).forEach((l, i) => txt(l, tx, ty + 27 + i * 25, 20, '#f2f6fa', 'left', FONT_M));
    }
    ctx.restore();
  }
  drawQte() {
    const q = this.q, s = q.s, cx = s.x !== undefined ? s.x : W / 2, cy = s.y !== undefined ? s.y : H * 0.57, R = 50, u = clamp(q.t / s.time, 0, 1), col = s.col || '#ffd23a', pul = 0.5 + 0.5 * Math.sin(this.t * 16);
    ctx.save();
    txtGlow(s.label || 'NOW!', cx, cy - 116, 40, '#fff', s.glow || '#ff3a4a', 'center', FONT_D, 1, 4);
    if (s.type === 'dir') {
      for (const d of [-1, 1]) {
        const on = (d < 0) === (s.dir === 'left'), x = cx + d * 120, k = on ? 1 + 0.12 * pul : 0.8;
        ctx.save(); ctx.translate(x, cy); ctx.scale(d * k, k); ctx.globalAlpha = on ? 1 : 0.25;
        ctx.fillStyle = on ? col : '#556'; ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(4, -42); ctx.lineTo(4, -18); ctx.lineTo(-44, -18); ctx.lineTo(-44, 18); ctx.lineTo(4, 18); ctx.lineTo(4, 42); ctx.closePath(); ctx.fill(); ctx.restore();
        if (on) txt(Input.touchMode ? 'TAP ' + (d < 0 ? 'LEFT' : 'RIGHT') : Input.padOn ? (d < 0 ? '{<}' : '{>}') : (d < 0 ? 'A / {<}' : 'D / {>}'), x, cy + 70, 20, '#fff', 'center', FONT_D, 1, 2);
      }
      bar(cx - 150, cy + 104, 300, 8, 1 - u, null, u > 0.7 ? '#ff4a4a' : col);
    } else {
      const key = qteKey(s.act);
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(cx, cy, R + 15, 0, TAU); ctx.stroke();
      if (s.type !== 'timing') { ctx.strokeStyle = u > 0.7 ? '#ff4a4a' : col; ctx.beginPath(); ctx.arc(cx, cy, R + 15, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - u)); ctx.stroke(); }
      if (s.type === 'hold') { ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(cx, cy, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU * q.v); ctx.stroke(); }
      ctx.fillStyle = 'rgba(8,12,18,0.9)'; ctx.beginPath(); ctx.arc(cx, cy, R * (1 + q.pulse * 0.12), 0, TAU); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
      txt(key, cx, cy + 2, key.length > 4 ? 15 : key.length > 2 ? 22 : 36, '#fff', 'center', FONT_D, 1, 1);
      if (s.type === 'timing') { const rr = R * (1 + 2.3 * Math.max(0, 1 - q.t / s.time)), near = Math.abs(q.t / s.time - 1) < 0.1; ctx.lineWidth = near ? 7 : 5; ctx.strokeStyle = near ? '#7dffb0' : 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke(); }
      if (s.type === 'mash' || s.type === 'hold') { bar(cx - 160, cy + R + 34, 320, 14, q.v, null, s.type === 'hold' ? '#7dffb0' : col); txt(s.type === 'mash' ? 'MASH ' + key + '!' : 'HOLD ' + key + '!', cx, cy + R + 66, 20, col, 'center', FONT_D, 0.7 + 0.3 * pul, 3); }
      else txt(s.type === 'timing' ? 'PRESS AS THE RING LANDS' : 'PRESS ' + key + '!', cx, cy + R + 42, 16, '#e2eaf2', 'center', FONT_M, 0.9, 3);
    }
    ctx.restore();
  }
}
function drawCineOverlay(f) { if (f.cine) f.cine.draw(); }

// ---------- comm portraits: holographic feeds, faces mostly in shadow (pilots wear helmets) ----------
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
const PORTRAIT = { // each draws into a 100 x 100 box
  shoulders(fill, col) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(2, 100); ctx.quadraticCurveTo(8, 76, 30, 71); ctx.lineTo(70, 71); ctx.quadraticCurveTo(92, 76, 98, 100); ctx.closePath(); ctx.fill(); if (col) { ctx.strokeStyle = hexA(col, 0.4); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(30, 71); ctx.quadraticCurveTo(8, 76, 2, 100); ctx.stroke(); } },
  pilot(col, talk, t, fin) {
    PORTRAIT.shoulders('#121921', col);
    ctx.strokeStyle = hexA(col, 0.5); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(32, 73); ctx.lineTo(40, 100); ctx.moveTo(68, 73); ctx.lineTo(60, 100); ctx.stroke();
    ctx.fillStyle = '#1e2731'; ctx.beginPath(); ctx.ellipse(50, 72, 22, 7, 0, 0, TAU); ctx.fill();
    const hg = ctx.createLinearGradient(28, 16, 74, 72); hg.addColorStop(0, '#46525f'); hg.addColorStop(0.5, '#1c232c'); hg.addColorStop(1, '#0a0e13');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(50, 43, 25, 29, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(50, 43, 25, 29, 0, -2.5, -0.5); ctx.stroke();
    if (fin) { ctx.fillStyle = '#2a3440'; ctx.beginPath(); ctx.moveTo(44, 16); ctx.lineTo(50, 4); ctx.lineTo(56, 16); ctx.closePath(); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(25, 41, 3, 10); ctx.fillRect(72, 41, 3, 10); }
    else { ctx.fillStyle = col; ctx.fillRect(48.5, 14.5, 3, 13); }
    ctx.fillStyle = '#04070b'; rr2(27, 34, 46, 21, 8); ctx.fill();
    const vg = ctx.createLinearGradient(0, 35, 0, 55); vg.addColorStop(0, hexA(col, 0.9)); vg.addColorStop(1, hexA(col, 0.25));
    ctx.globalAlpha = 0.5 + 0.25 * talk; ctx.fillStyle = vg; rr2(28, 35, 44, 19, 7); ctx.fill(); ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) { const h = talk ? 2 + Math.abs(Math.sin(t * 17 + i * 1.7) * Math.sin(t * 6.3 + i * 0.9)) * 13 : 1.4; ctx.fillRect(32 + i * 4.2, 44.5 - h / 2, 2.4, h); }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(37, 38, 6, 1.8, -0.25, 0, TAU); ctx.fill();
  },
  pilot2(col, talk, t) { (CREW_FACES[crewOf().face] || CREW_FACES.fin)(col, talk, t); }, // each co-pilot has their own helmet (23d)
  cmd(col, talk, t) {
    PORTRAIT.shoulders('#131b27', col);
    ctx.fillStyle = col; ctx.fillRect(12, 82, 15, 3); ctx.fillRect(73, 82, 15, 3); ctx.fillRect(63, 88, 9, 2); ctx.fillRect(63, 91.5, 9, 2);
    ctx.fillStyle = '#0a0f16'; ctx.beginPath(); ctx.moveTo(37, 71); ctx.lineTo(50, 87); ctx.lineTo(63, 71); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0c1016'; ctx.fillRect(43, 58, 14, 15);
    ctx.fillStyle = '#10161d'; ctx.beginPath(); ctx.ellipse(50, 41, 18, 23, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#05070a'; ctx.beginPath(); ctx.ellipse(50, 31, 19, 14, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(31, 30, 5, 10);
    ctx.strokeStyle = hexA(col, 0.75); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse(50, 41, 18, 23, 0, -1.2, 1.05); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(42, 42, 4, 1.4); ctx.fillRect(54, 42, 4, 1.4);
    ctx.strokeStyle = '#2b3542'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(50, 39, 21, 24, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
    ctx.fillStyle = '#2b3542'; ctx.beginPath(); ctx.ellipse(30.5, 44, 4, 6.5, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(31, 49); ctx.quadraticCurveTo(32, 60, 44, 58); ctx.stroke();
    ctx.fillStyle = talk ? col : hexA(col, 0.45); ctx.beginPath(); ctx.arc(45, 58, 2.2, 0, TAU); ctx.fill();
  },
  doc(col, talk, t) {
    ctx.fillStyle = '#aab4bf'; ctx.beginPath(); ctx.moveTo(2, 100); ctx.quadraticCurveTo(8, 75, 30, 70); ctx.lineTo(70, 70); ctx.quadraticCurveTo(92, 75, 98, 100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b2533'; ctx.beginPath(); ctx.moveTo(38, 70); ctx.lineTo(50, 92); ctx.lineTo(62, 70); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6f7a86'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(36, 71); ctx.lineTo(46, 100); ctx.moveTo(64, 71); ctx.lineTo(54, 100); ctx.stroke();
    ctx.fillStyle = '#0d1218'; ctx.fillRect(44, 58, 12, 14);
    ctx.fillStyle = '#11171e'; ctx.beginPath(); ctx.ellipse(50, 42, 17, 22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#06080b'; ctx.beginPath(); ctx.ellipse(50, 32, 19, 15, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.beginPath(); ctx.arc(50, 15, 8, 0, TAU); ctx.fill(); ctx.fillRect(31, 31, 6, 16); ctx.fillRect(63, 31, 6, 16);
    ctx.strokeStyle = hexA(col, 0.7); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(50, 42, 17, 22, 0, 2.1, 4.1); ctx.stroke();
    ctx.fillStyle = hexA(col, 0.32 + (talk ? 0.18 * Math.abs(Math.sin(t * 7)) : 0)); rr2(38, 37, 10, 7, 2); ctx.fill(); rr2(52, 37, 10, 7, 2); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.95); ctx.lineWidth = 1.3; rr2(38, 37, 10, 7, 2); ctx.stroke(); rr2(52, 37, 10, 7, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(48, 40); ctx.lineTo(52, 40); ctx.stroke();
  },
  radio(col, talk, t) {
    txt('AUDIO ONLY', 50, 20, 9, col, 'center', FONT_M, 0.8, 2);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 8; x <= 92; x += 2) { const a = talk ? Math.sin(x * 0.45 + t * 21) * Math.sin(x * 0.07 + t * 3) * 20 : Math.sin(x * 0.3 + t * 4) * 1.5; if (x === 8) ctx.moveTo(x, 56 + a); else ctx.lineTo(x, 56 + a); } ctx.stroke();
  },
};
function drawPortrait(who, x, y, s, talk, t) {
  const c = CAST[who]; if (!c || c.kind === 'narr') return;
  const col = c.col, k = s / 100;
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#04080d'; ctx.fillRect(0, 0, s, s); ctx.beginPath(); ctx.rect(0, 0, s, s); ctx.clip(); ctx.scale(k, k);
  const bg = ctx.createLinearGradient(0, 0, 0, 100); bg.addColorStop(0, hexA(col, 0.22)); bg.addColorStop(1, 'rgba(3,7,12,0.95)'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 100, 100);
  ctx.strokeStyle = hexA(col, 0.07); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 10; i < 100; i += 10) { ctx.moveTo(i, 0); ctx.lineTo(i, 100); ctx.moveTo(0, i); ctx.lineTo(100, i); } ctx.stroke();
  const bob = Math.sin(t * 1.6) * 1.1 + (talk ? Math.sin(t * 19) * 0.45 : 0);
  ctx.translate(0, bob); (PORTRAIT[c.kind] || PORTRAIT.radio)(col, talk, t); ctx.translate(0, -bob);
  ctx.fillStyle = 'rgba(0,0,0,0.24)'; for (let i = 0; i < 100; i += 2.5) ctx.fillRect(0, i, 100, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, (t * 55) % 130 - 15, 100, 7);
  if (Math.sin(t * 37) * Math.sin(t * 11.3) > 0.96) { ctx.fillStyle = hexA(col, 0.25); ctx.fillRect(0, (t * 290) % 100, 100, 5); }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = hexA(col, 0.9); ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, s - 2, s - 2); ctx.lineWidth = 3.5; ctx.strokeStyle = col; const Lc = 14; ctx.beginPath();
  for (const [qx, qy, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) { ctx.moveTo(qx + dx * Lc, qy); ctx.lineTo(qx, qy); ctx.lineTo(qx, qy + dy * Lc); }
  ctx.stroke(); ctx.restore();
}

// ---------- scene props: things only a story scene needs (built once, placed every frame) ----------
const CINE_PROPS = {
  heli(p) {
    const g = R3W.obj(p, () => { const o = new THREE.Group(), bm = R3M.STD(p.col || 0x2d3640, 0.45, 0.5), sm = R3M.STD(0xd9d4c8, 0.3, 0.6), m = R3M.mesh; const b = m(R3W.SPH, bm); b.scale.set(50, 19, 22); o.add(b);
      const st = m(new THREE.BoxGeometry(60, 4, 23), sm, 0, -6, 0); o.add(st); o.add(m(new THREE.BoxGeometry(76, 9, 9), bm, -82, 0, 0)); o.add(m(new THREE.BoxGeometry(9, 26, 4), bm, -120, 12, 0));
      const gl = m(R3W.SPH, R3M.STD(0xa0dcff, 0.1, 0.1), 24, 2, 0); gl.scale.set(17, 10, 14); o.add(gl);
      for (const s of [-1, 1]) o.add(m(new THREE.BoxGeometry(70, 3, 3), bm, 0, -24, s * 16));
      const rot = m(new THREE.BoxGeometry(200, 2, 8), new THREE.MeshBasicMaterial({ color: 0x2a3038, transparent: true, opacity: 0.55 })); rot.position.y = 26; o.add(rot); o.userData.rot = rot;
      const lt = m(R3W.SPH, R3M.GLOW(0xff3b3b), -120, 26, 0); lt.scale.setScalar(5); o.add(lt); o.userData.blink = lt;
      const sp = m(R3W.SPH, R3W.ADD(0xfff2c0, 0.85), 40, -12, 0); sp.scale.setScalar(6); o.add(sp); return o; });
    g.position.set(p.x, p.y, p.z); g.rotation.set(p.pitch || 0, p.yaw || 0, p.roll || 0, 'YXZ'); g.scale.setScalar(p.s || 1);
    g.userData.rot.rotation.y += p.rotor !== undefined ? p.rotor : 0.9; g.userData.blink.visible = Math.sin(Game.t * 8 + (p.ph || 0)) > 0;
  },
  station(p) { // a research platform on stilts with a lab hut, an antenna and blinking lights
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh, deck = R3M.STD(0x59626e, 0.5, 0.6), hut = R3M.STD(0xd8dde2, 0.2, 0.55), yel = R3M.STD(0xd4a72c, 0.4, 0.5);
      o.add(m(new THREE.BoxGeometry(380, 24, 260), deck, 0, 70, 0));
      for (const [x, z] of [[-160, -110], [160, -110], [-160, 110], [160, 110]]) o.add(m(new THREE.CylinderGeometry(12, 16, 260, 8), yel, x, -60, z));
      o.add(m(new THREE.BoxGeometry(170, 96, 130), hut, -60, 130, -20)); o.add(m(new THREE.BoxGeometry(176, 8, 136), deck, -60, 182, -20));
      const win = m(new THREE.BoxGeometry(150, 20, 2), R3M.GLOW(0xffe2a0), -60, 140, 46); o.add(win);
      o.add(m(new THREE.CylinderGeometry(3, 4, 200, 6), deck, 100, 180, 60)); const lt = m(R3W.SPH, R3M.GLOW(0xff3b3b), 100, 282, 60); lt.scale.setScalar(7); o.add(lt); o.userData.blink = lt;
      o.add(m(new THREE.BoxGeometry(14, 14, 190), yel, 130, 120, -40)); const dome = m(new THREE.SphereGeometry(34, 14, 10, 0, TAU, 0, Math.PI / 2), hut, 110, 82, -70); o.add(dome);
      for (const [x, z] of [[-180, -120], [180, -120], [-180, 120], [180, 120]]) { const l = m(R3W.SPH, R3W.ADD(0xfff0c0, 0.9), x, 88, z); l.scale.setScalar(6); o.add(l); }
      return o; });
    g.position.set(p.x, p.y, p.z); g.rotation.set(p.tiltX || 0, p.yaw || 0, p.tilt || 0); g.userData.blink.visible = Math.sin(Game.t * 4) > 0;
  },
  orb(p) { // the Rift core sample: a hot pink-white heart that pulses
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh; const core = m(R3W.SPH, R3W.ADD(0xfff0f6, 1)); core.scale.setScalar(15); o.add(core);
      const mid = m(R3W.SPH, R3W.ADD(0xff4fa8, 0.55)); mid.scale.setScalar(30); o.add(mid); const halo = m(R3W.SPH, R3W.ADD(0xff2a6e, 0.14)); halo.scale.setScalar(55); o.add(halo); o.userData.h = [mid, halo]; return o; });
    const k = (p.glow || 1) * (1 + 0.14 * Math.sin(Game.t * 6.5)); g.position.set(p.x, p.y, p.z); g.userData.h[0].scale.setScalar(30 * k); g.userData.h[1].scale.setScalar(55 * k * (p.big || 1));
    if (chance(0.35 * (p.glow || 1))) FX3.puff(p.x + rand(-26, 26), p.y + rand(-26, 26), p.z + rand(-26, 26), '#ff6ab0', 9, 0.5);
  },
  rift(p) { // the Rift: a pillar of red light standing out of a glowing whirl on the sea
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh;
      const cg = new THREE.CylinderGeometry(260, 520, 5200, 24, 1, true); cg.translate(0, 2600, 0); const col = m(cg, R3.beamMaterial('#ff3a6e', 0.28)); o.add(col);
      const ig = new THREE.CylinderGeometry(90, 160, 5200, 16, 1, true); ig.translate(0, 2600, 0); const inn = m(ig, R3.beamMaterial('#ffd0e0', 0.4)); o.add(inn);
      const rings = []; for (let i = 0; i < 3; i++) { const r = m(new THREE.TorusGeometry(420 + i * 260, 14 + i * 6, 6, 48), R3W.ADD(i ? 0xff3a6e : 0xffb0d0, 0.55 - i * 0.12)); r.rotation.x = Math.PI / 2; r.position.y = 8; o.add(r); rings.push(r); }
      o.userData = { col, inn, rings }; return o; });
    const k = p.glow === undefined ? 1 : p.glow; g.position.set(p.x, 0, p.z); g.scale.set(p.s || 1, p.sy || 1, p.s || 1); g.visible = k > 0.02;
    g.userData.col.material.opacity = 0.28 * k * (0.85 + 0.15 * Math.sin(Game.t * 3)); g.userData.inn.material.opacity = 0.4 * k;
    g.userData.rings.forEach((r, i) => { r.rotation.z += (0.3 + i * 0.25) * (i % 2 ? -1 : 1) / 60; r.material.opacity = (0.55 - i * 0.12) * k; const s = 1 + 0.06 * Math.sin(Game.t * 2 + i); r.scale.set(s, s, 1); });
    if (chance(0.5 * k)) FX3.embers(p.x + rand(-300, 300), rand(20, 200), p.z + rand(-300, 300), 2, '#ff5a8a');
  },
  slash(p, rdt) { // a glowing blade arc that flashes through the air
    p.life = (p.life === undefined ? 0.4 : p.life) - rdt; if (p.life <= 0) { p.hide = true; return; }
    const g = R3W.obj(p, () => { const o = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(240, 9, 6, 40, Math.PI * 0.95), R3W.ADD(0xffffff, 1)), b = new THREE.Mesh(new THREE.TorusGeometry(240, 30, 6, 40, Math.PI * 0.95), R3W.ADD(new THREE.Color(p.col || '#7ff'), 0.4)); o.add(a); o.add(b); o.userData.m = [a, b]; return o; });
    const k = 1 - p.life / 0.4; g.position.set(p.x, p.y, p.z); g.rotation.set(p.rx || 0, p.yaw || 0, (p.rz || 0) + k * 0.6); g.scale.setScalar((p.s || 1) * (0.7 + k * 0.5)); g.userData.m[0].material.opacity = 1 - k; g.userData.m[1].material.opacity = 0.4 * (1 - k);
  },
  glowball(p) { // a ball of energy (a charged fist, an overdrive blast)
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh; const core = m(R3W.SPH, R3W.ADD(0xffffff, 1)), mid = m(R3W.SPH, R3W.ADD(new THREE.Color(p.col || '#7ff'), 0.6)), halo = m(R3W.SPH, R3W.ADD(new THREE.Color(p.col || '#7ff'), 0.16)); o.add(core); o.add(mid); o.add(halo); o.userData.h = [core, mid, halo]; return o; });
    const r = p.r || 40, k = 1 + 0.12 * Math.sin(Game.t * 14); g.position.set(p.x, p.y, p.z); g.userData.h[0].scale.setScalar(r * 0.45 * k); g.userData.h[1].scale.setScalar(r * k); g.userData.h[2].scale.setScalar(r * 2.6 * k);
    if (chance(0.5)) FX3.puff(p.x + rand(-r, r), p.y + rand(-r, r), p.z + rand(-r, r), p.col || '#7ff', r * 0.3, 0.4);
  },
  bolt(p, rdt) { // a lightning strike from the clouds to one spot (lives a moment)
    p.life = (p.life === undefined ? 0.4 : p.life) - rdt; if (p.life <= 0) { p.hide = true; return; }
    const g = R3W.obj(p, () => { const o = new THREE.Group(); let x = p.x + rand(-400, 400), y = 3400, z = p.z + rand(-400, 400); const pts = [];
      while (y > p.y) { pts.push([x, y, z]); const k = Math.max(0, (y - p.y) / 3400); x += rand(-160, 160) * k + (p.x - x) * 0.12; z += rand(-160, 160) * k + (p.z - z) * 0.12; y -= rand(140, 260); }
      pts.push([p.x, p.y, p.z]);
      for (let i = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), L = a.distanceTo(b); for (const [r, op, c] of [[7, 1, 0xffffff], [26, 0.35, 0x9fd8ff]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6, 1, true), R3W.ADD(c, op)); s.position.copy(a).add(b).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); o.add(s); } }
      return o; });
    g.visible = Math.sin(p.life * 90) > -0.4;
  },
  tether(p) { // a glowing cable between two moving points (from() and to() give [x, y, z]): the harpoon line
    const g = R3W.obj(p, () => { const o = new THREE.Group(), cg = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); cg.translate(0, 0.5, 0);
      const a = new THREE.Mesh(cg, R3W.ADD(0xffffff, 0.9)), b = new THREE.Mesh(cg, R3W.ADD(new THREE.Color(p.col || '#7ff'), 0.4)); a.scale.set(2.5, 1, 2.5); b.scale.set(8, 1, 8); o.add(a); o.add(b); return o; });
    const A = p.from(), B = p.to(), v = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), L = v.length() || 1;
    g.position.set(A[0], A[1], A[2]); g.scale.set(1, L, 1); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  },
};
