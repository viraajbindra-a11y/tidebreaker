// ===================== 23e STORY ACT II: "AFTERSHOCK" — chapters 7-9, after the Rift is sealed =====================
// Three weeks after the finale the sea floor moves again: with HADAL gone, the old titans it kept asleep in the deep are
// waking up. Act II opens after the Act I credits (CONTINUE on the title screen, or chapter select) and plays exactly like
// Act I: a scene with a quick-time event, the fight, a CLASH, a finisher, a closing scene, a debrief in the hangar.
// The monsters are in 08b (2D) and 19d (3D); this file holds their places, their story, crew lines, medals and credits.

// ---------- the new places: what stands around each arena ----------
Object.assign(PROP_SETS3, {
  ember: [['rig', -40, 1250, 0.3], ['tower', 70, 1250, 0], ['wreck', 160, 1280, 0.6], ['highrise', -120, 1350, 0.4], ['crane', 115, 1350, -0.4]],
  shallows: [['lighthouse', -50, 1300, 0], ['highrise', 30, 1380, 0.3], ['skyscraper', -110, 1300, 0.5], ['wreck', 150, 1250, 0.9], ['tower', 95, 1250, 0]],
  trench: [['skyscraper', -30, 1300, 0.2], ['highrise', 60, 1350, 0.6], ['tower', -110, 1250, 0], ['rig', 140, 1300, 0.4], ['crane', 170, 1250, -0.3]],
});
Object.assign(PROP_SETS, { ember: [['rig', 250], ['tower', 2185]], shallows: [['lighthouse', 250], ['wreck', 2185]], trench: [['tower', 235], ['crane', 2185]] });
Object.assign(EPITHET, { scoria: 'THE MOLTEN TIDE', prismantis: 'THE GLASS REAPER', lumenfang: 'THE LANTERN BELOW' });
Object.assign(FINISHERS, {
  scoria: { name: 'MAGMA QUENCH', line: ['p2', 'Time to cool off, rock head!'], open: 'uppercut', spin: 'flip', final: 'hammer', high: 0.8 },
  prismantis: { name: 'SHATTERPOINT', line: ['p1', 'Glass breaks.'], open: 'flurry', spin: 'spin', final: 'hammer', high: 1.15 },
  lumenfang: { name: 'LANTERN BREAKER', line: ['p2', 'Lights out, fish!'], open: 'uppercut', spin: 'tumble', final: 'dive', high: 1 },
});
{ // the last blow of a finisher, as each of them takes it: the lava quenched in a cloud of steam, the shell shattering like glass, the lantern going out
  const strike0 = finStrike;
  finStrike = function (S, FD, K, o) {
    strike0(S, FD, K, o);
    const c = K.aimPoint(), id = K.def.id;
    if (id === 'scoria') { S.kanim(K, { heat: 0 }, 2.5); for (let i = 0; i < 5; i++) FX3.smoke(c.x + rand(-180, 180), c.y + rand(-60, 160), c.z + rand(-180, 180), 4, 'rgba(235,236,242,0.55)', 3); FX3.embers(c.x, c.y, c.z, 50, '#ffb04a'); Sound.play('hiss', 2); }
    else if (id === 'prismantis') { FX3.sparks(c.x, c.y, c.z, 70, '#dffff8', 20); FX3.sparks(c.x, c.y, c.z, 30, '#ff9af0', 16); FX3.flash(c.x, c.y, c.z, 420, '#b6fff0'); Sound.play('glass', 2); }
    else if (id === 'lumenfang') { S.kanim(K, { lure: 0 }, 4); const L = AFTER3.lureOrb(K); FX3.flash(L.x, L.y, L.z, 520, '#7fe8ff', 0.5); FX3.shock(L.x, L.y, L.z, 700, '#7fe8ff'); Sound.play('powerdown', 1); }
  };
}
// ---------- set pieces the scenes add to the world ----------
Object.assign(CINE_PROPS, {
  plume(p) { // a volcanic vent on the horizon: a column of orange glow, smoke and embers
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh;
      const cg = new THREE.CylinderGeometry(260, 520, 3600, 20, 1, true); cg.translate(0, 1800, 0); const col = m(cg, R3.beamMaterial('#ff7a1a', 0.6)); o.add(col);
      const base = m(R3W.SPH, R3W.ADD(0xff8a2a, 0.4)); base.scale.set(560, 90, 560); o.add(base); o.userData = { col, base }; return o; });
    const k = p.glow === undefined ? 1 : p.glow; g.position.set(p.x, 0, p.z); g.visible = k > 0.02;
    g.userData.col.material.uniforms.uA.value = 0.6 * k * (0.8 + 0.2 * Math.sin(Game.t * 2.3)); g.userData.base.material.opacity = 0.4 * k;
    const e = 0.5 * k * (typeof F !== 'undefined' && F && F.phase === 'fight' ? 0.25 : 1); // only a backdrop once the fight is on: a thin trickle of smoke and embers
    if (chance(e)) FX3.smoke(p.x + rand(-300, 300), rand(300, 1600), p.z + rand(-300, 300), 1, 'rgba(60,40,36,0.5)', 7);
    if (chance(e)) FX3.embers(p.x + rand(-200, 200), rand(80, 900), p.z + rand(-200, 200), 3, '#ffb04a');
  },
  dome(p) { // the reef station: a half-bubble of pale glass on a white ring, lit from inside
    const g = R3W.obj(p, () => { const o = new THREE.Group(), m = R3M.mesh;
      o.add(m(new THREE.SphereGeometry(260, 28, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7fd8f0, metalness: 0.3, roughness: 0.12, transparent: true, opacity: 0.42, depthWrite: false })));
      o.add(m(new THREE.CylinderGeometry(272, 290, 34, 28), R3M.STD(0xdfe6ea, 0.3, 0.5), 0, 0, 0));
      const fr = R3M.STD(0x34424e, 0.6, 0.4); // the steel frame that holds the glass: three rings and six arches
      for (const el of [0.35, 0.8, 1.2]) { const r = m(new THREE.TorusGeometry(262 * Math.cos(el), 5, 6, 40), fr); r.rotation.x = Math.PI / 2; r.position.y = 262 * Math.sin(el); o.add(r); }
      for (let i = 0; i < 6; i++) { const r = m(new THREE.TorusGeometry(262, 5, 6, 24, Math.PI), fr); r.rotation.y = i / 6 * Math.PI; o.add(r); }
      const ring = m(new THREE.TorusGeometry(266, 7, 6, 48), R3M.GLOW(0x7affe6)); ring.rotation.x = Math.PI / 2; ring.position.y = 20; o.add(ring);
      const core = m(R3W.SPH, R3W.ADD(0xfff2c0, 0.35), 0, 90, 0); core.scale.setScalar(80); o.add(core); return o; });
    g.position.set(p.x, p.y || 0, p.z); g.scale.setScalar(p.s || 1);
  },
});
const ACT2 = { // little helpers the three chapters share
  steam(x, y, z, n = 1, big = 2.6, a = 0.5) { for (let i = 0; i < n; i++) FX3.smoke(x + rand(-160, 160), y + rand(-40, 140), z + rand(-160, 160), 2, 'rgba(228,230,238,' + a + ')', big); },
  domes(f, E) { // robots and monsters walk round the reef station's glass domes instead of through them (jumping over the top is fine)
    for (const p of f.cineProps.values()) { if (p.kind !== 'dome') continue;
      const s = p.s || 1, r = 290 * s + (E.rad || 80) * 0.7; if (E.y > 240 * s) continue;
      const dx = E.x - p.x, dz = E.z - p.z, d = Math.hypot(dx, dz); if (d >= r || d < 1) continue;
      const nx = dx / d, nz = dz / d, vn = (E.vx || 0) * nx + (E.vz || 0) * nz; E.x = p.x + nx * r; E.z = p.z + nz * r;
      if (vn < 0) { E.vx -= vn * nx; E.vz -= vn * nz; } }
  },
};
// ---------- the three chapters ----------
CHAPTERS.push(
  { // ===== 7: SCORIA =====
    id: 'scoria', title: 'AFTERSHOCK', sub: 'CINDER POINT  ·  21:10', col: '#ff7a1a', music: 'fight_storm',
    radio: { start: [['cmd', 'Normal punches bounce off its crust. Crack it with HEAVY hits: rocket punch, your weapon, throws!']], phase2: [['doc', "Its back vents are opening! When they blow, DASH through the steam ring!"]], phase3: [['cmd', "The crust is gone! It's all molten now: faster and angrier. Finish it!"]] },
    clash: { label: 'HOLD BACK THE MAGMA FISTS!', act: 'punch', need: 15, anim: { armN: 1.2, armF: 1.2, upN: 0.2, upF: 0.2, heat: 1, jaw: 1, lean: 0.4 }, line: ['p2', "It's pushing us into the lava!"], win: ['p1', 'Cool. DOWN!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz, kx = cx - 60, kz = cz - 600, sc = K.scale || 1;
      S.prop('plume', { kind: 'plume', x: cx + 1900, z: cz - 3600, glow: 0.8 });
      K.x = kx; K.z = kz; K.yaw = -Math.PI / 2; S.gripK(K);
      M.x = cx; M.z = cz + 1000; M.yaw = Math.PI / 2; S.grip(M);
      Music.play('tension');
      yield* S.title('7  ·  ACT II', 'AFTERSHOCK', 'CINDER POINT  ·  21:10', '#ff7a1a');
      S.cam({ dur: 10, from: { p: [cx - 1700, 560, cz + 2700], l: [cx + 900, 420, cz - 3400] }, to: { p: [cx - 1300, 470, cz + 2200], l: [cx + 900, 380, cz - 3400] }, fov: 50 });
      yield* S.wait(0.6);
      yield* S.line('narr', 'Three weeks after the Rift was sealed, the sea was finally quiet.');
      Sound.play('quake', 0.8); Cam.shake(0.4);
      yield* S.line('narr', 'Then the sea floor moved again.');
      S.walk(M, cx, cz + 640, { speed: 0.5 });
      S.cam({ dur: 8, from: { p: () => [M.x + 340, 230, M.z + 540], l: cHead(M, -60) }, to: { p: () => [M.x + 280, 210, M.z + 450], l: cHead(M, -50) }, fov: [46, 42], sway: 5 });
      yield* S.line('cmd', 'Tidebreaker, sorry to call you back in. Seismic alarm at Cinder Point. The whole bay is boiling.');
      yield* crewSay(S, 'c7call', ['p2', '{P}! They pulled us off the monument for this. There are pigeons nesting on our shoulder.'], ['p1', 'Evict them.']);
      // the bay boils, then something climbs out of it
      boil(S, kx, kz, 3.4, 260); let et = 0; S.task(r => { et += r; if (chance(0.5)) FX3.embers(kx + rand(-240, 240), 20, kz + rand(-240, 240), 3); if (chance(0.25)) ACT2.steam(kx, 40, kz); return et > 7; });
      S.cam({ dur: 6, from: { p: cAt(M, -300, 260, 200), l: [kx, 60, kz] }, to: { p: cAt(M, -250, 240, 170), l: [kx, 80, kz] }, fov: [46, 40] });
      yield* S.line('doc', "That's not the Rift. These readings are different. Older. Hotter. MUCH hotter.");
      Sound.play('quake', 1.2); Cam.shake(0.6); yield* S.wait(0.6);
      K.set('emerge'); cueSting('reveal');
      S.cam({ dur: 3.8, from: { p: [cx - 760, 110, cz - 60], l: [kx, 160, kz] }, to: { p: [cx - 560, 130, cz - 220], l: cHead(K) }, fov: [50, 34], ease: 'o' });
      yield* S.until(() => K.state === 'cine' || K.st > 2.3, 4.5);
      closeUp(S, K, { side: -1, k: 1.15 });
      yield* S.until(() => K.state === 'cine', 2.5); S.kanim(K, { heat: 1, jaw: 0.8 }, 3); slamMonster(K); yield* S.wait(0.5);
      yield* S.line('doc', 'It came up through a volcanic vent. Commander, I think the Rift was holding the whole sea floor shut... and we just opened it.');
      yield* S.line('cmd', 'Then we put things back to sleep. One at a time.');
      // both fists up: the sea erupts in a line toward the robot
      S.kface(K, M); M.cineFace = K;
      const sa = yawTo(M.x - K.x, M.z - K.z) + Math.PI / 2;
      S.cam({ orbit: mid2(M, K), a: [sa + 0.25, sa + 0.05], d: [1800, 1550], h: [400, 340], l: () => { const m = mid2(M, K)(); return [m[0], 320, m[2]]; }, dur: 3.6, fov: [46, 42] });
      S.kanim(K, { slam: 1, lean: -0.25, heat: 1, jaw: 0.8, crouch: -0.1 }, 4); Sound.play('windup', 1);
      yield* crewSay(S, 'c7slam', ['p2', "Both fists up! It's going to hit the water!", { hold: 0.5 }]);
      S.kanim(K, { slam: -0.3, lean: 0.45, crouch: 0.6, jaw: 1 }, 26); yield* S.wait(0.15);
      const [sx, sz] = K.local(270 * sc), ex = M.x, ez = M.z, hz = [];
      FX3.splash(sx, sz, 90, 2.6); FX3.embers(sx, 60, sz, 30); FX3.flash(sx, 60, sz, 260, '#ff8a2a'); Sound.play('boom', 1.6); Sound.play('quake', 1); Cam.shake(0.9); World.flash = Math.max(World.flash, 0.25);
      // the same lava geysers as the fight (red circles, then a column of fire), only harmless here: they wait for the button, then go off one by one toward the robot
      for (let i = 0; i < 6; i++) { const u = (i + 1) / 6, h = { by: K, kind: 'geyser', x: lerp(sx, ex, u), z: lerp(sz, ez, u), r: 120, warn: 99, dmg: 0 }; f.hazard(h); hz.push(h); }
      const out = yield* S.qte({ type: 'press', act: 'dash', time: 1.2, slow: 0.2, label: 'DASH OUT OF THE ERUPTION!', glow: '#ff7a1a' });
      hz.forEach((h, i) => { h.warn = h.t + 0.05 + i * 0.08; });
      const c = S.grip(M);
      if (out) { const px = -(ez - sz), pz = ex - sx; c.cy = yawTo(px, pz); c.mv = [0, 1]; c.taps.add('dash'); yield* S.wait(0.4); c.mv = [0, 0]; f.storyFx = { sync: 20 }; }
      else { yield* S.wait(0.45); M.set('down'); const d = Math.hypot(M.x - K.x, M.z - K.z) || 1; M.vx = (M.x - K.x) / d * 500; M.vz = (M.z - K.z) / d * 500; M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.3; Sound.play('hurt'); Cam.shake(0.8); f.storyFx = {}; }
      S.kanim(K, { slam: 0, lean: 0.05, crouch: 0, jaw: 0.3 }, 3);
      yield* S.wait(0.5);
      yield* (out ? crewSay(S, 'c7dodge', ['p2', 'Ha! Too slow, lava lamp!']) : crewSay(S, 'c7hit', ['p1', 'Hot. HOT. Okay. That was hot.']));
      yield* S.until(() => M.state !== 'down', 2.5);
      S.cam({ dur: 3.4, from: { p: cAt(M, -260, 200, 230), l: cHead(K) }, to: { p: cAt(M, -220, 180, 200), l: cHead(K) }, fov: [44, 40] });
      yield* crewSay(S, 'c7tip', ['p2', 'Plain punches just bounce off that crust. Hit it HEAVY: rocket punch, {W}, throws. Crack it open!']);
      yield* S.line('cmd', 'Tidebreaker, you are weapons free. ENGAGE!');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0], cx = A3.cx, cz = A3.cz;
      S.grip(M); S.kanim(K, { heat: 0, crust: 1, crack: 0, vent: 0 }, 0.7); // the lava cools back into stone
      yield* orbitDeath(S, K, 'Target down. Cinder Point is safe.');
      let st = 0; S.task(r => { st += r; if (chance(0.1)) FX3.smoke(K.x + rand(-180, 180), rand(10, 120), K.z + rand(-180, 180), 1, 'rgba(96,90,88,0.2)', 1.1); return st > 10; }); // the lava cools to stone under a blanket of steam
      Music.play('title'); S.pose(M, SP.fist);
      { const dx = K.x - M.x, dz = K.z - M.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl, mx = (M.x + K.x) / 2, mz = (M.z + K.z) / 2, sd = (cx - mx) * -uz + (cz - mz) * ux >= 0 ? 1 : -1, px = -uz * sd, pz = ux * sd; // side-on to the line between them, on the open-water side
        S.cam({ dur: 7, from: { p: [mx + px * 1180 - ux * 140, 150, mz + pz * 1180 - uz * 140], l: [mx, 230, mz] }, to: { p: [mx + px * 1020 - ux * 60, 190, mz + pz * 1020 - uz * 60], l: [mx, 220, mz] }, fov: [46, 40] }); } // a two-shot: the robot and the steaming rock it made
      yield* crewSay(S, 'c7win', ['p2', "Look at it. It's cooling off. Just a big rock again."], ['p1', 'A big rock that punches.'], ['p2', 'PUNCHED. Past tense.']);
      Music.play('tension'); S.pose(M, SP.stand);
      S.cam({ dur: 8, from: { p: cAt(M, -320, 280, 170), l: [cx + 1900, 420, cz - 3600] }, to: { p: cAt(M, -260, 250, 120), l: [cx + 1900, 380, cz - 3600] }, fov: [44, 34] });
      yield* S.line('doc', 'Commander... the seismographs. That was not the only thing down there.');
      yield* S.line('cmd', 'How many?');
      yield* S.line('doc', "Everything HADAL kept asleep down there. And it's all waking up.", { hold: 2.4 });
    },
  },
  { // ===== 8: PRISMANTIS =====
    id: 'prismantis', title: 'GLASS HOUSES', sub: 'GLASSWATER SHALLOWS  ·  11:20', col: '#7affe6', music: 'fight_fog',
    radio: { start: [['cmd', 'It punches FAST. Block the club, then step back before the bubble pops!']], phase2: [['doc', 'Its eyes are charging! When they flash, BLOCK or turn away!']], phase3: [['cmd', "It's curling into its shell! Sidestep the roll, then hit it while it's dizzy!"]] },
    clash: { label: 'CATCH THE CLUBS!', act: 'punch', need: 16, anim: { clubN: 1.1, clubF: 1.1, cock: 0, rear: 0.6, eyes: 1, jaw: 1 }, line: ['p2', "It's hammering on our cockpit glass!"], win: ['p1', 'My turn!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      const dome = S.prop('dome', { kind: 'dome', x: cx + 1250, z: cz - 1500, s: 1.9 }); // the reef station: one big dome and two small ones
      S.prop('dome2', { kind: 'dome', x: cx + 1900, z: cz - 1150, s: 1.1 }); S.prop('dome3', { kind: 'dome', x: cx + 650, z: cz - 1900, s: 0.9 });
      f.solid = E => ACT2.domes(f, E); f.solidK = E => ACT2.domes(f, E); // the domes are solid for the whole chapter, fight included
      M.x = cx; M.z = cz + 900; M.yaw = Math.PI / 2; S.grip(M);
      S.gripK(K); K.set('cine'); K.x = cx + 520; K.z = cz - 300; K.y = -650; K.yaw = yawTo(M.x - K.x, M.z - K.z);
      Music.play('tension');
      yield* S.title('8  ·  ACT II', 'GLASS HOUSES', 'GLASSWATER SHALLOWS  ·  11:20', '#7affe6');
      S.cam({ dur: 9, from: { p: [cx - 1500, 380, cz + 2300], l: [dome.x, 120, dome.z] }, to: { p: [cx - 1150, 320, cz + 1900], l: [dome.x, 140, dome.z] }, fov: 48 });
      yield* S.line('cmd', 'Glasswater Shallows. Sixty scientists in glass domes on the reef, and something out there is breaking the glass.');
      yield* crewSay(S, 'c8sun', ['p2', 'Sunshine. Turquoise water. Coral. ...Why does that make me MORE nervous?']);
      S.walk(M, cx, cz + 520, { speed: 0.55 });
      S.cam({ dur: 7, from: { p: () => [M.x - 380, 170, M.z + 260], l: cHead(M, -40) }, to: { p: () => [M.x - 320, 160, M.z + 200], l: cHead(M, -30) }, fov: [46, 42], sway: 5 });
      Sound.play('sonar'); yield* S.wait(1.2);
      yield* S.line('doc', 'Something is moving under the reef. Fast. Faster than anything that big has any right to be.');
      // it bursts out of the shallows and lands right in front of the robot
      const x0 = K.x, z0 = K.z, d0 = Math.hypot(M.x - x0, M.z - z0) || 1, stop = K.rad + M.rad + 420, x1 = M.x - (M.x - x0) / d0 * stop, z1 = M.z - (M.z - z0) / d0 * stop;
      FX3.splash(x0, z0, 90, 2.6); Sound.play('splash', 2.4); Sound.play('whoosh', 1.4); cueSting('reveal');
      S.kanim(K, { crouch: -0.4, clubN: 1.2, clubF: 1.2, rear: 1, eyes: 0.6 }, 10);
      const leap = { u: 0 };
      S.task(r => { leap.u = Math.min(1, leap.u + r * f.slow / 1.1); const u = leap.u; K.x = lerp(x0, x1, easeInOut(u)); K.z = lerp(z0, z1, easeInOut(u)); K.y = lerp(-650, 0, Math.min(1, u * 3)) + Math.sin(u * Math.PI) * 480; K.yaw = yawTo(M.x - K.x, M.z - K.z);
        if (u >= 1) { K.y = 0; FX3.splash(K.x, K.z, 80, 2.4); FX3.ring(K.x, K.z, 300, 'rgba(220,255,250,0.7)'); Sound.play('boom', 1.2); Cam.shake(0.7); return true; } });
      S.cam({ dur: 2.6, from: { p: cAt(M, -700, 160, 420), l: () => [K.x, K.y + 220, K.z] }, to: { p: cAt(M, -640, 150, 380), l: () => [K.x, K.y + 220, K.z] }, fov: [52, 46] });
      yield* S.until(() => leap.u >= 1, 2.5);
      S.kface(K, M); S.kanim(K, { crouch: 0.3, clubN: -0.2, clubF: -0.2, rear: 0.4, cock: 1, eyes: 0.3 }, 8);
      S.cam({ dur: 3.2, from: { p: cAt(K, 720, 300, 600), l: cHead(K) }, to: { p: cAt(K, 640, 280, 520), l: cHead(K) }, fov: [40, 35], sway: 6 }); // its face, from off to the side (the robot is right in front of it)
      yield* S.wait(0.3); K.roar(1, 1.3); slamMonster(K); yield* S.wait(0.4);
      yield* S.line('doc', "A mantis shrimp. A GIANT mantis shrimp! Its punch is so fast it makes the water boil. And those eyes see colors we don't even have names for.");
      // the flash
      S.kanim(K, { eyes: 1, rear: 0.7 }, 6); Sound.play('charge', 1.2); M.cineFace = K;
      S.cam({ dur: 2.4, from: { p: cAt(M, -420, 300, 330), l: cHead(K) }, to: { p: cAt(M, -360, 280, 290), l: cHead(K) }, fov: [42, 36] });
      yield* crewSay(S, 'c8eyes', ['p2', 'Its eyes are lighting up. Why are its eyes lighting up?!', { hold: 0.4 }]);
      const blocked = yield* S.qte({ type: 'press', act: 'block', time: 1.1, slow: 0.2, label: 'BLOCK THE FLASH!', glow: '#7affe6' });
      { const h = K.hurtSpheres(), e = h[h.length - 1] || K.aimPoint(); World.flash = 1; FX3.flash(e.x, e.y, e.z, 900, '#ffffff', 0.4); FX3.shock(e.x, e.y, e.z, 700, '#ff9af0'); Sound.play('zap', 1.2); Sound.play('glass', 1); }
      S.kanim(K, { eyes: 0.3, rear: 0.2 }, 4);
      if (blocked) { S.pose(M, SP.block); f.storyFx = { sync: 20 }; yield* S.wait(0.6); yield* crewSay(S, 'c8block', ['p2', 'Visor tint on! Nice try, disco shrimp.']); S.unpose(M); }
      else { CFX.flash('#ffffff', 1.4); M.set('hurt'); M.stun = 1.1; M.flashT = 0.2; Sound.play('hurt'); f.storyFx = {}; yield* S.wait(0.8); yield* crewSay(S, 'c8blind', ['p1', "I can't see! ...I can see. Everything is purple, but I can see."]); }
      S.cam({ dur: 3, from: { p: cAt(M, -400, 260, 320), l: cHead(K) }, to: { p: cAt(M, -340, 240, 280), l: cHead(K) }, fov: [44, 40] });
      yield* crewSay(S, 'c8tip', ['p2', 'When its eyes flash, BLOCK or look away. And when its punch boils the water, step back before the bubble pops!']);
      yield* S.line('cmd', 'Weapons free, Tidebreaker. And mind the reef.');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0];
      S.grip(M); yield* orbitDeath(S, K, 'Target down. The reef station is safe.');
      Music.play('title'); S.pose(M, SP.fist); heroShot(S, M);
      yield* crewSay(S, 'c8win', ['p2', 'Sixty scientists. Zero broken domes.'], ['p1', 'One cracked dome.'], ['p2', 'Zero broken. ONE cracked. I stand by my number.']);
      Music.play('tension'); S.pose(M, SP.stand);
      S.cam({ dur: 8, from: { p: cAt(M, 560, 170, -420), l: cHead(M, -40) }, to: { p: cAt(M, 500, 150, -370), l: cHead(M, -30) }, fov: [42, 38] });
      yield* S.line('doc', 'Commander. The deep sensors in the Black Trench just went dark. All of them. At once.');
      yield* S.line('cmd', 'Damaged?');
      yield* S.line('doc', 'No. Something down there is eating the light.', { hold: 2.4 });
    },
  },
  { // ===== 9: LUMENFANG =====
    id: 'lumenfang', title: 'LIGHTS OUT', sub: 'THE BLACK TRENCH  ·  00:00', col: '#6ad8ff', music: 'boss',
    radio: { start: [['cmd', "Don't follow the lure! When it sways, BLOCK or dash away from it."]], phase2: [['doc', 'It can kill the city lights! In the dark, watch the lure. That light is your target.']], phase3: [['cmd', "It's desperate! Watch the water: it attacks from below!"]] },
    clash: { label: 'HOLD ITS JAWS OPEN!', act: 'punch', need: 18, anim: { gape: 1, lure: 1.5, lean: 0.4, jaw: 1 }, line: ['p2', "It's trying to swallow us WHOLE!"], win: ['p1', 'Spit. Us. OUT!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      M.x = cx; M.z = cz + 900; M.yaw = Math.PI / 2; S.grip(M);
      S.gripK(K); K.set('cine'); K.x = cx - 400; K.z = cz - 1900; K.yaw = yawTo(M.x - K.x, M.z - K.z); K.a.dive = 1; K.y = -140; S.kanim(K, { dive: 1, lure: 1.2, swim: 0.6 }, 6);
      Music.play('tension');
      yield* S.title('9  ·  ACT II', 'LIGHTS OUT', 'THE BLACK TRENCH  ·  00:00', '#6ad8ff');
      S.cam({ dur: 9, from: { p: [cx + 1500, 460, cz + 2400], l: [cx, 220, cz - 2600] }, to: { p: [cx + 1150, 400, cz + 1950], l: [cx, 200, cz - 2600] }, fov: 50 });
      yield* S.line('cmd', 'The Black Trench. The deepest water on the coast, and half a city sits right on its edge.');
      yield* S.line('doc', 'Every sensor down there is dead. Whatever this is, it hunts in the dark.');
      S.walk(M, cx, cz + 560, { speed: 0.5 });
      // a little blue light in the water, drifting closer (its glow shows through the sea)
      S.kgo(K, cx - 120, cz - 900, 260);
      S.task(() => { if (K.a.dive < 0.5) return true; if (chance(0.3)) { const o = AFTER3.lureOrb(K); FX3.puff(o.x, o.y, o.z, '#7fe8ff', 50, 0.5); } }); // the lure bobs above the water
      S.cam({ dur: 8, from: { p: () => [M.x + 300, 200, M.z + 420], l: () => [K.x, 40, K.z] }, to: { p: () => [M.x + 250, 190, M.z + 360], l: () => [K.x, 30, K.z] }, fov: [44, 36], sway: 5 });
      yield* crewSay(S, 'c9dark', ['p2', 'There. Out in the water. A little blue light.'], ['p2', "It's... kind of pretty."], ['p1', 'Everything pretty down there wants to eat you.']);
      // the blackout: the city grid dies, one district after another
      K.mem.darkT = 99; Sound.play('powerdown', 1.2); World.flash = 0.2;
      S.cam({ dur: 6, from: { p: cAt(M, -320, 300, 200), l: [cx, 220, cz - 3200] }, to: { p: cAt(M, -260, 280, 170), l: [cx, 200, cz - 3200] }, fov: [48, 42] });
      yield* S.line('cmd', "We just lost the grid! The whole city's gone dark!");
      yield* S.wait(0.6);
      M.cineFace = K; S.cockpit(true);
      yield* crewSay(S, 'c9cockpit', ['p2', 'Cockpit lights on low. {P}... I really, really do not love the dark.']);
      // it surfaces right in front of the robot, lure blazing
      { const d = Math.hypot(K.x - M.x, K.z - M.z) || 1, stop = K.rad + M.rad + 700; S.kgo(K, M.x + (K.x - M.x) / d * stop, M.z + (K.z - M.z) / d * stop, 460); }
      yield* S.until(() => !K.cineGo, 4);
      S.kface(K, M); S.kanim(K, { dive: 0, lure: 1.5, gape: 0.3, swim: 0.3 }, 3); S.task(r => { K.y = Math.min(0, K.y + r * 240); return K.y >= 0; });
      FX3.splash(K.x, K.z, 100, 2.8); Sound.play('splash', 2.4); cueSting('reveal');
      S.task(() => { if (K.a.dark < 0.3 || K.state === 'dead') return true; if (typeof R3 !== 'undefined' && R3 && R3.on && R3.flashAt3) { const o = AFTER3.lureOrb(K); R3.flashAt3(o.x, o.y, o.z, '#7fe8ff', 0.5); } }); // in the dark its own lantern lights its face
      const faceL = () => { const h = cineHead(K), o = AFTER3.lureOrb(K); return [lerp(h[0], o.x, 0.35), lerp(h[1], o.y, 0.35), lerp(h[2], o.z, 0.35)]; };
      S.cam({ dur: 3.6, from: { p: cAt(K, 900, 230, -720), l: faceL }, to: { p: cAt(K, 820, 210, -650), l: faceL }, fov: [42, 36], sway: 6 }); // its face and lure, from off to the side (the robot is in front of it)
      yield* S.until(() => K.y >= -1, 2.5); K.roar(1.3, 0.7); slamMonster(K); yield* S.wait(0.5);
      yield* S.line('doc', 'An angler. That light is bait. It turns everything else dark, so the lure is all you can see... and then you swim right into its mouth.');
      // the lure: the robot starts to drift toward the jaws
      S.kanim(K, { lure: 1.6, gape: 0.5 }, 4); Sound.play('sonar');
      let sw = 0; const pull = { on: true };
      S.task(r => { sw += r; S.kanim(K, { lureX: Math.sin(sw * 3) * 0.9, lureY: Math.cos(sw * 2.2) * 0.6 }, 14); return !pull.on; });
      S.task(r => { if (!pull.on) return true; const dx = K.x - M.x, dz = K.z - M.z, d = Math.hypot(dx, dz) || 1, stop = K.rad + M.rad + 220; if (d > stop) { const s = Math.min(d - stop, 75 * r); M.x += dx / d * s; M.z += dz / d * s; } });
      { const sa = yawTo(M.x - K.x, M.z - K.z) - Math.PI / 2; // from the side: the robot, the lure and the jaws in one frame
        S.cam({ orbit: mid2(M, K), a: [sa - 0.22, sa - 0.06], d: [1500, 1320], h: [340, 300], l: () => { const m = mid2(M, K)(); return [m[0], 250, m[2]]; }, dur: 5, fov: [44, 40] }); }
      yield* crewSay(S, 'c9lure', ['p2', "{P}, we're drifting toward it! Why are we drifting toward it?!", { hold: 0.4 }]);
      const free = yield* S.qte({ type: 'hold', act: 'block', hold: 1.3, time: 3.4, slow: 0.4, label: 'RESIST THE LURE!  HOLD BLOCK', glow: '#6ad8ff' });
      pull.on = false; S.kanim(K, { lureX: 0, lureY: 0 }, 3);
      if (free) { S.pose(M, SP.brace); FX3.shock(M.x, 200, M.z, 400, '#6ad8ff'); Sound.play('parry'); f.storyFx = { sync: 25 }; S.kanim(K, { gape: 0, lure: 0.8 }, 5); yield* S.wait(0.5); yield* crewSay(S, 'c9free', ['p2', 'Ha! Not today, fish lamp!']); S.unpose(M); }
      else {
        S.kanim(K, { gape: 1, lean: 0.4 }, 14); Sound.play('whoosh', 1.4); yield* S.wait(0.3);
        M.set('down'); const d = Math.hypot(M.x - K.x, M.z - K.z) || 1; M.vx = (M.x - K.x) / d * 600; M.vz = (M.z - K.z) / d * 600; M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.3; Sound.play('hurt'); Sound.play('clang', 1.4); Cam.shake(0.9);
        S.kanim(K, { gape: 0, lean: 0 }, 5); f.storyFx = {}; yield* S.wait(0.8); yield* crewSay(S, 'c9bit', ['p1', 'It BIT us. It actually bit us.']); yield* S.until(() => M.state !== 'down', 2.5);
      }
      // backup power: the lights come back (for now)
      K.mem.darkT = 0; Sound.play('powerup', 1);
      S.cam({ dur: 3.4, from: { p: cAt(M, -260, 200, 230), l: cHead(K) }, to: { p: cAt(M, -220, 180, 200), l: cHead(K) }, fov: [44, 40] });
      yield* S.line('cmd', 'Backup power coming online. If it kills the grid again, that lure will be the only light out there.');
      yield* crewSay(S, 'c9tip', ['p2', "So when it goes dark, watch the lure: that light is our target. And DON'T walk toward it!"]);
      yield* S.line('cmd', 'Last one, Tidebreaker. Light it up.');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0], cx = A3.cx, cz = A3.cz;
      K.mem.darkT = 0; S.grip(M); if (Music.stop) Music.stop(1.5);
      S.cam({ orbit: K, rel: K, a: [0.5, 1.0], d: [1500, 1300], h: [380, 320], l: () => [K.x, Math.max(60, K.y + 160), K.z], dur: 6, fov: 46 });
      yield* S.wait(1.6); S.kanim(K, { lure: 0 }, 1.2); // the lantern fades out
      yield* crewSay(S, 'c9over', ['p2', "Its light's going out...", { hold: 1.4 }]);
      yield* S.line('cmd', 'Target down.');
      Music.play('heroic'); Sound.play('powerup', 1.2); S.pose(M, SP.stand);
      S.cam({ dur: 8, from: { p: cAt(M, -340, 260, 220), l: [cx, 320, cz - 4200] }, to: { p: cAt(M, -280, 240, 180), l: [cx, 300, cz - 4200] }, fov: [46, 40] });
      yield* S.line('doc', 'Commander... every sensor in the trench just came back on. And they read... nothing. Quiet. The real kind of quiet.');
      yield* S.line('cmd', 'Aftershocks?');
      yield* S.line('doc', "Settling. The sea floor is going back to sleep. I think it's finally over.");
      // ...dawn
      S.fadeCol = '#000000'; S.fadeWant = 1; S.fadeSpd = 1.2; yield* S.wait(1.3);
      for (const Q of f.kaijus) Q.gone = true; f.seaGlow = null;
      World.init('dawn'); Sound.setRain(0);
      S.pose(M, SP.stand); Music.play('title');
      S.cam({ dur: 12, from: { p: cAt(M, 700, 170, 420), l: cHead(M, -130) }, to: { p: cAt(M, 600, 150, 340), l: cHead(M, -110) }, fov: [40, 36] }); // close in, so no tower stands between the camera and the robot
      S.fadeSpd = 0.4; S.fadeWant = 0; yield* S.wait(2.6);
      yield* crewSay(S, 'c9home', ['p2', "Hey, {P}. Let's go home. For real this time."], ['p1', 'For real this time.', { hold: 2 }]);
      yield* S.line('cmd', 'Harbor Control to Tidebreaker. The coast is quiet. Come on home.');
      Music.play('ending'); S.pose(M, SP.fist);
      S.cam({ dur: 9, from: { p: cAt(M, 700, 90, 300), l: cHead(M, 0) }, to: { p: cAt(M, 1250, 950, 700), l: () => [M.x, 700, M.z - 2400] }, fov: [44, 52], ease: 'io' });
      yield* S.wait(1.6); yield* crewSay(S, 'c9epi', ['narr', 'The sea floor settled that winter.'], ['narr', 'AEGIS-7 went back on its monument. Juno made them evict the pigeons first.', { hold: 2.6 }]);
      yield* S.wait(0.6); S.bigTitle('TIDEBREAKER', 'THE DEEP IS QUIET'); yield* S.wait(5);
    },
  },
);
INTERLUDES[6] = [['cmd', 'Cinder Point is cooling down. So is that rock monster. Good work.'], ['doc', 'I have been reading the sea floor. When the Rift collapsed it shook the whole coast. Like knocking on a door that had been shut for ten thousand years.'], ['p2', 'And something answered.'], ['doc', 'Several somethings. The next one is heading for Glasswater Shallows. In broad daylight.']];
INTERLUDES[7] = [['doc', 'That shrimp could see colors we cannot even imagine. I wanted to study it. Then it punched my drone.'], ['cmd', 'Focus, Doctor.'], ['doc', 'Right. The last signal is rising out of the Black Trench. It is old, it is deep, and it switches off every light on the coast as it comes up.'], ['p2', "{P}... I don't love the dark."], ['p1', 'Then we bring the light.'], ['cmd', 'Last one, Tidebreaker. Bring them home.']];

