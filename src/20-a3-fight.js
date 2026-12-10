// ===================== 20 A3 FIGHT: the 3D battle director =====================
// A fight holds any number of robots (this computer's pilot, friends online, or computer helpers) and monsters.
Object.assign(RADIO, {
  flank: [['pilot', 'Hits from behind do extra damage! Keep circling it!']],
  beam: [['cmd', 'Beam incoming! Strafe sideways to outrun it, or block!']],
  edge: [['cmd', 'Stay inside the buoys, {P}! The water is too deep out there!']],
  supply3: [['cmd', 'Supply drop inbound! Walk to it and press E to grab it!']],
  pickup3: [['pilot', 'Now we are armed! J to swing it, K to throw it!']],
  sync3: [['pilot', 'We are fully in sync! Press Q for OVERDRIVE!']],
  ring: [['pilot', 'Shockwave! Dash THROUGH it with Space!']],
  round2: [['cmd', 'Second signal confirmed! Hold the line, {P}!']],
  double: [['cmd', 'TWO signals, {P}! Keep both of them in front of you!'], ['pilot', 'Two at once... TAB switches which one we are locked on to!']],
  onedown: [['pilot', 'One down! One to go!'], ['cmd', 'First target is down! Finish the other one!']],
  respawn: [['cmd', 'New drop pod away! Get back in there!']],
});
const PROP_SETS3 = { // [kind, angle (deg, 0 = toward the city), distance from arena center, turn]
  harbor: [['crane', -35, 1250, 0.4], ['warehouse', 140, 1300, 0.2], ['crane', 75, 1350, -0.8], ['skyscraper', -100, 1260, 0.2], ['highrise', 20, 1420, 0.5]],
  storm: [['tower', -40, 1200, 0], ['rig', 120, 1300, 0.5], ['tower', 60, 1250, 0], ['skyscraper', 168, 1250, 0.4], ['highrise', -110, 1350, 0.9]],
  fog: [['warehouse', -60, 1250, 0.6], ['lighthouse', 45, 1300, 0], ['wreck', 170, 1250, 1.2], ['highrise', -148, 1300, 0.1], ['skyscraper', 105, 1380, 0.3]],
  dusk: [['bridge', -20, 1350, 0.3], ['crane', 110, 1300, -0.5], ['wreck', -130, 1250, 0.4], ['skyscraper', 45, 1300, 0.6], ['highrise', -75, 1400, 0.2]],
  rift: [['wreck', -40, 1250, 0.8], ['rig', 100, 1300, 0.3], ['wreck', -150, 1200, -0.6], ['highrise', 30, 1300, 0.2], ['skyscraper', -95, 1380, 0.7]],
  dawn: [],
};
const PROP_R = { crane: 95, warehouse: 150, tower: 60, rig: 165, lighthouse: 75, bridge: 85, wreck: 170, skyscraper: 120, highrise: 115, spire: 110 };
const PROP_TALL = { skyscraper: 680, highrise: 430, spire: 1350 }; // how far a toppled tower reaches when it hits the water
Object.assign(PROP_NAMES, { skyscraper: 'SKYSCRAPER', highrise: 'OFFICE TOWER', spire: 'HARLAN SPIRE' });
function makeProp3(kind, angDeg, dist, rot) { const a = angDeg * Math.PI / 180; return { kind, x: A3.cx + Math.sin(a) * dist, z: A3.cz - Math.cos(a) * dist, yaw: rot + Math.PI / 2 - a, r: PROP_R[kind] || 100, hp: 100, fall: 0, fdir: 0, broken: false, shake: 0, cd: 0 }; }
function makeItem3(kind, x, z, yaw) { return Object.assign(makeItem(kind, x), { z, yaw: yaw === undefined ? rand(TAU) : yaw, y: 0 }); }
function newFight(stage, retry) { return (R3 && R3.on && typeof Fight3 !== 'undefined') ? new Fight3(stage, retry) : new Fight(stage, retry); }
// the finale's second monster (hard mode or co-op): the same partner on every retry of this run
function finalePartner() { const n = ACT2_START - 1; if (!(Run.partner >= 0 && Run.partner < n)) { Run.partner = Math.floor(rand(n)); if (Run.persist) Run.persist(); } return Run.partner; }

