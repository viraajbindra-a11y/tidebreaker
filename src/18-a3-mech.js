// ===================== 18 A3 MECH: the robot, free to move in full 3D =====================
// Same moves, poses and upgrades as the side-view robot, but it walks anywhere and always faces the monster.
const REACH3 = { jab: [125, 235, 100], cross: [140, 230, 108], upper: [115, 255, 120], rocket: [150, 235, 120] }; // [forward, height, radius]
Object.assign(REACH3, { hammer: [150, 165, 145], kick: [170, 140, 112], dashstrike: [135, 225, 125], counter: [140, 240, 116] });
// emotes for chilling in the city (keys 1-4): looping poses
const MECH_EMOTES = {
  wave: { name: 'WAVE', dur: 2.4, pose: t => P({ aF: 2.9 + Math.sin(t * 9) * 0.25, eF: 0.5 + Math.sin(t * 9) * 0.35, aN: 0.3, eN: 0.6, head: -0.1, lean: -0.04, crouch: 4 }) },
  cheer: { name: 'CHEER', dur: 2.4, pose: t => P({ aN: 2.95, eN: 0.25, aF: 2.95, eF: 0.25, lean: -0.12, head: -0.25, crouch: Math.abs(Math.sin(t * 6)) * 26, jets: Math.sin(t * 6) > 0.6 ? 0.6 : 0, glow: 0.6 }) },
  dance: { name: 'DANCE', dur: 4.8, pose: t => { const s = Math.sin(t * 6.3), c = Math.cos(t * 3.15); return P({ aN: 1.6 + s * 0.9, eN: 1.2 - s * 0.5, aF: 1.6 - s * 0.9, eF: 1.2 + s * 0.5, lean: s * 0.12, tilt: c * 0.12, crouch: 18 + Math.abs(s) * 26, hN: 0.3 + Math.max(0, s) * 0.5, kN: 0.4 + Math.max(0, s) * 0.6, hF: -0.3 - Math.max(0, -s) * 0.5, kF: 0.4 + Math.max(0, -s) * 0.6, head: s * 0.15, glow: 0.5 + 0.5 * s }); } },
  flex: { name: 'FLEX', dur: 2.6, pose: t => P({ aN: 1.7, eN: 2.5, aF: 1.7, eF: 2.5, crouch: 30 + Math.sin(t * 4) * 4, lean: 0.06, hN: 0.35, kN: 0.5, hF: -0.35, kF: 0.5, glow: 0.4 + 0.4 * Math.sin(t * 8) }) },
};
const MECH_EMOTE_KEYS = ['wave', 'cheer', 'dance', 'flex'];
// 4th hit of the punch combo: a two-fisted overhead hammer slam
MOVES.hammer = { dur: 0.72, act: [0.3, 0.42], cancel: 0.62, dmg: 26, kb: 320, poise: 60, step: 30,
  keys: [[0, P({ aN: 1.4, eN: 1.2, aF: 1.4, eF: 1.2 })], [0.2, P({ aN: 3.0, eN: 0.35, aF: 3.0, eF: 0.35, crouch: -6, lean: -0.18, hN: 0.2, hF: -0.2 })], [0.32, P({ aN: 1.05, eN: 0.12, aF: 1.05, eF: 0.12, crouch: 52, lean: 0.55, hN: 0.6, kN: 0.7, hF: -0.4, kF: 0.6 })], [0.48, P({ aN: 1.0, eN: 0.15, aF: 1.0, eF: 0.15, crouch: 48, lean: 0.5, hN: 0.6, kN: 0.7, hF: -0.4, kF: 0.6 })], [0.72, POSE0]] };
