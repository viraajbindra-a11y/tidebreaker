// ===================== 13c R3 CITY: real 3D buildings — glass, concrete, lit windows, rooftops =====================
// Every tower in the skyline and the city sandbox is one instance of a box drawn by a single material whose shader
// paints the facade itself: window grids by style (glass tower, office ribbons, apartments, old brick), lit windows
// that slowly switch on and off at night, reflective glass, lobby lights, scorch marks and rubble when smashed.
var R3C = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const U = { uTime: { value: 0 }, uNight: { value: 1 } }; // shared by every building material
  const PAL = ['#8a8f98', '#9a948a', '#3a4a5a', '#7a5444', '#c4c8cc', '#2f5560', '#b5a68a', '#4a4d55', '#6b7480', '#8c6f5c'];
  function mat(o = {}) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1, envMapIntensity: o.env ?? 0.9 }); m.extensions = { derivatives: true }; m.userData.lambertHook = true; // the facade painter works with potato lighting too
    const uFog = { value: o.fog ?? 1 };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { uFogMul: uFog });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aB; attribute vec3 aTint; varying vec3 vLoc; varying vec3 vNo; varying vec4 vB; varying vec3 vTint; varying vec3 vSz;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vSz = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          #else
            vSz = vec3(1.0);
          #endif
          vLoc = position * vSz; vNo = normal; vB = aB; vTint = aTint;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uTime, uNight, uFogMul; varying vec3 vLoc; varying vec3 vNo; varying vec4 vB; varying vec3 vTint; varying vec3 vSz;
          float bh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float st = vB.x, seed = vB.y, litR = vB.z, dmg = vB.w, roof = step(0.5, abs(vNo.y)), rubble = step(0.97, dmg);
          float fx = step(0.5, abs(vNo.x)), u = mix(vLoc.x + vSz.x * 0.5, vLoc.z + vSz.z * 0.5, fx), y = vLoc.y, faceId = fx * 2.0 + step(0.0, vNo.x + vNo.z);
          vec2 cell = st < 0.5 ? vec2(13.0, 19.0) : st < 1.5 ? vec2(20.0, 21.0) : st < 2.5 ? vec2(15.0, 17.0) : vec2(19.0, 24.0);
          vec2 g = vec2(u, y) / cell, id = floor(g), fr = fract(g);
          vec4 wb = st < 0.5 ? vec4(0.07, 0.93, 0.07, 0.93) : st < 1.5 ? vec4(0.0, 1.0, 0.32, 0.86) : st < 2.5 ? vec4(0.2, 0.8, 0.24, 0.78) : vec4(0.24, 0.76, 0.2, 0.8);
          float win = step(wb.x, fr.x) * step(fr.x, wb.y) * step(wb.z, fr.y) * step(fr.y, wb.w);
          float cover = (wb.y - wb.x) * (wb.w - wb.z);
          float band = step(34.0, y) * step(y, vSz.y - 12.0) * (1.0 - roof);
          if (st > 0.5 && st < 1.5) band *= step(0.17, fract(u / (cell.x * 6.0))); // office: a solid pier every sixth bay
          win *= band; cover *= band;
          float aa = smoothstep(0.3, 0.85, length(fwidth(g)));   // far away: blend the window grid into its average
          float rnd = bh(id + vec2(faceId * 17.31, seed * 91.7)), flick = bh(id + vec2(floor(uTime * 0.04 + rnd * 9.0), seed));
          float lit = win * step(rnd, litR * (1.0 - dmg * 0.9)) * step(0.06, flick);
          lit = mix(lit, cover * litR * 0.8 * (1.0 - dmg), aa); win = mix(win, cover, aa);
          vec3 warm = mix(vec3(1.0, 0.66, 0.32), vec3(1.0, 0.86, 0.58), bh(id + 3.1)), wcol = mix(warm, vec3(0.62, 0.84, 1.0), step(0.74, bh(id + 7.7)));
          vec3 wall = vTint * (0.82 + 0.18 * bh(vec2(id.y, faceId + seed * 13.0))) * (1.0 - 0.12 * step(fract(y / (cell.y * 4.0)), 0.06));
          if (st > 2.5) wall *= 0.9 + 0.1 * step(0.5, fract(u * 0.25 + step(0.5, fract(y * 0.125)) * 0.5)); // brick courses
          vec3 glass = st < 0.5 ? vec3(0.07, 0.12, 0.16) : vec3(0.05, 0.07, 0.09);
          vec3 col = mix(wall, glass, win);
          col *= 0.8 + 0.2 * smoothstep(0.0, 60.0, y);                                    // grime at the waterline
          if (roof > 0.5) col = vTint * 0.38 * (0.85 + 0.3 * bn(vLoc.xz * 0.05)) * (1.0 - 0.35 * step(0.82, bn(vLoc.xz * 0.11 + seed * 9.0)));
          col *= 1.0 - dmg * 0.6 * smoothstep(0.35, 0.65, bn(vLoc.xy * 0.02 + vLoc.zy * 0.02 + seed * 5.0)); // scorch
          if (rubble > 0.5) { col = vec3(0.16, 0.15, 0.14) * (0.6 + 0.8 * bn(vLoc.xz * 0.08 + vLoc.y * 0.2)); win = 0.0; lit = 0.0; }
          diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.86, st < 0.5 ? 0.08 : 0.16, win * (1.0 - lit));')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.04, 0.82, win * (1.0 - lit));')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += wcol * lit * uNight * (0.55 + 0.6 * bh(id + vec2(1.7, faceId))) * mix(1.05, 1.5, aa);  // each window its own brightness; far away a little stronger so the skyline glows
          float lobby = step(6.0, y) * step(y, 28.0) * (1.0 - roof) * step(0.45, fract(u / 34.0)) * (1.0 - rubble);
          totalEmissiveRadiance += vec3(1.0, 0.82, 0.58) * lobby * uNight * 0.55 * (1.0 - dmg);
          totalEmissiveRadiance += vec3(1.0, 0.45, 0.12) * rubble * step(0.86, bn(vLoc.xz * 0.15 + uTime * 0.3)) * 0.9;     // embers in the rubble`)
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
          float fogFactor = smoothstep(fogNear, fogFar, fogDepth) * uFogMul;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
          #endif`);
    };
    m.customProgramCacheKey = () => 'tb-bld';
    m.userData.fog = uFog;
    return m;
  }
  const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.translate(0, 0.5, 0);
  // a batch of buildings (one draw call each for bodies, crowns and spires)
  class BSet {
    constructor(n, o = {}) {
      this.n = n; this.k = 0; this.group = new THREE.Group(); this.list = [];
      this.mat = mat(o);
      const mk = (cap) => { const g = BOX.clone(); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); const m = new THREE.InstancedMesh(g, this.mat, cap); m.count = 0; m.castShadow = !!o.shadows; m.receiveShadow = !!o.shadows; m.frustumCulled = false; this.group.add(m); return m; };
      this.body = mk(n); this.crown = mk(n);
      this.spireM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.7, roughness: 0.4 }), n); this.spireM.count = 0; this.spireM.frustumCulled = false; this.group.add(this.spireM);
      this.tops = []; this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    }
    add(b) { // b: { x, z, w, d, h, yaw, style, seed, lit, tint, crown: {w, d, h} | null, spire: height | 0 }
      const i = this.k++; b.i = i; b.tint = b.tint || PAL[Math.floor(b.seed * 997) % PAL.length]; b.dmg = b.dmg || 0;
      b.ci = b.crown ? this.crown.count++ : -1; b.si = b.spire ? this.spireM.count++ : -1;
      this.body.count = this.k; this.list.push(b); this.write(b); return b;
    }
    write(b, sink = 0, tilt = 0, tdir = 0, squash = 1) { // place a building (sink / tilt / squash animate collapses)
      const m4 = this._m4, q = this._q, e = this._e, p = this._p, s = this._s, c = this._c.set(b.tint), H = b.h * squash;
      const tx = Math.cos(tdir) * tilt, tz = -Math.sin(tdir) * tilt;
      e.set(tz, b.yaw, -tx, 'YXZ'); q.setFromEuler(e); p.set(b.x, b.y0 !== undefined ? b.y0 - sink : -sink, b.z); s.set(b.w, Math.max(1, H), b.d); m4.compose(p, q, s); this.body.setMatrixAt(b.i, m4);
      const A = this.body.geometry.attributes, ab = A.aB.array, at = A.aTint.array; ab[b.i * 4] = b.style; ab[b.i * 4 + 1] = b.seed; ab[b.i * 4 + 2] = b.lit; ab[b.i * 4 + 3] = b.dmg; at[b.i * 3] = c.r; at[b.i * 3 + 1] = c.g; at[b.i * 3 + 2] = c.b;
      const up = new THREE.Vector3(0, H, 0).applyQuaternion(q);
      if (b.ci >= 0) { const cr = b.crown, alive = squash > 0.6; s.set(cr.w, alive ? cr.h : 1, cr.d); const p2 = p.clone().add(up); m4.compose(p2, q, s); this.crown.setMatrixAt(b.ci, m4); const B = this.crown.geometry.attributes; B.aB.array.set([b.style, b.seed + 0.37, b.lit * 0.9, b.dmg], b.ci * 4); B.aTint.array.set([c.r * 0.92, c.g * 0.92, c.b * 0.92], b.ci * 3); up.add(new THREE.Vector3(0, alive ? cr.h : 0, 0).applyQuaternion(q)); }
      if (b.si >= 0) { const alive = squash > 0.6; s.set(5, alive ? b.spire : 1, 5); m4.compose(p.clone().add(up), q, s); this.spireM.setMatrixAt(b.si, m4); b.top = alive && b.h + b.spire > 1100 ? [b.x + up.x, (b.y0 || 0) - sink + up.y + b.spire, b.z + up.z] : null; }
      else b.top = squash > 0.6 && b.h > 1250 ? [b.x + up.x, (b.y0 || 0) - sink + up.y + 6, b.z + up.z] : null; // aircraft warning lights only on the tallest roofs
      this.dirty = true;
    }
    flush() {
      if (!this.dirty) return; this.dirty = false;
      for (const m of [this.body, this.crown]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aB.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; }
      this.spireM.instanceMatrix.needsUpdate = true;
      if (this.lights) { const a = this.lights.geometry.attributes.position; let n = 0; for (const b of this.list) if (b.top && n < a.count) { a.setXYZ(n++, b.top[0], b.top[1], b.top[2]); } this.lights.geometry.setDrawRange(0, n); a.needsUpdate = true; }
    }
    finish(lights = true) { // red aircraft lights on the tallest roofs and spires
      if (lights) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3));
        this.lights = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.5, sizeAttenuation: false, color: 0xff3030, transparent: true, fog: false })); this.lights.frustumCulled = false; this.group.add(this.lights);
      }
      this.dirty = true; this.flush();
    }
    blink(t) { if (this.lights) this.lights.material.opacity = Math.sin(t * 3.2) > 0.2 ? 1 : 0.12; }
  }
  // random building recipe (style, size, crown, spire) from a seeded random function
  function recipe(rnd, x, z, w, d, hMin, hMax, yaw = 0) {
    const h = hMin + Math.pow(rnd(), 1.6) * (hMax - hMin), style = h > 700 ? (rnd() < 0.65 ? 0 : 1) : h > 380 ? Math.floor(rnd() * 3) : 1 + Math.floor(rnd() * 3);
    const tall = h > 520, crown = tall && rnd() < 0.7 ? { w: w * (0.55 + rnd() * 0.25), d: d * (0.55 + rnd() * 0.25), h: 40 + rnd() * h * 0.22 } : (rnd() < 0.3 ? { w: w * 0.4, d: d * 0.4, h: 18 + rnd() * 20 } : null);
    const tint = style === 0 ? pick(['#3a4a5a', '#2f5560', '#4a5868', '#5a6a78']) : style === 3 ? pick(['#7a5444', '#8c6f5c', '#6e4a3c']) : PAL[Math.floor(rnd() * PAL.length)];
    return { x, z, w, d, h, yaw, style, seed: rnd(), lit: style === 2 ? 0.32 + rnd() * 0.22 : 0.18 + rnd() * 0.28, tint, crown, spire: tall && rnd() < 0.45 ? 60 + rnd() * 160 : 0 };
  }
  R3C = {
    U, mat, BSet, recipe, PAL,
    lights: 1, // story scenes black the city out (0) and switch it back on (1)
    update(t, env) { U.uTime.value = t; U.uNight.value = (env ? (env.day ? 0.05 : env.sun ? 0.35 : 1) : 1) * this.lights; },
  };
})();
