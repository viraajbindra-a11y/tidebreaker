// ===================== 15 R3 KAIJU: living 3D monsters driven by the same animation values =====================
// Hide is a scaled, wet, vein-lit skin shader. Bodies, tails, necks and tentacles are smooth bendable tubes
// rebuilt from spine points every frame; armour, skulls, claws and teeth are sculpted rigid parts.
var R3K = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const lerpA = (a, b, t) => a + (b - a) * t, PI = Math.PI;
  function mats(K) {
    const F = FORGE, c = K.def.cols, hue = K.tint ? (parseFloat((/hue-rotate\(([-\d.]+)deg/.exec(K.tint) || [0, 0])[1]) / 360) : 0;
    const col = h => { const x = new THREE.Color(h); if (hue) x.offsetHSL(hue, 0.1, 0); return x; };
    const glow = col(c.glow), dark = col(c.dark);
    const ts = 100 + K.def.height * 0.22, sk = (h, o = {}) => F.skin(col(h), Object.assign({ dark: dark.clone().multiplyScalar(0.6), glow, ts }, o));
    const belly = mixHex(c.belly || c.light, c.main, 0.3); // pale undersides, but never chalk white under the lights
    const M = {
      main: sk(c.main), dark: sk(c.dark, { vein: 0.7 }), light: sk(c.light, { vein: 0.5 }), belly: sk(belly, { vein: 0.25, bump: 1.6, rough: 0.5, dark: col(c.light).multiplyScalar(0.5) }),
      mainT: sk(c.main, { rest: true }), darkT: sk(c.dark, { rest: true, vein: 0.7 }), bellyT: sk(belly, { rest: true, vein: 0.2 }),
      wing: sk(c.wing || c.main, { vein: 1.2, bump: 1.2, rim: 0.25 }),
      horn: new THREE.MeshStandardMaterial({ color: col(c.horn || '#d8cfbc'), roughness: 0.45, metalness: 0.05 }),
      teeth: new THREE.MeshStandardMaterial({ color: col('#efe6cf'), roughness: 0.32, metalness: 0 }),
      gum: new THREE.MeshStandardMaterial({ color: col('#3a0c14'), roughness: 0.35, metalness: 0, emissive: glow.clone().multiplyScalar(0.06) }), // inside of the mouth
      pupil: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.15, metalness: 0.2 }),
      glow: new THREE.MeshBasicMaterial({ color: glow }), eye: new THREE.MeshBasicMaterial({ color: glow }), blood: col(K.def.blood),
    };
    M.wing.side = THREE.DoubleSide;
    M.skins = [M.main, M.dark, M.light, M.belly, M.mainT, M.darkT, M.bellyT, M.wing];
    M.all = [...M.skins, M.horn, M.teeth, M.gum];
    return M;
  }
  // ---------- small helpers ----------
  const grp = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const solid = (k, parent) => k.into(parent); // merge a kit into a joint group
  function teeth(k, x0, x1, y, z, n, size, dir, curve = 0) { // a row of fangs pointing down (dir -1) or up (dir 1), raked slightly back
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerpA(x0, x1, t), s = size * (0.7 + 0.5 * Math.sin(t * PI)); k.add(FORGE.cone(s * 0.32, s, 5), 'teeth', x, y + dir * s * 0.45, z * (1 - curve * t * t), 0, 0, dir > 0 ? 0.15 : PI - 0.15); }
  }
  // a glowing eye with a dark slit pupil, looking along +x (or turned by yaw)
  function eye(k, x, y, z, r, yaw = 0) { const F = FORGE, c = Math.cos(yaw), s = Math.sin(yaw); k.add(F.sph(r, 14, 10), 'eye', x, y, z, 0, 0, 0, 1, 1, 1); k.add(F.rbox(r * 0.5, r * 1.7, r * 0.34, r * 0.12, 1), 'pupil', x + c * r * 0.82, y, z - s * r * 0.82, 0, yaw, 0); }
  function fangs(k, x0, x1, y, z, n, size, dir, curve = 0) { // triangular serrated shark teeth
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerpA(x0, x1, t), s = size * (0.75 + 0.4 * Math.sin(t * PI)); k.add(FORGE.cone(s * 0.4, s, 3), 'teeth', x, y + dir * s * 0.45, z * (1 - curve * t * t), 0, Math.PI / 6, dir > 0 ? 0.1 : PI - 0.1); }
  }
  function tube(R, M, slot, rings, seg) { const t = new FORGE.Tube(rings, seg), m = new THREE.Mesh(t.geo, M[slot]); m.frustumCulled = false; m.userData.slot = slot; R.root.add(m); return t; }
  const to3 = pts => pts.map(p => [p[0], -p[1], 0, p[2]]); // 2D spine [x, y(down), r] -> 3D [x, y(up), z, r]
  const blob = (r, a, f, seed) => FORGE.lumpy(new THREE.SphereGeometry(r, 36, 22), a, f, seed);
  // ---------- the monsters ----------
  const MODELS = {
    // ===== CARAPEX: armoured crab — segmented shell, spiked rim, six walking legs, two crushing claws =====
    carapex: {
      build(R, M) {
        const F = FORGE, { Kit, sph, dome, cone, cyl, lathe } = F, body = R.body = grp(R.root, -60, 100, 0), o = (x, y) => [x + 60, y - 100];
        let k = new Kit();
        k.add(blob(100, 7, 0.05, 2), 'main', ...o(-10, 182), 0, 0, 0, 0, 1.8, 1.08, 1.58);
        for (let i = 0; i < 5; i++) k.add(dome(46, 24, 8), i % 2 ? 'dark' : 'light', ...o(-128 + i * 56, 262 - Math.abs(i - 2) * 16), 0, 0, 0, -0.1 + i * 0.05, 0.95, 0.42, 1.9 - Math.abs(i - 2) * 0.22);
        for (let i = 0; i < 18; i++) { const a = -2.5 + i / 17 * 5, x = -10 + Math.cos(a) * 172, z = Math.sin(a) * 150; if (Math.cos(a) > 0.82) continue; k.add(cone(13, 54 + (i % 3) * 14, 6), 'horn', ...o(x, 176), z, Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); }
        for (let i = 0; i < 7; i++) for (const z of [-46, 0, 46]) k.add(cone(z ? 10 : 14, z ? 34 + (i % 2) * 18 : 48 + (i % 2) * 30, 6), 'horn', ...o(-150 + i * 46, 268 - Math.abs(i - 3) * 10 + (z ? -8 : 6)), z, z * 0.008, 0, -0.2);
        k.add(blob(34, 2, 0.12, 4), 'gum', ...o(170, 120), 0, 0, 0, 0, 0.8, 0.5, 1.1);
        const rnd = mulberry32(5); for (let i = 0; i < 30; i++) { const a = rnd() * TAU, e = 0.2 + rnd() * 0.6, x = -10 + Math.cos(a) * 160 * Math.cos(e), z = Math.sin(a) * 140 * Math.cos(e), y = 182 + Math.sin(e) * 100; k.add(dome(6 + rnd() * 7, 10, 5), 'belly', ...o(x, y), z, Math.sin(a) * e, 0, -Math.cos(a) * e); }
        k.add(blob(100, 4, 0.06, 7), 'belly', ...o(4, 112), 0, 0, 0, 0, 1.5, 0.42, 1.28);
        for (let i = 0; i < 5; i++) k.add(F.rbox(36, 10, 160 - i * 16, 5, 2), 'dark', ...o(-90 + i * 40, 92), 0);
        k.add(blob(60, 4, 0.08, 9), 'dark', ...o(150, 140), 0, 0, 0, 0, 0.75, 0.82, 1.2);
        k.add(sph(26, 16, 10), 'glow', ...o(186, 118), 0, 0, 0, 0, 0.3, 0.3, 0.8);
        solid(k, body);
        R.mouth = new THREE.Mesh(sph(1, 16, 10), M.glow); R.mouth.position.set(...o(192, 118), 0); body.add(R.mouth);
        R.mand = []; for (const [y, s] of [[110, 1], [128, -1]]) for (const z of [-22, 22]) { const mg = grp(body, ...o(176, y), z); k = new Kit(); k.add(F.rbox(40, 12, 14, 5), 'dark', 20, 0, 0); k.add(cone(4, 16, 5), 'teeth', 38, -s * 6, 0, 0, 0, s > 0 ? PI : 0); solid(k, mg); R.mand.push({ mg, s }); }
        R.eyes = []; for (const z of [36, -36]) { const st = grp(body, ...o(112, 236), z); k = new Kit(); k.add(cyl(9, 6, 58, 10), 'dark', 0, 29, 0); k.add(F.torus(10, 3, 6, 14), 'horn', 0, 58, 0, PI / 2); eye(k, 0, 64, 0, 11, z > 0 ? -0.3 : 0.3); solid(k, st); R.eyes.push(st); }
        R.legs = [];
        for (const side of [1, -1]) for (let i = 0; i < 3; i++) {
          const lg = grp(R.root, -90 + i * 75, 122, side * 118); lg.rotation.order = 'YXZ';
          k = new Kit(); k.add(sph(20, 12, 8), 'dark'); k.add(lathe([[19, 0], [21, 30], [16, 80], [13, 108]], 12), 'main'); k.add(cone(7, 26, 5), 'horn', 0, 60, 14 * side, side * 0.9, 0, 0); solid(k, lg);
          const kn = grp(lg, 0, 108, 0); k = new Kit(); k.add(sph(15, 12, 8), 'dark'); k.add(lathe([[14, 0], [15, 40], [10, 110], [3, 152]], 12), 'main'); k.add(cone(6, 20, 5), 'horn', 0, 50, -side * 10, -side * 0.8, 0, 0); solid(k, kn);
          R.legs.push({ lg, kn, side, i });
        }
        R.claws = [];
        for (const [near, sz, x, y] of [[true, 1.15, 140, 168], [false, 0.95, 118, 176]]) {
          const sh = grp(body, ...o(x, y), near ? 100 : -100), up = grp(sh); up.rotation.order = 'YXZ';
          k = new Kit(); k.add(sph(32 * sz, 14, 10), 'dark'); k.add(lathe([[30, 0], [36, -30], [30, -78]].map(([r, y]) => [r * sz, y * sz]), 14), 'main'); k.add(cone(9 * sz, 34 * sz, 6), 'horn', -18 * sz, -40 * sz, 0, 0, 0, 2.2); solid(k, up);
          const fo = grp(up, 0, -78 * sz, 0); k = new Kit(); k.add(sph(26 * sz, 12, 8), 'dark'); k.add(lathe([[26, 0], [36, -30], [40, -70]].map(([r, y]) => [r * sz, y * sz]), 14), 'main'); for (let i = 0; i < 3; i++) k.add(cone(7 * sz, 26 * sz, 5), 'horn', -30 * sz, -(20 + i * 18) * sz, 0, 0, 0, 2.0); solid(k, fo);
          const pin = grp(fo, 0, -70 * sz, 0); k = new Kit(); k.add(blob(40, 3, 0.1, 3), 'main', 6 * sz, -40 * sz, 0, 0, 0, 0, 0.95 * sz, 1.2 * sz, 0.8 * sz); k.add(lathe([[30, 0], [24, -40], [12, -80], [2, -104]].map(([r, y]) => [r * sz, y * sz]), 12), 'light', 14 * sz, -70 * sz, 0, 0, 0, 0, 0.7, 1, 0.75);
          for (let i = 0; i < 5; i++) k.add(cone(5 * sz, 14 * sz, 4), 'teeth', -2 * sz, -(80 + i * 16) * sz, 0, 0, 0, PI / 2 + 0.2); solid(k, pin);
          const lo = grp(pin, -14 * sz, -24 * sz, 0); k = new Kit(); k.add(lathe([[22, 0], [20, -40], [10, -80], [2, -100]].map(([r, y]) => [r * sz, y * sz]), 12), 'belly', -6 * sz, -6 * sz, 0, 0, 0, 0, 0.85, 1, 0.9); for (let i = 0; i < 4; i++) k.add(cone(5 * sz, 13 * sz, 4), 'teeth', 6 * sz, -(30 + i * 16) * sz, 0, 0, 0, -PI / 2 - 0.2); solid(k, lo);
          R.claws.push({ near, sz, up, fo, lo });
        }
      },
      update(K, R, a) {
        R.body.rotation.z = a.rear * 0.42 - a.lean * 0.5;
        const wk = a.ph * 3 + (K.is3 ? K.walkD : K.x) * 0.03;
        for (const L of R.legs) { const ph = wk + L.i * 1.9 + (L.side > 0 ? 0 : PI), sw = Math.sin(ph), lift = Math.max(0, Math.cos(ph)); L.lg.rotation.set(L.side * (1.0 + lift * 0.18), (L.i - 1) * 0.55 * L.side + sw * 0.22 * L.side, 0); L.kn.rotation.x = L.side * (1.6 - lift * 0.2); }
        for (const m of R.mand) m.mg.rotation.z = -m.s * (a.jaw * 0.6 + Math.sin(a.ph * 9 + m.s) * 0.08);
        R.mouth.scale.setScalar(0.1 + a.jaw * 24); R.mouth.visible = a.jaw > 0.2;
        for (const e of R.eyes) { e.scale.y = Math.max(0.2, 1 - a.shell * 0.8); e.rotation.z = Math.sin(a.ph * 1.3 + e.position.z) * 0.12; }
        for (const c of R.claws) { const ex = c.near ? a.clawN : a.clawF, upv = c.near ? a.upN : a.upF; c.up.rotation.set(0, (c.near ? 1 : -1) * 0.22, lerpA(1.05, 1.62, clamp(ex, -0.5, 1.4)) + upv * 1.5); c.fo.rotation.z = lerpA(1.0, 0.05, clamp(ex, 0, 1)) - upv * 0.3; c.lo.rotation.z = -(1 - a.pinch) * 0.75; }
      },
    },
    // ===== VOLTMAW: electric eel-dragon — one long glowing body, fin ribbon, photophores, crackling arcs =====
    voltmaw: {
      build(R, M) {
        const F = FORGE, { Kit, sph, cone, lathe } = F;
        R.body = tube(R, M, 'mainT', 60, 18);
        const fg = new THREE.BufferGeometry(); R.finPos = new Float32Array(30 * 2 * 3); fg.setAttribute('position', new THREE.BufferAttribute(R.finPos, 3)); const fi = []; for (let i = 0; i < 29; i++) { const a = i * 2; fi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } fg.setIndex(fi);
        R.fin = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: M.dark.color, emissive: M.glow.color, emissiveIntensity: 0.25, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })); R.fin.frustumCulled = false; R.root.add(R.fin); M.all.push(R.fin.material);
        R.spots = new THREE.InstancedMesh(sph(1, 10, 6), M.glow, 36); R.spots.frustumCulled = false; R.root.add(R.spots);
        R.arms = []; for (const z of [1, -1]) { const g = grp(R.root); g.userData.z = z; const k = new Kit(); k.add(sph(16, 12, 8), 'dark'); k.add(lathe([[14, 0], [12, -40], [9, -66]], 10), 'light'); for (let i = 0; i < 3; i++) k.add(cone(3, 18, 4), 'horn', 6, -72, (i - 1) * 7, 0, 0, PI - 0.3); solid(k, g); R.arms.push(g); }
        const h = R.head = grp(R.root); let k = new Kit();
        k.add(blob(60, 3, 0.07, 4), 'main', 40, 14, 0, 0, 0, 0.12, 1.45, 0.5, 0.62);
        k.add(blob(40, 2, 0.1, 6), 'light', 92, 8, 0, 0, 0, 0.1, 1.2, 0.34, 0.5);
        for (const z of [1, -1]) { k.add(lathe([[7, 0], [5, 30], [1, 68]], 8), 'horn', -18, 36, z * 20, z * 0.5, 0, 0.95); k.add(lathe([[5, 0], [3, 24], [1, 48]], 8), 'horn', 6, 40, z * 18, z * 0.4, 0, 0.7); eye(k, 74, 24, z * 27, 8, -z * 0.5); }
        k.add(blob(30, 2, 0.12, 5), 'gum', 80, -6, 0, 0, 0, 0, 1.5, 0.3, 0.7);
        // electric frill: a fan of spines behind the skull with a glowing membrane between them
        const fb = [-16, 26, 0], tips = []; for (let i = 0; i < 7; i++) { const ph = 0.25 + i / 6 * (PI - 0.5), L = 70 + Math.sin(i / 6 * PI) * 26; tips.push([fb[0] - 34, fb[1] + Math.sin(ph) * L, Math.cos(ph) * L]); const dx = tips[i][0] - fb[0], dy = tips[i][1] - fb[1], dz = tips[i][2] - fb[2], len = Math.hypot(dx, dy, dz); const sp = lathe([[4, 0], [2.5, len * 0.6], [0.5, len]], 6); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)), e = new THREE.Euler().setFromQuaternion(q); k.add(sp, 'horn', fb[0], fb[1], fb[2], e.x, e.y, e.z); }
        const fp = []; for (let i = 0; i < 6; i++) fp.push(...fb, ...tips[i], ...tips[i + 1]); const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fgeo.computeVertexNormals();
        R.frillPending = fgeo;
        for (let i = 0; i < 5; i++) k.add(cone(6, 26 - i * 3, 5), 'horn', -30 + i * 18, 40 - i * 2, 0, 0, 0, 0.9);
        teeth(k, 50, 132, -8, 26, 7, 16, -1, 0.5); teeth(k, 50, 132, -8, -26, 7, 16, -1, 0.5);
        solid(k, h);
        const j = R.jaw = grp(h, -6, -10, 0); k = new Kit(); k.add(blob(40, 2, 0.1, 8), 'belly', 56, -10, 0, 0, 0, 0, 1.45, 0.32, 0.6); teeth(k, 44, 122, 0, 22, 6, 13, 1, 0.5); teeth(k, 44, 122, 0, -22, 6, 13, 1, 0.5); solid(k, j);
        R.mouth = new THREE.Mesh(sph(1, 16, 10), M.glow); R.mouth.position.set(96, -4, 0); h.add(R.mouth);
        R.frill = new THREE.Mesh(R.frillPending, R.fin.material); R.frill.frustumCulled = false; h.add(R.frill); delete R.frillPending; h.scale.setScalar(1.22);
        const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
        R.arcs = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0xcffcff, transparent: true, blending: THREE.AdditiveBlending })); R.arcs.frustumCulled = false; R.root.add(R.arcs);
        R.m4 = new THREE.Matrix4();
      },
      update(K, R, a) {
        const sp = to3(K.def.spine(K, a)), ctrl = [], NT = 14;
        // a long sea-serpent tail behind it, looping in and out of the waves
        for (let i = NT; i >= 1; i--) { const u = i / NT, hump = Math.max(0, Math.sin(u * TAU * 1.15 - a.ph * 1.3 - 0.6)) * 150 * (1 - u * 0.35); ctrl.push([-150 - u * 640, -70 + hump, Math.sin(u * 5 + a.ph * 1.4) * 60 * u, lerpA(58, 9, u), 1.12]); }
        for (let i = 0; i < sp.length; i++) { const p = sp[i], t = i / (sp.length - 1); ctrl.push([p[0], p[1], Math.sin(a.ph * 1.7 + t * 4) * 34 * (1 - t) * (1 + a.coil), p[3] * 1.08, 1.18]); }
        const B = R.body.set(ctrl), n = B.n;
        const fp = R.finPos; for (let i = 0; i < 30; i++) { const r = B.at(Math.round(6 + i / 29 * (n - 12))), hgt = (26 + 22 * Math.sin(i / 29 * PI)) * (1 + a.charge * 0.4) + Math.sin(a.ph * 6 + i) * 3; fp.set([r[0], r[1] + r[3] * 1.05, r[2], r[0] - 10, r[1] + r[3] * 1.05 + hgt, r[2]], i * 6); }
        R.fin.geometry.attributes.position.needsUpdate = true; R.fin.geometry.computeVertexNormals();
        for (let i = 0; i < 36; i++) { const side = i < 18 ? 1 : -1, r = B.at(Math.round(8 + (i % 18) / 17 * (n - 16))), pu = 0.55 + 0.35 * Math.sin(a.ph * 5 - i * 0.7) + a.charge * 0.6, s = (5 + a.charge * 4) * clamp(pu, 0.3, 1.4); R.m4.makeScale(s, s, s); R.m4.setPosition(r[0], r[1] - r[3] * 0.1, r[2] + side * r[3] * 0.98); R.spots.setMatrixAt(i, R.m4); }
        R.spots.instanceMatrix.needsUpdate = true;
        for (const g of R.arms) { const r = B.at(n - 8); g.position.set(r[0] + 18, r[1] - r[3] * 0.5, r[2] + g.userData.z * r[3] * 0.8); g.rotation.set(g.userData.z * 0.4, 0, 0.9 + Math.sin(a.ph * 3 + g.userData.z) * 0.25); }
        const hd = B.at(n - 1); R.head.position.set(hd[0] + 6, hd[1], hd[2]); R.head.rotation.set(0, 0, -(a.head * 0.4 - a.hy * 0.002));
        R.jaw.rotation.z = -a.jaw * 0.6; const mg = Math.max(a.jaw, a.charge); R.mouth.visible = mg > 0.2; R.mouth.scale.setScalar(6 + 30 * a.charge + 10 * a.jaw);
        if (!R.fl) R.fin.material.emissiveIntensity = 0.2 + a.charge * 0.55; R.frill.scale.setScalar(1 + a.charge * 0.18 + Math.sin(a.ph * 3) * 0.03);
        const ar = R.arcs.geometry.attributes.position; R.arcs.visible = a.charge > 0.2;
        if (R.arcs.visible) { for (let i = 0; i < 30; i++) { const p = B.at(4 + Math.floor(Math.random() * (n - 6))); ar.setXYZ(i * 2, p[0], p[1], p[2] + rand(-30, 30)); ar.setXYZ(i * 2 + 1, p[0] + rand(-90, 90), p[1] + rand(-90, 90), p[2] + rand(-60, 60)); } ar.needsUpdate = true; R.arcs.material.opacity = Math.min(1, a.charge); }
      },
    },
    // ===== RIPJAW: hulking shark brute — barrel body, dorsal fin, glowing gills, huge jaws, finned arms, tail =====
    ripjaw: {
      build(R, M) {
        const F = FORGE, { Kit, sph, cone, lathe, prism } = F;
        R.legs = []; for (const z of [-52, 52]) { const lg = grp(R.root, z < 0 ? -30 : 10, 150, z); let k = new Kit(); k.add(sph(46, 16, 10), 'dark'); k.add(lathe([[44, 0], [48, -40], [36, -90]], 16), 'main'); solid(k, lg); const kn = grp(lg, 0, -90, 0); k = new Kit(); k.add(sph(32, 14, 8), 'dark'); k.add(lathe([[32, 0], [26, -40], [22, -76]], 14), 'main'); k.add(F.rbox(70, 20, 52, 8, 2), 'dark', 22, -82, 0); for (let i = 0; i < 3; i++) k.add(cone(6, 24, 5), 'horn', 58, -86, (i - 1) * 16, 0, 0, -PI / 2 - 0.3); solid(k, kn); R.legs.push({ lg, kn }); }
        R.tail = tube(R, M, 'mainT', 22, 14);
        R.caudal = grp(R.root); let k = new Kit(); k.add(prism([0, 0, -70, 90, -40, 4, -70, -80], 8, 3), 'dark'); solid(k, R.caudal);
        const t = R.torso = grp(R.root); k = new Kit();
        k.add(blob(100, 6, 0.05, 3), 'main', -4, 128, 0, 0, 0, -0.15, 1.3, 1.32, 1.02);
        k.add(blob(70, 3, 0.07, 4), 'belly', 54, 106, 0, 0, 0, -0.2, 0.92, 1.12, 1.12);
        k.add(prism([-60, 0, 30, 0, -40, 150, -86, 158], 14, 4), 'dark', -22, 230, 0, 0, 0, -0.1);
        for (const z of [1, -1]) for (let i = 0; i < 4; i++) k.add(F.rbox(6, 40, 5, 2), 'glow', 70 + i * 13, 196 - i * 4, z * 54, 0, z * 0.5, 0.3);
        for (const z of [1, -1]) k.add(F.dome(36, 18, 8), 'dark', -6, 226, z * 70, z * PI / 2, 0, 0, 1.2, 0.5, 1);
        solid(k, t);
        const h = R.head = grp(t, 104, 206, 0); h.scale.setScalar(1.18); k = new Kit();
        // a long, flat, wedge-snouted shark skull with a heavy brow, small cold eyes and rows of serrated triangle teeth
        k.add(lathe([[56, -24], [62, 6], [56, 44], [42, 84], [22, 118], [6, 134]], 24), 'main', 26, 10, 0, 0, 0, -PI / 2, 0.52, 1, 1.0);
        k.add(blob(52, 2, 0.08, 7), 'belly', 80, -8, 0, 0, 0, -0.04, 1.6, 0.22, 0.9);
        k.add(F.sideplate([-30, -4, 46, 2, 30, 12, -34, 10], 84, 4), 'dark', 46, 24, 0, 0, 0, -0.06);
        for (const z of [1, -1]) { eye(k, 100, 20, z * 37, 7.5, -z * 0.7); k.add(F.rbox(12, 3, 4, 1), 'pupil', 144, 17, z * 10, 0, z * 0.3, 0); for (let i = 0; i < 3; i++) k.add(F.rbox(3, 26, 3, 1), 'dark', 18 - i * 12, -4, z * 56, 0, 0, 0.25); }
        k.add(blob(40, 2, 0.12, 3), 'gum', 92, -16, 0, 0, 0, 0, 1.4, 0.22, 0.78);
        fangs(k, 40, 150, -15, 40, 11, 20, -1, 0.72); fangs(k, 40, 150, -15, -40, 11, 20, -1, 0.72); fangs(k, 48, 142, -12, 30, 9, 13, -1, 0.65); fangs(k, 48, 142, -12, -30, 9, 13, -1, 0.65);
        solid(k, h);
        const j = R.jaw = grp(h, 6, -20, 0); k = new Kit(); k.add(blob(52, 2, 0.08, 9), 'belly', 70, -12, 0, 0, 0, 0.04, 1.5, 0.28, 0.86); k.add(blob(36, 2, 0.12, 2), 'gum', 78, 0, 0, 0, 0, 0, 1.3, 0.16, 0.7); fangs(k, 30, 134, 2, 36, 10, 17, 1, 0.72); fangs(k, 30, 134, 2, -36, 10, 17, 1, 0.72); solid(k, j);
        R.arms = [];
        for (const [near, x, y] of [[false, 40, 150], [true, 56, 142]]) {
          const sh = grp(t, x, y, near ? 102 : -102), up = grp(sh); up.rotation.order = 'YXZ'; k = new Kit(); k.add(sph(44, 14, 10), 'dark'); k.add(lathe([[44, 0], [48, -40], [38, -100]], 16), near ? 'main' : 'dark'); solid(k, up);
          const fo = grp(up, 0, -100, 0); k = new Kit(); k.add(sph(34, 14, 8), 'dark'); k.add(lathe([[34, 0], [42, -50], [48, -92]], 16), near ? 'main' : 'dark'); k.add(prism([0, 0, 60, -20, 10, -80], 8, 2), 'dark', -30, -30, 0, 0, 0, 0.3);
          k.add(F.rbox(40, 26, 52, 10, 2), 'belly', 0, -104, 0); for (let i = 0; i < 4; i++) k.add(cone(7, 40, 5), 'horn', 6, -134, -24 + i * 16, 0, 0, PI - 0.15); solid(k, fo);
          R.arms.push({ near, up, fo });
        }
      },
      update(K, R, a) {
        const cr = a.crouch * 30, wk = Math.sin(a.walk * 3);
        R.legs[0].lg.position.y = R.legs[1].lg.position.y = 150 - cr; R.legs[0].lg.rotation.z = 0.3 + wk * 0.3; R.legs[1].lg.rotation.z = -0.1 - wk * 0.3;
        for (const L of R.legs) L.kn.rotation.z = -0.35 - Math.max(0, -L.lg.rotation.z) * 0.6 - a.crouch * 0.5;
        const tp = to3(tailPath(-100, -120 + cr, PI - 0.25, 230, 48, 7, a.ph * 2.5, 0.35)), ctrl = tp.map((p, i) => [p[0], p[1], Math.sin(a.ph * 2.5 - i * 0.6) * 18 * (i / tp.length), Math.max(6, p[3] * 1.05), 1.1]);
        const T = R.tail.set(ctrl), e = T.at(T.n - 1), e2 = T.at(T.n - 3); R.caudal.position.set(e[0], e[1], e[2]); R.caudal.rotation.set(0, Math.sin(a.ph * 2.5) * 0.3, Math.atan2(e[1] - e2[1], e[0] - e2[0]) - PI);
        R.torso.position.y = 150 - cr; R.torso.rotation.z = -a.lean * 0.6;
        R.head.position.y = 206 + a.breathe * 3; R.head.rotation.z = -a.head * 0.5; R.jaw.rotation.z = -a.jaw * 0.6;
        for (const A of R.arms) { const p = A.near ? a.pN : a.pF; A.up.rotation.set(0, (A.near ? 1 : -1) * 0.18, lerpA(0.5, 1.7, clamp(p, -0.6, 1.4))); A.fo.rotation.z = -lerpA(0.7, 0, clamp(p, 0, 1)); }
      },
    },
    // ===== STORMWING: wyvern — membrane wings with finger bones, long neck, horned head, raptor legs, bladed tail =====
    stormwing: {
      build(R, M) {
        const F = FORGE, { Kit, sph, cone, lathe, prism } = F;
        R.legs = []; for (const z of [-34, 34]) { const lg = grp(R.root, z < 0 ? -30 : 16, 172, z); let k = new Kit(); k.add(sph(26, 12, 8), 'dark'); k.add(lathe([[26, 0], [24, -40], [16, -90]], 12), 'main'); solid(k, lg); const kn = grp(lg, 0, -90, 0); k = new Kit(); k.add(lathe([[15, 0], [12, -40], [9, -80]], 10), 'dark'); for (let i = 0; i < 3; i++) k.add(cone(5, 30, 5), 'horn', 10, -86, (i - 1) * 10, 0, (i - 1) * 0.3, -PI / 2 - 0.5); k.add(cone(4, 22, 5), 'horn', -12, -84, 0, 0, 0, PI / 2 + 0.6); solid(k, kn); R.legs.push({ lg, kn }); }
        R.tail = tube(R, M, 'mainT', 26, 12); R.blade = grp(R.root); let k = new Kit(); k.add(prism([0, 0, 60, 18, 90, 0, 60, -18], 6, 2), 'horn'); k.add(prism([10, 0, 40, 30, 30, 0], 4, 1), 'horn', 0, 0, 0, PI / 2); solid(k, R.blade);
        k = new Kit();
        k.add(blob(80, 4, 0.06, 2), 'main', -10, 215, 0, 0, 0, 0.1, 1.38, 0.92, 0.88); k.add(blob(52, 3, 0.07, 5), 'belly', 30, 196, 0, 0, 0, 0.2, 1, 1, 1.12);
        for (let i = 0; i < 6; i++) k.add(cone(7, 26 - i * 2, 5), 'horn', -70 + i * 22, 280 - Math.abs(i - 2) * 4, 0, 0, 0, 0.5);
        solid(k, R.root);
        R.neck = tube(R, M, 'mainT', 16, 12);
        const h = R.head = grp(R.root); k = new Kit();
        k.add(lathe([[30, -10], [32, 14], [24, 50], [12, 84], [3, 100]], 16), 'main', 18, 6, 0, 0, 0, -PI / 2, 0.62, 1, 0.82);
        for (const z of [1, -1]) { k.add(lathe([[8, 0], [6, 40], [1, 92]], 8), 'horn', -12, 26, z * 14, z * 0.35, 0, 1.25); k.add(lathe([[6, 0], [4, 30], [1, 62]], 8), 'horn', 4, 20, z * 20, z * 0.6, 0, 1.45); eye(k, 46, 15, z * 20, 6.5, -z * 0.6); k.add(lathe([[5, 0], [3, 16], [1, 34]], 6), 'horn', 30, 22, z * 18, z * 0.9, 0, 1.2); }
        k.add(prism([-30, 0, 10, 0, -40, 50], 4, 1), 'light', -6, 28, 0); k.add(blob(18, 1, 0.15, 3), 'gum', 52, -8, 0, 0, 0, 0, 2.2, 0.35, 0.8);
        teeth(k, 34, 104, -12, 18, 6, 11, -1, 0.6); teeth(k, 34, 104, -12, -18, 6, 11, -1, 0.6);
        solid(k, h);
        const j = R.jaw = grp(h, 0, -10, 0); k = new Kit(); k.add(lathe([[20, -8], [18, 20], [10, 60], [2, 88]], 12), 'belly', 10, -6, 0, 0, 0, -PI / 2, 0.4, 1, 0.8); teeth(k, 30, 92, 2, 14, 5, 9, 1, 0.6); teeth(k, 30, 92, 2, -14, 5, 9, 1, 0.6); solid(k, j);
        R.mouth = new THREE.Mesh(sph(1, 12, 8), M.glow); R.mouth.position.set(64, -6, 0); h.add(R.mouth);
        R.wings = [];
        for (const side of [1, -1]) {
          const wg = grp(R.root, 0, 255, side * 40), NW = 7, geo = new THREE.BufferGeometry(), pos = new Float32Array((NW + 1) * 2 * 3), idx = []; wg.scale.setScalar(1.22); // a bigger, more dramatic span
          for (let i = 0; i < NW; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
          const mem = new THREE.Mesh(geo, M.wing); mem.frustumCulled = false; wg.add(mem);
          const bones = []; for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(F.cyl(i ? 4 : 9, i ? 2 : 6, 1, 8).translate(0, 0.5, 0), i ? M.horn : M.dark); wg.add(b); bones.push(b); }
          const claw = new THREE.Mesh(cone(5, 26, 5), M.horn); wg.add(claw);
          R.wings.push({ wg, geo, pos, bones, side, claw, NW });
        }
        R.v0 = new THREE.Vector3(0, 1, 0); R.v1 = new THREE.Vector3();
      },
      update(K, R, a) {
        const fl = a.fly, br = a.breathe * 3;
        for (const L of R.legs) { L.lg.rotation.z = 0.1 + fl * 1.2; L.kn.rotation.z = 0.5 - fl * 0.7; }
        const tp = to3(tailPath(-100, -180, PI - 0.2 + Math.sin(a.ph) * 0.1, 260, 36, 9, a.ph * 2.6 + a.tail * 3, 0.5 + a.tail));
        const T = R.tail.set(tp.map((p, i) => [p[0], p[1], Math.sin(a.ph * 2.2 - i * 0.5) * 20 * (i / tp.length), Math.max(4, p[3] * 0.95), 1.1])), e = T.at(T.n - 1), e2 = T.at(T.n - 3);
        R.blade.position.set(e[0], e[1], e[2]); R.blade.rotation.set(0, 0, Math.atan2(e[1] - e2[1], e[0] - e2[0]));
        const hx = 160, hy = 338 + br - a.head * 50;
        R.neck.set([[40, 240 + br, 0, 40, 1], [90, 280 + br, 0, 30, 1], [130, 316 + br - a.head * 20, 0, 24, 1], [hx - 8, hy, 0, 20, 1]]);
        R.head.position.set(hx, hy, 0); R.head.rotation.z = -a.head * 0.4; R.jaw.rotation.z = -a.jaw * 0.6; R.mouth.visible = a.jaw > 0.3; R.mouth.scale.setScalar(4 + a.jaw * 16);
        const bone = (b, p, q, th) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 1; b.position.set(p[0], p[1], p[2]); b.scale.set(th, L, th); R.v1.set(dx / L, dy / L, dz / L); b.quaternion.setFromUnitVectors(R.v0, R.v1); };
        const mid = (p, q, dx = 0, dy = 0) => [(p[0] + q[0]) / 2 + dx, (p[1] + q[1]) / 2 + dy, (p[2] + q[2]) / 2];
        for (const W2 of R.wings) {
          const sp = a.spread, s = W2.side, fp = Math.sin(a.ph * 7) * 0.08; W2.wg.rotation.x = -s * (a.flap * 0.85 + 0.1); W2.wg.rotation.y = -s * 0.25;
          const wr = [-30 * sp, 34, s * 160 * sp], tips = [[-230 * sp, -40, s * 250 * sp], [-170 * sp, 0, s * 330 * sp], [-80 * sp, 30, s * 360 * sp], [10 * sp, 46, s * 300 * sp]], root = [0, 0, 0], body = [-90, -60, s * 6];
          const lead = [root, wr, wr, wr, wr, tips[3], tips[3], tips[3]], trail = [body, mid(body, tips[0], 0, -30), tips[0], mid(tips[0], tips[1], 30), tips[1], mid(tips[1], tips[2], 30), tips[2], tips[3]];
          const P = W2.pos; for (let i = 0; i <= W2.NW; i++) { const L = lead[i], Tt = trail[i]; P.set([L[0], L[1], L[2], Tt[0], Tt[1] - (i % 2 ? fp * 40 : 0), Tt[2]], i * 6); }
          W2.geo.attributes.position.needsUpdate = true; W2.geo.computeVertexNormals(); W2.geo.computeBoundingSphere();
          bone(W2.bones[0], root, wr, 1.5); for (let i = 0; i < 4; i++) bone(W2.bones[i + 1], wr, tips[i], 1.2);
          W2.claw.position.set(wr[0], wr[1] + 10, wr[2]); W2.claw.rotation.set(0, 0, 0.4);
        }
      },
    },
    // ===== HADAL: abyssal titan — hunched armoured bulk, crown of horns, six eyes, throat glow, giant claws, tentacles =====
    hadal: {
      build(R, M) {
        const F = FORGE, { Kit, sph, cone, lathe, rbox } = F;
        R.tents = []; for (let i = 0; i < 4; i++) R.tents.push({ t: tube(R, M, i % 2 ? 'darkT' : 'mainT', 22, 12), i });
        R.legs = []; for (const z of [-120, 120]) { const lg = grp(R.root, -50, 120, z); const k = new Kit(); k.add(sph(66, 16, 10), 'dark'); k.add(lathe([[66, 0], [72, -60], [80, -150]], 16), 'main'); for (let i = 0; i < 3; i++) k.add(cone(14, 50, 6), 'horn', 70, -150, (i - 1) * 40, 0, 0, -PI / 2 - 0.25); solid(k, lg); R.legs.push(lg); }
        let k = new Kit();
        k.add(blob(100, 8, 0.045, 2), 'main', -20, 330, 0, 0, 0, -0.2, 1.8, 1.45, 2.2); // shoulder hump
        k.add(blob(100, 6, 0.05, 3), 'main', -50, 170, 0, 0, 0, 0, 1.65, 1.55, 1.6); // gut
        k.add(blob(100, 4, 0.06, 4), 'belly', 60, 210, 0, 0, 0, -0.25, 0.9, 1.75, 1.3);
        for (let i = 0; i < 6; i++) k.add(rbox(28, 16, 150 - i * 10, 6, 2), 'light', 130 - i * 6, 110 + i * 36, 0, 0, 0, -0.25);
        for (let i = 0; i < 10; i++) { const t = i / 9, x = lerpA(-230, 60, t), y = 300 + Math.sin(t * PI) * 170; k.add(cone(28 - Math.abs(t - 0.5) * 18, 100 + Math.sin(t * PI) * 70, 6), 'horn', x, y, 0, 0, 0, 0.55 - t * 0.7); }
        for (const z of [1, -1]) for (let i = 0; i < 7; i++) { const t = i / 6, x = lerpA(-200, 40, t); k.add(cone(14, 54, 5), 'horn', x, 330 + Math.sin(t * PI) * 110, z * (150 - Math.abs(t - 0.5) * 60), z * 1.0, 0, 0.3 - t * 0.5); }
        solid(k, R.root);
        const h = R.head = grp(R.root, 120, 410, 0); k = new Kit();
        k.add(blob(100, 4, 0.06, 6), 'main', 40, 6, 0, 0, 0, 0.06, 1.45, 0.66, 1.08);
        k.add(blob(60, 3, 0.08, 8), 'dark', 50, 52, 0, 0, 0, 0.1, 1.4, 0.4, 1.4); // heavy brow
        for (let i = 0; i < 7; i++) { const hh = 90 + Math.sin(i * 1.9) * 26 + (i === 3 ? 60 : 0); k.add(lathe([[15, 0], [11, hh * 0.5], [1, hh]], 8), 'horn', -70 + i * 26, 66, 0, 0, 0, 0.5 + i * 0.03); for (const z of [-1, 1]) if (i % 2) k.add(lathe([[11, 0], [7, hh * 0.3], [1, hh * 0.7]], 8), 'horn', -60 + i * 26, 56, z * 70, z * 0.6, 0, 0.55); }
        for (let i = 0; i < 6; i++) for (const z of [1, -1]) eye(k, 96 + (i % 3) * 22, 34 - Math.floor(i / 3) * 22 + (i % 3) * 2, z * (78 - (i % 3) * 18), i < 3 ? 13 : 9, -z * 0.55);
        k.add(blob(70, 3, 0.1, 5), 'gum', 110, -22, 0, 0, 0, 0, 1.4, 0.3, 0.95);
        teeth(k, 60, 176, -26, 74, 11, 28, -1, 0.5); teeth(k, 60, 176, -26, -74, 11, 28, -1, 0.5); teeth(k, 70, 166, -22, 56, 9, 18, -1, 0.5); teeth(k, 70, 166, -22, -56, 9, 18, -1, 0.5);
        solid(k, h);
        const j = R.jaw = grp(h, 10, -36, 0); k = new Kit(); k.add(blob(80, 3, 0.07, 10), 'light', 66, -28, 0, 0, 0, 0, 1.75, 0.5, 1.2); teeth(k, 40, 160, 4, 66, 10, 26, 1, 0.5); teeth(k, 40, 160, 4, -66, 10, 26, 1, 0.5); for (const z of [1, -1]) k.add(cone(12, 60, 6), 'horn', 30, -60, z * 80, z * -0.4, 0, PI + 0.2); solid(k, j);
        R.throat = new THREE.Mesh(sph(1, 16, 10), M.glow); R.throat.position.set(150, -36, 0); h.add(R.throat);
        R.arms = [];
        for (const [near, x, y] of [[false, 10, 380], [true, 30, 372]]) {
          const sh = grp(R.root, x, y, near ? 215 : -215), up = grp(sh); up.rotation.order = 'YXZ'; k = new Kit(); k.add(blob(80, 4, 0.07, near ? 11 : 12), 'main', 0, 10, 0, 0, 0, 0, 1, 0.9, 1); k.add(lathe([[64, 0], [70, -60], [54, -140]], 16), near ? 'main' : 'dark'); for (let i = 0; i < 3; i++) k.add(cone(14, 60, 6), 'horn', -30, 30 - i * 36, 40, 0.6, 0, 1.9); solid(k, up);
          const fo = grp(up, 0, -140, 0); k = new Kit(); k.add(sph(52, 14, 10), 'dark'); k.add(lathe([[52, 0], [64, -60], [68, -126]], 16), near ? 'main' : 'dark'); k.add(F.rbox(70, 56, 104, 18, 2), 'light', 6, -146, 0);
          for (let i = 0; i < 4; i++) k.add(lathe([[13, 0], [10, 36], [1, 86]], 8), 'horn', 26, -164, -42 + i * 28, (i - 1.5) * 0.12, 0, PI - 0.5); k.add(lathe([[12, 0], [9, 30], [1, 70]], 8), 'horn', -20, -160, 0, 0, 0, PI + 0.5); solid(k, fo);
          R.arms.push({ near, up, fo });
        }
      },
      update(K, R, a) {
        const br = a.breathe * 4;
        for (const T of R.tents) { const s = T.i % 2 ? 1 : -1, row = T.i >> 1, z0 = s * (70 + row * 60), pts = to3(tailPath(-200 - row * 50, -120, -PI / 2 - 0.55 - row * 0.15, 340 + row * 40, 30, 10, a.ph * 1.8 + T.i * 1.7, 0.7));
          T.t.set(pts.map((p, i) => { const u = i / (pts.length - 1); return [p[0], p[1], z0 * (1 + u * 0.6) + Math.sin(a.ph * 1.5 + i * 0.5 + T.i) * 30 * u, Math.max(4, p[3] * 1.2), 1]; })); }
        R.legs[0].rotation.z = Math.sin(a.walk * 2) * 0.15; R.legs[1].rotation.z = -Math.sin(a.walk * 2) * 0.15;
        R.head.position.y = 410 + br; R.head.rotation.z = -(a.head * 0.3 + a.lean * 0.3); R.jaw.rotation.z = -a.jaw * 0.5;
        const thr = Math.max(a.jaw * 0.6, a.beam); R.throat.visible = thr > 0.1; R.throat.scale.setScalar(10 + 70 * a.beam + 10 * a.jaw);
        for (const A of R.arms) { const ex = A.near ? a.armN : a.armF, upv = A.near ? a.upN : a.upF; A.up.rotation.set(0, (A.near ? 1 : -1) * 0.2, lerpA(0.6, 1.6, clamp(ex, -0.5, 1.4)) + upv * 1.6); A.fo.rotation.z = -lerpA(0.9, 0, clamp(ex, 0, 1)) + upv * 0.2; }
      },
    },
    // ===== TETHRAX: deep-sea grasper — towering soft mantle, a cluster of eyes over a hooked beak, four walking tentacles, two long hunting arms =====
    tethrax: {
      build(R, M) {
        const F = FORGE, { Kit, sph, cone, lathe } = F;
        R.legs = []; for (let i = 0; i < 4; i++) R.legs.push({ t: tube(R, M, i % 2 ? 'darkT' : 'mainT', 16, 12), fx: i < 2 ? 1 : -1, sz: i % 2 ? 1 : -1, i });
        R.arms = []; for (const near of [true, false]) { const t = tube(R, M, near ? 'mainT' : 'darkT', 26, 12), hook = new THREE.Mesh(cone(15, 66, 6), M.horn); hook.userData.slot = 'horn'; R.root.add(hook); R.arms.push({ near, t, hook, s: near ? 1 : -1 }); }
        let k = new Kit();
        k.add(blob(100, 6, 0.05, 21), 'main', 0, 200, 0, 0, 0, 0, 1.3, 0.85, 1.2);          // the body the tentacles grow from
        k.add(lathe([[178, 0], [150, 26], [112, 60], [70, 84]], 18), 'dark', 0, 128, 0);      // a webbed skirt between the walking tentacles
        k.add(blob(100, 5, 0.055, 22), 'belly', 45, 185, 0, 0, 0, -0.2, 0.85, 0.7, 0.95);   // pale throat
        k.add(blob(100, 7, 0.045, 23), 'main', -75, 370, 0, 0, 0, 0.55, 1.25, 1.9, 1.12);  // the mantle: a huge soft dome swept up and back over the eyes
        k.add(blob(70, 5, 0.06, 24), 'dark', -150, 475, 0, 0, 0, 0.8, 1.0, 1.3, 0.85);
        for (let i = 0; i < 9; i++) { const t = i / 8; k.add(cone(13 - t * 5, 52 - t * 18, 5), 'horn', lerpA(20, -190, t), lerpA(372, 560, t), 0, 0, 0, 0.5 + t * 0.6); } // a ridge of low spines
        for (const z of [1, -1]) for (let i = 0; i < 7; i++) { const t = i / 6; k.add(sph(7 + (i % 2) * 3, 8, 6), 'glow', lerpA(14, -168, t), lerpA(318, 480, t), z * (90 - t * 30)); } // glowing freckles
        solid(k, R.root);
        const h = R.head = grp(R.root, 95, 255, 0); k = new Kit();
        k.add(blob(70, 3, 0.07, 25), 'main', 0, 20, 0, 0, 0, 0.1, 1.15, 0.95, 1.35);
        k.add(blob(50, 3, 0.08, 26), 'dark', 10, 62, 0, 0, 0, 0.15, 1.3, 0.45, 1.6);        // heavy brow
        const ceye = (x, y, z, r, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); k.add(sph(r, 14, 10), 'eye', x, y, z); k.add(F.rbox(r * 0.5, r * 0.36, r * 1.5, r * 0.12, 1), 'pupil', x + c * r * 0.82, y, z - s * r * 0.82, 0, yaw, 0); }; // cephalopod eyes: a wide bar pupil
        for (const z of [1, -1]) { ceye(52, 42, z * 64, 25, -z * 0.55); for (let i = 0; i < 3; i++) ceye(30 + i * 15, 80 + i * 4, z * (44 - i * 14), 9 - i * 1.5, -z * 0.3); }
        k.add(lathe([[30, 0], [26, 30], [10, 70], [1, 92]], 10), 'horn', 72, -12, 0, 0, 0, -PI / 2 - 0.55); // upper beak, hooked down
        k.add(blob(40, 2, 0.1, 27), 'gum', 62, -16, 0, 0, 0, 0, 1.1, 0.6, 0.9);
        solid(k, h);
        const j = R.jaw = grp(h, 50, -22, 0); k = new Kit(); k.add(lathe([[24, 0], [20, 26], [6, 54], [1, 66]], 10), 'horn', 14, -4, 0, 0, 0, -PI / 2 + 0.75); solid(k, j); // lower beak
        R.feelers = []; for (let i = 0; i < 6; i++) { const t = new FORGE.Tube(7, 8), m = new THREE.Mesh(t.geo, M[i % 2 ? 'bellyT' : 'darkT']); m.frustumCulled = false; m.userData.slot = i % 2 ? 'bellyT' : 'darkT'; h.add(m); R.feelers.push(t); }
        R.eyes = [grp(h, 52, 40, 62), grp(h, 52, 40, -62)]; R.mouth = grp(h, 108, -30, 0);
        R.ink = new THREE.Mesh(sph(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x14061c, transparent: true, opacity: 0.85, depthWrite: false })); R.ink.position.set(120, -30, 0); R.ink.visible = false; h.add(R.ink);
        R.glowBase = M.glow.color.clone();
      },
      update(K, R, a) {
        const br = a.breathe * 5, t = a.ph, w = a.walk || 0, UP = R._up || (R._up = new THREE.Vector3(0, 1, 0)), dv = R._dv || (R._dv = new THREE.Vector3());
        for (const L of R.legs) { // walking tentacles: planted wide, each lifting and reaching forward in turn
          const ph = w * 2 + L.i * 1.57, lift = Math.max(0, Math.sin(ph)) * 42, sw = Math.sin(ph) * 32, fx = L.fx, sz = L.sz, ox = fx * (185 + sw), oz = sz * 172;
          L.t.set([[fx * 40, 195 + br, sz * 52, 54], [fx * 115, 150 + lift * 0.5, sz * 118, 40], [ox, 64 + lift, oz, 27], [ox + fx * 40, 14 + lift * 0.4, oz + sz * 30, 15], [ox + fx * 64, 40 + Math.sin(t * 2 + L.i) * 8, oz + sz * 52, 6]]);
        }
        for (const A of R.arms) { // hunting arms: an S-curve at rest; extend, raise, whip sideways, or reach out to a target
          const s = A.s, ex = clamp(A.near ? a.armN : a.armF, -0.6, 1.6), up = A.near ? a.upN : a.upF, wh = A.near ? a.whipN : a.whipF, sx = 72, sy = 300 + br, sz = s * 118;
          // at rest the arms are held high and forward like a scorpion's, hooks aimed at whatever it is facing
          let P = [[sx, sy, sz, 36], [sx + 40 + ex * 90, sy + 80 + up * 80, sz + s * 82, 29], [sx + 120 + ex * 200, sy + 120 + up * 200 - ex * 60, sz + s * 72, 22], [sx + 190 + ex * 300, sy + 60 + up * 300 - ex * 130, sz + s * 12, 16],
            [sx + 230 + ex * 380, sy - 30 + up * 380 - ex * 150 + Math.sin(t * 3 + s) * 12, sz - s * 38, 10], [sx + 232 + ex * 400, sy + up * 400 - ex * 130 + Math.sin(t * 4 + s) * 10, sz - s * 78, 6]];
          const phi = wh * 1.3 * s, c = Math.cos(phi), n = Math.sin(phi);
          P = P.map(p => { const dx = p[0] - sx, dz = p[2] - sz; return [sx + dx * c + dz * n, p[1], sz - dx * n + dz * c, p[3]]; });
          const rch = A.near ? clamp(a.reach || 0, 0, 1) : 0;
          if (rch > 0.01) { const tx = a.rf || 400, ty = a.ry || 200, tz = a.rs || 0;
            P = P.map((p, i) => { const u = i / (P.length - 1); return [lerpA(p[0], sx + (tx - sx) * u, rch * (i ? 1 : 0)), lerpA(p[1], sy + (ty - sy) * u + Math.sin(u * PI) * 70, rch * (i ? 1 : 0)), lerpA(p[2], sz + (tz - sz) * u, rch * (i ? 1 : 0)), p[3] * (1 - rch * 0.25 * u)]; }); }
          A.t.set(P);
          const e = P[P.length - 1], q = P[P.length - 2]; A.hook.position.set(e[0], e[1], e[2]); dv.set(e[0] - q[0], e[1] - q[1], e[2] - q[2]).normalize(); A.hook.quaternion.setFromUnitVectors(UP, dv);
        }
        R.head.position.y = 255 + br; R.head.rotation.z = -(a.head * 0.3 + a.lean * 0.25); R.jaw.rotation.z = -a.jaw * 0.55;
        R.feelers.forEach((T, i) => { const ang = (i / 6) * PI * 2, by = -24 + Math.cos(ang) * 22, bz = Math.sin(ang) * 30, op = a.jaw * 20;
          T.set([[52, by, bz, 7], [80 + op, by - 26 + Math.sin(t * 4 + i) * 8, bz * 1.3, 5], [98 + op, by - 54 + Math.sin(t * 5 + i * 2) * 12, bz * 1.45 + Math.sin(t * 3 + i) * 10, 2]]); });
        R.ink.visible = (a.ink || 0) > 0.05; if (R.ink.visible) R.ink.scale.setScalar(12 + a.ink * 55);
        if (R.glowBase && !R.isHolo) R.M.glow.color.copy(R.glowBase).multiplyScalar(0.55 + 0.45 * Math.sin(t * 2.6)); // the freckles pulse
      },
    },
  };
  function build(K) {
    const M = mats(K), R = { root: new THREE.Group(), M, tint: K.tint };
    MODELS[K.def.id].build(R, M);
    R.root.traverse(o => { if (o.isMesh) { if (!o.material) o.material = M[o.userData.slot] || M.main; o.castShadow = o.receiveShadow = !o.isInstancedMesh; } });
    return R;
  }
  R3K = {
    models: MODELS,
    sync(K, holo) {
      if (!K._r3 || K._r3.tint !== K.tint) { if (K._r3) R3.scene.remove(K._r3.root); K._r3 = build(K); R3.scene.add(K._r3.root); if (holo) this.holo(K._r3); }
      const R = K._r3; R.root.visible = true;
      if (K.is3) { R.root.position.set(K.x, K.y, K.z); R.root.rotation.set(0, K.yaw, K.pitch || 0); } else { R.root.position.set(K.x, -K.yOff, 0); R.root.rotation.set(0, K.face > 0 ? 0 : Math.PI, 0); } R.root.scale.setScalar(K.scale || 1);
      MODELS[K.def.id].update(K, R, K.a);
      if (R.isHolo) { R.holoMat.uniforms.uT.value = Game.t; if (R.spots) R.spots.visible = false; if (R.arcs) R.arcs.visible = false; return R; }
      const fl = K.flash > 0 ? 1 : 0; if (fl !== R.fl) { R.fl = fl; for (const m of R.M.all) { m.emissive.setRGB(fl, fl, fl); m.emissiveIntensity = fl ? 0.45 : 1; } if (!fl && R.fin) { R.fin.material.emissive.copy(R.M.glow.color); R.fin.material.emissiveIntensity = 0.25; } }
      const tl = K.tele || 0, tc = R.tc || (R.tc = new THREE.Color()); tc.set(K.teleCol || '#ffd23a'); R.M.eye.color.copy(tl > 0.1 ? tc : R.M.glow.color);
      const vein = 0.8 + (K.a.glow || 0) * 0.8 + (K.a.charge || 0) * 1.2 + (K.a.beam || 0) + tl * 0.6 + (K.state === 'phase' ? 1.2 : 0);
      for (const m of R.M.skins) { const u = m.userData.u; u.uTime.value = Game.t; u.uVeinAmt.value = vein * (m === R.M.belly || m === R.M.bellyT ? 0.3 : 1); }
      return R;
    },
    holo(R) { // hologram look for the briefing screen: glowing edges, see-through middle, rolling scan lines
      R.isHolo = true;
      const hm = R.holoMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uCol: { value: new THREE.Color(0x5fe8ff) }, uT: { value: 0 } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uCol; uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); float scan = 0.7 + 0.3 * sin(vY * 0.4 - uT * 6.0); gl_FragColor = vec4(uCol * (0.03 + 0.5 * f) * scan, 1.0); }' });
      R.root.traverse(o => { if (o.isInstancedMesh || o.isLineSegments) o.visible = false; else if (o.isMesh) o.material = hm; });
    },
    hide(K) { if (K && K._r3) K._r3.root.visible = false; },
    dispose(K) { if (K && K._r3) { R3.scene.remove(K._r3.root); K._r3 = null; } },
  };
})();
