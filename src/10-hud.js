// ===================== 10 HUD + fight rendering =====================
function drawProj(p) {
  if (p.delay > 0) return;
  switch (p.kind) {
    case 'plasma': ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowDot(p.x, p.y, 70, p.col, 0.8); ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(p.x, p.y, 46, 18, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 26, 9, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill(); ctx.restore(); break;
    case 'missile': { const a = Math.atan2(p.vy, p.vx); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.fillStyle = '#d8d2c0'; ctx.fillRect(-14, -4, 26, 8); ctx.fillStyle = '#c33'; ctx.fillRect(8, -4, 6, 8); ctx.restore(); flame(p.x - Math.cos(a) * 14, p.y - Math.sin(a) * 14, Math.PI / 2 - a + Math.PI, 30, 10, '#ffb347'); break; }
    case 'dart': ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = p.col; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); break;
    case 'glob': glowDot(p.x, p.y, p.r * 2.2, p.col, 0.5); blob([p.x - p.r, p.y, p.x, p.y - p.r * 1.1, p.x + p.r, p.y, p.x, p.y + p.r], p.col, 'rgba(0,0,0,0.3)', 2); circ(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.25, 'rgba(255,255,255,0.8)'); break;
    case 'orb': ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowDot(p.x, p.y, p.r * 3, p.col, 0.8); circ(p.x, p.y, p.r * 0.6, '#e8ffff'); ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(p.x, p.y); let x = p.x, y = p.y; for (let j = 0; j < 3; j++) { x += rand(-18, 18); y += rand(-18, 18); ctx.lineTo(x, y); } } ctx.stroke(); ctx.restore(); break;
    case 'crawler': { const k = Math.sin(Game.t * 20 + p.x) * 6, f = sign(p.vx); ctx.strokeStyle = '#0b1420'; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(p.x - 14 + i * 14, p.y - 14); ctx.lineTo(p.x - 24 + i * 14 + (i % 2 ? k : -k), p.y + 8); } ctx.stroke(); blob([p.x - 30, p.y - 10, p.x - 10, p.y - 34, p.x + 22 * f, p.y - 26, p.x + 34 * f, p.y - 10, p.x, p.y - 4], '#18283a', '#05080d'); eye(p.x + 22 * f, p.y - 22, 4, p.col); break; }
    case 'thrown': ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.translate(-p.item.len / 2, 25); drawItemShape(p.item); ctx.restore(); break;
    case 'lance': { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = p.col; ctx.shadowBlur = 30; ctx.lineCap = 'round'; ctx.globalAlpha = Math.min(1, p.life * 3); ctx.strokeStyle = p.col; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); break; }
    case 'wave': { ctx.save(); const f = sign(p.vx); ctx.fillStyle = 'rgba(210,235,255,0.75)'; blob([p.x - 70 * f, WATER + 6, p.x - 30 * f, WATER - 40, p.x + 10 * f, WATER - 70, p.x + 40 * f, WATER - 30, p.x + 60 * f, WATER + 6], 'rgba(200,230,255,0.7)'); glowDot(p.x, WATER - 30, 90, p.col, 0.4); ctx.restore(); break; }
  }
}
function drawHazard(h) {
  const y = WATER + 4, pul = 0.5 + 0.5 * Math.sin(Game.t * 18);
  if (!h.fired) {
    const u = clamp(h.t / h.warn, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(h.col.length === 4 ? '#99ffff' : h.col, 0.5 + 0.5 * pul); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(h.x, y, h.w * (1.4 - u * 0.4), h.w * 0.26, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = hexA(h.col.length === 4 ? '#99ffff' : h.col, 0.12 + u * 0.25); ctx.beginPath(); ctx.ellipse(h.x, y, h.w * (1.4 - u * 0.4), h.w * 0.26, 0, 0, TAU); ctx.fill();
    if (h.kind === 'strike') { const g = ctx.createLinearGradient(0, -300, 0, y); g.addColorStop(0, 'rgba(160,255,255,0)'); g.addColorStop(1, `rgba(160,255,255,${0.1 + u * 0.25})`); ctx.fillStyle = g; ctx.fillRect(h.x - h.w * 0.5, -300, h.w, y + 300); }
    ctx.restore();
    if (h.kind === 'tentacle' && chance(0.3)) FX.splash(h.x + rand(-30, 30), 1, 0.4);
  } else if (h.kind === 'strike' && h.bolt && h.ft < 0.3) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#e0ffff'; ctx.shadowColor = '#7ff'; ctx.shadowBlur = 30; ctx.lineWidth = 8 * (1 - h.ft / 0.3) + 2;
    ctx.beginPath(); h.bolt.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore();
  } else if (h.kind === 'tentacle') {
    const u = Math.sin(clamp(h.ft / 0.6, 0, 1) * Math.PI), pts = tailPath(h.x, WATER + 30, -Math.PI / 2 + Math.sin(h.x) * 0.2, 330 * u + 10, 34, 9, Game.t * 6, 0.4);
    drawSpine(pts, '#15202f', '#05090f'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 1; k < pts.length; k += 2) glowDot(pts[k][0], pts[k][1], 10, '#3a8bff', 0.8); ctx.restore();
  }
}
function bar(x, y, w, h, v, trail, col, bg = 'rgba(0,0,0,0.6)') {
  ctx.fillStyle = bg; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (trail !== null && trail > v) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x, y, w * clamp(trail, 0, 1), h); }
  ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(v, 0, 1), h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w * clamp(v, 0, 1), h * 0.35);
}
function drawBossBar(f, K, bx, w, locked) {
  const frac = Math.max(0, K.hp) / K.maxHp, by = 34, big = w > 400;
  K._trail = K._trail === undefined ? 1 : damp(K._trail, frac, K._trail > frac + 0.002 ? 2.5 : 30, 1 / 60);
  const a = K.state === 'dead' ? 0.45 : 1;
  ctx.save(); ctx.globalAlpha = a;
  if (locked) { ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2; ctx.strokeRect(bx - 6, by - 6, w + 12, 26); }
  txt(K.name + (K.state === 'dead' ? '  — DOWN' : ''), bx, 18, big ? 20 : 17, '#fff', 'left', FONT_D, 1, 4); txt((big ? 'THREAT CLASS ' : 'CLASS ') + K.def.cls, bx + w, 18, big ? 14 : 12, '#ff9a9a', 'right', FONT_M, 1, 2);
  bar(bx, by, w, 14, frac, K._trail, K.phase >= 3 ? '#ff3355' : K.phase === 2 ? '#ff7a33' : '#e8455a');
  for (const t of (K.def.phases || [0.55, 0.25])) { ctx.fillStyle = '#000'; ctx.fillRect(bx + w * t - 1, by - 2, 3, 18); }
  const mx = bx + w / 2, fs = big ? 14 : 12;
  if (K.state === 'stagger') txt('STAGGERED', mx, by + 30, fs, '#ffd23a', 'center', FONT_M, 0.7 + 0.3 * Math.sin(Game.t * 20), 3);
  else if (K.mem.shell) txt(big ? 'SHELL GUARD — CHARGE A FULL ROCKET PUNCH' : 'SHELL — FULL ROCKET PUNCH', mx, by + 30, fs, '#9ef', 'center', FONT_M, 1, 2);
  else if (K.mem.exposed) txt(big ? 'EXPOSED — EXTRA DAMAGE' : 'EXPOSED', mx, by + 30, fs, '#7f7', 'center', FONT_M, 0.7 + 0.3 * Math.sin(Game.t * 20), 2);
  ctx.restore();
}
// ---------- HUD when you ARE the monster ----------
function drawPKHUD(f) {
  const K = f.me, hp = Math.max(0, K.hp) / K.maxHp, px = 26, py = H - 92, full = K.rage >= 100;
  K._trail = K._trail === undefined ? 1 : damp(K._trail, hp, K._trail > hp + 0.002 ? 2.5 : 30, 1 / 60);
  ctx.fillStyle = 'rgba(18,4,8,0.62)'; ctx.fillRect(px - 10, py - 26, 400, 96);
  txt(K.name, px, py - 10, 18, '#fff', 'left', FONT_D, 1, 3); txt(K.pilot || '', px + 380, py - 10, 12, K.def.blood, 'right', FONT_M, 1, 1);
  bar(px, py + 6, 370, 16, hp, K._trail, hp > 0.5 ? '#e8455a' : hp > 0.25 ? '#ff8a33' : (Math.sin(Game.t * 12) > 0 ? '#ff3b3b' : '#a01818'));
  txt('HEALTH ' + Math.ceil(hp * 100) + '%', px + 4, py + 14, 11, '#200408', 'left', FONT_M);
  bar(px, py + 30, 370, 9, K.rage / 100, null, full ? (Math.sin(Game.t * 16) > 0 ? '#ff2a2a' : '#ffd23a') : mixHex('#5a1a1a', '#ff3a3a', K.rage / 100));
  txt(full ? 'RAGE FULL — PRESS Q FOR ' + PK_NAMES[(PK_MOVES[K.def.id] || {}).ult] : 'RAGE ' + Math.floor(K.rage) + '%  (hit robots + smash buildings)', px, py + 54, 12, full ? '#ffd23a' : '#d88', 'left', FONT_M, 1, 1);
  if (K.guard) txtGlow('BRACING — HALF DAMAGE', px - 6, py - 44, 14, '#fff', '#9ab', 'left', FONT_D, 1, 1);
  // target robot
  const T = K.lockOn && mechLive(K.tgt) ? K.tgt : null;
  if (T) { const bx = W / 2 - 200, frac = T.hp / T.maxHp; txt('TARGET: ' + T.d.name + (T.name ? '  (' + T.name + ')' : ''), bx, 18, 16, '#fff', 'left', FONT_D, 1, 3); bar(bx, 34, 400, 12, frac, null, '#3fe08a'); }
  // moves (dimmed while cooling down)
  if (f.hint) {
    const map = PK_MOVES[K.def.id] || {}, rows = PK_BTN.map(([b, k]) => { const id = map[b], mv = id && K.pkMove(b), cd = mv ? Math.max(0, K.cool[mv.id] || 0) : 0; return [k, id ? PK_NAMES[id] + (b === 'ult' ? '  (RAGE)' : '') : '—', b === 'ult' ? !full : cd > 0]; });
    rows.push(['SPACE', 'LUNGE', (K.cool.lunge || 0) > 0], ['SHIFT', 'BRACE (block)', false], ['TAB', K.lockOn ? 'LOCKED ON — TAB to switch' : 'LOCK ON to a robot', false], ['1-4', 'ROAR · STOMP · SPIN · REST', false], ['<- ->', 'turn the camera (or click + mouse)', false]);
    const bx = W - 340, by = 262; ctx.fillStyle = 'rgba(18,4,8,0.55)'; ctx.fillRect(bx - 12, by - 16, 336, rows.length * 18 + 14);
    rows.forEach(([k, n, dim], i) => { txt(k, bx, by + i * 18, 12, dim ? '#755' : '#ffd23a', 'left', FONT_M); txt(n, bx + 56, by + i * 18, 12, dim ? '#866' : '#fde', 'left', FONT_M); });
  }
  if (K.state === 'stagger') txtGlow('STUNNED!', W / 2, H * 0.62, 30, '#fff', '#ffd23a', 'center', FONT_D, 0.6 + 0.4 * Math.sin(Game.t * 25), 2);
  if (K.state === 'held') txtGlow('GRABBED!', W / 2, H * 0.62, 30, '#fff', '#ff4444', 'center', FONT_D, 0.6 + 0.4 * Math.sin(Game.t * 25), 2);
}
function drawAbyssMeter(f) { const A = f.abyss, w = 420; txtGlow('INTERRUPT THE BLAST!', W / 2, 130, 26, '#fff', '#ff3a6e', 'center', FONT_D, 0.8 + 0.2 * Math.sin(Game.t * 15), 3); bar(W / 2 - w / 2, 150, w, 14, A.got / A.need, null, '#ffd23a'); bar(W / 2 - w / 2, 172, w, 6, 1 - A.t / A.max, null, '#ff3a6e'); }
function drawRadioBox(f, M) { // the co-pilot / harbor control radio
  const r = f.radioCur;
  if (r) {
    const a = Math.min(1, r.age * 5, (r.life - r.age) * 3), lines = wrapLines(r.t, 380, 15);
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,12,20,0.78)'; ctx.fillRect(18, 74, 444, 30 + lines.length * 19); const rc = r.who === 'cmd' ? '#ffb347' : r.who === 'doc' ? '#7dffc0' : M.cols.glow; ctx.fillStyle = rc; ctx.fillRect(18, 74, 4, 30 + lines.length * 19);
    txt((r.who === 'pilot' ? '{d} ' : '{o} ') + r.sp, 32, 88, 12, rc, 'left', FONT_M, 1, 2);
    lines.forEach((l, i) => txt(l, 32, 108 + i * 19, 15, '#e8f4ff', 'left', FONT_M));
    ctx.restore();
  }
}
function drawHUD(f, mini) {
  const M = f.mech, K = f.kaiju, d = M.d;
  if (mini) { drawRadioBox(f, M); if (f.abyss) drawAbyssMeter(f); return; } // the cockpit shows the rest on its own screens
  if (f.phase === 'intro' && f.it < 2.5) { txtGlow('DEPLOYING ' + d.name, W / 2, H - 70, 26, '#dff', M.cols.glow, 'center', FONT_D, Math.min(1, f.it * 2), 6); return; }
  // boss bar(s): one wide bar, or two side by side in a double event (the one you are locked on to is outlined)
  const ks = (f.kaijus || [K]).filter(k => k.state !== 'hidden' && !k.gone && !k.player && (!f.roam || (k.state !== 'dead' && Math.hypot(k.x - M.x, k.z - M.z) < 3200))).slice(0, 2);
  ks.forEach((Q, i) => drawBossBar(f, Q, ks.length === 1 ? W / 2 - 320 : W / 2 - 330 + i * 345, ks.length === 1 ? 640 : 315, ks.length > 1 && Q === K));
  drawRadioBox(f, M);
  // mech panel
  f.mTrail = f.mTrail === undefined ? 1 : damp(f.mTrail, M.hp / M.maxHp, f.mTrail > M.hp / M.maxHp + 0.002 ? 2.5 : 30, 1 / 60);
  const hp = M.hp / M.maxHp, px = 26, py = H - 92;
  ctx.fillStyle = 'rgba(4,12,20,0.6)'; ctx.fillRect(px - 10, py - 26, 400, 96);
  txt(d.name, px, py - 10, 18, '#fff', 'left', FONT_D, 1, 3); txt(d.copilot + ' + ' + (Run.pilot || 'PILOT'), px + 390 - 10, py - 10, 12, M.cols.glow, 'right', FONT_M, 1, 1);
  bar(px, py + 6, 370, 16, hp, f.mTrail, hp > 0.5 ? '#3fe08a' : hp > 0.25 ? '#ffc43a' : (Math.sin(Game.t * 12) > 0 ? '#ff3b3b' : '#a01818'));
  txt('HULL ' + Math.ceil(hp * 100) + '%', px + 4, py + 14, 11, '#03140a', 'left', FONT_M);
  const cost = WCOST[M.wk || M.id] * M.mods.cost, en = M.energy / 100, ready = M.energy >= cost;
  bar(px, py + 30, 370, 9, en, null, f.flashMeter > 0 && Math.sin(Game.t * 40) > 0 ? '#ff4444' : ready ? '#40d8ff' : '#2a6e88');
  ctx.fillStyle = '#fff'; ctx.fillRect(px + 370 * cost / 100, py + 28, 2, 13);
  txt((ready ? '{>} ' : '  ') + d.weapon + '  [L]', px, py + 54, 12, ready ? '#7ef' : '#5a7a88', 'left', FONT_M, 1, 1);
  if (M.held) txtGlow('HOLDING ' + M.held.name + ' (' + M.held.dur + ' HITS LEFT)  ·  J SWING  ·  K THROW', px - 6, py - 44, 14, '#ffd23a', '#ff8a00', 'left', FONT_D, 1, 1);
  if (Run.mode === 'rush') txtGlow('WAVE ' + Run.wave + '   ·   SCORE ' + Run.score, W - 22, 20, 18, '#ffd23a', '#ff8a00', 'right', FONT_D, 1, 2);
  // sync
  const sx = W / 2 - 190, sy = H - 46, full = M.sync >= 100;
  txt('NEURAL SYNC', W / 2, sy - 14, 12, full ? '#fff' : '#9cc', 'center', FONT_M, 1, 3);
  if (full) { ctx.save(); ctx.shadowColor = M.cols.glow; ctx.shadowBlur = 20 + 10 * Math.sin(Game.t * 8); bar(sx, sy, 380, 12, 1, null, M.cols.glow); ctx.restore(); txtGlow('OVERDRIVE READY — PRESS ' + (f.is3 ? '[Q]' : '[I]'), W / 2, sy + 28, 16, '#fff', M.cols.glow, 'center', FONT_D, 0.75 + 0.25 * Math.sin(Game.t * 8), 2); }
  else bar(sx, sy, 380, 12, M.sync / 100, null, mixHex('#2a6e88', M.cols.glow, M.sync / 100));
  circ(sx - 14, sy + 6, 7, M.cols.glow); circ(sx + 394, sy + 6, 7, '#ffb347');
  if (!Input.touchMode && f.is3 && f.phase !== 'intro') drawPilotCam(f, M, W - 272, H - 186, 252, 150); // the pilots in their harness
  // combo
  if (M.chain >= 3) { const s = 1 + Math.max(0, 0.3 - (1.2 - M.chainT)) * 1.5, col = M.chain >= 20 ? '#ff7ad8' : M.chain >= 10 ? M.cols.glow : '#ffd23a'; txtGlow(M.chain + ' HITS', W - 40, f.is3 ? 300 : 220, 34 * s, col, '#ff8a00', 'right', FONT_D, Math.min(1, M.chainT * 2), 2); } // (below the radar in 3D)
  if (M.flowT > 0) { // FLOW STATE: the pilots are in perfect rhythm
    const a = Math.min(1, M.flowT) * (0.75 + 0.25 * Math.sin(Game.t * 8)); txtGlow('FLOW', W - 40, f.is3 ? 342 : 262, 30, '#fff', M.cols.glow, 'right', FONT_D, a, 8); bar(W - 160, f.is3 ? 360 : 280, 120, 5, M.flowT / 6, null, M.cols.glow);
    ctx.save(); ctx.globalAlpha = 0.16 * a; const g = ctx.createLinearGradient(0, 0, W * 0.12, 0); g.addColorStop(0, M.cols.glow); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W * 0.12, H); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.fillRect(0, 0, W * 0.12, H); ctx.restore(); }
  // abyss interrupt meter
  if (f.abyss) drawAbyssMeter(f);
  if (M.state === 'grabbed') txtGlow('MASH ANY ATTACK BUTTON!', W / 2, H * 0.62, 30, '#fff', '#ff4444', 'center', FONT_D, 0.6 + 0.4 * Math.sin(Game.t * 25), 2);
  // controls hint
  if (f.hint && f.phase === 'fight' && f.is3 && Input.touchMode) { txt('Drag the left side of the screen to move', W - 22, 250, 13, '#cfe', 'right', FONT_M); }
  else if (f.hint && f.phase === 'fight' && f.is3) {
    const lines = Input.padOn ? ['MOVE  left stick (circle around it!)', 'PUNCH  A  (tap x3 combo)', 'ROCKET  hold X, release', 'WEAPON  Y', 'BLOCK  LB  (tap = PARRY)', 'DASH  B', 'GRAB  d-pad up  (stunned monster = THROW)', 'KICK  d-pad right', 'OVERDRIVE  RB'] : ['MOVE  W A S D  (circle around it!)', 'PUNCH  J or click  (tap x4 = HAMMER SLAM)', 'KICK  R' + (Run.coop ? ' or O' : '') + '  (boot it into buildings)', 'ROCKET PUNCH  hold K', 'WEAPON  L', 'BLOCK  SHIFT  (tap just before = PARRY)', 'COUNTER  J right after a parry', 'DASH  SPACE  (J while dashing = DASH STRIKE)', 'GRAB  E  (cargo, or THROW a stunned monster)', Run.coop ? 'OVERDRIVE  Q + I together (both pilots!)' : 'OVERDRIVE  Q  (when sync is full)', 'COCKPIT VIEW  V   ·   10-hit chain = FLOW', F && F.training ? 'T  monster attacks on/off · P pause' : 'H hides this · P pauses'];
    if (f.kaijus && f.kaijus.length > 1 && !f.roam) lines.splice(lines.length - 1, 0, Input.padOn ? 'SWITCH TARGET  view / back button' : 'SWITCH TARGET  TAB  (two monsters!)');
    if (f.extraHints) lines.splice(lines.length - 1, 0, ...f.extraHints);
    const bx = W - 340, by = 262;
    ctx.fillStyle = 'rgba(4,12,20,0.55)'; ctx.fillRect(bx - 12, by - 16, 336, lines.length * 18 + 14);
    lines.forEach((l, i) => txt(l, bx, by + i * 18, 12, i === lines.length - 1 ? '#789' : '#cfe', 'left', FONT_M));
  } else if (f.hint && f.phase === 'fight') {
    const lines = Input.padOn ? ['MOVE  stick / d-pad', 'PUNCH  A  (tap x3 combo)', 'ROCKET  hold X, release', 'WEAPON  Y', 'BLOCK  LB  (tap = PARRY)', 'DASH  B', 'OVERDRIVE  RB'] : ['MOVE  A / D', 'PUNCH  J  (tap x3 combo)', 'ROCKET PUNCH  hold K', 'WEAPON  L', 'BLOCK  S  (tap right before hit = PARRY)', 'DASH  SPACE (dodge attacks, slip through it)', 'GRAB  W  (ships & containers)', 'OVERDRIVE  I  (when sync is full)', 'H hides this · P pauses'];
    const bx = W - 340, by = 84;
    ctx.fillStyle = 'rgba(4,12,20,0.55)'; ctx.fillRect(bx - 12, by - 16, 336, lines.length * 18 + 14);
    lines.forEach((l, i) => txt(l, bx, by + i * 18, 12, i === lines.length - 1 ? '#789' : '#cfe', 'left', FONT_M));
  }
}
function drawFight(f) {
  if (R3 && R3.on) { drawFight3D(f); return; }
  const M = f.mech, K = f.kaiju;
  World.drawBack();
  Cam.apply();
  drawProps(f);
  if (K.state !== 'hidden') K.draw();
  drawItems(f);
  drawMech(M);
  if (f.supply.heli) drawSupplyHeli(f.supply.heli);
  drawParts(false);
  World.drawWaterFront();
  World.foam(M.x, 66 * M.d.scale, M.yOff > -40 ? 1 : 0);
  if (K.state !== 'hidden' && K.yOff < 120) World.foam(K.x, K.halfW * 0.85);
  for (const h of f.hazards) drawHazard(h);
  for (const p of f.projs) drawProj(p);
  drawItemPrompts(f);
  if (f.beam) { const b = f.beam, x1 = b.dir > 0 ? ARENA_R + 400 : ARENA_L - 400, w = 46 + Math.sin(Game.t * 50) * 8; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = b.col; ctx.shadowBlur = 40; ctx.fillStyle = hexA('#3a8bff', 0.7); ctx.fillRect(Math.min(b.x0, x1), b.y - w / 2, Math.abs(x1 - b.x0), w); ctx.fillStyle = '#e8f4ff'; ctx.fillRect(Math.min(b.x0, x1), b.y - w / 5, Math.abs(x1 - b.x0), w / 2.5); ctx.restore(); }
  if (f.pods) for (const p of f.pods) { glowDot(p.x, p.y + 20, 40, '#ffb347', 0.8); circ(p.x, p.y, 12, '#dde'); }
  drawParts(true);
  for (const p of f.pops) txt(p.t, p.x, p.y, p.size, p.col, 'center', FONT_D, Math.min(1, p.life * 2.5));
  World.drawFront();
  drawFightOverlay(f);
}
function drawFightOverlay(f) {
  const M = f.mech, K = f.kaiju;
  if (f.ult && (!f.ult.M || f.ult.M === f.me)) { const UM = f.ult.M || M, a = 0.85; ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, 56); ctx.fillRect(0, H - 56, W, 56); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(UM.cols.glow, 0.25); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 26; i++) { const y = rand(60, H - 60), x = rand(W); ctx.moveTo(x, y); ctx.lineTo(x - UM.face * rand(80, 240), y); } ctx.stroke(); ctx.restore(); }
  for (const k of (f.kaijus || [K])) if (k !== f.me && k.drawWarn) k.drawWarn();
  if (f.phase !== 'won' && f.phase !== 'lost' || f.outT < 1) (f.me && f.me.team === 'kaiju' ? drawPKHUD : drawHUD)(f, !!f.cockpitNow);
  if (f.nameCard > 0.01) { // intro title card
    const a = f.phase === 'fight' ? Math.max(0, f.nameCard -= 0.05) : f.nameCard, x = W * 0.06 + (1 - easeOut(a)) * -200;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, H * 0.25, W * 0.62 * easeOut(a), 150);
    txt('CODENAME', x, H * 0.25 + 24, 16, '#ff9a9a', 'left', FONT_M, 1, 6);
    const two = f.kaijus && f.kaijus.length > 1; txtGlow(two ? f.kaijus.map(k => k.name).join(' + ') : K.name, x, H * 0.25 + 76, two ? 50 : 72, '#fff', K.def.blood, 'left', FONT_D, 1, two ? 5 : 8);
    txt('THREAT CLASS ' + K.def.cls + '   ·   ' + World.env.label, x, H * 0.25 + 126, 15, '#ffd0a0', 'left', FONT_M, 1, 3);
    if (f.waveLabel) txtGlow(f.waveLabel, x, H * 0.25 + 162, 22, '#ffd23a', '#ff8a00', 'left', FONT_D, 1, 3);
    ctx.restore();
  }
  for (const b of f.banners) { if (f.cockpitNow && f.mech && f.mech.state === 'grabbed' && b.t === 'MASH TO BREAK FREE!') continue; const t = 1 - b.life / b.max, s = t < 0.12 ? lerp(1.8, 1, t / 0.12) : 1, a = Math.min(1, b.life * 3); txtGlow(b.t, W / 2, H * 0.4 - f.banners.indexOf(b) * 50, 54 * s, '#fff', b.col, 'center', FONT_D, a, 4); }
  if (f.net && (f.phase === 'won' || f.phase === 'lost')) drawNetOutro(f);
  else if (f.phase === 'won' && f.result) drawResults(f);
  if (f.phase === 'lost' && f.outT > 3.6 && !f.net) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    txtGlow(Run.mode === 'rush' ? 'RUSH OVER' : 'MECH LOST', W / 2, 330, 64, '#fff', '#ff4444', 'center', FONT_D, 1, 6);
    txt(Run.mode === 'rush' ? 'You reached wave ' + Run.wave + '   ·   score ' + Run.score + '   ·   best wave ' + (Save.data.rushBest || 0) : 'Pilots ejected safely. The monster is still out there.', W / 2, 390, 16, '#ccd', 'center', FONT_M);
    f.lostOpts().forEach((o, i) => txt((f.sel === i ? '{>}  ' : '') + o[0], W / 2, 470 + i * 56, 26, f.sel === i ? '#ffd23a' : '#889', 'center', FONT_D, 1, 3));
    wrapLines('TIP: ' + (K.def.intel || ''), 900, 14).forEach((l, i) => txt(l, W / 2, 650 + i * 20, 14, '#9cc', 'center', FONT_M));
  }
  if (f.drawChat) f.drawChat();
  if (f.paused && f.pauseOpts) { // online games: a menu over the running match
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, W, H); txtGlow('MENU', W / 2, 170, 54, '#fff', '#7ff', 'center', FONT_D, 1, 8);
    f.pauseOpts().forEach((o, i) => { const s = typeof o[0] === 'function' ? o[0]() : o[0]; txt((f.pauseSel === i ? '{>}  ' : '') + s, W / 2, 250 + i * 50, 24, f.pauseSel === i ? '#ffd23a' : '#99a', 'center', FONT_D, 1, 3); });
    txt('The match keeps running while this menu is open.', W / 2, H - 40, 13, '#9ab', 'center', FONT_M);
  }
  else if (f.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, W, H);
    txtGlow('PAUSED', W / 2, 210, 60, '#fff', '#7ff', 'center', FONT_D, 1, 8);
    if (f.moveList) { drawMoveList(); return; }
    ['RESUME', 'RESTART FIGHT', 'MOVE LIST', f.hint ? 'HIDE CONTROLS' : 'SHOW CONTROLS', R3 && R3.on ? 'GRAPHICS: ' + gfxName() : 'GRAPHICS: CLASSIC 2D', 'QUIT TO TITLE'].forEach((s, i) => txt((f.pauseSel === i ? '{>}  ' : '') + s, W / 2, 270 + i * 48, 26, f.pauseSel === i ? '#ffd23a' : '#99a', 'center', FONT_D, 1, 3));
    txt('INTEL: ' + K.def.intel, W / 2, 578, 14, '#9cc', 'center', FONT_M);
    txt('M turns sound ' + (Save.data.mute ? 'ON' : 'OFF'), W / 2, 606, 12, '#678', 'center', FONT_M);
  }
  drawTouchButtons(f.phase === 'fight' && !f.paused);
}
function drawNetOutro(f) { // online match over: who won, then back to the lobby
  if (f.outT < 2.2) return; Medals.give('online');
  const a = Math.min(1, (f.outT - 2.2) * 2), robotsWon = f.phase === 'won', me = f.me, mine = me && (me.team === 'mech') === robotsWon;
  const title = f.versus ? (robotsWon ? 'ROBOTS WIN!' : 'MONSTERS WIN!') : (robotsWon ? 'MISSION COMPLETE' : 'MISSION FAILED');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(2,8,14,0.7)'; ctx.fillRect(0, H * 0.32, W, 170);
  txtGlow(title, W / 2, H * 0.32 + 62, 64, '#fff', mine ? '#7ff' : '#ff5a5a', 'center', FONT_D, 1, 6);
  txt(f.versus ? (mine ? 'Your team won the match!' : 'Your team lost this one. Rematch?') : (robotsWon ? 'The city is safe. Great teamwork!' : 'The monsters won this time.'), W / 2, H * 0.32 + 112, 18, '#dfe', 'center', FONT_M);
  txt('Back to the lobby in ' + Math.max(0, Math.ceil(8 - f.outT)) + '...', W / 2, H * 0.32 + 145, 14, '#9ab', 'center', FONT_M);
  ctx.restore();
}
function drawResults(f) {
  const r = f.result, a = Math.min(1, (f.outT - 4.2) * 2);
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(2,8,14,0.82)'; ctx.fillRect(W / 2 - 300, 150, 600, 420); ctx.strokeStyle = '#7ff'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 300, 150, 600, 420);
  txtGlow('MISSION COMPLETE', W / 2, 200, 40, '#fff', '#7ff', 'center', FONT_D, 1, 5);
  const gc = { S: '#ffd23a', A: '#7ff', B: '#9f9', C: '#ccc' }[r.g];
  txtGlow(r.g, W / 2 + 190, 330, 130, gc, gc, 'center', FONT_D);
  const rows = [['TIME', fmtTime(r.time)], ['DAMAGE TAKEN', r.taken + ' HULL'], ['PERFECT PARRIES', r.parries], ['BEST COMBO', r.combo + ' HITS'], ['SCORE', r.score]];
  rows.forEach((row, i) => { txt(row[0], W / 2 - 260, 270 + i * 44, 18, '#9cc', 'left', FONT_M, 1, 2); txt(String(row[1]), W / 2 + 60, 270 + i * 44, 22, '#fff', 'right', FONT_D); });
  txt('PRESS ENTER TO CONTINUE', W / 2, 535, 18, '#ffd23a', 'center', FONT_D, 0.6 + 0.4 * Math.sin(Game.t * 5), 3);
  ctx.restore();
}
function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); }

