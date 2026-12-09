// ===================== 08b BOSSES C: Act II "AFTERSHOCK" — Scoria, Prismantis, Lumenfang (classic 2D) =====================
// Three old titans of the deep that wake up after the Rift is sealed. This file holds their places, their classic 2D
// versions and their spot in BOSSES (stages 6, 7, 8). Their 3D fights live in 19d-a3-bosses-c.js, the story in 23e.
Object.assign(ENVS, {
  ember: { skyTop: '#0b0405', skyBot: '#5a1a0c', sea: '#150806', seaFar: '#4a1a0e', fog: '#5a2414', rain: 0.25, bolts: 0.4, city: 0.6, tint: 'rgba(255,90,20,0.07)', glow: '#ff8a3a', label: 'CINDER POINT — 21:10',
    grade: { lift: [0.035, 0.01, 0], gamma: [1, 0.98, 0.96], gain: [1.1, 0.96, 0.88], sat: 1.12, con: 1.1 }, mist: 0.3, mistCol: '#7a3a24', stars: 0.1, moon: 0.3, clouds: 0.9, cityGlow: '#ff7a3a', rays: 0.5, streaks: 0.55 },
  shallows: { skyTop: '#2a6fc0', skyBot: '#bfe6f2', sea: '#0f6a7a', seaFar: '#59b8c8', fog: '#b8dfe8', rain: 0, bolts: 0, city: 0.3, tint: null, glow: '#fff6dc', label: 'GLASSWATER SHALLOWS — 11:20', sun: true, day: true, sunDir: [-0.4, 0.85, -0.5],
    grade: { lift: [0, 0.01, 0.015], gamma: [1, 1, 1], gain: [1.02, 1.04, 1.02], sat: 1.15, con: 1.05 }, mist: 0.06, stars: 0, moon: 1, clouds: 0.35, cityGlow: '#ffffff', rays: 0.6, streaks: 0.25 },
  trench: { skyTop: '#010205', skyBot: '#071426', sea: '#01060c', seaFar: '#0a1c30', fog: '#0a1a2a', rain: 0.3, bolts: 0.2, city: 0.85, tint: 'rgba(0,40,90,0.08)', glow: '#7fe8ff', label: 'THE BLACK TRENCH — 00:00',
    grade: { lift: [0, 0.01, 0.03], gamma: [1.02, 1, 0.97], gain: [0.9, 1, 1.08], sat: 1.05, con: 1.12 }, mist: 0.35, stars: 0.6, moon: 0.2, clouds: 0.6, cityGlow: '#5fd8ff', rays: 0.35, streaks: 0.5 },
});
{ // each new place has its own fight song (Music.play('fight') picks by place)
  const play0 = Music.play, SONG = { ember: 'fight_storm', shallows: 'fight_fog', trench: 'fight_reef' };
  Music.play = function (name, opts) { if (name === 'fight' && typeof World !== 'undefined' && SONG[World.envName]) name = SONG[World.envName]; return play0.call(this, name, opts); };
}
// rock crust: what counts as a HEAVY hit (cracks it fast) — rocket punches, weapons, held items, throws, overdrives
const CRUST_HEAVY = { rocket: 1, swing: 1, slam: 1, kick: 1, dash: 1, counter: 1, plasma: 1, missile: 1, lance: 1, harpoon: 1, glaive: 1, dart: 1, crescent: 1, thrown: 1, ult: 1, throw: 1, crash: 1 };
const AFTER = { // shared bits for the three (2D and 3D)
  crustHit(K, dmg, atk) { // chip the crust; when it gives way the molten flesh shows for a few seconds
    if (K.phase >= 3 || K.mem.cracked) return false;
    const heavy = CRUST_HEAVY[atk.kind] || atk.breaker; K.mem.crustHP = (K.mem.crustHP === undefined ? 100 : K.mem.crustHP) - (atk.breaker ? 999 : heavy ? dmg * 2.4 + 8 : dmg * 0.55);
    if (K.mem.crustHP > 0) return false;
    K.mem.cracked = 1; K.mem.crackT = 5.5; K.mem.exposed = true; K.mem.crustHP = K.phase >= 2 ? 85 : 100; return true;
  },
  crustTick(K, dt) { // the shed crust grows back; a.crack = how close the crust is to giving way (0 fresh .. 1 about to break)
    if (K.phase >= 3) { K.mem.cracked = 0; K.mem.exposed = false; D(K, 'crust', 0, 3, dt); D(K, 'crack', 0, 3, dt); return; }
    if (K.mem.cracked) { K.mem.crackT -= dt; D(K, 'crust', 0, 9, dt); K.a.crack = 0; if (K.mem.crackT <= 0) { K.mem.cracked = 0; K.mem.exposed = false; } }
    else { D(K, 'crust', 1, 1.6, dt); D(K, 'crack', clamp(1 - (K.mem.crustHP === undefined ? 100 : K.mem.crustHP) / 100, 0, 1), 8, dt); }
  },
  crustMult(K, atk) { if (K.phase >= 3) return 1.12; if (K.mem.cracked) return 1.45; if (K.mem.exposed) return 1.25; return CRUST_HEAVY[atk.kind] || atk.breaker ? 0.85 : 0.5; },
};

