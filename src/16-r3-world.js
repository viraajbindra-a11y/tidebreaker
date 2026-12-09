// ===================== 16 R3 WORLD: 3D items, scenery, projectiles, cameras, and every 3D screen =====================
var R3W = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const { STD, GLOW, mesh, ext } = R3M;
  const ADD = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const SPH = new THREE.SphereGeometry(1, 16, 12);
  const pool = new Map(); let frame = 0;
  function obj(key, make) { let o = pool.get(key); if (!o) { o = make(); R3.scene.add(o); pool.set(key, o); } o.userData.f = frame; o.visible = true; return o; }
  function own(owner, root) { root.userData.f = frame; pool.set(owner, root); }
  function sweep() { for (const [k, o] of pool) if (o.userData.f !== frame) { R3.scene.remove(o); pool.delete(k); if (k && typeof k === 'object' && k._r3) k._r3 = null; } }
  function begin() { frame++; R3.expoWant = 1; R3.glare = 1; }
  // ---------- scenery ----------
  const PROPS3 = {
    crane(g) { const red = STD(0xb8352b, 0.4, 0.5), wh = STD(0xd9d4c8, 0.3, 0.5), gray = STD(0x9aa2ab, 0.5, 0.5);
      for (const z of [-60, 60]) for (const [x0, x1] of [[-70, -40], [70, 40]]) { const leg = mesh(new THREE.BoxGeometry(14, 340, 14), red); leg.position.set((x0 + x1) / 2, 170, z); leg.rotation.z = (x0 - x1) / 340 * -1; g.add(leg); }
      for (let i = 1; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(110 - i * 10, 6, 6), wh); b.position.set(0, i * 55, 60); b.rotation.z = 0.4 * (i % 2 ? 1 : -1); g.add(b); const b2 = b.clone(); b2.position.z = -60; g.add(b2); }
      g.add(mesh(new THREE.BoxGeometry(110, 44, 130), wh, 0, 348, 0)); g.add(mesh(new THREE.BoxGeometry(500, 16, 30), gray, 100, 342, 0));
      for (let x = -130; x < 340; x += 40) g.add(mesh(new THREE.BoxGeometry(20, 17, 31), (x / 40) % 2 ? red : wh, x + 10, 342, 0));
      g.add(mesh(new THREE.BoxGeometry(2, 140, 2), STD(0x222222), 280, 264, 0)); g.add(mesh(new THREE.BoxGeometry(24, 16, 24), STD(0xffb020), 280, 196, 0));
      const l = mesh(SPH, GLOW(0xff3b3b)); l.scale.setScalar(7); l.position.set(340, 352, 0); g.add(l); g.userData.blink = l; },
    warehouse(g) { const st = STD(0x2b2f36, 0.5, 0.7); for (let x = -130; x <= 130; x += 52) for (const z of [-80, 80]) g.add(mesh(new THREE.CylinderGeometry(6, 6, 90, 8), st, x, 45, z));
      g.add(mesh(new THREE.BoxGeometry(300, 14, 200), STD(0x3a3f48), 0, 92, 0)); g.add(mesh(new THREE.BoxGeometry(250, 158, 170), STD(0x5a6270, 0.4, 0.7), 0, 178, 0));
      const roof = mesh(new THREE.CylinderGeometry(1, 1, 180, 3), STD(0x454b56)); roof.scale.set(135, 1, 50); roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.set(0, 270, 0); g.add(roof);
      for (let i = 0; i < 5; i++) if (i % 3) g.add(mesh(new THREE.BoxGeometry(30, 22, 172), GLOW(0xffd680), -92 + i * 46, 220, 0));
      g.add(mesh(new THREE.BoxGeometry(120, 76, 172), STD(0x1f6e8c), 0, 132, 0)); },
    tower(g) { const m = STD(0x8a4a3a, 0.6, 0.5); for (const [x, z] of [[-60, -50], [60, -50], [0, 60]]) { const L = 570, b = mesh(new THREE.BoxGeometry(8, L, 8), m); b.position.set(x / 2, L / 2, z / 2); b.rotation.set(z * 0.0017, 0, -x * 0.0017); g.add(b); }
      for (let i = 1; i < 14; i++) { const w = 60 * (1 - i * 38 / 560); g.add(mesh(new THREE.BoxGeometry(w * 2, 3, 3), m, 0, i * 38, 0)); }
      const l = mesh(SPH, GLOW(0xff3b3b)); l.scale.setScalar(9); l.position.set(0, 565, 0); g.add(l); g.userData.blink = l; },
    rig(g) { const m = STD(0x3c3f46, 0.6, 0.6); for (const x of [-120, 120]) for (const z of [-90, 90]) g.add(mesh(new THREE.CylinderGeometry(9, 11, 160, 10), m, x, 80, z));
      g.add(mesh(new THREE.BoxGeometry(320, 30, 230), STD(0x5b5f68), 0, 165, 0)); g.add(mesh(new THREE.BoxGeometry(110, 58, 120), STD(0x6b707a), -85, 210, -40));
      for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(16, 10, 2), GLOW(0xffdc8c), -120 + i * 26, 214, 21));
      for (const [x, z] of [[40, -30], [80, -30], [40, 30], [80, 30]]) { const b = mesh(new THREE.BoxGeometry(5, 260, 5), STD(0x8c8f96)); b.position.set(x + (60 - x) * 0.5, 310, z * 0.5); b.rotation.set(z * 0.002, 0, (x - 60) * 0.004); g.add(b); }
      g.add(mesh(new THREE.CylinderGeometry(5, 5, 130, 8), STD(0x555555), 145, 240, 60));
      const fl = new THREE.Mesh(new THREE.ConeGeometry(14, 60, 10), ADD(0xff9a3a, 0.9)); fl.position.set(145, 335, 60); g.add(fl); g.userData.flame = fl; },
    lighthouse(g) { { const _o = mesh(SPH, STD(0x2a2e33, 0.2, 0.9), 0, 20, 0); _o.scale.set(140, 70, 120); g.add(_o); }
      g.add(mesh(new THREE.CylinderGeometry(30, 46, 360, 20), STD(0xe9e4da, 0.2, 0.6), 0, 260, 0)); for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(44 - i * 4 - 1, 45 - i * 4, 40, 20), STD(0xb8352b, 0.2, 0.6), 0, 100 + i * 85, 0));
      g.add(mesh(new THREE.CylinderGeometry(36, 36, 20, 16), STD(0x20252b), 0, 448, 0)); g.add(mesh(new THREE.CylinderGeometry(24, 24, 40, 16), GLOW(0xffeca0), 0, 478, 0)); g.add(mesh(new THREE.ConeGeometry(30, 30, 16), STD(0x20252b), 0, 512, 0));
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2, 70, 900, 16, 1, true), R3.beamMaterial('#fff0b8', 0.22)); beam.geometry.translate(0, 450, 0); const uv = beam.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      const piv = new THREE.Group(); piv.position.set(0, 478, 0); beam.rotation.z = Math.PI / 2; piv.add(beam); g.add(piv); g.userData.spin = piv; },
    bridge(g) { const m = STD(0xa8382c, 0.4, 0.5); for (const x of [-52, 52]) for (const z of [-50, 50]) g.add(mesh(new THREE.BoxGeometry(34, 640, 34), m, x, 320, z));
      for (const y of [600, 430, 260]) g.add(mesh(new THREE.BoxGeometry(140, 22, 134), m, 0, y, 0));
      g.add(mesh(new THREE.BoxGeometry(700, 22, 160), STD(0x2f3440), 230, 150, 0));
      for (let x = 40; x < 600; x += 40) { const t = x / 600; g.add(mesh(new THREE.BoxGeometry(2, Math.max(4, lerp(600, 160, t * t * (1.5 - 0.5 * t)) - 150), 2), STD(0x7a2a22), x, (lerp(600, 160, t * t * (1.5 - 0.5 * t)) + 150) / 2, 60)); }
      const l = mesh(SPH, GLOW(0xff3b3b)); l.scale.setScalar(8); l.position.set(0, 650, 0); g.add(l); g.userData.blink = l; },
    wreck(g) { const h = mesh(ext([-200, 0, 120, 0, 190, -70, 150, -110, -180, -110], 120, 3), STD(0x1a1f27, 0.5, 0.7)); h.rotation.z = 0.35; g.add(h);
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(70, 4, 4), GLOW(0xff3a6e), -100 + i * 70, 50 + i * 20, 62)); },
  };
  function drawPropsFight(f) {
    for (const pr of f.props) {
      const g = obj(pr, () => { const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); PROPS3[pr.kind](inner); if (pr.side < 0 && (pr.kind === 'crane' || pr.kind === 'bridge')) inner.scale.x = -1; g.userData.inner = inner; return g; });
      g.position.set(pr.x + Math.sin(Game.t * 60) * pr.shake * 8, -30 - pr.fall * 70, -40); g.rotation.z = -pr.dir * easeIn(pr.fall) * 1.3;
      const u = g.userData.inner.userData; if (u.blink) u.blink.visible = Math.sin(Game.t * 4 + pr.x) > 0; if (u.flame) { u.flame.visible = !pr.broken; u.flame.scale.y = 0.8 + Math.random() * 0.4; } if (u.spin) { u.spin.visible = !pr.broken; u.spin.rotation.y = Game.t * 1.4; }
    }
  }
  // ---------- items ----------
  function drawItemsFight(f) {
    for (const it of f.items) {
      if (it.state === 'held' || it.state === 'gone' || it.state === 'thrown') continue;
      const g = obj(it, () => R3M.buildItem(it)), fl = it.state === 'float';
      const y2 = fl ? waveY(it.x, World.t) + (it.kind === 'ship' ? 16 : 24) + Math.sin(World.t * 1.6 + it.ph) * 3 : it.y;
      g.position.set(it.x - it.len / 2, GROUND - y2, fl ? -120 : -60); g.rotation.set(fl ? Math.sin(World.t * 1.1 + it.ph) * 0.05 : 0, 0, fl ? Math.sin(World.t * 0.9 + it.ph) * 0.03 : 0);
    }
  }
  // ---------- projectiles ----------
  const PROJ3 = {
    plasma(p) { const g = new THREE.Group(); { const _o = mesh(SPH, GLOW(0xffffff)); _o.scale.set(26, 14, 14); g.add(_o); } const h = mesh(SPH, ADD(p.col, 0.6)); h.scale.set(54, 28, 28); g.add(h); return g; },
    missile(p) { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(5, 5, 28, 8), STD(0xd8d2c0)); b.rotation.z = Math.PI / 2; g.add(b); const t = mesh(new THREE.ConeGeometry(5, 10, 8), STD(0xcc3333)); t.rotation.z = -Math.PI / 2; t.position.x = 18; g.add(t); const fl = mesh(new THREE.ConeGeometry(6, 34, 8), ADD(0xffb347, 0.9)); fl.rotation.z = Math.PI / 2; fl.position.x = -30; g.add(fl); return g; },
    dart(p) { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(3, 3, 90, 6), ADD(p.col, 1)); b.rotation.z = Math.PI / 2; b.position.x = -40; g.add(b); return g; },
    glob(p) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: p.col, emissive: p.col, emissiveIntensity: 0.4, roughness: 0.3 }); { const _o = mesh(SPH, m); _o.scale.setScalar(p.r); g.add(_o); } return g; },
    orb(p) { const g = new THREE.Group(); { const _o = mesh(SPH, GLOW(0xe8ffff)); _o.scale.setScalar(p.r * 0.6); g.add(_o); } { const _o = mesh(SPH, ADD(p.col, 0.55)); _o.scale.setScalar(p.r * 1.8); g.add(_o); } return g; },
    crawler(p) { const g = new THREE.Group(); { const _o = mesh(SPH, STD(0x18283a, 0.2, 0.6)); _o.scale.set(34, 18, 26); g.add(_o); } const legs = []; for (let i = 0; i < 6; i++) { const l = mesh(new THREE.CylinderGeometry(2.5, 2, 34, 5), STD(0x0b1420)); l.position.set(-16 + (i % 3) * 16, -8, i < 3 ? 22 : -22); l.rotation.x = i < 3 ? 0.7 : -0.7; g.add(l); legs.push(l); } for (const z of [8, -8]) { const _o = mesh(SPH, GLOW(p.col), 26, 6, z); _o.scale.setScalar(4); g.add(_o); } g.userData.legs = legs; return g; },
    wave(p) { const g = new THREE.Group(); const w = mesh(SPH, new THREE.MeshStandardMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.75, roughness: 0.2 })); w.scale.set(70, 70, 150); g.add(w); { const _o = mesh(SPH, ADD(p.col, 0.35)); _o.scale.set(90, 60, 160); g.add(_o); } return g; },
    thrown(p) { const g = new THREE.Group(); const m = R3M.buildItem(p.item); m.position.set(-p.item.len / 2, -25, 0); g.add(m); return g; },
    harpoon(p) { // a barbed spear trailing a glowing tether
      const g = new THREE.Group(), steel = STD(0xd6dde4, 0.8, 0.3); { const _o = mesh(new THREE.CylinderGeometry(4, 4, 74, 8), steel); _o.rotation.z = Math.PI / 2; g.add(_o); }
      { const _o = mesh(new THREE.ConeGeometry(12, 36, 4), steel); _o.rotation.z = -Math.PI / 2; _o.position.x = 54; g.add(_o); }
      for (const sd of [1, -1]) { const _o = mesh(new THREE.BoxGeometry(24, 3, 5), steel); _o.position.set(30, sd * 8, 0); _o.rotation.z = sd * 0.6; g.add(_o); }
      { const _o = mesh(new THREE.CylinderGeometry(1.8, 1.8, 900, 5), ADD(p.col, 0.6)); _o.rotation.z = Math.PI / 2; _o.position.x = -486; g.add(_o); } return g; },
    glaive(p) { // two curved blades around a hub; drawProjs spins it
      const g = new THREE.Group(), sp = new THREE.Group(); g.add(sp); g.userData.spin = sp;
      for (let i = 0; i < 2; i++) { const _o = mesh(new THREE.TorusGeometry(48, 6, 6, 20, Math.PI * 0.8), ADD(p.col, 0.9)); _o.rotation.set(Math.PI / 2, 0, i * Math.PI); sp.add(_o); }
      { const _o = mesh(new THREE.CylinderGeometry(15, 15, 8, 14), STD(0xe9dcb4, 0.7, 0.4)); sp.add(_o); } { const _o = mesh(SPH, GLOW(0xffffff)); _o.scale.set(12, 6, 12); sp.add(_o); } return g; },
    crescent(p) { // one huge slash of light, its curve bulging forward
      const g = new THREE.Group(), R = p.r || 300, rot = [Math.PI / 2 - 0.35, 0, -Math.PI / 2];
      { const _o = mesh(new THREE.TorusGeometry(1, 0.07, 6, 40, Math.PI), ADD(p.col, 0.85)); _o.rotation.set(...rot); _o.scale.setScalar(R); g.add(_o); }
      { const _o = mesh(new THREE.TorusGeometry(1, 0.022, 4, 40, Math.PI), GLOW(0xffffff)); _o.rotation.set(...rot); _o.scale.setScalar(R); g.add(_o); } return g; },
    lance(p) { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(9, 9, 1, 10), ADD(p.col, 1)); b.geometry.translate(0, 0.5, 0); g.add(b); const c = mesh(new THREE.CylinderGeometry(3.5, 3.5, 1, 8), GLOW(0xffffff)); c.geometry.translate(0, 0.5, 0); g.add(c); g.userData.lance = true; return g; },
  };
  function drawProjs(f) {
    for (const p of f.projs) {
      if (p.delay > 0 || !PROJ3[p.kind]) continue;
      const g = obj(p, () => PROJ3[p.kind](p)), y = GROUND - p.y;
      if (g.userData.lance) { const dx = p.x - p.x0, dy = (GROUND - p.y) - (GROUND - p.y0), L = Math.hypot(dx, dy); g.position.set(p.x0, GROUND - p.y0, 0); g.scale.set(1, Math.max(1, L), 1); g.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; g.children.forEach(c => { if (c.material.opacity !== undefined) c.material.opacity = Math.min(1, p.life * 3); }); continue; }
      g.position.set(p.x, p.kind === 'wave' ? 70 : y, p.kind === 'crawler' ? 30 : 0);
      if (p.kind === 'thrown') g.rotation.z = -p.rot; else if (p.kind === 'crawler') { g.rotation.y = p.vx > 0 ? 0 : Math.PI; g.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(Game.t * 20 + i) * 0.4); }
      else g.rotation.z = Math.atan2(-p.vy, p.vx);
    }
  }
  function drawHazards(f) {
    for (const h of f.hazards) {
      const g = obj(h, () => { const g = new THREE.Group(); const r = mesh(new THREE.RingGeometry(0.8, 1, 48), ADD(h.col.length === 4 ? 0x99ffff : h.col, 0.8)); r.rotation.x = -Math.PI / 2; g.add(r); const d = mesh(new THREE.CircleGeometry(1, 40), ADD(h.col.length === 4 ? 0x99ffff : h.col, 0.25)); d.rotation.x = -Math.PI / 2; g.add(d); g.userData.ring = r; g.userData.disc = d;
        if (h.kind === 'strike') { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)); const bl = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: 0xe0ffff })); bl.frustumCulled = false; g.add(bl); g.userData.bolt = bl; }
        if (h.kind === 'tentacle') { g.userData.tent = []; for (let i = 0; i < 12; i++) { const s = mesh(SPH, STD(0x15202f, 0.2, 0.6)); g.add(s); g.userData.tent.push(s); } }
        return g; });
      g.position.set(h.x, 62, 0); const u = g.userData, pul = 0.5 + 0.5 * Math.sin(Game.t * 18);
      if (!h.fired) { const k = clamp(h.t / h.warn, 0, 1), r = h.w * (1.4 - k * 0.4); u.ring.visible = u.disc.visible = true; u.ring.scale.set(r, r, 1); u.disc.scale.set(r, r, 1); u.ring.material.opacity = 0.5 + 0.5 * pul; u.disc.material.opacity = 0.12 + k * 0.3; if (u.bolt) u.bolt.visible = false; if (u.tent) u.tent.forEach(s => s.visible = false); }
      else { u.ring.visible = u.disc.visible = false;
        if (u.bolt) { u.bolt.visible = h.ft < 0.3; if (!u.drawn) { u.drawn = 1; const a = u.bolt.geometry.attributes.position; let x = rand(-60, 60); for (let i = 0; i < 16; i++) { a.setXYZ(i, x, 1500 - i * 96, 0); x += rand(-40, 40); } a.setXYZ(15, 0, 0, 0); a.needsUpdate = true; R3.flashAt(h.x, WATER - 100, '#bfffff', 2); } }
        if (u.tent) { const s = Math.sin(clamp(h.ft / 0.6, 0, 1) * Math.PI); u.tent.forEach((m, i) => { m.visible = true; const t = i / 11, r = 34 * (1 - t) + 5; m.position.set(Math.sin(Game.t * 6 + i * 0.6) * 20 * t, -40 + t * 360 * s, 0); m.scale.setScalar(r); }); } }
    }
  }
  function drawBeam(f) {
    if (!f.beam) return; const b = f.beam, x1 = b.dir > 0 ? ARENA_R + 600 : ARENA_L - 600, L = Math.abs(x1 - b.x0);
    const g = obj('beam', () => { const g = new THREE.Group(); const o = mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), ADD(0x3a8bff, 0.75)); o.rotation.z = Math.PI / 2; g.add(o); const c = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 1, true), GLOW(0xe8f4ff)); c.rotation.z = Math.PI / 2; g.add(c); return g; });
    const w = 26 + Math.sin(Game.t * 50) * 5; g.position.set((b.x0 + x1) / 2, GROUND - b.y, 0); g.scale.set(L, w, w); R3.flashAt(b.x0, b.y, '#9fd0ff', 1.2);
  }
  function drawHeli(h) {
    const g = obj(h, () => { const g = new THREE.Group(), bm = STD(0x20262f, 0.5, 0.5); { const _o = mesh(SPH, bm); _o.scale.set(50, 19, 22); g.add(_o); } g.add(mesh(new THREE.BoxGeometry(76, 9, 9), bm, -82, 0, 0)); g.add(mesh(new THREE.BoxGeometry(9, 26, 4), bm, -120, 12, 0)); { const _o = mesh(SPH, STD(0xa0dcff, 0.1, 0.1), 24, 2, 0); _o.scale.set(17, 10, 14); g.add(_o); }
      const rot = mesh(new THREE.BoxGeometry(200, 2, 8), new THREE.MeshBasicMaterial({ color: 0x2a3038, transparent: true, opacity: 0.55 })); rot.position.y = 26; g.add(rot); g.userData.rot = rot;
      const cab = new THREE.BufferGeometry(); cab.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); const cl = new THREE.LineSegments(cab, new THREE.LineBasicMaterial({ color: 0x0b0e12 })); cl.frustumCulled = false; g.add(cl); g.userData.cables = cl;
      const lt = mesh(SPH, GLOW(0xff3b3b), -120, 26, 0); lt.scale.setScalar(5); g.add(lt); g.userData.blink = lt; return g; });
    g.position.set(h.x, GROUND - h.y, 0); g.userData.rot.rotation.y += 0.9; g.userData.blink.visible = Math.sin(Game.t * 8) > 0;
    const c = g.userData.cables, a = c.geometry.attributes.position; c.visible = h.phase === 'in';
    if (c.visible) { const dy = (GROUND - h.y) - (GROUND - h.item.y) - 50, sp = h.item.len * 0.35; a.setXYZ(0, -12, -14, 0); a.setXYZ(1, -sp, -dy, 0); a.setXYZ(2, 12, -14, 0); a.setXYZ(3, sp, -dy, 0); a.needsUpdate = true; }
  }
  // ---------- camera direction for the fight ----------
  function fightCamera(f) {
    const M = f.mech, K = f.kaiju;
    let tx = Cam.x, ty = 235, d = 1120 / Cam.z, yaw = 0.22, pitch = 0.09, k = 4;
    if (f.phase === 'intro') {
      if (f.it < 1.75) { tx = M.x + 160; ty = 330; d = 980; yaw = 0.5; pitch = -0.05; k = 3; }
      else if (K.state === 'emerge' || f.it < 2.6) { tx = lerp(M.x, K.x, 0.66); ty = 270; d = 1280; yaw = -0.28; pitch = 0.02; k = 1.6; }
    }
    if (f.ult) { tx = lerp(M.x, K.x, 0.32); d = 800; yaw = 0.62 * (M.face > 0 ? 1 : -1); pitch = 0.04; ty = 255; k = 3; }
    if (f.koT > 0) { tx = K.x; d = 1050; yaw = -0.38; ty = 230; k = 2.5; }
    if (f.phase === 'won' && f.outT > 1.8) { tx = M.x; d = 820; yaw = 0.45 + (f.outT - 1.8) * 0.07; ty = 260; k = 1.5; }
    if (f.phase === 'lost') { tx = M.x; d = 950; yaw = -0.42; ty = 200; k = 1.5; }
    if (f.supply.heli && f.supply.heli.phase === 'in') ty = Math.max(ty, 300);
    R3.setView(tx, ty, d, yaw, pitch, k);
    if (!f._r3cam) { f._r3cam = true; R3.snapView(); }
  }
  // ---------- showroom (select / hangar) and hologram room ----------
  let room = null, holo = null;
  function buildRoom() {
    room = new THREE.Group(); R3.scene.add(room);
    const floor = mesh(new THREE.PlaneGeometry(4000, 3000), STD(0x0c1118, 0.35, 0.82)); floor.rotation.x = -Math.PI / 2; room.add(floor);
    const grid = new THREE.GridHelper(4000, 50, 0x2a4a66, 0x18283a); grid.position.y = 1; room.add(grid);
    room.add(mesh(new THREE.BoxGeometry(4000, 1400, 20), STD(0x0e141c, 0.5, 0.7), 0, 700, -900));
    for (let i = 0; i < 9; i++) room.add(mesh(new THREE.BoxGeometry(40, 1300, 30), STD(0x1a2430, 0.6, 0.5), -1800 + i * 450, 650, -880));
    for (let i = 0; i < 5; i++) room.add(mesh(new THREE.BoxGeometry(3600, 6, 6), GLOW(i % 2 ? 0xffc83a : 0x3ad7ff), 0, 200 + i * 220, -870));
    const pad = mesh(new THREE.CylinderGeometry(260, 280, 18, 48), STD(0x2a3442, 0.5, 0.72)); pad.position.y = 9; room.add(pad);
    const rim = mesh(new THREE.TorusGeometry(270, 4, 6, 64), GLOW(0x3ad7ff)); rim.rotation.x = Math.PI / 2; rim.position.y = 18; room.add(rim); room.userData.pad = pad; room.userData.rim = rim;
    floor.receiveShadow = true; pad.receiveShadow = true;
    room.userData.spots = []; for (let i = 0; i < 3; i++) { const s = new THREE.SpotLight(0xdfefff, 0.6, 2600, 0.42, 0.5, 1); s.position.set(-500 + i * 500, 1300, 500); room.add(s); room.add(s.target); room.userData.spots.push(s); }
    room.visible = false;
  }
  function setMode(mode) {
    if (mode === 'room' && !room) buildRoom();
    const world = mode !== 'room';
    for (const o of [R3.sky, R3.sea, R3.city, R3.rain, R3.bolt, ...R3.beams, ...R3.foam, ...(R3.mists || [])]) o.visible = world && (o.userData.keep !== false);
    for (const h of R3.helis) { h.g.visible = h.cone.visible = world && !(R3.env && R3.env.sun); if (h.spot) h.spot.visible = h.g.visible; }
    if (world) { for (const b of R3.beams) b.visible = R3.env && R3.env.city > 0.4 && !R3.env.sun && !R3.potato; for (const f of R3.foam) f.visible = false; }
    if (room) room.visible = !world;
    if (!world || R3.mode === 'room') Parts.length = 0;
    if (typeof R3A !== 'undefined' && R3A) R3A.setArena(mode === 'arena');
    R3.scene.fog = world ? R3.fog : null;
    if (typeof FORGE !== 'undefined' && FORGE) R3.scene.environment = R3.potato ? null : world ? (R3.envTex || null) : FORGE.envMap('room');
    R3.scene.background = world ? null : new THREE.Color(0x05080d);
    R3.mode = mode;
  }
  const vig = (() => { const c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2; const g = c.getContext('2d'); const gr = g.createRadialGradient(W / 4, H / 4, H * 0.2, W / 4, H / 4, W * 0.38); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, W / 2, H / 2); return c; })();
  const redVig = (() => { const c = document.createElement('canvas'); c.width = W / 4; c.height = H / 4; const g = c.getContext('2d'); const gr = g.createRadialGradient(W / 8, H / 8, H * 0.08, W / 8, H / 8, W * 0.17); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, 'rgba(200,10,10,0.75)'); g.fillStyle = gr; g.fillRect(0, 0, W / 4, H / 4); return c; })();
  R3W = {
    begin, sweep, setMode, obj, own, PROPS3, PROJ3, ADD, SPH,
    inkBlind(a) { Cam.screen(); ctx.save(); const g = this._inkG || (this._inkG = (() => { const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.12, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(18,4,26,0.55)'); gr.addColorStop(0.55, 'rgba(18,4,26,0.86)'); gr.addColorStop(1, 'rgba(10,2,16,0.97)'); return gr; })()); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#1a0624'; for (let i = 0; i < 9; i++) { const x = (i * 211.7 + 90) % W, y = (i * 137.3 + 60) % H, r = 40 + (i * 53) % 70; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.arc(x + r * 0.7, y + r * 0.4, r * 0.6, 0, TAU); ctx.fill(); } ctx.restore();
      txt('INK! GET OUT OF THE CLOUD', W / 2, H - 150, 18, '#d9b8ff', 'center', FONT_D, a * (0.6 + 0.4 * Math.sin(Game.t * 8)), 2); },
    redAlarm(a) { if (a < 0.02) return; Cam.screen(); ctx.save(); ctx.globalAlpha = Math.min(1, a) * 0.6; ctx.drawImage(redVig, 0, 0, W, H); ctx.restore(); }, // potato mode has no effect pass to tint the edges red, so the screen layer does it
    vignette() { Cam.screen(); if (World.env && World.env.tint && R3.mode === 'world') { ctx.fillStyle = World.env.tint; ctx.fillRect(0, 0, W, H); } ctx.drawImage(vig, 0, 0, W, H); },
    warm() { // compile every effect's shader once (during the fight intro) so no hitch happens mid-fight
      if (R3.warmed) return; R3.warmed = true;
      const tmp = [], dummy = { col: '#5ff3ff', r: 20, vx: 1, vy: 0, item: makeItem('container', 0) };
      for (const k in PROJ3) { const o = PROJ3[k](dummy); o.position.set(0, -5000, 0); R3.scene.add(o); tmp.push(o); }
      for (const k in PROPS3) { const g = new THREE.Group(); PROPS3[k](g); g.position.set(0, -5000, 0); R3.scene.add(g); tmp.push(g); }
      const it = R3M.buildItem(makeItem('ship', 0)); it.position.y = -5000; R3.scene.add(it); tmp.push(it);
      try { R3.r.compile(R3.scene, R3.cam); } catch (e) { }
      for (const o of tmp) R3.scene.remove(o);
    },
    renderFight(f) {
      begin(); if (R3.mode !== 'world') setMode('world'); if (!R3.warmed) this.warm();
      const M = f.mech, K = f.kaiju;
      own(M, R3M.sync(M).root);
      if (K.state !== 'hidden') own(K, R3K.sync(K).root);
      drawPropsFight(f); drawItemsFight(f); drawProjs(f); drawHazards(f); drawBeam(f);
      if (f.supply.heli) drawHeli(f.supply.heli);
      if (f.pods) for (const p of f.pods) { const g = obj(p, () => { const g = new THREE.Group(); { const _o = mesh(SPH, STD(0xdde3ea, 0.4, 0.3)); _o.scale.setScalar(13); g.add(_o); } { const _o = mesh(SPH, ADD(0xffb347, 0.7)); _o.scale.setScalar(28); g.add(_o); } return g; }); g.position.set(p.x, GROUND - p.y, 40); }
      R3.setFoam(0, M.x, 70 * MECHS[M.id].scale, M.yOff > -40 && M.state !== 'ko'); R3.setFoam(1, K.x, K.halfW * 0.95, K.state !== 'hidden' && Math.abs(K.yOff) < 120);
      const kc = K.center(); R3.focusSpots(K.state === 'hidden' ? M.x : kc.x, GROUND - kc.y);
      const bc = R3.parseCol(K.def.blood); R3.seaMat.uniforms.uGlowPos.value.set(K.x, 0, 0); R3.seaMat.uniforms.uGlowCol.value.setRGB(bc[0] * 0.08, bc[1] * 0.08, bc[2] * 0.08);
      fightCamera(f); sweep(); R3.render();
    },
    renderTitle(sc) {
      begin(); if (R3.mode !== 'world') setMode('world');
      sc.m.x = 760; sc.m.face = 1; own(sc.m, R3M.sync(sc.m).root);
      if (!sc.tk) { sc.tk = new Kaiju(BOSSES.find(b => b.id === 'hadal'), DIFF.pilot); sc.tk.state = 'idle'; } const tk = sc.tk; tk.a.ph += 1 / 60; tk.a.breathe = Math.sin(tk.a.ph * 2); tk.x = 2300; tk.yOff = 300; tk.face = -1; tk.a.jaw = 0.2 + 0.15 * Math.sin(tk.a.ph);
      const R = R3K.sync(tk); R.root.position.z = -2300; R.root.scale.setScalar(1.6); own(tk, R.root);
      R3.setFoam(0, 760, 70, true); R3.focusSpots(760, GROUND - 300);
      R3.setView(1040, 300, 980, 0.38, 0.02, 2); if (!sc._r3cam) { sc._r3cam = true; R3.snapView(); }
      R3.shadowAt(760, 200, 0, 520, 0.7, 1.3, 1.0); sweep(); R3.render();
    },
    renderShowroom(m, t, opts = {}) {
      begin(); if (R3.mode !== 'room') setMode('room');
      const x = opts.x || 0; m.x = x; m.face = 1; m.yOff = -54; const R = R3M.sync(m); own(m, R.root);
      R.root.rotation.y = opts.spin === false ? 0.35 : t * 0.45; room.userData.pad.position.x = room.userData.rim.position.x = x;
      for (const s of room.userData.spots) s.target.position.set(x, 150, 0);
      updateParts(1 / 60);
      const v = opts.view; R3.setView(v ? v[0] : opts.cx !== undefined ? opts.cx : x, v ? v[1] : 220, v ? v[2] : 920, v ? v[3] : 0.12, v ? v[4] : 0.1, 6); R3.snapView();
      R3.shadowAt(x, 200, 0, 480, 0.55, 1.4, 0.9); sweep(); R3.r.setClearColor(0x05080d, 1); R3.render();
    },
    renderKaijuShowroom(k, t, opts = {}) { // a monster standing on the hangar pad (character select)
      begin(); if (R3.mode !== 'room') setMode('room');
      const R = R3K.sync(k), x = opts.x || 0, s = Math.min(1, 470 / k.def.height) * 0.92; own(k, R.root);
      R.root.scale.setScalar(s * (k.scale || 1)); R.root.position.set(x, 18, 0); R.root.rotation.set(0, opts.spin === false ? -Math.PI / 2 + 0.55 : -Math.PI / 2 + 0.55 + Math.sin(t * 0.5) * 0.9, 0);
      room.userData.pad.position.x = room.userData.rim.position.x = x; for (const sp of room.userData.spots) sp.target.position.set(x, 150, 0);
      updateParts(1 / 60);
      R3.setView(opts.cx !== undefined ? opts.cx : x, 230, 1080, 0.12, 0.1, 6); R3.snapView();
      R3.shadowAt(x, 200, 0, 600, 0.55, 1.4, 0.9); sweep(); R3.r.setClearColor(0x05080d, 1); R3.render();
    },
    renderHolo(k, t) {
      begin(); if (R3.mode !== 'room') setMode('room');
      const R = R3K.sync(k, true); own(k, R.root); const s = Math.min(1, 430 / k.def.height) * 0.95; R.root.scale.setScalar(s); R.root.position.set(860, 20, 0); R.root.rotation.y = t * 0.5;
      room.userData.pad.position.x = room.userData.rim.position.x = 860;
      R3.setView(640, 240, 1050, 0.1, 0.08, 6); R3.snapView(); sweep(); R3.render();
    },
    renderEnding(sc) {
      begin(); if (R3.mode !== 'world') setMode('world');
      own(sc.m, R3M.sync(sc.m).root); R3.setFoam(0, sc.m.x, 70, true); R3.focusSpots(sc.m.x, 300);
      R3.setView(sc.m.x + 260, 280, 880, 0.55 + Math.sin(sc.t * 0.15) * 0.25, 0.04, 1.5); if (!sc._r3cam) { sc._r3cam = true; R3.snapView(); }
      R3.shadowAt(sc.m.x, 200, 0, 520, 0.7, 1.3, 1.0); sweep(); R3.render();
    },
  };
})();
