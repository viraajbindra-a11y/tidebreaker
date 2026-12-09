// ===================== 21 A3 RENDER: the 3D arena — city ring, docks, buoys, warnings, chase camera, radar =====================
var R3A = null;
// ---------- the weight of a giant robot, felt through the camera ----------
// Footfalls, landings and big hits push the camera on damped springs (a quick dip and a little roll that settle with a small
// overshoot) and the gait sways it slowly. In the cockpit the pilot's seat bobs and jolts, the dashboard rattles and the gauntlets
// swing a beat behind. SCREEN SHAKE (More Options) scales all of it: FULL / REDUCED / OFF. Everything here is local to this
// screen: the sim calls footfall()/slam() for its own robot, the rest is noticed by watching the robot you pilot (hull, combo,
// height, pose), so an online friend's screen gets the same feel. Cutscenes, photo mode and a monster's grip switch it off.
const CAMRIG = {
  S: { y: [0, 0, 16, 0.38], roll: [0, 0, 12, 0.35], push: [0, 0, 9, 0.55], pitch: [0, 0, 14, 0.45], fy: [0, 0, 27, 0.3], hy: [0, 0, 13, 0.27] }, // [value, velocity, omega, zeta]
  walkK: 0, swayV: 0, o: null, off: { y: 0, ly: 0, side: 0, lside: 0, push: 0, roll: 0, fy: 0, hy: 0, live: false },
  mul() { const l = typeof shakeLv === 'function' ? shakeLv() : 2; return l >= 2 ? 1 : l === 1 ? 0.5 : 0; },
  kick(key, v) { this.S[key][1] += v; },
  footfall(side, k) { this.kick('y', -185 * k); this.kick('roll', -0.12 * side * k); this.kick('pitch', 0.05 * k); this.kick('fy', 200 * k); this.kick('hy', 170 * k); }, // a foot lands (k ~0.4-1.5: weight x speed)
  slam(k) { this.kick('y', -260 * k); this.kick('pitch', 0.1 * k); this.kick('fy', 300 * k); this.kick('hy', 260 * k); },                              // its own fists or blade slamming the sea
  land(k) { this.kick('y', -420 * k); this.kick('pitch', 0.14 * k); this.kick('roll', rand(-0.1, 0.1) * k); this.kick('fy', 420 * k); this.kick('hy', 420 * k); }, // touching down after a drop or a jump
  hit(k) { this.kick('push', -260 * k); this.kick('y', -140 * k); this.kick('roll', (chance(0.5) ? 1 : -1) * 0.16 * k); this.kick('pitch', -0.1 * k); this.kick('fy', -220 * k); this.kick('hy', 300 * k); }, // a blow knocks the robot back
  dealt(k) { this.kick('push', 110 * k); this.kick('y', -60 * k); this.kick('pitch', 0.05 * k); this.kick('fy', 120 * k); this.kick('hy', -160 * k); },   // the weight of your own blow landing
  HEAVY: { rocket: 1.5, hammer: 1.4, kick: 1.2, counter: 1.4, dashstrike: 1.3, upper: 1.1, swing3: 1.3 },
  step(rdt) { const n = Math.max(1, Math.ceil(rdt / 0.012)), h = rdt / n; for (const key in this.S) { const s = this.S[key], w = s[2], z = s[3]; for (let i = 0; i < n; i++) { s[1] += (-w * w * s[0] - 2 * z * w * s[1]) * h; s[0] += s[1] * h; } } },
  reset() { for (const key in this.S) { this.S[key][0] = 0; this.S[key][1] = 0; } this.walkK = 0; this.swayV = 0; this.o = null; },
  observe(M, live, rdt) { // notice what happened to the robot you pilot since the last frame
    const o = this.o && this.o.M === M ? this.o : (this.o = { M, hp: M.hp, chain: M.chain || 0, y: M.y, st: M.state, stT: M.st, air: 0, s: 0, ds: 0, arm: true });
    if (live) {
      const dh = o.hp - M.hp; if (dh > 0.4 && M.hp > 0) this.hit(clamp(dh / 12, 0.35, 1.5) * (M.state === 'down' ? 1.35 : M.state === 'block' ? 0.45 : 1));
      if ((M.chain || 0) > o.chain) this.dealt(this.HEAVY[M.state] || 0.6);
      if (M.y > 50) o.air = Math.max(o.air, M.y); else if (o.air > 50 && M.y <= 12) { this.land(Math.min(1.6, clamp(Math.sqrt(o.air / 400), 0.6, 1.5) * (M.wt || 1))); o.air = 0; }
      if (o.st === M.state && ((M.state === 'down' && o.stT < 0.32 && M.st >= 0.32) || (M.state === 'ko' && o.stT < 0.75 && M.st >= 0.75))) this.land((M.state === 'ko' ? 0.8 : 0.55) * (M.wt || 1)); // the body hits the water
    }
    // an online friend's own robot has no walk cycle on this screen: its phase is read back out of the mirrored pose
    // (thighs swing with sin, the lifted knee shows the cos), and a footfall is a peak of the thigh swing
    const p = M.pose, s = M.mirror ? (p.hN - p.hF - 0.36) / 0.84 : 0, ph = M.mirror ? Math.atan2(s, ((p.kN - 0.3) - (p.kF - 0.24)) / 0.5) : M.walkPh || 0;
    if (live && M.mirror && M.state === 'walk') {
      const ds = s - o.s; o.dir = damp(o.dir || 1, wrapA(ph - (o.ph === undefined ? ph : o.ph)) < 0 ? -1 : 1, 6, rdt); // walking backwards the far foot lands on the near thigh's peak
      if (o.arm && Math.abs(s) > 0.38 && ds * s < 0 && o.ds * s > 0) { this.footfall((s > 0 ? 1 : -1) * (o.dir < 0 ? -1 : 1), (M.wt || 1) * 0.9); o.arm = false; }
      if (Math.abs(s) < 0.15) o.arm = true; o.s = s; o.ds = ds;
    }
    if (!live) o.air = 0;
    o.hp = M.hp; o.chain = M.chain || 0; o.y = M.y; o.st = M.state; o.stT = M.st; o.ph = ph;
    // the slow side-to-side sway of the gait: +1 = the body over its right foot (mid-stance of the near foot is at phase pi either way round)
    this.walkK = damp(this.walkK, live && M.state === 'walk' ? 1 : 0, 3, rdt);
    this.swayV = -Math.cos(ph) * this.walkK || 0;
  },
  apply(f, w, rdt) { // -> this frame's camera offsets (all zero while a cutscene, photo mode or a monster's grip has the camera)
    const M = f.me || f.mech, mech = !!(M && M.team === 'mech' && M.is3);
    const live = mech && !f.photo && !f.cine && !(window.TB && TB.cam) && (!w.snap || w.cockpit) && M.state !== 'grabbed';
    if (mech) this.observe(M, live, rdt);
    this.step(typeof CFX !== 'undefined' && CFX.freezeT > 0 ? rdt * 0.15 : rdt); // a freeze frame holds the camera still too
    const o = this.off, m = live ? this.mul() : 0, S = this.S, wt = (M && M.wt) || 1, sw = this.swayV * m, Y = S.y[0] * m, Pt = S.pitch[0] * m, Pu = S.push[0] * m, R = S.roll[0] * m;
    if (w.cockpit) { o.y = Y * 0.45; o.ly = Y * 0.45 - Pt * 3150 - Pu * 0.6; o.side = o.lside = 1.2 * wt * sw; o.push = 0; o.roll = R * 1.3 - 0.003 * wt * sw; }
    else { o.y = Y; o.ly = Y * 0.55 - Pt * 900; o.side = 5 * wt * sw; o.lside = 2 * wt * sw; o.push = Pu; o.roll = R - 0.0035 * wt * sw; }
    o.fy = S.fy[0] * m; o.hy = S.hy[0] * m; o.live = live;
    return o;
  },
};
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
    spire(g) { // the city's broadcast tower
      const F = FORGE, M = R3M.mesh, conc = R3M.STD(0xc9ccd2, 0.1, 0.6), dark = R3M.STD(0x2a2e35, 0.6, 0.4), glass = R3M.STD(0x8fd0ff, 0.3, 0.15);
      g.add(M(F.cyl(110, 90, 80, 16), conc, 0, 40, 0)); g.add(M(F.cyl(40, 22, 1050, 14), conc, 0, 80 + 525, 0));
      g.add(M(F.cyl(95, 120, 70, 24), dark, 0, 1060, 0)); g.add(M(F.cyl(120, 95, 40, 24), glass, 0, 1115, 0)); g.add(M(F.cyl(80, 80, 30, 24), dark, 0, 1150, 0));
      const ring = M(new THREE.TorusGeometry(122, 5, 6, 40), R3M.GLOW(0x5ff3ff)); ring.rotation.x = Math.PI / 2; ring.position.y = 1098; g.add(ring);
      g.add(M(F.cyl(10, 4, 420, 8), dark, 0, 1165 + 210, 0)); const l = M(R3W.SPH, R3M.GLOW(0xff3b3b)); l.scale.setScalar(12); l.position.set(0, 1590, 0); g.add(l); g.userData.blink = l;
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
  function buildFun(g, ao) {
    const fun = R3A.fun = { boards: [], lasers: [], jets: [], boats: [], jetT: 6 };
    BILLBOARDS.forEach(([t, col, art], i) => { const phi = (-105 + i * 30 + (i % 2) * 6) * Math.PI / 180, R = 5000, w = 1000, h = 500;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: billboardTex(t, col, art), transparent: true, opacity: 0.95, fog: false, side: THREE.DoubleSide }));
      m.position.set(A3.cx + Math.sin(phi) * R, 700 + (i % 3) * 260, A3.cz - Math.cos(phi) * R); m.lookAt(A3.cx, 400, A3.cz); ao.add(m); fun.boards.push({ m, ph: i * 1.7 }); });
    const lg = new THREE.CylinderGeometry(6, 70, 5200, 10, 1, true); lg.translate(0, 2600, 0); const uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    ['#ff2d6f', '#2df3ff', '#b05cff', '#7dff5a', '#ffb02d', '#2df3ff'].forEach((col, i) => { const phi = (-80 + i * 32) * Math.PI / 180, R = 6700; const b = new THREE.Mesh(lg, R3.beamMaterial(col, 0.22)); b.position.set(A3.cx + Math.sin(phi) * R, 900, A3.cz - Math.cos(phi) * R); g.add(b); fun.lasers.push({ b, ph: i * 1.3 }); });
    const jm = new THREE.MeshStandardMaterial({ color: 0x4a525e, metalness: 0.6, roughness: 0.4 }), jl = new THREE.MeshBasicMaterial({ color: 0xff4040 });
    for (let i = 0; i < 2; i++) { const j = new THREE.Group(), body = new THREE.Mesh(new THREE.ConeGeometry(10, 120, 8), jm); body.rotation.z = -Math.PI / 2; j.add(body);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(50, 3, 130), jm); wing.position.x = -8; j.add(wing); const tail = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 3), jm); tail.position.set(-50, 14, 0); j.add(tail);
      const l = new THREE.Mesh(new THREE.SphereGeometry(4, 6, 4), jl); l.position.set(-56, 30, 0); j.add(l); j.visible = false; g.add(j); fun.jets.push(j); }
    const bm = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.6 }), bm2 = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.6 });
    for (let i = 0; i < 4; i++) { const b = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(110, 22, 36), bm2); hull.position.y = 8; b.add(hull); const cab = new THREE.Mesh(new THREE.BoxGeometry(40, 26, 30), bm); cab.position.set(-14, 32, 0); b.add(cab); const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); lamp.position.set(20, 48, 0); b.add(lamp); ao.add(b); fun.boats.push({ b, a: i * TAU / 4 + 0.4, r: 2250 + i * 160, sp: (i % 2 ? 1 : -1) * (0.05 + i * 0.01) }); }
  }
  function updateFun(dt, f) {
    const fun = R3A.fun; if (!fun) return; const t = World.t;
    for (const bd of fun.boards) { const fl = Math.sin(t * 2.3 + bd.ph) > -0.92 ? 1 : 0.2; bd.m.material.opacity = (0.82 + 0.14 * Math.sin(t * 7 + bd.ph)) * fl; bd.m.scale.y = 1 + Math.sin(t * 0.8 + bd.ph) * 0.015; }
    for (const L of fun.lasers) { L.b.rotation.z = Math.sin(t * 0.7 + L.ph) * 0.6; L.b.rotation.x = -0.35 + Math.sin(t * 0.5 + L.ph * 2) * 0.25; L.b.visible = !(R3.env && R3.env.sun) && !R3.potato; }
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
    // the city skyline wraps around three sides of the bay: real 3D towers (glass, offices, apartments, old brick) with lit windows
    const city = R3A.city = new THREE.Group(); g.add(city);
    const SK = R3A.sky = new R3C.BSet(600, { fog: 0.5, env: 0.8 }); city.add(SK.group);
    for (let i = 0; i < 560; i++) {
      const row = i % 4, phi = (-132 + rnd() * 264) * Math.PI / 180, R = 6200 + row * 850 + rnd() * 600, w = 170 + rnd() * 290, d = 150 + rnd() * 230;
      SK.add(R3C.recipe(rnd, A3.cx + Math.sin(phi) * R, A3.cz - Math.cos(phi) * R, w, d, 140, row === 0 ? 900 : row === 1 ? 1350 : 1900, -phi + (rnd() - 0.5) * 0.4));
    }
    SK.finish(true);
    const FAR = R3A.farSky = new R3C.BSet(260, { fog: 0.75, env: 0.4 }); city.add(FAR.group); // a hazy second skyline far behind, for depth
    for (let i = 0; i < 240; i++) { const phi = (-140 + rnd() * 280) * Math.PI / 180, R = 10500 + rnd() * 2500, w = 300 + rnd() * 500; FAR.add(R3C.recipe(rnd, A3.cx + Math.sin(phi) * R, A3.cz - Math.cos(phi) * R, w, w * 0.8, 300, 2600, -phi)); }
    FAR.finish(false);
    const neonCols = [0xff2d6f, 0x2df3ff, 0xffb02d, 0x9b5cff];
    for (let i = 0; i < 34; i++) { const phi = (-120 + rnd() * 240) * Math.PI / 180, R = 6540; const nm = new THREE.Mesh(new THREE.BoxGeometry(14, 60 + rnd() * 90, 6), new THREE.MeshBasicMaterial({ color: neonCols[i % 4], fog: false })); nm.position.set(A3.cx + Math.sin(phi) * R, 160 + rnd() * 420, A3.cz - Math.cos(phi) * R); nm.rotation.y = -phi; city.add(nm); }
    // harbor docks closer in: piers, stacked containers, warehouses, gantry cranes, dock lamps (arena only — the city sandbox has streets here)
    const ao = R3A.arenaOnly = new THREE.Group(); g.add(ao);
    const HN = 520, dock = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.25 }), HN); ao.add(dock);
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
    ao.add(new THREE.Points(lpg, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, color: 0xffd890, transparent: true, opacity: 0.95 })));
    const bkg = new THREE.BufferGeometry(); bkg.setAttribute('position', new THREE.Float32BufferAttribute(blinks, 3));
    R3A.craneLights = new THREE.Points(bkg, new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xff3b3b, transparent: true })); ao.add(R3A.craneLights);
    // buoys mark the edge of the arena
    const BN = 36, buoy = new THREE.InstancedMesh(new THREE.CylinderGeometry(14, 18, 60, 10), new THREE.MeshStandardMaterial({ color: 0xd23a2a, roughness: 0.6 }), BN); ao.add(buoy); R3A.buoys = buoy;
    const bl = []; for (let i = 0; i < BN; i++) bl.push(0, 0, 0);
    const blg = new THREE.BufferGeometry(); blg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3));
    R3A.buoyLights = new THREE.Points(blg, new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, color: 0xff4a3a, transparent: true })); R3A.buoyLights.frustumCulled = false; ao.add(R3A.buoyLights);
    buildFun(g, ao);
    R3A.built = true;
  }
  function updateArena(dt) {
    const t = World.t, m4 = R3A._m4 || (R3A._m4 = new THREE.Matrix4()), BN = R3A.buoys.count, pa = R3A.buoyLights.geometry.attributes.position, R = A3.R + 90;
    for (let i = 0; i < BN; i++) { const a = i / BN * TAU, x = A3.cx + Math.cos(a) * R, z = A3.cz + Math.sin(a) * R, y = seaY3(x, z, t) - 12; m4.makeRotationZ(Math.sin(t * 1.3 + i) * 0.12); m4.setPosition(x, y + 20, z); R3A.buoys.setMatrixAt(i, m4); pa.setXYZ(i, x, y + 62, z); }
    R3A.buoys.instanceMatrix.needsUpdate = true; pa.needsUpdate = true;
    R3A.buoyLights.material.opacity = Math.sin(t * 3) > 0 ? 1 : 0.25; R3A.sky.blink(t); R3A.craneLights.material.opacity = Math.sin(t * 2.5) > 0 ? 1 : 0.2;
    R3A.city.visible = !!(R3.env && R3.env.city > 0.1);
  }
  // ---------- the chase camera ----------
  function kaijuCam(f, K) { // playing as a monster: a high chase camera that turns with you
    const big = K.def.height * K.scale, yaw = f.camYaw, fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)], dist = 900 + big * 1.3, fly = Math.max(0, K.y);
    if (K.state === 'dead' || K.state === 'hidden') return { px: K.x - fw[0] * dist * 1.3, py: 500 + big, pz: K.z - fw[1] * dist * 1.3, lx: K.x, ly: 100, lz: K.z, k: 1.5 };
    return { px: K.x - fw[0] * dist + r[0] * 150, py: 240 + big * 1.05 + fly * 0.6, pz: K.z - fw[1] * dist + r[1] * 150, lx: K.x + fw[0] * 700, ly: 110 + big * 0.5 + fly * 0.7, lz: K.z + fw[1] * 700, k: 6 };
  }
  function cameraWant(f) {
    const me = f.me || f.mech;
    if (f.photo) return f.photo;
    if (f.cine && f.cine.camOn && f.cine.camNow) return f.cine.camNow; // a story scene is framing the shot
    if (COCKPIT.active(f)) { const c = COCKPIT.cam(f); if (c) return c; } // inside the robot's head
    if (me && me.team === 'kaiju') return kaijuCam(f, me);
    const M = me, K = f.kaiju;
    const behind0 = (yaw, dist, h, side, lookF, lookH) => { const fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)]; return { px: M.x - fw[0] * dist + r[0] * side, py: Math.max(M.y, 0) + h, pz: M.z - fw[1] * dist + r[1] * side, lx: M.x + fw[0] * lookF + r[0] * side * 0.2, ly: lookH, lz: M.z + fw[1] * lookF + r[1] * side * 0.2 }; };
    if (f.roam && M.state === 'drop') { const w = behind0(f.camYaw, 900, 420, 180, 0, Math.max(M.y, 0) + 200); w.k = 4; return w; }
    if (!K || (f.roam && !M.tgt())) { // nothing locked on: a free chase camera that follows where you walk
      const w = M.state === 'ko' ? behind0(f.camYaw + 0.8, 1150, 620, 0, 0, 160) : behind0(f.camYaw, 780, 268, 210, 420, 250); w.k = M.state === 'ko' ? 1.4 : 6; return w;
    }
    const big = K.def.height * K.scale;
    const behind = (yaw, dist, h, side, lookF, lookH) => { const fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)]; return { px: M.x - fw[0] * dist + r[0] * side, py: Math.max(M.y, 0) + h, pz: M.z - fw[1] * dist + r[1] * side, lx: M.x + fw[0] * lookF + r[0] * side * 0.2, ly: lookH, lz: M.z + fw[1] * lookF + r[1] * side * 0.2 }; };
    const orbit = (cx, cy, cz, a, dist, h, k) => ({ px: cx + Math.cos(a) * dist, py: h, pz: cz - Math.sin(a) * dist, lx: cx, ly: cy, lz: cz, k });
    if (f.phase === 'intro' && f.it < 1.75) { const fw = a3f(f.camYaw), r = [Math.sin(f.camYaw), Math.cos(f.camYaw)]; return { px: M.x - fw[0] * 760 + r[0] * 420, py: 150, pz: M.z - fw[1] * 760 + r[1] * 420, lx: M.x, ly: M.y + 220, lz: M.z, k: 5 }; }
    if (f.phase === 'intro' || K.state === 'emerge') { const yaw = yawTo(K.x - M.x, K.z - M.z), fw = a3f(yaw), r = [Math.sin(yaw), Math.cos(yaw)]; return { px: M.x - fw[0] * 560 + r[0] * 300, py: 270, pz: M.z - fw[1] * 560 + r[1] * 300, lx: K.x, ly: 280 + K.y * 0.35 + big * 0.2, lz: K.z, k: 1.8 }; }
    if (f.finisher && f.finisher.M === M) { const cx = (M.x + K.x) / 2, cz = (M.z + K.z) / 2, a = yawTo(K.x - M.x, K.z - M.z) + Math.PI / 2 + Game.t * 0.5; return orbit(cx, 250 + Math.max(K.y, 0) * 0.6, cz, a, 950 + big * 0.5, 230, 3); }
    if (f.ult && f.ult.M === M && f.ult.K) { const UK = f.ult.K, cx = (M.x + UK.x) / 2, cz = (M.z + UK.z) / 2, a = yawTo(UK.x - M.x, UK.z - M.z) + Math.PI / 2 * f.ult.side + f.ult.t * 0.4; return orbit(cx, 230 + Math.max(M.y, 0) * 0.4, cz, a, 760 + UK.def.height * UK.scale * 0.6, 300, 3.5); }
    if (f.phase === 'won' && f.outT > 2.2) return orbit(M.x, 230, M.z, f.camYaw + Math.PI * 0.85 + (f.outT - 2.2) * 0.18, 860, 280, 1.6);
    if (f.phase === 'won' || f.koT > 0) { const LK = f.lastK || K; return orbit(LK.x, 200 + LK.def.height * LK.scale * 0.25, LK.z, f.camYaw + Math.PI * 0.75 - f.outT * 0.12, 1150 + LK.def.height * LK.scale * 0.7, 360, 2); }
    if (f.phase === 'lost') { const w = behind(f.camYaw + 0.8, 1150, 620, 0, 0, 160); w.k = 1.4; return w; }
    const d = Math.hypot(K.x - M.x, K.z - M.z), fly = Math.max(0, K.y), cl = 1 - clamp((d - K.rad - M.rad - 80) / 900, 0, 1); // close = the camera drops low and looks UP at it
    // hero framing: the camera rides a little below the robot's shoulders and looks up past it, so both giants tower over the lens
    const w = behind(f.camYaw, clamp(690 + d * 0.22 + big * 0.35, 750, 1170), lerp(232 + big * 0.33, 150 + big * 0.18, cl * 0.85) + fly * 0.4, 255 + cl * 55, Math.min(d * 0.45, 700), lerp(222 + big * 0.28, 250 + big * 0.62, cl) + fly * 0.55); w.k = 7; return w;
  }
  const VKEYS = ['px', 'py', 'pz', 'lx', 'ly', 'lz'];
  function updateCamera(f, rdt) {
    const w = (window.TB && TB.cam) || cameraWant(f), v = f.view || (f.view = Object.assign({}, w)), k = w.k || 5; // TB.cam = test camera override
    if (w.snap || v.wasCockpit !== !!w.cockpit) { for (const key of VKEYS) { v[key] = w[key]; v['_' + key] = 0; } v.wasCockpit = !!w.cockpit; } // the cockpit camera is bolted to the head
    else { // a heavy camera: a critically damped spring per axis, so it eases into and out of every move instead of snapping after the robot
      const om = k * 1.6, n = Math.min(12, Math.max(1, Math.ceil(rdt * om / 0.4))), h = rdt / n; // small enough steps to stay stable for any stiffness
      for (let i = 0; i < n; i++) for (const key of VKEYS) { const vk = '_' + key, vel = (v[vk] || 0) + (om * om * (w[key] - v[key]) - 2 * om * (v[vk] || 0)) * h; v[vk] = vel; v[key] += vel * h; }
    }
    const G = CAMRIG.apply(f, w, rdt), sm = CAMRIG.mul(), sx = Cam.sx * sm, sy = Cam.sy * sm; // footfall / landing / hit springs + gait sway; SCREEN SHAKE scales the shake too
    const cam = R3.cam, dx = v.lx - v.px, dz = v.lz - v.pz, L = Math.hypot(dx, dz) || 1, rx = -dz / L, rz = dx / L, fx = dx / L, fz = dz / L, sk = w.cockpit ? 0.45 : 1.4;
    cam.position.set(v.px + rx * (sx * sk + G.side) + fx * G.push, Math.max(w.cockpit ? 20 : 95, v.py - sy * sk - (w.cockpit ? 0 : R3.bump) + G.y), v.pz + rz * (sx * sk + G.side) + fz * G.push);
    cam.lookAt(v.lx + rx * (sx * 0.5 + G.lside), v.ly - sy * 0.5 + G.ly, v.lz + rz * (sx * 0.5 + G.lside));
    const roll = (w.roll || 0) + G.roll; if (roll) cam.rotateZ(roll);
    R3.setFov((w.fov || 52) + R3.fovKick);
    R3.view.x = v.lx; R3.view.y = v.ly;
  }
  function wakeFx(f, rdt) { // the sea churning round wading legs: foam shoved ahead and trailing behind (skipped in potato mode)
    for (const m of f.mechs) {
      if (m.gone || !m.local || m.y > 40 || m.state === 'drop' || m.state === 'ko') { m._wk = null; continue; }
      const w = m._wk || (m._wk = { x: m.x, z: m.z, d: 0, v: 0, ux: 0, uz: 0 }), dx = m.x - w.x, dz = m.z - w.z, st = Math.hypot(dx, dz); w.x = m.x; w.z = m.z;
      if (st > 160 || rdt <= 0) continue; // a jump cut (respawn, story teleport)
      w.v = damp(w.v, st / rdt, 6, rdt); if (st > 0.5) { w.ux = damp(w.ux, dx / st, 8, rdt); w.uz = damp(w.uz, dz / st, 8, rdt); }
      if (R3.potato || w.v < 70) continue;
      w.d += st; if (w.d < 46) continue; w.d = 0;
      const s = MECHS[m.id].scale, side = chance(0.5) ? 1 : -1, [lx, lz] = m.local(rand(-20, 30) * s, side * 38 * s), y = seaY3(lx, lz, World.t), b = Math.min(1.4, w.v / 260);
      sp3({ type: 'smoke', x: lx + w.ux * 30 * s, y: y + 4, z: lz + w.uz * 30 * s, vx: w.ux * 60 + side * w.uz * 40, vy: rand(10, 30), vz: w.uz * 60 - side * w.ux * 40, life: rand(0.8, 1.3), size: rand(14, 22) * s, grow: 34, col: 'rgba(222,236,248,0.42)' }); // foam piling up on the shin
      if (chance(0.6)) sp3({ type: 'drop', x: lx + w.ux * 40 * s, y: y + 4, z: lz + w.uz * 40 * s, vx: w.ux * rand(140, 260) * b + side * w.uz * rand(40, 120), vy: rand(200, 380) * b, vz: w.uz * rand(140, 260) * b - side * w.ux * rand(40, 120), g: -1500, life: rand(0.4, 0.7), size: rand(2, 4) }); // bow spray
    }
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
    const v = f.view, M = f.me || f.mech;
    for (const pr of f.props) {
      const g = propObj(pr), u = g.userData, sh = Math.sin(Game.t * 60) * pr.shake * 8;
      if (v && M) { const tall = PROP_TALL[pr.kind], dc = Math.hypot(pr.x - v.px, pr.z - v.pz), block = segDist(pr.x, pr.z, v.px, v.pz, M.x, M.z) < pr.r + (tall ? 200 : 140) || dc < pr.r + (tall ? 560 : 300); fadeProp(g, block && !pr.broken ? (tall ? 0.1 : 0.16) : 1, dt); if (tall && !pr.broken && dc < pr.r + 280) g.visible = false; } // never film from inside a tower
      g.position.set(pr.x + sh, -30 - pr.fall * 70, pr.z); g.rotation.set(0, pr.fdir, 0);
      u.tip.rotation.set(0, 0, -easeIn(pr.fall) * 1.35); u.inner.rotation.set(0, pr.yaw - pr.fdir, 0);
      const iu = u.inner.userData; if (iu.blink) iu.blink.visible = Math.sin(Game.t * 4 + pr.x) > 0; if (iu.flame) { iu.flame.visible = !pr.broken; iu.flame.scale.y = 0.8 + Math.random() * 0.4; } if (iu.spin) { iu.spin.visible = !pr.broken && !(R3.env && R3.env.sun); iu.spin.rotation.y = Game.t * 1.4; }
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
        g.position.set(p.x0, p.y0, p.z0); g.scale.set(p.w || 1, L, p.w || 1); v.set(p.dx, p.dy, p.dz); g.quaternion.setFromUnitVectors(R3A.UP || (R3A.UP = new THREE.Vector3(0, 1, 0)), v.normalize());
        g.children.forEach(c => { if (c.material && c.material.opacity !== undefined) c.material.opacity = Math.min(1, p.life * 3); }); continue;
      }
      const mk = R3W.PROJ3[p.kind]; if (!mk) continue;
      const g = R3W.obj(p, () => mk(p));
      g.position.set(p.x, p.kind === 'thrown' ? p.y - 20 : p.y, p.z);
      if (p.kind === 'thrown') { g.rotation.set(0, p.yaw, -p.rot); }
      else if (p.kind === 'glaive') { g.rotation.set(0, 0, 0.14); g.userData.spin.rotation.y = -Game.t * 24; }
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
    const b = f.beam3; if (!b) return; const M = f.me || f.mech;
    const g = R3W.obj('beam3', () => { const o = new THREE.Group(); const glow = R3M.mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), R3W.ADD(0x3a8bff, 0.7)); glow.geometry.translate(0, 0.5, 0); o.add(glow); const core = R3M.mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 1, true), R3M.GLOW(0xe8f4ff)); core.geometry.translate(0, 0.5, 0); o.add(core); o.userData = { glow, core }; return o; });
    const md = Math.max(200, Math.hypot(M.x - b.x, M.z - b.z)), pitch = Math.atan2(b.y - 210, md), L = Math.min(b.len, (b.y - 62) / Math.max(0.05, Math.sin(pitch)));
    const f3 = a3f(b.yaw), dir = R3A._bd || (R3A._bd = new THREE.Vector3()); dir.set(f3[0] * Math.cos(pitch), -Math.sin(pitch), f3[1] * Math.cos(pitch));
    g.position.set(b.x, b.y, b.z); g.quaternion.setFromUnitVectors(R3A.UP || (R3A.UP = new THREE.Vector3(0, 1, 0)), dir); const w = b.w * 0.55 + Math.sin(Game.t * 50) * 5;
    g.userData.glow.scale.set(w, L, w); g.userData.core.scale.set(w * 0.45, L, w * 0.45);
    const ex = b.x + dir.x * L, ez = b.z + dir.z * L; if (chance(0.7)) { FX3.splash(ex, ez, 3, 0.8); FX3.puff(ex, 80, ez, '#9fd0ff', 30, 0.3); } R3.flashAt3(b.x, b.y, b.z, '#9fd0ff', 1.2);
  }
  function drawDecals(f) {
    for (const d of f.decals) { const a = d.area || d.fn(d.K); const g = R3W.obj(d, decalMesh); setDecal(g, a, d.col, d.t / d.dur); }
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
    built: false, on: false, billboardTex, BILLBOARDS,
    setRoam(on) { if (this.arenaOnly) this.arenaOnly.visible = !on; if (this.roamGroup) this.roamGroup.visible = on; },
    ensure() { if (!this.built) buildArena(); },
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
      const W3 = R3W; W3.begin(); if (R3.mode !== 'arena') W3.setMode('arena'); if (!R3.warmed) W3.warm(); this.setRoam(!!f.roam);
      const now = performance.now(), rdt = Math.min(0.05, (now - (R3.lastT || now)) / 1000); R3.lastT = now;
      const me = f.me || f.mech, K = f.kaiju;
      COCKPIT.holdT -= rdt; const ck = COCKPIT.active(f); f.cockpitNow = ck;
      for (const m of f.mechs) if (!m.gone) { const R = R3M.sync(m); W3.own(m, R.root); if (R.head) R.head.visible = !(ck && m === f.mech); if (ck && m === f.mech && m.state === 'grabbed') R.root.visible = false; } // hide our own head from the inside (and the whole body while a monster has us: first person)
      for (const k of f.kaijus) if (k.state !== 'hidden' && !k.gone) W3.own(k, R3K.sync(k).root);
      if (f.drawWorld) f.drawWorld(rdt);
      drawProps(f, rdt); drawItems(f); drawProjs(f); drawHazards(f); drawWaves(f); drawBeam(f); if (!f.cine) drawDecals(f);
      if (f.supply && f.supply.heli) drawHeli(f.supply.heli);
      if (f.pods) for (const p of f.pods) { const g = W3.obj(p, () => { const o = new THREE.Group(); const a = R3M.mesh(R3W.SPH, R3M.STD(0xdde3ea, 0.4, 0.3)); a.scale.setScalar(13); o.add(a); const b = R3M.mesh(R3W.SPH, R3W.ADD(0xffb347, 0.7)); b.scale.setScalar(28); o.add(b); return o; }); g.position.set(p.x, p.y, p.z); }
      const t = World.t, foam = (i, x, z, w, on) => { const fm = R3.foam[i]; fm.visible = on; if (!on) return; const s = w * (1 + Math.sin(t * 3 + i) * 0.06); fm.position.set(x, seaY3(x, z, t) + 2, z); fm.scale.set(s, s, 1); fm.material.opacity = 0.35 + 0.1 * Math.sin(t * 4 + i); };
      let fi = 0; wakeFx(f, rdt); // foam rings around every leg in the water (pushed ahead into a bow wave while the robot wades)
      for (const m of f.mechs) if (fi < R3.foam.length) { const wk = m._wk, b = wk ? Math.min(1, wk.v / 300) : 0, sc = MECHS[m.id].scale; foam(fi++, m.x + (wk ? wk.ux * 26 * b * sc : 0), m.z + (wk ? wk.uz * 26 * b * sc : 0), 75 * sc * (1 + 0.22 * b), !m.gone && m.y < 40 && m.state !== 'ko' && m.state !== 'drop'); }
      for (const k of f.kaijus) if (fi < R3.foam.length) foam(fi++, k.x, k.z, k.rad * 1.05, !k.gone && k.state !== 'hidden' && Math.abs(k.y) < 140);
      for (; fi < R3.foam.length; fi++) R3.foam[fi].visible = false;
      let kc; // the helicopter spotlights find the monster you are fighting (or, when you ARE the monster, the robot you are fighting)
      if (me && me.team === 'kaiju') { const T = me.lockOn && mechLive(me.tgt) ? me.tgt : nearestOf(f.mechs.filter(mechLive), me.x, me.z, 2600); kc = T ? T.center() : { x: me.x + a3f(f.camYaw)[0] * 900, y: 150, z: me.z + a3f(f.camYaw)[1] * 900 }; }
      else kc = K && K.state !== 'hidden' && kaijuLive(K) ? K.aimPoint() : { x: me.x, y: 250, z: me.z };
      R3.focusSpots3(kc.x, kc.y, kc.z); for (const h of R3.helis) if (h.spot) h.spot.intensity = (ck ? 0.55 : f.cine ? 0.55 : 1.8) * (R3.expo || 1); // (story scenes frame their own shots: the searchlights would wash the robot out) // up close (cockpit) the searchlights would wash the monster out
      if (ck) R3.glare = 0.45; // the visor filters glare: the moon or sun low ahead would wash out the glass
      if (ck && f.mech.state === 'grabbed') R3.expoWant = 0.7; // its face fills the glass: the exposure drops so the jaws don't blow out to white
      const gk = K && kaijuLive(K) ? K : null, bc = R3.parseCol(gk ? gk.def.blood : '#000000'); R3.seaMat.uniforms.uGlowPos.value.set(gk ? gk.x : 0, 0, gk ? gk.z : 0); R3.seaMat.uniforms.uGlowCol.value.setRGB(bc[0] * 0.08, bc[1] * 0.08, bc[2] * 0.08);
      if (f.seaGlow) { const g = f.seaGlow, c = R3.parseCol(g.col); R3.seaMat.uniforms.uGlowPos.value.set(g.x, 0, g.z); R3.seaMat.uniforms.uGlowCol.value.setRGB(c[0] * g.k, c[1] * g.k, c[2] * g.k); } // something glowing under the water (story scenes)
      const env = R3.env || ENVS.harbor, sd = R3.skyMat.uniforms.uSunDir.value; if (env.sunDir) sd.set(...env.sunDir).normalize(); else sd.set(env.sun ? 0.2 : 0.3, env.sun ? 0.06 : 0.16, -1).normalize(); R3.seaMat.uniforms.uLight.value.copy(sd); R3.seaMat.uniforms.uSpec.value = env.day ? 0.8 : 0.55; R3.skyMat.uniforms.uSun.value = env.sun ? 1.1 : 0.3; // the moon hangs low over the skyline
      updateCamera(f, rdt); W3.sweep();
      { // key light + shadows: high above, off to one side of the camera, framing both fighters
        const cam = R3.cam.position, ang = Math.atan2(cam.z - f.view.lz, cam.x - f.view.lx) + 0.75, T = me.team === 'kaiju' ? (me.lockOn && me.tgt) : me.tgt && me.tgt(), O = T || (K && !f.roam ? K : null);
        if (O) { const dd = Math.hypot(O.x - me.x, O.z - me.z), big = Math.max(O.def ? O.def.height * (O.scale || 1) : 330, me.def ? me.def.height * (me.scale || 1) : 330); R3.shadowAt((me.x + O.x) / 2, 160, (me.z + O.z) / 2, clamp(dd / 2 + big * 0.9 + 380, 800, 1800), Math.cos(ang), 1.35, Math.sin(ang)); }
        else { const big = me.def && me.def.height ? me.def.height * (me.scale || 1) : 330; R3.shadowAt((me.x + f.view.lx) / 2, 160, (me.z + f.view.lz) / 2, clamp(big * 1.6 + 600, 900, 1600), Math.cos(ang), 1.35, Math.sin(ang)); }
      }
      R3.updateEnv(rdt); R3.rainMat.uniforms.uCenter.value.set(f.view.lx, f.view.ly + 200, f.view.lz - 100); updateArena(rdt); updateFun(rdt, f);
      R3.updateParticles3(P3);
      R3.draw();
    },
  };
})();
// ---------- radar + the 3D fight screen ----------
function drawRadar(f) {
  const M = f.me || f.mech, cx = W - 98, cy = 156, R = 72, sc = R / (f.roam ? 3400 : 2300), fw = a3f(f.camYaw), rt = [Math.sin(f.camYaw), Math.cos(f.camYaw)];
  const P = (x, z) => { const dx = x - M.x, dz = z - M.z; return [cx + (dx * rt[0] + dz * rt[1]) * sc, cy - (dx * fw[0] + dz * fw[1]) * sc]; };
  const arrow = (x, y, yaw, size, col) => { const mf = a3f(yaw), mx = mf[0] * rt[0] + mf[1] * rt[1], my = -(mf[0] * fw[0] + mf[1] * fw[1]); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + mx * size, y + my * size); ctx.lineTo(x - my * size * 0.55 - mx * size * 0.55, y + mx * size * 0.55 - my * size * 0.55); ctx.lineTo(x + my * size * 0.55 - mx * size * 0.55, y - mx * size * 0.55 - my * size * 0.55); ctx.closePath(); ctx.fill(); };
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = 'rgba(4,14,22,0.62)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,240,255,0.55)'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
  ctx.strokeStyle = 'rgba(120,240,255,0.12)'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  if (f.radarWorld) f.radarWorld(P, sc);
  else { const [bx, by] = P(A3.cx, A3.cz); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,90,90,0.7)'; ctx.beginPath(); ctx.arc(bx, by, A3.R * sc, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  for (const pr of f.props) if (!pr.broken) { const [x, y] = P(pr.x, pr.z); ctx.fillStyle = '#6a7684'; ctx.beginPath(); ctx.arc(x, y, Math.max(3, pr.r * sc), 0, TAU); ctx.fill(); }
  for (const it of f.items) if (it.state === 'float' || it.state === 'carried' || it.state === 'fall') { const [x, y] = P(it.x, it.z); ctx.fillStyle = '#ffd23a'; ctx.fillRect(x - 3, y - 3, 6, 6); }
  for (const h of f.hazards) if (!h.fired) { const [x, y] = P(h.x, h.z); ctx.strokeStyle = '#ff4455'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, Math.max(3, h.r * sc), 0, TAU); ctx.stroke(); }
  for (const p of f.projs) if (p.own === 'kaiju' && !(p.delay > 0)) { const [x, y] = P(p.x, p.z); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  for (const K of f.kaijus) if (K !== M && kaijuLive(K)) { const [x, y] = P(K.x, K.z); ctx.fillStyle = K.y < -100 ? 'rgba(255,60,80,0.45)' : K.player ? '#ff7a3c' : '#ff3c50'; ctx.beginPath(); ctx.arc(x, y, Math.max(5, K.rad * sc), 0, TAU); ctx.fill(); arrow(x, y, K.yaw, 10, '#ffd0d0'); }
  for (const m of f.mechs) if (m !== M && !m.gone && m.state !== 'ko' && m.state !== 'drop') { const [x, y] = P(m.x, m.z); arrow(x, y, m.yaw, 8, m.cols.glow); }
  arrow(cx, cy, M.yaw, M.team === 'kaiju' ? 11 : 9, M.team === 'kaiju' ? '#ff9a6a' : M.cols.glow);
  ctx.restore();
  txt('RADAR', cx, cy + R + 12, 10, '#7fb', 'center', FONT_M, 0.7, 3);
}
function drawFight3(f) {
  ctx.clearRect(0, 0, W, H);
  R3A.render(f);
  Cam.screen();
  if (!f.cockpitNow && !f.photo) drawLensRain(f, false);
  for (const p of f.pops) { const q = R3.project3(p.x, p.y, p.z); if (!q.behind) txt(p.t, q.x, q.y, p.size, p.col, 'center', FONT_D, Math.min(1, p.life * 2.5)); }
  const M = f.mech;
  if (M && M === f.me && f.phase === 'fight' && M.free && !M.held && !f.photo) {
    let best = null, bd = 200; for (const it of f.items) if (it.state === 'float') { const d = itemDist3(it, M.x, M.z) - M.rad; if (d < bd) { bd = d; best = it; } }
    if (best) { const q = R3.project3(best.x, 250, best.z); if (!q.behind) txtGlow((Input.padOn ? '{^} D-PAD UP' : Input.touchMode ? 'TAP GRAB' : 'PRESS E') + ' — GRAB ' + best.name, q.x, q.y, 22, '#fff', '#ffd23a', 'center', FONT_D, 0.7 + 0.3 * Math.sin(Game.t * 8), 2); }
  }
  if (f.photo) { if (f.drawPhoto) f.drawPhoto(); return; }
  if (f.drawTags) f.drawTags();
  if (R3.impactT > 0) { R3.impactT -= 1 / 60; const a = R3.impactT / 0.09; ctx.save(); ctx.globalAlpha = 0.22 * a; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 0.5 * a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 28; i++) { const an = i / 28 * TAU + Game.t, r0 = 260 + Math.random() * 120; ctx.moveTo(W / 2 + Math.cos(an) * r0, H / 2 + Math.sin(an) * r0 * 0.6); ctx.lineTo(W / 2 + Math.cos(an) * 900, H / 2 + Math.sin(an) * 540); } ctx.stroke(); ctx.restore(); } // impact frame
  if (R3.potato) R3W.redAlarm(R3.redAlarm);
  { const ink = f.inInk ? f.inInk(f.me) : 0; if (ink > 0.01) R3W.inkBlind(ink); } // ink on the glass: the pilot can barely see
  if (f.cockpitNow) COCKPIT.draw(f, f.mech); else { R3W.vignette(); if (f.phase === 'fight') drawRadar(f); }
  (f.overlay || drawFightOverlay)(f);
}