// ---------------- 2D drawing helpers ----------------
function scoriaArm(a, c, far, br, cr, lava) { // a huge stone-knuckled forearm: knuckle-walks, rises, slams
  const up = (far ? a.upF : a.upN) + Math.max(0, a.slam) * 1.4, ex = (far ? a.armF : a.armN) + Math.max(0, -a.slam) * 2.2;
  const sx = 90 - (far ? 26 : 0), sy = -420 + br + cr + (far ? 6 : 0), col = far ? c.dark : c.main;
  const ua = 0.35 + clamp(up, -0.3, 1.6) * 1.55 + clamp(ex, -0.6, 1.6) * 0.6, fa = ua - 0.3 - clamp(up, 0, 1.6) * 0.15 + clamp(ex, -0.6, 1.6) * 0.45;
  const e = seg(sx, sy, ua, 200, 92, 76, col, '#000');
  const k = seg(e[0], e[1], fa, 230, 80, 112, col, '#000');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(lava, 0.55); ctx.lineWidth = 3; ctx.beginPath(); // glowing seams between the stone slabs
  for (let i = 1; i < 4; i++) { const u = i / 4; ctx.moveTo(lerp(e[0], k[0], u) - 22, lerp(e[1], k[1], u) - 6); ctx.lineTo(lerp(e[0], k[0], u) + 24, lerp(e[1], k[1], u) + 5); } ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(k[0], k[1]); ctx.rotate(-fa); // the fist: four stone knuckles
  blob([-58, -18, -44, -52, 0, -64, 46, -50, 60, -12, 46, 30, 0, 44, -46, 30], c.dark, '#000', 3);
  for (let i = 0; i < 4; i++) circ(-36 + i * 24, 30, 15, far ? '#141010' : '#2e2622', '#000');
  ctx.restore();
}
function scoriaLeg(a, c, far, br) {
  const p = (a.walk || 0) * 2 + (far ? Math.PI : 0), sw = Math.sin(p) * 0.28, lift = Math.max(0, Math.cos(p)) * 12, col = far ? c.dark : c.main;
  const k = seg(-120 - (far ? 30 : 0), -235 + br * 0.5, -0.28 + sw, 140, 92, 70, col, '#000');
  const f = seg(k[0], k[1] - lift, 0.22 - sw * 0.5, 112, 70, 80, col, '#000');
  blob([f[0] - 42, f[1] + 4, f[0] - 32, f[1] - 24, f[0] + 40, f[1] - 22, f[0] + 56, f[1] + 4], c.dark, '#000', 2);
}
function prismLeg(x, y, t, c, far, i) { // a thin jointed walking leg
  const sw = Math.sin(t + i * 1.6) * 0.22, k = seg(x, y, (i < 2 ? 0.55 : -0.35) + sw, 120, 18, 14, far ? c.dark : c.main, '#000');
  seg(k[0], k[1], (i < 2 ? 0.05 : -0.05) - sw * 0.5, 110, 14, 6, far ? c.dark : c.light, '#000');
}
function prismClub(a, c, far, rr, sh) { // the raptorial club: folded under the head, cocked back, or snapped out in a blur
  const cl = clamp(far ? a.clubF : a.clubN, -0.4, 1.3), ck = clamp(a.cock || 0, 0, 1), sx = 92 - (far ? 18 : 0), sy = -322 + rr;
  const a1 = lerp(0.3, 1.62, cl) - ck * 0.7, a2 = lerp(2.65, 1.55, clamp(cl, 0, 1)) - ck * 0.4;
  const e = seg(sx, sy, a1, 112, 30, 24, far ? c.dark : sh, '#000');
  const k = seg(e[0], e[1], a2, 104, 26, 30, far ? c.dark : sh, '#000');
  circ(k[0], k[1], 27, far ? '#a99ab8' : c.horn, '#000'); circ(k[0] + 6, k[1] - 6, 10, '#ffffff');
  if (cl > 0.85 || ck > 0.5) glowDot(k[0], k[1], 60, c.glow, 0.5);
  if (cl > 0.95) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c.glow, 0.5); ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(k[0] - 80 - i * 30, k[1] - 14 + i * 14); ctx.lineTo(k[0] - 30, k[1] - 6 + i * 6); ctx.stroke(); } ctx.restore(); } // speed lines
}
function lumenBody(a, c, ph) { // the long eel body: undulating, glowing freckles, ragged dorsal fin
  const sw = clamp(a.swim || 0, 0, 1), pts = tailPath(40, -130, Math.PI + 0.06, 900, 110, 18, ph * (1.6 + sw * 2.4), 0.12 + sw * 0.1);
  const fin = []; for (let i = 1; i < pts.length - 2; i++) { const p = pts[i]; fin.push(p[0], p[1] - p[2] * 0.85, p[0] - 18, p[1] - p[2] - 26 - (i % 3) * 10); }
  fin.push(pts[pts.length - 3][0], pts[pts.length - 3][1]); fin.push(pts[1][0], pts[1][1]);
  poly(fin, c.dark, '#000', 2);
  drawSpine(pts, c.main, c.dark);
  return pts;
}

