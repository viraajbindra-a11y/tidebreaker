// ===================== 06 KAIJU: shared monster brain, damage, organic drawing =====================
function blob(pts, fill, edge, lw = 3) { // smooth closed shape through points [x,y,x,y...]
  const n = pts.length / 2; ctx.beginPath();
  const mx = (i) => (pts[(i % n) * 2] + pts[((i + 1) % n) * 2]) / 2, my = (i) => (pts[(i % n) * 2 + 1] + pts[((i + 1) % n) * 2 + 1]) / 2;
  ctx.moveTo(mx(n - 1), my(n - 1));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], mx(i), my(i));
  ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); }
}
function tailPath(x, y, ang, len, w0, n, ph, amp) { // returns spine points
  const pts = []; let a = ang, px = x, py = y;
  for (let i = 0; i <= n; i++) { pts.push([px, py, w0 * (1 - i / n) + 3]); a = ang + Math.sin(ph - i * 0.6) * amp * (i / n); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  return pts;
}
function drawSpine(pts, fill, edge) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    L.push(p[0] + nx * p[2], p[1] + ny * p[2]); R.unshift(p[0] - nx * p[2], p[1] - ny * p[2]);
  }
  poly(L.concat(R), fill, edge, 3);
}
function teeth(x0, y0, x1, y1, n, size, dir, col = '#f2ecd8') {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2; ctx.moveTo(lerp(x0, x1, t0), lerp(y0, y1, t0)); ctx.lineTo(lerp(x0, x1, tm), lerp(y0, y1, tm) + size * dir * (0.7 + 0.3 * Math.sin(i * 7))); ctx.lineTo(lerp(x0, x1, t1), lerp(y0, y1, t1)); }
  ctx.fill();
}
function eye(x, y, r, col, a = 1) { glowDot(x, y, r * 3.2, col, 0.7 * a); circ(x, y, r, col); circ(x + r * 0.25, y - r * 0.2, r * 0.35, '#ffffff'); }

const DIFF = {
  rookie: { name: 'ROOKIE', hp: 0.62, dmg: 0.45, tele: 1.6, pace: 1.6, desc: 'Big warnings, softer hits. Great for first-timers.' },
  pilot: { name: 'PILOT', hp: 0.85, dmg: 0.78, tele: 1.18, pace: 1.18, desc: 'The intended fight. Learn the patterns.' },
  legend: { name: 'LEGEND', hp: 1.25, dmg: 1.4, tele: 0.82, pace: 0.75, desc: 'Fast, brutal monsters. The final mission brings TWO at once.' },
};

