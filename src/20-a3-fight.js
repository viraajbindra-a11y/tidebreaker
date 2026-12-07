// ===================== 20 A3 FIGHT: the 3D battle director =====================
Object.assign(RADIO, {
  flank: [['pilot', 'Hits from behind do extra damage! Keep circling it!']],
  beam: [['cmd', 'Beam incoming! Strafe sideways to outrun it, or block!']],
  edge: [['cmd', 'Stay inside the buoys, {P}! The water is too deep out there!']],
  supply3: [['cmd', 'Supply drop inbound! Walk to it and press E to grab it!']],
  pickup3: [['pilot', 'Now we are armed! J to swing it, K to throw it!']],
  sync3: [['pilot', 'We are fully in sync! Press Q for OVERDRIVE!']],
  ring: [['pilot', 'Shockwave! Dash THROUGH it with Space!']],
  round2: [['cmd', 'Second signal confirmed! Hold the line, {P}!']],
});
const PROP_SETS3 = { // [kind, angle (deg, 0 = toward the city), distance from arena center, turn]
  harbor: [['crane', -35, 1250, 0.4], ['warehouse', 140, 1300, 0.2], ['crane', 75, 1350, -0.8], ['skyscraper', -100, 1260, 0.2], ['highrise', 20, 1420, 0.5]],
  storm: [['tower', -40, 1200, 0], ['rig', 120, 1300, 0.5], ['tower', 60, 1250, 0], ['skyscraper', 168, 1250, 0.4], ['highrise', -110, 1350, 0.9]],
  fog: [['warehouse', -60, 1250, 0.6], ['lighthouse', 45, 1300, 0], ['wreck', 170, 1250, 1.2], ['highrise', -148, 1300, 0.1], ['skyscraper', 105, 1380, 0.3]],
  dusk: [['bridge', -20, 1350, 0.3], ['crane', 110, 1300, -0.5], ['wreck', -130, 1250, 0.4], ['skyscraper', 45, 1300, 0.6], ['highrise', -75, 1400, 0.2]],
  rift: [['wreck', -40, 1250, 0.8], ['rig', 100, 1300, 0.3], ['wreck', -150, 1200, -0.6], ['highrise', 30, 1300, 0.2], ['skyscraper', -95, 1380, 0.7]],
  dawn: [],
};
const PROP_R = { crane: 95, warehouse: 150, tower: 60, rig: 165, lighthouse: 75, bridge: 85, wreck: 170, skyscraper: 120, highrise: 115 };
const PROP_TALL = { skyscraper: 680, highrise: 430 }; // how far a toppled tower reaches when it hits the water
Object.assign(PROP_NAMES, { skyscraper: 'SKYSCRAPER', highrise: 'OFFICE TOWER' });
function makeProp3(kind, angDeg, dist, rot) { const a = angDeg * Math.PI / 180; return { kind, x: A3.cx + Math.sin(a) * dist, z: A3.cz - Math.cos(a) * dist, yaw: rot + Math.PI / 2 - a, r: PROP_R[kind] || 100, hp: 100, fall: 0, fdir: 0, broken: false, shake: 0, cd: 0 }; }
function makeItem3(kind, x, z, yaw) { return Object.assign(makeItem(kind, x), { z, yaw: yaw === undefined ? rand(TAU) : yaw, y: 0 }); }
function newFight(stage, retry) { return (R3 && R3.on && typeof Fight3 !== 'undefined') ? new Fight3(stage, retry) : new Fight(stage, retry); }

