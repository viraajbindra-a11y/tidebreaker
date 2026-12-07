// ===================== 07 BOSSES A: Carapex, Voltmaw, Ripjaw =====================
SFX.growl = (t, p = 1) => { Sound.noise(t, 0.45, 0.22, 'bandpass', 300 * p, 160 * p, 2, null, 0.04); Sound.osc('sawtooth', 70 * p, 55 * p, t, 0.4, 0.08); };
function stdMove(o) {
  return Object.assign({ w: 1, cd: 2 }, o, {
    run(K, t, dt) {
      const tl = K.T(o.tele), ta = o.act, tr = o.rec;
      if (t < tl) { K.telegraph(Math.min(1, t / tl * 1.3), o.unblock, o.label); if (!K.mem.m.cue) { K.mem.m.cue = 1; Sound.play(o.unblock ? 'alarm' : 'growl', K.def.pitch || 1); } o.pose(K, 'tele', t / tl, dt); }
      else if (t < tl + ta) { if (!K.mem.m.act) { K.mem.m.act = 1; Sound.play('whoosh', 0.6); o.onAct && o.onAct(K); } o.pose(K, 'act', (t - tl) / ta, dt); const b = o.box && o.box(K); if (b) K.strike(b, Object.assign({ blockable: !o.unblock }, o.atk)); }
      else if (t < tl + ta + tr) { o.pose(K, 'rec', (t - tl - ta) / tr, dt); if (o.onRec && !K.mem.m.rec) { K.mem.m.rec = 1; o.onRec(K); } }
      else { o.onEnd && o.onEnd(K); return true; }
    }
  });
}
function stdEmerge(K, dt) {
  const t = K.st, h = K.def.height + 60;
  if (!K.mem.e0) { K.mem.e0 = 1; K.yOff = h; FX.splash(K.x, 70, 2.4); Sound.play('splash', 2.5); Cam.shake(0.5); }
  K.yOff = h * (1 - easeOut(clamp((t - 0.2) / 2.0, 0, 1)));
  if (t < 2.2 && chance(0.6)) FX.splash(K.x + rand(-140, 140), 3, 1);
  if (t > 2.3 && !K.mem.e1) { K.mem.e1 = 1; K.roar(1.3); }
  if (t > 3.9) { K.set('idle'); K.aiT = 0.9; K.mem.e0 = K.mem.e1 = 0; }
}
const D = (K, key, v, k, dt) => { K.a[key] = damp(K.a[key], v, k, dt); };
// universal counter: monsters shove you away if you mash punches without a break
const SHOVE = stdMove({ id: 'shove', range: [-999, 9999], cd: 0, tele: 0.34, act: 0.16, rec: 0.45, atk: { dmg: 6, kb: 420, stun: 0.45 },
  pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.2 : 1, 14, dt); D(K, 'lean', ph === 'tele' ? -0.18 : ph === 'act' ? 0.28 : 0, 16, dt); },
  onAct(K) { FX.shock(K.x + K.face * 140, GROUND - 200, 220, '#ffffff'); Sound.play('roar', 0.35, (K.def.pitch || 1) * 1.3); Cam.shake(0.3); },
  box: K => K.box(-20, 320, -420, 0) });

