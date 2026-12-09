// ===================== 17 A3 CORE: the true-3D arena — math, controls, 3D particles =====================
// Arena mode is real 3D gameplay: fighters move anywhere on the x/z sea floor (y is up),
// and the camera follows behind the robot, locked on to the monster.
const A3 = { cx: 1200, cz: -300, R: 1750 };          // arena center and the robot's boundary radius
const a3f = yaw => [Math.cos(yaw), -Math.sin(yaw)];   // forward (x, z) of a yaw angle; right = (sin, cos)
const yawTo = (dx, dz) => Math.atan2(-dz, dx);
const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnTo = (cur, want, step) => cur + clamp(wrapA(want - cur), -step, step);
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
function approach2(o, tx, tz, s) { const dx = tx - o.vx, dz = tz - o.vz, L = Math.hypot(dx, dz); if (L <= s) { o.vx = tx; o.vz = tz; } else { o.vx += dx / L * s; o.vz += dz / L * s; } }
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function seg3Dist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / L2, 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t); }
// sea surface height — must match the ocean shader in arena mode
function seaY3(x, z, t) {
  let w = Math.sin(x * 0.012 + t * 1.5) * 4 + Math.sin(x * 0.029 - t * 2.2) * 2.5 + Math.sin(x * 0.005 + t * 0.6) * 3;
  const far = 0.35 + 0.65 * sstep(1900, 4200, Math.hypot(x - A3.cx, z - A3.cz));
  w += far * (Math.sin(x * 0.004 + z * 0.009 + t * 0.9) * 7 + Math.sin(z * 0.021 - t * 1.6 + x * 0.002) * 4 + Math.sin((x + z) * 0.013 + t * 1.3) * 2.5);
  return 60 - w;
}
// attack areas on the water (used for both the warning decal and the hit test)
//   circle {x,z,r}  sector {x,z,yaw,r0,r1,ang}  rect {x,z,yaw,len,w}  ring {x,z,r,w}
function inArea(a, px, pz, pr = 0) {
  const dx = px - a.x, dz = pz - a.z, d = Math.hypot(dx, dz);
  switch (a.s) {
    case 'circle': return d <= a.r + pr;
    case 'ring': return Math.abs(d - a.r) <= a.w + pr;
    case 'sector': { if (d > a.r1 + pr || d < (a.r0 || 0) - pr) return false; if (d < pr) return true; return Math.abs(wrapA(yawTo(dx, dz) - a.yaw)) <= a.ang + Math.asin(Math.min(1, pr / Math.max(d, 1))); }
    case 'rect': { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; return lx >= -pr && lx <= a.len + pr && Math.abs(lz) <= a.w + pr; }
  }
  return false;
}
function areaEscape(a, px, pz) { // best direction (x, z) to step out of an area — used by the test autopilot
  const dx = px - a.x, dz = pz - a.z, d = Math.hypot(dx, dz) || 1;
  if (a.s === 'circle' || a.s === 'ring') return [dx / d, dz / d];
  const r = [Math.sin(a.yaw), Math.cos(a.yaw)], side = dx * r[0] + dz * r[1] >= 0 ? 1 : -1;
  if (a.s === 'rect') return [r[0] * side, r[1] * side];
  const lat = Math.abs(wrapA(yawTo(dx, dz) - a.yaw)), sideDist = d * Math.sin(Math.max(0, a.ang - lat)), backDist = a.r1 - d;
  return sideDist < backDist ? [r[0] * side, r[1] * side] : [dx / d, dz / d];
}

