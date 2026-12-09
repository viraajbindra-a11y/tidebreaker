// ===================== 04 MECHS: designs + articulated drawing =====================
const MECHS = {
  aegis: {
    id: 'aegis', name: 'AEGIS-7', role: 'ALL-ROUNDER', copilot: 'JUNO', hull: 100, speed: 1, power: 1, scale: 1,
    weapon: 'PLASMA CANNON', ult: 'ARC BLADE', desc: 'Balanced frame with a charged plasma cannon and an energy blade finisher.',
    stats: [3, 3, 3], cols: { main: '#2c6bd6', dark: '#13305f', light: '#7fb2ff', trim: '#dfe7f2', glow: '#5ff3ff', accent: '#ffb020' }, core: 'hex',
  },
  anvil: {
    id: 'anvil', name: 'ANVIL', role: 'HEAVY BRAWLER', copilot: 'BEAR', hull: 135, speed: 0.78, power: 1.28, scale: 1.08,
    weapon: 'MISSILE PODS', ult: 'SEISMIC SLAM', desc: 'Walking fortress. Slow, nearly unstoppable, hits like a falling building.',
    stats: [5, 5, 1], cols: { main: '#6b7a3a', dark: '#2e3519', light: '#a7b86a', trim: '#c9c2a8', glow: '#ff7a2a', accent: '#ffcf3a' }, core: 'vent',
  },
  kestrel: {
    id: 'kestrel', name: 'KESTREL', role: 'SPEED STRIKER', copilot: 'SPARROW', hull: 82, speed: 1.32, power: 0.9, scale: 0.95,
    weapon: 'RAIL DARTS', ult: 'STORM FLURRY', desc: 'Lightning-quick striker. Fast combos, fast dashes, paper-thin armor.',
    stats: [2, 1, 5], cols: { main: '#e9ecef', dark: '#5b6470', light: '#ffffff', trim: '#d4a72c', glow: '#ff4fd8', accent: '#ff4fd8' }, core: 'vee',
  },
};
MECHS.solaris = {
  id: 'solaris', name: 'SOLARIS', role: 'SECRET PROTOTYPE', copilot: 'NOVA', hull: 112, speed: 1.12, power: 1.15, scale: 1.02, locked: true,
  weapon: 'SUN LANCE', ult: 'SUPERNOVA', desc: 'Secret prototype built around a captured Rift core. Fast, tough and devastating.',
  stats: [4, 4, 4], cols: { main: '#eef0f6', dark: '#3a3f52', light: '#ffffff', trim: '#f0b429', glow: '#ffcf3a', accent: '#ff7a1a' }, core: 'sun',
};
MECHS.orca = {
  id: 'orca', name: 'ORCA', role: 'GRAPPLER', copilot: 'MARLOW', hull: 118, speed: 0.94, power: 1.14, scale: 1.05,
  weapon: 'HARPOON', ult: 'BREACHING SLAM', desc: 'Old salvage-diver frame. Harpoons a monster, drags it close, then dives under it and slams it into the sea.',
  stats: [4, 4, 2], cols: { main: '#1b2026', dark: '#0a0d10', light: '#e9eef2', trim: '#eef3f6', glow: '#2ff0c8', accent: '#ff8a3a' }, core: 'twin',
};
MECHS.halberd = {
  id: 'halberd', name: 'HALBERD', role: 'DUELIST', copilot: 'IRIS', hull: 92, speed: 1.16, power: 1.1, scale: 0.98,
  weapon: 'GLAIVE THROW', ult: 'CRESCENT STORM', desc: 'A fencer the size of a tower. Throws a glaive that comes back, and cuts in crescents.',
  stats: [2, 4, 4], cols: { main: '#9b1b30', dark: '#2a070e', light: '#e2505e', trim: '#e9dcb4', glow: '#fff0c0', accent: '#ffd36a' }, core: 'vee',
};
MECHS.tempest = {
  id: 'tempest', name: 'TEMPEST', role: 'ARTILLERY', copilot: 'DUNE', hull: 106, speed: 0.9, power: 1.2, scale: 1.04,
  weapon: 'RAIL CANNON', ult: 'ORBITAL LANCE', desc: 'Siege frame with a rail cannon on its shoulder. It paints a target and calls a beam down from orbit.',
  stats: [3, 5, 2], cols: { main: '#4b525b', dark: '#1b1f25', light: '#8d96a1', trim: '#d8cba6', glow: '#ffb43a', accent: '#ff6a2a' }, core: 'ring',
};
const MECH_ORDER = ['aegis', 'anvil', 'kestrel', 'orca', 'halberd', 'tempest', 'solaris'];
MECHS.kestrel.fast = true; MECHS.anvil.heavy = true; MECHS.halberd.fast = true; MECHS.orca.heavy = true; // frame traits: quick dashes / heavy footsteps
const PAINTS = [
  { id: 'factory', name: 'FACTORY' },
  { id: 'crimson', name: 'CRIMSON', main: '#b3262e', dark: '#4a0e12', light: '#f0606a', trim: '#e8e2d8', glow: '#ffb020', accent: '#ffd23a' },
  { id: 'midnight', name: 'MIDNIGHT', main: '#2b3142', dark: '#0c0f16', light: '#56658a', trim: '#a3afc8', glow: '#8c6cff', accent: '#b05cff' },
  { id: 'arctic', name: 'ARCTIC', main: '#dfe8ef', dark: '#5c7182', light: '#ffffff', trim: '#3ab0ff', glow: '#3ad7ff', accent: '#3ab0ff' },
  { id: 'jungle', name: 'JUNGLE', main: '#3f6a2c', dark: '#1a2e12', light: '#7fae55', trim: '#d9c98a', glow: '#b6ff3a', accent: '#ff9a3a' },
  { id: 'sunset', name: 'SUNSET', main: '#e0662a', dark: '#5a1e0a', light: '#ffb07a', trim: '#2b1c3a', glow: '#ff3ac8', accent: '#7c3aff' },
  { id: 'gold', name: 'GOLD LEAF', main: '#c9962a', dark: '#5a3e0c', light: '#ffe08a', trim: '#fff6da', glow: '#fff0a0', accent: '#ffffff', unlock: 'gold' },
  // medal rewards (11c-medals)
  { id: 'chrome', name: 'CHROME', main: '#c4cad2', dark: '#535a63', light: '#ffffff', trim: '#262a31', glow: '#5ff3ff', accent: '#ffffff', unlock: 'paint_chrome' },
  { id: 'neon', name: 'NEON NIGHT', main: '#161a24', dark: '#05070a', light: '#2c3344', trim: '#ff2d9a', glow: '#2dffd0', accent: '#ff2d9a', unlock: 'paint_neon' },
  { id: 'abyssal', name: 'ABYSSAL', main: '#3e0e2c', dark: '#14040f', light: '#7a2a5e', trim: '#d8c8e8', glow: '#b46bff', accent: '#ff4fd8', unlock: 'paint_abyssal' },
  { id: 'tiger', name: 'TIGER', main: '#e07a1a', dark: '#5a2a06', light: '#ffb35a', trim: '#141414', glow: '#ffe03a', accent: '#141414', unlock: 'paint_tiger' },
  { id: 'royal', name: 'ROYAL', main: '#2a1a5e', dark: '#0e0824', light: '#5a44a8', trim: '#ffd23a', glow: '#ffd23a', accent: '#ffffff', unlock: 'paint_royal' },
];
const isUnlocked = key => !!(Save.data.unlocked && Save.data.unlocked[key]);
function paintOf(id) { const p = (Save.data.paint && Save.data.paint[id]) || 'factory'; const P2 = PAINTS.find(x => x.id === p); return P2 && (!P2.unlock || isUnlocked(P2.unlock)) ? P2 : PAINTS[0]; }
function mechCols(id, paintId) {
  const base = MECHS[id].cols, p = paintId ? PAINTS.find(x => x.id === paintId) : paintOf(id);
  if (!p || p.id === 'factory') return base;
  return { main: p.main, dark: p.dark, light: p.light, trim: p.trim, glow: p.glow, accent: p.accent };
}

