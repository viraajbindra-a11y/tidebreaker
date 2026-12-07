// ===================== 01b ART: hand-drawn vector icons and inline glyphs (no emoji, no symbol fonts) =====================
// Every icon and arrow in the game is drawn here with canvas paths, so nothing depends on emoji or font glyphs.
// Inline glyphs: put {<} {>} {^} {v} {d} {o} {x} inside any txt() string and they are drawn as shapes.
function drawGlyph(k, x, y, s, col) { // s = glyph height
  const h = s / 2; ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.16); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
  if (k === '>') { ctx.moveTo(x - h * 0.75, y - h); ctx.lineTo(x + h * 0.85, y); ctx.lineTo(x - h * 0.75, y + h); ctx.closePath(); ctx.fill(); }
  else if (k === '<') { ctx.moveTo(x + h * 0.75, y - h); ctx.lineTo(x - h * 0.85, y); ctx.lineTo(x + h * 0.75, y + h); ctx.closePath(); ctx.fill(); }
  else if (k === '^') { ctx.moveTo(x - h, y + h * 0.75); ctx.lineTo(x, y - h * 0.85); ctx.lineTo(x + h, y + h * 0.75); ctx.closePath(); ctx.fill(); }
  else if (k === 'v') { ctx.moveTo(x - h, y - h * 0.75); ctx.lineTo(x, y + h * 0.85); ctx.lineTo(x + h, y - h * 0.75); ctx.closePath(); ctx.fill(); }
  else if (k === 'd') { ctx.moveTo(x, y - h); ctx.lineTo(x + h * 0.75, y); ctx.lineTo(x, y + h); ctx.lineTo(x - h * 0.75, y); ctx.closePath(); ctx.fill(); }
  else if (k === 'o') { ctx.arc(x, y, h * 0.8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, h * 0.32, 0, TAU); ctx.fill(); }
  else if (k === 'x') { ctx.moveTo(x - h * 0.6, y - h * 0.6); ctx.lineTo(x + h * 0.6, y + h * 0.6); ctx.moveTo(x + h * 0.6, y - h * 0.6); ctx.lineTo(x - h * 0.6, y + h * 0.6); ctx.stroke(); }
  ctx.restore();
}
// ---------- upgrade / feature icons, drawn in a [-1, 1] box ----------
const rrPath = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
const ICON_ART = {
  plating(g) { const hex = r => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
    hex(0.95); g.stroke(); hex(0.6); g.save(); g.globalAlpha *= 0.35; g.fill(); g.restore(); g.stroke(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; g.beginPath(); g.arc(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.07, 0, TAU); g.fill(); } },
  hydraulics(g) { g.strokeRect(-0.32, -0.95, 0.64, 0.95); g.fillRect(-0.11, 0, 0.22, 0.72); g.fillRect(-0.42, 0.72, 0.84, 0.22); g.beginPath(); g.moveTo(-0.32, -0.6); g.lineTo(0.32, -0.6); g.moveTo(-0.32, -0.3); g.lineTo(0.32, -0.3); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.62, 0.45); g.lineTo(s * 0.62, -0.5); g.moveTo(s * 0.45, -0.3); g.lineTo(s * 0.62, -0.55); g.lineTo(s * 0.79, -0.3); g.stroke(); } },
  capacitor(g) { g.beginPath(); g.moveTo(0.18, -1); g.lineTo(-0.55, 0.12); g.lineTo(-0.06, 0.12); g.lineTo(-0.22, 1); g.lineTo(0.6, -0.22); g.lineTo(0.08, -0.22); g.lineTo(0.36, -1); g.closePath(); g.fill(); },
  neural(g) { g.beginPath(); g.arc(0, 0, 0.22, 0, TAU); g.fill(); for (const r of [0.5, 0.82]) for (const s of [1, -1]) { g.beginPath(); g.arc(0, 0, r, s > 0 ? -0.75 : Math.PI - 0.75, s > 0 ? 0.75 : Math.PI + 0.75); g.stroke(); } },
  thrusters(g) { g.beginPath(); g.moveTo(-0.28, -0.92); g.lineTo(0.28, -0.92); g.lineTo(0.5, -0.12); g.lineTo(-0.5, -0.12); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-0.42, 0.04); g.quadraticCurveTo(-0.22, 0.62, 0, 1); g.quadraticCurveTo(0.22, 0.62, 0.42, 0.04); g.closePath(); g.fill(); },
  nanites(g) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 0.95 : 0.74; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fillRect(-0.1, -0.45, 0.2, 0.9); g.fillRect(-0.45, -0.1, 0.9, 0.2); },
  shock(g) { for (let i = 0; i < 4; i++) { rrPath(g, -0.72 + i * 0.37, 0.1, 0.32, 0.55, 0.1); g.fill(); }
    g.beginPath(); g.moveTo(-0.7, -0.15); g.lineTo(-0.35, -0.6); g.lineTo(-0.05, -0.25); g.lineTo(0.3, -0.8); g.lineTo(0.55, -0.35); g.lineTo(0.85, -0.7); g.stroke(); },
  coolant(g) { for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, -0.95); g.lineTo(0, 0.95); for (const s of [-1, 1]) { g.moveTo(0, s * 0.52); g.lineTo(0.26, s * 0.8); g.moveTo(0, s * 0.52); g.lineTo(-0.26, s * 0.8); } g.stroke(); g.restore(); } },
  ablative(g) { const sh = k => { g.beginPath(); g.moveTo(0, -0.95 * k); g.lineTo(0.8 * k, -0.62 * k); g.lineTo(0.72 * k, 0.18 * k); g.quadraticCurveTo(0.46 * k, 0.74 * k, 0, 0.98 * k); g.quadraticCurveTo(-0.46 * k, 0.74 * k, -0.72 * k, 0.18 * k); g.lineTo(-0.8 * k, -0.62 * k); g.closePath(); };
    sh(1); g.stroke(); sh(0.62); g.save(); g.globalAlpha *= 0.45; g.fill(); g.restore(); g.stroke(); },
  afterburner(g) { g.beginPath(); g.arc(0.32, 0, 0.42, 0, TAU); g.fill(); for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-0.12, i * 0.24); g.lineTo(-0.95, i * 0.5); g.stroke(); } },
  // feature icons used by the new menus
  forge(g) { g.beginPath(); g.moveTo(-0.85, 0.25); g.lineTo(0.55, 0.25); g.lineTo(0.85, -0.1); g.lineTo(-0.55, -0.1); g.closePath(); g.fill(); g.fillRect(-0.25, 0.25, 0.5, 0.35); g.fillRect(-0.55, 0.6, 1.1, 0.25); g.beginPath(); g.moveTo(0.2, -0.3); g.lineTo(0.75, -0.95); g.stroke(); },
  camera(g) { rrPath(g, -0.9, -0.5, 1.8, 1.2, 0.2); g.stroke(); g.beginPath(); g.arc(0, 0.1, 0.38, 0, TAU); g.stroke(); g.fillRect(-0.45, -0.75, 0.5, 0.25); },
  target(g) { for (const r of [0.9, 0.55]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); } g.beginPath(); g.arc(0, 0, 0.18, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-1, 0); g.lineTo(-0.7, 0); g.moveTo(1, 0); g.lineTo(0.7, 0); g.moveTo(0, -1); g.lineTo(0, -0.7); g.moveTo(0, 1); g.lineTo(0, 0.7); g.stroke(); },
  book(g) { g.beginPath(); g.moveTo(0, -0.7); g.quadraticCurveTo(-0.45, -0.95, -0.9, -0.7); g.lineTo(-0.9, 0.8); g.quadraticCurveTo(-0.45, 0.55, 0, 0.8); g.quadraticCurveTo(0.45, 0.55, 0.9, 0.8); g.lineTo(0.9, -0.7); g.quadraticCurveTo(0.45, -0.95, 0, -0.7); g.lineTo(0, 0.8); g.stroke(); },
};
function drawIcon(id, x, y, size, col, glow) {
  const s = size / 2; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 0.13; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineJoin = ctx.lineCap = 'round';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.4; }
  (ICON_ART[id] || ICON_ART.plating)(ctx); ctx.restore();
}