// ---------- every crew's own version of the big beats (JUNO, AEGIS-7's co-pilot, says the default lines in the scenes) ----------
Object.assign(CREWS.anvil.lines, { // BEAR: came out of retirement for this
  c7call: [['p2', 'Three weeks. I lasted three weeks of retirement, kid.'], ['p1', 'You missed it.'], ['p2', 'I missed the COFFEE. ...Okay. I missed it.']],
  c7tip: [['p2', "That crust is armor, kid. Plain punches won't do it. Hit it HEAVY: rocket punch, {W}, throw something big at it."]],
  c7win: [['p2', 'Rock, meet hammer. ...I am too old to be this happy about punching a volcano.']],
  c8sun: [['p2', 'Sunshine, clear water, a pretty reef. Thirty years on the job, and nothing good ever happened on a nice day.']],
  c8win: [['p2', 'Sixty scientists, all safe. Somebody owes us a fruit basket.']],
  c9dark: [['p2', 'A light in the water at midnight. Kid, every old sailor knows that story.'], ['p1', 'How does it end?'], ['p2', 'Badly. For the fish, this time.']],
  c9home: [['p2', "That's it, kid. I mean it this time. Hanging up the helmet."], ['p1', 'You said that last time.'], ['p2', 'And I meant it LESS last time.', { hold: 2 }]],
  c9epi: [['narr', 'Bear retired again. This time it stuck.'], ['narr', 'He still brings the coffee. Two cups now: one for the repair crews, and one for you.', { hold: 2.6 }]],
  i6: [['p2', 'Something answered. And I was just getting good at fishing.']],
  i7: [['p2', 'Kid. You scared of the dark?'], ['p1', 'Are you?'], ['p2', "Terrified. Let's go turn the lights back on."]],
});
Object.assign(CREWS.kestrel.lines, { // SPARROW: the scoreboard was supposed to be finished
  c7call: [['p2', '{P}! The scoreboard was DONE. Framed! On the wall!'], ['p1', 'Get a bigger frame.'], ['p2', "...Okay. That's fair."]],
  c7tip: [['p2', 'Punches bounce off that crust! Rocket punch, {W}, throws: hit it HEAVY and crack it!']],
  c7win: [['p2', 'SEVEN! Seven for seven! The frame is officially too small.']],
  c8sun: [['p2', 'Daylight, clear water, perfect visibility. Finally, a fight people can actually SEE me win.']],
  c8win: [['p2', "Eight! And that shrimp was FAST. I respect it. I'm still faster."]],
  c9dark: [['p2', 'A light out in the water...'], ['p1', "Don't race it."], ['p2', "I wasn't going to race it. ...I was a LITTLE going to race it."]],
  c9home: [['p2', 'Nine for nine. ...Hey, {P}. Fly us home slow. I want to see the lights come back.', { hold: 2.2 }]],
  c9epi: [['narr', 'Sparrow needed a bigger scoreboard.'], ['narr', 'The last line on it is still the same: EVERYBODY CAME HOME.', { hold: 2.6 }]],
  i6: [['p2', 'And something answered. Good. The scoreboard was looking lonely.']],
  i7: [['p2', "{P}... I don't love the dark. You can't see how fast you're going."], ['p1', 'Then we bring the light.']],
});
Object.assign(CREWS.orca.lines, { // MARLOW: the sea told him first
  c7call: [['p2', 'I was diving off Cinder Point last week, {P}. The water was warm. Too warm.'], ['p1', 'You knew?'], ['p2', 'The sea told me. I should have listened sooner.']],
  c7tip: [['p2', 'Its skin is stone, {P}. Hit it HEAVY: rocket punch, {W}, a good throw. Crack the shell and the fire shows through.']],
  c7win: [['p2', 'Sleep now, old one. The sea is cool again.']],
  c8sun: [['p2', 'I know this reef. I dove it as a boy. ...Something down there is breaking it.']],
  c8win: [['p2', 'The reef will heal. Reefs always do, if we give them time.']],
  c9dark: [['p2', 'An angler. I have seen little ones, deep down. A tiny lantern in the black.'], ['p1', 'Little ones?'], ['p2', 'Very little ones.']],
  c9home: [['p2', 'Listen, {P}. ...Just waves. Now the sea sounds like the sea. Let us go home.', { hold: 2.2 }]],
  c9epi: [['narr', 'Marlow dives the Black Trench now, with a lamp of his own.'], ['narr', 'He says the deep is not empty. Only sleeping. And it sleeps well.', { hold: 2.6 }]],
  i6: [['p2', 'The sea floor held its breath for a very long time. Now it is breathing out.']],
  i7: [['p2', 'The Black Trench. Even divers do not go there, {P}.'], ['p1', 'We are not diving today.']],
});
Object.assign(CREWS.halberd.lines, { // IRIS: pulled out of a tournament
  c7call: [['p2', 'They pulled me out of a tournament, {P}. I was winning.'], ['p1', 'For once.'], ['p2', '...I was ALMOST winning.']],
  c7tip: [['p2', 'A guard of stone. Do not tickle it, {P}. Break it: rocket punch, {W}, a throw. Then strike the flesh beneath.']],
  c7win: [['p2', 'Heavy. Slow. Strong. A brute, not a duelist. Well fought.']],
  c8sun: [['p2', 'Look at the light on the water. A beautiful day for a duel.']],
  c8win: [['p2', 'The fastest blade I have ever faced. And still it lost. Footwork, {P}. Always footwork.']],
  c9dark: [['p2', 'A light in the dark, swaying. Like a feint.'], ['p1', 'A feint?'], ['p2', 'It wants you to watch the light. So we watch the jaws.']],
  c9home: [['p2', 'The match is over, {P}. For real this time. ...Thank you for the dance.', { hold: 2.2 }]],
  c9epi: [['narr', 'Iris went back to her tournament.'], ['narr', 'She won it this time. She says she had good practice.', { hold: 2.6 }]],
  i6: [['p2', 'Something answered. Then we answer back.']],
  i7: [['p2', "A duel in the dark, {P}. Listen. Feel. Don't trust your eyes."], ['p1', 'Then we bring the light.']],
});
Object.assign(CREWS.tempest.lines, { // DUNE: had to update a number
  c7call: [['p2', 'Monsters since the Rift closed: zero. ...Correction: one.'], ['p1', 'Rough night?'], ['p2', 'I had to update a number. I HATE updating numbers.']],
  c7tip: [['p2', 'That crust soaks up about eighty percent of a light hit. Heavy hits do the job: rocket punch, {W}, throws. Crack it, then fire.']],
  c7win: [['p2', 'Target cooled. Surface temperature dropping. My favorite kind of chart.']],
  c8sun: [['p2', 'Visibility: perfect. Sun at our backs. Odds just went up eleven percent.']],
  c8win: [['p2', 'It punched at eighty kilometers an hour. We punched harder. That is not an opinion. That is data.']],
  c9dark: [['p2', 'One light source. Moving. Two hundred meters out.'], ['p1', "It's coming closer."], ['p2', "Correction: it's coming FASTER."]],
  c9home: [['p2', "Signals: zero. Aftershocks: zero. ...Let's go home, {P}. I'm not rounding anything this time.", { hold: 2.2 }]],
  c9epi: [['narr', 'Dune ran the numbers one last time.'], ['narr', 'Monsters since the deep went quiet: zero. She checks it every morning anyway.', { hold: 2.6 }]],
  i6: [['p2', 'And something answered. I am adding a column to the spreadsheet.']],
  i7: [['p2', 'Visibility in the trench: zero. I hate that number.'], ['p1', 'Then we bring the light.']],
});
Object.assign(CREWS.solaris.lines, { // NOVA: she heard them waking
  c7call: [['p2', '{P}... I heard it again last night. Not the old core. Something older. Waking up.']],
  c7tip: [['p2', 'Cold stone over fire. Light hits only scratch it. Hit it HEAVY: rocket punch, {W}, throws. Let the fire out.']],
  c7win: [['p2', 'It was so old, {P}. It was only angry that we woke it.']],
  c8sun: [['p2', 'Something here sees in colors I can only hear. It is singing very, very fast.']],
  c8win: [['p2', 'Its song stopped. ...I hope it sleeps somewhere bright.']],
  c9dark: [['p2', 'That light is singing, {P}. A lullaby.'], ['p1', 'Should I be worried?'], ['p2', 'It sings it to its food.']],
  c9home: [['p2', 'Listen, {P}. ...Nothing. The whole deep is asleep. Let us go home.', { hold: 2.2 }]],
  c9epi: [['narr', 'Nova still listens to the sea at night.'], ['narr', 'She says it hums now. Like something sleeping well.', { hold: 2.6 }]],
  i6: [['p2', 'Something answered. Many somethings. And they are all so very old.']],
  i7: [['p2', '{P}... down there it is so dark that even the songs are quiet.'], ['p1', 'Then we bring the light.']],
});
Object.assign(CREWS.custom.lines, { // ECHO: the onboard AI
  c7call: [['p2', 'Good evening, {P}. ECHO is online. I was dreaming about the bad landing.'], ['p1', 'AIs dream?'], ['p2', 'I do now. Thank you for asking.']],
  c7tip: [['p2', 'Analysis: the crust blocks light punches. Recommendation: heavy hits. Rocket punch, {W}, throws. Crack it, then punch the soft parts. Very scientific.']],
  c7win: [['p2', 'Volcano: punched. Friendship level with pilot: increased again.']],
  c8sun: [['p2', 'Sunlight detected. Solar panels: happy. ECHO: happy.']],
  c8win: [['p2', 'It saw colors ECHO cannot see. ECHO is a little jealous. Only a little.']],
  c9dark: [['p2', 'Light source detected in the water. Pretty. Suspicious. Pretty suspicious.'], ['p1', 'Keep an eye on it.'], ['p2', 'I have many eyes. All of them are on it.']],
  c9home: [['p2', "Signal: zero. Lights: on. Mission: complete. ...Let's go home, {P}. I remember the way now.", { hold: 2.2 }]],
  c9epi: [['narr', 'ECHO added three new files to permanent memory.'], ['narr', 'Its favorite is still the first landing. The bad one.', { hold: 2.6 }]],
  i6: [['p2', 'Something answered. ECHO did not know the sea floor could answer.']],
  i7: [['p2', '{P}, ECHO does not like the dark. ECHO has no light sensors in the back.'], ['p1', 'Then we bring the light.']],
});

