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
    // the sculpted hide: one material for the whole body, its colour blended per vertex from this palette
    // [0 main, 1 dark back, 2 light accents, 3 pale belly, 4 mouth / gum / inner flesh]
    M.flesh = FLESH.skinMat(Object.assign({ pal: [col(c.main), col(c.dark), col(c.light), col(belly), col(c.gum || '#3a0c14')], glow, sss: col(K.def.blood).multiplyScalar(0.22) }, HIDE[K.def.id] || {}));
    M.skins = [M.main, M.dark, M.light, M.belly, M.mainT, M.darkT, M.bellyT, M.wing, M.flesh];
    M.all = [...M.skins, M.horn, M.teeth, M.gum];
    return M;
  }
  // how each hide feels: texture size, scale relief, wetness, edge light, glowing cracks
  const HIDE = {
    carapex: { ts: 170, bump: 2.6, scl: 0.9, wet: 0.35, rough: 0.42, rim: 0.25 },
    voltmaw: { ts: 130, bump: 2.0, scl: 0.75, wet: 0.8, rough: 0.38, rim: 0.5 },
    ripjaw: { ts: 140, bump: 2.0, scl: 0.7, wet: 0.65, rough: 0.5, rim: 0.3 },
    stormwing: { ts: 130, bump: 2.2, scl: 0.8, wet: 0.3, rough: 0.6, rim: 0.4 },
    tethrax: { ts: 150, bump: 1.7, scl: 0.6, wet: 0.9, rough: 0.32, rim: 0.55 },
    hadal: { ts: 190, bump: 2.5, scl: 0.85, wet: 0.5, rough: 0.5, rim: 0.4 },
    scoria: { ts: 200, bump: 2.6, scl: 0.9, wet: 0.15, rough: 0.75, rim: 0.2, heat: 0.6 },
    prismantis: { ts: 130, bump: 1.4, scl: 0.5, wet: 0.5, rough: 0.28, rim: 0.4, metal: 0.25 },
    lumenfang: { ts: 140, bump: 1.6, scl: 0.65, wet: 0.95, rough: 0.3, rim: 0.6 },
  };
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
  // ---------- sculpted-body helpers ----------
  const GEO = new Map(), geo = (key, make) => GEO.get(key) || (GEO.set(key, make()), GEO.get(key));
  // a curved talon / fang / horn: grows along +y, curls toward +x (see FLESH.horn)
  const claw = (len, r, bend = 0.6, flat = 0.7) => geo(`c${len}|${r}|${bend}|${flat}`, () => FLESH.horn(len, r, bend, { seg: 6, rs: 7, flat, pow: 0.9 }));
  // a row of blade teeth along x, pointing down (dir -1) or up (dir 1), raked back; z narrows toward the snout by `curve`
  function fangRow(k, x0, x1, y, z, n, size, dir, curve = 0, bend = 0.3, flat = 0.5, slot = 'teeth') {
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerpA(x0, x1, t), s = Math.round(size * (0.7 + 0.5 * Math.sin(t * PI))), zz = z * (1 - curve * t * t), out = Math.sign(z) * 0.12;
      k.add(claw(s, Math.max(2, Math.round(s * 0.3)), bend, flat), slot, x, y, zz, dir < 0 ? out : -out, dir < 0 ? 0 : PI, dir < 0 ? PI : 0); }
  }
  // the hide is skinned to the joints rather than sitting under them, so an invisible box stands in for the head when
  // other code measures it (the cockpit frames the monster's face with Box3.setFromObject)
  const PROXY = new THREE.MeshBasicMaterial({ visible: false });
  function proxy(j, x0, y0, z0, x1, y1, z1) { const m = new THREE.Mesh(geo(`p${x0},${y0},${z0},${x1},${y1},${z1}`, () => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)), PROXY); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.visible = false; m.castShadow = m.receiveShadow = false; m.userData.proxy = true; j.add(m); return m; }
  const flesh = (R, id, cell, o) => new FLESH.Body(R.root, Object.assign({ cell, key: 'k-' + id }, o));
  // place a horn / claw / spike at p, growing along d and curling toward c
  const _am = new THREE.Matrix4(), _ae = new THREE.Euler(), _aX = new THREE.Vector3(), _aY = new THREE.Vector3(), _aZ = new THREE.Vector3();
  function aim(k, g, slot, p, d, c = [0, 1, 0], s = 1) {
    _aY.set(d[0], d[1], d[2]).normalize(); _aX.set(c[0], c[1], c[2]).addScaledVector(_aY, -_aY.dot(_aX.set(c[0], c[1], c[2])));
    if (_aX.lengthSq() < 1e-6) _aX.set(_aY.y, -_aY.x, 0.3).addScaledVector(_aY, -_aY.dot(_aX));
    _aX.normalize(); _aZ.crossVectors(_aX, _aY); _am.makeBasis(_aX, _aY, _aZ); _ae.setFromRotationMatrix(_am, 'XYZ');
    k.add(g, slot, p[0], p[1], p[2], _ae.x, _ae.y, _ae.z, s, s, s);
  }
  // a point on an ellipsoid (centre c, radii r) at angle th around y and elevation ph, with its outward normal
  function onEll(c, r, th, ph) { const x = Math.cos(th) * Math.cos(ph), y = Math.sin(ph), z = Math.sin(th) * Math.cos(ph), n = [x / r[0], y / r[1], z / r[2]], l = Math.hypot(n[0], n[1], n[2]); return { p: [c[0] + r[0] * x, c[1] + r[1] * y, c[2] + r[2] * z], n: [n[0] / l, n[1] / l, n[2] / l] }; }
  // Euler angles that turn local +z toward n (slabs lying flat on a surface), spun by `spin` around it
  const _fq = new THREE.Quaternion(), _fq2 = new THREE.Quaternion(), _fv = new THREE.Vector3(), _fz = new THREE.Vector3(0, 0, 1), _fe = new THREE.Euler();
  function faceRot(n, spin = 0) { _fq.setFromUnitVectors(_fz, _fv.set(n[0], n[1], n[2]).normalize()); _fq.multiply(_fq2.setFromAxisAngle(_fz, spin)); _fe.setFromQuaternion(_fq, 'XYZ'); return [_fe.x, _fe.y, _fe.z]; }
  const add3 = (p, n, s) => [p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s], norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const Y3 = new THREE.Vector3(0, 1, 0), Z3 = new THREE.Vector3(0, 0, 1);
  // a faceted rock: an icosphere with each corner pushed in or out (the same push wherever a corner repeats, so it stays
  // closed), squashed flat underneath and on top so it sits on a surface like a slab
  const rockGeo = seed => geo('rock' + seed, () => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = mulberry32(seed), H = new Map(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const key = Math.round(v.x * 1e3) + ',' + Math.round(v.y * 1e3) + ',' + Math.round(v.z * 1e3); if (!H.has(key)) H.set(key, 0.8 + r() * 0.38); v.multiplyScalar(H.get(key));
      if (v.z < -0.25) v.z = -0.25 + (v.z + 0.25) * 0.3; if (v.z > 0.5) v.z = 0.5 + (v.z - 0.5) * 0.3; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g; });
  // thin needle teeth of uneven length, every third one a long fang
  function needleRow(k, x0, x1, y, z, n, size, dir, seed, slot = 'teeth') { const r = mulberry32(seed);
    for (let i = 0; i < n; i++) { const t = (i + 0.3 + r() * 0.4) / n, x = lerpA(x0, x1, t), s = Math.round(size * (i % 3 === 1 ? 1.25 : 0.55 + r() * 0.3) * (0.75 + 0.35 * Math.sin(t * PI))), out = Math.sign(z) * (0.2 + r() * 0.25);
      k.add(claw(s, Math.max(2, Math.round(s * 0.11)), [0.25, 0.35, 0.45][i % 3], 0.9), slot, x, y, z, dir < 0 ? out : -out, dir < 0 ? 0 : PI, dir < 0 ? PI : 0); } }
  // m evenly picked points of a dense spline (chain joints along a body)
  function sub(sp, m, out) { for (let j = 0; j < m; j++) { const s = sp[Math.round(j * (sp.length - 1) / (m - 1))], q = out[j] || (out[j] = [0, 0, 0, 0]); q[0] = s[0]; q[1] = s[1]; q[2] = s[2]; q[3] = s[3]; } out.length = m; return out; }
  const HIDE_O = { col: 0, under: 3, top: 1 }, hide = (o = {}) => Object.assign({}, HIDE_O, o); // countershaded: dark back, pale underside
  // ---------- the monsters ----------
  const MODELS = {
    // ===== CARAPEX: armoured crab — a domed, grooved, knobbly carapace, stalked eyes, six jointed legs and two crushing
    // claws. Every hard segment is its own piece, so plates slide over each other at the joints instead of stretching =====
    carapex: {
      build(R, M) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'carapex', 5, { ao: 34 }), body = R.body = grp(R.root, -60, 100, 0), o = (x, y, z = 0) => [x + 60, y - 100, z];
        let k, isl = 1; const seg = () => isl++; // a new hard segment
        const sh = (x = {}) => Object.assign({ col: 0, under: 3, top: 1, mat: [1, 0.2, 0.2], ua: 0.95 }, x);
        // the carapace: a wide dome with raised plates, a dark face under the eyes and a pale underside
        B.ell(body, o(-10, 176), [178, 62, 152], sh({ k: 34 }));
        B.ell(body, o(-24, 210), [128, 52, 112], sh({ k: 44 }));
        for (const s of [1, -1]) B.ell(body, o(-48, 198, s * 82), [92, 40, 56], sh({ k: 28, rot: [0, s * 0.25, 0] }));
        B.ell(body, o(40, 222), [62, 30, 48], sh({ k: 22 })); B.ell(body, o(-80, 222), [56, 26, 44], sh({ k: 22 }));
        B.ell(body, o(146, 150), [48, 50, 82], { col: 1, k: 30, mat: [0.6, 0.3, 0] });
        B.ell(body, o(-6, 126), [150, 34, 128], { col: 3, k: 30, mat: [0.8, 0, 0] });
        B.ell(body, o(-118, 118), [72, 22, 60], { col: 3, k: 20, mat: [0.8, 0, 0] });
        const rnd = mulberry32(5);
        for (let i = 0; i < 28; i++) { const a = rnd() * TAU, e = 0.12 + rnd() * 0.42, x = -10 + Math.cos(a) * 168 * Math.cos(e), z = Math.sin(a) * 144 * Math.cos(e), y = 176 + Math.sin(e) * 64, r = 7 + rnd() * 7;
          if (Math.cos(a) > 0.8) continue; B.ell(body, o(x, y, z), [r, r * 0.8, r], { col: 2, k: 6, mat: [0.9, 0.4, 0.3] }); } // knobs
        for (const s of [1, -1]) B.cap(body, o(70, 236, s * 36), o(-120, 224, s * 74), 7, 7, { sub: true, k: 6 }); // grooves between the plates
        B.cap(body, o(14, 238, -50), o(14, 238, 50), 6, 6, { sub: true, k: 6 }); B.cap(body, o(-36, 234, -58), o(-36, 234, 58), 6, 6, { sub: true, k: 6 });
        k = new Kit();
        for (let i = 0; i < 18; i++) { const a = -2.5 + i / 17 * 5; if (Math.cos(a) > 0.82) continue; aim(k, claw(48 + (i % 3) * 14, 11, 0.5), 'horn', o(-10 + Math.cos(a) * 168, 172, Math.sin(a) * 144), [Math.cos(a), 0.3, Math.sin(a)]); } // rim spikes
        for (let i = 0; i < 5; i++) for (const s of [1, -1]) aim(k, claw(30 + (i % 2) * 14, 8, 0.45), 'horn', o(-120 + i * 48, 238 + (i === 2 ? 14 : 0), s * 40), [-0.3, 1, s * 0.3], [-1, 0, 0]); // ridge spikes
        solid(k, body);
        R.mouth = new THREE.Mesh(sph(1, 16, 10), M.glow); R.mouth.position.set(...o(190, 118)); body.add(R.mouth);
        R.mand = []; for (const [y, s] of [[110, 1], [128, -1]]) for (const z of [-22, 22]) { const mg = grp(body, ...o(170, y, z)); k = new Kit(); aim(k, claw(46, 10, 0.7, 0.55), 'dark', [0, 0, 0], [1, 0, 0], [0, -s, 0]); aim(k, claw(16, 4, 0.3), 'teeth', [36, -s * 4, 0], [0.3, -s, 0]); solid(k, mg); R.mand.push({ mg, s }); }
        // eyes on stalks (they pull down into the shell when it shells up)
        R.eyes = []; for (const z of [36, -36]) { const st = grp(body, ...o(112, 232, z)), si = seg(); B.cap(st, [0, -12, 0], [0, 56, 0], 10, 7, sh({ isl: si, k: 8 })).ell(st, [0, 60, 0], [13, 9, 13], { col: 1, isl: si, k: 6 }); k = new Kit(); eye(k, 0, 64, 0, 11, z > 0 ? -0.3 : 0.3); solid(k, st); R.eyes.push(st); }
        // six walking legs: thigh and shin segments with knobbly joints and spurs
        R.legs = [];
        for (const side of [1, -1]) for (let i = 0; i < 3; i++) {
          const lg = grp(R.root, -90 + i * 75, 122, side * 118), kn = grp(lg, 0, 108, 0), s1 = seg(), s2 = seg();
          lg.rotation.order = 'YXZ'; lg.rotation.set(side * 1.0, (i - 1) * 0.55 * side, 0); kn.rotation.x = side * 1.6;
          B.ell(lg, [0, 0, 0], [21, 21, 21], sh({ isl: s1, k: 8 })).cap(lg, [0, 4, 0], [0, 104, 0], 19, 15, sh({ isl: s1, k: 10 })).ell(lg, [0, 56, side * 4], [17, 42, 22], sh({ isl: s1, k: 10 }));
          B.ell(kn, [0, 0, 0], [17, 17, 17], sh({ isl: s2, col: 1, k: 6 })).cap(kn, [0, 6, 0], [0, 118, 0], 15, 10, sh({ isl: s2, k: 8 })).cap(kn, [0, 118, 0], [0, 156, 0], 10, 3, { isl: s2, col: 1, k: 6, mat: [1, 0, 0.3] });
          k = new Kit(); aim(k, claw(26, 7, 0.4), 'horn', [0, 62, side * 16], [0, Math.cos(0.9), side * Math.sin(0.9)]); solid(k, lg);
          k = new Kit(); aim(k, claw(20, 6, 0.4), 'horn', [0, 50, -side * 10], [0, Math.cos(0.8), -side * Math.sin(0.8)]); solid(k, kn);
          R.legs.push({ lg, kn, side, i });
        }
        // two crushing claws: arm, wrist, swollen hand with a toothed fixed finger, and the moving finger
        R.claws = [];
        for (const [near, sz, x, y] of [[true, 1.15, 140, 168], [false, 0.95, 118, 176]]) {
          const s = near ? 1 : -1, z = v => v * sz, shg = grp(body, ...o(x, y), s * 100), up = grp(shg), fo = grp(up, 0, z(-78), 0), pin = grp(fo, 0, z(-70), 0), lo = grp(pin, z(-14), z(-24), 0), a1 = seg(), a2 = seg(), a3 = seg(), a4 = seg();
          up.rotation.order = 'YXZ'; up.rotation.set(0, s * 0.22, 1.05); fo.rotation.z = 1.0; lo.rotation.z = -0.75;
          B.ell(up, [0, 0, 0], [z(30), z(30), z(30)], sh({ isl: a1, k: 8 })).cap(up, [0, z(-4), 0], [0, z(-76), 0], z(28), z(33), sh({ isl: a1, k: 12 })).ell(up, [z(6), z(-40), 0], [z(30), z(40), z(28)], sh({ isl: a1, k: 10 }));
          B.ell(fo, [0, 0, 0], [z(26), z(26), z(26)], sh({ isl: a2, col: 1, k: 8 })).cap(fo, [0, z(-6), 0], [0, z(-66), 0], z(28), z(36), sh({ isl: a2, k: 12 }));
          B.ell(pin, [z(6), z(-38), 0], [z(46), z(58), z(36)], sh({ isl: a3, k: 14 })).cap(pin, [z(14), z(-70), 0], [z(18), z(-160), 0], z(26), z(5), sh({ isl: a3, k: 14, col: 2 }));
          B.cap(lo, [z(-4), z(-4), 0], [z(-8), z(-104), 0], z(21), z(4), sh({ isl: a4, k: 12, col: 2 }));
          k = new Kit(); for (let i = 0; i < 3; i++) aim(k, claw(z(26), z(7), 0.5), 'horn', [z(-24), z(-18 - i * 18), 0], [-1, -0.3, 0], [0, 1, 0]); solid(k, fo);
          k = new Kit(); for (let i = 0; i < 5; i++) { const yy = -86 - i * 15, t = (-yy - 70) / 90; aim(k, claw(z(15), z(5), 0.3), 'teeth', [z(14 + 4 * t - (26 - 21 * t) * 0.85), z(yy), 0], [-1, 0.15, 0]); } solid(k, pin);
          k = new Kit(); for (let i = 0; i < 4; i++) { const yy = -30 - i * 16, t = (-yy - 4) / 100; aim(k, claw(z(14), z(5), 0.3), 'teeth', [z(-4 - 4 * t + (21 - 17 * t) * 0.85), z(yy), 0], [1, 0.15, 0]); } solid(k, lo);
          R.claws.push({ near, sz, up, fo, lo });
        }
        R.skin = B.build(M.flesh);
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
    // ===== VOLTMAW: electric eel-dragon — one long skinned body looping through the waves, a glowing fin ribbon and
    // photophores, a horned dragon head with an electric frill, crackling arcs =====
    voltmaw: {
      ctrl(K, a, out) { // body control points [x, y, z, r]: the tail looping in and out of the waves, then the rearing neck
        const sp = to3(K.def.spine(K, a)), NT = 14; let n = 0;
        for (let i = NT; i >= 1; i--) { const u = i / NT, hump = Math.max(0, Math.sin(u * TAU * 1.15 - a.ph * 1.3 - 0.6)) * 150 * (1 - u * 0.35), q = out[n] || (out[n] = [0, 0, 0, 0]); n++; q[0] = -150 - u * 640; q[1] = -70 + hump; q[2] = Math.sin(u * 5 + a.ph * 1.4) * 60 * u; q[3] = lerpA(58, 9, u); }
        for (let i = 0; i < sp.length; i++) { const p = sp[i], t = i / (sp.length - 1), q = out[n] || (out[n] = [0, 0, 0, 0]); n++; q[0] = p[0]; q[1] = p[1]; q[2] = Math.sin(a.ph * 1.7 + t * 4) * 34 * (1 - t) * (1 + a.coil); q[3] = p[3] * 1.08; }
        out.length = n; return out;
      },
      build(R, M, K) {
        const F = FORGE, { Kit, sph, lathe } = F, B = flesh(R, 'voltmaw', 5);
        R.sp = FLESH.spline(this.ctrl(K, Object.assign({}, K.a, { ph: 0, coil: 0, hx: 0, hy: 0 }), []), 60);
        R.C = new FLESH.Chain(R.root, 26); R.C.pose(sub(R.sp, 26, []));
        B.chain(R.C, hide({ mat: [0.45, 0.15, 0.3] }));
        const fg = new THREE.BufferGeometry(); R.finPos = new Float32Array(30 * 2 * 3); fg.setAttribute('position', new THREE.BufferAttribute(R.finPos, 3)); const fi = []; for (let i = 0; i < 29; i++) { const a = i * 2; fi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } fg.setIndex(fi);
        R.fin = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: M.dark.color, emissive: M.glow.color, emissiveIntensity: 0.25, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })); R.fin.frustumCulled = false; R.root.add(R.fin); M.all.push(R.fin.material);
        R.spots = new THREE.InstancedMesh(sph(1, 10, 6), M.glow, 36); R.spots.frustumCulled = false; R.root.add(R.spots);
        // small clawed fore-arms just below the head (their own pieces, placed along the body every frame)
        R.arms = []; const ra = R.sp[52];
        for (const z of [1, -1]) { const g = grp(R.root, ra[0] + 18, ra[1] - ra[3] * 0.5, ra[2] + z * ra[3] * 0.8), is = z > 0 ? 10 : 11; g.userData.z = z; g.rotation.set(z * 0.4, 0, 0.9);
          B.ell(g, [0, 0, 0], [17, 17, 17], { col: 1, k: 8, isl: is }).cap(g, [0, -4, 0], [0, -40, 0], 13, 10, hide({ k: 8, isl: is })).cap(g, [0, -40, 0], [5, -64, 0], 10, 8, hide({ k: 6, isl: is }));
          const k = new Kit(); for (let i = 0; i < 3; i++) aim(k, claw(20, 4, 0.7), 'horn', [6, -66, (i - 1) * 7], [0.25, -1, (i - 1) * 0.3], [1, 0, 0]); solid(k, g); R.arms.push(g); }
        // the head: a long dragon skull with brow ridges, swept horns and a separate jaw
        const hd = R.sp[59], h = R.head = grp(R.root, hd[0] + 6, hd[1], hd[2]); h.scale.setScalar(1.22);
        B.ell(h, [26, 16, 0], [64, 30, 33], hide({ k: 24, rot: [0, 0, 0.1] }));
        B.ell(h, [88, 6, 0], [54, 16, 24], hide({ k: 20, rot: [0, 0, 0.06] }));
        B.ell(h, [134, 2, 0], [16, 11, 15], hide({ k: 12 }));
        B.ell(h, [-10, 34, 0], [40, 10, 9], { col: 1, k: 10 });
        for (const s of [1, -1]) { B.ell(h, [66, 27, s * 18], [26, 8, 10], { col: 1, k: 8, rot: [0, s * 0.3, 0.1] }); B.ell(h, [16, 0, s * 24], [34, 18, 12], hide({ k: 14 })); }
        B.ell(h, [74, -5, 0], [58, 6, 20], { col: 4, k: 4 });
        const j = R.jaw = grp(h, -6, -10, 0);
        B.ell(j, [56, -8, 0], [60, 10, 21], { col: 0, under: 3, k: 14, isl: 1 }); B.ell(j, [110, -6, 0], [16, 9, 14], { col: 0, under: 3, k: 10, isl: 1 }); B.ell(j, [56, 1, 0], [50, 4, 15], { col: 4, k: 3, isl: 1 });
        for (const s of [1, -1]) B.ell(h, [74, 24, s * 27], [10, 8, 8], { sub: true, k: 4 });
        R.skin = B.build(M.flesh);
        let k = new Kit();
        for (const s of [1, -1]) { aim(k, claw(72, 8, 0.55), 'horn', [-14, 34, s * 18], [-0.85, 0.55, s * 0.35]); aim(k, claw(48, 6, 0.45), 'horn', [8, 36, s * 20], [-0.6, 0.8, s * 0.5]); eye(k, 74, 24, s * 27, 8, -s * 0.5); k.add(F.rbox(8, 3, 3, 1), 'pupil', 130, 9, s * 7, 0, s * 0.3, 0); }
        // electric frill: a fan of spines behind the skull with a glowing membrane between them
        const fb = [-16, 26, 0], tips = []; for (let i = 0; i < 7; i++) { const ph = 0.25 + i / 6 * (PI - 0.5), L = 70 + Math.sin(i / 6 * PI) * 26; tips.push([fb[0] - 34, fb[1] + Math.sin(ph) * L, Math.cos(ph) * L]); const dx = tips[i][0] - fb[0], dy = tips[i][1] - fb[1], dz = tips[i][2] - fb[2], len = Math.hypot(dx, dy, dz); aim(k, claw(Math.round(len), 4, 0.25), 'horn', fb, [dx, dy, dz], [-1, 0, 0]); }
        const fp = []; for (let i = 0; i < 6; i++) fp.push(...fb, ...tips[i], ...tips[i + 1]); const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fgeo.computeVertexNormals();
        for (let i = 0; i < 5; i++) aim(k, claw(26 - i * 3, 6, 0.4), 'horn', [-30 + i * 18, 40 - i * 2, 0], [-0.5, 1, 0], [-1, 0, 0]);
        fangRow(k, 50, 132, -7, 24, 8, 16, -1, 0.5); fangRow(k, 50, 132, -7, -24, 8, 16, -1, 0.5);
        solid(k, h);
        k = new Kit(); fangRow(k, 44, 122, 2, 19, 7, 13, 1, 0.5); fangRow(k, 44, 122, 2, -19, 7, 13, 1, 0.5); solid(k, j);
        R.mouth = new THREE.Mesh(sph(1, 16, 10), M.glow); R.mouth.position.set(96, -4, 0); h.add(R.mouth);
        R.frill = new THREE.Mesh(fgeo, R.fin.material); R.frill.frustumCulled = false; h.add(R.frill);
        const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
        R.arcs = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0xcffcff, transparent: true, blending: THREE.AdditiveBlending })); R.arcs.frustumCulled = false; R.root.add(R.arcs);
        R.m4 = new THREE.Matrix4();
        proxy(h, -40, -30, -40, 150, 52, 40);
      },
      update(K, R, a) {
        const n = 60, sp = FLESH.spline(this.ctrl(K, a, R.ct || (R.ct = [])), n, R.sp), at = i => sp[Math.max(0, Math.min(n - 1, i))];
        R.C.pose(sub(sp, 26, R.cp || (R.cp = [])));
        const fp = R.finPos; for (let i = 0; i < 30; i++) { const r = at(Math.round(6 + i / 29 * (n - 12))), hgt = (26 + 22 * Math.sin(i / 29 * PI)) * (1 + a.charge * 0.4) + Math.sin(a.ph * 6 + i) * 3; fp.set([r[0], r[1] + r[3] * 0.92, r[2], r[0] - 10, r[1] + r[3] * 0.92 + hgt, r[2]], i * 6); }
        R.fin.geometry.attributes.position.needsUpdate = true; R.fin.geometry.computeVertexNormals();
        for (let i = 0; i < 36; i++) { const side = i < 18 ? 1 : -1, r = at(Math.round(8 + (i % 18) / 17 * (n - 16))), pu = 0.55 + 0.35 * Math.sin(a.ph * 5 - i * 0.7) + a.charge * 0.6, s = (5 + a.charge * 4) * clamp(pu, 0.3, 1.4); R.m4.makeScale(s, s, s); R.m4.setPosition(r[0], r[1] - r[3] * 0.1, r[2] + side * r[3] * 0.96); R.spots.setMatrixAt(i, R.m4); }
        R.spots.instanceMatrix.needsUpdate = true;
        for (const g of R.arms) { const r = at(n - 8); g.position.set(r[0] + 18, r[1] - r[3] * 0.5, r[2] + g.userData.z * r[3] * 0.8); g.rotation.set(g.userData.z * 0.4, 0, 0.9 + Math.sin(a.ph * 3 + g.userData.z) * 0.25); }
        const hd = at(n - 1); R.head.position.set(hd[0] + 6, hd[1], hd[2]); R.head.rotation.set(0, 0, -(a.head * 0.4 - a.hy * 0.002));
        R.jaw.rotation.z = -a.jaw * 0.6; const mg = Math.max(a.jaw, a.charge); R.mouth.visible = mg > 0.2; R.mouth.scale.setScalar(6 + 30 * a.charge + 10 * a.jaw);
        if (!R.fl) R.fin.material.emissiveIntensity = 0.2 + a.charge * 0.55; R.frill.scale.setScalar(1 + a.charge * 0.18 + Math.sin(a.ph * 3) * 0.03);
        const ar = R.arcs.geometry.attributes.position; R.arcs.visible = a.charge > 0.2;
        if (R.arcs.visible) { for (let i = 0; i < 30; i++) { const p = at(4 + Math.floor(Math.random() * (n - 6))); ar.setXYZ(i * 2, p[0], p[1], p[2] + rand(-30, 30)); ar.setXYZ(i * 2 + 1, p[0] + rand(-90, 90), p[1] + rand(-90, 90), p[2] + rand(-60, 60)); } ar.needsUpdate = true; R.arcs.material.opacity = Math.min(1, a.charge); }
      },
    },
    // ===== RIPJAW: hulking shark brute — countershaded barrel body, swept dorsal fin, glowing gills, wedge snout with an
    // overbite of blade teeth, fin-bladed fists, clawed feet and a long skinned tail with a forked fin =====
    ripjaw: {
      build(R, M) {
        const F = FORGE, { Kit } = F, B = flesh(R, 'ripjaw', 5);
        let k;
        R.legs = [];
        for (const z of [-52, 52]) {
          const lg = grp(R.root, z < 0 ? -30 : 10, 150, z), kn = grp(lg, 0, -90, 0);
          lg.rotation.z = z < 0 ? 0.3 : -0.1; kn.rotation.z = z < 0 ? -0.35 : -0.41; // sculpted in its standing pose
          B.cap(lg, [0, 14, 0], [0, -86, 0], 46, 33, hide({ k: 22 })).ell(lg, [14, -34, 0], [36, 46, 34], hide({ k: 14 }));
          B.cap(kn, [0, 0, 0], [4, -72, 0], 31, 22, hide({ k: 14 })).ell(kn, [-15, -22, 0], [25, 33, 23], hide({ k: 10 }));
          B.ell(kn, [24, -83, 0], [50, 15, 34], hide({ k: 14, col: 1 }));
          for (const tz of [-19, 0, 19]) B.cap(kn, [42, -85, tz], [70, -89, tz * 1.25], 12, 9, hide({ k: 8, col: 1 }));
          k = new Kit(); for (const tz of [-19, 0, 19]) k.add(claw(26, 7, 0.9), 'horn', 72, -88, tz * 1.25, 0, 0, -PI / 2 - 0.2); solid(k, kn);
          R.legs.push({ lg, kn });
        }
        const t = R.torso = grp(R.root, 0, 150, 0);
        B.ell(R.root, [-14, 168, 0], [82, 52, 78], hide({ k: 26 }));                                       // hips
        B.ell(t, [0, 120, 0], [98, 112, 90], hide({ k: 30, rot: [0, 0, -0.12], nz: 5, nf: 0.03 }));        // barrel chest
        B.ell(t, [-30, 184, 0], [84, 66, 112], hide({ k: 30, rot: [0, 0, 0.25] }));                        // hunched shoulder yoke
        B.ell(t, [54, 86, 0], [62, 90, 74], { col: 3, k: 30 });                                           // pale chest and belly
        for (const s of [1, -1]) B.ell(t, [60, 150, s * 42], [42, 40, 44], { col: 3, k: 18 });           // pecs
        B.ell(t, [10, 22, 0], [76, 64, 70], hide({ k: 26 }));                                             // gut
        B.cap(t, [40, 186, 0], [96, 212, 0], 62, 50, hide({ k: 26 }));                                    // bull neck
        B.ell(t, [-52, 252, 0], [62, 28, 12], { col: 1, k: 18, rot: [0, 0, -0.95] });                     // dorsal fin, swept back
        B.ell(t, [-96, 300, 0], [36, 14, 8], { col: 1, k: 12, rot: [0, 0, -1.15] });
        for (const s of [1, -1]) B.ell(t, [-40, 210, s * 86], [44, 30, 16], { col: 1, k: 16, rot: [0.5 * s, 0, -0.3] }); // shoulder plates
        // head: a long flat wedge, small cold eyes in sockets under a heavy brow
        const h = R.head = grp(t, 104, 206, 0); h.scale.setScalar(1.18);
        B.ell(h, [0, 20, 0], [62, 46, 52], hide({ k: 24 }));
        B.ell(h, [70, 12, 0], [94, 31, 44], hide({ k: 24, rot: [0, 0, -0.04] }));
        B.ell(h, [140, 4, 0], [30, 19, 26], hide({ k: 18 }));
        B.ell(h, [76, -12, 0], [72, 9, 34], { col: 4, k: 6 });                                          // palate
        for (const s of [1, -1]) B.ell(h, [88, 33, s * 30], [30, 9, 13], { col: 1, k: 10, rot: [0, s * 0.35, 0] }); // brow ridges
        // jaw: its own piece so the mouth really opens; narrower than the upper teeth so they hang over it
        const j = R.jaw = grp(h, 6, -20, 0);
        B.ell(j, [62, -8, 0], [80, 17, 37], { col: 0, under: 3, k: 20, isl: 1, rot: [0, 0, 0.03] });
        B.ell(j, [124, -8, 0], [26, 15, 22], { col: 0, under: 3, k: 16, isl: 1 });
        B.ell(j, [62, 5, 0], [64, 7, 27], { col: 4, k: 5, isl: 1 });                                     // tongue
        // arms: deltoid, biceps, thick forearm with a fin blade, heavy fist
        R.arms = [];
        for (const [near, x, y] of [[false, 40, 150], [true, 56, 142]]) {
          const s = near ? 1 : -1, sh = grp(t, x, y, s * 102), up = grp(sh), fo = grp(up, 0, -100, 0);
          up.rotation.order = 'YXZ'; up.rotation.set(0, s * 0.18, 0.5); fo.rotation.z = -0.35;
          B.ell(up, [0, 0, 0], [52, 46, 50], hide({ k: 20 }));
          B.cap(up, [0, -12, 0], [0, -96, 0], 42, 35, hide({ k: 16 }));
          B.ell(up, [15, -48, 0], [32, 38, 30], hide({ k: 12 }));
          B.cap(fo, [0, 0, 0], [0, -84, 0], 35, 29, hide({ k: 14 })).ell(fo, [10, -28, 0], [31, 40, 31], hide({ k: 12 }));
          B.box(fo, [2, -106, 0], [36, 27, 42], 15, { col: 1, k: 12 });
          for (let i = 0; i < 4; i++) B.ell(fo, [30, -110, -27 + i * 18], [12, 12, 9], { col: 2, k: 6 });          // knuckles
          B.ell(fo, [-40, -48, 0], [36, 52, 8], { col: 1, k: 10, rot: [0, 0, 0.45] });                  // fin blade
          k = new Kit(); for (let i = 0; i < 4; i++) k.add(claw(40, 8, 0.5), 'horn', 6, -136, -27 + i * 18, 0, PI, PI - 0.15); solid(k, fo);
          R.arms.push({ near, up, fo });
        }
        // tail: a chain of joints the hide is skinned to, ending in a forked fin
        R.tail = new FLESH.Chain(R.root, 8); R.tail.pose(this.tail(0, 0, []));
        B.chain(R.tail, hide());
        const tip = R.tail.js[7];
        B.ell(tip, [28, 42, 0], [15, 56, 6], { col: 1, k: 10, rot: [0, 0, -0.5] });
        B.ell(tip, [22, -30, 0], [12, 36, 6], { col: 1, k: 10, rot: [0, 0, 0.55] });
        // gill slits: grooves cut into the neck with the glow inside
        k = new Kit();
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const gx = 66 + i * 14, gy = 196 - i * 5; B.cap(t, [gx - 4, gy - 22, s * 64], [gx + 4, gy + 22, s * 64], 6, 6, { sub: true, k: 3 }); k.add(F.rbox(5, 40, 4, 2), 'glow', gx, gy, s * 52, 0, s * 0.45, -0.18); }
        solid(k, t);
        for (const s of [1, -1]) B.ell(h, [100, 20, s * 37], [10, 8.5, 8], { sub: true, k: 4 });       // eye sockets
        R.skin = B.build(M.flesh);
        // rigid parts: eyes, nostrils, teeth, claws
        k = new Kit();
        for (const s of [1, -1]) { eye(k, 100, 20, s * 36, 7.5, -s * 0.7); k.add(F.rbox(12, 3, 4, 1), 'pupil', 146, 13, s * 10, 0, s * 0.3, 0); }
        fangRow(k, 36, 150, -14, 42, 12, 21, -1, 0.72, 0.35, 0.45); fangRow(k, 36, 150, -14, -42, 12, 21, -1, 0.72, 0.35, 0.45);
        fangRow(k, 48, 142, -12, 31, 9, 13, -1, 0.65); fangRow(k, 48, 142, -12, -31, 9, 13, -1, 0.65);
        solid(k, h);
        k = new Kit(); fangRow(k, 30, 134, 4, 30, 10, 17, 1, 0.72, 0.3, 0.45); fangRow(k, 30, 134, 4, -30, 10, 17, 1, 0.72, 0.3, 0.45); solid(k, j);
        proxy(h, -40, -45, -55, 168, 60, 55);
      },
      tail(ph, cr, P) { // tail joint points [x, y, z, r] for this moment
        const tp = to3(tailPath(-100, -120 + cr, PI - 0.25, 230, 48, 7, ph, 0.35));
        for (let i = 0; i < tp.length; i++) { const q = P[i] || (P[i] = [0, 0, 0, 0]), p = tp[i]; q[0] = p[0]; q[1] = p[1]; q[2] = Math.sin(ph - i * 0.6) * 18 * (i / tp.length); q[3] = Math.max(6, p[3] * 1.05); }
        return P;
      },
      update(K, R, a) {
        const cr = a.crouch * 30, wk = Math.sin(a.walk * 3);
        R.legs[0].lg.position.y = R.legs[1].lg.position.y = 150 - cr; R.legs[0].lg.rotation.z = 0.3 + wk * 0.3; R.legs[1].lg.rotation.z = -0.1 - wk * 0.3;
        for (const L of R.legs) L.kn.rotation.z = -0.35 - Math.max(0, -L.lg.rotation.z) * 0.6 - a.crouch * 0.5;
        R.tail.pose(this.tail(a.ph * 2.5, cr, R.tP || (R.tP = [])));
        R.torso.position.y = 150 - cr; R.torso.rotation.z = -a.lean * 0.6;
        R.head.position.y = 206 + a.breathe * 3; R.head.rotation.z = -a.head * 0.5; R.jaw.rotation.z = -a.jaw * 0.6;
        for (const A of R.arms) { const p = A.near ? a.pN : a.pF; A.up.rotation.set(0, (A.near ? 1 : -1) * 0.18, lerpA(0.5, 1.7, clamp(p, -0.6, 1.4))); A.fo.rotation.z = -lerpA(0.7, 0, clamp(p, 0, 1)); }
      },
    },
    // ===== STORMWING: wyvern — keeled chest, skinned neck and tail, horned beaked head, raptor legs with talons, a bone
    // spade on the tail, membrane wings stretched over jointed finger bones =====
    stormwing: {
      tail(a, P) { const tp = to3(tailPath(-100, -180, PI - 0.2 + Math.sin(a.ph) * 0.1, 260, 36, 9, a.ph * 2.6 + a.tail * 3, 0.5 + a.tail));
        for (let i = 0; i < tp.length; i++) { const q = P[i] || (P[i] = [0, 0, 0, 0]), p = tp[i]; q[0] = p[0]; q[1] = p[1]; q[2] = Math.sin(a.ph * 2.2 - i * 0.5) * 20 * (i / tp.length); q[3] = Math.max(4, p[3] * 0.95); }
        P.length = tp.length; return P; },
      neck(a, P) { const br = a.breathe * 3, hy = 338 + br - a.head * 50; return FLESH.spline([[40, 240 + br, 0, 40], [90, 280 + br, 0, 30], [130, 316 + br - a.head * 20, 0, 24], [152, hy, 0, 20]], 7, P); },
      build(R, M, K) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'stormwing', 4.5, { ao: 30 }), a0 = Object.assign({}, K.a, { ph: 0, breathe: 0, head: 0, tail: 0 });
        let k;
        R.legs = [];
        for (const z of [-34, 34]) {
          const lg = grp(R.root, z < 0 ? -30 : 16, 172, z), kn = grp(lg, 0, -90, 0); lg.rotation.z = 0.1; kn.rotation.z = 0.5;
          B.cap(lg, [0, 12, 0], [0, -86, 0], 28, 17, hide({ k: 16 })).ell(lg, [8, -26, 0], [24, 36, 21], hide({ k: 12 }));
          B.cap(kn, [0, 0, 0], [0, -78, 0], 15, 9, hide({ k: 10, col: 1 })).ell(kn, [8, -84, 0], [20, 7, 13], { col: 1, k: 8 });
          k = new Kit(); for (let i = 0; i < 3; i++) aim(k, claw(30, 5, 1.0), 'horn', [16, -86, (i - 1) * 10], [1, -0.55, (i - 1) * 0.35], [0, -1, 0]); aim(k, claw(22, 4, 0.8), 'horn', [-10, -84, 0], [-1, -0.6, 0], [0, -1, 0]); solid(k, kn);
          R.legs.push({ lg, kn });
        }
        B.ell(R.root, [-10, 218, 0], [100, 64, 60], hide({ k: 30 }));
        B.ell(R.root, [38, 200, 0], [62, 58, 46], { col: 3, k: 30 });                      // keeled chest
        B.ell(R.root, [-62, 196, 0], [60, 46, 46], hide({ k: 26 }));                       // hips
        for (const s of [1, -1]) B.ell(R.root, [0, 252, s * 40], [46, 28, 26], hide({ k: 22 })); // wing shoulders
        R.neck = new FLESH.Chain(R.root, 7); R.neck.pose(this.neck(a0, [])); B.chain(R.neck, hide());
        R.tail = new FLESH.Chain(R.root, 10); R.tail.pose(this.tail(a0, [])); B.chain(R.tail, hide());
        const tip = R.tail.js[9]; // the bone spade on the tail
        B.ell(tip, [30, 0, 0], [44, 16, 4], { col: 2, k: 8, mat: [1, 0.3, 0.2] }); B.ell(tip, [16, 0, 0], [18, 4, 14], { col: 2, k: 6 });
        const h = R.head = grp(R.root, 160, 338, 0);
        B.ell(h, [10, 8, 0], [36, 25, 24], hide({ k: 18 }));
        B.ell(h, [52, 4, 0], [52, 14, 17], hide({ k: 16 }));
        B.ell(h, [98, 0, 0], [16, 9, 11], hide({ k: 10 }));
        B.ell(h, [-8, 28, 0], [30, 12, 5], { col: 2, k: 8, rot: [0, 0, 0.3] });          // crest
        for (const s of [1, -1]) B.ell(h, [40, 18, s * 14], [24, 6, 8], { col: 1, k: 6, rot: [0, s * 0.3, 0] });
        B.ell(h, [56, -8, 0], [44, 5, 12], { col: 4, k: 4 });
        const j = R.jaw = grp(h, 0, -10, 0);
        B.ell(j, [44, -4, 0], [50, 8, 14], { col: 0, under: 3, k: 12, isl: 1 }); B.ell(j, [44, 3, 0], [42, 4, 10], { col: 4, k: 3, isl: 1 });
        for (const s of [1, -1]) B.ell(h, [46, 15, s * 20], [8, 7, 7], { sub: true, k: 3 });
        R.skin = B.build(M.flesh);
        k = new Kit();
        for (let i = 0; i < 6; i++) aim(k, claw(26 - i * 2, 6, 0.5), 'horn', [-70 + i * 22, 268 - Math.abs(i - 2) * 4, 0], [-0.45, 1, 0], [-1, 0, 0]);
        solid(k, R.root);
        k = new Kit();
        for (const s of [1, -1]) { aim(k, claw(84, 7, 0.7), 'horn', [-12, 26, s * 14], [-0.9, 0.45, s * 0.3]); aim(k, claw(56, 5, 0.6), 'horn', [4, 20, s * 20], [-0.8, 0.2, s * 0.6]); aim(k, claw(30, 4, 0.5), 'horn', [30, 22, s * 18], [-0.5, 0.6, s * 0.7]); eye(k, 46, 15, s * 20, 6.5, -s * 0.6); }
        fangRow(k, 34, 104, -11, 17, 6, 11, -1, 0.6); fangRow(k, 34, 104, -11, -17, 6, 11, -1, 0.6);
        solid(k, h);
        k = new Kit(); fangRow(k, 30, 92, 3, 13, 5, 9, 1, 0.6); fangRow(k, 30, 92, 3, -13, 5, 9, 1, 0.6); solid(k, j);
        R.mouth = new THREE.Mesh(sph(1, 12, 8), M.glow); R.mouth.position.set(64, -6, 0); h.add(R.mouth);
        // wings: a membrane stretched between the arm and four long finger bones
        const prof = [[0.8, 0], [1.2, 0.04], [0.75, 0.14], [0.55, 0.5], [0.65, 0.86], [1.05, 0.96], [0.4, 1]];
        const BONE = [9, 4].map(r => geo('wbone' + r, () => FORGE.lathe(prof.map(([q, y]) => [q * r, y]), 8)));
        R.wings = [];
        for (const side of [1, -1]) {
          const wg = grp(R.root, 0, 255, side * 40), NW = 7, g = new THREE.BufferGeometry(), pos = new Float32Array((NW + 1) * 2 * 3), idx = []; wg.scale.setScalar(1.22);
          for (let i = 0; i < NW; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
          const mem = new THREE.Mesh(g, M.wing); mem.frustumCulled = false; wg.add(mem);
          const bones = []; for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(BONE[i ? 1 : 0], i ? M.horn : M.dark); wg.add(b); bones.push(b); }
          const claw0 = new THREE.Mesh(claw(26, 5, 0.8), M.horn); wg.add(claw0);
          R.wings.push({ wg, geo: g, pos, bones, side, claw: claw0, NW });
        }
        R.v0 = new THREE.Vector3(0, 1, 0); R.v1 = new THREE.Vector3();
        proxy(h, -30, -26, -30, 112, 42, 30);
      },
      update(K, R, a) {
        const fl = a.fly;
        for (const L of R.legs) { L.lg.rotation.z = 0.1 + fl * 1.2; L.kn.rotation.z = 0.5 - fl * 0.7; }
        R.tail.pose(this.tail(a, R.tP || (R.tP = [])));
        const nk = R.neck.pose(this.neck(a, R.nP || (R.nP = []))), hp = R.nP[6];
        R.head.position.set(hp[0] + 8, hp[1], hp[2]); R.head.rotation.z = -a.head * 0.4; R.jaw.rotation.z = -a.jaw * 0.6; R.mouth.visible = a.jaw > 0.3; R.mouth.scale.setScalar(4 + a.jaw * 16);
        const bone = (b, p, q, th) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 1; b.position.set(p[0], p[1], p[2]); b.scale.set(th, L, th); R.v1.set(dx / L, dy / L, dz / L); b.quaternion.setFromUnitVectors(R.v0, R.v1); };
        const mid = (p, q, dx = 0, dy = 0) => [(p[0] + q[0]) / 2 + dx, (p[1] + q[1]) / 2 + dy, (p[2] + q[2]) / 2];
        for (const W2 of R.wings) {
          const sp = a.spread, s = W2.side, fp = Math.sin(a.ph * 7) * 0.08; W2.wg.rotation.x = -s * (a.flap * 0.85 + 0.1); W2.wg.rotation.y = -s * 0.25;
          const wr = [-30 * sp, 34, s * 160 * sp], tips = [[-230 * sp, -40, s * 250 * sp], [-170 * sp, 0, s * 330 * sp], [-80 * sp, 30, s * 360 * sp], [10 * sp, 46, s * 300 * sp]], root = [0, 0, 0], body = [-90, -60, s * 6];
          const lead = [root, wr, wr, wr, wr, tips[3], tips[3], tips[3]], trail = [body, mid(body, tips[0], 0, -30), tips[0], mid(tips[0], tips[1], 30), tips[1], mid(tips[1], tips[2], 30), tips[2], tips[3]];
          const P = W2.pos; for (let i = 0; i <= W2.NW; i++) { const L = lead[i], Tt = trail[i]; P.set([L[0], L[1], L[2], Tt[0], Tt[1] - (i % 2 ? fp * 40 : 0), Tt[2]], i * 6); }
          W2.geo.attributes.position.needsUpdate = true; W2.geo.computeVertexNormals(); W2.geo.computeBoundingSphere();
          bone(W2.bones[0], root, wr, 1.5); for (let i = 0; i < 4; i++) bone(W2.bones[i + 1], wr, tips[i], 1.2);
          W2.claw.position.set(wr[0], wr[1] + 6, wr[2]); W2.claw.rotation.set(0, 0, 0.4);
        }
      },
    },
    // ===== HADAL: abyssal titan — a hunched, armour-plated bulk with a ridge of horns, a broad six-eyed head with tusked
    // jaw and throat glow, huge clawed arms, column legs, and tendrils rising off its back =====
    hadal: {
      tent(a, T, P) { const s = T % 2 ? 1 : -1, row = T >> 1, z0 = s * (70 + row * 60), pts = to3(tailPath(-200 - row * 50, -120, -PI / 2 - 0.55 - row * 0.15, 340 + row * 40, 30, 10, a.ph * 1.8 + T * 1.7, 0.7));
        for (let i = 0; i < pts.length; i++) { const u = i / (pts.length - 1), p = pts[i], q = P[i] || (P[i] = [0, 0, 0, 0]); q[0] = p[0]; q[1] = p[1]; q[2] = z0 * (1 + u * 0.6) + Math.sin(a.ph * 1.5 + i * 0.5 + T) * 30 * u; q[3] = Math.max(4, p[3] * 1.2); }
        P.length = pts.length; return P; },
      build(R, M, K) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'hadal', 7, { ao: 56 }), a0 = Object.assign({}, K.a, { ph: 0 });
        let k;
        B.ell(R.root, [-20, 326, 0], [176, 140, 214], hide({ k: 50, rot: [0, 0, -0.2], nz: 8, nf: 0.02 }));
        B.ell(R.root, [-50, 172, 0], [160, 150, 156], hide({ k: 50, nz: 6, nf: 0.025 }));
        B.ell(R.root, [62, 214, 0], [86, 170, 124], { col: 3, k: 40, rot: [0, 0, -0.25] });
        B.ell(R.root, [-190, 150, 0], [90, 70, 112], hide({ k: 40 }));                                  // where the tendrils root
        for (let i = 0; i < 6; i++) B.box(R.root, [138 - i * 7, 112 + i * 36, 0], [16, 9, 72 - i * 5], 6, { col: 2, k: 6, rot: [0, 0, -0.25], mat: [1, 0.3, 0.4] }); // ventral armour plates
        R.legs = []; for (const z of [-120, 120]) { const lg = grp(R.root, -50, 120, z);
          B.cap(lg, [0, 30, 0], [0, -108, 0], 66, 74, hide({ k: 34 })).ell(lg, [16, -114, 0], [96, 24, 84], { col: 1, k: 22 });
          for (let i = 0; i < 3; i++) B.cap(lg, [60, -114, (i - 1) * 40], [94, -118, (i - 1) * 48], 20, 16, { col: 1, k: 12 });
          k = new Kit(); for (let i = 0; i < 3; i++) aim(k, claw(48, 13, 0.8), 'horn', [96, -118, (i - 1) * 48], [1, -0.25, 0], [0, -1, 0]); solid(k, lg); R.legs.push(lg); }
        R.tents = []; for (let i = 0; i < 4; i++) { const C = new FLESH.Chain(R.root, 11); C.pose(this.tent(a0, i, [])); B.chain(C, hide({ col: i % 2 ? 1 : 0, mat: [0.4, 0.3, 0.3] })); R.tents.push({ C, i, P: [] }); }
        const h = R.head = grp(R.root, 120, 410, 0);
        B.ell(h, [40, 6, 0], [140, 62, 104], hide({ k: 40, rot: [0, 0, 0.06] }));
        B.ell(h, [66, 50, 0], [100, 24, 92], { col: 1, k: 24, rot: [0, 0, 0.1] });
        B.ell(h, [150, -10, 0], [52, 34, 72], hide({ k: 30 }));
        B.ell(h, [112, -24, 0], [104, 10, 72], { col: 4, k: 6 });
        const j = R.jaw = grp(h, 10, -36, 0);
        B.ell(j, [66, -28, 0], [140, 36, 92], { col: 2, under: 3, k: 30, isl: 1 }); B.ell(j, [70, -2, 0], [110, 8, 66], { col: 4, k: 5, isl: 1 });
        const EYE = []; for (let i = 0; i < 6; i++) { const x = 96 + (i % 3) * 22, y = 34 - Math.floor(i / 3) * 22 + (i % 3) * 2, z = 78 - (i % 3) * 18, r = i < 3 ? 13 : 9; EYE.push([x, y, z, r]); for (const s of [1, -1]) B.ell(h, [x, y, s * z], [r + 3, r + 2, r + 2], { sub: true, k: 4 }); }
        // arms: their own pieces (the shoulders swing far), elbow skin bends
        R.arms = [];
        for (const [near, x, y] of [[false, 10, 380], [true, 30, 372]]) {
          const s = near ? 1 : -1, shg = grp(R.root, x, y, s * 215), up = grp(shg), fo = grp(up, 0, -140, 0), ia = near ? 4 : 5;
          up.rotation.order = 'YXZ'; up.rotation.set(0, s * 0.2, 0.6); fo.rotation.z = -0.5;
          B.ell(up, [0, 8, 0], [82, 74, 82], hide({ isl: ia, k: 30, nz: 5, nf: 0.03 }));
          B.cap(up, [0, -10, 0], [0, -136, 0], 64, 54, hide({ isl: ia, k: 26 })).ell(up, [20, -70, 0], [50, 56, 46], hide({ isl: ia, k: 18 }));
          B.ell(fo, [0, 0, 0], [54, 54, 54], hide({ isl: ia, k: 20 })).cap(fo, [0, -6, 0], [0, -118, 0], 54, 66, hide({ isl: ia, k: 24 }));
          B.box(fo, [6, -146, 0], [36, 30, 54], 18, { col: 1, isl: ia, k: 18 });
          for (let i = 0; i < 4; i++) B.cap(fo, [20, -160, -42 + i * 28], [30, -186, -46 + i * 30], 14, 11, { col: 1, isl: ia, k: 8 });
          k = new Kit(); for (let i = 0; i < 3; i++) aim(k, claw(60, 14, 0.5), 'horn', [-34, 30 - i * 36, s * 40], [-0.8, 0.5, s * 0.4], [0, 1, 0]); solid(k, up);
          k = new Kit(); for (let i = 0; i < 4; i++) aim(k, claw(78, 12, 0.9), 'horn', [32, -188, -46 + i * 30], [0.25, -1, (i - 1.5) * 0.12], [1, 0, 0]); aim(k, claw(62, 11, 0.8), 'horn', [-22, -164, 0], [-0.4, -1, 0], [-1, 0, 0]); solid(k, fo);
          R.arms.push({ near, up, fo });
        }
        R.skin = B.build(M.flesh);
        k = new Kit(); // ridge of horns down the back, spikes along the flanks
        for (let i = 0; i < 9; i++) { const t = i / 8, x = lerpA(-180, 110, t), yy = 326 + 140 * Math.sqrt(Math.max(0, 1 - ((x + 20) / 185) ** 2)) - 14; aim(k, claw(Math.round(100 + Math.sin(t * PI) * 70), Math.round(28 - Math.abs(t - 0.5) * 18), 0.5), 'horn', [x, yy, 0], [-Math.sin(0.55 - t * 0.7), Math.cos(0.55 - t * 0.7), 0], [-1, 0, 0]); }
        for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const t = i / 6, x = lerpA(-200, 40, t); aim(k, claw(54, 14, 0.5), 'horn', [x, 330 + Math.sin(t * PI) * 100, s * (176 - Math.abs(t - 0.5) * 70)], [-0.2, 0.6, s], [0, 1, 0]); }
        solid(k, R.root);
        k = new Kit();
        for (let i = 0; i < 7; i++) { const hh = Math.round(90 + Math.sin(i * 1.9) * 26 + (i === 3 ? 60 : 0)); aim(k, claw(hh, 15, 0.45), 'horn', [-70 + i * 26, 62, 0], [-Math.sin(0.5 + i * 0.03), Math.cos(0.5 + i * 0.03), 0], [-1, 0, 0]); if (i % 2) for (const s of [-1, 1]) aim(k, claw(Math.round(hh * 0.7), 11, 0.45), 'horn', [-60 + i * 26, 52, s * 70], [-0.5, 0.8, s * 0.6]); }
        for (const [x, y, z, r] of EYE) for (const s of [1, -1]) eye(k, x, y, s * z, r, -s * 0.55);
        fangRow(k, 60, 176, -26, 74, 11, 28, -1, 0.5); fangRow(k, 60, 176, -26, -74, 11, 28, -1, 0.5); fangRow(k, 70, 166, -22, 56, 9, 18, -1, 0.5); fangRow(k, 70, 166, -22, -56, 9, 18, -1, 0.5);
        solid(k, h);
        k = new Kit(); fangRow(k, 40, 160, 4, 66, 10, 26, 1, 0.5); fangRow(k, 40, 160, 4, -66, 10, 26, 1, 0.5); for (const s of [1, -1]) aim(k, claw(64, 13, 0.5), 'horn', [30, -40, s * 84], [0.25, 1, s * 0.25], [1, 0, 0]); solid(k, j);
        R.throat = new THREE.Mesh(sph(1, 16, 10), M.glow); R.throat.position.set(150, -36, 0); h.add(R.throat);
        proxy(h, -90, -80, -110, 200, 90, 110);
      },
      update(K, R, a) {
        const br = a.breathe * 4;
        for (const T of R.tents) T.C.pose(this.tent(a, T.i, T.P));
        R.legs[0].rotation.z = Math.sin(a.walk * 2) * 0.15; R.legs[1].rotation.z = -Math.sin(a.walk * 2) * 0.15;
        R.head.position.y = 410 + br; R.head.rotation.z = -(a.head * 0.3 + a.lean * 0.3); R.jaw.rotation.z = -a.jaw * 0.5;
        const thr = Math.max(a.jaw * 0.6, a.beam); R.throat.visible = thr > 0.1; R.throat.scale.setScalar(10 + 70 * a.beam + 10 * a.jaw);
        for (const A of R.arms) { const ex = A.near ? a.armN : a.armF, upv = A.near ? a.upN : a.upF; A.up.rotation.set(0, (A.near ? 1 : -1) * 0.2, lerpA(0.6, 1.6, clamp(ex, -0.5, 1.4)) + upv * 1.6); A.fo.rotation.z = -lerpA(0.9, 0, clamp(ex, 0, 1)) + upv * 0.2; }
      },
    },
    // ===== TETHRAX: deep-sea grasper — a towering soft mantle with fins, a cluster of eyes under hooded lids over a hooked
    // beak, four walking tentacles and two long hunting arms grown out of one body, suckers on their undersides =====
    tethrax: {
      legP(a, L, P) { const br = a.breathe * 5, t = a.ph, w = a.walk || 0, ph = w * 2 + L.i * 1.57, lift = Math.max(0, Math.sin(ph)) * 42, sw = Math.sin(ph) * 32, fx = L.fx, sz = L.sz, ox = fx * (185 + sw), oz = sz * 172;
        return FLESH.spline([[fx * 40, 195 + br, sz * 52, 54], [fx * 115, 150 + lift * 0.5, sz * 118, 40], [ox, 64 + lift, oz, 27], [ox + fx * 40, 14 + lift * 0.4, oz + sz * 30, 15], [ox + fx * 64, 40 + Math.sin(t * 2 + L.i) * 8, oz + sz * 52, 6]], 9, P); },
      armP(a, A) { // hunting arms: an S-curve held high like a scorpion's; extend, raise, whip sideways, or reach out to a target
        const t = a.ph, br = a.breathe * 5, s = A.s, ex = clamp(A.near ? a.armN : a.armF, -0.6, 1.6), up = A.near ? a.upN : a.upF, wh = A.near ? a.whipN : a.whipF, sx = 72, sy = 300 + br, sz = s * 118;
        let P = [[sx, sy, sz, 36], [sx + 40 + ex * 90, sy + 80 + up * 80, sz + s * 82, 29], [sx + 120 + ex * 200, sy + 120 + up * 200 - ex * 60, sz + s * 72, 22], [sx + 190 + ex * 300, sy + 60 + up * 300 - ex * 130, sz + s * 12, 16],
          [sx + 230 + ex * 380, sy - 30 + up * 380 - ex * 150 + Math.sin(t * 3 + s) * 12, sz - s * 38, 10], [sx + 232 + ex * 400, sy + up * 400 - ex * 130 + Math.sin(t * 4 + s) * 10, sz - s * 78, 6]];
        const phi = (wh || 0) * 1.3 * s, c = Math.cos(phi), n = Math.sin(phi);
        P = P.map(p => { const dx = p[0] - sx, dz = p[2] - sz; return [sx + dx * c + dz * n, p[1], sz - dx * n + dz * c, p[3]]; });
        const rch = A.near ? clamp(a.reach || 0, 0, 1) : 0;
        if (rch > 0.01) { const tx = a.rf || 400, ty = a.ry || 200, tz = a.rs || 0;
          P = P.map((p, i) => { const u = i / (P.length - 1); return [lerpA(p[0], sx + (tx - sx) * u, rch * (i ? 1 : 0)), lerpA(p[1], sy + (ty - sy) * u + Math.sin(u * PI) * 70, rch * (i ? 1 : 0)), lerpA(p[2], sz + (tz - sz) * u, rch * (i ? 1 : 0)), p[3] * (1 - rch * 0.25 * u)]; }); }
        return P; },
      build(R, M, K) {
        const F = FORGE, { Kit, sph, lathe } = F, B = flesh(R, 'tethrax', 5, { ao: 44 }), a0 = Object.assign({}, K.a, { ph: 0, breathe: 0, walk: 0, armN: 0, armF: 0, upN: 0, upF: 0, whipN: 0, whipF: 0, reach: 0 });
        const soft = (o = {}) => Object.assign({ col: 0, under: 3, top: 1, mat: [0.3, 0.15, 0.35] }, o);
        let k;
        B.ell(R.root, [0, 200, 0], [128, 84, 118], soft({ k: 40 }));
        B.ell(R.root, [0, 150, 0], [168, 28, 168], { col: 1, k: 30, mat: [0.3, 0.1, 0.3] });             // webbed skirt
        B.ell(R.root, [46, 186, 0], [84, 70, 94], { col: 3, k: 36, rot: [0, 0, -0.2] });                 // pale throat
        B.ell(R.root, [-75, 372, 0], [122, 186, 110], soft({ k: 50, rot: [0, 0, 0.55], nz: 5, nf: 0.025 })); // the mantle, swept up and back
        B.ell(R.root, [-150, 478, 0], [70, 92, 60], soft({ k: 40, rot: [0, 0, 0.8] }));
        for (const s of [1, -1]) B.ell(R.root, [-150, 478, s * 74], [8, 72, 40], { col: 2, k: 14, rot: [0, 0, 0.8], mat: [0.3, 0.3, 0.6] }); // mantle fins
        R.legs = []; for (let i = 0; i < 4; i++) { const L = { fx: i < 2 ? 1 : -1, sz: i % 2 ? 1 : -1, i, P: [] }; L.C = new FLESH.Chain(R.root, 9); L.C.pose(this.legP(a0, L, [])); B.chain(L.C, soft({ col: i % 2 ? 1 : 0 })); R.legs.push(L); }
        R.arms = []; for (const near of [true, false]) { const A = { near, s: near ? 1 : -1, S: [] }; A.C = new FLESH.Chain(R.root, 11); A.C.pose(FLESH.spline(this.armP(a0, A), 11, [])); B.chain(A.C, soft({ col: near ? 0 : 1 }));
          A.hook = new THREE.Mesh(claw(66, 15, 1.2, 0.7), M.horn); A.hook.userData.slot = 'horn'; R.root.add(A.hook); R.arms.push(A); }
        for (const C of [...R.legs.map(L => L.C), ...R.arms.map(A => A.C)]) for (let i = 1; i < C.n - 1; i++) { const r = C.restPts[i][3], l = C.restPts[i][4]; if (r < 13) continue; // suckers on the undersides
          for (const f of [0.3, 0.8]) for (const s of [1, -1]) B.ell(C.js[i], [l * f, -r * 0.84, s * r * 0.36], [r * 0.3, r * 0.2, r * 0.3], { col: 3, k: 3, mat: [0.2, 0, 0.2] }); }
        const h = R.head = grp(R.root, 95, 255, 0);
        B.ell(h, [0, 20, 0], [80, 66, 92], soft({ k: 36, rot: [0, 0, 0.1] }));
        B.ell(h, [12, 62, 0], [64, 22, 80], { col: 1, k: 20, rot: [0, 0, 0.15] });
        for (const s of [1, -1]) B.ell(h, [50, 58, s * 62], [30, 14, 30], { col: 1, k: 10, rot: [0, -s * 0.5, -0.2] }); // eyelid hoods
        B.ell(h, [58, -16, 0], [40, 24, 36], { col: 4, k: 10 });
        for (const s of [1, -1]) B.ell(h, [52, 42, s * 64], [25, 24, 24], { sub: true, k: 4 });
        R.skin = B.build(M.flesh);
        k = new Kit();
        for (let i = 0; i < 9; i++) { const t = i / 8; aim(k, claw(Math.round(52 - t * 18), Math.round(13 - t * 5), 0.4), 'horn', [lerpA(20, -190, t), lerpA(366, 552, t), 0], [-Math.sin(0.5 + t * 0.6), Math.cos(0.5 + t * 0.6), 0], [-1, 0, 0]); }
        for (const z of [1, -1]) for (let i = 0; i < 7; i++) { const t = i / 6; k.add(sph(7 + (i % 2) * 3, 8, 6), 'glow', lerpA(14, -168, t), lerpA(318, 480, t), z * (92 - t * 30)); }
        solid(k, R.root);
        k = new Kit();
        const ceye = (x, y, z, r, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); k.add(sph(r, 14, 10), 'eye', x, y, z); k.add(F.rbox(r * 0.5, r * 0.36, r * 1.5, r * 0.12, 1), 'pupil', x + c * r * 0.82, y, z - s * r * 0.82, 0, yaw, 0); };
        for (const z of [1, -1]) { ceye(52, 42, z * 64, 23, -z * 0.55); for (let i = 0; i < 3; i++) ceye(30 + i * 15, 82 + i * 4, z * (44 - i * 14), 9 - i * 1.5, -z * 0.3); }
        aim(k, claw(92, 30, 1.0, 0.8), 'horn', [60, 0, 0], [0.55, -1, 0], [-1, 0, 0]); // upper beak, hooked down
        solid(k, h);
        const j = R.jaw = grp(h, 50, -22, 0); k = new Kit(); aim(k, claw(64, 24, 0.7, 0.8), 'horn', [10, -2, 0], [0.75, -1, 0], [1, 0, 0]); solid(k, j); // lower beak
        R.feelers = []; for (let i = 0; i < 6; i++) { const t = new FORGE.Tube(7, 8), m = new THREE.Mesh(t.geo, M[i % 2 ? 'bellyT' : 'darkT']); m.frustumCulled = false; m.userData.slot = i % 2 ? 'bellyT' : 'darkT'; h.add(m); R.feelers.push(t); }
        R.eyes = [grp(h, 52, 40, 62), grp(h, 52, 40, -62)]; R.mouth = grp(h, 108, -30, 0);
        R.ink = new THREE.Mesh(sph(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x14061c, transparent: true, opacity: 0.85, depthWrite: false })); R.ink.position.set(120, -30, 0); R.ink.visible = false; h.add(R.ink);
        R.glowBase = M.glow.color.clone();
        proxy(h, -80, -60, -95, 120, 90, 95);
      },
      update(K, R, a) {
        const br = a.breathe * 5, t = a.ph, UP = R._up || (R._up = new THREE.Vector3(0, 1, 0)), dv = R._dv || (R._dv = new THREE.Vector3());
        for (const L of R.legs) L.C.pose(this.legP(a, L, L.P));
        for (const A of R.arms) { const S = FLESH.spline(this.armP(a, A), 11, A.S); A.C.pose(S); const e = S[10], q = S[9]; A.hook.position.set(e[0], e[1], e[2]); dv.set(e[0] - q[0], e[1] - q[1], e[2] - q[2]).normalize(); A.hook.quaternion.setFromUnitVectors(UP, dv); }
        R.head.position.y = 255 + br; R.head.rotation.z = -(a.head * 0.3 + a.lean * 0.25); R.jaw.rotation.z = -a.jaw * 0.55;
        R.feelers.forEach((T, i) => { const ang = (i / 6) * PI * 2, by = -24 + Math.cos(ang) * 22, bz = Math.sin(ang) * 30, op = a.jaw * 20;
          T.set([[52, by, bz, 7], [80 + op, by - 26 + Math.sin(t * 4 + i) * 8, bz * 1.3, 5], [98 + op, by - 54 + Math.sin(t * 5 + i * 2) * 12, bz * 1.45 + Math.sin(t * 3 + i) * 10, 2]]); });
        R.ink.visible = (a.ink || 0) > 0.05; if (R.ink.visible) R.ink.scale.setScalar(12 + a.ink * 55);
        if (R.glowBase && !R.isHolo) R.M.glow.color.copy(R.glowBase).multiplyScalar(0.55 + 0.45 * Math.sin(t * 2.6));
      },
    },
    // ===== SCORIA: volcanic knuckle-walker. Dark basalt hide whose cracks glow with the lava underneath, a crust of faceted
    // rock slabs on the hump, shoulders, arms and thighs (they sink away as the crust cracks, then grow back), smoking vent
    // cones on the back, huge stone-knuckled forearms and a small head carried low between the shoulders =====
    scoria: {
      build(R, M, K) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'scoria', 8, { ao: 64 }), rnd = mulberry32(71);
        const bas = (o = {}) => Object.assign({ col: 0, under: 3, ua: 0.45, top: 2, ta: 0.3, mat: [1, 0.85, 0], nz: 5, nf: 0.035 }, o);
        const lava = (o = {}) => Object.assign({ col: 3, mat: [0.4, 1, 0] }, o), fist = (o = {}) => bas(Object.assign({ col: 1, mat: [0.6, 0.25, 0] }, o));
        const t = R.torso = grp(R.root, 0, 300, 0), HUMP = [[-14, 104, 0], [150, 116, 164]], SHO = [[44, 118, 138], [84, 70, 76]];
        B.ell(R.root, [-116, 236, 0], [94, 72, 124], bas({ k: 44 }));
        B.ell(t, ...HUMP, bas({ k: 50 })).ell(t, [70, 24, 0], [96, 104, 118], bas({ k: 46 })).ell(t, [-8, -58, 0], [108, 86, 106], bas({ k: 44, col: 3, under: 1, mat: [0.8, 1, 0] }));
        for (const s of [1, -1]) B.ell(t, [SHO[0][0], SHO[0][1], s * SHO[0][2]], SHO[1], bas({ k: 40 })); // shoulder masses
        const vents = [[PI * 0.92, 0.62, 1.15], [PI * 0.76, 0.92, 0.9], [PI * 1.2, 0.8, 1.0], [PI * 1.04, 1.12, 0.8]].map(([th, ph, sc]) => { const e = onEll(...HUMP, th, ph); return { p: e.p, n: norm3(e.n[0], e.n[1] + 0.9, e.n[2]), sc }; });
        for (const V of vents) B.cap(t, add3(V.p, V.n, -20), add3(V.p, V.n, 58 * V.sc), 48 * V.sc, 24 * V.sc, bas({ k: 22 }));
        const h = R.head = grp(t, 150, 30, 0);
        B.ell(h, [0, 8, 0], [66, 52, 60], bas({ k: 26 })).ell(h, [34, 36, 0], [46, 17, 60], bas({ k: 14, col: 1 })).ell(h, [56, -4, 0], [42, 30, 44], bas({ k: 20 }));
        for (const s of [1, -1]) B.ell(h, [20, 8, s * 50], [30, 30, 18], bas({ k: 14 })); // cheek plates
        B.ell(h, [44, -26, 0], [46, 8, 34], lava({ k: 5 })); // lava glowing between the jaws
        const j = R.jaw = grp(h, 4, -28, 0);
        B.ell(j, [42, -14, 0], [54, 18, 46], bas({ k: 16, isl: 1, under: 1 })).ell(j, [40, 2, 0], [46, 6, 34], lava({ k: 4, isl: 1 }));
        R.arms = [];
        for (const near of [true, false]) {
          const s = near ? 1 : -1, sh = grp(t, 40, 120, s * 170), up = grp(sh), el = grp(up, 0, -200, 0), ia = near ? 2 : 3; up.rotation.z = 0.35; el.rotation.z = -0.3;
          B.ell(up, [0, -4, 0], [78, 76, 78], bas({ k: 30, isl: ia })).cap(up, [0, -10, 0], [0, -190, 0], 60, 50, bas({ k: 26, isl: ia }));
          B.ell(el, [0, 0, 0], [54, 54, 54], bas({ k: 20, isl: ia })).cap(el, [0, 0, 0], [6, -180, 0], 58, 86, bas({ k: 30, isl: ia }));
          B.box(el, [10, -226, 0], [70, 40, 84], 28, fist({ k: 20, isl: ia }));
          for (let i = 0; i < 4; i++) B.ell(el, [40, -258, -57 + i * 38], [30, 24, 22], fist({ k: 10, isl: ia }));
          R.arms.push({ near, up, el });
        }
        R.legs = [];
        for (const far of [false, true]) {
          const s = far ? -1 : 1, lg = grp(R.root, -120, 230, s * 110), kn = grp(lg, 0, -140, 0); lg.rotation.z = 0.3; kn.rotation.z = -0.55;
          B.cap(lg, [0, 24, 0], [0, -134, 0], 72, 58, bas({ k: 30 })).cap(kn, [0, 0, 0], [0, -100, 0], 56, 46, bas({ k: 22 }));
          B.ell(kn, [26, -112, 0], [74, 24, 62], fist({ k: 18 }));
          for (let i = 0; i < 3; i++) B.ell(kn, [84, -116, (i - 1) * 36], [26, 18, 18], fist({ k: 10 }));
          R.legs.push({ lg, kn, far });
        }
        for (const V of vents) B.cap(t, add3(V.p, V.n, 30 * V.sc), add3(V.p, V.n, 90 * V.sc), 15 * V.sc, 17 * V.sc, { sub: true, k: 6 }); // vent craters
        for (const s of [1, -1]) B.ell(h, [52, 18, s * 28], [12, 10, 10], { sub: true, k: 4 }); // eye sockets
        R.skin = B.build(M.flesh);
        let k = new Kit();
        for (const s of [1, -1]) { eye(k, 52, 18, s * 28, 9, -s * 0.4); aim(k, claw(50, 12, 0.5), 'horn', [8, 42, s * 44], [-0.6, 0.6, s * 0.6]); aim(k, claw(32, 9, 0.4), 'horn', [38, 44, s * 32], [-0.3, 0.8, s * 0.5]); }
        fangRow(k, 12, 86, -24, 33, 7, 18, -1, 0.5, 0.2, 0.6, 'horn'); fangRow(k, 12, 86, -24, -33, 7, 18, -1, 0.5, 0.2, 0.6, 'horn'); solid(k, h);
        k = new Kit(); fangRow(k, 8, 82, 4, 30, 6, 14, 1, 0.5, 0.2, 0.6, 'horn'); fangRow(k, 8, 82, 4, -30, 6, 14, 1, 0.5, 0.2, 0.6, 'horn'); solid(k, j);
        R.vents = vents.map(V => { const g = new THREE.Mesh(sph(1, 12, 8), M.glow); g.position.set(...add3(V.p, V.n, 52 * V.sc)); g.quaternion.setFromUnitVectors(Y3, new THREE.Vector3(...V.n)); g.userData.sc = V.sc; t.add(g); return g; });
        // the crust: faceted basalt slabs drawn as one instanced mesh; each rides its joint and sinks into the hide as the
        // crust cracks (crust 1 → 0), growing back as it recovers
        R.plates = [];
        const slab = (jt, p, n, w, hh, th) => { const N = new THREE.Vector3(n[0], n[1], n[2]).normalize();
          R.plates.push({ j: jt, p: new THREE.Vector3(p[0], p[1], p[2]), n: N, q: new THREE.Quaternion().setFromUnitVectors(Z3, N).multiply(new THREE.Quaternion().setFromAxisAngle(Z3, rnd() * PI)), s: new THREE.Vector3(w, hh, th), r: rnd() }); };
        const clear = p => vents.every(V => Math.hypot(p[0] - V.p[0], p[1] - V.p[1], p[2] - V.p[2]) > 72);
        for (let i = 0; i < 60 && R.plates.length < 24; i++) { const e = onEll(...HUMP, rnd() * TAU, 0.08 + rnd() * 1.25); if ((e.p[0] > 90 && e.p[1] < 160) || !clear(e.p)) continue; slab(t, e.p, e.n, 44 + rnd() * 22, 36 + rnd() * 18, 22); }
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const e = onEll([SHO[0][0], SHO[0][1], s * SHO[0][2]], SHO[1], s * (0.9 + rnd() * 1.4), 0.2 + rnd() * 0.9); slab(t, e.p, e.n, 36 + rnd() * 14, 32 + rnd() * 12, 20); }
        for (const A of R.arms) { for (let i = 0; i < 4; i++) { const a = rnd() * TAU; slab(A.up, [Math.cos(a) * 56, -40 - rnd() * 130, Math.sin(a) * 56], [Math.cos(a), 0.1, Math.sin(a)], 34 + rnd() * 10, 40 + rnd() * 14, 18); }
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + rnd() * 0.5, sy = -30 - (i % 2) * 70 - rnd() * 50, rr = 58 + (-sy / 180) * 28; slab(A.el, [Math.cos(a) * rr, sy, Math.sin(a) * rr], [Math.cos(a), -0.05, Math.sin(a)], 38 + rnd() * 12, 46 + rnd() * 14, 20); } }
        for (const L of R.legs) for (let i = 0; i < 4; i++) { const a = rnd() * TAU; slab(L.lg, [Math.cos(a) * 62, -20 - rnd() * 90, Math.sin(a) * 62], [Math.cos(a), 0, Math.sin(a)], 34 + rnd() * 10, 38 + rnd() * 10, 18); }
        for (let i = 0; i < 9; i++) { const e = onEll([-116, 236, 0], [94, 72, 124], PI * 0.55 + rnd() * PI * 0.9, -0.1 + rnd() * 1.1); slab(R.root, e.p, e.n, 40 + rnd() * 16, 34 + rnd() * 14, 20); } // haunches
        for (const s of [1, -1]) slab(h, [30, 52, s * 24], [0.3, 1, s * 0.4], 30, 22, 14); // brow plates
        const rockM = M.rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.03, flatShading: true }); M.all.push(rockM);
        const IM = R.crust = new THREE.InstancedMesh(rockGeo(5), rockM, R.plates.length); IM.frustumCulled = false; IM.castShadow = IM.receiveShadow = true; R.root.add(IM);
        const pal = M.flesh.userData.u.uPal.value, tc = new THREE.Color(); R.plates.forEach((P, i) => IM.setColorAt(i, tc.copy(pal[1]).lerp(pal[2], 0.15 + rnd() * 0.35)));
        R.pjs = [...new Set(R.plates.map(P => P.j))];
        R.mouth = grp(h, 70, -22, 0);
        proxy(h, -60, -60, -60, 100, 60, 60);
      },
      update(K, R, a) {
        const br = a.breathe * 4, cr = (a.crouch || 0) * 40, slam = a.slam || 0, crust = clamp(a.crust === undefined ? 1 : a.crust, 0, 1), w = a.walk || 0, vt = a.vent || 0;
        R.torso.position.y = 300 + br - cr; R.torso.rotation.z = -(a.lean || 0) * 0.3 - Math.max(0, slam) * 0.22 + Math.max(0, -slam) * 0.3;
        for (const A of R.arms) { const far = !A.near, up = (far ? a.upF : a.upN) + Math.max(0, slam) * 1.4, ex = (far ? a.armF : a.armN) + Math.max(0, -slam) * 2.2, kw = Math.sin(w * 2 + (far ? PI : 0)) * 0.22 * (1 - clamp(up + ex, 0, 1));
          const ua = 0.35 + clamp(up, -0.3, 1.6) * 1.55 + clamp(ex, -0.6, 1.6) * 0.6 + kw, fa = ua - 0.3 - clamp(up, 0, 1.6) * 0.15 + clamp(ex, -0.6, 1.6) * 0.45;
          A.up.rotation.z = ua; A.el.rotation.z = fa - ua; }
        for (const L of R.legs) { const p = w * 2 + (L.far ? PI : 0); L.lg.position.y = 230 - cr * 0.5; L.lg.rotation.z = 0.3 + Math.sin(p) * 0.28; L.kn.rotation.z = -0.55 - Math.max(0, Math.cos(p)) * 0.25; }
        R.head.rotation.z = -(a.head || 0) * 0.4; R.jaw.rotation.z = -(a.jaw || 0) * 0.6;
        for (const g of R.vents) { const s = g.userData.sc * (1 + vt * 0.4 + (a.heat || 0) * 0.2); g.scale.set(17 * s, 5 + vt * 44, 17 * s); }
        if (R.isHolo) return;
        R.M.flesh.userData.u.uHeat.value = 0.45 + clamp(a.heat || 0, 0, 1) * 0.9 + (1 - crust) * 0.9 + vt * 0.4;
        for (const jt of R.pjs) { const m = jt.userData.rel || (jt.userData.rel = new THREE.Matrix4()); m.identity(); for (let o = jt; o && o !== R.root; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); } }
        const m4 = R.m4 || (R.m4 = new THREE.Matrix4()), v = R.v3 || (R.v3 = new THREE.Vector3()), sc = R.s3 || (R.s3 = new THREE.Vector3());
        for (let i = 0; i < R.plates.length; i++) { const P = R.plates[i], s0 = clamp((crust - P.r * 0.6) / 0.4, 0, 1), s = s0 * s0 * (3 - 2 * s0);
          v.copy(P.p).addScaledVector(P.n, P.s.z * (0.1 - 1.1 * (1 - s))); sc.copy(P.s).multiplyScalar(0.3 + 0.7 * s); R.crust.setMatrixAt(i, m4.compose(v, P.q, sc).premultiply(P.j.userData.rel)); }
        R.crust.instanceMatrix.needsUpdate = true;
      },
    },
    // ===== PRISMANTIS: mantis-shrimp striker. An upright iridescent shell, eyes on stalks with a glowing mid-band, two
    // folded raptorial arms ending in heavy clubs that snap out, four jointed walking legs, a wide flat plated abdomen
    // ending in a spined tail fan; it can tuck up and roll =====
    prismantis: {
      tail(a, P, cu = 0) { // abdomen joint points: curls under as a.tail rises (and right round when it rolls up), sways a little
        const c = clamp(a.tail || 0, -0.5, 1.2) * (1 - cu) + cu * 2.5, sw = Math.sin(a.ph * 1.6) * 0.04, P0 = [[-20, 196, 58], [-100, 186, 56], [-176, 168, 50], [-240, 146, 42], [-288, 116, 32], [-318, 84, 24]];
        let x = P0[0][0], y = P0[0][1], ang = 0;
        for (let i = 0; i < 6; i++) { const q = P[i] || (P[i] = [0, 0, 0, 0]); if (i) { const dx = P0[i][0] - P0[i - 1][0], dy = P0[i][1] - P0[i - 1][1]; ang += c * 0.32 + sw; const cs = Math.cos(ang), sn = Math.sin(ang); x += dx * cs - dy * sn; y += dx * sn + dy * cs; }
          q[0] = x; q[1] = y; q[2] = Math.sin(a.ph * 1.6 - i * 0.5) * 14 * i / 5; q[3] = P0[i][2]; }
        P.length = 6; return P; },
      build(R, M, K) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'prismantis', 5, { ao: 34 }), a0 = Object.assign({}, K.a, { ph: 0, tail: 0 });
        const shell = (o = {}) => Object.assign({ col: 0, under: 3, top: 1, mat: [0.85, 0.1, 0.75] }, o);
        let k;
        const pv = R.pivot = grp(R.root), th = R.thorax = grp(pv, 0, 210, 0);
        B.ell(th, [0, 30, 0], [70, 82, 62], shell({ k: 24 })).ell(th, [12, 104, 0], [60, 56, 56], shell({ k: 22 })).ell(th, [40, 96, 0], [36, 64, 44], shell({ k: 20 }));
        B.ell(th, [36, 150, 0], [74, 20, 60], shell({ k: 14, col: 2 })); // carapace shield
        B.ell(th, [34, 16, 0], [40, 60, 38], { col: 3, k: 20, mat: [0.6, 0, 0.45] }); // pale front
        for (let i = 0; i < 3; i++) B.ell(th, [-34 + i * 4, -26 + i * 26, 0], [50, 15, 60 - i * 3], shell({ k: 9, col: i % 2 ? 1 : 0 })); // thoracic bands low on the back
        for (const s of [1, -1]) B.ell(th, [-6, 120, s * 44], [44, 50, 18], shell({ k: 14, col: 1 })); // side plates
        const h = R.head = grp(th, 52, 160, 0);
        B.ell(h, [18, 6, 0], [38, 22, 34], shell({ k: 14 })).ell(h, [54, 4, 0], [26, 9, 12], shell({ k: 8, col: 2 })); // rostrum
        for (const s of [1, -1]) B.ell(h, [40, 12, s * 42], [36, 5, 18], { col: 2, k: 6, rot: [s * 0.4, 0, -0.3], mat: [0.4, 0.2, 1] }); // antennal scales
        R.eyes = [];
        for (const s of [1, -1]) { const st = grp(h, 16, 18, s * 22), si = s > 0 ? 40 : 41; st.rotation.x = s * 0.25;
          B.cap(st, [0, 0, 0], [0, 40, 0], 9, 7, shell({ isl: si, k: 6, col: 1 })).ell(st, [0, 56, 0], [17, 22, 17], { isl: si, k: 6, col: 2, mat: [0.15, 0.35, 1] }); R.eyes.push(st); }
        R.clubs = [];
        for (const near of [true, false]) { const s = near ? 1 : -1, sh = grp(th, 92, 86, s * 58), mer = grp(sh), pro = grp(mer, 0, -112, 0), ic = near ? 30 : 32;
          sh.rotation.z = 0.22; mer.rotation.z = 0.3; pro.rotation.z = 2.35;
          B.ell(mer, [0, 0, 0], [20, 20, 20], shell({ isl: ic, k: 8 })).cap(mer, [0, -4, 0], [0, -106, 0], 15, 19, shell({ isl: ic, k: 8 })).ell(mer, [-6, -62, 0], [24, 48, 10], shell({ isl: ic, k: 8 })).ell(mer, [8, -60, 0], [6, 44, 8], shell({ isl: ic, k: 4, col: 2 }));
          B.ell(pro, [0, 0, 0], [16, 16, 16], shell({ isl: ic + 1, k: 6 })).cap(pro, [0, 0, 0], [0, -74, 0], 13, 18, shell({ isl: ic + 1, k: 8 }))
            .ell(pro, [2, -93, 0], [23, 31, 21], { col: 2, isl: ic + 1, k: 12, mat: [1, 0.1, 0.5] }).ell(pro, [7, -113, 0], [25, 12, 22], { col: 2, isl: ic + 1, k: 8, mat: [0.8, 0.14, 0.5] }) // the club: a swollen heel ending in a flat striking face
            .ell(pro, [-13, -97, 0], [9, 25, 11], { col: 1, isl: ic + 1, k: 6 }).ell(pro, [2, -79, 0], [24, 5, 22], { col: 1, isl: ic + 1, k: 4 }).ell(pro, [7, -104, 0], [25, 3, 22], { col: 1, isl: ic + 1, k: 3 }); // a dark keel down its back and two dark bands
          k = new Kit(); aim(k, claw(64, 8, 0.4, 0.6), 'horn', [8, -112, 0], [0.2, 1, 0], [1, 0, 0]); solid(k, pro); // folded dactyl
          const glow = new THREE.Mesh(sph(1, 14, 10), new THREE.MeshBasicMaterial({ color: M.glow.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.set(9, -120, 0); glow.visible = false; pro.add(glow); // a soft cavitation flare on the striking face, not a solid ball
          R.clubs.push({ near, mer, pro, glow }); }
        R.legs = [];
        for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, fr = i < 2, lg = grp(pv, fr ? 20 : -50, 200, s * 52), kn = grp(lg, 0, -100, 0), il = 50 + i * 2;
          lg.rotation.order = 'YXZ'; lg.rotation.set(-s * 1.25, 0, fr ? 0.3 : -0.3); kn.rotation.x = s * 1.1;
          B.ell(lg, [0, 0, 0], [22, 22, 22], shell({ isl: il, k: 6 })).cap(lg, [0, -4, 0], [0, -100, 0], 19, 15, shell({ isl: il, k: 6 })).ell(lg, [0, -50, 0], [10, 38, 18], shell({ isl: il, k: 4, col: 1 }));
          B.ell(kn, [0, 0, 0], [16, 16, 16], shell({ isl: il + 1, k: 5, col: 1 })).cap(kn, [0, -4, 0], [0, -168, 0], 14, 5, shell({ isl: il + 1, k: 5 }));
          k = new Kit(); aim(k, claw(30, 6, 0.4), 'horn', [0, 4, 0], [0, 1, s * 0.6], [1, 0, 0]); solid(k, kn); // knee spine
          R.legs.push({ lg, kn, s, fr, i }); }
        R.tail = new FLESH.Chain(pv, 6); R.tail.pose(this.tail(a0, []));
        for (let i = 0; i < 5; i++) { const r = R.tail.restPts[i][3], l = R.tail.restPts[i][4], J = R.tail.js[i]; // wide flat overlapping plates, pale underneath, a spine on each side
          B.ell(J, [l * 0.52, 0, 0], [l * 0.64, r * 0.62, r * 1.2], shell({ isl: 20 + i, k: 8 })).ell(J, [l * 0.7, r * 0.42, 0], [l * 0.42, r * 0.26, r * 1.22], shell({ isl: 20 + i, k: 6, col: 2 })).ell(J, [l * 0.5, -r * 0.4, 0], [l * 0.5, r * 0.3, r * 0.8], { isl: 20 + i, k: 6, col: 3, mat: [0.5, 0, 0.2] });
          k = new Kit(); for (const s of [1, -1]) aim(k, claw(Math.round(r * 0.5), 5, 0.3), 'horn', [l * 0.86, 0, s * r * 1.15], [0.7, 0, s * 0.8], [0, 1, 0]); solid(k, J); }
        const tip = R.tail.js[5];
        B.ell(tip, [34, 0, 0], [46, 8, 30], shell({ isl: 26, k: 6, col: 2 }));
        for (const s of [1, -1]) B.ell(tip, [22, -2, s * 42], [42, 6, 24], shell({ isl: 26, k: 6, col: 2, rot: [0, s * 0.55, 0] }));
        for (const yy of [60, 118]) B.cap(th, [-62, yy, -64], [-62, yy, 64], 5, 5, { sub: true, k: 4 }); // band seams across the back
        R.skin = B.build(M.flesh);
        k = new Kit(); for (let i = -2; i <= 2; i++) aim(k, claw(22, 4, 0.2), 'horn', [70, 0, i * 9], [1, 0, i * 0.25], [0, 1, 0]); solid(k, tip);
        k = new Kit(); for (const s of [1, -1]) { aim(k, claw(220, 3, 0.9, 1), 'horn', [50, 16, s * 10], [0.6, 1, s * 0.4], [1, 0, 0]); aim(k, claw(140, 2, 0.7, 1), 'horn', [52, 12, s * 16], [0.9, 0.5, s * 0.6], [1, 0, 0]); } solid(k, h);
        for (const st of R.eyes) { k = new Kit(); k.add(F.torus(17.5, 3.2, 6, 20), 'eye', 0, 56, 0, PI / 2); k.add(F.torus(17, 1.6, 5, 20), 'eye', 0, 64, 0, PI / 2); solid(k, st); }
        proxy(h, -30, -30, -50, 90, 90, 50);
        R.mouth = grp(h, 50, -14, 0);
      },
      update(K, R, a) {
        const t = a.ph, br = a.breathe * 3, ck = clamp(a.cock || 0, 0, 1), sp = clamp(a.spin || 0, 0, 1);
        R.rollA = (R.rollA || 0) + (sp > 0.05 ? (t - (R.lastT ?? t)) * 14 * sp : 0); R.lastT = t;
        if (sp <= 0.05) R.rollA = Math.atan2(Math.sin(R.rollA), Math.cos(R.rollA)) * 0.85;
        // rolling attack: tucks into a ball (tail curled right under, legs and clubs folded in) and rolls about its middle
        const cu0 = clamp((sp - 0.15) / 0.5, 0, 1), cu = cu0 * cu0 * (3 - 2 * cu0), A = R.rollA, c = Math.cos(A), s = Math.sin(A), cx = -40, cy = 200;
        R.pivot.rotation.z = A; R.pivot.position.set(cx - cx * c + cy * s, cy - cx * s - cy * c - cu * 70, 0);
        R.thorax.position.y = 210 + br - (a.crouch || 0) * 30; R.thorax.rotation.z = -0.22 + (a.rear || 0) * 0.45 - (a.lean || 0) * 0.3 - cu * 0.55;
        R.tail.pose(this.tail(a, R.tP || (R.tP = []), cu));
        for (const C of R.clubs) { const v = lerpA(clamp(C.near ? a.clubN : a.clubF, -0.4, 1.3), -0.4, cu), a1 = lerpA(0.3, 1.62, v) - ck * 0.7, a2 = lerpA(2.65, 1.55, clamp(v, 0, 1)) - ck * 0.4; C.mer.rotation.z = a1; C.pro.rotation.z = a2 - a1;
          const g = Math.max(ck, v > 0.85 ? 1 : 0); C.glow.visible = g > 0.05 && !R.isHolo; C.glow.scale.setScalar(12 + g * 16); if (C.glow.visible) C.glow.material.opacity = g * 0.26; }
        for (const L of R.legs) { L.lg.rotation.z = (L.fr ? 0.3 : -0.3) * (1 - cu) + Math.sin((a.walk || 0) * 2 + L.i * 1.6) * 0.22 * (1 - cu); L.lg.rotation.x = -L.s * (1.25 - cu * 0.95); L.kn.rotation.x = L.s * (1.1 + cu * 0.9); }
        const ey = clamp(a.eyes || 0, 0, 1); for (const e of R.eyes) { e.rotation.z = Math.sin(t * 1.7 + e.position.z) * 0.15; e.scale.setScalar(1 + ey * 0.35); }
        R.head.rotation.z = -(a.head || 0) * 0.3;
      },
    },
    // ===== LUMENFANG: abyssal angler leviathan. A vast lumpy head with an underslung jaw of needle teeth and glowing chin
    // barbels, small pale eyes, a glowing lure swaying on a stalk, a long eel body with a ragged fin and rows of lights =====
    lumenfang: {
      body(a, P) { const sw = clamp(a.swim || 0, 0, 1), L = a.lash || 0, ph = a.ph * (1.6 + sw * 2.4), n = 18;
        for (let i = 0; i < n; i++) { const u = i / (n - 1), q = P[i] || (P[i] = [0, 0, 0, 0]); q[0] = 60 - u * 860; q[1] = 132 - u * 76 + Math.sin(ph * 0.7 - u * 4) * 12 * u; q[2] = Math.sin(ph - u * 6) * (26 + 70 * sw) * u * u + L * Math.sin(u * PI * 0.95) * 280 * u; q[3] = lerpA(116, 8, Math.pow(u, 0.75)); }
        P.length = n; return P; },
      lure(a, P) { const lx = clamp(a.lureX || 0, -1, 1), ly = clamp(a.lureY || 0, -1, 1), sw = Math.sin(a.ph * 1.3) * 0.15;
        return FLESH.spline([[30, 112, 0, 12], [80, 198 + ly * 20, lx * 30, 8], [150, 228 + ly * 50, lx * 90 + sw * 40, 6], [200, 186 + ly * 80, lx * 140 + sw * 60, 4.5]], 10, P); },
      build(R, M, K) {
        const F = FORGE, { Kit, sph } = F, B = flesh(R, 'lumenfang', 6, { ao: 60 }), a0 = Object.assign({}, K.a, { ph: 0, swim: 0, lash: 0 }), rnd = mulberry32(19);
        const sk = (o = {}) => Object.assign({ col: 0, under: 3, top: 1, mat: [0.35, 0.2, 0.15] }, o);
        let k;
        const sink = R.sink = grp(R.root);
        R.C = new FLESH.Chain(sink, 18); R.C.pose(this.body(a0, [])); B.chain(R.C, sk());
        for (let i = 2; i < 14; i++) { const r = R.C.restPts[i][3], l = R.C.restPts[i][4]; B.ell(R.C.js[i], [l * 0.5, r * 0.92, 0], [l * 0.62, 24 + ((i * 37) % 3) * 10, 4.5], { col: 1, k: 8, nz: 7, nf: 0.09, mat: [0.3, 0.4, 0.2] }); } // ragged dorsal fin
        const tl = R.C.js[17]; B.ell(tl, [34, 0, 0], [58, 48, 4], { col: 1, k: 6, nz: 6, nf: 0.1 });
        for (const s of [1, -1]) B.ell(R.C.js[1], [10, -36, s * 96], [62, 7, 48], { col: 1, k: 10, rot: [s * 0.5, 0, 0.3], nz: 5, nf: 0.08 }); // pectoral fins
        const h = R.head = grp(sink, 220, 150, 0), lump = { nz: 6, nf: 0.045 };
        B.ell(h, [-30, 40, 0], [150, 96, 124], sk(Object.assign({ k: 50 }, lump))).ell(h, [70, 34, 0], [110, 46, 104], sk(Object.assign({ k: 36 }, lump))).ell(h, [10, 110, 0], [70, 30, 60], sk(Object.assign({ k: 30 }, lump)));
        B.ell(h, [30, 112, 0], [18, 14, 16], sk({ k: 10, col: 1 })); // lure socket
        for (let i = 0; i < 9; i++) B.ell(h, [-80 + rnd() * 170, 92 + rnd() * 30, (rnd() - 0.5) * 150], [10 + rnd() * 10, 8, 10 + rnd() * 10], sk({ k: 10 })); // warts
        B.ell(h, [60, 0, 0], [112, 10, 92], { col: 4, k: 6 });
        const j = R.jaw = grp(h, -60, -10, 0);
        B.ell(j, [100, -40, 0], [170, 40, 118], sk({ k: 30, isl: 1 })).ell(j, [90, -10, 0], [140, 8, 92], { col: 4, k: 5, isl: 1 });
        for (const s of [1, -1]) for (let i = 0; i < 3; i++) B.cap(h, [-70 - i * 22, 10, s * 118], [-60 - i * 22, 70, s * 118], 6, 6, { sub: true, k: 4 }); // gill slits
        for (const s of [1, -1]) B.ell(h, [70, 64, s * 88], [14, 12, 12], { sub: true, k: 4 }); // eye sockets
        R.skin = B.build(M.flesh);
        k = new Kit();
        for (const s of [1, -1]) { eye(k, 70, 64, s * 86, 9, -s * 0.9); for (let i = 0; i < 6; i++) k.add(sph(5 + (i % 2) * 2, 8, 6), 'glow', -110 + i * 34, 30 + Math.sin(i) * 16, s * (116 - Math.abs(i - 2.5) * 4)); }
        needleRow(k, -20, 176, -4, 100, 11, 50, -1, 3); needleRow(k, -20, 176, -4, -100, 11, 50, -1, 4); solid(k, h);
        k = new Kit(); needleRow(k, 0, 256, -2, 108, 11, 66, 1, 5); needleRow(k, 0, 256, -2, -108, 11, 66, 1, 6);
        for (let i = 0; i < 7; i++) { const x = 150 + i * 16, z = (i - 3) * 22, l = 50 + ((i * 29) % 4) * 14; aim(k, claw(l, 4, 0.5, 1), 'darkT', [x, -70, z], [-0.15, -1, z * 0.006], [1, 0, 0]); k.add(sph(5, 8, 6), 'glow', x - 12, -70 - l * 0.95, z * 1.3); } // chin barbels with glowing tips
        solid(k, j);
        R.lureTube = new FORGE.Tube(12, 8); const lm = new THREE.Mesh(R.lureTube.geo, M.darkT); lm.frustumCulled = false; lm.userData.slot = 'darkT'; h.add(lm);
        R.orb = new THREE.Mesh(sph(1, 16, 12), M.eye); h.add(R.orb);
        R.halo = new THREE.Mesh(sph(1, 16, 12), new THREE.MeshBasicMaterial({ color: M.glow.color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); h.add(R.halo);
        R.spots = new THREE.InstancedMesh(sph(1, 10, 6), M.glow, 64); R.spots.frustumCulled = false; sink.add(R.spots); R.m4 = new THREE.Matrix4();
        R.mouth = grp(h, 140, 0, 0);
        proxy(h, -180, -90, -130, 230, 150, 130);
      },
      update(K, R, a) {
        const dv = clamp(a.dive || 0, 0, 1); R.sink.position.y = -dv * 230; R.sink.rotation.z = -dv * 0.2;
        const P = this.body(a, R.bP || (R.bP = [])); R.C.pose(P);
        R.head.position.set(220, 150 + (a.breathe || 0) * 5, P[0][2] * 0.5); R.head.rotation.set(0, 0, -(a.head || 0) * 0.3 - (a.lean || 0) * 0.2);
        R.jaw.rotation.z = -((a.jaw || 0) * 0.5 + clamp(a.gape || 0, 0, 1) * 0.75);
        const L = this.lure(a, R.lP || (R.lP = [])); R.lureTube.set(L.map(p => [p[0], p[1], p[2], p[3], 1])); const e = L[L.length - 1], lu = clamp(a.lure ?? 0.6, 0, 1.5);
        R.orb.position.set(e[0], e[1], e[2]); R.orb.scale.setScalar(12 + lu * 10 + Math.sin(a.ph * 5) * 1.5); R.halo.position.copy(R.orb.position); R.halo.scale.setScalar(30 + lu * 60); R.halo.material.opacity = R.isHolo ? 0 : 0.12 + lu * 0.3;
        for (let i = 0; i < 64; i++) { const row = i >> 4, side = row & 1 ? -1 : 1, low = row >> 1, q = P[Math.min(17, 1 + Math.round((i & 15) / 15 * 13))], pu = 0.6 + 0.4 * Math.sin(a.ph * 3 - (i & 15) * 0.6), s = (5 + q[3] * 0.07) * pu * (low ? 0.8 : 1);
          R.m4.makeScale(s, s, s); R.m4.setPosition(q[0], q[1] + q[3] * (low ? -0.62 : 0.05), q[2] + side * q[3] * (low ? 0.86 : 1.04)); R.spots.setMatrixAt(i, R.m4); }
        R.spots.instanceMatrix.needsUpdate = true;
      },
    },
  };
  function build(K) {
    const M = mats(K), R = { root: new THREE.Group(), M, tint: K.tint };
    MODELS[K.def.id].build(R, M, K);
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
      const hm = R.holoMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, skinning: true, // skinned hides pose too
        uniforms: { uCol: { value: new THREE.Color(0x5fe8ff) }, uT: { value: 0 } },
        vertexShader: `#include <common>
          #include <skinning_pars_vertex>
          varying vec3 vN; varying vec3 vV; varying float vY;
          void main(){
            #include <skinbase_vertex>
            #include <beginnormal_vertex>
            #include <skinnormal_vertex>
            #include <begin_vertex>
            #include <skinning_vertex>
            vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vV = -mv.xyz; vY = (modelMatrix * vec4(transformed, 1.0)).y; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: 'uniform vec3 uCol; uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); float scan = 0.7 + 0.3 * sin(vY * 0.4 - uT * 6.0); gl_FragColor = vec4(uCol * (0.03 + 0.5 * f) * scan, 1.0); }' });
      R.root.traverse(o => { if (o.isInstancedMesh || o.isLineSegments) o.visible = false; else if (o.isMesh) o.material = hm; });
    },
    hide(K) { if (K && K._r3) K._r3.root.visible = false; },
    dispose(K) { if (K && K._r3) { R3.scene.remove(K._r3.root); K._r3 = null; } },
  };
})();