// ---------- controls for 3D (camera-relative movement) ----------
const BIND3 = {
  fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  punch: ['KeyJ', 'KeyZ', 'MouseL', 'PadA', 'TPunch'], rocket: ['KeyK', 'KeyX', 'PadX', 'TRocket'], weapon: ['KeyL', 'KeyC', 'PadY', 'TWeapon'],
  dash: ['Space', 'PadB', 'TDash'], block: ['ShiftLeft', 'ShiftRight', 'MouseR', 'PadLB', 'PadLT', 'TBlock'],
  grab: ['KeyE', 'KeyF', 'PadUp', 'PadR3', 'TGrab'], ult: ['KeyQ', 'KeyI', 'KeyU', 'PadRB', 'PadRT', 'TUlt'],
};
const held3 = a => BIND3[a].some(c => Input.down.has(c));
const hit3 = a => BIND3[a].some(c => Input.pressed.has(c));
const up3 = a => BIND3[a].some(c => Input.released.has(c));
function moveInput3() { // [right, forward] in -1..1, relative to the camera (in the city the arrow keys turn the camera instead)
  const ak = typeof F !== 'undefined' && F && F.arrowCam, h = (a, k) => ak ? Input.down.has(k) : held3(a);
  let x = (h('right', 'KeyD') ? 1 : 0) - (h('left', 'KeyA') ? 1 : 0), y = (h('fwd', 'KeyW') ? 1 : 0) - (h('back', 'KeyS') ? 1 : 0);
  const st = Input.stick; if (st && Math.hypot(st.x, st.y) > 0.22) { x = st.x; y = -st.y; }
  const J = Input.joy; if (J && J.on && Math.hypot(J.x, J.y) > 0.12) { x = J.x; y = -J.y; }
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
  return [x, y];
}
canvas.addEventListener('mousedown', e => { if (e.button === 0) Input.press('MouseL'); if (e.button === 2) Input.press('MouseR'); });
window.addEventListener('mouseup', e => { if (e.button === 0) Input.release('MouseL'); if (e.button === 2) Input.release('MouseR'); });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 3D particles ----------
const P3 = [];
function sp3(o) { if (P3.length > 1500) P3.splice(0, 100); o.life = o.max = o.life || 0.6; o.vx = o.vx || 0; o.vy = o.vy || 0; o.vz = o.vz || 0; o.g = o.g || 0; o.drag = o.drag || 0; o.size = o.size || 4; P3.push(o); return o; }
function dir3(dx, dz, up, spread) { // random direction biased toward (dx, dz) and up
  const a = Math.atan2(dz, dx) + rand(-1, 1) * spread, h = Math.hypot(dx, dz) > 0.01 ? 1 : 0, e = rand(-0.2, 1) * (h ? 0.9 : 1.4) + up;
  const c = Math.cos(e); return h ? [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c] : [Math.cos(rand(TAU)) * c, Math.abs(Math.sin(e)) + 0.3, Math.sin(rand(TAU)) * c];
}
const FX3 = {
  sparks(x, y, z, n, col = '#ffd27a', spd = 9, dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const d = dir3(dx, dz, 0.3, 1.1), s = rand(0.3, 1) * spd * 60; sp3({ type: 'spark', x, y, z, vx: d[0] * s, vy: d[1] * s + 120, vz: d[2] * s, g: -900, drag: 1.5, life: rand(0.25, 0.6), size: rand(1.5, 3.5), col }); } },
  blood(x, y, z, n, col = '#3ff7d0', dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const d = dir3(dx, dz, 0.35, 0.9), s = rand(120, 620); sp3({ type: 'glow', x, y, z, vx: d[0] * s, vy: d[1] * s + 200, vz: d[2] * s, g: -1100, drag: 0.6, life: rand(0.6, 1.3), size: rand(4, 11), col, splash: true }); } },
  splash(x, z, n = 20, pow = 1) {
    const y = seaY3(x, z, World.t);
    for (let i = 0; i < n; i++) sp3({ type: 'drop', x: x + rand(-40, 40) * pow, y: y + rand(-4, 6), z: z + rand(-40, 40) * pow, vx: rand(-260, 260) * pow, vy: rand(200, 720) * pow, vz: rand(-260, 260) * pow, g: -1500, life: rand(0.5, 1.1), size: rand(2, 6) * Math.min(pow, 1.6) });
    FX3.ring(x, z, 30 + 60 * pow, 'rgba(220,240,255,0.5)');
  },
  smoke(x, y, z, n = 6, col = 'rgba(40,44,52,0.6)', big = 1) { for (let i = 0; i < n; i++) sp3({ type: 'smoke', x: x + rand(-14, 14), y: y + rand(-10, 10), z: z + rand(-14, 14), vx: rand(-40, 40), vy: rand(30, 110), vz: rand(-40, 40), life: rand(0.8, 1.8), size: rand(14, 32) * big, grow: 40 * big, col }); },
  ring(x, z, r, col) { sp3({ type: 'ring', x, y: 0, z, life: 0.7, size: r, col }); },
  shock(x, y, z, r, col = '#9ef') { sp3({ type: 'shock', x, y, z, life: 0.45, size: r, col }); if (r >= 280 && R3 && R3.on) R3.ripple(x, y, z, Math.min(1.4, r / 450)); }, // big shockwaves ripple the screen
  flash(x, y, z, r, col = '#fff', life = 0.18) { sp3({ type: 'flash', x, y, z, life, size: r, col }); if (R3 && R3.flashAt3) R3.flashAt3(x, y, z, col, Math.min(2.5, r / 120)); },
  embers(x, y, z, n, col = '#ff9a3a') { for (let i = 0; i < n; i++) sp3({ type: 'ember', x: x + rand(-20, 20), y: y + rand(-20, 20), z: z + rand(-20, 20), vx: rand(-80, 80), vy: rand(40, 200), vz: rand(-80, 80), g: 40, drag: 0.5, life: rand(0.6, 1.6), size: rand(1.5, 3.5), col }); },
  debris(x, y, z, n, col = '#3a3f48') { for (let i = 0; i < n; i++) sp3({ type: 'debris', x, y, z, vx: rand(-420, 420), vy: rand(200, 700), vz: rand(-420, 420), g: -1400, life: rand(0.7, 1.4), size: rand(4, 12), col, rot: rand(TAU), vr: rand(-12, 12) }); },
  puff(x, y, z, col, size = 10, life = 0.35) { sp3({ type: 'glow', x, y, z, life, size, col }); },
  stomp(x, z, k = 1) { // a giant foot lands in the sea: a ring rolling out, a crown of spray, a low drift of mist (potato mode: the ring and a few drops)
    const y = seaY3(x, z, World.t), pot = !!(R3 && R3.potato), n = Math.round((pot ? 4 : 11) * k);
    FX3.ring(x, z, 100 * k, 'rgba(220,240,255,0.5)');
    for (let i = 0; i < n; i++) { const a = rand(TAU), sp = rand(110, 300) * k; sp3({ type: 'drop', x: x + Math.cos(a) * 34 * k, y: y + 2, z: z + Math.sin(a) * 34 * k, vx: Math.cos(a) * sp, vy: rand(240, 520) * Math.sqrt(k), vz: Math.sin(a) * sp, g: -1500, life: rand(0.45, 0.85), size: rand(2, 4.8) }); }
    if (!pot) for (let i = 0; i < 3; i++) { const a = rand(TAU); sp3({ type: 'smoke', x: x + Math.cos(a) * 44 * k, y: y + 8, z: z + Math.sin(a) * 44 * k, vx: Math.cos(a) * 55, vy: rand(16, 46), vz: Math.sin(a) * 55, life: rand(0.6, 1.05), size: rand(15, 26) * k, grow: 38 * k, col: 'rgba(214,230,244,0.4)' }); }
  },
  spray(x, z, dx, dz, k = 1) { // a fist or a foot tearing out of the surface: a fan of sea thrown up and forward
    const y = seaY3(x, z, World.t), n = Math.round((R3 && R3.potato ? 5 : 14) * k);
    for (let i = 0; i < n; i++) { const sp = rand(140, 420) * k; sp3({ type: 'drop', x: x + rand(-25, 25), y: y + rand(0, 8), z: z + rand(-25, 25), vx: dx * sp + rand(-90, 90), vy: rand(380, 820) * Math.sqrt(k), vz: dz * sp + rand(-90, 90), g: -1500, life: rand(0.5, 0.95), size: rand(2.5, 6) }); }
    FX3.ring(x, z, 70 * k, 'rgba(220,240,255,0.45)');
  },
  breath(x, y, z, dx, dz, n = 3) { for (let i = 0; i < n; i++) sp3({ type: 'smoke', x: x + rand(-10, 10), y: y + rand(-10, 10), z: z + rand(-10, 10), vx: dx * rand(90, 170) + rand(-20, 20), vy: rand(10, 50), vz: dz * rand(90, 170) + rand(-20, 20), life: rand(1.2, 2), size: rand(14, 24), grow: 46, col: 'rgba(205,215,228,0.32)' }); }, // steaming monster breath
};
function updateP3(dt) {
  const t = World.t;
  for (let i = P3.length - 1; i >= 0; i--) {
    const p = P3[i]; p.life -= dt;
    if (p.life <= 0) { P3.splice(i, 1); continue; }
    p.vy += p.g * dt; if (p.drag) { const k = 1 - p.drag * dt; p.vx *= k; p.vz *= k; p.vy *= 1 - p.drag * dt * 0.5; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.rot !== undefined) p.rot += p.vr * dt;
    if (p.grow) p.size += p.grow * dt;
    if ((p.type === 'glow' || p.type === 'drop' || p.type === 'debris') && p.vy < 0 && !p.slick) {
      const sy = seaY3(p.x, p.z, t);
      if (p.y < sy - 2) {
        if (p.splash && chance(0.5)) { FX3.ring(p.x, p.z, 14, hexA(p.col, 0.5)); sp3({ type: 'glow', x: p.x, y: sy + 3, z: p.z, life: 1.6, size: p.size * 2.2, col: p.col, slick: true }); }
        if (p.type === 'debris') FX3.ring(p.x, p.z, 16, 'rgba(220,240,255,0.4)');
        P3.splice(i, 1);
      }
    }
  }
}