const POSE0 = { lean: 0.05, crouch: 6, aN: 0.35, eN: 1.75, aF: 0.6, eF: 1.8, hN: 0.16, kN: 0.3, hF: -0.2, kF: 0.24, head: 0, tilt: 0, cannon: 0, blade: 0, thrust: 0, jets: 0, glow: 0 };
function poseMix(a, b, t) { const o = {}; for (const k in POSE0) o[k] = lerp(a[k] ?? POSE0[k], b[k] ?? POSE0[k], t); return o; }
function poseKeys(keys, t) { // keys: [[time, pose], ...]
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return poseMix(a[1], b[1], easeInOut((t - a[0]) / (b[0] - a[0]))); }
  return keys[keys.length - 1][1];
}

// ---------- shared drawing helpers ----------
function seg(x, y, ang, len, w0, w1, fill, edge) {
  const dx = Math.sin(ang), dy = Math.cos(ang), nx = dy, ny = -dx, ex = x + dx * len, ey = y + dy * len;
  ctx.beginPath();
  ctx.moveTo(x + nx * w0 / 2, y + ny * w0 / 2); ctx.lineTo(ex + nx * w1 / 2, ey + ny * w1 / 2);
  ctx.lineTo(ex - nx * w1 / 2, ey - ny * w1 / 2); ctx.lineTo(x - nx * w0 / 2, y - ny * w0 / 2); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  return [ex, ey];
}
function plate(x, y, ang, len, w0, w1, main, light, dark) {
  const e = seg(x, y, ang, len, w0, w1, main, dark);
  const dx = Math.sin(ang), dy = Math.cos(ang);
  seg(x + dx * len * 0.12 + dy * w0 * 0.12, y + dy * len * 0.12 - dx * w0 * 0.12, ang, len * 0.72, w0 * 0.34, w1 * 0.3, light);
  return e;
}
function circ(x, y, r, fill, edge) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); } }
function poly(pts, fill, edge, lw = 2) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
function glowDot(x, y, r, col, a = 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore(); }
function flame(x, y, ang, len, w, col = '#7df') {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const dx = Math.sin(ang), dy = Math.cos(ang), f = len * (0.85 + Math.random() * 0.3);
  const g = ctx.createLinearGradient(x, y, x + dx * f, y + dy * f); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - dy * w / 2, y + dx * w / 2); ctx.lineTo(x + dx * f, y + dy * f); ctx.lineTo(x + dy * w / 2, y - dx * w / 2); ctx.closePath(); ctx.fill(); ctx.restore();
}