// ---------------- CARAPEX: armored crab titan ----------------
function crabClaw(sx, sy, ext, upv, pinch, size, c, far) {
  const main = far ? c.dark : c.main, dark = far ? '#120606' : c.dark, light = far ? c.main : c.light;
  const A1 = lerp(1.05, 1.62, clamp(ext, -0.5, 1.4)) + upv * 1.5, A2 = A1 + lerp(1.0, 0.05, clamp(ext, 0, 1)) - upv * 0.3;
  const [ex, ey] = plate(sx, sy, A1, 78 * size, 44 * size, 36 * size, main, light, dark);
  const [wx, wy] = plate(ex, ey, A2, 70 * size, 40 * size, 46 * size, main, light, dark);
  ctx.save(); ctx.translate(wx, wy); ctx.rotate(Math.PI / 2 - A2); ctx.scale(size, size);
  blob([-10, -30, 50, -44, 120, -30, 150, -2, 104, -8, 46, 6, -6, 20], main, dark);
  blob([10, -34, 60, -40, 110, -28, 70, -24], light);
  ctx.save(); ctx.translate(20, 8); ctx.rotate((1 - pinch) * 0.75);
  blob([-14, -2, 50, 6, 104, 14, 120, 34, 70, 30, 10, 26], far ? '#2a0f0c' : c.belly, dark);
  ctx.restore();
  teeth(60, -6, 130, -4, 5, 10, 1, '#f4e2c0');
  ctx.restore();
}
const CARAPEX = {
  id: 'carapex', name: 'CARAPEX', cls: 'II', hp: 630, poise: 88, halfW: 150, height: 300, speed: 80, prefer: [20, 150], pitch: 0.85,
  blood: '#ffa63a', env: 'harbor', cols: { main: '#7a2e24', dark: '#3a120e', light: '#b85a3e', belly: '#e0b48a', glow: '#ffa63a' },
  intel: 'Armored crustacean. Its SHELL blocks most damage: break its guard with a fully charged ROCKET PUNCH. When it rears up, back away, then punish the exposed belly.',
  anim: { clawN: 0, clawF: 0, upN: 0, upF: 0, pinch: 1, rear: 0, shell: 0 },
  emerge: stdEmerge,
  teleSpot: K => [150, -150],
  hurt: K => [{ x: K.x - 160, y: GROUND - 300 + K.yOff - K.a.rear * 60, w: 320, h: 260 }],
  armorMult(K, atk) { if (K.mem.shell) { FX.sparks(K.x + K.face * 120, GROUND - 200, 6, 0, '#ffe0a0', 6); return 0.15; } if (K.mem.exposed) return 1.6; return 1; },
  draw(K, a) {
    const c = this.cols, wk = a.ph * 3 + K.x * 0.03;
    for (let i = 0; i < 3; i++) { const lx = -120 + i * 80, sw = Math.sin(wk + i * 1.7) * 0.22; const [kx, ky] = seg(lx, -120, -0.35 + sw - i * 0.1, 70, 26, 20, c.dark); seg(kx, ky, 0.25 + sw, 80, 20, 8, c.dark); }
    ctx.save(); ctx.translate(-130, -70); ctx.rotate(-a.rear * 0.42 + a.lean * 0.5); ctx.translate(130, 70);
    const sh = a.shell, b = a.breathe * 3;
    crabClaw(110, -160 + sh * 40, a.clawF, a.upF, a.pinch, 0.95, c, true);
    if (a.rear > 0.05) blob([-150, -70, -60, -40, 100, -40, 170, -100, 120, -140, -100, -120], c.belly, c.dark);
    blob([-185, -70 + sh * 20, -180, -190 + b, -112, -278 + b, 0, -306 + b + sh * 20, 104, -276 + b + sh * 25, 166, -190 + sh * 30, 156, -92, 40, -62], c.main, c.dark, 4);
    blob([-150, -150 + b, -96, -248 + b, 0, -280 + b + sh * 20, 90, -252 + b + sh * 25, 40, -220, -60, -200], c.light);
    ctx.fillStyle = c.dark; for (let i = 0; i < 7; i++) { const x = -150 + i * 46, y = -246 + Math.abs(i - 3) * 16 + b; poly([x - 12, y + 18, x, y - 30 - (i % 2) * 14, x + 12, y + 18], c.dark); }
    for (let i = 0; i < 9; i++) circ(-140 + i * 30 + (i % 3) * 6, -110 - (i % 4) * 22, 6 + (i % 3) * 2, '#c9b8a0', c.dark);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c.glow, 0.5 + 0.3 * Math.sin(a.ph * 3)); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-120, -200); ctx.lineTo(-80, -170); ctx.lineTo(-40, -190); ctx.lineTo(10, -150); ctx.moveTo(-60, -240); ctx.lineTo(-20, -215); ctx.stroke(); ctx.restore();
    // face & mandibles
    blob([120, -170, 176, -150, 186, -110, 150, -84, 110, -100], c.belly, c.dark);
    ctx.save(); ctx.translate(170, -110); ctx.rotate(a.jaw * 0.5); poly([0, 0, 30, -10, 36, 10, 6, 14], c.dark); ctx.restore();
    ctx.save(); ctx.translate(170, -124); ctx.rotate(-a.jaw * 0.4); poly([0, 0, 32, -14, 34, 4, 4, 8], c.dark); ctx.restore();
    if (a.jaw > 0.3) glowDot(186, -116, 30 * a.jaw, c.glow, a.jaw);
    // eye stalks
    for (const [ex, ox] of [[70, 0], [100, 14]]) { const ey = -290 - sh * 30 + b + Math.sin(a.ph * 2 + ox) * 4; seg(ex, -250 + b, Math.PI - 0.15, 50 - sh * 20, 12, 9, c.dark); eye(ex + 8, ey, 9, c.glow); }
    for (let i = 0; i < 2; i++) { const lx = -40 + i * 90, sw = Math.sin(wk + i * 2.3 + 1) * 0.25; const [kx, ky] = seg(lx, -80, 0.4 + sw, 60, 30, 22, c.main, c.dark); seg(kx, ky, -0.1 + sw, 70, 22, 8, c.main, c.dark); }
    crabClaw(140, -150 + sh * 40, a.clawN, a.upN, a.pinch, 1.12, c, false);
    ctx.restore();
  },
  moves: [
    stdMove({ id: 'snap', range: [-80, 150], w: 3, cd: 1.1, tele: 0.55, act: 0.14, rec: 0.45, atk: { dmg: 9, kb: 170 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'clawN', -0.45, 10, dt); D(K, 'pinch', 0, 12, dt); D(K, 'lean', -0.08, 8, dt); } else if (ph === 'act') { D(K, 'clawN', 1.25, 30, dt); K.a.pinch = u > 0.5 ? 1 : 0; D(K, 'lean', 0.12, 20, dt); K.vx = K.face * 140; } else { D(K, 'clawN', 0, 6, dt); D(K, 'pinch', 1, 6, dt); D(K, 'lean', 0, 6, dt); } },
      box: K => K.box(60, 320, -270, -110) }),
    stdMove({ id: 'sweep', range: [-80, 190], w: 2, cd: 2.2, tele: 0.75, act: 0.2, rec: 0.55, atk: { dmg: 13, kb: 280 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 0.9, 8, dt); D(K, 'clawN', 0.4, 8, dt); D(K, 'lean', -0.12, 6, dt); } else if (ph === 'act') { D(K, 'upN', -0.2, 26, dt); D(K, 'clawN', 1.2, 26, dt); D(K, 'lean', 0.18, 20, dt); } else { D(K, 'upN', 0, 6, dt); D(K, 'clawN', 0, 6, dt); D(K, 'lean', 0, 6, dt); } },
      box: K => K.box(20, 340, -320, -60) }),
    stdMove({ id: 'slam', range: [-80, 210], w: 2, cd: 4.5, tele: 1.0, act: 0.18, rec: 1.25, unblock: true, label: 'DODGE!', atk: { dmg: 18, kb: 420, down: true },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'rear', 1, 4, dt); D(K, 'upN', 1.3, 5, dt); D(K, 'upF', 1.3, 5, dt); D(K, 'jaw', 1, 5, dt); } else if (ph === 'act') { D(K, 'rear', -0.15, 30, dt); D(K, 'upN', -0.3, 30, dt); D(K, 'upF', -0.3, 30, dt); } else { D(K, 'rear', 0, 2, dt); D(K, 'upN', 0, 3, dt); D(K, 'upF', 0, 3, dt); D(K, 'jaw', 0.2, 4, dt); } },
      onAct(K) { setTimeout(() => { if (!F || F.kaiju !== K) return; FX.splash(K.x + K.face * 170, 70, 2.2); Sound.play('boom', 1.2); Sound.play('splash', 2); Cam.shake(0.7); if (K.phase >= 2) F.spawnWave(K, 1); }, 90); },
      onRec(K) { K.mem.exposed = true; F.radio('cmd', 'exposed'); }, onEnd(K) { K.mem.exposed = false; },
      box: K => K.box(-60, 340, -240, 0) }),
    stdMove({ id: 'bubbles', range: [140, 2000], w: 2, cd: 2.6, tele: 0.55, act: 0.4, rec: 0.5, atk: {},
      pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0 : 1, 10, dt); D(K, 'lean', ph === 'act' ? 0.1 : -0.05, 8, dt); if (ph === 'act' && Math.floor(u * (K.phase > 1 ? 5 : 3)) >= (K.mem.m.n || 0)) { K.mem.m.n = (K.mem.m.n || 0) + 1; const d = Math.abs(F.mech.x - K.x); F.projs.push({ own: 'kaiju', kind: 'glob', x: K.x + K.face * 180, y: GROUND - 120 + K.yOff, vx: K.face * d * rand(0.85, 1.15), vy: -560, g: 560, r: 22, dmg: 6, kb: 120, blockable: true, life: 3, col: '#ffd9a0' }); Sound.play('splash', 0.3); } } }),
    { id: 'shell', range: [-80, 320], w: 1.5, cd: 7, when: (K, d) => F.mech.state !== 'idle' || chance(0.4),
      run(K, t, dt) { K.mem.shell = t < 1.7; D(K, 'shell', t < 1.7 ? 1 : 0, 8, dt); D(K, 'clawN', -0.2, 6, dt); if (t < 0.1 && !K.mem.m.s) { K.mem.m.s = 1; F.radio('cmd', 'shell'); Sound.play('clang', 0.5); } if (t > 1.9) { K.mem.shell = false; return true; } }, rest: 0.2 },
    { id: 'charge', range: [240, 2000], w: 2, cd: 4, phase: 2,
      run(K, t, dt) { const tl = K.T(0.65); if (t < tl) { K.telegraph(t / tl); D(K, 'lean', 0.2, 8, dt); D(K, 'clawN', 0.6, 8, dt); if (!K.mem.m.c) { K.mem.m.c = 1; Sound.play('growl', 0.8); } K.vx = 0; return; }
        if (t < tl + 1.0 && !K.struck && Math.abs(K.x - F.mech.x) > K.halfW) { K.vx = K.face * 720; if (chance(0.5)) FX.splash(K.x, 4, 0.8); K.strike(K.box(0, 210, -260, -40), { dmg: 12, kb: 330, blockable: true }); return; }
        K.vx = approach(K.vx, 0, 2400 * dt); D(K, 'lean', 0, 6, dt); D(K, 'clawN', 0, 6, dt); return t > tl + 1.5; } },
    stdMove({ id: 'grab', range: [-80, 170], w: 2, cd: 6, phase: 3, tele: 0.75, act: 0.2, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 16, grabLen: 2.0 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'clawN', -0.3, 8, dt); D(K, 'pinch', 0, 10, dt); } else if (ph === 'act') { D(K, 'clawN', 1.3, 30, dt); K.vx = K.face * 260; } else { D(K, 'clawN', 0, 5, dt); D(K, 'pinch', 1, 5, dt); } },
      box: K => K.box(60, 330, -300, -100) }),
  ],
  grabAnim(K, dt) { D(K, 'clawN', 1.0, 10, dt); K.a.pinch = 1; D(K, 'upN', 0.5 + Math.sin(K.mt * 9) * 0.1, 8, dt); F.mech.x = K.x + K.face * (K.halfW + F.mech.halfW + 40); },
  onPhase(K, p) { K.maxPoise = this.poise * (p >= 3 ? 1.3 : 1.15); },
};

