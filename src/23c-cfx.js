// ===================== 23c CFX: cinematic screen effects =====================
// Impact frames (a flash of inverted black-and-white ink), freeze frames (time stops, colours drain to one tint), name slams
// (a slanted colour band with huge type crashing in), anime speed lines, whip pans, anamorphic lens flares, energy rising off
// a fighter, a movie grade with a soft-focus lens. The shader side lives in 13-r3-core (read every frame from CFX); in potato
// mode (no effect passes) impact and freeze fall back to CSS filters on the 3D canvas.
const CFX = {
  cineV: 0, cineWant: 0, dofV: 0, dofWant: 0, freezeV: 0, impactV: 0, zoomV: 0, zoomC: [0.5, 0.5], tint: [1, 1, 1], focus: 1200, range: 150,
  impactT: 0, freezeT: 0, freezeMax: 0, rampT: 0, prevSlow: null, zoomT: 0, zoomMax: 0, zoomAmt: 0, whipT: 0, whipDir: 1, flashT: 0, flashMax: 0, flashCol: '#ffffff',
  lines: [], slams: [], flares: [], auras: [], lastT: 0, dt: 1 / 60, time: 0, css: '',
  // ---------- triggers ----------
  impact(frames = 2) { this.impactT = Math.max(this.impactT, frames / 60); },
  freeze(dur = 0.9, col) { this.freezeT = Math.max(this.freezeT, dur); this.freezeMax = Math.max(this.freezeMax, dur); if (col) this.setTint(col); },
  setTint(col) { const n = parseInt(String(col).slice(1), 16); if (isNaN(n)) return; const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, m = Math.max(r, g, b, 0.01); this.tint = [lerp(1, r / m, 0.55), lerp(1, g / m, 0.55), lerp(1, b / m, 0.55)]; },
  zoom(amt = 1, dur = 0.35, at) { this.zoomAmt = Math.max(this.zoomT > 0 ? this.zoomAmt : 0, amt); this.zoomT = dur; this.zoomMax = dur; this.zoomC = at || [0.5, 0.5]; },
  speed(dur = 0.4, o = {}) { this.lines.push({ t: 0, dur, x: o.x !== undefined ? o.x : W / 2, y: o.y !== undefined ? o.y : H / 2, col: o.col || '#ffffff', n: o.n || 48, ink: !!o.ink }); if (this.lines.length > 4) this.lines.shift(); },
  whip(dir = 1) { this.whipT = 0.22; this.whipDir = dir; Sound.play('whoosh', 1.6); },
  flash(col = '#ffffff', dur = 0.14) { this.flashCol = col; this.flashT = dur; this.flashMax = dur; },
  slam(o) { // a name slams in: { title, tag, sub, col, side: 'left'|'right', dur, freeze, small }
    const s = Object.assign({ t: 0, dur: 1.6, col: '#3ad7ff', side: 'right' }, o); this.slams = [s];
    this.impact(s.small ? 1 : 2); if (s.freeze) this.freeze(s.freeze, s.col); this.zoom(s.small ? 0.5 : 0.9, 0.3);
    Sound.play('boom', s.small ? 0.6 : 1); Sound.play('whoosh', 1.3); if (typeof Music !== 'undefined' && Music.sting && !s.quiet) Music.sting('impact'); Cam.shake(s.small ? 0.25 : 0.5);
  },
  flare(o) { this.flares.push(Object.assign({ t: 0, life: 1.6, size: 1, col: '#9fe8ff', alpha: 1 }, o)); if (this.flares.length > 6) this.flares.shift(); }, // o.p: [x,y,z], a function giving one, or {x,y} on screen
  aura(E, dur = 2.5, col) { this.auras = this.auras.filter(a => a.E !== E); this.auras.push({ E, t: 0, dur, col: col || '#7ff', ring: 0 }); },
  cine(on, dof) { this.cineWant = on ? 1 : 0; this.dofWant = on && dof !== false ? 1 : 0; },
  focusAt(d) { this.focus = Math.max(80, d); this.range = Math.max(50, d * 0.1); },
  reset() { Object.assign(this, { impactT: 0, freezeT: 0, freezeMax: 0, rampT: 0, zoomT: 0, whipT: 0, flashT: 0, cineWant: 0, dofWant: 0, cineV: 0, dofV: 0, freezeV: 0, impactV: 0, zoomV: 0, lines: [], slams: [], flares: [], auras: [], prevSlow: null }); this.applyCss(''); },
  // ---------- every frame (from drawGame) ----------
  frame() {
    const now = performance.now(), dt = this.lastT ? Math.min(0.1, (now - this.lastT) / 1000) : 1 / 60; this.lastT = now; this.dt = dt; this.time += dt;
    const f = typeof F !== 'undefined' && F && Game.scene === F && F.slow !== undefined ? F : null, net = f && f.net;
    if (this.freezeT > 0) { // freeze frame: time nearly stops, then ramps back up
      this.freezeT -= dt; if (f && !net) { if (!this.prevSlow) this.prevSlow = { s: f.slow, t: f.slowT }; f.slow = 0.03; f.slowT = Math.max(f.slowT, 0.2); }
      if (this.freezeT <= 0) { this.freezeMax = 0; this.rampT = 0.4; }
    } else if (this.rampT > 0) {
      this.rampT -= dt; if (f && !net && this.prevSlow) { const u = 1 - Math.max(0, this.rampT) / 0.4; f.slow = lerp(0.1, this.prevSlow.s, easeIn(u)); f.slowT = Math.max(f.slowT, 0.05); }
      if (this.rampT <= 0) { if (f && this.prevSlow) { f.slow = this.prevSlow.s; f.slowT = this.prevSlow.t; } this.prevSlow = null; }
    } else if (this.prevSlow) this.prevSlow = null;
    this.freezeV = this.freezeT > 0 ? Math.min(1, this.freezeV + dt * 14) : Math.max(0, this.freezeV - dt * 5);
    this.impactT = Math.max(0, this.impactT - dt); this.impactV = this.impactT > 0 ? 1 : 0;
    if (this.zoomT > 0) { this.zoomT -= dt; this.zoomV = this.zoomAmt * Math.max(0, this.zoomT / this.zoomMax); } else this.zoomV = 0;
    this.whipT = Math.max(0, this.whipT - dt); this.flashT = Math.max(0, this.flashT - dt);
    this.cineV = approach(this.cineV, this.cineWant, dt * 1.5); this.dofV = approach(this.dofV, this.dofWant, dt * 2);
    for (const L of this.lines) L.t += dt; this.lines = this.lines.filter(L => L.t < L.dur);
    for (const S of this.slams) S.t += dt; this.slams = this.slams.filter(S => S.t < S.dur);
    for (const Fl of this.flares) Fl.t += dt; this.flares = this.flares.filter(Fl => Fl.t < Fl.life);
    for (const A of this.auras) { A.t += dt; this.auraFx(A, dt); } this.auras = this.auras.filter(A => A.t < A.dur && A.E && !A.E.gone);
    const R = typeof R3 !== 'undefined' && R3 && R3.on, noFx = R && (!R3.composer || R3.potato); // potato: no effect passes, so CSS filters stand in
    this.applyCss(!noFx ? '' : this.impactV > 0 ? 'grayscale(1) contrast(9) invert(1)' : this.freezeV > 0.05 ? `grayscale(${(0.85 * this.freezeV).toFixed(2)}) contrast(${(1 + 0.4 * this.freezeV).toFixed(2)})` : '');
  },
  applyCss(v) { if (v === this.css) return; this.css = v; const c = document.getElementById('gl'); if (c) c.style.filter = v; },
  auraFx(A, dt) { // energy rising off a fighter: glowing motes, a ring at its feet, little arcs
    const E = A.E, k = Math.min(1, A.t * 3, (A.dur - A.t) * 2), big = E.hgt || (E.def && E.def.height) || 330, rad = E.rad || 60;
    if (typeof sp3 === 'undefined' || !(typeof R3 !== 'undefined' && R3 && R3.on)) return;
    const n = Math.ceil(60 * dt * k * (R3.potato ? 0.6 : 1.4));
    for (let i = 0; i < n; i++) { const a = rand(TAU), r = rad * rand(0.5, 1.5); sp3({ type: 'glow', x: E.x + Math.cos(a) * r, y: (E.y || 0) + rand(0, big * 1.05), z: E.z + Math.sin(a) * r, vx: -Math.cos(a) * 20, vy: rand(160, 380), vz: -Math.sin(a) * 20, life: rand(0.35, 0.8), size: rand(4, 10), a: 0.45, col: A.col }); }
    A.ring -= dt; if (A.ring <= 0 && k > 0.5) { A.ring = 0.32; FX3.ring(E.x, E.z, rad * 2.2, hexA(A.col, 0.75)); }
    if (chance(dt * 6 * k)) FX3.sparks(E.x + rand(-rad, rad), (E.y || 0) + rand(big * 0.3, big), E.z + rand(-rad, rad), 3, A.col, 6);
  },
  // ---------- 2D overlays (after the scene is drawn) ----------
  draw() {
    if (!this.lines.length && !this.slams.length && !this.flares.length && this.whipT <= 0 && this.flashT <= 0 && this.impactV <= 0) return;
    ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0);
    for (const Fl of this.flares) this.drawFlare(Fl);
    for (const L of this.lines) this.drawLines(L);
    if (this.whipT > 0) this.drawWhip();
    if (this.impactV > 0) this.drawImpactInk();
    for (const S of this.slams) this.drawSlam(S);
    if (this.flashT > 0) { ctx.globalAlpha = (this.flashT / this.flashMax) * 0.6; ctx.fillStyle = this.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    ctx.restore();
  },
  rnd(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); },
  drawLines(L) { // anime speed lines rushing in toward a point
    const a = 1 - L.t / L.dur, seed = Math.floor(this.time * 24); if (a <= 0) return;
    ctx.globalAlpha = Math.min(1, a * 1.8) * (L.ink ? 0.9 : 0.75); ctx.fillStyle = L.ink ? '#000' : L.col; ctx.beginPath();
    for (let i = 0; i < L.n; i++) {
      const r1 = this.rnd(i, seed), r2 = this.rnd(i + 57, seed), ang = (i + r1) / L.n * TAU, inner = W * (0.22 + r2 * 0.28), outer = W * 1.25, w = 1 + r1 * 6, c = Math.cos(ang), s = Math.sin(ang);
      ctx.moveTo(L.x + c * inner, L.y + s * inner); ctx.lineTo(L.x + c * outer - s * w, L.y + s * outer + c * w); ctx.lineTo(L.x + c * outer + s * w, L.y + s * outer - c * w);
    }
    ctx.fill(); ctx.globalAlpha = 1;
  },
  drawWhip() { // a whip pan: the frame smears sideways
    const a = this.whipT / 0.22, seed = Math.floor(this.time * 30);
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, `rgba(255,255,255,${0.08 * a})`); g.addColorStop(0.5, `rgba(255,255,255,${0.22 * a})`); g.addColorStop(1, `rgba(255,255,255,${0.08 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(255,255,255,${0.5 * a})`; for (let i = 0; i < 60; i++) { const y = this.rnd(i, seed) * H, len = 200 + this.rnd(i + 9, seed) * 700, x = ((this.rnd(i + 31, seed) * W * 1.6 + this.time * 6000 * this.whipDir) % (W * 1.6)) - W * 0.3; ctx.fillRect(x, y, len, 1 + this.rnd(i + 3, seed) * 2.5); }
  },
  drawImpactInk() { // a few hard ink slashes across the impact frame
    const seed = Math.floor(this.time * 60); ctx.fillStyle = '#000'; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 9; i++) { const y = this.rnd(i, seed) * H, ang = (this.rnd(i + 4, seed) - 0.5) * 0.5, w = 2 + this.rnd(i + 8, seed) * 9; ctx.save(); ctx.translate(W / 2, y); ctx.rotate(ang); ctx.fillRect(-W, -w / 2, W * 2, w); ctx.restore(); }
    ctx.globalAlpha = 1;
  },
  drawFlare(Fl) { // anamorphic lens flare: hot core, a long horizontal streak, ghosts across the frame
    let p = typeof Fl.p === 'function' ? Fl.p() : Fl.p, x, y; if (!p) return;
    if (Array.isArray(p)) { if (!(typeof R3 !== 'undefined' && R3 && R3.on)) return; const q = R3.project3(p[0], p[1], p[2]); if (q.behind) return; x = q.x; y = q.y; } else { x = p.x; y = p.y; }
    if (x < -300 || x > W + 300 || y < -300 || y > H + 300) return;
    const a = Math.min(1, Fl.t * 5, (Fl.life - Fl.t) * 2.5) * Fl.alpha, s = Fl.size * (0.92 + 0.08 * Math.sin(this.time * 23)); if (a <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(x, y, 0, x, y, 110 * s); g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(0.12, hexA(Fl.col, 0.55 * a)); g.addColorStop(1, hexA(Fl.col, 0)); ctx.fillStyle = g; ctx.fillRect(x - 110 * s, y - 110 * s, 220 * s, 220 * s);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.03); g = ctx.createRadialGradient(0, 0, 0, 0, 0, 640 * s); g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(0.25, hexA(Fl.col, 0.5 * a)); g.addColorStop(1, hexA(Fl.col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 640 * s, 0, TAU); ctx.fill(); ctx.restore();
    if (Fl.star) { ctx.save(); ctx.translate(x, y); ctx.scale(0.025, 1); g = ctx.createRadialGradient(0, 0, 0, 0, 0, 150 * s); g.addColorStop(0, `rgba(255,255,255,${0.8 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 150 * s, 0, TAU); ctx.fill(); ctx.restore(); }
    const dx = W / 2 - x, dy = H / 2 - y; for (const [k, r, al] of [[0.55, 18, 0.18], [0.95, 42, 0.1], [1.35, 12, 0.22], [1.75, 70, 0.06]]) { const gx = x + dx * k, gy = y + dy * k; g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * s); g.addColorStop(0, hexA(Fl.col, al * a)); g.addColorStop(0.7, hexA(Fl.col, al * a * 0.6)); g.addColorStop(1, hexA(Fl.col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r * s, 0, TAU); ctx.fill(); }
    ctx.restore();
  },
  drawSlam(S) { // a slanted colour band, a giant name crashing in with a chromatic split, a typed subtitle
    const t = S.t, d = S.dur, dir = S.side === 'left' ? -1 : 1, inA = easeOut(clamp(t / 0.16, 0, 1)), out = t > d - 0.22 ? easeIn(clamp((t - (d - 0.22)) / 0.22, 0, 1)) : 0;
    const cy = S.y !== undefined ? S.y : H * 0.46, bh = S.small ? 92 : 148, sk = -0.24, col = S.col, ox = dir * out * W * 1.2;
    ctx.save(); ctx.translate(W / 2 + ox, cy); ctx.transform(1, 0, sk, 1, 0, 0);
    const bw = W * 1.7 * inA; ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(-bw / 2 + dir * 40, -bh / 2 - 58, bw, bh + 116);
    const gr = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, hexA(col, 0)); gr.addColorStop(0.16, hexA(col, 0.92)); gr.addColorStop(0.84, hexA(col, 0.92)); gr.addColorStop(1, hexA(col, 0)); ctx.fillStyle = gr; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-bw / 2, bh / 2 - 10, bw, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 16; i++) { const ly = -bh / 2 + ((i * 37) % bh), span = W * 1.7, lx = ((i * 211 + t * 2400 * dir) % span + span) % span - span / 2, lw = 50 + (i * 53) % 230; ctx.fillRect(lx, ly, lw, 2); }
    ctx.restore();
    const k = t < 0.13 ? lerp(2.7, 1, easeOut(t / 0.13)) : 1 + (t - 0.13) * 0.03, ta = Math.min(1, t / 0.04), size = S.size || (S.small ? 70 : 116);
    ctx.save(); ctx.translate(W / 2 + ox * 1.15, cy - (S.small ? 2 : 6)); ctx.transform(1, 0, sk * 0.55, 1, 0, 0); ctx.scale(k, k);
    ctx.font = `${size}px ${FONT_D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = (S.small ? 5 : 9) + 'px';
    const shake = t < 0.3 ? (1 - t / 0.3) * 6 : 0, jx = rand(-shake, shake), jy = rand(-shake, shake);
    ctx.globalAlpha = ta * 0.75; ctx.fillStyle = '#ff2a5a'; ctx.fillText(S.title, 7 + jx, jy); ctx.fillStyle = '#2af0ff'; ctx.fillText(S.title, -7 - jx, -jy);
    ctx.globalAlpha = ta; ctx.lineWidth = S.small ? 8 : 12; ctx.lineJoin = 'round'; ctx.strokeStyle = '#05070a'; ctx.strokeText(S.title, 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText(S.title, 0, 0);
    ctx.restore();
    const fa = 1 - out;
    if (S.tag) txt(S.tag, W / 2 + ox * 0.9, cy - bh / 2 - 30, S.small ? 13 : 16, '#ffffff', 'center', FONT_M, ta * fa, 10);
    if (S.sub) { const n = Math.floor(clamp((t - 0.16) * 42, 0, S.sub.length)); txt(S.sub.slice(0, n), W / 2 + ox * 0.8, cy + bh / 2 + 30, S.small ? 15 : 20, col, 'center', FONT_D, fa, 5); }
    if (t < 0.08) { ctx.fillStyle = `rgba(255,255,255,${(1 - t / 0.08) * 0.5})`; ctx.fillRect(0, 0, W, H); }
  },
};
// ---------- name slams for robots and monsters ----------
const EPITHET = { carapex: 'THE ARMORED TIDE', voltmaw: 'THE STORM THAT EATS', ripjaw: 'TERROR OF THE SHOALS', stormwing: 'REAVER OF THE SKY', tethrax: 'THE GRASPER OF THE DEEP', hadal: 'THE HEART OF THE RIFT' };
function slamMonster(K, o = {}) { const d = K.def; CFX.slam(Object.assign({ title: d.name, tag: 'THREAT CLASS ' + d.cls, sub: EPITHET[d.id] || '', col: d.blood || '#ff5a5a', side: 'right', dur: 1.75, freeze: 1.35, y: H * 0.28 }, o)); } // upper third: the face stays in view
function slamMech(M, o = {}) { const md = M.d || MECHS[M.id] || MECHS.aegis; CFX.slam(Object.assign({ title: md.name, tag: 'TIDEBREAKER  ·  ' + (md.role || ''), sub: 'PILOTS  ' + (Run.pilot || M.name || 'PILOT') + '  +  ' + (md.copilot || 'ECHO'), col: (M.cols && M.cols.glow) || '#3ad7ff', side: 'left', dur: 1.75, freeze: 1.35, y: H * 0.7 }, o)); } // lower third: the hero stays in view
function eyeFlare(E, col, life = 1.6, size = 0.8) { CFX.flare({ p: () => cineHead(E, 10), col: col || '#9fe8ff', life, size, star: true }); }
// ---------- online: the host's screen effects reach friends' screens; CFX.mine() keeps one to this screen only ----------
CFX.mine = function (fn) { const N = typeof NET !== 'undefined' ? NET : null, m = N && N.mute; if (N) N.mute = true; try { fn(); } finally { if (N) N.mute = m; } };
if (typeof NET !== 'undefined') for (const k of ['impact', 'freeze', 'zoom', 'speed', 'whip', 'flash', 'slam']) {
  const fn = CFX[k];
  CFX[k] = function (...a) { if (NET.seatOnly !== undefined) { NET.ev.push(['x', k, JSON.stringify(a), NET.seatOnly]); return; } // meant for one friend's screen only: send it, don't show it here
    const rec = NET.rec && !NET.mute, m = NET.mute; if (rec) { NET.ev.push(['x', k, JSON.stringify(a)]); NET.mute = true; } try { return fn.apply(CFX, a); } finally { NET.mute = m; } }; // (its own sounds ride along inside it)
}
// screen effects that belong to one fighter's pilot (blinded, a hard landing, a harpoon hit): on this screen if that fighter
// is mine; when I host, sent to that friend's screen alone; otherwise nobody's
CFX.forSeat = function (E, fn) {
  if (typeof F !== 'undefined' && F && E === F.me) { CFX.mine(fn); return; }
  const N = typeof NET !== 'undefined' ? NET : null; if (!N || !N.rec || N.mute || !E || typeof E.seat !== 'number') return;
  N.seatOnly = E.seat; try { fn(); } finally { N.seatOnly = undefined; }
};