// ---------- mech rig ----------
function drawLeg(hx, hy, h, k, c, far) {
  const main = far ? c.dark : c.main, light = far ? c.main : c.light, dark = far ? '#05080d' : c.dark;
  const [kx, ky] = plate(hx, hy, h, 78, 48, 40, main, light, dark);
  const sa = h - k;
  const [ax, ay] = plate(kx, ky, sa, 82, 40, 54, main, light, dark);
  poly([kx - 14, ky - 10, kx + 18, ky - 6, kx + 20, ky + 14, kx - 8, ky + 18], far ? c.dark : c.trim, dark);
  poly([ax - 26, ay - 4, ax + 34, ay - 2, ax + 42, ay + 14, ax - 30, ay + 14], far ? '#10141a' : c.dark, '#05080d');
}
function drawArm(sx, sy, a, e, c, far, m, p) {
  const main = far ? c.dark : c.main, light = far ? c.main : c.light, dark = far ? '#05080d' : c.dark;
  const [ex, ey] = plate(sx, sy, a, 64, 36, 30, main, light, dark);
  circ(ex, ey, 15, dark);
  const fa = a + e;
  if (!far && p.thrust > 0.05) flame(ex - Math.sin(fa) * 8, ey - Math.cos(fa) * 8, fa + Math.PI, 60 + 80 * p.thrust, 26, c.glow);
  if (!far && p.cannon > 0.02) {
    const L = 66 + 46 * p.cannon;
    const [bx, by] = seg(ex, ey, fa, L, 46, 34, c.dark, '#05080d');
    seg(ex + Math.sin(fa) * 10, ey + Math.cos(fa) * 10, fa, L - 14, 16, 12, c.light);
    glowDot(bx, by, 26 + 30 * p.glow, c.glow, 0.6 + 0.4 * p.glow);
    circ(bx, by, 8 + 4 * p.glow, '#ffffff');
    return [bx, by];
  }
  const [hx, hy] = plate(ex, ey, fa, 62, 44, 38, main, light, dark);
  // fist
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-fa); rrect(-18, -6, 36, 34, 7); ctx.fillStyle = far ? '#151a22' : c.trim; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = dark; for (let i = 0; i < 3; i++) ctx.fillRect(-14 + i * 10, 18, 6, 8);
  ctx.restore();
  if (!far && m.held) drawHeldItem(m.held, hx, hy, fa);
  if (!far && p.blade > 0.02) {
    const L = 190 * p.blade, bx = hx + Math.sin(fa) * L, by = hy + Math.cos(fa) * L;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = c.glow; ctx.shadowBlur = 30;
    ctx.strokeStyle = c.glow; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore();
  }
  if (!far && p.glow > 0.05 && p.cannon < 0.02) glowDot(hx + Math.sin(fa) * 14, hy + Math.cos(fa) * 14, 30 + 40 * p.glow, c.glow, p.glow);
  return [hx, hy];
}
function drawTorso(m, c, p, d) {
  // back thrusters
  poly([-60, -128, -44, -132, -40, -66, -62, -70], c.dark, '#05080d');
  if (p.jets > 0.05) { flame(-56, -70, -0.15, 50 + 110 * p.jets, 22, c.glow); flame(-52, -110, -0.4, 30 + 70 * p.jets, 14, c.glow); }
  // pelvis + waist
  poly([-36, -12, 38, -12, 30, 24, -28, 24], c.dark, '#05080d');
  ctx.fillStyle = '#1a2028'; ctx.fillRect(-22, -54, 44, 44);
  ctx.fillStyle = c.dark; for (let i = 0; i < 3; i++) ctx.fillRect(-22, -50 + i * 14, 44, 8);
  // chest
  if (d.core === 'vent') { // ANVIL: boxy
    poly([-64, -150, 66, -150, 74, -96, 56, -50, -50, -50, -70, -96], c.main, c.dark, 3);
    poly([-50, -142, 50, -142, 56, -104, -54, -104], c.light);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#120a04'; ctx.fillRect(-22, -96 + i * 10, 52, 5); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Game.t * 5); ctx.fillStyle = c.glow; for (let i = 0; i < 4; i++) ctx.fillRect(-20, -95 + i * 10, 48, 3); ctx.restore();
  } else if (d.core === 'vee') { // KESTREL: sleek
    poly([-50, -146, 54, -146, 62, -104, 30, -50, -26, -50, -52, -100], c.main, c.dark, 3);
    poly([-30, -140, 44, -140, 8, -78], c.trim);
    glowDot(10, -112, 26, c.glow, 0.8); poly([0, -122, 20, -122, 10, -100], '#fff');
  } else if (d.core === 'sun') { // SOLARIS: radiant core
    poly([-58, -150, 62, -150, 72, -102, 44, -50, -40, -50, -62, -102], c.main, c.dark, 3);
    poly([-44, -142, 52, -142, 58, -112, -50, -112], c.light);
    poly([-34, -92, 40, -92, 32, -58, -24, -58], c.trim, c.dark);
    const pulse = 0.8 + 0.2 * Math.sin(Game.t * 5);
    glowDot(12, -118, 50 * pulse, c.glow, 0.95);
    ctx.save(); ctx.translate(12, -118); ctx.rotate(Game.t * 0.8); for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); poly([0, -15, 5, -28, -5, -28], c.accent); } ctx.restore();
    circ(12, -118, 12, '#fffbe6', c.glow);
  } else { // AEGIS: heroic
    poly([-56, -148, 60, -148, 70, -100, 46, -50, -40, -50, -60, -100], c.main, c.dark, 3);
    poly([-46, -140, 54, -140, 60, -108, 30, -96, -12, -96, -48, -108], c.light);
    poly([-30, -92, 44, -92, 36, -58, -22, -58], c.trim, c.dark);
    const pulse = 0.75 + 0.25 * Math.sin(Game.t * 4);
    glowDot(12, -112, 34 * pulse, c.glow, 0.9);
    ctx.save(); ctx.translate(12, -112); poly([0, -13, 11, -6, 11, 6, 0, 13, -11, 6, -11, -6], '#e9ffff', c.glow); ctx.restore();
  }
  if (m.scars) for (const sc of m.scars) { ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(sc.r); const z = sc.s; poly([-z, -2, -z * 0.3, -z * 0.6, z * 0.5, -z * 0.45, z, 2, z * 0.2, z * 0.55, -z * 0.6, z * 0.4], 'rgba(18,12,8,0.8)'); ctx.strokeStyle = 'rgba(255,150,50,' + (0.5 + 0.4 * Math.sin(Game.t * 6 + sc.x)) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-z * 0.7, 0); ctx.lineTo(0, -z * 0.25); ctx.lineTo(z * 0.6, z * 0.15); ctx.stroke(); ctx.restore(); }
  // head
  ctx.save(); ctx.translate(8, -152); ctx.rotate(p.head);
  if (d.core === 'vent') { poly([-20, 2, 26, 2, 28, -26, -18, -30], c.dark, '#05080d'); ctx.fillStyle = c.glow; ctx.fillRect(-6, -18, 30, 6); glowDot(14, -15, 22, c.glow, 0.7); }
  else if (d.core === 'vee') { poly([-16, 2, 24, 2, 34, -18, 4, -38, -14, -26], c.main, c.dark); poly([4, -16, 32, -18, 6, -10], c.glow); glowDot(20, -15, 20, c.glow, 0.8); poly([-6, -24, -2, -58, 6, -30], c.trim); }
  else if (d.core === 'sun') { poly([-18, 2, 24, 2, 28, -22, 12, -34, -14, -32], c.main, c.dark); poly([0, -22, 28, -22, 26, -14, 0, -13], c.glow); glowDot(16, -18, 24, c.glow, 0.9); ctx.strokeStyle = c.trim; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(2, -26, 30, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); glowDot(2, -56, 14, c.glow, 0.8); }
  else { poly([-18, 2, 24, 2, 28, -22, 14, -36, -14, -34], c.main, c.dark); poly([0, -22, 28, -22, 26, -14, 0, -13], c.glow); glowDot(16, -18, 22, c.glow, 0.85); poly([-12, -32, -4, -52, 4, -34], c.accent); }
  if (m.hp < m.maxHp * 0.25 && Math.random() < 0.25) { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(-6, -28, 40, 20); }
  ctx.restore();
}
function drawPauldron(sx, sy, c, far, d) {
  const col = far ? c.dark : c.main, lt = far ? c.main : c.light;
  if (d.core === 'vent') { poly([sx - 38, sy - 26, sx + 40, sy - 30, sx + 46, sy + 16, sx - 40, sy + 22], col, '#05080d'); poly([sx - 30, sy - 20, sx + 32, sy - 24, sx + 34, sy - 10, sx - 30, sy - 6], lt); }
  else if (d.core === 'vee') { poly([sx - 28, sy - 16, sx + 32, sy - 26, sx + 26, sy + 12, sx - 22, sy + 14], col, '#05080d'); poly([sx - 20, sy - 12, sx + 26, sy - 22, sx + 20, sy - 14], far ? c.dark : c.trim); }
  else { poly([sx - 34, sy - 22, sx + 36, sy - 26, sx + 40, sy + 12, sx - 30, sy + 18], col, '#05080d'); poly([sx - 26, sy - 16, sx + 30, sy - 20, sx + 30, sy - 8, sx - 24, sy - 4], far ? c.dark : c.accent); }
}
function drawMech(m, ghost) {
  const d = MECHS[m.id], c = m.cols || d.cols, p = m.pose, s = d.scale;
  if (!ghost && m.ghosts && m.ghosts.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const g of m.ghosts) { ctx.globalAlpha = g.a; drawMech(g, true); } ctx.restore(); }
  ctx.save();
  ctx.translate(m.x, GROUND + m.yOff);
  ctx.scale(m.face * s, s);
  ctx.rotate(p.tilt);
  if (m.flashT > 0) ctx.filter = 'brightness(2.2)';
  const hx = 0, hy = -152 + p.crouch + m.bob;
  // far arm (torso frame)
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(p.lean);
  drawArm(-10, -132, p.aF, p.eF, c, true, m, p); drawPauldron(-10, -132, c, true, d);
  ctx.restore();
  drawLeg(hx - 12, hy, p.hF, p.kF, c, true);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(p.lean); drawTorso(m, c, p, d); ctx.restore();
  drawLeg(hx + 8, hy, p.hN, p.kN, c, false);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(p.lean);
  m.fist = drawArm(18, -128, p.aN, p.eN, c, false, m, p);
  drawPauldron(18, -128, c, false, d);
  ctx.restore();
  ctx.filter = 'none';
  ctx.restore();
  if (ghost) return;
  // damage effects
  if (m.hp < m.maxHp * 0.45 && chance(0.12)) FX.smoke(m.x - m.face * 20, GROUND - 270 * s, 1, 'rgba(30,30,36,0.5)', 0.8);
  if (m.hp < m.maxHp * 0.25 && chance(0.06)) FX.sparks(m.x + rand(-40, 40), GROUND - rand(160, 300), 4, -Math.PI / 2, '#ffd27a', 5);
}
