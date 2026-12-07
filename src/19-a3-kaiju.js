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
  pose(K, ph, u, dt) { D(K, 'jaw', ph === 'rec' ? 0.2 : 0.8, 10, dt); D(K, 'lean', ph === 'act' ? 0.2 : -0.1, 12, dt); if (ph === 'act') { const M = F.mech; K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), 16 * dt); } },
  onAct(K) { FX3.splash(K.x, K.z, 40, 1.8); Sound.play('whoosh', 1); Sound.play('splash', 1.2); Cam.shake(0.3); } });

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
  }
  get halfW() { return this.rad; } set halfW(v) { this.rad = v; }
  T(v) { return v * this.diff.tele; }
  set(s) { this.state = s; this.st = 0; }
  local(f, s = 0) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x + f * c + s * n, this.z - f * n + s * c]; }
  fwdV(sp) { const f = a3f(this.yaw); this.vx = f[0] * sp; this.vz = f[1] * sp; }
  dist() { const M = F.mech; return Math.hypot(M.x - this.x, M.z - this.z); }
  gap() { return this.dist() - this.rad - F.mech.rad; }
  rel() { const M = F.mech; return wrapA(yawTo(M.x - this.x, M.z - this.z) - this.yaw); }
  track(dt, k = 1) { const M = F.mech; this.yaw = turnTo(this.yaw, yawTo(M.x - this.x, M.z - this.z), this.d3.turn * k * dt * (this.phase > 1 ? 1.15 : 1)); }
  hurtSpheres() { return this.d3.hurt(this).map(([f, u, s, r]) => { const [x, z] = this.local(f * this.scale, s * this.scale); return { x, y: this.y + u * this.scale, z, r: r * this.scale }; }); }
  aimPoint() { const h = this.hurtSpheres(); if (!h.length) return { x: this.x, y: Math.max(80, this.y + 120), z: this.z }; return h[0]; }
  center() { return this.aimPoint(); }
  update(dt) {
    const M = F.mech; this.st += dt; this.flash -= dt; this.flinchT -= dt;
    this.a.ph += dt; this.a.breathe = Math.sin(this.a.ph * 2);
    this.tele = Math.max(0, this.tele - dt * 3); if (this.tele <= 0) this.warn = null;
    for (const k in this.cool) this.cool[k] -= dt;
    if (this.mem.hwT > 0) { this.mem.hwT -= dt; if (this.mem.hwT <= 0) this.mem.hw = 0; }
    if (this.state !== 'stagger' && this.poise < this.maxPoise && this.poise < 5000) this.poise = Math.min(this.maxPoise, this.poise + dt * this.maxPoise * 0.1);
    if (this.d3.passive) this.d3.passive(this, dt);
    const rel = this.rel(), gap = this.gap();
    if (this.state === 'idle' && Math.abs(rel) > 2.0 && gap < 260) this.behindT += dt; else this.behindT = Math.max(0, this.behindT - dt * 2);
    switch (this.state) {
      case 'emerge': (this.d3.emerge || emerge3)(this, dt); break;
      case 'idle': {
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
        const sp = Math.hypot(this.vx, this.vz); this.walkD += sp * dt; this.a.walk += sp * dt * 0.03;
        if (this.behindT > 1.1) { this.behindT = 0; this.startMove(PIVOT3); break; }
        if (this.aiT <= 0 && M.state !== 'ko' && M.state !== 'down') this.think(gap, rel);
        break;
      }
      case 'move': {
        const mv = this.move; this.mt += dt;
        const done = mv.run(this, this.mt, dt);
        if (this.state !== 'move') break; // the move ended itself (stagger, death...)
        approach2(this, 0, 0, 700 * dt);
        if (done) { this.move = null; this.set('idle'); this.mem.m = {}; this.aiT = (mv.rest !== undefined ? mv.rest : rand(0.5, 1.1)) * this.diff.pace * (this.phase >= 3 ? 0.7 : 1); }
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
        this.grabT -= dt; this.mt += dt;
        if (this.d3.grabAnim) this.d3.grabAnim(this, dt);
        const [hx, hz] = this.local(this.rad + M.rad + 40); M.x = hx; M.z = hz; M.vx = M.vz = 0; M.yaw = yawTo(this.x - M.x, this.z - M.z);
        if (Math.floor(this.mt * 3) > (this.mem.gticks || 0)) { this.mem.gticks = Math.floor(this.mt * 3); M.hp -= this.mem.grabDmg * 0.18; M.flashT = 0.06; Sound.play('clang', 0.6); const c = M.center(); FX3.sparks(c.x, c.y + 40, c.z, 6, '#ffd27a'); Cam.shake(0.12); if (M.hp <= 1) { M.hp = 1; this.grabT = 0; } }
        if (this.grabT <= 0) {
          this.mem.gticks = 0; const escaped = this.mt < this.mem.grabLen - 0.05, f = a3f(this.yaw);
          if (escaped) { M.set('idle'); M.vx = f[0] * 500; M.vz = f[1] * 500; M.inv = 0.5; this.set('stagger'); this.stunT = 0.9; F.radio('escape'); Sound.play('parry'); }
          else { M.set('idle'); M.receive({ dmg: this.mem.grabDmg, kb: 420, sx: this.x, sz: this.z, down: true }); Cam.shake(0.8); this.set('idle'); this.aiT = 0.8; }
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
      case 'dead': if (this.d3.death) this.d3.death(this, dt); else this.deathAnim(dt); break;
      case 'ultstun': approach2(this, 0, 0, 2000 * dt); this.a.lean = damp(this.a.lean, -0.2, 5, dt); if (this.y > 0) this.y = Math.max(0, this.y - dt * 500); break;
    }
    if (this.y < 0 && this.state !== 'move' && this.state !== 'thrown' && this.state !== 'emerge' && this.state !== 'dead' && this.state !== 'hidden') { this.y = Math.min(0, this.y + dt * 600); if (this.a.dive) this.a.dive = Math.max(0, this.a.dive - dt * 3); } // resurface if a dive was interrupted
    this.x += this.vx * dt; this.z += this.vz * dt;
    const ex = this.x - A3.cx, ez = this.z - A3.cz, ed = Math.hypot(ex, ez), lim = A3.R + 260;
    if (ed > lim && this.y < 150) { this.x = A3.cx + ex / ed * lim; this.z = A3.cz + ez / ed * lim; }
    if (this.state !== 'dead' && this.state !== 'hidden' && Math.abs(this.y) < 80 && Math.hypot(this.vx, this.vz) > 40 && chance(dt * 6)) FX3.splash(this.x + rand(-60, 60), this.z + rand(-60, 60), 3, 0.5);
  }
  think(gap, rel) {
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
  strikeArea(area, a) { // melee / area hit attempt vs the robot
    if (this.struck) return null;
    const M = F.mech; if (!inArea(area, M.x, M.z, M.rad * 0.7)) return null;
    this.struck = true;
    let sx = area.x, sz = area.z; if (area.s === 'rect') { const f = a3f(area.yaw), L = clamp((M.x - area.x) * f[0] + (M.z - area.z) * f[1], 0, area.len); sx = area.x + f[0] * L; sz = area.z + f[1] * L; } // beams push you sideways
    if (area.s === 'sector') { sx = this.x; sz = this.z; }
    const atk = Object.assign({ sx, sz, kb: 200, blockable: true }, a); atk.dmg = (a.dmg || 10) * this.diff.dmg;
    const r = M.receive(atk); F.onMechHit(r, atk);
    if (r === 'parry') this.stagger(1.4, true);
    if (r === 'grab') { this.set('grab'); this.grabT = this.mem.grabLen = a.grabLen || 2.2; this.mem.grabDmg = atk.dmg; this.mt = 0; this.mem.gticks = 0; }
    return r;
  }
  stagger(t, parried) {
    if (this.state === 'dead' || this.state === 'phase') return;
    this.move = null; this.set('stagger'); this.stunT = t; this.tele = 0; this.warn = null; this.flash = 0.12; this.mem.m = {}; this.mem.shell = false;
    if (F.beam3) F.beam3 = null;
    if (this.d3.onStagger) this.d3.onStagger(this);
    F.banner(parried ? 'PARRY!' : 'STAGGER!', parried ? '#7ff' : '#ffd23a');
  }
  takeHit(atk, pt) {
    if (this.state === 'dead' || this.state === 'emerge' || this.state === 'phase' || this.state === 'hidden') return false;
    if (this.d3.immune && this.d3.immune(this, atk)) { FX3.sparks(pt.x, pt.y, pt.z, 8, '#9ef', 7); Sound.play('clang', 0.7); F.popup('IMMUNE', pt.x, pt.y + 40, pt.z, '#9ef'); return 'immune'; }
    let dmg = atk.dmg; if (this.d3.armorMult) dmg *= this.d3.armorMult(this, atk, pt);
    const M = F.mech, flank = atk.kind !== 'ult' && atk.kind !== 'crash' && Math.abs(this.rel()) > 1.9;
    if (flank) { dmg *= 1.25; atk = Object.assign({}, atk, { poise: (atk.poise || 0) * 1.5 }); }
    if (this.state === 'stagger') dmg *= 1.2;
    this.hp -= dmg; this.flash = 0.07; M.stats.dealt += dmg; M.stats.hits++;
    if (this.d3.onDamaged) this.d3.onDamaged(this, dmg, atk);
    F.popup(Math.round(dmg) + (flank ? ' FLANK!' : ''), pt.x, pt.y + 30, pt.z, flank ? '#7ff' : dmg >= 25 ? '#ffd23a' : '#ffffff', dmg >= 25 ? 34 : 24);
    if (flank && !F.saidFlank) { F.saidFlank = true; F.radio('flank'); }
    if (this.hp <= 0) { this.hp = 0; this.die(); return true; }
    const th = this.def.phases || [0.55, 0.25];
    const want = 1 + th.filter(v => this.hp / this.maxHp <= v).length;
    if (want > this.phase && this.state !== 'ultstun') { this.phase = want; this.move = null; this.mem.m = {}; this.mem.shell = false; this.set('phase'); this.tele = 0; this.warn = null; F.beam3 = null; F.onPhase(this.phase); return true; }
    if (this.state === 'ultstun') return true;
    this.poise -= atk.poise || 0;
    const kx = atk.dx || 0, kz = atk.dz || 0;
    if (atk.breaker || this.poise <= 0) { this.stagger(atk.breaker ? 1.3 : 1.0); const kb = (atk.kb || 100) * 1.3; this.vx = kx * kb; this.vz = kz * kb; return true; }
    this.mem.hw = (this.mem.hw || 0) + 1; this.mem.hwT = 1.6;
    if (this.state === 'idle') {
      this.flinchT = 0.2; this.vx = kx * (atk.kb || 60) * 0.5; this.vz = kz * (atk.kb || 60) * 0.5;
      if (this.mem.hw >= 5 && this.gap() < 220) { this.mem.hw = 0; this.startMove(SHOVE3); }
    } else { this.vx += kx * (atk.kb || 60) * 0.15; this.vz += kz * (atk.kb || 60) * 0.15; }
    return true;
  }
  die() { this.move = null; this.set('dead'); this.tele = 0; this.warn = null; this.vx = 0; this.vz = 0; this.mem.m = {}; F.beam3 = null; F.onKaijuDead(); }
  deathAnim(dt) {
    this.a.jaw = damp(this.a.jaw, 1, 3, dt); this.a.lean = damp(this.a.lean, -0.5, 1.5, dt);
    if (this.y > 0 && this.st < 1.2) this.y = Math.max(0, this.y - dt * 700);
    if (this.st > 1.2) this.y = Math.max(-this.def.height * 0.95, this.y - dt * (this.st - 1.2) * 160);
    if (this.st > 0.3 && !this.mem.droar) { this.mem.droar = 1; this.roar(1.4, 0.75); }
    if (chance(dt * 12)) { const c = this.aimPoint(); FX3.blood(c.x + rand(-80, 80), c.y, c.z + rand(-80, 80), 3, this.def.blood); }
    if (this.st > 1.3 && !this.mem.dsplash) { this.mem.dsplash = 1; FX3.splash(this.x, this.z, 90, 2.5); Sound.play('splash', 2.5); Cam.shake(0.7); }
  }
  roar(size = 1, pitch) { Sound.play('roar', size, pitch || this.def.pitch || 1); Cam.shake(0.35 * size); this.a.jaw = 1; F.roarT = 1.2; }
  drawWarn() {
    if (!this.warn || this.tele < 0.1 || !R3 || !R3.project3) return;
    const q = R3.project3(this.x, this.y + this.def.height * this.scale + 70, this.z); if (q.behind) return;
    const y = clamp(q.y, 70, H - 160), x = clamp(q.x, 120, W - 120), a = 0.6 + 0.4 * Math.sin(Game.t * 30);
    Cam.screen(); txtGlow(this.warn, x, y, 30, this.teleCol, this.teleCol, 'center', FONT_D, a, 3);
  }
}
