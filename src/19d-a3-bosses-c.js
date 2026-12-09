// ===================== 19d A3 BOSSES C: the Act II monsters in 3D — Scoria, Prismantis, Lumenfang =====================
// Same rules as 19b: every attack is an area drawn on the water first (yellow = block it, red = get out of it), so what you
// see is what hits you. Their 2D versions and their BOSSES entries are in 08b, their 3D bodies in 15, their story in 23e.
Object.assign(RADIO, {
  crust: [['cmd', 'That crust eats punches, {P}! Crack it with HEAVY hits: rocket punch, combo finisher, your weapon or a throw!']],
  cracked: [['pilot', 'The crust cracked! Hit the glowing flesh, NOW!']],
  lava: [['pilot', "We're standing in lava! Move, move!"]],
  vent: [['cmd', 'Its back vents are blowing! DASH through the steam ring!']],
  molten: [['cmd', "The crust is gone for good. It's all molten now, and it's FAST!"]],
  cavit: [['pilot', 'That punch boiled the water! Block it, then step away before the bubble bursts!']],
  flash: [['cmd', 'Its eyes are lighting up! BLOCK, or turn away from it!']],
  lure: [['pilot', "Don't follow the light! BLOCK or DASH away from it!"]],
  ambush: [['cmd', 'It went under! Follow the glow in the water and get ready to dash!']],
  blackout: [['cmd', 'It just knocked out the city grid! Watch the lure, {P}. That light is your target.']],
});
// ---------- what these three leave behind on the water ----------
const AFTER3 = {
  // Scoria's lava globs leave burning pools where they land: a red patch that stings any robot standing in it
  pool(K, x, z) {
    const r = 115 * K.scale, life = K.phase >= 3 ? 6 : 4.5, dc = { fn: () => ({ s: 'circle', x, z, r }), K, col: '#ff3344', t: 0, dur: 0.35, life };
    F.decals.push(dc); (K.mem.pools || (K.mem.pools = [])).push({ x, z, r, t: 0, life, tick: 0.25, dc });
    FX3.splash(x, z, 12, 0.8); FX3.embers(x, 40, z, 16); FX3.flash(x, 40, z, 140, '#ff7a2a'); FX3.smoke(x, 60, z, 4, 'rgba(70,50,44,0.55)', 1.2); Sound.play('hiss', 0.9);
  },
  lava(K, dt) {
    const pend = K.mem.pend, P = K.mem.pools;
    if (K.state === 'dead') { if (pend) pend.length = 0; if (P) P.length = 0; return; }
    if (pend) for (let i = pend.length - 1; i >= 0; i--) { const q = pend[i]; q.t -= dt; if (q.t <= 0) { pend.splice(i, 1); this.pool(K, q.x, q.z); } }
    if (!P || !P.length) return;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life || !F.decals.includes(p.dc)) { P.splice(i, 1); continue; } // burnt out (or wiped by a story beat / finisher)
      if (chance(dt * 9)) { const a = rand(TAU), rr = Math.sqrt(Math.random()) * p.r; FX3.embers(p.x + Math.cos(a) * rr, 20, p.z + Math.sin(a) * rr, 2); }
      if (chance(dt * 3)) FX3.smoke(p.x + rand(-50, 50), 40, p.z + rand(-50, 50), 1, 'rgba(60,44,40,0.45)', 1);
      p.tick -= dt; if (p.tick > 0) continue; p.tick = 0.4;
      for (const M of F.foesOf(K)) {
        if (M.inv > 0 || M.y > 60 || M.state === 'grabbed' || Math.hypot(M.x - p.x, M.z - p.z) > p.r + M.rad * 0.5) continue;
        const d = 2 * K.diff.dmg * (M.mods ? M.mods.armor : 1); M.hp = Math.max(1, M.hp - d); if (M.stats) M.stats.taken += d; M.flashT = 0.06;
        FX3.embers(M.x, 40, M.z, 6); Sound.play('hiss', 0.5);
        if (!F.saidLava) { F.saidLava = true; F.radio('lava', M); }
      }
    }
  },
  // the sea erupts in rings around Scoria's magma slam
  geysers(K, x, z) {
    const rings = K.phase >= 2 ? 2 : 1, n0 = 6 + 2 * (K.phase - 1);
    for (let r = 0; r < rings; r++) { const n = n0 + r * 3, R = (r ? 680 : 430) * K.scale, a0 = rand(TAU);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; F.hazard({ by: K, kind: 'geyser', x: x + Math.cos(a) * R, z: z + Math.sin(a) * R, r: 85 * K.scale, warn: K.T(0.55) + r * 0.4 + i * 0.03, dmg: 12, stun: 0.5, col: '#ff6a1a' }); } }
  },
  hazFx(K, dt) { // their hazards' looks (the core game only draws lightning and tentacles): lava geysers, cavitation bubbles
    for (const h of F.hazards) {
      if (h.by !== K) continue;
      if (h.kind === 'geyser') {
        if (!h.fired) { if (chance(dt * 10)) FX3.embers(h.x + rand(-40, 40), 10, h.z + rand(-40, 40), 2); if (chance(dt * 6)) FX3.puff(h.x + rand(-30, 30), 20, h.z + rand(-30, 30), 'rgba(255,120,40,0.6)', 18, 0.4); continue; }
        if (!h.fx3) { h.fx3 = 1; FX3.splash(h.x, h.z, 36, 2.2); FX3.embers(h.x, 60, h.z, 26); FX3.flash(h.x, 90, h.z, 170, '#ff8a2a'); FX3.smoke(h.x, 160, h.z, 5, 'rgba(70,50,44,0.6)', 1.6); FX3.debris(h.x, 60, h.z, 6, '#2a2220'); Sound.play('boom', 0.6); Sound.play('hiss', 0.7); }
        if (h.ft < 0.6 && chance(dt * 30)) FX3.puff(h.x + rand(-26, 26), 40 + rand(0, 420) * (1 - h.ft), h.z + rand(-26, 26), chance(0.5) ? '#ffb04a' : '#ff5a1a', 30, 0.45);
      } else if (h.kind === 'bubble') {
        if (!h.fired) { if (chance(dt * 14)) FX3.puff(h.x + rand(-60, 60), 8, h.z + rand(-60, 60), 'rgba(200,255,245,0.7)', 10, 0.35); if (chance(dt * 6)) FX3.splash(h.x + rand(-40, 40), h.z + rand(-40, 40), 2, 0.4); continue; }
        if (!h.fx3) { h.fx3 = 1; FX3.shock(h.x, 60, h.z, h.r * 1.6, '#b6fff0'); FX3.flash(h.x, 60, h.z, 150, '#dffff8'); FX3.splash(h.x, h.z, 30, 1.6); FX3.ring(h.x, h.z, h.r * 1.4, 'rgba(200,255,245,0.8)'); Sound.play('boom', 0.5); Sound.play('glass', 0.5);
          for (const M of F.foesOf(K)) { // the burst catches robots that blocked and stayed put; one the punch already rocked is spared
            if (M.state === 'hurt' || M.state === 'down' || Math.hypot(M.x - h.x, M.z - h.z) >= h.r + M.rad * 0.6) continue;
            const r = M.receive({ dmg: 9 * K.diff.dmg, kb: 220, blockable: false, sx: h.x, sz: h.z, stun: 0.4 }); F.onMechHit(r, { sx: h.x, sz: h.z }, M); } }
      }
    }
  },
  bubble(K, f) { const [x, z] = K.local(f); F.hazard({ by: K, kind: 'bubble', x, z, r: 120 * K.scale, warn: K.T(0.55), dmg: 0, col: '#b6fff0' }); }, // dmg 0: the pop's damage is dealt in hazFx

  // where Lumenfang's lure orb hangs (the model puts it 420 ahead and 336 up, swinging with lureX / lureY)
  // a red lane that stays drawn while the charge it warns about is still running (K.decal's fades 0.3 s after the wind-up)
  rel(K, k, v, rate, dt) { if (!K.cineAnim || K.cineAnim[k] === undefined) D(K, k, v, rate, dt); }, // idle relax, unless a story scene is posing that channel
  lane(K, fn, dur, extra) { F.decals.push({ fn, K, m: K.mem.m, col: '#ff3344', t: 0, dur: Math.max(0.1, dur), life: dur + extra }); },
  lureOrb(K) { const sc = K.scale || 1, [x, z] = K.local(420 * sc, (K.a.lureX || 0) * 140 * sc); return { x, y: K.y + (336 + (K.a.lureY || 0) * 80) * sc, z }; },
  vents(K, n, col, big) { const sc = K.scale || 1; for (let i = 0; i < n; i++) { const [x, z] = K.local(rand(-80, 30) * sc, rand(-90, 90) * sc); FX3.smoke(x, K.y + 470 * sc, z, 1, col, big); } },
};
// ---------- the three monsters ----------
Object.assign(BOSS3, {
  // ---------------- SCORIA: volcanic knuckle-walker — stone fists, lava globs, a slam that makes the sea erupt, a crust that eats punches ----------------
  scoria: {
    rad: 185, turn: 1.7, speed: 80, prefer: [20, 230],
    death(K, dt) { // it slumps forward onto its fists and cools where it falls: a new rock island, not a body that sinks away
      const a = K.a, st = K.st, s = clamp((st - 0.4) / 1.6, 0, 1), rock = st >= 1.4; // after the first gush it bleeds cooling rock, not glowing lava
      a.jaw = damp(a.jaw || 0, st < 1.2 ? 1 : 0.3, 3, dt); a.lean = damp(a.lean || 0, 1.5 * s, 2, dt); a.crouch = damp(a.crouch || 0, s, 2.5, dt); a.head = damp(a.head || 0, s, 1.5, dt);
      for (const k of ['armN', 'armF']) a[k] = damp(a[k] || 0, 0.3 * s, 2, dt);
      for (const k of ['upN', 'upF', 'slam', 'vent']) a[k] = damp(a[k] || 0, 0, 3, dt);
      if (K.pitch) K.pitch = Math.abs(K.pitch) < 0.01 ? 0 : damp(K.pitch, 0, 2.2, dt); // a finisher that flipped it over: it rolls back onto its front as it settles
      if (K.y > 0 && st < 1.2) K.y = Math.max(0, K.y - dt * 700);
      if (st > 1.2 && K.y > -K.def.height * 0.3) K.y = Math.max(-K.def.height * 0.3, K.y - dt * (st - 1.2) * 160); // settles a third of the way under, never pops back up
      if (st > 0.3 && !K.mem.droar) { K.mem.droar = 1; K.roar(1.4, 0.75); }
      if (chance(dt * (rock ? 4 : 12))) { const c = K.aimPoint(); FX3.blood(c.x + rand(-80, 80), c.y, c.z + rand(-80, 80), 3, rock ? '#3a2c26' : K.def.blood); }
      if (st > 1.3 && !K.mem.dsplash) { K.mem.dsplash = 1; FX3.splash(K.x, K.z, 90, 2.5); Sound.play('splash', 2.5); Cam.shake(0.7); }
      if (st > 1.6 && st < 12 && chance(dt * 2.5)) AFTER3.vents(K, 1, 'rgba(210,210,220,0.4)', 1.5); // steam off the cooling stone
    },
    hurt: K => { const c = (K.a.crouch || 0) * 40; return [[0, 300 - c, 0, 190], [-120, 230 - c * 0.5, 0, 150], [150, 60, 165, 80], [150, 60, -165, 80], [170, 330 - c, 0, 95]]; },
    armorMult(K, atk, pt) { const m = AFTER.crustMult(K, atk); if (m < 0.6 && pt) { FX3.sparks(pt.x, pt.y, pt.z, 6, '#ffb36a', 6); FX3.debris(pt.x, pt.y, pt.z, 2, '#2a2220'); if (chance(0.5)) Sound.play('clang', 0.5); } return m; },
    onDamaged(K, dmg, atk) {
      if (AFTER.crustHit(K, dmg, atk)) { // the crust gives way: a few seconds of soft, glowing flesh
        const c = K.aimPoint(); FX3.debris(c.x, c.y, c.z, 26, '#2a2220'); FX3.embers(c.x, c.y, c.z, 34); FX3.flash(c.x, c.y, c.z, 320, '#ff8a2a'); FX3.shock(c.x, c.y, c.z, 380, '#ff8a2a');
        Sound.play('boom', 1.2); Sound.play('glass', 0.8); Cam.shake(0.6); F.banner('CRUST CRACKED!', '#ff8a2a', 1.4); F.radio('cracked');
        if (K.state === 'idle' || K.state === 'move') K.stagger(0.9);
      } else if (!K.mem.cracked && K.phase < 3 && !CRUST_HEAVY[atk.kind] && !atk.breaker && !F.saidCrust) { F.saidCrust = true; F.radio('crust'); }
    },
    passive(K, dt) {
      if (K.state === 'dead') { AFTER3.rel(K, 'crust', 1, 0.35, dt); AFTER3.rel(K, 'crack', 0, 1, dt); } else AFTER.crustTick(K, dt); // once it falls, the lava cools back into stone
      AFTER3.lava(K, dt); AFTER3.hazFx(K, dt);
      const a = K.a;
      if (K.state !== 'move' && K.state !== 'grab' && K.state !== 'dead') { for (const k of ['armN', 'armF', 'upN', 'upF', 'slam', 'crouch', 'vent']) AFTER3.rel(K, k, 0, 4, dt); AFTER3.rel(K, 'jaw', 0.12, 4, dt); if (K.state === 'idle') AFTER3.rel(K, 'lean', 0.05, 3, dt); if (!K.mem.cracked) K.mem.exposed = false; }
      if (K.state === 'dead') AFTER3.rel(K, 'heat', 0, 0.5, dt);
      else if (K.state !== 'move') AFTER3.rel(K, 'heat', K.phase >= 3 ? 1 : K.mem.cracked ? 0.8 : 0.2 + 0.15 * (K.phase - 1), 2, dt);
      a.steam = Math.max(0, (a.steam || 0) - dt * 0.14);
      if (K.state !== 'dead' && K.state !== 'hidden') {
        if (a.vent > 0.3 && chance(dt * 24)) AFTER3.vents(K, 1, 'rgba(230,230,240,0.5)', 1.8);
        else if (chance(dt * (K.phase >= 2 ? 2.5 : 1.2))) AFTER3.vents(K, 1, 'rgba(90,70,64,0.45)', 1.1); // the chimneys always smoulder
        if (K.phase >= 3 && chance(dt * 8)) { const c = K.aimPoint(); FX3.embers(c.x + rand(-120, 120), c.y + rand(-60, 160), c.z + rand(-120, 120), 3); }
      }
    },
    onPhase(K, p) {
      if (p === 2) { K.maxPoise = SCORIA.poise * 1.1; K.cool.vent = 1.2; }
      if (p === 3) {
        K.mem.molten = true; K.mem.cracked = 0; K.mem.exposed = false; K.diff = Object.assign({}, K.diff, { tele: K.diff.tele * 0.85, pace: K.diff.pace * 0.8 });
        const c = K.aimPoint(); FX3.flash(c.x, c.y, c.z, 420, '#ff8a2a'); FX3.embers(c.x, c.y, c.z, 50); FX3.debris(c.x, c.y, c.z, 30, '#2a2220'); Sound.play('boom', 1.4); Cam.shake(0.8);
        F.banner('MOLTEN!', '#ff7a1a', 1.8); F.radio('molten');
      }
    },
    grabAnim(K, dt) { D(K, 'armN', 0.8, 8, dt); D(K, 'upN', 0.7, 8, dt); D(K, 'armF', 0.6, 8, dt); D(K, 'upF', 0.5, 8, dt); D(K, 'heat', 1, 4, dt); const M = K.grabbed; if (M && chance(dt * 10)) { const c = M.center(); FX3.embers(c.x, c.y, c.z, 3); } },
    moves: [
      std3({ id: 'knuckle', range: [-80, 240], w: 3, cd: 1.3, tele: 0.55, act: 0.16, rec: 0.5, atk: { dmg: 12, kb: 260 },
        area: K => A3S.sec(K, 300, 0.7),
        pose(K, ph, u, dt) { const s = K.mem.kside ? 'F' : 'N';
          if (ph === 'tele') { D(K, 'arm' + s, -0.4, 9, dt); D(K, 'up' + s, 0.6, 9, dt); D(K, 'lean', -0.12, 8, dt); D(K, 'crouch', 0.2, 6, dt); }
          else if (ph === 'act') { D(K, 'arm' + s, 1.25, 30, dt); D(K, 'up' + s, -0.1, 30, dt); D(K, 'lean', 0.35, 22, dt); K.fwdV(150); }
          else { D(K, 'arm' + s, 0, 5, dt); D(K, 'up' + s, 0, 5, dt); D(K, 'lean', 0.05, 5, dt); D(K, 'crouch', 0, 5, dt); } },
        onAct(K) { const s = K.mem.kside ? -1 : 1, [x, z] = K.local(300 * K.scale, s * 120 * K.scale), f = a3f(K.yaw); FX3.spray(x, z, f[0], f[1], 1.2); Sound.play('thud', 1.2); },
        onEnd(K) { K.mem.kside = !K.mem.kside; } }),
      std3({ id: 'backhand', range: [-80, 230], w: 2, cd: 2.4, front: 9, track: 0, tele: 0.5, act: 0.22, rec: 0.5, atk: { dmg: 10, kb: 320 },
        when: (K, g, rel) => Math.abs(rel) > 1.3, area: K => A3S.around(K, 230),
        pose(K, ph, u, dt) { D(K, 'armF', ph === 'tele' ? -0.5 : ph === 'act' ? 1.1 : 0, ph === 'act' ? 26 : 7, dt); D(K, 'upF', ph === 'tele' ? 0.4 : ph === 'act' ? 0.1 : 0, 10, dt); D(K, 'lean', ph === 'act' ? 0.25 : -0.05, 10, dt); if (ph === 'act') K.yaw += dt * 10; },
        onAct(K) { FX3.splash(K.x, K.z, 40, 1.6); FX3.shock(K.x, 80, K.z, K.rad + 230, '#ff9a5a'); Sound.play('whoosh', 1.2); } }),
      std3({ id: 'magma', range: [-80, 300], w: 2, cd: 5, tele: 1.0, act: 0.18, rec: 1.2, unblock: true, label: 'DODGE!', atk: { dmg: 17, kb: 420, down: true },
        area: K => A3S.at(K, 270, 240),
        pose(K, ph, u, dt) {
          if (ph === 'tele') { D(K, 'slam', 1, 4.5, dt); D(K, 'lean', -0.25, 4, dt); D(K, 'heat', 1, 4, dt); D(K, 'jaw', 0.8, 5, dt); D(K, 'crouch', -0.1, 4, dt); }
          else if (ph === 'act') { D(K, 'slam', -0.3, 30, dt); D(K, 'lean', 0.45, 28, dt); D(K, 'jaw', 1, 20, dt); D(K, 'crouch', 0.6, 24, dt); }
          else { D(K, 'slam', 0, 2.5, dt); D(K, 'lean', 0.05, 2.5, dt); D(K, 'crouch', 0, 2.5, dt); D(K, 'jaw', 0.2, 4, dt); } },
        onAct(K) { const a = A3S.at(K, 270, 240); FX3.splash(a.x, a.z, 90, 2.6); FX3.embers(a.x, 60, a.z, 30); FX3.flash(a.x, 60, a.z, 260, '#ff8a2a'); FX3.debris(a.x, 60, a.z, 12, '#2a2220'); Sound.play('boom', 1.6); Sound.play('quake', 1); Cam.shake(0.9); World.flash = Math.max(World.flash, 0.25); AFTER3.geysers(K, a.x, a.z); },
        onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = !!K.mem.cracked; } }),
      { id: 'lavalob', range: [200, 2400], w: 2, cd: 4.2, front: 0.6,
        run(K, t, dt) { const tl = K.T(0.75), m = K.mem.m, n = 3 + Math.min(2, K.phase);
          if (t < tl) { K.telegraph(t / tl * 0.8); K.track(dt, 1.2); D(K, 'jaw', 1, 6, dt); D(K, 'lean', -0.3, 5, dt); D(K, 'heat', 1, 4, dt); D(K, 'upN', 0.3, 5, dt); D(K, 'upF', 0.3, 5, dt);
            if (!m.c) { m.c = 1; Sound.play('windup', 0.8); } if (chance(dt * 20)) { const mo = K.mouth(); FX3.embers(mo.x, mo.y, mo.z, 2); } return; }
          const i = Math.floor((t - tl) / 0.16);
          if (i < n && i >= (m.n || 0)) { m.n = i + 1; const M = K.foe, [lx, lz] = lead(M, 0.5), a = rand(TAU), d = i === 0 ? 0 : rand(120, 300), tx = lx + Math.cos(a) * d, tz = lz + Math.sin(a) * d, mo = K.mouth();
            glob3(K, mo, tx, tz, { col: '#ff7a2a', dmg: 7, kb: 160, r: 30, splashR: 95 });
            (K.mem.pend || (K.mem.pend = [])).push({ x: tx, z: tz, t: 0.9 + Math.hypot(tx - mo.x, tz - mo.z) / 3200 }); // the pool appears where it lands
            FX3.flash(mo.x, mo.y, mo.z, 90, '#ff8a2a'); Sound.play('splash', 0.4); Sound.play('hiss', 0.4); K.a.lean = 0.2; }
          D(K, 'jaw', t < tl + n * 0.16 ? 1 : 0.2, 8, dt); D(K, 'upN', 0, 4, dt); D(K, 'upF', 0, 4, dt); D(K, 'lean', 0.05, 4, dt);
          return t > tl + n * 0.16 + 0.5; }, rest: 0.4 },
      { id: 'shoulder', range: [180, 2000], w: 1.6, cd: 5.5, front: 0.5,
        run(K, t, dt) { const tl = K.T(0.85), m = K.mem.m, sp = K.phase >= 3 ? 1150 : 900;
          if (t < tl) { K.telegraph(t / tl, true, 'SIDESTEP!'); K.track(dt, t < tl * 0.7 ? 1.3 : 0); K.vx = K.vz = 0;
            D(K, 'crouch', 0.6, 6, dt); D(K, 'lean', 0.45, 6, dt); D(K, 'armN', -0.3, 6, dt); D(K, 'armF', -0.3, 6, dt); D(K, 'upN', 0.2, 6, dt); D(K, 'upF', 0.2, 6, dt);
            if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('windup', 1); m.len = Math.min(1500, K.dist() + 300); AFTER3.lane(K, Q => ({ s: 'rect', x: m.go ? m.x0 : Q.x, z: m.go ? m.z0 : Q.z, yaw: m.go ? m.yaw : Q.yaw, len: m.len, w: Q.rad * 0.85 + 30 }), tl, 1.8); }
            return; }
          if (!m.go) { m.go = 1; m.x0 = K.x; m.z0 = K.z; m.yaw = K.yaw; K.struck = false; Sound.play('roar', 0.7, 0.8); F.banner('SHOULDER CHARGE!', '#ff8a2a', 0.9); }
          if (!m.stop && Math.hypot(K.x - m.x0, K.z - m.z0) < m.len && !K.struck && t < tl + 2) {
            K.yaw = m.yaw; K.fwdV(sp); if (chance(0.7)) FX3.splash(K.x + rand(-80, 80), K.z + rand(-80, 80), 4, 0.9); if (chance(dt * 6)) Sound.play('thud', 0.8);
            const [fx, fz] = K.local(K.rad * 0.6); K.strikeArea({ s: 'circle', x: fx, z: fz, r: K.rad * 0.85 + 30 }, { dmg: 15, kb: 420, down: true, blockable: false }); return; }
          if (!m.stop) { m.stop = t; FX3.splash(K.x, K.z, 50, 2); Sound.play('boom', 0.8); Cam.shake(0.5); K.mem.exposed = true; }
          approach2(K, 0, 0, 2600 * dt); D(K, 'crouch', 0, 4, dt); D(K, 'lean', -0.1, 4, dt); for (const k of ['armN', 'armF', 'upN', 'upF']) D(K, k, 0, 4, dt);
          if (t - m.stop > 0.85) { K.mem.exposed = !!K.mem.cracked; return true; } } },
      { id: 'vent', range: [-80, 900], w: 2, cd: 8, phase: 2, front: 9,
        run(K, t, dt) { const tl = K.T(0.8), m = K.mem.m;
          if (t < tl) { K.telegraph(t / tl, true, 'DASH THROUGH!'); K.vx = K.vz = 0; D(K, 'vent', 0.5, 5, dt); D(K, 'crouch', 0.3, 5, dt); D(K, 'lean', -0.15, 5, dt); D(K, 'heat', 1, 4, dt);
            if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('hiss', 1); K.decal(Q => ({ s: 'ring', x: Q.x, z: Q.z, r: Q.rad + 140, w: 50 }), true, tl); }
            if (chance(dt * 16)) AFTER3.vents(K, 1, 'rgba(230,230,240,0.45)', 1.2); return; }
          if (!m.f) { m.f = 1; K.a.vent = 1; K.a.steam = 1;
            if (!F.saidVent) { F.saidVent = true; F.saidRing = true; F.radio('vent'); }
            F.spawnRing(K.x, K.z, { by: K, col: '#e8e8f0', dmg: 9, kb: 300, spd: 700, w: 50, rMax: 1700 }); if (K.phase >= 3) F.spawnRing(K.x, K.z, { by: K, col: '#ffb06a', dmg: 9, kb: 300, spd: 700, w: 50, rMax: 1700, delay: 0.45 });
            FX3.shock(K.x, 200, K.z, K.rad + 300, '#e8e8f0'); FX3.flash(K.x, K.y + 460 * K.scale, K.z, 300, '#ffd0a0'); Sound.play('hiss', 1.6); Sound.play('boom', 1); Cam.shake(0.6); }
          D(K, 'vent', t < tl + 0.8 ? 1 : 0, 3, dt); D(K, 'crouch', 0, 3, dt); D(K, 'lean', 0.05, 3, dt);
          if (t < tl + 1.2 && chance(dt * 40)) AFTER3.vents(K, 2, 'rgba(235,235,242,0.6)', 2.6);
          return t > tl + 1.3; }, rest: 0.4 },
      std3({ id: 'crush', range: [-80, 220], w: 1.6, cd: 6.5, phase: 2, tele: 0.75, act: 0.22, rec: 0.6, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 18, grabLen: 2.2 },
        area: K => A3S.sec(K, 250, 0.5),
        pose(K, ph, u, dt) {
          if (ph === 'tele') { D(K, 'armN', 0.5, 8, dt); D(K, 'armF', 0.5, 8, dt); D(K, 'upN', 0.55, 8, dt); D(K, 'upF', 0.55, 8, dt); D(K, 'lean', -0.1, 6, dt); }
          else if (ph === 'act') { D(K, 'armN', 1.1, 28, dt); D(K, 'armF', 1.1, 28, dt); D(K, 'upN', 0.15, 28, dt); D(K, 'upF', 0.15, 28, dt); D(K, 'lean', 0.35, 20, dt); K.fwdV(280); }
          else { for (const k of ['armN', 'armF', 'upN', 'upF']) D(K, k, 0, 5, dt); D(K, 'lean', 0.05, 5, dt); } } }),
    ],
  },
  // ---------------- PRISMANTIS: mantis-shrimp striker — a punch that boils the water, blinding eyes, leaps, a rolling shell ----------------
  prismantis: {
    rad: 130, turn: 3.2, speed: 140, prefer: [10, 180],
    hurt: K => K.a.spin > 0.5 ? [[-30, 150, 0, 150]] : [[0, 270 + (K.a.rear || 0) * 30, 0, 120], [-160, 170, 0, 92], [-290, 105, 0, 68], [60, 385 + (K.a.rear || 0) * 30, 0, 72]],
    armorMult(K, atk, pt) { if (K.a.spin > 0.5) { if (pt) FX3.sparks(pt.x, pt.y, pt.z, 8, '#dffff8', 7); Sound.play('clang', 0.6); return 0.35; } return K.mem.exposed ? 1.5 : 1; },
    passive(K, dt) {
      AFTER3.hazFx(K, dt);
      if (K.state !== 'move' && K.state !== 'grab') { for (const k of ['clubN', 'clubF', 'cock', 'rear', 'spin', 'crouch']) AFTER3.rel(K, k, 0, 5, dt); AFTER3.rel(K, 'eyes', 0.15, 3, dt); AFTER3.rel(K, 'jaw', 0.1, 4, dt); if (K.state === 'idle') AFTER3.rel(K, 'lean', 0, 4, dt); AFTER3.rel(K, 'tail', Math.sin(K.a.ph * 1.3) * 0.25, 3, dt); K.mem.exposed = false; }
      if (K.phase >= 2 && K.state !== 'dead' && chance(dt * 1.5)) { const h = K.hurtSpheres(), e = h[h.length - 1]; FX3.puff(e.x + rand(-30, 30), e.y + rand(0, 60), e.z + rand(-30, 30), pick(['#ff7ad8', '#7ff', '#ffd23a', '#9f7aff']), 12, 0.4); } // its eyes shimmer
    },
    onPhase(K, p) { if (p === 3) { K.cool.shellspin = 1.2; K.maxPoise = PRISMANTIS.poise * 1.2; } },
    moves: [
      std3({ id: 'cavit', range: [-80, 260], w: 3, cd: 1.6, tele: 0.34, act: 0.08, rec: 0.55, track: 1.4, atk: { dmg: 13, kb: 260 },
        area: K => A3S.sec(K, 300, 0.34),
        pose(K, ph, u, dt) { const c = K.mem.cside ? 'clubF' : 'clubN';
          if (ph === 'tele') { D(K, c, -0.3, 12, dt); D(K, 'cock', 1, 14, dt); D(K, 'rear', 0.4, 8, dt); D(K, 'eyes', 0.6, 8, dt); D(K, 'lean', -0.1, 8, dt); }
          else if (ph === 'act') { K.a[c] = lerp(-0.3, 1.15, Math.min(1, u * 2)); K.a.cock = 0; D(K, 'lean', 0.35, 40, dt); K.fwdV(200); }
          else { D(K, c, 0, 6, dt); D(K, 'rear', 0, 5, dt); D(K, 'lean', 0, 5, dt); D(K, 'eyes', 0.15, 4, dt); } },
        onAct(K) { const s = K.mem.cside ? -1 : 1, [x, z] = K.local((K.rad + 200) * K.scale, s * 40 * K.scale), y = K.y + 260 * K.scale;
          FX3.flash(x, y, z, 160, '#dffff8'); FX3.shock(x, y, z, 200, '#b6fff0'); Sound.play('hit', 1.4); Sound.play('zap', 0.5);
          AFTER3.bubble(K, K.rad + 230 * K.scale); if (!F.saidCavit) { F.saidCavit = true; F.radio('cavit'); } },
        onEnd(K) { K.mem.cside = !K.mem.cside; } }),
      { id: 'pflurry', range: [-80, 220], w: 2, cd: 3.6,
        run(K, t, dt) { const tl = K.T(0.45), gap = Math.max(0.24, K.T(0.28)), m = K.mem.m, n = 3 + Math.min(2, K.phase - 1); // a gap you can raise a guard in, even on LEGEND
          if (t < tl) { K.telegraph(t / tl); K.track(dt); D(K, 'cock', 1, 10, dt); D(K, 'rear', 0.3, 8, dt); D(K, 'eyes', 0.7, 8, dt); if (!m.c) { m.c = 1; Sound.play('windup', 1.2); K.decal(Q => A3S.sec(Q, 260, 0.45), false, tl); } return; }
          const i = Math.floor((t - tl) / gap), u = ((t - tl) % gap) / gap;
          if (i >= n) { D(K, 'clubN', 0, 6, dt); D(K, 'clubF', 0, 6, dt); D(K, 'cock', 0, 6, dt); D(K, 'rear', 0, 5, dt); D(K, 'lean', 0, 5, dt); return t > tl + gap * n + 0.5; }
          if (i !== m.i) { m.i = i; K.struck = false; m.tok = {}; F.decals.push({ fn: Q => A3S.sec(Q, 260, 0.45), K, m, tok: m.tok, col: '#ffd23a', t: 0, dur: gap * 0.42 }); }
          const key = i % 2 ? 'clubF' : 'clubN', last = i === n - 1;
          if (u < 0.42) { K.telegraph(1); K.track(dt, 1.2); D(K, key, -0.35, 20, dt); D(K, 'cock', 1, 20, dt); if (!m['w' + i] && u > 0.3) { m['w' + i] = 1; Sound.play('whoosh', 0.9); } }
          else { D(K, key, 1.15, 40, dt); K.a.cock = 0; D(K, 'lean', 0.3, 20, dt); K.fwdV(140);
            if (u < 0.78) K.strikeArea(A3S.sec(K, 260, 0.45), { dmg: last ? 10 : 5, kb: last ? 300 : 60, blockable: true, stun: last ? 0.4 : 0.15 });
            if (!m['h' + i]) { m['h' + i] = 1; const [x, z] = K.local(K.rad + 190, (i % 2 ? -1 : 1) * 40); FX3.shock(x, K.y + 250, z, 120, '#b6fff0'); Sound.play('hit', 0.9); if (last) AFTER3.bubble(K, K.rad + 230 * K.scale); } }
          D(K, 'jaw', 0.4, 20, dt); } },
      { id: 'prism', range: [-80, 1600], w: 1.5, cd: 7.5, front: 0.8,
        run(K, t, dt) { const tl = K.T(0.75), m = K.mem.m, head = () => { const h = K.hurtSpheres(); return h[h.length - 1]; };
          if (t < tl) { K.telegraph(t / tl, false, 'BLOCK THE FLASH!'); K.track(dt, 1); D(K, 'eyes', 1, 6, dt); D(K, 'rear', 0.6, 6, dt); D(K, 'clubN', -0.2, 6, dt); D(K, 'clubF', -0.2, 6, dt);
            if (!m.c) { m.c = 1; Sound.play('charge', 1.2); K.decal(Q => A3S.around(Q, 1500), false, tl); if (!F.saidFlash) { F.saidFlash = true; F.radio('flash'); } }
            if (chance(dt * 16)) { const e = head(); FX3.puff(e.x + rand(-40, 40), e.y + rand(-20, 50), e.z + rand(-40, 40), pick(['#ff7ad8', '#7ff', '#ffd23a', '#9f7aff', '#7aff9a']), 16, 0.4); }
            return; }
          if (!m.f) { m.f = 1; const e = head(); World.flash = 1; FX3.flash(e.x, e.y, e.z, 900, '#ffffff', 0.4); FX3.shock(e.x, e.y, e.z, 600, '#dffff8'); FX3.shock(e.x, e.y, e.z, 900, '#ff9af0'); Sound.play('zap', 1.2); Sound.play('glass', 1); Cam.shake(0.3);
            for (const M of F.foesOf(K)) { if (M.state === 'grabbed' || Math.hypot(M.x - K.x, M.z - K.z) > 2200) continue;
              const look = Math.abs(wrapA(yawTo(K.x - M.x, K.z - M.z) - M.yaw)) < 1.25; // eyes on it (and no guard up) = blinded
              if (look && M.state !== 'block') { const r = M.receive({ dmg: 4 * K.diff.dmg, kb: 60, sx: K.x, sz: K.z, blockable: false, stun: 1.2 }); F.onMechHit(r, { sx: K.x, sz: K.z }, M); if (r !== 'miss') { F.banner('BLINDED!', '#ffffff', 1.4, M.seat); if (M === F.me) CFX.mine(() => CFX.flash('#ffffff', 1.4)); } }
              else F.banner(look ? 'FLASH BLOCKED!' : 'LOOKED AWAY!', '#7ff', 1, M.seat); } }
          D(K, 'eyes', 0.3, 4, dt); D(K, 'rear', 0, 4, dt); D(K, 'clubN', 0, 4, dt); D(K, 'clubF', 0, 4, dt);
          K.mem.exposed = t < tl + 0.75; if (t > tl + 0.8) { K.mem.exposed = false; return true; } } },
      { id: 'leap', range: [200, 2000], w: 2, cd: 4, front: 0.6,
        run(K, t, dt) { const tl = K.T(0.6), air = 0.62, m = K.mem.m, R = 180 * K.scale;
          if (t < tl) { K.telegraph(t / tl, true, 'DODGE!'); K.track(dt, 1.5); K.vx = K.vz = 0; D(K, 'crouch', 1, 8, dt); D(K, 'rear', 1, 8, dt); D(K, 'cock', 1, 8, dt); D(K, 'clubN', -0.4, 8, dt); D(K, 'clubF', -0.4, 8, dt);
            if (!m.c) { m.c = 1; Sound.play('alarm'); Sound.play('windup', 1); } [m.tx, m.tz] = lead(K.foe, 0.3); if (!m.dec) { m.dec = 1; K.decal(() => ({ s: 'circle', x: m.tx, z: m.tz, r: R }), true, tl + air); } return; }
          if (t < tl + air) { const u = (t - tl) / air;
            if (!m.j) { m.j = 1; m.x0 = K.x; m.z0 = K.z; const d = Math.hypot(m.tx - K.x, m.tz - K.z) || 1, back = Math.min(d, K.rad * 0.4); m.ex = m.tx - (m.tx - K.x) / d * back; m.ez = m.tz - (m.tz - K.z) / d * back; FX3.splash(K.x, K.z, 30, 1.4); Sound.play('splash', 1); Sound.play('whoosh', 1.2); }
            K.x = lerp(m.x0, m.ex, easeInOut(u)); K.z = lerp(m.z0, m.ez, easeInOut(u)); K.vx = K.vz = 0; K.y = Math.sin(u * Math.PI) * 320;
            D(K, 'crouch', -0.4, 10, dt); D(K, 'clubN', 1.2, 10, dt); D(K, 'clubF', 1.2, 10, dt); D(K, 'cock', 0, 10, dt);
            if (u > 0.82) K.strikeArea({ s: 'circle', x: m.tx, z: m.tz, r: R }, { dmg: 16, kb: 380, blockable: false, down: true }); return; }
          if (!m.l) { m.l = 1; K.y = 0; FX3.splash(K.x, K.z, 70, 2.2); FX3.ring(K.x, K.z, 260, 'rgba(220,255,250,0.7)'); FX3.shock(K.x, 60, K.z, 300, '#b6fff0'); Sound.play('boom', 1); Cam.shake(0.6);
            if (K.phase >= 2) F.spawnRing(K.x, K.z, { by: K, col: '#b6fff0', dmg: 8, kb: 280, spd: 650, w: 40, rMax: 900 }); K.mem.exposed = true; }
          D(K, 'crouch', 0.5, 6, dt); D(K, 'rear', 0, 5, dt); D(K, 'clubN', 0, 5, dt); D(K, 'clubF', 0, 5, dt);
          if (t > tl + air + 0.9) { K.mem.exposed = false; return true; } } },
      { id: 'shellspin', range: [100, 2000], w: 2.2, cd: 7, phase: 3, front: 0.6,
        run(K, t, dt) { const m = K.mem.m, L = 1300, W2 = K.rad + 40, sp = 1100;
          if (!m.ph) { m.ph = 'tele'; m.t0 = t; m.pass = 0; F.banner('SHELL SPIN!', '#7affe6', 1.2); Sound.play('alarm'); Sound.play('windup', 1.2); }
          const el = t - m.t0;
          if (m.ph === 'tele' || m.ph === 'turn') { const dur = m.ph === 'tele' ? K.T(0.8) : K.T(0.45);
            if (!m.dec) { m.dec = 1; const p = m.pass; AFTER3.lane(K, Q => { const R = m.rolls && m.rolls[p]; return R ? { s: 'rect', x: R.x, z: R.z, yaw: R.yaw, len: L, w: W2 } : { s: 'rect', x: Q.x, z: Q.z, yaw: Q.yaw, len: L, w: W2 }; }, dur, 1.3); }
            K.telegraph(Math.min(1, el / dur), true, 'SIDESTEP!'); K.track(dt, el < dur * 0.7 ? 2.5 : 0); K.vx = K.vz = 0; D(K, 'spin', 1, 6, dt); D(K, 'crouch', 0.8, 6, dt);
            if (el >= dur) { m.ph = 'roll'; m.t0 = t; m.x0 = K.x; m.z0 = K.z; m.yaw = K.yaw; (m.rolls || (m.rolls = []))[m.pass] = { x: K.x, z: K.z, yaw: K.yaw }; K.struck = false; Sound.play('whoosh', 1.4); Sound.play('servo', 1); } return; }
          if (m.ph === 'roll') {
            if (Math.hypot(K.x - m.x0, K.z - m.z0) < L - K.rad && el < 1.6) { K.yaw = m.yaw; K.fwdV(sp); K.a.spin = 1; if (chance(0.8)) FX3.splash(K.x + rand(-60, 60), K.z + rand(-60, 60), 5, 1);
              K.strikeArea({ s: 'circle', x: K.x, z: K.z, r: K.rad + 40 }, { dmg: 14, kb: 380, blockable: false, down: true }); return; }
            m.pass++; FX3.splash(K.x, K.z, 40, 1.6); Sound.play('splash', 1.2); K.vx = K.vz = 0;
            if (m.pass < 2) { m.ph = 'turn'; m.t0 = t; m.dec = 0; return; }
            m.ph = 'out'; m.t0 = t; K.mem.exposed = true; return; }
          approach2(K, 0, 0, 2600 * dt); D(K, 'spin', 0, 5, dt); D(K, 'crouch', 0.3, 5, dt); D(K, 'lean', -0.2, 4, dt); // uncurls, dizzy for a moment
          if (el > 1.2) { K.mem.exposed = false; return true; } } },
      std3({ id: 'fanflick', range: [-80, 220], w: 2, cd: 2.5, front: 9, track: 0, tele: 0.45, act: 0.2, rec: 0.45, atk: { dmg: 9, kb: 300 },
        when: (K, g, rel) => Math.abs(rel) > 1.3, area: K => A3S.around(K, 220),
        pose(K, ph, u, dt) { D(K, 'tail', ph === 'tele' ? -0.5 : ph === 'act' ? 1.2 : 0, ph === 'act' ? 30 : 8, dt); D(K, 'lean', ph === 'act' ? 0.2 : -0.05, 10, dt); if (ph === 'act') K.yaw += dt * 9; },
        onAct(K) { FX3.splash(K.x, K.z, 34, 1.5); FX3.shock(K.x, 80, K.z, K.rad + 220, '#b6fff0'); } }),
    ],
  },
  // ---------------- LUMENFANG: abyssal angler — a lure that drags you to its jaws, ambushes from below, puts the city lights out ----------------
  lumenfang: {
    rad: 175, turn: 1.6, speed: 110, prefer: [60, 320], swims: true,
    hurt: K => K.a.dive > 0.5 ? [] : [[200, 170, 0, 160], [-180, 115, 0, 100], [-420, 90, 0, 75], [280, 160, 0, 110]],
    immune: K => K.a.dive > 0.5,
    armorMult(K) { return K.mem.exposed ? 1.5 : 1; },
    holdDist(K, M) { const close = 300 * K.scale + M.rad * 0.3; return lerp(Math.max(close, K.mem.grab0 || close), close, easeOut(clamp(K.mt / 0.5, 0, 1))); }, // reeled into the jaws
    grabAnim(K, dt) { D(K, 'gape', 0.8, 8, dt); D(K, 'lure', 1.3, 6, dt); D(K, 'swim', 0.6, 4, dt); },
    passive(K, dt) {
      const a = K.a;
      if (K.state !== 'move' && K.state !== 'grab') {
        AFTER3.rel(K, 'gape', 0, 4, dt); AFTER3.rel(K, 'lash', 0, 4, dt); if (K.state !== 'dead') AFTER3.rel(K, 'dive', 0, 3, dt); if (K.state === 'idle') AFTER3.rel(K, 'lean', 0, 4, dt); AFTER3.rel(K, 'jaw', 0.12, 4, dt);
        if (K.state === 'dead') AFTER3.rel(K, 'lure', 0, 0.8, dt); else AFTER3.rel(K, 'lure', 0.6 + 0.15 * Math.sin(a.ph * 2.1), 3, dt); AFTER3.rel(K, 'lureX', Math.sin(a.ph * 0.9) * 0.35, 2, dt); AFTER3.rel(K, 'lureY', Math.cos(a.ph * 1.3) * 0.25, 2, dt);
        AFTER3.rel(K, 'swim', 0.35 + Math.min(0.6, Math.hypot(K.vx, K.vz) / 400), 2, dt); K.mem.exposed = false;
      }
      if (K.state === 'dead') K.mem.darkT = 0; // when it goes down, the city's power comes back
      if (K.mem.darkT > 0) { K.mem.darkT -= dt; D(K, 'dark', 1, 1.6, dt); } else D(K, 'dark', 0, 0.9, dt);
      a.glow = a.dark * 0.9;
      if (a.dark > 0.3 && K.state !== 'dead' && chance(dt * 5)) { const o = AFTER3.lureOrb(K); FX3.puff(o.x, o.y, o.z, '#7fe8ff', 40, 0.6); } // in the dark the lure is the only light
    },
    onPhase(K, p) { if (p === 2) K.cool.blackout = 1.5; if (p === 3) { K.cool.blackout = Math.min(K.cool.blackout || 0, 3); K.maxPoise = LUMENFANG.poise * 1.15; } },
    moves: [
      std3({ id: 'chomp', range: [-80, 270], w: 3, cd: 1.4, tele: 0.56, act: 0.15, rec: 0.5, atk: { dmg: 12, kb: 240 },
        area: K => A3S.sec(K, 310, 0.4),
        pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'gape', 0.75, 9, dt); D(K, 'lean', -0.15, 8, dt); D(K, 'lure', 1.1, 8, dt); } else if (ph === 'act') { D(K, 'gape', u > 0.6 ? 0 : 0.9, 40, dt); D(K, 'lean', 0.35, 26, dt); K.fwdV(220); } else { D(K, 'gape', 0, 6, dt); D(K, 'lean', 0, 5, dt); } },
        onAct(K) { const mo = K.mouth(); FX3.splash(mo.x, mo.z, 24, 1.2); } }),
      std3({ id: 'eellash', range: [-80, 420], w: 2, cd: 2.4, front: 9, track: 0, tele: 0.5, act: 0.25, rec: 0.5, atk: { dmg: 12, kb: 360 },
        when: (K, g, rel) => Math.abs(rel) > 1.2, area: K => A3S.at(K, -380, 380),
        pose(K, ph, u, dt) { D(K, 'lash', ph === 'tele' ? -1 : ph === 'act' ? 1 : 0, ph === 'act' ? 14 : 5, dt); D(K, 'swim', ph === 'act' ? 1 : 0.2, 6, dt); },
        onAct(K) { const [x, z] = K.local(-500 * K.scale); FX3.splash(x, z, 60, 2.2); FX3.ring(x, z, 380, 'rgba(200,240,255,0.6)'); Sound.play('splash', 1.6); Sound.play('whoosh', 1.2); Cam.shake(0.3); } }),
      { id: 'lure', range: [150, 1700], w: 1.6, cd: 9, front: 0.7,
        run(K, t, dt) { const ts = K.T(2.0), tg = K.T(0.45), m = K.mem.m;
          if (t < ts) { // the lure sways... and everything in the water drifts toward the jaws
            K.telegraph(0.6, false, 'BLOCK OR DASH AWAY!'); K.track(dt, 0.8);
            D(K, 'lure', 1.6, 4, dt); K.a.lureX = Math.sin(t * 3) * 0.9; K.a.lureY = Math.cos(t * 2.2) * 0.6; D(K, 'gape', 0.35, 4, dt); D(K, 'swim', 0.5, 3, dt);
            if (!m.c) { m.c = 1; K.decal(Q => A3S.around(Q, 1500), false, ts); Sound.play('sonar'); if (!F.saidLure) { F.saidLure = true; F.radio('lure'); } }
            if (!F.cine) for (const M of F.foesOf(K)) { if (M.state === 'grabbed' || M.y > 60) continue;
              const dx = K.x - M.x, dz = K.z - M.z, d = Math.hypot(dx, dz), stop = K.rad + M.rad + 60; if (d > 1700 * K.scale || d < stop) continue;
              const k = M.state === 'block' || M.state === 'dash' ? 0.15 : 1, pull = Math.min(d - stop, 260 * k * dt); M.x += dx / d * pull; M.z += dz / d * pull; }
            if (chance(dt * 10)) { const o = AFTER3.lureOrb(K); FX3.puff(o.x, o.y, o.z, '#7fe8ff', 30, 0.5); }
            return; }
          if (t < ts + tg) { K.telegraph(1, true, 'DODGE!'); K.track(dt, 1.2); D(K, 'gape', 1, 10, dt); D(K, 'lure', 2, 8, dt);
            if (!m.g) { m.g = 1; Sound.play('alarm'); K.decal(Q => A3S.sec(Q, 340, 0.55), true, tg + 0.24); } return; }
          if (t < ts + tg + 0.24) { if (!m.s) { m.s = 1; K.struck = false; Sound.play('whoosh', 1.4); } D(K, 'gape', 0.2, 20, dt); D(K, 'lean', 0.45, 20, dt); K.fwdV(500);
            K.strikeArea(A3S.sec(K, 340, 0.55), { grab: true, dmg: 18, grabLen: 2.2, blockable: false }); return; }
          if (!m.e) { m.e = 1; if (!K.struck) { K.mem.exposed = true; const mo = K.mouth(); FX3.splash(mo.x, mo.z, 40, 1.6); Sound.play('splash', 1.4); } }
          D(K, 'gape', 0, 4, dt); D(K, 'lean', 0, 4, dt); D(K, 'lure', 0.6, 3, dt);
          if (t > ts + tg + 1.25) { K.mem.exposed = false; return true; } } },
      { id: 'gulp', range: [120, 900], w: 1.8, cd: 6, front: 0.5,
        run(K, t, dt) { const tl = K.T(0.7), m = K.mem.m, L = 1000 * K.scale, R = 140 * K.scale;
          if (t < tl) { K.telegraph(t / tl, true, 'SIDESTEP!'); K.track(dt, t < tl * 0.7 ? 1.3 : 0); K.vx = K.vz = 0; D(K, 'gape', 0.9, 6, dt); D(K, 'lean', -0.25, 6, dt); D(K, 'dive', 0.25, 4, dt); D(K, 'swim', 0.8, 4, dt);
            if (!m.c) { m.c = 1; Sound.play('alarm'); AFTER3.lane(K, Q => ({ s: 'rect', x: m.go ? m.x0 : Q.x, z: m.go ? m.z0 : Q.z, yaw: m.go ? m.yaw : Q.yaw, len: L, w: R }), tl, 0.7); } return; }
          if (!m.go) { m.go = 1; m.x0 = K.x; m.z0 = K.z; m.yaw = K.yaw; K.struck = false; Sound.play('whoosh', 1.5); Sound.play('splash', 1.4); FX3.splash(K.x, K.z, 40, 1.8); }
          if (t < tl + 0.38 && !K.struck) { K.yaw = m.yaw; K.fwdV(1500); D(K, 'gape', 1, 20, dt); D(K, 'lean', 0.4, 20, dt); D(K, 'dive', 0, 10, dt);
            const mo = K.mouth(); K.strikeArea({ s: 'circle', x: mo.x, z: mo.z, r: R }, { grab: true, dmg: 20, grabLen: 2.4, blockable: false }); if (chance(0.8)) FX3.splash(mo.x, mo.z, 4, 1); return; }
          if (!m.e) { m.e = t; FX3.splash(K.x, K.z, 50, 2); if (!K.struck) K.mem.exposed = true; }
          approach2(K, 0, 0, 3000 * dt); D(K, 'gape', 0, 4, dt); D(K, 'lean', 0, 4, dt); D(K, 'swim', 0.35, 3, dt); D(K, 'dive', 0, 6, dt);
          if (t - m.e > 0.9) { K.mem.exposed = false; return true; } } },
      { id: 'ambush', range: [-80, 2000], w: 1.6, cd: 10, front: 9,
        run(K, t, dt) { const m = K.mem.m, M = K.foe, R = 175 * K.scale, head = () => K.local(220 * K.scale);
          if (!m.ph) { m.ph = 'down'; m.t0 = t; FX3.splash(K.x, K.z, 60, 2.2); Sound.play('splash', 2); if (!F.saidAmbush) { F.saidAmbush = true; F.radio('ambush'); } }
          const el = t - m.t0;
          if (m.ph === 'down') { D(K, 'dive', 1, 4, dt); K.y = -140 * K.a.dive; D(K, 'gape', 0, 4, dt); D(K, 'swim', 0.8, 4, dt); if (el > 0.8) { m.ph = 'stalk'; m.t0 = t; } return; }
          if (m.ph === 'stalk') { K.a.dive = 1; K.y = -140; K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), 3.5 * dt); K.fwdV(420); D(K, 'lure', 0.25, 4, dt);
            const [hx, hz] = head(); if (chance(dt * 14)) FX3.puff(hx + rand(-60, 60), 6, hz + rand(-60, 60), 'rgba(127,232,255,0.6)', 18, 0.5); if (chance(dt * 8)) FX3.splash(hx + rand(-40, 40), hz + rand(-40, 40), 2, 0.5);
            if (Math.hypot(M.x - hx, M.z - hz) < 70 || el > 2.6) { m.ph = 'mark'; m.t0 = t; K.vx = K.vz = 0; m.x = hx; m.z = hz; K.decal(() => ({ s: 'circle', x: m.x, z: m.z, r: R }), true, K.T(0.95)); Sound.play('alarm'); } return; }
          if (m.ph === 'mark') { K.vx = K.vz = 0; K.a.dive = 1; K.y = -140; K.telegraph(1, true, 'DODGE!');
            if (chance(dt * 30)) FX3.puff(m.x + rand(-0.6, 0.6) * R, 6, m.z + rand(-0.6, 0.6) * R, 'rgba(200,250,255,0.7)', 14, 0.4); if (chance(0.5)) FX3.splash(m.x + rand(-80, 80), m.z + rand(-80, 80), 2, 0.6);
            if (el > K.T(0.95)) { m.ph = 'up'; m.t0 = t; K.struck = false; FX3.splash(m.x, m.z, 100, 2.8); Sound.play('splash', 2.6); Sound.play('roar', 0.8, 1.1); Cam.shake(0.8); } return; }
          if (m.ph === 'up') { const u = Math.min(1, el / 0.3); K.a.dive = 1 - u; K.y = -140 * K.a.dive + Math.sin(u * Math.PI) * 80; D(K, 'gape', 1, 20, dt); D(K, 'lean', -0.4, 20, dt);
            K.strikeArea({ s: 'circle', x: m.x, z: m.z, r: R }, { dmg: 18, kb: 400, blockable: false, down: true }); if (u >= 1) { m.ph = 'rec'; m.t0 = t; K.y = 0; K.mem.exposed = true; } return; }
          K.y = 0; D(K, 'gape', 0.2, 4, dt); D(K, 'lean', 0, 4, dt); D(K, 'lure', 1.5, 4, dt); if (el > 1.15) { K.mem.exposed = false; return true; } } },
      { id: 'blackout', range: [-80, 3000], w: 1.2, cd: 16, phase: 2, front: 9, when: K => !(K.mem.darkT > 0),
        run(K, t, dt) { const m = K.mem.m;
          K.vx = K.vz = 0; K.track(dt, 0.4); D(K, 'gape', 1, 5, dt); D(K, 'lean', -0.35, 4, dt); D(K, 'lure', t < 0.9 ? 0.1 : 2, t < 0.9 ? 5 : 12, dt);
          if (t > 0.35 && !m.r) { m.r = 1; K.roar(1.3, 0.7); }
          if (t > 0.95 && !m.d) { m.d = 1; K.mem.darkT = K.phase >= 3 ? 9 : 7; Sound.play('powerdown', 1); F.banner('BLACKOUT!', '#7fe8ff', 1.6); F.radio('blackout'); const o = AFTER3.lureOrb(K); FX3.flash(o.x, o.y, o.z, 400, '#7fe8ff', 0.5); FX3.shock(o.x, o.y, o.z, 700, '#7fe8ff'); Cam.shake(0.5); }
          return t > 1.6; }, rest: 0.4 },
    ],
  },
});
// ---------- playing as them (City Sandbox / online) ----------
Object.assign(PK_MOVES, {
  scoria: { punch: 'knuckle', rocket: 'shoulder', kick: 'magma', weapon: 'lavalob', grab: 'crush', ult: 'vent' },
  prismantis: { punch: 'cavit', rocket: 'pflurry', kick: 'fanflick', weapon: 'prism', grab: 'leap', ult: 'shellspin' },
  lumenfang: { punch: 'chomp', rocket: 'eellash', kick: 'blackout', weapon: 'lure', grab: 'gulp', ult: 'ambush' },
});
Object.assign(PK_NAMES, {
  knuckle: 'KNUCKLE SMASH', backhand: 'BACKHAND', magma: 'MAGMA SLAM', lavalob: 'LAVA LOB', shoulder: 'SHOULDER CHARGE', vent: 'VENT BURST', crush: 'MAGMA GRIP',
  cavit: 'CAVITATION STRIKE', pflurry: 'CLUB FLURRY', prism: 'PRISM FLASH', leap: 'LEAPING SMASH', shellspin: 'SHELL SPIN', fanflick: 'TAIL FAN',
  chomp: 'CHOMP', eellash: 'EEL LASH', lure: 'LURE', gulp: 'GULP LUNGE', ambush: 'AMBUSH DIVE', blackout: 'BLACKOUT',
});
Object.assign(PK_INFO, {
  scoria: 'Volcanic brute. Stone fists, lava globs that leave burning pools, a slam that makes the sea erupt, and a crust that shrugs off punches.',
  prismantis: 'Glass-shelled striker. The fastest punch in the sea (the water bursts after it), blinding eye flashes, huge leaps and a rolling shell spin.',
  lumenfang: 'Abyssal angler. A glowing lure that drags robots into its jaws, ambushes from below, and a howl that blacks out the whole city.',
});
// ---------- a swimmer leaves a wake instead of footsteps ----------
{
  const step0 = Kaiju3.prototype.stepFx;
  Kaiju3.prototype.stepFx = function () {
    if (!this.d3 || !this.d3.swims) return step0.call(this);
    if (this.walkD - (this.lastStepD || 0) < 150) return; this.lastStepD = this.walkD;
    const sc = this.scale || 1, [hx, hz] = this.local(330 * sc), [tx, tz] = this.local(-560 * sc, Math.sin(this.a.ph * 3) * 70 * sc);
    FX3.splash(hx, hz, 6, 0.8); FX3.ring(tx, tz, this.rad * 0.8, 'rgba(200,240,255,0.35)'); if (chance(0.3)) Sound.play('splash', 0.5);
  };
}
// ---------- Scoria's crust on the boss bar: how close it is to cracking ----------
{
  const bar0 = drawBossBar;
  drawBossBar = function (f, K, bx, w, locked) {
    bar0(f, K, bx, w, locked);
    if (!K || !K.def || K.def.id !== 'scoria' || K.state === 'dead' || K.state === 'stagger' || K.phase >= 3 || (K.a.crust === undefined ? 1 : K.a.crust) < 0.5 || (K.mem && K.mem.exposed)) return;
    const big = w > 400, mx = bx + w / 2, by = 34;
    ctx.save(); ctx.globalAlpha = 1;
    txt(big ? 'ROCK CRUST — HEAVY HITS CRACK IT' : 'ROCK CRUST', mx, by + 30, big ? 14 : 12, '#ffb36a', 'center', FONT_M, 1, 2);
    if (big) bar(mx - 80, by + 42, 160, 5, clamp(1 - (K.a.crack || 0), 0, 1), null, '#ffb36a');
    ctx.restore();
  };
}
// ---------- the weather they bring: Lumenfang's blackout, Scoria's steam, a glow under the water where Lumenfang hunts ----------
{
  const ST = { dk: 0, base: null, fogB: null, glow: { x: 0, z: 0, col: '#7fe8ff', k: 0 }, steamCol: null };
  const beamsOn = () => !!(R3.env && R3.env.city > 0.4 && !R3.env.sun && !R3.potato);
  function weather() {
    if (!R3 || !R3.on || !R3.skyMat || !R3.seaMat || !R3.fog) return;
    const f = typeof F !== 'undefined' && F && F.is3 && F.kaijus && Game.scene === F ? F : null; let dk = 0, st = 0, dv = null;
    if (f) for (const K of f.kaijus) { if (K.gone || !K.a) continue; dk = Math.max(dk, K.a.dark || 0); st = Math.max(st, K.a.steam || 0); const b = BOSS3[K.def.id]; if (b && b.swims && (K.a.dive || 0) > 0.05 && (!dv || K.a.dive > dv.a.dive)) dv = K; }
    // blackout: the city grid, the searchlights and the glow on the clouds go out; the key light drops
    if (dk > 0.002 || ST.base) {
      if (!ST.base) ST.base = { env: R3.envName, key: R3.keyBase, sky: R3.skyMat.uniforms.uCityAmt.value, sea: R3.seaMat.uniforms.uCityAmt.value, expo: R3.grade ? R3.grade.uniforms.uExpo.value : 1 };
      const B = ST.base, hasC = typeof R3C !== 'undefined' && R3C;
      if (B.env !== R3.envName) ST.base = null; // a new place: setEnv already put everything back
      else if (dk <= 0.002) { R3.keyBase = B.key; R3.skyMat.uniforms.uCityAmt.value = B.sky; R3.seaMat.uniforms.uCityAmt.value = B.sea; if (R3.grade) R3.grade.uniforms.uExpo.value = B.expo; if (hasC) { R3C.lights = 1; R3C.update(World.t, R3.env); } const on = beamsOn(); for (const b of R3.beams) b.visible = on; ST.base = null; }
      else { const k = Math.min(1, dk); R3.keyBase = B.key * (1 - 0.6 * k); R3.skyMat.uniforms.uCityAmt.value = B.sky * (1 - k); R3.seaMat.uniforms.uCityAmt.value = B.sea * (1 - k); if (R3.grade) R3.grade.uniforms.uExpo.value = B.expo * (1 - 0.3 * k);
        if (hasC) { R3C.lights = 1 - 0.97 * k; R3C.update(World.t, R3.env); } const on = beamsOn() && k < 0.5; for (const b of R3.beams) b.visible = on; }
    }
    // steam: Scoria's vents fog the arena for a few seconds
    if (st > 0.002 || ST.fogB) {
      if (!ST.fogB) ST.fogB = { env: R3.envName, near: R3.fog.near, far: R3.fog.far, col: R3.fog.color.clone() };
      const B = ST.fogB;
      if (B.env !== R3.envName) ST.fogB = null;
      else if (st <= 0.002) { R3.fog.near = B.near; R3.fog.far = B.far; R3.fog.color.copy(B.col); ST.fogB = null; }
      else { const k = Math.min(1, st * 1.3), c = ST.steamCol || (ST.steamCol = new THREE.Color('#9a9aa2')); R3.fog.near = lerp(B.near, 150, k); R3.fog.far = lerp(B.far, 2800, k); R3.fog.color.copy(B.col).lerp(c, k * 0.6); }
    }
    // the hunter under the water: a glow that follows its head
    if (f) { const g = ST.glow;
      if (dv) { const [hx, hz] = dv.local(260 * (dv.scale || 1)); g.x = hx; g.z = hz; g.k = 0.6 * Math.min(1, dv.a.dive); if (!f.seaGlow || f.seaGlow === g) f.seaGlow = g; }
      else if (f.seaGlow === g) f.seaGlow = null; }
  }
  const up0 = World.update;
  World.update = function (dt) { up0.call(this, dt); try { weather(); } catch (e) { reportError(e); } };
}
