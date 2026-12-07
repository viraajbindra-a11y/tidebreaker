// ===================== 08 BOSSES B: Stormwing, Hadal =====================
function wing(sx, sy, spread, flap, c, far) {
  const th = Math.PI + 0.6 - (flap + 1) * 0.75, L = 150 * spread;
  const wx = sx + Math.cos(th) * L, wy = sy + Math.sin(th) * L;
  const tips = [-0.55, 0.05, 0.6].map((o, i) => { const a = th + o * (0.6 + spread * 0.6) + 0.3, l = [150, 200, 150][i] * spread; return [wx + Math.cos(a) * l, wy + Math.sin(a) * l]; });
  const mem = far ? c.dark : c.wing, bone = far ? '#120812' : c.light;
  poly([sx, sy, wx, wy, tips[0][0], tips[0][1], tips[1][0], tips[1][1], tips[2][0], tips[2][1], sx - 60, sy + 90], hexA(mem, far ? 0.95 : 0.9), '#0c050d', 2);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c.glow, far ? 0.25 : 0.55); ctx.lineWidth = 2; ctx.beginPath();
  for (const t of tips) { ctx.moveTo(wx, wy); ctx.quadraticCurveTo((wx + t[0]) / 2 + 10, (wy + t[1]) / 2 + 14, t[0], t[1]); }
  ctx.stroke(); ctx.restore();
  ctx.strokeStyle = bone; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(wx, wy); for (const t of tips) { ctx.moveTo(wx, wy); ctx.lineTo(t[0], t[1]); } ctx.stroke();
  poly([wx, wy, wx + 14, wy - 26, wx + 6, wy + 6], '#e8e0d0');
}
const STORMWING = {
  id: 'stormwing', name: 'STORMWING', cls: 'IV', hp: 860, poise: 96, halfW: 120, height: 360, speed: 105, prefer: [40, 220], pitch: 1.6,
  blood: '#ff5af0', env: 'dusk', flies: true, cols: { main: '#432047', dark: '#170a19', light: '#7a4480', belly: '#d49bbd', glow: '#ff5af0', wing: '#5a2a5e' },
  intel: 'Flying predator. When it takes to the air, SHOOT IT DOWN with your weapon (2 hits) to crash it into the sea. Dash away from dive-bomb markers.',
  anim: { flap: 0, spread: 0.45, fly: 0, tail: 0 },
  emerge: stdEmerge, teleSpot: K => [170, -330],
  hurt: K => [{ x: K.x - 120, y: GROUND - 360 + K.yOff, w: 240, h: 320 }],
  armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
  draw(K, a) {
    const c = this.cols, fl = a.fly, br = a.breathe * 3;
    const legA = fl * 1.2; seg(-30, -170, 0.15 + legA, 90, 34, 24, c.dark); const [kx, ky] = seg(20, -170, -0.1 + legA, 85, 36, 26, c.main, c.dark); seg(kx, ky, 0.4 - legA * 0.5, 80, 24, 14, c.main, c.dark);
    drawSpine(tailPath(-100, -180, Math.PI - 0.2 + Math.sin(a.ph) * 0.1, 230, 34, 9, a.ph * 2.6 + a.tail * 3, 0.5 + a.tail), c.main, c.dark);
    wing(-10, -260 + br, a.spread, a.flap + 0.15, c, true);
    blob([-110, -150, -90, -240 + br, 0, -290 + br, 80, -260 + br, 100, -190, 40, -130], c.main, c.dark, 3);
    blob([-40, -160, 20, -250 + br, 80, -230, 60, -160], c.belly);
    const neck = [[60, -250 + br, 34], [110, -300 + br + a.head * 30, 26], [150, -330 + br + a.head * 50, 22]]; drawSpine(neck, c.main, c.dark);
    ctx.save(); ctx.translate(155, -335 + br + a.head * 50); ctx.rotate(a.head * 0.4);
    blob([-20, -24, 40, -30, 130, -6, 40, 6, -16, 14], c.main, c.dark);
    poly([-10, -20, -90, -60, -6, -8], c.light); poly([0, -26, -60, -90, 16, -26], c.dark);
    ctx.save(); ctx.translate(0, 6); ctx.rotate(a.jaw * 0.6); blob([-10, -4, 110, 2, 60, 14, -6, 12], c.belly, c.dark); ctx.restore();
    teeth(20, 4, 110, 2, 6, 8, 1); eye(50, -14, 6, c.glow);
    if (a.jaw > 0.3) glowDot(70, 4, 40 * a.jaw, c.glow, a.jaw);
    ctx.restore();
    wing(10, -255 + br, a.spread, a.flap, c, false);
  },
  passive(K, dt) {
    const a = K.a;
    if (a.fly > 0.3) { a.flap = Math.sin(a.ph * 7); a.spread = damp(a.spread, 1, 4, dt); if (Math.sin(a.ph * 7) > 0.97) Sound.play('whoosh', 0.35); }
    else { a.flap = damp(a.flap, 0.3 + Math.sin(a.ph * 1.5) * 0.1, 4, dt); if (K.state !== 'move') a.spread = damp(a.spread, 0.45, 3, dt); }
    if (K.state !== 'move') { D(K, 'jaw', 0.1, 4, dt); D(K, 'head', 0, 4, dt); }
  },
  onStagger(K) { if (K.a.fly > 0.2) { K.mem.crash = true; } },
  staggerAnim(K, dt) { if (K.yOff < 0) { K.yOff = Math.min(0, K.yOff + dt * 900); D(K, 'fly', 0, 6, dt); if (K.yOff >= 0 && K.mem.crash) { K.mem.crash = false; FX.splash(K.x, 90, 2.5); Sound.play('splash', 2.5); Sound.play('boom', 1); Cam.shake(0.8); } } },
  moves: [
    stdMove({ id: 'peck', range: [-80, 240], w: 3, cd: 1.1, tele: 0.45, act: 0.14, rec: 0.45, atk: { dmg: 11, kb: 200 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'head', -1, 10, dt); D(K, 'jaw', 1, 10, dt); } else if (ph === 'act') { D(K, 'head', 1.4, 34, dt); K.vx = K.face * 150; if (u > 0.7) K.a.jaw = 0; } else D(K, 'head', 0, 6, dt); },
      box: K => K.box(130, 330, -340, -170) }),
    stdMove({ id: 'wingslash', range: [-80, 250], w: 2, cd: 2.2, tele: 0.65, act: 0.2, rec: 0.5, atk: { dmg: 14, kb: 300 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'spread', 1, 8, dt); D(K, 'flap', -1, 8, dt); } else if (ph === 'act') { D(K, 'flap', 1.2, 30, dt); } else { D(K, 'spread', 0.45, 5, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 160, 20, 1); }, box: K => K.box(0, 330, -380, -60) }),
    stdMove({ id: 'tailspin', range: [-80, 230], w: 2, cd: 2.6, tele: 0.55, act: 0.3, rec: 0.5, atk: { dmg: 12, kb: 260 },
      pose(K, ph, u, dt) { D(K, 'tail', ph === 'act' ? 1.5 : ph === 'tele' ? -0.5 : 0, 12, dt); },
      box: K => K.box(-40, 320, -200, -20) }),
    { id: 'flight', range: [-80, 2000], w: 2, cd: 8,
      run(K, t, dt) {
        const m = K.mem.m, a = K.a;
        if (!m.ph) { m.ph = 'up'; m.t0 = t; m.hits = 0; m.n = 0; Sound.play('roar', 0.8, 1.7); FX.splash(K.x, 60, 2); F.radio('cmd', 'flight'); K.mem.flyHits = 0; }
        const el = t - m.t0;
        if (K.mem.flyHits >= 2) { K.mem.flyHits = 0; K.stagger(2.0); F.radio('pilot', 'shotdown'); return true; }
        if (m.ph === 'up') { D(K, 'fly', 1, 4, dt); K.yOff = -easeOut(el / 0.9) * 250; K.vx = -K.face * 60; if (el > 0.9) { m.ph = 'hover'; m.t0 = t; } return; }
        if (m.ph === 'hover') { K.face = sign(F.mech.x - K.x); K.yOff = -250 + Math.sin(t * 3) * 14; const want = F.mech.x - K.face * 380; K.vx = clamp((want - K.x) * 2, -300, 300);
          if (el > K.T(0.6) && m.n < (K.phase >= 2 ? 3 : 2)) { m.n++; m.ph = m.n === (K.phase >= 2 ? 3 : 2) ? 'divewarn' : 'acid'; m.t0 = t; }
          return; }
        if (m.ph === 'acid') { D(K, 'jaw', 1, 10, dt); K.telegraph(Math.min(1, el / K.T(0.5))); K.vx *= 0.9; K.yOff = -250 + Math.sin(t * 3) * 14;
          if (el > K.T(0.5) && !m.fired) { m.fired = 1; Sound.play('splash', 0.4); for (let i = 0; i < 3 + K.phase; i++) { const tx = F.mech.x + (i - 1.5) * 90, dx = tx - K.x; F.projs.push({ own: 'kaiju', kind: 'glob', x: K.x + K.face * 160, y: GROUND - 330 + K.yOff, vx: dx / 0.9, vy: -100, g: 700, r: 20, dmg: 7, kb: 120, blockable: true, life: 3, col: '#ff8af0' }); } }
          if (el > K.T(0.5) + 0.6) { m.fired = 0; m.ph = 'hover'; m.t0 = t; } return; }
        if (m.ph === 'divewarn') { const tx = F.mech.x; if (!m.mk) { m.mk = 1; m.tx = tx; F.hazard({ kind: 'ring', x: tx, w: 130, warn: K.T(0.95), dmg: 0, col: '#ff3344', silent: true }); Sound.play('alarm'); Sound.play('roar', 0.6, 1.9); }
          K.telegraph(1, true, 'DODGE!'); K.vx = 0; D(K, 'spread', 1.1, 6, dt); if (el > K.T(0.95)) { m.ph = 'dive'; m.t0 = t; m.x0 = K.x; m.y0 = K.yOff; K.struck = false; } return; }
        if (m.ph === 'dive') { const u = Math.min(1, el / 0.32); K.x = lerp(m.x0, m.tx, u); K.yOff = lerp(m.y0, 0, u * u); D(K, 'spread', 0.3, 20, dt); K.strike(K.box(-120, 160, -360, 0), { dmg: 19, kb: 380, blockable: false, down: true });
          if (u >= 1) { m.ph = 'land'; m.t0 = t; FX.splash(K.x, 100, 2.6); Sound.play('boom', 1.2); Sound.play('splash', 2.5); Cam.shake(0.8); K.mem.exposed = true; D(K, 'fly', 0, 30, 1); } return; }
        if (m.ph === 'land') { K.yOff = 0; D(K, 'fly', 0, 8, dt); D(K, 'head', -0.6, 4, dt); if (el > 1.25) { K.mem.exposed = false; return true; } return; }
      }, rest: 0.4 },
  ],
  onDamaged(K, dmg, atk) { if (K.a.fly > 0.5 && atk.kind !== 'punch' && atk.kind !== 'upper') K.mem.flyHits = (K.mem.flyHits || 0) + 1; },
};

