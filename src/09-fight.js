// ===================== 09 FIGHT: the battle director =====================
let F = null;
const MUTATIONS = [
  { name: 'ARMORED', apply: K => { K.maxHp = K.hp = Math.round(K.maxHp * 1.3); K.maxPoise *= 1.3; } },
  { name: 'FRENZIED', apply: K => { K.diff = Object.assign({}, K.diff, { pace: K.diff.pace * 0.65, tele: K.diff.tele * 0.9 }); } },
  { name: 'GIANT', apply: K => { K.scale *= 1.14; K.halfW *= 1.12; K.maxHp = K.hp = Math.round(K.maxHp * 1.2); K.diff = Object.assign({}, K.diff, { dmg: K.diff.dmg * 1.15 }); } },
  { name: 'VENOMOUS', apply: K => { K.diff = Object.assign({}, K.diff, { dmg: K.diff.dmg * 1.25 }); } },
];
const RADIO = {
  start: [['cmd', 'Contact confirmed. It is heading for the city. Hold the line, {P}!'], ['pilot', 'Neural link stable. Let\'s go to work, {P}.']],
  exposed: [['cmd', 'Its belly is exposed! Hit it NOW!']],
  shell: [['cmd', 'It is shelling up! Hold K for a full ROCKET PUNCH to crack it!']],
  dive: [['cmd', 'It went under! Watch the fin and get ready to dash!']],
  flight: [['cmd', 'It is airborne! Shoot it down with your weapon!']],
  shotdown: [['pilot', 'Direct hit! It is going down!']],
  abyss: [['cmd', 'Massive energy spike! Hit it with EVERYTHING before it fires!']],
  interrupt: [['pilot', 'We broke its charge! Keep swinging!']],
  escape: [['pilot', 'We are free! Back off and reset!']],
  lowhp: [['pilot', 'Hull is buckling, {P}! Block, parry, be careful!']],
  sync: [['pilot', 'We are fully in sync! Press I for OVERDRIVE!']],
  parry: [['pilot', 'Perfect parry! It is wide open!']],
  phase2: [['cmd', 'It is getting angry. Energy readings are spiking.'], ['pilot', 'It is changing its moves. Stay sharp.']],
  phase3: [['cmd', 'It is desperate now. Finish it, {P}!']],
  win: [['cmd', 'Target down! The coast is safe. Outstanding work, {P}.']],
  lose: [['cmd', 'We have lost the mech! Pilots, eject! EJECT!']],
  ouch: [['pilot', 'Ugh! That one hurt!'], ['pilot', 'Shake it off, we are still standing!'], ['pilot', 'Hull breach on the left arm! Keep moving!']],
  grab: [['pilot', 'It has us! Mash the buttons to break free!']],
  reach: [['cmd', 'Those arms reach a LONG way! When you see the red line, get out of it!']],
  ink: [['pilot', 'Ink on the glass, I cannot see a thing! Get us out of the cloud!']],
  maelstrom: [['cmd', 'It is churning up a whirlpool! DASH away from the pull, now!']],
  supply: [['cmd', 'Supply drop inbound! Walk over it and press W to grab it!']],
  pickup: [['pilot', 'Now we are armed! J to swing it, K to throw it!']],
  crash: [['pilot', 'Ha! Right into the scenery! Do that again!']],
  corner: [['pilot', 'We are cornered! Hold toward it and DASH (Space) to slip through its legs!']],
};
class Fight {
  constructor(stage, retry) { this.stage = stage; this.def = BOSSES[stage]; this.retry = retry; }
  enter() {
    F = this; const def = this.def;
    World.init(def.env);
    this.mech = new Mech(Run.mech, Run.mods); this.kaiju = new Kaiju(def, DIFF[Run.diff]); this.mech.x = 600; this.kaiju.x = 1480;
    this.kaiju.set('hidden'); this.kaiju.yOff = def.height + 80;
    this.items = [makeItem('ship', rand(860, 980)), makeItem('container', rand(320, 420))];
    this.props = (PROP_SETS[def.env] || []).map(([k, x]) => makeProp(k, x));
    this.supply = { t: rand(20, 26), heli: null }; this.saidCrash = false; this.saidPick = false; this.koT = 0; this.waveLabel = null;
    if (Run.mode === 'rush') this.applyRush();
    this.mech.set('drop'); this.mech.yOff = -950; this.mech.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10 });
    this.projs = []; this.hazards = []; this.pops = []; this.banners = []; this.radioQ = []; this.radioCur = null; this.beam = null; this.abyss = null;
    this.phase = 'intro'; this.it = 0; this.time = 0; this.hitstop = 0; this.slow = 1; this.slowT = 0; this.ult = null; this.flashMeter = 0; this.roarT = 0;
    this.controlsLocked = true; this.paused = false; this.pauseSel = 0; this.outT = 0; this.result = null; this.saidLow = false; this.saidParry = false; this.sel = 0;
    this.nameCard = 0; this.hint = Run.stage === 0 || Save.data.showHints ? 1 : 0;
    Cam.x = 900; Cam.z = 0.92; Cam.trauma = 0;
    Music.play(def.id === 'hadal' ? 'boss' : 'fight');
    if (this.retry) this.it = 0.9;
  }
  // ---------------- events from fighters ----------------
  hitKaiju(box, atk) {
    let any = null;
    for (const p of this.projs) if (p.kind === 'crawler' && !p.dead && rectsHit(box, { x: p.x - p.r, y: p.y - p.r * 1.6, w: p.r * 2, h: p.r * 2 })) { p.dead = true; this.crawlerPop(p); any = { x: p.x, y: p.y - 20 }; }
    const K = this.kaiju; if (!K || K.state === 'dead') return any;
    for (const hb of K.hurtboxes()) if (rectsHit(box, hb)) {
      const pt = { x: clamp(atk.dir > 0 ? box.x + box.w : box.x, hb.x + 10, hb.x + hb.w - 10), y: clamp(box.y + box.h * 0.45, hb.y + 10, hb.y + hb.h - 10) };
      const r = K.takeHit(atk, pt);
      if (!r || r === 'immune') return any;
      this.impact(pt, atk); this.mech.addSync(atk.kind === 'rocket' ? 7 : atk.kind === 'upper' ? 5 : 3);
      return pt;
    }
    return any;
  }
  applyRush() {
    const K = this.kaiju, w = Run.wave, M = this.mech;
    K.diff = Object.assign({}, K.diff, { dmg: K.diff.dmg * (1 + 0.05 * (w - 1)), tele: K.diff.tele * Math.max(0.78, 1 - 0.02 * (w - 1)) });
    K.maxHp = K.hp = Math.round(K.maxHp * (1 + 0.1 * (w - 1)));
    const n = w >= 7 ? 2 : w >= 3 ? 1 : 0, pool = MUTATIONS.slice(); K.muts = [];
    for (let i = 0; i < n; i++) { const m = pool.splice(randi(0, pool.length - 1), 1)[0]; m.apply(K); K.muts.push(m.name); }
    K.tint = w > 1 ? 'hue-rotate(' + randi(40, 320) + 'deg) saturate(1.3)' : null;
    M.hp = Math.max(1, Math.round(M.maxHp * (Run.hullFrac == null ? 1 : Run.hullFrac)));
    this.waveLabel = 'WAVE ' + w + (K.muts.length ? '   ·   ' + K.muts.join(' · ') : '');
  }
  onPickup(m, it) { if (!this.saidPick) { this.saidPick = true; this.radio('pickup'); } }
  crawlerPop(p) { FX.blood(p.x, p.y - 20, 14, -Math.PI / 2, p.col); FX.flash(p.x, p.y - 20, 60, p.col); Sound.play('hit', 0.5); this.mech.addSync(3); }
  impact(pt, atk) {
    const K = this.kaiju, pow = ({ rocket: 1.6, upper: 1.15, ult: 1.5, plasma: 1.2, swing: 1.3, thrown: 1.8, lance: 1.1, crash: 1.4 })[atk.kind] || 0.8;
    this.hitstop = Math.max(this.hitstop, atk.breaker ? 0.16 : pow > 1.4 ? 0.11 : pow > 1 ? 0.075 : 0.05);
    FX.blood(pt.x, pt.y, Math.round(8 * pow), atk.dir > 0 ? -0.4 : Math.PI + 0.4, K.def.blood);
    FX.sparks(pt.x, pt.y, Math.round(8 * pow), atk.dir > 0 ? Math.PI + 0.3 : -0.3, '#ffe6a0', 8);
    FX.flash(pt.x, pt.y, 70 * pow, '#ffffff', 0.12);
    Sound.play('hit', pow); Cam.shake(0.18 * pow); Cam.kick(atk.dir * 9 * pow, -3 * pow);
    if (atk.breaker) { this.banner('BREAKER!', '#ffd23a'); FX.shock(pt.x, pt.y, 220, '#ffd23a'); }
  }
  shockArc(pt) { if (!pt) return; FX.sparks(pt.x, pt.y, 6, rand(TAU), '#9ff', 10); const K = this.kaiju; if (K && K.state !== 'dead' && chance(0.35)) { K.hp -= 3; this.popup('ZAP', pt.x + 20, pt.y - 60, '#9ff', 18); } }
  onMechHit(r, atk) {
    const M = this.mech, c = M.center(); if (r === 'parry') Medals.add('parries');
    if (r === 'hit' || r === 'ko') { this.hitstop = Math.max(this.hitstop, 0.08); Cam.shake(0.4); Cam.kick(atk.dir * 16, 0); FX.sparks(c.x, c.y, 18, atk.dir > 0 ? -0.2 : Math.PI + 0.2, '#ffd27a', 10); FX.debris(c.x, c.y, 4, M.cols.dark);
      if (!this.saidLow && M.hp < M.maxHp * 0.3) { this.saidLow = true; this.radio('lowhp'); Sound.play('alarm'); } else if (chance(0.15)) this.radio('ouch'); }
    if (r === 'block') { this.hitstop = Math.max(this.hitstop, 0.04); Cam.shake(0.15); FX.sparks(c.x + M.face * 70, c.y - 20, 10, M.face > 0 ? Math.PI : 0, '#cfe8ff', 8); }
    if (r === 'parry') { this.hitstop = 0.14; FX.flash(c.x + M.face * 80, c.y - 20, 180, '#7ff', 0.25); FX.shock(c.x + M.face * 80, c.y - 20, 160, '#7ff'); if (!this.saidParry) { this.saidParry = true; this.radio('parry'); } }
    if (r === 'grab') { this.banner('MASH TO BREAK FREE!', '#ff6a6a'); this.radio('grab'); }
  }
  onSyncFull() { this.banner('SYNC 100%', '#7ff'); this.radio('sync'); Sound.play('ultStart'); }
  onPhase(p) { this.radio(p >= 3 ? 'phase3' : 'phase2'); Music.intensity = p - 1; this.banner(p >= 3 ? 'FINAL FURY' : 'ENRAGED', '#ff5a5a'); World.flash = 0.5; }
  onKaijuDead() {
    if (this.mech.hp <= 0) { this.mech.hp = 1; this.mech.set('idle'); this.mech.yOff = 0; }
    Medals.onWin(this); this.phase = 'won'; this.outT = 0; this.koT = 2.2; World.flash = 0.9; FX.shock(this.kaiju.x, GROUND - 200, 700, this.kaiju.def.blood); this.slow = 0.3; this.slowT = 1.6; this.controlsLocked = true; this.beam = null; this.abyss = null;
    this.projs = this.projs.filter(p => p.own === 'mech'); this.hazards = [];
    this.banner('THREAT NEUTRALIZED', '#7ff', 3); Music.play('victory'); this.radio('win');
    Run.time += this.time;
  }
  startUlt() {
    const M = this.mech, K = this.kaiju; M.dropHeld(); M.sync = 0; M.set('ult'); M.ultHits = 0; M.face = sign(K.x - M.x);
    if (K.state !== 'dead') { K.move = null; K.set('ultstun'); K.tele = 0; K.warn = null; }
    this.ult = { t: 0 }; this.abyss = null; this.beam = null; this.slow = 0.35; this.slowT = 0.5;
    this.banner(M.d.ult + '!', M.cols.glow, 1.6); Sound.play('ultStart'); World.flash = 0.4; this.hazards = [];
  }
  ultHit(dmg, kb, label, quiet) {
    const K = this.kaiju; if (!K || K.state === 'dead') return;
    const c = K.center(), pt = { x: c.x - K.face * 60, y: c.y + rand(-60, 60) };
    K.takeHit({ dmg, kb, poise: 0, dir: this.mech.face, kind: 'ult' }, pt);
    this.impact(pt, { kind: quiet ? 'punch' : 'ult', dir: this.mech.face });
    if (label) { this.banner(label, this.mech.cols.glow); this.hitstop = 0.14; Cam.shake(0.7); }
  }
  endUlt() { this.ult = null; const K = this.kaiju; if (K.state === 'ultstun') { K.set('stagger'); K.stunT = 0.7; } }
  hazard(h) { h.t = 0; h.fired = false; this.hazards.push(h); }
  spawnWave(K, dir) { this.projs.push({ own: 'kaiju', kind: 'wave', x: K.x + dir * K.face * 200, y: WATER, vx: dir * K.face * 640, vy: 0, r: 44, dmg: 12, kb: 320, blockable: false, down: true, life: 3.2, col: K.def.blood }); }
  radio(key) {
    const lines = (this.radioSet && this.radioSet[key]) || (typeof crewRadio === 'function' && this.mech && crewRadio(this.mech.id, key)) || RADIO[key]; if (!lines) return; // story chapters have their own chatter, then each robot's crew (23d)
    const [who, text] = pick(lines); const sp = who === 'cmd' ? 'HARBOR CONTROL' : who === 'doc' ? 'DR. MAREN' : this.mech.d.copilot;
    const t = typeof storyText === 'function' ? storyText(text) : text.replace('{P}', Run.pilot || 'PILOT');
    if (this.radioQ.length > 2) this.radioQ.shift();
    this.radioQ.push({ who, sp, t, life: 3.4 + t.length * 0.02 });
  }
  banner(t, col = '#fff', life = 1.2) { this.banners = this.banners.filter(b => b.t !== t); this.banners.push({ t, col, life, max: life }); if (this.banners.length > 3) this.banners.shift(); }
  popup(t, x, y, col, size = 24) { this.pops.push({ t: String(t), x, y, col, size, life: 0.9 }); if (this.pops.length > 30) this.pops.shift(); }
  // ---------------- update ----------------
  update(rdt) {
    if (this.paused) { this.updatePause(); return; }
    if (hit('pause') && this.phase === 'fight') { this.paused = true; this.pauseSel = 0; Sound.play('ui', 1); return; }
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.slow = 1; }
    World.update(rdt);
    for (const b of this.banners) b.life -= rdt; this.banners = this.banners.filter(b => b.life > 0);
    this.updateRadio(rdt);
    if (this.hitstop > 0) { this.hitstop -= rdt; Cam.update(rdt, Cam.x, Cam.z); return; }
    const dt = rdt * this.slow;
    if (this.phase === 'intro') this.updateIntro(dt);
    if (this.phase === 'fight') { this.time += dt; if (Input.pressed.has('KeyH')) this.hint = this.hint ? 0 : 1;
      const Mc = this.mech, Kc = this.kaiju; if ((Mc.x < ARENA_L + 170 || Mc.x > ARENA_R - 170) && Math.abs(Mc.x - Kc.x) < 330) { this.cornerT = (this.cornerT || 0) + dt; if (this.cornerT > 1.2 && !this.saidCorner) { this.saidCorner = true; this.radio('corner'); this.banner('DASH THROUGH IT!', '#7ff'); } } else this.cornerT = 0; }
    const M = this.mech, K = this.kaiju;
    this.beam = null;
    if (M.state !== 'drop') M.update(dt);
    if (K.state !== 'hidden') K.update(dt);
    this.updateProjs(dt); this.updateHazards(dt); updateEnv(this, dt);
    for (const p of this.pops) { p.life -= dt; p.y -= 50 * dt; } this.pops = this.pops.filter(p => p.life > 0);
    this.flashMeter -= rdt; this.roarT -= dt;
    if (this.phase === 'fight' && M.state === 'ko') { this.phase = 'lost'; this.outT = 0; this.slow = 0.35; this.slowT = 1.5; this.controlsLocked = true; this.radio('lose'); this.banner('HULL CRITICAL', '#ff4a4a', 3); Music.stop(); this.hazards = []; this.beam = null; this.abyss = null; }
    if (this.phase === 'won' || this.phase === 'lost') this.updateOutro(rdt);
    // camera
    const live = K.state !== 'hidden' && !(this.phase === 'intro' && this.it < 2.4);
    let mid = live ? lerp(M.x, K.x, 0.5) : M.x + 250;
    const dist = Math.abs(K.x - M.x), zBase = K.def.id === 'hadal' ? 0.86 : 0.98;
    let z = live ? clamp(zBase - (dist - 420) / 2200, 0.7, zBase) : 0.9;
    if (K.def.flies && K.yOff < -100) z = Math.min(z, 0.8);
    if (this.ult) z = Math.min(1.12, z + 0.16);
    if (this.koT > 0) { this.koT -= rdt; mid = lerp(mid, K.x, 0.6); z = Math.max(z, 1.0); }
    if (this.supply && this.supply.heli && this.supply.heli.phase === 'in') z = Math.min(z, 0.86);
    Cam.update(rdt, mid, z);
    World.focus = K.state === 'hidden' ? { x: M.x, y: GROUND - 250 } : K.center();
  }
  updateIntro(dt) {
    const M = this.mech, K = this.kaiju; this.it += dt;
    if (hit('confirm') && this.it > 0.3 && this.it < 6.5) { this.it = Math.max(this.it, 6.5); M.yOff = 0; M.set('idle'); if (K.state === 'hidden' || K.state === 'emerge') { K.set('idle'); K.yOff = 0; K.aiT = 1.2; } }
    if (this.it < 1.6 && M.state === 'drop') { const u = clamp((this.it - 0.2) / 1.4, 0, 1); M.yOff = -950 * (1 - easeIn(u)) ; M.tpose = P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10, lean: 0 }); for (const k in POSE0) M.pose[k] = damp(M.pose[k], M.tpose[k], 10, dt); if (chance(0.6)) FX.embers(M.x, GROUND - 120 + M.yOff, 1, M.cols.glow); }
    else if (M.state === 'drop') { M.yOff = 0; M.set('idle'); M.pose = P({ crouch: 80, lean: 0.35, aN: 1.2, eN: 0.6, aF: 1.4, eF: 0.4 }); FX.splash(M.x, 110, 2.6); FX.shock(M.x, WATER, 320, '#cfe8ff'); Sound.play('boom', 1.4); Sound.play('splash', 2.6); Cam.shake(0.9); }
    if (this.it > 2.4 && K.state === 'hidden') { K.set('emerge'); this.nameCard = 0; }
    if (K.state === 'emerge' && K.st > 2.2) this.nameCard = Math.min(1, this.nameCard + dt * 2);
    if (K.state !== 'hidden' && K.state !== 'emerge' && this.it > 2.5) { this.phase = 'fight'; this.controlsLocked = false; this.banner('ENGAGE!', '#ffd23a', 1.3); Sound.play('confirm'); this.radio('start'); }
  }
  updateOutro(rdt) {
    this.outT += rdt; const M = this.mech;
    if (this.phase === 'won') {
      if (this.outT > 1.8 && M.state !== 'win') { M.set('win'); M.face = sign(this.kaiju.x - M.x) || 1; }
      if (this.outT > 4.2) { this.result = this.result || this.grade(); if (hit('confirm') || (Input.mouse.click && this.outT > 4.6)) { Sound.play('confirm'); Run.afterWin(this); } }
    } else {
      if (this.outT > 1.2 && this.outT < 1.25) { FX.embers(M.x, GROUND - 300, 30, '#ffb347'); this.pods = [{ x: M.x - 20, y: GROUND - 290, vx: -80, vy: -620 }, { x: M.x + 20, y: GROUND - 290, vx: 90, vy: -600 }]; Sound.play('dashSfx'); }
      if (this.pods) for (const p of this.pods) { p.vy += 300 * rdt; p.x += p.vx * rdt; p.y += p.vy * rdt; if (chance(0.5)) FX.smoke(p.x, p.y + 10, 1, 'rgba(200,200,210,0.4)', 0.5); }
      if (this.outT > 3.6) {
        const opts = this.lostOpts();
        if (hit('navUp')) { this.sel = (this.sel + opts.length - 1) % opts.length; Sound.play('ui'); }
        if (hit('navDown')) { this.sel = (this.sel + 1) % opts.length; Sound.play('ui'); }
        const pick2 = this.menuClick(opts.map((o, i) => [W / 2, 470 + i * 56])); if (pick2 >= 0) this.sel = pick2;
        if (hit('confirm') || pick2 >= 0) { Sound.play('confirm'); opts[this.sel][1](); }
      }
    }
  }
  lostOpts() {
    if (Run.mode === 'rush') return [['NEW RUN', () => Run.beginRush(Run.mech, Run.diff, Run.pilot)], ['QUIT TO TITLE', () => setScene(new TitleScene())]];
    const o = [['RETRY FIGHT', () => setScene(newFight(this.stage, true))]], easier = { legend: 'pilot', pilot: 'rookie' }[Run.diff];
    if (easier) o.push(['RETRY ON ' + DIFF[easier].name, () => { Run.diff = easier; Run.persist(); setScene(newFight(this.stage, true)); }]);
    o.push(['QUIT TO TITLE', () => setScene(new TitleScene())]); return o;
  }
  menuClick(spots) { if (!Input.mouse.click) return -1; for (let i = 0; i < spots.length; i++) if (Math.abs(Input.mouse.x - spots[i][0]) < 200 && Math.abs(Input.mouse.y - spots[i][1]) < 24) return i; return -1; }
  updatePause() {
    if (this.moveList) { if (hit('confirm') || hit('back') || hit('pause') || Input.mouse.click) { this.moveList = false; Sound.play('ui'); } return; }
    const opts = 6;
    if (hit('navUp')) { this.pauseSel = (this.pauseSel + opts - 1) % opts; Sound.play('ui'); }
    if (hit('navDown')) { this.pauseSel = (this.pauseSel + 1) % opts; Sound.play('ui'); }
    const c = this.menuClick([0, 1, 2, 3, 4, 5].map(i => [W / 2, 270 + i * 48])); if (c >= 0) this.pauseSel = c;
    if (hit('pause') && !hit('confirm')) { this.paused = false; return; }
    if (hit('confirm') || c >= 0) {
      Sound.play('confirm');
      if (this.pauseSel === 0) this.paused = false;
      else if (this.pauseSel === 1) setScene(newFight(this.stage, true));
      else if (this.pauseSel === 2) this.moveList = true;
      else if (this.pauseSel === 3) { this.hint = this.hint ? 0 : 1; Save.data.showHints = !!this.hint; Save.save(); }
      else if (this.pauseSel === 4) { if (R3 && R3.on) cycleGfx(); }
      else setScene(new TitleScene());
    }
  }
  updateRadio(dt) {
    if (!this.radioCur && this.radioQ.length) { this.radioCur = this.radioQ.shift(); this.radioCur.age = 0; Sound.play('radio'); }
    if (this.radioCur) { this.radioCur.age += dt; if (this.radioCur.age > this.radioCur.life) this.radioCur = null; }
  }
  updateProjs(dt) {
    const M = this.mech, K = this.kaiju;
    for (const p of this.projs) {
      if (p.dead) continue;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt; if (p.life <= 0) { p.dead = true; continue; }
      if (p.g) p.vy += p.g * dt;
      if (p.home && p.own === 'mech' && K.state !== 'dead') { const c = K.center(), want = Math.atan2(c.y - p.y, c.x - p.x), cur = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy) + 600 * dt; let d = want - cur; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const na = cur + clamp(d, -4 * dt, 4 * dt) * (p.life < 2.7 ? 1 : 0.2); p.vx = Math.cos(na) * Math.min(sp, 1100); p.vy = Math.sin(na) * Math.min(sp, 1100); }
      if (p.home && p.own === 'kaiju') { const c = M.center(); p.vy = damp(p.vy, (c.y - p.y) * 1.2, p.home * 3, dt); }
      if (p.kind === 'crawler') { p.vx = sign(M.x - p.x) * Math.abs(p.vx || 200); p.y = waveY(p.x, World.t) - 6; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spin) p.rot += p.spin * dt;
      if (p.kind === 'thrown' && p.vy > 0 && p.y > WATER) { p.dead = true; const it = p.item; it.state = 'float'; it.x = clamp(p.x, ARENA_L + 60, ARENA_R - 60); it.y = WATER; FX.splash(p.x, 60, 2); Sound.play('splash', 2); continue; }
      if (p.kind === 'missile' && chance(0.7)) FX.smoke(p.x, p.y, 1, 'rgba(160,160,170,0.35)', 0.35);
      if (p.kind === 'wave' && chance(0.8)) FX.splash(p.x, 2, 0.8);
      if (p.x < ARENA_L - 300 || p.x > ARENA_R + 300 || p.y > GROUND + 40) { p.dead = true; if (p.item) p.item.state = 'gone'; continue; }
      if ((p.kind === 'glob') && p.y > waveY(p.x, World.t)) { p.dead = true; FX.splash(p.x, 8, 0.6); continue; }
      if (p.own === 'mech') {
        if (K.state === 'dead') continue;
        const box = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
        const pt = this.hitKaiju(box, { dmg: p.dmg, kb: p.kb, poise: p.poise, dir: sign(p.vx), kind: p.kind, breaker: p.breaker });
        if (pt) { p.dead = true; this.mech.addSync(2); if (p.kind === 'missile') { FX.flash(p.x, p.y, 80, '#ffb347'); FX.smoke(p.x, p.y, 3); Sound.play('boom', 0.4); } if (p.kind === 'plasma') { FX.shock(p.x, p.y, 160, p.col); FX.sparks(p.x, p.y, 20, Math.PI, p.col, 12); } if (p.kind === 'thrown') { const it = p.item; it.state = 'gone'; this.items = this.items.filter(x => x !== it); FX.debris(p.x, p.y, 22, it.col); FX.debris(p.x, p.y, 10, '#2a2f38'); FX.smoke(p.x, p.y, 8, 'rgba(60,60,66,0.6)', 1.3); Sound.play('boom', 1.2); this.banner(it.name + ' SMASH!', '#ffd23a'); } }
      } else {
        const hb = M.hurtbox(), box = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
        if (p.kind === 'wave') { box.y = WATER - 120; box.h = 140; }
        if (rectsHit(box, hb)) {
          if (p.kind === 'crawler' && M.state === 'block' && M.blockT > PARRY_WIN) { p.vx = -p.vx * 0.5; }
          const r = M.receive({ dmg: p.dmg * K.diff.dmg, kb: p.kb, blockable: p.blockable, dir: sign(p.vx) || K.face, x: p.x - (sign(p.vx) || 1) * 80, down: p.down, stun: 0.35 });
          if (r !== 'miss') { if (p.kind !== 'wave') p.dead = true; else p.hitOnce = true; this.onMechHit(r, { dir: sign(p.vx) }); if (p.kind === 'crawler') this.crawlerPop(p); FX.flash(p.x, p.y, 60, p.col); if (r === 'parry' && p.kind === 'orb') { p.dead = false; p.own = 'mech'; p.vx = -p.vx * 1.4; p.vy = 0; p.dmg *= 2; p.poise = 30; p.kb = 150; this.banner('DEFLECT!', '#7ff'); } }
        }
      }
    }
    this.projs = this.projs.filter(p => !p.dead);
  }
  updateHazards(dt) {
    const M = this.mech, K = this.kaiju;
    for (const h of this.hazards) {
      h.t += dt;
      if (!h.fired && h.t >= h.warn) {
        h.fired = true; h.ft = 0;
        if (h.kind === 'strike') { Sound.play('zap'); Sound.play('thunder', 1); World.flash = Math.max(World.flash, 0.7); FX.flash(h.x, WATER - 40, 160, '#cff'); FX.splash(h.x, 30, 1.4); h.bolt = []; let x = h.x + rand(-60, 60); for (let y = -200; y < WATER; y += 40) { h.bolt.push([x, y]); x += rand(-30, 30); } h.bolt.push([h.x, WATER]); }
        if (h.kind === 'tentacle') { FX.splash(h.x, 40, 1.8); Sound.play('splash', 1.6); Sound.play('growl', 0.7); }
        if (h.dmg > 0 && Math.abs(M.x - h.x) < h.w + M.halfW * 0.5) {
          const r = M.receive({ dmg: h.dmg * K.diff.dmg, kb: 200, blockable: false, dir: sign(M.x - h.x) || 1, x: h.x, stun: h.stun || 0.5 });
          this.onMechHit(r, { dir: sign(M.x - h.x) || 1 });
        }
      }
      if (h.fired) h.ft += dt;
    }
    this.hazards = this.hazards.filter(h => !h.fired || h.ft < 0.6);
  }
  grade() {
    const M = this.mech, taken = M.stats.taken / M.maxHp, par = 60 + this.stage * 25;
    const score = Math.round(Math.max(0, 1 - taken) * 600 + Math.max(0, par - this.time) * 6 + M.stats.parries * 60 + M.stats.maxCombo * 12);
    const g = score > 900 ? 'S' : score > 680 ? 'A' : score > 450 ? 'B' : 'C';
    Run.score += score; Run.grades.push(g);
    return { score, g, time: this.time, taken: Math.round(M.stats.taken), parries: M.stats.parries, combo: M.stats.maxCombo };
  }
  draw() { drawFight(this); }
}