function itemDist3(it, x, z) { const f = a3f(it.yaw || 0), h = it.len / 2; return segDist(x, z, it.x - f[0] * h, it.z - f[1] * h, it.x + f[0] * h, it.z + f[1] * h); }
// how heavy a frame feels: footfalls, momentum, turning and the camera all scale with it (heavy > medium > light)
const mechWeight = d => d.heavy ? 1.3 : d.fast ? 0.75 : 1;
class Mech3 {
  constructor(id, mods = {}) {
    const d = this.d = MECHS[id]; this.id = id; this.wk = d.wkind || id; this.uk = d.ukind || id; this.is3 = true;
    this.mods = Object.assign({ dmg: 1, hull: 1, regen: 1, sync: 1, dashCd: 1, cost: 1, heal: 0, shock: 0, armor: 1, rocket: 1 }, mods);
    this.maxHp = Math.round(d.hull * this.mods.hull); this.hp = this.maxHp;
    this.x = A3.cx; this.z = A3.cz + 700; this.y = 0; this.yaw = Math.PI / 2; this.vx = 0; this.vz = 0; this.legYaw = 0;
    this.face = 1; this.yOff = 0; this.bob = 0; this.energy = 50; this.sync = 0;
    this.state = 'idle'; this.st = 0; this.pose = P({}); this.tpose = P({});
    this.combo = null; this.buf = null; this.bufT = 0; this.hasHit = false; this.charge = 0;
    this.inv = 0; this.stun = 0; this.dashCd = 0; this.blockT = 9; this.walkPh = 0; this.flashT = 0; this.lastStep = 0;
    this.fired = 0; this.ultHits = 0; this.dashX = 0; this.dashZ = 1; this.tspd = id === 'kestrel' ? 0.82 : id === 'anvil' ? 1.1 : 1;
    this.halfW = 62 * d.scale; this.stats = { dealt: 0, taken: 0, parries: 0, hits: 0, maxCombo: 0 }; this.chain = 0; this.chainT = 0;
    this.cols = mechCols(id); this.held = null; this.pickT = null; this.scars = []; this.ghosts = []; this.mx = 0; this.mz = 0;
    this.team = 'mech'; this.ctl = null; this.seat = 0; this.lock = null; this.grabber = null; this.emote = null; this.respawnT = 0;
    this.wt = mechWeight(d); this.stepLag = Math.atan(6.2 * d.speed / 18); this.yawV = 0; this.leanS = 0; this.leanV = 0; this.idleT = 1; this.stepI = 0; this.stepDir = 1; this.settleT = 0; // weight + walk-cycle state
  }
  get free() { return this.state === 'idle' || this.state === 'walk'; }
  get rad() { return 58 * this.d.scale; }
  get hgt() { return 330 * this.d.scale; }
  set(s) { this.state = s; this.st = 0; this.hasHit = false; this.fired = 0; this.yawV = 0; }
  center() { return { x: this.x, y: this.y + 220 * this.d.scale, z: this.z }; }
  local(f, s = 0) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x + f * c + s * n, this.z - f * n + s * c]; }
  // the monster this robot is locked on to (nearest one, until you switch with TAB); null when there is nothing to fight
  tgt() {
    if (this.mirror) { const L = this.mlock; return L && kaijuLive(L) ? L : null; } // an online friend's robot: the host says what it is locked on to
    if (F.roam && (this.engageT || 0) <= 0) { this.lock = null; return null; } // chilling in the city: no lock until you start a fight
    const L = this.lock, far = F.roam ? 2600 : 1e9;
    if (L && kaijuLive(L) && Math.hypot(L.x - this.x, L.z - this.z) < far) return L;
    this.lock = nearestOf(F.foesOf(this), this.x, this.z, F.roam ? 2200 : 1e9); return this.lock;
  }
  cycleLock() {
    const all = F.foesOf(this).filter(K => !F.roam || Math.hypot(K.x - this.x, K.z - this.z) < 2600).sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z));
    if (all.length < 2) return; const i = all.indexOf(this.lock); this.lock = all[(i + 1) % all.length];
    Sound.play('ui', 2); if (this === F.mech) F.banner('TARGET: ' + this.lock.name, '#ffd23a', 0.9, this.seat);
  }
  kYaw() { const K = this.tgt(); return K ? yawTo(K.x - this.x, K.z - this.z) : this.yaw; }
  startEmote(key) { this.emote = key; this.set('emote'); this.vx = this.vz = 0; if (key === 'cheer') Sound.play('servo'); }
  gapTo(K) { return Math.hypot(K.x - this.x, K.z - this.z) - K.rad - this.rad; }
  startDash(mx, mz, mag) {
    let dx = mx, dz = mz; if (mag < 0.2) { const f = a3f(this.yaw); dx = -f[0]; dz = -f[1]; } else { dx /= mag; dz /= mag; }
    this.dashX = dx; this.dashZ = dz; this.set('dash'); Sound.play('dashSfx'); this.inv = 0.26; if (this === F.me && R3) R3.punch(0.12, 7);
    this.dashCd = (this.d.fast ? 0.45 : 0.75) * this.mods.dashCd; FX3.splash(this.x, this.z, 14, 0.7);
  }
  update(dt) {
    const C = this.cineCtl || this.ctl || LocalCtl, s = this.d.scale;
    this.st += dt; this.counterT = (this.counterT || 0) - dt; this.flashT -= dt; this.pdCd = (this.pdCd || 0) - dt;
    if (this.flowT > 0) { this.flowT -= dt; if (chance(0.5)) { const [hx, hz] = this.local(60 * this.d.scale, (chance(0.5) ? 1 : -1) * 60 * this.d.scale); FX3.puff(hx, this.y + rand(150, 280) * this.d.scale, hz, this.cols.glow, 10, 0.35); } if (this.flowT <= 0 && this === F.me && R3) R3.caBase = 0; } this.inv -= dt; this.dashCd -= dt; this.blockT += dt; this.bufT -= dt; this.chainT -= dt; this.engageT = (this.engageT || 0) - dt;
    if (this.chainT <= 0) this.chain = 0;
    if (this.bufT <= 0) this.buf = null;
    if (this.state !== 'ko') this.energy = Math.min(100, this.energy + dt * 7 * this.mods.regen);
    if (this.mods.heal && this.state !== 'ko' && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + dt * this.mods.heal);
    const lock = (F.controlsLocked && !this.cineCtl) || this.frozen, ctl = lock ? {} : {
      block: C.held('block'), blockP: C.hit('block'), punch: C.hit('punch'), rocketH: C.held('rocket'), rocketP: C.hit('rocket'), rocketR: C.up('rocket'),
      weapon: C.hit('weapon'), dash: C.hit('dash'), ult: C.hit('ult'), grab: C.hit('grab'), kick: C.hit('kick'), target: C.hit('target'),
      emote: EMOTES3.findIndex(e => C.hit(e)),
    };
    if (ctl.punch || ctl.kick || ctl.weapon || ctl.rocketP || ctl.target) this.engageT = 8; // in the city, fighting moves lock you on to a nearby monster
    if (ctl.target) { if (!this.lock) this.tgt(); else this.cycleLock(); }
    const K = this.tgt(), kLive = !!K;
    if (ctl.blockP) this.blockT = 0;
    if (ctl.punch) { this.buf = 'punch'; this.bufT = 0.22; }
    const [ir, ifw] = lock ? [0, 0] : C.move(), cy = C.camYaw;
    const mx = Math.cos(cy) * ifw + Math.sin(cy) * ir, mz = -Math.sin(cy) * ifw + Math.cos(cy) * ir, mag = Math.min(1, Math.hypot(mx, mz));
    this.mx = mx; this.mz = mz;
    const want = kLive ? this.kYaw() : mag > 0.2 ? yawTo(mx, mz) : this.yaw;
    let target = this.tpose; const ts = this.tspd * (this.flowT > 0 ? 0.8 : 1); // FLOW: everything comes out faster
    switch (this.state) {
      case 'idle': case 'walk': {
        this.turn3(want, dt);
        if (this.coopUlt(ctl) && this.sync >= 100 && !F.ult) { F.startUlt(this); break; }
        if (ctl.emote >= 0 && !this.held) { this.startEmote(MECH_EMOTE_KEYS[ctl.emote]); break; }
        if (ctl.dash && this.dashCd <= 0) { this.startDash(mx, mz, mag); break; }
        if (ctl.block) { this.set('block'); break; }
        if (this.counterT > 0 && this.buf === 'punch') { this.buf = null; this.startCounter(); break; }
        if (ctl.grab && !this.held && this.tryGrapple()) break;
        if (ctl.kick && !this.held) { this.set('kick'); Sound.play('whoosh', 0.8); Sound.play('windup', this.wt); break; }
        if (ctl.grab && !this.held && this.tryPickup()) break;
        if (this.buf === 'punch') { this.buf = null; this.startCombo(this.held ? 'swing1' : 'jab'); break; }
        if (this.held && (ctl.rocketP || ctl.weapon)) { this.set('throw'); Sound.play('servo'); break; }
        if (ctl.rocketP) { this.set('charge'); this.charge = 0; Sound.play('charge', 1); break; }
        if (ctl.weapon) { this.tryWeapon(); if (this.state === 'weapon') break; }
        // momentum: hundreds of tonnes take ~0.3 s to reach walking speed and ~0.25 s to stop (heavier frames a little longer; dash and block stay instant)
        const vmax = 270 * this.d.speed, ramp = 0.55 + 0.45 * this.wt, pvx = this.vx, pvz = this.vz;
        let tvx = 0, tvz = 0, rel = 0, back = false;
        if (mag > 0.15) { rel = wrapA(yawTo(mx, mz) - this.yaw); back = Math.abs(rel) > 1.95; const sp = vmax * mag * (back ? 0.75 : Math.abs(rel) > 1.1 ? 0.92 : 1); tvx = mx / mag * sp; tvz = mz / mag * sp; }
        this.drive(tvx, tvz, vmax / (0.3 * ramp), vmax / (0.25 * ramp), dt);
        const spd = Math.hypot(this.vx, this.vz), go = Math.min(1, spd / vmax);
        let gs = 0, gc = 0, fwdish = 0;
        if (mag > 0.15 || spd > 45) { // stepping — and still stepping while the mass coasts to a stop
          if (mag <= 0.15) { rel = wrapA(yawTo(this.vx, this.vz) - this.yaw); back = Math.abs(rel) > 1.95; }
          this.stride(dt, go, back);
          const lt = back ? wrapA(rel + Math.PI) : rel; this.legYaw = damp(this.legYaw, clamp(lt, -1.15, 1.15) * 0.75, 10, dt);
          gs = Math.sin(this.walkPh); gc = Math.cos(this.walkPh); fwdish = Math.cos(rel) * go;
        } else {
          if (this.state === 'walk') this.settle();
          this.state = 'idle'; this.idleT += dt; this.legYaw = damp(this.legYaw, 0, 8, dt);
          if (this.settleT > 0 && (this.settleT -= dt) <= 0) this.footstep(this.settleSide, 0.3);
        }
        const f0 = a3f(this.yaw); this.momentum(dt, ((this.vx - pvx) * f0[0] + (this.vz - pvz) * f0[1]) / Math.max(dt, 1e-4));
        // the gait: each leg swings forward knee-high, lands at the front of its stride (the hips sink onto it), then carries the body over it
        const breathe = Math.sin(Game.t * 2.2), A = 0.42 * (0.55 + 0.45 * go), L = 0.6 * (0.6 + 0.4 * go), drop = (this.d.heavy ? 8 : this.d.fast ? 4.5 : 6.5) * Math.min(1, go * 1.5);
        target = P({ hN: 0.16 + gs * A, kN: 0.3 + Math.max(0, gc) * L, hF: -0.2 - gs * A, kF: 0.24 + Math.max(0, -gc) * L, crouch: 6 + breathe * 2 + Math.abs(gs) * drop + Math.min(6, Math.abs(this.leanS) * 40), aN: 0.35 + breathe * 0.03, aF: 0.6 - breathe * 0.03, lean: 0.05 + 0.06 * fwdish + this.leanS });
        if (this.held) { target.aN = 0.5; target.eN = 1.3; }
        break;
      }
      case 'block': {
        this.yaw = turnTo(this.yaw, want, 9 * dt); approach2(this, mx * 80, mz * 80, 2400 * dt); this.legYaw = damp(this.legYaw, 0, 8, dt);
        target = P({ aN: 1.0, eN: 2.45, aF: 1.15, eF: 2.3, lean: 0.14, crouch: 20, head: 0.18, hN: 0.35, kN: 0.5, hF: -0.35, kF: 0.4 });
        if (this.counterT > 0 && ctl.punch) { this.startCounter(); break; }
        if (!ctl.block && this.st > 0.12) this.set('idle');
        if (ctl.dash && this.dashCd <= 0) this.startDash(mx, mz, mag);
        break;
      }
      case 'jab': case 'cross': case 'upper': case 'hammer': case 'swing1': case 'swing2': case 'swing3': {
        const M = MOVES[this.state], t = this.st / ts, sw = this.state[0] === 's';
        if (sw && !this.held) { this.set('idle'); break; }
        target = poseKeys(M.keys, t); this.legYaw = damp(this.legYaw, 0, 10, dt);
        if (!sw && this.state !== 'hammer' && t < M.act[0]) { const u = Math.sin(Math.PI * t / M.act[0]); target.crouch += 8 * u * this.wt; target.lean -= 0.06 * u; } // anticipation: the hips sink and the torso cocks back just before the blow (pose only: the timing is unchanged)
        if (this.state === 'upper' && t >= M.act[0] && !this.fired) { this.fired = 1; const f = a3f(this.yaw), [hx, hz] = this.local(105 * s, 40 * s); FX3.spray(hx, hz, f[0], f[1], 0.9 * s); } // the uppercut rips up out of the sea
        if (t < M.act[0]) { // step in, with a little homing toward the monster
          this.yaw = turnTo(this.yaw, want, 14 * dt);
          let sp = M.step * 6; if (kLive) { const g = this.gapTo(K); if (g > 30 && g < 230) sp = Math.max(sp, Math.min(950, (g - 25) * 0.7 / Math.max(0.05, M.act[0] * ts))); }
          const f = a3f(this.yaw); this.vx = f[0] * sp; this.vz = f[1] * sp;
        } else approach2(this, 0, 0, 2000 * dt);
        if (t >= M.act[0] && t <= M.act[1] && !this.hasHit) {
          if (sw) { const L = this.held.len; this.meleeCheck(70 + L * 0.5, 230, 60 + L * 0.42, M.dmg * this.held.mul, M.kb, M.poise, 'swing'); }
          else { const R = REACH3[this.state]; this.meleeCheck(R[0], R[1], R[2], M.dmg, M.kb, M.poise, this.state === 'upper' ? 'upper' : this.state === 'hammer' ? 'slam' : 'punch'); }
        }
        if (this.state === 'hammer' && t >= M.act[0] && !this.fired) { this.fired = 1; const [hx, hz] = this.local(150 * s); FX3.splash(hx, hz, 40, 1.6); FX3.ring(hx, hz, 260, 'rgba(220,240,255,0.7)'); Sound.play('boom', 0.9); Cam.shake(0.5); if (this === F.me && typeof CAMRIG !== 'undefined') CAMRIG.slam(0.9 * this.wt); }
        if (this.state === 'swing3' && t >= M.act[0] && !this.fired && this.held) { this.fired = 1; const [hx, hz] = this.local(120 + this.held.len * 0.8); FX3.splash(hx, hz, 50, 1.8); Sound.play('splash', 1.6); Cam.shake(0.45); if (this === F.me && typeof CAMRIG !== 'undefined') CAMRIG.slam(0.8 * this.wt); }
        if (t >= M.cancel && this.buf === 'punch') { const nx = { jab: 'cross', cross: 'upper', upper: 'hammer', swing1: 'swing2', swing2: 'swing3' }[this.state]; if (nx) { this.buf = null; this.startCombo(nx); break; } }
        if (t >= M.cancel && (ctl.rocketP || (this.held && ctl.weapon))) { if (this.held) { this.set('throw'); break; } this.set('charge'); this.charge = 0; Sound.play('charge', 1); break; }
        if (t >= M.cancel && ctl.dash && this.dashCd <= 0) { this.startDash(mx, mz, mag); break; }
        if (t >= M.dur) this.set('idle');
        break;
      }
      case 'charge': {
        this.yaw = turnTo(this.yaw, want, 9 * dt); this.charge = Math.min(1, this.charge + dt / 0.9);
        approach2(this, mx * 70, mz * 70, 900 * dt);
        target = P({ aN: -0.55, eN: 2.35, lean: -0.14, crouch: 26, aF: 0.95, eF: 1.9, thrust: this.charge * 0.7, glow: this.charge, hN: 0.4, kN: 0.6, hF: -0.45, kF: 0.3 });
        if (this.charge >= 1 && Math.floor(Game.t * 10) % 2 === 0) { const [hx, hz] = this.local(-20 * s, 64 * s); FX3.sparks(hx, this.y + 240 * s, hz, 1, this.cols.glow, 3); }
        if (!ctl.rocketH || ctl.rocketR) { this.set('rocket'); Sound.play('whoosh', 0.7); Sound.play('dashSfx'); const f = a3f(this.yaw), v = 500 + 600 * this.charge; this.vx = f[0] * v; this.vz = f[1] * v; if (this === F.me && R3) R3.punch(0.2 + this.charge * 0.4, 4 + this.charge * 6); }
        if (ctl.block) this.set('block');
        break;
      }
      case 'rocket': {
        const t = this.st / ts;
        target = poseKeys([[0, P({ aN: -0.4, eN: 2.2, lean: -0.1, thrust: 1, glow: 1 })], [0.06, P({ aN: 1.57, eN: 0, lean: 0.42, thrust: 1, glow: 1, hN: 0.55, kN: 0.1, hF: -0.5, kF: 0.2, crouch: 18 })], [0.28, P({ aN: 1.57, eN: 0, lean: 0.42, thrust: 0.6, glow: 0.6, hN: 0.55, kN: 0.1, hF: -0.5, crouch: 18 })], [0.55, POSE0]], t);
        if (t < 0.1) this.yaw = turnTo(this.yaw, want, 10 * dt);
        if (t > 0.22) approach2(this, 0, 0, 3200 * dt);
        if (t >= 0.04 && t <= 0.26 && !this.hasHit) { const c = this.charge, R = REACH3.rocket; this.meleeCheck(R[0], R[1], R[2] + 20 * c, (20 + 32 * c) * this.mods.rocket, 140 + 300 * c, 40 + 50 * c, 'rocket', c >= 0.95); }
        if (t >= 0.55) this.set('idle');
        break;
      }
      case 'pickup': {
        approach2(this, 0, 0, 2000 * dt);
        const it = this.pickT; if (it) this.yaw = turnTo(this.yaw, yawTo(it.x - this.x, it.z - this.z), 8 * dt);
        target = this.st < 0.22 ? P({ crouch: 72, lean: 0.45, aN: 0.95, eN: 0.5, aF: 0.9, eF: 0.6 }) : P({ aN: 0.5, eN: 1.3, crouch: 10, lean: 0.05 });
        if (this.st >= 0.22 && it && !this.held) { if (!it.held && it.state === 'float') { this.held = it; it.held = this; it.state = 'held'; FX3.splash(it.x, it.z, 40, 1.4); Sound.play('splash', 1.2); Sound.play('grab'); F.banner(it.name + '!', '#ffd23a'); F.onPickup(this, it); } this.pickT = null; }
        if (this.st >= 0.45) this.set('idle');
        break;
      }
      case 'throw': {
        approach2(this, 0, 0, 2000 * dt); this.yaw = turnTo(this.yaw, want, 8 * dt);
        target = poseKeys([[0, P({ aN: 2.2, eN: 0.6, lean: -0.1 })], [0.26, P({ aN: 3.1, eN: 0.25, lean: -0.25, crouch: 12, aF: 1.2, eF: 1.0 })], [0.36, P({ aN: 1.1, eN: 0.1, lean: 0.45, crouch: 24, hN: 0.5, hF: -0.5 })], [0.65, POSE0]], this.st);
        if (this.st >= 0.32 && this.held) this.throwHeld();
        if (this.st >= 0.65) this.set('idle');
        break;
      }
      case 'weapon': this.updateWeapon(dt); target = this.tpose; break;
      case 'dash': {
        const t = this.st, sp = (this.d.fast ? 1900 : 1600) * Math.max(0, 1 - t / 0.34);
        this.vx = this.dashX * sp; this.vz = this.dashZ * sp;
        const rel = wrapA(yawTo(this.dashX, this.dashZ) - this.yaw), fw = Math.cos(rel);
        this.legYaw = damp(this.legYaw, Math.abs(rel) < 1.95 && Math.abs(rel) > 0.5 ? clamp(rel, -1.1, 1.1) * 0.7 : 0, 12, dt);
        if (kLive) this.yaw = turnTo(this.yaw, want, 6 * dt);
        target = fw > 0.3 ? P({ lean: 0.38, jets: 1, crouch: 22, aN: 0.6, eN: 1.9 }) : fw < -0.3 ? P({ lean: -0.22, jets: 1, crouch: 16, aN: 0.5, eN: 2.0 }) : P({ lean: 0.2, jets: 1, crouch: 26, aN: 0.7, eN: 1.8, aF: 0.8, eF: 1.6 });
        if (ctl.punch && t > 0.04) { this.yaw = kLive ? want : yawTo(this.dashX, this.dashZ); this.set('dashstrike'); Sound.play('dashSfx'); break; }
        if (chance(0.5)) FX3.splash(this.x - this.dashX * 30, this.z - this.dashZ * 30, 2, 0.5);
        if (chance(0.7)) FX3.puff(this.x - this.dashX * 30 + rand(-20, 20), this.y + rand(80, 260) * s, this.z - this.dashZ * 30 + rand(-20, 20), this.cols.glow, 12, 0.3);
        if (t >= 0.34) { if (kLive && Math.hypot(this.x - K.x, this.z - K.z) < this.rad + K.rad && Math.abs(K.y) < 100 && t < 0.8) { this.vx = this.dashX * 750; this.vz = this.dashZ * 750; this.inv = Math.max(this.inv, 0.08); } else this.set('idle'); }
        break;
      }
      case 'kick': { // thrust kick: shoves the monster away (into buildings!)
        const t = this.st / ts;
        target = poseKeys([[0, P({ lean: -0.1, hN: 0.5, kN: 1.4, crouch: 10, aN: 0.6, eN: 1.8, aF: 0.9, eF: 1.7 })], [0.16, P({ lean: -0.28, hN: 1.65, kN: 0.08, crouch: 14, aN: 0.2, eN: 1.9, aF: 0.4, eF: 1.8, hF: -0.15, kF: 0.3 })], [0.3, P({ lean: -0.28, hN: 1.6, kN: 0.1, crouch: 14, aN: 0.2, eN: 1.9, aF: 0.4, eF: 1.8, hF: -0.15, kF: 0.3 })], [0.55, POSE0]], t);
        if (t < 0.14) { this.yaw = turnTo(this.yaw, want, 12 * dt); const f = a3f(this.yaw); this.vx = f[0] * 220; this.vz = f[1] * 220; } else approach2(this, 0, 0, 2000 * dt);
        if (t >= 0.08 && !this.fired) { this.fired = 1; const f = a3f(this.yaw), [hx, hz] = this.local(80 * s, 36 * s); FX3.spray(hx, hz, f[0], f[1], 0.8 * s); } // the kicking leg drags a sheet of sea up with it
        if (t >= 0.14 && t <= 0.3 && !this.hasHit) { const R = REACH3.kick, r = this.meleeCheck(R[0], R[1], R[2], 15, 560, 45, 'kick'), HK = r && r.K; if (HK && HK.state !== 'move' && HK.state !== 'held') { const f = a3f(this.yaw); HK.vx += f[0] * 420; HK.vz += f[1] * 420; Cam.shake(0.35); } }
        if (t >= 0.55) this.set('idle');
        break;
      }
      case 'dashstrike': { // shoulder charge out of a dash
        const t = this.st, f = a3f(this.yaw), sp = 1500 * Math.max(0, 1 - t / 0.3);
        target = P({ lean: 0.55, crouch: 30, aN: 1.2, eN: 1.6, aF: 0.6, eF: 2.0, hN: 0.6, kN: 0.4, hF: -0.5, kF: 0.3, jets: 1 });
        this.vx = f[0] * sp; this.vz = f[1] * sp; if (chance(0.6)) FX3.puff(this.x - f[0] * 40, this.y + rand(80, 240) * s, this.z - f[1] * 40, this.cols.glow, 14, 0.3);
        if (t <= 0.3 && !this.hasHit) { const R = REACH3.dashstrike; if (this.meleeCheck(R[0], R[1], R[2], 20, 420, 55, 'dash')) { this.vx *= 0.2; this.vz *= 0.2; Cam.shake(0.4); } }
        if (t >= 0.42) this.set('idle');
        break;
      }
      case 'counter': { // instant straight right after a parry: always staggers
        const t = this.st / ts;
        target = poseKeys([[0, P({ aN: -0.2, eN: 2.3, lean: -0.12, crouch: 18 })], [0.08, P({ aN: 1.58, eN: 0.02, lean: 0.42, aF: 0.3, eF: 2.0, hN: 0.5, kN: 0.1, hF: -0.45, crouch: 14, glow: 1, thrust: 0.8 })], [0.22, P({ aN: 1.58, eN: 0.02, lean: 0.42, aF: 0.3, eF: 2.0, hN: 0.5, kN: 0.1, hF: -0.45, crouch: 14, glow: 1 })], [0.45, POSE0]], t);
        if (t < 0.08) { this.yaw = turnTo(this.yaw, want, 20 * dt); const f = a3f(this.yaw); this.vx = f[0] * 500; this.vz = f[1] * 500; } else approach2(this, 0, 0, 2400 * dt);
        if (t >= 0.07 && t <= 0.2 && !this.hasHit) { const R = REACH3.counter; if (this.meleeCheck(R[0], R[1], R[2], 30, 300, 90, 'counter', true)) { F.banner('COUNTER!', '#7ff'); F.slow = 0.35; F.slowT = 0.35; } }
        if (t >= 0.45) this.set('idle');
        break;
      }
      case 'grapple': { // grab a stunned monster, hoist it overhead and hurl it (a finisher if it is nearly dead)
        const K = this.gr && this.gr.K; if (!K) { this.set('idle'); break; }
        const t = this.st, f = a3f(this.yaw), big = clamp(K.def.height / 360, 0.8, 1.45);
        target = t < 0.35 ? P({ aN: 1.5, eN: 0.2, aF: 1.5, eF: 0.2, lean: 0.3, crouch: 40 }) : t < 0.95 ? P({ aN: 2.9, eN: 0.3, aF: 2.9, eF: 0.3, lean: -0.25, crouch: -6, jets: 0.6, glow: 0.6 }) : P({ aN: 1.2, eN: 0.1, aF: 1.2, eF: 0.1, lean: 0.55, crouch: 40, jets: 1, glow: 1 });
        approach2(this, 0, 0, 3000 * dt);
        const lift = t < 0.35 ? 0 : t < 0.95 ? easeOut((t - 0.35) / 0.6) : 1;
        if (K.state === 'held') { const d = this.rad + K.rad * 0.6; K.x = this.x + f[0] * d; K.z = this.z + f[1] * d; K.y = lift * 200 / big; K.pitch = -lift * 0.9; K.yaw = this.yaw + Math.PI; K.vx = K.vz = 0; if (t > 0.35 && chance(0.3)) Sound.play('servo'); }
        if (t >= 0.95 && K.state === 'held') {
          K.set('thrown'); K.vx = f[0] * 1100; K.vz = f[1] * 1100; K.vy = 520; K.mem.throwFin = this.gr && this.gr.fin; K.mem.throwPow = this.d.power * this.mods.dmg; K.mem.throwSpin = -2.5;
          Sound.play('whoosh', 1.2); Sound.play('dashSfx'); Cam.shake(0.5); FX3.splash(K.x, K.z, 40, 1.5);
        }
        if (t >= 1.35) { this.set('idle'); this.gr = null; }
        break;
      }
      case 'hurt': {
        approach2(this, 0, 0, 1400 * dt);
        target = P({ lean: -0.32, aN: 0.1, eN: 1.2, aF: -0.2, eF: 1.0, crouch: 14, head: -0.32, hN: 0.4, hF: -0.4 });
        if (this.st >= this.stun) this.set('idle');
        break;
      }
      case 'down': {
        approach2(this, 0, 0, 900 * dt); this.legYaw = damp(this.legYaw, 0, 8, dt);
        const t = this.st;
        if (t < 0.9) target = poseKeys([[0, P({ lean: -0.4, tilt: -0.25, crouch: 30 })], [0.35, P({ tilt: -0.95, crouch: 110, lean: -0.2, aN: -0.7, eN: 0.6, aF: -0.9, eF: 0.5, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2 })]], t);
        else target = poseKeys([[0.9, P({ tilt: -0.95, crouch: 110, lean: -0.2, aN: -0.7, aF: -0.9, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2 })], [1.5, P({ crouch: 40, lean: 0.3, aN: 0.6, aF: 0.8 })], [1.75, POSE0]], t);
        if (t > 0.3 && t < 0.35 && !this.fired) { this.fired = 1; const [bx, bz] = this.local(-120); FX3.splash(bx, bz, 50, 1.6); Sound.play('splash', 1.6); Cam.shake(0.5); }
        this.inv = Math.max(this.inv, t > 0.9 ? 0.4 : 0.2);
        if (t >= 1.75) { this.set('idle'); this.inv = 0.5; }
        break;
      }
      case 'grabbed': {
        target = P({ lean: -0.2, aN: 2.4 + Math.sin(Game.t * 30) * 0.15, eN: 0.6, aF: 2.2, eF: 0.8, head: -0.3, crouch: 10 });
        if (C.hit('punch') || C.hit('rocket') || C.hit('weapon') || C.hit('dash') || C.hit('block') || C.hit('grab') || C.hit('kick')) { const G = this.grabber; if (G) G.grabT -= 0.14; this.flashT = 0.05; if (this === F.mech) Cam.kick(rand(-6, 6), 0); }
        if (!this.grabber || this.grabber.state !== 'grab') { this.grabber = null; this.set('idle'); }
        break;
      }
      case 'emote': { // chilling: wave, cheer, dance, flex — any move or button cancels it
        const E = MECH_EMOTES[this.emote]; approach2(this, 0, 0, 1800 * dt); this.legYaw = damp(this.legYaw, 0, 8, dt);
        target = E ? E.pose(this.st) : POSE0;
        if (this.emote === 'dance') { const ph = Math.floor(this.st * 2); if (ph !== this.lastStep) { this.lastStep = ph; const [fx, fz] = this.local(10, (ph % 2 ? 30 : -30) * s); FX3.splash(fx, fz, 6, 0.5); } }
        if (!E || this.st >= E.dur || Math.hypot(ir, ifw) > 0.3 || ctl.punch || ctl.dash || ctl.block || ctl.kick || ctl.rocketP || ctl.weapon || ctl.grab || ctl.ult) this.set('idle');
        break;
      }
      case 'ult': this.updateUlt(dt); target = this.tpose; break;
      case 'ko': {
        target = poseKeys([[0, P({ lean: -0.4, tilt: -0.2, crouch: 40, head: -0.4 })], [0.8, P({ tilt: -0.7, crouch: 120, lean: -0.3, aN: -0.6, aF: -0.8, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2, head: -0.5 })], [2.2, P({ tilt: -1.3, crouch: 150, lean: -0.3, aN: -0.8, aF: -1, hN: 1, kN: 1.5, hF: 0.7, kF: 1.3, head: -0.5 })]], this.st);
        approach2(this, 0, 0, 400 * dt); this.y = Math.max(-160, this.y - dt * (this.st > 1.2 ? 60 : 0));
        if (this.st > 0.75 && !this.fired) { this.fired = 1; const [bx, bz] = this.local(-140); FX3.splash(bx, bz, 70, 2); Sound.play('splash', 2); Sound.play('boom', 1); Cam.shake(0.7); }
        break;
      }
      case 'win': target = P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.15, crouch: 0, aF: 0.4, eF: 1.6, glow: 0.6 }); approach2(this, 0, 0, 1200 * dt); this.legYaw = damp(this.legYaw, 0, 6, dt); break;
      case 'drop': target = this.tpose; break;
      case 'cine': { // a story scene is posing this robot
        approach2(this, 0, 0, 2400 * dt); this.legYaw = damp(this.legYaw, 0, 8, dt);
        const cp = this.cinePose; target = typeof cp === 'function' ? cp(this.st, this) : (cp || POSE0);
        const T = this.cineFace; if (T) this.yaw = turnTo(this.yaw, yawTo((T.x !== undefined ? T.x : T[0]) - this.x, (T.z !== undefined ? T.z : T[1]) - this.z), 3 * dt);
        break;
      }
    }
    if (this.state !== 'idle' && this.state !== 'walk') { this.momentum(dt, 0); this.idleT += dt; this.settleT = 0; } // any other move: the torso lean relaxes (and the next walk starts a fresh stride)
    // physics: move, stay inside the buoys, don't walk through the monster or the scenery
    this.x += this.vx * dt; this.z += this.vz * dt;
    F.bound(this);
    if (this.state !== 'grabbed' && this.state !== 'dash' && this.state !== 'grapple' && this.state !== 'ko') for (const K2 of F.kaijus) {
      if (!kaijuLive(K2) || Math.abs(K2.y) >= 100 || K2.state === 'held' || K2.state === 'thrown') continue;
      const bx = this.x - K2.x, bz = this.z - K2.z, e = Math.hypot(bx, bz) || 1, minD = this.rad + K2.rad;
      if (e < minD) { const push = minD - e, ux = bx / e, uz = bz / e; this.x += ux * push * 0.8; this.z += uz * push * 0.8; K2.x -= ux * push * 0.2; K2.z -= uz * push * 0.2; }
    }
    for (const M2 of F.mechs) if (M2 !== this && mechLive(M2) && this.state !== 'ko') { const bx = this.x - M2.x, bz = this.z - M2.z, e = Math.hypot(bx, bz) || 1, minD = this.rad + M2.rad; if (e < minD) { const push = (minD - e) * 0.5; this.x += bx / e * push; this.z += bz / e * push; } }
    for (const pr of F.props) if (!pr.broken) { const px = this.x - pr.x, pz = this.z - pr.z, pd = Math.hypot(px, pz) || 1, mn = pr.r + this.rad; if (pd < mn) { this.x = pr.x + px / pd * mn; this.z = pr.z + pz / pd * mn; } }
    if (F.solid) F.solid(this);
    const k = (this.state === 'jab' || this.state === 'cross' || this.state === 'upper' || this.state === 'rocket' || this.state === 'dash') ? 40 : 18;
    for (const key in POSE0) this.pose[key] = damp(this.pose[key], target[key], k, dt);
    this.tpose = target;
  }
  coopUlt(ctl) { // co-op drift: overdrive fires only when BOTH pilots press their key together
    if (!Run.coop || F.training || this.ctl) return ctl.ult;
    this.ultL = Math.max(0, (this.ultL || 0) - STEP); this.ultR = Math.max(0, (this.ultR || 0) - STEP);
    if (Input.pressed.has('KeyQ')) this.ultL = 0.45; if (Input.pressed.has('KeyI') || Input.pressed.has('KeyU') || Input.pressed.has('PadRB') || Input.pressed.has('PadRT')) this.ultR = 0.45;
    if (this.sync >= 100 && (this.ultL > 0) !== (this.ultR > 0) && !this.waitSaid) { this.waitSaid = true; F.banner('DRIFT SYNC: BOTH PILOTS PRESS!', '#7ff', 1.2); }
    if (this.ultL > 0 && this.ultR > 0) { this.ultL = this.ultR = 0; this.waitSaid = false; F.banner('DRIFT SYNC!', '#7ff'); return true; } return false;
  }
  startCounter() { this.counterT = 0; this.set('counter'); Sound.play('whoosh', 1.2); Sound.play('servo'); }
  tryGrapple() { // any stunned monster within arm's reach (the locked one first)
    const can = Q => kaijuLive(Q) && Q.state === 'stagger' && Q.y <= 120 && Q.y >= -100 && this.gapTo(Q) <= 120;
    let K = this.tgt(); if (!can(K)) K = F.foesOf(this).find(can); if (!K) return false;
    const fin = K.hp <= K.maxHp * (K.player ? 0.1 : 0.15) && !F.roam;
    this.lock = K; this.set('grapple'); this.gr = { fin, K }; this.yaw = this.kYaw(); K.set('held'); K.move = null; K.mem.m = {}; K.vx = K.vz = 0; K.tele = 0; K.warn = null; F.decals = F.decals.filter(d => d.K !== K);
    F.banner(fin ? 'FINISHER!' : 'GRAPPLE!', fin ? '#ff5a5a' : '#ffd23a'); Sound.play('grab'); Sound.play('servo');
    if (fin) { F.slow = 0.55; F.slowT = 2.0; F.finisher = { t: 0, M: this, K }; if (this === F.me) Medals.give('finisher'); } this.inv = Math.max(this.inv, 1.4);
    return true;
  }
  aheadPt(d = 1100, y = 230) { const [x, z] = this.local(d); return { x, y, z }; } // where to aim with nothing locked on
  // ---------- held items ----------
  tryPickup() {
    let best = null, bd = 200;
    for (const it of F.items) if (!it.held && it.state === 'float') { const dd = itemDist3(it, this.x, this.z) - this.rad; if (dd < bd) { bd = dd; best = it; } }
    if (!best) return false;
    this.pickT = best; this.set('pickup'); Sound.play('servo'); return true;
  }
  heldTip() { const [x, z] = this.local(90 + (this.held ? this.held.len * 0.6 : 0)); return { x, y: this.y + 260 * this.d.scale, z }; }
  useHeld() { const it = this.held; if (!it) return; it.dur--; const p = this.heldTip(); FX3.debris(p.x, p.y, p.z, 5, it.col); if (it.dur <= 0) this.breakHeld(); }
  breakHeld() {
    const it = this.held; if (!it) return; this.held = null; it.held = null; it.state = 'gone'; F.items = F.items.filter(x => x !== it);
    const p = this.heldTip();
    FX3.debris(p.x, p.y, p.z, 18, it.col); FX3.debris(p.x, p.y, p.z, 8, '#2a2f38'); FX3.smoke(p.x, p.y, p.z, 8, 'rgba(60,60,66,0.6)', 1.2); FX3.flash(p.x, p.y, p.z, 120, '#ffd27a'); Sound.play('boom', 0.9); Cam.shake(0.4);
    F.banner(it.name + ' SHATTERED!', '#ff9a3a');
  }
  throwHeld() {
    const it = this.held; if (!it) return; this.held = null; it.state = 'thrown';
    const K = this.tgt(), c = K ? K.aimPoint() : this.aheadPt(1000, 200), s = this.d.scale, [x, z] = this.local(40 * s), y = this.y + 380 * s;
    const dx = c.x - x, dy = c.y - y, dz = c.z - z, hd = Math.hypot(dx, dz), tt = clamp(hd / 1250, 0.25, 0.9), g = 900;
    F.projs.push({ own: 'mech', by: this, kind: 'thrown', item: it, x, y, z, vx: dx / tt, vy: dy / tt + 0.5 * g * tt, vz: dz / tt, g: -g, r: it.kind === 'ship' ? 75 : 48, dmg: it.throwDmg * this.d.power * this.mods.dmg, kb: 260, poise: 90, life: 3, rot: 0, spin: 7, yaw: this.yaw + Math.PI / 2, col: it.col, breaker: it.kind === 'ship' });
    Sound.play('whoosh', 0.5); Sound.play('dashSfx'); Cam.shake(0.2);
  }
  dropHeld() { const it = this.held; if (!it) return; this.held = null; it.held = null; it.state = 'fall'; const [x, z] = this.local(100); it.x = x; it.z = z; it.y = 300; it.vy = 150; it.yaw = this.yaw + Math.PI / 2; }
  startCombo(name) { this.set(name); this.combo = name; Sound.play('whoosh', name === 'upper' ? 0.7 : 1); Sound.play('windup', this.wt * (name === 'upper' || name === 'hammer' ? 1.15 : 0.8)); }
  // ---------- weight: momentum, turning, the walk cycle, footfalls ----------
  drive(tx, tz, up, dn, dt) { // walking speed changes at a limited rate: speed up along the stick, brake any sideways drift a little harder
    const L = Math.hypot(tx, tz); if (L < 1) { approach2(this, 0, 0, dn * dt); return; }
    const ux = tx / L, uz = tz / L; let par = this.vx * ux + this.vz * uz; const px = this.vx - par * ux, pz = this.vz - par * uz, pl = Math.hypot(px, pz), pk = pl > 0 ? Math.max(0, pl - dn * 1.4 * dt) / pl : 0;
    par = par < L ? Math.min(L, par + (par < 0 ? dn * 1.2 : up * (1.6 - 0.9 * par / L)) * dt) : Math.max(L, par - dn * dt); // the first stride bites hard, the last of the speed builds slowly (~0.28 s in all)
    this.vx = ux * par + px * pk; this.vz = uz * par + pz * pk;
  }
  turn3(want, dt) { // turning at a limited rate: the frame spins up, swings round and eases to a stop; big servos whine on a fast turn
    const e = wrapA(want - this.yaw), wMax = 11.4 - 3 * this.wt, acc = 90, wWant = Math.sign(e) * Math.min(wMax, Math.sqrt(2 * acc * 0.85 * Math.abs(e)), Math.abs(e) * 26);
    this.yawV = approach(this.yawV || 0, wWant, acc * dt); this.yaw += this.yawV * dt;
    const a = Math.abs(this.yawV); this.turnCd = (this.turnCd || 0) - dt;
    if (a > 3 && Math.abs(e) > 0.8 && !this.turning && this.turnCd <= 0 && !this.ai && !(this.ctl instanceof BotCtl)) { Sound.play('turn', this.wt, Math.min(1, Math.abs(e) / 2.5)); this.turnCd = 0.6; } // only a real swing whines, not the small corrections tracking a monster
    this.turning = a > 3 ? true : a < 1.5 ? false : this.turning;
  }
  stride(dt, go, back) { // advance the walk cycle; a foot lands at each half turn (near/right leg at pi/2, far/left at 3pi/2), timed to when the damped pose gets there
    const dir = back ? -1 : 1, rate = 6.2 * this.d.speed * Math.max(0.55, Math.min(1, go * 1.15)) * dir, lag = this.stepLag * dir, fresh = this.state !== 'walk' && this.idleT > 0.25;
    if (fresh) this.walkPh = Math.PI / 2 + lag - rate * 0.2; // a fresh start: the first foot comes down ~0.2 s after the stick moves
    if (fresh || dir !== this.stepDir) { this.stepDir = dir; this.stepI = Math.floor((this.walkPh - Math.PI / 2 - lag) / Math.PI); }
    this.walkPh += rate * dt; this.state = 'walk'; this.idleT = 0; this.settleT = 0;
    const i = Math.floor((this.walkPh - Math.PI / 2 - lag) / Math.PI);
    if (i !== this.stepI) { this.stepI = i; this.footstep(i % 2 ? -1 : 1, go); }
  }
  settle() { const c = Math.cos(this.walkPh); if (Math.abs(c) > 0.35) { this.settleT = 0.09; this.settleSide = c > 0 ? 1 : -1; } } // stopped mid-stride: the raised foot comes down with a lighter thud
  momentum(dt, aF) { // the torso leans into a start, rocks back on a stop, then settles with a little overshoot (a damped spring, ~2 Hz)
    const tgt = clamp(aF / 950, -1.2, 1.2) * 0.1 * (0.75 + 0.25 * this.wt);
    this.leanV += ((tgt - this.leanS) * 150 - this.leanV * 10) * dt; this.leanS += this.leanV * dt;
  }
  footstep(side = 1, go = 1) { // a foot lands: a deep thud and a creak of metal, a ring and spray of sea at the foot — and the pilots feel it
    const s = this.d.scale, k = this.wt * (0.5 + 0.5 * go), ly = this.legYaw || 0, fw = (this.stepDir < 0 ? -56 : 64) * s, sd = side * 36 * s;
    const [fx, fz] = this.local(fw * Math.cos(ly) + sd * Math.sin(ly), -fw * Math.sin(ly) + sd * Math.cos(ly));
    Sound.play('stomp', k, side); if (chance(0.18)) Sound.play('hiss');
    FX3.stomp(fx, fz, k * s);
    if (this === F.me && typeof CAMRIG !== 'undefined') CAMRIG.footfall(side, k);
  }
  meleeCheck(fw, up, r, dmg, kb, poise, kind, breaker) {
    const s = this.d.scale, [ax, az] = this.local(fw * s), f = a3f(this.yaw), sph = { x: ax, y: this.y + up * s, z: az, r: r * s };
    const atk = { dmg: dmg * this.d.power * this.mods.dmg * (this.flowT > 0 ? 1.15 : 1), kb, poise, dx: f[0], dz: f[1], kind, breaker, by: this };
    let res = F.hitKaiju(sph, atk);
    if (F.hitWorld) { const w = F.hitWorld(sph, atk); if (!res && w) { this.hasHit = true; return null; } } // smashing buildings in the city
    if (res) { this.hasHit = true; this.energy = Math.min(100, this.energy + 2.5); this.chain++; this.chainT = 1.2; this.stats.maxCombo = Math.max(this.stats.maxCombo, this.chain); if (this.mods.shock) F.shockArc(res); if (kind === 'swing') this.useHeld(); this.comboTier(); }
    return res;
  }
  // ---------- weapons ----------
  tryWeapon() {
    const cost = WCOST[this.wk] * this.mods.cost;
    if (this.energy < cost) { F.flashMeter = 0.6; Sound.play('ui', 3); return; }
    this.energy -= cost; this.set('weapon');
    if (this.wk === 'aegis') Sound.play('charge', 0.35);
  }
  updateWeapon(dt) {
    const t = this.st, s = this.d.scale, K = this.tgt(), kc = K ? K.aimPoint() : this.aheadPt(), pw = this.d.power * this.mods.dmg;
    approach2(this, 0, 0, 2000 * dt); if (t < 0.32) this.yaw = turnTo(this.yaw, this.kYaw(), 10 * dt);
    const hd = Math.hypot(kc.x - this.x, kc.z - this.z), A = clamp(Math.atan2(kc.y - (this.y + 280 * s), Math.max(hd - 120, 80)), -0.3, 0.95);
    const shoot = (fw, side, up, speed, spread = 0) => { // muzzle position + velocity toward the monster
      const [x, z] = this.local(fw * s, side * s), y = this.y + up * s, dx = kc.x - x + rand(-spread, spread), dy = kc.y - y + rand(-spread, spread), dz = kc.z - z + rand(-spread, spread), L = Math.hypot(dx, dy, dz) || 1;
      return { x, y, z, vx: dx / L * speed, vy: dy / L * speed, vz: dz / L * speed };
    };
    if (this.wk === 'aegis') {
      this.tpose = poseKeys([[0, P({ aN: 1.2, eN: 0.6, cannon: 0.3 })], [0.15, P({ aN: 1.57, eN: 0, cannon: 1, glow: 0.3, lean: 0.06, hN: 0.4, hF: -0.4 })], [0.34, P({ aN: 1.57, eN: 0, cannon: 1, glow: 1, lean: 0.06, hN: 0.4, hF: -0.4 })], [0.42, P({ aN: 1.8, eN: 0, cannon: 1, glow: 0.2, lean: -0.14, hN: 0.4, hF: -0.4 })], [0.7, P({ aN: 1.4, eN: 0.4, cannon: 0 })]], t);
      if (t < 0.6) this.tpose.aN += A;
      if (t >= 0.34 && !this.fired) {
        this.fired = 1; Sound.play('plasma'); Cam.shake(0.25); Cam.kick(0, 8); const f = a3f(this.yaw); this.vx = -f[0] * 160; this.vz = -f[1] * 160;
        const o = shoot(26 + 176 * Math.cos(A), 64, 280 + 176 * Math.sin(A), 1500);
        F.projs.push(Object.assign(o, { own: 'mech', by: this, kind: 'plasma', r: 34, dmg: 28 * pw, kb: 200, poise: 45, life: 1.6, col: this.cols.glow }));
        FX3.flash(o.x, o.y, o.z, 90, this.cols.glow);
      }
      if (t >= 0.75) this.set('idle');
    } else if (this.wk === 'anvil') {
      this.tpose = poseKeys([[0, P({ crouch: 10, lean: 0.02 })], [0.18, P({ crouch: 28, lean: -0.08, aN: 0.8, eN: 2.2, aF: 0.9, eF: 2.2, glow: 0.4 })], [0.75, P({ crouch: 28, lean: -0.08, aN: 0.8, eN: 2.2, aF: 0.9, eF: 2.2 })], [0.95, POSE0]], t);
      const n = Math.floor((t - 0.18) / 0.075);
      if (t >= 0.18 && n >= this.fired && this.fired < 6) {
        this.fired++; Sound.play('missile'); Cam.shake(0.08);
        const sd = this.fired % 2 ? 1 : -1, [x, z] = this.local(-30 * s, sd * 30 * s), y = this.y + 300 * s, f = a3f(this.yaw), r = [Math.sin(this.yaw), Math.cos(this.yaw)], side = sd * rand(150, 300), fw = rand(200, 360);
        F.projs.push({ own: 'mech', by: this, tgtK: K, kind: 'missile', x, y, z, vx: f[0] * fw + r[0] * side, vy: rand(500, 700), vz: f[1] * fw + r[1] * side, r: 16, dmg: 7.5 * pw, kb: 30, poise: 10, life: 3, home: 1, col: '#ffb347' });
        FX3.smoke(x, y, z, 2, 'rgba(120,120,120,0.5)', 0.6);
      }
      if (t >= 0.95) this.set('idle');
    } else if (this.wk === 'solaris') {
      this.tpose = poseKeys([[0, P({ aN: 1.2, eN: 0.5, glow: 0.3 })], [0.2, P({ aN: 1.57, eN: 0, glow: 1, lean: 0.05 })], [0.32, P({ aN: 1.57, eN: 0, glow: 1, lean: 0.05 })], [0.4, P({ aN: 1.7, eN: 0, glow: 0.3, lean: -0.1 })], [0.65, POSE0]], t);
      if (t < 0.5) this.tpose.aN += A;
      if (t >= 0.3 && !this.fired) {
        this.fired = 1; Sound.play('plasma'); Sound.play('zap'); Cam.shake(0.3);
        const o = shoot(26 + 150 * Math.cos(A), 64, 280 + 150 * Math.sin(A), 1);
        F.projs.push({ own: 'mech', by: this, kind: 'lance', x: o.x, y: o.y, z: o.z, x0: o.x, y0: o.y, z0: o.z, dx: o.vx, dy: o.vy, dz: o.vz, len: 2600, vx: 0, vy: 0, vz: 0, r: 30, dmg: 32 * pw, kb: 160, poise: 50, life: 0.6, col: this.cols.glow });
        FX3.flash(o.x, o.y, o.z, 120, this.cols.glow);
      }
      if (t >= 0.65) this.set('idle');
    } else if (this.wk === 'orca') { // HARPOON: a tethered spear that drags the monster in
      this.tpose = poseKeys([[0, P({ aN: 1.1, eN: 0.7, crouch: 8 })], [0.16, P({ aN: 1.57, eN: 0, lean: 0.08, glow: 0.5, hN: 0.3, hF: -0.3 })], [0.3, P({ aN: 1.62, eN: 0, lean: -0.04, glow: 1, hN: 0.3, hF: -0.3 })], [0.5, P({ aN: 1.1, eN: 0.9, aF: 0.9, eF: 1.3, lean: -0.24, crouch: 30 })], [0.85, POSE0]], t);
      if (t < 0.4) this.tpose.aN += A;
      if (t >= 0.24 && !this.fired) {
        this.fired = 1; Sound.play('dart'); Sound.play('clang', 0.6); Cam.kick(0, 6);
        const o = shoot(4 + 150 * Math.cos(A), 64, 280 + 150 * Math.sin(A), 2400);
        F.projs.push(Object.assign(o, { own: 'mech', by: this, kind: 'harpoon', r: 26, dmg: 13 * pw, kb: 560, poise: 60, pull: 1, life: 0.75, col: this.cols.glow }));
        FX3.flash(o.x, o.y, o.z, 70, this.cols.glow);
      }
      if (t >= 0.85) this.set('idle');
    } else if (this.wk === 'halberd') { // GLAIVE THROW: a spinning blade that flies out and comes back
      this.tpose = poseKeys([[0, P({ aN: 0.4, eN: 1.7, lean: -0.1, crouch: 12 })], [0.2, P({ aN: 2.3, eN: 0.4, lean: -0.16, glow: 0.6 })], [0.32, P({ aN: 1.25, eN: 0, lean: 0.24, glow: 1 })], [0.6, P({ aN: 1.05, eN: 0.4, lean: 0.1 })], [0.8, POSE0]], t);
      if (t >= 0.28 && !this.fired) {
        this.fired = 1; Sound.play('whoosh', 1.3); Cam.kick(0, 4);
        const o = shoot(140, 70, 270, 1750);
        F.projs.push(Object.assign(o, { own: 'mech', by: this, kind: 'glaive', r: 50, dmg: 11 * pw, kb: 90, poise: 24, life: 2.6, col: this.cols.glow, out: clamp(hd + 200, 520, 1500), gone: 0 }));
      }
      if (t >= 0.8) this.set('idle');
    } else if (this.wk === 'tempest') { // RAIL CANNON: a short charge, then a piercing beam with heavy recoil
      const ax = 26 + 200 * Math.cos(A), ay = 280 + 200 * Math.sin(A);
      this.tpose = poseKeys([[0, P({ aN: 1.2, eN: 0.6, cannon: 0.4, crouch: 10 })], [0.2, P({ aN: 1.57, eN: 0, cannon: 1, glow: 0.5, lean: 0.04, crouch: 24, hN: 0.4, hF: -0.4 })], [0.55, P({ aN: 1.57, eN: 0, cannon: 1, glow: 1, lean: 0.04, crouch: 24, hN: 0.4, hF: -0.4 })], [0.66, P({ aN: 1.85, eN: 0, cannon: 1, glow: 0.2, lean: -0.22, crouch: 34, hN: 0.4, hF: -0.4 })], [1.0, P({ aN: 1.3, eN: 0.4, cannon: 0 })]], t);
      if (t < 0.6) this.tpose.aN += A;
      if (t > 0.18 && t < 0.56) { const [mx, mz] = this.local(ax * s, 64 * s); if (chance(0.6)) FX3.flash(mx, this.y + ay * s, mz, 40 + (t - 0.18) * 300, this.cols.glow, 0.05); if (this.fired === 0) { this.fired = -1; Sound.play('charge', 0.8); } }
      if (t >= 0.56 && this.fired < 1) {
        this.fired = 1; Sound.play('plasma'); Sound.play('boom', 0.9); Cam.shake(0.5); Cam.kick(0, 12); const f = a3f(this.yaw); this.vx = -f[0] * 460; this.vz = -f[1] * 460;
        const o = shoot(ax, 64, ay, 1);
        F.projs.push({ own: 'mech', by: this, kind: 'lance', x: o.x, y: o.y, z: o.z, x0: o.x, y0: o.y, z0: o.z, dx: o.vx, dy: o.vy, dz: o.vz, len: 3200, vx: 0, vy: 0, vz: 0, r: 42, w: 2.3, dmg: 36 * pw, kb: 260, poise: 70, life: 0.5, col: this.cols.glow });
        FX3.flash(o.x, o.y, o.z, 220, this.cols.glow); FX3.shock(o.x, o.y, o.z, 220, this.cols.glow);
      }
      if (t >= 1.0) this.set('idle');
    } else {
      this.tpose = poseKeys([[0, P({ aF: 1.2, eF: 0.4 })], [0.1, P({ aF: 1.57, eF: 0, lean: 0.1, glow: 0.4 })], [0.45, P({ aF: 1.57, eF: 0, lean: 0.1 })], [0.6, POSE0]], t);
      if (t < 0.5) this.tpose.aF += A;
      const n = Math.floor((t - 0.1) / 0.09);
      if (t >= 0.1 && n >= this.fired && this.fired < 3) {
        this.fired++; Sound.play('dart'); Cam.kick(0, 4);
        const o = shoot(190 * Math.cos(A), -64, 284 + 190 * Math.sin(A), 2100, 20);
        F.projs.push(Object.assign(o, { own: 'mech', by: this, kind: 'dart', r: 14, dmg: 10 * pw, kb: 40, poise: 14, life: 0.9, col: this.cols.glow }));
      }
      if (t >= 0.6) this.set('idle');
    }
  }
  // ---------- overdrive ----------
  updateUlt(dt) {
    const t = this.st, K = (F.ult && F.ult.M === this && F.ult.K) || this.tgt() || this.ghostK(), pw = this.d.power * this.mods.dmg;
    this.yaw = turnTo(this.yaw, yawTo(K.x - this.x, K.z - this.z), 6 * dt); const f = a3f(this.yaw);
    if (this.uk === 'aegis') {
      this.tpose = poseKeys([[0, P({ blade: 0, aN: 0.6 })], [0.45, P({ blade: 1, aN: 3.0, eN: 0.2, lean: -0.1, crouch: 20, jets: 0.5, glow: 0.8 })], [0.62, P({ blade: 1, aN: 0.55, eN: 0.1, lean: 0.5, crouch: 30, jets: 1 })], [0.8, P({ blade: 1, aN: 0.55, eN: 0.1, lean: 0.45, crouch: 30, jets: 0.4 })], [0.95, P({ blade: 1, aN: 2.7, eN: 0.1, lean: -0.2, crouch: 0, jets: 0.8 })], [1.25, P({ blade: 1, aN: 2.6, eN: 0.2, lean: -0.15 })], [1.6, P({ blade: 0, aN: 0.4 })]], t);
      if (t > 0.45 && t < 0.62 && this.gapTo(K) > -40) { this.vx = f[0] * 1500; this.vz = f[1] * 1500; } else approach2(this, 0, 0, 5000 * dt);
      if (t >= 0.62 && this.ultHits === 0) { this.ultHits = 1; F.ultHit(46 * pw, 120, 'SLASH'); }
      if (t >= 0.95 && this.ultHits === 1) { this.ultHits = 2; F.ultHit(40 * pw, 380, 'FINISH'); }
      if (t >= 1.6) this.endUlt();
    } else if (this.uk === 'anvil') {
      this.tpose = poseKeys([[0, P({ crouch: 40 })], [0.5, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, crouch: -10, jets: 1, lean: -0.1, glow: 1 })], [0.7, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 1, glow: 1 })], [0.82, P({ aN: 1.1, eN: 0.1, aF: 1.15, eF: 0.1, crouch: 90, lean: 0.5, glow: 1 })], [1.4, P({ aN: 1.1, eN: 0.1, aF: 1.15, eF: 0.1, crouch: 80, lean: 0.45 })], [1.8, POSE0]], t);
      this.y = t < 0.7 ? easeOut(t / 0.7) * 170 : Math.max(0, 170 - (t - 0.7) / 0.12 * 170);
      if (t < 0.7) { const g = Math.max(0, this.gapTo(K) - 60) * 1.3; this.vx = f[0] * g; this.vz = f[1] * g; } else { this.vx = 0; this.vz = 0; }
      if (t >= 0.82 && this.ultHits === 0) {
        this.ultHits = 1; this.y = 0; const [sx, sz] = this.local(120); FX3.splash(sx, sz, 90, 2.4); Sound.play('boom', 2); Sound.play('splash', 2.5); Cam.shake(1);
        FX3.shock(sx, 70, sz, 500, this.cols.glow); F.ultHit(78 * pw, 420, 'QUAKE');
      }
      if (t >= 1.8) this.endUlt();
    } else if (this.uk === 'solaris') {
      this.tpose = poseKeys([[0, P({ crouch: 30 })], [0.5, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 1, glow: 1, lean: -0.1 })], [1.3, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 0.8, glow: 1, lean: -0.1 })], [1.45, P({ aN: 1.3, eN: 0, aF: 1.4, eF: 0, jets: 1, glow: 1, lean: 0.4 })], [2.0, P({ aN: 1.2, eN: 0.2, lean: 0.2 })], [2.3, POSE0]], t);
      this.y = t < 0.5 ? easeOut(t / 0.5) * 150 : t < 1.9 ? 150 - Math.sin(t * 6) * 6 : Math.max(0, 150 - (t - 1.9) / 0.3 * 150);
      this.vx = 0; this.vz = 0;
      const [ox, oz] = this.local(20), oy = this.y + 560;
      if (t > 0.5 && t < 1.45) { const g = (t - 0.5) / 0.95; if (chance(0.4)) FX3.flash(ox, oy, oz, 60 + 150 * g, this.cols.glow, 0.06); if (chance(0.5)) FX3.embers(ox, oy, oz, 2, this.cols.accent); if (!this.mem1) { this.mem1 = 1; Sound.play('charge', 1); } }
      if (t >= 1.45 && this.ultHits === 0) { this.ultHits = 1; const c = K.aimPoint(); FX3.flash(c.x, c.y, c.z, 380, '#fff3c0', 0.4); FX3.shock(c.x, 80, c.z, 520, this.cols.glow); Sound.play('boom', 2); World.flash = 0.8; F.ultHit(44 * pw, 160, 'SUPERNOVA'); }
      if (t >= 1.6 && this.ultHits === 1) { this.ultHits = 2; F.ultHit(26 * pw, 160, null, true); FX3.embers(K.x, 200, K.z, 30, this.cols.accent); }
      if (t >= 1.75 && this.ultHits === 2) { this.ultHits = 3; F.ultHit(26 * pw, 420, 'FINISH'); }
      if (t >= 2.3) { this.y = 0; this.mem1 = 0; this.endUlt(); }
    } else if (this.uk === 'orca') { // BREACHING SLAM: dive under, erupt beneath the monster, then hammer it into the sea
      const live = K && !K.ghost && kaijuLive(K);
      if (t < 0.35) { this.tpose = P({ crouch: 60, lean: 0.55, aN: 0.3, aF: 0.3 }); this.y = -easeIn(t / 0.35) * 330; approach2(this, 0, 0, 4000 * dt); if (!this.mem1) { this.mem1 = 1; FX3.splash(this.x, this.z, 70, 2.4); Sound.play('splash', 2.4); } }
      else if (t < 0.85) { this.y = -330; this.tpose = P({ crouch: 40, lean: 0.6, aN: 2.6, eN: 0.2, aF: 2.6, eF: 0.2 }); const sp = Math.min(1900, Math.max(0, this.gapTo(K) + 60) / Math.max(0.06, 0.85 - t)); this.vx = f[0] * sp; this.vz = f[1] * sp; if (chance(0.8)) FX3.splash(this.x + rand(-60, 60), this.z + rand(-60, 60), 5, 1.2); }
      else if (t < 1.25) { const u = (t - 0.85) / 0.4; this.vx = 0; this.vz = 0; this.y = -330 + easeOut(u) * 700; this.tpose = P({ aN: 3.0, eN: 0.1, aF: 3.0, eF: 0.1, crouch: -20, lean: -0.1, jets: 1, glow: 1 });
        if (this.ultHits === 0) { this.ultHits = 1; FX3.splash(this.x, this.z, 130, 3.4); Sound.play('splash', 3); Sound.play('boom', 1.5); Cam.shake(0.9); F.ultHit(30 * pw, 0, 'BREACH'); if (live) K.y = Math.max(K.y, 280); } }
      else if (t < 1.55) { const u = (t - 1.25) / 0.3; this.y = 370 * (1 - easeIn(u)); this.tpose = P({ aN: 1.0, eN: 0.1, aF: 1.05, eF: 0.1, crouch: 70, lean: 0.55, glow: 1 }); if (live) K.y = Math.max(0, K.y - dt * 900); }
      else { this.y = 0; this.tpose = poseKeys([[1.55, P({ aN: 1.0, eN: 0.1, aF: 1.05, eF: 0.1, crouch: 70, lean: 0.5 })], [2.1, POSE0]], t);
        if (this.ultHits === 1) { this.ultHits = 2; const [sx, sz] = this.local(120); FX3.splash(sx, sz, 110, 3); FX3.shock(sx, 70, sz, 640, this.cols.glow); FX3.ring(sx, sz, 760, hexA(this.cols.glow, 0.8)); Sound.play('boom', 2.4); Sound.play('splash', 2.6); Cam.shake(1); World.flash = Math.max(World.flash, 0.5); F.ultHit(62 * pw, 440, 'FINISH'); } }
      if (t >= 2.1) { this.y = 0; this.mem1 = 0; this.endUlt(); }
    } else if (this.uk === 'halberd') { // CRESCENT STORM: a flurry of blade cuts, then one huge crescent
      const n = 6;
      if (t < 0.3) { this.tpose = P({ blade: 1, aN: 2.6, eN: 0.3, crouch: 30, lean: 0.3, jets: 0.6 }); if (this.gapTo(K) > 20) { this.vx = f[0] * 1400; this.vz = f[1] * 1400; } else approach2(this, 0, 0, 6000 * dt); }
      else if (t < 1.3) {
        const i = Math.floor((t - 0.3) * n); approach2(this, 0, 0, 6000 * dt);
        this.tpose = i % 2 ? P({ blade: 1, aN: 0.45, eN: 0.1, lean: 0.38, crouch: 34, glow: 0.8 }) : P({ blade: 1, aN: 2.8, eN: 0.2, lean: -0.12, crouch: 12, glow: 0.8 });
        if (i >= this.ultHits && this.ultHits < n) { this.ultHits++; F.ultHit(6.5 * pw, 30, null, true); const c = K.aimPoint(); FX3.sparks(c.x, c.y, c.z, 14, this.cols.glow, 12); Sound.play('whoosh', 1.4); }
      } else {
        this.tpose = poseKeys([[1.3, P({ blade: 1, aN: 0.2, eN: 1.8, crouch: 50, lean: -0.3, glow: 1 })], [1.55, P({ blade: 1, aN: 0.2, eN: 1.8, crouch: 54, lean: -0.32, glow: 1 })], [1.68, P({ blade: 1, aN: 2.9, eN: 0.1, crouch: -10, lean: 0.42, glow: 1, jets: 1 })], [2.2, P({ blade: 0, aN: 0.5 })]], t);
        if (t >= 1.68 && this.ultHits === n) {
          this.ultHits++; const c = K.aimPoint(), [cx, cz] = this.local(60); World.flash = Math.max(World.flash, 0.5); Sound.play('boom', 2); Sound.play('whoosh', 2);
          F.projs.push({ own: 'fx', fx: 1, by: this, kind: 'crescent', x: cx, y: c.y, z: cz, vx: f[0] * 2600, vy: 0, vz: f[1] * 2600, r: 420, life: 0.5, col: this.cols.glow });
          FX3.shock(c.x, c.y, c.z, 700, this.cols.glow); FX3.flash(c.x, c.y, c.z, 420, '#ffffff', 0.3); F.ultHit(48 * pw, 400, 'FINISH');
        }
      }
      if (t >= 2.2) this.endUlt();
    } else if (this.uk === 'tempest') { // ORBITAL LANCE: paint the target, then a beam straight down from orbit
      this.vx = 0; this.vz = 0; const kx = K.x, kz = K.z;
      this.tpose = poseKeys([[0, P({ crouch: 20 })], [0.35, P({ aN: 2.9, eN: 0.1, cannon: 1, glow: 0.6, lean: -0.12, hN: 0.4, hF: -0.4 })], [1.2, P({ aN: 2.95, eN: 0.1, cannon: 1, glow: 1, lean: -0.14, hN: 0.4, hF: -0.4 })], [1.45, P({ aN: 1.4, eN: 0.3, aF: 0.5, eF: 1.4, crouch: 30, lean: 0.1 })], [2.6, P({ aN: 1.4, eN: 0.3, crouch: 20 })], [2.9, POSE0]], t);
      if (t >= 0.35 && !this.mem1) { this.mem1 = 1; F.mark(kx, kz, 320, this.cols.glow, 1.6); Sound.play('charge', 1); const [mx, mz] = this.local(30), my = this.y + 540 * this.d.scale; F.projs.push({ own: 'fx', fx: 1, by: this, kind: 'lance', x: mx, y: my, z: mz, x0: mx, y0: my, z0: mz, dx: 0, dy: 1, dz: 0, len: 4000, vx: 0, vy: 0, vz: 0, r: 12, w: 0.9, life: 0.45, col: this.cols.glow }); }
      if (t > 0.5 && t < 1.25 && chance(0.5)) FX3.flash(kx + rand(-220, 220), 60, kz + rand(-220, 220), 80, this.cols.glow, 0.05);
      if (t >= 1.25 && this.ultHits === 0) { this.ultHits = 1; F.projs.push({ own: 'fx', fx: 1, by: this, kind: 'lance', x: kx, y: 4400, z: kz, x0: kx, y0: 4400, z0: kz, dx: 0, dy: -1, dz: 0, len: 4400, vx: 0, vy: 0, vz: 0, r: 120, w: 6, life: 1.3, col: this.cols.glow }); World.flash = 0.9; Sound.play('boom', 2.6); Sound.play('plasma'); Cam.shake(1); FX3.splash(kx, kz, 140, 3.6); FX3.shock(kx, 120, kz, 820, this.cols.glow); F.ultHit(28 * pw, 0, 'IMPACT'); }
      if (t >= 1.25 && t < 2.2) { const i = 1 + Math.floor((t - 1.25) / 0.2); if (i > this.ultHits && this.ultHits < 5) { this.ultHits++; F.ultHit(9 * pw, 40, null, true); FX3.splash(kx + rand(-120, 120), kz + rand(-120, 120), 30, 1.6); } }
      if (t >= 2.25 && this.ultHits === 5) { this.ultHits = 6; FX3.shock(kx, 200, kz, 1000, '#ffffff'); FX3.ring(kx, kz, 1100, hexA(this.cols.glow, 0.9)); Sound.play('boom', 2.2); F.ultHit(30 * pw, 420, 'FINISH'); }
      if (t >= 2.9) { this.mem1 = 0; this.endUlt(); }
    } else {
      const hitsN = 12;
      if (t < 0.25) this.tpose = P({ crouch: 40, lean: 0.35, jets: 1 });
      else if (t < 1.5) {
        const i = Math.floor((t - 0.25) / 0.1), alt = i % 2;
        this.tpose = alt ? P({ aN: 1.57, eN: 0, aF: 0.3, eF: 2.1, lean: 0.35, jets: 0.6, glow: 0.8 }) : P({ aF: 1.57, eF: 0, aN: 0.3, eN: 2.1, lean: 0.3, jets: 0.6, glow: 0.8 });
        const gap = this.gapTo(K) - 30; if (gap > 0) { this.vx = f[0] * 700; this.vz = f[1] * 700; } else { this.vx = 0; this.vz = 0; }
        if (i >= this.ultHits && this.ultHits < hitsN) { this.ultHits++; F.ultHit(5.6 * pw, 30, null, true); }
      } else this.tpose = poseKeys([[1.5, P({ aN: 0.2, eN: 2.3, crouch: 34 })], [1.62, P({ aN: 2.8, eN: 0.3, crouch: -8, lean: -0.2, glow: 1 })], [2.0, POSE0]], t);
      if (t >= 1.62 && this.ultHits === hitsN) { this.ultHits++; F.ultHit(22 * pw, 420, 'FINISH'); }
      if (t >= 2.0) this.endUlt();
    }
  }
  ghostK() { if (!this._gk || this.st < 0.02) { const [x, z] = this.local(430); this._gk = { ghost: true, x, z, y: 0, rad: 120, def: { height: 300 }, aimPoint: () => ({ x, y: 220, z }) }; } return this._gk; } // overdrive with nothing in front: swing at the air
  endUlt() { this.set('idle'); this.inv = 0.4; this.y = 0; F.endUlt(this); }
  // ---------- taking hits ----------
  receive(a) { // a: { dmg, kb, sx, sz (where the hit came from), blockable, down, stun, grab }
    if (this.state === 'dash' && this.inv > 0 && this.pdCd <= 0 && this.hp > 0) { this.perfectDodge(); return 'miss'; } // dashed through it at the last moment
    if (this.hp <= 0 || this.inv > 0 || ['ult', 'ko', 'drop', 'win', 'down'].includes(this.state)) return 'miss';
    const facingIt = Math.abs(wrapA(yawTo(a.sx - this.x, a.sz - this.z) - this.yaw)) < 1.75;
    let px = this.x - a.sx, pz = this.z - a.sz, pl = Math.hypot(px, pz); if (pl < 1) { const f = a3f(this.yaw); px = -f[0]; pz = -f[1]; pl = 1; } const ux = px / pl, uz = pz / pl;
    this.engageT = 8;
    if (a.grab) { this.dropHeld(); this.set('grabbed'); this.grabber = a.from || null; this.vx = 0; this.vz = 0; Sound.play('grab'); return 'grab'; }
    if (this.state === 'block' && a.blockable && facingIt) {
      if (this.blockT < PARRY_WIN) { this.stats.parries++; this.addSync(18); Sound.play('parry'); this.counterT = 0.75; return 'parry'; }
      const chip = a.dmg * 0.18 * this.mods.armor; this.hp -= chip; this.stats.taken += chip; const kb = a.kb * 0.6 + 120; this.vx = ux * kb; this.vz = uz * kb;
      Sound.play('clang', 1); this.addSync(1); if (this.hp <= 0) this.hp = 1; return 'block';
    }
    const dmg = a.dmg * this.mods.armor; this.hp -= dmg; this.stats.taken += dmg; this.sync = Math.max(0, this.sync - 5); this.flashT = 0.08;
    if (this.flowT > 0) { this.flowT = 0; if (this === F.me && R3) R3.caBase = 0; F.banner('FLOW BROKEN', '#ff9a9a', 0.8, this.seat); }
    if (this === F.me && R3) R3.punch(0.5 + dmg / 30, -2);
    Sound.play('hurt'); this.chain = 0;
    if (chance(0.6) && this.scars.length < 12) this.scars.push({ x: rand(-44, 54), y: rand(-142, -62), r: rand(TAU), s: rand(7, 15) });
    if (this.hp <= 0) { this.hp = 0; this.dropHeld(); this.set('ko'); this.vx = ux * 120; this.vz = uz * 120; return 'ko'; }
    if (a.kb >= 330 || a.down) { this.dropHeld(); this.set('down'); this.vx = ux * a.kb * 0.9; this.vz = uz * a.kb * 0.9; this.yaw = yawTo(-ux, -uz); }
    else { this.set('hurt'); this.stun = a.stun || 0.38; this.vx = ux * a.kb; this.vz = uz * a.kb; }
    return 'hit';
  }
  comboTier() { // combo milestones; ten hits in a row puts the pilots in FLOW
    const c = this.chain, me = this.seat;
    if (c === 5) F.banner('NICE!', '#9ef', 0.7, me);
    if (c >= 10 && !(this.flowT > 0)) { this.flowT = 6; this.addSync(15); F.banner('FLOW STATE!', this.cols.glow, 1.6, me); Sound.play('ultStart'); if (this === F.me && R3) { R3.punch(0.7, 6); R3.caBase = 0.22; } Music.intensity = Math.max(Music.intensity, 2); }
    else if (this.flowT > 0) this.flowT = Math.max(this.flowT, 4.5);
    if (c === 20) { F.banner('UNSTOPPABLE!', '#ffd23a', 1.2, me); if (this === F.me) Medals.give('flow'); } if (c === 30) F.banner('LEGENDARY!', '#ff7ad8', 1.4, me);
  }
  perfectDodge() {
    if (this === F.me) Medals.add('dodges');
    this.pdCd = 1.1; this.dashCd = 0; this.counterT = 0.7; this.addSync(10); this.stats.parries++;
    F.banner('PERFECT DODGE!  J TO COUNTER', '#7ff', 1, this.seat); Sound.play('whoosh', 1.6); Sound.play('parry'); if (this === F.me) CFX.mine(() => { CFX.zoom(0.7, 0.4); CFX.speed(0.45, { col: '#7ff' }); });
    for (let i = 0; i < 6; i++) FX3.puff(this.x - this.dashX * i * 26, this.y + 200 * this.d.scale, this.z - this.dashZ * i * 26, this.cols.glow, 26 - i * 3, 0.5); // after-images
    if (!F.net) { F.slow = 0.3; F.slowT = 0.45; } if (this === F.me && R3) R3.punch(0.6, 4);
  }
  addSync(v) { const was = this.sync; this.sync = Math.min(100, this.sync + v * this.mods.sync); if (was < 100 && this.sync >= 100) F.onSyncFull(this); }
}
