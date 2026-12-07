// ===================== 19b A3 BOSSES: every monster's attacks, rebuilt for 3D =====================
// hurt: spheres [forward, up, side, radius] in the monster's own frame (first = main body / aim point)
function glob3(K, from, tx, tz, o = {}) { // lob an acid glob that lands on (tx, tz), with a landing marker
  const tt = (o.tt || 0.9) + Math.hypot(tx - from.x, tz - from.z) / 3200, g = 600, dy = 60 - from.y;
  F.projs.push(Object.assign({ own: 'kaiju', by: K, kind: 'glob', x: from.x, y: from.y, z: from.z, vx: (tx - from.x) / tt, vy: dy / tt + 0.5 * g * tt, vz: (tz - from.z) / tt, g: -g, r: 24, dmg: 6, kb: 120, blockable: true, life: tt + 1, col: '#ffd9a0', splashR: 75 }, o));
  F.mark(tx, tz, 75, '#ffd23a', tt);
}
function lead(M, t) { return [M.x + M.vx * t, M.z + M.vz * t]; }
const BOSS3 = {
  // ---------------- CARAPEX: armored crab — scuttles sideways, slams, charges ----------------
  carapex: {
    rad: 160, turn: 2.0, speed: 95, prefer: [10, 150], crab: true,
    hurt: K => [[0, 175 - K.a.rear * 10, 0, 165], [175, 150 + K.a.rear * 60, 0, 105]],
    armorMult(K) { if (K.mem.shell) { const c = K.aimPoint(); FX3.sparks(c.x, c.y, c.z, 6, '#ffe0a0', 6); return 0.15; } if (K.mem.exposed) return 1.6; return 1; },
    moves: [
      std3({ id: 'snap', range: [-80, 230], w: 3, cd: 1.1, tele: 0.55, act: 0.14, rec: 0.45, atk: { dmg: 9, kb: 170 },
        area: K => A3S.sec(K, 250, 0.42),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'clawN', -0.45, 10, dt); D(K, 'pinch', 0, 12, dt); D(K, 'lean', -0.08, 8, dt); } else if (ph === 'act') { D(K, 'clawN', 1.25, 30, dt); K.a.pinch = u > 0.5 ? 1 : 0; D(K, 'lean', 0.12, 20, dt); K.fwdV(140); } else { D(K, 'clawN', 0, 6, dt); D(K, 'pinch', 1, 6, dt); D(K, 'lean', 0, 6, dt); } } }),
      std3({ id: 'sweep', range: [-80, 250], w: 2, cd: 2.2, tele: 0.75, act: 0.2, rec: 0.55, atk: { dmg: 13, kb: 280 },
        area: K => A3S.sec(K, 270, 1.3),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 0.9, 8, dt); D(K, 'clawN', 0.4, 8, dt); D(K, 'lean', -0.12, 6, dt); } else if (ph === 'act') { D(K, 'upN', -0.2, 26, dt); D(K, 'clawN', 1.2, 26, dt); D(K, 'lean', 0.18, 20, dt); } else { D(K, 'upN', 0, 6, dt); D(K, 'clawN', 0, 6, dt); D(K, 'lean', 0, 6, dt); } } }),
      std3({ id: 'slam', range: [-80, 260], w: 2, cd: 4.5, tele: 1.0, act: 0.18, rec: 1.25, unblock: true, label: 'DODGE!', atk: { dmg: 18, kb: 420, down: true },
        area: K => A3S.at(K, 220, 190),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'rear', 1, 4, dt); D(K, 'upN', 1.3, 5, dt); D(K, 'upF', 1.3, 5, dt); D(K, 'jaw', 1, 5, dt); } else if (ph === 'act') { D(K, 'rear', -0.15, 30, dt); D(K, 'upN', -0.3, 30, dt); D(K, 'upF', -0.3, 30, dt); } else { D(K, 'rear', 0, 2, dt); D(K, 'upN', 0, 3, dt); D(K, 'upF', 0, 3, dt); D(K, 'jaw', 0.2, 4, dt); } },
        onAct(K) { const a = A3S.at(K, 220, 190); FX3.splash(a.x, a.z, 70, 2.2); Sound.play('boom', 1.2); Sound.play('splash', 2); Cam.shake(0.7); if (K.phase >= 2) F.spawnRing(a.x, a.z, { by: K, col: K.def.blood }); },
        onRec(K) { K.mem.exposed = true; F.radio('exposed'); }, onEnd(K) { K.mem.exposed = false; } }),
      std3({ id: 'bubbles', range: [140, 2000], w: 2, cd: 2.6, tele: 0.55, act: 0.4, rec: 0.5, front: 0.5, atk: {},
        pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0 : 1, 10, dt); D(K, 'lean', ph === 'act' ? 0.1 : -0.05, 8, dt);
          if (ph === 'act') { const n = K.phase > 1 ? 5 : 3; if (Math.floor(u * n) >= (K.mem.m.n || 0) && (K.mem.m.n || 0) < n) { const i = K.mem.m.n = (K.mem.m.n || 0) + 1, M = K.foe, [lx, lz] = lead(M, 0.5), [fx, fz] = K.local(180); glob3(K, { x: fx, y: K.y + 130, z: fz }, lx + rand(-1, 1) * 120 * (i > 1 ? 1 : 0), lz + rand(-1, 1) * 120 * (i > 1 ? 1 : 0)); Sound.play('splash', 0.3); } } } }),
      { id: 'shell', range: [-80, 320], w: 1.5, cd: 7, front: 9, when: K => K.foe.state !== 'idle' || chance(0.4),
        run(K, t, dt) { K.mem.shell = t < 1.7; D(K, 'shell', t < 1.7 ? 1 : 0, 8, dt); D(K, 'clawN', -0.2, 6, dt); K.track(dt, 0.6); if (t < 0.1 && !K.mem.m.s) { K.mem.m.s = 1; F.radio('shell'); Sound.play('clang', 0.5); } if (t > 1.9) { K.mem.shell = false; return true; } }, rest: 0.2 },
      { id: 'charge', range: [200, 2000], w: 2, cd: 4, phase: 2, front: 0.5,
        run(K, t, dt) { const m = K.mem.m, tl = K.T(0.7);
          if (t < tl) { K.telegraph(t / tl, false, 'SIDESTEP!'); K.track(dt, t < tl * 0.7 ? 1.4 : 0.15); D(K, 'lean', 0.2, 8, dt); D(K, 'clawN', 0.6, 8, dt);
            if (!m.c) { m.c = 1; Sound.play('growl', 0.8); K.decal(Q => ({ s: 'rect', x: Q.x, z: Q.z, yaw: Q.yaw, len: Math.min(1500, Q.dist() + 420), w: Q.rad * 0.9 }), false, tl); } K.vx = K.vz = 0; return; }
          if (!m.go) { m.go = 1; m.x0 = K.x; m.z0 = K.z; Sound.play('roar', 0.6, 1.1); }
          if (t < tl + 1.2 && !K.struck && Math.hypot(K.x - m.x0, K.z - m.z0) < 1500) { K.fwdV(780); if (chance(0.6)) FX3.splash(K.x, K.z, 4, 0.8); const [fx, fz] = K.local(K.rad * 0.6); K.strikeArea({ s: 'circle', x: fx, z: fz, r: K.rad * 0.8 }, { dmg: 12, kb: 330, blockable: true }); return; }
          approach2(K, 0, 0, 2400 * dt); D(K, 'lean', 0, 6, dt); D(K, 'clawN', 0, 6, dt); return t > tl + 1.7; } },
      std3({ id: 'grab', range: [-80, 200], w: 2, cd: 6, phase: 2, tele: 0.75, act: 0.2, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 16, grabLen: 2.0 },
        area: K => A3S.sec(K, 240, 0.55),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'clawN', -0.3, 8, dt); D(K, 'pinch', 0, 10, dt); } else if (ph === 'act') { D(K, 'clawN', 1.3, 30, dt); K.fwdV(260); } else { D(K, 'clawN', 0, 5, dt); D(K, 'pinch', 1, 5, dt); } } }),
    ],
    grabAnim(K, dt) { D(K, 'clawN', 1.0, 10, dt); K.a.pinch = 1; D(K, 'upN', 0.5 + Math.sin(K.mt * 9) * 0.1, 8, dt); },
    onPhase(K, p) { K.maxPoise = CARAPEX.poise * (p >= 3 ? 1.3 : 1.15); },
  },
  // ---------------- VOLTMAW: storm serpent — lightning circles, tail lash all around it ----------------
  voltmaw: {
    rad: 130, turn: 2.6, speed: 110, prefer: [60, 260],
    hurt: K => [[-20, 150, 0, 135], [70, 250, 0, 95], [130 + K.a.hx * 0.9, 320 - K.a.hy, 0, 80]],
    passive(K, dt) { if (K.state !== 'move') { D(K, 'hx', 0, 4, dt); D(K, 'hy', Math.sin(K.a.ph * 1.3) * 10, 4, dt); D(K, 'charge', 0, 3, dt); D(K, 'jaw', 0.1, 4, dt); D(K, 'coil', 0, 3, dt); } if (K.phase >= 2 && chance(dt * 0.6)) { const c = K.aimPoint(); FX3.sparks(c.x + rand(-100, 100), c.y + rand(-60, 120), c.z + rand(-100, 100), 5, '#9ff', 5); } },
    moves: [
      std3({ id: 'bite', range: [-80, 260], w: 3, cd: 1.3, tele: 0.5, act: 0.16, rec: 0.5, atk: { dmg: 12, kb: 230 },
        area: K => A3S.sec(K, 290, 0.36),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'hx', -70, 8, dt); D(K, 'hy', -30, 8, dt); D(K, 'jaw', 1, 10, dt); } else if (ph === 'act') { D(K, 'hx', 200, 30, dt); D(K, 'hy', 60, 30, dt); if (u > 0.7) K.a.jaw = 0; } else { D(K, 'hx', 0, 5, dt); D(K, 'hy', 0, 5, dt); } } }),
      std3({ id: 'lash', range: [-80, 240], w: 2, cd: 2, tele: 0.6, act: 0.18, rec: 0.5, front: 9, track: 0, atk: { dmg: 10, kb: 260 },
        when: (K, g, rel) => Math.abs(rel) > 0.8 || chance(0.5), area: K => A3S.around(K, 240),
        pose(K, ph, u, dt) { D(K, 'coil', ph === 'tele' ? -0.6 : ph === 'act' ? 0.9 : 0, ph === 'act' ? 30 : 7, dt); D(K, 'hx', ph === 'act' ? 80 : 0, 10, dt); if (ph === 'act') K.yaw += dt * 9; },
        onAct(K) { FX3.splash(K.x, K.z, 40, 1.6); FX3.shock(K.x, 90, K.z, K.rad + 240, '#9ff'); } }),
      std3({ id: 'bolt', range: [120, 2000], w: 2.5, cd: 2.2, tele: 0.55, act: 0.5, rec: 0.4, front: 0.5, atk: {},
        pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.1 : 1, 10, dt); D(K, 'charge', ph === 'tele' ? 1 : 0.2, 8, dt); D(K, 'hy', -40, 6, dt);
          if (ph === 'act') { const n = K.phase >= 3 ? 3 : K.phase >= 2 ? 2 : 1; if (Math.floor(u * n) >= (K.mem.m.n || 0) && (K.mem.m.n || 0) < n) { K.mem.m.n = (K.mem.m.n || 0) + 1; const h = K.hurtSpheres()[2], M = K.foe, c = M.center(), L = Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) || 1;
            F.projs.push({ own: 'kaiju', by: K, tgt: M.phantom ? null : M, kind: 'orb', x: h.x, y: h.y, z: h.z, vx: (c.x - h.x) / L * 640, vy: (c.y - h.y) / L * 640, vz: (c.z - h.z) / L * 640, home: 1.4, spd: 640, r: 26, dmg: 10, kb: 160, blockable: true, life: 3.2, col: '#5ff3ff' }); Sound.play('zap'); } } } }),
      { id: 'strike', range: [-80, 2000], w: 2, cd: 4, front: 9,
        run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; K.roar(0.5, 1.6); const M = K.foe, n = 1 + K.phase; for (let i = 0; i < n; i++) { const [lx, lz] = lead(M, 0.35), a = rand(TAU), d = i === 0 ? 0 : rand(160, 330); F.hazard({ by: K, kind: 'strike', x: lx + Math.cos(a) * d, z: lz + Math.sin(a) * d, r: 95, warn: K.T(1.05) + i * 0.3, dmg: 14, stun: 0.7, col: '#9ff' }); } }
          D(K, 'charge', 1, 6, dt); D(K, 'hy', -70, 5, dt); D(K, 'jaw', 0.8, 6, dt); K.track(dt, 0.5); K.telegraph(0.5, true, 'DODGE!'); return t > 1.6; }, rest: 0.6 },
      { id: 'storm', range: [150, 2000], w: 1.6, cd: 6, phase: 2, front: 0.6,
        run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; K.roar(0.6, 1.4); const M = K.foe, a = yawTo(M.x - K.x, M.z - K.z), f = a3f(a); for (let i = 0; i < 7; i++) { const d = 260 + i * 230; F.hazard({ by: K, kind: 'strike', x: K.x + f[0] * d, z: K.z + f[1] * d, r: 105, warn: K.T(0.95) + i * 0.13, dmg: 15, stun: 0.7, col: '#9ff' }); } }
          D(K, 'charge', 1, 6, dt); D(K, 'hy', -80, 5, dt); D(K, 'jaw', 1, 6, dt); K.telegraph(0.6, true, 'SIDESTEP!'); return t > 2.0; }, rest: 0.5 },
      std3({ id: 'nova', range: [-80, 200], w: 2, cd: 5, tele: 1.05, act: 0.25, rec: 0.7, front: 9, track: 0.4, unblock: true, label: 'BACK OFF!', atk: { dmg: 20, kb: 400, down: true },
        area: K => A3S.around(K, 290),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'charge', 1, 4, dt); D(K, 'coil', 0.5, 4, dt); if (chance(0.3)) Sound.play('zap'); } else if (ph === 'act') { K.a.charge = 1.5; } else D(K, 'charge', 0, 4, dt); },
        onAct(K) { FX3.shock(K.x, 200, K.z, K.rad + 290, '#9ff'); FX3.flash(K.x, 220, K.z, 300, '#9ff'); FX3.sparks(K.x, 220, K.z, 40, '#cff', 14); Sound.play('zap'); Sound.play('boom', 0.6); Cam.shake(0.5); World.flash = 0.6; } }),
    ],
    onPhase(K, p) { World.env = Object.assign({}, World.env, { bolts: 2.4 + p }); },
  },
  // ---------------- RIPJAW: shark brute — fast punches, pounces, hunts you from underwater ----------------
  ripjaw: {
    rad: 125, turn: 3.0, speed: 140, prefer: [20, 170],
    hurt: K => K.a.dive > 0.5 ? [] : [[0, 260, 0, 140], [115, 350, 0, 80]],
    immune: K => K.a.dive > 0.5,
    armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
    passive(K, dt) { if (K.state !== 'move') { D(K, 'pN', 0, 6, dt); D(K, 'pF', 0, 6, dt); D(K, 'crouch', 0, 5, dt); D(K, 'jaw', 0.15, 5, dt); D(K, 'lean', 0.1, 4, dt); D(K, 'dive', 0, 5, dt); } },
    moves: [
      std3({ id: 'hook', range: [-80, 220], w: 3, cd: 1.4, tele: 0.45, act: 0.15, rec: 0.42, atk: { dmg: 12, kb: 210 },
        area: K => A3S.sec(K, 250, 0.48),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'pN', -0.6, 10, dt); D(K, 'lean', -0.1, 8, dt); } else if (ph === 'act') { D(K, 'pN', 1.3, 32, dt); D(K, 'lean', 0.3, 24, dt); K.fwdV(160); } else { D(K, 'pN', 0, 6, dt); D(K, 'lean', 0.1, 6, dt); } } }),
      { id: 'flurry', range: [-80, 200], w: 2, cd: 3.4,
        run(K, t, dt) { const tl = K.T(0.5), gap = K.T(0.38), m = K.mem.m;
          if (t < tl) { K.telegraph(t / tl); K.track(dt); D(K, 'pF', -0.5, 10, dt); D(K, 'jaw', 0.6, 8, dt); if (!m.c) { m.c = 1; Sound.play('growl', 1.1); } return; }
          const i = Math.floor((t - tl) / gap), u = ((t - tl) % gap) / gap; if (i > 2) { D(K, 'pN', 0, 6, dt); D(K, 'pF', 0, 6, dt); return t > tl + gap * 3 + 0.5; }
          if (i !== m.i) { m.i = i; K.struck = false; m.tok = {}; K.mem.m.tok = m.tok; F.decals.push({ fn: Q => A3S.sec(Q, 240, 0.5), K, m, tok: m.tok, col: '#ffd23a', t: 0, dur: gap * 0.42 }); }
          const key = i === 1 ? 'pF' : 'pN';
          if (u < 0.42) { K.telegraph(1); K.track(dt, 1.2); D(K, key, -0.45, 20, dt); if (!m['w' + i] && u > 0.3) { m['w' + i] = 1; Sound.play('whoosh', 0.8); } }
          else { D(K, key, 1.3, 34, dt); K.fwdV(120); if (u < 0.78) K.strikeArea(A3S.sec(K, 240, 0.5), { dmg: i === 2 ? 11 : 7, kb: i === 2 ? 260 : 90, blockable: true, stun: 0.3 }); }
          D(K, 'jaw', i === 2 ? 1 : 0.4, 20, dt); } },
      { id: 'pounce', range: [170, 2000], w: 2, cd: 3.5, front: 0.6,
        run(K, t, dt) { const tl = K.T(0.6), air = 0.62, m = K.mem.m;
          if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); K.track(dt, 1.5); D(K, 'crouch', 1, 8, dt); K.vx = K.vz = 0; if (!m.c) { m.c = 1; Sound.play('growl', 1); Sound.play('alarm'); } const M = K.foe; [m.tx, m.tz] = lead(M, 0.3); if (!m.dec) { m.dec = 1; K.decal(() => ({ s: 'circle', x: m.tx, z: m.tz, r: 175 }), true, tl + air); } return; }
          if (t < tl + air) { const u = (t - tl) / air; if (!m.j) { m.j = 1; m.x0 = K.x; m.z0 = K.z; const d = Math.hypot(m.tx - K.x, m.tz - K.z) || 1, back = Math.min(d, K.rad * 0.4); m.ex = m.tx - (m.tx - K.x) / d * back; m.ez = m.tz - (m.tz - K.z) / d * back; FX3.splash(K.x, K.z, 30, 1.4); Sound.play('splash', 1); }
            K.x = lerp(m.x0, m.ex, easeInOut(u)); K.z = lerp(m.z0, m.ez, easeInOut(u)); K.vx = K.vz = 0; K.y = Math.sin(u * Math.PI) * 280; D(K, 'crouch', -0.4, 10, dt); D(K, 'pN', 1, 10, dt); D(K, 'pF', 1, 10, dt);
            if (u > 0.82) K.strikeArea({ s: 'circle', x: m.tx, z: m.tz, r: 175 }, { dmg: 16, kb: 340, blockable: false, down: true }); return; }
          if (!m.l) { m.l = 1; K.y = 0; FX3.splash(K.x, K.z, 60, 2); FX3.ring(K.x, K.z, 220, 'rgba(220,240,255,0.6)'); Sound.play('boom', 0.8); Cam.shake(0.5); }
          D(K, 'crouch', 0, 5, dt); D(K, 'pN', 0, 5, dt); D(K, 'pF', 0, 5, dt); return t > tl + air + 0.6; } },
      { id: 'dive', range: [-80, 2000], w: 1.6, cd: 9, front: 9,
        run(K, t, dt) { const m = K.mem.m, M = K.foe;
          if (!m.ph) { m.ph = 'down'; m.t0 = t; FX3.splash(K.x, K.z, 50, 2); Sound.play('splash', 2); F.radio('dive'); }
          if (m.ph === 'down') { D(K, 'dive', 1, 5, dt); K.y = -K.a.dive * 330; if (t > 0.7) { m.ph = 'stalk'; m.t0 = t; } return; }
          if (m.ph === 'stalk') { K.y = -330; K.a.dive = 1; K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), 4 * dt); K.fwdV(430); if (chance(0.5)) { const [fx, fz] = K.local(-20); FX3.splash(fx, fz, 2, 0.5); }
            if (Math.hypot(M.x - K.x, M.z - K.z) < 60 || t - m.t0 > 2.4) { m.ph = 'mark'; m.t0 = t; K.vx = K.vz = 0; m.x = K.x; m.z = K.z; K.decal(() => ({ s: 'circle', x: m.x, z: m.z, r: 165 }), true, K.T(0.95)); Sound.play('alarm'); } return; }
          if (m.ph === 'mark') { K.vx = K.vz = 0; K.telegraph(1, true, 'DODGE!'); if (chance(0.5)) FX3.splash(K.x + rand(-60, 60), K.z + rand(-60, 60), 2, 0.6); if (t - m.t0 > K.T(0.95)) { m.ph = 'up'; m.t0 = t; K.struck = false; FX3.splash(K.x, K.z, 90, 2.6); Sound.play('splash', 2.6); Sound.play('roar', 0.8, 1.2); Cam.shake(0.8); } return; }
          if (m.ph === 'up') { const u = (t - m.t0) / 0.28; D(K, 'dive', 0, 20, dt); K.y = Math.min(60, -330 * (1 - u * 1.2)); D(K, 'jaw', 1, 20, dt); D(K, 'pN', 1.4, 20, dt); K.strikeArea({ s: 'circle', x: m.x, z: m.z, r: 165 }, { dmg: 16, kb: 380, blockable: false, down: true }); if (u >= 1) { m.ph = 'rec'; m.t0 = t; K.mem.exposed = true; } return; }
          K.y = damp(K.y, 0, 6, dt); D(K, 'jaw', 0.3, 4, dt); D(K, 'pN', 0, 4, dt); D(K, 'lean', -0.2, 4, dt); if (t - m.t0 > 1.15) { K.mem.exposed = false; K.y = 0; return true; } } },
      std3({ id: 'tail', range: [-80, 200], w: 2, cd: 2.5, front: 9, track: 0, atk: { dmg: 10, kb: 300 }, tele: 0.45, act: 0.2, rec: 0.45,
        when: (K, g, rel) => Math.abs(rel) > 1.3, area: K => A3S.around(K, 200),
        pose(K, ph, u, dt) { D(K, 'lean', ph === 'act' ? 0.3 : -0.1, 12, dt); if (ph === 'act') K.yaw += dt * 12; },
        onAct(K) { FX3.splash(K.x, K.z, 30, 1.4); } }),
      std3({ id: 'bitegrab', range: [-80, 190], w: 2, cd: 6, phase: 2, tele: 0.7, act: 0.22, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 18, grabLen: 2.2 },
        area: K => A3S.sec(K, 230, 0.5),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'jaw', 1, 8, dt); D(K, 'lean', -0.2, 6, dt); } else if (ph === 'act') { D(K, 'lean', 0.5, 30, dt); K.fwdV(300); } else { D(K, 'lean', 0.1, 5, dt); D(K, 'jaw', 0.2, 5, dt); } } }),
    ],
    grabAnim(K, dt) { D(K, 'jaw', 0.5 + Math.sin(K.mt * 12) * 0.2, 20, dt); D(K, 'lean', 0.3, 8, dt); },
  },
  // ---------------- STORMWING: flying predator — circles overhead, dive-bombs, shoot it down ----------------
  stormwing: {
    rad: 120, turn: 2.8, speed: 115, prefer: [40, 220],
    hurt: K => [[-10, 215, 0, 125], [150, 335 - K.a.head * 50, 0, 70]],
    armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
    passive(K, dt) {
      const a = K.a;
      if (a.fly > 0.3) { a.flap = Math.sin(a.ph * 7); a.spread = damp(a.spread, 1, 4, dt); if (Math.sin(a.ph * 7) > 0.97) Sound.play('whoosh', 0.35); }
      else { a.flap = damp(a.flap, 0.3 + Math.sin(a.ph * 1.5) * 0.1, 4, dt); if (K.state !== 'move') a.spread = damp(a.spread, 0.45, 3, dt); }
      if (K.state !== 'move') { D(K, 'jaw', 0.1, 4, dt); D(K, 'head', 0, 4, dt); if (K.state !== 'stagger') D(K, 'fly', 0, 4, dt); }
    },
    onStagger(K) { if (K.y > 60) K.mem.crash = true; },
    staggerAnim(K, dt) { if (K.y > 0) { K.y = Math.max(0, K.y - dt * 900); D(K, 'fly', 0, 6, dt); if (K.y <= 0 && K.mem.crash) { K.mem.crash = false; FX3.splash(K.x, K.z, 90, 2.5); Sound.play('splash', 2.5); Sound.play('boom', 1); Cam.shake(0.8); } } },
    moves: [
      std3({ id: 'peck', range: [-80, 260], w: 3, cd: 1.1, tele: 0.45, act: 0.14, rec: 0.45, atk: { dmg: 11, kb: 200 },
        area: K => A3S.sec(K, 260, 0.36),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'head', -1, 10, dt); D(K, 'jaw', 1, 10, dt); } else if (ph === 'act') { D(K, 'head', 1.4, 34, dt); K.fwdV(150); if (u > 0.7) K.a.jaw = 0; } else D(K, 'head', 0, 6, dt); } }),
      std3({ id: 'wingslash', range: [-80, 260], w: 2, cd: 2.2, tele: 0.65, act: 0.2, rec: 0.5, atk: { dmg: 14, kb: 300 },
        area: K => A3S.sec(K, 270, 1.45),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'spread', 1, 8, dt); D(K, 'flap', -1, 8, dt); } else if (ph === 'act') { D(K, 'flap', 1.2, 30, dt); } else { D(K, 'spread', 0.45, 5, dt); } },
        onAct(K) { const [x, z] = K.local(160); FX3.splash(x, z, 30, 1.2); } }),
      std3({ id: 'tailspin', range: [-80, 230], w: 2, cd: 2.6, tele: 0.55, act: 0.3, rec: 0.5, front: 9, track: 0, atk: { dmg: 12, kb: 260 },
        when: (K, g, rel) => Math.abs(rel) > 0.9 || chance(0.4), area: K => A3S.around(K, 220),
        pose(K, ph, u, dt) { D(K, 'tail', ph === 'act' ? 1.5 : ph === 'tele' ? -0.5 : 0, 12, dt); if (ph === 'act') K.yaw += dt * 14; },
        onAct(K) { FX3.splash(K.x, K.z, 30, 1.3); } }),
      { id: 'flight', range: [-80, 2000], w: 2, cd: 8, front: 9,
        run(K, t, dt) {
          const m = K.mem.m, M = K.foe;
          if (!m.ph) { m.ph = 'up'; m.t0 = t; m.n = 0; m.dir = pick([-1, 1]); m.ang = yawTo(K.x - M.x, K.z - M.z); Sound.play('roar', 0.8, 1.7); FX3.splash(K.x, K.z, 60, 2); F.radio('flight'); K.mem.flyHits = 0; }
          const el = t - m.t0, sets = K.phase >= 2 ? 3 : 2;
          if (K.mem.flyHits >= 2) { K.mem.flyHits = 0; K.stagger(2.0); F.radio('shotdown'); return true; }
          const orbit = () => { m.ang += dt * 0.6 * m.dir; const tx = M.x + Math.cos(m.ang) * 540, tz = M.z - Math.sin(m.ang) * 540; approach2(K, clamp((tx - K.x) * 2.5, -700, 700), clamp((tz - K.z) * 2.5, -700, 700), 1600 * dt); K.track(dt, 2); K.y = damp(K.y, 320 + Math.sin(t * 3) * 14, 4, dt); };
          if (m.ph === 'up') { D(K, 'fly', 1, 4, dt); K.y = easeOut(el / 0.9) * 320; approach2(K, 0, 0, 600 * dt); K.track(dt); if (el > 0.9) { m.ph = 'hover'; m.t0 = t; } return; }
          if (m.ph === 'hover') { orbit(); if (el > K.T(0.8) && m.n < sets) { m.n++; m.ph = m.n === sets ? 'divewarn' : 'acid'; m.t0 = t; } return; }
          if (m.ph === 'acid') { orbit(); D(K, 'jaw', 1, 10, dt); K.telegraph(Math.min(1, el / K.T(0.5)));
            if (el > K.T(0.5) && !m.fired) { m.fired = 1; Sound.play('splash', 0.4); const h = K.hurtSpheres()[1], [lx, lz] = lead(M, 0.4); for (let i = 0; i < 3 + K.phase; i++) { const a = rand(TAU), d = i === 0 ? 0 : rand(90, 260); glob3(K, h, lx + Math.cos(a) * d, lz + Math.sin(a) * d, { col: '#ff8af0', dmg: 7, tt: 0.7 }); } }
            if (el > K.T(0.5) + 0.7) { m.fired = 0; m.ph = 'hover'; m.t0 = t; } return; }
          if (m.ph === 'divewarn') { if (!m.mk) { m.mk = 1; m.tx = M.x; m.tz = M.z; K.decal(() => ({ s: 'circle', x: m.tx, z: m.tz, r: 170 }), true, K.T(0.95)); Sound.play('alarm'); Sound.play('roar', 0.6, 1.9); }
            K.telegraph(1, true, 'DODGE!'); approach2(K, 0, 0, 1400 * dt); K.yaw = turnTo(K.yaw, yawTo(m.tx - K.x, m.tz - K.z), 5 * dt); D(K, 'spread', 1.1, 6, dt);
            if (el > K.T(0.95)) { m.ph = 'dive'; m.t0 = t; m.x0 = K.x; m.z0 = K.z; m.y0 = K.y; K.struck = false; } return; }
          if (m.ph === 'dive') { const u = Math.min(1, el / 0.34); K.x = lerp(m.x0, m.tx, u); K.z = lerp(m.z0, m.tz, u); K.y = lerp(m.y0, 0, u * u); K.vx = K.vz = 0; K.pitch = -0.5 * (1 - u); D(K, 'spread', 0.3, 20, dt);
            if (u > 0.7) K.strikeArea({ s: 'circle', x: m.tx, z: m.tz, r: 170 }, { dmg: 19, kb: 380, blockable: false, down: true });
            if (u >= 1) { m.ph = 'land'; m.t0 = t; K.pitch = 0; FX3.splash(K.x, K.z, 100, 2.6); FX3.ring(K.x, K.z, 300, 'rgba(220,240,255,0.6)'); Sound.play('boom', 1.2); Sound.play('splash', 2.5); Cam.shake(0.8); K.mem.exposed = true; K.a.fly = 0; } return; }
          if (m.ph === 'land') { K.y = 0; D(K, 'fly', 0, 8, dt); D(K, 'head', -0.6, 4, dt); if (el > 1.25) { K.mem.exposed = false; return true; } return; }
        }, rest: 0.4 },
    ],
    onDamaged(K, dmg, atk) { if (K.a.fly > 0.5 && atk.kind !== 'punch' && atk.kind !== 'upper') K.mem.flyHits = (K.mem.flyHits || 0) + 1; },
  },
  // ---------------- HADAL: the abyssal titan — tentacles, a sweeping beam, the final blast ----------------
  hadal: {
    rad: 190, turn: 1.5, speed: 80, prefer: [30, 230],
    hurt: K => [[-20, 230, 0, 215], [110, 440, 0, 125]],
    armorMult(K) { return K.mem.exposed ? 1.4 : 1; },
    passive(K, dt) { if (K.state !== 'move') { D(K, 'armN', 0, 4, dt); D(K, 'armF', 0, 4, dt); D(K, 'upN', 0, 4, dt); D(K, 'upF', 0, 4, dt); D(K, 'beam', 0, 3, dt); D(K, 'jaw', 0.15, 3, dt); } },
    moves: [
      std3({ id: 'claw', range: [-80, 280], w: 3, cd: 1.2, tele: 0.6, act: 0.2, rec: 0.5, atk: { dmg: 12, kb: 260 },
        area: K => A3S.sec(K, 320, 0.9),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 0.7, 8, dt); D(K, 'armN', -0.2, 8, dt); } else if (ph === 'act') { D(K, 'upN', -0.2, 28, dt); D(K, 'armN', 1.3, 28, dt); } else { D(K, 'upN', 0, 5, dt); D(K, 'armN', 0, 5, dt); } },
        onAct(K) { const [x, z] = K.local(260); FX3.splash(x, z, 30, 1.4); } }),
      std3({ id: 'tentsweep', range: [-80, 240], w: 2, cd: 3, front: 9, track: 0, tele: 0.55, act: 0.25, rec: 0.5, atk: { dmg: 10, kb: 300 },
        when: (K, g, rel) => Math.abs(rel) > 1.3, area: K => A3S.around(K, 250),
        pose(K, ph, u, dt) { D(K, 'jaw', 0.6, 6, dt); D(K, 'lean', ph === 'act' ? 0.2 : -0.1, 8, dt); },
        onAct(K) { FX3.splash(K.x, K.z, 50, 2); FX3.shock(K.x, 70, K.z, K.rad + 250, '#3a8bff'); } }),
      { id: 'tentacles', range: [-80, 2000], w: 2.2, cd: 4.2, front: 9,
        run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; Sound.play('growl', 0.6); const M = K.foe, n = 2 + K.phase; for (let i = 0; i < n; i++) { const [lx, lz] = lead(M, 0.4), a = rand(TAU), d = i === 0 ? 0 : rand(140, 420); F.hazard({ by: K, kind: 'tentacle', x: lx + Math.cos(a) * d, z: lz + Math.sin(a) * d, r: 80, warn: K.T(1.0) + i * 0.22, dmg: 13, stun: 0.6, col: '#3a8bff' }); } }
          K.telegraph(0.6, true, 'DODGE!'); K.track(dt, 0.5); D(K, 'jaw', 0.7, 5, dt); D(K, 'upN', 0.4, 5, dt); D(K, 'upF', 0.4, 5, dt); return t > 1.5 + K.phase * 0.2; }, rest: 0.5 },
      { id: 'beam', range: [60, 2000], w: 2, cd: 8, front: 0.6,
        run(K, t, dt) { const tl = K.T(1.25), m = K.mem.m, M = K.foe, fire = 1.7;
          const mouth = Q => { const [x, z] = Q.local(200 * Q.scale); return { x, y: Q.y + 425 * Q.scale, z }; };
          if (t < tl) { K.telegraph(t / tl, false, 'PARRY IT!'); K.track(dt, 0.8); D(K, 'jaw', 1, 5, dt); D(K, 'beam', t / tl, 10, dt);
            if (!m.c) { m.c = 1; Sound.play('charge', 1.3); K.decal(Q => { const o = mouth(Q); return { s: 'rect', x: o.x, z: o.z, yaw: Q.yaw, len: 2600, w: 50 }; }, false, tl); } return; }
          if (t < tl + fire) { D(K, 'beam', 1, 20, dt); if (!m.f) { m.f = 1; Sound.play('plasma'); Sound.play('roar', 0.7, 0.9); Cam.shake(0.4); F.radio('beam'); }
            K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), 0.5 * dt * (K.phase >= 3 ? 1.35 : 1)); // slow sweep: strafe to outrun it
            const o = mouth(K); F.beam3 = { x: o.x, y: o.y, z: o.z, yaw: K.yaw, len: 2600, w: 50, col: '#9fd0ff', t: t - tl, K };
            m.tick = (m.tick || 0) - dt; if (m.tick <= 0) { m.tick = 0.2; K.struck = false; const r = K.strikeArea({ s: 'rect', x: o.x, z: o.z, yaw: K.yaw, len: 2600, w: 50 }, { dmg: 2.4, kb: 160, blockable: true, stun: 0.22 });
              if (r === 'parry') { F.beam3 = null; F.banner('REFLECTED!', '#9fd0ff'); FX3.flash(o.x, o.y, o.z, 260, '#9fd0ff'); K.hp -= 50; F.popup(50, o.x, o.y + 60, o.z, '#9fd0ff', 40); if (K.hp <= 0) { K.hp = 0; K.die(); } return true; } }
            return; }
          F.beam3 = null; D(K, 'beam', 0, 5, dt); D(K, 'jaw', 0.2, 5, dt); return t > tl + fire + 0.6; } },
      { id: 'spawn', range: [100, 2000], w: 1.4, cd: 7, front: 0.8,
        run(K, t, dt) { D(K, 'jaw', 1, 6, dt); K.track(dt, 0.5); if (!K.mem.m.s && t > 0.5) { K.mem.m.s = 1; K.roar(0.6, 0.9); for (let i = 0; i < 2 + K.phase; i++) { const [x, z] = K.local(K.rad + 60, (i - (1 + K.phase) / 2) * 110); F.projs.push({ own: 'kaiju', by: K, tgt: K.foe.phantom ? null : K.foe, kind: 'crawler', x, y: 60, z, vx: 0, vy: 0, vz: 0, spd: 150 + i * 25, r: 32, dmg: 5, kb: 140, blockable: true, life: 10, col: '#3a8bff', delay: i * 0.35 }); } } return t > 1.4; } },
      std3({ id: 'smash', range: [-80, 330], w: 2, cd: 5, phase: 2, tele: 0.95, act: 0.18, rec: 1.1, unblock: true, label: 'DODGE!', atk: { dmg: 17, kb: 420, down: true },
        area: K => A3S.at(K, 290, 250),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 1.4, 5, dt); D(K, 'upF', 1.4, 5, dt); D(K, 'jaw', 1, 5, dt); } else if (ph === 'act') { D(K, 'upN', -0.4, 30, dt); D(K, 'upF', -0.4, 30, dt); D(K, 'armN', 1.2, 30, dt); D(K, 'armF', 1.2, 30, dt); } else { D(K, 'upN', 0, 3, dt); D(K, 'upF', 0, 3, dt); D(K, 'armN', 0, 3, dt); D(K, 'armF', 0, 3, dt); } },
        onAct(K) { const a = A3S.at(K, 290, 250); FX3.splash(a.x, a.z, 100, 2.6); Sound.play('boom', 1.5); Cam.shake(0.9); F.spawnRing(a.x, a.z, { by: K, col: K.def.blood }); if (K.phase >= 3) F.spawnRing(a.x, a.z, { by: K, col: K.def.blood, delay: 0.45 }); },
        onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = false; } }),
      std3({ id: 'hgrab', range: [-80, 240], w: 1.5, cd: 7, phase: 2, tele: 0.8, act: 0.22, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 22, grabLen: 2.3 },
        area: K => A3S.sec(K, 260, 0.5),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'armN', -0.4, 8, dt); D(K, 'upN', 0.5, 8, dt); } else if (ph === 'act') { D(K, 'armN', 1.4, 30, dt); D(K, 'upN', 0, 30, dt); } else D(K, 'armN', 0, 5, dt); } }),
      { id: 'abyss', range: [-80, 2000], w: 6, cd: 18, phase: 3, front: 9, when: K => !K.mem.didAbyss || chance(0.25),
        run(K, t, dt) { const m = K.mem.m, chargeT = K.T(4.2) * (K.diff === DIFF.legend ? 0.9 : 1);
          if (!m.s) { m.s = 1; m.taken = 0; K.mem.didAbyss = true; K.poise = 9999; F.radio('abyss'); Sound.play('roar', 1.6, 0.5); F.abyss = { need: Math.round(K.maxHp * 0.075), got: 0, t: 0, max: chargeT, K }; }
          if (t < chargeT) { F.abyss.t = t; F.abyss.got = m.taken; K.track(dt, 0.4); D(K, 'beam', t / chargeT, 4, dt); D(K, 'jaw', 1, 4, dt); D(K, 'upN', 1.0, 3, dt); D(K, 'upF', 1.0, 3, dt); K.telegraph(1, false, 'STOP IT!');
            if (chance(dt * 10)) { const c = K.aimPoint(); FX3.sparks(c.x + rand(-150, 150), c.y + rand(0, 250), c.z + rand(-150, 150), 4, '#bfe0ff', 6); }
            if (m.taken >= F.abyss.need) { F.abyss = null; K.poise = K.maxPoise; K.stagger(2.6); F.radio('interrupt'); const c = K.aimPoint(); FX3.flash(c.x, c.y, c.z, 400, '#fff'); Sound.play('boom', 1.5); return true; }
            if (chance(dt * 8)) Sound.play('zap'); return; }
          if (!m.f) { m.f = 1; F.abyss = null; World.flash = 1; Cam.shake(1); Sound.play('boom', 2); K.struck = false; K.strikeArea({ s: 'circle', x: K.x, z: K.z, r: K.player ? 1700 : 6000 }, { dmg: 34, kb: 420, blockable: true, down: true }); const M = K.foe; FX3.flash(M.x, 200, M.z, 600, '#bfe0ff', 0.6); F.spawnRing(K.x, K.z, { by: K, col: '#bfe0ff', dmg: 0 }); }
          D(K, 'beam', 0, 3, dt); K.poise = K.maxPoise; return t > chargeT + 1.2; }, rest: 0.6 },
    ],
    onDamaged(K, dmg) { if (K.move && K.move.id === 'abyss' && K.mem.m) K.mem.m.taken = (K.mem.m.taken || 0) + dmg; },
    onPhase(K, p) { if (p === 3) { K.maxPoise = 120; K.cool.abyss = 2.5; } },
  },
  // ---------------- TETHRAX: deep-sea grasper — whips, long reaching grabs that drag you in, ink, spins, a maelstrom ----------------
  tethrax: {
    rad: 165, turn: 2.2, speed: 95, prefer: [80, 320],
    hurt: K => [[10, 230, 0, 150], [-90, 420, 0, 105], [110, 270, 0, 85]],
    armorMult(K) { return K.mem.exposed ? 1.4 : 1; },
    passive(K, dt) { if (K.state !== 'move' && K.state !== 'grab') { for (const k of ['armN', 'armF', 'upN', 'upF', 'whipN', 'whipF', 'reach', 'ink']) D(K, k, 0, 4, dt); D(K, 'jaw', 0.12, 4, dt); K.mem.exposed = false; } },
    // its grip starts where the arm caught you and reels you in to the beak
    holdDist(K, M) { const close = K.rad + M.rad + 30, u = easeInOut(clamp(K.mt / 0.8, 0, 1)); return lerp(Math.max(close, K.mem.grab0 || close), close, u); },
    grabAnim(K, dt) { const M = K.grabbed, d = M ? BOSS3.tethrax.holdDist(K, M) : K.rad + 160; K.a.reach = 1; K.a.rf = d / K.scale; K.a.rs = 0; K.a.ry = 230 / K.scale; D(K, 'upF', 0.7, 6, dt); D(K, 'armF', 0.9, 6, dt); D(K, 'whipF', 0.4, 6, dt); },
    moves: [
      std3({ id: 'twhip', range: [-80, 330], w: 3, cd: 1.3, tele: 0.5, act: 0.22, rec: 0.45, atk: { dmg: 11, kb: 280 },
        area: K => A3S.sec(K, 360, 0.95),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'whipN', -0.9, 9, dt); D(K, 'armN', 0.6, 8, dt); D(K, 'upN', 0.35, 8, dt); } else if (ph === 'act') { D(K, 'whipN', 1.1, 26, dt); D(K, 'armN', 1.1, 26, dt); D(K, 'upN', -0.1, 26, dt); } else { D(K, 'whipN', 0, 5, dt); D(K, 'armN', 0, 5, dt); D(K, 'upN', 0, 5, dt); } },
        onAct(K) { const [x, z] = K.local(300 * K.scale); FX3.splash(x, z, 30, 1.3); } }),
      std3({ id: 'tslam', range: [-80, 360], w: 2, cd: 4.5, tele: 0.85, act: 0.2, rec: 0.95, unblock: true, label: 'DODGE!', atk: { dmg: 16, kb: 400, down: true },
        area: K => A3S.at(K, 310, 230),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 1.3, 6, dt); D(K, 'upF', 1.3, 6, dt); D(K, 'armN', 0.5, 6, dt); D(K, 'armF', 0.5, 6, dt); D(K, 'jaw', 1, 6, dt); } else if (ph === 'act') { D(K, 'upN', -0.5, 30, dt); D(K, 'upF', -0.5, 30, dt); D(K, 'armN', 1.3, 30, dt); D(K, 'armF', 1.3, 30, dt); } else { for (const k of ['upN', 'upF', 'armN', 'armF']) D(K, k, 0, 3, dt); D(K, 'jaw', 0.2, 3, dt); } },
        onAct(K) { const a = A3S.at(K, 310, 230); FX3.splash(a.x, a.z, 100, 2.6); Sound.play('boom', 1.4); Cam.shake(0.8); F.spawnRing(a.x, a.z, { by: K, col: K.def.blood }); },
        onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = false; } }),
      { id: 'treach', range: [110, 950], w: 2.2, cd: 6, front: 0.5,
        run(K, t, dt) { const tl = K.T(0.8), shoot = 0.28, m = K.mem.m, L = 860 * K.scale, w = 120;
          const line = Q => { const [x, z] = Q.local(Q.rad * 0.6); return { s: 'rect', x, z, yaw: Q.yaw, len: L, w }; };
          if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); K.track(dt, t < tl * 0.7 ? 1.3 : 0); D(K, 'armN', -0.5, 6, dt); D(K, 'upN', 0.5, 6, dt); D(K, 'whipN', -0.3, 6, dt); D(K, 'jaw', 0.8, 5, dt);
            if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('growl', 0.8); K.decal(line, true, tl + shoot); if (!F.saidReach) { F.saidReach = true; F.radio('reach'); } } return; }
          if (t < tl + shoot) { const u = (t - tl) / shoot; if (!m.s) { m.s = 1; Sound.play('whoosh', 1.3); }
            K.a.reach = 1; K.a.rf = (K.rad * 0.6 + L * u) / K.scale; K.a.rs = 0; K.a.ry = (170 + 50 * Math.sin(u * Math.PI)) / K.scale; D(K, 'whipN', 0, 20, dt);
            const [x, z] = K.local(K.rad * 0.6); K.strikeArea({ s: 'rect', x, z, yaw: K.yaw, len: L * u, w }, { grab: true, dmg: 20, grabLen: 2.4, blockable: false });
            return; }
          if (!m.miss) { m.miss = 1; const [x, z] = K.local(K.rad * 0.6 + L); FX3.splash(x, z, 40, 1.6); Sound.play('splash', 1.2); } // slapped the water: wide open for a moment
          D(K, 'reach', 0, 4, dt); D(K, 'armN', 0, 3, dt); D(K, 'upN', 0, 3, dt); D(K, 'jaw', 0.2, 3, dt); K.mem.exposed = t < tl + shoot + 0.9; if (t > tl + shoot + 1.1) { K.mem.exposed = false; return true; } } },
      { id: 'tink', range: [60, 1600], w: 1.5, cd: 9, front: 0.7,
        run(K, t, dt) { const tl = K.T(0.6), m = K.mem.m, M = K.foe;
          if (t < tl) { K.telegraph(t / tl * 0.8, false, 'INK!'); K.track(dt, 1.2); D(K, 'ink', t / tl, 8, dt); D(K, 'jaw', 1, 6, dt); D(K, 'lean', -0.2, 5, dt);
            if (!m.c) { m.c = 1; Sound.play('hiss', 1); [m.tx, m.tz] = lead(M, 0.5); K.decal(() => ({ s: 'circle', x: m.tx, z: m.tz, r: 300 }), false, tl + 0.3); } return; }
          if (!m.f) { m.f = 1; Sound.play('splash', 1.6); Sound.play('hiss', 0.7); const mo = K.mouth(); // a stream of ink arcs out of the beak, then the cloud blooms where it lands
            for (let i = 0; i < 14; i++) { const u = i / 13; FX3.puff(lerp(mo.x, m.tx, u), lerp(mo.y, 60, u) + Math.sin(u * Math.PI) * 120, lerp(mo.z, m.tz, u), 'rgba(30,8,40,0.85)', 30, 0.9); }
            if (F.inkAt) F.inkAt(m.tx, m.tz, 300, 5.5, K); }
          D(K, 'ink', 0, 5, dt); D(K, 'jaw', 0.2, 4, dt); D(K, 'lean', 0.2, 6, dt); return t > tl + 0.8; } },
      { id: 'twhirl', range: [-80, 300], w: 1.6, cd: 6, phase: 2, front: 9,
        run(K, t, dt) { const tl = K.T(0.6), spin = 1.3, m = K.mem.m;
          if (t < tl) { K.telegraph(t / tl, false, 'BLOCK!'); for (const k of ['armN', 'armF']) D(K, k, 1.2, 6, dt); D(K, 'whipN', -1.2, 6, dt); D(K, 'whipF', -1.2, 6, dt); D(K, 'upN', 0.1, 6, dt); D(K, 'upF', 0.1, 6, dt);
            if (!m.c) { m.c = 1; Sound.play('growl', 0.9); K.decal(Q => A3S.around(Q, 380), false, tl + spin); } return; }
          if (t < tl + spin) { const u = (t - tl) / spin; K.yaw += dt * 9; D(K, 'whipN', -1.3, 10, dt); D(K, 'whipF', -1.3, 10, dt);
            const tick = Math.floor(u * 3); if (tick !== m.k) { m.k = tick; K.struck = false; Sound.play('whoosh', 1.2); }
            K.strikeArea(A3S.around(K, 380), { dmg: 7, kb: 330, blockable: true, stun: 0.25 }); if (chance(0.5)) { const a = rand(TAU), r = K.rad + rand(150, 380); FX3.splash(K.x + Math.cos(a) * r, K.z + Math.sin(a) * r, 4, 0.8); } return; }
          for (const k of ['armN', 'armF', 'whipN', 'whipF', 'upN', 'upF']) D(K, k, 0, 4, dt); K.mem.exposed = true; if (t > tl + spin + 0.8) { K.mem.exposed = false; return true; } } },
      { id: 'tmael', range: [-80, 1800], w: 2.4, cd: 13, phase: 3, front: 9, when: K => !K.mem.didMael || chance(0.4),
        run(K, t, dt) { const m = K.mem.m, dur = K.T(4.2), M = K.foe, R = 1500;
          if (!m.s) { m.s = 1; K.mem.didMael = true; Sound.play('roar', 1.2, 0.8); F.radio('maelstrom'); F.banner('MAELSTROM!', K.def.blood, 2); m.x = K.x; m.z = K.z; m.next = 0.8; m.ring = 0; }
          K.vx = K.vz = 0; D(K, 'jaw', 1, 5, dt); D(K, 'upN', 0.9, 4, dt); D(K, 'upF', 0.9, 4, dt); D(K, 'whipN', Math.sin(t * 4), 6, dt); D(K, 'whipF', -Math.sin(t * 4), 6, dt); K.yaw += dt * 1.2;
          if (t < dur) { K.telegraph(0.7, true, 'DASH AWAY!');
            for (const Q of F.foesOf(K)) { const dx = m.x - Q.x, dz = m.z - Q.z, d = Math.hypot(dx, dz); if (d < R && d > K.rad + Q.rad + 30 && Q.state !== 'grabbed' && Q.state !== 'ko') { const pull = 230 * (1 - d / R * 0.5) * dt * (Q.state === 'dash' ? 0.25 : 1); Q.x += dx / d * pull; Q.z += dz / d * pull; } }
            if (chance(dt * 16)) { const a = rand(TAU), r = rand(K.rad + 100, R); FX3.splash(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, 5, 1); }
            m.ring -= dt; if (m.ring <= 0) { m.ring = 0.5; FX3.ring(m.x, m.z, K.rad * 2.4, 'rgba(190,140,255,0.5)'); }
            if (t > m.next) { m.next = t + K.T(0.75); const [lx, lz] = lead(M, 0.35); F.hazard({ by: K, kind: 'tentacle', x: lx + rand(-120, 120), z: lz + rand(-120, 120), r: 85, warn: K.T(0.85), dmg: 12, stun: 0.5, col: K.def.blood }); }
            return; }
          for (const k of ['upN', 'upF', 'whipN', 'whipF']) D(K, k, 0, 3, dt); return t > dur + 0.8; }, rest: 0.6 },
    ],
  },
};
