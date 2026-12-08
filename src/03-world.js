// ===================== 03 WORLD: camera, environment, particles =====================
const HORIZON = 432;
const ENVS = {
  harbor: { skyTop: '#05070f', skyBot: '#1b2b44', sea: '#0b1a2a', seaFar: '#1d3550', fog: '#2a4060', rain: 1, bolts: 1, city: 1, tint: null, glow: '#ffb347', label: 'PORT HARLAN — 23:40',
    grade: { lift: [0, 0.018, 0.035], gamma: [1, 1.02, 1.05], gain: [1.07, 1, 0.93], sat: 1.12, con: 1.06 }, mist: 0.15, stars: 0.35, moon: 0.75, clouds: 0.8, cityGlow: '#ff9a50' , rays: 0.55, streaks: 0.65 },
  storm: { skyTop: '#07041a', skyBot: '#2c2350', sea: '#0d1026', seaFar: '#2a2a55', fog: '#3a3368', rain: 1.6, bolts: 2.4, city: 1, tint: 'rgba(80,40,140,0.08)', glow: '#9ef', label: 'KESSLER BAY — 02:15',
    grade: { lift: [0.02, 0, 0.045], gamma: [1, 1, 1.08], gain: [0.98, 0.97, 1.07], sat: 0.95, con: 1.12 }, mist: 0.2, stars: 0, moon: 0, clouds: 1, cityGlow: '#b080ff' , rays: 0.25, streaks: 0.7 },
  fog: { skyTop: '#0b1416', skyBot: '#46605e', sea: '#10201f', seaFar: '#3f5a57', fog: '#5d7a74', rain: 0.5, bolts: 0.3, city: 0.6, tint: 'rgba(120,160,150,0.10)', glow: '#cfe', label: 'NORTH SHOALS — 05:50',
    grade: { lift: [0.035, 0.045, 0.045], gamma: [1.04, 1.05, 1], gain: [0.96, 1, 0.98], sat: 0.78, con: 0.94 }, mist: 0.5, stars: 0, moon: 0.25, clouds: 0.9, cityGlow: '#cfe8d8' , rays: 0.35, streaks: 0.35 },
  dusk: { skyTop: '#1c0a1e', skyBot: '#d0542a', sea: '#1e1018', seaFar: '#7c3a2e', fog: '#9a4c36', rain: 0.7, bolts: 0.8, city: 0.8, tint: 'rgba(255,120,40,0.06)', glow: '#ffd27a', label: 'CAPE SOLANO — 19:05',
    grade: { lift: [0.015, 0, 0.045], gamma: [1, 0.99, 0.98], gain: [1.05, 0.99, 0.94], sat: 1.02, con: 1.06 }, mist: 0.12, stars: 0.1, moon: 1, clouds: 0.6, cityGlow: '#ffb070' , rays: 0.95, streaks: 0.5 },
  rift: { skyTop: '#0d0208', skyBot: '#4a0f2a', sea: '#12040c', seaFar: '#5a1430', fog: '#7a1d40', rain: 1.2, bolts: 1.6, city: 0.35, tint: 'rgba(255,0,80,0.07)', glow: '#ff3a6e', label: 'THE RIFT — DEPTH 0', rift: true,
    grade: { lift: [0.04, 0, 0.02], gamma: [1, 0.95, 1], gain: [1.1, 0.92, 1], sat: 1.15, con: 1.1 }, mist: 0.28, stars: 0.2, moon: 0, clouds: 0.85, cityGlow: '#ff3a6e' , rays: 0.6, streaks: 0.8 },
  dawn: { skyTop: '#2a3e6e', skyBot: '#ffb36b', sea: '#28405a', seaFar: '#f0a070', fog: '#ffcf9a', rain: 0, bolts: 0, city: 0.25, tint: null, glow: '#fff3c0', label: 'DAWN', sun: true,
    grade: { lift: [0.02, 0.01, 0.03], gamma: [1.02, 1, 0.98], gain: [1.06, 1, 0.95], sat: 1.05, con: 1 }, mist: 0.22, stars: 0, moon: 1, clouds: 0.55, cityGlow: '#ffcf9a' , rays: 0.9, streaks: 0.4 },
  reef: { skyTop: '#02090e', skyBot: '#0f3a44', sea: '#03161a', seaFar: '#0f4048', fog: '#1a4f57', rain: 0.4, bolts: 0.5, city: 0.5, tint: 'rgba(0,190,170,0.06)', glow: '#8affd8', label: 'BLACKWATER REEF — 03:30',
    grade: { lift: [0, 0.03, 0.035], gamma: [1.02, 1, 0.98], gain: [0.94, 1.03, 1.02], sat: 1.08, con: 1.08 }, mist: 0.34, stars: 0.55, moon: 0.7, clouds: 0.5, cityGlow: '#4affd8', rays: 0.5, streaks: 0.6 },
  day: { skyTop: '#2f64b0', skyBot: '#a4c8e8', sea: '#1f4a66', seaFar: '#5583aa', fog: '#a9c2d8', rain: 0, bolts: 0, city: 0.3, tint: null, glow: '#fff6dc', label: 'PORT HARLAN — 13:00', sun: true, day: true, sunDir: [0.45, 0.8, -0.55],
    grade: { lift: [0, 0, 0.012], gamma: [1, 1, 1], gain: [1.04, 1.02, 0.98], sat: 1.08, con: 1.04 }, mist: 0.05, stars: 0, moon: 1, clouds: 0.42, cityGlow: '#ffffff' , rays: 0.45, streaks: 0.2 },
};

