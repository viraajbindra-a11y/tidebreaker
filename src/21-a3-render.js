// ===================== 21 A3 RENDER: the 3D arena — city ring, docks, buoys, warnings, chase camera, radar =====================
var R3A = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const C = h => new THREE.Color(h);
  const DECAL_VS = 'uniform vec2 uC, uS; varying vec2 vL; void main(){ vL = uC + position.xz * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const DECAL_FS = `uniform float uShape, uR0, uR1, uAng, uLen, uW, uK, uT; uniform vec3 uCol; varying vec2 vL;
    void main(){ vec2 p = vL; float d;
      if (uShape < 0.5) d = length(p) - uR1;
      else if (uShape < 1.5) { float r = length(p), a = abs(atan(p.y, p.x)); d = max(max(uR0 - r, r - uR1), (a - uAng) * max(r, 1.0)); }
      else if (uShape < 2.5) { vec2 q = vec2(abs(p.x - uLen * 0.5) - uLen * 0.5, abs(p.y) - uW); d = max(q.x, q.y); }
      else d = abs(length(p) - uR1) - uW;
      if (d > 0.0) discard;
      float edge = smoothstep(-18.0, -2.0, d), band = 0.5 + 0.5 * sin(d * 0.06 + uT * 9.0);
      float a = uK * (0.14 + 0.2 * band) + edge * (0.45 + 0.55 * uK);
      gl_FragColor = vec4(uCol * a, 1.0); }`;
  let quad = null;
  function decalMesh() {
    if (!quad) { quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: DECAL_VS, fragmentShader: DECAL_FS,
      uniforms: { uC: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) }, uShape: { value: 0 }, uR0: { value: 0 }, uR1: { value: 100 }, uAng: { value: 1 }, uLen: { value: 100 }, uW: { value: 50 }, uK: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color() } } });
    const g = new THREE.Group(), mesh = new THREE.Mesh(quad, m); mesh.renderOrder = 6; mesh.frustumCulled = false; g.add(mesh); g.userData.mesh = mesh; return g;
  }
  function setDecal(g, a, col, k) { // shape an area onto a decal group
    const u = g.userData.mesh.material.uniforms, mesh = g.userData.mesh; let x0, x1, z0, z1;
    u.uCol.value.set(col); u.uK.value = clamp(k, 0, 1); u.uT.value = Game.t;
    if (a.s === 'circle') { u.uShape.value = 0; u.uR1.value = a.r; x0 = z0 = -a.r; x1 = z1 = a.r; }
    else if (a.s === 'sector') { u.uShape.value = 1; u.uR0.value = a.r0 || 0; u.uR1.value = a.r1; u.uAng.value = a.ang; if (a.ang >= Math.PI / 2) { x0 = z0 = -a.r1; x1 = z1 = a.r1; } else { const sw = a.r1 * Math.sin(a.ang); x0 = 0; x1 = a.r1; z0 = -sw; z1 = sw; } }
    else if (a.s === 'rect') { u.uShape.value = 2; u.uLen.value = a.len; u.uW.value = a.w; x0 = 0; x1 = a.len; z0 = -a.w; z1 = a.w; }
    else { u.uShape.value = 3; u.uR1.value = a.r; u.uW.value = a.w; x0 = z0 = -(a.r + a.w); x1 = z1 = a.r + a.w; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.max(1, x1 - x0), sz = Math.max(1, z1 - z0);
    u.uC.value.set(cx, cz); u.uS.value.set(sx, sz); mesh.position.set(cx, 0, cz); mesh.scale.set(sx, 1, sz);
    g.position.set(a.x, 77, a.z); g.rotation.set(0, a.yaw || 0, 0);
  }
  // ---------- smashable towers standing in the flooded harbour ----------
  const towerTex = {};
  function windowsTex(kind) { // glass curtain wall: albedo + a separate glow map for the lit windows
    if (towerTex[kind]) return towerTex[kind];
    const apt = kind === 'highrise', cols = apt ? 6 : 8, rows = 16, S = 256, H = 512, r = mulberry32(apt ? 77 : 33);
    const a = document.createElement('canvas'), e = document.createElement('canvas'); a.width = e.width = S; a.height = e.height = H;
    const ga = a.getContext('2d'), ge = e.getContext('2d'); ga.fillStyle = apt ? '#4a4e55' : '#1c2632'; ga.fillRect(0, 0, S, H); ge.fillStyle = '#000'; ge.fillRect(0, 0, S, H);
    const cw = S / cols, ch = H / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * cw + (apt ? 6 : 2), y = j * ch + (apt ? 8 : 3), w = cw - (apt ? 12 : 4), h = ch - (apt ? 14 : 6), lit = r() < (apt ? 0.42 : 0.3), warm = r() < 0.7;
      const g = ga.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#36577a'); g.addColorStop(1, '#0b1520'); ga.fillStyle = lit ? (warm ? '#ffd890' : '#d4ecff') : g; ga.fillRect(x, y, w, h);
      if (lit) { ge.globalAlpha = 0.55 + r() * 0.45; ge.fillStyle = warm ? '#ffc870' : '#bfe0ff'; ge.fillRect(x, y, w, h); ge.globalAlpha = 1; }
      if (apt && j % 2 === 0) { ga.fillStyle = '#2a2d33'; ga.fillRect(i * cw, y + h, cw, 5); }
    }
    const mk = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    return (towerTex[kind] = { map: mk(a), emis: mk(e) });
  }
  function glassMat(kind, w, h) {
    const T = windowsTex(kind), map = T.map.clone(), emis = T.emis.clone(), cols = kind === 'highrise' ? 6 : 8;
    map.needsUpdate = emis.needsUpdate = true; map.repeat.set(w / (cols * 15), h / 260); emis.repeat.copy(map.repeat); // ~16-unit floors: a robot stands about 20 storeys tall
    return new THREE.MeshStandardMaterial({ map, emissiveMap: emis, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.25, metalness: 0.5 });
  }
  if (typeof R3W !== 'undefined' && R3W) Object.assign(R3W.PROPS3, {
    skyscraper(g) {
      const F = FORGE, M = R3M.mesh, conc = R3M.STD(0x3a3f48, 0.1, 0.85), dark = R3M.STD(0x1b2028, 0.6, 0.45), w1 = 190, h1 = 620, w2 = 140, h2 = 170;
      g.add(M(F.rbox(280, 90, 280, 6), conc, 0, 30, 0)); g.add(M(new THREE.BoxGeometry(w1, h1, w1), glassMat('skyscraper', w1, h1), 0, 75 + h1 / 2, 0));
      for (const x of [1, -1]) for (const z of [1, -1]) g.add(M(new THREE.BoxGeometry(12, h1, 12), dark, x * w1 / 2, 75 + h1 / 2, z * w1 / 2));
      g.add(M(F.rbox(204, 16, 204, 4), dark, 0, 75 + h1 + 8, 0)); g.add(M(new THREE.BoxGeometry(w2, h2, w2), glassMat('skyscraper', w2, h2), 0, 83 + h1 + h2 / 2, 0)); g.add(M(F.rbox(154, 14, 154, 4), dark, 0, 83 + h1 + h2 + 7, 0));
      const neon = R3M.GLOW(0x5ff3ff); for (const s of [1, -1]) g.add(M(new THREE.BoxGeometry(5, h1 - 40, 5), neon, s * (w1 / 2 + 4), 75 + h1 / 2, w1 / 2 + 4));
      g.add(M(F.cyl(6, 2, 220, 8), dark, 0, 90 + h1 + h2 + 110, 0));
      const l = M(R3W.SPH, R3M.GLOW(0xff3b3b)); l.scale.setScalar(10); l.position.set(0, 90 + h1 + h2 + 222, 0); g.add(l); g.userData.blink = l;
    },
    highrise(g) {
      const F = FORGE, M = R3M.mesh, conc = R3M.STD(0x45484e, 0.1, 0.85), dark = R3M.STD(0x23262c, 0.4, 0.6), w = 230, d = 170, h = 420;
      g.add(M(F.rbox(270, 80, 220, 6), conc, 0, 30, 0)); g.add(M(new THREE.BoxGeometry(w, h, d), glassMat('highrise', w, h), 0, 70 + h / 2, 0));
      for (let y = 110; y < h + 60; y += 80) g.add(M(new THREE.BoxGeometry(w + 10, 6, d + 10), dark, 0, y, 0));
      g.add(M(F.rbox(w + 12, 14, d + 12, 3), dark, 0, 70 + h + 7, 0)); g.add(M(F.cyl(30, 30, 60, 14), conc, -50, 70 + h + 44, 20)); g.add(M(F.cone(32, 26, 14), dark, -50, 70 + h + 86, 20));
      g.add(M(F.cyl(4, 2, 120, 8), dark, 60, 70 + h + 60, -30)); const l = M(R3W.SPH, R3M.GLOW(0xff3b3b)); l.scale.setScalar(8); l.position.set(60, 70 + h + 124, -30); g.add(l); g.userData.blink = l;
      const sign = M(new THREE.BoxGeometry(6, 70, 150), R3M.GLOW(0xff2d6f)); sign.position.set(w / 2 + 4, 70 + h - 60, 0); g.add(sign);
    },
  });

  // ---------- a livelier skyline: hologram billboards, rooftop lasers, jets, boats, victory fireworks ----------
  const BILLBOARDS = [
    ['PILOTS WANTED', '#5ff3ff', 'mech'], ['SHELTER NOW', '#ff3a4a', 'warn'], ['NOODLE BAR 24H', '#ffcf3a', 'bowl'], ['VOLT SODA', '#7dff5a', 'can'],
    ['HARLAN NEON CITY', '#ff4fd8', 'city'], ['TIDEBREAKER', '#5ff3ff', 'logo'], ['FISH MARKET', '#3ab0ff', 'fish'], ['THREAT LEVEL MAX', '#ff9a3a', 'monster'],
  ];
  function billboardTex(txt0, col, art) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(4,8,16,0.85)'; g.fillRect(0, 0, 512, 256); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(6, 6, 500, 244);
    g.save(); g.translate(110, 128); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 6; g.lineJoin = g.lineCap = 'round';
    if (art === 'mech') { g.fillRect(-24, -60, 48, 36); g.fillRect(-40, -22, 80, 56); g.fillRect(-62, -20, 18, 60); g.fillRect(44, -20, 18, 60); g.fillRect(-30, 36, 22, 54); g.fillRect(8, 36, 22, 54); }
    else if (art === 'warn') { g.beginPath(); g.moveTo(0, -80); g.lineTo(78, 64); g.lineTo(-78, 64); g.closePath(); g.stroke(); g.fillRect(-6, -34, 12, 56); g.fillRect(-6, 34, 12, 12); }
    else if (art === 'bowl') { g.beginPath(); g.arc(0, 10, 66, 0, Math.PI); g.closePath(); g.fill(); for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 22, -14); g.quadraticCurveTo(i * 22 + 16, -40, i * 22, -64); g.quadraticCurveTo(i * 22 - 14, -84, i * 22 + 4, -100); g.stroke(); } }
    else if (art === 'can') { g.strokeRect(-34, -78, 68, 156); g.beginPath(); g.moveTo(8, -50); g.lineTo(-14, 4); g.lineTo(6, 4); g.lineTo(-10, 54); g.lineTo(18, -6); g.lineTo(0, -6); g.lineTo(14, -50); g.fill(); }
    else if (art === 'city') { for (let i = 0; i < 7; i++) { const h = 40 + ((i * 37) % 90); g.fillRect(-84 + i * 24, 80 - h, 20, h); } g.beginPath(); g.arc(50, -60, 22, 0, TAU); g.stroke(); }
    else if (art === 'logo') { g.beginPath(); g.moveTo(-70, 60); g.lineTo(0, -80); g.lineTo(70, 60); g.lineTo(30, 60); g.lineTo(0, 0); g.lineTo(-30, 60); g.closePath(); g.fill(); }
    else if (art === 'fish') { g.beginPath(); g.ellipse(-10, 0, 66, 36, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(50, 0); g.lineTo(90, -36); g.lineTo(90, 36); g.closePath(); g.fill(); g.fillStyle = '#04080f'; g.beginPath(); g.arc(-46, -8, 7, 0, TAU); g.fill(); }
    else { g.beginPath(); g.moveTo(-80, 70); g.quadraticCurveTo(-70, -60, 0, -70); g.quadraticCurveTo(70, -60, 80, 70); g.stroke(); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-40 + i * 20, 20); g.lineTo(-34 + i * 20, 44); g.lineTo(-28 + i * 20, 20); g.fill(); } g.beginPath(); g.arc(-28, -20, 10, 0, TAU); g.arc(28, -20, 10, 0, TAU); g.fill(); }
    g.restore();
    g.fillStyle = '#ffffff'; g.font = 'bold 40px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = txt0.split(' '); const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [txt0];
    g.shadowColor = col; g.shadowBlur = 18; lines.forEach((l, i) => g.fillText(l, 350, 128 + (i - (lines.length - 1) / 2) * 50, 290));
    const t = new THREE.CanvasTexture(c); return t;
  }
  function buildFun(g) {
    const fun = R3A.fun = { boards: [], lasers: [], jets: [], boats: [], jetT: 6 };
    BILLBOARDS.forEach(([t, col, art], i) => { const phi = (-105 + i * 30 + (i % 2) * 6) * Math.PI / 180, R = 5000, w = 1000, h = 500;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: billboardTex(t, col, art), transparent: true, opacity: 0.95, fog: false, side: THREE.DoubleSide }));
      m.position.set(A3.cx + Math.sin(phi) * R, 700 + (i % 3) * 260, A3.cz - Math.cos(phi) * R); m.lookAt(A3.cx, 400, A3.cz); g.add(m); fun.boards.push({ m, ph: i * 1.7 }); });
    const lg = new THREE.CylinderGeometry(6, 70, 5200, 10, 1, true); lg.translate(0, 2600, 0); const uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    ['#ff2d6f', '#2df3ff', '#b05cff', '#7dff5a', '#ffb02d', '#2df3ff'].forEach((col, i) => { const phi = (-80 + i * 32) * Math.PI / 180, R = 6700; const b = new THREE.Mesh(lg, R3.beamMaterial(col, 0.22)); b.position.set(A3.cx + Math.sin(phi) * R, 900, A3.cz - Math.cos(phi) * R); g.add(b); fun.lasers.push({ b, ph: i * 1.3 }); });
    const jm = new THREE.MeshStandardMaterial({ color: 0x4a525e, metalness: 0.6, roughness: 0.4 }), jl = new THREE.MeshBasicMaterial({ color: 0xff4040 });
    for (let i = 0; i < 2; i++) { const j = new THREE.Group(), body = new THREE.Mesh(new THREE.ConeGeometry(10, 120, 8), jm); body.rotation.z = -Math.PI / 2; j.add(body);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(50, 3, 130), jm); wing.position.x = -8; j.add(wing); const tail = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 3), jm); tail.position.set(-50, 14, 0); j.add(tail);
      const l = new THREE.Mesh(new THREE.SphereGeometry(4, 6, 4), jl); l.position.set(-56, 30, 0); j.add(l); j.visible = false; g.add(j); fun.jets.push(j); }
    const bm = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.6 }), bm2 = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.6 });
    for (let i = 0; i < 4; i++) { const b = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(110, 22, 36), bm2); hull.position.y = 8; b.add(hull); const cab = new THREE.Mesh(new THREE.BoxGeometry(40, 26, 30), bm); cab.position.set(-14, 32, 0); b.add(cab); const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); lamp.position.set(20, 48, 0); b.add(lamp); g.add(b); fun.boats.push({ b, a: i * TAU / 4 + 0.4, r: 2250 + i * 160, sp: (i % 2 ? 1 : -1) * (0.05 + i * 0.01) }); }
  }
  function updateFun(dt, f) {
    const fun = R3A.fun; if (!fun) return; const t = World.t;
    for (const bd of fun.boards) { const fl = Math.sin(t * 2.3 + bd.ph) > -0.92 ? 1 : 0.2; bd.m.material.opacity = (0.82 + 0.14 * Math.sin(t * 7 + bd.ph)) * fl; bd.m.scale.y = 1 + Math.sin(t * 0.8 + bd.ph) * 0.015; }
    for (const L of fun.lasers) { L.b.rotation.z = Math.sin(t * 0.7 + L.ph) * 0.6; L.b.rotation.x = -0.35 + Math.sin(t * 0.5 + L.ph * 2) * 0.25; L.b.visible = !(R3.env && R3.env.sun); }
    for (const B of fun.boats) { B.a += B.sp * dt; const x = A3.cx + Math.cos(B.a) * B.r, z = A3.cz + Math.sin(B.a) * B.r; B.b.position.set(x, seaY3(x, z, t) - 4, z); B.b.rotation.set(Math.sin(t * 1.3 + B.r) * 0.06, -B.a + (B.sp > 0 ? -Math.PI / 2 : Math.PI / 2), Math.sin(t * 1.7 + B.r) * 0.05); if (chance(dt * 8)) FX3.splash(x - Math.cos(B.a) * 50, z - Math.sin(B.a) * 50, 2, 0.3); }
    fun.jetT -= dt;
    if (fun.jetT <= 0 && !fun.pass) { const a = rand(TAU), d = [Math.cos(a), Math.sin(a)]; fun.pass = { t: 0, a, d, y: rand(1300, 1700) }; fun.jetT = rand(14, 24); Sound.play('whoosh', 0.35); }
    if (fun.pass) { const P = fun.pass; P.t += dt; const L = 9000, s = -L / 2 + P.t * 1600;
      fun.jets.forEach((j, i) => { j.visible = true; const off = i * 160, x = A3.cx + P.d[0] * (s - off) - P.d[1] * i * 120, z = A3.cz + P.d[1] * (s - off) + P.d[0] * i * 120; j.position.set(x, P.y - i * 40, z); j.rotation.set(0, yawTo(P.d[0], P.d[1]), Math.sin(P.t * 2) * 0.1); if (chance(0.35)) FX3.puff(x - P.d[0] * 70, P.y - i * 40, z - P.d[1] * 70, 'rgba(232,238,246,0.55)', 9, 1.0); });
      if (s > L / 2 + 400) { fun.pass = null; fun.jets.forEach(j => j.visible = false); } }
    if (f && f.phase === 'won' && f.outT < 7 && chance(dt * 3)) { const phi = rand(-1.6, 1.6), R = rand(4200, 6200), x = A3.cx + Math.sin(phi) * R, z = A3.cz - Math.cos(phi) * R, y = rand(1100, 1900), col = pick(['#ff4fd8', '#5ff3ff', '#ffcf3a', '#7dff5a', '#ff7a2a', '#ffffff']);
      FX3.flash(x, y, z, 260, col, 0.5); FX3.sparks(x, y, z, 40, col, 30); if (chance(0.4)) Sound.play('boom', 0.25); }
  }
  // ---------- the arena's surroundings (built once) ----------
  function buildArena() {
    const g = new THREE.Group(); g.visible = false; R3.scene.add(g); R3A.group = g;
    const sg = new THREE.PlaneGeometry(30000, 30000, 300, 300); sg.rotateX(-Math.PI / 2); sg.translate(A3.cx, 0, A3.cz); R3A.seaGeo = sg;
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const rnd = mulberry32(91), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const place = (inst, i, x, y, z, w, h, d, yaw) => { e.set(0, yaw, 0); q.setFromEuler(e); v.set(x, y, z); sc.set(w, h, d); m4.compose(v, q, sc); inst.setMatrixAt(i, m4); };
    // the city skyline wraps around three sides of the bay (silhouettes with lit windows)
    const city = R3A.city = new THREE.Group(); g.add(city);
    const N = 400, bld = new THREE.InstancedMesh(box, R3.cityMat, N); city.add(bld);
    const wins = [], wcol = [], tops = [];
    for (let i = 0; i < N; i++) {
      const row = i % 3, phi = (-128 + rnd() * 256) * Math.PI / 180, R = 6600 + row * 950 + rnd() * 650;
      const w = 160 + rnd() * 330, h = 110 + Math.pow(rnd(), 1.7) * (row === 0 ? 900 : 1350), d = 140 + rnd() * 240;
      const x = A3.cx + Math.sin(phi) * R, z = A3.cz - Math.cos(phi) * R; place(bld, i, x, 30, z, w, h, d, -phi);
      const n = [-Math.sin(phi), Math.cos(phi)], t = [Math.cos(phi), Math.sin(phi)];
      for (let wy = 60; wy < h - 20; wy += 38) for (let wx = -w / 2 + 16; wx < w / 2 - 12; wx += 34) if (rnd() < 0.28) { wins.push(x + n[0] * (d / 2 + 2) + t[0] * wx, 30 + wy, z + n[1] * (d / 2 + 2) + t[1] * wx); const warm = rnd() < 0.72; wcol.push(warm ? 1 : 0.55, warm ? 0.78 + rnd() * 0.15 : 0.86, warm ? 0.45 : 1); }
      if (h > 700 && rnd() < 0.6) tops.push(x, 30 + h + 10, z);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wins, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wcol, 3));
    city.add(new THREE.Points(wg, R3.winMat));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(tops, 3));
    R3A.redLights = new THREE.Points(lg, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, color: 0xff3030, transparent: true, fog: false })); city.add(R3A.redLights);
    const neonCols = [0xff2d6f, 0x2df3ff, 0xffb02d, 0x9b5cff];
    for (let i = 0; i < 34; i++) { const phi = (-120 + rnd() * 240) * Math.PI / 180, R = 6540; const nm = new THREE.Mesh(new THREE.BoxGeometry(14, 60 + rnd() * 90, 6), new THREE.MeshBasicMaterial({ color: neonCols[i % 4], fog: false })); nm.position.set(A3.cx + Math.sin(phi) * R, 160 + rnd() * 420, A3.cz - Math.cos(phi) * R); nm.rotation.y = -phi; city.add(nm); }
    // harbor docks closer in: piers, stacked containers, warehouses, gantry cranes, dock lamps
    const HN = 520, dock = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.25 }), HN); g.add(dock);
    let k = 0; const tc = new THREE.Color(), lamps = [], blinks = [];
    const add = (x, y, z, w, h, d, yaw, col) => { if (k >= HN) return; place(dock, k, x, y, z, w, h, d, yaw); dock.setColorAt(k, tc.set(col)); k++; };
    for (let deg = -104; deg <= 104; deg += 7.5) {
      const phi = (deg + rand(-2, 2)) * Math.PI / 180, R = 2950 + rnd() * 450, x = A3.cx + Math.sin(phi) * R, z = A3.cz - Math.cos(phi) * R, yaw = -phi;
      const t = [Math.cos(phi), Math.sin(phi)], n = [-Math.sin(phi), Math.cos(phi)];
      add(x, 15, z, 430, 55, 190, yaw, '#2b3038');
      for (let j = 0; j < 4; j++) if (rnd() < 0.75) { const off = -150 + j * 100, hh = 1 + Math.floor(rnd() * 3); for (let s = 0; s < hh; s++) add(x + t[0] * off + n[0] * rand(-40, 40), 70 + s * 50, z + t[1] * off + n[1] * rand(-40, 40), 90, 48, 46, yaw + (rnd() < 0.3 ? Math.PI / 2 : 0), pick(BOX_COLS)); }
      if (rnd() < 0.25) add(x - n[0] * 40, 70, z - n[1] * 40, 300, 170 + rnd() * 60, 150, yaw, '#4a525e');
      if (rnd() < 0.22) { for (const s of [-1, 1]) add(x + t[0] * s * 110, 70, z + t[1] * s * 110, 16, 360, 16, yaw, '#b8352b'); add(x, 430, z, 260, 22, 26, yaw, '#b8352b'); add(x + n[0] * 230, 445, z + n[1] * 230, 26, 18, 520, yaw, '#d9d4c8'); blinks.push(x + n[0] * 480, 470, z + n[1] * 480); }
      lamps.push(x + n[0] * 80, 125, z + n[1] * 80);
    }
    dock.count = k; dock.instanceMatrix.needsUpdate = true; if (dock.instanceColor) dock.instanceColor.needsUpdate = true;
    const lpg = new THREE.BufferGeometry(); lpg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
    g.add(new THREE.Points(lpg, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, color: 0xffd890, transparent: true, opacity: 0.95 })));
    const bkg = new THREE.BufferGeometry(); bkg.setAttribute('position', new THREE.Float32BufferAttribute(blinks, 3));
    R3A.craneLights = new THREE.Points(bkg, new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xff3b3b, transparent: true })); g.add(R3A.craneLights);
    // buoys mark the edge of the arena
    const BN = 36, buoy = new THREE.InstancedMesh(new THREE.CylinderGeometry(14, 18, 60, 10), new THREE.MeshStandardMaterial({ color: 0xd23a2a, roughness: 0.6 }), BN); g.add(buoy); R3A.buoys = buoy;
    const bl = []; for (let i = 0; i < BN; i++) bl.push(0, 0, 0);
    const blg = new THREE.BufferGeometry(); blg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3));
    R3A.buoyLights = new THREE.Points(blg, new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, color: 0xff4a3a, transparent: true })); R3A.buoyLights.frustumCulled = false; g.add(R3A.buoyLights);
    buildFun(g);
    R3A.built = true;
  }
  function updateArena(dt) {
    const t = World.t, m4 = R3A._m4 || (R3A._m4 = new THREE.Matrix4()), BN = R3A.buoys.count, pa = R3A.buoyLights.geometry.attributes.position, R = A3.R + 90;
    for (let i = 0; i < BN; i++) { const a = i / BN * TAU, x = A3.cx + Math.cos(a) * R, z = A3.cz + Math.sin(a) * R, y = seaY3(x, z, t) - 12; m4.makeRotationZ(Math.sin(t * 1.3 + i) * 0.12); m4.setPosition(x, y + 20, z); R3A.buoys.setMatrixAt(i, m4); pa.setXYZ(i, x, y + 62, z); }
    R3A.buoys.instanceMatrix.needsUpdate = true; pa.needsUpdate = true;
    R3A.buoyLights.material.opacity = Math.sin(t * 3) > 0 ? 1 : 0.25; R3A.redLights.material.opacity = Math.sin(t * 4) > 0.4 ? 1 : 0.15; R3A.craneLights.material.opacity = Math.sin(t * 2.5) > 0 ? 1 : 0.2;
    R3A.city.visible = !!(R3.env && R3.env.city > 0.1);
  }
  // ---------- the chase camera ----------
  function cameraWant(f) {
    const M = f.mech, K = f.kaiju, big = K.def.height * K.scale;
    const behind = (yaw, dist, h, side, lookF, lookH) => { const fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)]; return { px: M.x - fw[0] * dist + r[0] * side, py: Math.max(M.y, 0) + h, pz: M.z - fw[1] * dist + r[1] * side, lx: M.x + fw[0] * lookF + r[0] * side * 0.2, ly: lookH, lz: M.z + fw[1] * lookF + r[1] * side * 0.2 }; };
    const orbit = (cx, cy, cz, a, dist, h, k) => ({ px: cx + Math.cos(a) * dist, py: h, pz: cz - Math.sin(a) * dist, lx: cx, ly: cy, lz: cz, k });
    if (f.phase === 'intro' && f.it < 1.75) { const fw = a3f(f.camYaw), r = [Math.sin(f.camYaw), Math.cos(f.camYaw)]; return { px: M.x - fw[0] * 760 + r[0] * 420, py: 150, pz: M.z - fw[1] * 760 + r[1] * 420, lx: M.x, ly: M.y + 220, lz: M.z, k: 5 }; }
    if (f.phase === 'intro' || K.state === 'emerge') { const yaw = yawTo(K.x - M.x, K.z - M.z), fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)]; return { px: M.x - fw[0] * 560 + r[0] * 300, py: 270, pz: M.z - fw[1] * 560 + r[1] * 300, lx: K.x, ly: 280 + K.y * 0.35 + big * 0.2, lz: K.z, k: 1.8 }; }
    if (f.finisher) { const cx = (M.x + K.x) / 2, cz = (M.z + K.z) / 2, a = yawTo(K.x - M.x, K.z - M.z) + Math.PI / 2 + Game.t * 0.5; return orbit(cx, 250 + Math.max(K.y, 0) * 0.6, cz, a, 950 + big * 0.5, 230, 3); }
    if (f.ult) { const cx = (M.x + K.x) / 2, cz = (M.z + K.z) / 2, a = yawTo(K.x - M.x, K.z - M.z) + Math.PI / 2 * f.ult.side + f.ult.t * 0.4; return orbit(cx, 230 + Math.max(M.y, 0) * 0.4, cz, a, 760 + big * 0.6, 300, 3.5); }
    if (f.phase === 'won' && f.outT > 2.2) return orbit(M.x, 230, M.z, f.camYaw + Math.PI * 0.85 + (f.outT - 2.2) * 0.18, 860, 280, 1.6);
    if (f.phase === 'won' || f.koT > 0) return orbit(K.x, 200 + big * 0.25, K.z, f.camYaw + Math.PI * 0.75 - f.outT * 0.12, 1150 + big * 0.7, 360, 2);
    if (f.phase === 'lost') { const w = behind(f.camYaw + 0.8, 1150, 620, 0, 0, 160); w.k = 1.4; return w; }
    const d = Math.hypot(K.x - M.x, K.z - M.z), fly = Math.max(0, K.y);
    const w = behind(f.camYaw, clamp(690 + d * 0.22 + big * 0.35, 750, 1170), 258 + big * 0.38 + fly * 0.4, 255, Math.min(d * 0.45, 700), 205 + big * 0.28 + fly * 0.55); w.k = 7; return w;
  }
  function updateCamera(f, rdt) {
    const w = (window.TB && TB.cam) || cameraWant(f), v = f.view || (f.view = Object.assign({}, w)), k = w.k || 5; // TB.cam = test camera override
    for (const key of ['px', 'py', 'pz', 'lx', 'ly', 'lz']) v[key] = damp(v[key], w[key], k, rdt);
    const cam = R3.cam, dx = v.lx - v.px, dz = v.lz - v.pz, L = Math.hypot(dx, dz) || 1, rx = -dz / L, rz = dx / L;
    cam.position.set(v.px + rx * Cam.sx * 1.4, Math.max(95, v.py - Cam.sy * 1.4), v.pz + rz * Cam.sx * 1.4);
    cam.lookAt(v.lx + rx * Cam.sx * 0.5, v.ly - Cam.sy * 0.5, v.lz + rz * Cam.sx * 0.5);
    R3.view.x = v.lx; R3.view.y = v.ly;
  }
  // ---------- per-frame drawing of fight objects ----------
  function propObj(pr) {
    return R3W.obj(pr, () => { const outer = new THREE.Group(), tip = new THREE.Group(), inner = new THREE.Group(); outer.add(tip); tip.add(inner); R3W.PROPS3[pr.kind](inner); inner.scale.setScalar(1.12); inner.traverse(o => { if (o.isMesh && !(o.material && o.material.blending === THREE.AdditiveBlending)) { o.castShadow = true; o.receiveShadow = true; } }); outer.userData = { tip, inner, f: 0 }; return outer; });
  }
  function fadeProp(g, target, dt) { // scenery between the camera and the robot turns see-through
    const u = g.userData; if (u.alpha === undefined) u.alpha = 1;
    u.alpha = damp(u.alpha, target, 8, dt); if (Math.abs(u.alpha - (u.lastA === undefined ? 1 : u.lastA)) < 0.01) return; u.lastA = u.alpha;
    if (!u.mats) { u.mats = []; g.traverse(o => { if (o.material && !o.material.isShaderMaterial && !u.mats.includes(o.material)) u.mats.push(o.material); }); for (const m of u.mats) { m.userData.op = m.opacity; m.userData.tr = m.transparent; } }
    const see = u.alpha < 0.98; for (const m of u.mats) { const tr = see || m.userData.tr; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m.userData.op * u.alpha; m.depthWrite = !see; }
  }
  function drawProps(f, dt) {
    const v = f.view, M = f.mech;
    for (const pr of f.props) {
      const g = propObj(pr), u = g.userData, sh = Math.sin(Game.t * 60) * pr.shake * 8;
      if (v) { const tall = PROP_TALL[pr.kind], dc = Math.hypot(pr.x - v.px, pr.z - v.pz), block = segDist(pr.x, pr.z, v.px, v.pz, M.x, M.z) < pr.r + (tall ? 200 : 140) || dc < pr.r + (tall ? 560 : 300); fadeProp(g, block && !pr.broken ? (tall ? 0.1 : 0.16) : 1, dt); if (tall && !pr.broken && dc < pr.r + 280) g.visible = false; } // never film from inside a tower
      g.position.set(pr.x + sh, -30 - pr.fall * 70, pr.z); g.rotation.set(0, pr.fdir, 0);
      u.tip.rotation.set(0, 0, -easeIn(pr.fall) * 1.35); u.inner.rotation.set(0, pr.yaw - pr.fdir, 0);
      const iu = u.inner.userData; if (iu.blink) iu.blink.visible = Math.sin(Game.t * 4 + pr.x) > 0; if (iu.flame) { iu.flame.visible = !pr.broken; iu.flame.scale.y = 0.8 + Math.random() * 0.4; } if (iu.spin) { iu.spin.visible = !pr.broken; iu.spin.rotation.y = Game.t * 1.4; }
    }
  }
  function drawItems(f) {
    const t = World.t;
    for (const it of f.items) {
      if (it.state === 'held' || it.state === 'gone' || it.state === 'thrown') continue;
      const g = R3W.obj(it, () => { const o = new THREE.Group(), m = R3M.buildItem(it); m.position.set(-it.len / 2, 0, 0); o.add(m); return o; });
      const fl = it.state === 'float', y = fl ? seaY3(it.x, it.z, t) - (it.kind === 'ship' ? 30 : 22) + Math.sin(t * 1.6 + it.ph) * 3 : it.y;
      g.position.set(it.x, y, it.z); g.rotation.set(fl ? Math.sin(t * 1.1 + it.ph) * 0.04 : 0, it.yaw, fl ? Math.sin(t * 0.9 + it.ph) * 0.03 : 0);
    }
  }
  function drawProjs(f) {
    const v = R3A._v || (R3A._v = new THREE.Vector3());
    for (const p of f.projs) {
      if (p.delay > 0) continue;
      if (p.kind === 'lance') {
        const g = R3W.obj(p, () => R3W.PROJ3.lance(p)), L = Math.max(1, p.len);
        g.position.set(p.x0, p.y0, p.z0); g.scale.set(1, L, 1); v.set(p.dx, p.dy, p.dz); g.quaternion.setFromUnitVectors(R3A.UP || (R3A.UP = new THREE.Vector3(0, 1, 0)), v.normalize());
        g.children.forEach(c => { if (c.material && c.material.opacity !== undefined) c.material.opacity = Math.min(1, p.life * 3); }); continue;
      }
      const mk = R3W.PROJ3[p.kind]; if (!mk) continue;
      const g = R3W.obj(p, () => mk(p));
      g.position.set(p.x, p.kind === 'thrown' ? p.y - 20 : p.y, p.z);
      if (p.kind === 'thrown') { g.rotation.set(0, p.yaw, -p.rot); }
      else if (p.kind === 'crawler') { g.rotation.set(0, p.yaw || 0, 0); g.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(Game.t * 20 + i) * 0.4); }
      else { const hl = Math.hypot(p.vx, p.vz); g.rotation.set(0, yawTo(p.vx, p.vz), Math.atan2(p.vy, hl || 1)); }
    }
  }
  function drawHazards(f) {
    for (const h of f.hazards) {
      if (!h.fired) { const g = R3W.obj(h, decalMesh); setDecal(g, { s: 'circle', x: h.x, z: h.z, r: h.r }, h.kind === 'strike' ? '#7ff6ff' : '#ff3344', h.t / h.warn); continue; }
      const g = R3W.obj(h.fx || (h.fx = {}), () => { const o = new THREE.Group();
        if (h.kind === 'strike') { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3)); const bl = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: 0xe0ffff, transparent: true, fog: false })); bl.frustumCulled = false; o.add(bl); o.userData.bolt = bl;
          const a = bg.attributes.position; let x = rand(-60, 60), z = rand(-60, 60); for (let i = 0; i < 18; i++) { a.setXYZ(i, x, 1700 - i * 96, z); x += rand(-45, 45); z += rand(-45, 45); } a.setXYZ(17, 0, 60, 0); a.needsUpdate = true; const core = R3M.mesh(R3W.SPH, R3W.ADD(0xbfffff, 0.8)); core.scale.set(70, 30, 70); core.position.y = 70; o.add(core); o.userData.core = core; }
        if (h.kind === 'tentacle') { o.userData.tent = []; for (let i = 0; i < 12; i++) { const s = R3M.mesh(R3W.SPH, R3M.STD(0x15202f, 0.2, 0.6)); o.add(s); o.userData.tent.push(s); } }
        return o; });
      g.position.set(h.x, 0, h.z); const u = g.userData;
      if (u.bolt) { const vis = h.ft < 0.32; u.bolt.visible = u.core.visible = vis; u.bolt.material.opacity = 1 - h.ft / 0.32; u.core.material.opacity = 0.8 * (1 - h.ft / 0.32); }
      if (u.tent) { const s = Math.sin(clamp(h.ft / 0.7, 0, 1) * Math.PI); u.tent.forEach((m, i) => { const t = i / 11, r = 36 * (1 - t) + 6; m.position.set(Math.sin(Game.t * 6 + i * 0.6) * 24 * t, 20 + t * 380 * s, Math.cos(Game.t * 5 + i * 0.5) * 18 * t); m.scale.setScalar(r); }); }
    }
  }
  function drawWaves(f) {
    for (const w of f.waves) {
      if (w.delay > 0) continue;
      const g = R3W.obj(w, () => { const o = new THREE.Group(); const ring = R3M.mesh(new THREE.TorusGeometry(1, 0.02, 8, 96), new THREE.MeshStandardMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.8, roughness: 0.2, emissive: 0x203040 })); ring.rotation.x = Math.PI / 2; o.add(ring); o.userData.ring = ring; o.userData.dec = decalMesh(); o.add(o.userData.dec); return o; });
      const u = g.userData, a = 1 - w.r / w.rMax; g.position.set(0, 0, 0);
      u.ring.position.set(w.x, 68, w.z); u.ring.scale.set(w.r, w.r, 1300); u.ring.material.opacity = 0.85 * a;
      setDecal(u.dec, { s: 'ring', x: w.x, z: w.z, r: w.r, w: w.w }, w.dmg > 0 ? '#ff3344' : '#bfe0ff', 0.6 * a);
    }
  }
  function drawBeam(f) {
    const b = f.beam3; if (!b) return; const M = f.mech;
    const g = R3W.obj('beam3', () => { const o = new THREE.Group(); const glow = R3M.mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), R3W.ADD(0x3a8bff, 0.7)); glow.geometry.translate(0, 0.5, 0); o.add(glow); const core = R3M.mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 1, true), R3M.GLOW(0xe8f4ff)); core.geometry.translate(0, 0.5, 0); o.add(core); o.userData = { glow, core }; return o; });
    const md = Math.max(200, Math.hypot(M.x - b.x, M.z - b.z)), pitch = Math.atan2(b.y - 210, md), L = Math.min(b.len, (b.y - 62) / Math.max(0.05, Math.sin(pitch)));
    const f3 = a3f(b.yaw), dir = R3A._bd || (R3A._bd = new THREE.Vector3()); dir.set(f3[0] * Math.cos(pitch), -Math.sin(pitch), f3[1] * Math.cos(pitch));
    g.position.set(b.x, b.y, b.z); g.quaternion.setFromUnitVectors(R3A.UP || (R3A.UP = new THREE.Vector3(0, 1, 0)), dir); const w = b.w * 0.55 + Math.sin(Game.t * 50) * 5;
    g.userData.glow.scale.set(w, L, w); g.userData.core.scale.set(w * 0.45, L, w * 0.45);
    const ex = b.x + dir.x * L, ez = b.z + dir.z * L; if (chance(0.7)) { FX3.splash(ex, ez, 3, 0.8); FX3.puff(ex, 80, ez, '#9fd0ff', 30, 0.3); } R3.flashAt3(b.x, b.y, b.z, '#9fd0ff', 1.2);
  }
  function drawDecals(f) {
    for (const d of f.decals) { const a = d.fn(d.K); const g = R3W.obj(d, decalMesh); setDecal(g, a, d.col, d.t / d.dur); }
    for (const m of f.marks) { const g = R3W.obj(m, decalMesh); setDecal(g, { s: 'circle', x: m.x, z: m.z, r: m.r }, m.col, m.t / m.life); }
  }
  function drawHeli(h) {
    const g = R3W.obj(h, () => { const o = new THREE.Group(), bm = R3M.STD(0x20262f, 0.5, 0.5), m = R3M.mesh; const b = m(R3W.SPH, bm); b.scale.set(50, 19, 22); o.add(b); o.add(m(new THREE.BoxGeometry(76, 9, 9), bm, -82, 0, 0)); o.add(m(new THREE.BoxGeometry(9, 26, 4), bm, -120, 12, 0)); const gl = m(R3W.SPH, R3M.STD(0xa0dcff, 0.1, 0.1), 24, 2, 0); gl.scale.set(17, 10, 14); o.add(gl);
      const rot = m(new THREE.BoxGeometry(200, 2, 8), new THREE.MeshBasicMaterial({ color: 0x2a3038, transparent: true, opacity: 0.55 })); rot.position.y = 26; o.add(rot); o.userData.rot = rot;
      const lt = m(R3W.SPH, R3M.GLOW(0xff3b3b), -120, 26, 0); lt.scale.setScalar(5); o.add(lt); o.userData.blink = lt;
      const cab = new THREE.BufferGeometry(); cab.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); const cl = new THREE.LineSegments(cab, new THREE.LineBasicMaterial({ color: 0x0b0e12 })); cl.frustumCulled = false; o.add(cl); o.userData.cables = cl; return o; });
    g.position.set(h.x, h.y, h.z); g.rotation.set(0, h.yaw, 0); g.userData.rot.rotation.y += 0.9; g.userData.blink.visible = Math.sin(Game.t * 8) > 0;
    const c = g.userData.cables, a = c.geometry.attributes.position; c.visible = h.item.state === 'carried';
    if (c.visible) { const dy = h.y - h.item.y - 50; a.setXYZ(0, -12, -14, -10); a.setXYZ(1, 0, -dy, -h.item.len * 0.35); a.setXYZ(2, 12, -14, 10); a.setXYZ(3, 0, -dy, h.item.len * 0.35); a.needsUpdate = true; }
  }
  R3A = {
    built: false, on: false,
    setArena(on) {
      if (on && !this.built) buildArena();
      if (!this.group) return;
      this.group.visible = on; this.on = on;
      if (!this.seaGeo2) this.seaGeo2 = R3.sea.geometry;
      R3.sea.geometry = on ? this.seaGeo : this.seaGeo2; R3.seaMat.uniforms.uMode.value = on ? 1 : 0; R3.seaMat.uniforms.uC.value.set(A3.cx, A3.cz);
      if (on) R3.city.visible = false; else if (R3.env) R3.city.visible = R3.env.city > 0.1;
      R3.setFov(on ? 52 : 36); if (!on) { R3.seaMat.uniforms.uSpec.value = 1.1; if (R3.env) R3.setEnv(World.envName); }
    },
    render(f) {
      const W3 = R3W; W3.begin(); if (R3.mode !== 'arena') W3.setMode('arena'); if (!R3.warmed) W3.warm();
      const now = performance.now(), rdt = Math.min(0.05, (now - (R3.lastT || now)) / 1000); R3.lastT = now;
      const M = f.mech, K = f.kaiju;
      W3.own(M, R3M.sync(M).root);
      if (K.state !== 'hidden') W3.own(K, R3K.sync(K).root);
      drawProps(f, rdt); drawItems(f); drawProjs(f); drawHazards(f); drawWaves(f); drawBeam(f); drawDecals(f);
      if (f.supply && f.supply.heli) drawHeli(f.supply.heli);
      if (f.pods) for (const p of f.pods) { const g = W3.obj(p, () => { const o = new THREE.Group(); const a = R3M.mesh(R3W.SPH, R3M.STD(0xdde3ea, 0.4, 0.3)); a.scale.setScalar(13); o.add(a); const b = R3M.mesh(R3W.SPH, R3W.ADD(0xffb347, 0.7)); b.scale.setScalar(28); o.add(b); return o; }); g.position.set(p.x, p.y, p.z); }
      const t = World.t, foam = (i, x, z, w, on) => { const fm = R3.foam[i]; fm.visible = on; if (!on) return; const s = w * (1 + Math.sin(t * 3 + i) * 0.06); fm.position.set(x, seaY3(x, z, t) + 2, z); fm.scale.set(s, s, 1); fm.material.opacity = 0.35 + 0.1 * Math.sin(t * 4 + i); };
      foam(0, M.x, M.z, 75 * MECHS[M.id].scale, M.y < 40 && M.state !== 'ko'); foam(1, K.x, K.z, K.rad * 1.05, K.state !== 'hidden' && Math.abs(K.y) < 140);
      for (let i = 2; i < R3.foam.length; i++) R3.foam[i].visible = false;
      const kc = K.state === 'hidden' ? { x: M.x, y: 250, z: M.z } : K.aimPoint(); R3.focusSpots3(kc.x, kc.y, kc.z);
      const bc = R3.parseCol(K.def.blood); R3.seaMat.uniforms.uGlowPos.value.set(K.x, 0, K.z); R3.seaMat.uniforms.uGlowCol.value.setRGB(bc[0] * 0.08, bc[1] * 0.08, bc[2] * 0.08);
      const env = R3.env || ENVS.harbor, sd = R3.skyMat.uniforms.uSunDir.value; sd.set(env.sun ? 0.2 : 0.35, env.sun ? 0.06 : 0.12, -1).normalize(); R3.seaMat.uniforms.uLight.value.copy(sd); R3.seaMat.uniforms.uSpec.value = 0.45; R3.skyMat.uniforms.uSun.value = env.sun ? 1.1 : 0.2;
      updateCamera(f, rdt); W3.sweep();
      { // key light + shadows: high above, off to one side of the camera, framing both fighters
        const cam = R3.cam.position, ang = Math.atan2(cam.z - f.view.lz, cam.x - f.view.lx) + 0.75, dd = Math.hypot(K.x - M.x, K.z - M.z);
        R3.shadowAt((M.x + K.x) / 2, 160, (M.z + K.z) / 2, clamp(dd / 2 + K.def.height * (K.scale || 1) * 0.9 + 380, 800, 1800), Math.cos(ang), 1.35, Math.sin(ang));
      }
      R3.updateEnv(rdt); R3.rainMat.uniforms.uCenter.value.set(f.view.lx, f.view.ly + 200, f.view.lz - 100); updateArena(rdt); updateFun(rdt, f);
      R3.updateParticles3(P3);
      if (R3.composer) R3.composer.render(); else R3.r.render(R3.scene, R3.cam);
    },
  };
})();
// ---------- radar + the 3D fight screen ----------
function drawRadar(f) {
  const M = f.mech, K = f.kaiju, cx = W - 98, cy = 156, R = 72, sc = R / 2300, fw = a3f(f.camYaw), rt = [Math.sin(f.camYaw), Math.cos(f.camYaw)];
  const P = (x, z) => { const dx = x - M.x, dz = z - M.z; return [cx + (dx * rt[0] + dz * rt[1]) * sc, cy - (dx * fw[0] + dz * fw[1]) * sc]; };
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = 'rgba(4,14,22,0.62)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,240,255,0.55)'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
  ctx.strokeStyle = 'rgba(120,240,255,0.12)'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  const [bx, by] = P(A3.cx, A3.cz); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,90,90,0.7)'; ctx.beginPath(); ctx.arc(bx, by, A3.R * sc, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  for (const pr of f.props) if (!pr.broken) { const [x, y] = P(pr.x, pr.z); ctx.fillStyle = '#6a7684'; ctx.beginPath(); ctx.arc(x, y, Math.max(3, pr.r * sc), 0, TAU); ctx.fill(); }
  for (const it of f.items) if (it.state === 'float' || it.state === 'carried' || it.state === 'fall') { const [x, y] = P(it.x, it.z); ctx.fillStyle = '#ffd23a'; ctx.fillRect(x - 3, y - 3, 6, 6); }
  for (const h of f.hazards) if (!h.fired) { const [x, y] = P(h.x, h.z); ctx.strokeStyle = '#ff4455'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, Math.max(3, h.r * sc), 0, TAU); ctx.stroke(); }
  for (const p of f.projs) if (p.own === 'kaiju' && !(p.delay > 0)) { const [x, y] = P(p.x, p.z); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  if (K.state !== 'hidden' && K.state !== 'dead') { const [x, y] = P(K.x, K.z), kf = a3f(K.yaw), ax = kf[0] * rt[0] + kf[1] * rt[1], ay = -(kf[0] * fw[0] + kf[1] * fw[1]); ctx.fillStyle = K.y < -100 ? 'rgba(255,60,80,0.45)' : '#ff3c50'; ctx.beginPath(); ctx.arc(x, y, Math.max(5, K.rad * sc), 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ax * 12, y + ay * 12); ctx.stroke(); }
  ctx.fillStyle = M.cols.glow; ctx.beginPath(); const mf = a3f(M.yaw), mx = mf[0] * rt[0] + mf[1] * rt[1], my = -(mf[0] * fw[0] + mf[1] * fw[1]); ctx.moveTo(cx + mx * 9, cy + my * 9); ctx.lineTo(cx - my * 5 - mx * 5, cy + mx * 5 - my * 5); ctx.lineTo(cx + my * 5 - mx * 5, cy - mx * 5 - my * 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  txt('RADAR', cx, cy + R + 12, 10, '#7fb', 'center', FONT_M, 0.7, 3);
}
function drawFight3(f) {
  ctx.clearRect(0, 0, W, H);
  R3A.render(f);
  Cam.screen();
  for (const p of f.pops) { const q = R3.project3(p.x, p.y, p.z); if (!q.behind) txt(p.t, q.x, q.y, p.size, p.col, 'center', FONT_D, Math.min(1, p.life * 2.5)); }
  const M = f.mech;
  if (f.phase === 'fight' && M.free && !M.held) {
    let best = null, bd = 200; for (const it of f.items) if (it.state === 'float') { const d = itemDist3(it, M.x, M.z) - M.rad; if (d < bd) { bd = d; best = it; } }
    if (best) { const q = R3.project3(best.x, 250, best.z); if (!q.behind) txtGlow((Input.padOn ? '{^} D-PAD UP' : Input.touchMode ? 'TAP GRAB' : 'PRESS E') + ' — GRAB ' + best.name, q.x, q.y, 22, '#fff', '#ffd23a', 'center', FONT_D, 0.7 + 0.3 * Math.sin(Game.t * 8), 2); }
  }
  R3W.vignette();
  if (f.phase === 'fight') drawRadar(f);
  drawFightOverlay(f);
}
