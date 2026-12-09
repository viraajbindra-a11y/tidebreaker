// ===================== 05 MECH: controls, moves, damage =====================
const P = (o) => Object.assign({}, POSE0, o);
const MOVES = {
  jab: { dur: 0.3, act: [0.07, 0.15], cancel: 0.15, dmg: 8, kb: 50, poise: 8, reach: [10, 205], y: [-310, -160], step: 26,
    keys: [[0, P({ aF: 0.2, eF: 2.1 })], [0.07, P({ aF: 1.52, eF: 0.08, lean: 0.22, aN: 0.3, eN: 1.95, hN: 0.3 })], [0.15, P({ aF: 1.52, eF: 0.08, lean: 0.22, aN: 0.3, eN: 1.95, hN: 0.3 })], [0.3, POSE0]] },
  cross: { dur: 0.36, act: [0.09, 0.17], cancel: 0.19, dmg: 11, kb: 70, poise: 12, reach: [10, 220], y: [-310, -150], step: 40,
    keys: [[0, P({ aN: 0.05, eN: 2.25, lean: -0.05 })], [0.09, P({ aN: 1.55, eN: 0.04, lean: 0.3, aF: 0.4, eF: 2.0, hN: 0.42, kN: 0.08, hF: -0.35 })], [0.18, P({ aN: 1.55, eN: 0.04, lean: 0.3, aF: 0.4, eF: 2.0, hN: 0.42, kN: 0.08, hF: -0.35 })], [0.36, POSE0]] },
  upper: { dur: 0.56, act: [0.14, 0.25], cancel: 0.44, dmg: 17, kb: 150, poise: 24, reach: [0, 195], y: [-380, -120], step: 36,
    keys: [[0, P({ aN: 0.2, eN: 2.3, crouch: 34, lean: 0.2 })], [0.14, P({ aN: 2.75, eN: 0.35, crouch: -8, lean: -0.16, head: -0.2, hN: 0.3 })], [0.27, P({ aN: 2.85, eN: 0.3, crouch: -6, lean: -0.18, head: -0.2 })], [0.56, POSE0]] },
};
const PARRY_WIN = 0.2;
const WCOST = { aegis: 38, anvil: 45, kestrel: 30, solaris: 40, orca: 34, halberd: 30, tempest: 44 };
const FLAT_KIND = { orca: 'aegis', halberd: 'kestrel', tempest: 'solaris' }, FLAT_ULT = { orca: 'anvil', halberd: 'aegis', tempest: 'solaris' }; // the flat (no-WebGL) game reuses the closest move
Object.assign(MOVES, { // swings while holding a ship or container
  swing1: { dur: 0.5, act: [0.1, 0.22], cancel: 0.27, dmg: 9, kb: 120, poise: 14, y: [-400, -60], step: 30,
    keys: [[0, P({ aN: -0.7, eN: 0.35, lean: -0.12, crouch: 16 })], [0.12, P({ aN: 1.95, eN: 0.12, lean: 0.32, crouch: 22, hN: 0.42, kN: 0.1, hF: -0.42 })], [0.24, P({ aN: 2.05, eN: 0.12, lean: 0.3, crouch: 22, hN: 0.42, hF: -0.42 })], [0.5, P({ aN: 0.5, eN: 1.3 })]] },
  swing2: { dur: 0.55, act: [0.11, 0.24], cancel: 0.3, dmg: 12, kb: 150, poise: 18, y: [-480, -80], step: 36,
    keys: [[0, P({ aN: 2.95, eN: 0.2, lean: -0.16 })], [0.14, P({ aN: 0.95, eN: 0.08, lean: 0.38, crouch: 26, hN: 0.45, hF: -0.45 })], [0.27, P({ aN: 0.9, eN: 0.08, lean: 0.36, crouch: 26, hN: 0.45, hF: -0.45 })], [0.55, P({ aN: 0.5, eN: 1.3 })]] },
  swing3: { dur: 0.85, act: [0.3, 0.42], cancel: 0.62, dmg: 20, kb: 330, poise: 50, y: [-480, 0], step: 50,
    keys: [[0, P({ aN: 3.05, eN: 0.12, aF: 2.6, eF: 0.4, lean: -0.22, crouch: -8 })], [0.26, P({ aN: 3.1, eN: 0.1, aF: 2.7, eF: 0.3, lean: -0.26, crouch: -10, jets: 0.6 })], [0.38, P({ aN: 0.8, eN: 0.05, aF: 1.2, eF: 0.4, lean: 0.52, crouch: 64, hN: 0.6, hF: -0.6 })], [0.55, P({ aN: 0.8, eN: 0.05, lean: 0.48, crouch: 60 })], [0.85, P({ aN: 0.5, eN: 1.3 })]] },
});