// ---------------- SCORIA: the molten tide ----------------
// A hulking volcanic knuckle-walker. A crust of basalt slabs soaks up punches until heavy hits crack it; then the lava
// flesh underneath takes extra damage. Both fists coming down make the sea erupt around the impact.
const SCORIA = {
  id: 'scoria', name: 'SCORIA', cls: 'IV', hp: 960, poise: 120, halfW: 170, height: 520, speed: 75, prefer: [20, 230], pitch: 0.6, phases: [0.66, 0.33],
  blood: '#ff7a1a', env: 'ember', cols: { main: '#2a2220', dark: '#120c0a', light: '#5a4a42', belly: '#ff6a1a', glow: '#ff8a2a', horn: '#0c0a10' },
  intel: 'A volcanic brute wrapped in rock. Its CRUST soaks up punches: crack it with HEAVY hits (rocket punch, weapons, throws), then pound the glowing flesh. When both fists go up, get clear: the sea erupts around the impact. Stay out of the lava pools.',
  anim: { armN: 0, armF: 0, upN: 0, upF: 0, slam: 0, heat: 0.2, crust: 1, vent: 0, crouch: 0, crack: 0, steam: 0 },
  emerge: stdEmerge, teleSpot: K => [170, -340],
  hurt: K => [K.box(-230, 200, -500, -40)],
  armorMult(K, atk) { return AFTER.crustMult(K, atk); },
  onDamaged(K, dmg, atk) { if (AFTER.crustHit(K, dmg, atk)) { const c = K.center(); FX.debris(c.x, c.y, 24, '#2a2220'); FX.embers(c.x, c.y, 30, '#ff9a3a'); FX.flash(c.x, c.y, 220, '#ff8a2a'); Sound.play('boom', 1.1); Sound.play('clang', 1.3); Cam.shake(0.5); F.banner('CRUST CRACKED!', '#ffb347', 1.4); F.radio('cracked'); } },
  draw(K, a) {
    const c = this.cols, br = a.breathe * 4, cr = (a.crouch || 0) * 40, crust = clamp(a.crust === undefined ? 1 : a.crust, 0, 1), heat = clamp(a.heat || 0, 0, 1), ph = a.ph;
    const lava = mixHex(c.belly, '#ffe2a0', heat * 0.45);
    this.pools(K);
    scoriaArm(a, c, true, br, cr, lava); scoriaLeg(a, c, true, br);
    const Y = v => v + br + cr;
    blob([-215, -190, -240, Y(-310), -175, Y(-440), -40, Y(-522), 95, Y(-478), 175, Y(-385), 150, -250 + cr, 40, -190, -100, -165], lava, '#000', 4); // the molten body
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) glowDot(-170 + i * 45, Y(-300 - Math.sin(i * 1.3) * 90), 40 + heat * 30, c.glow, (0.35 + heat * 0.45) * (0.7 + 0.3 * Math.sin(ph * 3 + i))); ctx.restore();
    if (crust > 0.02) { // basalt slabs with glowing seams between them
      ctx.save(); ctx.globalAlpha = crust;
      const P = [[-232, Y(-300), -205, Y(-402), -132, Y(-414), -120, Y(-302), -172, -232 + cr], [-192, Y(-424), -122, Y(-484), -44, Y(-506), -62, Y(-414), -126, Y(-404)],
        [-30, Y(-514), 62, Y(-492), 84, Y(-424), -40, Y(-408)], [72, Y(-468), 166, Y(-390), 124, Y(-334), 72, Y(-402)], [-108, Y(-392), 58, Y(-396), 100, Y(-322), 40, -232 + cr, -98, -218 + cr, -166, -262 + cr]];
      for (const p of P) { poly(p, c.main, c.dark, 3); ctx.strokeStyle = hexA(c.light, 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.stroke(); }
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) { const x = -172 + i * 70, y = Y(-432 - i * 40), e = seg(x, y, Math.PI + 0.32, 62 + i * 6, 36, 24, c.dark, '#000'); glowDot(e[0], e[1], 26 + (a.vent || 0) * 50 + heat * 10, c.glow, 0.35 + (a.vent || 0) * 0.65 + heat * 0.2); } // vent chimneys
    scoriaLeg(a, c, false, br);
    ctx.save(); ctx.translate(168 + (a.lean || 0) * 34, Y(-336)); ctx.rotate((a.head || 0) * 0.2 + (a.lean || 0) * 0.15); // the small head, low between the shoulders
    blob([-44, -30, -6, -56, 44, -46, 66, -10, 52, 18, -10, 26, -40, 10], c.main, '#000', 3);
    blob([-30, -46, 20, -62, 62, -40, 20, -34], c.dark); eye(32, -26, 6, c.glow); eye(14, -30, 5, c.glow);
    ctx.save(); ctx.translate(20, 14); ctx.rotate((a.jaw || 0) * 0.5); poly([-30, -4, 52, -6, 40, 24, -24, 18], c.dark, '#000'); teeth(-18, -4, 46, -6, 7, 14, -1, '#2c2638'); ctx.restore();
    teeth(-14, 12, 50, 10, 7, 14, 1, '#2c2638'); glowDot(26, 16, 22 + heat * 18, c.glow, 0.25 + (a.jaw || 0) * 0.5);
    ctx.restore();
    scoriaArm(a, c, false, br, cr, lava);
  },
  pools(K) { // lava pools on the water (drawn from the monster, so turn world spots into its own frame)
    const L = K.mem.pools; if (!L || !L.length) return; const s = K.face * K.scale;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of L) { const lx = (p.x - K.x) / s, ly = (WATER - GROUND - K.yOff) / K.scale, f = Math.min(1, p.t * 4, (p.life - p.t) * 1.5);
      ctx.fillStyle = `rgba(255,${110 + Math.sin(p.t * 9) * 30 | 0},30,${(0.5 * f).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(lx, ly, p.w / K.scale, 14, 0, 0, TAU); ctx.fill(); glowDot(lx, ly - 10, p.w * 1.2 / K.scale, '#ff7a1a', 0.5 * f); }
    ctx.restore();
  },
  passive(K, dt) {
    AFTER.crustTick(K, dt); if (K.phase >= 3) D(K, 'heat', 1, 2, dt);
    if (K.state !== 'move') { for (const k of ['armN', 'armF', 'upN', 'upF', 'slam', 'vent', 'crouch']) D(K, k, 0, 4, dt); D(K, 'jaw', 0.15, 4, dt); if (K.phase < 3) D(K, 'heat', 0.25, 2, dt); }
    const M = F.mech; if (K.state === 'dead') K.mem.pools = [];
    for (const p of K.mem.pools || []) { p.t += dt; p.tick = (p.tick || 0) - dt; if (chance(dt * 6)) FX.embers(p.x + rand(-p.w, p.w), WATER - 6, 2, '#ffb347');
      if (p.tick <= 0) { p.tick = 0.4; if (M && Math.abs(M.x - p.x) < p.w + M.halfW * 0.3 && M.yOff > -40 && M.state !== 'ko') { M.hp = Math.max(1, M.hp - 1.6 * K.diff.dmg); M.flashT = 0.05; if (!F.saidLava) { F.saidLava = true; F.radio('lava'); } } } }
    if (K.mem.pools) K.mem.pools = K.mem.pools.filter(p => p.t < p.life);
    for (const q of K.mem.pend || []) { q.t -= dt; if (q.t <= 0) { (K.mem.pools || (K.mem.pools = [])).push({ x: q.x, w: 70, t: 0, life: K.phase >= 3 ? 4.5 : 3.5 }); FX.splash(q.x, 10, 0.8); FX.embers(q.x, WATER - 10, 10, '#ff9a3a'); } }
    if (K.mem.pend) K.mem.pend = K.mem.pend.filter(q => q.t > 0);
    hazFx2(K);
  },
  onPhase(K, p) { if (p === 3) { K.mem.cracked = 0; K.mem.exposed = false; F.banner('MOLTEN!', '#ff7a1a', 1.6); } },
  moves: [
    stdMove({ id: 'knuckle', range: [-80, 260], w: 3, cd: 1.3, tele: 0.55, act: 0.18, rec: 0.5, atk: { dmg: 12, kb: 260 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'armN', -0.4, 9, dt); D(K, 'upN', 0.6, 9, dt); D(K, 'lean', -0.1, 8, dt); } else if (ph === 'act') { D(K, 'armN', 1.25, 28, dt); D(K, 'upN', -0.1, 28, dt); D(K, 'lean', 0.25, 20, dt); } else { D(K, 'armN', 0, 5, dt); D(K, 'upN', 0, 5, dt); D(K, 'lean', 0, 5, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 330, 26, 1.2); }, box: K => K.box(40, 420, -380, -20) }),
    stdMove({ id: 'magma', range: [-80, 300], w: 2, cd: 5, tele: 0.95, act: 0.18, rec: 1.0, unblock: true, label: 'DODGE!', atk: { dmg: 17, kb: 420, down: true },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'slam', 1, 6, dt); D(K, 'jaw', 1, 6, dt); D(K, 'heat', 0.7, 4, dt); D(K, 'crouch', -0.2, 5, dt); } else if (ph === 'act') { D(K, 'slam', -0.3, 30, dt); D(K, 'crouch', 0.6, 24, dt); } else { D(K, 'slam', 0, 3, dt); D(K, 'crouch', 0, 3, dt); D(K, 'jaw', 0.2, 3, dt); } },
      onAct(K) { const x = K.x + K.face * 300; FX.splash(x, 100, 2.4); FX.embers(x, WATER - 30, 30, '#ff9a3a'); Sound.play('boom', 1.5); Cam.shake(0.8);
        const n = 1 + K.phase; for (let i = 0; i < n; i++) for (const s of [-1, 1]) F.hazard({ kind: 'geyser', x: x + s * (150 + i * 150), w: 66, warn: K.T(0.55) + i * 0.16, dmg: 11, stun: 0.5, col: '#ff6a1a' }); },
      onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = !!K.mem.cracked; }, box: K => K.box(80, 440, -300, 0) }),
    { id: 'lavalob', range: [120, 2000], w: 1.6, cd: 5,
      run(K, t, dt) { const m = K.mem.m, tl = K.T(0.6);
        if (t < tl) { K.telegraph(t / tl * 0.8, false, 'LAVA!'); D(K, 'heat', 1, 6, dt); D(K, 'jaw', 1, 6, dt); D(K, 'lean', -0.25, 6, dt); D(K, 'upN', 0.5, 6, dt); if (!m.c) { m.c = 1; Sound.play('hiss', 1); Sound.play('growl', 0.7); } return; }
        if (!m.f) { m.f = 1; Sound.play('splash', 0.8); Sound.play('boom', 0.5); const n = 2 + K.phase, x0 = K.x + K.face * 170, y0 = GROUND - 340 + K.yOff, g = 1400;
          for (let i = 0; i < n; i++) { const tx = clamp(F.mech.x + (i - (n - 1) / 2) * 120, ARENA_L + 40, ARENA_R - 40), tt = 0.85 + i * 0.06; F.projs.push({ own: 'kaiju', kind: 'glob', x: x0, y: y0, vx: (tx - x0) / tt, vy: (WATER - y0 - 0.5 * g * tt * tt) / tt, g, r: 22, dmg: 6, kb: 110, blockable: true, life: tt + 0.5, col: '#ff7a2a' });
            (K.mem.pend || (K.mem.pend = [])).push({ x: tx, t: tt }); } }
        D(K, 'lean', 0.25, 8, dt); D(K, 'jaw', 0.3, 4, dt); D(K, 'upN', 0, 4, dt); return t > tl + 0.8; } },
    { id: 'shoulder', range: [200, 2000], w: 1.6, cd: 5, phase: 1,
      run(K, t, dt) { const m = K.mem.m, tl = K.T(0.7);
        if (t < tl) { K.telegraph(t / tl, false, 'BLOCK!'); D(K, 'crouch', 0.6, 8, dt); D(K, 'lean', 0.35, 8, dt); D(K, 'armN', -0.3, 8, dt); D(K, 'armF', -0.3, 8, dt); K.vx = 0; if (!m.c) { m.c = 1; Sound.play('growl', 0.9); } return; }
        if (!m.go) { m.go = 1; m.x0 = K.x; Sound.play('roar', 0.6, 0.8); }
        if (t < tl + 1.1 && !K.struck && Math.abs(K.x - m.x0) < 1300) { K.vx = K.face * 900; K.a.walk += dt * 6; if (chance(0.5)) FX.splash(K.x, 4, 0.8); K.strike(K.box(-20, 260, -460, 0), { dmg: 14, kb: 400, down: true }); return; }
        D(K, 'lean', 0, 6, dt); D(K, 'crouch', 0, 6, dt); D(K, 'armN', 0, 6, dt); D(K, 'armF', 0, 6, dt); return t > tl + 1.6; } },
    { id: 'vent', range: [-80, 600], w: 1.8, cd: 8, phase: 2,
      run(K, t, dt) { const m = K.mem.m, tl = K.T(0.65);
        if (t < tl) { K.telegraph(t / tl, true, 'DASH THROUGH!'); D(K, 'vent', 0.5, 6, dt); D(K, 'crouch', 0.3, 6, dt); D(K, 'heat', 0.8, 4, dt); if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('hiss', 1.2); F.radio('vent'); } if (chance(0.5)) FX.smoke(K.x + rand(-160, 60), GROUND - 460 + K.yOff, 1, 'rgba(230,230,235,0.5)', 1.2); return; }
        if (!m.f) { m.f = 1; Sound.play('boom', 1.2); Sound.play('hiss', 1.8); Cam.shake(0.6); F.spawnWave(K, 1); F.spawnWave(K, -1); World.flash = Math.max(World.flash, 0.3); for (let i = 0; i < 16; i++) FX.smoke(K.x + rand(-300, 300), GROUND - rand(80, 500), 2, 'rgba(235,235,240,0.55)', 2); }
        D(K, 'vent', 1, 10, dt); D(K, 'jaw', 1, 8, dt); if (chance(0.6)) FX.smoke(K.x + rand(-200, 60), GROUND - rand(380, 540) + K.yOff, 1, 'rgba(235,235,240,0.5)', 1.6); return t > tl + 1.0; } },
  ],
};

// ---------------- PRISMANTIS: the glass reaper ----------------
// A mantis-shrimp striker in an iridescent shell. Its club punch is so fast the water boils: a bubble bursts where it
// landed a moment later. Eyes that flare like a lighthouse blind anything looking at it.
const PRISMANTIS = {
  id: 'prismantis', name: 'PRISMANTIS', cls: 'IV', hp: 860, poise: 92, halfW: 130, height: 430, speed: 135, prefer: [10, 180], pitch: 1.35, phases: [0.6, 0.3],
  blood: '#7affe6', env: 'shallows', cols: { main: '#1f6f8a', dark: '#0a2630', light: '#58d0d8', belly: '#e8f0c8', glow: '#b6fff0', horn: '#f4e8ff' },
  intel: 'A glass-shelled striker with the fastest punch in the sea. BLOCK the club, then STEP AWAY: the water where it hit bursts a moment later. When its eyes flare, BLOCK or you will be blinded. A red circle means it is about to land on you.',
  anim: { clubN: 0, clubF: 0, cock: 0, eyes: 0, rear: 0, tail: 0, spin: 0, crouch: 0, roll: 0 },
  emerge: stdEmerge, teleSpot: K => [80, -440],
  hurt: K => [K.box(-160, 150, -430, -40)],
  armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
  draw(K, a) {
    const c = this.cols, ph = a.ph, rr = -(a.rear || 0) * 34 + (a.crouch || 0) * 50 + a.breathe * 3, sp = clamp(a.spin || 0, 0, 1);
    const shell = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1), s = Math.sin(ph * 1.3) * 0.15; g.addColorStop(0, c.main); g.addColorStop(clamp(0.45 + s, 0, 1), c.light); g.addColorStop(1, '#b68cff'); return g; };
    if (sp > 0.5) { // curled into a spinning glass wheel
      ctx.save(); ctx.translate(0, -165); ctx.rotate((a.roll || ph * 14)); const g = shell(-150, -150, 150, 150);
      circ(0, 0, 150, g, '#000'); for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); poly([20, -150, 60, -142, 46, -40, 14, -46], c.dark); poly([24, -146, 50, -140, 40, -60], hexA(c.glow, 0.5)); }
      circ(0, 0, 50, c.horn, '#000'); ctx.restore(); glowDot(0, -165, 200, c.glow, 0.35); return;
    }
    const tl = tailPath(-6, -196 + rr * 0.5, Math.PI - 0.22, 300, 64, 7, ph * 1.4, 0.12); // the segmented abdomen
    drawSpine(tl, c.dark, '#000'); for (let i = 1; i < tl.length - 1; i++) { const p = tl[i]; poly([p[0] - 18, p[1] - p[2] * 0.9, p[0] + 16, p[1] - p[2] * 0.95, p[0] + 12, p[1] + p[2] * 0.6, p[0] - 20, p[1] + p[2] * 0.5], shell(p[0] - 30, p[1] - 40, p[0] + 30, p[1] + 40), '#000'); }
    const e = tl[tl.length - 1]; ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(0.6 + (a.tail || 0) * 0.5); // the tail fan
    for (let i = -2; i <= 2; i++) { ctx.save(); ctx.rotate(i * 0.32); poly([0, -8, -96, -26, -104, 0, -96, 26, 0, 8], i % 2 ? c.light : c.main, '#000'); ctx.restore(); } glowDot(-60, 0, 30, c.glow, 0.4); ctx.restore();
    for (let i = 0; i < 4; i++) if (i % 2) prismLeg(-10 + i * 22, -200 + rr * 0.3, (a.walk || 0) * 3, c, true, i);
    prismClub(a, c, true, rr, c.main);
    ctx.save(); ctx.translate(0, -196); ctx.rotate(-(a.rear || 0) * 0.3 + (a.lean || 0) * 0.25); ctx.translate(0, 196); // the upright armoured thorax
    poly([-34, -190 + rr, -40, -290 + rr, 6, -392 + rr, 84, -404 + rr, 96, -330 + rr, 62, -230 + rr, 20, -186 + rr], shell(-40, -400, 100, -190), '#000', 3);
    for (let i = 0; i < 4; i++) { const y = -220 - i * 44 + rr; ctx.strokeStyle = hexA(c.glow, 0.45); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-34 + i * 8, y); ctx.lineTo(72 - i * 2, y - 12); ctx.stroke(); }
    poly([10, -380 + rr, 90, -408 + rr, 130, -394 + rr, 96, -372 + rr], c.dark, '#000'); // rostrum plate
    const ey = (x, y, lx, ly) => { ctx.strokeStyle = c.dark; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly); ctx.stroke(); const g = ctx.createLinearGradient(lx - 16, ly - 16, lx + 16, ly + 16); g.addColorStop(0, '#ff7ad8'); g.addColorStop(0.5, '#7affe6'); g.addColorStop(1, '#ffd23a'); circ(lx, ly, 17, g, '#000'); ctx.fillStyle = 'rgba(10,20,30,0.85)'; ctx.fillRect(lx - 15, ly - 3, 30, 6); glowDot(lx, ly, 40 + (a.eyes || 0) * 220, '#ffffff', 0.25 + (a.eyes || 0) * 0.75); };
    ey(60, -400 + rr, 48 + Math.sin(ph * 2) * 4, -452 + rr); ey(82, -398 + rr, 100 + Math.sin(ph * 2.3) * 4, -446 + rr);
    ctx.strokeStyle = c.light; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(110, -396 + rr); ctx.quadraticCurveTo(190, -470 + rr, 250, -430 + rr + Math.sin(ph * 3) * 10); ctx.moveTo(112, -392 + rr); ctx.quadraticCurveTo(200, -420 + rr, 240, -370 + rr + Math.sin(ph * 2.6) * 10); ctx.stroke(); // antennae
    ctx.restore();
    for (let i = 0; i < 4; i++) if (!(i % 2)) prismLeg(-10 + i * 22, -200 + rr * 0.3, (a.walk || 0) * 3, c, false, i);
    prismClub(a, c, false, rr, shell(60, -360, 200, -200));
  },
  passive(K, dt) {
    if (K.state !== 'move') { for (const k of ['clubN', 'clubF', 'cock', 'eyes', 'rear', 'spin', 'crouch']) D(K, k, 0, 5, dt); D(K, 'tail', Math.sin(K.a.ph * 1.3) * 0.2, 3, dt); }
    hazFx2(K);
  },
  moves: [
    stdMove({ id: 'cavit', range: [-80, 300], w: 3, cd: 1.6, tele: 0.34, act: 0.08, rec: 0.55, atk: { dmg: 13, kb: 260 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'cock', 1, 14, dt); D(K, 'clubN', -0.3, 14, dt); D(K, 'lean', -0.12, 10, dt); } else if (ph === 'act') { K.a.clubN = 1.2; K.a.cock = 0; D(K, 'lean', 0.25, 30, dt); } else { D(K, 'clubN', 0, 6, dt); D(K, 'lean', 0, 6, dt); } },
      onAct(K) { const x = K.x + K.face * 300; FX.flash(x, GROUND - 280, 120, '#ffffff'); FX.shock(x, GROUND - 280, 160, '#b6fff0'); Sound.play('clang', 1.4); Sound.play('zap', 0.6);
        F.hazard({ kind: 'bubble', x, w: 95, warn: K.T(0.5), dmg: 9, stun: 0.4, col: '#b6fff0' }); if (!F.saidCavit) { F.saidCavit = true; F.radio('cavit'); } },
      box: K => K.box(30, 360, -380, -150) }),
    { id: 'pflurry', range: [-80, 220], w: 2, cd: 3.6,
      run(K, t, dt) { const tl = K.T(0.45), gap = K.T(0.3), n = K.phase > 1 ? 5 : 4, m = K.mem.m;
        if (t < tl) { K.telegraph(t / tl); D(K, 'cock', 0.6, 10, dt); D(K, 'rear', 0.2, 8, dt); if (!m.c) { m.c = 1; Sound.play('growl', 1.3); } return; }
        const i = Math.floor((t - tl) / gap), u = ((t - tl) % gap) / gap; if (i >= n) { D(K, 'clubN', 0, 6, dt); D(K, 'clubF', 0, 6, dt); D(K, 'cock', 0, 6, dt); return t > tl + gap * n + 0.45; }
        if (i !== m.i) { m.i = i; K.struck = false; }
        const key = i % 2 ? 'clubF' : 'clubN';
        if (u < 0.4) { K.telegraph(1); D(K, key, -0.3, 22, dt); } else { K.a[key] = 1.1; K.vx = K.face * 140; if (u < 0.75) K.strike(K.box(30, 300, -360, -160), { dmg: i === n - 1 ? 10 : 6, kb: i === n - 1 ? 260 : 80, blockable: true, stun: 0.25 }); if (!m['w' + i]) { m['w' + i] = 1; Sound.play('whoosh', 0.9); } }
        D(K, i % 2 ? 'clubN' : 'clubF', 0, 10, dt); } },
    { id: 'prism', range: [-80, 1400], w: 1.4, cd: 8,
      run(K, t, dt) { const m = K.mem.m, tl = K.T(0.75), M = F.mech;
        if (t < tl) { K.telegraph(t / tl, false, 'BLOCK THE FLASH!'); D(K, 'eyes', t / tl, 12, dt); D(K, 'rear', 0.5, 6, dt); if (!m.c) { m.c = 1; Sound.play('charge', 1.4); F.radio('flash'); } return; }
        if (!m.f) { m.f = 1; Sound.play('zap', 1.4); Sound.play('glass', 0.8); World.flash = 1; const c = K.center(); FX.flash(c.x, c.y - 120, 600, '#ffffff', 0.35);
          const facing = sign(K.x - M.x) === M.face; if (facing && M.state !== 'block' && M.state !== 'ko' && M.state !== 'down') { const r = M.receive({ dmg: 4, kb: 40, blockable: false, dir: K.face, x: K.x, stun: 1.2 }); F.onMechHit(r, { dir: K.face }); F.banner('BLINDED!', '#ffffff', 1.2); } else if (facing) F.banner('FLASH BLOCKED!', '#7ff'); }
        D(K, 'eyes', 0, 4, dt); D(K, 'rear', 0, 4, dt); return t > tl + 0.7; } },
    { id: 'leap', range: [160, 2000], w: 2, cd: 4,
      run(K, t, dt) { const tl = K.T(0.6), air = 0.62, m = K.mem.m;
        if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); D(K, 'crouch', 1, 8, dt); D(K, 'cock', 1, 8, dt); K.vx = 0; if (!m.c) { m.c = 1; Sound.play('growl', 1.2); m.tx = F.mech.x; } return; }
        if (t < tl + air) { const u = (t - tl) / air; if (!m.j) { m.j = 1; m.x0 = K.x; FX.splash(K.x, 30, 1.4); Sound.play('splash', 1); }
          K.x = lerp(m.x0, m.tx - K.face * (K.halfW + 30), easeInOut(u)); K.vx = 0; K.yOff = -Math.sin(u * Math.PI) * 300; D(K, 'crouch', -0.4, 10, dt); D(K, 'clubN', 0.8, 10, dt); D(K, 'clubF', 0.8, 10, dt); D(K, 'rear', 0.4, 8, dt);
          if (u > 0.7) K.strike(K.box(-60, 260, -380, 0), { dmg: 16, kb: 380, blockable: false, down: true }); return; }
        if (!m.l) { m.l = 1; K.yOff = 0; FX.splash(K.x, 70, 2.2); Sound.play('boom', 1); Cam.shake(0.6); if (K.phase >= 2) { F.spawnWave(K, 1); F.spawnWave(K, -1); } K.mem.exposed = true; }
        K.a.clubN = K.a.clubF = 1.2; D(K, 'crouch', 0.5, 6, dt); D(K, 'rear', 0, 6, dt); if (t > tl + air + 0.9) { K.mem.exposed = false; return true; } } },
    { id: 'shellspin', range: [-80, 2000], w: 2, cd: 7, phase: 3,
      run(K, t, dt) { const tl = K.T(0.6), m = K.mem.m;
        if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); D(K, 'spin', 1, 8, dt); K.vx = 0; if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('growl', 1.4); m.n = 0; } return; }
        K.a.spin = 1; K.a.roll = (K.a.roll || 0) + dt * 16; if (chance(0.7)) FX.splash(K.x, 4, 0.9);
        if (!m.go) { m.go = 1; m.x0 = K.x; m.dir = K.face; K.struck = false; Sound.play('whoosh', 1.4); }
        const far = Math.abs(K.x - m.x0) > 1100 || K.x < ARENA_L + 80 || K.x > ARENA_R - 80;
        if (far && m.n < 1) { m.n++; m.go = 0; K.face = -K.face; return; }
        if (!far) { K.vx = m.dir * 1000; K.strike(K.box(-140, 160, -320, 0), { dmg: 14, kb: 380, blockable: false, down: true }); return; }
        K.vx = 0; D(K, 'spin', 0, 6, dt); K.mem.exposed = true; if (!m.e) { m.e = t; } if (t - m.e > 0.9) { K.mem.exposed = false; return true; } } },
  ],
};

// ---------------- LUMENFANG: the lantern below ----------------
// An abyssal anglerfish as long as a pier, half under the water. A glowing lure sways, drags robots toward a mouth full of
// needles, and the whole thing can vanish below and burst up under you. In its fury it puts the city's lights out.
const LUMENFANG = {
  id: 'lumenfang', name: 'LUMENFANG', cls: 'V', hp: 1000, poise: 125, halfW: 175, height: 360, speed: 105, prefer: [60, 320], pitch: 0.55, phases: [0.66, 0.33],
  blood: '#6ad8ff', env: 'trench', cols: { main: '#141a26', dark: '#06080e', light: '#2a3448', belly: '#4a5a70', glow: '#7fe8ff', horn: '#d8e4f0' },
  intel: 'An abyssal angler as long as a pier. Do not follow the light: when the lure sways, BLOCK or DASH AWAY from the pull. It hunts from below, so watch for bubbles and get out of the red circle. When it puts the city lights out, keep your eyes on the lure.',
  anim: { swim: 0.3, lure: 0.6, lureX: 0, lureY: 0, dive: 0, gape: 0, lash: 0, dark: 0 },
  emerge: stdEmerge, teleSpot: K => [420 + K.a.lureX * 60, -340 + K.a.lureY * 40],
  hurt: K => K.a.dive > 0.5 ? [] : [K.box(40, 400, -300, -50), K.box(-320, 40, -200, -40)],
  immune: K => K.a.dive > 0.5,
  armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
  draw(K, a) {
    const c = this.cols, ph = a.ph, dk = clamp(a.dark || 0, 0, 1), jw = clamp((a.jaw || 0) * 0.35 + (a.gape || 0) * 0.45, 0, 0.85);
    if (dk > 0.01) { ctx.fillStyle = `rgba(0,2,8,${(dk * 0.72).toFixed(3)})`; ctx.fillRect(-6000, -3000, 12000, 6000); } // the lights go out
    const pts = lumenBody(a, c, ph);
    ctx.save(); ctx.translate((a.lean || 0) * 40, 0); ctx.rotate((a.head || 0) * 0.08);
    blob([30, -120, 60, -235, 170, -290, 300, -272, 408, -214, 380, -186, 250, -178, 124, -148], c.main, '#000', 4); // the skull
    ctx.save(); ctx.translate(124, -150); ctx.rotate(jw); // the lower jaw, hinged far back
    poly([0, 0, 270, 8, 262, 62, 30, 44], c.light, '#000', 3); teeth(26, 4, 266, 10, 11, 34, -1, c.horn); ctx.restore();
    poly([124, -150, 400, -196, 260 + 120 * Math.cos(jw), -150 + 260 * Math.sin(jw)], '#1a0610'); // the dark of the mouth
    teeth(140, -176, 398, -204, 12, 38, 1, c.horn);
    poly([60, -110, -20, -60, 10, -150], c.dark, '#000'); // a pectoral fin
    eye(236, -244, 7, '#dfe8ff', 0.6);
    const lx = 420 + (a.lureX || 0) * 60, ly = -340 + (a.lureY || 0) * 40, lg = clamp(a.lure || 0, 0, 2);
    ctx.strokeStyle = c.dark; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(250, -284); ctx.quadraticCurveTo(320, -420, lx, ly); ctx.stroke();
    ctx.restore();
    if (dk > 0.01) { ctx.fillStyle = `rgba(0,2,8,${(dk * 0.5).toFixed(3)})`; ctx.fillRect(-1200, -700, 1800, 800); } // the body sinks into the dark too
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 2; i < pts.length - 1; i += 2) glowDot(pts[i][0], pts[i][1] - pts[i][2] * 0.3, 10 + dk * 8, c.glow, (0.4 + 0.3 * Math.sin(ph * 2 + i)) * (1 + dk));
    const lx2 = 420 + (a.lureX || 0) * 60 + (a.lean || 0) * 40, ly2 = -340 + (a.lureY || 0) * 40;
    glowDot(lx2, ly2, 70 + lg * 90, c.glow, 0.45 + lg * 0.35); circ(lx2, ly2, 14, '#e8fbff'); ctx.restore();
  },
  passive(K, dt) {
    if (K.state !== 'move' && K.state !== 'grab') { for (const k of ['gape', 'lash', 'dive']) D(K, k, 0, 4, dt); D(K, 'jaw', 0.15, 4, dt); D(K, 'swim', 0.3, 2, dt); D(K, 'lure', 0.6 + 0.2 * Math.sin(K.a.ph * 2.2), 3, dt); D(K, 'lureX', Math.sin(K.a.ph * 0.9) * 0.3, 2, dt); D(K, 'lureY', Math.cos(K.a.ph * 0.7) * 0.3, 2, dt); }
    K.mem.darkT = (K.mem.darkT || 0) - dt; D(K, 'dark', K.mem.darkT > 0 && K.state !== 'dead' ? 1 : 0, K.mem.darkT > 0 ? 1.2 : 0.8, dt);
  },
  grabAnim(K, dt) { D(K, 'gape', 0.8, 10, dt); D(K, 'jaw', 0.5 + Math.sin(K.mt * 12) * 0.25, 20, dt); F.mech.x = K.x + K.face * (K.halfW + F.mech.halfW + 30); },
  moves: [
    stdMove({ id: 'chomp', range: [-80, 300], w: 3, cd: 1.4, tele: 0.55, act: 0.16, rec: 0.5, atk: { dmg: 13, kb: 240 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'jaw', 0.7, 10, dt); D(K, 'gape', 0.3, 10, dt); D(K, 'lean', -0.15, 8, dt); } else if (ph === 'act') { D(K, 'jaw', u < 0.5 ? 1 : 0, 34, dt); D(K, 'gape', 0.6, 30, dt); D(K, 'lean', 0.35, 26, dt); K.vx = K.face * 160; } else { D(K, 'jaw', 0.15, 6, dt); D(K, 'gape', 0, 6, dt); D(K, 'lean', 0, 6, dt); } },
      box: K => K.box(80, 420, -300, -40) }),
    stdMove({ id: 'eellash', range: [-80, 360], w: 2, cd: 3, tele: 0.6, act: 0.22, rec: 0.5, atk: { dmg: 12, kb: 340 },
      pose(K, ph, u, dt) { D(K, 'swim', 1, 6, dt); D(K, 'lash', ph === 'tele' ? -1 : ph === 'act' ? 1 : 0, ph === 'act' ? 26 : 6, dt); D(K, 'lean', ph === 'act' ? 0.2 : -0.1, 8, dt); },
      onAct(K) { FX.splash(K.x + K.face * 260, 60, 2); Sound.play('splash', 1.6); Cam.shake(0.4); }, box: K => K.box(60, 460, -260, 0) }),
    { id: 'lure', range: [60, 1500], w: 2, cd: 8,
      run(K, t, dt) { const m = K.mem.m, sway = K.T(2.0), M = F.mech;
        if (t < sway) { K.telegraph(0.7, false, 'BLOCK OR DASH AWAY!'); D(K, 'lure', 1.4 + 0.3 * Math.sin(t * 9), 8, dt); K.a.lureX = Math.sin(t * 2.4); K.a.lureY = Math.cos(t * 1.7) * 0.6; D(K, 'jaw', 0.3, 5, dt); D(K, 'gape', 0.25, 5, dt);
          if (!m.c) { m.c = 1; Sound.play('sonar'); F.radio('lure'); }
          const d = M.x - K.x; if (Math.abs(d) > K.halfW + M.halfW + 40 && M.state !== 'ko' && M.state !== 'grabbed') M.x -= sign(d) * 260 * dt * (M.state === 'block' || M.state === 'dash' ? 0.15 : 1); return; }
        const tg = K.T(0.45);
        if (t < sway + tg) { K.telegraph(1, true, 'DODGE!'); D(K, 'gape', 1, 10, dt); D(K, 'jaw', 1, 10, dt); D(K, 'lean', -0.2, 8, dt); D(K, 'lure', 0.3, 6, dt); if (!m.a) { m.a = 1; Sound.play('alarm'); } return; }
        if (t < sway + tg + 0.22) { D(K, 'lean', 0.5, 30, dt); K.vx = K.face * 300; K.strike(K.box(60, 380, -320, 0), { grab: true, dmg: 18, grabLen: 2.2, blockable: false }); return; }
        D(K, 'gape', 0, 4, dt); D(K, 'jaw', 0.2, 4, dt); D(K, 'lean', 0, 4, dt); K.mem.exposed = !K.struck; if (t > sway + tg + 1.2) { K.mem.exposed = false; return true; } } },
    { id: 'gulp', range: [140, 900], w: 1.6, cd: 6,
      run(K, t, dt) { const m = K.mem.m, tl = K.T(0.7);
        if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); D(K, 'gape', 0.6, 8, dt); D(K, 'jaw', 1, 8, dt); D(K, 'lean', -0.25, 6, dt); D(K, 'swim', 0.6, 4, dt); K.vx = 0; if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('growl', 0.6); } return; }
        if (t < tl + 0.4 && !K.struck) { if (!m.go) { m.go = 1; Sound.play('whoosh', 1.4); FX.splash(K.x, 40, 1.6); } K.vx = K.face * 1500; D(K, 'gape', 1, 20, dt); D(K, 'lean', 0.5, 20, dt); D(K, 'swim', 1, 10, dt); if (chance(0.7)) FX.splash(K.x + K.face * 200, 4, 0.8); K.strike(K.box(80, 420, -320, 0), { grab: true, dmg: 20, grabLen: 2.4, blockable: false }); return; }
        D(K, 'gape', 0, 4, dt); D(K, 'jaw', 0.2, 4, dt); D(K, 'lean', 0, 4, dt); D(K, 'swim', 0.3, 3, dt); K.mem.exposed = !K.struck; if (t > tl + 1.4) { K.mem.exposed = false; return true; } } },
    { id: 'ambush', range: [-80, 2000], w: 1.5, cd: 9,
      run(K, t, dt) { const m = K.mem.m; if (!m.ph) { m.ph = 'down'; m.t0 = t; FX.splash(K.x, 50, 2); Sound.play('splash', 2); F.radio('dive'); }
        if (m.ph === 'down') { D(K, 'dive', 1, 5, dt); K.yOff = K.a.dive * 330; if (t > 0.7) { m.ph = 'stalk'; m.t0 = t; } return; }
        if (m.ph === 'stalk') { const dx = F.mech.x - K.x; K.face = sign(dx) || K.face; K.vx = K.face * 380; if (chance(0.5)) FX.splash(K.x + K.face * 60, 2, 0.5); if (Math.abs(dx) < 40 || t - m.t0 > 2.4) { m.ph = 'mark'; m.t0 = t; K.vx = 0; F.hazard({ kind: 'ring', x: K.x, w: 140, warn: K.T(0.95), dmg: 0, col: '#ff3344', silent: true }); Sound.play('alarm'); } return; }
        if (m.ph === 'mark') { K.telegraph(1, true, 'DODGE!'); D(K, 'lure', 1.5, 6, dt); if (chance(0.5)) FX.splash(K.x + rand(-60, 60), 2, 0.6); if (t - m.t0 > K.T(0.95)) { m.ph = 'up'; m.t0 = t; K.struck = false; FX.splash(K.x, 100, 2.8); Sound.play('splash', 2.6); Sound.play('roar', 0.8, 0.8); Cam.shake(0.8); } return; }
        if (m.ph === 'up') { const u = (t - m.t0) / 0.3; D(K, 'dive', 0, 20, dt); K.yOff = Math.max(-40, 330 * (1 - u * 1.2)); D(K, 'jaw', 1, 20, dt); D(K, 'gape', 1, 20, dt); K.strike(K.box(-140, 220, -420, 0), { dmg: 17, kb: 400, blockable: false, down: true }); if (u >= 1) { m.ph = 'rec'; m.t0 = t; K.mem.exposed = true; } return; }
        K.yOff = damp(K.yOff, 0, 6, dt); D(K, 'jaw', 0.3, 4, dt); D(K, 'gape', 0, 4, dt); if (t - m.t0 > 1.15) { K.mem.exposed = false; K.yOff = 0; return true; } } },
    { id: 'blackout', range: [-80, 2000], w: 2.4, cd: 18, phase: 2, when: K => !(K.mem.darkT > 0),
      run(K, t, dt) { const m = K.mem.m; if (!m.s) { m.s = 1; K.roar(1.2, 0.6); K.mem.darkT = K.T(7); Sound.play('powerdown'); F.banner('BLACKOUT!', '#7fe8ff', 1.6); F.radio('blackout'); }
        D(K, 'lure', 1.8, 6, dt); D(K, 'jaw', 1, 6, dt); return t > 1.4; }, rest: 0.4 },
  ],
};
// 2D: the eruptions and bubble bursts these monsters leave on the water
function hazFx2(K) {
  if (typeof F === 'undefined' || !F || !F.hazards) return;
  for (const h of F.hazards) {
    if (h.kind === 'geyser') { if (!h.fired && chance(0.25)) FX.embers(h.x + rand(-30, 30), WATER - 4, 1, '#ff9a3a'); if (h.fired && !h.fx2) { h.fx2 = 1; FX.splash(h.x, 30, 1.6); FX.flash(h.x, WATER - 80, 120, '#ff8a2a'); FX.embers(h.x, WATER - 60, 24, '#ffb347'); FX.smoke(h.x, WATER - 160, 4, 'rgba(60,40,36,0.6)', 1.4); Sound.play('boom', 0.6); } }
    else if (h.kind === 'bubble') { if (!h.fired && chance(0.4)) FX.splash(h.x + rand(-40, 40), 2, 0.5); if (h.fired && !h.fx2) { h.fx2 = 1; FX.shock(h.x, WATER - 60, 200, '#b6fff0'); FX.flash(h.x, WATER - 60, 160, '#ffffff'); FX.splash(h.x, 40, 1.8); Sound.play('boom', 0.9); Sound.play('glass', 0.6); } }
  }
}
const ACT2_START = BOSSES.length; // story Act II starts here: chapters 7-9 (stages 6-8)
BOSSES.push(SCORIA, PRISMANTIS, LUMENFANG);
