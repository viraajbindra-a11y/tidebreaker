// ===================== 09a ENVIRONMENT: grabbable ships/containers, supply drops, smashable scenery =====================
const ITEM_DEFS = {
  ship: { name: 'CARGO SHIP', len: 300, dur: 5, mul: 1.8, throwDmg: 58 },
  container: { name: 'CONTAINER', len: 125, dur: 2, mul: 1.35, throwDmg: 30 },
};
const BOX_COLS = ['#c0392b', '#2471a3', '#d68910', '#1e8449', '#7d3c98', '#839192', '#a04000'];
function makeItem(kind, x, state = 'float') {
  const d = ITEM_DEFS[kind];
  return { kind, name: d.name, len: d.len, dur: d.dur, mul: d.mul, throwDmg: d.throwDmg, x, y: WATER, vx: 0, vy: 0, held: null, state, ph: rand(TAU), col: pick(BOX_COLS), seed: randi(1, 99999) };
}
function drawShip(L, seed, col) {
  const r = mulberry32(seed);
  poly([0, -40, L - 40, -40, L, -54, L - 16, -6, L - 50, 0, 18, 0, 0, -14], '#1d2430', '#0a0d12');
  poly([18, 0, L - 50, 0, L - 32, -12, 6, -12], '#7a1f1f');
  ctx.fillStyle = '#e8e2d0'; ctx.fillRect(4, -42, L - 46, 3);
  for (let x = 58; x < L - 60; x += 30) { const h = 1 + Math.floor(r() * 3); for (let k = 0; k < h; k++) { ctx.fillStyle = BOX_COLS[Math.floor(r() * BOX_COLS.length)]; ctx.fillRect(x, -40 - (k + 1) * 16, 28, 15); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, -40 - (k + 1) * 16, 28, 2); } }
  ctx.fillStyle = '#e9e6dc'; ctx.fillRect(10, -100, 38, 60); ctx.fillStyle = '#2a3442'; for (let i = 0; i < 3; i++) ctx.fillRect(14, -94 + i * 14, 30, 6);
  ctx.fillStyle = col; ctx.fillRect(20, -118, 14, 18);
  glowDot(L - 8, -52, 12, '#ff4040', 0.8); glowDot(30, -104, 9, '#fff7c0', 0.7);
}
function drawContainer(L, col) {
  ctx.fillStyle = col; ctx.fillRect(0, -50, L, 50); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(0, -50, L, 50);
  ctx.beginPath(); for (let x = 8; x < L; x += 8) { ctx.moveTo(x, -46); ctx.lineTo(x, -4); } ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, -50, L, 6); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(L - 14, -46, 4, 42);
}
function drawItemShape(it) { it.kind === 'ship' ? drawShip(it.len, it.seed, it.col) : drawContainer(it.len, it.col); }
function drawHeldItem(it, hx, hy, fa) {
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI / 2 - fa);
  ctx.translate(it.kind === 'ship' ? -34 : -22, it.kind === 'ship' ? 30 : 25);
  drawItemShape(it);
  ctx.restore();
}
function drawItems(f) {
  for (const it of f.items) {
    if (it.state === 'held' || it.state === 'gone' || it.state === 'thrown') continue;
    const fl = it.state === 'float', bob = Math.sin(World.t * 1.6 + it.ph) * 3;
    const y = fl ? waveY(it.x, World.t) + (it.kind === 'ship' ? 16 : 24) + bob : it.y;
    ctx.save(); ctx.translate(it.x, y); ctx.rotate(fl ? Math.sin(World.t * 0.9 + it.ph) * 0.03 : (it.vx || 0) * 0.0008); ctx.translate(-it.len / 2, 0);
    drawItemShape(it); ctx.restore();
  }
}
function itemPromptTarget(f) {
  const M = f.mech; if (f.phase !== 'fight' || M.held || !M.free) return null;
  for (const it of f.items) if (it.state === 'float' && Math.abs(it.x - M.x) < 160) return it;
  return null;
}
function drawItemPrompts(f) {
  const it = itemPromptTarget(f); if (!it) return;
  txtGlow((Input.padOn ? '{^} D-PAD UP' : '{^} W') + '  GRAB ' + it.name, it.x, WATER - 150, 22, '#fff', '#ffd23a', 'center', FONT_D, 0.7 + 0.3 * Math.sin(Game.t * 8), 2);
}
// ---------- supply helicopter ----------
function updateSupply(f, dt) {
  const S = f.supply, M = f.mech;
  if (!S.heli) {
    if (f.phase !== 'fight') return;
    S.t -= dt;
    const free = f.items.filter(i => i.state === 'float' || i.state === 'held' || i.state === 'fall').length;
    if (S.t <= 0) {
      if (free >= 2) { S.t = 6; return; }
      const it = makeItem(chance(0.3) ? 'ship' : 'container', 0, 'carried');
      S.heli = { x: Cam.x - W / (2 * Cam.z) - 200, y: GROUND - 650, tx: clamp(M.x - M.face * 240, ARENA_L + 90, ARENA_R - 90), item: it, phase: 'in' };
      f.items.push(it); f.radio('supply');
    }
    return;
  }
  const h = S.heli;
  if (h.phase === 'in') {
    h.x = approach(h.x, h.tx, 560 * dt); h.item.x = h.x; h.item.y = h.y + 110;
    if (Math.abs(h.x - h.tx) < 4) { h.phase = 'out'; h.item.state = 'fall'; h.item.vy = 0; h.item.vx = 0; Sound.play('whoosh', 0.4); }
  } else { h.x += 620 * dt; h.y -= 140 * dt; if (h.x > Cam.x + W / Cam.z + 400) { S.heli = null; S.t = rand(22, 30); } }
}
function drawSupplyHeli(h) {
  const x = h.x, y = h.y;
  if (h.phase === 'in') { ctx.strokeStyle = '#0b0e12'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.lineTo(h.item.x - h.item.len * 0.35, h.item.y - 52); ctx.moveTo(x + 12, y + 14); ctx.lineTo(h.item.x + h.item.len * 0.35, h.item.y - 52); ctx.stroke(); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(x, y, x, y + 500); g.addColorStop(0, 'rgba(255,250,220,0.18)'); g.addColorStop(1, 'rgba(255,250,220,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 8, y + 10); ctx.lineTo(x - 110, y + 500); ctx.lineTo(x + 110, y + 500); ctx.lineTo(x + 8, y + 10); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#20262f'; ctx.beginPath(); ctx.ellipse(x, y, 50, 19, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - 118, y - 6, 74, 9); ctx.fillRect(x - 124, y - 22, 9, 26);
  ctx.fillStyle = 'rgba(160,220,255,0.55)'; ctx.beginPath(); ctx.ellipse(x + 24, y - 4, 17, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#20262f'; ctx.fillRect(x - 30, y + 16, 60, 4);
  ctx.fillStyle = 'rgba(40,46,56,0.65)'; ctx.fillRect(x - 90 + Math.sin(World.t * 50) * 8, y - 26, 180, 3);
  if (Math.sin(World.t * 8) > 0) glowDot(x - 120, y - 22, 14, '#ff3b3b', 1);
}
// ---------- smashable scenery ----------
const PROP_SETS = {
  harbor: [['crane', 250], ['warehouse', 2195]], storm: [['tower', 235], ['rig', 2175]], fog: [['warehouse', 235], ['lighthouse', 2185]],
  dusk: [['bridge', 250], ['crane', 2185]], rift: [['wreck', 265], ['rig', 2160]], dawn: [],
};
const PROP_NAMES = { crane: 'DOCK CRANE', warehouse: 'WAREHOUSE', tower: 'RADIO TOWER', rig: 'OIL RIG', lighthouse: 'LIGHTHOUSE', bridge: 'BRIDGE TOWER', wreck: 'WRECK' };
function makeProp(kind, x) { return { kind, x, hp: 100, fall: 0, dir: 1, broken: false, shake: 0, cd: 0, side: x < 1200 ? 1 : -1 }; }
function propHit(f, pr, who, isKaiju) {
  const pow = Math.abs(who.vx); pr.hp -= pow / 5; pr.shake = 0.5; pr.cd = 0.5;
  const y = GROUND - rand(120, 300);
  FX.debris(pr.x, y, 10, '#4a4f58'); FX.sparks(pr.x, y, 10, -Math.PI / 2, '#ffd27a', 8); Sound.play('clang', 1.2); Cam.shake(0.35);
  if (isKaiju && who.state !== 'dead') { f.kaiju.takeHit({ dmg: 16, kb: 0, poise: 35, dir: sign(who.vx), kind: 'crash' }, { x: pr.x, y }); f.popup('CRASH!', pr.x, y - 60, '#ffd23a', 34); f.impact({ x: pr.x, y }, { kind: 'rocket', dir: sign(who.vx) }); }
  if (pr.hp <= 0 && !pr.broken) {
    pr.broken = true; pr.dir = sign(pr.x - who.x) || pr.side * -1;
    f.banner(PROP_NAMES[pr.kind] + ' DESTROYED!', '#ff9a3a'); Sound.play('boom', 1.6); Cam.shake(0.7);
    FX.smoke(pr.x, GROUND - 200, 14, 'rgba(70,70,76,0.6)', 1.6); FX.debris(pr.x, GROUND - 260, 26, '#3a3f48'); f.mech.addSync(8);
    if (isKaiju && !f.saidCrash) { f.saidCrash = true; f.radio('crash'); }
  }
  who.vx *= 0.35;
}
function updateEnv(f, dt) {
  for (const it of f.items) {
    if (it.state === 'fall') { it.vy += 1500 * dt; it.x += it.vx * dt; it.y += it.vy * dt; if (it.y >= WATER + 8) { it.state = 'float'; it.y = WATER; it.vx = 0; FX.splash(it.x, it.kind === 'ship' ? 60 : 34, it.kind === 'ship' ? 2 : 1.3); Sound.play('splash', 1.4); } }
    else if (it.state === 'float') { it.x = clamp(it.x + Math.sin(World.t * 0.3 + it.ph) * 8 * dt, ARENA_L + 60, ARENA_R - 60); }
  }
  updateSupply(f, dt);
  for (const pr of f.props) {
    pr.shake = Math.max(0, pr.shake - dt * 2); pr.cd -= dt;
    if (pr.broken) { if (pr.fall < 1) { pr.fall = Math.min(1, pr.fall + dt * 0.8); if (pr.fall > 0.55 && !pr.splashed) { pr.splashed = true; FX.splash(pr.x + pr.dir * 220, 120, 2.8); Sound.play('splash', 2.5); Cam.shake(0.5); } } continue; }
    if (pr.cd > 0) continue;
    for (const [who, isK] of [[f.mech, false], [f.kaiju, true]]) {
      if (!who || who.state === 'hidden' || (isK && (who.state === 'dead' || who.yOff < -60))) continue;
      if (Math.abs(who.x - pr.x) < who.halfW + 50 && Math.abs(who.vx) > 240 && sign(who.vx) === sign(pr.x - who.x)) { propHit(f, pr, who, isK); break; }
    }
  }
}
function drawProps(f) {
  for (const pr of f.props) {
    ctx.save(); ctx.translate(pr.x + Math.sin(Game.t * 60) * pr.shake * 8, GROUND + 30 + pr.fall * 70); ctx.rotate(pr.dir * easeIn(pr.fall) * 1.3);
    PROP_DRAW[pr.kind](pr); ctx.restore();
  }
}
const PROP_DRAW = {
  crane(pr) {
    ctx.scale(pr.side, 1); const red = '#b8352b', wh = '#d9d4c8';
    ctx.strokeStyle = red; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-40, -330); ctx.moveTo(70, 0); ctx.lineTo(40, -330); ctx.stroke();
    ctx.lineWidth = 5; ctx.beginPath(); for (let i = 1; i < 6; i++) { const y = -i * 55; ctx.moveTo(-70 + i * 5.5, y); ctx.lineTo(70 - i * 5.5, y - 55); } ctx.stroke();
    ctx.fillStyle = wh; ctx.fillRect(-60, -370, 110, 44); ctx.fillStyle = red; ctx.fillRect(-60, -376, 110, 8);
    ctx.fillStyle = '#9aa2ab'; ctx.fillRect(-140, -350, 480, 16); for (let x = -130; x < 330; x += 40) { ctx.fillStyle = (x / 40) % 2 ? red : wh; ctx.fillRect(x, -350, 20, 16); }
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(280, -334); ctx.lineTo(280, -200); ctx.stroke(); ctx.fillStyle = '#ffb020'; ctx.fillRect(268, -204, 24, 16);
    ctx.fillStyle = 'rgba(255,240,180,0.9)'; ctx.fillRect(-40, -362, 14, 8); ctx.fillRect(-12, -362, 14, 8);
    if (Math.sin(Game.t * 4) > 0) glowDot(330, -350, 16, '#ff3b3b', 1);
  },
  warehouse(pr) {
    ctx.fillStyle = '#2b2f36'; for (let x = -130; x <= 130; x += 52) ctx.fillRect(x - 6, -80, 12, 80);
    ctx.fillStyle = '#3a3f48'; ctx.fillRect(-150, -92, 300, 14);
    ctx.fillStyle = '#5a6270'; ctx.fillRect(-125, -250, 250, 158); poly([-135, -250, 0, -300, 135, -250], '#454b56');
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = -120; x < 125; x += 10) { ctx.moveTo(x, -246); ctx.lineTo(x, -96); } ctx.stroke();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = (i * 7 + 3) % 3 ? 'rgba(255,214,130,0.85)' : 'rgba(40,50,60,0.9)'; ctx.fillRect(-110 + i * 46, -220, 30, 22); }
    ctx.fillStyle = '#1f6e8c'; ctx.fillRect(-60, -170, 120, 76); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-60, -170, 120, 10);
    glowDot(0, -284, 12, '#ff3b3b', Math.sin(Game.t * 3) > 0 ? 1 : 0.2);
  },
  tower(pr) {
    ctx.strokeStyle = '#8a4a3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(0, -560); ctx.lineTo(60, 0); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 1; i < 14; i++) { const y = -i * 38, w = 60 * (1 - i * 38 / 560); ctx.moveTo(-w, y); ctx.lineTo(w * 0.9, y - 38); ctx.moveTo(w, y); ctx.lineTo(-w * 0.9, y - 38); } ctx.stroke();
    for (const y of [-560, -380, -200]) if (Math.sin(Game.t * 3 + y) > 0) glowDot(0, y, 16, '#ff3b3b', 1);
  },
  rig(pr) {
    ctx.fillStyle = '#3c3f46'; for (const x of [-120, -40, 40, 120]) ctx.fillRect(x - 9, -150, 18, 150);
    ctx.strokeStyle = '#3c3f46'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-120, -20); ctx.lineTo(120, -130); ctx.moveTo(120, -20); ctx.lineTo(-120, -130); ctx.stroke();
    ctx.fillStyle = '#5b5f68'; ctx.fillRect(-160, -178, 320, 30); ctx.fillStyle = '#c9b037'; ctx.fillRect(-160, -150, 320, 4);
    ctx.fillStyle = '#6b707a'; ctx.fillRect(-140, -236, 110, 58); ctx.fillStyle = 'rgba(255,220,140,0.85)'; for (let i = 0; i < 4; i++) ctx.fillRect(-132 + i * 26, -224, 16, 10);
    ctx.strokeStyle = '#8c8f96'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, -178); ctx.lineTo(60, -430); ctx.lineTo(100, -178); for (let i = 1; i < 8; i++) { const y = -178 - i * 32, w = 40 * (1 - i / 8); ctx.moveTo(60 - w, y); ctx.lineTo(60 + w, y); } ctx.stroke();
    ctx.fillStyle = '#555'; ctx.fillRect(140, -300, 10, 122); if (!pr.broken) flame(145, -300, Math.PI, 50 + Math.sin(Game.t * 20) * 10, 22, '#ff9a3a');
  },
  lighthouse(pr) {
    blob([-130, 20, -110, -60, -40, -90, 50, -80, 120, -40, 140, 20], '#2a2e33', '#15181c');
    poly([-44, -80, 44, -80, 28, -420, -28, -420], '#e9e4da', '#2a2a2a');
    for (let i = 0; i < 4; i++) { const y0 = -80 - i * 85, y1 = y0 - 42, w0 = 44 - i * 4, w1 = 44 - i * 4 - 2; poly([-w0, y0, w0, y0, w1, y1, -w1, y1], '#b8352b'); }
    ctx.fillStyle = '#20252b'; ctx.fillRect(-36, -440, 72, 20); ctx.fillStyle = 'rgba(255,236,160,0.95)'; ctx.fillRect(-24, -480, 48, 40); poly([-30, -480, 0, -510, 30, -480], '#20252b');
    if (!pr.broken) { const a = Game.t * 1.4; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(0, -460); for (const s of [1, -1]) { const ang = a + (s < 0 ? Math.PI : 0), L = 700; const g = ctx.createLinearGradient(0, 0, Math.cos(ang) * L, Math.sin(ang) * L * 0.25); g.addColorStop(0, 'rgba(255,240,180,0.35)'); g.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * L, Math.sin(ang) * L * 0.25 - 40); ctx.lineTo(Math.cos(ang) * L, Math.sin(ang) * L * 0.25 + 40); ctx.closePath(); ctx.fill(); } ctx.restore(); glowDot(0, -460, 40, '#fff0b0', 0.9); }
  },
  bridge(pr) {
    ctx.scale(pr.side, 1); const col = '#a8382c';
    ctx.fillStyle = col; ctx.fillRect(-70, -620, 34, 620); ctx.fillRect(36, -620, 34, 620);
    for (const y of [-600, -430, -260]) ctx.fillRect(-70, y, 140, 22);
    ctx.fillStyle = '#2f3440'; ctx.fillRect(-120, -150, 600, 22);
    ctx.strokeStyle = '#7a2a22'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -610); ctx.quadraticCurveTo(250, -200, 560, -160); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = 40; x < 520; x += 30) { const t = x / 560, y = lerp(-610, -160, t * t * (1.5 - 0.5 * t)); ctx.moveTo(x, y + 20); ctx.lineTo(x, -150); } ctx.stroke();
    for (const y of [-620, -440]) if (Math.sin(Game.t * 3 + y) > 0) glowDot(0, y, 14, '#ff3b3b', 1);
    ctx.fillStyle = 'rgba(255,220,140,0.9)'; for (let x = -100; x < 470; x += 46) ctx.fillRect(x, -156, 6, 4);
  },
  wreck(pr) {
    ctx.save(); ctx.rotate(-0.35); poly([-200, 0, 120, 0, 190, -70, 150, -110, -180, -110], '#1a1f27', '#05070a'); poly([-170, -110, -100, -110, -110, -180, -160, -170], '#2a2f38');
    ctx.strokeStyle = '#ff3a6e'; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(Game.t * 3); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-120, -60); ctx.lineTo(-40, -80); ctx.lineTo(40, -50); ctx.stroke(); ctx.restore();
  },
};
