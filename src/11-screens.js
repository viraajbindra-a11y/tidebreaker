// ===================== 11 SCREENS: run, title, select, briefing, hangar, ending =====================
const UPGRADES = [
  { id: 'plating', name: 'REINFORCED PLATING', desc: '+20% max hull.', icon: '', apply: m => m.hull *= 1.2 },
  { id: 'hydraulics', name: 'HYDRAULIC OVERCLOCK', desc: '+15% damage on everything.', icon: '', apply: m => m.dmg *= 1.15 },
  { id: 'capacitor', name: 'CAPACITOR BANK', desc: 'Weapon energy recharges 40% faster.', icon: '', apply: m => m.regen *= 1.4 },
  { id: 'neural', name: 'NEURAL AMPLIFIER', desc: 'Sync builds 30% faster. More OVERDRIVES!', icon: '', apply: m => m.sync *= 1.3 },
  { id: 'thrusters', name: 'THRUSTER FINS', desc: 'Dash recharges 35% faster.', icon: '', apply: m => m.dashCd *= 0.65 },
  { id: 'nanites', name: 'REPAIR NANITES', desc: 'Slowly repairs your hull during battle.', icon: '', apply: m => m.heal += 0.55 },
  { id: 'shock', name: 'SHOCK KNUCKLES', desc: 'Punches arc electricity for bonus damage.', icon: '', apply: m => m.shock = 1, once: true },
  { id: 'coolant', name: 'COOLANT LOOP', desc: 'Weapon costs 25% less energy.', icon: '', apply: m => m.cost *= 0.75 },
  { id: 'ablative', name: 'ABLATIVE ARMOR', desc: 'Take 15% less damage.', icon: '', apply: m => m.armor *= 0.85 },
  { id: 'afterburner', name: 'AFTERBURNER FISTS', desc: 'Rocket Punch hits 30% harder.', icon: '', apply: m => m.rocket *= 1.3 },
];
function unlockItem(key) { Save.data.unlocked = Save.data.unlocked || {}; Save.data.unlocked[key] = true; Save.save(); }
// GRAPHICS: FANCY -> FAST -> POTATO (for Chromebooks) -> FANCY
function gfxName() { return Save.data.potato ? 'POTATO (FOR CHROMEBOOKS)' : Save.data.lowfx ? 'FAST (NO SHADOWS)' : 'FANCY'; }
function cycleGfx() {
  const lvl = Save.data.potato ? 2 : Save.data.lowfx ? 1 : 0, nx = (lvl + 1) % 3;
  Save.data.lowfx = nx >= 1; Save.data.potato = nx === 2; Save.data.gfxSet = 1; if (nx < 2) Save.data.noAutoPotato = 1; Save.save();
  if (R3 && R3.setQuality) R3.setQuality(); resize();
}
const Run = {
  mode: 'story', wave: 1, hullFrac: 1, lastBoss: -1, newUnlocks: [],
  mech: 'aegis', diff: 'pilot', pilot: 'ROOKIE', stage: 0, ups: [], mods: {}, time: 0, score: 0, grades: [],
  begin(mech, diff, pilot, coop = false) {
    const st = this.startStage || 0; this.startStage = 0; // chapter select can start later in the story (with a few upgrades fitted)
    Object.assign(this, { mode: 'story', coop, mech, diff, pilot, stage: st, ups: st ? storyUps(st) : [], time: 0, score: 0, grades: [], partner: -1, roster: null }); this.rebuild(); this.persist();
    if (typeof STORY3 !== 'undefined' && STORY3.cinematic()) { Save.data.seenIntro = true; Save.save(); setScene(newFight(this.stage)); return; } // 3D: the chapter opens with its own scene
    if (!Save.data.seenIntro) { Save.data.seenIntro = true; Save.save(); setScene(new StoryScene(() => setScene(new BriefingScene()))); } else setScene(new BriefingScene());
  },
  beginTraining(mech) { Object.assign(this, { mode: 'training', coop: false, mech, diff: 'rookie', pilot: Save.data.name || 'ROOKIE', stage: 0, ups: [], time: 0, score: 0, grades: [], roster: null }); this.rebuild(); setScene(newFight(0)); },
  isDoubleFinale() { return this.mode === 'story' && this.stage === ACT2_START - 1 && (this.diff === 'legend' || !!this.coop); },
  beginRush(mech, diff, pilot) { Object.assign(this, { mode: 'rush', coop: false, roster: null, mech, diff, pilot, stage: 0, wave: 1, ups: [], time: 0, score: 0, grades: [], hullFrac: 1, lastBoss: -1 }); this.rebuild(); this.stage = this.pickBoss(); setScene(newFight(this.stage)); },
  pickBoss() { const w = this.wave, pool = w <= 2 ? [0, 1] : w <= 4 ? [0, 1, 2, 3] : w <= 6 ? [0, 1, 2, 3, 4] : BOSSES.map((b, i) => i); let k = pick(pool); if (k === this.lastBoss) k = pool[(pool.indexOf(k) + 1) % pool.length]; this.lastBoss = k; return k; },
  rebuild() { const m = { dmg: 1, hull: 1, regen: 1, sync: 1, dashCd: 1, cost: 1, heal: 0, shock: 0, armor: 1, rocket: 1 }; for (const id of this.ups) { const u = UPGRADES.find(u => u.id === id); if (u) u.apply(m); } this.mods = m; },
  persist() { if (this.mode !== 'story') return; Save.data.run = { coop: !!this.coop, mech: this.mech, diff: this.diff, pilot: this.pilot, stage: this.stage, ups: this.ups, time: this.time, score: this.score, grades: this.grades, partner: this.partner }; Save.save(); },
  resume() { const r = Save.data.run; if (!r) return; Object.assign(this, { partner: -1, roster: null }, r); this.mode = 'story'; this.rebuild(); setScene(typeof STORY3 !== 'undefined' && STORY3.cinematic() ? newFight(this.stage) : new BriefingScene()); },
  afterWin() {
    if (this.mode === 'training') { setScene(newFight(0)); return; }
    if (this.mode === 'rush') {
      this.hullFrac = Math.min(1, F.mech.hp / F.mech.maxHp + 0.5); this.score += 250 * this.wave; this.wave++; if ((this.wave - 1) % 2 === 0) this.hullFrac = 1;
      if (this.wave - 1 > (Save.data.rushBest || 0)) Save.data.rushBest = this.wave - 1; if (this.wave - 1 >= 10) Medals.give('rush10');
      if (this.wave - 1 >= 8 && !isUnlocked('solaris')) { unlockItem('solaris'); F.banner('SOLARIS UNLOCKED!', '#ffcf3a', 3); }
      Save.save(); this.stage = this.pickBoss();
      setScene((this.wave - 1) % 2 === 0 ? new HangarScene() : newFight(this.stage)); return;
    }
    if (this.stage >= BOSSES.length - 1) { // the end of Act II (AFTERSHOCK): the deep is quiet
      Save.data.run = null; Save.data.clears2 = (Save.data.clears2 || 0) + 1; Medals.give('aftershock'); this.newUnlocks = []; Save.save(); setScene(new AftershockCredits());
    } else if (this.stage === ACT2_START - 1) { // the end of Act I: the Rift is sealed (and Act II opens, ready to CONTINUE from the title screen)
      Save.data.run = null; Save.data.clears = (Save.data.clears || 0) + 1; Medals.give('story'); if (this.diff === 'legend') Medals.give('legend'); const key = this.diff; const best = Save.data.best[key]; if (!best || this.score > best.score) Save.data.best[key] = { score: this.score, time: this.time, mech: this.mech };
      this.newUnlocks = []; if (!isUnlocked('solaris')) { unlockItem('solaris'); this.newUnlocks.push('SECRET MECH: SOLARIS'); } if (!isUnlocked('gold')) { unlockItem('gold'); this.newUnlocks.push('GOLD LEAF PAINT'); }
      if (!Save.data.act2) { Save.data.act2 = 1; this.newUnlocks.push('ACT II: AFTERSHOCK'); }
      Save.data.run = { coop: !!this.coop, mech: this.mech, diff: this.diff, pilot: this.pilot, stage: ACT2_START, ups: this.ups, time: 0, score: 0, grades: [], partner: -1 };
      Save.save(); setScene(STORY3.cinematic() ? new CreditsScene() : new EndingScene());
    } else { this.stage++; this.persist(); setScene(STORY3.cinematic() ? new InterludeScene(STORY3.interlude(this.stage - 1)) : new HangarScene()); }
  },
};
function menuNav(sc, n, keyUp = 'navUp', keyDown = 'navDown') {
  if (hit(keyUp)) { sc.sel = (sc.sel + n - 1) % n; Sound.play('ui'); }
  if (hit(keyDown)) { sc.sel = (sc.sel + 1) % n; Sound.play('ui'); }
}
function clickRow(x, y0, dy, n, hw = 220) { if (!Input.mouse.click) return -1; for (let i = 0; i < n; i++) if (Math.abs(Input.mouse.x - x) < hw && Math.abs(Input.mouse.y - (y0 + i * dy)) < dy / 2) return i; return -1; }
function hoverRow(sc, x, y0, dy, n, hw = 220) { if (!Input.mouse.moved) return; Input.mouse.moved = false; for (let i = 0; i < n; i++) if (Math.abs(Input.mouse.x - x) < hw && Math.abs(Input.mouse.y - (y0 + i * dy)) < dy / 2) sc.sel = i; }
const SIL_COLS = { main: '#06080c', dark: '#000000', light: '#0c1016', trim: '#0c1016', glow: '#1c2636', accent: '#0c1016' };
function dummyMech(id, x) { const m = new Mech(id); m.x = x; m.face = 1; return m; }
function idlePose(m, t, k = 1) { // menus: in 3D a heroic stance (arms down, feet planted) so the face and chest show; side view keeps the guard
  const b = Math.sin(t * 2.2);
  m.pose = R3 && R3.on ? P({ crouch: 4 + b * 2, aN: 0.16 + b * 0.02, eN: 0.55, aF: 0.22 - b * 0.02, eF: 0.62, hN: 0.12, kN: 0.18, hF: -0.14, kF: 0.14, head: -0.04, glow: 0.2 + 0.2 * Math.sin(t * 3) })
    : P({ crouch: 6 + b * 2, aN: 0.35 + b * 0.03, aF: 0.6 - b * 0.03, glow: 0.2 + 0.2 * Math.sin(t * 3) });
}
function drawHangar(t) {
  Cam.screen();
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05080d'); g.addColorStop(0.7, '#111a24'); g.addColorStop(1, '#070a0f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(120,170,220,0.07)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -40; x < W + 40; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, GROUND); } for (let y = 40; y < GROUND; y += 64) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
  ctx.fillStyle = '#0c1118'; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.strokeStyle = 'rgba(255,200,60,0.5)'; ctx.lineWidth = 6; for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, GROUND + 6); ctx.lineTo(x + 30, GROUND + 6); ctx.stroke(); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) { const x = 300 + i * 340, sw = Math.sin(t * 0.4 + i) * 40; const gr = ctx.createLinearGradient(x, 0, x + sw, GROUND); gr.addColorStop(0, 'rgba(200,230,255,0.18)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 10, 0); ctx.lineTo(x + 10, 0); ctx.lineTo(x + sw + 160, GROUND); ctx.lineTo(x + sw - 160, GROUND); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  for (const x of [120, W - 120]) { ctx.fillStyle = '#0e141c'; ctx.fillRect(x - 24, 60, 48, GROUND - 60); ctx.fillStyle = '#1a2430'; for (let y = 80; y < GROUND; y += 40) ctx.fillRect(x - 24, y, 48, 6); if (Math.sin(t * 3 + x) > 0) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(x - 4, 70, 8, 8); } }
}
// camera shake (MORE OPTIONS): FULL / REDUCED / OFF. The 3D camera and the cockpit scale every shake, footfall bob and sway by it;
// Save.data.shake (read by Cam.shake) stays on unless it is OFF. Older saves that had shake switched off start at OFF.
const SHAKE_NAMES = ['OFF', 'REDUCED', 'FULL'];
function shakeLv() { const d = Save.data; return d.shakeLv === undefined ? (d.shake === false ? 0 : 2) : d.shakeLv; }
function cycleShake() { const l = (shakeLv() + 2) % 3; Save.data.shakeLv = l; Save.data.shake = l > 0; Save.save(); }
// ---------------- TITLE ----------------
class TitleScene {
  enter() { World.init('harbor'); Cam.x = 1100; Cam.z = 1; Cam.trauma = 0; Music.play('title'); this.sel = 0; this.t = 0; this.m = dummyMech('aegis', 760); this.help = false; this.more = false; this.items(); }
  items() {
    this.opts = [];
    if (this.more) { this.opts.push([() => 'GAME STYLE: ' + (R3 && R3.on ? 'FULL 3D' : 'CLASSIC 2D') + (R3 ? '' : '  (3D NEEDS INTERNET)'), () => { if (!R3) return; if (R3.on) { R3.on = false; document.body.classList.remove('r3'); Save.data.gfx = '2d'; } else { Save.data.gfx = '3d'; if (!R3.r) R3.init(); else { R3.on = true; document.body.classList.add('r3'); resize(); R3.setEnv(World.envName); } } Save.save(); }], [() => 'MUSIC: ' + (Save.data.music ? 'ON' : 'OFF'), () => { Save.data.music = !Save.data.music; Save.save(); Sound.applyVolume(); }], [() => 'SCREEN SHAKE: ' + SHAKE_NAMES[shakeLv()], () => cycleShake()], [() => 'GRAPHICS: ' + gfxName(), () => cycleGfx()], [() => 'CAMERA: ' + (Save.data.cockpit ? 'COCKPIT VIEW' : 'CHASE VIEW') + '  (V)', () => { Save.data.cockpit = !Save.data.cockpit; Save.save(); }], ['HOW TO PLAY', () => { this.more = false; this.help = true; this.items(); }], [() => 'SOUND: ' + (Save.data.mute ? 'OFF' : 'ON') + '   (M)', () => { Save.data.mute = !Save.data.mute; Save.save(); Sound.applyVolume(); }], ['WATCH THE INTRO', () => setScene(new StoryScene(() => setScene(new TitleScene())))], ['BACK', () => { this.more = false; this.sel = 0; this.items(); }]); return; }
    if (Save.data.run) { const a2 = Save.data.run.stage >= ACT2_START; this.opts.push([(a2 ? 'CONTINUE ACT II' : 'CONTINUE STORY') + ' — CHAPTER ' + (Save.data.run.stage + 1) + '/' + (a2 ? BOSSES.length : ACT2_START), () => Run.resume()]); }
    this.opts.push(['STORY MODE', () => { Run.startStage = 0; setScene(new SelectScene('story')); }]);
    if (Save.data.clears || (Save.data.storyMax || 0) > 0) this.opts.push(['CHAPTER SELECT', () => setScene(new ChapterSelectScene())]);
    this.opts.push( ['CO-OP DRIFT  (2 PILOTS)', () => { Run.startStage = 0; setScene(new SelectScene('coop')); }], ['CITY SANDBOX  (ROBOT OR MONSTER)', () => setScene(new RoamPickScene())], ['ONLINE  (PLAY WITH FRIENDS)', () => setScene(new OnlineScene())], ['RIFT RUSH  (ENDLESS)', () => setScene(new SelectScene('rush'))], ['MECH FORGE  (BUILD YOUR OWN)', () => setScene(new ForgeScene())], ['TRAINING  (PRACTICE MOVES)', () => setScene(new SelectScene('training'))], [() => 'MEDALS  (' + Medals.count() + ' / ' + MEDALS.length + ')', () => setScene(new MedalsScene())], ['MORE OPTIONS', () => { this.more = true; this.sel = 0; this.items(); }]);
  }
  rows() { return this.opts.length > 9 ? [372, 30] : [396, 34]; } // menu rows: tighter when the list is long
  update(dt) {
    this.t += dt; World.update(dt); Cam.update(dt, 1100, 1); World.focus = { x: 1500, y: 300 };
    if (this.help) { if (hit('confirm') || hit('back') || Input.mouse.click) { this.help = false; Sound.play('ui'); } return; }
    const [y0, dy] = this.rows(); menuNav(this, this.opts.length); hoverRow(this, W / 2, y0, dy, this.opts.length);
    const c = clickRow(W / 2, y0, dy, this.opts.length); if (c >= 0) this.sel = c;
    if (hit('confirm') || c >= 0) { Sound.play('confirm'); this.opts[this.sel][1](); }
  }
  draw() {
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); idlePose(this.m, this.t); R3W.renderTitle(this); R3W.vignette(); }
    else {
    World.drawBack();
    const ex = W * 0.8 - (Cam.x - 1100) * 0.3, ey = HORIZON + 4, blink = Math.sin(this.t * 0.7) > -0.9 ? 1 : 0;
    ctx.fillStyle = '#05080e'; blob([ex - 160, ey + 6, ex - 90, ey - 50, ex, ey - 74, ex + 80, ey - 46, ex + 150, ey + 6], '#04070c');
    if (blink) { eye(ex - 20, ey - 50, 3, '#ff9a3a', 0.9); eye(ex + 14, ey - 52, 3, '#ff9a3a', 0.9); }
    Cam.apply(); idlePose(this.m, this.t); drawMech(this.m); drawParts(false); World.drawWaterFront(); World.foam(this.m.x, 66); drawParts(true); World.drawFront();
    }
    txtGlow('TIDEBREAKER', W / 2, 150, 104, '#eaf6ff', '#3ad7ff', 'center', FONT_D, 1, 10);
    txt('GIANT ROBOTS  vs.  MONSTERS FROM THE DEEP', W / 2, 222, 20, '#ffcf8a', 'center', FONT_M, 1, 6);
    if (this.help) { drawHowTo(); return; }
    this.opts.forEach((o, i) => { const s = typeof o[0] === 'function' ? o[0]() : o[0]; txt((this.sel === i ? '{>}  ' : '') + s + (this.sel === i ? '  {<}' : ''), W / 2, this.rows()[0] + i * this.rows()[1], i === this.sel ? 24 : 20, this.sel === i ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3); });
    const best = Save.data.best[Object.keys(Save.data.best)[0]];
    if (Save.data.clears || Save.data.rushBest) txt((Save.data.clears ? 'RIFT SEALED {x}' + Save.data.clears : '') + (best ? '   ·   BEST SCORE ' + best.score : '') + (Save.data.rushBest ? '   ·   BEST RUSH WAVE ' + Save.data.rushBest : ''), W / 2, H - 22, 13, '#7ff', 'center', FONT_M, 1, 2);
    else txt('ENTER / CLICK TO SELECT   ·   ARROWS TO MOVE', W / 2, H - 22, 13, '#789', 'center', FONT_M, 1, 2);
    if (Save.data.mute) txt('SOUND IS OFF — PRESS M ANYTIME TO TURN IT ON', W / 2, 260, 14, '#9cf', 'center', FONT_M, 0.6 + 0.4 * Math.sin(this.t * 3), 2);
    if (R3 && R3.autoPotato && R3.potato && !this.more) txt('POTATO MODE IS ON FOR THIS COMPUTER (SMOOTHER GRAPHICS)  ·  CHANGE IT IN MORE OPTIONS', W / 2, 286, 13, '#ffcf3a', 'center', FONT_M, Math.min(1, Math.max(0, 14 - this.t)), 2);
    drawTouchButtons(false);
  }
}
function drawHowTo() {
  ctx.fillStyle = 'rgba(2,8,14,0.9)'; ctx.fillRect(140, 250, W - 280, 452); ctx.strokeStyle = '#7ff'; ctx.strokeRect(140, 250, W - 280, 452);
  txtGlow('PILOT TRAINING', W / 2, 284, 30, '#fff', '#7ff', 'center', FONT_D, 1, 4);
  const L = R3 && R3.on ? [
    ['W A S D  or  arrows', 'Walk anywhere (the camera follows)'], ['J  or  left click', 'Punch — tap 3 times for a combo'], ['K  (hold)', 'ROCKET PUNCH — hold to charge, let go to fire'], ['L', 'Weapon — uses energy (blue bar)'],
    ['SHIFT  or  right click', 'Block. Tap it just before a hit to PARRY'], ['SPACE', 'Dash — sidestep attacks, dash THROUGH shockwaves'], ['E', 'Grab a ship or container (J swing, K throw)'], ['Q', 'OVERDRIVE super move when SYNC is full'], ['V', 'COCKPIT VIEW — pilot it from inside the head'], ['P / ESC', 'Pause      ·      M  sound on/off'],
  ] : [
    ['A / D  or  {<} / {>}', 'Walk your mech'], ['J  or  Z', 'Punch — tap 3 times for a combo'], ['K  or  X  (hold)', 'ROCKET PUNCH — hold to charge, let go to fire'], ['L  or  C', 'Weapon — uses energy (blue bar)'],
    ['S  or  {v}', 'Block. Tap it just before a hit to PARRY'], ['SPACE  or  SHIFT', 'Dash — dodge attacks, even slip through the monster'], ['W  or  {^}', 'Grab a ship or container (J swing, K throw)'], ['I  or  V', 'OVERDRIVE super move when SYNC is full'], ['P / ESC', 'Pause      ·      M  sound on/off'],
  ];
  L.forEach((r, i) => { txt(r[0], W / 2 - 40, 324 + i * 29, 17, '#ffd23a', 'right', FONT_M); txt(r[1], W / 2, 324 + i * 29, 17, '#dfe', 'left', FONT_M); });
  txt(R3 && R3.on ? 'YELLOW zone on the water = block it.  RED zone = can\'t block, get OUT of it!' : 'YELLOW glow = you can block it.   RED warning = can\'t block, DASH away!', W / 2, 632, 16, '#ff9a9a', 'center', FONT_M);
  txt('Gamepads work too. Press ENTER to go back.', W / 2, 668, 14, '#789', 'center', FONT_M);
}
// ---------------- SELECT ----------------
class SelectScene {
  constructor(mode = 'story') { this.mode = mode; }
  enter() { this.step = 0; this.mi = Math.max(0, MECH_ORDER.indexOf(Run.mech)); if (!this.ok(MECH_ORDER[this.mi])) this.mi = 0; this.di = 1; this.name = Save.data.name || ''; this.t = 0; this.lockT = 0; this.mechs = MECH_ORDER.map(id => dummyMech(id, W / 2)); Music.play('hangar'); Cam.x = W / 2; Cam.z = 1; Cam.trauma = 0; Cam.sx = Cam.sy = 0; Input.textTarget = null; }
  ok(id) { return !MECHS[id].locked || isUnlocked(id); }
  paint(dir) { const id = MECH_ORDER[this.mi]; if (!this.ok(id)) return; const avail = PAINTS.filter(p => !p.unlock || isUnlocked(p.unlock)); let i = avail.findIndex(p => p.id === paintOf(id).id); i = (i + dir + avail.length) % avail.length; Save.data.paint = Save.data.paint || {}; Save.data.paint[id] = avail[i].id; Save.save(); this.mechs[this.mi].cols = mechCols(id); Sound.play('ui', 2); }
  update(dt) {
    this.t += dt; this.lockT -= dt; Cam.x = W / 2; Cam.z = 1; const n = MECH_ORDER.length;
    if (this.step === 0) {
      if (hit('navLeft')) { this.mi = (this.mi + n - 1) % n; Sound.play('ui'); } if (hit('navRight')) { this.mi = (this.mi + 1) % n; Sound.play('ui'); }
      if (hit('navUp')) this.paint(-1); if (hit('navDown')) this.paint(1);
      if (Input.mouse.click) { if (Input.mouse.x < 300) { this.mi = (this.mi + n - 1) % n; Sound.play('ui'); } else if (Input.mouse.x > W - 300) { this.mi = (this.mi + 1) % n; Sound.play('ui'); } else if (Input.mouse.y > H - 110) this.paint(1); else this.choose(); }
      if (hit('confirm')) this.choose(); if (hit('back')) setScene(new TitleScene());
      if (Input.pressed.has('KeyF')) { Sound.play('confirm'); const mode = this.mode; setScene(new ForgeScene(() => new SelectScene(mode))); }
    } else if (this.step === 1) {
      menuNav(this, 3, 'navUp', 'navDown'); this.di = this.sel;
      const c = clickRow(W / 2, 300, 90, 3, 320); if (c >= 0) { this.di = this.sel = c; this.go(2); }
      if (hit('confirm')) this.go(2); if (hit('back')) this.go(0);
    } else if (this.step === 2) { if (Input.mouse.click || Input.pressed.has('TTap')) this.launch(); }
  }
  choose() { if (!this.ok(MECH_ORDER[this.mi])) { Sound.play('ui', 3); this.lockT = 0.8; return; } if (this.mode === 'training') { Sound.play('confirm'); Run.beginTraining(MECH_ORDER[this.mi]); return; } this.go(1); }
  go(s) {
    Sound.play('confirm'); this.step = s; if (s === 1) this.sel = this.di;
    if (s === 2) { Input.clearAll(); Input.textTarget = (e) => { if (e.key === 'Enter') this.launch(); else if (e.key === 'Escape') { Input.textTarget = null; this.step = 1; } else if (e.key === 'Backspace') this.name = this.name.slice(0, -1); else if (/^[a-zA-Z0-9 \-]$/.test(e.key) && this.name.length < 10) { this.name += e.key.toUpperCase(); Sound.play('ui', 2); } }; }
  }
  launch() { Input.textTarget = null; Input.clearAll(); const nm = (this.name.trim() || 'ROOKIE').toUpperCase(); Save.data.name = nm; Save.save(); Sound.play('confirm'); const m = MECH_ORDER[this.mi], dd = ['rookie', 'pilot', 'legend'][this.di]; if (this.mode === 'rush') Run.beginRush(m, dd, nm); else Run.begin(m, dd, nm, this.mode === 'coop'); }
  draw() {
    if (R3 && R3.on) ctx.clearRect(0, 0, W, H); else drawHangar(this.t);
    const n = MECH_ORDER.length, id = MECH_ORDER[this.mi], d = MECHS[id], m = this.mechs[this.mi], ok = this.ok(id);
    if (!ok) m.cols = SIL_COLS;
    const c = m.cols;
    if (R3 && R3.on) { idlePose(m, this.t); R3W.renderShowroom(m, this.t, { spin: this.step === 0 }); R3W.vignette(); } else { Cam.apply(); idlePose(m, this.t); m.face = 1; drawMech(m); Cam.screen(); }
    const heads = this.mode === 'training' ? ['TRAINING — CHOOSE YOUR MECH', '', ''] : this.mode === 'coop' ? ['CO-OP DRIFT — CHOOSE YOUR MECH', 'CHOOSE DIFFICULTY', 'PILOT 1 CALLSIGN (PILOT 2 IS YOUR FRIEND!)'] : this.mode === 'rush' ? ['RIFT RUSH — CHOOSE YOUR MECH', 'CHOOSE DIFFICULTY', 'ENTER YOUR PILOT CALLSIGN'] : ['CHOOSE YOUR MECH', 'CHOOSE DIFFICULTY', 'ENTER YOUR PILOT CALLSIGN'];
    txtGlow(heads[this.step], W / 2, 50, 34, '#fff', '#7ff', 'center', FONT_D, 1, 5);
    if (this.step === 0) {
      if (!ok) {
        txtGlow('? ? ?', 250, 170, 52, '#fff', '#556', 'center', FONT_D, 1, 4); txt('SECRET MECH — LOCKED', 250, 214, 16, this.lockT > 0 ? '#ff5a5a' : '#ff9a9a', 'center', FONT_M, 1, 3);
        wrapLines('Beat the 5-mission campaign, or reach wave 8 in RIFT RUSH, to unlock it.', 330, 15).forEach((l, i) => txt(l, 250, 260 + i * 22, 15, '#cde', 'center', FONT_M));
      } else {
        txtGlow(d.name, 250, 170, 52, '#fff', c.glow, 'center', FONT_D, 1, 4); txt(d.role, 250, 214, 16, c.glow, 'center', FONT_M, 1, 4);
        wrapLines(d.desc, 330, 15).forEach((l, i) => txt(l, 250, 260 + i * 22, 15, '#cde', 'center', FONT_M));
        ['POWER', 'ARMOR', 'SPEED'].forEach((st, i) => { txt(st, 110, 360 + i * 34, 14, '#9ab', 'left', FONT_M, 1, 2); for (let k = 0; k < 5; k++) { ctx.fillStyle = k < d.stats[i] ? c.glow : 'rgba(255,255,255,0.1)'; ctx.fillRect(220 + k * 32, 352 + i * 34, 26, 14); } });
        txt('WEAPON', W - 250, 220, 13, '#9ab', 'center', FONT_M, 1, 3); txt(d.weapon, W - 250, 246, 22, '#fff', 'center', FONT_D, 1, 2);
        txt('OVERDRIVE', W - 250, 300, 13, '#9ab', 'center', FONT_M, 1, 3); txt(d.ult, W - 250, 326, 22, c.glow, 'center', FONT_D, 1, 2);
        txt('CO-PILOT', W - 250, 380, 13, '#9ab', 'center', FONT_M, 1, 3); txt(d.copilot, W - 250, 406, 22, '#fff', 'center', FONT_D, 1, 2);
        txtGlow('PAINT:  ' + paintOf(id).name + '   {^} {v}', W / 2, H - 76, 20, '#fff', c.glow, 'center', FONT_D, 1, 3);
      }
      txt('{<}', 70, H / 2, 50, '#7ff', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 4)); txt('{>}', W - 70, H / 2, 50, '#7ff', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 4));
      txt((this.mi + 1) + ' / ' + n + '     {<} {>} switch mech     {^} {v} change paint     F  mech forge     ENTER choose', W / 2, H - 30, 15, '#9ab', 'center', FONT_M, 1, 2);
    } else if (this.step === 1) {
      ctx.fillStyle = 'rgba(2,8,14,0.75)'; ctx.fillRect(W / 2 - 340, 240, 680, 290);
      ['rookie', 'pilot', 'legend'].forEach((k, i) => { const D2 = DIFF[k], sl = this.di === i; if (sl) { ctx.fillStyle = 'rgba(127,255,255,0.12)'; ctx.fillRect(W / 2 - 330, 300 + i * 90 - 40, 660, 80); }
        txt(D2.name, W / 2 - 300, 290 + i * 90, 30, sl ? '#ffd23a' : '#9ab', 'left', FONT_D, 1, 4); txt(D2.desc, W / 2 - 300, 322 + i * 90, 15, sl ? '#fff' : '#789', 'left', FONT_M); });
      txt('{^} {v} to choose     ENTER to confirm     ESC to go back', W / 2, H - 30, 15, '#9ab', 'center', FONT_M, 1, 2);
    } else {
      ctx.fillStyle = 'rgba(2,8,14,0.8)'; ctx.fillRect(W / 2 - 340, 260, 680, 220);
      txt('Type your name — your co-pilot will call you by it!', W / 2, 300, 16, '#cde', 'center', FONT_M);
      const cur = Math.sin(this.t * 6) > 0 ? '_' : ' ';
      txtGlow((this.name || '') + cur, W / 2, 370, 56, '#fff', c.glow, 'center', FONT_D, 1, 6);
      txt('ENTER to launch   ·   leave empty to be "ROOKIE"', W / 2, 440, 15, '#9ab', 'center', FONT_M);
    }
  }
}
// ---------------- BRIEFING ----------------
class BriefingScene {
  enter() { this.t = 0; this.def = BOSSES[Run.stage]; this.k = new Kaiju(this.def, DIFF[Run.diff]); this.k.x = 0; this.k.face = -1; Music.play('title'); this.two = Run.isDoubleFinale() ? BOSSES[finalePartner()] : null; }
  update(dt) { this.t += dt; this.k.a.ph += dt; this.k.a.breathe = Math.sin(this.k.a.ph * 2); if ((hit('confirm') || Input.mouse.click) && this.t > 0.6) { Sound.play('confirm'); Run.persist(); setScene(newFight(Run.stage)); } if (hit('back')) setScene(new TitleScene()); }
  draw() {
    Cam.screen(); const def = this.def;
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); R3W.renderHolo(this.k, this.t); R3W.vignette(); const sh = ctx.createLinearGradient(0, 0, W * 0.6, 0); sh.addColorStop(0, 'rgba(2,6,12,0.85)'); sh.addColorStop(1, 'rgba(2,6,12,0)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W * 0.6, H); }
    else {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#020509'); g.addColorStop(1, '#0a1622'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(90,200,255,0.08)'; ctx.beginPath(); for (let x = 0; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    // hologram of kaiju
    ctx.save(); ctx.translate(W * 0.7, 610); const sc = 0.95 * Math.min(1, 430 / def.height); ctx.scale(-sc * (def.scale || 1), sc * (def.scale || 1)); ctx.globalAlpha = 0.85;
    ctx.filter = 'grayscale(1) brightness(1.4) sepia(1) hue-rotate(150deg) saturate(3)'; try { def.draw(this.k, this.k.a); } catch (e) { } ctx.filter = 'none'; ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const sy = 160 + ((this.t * 160) % 470); ctx.fillStyle = 'rgba(90,220,255,0.12)'; ctx.fillRect(W * 0.45, sy, W * 0.52, 6); ctx.restore();
    ctx.strokeStyle = 'rgba(90,220,255,0.5)'; ctx.beginPath(); ctx.ellipse(W * 0.7, 612, 260, 30, 0, 0, TAU); ctx.stroke();
    }
    txt('MISSION ' + (Run.stage + 1) + ' / ' + (Run.stage < ACT2_START ? ACT2_START : BOSSES.length), 80, 90, 18, '#7ff', 'left', FONT_M, 1, 6);
    txt('CODENAME', 80, 150, 14, '#ff9a9a', 'left', FONT_M, 1, 6);
    txtGlow(def.name, 80, 200, 70, '#fff', def.blood, 'left', FONT_D, 1, 6);
    txt('THREAT CLASS ' + def.cls + '   ·   ' + ENVS[def.env].label, 80, 252, 16, '#ffd0a0', 'left', FONT_M, 1, 3);
    if (this.two) txtGlow('DOUBLE EVENT: ' + this.two.name + ' IS COMING TOO', 80, 286, 20, '#ff5a5a', '#ff2a2a', 'left', FONT_D, 0.75 + 0.25 * Math.sin(this.t * 5), 3);
    txt('FIELD INTEL', 80, 320, 14, '#7ff', 'left', FONT_M, 1, 4);
    wrapLines(def.intel, 470, 18).forEach((l, i) => txt(l, 80, 352 + i * 28, 18, '#e8f4ff', 'left', FONT_M));
    const md = MECHS[Run.mech];
    txt('PILOTS: ' + Run.pilot + ' + ' + md.copilot + '   ·   MECH: ' + md.name + '   ·   ' + DIFF[Run.diff].name, 80, 560, 14, '#9ab', 'left', FONT_M, 1, 2);
    if (Run.ups.length) txt('UPGRADES: ' + Run.ups.map(id => UPGRADES.find(u => u.id === id).name).join(', '), 80, 586, 12, '#7f9', 'left', FONT_M);
    txt('PRESS ENTER TO LAUNCH', 80, 650, 24, '#ffd23a', 'left', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 5), 4);
  }
}
// ---------------- HANGAR (upgrades) ----------------
class HangarScene {
  enter() {
    this.t = 0; this.sel = 1; this.m = dummyMech(Run.mech, 220); Music.play('hangar'); Cam.x = W / 2; Cam.z = 1; Cam.sx = Cam.sy = 0;
    const pool = UPGRADES.filter(u => !(u.once && Run.ups.includes(u.id))); this.cards = [];
    while (this.cards.length < 3 && pool.length) this.cards.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  update(dt) {
    this.t += dt; Cam.x = W / 2;
    menuNav(this, 3, 'navLeft', 'navRight');
    let c = -1; if (Input.mouse.click) for (let i = 0; i < 3; i++) if (Math.abs(Input.mouse.x - (560 + i * 250)) < 115 && Math.abs(Input.mouse.y - 400) < 150) c = i;
    if (c >= 0) this.sel = c;
    if ((hit('confirm') || c >= 0) && this.t > 0.5) { Sound.play('confirm'); Run.ups.push(this.cards[this.sel].id); Run.rebuild(); Run.persist(); setScene(Run.mode === 'rush' || (Run.mode === 'story' && STORY3.cinematic()) ? newFight(Run.stage) : new BriefingScene()); }
  }
  draw() {
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); idlePose(this.m, this.t); if (Math.sin(this.t * 9) > 0.3) FX.sparks(rand(-60, 60), GROUND - rand(200, 320), 2, -1, '#ffd27a', 5); R3W.renderShowroom(this.m, this.t, { x: 0, cx: 330, spin: false }); R3W.vignette(); }
    else {
    drawHangar(this.t);
    Cam.apply(); idlePose(this.m, this.t); drawMech(this.m); Cam.screen();
    if (Math.sin(this.t * 9) > 0.3) FX.sparks(260, 360 + Math.sin(this.t) * 80, 2, -1, '#ffd27a', 5);
    Cam.apply(); drawParts(true); Cam.screen();
    }
    txtGlow(Run.mode === 'rush' ? 'WAVE CLEARED' : 'REPAIRS COMPLETE', W / 2 + 120, 70, 40, '#fff', '#7f9', 'center', FONT_D, 1, 5);
    txt('Choose one upgrade for ' + MECHS[Run.mech].name + ' before the next mission', W / 2 + 120, 116, 16, '#cde', 'center', FONT_M);
    this.cards.forEach((u, i) => {
      const x = 560 + i * 250, y = 400, s = this.sel === i, k = s ? 1.06 : 1;
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      ctx.fillStyle = s ? 'rgba(20,60,70,0.92)' : 'rgba(8,18,26,0.85)'; ctx.fillRect(-110, -150, 220, 300); ctx.strokeStyle = s ? '#7ff' : '#345'; ctx.lineWidth = s ? 3 : 1.5; ctx.strokeRect(-110, -150, 220, 300);
      drawIcon(u.id, 0, -80, 64, '#fff', s ? '#7ff' : '#345');
      wrapLines(u.name, 190, 17, FONT_D).forEach((l, j) => txt(l, 0, -10 + j * 22, 17, s ? '#ffd23a' : '#cde', 'center', FONT_D, 1, 1));
      wrapLines(u.desc, 190, 14).forEach((l, j) => txt(l, 0, 50 + j * 20, 14, '#dfe', 'center', FONT_M));
      ctx.restore();
    });
    txt('{<} {>} to choose   ·   ENTER to install', W / 2 + 120, H - 64, 15, '#9ab', 'center', FONT_M, 1, 2);
    txt(Run.mode === 'rush' ? 'NEXT: WAVE ' + Run.wave + ' — ' + BOSSES[Run.stage].name : 'NEXT: MISSION ' + (Run.stage + 1) + ' — ' + BOSSES[Run.stage].name, W / 2 + 120, 160, 14, '#ff9a9a', 'center', FONT_M, 1, 3);
    const prev = BOSSES[Run.mode === 'rush' ? Math.max(0, Run.lastBoss) : Math.max(0, Run.stage - 1)], md = MECHS[Run.mech];
    const news = 'BREAKING NEWS   {d}   ' + prev.name + ' DEFEATED BY ' + md.name + '   {d}   PILOTS ' + Run.pilot + ' AND ' + md.copilot + ' HAILED AS HEROES   {d}   HARBOR CLEANUP CREWS WORK THROUGH THE NIGHT   {d}   SCIENTISTS WARN THE RIFT IS GROWING   {d}   ';
    ctx.fillStyle = '#b01e2a'; ctx.fillRect(0, H - 34, W, 34); ctx.fillStyle = '#fff'; ctx.fillRect(0, H - 34, 130, 34); txt('LIVE', 65, H - 17, 18, '#b01e2a', 'center', FONT_D, 1, 3);
    ctx.save(); ctx.beginPath(); ctx.rect(130, H - 34, W - 130, 34); ctx.clip(); ctx.font = '16px ' + FONT_D; const tw = ctx.measureText(news).width; const ox = 130 + (W - 130) - ((this.t * 110) % (tw + W - 130));
    txt(news + news, ox, H - 17, 16, '#fff', 'left', FONT_D, 1, 1); ctx.restore();
  }
}
// ---------------- ENDING ----------------
class EndingScene {
  enter() { World.init('dawn'); this.t = 0; this.m = dummyMech(Run.mech, 640); this.m.pose = P({}); Cam.x = 1050; Cam.z = 1; Music.play('ending'); Sound.setRain(0); }
  update(dt) { this.t += dt; World.update(dt); Cam.update(dt, 1050 + Math.min(this.t, 20) * 3, 1); World.focus = { x: 1400, y: 300 }; if ((hit('confirm') || Input.mouse.click) && this.t > 4) { Sound.play('confirm'); setScene(new TitleScene()); } }
  draw() {
    const u = Math.min(1, this.t / 2); this.m.pose = poseMix(P({}), P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.2, glow: 0.6 }), easeInOut(clamp((this.t - 2) / 1.5, 0, 1)));
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); R3W.renderEnding(this); R3W.vignette(); } else { World.drawBack(); Cam.apply(); drawMech(this.m); drawParts(false); World.drawWaterFront(); World.foam(this.m.x, 66); World.drawFront(); }
    const lines = [['THE RIFT IS SEALED', 54], ['The storm is over. The coast is safe.', 20], ['', 10], ['PILOTS', 14], [Run.pilot + '  &  ' + MECHS[Run.mech].copilot, 26], ['MECH: ' + MECHS[Run.mech].name + '   ·   ' + DIFF[Run.diff].name, 16], ['', 10], ['TOTAL TIME  ' + fmtTime(Run.time) + '      SCORE  ' + Run.score, 18], ['GRADES  ' + Run.grades.join('  '), 18], ['', 10], ['THANK YOU FOR PLAYING TIDEBREAKER', 20]];
    let y = 120; lines.forEach((l, i) => { const a = clamp((this.t - 1 - i * 0.5) * 1.5, 0, 1); if (l[0]) (i === 0 ? txtGlow(l[0], W * 0.63, y, l[1], '#fff', '#ffcf8a', 'center', FONT_D, a, 6) : txt(l[0], W * 0.63, y, l[1], i === 3 ? '#ffcf8a' : '#fff', 'center', i === 4 || i === 10 ? FONT_D : FONT_M, a, 2)); y += l[1] + 18; });
    if (Run.newUnlocks && Run.newUnlocks.length && this.t > 6) txtGlow('UNLOCKED:  ' + Run.newUnlocks.join('   +   '), W * 0.63, H - 80, 18, '#ffcf3a', '#ff8a00', 'center', FONT_D, Math.min(1, this.t - 6), 2);
    if (this.t > 4) txt('PRESS ENTER', W * 0.63, H - 40, 18, '#fff', 'center', FONT_D, 0.5 + 0.5 * Math.sin(this.t * 4), 4);
  }
}
