// ===================== 21c A3 COCKPIT: pilot the robot from inside its head =====================
// V switches between the chase camera and the COCKPIT: the camera rides inside the robot's head, your own giant fists
// swing into view, a holographic HUD floats on the glass, and two pilot gauntlets mirror every punch. The glass cracks
// when you take hits, rain streams down it, alarms flash when the hull fails — and when a monster grabs you, the view
// cuts inside so its jaws fill the windscreen. The drop at the start of every fight is seen from the cockpit too.
const COCKPIT = {
  cracks: [], drops: [], lastHp: null, lastSeat: null, staticT: 0, shatterT: 0, holdT: 0, shake: 0, frame: null,
  get on() { return !!Save.data.cockpit; },
  toggle() { Save.data.cockpit = !Save.data.cockpit; Save.save(); Sound.play('ui', 2); if (F && F.banner) F.banner(Save.data.cockpit ? 'COCKPIT VIEW' : 'CHASE VIEW', '#7ff', 0.9); if (F) F.view = null; },
  reset() { this.cracks = []; this.drops = []; this.lastHp = null; this.staticT = 0; this.shatterT = 0; this.holdT = 0; },
  // ---------- glass cracks ----------
  crack(power, sx, sy) { // a branching crack from (sx, sy) on the glass
    const n = Math.round(2 + power * 3);
    for (let b = 0; b < n; b++) {
      let x = sx + rand(-20, 20), y = sy + rand(-20, 20), a = rand(TAU); const pts = [[x, y]], L = rand(60, 140) * (0.6 + power);
      for (let d = 0; d < L; d += 14) { a += rand(-0.7, 0.7); x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts.push([x, y]); }
      this.cracks.push({ pts, w: rand(0.8, 1.8), a: 1 });
    }
    this.cracks.push({ star: [sx, sy], r: 8 + power * 10, a: 1 });
    if (this.cracks.length > 70) this.cracks.splice(0, this.cracks.length - 70);
  },
  hitGlass(dmg) { const side = chance(0.5) ? rand(160, 430) : rand(W - 430, W - 160); this.crack(clamp(dmg / 18, 0.3, 1.6), side, rand(150, H - 260)); this.shake = Math.min(1, this.shake + dmg / 25); },
  breach() { for (let i = 0; i < 5; i++) this.crack(1.4, rand(260, W - 260), rand(140, H - 280)); this.shatterT = 0.5; this.staticT = 1.6; this.shake = 1; Sound.play('glass'); },
  // ---------- is the cockpit on screen right now? ----------
  active(f) {
    const M = f.mech; if (!M || f.me !== M || f.photo || !R3 || !R3.on) return false;
    if (f.cineCockpit) return true;                                                      // a story scene wants the inside view
    if (M.state === 'grabbed') { this.holdT = 0.45; return true; }                     // a monster has you: look it in the eye
    if (this.holdT > 0) return true;
    if (f.phase === 'intro' && M.state === 'drop') return true;                           // the drop is seen from inside
    if (M.state === 'ko' || f.phase === 'won' || f.phase === 'lost' || f.ult || f.finisher) return false; // cinematics stay outside
    return this.on;
  },
  cam(f) { // camera inside the head, looking where the robot looks (or at the monster gripping it)
    const M = f.mech, R = M._r3; if (!R || !R.head) return null;
    R.root.updateMatrixWorld(true);
    const hp = this._hp || (this._hp = new THREE.Vector3()), fw = this._fw || (this._fw = new THREE.Vector3()), up = this._up || (this._up = new THREE.Vector3()), q = this._q || (this._q = new THREE.Quaternion());
    R.head.getWorldPosition(hp); R.head.getWorldQuaternion(q);
    fw.set(1, 0, 0).applyQuaternion(q); up.set(0, 1, 0).applyQuaternion(q);
    const G = M.state === 'grabbed' && M.grabber, s = MECHS[M.id].scale;
    let px = hp.x + fw.x * 26 * s + up.x * 30 * s, py = hp.y + fw.y * 26 * s + up.y * 30 * s, pz = hp.z + fw.z * 26 * s + up.z * 30 * s, lx, ly, lz;
    if (G) { // in a monster's grip: its face fills the glass, jaws snapping right in front (never inside its head)
      const RK = G._r3, hb = this._hb || (this._hb = new THREE.Box3()), c = this._hc || (this._hc = new THREE.Vector3());
      let dx = M.x - G.x, dz = M.z - G.z; const dl = Math.hypot(dx, dz);
      if (dl < 1) { const g = a3f(G.yaw); dx = g[0]; dz = g[1]; } else { dx /= dl; dz /= dl; }
      let front = -1e9, fs = 0, ys = 0, n = 0, ylo = 1e9, yhi = -1e9; const v = this._v || (this._v = new THREE.Vector3());
      const add = (x, y, z) => { const fd = (x - G.x) * dx + (z - G.z) * dz; front = Math.max(front, fd); fs += fd; ys += y; n++; ylo = Math.min(ylo, y); yhi = Math.max(yhi, y); };
      if (RK && RK.head) { hb.setFromObject(RK.head); hb.getCenter(c); add(c.x, c.y, c.z); ylo = Math.min(ylo, hb.min.y); yhi = Math.max(yhi, hb.max.y); for (const X of [hb.min.x, hb.max.x]) for (const Z of [hb.min.z, hb.max.z]) front = Math.max(front, (X - G.x) * dx + (Z - G.z) * dz); } // the tip of the snout
      if (RK && RK.eyes) for (const e of RK.eyes) if (e && e.isObject3D) { e.getWorldPosition(v); add(v.x, v.y, v.z); } // a crab's eye stalks
      if (RK && RK.mouth) { RK.mouth.getWorldPosition(v); add(v.x, v.y, v.z); }
      if (!n) { const a = G.aimPoint(); add(a.x, a.y, a.z); ylo = a.y - 80; yhi = a.y + 80; }
      const fwd = fs / n, fy = ys / n, span = clamp(yhi - ylo, 80, 260), far = Math.max(front + 40, RK && RK.head ? fwd + span * 0.8 + 30 : fwd + span * 1.1 + 40); // the face fills the glass, the teeth just clear of it
      const hd = !!(RK && RK.head); px = G.x + dx * far; pz = G.z + dz * far; py = fy + clamp(hp.y - fy, 0, 200) * (hd ? 0.2 : 0.35) + (hd ? 0 : span * 0.1);
      lx = G.x + dx * fwd; ly = fy - span * (hd ? 0.18 : 0.1); lz = G.z + dz * fwd; // look it in the face, a little down toward the jaws
    } else {
      const T = M.tgt(); let pitch = Math.atan2(fw.y, Math.hypot(fw.x, fw.z)) * 0.55;
      if (T && M.state !== 'dash') { const c = T.aimPoint(), d = Math.hypot(c.x - px, c.z - pz) || 1; pitch = lerp(pitch, Math.atan2(c.y - py, d), 0.55); }
      const yaw = Math.atan2(-fw.z, fw.x), cp = Math.cos(pitch); lx = px + Math.cos(yaw) * cp * 900; ly = py + Math.sin(pitch) * 900; lz = pz - Math.sin(yaw) * cp * 900;
    }
    const roll = clamp(-(M.pose.tilt || 0) * 0.6 + Math.sin(Game.t * 1.3) * 0.004, -0.4, 0.4);
    return { px, py, pz, lx, ly, lz, k: 60, snap: true, fov: 66, roll, cockpit: true };
  },
  // ---------- the frame of the cockpit (drawn once, reused every frame) ----------
  buildFrame() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const metal = (y0, y1, a, b) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
    const poly = (pts, fill, edge) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 2; g.stroke(); } };
    const vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.32, W / 2, H * 0.45, W * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,8,14,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    poly([[0, 0], [W, 0], [W, 40], [W * 0.66, 56], [W * 0.34, 56], [0, 40]], metal(0, 60, '#1c232c', '#0b0f14'), 'rgba(120,200,255,0.18)');
    poly([[W / 2 - 170, 0], [W / 2 + 170, 0], [W / 2 + 140, 74], [W / 2 - 140, 74]], metal(0, 74, '#232b35', '#0d1218'), 'rgba(120,200,255,0.25)');
    for (const s of [1, -1]) { const X = x => s > 0 ? x : W - x; poly([[X(0), 36], [X(126), 44], [X(64), H * 0.63], [X(0), H * 0.72]], metal(40, H * 0.7, '#161c24', '#07090d'), 'rgba(120,200,255,0.16)');
      for (let i = 0; i < 6; i++) { const t = i / 5, x = lerp(110, 62, t), y = lerp(70, H * 0.6, t); g.fillStyle = '#3a4552'; g.beginPath(); g.arc(X(x - 14), y, 3, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(122), 48); g.lineTo(X(62), H * 0.62); g.stroke(); }
    poly([[0, H - 152], [W * 0.2, H - 124], [W * 0.38, H - 104], [W * 0.62, H - 104], [W * 0.8, H - 124], [W, H - 152], [W, H], [0, H]], metal(H - 152, H, '#1a212a', '#06080b'), 'rgba(120,200,255,0.22)');
    for (const [x, w] of [[86, 260], [W - 346, 260]]) { g.fillStyle = 'rgba(4,16,24,0.92)'; g.fillRect(x, H - 118, w, 84); g.strokeStyle = 'rgba(95,243,255,0.35)'; g.lineWidth = 1.5; g.strokeRect(x, H - 118, w, 84); }
    g.fillStyle = 'rgba(4,16,24,0.95)'; g.beginPath(); g.arc(W / 2, H - 52, 54, 0, TAU); g.fill(); g.strokeStyle = 'rgba(95,243,255,0.4)'; g.stroke();
    for (let i = 0; i < 18; i++) { g.fillStyle = i % 5 === 0 ? 'rgba(255,90,90,0.8)' : 'rgba(95,243,255,0.35)'; g.fillRect(W * 0.38 + 8 + i * 15, H - 96, 8, 3); }
    const rf = g.createLinearGradient(W * 0.15, 60, W * 0.45, H * 0.6); rf.addColorStop(0, 'rgba(255,255,255,0.035)'); rf.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = rf; g.beginPath(); g.moveTo(W * 0.18, 56); g.lineTo(W * 0.34, 56); g.lineTo(W * 0.12, H * 0.62); g.lineTo(W * 0.04, H * 0.62); g.closePath(); g.fill();
    return (this.frame = c);
  },
  // ---------- the pilots' gauntlets (they move with the robot's arms) ----------
  gauntlet(side, ext, up, glow, hitJolt) {
    const bx = side > 0 ? W * 0.7 : W * 0.3, by = H + 60, tx = lerp(bx, W / 2 + side * 70, ext * 0.75), ty = lerp(H - 150 - up * 60, H * 0.48, ext * 0.8) + hitJolt, s = lerp(1, 0.62, ext);
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(-side * lerp(0.35, 0.08, ext)); ctx.scale(s * side, s);
    ctx.fillStyle = '#1b222b'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-34, 30); ctx.lineTo(34, 30); ctx.lineTo(50, (by - ty) / s + 40); ctx.lineTo(-50, (by - ty) / s + 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a333e'; rrect(-46, -40, 92, 74, 16); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#323d4a'; rrect(-42 + i * 21, -62, 18, 30, 6); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = glow; ctx.lineWidth = 3; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(-30, -10); ctx.lineTo(30, -10); ctx.moveTo(0, 30); ctx.lineTo(0, 160); ctx.stroke();
    ctx.fillStyle = glow; for (const [x, y] of [[-30, -10], [30, -10], [0, 60]]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
    ctx.restore();
  },
  // ---------- the whole cockpit overlay ----------
  draw(f, M) {
    const t = Game.t, glow = M.cols.glow, fr = clamp(M.hp / M.maxHp, 0, 1);
    // cracks come from real damage (this works for online friends too: we only watch the hull number)
    if (this.lastSeat !== M.seat || this.lastHp === null || M.hp > this.lastHp + 25) { this.lastHp = M.hp; this.lastSeat = M.seat; }
    if (M.hp < this.lastHp - 0.5) { const d = this.lastHp - M.hp; if (this.wasGrabbed && d > 12) this.breach(); else this.hitGlass(d); }
    this.lastHp = M.hp; this.wasGrabbed = M.state === 'grabbed';
    if (fr > 0.85) for (const c of this.cracks) c.a = Math.max(0, c.a - 0.004); this.cracks = this.cracks.filter(c => c.a > 0.02);
    this.shake = Math.max(0, this.shake - 1 / 60 * 2.5);
    const RG = typeof CAMRIG !== 'undefined' ? CAMRIG : null, cm = RG ? RG.mul() : 1, fy = RG ? RG.off.fy || 0 : 0, hy = RG ? RG.off.hy || 0 : 0; // each footfall jolts the cabin round the pilots' eyes and their arms swing a beat behind (CAMRIG springs; SCREEN SHAKE scales all of it)
    const jx = ((Math.random() - 0.5) * this.shake * 14 + (M.state === 'grabbed' ? (Math.random() - 0.5) * 10 : 0)) * cm, jy = (Math.random() - 0.5) * this.shake * 10 * cm;
    ctx.save(); ctx.translate(jx, jy);
    ctx.save(); ctx.translate(0, -fy); // the glass moves with the cabin
    drawLensRain(f, true);
    ctx.save(); ctx.lineCap = 'round';
    for (const c of this.cracks) {
      if (c.star) { ctx.globalAlpha = c.a * 0.8; ctx.strokeStyle = 'rgba(230,245,255,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr = c.r * (0.75 + 0.5 * ((i * 7) % 5) / 5); ctx.moveTo(c.star[0], c.star[1]); ctx.lineTo(c.star[0] + Math.cos(a) * rr, c.star[1] + Math.sin(a) * rr); } ctx.stroke(); continue; }
      ctx.globalAlpha = c.a * 0.5; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = c.w + 1.5; ctx.beginPath(); c.pts.forEach(([x, y], i) => i ? ctx.lineTo(x + 1, y + 1) : ctx.moveTo(x + 1, y + 1)); ctx.stroke();
      ctx.globalAlpha = c.a * 0.75; ctx.strokeStyle = 'rgba(225,240,255,0.95)'; ctx.lineWidth = c.w; ctx.beginPath(); c.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    // holographic target reticle
    const T = M.state === 'grabbed' ? null : M.tgt(); // no aiming while it has you: nothing between you and the teeth
    if (T && f.phase !== 'intro') {
      const c = T.aimPoint(), q = R3.project3(c.x, c.y, c.z);
      if (!q.behind) { const x = clamp(q.x, 140, W - 140), y = clamp(q.y, 110, H - 200), a = t * 1.5, col = T.warn && T.tele > 0.2 ? T.teleCol : '#7ff';
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.globalAlpha = 0.75; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 46, a, a + 1.2); ctx.moveTo(x + Math.cos(a + Math.PI) * 46, y + Math.sin(a + Math.PI) * 46); ctx.arc(x, y, 46, a + Math.PI, a + Math.PI + 1.2); ctx.stroke();
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(x + dx * 64, y + dy * 40); ctx.lineTo(x + dx * 64, y + dy * 58); ctx.lineTo(x + dx * 46, y + dy * 58); ctx.stroke(); }
        ctx.globalAlpha = 0.9; ctx.lineWidth = 4; ctx.strokeStyle = '#ff5a6a'; ctx.beginPath(); ctx.arc(x, y, 58, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(T.hp / T.maxHp, 0, 1)); ctx.stroke(); ctx.restore();
        txt(T.name + '  ' + Math.round(Math.hypot(T.x - M.x, T.z - M.z) / 10) + 'M', x, y + 80, 13, col, 'center', FONT_M, 0.85, 2); }
    } else if (f.phase !== 'intro') { ctx.strokeStyle = 'rgba(120,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2 - 14, H * 0.45); ctx.lineTo(W / 2 + 14, H * 0.45); ctx.moveTo(W / 2, H * 0.45 - 14); ctx.lineTo(W / 2, H * 0.45 + 14); ctx.stroke(); }
    // the pilots' arms, mirroring the robot
    const reachOf = (a, e) => clamp(((Math.sin(a) * 64 + Math.sin(a + e) * 88) / 152 - 0.66) / 0.34, 0, 1), p = M.pose, jolt = M.flashT > 0 ? 18 : 0;
    ctx.save(); ctx.translate(0, hy);
    this.gauntlet(1, reachOf(p.aN, p.eN), clamp((p.aN - 0.4) / 2.5, 0, 1), glow, jolt); this.gauntlet(-1, reachOf(p.aF, p.eF), clamp((p.aF - 0.4) / 2.5, 0, 1), glow, jolt);
    ctx.restore();
    // frame + instruments (they rattle with the cabin; the strip they uncover is filled with the frame's own edge colour)
    ctx.save(); ctx.translate(0, -fy);
    if (fy > 0.3) { ctx.fillStyle = '#06080b'; ctx.fillRect(-20, H - 1, W + 40, fy + 14); } else if (fy < -0.3) { ctx.fillStyle = '#1c232c'; ctx.fillRect(-20, fy - 14, W + 40, 15 - fy); }
    ctx.drawImage(this.frame || this.buildFrame(), 0, 0, W, H);
    const hdg = ((-M.yaw * 180 / Math.PI) % 360 + 450) % 360;
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 130, 8, 260, 30); ctx.clip();
    for (let d = -60; d <= 60; d += 10) { const v = Math.round(hdg / 10) * 10 + d, x = W / 2 + (v - hdg) * 2.2; ctx.fillStyle = 'rgba(120,255,255,0.7)'; ctx.fillRect(x, 30, 1.5, v % 30 === 0 ? 8 : 4); if (v % 30 === 0) txt(String(((v % 360) + 360) % 360).padStart(3, '0'), x, 20, 11, '#9ff', 'center', FONT_M, 0.85); }
    ctx.restore();
    txt(M.d.name + '  ·  ' + (f.net ? 'ONLINE' : f.roam ? 'PORT HARLAN  ·  ' + roamTimeName(f.env) : (World.env && World.env.label) || ''), W / 2, 52, 11, '#9cf', 'center', FONT_M, 0.85, 2);
    const lx = 98, ly = H - 106; txt('HULL', lx, ly + 4, 11, '#9cf', 'left', FONT_M, 1, 2); bar(lx, ly + 14, 236, 12, fr, null, fr > 0.5 ? '#3fe08a' : fr > 0.25 ? '#ffc43a' : (Math.sin(t * 12) > 0 ? '#ff3b3b' : '#a01818'));
    const cost = WCOST[M.wk || M.id] * M.mods.cost; txt('POWER  ' + M.d.weapon, lx, ly + 42, 11, '#9cf', 'left', FONT_M, 1, 1); bar(lx, ly + 52, 236, 8, M.energy / 100, null, M.energy >= cost ? '#40d8ff' : '#2a6e88');
    const rx = W - 334; txt('NEURAL SYNC', rx, ly + 4, 11, '#9cf', 'left', FONT_M, 1, 2); bar(rx, ly + 14, 236, 12, M.sync / 100, null, M.sync >= 100 ? (Math.sin(t * 10) > 0 ? '#fff' : glow) : glow);
    txt(M.sync >= 100 ? 'OVERDRIVE READY — Q' : M.flowT > 0 ? 'FLOW STATE' : M.chain >= 3 ? M.chain + ' HIT CHAIN' : 'PILOTS ' + (Run.pilot || 'PILOT') + ' + ' + M.d.copilot, rx, ly + 46, 12, M.sync >= 100 || M.flowT > 0 ? '#fff' : '#9cf', 'left', FONT_M, 1, 1);
    const R = 46, cx = W / 2, cy = H - 52; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); const fwv = a3f(M.yaw), rtv = [Math.sin(M.yaw), Math.cos(M.yaw)], sc = R / 2400;
    const P = (x, z) => { const dx = x - M.x, dz = z - M.z; return [cx + (dx * rtv[0] + dz * rtv[1]) * sc, cy - (dx * fwv[0] + dz * fwv[1]) * sc]; };
    ctx.strokeStyle = 'rgba(120,255,255,0.18)'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.stroke();
    for (const K of f.kaijus) if (kaijuLive(K)) { const [x, y] = P(K.x, K.z); ctx.fillStyle = '#ff3c50'; ctx.beginPath(); ctx.arc(x, y, Math.max(3, K.rad * sc), 0, TAU); ctx.fill(); }
    for (const o of f.mechs) if (o !== M && mechLive(o)) { const [x, y] = P(o.x, o.z); ctx.fillStyle = o.cols.glow; ctx.fillRect(x - 2, y - 2, 4, 4); }
    ctx.fillStyle = glow; ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx + 4, cy + 4); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.restore();
    // warnings projected on the glass
    const W8 = f.kaijus.find(k => k.warn && k.tele > 0.2 && kaijuLive(k));
    if (W8) { const a = 0.55 + 0.45 * Math.sin(t * 24); txtGlow(W8.warn, W / 2, 118, 34, '#fff', W8.teleCol, 'center', FONT_D, a, 6); if (W8.teleCol === '#ff3344') R3.redAlarm = Math.max(R3.redAlarm, 0.25 * a); }
    if (M.state === 'grabbed') { const G = M.grabber; if (G && G.mem) { // compact alarm along the top of the glass (the monster's eyes stay visible)
      const y = 158, p = 0.55 + 0.45 * Math.abs(Math.sin(Game.t * 9)); ctx.save(); ctx.fillStyle = 'rgba(46,0,4,0.62)'; ctx.fillRect(W / 2 - 250, y, 500, 58); ctx.strokeStyle = 'rgba(255,70,70,' + p.toFixed(2) + ')'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 250, y, 500, 58); ctx.restore();
      txt('GRAPPLED  -  MASH TO BREAK FREE', W / 2, y + 20, 18, '#ff7070', 'center', FONT_D, 0.6 + 0.4 * p, 1); bar(W / 2 - 220, y + 36, 440, 10, clamp(1 - G.grabT / (G.mem.grabLen || 2), 0, 1), null, '#ffd23a'); } }
    if (fr < 0.3 && M.state !== 'ko' && Math.floor(t / 0.85) !== this.beat) { this.beat = Math.floor(t / 0.85); Sound.play('heartbeat'); }
    if (fr < 0.25 && M.state !== 'ko') { R3.redAlarm = Math.max(R3.redAlarm, 0.18 + 0.18 * Math.sin(t * 8)); if (Math.sin(t * 6) > 0) txtGlow('HULL CRITICAL', W / 2, H - 140, 20, '#fff', '#ff3b3b', 'center', FONT_D, 1, 4); }
    if ((f.phase === 'intro' || f.phase === 'cine') && M.state === 'drop') this.drawBoot(f, M);
    if (this.staticT > 0) { this.staticT -= 1 / 60; const a = Math.min(1, this.staticT) * 0.5; for (let i = 0; i < 70; i++) { const v = 200 + Math.floor(Math.random() * 55); ctx.fillStyle = `rgba(${v},${v},${v},${a * Math.random()})`; ctx.fillRect(Math.random() * W, Math.random() * H, 20 + Math.random() * 140, 1 + Math.random() * 2); } if (Math.sin(t * 20) > 0) txtGlow('COCKPIT BREACH — SYSTEMS REBOOTING', W / 2, H * 0.3, 24, '#fff', '#ff5a5a', 'center', FONT_D, 1, 3); }
    if (this.shatterT > 0) { this.shatterT -= 1 / 60; ctx.fillStyle = `rgba(255,255,255,${Math.max(0, this.shatterT)})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    txt('V  chase view', W - 18, H - 12, 10, '#6aa', 'right', FONT_M, 0.7);
  },
  drawBoot(f, M) {
    const T = M.dropT || 0, lines = [[0.05, 'DROP CARRIER RELEASE'], [0.3, 'REACTOR ............ ONLINE'], [0.55, 'MOTION BRIDGE ...... LINKED'], [0.8, 'PILOTS  ' + (Run.pilot || 'PILOT') + ' + ' + M.d.copilot + '  ·  IN SYNC'], [1.05, 'ALTITUDE ' + Math.max(0, Math.round(M.y)) + ' M'], [1.3, 'BRACE FOR SPLASHDOWN']];
    ctx.save(); ctx.fillStyle = 'rgba(2,10,16,0.35)'; ctx.fillRect(W / 2 - 250, H * 0.3 - 30, 500, lines.length * 30 + 40);
    lines.forEach(([at, s], i) => { if (T < at) return; const n = Math.min(s.length, Math.floor((T - at) * 70)); txt(s.slice(0, n) + (n < s.length ? '_' : ''), W / 2 - 230, H * 0.3 + i * 30, 17, i === lines.length - 1 ? '#ffd23a' : '#9ff', 'left', FONT_M, 1, 2); });
    ctx.restore();
  },
};
// ---------- rain on the lens (chase camera) or on the cockpit glass ----------
function drawLensRain(f, glass) {
  const e = World.env || {}, amt = (e.rain || 0) * (glass ? 1 : 0.35), D = COCKPIT.drops;
  if (amt > 0.05) { const n = amt * (glass ? 1.6 : 0.5); for (let i = 0; i < n; i++) if (chance(0.4)) D.push({ x: rand(W), y: rand(-20, H * 0.75), r: rand(2, glass ? 7 : 4.5), vy: 0, life: rand(1.5, 4) }); }
  for (const d of D) { d.life -= 1 / 60; if (d.r > 4.2) { d.vy = Math.min(d.vy + 3, 160 + d.r * 20); d.y += d.vy / 60; d.x += Math.sin(d.y * 0.05 + d.r) * 0.3; } }
  for (let i = D.length - 1; i >= 0; i--) if (D[i].life <= 0 || D[i].y > H + 20) D.splice(i, 1);
  const cap = glass ? 160 : 60; if (D.length > cap) D.splice(0, D.length - cap);
  ctx.save();
  for (const d of D) {
    const a = Math.min(1, d.life);
    if (d.vy > 30) { ctx.strokeStyle = `rgba(210,235,255,${0.12 * a})`; ctx.lineWidth = d.r * 0.8; ctx.beginPath(); ctx.moveTo(d.x, d.y - d.vy * 0.25); ctx.lineTo(d.x, d.y); ctx.stroke(); }
    const g = ctx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0, d.x, d.y, d.r); g.addColorStop(0, `rgba(255,255,255,${0.32 * a})`); g.addColorStop(0.6, `rgba(170,210,240,${0.08 * a})`); g.addColorStop(1, `rgba(220,240,255,${0.28 * a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
// ---------- the conn-pod camera: two pilots in their harness, moving with the robot (chase view HUD) ----------
function drawPilotCam(f, M, x, y, w, h) {
  const t = Game.t, glow = M.cols.glow, sync = clamp(M.sync / 100, 0, 1);
  ctx.save(); ctx.beginPath(); rrect(x, y, w, h, 8); ctx.clip();
  const bg = ctx.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#08121b'); bg.addColorStop(1, '#030609'); ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = hexA(glow, 0.12); ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + w / 2, y + h + 40, 60 + i * 26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  const hit = M.flashT > 0 ? 1 : 0, lag = (1 - sync) * 0.4;
  const pilot = (cx, mirror, delay) => { // a pilot in a motion rig: arms follow the robot's arms
    const p = M.pose, aN = lerp(p.aN, 0.35, delay), eN = lerp(p.eN, 1.75, delay), aF = lerp(p.aF, 0.6, delay), eF = lerp(p.eF, 1.8, delay);
    const bob = Math.sin(M.walkPh || 0) * 2 + (typeof CAMRIG !== 'undefined' && M === (f.me || f.mech) ? (CAMRIG.off.hy || 0) * 0.25 : 0), by = y + h * 0.42 + bob + (hit ? rand(-3, 3) : 0), s = h / 150; // + the jolt of each footfall
    ctx.save(); ctx.translate(cx, by); ctx.scale(s * mirror, s);
    ctx.strokeStyle = '#1e2731'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, 34); ctx.lineTo(-10, 78); ctx.moveTo(6, 34); ctx.lineTo(10, 78); ctx.stroke();
    ctx.fillStyle = '#2a3440'; rrect(-14, -14, 28, 50, 8); ctx.fill();
    const arm = (sx, a, e) => { const sg = Math.sign(sx), x1 = sx + Math.sin(a) * 26 * sg, y1 = -8 + Math.cos(a) * 26, x2 = x1 + Math.sin(a + e) * 24 * sg, y2 = y1 + Math.cos(a + e) * 24; ctx.strokeStyle = '#2f3a47'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sx, -8); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x2, y2, 4, 0, TAU); ctx.fill(); };
    arm(12, Math.PI - aN, -eN * 0.6); arm(-12, Math.PI - aF, -eF * 0.6);
    ctx.fillStyle = '#c8d0da'; ctx.beginPath(); ctx.arc(0, -26, 12, 0, TAU); ctx.fill(); ctx.fillStyle = glow; ctx.fillRect(-9, -30, 18, 6);
    ctx.restore();
  };
  pilot(x + w * 0.32, 1, 0); pilot(x + w * 0.68, -1, lag);
  ctx.strokeStyle = hexA(glow, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, xx = x + w * 0.25 + u * w * 0.5, yy = y + h * 0.16 + Math.sin(u * 20 + t * 9) * 5 * (0.3 + sync) * Math.sin(u * Math.PI); i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke();
  if (hit) { ctx.fillStyle = 'rgba(255,60,60,0.25)'; ctx.fillRect(x, y, w, h); }
  for (let yy = y; yy < y + h; yy += 3) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, yy, w, 1); }
  ctx.restore();
  ctx.strokeStyle = hexA(glow, 0.55); ctx.lineWidth = 1.5; rrect(x, y, w, h, 8); ctx.stroke();
  txt('CONN-POD', x + 8, y + 10, 9, glow, 'left', FONT_M, 0.9, 2); txt((Run.pilot || 'PILOT') + ' + ' + M.d.copilot, x + w - 8, y + h - 9, 9, '#9cf', 'right', FONT_M, 0.9, 1);
  txt('SYNC ' + Math.round(M.sync) + '%', x + w - 8, y + 10, 9, sync >= 1 ? '#fff' : '#9cf', 'right', FONT_M, 0.9, 1);
}