// ---------------- HADAL: the abyssal titan (final) ----------------
const HADAL = {
  id: 'hadal', name: 'HADAL', cls: 'V', hp: 920, poise: 130, halfW: 175, height: 520, speed: 70, prefer: [30, 230], pitch: 0.62, phases: [0.66, 0.33],
  blood: '#3a8bff', env: 'rift', cols: { main: '#15202f', dark: '#05090f', light: '#2d4762', belly: '#5d81a3', glow: '#3a8bff', horn: '#c9c1b0' },
  intel: 'The thing from the Rift. PARRY its beam to reflect it. When it charges its final blast, hit it with everything you have before it fires.',
  anim: { armN: 0, armF: 0, upN: 0, upF: 0, beam: 0, tent: 0 },
  emerge: stdEmerge, teleSpot: K => [150, -440],
  hurt: K => [{ x: K.x - 180, y: GROUND - 520 + K.yOff, w: 360, h: 480 }],
  armorMult(K) { return K.mem.exposed ? 1.4 : 1; },
  draw(K, a) {
    const c = this.cols, br = a.breathe * 4;
    for (let i = 0; i < 4; i++) { const bx = -300 + i * 70, pts = tailPath(bx, 60, -Math.PI / 2 - 0.3 + i * 0.1, 330 + i * 30, 30, 10, a.ph * 1.8 + i * 1.7, 0.7); drawSpine(pts, i % 2 ? c.dark : c.main, c.dark);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hexA(c.glow, 0.5); for (let k = 2; k < pts.length; k += 2) { ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], 4, 0, TAU); ctx.fill(); } ctx.restore(); }
    const arm = (sx, sy, ext, upv, far) => { const A1 = lerp(0.6, 1.6, clamp(ext, -0.5, 1.4)) + upv * 1.6, [ex, ey] = plate(sx, sy, A1, 130, 80, 64, far ? c.dark : c.main, far ? c.main : c.light, c.dark); const A2 = A1 - lerp(0.9, 0, clamp(ext, 0, 1)) + upv * 0.2, [hx, hy] = plate(ex, ey, A2, 120, 64, 70, far ? c.dark : c.main, far ? c.main : c.light, c.dark);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI / 2 - A2); for (let i = 0; i < 4; i++) poly([0, -30 + i * 20, 70, -40 + i * 26, 6, -18 + i * 20], far ? '#7a7466' : c.horn, '#222'); ctx.restore(); };
    arm(-120, -360 + br, a.armF, a.upF, true);
    blob([-260, 40, -250, -260 + br, -150, -420 + br, 20, -470 + br, 150, -420 + br, 200, -280, 160, -100, 120, 40], c.main, c.dark, 5);
    blob([-60, 30, -40, -250 + br, 60, -380 + br, 140, -300, 120, -80, 80, 30], c.belly);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c.glow, 0.55 + 0.3 * Math.sin(a.ph * 2.5)); ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-220 + i * 30, -60 - i * 20); ctx.quadraticCurveTo(-170 + i * 30, -200 - i * 30 + br, -120 + i * 34, -330 - i * 10 + br); ctx.stroke(); }
    ctx.restore();
    // head
    ctx.save(); ctx.translate(80, -440 + br); ctx.rotate(a.head * 0.3 + a.lean * 0.3);
    for (let i = 0; i < 7; i++) { const hx = -110 + i * 28, hh = 70 + Math.sin(i * 1.9) * 26 + (i === 3 ? 40 : 0); poly([hx - 10, -50, hx - 30 - i * 2, -50 - hh, hx + 12, -46], c.horn, '#2a2620'); }
    blob([-130, -50, -40, -80, 100, -70, 200, -20, 190, 30, 60, 40, -110, 30], c.main, c.dark, 4);
    teeth(40, 30, 190, 24, 10, 22, 1);
    ctx.save(); ctx.translate(20, 34); ctx.rotate(a.jaw * 0.5); blob([-120, -10, 60, -10, 180, -6, 170, 40, 40, 60, -110, 40], c.light, c.dark, 3); teeth(30, -6, 170, -6, 9, 20, -1); ctx.restore();
    const thr = Math.max(a.jaw * 0.6, a.beam);
    if (thr > 0.1) glowDot(140, 40, 70 + 140 * a.beam, a.beam > 0.5 ? '#bfe0ff' : c.glow, thr);
    for (let i = 0; i < 6; i++) eye(30 + (i % 3) * 44, -32 + Math.floor(i / 3) * 24 - (i % 3) * 4, 7 - Math.floor(i / 3) * 2, i < 3 ? c.glow : '#ff4fd8');
    ctx.restore();
    arm(110, -340 + br, a.armN, a.upN, false);
  },
  passive(K, dt) { if (K.state !== 'move') { D(K, 'armN', 0, 4, dt); D(K, 'armF', 0, 4, dt); D(K, 'upN', 0, 4, dt); D(K, 'upF', 0, 4, dt); D(K, 'beam', 0, 3, dt); D(K, 'jaw', 0.15, 3, dt); } },
  moves: [
    stdMove({ id: 'claw', range: [-80, 250], w: 3, cd: 1.2, tele: 0.6, act: 0.2, rec: 0.5, atk: { dmg: 12, kb: 260 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 0.7, 8, dt); D(K, 'armN', -0.2, 8, dt); } else if (ph === 'act') { D(K, 'upN', -0.2, 28, dt); D(K, 'armN', 1.3, 28, dt); } else { D(K, 'upN', 0, 5, dt); D(K, 'armN', 0, 5, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 250, 30, 1.4); }, box: K => K.box(60, 400, -420, -40) }),
    { id: 'tentacles', range: [-80, 2000], w: 2.2, cd: 4.2,
      run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; Sound.play('growl', 0.6); const n = 2 + K.phase; for (let i = 0; i < n; i++) F.hazard({ kind: 'tentacle', x: F.mech.x + (i === 0 ? 0 : rand(-380, 380)), w: 70, warn: K.T(1.0) + i * 0.22, dmg: 13, stun: 0.6, col: '#3a8bff' }); }
        K.telegraph(0.6, true, 'DODGE!'); D(K, 'jaw', 0.7, 5, dt); D(K, 'upN', 0.4, 5, dt); D(K, 'upF', 0.4, 5, dt); return t > 1.5 + K.phase * 0.2; }, rest: 0.5 },
    { id: 'beam', range: [60, 2000], w: 2, cd: 8,
      run(K, t, dt) { const tl = K.T(1.25), m = K.mem.m;
        if (t < tl) { K.telegraph(t / tl, false, 'PARRY IT!'); D(K, 'jaw', 1, 5, dt); D(K, 'beam', t / tl, 10, dt); if (!m.c) { m.c = 1; Sound.play('charge', 1.3); } return; }
        if (t < tl + 1.1) { D(K, 'beam', 1, 20, dt); if (!m.f) { m.f = 1; Sound.play('plasma'); Sound.play('roar', 0.7, 0.9); Cam.shake(0.4); }
          F.beam = { x0: K.x + K.face * 230, y: GROUND - 400 + K.yOff + 34, dir: K.face, t: t - tl, col: '#9fd0ff' };
          m.tick = (m.tick || 0) - dt; if (m.tick <= 0) { m.tick = 0.2; K.struck = false; const r = K.strike(K.box(230, 2400, -440, -300), { dmg: 2.4, kb: 140, blockable: true, stun: 0.25 });
            if (r === 'parry') { F.beam = null; F.banner('REFLECTED!', '#9fd0ff'); FX.flash(K.x, GROUND - 400, 260, '#9fd0ff'); K.hp -= 50; F.popup(50, K.x, GROUND - 480, '#9fd0ff', 40); if (K.hp <= 0) { K.hp = 0; K.die(); } return true; } }
          return; }
        F.beam = null; D(K, 'beam', 0, 5, dt); D(K, 'jaw', 0.2, 5, dt); return t > tl + 1.7; } },
    { id: 'spawn', range: [100, 2000], w: 1.4, cd: 7,
      run(K, t, dt) { D(K, 'jaw', 1, 6, dt); if (!K.mem.m.s && t > 0.5) { K.mem.m.s = 1; K.roar(0.6, 0.9); for (let i = 0; i < 2 + K.phase; i++) F.projs.push({ own: 'kaiju', kind: 'crawler', x: K.x + K.face * (120 + i * 70), y: WATER - 8, vx: K.face * (130 + i * 30), vy: 0, r: 30, dmg: 5, kb: 140, blockable: true, life: 9, col: '#3a8bff', delay: i * 0.4 }); } return t > 1.4; } },
    stdMove({ id: 'smash', range: [-80, 320], w: 2, cd: 5, phase: 2, tele: 0.95, act: 0.18, rec: 1.1, unblock: true, label: 'DODGE!', atk: { dmg: 17, kb: 420, down: true },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 1.4, 5, dt); D(K, 'upF', 1.4, 5, dt); D(K, 'jaw', 1, 5, dt); } else if (ph === 'act') { D(K, 'upN', -0.4, 30, dt); D(K, 'upF', -0.4, 30, dt); D(K, 'armN', 1.2, 30, dt); D(K, 'armF', 1.2, 30, dt); } else { D(K, 'upN', 0, 3, dt); D(K, 'upF', 0, 3, dt); D(K, 'armN', 0, 3, dt); D(K, 'armF', 0, 3, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 260, 100, 2.6); Sound.play('boom', 1.5); Cam.shake(0.9); F.spawnWave(K, 1); F.spawnWave(K, -1); }, onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = false; },
      box: K => K.box(100, 420, -300, 0) }),
    stdMove({ id: 'hgrab', range: [-80, 220], w: 1.5, cd: 7, phase: 3, tele: 0.8, act: 0.22, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 22, grabLen: 2.3 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'armN', -0.4, 8, dt); D(K, 'upN', 0.5, 8, dt); } else if (ph === 'act') { D(K, 'armN', 1.4, 30, dt); D(K, 'upN', 0, 30, dt); } else D(K, 'armN', 0, 5, dt); },
      box: K => K.box(100, 400, -420, -100) }),
    { id: 'abyss', range: [-80, 2000], w: 6, cd: 18, phase: 3, when: K => !K.mem.didAbyss || chance(0.25),
      run(K, t, dt) { const m = K.mem.m, chargeT = K.T(4.2) * (K.diff === DIFF.legend ? 0.9 : 1);
        if (!m.s) { m.s = 1; m.taken = 0; K.mem.didAbyss = true; K.poise = 9999; F.radio('cmd', 'abyss'); Sound.play('roar', 1.6, 0.5); F.abyss = { need: Math.round(K.maxHp * 0.075), got: 0, t: 0, max: chargeT }; }
        if (t < chargeT) { F.abyss.t = t; F.abyss.got = m.taken; D(K, 'beam', t / chargeT, 4, dt); D(K, 'jaw', 1, 4, dt); D(K, 'upN', 1.0, 3, dt); D(K, 'upF', 1.0, 3, dt); K.telegraph(1, false, 'STOP IT!');
          if (m.taken >= F.abyss.need) { F.abyss = null; K.poise = K.maxPoise; K.stagger(2.6); F.radio('pilot', 'interrupt'); FX.flash(K.x, GROUND - 400, 400, '#fff'); Sound.play('boom', 1.5); return true; }
          if (chance(dt * 8)) Sound.play('zap'); return; }
        if (!m.f) { m.f = 1; F.abyss = null; World.flash = 1; Cam.shake(1); Sound.play('boom', 2); K.struck = false; K.strike(K.box(-3000, 3000, -800, 0), { dmg: 34, kb: 420, blockable: true, down: true }); FX.flash(F.mech.x, GROUND - 200, 600, '#bfe0ff', 0.6); }
        D(K, 'beam', 0, 3, dt); K.poise = K.maxPoise; return t > chargeT + 1.2; }, rest: 0.6 },
  ],
  onDamaged(K, dmg) { if (K.move && K.move.id === 'abyss' && K.mem.m) K.mem.m.taken = (K.mem.m.taken || 0) + dmg; },
  onPhase(K, p) { if (p === 3) { K.maxPoise = 120; K.cool.abyss = 2.5; } },
};
const BOSSES = [CARAPEX, VOLTMAW, RIPJAW, STORMWING, TETHRAX, HADAL];
