// ===================== 13 R3 CORE: three.js renderer, camera, environment, particles =====================
// 3D mode renders the same game state as the 2D mode. Game logic stays in 2D coordinates:
// 3D x = 2D x, 3D y (up) = GROUND - 2D y, z = depth (0 = the fight line).
var R3 = null;
(function () {
  if (typeof THREE === 'undefined') return;
  const V3 = THREE.Vector3, C = h => new THREE.Color(h);
  const colCache = new Map();
  function parseCol(str) { // '#rrggbb' or 'rgba(r,g,b,a)' -> [r,g,b] 0..1, cached
    let v = colCache.get(str); if (v) return v;
    if (str && str[0] === '#') { const c = new THREE.Color(str); v = [c.r, c.g, c.b]; }
    else { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(str || ''); v = m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [1, 1, 1]; }
    colCache.set(str, v); return v;
  }
  // ---------- ambient occlusion: darkens creases, joints and contact points from the depth buffer (half res, edge-aware blur) ----------
  const FSQ_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  class AOPass extends THREE.Pass {
    constructor(cam) {
      super(); this.cam = cam; this.needsSwap = true;
      this.aoRT = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
      this.aoMat = new THREE.ShaderMaterial({ extensions: { derivatives: true }, depthTest: false, depthWrite: false,
        uniforms: { tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uP11: { value: 1 }, uAspect: { value: 1 }, uRadius: { value: 70 }, uStrength: { value: 1.15 } },
        vertexShader: FSQ_VS,
        fragmentShader: `uniform sampler2D tDepth; uniform mat4 uProjInv; uniform float uP11, uAspect, uRadius, uStrength; varying vec2 vUv;
          vec3 vpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
          void main() {
            float d = texture2D(tDepth, vUv).x; if (d > 0.99995) { gl_FragColor = vec4(1.0); return; }
            vec3 P = vpos(vUv); vec3 N = normalize(cross(dFdx(P), dFdy(P))); if (dot(N, P) > 0.0) N = -N;
            float rad = min(uRadius * uP11 * 0.5 / max(-P.z, 1.0), 0.09), ang = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), ao = 0.0;
            for (int i = 0; i < 12; i++) {
              float t = (float(i) + 0.5) / 12.0, a = ang + float(i) * 2.39996;
              vec3 v = vpos(vUv + vec2(cos(a) / uAspect, sin(a)) * rad * sqrt(t)) - P; float vv = dot(v, v);
              ao += max(0.0, dot(v, N) - 0.015 * length(P)) / (vv + 0.03 * uRadius * uRadius) * (1.0 - smoothstep(uRadius * 0.8, uRadius * 1.8, sqrt(vv)));
            }
            gl_FragColor = vec4(vec3(clamp(1.0 - uStrength * ao * uRadius / 7.5, 0.0, 1.0)), 1.0);
          }` });
      this.mixMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
        uniforms: { tDiffuse: { value: null }, tAO: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(10, 40000) } },
        vertexShader: FSQ_VS,
        fragmentShader: `uniform sampler2D tDiffuse, tAO, tDepth; uniform vec2 uTexel, uNF; varying vec2 vUv;
          float lz(vec2 uv) { float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
          void main() {
            float cz = lz(vUv), a = 0.0, ws = 0.0;
            for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) { vec2 o = (vec2(float(x), float(y)) - 0.5) * uTexel; float w = 1.0 / (1.0 + abs(lz(vUv + o) - cz) / (cz * 0.015)); a += texture2D(tAO, vUv + o).r * w; ws += w; }
            vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(c.rgb * (a / ws), c.a);
          }` });
      this.q1 = new THREE.FullScreenQuad(this.aoMat); this.q2 = new THREE.FullScreenQuad(this.mixMat);
    }
    setSize(w, h) { this.aoRT.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.mixMat.uniforms.uTexel.value.set(2 / w, 2 / h); }
    render(renderer, writeBuffer, readBuffer) {
      const u = this.aoMat.uniforms, c = this.cam; u.tDepth.value = readBuffer.depthTexture; u.uProjInv.value.copy(c.projectionMatrixInverse); u.uP11.value = c.projectionMatrix.elements[5]; u.uAspect.value = c.aspect;
      renderer.setRenderTarget(this.aoRT); this.q1.render(renderer);
      const m = this.mixMat.uniforms; m.tDiffuse.value = readBuffer.texture; m.tAO.value = this.aoRT.texture; m.tDepth.value = readBuffer.depthTexture; m.uNF.value.set(c.near, c.far);
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.q2.render(renderer);
    }
  }
  R3 = {
    on: false, t: 0, lastT: 0, view: { x: 1200, y: 220, d: 1100, yaw: 0.2, pitch: 0.1 }, want: null, parseCol,
    init() {
      if (Save.data.gfx === '2d') return false;
      const glc = document.getElementById('gl'); if (!glc) return false;
      let r; try { r = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' }); } catch (e) { console.warn('3D unavailable', e); return false; }
      if (!r.getContext()) return false;
      this.r = r; this.pr = Math.min(window.devicePixelRatio || 1, 1.5); r.setPixelRatio(this.pr); r.setClearColor(0x000000, 1);
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; // robots and monsters shade themselves and each other
      this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, W / H, 10, 40000); this.scene.add(this.cam);
      this.fog = new THREE.Fog(0x1b2b44, 2600, 9500); this.scene.fog = this.fog;
      try {
        if (THREE.EffectComposer && THREE.UnrealBloomPass) {
          // the scene renders into targets that keep their depth, so the occlusion pass can find creases and contact points
          const rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }); rt.depthTexture = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType);
          this.composer = new THREE.EffectComposer(r, rt); this.composer.renderTarget2.depthTexture = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType); this.composer.setPixelRatio(this.pr);
          this.composer.addPass(new THREE.RenderPass(this.scene, this.cam));
          try { this.ao = new AOPass(this.cam); this.composer.addPass(this.ao); } catch (e) { this.ao = null; }
          this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(640, 360), 0.8, 0.45, 0.62); this.composer.addPass(this.bloom);
        }
      } catch (e) { this.composer = null; }
      this.dotTex = this.makeDotTex();
      this.buildLights(); this.buildSky(); this.buildOcean(); this.buildCity(); this.buildBeams(); this.buildHelis(); this.buildRain(); this.buildParticles(); this.buildBolt();
      this.on = true; document.body.classList.add('r3'); resize();
      this.setEnv(World.envName || 'harbor'); this.setQuality();
      return true;
    },
    resize(cw, ch) {
      this.r.setSize(cw, ch, true); this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
      if (this.composer) this.composer.setSize(cw, ch);
      this.pxScale = ch * this.pr / (2 * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)));
      if (this.pAdd) { this.pAdd.material.uniforms.uScale.value = this.pxScale; this.pNorm.material.uniforms.uScale.value = this.pxScale; }
    },
    makeDotTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); },
    // ---------- environment ----------
    buildLights() {
      this.hemi = new THREE.HemisphereLight(0x8aa4d8, 0x0a1018, 0.6); this.scene.add(this.hemi);
      this.key = new THREE.DirectionalLight(0xc8d6ff, 0.8); this.key.position.set(600, 1000, 1500); this.scene.add(this.key); this.scene.add(this.key.target);
      const sh = this.key.shadow; this.key.castShadow = true; sh.mapSize.set(2048, 2048); sh.bias = -0.0004; sh.normalBias = 2.2; sh.camera.near = 100; sh.camera.far = 7000;
      this.rim = new THREE.DirectionalLight(0x6fb6ff, 1.2); this.rim.position.set(-900, 700, -1600); this.scene.add(this.rim);
      this.spots = [];
      for (let i = 0; i < 2; i++) { const s = new THREE.SpotLight(0xfff2d0, 2.4, 6000, 0.17, 0.55, 1); this.scene.add(s); this.scene.add(s.target); this.spots.push(s); }
      this.flashLight = new THREE.PointLight(0xffffff, 0, 1400, 2); this.scene.add(this.flashLight);
    },
    buildSky() {
      this.skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uTop: { value: C('#05070f') }, uBot: { value: C('#1b2b44') }, uGlow: { value: C('#9fb4ff') }, uSunDir: { value: new V3(0.5, 0.42, -1).normalize() }, uSun: { value: 0.4 }, uRift: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uCloud: { value: C('#0b1220') } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 uTop, uBot, uGlow, uSunDir, uCloud; uniform float uSun, uRift, uFlash, uTime; varying vec3 vDir;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
          void main(){
            vec3 d = normalize(vDir); float h = clamp(d.y * 2.4 + 0.06, 0.0, 1.0); vec3 c = mix(uBot, uTop, pow(h, 0.75));
            vec2 cp = d.xz / max(d.y + 0.22, 0.06) * 1.7 + vec2(uTime * 0.015, 0.0);
            float cl = noise(cp) * 0.55 + noise(cp * 2.3 + 3.1) * 0.3 + noise(cp * 5.3) * 0.15;
            float cm = smoothstep(0.42, 0.78, cl) * smoothstep(-0.02, 0.2, d.y);
            float s = max(dot(d, uSunDir), 0.0);
            c += uGlow * (pow(s, 8.0) * 0.35 + pow(s, 400.0) * 3.0) * uSun;
            c = mix(c, uCloud + uGlow * pow(s, 6.0) * 0.25 * uSun, cm * 0.75);
            c += uRift * vec3(1.0, 0.22, 0.45) * pow(max(dot(d, normalize(vec3(0.55, 0.03, -1.0))), 0.0), 16.0) * 1.6;
            c += uFlash * vec3(0.55, 0.6, 0.78) * (0.35 + 0.65 * h) * (0.6 + cm);
            gl_FragColor = vec4(c, 1.0); }`,
      });
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    },
    buildOcean() {
      const g = new THREE.PlaneGeometry(18000, 11000, 260, 130); g.rotateX(-Math.PI / 2); g.translate(1200, 0, -4000);
      this.seaMat = new THREE.ShaderMaterial({
        transparent: true, fog: false, extensions: { derivatives: true },
        uniforms: { uTime: { value: 0 }, uSpec: { value: 1.1 }, uMode: { value: 0 }, uC: { value: new THREE.Vector2(1200, -300) }, uDeep: { value: C('#0b1a2a') }, uFar: { value: C('#1d3550') }, uSky: { value: C('#2a4060') }, uFog: { value: C('#1b2b44') }, uLight: { value: new V3(0.5, 0.42, -1).normalize() }, uLightCol: { value: C('#9fb4ff') }, uFlash: { value: 0 }, uCam: { value: new V3() }, uGlowPos: { value: new V3() }, uGlowCol: { value: C('#000000') } },
        vertexShader: `uniform float uTime, uMode; uniform vec2 uC; varying vec3 vPos;
          float waves(vec3 p){ float x = p.x, z = p.z, t = uTime;
            float w = sin(x * 0.012 + t * 1.5) * 4.0 + sin(x * 0.029 - t * 2.2) * 2.5 + sin(x * 0.005 + t * 0.6) * 3.0;
            float far = mix(smoothstep(0.0, 500.0, abs(z)), 0.35 + 0.65 * smoothstep(1900.0, 4200.0, length(p.xz - uC)), uMode);
            w += far * (sin(x * 0.004 + z * 0.009 + t * 0.9) * 7.0 + sin(z * 0.021 - t * 1.6 + x * 0.002) * 4.0 + sin((x + z) * 0.013 + t * 1.3) * 2.5);
            return w; }
          void main(){ vec3 p = position; p.y = 60.0 - waves(p); vec4 wp = modelMatrix * vec4(p, 1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform vec3 uDeep, uFar, uSky, uFog, uLight, uLightCol, uCam, uGlowPos, uGlowCol; uniform float uFlash, uSpec; varying vec3 vPos;
          void main(){
            vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if (n.y < 0.0) n = -n;
            vec3 v = normalize(uCam - vPos); float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
            float dist = length(uCam.xz - vPos.xz);
            vec3 c = mix(mix(uDeep, uFar, smoothstep(800.0, 7000.0, dist)), uSky, clamp(fres, 0.0, 1.0) * 0.75);
            vec3 hv = normalize(v + uLight); c += uLightCol * pow(max(dot(n, hv), 0.0), 140.0) * uSpec;
            float g = 1.0 / (1.0 + pow(length(vPos.xz - uGlowPos.xz) / 240.0, 2.0)); c += uGlowCol * g;
            c += vec3(0.45, 0.5, 0.62) * uFlash * 0.35;
            c = mix(c, uFog, smoothstep(3000.0, 10500.0, dist));
            gl_FragColor = vec4(c, mix(0.84, 1.0, smoothstep(300.0, 1400.0, dist))); }`,
      });
      this.sea = new THREE.Mesh(g, this.seaMat); this.sea.frustumCulled = false; this.scene.add(this.sea);
      // foam rings around legs (2 per fighter)
      const fm = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.4, depthWrite: false, fog: false });
      this.foam = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), fm.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); this.foam.push(m); }
    },
    buildCity() {
      this.city = new THREE.Group(); this.scene.add(this.city);
      const N = 280, box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
      this.cityMat = new THREE.MeshBasicMaterial({ color: 0x0a0f18, fog: false });
      const bld = new THREE.InstancedMesh(box, this.cityMat, N); this.city.add(bld);
      const rnd = mulberry32(77), m4 = new THREE.Matrix4(), wins = [], wcol = [];
      let x = -8800, row = 0;
      for (let i = 0; i < N; i++) {
        const w = 140 + rnd() * 300, h = 90 + Math.pow(rnd(), 1.8) * 980, d = 120 + rnd() * 220, z = -7700 - row * 520 - rnd() * 360;
        m4.makeScale(w, h, d); m4.setPosition(x, 40, z); bld.setMatrixAt(i, m4);
        for (let wy = 60; wy < h - 20; wy += 36) for (let wx = -w / 2 + 16; wx < w / 2 - 12; wx += 32) if (rnd() < 0.3) { wins.push(x + wx, 40 + wy, z + d / 2 + 2); const warm = rnd() < 0.72; wcol.push(warm ? 1 : 0.55, warm ? 0.78 + rnd() * 0.15 : 0.86, warm ? 0.45 : 1); }
        x += w + 16 + rnd() * 90; if (x > 11000) { x = -8800 + rnd() * 600; row++; }
      }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wins, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wcol, 3));
      this.winMat = new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, fog: false });
      this.city.add(new THREE.Points(wg, this.winMat));
      const neonCols = [0xff2d6f, 0x2df3ff, 0xffb02d, 0x9b5cff];
      for (let i = 0; i < 26; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(14, 60 + rnd() * 90, 6), new THREE.MeshBasicMaterial({ color: neonCols[i % 4], fog: false })); n.position.set(-8000 + rnd() * 18000, 160 + rnd() * 420, -7650 - rnd() * 200); this.city.add(n); }
      const lights = []; for (let i = 0; i < 40; i++) lights.push(-8000 + rnd() * 18000, 300 + rnd() * 800, -7700 - rnd() * 900);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
      this.redLights = new THREE.Points(lg, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, color: 0xff3030, transparent: true, fog: false })); this.city.add(this.redLights);
    },
    beamMaterial(col, a) {
      return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uCol: { value: C(col) }, uA: { value: a } },
        vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vY; void main(){ gl_FragColor = vec4(uCol * uA * pow(1.0 - vY, 1.6), 1.0); }' });
    },
    buildBeams() {
      const g = new THREE.CylinderGeometry(8, 420, 6500, 24, 1, true); g.translate(0, 3250, 0); g.rotateX(0); // uv.y: 0 at the light, 1 far away
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      this.beamMat = this.beamMaterial('#cfe4ff', 0.09); this.beams = [];
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(g, this.beamMat); b.position.set(-2600 + i * 2000, 60, -7500); this.scene.add(b); this.beams.push(b); }
    },
    buildHelis() {
      const bodyM = new THREE.MeshStandardMaterial({ color: 0x1d232c, metalness: 0.5, roughness: 0.5 }), glassM = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, emissive: 0x204060, metalness: 0.2, roughness: 0.1 }), redM = new THREE.MeshBasicMaterial({ color: 0xff3030 });
      const coneG = new THREE.CylinderGeometry(3, 110, 1, 18, 1, true); coneG.translate(0, -0.5, 0); const uv = coneG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      this.helis = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), bodyM); body.scale.set(34, 15, 15); g.add(body);
        const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glassM); glass.scale.set(14, 9, 11); glass.position.set(22, 2, 0); g.add(glass);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(70, 6, 6), bodyM); tail.position.set(-60, 2, 0); g.add(tail);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 3), bodyM); fin.position.set(-94, 10, 0); g.add(fin);
        const rotor = new THREE.Mesh(new THREE.BoxGeometry(170, 1.5, 7), new THREE.MeshBasicMaterial({ color: 0x2a3038, transparent: true, opacity: 0.55 })); rotor.position.y = 18; g.add(rotor);
        const blink = new THREE.Mesh(new THREE.SphereGeometry(3.5, 8, 6), redM); blink.position.set(-96, 22, 0); g.add(blink);
        const cone = new THREE.Mesh(coneG, this.beamMaterial('#fff6dc', 0.16)); this.scene.add(cone);
        this.scene.add(g); this.helis.push({ g, rotor, blink, cone, ph: i * 2.1, r: 520 + i * 160, spot: this.spots[i] || null });
      }
    },
    buildRain() {
      const N = 2600, pos = new Float32Array(N * 6), seed = new Float32Array(N * 8), end = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) { const s = [rand(-1900, 1900), rand(0, 1), rand(-1000, 800), rand(0.8, 1.3)]; for (let k = 0; k < 2; k++) { seed.set(s, (i * 2 + k) * 4); end[i * 2 + k] = k; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
      this.rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
        uniforms: { uTime: { value: 0 }, uCenter: { value: new V3() }, uWind: { value: -0.28 }, uAmt: { value: 1 }, uCol: { value: C('#b8d2f0') } },
        vertexShader: `uniform float uTime, uWind, uAmt; uniform vec3 uCenter; attribute vec4 aSeed; attribute float aEnd; varying float vA;
          void main(){ float Hh = 1700.0; float y = mod(aSeed.y * Hh - uTime * 1350.0 * aSeed.w, Hh); float len = 40.0 * aSeed.w;
            vec3 p = vec3(uCenter.x + aSeed.x - uWind * y * 0.4, uCenter.y - 520.0 + y, uCenter.z + aSeed.z);
            p.y += aEnd * len; p.x -= aEnd * uWind * len;
            vA = step(fract(aSeed.y * 7.31), uAmt) * 0.42;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(uCol, vA); }' });
      this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.scene.add(this.rain);
    },
    buildParticles() {
      const mk = (n, blending) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setDrawRange(0, 0);
        const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, fog: false, vertexColors: true,
          uniforms: { uScale: { value: 400 }, uTex: { value: this.dotTex } },
          vertexShader: 'attribute float aSize; attribute float aAlpha; uniform float uScale; varying vec3 vC; varying float vA; void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / max(-mv.z, 1.0); gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'uniform sampler2D uTex; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC, vA * t.a); }' });
        const p = new THREE.Points(g, m); p.frustumCulled = false; p.n = n; this.scene.add(p); return p;
      };
      this.pAdd = mk(1600, THREE.AdditiveBlending); this.pNorm = mk(1200, THREE.NormalBlending);
      this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.7, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.2 }), 220);
      this.debris.count = 0; this.debris.frustumCulled = false; this.debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(this.debris);
      this.ringG = new THREE.TorusGeometry(1, 0.03, 6, 56); this.rings = [];
      for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; this.scene.add(m); this.rings.push(m); }
    },
    buildBolt() {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
      this.bolt = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe8f0ff, transparent: true, fog: false })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.scene.add(this.bolt);
    },
    setEnv(name) {
      const e = ENVS[name]; if (!e) return; this.env = e;
      const u = this.skyMat.uniforms; u.uTop.value.set(e.skyTop); u.uBot.value.set(e.skyBot); u.uGlow.value.set(e.sun ? '#ffd9a0' : e.glow); u.uSun.value = e.sun ? 1.3 : 0.45; u.uRift.value = e.rift ? 1 : 0;
      u.uSunDir.value.set(e.sun ? 0.2 : 0.5, e.sun ? 0.06 : 0.42, -1).normalize(); u.uCloud.value.set(mixHex(e.skyBot, '#000000', e.sun ? 0.15 : 0.55));
      this.fog.color.set(e.fog); this.fog.near = name === 'fog' ? 1000 : 2600; this.fog.far = name === 'fog' ? 6500 : 9500;
      const s = this.seaMat.uniforms; s.uDeep.value.set(e.sea); s.uFar.value.set(e.seaFar); s.uSky.value.set(mixHex(e.skyBot, e.fog, 0.5)); s.uFog.value.set(e.fog); s.uLightCol.value.set(e.sun ? '#ffd9a0' : e.glow); s.uLight.value.copy(u.uSunDir.value);
      this.cityMat.color.set(mixHex(mixHex(e.skyBot, e.fog, 0.5), '#000000', 0.45)); this.winMat.opacity = Math.min(1, e.city * 1.1); this.city.visible = e.city > 0.1;
      this.hemi.color.set(mixHex(e.skyBot, '#ffffff', 0.35)); this.hemi.intensity = e.sun ? 0.9 : 0.6;
      this.key.color.set(e.sun ? '#ffe2b8' : '#c8d6ff'); this.key.intensity = e.sun ? 1.1 : 0.75; this.rim.color.set(e.sun ? '#ffb070' : e.glow);
      this.rainMat.uniforms.uAmt.value = Math.min(1, e.rain / 1.6);
      for (const b of this.beams) b.visible = e.city > 0.4 && !e.sun;
      for (const h of this.helis) { h.g.visible = h.cone.visible = !e.sun; if (h.spot) h.spot.visible = !e.sun; }
      if (this.bloom) this.bloom.strength = e.sun ? 0.5 : 0.85;
      if (typeof FORGE !== 'undefined' && FORGE) { this.envTex = FORGE.envMap({ dusk: 'dusk', dawn: 'dusk', rift: 'rift' }[name] || 'night'); if (this.mode !== 'room') this.scene.environment = this.envTex; }
    },
    // ---------- per-frame ----------
    setView(x, y, d, yaw, pitch, k = 4) { this.want = { x, y, d, yaw, pitch, k }; },
    snapView() { if (this.want) Object.assign(this.view, this.want); },
    updateCamera(dt) {
      const v = this.view, w = this.want || v, k = w.k || 4;
      v.x = damp(v.x, w.x, k, dt); v.y = damp(v.y, w.y, k, dt); v.d = damp(v.d, w.d, k, dt); v.yaw = damp(v.yaw, w.yaw, k * 0.6, dt); v.pitch = damp(v.pitch, w.pitch, k * 0.6, dt);
      const cp = Math.cos(v.pitch);
      this.cam.position.set(v.x + Math.sin(v.yaw) * v.d * cp + Cam.sx * 1.1, v.y + Math.sin(v.pitch) * v.d - Cam.sy * 1.1, Math.cos(v.yaw) * v.d * cp);
      this.cam.lookAt(v.x + Cam.sx * 0.4, v.y - Cam.sy * 0.4, 0);
    },
    project(x2, y2, z = 0) { const p = this._pv || (this._pv = new V3()); p.set(x2, GROUND - y2, z).project(this.cam); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, behind: p.z > 1 }; },
    focusSpots(x, y) { for (const h of this.helis) if (h.spot) { h.spot.target.position.set(x, y, 0); } this.spotTarget = { x, y }; },
    updateEnv(dt) {
      const t = World.t, cam = this.cam, v = this.view;
      this.sky.position.copy(cam.position); this.skyMat.uniforms.uTime.value = t; this.skyMat.uniforms.uFlash.value = World.flash;
      const s = this.seaMat.uniforms; s.uTime.value = t; s.uCam.value.copy(cam.position); s.uFlash.value = World.flash;
      this.rainMat.uniforms.uTime.value = t; this.rainMat.uniforms.uCenter.value.set(v.x, v.y + 200, 0);
      this.hemi.intensity = (this.env && this.env.sun ? 0.9 : 0.6) + World.flash * 1.4;
      for (let i = 0; i < this.beams.length; i++) { const b = this.beams[i]; b.rotation.z = Math.sin(t * 0.33 + i * 2.1) * 0.55; b.rotation.x = -0.18 + Math.sin(t * 0.21 + i) * 0.12; }
      this.redLights.material.opacity = Math.sin(t * 4) > 0.4 ? 1 : 0.15;
      const tg = this.spotTarget || { x: v.x, y: 250 };
      for (const h of this.helis) {
        if (!h.g.visible) continue; h.ph += dt * 0.25;
        const tz = tg.z || 0, hx = tg.x + Math.cos(h.ph) * h.r, hy = 860 + Math.sin(h.ph * 2) * 50, hz = tz - 250 + Math.sin(h.ph) * 380;
        h.g.position.set(hx, hy, hz); h.g.rotation.y = -h.ph + Math.PI / 2; h.g.rotation.z = Math.sin(h.ph) * 0.08; h.rotor.rotation.y += dt * 40; h.blink.visible = Math.sin(t * 6 + h.ph) > 0.2;
        if (h.spot) h.spot.position.set(hx, hy - 10, hz);
        const dir = new V3(tg.x - hx, tg.y - hy, tz - hz), len = dir.length(); dir.normalize();
        h.cone.position.set(hx, hy - 10, hz); h.cone.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir); h.cone.scale.set(1.4, len, 1.4);
      }
      // lightning bolt
      if (World.bolt && World.bolt !== this.lastBoltObj) {
        this.lastBoltObj = World.bolt; const a = this.bolt.geometry.attributes.position; let x = v.x + rand(-1800, 1800), y = 3200; const z = -2600 - rand(0, 1500);
        for (let i = 0; i < 26; i++) { a.setXYZ(i, x, y, z); x += rand(-110, 110); y -= rand(70, 120); } a.needsUpdate = true; this.bolt.geometry.computeBoundingSphere();
      }
      this.bolt.visible = !!World.bolt && this.mode !== 'room'; if (World.bolt) this.bolt.material.opacity = Math.min(1, World.bolt.t * 4);
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 12);
    },
    project3(x, y, z) { const p = this._pv3 || (this._pv3 = new V3()); p.set(x, y, z).project(this.cam); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, behind: p.z > 1 }; },
    setQuality() { // GRAPHICS: FANCY (shadows + depth shading) or FAST
      const low = !!Save.data.lowfx; if (!this.r) return; this.r.shadowMap.enabled = !low; this.key.castShadow = !low; if (this.ao) this.ao.enabled = !low;
      this.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    },
    // aim the shadow-casting key light at the action: (dx, dy, dz) points from the scene toward the light
    shadowAt(x, y, z, radius, dx, dy, dz) {
      const k = this.key, c = k.shadow.camera, L = Math.hypot(dx, dy, dz) || 1, D = 3200;
      k.target.position.set(x, y, z); k.position.set(x + dx / L * D, y + dy / L * D, z + dz / L * D);
      if (c.right !== radius) { c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.updateProjectionMatrix(); }
    },
    flashAt3(x, y, z, col, power = 1) { this.flashLight.position.set(x, y, z); this.flashLight.color.set(col); this.flashLight.intensity = Math.max(this.flashLight.intensity, 2.5 * power); },
    setFov(f) { if (this.cam.fov === f) return; this.cam.fov = f; this.cam.updateProjectionMatrix(); const ch = this.r.domElement.height / this.pr; this.pxScale = ch * this.pr / (2 * Math.tan(THREE.MathUtils.degToRad(f / 2))); if (this.pAdd) { this.pAdd.material.uniforms.uScale.value = this.pxScale; this.pNorm.material.uniforms.uScale.value = this.pxScale; } },
    focusSpots3(x, y, z) { for (const h of this.helis) if (h.spot) h.spot.target.position.set(x, y, z); this.spotTarget = { x, y, z }; },
    updateParticles3(list) {
      const A = this.pAdd.geometry, B = this.pNorm.geometry, ap = A.attributes, bp = B.attributes; let ia = 0, ib = 0, idb = 0, ir = 0;
      const m4 = this._m4 || (this._m4 = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), e = this._e || (this._e = new THREE.Euler()), sc = this._sc || (this._sc = new V3()), ps = this._ps || (this._ps = new V3()), tc = this._tc || (this._tc = new THREE.Color());
      for (const p of list) {
        const k = p.life / p.max, x = p.x, y = p.y, z = p.z;
        if (p.type === 'debris') { if (idb >= 220) continue; e.set(p.rot, p.rot * 0.7, p.rot * 0.4); q.setFromEuler(e); const s = p.size * 1.8; sc.set(s, s, s); ps.set(x, y, z); m4.compose(ps, q, sc); this.debris.setMatrixAt(idb, m4); const c = parseCol(p.col); tc.setRGB(c[0], c[1], c[2]); this.debris.setColorAt(idb, tc); idb++; continue; }
        if (p.type === 'shock' || p.type === 'ring') { if (ir >= this.rings.length) continue; const r = this.rings[ir++], rr = p.size * ((p.type === 'shock' ? 1.2 : 1.15) - k); r.visible = true; r.position.set(x, p.type === 'ring' ? seaY3(x, z, World.t) + 3 : y, z); r.rotation.set(Math.PI / 2, 0, 0); r.scale.set(rr, rr, rr * (p.type === 'shock' ? 3 : 1.5)); const c = parseCol(p.col); r.material.color.setRGB(c[0], c[1], c[2]); r.material.opacity = k * (p.type === 'shock' ? 1 : 0.6); continue; }
        let add = true, size = 0, alpha = 0, col = p.col;
        switch (p.type) {
          case 'spark': size = p.size * 7; alpha = k; break;
          case 'glow': size = p.slick ? p.size * 7 : p.size * 5; alpha = p.slick ? k * 0.35 : Math.min(1, k * 1.4); break;
          case 'ember': size = p.size * 6; alpha = k; break;
          case 'flash': size = p.size * 3.4; alpha = k * 0.85; break;
          case 'drop': add = false; size = p.size * 4.2; alpha = Math.min(1, k * 1.5) * 0.85; col = '#d8ecff'; break;
          case 'smoke': add = false; size = p.size * 3.6; alpha = k * 0.55; break;
          default: continue;
        }
        const c = parseCol(col), at = add ? ap : bp, i = add ? ia : ib;
        if (i >= (add ? this.pAdd.n : this.pNorm.n)) continue;
        at.position.setXYZ(i, x, y, z); at.color.setXYZ(i, c[0], c[1], c[2]); at.aSize.setX(i, size); at.aAlpha.setX(i, alpha);
        if (add) ia++; else ib++;
      }
      for (const [g, n] of [[A, ia], [B, ib]]) { g.setDrawRange(0, n); for (const k of ['position', 'color', 'aSize', 'aAlpha']) g.attributes[k].needsUpdate = true; }
      this.debris.count = idb; this.debris.instanceMatrix.needsUpdate = true; if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
      for (let i = ir; i < this.rings.length; i++) this.rings[i].visible = false;
    },
    flashAt(x2, y2, col, power = 1) { this.flashLight.position.set(x2, GROUND - y2, 120); this.flashLight.color.set(col); this.flashLight.intensity = Math.max(this.flashLight.intensity, 2.5 * power); },
    updateParticles() {
      const A = this.pAdd.geometry, B = this.pNorm.geometry, ap = A.attributes, bp = B.attributes; let ia = 0, ib = 0, idb = 0, ir = 0;
      const m4 = this._m4 || (this._m4 = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), e = this._e || (this._e = new THREE.Euler()), sc = this._sc || (this._sc = new V3()), ps = this._ps || (this._ps = new V3()), tc = this._tc || (this._tc = new THREE.Color());
      for (const p of Parts) {
        if (p.z === undefined) p.z = (Math.random() - 0.5) * (p.type === 'glow' || p.type === 'spark' ? 160 : 120);
        const k = p.life / p.max, x = p.x, y = GROUND - p.y, z = p.z;
        if (p.type === 'debris') { if (idb >= 220) continue; e.set(p.rot, p.rot * 0.7, p.rot * 0.4); q.setFromEuler(e); const s = p.size * 1.8; sc.set(s, s, s); ps.set(x, y, z); m4.compose(ps, q, sc); this.debris.setMatrixAt(idb, m4); const c = parseCol(p.col); tc.setRGB(c[0], c[1], c[2]); this.debris.setColorAt(idb, tc); idb++; continue; }
        if (p.type === 'shock' || p.type === 'ring') { if (ir >= this.rings.length) continue; const r = this.rings[ir++], rr = p.size * ((p.type === 'shock' ? 1.2 : 1.15) - k); r.visible = true; r.position.set(x, p.type === 'ring' ? 62 : y, z * 0.2); r.rotation.set(Math.PI / 2, 0, 0); r.scale.set(rr, rr, rr * (p.type === 'shock' ? 3 : 1.5)); const c = parseCol(p.col); r.material.color.setRGB(c[0], c[1], c[2]); r.material.opacity = k * (p.type === 'shock' ? 1 : 0.6); continue; }
        let add = true, size = 0, alpha = 0, col = p.col;
        switch (p.type) {
          case 'spark': size = p.size * 7; alpha = k; break;
          case 'glow': size = p.slick ? p.size * 7 : p.size * 5; alpha = p.slick ? k * 0.35 : Math.min(1, k * 1.4); break;
          case 'ember': size = p.size * 6; alpha = k; break;
          case 'flash': size = p.size * 3.4; alpha = k * 0.85; break;
          case 'drop': add = false; size = p.size * 4.2; alpha = Math.min(1, k * 1.5) * 0.85; col = '#d8ecff'; break;
          case 'smoke': add = false; size = p.size * 3.6; alpha = k * 0.55; break;
          default: continue;
        }
        const c = parseCol(col), at = add ? ap : bp, i = add ? ia : ib;
        if (i >= (add ? this.pAdd.n : this.pNorm.n)) continue;
        at.position.setXYZ(i, x, y, z); at.color.setXYZ(i, c[0], c[1], c[2]); at.aSize.setX(i, size); at.aAlpha.setX(i, alpha);
        if (add) ia++; else ib++;
      }
      for (const [g, n] of [[A, ia], [B, ib]]) { g.setDrawRange(0, n); for (const k of ['position', 'color', 'aSize', 'aAlpha']) g.attributes[k].needsUpdate = true; }
      this.debris.count = idb; this.debris.instanceMatrix.needsUpdate = true; if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
      for (let i = ir; i < this.rings.length; i++) this.rings[i].visible = false;
    },
    setFoam(i, x, w, on) { const f = this.foam[i]; if (!f) return; f.visible = on; if (!on) return; const s = w * (1 + Math.sin(World.t * 3 + i) * 0.06); f.position.set(x, GROUND - waveY(x, World.t) + 2, 0); f.scale.set(s, s * 0.55, 1); f.material.opacity = 0.35 + 0.1 * Math.sin(World.t * 4 + i); },
    render() {
      const now = performance.now(), dt = Math.min(0.05, (now - (this.lastT || now)) / 1000); this.lastT = now;
      this.updateCamera(dt); this.updateEnv(dt); this.updateParticles();
      if (this.composer) this.composer.render(); else this.r.render(this.scene, this.cam);
    },
  };
})();
