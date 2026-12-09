// ===================== 13d FLESH: sculpted, skinned monster bodies =====================
// Monsters used to be spheres and cans stuck together. Now a body is described as soft shapes (ellipsoids, tapered
// capsules, rounded boxes) hung on the animation joints. The shapes are melted into ONE continuous surface (a smooth
// minimum of signed distance fields), meshed with surface nets, and skinned to the joints: the animation code keeps
// moving the same joint groups and the hide bends smoothly at shoulders, knees, necks and tails. Every vertex also
// stores a blend of five palette colours (dark backs, pale bellies), material hints (scale size, glow, shell shimmer)
// and baked crease shading, so the look survives potato mode's cheap lighting.
var FLESH = null;
(function () {
  if (typeof THREE === 'undefined') return;
  // ---------- distances to the basic shapes ----------
  function dEll(p, x, y, z) { // ellipsoid (a close approximation of the true distance near the surface)
    const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz, m = p.m;
    const lx = (m[0] * dx + m[1] * dy + m[2] * dz) * p.ia, ly = (m[3] * dx + m[4] * dy + m[5] * dz) * p.ib, lz = (m[6] * dx + m[7] * dy + m[8] * dz) * p.ic;
    const k0 = Math.sqrt(lx * lx + ly * ly + lz * lz), k1 = Math.sqrt(lx * lx * p.ia * p.ia + ly * ly * p.ib * p.ib + lz * lz * p.ic * p.ic);
    return k1 > 1e-12 ? k0 * (k0 - 1) / k1 : -p.r1;
  }
  function dCap(p, x, y, z) { // capsule from a (radius r1) to b (radius r2): a smooth tapered limb
    const pax = x - p.ax, pay = y - p.ay, paz = z - p.az, yy = pax * p.bx + pay * p.by + paz * p.bz, zz = yy - p.l2;
    const qx = pax * p.l2 - p.bx * yy, qy = pay * p.l2 - p.by * yy, qz = paz * p.l2 - p.bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * p.l2, z2 = zz * zz * p.l2, k = (p.rr >= 0 ? 1 : -1) * p.rr * p.rr * x2;
    if ((zz >= 0 ? 1 : -1) * p.a2 * z2 > k) return Math.sqrt(x2 + z2) * p.il2 - p.r2;
    if ((yy >= 0 ? 1 : -1) * p.a2 * y2 < k) return Math.sqrt(x2 + y2) * p.il2 - p.r1;
    return (Math.sqrt(x2 * p.a2 * p.il2) + yy * p.rr) * p.il2 - p.r1;
  }
  function dBox(p, x, y, z) { // rounded box (armour plates, crests)
    const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz, m = p.m;
    const qx = Math.abs(m[0] * dx + m[1] * dy + m[2] * dz) - p.hx, qy = Math.abs(m[3] * dx + m[4] * dy + m[5] * dz) - p.hy, qz = Math.abs(m[6] * dx + m[7] * dy + m[8] * dz) - p.hz;
    const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - p.rr;
  }
  const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - h * h * 0.25 / k; };
  const smax = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? (a > b ? a : b) : (a > b ? a : b) + h * h * 0.25 / k; };
  function hash3(i, j, k) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const a = hash3(i, j, k), b = hash3(i + 1, j, k), c = hash3(i, j + 1, k), d = hash3(i + 1, j + 1, k), e = hash3(i, j, k + 1), f = hash3(i + 1, j, k + 1), g = hash3(i, j + 1, k + 1), h = hash3(i + 1, j + 1, k + 1);
    const ab = a + (b - a) * u, cd = c + (d - c) * u, ef = e + (f - e) * u, gh = g + (h - g) * u, l0 = ab + (cd - ab) * v, l1 = ef + (gh - ef) * v; return l0 + (l1 - l0) * w;
  }
  function dOne(p, x, y, z) { let d = p.t === 1 ? dCap(p, x, y, z) : p.t === 0 ? dEll(p, x, y, z) : dBox(p, x, y, z); if (p.nz) d += (vnoise(x * p.nf, y * p.nf, z * p.nf) - 0.5) * p.nz; return d; }
  function field(S, L, o, n, x, y, z) { // all nearby shapes melted together (carving shapes cut away)
    let d = 1e9;
    for (let i = o, e = o + n; i < e; i++) { const p = S[L[i]], di = dOne(p, x, y, z); if (p.sub) d = p.k > 0 ? smax(d, -di, p.k) : (d > -di ? d : -di); else d = p.k > 0 ? smin(d, di, p.k) : (d < di ? d : di); }
    return d;
  }
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function shape() { // every shape has the same fields (keeps the hot loops fast)
    return { t: 0, isl: 0, bone: 0, k: 0, sub: false, nz: 0, nf: 0.05, soft: 0.5, bias: 0, col: 0, under: -1, top: -1, ua: 0.85, ta: 0.6, m0: 0.5, m1: 0, m2: 0,
      cx: 0, cy: 0, cz: 0, m: null, ia: 1, ib: 1, ic: 1, hx: 0, hy: 0, hz: 0, rr: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, l2: 1, a2: 1, il2: 1, r1: 1, r2: 1, bcx: 0, bcy: 0, bcz: 0, br: 1, j: null, bj: null, spec: null };
  }
  // ---------- meshing one island (a set of shapes that melt into each other) with surface nets ----------
  const PROF = { grid: 0, cells: 0, refine: 0, faces: 0, attrs: 0 };
  function meshIsland(S, others, cell, aoR, aoK, out) {
    let tq = performance.now(); const lap = k => { const t = performance.now(); PROF[k] += t - tq; tq = t; };
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const p of S) if (!p.sub) { x0 = Math.min(x0, p.bcx - p.br); y0 = Math.min(y0, p.bcy - p.br); z0 = Math.min(z0, p.bcz - p.br); x1 = Math.max(x1, p.bcx + p.br); y1 = Math.max(y1, p.bcy + p.br); z1 = Math.max(z1, p.bcz + p.br); }
    if (x0 > x1) return;
    const pad = cell * 2.5; x0 -= pad; y0 -= pad; z0 -= pad; x1 += pad; y1 += pad; z1 += pad;
    const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell), nz = Math.ceil((z1 - z0) / cell);
    const NX = nx + 1, NXY = NX * (ny + 1), NP = NXY * (nz + 1), val = new Float32Array(NP).fill(1e9), done = new Uint8Array(NP);
    // blocks of 4x4x4 cells, each with the short list of shapes that can reach it
    const BS = 4, bnx = Math.ceil(nx / BS), bny = Math.ceil(ny / BS), bnz = Math.ceil(nz / BS), NB = bnx * bny * bnz, bOff = new Int32Array(NB), bLen = new Int32Array(NB), L = [], hd = BS * cell * 0.87, mg = cell * 2;
    for (let bk = 0; bk < bnz; bk++) for (let bj = 0; bj < bny; bj++) for (let bi = 0; bi < bnx; bi++) {
      const b = bi + bj * bnx + bk * bnx * bny, cx = x0 + (bi + 0.5) * BS * cell, cy = y0 + (bj + 0.5) * BS * cell, cz = z0 + (bk + 0.5) * BS * cell; bOff[b] = L.length;
      for (let s = 0; s < S.length; s++) { const p = S[s], dx = cx - p.bcx, dy = cy - p.bcy, dz = cz - p.bcz; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br < hd + p.k + mg + p.nz) L.push(s); }
      bLen[b] = L.length - bOff[b];
    }
    const LL = Int32Array.from(L), ALL = Int32Array.from(S.map((_, i) => i)), act = new Uint8Array(NB);
    let nzMax = 0; for (const p of S) nzMax = Math.max(nzMax, p.nz);
    const far = hd * 1.5 + cell * 2 + nzMax; // a block whose centre is this far from the surface holds none of it
    for (let bk = 0; bk < bnz; bk++) for (let bj = 0; bj < bny; bj++) for (let bi = 0; bi < bnx; bi++) {
      const b = bi + bj * bnx + bk * bnx * bny, n = bLen[b]; if (!n) continue; const o = bOff[b];
      const i0 = bi * BS, i1 = Math.min(nx, i0 + BS), j0 = bj * BS, j1 = Math.min(ny, j0 + BS), k0 = bk * BS, k1 = Math.min(nz, k0 + BS);
      const fc = field(S, LL, o, n, x0 + (bi + 0.5) * BS * cell, y0 + (bj + 0.5) * BS * cell, z0 + (bk + 0.5) * BS * cell);
      if (Math.abs(fc) > far) { // all air or all solid: give its corners the right sign without working them out
        const fill = fc > 0 ? far : -far;
        for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const id = i + j * NX + k * NXY; if (!done[id]) val[id] = fill; }
        continue;
      }
      act[b] = 1;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const id = i + j * NX + k * NXY; if (done[id]) continue; done[id] = 1; val[id] = field(S, LL, o, n, x0 + i * cell, y0 + j * cell, z0 + k * cell); }
    }
    lap('grid');
    const blk = (x, y, z) => { const bi = Math.floor((x - x0) / (cell * BS)), bj = Math.floor((y - y0) / (cell * BS)), bk = Math.floor((z - z0) / (cell * BS)); return bi < 0 || bj < 0 || bk < 0 || bi >= bnx || bj >= bny || bk >= bnz ? -1 : bi + bj * bnx + bk * bnx * bny; };
    const fAt = (x, y, z) => { const b = blk(x, y, z); return b < 0 ? field(S, ALL, 0, ALL.length, x, y, z) : bLen[b] ? field(S, LL, bOff[b], bLen[b], x, y, z) : 1e9; };
    // one vertex per cell the surface passes through, at the average of its edge crossings
    const NC = nx * ny * nz, cellV = new Int32Array(NC).fill(-1), V = [], co = [0, 1, NX, NX + 1, NXY, NXY + 1, NXY + NX, NXY + NX + 1];
    const ox = [0, 1, 0, 1, 0, 1, 0, 1], oy = [0, 0, 1, 1, 0, 0, 1, 1], oz = [0, 0, 0, 0, 1, 1, 1, 1], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], cv = new Float32Array(8);
    for (let b = 0; b < NB; b++) if (act[b]) {
      const bi = b % bnx, bj = Math.floor(b / bnx) % bny, bk = Math.floor(b / (bnx * bny)), i0 = bi * BS, j0 = bj * BS, k0 = bk * BS, i1 = Math.min(nx, i0 + BS), j1 = Math.min(ny, j0 + BS), k1 = Math.min(nz, k0 + BS);
      for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const id0 = i + j * NX + k * NXY; let mask = 0;
      for (let c = 0; c < 8; c++) { const v = val[id0 + co[c]]; cv[c] = v; if (v < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1], va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); sx += ox[a] + (ox[b] - ox[a]) * t; sy += oy[a] + (oy[b] - oy[a]) * t; sz += oz[a] + (oz[b] - oz[a]) * t; n++; }
      cellV[i + j * nx + k * nx * ny] = V.length / 3; V.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell);
      }
    }
    const nv = V.length / 3; lap('cells'); if (!nv) return;
    // pull each vertex onto the true surface, then take its normal from the field's slope
    const e = cell * 0.5, NRM = new Float32Array(nv * 3), GM = new Float32Array(nv);
    for (let v = 0; v < nv; v++) {
      let x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2];
      { // one Newton step (forward differences are plenty for this)
        const d = fAt(x, y, z), gx = (fAt(x + e, y, z) - d) * 2, gy = (fAt(x, y + e, z) - d) * 2, gz = (fAt(x, y, z + e) - d) * 2, g2 = gx * gx + gy * gy + gz * gz;
        if (g2 > 1e-10) { const s = d * 2 * e / g2, lim = cell * 0.6; let mx = gx * s, my = gy * s, mz = gz * s; const ml = Math.sqrt(mx * mx + my * my + mz * mz); if (ml > lim) { mx *= lim / ml; my *= lim / ml; mz *= lim / ml; } x -= mx; y -= my; z -= mz; }
      }
      const gx = fAt(x + e, y, z) - fAt(x - e, y, z), gy = fAt(x, y + e, z) - fAt(x, y - e, z), gz = fAt(x, y, z + e) - fAt(x, y, z - e), gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      V[v * 3] = x; V[v * 3 + 1] = y; V[v * 3 + 2] = z; NRM[v * 3] = gx / gl; NRM[v * 3 + 1] = gy / gl; NRM[v * 3 + 2] = gz / gl;
      GM[v] = Math.min(1.5, Math.max(0.35, gl / (2 * e))); // how fast the (approximate) field grows here: crease shading is measured against it
    }
    lap('refine');
    // faces: a quad across every grid edge the surface crosses, wound so it faces out
    const base = out.pos.length / 3, ci = (i, j, k) => cellV[i + j * nx + k * nx * ny], IDX = out.idx;
    const d2 = (a, b) => { const dx = V[a * 3] - V[b * 3], dy = V[a * 3 + 1] - V[b * 3 + 1], dz = V[a * 3 + 2] - V[b * 3 + 2]; return dx * dx + dy * dy + dz * dz; };
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) { const t = b; b = d; d = t; }
      if (d2(a, c) < d2(b, d)) IDX.push(base + a, base + b, base + c, base + a, base + c, base + d); else IDX.push(base + a, base + b, base + d, base + b, base + c, base + d);
    };
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const id = i + j * NX + k * NXY, ins = val[id] < 0;
      if (i < nx && j > 0 && j < ny && k > 0 && k < nz && ins !== (val[id + 1] < 0)) quad(ci(i, j - 1, k - 1), ci(i, j, k - 1), ci(i, j, k), ci(i, j - 1, k), !ins);
      if (j < ny && i > 0 && i < nx && k > 0 && k < nz && ins !== (val[id + NX] < 0)) quad(ci(i - 1, j, k - 1), ci(i, j, k - 1), ci(i, j, k), ci(i - 1, j, k), ins);
      if (k < nz && i > 0 && i < nx && j > 0 && j < ny && ins !== (val[id + NXY] < 0)) quad(ci(i - 1, j - 1, k), ci(i, j - 1, k), ci(i, j, k), ci(i - 1, j, k), !ins);
    }
    lap('faces');
    // per vertex: palette blend, material hints, bone weights, crease shading
    const D = new Float32Array(S.length), bI = new Int32Array(16), bD = new Float32Array(16), tI = new Int32Array(4), tW = new Float32Array(4), pal = new Float32Array(5);
    // other pieces only shade this one where they are close to it
    const OTH = others.filter(p => p.bcx + p.br > x0 - aoR && p.bcx - p.br < x1 + aoR && p.bcy + p.br > y0 - aoR && p.bcy - p.br < y1 + aoR && p.bcz + p.br > z0 - aoR && p.bcz - p.br < z1 + aoR), ON = new Int32Array(OTH.length);
    for (let v = 0; v < nv; v++) {
      const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], nxv = NRM[v * 3], nyv = NRM[v * 3 + 1], nzv = NRM[v * 3 + 2], b = blk(x, y, z);
      const Lr = b >= 0 && bLen[b] ? LL : ALL, o = b >= 0 && bLen[b] ? bOff[b] : 0, n = b >= 0 && bLen[b] ? bLen[b] : ALL.length;
      let dmin = 1e9, near = S[Lr[o]];
      for (let q = 0; q < n; q++) { const p = S[Lr[o + q]]; let di = dOne(p, x, y, z); if (p.sub) di = Math.abs(di); D[q] = di; if (di < dmin) { dmin = di; near = p; } }
      const up = sstep(0.2, -0.6, nyv), tp = sstep(0.35, 0.95, nyv); pal.fill(0); let ws = 0, m0 = 0, m1 = 0, m2 = 0, nb = 0;
      for (let q = 0; q < n; q++) {
        const p = S[Lr[o + q]], di = D[q], sc = Math.max(cell * 0.7, p.k * 0.3 + 1e-6), w = Math.exp(-(di - dmin) / sc); if (w < 2e-3) continue;
        let bw = 1; if (p.under >= 0) { const u = up * p.ua; pal[p.under] += w * u; bw -= u; } if (p.top >= 0) { const t = tp * p.ta; pal[p.top] += w * t; bw -= t; }
        pal[p.col] += w * Math.max(0, bw); m0 += w * p.m0; m1 += w * p.m1; m2 += w * p.m2; ws += w;
      }
      for (let q = 0; q < n; q++) { const p = S[Lr[o + q]], dd = D[q] + p.bias; let f = -1; for (let t = 0; t < nb; t++) if (bI[t] === p.bone) { f = t; break; } if (f < 0) { if (nb < 16) { bI[nb] = p.bone; bD[nb] = dd; nb++; } } else if (dd < bD[f]) bD[f] = dd; }
      let bmin = 1e9; for (let t = 0; t < nb; t++) bmin = Math.min(bmin, bD[t]);
      const sw = Math.max(cell * 0.8, near.k * near.soft);
      for (let t = 0; t < nb; t++) bD[t] = Math.exp(-(bD[t] - bmin) / sw);
      let tw = 0; tI.fill(0); tW.fill(0);
      for (let r = 0; r < 4 && r < nb; r++) { let best = -1; for (let t = 0; t < nb; t++) if (bD[t] >= 0 && (best < 0 || bD[t] > bD[best])) best = t; tI[r] = bI[best]; tW[r] = bD[best]; tw += bD[best]; bD[best] = -1; }
      let occ = 0;
      const gm = GM[v]; let no = 0;
      for (let q = 0; q < OTH.length; q++) { const p = OTH[q], dx = x - p.bcx, dy = y - p.bcy, dz = z - p.bcz; if (dx * dx + dy * dy + dz * dz < (aoR + p.br) * (aoR + p.br)) ON[no++] = q; }
      for (let s = 1; s <= 5; s++) { const h = aoR * s / 5, px = x + nxv * h, py = y + nyv * h, pz = z + nzv * h; let d = fAt(px, py, pz) / gm; for (let q = 0; q < no; q++) { const dd = dOne(OTH[ON[q]], px, py, pz); if (dd < d) d = dd; } occ += Math.max(0, h - d) / aoR * (1.15 - s * 0.15); }
      out.pos.push(x, y, z); out.nor.push(nxv, nyv, nzv);
      const is = 1 / (ws || 1); out.pal.push(pal[0] * is, pal[1] * is, pal[2] * is, pal[3] * is); out.mat.push(m0 * is, m1 * is, m2 * is, Math.max(0.3, 1 - occ * aoK));
      for (let t = 0; t < 4; t++) { const w = tW[t] / (tw || 1); out.si.push(tI[t]); out.sw.push(w > 0.01 ? w : 0); }
    }
    lap('attrs');
  }
  // ---------- a body under construction ----------
  const CACHE = new Map(), _M = new THREE.Matrix4(), _L = new THREE.Matrix4(), _R = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  class Body {
    // root: the model's root group. o.cell: grid size in model units (smaller = finer); o.key: cache key (same key = same shape)
    constructor(root, o = {}) { this.root = root; this.S = []; this.joints = []; this.cell = (o.cell || 6) * (R3 && R3.potato ? 1.45 : 1); this.key = o.key || null; this.ao = o.ao || 40; this.aoK = o.aoK ?? 1.1; }
    bone(j) { let i = this.joints.indexOf(j); if (i < 0) { i = this.joints.length; this.joints.push(j); } return i; }
    opt(p, o) { // shared options: k blend radius, col/under/top palette slots, mat [scale size, glow, shimmer], isl island, sub carve, bone, noise
      p.k = o.k ?? 12; p.col = o.col ?? 0; p.under = o.under ?? -1; p.top = o.top ?? -1; p.ua = o.ua ?? 0.85; p.ta = o.ta ?? 0.6; p.isl = o.isl ?? 0; p.sub = !!o.sub; p.soft = o.soft ?? 0.5; p.bias = o.bias ?? 0;
      const m = o.mat || [0.5, 0, 0]; p.m0 = m[0]; p.m1 = m[1] || 0; p.m2 = m[2] || 0; p.nz = o.nz || 0; p.nf = o.nf || 0.05; p.bj = o.bone || null; return p;
    }
    // ellipsoid at c (joint space), radii r [x, y, z], rotation o.rot [x, y, z]
    ell(j, c, r, o = {}) { const p = this.opt(shape(), o); p.t = 0; p.j = j; p.spec = { c, r, rot: o.rot }; this.S.push(p); return this; }
    // tapered capsule from a (radius ra) to b (radius rb)
    cap(j, a, b, ra, rb, o = {}) { const p = this.opt(shape(), o); p.t = 1; p.j = j; p.spec = { a, b, ra, rb }; this.S.push(p); return this; }
    // rounded box at c with half sizes h, corner radius r
    box(j, c, h, r, o = {}) { const p = this.opt(shape(), o); p.t = 2; p.j = j; p.spec = { c, h, r, rot: o.rot }; this.S.push(p); return this; }
    // capsules along a joint chain (see Chain): radii come from the chain's rest points
    chain(C, o = {}) { const P = C.restPts, n = P.length; for (let i = 0; i < n - 1; i++) this.cap(this.root, P[i], P[i + 1], P[i][3], P[i + 1][3], Object.assign({ k: Math.min(P[i][3], P[i + 1][3]) * 0.7 }, o, { bone: C.js[i] })); const z = P[n - 1]; this.ell(this.root, z, [z[3], z[3], z[3]], Object.assign({ k: z[3] * 0.6 }, o, { bone: C.js[n - 1] })); return this; }
    resolve() { // joint-space shapes -> model space, at the pose the joints have right now (the bind pose)
      this.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
      for (const p of this.S) {
        _M.multiplyMatrices(inv, p.j.matrixWorld); p.bone = this.bone(p.bj || p.j); const s = p.spec;
        if (p.t === 1) {
          _a.fromArray(s.a).applyMatrix4(_M); _b.fromArray(s.b).applyMatrix4(_M); _M.decompose(_p, _q, _s); const sc = (Math.abs(_s.x) + Math.abs(_s.y) + Math.abs(_s.z)) / 3;
          const r1 = s.ra * sc, r2 = s.rb * sc, bx = _b.x - _a.x, by = _b.y - _a.y, bz = _b.z - _a.z, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2;
          if (l2 - rr * rr <= 1e-6) { p.t = 0; const big = r1 > r2; p.cx = big ? _a.x : _b.x; p.cy = big ? _a.y : _b.y; p.cz = big ? _a.z : _b.z; p.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; const r = Math.max(r1, r2); p.ia = p.ib = p.ic = 1 / r; p.r1 = r; p.bcx = p.cx; p.bcy = p.cy; p.bcz = p.cz; p.br = r; continue; }
          p.ax = _a.x; p.ay = _a.y; p.az = _a.z; p.bx = bx; p.by = by; p.bz = bz; p.l2 = l2; p.rr = rr; p.a2 = l2 - rr * rr; p.il2 = 1 / l2; p.r1 = r1; p.r2 = r2;
          p.bcx = (_a.x + _b.x) / 2; p.bcy = (_a.y + _b.y) / 2; p.bcz = (_a.z + _b.z) / 2; p.br = Math.sqrt(l2) / 2 + Math.max(r1, r2);
        } else {
          const rot = s.rot || [0, 0, 0]; _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e); _L.compose(_p.fromArray(s.c), _q, _s.set(1, 1, 1)); _R.multiplyMatrices(_M, _L); _R.decompose(_p, _q, _s);
          const e = new THREE.Matrix4().makeRotationFromQuaternion(_q).elements; p.m = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]; p.cx = _p.x; p.cy = _p.y; p.cz = _p.z; p.bcx = _p.x; p.bcy = _p.y; p.bcz = _p.z;
          if (p.t === 0) { const rx = s.r[0] * Math.abs(_s.x), ry = s.r[1] * Math.abs(_s.y), rz = s.r[2] * Math.abs(_s.z); p.ia = 1 / rx; p.ib = 1 / ry; p.ic = 1 / rz; p.r1 = Math.min(rx, ry, rz); p.br = Math.max(rx, ry, rz); }
          else { const sc = (Math.abs(_s.x) + Math.abs(_s.y) + Math.abs(_s.z)) / 3, r = s.r * sc; p.rr = r; p.hx = Math.max(0.01, s.h[0] * Math.abs(_s.x) - r); p.hy = Math.max(0.01, s.h[1] * Math.abs(_s.y) - r); p.hz = Math.max(0.01, s.h[2] * Math.abs(_s.z) - r); p.br = Math.sqrt(p.hx * p.hx + p.hy * p.hy + p.hz * p.hz) + r; }
        }
      }
    }
    geometry() {
      const t0 = performance.now(), key = this.key && (this.key + '|' + this.cell.toFixed(2) + '|' + this.S.length);
      this.resolve(); if (key && CACHE.has(key)) return CACHE.get(key);
      const isl = new Map(); for (const p of this.S) { if (!isl.has(p.isl)) isl.set(p.isl, []); isl.get(p.isl).push(p); }
      const out = { pos: [], nor: [], pal: [], mat: [], si: [], sw: [], idx: [] };
      for (const [id, S] of isl) { const others = this.S.filter(p => p.isl !== id && !p.sub); meshIsland(S, others, this.cell, this.ao, this.aoK, out); }
      const g = new THREE.BufferGeometry(), nv = out.pos.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
      g.setAttribute('aPal', new THREE.Float32BufferAttribute(out.pal, 4)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(out.mat, 4));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4));
      g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(out.idx, 1) : new THREE.Uint16BufferAttribute(out.idx, 1)); g.computeBoundingSphere();
      FLESH.stats = { key, verts: nv, tris: out.idx.length / 3, ms: Math.round(performance.now() - t0) };
      if (key) CACHE.set(key, g); return g;
    }
    // melt, mesh and skin everything added so far: one SkinnedMesh on the root, a bone glued inside every joint used
    build(mat) {
      const g = this.geometry(), bones = this.joints.map(j => { const b = new THREE.Bone(); j.add(b); return b; });
      const sm = new THREE.SkinnedMesh(g, mat); sm.frustumCulled = false; sm.castShadow = sm.receiveShadow = true; sm.userData.flesh = true; this.root.add(sm);
      this.root.updateMatrixWorld(true); sm.bind(new THREE.Skeleton(bones), sm.matrixWorld); return sm;
    }
  }
  // ---------- joint chains for tails, necks, tentacles and long bodies ----------
  // The joints sit on the model root and are re-placed every frame from points along the body; each joint's x axis runs
  // along the body toward the next point, and length / thickness changes stretch the skin with it.
  class Chain {
    constructor(parent, n, up) { this.n = n; this.js = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(); parent.add(g); this.js.push(g); } this.up = up || new THREE.Vector3(0, 1, 0); this.restPts = null; this.cur = []; this._T = new THREE.Vector3(); this._N = new THREE.Vector3(); this._B = new THREE.Vector3(); this._m = new THREE.Matrix4(); }
    pose(P) { // P: n points [x, y, z, r] in the parent's space
      const n = this.n, T = this._T, N = this._N, B = this._B, m = this._m, rest = this.restPts;
      for (let i = 0; i < n; i++) {
        const p = P[i], a = i < n - 1 ? p : P[i - 1], b = i < n - 1 ? P[i + 1] : p; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = T.length() || 1e-3; T.divideScalar(len);
        if (i === 0) N.copy(this.up); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.set(T.y, -T.x, 0.3); N.normalize(); B.crossVectors(T, N);
        const g = this.js[i]; m.makeBasis(T, N, B); g.quaternion.setFromRotationMatrix(m); g.position.set(p[0], p[1], p[2]);
        if (rest) { const rr = rest[i][3] || 1, rl = rest[i][4] || len; g.scale.set(len / rl, p[3] / rr, p[3] / rr); } else g.scale.set(1, 1, 1);
        this.cur[i] = p;
      }
      if (!rest) this.restPts = P.map((p, i) => { const a = i < n - 1 ? p : P[i - 1], b = i < n - 1 ? P[i + 1] : p; return [p[0], p[1], p[2], p[3], Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-3]; });
      return this;
    }
    at(i) { return this.cur[Math.max(0, Math.min(this.n - 1, i))]; }
  }
  // Catmull-Rom points along control points [x, y, z, r] (n samples, evenly spaced in the curve parameter)
  function spline(ctrl, n, out = []) {
    const L = ctrl.length - 1;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * L, k = Math.min(L - 1, Math.floor(t)), u = t - k, a = ctrl[Math.max(0, k - 1)], b = ctrl[k], c = ctrl[k + 1], d = ctrl[Math.min(L, k + 2)], u2 = u * u, u3 = u2 * u, o = out[i] || (out[i] = [0, 0, 0, 0]);
      for (let j = 0; j < 3; j++) o[j] = 0.5 * ((2 * b[j]) + (-a[j] + c[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * u3);
      o[3] = b[3] + (c[3] - b[3]) * u;
    }
    out.length = n; return out;
  }
  // ---------- rigid detail: curved horns, claws, talons, teeth and spines ----------
  // grows along +y from the origin and curls toward +x by `bend` radians in total; o.flat squashes it into a blade (z)
  function horn(len, r0, bend = 0.5, o = {}) {
    const seg = o.seg || 9, rs = o.rs || 8, fl = o.flat || 1, tip = o.tip ?? 0.04, pw = o.pow ?? 1, pts = [], fr = [];
    let x = 0, y = 0, a = 0; const dl = len / seg;
    for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push([x, y, Math.max(tip * r0, r0 * Math.pow(1 - t, pw))]); fr.push(a); a = bend * (i + 0.5) / seg; x += Math.sin(a) * dl; y += Math.cos(a) * dl; }
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= seg; i++) { const px = pts[i][0], py = pts[i][1], r = pts[i][2], an = fr[i], tx = Math.sin(an), ty = Math.cos(an);
      for (let k = 0; k < rs; k++) { const t = k / rs * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = ty * c, ny = -tx * c; pos.push(px + nx * r, py + ny * r, s * r * fl); const nl = Math.hypot(nx, ny, s / fl) || 1; nor.push(nx / nl, ny / nl, s / fl / nl); } }
    for (let i = 0; i < seg; i++) for (let k = 0; k < rs; k++) { const a0 = i * rs + k, b0 = i * rs + (k + 1) % rs, c0 = a0 + rs, d0 = b0 + rs; idx.push(a0, c0, b0, b0, c0, d0); }
    const last = pts[seg], tipI = pos.length / 3; pos.push(last[0] + Math.sin(bend) * last[2] * 1.5, last[1] + Math.cos(bend) * last[2] * 1.5, 0); nor.push(Math.sin(bend), Math.cos(bend), 0);
    for (let k = 0; k < rs; k++) idx.push(seg * rs + k, tipI, seg * rs + (k + 1) % rs);
    const baseI = pos.length / 3; pos.push(0, -r0 * 0.3, 0); nor.push(0, -1, 0); for (let k = 0; k < rs; k++) idx.push(k, (k + 1) % rs, baseI);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  // a static tube through points [[x, y, z, r], ...] (barbels, whiskers, cables, gill rakers)
  function tube(pts, rs = 6, n = 0) {
    const P = n ? spline(pts, n) : pts, pos = [], nor = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(0, 1, 0), B = new THREE.Vector3();
    for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-6) N.set(0, 0, 1); N.normalize(); B.crossVectors(T, N);
      for (let k = 0; k < rs; k++) { const t = k / rs * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = P[i][3]; pos.push(P[i][0] + (N.x * c + B.x * s) * r, P[i][1] + (N.y * c + B.y * s) * r, P[i][2] + (N.z * c + B.z * s) * r); nor.push(N.x * c + B.x * s, N.y * c + B.y * s, N.z * c + B.z * s); } }
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < rs; k++) { const a = i * rs + k, b = i * rs + (k + 1) % rs; idx.push(a, b, a + rs, b, b + rs, a + rs); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  // ---------- the hide: palette blend, small scales on faces and bellies, plates on backs, wet creases, glowing veins ----------
  const PARS = 'uniform vec3 uPal[5]; uniform float uHeat; uniform vec3 uVein; uniform float uVeinAmt; uniform float uTime; varying vec4 vPal; varying vec4 vMat;';
  const TRI = `varying vec3 vOP; varying vec3 vON; uniform sampler2D uTex; uniform float uTS, uBump, uWet, uRim, uScl; uniform vec3 uSSS;
    vec4 triT(vec3 p, vec3 n) { n = normalize(n); vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5); p *= uTS;
      return texture2D(uTex, p.zy) * w.x + texture2D(uTex, p.xz) * w.y + texture2D(uTex, p.xy) * w.z; }
    vec3 bumpN(vec3 surf, vec3 n, float h, float k) { vec3 dpx = dFdx(surf), dpy = dFdy(surf); vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
      vec2 dh = vec2(dFdx(h), dFdy(h)) * k; vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * n - g); }`;
  function HOOK(sh) {
    Object.assign(sh.uniforms, this.userData.u); const std = sh.fragmentShader.indexOf('#include <normal_fragment_maps>') >= 0;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPal; attribute vec4 aMat; varying vec4 vPal; varying vec4 vMat;' + (std ? ' varying vec3 vOP; varying vec3 vON;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPal = aPal; vMat = aMat;' + (std ? ' vOP = position; vON = normal;' : ''));
    const PAL = 'vec3 pc = uPal[0] * vPal.x + uPal[1] * vPal.y + uPal[2] * vPal.z + uPal[3] * vPal.w + uPal[4] * max(0.0, 1.0 - vPal.x - vPal.y - vPal.z - vPal.w);';
    if (!std) { // potato: palette, creases and glow only
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + PAL + ' diffuseColor.rgb *= pc * vMat.w;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uVein * vMat.y * (uHeat * uHeat * 0.05 + uVeinAmt * 0.07);');
      return;
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + TRI)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${PAL}
        float scz = mix(1.5, 0.6, vMat.x); vec4 tA = triT(vOP * scz, vON); vec4 tB = triT(vOP * scz * 2.6 + vec3(13.0, 7.0, 3.0), vON);
        float tph = tA.r * 0.72 + tB.r * 0.28;
        pc = mix(pc * (1.0 - 0.72 * uScl), pc, smoothstep(0.04, 0.7, tph)) * (0.74 + 0.52 * tA.b); // dark gaps between scales, blotchy tone
        diffuseColor.rgb *= pc * vMat.w;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor, 0.2, uWet * (1.0 - smoothstep(0.08, 0.55, tph))), 0.06, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, tph, uBump * mix(0.55, 1.25, vMat.x));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        if (vMat.z > 0.01) { vec3 ir = 0.5 + 0.5 * cos(6.2832 * (ndv * 1.3 + tA.b * 0.6 + vOP.y * 0.002 + vec3(0.0, 0.33, 0.67)));
          diffuseColor.rgb = mix(diffuseColor.rgb, ir * (0.3 + 0.7 * dot(diffuseColor.rgb, vec3(0.4))), vMat.z * 0.65); metalnessFactor = mix(metalnessFactor, 0.7, vMat.z); roughnessFactor = mix(roughnessFactor, 0.16, vMat.z); }
        float vein = max(smoothstep(0.7, 0.96, tA.g), smoothstep(0.78, 0.98, tB.g) * 0.55), crack = smoothstep(0.3 + uHeat * 0.07, 0.04, tph);
        float pulse = 0.55 + 0.45 * sin(uTime * 2.6 - vOP.y * 0.02 + vOP.x * 0.013);
        float rimL = pow(1.0 - ndv, 3.0);
        totalEmissiveRadiance += uVein * (vein * (1.0 - 0.5 * smoothstep(0.3, 0.7, tph)) * pulse * uVeinAmt * (0.6 + vMat.y) * (1.0 - 0.7 * vPal.w) + crack * uHeat * vMat.y * (0.65 + 0.35 * pulse) + vMat.y * max(0.0, uHeat - 0.8) * 0.12 + rimL * 0.1);
        totalEmissiveRadiance += uSSS * rimL * uRim;`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= vMat.w * vMat.w;');
  }
  // o: pal [5 colours], glow (vein/crack colour), sss (edge light colour), rough, ts (texture size), bump, scl (scale crevice darkening), wet, rim, heat
  function skinMat(o) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0.04, envMapIntensity: o.env ?? 0.85, skinning: true });
    m.userData.u = { uPal: { value: o.pal.map(c => new THREE.Color(c)) }, uTex: { value: FORGE.skinTex() }, uTS: { value: 1 / (o.ts || 90) }, uBump: { value: o.bump ?? 1.6 }, uScl: { value: o.scl ?? 0.7 },
      uWet: { value: o.wet ?? 0.55 }, uRim: { value: o.rim ?? 0.35 }, uSSS: { value: new THREE.Color(o.sss || '#40100c') }, uVein: { value: new THREE.Color(o.glow || '#000000') }, uVeinAmt: { value: 1 }, uTime: { value: 0 }, uHeat: { value: o.heat ?? 0 } };
    m.userData.lambertHook = true; m.onBeforeCompile = HOOK; m.customProgramCacheKey = () => 'tb-flesh'; m.extensions = { derivatives: true };
    return m;
  }
  FLESH = { Body, Chain, spline, horn, tube, skinMat, cache: CACHE, stats: null, vnoise, prof: PROF };
})();