class Fight3 extends Fight {
  enter() {
    F = this; const def = this.def; this.is3 = true;
    World.init(def.env); P3.length = 0;
    this.mech = new Mech3(Run.mech, Run.mods); this.kaiju = new Kaiju3(def, DIFF[Run.diff]);
    this.props = (PROP_SETS3[def.env] || []).map(p => makeProp3(...p));
    this.items = [makeItem3('ship', A3.cx - 560, A3.cz + 260, 0.3), makeItem3('container', A3.cx + 450, A3.cz + 430, -0.5)];
    this.supply = { t: rand(20, 26), heli: null }; this.saidCrash = false; this.saidPick = false; this.saidFlank = false; this.saidRing = false; this.koT = 0; this.waveLabel = null;
    if (Run.mode === 'rush') this.applyRush();
    const M = this.mech; M.set('drop'); M.y = 950; M.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10 }); M.pose = P(M.tpose);
    this.projs = []; this.hazards = []; this.waves = []; this.decals = []; this.marks = []; this.pops = []; this.banners = []; this.radioQ = []; this.radioCur = null; this.beam = null; this.beam3 = null; this.abyss = null; this.pods = null;
    this.phase = 'intro'; this.it = 0; this.time = 0; this.hitstop = 0; this.slow = 1; this.slowT = 0; this.ult = null; this.flashMeter = 0; this.roarT = 0;
    this.controlsLocked = true; this.paused = false; this.pauseSel = 0; this.outT = 0; this.result = null; this.saidLow = false; this.saidParry = false; this.sel = 0;
    this.nameCard = 0; this.hint = Run.stage === 0 || Save.data.showHints ? 1 : 0;
    this.camYaw = Math.PI / 2; this.edgeT = 0; this.saidEdge = false; this.view = null; this.finisher = null; this.moveList = false;
    this.training = Run.mode === 'training'; this.trainAtk = false; if (this.training) this.hint = 1;
    this.double = Run.mode === 'double' ? { next: Run.stage2, done: false, t: 0 } : null;
    Cam.trauma = 0;
    Music.play(def.id === 'hadal' ? 'boss' : 'fight');
    if (this.retry) this.it = 0.9;
  }
  // ---------------- hits ----------------
  hitKaiju(sph, atk) { // sph: attack sphere {x,y,z,r}
    let any = null;
    for (const p of this.projs) if (p.kind === 'crawler' && !p.dead && !(p.delay > 0) && Math.hypot(p.x - sph.x, p.z - sph.z) < sph.r + p.r && sph.y < p.y + sph.r + 200) { p.dead = true; this.crawlerPop(p); any = { x: p.x, y: p.y + 20, z: p.z }; }
    const K = this.kaiju; if (!K || K.state === 'dead' || K.state === 'hidden') return any;
    for (const hb of K.hurtSpheres()) {
      const dx = hb.x - sph.x, dy = hb.y - sph.y, dz = hb.z - sph.z, d = Math.hypot(dx, dy, dz);
      if (d < hb.r + sph.r) {
        const k = d > hb.r ? (d - hb.r) / d : 0, pt = { x: sph.x + dx * k, y: sph.y + dy * k, z: sph.z + dz * k };
        const r = K.takeHit(atk, pt);
        if (!r || r === 'immune') return any;
        this.impact(pt, atk); this.mech.addSync(atk.kind === 'rocket' ? 7 : atk.kind === 'upper' ? 5 : 3);
        return pt;
      }
    }
    return any;
  }
  impact(pt, atk) {
    const K = this.kaiju, pow = ({ rocket: 1.6, upper: 1.15, ult: 1.5, plasma: 1.2, swing: 1.3, thrown: 1.8, lance: 1.1, crash: 1.4, slam: 1.5, kick: 1.3, dash: 1.3, counter: 1.7, throw: 1.9 })[atk.kind] || 0.8, dx = atk.dx || 0, dz = atk.dz || 0;
    this.hitstop = Math.max(this.hitstop, atk.breaker ? 0.16 : pow > 1.4 ? 0.11 : pow > 1 ? 0.075 : 0.05);
    FX3.blood(pt.x, pt.y, pt.z, Math.round(8 * pow), K.def.blood, dx, dz);
    FX3.sparks(pt.x, pt.y, pt.z, Math.round(8 * pow), '#ffe6a0', 8, -dx, -dz);
    FX3.flash(pt.x, pt.y, pt.z, 70 * pow, '#ffffff', 0.12);
    Sound.play('hit', pow); Cam.shake(0.18 * pow); Cam.kick(0, -4 * pow);
    if (atk.breaker) { this.banner('BREAKER!', '#ffd23a'); FX3.shock(pt.x, pt.y, pt.z, 220, '#ffd23a'); }
  }
  shockArc(pt) { if (!pt) return; FX3.sparks(pt.x, pt.y, pt.z, 6, '#9ff', 10); const K = this.kaiju; if (K && K.state !== 'dead' && chance(0.35)) { K.hp -= 3; this.popup('ZAP', pt.x + 20, pt.y + 60, pt.z, '#9ff', 18); } }
  crawlerPop(p) { FX3.blood(p.x, p.y + 20, p.z, 14, p.col); FX3.flash(p.x, p.y + 20, p.z, 60, p.col); Sound.play('hit', 0.5); this.mech.addSync(3); }
  onPickup() { if (!this.saidPick) { this.saidPick = true; this.radio('pickup3'); } }
  onMechHit(r, atk) {
    const M = this.mech, c = M.center(), sx = atk.sx === undefined ? M.x : atk.sx, sz = atk.sz === undefined ? M.z : atk.sz, L = Math.hypot(M.x - sx, M.z - sz) || 1, ux = (M.x - sx) / L, uz = (M.z - sz) / L;
    if (r === 'hit' || r === 'ko') { this.hitstop = Math.max(this.hitstop, 0.08); Cam.shake(0.4); Cam.kick(0, 10); FX3.sparks(c.x, c.y, c.z, 18, '#ffd27a', 10, ux, uz); FX3.debris(c.x, c.y, c.z, 4, M.cols.dark);
      if (!this.saidLow && M.hp < M.maxHp * 0.3) { this.saidLow = true; this.radio('lowhp'); Sound.play('alarm'); } else if (chance(0.15)) this.radio('ouch'); }
    const f = a3f(M.yaw);
    if (r === 'block') { this.hitstop = Math.max(this.hitstop, 0.04); Cam.shake(0.15); FX3.sparks(c.x + f[0] * 70, c.y - 20, c.z + f[1] * 70, 10, '#cfe8ff', 8, f[0], f[1]); }
    if (r === 'parry') { this.hitstop = 0.14; const px = c.x + f[0] * 80, pz = c.z + f[1] * 80; FX3.flash(px, c.y - 20, pz, 180, '#7ff', 0.25); FX3.shock(px, c.y - 20, pz, 160, '#7ff'); if (!this.saidParry) { this.saidParry = true; this.radio('parry'); } }
    if (r === 'grab') { this.banner('MASH TO BREAK FREE!', '#ff6a6a'); this.radio('grab'); }
  }
  onSyncFull() { this.banner('SYNC 100%', '#7ff'); this.radio('sync3'); Sound.play('ultStart'); }
  onKaijuDead() {
    if (this.mech.hp <= 0) { this.mech.hp = 1; this.mech.set('idle'); this.mech.y = 0; }
    this.finisher = null;
    if (this.double && !this.double.done) { // DOUBLE EVENT: a second monster answers the call
      this.double.done = true; this.double.t = 3.6; const c = this.kaiju.aimPoint(); FX3.shock(c.x, c.y, c.z, 600, this.kaiju.def.blood); World.flash = 0.6; this.slow = 0.4; this.slowT = 1;
      this.banner('SECOND SIGNAL! ANOTHER ONE IS COMING!', '#ff5a5a', 3); Sound.play('alarm'); this.projs = this.projs.filter(p => p.own === 'mech'); this.hazards = []; this.waves = []; this.decals = []; this.marks = []; this.beam3 = null; return;
    }
    const K = this.kaiju, c = K.aimPoint();
    this.phase = 'won'; this.outT = 0; this.koT = 2.6; World.flash = 0.9; FX3.shock(c.x, c.y, c.z, 700, K.def.blood); this.slow = 0.3; this.slowT = 1.6; this.controlsLocked = true; this.beam3 = null; this.abyss = null;
    this.projs = this.projs.filter(p => p.own === 'mech'); this.hazards = []; this.waves = []; this.decals = []; this.marks = [];
    this.banner('THREAT NEUTRALIZED', '#7ff', 3); Music.play('victory'); this.radio('win');
    Run.time += this.time;
  }
  startUlt() {
    const M = this.mech, K = this.kaiju; M.dropHeld(); M.sync = 0; M.set('ult'); M.ultHits = 0; M.yaw = M.kYaw();
    if (K.state !== 'dead') { K.move = null; K.mem.m = {}; K.mem.shell = false; K.set('ultstun'); K.tele = 0; K.warn = null; }
    this.ult = { t: 0, side: pick([-1, 1]) }; this.abyss = null; this.beam3 = null; this.slow = 0.35; this.slowT = 0.5; this.decals = [];
    this.banner(M.d.ult + '!', M.cols.glow, 1.6); Sound.play('ultStart'); World.flash = 0.4; this.hazards = []; this.waves = [];
  }
  ultHit(dmg, kb, label, quiet) {
    const K = this.kaiju; if (!K || K.state === 'dead') return;
    const M = this.mech, c = K.aimPoint(), f = a3f(M.yaw), pt = { x: c.x - f[0] * 60, y: c.y + rand(-60, 60), z: c.z - f[1] * 60 };
    K.takeHit({ dmg, kb, poise: 0, dx: f[0], dz: f[1], kind: 'ult' }, pt);
    this.impact(pt, { kind: quiet ? 'punch' : 'ult', dx: f[0], dz: f[1] });
    if (label) { this.banner(label, M.cols.glow); this.hitstop = 0.14; Cam.shake(0.7); }
  }
  mark(x, z, r, col, life) { this.marks.push({ x, z, r, col, t: 0, life }); }
  spawnRing(x, z, o = {}) { this.waves.push(Object.assign({ x, z, r: 50, spd: 640, w: 45, rMax: 1800, dmg: 12, kb: 340, col: '#ffffff', hit: false, t: 0, delay: 0 }, o)); if (!this.saidRing && (o.dmg === undefined || o.dmg > 0)) { this.saidRing = true; this.radio('ring'); } }
  popup(t, x, y, z, col, size = 24) { this.pops.push({ t: String(t), x, y, z, col, size, life: 0.9 }); if (this.pops.length > 30) this.pops.shift(); }
  // ---------------- update ----------------
  update(rdt) {
    if (this.paused) { this.updatePause(); return; }
    if (hit('pause') && this.phase === 'fight') { this.paused = true; this.pauseSel = 0; Sound.play('ui', 1); return; }
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.slow = 1; }
    World.update(rdt);
    for (const b of this.banners) b.life -= rdt; this.banners = this.banners.filter(b => b.life > 0);
    this.updateRadio(rdt);
    Cam.update(rdt, Cam.x, 1);
    if (this.hitstop > 0) { this.hitstop -= rdt; return; }
    const dt = rdt * this.slow, M = this.mech, K = this.kaiju;
    updateP3(dt);
    if (this.phase === 'intro') this.updateIntro(dt);
    if (this.phase === 'fight') { this.time += dt; if (Input.pressed.has('KeyH')) this.hint = this.hint ? 0 : 1; if (this.edgeT > 0 && !this.saidEdge) { this.saidEdge = true; this.radio('edge'); } }
    this.edgeT = Math.max(0, this.edgeT - dt);
    if (M.state !== 'drop') M.update(dt);
    if (K.state !== 'hidden') K.update(dt);
    this.updateProjs(dt); this.updateHazards(dt); this.updateWaves(dt); this.updateDecals(dt); this.updateEnv3(dt);
    for (const p of this.pops) { p.life -= dt; p.y += 70 * dt; } this.pops = this.pops.filter(p => p.life > 0);
    this.flashMeter -= rdt; this.roarT -= dt; if (this.koT > 0) this.koT -= rdt; if (this.ult) this.ult.t += dt;
    if (this.phase === 'fight' && M.state === 'ko') { this.phase = 'lost'; this.outT = 0; this.slow = 0.35; this.slowT = 1.5; this.controlsLocked = true; this.radio('lose'); this.banner('HULL CRITICAL', '#ff4a4a', 3); Music.stop(); this.hazards = []; this.waves = []; this.decals = []; this.beam3 = null; this.abyss = null; }
    if (this.phase === 'won' || this.phase === 'lost') this.updateOutro(rdt);
    if (this.double && this.double.t > 0) { // spawn the second monster in front of the robot
      this.double.t -= dt;
      if (this.double.t <= 0) { const def = BOSSES[this.double.next], N = new Kaiju3(def, DIFF[Run.diff]), f = a3f(M.yaw); let nx = M.x + f[0] * 950, nz = M.z + f[1] * 950; const e = Math.hypot(nx - A3.cx, nz - A3.cz); if (e > A3.R - 300) { nx = A3.cx + (nx - A3.cx) / e * (A3.R - 300); nz = A3.cz + (nz - A3.cz) / e * (A3.R - 300); }
        N.x = nx; N.z = nz; N.yaw = yawTo(M.x - nx, M.z - nz); this.kaiju = N; N.set('emerge'); this.nameCard = 0; this.def = def; Music.play(def.id === 'hadal' ? 'boss' : 'fight'); this.radio('round2'); }
    }
    if (this.finisher && K.state !== 'held' && K.state !== 'thrown') this.finisher = null;
    if (this.training && this.phase === 'fight') { // practice: endless hull, the monster only fights back when you ask (T)
      M.hp = M.maxHp; if (Input.pressed.has('KeyT')) { this.trainAtk = !this.trainAtk; this.banner('MONSTER ATTACKS ' + (this.trainAtk ? 'ON' : 'OFF'), '#7ff'); }
      if (!this.trainAtk && K.state === 'idle') K.aiT = Math.max(K.aiT, 0.5);
      if (K.hp < K.maxHp * 0.1 && K.state === 'idle') { K.hp = K.maxHp; this.popup('RESET', K.x, 420, K.z, '#7ff', 30); }
    }
    // the camera turns to keep the monster in front of you — movement keys are relative to it
    const kLive = K.state !== 'hidden' && K.state !== 'dead';
    if (kLive) { const want = yawTo(K.x - M.x, K.z - M.z), close = Math.hypot(K.x - M.x, K.z - M.z) < K.rad + M.rad + 90; this.camYaw += wrapA(want - this.camYaw) * (1 - Math.exp(-(close ? 2.2 : 4.5) * rdt)); }
  }
  updateIntro(dt) {
    const M = this.mech, K = this.kaiju; this.it += dt;
    if (hit('confirm') && this.it > 0.3 && this.it < 6.5) { this.it = Math.max(this.it, 6.5); M.y = 0; M.set('idle'); if (K.state === 'hidden' || K.state === 'emerge') { K.set('idle'); K.y = 0; K.aiT = 1.2; K.mem.e0 = K.mem.e1 = 0; } }
    if (this.it < 1.6 && M.state === 'drop') { const u = clamp((this.it - 0.2) / 1.4, 0, 1); M.y = 950 * (1 - easeIn(u)); M.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10, lean: 0 }); for (const k in POSE0) M.pose[k] = damp(M.pose[k], M.tpose[k], 10, dt); if (chance(0.6)) FX3.embers(M.x, M.y + 40, M.z, 1, M.cols.glow); }
    else if (M.state === 'drop') { M.y = 0; M.set('idle'); M.pose = P({ crouch: 80, lean: 0.35, aN: 1.2, eN: 0.6, aF: 1.4, eF: 0.4 }); FX3.splash(M.x, M.z, 110, 2.6); FX3.shock(M.x, 64, M.z, 320, '#cfe8ff'); Sound.play('boom', 1.4); Sound.play('splash', 2.6); Cam.shake(0.9); }
    if (this.it > 2.4 && K.state === 'hidden') { K.set('emerge'); this.nameCard = 0; }
    if (K.state === 'emerge' && K.st > 2.2) this.nameCard = Math.min(1, this.nameCard + dt * 2);
    if (K.state !== 'hidden' && K.state !== 'emerge' && this.it > 2.5) { this.phase = 'fight'; this.controlsLocked = false; this.banner('ENGAGE!', '#ffd23a', 1.3); Sound.play('confirm'); this.radio('start'); }
  }
  updateOutro(rdt) {
    this.outT += rdt; const M = this.mech;
    if (this.phase === 'won') {
      if (this.outT > 1.8 && M.state !== 'win') M.set('win');
      if (this.outT > 4.2) { this.result = this.result || this.grade(); if (hit('confirm') || (Input.mouse.click && this.outT > 4.6)) { Sound.play('confirm'); Run.afterWin(this); } }
    } else {
      if (this.outT > 1.2 && !this.pods) { const c = M.center(), r = [Math.sin(M.yaw), Math.cos(M.yaw)]; FX3.embers(c.x, c.y + 80, c.z, 30, '#ffb347'); this.pods = [-1, 1].map(s => ({ x: c.x, y: c.y + 80, z: c.z, vx: r[0] * s * 90, vy: 620, vz: r[1] * s * 90 })); Sound.play('dashSfx'); }
      if (this.pods) for (const p of this.pods) { p.vy -= 300 * rdt; p.x += p.vx * rdt; p.y += p.vy * rdt; p.z += p.vz * rdt; if (chance(0.5)) FX3.smoke(p.x, p.y - 10, p.z, 1, 'rgba(200,200,210,0.4)', 0.5); }
      if (this.outT > 3.6) {
        const opts = this.lostOpts();
        if (hit('navUp')) { this.sel = (this.sel + opts.length - 1) % opts.length; Sound.play('ui'); }
        if (hit('navDown')) { this.sel = (this.sel + 1) % opts.length; Sound.play('ui'); }
        const pick2 = this.menuClick(opts.map((o, i) => [W / 2, 470 + i * 56])); if (pick2 >= 0) this.sel = pick2;
        if (hit('confirm') || pick2 >= 0) { Sound.play('confirm'); opts[this.sel][1](); }
      }
    }
  }
  // ---------------- projectiles ----------------
  projHitMech(p) {
    const M = this.mech, K = this.kaiju, L = Math.hypot(p.vx, p.vz), sx = L > 1 ? p.x - p.vx / L * 80 : K.x, sz = L > 1 ? p.z - p.vz / L * 80 : K.z;
    const r = M.receive({ dmg: p.dmg * K.diff.dmg, kb: p.kb, blockable: p.blockable, sx, sz, down: p.down, stun: 0.35 });
    if (r === 'miss') return;
    p.dead = true; this.onMechHit(r, { sx, sz }); if (p.kind === 'crawler') this.crawlerPop(p); FX3.flash(p.x, p.y, p.z, 60, p.col);
    if (r === 'parry' && p.kind === 'orb') { const c = K.aimPoint(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, D3 = Math.hypot(dx, dy, dz) || 1; p.dead = false; p.own = 'mech'; p.home = 0; p.vx = dx / D3 * 1100; p.vy = dy / D3 * 1100; p.vz = dz / D3 * 1100; p.dmg *= 2; p.poise = 30; p.kb = 150; p.life = 2; this.banner('DEFLECT!', '#7ff'); }
  }
  lanceHit(p) {
    const K = this.kaiju, a = { x: p.x0, y: p.y0, z: p.z0 }, b = { x: p.x0 + p.dx * p.len, y: p.y0 + p.dy * p.len, z: p.z0 + p.dz * p.len };
    for (const c of this.projs) if (c.kind === 'crawler' && !c.dead && !(c.delay > 0) && seg3Dist(c, a, b) < c.r + p.r) { c.dead = true; this.crawlerPop(c); }
    if (!K || K.state === 'dead' || K.state === 'hidden') return;
    let best = null; for (const h of K.hurtSpheres()) { if (seg3Dist(h, a, b) < h.r + p.r) { const along = (h.x - a.x) * p.dx + (h.y - a.y) * p.dy + (h.z - a.z) * p.dz; if (!best || along < best.along) best = { h, along }; } }
    if (!best) return;
    const L = Math.max(0, best.along - best.h.r * 0.6), pt = { x: a.x + p.dx * L, y: a.y + p.dy * L, z: a.z + p.dz * L }; p.len = L;
    const r = K.takeHit({ dmg: p.dmg, kb: p.kb, poise: p.poise, dx: p.dx, dz: p.dz, kind: 'lance' }, pt);
    if (r && r !== 'immune') { this.impact(pt, { kind: 'lance', dx: p.dx, dz: p.dz }); this.mech.addSync(2); }
  }
  updateProjs(dt) {
    const M = this.mech, K = this.kaiju, wt = World.t;
    for (const p of this.projs) {
      if (p.dead) continue;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt; if (p.life <= 0) { p.dead = true; if (p.item) p.item.state = 'gone'; continue; }
      if (p.kind === 'lance') { if (!p.done) { p.done = 1; this.lanceHit(p); } continue; }
      if (p.g) p.vy += p.g * dt;
      if (p.home && p.own === 'mech' && K.state !== 'dead') { const c = K.aimPoint(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 1, sp = Math.min(1100, Math.hypot(p.vx, p.vy, p.vz) + 600 * dt), k = Math.min(1, (p.life < 2.7 ? 5 : 1) * dt); let nx = p.vx / sp + (dx / d - p.vx / sp) * k, ny = p.vy / sp + (dy / d - p.vy / sp) * k, nz = p.vz / sp + (dz / d - p.vz / sp) * k; const n = Math.hypot(nx, ny, nz) || 1; p.vx = nx / n * sp; p.vy = ny / n * sp; p.vz = nz / n * sp; }
      if (p.home && p.own === 'kaiju') { const c = M.center(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 1, sp = p.spd || 640, k = Math.min(1, p.home * dt); let nx = p.vx / sp + (dx / d - p.vx / sp) * k, ny = p.vy / sp + (dy / d - p.vy / sp) * k, nz = p.vz / sp + (dz / d - p.vz / sp) * k; const n = Math.hypot(nx, ny, nz) || 1; p.vx = nx / n * sp; p.vy = ny / n * sp; p.vz = nz / n * sp; }
      if (p.kind === 'crawler') { const dx = M.x - p.x, dz = M.z - p.z, d = Math.hypot(dx, dz) || 1; p.vx = dx / d * p.spd; p.vz = dz / d * p.spd; p.vy = 0; p.y = seaY3(p.x, p.z, wt) + 4; p.yaw = yawTo(dx, dz); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.spin) p.rot += p.spin * dt;
      const sy = seaY3(p.x, p.z, wt);
      if (p.kind === 'thrown' && p.vy < 0 && p.y < sy + 10) { p.dead = true; const it = p.item, e = Math.hypot(p.x - A3.cx, p.z - A3.cz), lim = A3.R - 120; it.state = 'float'; it.x = e > lim ? A3.cx + (p.x - A3.cx) / e * lim : p.x; it.z = e > lim ? A3.cz + (p.z - A3.cz) / e * lim : p.z; it.y = 0; FX3.splash(p.x, p.z, 60, 2); Sound.play('splash', 2); continue; }
      if (p.kind === 'missile' && chance(0.7)) FX3.smoke(p.x, p.y, p.z, 1, 'rgba(160,160,170,0.35)', 0.35);
      if ((p.kind === 'plasma' || p.kind === 'orb' || p.kind === 'dart') && chance(0.6)) FX3.puff(p.x, p.y, p.z, p.col, p.kind === 'dart' ? 6 : 14, 0.22);
      if (Math.hypot(p.x - A3.cx, p.z - A3.cz) > A3.R + 1600 || p.y < -60) { p.dead = true; if (p.item) p.item.state = 'gone'; continue; }
      if (p.kind === 'glob' && p.vy < 0 && p.y < sy) { p.dead = true; FX3.splash(p.x, p.z, 12, 0.8); FX3.ring(p.x, p.z, p.splashR || 60, hexA(p.col, 0.7)); Sound.play('splash', 0.5); if (p.splashR && Math.hypot(M.x - p.x, M.z - p.z) < p.splashR + M.rad) { p.dead = false; this.projHitMech(p); p.dead = true; } continue; }
      if (p.own === 'mech') {
        if (K.state === 'dead') continue;
        const hl = Math.hypot(p.vx, p.vz) || 1;
        const pt = this.hitKaiju({ x: p.x, y: p.y, z: p.z, r: p.r }, { dmg: p.dmg, kb: p.kb, poise: p.poise, dx: p.vx / hl, dz: p.vz / hl, kind: p.kind, breaker: p.breaker });
        if (pt) { p.dead = true; this.mech.addSync(2);
          if (p.kind === 'missile') { FX3.flash(p.x, p.y, p.z, 80, '#ffb347'); FX3.smoke(p.x, p.y, p.z, 3); Sound.play('boom', 0.4); }
          if (p.kind === 'plasma') { FX3.shock(p.x, p.y, p.z, 160, p.col); FX3.sparks(p.x, p.y, p.z, 20, p.col, 12); }
          if (p.kind === 'orb') { FX3.shock(p.x, p.y, p.z, 140, p.col); }
          if (p.kind === 'thrown') { const it = p.item; it.state = 'gone'; this.items = this.items.filter(x => x !== it); FX3.debris(p.x, p.y, p.z, 22, it.col); FX3.debris(p.x, p.y, p.z, 10, '#2a2f38'); FX3.smoke(p.x, p.y, p.z, 8, 'rgba(60,60,66,0.6)', 1.3); Sound.play('boom', 1.2); this.banner(it.name + ' SMASH!', '#ffd23a'); } }
      } else if (Math.hypot(p.x - M.x, p.z - M.z) < p.r + M.rad && p.y > M.y - p.r && p.y < M.y + M.hgt + p.r) this.projHitMech(p);
    }
    this.projs = this.projs.filter(p => !p.dead);
  }
  updateHazards(dt) {
    const M = this.mech, K = this.kaiju;
    for (const h of this.hazards) {
      h.t += dt;
      if (!h.fired && h.kind === 'tentacle' && chance(0.3)) FX3.splash(h.x + rand(-30, 30), h.z + rand(-30, 30), 1, 0.4);
      if (!h.fired && h.t >= h.warn) {
        h.fired = true; h.ft = 0;
        if (h.kind === 'strike') { Sound.play('zap'); Sound.play('thunder', 1); World.flash = Math.max(World.flash, 0.7); FX3.flash(h.x, 120, h.z, 170, '#cff'); FX3.splash(h.x, h.z, 30, 1.4); FX3.sparks(h.x, 80, h.z, 16, '#cff', 10); }
        if (h.kind === 'tentacle') { FX3.splash(h.x, h.z, 40, 1.8); Sound.play('splash', 1.6); Sound.play('growl', 0.7); }
        if (h.dmg > 0 && Math.hypot(M.x - h.x, M.z - h.z) < h.r + M.rad * 0.6) { const r = M.receive({ dmg: h.dmg * K.diff.dmg, kb: 220, blockable: false, sx: h.x, sz: h.z, stun: h.stun || 0.5 }); this.onMechHit(r, { sx: h.x, sz: h.z }); }
      }
      if (h.fired) h.ft += dt;
    }
    this.hazards = this.hazards.filter(h => !h.fired || h.ft < 0.7);
  }
  updateWaves(dt) {
    const M = this.mech, K = this.kaiju;
    for (const w of this.waves) {
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.t += dt; w.r += w.spd * dt;
      if (chance(0.8)) { const a = rand(TAU); FX3.splash(w.x + Math.cos(a) * w.r, w.z + Math.sin(a) * w.r, 2, 0.6); }
      if (!w.hit && w.dmg > 0 && M.y < 90 && Math.abs(Math.hypot(M.x - w.x, M.z - w.z) - w.r) < w.w + M.rad * 0.7) {
        const r = M.receive({ dmg: w.dmg * K.diff.dmg, kb: w.kb, blockable: false, sx: w.x, sz: w.z, down: true });
        if (r !== 'miss') { w.hit = true; this.onMechHit(r, { sx: w.x, sz: w.z }); }
      }
    }
    this.waves = this.waves.filter(w => w.r < w.rMax);
  }
  updateDecals(dt) {
    for (const d of this.decals) d.t += dt;
    this.decals = this.decals.filter(d => { const K = d.K; if (d.m && (K.mem.m !== d.m || K.state !== 'move')) return false; if (d.tok && K.mem.m.tok !== d.tok) return false; return d.t < (d.life || d.dur + 0.3); });
    for (const m of this.marks) m.t += dt; this.marks = this.marks.filter(m => m.t < m.life);
  }
  // ---------------- scenery, floating cargo, supply drops ----------------
  updateEnv3(dt) {
    const wt = World.t, K = this.kaiju, M = this.mech;
    for (const it of this.items) {
      if (it.state === 'fall') { it.vy -= 1500 * dt; it.y += it.vy * dt; if (it.y <= 0) { it.state = 'float'; it.y = 0; it.vy = 0; FX3.splash(it.x, it.z, it.kind === 'ship' ? 60 : 34, it.kind === 'ship' ? 2 : 1.3); Sound.play('splash', 1.4); } }
      else if (it.state === 'float') { it.x += Math.sin(wt * 0.3 + it.ph) * 6 * dt; it.z += Math.cos(wt * 0.27 + it.ph) * 6 * dt; it.yaw += Math.sin(wt * 0.2 + it.ph) * 0.02 * dt; const e = Math.hypot(it.x - A3.cx, it.z - A3.cz), lim = A3.R - 100; if (e > lim) { it.x = A3.cx + (it.x - A3.cx) / e * lim; it.z = A3.cz + (it.z - A3.cz) / e * lim; } }
    }
    this.updateSupply3(dt);
    for (const pr of this.props) {
      pr.shake = Math.max(0, pr.shake - dt * 2); pr.cd -= dt;
      if (pr.broken) {
        if (pr.fall < 1) {
          const tall = PROP_TALL[pr.kind] || 0; pr.fall = Math.min(1, pr.fall + dt * (tall ? 0.55 : 0.8));
          if (tall && chance(0.5)) { const f = a3f(pr.fdir), u = Math.random(), k = Math.sin(easeIn(pr.fall) * 1.35); FX3.debris(pr.x + f[0] * tall * u * k, 80 + tall * u * Math.cos(easeIn(pr.fall) * 1.35) + 100, pr.z + f[1] * tall * u * k, 2, chance(0.5) ? '#2a3240' : '#9fb4c8'); }
          if (pr.fall > 0.55 && !pr.splashed) { pr.splashed = true; const f = a3f(pr.fdir), reach = tall || 240; for (let i = 0; i < (tall ? 4 : 1); i++) { const d = reach * (0.45 + i * 0.22); FX3.splash(pr.x + f[0] * d, pr.z + f[1] * d, tall ? 90 : 120, tall ? 3.2 : 2.8); } if (tall) { FX3.smoke(pr.x + f[0] * reach * 0.7, 160, pr.z + f[1] * reach * 0.7, 20, 'rgba(90,92,100,0.6)', 2.4); FX3.ring(pr.x + f[0] * reach, pr.z + f[1] * reach, 600, 'rgba(220,240,255,0.7)'); } Sound.play('splash', 2.5); if (tall) Sound.play('boom', 2); Cam.shake(tall ? 0.9 : 0.5); }
        }
        continue;
      }
      if (K && K.state !== 'hidden' && K.state !== 'dead' && K.y > -60 && K.y < 140) {
        const dx = K.x - pr.x, dz = K.z - pr.z, d = Math.hypot(dx, dz) || 1, mn = pr.r + K.rad;
        if (d < mn) { const into = -(K.vx * dx + K.vz * dz) / d; if (pr.cd <= 0 && into > 200) this.propHit3(pr, K, true); K.x = pr.x + dx / d * mn; K.z = pr.z + dz / d * mn; }
      }
      if (pr.cd <= 0 && M.state === 'dash' && Math.hypot(M.x - pr.x, M.z - pr.z) < pr.r + M.rad + 8) this.propHit3(pr, M, false);
    }
  }
  propHit3(pr, who, isK) {
    const sp = Math.hypot(who.vx, who.vz); pr.hp -= sp / 5 * (isK ? 1 : 0.15); pr.shake = 0.5; pr.cd = 0.5;
    const y = rand(120, 300); FX3.debris(pr.x, y, pr.z, 10, '#4a4f58'); FX3.sparks(pr.x, y, pr.z, 10, '#ffd27a', 8); Sound.play('clang', 1.2); Cam.shake(0.35);
    if (isK) { const pt = { x: (pr.x + who.x) / 2, y: 200, z: (pr.z + who.z) / 2 }; who.takeHit({ dmg: 16, kb: 0, poise: 35, dx: 0, dz: 0, kind: 'crash' }, pt); this.popup('CRASH!', pt.x, pt.y + 80, pt.z, '#ffd23a', 34); this.impact(pt, { kind: 'rocket' }); }
    if (pr.hp <= 0 && !pr.broken) {
      pr.broken = true; pr.fdir = yawTo(pr.x - who.x, pr.z - who.z);
      this.banner(PROP_NAMES[pr.kind] + ' DESTROYED!', '#ff9a3a'); Sound.play('boom', 1.6); Cam.shake(0.7);
      FX3.smoke(pr.x, 200, pr.z, 14, 'rgba(70,70,76,0.6)', 1.6); FX3.debris(pr.x, 260, pr.z, 26, '#3a3f48'); this.mech.addSync(8);
      if (PROP_TALL[pr.kind]) { FX3.smoke(pr.x, 120, pr.z, 26, 'rgba(110,110,118,0.55)', 2.6); FX3.sparks(pr.x, 360, pr.z, 40, '#cfe8ff', 14); FX3.debris(pr.x, 420, pr.z, 30, '#9fb4c8'); World.flash = Math.max(World.flash, 0.3); this.popup('TIMBER!', pr.x, 700, pr.z, '#ffd23a', 40); }
      if (isK && !this.saidCrash) { this.saidCrash = true; this.radio('crash'); }
    }
    who.vx *= 0.35; who.vz *= 0.35;
  }
  updateSupply3(dt) {
    const S = this.supply; if (!S) return;
    if (!S.heli) {
      if (this.phase !== 'fight') return; S.t -= dt;
      if (S.t <= 0 && this.items.filter(i => i.state !== 'gone').length < 3) {
        const M = this.mech, a = rand(TAU), d = rand(320, 520); let tx = M.x + Math.cos(a) * d, tz = M.z + Math.sin(a) * d; const e = Math.hypot(tx - A3.cx, tz - A3.cz), lim = A3.R - 220; if (e > lim) { tx = A3.cx + (tx - A3.cx) / e * lim; tz = A3.cz + (tz - A3.cz) / e * lim; }
        const it = makeItem3(chance(0.45) ? 'ship' : 'container', tx, tz); it.state = 'carried'; it.y = 600;
        S.heli = { x: A3.cx - 2600, y: 950, z: A3.cz - 3200, tx, tz, yaw: 0, item: it, phase: 'in', t: 0 }; this.items.push(it); this.radio('supply3');
      } else if (S.t <= 0) S.t = 6;
      return;
    }
    const h = S.heli, it = h.item; h.t += dt;
    if (h.phase === 'in') { const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(950, d * 1.6 + 60); h.yaw = yawTo(dx, dz); h.x += dx / d * Math.min(d, sp * dt); h.z += dz / d * Math.min(d, sp * dt); h.y = damp(h.y, 780, 1.5, dt); if (d < 25) { h.phase = 'drop'; h.t = 0; } }
    else if (h.phase === 'drop') { if (h.t > 0.6 && it.state === 'carried') { it.state = 'fall'; it.vy = 0; h.phase = 'out'; h.t = 0; Sound.play('whoosh', 0.6); } }
    else { h.x += 650 * dt; h.y += 120 * dt; h.z -= 520 * dt; h.yaw = turnTo(h.yaw, yawTo(650, -520), 2 * dt); if (h.t > 6) { S.heli = null; S.t = rand(22, 30); } }
    if (it.state === 'carried') { it.x = h.x; it.z = h.z; it.y = h.y - 230; it.yaw = h.yaw + Math.PI / 2; }
  }
  draw() { drawFight3(this); }
}
