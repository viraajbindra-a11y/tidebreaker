// ===================== 20b A3 CITY SANDBOX: a flooded neon city to roam as a robot or a monster =====================
// Wade the avenues, smash towers (they rebuild themselves), call in wild monsters or the defense force, change the
// time of day, strike poses, take photos. Online (22-net) friends join the same city as robots or monsters.
const ROAM = { S: 1300, B: 760, R: 5400, layout: null, built: null };
ROAM.TIMES = [['harbor', 'NIGHT'], ['dawn', 'DAWN'], ['day', 'DAY'], ['dusk', 'SUNSET'], ['storm', 'STORM'], ['fog', 'FOG'], ['rift', 'RIFT GLOW']];
ROAM.SPAWN_M = [A3.cx, A3.cz + 2450]; ROAM.SPAWN_K = [A3.cx + 250, A3.cz + 3300];
function roamTimeName(env) { const t = ROAM.TIMES.find(x => x[0] === env); return t ? t[1] : 'NIGHT'; }
function makePropXZ(kind, x, z, yaw) { return { kind, x, z, yaw, r: PROP_R[kind] || 100, hp: kind === 'spire' ? 260 : 100, fall: 0, fdir: 0, broken: false, shake: 0, cd: 0 }; }
// the city plan: the same for everyone (seeded), so online friends stand in the same streets
function roamLayout() {
  if (ROAM.layout) return ROAM.layout;
  const rnd = mulberry32(1337), S = ROAM.S, B = ROAM.B, L = { blocks: [], bld: [], trees: [], lamps: [], props: [], neon: [] };
  const special = { '0,0': 'plaza', '-2,-1': 'park', '2,-2': 'park', '3,0': 'park', '1,-3': 'stadium', '-1,-2': 'spire' };
  for (let j = -4; j <= 1; j++) for (let i = -4; i <= 4; i++) {
    const x = A3.cx + i * S, z = A3.cz + j * S, dist = Math.hypot(i * S, j * S);
    if (dist > ROAM.R - B * 0.4) continue;
    const type = special[i + ',' + j] || 'city'; L.blocks.push({ x, z, type });
    const f = 1 - clamp(dist / ROAM.R, 0, 1), hMax = 420 + f * f * 1500, hMin = 150 + f * 220;
    if (type === 'city') {
      const r = rnd(), lots = r < 0.22 ? [[0, 0, 0.84, 0.84]] : r < 0.6 ? (rnd() < 0.5 ? [[-0.22, 0, 0.4, 0.84], [0.22, 0, 0.4, 0.84]] : [[0, -0.22, 0.84, 0.4], [0, 0.22, 0.84, 0.4]]) : [[-0.22, -0.22, 0.4, 0.4], [0.22, -0.22, 0.4, 0.4], [-0.22, 0.22, 0.4, 0.4], [0.22, 0.22, 0.4, 0.4]];
      for (const [ox, oz, fw, fd] of lots) { const w = B * fw * (0.86 + rnd() * 0.14), d = B * fd * (0.86 + rnd() * 0.14); L.bld.push(R3C.recipe(rnd, x + ox * B, z + oz * B, w, d, hMin, hMax * (lots.length > 2 ? 0.72 : 1), 0)); }
      if (rnd() < 0.45) L.neon.push([x + (rnd() < 0.5 ? -1 : 1) * B * 0.43, z + (rnd() < 0.5 ? -1 : 1) * B * 0.43, 120 + rnd() * 260, Math.floor(rnd() * 4)]);
    } else if (type === 'park') { for (let k = 0; k < 16; k++) L.trees.push([x + (rnd() - 0.5) * B * 0.86, z + (rnd() - 0.5) * B * 0.86, 0.7 + rnd() * 0.6]); }
    else if (type === 'spire') { L.props.push(['spire', x - B * 0.2, z + B * 0.1, 0]); L.bld.push(R3C.recipe(rnd, x + B * 0.24, z - B * 0.22, B * 0.32, B * 0.36, hMin, hMax * 0.7, 0)); }
    else if (type === 'stadium') L.stadium = { x, z };
    else if (type === 'plaza') L.plaza = { x, z };
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) L.lamps.push([x + sx * (B / 2 + 30), z + sz * (B / 2 + 30)]); // streetlights around the block
  }
  // the waterfront: cranes, a warehouse, the lighthouse and an old rig out in the bay
  L.props.push(['crane', A3.cx - 2600, A3.cz + 2250, 0.3], ['crane', A3.cx + 2350, A3.cz + 2300, -0.6], ['warehouse', A3.cx - 1350, A3.cz + 2150, 0], ['lighthouse', A3.cx + 3500, A3.cz + 3700, 0], ['rig', A3.cx - 3700, A3.cz + 4300, 0.5], ['wreck', A3.cx + 1300, A3.cz + 4400, 0.8]);
  ROAM.layout = L; return L;
}
// the 3D city (built once, kept between visits)
function roamBuild() {
  if (ROAM.built) return ROAM.built;
  R3A.ensure(); const L = roamLayout(), g = new THREE.Group(); R3A.group.add(g); R3A.roamGroup = g; // lives inside the arena group, so it hides with it
  const set = new R3C.BSet(L.bld.length + 4, { fog: 0.55, env: 0.95, shadows: true }); g.add(set.group);
  for (const b of L.bld) { b.y0 = 0; set.add(b); }
  set.finish(true);
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m4 = new THREE.Matrix4();
  // block plinths: low concrete islands the towers stand on (the avenues between them are flooded)
  const plinth = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x3a3e45, roughness: 0.92, metalness: 0.05 }), L.blocks.length); plinth.receiveShadow = true;
  L.blocks.forEach((b, i) => { m4.makeScale(ROAM.B + 60, 74, ROAM.B + 60); m4.setPosition(b.x, 0, b.z); plinth.setMatrixAt(i, m4); }); g.add(plinth);
  // streetlights
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(3, 4, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: 0.6, roughness: 0.5 }), L.lamps.length), lp = [];
  L.lamps.forEach(([x, z], i) => { m4.makeScale(1, 110, 1); m4.setPosition(x, 70, z); poles.setMatrixAt(i, m4); lp.push(x, 186, z); }); g.add(poles);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lamps = new THREE.Points(lg, new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xffd890, transparent: true, opacity: 0.95 })); g.add(lamps);
  // park trees
  const tm = new THREE.MeshStandardMaterial({ color: 0x23452a, roughness: 0.9 }), trunk = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.9 });
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), tm, L.trees.length), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5).translate(0, 0.5, 0), trunk, L.trees.length);
  L.trees.forEach(([x, z, s], i) => { m4.makeScale(30 * s, 90 * s, 30 * s); m4.setPosition(x, 100 * s + 70, z); crowns.setMatrixAt(i, m4); m4.makeScale(6 * s, 40 * s, 6 * s); m4.setPosition(x, 70, z); trunks.setMatrixAt(i, m4); });
  crowns.castShadow = true; g.add(crowns, trunks);
  // neon strips running up the corners of some towers
  const neonCols = [0xff2d6f, 0x2df3ff, 0xffb02d, 0x9b5cff];
  for (const [x, z, h, c] of L.neon) { const n = new THREE.Mesh(new THREE.BoxGeometry(10, h, 10), new THREE.MeshBasicMaterial({ color: neonCols[c] })); n.position.set(x, 80 + h / 2 + 60, z); g.add(n); }
  // the stadium and the plaza monument
  if (L.stadium) { const st = L.stadium, sm = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.7, metalness: 0.2 }); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(330, 290, 140, 40, 1, true), sm); bowl.material.side = THREE.DoubleSide; bowl.position.set(st.x, 140, st.z); bowl.scale.set(1, 1, 0.72); bowl.castShadow = bowl.receiveShadow = true; g.add(bowl);
    const field = new THREE.Mesh(new THREE.CircleGeometry(280, 40), new THREE.MeshStandardMaterial({ color: 0x2f6a34, roughness: 0.9 })); field.rotation.x = -Math.PI / 2; field.scale.set(1, 0.72, 1); field.position.set(st.x, 80, st.z); g.add(field);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(330, 6, 6, 48), new THREE.MeshBasicMaterial({ color: 0x5ff3ff })); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.72, 1); rim.position.set(st.x, 212, st.z); g.add(rim); }
  if (L.plaza) { const pz = L.plaza, stone = new THREE.MeshStandardMaterial({ color: 0x8d8f94, roughness: 0.6 }); const ob = new THREE.Mesh(new THREE.CylinderGeometry(14, 34, 420, 4), stone); ob.position.set(pz.x, 74 + 210, pz.z); ob.castShadow = true; g.add(ob);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(24), new THREE.MeshBasicMaterial({ color: 0x5ff3ff })); tip.position.set(pz.x, 74 + 440, pz.z); g.add(tip);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(180, 8, 6, 40), stone); ring.rotation.x = Math.PI / 2; ring.position.set(pz.x, 80, pz.z); g.add(ring); }
  // billboards on the towers facing the bay
  const fronts = L.bld.filter(b => b.h > 320).sort((a, b) => b.z - a.z).slice(0, 8);
  fronts.forEach((b, i) => { const [t, col, art] = R3A.BILLBOARDS[i % R3A.BILLBOARDS.length]; const w = Math.min(b.w * 0.9, 300), h = w / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: R3A.billboardTex(t, col, art), transparent: true })); m.position.set(b.x, Math.min(b.h - h / 2 - 30, 260 + i * 30), b.z + b.d / 2 + 3); g.add(m); b.board = m; });
  // little boats fleeing down the flooded avenues
  const boats = [], bm = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.6 }), bm2 = new THREE.MeshStandardMaterial({ color: 0x1f4a7a, roughness: 0.6 });
  for (let i = 0; i < 8; i++) { const o = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(70, 16, 24), bm2); hull.position.y = 6; o.add(hull); const cab = new THREE.Mesh(new THREE.BoxGeometry(26, 18, 20), bm); cab.position.set(-8, 22, 0); o.add(cab); const lt = new THREE.Mesh(new THREE.SphereGeometry(3, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); lt.position.set(14, 30, 0); o.add(lt); g.add(o);
    const alongX = i % 2 === 0, line = (Math.floor(i / 2) - 1.5) * ROAM.S + ROAM.S / 2; boats.push({ o, alongX, line, p: rand(-3500, 3500), sp: (chance(0.5) ? 1 : -1) * rand(70, 120) }); }
  g.visible = false;
  return (ROAM.built = { g, set, lamps, boats, plinth });
}