// ---------------- VOLTMAW: storm serpent ----------------
const VOLTMAW = {
  id: 'voltmaw', name: 'VOLTMAW', cls: 'III', hp: 740, poise: 95, halfW: 120, height: 400, speed: 95, prefer: [60, 260], pitch: 1.25,
  blood: '#5ff3ff', env: 'storm', cols: { main: '#1d2b4a', dark: '#0a1022', light: '#3e5f8f', belly: '#86a9c9', glow: '#5ff3ff' },
  intel: 'Electric serpent. RED warnings mean you cannot block: dash out of the glowing rings, and back away when its body crackles.',
  anim: { hx: 0, hy: 0, charge: 0, coil: 0 },
  emerge: stdEmerge, teleSpot: K => [120 + K.a.hx, -330 + K.a.hy],
  hurt: K => [{ x: K.x - 110, y: GROUND - 300 + K.yOff, w: 220, h: 260 }, { x: K.x + K.face * (100 + K.a.hx) - 80, y: GROUND - 400 + K.a.hy + K.yOff, w: 160, h: 130 }],
  spine(K, a) {
    const pts = [], N = 14, hx = 110 + a.hx, hy = -320 + a.hy;
    for (let i = 0; i <= N; i++) { const t = i / N, s = Math.sin(t * 3.2 + a.ph * 1.6) * 34 * (1 - t) * (1 + a.coil);
      pts.push([lerp(-150, hx - 30, t) + s + Math.sin(t * Math.PI) * -90 * (1 + a.coil * 0.6), lerp(40, hy + 10, Math.pow(t, 0.9)), lerp(78, 40, t)]); }
    return pts;
  },
  draw(K, a) {
    const c = this.cols, pts = this.spine(K, a);
    const tail = tailPath(-150, 10, Math.PI + 0.3, 200, 50, 8, a.ph * 2, 0.5); drawSpine(tail, c.dark);
    ctx.fillStyle = c.dark; for (let i = 3; i < pts.length - 2; i++) { const p = pts[i]; poly([p[0] - 18, p[1] - p[2] * 0.6, p[0] - 52 - Math.sin(a.ph * 4 + i) * 6, p[1] - 6, p[0] - 10, p[1] + 14], c.dark); }
    drawSpine(pts, c.main, c.dark);
    const belly = pts.map(p => [p[0] + p[2] * 0.35, p[1] + 4, p[2] * 0.38]); drawSpine(belly, c.belly);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < pts.length - 1; i += 1) { const p = pts[i], pu = 0.45 + 0.35 * Math.sin(a.ph * 5 - i * 0.8) + a.charge * 0.6; ctx.fillStyle = hexA(c.glow, Math.min(1, pu)); ctx.beginPath(); ctx.arc(p[0] - p[2] * 0.25, p[1], 5 + a.charge * 4, 0, TAU); ctx.fill(); }
    if (a.charge > 0.2) { ctx.strokeStyle = hexA('#cffcff', a.charge); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 5; k++) { const p = pick(pts); ctx.moveTo(p[0], p[1]); for (let j = 0; j < 4; j++) ctx.lineTo(p[0] + rand(-90, 90), p[1] + rand(-90, 90)); } ctx.stroke(); }
    ctx.restore();
    // forelimbs
    const n = pts[6]; seg(n[0] + 20, n[1] + 10, 0.9 + Math.sin(a.ph * 3) * 0.2, 50, 16, 10, c.light, c.dark);
    // head
    const h = pts[pts.length - 1]; ctx.save(); ctx.translate(h[0] + 10, h[1]); ctx.rotate(a.head * 0.4 - a.hy * 0.002);
    blob([-40, -30, 20, -52, 100, -40, 150, -16, 120, -2, 40, 4, -30, 20], c.main, c.dark);
    poly([-20, -40, -70, -80, 0, -48], c.light); poly([10, -48, -20, -100, 40, -50], c.light);
    teeth(40, 0, 140, -10, 7, 12, 1);
    ctx.save(); ctx.translate(-10, 8); ctx.rotate(a.jaw * 0.6); blob([-20, -6, 60, 0, 130, 4, 120, 26, 40, 30, -16, 20], c.belly, c.dark); teeth(30, 0, 120, 4, 6, 12, -1); ctx.restore();
    if (a.jaw > 0.2 || a.charge > 0.2) glowDot(100, 8, 40 + 60 * a.charge, c.glow, Math.max(a.jaw, a.charge));
    eye(70, -30, 9, c.glow); eye(40, -34, 6, c.glow, 0.7);
    ctx.restore();
  },
  passive(K, dt) { if (K.state !== 'move') { D(K, 'hx', 0, 4, dt); D(K, 'hy', Math.sin(K.a.ph * 1.3) * 10, 4, dt); D(K, 'charge', 0, 3, dt); D(K, 'jaw', 0.1, 4, dt); D(K, 'coil', 0, 3, dt); } if (K.phase >= 2 && chance(dt * 0.6)) FX.sparks(K.x + rand(-100, 100), GROUND - rand(100, 350) + K.yOff, 5, rand(TAU), '#9ff', 5); },
  moves: [
    stdMove({ id: 'bite', range: [-80, 240], w: 3, cd: 1.3, tele: 0.5, act: 0.16, rec: 0.5, atk: { dmg: 12, kb: 230 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'hx', -70, 8, dt); D(K, 'hy', -30, 8, dt); D(K, 'jaw', 1, 10, dt); } else if (ph === 'act') { D(K, 'hx', 200, 30, dt); D(K, 'hy', 60, 30, dt); if (u > 0.7) K.a.jaw = 0; } else { D(K, 'hx', 0, 5, dt); D(K, 'hy', 0, 5, dt); } },
      box: K => K.box(140 + K.a.hx * 0.5, 380, -360, -170) }),
    stdMove({ id: 'lash', range: [-80, 270], w: 2, cd: 2, tele: 0.6, act: 0.18, rec: 0.5, atk: { dmg: 10, kb: 260 },
      pose(K, ph, u, dt) { D(K, 'coil', ph === 'tele' ? -0.6 : ph === 'act' ? 0.9 : 0, ph === 'act' ? 30 : 7, dt); D(K, 'hx', ph === 'act' ? 80 : 0, 10, dt); },
      onAct(K) { FX.splash(K.x + K.face * 150, 20, 1.2); }, box: K => K.box(0, 330, -220, -20) }),
    stdMove({ id: 'bolt', range: [120, 2000], w: 2.5, cd: 2.2, tele: 0.55, act: 0.5, rec: 0.4, atk: {},
      pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.1 : 1, 10, dt); D(K, 'charge', ph === 'tele' ? 1 : 0.2, 8, dt); D(K, 'hy', -40, 6, dt);
        if (ph === 'act') { const n = K.phase >= 3 ? 3 : K.phase >= 2 ? 2 : 1; if (Math.floor(u * n) >= (K.mem.m.n || 0) && (K.mem.m.n || 0) < n) { K.mem.m.n = (K.mem.m.n || 0) + 1; F.projs.push({ own: 'kaiju', kind: 'orb', x: K.x + K.face * 220, y: GROUND - 330 + K.a.hy + K.yOff, vx: K.face * 640, vy: 60, home: 0.6, r: 26, dmg: 10, kb: 160, blockable: true, life: 3, col: '#5ff3ff' }); Sound.play('zap'); } } } }),
    { id: 'strike', range: [-80, 2000], w: 2, cd: 4,
      run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; K.roar(0.5, 1.6); const n = K.phase >= 3 ? 3 : K.phase >= 2 ? 2 : 1; for (let i = 0; i < n; i++) F.hazard({ kind: 'strike', x: F.mech.x + (i === 0 ? 0 : (i % 2 ? 1 : -1) * 240) + F.mech.vx * 0.3, w: 85, warn: K.T(1.05) + i * 0.35, dmg: 14, stun: 0.7, col: '#9ff' }); }
        D(K, 'charge', 1, 6, dt); D(K, 'hy', -70, 5, dt); D(K, 'jaw', 0.8, 6, dt); K.telegraph(0.5, true, 'DODGE!'); return t > 1.6; }, rest: 0.6 },
    stdMove({ id: 'nova', range: [-80, 170], w: 2, cd: 5, tele: 1.05, act: 0.25, rec: 0.7, unblock: true, label: 'BACK OFF!', atk: { dmg: 20, kb: 400, down: true },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'charge', 1, 4, dt); D(K, 'coil', 0.5, 4, dt); if (chance(0.3)) Sound.play('zap'); } else if (ph === 'act') { K.a.charge = 1.5; } else D(K, 'charge', 0, 4, dt); },
      onAct(K) { FX.shock(K.x, GROUND - 200, 340, '#9ff'); FX.flash(K.x, GROUND - 220, 300, '#9ff'); FX.sparks(K.x, GROUND - 220, 40, 0, '#cff', 14); Sound.play('zap'); Sound.play('boom', 0.6); Cam.shake(0.5); World.flash = 0.6; },
      box: K => K.box(-260, 300, -460, 0) }),
  ],
  onPhase(K, p) { World.env = Object.assign({}, World.env, { bolts: 2.4 + p }); },
};