// ---------- medals and their paint jobs ----------
MEDALS.push(
  { id: 'molten', name: 'COLD SHOULDER', desc: 'Defeat SCORIA.', reward: 'paint_magma', rname: 'MAGMA PAINT' },
  { id: 'glass', name: 'SHATTERPROOF', desc: 'Defeat PRISMANTIS.', reward: 'paint_prism', rname: 'PRISM PAINT' },
  { id: 'lantern', name: 'LAMPLIGHTER', desc: 'Defeat LUMENFANG.', reward: 'paint_lantern', rname: 'LANTERN PAINT' },
  { id: 'aftershock', name: 'THE DEEP IS QUIET', desc: 'Beat Act II: AFTERSHOCK.' },
);
{ const m = MEDALS.find(x => x.id === 'monster'); if (m) m.need = BOSSES.length; } // play every monster: all nine now
PAINTS.push(
  { id: 'magma', name: 'MAGMA', main: '#2a1a16', dark: '#0e0806', light: '#5a3a2a', trim: '#ff9a3a', glow: '#ff6a1a', accent: '#ffd23a', unlock: 'paint_magma' },
  { id: 'prism', name: 'PRISM', main: '#cfe8f0', dark: '#4a7a8a', light: '#ffffff', trim: '#ff7ad8', glow: '#7affe6', accent: '#ffd23a', unlock: 'paint_prism' },
  { id: 'lantern', name: 'LANTERN', main: '#0e1420', dark: '#04060a', light: '#22304a', trim: '#7fe8ff', glow: '#7fe8ff', accent: '#ffffff', unlock: 'paint_lantern' },
);
{
  const onWin0 = Medals.onWin;
  Medals.onWin = function (f) {
    onWin0.call(this, f);
    if (Run.mode === 'training' || (f.me && f.me.team === 'kaiju')) return;
    const ks = f.kaijus || (f.kaiju ? [f.kaiju] : []), beat = id => ks.some(k => k.def && k.def.id === id);
    if (beat('scoria')) this.give('molten'); if (beat('prismantis')) this.give('glass'); if (beat('lumenfang')) this.give('lantern');
  };
}

