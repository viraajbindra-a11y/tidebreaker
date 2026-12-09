// ===================== 14 R3 MECH: detailed 3D robots, driven by the same pose data =====================
// Each robot is a full jointed machine: crisp chamfered armour plates over a gunmetal frame, faceted gauntlets and
// greaves, a glowing reactor, pistons and cables, thrusters, articulated fingers, wedge feet that stay flat on the sea
// floor, and painted unit numbers / hazard stripes. Poses come from the game's pose system; the 3D rig adds a torso
// twist into punches, arms that close toward the target, and hands that open to grab.
var R3M = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const STD = (col, metal = 0.55, rough = 0.42, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: col, metalness: metal, roughness: rough }, extra || {}));
  const GLOW = col => new THREE.MeshBasicMaterial({ color: col });
  function taper(w0, w1, len) { const g = new THREE.CylinderGeometry(w1 / Math.SQRT2, w0 / Math.SQRT2, len, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, -len / 2, 0); return g; }
  function ext(pts, depth, bevel = 3, ox = 0, oy = 0) { // 2D polygon (y down) -> extruded 3D (y up), centered on z
    const s = new THREE.Shape(); s.moveTo(pts[0] - ox, -(pts[1] - oy)); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i] - ox, -(pts[i + 1] - oy)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -depth / 2); return g;
  }
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
  const shade = root => root.traverse(o => { if (o.isMesh) { const s = o.userData.slot || '', fx = s === 'flame'; o.castShadow = !fx && !s.startsWith('decal'); o.receiveShadow = !fx; } });
  // ---------- items held / floating (cargo ships and shipping containers) ----------
  function buildItem(it) {
    const F = FORGE, g = new THREE.Group(), k = new F.Kit(), r = mulberry32(it.seed || 3);
    if (it.kind === 'ship') {
      const L = it.len;
      k.add(F.prism([0, 14, 18, 0, L - 50, 0, L - 16, 6, L, 54, L - 40, 40, 0, 40], 64, 2), 'hull', 0, 0, 0);
      k.add(F.prism([18, 0, L - 50, 0, L - 30, 12, 6, 12], 66, 0), 'red', 0, 0, 0);
      for (let x = 58; x < L - 60; x += 30) { const h = 1 + Math.floor(r() * 3); for (let j = 0; j < h; j++) for (const zz of [-16, 16]) k.add(F.rbox(28, 15, 28, 1.5), 'box' + Math.floor(r() * 4), x + 14, 48 + j * 16, zz); }
      k.add(F.rbox(38, 60, 50, 4), 'white', 29, 70, 0); k.add(new THREE.BoxGeometry(40, 6, 52), 'lit', 29, 88, 0); k.add(F.cyl(9, 8, 20, 12), 'red', 27, 110, 0);
      k.add(F.sph(4, 8, 6), 'lamp', L - 8, 54, 0);
    } else {
      k.add(F.rbox(it.len, 50, 50, 2), 'box0', it.len / 2, 25, 0);
      for (let x = 10; x < it.len; x += 14) k.add(new THREE.BoxGeometry(3, 46, 52), 'rib', x, 25, 0);
    }
    k.into(g);
    const M = { hull: STD(0x1d2430, 0.4, 0.6), red: STD(0x7a1f1f, 0.2, 0.8), white: STD(0xe9e6dc, 0.2, 0.6), lit: GLOW(0xfff2c0), lamp: GLOW(0xff4040), rib: STD(new THREE.Color(mixHex(it.col || '#888888', '#000000', 0.3)), 0.3, 0.7) };
    for (let i = 0; i < 4; i++) M['box' + i] = STD(new THREE.Color(it.kind === 'ship' ? BOX_COLS[(i * 3 + (it.seed || 0)) % BOX_COLS.length] : it.col), 0.3, 0.7);
    g.traverse(o => { if (o.isMesh) { o.material = M[o.userData.slot]; o.castShadow = o.receiveShadow = true; } });
    return g;
  }
  // ---------- painted markings: unit number, hazard stripes, name, chevrons (a 2x2 sheet per robot) ----------
  const DECALS = {};
  function decalTex(spec) {
    const key = spec.num + '|' + spec.name; if (DECALS[key]) return DECALS[key];
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = 'bold 104px Impact, "Arial Black", sans-serif'; g.lineWidth = 12; g.strokeStyle = '#0d1014'; g.strokeText(spec.num, 128, 66); g.fillStyle = '#eef1ec'; g.fillText(spec.num, 128, 66);
    g.save(); g.beginPath(); g.rect(272, 24, 224, 80); g.clip(); g.fillStyle = '#ffc21a'; g.fillRect(272, 24, 224, 80); g.fillStyle = '#121418'; for (let x = 230; x < 560; x += 46) { g.beginPath(); g.moveTo(x, 24); g.lineTo(x + 23, 24); g.lineTo(x - 57, 104); g.lineTo(x - 80, 104); g.closePath(); g.fill(); } g.restore();
    g.font = 'bold 40px "Arial Black", Impact, sans-serif'; g.lineWidth = 7; g.strokeText(spec.name, 128, 192, 240); g.fillStyle = '#eef1ec'; g.fillText(spec.name, 128, 192, 240);
    g.fillStyle = '#eef1ec'; for (let i = 0; i < 3; i++) { const x = 292 + i * 62; g.beginPath(); g.moveTo(x, 152); g.lineTo(x + 30, 152); g.lineTo(x + 62, 192); g.lineTo(x + 30, 232); g.lineTo(x, 232); g.lineTo(x + 32, 192); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return (DECALS[key] = t);
  }
  // ---------- robot designs: every robot is a frame plus a set of swappable parts ----------
  // chest: [depth front-to-back, height, width]; sh = shoulder joint offset; limb = limb thickness; hand = fist size
  const FRAMES = {
    light: { chest: [90, 72, 112], sh: 74, limb: 0.86, waist: 0.88, hand: 0.9, headY: 158 },
    medium: { chest: [100, 78, 128], sh: 82, limb: 1, waist: 1, hand: 1, headY: 158 },
    heavy: { chest: [112, 84, 152], sh: 94, limb: 1.2, waist: 1.16, hand: 1.22, headY: 152 },
  };
  const SPECS = {
    aegis: { frame: 'medium', head: 'crest', core: 'hex', paul: 'round', back: 'thrusters', weapon: 'aegis', num: '07' },
    anvil: { frame: 'heavy', head: 'bunker', core: 'vent', paul: 'pods', back: 'stacks', weapon: 'anvil', num: '13' },
    kestrel: { frame: 'light', head: 'fins', core: 'vee', paul: 'blade', back: 'wings', weapon: 'kestrel', num: '21' },
    solaris: { frame: 'medium', head: 'halo', core: 'sun', paul: 'sweep', back: 'halo', weapon: 'solaris', num: '00', headY: 160 },
    orca: { frame: 'heavy', head: 'dome', core: 'twin', paul: 'round', back: 'dorsal', weapon: 'orca', num: '31' },
    halberd: { frame: 'light', head: 'crescent', core: 'vee', paul: 'blade', back: 'glaive', weapon: 'halberd', num: '09' },
    tempest: { frame: 'medium', head: 'scope', core: 'ring', paul: 'shield', back: 'railgun', weapon: 'tempest', num: '44' },
  };
  function specOf(id) { const d = MECHS[id] || MECHS.aegis; return Object.assign({ name: d.name }, d.spec || SPECS[id] || SPECS.aegis); }
  const grp = (parent, name, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; };
  function flame(name) { // additive exhaust cone: wide at the nozzle (origin), tip along -y
    const g = new THREE.ConeGeometry(1, 1, 14, 1, true); g.rotateX(Math.PI); g.translate(0, -0.5, 0);
    const m = new THREE.Mesh(g, null); m.name = name; m.userData.slot = 'flame'; m.visible = false; return m;
  }
  const TEMPLATES = {};
  function template(spec) {
    const key = [spec.frame, spec.head, spec.core, spec.paul, spec.back, spec.weapon, spec.headY || ''].join('|');
    if (TEMPLATES[key]) return TEMPLATES[key];
    const id = spec.weapon, S = Object.assign({}, FRAMES[spec.frame] || FRAMES.medium, spec), d = { core: spec.core }, Lm = S.limb, w = S.waist, F = FORGE, PI = Math.PI;
    const { rbox, cyl, sph, dome, torus, cone, Kit } = F, SP = F.sideplate, FP = F.frontplate, TP = F.topplate, facet = F.facet, DP = F.decalPlane;
    const B = (x, y, z, r = 3) => rbox(x, y, z, r, 1); // crisp chamfered block
    const L8 = (prof, s = 1) => facet(prof.map(([r, y]) => [r * s, y]), 8); // octagonal armour shell
    const root = new THREE.Group(); root.name = 'root';
    const hips = grp(root, 'hips', 0, 152, 0), torso = grp(hips, 'torso');
    const [cx, cy, cz] = S.chest, hz = cz / 2, fz = cx * 0.45;
    // ----- pelvis -----
    let k = new Kit();
    k.add(B(66, 34, 86 * w, 5), 'frame');
    k.add(FP([-20 * w, 12, 20 * w, 12, 15 * w, -26, 0, -38, -15 * w, -26], 14, 2.5), 'main', 30, -2, 0, 0, 0, -0.18);
    k.add(B(6, 16, 12, 2), 'glow', 38, -6, 0, 0, 0, -0.18);
    k.add(SP([-22, 14, 12, 14, 8, -20, -20, -30], 62 * w, 2.5), 'dark', -28, -6, 0);
    k.mirror(cyl(15, 15, 18, 14), 'frame', 0, -4, 36 * w, PI / 2);
    k.into(hips);
    // ----- waist + chest -----
    k = new Kit();
    k.add(cyl(30 * w, 27 * w, 24, 16), 'frame', 0, 16, 0); k.add(cyl(27 * w, 31 * w, 20, 16), 'frame', -2, 36, 0); k.add(cyl(24 * w, 27 * w, 18, 16), 'frame', 0, 54, 0);
    k.add(torus(30 * w, 3.5, 8, 24), 'black', 0, 27, 0, PI / 2);
    for (let i = 0; i < 3; i++) k.add(FP([-21 * w, 7, 21 * w, 7, 19 * w, -7, -19 * w, -7], 12, 2), i === 1 ? 'dark' : 'main', 27, 14 + i * 15, 0, 0, 0, 0.06);
    k.mirror(SP([-18, 20, 14, 16, 18, -18, -20, -22], 10, 2), 'main', 2, 34, 31 * w, 0.12, 0, 0);
    k.mirror(cyl(4, 4, 48, 8), 'chrome', -24, 34, 18 * w); k.mirror(cyl(3, 3, 44, 6), 'black', -12, 40, 25 * w, 0, 0, 0.2);
    k.add(B(cx * 0.9, cy * 0.66, cz * 0.96, 6), 'main', 0, 126, 0);
    k.add(B(cx * 0.76, cy * 0.52, cz * 0.7, 5), 'dark', 6, 86, 0);
    const pec = [26, 24, hz * 0.92, 20, hz, -6, hz * 0.66, -26, 26, -18];
    k.mirror(FP(pec, 14, 2), 'dark', fz + 2, 136, 0, 0, -0.2, 0.06, 1, 1.07, 1.06); k.mirror(FP(pec, 14, 2.5), 'light', fz + 8, 137, 0, 0, -0.2, 0.06);
    k.mirror(B(4, 3, hz * 0.5, 1), 'glow', fz + 17, 124, hz * 0.6, 0, -0.2, 0.06);
    k.add(FP([-10, 10, 10, 10, 12, -16, 0, -30, -12, -16], 18, 2), 'trim', fz + 6, 72, 0, 0, 0, 0.1);
    k.mirror(FP([14, 10, hz * 0.72, 8, hz * 0.64, -12, 16, -10], 12, 2), 'main', fz - 2, 84, 0, 0, -0.35, 0.1);
    k.add(TP([-34, -cz * 0.3, 30, -cz * 0.3, 38, 0, 30, cz * 0.3, -34, cz * 0.3, -40, 0], 12, 2), 'trim', 0, 156, 0);
    k.add(cyl(18, 15, 24, 12), 'frame', 6, 166, 0);
    k.mirror(SP([-34, -10, 32, -10, 22, 16, -26, 22], 36, 3), 'main', -4, 150, hz * 0.74, 0.32, 0, 0);
    k.mirror(B(12, 4, 26, 1), 'glow', 20, 158, hz * 0.78, 0.32, 0, 0);
    k.mirror(SP([-30, 20, 30, 20, 24, -24, -26, -24], 8, 2), 'trim', 0, 112, hz * 0.97);
    // reactor housing on the chest
    const core = d.core || 'hex', fx = 2 + cx / 2;
    if (core === 'hex') { k.add(cyl(27, 27, 10, 6), 'trim', fx, 112, 0, PI / 6, 0, PI / 2); k.add(torus(19, 6, 10, 24), 'frame', fx + 4, 112, 0, 0, PI / 2); k.add(cyl(17, 17, 6, 24), 'glow', fx + 2, 112, 0, 0, 0, PI / 2); }
    else if (core === 'vent') { for (let i = 0; i < 5; i++) { k.add(B(8, 7, cz * 0.4, 2), 'glow', fx - 2, 92 + i * 11, 0); k.add(B(10, 4, cz * 0.44, 1), 'frame', fx, 97.5 + i * 11, 0); } k.mirror(B(14, 56, 14, 3), 'trim', fx, 114, cz * 0.24); }
    else if (core === 'vee') { k.mirror(B(6, 8, 56, 3), 'glow', fx + 1, 112, 20, -0.6, 0, 0); k.mirror(B(8, 12, 66, 3), 'trim', fx - 1, 114, 25, -0.6, 0, 0); k.add(cyl(11, 11, 8, 18), 'glow', fx + 1, 96, 0, 0, 0, PI / 2); k.add(torus(13, 4, 8, 20), 'trim', fx + 3, 96, 0, 0, PI / 2); }
    else if (core === 'ring') { k.add(torus(30, 4, 8, 32), 'trim', fx + 1, 112, 0, 0, PI / 2); k.add(torus(23, 5, 10, 32), 'glow', fx + 3, 112, 0, 0, PI / 2); for (let i = 0; i < 4; i++) k.add(B(4, 42, 4, 1), 'frame', fx + 5, 112, 0, i * PI / 4, 0, 0); }
    else if (core === 'twin') { for (const z of [-15, 15]) { k.add(cyl(13, 13, 10, 18), 'trim', fx, 112, z, 0, 0, PI / 2); k.add(cyl(9, 9, 6, 18), 'glow', fx + 3, 112, z, 0, 0, PI / 2); } k.add(B(8, 36, 8, 2), 'frame', fx + 2, 112, 0); }
    else { k.add(torus(26, 7, 10, 28), 'trim', fx + 2, 114, 0, 0, PI / 2); k.add(cyl(21, 21, 8, 28), 'glow', fx + 2, 114, 0, 0, 0, PI / 2); }
    // back: thruster pack (every robot) plus its signature piece
    k.add(B(40, 80, 92, 5), 'frame', -52, 114, 0);
    k.add(SP([-12, 40, 12, 44, 14, -30, -10, -40], cz * 0.62, 3), 'main', -70, 122, 0);
    for (let i = 0; i < 3; i++) k.add(B(4, 5, 36, 1), 'glow', -83, 100 + i * 9, 0);
    k.add(DP(42, 25, 0, 0), 'decal', -84.2, 146, 0, 0, -PI / 2, 0);
    if (S.back === 'stacks') {
      k.mirror(cyl(15, 15, 84, 16), 'frame', -66, 172, 40); k.mirror(cyl(17, 17, 10, 16), 'dark', -66, 216, 40); k.mirror(cyl(12, 12, 3, 16), 'glow', -66, 222, 40);
      k.mirror(B(20, 6, 30, 2), 'trim', -66, 150, 40); k.mirror(cyl(17, 12, 30, 16), 'frame', -84, 80, 30, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -90, 68, 30, 0, 0, -0.45);
    } else if (S.back === 'wings') {
      k.mirror(SP([0, 0, 18, 10, 8, 120, -6, 128], 6, 2), 'main', -52, 120, 28, 0.45, 0, 0.6);
      k.mirror(SP([0, 0, 10, 6, 6, 96, -2, 100], 7, 1), 'trim', -56, 124, 31, 0.45, 0, 0.6);
      k.mirror(cyl(14, 11, 26, 14), 'frame', -66, 88, 20, 0, 0, -0.45); k.mirror(cyl(10, 10, 3, 14), 'glow', -71, 78, 20, 0, 0, -0.45);
    } else if (S.back === 'fins') { // three swept dorsal fins
      for (let i = 0; i < 3; i++) k.add(SP([0, 0, 22, 8, -12, 92 - i * 18, -26, 82 - i * 18], 4, 1), i === 1 ? 'trim' : 'main', -62 - Math.abs(i - 1) * 8, 132, (i - 1) * 24, 0, 0, 0.42);
      k.mirror(cyl(17, 12, 30, 16), 'frame', -78, 84, 26, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -84, 72, 26, 0, 0, -0.45);
    } else if (S.back === 'reactor') { // a big glowing power cell
      k.add(cyl(26, 26, 92, 18), 'frame', -80, 132, 0); for (let i = 0; i < 3; i++) k.add(torus(27, 3, 6, 24), 'glow', -80, 102 + i * 28, 0, PI / 2); k.add(dome(26, 18, 8), 'trim', -80, 178, 0); k.add(cyl(28, 28, 8, 18), 'trim', -80, 88, 0);
      k.mirror(cyl(17, 12, 30, 16), 'frame', -76, 84, 34, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -82, 72, 34, 0, 0, -0.45);
    } else if (S.back === 'dorsal') { // one tall dorsal fin, like a killer whale's
      k.add(SP([30, 0, -40, 0, -66, 150, -50, 160], 12, 3), 'main', -50, 150, 0); k.add(SP([22, 2, 6, 2, -46, 152, -50, 156], 13, 1), 'glow', -50, 150, 0);
      k.add(SP([-6, 0, -56, 0, -52, 22, -14, 20], 60, 3), 'light', -46, 140, 0);
      k.mirror(cyl(17, 12, 30, 16), 'frame', -78, 84, 26, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -84, 72, 26, 0, 0, -0.45);
    } else if (S.back === 'glaive') { // the twin-bladed glaive, slung diagonally across the back
      const th = 0.85, gc = Math.cos(th), gs = Math.sin(th);
      k.add(cyl(4.5, 4.5, 250, 10), 'frame', -78, 140, 0, th, 0, 0); k.add(cyl(7, 7, 24, 10), 'trim', -78, 140, 0, th, 0, 0);
      for (const e of [1, -1]) { const ey = 140 + e * 125 * gc, ez = e * 125 * gs, a = e > 0 ? th : th + PI;
        k.add(cone(11, 76, 4), 'trim', -78, ey + e * 36 * gc, ez + e * 36 * gs, a, 0, 0); k.add(B(4, 50, 3, 1), 'glow', -71, ey + e * 30 * gc, ez + e * 30 * gs, a, 0, 0);
        k.add(B(9, 10, 34, 2), 'dark', -78, ey, ez, th, 0, 0); }
      k.mirror(cyl(17, 12, 30, 16), 'frame', -78, 84, 26, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -84, 72, 26, 0, 0, -0.45);
    } else if (S.back === 'railgun') { // a long rail cannon riding over the near shoulder
      k.add(B(54, 36, 30, 4), 'frame', -48, 178, 40); k.add(B(92, 38, 42, 5), 'main', -30, 214, 44); k.add(B(72, 6, 44, 1), 'trim', -30, 234, 44);
      for (const dz of [-11, 11]) k.add(B(236, 14, 9, 3), 'dark', 74, 214, 44 + dz);
      k.add(B(224, 5, 5, 1), 'glow', 78, 214, 44); for (let i = 0; i < 3; i++) k.add(B(9, 32, 34, 2), 'trim', 34 + i * 54, 214, 44);
      k.add(cyl(14, 14, 18, 14), 'frame', 194, 214, 44, 0, 0, PI / 2); k.add(cyl(8, 8, 2, 14), 'glow', 204, 214, 44, 0, 0, PI / 2);
      k.mirror(cyl(17, 12, 30, 16), 'frame', -78, 84, 26, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -84, 72, 26, 0, 0, -0.45);
    } else { k.mirror(cyl(17, 12, 30, 16), 'frame', -78, 84, 26, 0, 0, -0.45); k.mirror(cyl(12, 12, 4, 16), 'glow', -84, 72, 26, 0, 0, -0.45); }
    k.into(torso);
    // reactor heart: spins (hex/sun) or pulses
    const heart = grp(torso, 'heart', fx + 6, core === 'vee' ? 96 : core === 'sun' ? 114 : 112, 0);
    k = new Kit();
    if (core === 'hex' || core === 'sun') { for (let i = 0; i < 6; i++) k.add(B(3, 26, 6, 1), 'frame', 0, 0, 0, i / 6 * PI, 0, 0); k.add(sph(7, 12, 8), 'white', 2, 0, 0); }
    else k.add(sph(core === 'vee' ? 6 : 4, 12, 8), 'white', 0, 0, 0);
    k.into(heart);
    if (core === 'sun' || S.back === 'halo') { // rotating sun rays (chest) and halo (back)
      const rays = grp(torso, 'rays', fx + 6, 114, 0); k = new Kit(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add(cone(4, 18, 4), 'accent', 0, Math.cos(a) * 34, Math.sin(a) * 34, a, 0, 0); } k.into(rays);
      const halo = grp(torso, 'halo', -88, 156, 0); k = new Kit(); k.add(torus(62, 5, 8, 48), 'trim', 0, 0, 0, 0, PI / 2); k.add(torus(54, 2, 6, 48), 'glow', 0, 0, 0, 0, PI / 2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(cone(5, 26, 4), 'trim', 0, Math.cos(a) * 76, Math.sin(a) * 76, a, 0, 0); } k.into(halo);
    }
    const jp = S.back === 'stacks' ? [[-92, 66, 30], [-92, 66, -30]] : S.back === 'wings' ? [[-72, 76, 20], [-72, 76, -20]] : [[-86, 70, 26], [-86, 70, -26]];
    for (const [x, y, z] of jp) { const f = flame('jet'); f.position.set(x, y, z); f.rotation.z = -0.45; torso.add(f); }
    // extra machinery: side cooling vents, back cables, chest bolts, waist gear
    k = new Kit();
    for (const sd of [1, -1]) { for (let i = 0; i < 5; i++) { k.add(B(26, 3, 6, 1), 'frame', 2, 96 + i * 8, sd * (hz * 0.97 + 5)); k.add(B(22, 2, 4, 0.5), 'glow', 2, 100 + i * 8, sd * (hz * 0.97 + 3.5)); }
      const cab = new THREE.CatmullRomCurve3([new THREE.Vector3(-60, 150, sd * 30), new THREE.Vector3(-48, 168, sd * (hz * 0.55)), new THREE.Vector3(-20, 160, sd * (S.sh - 22))]); k.add(new THREE.TubeGeometry(cab, 10, 4, 6), 'black');
      const cab2 = new THREE.CatmullRomCurve3([new THREE.Vector3(-56, 92, sd * 34), new THREE.Vector3(-40, 70, sd * 30), new THREE.Vector3(-14, 44, sd * 24)]); k.add(new THREE.TubeGeometry(cab2, 8, 3, 6), 'black');
      for (const [bx, by] of [[4, 22], [4, -22]]) k.add(cyl(2.2, 2.2, 3, 8), 'chrome', fz + 16.5, 137 + by * 0.5, sd * (hz * 0.55 + bx), 0, 0, PI / 2); }
    k.add(torus(28 * w, 2.5, 6, 32), 'chrome', 0, 46, 0, PI / 2); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.add(B(5, 6, 5, 1), 'frame', Math.cos(a) * 29 * w, 46, Math.sin(a) * 29 * w); }
    k.into(torso);
    // ----- head -----
    const head = grp(torso, 'head', 8, S.headY, 0);
    k = new Kit();
    if (S.head === 'crest') {
      k.add(B(40, 30, 36, 6), 'main', 2, 18, 0); k.add(FP([-15, 10, 15, 10, 17, -6, 9, -15, -9, -15, -17, -6], 10, 2), 'light', 19, 14, 0);
      k.mirror(B(5, 5, 14, 1.5), 'glow', 25, 21, 8, 0, 0.3, 0); k.add(TP([-4, -19, 22, -17, 28, 0, 22, 17, -4, 19], 6, 2), 'trim', 2, 33, 0);
      k.add(SP([22, 30, 30, 40, -2, 64, -18, 58, -6, 36], 5, 1.5), 'trim'); k.mirror(SP([-10, 0, 20, 0, 24, 14, -6, 20], 8, 2), 'trim', 8, 6, 19); k.add(B(16, 10, 22, 2), 'frame', 18, 3, 0);
      k.mirror(cyl(9, 9, 10, 14), 'frame', -2, 20, 21, PI / 2); k.mirror(torus(8, 2, 6, 14), 'glow', -2, 20, 26); k.add(cyl(1.5, 1, 40, 6), 'chrome', -12, 46, -14, 0, 0, -0.3);
    } else if (S.head === 'bunker') {
      k.add(B(50, 28, 56, 6), 'main', 6, 14, 0); k.add(B(5, 6, 42, 2), 'glow', 31, 17, 0); k.add(TP([0, -30, 26, -28, 30, 0, 26, 28, 0, 30], 9, 2), 'trim', 10, 26, 0);
      k.add(FP([-20, 6, 20, 6, 16, -10, -16, -10], 12, 2), 'frame', 26, 5, 0); k.mirror(B(26, 22, 8, 2), 'dark', 4, 12, 28); k.mirror(cyl(6, 6, 30, 10), 'frame', -14, 36, 18); k.mirror(sph(4, 8, 6), 'glow', -14, 52, 18);
    } else if (S.head === 'fins') {
      k.add(B(46, 26, 30, 6), 'main', 4, 18, 0); k.mirror(B(6, 5, 16, 1.5), 'glow', 27, 21, 7, 0, -0.35, 0); k.add(FP([-10, 8, 10, 8, 8, -8, 0, -14, -8, -8], 10, 2), 'light', 22, 10, 0);
      k.mirror(SP([10, 0, 40, 4, -40, 30, -20, 6], 5, 1.5), 'trim', -2, 16, 16, 0, 0.18, 0); k.add(SP([20, 28, 0, 48, -30, 40, -6, 28], 4, 1), 'light');
    } else if (S.head === 'visor') { // a wide wraparound visor
      k.add(B(44, 30, 42, 8), 'main', 2, 18, 0); k.add(B(6, 9, 40, 2), 'glow', 24, 20, 0); k.add(TP([-6, -21, 24, -19, 28, 0, 24, 19, -6, 21], 6, 2), 'trim', 2, 34, 0);
      k.mirror(cyl(8, 8, 12, 12), 'frame', 0, 18, 23, PI / 2); k.mirror(cyl(1.5, 1, 34, 6), 'chrome', -4, 40, 23, 0, 0, -0.2); k.add(B(14, 10, 26, 2), 'dark', 16, 4, 0);
    } else if (S.head === 'horned') { // swept-forward horns
      k.add(B(42, 32, 38, 7), 'main', 2, 18, 0); k.mirror(B(5, 5, 12, 1.5), 'glow', 24, 22, 9, 0, 0.25, 0); k.add(FP([-12, 10, 12, 10, 12, -8, 0, -14, -12, -8], 10, 2), 'light', 20, 12, 0);
      k.mirror(cone(7, 46, 8), 'trim', 4, 40, 20, 0.5, 0, -0.55); k.mirror(cone(4, 24, 6), 'light', 14, 60, 31, 0.9, 0, -1.0);
    } else if (S.head === 'knight') { // a closed helm with eye slits and a plume
      k.add(B(40, 38, 36, 8), 'main', 2, 20, 0); for (let i = 0; i < 4; i++) k.add(B(4, 3, 26, 1), 'glow', 22, 10 + i * 6, 0);
      k.add(SP([-20, 38, 14, 40, 8, 80, -24, 72], 4, 1.5), 'accent'); k.add(B(12, 8, 40, 2), 'trim', 18, 34, 0); k.mirror(B(26, 22, 6, 2), 'dark', 2, 16, 20);
    } else if (S.head === 'dome') { // a smooth rounded dome with a wide eye band
      k.add(sph(25, 20, 12), 'main', 2, 20, 0, 0, 0, 0, 1.08, 0.86, 1); k.add(B(30, 14, 38, 5), 'frame', 6, 6, 0);
      k.add(B(7, 6, 36, 2), 'glow', 26, 20, 0); k.mirror(sph(8, 12, 8), 'light', 19, 28, 12, 0, 0, 0, 1.1, 0.6, 1.2);
      k.add(FP([-12, 6, 12, 6, 10, -8, -10, -8], 10, 2), 'light', 22, 4, 0); k.add(cyl(1.5, 1, 30, 6), 'chrome', -10, 44, -12, 0, 0, -0.3);
    } else if (S.head === 'crescent') { // a slim duelist's helm crowned with a crescent
      k.add(B(38, 30, 32, 7), 'main', 2, 18, 0); k.add(FP([-12, 10, 12, 10, 13, -8, 0, -18, -13, -8], 10, 2), 'light', 19, 12, 0);
      k.mirror(B(6, 4, 12, 1.5), 'glow', 23, 21, 7, 0, 0.35, 0); k.add(B(12, 6, 30, 2), 'trim', 12, 34, 0);
      k.add(torus(24, 3.4, 6, 28, PI), 'trim', 8, 60, 0, 0, PI / 2, PI); k.add(torus(24, 1.4, 4, 28, PI), 'glow', 11, 60, 0, 0, PI / 2, PI);
    } else if (S.head === 'scope') { // a boxy sensor head with a long targeting scope
      k.add(B(44, 28, 40, 6), 'main', 2, 16, 0); k.add(B(6, 7, 30, 2), 'glow', 25, 18, -2); k.add(TP([-6, -20, 24, -18, 26, 0, 24, 18, -6, 20], 6, 2), 'trim', 2, 30, 0);
      k.add(cyl(7, 7, 56, 12), 'frame', 18, 26, 25, 0, 0, PI / 2); k.add(cyl(9, 9, 6, 12), 'trim', 46, 26, 25, 0, 0, PI / 2); k.add(cyl(5.5, 5.5, 2, 12), 'glow', 50, 26, 25, 0, 0, PI / 2);
      k.add(B(16, 10, 26, 2), 'dark', 14, 2, 0); k.add(cyl(1.5, 1, 34, 6), 'chrome', -8, 44, -14, 0, 0, -0.25);
    } else {
      k.add(B(42, 32, 36, 7), 'main', 2, 20, 0); k.add(FP([-14, 12, 14, 12, 15, -8, 0, -16, -15, -8], 10, 2), 'light', 20, 14, 0); k.add(B(5, 5, 28, 1.5), 'glow', 25, 22, 0);
      k.add(SP([24, 30, 26, 72, 8, 76, -10, 36], 5, 1.5), 'trim'); k.mirror(SP([18, 26, 10, 58, -2, 56, -6, 30], 4, 1), 'trim', 0, 0, 14, 0, 0.25, 0);
    }
    k.into(head); head.scale.setScalar(1.18);
    // ----- arms -----
    for (const side of [1, -1]) {
      const nm = side > 0 ? 'N' : 'F', sh = grp(torso, 'sh' + nm, 0, 134, side * S.sh);
      const paul = grp(sh, 'paul' + nm); k = new Kit();
      const dface = (x, y, z, w2, h2, col, row) => k.add(DP(w2, h2, col, row), 'decal', x, y, z, 0, side > 0 ? 0 : PI, 0);
      if (S.paul === 'round') {
        k.add(dome(44, 28, 10), 'main', 0, 10, side * 14, 0, 0, 0, 1.2, 0.9, 1); k.add(cyl(48, 48, 14, 28), 'trim', 0, 4, side * 14, 0, 0, 0, 1.2, 1, 1);
        k.add(SP([-44, 0, 40, 0, 28, 12, -34, 14], 8, 2), 'trim', 0, 44, side * 14); k.add(B(62, 30, 8, 3), 'light', 2, -8, side * 56); k.add(B(14, 5, 4, 1), 'glow', 30, 12, side * 58);
        dface(-2, -8, side * 60.6, 30, 18, 0, 0);
      } else if (S.paul === 'pods') {
        k.add(B(92, 46, 74, 8), 'main', 0, 14, side * 14); k.add(B(70, 46, 60, 6), 'dark', -4, 54, side * 12);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { k.add(cyl(7, 7, 8, 12), 'frame', 33, 42 + i * 13, side * 12 + (j - 1) * 17, 0, 0, PI / 2); k.add(cone(5, 10, 10), 'accent', 39, 42 + i * 13, side * 12 + (j - 1) * 17, 0, 0, -PI / 2); }
        k.add(B(94, 8, 76, 2), 'trim', 0, 32, side * 14); dface(-4, 12, side * 51.6, 46, 16, 1, 0); dface(-2, 56, side * 42.6, 30, 18, 0, 0);
      } else if (S.paul === 'blade') {
        k.add(B(66, 36, 56, 6), 'main', 0, 12, side * 10); k.add(SP([-30, 0, 34, 6, 10, 60, -40, 30], 8, 2), 'trim', 0, 18, side * 30, side * 0.3, 0, 0); k.add(B(10, 5, 4, 1), 'glow', 24, 14, side * 38);
        dface(-6, 8, side * 38.6, 26, 15, 0, 0);
      } else if (S.paul === 'spikes') { // dome guards lined with spikes
        k.add(dome(42, 28, 10), 'main', 0, 8, side * 12, 0, 0, 0, 1.15, 0.9, 1); k.add(cyl(44, 44, 12, 28), 'trim', 0, 3, side * 12, 0, 0, 0, 1.15, 1, 1);
        for (let i = 0; i < 4; i++) k.add(cone(7, 32, 6), 'light', -24 + i * 16, 42, side * (16 + (i % 2) * 8), side * 0.25, 0, 0);
        dface(-4, -2, side * 54.6, 28, 16, 0, 0);
      } else if (S.paul === 'shield') { // big flat slab shields
        k.add(B(70, 40, 50, 6), 'main', 0, 10, side * 10); k.add(B(84, 92, 10, 3), 'trim', 4, 2, side * 40); k.add(B(70, 6, 12, 1), 'glow', 4, 34, side * 45);
        dface(4, -4, side * 45.6, 40, 22, 0, 0);
      } else {
        k.add(dome(42, 28, 10), 'main', 0, 8, side * 12, 0, 0, 0, 1.15, 0.9, 1); k.add(cyl(44, 44, 12, 28), 'trim', 0, 3, side * 12, 0, 0, 0, 1.15, 1, 1);
        for (let i = 0; i < 3; i++) k.add(B(64 - i * 12, 7, 60 - i * 6, 2), i % 2 ? 'light' : 'trim', -12 - i * 8, 40 + i * 7, side * 12, 0, 0, -0.25 - i * 0.12);
        dface(-4, -2, side * 54.6, 28, 16, 0, 0);
      }
      k.into(paul);
      k = new Kit(); k.add(torus(26 * Lm, 4, 8, 28), 'frame', 0, 0, side * 6, 0, 0, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(B(6, 6, 7, 1), 'chrome', Math.cos(a) * 29 * Lm, Math.sin(a) * 29 * Lm, side * 6); } k.into(grp(sh, 'gear' + nm));
      const up = grp(sh, 'up' + nm); up.rotation.order = 'YXZ'; k = new Kit(); grp(up, 'pa' + nm + '0', -20 * Lm, -10, side * 10);
      k.add(sph(21 * Lm, 16, 10), 'frame'); k.add(cyl(16 * Lm, 14 * Lm, 50, 10), 'frame', 0, -32, 0);
      k.add(L8([[23, -8], [26, -18], [25, -38], [21, -52]], Lm), 'main', 0, 0, 0, 0, PI / 8, 0);
      k.add(FP([-12, 18, 12, 18, 14, -14, 0, -22, -14, -14], 10, 2), 'light', 23 * Lm, -28, 0); k.add(B(30, 34, 8, 3), 'trim', 0, -28, side * 25 * Lm);
      k.add(cyl(3.5, 3.5, 40, 8), 'chrome', -20 * Lm, -34, 0); k.add(cyl(17 * Lm, 17 * Lm, 46 * Lm, 16), 'frame', 0, -64, 0, PI / 2);
      k.add(SP([-6, 14, 10, 12, 14, -4, 0, -20, -14, -2], 28 * Lm, 2), 'dark', -16 * Lm, -62, 0);
      k.into(up);
      const el = grp(up, 'el' + nm, 0, -64, 0); k = new Kit(); grp(el, 'pb' + nm + '0', -24 * Lm, -34, side * 10);
      k.add(L8([[22, -2], [29, -14], [32, -34], [30, -50], [25, -60]], Lm), 'main', 0, 0, 0, 0, PI / 8, 0);
      k.add(FP([-16, 24, 16, 24, 18, -22, 0, -30, -18, -22], 12, 2.5), 'light', 30 * Lm, -30, 0); k.add(B(40, 42, 9, 3), 'trim', 0, -32, side * 32 * Lm);
      k.add(DP(30, 10, 1, 0), 'decal', 0, -46, side * (32 * Lm + 5.2), 0, side > 0 ? 0 : PI, 0);
      k.add(torus(23 * Lm, 4, 8, 16), 'frame', 0, -58, 0, PI / 2); k.add(B(12, 4, 4, 1), 'glow', 22 * Lm, -12, side * 22 * Lm);
      if (id === 'aegis' && side > 0) { k.add(cyl(11, 13, 54, 16), 'frame', -14, -30, 30 * Lm); k.add(torus(12, 2.5, 6, 16), 'glow', -14, -44, 30 * Lm, PI / 2); }
      if (id === 'kestrel') { k.add(B(10, 54, 10, 2), 'frame', 26, -30, side * 12); k.add(B(4, 40, 4, 1), 'glow', 32, -30, side * 12); }
      if (id === 'solaris' && side > 0) { k.add(B(14, 50, 14, 3), 'trim', 22, -30, 0); k.add(B(4, 44, 4, 1), 'glow', 30, -30, 0); }
      if (id === 'anvil') k.add(B(20, 40, 30, 3), 'dark', -26, -30, 0);
      if (id === 'orca' && side > 0) { k.add(cyl(9, 10, 64, 12), 'frame', 2, -34, 31 * Lm); k.add(cone(8, 26, 4), 'light', 2, -79, 31 * Lm, PI, 0, 0); k.add(B(3, 44, 3, 1), 'glow', 11, -34, 31 * Lm); } // harpoon launcher
      if (id === 'halberd') { k.add(SP([0, 4, 14, -6, 10, -66, -2, -74], 4, 1), 'trim', 24, 0, side * 10); k.add(B(3, 46, 3, 1), 'glow', 33, -34, side * 10); } // forearm blades
      if (id === 'tempest' && side > 0) { for (const dz of [-9, 9]) k.add(B(8, 70, 7, 2), 'dark', 24, -36, dz); k.add(B(4, 66, 4, 1), 'glow', 27, -36, 0); } // rail barrel
      k.into(el);
      const hand = grp(el, 'hand' + nm, 0, -62, 0), fist = grp(hand, 'fist' + nm), open = grp(hand, 'open' + nm); open.visible = false; hand.scale.setScalar(S.hand);
      k = new Kit(); // clenched fist: palm, knuckle guard, curled fingers, thumb across
      k.add(B(28, 28, 34, 4), 'frame', 2, -14, 0); k.add(B(14, 12, 38, 3), 'main', 16, -6, 0);
      for (let i = 0; i < 4; i++) { const z = -13.5 + i * 9; k.add(B(11, 12, 8, 2), 'frame', 16, -29, z, 0, 0, 0.2); k.add(B(10, 10, 7.5, 2), 'frame', 20, -20, z, 0, 0, 1.1); k.add(B(5, 7, 7, 1.5), 'black', 22, -33, z); }
      k.add(B(10, 8, 22, 2), 'frame', 21, -14, -side * 8, 0, 0, 0.3); k.add(B(9, 18, 10, 2), 'frame', 10, -16, -side * 19, side * 0.25, 0, 0);
      k.into(fist);
      k = new Kit(); // open hand: fingers spread to grab
      k.add(B(18, 32, 36, 4), 'frame', 0, -16, 0); k.add(B(8, 26, 38, 2), 'main', 10, -14, 0);
      for (let i = 0; i < 4; i++) { const z = -13.5 + i * 9; k.add(B(8, 18, 7, 2), 'frame', 6, -38, z, 0, 0, 0.25); k.add(B(7, 16, 6.5, 2), 'black', 12, -54, z, 0, 0, 0.5); }
      k.add(B(9, 22, 9, 2), 'frame', 12, -14, -side * 22, side * 0.5, 0, 0.4);
      k.into(open);
      if (side > 0) { // weapon + held-item mounts on the near (right) arm
        const thrust = flame('thrust'); thrust.position.y = 6; thrust.rotation.z = PI; el.add(thrust);
        const cannon = grp(el, 'cannon', 0, -40, 0); cannon.visible = false;
        k = new Kit(); k.add(cyl(15, 13, 1, 18, true), 'frame', 0, -0.5, 0); k.into(grp(cannon, 'barrel'));
        const muzzle = new THREE.Mesh(sph(11, 14, 10), null); muzzle.name = 'muzzle'; muzzle.userData.slot = 'white'; cannon.add(muzzle);
        const ring = new THREE.Mesh(torus(16, 3, 8, 22), null); ring.name = 'cring'; ring.rotation.x = PI / 2; ring.userData.slot = 'glow'; cannon.add(ring);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 18).translate(0, -0.5, 0), null); blade.name = 'blade'; blade.userData.slot = 'glow'; blade.position.y = -32; hand.add(blade);
        const bcore = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 7).translate(0, -0.5, 0), null); bcore.name = 'bcore'; bcore.userData.slot = 'white'; bcore.position.y = -32; hand.add(bcore);
        const hold = grp(hand, 'hold', 0, -15, 0); hold.rotation.z = -PI / 2;
      }
    }
    // ----- legs -----
    for (const side of [1, -1]) {
      const nm = side > 0 ? 'N' : 'F', th = grp(hips, 'th' + nm, 0, -4, side * 36 * w); k = new Kit();
      k.add(sph(24 * Lm, 16, 10), 'frame'); k.add(cyl(18 * Lm, 15 * Lm, 70, 10), 'frame', 0, -38, 0);
      k.add(L8([[25, -4], [29, -18], [30, -40], [26, -60], [22, -72]], Lm), 'main', 0, 0, 0, 0, PI / 8, 0);
      k.add(SP([0, 0, 16, -6, 12, -56, 0, -64], 42 * Lm, 2.5), 'light', 21 * Lm, -6, 0);
      k.add(FP([-22, 10, 22, 10, 18, -30, -18, -34], 8, 2), 'main', 30 * Lm, 8, 0, 0, 0, -0.12);
      k.add(SP([-26, 10, 26, 10, 22, -38, -20, -42], 8, 2), 'trim', 2, -12, side * 31 * Lm, side * 0.1, 0, 0);
      k.add(DP(24, 14, 1, 1), 'decal', 4, -22, side * (31 * Lm + 5.6), side * 0.1, side > 0 ? 0 : PI, 0);
      k.add(cyl(4, 4, 52, 8), 'chrome', -21 * Lm, -40, 0); k.add(cyl(7, 7, 12, 10), 'frame', -21 * Lm, -12, 0);
      k.into(th); grp(th, 'pa' + nm + '1', -24 * Lm, -24, 0); grp(th, 'pa' + nm + '3', 22 * Lm, -30, side * 16 * Lm);
      const kn = grp(th, 'kn' + nm, 0, -78, 0); k = new Kit(); grp(kn, 'pb' + nm + '1', -28 * Lm, -34, 0); grp(kn, 'pa' + nm + '2', -26 * Lm, -50, side * 12 * Lm); grp(kn, 'pb' + nm + '3', 28 * Lm, -20, side * 16 * Lm);
      k.add(cyl(18 * Lm, 18 * Lm, 50 * Lm, 16), 'frame', 0, 0, 0, PI / 2);
      k.add(SP([-6, 24, 14, 20, 28, 0, 14, -24, -6, -20], 40 * Lm, 2.5), 'light', 14 * Lm, 0, 0); k.add(B(6, 8, 10, 2), 'glow', 42 * Lm, 0, 0);
      k.add(L8([[22, -4], [25, -22], [29, -44], [32, -64], [33, -76]], Lm), 'main', 0, 0, 0, 0, PI / 8, 0);
      k.add(SP([0, 0, 12, -4, 14, -58, 0, -66], 40 * Lm, 2.5), 'light', 27 * Lm, -8, 0); k.add(B(28, 42, 42 * Lm, 4), 'dark', -22 * Lm, -30, 0);
      k.add(cyl(13, 10, 22, 14), 'frame', -32 * Lm, -58, 0, 0, 0, 0.5); k.add(cyl(9, 9, 3, 14), 'glow', -38 * Lm, -67, 0, 0, 0, 0.5);
      k.mirror(cyl(3, 3, 60, 8), 'chrome', -14 * Lm, -44, 18 * Lm);
      k.into(kn);
      const an = grp(kn, 'an' + nm, 0, -82, 0); k = new Kit(); grp(an, 'pb' + nm + '2', -30 * Lm, -6, side * 12 * Lm);
      k.add(sph(17 * Lm, 14, 10), 'frame');
      k.add(SP([-38, 0, 36, 0, 58, -8, 64, -24, -38, -24, -44, -12], 54 * Lm, 2.5), 'frame', 6, -2, 0);
      k.add(SP([22, 4, 46, -1, 62, -10, 62, -18, 22, -18], 56 * Lm, 2.5), 'main', 6 * Lm, -2, 0);
      k.add(B(24, 22, 44 * Lm, 3), 'dark', -30 * Lm, -12, 0); k.mirror(SP([-16, 10, 18, 10, 20, -14, -18, -16], 10, 2), 'main', 2, -4, 28 * Lm);
      k.add(B(104 * Lm, 5, 56 * Lm, 1.5), 'black', 10, -27, 0);
      k.into(an);
    }
    shade(root);
    return (TEMPLATES[key] = { root });
  }
  function materials(c, spec) {
    const F = FORGE, M = {
      main: F.armor(c.main), light: F.armor(c.light, { wear: 0.4 }), dark: F.armor(c.dark, { rough: 0.55 }), trim: F.armor(c.trim, { wear: 0.75 }),
      accent: F.armor(c.accent, { wear: 0.3 }), frame: F.metal('#2a2e35', 0.42, 0.9), chrome: F.metal('#cfd4da', 0.16, 1), black: STD(0x111317, 0.2, 0.82),
      glow: GLOW(c.glow), white: GLOW(0xffffff),
      flame: new THREE.MeshBasicMaterial({ color: c.glow, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      decal: new THREE.MeshStandardMaterial({ map: decalTex(spec), alphaTest: 0.5, roughness: 0.55, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    };
    M.accent.emissive.set(c.accent); M.accent.emissiveIntensity = 0.18;
    M.armors = [M.main, M.light, M.dark, M.trim, M.accent]; M.all = [M.main, M.light, M.dark, M.trim, M.accent, M.frame, M.chrome, M.black];
    return M;
  }
  function build(m) {
    const c = m.cols || MECHS[m.id].cols, spec = specOf(m.id), T = template(spec), root = T.root.clone(true), M = materials(c, spec);
    root.traverse(o => { if (o.isMesh) o.material = M[o.userData.slot] || M.frame; });
    const by = n => root.getObjectByName(n), R = { root, mats: M, cols: c, id: m.id };
    for (const n of ['hips', 'torso', 'head', 'heart', 'rays', 'halo', 'cannon', 'barrel', 'muzzle', 'cring', 'blade', 'bcore', 'hold', 'thrust']) R[n] = by(n);
    R.jets = []; root.traverse(o => { if (o.name === 'jet') R.jets.push(o); });
    const arm = n => ({ sh: by('sh' + n), paul: by('paul' + n), up: by('up' + n), el: by('el' + n), hand: by('hand' + n), fist: by('fist' + n), open: by('open' + n) });
    const leg = n => ({ th: by('th' + n), kn: by('kn' + n), an: by('an' + n) });
    R.armN = arm('N'); R.armF = arm('F'); R.legN = leg('N'); R.legF = leg('F');
    // live hydraulic pistons: a housing on one joint and a chrome rod on the next, re-aimed every frame so they slide as limbs bend
    R.pistons = []; const hg = FORGE.cyl(7, 7, 1, 10).translate(0, 0.5, 0), rg = FORGE.cyl(3.2, 3.2, 1, 8).translate(0, 0.5, 0);
    for (const n of ['N', 'F']) for (let i = 0; i < 4; i++) { const a = by('pa' + n + i), b = by('pb' + n + i); if (!a || !b) continue; const h = new THREE.Mesh(hg, M.frame), r = new THREE.Mesh(rg, M.chrome); h.castShadow = r.castShadow = true; root.add(h, r); R.pistons.push({ a, b, h, r, L: i === 0 ? 30 : 36 }); }
    R.pv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    return R;
  }
  // forward reach of a fist (0 = guard, 1 = arm straight out) from the 2D shoulder/elbow angles
  const reach = (a, e) => clamp(((Math.sin(a) * 64 + Math.sin(a + e) * 88) / 152 - 0.66) / 0.34, 0, 1);
  function update(m, R) {
    const d = MECHS[m.id], p = m.pose, s = d.scale, t = Game.t;
    if (m.is3) { R.root.position.set(m.x, m.y, m.z); R.root.rotation.set(0, m.yaw, -p.tilt); }
    else { R.root.position.set(m.x, -m.yOff, 0); R.root.rotation.set(0, m.face > 0 ? 0 : Math.PI, -p.tilt); }
    R.root.scale.setScalar(s);
    const ly = m.is3 ? (m.legYaw || 0) : 0, eN = reach(p.aN, p.eN), eF = reach(p.aF, p.eF), twist = (eN - eF) * 0.42;
    R.hips.position.y = 152 - p.crouch - (m.bob || 0); R.hips.rotation.y = ly;
    R.torso.rotation.set(0, -ly + twist, -p.lean);
    R.head.rotation.set(0, -twist * 0.7, -p.head);
    const open = m.state === 'pickup' || m.state === 'grabbed';
    for (const [A, a, e, ex, sd] of [[R.armN, p.aN, p.eN, eN, 1], [R.armF, p.aF, p.eF, eF, -1]]) {
      A.up.rotation.set(-sd * (0.12 - 0.08 * ex), sd * (0.14 + 0.12 * ex), a); A.el.rotation.z = e;
      A.paul.rotation.z = clamp(a, -0.6, 2.4) * 0.28; A.fist.visible = !open; A.open.visible = open;
    }
    for (const [L, h, k, sd] of [[R.legN, p.hN, p.kN, 1], [R.legF, p.hF, p.kF, -1]]) { L.th.rotation.set(-sd * 0.05, 0, h); L.kn.rotation.z = -k; L.an.rotation.set(sd * 0.05, 0, k - h); }
    // weapons and effects
    const cn = p.cannon, A = R.armN;
    if (R.cannon) { R.cannon.visible = cn > 0.02; if (R.cannon.visible) { const Lc = 30 + 72 * cn; R.barrel.scale.set(1, Lc, 1); R.muzzle.position.y = -Lc; R.cring.position.y = -Lc * 0.7; R.muzzle.scale.setScalar(0.7 + p.glow * 1.3); } if (cn >= 0.5) A.fist.visible = A.open.visible = false; }
    if (R.blade) { R.blade.visible = R.bcore.visible = p.blade > 0.02; if (R.blade.visible) { R.blade.scale.y = 190 * p.blade; R.bcore.scale.y = 190 * p.blade; } }
    if (R.thrust) { R.thrust.visible = p.thrust > 0.05; if (R.thrust.visible) { const L = 60 + 80 * p.thrust; R.thrust.scale.set(15, L * (0.85 + Math.random() * 0.3), 15); } }
    for (const f of R.jets) { f.visible = p.jets > 0.05; if (f.visible) { const L = 50 + 120 * p.jets; f.scale.set(12, L * (0.85 + Math.random() * 0.3), 12); } }
    if (R.heart) { R.heart.rotation.x = t * (2 + p.glow * 10); R.heart.scale.setScalar(0.9 + 0.15 * Math.sin(t * 4) + p.glow * 0.5); }
    if (R.rays) R.rays.rotation.x = t * 0.8;
    if (R.halo) R.halo.rotation.x = -t * 0.35;
    // hit flash, battle damage, failing lights
    const fl = m.flashT > 0 ? 1 : 0; if (fl !== R.fl) { R.fl = fl; for (const mt of R.mats.all) { mt.emissive.setRGB(fl, fl * 0.85, fl * 0.7); mt.emissiveIntensity = fl ? 0.38 : 1; } if (!fl) { R.mats.accent.emissive.set(R.cols.accent); R.mats.accent.emissiveIntensity = 0.18; } }
    const dmg = m.maxHp ? clamp(1 - m.hp / m.maxHp, 0, 1) : 0; if (Math.abs(dmg - (R.dmg || 0)) > 0.01) { R.dmg = dmg; for (const mt of R.mats.armors) mt.userData.u.uDmg.value = dmg * 0.95; }
    if (m.hp < m.maxHp * 0.25) R.mats.glow.color.set(Math.random() < 0.15 ? '#111111' : R.cols.glow);
    // pistons follow the joints
    if (R.pistons.length) { R.root.updateMatrixWorld(true); const [A, Bv, D, UP] = R.pv; for (const P of R.pistons) { P.a.getWorldPosition(A); P.b.getWorldPosition(Bv); R.root.worldToLocal(A); R.root.worldToLocal(Bv); D.subVectors(Bv, A); const len = D.length() || 1; D.divideScalar(len);
      P.h.position.copy(A); P.h.quaternion.setFromUnitVectors(UP, D); P.h.scale.set(1, Math.min(P.L, len * 0.62), 1); P.r.position.copy(Bv); P.r.quaternion.setFromUnitVectors(UP, D.negate()); P.r.scale.set(1, len * 0.7, 1); } }
    // held item
    const held = m.held; if (held !== R.heldItem) { if (R.heldObj) { R.hold.remove(R.heldObj); R.heldObj = null; } R.heldItem = held; if (held) { R.heldObj = buildItem(held); R.heldObj.position.set(held.kind === 'ship' ? -34 : -22, -30, 0); R.hold.add(R.heldObj); } }
  }
  R3M = {
    buildItem, ext, taper, STD, GLOW, mesh, template,
    sync(m) { // create or update the 3D model for a Mech instance
      const cols = m.cols || MECHS[m.id].cols;
      if (!m._r3 || m._r3.cols !== cols || m._r3.id !== m.id) { if (m._r3) { R3.scene.remove(m._r3.root); for (const k in m._r3.mats) if (m._r3.mats[k] && m._r3.mats[k].isMaterial) m._r3.mats[k].dispose(); } m._r3 = build(m); R3.scene.add(m._r3.root); }
      const R = m._r3; R.root.visible = true; update(m, R);
      const s = MECHS[m.id].scale;
      if (m.is3) {
        if (m.hp < m.maxHp * 0.45 && chance(0.12)) { const [x, z] = m.local(-20 * s); FX3.smoke(x, m.y + 270 * s, z, 1, 'rgba(30,30,36,0.5)', 0.8); }
        if (m.hp < m.maxHp * 0.25 && chance(0.06)) FX3.sparks(m.x + rand(-40, 40), m.y + rand(160, 300) * s, m.z + rand(-40, 40), 4, '#ffd27a', 5);
        return R;
      }
      if (R3.mode !== 'room') {
        if (m.hp < m.maxHp * 0.45 && chance(0.12)) FX.smoke(m.x - m.face * 20, GROUND - 270 * s, 1, 'rgba(30,30,36,0.5)', 0.8);
        if (m.hp < m.maxHp * 0.25 && chance(0.06)) FX.sparks(m.x + rand(-40, 40), GROUND - rand(160, 300), 4, -Math.PI / 2, '#ffd27a', 5);
      }
      return R;
    },
    hide(m) { if (m && m._r3) m._r3.root.visible = false; },
    dispose(m) { if (m && m._r3) { R3.scene.remove(m._r3.root); m._r3 = null; } },
  };
})();