// ---------------- RIPJAW: shark brute ----------------
const RIPJAW = {
  id: 'ripjaw', name: 'RIPJAW', cls: 'III', hp: 800, poise: 92, halfW: 125, height: 340, speed: 125, prefer: [20, 170], pitch: 1.05,
  blood: '#7dff5a', env: 'fog', cols: { main: '#53646f', dark: '#222c33', light: '#8a9ea8', belly: '#d6dccf', glow: '#7dff5a' },
  intel: 'Fast brawler that hunts from below. When it dives, watch the fin. Dash away when the red ring appears, then punish while it is exposed.',
  anim: { pN: 0, pF: 0, dive: 0, crouch: 0 },
  emerge: stdEmerge, teleSpot: K => [150, -250],
  hurt: K => K.a.dive > 0.5 ? [] : [{ x: K.x - 120, y: GROUND - 340 + K.yOff, w: 240, h: 300 }],
  immune: (K) => K.a.dive > 0.5,
  armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
  draw(K, a) {
    const c = this.cols, cr = a.crouch * 30, br = a.breathe * 3, wk = Math.sin(a.walk * 3);
    seg(-60, -150 + cr, 0.3 + wk * 0.3, 90, 60, 44, c.dark); seg(20, -150 + cr, -0.1 - wk * 0.3, 90, 60, 44, c.main, c.dark);
    const tail = tailPath(-110, -140 + cr, Math.PI - 0.3, 170, 46, 7, a.ph * 2.5, 0.35); drawSpine(tail, c.main, c.dark);
    ctx.save(); ctx.translate(0, -150 + cr); ctx.rotate(a.lean * 0.6);
    // far arm
    const armP = (sx, sy, p, far) => { const A1 = lerp(0.5, 1.7, clamp(p, -0.6, 1.4)), [ex, ey] = plate(sx, sy, A1, 100, 58, 46, far ? c.dark : c.main, far ? c.main : c.light, c.dark); const [hx, hy] = plate(ex, ey, A1 - lerp(0.7, 0, clamp(p, 0, 1)), 96, 50, 64, far ? c.dark : c.main, far ? c.main : c.light, c.dark); ctx.save(); ctx.translate(hx, hy); for (let i = 0; i < 3; i++) poly([-20 + i * 16, 0, -12 + i * 16, 34, -4 + i * 16, 2], far ? '#ccc' : '#f0eadc'); ctx.restore(); };
    armP(40, -150, a.pF, true);
    blob([-110, -40, -120, -150 + br, -60, -230 + br, 30, -250 + br, 110, -200, 130, -110, 80, -20, -20, 0], c.main, c.dark, 4);
    blob([0, -40, 40, -150, 110, -170, 120, -100, 70, -30], c.belly);
    poly([-40, -230 + br, -10, -330 - a.dive * 0, 30, -238 + br], c.main, c.dark, 3);
    // head
    ctx.save(); ctx.translate(100, -200 + br); ctx.rotate(a.head * 0.5);
    blob([-30, -30, 60, -50, 150, -20, 160, 10, 80, 16, -20, 20], c.main, c.dark);
    blob([20, 0, 150, 0, 150, 12, 30, 18], c.belly);
    ctx.save(); ctx.translate(10, 16); ctx.rotate(a.jaw * 0.55); blob([-10, -6, 120, -8, 140, 14, 100, 34, 0, 30], c.belly, c.dark); teeth(20, -4, 130, -6, 8, 14, -1); ctx.restore();
    teeth(30, 12, 150, 6, 9, 15, 1);
    eye(110, -18, 6, '#fff9c0');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c.glow, 0.6 + 0.3 * Math.sin(a.ph * 4)); ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6 + i * 14, -12); ctx.lineTo(-14 + i * 14, 14); ctx.stroke(); } ctx.restore();
    ctx.restore();
    armP(60, -140, a.pN, false);
    ctx.restore();
  },
  passive(K, dt) { if (K.state !== 'move') { D(K, 'pN', 0, 6, dt); D(K, 'pF', 0, 6, dt); D(K, 'crouch', 0, 5, dt); D(K, 'jaw', 0.15, 5, dt); D(K, 'lean', 0.1, 4, dt); } },
  moves: [
    stdMove({ id: 'hook', range: [-80, 200], w: 3, cd: 1.4, tele: 0.45, act: 0.15, rec: 0.42, atk: { dmg: 12, kb: 210 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'pN', -0.6, 10, dt); D(K, 'lean', -0.1, 8, dt); } else if (ph === 'act') { D(K, 'pN', 1.3, 32, dt); D(K, 'lean', 0.3, 24, dt); K.vx = K.face * 160; } else { D(K, 'pN', 0, 6, dt); D(K, 'lean', 0.1, 6, dt); } },
      box: K => K.box(40, 290, -340, -140) }),
    { id: 'flurry', range: [-80, 180], w: 2, cd: 3.4,
      run(K, t, dt) { const tl = K.T(0.5), gap = K.T(0.36); if (t < tl) { K.telegraph(t / tl); D(K, 'pF', -0.5, 10, dt); D(K, 'jaw', 0.6, 8, dt); if (!K.mem.m.c) { K.mem.m.c = 1; Sound.play('growl', 1.1); } return; }
        const i = Math.floor((t - tl) / gap), u = ((t - tl) % gap) / gap; if (i > 2) { D(K, 'pN', 0, 6, dt); D(K, 'pF', 0, 6, dt); return t > tl + gap * 3 + 0.5; }
        if (i !== K.mem.m.i) { K.mem.m.i = i; K.struck = false; }
        const key = i === 1 ? 'pF' : 'pN';
        if (u < 0.42) { K.telegraph(1); D(K, key, -0.45, 20, dt); if (!K.mem.m['w' + i] && u > 0.3) { K.mem.m['w' + i] = 1; Sound.play('whoosh', 0.8); } }
        else { D(K, key, 1.3, 34, dt); K.vx = K.face * 120; if (u < 0.78) K.strike(K.box(30, 270, -340, -130), { dmg: i === 2 ? 11 : 7, kb: i === 2 ? 260 : 90, blockable: true, stun: 0.3 }); }
        D(K, 'jaw', i === 2 ? 1 : 0.4, 20, dt); } },
    { id: 'pounce', range: [170, 2000], w: 2, cd: 3.5,
      run(K, t, dt) { const tl = K.T(0.6), air = 0.6; if (t < tl) { K.telegraph(t / tl); D(K, 'crouch', 1, 8, dt); K.vx = 0; if (!K.mem.m.c) { K.mem.m.c = 1; Sound.play('growl', 1); K.mem.m.tx = F.mech.x; } return; }
        if (t < tl + air) { const u = (t - tl) / air; if (!K.mem.m.j) { K.mem.m.j = 1; K.mem.m.x0 = K.x; FX.splash(K.x, 30, 1.4); Sound.play('splash', 1); } K.x = lerp(K.mem.m.x0, K.mem.m.tx - K.face * (K.halfW + 40), easeInOut(u)); K.vx = 0; K.yOff = -Math.sin(u * Math.PI) * 260; D(K, 'crouch', -0.4, 10, dt); D(K, 'pN', 1, 10, dt); D(K, 'pF', 1, 10, dt); if (u > 0.6) K.strike(K.box(-40, 240, -360, 0), { dmg: 16, kb: 340, blockable: true, down: true }); return; }
        if (!K.mem.m.l) { K.mem.m.l = 1; K.yOff = 0; FX.splash(K.x, 60, 2); Sound.play('boom', 0.8); Cam.shake(0.5); }
        D(K, 'crouch', 0, 5, dt); D(K, 'pN', 0, 5, dt); D(K, 'pF', 0, 5, dt); return t > tl + air + 0.6; } },
    { id: 'dive', range: [-80, 2000], w: 1.6, cd: 9,
      run(K, t, dt) { const m = K.mem.m; if (!m.ph) { m.ph = 'down'; m.t0 = t; FX.splash(K.x, 50, 2); Sound.play('splash', 2); F.radio('cmd', 'dive'); }
        if (m.ph === 'down') { D(K, 'dive', 1, 5, dt); K.yOff = K.a.dive * 255; if (t > 0.7) { m.ph = 'stalk'; m.t0 = t; } return; }
        if (m.ph === 'stalk') { const dx = F.mech.x - K.x; K.face = sign(dx); K.vx = K.face * 420; if (chance(0.4)) FX.splash(K.x + K.face * 40, 2, 0.5); if (Math.abs(dx) < 40 || t - m.t0 > 2.4) { m.ph = 'mark'; m.t0 = t; K.vx = 0; F.hazard({ kind: 'ring', x: K.x, w: 120, warn: K.T(0.95), dmg: 0, col: '#ff3344', silent: true }); Sound.play('alarm'); } return; }
        if (m.ph === 'mark') { K.telegraph(1, true, 'DODGE!'); if (chance(0.5)) FX.splash(K.x + rand(-60, 60), 2, 0.6); if (t - m.t0 > K.T(0.95)) { m.ph = 'up'; m.t0 = t; K.struck = false; FX.splash(K.x, 90, 2.6); Sound.play('splash', 2.6); Sound.play('roar', 0.8, 1.2); Cam.shake(0.8); } return; }
        if (m.ph === 'up') { const u = (t - m.t0) / 0.28; D(K, 'dive', 0, 20, dt); K.yOff = Math.max(-60, 255 * (1 - u * 1.2)); D(K, 'jaw', 1, 20, dt); D(K, 'pN', 1.4, 20, dt); K.strike(K.box(-130, 150, -420, 0), { dmg: 16, kb: 380, blockable: false, down: true }); if (u >= 1) { m.ph = 'rec'; m.t0 = t; K.mem.exposed = true; } return; }
        K.yOff = damp(K.yOff, 0, 6, dt); D(K, 'jaw', 0.3, 4, dt); D(K, 'pN', 0, 4, dt); D(K, 'lean', -0.2, 4, dt); if (t - m.t0 > 1.15) { K.mem.exposed = false; K.yOff = 0; return true; } } },
    stdMove({ id: 'bitegrab', range: [-80, 170], w: 2, cd: 6, phase: 3, tele: 0.7, act: 0.22, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 18, grabLen: 2.2 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'jaw', 1, 8, dt); D(K, 'lean', -0.2, 6, dt); } else if (ph === 'act') { D(K, 'lean', 0.5, 30, dt); K.vx = K.face * 300; } else { D(K, 'lean', 0.1, 5, dt); D(K, 'jaw', 0.2, 5, dt); } },
      box: K => K.box(80, 300, -330, -150) }),
  ],
  grabAnim(K, dt) { D(K, 'jaw', 0.5 + Math.sin(K.mt * 12) * 0.2, 20, dt); D(K, 'lean', 0.3, 8, dt); F.mech.x = K.x + K.face * (K.halfW + F.mech.halfW + 30); },
};
