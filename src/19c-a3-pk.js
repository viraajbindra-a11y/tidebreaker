// ===================== 19c A3 PLAYER MONSTERS: be the monster (and wild monsters that roam the city) =====================
// A monster with a controller walks where you steer it and fires its own attacks from your buttons:
// J light · K heavy · R slam · L ranged · E grab/special · Q SUPER (fill the RAGE bar) · SPACE lunge · SHIFT brace · 1-4 emotes
const PK_MOVES = {
  carapex: { punch: 'snap', rocket: 'sweep', kick: 'slam', weapon: 'bubbles', grab: 'grab', ult: 'charge' },
  voltmaw: { punch: 'bite', rocket: 'lash', kick: 'nova', weapon: 'bolt', grab: 'strike', ult: 'storm' },
  ripjaw: { punch: 'hook', rocket: 'flurry', kick: 'tail', weapon: 'pounce', grab: 'bitegrab', ult: 'dive' },
  stormwing: { punch: 'peck', rocket: 'wingslash', kick: 'tailspin', weapon: 'acid', grab: 'gust', ult: 'flight' },
  hadal: { punch: 'claw', rocket: 'tentsweep', kick: 'smash', weapon: 'beam', grab: 'hgrab', ult: 'abyss' },
  tethrax: { punch: 'twhip', rocket: 'twhirl', kick: 'tslam', weapon: 'tink', grab: 'treach', ult: 'tmael' },
};
const PK_NAMES = {
  snap: 'CLAW SNAP', sweep: 'CLAW SWEEP', slam: 'BODY SLAM', bubbles: 'ACID BUBBLES', grab: 'CLAW GRAB', charge: 'RAMPAGE CHARGE',
  bite: 'BITE', lash: 'TAIL LASH', nova: 'STATIC NOVA', bolt: 'BALL LIGHTNING', strike: 'LIGHTNING STRIKE', storm: 'STORM CALL',
  hook: 'HOOK', flurry: 'FLURRY', tail: 'TAIL WHIP', pounce: 'POUNCE', bitegrab: 'BITE GRAB', dive: 'DEEP DIVE',
  peck: 'PECK', wingslash: 'WING SLASH', tailspin: 'TAIL SPIN', acid: 'ACID SPIT', gust: 'WING GUST', flight: 'SKY RAID',
  claw: 'CLAW', tentsweep: 'TENTACLE SWEEP', smash: 'GROUND SMASH', beam: 'ABYSS BEAM', hgrab: 'CRUSH GRAB', abyss: 'ABYSSAL BLAST', lunge: 'LUNGE',
  twhip: 'TENTACLE WHIP', twhirl: 'WHIRL SPIN', tslam: 'DOUBLE SLAM', tink: 'INK CLOUD', treach: 'REACH GRAB', tmael: 'MAELSTROM',
};
const PK_BTN = [['punch', 'J'], ['rocket', 'K'], ['kick', 'R'], ['weapon', 'L'], ['grab', 'E'], ['ult', 'Q']];
const PK_DIFF = { name: 'PLAYER', hp: 1.5, dmg: 1.5, tele: 0.75, pace: 1 }; // player monsters: tougher, harder-hitting, quicker wind-ups than computer ones
const PK_INFO = {
  carapex: 'Armored crab. Snaps, sweeps and body-slams. Hard shell, slow but brutal.',
  voltmaw: 'Storm serpent. Calls lightning down on robots and blasts static all around it.',
  ripjaw: 'Shark brute. Fast punches, huge pounces, hunts from under the water.',
  stormwing: 'Sky predator. Spits acid, gusts robots away and dive-bombs from the clouds.',
  hadal: 'The abyssal titan. Tentacles, a sweeping beam and a blast that flattens everything.',
  tethrax: 'Deep-sea grasper. Long arms that snatch robots from far away, blinding ink and a whirlpool that drags everything in.',
};
const pkSpeed = K => 230 + K.d3.speed * 0.9;
// moves only player monsters have
const PK_EXTRA = {
  lunge: { id: 'lunge', cd: 0.9,
    run(K, t, dt) {
      const m = K.mem.m;
      if (!m.s) { m.s = 1; const C = K.ctl, [ir, ifw] = C ? C.move() : [0, 1], cy = C ? C.camYaw : K.yaw; let dx = Math.cos(cy) * ifw + Math.sin(cy) * ir, dz = -Math.sin(cy) * ifw + Math.cos(cy) * ir;
        if (Math.hypot(dx, dz) < 0.2) { const f = a3f(K.yaw); dx = f[0]; dz = f[1]; } const L = Math.hypot(dx, dz); m.dx = dx / L; m.dz = dz / L; K.yaw = turnTo(K.yaw, yawTo(m.dx, m.dz), 3);
        FX3.splash(K.x, K.z, 30, 1.4); Sound.play('whoosh', 1); Sound.play('splash', 1); K.inv = 0.25; }
      const sp = 1150 * Math.max(0, 1 - t / 0.42); K.vx = m.dx * sp; K.vz = m.dz * sp; D(K, 'lean', t < 0.42 ? 0.35 : 0, 12, dt);
      if (chance(0.6)) FX3.splash(K.x + rand(-50, 50), K.z + rand(-50, 50), 3, 0.7);
      if (t < 0.42) K.strikeArea({ s: 'circle', x: K.x, z: K.z, r: K.rad + 40 }, { dmg: 8, kb: 340, blockable: true });
      return t > 0.55;
    } },
  acid: { id: 'acid', cd: 2.2, rest: 0.2,
    run(K, t, dt) {
      D(K, 'jaw', t < 0.6 ? 1 : 0.1, 10, dt); D(K, 'head', t < 0.35 ? -0.7 : 0.4, 10, dt); K.track(dt, 1);
      if (t > 0.35 && !K.mem.m.f) { K.mem.m.f = 1; const h = K.hurtSpheres()[1] || K.aimPoint(), [lx, lz] = lead(K.foe, 0.4);
        for (let i = 0; i < 4; i++) { const a = rand(TAU), d = i === 0 ? 0 : rand(80, 220); glob3(K, h, lx + Math.cos(a) * d, lz + Math.sin(a) * d, { col: '#ff8af0', dmg: 7, tt: 0.6 }); } Sound.play('splash', 0.4); }
      return t > 0.85;
    } },
  gust: std3({ id: 'gust', cd: 3, tele: 0.45, act: 0.25, rec: 0.4, atk: { dmg: 7, kb: 620 },
    area: K => A3S.sec(K, 380, 0.7),
    pose(K, ph, u, dt) { D(K, 'spread', ph === 'tele' ? 1.1 : 0.5, 10, dt); D(K, 'flap', ph === 'act' ? Math.sin(u * 20) : -0.6, 20, dt); },
    onAct(K) { const [x, z] = K.local(220); FX3.splash(x, z, 40, 1.8); FX3.shock(x, 120, z, 260, '#dfe8ff'); Sound.play('whoosh', 1.4); } }),
};
Object.assign(Kaiju3.prototype, {
  addRage(v) { if (!this.player) return; const was = this.rage; this.rage = Math.min(100, this.rage + v); if (was < 100 && this.rage >= 100) { F.banner('RAGE FULL! PRESS Q', '#ff5a5a', 1.6, this.seat); Sound.play('ultStart'); } },
  pkMove(btn) { const id = (PK_MOVES[this.def.id] || {})[btn]; return id && (PK_EXTRA[id] || this.d3.moves.find(m => m.id === id)); },
  pkStart(btn) {
    const mv = this.pkMove(btn); if (!mv) return false;
    if (btn !== 'ult' && (this.cool[mv.id] || 0) > 0) return false;
    this.pkAim(); this.startMove(mv); this.cool[mv.id] = (mv.cd || 2) * (btn === 'ult' ? 1 : 0.5);
    return true;
  },
  pkAim() { // attacking with no lock: grab the robot right in front of the camera as this move's target
    if (this.lockOn && mechLive(this.tgt)) return;
    const cy = this.ctl ? this.ctl.camYaw : this.yaw; let best = null, bs = -1;
    for (const M of F.foesOf(this)) { const d = Math.hypot(M.x - this.x, M.z - this.z); if (d > 1400) continue; const off = Math.abs(wrapA(yawTo(M.x - this.x, M.z - this.z) - cy)); if (off > 0.9) continue; const sc = 1 - d / 1400 + (0.9 - off); if (sc > bs) { bs = sc; best = M; } }
    this.tgt = best;
  },
  pkCycle() { // TAB: lock on to the nearest robot, then the next one, then off
    const all = F.foesOf(this).filter(M => Math.hypot(M.x - this.x, M.z - this.z) < 2400).sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z));
    if (!all.length) { this.lockOn = false; this.tgt = null; return; }
    const i = this.lockOn ? all.indexOf(this.tgt) : -1;
    if (i === all.length - 1) { this.lockOn = false; this.tgt = null; F.banner('LOCK OFF', '#9ab', 0.7, this.seat); }
    else { this.lockOn = true; this.tgt = all[i + 1]; F.banner('TARGET: ' + this.tgt.d.name, '#ffd23a', 0.9, this.seat); }
    Sound.play('ui', 2);
  },
  pkIdle(dt) {
    const C = this.ctl, [ir, ifw] = C.move(), cy = C.camYaw;
    if (!this.lockOn || !mechLive(this.tgt)) { this.lockOn = false; this.tgt = null; }
    const mx = Math.cos(cy) * ifw + Math.sin(cy) * ir, mz = -Math.sin(cy) * ifw + Math.cos(cy) * ir, mag = Math.min(1, Math.hypot(mx, mz));
    this.guard = C.held('block');
    const spd = pkSpeed(this) * (this.guard ? 0.4 : 1) * (this.phaseSpeed || 1), T = this.lockOn ? this.tgt : null;
    if (mag > 0.15) { approach2(this, mx / mag * spd * mag, mz / mag * spd * mag, 1100 * dt); if (!T) this.yaw = turnTo(this.yaw, yawTo(mx, mz), this.d3.turn * 1.8 * dt); }
    else approach2(this, 0, 0, 1300 * dt);
    if (T) this.yaw = turnTo(this.yaw, yawTo(T.x - this.x, T.z - this.z), this.d3.turn * 2 * dt);
    D(this, 'lean', this.guard ? -0.3 : 0.05 * mag, 6, dt); if (this.guard) D(this, 'jaw', 0.15, 6, dt);
    const sp = Math.hypot(this.vx, this.vz); this.walkD += sp * dt; this.a.walk += sp * dt * 0.03;
    if (this.d3.swims) this.stepFx(); // a swimmer leaves a wake (19d), not footsteps
    else if (this.walkD - (this.lastStepD || 0) > 230) { this.lastStepD = this.walkD; const [fx, fz] = this.local(rand(-30, 60), rand(-1, 1) * this.rad * 0.5); FX3.splash(fx, fz, 10, 0.8); FX3.ring(fx, fz, this.rad * 1.2, 'rgba(220,240,255,0.45)'); Sound.play('step', 1.5); if (this === F.me) Cam.shake(0.06); }
    if (C.hit('target')) this.pkCycle();
    for (const b of ['punch', 'rocket', 'kick', 'weapon', 'grab']) if (C.hit(b) && this.pkStart(b)) return;
    if (C.hit('ult')) { if (this.rage >= 100) { if (this.pkStart('ult')) { this.rage = 0; F.banner(PK_NAMES[this.pkMove('ult').id] + '!', this.def.blood, 1.6, this.seat); Sound.play('ultStart'); World.flash = Math.max(World.flash, 0.3); return; } } else F.banner('RAGE ' + Math.floor(this.rage) + '% — FIGHT TO FILL IT', '#ff9a9a', 0.9, this.seat); }
    if (C.hit('dash') && (this.cool.lunge || 0) <= 0) { this.cool.lunge = PK_EXTRA.lunge.cd; this.startMove(PK_EXTRA.lunge); return; }
    const e = EMOTES3.findIndex(k => C.hit(k)); if (e >= 0) this.pkEmoteStart(['roar', 'stomp', 'spin', 'rest'][e]);
  },
  pkEmoteStart(k) { this.emote = k; this.set('emote'); this.vx = this.vz = 0; if (k === 'roar') { this.roar(1.1); this.addRage(4); } },
  pkEmote(dt) {
    const t = this.st, k = this.emote, C = this.ctl; let done = false;
    approach2(this, 0, 0, 900 * dt);
    if (k === 'roar') { D(this, 'jaw', 1, 8, dt); D(this, 'lean', -0.28, 6, dt); D(this, 'head', 0.5, 6, dt); if (chance(0.3)) FX3.splash(this.x + rand(-80, 80), this.z + rand(-80, 80), 3, 0.6); done = t > 2.0; }
    else if (k === 'stomp') { const ph = Math.floor(t / 0.55); D(this, 'lean', t % 0.55 < 0.3 ? -0.2 : 0.3, 14, dt); D(this, 'jaw', 0.6, 6, dt);
      if (ph !== this.mem.sph && t % 0.55 > 0.3) { this.mem.sph = ph; const [fx, fz] = this.local(60, (ph % 2 ? 1 : -1) * this.rad * 0.5); FX3.splash(fx, fz, 50, 2); FX3.ring(fx, fz, this.rad * 2.4, 'rgba(220,240,255,0.7)'); Sound.play('boom', 1); if (this === F.me) Cam.shake(0.35); }
      done = t > 2.2; }
    else if (k === 'spin') { this.yaw += dt * TAU / 1.3; D(this, 'lean', 0.25, 8, dt); if (chance(0.7)) FX3.splash(this.x + rand(-1, 1) * this.rad, this.z + rand(-1, 1) * this.rad, 4, 1); done = t > 1.3; }
    else { D(this, 'lean', -0.38, 2, dt); D(this, 'jaw', 0.05, 2, dt); this.y = damp(this.y, -60, 1.5, dt); }
    const [ir, ifw] = C ? C.move() : [0, 0], any = C && (['punch', 'rocket', 'kick', 'weapon', 'grab', 'dash', 'ult', 'block'].some(b => C.hit(b)) || Math.hypot(ir, ifw) > 0.3);
    if (done || (any && (k !== 'roar' || t > 0.4))) { this.set('idle'); this.mem.sph = null; }
  },
  // wild monsters (no robot to fight) wander, roar and wreck the city
  wander(dt) {
    this.aiT -= dt;
    if (!this.wp || Math.hypot(this.wp.x - this.x, this.wp.z - this.z) < 220 || (this.wpT -= dt) <= 0) { this.wp = F.wanderPoint ? F.wanderPoint(this) : { x: A3.cx + rand(-700, 700), z: A3.cz + rand(-700, 700) }; this.wpT = rand(8, 14); }
    const want = yawTo(this.wp.x - this.x, this.wp.z - this.z); this.wanderYaw = want;
    this.yaw = turnTo(this.yaw, want, this.d3.turn * 0.7 * dt);
    const f = a3f(this.yaw), spd = this.d3.speed * (Math.abs(wrapA(want - this.yaw)) > 0.8 ? 0.3 : 0.95); approach2(this, f[0] * spd, f[1] * spd, 400 * dt);
    const sp = Math.hypot(this.vx, this.vz); this.walkD += sp * dt; this.a.walk += sp * dt * 0.03; this.stepFx();
    if (this.aiT <= 0) {
      this.aiT = rand(2.5, 5);
      const b = F.nearBuilding && F.nearBuilding(this, this.rad + 260);
      if (b) { this.yaw = yawTo(b.x - this.x, b.z - this.z); this.startMove(this.d3.moves[0]); } // take a swing at the nearest tower
      else if (chance(0.35)) this.roar(0.8);
    }
  },
});
