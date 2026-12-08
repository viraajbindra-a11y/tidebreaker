// ===================== 19 A3 KAIJU: the monster brain in 3D =====================
// Attacks are "areas" on the water. The same area is drawn as a warning (yellow = blockable,
// red = dodge it) and used for the hit test, so what you see is exactly what hits you.
// Monsters track you while winding up, then commit — side-stepping at the right moment dodges.
function std3(o) {
  return Object.assign({ w: 1, cd: 2, track: 1 }, o, {
    run(K, t, dt) {
      const tl = K.T(o.tele), ta = o.act, tr = o.rec;
      if (t < tl) {
        K.telegraph(Math.min(1, t / tl * 1.3), o.unblock, o.label);
        if (!K.mem.m.cue) { K.mem.m.cue = 1; Sound.play(o.unblock ? 'alarm' : 'growl', K.def.pitch || 1); if (o.area) K.decal(o.area, o.unblock, tl); }
        if (o.track) K.track(dt, o.track * (t < tl * 0.6 ? 1 : 0)); // follows you, then commits: sidestep late
        o.pose(K, 'tele', t / tl, dt);
      } else if (t < tl + ta) {
        if (!K.mem.m.act) { K.mem.m.act = 1; Sound.play('whoosh', 0.6); o.onAct && o.onAct(K); }
        o.pose(K, 'act', (t - tl) / ta, dt);
        if (o.area) K.strikeArea(o.area(K), Object.assign({ blockable: !o.unblock }, o.atk));
      } else if (t < tl + ta + tr) { o.pose(K, 'rec', (t - tl - ta) / tr, dt); if (o.onRec && !K.mem.m.rec) { K.mem.m.rec = 1; o.onRec(K); } }
      else { o.onEnd && o.onEnd(K); return true; }
    }
  });
}
const A3S = { // area helpers (distances grow with the monster's size)
  sec: (K, reach, ang) => ({ s: 'sector', x: K.x, z: K.z, yaw: K.yaw, r0: 0, r1: K.rad + reach * K.scale, ang }),
  around: (K, reach) => ({ s: 'circle', x: K.x, z: K.z, r: K.rad + reach * K.scale }),
  at: (K, f, r, side = 0) => { const [x, z] = K.local(f * K.scale, side * K.scale); return { s: 'circle', x, z, r: r * K.scale }; },
};
function emerge3(K, dt) {
  const t = K.st, h = K.def.height + 80;
  if (!K.mem.e0) { K.mem.e0 = 1; K.y = -h; FX3.splash(K.x, K.z, 70, 2.4); Sound.play('splash', 2.5); Cam.shake(0.5); }
  K.y = -h * (1 - easeOut(clamp((t - 0.2) / 2.0, 0, 1)));
  K.track(dt, 0.6);
  if (t < 2.2 && chance(0.6)) FX3.splash(K.x + rand(-160, 160), K.z + rand(-160, 160), 3, 1);
  if (t > 2.3 && !K.mem.e1) { K.mem.e1 = 1; K.roar(1.3); }
  if (t > 3.9) { K.set('idle'); K.aiT = 0.9; K.mem.e0 = K.mem.e1 = 0; K.y = 0; }
}
// universal counters: monsters shove you off if you mash, and spin around if you camp behind them
const SHOVE3 = std3({ id: 'shove', range: [-999, 9999], front: 9, cd: 0, tele: 0.34, act: 0.16, rec: 0.45, track: 1.5, atk: { dmg: 6, kb: 420, stun: 0.45 },
  area: K => A3S.around(K, 210),
  pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.2 : 1, 14, dt); D(K, 'lean', ph === 'tele' ? -0.18 : ph === 'act' ? 0.28 : 0, 16, dt); },
  onAct(K) { FX3.shock(K.x, 140, K.z, K.rad + 210, '#ffffff'); FX3.splash(K.x, K.z, 30, 1.6); Sound.play('roar', 0.35, (K.def.pitch || 1) * 1.3); Cam.shake(0.3); } });