// ---------- camera ----------
const Cam = {
  x: 1200, z: 1, sx: 0, sy: 0, trauma: 0, kickX: 0, kickY: 0,
  apply() { const z = this.z; ctx.setTransform(RS * z, 0, 0, RS * z, RS * (W / 2 - this.x * z + this.sx), RS * (GROUND - GROUND * z + this.sy)); },
  screen() { ctx.setTransform(RS, 0, 0, RS, 0, 0); },
  toScreen(wx, wy) { if (R3 && R3.on && Game.scene instanceof Fight) return R3.project(wx, wy); return { x: (wx - this.x) * this.z + W / 2 + this.sx, y: (wy - GROUND) * this.z + GROUND + this.sy }; },
  shake(a) { this.trauma = Math.min(1, this.trauma + a * (Save.data.shake ? 1 : 0.25)); },
  kick(dx, dy) { this.kickX += dx; this.kickY += dy; },
  update(dt, targetX, targetZ) {
    const minX = W / 2 / this.z - 60, maxX = 2400 - W / 2 / this.z + 60;
    this.x = damp(this.x, clamp(targetX, minX, maxX), 4, dt);
    this.z = damp(this.z, targetZ, 2.5, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const s = this.trauma * this.trauma * 22, tt = Game.t * 60;
    this.kickX = damp(this.kickX, 0, 14, dt); this.kickY = damp(this.kickY, 0, 14, dt);
    this.sx = (Math.sin(tt * 1.7) + Math.sin(tt * 2.9) * 0.5) * s + this.kickX;
    this.sy = (Math.cos(tt * 2.3) + Math.sin(tt * 3.7) * 0.5) * s + this.kickY;
  },
};
const waveY = (x, t) => WATER + Math.sin(x * 0.012 + t * 1.5) * 4 + Math.sin(x * 0.029 - t * 2.2) * 2.5 + Math.sin(x * 0.005 + t * 0.6) * 3;

// ---------- particles ----------
const Parts = [];
const ADD_TYPES = { spark: 1, glow: 1, flash: 1, ember: 1, shock: 1, bolt: 1 };
function spawnP(o) { if (Parts.length > 1100) Parts.splice(0, 60); o.life = o.max = o.life || 0.6; o.vx = o.vx || 0; o.vy = o.vy || 0; o.g = o.g || 0; o.drag = o.drag || 0; o.size = o.size || 4; Parts.push(o); return o; }
const FX = {
  sparks(x, y, n, dir = 0, col = '#ffd27a', spd = 9) {
    for (let i = 0; i < n; i++) { const a = dir + rand(-1, 1) * 1.1, s = rand(0.3, 1) * spd * 60; spawnP({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, g: 900, drag: 1.5, life: rand(0.25, 0.6), size: rand(1.5, 3.5), col }); }
  },
  blood(x, y, n, dir = 0, col = '#3ff7d0') {
    for (let i = 0; i < n; i++) { const a = dir + rand(-0.9, 0.9), s = rand(120, 620); spawnP({ type: 'glow', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 200, g: 1100, drag: 0.6, life: rand(0.6, 1.3), size: rand(4, 11), col, splash: true }); }
  },
  splash(x, n = 20, pow = 1, y = WATER) {
    for (let i = 0; i < n; i++) spawnP({ type: 'drop', x: x + rand(-40, 40) * pow, y: y + rand(-6, 4), vx: rand(-260, 260) * pow, vy: -rand(200, 720) * pow, g: 1500, life: rand(0.5, 1.1), size: rand(2, 6) * Math.min(pow, 1.6) });
    FX.ring(x, y + 3, 30 + 60 * pow, 'rgba(220,240,255,0.5)');
  },
  smoke(x, y, n = 6, col = 'rgba(40,44,52,0.6)', big = 1) {
    for (let i = 0; i < n; i++) spawnP({ type: 'smoke', x: x + rand(-14, 14), y: y + rand(-10, 10), vx: rand(-40, 40), vy: -rand(30, 110), life: rand(0.8, 1.8), size: rand(14, 32) * big, grow: 40 * big, col });
  },
  ring(x, y, r, col) { spawnP({ type: 'ring', x, y, life: 0.7, size: r, col }); },
  shock(x, y, r, col = '#9ef') { spawnP({ type: 'shock', x, y, life: 0.45, size: r, col }); },
  flash(x, y, r, col = '#fff', life = 0.18) { spawnP({ type: 'flash', x, y, life, size: r, col }); },
  embers(x, y, n, col = '#ff9a3a') { for (let i = 0; i < n; i++) spawnP({ type: 'ember', x: x + rand(-20, 20), y: y + rand(-20, 20), vx: rand(-80, 80), vy: -rand(40, 200), g: -40, drag: 0.5, life: rand(0.6, 1.6), size: rand(1.5, 3.5), col }); },
  debris(x, y, n, col = '#3a3f48') { for (let i = 0; i < n; i++) spawnP({ type: 'debris', x, y, vx: rand(-420, 420), vy: -rand(200, 700), g: 1400, life: rand(0.7, 1.4), size: rand(4, 12), col, rot: rand(TAU), vr: rand(-12, 12) }); },
};
function updateParts(dt) {
  for (let i = Parts.length - 1; i >= 0; i--) {
    const p = Parts[i]; p.life -= dt;
    if (p.life <= 0) { Parts.splice(i, 1); continue; }
    p.vy += p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt * 0.5; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += p.vr * dt;
    if (p.grow) p.size += p.grow * dt;
    if ((p.type === 'glow' || p.type === 'drop' || p.type === 'debris') && p.vy > 0 && p.y > waveY(p.x, World.t) + 4) {
      if (p.splash && chance(0.5)) { FX.ring(p.x, waveY(p.x, World.t) + 2, 14, hexA(p.col, 0.5)); spawnP({ type: 'glow', x: p.x, y: WATER + 6, life: 1.6, size: p.size * 2.2, col: p.col, slick: true }); }
      if (p.type === 'debris') FX.ring(p.x, WATER + 2, 16, 'rgba(220,240,255,0.4)');
      Parts.splice(i, 1);
    }
  }
}
function drawParts(additive) {
  ctx.save();
  if (additive) ctx.globalCompositeOperation = 'lighter';
  for (const p of Parts) {
    const isAdd = !!ADD_TYPES[p.type]; if (isAdd !== additive) continue;
    const k = p.life / p.max;
    switch (p.type) {
      case 'spark': ctx.strokeStyle = p.col; ctx.globalAlpha = k; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); break;
      case 'glow': {
        ctx.globalAlpha = p.slick ? k * 0.35 : Math.min(1, k * 1.4); ctx.fillStyle = p.col;
        if (p.slick) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 2, p.size * 0.35, 0, 0, TAU); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + 0.4 * k), 0, TAU); ctx.fill(); ctx.globalAlpha *= 0.3; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2.2, 0, TAU); ctx.fill(); }
        break;
      }
      case 'ember': ctx.globalAlpha = k; ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
      case 'flash': { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * (1.3 - k * 0.3)); g.addColorStop(0, p.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 1.3, 0, TAU); ctx.fill(); break; }
      case 'shock': ctx.globalAlpha = k; ctx.strokeStyle = p.col; ctx.lineWidth = 8 * k + 1; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (1.2 - k), p.size * (1.2 - k) * 0.35, 0, 0, TAU); ctx.stroke(); break;
      case 'drop': ctx.globalAlpha = Math.min(1, k * 1.5) * 0.85; ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
      case 'smoke': ctx.globalAlpha = k * 0.8; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); break;
      case 'ring': ctx.globalAlpha = k; ctx.strokeStyle = p.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (1.15 - k), p.size * (1.15 - k) * 0.22, 0, 0, TAU); ctx.stroke(); break;
      case 'debris': ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); ctx.restore(); break;
    }
  }
  ctx.restore();
}