class Roam3 extends Fight3 {
  constructor(o = {}) { super(0); this.o = o; }
  enter() {
    F = this; this.is3 = true; this.roam = true; this.arrowCam = true; this.def = BOSSES[0];
    const env = this.o.env || 'harbor'; this.env = env; World.init(env); P3.length = 0; if (R3 && R3.on) R3.setEnv(env);
    this.time = 0; this.phase = 'fight'; this.it = 99; this.nid = 0;
    this.W3 = roamBuild(); this.blds = this.W3.set.list; this.resetCity();
    this.mechs = []; this.kaijus = []; this.players = []; this.mySeat = Run.mySeat || 0;
    const roster = Run.roster || [{ seat: 0, kind: this.o.kind || 'mech', id: this.o.id || 'aegis', local: true, name: Save.data.name || 'PILOT' }];
    roster.forEach((r, i) => this.spawnPlayer(r, i));
    this.mech = this.mechs.find(m => m.isLocal) || null; this.me = this.mech || this.kaijus.find(k => k.isLocal) || this.mechs[0] || this.kaijus[0];
    this.kaiju = this.kaijus[0] || null;
    this.props = roamLayout().props.map(([k, x, z, yaw]) => makePropXZ(k, x, z, yaw));
    this.items = [makeItem3('ship', A3.cx - 700, A3.cz + 2900, 0.3), makeItem3('container', A3.cx + 700, A3.cz + 2700, -0.5), makeItem3('ship', A3.cx + 1700, A3.cz + 3600, 1.2)];
    this.supply = { t: rand(45, 70), heli: null }; this.saidCrash = true; this.saidPick = true; this.saidFlank = true; this.saidRing = true;
    this.projs = []; this.hazards = []; this.waves = []; this.decals = []; this.marks = []; this.pops = []; this.banners = []; this.radioQ = []; this.radioCur = null; this.beam = null; this.beam3 = null; this.abyss = null; this.pods = null;
    this.hitstop = 0; this.slow = 1; this.slowT = 0; this.ult = null; this.flashMeter = 0; this.roarT = 0; this.koT = 0;
    this.controlsLocked = false; this.paused = false; this.pauseSel = 0; this.outT = 0; this.result = null; this.sel = 0; this.nameCard = 0; this.hint = 1;
    this.camYaw = Math.PI / 2; this.edgeT = 0; this.saidEdge = true; this.view = null; this.finisher = null; this.moveList = false; this.training = false; this.versus = true;
    if (this.o.kind === 'kaiju' && this.o.id) Medals.addSet('pk', this.o.id);
    this.wildOn = this.o.wild !== false; this.wildT = 22; this.wanted = 0; this.wantedT = 0; this.smashed = 0; this.photo = null; this.overlay = drawRoamOverlay;
    this.extraHints = ['TAB  lock on  ·  1-4  emotes', 'T  time of day  ·  {<} {>}  turn camera'];
    this.chat = []; this.knid = 0; for (const K of this.kaijus) K.nid = ++this.knid; COCKPIT.reset();
    Cam.trauma = 0; Music.play('title');
    this.banner('CITY SANDBOX — ' + roamTimeName(env), '#7ff', 2.4);
  }
  // ---------------- players ----------------
  spawnPlayer(r, i) {
    if (r.kind === 'kaiju') {
      const K = this.makePlayerKaiju(r.id, r.seat, r.local ? LocalCtl : r.bot ? null : new NetCtl(), r.name, r.bot); K.isLocal = !!r.local;
      this.placeKaiju(K, ROAM.SPAWN_K[0] + (i % 3 - 1) * 520, ROAM.SPAWN_K[1] + Math.floor(i / 3) * 400); this.kaijus.push(K);
      this.players.push({ seat: r.seat, ent: K, name: K.pilot, local: K.isLocal });
    } else {
      const M = new Mech3(r.id, {}); M.seat = r.seat; M.name = r.name || 'PILOT'; M.isLocal = !!r.local; if (r.cols) M.cols = r.cols;
      M.ctl = r.local ? null : r.bot ? new BotCtl() : new NetCtl(); this.mechs.push(M);
      M.x = ROAM.SPAWN_M[0] + (i % 3 - 1) * 300; M.z = ROAM.SPAWN_M[1] + Math.floor(i / 3) * 260; M.yaw = Math.PI / 2; M.set('drop'); M.y = 950; M.dropT = 0;
      this.players.push({ seat: r.seat, ent: M, name: M.name, local: M.isLocal });
    }
  }
  placeKaiju(K, x, z) { K.x = x; K.z = z; K.yaw = Math.PI / 2; K.vx = K.vz = 0; K.hp = K.maxHp; K.phase = 1; K.mem = { m: {} }; K.move = null; K.tgt = null; K.lockOn = false; K.pitch = 0; K.y = 0; K.set('hidden'); K.set('emerge'); }
  // ---------------- the city: collisions, damage, collapse, rebuild ----------------
  resetCity() {
    this.grid = new Map(); const C = 650;
    this.blds.forEach((b, i) => {
      b.maxHp = b.hp = Math.round(50 + Math.cbrt(b.w * b.d * b.h) * 0.35); b.state = 'up'; // ~115 for a small block, ~340 for a giant tower b.t = 0; b.dmg = 0; b.shake = 0; b.cd = 0;
      this.W3.set.write(b);
      for (let gx = Math.floor((b.x - b.w / 2) / C); gx <= Math.floor((b.x + b.w / 2) / C); gx++) for (let gz = Math.floor((b.z - b.d / 2) / C); gz <= Math.floor((b.z + b.d / 2) / C); gz++) { const k = gx + ',' + gz; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(b); }
    });
    this.W3.set.flush();
  }
  near(x, z, r) { // buildings whose cells touch a circle
    const C = 650, out = new Set();
    for (let gx = Math.floor((x - r) / C); gx <= Math.floor((x + r) / C); gx++) for (let gz = Math.floor((z - r) / C); gz <= Math.floor((z + r) / C); gz++) { const L = this.grid.get(gx + ',' + gz); if (L) for (const b of L) out.add(b); }
    return out;
  }
  standing(b) { return b.state === 'up' || b.state === 'rise'; }
  pushOut(e, r, onHit) { // keep a fighter outside the towers; onHit(b, into) when walking into one
    for (const b of this.near(e.x, e.z, r + 20)) {
      if (!this.standing(b) || e.y > b.h) continue;
      const cx = clamp(e.x, b.x - b.w / 2, b.x + b.w / 2), cz = clamp(e.z, b.z - b.d / 2, b.z + b.d / 2), dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      let nx, nz; if (d > 0.01) { nx = dx / d; nz = dz / d; } else { const ox = (e.x - b.x) / (b.w / 2), oz = (e.z - b.z) / (b.d / 2); if (Math.abs(ox) > Math.abs(oz)) { nx = Math.sign(ox) || 1; nz = 0; } else { nx = 0; nz = Math.sign(oz) || 1; } }
      const push = r - d; e.x += nx * push; e.z += nz * push; const into = -(e.vx * nx + e.vz * nz); if (into > 0) { e.vx += nx * into; e.vz += nz * into; }
      if (onHit) onHit(b, into);
    }
  }
  solid(M) { this.pushOut(M, M.rad, M.state === 'dash' ? (b, into) => { if (into > 300 && b.cd <= 0) { b.cd = 0.4; this.damageBld(b, 14, M, { x: M.x, y: 160, z: M.z }); } } : null); }
  solidK(K, dt) { // monsters crush whatever they lean into
    if (K.state === 'held' || K.state === 'thrown' || K.state === 'dead' || K.state === 'hidden' || K.y < -120) return;
    this.pushOut(K, K.rad * 0.8, (b, into) => { if (into > 4 || K.state === 'move') { b.crush = (b.crush || 0) + dt * 85 * (K.rad / 150) * (K.player ? 1 : 0.6); if (b.crush > 6) { const c = b.crush; b.crush = 0; this.damageBld(b, c, K, { x: (K.x + b.x) / 2, y: rand(60, 200), z: (K.z + b.z) / 2 }, true); } } });
  }
  boxHit(b, x, y, z, r) { const cx = clamp(x, b.x - b.w / 2, b.x + b.w / 2), cz = clamp(z, b.z - b.d / 2, b.z + b.d / 2); return Math.hypot(x - cx, z - cz) < r && y < b.h + r ? { x: cx, y: Math.min(y, b.h), z: cz } : null; }
  hitWorld(sph, atk) { // robot punches and shots
    let pt = null;
    for (const b of this.near(sph.x, sph.z, sph.r)) { if (!this.standing(b) || b.cd > 0) continue; const p = this.boxHit(b, sph.x, sph.y, sph.z, sph.r); if (p) { b.cd = 0.12; this.damageBld(b, (atk.dmg || 10) * 1.2, atk.by, p); pt = p; } }
    for (const pr of this.props) if (!pr.broken && pr.cd <= 0 && Math.hypot(pr.x - sph.x, pr.z - sph.z) < pr.r + sph.r) { pr.hp -= (atk.dmg || 10) * 0.8; pr.shake = 0.5; pr.cd = 0.3; FX3.sparks(sph.x, sph.y, sph.z, 8, '#ffd27a', 8); Sound.play('clang', 1); if (pr.hp <= 0) { pr.broken = true; pr.fdir = atk.by ? yawTo(pr.x - atk.by.x, pr.z - atk.by.z) : rand(TAU); this.banner(PROP_NAMES[pr.kind] + ' DOWN!', '#ff9a3a'); Sound.play('boom', 1.6); FX3.smoke(pr.x, 200, pr.z, 14, 'rgba(70,70,76,0.6)', 1.6); } pt = pt || { x: sph.x, y: sph.y, z: sph.z }; }
    return pt;
  }
  areaWorld(area, a, K) { // monster attacks wreck everything in the area
    const r = area.s === 'rect' ? area.len : area.s === 'sector' ? area.r1 : (area.r || 200) + (area.w || 0); let n = 0;
    const big = Math.min(r, 1800);
    for (const b of this.near(area.x, area.z, big + 300)) {
      if (!this.standing(b) || n >= 10) continue;
      if (!inArea(area, b.x, b.z, Math.max(b.w, b.d) * 0.5)) continue;
      if (Math.hypot(b.x - area.x, b.z - area.z) > big + Math.max(b.w, b.d)) continue;
      n++; this.damageBld(b, (a.dmg || 10) * 3 * (K && K.diff ? K.diff.dmg : 1), K, { x: clamp(area.x, b.x - b.w / 2, b.x + b.w / 2), y: rand(60, Math.min(b.h, 300)), z: clamp(area.z, b.z - b.d / 2, b.z + b.d / 2) });
    }
    for (const pr of this.props) if (!pr.broken && pr.cd <= 0 && inArea(area, pr.x, pr.z, pr.r)) { pr.cd = 0.4; pr.hp -= (a.dmg || 10) * 2; pr.shake = 0.5; Sound.play('clang', 1.2); if (pr.hp <= 0) { pr.broken = true; pr.fdir = K ? yawTo(pr.x - K.x, pr.z - K.z) : 0; this.banner(PROP_NAMES[pr.kind] + ' DOWN!', '#ff9a3a'); Sound.play('boom', 1.6); } n++; }
    return n > 0;
  }
  lanceWorld(p, a, b, len) { // beams cut through every tower in their path
    const ex = a.x + p.dx * len, ez = a.z + p.dz * len;
    for (const B of this.near((a.x + ex) / 2, (a.z + ez) / 2, len / 2 + 400)) { if (!this.standing(B)) continue; if (segDist(B.x, B.z, a.x, a.z, ex, ez) < Math.max(B.w, B.d) * 0.55) this.damageBld(B, p.dmg * 1.5, p.by, { x: B.x, y: Math.min(B.h, 220), z: B.z }); }
  }
  nearBuilding(K, r) { let best = null, bd = r; for (const b of this.near(K.x, K.z, r)) { if (!this.standing(b)) continue; const d = Math.hypot(clamp(K.x, b.x - b.w / 2, b.x + b.w / 2) - K.x, clamp(K.z, b.z - b.d / 2, b.z + b.d / 2) - K.z); if (d < bd) { bd = d; best = b; } } return best; }
  wanderPoint(K) { const i = Math.floor(rand(-3, 4)), j = Math.floor(rand(-3, 2)); return { x: A3.cx + (i + 0.5) * ROAM.S, z: A3.cz + (j + 0.5) * ROAM.S }; }
  damageBld(b, dmg, by, pt, crush) {
    if (!this.standing(b) || dmg <= 0) return;
    b.hp -= dmg; b.dmg = clamp(1 - b.hp / b.maxHp, 0, 0.9); b.shake = Math.min(1, b.shake + 0.35);
    if (chance(crush ? 0.35 : 1)) { FX3.debris(pt.x, pt.y, pt.z, crush ? 3 : 7, chance(0.5) ? '#5a5f68' : '#9fb4c8'); FX3.sparks(pt.x, pt.y, pt.z, crush ? 3 : 6, '#ffd27a', 7); if (!crush) Sound.play('clang', 0.8); }
    if (by && by.player) by.addRage(dmg * 0.12);
    if (b.hp <= 0) this.collapse(b, by);
  }
  collapse(b, by) {
    b.state = 'fall'; b.t = 0; b.fdir = by ? yawTo(b.x - by.x, b.z - by.z) : rand(TAU); b.hp = 0; b.dmg = 0.9;
    const big = b.h > 700; this.smashed++; if (by) by.smashed = (by.smashed || 0) + 1; if (by && by === this.me) Medals.add('towers');
    FX3.smoke(b.x, 120, b.z, big ? 26 : 16, 'rgba(110,108,104,0.6)', big ? 2.8 : 2); FX3.debris(b.x, b.h * 0.6, b.z, big ? 30 : 18, '#6a6f78'); FX3.sparks(b.x, b.h * 0.7, b.z, 24, '#ffd27a', 12); FX3.splash(b.x, b.z, 60, 2.4);
    Sound.play('boom', big ? 2 : 1.4); const me = this.me, dd = me ? Math.hypot(me.x - b.x, me.z - b.z) : 0; Cam.shake(clamp(1 - dd / 4000, 0.1, 1) * (big ? 0.8 : 0.5));
    if (by && by.team === 'kaiju') { if (by.player) by.addRage(big ? 14 : 9); this.wanted += big ? 2 : 1; this.popup(big ? 'SKYSCRAPER DOWN!' : 'SMASH!', b.x, b.h * 0.6 + 80, b.z, '#ff9a3a', big ? 40 : 30); }
    else if (by && by.addSync) { by.addSync(4); this.popup('OOPS!', b.x, b.h * 0.6 + 80, b.z, '#ffd23a', 30); }
  }
  updateCity(dt) {
    const set = this.W3.set, t = World.t;
    for (const b of this.blds) {
      b.cd -= dt;
      if (b.state === 'up') { if (b.shake > 0.01) { b.shake = Math.max(0, b.shake - dt * 2.5); set.write(b, 0, Math.sin(t * 55 + b.x) * 0.012 * b.shake, 0, 1); } else if (b.wob) { b.wob = false; set.write(b); } if (b.shake > 0.01) b.wob = true; if (b.dmg > 0 && b.hp < b.maxHp) { b.hp = Math.min(b.maxHp, b.hp + dt * 1.5); const nd = clamp(1 - b.hp / b.maxHp, 0, 0.9); if (Math.abs(nd - b.dmg) > 0.04) { b.dmg = nd; set.write(b); } } continue; }
      b.t += dt;
      if (b.state === 'fall') { // crumbles straight down in a cloud of dust, leaning away from whoever wrecked it
        const u = Math.min(1, b.t / 2.6); set.write(b, b.h * 0.72 * easeIn(u), 0.3 * easeIn(u), b.fdir, 1 - 0.25 * u);
        if (chance(dt * 18)) FX3.smoke(b.x + rand(-b.w, b.w) * 0.5, rand(40, b.h * (1 - u * 0.7)), b.z + rand(-b.d, b.d) * 0.5, 2, 'rgba(120,118,112,0.5)', 1.6);
        if (chance(dt * 10)) FX3.debris(b.x, b.h * (1 - u), b.z, 2, '#6a6f78');
        if (u >= 1) { b.state = 'rubble'; b.t = 0; b.dmg = 1; set.write(b, 0, 0, 0, Math.min(1, 46 / b.h)); FX3.smoke(b.x, 60, b.z, 10, 'rgba(90,88,84,0.6)', 2.2); FX3.ring(b.x, b.z, Math.max(b.w, b.d), 'rgba(220,240,255,0.6)'); }
      } else if (b.state === 'rubble') { if (chance(dt * 1.5)) FX3.smoke(b.x + rand(-60, 60), 70, b.z + rand(-60, 60), 1, 'rgba(60,58,56,0.4)', 1); if (b.t > 55 && Math.hypot(this.me.x - b.x, this.me.z - b.z) > 900) { b.state = 'rise'; b.t = 0; } }
      else if (b.state === 'rise') { // the city rebuilds itself while nobody is looking too closely
        const u = Math.min(1, b.t / 6), sq = lerp(Math.min(1, 46 / b.h), 1, easeOut(u)); b.dmg = 1 - u * 0.99; set.write(b, 0, 0, 0, sq);
        if (chance(dt * 6)) FX3.sparks(b.x + rand(-b.w, b.w) * 0.4, b.h * sq, b.z + rand(-b.d, b.d) * 0.4, 3, '#ffd27a', 5);
        if (u >= 1) { b.state = 'up'; b.hp = b.maxHp; b.dmg = 0; set.write(b); }
      }
    }
    set.flush(); set.blink(t);
  }
  drawWorld(rdt) { // per-frame bits of the city: boats, lamps
    const W3 = this.W3, t = World.t; W3.g.visible = true;
    W3.lamps.material.opacity = R3.env && R3.env.day ? 0.15 : 0.95;
    for (const B of W3.boats) { // boats putter along the flooded avenues and flee from anything big
      B.p += B.sp * rdt; if (Math.abs(B.p) > 4200) B.sp = -B.sp;
      const x = B.alongX ? A3.cx + B.p : A3.cx + B.line, z = B.alongX ? A3.cz + B.line - ROAM.S : A3.cz + B.p * 0.6 - 1200;
      for (const e of this.kaijus) if (!e.gone && Math.hypot(e.x - x, e.z - z) < e.rad + 260) { B.sp = Math.sign(B.alongX ? x - e.x : z - e.z) * 260; if (chance(rdt * 10)) FX3.splash(x, z, 2, 0.4); }
      B.sp = Math.sign(B.sp) * Math.max(70, Math.abs(B.sp) - 40 * rdt);
      B.o.position.set(x, seaY3(x, z, t) - 3, z); B.o.rotation.set(0, B.alongX ? (B.sp > 0 ? 0 : Math.PI) : (B.sp > 0 ? -Math.PI / 2 : Math.PI / 2), Math.sin(t * 2 + B.line) * 0.05);
    }
  }
  // ---------------- borders ----------------
  bound(M) { const ex = M.x - A3.cx, ez = M.z - A3.cz, ed = Math.hypot(ex, ez), R = ROAM.R + 900; if (ed > R) { const ux = ex / ed, uz = ez / ed; M.x = A3.cx + ux * R; M.z = A3.cz + uz * R; const vn = M.vx * ux + M.vz * uz; if (vn > 0) { M.vx -= ux * vn; M.vz -= uz * vn; } } }
  boundK(K) { this.bound(K); }
  itemBound(x, z, pad) { const e = Math.hypot(x - A3.cx, z - A3.cz), lim = ROAM.R + 900 - pad; return e > lim ? [A3.cx + (x - A3.cx) / e * lim, A3.cz + (z - A3.cz) / e * lim] : [x, z]; }
  projGone(p) { return Math.hypot(p.x - A3.cx, p.z - A3.cz) > ROAM.R + 3000 || p.y < -60; }
  focusK() { const M = this.mech; return (M && M.tgt()) || this.kaijus.find(k => kaijuLive(k) && !k.player) || null; }
  // ---------------- the sandbox rules: respawns, wild monsters, defense force ----------------
  checkEnd() { }
  onKaijuDead(K) {
    if (this.finisher && this.finisher.K === K) this.finisher = null; if (this.ult && this.ult.K === K) this.ult.K = null;
    const c = K.aimPoint(); FX3.shock(c.x, c.y, c.z, 600, K.def.blood); World.flash = Math.max(World.flash, 0.5);
    this.decals = this.decals.filter(d => d.K !== K); this.hazards = this.hazards.filter(h => h.by !== K); this.waves = this.waves.filter(w => w.by !== K);
    for (const M of this.mechs) if (M.lock === K) M.lock = null;
    K.respawnT = 0;
    if (K.player) this.banner(K.pilot + "'S " + K.name + ' WENT DOWN!', '#ff9a3a', 2.2);
    else { this.banner(K.name + ' DEFEATED!', '#7ff', 2.4); Sound.play('ultStart'); Music.play('title'); if (K.lastBy && K.lastBy.addSync) K.lastBy.addSync(30); }
  }
  updateRespawns(dt) {
    for (const M of this.mechs) {
      if (M.gone) continue;
      if (M.state !== 'ko') { M.respawnT = 0; continue; }
      M.respawnT += dt;
      if (M.ai) { if (M.respawnT > 3.5) { M.gone = true; this.banner('DEFENSE UNIT DOWN!', '#ff9a3a', 1.6); this.wanted = Math.max(0, this.wanted - 2); } continue; }
      if (M.respawnT > 4) { M.hp = M.maxHp; this.respawnMech(M, ROAM.SPAWN_M[0] + rand(-500, 500), ROAM.SPAWN_M[1] + rand(-200, 200)); M.lock = null; M.engageT = 0; }
    }
    for (const K of this.kaijus) {
      if (K.gone || K.state !== 'dead') continue;
      K.respawnT = (K.respawnT || 0) + dt;
      if (K.player && K.respawnT > 5) { this.placeKaiju(K, ROAM.SPAWN_K[0] + rand(-600, 600), ROAM.SPAWN_K[1] + rand(-200, 300)); K.rage = 30; this.banner(K === this.me ? 'BACK FROM THE DEEP!' : K.pilot + ' IS BACK!', '#ff9a6a', 1.6, K.seat); }
      else if (!K.player && K.respawnT > 6) K.gone = true;
    }
    if (Game.frame % 300 === 0) { this.mechs = this.mechs.filter(m => !m.gone || m.isLocal); this.kaijus = this.kaijus.filter(k => !k.gone || k.isLocal); }
  }
  respawnMech(M, x, z) { super.respawnMech(M, x, z); M.hp = M.maxHp; }
  updateMode(dt, rdt) {
    if (typeof NET !== 'undefined') NET.mute = true; try { this.updateCity(dt); } finally { if (typeof NET !== 'undefined') NET.mute = false; }
    if (Input.pressed.has('KeyT') && !this.chatting) this.cycleTime(1);
    // wild monsters (when robots are around) and the defense force (when monsters are smashing the place)
    const robots = this.mechs.some(m => !m.ai && !m.gone), monsters = this.kaijus.some(k => k.player && !k.gone);
    this.wantedT += dt; if (this.wantedT > 20) { this.wantedT = 0; this.wanted = Math.max(0, this.wanted - 1); }
    if (!this.wildOn || this.net === 'client') return;
    if (robots) {
      const wild = this.kaijus.filter(k => !k.player && !k.gone);
      if (!wild.length) { this.wildT -= dt; if (this.wildT <= 0) { this.wildT = rand(70, 110); this.spawnWild(); } }
    }
    if (monsters) {
      const ai = this.mechs.filter(m => m.ai && !m.gone).length, want = this.wanted >= 14 ? 2 : this.wanted >= 5 ? 1 : 0;
      if (ai < want && (this.dropT = (this.dropT || 0) - dt) <= 0) { this.dropT = 12; this.spawnDefense(); }
    }
  }
  cycleTime(dir) {
    const i = ROAM.TIMES.findIndex(t => t[0] === this.env), n = ROAM.TIMES[(i + dir + ROAM.TIMES.length) % ROAM.TIMES.length];
    this.setTime(n[0]);
  }
  setTime(env) { this.env = env; World.init(env); if (R3 && R3.on) R3.setEnv(env); Save.data.roamEnv = env; Save.save(); this.banner(roamTimeName(env), '#7ff', 1.4); Sound.play('ui', 2); }
  spawnWild() {
    const def = pick(BOSSES), K = new Kaiju3(def, DIFF.pilot), a = rand(TAU), M = this.me || this.mechs[0], R = 2200;
    let x = M.x + Math.cos(a) * R, z = M.z + Math.sin(a) * R; [x, z] = this.itemBound(x, z, 400);
    const b = this.nearBuilding({ x, z }, 420); if (b) { x = b.x + (x > b.x ? 1 : -1) * (b.w / 2 + 420); }
    K.x = x; K.z = z; K.yaw = yawTo(M.x - x, M.z - z); K.set('emerge'); K.nid = ++this.knid; this.kaijus.push(K);
    this.banner('WILD ' + def.name + ' SIGHTED!', '#ff5a5a', 2.4); Sound.play('alarm'); Music.play(def.id === 'hadal' ? 'boss' : 'fight');
  }
  spawnDefense() {
    const id = pick(MECH_ORDER.filter(i => i !== 'custom' && !MECHS[i].locked)), M = new Mech3(id, {}), T = this.kaijus.find(k => k.player && !k.gone) || this.me, a = rand(TAU);
    M.ai = true; M.aggro = true; M.botSkill = 0.55; M.ctl = new BotCtl(); M.seat = 90 + this.mechs.length; M.name = 'DEFENSE'; M.cols = mechCols(id, pick(['factory', 'arctic', 'midnight']));
    [M.x, M.z] = this.itemBound(T.x + Math.cos(a) * 1100, T.z + Math.sin(a) * 1100, 300); M.set('drop'); M.y = 950; M.dropT = 0; M.engageT = 99;
    this.mechs.push(M); this.banner('DEFENSE FORCE INCOMING!', '#5ff3ff', 2); Sound.play('alarm');
  }
  bots(dt) { for (const M of this.mechs) if (M.ai && M.ctl instanceof BotCtl && !M.gone) { M.engageT = 99; const b = mechBrain(M, M.botSkill || 0.55, Game.frame + M.seat * 17); M.ctl.set(b.w, b.mv ? stickFor(b.cy, b.mv[0], b.mv[1]) : [0, 0], b.cy); } }
  // ---------------- pause menu + photo mode ----------------
  pauseOpts() {
    const k = this.me && this.me.team === 'kaiju', o = [['RESUME', () => { this.paused = false; }], [() => 'TIME OF DAY:  {<} ' + roamTimeName(this.env) + ' {>}', () => this.cycleTime(1), d => this.cycleTime(d)],
      [() => (k ? 'DEFENSE FORCE: ' : 'WILD MONSTERS: ') + (this.wildOn ? 'ON' : 'OFF'), () => { this.wildOn = !this.wildOn; Save.data.roamWild = this.wildOn; Save.save(); }],
      ['PHOTO MODE', () => { this.paused = false; this.startPhoto(); }], [() => this.hint ? 'HIDE CONTROLS' : 'SHOW CONTROLS', () => { this.hint = this.hint ? 0 : 1; }], [() => 'GRAPHICS: ' + gfxName(), () => cycleGfx()]];
    if (this.net !== 'client' && this.net !== 'host') o.push(['SWITCH CHARACTER', () => setScene(new RoamPickScene())]);
    o.push([this.net ? 'LEAVE GAME' : 'QUIT TO TITLE', () => this.quit()]);
    return o;
  }
  quit() { setScene(new TitleScene()); }
  openPause() { this.paused = true; this.pauseSel = 0; Sound.play('ui', 1); if (document.pointerLockElement) document.exitPointerLock(); }
  startPhoto() { this.photo = { yaw: this.camYaw + Math.PI, pitch: 0.18, dist: 1300, hide: false }; Sound.play('ui', 2); }
  updatePhoto(rdt) {
    const P = this.photo, me = this.me, big = me.def && me.def.height ? me.def.height * (me.scale || 1) : 330;
    const k = (c) => Input.down.has(c) ? 1 : 0;
    P.yaw += (k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA')) * 1.4 * rdt + MouseLook.dx * 0.004; MouseLook.dx = 0;
    P.pitch = clamp(P.pitch + (k('ArrowUp') - k('ArrowDown')) * 0.9 * rdt, -0.05, 1.2); P.dist = clamp(P.dist * (1 + (k('KeyS') - k('KeyW')) * 1.2 * rdt), 350, 5000);
    if (Input.pressed.has('KeyH')) P.hide = !P.hide;
    if (hit('pause') || hit('back') || Input.pressed.has('Enter')) { this.photo = null; this.view = null; Sound.play('ui'); return; }
    const cx = me.x, cz = me.z, cy = Math.max(0, me.y) + big * 0.55, cp = Math.cos(P.pitch);
    Object.assign(P, { px: cx + Math.cos(P.yaw) * P.dist * cp, py: cy + Math.sin(P.pitch) * P.dist + 80, pz: cz - Math.sin(P.yaw) * P.dist * cp, lx: cx, ly: cy, lz: cz, k: 8 });
  }
  drawPhoto() { if (!this.photo.hide) { txtGlow('PHOTO MODE', W / 2, 40, 26, '#fff', '#7ff', 'center', FONT_D, 1, 4); txt('{<} {>} orbit   {^} {v} height   W / S zoom   H hide this   ESC done', W / 2, H - 26, 15, '#cfe', 'center', FONT_M, 1, 2); } }
  updateSupply3(dt) { if (this.supply.heli || this.mechs.some(m => mechLive(m) && !m.ai)) super.updateSupply3(dt); }
  update(rdt) {
    if (this.photo) { this.updatePhoto(rdt); World.update(rdt * 0.25); return; }
    if (Input.mouse.click && !this.paused && !MouseLook.on && !Input.touchMode && !this.chatting) wantMouseLook(); // click the game to steer the camera with the mouse
    super.update(rdt);
  }
}

// ---------------- overlay (HUD, banners, pause menu) ----------------
function drawRoamOverlay(f) {
  for (const k of f.kaijus) if (k !== f.me && k.drawWarn && !k.gone) k.drawWarn();
  if (f.me.team === 'kaiju') drawPKHUD(f); else drawHUD(f, !!f.cockpitNow); // inside the cockpit its own screens show hull, power and sync
  const bars = f.me.team === 'mech' && f.kaijus.some(k => !k.player && !k.gone && kaijuLive(k) && Math.hypot(k.x - f.me.x, k.z - f.me.z) < 3200); // a boss bar takes the top of the screen
  if (!bars) { ctx.save(); ctx.fillStyle = 'rgba(4,12,20,0.55)'; ctx.fillRect(16, 12, 330, 52);
  txt('PORT HARLAN  ·  ' + roamTimeName(f.env) + (f.net ? '  ·  ONLINE' : ''), 28, 28, 14, '#7ff', 'left', FONT_M, 1, 2);
  txt('TOWERS SMASHED ' + f.smashed + (f.me.team === 'kaiju' ? '   WANTED ' + '*'.repeat(Math.min(5, Math.ceil(f.wanted / 3))) : ''), 28, 50, 13, '#ffd0a0', 'left', FONT_M, 1, 1);
  ctx.restore(); }
  if (f.drawChat) f.drawChat();
  for (const b of f.banners) { const t = 1 - b.life / b.max, s = t < 0.12 ? lerp(1.6, 1, t / 0.12) : 1, a = Math.min(1, b.life * 3); txtGlow(b.t, W / 2, H * 0.3 - f.banners.indexOf(b) * 46, 40 * s, '#fff', b.col, 'center', FONT_D, a, 4); }
  const dead = f.me.state === 'ko' || f.me.state === 'dead';
  if (dead) txtGlow(f.me.team === 'kaiju' ? 'SINKING BACK TO THE DEEP... RETURNING SOON' : 'PILOTS EJECTED — NEW DROP POD COMING', W / 2, H * 0.55, 24, '#fff', '#ff6a6a', 'center', FONT_D, 0.7 + 0.3 * Math.sin(Game.t * 6), 2);
  if (!MouseLook.on && !Input.touchMode && f.time < 12) txt('Tip: click the game to steer the camera with your mouse (ESC to let go)', W / 2, H - 14, 12, '#9ab', 'center', FONT_M, 0.8, 1);
  if (f.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, W, H);
    txtGlow(f.net ? 'MENU' : 'PAUSED', W / 2, 170, 54, '#fff', '#7ff', 'center', FONT_D, 1, 8);
    f.pauseOpts().forEach((o, i) => { const s = typeof o[0] === 'function' ? o[0]() : o[0]; txt((f.pauseSel === i ? '{>}  ' : '') + s, W / 2, 250 + i * 50, 24, f.pauseSel === i ? '#ffd23a' : '#99a', 'center', FONT_D, 1, 3); });
    if (f.net) txt('Online games keep running while this menu is open.', W / 2, H - 40, 13, '#9ab', 'center', FONT_M);
  }
  drawTouchButtons(!f.paused);
}