function drawFight3D(f) {
  ctx.clearRect(0, 0, W, H);
  R3W.renderFight(f);
  Cam.screen();
  for (const p of f.pops) { const q = R3.project(p.x, p.y); txt(p.t, q.x, q.y, p.size, p.col, 'center', FONT_D, Math.min(1, p.life * 2.5)); }
  const it = itemPromptTarget(f);
  if (it) { const q = R3.project(it.x, WATER - 160, -120); txtGlow((Input.padOn ? '{^} D-PAD UP' : '{^} W') + '  GRAB ' + it.name, q.x, q.y, 22, '#fff', '#ffd23a', 'center', FONT_D, 0.7 + 0.3 * Math.sin(Game.t * 8), 2); }
  R3W.vignette();
  drawFightOverlay(f);
}

// ---------- move list (pause menu + training) ----------
const MOVE_LIST = [
  ['PUNCH COMBO', 'J  J  J', 'Jab, cross, uppercut'], ['HAMMER SLAM', 'J  J  J  J', '4th hit: two-fisted overhead slam'], ['THRUST KICK', 'R', 'Shoves the monster far back. Kick it into towers!'],
  ['ROCKET PUNCH', 'hold K, let go', 'Fully charged = guard breaker'], ['WEAPON', 'L', 'Uses energy (blue bar)'], ['BLOCK / PARRY', 'SHIFT', 'Tap right before a yellow hit to parry'],
  ['COUNTER', 'J after a parry', 'Instant heavy straight that always stuns'], ['DASH', 'SPACE', 'Dodge red zones, slip through the monster'], ['DASH STRIKE', 'J while dashing', 'Shoulder charge'],
  ['GRAB CARGO', 'E near a ship', 'Swing it with J, throw it with K'], ['MONSTER THROW', 'E near a STUNNED monster', 'Lift it overhead and hurl it'], ['FINISHER', 'E when it is stunned + nearly dead', 'Cinematic throw that ends the fight'],
  ['OVERDRIVE', 'Q when sync is full', 'Your robot\'s super move (co-op: Q + I together)'],
];
function drawMoveList() {
  ctx.fillStyle = 'rgba(2,8,14,0.92)'; ctx.fillRect(W / 2 - 470, 70, 940, 590);
  drawIcon('book', W / 2 - 150, 112, 34, '#fff', '#7ff'); txtGlow('MOVE LIST', W / 2 + 20, 112, 40, '#fff', '#7ff', 'center', FONT_D, 1, 6);
  MOVE_LIST.forEach(([n, k, d], i) => { const y = 168 + i * 36; txt(n, W / 2 - 440, y, 17, '#ffd23a', 'left', FONT_D, 1, 2); txt(k, W / 2 - 180, y, 15, '#fff', 'left', FONT_M, 1, 1); txt(d, W / 2 + 70, y, 13, '#9cc', 'left', FONT_M); });
  txt('PRESS ENTER TO GO BACK', W / 2, 648, 14, '#789', 'center', FONT_M, 1, 3);
}