// ---------- chapter select: Act I and Act II, one compact list ----------
Object.assign(ChapterSelectScene.prototype, {
  open(i) { // Act I: as far as you got (all of it once beaten). Act II: opens with the Act I credits, then as far as you got
    const d = Save.data, sm = d.storyMax || 0;
    if (i < ACT2_START) return !!d.clears || i <= sm;
    if (d.clears2) return true;
    return i === ACT2_START ? !!(d.clears || d.act2) || sm >= i : sm >= i;
  },
  rowY(j) { return j < ACT2_START ? 150 + j * 50 : j < CHAPTERS.length ? 482 + (j - ACT2_START) * 50 : 642; },
  rowAt(mx, my) { for (let j = 0; j <= CHAPTERS.length; j++) if (Math.abs(mx - W / 2) < 380 && Math.abs(my - this.rowY(j)) < 23) return j; return -1; },
  enter() { this.t = 0; this.sel = 0; Music.play('hangar'); },
  update(dt) {
    this.t += dt; menuNav(this, CHAPTERS.length + 1);
    if (Input.mouse.moved) { Input.mouse.moved = false; const j = this.rowAt(Input.mouse.x, Input.mouse.y); if (j >= 0) this.sel = j; }
    const c = Input.mouse.click ? this.rowAt(Input.mouse.x, Input.mouse.y) : -1; if (c >= 0) this.sel = c;
    if (hit('back')) { Sound.play('ui'); setScene(new TitleScene()); return; }
    if ((hit('confirm') || c >= 0) && this.t > 0.3) {
      if (this.sel === CHAPTERS.length) { Sound.play('ui'); setScene(new TitleScene()); return; }
      if (!this.open(this.sel)) { Sound.play('ui', 3); return; }
      Sound.play('confirm'); Run.startStage = this.sel; setScene(new SelectScene('story'));
    }
  },
  draw() {
    drawHangar(this.t); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    txtGlow('CHAPTER SELECT', W / 2, 62, 40, '#fff', '#3ad7ff', 'center', FONT_D, 1, 8);
    txt('ACT I  ·  THE RIFT', W / 2 - 380, 116, 13, '#9fdcff', 'left', FONT_M, 1, 5);
    txt('ACT II  ·  AFTERSHOCK', W / 2 - 380, 448, 13, '#ffb36a', 'left', FONT_M, 1, 5);
    CHAPTERS.forEach((ch, i) => {
      const y = this.rowY(i), on = this.sel === i, open = this.open(i), b = BOSSES.find(x => x.id === ch.id);
      ctx.fillStyle = on ? 'rgba(20,50,64,0.85)' : 'rgba(8,14,22,0.7)'; ctx.fillRect(W / 2 - 380, y - 21, 760, 42); ctx.fillStyle = open ? ch.col : '#3a424c'; ctx.fillRect(W / 2 - 380, y - 21, 6, 42);
      txt('CHAPTER ' + (i + 1), W / 2 - 356, y - 7, 11, open ? '#9fdcff' : '#56606a', 'left', FONT_M, 1, 3);
      txt(open ? ch.title : i === ACT2_START && !Save.data.clears ? 'LOCKED  ·  BEAT ACT I FIRST' : 'LOCKED', W / 2 - 356, y + 11, 19, open ? (on ? '#ffd23a' : '#fff') : '#56606a', 'left', FONT_D, 1, 2);
      if (open) txt(ch.sub + '  ·  ' + (b ? b.name : ''), W / 2 + 360, y + 3, 13, '#ffd0a0', 'right', FONT_M, 1, 2);
    });
    const bk = this.sel === CHAPTERS.length; txt((bk ? '{>}  ' : '') + 'BACK', W / 2, this.rowY(CHAPTERS.length), 20, bk ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3);
    txt('Later chapters start with some upgrades already fitted.', W / 2, H - 26, 13, '#8ab', 'center', FONT_M, 1, 2);
  },
});