// ---------------- choose a robot or a monster, then the time of day ----------------
class RoamPickScene {
  constructor(o = {}) { this.o = o; }
  enter() {
    this.t = 0; this.step = 0; this.sel = 0; Music.play('hangar'); Input.textTarget = null;
    this.list = MECH_ORDER.filter(id => !MECHS[id].locked || isUnlocked(id)).map(id => ({ kind: 'mech', id })).concat(BOSSES.map(b => ({ kind: 'kaiju', id: b.id })));
    const last = Save.data.roamPick; this.i = Math.max(0, this.list.findIndex(e => last && e.kind === last.kind && e.id === last.id));
    this.env = Save.data.roamEnv || 'harbor'; this.wild = Save.data.roamWild !== false; this.mechs = {}; this.ks = {};
  }
  cur() { return this.list[this.i]; }
  rows() { const k = this.cur().kind === 'kaiju'; return [['TIME OF DAY', () => roamTimeName(this.env), d => { const i = ROAM.TIMES.findIndex(t => t[0] === this.env); this.env = ROAM.TIMES[(i + d + ROAM.TIMES.length) % ROAM.TIMES.length][0]; }], [k ? 'DEFENSE FORCE' : 'WILD MONSTERS', () => this.wild ? 'ON' : 'OFF', () => { this.wild = !this.wild; }], ['START', () => '', null]]; }
  update(dt) {
    this.t += dt; const n = this.list.length;
    if (!R3 || !R3.on) { if (hit('confirm') || hit('back') || Input.mouse.click) setScene(new TitleScene()); return; }
    if (this.step === 0) {
      if (hit('navLeft')) { this.i = (this.i + n - 1) % n; Sound.play('ui'); } if (hit('navRight')) { this.i = (this.i + 1) % n; Sound.play('ui'); }
      if (Input.mouse.click) { if (Input.mouse.x < 300) { this.i = (this.i + n - 1) % n; Sound.play('ui'); } else if (Input.mouse.x > W - 300) { this.i = (this.i + 1) % n; Sound.play('ui'); } else { this.step = 1; this.sel = 2; Sound.play('confirm'); } }
      if (hit('confirm')) { this.step = 1; this.sel = 2; Sound.play('confirm'); } if (hit('back')) setScene(this.o.back ? this.o.back() : new TitleScene());
    } else {
      const R = this.rows(); menuNav(this, R.length);
      if (hit('navLeft') && R[this.sel][2]) { R[this.sel][2](-1); Sound.play('ui'); } if (hit('navRight') && R[this.sel][2]) { R[this.sel][2](1); Sound.play('ui'); }
      const c = clickRow(W / 2, 470, 52, R.length, 300); if (c >= 0) { this.sel = c; if (R[c][2]) { R[c][2](1); Sound.play('ui'); } }
      if (hit('confirm') || (c === R.length - 1)) { if (this.sel === R.length - 1) this.launch(); else if (R[this.sel][2]) { R[this.sel][2](1); Sound.play('ui'); } }
      if (hit('back')) { this.step = 0; Sound.play('ui'); }
    }
  }
  launch() {
    const e = this.cur(); Save.data.roamPick = e; Save.data.roamEnv = this.env; Save.data.roamWild = this.wild; Save.save(); Sound.play('confirm');
    if (this.o.pick) { this.o.pick(e); return; }
    Run.mode = 'roam'; Run.roster = null; Run.mySeat = 0; Run.coop = false; setScene(new Roam3({ kind: e.kind, id: e.id, env: this.env, wild: this.wild }));
  }
  draw() {
    const e = this.cur();
    if (!R3 || !R3.on) { drawHangar(this.t); txtGlow('THE CITY SANDBOX NEEDS FULL 3D', W / 2, H / 2 - 20, 34, '#fff', '#7ff'); txt('Turn on GAME STYLE: FULL 3D in More Options. Press ENTER to go back.', W / 2, H / 2 + 30, 16, '#cde', 'center', FONT_M); return; }
    ctx.clearRect(0, 0, W, H);
    if (e.kind === 'mech') { const m = this.mechs[e.id] || (this.mechs[e.id] = dummyMech(e.id, 0)); idlePose(m, this.t); R3W.renderShowroom(m, this.t, { spin: this.step === 0 }); }
    else { const k = this.ks[e.id] || (this.ks[e.id] = new Kaiju3(BOSSES.find(b => b.id === e.id), PK_DIFF)); k.state = 'idle'; k.a.ph = this.t; k.a.breathe = Math.sin(this.t * 2); k.a.jaw = 0.25 + 0.2 * Math.sin(this.t * 1.3); R3W.renderKaijuShowroom(k, this.t, { spin: this.step === 0, x: -150, cx: 0 }); }
    R3W.vignette();
    txtGlow(this.o.title || 'CITY SANDBOX — BE A ROBOT OR A MONSTER', W / 2, 46, 30, '#fff', '#7ff', 'center', FONT_D, 1, 4);
    const isK = e.kind === 'kaiju', d = isK ? BOSSES.find(b => b.id === e.id) : MECHS[e.id], col = isK ? d.blood : mechCols(e.id).glow;
    txt(isK ? 'MONSTER' : 'ROBOT', 250, 132, 16, isK ? '#ff8a8a' : '#7ff', 'center', FONT_M, 1, 6);
    txtGlow(d.name, 250, 176, 50, '#fff', col, 'center', FONT_D, 1, 4);
    wrapLines(isK ? PK_INFO[e.id] : d.desc, 330, 15).forEach((l, i) => txt(l, 250, 222 + i * 22, 15, '#cde', 'center', FONT_M));
    if (isK) { const map = PK_MOVES[e.id]; PK_BTN.forEach(([b, k], i) => { txt(k, W - 400, 200 + i * 26, 15, '#ffd23a', 'left', FONT_M); txt(PK_NAMES[map[b]] + (b === 'ult' ? '  (RAGE SUPER)' : ''), W - 360, 200 + i * 26, 15, '#fde', 'left', FONT_M); }); txt('SPACE LUNGE · SHIFT BRACE · 1-4 EMOTES', W - 400, 200 + PK_BTN.length * 26 + 6, 13, '#d9a', 'left', FONT_M); }
    else { txt('WEAPON', W - 250, 220, 13, '#9ab', 'center', FONT_M, 1, 3); txt(d.weapon, W - 250, 246, 22, '#fff', 'center', FONT_D, 1, 2); txt('OVERDRIVE', W - 250, 300, 13, '#9ab', 'center', FONT_M, 1, 3); txt(d.ult, W - 250, 326, 22, col, 'center', FONT_D, 1, 2); }
    txt('{<}', 70, H / 2, 50, '#7ff', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 4)); txt('{>}', W - 70, H / 2, 50, '#7ff', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 4));
    if (this.step === 0) txt((this.i + 1) + ' / ' + this.list.length + '     {<} {>} robots + monsters     ENTER choose     ESC back', W / 2, H - 30, 15, '#9ab', 'center', FONT_M, 1, 2);
    else {
      ctx.fillStyle = 'rgba(2,8,14,0.8)'; ctx.fillRect(W / 2 - 300, 436, 600, 172);
      this.rows().forEach((r, i) => { const on = this.sel === i, v = r[1](); txt((on ? '{>}  ' : '') + r[0] + (v ? ':  ' + (r[2] && on ? '{<} ' + v + ' {>}' : v) : ''), W / 2, 470 + i * 52, on ? 24 : 20, on ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3); });
      txt('{^} {v} choose   {<} {>} change   ENTER start   ESC back', W / 2, H - 30, 15, '#9ab', 'center', FONT_M, 1, 2);
    }
  }
}
