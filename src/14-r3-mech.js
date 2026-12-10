// ===================== 14 R3 MECH: detailed 3D robots, driven by the same pose data =====================
// Each robot is a full jointed machine: sculpted, layered armour shells (lofted through cross-sections so they swell and
// taper) over a dark gunmetal frame that shows through the gaps; a V-shaped chest with an armoured collar; hinge drums at
// the knees, elbows and ankles; hydraulic pistons and cable bundles; segmented feet that stay flat on the sea floor; and
// painted unit numbers / hazard stripes. Poses come from the game's pose system; the 3D rig adds a torso twist into
// punches, arms that close toward the target, and hands that open to grab.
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
  // ---------- sculpting kit: lofted armour shells, soft-bevelled plates and drums ----------
  // loft(sections, opts): a closed shell swept along an axis (opts.axis 'y' by default, or 'x' / 'z') through cross-sections.
  // A section is [t, s1, s2, o1, o2, ch, flag]: its place along the axis; its full size across (y lofts: s1 along x, s2 along z;
  // x lofts: s1 along y, s2 along z; z lofts: s1 along x, s2 along y); its centre offset; the corner chamfer (one number, or
  // four: one per corner); and a flag: 'c' creases the shell there, 'b' makes the stretch from the previous section a bevel.
  // opts.round = n gives elliptical n-sided sections; opts.cs = segments per corner (1 = a crisp chamfer). Big faces shade
  // flat, chamfers and bevels shade round (the armour shader puts bright worn metal there), and the shell bends smoothly
  // from section to section unless creased. opts.sub adds points down the two long faces (along s2) and opts.curl = r then
  // wraps every section round a circle r behind it, so a plate curves over its height as well as along its length.
  function loft(secs, o = {}) {
    const ax = o.axis || 'y', n = secs.length, cs = o.cs || 1, rn = o.round || 0, sub = o.sub || 0, Rc = o.curl || 0, rings = [], nrs = [], cen = [];
    const wrap = (u, v) => [(Rc + u) * Math.cos(v / Rc) - Rc, (Rc + u) * Math.sin(v / Rc)];
    for (const s of secs) {
      const a = s[1] / 2, b = s[2] / 2, o1 = s[3] || 0, o2 = s[4] || 0, P = [], N = [];
      if (rn) for (let i = 0; i < rn; i++) { const th = i / rn * TAU, c = Math.cos(th), sn = Math.sin(th), l = Math.hypot(c / a, sn / b); P.push(o1 + a * c, o2 + b * sn); N.push(c / a / l, sn / b / l); }
      else for (let q = 0; q < 4; q++) {
        const sa = q === 0 || q === 3 ? 1 : -1, sb = q < 2 ? 1 : -1, cq = Array.isArray(s[5]) ? s[5][q] : s[5], c = Math.max(0.05, Math.min(cq == null ? Math.min(a, b) * 0.3 : cq, a * 0.96, b * 0.96));
        for (let i = 0; i <= cs; i++) { const th = (q + i / cs) * Math.PI / 2, ct = Math.cos(th), st = Math.sin(th); P.push(o1 + sa * (a - c) + c * ct, o2 + sb * (b - c) + c * st); N.push(ct, st); }
        if (sub && q % 2) for (let i = 1; i <= sub; i++) { const sg = q === 1 ? -1 : 1; P.push(o1 + sg * a, o2 - sg * (b - c) * (1 - 2 * i / (sub + 1))); N.push(sg, 0); }
      }
      if (Rc) for (let i = 0; i < P.length; i += 2) { const t = P[i + 1] / Rc, c = Math.cos(t), sn = Math.sin(t), w2 = wrap(P[i], P[i + 1]), nu = N[i], nv = N[i + 1]; P[i] = w2[0]; P[i + 1] = w2[1]; N[i] = nu * c - nv * sn; N[i + 1] = nu * sn + nv * c; }
      rings.push(P); nrs.push(N); cen.push(Rc ? wrap(o1, o2) : [o1, o2]);
    }
    const R = rings[0].length / 2, T = secs.map(s => s[0]), bev = j => j >= 0 && j < n - 1 && secs[j + 1][6] === 'b', dir = Math.sign(T[n - 1] - T[0]) || 1, caps = o.caps || [true, true];
    const K = []; // how each stretch leans at each ring point: k = -(n . dP/dt)
    for (let j = 0; j < n - 1; j++) { const dt = T[j + 1] - T[j] || 1e-3, row = []; for (let r = 0; r < R; r++) row.push(-(nrs[j][2 * r] * (rings[j + 1][2 * r] - rings[j][2 * r]) + nrs[j][2 * r + 1] * (rings[j + 1][2 * r + 1] - rings[j][2 * r + 1])) / dt); K.push(row); }
    const put = (u, t, v, out) => { if (ax === 'y') out.push(u, t, v); else if (ax === 'x') out.push(t, u, v); else out.push(u, v, t); };
    const nor = (nu, k, nv, out) => { const l = Math.hypot(nu, k, nv) || 1; put(nu / l, k / l, nv / l, out); };
    const vn = (j, i, r, out) => { // normal of stretch j at its section i (j or j + 1), ring point r
      const nb = i === j ? j - 1 : j + 1, inr = nb >= 0 && nb < n - 1, nu = nrs[i][2 * r], nv = nrs[i][2 * r + 1];
      if (bev(j)) { if (inr && !bev(nb)) return nor(nu, K[nb][r], nv, out); if (!inr && caps[i === 0 ? 0 : 1]) return put(0, (i === 0 ? -1 : 1) * dir, 0, out); return nor(nu, K[j][r], nv, out); }
      const k = !o.flat && secs[i][6] !== 'c' && inr && !bev(nb) ? (K[j][r] + K[nb][r]) / 2 : K[j][r]; return nor(nu, k, nv, out);
    };
    const pos = [], nml = [], flip = (ax === 'y') === (dir > 0), P = (i, r, out) => put(rings[i][2 * (r % R)], T[i], rings[i][2 * (r % R) + 1], out), ord = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (let j = 0; j < n - 1; j++) for (let r = 0; r < R; r++) { const q = [[j, r], [j, r + 1], [j + 1, r + 1], [j + 1, r]]; for (const e of ord) { P(q[e][0], q[e][1], pos); vn(j, q[e][0], q[e][1] % R, nml); } }
    for (const top of [false, true]) {
      const i = top ? n - 1 : 0; if (!caps[top ? 1 : 0]) continue; const c = [], nn = []; put(cen[i][0], T[i], cen[i][1], c); put(0, (top ? 1 : -1) * dir, 0, nn);
      for (let r = 0; r < R; r++) { const a = [], b = []; P(i, r, a); P(i, r + 1, b); if (top !== flip) pos.push(...c, ...a, ...b); else pos.push(...c, ...b, ...a); nml.push(...nn, ...nn, ...nn); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nml, 3)); return g;
  }
  function soft(g, depth, bev) { // prism bevels shade round: the wall-side edge takes the wall's normal, the cap side the cap's
    const p = g.attributes.position, nr = g.attributes.normal, zc = depth / 2 + bev * 0.5;
    for (let i = 0; i < p.count; i++) { const nz = nr.getZ(i); if (Math.abs(nz) < 0.03 || Math.abs(nz) > 0.97) continue; const z = p.getZ(i);
      if (Math.abs(z) > zc) nr.setXYZ(i, 0, 0, Math.sign(z)); else { const nx = nr.getX(i), ny = nr.getY(i), l = Math.hypot(nx, ny) || 1; nr.setXYZ(i, nx / l, ny / l, 0); } }
    return g;
  }
  const SPs = (pts, d, b = 2) => soft(FORGE.prism(pts, d, b), d, b); // soft-bevelled plate: outline in x-y, thickness along z
  const FPs = (pts, d, b) => SPs(pts, d, b).rotateY(-Math.PI / 2); // outline in z-y, thickness along x
  const TPs = (pts, d, b) => SPs(pts, d, b).rotateX(Math.PI / 2); // outline in x-z, thickness along y
  function drum(r, h, b = 2, seg = 16, ax = 'z') { b = Math.min(b, h / 2 - 0.1, r * 0.5); const D = 2 * r, e = D - 2 * b; return loft([[-h / 2, e, e], [-h / 2 + b, D, D, 0, 0, 0, 'b'], [h / 2 - b, D, D], [h / 2, e, e, 0, 0, 0, 'b']], { axis: ax, round: seg }); } // bevelled axle drum
  // a curved armour plate facing +x: wd wide (along z), ht tall, th thick. Its ends sweep back by `bend` (o.pow: how late the
  // curve starts) and narrow to `tip` x the height (o.lift raises the ends: lift = ht * (1 - tip) / 2 keeps the top edge
  // straight and curves the bottom up, a shield shape); o.curl = r also bends its height round a circle r behind it; bevelled.
  // o.facet = f: machined instead of rounded: flat across the middle f of each half, then straight chamfers out to the ends, with crisp folds
  function plate(wd, ht, th, bend = 0, tip = 1, o = {}) {
    const fc = o.facet, n = fc ? 4 : bend || tip !== 1 || o.lift ? o.n || 7 : 2, b = Math.min(o.bev ?? 2, th * 0.35, wd * 0.1), ch = o.ch ?? Math.min(th * 0.45, ht * 0.2), pw = o.pow || 2, secs = [];
    for (let i = 0; i < n; i++) { const u = fc ? [-1, -fc, fc, 1][i] : i / (n - 1) * 2 - 1, a = fc ? Math.max(0, (Math.abs(u) - fc) / (1 - fc)) : Math.pow(Math.abs(u), pw);
      secs.push([u * wd / 2, th, ht * (fc ? 1 - (1 - tip) * a : tip + (1 - tip) * (1 - u * u)), -bend * a, (o.lift || 0) * a, ch, fc && i % 3 ? 'c' : undefined]); }
    const e0 = secs[0], e1 = secs[n - 1], cap = (e, t, f) => [t, th - 2 * b, Math.max(1, e[2] - 2 * b), e[3], e[4], Math.max(0.1, ch - b), f];
    e0[6] = 'b'; return loft([cap(e0, e0[0] - b), ...secs, cap(e1, e1[0] + b, 'b')], { axis: 'z', curl: o.curl, sub: o.sub ?? (o.curl ? Math.max(2, Math.round(ht / 9)) : 0) });
  }
  const shield = (wd, ht, th, bend, tip, o = {}) => plate(wd, ht, th, bend, tip, Object.assign({ lift: ht * (1 - tip) / 2 }, o)); // straight top edge, bottom curving up at the ends
  // a heater shield facing +x: wd wide (along z), ht tall, th thick. A straight top with clipped corners, sides that run a third of
  // the way down and then close to a point; the face folds back from a sharp centre keel by o.keel and curls round o.curl
  function heater(wd, ht, th, o = {}) {
    const m = 6, kl = o.keel || 0, b = Math.min(2, th * 0.35), ch = o.ch ?? th * 0.4, secs = [];
    for (let i = -m; i <= m; i++) { const u = i / m, au = Math.abs(u), top = ht / 2 - ht * 0.07 * Math.max(0, au - 0.7) / 0.3, bot = -ht / 2 + ht * (0.24 * au + 0.4 * au * au);
      secs.push([u * wd / 2, th, top - bot, -kl * au, (top + bot) / 2, ch, i === 0 ? 'c' : undefined]); }
    const e0 = secs[0], e1 = secs[2 * m], cap = (e, t, f) => [t, th - 2 * b, Math.max(1, e[2] - 2 * b), e[3], e[4], Math.max(0.1, ch - b), f];
    e0[6] = 'b'; return loft([cap(e0, e0[0] - b), ...secs, cap(e1, e1[0] + b, 'b')], { axis: 'z', curl: o.curl, sub: o.curl ? Math.max(2, Math.round(ht / 9)) : 0 });
  }
  const surf = (R, phi, cy = 0, cz = 0) => [cy + R * Math.sin(phi), cz + R * Math.cos(phi)]; // a point on an arc in the y-z plane (phi: 0 = out along z, PI/2 = up)
  const TEMPLATES = {};
  function template(spec) {
    const key = [spec.frame, spec.head, spec.core, spec.paul, spec.back, spec.weapon, spec.headY || ''].join('|');
    if (TEMPLATES[key]) return TEMPLATES[key];
    const id = spec.weapon, S = Object.assign({}, FRAMES[spec.frame] || FRAMES.medium, spec), Lm = S.limb, w = S.waist, F = FORGE, PI = Math.PI, HP = PI / 2;
    const { rbox, cyl, sph, torus, cone, Kit } = F, DP = F.decalPlane;
    const B = (x, y, z, r = 3) => rbox(x, y, z, r, 1); // crisp chamfered block
    const root = new THREE.Group(); root.name = 'root';
    const hips = grp(root, 'hips', 0, 152, 0), torso = grp(hips, 'torso');
    const [cx, , cz] = S.chest, hz = cz / 2, fx = 2 + cx / 2, core = S.core || 'hex';
    let k = null, side = 1;
    const ks = (g, slot, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => k.add(g, slot, x, y, side * z, side * rx, side * ry, rz, sx, sy, side * sz); // on this side (the far side is its mirror image)
    const both = fn => { for (side of [1, -1]) fn(); side = 1; };
    const fr = (px, py, pz, rx, ry, rz) => (g, slot, lx = 0, ly = 0, lz = 0) => ks(g.translate(lx, ly, lz), slot, px, py, pz, rx, ry, rz); // parts riding on one tilted plate share its frame
    // ----- pelvis: load-bearing hip frame and axle, a keeled codpiece, hanging side plates and a seat plate -----
    k = new Kit();
    k.add(loft([[-30, 44, 46 * w, -2, 0, 12], [-14, 58, 70 * w, -2, 0, 14], [8, 52, 62 * w, -4, 0, 12], [16, 42, 50 * w, -4, 0, 10, 'b']]), 'frame');
    k.add(drum(13, 72 * w + 26 * Lm, 2, 14), 'frame', 0, -4, 0);
    k.add(loft([[16, 12, 46 * w, 27, 0, 4], [2, 16, 44 * w, 31, 0, 5], [-20, 16, 28 * w, 32, 0, 5], [-36, 10, 10, 28, 0, 3, 'b']]), 'main');
    k.add(loft([[10, 5, 16 * w, 38, 0, 2], [-24, 5, 7, 38.5, 0, 2]]), 'trim');
    k.add(B(4, 12, 5, 1.5), 'glow', 40, -8, 0);
    both(() => { const tas = fr(0, -15, 36 * w + 32 * Lm, -0.2, -HP, 0); tas(shield(50, 54, 9, 8, 0.58, { curl: 90 }), 'main'); tas(plate(44, 8, 5, 8).rotateZ(0.267), 'trim', 2.1, 25.2, 0); tas(B(2, 3, 12, 1), 'glow', 4.7, 8.4, 0); tas(B(22, 16, 10, 3), 'frame', -10, 24, 0); }); // hanging tassets: shield-shaped, curved round the hip, a rolled top band
    k.add(B(18, 34, 56 * w, 5), 'dark', -32, -10, 0);
    k.into(hips);
    // ----- waist: a spine column on a twist bearing, stacked abdominal plates, obliques, vertebrae -----
    k = new Kit();
    k.add(loft([[-4, 46 * w, 50 * w, -4, 0, 12], [22, 38 * w, 42 * w, -4, 0, 10], [54, 42 * w, 48 * w, -4, 0, 11], [76, 52 * w, 60 * w, -4, 0, 13]]), 'frame');
    k.add(torus(25 * w, 3, 6, 28), 'chrome', -3, 4, 0, HP);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.add(B(5, 7, 5, 1), 'frame', -3 + Math.cos(a) * 26 * w, 4, Math.sin(a) * 26 * w); }
    for (let i = 0; i < 4; i++) k.add(plate((34 + i * 6) * w, 15, 8, 6 + i, 0.8), i % 2 ? 'dark' : 'main', 18 * w + i * 2, 14 + i * 15, 0, 0, 0, 0.12);
    for (let i = 0; i < 5; i++) k.add(B(12, 9, (24 - i * 1.5) * w, 3), 'dark', -25 * w, 8 + i * 13, 0);
    both(() => { ks(plate(38, 46, 7, 4, 0.7, { curl: 60 }), 'main', -4, 40, 25 * w, 0.2, -HP, 0); ks(cyl(3, 3, 54, 8), 'chrome', -18 * w, 38, 17 * w); ks(cyl(2.4, 2.4, 50, 6), 'black', -8, 40, 22 * w, 0, 0, 0.16); });
    // ----- chest: a broad V-shaped breastplate over a deep ribcage, and an armoured collar the head sits down into -----
    k.add(loft([[64, cx * 0.5, cz * 0.42, -2, 0, 12], [84, cx * 0.74, cz * 0.66, 2, 0, 16], [106, cx * 0.92, cz * 0.88, 4, 0, 20], [130, cx * 0.94, cz * 0.98, 2, 0, 22], [150, cx * 0.86, cz * 0.96, -2, 0, 20], [162, cx * 0.62, cz * 0.72, -6, 0, 14, 'b']]), 'dark');
    k.add(loft([[146, 44, 50, -6, 0, 10], [164, 34, 40, -6, 0, 9]]), 'frame'); // neck socket
    k.add(plate(58, 32, 9, 13, 0.85), 'main', -25, 168, 0, 0, PI, 0.14); // the high back of the collar, wrapping round behind the head
    k.add(plate(44, 7, 6, 10), 'trim', -27, 185, 0, 0, PI, 0.14);
    k.add(plate(30, 9, 6, 8, 0.9), 'trim', 36, 155, 0, 0, 0, 0.45); // a low gorget in front of the neck, so the face stays clear
    both(() => {
      ks(plate(30, 18, 7, 3, 0.8), 'main', -4, 159, 27, -0.3, -HP, 0); // collar sides
      const pec = fr(fx - 6, 126, 0, 0, -0.26, 0.12); // pectoral plate, rising toward the shoulder, with a raised upper face and a running light
      pec(FPs([4, 26, hz * 0.9, 32, hz * 0.98, 4, hz * 0.64, -16, 18, -18, 4, -6], 10, 3), 'main'); pec(FPs([8, 22, hz * 0.8, 27.5, hz * 0.84, 10, 20, 6], 5, 2), 'light', 6.5, 1, 0); pec(B(3, 3.5, 12, 1), 'glow', 9.5, 4, hz * 0.62);
      ks(plate(40, 46, 8, 5, 0.8, { curl: 70 }), 'main', -6, 156, 47, 0.46, 0, HP); // trapezius: a rounded plate sloping from the collar down to the shoulder
      ks(plate(cx * 0.6, 46, 8, 5, 0.72, { curl: 80 }), 'main', -2, 96, hz * 0.8, 0.3, -HP, 0); // ribcage side plate, slanting in to the waist
      for (let i = 0; i < 4; i++) { ks(B(24, 3, 5, 1), 'frame', 6, 112 + i * 8, hz * 0.95); ks(B(20, 2, 3, 0.5), 'glow', 6, 116 + i * 8, hz * 0.94); } // cooling vents under the arm
    });
    // reactor housing on the chest
    if (core === 'hex') { k.add(drum(28, 10, 2.5, 6, 'x'), 'trim', fx, 112, 0, PI / 6); k.add(torus(19, 5, 8, 24), 'frame', fx + 4, 112, 0, 0, HP); k.add(cyl(16, 16, 6, 24), 'glow', fx + 2, 112, 0, 0, 0, HP); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.add(cyl(2, 2, 4, 6), 'chrome', fx + 5.5, 112 + Math.cos(a) * 23.5, Math.sin(a) * 23.5, 0, 0, HP); } }
    else if (core === 'vent') { k.add(B(10, 64, cz * 0.46, 3), 'frame', fx - 3, 110, 0); for (let i = 0; i < 6; i++) { k.add(B(8, 5, cz * 0.4, 1.5), 'glow', fx - 1, 87 + i * 9, 0); k.add(B(10, 3.5, cz * 0.44, 1), 'frame', fx + 1, 91.5 + i * 9, 0); } both(() => ks(loft([[80, 14, 16, 0, 0, 4], [142, 16, 18, 0, 0, 5, 'c'], [147, 11, 13, 0, 0, 3, 'b']]), 'trim', fx + 2, 0, cz * 0.25)); }
    else if (core === 'vee') { both(() => { ks(B(6, 8, 56, 3), 'glow', fx + 1, 112, 20, -0.6, 0, 0); ks(B(9, 13, 66, 3), 'trim', fx - 1, 114, 25, -0.6, 0, 0); }); k.add(cyl(11, 11, 8, 18), 'glow', fx + 1, 96, 0, 0, 0, HP); k.add(torus(13, 4, 8, 20), 'trim', fx + 3, 96, 0, 0, HP); }
    else if (core === 'ring') { k.add(torus(30, 4, 8, 32), 'trim', fx + 1, 112, 0, 0, HP); k.add(torus(23, 5, 10, 32), 'glow', fx + 3, 112, 0, 0, HP); for (let i = 0; i < 4; i++) k.add(B(4, 42, 4, 1), 'frame', fx + 5, 112, 0, i * PI / 4, 0, 0); }
    else if (core === 'twin') { for (const z of [-15, 15]) { k.add(drum(13, 10, 2, 16, 'x'), 'trim', fx, 112, z); k.add(cyl(9, 9, 6, 18), 'glow', fx + 3, 112, z, 0, 0, HP); } k.add(B(8, 36, 8, 2), 'frame', fx + 2, 112, 0); }
    else { k.add(torus(26, 7, 10, 28), 'trim', fx + 2, 114, 0, 0, HP); k.add(cyl(21, 21, 8, 28), 'glow', fx + 2, 114, 0, 0, 0, HP); }
    // ----- back: a reactor pack with thruster nozzles (every robot) plus its signature piece -----
    k.add(loft([[74, 30, 66, -56, 0, 10], [94, 42, 86, -60, 0, 13], [140, 44, 90, -60, 0, 14], [162, 34, 76, -55, 0, 11, 'b']]), 'frame');
    k.add(plate(76, 66, 10, 6, 0.82, { pow: 3, curl: 120 }), 'main', -82, 124, 0, 0, PI, 0.06);
    k.add(plate(60, 10, 6, 5), 'trim', -86, 156, 0, 0, PI, 0.06);
    for (let i = 0; i < 3; i++) k.add(B(4, 4, 34, 1), 'glow', -87, 98 + i * 8, 0);
    k.add(DP(36, 22, 0, 0), 'decal', -86.9, 132, 0, 0, -HP, 0);
    const jp = S.back === 'stacks' ? [[-92, 66, 30], [-92, 66, -30]] : S.back === 'wings' ? [[-72, 76, 20], [-72, 76, -20]] : [[-86, 70, 26], [-86, 70, -26]];
    const nozzle = (x, y, z, s = 1) => { const dx = Math.sin(0.45), dy = Math.cos(0.45), at = t => [x + dx * t, y + dy * t, z]; // a bell nozzle over a jet, aimed down and back
      k.add(loft([[-12 * s, 26 * s, 26 * s], [-8 * s, 30 * s, 30 * s, 0, 0, 0, 'b'], [6 * s, 23 * s, 23 * s], [18 * s, 17 * s, 17 * s]], { round: 14 }), 'frame', ...at(12 * s), 0, 0, -0.45);
      k.add(drum(14 * s, 3, 1, 14, 'y'), 'chrome', ...at(7 * s), 0, 0, -0.45); k.add(cyl(10 * s, 10 * s, 2, 14), 'glow', ...at(1.5 * s), 0, 0, -0.45); };
    for (const [x, y, z] of jp) nozzle(x, y, z, S.back === 'wings' ? 0.8 : 1);
    if (S.back === 'stacks') { // twin octagonal exhaust stacks with heat shields
      both(() => { ks(loft([[124, 30, 30, 0, 0], [204, 28, 28, 0, 0, 0, 'c'], [210, 36, 36], [222, 32, 32, 0, 0, 0, 'b']], { round: 8 }), 'frame', -66, 0, 40); ks(cyl(11, 11, 3, 16), 'glow', -66, 222.5, 40);
        ks(B(24, 8, 36, 2), 'trim', -66, 150, 40); ks(B(24, 8, 36, 2), 'trim', -66, 186, 40); ks(plate(26, 50, 5, 4, 0.9), 'dark', -66, 168, 57, 0, -HP, 0); });
    } else if (S.back === 'wings') { // swept wing blades, layered like feathers
      both(() => { ks(SPs([0, 0, 18, 10, 8, 120, -6, 128], 6, 2), 'main', -52, 120, 28, 0.45, 0, 0.6); ks(SPs([0, 0, 10, 6, 6, 96, -2, 100], 7, 1), 'trim', -56, 124, 31, 0.45, 0, 0.6);
        ks(SPs([0, 0, 14, 8, 4, 84, -6, 90], 5, 1.5), 'light', -58, 112, 22, 0.62, 0, 0.9); ks(B(3, 40, 4, 1), 'glow', -49, 150, 44, 0.45, 0, 0.6); });
    } else if (S.back === 'fins') { // three swept dorsal fins
      for (let i = 0; i < 3; i++) k.add(SPs([0, 0, 22, 8, -12, 92 - i * 18, -26, 82 - i * 18], 4, 1.5), i === 1 ? 'trim' : 'main', -62 - Math.abs(i - 1) * 8, 132, (i - 1) * 24, 0, 0, 0.42);
    } else if (S.back === 'reactor') { // a big glowing power cell
      k.add(drum(26, 92, 3, 18, 'y'), 'frame', -80, 132, 0); for (let i = 0; i < 3; i++) k.add(torus(27, 3, 6, 24), 'glow', -80, 102 + i * 28, 0, HP);
      k.add(loft([[176, 52, 52], [184, 40, 40], [192, 16, 16, 0, 0, 0, 'b']], { round: 18 }), 'trim', -80, 0, 0); k.add(drum(28, 8, 2, 18, 'y'), 'trim', -80, 88, 0);
    } else if (S.back === 'dorsal') { // one tall dorsal fin, like a killer whale's
      k.add(SPs([30, 0, -40, 0, -66, 150, -50, 160], 12, 3), 'main', -50, 150, 0); k.add(SPs([22, 2, 6, 2, -46, 152, -50, 156], 13, 1), 'glow', -50, 150, 0);
      k.add(loft([[-56, 22, 58, 12, 0, 8], [-50, 28, 64, 12, 0, 10, 'b'], [-14, 26, 60, 12, 0, 10], [-6, 20, 52, 10, 0, 7, 'b']], { axis: 'x' }), 'light', -46, 136, 0);
    } else if (S.back === 'glaive') { // the twin-bladed glaive, slung diagonally across the back
      const th = 0.85, gc = Math.cos(th), gs = Math.sin(th);
      k.add(cyl(4.5, 4.5, 250, 10), 'frame', -78, 140, 0, th, 0, 0); k.add(drum(7, 26, 1.5, 10, 'y'), 'trim', -78, 140, 0, th, 0, 0);
      for (const e of [1, -1]) { const ey = 140 + e * 125 * gc, ez = e * 125 * gs, a = e > 0 ? th : th + PI;
        k.add(SPs([-11, 0, 11, 0, 3, 60, 0, 76, -4, 56], 5, 1.5), 'trim', -78, ey + e * 6 * gc, ez + e * 6 * gs, a, HP, 0); k.add(B(4, 50, 3, 1), 'glow', -74, ey + e * 30 * gc, ez + e * 30 * gs, a, 0, 0);
        k.add(B(9, 10, 34, 2), 'dark', -78, ey, ez, th, 0, 0); }
    } else if (S.back === 'railgun') { // a long rail cannon riding over the near shoulder
      k.add(B(54, 36, 30, 4), 'frame', -48, 178, 40); k.add(loft([[-76, 34, 40, 0, 0, 8], [-70, 40, 44, 0, 0, 10, 'b'], [6, 40, 44, 0, 0, 10], [16, 30, 34, 0, 0, 7, 'b']], { axis: 'x' }), 'main', 0, 214, 44); k.add(B(72, 6, 44, 1), 'trim', -30, 236, 44);
      for (const dz of [-11, 11]) k.add(B(236, 14, 9, 3), 'dark', 74, 214, 44 + dz);
      k.add(B(224, 5, 5, 1), 'glow', 78, 214, 44); for (let i = 0; i < 3; i++) k.add(B(9, 32, 34, 2), 'trim', 34 + i * 54, 214, 44);
      k.add(drum(14, 18, 2, 14, 'x'), 'frame', 194, 214, 44); k.add(cyl(8, 8, 2, 14), 'glow', 204, 214, 44, 0, 0, HP);
    }
    // cables from the pack to the shoulders and down to the hips
    both(() => {
      const cab = new THREE.CatmullRomCurve3([new THREE.Vector3(-58, 152, side * 30), new THREE.Vector3(-46, 170, side * (hz * 0.55)), new THREE.Vector3(-18, 158, side * (S.sh - 24))]); k.add(new THREE.TubeGeometry(cab, 10, 4, 6), 'black');
      const cab2 = new THREE.CatmullRomCurve3([new THREE.Vector3(-54, 152, side * 38), new THREE.Vector3(-40, 166, side * (hz * 0.62)), new THREE.Vector3(-12, 152, side * (S.sh - 18))]); k.add(new THREE.TubeGeometry(cab2, 10, 2.6, 6), 'black');
      const cab3 = new THREE.CatmullRomCurve3([new THREE.Vector3(-56, 90, side * 34), new THREE.Vector3(-40, 68, side * 30), new THREE.Vector3(-16, 44, side * 22)]); k.add(new THREE.TubeGeometry(cab3, 8, 3, 6), 'black');
    });
    k.into(torso);
    // reactor heart: spins (hex/sun) or pulses
    const heart = grp(torso, 'heart', fx + 6, core === 'vee' ? 96 : core === 'sun' ? 114 : 112, 0);
    k = new Kit();
    if (core === 'hex' || core === 'sun') { for (let i = 0; i < 6; i++) k.add(B(3, 26, 6, 1), 'frame', 0, 0, 0, i / 6 * PI, 0, 0); k.add(sph(7, 12, 8), 'white', 2, 0, 0); }
    else k.add(sph(core === 'vee' ? 6 : 4, 12, 8), 'white', 0, 0, 0);
    k.into(heart);
    if (core === 'sun' || S.back === 'halo') { // rotating sun rays (chest) and halo (back)
      const rays = grp(torso, 'rays', fx + 6, 114, 0); k = new Kit(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add(cone(4, 18, 4), 'accent', 0, Math.cos(a) * 34, Math.sin(a) * 34, a, 0, 0); } k.into(rays);
      const halo = grp(torso, 'halo', -88, 156, 0); k = new Kit(); k.add(torus(62, 5, 8, 48), 'trim', 0, 0, 0, 0, HP); k.add(torus(54, 2, 6, 48), 'glow', 0, 0, 0, 0, HP);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = i % 3 === 0 ? 34 : 22; k.add(SPs([-5, 0, 5, 0, 1, L, -1, L], 4, 1), i % 3 === 0 ? 'light' : 'trim', 0, Math.cos(a) * (64 + 0), Math.sin(a) * 64, a, HP, 0); }
      k.add(drum(14, 10, 2, 16, 'x'), 'frame', 4, 0, 0); k.into(halo);
    }
    for (const [x, y, z] of jp) { const f = flame('jet'); f.position.set(x, y, z); f.rotation.z = -0.45; torso.add(f); }
    // ----- head: a helmet with a readable face (visor or eyes, brow, jaw guards), sitting down in the collar -----
    const head = grp(torso, 'head', 8, S.headY, 0);
    k = new Kit();
    k.add(loft([[-16, 20, 22, -3, 0, 6], [6, 18, 20, -3, 0, 6]]), 'frame'); // neck
    // every face: a dark mask set proud of the helm, glowing eyes standing out of it, a brow that overhangs above the eyes and a
    // jaw guard below them, with clear space between (prism plates come out 2 x bevel thicker than their depth)
    const eyes = (x, y, z, tilt = -0.22, w2 = 10) => both(() => ks(B(3, 4.5, w2, 1), 'glow', x, y, z, tilt, -0.28, 0)); // twin eyes, outer ends raised and swept back
    if (S.head === 'crest') { // a knightly helm: twin eyes in a dark mask under a pointed brow, a chin guard, cheek guards, ear pods and a swept crest
      k.add(loft([[2, 30, 28, -2, 0, 7], [12, 36, 34, -2, 0, 10], [26, 38, 34, -3, 0, 10], [34, 32, 28, -5, 0, 9], [39, 20, 16, -7, 0, 5, 'b']]), 'main');
      k.add(B(8, 16, 24, 2), 'black', 16, 16, 0); eyes(20.5, 17, 6);
      k.add(TPs([-6, -17, 12, -16, 24, -5, 26, 0, 24, 5, 12, 16, -6, 17], 4, 1.5), 'trim', 2, 26, 0);
      k.add(FPs([-12, 11, 12, 11, 10, 2, 0, -4, -10, 2], 6, 2), 'light', 17, 0, 0);
      both(() => { ks(SPs([-8, 0, 16, 0, 22, 10, 2, 22, -6, 20], 4, 1.5), 'light', 2, 2, 18); ks(drum(8, 9, 1.5, 14), 'frame', -6, 20, 19.5); ks(torus(6.5, 1.6, 6, 14), 'glow', -6, 20, 24); });
      k.add(SPs([16, 30, 24, 33, 6, 62, -14, 58, -4, 35], 5, 1.5), 'trim'); k.add(B(3, 22, 6.4, 1), 'glow', 13, 45, 0, 0, 0, 0.62);
      k.add(cyl(1.4, 0.8, 34, 6), 'frame', -12, 46, -12, 0, 0, -0.3);
    } else if (S.head === 'bunker') { // wide and low: one long slit eye under a heavy hood, a grilled chin guard, cheek blocks, periscopes
      k.add(loft([[0, 44, 50, 2, 0, 10], [12, 50, 56, 3, 0, 12], [22, 46, 52, 2, 0, 12], [28, 34, 40, 0, 0, 9, 'b']]), 'main');
      k.add(TPs([-6, -30, 26, -28, 32, 0, 26, 28, -6, 30], 5, 2), 'trim', 10, 27, 0);
      k.add(B(8, 12, 46, 2), 'black', 28, 15, 0); k.add(B(4, 5, 42, 1.5), 'glow', 32.5, 15.5, 0);
      k.add(FPs([-20, 7, 20, 7, 16, -9, -16, -9], 8, 2), 'frame', 27, 1, 0); for (let i = -2; i <= 2; i++) k.add(B(3, 7, 3, 0.8), 'black', 33.5, 0, i * 6);
      both(() => { ks(B(26, 22, 8, 2.5), 'dark', 8, 12, 28); ks(cyl(6, 6, 26, 10), 'frame', -14, 38, 18); ks(cyl(4.5, 4.5, 3, 10), 'glow', -14, 52, 18); });
    } else if (S.head === 'fins') { // a raptor's head: a pointed beak plate, V eyes in a dark band above it, swept-back fins
      k.add(loft([[0, 38, 26, 2, 0, 8], [12, 42, 28, 2, 0, 9], [24, 38, 24, -1, 0, 8], [30, 26, 16, -4, 0, 6, 'b']]), 'main');
      k.add(B(8, 10, 22, 2), 'black', 21, 18, 0); both(() => ks(B(3, 3.5, 11, 1), 'glow', 25.5, 19, 6, -0.35, -0.25, 0));
      k.add(loft([[14, 14, 22, 7, 0, 5], [26, 10, 14, 6, 0, 3.5], [34, 4, 5, 5, 0, 1.5, 'b']], { axis: 'x' }), 'light');
      both(() => ks(SPs([10, 0, 40, 4, -40, 30, -20, 6], 4, 1.5), 'trim', -2, 16, 15, 0, 0.18, 0));
      k.add(SPs([20, 28, 0, 46, -30, 40, -6, 28], 4, 1), 'light');
    } else if (S.head === 'visor') { // a wide wraparound visor under a brow ridge
      k.add(loft([[0, 32, 30, -2, 0, 8], [12, 40, 38, -2, 0, 11], [26, 38, 36, -3, 0, 11], [34, 28, 26, -5, 0, 8, 'b']]), 'main');
      k.add(plate(42, 13, 6, 12), 'black', 20, 18, 0); k.add(plate(39, 6, 5, 12), 'glow', 22, 18, 0);
      k.add(TPs([-6, -20, 22, -18, 26, 0, 22, 18, -6, 20], 4, 1.5), 'trim', 0, 28.5, 0); k.add(B(14, 10, 26, 2), 'dark', 18, 5, 0);
      both(() => { ks(drum(8, 12, 1.5, 14), 'frame', -2, 17, 21); ks(cyl(1.5, 1, 34, 6), 'frame', -6, 40, 21, 0, 0, -0.2); });
    } else if (S.head === 'horned') { // swept-forward horns over a slanted pair of eyes and a pointed jaw
      k.add(loft([[0, 32, 28, -2, 0, 8], [12, 38, 34, -2, 0, 10], [26, 36, 32, -3, 0, 10], [34, 28, 24, -4, 0, 7, 'b']]), 'main');
      k.add(B(8, 14, 22, 2), 'black', 17, 17, 0); eyes(21.5, 18, 5.5, -0.3, 9);
      k.add(FPs([-12, 10, 12, 10, 12, -6, 0, -12, -12, -6], 6, 2), 'light', 17, 0, 0);
      k.add(TPs([-4, -16, 12, -15, 22, 0, 12, 15, -4, 16], 4, 1.5), 'dark', 2, 27.5, 0);
      both(() => ks(loft([[0, 12, 12, 0, 0, 3], [20, 9, 9, 3, 0, 2.5], [38, 5, 5, 9, 0, 1.5], [50, 1.5, 1.5, 16, 0, 0.5]], { round: 6 }), 'trim', 2, 28, 14, 0.5, 0, -0.4));
    } else if (S.head === 'knight') { // a closed great helm: a curved face plate with a glowing eye slit, a centre ridge, breathing holes and a plume
      k.add(loft([[0, 32, 30, -2, 0, 8], [14, 40, 36, -2, 0, 10], [30, 38, 34, -3, 0, 10], [38, 26, 24, -5, 0, 8, 'b']]), 'main');
      k.add(plate(30, 30, 6, 8, 0.85, { curl: 30 }), 'light', 21, 16, 0); k.add(B(3, 3.5, 24, 1), 'glow', 24.6, 21, 0); k.add(B(5, 24, 4, 1.5), 'trim', 24.5, 12, 0);
      for (let i = 0; i < 3; i++) both(() => ks(B(2, 2, 2, 0.5), 'black', 24.2, 6 + i * 4, 6));
      k.add(SPs([-20, 38, 14, 40, 8, 80, -24, 72], 4, 1.5), 'accent'); k.add(B(12, 8, 40, 2), 'trim', 16, 33, 0); both(() => ks(B(26, 22, 6, 2), 'dark', 4, 14, 19));
    } else if (S.head === 'dome') { // a diver's dome: a wide glowing eye band, portholes, a breathing grille
      k.add(loft([[0, 40, 40, 2, 0, 14], [8, 48, 48, 2, 0, 18], [20, 50, 50, 2, 0, 19], [32, 44, 44, 1, 0, 17], [40, 32, 32, 0, 0, 12], [45, 16, 16, -1, 0, 6]], { cs: 3 }), 'main');
      k.add(plate(40, 12, 6, 8), 'black', 27, 22, 0); k.add(plate(37, 5, 5, 8), 'glow', 29, 22, 0);
      both(() => { ks(drum(7, 4, 1, 14), 'frame', 6, 22, 25); ks(torus(6, 1.5, 6, 14), 'glow', 6, 22, 27); });
      k.add(B(30, 14, 38, 5), 'frame', 10, 4, 0); for (let i = -2; i <= 2; i++) k.add(B(3, 8, 4, 1), 'black', 25.5, 5, i * 6);
      k.add(cyl(1.5, 1, 30, 6), 'frame', -10, 50, -12, 0, 0, -0.3);
    } else if (S.head === 'crescent') { // a slim duelist's helm: narrow eyes, a pointed face plate, crowned with a crescent
      k.add(loft([[0, 30, 24, -1, 0, 7], [12, 36, 30, -1, 0, 9], [24, 34, 28, -2, 0, 9], [32, 26, 20, -4, 0, 7, 'b']]), 'main');
      k.add(B(8, 12, 20, 2), 'black', 17, 18, 0); eyes(21.5, 19, 5, -0.25, 9);
      k.add(FPs([-12, 10, 12, 10, 13, -6, 0, -16, -13, -6], 6, 2), 'light', 17, 2, 0); k.add(B(16, 5, 30, 2), 'trim', 14, 27, 0);
      k.add(torus(24, 3.4, 6, 28, PI), 'trim', 8, 58, 0, 0, HP, PI); k.add(torus(24, 1.4, 4, 28, PI), 'glow', 11, 58, 0, 0, HP, PI);
    } else if (S.head === 'scope') { // a boxy sensor head: a deep visor slot under a brow, and a long targeting scope
      k.add(loft([[0, 40, 38, 0, 0, 7], [14, 44, 40, 0, 0, 8, 'c'], [26, 42, 38, -1, 0, 8], [31, 34, 30, -3, 0, 6, 'b']]), 'main');
      k.add(B(9, 12, 34, 2), 'black', 23, 17, -2); k.add(B(4, 6, 30, 1.5), 'glow', 27.5, 17, -2);
      k.add(TPs([-6, -20, 26, -18, 28, 0, 26, 18, -6, 20], 4, 1.5), 'trim', 2, 27.5, 0);
      k.add(loft([[-14, 14, 14], [-10, 16, 16, 0, 0, 0, 'b'], [30, 14, 14], [34, 18, 18], [40, 18, 18], [42, 14, 14, 0, 0, 0, 'b']], { axis: 'x', round: 12 }), 'frame', 8, 26, 25);
      k.add(cyl(6, 6, 2, 12), 'glow', 50.5, 26, 25, 0, 0, HP);
      k.add(B(16, 10, 26, 2), 'dark', 16, 4, 0); k.add(cyl(1.5, 1, 34, 6), 'frame', -8, 44, -14, 0, 0, -0.25);
    } else { // halo crown: a fan of rays behind a calm face
      k.add(loft([[0, 30, 26, -1, 0, 7], [12, 38, 34, -1, 0, 10], [26, 36, 32, -2, 0, 10], [34, 28, 24, -4, 0, 8, 'b']]), 'main');
      k.add(B(8, 13, 22, 2), 'black', 18, 18, 0); eyes(22.5, 19, 5.5, -0.12, 9);
      k.add(FPs([-14, 11, 14, 11, 15, -6, 0, -14, -15, -6], 6, 2), 'light', 18, 1, 0);
      k.add(TPs([-4, -15, 12, -14, 22, 0, 12, 14, -4, 15], 4, 1.5), 'trim', 4, 27.5, 0);
      for (let i = -3; i <= 3; i++) { const L = 36 - Math.abs(i) * 5; k.add(SPs([-3.5, 0, 3.5, 0, 1, L, -1, L], 3.5, 1), i === 0 ? 'trim' : 'light', -6, 28, 0, i * 0.36, 0, 0.3); }
    }
    k.into(head); for (const m of head.children) m.position.y = 3; head.scale.setScalar(1.24); // sits up out of the collar, face clear of the chest
    // ----- arms -----
    for (side of [1, -1]) {
      const nm = side > 0 ? 'N' : 'F', sh = grp(torso, 'sh' + nm, 0, 134, side * S.sh);
      const paul = grp(sh, 'paul' + nm); k = new Kit();
      const dface = (x, y, z, w2, h2, col, row, t = 0) => k.add(DP(w2, h2, col, row), 'decal', x, y, side * z, -side * t, side > 0 ? 0 : PI, 0); // t tilts it to face upward
      const onArc = (R, phi) => surf(R, phi, -4, 8); // pauldron shells arc round a centre just outside the shoulder joint
      const lame = (phi, R, wd, ht, th, bend, tip, slot, o = {}) => { const [y, z] = onArc(R, phi); ks(plate(wd, ht, th, bend, tip, Object.assign({ curl: R, lift: ht * (1 - tip) / 2, facet: 0.42 }, o)), slot, o.x || 0, y, z, -phi, -HP, 0); }; // a plate curved round that arc (phi 0 = out, PI/2 = up); by default its top edge runs straight and its lower corners curve up
      if (S.paul === 'round') { // three shingled lames arcing over the shoulder: the cap with a rolled lip and a running light, two lames tucked under it
        lame(1.16, 46, 90, 52, 10, 14, 0.78, 'main'); lame(0.6, 51, 88, 7, 5, 14, 1, 'trim', { sub: 0, lift: 12.7 }); lame(1.45, 52, 84, 6, 5, 14, 1, 'trim', { sub: 0 });
        lame(0.285, 41, 84, 34, 9, 11, 0.74, 'main', { lift: 14.6 }); lame(-0.24, 37, 74, 28, 8, 8, 0.78, 'dark', { lift: 20.2 });
        ks(drum(30, 28, 2.5, 16), 'dark', 0, 4, 22); const [gy, gz] = onArc(51.4, 0.72); ks(B(18, 2.6, 2, 0.8), 'glow', 0, gy, gz, -0.72, 0, 0);
        const [dy, dz] = onArc(45.6, 0.22); dface(0, dy, dz, 24, 11, 0, 0, 0.22);
      } else if (S.paul === 'pods') { // missile racks: a shingled shoulder shell carrying an armoured launcher on a frame mount
        lame(1.0, 42, 92, 50, 10, 13, 0.8, 'main'); lame(0.42, 47, 90, 7, 5, 13, 1, 'trim', { sub: 0, lift: 11.2 });
        lame(0.095, 38, 84, 30, 9, 10, 0.78, 'dark', { lift: 12.3 }); ks(drum(28, 28, 2.5, 16), 'frame', 0, 4, 20);
        ks(B(70, 22, 50, 3), 'frame', -2, 34, 18);
        ks(loft([[-36, 42, 58, 62, 14, 6], [-31, 48, 64, 62, 14, 8, 'b'], [30, 48, 64, 62, 14, 8], [36, 42, 58, 62, 14, 6, 'b']], { axis: 'x' }), 'dark');
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { ks(drum(6.5, 6, 1, 10, 'x'), 'frame', 36, 49 + i * 13, 14 + (j - 1) * 18); ks(cone(4.5, 9, 10), 'accent', 41, 49 + i * 13, 14 + (j - 1) * 18, 0, 0, -HP); }
        ks(plate(64, 52, 6, 3, 0.92, { pow: 4 }), 'main', -3, 60, 48, 0, -HP, 0); ks(B(84, 6, 68, 2), 'trim', -2, 87, 14); ks(B(2, 3, 50, 1), 'glow', 37, 41, 14);
        dface(-3, 60, 51.1, 40, 18, 0, 0); const [dy, dz] = onArc(42.6, 0.15); dface(0, dy, dz, 30, 12, 1, 0, 0.15);
      } else if (S.paul === 'blade') { // a compact curved pad with a lip, a lame under it, and a swept blade fin
        lame(1.1, 38, 74, 46, 9, 11, 0.78, 'main'); lame(0.5, 42.5, 72, 6, 4.5, 11, 1, 'trim', { sub: 0, lift: 11.3 });
        lame(0.212, 34, 66, 24, 8, 8, 0.78, 'dark', { lift: 11.7 }); ks(drum(24, 24, 2, 16), 'dark', 0, 4, 19);
        ks(SPs([-30, 0, 34, 6, 10, 62, -42, 30], 7, 2), 'trim', 0, 24, 33, 0.32, 0, 0); ks(SPs([-16, 4, 18, 8, 6, 42, -26, 22], 8, 1), 'main', 0, 24, 33.5, 0.32, 0, 0);
        const [gy, gz] = onArc(42.8, 0.62); ks(B(14, 2.4, 2, 0.8), 'glow', 14, gy, gz, -0.62, 0, 0);
        const [dy, dz] = onArc(38.1, 0.15); dface(0, dy, dz, 22, 10, 0, 0, 0.15);
      } else if (S.paul === 'spikes') { // a heavy shingled guard with a row of spikes along its crown
        lame(1.16, 44, 88, 52, 10, 13, 0.78, 'main'); lame(0.57, 49, 86, 7, 5, 13, 1, 'trim', { sub: 0, lift: 12.7 });
        lame(0.24, 40, 80, 32, 9, 10, 0.76, 'dark', { lift: 14.2 }); ks(drum(29, 28, 2.5, 16), 'dark', 0, 4, 21);
        for (let i = 0; i < 4; i++) { const x = -27 + i * 18, [y, z] = onArc(48 - 13 * Math.max(0, (Math.abs(x) / 44 - 0.42) / 0.58), 1.24); ks(loft([[0, 13, 13, 0, 0], [30 - Math.abs(i - 1.5) * 6, 1.5, 1.5, 0, 0]], { round: 6 }), 'light', x, y, z, HP - 1.24, 0, 0); }
        const [dy, dz] = onArc(44.6, 0.2); dface(0, dy, dz, 26, 11, 0, 0, 0.2);
      } else if (S.paul === 'shield') { // a curved shoulder cap over a pointed heater shield hung on the outside
        lame(1.2, 40, 80, 46, 10, 11, 0.78, 'main'); lame(0.625, 45, 80, 6, 4.5, 11, 1, 'trim', { sub: 0, lift: 11.4 });
        ks(drum(26, 30, 2.5, 16), 'frame', 0, 4, 22); ks(B(30, 18, 12, 2), 'frame', 4, 16, 38); // the hinge block the shield hangs from
        ks(heater(86, 100, 10, { keel: 9, curl: 230 }), 'trim', 4, -12, 47, 0, -HP, 0); // a pointed heater shield, its face folded back from a centre keel
        ks(heater(66, 76, 4, { keel: 6.9, curl: 236.5 }), 'main', 4, -10, 53.5, 0, -HP, 0); // the raised face panel, leaving a rim all round
        for (const v of [-24, -4, 16]) ks(B(2.6, 20, 2.4, 0.8), 'glow', 4, -10 + v, 55.6 - v * v / 473, -v / 236.5, 0, 0); // a lit seam down the keel
        k.add(DP(24, 14, 0, 0), 'decal', 19, -4, side * 52.5, 0, side > 0 ? 0.206 : PI - 0.206, 0); // the number, on the front fold
      } else { // swept plates layered back like feathers over a curved cap
        lame(1.14, 44, 86, 50, 10, 13, 0.78, 'main'); lame(0.57, 49, 84, 7, 5, 13, 1, 'trim', { sub: 0, lift: 12.25 });
        lame(0.24, 40, 78, 32, 9, 10, 0.76, 'dark', { lift: 13.84 }); ks(drum(29, 28, 2.5, 16), 'dark', 0, 4, 21);
        for (let i = 0; i < 3; i++) ks(TPs([-30 + i * 4, -26 + i * 2, 24 - i * 4, -22 + i * 2, 34 - i * 6, 0, 24 - i * 4, 22 - i * 2, -30 + i * 4, 26 - i * 2], 6, 2), i % 2 ? 'light' : 'trim', -12 - i * 8, 46 + i * 7, 12, 0, 0, -0.25 - i * 0.12);
        const [dy, dz] = onArc(44.6, 0.2); dface(0, dy, dz, 26, 11, 0, 0, 0.2);
      }
      k.into(paul);
      // shoulder joint: a heavy rotary drum and toothed bearing ring, fixed to the chest
      k = new Kit(); ks(drum(23 * Lm, 22, 2.5, 18), 'frame', 0, 0, -8); ks(torus(24 * Lm, 3.5, 6, 28), 'chrome', 0, 0, 2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ks(B(6, 6, 6, 1), 'frame', Math.cos(a) * 27 * Lm, Math.sin(a) * 27 * Lm, 2); } k.into(grp(sh, 'gear' + nm));
      // upper arm: inner frame, a biceps shell in front, an outer plate, the triceps housing and the elbow axle
      const up = grp(sh, 'up' + nm); up.rotation.order = 'YXZ'; k = new Kit(); grp(up, 'pa' + nm + '0', -20 * Lm, -10, side * 10);
      k.add(loft([[14, 32 * Lm, 30 * Lm, 0, 0, 9], [-14, 34 * Lm, 32 * Lm, 0, 0, 10]]), 'frame');
      k.add(loft([[-10, 24 * Lm, 26 * Lm, -3, 0, 7], [-34, 21 * Lm, 23 * Lm, -3, 0, 6], [-58, 25 * Lm, 27 * Lm, -3, 0, 7]]), 'frame');
      k.add(loft([[-10, 20 * Lm, 28 * Lm, 7 * Lm, 0, 7], [-20, 29 * Lm, 34 * Lm, 9 * Lm, 0, [12, 8, 8, 12]], [-38, 28 * Lm, 33 * Lm, 9 * Lm, 0, [12, 8, 8, 12]], [-50, 18 * Lm, 26 * Lm, 7 * Lm, 0, 6], [-54, 12 * Lm, 20 * Lm, 6 * Lm, 0, 4, 'b']], { cs: 2 }), 'main');
      ks(shield(30 * Lm, 40, 7, 5, 0.76, { curl: 50 }), 'light', 0, -30, 16 * Lm, 0, -HP, 0); ks(B(14, 3, 3, 1), 'glow', 4, -15, 16 * Lm + 3.6);
      k.add(loft([[-16, 12 * Lm, 20 * Lm, -14 * Lm, 0, 4], [-24, 17 * Lm, 24 * Lm, -15 * Lm, 0, 7], [-42, 16 * Lm, 23 * Lm, -15 * Lm, 0, 7], [-50, 11 * Lm, 19 * Lm, -14 * Lm, 0, 4, 'b']], { cs: 2 }), 'dark');
      k.add(drum(15 * Lm, 40 * Lm, 2.5, 16), 'frame', 0, -64, 0); for (const z of [-1, 1]) k.add(drum(8 * Lm, 4, 1, 12), 'frame', 0, -64, z * 21 * Lm);
      k.into(up);
      // forearm: an armoured gauntlet (dark under-shell, top plate, outer bracer) behind a pointed elbow guard
      const el = grp(up, 'el' + nm, 0, -64, 0); k = new Kit(); grp(el, 'pb' + nm + '0', -24 * Lm, -34, side * 10);
      k.add(SPs([-2, 16, -16, 12, -27, -2, -24, -20, -8, -24, 4, -10], 30 * Lm, 2.5), 'trim');
      k.add(loft([[-4, 24 * Lm, 26 * Lm, 0, 0, 7], [-56, 22 * Lm, 24 * Lm, 0, 0, 6]]), 'frame');
      k.add(loft([[-6, 28 * Lm, 32 * Lm, 2, 0, 8], [-18, 40 * Lm, 40 * Lm, 3, 0, 11], [-38, 42 * Lm, 42 * Lm, 3, 0, 12], [-50, 34 * Lm, 36 * Lm, 2, 0, 10], [-55, 28 * Lm, 30 * Lm, 1, 0, 8, 'b']]), 'dark');
      k.add(shield(36 * Lm, 48, 8, 7, 0.7, { curl: 70 }), 'main', 20 * Lm, -30, 0, 0, 0, 0.06);
      ks(plate(38 * Lm, 44, 8, 3, 0.8, { pow: 4, curl: 90 }), 'light', 0, -30, 21 * Lm, 0, -HP, 0);
      k.add(DP(26, 9, 1, 0), 'decal', 0, -42, side * (21 * Lm + 4.1), 0, side > 0 ? 0 : PI, 0);
      k.add(drum(12 * Lm, 8, 1.5, 14, 'y'), 'frame', 0, -60, 0); ks(B(3, 12, 4, 1), 'glow', 20 * Lm + 4.6, -16, 12);
      if (id === 'aegis' && side > 0) { k.add(loft([[-4, 22, 22], [-10, 26, 26, 0, 0, 0, 'b'], [-48, 26, 26], [-54, 22, 22, 0, 0, 0, 'b']], { round: 14 }), 'frame', -14, 0, 31 * Lm); k.add(torus(13, 2.5, 6, 16), 'glow', -14, -44, 31 * Lm, HP); k.add(torus(13, 2.5, 6, 16), 'trim', -14, -16, 31 * Lm, HP); }
      if (id === 'kestrel') { ks(B(10, 54, 10, 2), 'frame', 28 * Lm, -30, 12); ks(B(4, 40, 4, 1), 'glow', 33 * Lm + 1, -30, 12); }
      if (id === 'solaris' && side > 0) { k.add(B(14, 50, 14, 3), 'trim', 25 * Lm, -30, 0); k.add(B(4, 44, 4, 1), 'glow', 25 * Lm + 7.5, -30, 0); }
      if (id === 'anvil') k.add(loft([[-8, 22, 30, -26, 0, 6], [-14, 26, 34, -28, 0, 8, 'b'], [-46, 26, 34, -28, 0, 8], [-52, 20, 28, -26, 0, 6, 'b']]), 'dark');
      if (id === 'orca' && side > 0) { k.add(cyl(9, 10, 64, 12), 'frame', 2, -34, 31 * Lm); k.add(cone(8, 26, 4), 'light', 2, -79, 31 * Lm, PI, 0, 0); k.add(B(3, 44, 3, 1), 'glow', 11, -34, 31 * Lm); } // harpoon launcher
      if (id === 'halberd') { ks(SPs([0, 4, 14, -6, 10, -66, -2, -74], 4, 1), 'trim', 25 * Lm, 0, 10); ks(B(3, 46, 3, 1), 'glow', 25 * Lm + 9, -34, 10); } // forearm blades
      if (id === 'tempest' && side > 0) { for (const dz of [-9, 9]) k.add(B(8, 70, 7, 2), 'dark', 27 * Lm, -36, dz); k.add(B(4, 66, 4, 1), 'glow', 27 * Lm + 3, -36, 0); } // rail barrel
      k.into(el);
      const hand = grp(el, 'hand' + nm, 0, -62, 0), fist = grp(hand, 'fist' + nm), open = grp(hand, 'open' + nm); open.visible = false; hand.scale.setScalar(S.hand);
      k = new Kit(); // clenched fist: armoured back plate, a heavy knuckle bar, curled finger segments, thumb across
      k.add(B(24, 26, 30, 4), 'frame', 2, -14, 0); k.add(loft([[0, 10, 28, -10, 0, 3], [-24, 12, 34, -11, 0, 4]]), 'main');
      k.add(B(16, 11, 36, 3.5), 'light', -3, -31, 0);
      for (let i = 0; i < 4; i++) { const z = -13.5 + i * 9; k.add(B(10, 9, 7.6, 2), 'frame', 7, -34, z, 0, 0, 0.5); k.add(B(9, 10, 7.2, 2), 'frame', 15, -26, z, 0, 0, 1.25); k.add(B(7, 7, 6.8, 2), 'black', 16, -17, z, 0, 0, 1.6); k.add(B(5, 4, 6, 1), 'light', -11.5, -34, z); }
      ks(B(10, 8, 22, 2), 'frame', 20, -12, -8, 0, 0, 0.3); ks(B(9, 18, 10, 2), 'main', 10, -14, -19, 0.25, 0, 0);
      k.into(fist);
      k = new Kit(); // open hand: fingers spread to grab
      k.add(B(18, 32, 34, 4), 'frame', 0, -16, 0); k.add(loft([[-2, 8, 30, -9, 0, 3], [-28, 9, 34, -10, 0, 3]]), 'main');
      for (let i = 0; i < 4; i++) { const z = -13.5 + i * 9; k.add(B(8, 17, 7, 2), 'frame', 4, -38, z, 0, 0, 0.2); k.add(B(7, 14, 6.6, 2), 'frame', 8, -53, z, 0, 0, 0.45); k.add(B(6, 9, 6.2, 1.5), 'black', 13, -63, z, 0, 0, 0.7); }
      ks(B(9, 22, 9, 2), 'frame', 12, -14, -22, 0.5, 0, 0.4); ks(B(8, 12, 8, 2), 'black', 18, -27, -28, 0.5, 0, 0.6);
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
    for (side of [1, -1]) {
      // thigh: hip axle drum, inner frame, a muscular shell set forward (the hamstring piston shows behind), quad plate, outer plate
      const nm = side > 0 ? 'N' : 'F', th = grp(hips, 'th' + nm, 0, -4, side * 36 * w); k = new Kit();
      k.add(drum(20 * Lm, 30 * Lm, 2.5, 18), 'frame');
      k.add(loft([[-8, 30 * Lm, 32 * Lm, -2, 0, 8], [-74, 26 * Lm, 28 * Lm, -2, 0, 7]]), 'frame');
      k.add(loft([[-2, 34 * Lm, 34 * Lm, 4, 0, 10], [-14, 46 * Lm, 42 * Lm, 6, 0, [16, 11, 11, 16]], [-36, 49 * Lm, 44 * Lm, 7, 0, [17, 12, 12, 17]], [-58, 40 * Lm, 38 * Lm, 6, 0, [13, 10, 10, 13]], [-68, 29 * Lm, 31 * Lm, 4, 0, 8, 'b']], { cs: 2 }), 'main');
      k.add(shield(30 * Lm, 52, 8, 7, 0.7, { curl: 60 }), 'light', 7 + 24 * Lm + 2, -34, 0, 0, 0, -0.06); // quad plate
      ks(plate(40 * Lm, 46, 7, 5, 0.8, { pow: 3, curl: 70 }), 'trim', 3, -30, 22 * Lm + 1, 0, -HP, 0);
      k.add(DP(22, 13, 1, 1), 'decal', 4, -32, side * (22 * Lm + 4.6), 0, side > 0 ? 0 : PI, 0);
      k.into(th); grp(th, 'pa' + nm + '1', -24 * Lm, -24, 0); grp(th, 'pa' + nm + '3', 22 * Lm, -30, side * 16 * Lm);
      // knee and shin: axle drum, a pointed knee guard, a shin that flares into the boot, greave, calf thruster
      const kn = grp(th, 'kn' + nm, 0, -78, 0); k = new Kit(); grp(kn, 'pb' + nm + '1', -28 * Lm, -34, 0); grp(kn, 'pa' + nm + '2', -26 * Lm, -50, side * 12 * Lm); grp(kn, 'pb' + nm + '3', 28 * Lm, -20, side * 16 * Lm);
      k.add(drum(17 * Lm, 46 * Lm, 2.5, 18), 'frame'); k.add(drum(9 * Lm, 50 * Lm, 1.5, 12), 'chrome');
      k.add(plate(30 * Lm, 48, 9, 9, 0.62, { curl: 24 * Lm }), 'light', 24 * Lm, 2, 0); k.add(plate(7 * Lm, 44, 7, 0, 1, { curl: 30 * Lm }), 'main', 30 * Lm, 2, 0); // knee cap wrapped round the joint, a ridge down its middle
      ks(B(3, 6, 5, 1), 'glow', 26.5 * Lm, 2 - 11 * Lm, 9 * Lm, 0, 0, -0.45);
      k.add(loft([[-4, 26 * Lm, 28 * Lm, -2, 0, 7], [-80, 30 * Lm, 32 * Lm, -2, 0, 8]]), 'frame');
      k.add(loft([[-12, 32 * Lm, 34 * Lm, 3, 0, 10], [-30, 38 * Lm, 38 * Lm, 4, 0, [13, 10, 10, 13]], [-52, 44 * Lm, 42 * Lm, 5, 0, [15, 11, 11, 15]], [-70, 52 * Lm, 48 * Lm, 6, 0, [16, 12, 12, 16]], [-79, 48 * Lm, 46 * Lm, 6, 0, 12, 'b']], { cs: 2 }), 'main');
      k.add(shield(28 * Lm, 60, 7, 6, 0.62, { curl: 120, lift: -11.4 }), 'light', 5 + 21 * Lm + 2, -46, 0, 0, 0, 0.18); // greave, pointed at the top
      k.add(loft([[-18, 22 * Lm, 18 * Lm, -20 * Lm, 0, 6], [-28, 30 * Lm, 22 * Lm, -23 * Lm, 0, 9], [-44, 32 * Lm, 22 * Lm, -24 * Lm, 0, 10], [-62, 24 * Lm, 18 * Lm, -21 * Lm, 0, 7, 'b']], { cs: 2 }), 'dark'); // calf
      k.add(loft([[-12, 20, 20], [-8, 24, 24, 0, 0, 0, 'b'], [4, 20, 20], [10, 14, 14]], { round: 14 }), 'frame', -32 * Lm, -58, 0, 0, 0, -0.5); k.add(cyl(8.5, 8.5, 2, 14), 'glow', -32 * Lm - 5, -67.2, 0, 0, 0, -0.5); // calf thruster
      k.into(kn);
      // ankle and foot: an axle drum, the instep, a separate toe cap, a heel, ankle guards; the sole stays where it was
      const an = grp(kn, 'an' + nm, 0, -82, 0); k = new Kit(); grp(an, 'pb' + nm + '2', -30 * Lm, -6, side * 12 * Lm);
      k.add(drum(13 * Lm, 38 * Lm, 2, 16), 'frame');
      k.add(loft([[-30 * Lm, 18, 44 * Lm, -12, 0, 5], [-18 * Lm, 26, 50 * Lm, -11, 0, 7], [20 * Lm, 24, 52 * Lm, -13, 0, 7], [36 * Lm, 18, 50 * Lm, -16, 0, 6, 'b']], { axis: 'x' }), 'main');
      k.add(loft([[36 * Lm, 15, 50 * Lm, -20.5, 0, 5], [40 * Lm, 18, 52 * Lm, -20, 0, 6, 'b'], [50 * Lm, 17, 52 * Lm, -20.5, 0, 6], [54 * Lm, 13, 48 * Lm, -21.5, 0, 4, 'b']], { axis: 'x' }), 'light'); // two toe segments
      k.add(loft([[52 * Lm, 11, 46 * Lm, -23, 0, 4], [55 * Lm, 14, 48 * Lm, -22.5, 0, 5, 'b'], [63 * Lm, 11, 46 * Lm, -24, 0, 4], [68 * Lm, 6, 40 * Lm, -25.5, 0, 2.5, 'b']], { axis: 'x' }), 'main');
      k.add(loft([[-48 * Lm, 12, 38 * Lm, -21, 0, 4], [-44 * Lm, 16, 44 * Lm, -19, 0, 5, 'b'], [-28 * Lm, 20, 46 * Lm, -17, 0, 6]], { axis: 'x' }), 'dark');
      k.add(B(116 * Lm, 5, 56 * Lm, 1.5), 'black', 9 * Lm, -27, 0);
      for (const z of [-1, 1]) k.add(plate(30, 22, 6, 3, 0.8, { curl: 26 }), 'trim', -2, -8, z * (19 * Lm + 3), 0, -z * HP, 0);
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
    const wy = R.root.position.y - 50 * s; if (R.wetY !== wy) { R.wetY = wy; for (const mt of R.mats.armors) { mt.userData.u.uWetY.value = wy; mt.userData.u.uWetH.value = 160 * s; } } // wet, darker armour from the soles up to the knees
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