class Kaiju {
  constructor(def, diff) {
    this.def = def; this.diff = diff; this.name = def.name;
    this.maxHp = Math.round(def.hp * diff.hp); this.hp = this.maxHp;
    this.x = 1720; this.face = -1; this.vx = 0; this.yOff = 0; this.halfW = def.halfW; this.scale = def.scale || 1;
    this.state = 'emerge'; this.st = 0; this.move = null; this.mt = 0; this.cool = {}; this.aiT = 1.2;
    this.maxPoise = def.poise; this.poise = def.poise; this.phase = 1; this.tele = 0; this.teleCol = '#ffd23a'; this.warn = null;
    this.flash = 0; this.grabT = 0; this.struck = false; this.a = Object.assign({ jaw: 0, ph: 0, breathe: 0, armN: 0, armF: 0, head: 0, lean: 0, glow: 0, walk: 0 }, def.anim || {});
    this.wounds = []; this.stunT = 0; this.flinchT = 0; this.mem = {};
  }
  dist() { return Math.abs(F.mech.x - this.x) - this.halfW - F.mech.halfW; }
  hurtboxes() { return this.def.hurt ? this.def.hurt(this) : [{ x: this.x - this.halfW, y: GROUND - this.def.height + this.yOff, w: this.halfW * 2, h: this.def.height }]; }
  center() { return { x: this.x + this.face * 30, y: GROUND - this.def.height * 0.6 + this.yOff }; }
  set(s) { this.state = s; this.st = 0; }
  T(v) { return v * this.diff.tele; } // telegraph scaling
  update(dt) {
    const M = F.mech; this.st += dt; this.flash -= dt; this.flinchT -= dt;
    this.a.ph += dt; this.a.breathe = Math.sin(this.a.ph * 2);
    this.tele = Math.max(0, this.tele - dt * 3); if (this.tele <= 0) this.warn = null;
    for (const k in this.cool) this.cool[k] -= dt;
    if (this.mem.hwT > 0) { this.mem.hwT -= dt; if (this.mem.hwT <= 0) this.mem.hw = 0; }
    if (this.state !== 'stagger' && this.poise < this.maxPoise && this.poise < 5000) this.poise = Math.min(this.maxPoise, this.poise + dt * this.maxPoise * 0.1);
    if (this.def.passive) this.def.passive(this, dt);
    switch (this.state) {
      case 'emerge': if (this.def.emerge) this.def.emerge(this, dt); break;
      case 'idle': {
        if (!this.def.noFace) this.face = sign(M.x - this.x);
        this.aiT -= dt;
        const d = this.dist();
        const pref = this.def.prefer || [40, 220];
        let want = 0; if (d > pref[1]) want = 1; else if (d < pref[0]) want = -0.6;
        if (this.mem.strafe > 0) { this.mem.strafe -= dt; want = this.mem.strafeDir; }
        const spd = (this.def.speed || 90) * (this.phase > 1 ? 1.2 : 1);
        this.vx = approach(this.vx, want * spd * this.face, 500 * dt);
        this.a.walk += Math.abs(this.vx) * dt * 0.03;
        if (M.state === 'down') { if (d < 260) { this.mem.strafe = 0.3; this.mem.strafeDir = -0.8; } this.aiT = Math.max(this.aiT, 0.35); }
        if (this.aiT <= 0 && M.state !== 'ko' && M.state !== 'down') this.think(d);
        break;
      }
      case 'move': {
        const mv = this.move; this.mt += dt;
        const done = mv.run(this, this.mt, dt);
        this.vx = approach(this.vx, 0, 700 * dt);
        if (done) { this.move = null; this.set('idle'); this.aiT = (mv.rest !== undefined ? mv.rest : rand(0.5, 1.1)) * this.diff.pace * (this.phase >= 3 ? 0.7 : 1);
          const Mm = F.mech, cornered = Mm.x < ARENA_L + 220 || Mm.x > ARENA_R - 220; if (cornered && this.dist() < 220 && chance(0.65)) { this.mem.strafe = 0.9; this.mem.strafeDir = -0.9; this.aiT = Math.max(this.aiT, 0.8); } }
        break;
      }
      case 'stagger': {
        this.vx = approach(this.vx, 0, 900 * dt); this.a.lean = damp(this.a.lean, -0.25, 6, dt); this.a.jaw = damp(this.a.jaw, 0.6, 6, dt);
        if (this.def.staggerAnim) this.def.staggerAnim(this, dt);
        if (this.st >= this.stunT) { this.set('idle'); this.aiT = 0.25; this.poise = this.maxPoise; }
        break;
      }
      case 'phase': {
        this.vx = 0; this.a.jaw = damp(this.a.jaw, 1, 8, dt); this.a.lean = damp(this.a.lean, -0.2, 4, dt);
        if (this.st > 0.3 && !this.mem.roared) { this.mem.roared = 1; this.roar(1.3); }
        if (this.st >= 2.0) { this.mem.roared = 0; this.set('idle'); this.aiT = 0.3; if (this.def.onPhase) this.def.onPhase(this, this.phase); }
        break;
      }
      case 'grab': {
        this.grabT -= dt; this.mt += dt;
        if (this.def.grabAnim) this.def.grabAnim(this, dt);
        if (Math.floor(this.mt * 3) > (this.mem.gticks || 0)) { this.mem.gticks = Math.floor(this.mt * 3); M.hp -= this.mem.grabDmg * 0.18; M.flashT = 0.06; Sound.play('clang', 0.6); FX.sparks(M.x, GROUND - 260, 6, -Math.PI / 2); Cam.shake(0.12); if (M.hp <= 1) { M.hp = 1; this.grabT = 0; } }
        if (this.grabT <= 0) {
          this.mem.gticks = 0; const escaped = this.mt < this.mem.grabLen - 0.05;
          if (escaped) { M.set('idle'); M.vx = -M.face * 500; M.inv = 0.5; this.set('stagger'); this.stunT = 0.9; F.radio('pilot', 'escape'); Sound.play('parry'); }
          else { M.set('idle'); M.receive({ dmg: this.mem.grabDmg, kb: 420, dir: this.face, x: this.x, down: true }); Cam.shake(0.8); this.set('idle'); this.aiT = 0.8; }
        }
        break;
      }
      case 'dead': if (this.def.death) this.def.death(this, dt); else this.deathAnim(dt); break;
      case 'ultstun': this.vx = approach(this.vx, 0, 2000 * dt); this.a.lean = damp(this.a.lean, -0.2, 5, dt); break;
    }
    this.x += this.vx * dt;
    if (!this.def.flies || this.yOff > -40) this.x = clamp(this.x, ARENA_L + 40, ARENA_R);
    if (this.state !== 'dead' && this.def.wade !== false && Math.abs(this.vx) > 40 && chance(dt * 6)) FX.splash(this.x + rand(-60, 60), 3, 0.5);
  }
  think(d) {
    const opts = [];
    for (const mv of this.def.moves) {
      if ((mv.phase || 1) > this.phase || (this.cool[mv.id] || 0) > 0) continue;
      if (mv.when && !mv.when(this, d)) continue;
      if (d < mv.range[0] || d > mv.range[1]) continue;
      opts.push(mv);
    }
    if (!opts.length) { this.aiT = 0.15; if (chance(0.02)) { this.mem.strafe = 0.6; this.mem.strafeDir = pick([-0.5, 0.6]); } return; }
    let tot = 0; for (const o of opts) tot += o.w || 1; let r = rand(tot), mv = opts[0];
    for (const o of opts) { r -= o.w || 1; if (r <= 0) { mv = o; break; } }
    this.startMove(mv);
  }
  startMove(mv) { this.move = mv; this.mt = 0; this.struck = false; this.set('move'); this.cool[mv.id] = mv.cd || 2; this.mem.m = {}; if (!this.def.noFace) this.face = sign(F.mech.x - this.x); }
  telegraph(level, unblockable, label) { this.tele = Math.max(this.tele, level); this.teleCol = unblockable ? '#ff3344' : '#ffd23a'; this.warn = unblockable ? (label || 'DODGE!') : (label || null); }
  strike(box, a) { // melee hit attempt vs mech
    if (this.struck) return null;
    const M = F.mech; if (!rectsHit(box, M.hurtbox())) return null;
    this.struck = true;
    const atk = Object.assign({ dir: this.face, x: this.x, kb: 200, blockable: true }, a); atk.dmg = (a.dmg || 10) * this.diff.dmg;
    const r = M.receive(atk); F.onMechHit(r, atk, box);
    if (r === 'parry') { this.stagger(1.4, true); }
    if (r === 'grab') { this.set('grab'); this.grabT = this.mem.grabLen = a.grabLen || 2.2; this.mem.grabDmg = atk.dmg; this.mt = 0; this.mem.gticks = 0; }
    return r;
  }
  stagger(t, parried) {
    if (this.state === 'dead' || this.state === 'phase') return;
    this.move = null; this.set('stagger'); this.stunT = t; this.tele = 0; this.warn = null; this.flash = 0.12;
    if (this.def.onStagger) this.def.onStagger(this);
    F.banner(parried ? 'PARRY!' : 'STAGGER!', parried ? '#7ff' : '#ffd23a');
  }
  takeHit(atk, pt) {
    if (this.state === 'dead' || this.state === 'emerge' || this.state === 'phase') return false;
    if (this.def.immune && this.def.immune(this, atk)) { FX.sparks(pt.x, pt.y, 8, Math.PI + (atk.dir > 0 ? 0 : Math.PI), '#9ef', 7); Sound.play('clang', 0.7); F.popup('IMMUNE', pt.x, pt.y - 40, '#9ef'); return 'immune'; }
    let dmg = atk.dmg; if (this.def.armorMult) dmg *= this.def.armorMult(this, atk, pt);
    if (this.state === 'stagger') dmg *= 1.2;
    this.hp -= dmg; this.flash = 0.07; F.mech.stats.dealt += dmg; F.mech.stats.hits++;
    if (this.def.onDamaged) this.def.onDamaged(this, dmg, atk);
    this.wounds.length < 8 && chance(0.15) && this.wounds.push({ x: rand(-0.4, 0.4), y: rand(0.3, 0.8) });
    F.popup(Math.round(dmg), pt.x, pt.y - 30, dmg >= 25 ? '#ffd23a' : '#ffffff', dmg >= 25 ? 34 : 24);
    if (this.hp <= 0) { this.hp = 0; this.die(); return true; }
    const th = this.def.phases || [0.55, 0.25];
    const want = 1 + th.filter(v => this.hp / this.maxHp <= v).length;
    if (want > this.phase && this.state !== 'ultstun') { this.phase = want; this.move = null; this.set('phase'); this.tele = 0; this.warn = null; F.onPhase(this.phase); return true; }
    if (this.state === 'ultstun') return true;
    this.poise -= atk.poise || 0;
    if (atk.breaker || this.poise <= 0) { this.stagger(atk.breaker ? 1.3 : 1.0); this.vx = atk.dir * (atk.kb || 100) * 0.9; return true; }
    this.mem.hw = (this.mem.hw || 0) + 1; this.mem.hwT = 1.6;
    if (this.state === 'idle') {
      this.flinchT = 0.2; this.vx = atk.dir * (atk.kb || 60) * 0.5;
      if (this.mem.hw >= 5 && this.dist() < 220) { this.mem.hw = 0; this.startMove(SHOVE); } // no infinite button-mashing
    } else this.vx += atk.dir * (atk.kb || 60) * 0.15;
    return true;
  }
  die() { this.move = null; this.set('dead'); this.tele = 0; this.warn = null; this.vx = 0; F.onKaijuDead(); }
  deathAnim(dt) {
    this.a.jaw = damp(this.a.jaw, 1, 3, dt); this.a.lean = damp(this.a.lean, -0.5, 1.5, dt);
    if (this.st > 1.2) this.yOff = Math.min(this.def.height * 0.9, this.yOff + dt * (this.st - 1.2) * 160);
    if (this.st > 0.3 && this.st < 0.32) this.roar(1.4, 0.75);
    if (chance(dt * 12)) FX.blood(this.x + rand(-80, 80), GROUND - this.def.height * 0.5 + this.yOff, 3, -Math.PI / 2, this.def.blood);
    if (this.st > 1.3 && !this.mem.dsplash) { this.mem.dsplash = 1; FX.splash(this.x, 90, 2.5); Sound.play('splash', 2.5); Cam.shake(0.7); }
  }
  roar(size = 1, pitch) { Sound.play('roar', size, pitch || this.def.pitch || 1); Cam.shake(0.35 * size); this.a.jaw = 1; F.roarT = 1.2; }
  // world-space attack box helper: relative to kaiju, x measured toward facing
  box(x0, x1, y0, y1) { const a = this.x + this.face * x0, b = this.x + this.face * x1; return { x: Math.min(a, b), y: GROUND + y0 + this.yOff, w: Math.abs(b - a), h: y1 - y0 }; }
  draw() {
    const def = this.def;
    ctx.save(); ctx.translate(this.x, GROUND + this.yOff); ctx.scale(this.face * this.scale, this.scale);
    ctx.filter = this.flash > 0 ? 'brightness(2.4)' : (this.tint || 'none');
    def.draw(this, this.a);
    ctx.filter = 'none';
    if (this.wounds.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(def.blood, 0.85); ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const w of this.wounds) { const wx = w.x * this.halfW * 1.4 + 30, wy = -w.y * def.height + this.a.breathe * 2; ctx.beginPath(); ctx.moveTo(wx - 18, wy - 6); ctx.lineTo(wx - 4, wy + 3); ctx.lineTo(wx + 16, wy - 5); ctx.stroke(); } ctx.restore(); }
    if (this.tele > 0.02 && def.teleSpot) { const s = def.teleSpot(this); glowDot(s[0], s[1], 60 + 50 * this.tele, this.teleCol, this.tele); }
    ctx.restore();
  }
  drawWarn() {
    if (!this.warn || this.tele < 0.1) return;
    const s = Cam.toScreen(this.x, GROUND - this.def.height * this.scale - 40 + this.yOff);
    const y = Math.max(70, s.y), a = 0.6 + 0.4 * Math.sin(Game.t * 30);
    Cam.screen(); txtGlow(this.warn, s.x, y, 30, this.teleCol, this.teleCol, 'center', FONT_D, a, 3);
  }
}
