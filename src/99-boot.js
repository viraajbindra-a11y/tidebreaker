// ===================== 12 BOOT + debug handle =====================
window.TB = {
  Game, World, Cam, Parts, Run, Save, BOSSES, MECHS, Sound, Music, ERRORS, Input, DIFF,
  get F() { return F; },
  get scene() { return Game.scene ? Game.scene.constructor.name : null; },
  fight(stage = 0, mech = 'aegis', diff = 'pilot', ups = [], o = {}) { Run.mode = 'story'; Game.nextScene = null; Run.mech = mech; Run.diff = diff; Run.pilot = 'TEST'; Run.stage = stage; Run.ups = ups; Run.time = 0; Run.score = 0; Run.grades = []; Run.coop = !!o.coop; Run.roster = o.roster || null; Run.partner = o.partner === undefined ? -1 : o.partner; Run.rebuild(); setScene(newFight(stage), true); },
  skipIntro() { if (!F) return; if (F.cine) { F.cine.skip(); F.cine.step(0); if (F.cine && F.cine.done) F.cine = null; return; } if (F.is3) { F.it = 7; for (const M of F.mechs) { M.y = 0; M.set('idle'); } for (const K of F.kaijus) { K.set('idle'); K.y = 0; K.aiT = 1; } F.phase = 'fight'; F.controlsLocked = false; F.nameCard = 0; return; } F.it = 7; F.mech.yOff = 0; F.mech.set('idle'); F.kaiju.set('idle'); F.kaiju.yOff = 0; F.kaiju.aiT = 1; F.phase = 'fight'; F.controlsLocked = false; F.nameCard = 0; },
  tick(n = 60) { for (let i = 0; i < n; i++) { Input.step(); updateGame(STEP); Game.frame++; } if (F && F.is3) F.view = null; drawGame(); return this.state(); },
  force(id, i) { const K = F && (i === undefined ? F.kaiju : F.kaijus[i]); if (!K || !K.d3) return; const mv = K.d3.moves.find(m => m.id === id); if (mv) K.startMove(mv); return !!mv; },
  hold(code, on = true) { on ? Input.press(code) : Input.release(code); },
  tap(code) { Input.press(code); Input.step(); updateGame(STEP); Input.release(code); },
  state() { if (!F) return { scene: this.scene }; const M = F.is3 ? (F.mech || F.mechs[0]) : F.mech, K = F.kaiju; if (F.is3) return { scene: this.scene, phase: F.phase, t: +F.time.toFixed(2), mech: M ? { x: Math.round(M.x), z: Math.round(M.z), hp: +M.hp.toFixed(1), st: M.state, en: Math.round(M.energy), sync: Math.round(M.sync) } : null, kaiju: K ? { x: Math.round(K.x), z: Math.round(K.z), y: Math.round(K.y), hp: +K.hp.toFixed(1), st: K.state, move: K.move && K.move.id, ph: K.phase } : null, gap: M && K ? Math.round(Math.hypot(K.x - M.x, K.z - M.z) - K.rad - M.rad) : null, projs: F.projs.length, p3: P3.length, errors: ERRORS.length }; return { scene: this.scene, phase: F.phase, t: +F.time.toFixed(2), mech: { x: Math.round(M.x), hp: +M.hp.toFixed(1), st: M.state, en: Math.round(M.energy), sync: Math.round(M.sync) }, kaiju: { x: Math.round(K.x), hp: +K.hp.toFixed(1), st: K.state, move: K.move && K.move.id, ph: K.phase }, projs: F.projs.length, parts: Parts.length, errors: ERRORS.length }; },
  god(on = true) { if (F) F.mech.mods.armor = on ? 0 : 1; },
  hurtBoss(frac, i) { if (F) { const K = i === undefined ? F.kaiju : F.kaijus[i]; K.hp = Math.max(1, K.hp - K.maxHp * frac); } },
  title() { setScene(new TitleScene(), true); },
  roam(kind = 'mech', id = 'aegis', env = 'harbor', wild = true) { Run.mode = 'roam'; Run.roster = null; Run.mySeat = 0; Run.coop = false; Game.nextScene = null; setScene(new Roam3({ kind, id, env, wild }), true); return F; },
  rush(wave = 1, mech = 'aegis', diff = 'pilot') { Object.assign(Run, { mode: 'rush', mech, diff, pilot: 'TEST', wave, ups: [], time: 0, score: 0, grades: [], hullFrac: 1, lastBoss: -1 }); Run.rebuild(); Run.stage = Run.pickBoss(); Game.nextScene = null; setScene(newFight(Run.stage), true); },
};
// model viewer for checking the 3D robots and monsters: TB.look('mech', 'anvil', yaw, dist, height, pitch, poseOverrides)
TB.look = function (what, id, yaw = 0.6, d = 640, y = 190, pitch = 0.08, pose = null) {
  const sc = { t: 0, what, yaw, d, y, pitch, pose, update(dt) { this.t += dt; },
    draw() {
      ctx.clearRect(0, 0, W, H);
      if (this.what === 'mech') { const m = this.m || (this.m = dummyMech(id, 0)); idlePose(m, this.t); if (this.pose) Object.assign(m.pose, this.pose); R3W.renderShowroom(m, 0, { spin: false }); m._r3.root.rotation.y = 0; }
      else { const k = this.k || (this.k = new Kaiju(BOSSES.find(b => b.id === id), DIFF.pilot)); k.state = 'idle'; k.a.ph = this.t; k.a.breathe = Math.sin(this.t * 2); if (this.pose) Object.assign(k.a, this.pose); R3W.begin(); if (R3.mode !== 'room') R3W.setMode('room'); const R = R3K.sync(k); R3W.own(k, R.root); R.root.position.set(0, 0, 0); R.root.rotation.set(0, 0, 0); R3.shadowAt(0, 200, 0, 760, 0.55, 1.4, 0.9); R3W.sweep(); }
      R3.setView(0, this.y, this.d, this.yaw, this.pitch, 6); R3.snapView(); R3.render();
    } };
  setScene(sc, true); Game.fade = 0; Game.fadeTarget = 0; return sc;
};
// test autopilot: approaches, punches, blocks yellow tells, dashes from red ones
TB.bot = {
  held: new Set(), skill: 1, grab: true,
  set(c, on) { if (on && !this.held.has(c)) { Input.press(c); this.held.add(c); } else if (!on && this.held.has(c)) { Input.release(c); this.held.delete(c); } },
  step() {
    if (F.is3) return TB.bot3.step(this);
    const M = F.mech, K = F.kaiju, fr = Game.frame, toK = sign(K.x - M.x), d = Math.abs(K.x - M.x) - M.halfW - K.halfW, w = new Set();
    const react = this.skill >= 1 || (fr % 100) < this.skill * 100;
    const red = react && K.warn && K.teleCol === '#ff3344' && K.tele > 0.35, incoming = react && F.projs.some(p => p.own === 'kaiju' && p.blockable && Math.abs(p.x - M.x) < 300), yellow = react && (K.tele > 0.55 && K.teleCol === '#ffd23a' && (d < 320 || (K.move && K.move.id === 'beam')) || incoming || !!F.beam);
    if (M.state === 'grabbed') { if (fr % 4 === 0) w.add('KeyJ'); }
    else if (F.abyss) { if (d > 110) w.add(toK > 0 ? 'KeyD' : 'KeyA'); else if (fr % 9 < 2) w.add('KeyJ'); if (M.sync >= 100) w.add('KeyI'); }
    else if (red) { w.add(toK > 0 ? 'KeyA' : 'KeyD'); if (fr % 10 === 0) w.add('Space'); }
    else if (yellow) w.add('KeyS');
    else {
      if (M.sync >= 100 && fr % 7 === 0) w.add('KeyI');
      if (M.energy > 70 && (d > 260 || K.yOff < -120) && fr % 9 === 0) w.add('KeyL');
      if (!M.held && this.grab && F.items.some(it => it.state === 'float' && Math.abs(it.x - M.x) < 150) && fr % 15 === 0) w.add('KeyW');
      else if (M.held && d > 280 && fr % 40 === 0) w.add('KeyK');
      else if (K.mem.shell || K.state === 'stagger' && fr % 120 < 60) w.add('KeyK');
      else if (d > 110) w.add(toK > 0 ? 'KeyD' : 'KeyA');
      else if (fr % 9 < 2) w.add('KeyJ');
    }
    for (const c of ['KeyA', 'KeyD', 'KeyS', 'KeyJ', 'KeyL', 'KeyI', 'Space', 'KeyK', 'KeyW']) this.set(c, w.has(c));
  },
  run(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (F && F.phase === 'fight') this.step(); Input.step(); updateGame(STEP); Game.frame++; if (F && F.phase !== 'fight' && F.phase !== 'intro') break; } drawGame(); return TB.state(); },
  release() { for (const c of [...this.held]) this.set(c, false); },
};
// 3D autopilot: steps out of red zones, blocks yellow ones, dashes through shockwaves, circles and punches
TB.bot3 = {
  keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyJ', 'KeyK', 'KeyL', 'KeyQ', 'Space', 'KeyE'],
  step(B) {
    const M = F.mech, K = F.kaiju, fr = Game.frame, w = new Set(), sk = B.skill, react = sk >= 1 || (fr % 100) < sk * 100;
    const dx = K.x - M.x, dz = K.z - M.z, d = Math.hypot(dx, dz) || 1, gap = d - K.rad - M.rad, pad = M.rad + 40;
    let esc = null, urgent = false, block = false, through = null;
    if (react) {
      for (const dc of F.decals) { const a = dc.fn(dc.K); if (!inArea(a, M.x, M.z, pad)) continue; const left = dc.dur - dc.t; if (dc.col === '#ff3344') { esc = areaEscape(a, M.x, M.z); urgent = urgent || left < 0.45; } else if (left < 0.3) block = true; }
      for (const h of F.hazards) if (!h.fired && Math.hypot(M.x - h.x, M.z - h.z) < h.r + pad) { esc = areaEscape({ s: 'circle', x: h.x, z: h.z }, M.x, M.z); urgent = urgent || h.warn - h.t < 0.5; }
      for (const m of F.marks) if (Math.hypot(M.x - m.x, M.z - m.z) < m.r + pad && m.life - m.t < 0.5) { if (m.col === '#ff3344') { esc = areaEscape({ s: 'circle', x: m.x, z: m.z }, M.x, M.z); urgent = true; } else block = true; }
      for (const wv of F.waves) if (wv.dmg > 0 && !wv.hit && !(wv.delay > 0)) { const dd = Math.hypot(M.x - wv.x, M.z - wv.z) - wv.r; if (dd > 0 && dd < 170) { const L = Math.hypot(M.x - wv.x, M.z - wv.z) || 1; through = [-(M.x - wv.x) / L, -(M.z - wv.z) / L]; } }
      for (const p of F.projs) if (p.own === 'kaiju' && !(p.delay > 0) && Math.hypot(p.x - M.x, p.z - M.z) < 320 && p.kind !== 'glob') block = true;
      if (F.beam3) { const b = F.beam3; if (inArea({ s: 'rect', x: b.x, z: b.z, yaw: b.yaw, len: b.len, w: b.w }, M.x, M.z, M.rad + 60)) block = true; }
    }
    let mv = null; // desired world move direction
    if (M.state === 'grabbed') { if (fr % 4 === 0) w.add('KeyJ'); }
    else if (through) { mv = through; if (fr % 6 === 0) w.add('Space'); }
    else if (esc) { mv = esc; if (urgent && M.dashCd <= 0) w.add('Space'); }
    else if (block) w.add('ShiftLeft');
    else if (F.abyss) { if (gap > 90) mv = [dx / d, dz / d]; else if (fr % 9 < 2) w.add('KeyJ'); if (M.sync >= 100) w.add('KeyQ'); }
    else {
      const busy = K.state === 'move' && K.move && !['shove', 'pivot'].includes(K.move.id);
      if (M.sync >= 100 && fr % 7 === 0) w.add('KeyQ');
      if (M.energy > 70 && (gap > 280 || K.y > 120) && fr % 9 === 0) w.add('KeyL');
      const near = F.items.find(it => it.state === 'float' && itemDist3(it, M.x, M.z) - M.rad < 150);
      if (!M.held && B.grab && near && fr % 15 === 0) w.add('KeyE');
      else if (M.held && gap > 260 && fr % 40 === 0) w.add('KeyK');
      else if (K.mem.shell || (K.state === 'stagger' && fr % 120 < 60)) { if (gap > 120) mv = [dx / d, dz / d]; else w.add('KeyK'); }
      else if (K.y > 160 || K.y < -150) { mv = [-dz / d, dx / d]; }
      else if (gap > 110) mv = [dx / d, dz / d];
      else { if (fr % 9 < 2) w.add('KeyJ'); if (busy && fr % 240 < 120) mv = [-dz / d, dx / d]; }
    }
    if (mv) { const fw = a3f(F.camYaw), rt = [Math.sin(F.camYaw), Math.cos(F.camYaw)], a = mv[0] * fw[0] + mv[1] * fw[1], b = mv[0] * rt[0] + mv[1] * rt[1]; if (a > 0.35) w.add('KeyW'); if (a < -0.35) w.add('KeyS'); if (b > 0.35) w.add('KeyD'); if (b < -0.35) w.add('KeyA'); }
    for (const c of this.keys) B.set(c, w.has(c));
  },
};
if (/[?&#]mute/.test(location.href)) { Sound.unlock = () => {}; }
window.addEventListener('pointerdown', () => canvas.focus());
function boot() { resize(); try { registerCustom(); } catch (e) { reportError(e); } if (R3) { try { R3.init(); } catch (e) { reportError(e); R3.on = false; document.body.classList.remove('r3'); } } setScene(new TitleScene(), true); requestAnimationFrame(frame); canvas.focus(); }
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot); else boot();