// ---------- world / environment ----------
const World = {
  env: ENVS.harbor, envName: 'harbor', t: 0, flash: 0, bolt: null, nextBolt: 3, wind: -0.28, rain: [], helis: [], layers: [], vignette: null, focus: { x: 1500, y: 300 }, riftPulse: 0,
  init(name) {
    this.envName = name; this.env = ENVS[name]; this.flash = 0; this.bolt = null; this.nextBolt = rand(2, 5);
    Parts.length = 0;
    this.rain = []; for (let i = 0; i < 320; i++) this.rain.push({ x: rand(-100, W + 100), y: rand(-50, H), l: rand(14, 34), s: rand(900, 1500), a: rand(0.15, 0.45) });
    this.helis = []; for (let i = 0; i < (name === 'dawn' ? 0 : 3); i++) this.helis.push({ ph: rand(TAU), sp: rand(0.15, 0.3), bx: rand(200, 1100), by: rand(110, 230), r: rand(80, 200) });
    this.buildSkyline(name);
    if (!this.vignette) {
      const c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2; const g = c.getContext('2d');
      const gr = g.createRadialGradient(W / 4, H / 4, H * 0.18, W / 4, H / 4, W * 0.36); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)');
      g.fillStyle = gr; g.fillRect(0, 0, W / 2, H / 2); this.vignette = c;
    }
    if (typeof Sound !== 'undefined') Sound.setRain(0.07 * this.env.rain);
    if (typeof R3C !== 'undefined' && R3C) R3C.lights = 1; // a story scene may have blacked the city out
    if (R3 && R3.on) R3.setEnv(name);
  },
  buildSkyline(name) {
    const rnd = mulberry32(name.length * 977 + 31), env = this.env;
    this.layers = [];
    for (let L = 0; L < 2; L++) {
      const c = document.createElement('canvas'); c.width = 2800; c.height = 300; const g = c.getContext('2d');
      const near = L === 1, base = 300, col = near ? mixHex(env.skyTop, '#000000', 0.25) : mixHex(env.skyBot, env.skyTop, 0.55);
      let x = 0;
      while (x < 2800) {
        const bw = 30 + rnd() * (near ? 110 : 70), bh = (near ? 50 : 30) + Math.pow(rnd(), 1.6) * (near ? 230 : 170) * (env.city > 0.5 ? 1 : 0.7);
        g.fillStyle = col; g.fillRect(x, base - bh, bw, bh);
        if (rnd() < 0.3) { g.fillRect(x + bw * 0.4, base - bh - 18 - rnd() * 30, 3, 40); }
        if (rnd() < 0.25) { g.fillRect(x + bw * 0.15, base - bh - 10, bw * 0.7, 10); }
        const lit = env.city * (near ? 0.45 : 0.3);
        for (let wy = base - bh + 8; wy < base - 6; wy += near ? 9 : 7) for (let wx = x + 4; wx < x + bw - 5; wx += near ? 8 : 6) {
          if (rnd() < lit) { g.fillStyle = rnd() < 0.7 ? `rgba(255,${200 + rnd() * 50 | 0},${120 + rnd() * 60 | 0},${0.35 + rnd() * 0.5})` : `rgba(140,220,255,${0.3 + rnd() * 0.5})`; g.fillRect(wx, wy, near ? 3 : 2, near ? 4 : 3); }
        }
        if (near && rnd() < 0.18 && env.city > 0.5) { const nc = pick(['#ff2d6f', '#2df3ff', '#ffb02d', '#9b5cff']); g.save(); g.shadowColor = nc; g.shadowBlur = 14; g.fillStyle = nc; g.fillRect(x + 6, base - bh * (0.4 + rnd() * 0.4), Math.max(6, bw * 0.15), 26 + rnd() * 40); g.restore(); }
        x += bw + (near ? 2 : 1) + rnd() * 8;
      }
      this.layers.push(c);
    }
  },
  lightning(force) {
    const x0 = rand(80, W - 80); let x = x0, y = -10; const pts = [[x, y]];
    const yEnd = rand(HORIZON - 160, HORIZON - 10);
    while (y < yEnd) { y += rand(18, 42); x += rand(-34, 34); pts.push([x, y]); }
    const branch = []; let bx = pts[3 % pts.length][0], by = pts[3 % pts.length][1];
    for (let i = 0; i < 5; i++) { bx += rand(-10, 40); by += rand(15, 35); branch.push([bx, by]); }
    this.bolt = { pts, branch, t: 0.35 }; this.flash = 1;
    const close = rand(0.4, 1); setTimeout(() => Sound.play('thunder', close), (1.2 - close) * 1500);
  },
  update(dt) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this.bolt) { this.bolt.t -= dt; if (this.bolt.t <= 0) this.bolt = null; }
    if (this.env.bolts > 0 && !this.noAuto) { this.nextBolt -= dt * this.env.bolts; if (this.nextBolt <= 0) { this.lightning(); this.nextBolt = rand(4, 11); } } // online friends get the host's lightning instead
    const r = this.env.rain;
    if (r > 0) for (const d of this.rain) { d.y += d.s * dt; d.x += d.s * this.wind * dt; if (d.y > H + 20) { d.y = rand(-60, -10); d.x = rand(-100, W + 200); } }
    for (const h of this.helis) h.ph += h.sp * dt;
    this.riftPulse += dt;
    updateParts(dt);
  },
  drawSky() {
    const e = this.env;
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON); g.addColorStop(0, e.skyTop); g.addColorStop(1, e.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
    if (e.sun) { const sg = ctx.createRadialGradient(W * 0.62, HORIZON - 10, 10, W * 0.62, HORIZON - 10, 420); sg.addColorStop(0, 'rgba(255,240,200,1)'); sg.addColorStop(0.12, 'rgba(255,210,140,0.8)'); sg.addColorStop(1, 'rgba(255,160,90,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, HORIZON); }
    // drifting cloud bands
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const y = 40 + i * 52, off = (this.t * (6 + i * 3) + i * 300) % (W + 600) - 300;
      ctx.globalAlpha = 0.14 + (this.flash * 0.25);
      ctx.fillStyle = e.sun ? '#ffe2c0' : mixHex(e.skyBot, '#000000', 0.4);
      for (let k = -1; k < 3; k++) { const cx = off + k * 620; ctx.beginPath(); ctx.ellipse(cx, y, 260 + i * 20, 26 + i * 3, 0, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
    if (e.rift) this.drawRift();
    if (this.bolt) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#dfe8ff'; ctx.shadowColor = '#9cf'; ctx.shadowBlur = 24; ctx.globalAlpha = Math.min(1, this.bolt.t * 4);
      ctx.lineWidth = 3; ctx.beginPath(); this.bolt.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(this.bolt.pts[3 % this.bolt.pts.length][0], this.bolt.pts[3 % this.bolt.pts.length][1]); this.bolt.branch.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.restore();
    }
  },
  drawRift() {
    const cx = W * 0.72 - (Cam.x - 1200) * 0.08, cy = HORIZON + 4, p = this.riftPulse;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 380); g.addColorStop(0, 'rgba(255,90,140,0.75)'); g.addColorStop(0.3, 'rgba(200,20,90,0.35)'); g.addColorStop(1, 'rgba(80,0,40,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 400, cy - 400, 800, 420);
    ctx.strokeStyle = 'rgba(255,120,170,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, 60 + i * 50 + Math.sin(p * 2 + i) * 10, 10 + i * 8, 0, Math.PI, TAU); ctx.stroke(); }
    ctx.restore();
  },
  drawCity() {
    const e = this.env, par = [0.1, 0.22];
    for (let L = 0; L < 2; L++) {
      const c = this.layers[L]; if (!c) continue;
      const ox = -((Cam.x - 600) * par[L]) - 400 - L * 200, h = L ? 250 : 190, y = HORIZON - h + 6;
      ctx.drawImage(c, ox, y, c.width * (h / 300), h);
    }
    // searchlights
    if (e.city > 0.4) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const bx = 160 + i * 330 - (Cam.x - 600) * 0.22, ang = -Math.PI / 2 + Math.sin(this.t * 0.35 + i * 2.1) * 0.55;
        const len = 700, w = 0.06;
        const g = ctx.createLinearGradient(bx, HORIZON, bx + Math.cos(ang) * len, HORIZON + Math.sin(ang) * len);
        g.addColorStop(0, 'rgba(200,230,255,0.16)'); g.addColorStop(1, 'rgba(200,230,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx, HORIZON - 30);
        ctx.lineTo(bx + Math.cos(ang - w) * len, HORIZON - 30 + Math.sin(ang - w) * len); ctx.lineTo(bx + Math.cos(ang + w) * len, HORIZON - 30 + Math.sin(ang + w) * len); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // blinking aircraft lights
    if (Math.sin(this.t * 4) > 0.6) { ctx.fillStyle = '#ff3030'; for (let i = 0; i < 6; i++) ctx.fillRect((i * 233 - (Cam.x - 600) * 0.22) % 1400, HORIZON - 120 - (i * 37) % 90, 3, 3); }
  },
  drawSea() {
    const e = this.env;
    const g = ctx.createLinearGradient(0, HORIZON, 0, H); g.addColorStop(0, e.seaFar); g.addColorStop(0.25, e.sea); g.addColorStop(1, mixHex(e.sea, '#000000', 0.5));
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
    // horizon fog
    const fg = ctx.createLinearGradient(0, HORIZON - 70, 0, HORIZON + 40); fg.addColorStop(0, hexA(e.fog, 0)); fg.addColorStop(0.6, hexA(e.fog, 0.45)); fg.addColorStop(1, hexA(e.fog, 0));
    ctx.fillStyle = fg; ctx.fillRect(0, HORIZON - 70, W, 110);
    // wave streaks with parallax
    ctx.save(); ctx.strokeStyle = e.sun ? 'rgba(255,220,170,0.35)' : 'rgba(160,200,230,0.12)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const depth = i / 26, y = HORIZON + 6 + Math.pow(depth, 1.7) * (WATER - HORIZON + 30);
      const par = 0.1 + depth * 0.8, len = 30 + depth * 140, off = ((-(Cam.x * par) + this.t * (8 + depth * 20) + i * 137) % 300 + 300) % 300;
      ctx.beginPath();
      for (let x = -300 + off; x < W + 300; x += 300) { ctx.moveTo(x, y); ctx.lineTo(x + len, y + Math.sin(this.t + i) * 1.5); }
      ctx.stroke();
    }
    ctx.restore();
    // city light reflections
    if (e.city > 0.3 && !e.sun) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const x = ((i * 97 - (Cam.x - 600) * 0.2) % 1300 + 1300) % 1300, a = 0.05 + 0.04 * Math.sin(this.t * 3 + i);
        ctx.fillStyle = i % 3 ? `rgba(255,200,120,${a})` : `rgba(120,220,255,${a})`;
        for (let k = 0; k < 6; k++) ctx.fillRect(x + Math.sin(this.t * 2 + k + i) * 4, HORIZON + 4 + k * 9, 12 - k, 3);
      }
      ctx.restore();
    }
    if (e.sun) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 18; k++) { ctx.fillStyle = `rgba(255,220,150,${0.25 - k * 0.012})`; ctx.fillRect(W * 0.62 - 60 + Math.sin(this.t * 2 + k) * 20 - k * 3, HORIZON + 4 + k * 10, 120 + k * 6, 3); } ctx.restore(); }
  },
  drawHelis() {
    const f = Cam.toScreen(this.focus.x, this.focus.y);
    for (const h of this.helis) {
      const x = h.bx + Math.cos(h.ph) * h.r - (Cam.x - 1200) * 0.4, y = h.by + Math.sin(h.ph * 2) * 26;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ang = Math.atan2(f.y - y, f.x - x), len = Math.hypot(f.x - x, f.y - y) + 80;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.addColorStop(0, 'rgba(255,250,220,0.22)'); g.addColorStop(1, 'rgba(255,250,220,0.02)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang - 0.09) * len, y + Math.sin(ang - 0.09) * len); ctx.lineTo(x + Math.cos(ang + 0.09) * len, y + Math.sin(ang + 0.09) * len); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0a0d12'; ctx.beginPath(); ctx.ellipse(x, y, 13, 6, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - 28, y - 2, 18, 3);
      ctx.fillStyle = 'rgba(30,35,45,0.6)'; ctx.fillRect(x - 22 + Math.sin(this.t * 40) * 2, y - 9, 44, 2);
      if (Math.sin(this.t * 6 + h.ph) > 0.3) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(x - 29, y - 3, 3, 3); }
    }
  },
  drawBack() {
    Cam.screen(); this.drawSky(); this.drawCity(); this.drawSea(); this.drawHelis();
    if (this.flash > 0) { ctx.fillStyle = `rgba(200,220,255,${this.flash * 0.22})`; ctx.fillRect(0, 0, W, WATER); }
  },
  drawWaterFront() { // world space, after fighters
    const e = this.env, x0 = Cam.x - W / 2 / Cam.z - 40, x1 = Cam.x + W / 2 / Cam.z + 40, t = this.t;
    ctx.beginPath(); ctx.moveTo(x0, H / Cam.z + 400);
    for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, waveY(x, t));
    ctx.lineTo(x1, H / Cam.z + 400); ctx.closePath();
    const g = ctx.createLinearGradient(0, WATER - 8, 0, GROUND + 60); g.addColorStop(0, hexA(e.sea, 0.6)); g.addColorStop(0.5, hexA(mixHex(e.sea, '#000000', 0.3), 0.85)); g.addColorStop(1, hexA(mixHex(e.sea, '#000000', 0.6), 0.97));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.strokeStyle = e.sun ? 'rgba(255,230,190,0.6)' : 'rgba(200,230,255,0.38)'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let x = x0; x <= x1; x += 16) { const y = waveY(x, t); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
  },
  foam(x, w, k = 1) { // ring of foam around legs in water
    ctx.save(); ctx.globalAlpha = 0.55 * k; ctx.strokeStyle = '#e6f4ff'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, waveY(x, this.t) + 2, w * (0.6 + i * 0.25 + Math.sin(this.t * 3 + i) * 0.05), 5 + i * 2, 0, 0, TAU); ctx.globalAlpha = 0.45 * k / (i + 1); ctx.stroke(); }
    ctx.restore();
  },
  drawFront() { // screen space: rain, flash, tint, vignette
    Cam.screen();
    const e = this.env;
    if (e.rain > 0) {
      ctx.save(); ctx.strokeStyle = e.sun ? 'rgba(255,255,255,0.3)' : 'rgba(180,210,240,0.32)'; ctx.lineWidth = 1.2; ctx.beginPath();
      const n = Math.floor(this.rain.length * Math.min(1, e.rain / 1.6));
      for (let i = 0; i < n; i++) { const d = this.rain[i]; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - this.wind * d.l, d.y - d.l); }
      ctx.stroke(); ctx.restore();
    }
    if (e.tint) { ctx.fillStyle = e.tint; ctx.fillRect(0, 0, W, H); }
    if (this.flash > 0) { ctx.fillStyle = `rgba(220,235,255,${this.flash * 0.18})`; ctx.fillRect(0, 0, W, H); }
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, W, H);
  },
};