const PIVOT3 = std3({ id: 'pivot', range: [-999, 9999], front: 9, cd: 0, tele: 0.42, act: 0.24, rec: 0.45, track: 0, atk: { dmg: 8, kb: 340 },
  area: K => A3S.around(K, 190),
  pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.2 : 0.8, 10, dt); D(K, 'lean', ph === 'act' ? 0.2 : -0.1, 12, dt); if (ph === 'act') { const M = K.foe; K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), 16 * dt); } },
  onAct(K) { FX3.splash(K.x, K.z, 40, 1.8); Sound.play('whoosh', 1); Sound.play('splash', 1.2); Cam.shake(0.3); } });

const STRIKE_RANK = { miss: 0, block: 1, hit: 2, ko: 2, grab: 3, parry: 4 };
class Kaiju3 {
  constructor(def, diff) {
    const d3 = this.d3 = BOSS3[def.id];
    this.def = def; this.diff = diff; this.name = def.name; this.is3 = true;
    this.maxHp = Math.round(def.hp * diff.hp); this.hp = this.maxHp;
    this.x = A3.cx; this.z = A3.cz - 650; this.y = 0; this.yaw = -Math.PI / 2; this.vx = 0; this.vz = 0; this.pitch = 0;
    this.rad = d3.rad; this.scale = def.scale || 1; this.face = 1; this.yOff = 0;
    this.state = 'hidden'; this.st = 0; this.move = null; this.mt = 0; this.cool = {}; this.aiT = 1.2;
    this.maxPoise = def.poise; this.poise = def.poise; this.phase = 1; this.tele = 0; this.teleCol = '#ffd23a'; this.warn = null;
    this.flash = 0; this.grabT = 0; this.struck = false; this.walkD = 0; this.behindT = 0;
    this.a = Object.assign({ jaw: 0, ph: 0, breathe: 0, armN: 0, armF: 0, head: 0, lean: 0, glow: 0, walk: 0 }, def.anim || {});
    this.wounds = []; this.stunT = 0; this.flinchT = 0; this.mem = { m: {} };
    this.team = 'kaiju'; this.tgt = null; this.retgtT = 0; this.player = false; this.ctl = null; this.rage = 0; this.seat = -1; this.grabbed = null;
    this.hitSet = new Set(); this._struck = false; this.lastBy = null;
  }
  get struck() { return this._struck; } set struck(v) { this._struck = v; if (!v && this.hitSet) this.hitSet.clear(); }
  // who this monster is fighting: its target robot, or (with nobody around) a spot ahead so every attack still has somewhere to land
  get foe() { const T = this.tgt; if (T && mechLive(T)) return T; return this.phantom(); }
  phantom() {
    const P0 = this._ph || (this._ph = { phantom: true, y: 0, vx: 0, vz: 0, rad: 58, hgt: 330, state: 'idle', center() { return { x: this.x, y: 220, z: this.z }; }, receive() { return 'miss'; } });
    const yaw = this.player && this.ctl ? this.ctl.camYaw : this.wanderYaw !== undefined ? this.wanderYaw : this.yaw, d = this.rad + 420, f = a3f(yaw);
    P0.x = this.x + f[0] * d; P0.z = this.z + f[1] * d; return P0;
  }
  pickTarget() { // nearest robot, sticking with whoever hit it last
    const foes = F.foesOf(this), by = this.lastBy;
    if (by && mechLive(by) && foes.includes(by) && Math.hypot(by.x - this.x, by.z - this.z) < 1600 && chance(0.6)) { this.tgt = by; return; }
    this.tgt = nearestOf(foes, this.x, this.z, F.roam ? 3000 : 1e9);
  }
  get halfW() { return this.rad; } set halfW(v) { this.rad = v; }
  T(v) { return v * this.diff.tele; }
  set(s) { this.state = s; this.st = 0; }
  local(f, s = 0) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x + f * c + s * n, this.z - f * n + s * c]; }
  fwdV(sp) { const f = a3f(this.yaw); this.vx = f[0] * sp; this.vz = f[1] * sp; }
  dist() { const M = this.foe; return Math.hypot(M.x - this.x, M.z - this.z); }
  gap() { return this.dist() - this.rad - this.foe.rad; }
  rel() { const M = this.foe; return wrapA(yawTo(M.x - this.x, M.z - this.z) - this.yaw); }
  track(dt, k = 1) {
    const M = this.foe; if (this.player && M.phantom) { const [ir, ifw] = this.ctl.move(); if (Math.hypot(ir, ifw) < 0.2 && !this.move) return; } // a player monster aims where its camera looks
    this.yaw = turnTo(this.yaw, yawTo(M.x - this.x, M.z - this.z), this.d3.turn * k * dt * (this.phase > 1 ? 1.15 : 1) * (this.player ? 1.6 : 1));
  }
  hurtSpheres() { return this.d3.hurt(this).map(([f, u, s, r]) => { const [x, z] = this.local(f * this.scale, s * this.scale); return { x, y: this.y + u * this.scale, z, r: r * this.scale }; }); }
  aimPoint() { const h = this.hurtSpheres(); if (!h.length) return { x: this.x, y: Math.max(80, this.y + 120), z: this.z }; return h[0]; }
  center() { return this.aimPoint(); }
  update(dt) {
    this.retgtT -= dt; if (!this.player && (this.retgtT <= 0 || !mechLive(this.tgt)) && this.state !== 'move' && this.state !== 'grab') { this.retgtT = rand(1.2, 2); this.pickTarget(); }
    const M = this.foe; this.st += dt; this.flash -= dt; this.flinchT -= dt; this.inv = (this.inv || 0) - dt;
    this.a.ph += dt; this.a.breathe = Math.sin(this.a.ph * 2);
    this.tele = Math.max(0, this.tele - dt * 3); if (this.tele <= 0) this.warn = null;
    for (const k in this.cool) this.cool[k] -= dt;
    if (this.mem.hwT > 0) { this.mem.hwT -= dt; if (this.mem.hwT <= 0) this.mem.hw = 0; }
    if (this.state !== 'stagger' && this.poise < this.maxPoise && this.poise < 5000) this.poise = Math.min(this.maxPoise, this.poise + dt * this.maxPoise * 0.1);
    if (this.d3.passive) this.d3.passive(this, dt);
    if (this.cineAnim) for (const k in this.cineAnim) { const v = this.cineAnim[k]; this.a[k] = damp(this.a[k] || 0, v[0], v[1], dt); } // a story scene posing it
    const rel = this.rel(), gap = this.gap();
    if (this.state === 'idle' && !this.player && !M.phantom && Math.abs(rel) > 2.0 && gap < 260) this.behindT += dt; else this.behindT = Math.max(0, this.behindT - dt * 2);
    switch (this.state) {
      case 'emerge': (this.d3.emerge || emerge3)(this, dt); break;
      case 'idle': {
        if (this.cineHold) { this.set('cine'); break; } // a story scene has it
        if (this.player) { this.pkIdle(dt); break; }
        if (M.phantom) { this.wander(dt); break; }
        this.track(dt);
        this.aiT -= dt;
        const pref = this.d3.prefer || [40, 220], crab = this.d3.crab;
        let fwd = 0, side = 0;
        if (gap > pref[1]) fwd = 1; else if (gap < pref[0]) fwd = -0.6;
        if (Math.abs(rel) > 1.2) fwd *= 0.3; // turn first, then walk
        if (this.mem.strafe > 0) { this.mem.strafe -= dt; side = this.mem.strafeDir; if (crab) fwd *= 0.5; }
        else if (chance(dt * (crab ? 0.7 : 0.3)) && gap < pref[1] + 250) { this.mem.strafe = rand(0.7, 1.5); this.mem.strafeDir = pick([-1, 1]) * (crab ? 0.9 : 0.55); }
        if (M.state === 'down' && gap < 280) { fwd = -0.8; this.aiT = Math.max(this.aiT, 0.35); }
        const spd = this.d3.speed * (this.phase > 1 ? 1.2 : 1), f = a3f(this.yaw), r = [Math.sin(this.yaw), Math.cos(this.yaw)];
        approach2(this, (f[0] * fwd + r[0] * side) * spd, (f[1] * fwd + r[1] * side) * spd, 500 * dt);
        const sp = Math.hypot(this.vx, this.vz); this.walkD += sp * dt; this.a.walk += sp * dt * 0.03; this.stepFx();
        this.breathT = (this.breathT || rand(1, 3)) - dt; if (this.breathT <= 0) { this.breathT = rand(2.2, 3.8); const m = this.mouth(), fw = a3f(this.yaw); FX3.breath(m.x, m.y, m.z, fw[0], fw[1], 3); } // steaming breath
        if (this.behindT > 1.1) { this.behindT = 0; this.startMove(PIVOT3); break; }
        if (this.aiT <= 0 && M.state !== 'ko' && M.state !== 'down') this.think(gap, rel);
        break;
      }
      case 'move': {
        const mv = this.move; this.mt += dt;
        const done = mv.run(this, this.mt, dt);
        if (this.state !== 'move') break; // the move ended itself (stagger, death...)
        approach2(this, 0, 0, 700 * dt);
        if (done) { this.move = null; this.set('idle'); this.mem.m = {}; this.aiT = (mv.rest !== undefined ? mv.rest : rand(0.5, 1.1)) * this.diff.pace * (this.phase >= 3 ? 0.7 : 1); this.lastMoveEnd = F.time; }
        break;
      }
      case 'stagger': {
        approach2(this, 0, 0, 900 * dt); this.a.lean = damp(this.a.lean, -0.25, 6, dt); this.a.jaw = damp(this.a.jaw, 0.6, 6, dt);
        if (this.d3.staggerAnim) this.d3.staggerAnim(this, dt); else if (this.y > 0) this.y = Math.max(0, this.y - dt * 600);
        if (this.st >= this.stunT) { this.set('idle'); this.aiT = 0.25; this.poise = this.maxPoise; }
        break;
      }
      case 'phase': {
        this.vx = 0; this.vz = 0; this.a.jaw = damp(this.a.jaw, 1, 8, dt); this.a.lean = damp(this.a.lean, -0.2, 4, dt);
        if (this.y > 0) this.y = Math.max(0, this.y - dt * 500);
        if (this.st > 0.3 && !this.mem.roared) { this.mem.roared = 1; this.roar(1.3); FX3.shock(this.x, 120, this.z, this.rad + 260, this.def.blood); }
        if (this.st >= 2.0) { this.mem.roared = 0; this.set('idle'); this.aiT = 0.3; if (this.d3.onPhase) this.d3.onPhase(this, this.phase); }
        break;
      }
      case 'grab': {
        const M = this.grabbed; if (!M || M.state !== 'grabbed') { this.grabbed = null; this.set('idle'); this.aiT = 0.6; break; }
        this.grabT -= dt; this.mt += dt;
        if (this.d3.grabAnim) this.d3.grabAnim(this, dt);
        D(this, 'jaw', 0.5 + Math.sin(this.mt * 11) * 0.5, 22, dt); D(this, 'lean', 0.2, 6, dt); // leaning in, jaws snapping at the glass
        const [hx, hz] = this.local(this.d3.holdDist ? this.d3.holdDist(this, M) : this.rad + M.rad + 40); M.x = hx; M.z = hz; M.vx = M.vz = 0; M.yaw = yawTo(this.x - M.x, this.z - M.z);
        if (Math.floor(this.mt * 3) > (this.mem.gticks || 0)) { this.mem.gticks = Math.floor(this.mt * 3); M.hp -= this.mem.grabDmg * 0.18; M.flashT = 0.06; Sound.play('clang', 0.6); const c = M.center(); FX3.sparks(c.x, c.y + 40, c.z, 6, '#ffd27a'); Cam.shake(0.12); if (M.hp <= 1) { M.hp = 1; this.grabT = 0; } }
        if (this.grabT <= 0) {
          this.mem.gticks = 0; const escaped = this.mt < this.mem.grabLen - 0.05, f = a3f(this.yaw);
          this.grabbed = null; M.grabber = null;
          if (escaped) { if (M === F.me) Medals.add('escapes'); M.set('idle'); M.vx = f[0] * 500; M.vz = f[1] * 500; M.inv = 0.5; this.set('stagger'); this.stunT = 0.9; F.radio('escape', M); Sound.play('parry'); }
          else { M.set('idle'); M.receive({ dmg: this.mem.grabDmg, kb: 420, sx: this.x, sz: this.z, down: true }); Cam.shake(0.8); this.set('idle'); this.aiT = 0.8; F.banner('COCKPIT BREACH!', '#ff4a4a', 1.6, M.seat); Sound.play('glass'); }
        }
        break;
      }
      case 'held': this.a.jaw = damp(this.a.jaw, 0.9, 6, dt); this.a.lean = damp(this.a.lean, -0.3, 6, dt); break; // in the robot's grip
      case 'thrown': { // flying through the air after a grapple throw
        this.vy -= 1500 * dt; this.y += this.vy * dt; this.pitch += (this.mem.throwSpin || -2) * dt; this.a.jaw = damp(this.a.jaw, 1, 6, dt);
        if (this.y <= 0 && this.vy < 0) {
          this.y = 0; this.pitch = 0; const fin = this.mem.throwFin, c = this.aimPoint();
          FX3.splash(this.x, this.z, 140, 3.2); FX3.ring(this.x, this.z, 520, 'rgba(220,240,255,0.8)'); FX3.shock(this.x, 80, this.z, 440, this.def.blood); Sound.play('boom', 2); Sound.play('splash', 2.5); Cam.shake(1.0); World.flash = Math.max(World.flash, 0.4);
          this.vx *= 0.25; this.vz *= 0.25; this.set('stagger'); this.stunT = 1.4; F.impact(c, { kind: 'thrown' });
          this.takeHit({ dmg: fin ? this.hp + 60 : 38 * (this.mem.throwPow || 1), kb: 0, poise: 0, dx: 0, dz: 0, kind: 'throw' }, c);
          if (fin && this.state !== 'dead') { this.hp = 0; this.die(); }
          else if (this.state === 'stagger') F.banner('SLAMMED!', '#ffd23a');
          F.finisher = null;
        }
        break;
      }
      case 'cine': { // a story scene is moving this monster (no AI)
        const G = this.cineGo;
        if (G) { const dx = G.x - this.x, dz = G.z - this.z, d = Math.hypot(dx, dz); if (d > 30) { this.yaw = turnTo(this.yaw, yawTo(dx, dz), (this.cineTurn || 2.6) * dt); const s = Math.min(G.sp, d * 2.5); approach2(this, dx / d * s, dz / d * s, 1100 * dt); } else { approach2(this, 0, 0, 1100 * dt); this.cineGo = null; } }
        else approach2(this, 0, 0, 800 * dt);
        const T = this.cineFace; if (T && !G) this.yaw = turnTo(this.yaw, yawTo((T.x !== undefined ? T.x : T[0]) - this.x, (T.z !== undefined ? T.z : T[1]) - this.z), (this.cineTurn || 2.6) * dt);
        const sp = Math.hypot(this.vx, this.vz); if (sp > 20) { this.walkD += sp * dt; this.a.walk += sp * dt * 0.03; if (Math.abs(this.y) < 60) this.stepFx(); }
        break;
      }
      case 'dead': if (this.d3.death) this.d3.death(this, dt); else this.deathAnim(dt); break;
      case 'emote': this.pkEmote(dt); break; // a player monster roaring / stomping / spinning / resting
      case 'ultstun': approach2(this, 0, 0, 2000 * dt); this.a.lean = damp(this.a.lean, -0.2, 5, dt); if (this.y > 0) this.y = Math.max(0, this.y - dt * 500); break;
    }
    if (this.y < 0 && this.state !== 'move' && this.state !== 'thrown' && this.state !== 'emerge' && this.state !== 'dead' && this.state !== 'hidden' && this.state !== 'cine') { this.y = Math.min(0, this.y + dt * 600); if (this.a.dive) this.a.dive = Math.max(0, this.a.dive - dt * 3); } // resurface if a dive was interrupted
    this.x += this.vx * dt; this.z += this.vz * dt;
    F.boundK(this);
    for (const K2 of F.kaijus) if (K2 !== this && kaijuLive(K2) && Math.abs(K2.y - this.y) < 150 && this.state !== 'held' && this.state !== 'thrown' && K2.state !== 'held' && K2.state !== 'thrown') { const bx = this.x - K2.x, bz = this.z - K2.z, e = Math.hypot(bx, bz) || 1, mn = (this.rad + K2.rad) * 0.85; if (e < mn) { const push = (mn - e) * 0.5; this.x += bx / e * push; this.z += bz / e * push; } } // monsters shoulder past each other
    if (F.solidK) F.solidK(this, dt);
    if (this.state !== 'dead' && this.state !== 'hidden' && Math.abs(this.y) < 80 && Math.hypot(this.vx, this.vz) > 40 && chance(dt * 6)) FX3.splash(this.x + rand(-60, 60), this.z + rand(-60, 60), 3, 0.5);
  }
  think(gap, rel) {
    // two monsters on one robot take turns: only one of them attacks at a time, the other circles and waits
    const busy = F.kaijus.some(o => o !== this && o.state === 'move' && o.move && o.foe === this.foe && o.move.id !== 'shove' && o.move.id !== 'pivot') || F.kaijus.some(o => o !== this && o.lastMoveEnd > F.time - 0.5 && o.foe === this.foe);
    if (busy && gap < 900) { this.aiT = rand(0.4, 0.8); if (!(this.mem.strafe > 0)) { this.mem.strafe = rand(0.8, 1.4); this.mem.strafeDir = pick([-1, 1]) * 0.7; } return; }
    const opts = [];
    for (const mv of this.d3.moves) {
      if ((mv.phase || 1) > this.phase || (this.cool[mv.id] || 0) > 0) continue;
      if (mv.when && !mv.when(this, gap, rel)) continue;
      if (gap < mv.range[0] || gap > mv.range[1]) continue;
      if (Math.abs(rel) > (mv.front === undefined ? 0.75 : mv.front)) continue;
      opts.push(mv);
    }
    if (!opts.length) { this.aiT = 0.12; return; }
    let tot = 0; for (const o of opts) tot += o.w || 1; let r = rand(tot), mv = opts[0];
    for (const o of opts) { r -= o.w || 1; if (r <= 0) { mv = o; break; } }
    this.startMove(mv);
  }
  startMove(mv) { this.move = mv; this.mt = 0; this.struck = false; this.set('move'); this.cool[mv.id] = mv.cd || 2; this.mem.m = {}; }
  telegraph(level, unblockable, label) { this.tele = Math.max(this.tele, level); this.teleCol = unblockable ? '#ff3344' : '#ffd23a'; this.warn = unblockable ? (label || 'DODGE!') : (label || null); }
  decal(areaFn, unblock, dur) { F.decals.push({ fn: areaFn, K: this, m: this.mem.m, col: unblock ? '#ff3344' : '#ffd23a', t: 0, dur: Math.max(0.1, dur) }); }
  strikeArea(area, a) { // melee / area hit attempt vs every robot standing in the area (each one is hit once per swing)
    let res = null;
    for (const M of F.foesOf(this)) {
      if (this.hitSet.has(M) || !inArea(area, M.x, M.z, M.rad * 0.7)) continue;
      this.hitSet.add(M); this._struck = true;
      let sx = area.x, sz = area.z; if (area.s === 'rect') { const f = a3f(area.yaw), L = clamp((M.x - area.x) * f[0] + (M.z - area.z) * f[1], 0, area.len); sx = area.x + f[0] * L; sz = area.z + f[1] * L; } // beams push you sideways
      if (area.s === 'sector') { sx = this.x; sz = this.z; }
      const atk = Object.assign({ sx, sz, kb: 200, blockable: true, from: this }, a); atk.dmg = (a.dmg || 10) * this.diff.dmg;
      if (a.grab && (this.state === 'grab' || this.grabbed)) atk.grab = false; // one robot in its grip at a time
      const r = M.receive(atk); F.onMechHit(r, atk, M);
      if (r === 'parry') this.stagger(1.4, true);
      if (r === 'grab') { this.set('grab'); this.grabbed = M; this.grabT = this.mem.grabLen = a.grabLen || 2.2; this.mem.grabDmg = atk.dmg; this.mt = 0; this.mem.gticks = 0; this.mem.grab0 = Math.hypot(M.x - this.x, M.z - this.z); }
      if (res === null || (STRIKE_RANK[r] || 0) > (STRIKE_RANK[res] || 0)) res = r; // report the most important outcome (a parry beats a hit)
      if (r !== 'miss' && this.player) this.addRage(atk.dmg * 0.9);
    }
    if (F.areaWorld && !this.hitSet.has('world') && F.areaWorld(area, a, this)) this.hitSet.add('world'); // smash buildings in the city
    return res;
  }
  stagger(t, parried) {
    if (this.state === 'dead' || this.state === 'phase') return;
    this.move = null; this.set('stagger'); this.stunT = t; this.tele = 0; this.warn = null; this.flash = 0.12; this.mem.m = {}; this.mem.shell = false;
    if (F.beam3 && F.beam3.K === this) F.beam3 = null;
    if (this.grabbed) { const M = this.grabbed; this.grabbed = null; if (M.state === 'grabbed') { M.grabber = null; M.set('idle'); } }
    if (this.d3.onStagger) this.d3.onStagger(this);
    F.banner(parried ? 'PARRY!' : 'STAGGER!', parried ? '#7ff' : '#ffd23a');
  }
  takeHit(atk, pt) {
    if (this.state === 'dead' || this.state === 'emerge' || this.state === 'phase' || this.state === 'hidden' || (this.inv > 0 && atk.kind !== 'ult')) return false;
    if (this.d3.immune && this.d3.immune(this, atk)) { FX3.sparks(pt.x, pt.y, pt.z, 8, '#9ef', 7); Sound.play('clang', 0.7); F.popup('IMMUNE', pt.x, pt.y + 40, pt.z, '#9ef'); return 'immune'; }
    let dmg = atk.dmg; if (this.d3.armorMult) dmg *= this.d3.armorMult(this, atk, pt);
    if (this.guard) dmg *= 0.45; // a player monster bracing (SHIFT)
    const M = atk.by || F.mech, rr = M ? wrapA(yawTo(M.x - this.x, M.z - this.z) - this.yaw) : 0, flank = atk.kind !== 'ult' && atk.kind !== 'crash' && atk.kind !== 'throw' && Math.abs(rr) > 1.9;
    if (atk.by) { this.lastBy = atk.by; if (!this.player && (!mechLive(this.tgt) || chance(0.25))) this.tgt = atk.by; }
    if (flank) { dmg *= 1.25; atk = Object.assign({}, atk, { poise: (atk.poise || 0) * 1.5 }); }
    if (this.state === 'stagger') dmg *= 1.2;
    this.hp -= dmg; this.flash = 0.07; if (M && M.stats) { M.stats.dealt += dmg; M.stats.hits++; } if (this.player) this.addRage(dmg * 0.35);
    if (this.d3.onDamaged) this.d3.onDamaged(this, dmg, atk);
    F.popup(Math.round(dmg) + (flank ? ' FLANK!' : ''), pt.x, pt.y + 30, pt.z, flank ? '#7ff' : dmg >= 25 ? '#ffd23a' : '#ffffff', dmg >= 25 ? 34 : 24);
    if (flank && !F.saidFlank && M === F.mech) { F.saidFlank = true; F.radio('flank'); }
    if (this.hp <= 0) { this.hp = 0; this.die(); return true; }
    const th = this.def.phases || [0.55, 0.25];
    const want = 1 + th.filter(v => this.hp / this.maxHp <= v).length;
    if (want > this.phase && this.state !== 'ultstun' && !this.player) { this.phase = want; this.move = null; this.mem.m = {}; this.mem.shell = false; this.set('phase'); this.tele = 0; this.warn = null; if (F.beam3 && F.beam3.K === this) F.beam3 = null; F.onPhase(this.phase, this); return true; }
    if (this.state === 'ultstun') return true;
    this.poise -= atk.poise || 0;
    const kx = atk.dx || 0, kz = atk.dz || 0;
    if (atk.breaker || this.poise <= 0) { this.stagger(atk.breaker ? 1.3 : 1.0); const kb = (atk.kb || 100) * 1.3; this.vx = kx * kb; this.vz = kz * kb; return true; }
    this.mem.hw = (this.mem.hw || 0) + 1; this.mem.hwT = 1.6;
    if (this.state === 'idle') {
      this.flinchT = 0.2; this.vx = kx * (atk.kb || 60) * 0.5; this.vz = kz * (atk.kb || 60) * 0.5;
      if (this.mem.hw >= 5 && this.gap() < 220 && !this.player) { this.mem.hw = 0; this.startMove(SHOVE3); }
    } else { this.vx += kx * (atk.kb || 60) * 0.15; this.vz += kz * (atk.kb || 60) * 0.15; }
    return true;
  }
  die() { if (!this.spared && F.spareK && F.spareK(this)) return; if (this.grabbed) { const M = this.grabbed; this.grabbed = null; if (M.state === 'grabbed') { M.grabber = null; M.set('idle'); } } this.move = null; this.set('dead'); this.tele = 0; this.warn = null; this.vx = 0; this.vz = 0; this.mem.m = {}; if (F.beam3 && F.beam3.K === this) F.beam3 = null; if (F.abyss && F.abyss.K === this) F.abyss = null; F.onKaijuDead(this); }
  deathAnim(dt) {
    this.a.jaw = damp(this.a.jaw, 1, 3, dt); this.a.lean = damp(this.a.lean, -0.5, 1.5, dt);
    if (this.y > 0 && this.st < 1.2) this.y = Math.max(0, this.y - dt * 700);
    if (this.st > 1.2) this.y = Math.max(-this.def.height * 0.95, this.y - dt * (this.st - 1.2) * 160);
    if (this.st > 0.3 && !this.mem.droar) { this.mem.droar = 1; this.roar(1.4, 0.75); }
    if (chance(dt * 12)) { const c = this.aimPoint(); FX3.blood(c.x + rand(-80, 80), c.y, c.z + rand(-80, 80), 3, this.def.blood); }
    if (this.st > 1.3 && !this.mem.dsplash) { this.mem.dsplash = 1; FX3.splash(this.x, this.z, 90, 2.5); Sound.play('splash', 2.5); Cam.shake(0.7); }
  }
  roar(size = 1, pitch) { // the air itself shudders
    Sound.play('roar', size, pitch || this.def.pitch || 1); Cam.shake(0.35 * size); this.a.jaw = 1; F.roarT = 1.2;
    const m = this.mouth(), me = F.me; FX3.shock(m.x, m.y, m.z, 300 + 140 * size, 'rgba(255,255,255,0.55)'); FX3.breath(m.x, m.y, m.z, a3f(this.yaw)[0], a3f(this.yaw)[1], 8);
    if (me && me !== this && Math.hypot(me.x - this.x, me.z - this.z) < 1600 && typeof COCKPIT !== 'undefined') { COCKPIT.shake = Math.min(1, COCKPIT.shake + 0.5 * size); if (R3) R3.punch(0.4 * size, 3); }
  }
  mouth() { const hs = this.hurtSpheres(), h = hs[hs.length - 1] || this.aimPoint(), f = a3f(this.yaw); return { x: h.x + f[0] * h.r * 0.8, y: h.y, z: h.z + f[1] * h.r * 0.8 }; }
  stepFx() { // heavy footfalls: a thud, a splash, and the ground shakes under nearby robots
    if (this.walkD - (this.lastStepD || 0) < 230 + this.rad * 0.4) return; this.lastStepD = this.walkD;
    const [fx, fz] = this.local(rand(-20, 40) * this.scale, (this.mem.sf = -(this.mem.sf || 1)) * this.rad * 0.5); FX3.splash(fx, fz, 8, 0.8 + this.def.height / 900); FX3.ring(fx, fz, this.rad * 1.1, 'rgba(220,240,255,0.4)');
    const me = F.me, k = this.def.height / 420; Sound.play('thud', 0.6 * k); if (me && me !== this) { const d = Math.hypot(me.x - this.x, me.z - this.z); if (d < 1800) Cam.shake(0.1 * (1 - d / 1800) * k); }
  }
  drawWarn() {
    if (!this.warn || this.tele < 0.1 || !R3 || !R3.project3) return;
    const q = R3.project3(this.x, this.y + this.def.height * this.scale + 70, this.z); if (q.behind) return;
    const y = clamp(q.y, 70, H - 160), x = clamp(q.x, 120, W - 120), a = 0.6 + 0.4 * Math.sin(Game.t * 30);
    Cam.screen(); txtGlow(this.warn, x, y, 30, this.teleCol, this.teleCol, 'center', FONT_D, a, 3);
  }
}
