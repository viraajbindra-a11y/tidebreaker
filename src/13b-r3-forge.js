// ===================== 13b FORGE: shared 3D modelling kit — baked textures, armour + skin materials, smooth shapes =====================
// Robots and monsters are built from many small shapes, merged per joint and material so they stay cheap to draw.
// Armour and skin detail (panel lines, grime, scratches, scales, glowing veins) comes from baked tileable textures
// projected in each part's own space, so nothing needs hand-made UVs.
var FORGE = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const V3 = THREE.Vector3;
  // ---------- tileable noise for baking ----------
  function lattice(P, seed) { const r = mulberry32(seed), t = new Float32Array(P * P); for (let i = 0; i < t.length; i++) t[i] = r(); return t; }
  function vnoise(t, P, x, y) { // periodic value noise on a P x P lattice
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = t[x0 + y0 * P], b = t[x1 + y0 * P], c = t[x0 + y1 * P], d = t[x1 + y1 * P];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbmTab(P0, oct, seed) { const L = []; for (let i = 0; i < oct; i++) L.push({ P: P0 << i, t: lattice(P0 << i, seed + i * 31) }); return L; }
  function fbm(L, u, v) { let s = 0, a = 0.5, n = 0; for (const o of L) { s += vnoise(o.t, o.P, u * o.P, v * o.P) * a; n += a; a *= 0.5; } return s / n; }
  function toTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = R3 && R3.r ? Math.min(8, R3.r.capabilities.getMaxAnisotropy()) : 1; return t; }
  // ---------- armour panels: R = height (seams are grooves), G = grime (1 clean), B = scratches ----------
  // Many small, uneven plates with thin shallow seams (fine surface detail, never big squares). Plates sit at slightly
  // different heights; some carry rivet rows, vent slots or a little bolted hatch.
  let PANEL = null;
  function panelTex() {
    if (PANEL) return PANEL;
    const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const ch = mk(), cw = mk(), hg = ch.getContext('2d'), wg = cw.getContext('2d'), r = mulberry32(4242), grey = v => { v = Math.round(clamp(v, 0, 255)); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
    hg.fillStyle = grey(200); hg.fillRect(0, 0, S, S); wg.fillStyle = '#000'; wg.fillRect(0, 0, S, S);
    const wrap9 = fn => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy); };
    const rects = [];
    (function split(x, y, w, h, depth) {
      if (depth > 5 || (w < 76 && h < 76) || w < 30 || h < 30 || (depth > 2 && r() < 0.16)) { rects.push([x, y, w, h]); return; }
      const v = w > h * 1.25 ? r() < 0.85 : h > w * 1.25 ? r() < 0.15 : r() < 0.5;
      if (v) { const k = Math.round(w * (0.28 + r() * 0.44)); split(x, y, k, h, depth + 1); split(x + k, y, w - k, h, depth + 1); }
      else { const k = Math.round(h * (0.28 + r() * 0.44)); split(x, y, w, k, depth + 1); split(x, y + k, w, h - k, depth + 1); }
    })(0, 0, S, S, 0);
    for (const [x, y, w, h] of rects) {
      const lift = 200 + (r() - 0.5) * 18, kind = r(), hx = r(), hy = r(), sc = []; for (let k = 0; k < 2; k++) sc.push([r(), r() < 0.5, rand(-16, 16), rand(-4, 4), r() < 0.45]);
      wrap9((ox, oy) => {
        const X = x + ox, Y = y + oy;
        hg.fillStyle = grey(lift); hg.fillRect(X, Y, w, h);
        if (kind < 0.12 && w > 44 && h > 30) { hg.fillStyle = grey(lift - 70); const n = Math.min(6, Math.floor(h / 10)); for (let k = 0; k < n; k++) hg.fillRect(X + w * 0.24, Y + h * 0.24 + k * 5, w * 0.52, 1.6); }
        else if (kind < 0.34) { hg.fillStyle = grey(lift + 36); const n = Math.max(2, Math.floor(w / 16)); for (let k = 0; k < n; k++) { const cx = X + 6 + k * (w - 12) / (n - 1); hg.beginPath(); hg.arc(cx, Y + 5, 1.3, 0, TAU); hg.fill(); if (kind < 0.2) { hg.beginPath(); hg.arc(cx, Y + h - 5, 1.3, 0, TAU); hg.fill(); } } }
        else if (kind < 0.44 && w > 40 && h > 40) { const qw = Math.min(28, w * 0.4), qh = Math.min(22, h * 0.4), px = X + 6 + hx * (w - qw - 12), py = Y + 6 + hy * (h - qh - 12); hg.strokeStyle = grey(lift - 50); hg.lineWidth = 0.9; hg.strokeRect(px + 0.5, py + 0.5, qw, qh); hg.fillStyle = grey(lift + 30); for (const [qx, qy] of [[px + 3, py + 3], [px + qw - 2, py + 3], [px + 3, py + qh - 2], [px + qw - 2, py + qh - 2]]) { hg.beginPath(); hg.arc(qx, qy, 1, 0, TAU); hg.fill(); } }
        hg.strokeStyle = grey(lift - 72); hg.lineWidth = 1.1; hg.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1);
        hg.strokeStyle = grey(lift + 16); hg.lineWidth = 0.8; hg.beginPath(); hg.moveTo(X + 2, Y + h - 2); hg.lineTo(X + 2, Y + 2); hg.lineTo(X + w - 2, Y + 2); hg.stroke(); // a faint raised lip
        wg.strokeStyle = 'rgba(255,255,255,0.5)'; wg.lineWidth = 0.8;
        for (const [u, top, dx, dy, on] of sc) { if (!on) continue; const ex = X + u * w, ey = top ? Y + 2 : Y + h - 2; wg.beginPath(); wg.moveTo(ex, ey); wg.lineTo(ex + dx, ey + dy); wg.stroke(); }
      });
    }
    for (let i = 0; i < 240; i++) { const x = r() * S, y = r() * S, a = r() * TAU, L = 4 + r() * 22, al = 0.2 + r() * 0.4, lw = r() < 0.85 ? 0.8 : 1.4; wrap9((ox, oy) => { wg.strokeStyle = 'rgba(255,255,255,' + al + ')'; wg.lineWidth = lw; wg.beginPath(); wg.moveTo(x + ox, y + oy); wg.lineTo(x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); wg.stroke(); }); }
    const H = hg.getImageData(0, 0, S, S).data, Wd = wg.getImageData(0, 0, S, S).data, out = mk(), og = out.getContext('2d'), img = og.createImageData(S, S), o = img.data;
    const G = fbmTab(4, 5, 77);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, h = H[i] / 255, gr = fbm(G, x / S, y / S), dirt = clamp(1 - Math.pow(clamp((gr - 0.38) * 1.9, 0, 1), 1.6) * 0.5 - (h < 0.62 ? 0.16 : 0), 0, 1);
      o[i] = H[i]; o[i + 1] = Math.round(dirt * 255); o[i + 2] = Wd[i]; o[i + 3] = 255;
    }
    og.putImageData(img, 0, 0); PANEL = toTex(out); return PANEL;
  }
  // ---------- monster skin: R = scale height (crevices low), G = vein network, B = colour variation ----------
  let SKIN = null;
  function skinTex() {
    if (SKIN) return SKIN;
    const S = 512, N = 9, cs = S / N, r = mulberry32(911), px = new Float32Array(N * N), py = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { px[i] = 0.15 + r() * 0.7; py[i] = 0.15 + r() * 0.7; }
    const V1 = fbmTab(3, 4, 5), V2 = fbmTab(5, 3, 15), CV = fbmTab(2, 4, 25);
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), img = g.createImageData(S, S), o = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const gx = x / cs, gy = y / cs, cx = Math.floor(gx), cy = Math.floor(gy); let f1 = 9, f2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const ix = cx + i, iy = cy + j, k = ((ix % N + N) % N) + ((iy % N + N) % N) * N, dx = ix + px[k] - gx, dy = iy + py[k] - gy, d = dx * dx + dy * dy; if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
      f1 = Math.sqrt(f1); f2 = Math.sqrt(f2);
      const u = x / S, v = y / S, crev = clamp((f2 - f1) / 0.16, 0, 1), dome = 1 - f1 * f1 * 0.9, h = Math.pow(crev, 0.7) * (0.45 + 0.55 * dome);
      const w1 = 1 - Math.abs(fbm(V1, u, v) * 2 - 1), w2 = 1 - Math.abs(fbm(V2, u + 0.37, v + 0.11) * 2 - 1), vein = Math.max(Math.pow(w1, 9), Math.pow(w2, 12) * 0.8);
      const i4 = (y * S + x) * 4; o[i4] = Math.round(clamp(h, 0, 1) * 255); o[i4 + 1] = Math.round(clamp(vein, 0, 1) * 255); o[i4 + 2] = Math.round(fbm(CV, u, v) * 255); o[i4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); SKIN = toTex(c); return SKIN;
  }
  // ---------- materials ----------
  const TRI = `varying vec3 vOP; varying vec3 vON; uniform sampler2D uTex; uniform float uTS;
    vec4 triTex(vec3 p, vec3 n) { n = normalize(n); vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5); p *= uTS;
      return texture2D(uTex, p.zy) * w.x + texture2D(uTex, p.xz) * w.y + texture2D(uTex, p.xy) * w.z; }
    vec3 bumpN(vec3 surf, vec3 n, float h, float k) { vec3 dpx = dFdx(surf), dpy = dFdy(surf); vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
      vec2 dh = vec2(dFdx(h), dFdy(h)) * k; vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * n - g); }
    float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  `;
  const VERT = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;\n#ifdef USE_REST\nattribute vec3 aRest;\n#endif')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_REST\nvOP = aRest; vON = normalize(vec3(0.0, aRest.y, aRest.z) + vec3(0.0001));\n#else\nvOP = position; vON = normal;\n#endif');
  const AVERT = s => VERT(s).replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;'); // + world height (armour only)
  function ARMOR_HOOK(sh) { // painted armour: fine seams, rivets, grime, scratches, bright worn metal on sharp edges, a wet sheen low down, battle damage
    Object.assign(sh.uniforms, this.userData.u); sh.vertexShader = AVERT(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TRI + 'uniform float uBump, uWear, uGrime, uDmg, uEdge, uWetY, uWetH, uWet; varying float vWY;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 tpx = triTex(vOP, vON); float tph = tpx.r;
        float burn = smoothstep(0.95 - uDmg * 0.75, 1.05 - uDmg * 0.6, (1.0 - tpx.g) * 0.6 + hash13(floor(vOP * 0.05)) * 0.55);
        float curv = length(fwidth(vNormal)) / max(length(fwidth(vViewPosition)), 1e-3);
        float edge = clamp(smoothstep(0.05, 0.22, curv) * uEdge * (0.4 + 0.6 * smoothstep(0.35, 0.8, tpx.g * 0.75 + tpx.b * 0.6)), 0.0, 1.0) * 0.8 * (1.0 - burn);
        float wet = (1.0 - smoothstep(uWetY, uWetY + uWetH, vWY)) * uWet;
        diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(0.32, 0.74, tph)) * mix(1.0, 0.55 + 0.45 * tpx.g, uGrime) * (1.0 - 0.28 * wet);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.62, 0.64), tpx.b * uWear);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.87, 0.88), edge);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.045, 0.04), burn * 0.85);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (1.0 - tpx.g) * 0.3 * uGrime - tpx.b * uWear * 0.25 + burn * 0.4, 0.04, 1.0); metalnessFactor = mix(metalnessFactor, 0.95, tpx.b * uWear * 0.8);
        metalnessFactor = mix(metalnessFactor, 0.4, edge); roughnessFactor = mix(roughnessFactor, 0.32, edge); roughnessFactor = mix(roughnessFactor, 0.15, wet * 0.7);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, tph, uBump);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * burn * smoothstep(0.35, 0.05, tph) * uDmg * 1.6;');
  }
  function SKIN_HOOK(sh) { // living hide: scales, wet crevices, pulsing glow veins, a soft glowing rim
    Object.assign(sh.uniforms, this.userData.u); sh.vertexShader = VERT(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TRI + 'uniform float uBump, uVeinAmt, uTime, uWet, uRim; uniform vec3 uDark, uVein;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 tpx = triTex(vOP, vON); vec4 tpy = triTex(vOP * 2.6 + vec3(13.0, 7.0, 3.0), vON);
        float tph = tpx.r * 0.72 + tpy.r * 0.28;
        diffuseColor.rgb = mix(uDark, diffuseColor.rgb, smoothstep(0.04, 0.7, tph)) * (0.72 + 0.56 * tpx.b);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor, 0.22, uWet * (1.0 - smoothstep(0.1, 0.5, tph))), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, tph, uBump);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float vein = max(smoothstep(0.7, 0.96, tpx.g), smoothstep(0.78, 0.98, tpy.g) * 0.55) * (1.0 - 0.5 * smoothstep(0.3, 0.7, tph)); // thin glowing cracks, two scales
        float pulse = 0.55 + 0.45 * sin(uTime * 2.6 - vOP.y * 0.02 + vOP.x * 0.013);
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += uVein * (vein * pulse * uVeinAmt + rim * uRim);`);
  }
  function hooked(m, hook, key, u, rest) { m.userData.u = u; m.onBeforeCompile = hook; m.customProgramCacheKey = () => key + (rest ? '-rest' : ''); if (rest) m.defines = { USE_REST: '' }; m.extensions = { derivatives: true }; if (R3 && R3.parkHooks) R3.parkHooks(m); return m; }
  function armor(col, o = {}) {
    const c = new THREE.Color(col), lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; if (lum > 0.62) c.multiplyScalar(0.62 / lum * 0.35 + 0.65); // whites stay white without blowing out
    const m = new THREE.MeshStandardMaterial({ color: c, metalness: o.metal ?? (lum > 0.55 ? 0.2 : 0.32), roughness: o.rough ?? 0.5, envMapIntensity: o.env ?? 1.1 }); // pale paints less metallic so white armour reads white, not grey
    return hooked(m, ARMOR_HOOK, 'tb-armor', { uTex: { value: panelTex() }, uTS: { value: 1 / (o.ts || 230) }, uBump: { value: o.bump ?? 0.7 }, uWear: { value: o.wear ?? 0.5 }, uGrime: { value: o.grime ?? 1 }, uDmg: { value: 0 },
      uEdge: { value: o.edge ?? 1 }, uWet: { value: o.wet ?? 1 }, uWetY: { value: -1e5 }, uWetH: { value: 150 } }); // uWetY/uWetH: world height where the wet sheen starts fading out (set per frame by the owner)
  }
  function skin(col, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color: col, metalness: 0.04, roughness: o.rough ?? 0.6, envMapIntensity: o.env ?? 0.8 });
    return hooked(m, SKIN_HOOK, 'tb-skin', { uTex: { value: skinTex() }, uTS: { value: 1 / (o.ts || 120) }, uBump: { value: o.bump ?? 2.4 }, uDark: { value: new THREE.Color(o.dark || '#000000') }, uVein: { value: new THREE.Color(o.glow || '#000000') }, uVeinAmt: { value: o.vein ?? 1 }, uTime: { value: 0 }, uWet: { value: o.wet ?? 0.6 }, uRim: { value: o.rim ?? 0.12 } }, o.rest);
  }
  const metal = (col, rough = 0.36, metalness = 0.85) => new THREE.MeshStandardMaterial({ color: col, metalness, roughness: rough, envMapIntensity: 1.25 });
  const glow = col => new THREE.MeshBasicMaterial({ color: col });
  // ---------- environment reflections (so metal looks like metal) ----------
  const envCache = new Map(); let pmrem = null;
  const ENV_LOOKS = {
    night: { top: '#0a1424', mid: '#4a5f80', bot: '#0b1118', cards: [['#cfe0ff', 5, -18, 30, -36, 12, 12], ['#ffd8a0', 2.2, 40, 6, -10, 30, 4], ['#7fd8ff', 2, -40, 4, 10, 40, 3], ['#ff5a8a', 1.6, 10, 3, 42, 24, 3], ['#ffffff', 2.4, 0, 46, 0, 26, 8]] },
    dusk: { top: '#2a3c6a', mid: '#e8a070', bot: '#1a1418', cards: [['#ffe0b0', 7, -8, 6, -46, 16, 10], ['#ffb070', 2, 40, 4, 10, 30, 4], ['#ffffff', 1.6, 0, 46, 0, 26, 8]] },
    rift: { top: '#140a24', mid: '#5a3070', bot: '#08060e', cards: [['#ff70b0', 4, 22, 4, -40, 30, 8], ['#8fb0ff', 2.4, -38, 20, 10, 16, 16], ['#ffffff', 2, 0, 46, 0, 26, 8]] },
    day: { top: '#3a6ab0', mid: '#c4d8ec', bot: '#26323e', cards: [['#fff4d8', 9, 28, 40, -24, 14, 14], ['#ffffff', 2.2, 0, 46, 0, 26, 8], ['#9cc4e6', 1.6, -40, 10, 10, 40, 10]] },
    room: { top: '#080d16', mid: '#1a2636', bot: '#06090e', cards: [['#eaf4ff', 1.3, 0, 44, 0, 40, 5], ['#3ad7ff', 1.4, 0, 6, -46, 60, 2], ['#ffc83a', 1.1, 0, 14, -46, 60, 1.5], ['#cfe0ff', 1.2, 30, 20, 30, 12, 20]] },
  };
  function envMap(kind) {
    if (envCache.has(kind)) return envCache.get(kind);
    if (!pmrem) pmrem = new THREE.PMREMGenerator(R3.r);
    const sc = new THREE.Scene(), E = ENV_LOOKS[kind] || ENV_LOOKS.night;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(E.top) }, uMid: { value: new THREE.Color(E.mid) }, uBot: { value: new THREE.Color(E.bot) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uTop, uMid, uBot; varying vec3 vD; void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(uMid, uTop, pow(y, 0.6)) : mix(uMid, uBot, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}' }));
    sc.add(sky);
    for (const [col, k, x, y, z, w, h] of E.cards) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); }
    const rt = pmrem.fromScene(sc, 0.035, 0.1, 100);
    envCache.set(kind, rt.texture); return rt.texture;
  }
  // ---------- shapes ----------
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3();
  function rbox(w, h, d, r = 0, s = 1) { // rounded/chamfered box (s = segments per bevel: 1 = crisp chamfer)
    r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
    if (r <= 0.5) return new THREE.BoxGeometry(w, h, d);
    const n = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nr = g.attributes.normal, hh = [w / 2 - r, h / 2 - r, d / 2 - r], m = 0.5 / n, v = [0, 0, 0], c = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
      for (let k = 0; k < 3; k++) { const t = Math.abs(v[k]), sg = Math.sign(v[k]); v[k] = t <= m + 1e-6 ? (v[k] / m) * hh[k] : sg * (hh[k] + (t - m) / (0.5 - m) * r); c[k] = clamp(v[k], -hh[k], hh[k]); }
      let dx = v[0] - c[0], dy = v[1] - c[1], dz = v[2] - c[2]; const L = Math.hypot(dx, dy, dz);
      if (L > 1e-6) { dx /= L; dy /= L; dz /= L; p.setXYZ(i, c[0] + dx * r, c[1] + dy * r, c[2] + dz * r); nr.setXYZ(i, dx, dy, dz); } else p.setXYZ(i, v[0], v[1], v[2]);
    }
    return g;
  }
  const lathe = (prof, seg = 18) => { const p = prof[0][1] > prof[prof.length - 1][1] ? prof.slice().reverse() : prof; return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(Math.max(0.01, q[0]), q[1])), seg); }; // profile runs bottom -> top so faces point out
  const cyl = (r0, r1, h, seg = 16, open = false) => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); // r0 = bottom
  const sph = (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
  const dome = (r, ws = 24, hs = 10) => new THREE.SphereGeometry(r, ws, hs, 0, TAU, 0, Math.PI / 2); // upper half, open underneath
  const torus = (R, t, rs = 8, ts = 24, arc = TAU) => new THREE.TorusGeometry(R, t, rs, ts, arc);
  const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
  function prism(pts, depth, bevel = 2) { // 2D outline (x right, y up) extruded along z, centred
    const s = new THREE.Shape(); s.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -depth / 2); return g;
  }
  // hard-surface armour plates: crisp chamfered slabs cut from an outline seen from the side, the front or above
  const sideplate = (pts, depth, bevel = 2) => prism(pts, depth, bevel); // outline in x-y, thickness along z
  const frontplate = (pts, depth, bevel = 2) => prism(pts, depth, bevel).rotateY(-Math.PI / 2); // outline in z-y, thickness along x
  const topplate = (pts, depth, bevel = 2) => prism(pts, depth, bevel).rotateX(Math.PI / 2); // outline in x-z, thickness along y
  function flat(g) { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); n.computeVertexNormals(); return n; } // faceted shading
  const facet = (prof, seg = 8) => flat(lathe(prof, seg)); // octagonal armour shell
  function decalPlane(w, h, col, row) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, col * 0.5 + uv.getX(i) * 0.5, 0.5 - row * 0.5 + uv.getY(i) * 0.5); return g; } // one cell of a 2x2 decal sheet
  function lumpy(g, amp, freq, seed = 1) { // organic wobble for spheres etc.
    const p = g.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const L = v.length() || 1, n = Math.sin(v.x * freq + seed) * Math.sin(v.y * freq * 1.3 + seed * 2.1) * Math.sin(v.z * freq * 0.9 + seed * 0.7); v.multiplyScalar(1 + n * amp / L); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  }
  // ---------- Kit: collects shapes per material slot, then merges them into one mesh per slot ----------
  class Kit {
    constructor() { this.slots = new Map(); }
    add(geo, slot, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); _m4.compose(_p, _q, _s); g.applyMatrix4(_m4);
      if (sx * sy * sz < 0) { const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (const arr of [a, b]) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; } }
      if (!this.slots.has(slot)) this.slots.set(slot, []); this.slots.get(slot).push(g); return this;
    }
    // a true mirror image across the centre line (z -> -z), so lopsided outlines flip too
    mirror(geo, slot, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.add(geo, slot, x, y, z, rx, ry, rz, sx, sy, sz); return this.add(geo, slot, x, y, -z, -rx, -ry, rz, sx, sy, -sz); }
    into(group) { for (const [slot, list] of this.slots) { const m = new THREE.Mesh(merge(list, slot.startsWith('decal')), null); m.userData.slot = slot; group.add(m); } this.slots.clear(); return group; }
  }
  function merge(list, uv) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tex = uv ? new Float32Array(n * 2) : null; let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (tex && g.attributes.uv) tex.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (tex) out.setAttribute('uv', new THREE.BufferAttribute(tex, 2)); out.computeBoundingSphere(); return out;
  }
  // ---------- Tube: a smooth bendable body/tail/tentacle rebuilt from spine points every frame ----------
  class Tube {
    constructor(rings, seg = 14) {
      this.n = rings; this.seg = seg; const vc = rings * seg + 2;
      const g = this.geo = new THREE.BufferGeometry();
      this.pos = new Float32Array(vc * 3); this.nor = new Float32Array(vc * 3); this.rest = new Float32Array(vc * 3);
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('aRest', new THREE.BufferAttribute(this.rest, 3));
      const idx = []; for (let i = 0; i < rings - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
      const s0 = rings * seg, s1 = s0 + 1; for (let k = 0; k < seg; k++) { idx.push(s0, (k + 1) % seg, k); const a = (rings - 1) * seg; idx.push(s1, a + k, a + (k + 1) % seg); }
      g.setIndex(idx); this.pts = []; for (let i = 0; i < rings; i++) this.pts.push([0, 0, 0, 1, 1]);
      this.T = new V3(); this.N = new V3(); this.B = new V3(); this.tmp = new V3();
    }
    // ctrl: [[x, y, z, r, (flatten)], ...] control points, Catmull-Rom smoothed onto the rings
    set(ctrl, up) {
      const P = this.pts, n = this.n, L = ctrl.length - 1;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) * L, k = Math.min(L - 1, Math.floor(t)), u = t - k, a = ctrl[Math.max(0, k - 1)], b = ctrl[k], c = ctrl[k + 1], d = ctrl[Math.min(L, k + 2)], u2 = u * u, u3 = u2 * u;
        for (let j = 0; j < 3; j++) P[i][j] = 0.5 * ((2 * b[j]) + (-a[j] + c[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * u3);
        P[i][3] = b[3] + (c[3] - b[3]) * u; P[i][4] = (b[4] || 1) + ((c[4] || 1) - (b[4] || 1)) * u;
      }
      const T = this.T, N = this.N, B = this.B, pos = this.pos, nor = this.nor, rest = this.rest, seg = this.seg; let len = 0;
      for (let i = 0; i < n; i++) {
        const p = P[i], q = P[Math.min(n - 1, i + 1)], o = P[Math.max(0, i - 1)];
        T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); if (i > 0) len += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
        if (i === 0) { N.copy(up || this.tmp.set(0, 1, 0)); if (Math.abs(N.dot(T)) > 0.95) N.set(0, 0, 1); }
        N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
        const r = p[3], fl = p[4];
        for (let k = 0; k < seg; k++) {
          const a = k / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), j = (i * seg + k) * 3;
          const ny = ca * r * fl, nz = sa * r; // fl < 1 squashes top/bottom
          pos[j] = p[0] + N.x * ny + B.x * nz; pos[j + 1] = p[1] + N.y * ny + B.y * nz; pos[j + 2] = p[2] + N.z * ny + B.z * nz;
          const mx = ca / Math.max(0.2, fl), mz = sa, ml = Math.hypot(mx, mz); nor[j] = (N.x * mx + B.x * mz) / ml; nor[j + 1] = (N.y * mx + B.y * mz) / ml; nor[j + 2] = (N.z * mx + B.z * mz) / ml;
          if (!this.restDone) { rest[j] = len; rest[j + 1] = ca * r * fl; rest[j + 2] = sa * r; }
        }
      }
      const e0 = n * seg * 3, e1 = e0 + 3, A = P[0], Z = P[n - 1], Ta = this.tmp.set(P[1][0] - A[0], P[1][1] - A[1], P[1][2] - A[2]).normalize();
      pos[e0] = A[0] - Ta.x * A[3] * 0.5; pos[e0 + 1] = A[1] - Ta.y * A[3] * 0.5; pos[e0 + 2] = A[2] - Ta.z * A[3] * 0.5; nor[e0] = -Ta.x; nor[e0 + 1] = -Ta.y; nor[e0 + 2] = -Ta.z;
      pos[e1] = Z[0] + T.x * Z[3] * 0.6; pos[e1 + 1] = Z[1] + T.y * Z[3] * 0.6; pos[e1 + 2] = Z[2] + T.z * Z[3] * 0.6; nor[e1] = T.x; nor[e1 + 1] = T.y; nor[e1 + 2] = T.z;
      if (!this.restDone) { this.restDone = true; rest[e0] = -A[3]; rest[e1] = len + Z[3]; this.geo.attributes.aRest.needsUpdate = true; }
      this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.geo.computeBoundingSphere();
      this.len = len; return this;
    }
    at(i) { return this.pts[Math.max(0, Math.min(this.n - 1, i))]; } // smoothed ring centre [x, y, z, r]
  }
  FORGE = { panelTex, skinTex, armor, skin, metal, glow, envMap, rbox, lathe, cyl, sph, dome, torus, cone, prism, sideplate, frontplate, topplate, flat, facet, decalPlane, lumpy, Kit, Tube, merge };
})();
