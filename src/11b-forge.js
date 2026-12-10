// ===================== 11b MECH FORGE: design your own robot, part by part =====================
// A saved design becomes MECHS.custom: a real playable robot (its own frame stats, weapon, overdrive, paint and markings).
const FORGE_PARTS = {
  frame: [['light', 'LIGHT FRAME'], ['medium', 'MEDIUM FRAME'], ['heavy', 'HEAVY FRAME']],
  head: [['crest', 'CREST HELM'], ['bunker', 'BUNKER HELM'], ['fins', 'FIN BLADE'], ['halo', 'HALO CROWN'], ['visor', 'WRAP VISOR'], ['horned', 'HORNED HELM'], ['knight', 'KNIGHT HELM'], ['dome', 'DIVER DOME'], ['crescent', 'CRESCENT HELM'], ['scope', 'SCOPE HEAD']],
  core: [['hex', 'HEX REACTOR'], ['vent', 'FURNACE GRILLE'], ['vee', 'VEE CORE'], ['sun', 'SUN CORE'], ['ring', 'RING CORE'], ['twin', 'TWIN CELLS']],
  paul: [['round', 'LAYERED GUARDS'], ['pods', 'MISSILE RACKS'], ['blade', 'BLADE PADS'], ['sweep', 'SWEPT PLATES'], ['spikes', 'SPIKED GUARDS'], ['shield', 'HEATER SHIELDS']],
  back: [['thrusters', 'TWIN THRUSTERS'], ['stacks', 'EXHAUST STACKS'], ['wings', 'WING BLADES'], ['halo', 'HALO RING'], ['fins', 'DORSAL FINS'], ['reactor', 'POWER CELL'], ['dorsal', 'DORSAL FIN'], ['glaive', 'SLUNG GLAIVE'], ['railgun', 'SHOULDER RAIL']],
  weapon: [['aegis', 'PLASMA CANNON'], ['anvil', 'MISSILE PODS'], ['kestrel', 'RAIL DARTS'], ['solaris', 'SUN LANCE'], ['orca', 'HARPOON'], ['halberd', 'GLAIVE THROW'], ['tempest', 'RAIL CANNON']],
  ult: [['aegis', 'ARC BLADE'], ['anvil', 'SEISMIC SLAM'], ['kestrel', 'STORM FLURRY'], ['solaris', 'SUPERNOVA'], ['orca', 'BREACHING SLAM'], ['halberd', 'CRESCENT STORM'], ['tempest', 'ORBITAL LANCE']],
};
const FORGE_MAIN = ['#2c6bd6', '#b3262e', '#6b7a3a', '#e9ecef', '#c9962a', '#2b3142', '#e0662a', '#6a3ab0', '#1f8a7a', '#4a4f58', '#d4a72c', '#d0508f', '#1d2430', '#8a2be2', '#1fa3b3', '#8fd12a', '#ff7ab8', '#7a5a3a', '#3b4f2a', '#b8c4d0', '#0f6b4a', '#ff4a1a'];
const FORGE_TRIM = ['#dfe7f2', '#c9c2a8', '#d4a72c', '#2b1c3a', '#3ab0ff', '#14161a', '#ff9a3a', '#8a8f98', '#e8e2d8', '#7a1f1f', '#ffcf3a', '#c0c0c8', '#1f8a7a', '#ff5a8a'];
const FORGE_GLOW = ['#5ff3ff', '#ff7a2a', '#ff4fd8', '#ffcf3a', '#7dff5a', '#b05cff', '#ff3a4a', '#ffffff', '#3a8bff', '#ff9a3a', '#7affd0', '#ffd0f0'];
const FORGE_NAME_A = ['IRON', 'STORM', 'TITAN', 'NOVA', 'RAPTOR', 'GRANITE', 'VOLT', 'CRIMSON', 'ATLAS', 'TIDE', 'HAVOC', 'ORBIT', 'BASTION', 'EMBER', 'COBALT', 'ONYX'];
const FORGE_NAME_B = ['RAIDER', 'GUARD', 'HAMMER', 'BREAKER', 'SENTINEL', 'FURY', 'TALON', 'WALKER', 'KNIGHT', 'SPARK', 'REAVER', 'MAUL', 'VANGUARD', 'WARDEN', 'COMET'];
const FRAME_STATS = { light: { hull: 86, speed: 1.28, power: 0.92, scale: 0.95, stats: [2, 2, 5] }, medium: { hull: 104, speed: 1.05, power: 1.05, scale: 1, stats: [3, 3, 3] }, heavy: { hull: 130, speed: 0.82, power: 1.24, scale: 1.08, stats: [5, 5, 1] } };
function defaultCustom() { return { name: 'IRON WARDEN', frame: 'medium', head: 'crest', core: 'hex', paul: 'round', back: 'thrusters', weapon: 'aegis', ult: 'aegis', main: 0, trim: 0, glow: 0, num: 42 }; }
function customCols(c) { const main = FORGE_MAIN[c.main] || FORGE_MAIN[0], glow = FORGE_GLOW[c.glow] || FORGE_GLOW[0]; return { main, dark: mixHex(main, '#000000', 0.55), light: mixHex(main, '#ffffff', 0.38), trim: FORGE_TRIM[c.trim] || FORGE_TRIM[0], glow, accent: glow }; }
const partName = (k, v) => (FORGE_PARTS[k].find(p => p[0] === v) || FORGE_PARTS[k][0])[1];
function customDef(c, id) {
  const fs = FRAME_STATS[c.frame] || FRAME_STATS.medium;
  return Object.assign({ id, name: c.name || 'CUSTOM', role: 'CUSTOM ' + (c.frame || 'medium').toUpperCase() + ' FRAME', copilot: 'ECHO', weapon: partName('weapon', c.weapon), ult: partName('ult', c.ult),
    desc: 'Your own design, forged part by part in the Mech Forge.', cols: customCols(c), core: c.core, wkind: c.weapon, ukind: c.ult, fast: c.frame === 'light', heavy: c.frame === 'heavy',
    spec: { frame: c.frame, head: c.head, core: c.core, paul: c.paul, back: c.back, weapon: c.weapon, num: String(c.num).padStart(2, '0') } }, fs);
}
function registerCustom() {
  const c = Save.data.custom;
  if (!c) { delete MECHS.custom; const i = MECH_ORDER.indexOf('custom'); if (i >= 0) MECH_ORDER.splice(i, 1); return; }
  MECHS.custom = customDef(c, 'custom'); if (!MECH_ORDER.includes('custom')) MECH_ORDER.push('custom');
}
class ForgeScene {
  constructor(back) { this.back = back || (() => new TitleScene()); }
  enter() {
    this.t = 0; this.sel = 0; this.typing = false; this.saved = 0; Music.play('hangar');
    this.draft = Object.assign(defaultCustom(), Save.data.custom || {}); this.m = null; this.apply();
    this.rows = [['NAME', 'name'], ['FRAME', 'part', 'frame'], ['HEAD', 'part', 'head'], ['CHEST CORE', 'part', 'core'], ['SHOULDERS', 'part', 'paul'], ['BACK', 'part', 'back'], ['WEAPON', 'part', 'weapon'], ['OVERDRIVE', 'part', 'ult'],
      ['ARMOR PAINT', 'col', 'main', FORGE_MAIN], ['TRIM PAINT', 'col', 'trim', FORGE_TRIM], ['GLOW', 'col', 'glow', FORGE_GLOW], ['UNIT NUMBER', 'num'], ['RANDOMIZE', 'act', 'rand'], ['SAVE & EXIT', 'act', 'save']];
  }
  apply() { MECHS.__draft = customDef(this.draft, '__draft'); if (this.m && R3M) R3M.dispose(this.m); this.m = dummyMech('__draft', 0); this.m.cols = MECHS.__draft.cols; }
  randName() { this.draft.name = pick(FORGE_NAME_A) + ' ' + pick(FORGE_NAME_B); }
  change(dir) {
    const r = this.rows[this.sel], c = this.draft;
    if (r[1] === 'part') { const L = FORGE_PARTS[r[2]], i = L.findIndex(p => p[0] === c[r[2]]); c[r[2]] = L[(i + dir + L.length) % L.length][0]; }
    else if (r[1] === 'col') c[r[2]] = (c[r[2]] + dir + r[3].length) % r[3].length;
    else if (r[1] === 'num') c.num = (c.num + dir + 100) % 100;
    else if (r[1] === 'name') this.randName();
    else return;
    Sound.play('ui'); this.apply();
  }
  act() {
    const r = this.rows[this.sel];
    if (r[1] === 'name') { this.typing = true; Input.clearAll(); Input.textTarget = e => { if (e.key === 'Enter' || e.key === 'Escape') { this.typing = false; Input.textTarget = null; Input.clearAll(); this.apply(); } else if (e.key === 'Backspace') this.draft.name = this.draft.name.slice(0, -1); else if (/^[a-zA-Z0-9 \-]$/.test(e.key) && this.draft.name.length < 14) this.draft.name += e.key.toUpperCase(); }; Sound.play('confirm'); return; }
    if (r[2] === 'rand') { const c = this.draft; for (const k in FORGE_PARTS) c[k] = pick(FORGE_PARTS[k])[0]; c.main = Math.floor(rand(FORGE_MAIN.length)); c.trim = Math.floor(rand(FORGE_TRIM.length)); c.glow = Math.floor(rand(FORGE_GLOW.length)); c.num = Math.floor(rand(100)); this.randName(); Sound.play('confirm'); this.apply(); return; }
    if (r[2] === 'save') { this.draft.name = (this.draft.name.trim() || 'CUSTOM').toUpperCase(); Save.data.custom = Object.assign({}, this.draft); Save.save(); registerCustom(); Medals.give('forge'); Run.mech = 'custom'; Sound.play('ultStart'); setScene(this.back()); return; }
    this.change(1);
  }
  update(dt) {
    this.t += dt; if (this.typing) return;
    const n = this.rows.length;
    if (hit('navUp')) { this.sel = (this.sel + n - 1) % n; Sound.play('ui'); } if (hit('navDown')) { this.sel = (this.sel + 1) % n; Sound.play('ui'); }
    if (hit('navLeft')) this.change(-1); if (hit('navRight')) this.change(1);
    if (Input.mouse.click) { const i = Math.floor((Input.mouse.y - 112) / 36); if (Input.mouse.x < 560 && i >= 0 && i < n) { if (this.sel !== i) { this.sel = i; Sound.play('ui'); } else if (this.rows[i][1] === 'act' || this.rows[i][1] === 'name') this.act(); else this.change(Input.mouse.x < 330 ? -1 : 1); } }
    if (hit('confirm')) this.act();
    if (hit('back')) { Sound.play('ui'); setScene(this.back()); }
  }
  draw() {
    const d = MECHS.__draft, c = d.cols, m = this.m;
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); idlePose(m, this.t); R3W.renderShowroom(m, this.t, { x: 0, cx: -330, spin: true }); R3W.vignette(); }
    else { drawHangar(this.t); Cam.apply(); idlePose(m, this.t); m.x = W * 0.68; m.face = 1; drawMech(m); Cam.screen(); }
    drawIcon('forge', 72, 56, 40, '#fff', c.glow); txtGlow('MECH FORGE', 104, 56, 34, '#fff', c.glow, 'left', FONT_D, 1, 5);
    txt('Design your own robot. It saves as a new mech you can pick for any mission.', 104, 88, 14, '#9ab', 'left', FONT_M);
    ctx.fillStyle = 'rgba(2,8,14,0.72)'; ctx.fillRect(40, 108, 520, this.rows.length * 36 + 12);
    this.rows.forEach((r, i) => {
      const y = 130 + i * 36, on = i === this.sel, act = r[1] === 'act';
      if (on) { ctx.fillStyle = 'rgba(127,255,255,0.13)'; ctx.fillRect(44, y - 16, 512, 32); }
      if (act) { txt((on ? '{>}  ' : '') + r[0] + (on ? '  {<}' : ''), 300, y, on ? 20 : 17, on ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3); return; }
      txt(r[0], 62, y, 14, on ? '#fff' : '#8a9aaa', 'left', FONT_M, 1, 2);
      let v = '';
      if (r[1] === 'name') v = this.typing ? this.draft.name + (Math.sin(this.t * 8) > 0 ? '_' : ' ') : this.draft.name;
      else if (r[1] === 'part') v = partName(r[2], this.draft[r[2]]);
      else if (r[1] === 'num') v = String(this.draft.num).padStart(2, '0');
      if (r[1] === 'col') { const col = r[3][this.draft[r[2]]]; ctx.fillStyle = col; ctx.fillRect(330, y - 10, 150, 20); ctx.strokeStyle = on ? '#fff' : '#456'; ctx.lineWidth = 2; ctx.strokeRect(330, y - 10, 150, 20); }
      else txt(v, 405, y, on ? 19 : 16, on ? '#ffd23a' : '#dfe8f0', 'center', FONT_D, 1, 1);
      if (on && r[1] !== 'name') { txt('{<}', 314, y, 18, '#7ff', 'center'); txt('{>}', 498, y, 18, '#7ff', 'center'); }
      if (on && r[1] === 'name' && !this.typing) txt('ENTER = type   {<}{>} = random', 405, y + 15, 10, '#7ff', 'center', FONT_M);
    });
    // stats card
    const sx = W - 360, sy = H - 220; ctx.fillStyle = 'rgba(2,8,14,0.72)'; ctx.fillRect(sx - 20, sy - 28, 360, 196);
    txtGlow(d.name, sx, sy - 6, 24, '#fff', c.glow, 'left', FONT_D, 1, 2); txt(d.role, sx, sy + 20, 12, c.glow, 'left', FONT_M, 1, 2);
    ['POWER', 'ARMOR', 'SPEED'].forEach((st, i) => { txt(st, sx, sy + 48 + i * 24, 12, '#9ab', 'left', FONT_M, 1, 2); for (let k = 0; k < 5; k++) { ctx.fillStyle = k < d.stats[i] ? c.glow : 'rgba(255,255,255,0.1)'; ctx.fillRect(sx + 90 + k * 30, sy + 42 + i * 24, 24, 12); } });
    txt('WEAPON  ' + d.weapon, sx, sy + 126, 13, '#dfe8f0', 'left', FONT_M, 1, 1); txt('OVERDRIVE  ' + d.ult, sx, sy + 146, 13, c.glow, 'left', FONT_M, 1, 1);
    txt(this.typing ? 'Type a name, then press ENTER' : '{^}{v} choose part     {<}{>} change     ENTER select     ESC back', W / 2, H - 22, 14, '#9ab', 'center', FONT_M, 1, 2);
  }
}