class Mech {
  constructor(id, mods = {}) {
    const d = this.d = MECHS[id]; this.id = id; this.wk = d.wkind || id; this.uk = d.ukind || id;
    this.wk = FLAT_KIND[this.wk] || this.wk; this.uk = FLAT_ULT[this.uk] || this.uk;
    this.mods = Object.assign({ dmg: 1, hull: 1, regen: 1, sync: 1, dashCd: 1, cost: 1, heal: 0, shock: 0, armor: 1, rocket: 1 }, mods);
    this.maxHp = Math.round(d.hull * this.mods.hull); this.hp = this.maxHp;
    this.x = 470; this.face = 1; this.vx = 0; this.yOff = 0; this.bob = 0;
    this.energy = 50; this.sync = 0;
    this.state = 'idle'; this.st = 0; this.pose = P({}); this.tpose = P({});
    this.combo = null; this.buf = null; this.bufT = 0; this.hasHit = false; this.charge = 0;
    this.inv = 0; this.stun = 0; this.dashCd = 0; this.blockT = 9; this.walkPh = 0; this.flashT = 0; this.lastStep = 0;
    this.fired = 0; this.ultHits = 0; this.dashDir = 1; this.tspd = id === 'kestrel' ? 0.82 : id === 'anvil' ? 1.1 : 1;
    this.halfW = 62 * d.scale; this.stats = { dealt: 0, taken: 0, parries: 0, hits: 0, maxCombo: 0 }; this.chain = 0; this.chainT = 0;
    this.cols = mechCols(id); this.held = null; this.pickT = null; this.scars = []; this.ghosts = []; this.gT = 0;
  }
  get free() { return this.state === 'idle' || this.state === 'walk'; }
  set(s) { this.state = s; this.st = 0; this.hasHit = false; this.fired = 0; }
  hurtbox() { const s = this.d.scale; return { x: this.x - 58 * s, y: GROUND - 330 * s + this.yOff, w: 116 * s, h: 330 * s }; }
  center() { return { x: this.x, y: GROUND - 220 * this.d.scale + this.yOff }; }
  update(dt) {
    const K = F.kaiju, s = this.d.scale;
    this.st += dt; this.flashT -= dt; this.inv -= dt; this.dashCd -= dt; this.blockT += dt; this.bufT -= dt; this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    if (this.bufT <= 0) this.buf = null;
    if (this.state !== 'ko') this.energy = Math.min(100, this.energy + dt * 7 * this.mods.regen);
    if (this.mods.heal && this.state !== 'ko' && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + dt * this.mods.heal);
    const ctl = F.controlsLocked ? {} : {
      left: held('left'), right: held('right'), block: held('block'), blockP: hit('block'), punch: hit('punch'),
      rocketH: held('rocket'), rocketP: hit('rocket'), rocketR: up('rocket'), weapon: hit('weapon'), dash: hit('dash'), ult: hit('ult'), grab: hit('grab'),
    };
    if (ctl.blockP) this.blockT = 0;
    if (ctl.punch) { this.buf = 'punch'; this.bufT = 0.22; }
    const toK = K ? sign(K.x - this.x) : 1;
    const mv = (ctl.right ? 1 : 0) - (ctl.left ? 1 : 0);
    let target = this.tpose;
    const ts = this.tspd;
    switch (this.state) {
      case 'idle': case 'walk': {
        this.face = toK;
        if (ctl.ult && this.sync >= 100) { F.startUlt(); break; }
        if (ctl.dash && this.dashCd <= 0) { this.dashDir = mv || -this.face; this.set('dash'); Sound.play('dashSfx'); this.inv = 0.24; this.dashCd = (this.d.fast ? 0.45 : 0.75) * this.mods.dashCd; FX.splash(this.x, 14, 0.7); break; }
        if (ctl.block) { this.set('block'); break; }
        if (ctl.grab && !this.held && this.tryPickup()) break;
        if (this.buf === 'punch') { this.buf = null; this.startCombo(this.held ? 'swing1' : 'jab'); break; }
        if (this.held && (ctl.rocketP || ctl.weapon)) { this.set('throw'); Sound.play('servo'); break; }
        if (ctl.rocketP) { this.set('charge'); this.charge = 0; Sound.play('charge', 1); break; }
        if (ctl.weapon) { this.tryWeapon(); if (this.state === 'weapon') break; }
        if (mv) {
          const back = mv !== this.face, spd = 165 * this.d.speed * (back ? 0.78 : 1);
          this.vx = approach(this.vx, mv * spd, 1400 * dt); this.state = 'walk';
          this.walkPh += dt * 6.2 * this.d.speed * (back ? -1 : 1);
          const ph = Math.floor(this.walkPh / Math.PI); if (ph !== this.lastStep) { this.lastStep = ph; this.footstep(); }
        } else { this.vx = approach(this.vx, 0, 1600 * dt); this.state = 'idle'; }
        const w = this.state === 'walk' ? Math.sin(this.walkPh) : 0, breathe = Math.sin(Game.t * 2.2);
        target = P({ hN: 0.16 + w * 0.42, kN: 0.3 + Math.max(0, -w) * 0.5, hF: -0.2 - w * 0.42, kF: 0.24 + Math.max(0, w) * 0.5, crouch: 6 + breathe * 2 + Math.abs(w) * 6, aN: 0.35 + breathe * 0.03, aF: 0.6 - breathe * 0.03, lean: 0.05 + (this.state === 'walk' ? 0.05 * this.face * mv : 0) });
        if (this.held) { target.aN = 0.5; target.eN = 1.3; }
        break;
      }
      case 'block': {
        this.face = toK; this.vx = approach(this.vx, 0, 2400 * dt);
        target = P({ aN: 1.0, eN: 2.45, aF: 1.15, eF: 2.3, lean: 0.14, crouch: 20, head: 0.18, hN: 0.35, kN: 0.5, hF: -0.35, kF: 0.4 });
        if (!ctl.block && this.st > 0.12) this.set('idle');
        if (ctl.dash && this.dashCd <= 0) { this.dashDir = mv || -this.face; this.set('dash'); Sound.play('dashSfx'); this.inv = 0.24; this.dashCd = 0.75 * this.mods.dashCd; }
        break;
      }
      case 'jab': case 'cross': case 'upper': case 'swing1': case 'swing2': case 'swing3': {
        const M = MOVES[this.state], t = this.st / ts, sw = this.state[0] === 's';
        if (sw && !this.held) { this.set('idle'); break; }
        target = poseKeys(M.keys, t);
        if (t < M.act[0]) this.vx = this.face * M.step * 6; else this.vx = approach(this.vx, 0, 2000 * dt);
        if (t >= M.act[0] && t <= M.act[1] && !this.hasHit) this.meleeCheck(sw ? [-30, 150 + this.held.len] : M.reach, M.y, M.dmg * (sw ? this.held.mul : 1), M.kb, M.poise, sw ? 'swing' : this.state === 'upper' ? 'upper' : 'punch');
        if (this.state === 'swing3' && t >= M.act[0] && !this.fired && this.held) { this.fired = 1; FX.splash(this.x + this.face * (120 + this.held.len), 50, 1.8); Sound.play('splash', 1.6); Cam.shake(0.45); }
        if (t >= M.cancel && this.buf === 'punch') { const nx = { jab: 'cross', cross: 'upper', swing1: 'swing2', swing2: 'swing3' }[this.state]; if (nx) { this.buf = null; this.startCombo(nx); break; } }
        if (t >= M.cancel && (ctl.rocketP || (this.held && ctl.weapon))) { if (this.held) { this.set('throw'); break; } this.set('charge'); this.charge = 0; Sound.play('charge', 1); break; }
        if (t >= M.cancel && ctl.dash && this.dashCd <= 0) { this.dashDir = mv || -this.face; this.set('dash'); this.inv = 0.24; this.dashCd = 0.75 * this.mods.dashCd; Sound.play('dashSfx'); break; }
        if (t >= M.dur) this.set('idle');
        break;
      }
      case 'charge': {
        this.face = toK; this.charge = Math.min(1, this.charge + dt / 0.9);
        this.vx = approach(this.vx, mv * 50, 900 * dt);
        target = P({ aN: -0.55, eN: 2.35, lean: -0.14, crouch: 26, aF: 0.95, eF: 1.9, thrust: this.charge * 0.7, glow: this.charge, hN: 0.4, kN: 0.6, hF: -0.45, kF: 0.3 });
        if (this.charge >= 1 && Math.floor(Game.t * 10) % 2 === 0) FX.sparks(this.fist ? this.x : this.x, GROUND - 250 * s, 1, -Math.PI / 2, this.cols.glow, 3);
        if (!ctl.rocketH || ctl.rocketR) { this.set('rocket'); Sound.play('whoosh', 0.7); Sound.play('dashSfx'); this.vx = this.face * (500 + 600 * this.charge); }
        if (ctl.block) { this.set('block'); }
        break;
      }
      case 'rocket': {
        const t = this.st / ts;
        target = poseKeys([[0, P({ aN: -0.4, eN: 2.2, lean: -0.1, thrust: 1, glow: 1 })], [0.06, P({ aN: 1.57, eN: 0, lean: 0.42, thrust: 1, glow: 1, hN: 0.55, kN: 0.1, hF: -0.5, kF: 0.2, crouch: 18 })], [0.28, P({ aN: 1.57, eN: 0, lean: 0.42, thrust: 0.6, glow: 0.6, hN: 0.55, kN: 0.1, hF: -0.5, crouch: 18 })], [0.55, POSE0]], t);
        if (t > 0.22) this.vx = approach(this.vx, 0, 3200 * dt);
        if (t >= 0.04 && t <= 0.26 && !this.hasHit) {
          const c = this.charge, dmg = (20 + 32 * c) * this.mods.rocket;
          this.meleeCheck([0, 235], [-320, -150], dmg, 140 + 300 * c, 40 + 50 * c, 'rocket', c >= 0.95);
        }
        if (t >= 0.55) this.set('idle');
        break;
      }
      case 'pickup': {
        this.vx = approach(this.vx, 0, 2000 * dt);
        const it = this.pickT;
        target = this.st < 0.22 ? P({ crouch: 72, lean: 0.45, aN: 0.95, eN: 0.5, aF: 0.9, eF: 0.6 }) : P({ aN: 0.5, eN: 1.3, crouch: 10, lean: 0.05 });
        if (this.st >= 0.22 && it && !this.held) { if (!it.held && it.state === 'float') { this.held = it; it.held = this; it.state = 'held'; FX.splash(it.x, 40, 1.4); Sound.play('splash', 1.2); Sound.play('grab'); F.banner(it.name + '!', '#ffd23a'); F.onPickup(this, it); } this.pickT = null; }
        if (this.st >= 0.45) this.set('idle');
        break;
      }
      case 'throw': {
        this.vx = approach(this.vx, 0, 2000 * dt);
        target = poseKeys([[0, P({ aN: 2.2, eN: 0.6, lean: -0.1 })], [0.26, P({ aN: 3.1, eN: 0.25, lean: -0.25, crouch: 12, aF: 1.2, eF: 1.0 })], [0.36, P({ aN: 1.1, eN: 0.1, lean: 0.45, crouch: 24, hN: 0.5, hF: -0.5 })], [0.65, POSE0]], this.st);
        if (this.st >= 0.32 && this.held) this.throwHeld();
        if (this.st >= 0.65) this.set('idle');
        break;
      }
      case 'weapon': this.updateWeapon(dt); target = this.tpose; break;
      case 'dash': {
        const t = this.st;
        this.vx = this.dashDir * (this.d.fast ? 1750 : 1450) * (1 - t / 0.34);
        target = this.dashDir === this.face ? P({ lean: 0.38, jets: 1, crouch: 22, aN: 0.6, eN: 1.9 }) : P({ lean: -0.22, jets: 1, crouch: 16, aN: 0.5, eN: 2.0 });
        if (chance(0.5)) FX.splash(this.x - this.dashDir * 30, 2, 0.5);
        if (t >= 0.34) { if (K && Math.abs(this.x - K.x) < this.halfW + K.halfW && Math.abs(K.yOff) < 100 && t < 0.8) { this.vx = this.dashDir * 750; this.inv = Math.max(this.inv, 0.08); } else this.set('idle'); }
        break;
      }
      case 'hurt': {
        this.vx = approach(this.vx, 0, 1400 * dt);
        target = P({ lean: -0.32, aN: 0.1, eN: 1.2, aF: -0.2, eF: 1.0, crouch: 14, head: -0.32, hN: 0.4, hF: -0.4 });
        if (this.st >= this.stun) this.set('idle');
        break;
      }
      case 'down': {
        this.vx = approach(this.vx, 0, 900 * dt);
        const t = this.st;
        if (t < 0.9) target = poseKeys([[0, P({ lean: -0.4, tilt: -0.25, crouch: 30 })], [0.35, P({ tilt: -0.95, crouch: 110, lean: -0.2, aN: -0.7, eN: 0.6, aF: -0.9, eF: 0.5, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2 })]], t);
        else target = poseKeys([[0.9, P({ tilt: -0.95, crouch: 110, lean: -0.2, aN: -0.7, aF: -0.9, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2 })], [1.5, P({ crouch: 40, lean: 0.3, aN: 0.6, aF: 0.8 })], [1.75, POSE0]], t);
        if (t > 0.3 && t < 0.35 && !this.fired) { this.fired = 1; FX.splash(this.x - this.face * 120, 50, 1.6); Sound.play('splash', 1.6); Cam.shake(0.5); }
        this.inv = Math.max(this.inv, t > 0.9 ? 0.4 : 0.2);
        if (t >= 1.75) { this.set('idle'); this.inv = 0.5; }
        break;
      }
      case 'grabbed': {
        target = P({ lean: -0.2, aN: 2.4 + Math.sin(Game.t * 30) * 0.15, eN: 0.6, aF: 2.2, eF: 0.8, head: -0.3, crouch: 10 });
        if (hit('punch') || hit('rocket') || hit('weapon') || hit('dash') || hit('block')) { if (K) K.grabT -= 0.14; this.flashT = 0.05; Cam.kick(rand(-6, 6), 0); }
        break;
      }
      case 'ult': this.updateUlt(dt); target = this.tpose; break;
      case 'ko': {
        target = poseKeys([[0, P({ lean: -0.4, tilt: -0.2, crouch: 40, head: -0.4 })], [0.8, P({ tilt: -0.7, crouch: 120, lean: -0.3, aN: -0.6, aF: -0.8, hN: 0.9, kN: 1.4, hF: 0.6, kF: 1.2, head: -0.5 })], [2.2, P({ tilt: -1.3, crouch: 150, lean: -0.3, aN: -0.8, aF: -1, hN: 1, kN: 1.5, hF: 0.7, kF: 1.3, head: -0.5 })]], this.st);
        this.vx = approach(this.vx, 0, 400 * dt); this.yOff = Math.min(160, this.yOff + dt * (this.st > 1.2 ? 60 : 0));
        if (this.st > 0.75 && !this.fired) { this.fired = 1; FX.splash(this.x - this.face * 140, 70, 2); Sound.play('splash', 2); Sound.play('boom', 1); Cam.shake(0.7); }
        break;
      }
      case 'win': target = P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.15, crouch: 0, aF: 0.4, eF: 1.6, glow: 0.6 }); this.vx = approach(this.vx, 0, 1200 * dt); break;
      case 'drop': target = this.tpose; break;
    }
    // physics
    this.x += this.vx * dt;
    const atWall = this.x <= ARENA_L || this.x >= ARENA_R;
    this.x = clamp(this.x, ARENA_L, ARENA_R);
    if (atWall && K && K.state !== 'dead' && Math.abs(this.vx) > 40 && sign(this.vx) === sign(this.x - K.x) && Math.abs(this.x - K.x) < this.halfW + K.halfW + 160) { K.vx -= this.vx * 0.85; this.vx = 0; }
    if (K && K.state !== 'dead' && K.state !== 'hidden' && this.state !== 'grabbed' && this.state !== 'dash' && Math.abs(K.yOff) < 100) {
      const minD = this.halfW + K.halfW, dx = this.x - K.x;
      if (Math.abs(dx) < minD) { const push = (minD - Math.abs(dx)); this.x += sign(dx) * push * 0.8; K.x -= sign(dx) * push * 0.2; this.x = clamp(this.x, ARENA_L, ARENA_R); }
    }
    this.bob = 0;
    const k = (this.state === 'jab' || this.state === 'cross' || this.state === 'upper' || this.state === 'rocket' || this.state === 'dash') ? 40 : 18;
    for (const key in POSE0) this.pose[key] = damp(this.pose[key], target[key], k, dt);
    if (this.state === 'dash' || this.state === 'rocket' || (this.state === 'ult' && Math.abs(this.vx) > 300)) {
      this.gT -= dt; if (this.gT <= 0) { this.gT = 0.035; this.ghosts.push({ id: this.id, cols: this.cols, pose: Object.assign({}, this.pose), x: this.x, yOff: this.yOff, face: this.face, bob: 0, flashT: 0, hp: 1, maxHp: 1, a: 0.3 }); if (this.ghosts.length > 5) this.ghosts.shift(); }
    }
    for (const g of this.ghosts) g.a -= dt * 1.5; if (this.ghosts.length) this.ghosts = this.ghosts.filter(g => g.a > 0);
    this.tpose = target;
  }
  tryPickup() {
    let best = null, bd = 160;
    for (const it of F.items) if (!it.held && it.state === 'float') { const dd = Math.abs(it.x - this.x); if (dd < bd) { bd = dd; best = it; } }
    if (!best) return false;
    this.pickT = best; this.set('pickup'); this.face = sign(best.x - this.x) || this.face; Sound.play('servo'); return true;
  }
  useHeld() { const it = this.held; if (!it) return; it.dur--; FX.debris(this.x + this.face * (100 + it.len * 0.6), GROUND - 260, 5, it.col); if (it.dur <= 0) this.breakHeld(); }
  breakHeld() {
    const it = this.held; if (!it) return; this.held = null; it.held = null; it.state = 'gone'; F.items = F.items.filter(x => x !== it);
    const x = this.x + this.face * (90 + it.len * 0.5), y = GROUND - 280;
    FX.debris(x, y, 18, it.col); FX.debris(x, y, 8, '#2a2f38'); FX.smoke(x, y, 8, 'rgba(60,60,66,0.6)', 1.2); FX.flash(x, y, 120, '#ffd27a'); Sound.play('boom', 0.9); Cam.shake(0.4);
    F.banner(it.name + ' SHATTERED!', '#ff9a3a');
  }
  throwHeld() {
    const it = this.held; if (!it) return; this.held = null; it.state = 'thrown';
    const K = F.kaiju, c = K.center(), x = this.x + this.face * 60, y = GROUND - 380 * this.d.scale, dx = c.x - x, tt = clamp(Math.abs(dx) / 1250, 0.25, 0.9);
    F.projs.push({ own: 'mech', kind: 'thrown', item: it, x, y, vx: dx / tt, vy: (c.y - y) / tt - 0.5 * 900 * tt, g: 900, r: it.kind === 'ship' ? 70 : 44, dmg: it.throwDmg * this.d.power * this.mods.dmg, kb: 260, poise: 90, life: 3, rot: 0, spin: this.face * 7, col: it.col, breaker: it.kind === 'ship' });
    Sound.play('whoosh', 0.5); Sound.play('dashSfx'); Cam.shake(0.2);
  }
  dropHeld() { const it = this.held; if (!it) return; this.held = null; it.held = null; it.state = 'fall'; it.x = this.x + this.face * 90; it.y = GROUND - 300; it.vy = -150; it.vx = this.face * 100; }
  startCombo(name) { this.set(name); this.combo = name; Sound.play('whoosh', name === 'upper' ? 0.7 : 1); Sound.play('servo'); }
  footstep() { Sound.play('step', this.d.heavy ? 1.2 : 0.8); FX.splash(this.x + this.face * 10, 6, 0.4); Cam.shake(this.d.heavy ? 0.08 : 0.04); }
  meleeCheck(reach, yb, dmg, kb, poise, kind, breaker) {
    const s = this.d.scale, x0 = this.x + this.face * reach[0] * s, x1 = this.x + this.face * reach[1] * s;
    const box = { x: Math.min(x0, x1), y: GROUND + yb[0] * s + this.yOff, w: Math.abs(x1 - x0), h: (yb[1] - yb[0]) * s };
    const res = F.hitKaiju(box, { dmg: dmg * this.d.power * this.mods.dmg, kb, poise, dir: this.face, kind, breaker });
    if (res) { this.hasHit = true; this.energy = Math.min(100, this.energy + 2.5); this.chain++; this.chainT = 1.2; this.stats.maxCombo = Math.max(this.stats.maxCombo, this.chain); if (this.mods.shock) F.shockArc(res); if (kind === 'swing') this.useHeld(); }
    return res;
  }
  // ---------- weapons ----------
  tryWeapon() {
    const cost = WCOST[this.wk] * this.mods.cost;
    if (this.energy < cost) { F.flashMeter = 0.6; Sound.play('ui', 3); return; }
    this.energy -= cost; this.set('weapon'); this.face = sign(F.kaiju.x - this.x);
    if (this.wk === 'aegis') Sound.play('charge', 0.35);
  }
  updateWeapon(dt) {
    const t = this.st, s = this.d.scale, f = this.face;
    this.vx = approach(this.vx, 0, 2000 * dt);
    const K = F.kaiju, kc = K.center(), A = clamp(Math.atan2(kc.y - (GROUND - 280 * s), Math.max(Math.abs(kc.x - this.x) - 120, 80)), -0.95, 0.3);
    if (this.wk === 'aegis') {
      this.tpose = poseKeys([[0, P({ aN: 1.2, eN: 0.6, cannon: 0.3 })], [0.15, P({ aN: 1.57, eN: 0, cannon: 1, glow: 0.3, lean: 0.06, hN: 0.4, hF: -0.4 })], [0.34, P({ aN: 1.57, eN: 0, cannon: 1, glow: 1, lean: 0.06, hN: 0.4, hF: -0.4 })], [0.42, P({ aN: 1.8, eN: 0, cannon: 1, glow: 0.2, lean: -0.14, hN: 0.4, hF: -0.4 })], [0.7, P({ aN: 1.4, eN: 0.4, cannon: 0 })]], t);
      if (t < 0.6) this.tpose.aN -= A;
      if (t >= 0.34 && !this.fired) {
        this.fired = 1; Sound.play('plasma'); Cam.shake(0.25); Cam.kick(-f * 10, 0); this.vx = -f * 160;
        const x = this.x + f * (26 + 176 * Math.cos(A)) * s, y = GROUND - 280 * s + 176 * Math.sin(A) * s;
        F.projs.push({ own: 'mech', kind: 'plasma', x, y, vx: f * 1500 * Math.cos(A), vy: 1500 * Math.sin(A), r: 34, dmg: 28 * this.d.power * this.mods.dmg, kb: 200, poise: 45, life: 1.2, col: this.cols.glow });
        FX.flash(x, y, 90, this.cols.glow);
      }
      if (t >= 0.75) this.set('idle');
    } else if (this.wk === 'anvil') {
      this.tpose = poseKeys([[0, P({ crouch: 10, lean: 0.02 })], [0.18, P({ crouch: 28, lean: -0.08, aN: 0.8, eN: 2.2, aF: 0.9, eF: 2.2, glow: 0.4 })], [0.75, P({ crouch: 28, lean: -0.08, aN: 0.8, eN: 2.2, aF: 0.9, eF: 2.2 })], [0.95, POSE0]], t);
      const n = Math.floor((t - 0.18) / 0.075);
      if (t >= 0.18 && n >= this.fired && this.fired < 6) {
        this.fired++; Sound.play('missile'); Cam.shake(0.08);
        const x = this.x - f * 30 * s, y = GROUND - 300 * s;
        F.projs.push({ own: 'mech', kind: 'missile', x, y, vx: f * rand(250, 420), vy: -rand(500, 700), r: 16, dmg: 7.5 * this.d.power * this.mods.dmg, kb: 30, poise: 10, life: 3, home: 1, col: '#ffb347', trail: 0 });
        FX.smoke(x, y, 2, 'rgba(120,120,120,0.5)', 0.6);
      }
      if (t >= 0.95) this.set('idle');
    } else if (this.wk === 'solaris') {
      this.tpose = poseKeys([[0, P({ aN: 1.2, eN: 0.5, glow: 0.3 })], [0.2, P({ aN: 1.57, eN: 0, glow: 1, lean: 0.05 })], [0.32, P({ aN: 1.57, eN: 0, glow: 1, lean: 0.05 })], [0.4, P({ aN: 1.7, eN: 0, glow: 0.3, lean: -0.1 })], [0.65, POSE0]], t);
      if (t < 0.5) this.tpose.aN -= A;
      if (t >= 0.3 && !this.fired) {
        this.fired = 1; Sound.play('plasma'); Sound.play('zap'); Cam.shake(0.3);
        const x = this.x + f * (26 + 150 * Math.cos(A)) * s, y = GROUND - 280 * s + 150 * Math.sin(A) * s;
        F.projs.push({ own: 'mech', kind: 'lance', x, y, x0: x, y0: y, vx: f * 3200 * Math.cos(A), vy: 3200 * Math.sin(A), r: 30, dmg: 32 * this.d.power * this.mods.dmg, kb: 160, poise: 50, life: 0.6, col: this.cols.glow });
        FX.flash(x, y, 120, this.cols.glow);
      }
      if (t >= 0.65) this.set('idle');
    } else {
      this.tpose = poseKeys([[0, P({ aF: 1.2, eF: 0.4 })], [0.1, P({ aF: 1.57, eF: 0, lean: 0.1, glow: 0.4 })], [0.45, P({ aF: 1.57, eF: 0, lean: 0.1 })], [0.6, POSE0]], t);
      if (t < 0.5) this.tpose.aF -= A;
      const n = Math.floor((t - 0.1) / 0.09);
      if (t >= 0.1 && n >= this.fired && this.fired < 3) {
        this.fired++; Sound.play('dart'); Cam.kick(-f * 4, 0);
        const x = this.x + f * 190 * Math.cos(A) * s, y = GROUND - 284 * s + 190 * Math.sin(A) * s + rand(-8, 8);
        F.projs.push({ own: 'mech', kind: 'dart', x, y, vx: f * 2100 * Math.cos(A), vy: 2100 * Math.sin(A), r: 14, dmg: 10 * this.d.power * this.mods.dmg, kb: 40, poise: 14, life: 0.8, col: this.cols.glow });
      }
      if (t >= 0.6) this.set('idle');
    }
  }
  // ---------- ultimate ----------
  updateUlt(dt) {
    const t = this.st, f = this.face, K = F.kaiju, pw = this.d.power * this.mods.dmg;
    if (this.uk === 'aegis') {
      this.tpose = poseKeys([[0, P({ blade: 0, aN: 0.6 })], [0.45, P({ blade: 1, aN: 3.0, eN: 0.2, lean: -0.1, crouch: 20, jets: 0.5, glow: 0.8 })], [0.62, P({ blade: 1, aN: 0.55, eN: 0.1, lean: 0.5, crouch: 30, jets: 1 })], [0.8, P({ blade: 1, aN: 0.55, eN: 0.1, lean: 0.45, crouch: 30, jets: 0.4 })], [0.95, P({ blade: 1, aN: 2.7, eN: 0.1, lean: -0.2, crouch: 0, jets: 0.8 })], [1.25, P({ blade: 1, aN: 2.6, eN: 0.2, lean: -0.15 })], [1.6, P({ blade: 0, aN: 0.4 })]], t);
      if (t > 0.45 && t < 0.62) this.vx = f * 1500; else this.vx = approach(this.vx, 0, 5000 * dt);
      if (t >= 0.62 && this.ultHits === 0) { this.ultHits = 1; F.ultHit(46 * pw, 120, 'SLASH'); }
      if (t >= 0.95 && this.ultHits === 1) { this.ultHits = 2; F.ultHit(40 * pw, 380, 'FINISH'); }
      if (t >= 1.6) this.endUlt();
    } else if (this.uk === 'anvil') {
      this.tpose = poseKeys([[0, P({ crouch: 40 })], [0.5, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, crouch: -10, jets: 1, lean: -0.1, glow: 1 })], [0.7, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 1, glow: 1 })], [0.82, P({ aN: 1.1, eN: 0.1, aF: 1.15, eF: 0.1, crouch: 90, lean: 0.5, glow: 1 })], [1.4, P({ aN: 1.1, eN: 0.1, aF: 1.15, eF: 0.1, crouch: 80, lean: 0.45 })], [1.8, POSE0]], t);
      this.yOff = t < 0.7 ? -easeOut(t / 0.7) * 170 : Math.min(0, -170 + (t - 0.7) / 0.12 * 170);
      if (t < 0.7) this.vx = f * Math.max(0, (Math.abs(K.x - this.x) - 230)) * 1.3; else this.vx = 0;
      if (t >= 0.82 && this.ultHits === 0) {
        this.ultHits = 1; this.yOff = 0; FX.splash(this.x + f * 120, 90, 2.4); Sound.play('boom', 2); Sound.play('splash', 2.5); Cam.shake(1);
        FX.shock(this.x + f * 120, WATER, 500, this.cols.glow); F.ultHit(78 * pw, 420, 'QUAKE');
      }
      if (t >= 1.8) this.endUlt();
    } else if (this.uk === 'solaris') {
      this.tpose = poseKeys([[0, P({ crouch: 30 })], [0.5, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 1, glow: 1, lean: -0.1 })], [1.3, P({ aN: 3.0, eN: 0.2, aF: 3.05, eF: 0.2, jets: 0.8, glow: 1, lean: -0.1 })], [1.45, P({ aN: 1.3, eN: 0, aF: 1.4, eF: 0, jets: 1, glow: 1, lean: 0.4 })], [2.0, P({ aN: 1.2, eN: 0.2, lean: 0.2 })], [2.3, POSE0]], t);
      this.yOff = t < 0.5 ? -easeOut(t / 0.5) * 150 : t < 1.9 ? -150 + Math.sin(t * 6) * 6 : Math.min(0, -150 + (t - 1.9) / 0.3 * 150);
      this.vx = 0;
      const ox = this.x + f * 20, oy = GROUND - 560 + this.yOff * 0.3;
      if (t > 0.5 && t < 1.45) { const g = (t - 0.5) / 0.95; FX.flash(ox, oy, 60 + 150 * g, this.cols.glow, 0.06); if (chance(0.5)) FX.embers(ox, oy, 2, this.cols.accent); if (!this.mem1) { this.mem1 = 1; Sound.play('charge', 1); } }
      if (t >= 1.45 && this.ultHits === 0) { this.ultHits = 1; const c = K.center(); FX.flash(c.x, c.y, 380, '#fff3c0', 0.4); FX.shock(c.x, GROUND - 60, 520, this.cols.glow); Sound.play('boom', 2); World.flash = 0.8; F.ultHit(44 * pw, 160, 'SUPERNOVA'); }
      if (t >= 1.6 && this.ultHits === 1) { this.ultHits = 2; F.ultHit(26 * pw, 160, null, true); FX.embers(K.x, GROUND - 200, 30, this.cols.accent); }
      if (t >= 1.75 && this.ultHits === 2) { this.ultHits = 3; F.ultHit(26 * pw, 420, 'FINISH'); }
      if (t >= 2.3) { this.yOff = 0; this.mem1 = 0; this.endUlt(); }
    } else {
      const hitsN = 12;
      if (t < 0.25) this.tpose = P({ crouch: 40, lean: 0.35, jets: 1 });
      else if (t < 1.5) {
        const i = Math.floor((t - 0.25) / 0.1), alt = i % 2;
        this.tpose = alt ? P({ aN: 1.57, eN: 0, aF: 0.3, eF: 2.1, lean: 0.35, jets: 0.6, glow: 0.8 }) : P({ aF: 1.57, eF: 0, aN: 0.3, eN: 2.1, lean: 0.3, jets: 0.6, glow: 0.8 });
        const gap = Math.abs(K.x - this.x) - (this.halfW + K.halfW) - 30; this.vx = gap > 0 ? f * 700 : 0;
        if (i >= this.ultHits && this.ultHits < hitsN) { this.ultHits++; F.ultHit(5.6 * pw, 30, null, true); }
      } else this.tpose = poseKeys([[1.5, P({ aN: 0.2, eN: 2.3, crouch: 34 })], [1.62, P({ aN: 2.8, eN: 0.3, crouch: -8, lean: -0.2, glow: 1 })], [2.0, POSE0]], t);
      if (t >= 1.62 && this.ultHits === hitsN) { this.ultHits++; F.ultHit(22 * pw, 420, 'FINISH'); }
      if (t >= 2.0) this.endUlt();
    }
  }
  endUlt() { this.set('idle'); this.inv = 0.4; F.endUlt(); }
  // ---------- receiving damage ----------
  receive(a) {
    if (this.hp <= 0 || this.inv > 0 || ['ult', 'ko', 'drop', 'win', 'down'].includes(this.state)) return 'miss';
    const facingIt = sign(a.x - this.x) === this.face;
    if (a.grab) { this.dropHeld(); this.set('grabbed'); this.vx = 0; Sound.play('grab'); return 'grab'; }
    if (this.state === 'block' && a.blockable && facingIt) {
      if (this.blockT < PARRY_WIN) { this.stats.parries++; this.addSync(18); Sound.play('parry'); return 'parry'; }
      const chip = a.dmg * 0.18 * this.mods.armor; this.hp -= chip; this.stats.taken += chip; this.vx = -this.face * (a.kb * 0.6 + 120);
      Sound.play('clang', 1); this.addSync(1); if (this.hp <= 0) { this.hp = 1; } return 'block';
    }
    const dmg = a.dmg * this.mods.armor; this.hp -= dmg; this.stats.taken += dmg; this.sync = Math.max(0, this.sync - 5); this.flashT = 0.08;
    Sound.play('hurt'); this.chain = 0;
    if (chance(0.6) && this.scars.length < 12) this.scars.push({ x: rand(-44, 54), y: rand(-142, -62), r: rand(TAU), s: rand(7, 15) });
    if (this.hp <= 0) { this.hp = 0; this.dropHeld(); this.set('ko'); this.vx = a.dir * 120; return 'ko'; }
    if (a.kb >= 330 || a.down) { this.dropHeld(); this.set('down'); this.vx = a.dir * (a.kb * 0.9); }
    else { this.set('hurt'); this.stun = a.stun || 0.38; this.vx = a.dir * a.kb; }
    return 'hit';
  }
  addSync(v) { const was = this.sync; this.sync = Math.min(100, this.sync + v * this.mods.sync); if (was < 100 && this.sync >= 100) F.onSyncFull(); }
}