// ---------- the Act II credits ----------
class AftershockCredits extends CreditsScene {
  enter() {
    super.enter(); this.end = 36; const md = MECHS[Run.mech] || MECHS.aegis; // a longer roll than Act I's, so it scrolls a little longer
    this.roll = [['TIDEBREAKER', 64, 'title'], ['ACT II  ·  AFTERSHOCK', 18, 'head'], ['', 30], ['STARRING', 16, 'head'], [Run.pilot + '  ·  PILOT 1', 24], [(md.copilot || crewOf(Run.mech).name) + '  ·  PILOT 2', 24], ['CMDR. HALVERSEN  ·  HARBOR CONTROL', 20], ['DR. MAREN  ·  RIFT RESEARCH', 20], [md.name + '  ·  THE TIDEBREAKER', 20], ['', 30],
      ['THE OLD TITANS', 16, 'head'], ['SCORIA  ·  THE MOLTEN TIDE', 22], ['PRISMANTIS  ·  THE GLASS REAPER', 22], ['LUMENFANG  ·  THE LANTERN BELOW', 22], ['', 30],
      ['YOUR RUN', 16, 'head'], ['TIME  ' + fmtTime(Run.time) + '     SCORE  ' + Run.score, 20], ['GRADES  ' + Run.grades.join('  '), 20], ['DIFFICULTY  ' + DIFF[Run.diff].name, 18], ['', 30],
      ['MADE WITH', 16, 'head'], ['three.js  ·  PeerJS', 18], ['Every robot, monster, sound and song is made by code.', 16], ['', 40], ['THANK YOU FOR PLAYING', 30, 'title2']];
  }
  draw() {
    this.m.pose = poseMix(P({}), P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.2, glow: 0.6 }), easeInOut(clamp((this.t - 2) / 1.5, 0, 1)));
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); R3W.renderEnding(this); R3W.vignette(); } else { World.drawBack(); Cam.apply(); drawMech(this.m); drawParts(false); World.drawWaterFront(); World.drawFront(); }
    const g = ctx.createLinearGradient(W * 0.38, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.7)'); ctx.fillStyle = g; ctx.fillRect(W * 0.38, 0, W * 0.62, H);
    let y = H + 40 - Math.min(this.t, this.end) * 46; const x = W * 0.7;
    for (const [s, size, kind] of this.roll) { if (y > -60 && y < H + 60 && s) { if (kind === 'title' || kind === 'title2') txtGlow(s, x, y, size, '#fff', kind === 'title' ? '#ff9a4a' : '#7fe8ff', 'center', FONT_D, 1, 6); else txt(s, x, y, size, kind === 'head' ? '#ffcf8a' : '#eef4fa', 'center', kind === 'head' ? FONT_M : FONT_D, 1, kind === 'head' ? 6 : 2); } y += size + 22; }
    if (this.t >= this.end - 2) {
      const a = clamp((this.t - this.end + 2) / 1.5, 0, 1); txtGlow('THE DEEP IS QUIET', x, H * 0.36, 44, '#fff', '#7fe8ff', 'center', FONT_D, a, 6);
      txt('EVERY CHAPTER OF BOTH ACTS IS OPEN IN CHAPTER SELECT', x, H * 0.48, 13, '#9fdcff', 'center', FONT_M, a, 3);
      if (this.t > this.end + 1) txt('PRESS ENTER', x, H - 40, 18, '#fff', 'center', FONT_D, 0.5 + 0.5 * Math.sin(this.t * 4), 4);
    }
  }
}