// ---------- a robot brain: steps out of red zones, blocks yellow ones, dashes through shockwaves, circles and punches ----------
// returns { w: Set of actions, mv: wanted world direction or null, cy: the camera yaw the move is relative to }
function mechBrain(M, sk = 1, fr = Game.frame, grab = true) {
  const K = M.tgt(), w = new Set(), react = sk >= 1 || (fr % 100) < sk * 100;
  if (!K) { if (M.wanderTo) { const dx = M.wanderTo.x - M.x, dz = M.wanderTo.z - M.z; if (Math.hypot(dx, dz) > 200) return { w, mv: [dx, dz], cy: M.yaw }; } return { w, mv: null, cy: M.yaw }; }
  const dx = K.x - M.x, dz = K.z - M.z, d = Math.hypot(dx, dz) || 1, gap = d - K.rad - M.rad, pad = M.rad + 40, cy = yawTo(dx, dz);
  let esc = null, urgent = false, block = false, through = null;
  if (react) {
    for (const dc of F.decals) { const a = dc.area || dc.fn(dc.K); if (!inArea(a, M.x, M.z, pad)) continue; const left = dc.dur - dc.t; if (dc.col === '#ff3344') { esc = areaEscape(a, M.x, M.z); urgent = urgent || left < 0.45; } else if (left < 0.3) block = true; }
    for (const h of F.hazards) if (!h.fired && Math.hypot(M.x - h.x, M.z - h.z) < h.r + pad) { esc = areaEscape({ s: 'circle', x: h.x, z: h.z }, M.x, M.z); urgent = urgent || h.warn - h.t < 0.5; }
    for (const m of F.marks) if (Math.hypot(M.x - m.x, M.z - m.z) < m.r + pad && m.life - m.t < 0.5) { if (m.col === '#ff3344') { esc = areaEscape({ s: 'circle', x: m.x, z: m.z }, M.x, M.z); urgent = true; } else block = true; }
    for (const wv of F.waves) if (wv.dmg > 0 && !(wv.hitSet && wv.hitSet.has(M)) && !(wv.delay > 0)) { const dd = Math.hypot(M.x - wv.x, M.z - wv.z) - wv.r; if (dd > 0 && dd < 170) { const L = Math.hypot(M.x - wv.x, M.z - wv.z) || 1; through = [-(M.x - wv.x) / L, -(M.z - wv.z) / L]; } }
    for (const p of F.projs) if (p.own === 'kaiju' && !(p.delay > 0) && Math.hypot(p.x - M.x, p.z - M.z) < 320 && p.kind !== 'glob') block = true;
    if (F.beam3) { const b = F.beam3; if (inArea({ s: 'rect', x: b.x, z: b.z, yaw: b.yaw, len: b.len, w: b.w }, M.x, M.z, M.rad + 60)) block = true; }
  }
  let mv = null;
  if (M.state === 'grabbed') { if (fr % 4 === 0) w.add('punch'); }
  else if (through) { mv = through; if (fr % 6 === 0) w.add('dash'); }
  else if (esc) { mv = esc; if (urgent && M.dashCd <= 0) w.add('dash'); }
  else if (block) w.add('block');
  else if (F.abyss) { if (gap > 90) mv = [dx / d, dz / d]; else if (fr % 9 < 2) w.add('punch'); if (M.sync >= 100) w.add('ult'); }
  else {
    const busy = K.state === 'move' && K.move && !['shove', 'pivot'].includes(K.move.id);
    if (M.sync >= 100 && fr % 7 === 0) w.add('ult');
    if (M.energy > 70 && (gap > 280 || K.y > 120) && fr % 9 === 0) w.add('weapon');
    const near = F.items.find(it => it.state === 'float' && itemDist3(it, M.x, M.z) - M.rad < 150);
    if (!M.held && grab && near && fr % 15 === 0) w.add('grab');
    else if (M.held && gap > 260 && fr % 40 === 0) w.add('rocket');
    else if (K.mem.shell || (K.state === 'stagger' && fr % 120 < 60)) { if (gap > 120) mv = [dx / d, dz / d]; else w.add('rocket'); }
    else if (K.y > 160 || K.y < -150) { mv = [-dz / d, dx / d]; }
    else if (gap > 110) mv = [dx / d, dz / d];
    else { if (fr % 9 < 2) w.add('punch'); if (busy && fr % 240 < 120) mv = [-dz / d, dx / d]; }
  }
  return { w, mv, cy };
}
function viewKey(f) { if (f.me && f.me.team === 'kaiju') f.banner('MONSTERS DO NOT HAVE COCKPITS!', '#ff9a6a', 1); else COCKPIT.toggle(); } // V
class Fight3 extends Fight {
  enter() {
    F = this; const def = this.def; this.is3 = true;
    World.init(def.env); P3.length = 0;
    this.time = 0; this.phase = 'intro'; this.it = 0;
    this.setupRoster(); this.setupMonsters(def);
    this.props = (PROP_SETS3[def.env] || []).map(p => makeProp3(...p));
    this.items = [makeItem3('ship', A3.cx - 560, A3.cz + 260, 0.3), makeItem3('container', A3.cx + 450, A3.cz + 430, -0.5)];
    this.supply = { t: rand(20, 26), heli: null }; this.saidCrash = false; this.saidPick = false; this.saidFlank = false; this.saidRing = false; this.koT = 0; this.waveLabel = null;
    if (Run.mode === 'rush') this.applyRush();
    for (const M of this.mechs) { M.set('drop'); M.y = 950; M.dropT = 0; M.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10 }); M.pose = P(M.tpose); }
    this.projs = []; this.hazards = []; this.waves = []; this.decals = []; this.marks = []; this.inks = []; this.pops = []; this.banners = []; this.radioQ = []; this.radioCur = null; this.beam = null; this.beam3 = null; this.abyss = null; this.pods = null;
    this.hitstop = 0; this.slow = 1; this.slowT = 0; this.ult = null; this.flashMeter = 0; this.roarT = 0;
    this.controlsLocked = true; this.paused = false; this.pauseSel = 0; this.outT = 0; this.result = null; this.saidLow = false; this.saidParry = false; this.sel = 0;
    this.nameCard = 0; this.hint = Run.stage === 0 || Save.data.showHints ? 1 : 0;
    this.camYaw = Math.PI / 2; this.edgeT = 0; this.saidEdge = false; this.view = null; this.finisher = null; this.moveList = false;
    this.training = Run.mode === 'training'; this.trainAtk = false; if (this.training) this.hint = 1;
    if (this.double) this.waveLabel = 'DOUBLE EVENT  ·  TWO SIGNALS';
    Cam.trauma = 0;
    Music.play(def.id === 'hadal' || this.double ? 'boss' : 'fight');
    if (this.retry) { this.it = 0.9; for (const M of this.mechs) M.dropT = 0.9; }
    this.knid = 0; for (const K of this.kaijus) K.nid = ++this.knid;
    COCKPIT.reset();
    if (typeof STORY3 !== 'undefined') STORY3.fightEnter(this);
  }
  // ---------------- who is fighting ----------------
  setupRoster() {
    const roster = Run.roster || [{ seat: 0, kind: 'mech', id: Run.mech, local: true, name: Run.pilot }];
    this.mechs = []; this.kaijus = []; this.players = []; this.mySeat = Run.mySeat || 0;
    const ms = roster.filter(r => r.kind === 'mech');
    ms.forEach((r, i) => {
      const M = new Mech3(r.id, r.local && Run.mode !== 'net' ? Run.mods : {}), side = (i - (ms.length - 1) / 2) * 280;
      M.x = A3.cx + side; M.z = A3.cz + 700 + Math.abs(side) * 0.3; M.seat = r.seat; M.name = r.name || 'PILOT'; M.isLocal = !!r.local; if (r.cols) M.cols = r.cols;
      M.ctl = r.local ? null : r.bot ? new BotCtl() : new NetCtl();
      this.mechs.push(M); this.players.push({ seat: r.seat, ent: M, name: M.name, local: M.isLocal, bot: !!r.bot });
    });
    roster.filter(r => r.kind === 'kaiju').forEach((r, i) => { // player monsters (in the city or online versus)
      const K = this.makePlayerKaiju(r.id, r.seat, r.local ? LocalCtl : r.bot ? null : new NetCtl(), r.name, r.bot);
      K.x = A3.cx + (i % 2 ? 420 : -420); K.z = A3.cz - 620 - Math.floor(i / 2) * 300; K.yaw = -Math.PI / 2; K.isLocal = !!r.local;
      this.kaijus.push(K); this.players.push({ seat: r.seat, ent: K, name: K.pilot, local: K.isLocal, bot: !!r.bot });
    });
    this.versus = this.kaijus.length > 0;
    this.mech = this.mechs.find(m => m.isLocal) || null; this.me = this.mech || this.kaijus.find(k => k.isLocal) || this.mechs[0] || this.kaijus[0];
  }
  makePlayerKaiju(id, seat, ctl, name, bot) {
    const def = BOSSES.find(b => b.id === id) || BOSSES[0], K = new Kaiju3(def, PK_DIFF);
    K.player = !bot; K.ctl = ctl; K.seat = seat; K.pilot = name || def.name; K.rage = 30; K.maxPoise = K.poise = def.poise * 1.6; // harder to stun than computer monsters
    return K;
  }
  setupMonsters(def) {
    if (this.versus) { this.kaiju = this.kaijus[0]; this.double = false; return; } // monsters are players this time
    const D = DIFF[Run.diff] || DIFF.pilot, n = this.mechs.length, K = new Kaiju3(def, D); this.kaijus.push(K);
    this.double = this.wantsDouble();
    if (this.double) { // two monsters at once: the second one is a little weaker so the pair stays fair
      const d2 = BOSSES[this.partnerIdx()], K2 = new Kaiju3(d2, Object.assign({}, D, { hp: D.hp * 0.55, dmg: D.dmg * 0.8, pace: D.pace * 1.2 }));
      K.diff = Object.assign({}, D, { dmg: D.dmg * 0.92 }); K.maxHp = K.hp = Math.round(K.maxHp * 0.88);
      K.x = A3.cx - 330; K.z = A3.cz - 720; K2.x = A3.cx + 480; K2.z = A3.cz - 460; K2.yaw = yawTo(A3.cx - K2.x, A3.cz + 700 - K2.z); this.kaijus.push(K2);
    }
    if (n > 1) for (const Q of this.kaijus) Q.maxHp = Q.hp = Math.round(Q.maxHp * (1 + 0.55 * (n - 1))); // more robots, tougher monsters
    this.kaiju = K;
  }
  wantsDouble() { if (Run.mode === 'net') return !!Run.netDouble; return Run.mode === 'story' && this.stage === ACT2_START - 1 && (Run.diff === 'legend' || !!Run.coop); }
  partnerIdx() { if (Run.mode === 'net') return Run.netPartner >= 0 ? Run.netPartner : (this.stage + 2) % BOSSES.length; return finalePartner(); }
  foesOf(e) { return e.team === 'mech' ? this.kaijus.filter(kaijuLive) : this.mechs.filter(mechLive); }
  focusK() { const M = this.mech, T = M && M.tgt(); if (T) return T; return this.kaijus.find(kaijuLive) || this.kaijus.find(k => k.state !== 'dead') || this.kaijus[0]; }
  bound(M) { // robots stay inside the buoys
    const ex = M.x - A3.cx, ez = M.z - A3.cz, ed = Math.hypot(ex, ez);
    if (ed > A3.R) { const ux = ex / ed, uz = ez / ed; M.x = A3.cx + ux * A3.R; M.z = A3.cz + uz * A3.R; const vn = M.vx * ux + M.vz * uz; if (vn > 0) { M.vx -= ux * vn; M.vz -= uz * vn; } if (M === this.mech) this.edgeT = 0.5; }
  }
  boundK(K) { const ex = K.x - A3.cx, ez = K.z - A3.cz, ed = Math.hypot(ex, ez), lim = A3.R + 260; if (ed > lim && K.y < 150) { K.x = A3.cx + ex / ed * lim; K.z = A3.cz + ez / ed * lim; } }
  itemBound(x, z, pad) { const e = Math.hypot(x - A3.cx, z - A3.cz), lim = A3.R - pad; return e > lim ? [A3.cx + (x - A3.cx) / e * lim, A3.cz + (z - A3.cz) / e * lim] : [x, z]; }
  projGone(p) { return Math.hypot(p.x - A3.cx, p.z - A3.cz) > A3.R + 1600 || p.y < -60; }
  // messages meant for one player (in online games every pilot sees their own)
  banner(t, col = '#fff', life = 1.2, seat) { if (seat !== undefined && seat !== this.mySeat) return; super.banner(t, col, life); }
  radio(key, who) { if (!this.mech || (who && who.seat !== undefined && who.seat !== this.mySeat)) return; super.radio(key); } // radio chatter is for robot pilots
  popup(t, x, y, z, col, size = 24) { this.pops.push({ t: String(t), x, y, z, col, size, life: 0.9 }); if (this.pops.length > 30) this.pops.shift(); }
  // ---------------- hits ----------------
  hitKaiju(sph, atk, skip) { // sph: attack sphere {x,y,z,r}; returns the impact point (with .K = the monster hit); skip: monsters already cut
    let any = null;
    for (const p of this.projs) if (p.kind === 'crawler' && !p.dead && !(p.delay > 0) && Math.hypot(p.x - sph.x, p.z - sph.z) < sph.r + p.r && sph.y < p.y + sph.r + 200) { p.dead = true; this.crawlerPop(p, atk.by); any = { x: p.x, y: p.y + 20, z: p.z }; }
    const team = atk.by && atk.by.team;
    for (const K of this.kaijus) {
      if (!kaijuLive(K) || K.team === team || K.state === 'held' || (skip && skip.has(K))) continue;
      for (const hb of K.hurtSpheres()) {
        const dx = hb.x - sph.x, dy = hb.y - sph.y, dz = hb.z - sph.z, d = Math.hypot(dx, dy, dz);
        if (d >= hb.r + sph.r) continue;
        const k = d > hb.r ? (d - hb.r) / d : 0, pt = { x: sph.x + dx * k, y: sph.y + dy * k, z: sph.z + dz * k, K };
        const r = K.takeHit(atk, pt);
        if (!r || r === 'immune') break;
        this.impact(pt, atk, K); const by = atk.by || this.mech; if (by && by.addSync) by.addSync(atk.kind === 'rocket' ? 7 : atk.kind === 'upper' ? 5 : 3);
        return pt;
      }
    }
    return any;
  }
  impact(pt, atk, K) {
    K = K || pt.K || this.kaiju; const pow = ({ rocket: 1.6, upper: 1.15, ult: 1.5, plasma: 1.2, swing: 1.3, thrown: 1.8, lance: 1.1, harpoon: 1.2, glaive: 1.0, crash: 1.4, slam: 1.5, kick: 1.3, dash: 1.3, counter: 1.7, throw: 1.9 })[atk.kind] || 0.8, dx = atk.dx || 0, dz = atk.dz || 0;
    const mine = !atk.by || atk.by === this.me || K === this.me;
    this.hitstop = Math.max(this.hitstop, (atk.breaker ? 0.16 : pow > 1.4 ? 0.11 : pow > 1 ? 0.075 : 0.05) * (mine ? 1 : 0.5));
    FX3.blood(pt.x, pt.y, pt.z, Math.round(8 * pow), K.def.blood, dx, dz);
    FX3.sparks(pt.x, pt.y, pt.z, Math.round(8 * pow), '#ffe6a0', 8, -dx, -dz);
    FX3.flash(pt.x, pt.y, pt.z, 70 * pow, '#ffffff', 0.12);
    Sound.play('hit', pow); Cam.shake(0.18 * pow * (mine ? 1 : 0.4)); if (mine) Cam.kick(0, -4 * pow);
    if (mine && R3 && R3.on) { if (pow >= 1.15) R3.ripple(pt.x, pt.y, pt.z, pow * 0.8); R3.punch(pow * 0.3, -pow * 1.8); if (atk.breaker || pow >= 1.6) R3.impactT = 0.09; } // heavy hits warp the air
    if (atk.breaker) { this.banner('BREAKER!', '#ffd23a'); FX3.shock(pt.x, pt.y, pt.z, 220, '#ffd23a'); }
  }
  shockArc(pt) { if (!pt) return; FX3.sparks(pt.x, pt.y, pt.z, 6, '#9ff', 10); const K = pt.K || this.kaiju; if (kaijuLive(K) && !(K.inv > 0) && chance(0.35)) { K.hp -= 3; this.popup('ZAP', pt.x + 20, pt.y + 60, pt.z, '#9ff', 18); if (K.hp <= 0) { K.hp = 0; K.die(); } } }
  crawlerPop(p, by) { FX3.blood(p.x, p.y + 20, p.z, 14, p.col); FX3.flash(p.x, p.y + 20, p.z, 60, p.col); Sound.play('hit', 0.5); const M = by || this.mech; if (M && M.addSync) M.addSync(3); }
  onPickup(M) { if (!this.saidPick && (!M || M === this.mech)) { this.saidPick = true; this.radio('pickup3'); } }
  onMechHit(r, atk, M) {
    M = M || this.mech; const mine = M === this.me; if (r === 'parry' && mine) Medals.add('parries'); const c = M.center(), sx = atk.sx === undefined ? M.x : atk.sx, sz = atk.sz === undefined ? M.z : atk.sz, L = Math.hypot(M.x - sx, M.z - sz) || 1, ux = (M.x - sx) / L, uz = (M.z - sz) / L;
    if (r === 'hit' || r === 'ko') { this.hitstop = Math.max(this.hitstop, mine ? 0.08 : 0.03); Cam.shake(mine ? 0.4 : 0.1); if (mine) Cam.kick(0, 10); FX3.sparks(c.x, c.y, c.z, 18, '#ffd27a', 10, ux, uz); FX3.debris(c.x, c.y, c.z, 4, M.cols.dark);
      if (!M.saidLow && M.hp < M.maxHp * 0.3) { M.saidLow = true; this.radio('lowhp', M); if (mine) Sound.play('alarm'); } else if (chance(0.15)) this.radio('ouch', M); }
    const f = a3f(M.yaw);
    if (r === 'block') { this.hitstop = Math.max(this.hitstop, mine ? 0.04 : 0.02); if (mine) Cam.shake(0.15); FX3.sparks(c.x + f[0] * 70, c.y - 20, c.z + f[1] * 70, 10, '#cfe8ff', 8, f[0], f[1]); }
    if (r === 'parry') { this.hitstop = mine ? 0.14 : Math.max(this.hitstop, 0.05); const px = c.x + f[0] * 80, pz = c.z + f[1] * 80; FX3.flash(px, c.y - 20, pz, 180, '#7ff', 0.25); FX3.shock(px, c.y - 20, pz, 160, '#7ff'); if (mine) CFX.mine(() => { CFX.impact(1); CFX.zoom(0.6, 0.25); CFX.speed(0.3, { col: '#7ff' }); }); if (!M.saidParry) { M.saidParry = true; this.radio('parry', M); } }
    if (r === 'grab') { this.banner('MASH TO BREAK FREE!', '#ff6a6a', 1.2, M.seat); this.radio('grab', M); }
  }
  onSyncFull(M) { M = M || this.mech; this.banner('SYNC 100%', '#7ff', 1.2, M.seat); this.radio('sync3', M); if (M === this.me) Sound.play('ultStart'); }
  onPhase(p, K) {
    this.radio(p >= 3 ? 'phase3' : 'phase2'); Music.intensity = p - 1; World.flash = 0.5; K = K || this.kaiju;
    if (p >= 3 && K && !this.storyPhase) { CFX.slam({ title: 'FINAL FURY', tag: K.name, sub: EPITHET[K.def.id] || 'IT WILL NOT GO QUIETLY', col: K.def.blood || '#ff5a5a', side: 'right', dur: 1.6, freeze: 0.6, y: H * 0.24 }); CFX.speed(0.7, { col: '#ff3a3a' }); }
    else { this.banner((this.kaijus.length > 1 && K ? K.name + ': ' : '') + (p >= 3 ? 'FINAL FURY' : 'ENRAGED'), '#ff5a5a'); CFX.zoom(0.7, 0.4); CFX.speed(0.45, { col: '#ff3a3a' }); }
    if (this.storyPhase) this.storyPhase(p, K);
  }
  onKaijuDead(K) {
    K = K || this.kaiju; if (this.finisher && this.finisher.K === K) this.finisher = null;
    if (this.ult && this.ult.K === K) this.ult.K = null;
    const left = this.kaijus.filter(k => k !== K && k.state !== 'dead' && !k.gone);
    if (left.length) { // one of two down: the fight goes on
      const c = K.aimPoint(); FX3.shock(c.x, c.y, c.z, 600, K.def.blood); World.flash = Math.max(World.flash, 0.6); this.slow = 0.4; this.slowT = 0.9;
      this.banner(K.name + ' DOWN! ONE LEFT!', '#7ff', 2.4); this.radio('onedown'); Sound.play('ultStart'); CFX.impact(2); CFX.zoom(0.8, 0.4);
      for (const M of this.mechs) if (mechLive(M)) { M.hp = Math.min(M.maxHp, M.hp + M.maxHp * 0.25); this.popup('+25% HULL', M.x, M.y + 420, M.z, '#3fe08a', 30); } // a breather before round two
      this.decals = this.decals.filter(d => d.K !== K); this.hazards = this.hazards.filter(h => h.by !== K); this.waves = this.waves.filter(w => w.by !== K); this.inks = (this.inks || []).filter(c => c.by !== K);
      for (const M of this.mechs) if (M.lock === K) M.lock = null;
      return;
    }
    for (const M of this.mechs) if (M.hp <= 0) { M.hp = 1; M.set('idle'); M.y = 0; }
    const c = K.aimPoint(), quiet = this.quietKO; this.quietKO = false;
    this.phase = 'won'; this.outT = 0; this.koT = 2.6; this.controlsLocked = true; this.beam3 = null; this.abyss = null; this.lastK = K;
    if (!quiet) { World.flash = 0.9; FX3.shock(c.x, c.y, c.z, 700, K.def.blood); this.slow = 0.3; this.slowT = 1.6; }
    this.projs = this.projs.filter(p => p.own === 'mech'); this.hazards = []; this.waves = []; this.decals = []; this.marks = []; this.inks = [];
    if (!quiet) { CFX.impact(3); CFX.slam({ title: 'NEUTRALIZED', tag: K.name + '  DOWN', sub: 'THREAT ELIMINATED', col: '#77ffff', side: 'right', dur: 2.4, freeze: 0.8 }); this.radio('win'); }
    Music.play('victory'); Medals.onWin(this);
    Run.time += this.time;
  }
  startUlt(M) {
    M = M || this.mech; const K = M.tgt();
    M.dropHeld(); M.sync = 0; M.set('ult'); M.ultHits = 0; M.yaw = M.kYaw();
    if (K) { K.move = null; K.mem.m = {}; K.mem.shell = false; K.set('ultstun'); K.tele = 0; K.warn = null; if (K.grabbed) { const G = K.grabbed; K.grabbed = null; if (G.state === 'grabbed') { G.grabber = null; G.set('idle'); } } }
    this.ult = { t: 0, side: pick([-1, 1]), M, K }; if (this.abyss && this.abyss.K === K) this.abyss = null; if (this.beam3 && this.beam3.K === K) this.beam3 = null;
    this.slow = 0.35; this.slowT = 0.5; this.decals = this.decals.filter(d => d.K !== K);
    CFX.slam({ title: M.d.ult, tag: 'OVERDRIVE', sub: M.d.name, col: M.cols.glow, side: 'left', small: true, dur: 1.25, quiet: true, y: H * 0.24 }); CFX.speed(0.6, { col: M.cols.glow }); Sound.play('ultStart'); World.flash = 0.4; this.hazards = this.hazards.filter(h => h.by && h.by !== K); this.waves = this.waves.filter(w => w.by && w.by !== K);
  }
  ultHit(dmg, kb, label, quiet) {
    const U = this.ult, K = U && U.K; if (!kaijuLive(K)) return;
    const M = U.M, c = K.aimPoint(), f = a3f(M.yaw), pt = { x: c.x - f[0] * 60, y: c.y + rand(-60, 60), z: c.z - f[1] * 60 };
    K.takeHit({ dmg, kb, poise: 0, dx: f[0], dz: f[1], kind: 'ult', by: M }, pt);
    this.impact(pt, { kind: quiet ? 'punch' : 'ult', dx: f[0], dz: f[1], by: M }, K);
    if (label) { this.banner(label, M.cols.glow); this.hitstop = 0.14; if (M === this.me) Cam.shake(0.7); CFX.impact(label === 'FINISH' ? 3 : 2); CFX.zoom(0.9, 0.3); CFX.speed(0.3, { col: M.cols.glow }); }
  }
  endUlt(M) { const U = this.ult; this.ult = null; const K = U && U.K; if (K && K.state === 'ultstun') { K.set('stagger'); K.stunT = 0.7; } }
  mark(x, z, r, col, life) { this.marks.push({ x, z, r, col, t: 0, life }); }
  spawnRing(x, z, o = {}) { this.waves.push(Object.assign({ x, z, r: 50, spd: 640, w: 45, rMax: 1800, dmg: 12, kb: 340, col: '#ffffff', hit: false, t: 0, delay: 0, hitSet: new Set() }, o)); if (!this.saidRing && (o.dmg === undefined || o.dmg > 0)) { this.saidRing = true; this.radio('ring'); } }
  // ---------------- update ----------------
  openPause() { this.paused = true; this.pauseSel = 0; Sound.play('ui', 1); }
  updateOptsMenu() {
    const o = this.pauseOpts(), n = o.length;
    if (hit('navUp')) { this.pauseSel = (this.pauseSel + n - 1) % n; Sound.play('ui'); }
    if (hit('navDown')) { this.pauseSel = (this.pauseSel + 1) % n; Sound.play('ui'); }
    const r = o[this.pauseSel]; if (r && r[2]) { if (hit('navLeft')) r[2](-1); if (hit('navRight')) r[2](1); }
    const c = this.menuClick(o.map((x, i) => [W / 2, 250 + i * 50])); if (c >= 0) this.pauseSel = c;
    if (hit('pause') && !hit('confirm')) { this.paused = false; return; }
    if (hit('confirm') || c >= 0) { Sound.play('confirm'); o[this.pauseSel][1](); }
  }
  updatePause() { if (this.pauseOpts) this.updateOptsMenu(); else super.updatePause(); }
  checkEnd() { // every robot down: the fight is lost
    if (this.phase === 'fight' && this.mechs.length && this.mechs.every(M => M.state === 'ko' || M.gone)) { this.phase = 'lost'; this.outT = 0; this.slow = 0.35; this.slowT = 1.5; this.controlsLocked = true; this.radio('lose'); this.banner('HULL CRITICAL', '#ff4a4a', 3); Music.stop(); this.hazards = []; this.waves = []; this.decals = []; this.beam3 = null; this.abyss = null; }
  }
  update(rdt) {
    if (this.paused) { this.updatePause(); if (!this.net) return; }           // online games keep running behind the menu
    else if (hit('pause') && this.phase === 'fight' && !this.chatting) { this.openPause(); if (!this.net) return; }
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.slow = 1; }
    World.update(rdt);
    for (const b of this.banners) b.life -= rdt; this.banners = this.banners.filter(b => b.life > 0);
    this.updateRadio(rdt);
    Cam.update(rdt, Cam.x, 1);
    if (this.hitstop > 0) { this.hitstop -= rdt; return; }
    const dt = rdt * this.slow;
    for (const E of this.mechs.concat(this.kaijus)) { if (E.ctl && E.ctl.step) E.ctl.step(); if (E.cineCtl) E.cineCtl.step(); } // friends' / bots' buttons for this step
    if (this.bots) this.bots(dt);
    updateP3(dt);
    if (this.phase === 'intro') this.updateIntro(dt);
    if (this.phase === 'fight') { this.time += dt; if (Input.pressed.has('KeyH') && !this.chatting) this.hint = this.hint ? 0 : 1; if (this.edgeT > 0 && !this.saidEdge) { this.saidEdge = true; this.radio('edge'); } }
    if (hit3('view') && !this.chatting && !this.paused) viewKey(this);
    this.edgeT = Math.max(0, this.edgeT - dt);
    for (const M of this.mechs) { if (M.gone) continue; if (M.state === 'drop') this.updateDrop(M, dt); else M.update(dt); }
    for (const K of this.kaijus) if (K.state !== 'hidden' && !K.gone) K.update(dt);
    this.updateProjs(dt); this.updateHazards(dt); this.updateWaves(dt); this.updateDecals(dt); this.updateEnv3(dt);
    for (const p of this.pops) { p.life -= dt; p.y += 70 * dt; } this.pops = this.pops.filter(p => p.life > 0);
    this.flashMeter -= rdt; this.roarT -= dt; if (this.koT > 0) this.koT -= rdt; if (this.ult) this.ult.t += dt;
    this.updateRespawns(dt); this.checkEnd(); if (this.updateMode) this.updateMode(dt, rdt);
    if (this.phase === 'won' || this.phase === 'lost') this.updateOutro(rdt);
    if (this.finisher && (!this.finisher.K || (this.finisher.K.state !== 'held' && this.finisher.K.state !== 'thrown'))) this.finisher = null;
    if (this.training && this.phase === 'fight') { // practice: endless hull, the monster only fights back when you ask (T)
      const K = this.kaijus[0]; for (const M of this.mechs) M.hp = M.maxHp;
      if (Input.pressed.has('KeyT')) { this.trainAtk = !this.trainAtk; this.banner('MONSTER ATTACKS ' + (this.trainAtk ? 'ON' : 'OFF'), '#7ff'); }
      if (!this.trainAtk && K.state === 'idle') K.aiT = Math.max(K.aiT, 0.5);
      if (K.hp < K.maxHp * 0.1 && K.state === 'idle') { K.hp = K.maxHp; this.popup('RESET', K.x, 420, K.z, '#7ff', 30); }
    }
    if (this.cine) { this.cine.step(rdt); if (this.cine && this.cine.done) this.cine = null; } // a story scene is running
    this.kaiju = this.focusK();
    this.updateCamYaw(rdt);
  }
  updateCamYaw(rdt) { // the camera turns to keep your target in front of you — movement keys are relative to it
    const me = this.me; if (!me) return;
    this.camYaw += this.lookInput(rdt);
    if (me.team === 'kaiju') { // monster: lock-on frames the robot, otherwise the camera swings in behind you as you walk
      const T = me.lockOn && mechLive(me.tgt) ? me.tgt : null;
      if (T) { this.camYaw += wrapA(yawTo(T.x - me.x, T.z - me.z) - this.camYaw) * (1 - Math.exp(-3 * rdt)); return; }
      if (me.state === 'idle' && Math.hypot(me.vx, me.vz) > 60 && Math.abs(wrapA(me.yaw - this.camYaw)) < 1.2 && !this.looking) this.camYaw += wrapA(me.yaw - this.camYaw) * (1 - Math.exp(-1.4 * rdt));
      return;
    }
    const M = me, K = M.tgt();
    if (!K) { if ((M.state === 'walk' || M.state === 'dash') && Math.abs(wrapA(M.yaw - this.camYaw)) < 1.2 && !this.looking) this.camYaw += wrapA(M.yaw - this.camYaw) * (1 - Math.exp(-1.6 * rdt)); return; }
    const want = yawTo(K.x - M.x, K.z - M.z), close = Math.hypot(K.x - M.x, K.z - M.z) < K.rad + M.rad + 90; this.camYaw += wrapA(want - this.camYaw) * (1 - Math.exp(-(close ? 2.2 : 4.5) * rdt));
  }
  lookInput(rdt) { // turning the camera yourself: arrow keys (city / monster) or the mouse when it is captured
    let d = 0; this.looking = false;
    if (this.arrowCam) { const k = (Input.down.has('ArrowRight') ? 1 : 0) - (Input.down.has('ArrowLeft') ? 1 : 0); if (k) { d -= k * 2.2 * rdt; this.looking = true; } }
    if (MouseLook.dx) { d -= MouseLook.dx * 0.0042; MouseLook.dx = 0; this.looking = true; this.lookT = 0.8; }
    if (this.lookT > 0) { this.lookT -= rdt; this.looking = true; }
    return d;
  }
  bots(dt) { // computer-controlled robots (helpers, or the city's defense force)
    for (const M of this.mechs) if (M.ctl instanceof BotCtl && !M.gone) { const b = mechBrain(M, M.botSkill || 0.8, Game.frame + M.seat * 17); M.ctl.set(b.w, b.mv ? stickFor(b.cy, b.mv[0], b.mv[1]) : [0, 0], b.cy); }
  }
  updateDrop(M, dt) { // a robot falling out of the sky on its jets, then splashing down
    M.dropT = (M.dropT || 0) + dt; M.st += dt;
    if (M.dropT < 1.6) { const u = clamp((M.dropT - 0.2) / 1.4, 0, 1); M.y = 950 * (1 - easeIn(u)); M.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10, lean: 0 }); for (const k in POSE0) M.pose[k] = damp(M.pose[k], M.tpose[k], 10, dt); if (chance(0.6)) FX3.embers(M.x, M.y + 40, M.z, 1, M.cols.glow); return; }
    M.y = 0; M.set('idle'); M.inv = 1; M.pose = P({ crouch: 80, lean: 0.35, aN: 1.2, eN: 0.6, aF: 1.4, eF: 0.4 }); CFX.forSeat(M, () => { CFX.impact(1); CFX.zoom(0.6, 0.3); });
    if (this.phase === 'intro' && !this.chapter && M === this.mech && !this.slamM) { this.slamM = true; slamMech(M, { freeze: 0.6, dur: 1.5 }); } FX3.splash(M.x, M.z, 110, 2.6); FX3.shock(M.x, 64, M.z, 320, '#cfe8ff'); Sound.play('boom', 1.4); Sound.play('splash', 2.6); Cam.shake(M === this.me ? 0.9 : 0.25);
  }
  updateRespawns(dt) { // online co-op: a knocked-out robot drops back in while a teammate is still standing
    if (this.mechs.length < 2 || this.phase !== 'fight' || this.training) return;
    for (const M of this.mechs) {
      if (M.state !== 'ko' || M.gone) { M.respawnT = 0; continue; }
      M.respawnT += dt; const mate = this.mechs.find(o => o !== M && mechLive(o));
      if (M.respawnT > 9 && mate) this.respawnMech(M, mate.x + rand(-300, 300), mate.z + rand(-300, 300));
    }
  }
  respawnMech(M, x, z) {
    [x, z] = this.itemBound(x, z, 150); M.x = x; M.z = z; M.vx = M.vz = 0; M.hp = Math.max(M.hp, M.maxHp * 0.6); M.sync = 0; M.energy = 60; M.respawnT = 0; M.grabber = null; M.held = null; M.lock = null;
    M.set('drop'); M.y = 950; M.dropT = 0; this.banner('BACK IN THE FIGHT!', '#7ff', 1.6, M.seat); this.radio('respawn', M);
  }
  updateIntro(dt) {
    this.it += dt; const ks = this.kaijus;
    if (hit('confirm') && this.it > 0.3 && this.it < 6.5) { this.it = Math.max(this.it, 6.5); for (const M of this.mechs) if (M.state === 'drop') { M.y = 0; M.set('idle'); } for (const K of ks) if (K.state === 'hidden' || K.state === 'emerge') { K.set('idle'); K.y = 0; K.aiT = 1.2; K.mem.e0 = K.mem.e1 = 0; } }
    ks.forEach((K, i) => { if (this.it > 2.4 + i * 0.8 && K.state === 'hidden') { K.set('emerge'); this.nameCard = 0; } });
    for (const K of ks) if (K.state === 'emerge' && K.st > 2.2 && !K.slammed) { K.slammed = true; slamMonster(K, this.waveLabel ? { tag: this.waveLabel } : {}); }
    if (ks.every(K => K.state !== 'hidden' && K.state !== 'emerge') && this.it > 2.5) { this.phase = 'fight'; this.controlsLocked = false; this.banner('ENGAGE!', '#ffd23a', 1.3); Sound.play('confirm'); this.radio(this.double ? 'double' : 'start'); }
  }
  updateOutro(rdt) {
    if (this.storyOutro && this.storyOutro(rdt)) return;
    this.outT += rdt; const M = this.mech;
    if (this.phase === 'won') {
      if (this.outT > 1.8) for (const m of this.mechs) if (m.state !== 'win' && m.state !== 'ko' && !m.gone) m.set('win');
      if (this.outT > 4.2) { this.result = this.result || this.grade(); if (hit('confirm') || (Input.mouse.click && this.outT > 4.6)) { Sound.play('confirm'); this.afterWin(); } }
    } else {
      if (this.outT > 1.2 && !this.pods && M) { const c = M.center(), r = [Math.sin(M.yaw), Math.cos(M.yaw)]; FX3.embers(c.x, c.y + 80, c.z, 30, '#ffb347'); this.pods = [-1, 1].map(s => ({ x: c.x, y: c.y + 80, z: c.z, vx: r[0] * s * 90, vy: 620, vz: r[1] * s * 90 })); Sound.play('dashSfx'); }
      if (this.pods) for (const p of this.pods) { p.vy -= 300 * rdt; p.x += p.vx * rdt; p.y += p.vy * rdt; p.z += p.vz * rdt; if (chance(0.5)) FX3.smoke(p.x, p.y - 10, p.z, 1, 'rgba(200,200,210,0.4)', 0.5); }
      if (this.outT > 3.6) this.lostMenu();
    }
  }
  afterWin() { Run.afterWin(this); }
  lostMenu() {
    const opts = this.lostOpts();
    if (hit('navUp')) { this.sel = (this.sel + opts.length - 1) % opts.length; Sound.play('ui'); }
    if (hit('navDown')) { this.sel = (this.sel + 1) % opts.length; Sound.play('ui'); }
    const pick2 = this.menuClick(opts.map((o, i) => [W / 2, 470 + i * 56])); if (pick2 >= 0) this.sel = pick2;
    if (hit('confirm') || pick2 >= 0) { Sound.play('confirm'); opts[this.sel][1](); }
  }
  // ---------------- projectiles ----------------
  projHitMech(p, M) {
    const K = p.by && p.by.diff ? p.by : this.kaiju, L = Math.hypot(p.vx, p.vz), sx = L > 1 ? p.x - p.vx / L * 80 : K.x, sz = L > 1 ? p.z - p.vz / L * 80 : K.z;
    const r = M.receive({ dmg: p.dmg * K.diff.dmg, kb: p.kb, blockable: p.blockable, sx, sz, down: p.down, stun: 0.35 });
    if (r === 'miss') return;
    if (p.by && p.by.player && r !== 'block') p.by.addRage(p.dmg * 0.7); // a player monster's spit and lightning fill its rage too
    p.dead = true; this.onMechHit(r, { sx, sz }, M); if (p.kind === 'crawler') this.crawlerPop(p, M); FX3.flash(p.x, p.y, p.z, 60, p.col);
    if (r === 'parry' && p.kind === 'orb') { const c = K.aimPoint(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, D3 = Math.hypot(dx, dy, dz) || 1; p.dead = false; p.own = 'mech'; p.by = M; p.tgtK = K; p.home = 0; p.vx = dx / D3 * 1100; p.vy = dy / D3 * 1100; p.vz = dz / D3 * 1100; p.dmg *= 2; p.poise = 30; p.kb = 150; p.life = 2; this.banner('DEFLECT!', '#7ff', 1.2, M.seat); }
  }
  lanceHit(p) { // a beam: hits the first monster along its line (and cuts through buildings in the city)
    const a = { x: p.x0, y: p.y0, z: p.z0 }, b = { x: p.x0 + p.dx * p.len, y: p.y0 + p.dy * p.len, z: p.z0 + p.dz * p.len };
    for (const c of this.projs) if (c.kind === 'crawler' && !c.dead && !(c.delay > 0) && seg3Dist(c, a, b) < c.r + p.r) { c.dead = true; this.crawlerPop(c, p.by); }
    let best = null;
    for (const K of this.kaijus) { if (!kaijuLive(K) || K.state === 'held') continue; for (const h of K.hurtSpheres()) { if (seg3Dist(h, a, b) < h.r + p.r) { const along = (h.x - a.x) * p.dx + (h.y - a.y) * p.dy + (h.z - a.z) * p.dz; if (!best || along < best.along) best = { h, along, K }; } } }
    if (this.lanceWorld) this.lanceWorld(p, a, b, best ? best.along : p.len);
    if (!best) return;
    const L = Math.max(0, best.along - best.h.r * 0.6), pt = { x: a.x + p.dx * L, y: a.y + p.dy * L, z: a.z + p.dz * L, K: best.K }; p.len = L;
    const r = best.K.takeHit({ dmg: p.dmg, kb: p.kb, poise: p.poise, dx: p.dx, dz: p.dz, kind: 'lance', by: p.by }, pt);
    if (r && r !== 'immune') { this.impact(pt, { kind: 'lance', dx: p.dx, dz: p.dz, by: p.by }, best.K); if (p.by && p.by.addSync) p.by.addSync(2); }
  }
  harpoonPull(p, pt) { // the harpoon bites: a short stagger, and the monster is reeled in toward the robot that fired it
    const K = pt.K, M = p.by; FX3.sparks(pt.x, pt.y, pt.z, 16, p.col, 12); FX3.flash(pt.x, pt.y, pt.z, 120, p.col); Sound.play('clang', 1.1); Sound.play('servo');
    if (!M || !kaijuLive(K) || K.inv > 0 || ['ultstun', 'phase', 'emerge', 'cine', 'grab', 'held'].includes(K.state)) return;
    const dx = M.x - K.x, dz = M.z - K.z, d = Math.hypot(dx, dz) || 1, gap = d - K.rad - M.rad;
    if (K.state !== 'stagger') K.stagger(0.55);
    if (gap > 60) { const sp = Math.min(1100, gap * 1.9); K.vx = dx / d * sp; K.vz = dz / d * sp; }
    this.banner('HOOKED!', p.col, 0.9, M.seat); CFX.forSeat(M, () => CFX.zoom(0.5, 0.25)); // (the banner only shows on that pilot's screen)
  }
  glaiveStep(p, dt) { // a thrown glaive flies out to its range, then homes back to the thrower; it cuts each monster once per leg
    const M = p.by;
    if (!p.back) { p.gone += Math.hypot(p.vx, p.vy, p.vz) * dt; if (p.gone >= p.out) { p.back = 1; p.hitSet = null; Sound.play('whoosh', 0.8); } }
    else { if (!M || M.gone) { p.dead = true; return; } const dx = M.x - p.x, dy = M.y + 270 * M.d.scale - p.y, dz = M.z - p.z, d = Math.hypot(dx, dy, dz) || 1; if (d < 120) { p.dead = true; FX3.flash(p.x, p.y, p.z, 70, p.col); Sound.play('clang', 0.5); return; } p.vx = dx / d * 2000; p.vy = dy / d * 2000; p.vz = dz / d * 2000; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (chance(0.7)) FX3.puff(p.x, p.y, p.z, p.col, 10, 0.2);
    const hs = p.hitSet || (p.hitSet = new Set()), hl = Math.hypot(p.vx, p.vz) || 1, sph = { x: p.x, y: p.y, z: p.z, r: p.r }, atk = { dmg: p.dmg, kb: p.kb, poise: p.poise, dx: p.vx / hl, dz: p.vz / hl, kind: 'glaive', by: M };
    const pt = this.hitKaiju(sph, atk, hs);
    if (pt && pt.K) { hs.add(pt.K); FX3.sparks(pt.x, pt.y, pt.z, 14, p.col, 12); if (M && M.addSync) M.addSync(2); }
    else if (!pt && this.hitWorld && !(p.wT > 0) && this.hitWorld(sph, atk)) p.wT = 0.3;
    if (p.wT > 0) p.wT -= dt;
  }
  updateProjs(dt) {
    const wt = World.t;
    for (const p of this.projs) {
      if (p.dead) continue;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt; if (p.life <= 0) { p.dead = true; if (p.item) p.item.state = 'gone'; continue; }
      if (p.kind === 'lance') { if (!p.done) { p.done = 1; if (!p.fx) this.lanceHit(p); } continue; }
      if (p.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; continue; } // a pure effect (an overdrive's light show): it moves, it hits nothing
      if (p.kind === 'glaive') { this.glaiveStep(p, dt); continue; }
      if (p.g) p.vy += p.g * dt;
      if (p.home && p.own === 'mech') { let T = p.tgtK; if (!kaijuLive(T)) T = p.tgtK = nearestOf(this.kaijus.filter(kaijuLive), p.x, p.z, 2400);
        if (T) { const c = T.aimPoint(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 1, sp = Math.min(1100, Math.hypot(p.vx, p.vy, p.vz) + 600 * dt), k = Math.min(1, (p.life < 2.7 ? 5 : 1) * dt); let nx = p.vx / sp + (dx / d - p.vx / sp) * k, ny = p.vy / sp + (dy / d - p.vy / sp) * k, nz = p.vz / sp + (dz / d - p.vz / sp) * k; const n = Math.hypot(nx, ny, nz) || 1; p.vx = nx / n * sp; p.vy = ny / n * sp; p.vz = nz / n * sp; } }
      if (p.home && p.own === 'kaiju' && mechLive(p.tgt)) { const c = p.tgt.center(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 1, sp = p.spd || 640, k = Math.min(1, p.home * dt); let nx = p.vx / sp + (dx / d - p.vx / sp) * k, ny = p.vy / sp + (dy / d - p.vy / sp) * k, nz = p.vz / sp + (dz / d - p.vz / sp) * k; const n = Math.hypot(nx, ny, nz) || 1; p.vx = nx / n * sp; p.vy = ny / n * sp; p.vz = nz / n * sp; }
      if (p.kind === 'crawler') { if (!mechLive(p.tgt)) p.tgt = nearestOf(this.mechs.filter(mechLive), p.x, p.z); const T = p.tgt; if (T) { const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz) || 1; p.vx = dx / d * p.spd; p.vz = dz / d * p.spd; p.yaw = yawTo(dx, dz); } else { p.vx *= 0.95; p.vz *= 0.95; } p.vy = 0; p.y = seaY3(p.x, p.z, wt) + 4; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.spin) p.rot += p.spin * dt;
      const sy = seaY3(p.x, p.z, wt);
      if (p.kind === 'thrown' && p.vy < 0 && p.y < sy + 10) { p.dead = true; const it = p.item; it.state = 'float'; [it.x, it.z] = this.itemBound(p.x, p.z, 120); it.y = 0; FX3.splash(p.x, p.z, 60, 2); Sound.play('splash', 2); continue; }
      if (p.kind === 'missile' && chance(0.7)) FX3.smoke(p.x, p.y, p.z, 1, 'rgba(160,160,170,0.35)', 0.35);
      if ((p.kind === 'plasma' || p.kind === 'orb' || p.kind === 'dart') && chance(0.6)) FX3.puff(p.x, p.y, p.z, p.col, p.kind === 'dart' ? 6 : 14, 0.22);
      if (this.projGone(p)) { p.dead = true; if (p.item) p.item.state = 'gone'; continue; }
      if (p.kind === 'glob' && p.vy < 0 && p.y < sy) { p.dead = true; FX3.splash(p.x, p.z, 12, 0.8); FX3.ring(p.x, p.z, p.splashR || 60, hexA(p.col, 0.7)); Sound.play('splash', 0.5); if (p.splashR) for (const M of this.mechs) if (mechLive(M) && Math.hypot(M.x - p.x, M.z - p.z) < p.splashR + M.rad) { p.dead = false; this.projHitMech(p, M); p.dead = true; } if (this.areaWorld) this.areaWorld({ s: 'circle', x: p.x, z: p.z, r: p.splashR || 60 }, { dmg: p.dmg }, p.by); continue; }
      if (p.own === 'mech') {
        const hl = (Math.hypot(p.vx, p.vz) || 1) * (p.pull ? -1 : 1), atk = { dmg: p.dmg, kb: p.kb, poise: p.poise, dx: p.vx / hl, dz: p.vz / hl, kind: p.kind, breaker: p.breaker, by: p.by }; // a harpoon knocks its target TOWARD the shooter
        let pt = this.hitKaiju({ x: p.x, y: p.y, z: p.z, r: p.r }, atk);
        if (!pt && this.hitWorld) { const w = this.hitWorld({ x: p.x, y: p.y, z: p.z, r: p.r }, atk); if (w) pt = w; }
        if (pt) { p.dead = true; if (pt.K && p.by && p.by.addSync) p.by.addSync(2);
          if (p.kind === 'missile') { FX3.flash(p.x, p.y, p.z, 80, '#ffb347'); FX3.smoke(p.x, p.y, p.z, 3); Sound.play('boom', 0.4); }
          if (p.kind === 'plasma') { FX3.shock(p.x, p.y, p.z, 160, p.col); FX3.sparks(p.x, p.y, p.z, 20, p.col, 12); }
          if (p.kind === 'orb') { FX3.shock(p.x, p.y, p.z, 140, p.col); }
          if (p.kind === 'harpoon' && pt.K) this.harpoonPull(p, pt);
          if (p.kind === 'thrown') { const it = p.item; it.state = 'gone'; this.items = this.items.filter(x => x !== it); FX3.debris(p.x, p.y, p.z, 22, it.col); FX3.debris(p.x, p.y, p.z, 10, '#2a2f38'); FX3.smoke(p.x, p.y, p.z, 8, 'rgba(60,60,66,0.6)', 1.3); Sound.play('boom', 1.2); this.banner(it.name + ' SMASH!', '#ffd23a'); } }
      } else {
        for (const M of this.mechs) if (Math.hypot(p.x - M.x, p.z - M.z) < p.r + M.rad && p.y > M.y - p.r && p.y < M.y + M.hgt + p.r) { this.projHitMech(p, M); if (p.dead) break; }
        if (!p.dead && this.hitWorld && p.kind !== 'crawler' && this.hitWorld({ x: p.x, y: p.y, z: p.z, r: p.r }, { dmg: p.dmg * 0.6, by: p.by })) { p.dead = true; FX3.flash(p.x, p.y, p.z, 60, p.col); }
      }
    }
    this.projs = this.projs.filter(p => !p.dead);
  }
  updateHazards(dt) {
    for (const h of this.hazards) {
      h.t += dt;
      if (!h.fired && h.kind === 'tentacle' && chance(0.3)) FX3.splash(h.x + rand(-30, 30), h.z + rand(-30, 30), 1, 0.4);
      if (!h.fired && h.t >= h.warn) {
        h.fired = true; h.ft = 0; const K = h.by || this.kaiju;
        if (h.kind === 'strike') { Sound.play('zap'); Sound.play('thunder', 1); World.flash = Math.max(World.flash, 0.7); FX3.flash(h.x, 120, h.z, 170, '#cff'); FX3.splash(h.x, h.z, 30, 1.4); FX3.sparks(h.x, 80, h.z, 16, '#cff', 10); }
        if (h.kind === 'tentacle') { FX3.splash(h.x, h.z, 40, 1.8); Sound.play('splash', 1.6); Sound.play('growl', 0.7); }
        if (h.dmg > 0) for (const M of this.mechs) if (M.team !== (K && K.team) && Math.hypot(M.x - h.x, M.z - h.z) < h.r + M.rad * 0.6) { const r = M.receive({ dmg: h.dmg * K.diff.dmg, kb: 220, blockable: false, sx: h.x, sz: h.z, stun: h.stun || 0.5 }); this.onMechHit(r, { sx: h.x, sz: h.z }, M); }
        if (this.areaWorld && h.dmg > 0) this.areaWorld({ s: 'circle', x: h.x, z: h.z, r: h.r }, { dmg: h.dmg }, K);
      }
      if (h.fired) h.ft += dt;
    }
    this.hazards = this.hazards.filter(h => !h.fired || h.ft < 0.7);
    // ink clouds: they drift, sting a little, and blind any pilot standing in them
    for (const c of this.inks || []) {
      c.t += dt; const fade = Math.min(1, c.t * 3, (c.life - c.t) * 1.5), K = c.by;
      if (chance(dt * 22 * fade)) { const a = rand(TAU), r = Math.sqrt(Math.random()) * c.r; FX3.puff(c.x + Math.cos(a) * r, rand(50, 190), c.z + Math.sin(a) * r, 'rgba(26,6,38,0.8)', rand(26, 46), rand(1.2, 2)); }
      c.tick -= dt; if (c.tick <= 0) { c.tick = 0.5; for (const M of this.mechs) if (mechLive(M) && M.team !== 'kaiju' && Math.hypot(M.x - c.x, M.z - c.z) < c.r + M.rad * 0.4) { M.hp = Math.max(1, M.hp - 1.4 * (K ? K.diff.dmg : 1)); M.flashT = 0.05; if (M === this.mech && !this.saidInk) { this.saidInk = true; this.radio('ink'); } } }
    }
    if (this.inks) this.inks = this.inks.filter(c => c.t < c.life);
  }
  inkAt(x, z, r, life, by) { (this.inks || (this.inks = [])).push({ x, z, r, life, by, t: 0, tick: 0.3 }); FX3.splash(x, z, 30, 1.4); FX3.ring(x, z, r, 'rgba(60,20,80,0.6)'); }
  inInk(M) { if (!M || !this.inks) return 0; let v = 0; for (const c of this.inks) { const d = Math.hypot(M.x - c.x, M.z - c.z); if (d < c.r) v = Math.max(v, Math.min(1, c.t * 3, (c.life - c.t) * 1.5) * (1 - Math.max(0, d / c.r - 0.7) / 0.3)); } return v; }
  updateWaves(dt) {
    for (const w of this.waves) {
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.t += dt; w.r += w.spd * dt; const K = w.by || this.kaiju;
      if (chance(0.8)) { const a = rand(TAU); FX3.splash(w.x + Math.cos(a) * w.r, w.z + Math.sin(a) * w.r, 2, 0.6); }
      if (w.dmg > 0) for (const M of this.mechs) {
        if (w.hitSet.has(M) || M.y >= 90 || Math.abs(Math.hypot(M.x - w.x, M.z - w.z) - w.r) >= w.w + M.rad * 0.7) continue;
        const r = M.receive({ dmg: w.dmg * K.diff.dmg, kb: w.kb, blockable: false, sx: w.x, sz: w.z, down: true });
        if (r !== 'miss') { w.hitSet.add(M); w.hit = true; this.onMechHit(r, { sx: w.x, sz: w.z }, M); }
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
    const wt = World.t;
    for (const it of this.items) {
      if (it.state === 'fall') { it.vy -= 1500 * dt; it.y += it.vy * dt; if (it.y <= 0) { it.state = 'float'; it.y = 0; it.vy = 0; FX3.splash(it.x, it.z, it.kind === 'ship' ? 60 : 34, it.kind === 'ship' ? 2 : 1.3); Sound.play('splash', 1.4); } }
      else if (it.state === 'float') { it.x += Math.sin(wt * 0.3 + it.ph) * 6 * dt; it.z += Math.cos(wt * 0.27 + it.ph) * 6 * dt; it.yaw += Math.sin(wt * 0.2 + it.ph) * 0.02 * dt; [it.x, it.z] = this.itemBound(it.x, it.z, 100); }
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
      for (const K of this.kaijus) {
        if (!kaijuLive(K) || K.y <= -60 || K.y >= 140) continue;
        const dx = K.x - pr.x, dz = K.z - pr.z, d = Math.hypot(dx, dz) || 1, mn = pr.r + K.rad;
        if (d < mn) { const into = -(K.vx * dx + K.vz * dz) / d; if (pr.cd <= 0 && into > (K.player ? 420 : 200)) this.propHit3(pr, K, true); K.x = pr.x + dx / d * mn; K.z = pr.z + dz / d * mn; }
      }
      for (const M of this.mechs) if (pr.cd <= 0 && !pr.broken && M.state === 'dash' && Math.hypot(M.x - pr.x, M.z - pr.z) < pr.r + M.rad + 8) this.propHit3(pr, M, false);
    }
  }
  propHit3(pr, who, isK) {
    const sp = Math.hypot(who.vx, who.vz); pr.hp -= sp / 5 * (isK ? 1 : 0.15); pr.shake = 0.5; pr.cd = 0.5;
    const y = rand(120, 300); FX3.debris(pr.x, y, pr.z, 10, '#4a4f58'); FX3.sparks(pr.x, y, pr.z, 10, '#ffd27a', 8); Sound.play('clang', 1.2); Cam.shake(0.35);
    if (isK) { const pt = { x: (pr.x + who.x) / 2, y: 200, z: (pr.z + who.z) / 2 }; who.takeHit({ dmg: 16, kb: 0, poise: 35, dx: 0, dz: 0, kind: 'crash' }, pt); this.popup('CRASH!', pt.x, pt.y + 80, pt.z, '#ffd23a', 34); this.impact(pt, { kind: 'rocket' }, who); }
    if (pr.hp <= 0 && !pr.broken) {
      pr.broken = true; pr.fdir = yawTo(pr.x - who.x, pr.z - who.z);
      this.banner(PROP_NAMES[pr.kind] + ' DESTROYED!', '#ff9a3a'); Sound.play('boom', 1.6); Cam.shake(0.7);
      FX3.smoke(pr.x, 200, pr.z, 14, 'rgba(70,70,76,0.6)', 1.6); FX3.debris(pr.x, 260, pr.z, 26, '#3a3f48');
      const credit = isK ? (who.lastBy || this.mech) : who; if (credit && credit.addSync) credit.addSync(8);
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
        const M = pick(this.mechs.filter(mechLive)) || this.mech, a = rand(TAU), d = rand(320, 520); let [tx, tz] = this.itemBound(M.x + Math.cos(a) * d, M.z + Math.sin(a) * d, 220);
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
