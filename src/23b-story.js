// ===================== 23b STORY: six chapters — scenes, quick-time events, fights, debriefs, credits =====================
// In 3D the story plays like an action movie you're inside: each chapter opens with a scene in the real arena (title card,
// camera shots, dialogue, a quick-time event on a fight button), flows straight into the fight, breaks into a CLASH when
// the monster hits its final fury, ends with a finishing move played like a movie and a closing scene, then a debrief in the repair hangar.

// ---------- robot poses for scenes ----------
const SP = {
  stand: P({}),
  fist: P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.15, crouch: 0, aF: 0.4, eF: 1.6, glow: 0.35 }),
  brace: P({ aN: 1.25, eN: 1.0, aF: 1.35, eF: 0.95, lean: 0.38, crouch: 42, hN: 0.55, kN: 0.75, hF: -0.55, kF: 0.6, head: 0.12, glow: 0.4 }),
  block: P({ aN: 1.0, eN: 2.45, aF: 1.15, eF: 2.3, lean: 0.14, crouch: 20, head: 0.18, hN: 0.35, kN: 0.5, hF: -0.35, kF: 0.4 }),
  catch: P({ aN: 2.55, eN: 0.55, aF: 2.55, eF: 0.55, lean: -0.12, crouch: 24, head: -0.4 }),
  carry: P({ aN: 1.45, eN: 0.9, aF: 1.45, eF: 0.9, lean: 0.05, crouch: 18, head: 0.1 }),
  liftUp: P({ aN: 3.0, eN: 0.12, aF: 0.45, eF: 1.5, lean: -0.08, head: -0.3, glow: 0.4 }),
  kneel: P({ crouch: 120, lean: 0.4, hN: 1.25, kN: 2.0, hF: -0.1, kF: 1.7, aN: 0.5, eN: 1.1, aF: 0.9, eF: 0.8, head: 0.3 }),
  reach: P({ crouch: 95, lean: 0.62, hN: 0.9, kN: 1.2, hF: -0.2, kF: 1.0, aN: 1.0, eN: 0.25, aF: 0.5, eF: 1.2, head: 0.35 }),
  hurt: P({ lean: -0.32, aN: 0.1, eN: 1.2, aF: -0.2, eF: 1.0, crouch: 14, head: -0.32, hN: 0.4, hF: -0.4 }),
  jets: P({ jets: 1, aN: 0.8, eN: 1.3, aF: 0.9, eF: 1.3, crouch: -10 }),
  upper: P({ aN: 2.7, eN: 0.6, aF: 0.3, eF: 1.9, lean: -0.2, crouch: -4, head: -0.25, glow: 0.8 }),
  punch: P({ aN: 1.55, eN: 0.08, aF: 0.6, eF: 2.0, lean: 0.4, crouch: 26, head: 0.05, glow: 0.9 }),
};
// ---------- little helpers the chapters share ----------
const cityNow = () => (typeof R3C !== 'undefined' && R3C ? R3C.lights : 1);
function cityLights(v) { if (typeof R3C === 'undefined' || !R3C) return; R3C.lights = v; R3C.update(World.t, R3.env); }
function lightsTask(S, from, to, dur) { let t = 0; S.task(r => { t += r; cityLights(lerp(from, to, clamp(t / dur, 0, 1))); return t >= dur; }); }
function boil(S, x, z, dur, w = 170) { let t = 0; S.task(r => { t += r; if (chance(0.6)) FX3.splash(x + rand(-w, w), z + rand(-w, w), 3, 1); return t > dur; }); }
const mid2 = (A, B) => () => [(A.x + B.x) / 2, 0, (A.z + B.z) / 2];
const kd = K => 520 + K.rad * 1.6 + K.def.height * 0.55 * (K.scale || 1); // a close-up distance that suits the monster's size
function closeUp(S, K, o = {}) { // the monster's face, filling the frame
  const d = kd(K) * (o.k || 1), h = K.def.height * (K.scale || 1) * (o.h || 0.8), s = (o.side || -1) * d * 0.32;
  S.cam({ dur: o.dur || 2.8, from: { p: cAt(K, d, h, s), l: cHead(K) }, to: { p: cAt(K, d * 0.9, h * 0.95, s * 0.85), l: cHead(K) }, fov: o.fov || [40, 36], sway: o.sway !== undefined ? o.sway : 7 });
}
function heroShot(S, M, o = {}) { // the robot from low in front: a hero shot
  const sd = o.side || 1; S.cam({ dur: o.dur || 7, from: { p: cAt(M, 660, 40, 260 * sd), l: o.l || cHead(M, -110) }, to: { p: cAt(M, 550, 80, 170 * sd), l: o.l2 || o.l || cHead(M, -70) }, fov: o.fov || [48, 42], ease: o.ease || 'io' });
}
function handPos(M, up = 0) { // the robot's right fist (where it holds things)
  const R = M._r3; if (R && R.hold && R.root) { R.root.updateMatrixWorld(true); const v = handPos.v || (handPos.v = new THREE.Vector3()); R.hold.getWorldPosition(v); return [v.x, v.y + up, v.z]; }
  const [x, z] = M.local(60, 70); return [x, M.y + 520 * M.d.scale + up, z];
}
function* orbitDeath(S, K, line) { // the monster goes down: a slow circle around it, then a line from Harbor Control
  S.cam({ orbit: K, rel: K, a: [0.5, 1.0], d: [1300 + K.def.height * 0.6, 1150 + K.def.height * 0.5], h: [360, 300], l: () => [K.x, Math.max(60, K.y + 160), K.z], dur: 6, fov: 46 });
  yield* S.wait(1.2); if (line) yield* S.line('cmd', line);
}
function storyUps(n) { const ups = [], pool = UPGRADES.slice(); while (ups.length < n && pool.length) { const u = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; ups.push(u.id); } return ups; }

// ---------- the six chapters ----------
const CHAPTERS = [
  { // ===== 1: CARAPEX =====
    id: 'carapex', title: 'FIRST CONTACT', sub: 'PORT HARLAN  ·  23:40', col: '#ffa63a', music: 'fight_harbor',
    radio: { start: [['cmd', 'Its shell is armor. Hold K for a full ROCKET PUNCH to crack it!']], phase2: [['doc', "It's rearing up! Hit the soft belly!"]], phase3: [['pilot', "It's slowing down. Finish it, {P}!"]] },
    clash: { label: 'PRY THE CLAWS OPEN!', act: 'punch', need: 14, anim: { clawN: 1.1, clawF: 1.1, pinch: 0, upN: 0.5, upF: 0.5, jaw: 1 }, line: ['p2', "It's got us in both claws!"], win: ['p1', 'Not today, crab!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz, kx = cx + 90, kz = cz - 560;
      const ship = f.items.find(it => it.kind === 'ship'); if (ship) { ship.x = cx - 400; ship.z = cz - 400; ship.yaw = 0.2; }
      K.x = kx; K.z = kz; K.yaw = -Math.PI / 2; S.gripK(K);
      S.pose(M, SP.jets); M.x = cx; M.z = cz + 700; M.y = 2600; M.yaw = Math.PI / 2;
      Music.play('tension');
      yield* S.title(1, 'FIRST CONTACT', 'PORT HARLAN  ·  23:40', '#ffa63a');
      S.cam({ dur: 10, from: { p: [cx - 1800, 760, cz + 3300], l: [cx + 250, 430, cz - 3600] }, to: { p: [cx - 1250, 600, cz + 2500], l: [cx + 120, 380, cz - 3600] }, fov: 50 });
      yield* S.wait(0.8);
      yield* S.line('narr', 'Twelve years ago, the sea floor split open. We call it the Rift.');
      yield* S.line('narr', 'Things come out of it. Every one of them bigger than the last.');
      S.cam({ dur: 7, from: { p: [cx - 980, 125, cz - 120], l: [cx - 400, 110, cz - 400] }, to: { p: [cx - 820, 118, cz - 210], l: [cx - 260, 150, cz - 470] }, fov: [44, 40], sway: 5 });
      Sound.play('alarm'); yield* S.line('cmd', 'Harbor Control to all vessels: clear the bay. Repeat, clear the bay!');
      boil(S, kx, kz, 2.4); Sound.play('quake', 0.6); yield* S.wait(1.3);
      K.set('emerge'); cueSting('reveal');
      S.cam({ dur: 3.4, from: { p: [cx - 700, 108, cz - 100], l: [kx, 140, kz] }, to: { p: [cx - 520, 132, cz - 250], l: cHead(K) }, fov: [50, 34], ease: 'o' });
      yield* S.until(() => K.state === 'cine' || K.st > 2.25, 4);
      closeUp(S, K, { side: -1 });
      yield* S.until(() => K.state === 'cine', 2.5); slamMonster(K); yield* S.wait(0.5);
      yield* S.line('doc', 'Sonar has a Class Two! Big. Crab-shaped. Very, very angry.');
      // high above the bay, in the drop carrier
      M.y = 950; S.pose(M, SP.jets); M.cineFace = K; S.cockpit(true);
      yield* S.wait(0.5);
      yield* crewSay(S, 'c1drop', ['p2', '{P}. First real drop. Nervous?'], ['p1', 'Nope.'], ['p2', 'Your heart rate says otherwise.']); // each robot's crew says its own version (23d)
      yield* S.line('cmd', 'Tidebreaker, you are clear to drop. Bring it home.');
      Music.play('heroic'); S.unpose(M); M.set('drop'); M.dropT = 0.2; S.slow(0.55);
      S.cam({ dur: 3, from: { p: [cx + 560, 106, cz + 1120], l: () => [M.x, M.y + 160, M.z] }, to: { p: [cx + 470, 110, cz + 1040], l: () => [M.x, M.y + 210, M.z] }, fov: [54, 46] });
      S.say('narr', 'So we built something bigger.');
      yield* S.until(() => M.y < 560, 3);
      const landed = yield* S.qte({ type: 'timing', act: 'dash', time: 1.25, slow: 0.14, after: 0.6, label: 'FIRE LANDING JETS!', glow: '#3ad7ff' });
      yield* S.until(() => M.state !== 'drop', 3); S.slow(1);
      if (landed) {
        S.slow(0.4); heroShot(S, M, { dur: 3.2, ease: 'o' }); yield* S.wait(0.35); slamMech(M, { freeze: 0.9 }); eyeFlare(M, M.cols.glow, 1.6, 0.7);
        yield* S.wait(1.6); S.slow(1); yield* crewSay(S, 'c1land', ['p2', 'Textbook landing!']);
      } else {
        M.set('down'); M.vx = 0; M.vz = 260; M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.2; Cam.shake(0.8); Sound.play('boom', 1.2);
        S.cam({ dur: 3, from: { p: cAt(M, 520, 120, -240), l: cHead(M, -120) }, to: { p: cAt(M, 470, 130, -200), l: cHead(M, -60) }, fov: 44 });
        yield* crewSay(S, 'c1crash', ['p2', "...We'll call that a landing."]);
        yield* S.until(() => M.state === 'idle', 2.5);
        yield* crewSay(S, 'c1crash2', ['p1', 'I meant to do that.']);
      }
      S.kface(K, M); S.grip(M);
      S.cam({ dur: 5, from: { p: cAt(M, -330, 300, 200), l: cHead(K) }, to: { p: cAt(M, -270, 280, 170), l: cHead(K) }, fov: [46, 42] });
      yield* crewSay(S, 'c1look', ['p2', "It's looking at us."], ['p1', "Then let's give it something to look at."]);
      // the charge
      const d0 = Math.hypot(M.x - K.x, M.z - K.z) || 1, ux = (M.x - K.x) / d0, uz = (M.z - K.z) / d0, stop = K.rad + M.rad + 40, a0 = yawTo(ux, uz) + 1.6;
      S.kgo(K, M.x - ux * stop, M.z - uz * stop, 560); S.kanim(K, { clawN: 1.1, upN: 1.0, clawF: 0.5, upF: 0.4, jaw: 0.8 }, 5); Sound.play('roar', 0.8, 0.9);
      S.cam({ orbit: mid2(M, K), a: [a0, a0 - 0.25], d: [1150, 1000], h: [260, 230], l: () => { const m = mid2(M, K)(); return [m[0], 230, m[2]]; }, dur: 3, fov: 44 });
      yield* S.until(() => Math.hypot(M.x - K.x, M.z - K.z) - K.rad - M.rad < 260, 4);
      S.kanim(K, { clawN: 1.4, upN: -0.3 }, 12);
      const blocked = yield* S.qte({ type: 'press', act: 'block', time: 1.05, slow: 0.18, label: 'BLOCK THE CLAW!' });
      K.cineGo = null;
      if (blocked) {
        S.pose(M, SP.block); const c = [(M.x + K.x) / 2, 240, (M.z + K.z) / 2]; FX3.sparks(c[0], c[1], c[2], 30, '#ffd27a', 12); FX3.shock(c[0], c[1], c[2], 380, '#9ef'); Sound.play('parry'); Sound.play('clang', 1.4); Cam.shake(0.6);
        K.vx = -ux * 620; K.vz = -uz * 620; S.kanim(K, { clawN: 0, upN: 0.2, jaw: 1, lean: -0.4 }, 8);
        f.storyFx = { kStagger: 1.8, sync: 25 }; yield* S.wait(0.5); yield* crewSay(S, 'c1block', ['p2', 'Ha! Not today!']);
      } else {
        M.set('down'); M.vx = ux * 700; M.vz = uz * 700; M.hp = Math.max(1, M.hp - M.maxHp * 0.06); M.flashT = 0.2; Sound.play('hurt'); Cam.shake(0.8);
        f.storyFx = {}; yield* S.wait(0.6); yield* crewSay(S, 'c1hit', ['p1', 'Ugh! Okay. Now I am mad.']);
        yield* S.until(() => M.state === 'idle', 2.5);
      }
      S.cam({ dur: 3, from: { p: cAt(M, -260, 200, 230), l: cHead(K) }, to: { p: cAt(M, -220, 180, 200), l: cHead(K) }, fov: [44, 40] });
      yield* crewSay(S, 'c1tip');
      yield* S.line('cmd', 'Tidebreaker, you are weapons free. ENGAGE!');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0];
      S.grip(M); yield* orbitDeath(S, K, 'Target down. Port Harlan is safe.');
      Music.play('title'); S.pose(M, SP.fist);
      heroShot(S, M);
      yield* crewSay(S, 'c1win', ['p2', 'We did it! {P}, we actually did it!'], ['p1', "Told you I wasn't nervous."], ['p2', 'Your heart rate still says otherwise.']);
      Music.play('tension'); S.pose(M, SP.stand);
      const gx = K.x, gz = K.z - 2600; f.seaGlow = { x: gx, z: gz, col: '#ff2a6e', k: 0 }; let gt = 0; S.task(r => { gt += r; f.seaGlow.k = Math.min(0.35, gt * 0.12); return gt > 4; });
      Sound.play('quake', 0.5);
      S.cam({ dur: 8, from: { p: cAt(M, -270, 300, 150), l: [gx, 20, gz] }, to: { p: cAt(M, -210, 270, 95), l: [gx, 20, gz] }, fov: [42, 30] });
      yield* S.line('doc', "Uh... Commander? The Rift readings just spiked. That crab wasn't attacking us.");
      yield* S.line('cmd', 'Then what was it doing?');
      yield* S.wait(0.5);
      yield* S.line('doc', 'Scouting.', { hold: 2.4 });
    },
  },
  { // ===== 2: VOLTMAW =====
    id: 'voltmaw', title: 'STORM WARNING', sub: 'KESSLER BAY  ·  02:15', col: '#5ff3ff', music: 'fight_storm',
    radio: { start: [['cmd', "Stay out of the lightning circles. Hit it when it's coiled up!"]], phase2: [['doc', "It's pulling power out of the storm!"]], phase3: [['pilot', 'Its glow is fading. Now, {P}!']] },
    clash: { label: 'BREAK THE COIL!', act: 'punch', need: 15, anim: { coil: 1, charge: 1, jaw: 1 }, line: ['p2', "It's wrapping around us! Systems overloading!"], win: ['p1', 'Get. OFF!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      K.x = cx - 60; K.z = cz - 420; K.yaw = -Math.PI / 2; S.gripK(K);
      M.x = cx; M.z = cz + 1050; M.yaw = Math.PI / 2; S.grip(M);
      Music.play('tension');
      yield* S.title(2, 'STORM WARNING', 'KESSLER BAY  ·  02:15', '#5ff3ff');
      S.cam({ dur: 9, from: { p: [cx + 950, 300, cz + 2100], l: [cx - 300, 650, cz - 5200] }, to: { p: [cx + 720, 260, cz + 1700], l: [cx - 200, 600, cz - 5200] }, fov: 50 });
      World.lightning(); yield* S.wait(0.6);
      yield* S.line('cmd', 'Kessler Bay, oh-two-fifteen. Half the city just went dark.');
      lightsTask(S, cityNow(), 0.05, 2.6); Sound.play('powerdown'); World.flash = 0.3;
      yield* S.wait(1.6);
      yield* S.line('doc', "That's not the storm. Something is draining the power grid!");
      S.walk(M, cx, cz + 650, { speed: 0.55 });
      S.cam({ dur: 7, from: { p: () => [M.x + 460, 160, M.z + 200], l: cHead(M, -60) }, to: { p: () => [M.x + 380, 150, M.z + 120], l: cHead(M, -40) }, fov: [46, 42], sway: 6 });
      yield* S.wait(1.2);
      yield* crewSay(S, 'c2quiet', ['p2', "It's quiet. I hate quiet."]);
      yield* S.wait(0.3);
      K.set('emerge'); cueSting('reveal'); World.flash = 0.8; Sound.play('zap'); Sound.play('thunder', 1);
      let zt = 0; S.task(r => { zt += r; if (chance(0.5)) { const c = K.aimPoint(); FX3.sparks(c.x + rand(-140, 140), c.y + rand(-60, 160), c.z + rand(-140, 140), 4, '#9ff', 9); } return zt > 5; });
      S.cam({ dur: 3.6, from: { p: cAt(M, -180, 150, 380), l: cHead(K) }, to: { p: cAt(M, -260, 170, 420), l: cHead(K) }, fov: [52, 40], ease: 'o' });
      yield* S.until(() => K.st > 2.3 || K.state === 'cine', 4);
      closeUp(S, K, { side: 1 });
      yield* S.until(() => K.state === 'cine', 2.5); slamMonster(K); yield* S.wait(0.5);
      yield* S.line('doc', "Class Three! It's eating electricity... and it is FULL.");
      S.kface(K, M); S.kanim(K, { charge: 1, coil: 0.6, jaw: 0.8 }, 4);
      S.pose(M, SP.block); M.cineFace = K;
      S.cam({ dur: 4, from: { p: cAt(M, 560, 100, -180), l: cHead(M, -40) }, to: { p: cAt(M, 500, 90, -150), l: cHead(M, -30) }, fov: 46, sway: 10 });
      yield* S.wait(0.5);
      S.prop('bolt1', { kind: 'bolt', x: M.x, y: M.y + 330 * M.d.scale, z: M.z, life: 0.6 }); World.flash = 1; Sound.play('thunder', 1.3); Sound.play('zap'); Cam.shake(0.9);
      let st = 0; S.task(r => { st += r; const c = M.center(); if (chance(0.7)) FX3.sparks(c.x + rand(-60, 60), c.y + rand(-80, 140), c.z + rand(-60, 60), 3, '#bff', 8); return !S.q && st > 0.6; });
      const grounded = yield* S.qte({ type: 'hold', act: 'block', hold: 1.2, time: 3.2, slow: 0.3, label: 'GROUND THE CHARGE!', glow: '#3ad7ff' });
      S.unprop('bolt1');
      if (grounded) { FX3.ring(M.x, M.z, 420, 'rgba(160,240,255,0.9)'); FX3.splash(M.x, M.z, 60, 2); FX3.shock(M.x, 40, M.z, 520, '#9ff'); Sound.play('powerup'); f.storyFx = { sync: 40 }; yield* S.wait(0.5); yield* crewSay(S, 'c2ground', ['p1', 'That tickled.'], ['p2', 'That did NOT tickle.']); }
      else { S.pose(M, SP.hurt); M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.3; Sound.play('hurt'); f.storyFx = {}; yield* crewSay(S, 'c2zap', ['p2', 'Systems rebooting... come on, come on!']); }
      S.cam({ dur: 3.4, from: { p: cAt(M, -300, 230, 220), l: cHead(K) }, to: { p: cAt(M, -250, 210, 190), l: cHead(K) }, fov: [44, 40] });
      yield* S.line('cmd', 'Take it down and the lights come back on. ENGAGE!');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0], cx = A3.cx, cz = A3.cz;
      S.grip(M); yield* orbitDeath(S, K, 'Target down.');
      Music.play('title'); S.pose(M, SP.stand);
      S.cam({ dur: 9, from: { p: cAt(M, -330, 250, 170), l: [cx, 650, cz - 5600] }, to: { p: cAt(M, -270, 300, 110), l: [cx, 700, cz - 5600] }, fov: [48, 42] });
      yield* S.wait(0.8); lightsTask(S, cityNow(), 1, 4.5); Sound.play('powerup');
      yield* S.line('cmd', "Power's coming back across the bay.");
      yield* crewSay(S, 'c2win', ['p2', 'Look at that. We turned the city back on.']);
      S.pose(M, SP.fist);
      heroShot(S, M, { dur: 6, side: -1 });
      yield* S.line('doc', "It went straight for our power grid. They're not just big. They're learning.");
      yield* S.line('cmd', 'Then so do we.', { hold: 2 });
    },
  },
  { // ===== 3: RIPJAW =====
    id: 'ripjaw', title: 'BLOOD IN THE WATER', sub: 'NORTH SHOALS  ·  05:50', col: '#7dff5a', music: 'fight_fog',
    radio: { start: [['cmd', 'When it dives, watch the fin. Dash the moment it surfaces!']], phase2: [['doc', "It's in a feeding frenzy!"]], phase3: [['pilot', "It's tired. Don't let it dive again!"]] },
    clash: { label: 'PRY ITS JAWS OPEN!', act: 'punch', need: 15, anim: { jaw: 1, pN: 1, pF: 1, lean: 0.4 }, line: ['p2', 'Its teeth are in our arm!'], win: ['p1', 'Open WIDE!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      f.fogSave = [R3.fog.near, R3.fog.far]; R3.fog.near = 260; R3.fog.far = 3400;
      M.x = cx; M.z = cz + 1000; M.yaw = Math.PI / 2; S.grip(M);
      S.gripK(K); K.set('cine'); K.y = -330; K.a.dive = 1; S.kanim(K, { dive: 1 }, 8); K.x = cx + 700; K.z = cz + 300;
      Music.play('tension');
      yield* S.title(3, 'BLOOD IN THE WATER', 'NORTH SHOALS  ·  05:50', '#7dff5a');
      S.walk(M, cx, cz + 520, { speed: 0.5 });
      S.cam({ dur: 8, from: { p: () => [M.x - 420, 150, M.z + 140], l: cHead(M, -50) }, to: { p: () => [M.x - 360, 140, M.z + 60], l: cHead(M, -40) }, fov: [46, 42], sway: 5 });
      yield* S.wait(1);
      yield* crewSay(S, 'c3fog', ['p2', "Sonar's useless in this soup."]);
      Sound.play('sonar'); yield* S.wait(1.4); Sound.play('sonar');
      yield* S.line('doc', "Something's circling you. Big. Fast.");
      let ang = 0; const circ = { on: true };
      S.task(r => { if (!circ.on) return true; ang += r * f.slow * 1.05; const R = 760; K.x = M.x + Math.cos(ang) * R; K.z = M.z + Math.sin(ang) * R; K.yaw = yawTo(-Math.sin(ang), Math.cos(ang)); K.y = -330; if (chance(0.6)) FX3.splash(K.x + rand(-30, 30), K.z + rand(-30, 30), 3, 0.8); });
      S.cam({ dur: 6, from: { p: cAt(M, -560, 380, 300), l: () => [K.x, 40, K.z] }, to: { p: cAt(M, -500, 360, 260), l: () => [K.x, 40, K.z] }, fov: [48, 44] });
      yield* crewSay(S, 'c3where', ['p1', 'Where is it?'], ['p2', 'Everywhere!']);
      // the ambush: it launches out of the water from one side
      circ.on = false; S.unpose(M);
      const side = pick([-1, 1]), rt = [Math.sin(M.yaw), Math.cos(M.yaw)], x0 = M.x + rt[0] * side * 950, z0 = M.z + rt[1] * side * 950, x1 = M.x - rt[0] * side * 900, z1 = M.z - rt[1] * side * 900;
      K.x = x0; K.z = z0; K.yaw = yawTo(x1 - x0, z1 - z0); FX3.splash(x0, z0, 90, 2.6); Sound.play('splash', 2.5); Sound.play('roar', 1, 1.05);
      S.kanim(K, { dive: 0, jaw: 1, pN: 1.2, pF: 1.2 }, 10);
      const leap = { u: 0, on: true, hitDone: false };
      S.task(r => { if (!leap.on) return true; leap.u = Math.min(1, leap.u + r * f.slow / 1.15); const u = leap.u; K.x = lerp(x0, x1, u); K.z = lerp(z0, z1, u); K.y = -260 + Math.sin(u * Math.PI) * 560 + u * 260; if (u >= 1) { leap.on = false; K.y = 0; FX3.splash(K.x, K.z, 80, 2.4); Sound.play('splash', 2.2); return true; } });
      S.cam({ dur: 3, from: { p: cAt(M, -980, 340, -side * 140), l: cAt(M, 200, 210, side * 300) }, to: { p: cAt(M, -930, 330, -side * 120), l: cAt(M, 200, 210, side * 260) }, fov: 56 });
      yield* S.wait(0.2);
      const dodged = yield* S.qte({ type: 'dir', dir: side > 0 ? 'left' : 'right', time: 1.1, slow: 0.12, after: 0.7, label: 'DODGE!' });
      const c = S.grip(M);
      if (dodged) { c.cy = yawTo(-rt[0] * side, -rt[1] * side); c.mv = [0, 1]; c.taps.add('dash'); yield* S.wait(0.35); c.mv = [0, 0]; f.storyFx = { sync: 20 }; }
      else { yield* S.until(() => leap.u > 0.45, 1.5); M.set('down'); M.vx = -rt[0] * side * 650; M.vz = -rt[1] * side * 650; M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.3; Sound.play('hurt'); Sound.play('boom', 1); Cam.shake(0.9); f.storyFx = {}; }
      yield* S.until(() => !leap.on, 3); S.slow(1);
      S.kface(K, M); S.kanim(K, { jaw: 0.3, pN: 0, pF: 0 }, 6);
      yield* S.until(() => M.state === 'idle', 2.5);
      closeUp(S, K, { side: 1, dur: 3 });
      yield* S.wait(0.3); K.roar(1.2); slamMonster(K); yield* S.wait(0.5);
      yield* (dodged ? crewSay(S, 'c3dodged', ['p2', 'Missed us, fish face!']) : crewSay(S, 'c3bit', ['p1', 'Okay. That one hurt.']));
      yield* S.line('cmd', 'Contact! Weapons free!');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0];
      S.grip(M); yield* orbitDeath(S, K, 'Target down.');
      Music.play('title');
      const n0 = R3.fog.near, f0 = R3.fog.far; let ft = 0; S.task(r => { ft += r; const u = clamp(ft / 6, 0, 1); R3.fog.near = lerp(n0, 2600, u); R3.fog.far = lerp(f0, 12000, u); return u >= 1; });
      S.pose(M, SP.stand);
      S.cam({ dur: 8, from: { p: cAt(M, -520, 200, 320), l: cHead(M, -60) }, to: { p: cAt(M, -760, 560, 520), l: cHead(M, -100) }, fov: [46, 50] });
      yield* S.line('cmd', 'All three fishing crews are safe and accounted for.');
      yield* crewSay(S, 'c3win', ['p2', 'See? Good things happen when we punch sharks.']);
      Music.play('tension');
      S.cam({ dur: 7, from: { p: cAt(M, 300, 160, -260), l: cHead(M, -30) }, to: { p: cAt(M, 260, 150, -220), l: cHead(M, -20) }, fov: [42, 36] });
      yield* S.line('doc', 'Commander... the Rift just went quiet. Completely quiet.');
      yield* S.line('cmd', "Isn't that a good thing?");
      yield* S.line('doc', "It's the kind of quiet you get right before something big.", { hold: 2.6 });
    },
  },
  { // ===== 4: STORMWING =====
    id: 'stormwing', title: 'WINGS OVER SOLANO', sub: 'CAPE SOLANO  ·  19:05', col: '#ff5af0', music: 'fight_dusk',
    radio: { start: [['cmd', 'When it takes off, shoot it down with your weapon. Press L!']], phase2: [['doc', "It's taking to the air more often!"]], phase3: [['pilot', "Its wings are torn. It can't stay up!"]] },
    clash: { label: 'PIN IT DOWN!', act: 'grab', need: 14, anim: { spread: 1, flap: 1, jaw: 1, fly: 0.3 }, line: ['p2', "It's trying to lift us!"], win: ['p1', 'You are NOT flying away!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      M.x = cx; M.z = cz + 760; M.yaw = Math.PI / 2; S.grip(M);
      S.gripK(K); K.set('cine'); K.x = cx - 3600; K.z = cz - 2600; K.y = 1400; S.kanim(K, { fly: 1, spread: 1 }, 20);
      const h1 = S.prop('heli1', { kind: 'heli', x: cx - 2500, y: 520, z: cz - 760, yaw: 0, ph: 0, s: 1.7, col: 0xc8302a }), h2 = S.prop('heli2', { kind: 'heli', x: cx - 2800, y: 470, z: cz - 420, yaw: 0, ph: 1, s: 1.7, col: 0xd8452e });
      let ht = 0; const cruise = { on: true };
      S.task(r => { if (!cruise.on) return true; ht += r; for (const h of [h1, h2]) { if (h.falling) continue; h.x += r * 500; h.y += Math.sin(ht * 1.3 + h.ph) * 0.4; h.roll = -0.1; } });
      Music.play('tension');
      yield* S.title(4, 'WINGS OVER SOLANO', 'CAPE SOLANO  ·  19:05', '#ff5af0');
      S.cam({ dur: 8, from: { p: [cx + 1500, 170, cz + 1900], l: [cx - 900, 520, cz - 3800] }, to: { p: [cx + 1150, 210, cz + 1500], l: [cx - 700, 500, cz - 3800] }, fov: 50 });
      yield* S.line('cmd', 'Evac flights, stay low. Stay LOW!');
      yield* S.line('evac', 'Solano Evac 3, copy. Twelve civilians on board, heading for the shelter.');
      // it dives out of the sunset and clips a helicopter
      const sw = { u: 0, x0: h2.x - 1500, y0: h2.y + 800, z0: h2.z - 700 }; Sound.play('roar', 1.1, 1.7);
      S.task(r => { sw.u = Math.min(1, sw.u + r / 1.6); const u = sw.u, tx = h2.x + 900, ty = h2.y + 160, tz = h2.z + 500; K.x = lerp(sw.x0, tx, u); K.y = lerp(sw.y0, ty, u) - Math.sin(u * Math.PI) * 260; K.z = lerp(sw.z0, tz, u); K.yaw = yawTo(tx - sw.x0, tz - sw.z0); return u >= 1; });
      S.cam({ dur: 3, from: { p: [cx + 380, 250, cz + 520], l: () => [h2.x, h2.y, h2.z] }, to: { p: [cx + 300, 240, cz + 430], l: () => [h2.x, h2.y, h2.z] }, fov: [40, 34] });
      yield* S.until(() => sw.u > 0.62, 3);
      h2.falling = true; Sound.play('clang', 1.5); Sound.play('boom', 0.8); FX3.sparks(h2.x, h2.y, h2.z, 20, '#ffd27a', 10); FX3.smoke(h2.x, h2.y, h2.z, 6, 'rgba(40,44,52,0.7)', 1.4);
      const fwd = a3f(M.yaw), hx0 = h2.x, hy0 = h2.y, hz0 = h2.z, tx = M.x + fwd[0] * 170, tz = M.z + fwd[1] * 170, fall = { u: 0, caught: null };
      S.task(r => { if (fall.caught !== null && fall.u >= 1) return true; fall.u = Math.min(1, fall.u + r * f.slow / 2.3); const e = easeIn(fall.u); h2.x = lerp(hx0, tx, e); h2.z = lerp(hz0, tz, e); h2.y = lerp(hy0, 360, e); h2.yaw += r * f.slow * 7; h2.roll = Math.sin(fall.u * 9) * 0.4; h2.rotor = 0.5; if (chance(0.5)) FX3.smoke(h2.x, h2.y, h2.z, 1, 'rgba(40,44,52,0.6)', 0.8); });
      yield* S.line('p2', "Chopper down! It's going in the water!", { hold: 0.8 });
      S.pose(M, SP.carry);
      S.cam({ dur: 4, from: { p: cAt(M, -460, 170, 230), l: () => [h2.x, h2.y - 40, h2.z] }, to: { p: cAt(M, -420, 150, 200), l: () => [(h2.x + M.x) / 2, (h2.y + 300) / 2, (h2.z + M.z) / 2] }, fov: [54, 52] });
      yield* S.until(() => fall.u > 0.55, 4);
      const caught = yield* S.qte({ type: 'timing', act: 'grab', time: 1.2, slow: 0.15, after: 0.7, label: 'CATCH IT!', glow: '#9ecbff', y: H * 0.66 });
      fall.caught = caught; S.slow(1);
      if (caught) {
        S.pose(M, SP.catch); yield* S.until(() => fall.u >= 1, 2);
        let ct = 0; S.task(r => { ct += r; const hp = handPos(M); h2.x = lerp(h2.x, M.x + fwd[0] * 110, 0.2); h2.z = lerp(h2.z, M.z + fwd[1] * 110, 0.2); h2.y = lerp(h2.y, Math.max(hp[1] + 40, 120), 0.2); h2.roll *= 0.9; h2.yaw = lerp(h2.yaw, M.yaw, 0.08); h2.rotor = Math.max(0.05, 0.5 - ct * 0.2); return ct > 1.6; });
        Sound.play('servo'); Cam.shake(0.4); yield* S.wait(1.4);
        S.cam({ dur: 4, from: { p: cAt(M, 420, 210, 760), l: () => [h2.x, h2.y + 80, h2.z] }, to: { p: cAt(M, 380, 170, 680), l: () => [h2.x, h2.y + 40, h2.z] }, fov: [44, 40] });
        S.pose(M, SP.reach); let lt = 0; S.task(r => { lt += r; const u = clamp(lt / 1.4, 0, 1); h2.x = lerp(h2.x, M.x + fwd[0] * 260, 0.08); h2.z = lerp(h2.z, M.z + fwd[1] * 260, 0.08); h2.y = lerp(h2.y, 26, 0.06 + u * 0.1); return u >= 1; });
        yield* S.wait(1.3); FX3.splash(h2.x, h2.z, 20, 1); f.storyFx = { sync: 35 };
        yield* S.line('evac', 'Solano Evac 3... we are okay. THANK YOU, Tidebreaker!');
      } else {
        yield* S.until(() => fall.u >= 1, 2);
        let dt2 = 0; S.task(r => { dt2 += r; h2.y = Math.max(16, h2.y - r * 500); h2.roll = 0.6; h2.rotor = 0; if (h2.y <= 16) { if (!h2.splashed) { h2.splashed = 1; FX3.splash(h2.x, h2.z, 90, 2.6); Sound.play('splash', 2.2); } return true; } return dt2 > 3; });
        yield* S.wait(0.8); yield* crewSay(S, 'c4swim', ['p2', "They're out! They're swimming! Everyone's okay!"]); f.storyFx = {};
      }
      h2.y = Math.max(h2.y, 16);
      // it lands to face us
      S.unpose(M); S.grip(M); const lx = cx - 40, lz = cz - 520, l0 = [K.x, K.y, K.z]; let lu = 0;
      S.task(r => { lu = Math.min(1, lu + r / 2.2); const e = easeInOut(lu); K.x = lerp(l0[0], lx, e); K.z = lerp(l0[2], lz, e); K.y = lerp(l0[1], 0, e); K.yaw = turnTo(K.yaw, yawTo(M.x - K.x, M.z - K.z), r * 2); if (lu >= 1) { FX3.splash(K.x, K.z, 80, 2.4); Sound.play('splash', 2); return true; } });
      S.kanim(K, { fly: 0, spread: 1, jaw: 0.4 }, 1.2);
      S.cam({ dur: 4, from: { p: cAt(M, -300, 200, -240), l: cHead(K) }, to: { p: cAt(M, -260, 180, -210), l: cHead(K) }, fov: [46, 42] });
      yield* S.until(() => lu >= 1, 3); K.roar(1.2); S.kface(K, M); slamMonster(K);
      yield* crewSay(S, 'c4size', ['p1', 'Hey! Pick on someone your own size.'], ['p2', "...That's us. We're its size."]);
      yield* S.line('cmd', 'Ground it and keep it grounded. ENGAGE!');
      S.unprop('heli1'); S.unprop('heli2'); // (the rescue flights are clear of the fight)
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0];
      S.grip(M); yield* orbitDeath(S, K, 'Target down.');
      Music.play('title'); S.pose(M, SP.stand);
      S.cam({ dur: 9, from: { p: cAt(M, 640, 70, -240), l: cHead(M, 60) }, to: { p: cAt(M, 560, 60, -200), l: cHead(M, 90) }, fov: [40, 36] });
      yield* S.line('evac', 'Solano Evac to Tidebreaker. Everybody made it out. Everybody.');
      yield* crewSay(S, 'c4win', ['p2', '...Everybody.', { hold: 2 }]);
      yield* S.line('doc', 'Four monsters in four days. The Rift is speeding up.');
      yield* S.line('cmd', "Then we're running out of days. Doctor, I need answers.", { hold: 2.2 });
    },
  },
  { // ===== 5: TETHRAX =====
    id: 'tethrax', title: 'THE GRASPER', sub: 'BLACKWATER REEF  ·  03:30', col: '#b46bff', music: 'fight_reef',
    radio: { start: [['cmd', 'Watch for the red line. Its arms reach a LONG way!']], phase2: [['doc', "Don't stand in the ink!"]], phase3: [['pilot', 'Whirlpool! Dash out of the pull!']] },
    clash: { label: 'TEAR FREE!', act: 'punch', need: 16, anim: { upN: 1, upF: 1, armN: 1, armF: 1, jaw: 1 }, line: ['p2', 'Every arm at once!'], win: ['p1', 'Let. GO!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      M.x = cx; M.z = cz + 760; M.yaw = Math.PI / 2; S.grip(M);
      const st = S.prop('station', { kind: 'station', x: cx + 420, y: 0, z: cz - 420, yaw: 0.4 });
      S.gripK(K); K.set('cine'); K.x = cx + 160; K.z = cz - 560; K.yaw = -Math.PI / 2; K.y = -520; S.kanim(K, { upN: 0, upF: 0 }, 8);
      Music.play('tension');
      yield* S.title(5, 'THE GRASPER', 'BLACKWATER REEF  ·  03:30', '#b46bff');
      S.cam({ dur: 7, from: { p: [cx + 1180, 230, cz + 320], l: [st.x, 130, st.z] }, to: { p: [cx + 980, 210, cz + 160], l: [st.x, 150, st.z] }, fov: [46, 42] });
      yield* S.line('doc', "That's my station! The sample is still inside!");
      let yt = 0; S.task(r => { yt += r; K.y = lerp(-520, -330, clamp(yt / 2.5, 0, 1)); return yt > 2.5; });
      S.kanim(K, { upN: 1.4, upF: 1.4, armN: 0.7, armF: 0.7, whipN: 0.3, whipF: -0.3 }, 1.4);
      boil(S, K.x, K.z, 3); Sound.play('quake', 0.6);
      S.cam({ dur: 5, from: { p: [cx + 820, 170, cz - 40], l: [st.x - 60, 220, st.z - 60] }, to: { p: [cx + 760, 160, cz - 100], l: [st.x - 80, 240, st.z - 80] }, fov: [42, 38], sway: 5 });
      yield* S.wait(1.6);
      yield* S.line('doc', 'No... no, no, no!');
      let sk = 0; S.task(r => { sk += r; const u = clamp(sk / 2.6, 0, 1); st.y = -easeIn(u) * 360; st.tilt = u * 0.4; st.tiltX = u * 0.2; if (chance(0.7)) FX3.splash(st.x + rand(-200, 200), st.z + rand(-150, 150), 4, 1.2); if (u >= 1) st.hide = true; return u >= 1; });
      S.kanim(K, { upN: 0.2, upF: 0.2, armN: 1.2, armF: 1.2 }, 2.5); Sound.play('splash', 2.6); Sound.play('boom', 1);
      yield* S.wait(2.4);
      let rt2 = 0; S.task(r => { rt2 += r; const u = clamp(rt2 / 2.4, 0, 1); K.y = lerp(-330, 0, easeOut(u)); if (chance(0.7)) FX3.splash(K.x + rand(-200, 200), K.z + rand(-200, 200), 4, 1.4); return u >= 1; });
      S.kanim(K, { upN: 0.5, upF: 0.5, armN: 0.3, armF: 0.3 }, 2); cueSting('reveal'); Sound.play('roar', 1.3, 0.75);
      S.cam({ dur: 3.6, from: { p: cAt(K, 900, 210, 0), l: cHead(K, -20) }, to: { p: cAt(K, 1650, 230, 0), l: cHead(K, -20) }, fov: [52, 30], ease: 'io' }); // the lens zooms in as the camera backs away
      yield* S.wait(3.2);
      closeUp(S, K, { side: 1, dur: 3, k: 0.92 }); yield* S.wait(0.4); slamMonster(K); yield* S.wait(0.4);
      yield* crewSay(S, 'c5squid', ['p2', 'Is that... a squid? A building-sized squid?']);
      // the reach
      S.kface(K, M); S.kanim(K, { armN: -0.5, upN: 0.5, jaw: 0.8 }, 6);
      S.cam({ dur: 3, from: { p: cAt(M, -330, 280, 230), l: cHead(K) }, to: { p: cAt(M, -300, 270, 210), l: cHead(K) }, fov: 44 });
      yield* S.wait(0.7);
      const dist = () => Math.hypot(M.x - K.x, M.z - K.z), reach = { on: true, u: 0, d0: dist() };
      S.task(r => { if (!reach.on) return true; reach.u = Math.min(1, reach.u + r * f.slow / 0.5); K.a.reach = 1; K.a.rf = (K.rad * 0.6 + (reach.d0 - K.rad * 0.6) * reach.u) / (K.scale || 1); K.a.ry = 200 / (K.scale || 1); K.a.rs = 0; });
      Sound.play('whoosh', 1.3); S.unpose(M);
      const dodged = yield* S.qte({ type: 'timing', act: 'dash', time: 1.0, slow: 0.14, after: 0.8, label: 'DODGE THE ARM!' });
      const c = S.grip(M), rt = [Math.sin(M.yaw), Math.cos(M.yaw)];
      if (dodged) {
        const sd = pick([-1, 1]); c.cy = yawTo(rt[0] * sd, rt[1] * sd); c.mv = [0, 1]; c.taps.add('dash'); const ox = M.x, oz = M.z;
        yield* S.wait(0.35); c.mv = [0, 0]; yield* S.until(() => reach.u >= 1, 1.2); FX3.splash(ox, oz, 70, 2.2); Sound.play('splash', 2); Cam.shake(0.5);
        reach.on = false; f.storyFx = { sync: 20 }; S.slow(1); yield* crewSay(S, 'c5dodge', ['p2', 'Too slow, noodle!']);
      } else {
        reach.on = false; S.slow(1);
        K.set('grab'); K.grabbed = M; K.grabT = 99; K.mem.grabLen = 99; K.mem.grabDmg = 0; K.mt = 0; K.mem.gticks = 0; K.mem.grab0 = dist();
        M.set('grabbed'); M.grabber = K; S.cockpit(true); Sound.play('grab'); Cam.shake(0.6);
        yield* S.wait(1.0);
        const freed = yield* S.qte({ type: 'mash', act: 'punch', need: 14, time: 3.6, slow: 1, label: 'BREAK FREE!' });
        if (!freed) { M.hp = Math.max(1, M.hp - M.maxHp * 0.1); COCKPIT.breach(); }
        K.grabT = 0.001; yield* S.until(() => M.state !== 'grabbed', 1.2); S.cockpit(false); S.grip(M); f.storyFx = {};
        yield* S.line('p1', freed ? 'Hands OFF!' : 'Ow. Ow. Okay, we are out.');
      }
      S.cam({ dur: 3.4, from: { p: cAt(M, -300, 240, 220), l: cHead(K) }, to: { p: cAt(M, -260, 220, 190), l: cHead(K) }, fov: [44, 40] });
      yield* S.line('cmd', 'Get that sample back. ENGAGE!');
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0];
      S.grip(M); yield* orbitDeath(S, K, 'Target down.');
      Music.play('sad');
      const ox = K.x + (M.x - K.x) * 0.35, oz = K.z + (M.z - K.z) * 0.35, orb = S.prop('orb', { kind: 'orb', x: ox, y: -90, z: oz, glow: 1 });
      let ot = 0; S.task(r => { if (orb.held) return true; ot += r; orb.y = lerp(-90, 40, clamp(ot / 2.4, 0, 1)) + (ot > 2.4 ? Math.sin(ot * 2) * 6 : 0); });
      S.cam({ dur: 6, from: { p: [ox + 420, 130, oz + 300], l: () => [orb.x, orb.y + 20, orb.z] }, to: { p: [ox + 340, 120, oz + 230], l: () => [orb.x, orb.y + 20, orb.z] }, fov: [42, 36] });
      yield* S.wait(1.6);
      yield* S.line('doc', "The sample! It's... glowing. That's not a rock. That's a piece of the Rift itself.");
      const dd = Math.hypot(M.x - ox, M.z - oz) || 1, wx = ox + (M.x - ox) / dd * 150, wz = oz + (M.z - oz) / dd * 150;
      S.cam({ dur: 6, from: { p: cAt(M, 300, 170, 440), l: cHead(M, -100) }, to: { p: cAt(M, 260, 150, 390), l: () => [orb.x, orb.y + 80, orb.z] }, fov: 44 });
      S.unpose(M); yield* S.walkTo(M, wx, wz, { speed: 0.6, near: 35, max: 6 });
      M.cineFace = { x: ox, z: oz }; S.pose(M, SP.reach); yield* S.wait(1.1);
      orb.held = true; S.task(() => { const h = handPos(M); orb.x = h[0]; orb.y = h[1]; orb.z = h[2]; return !orb.held; });
      S.pose(M, SP.liftUp); Sound.play('ultStart', 0.5);
      S.cam({ dur: 7, from: { p: cAt(M, 980, 260, 340), l: cHead(M, 40) }, to: { p: cAt(M, 860, 240, 280), l: cHead(M, 60) }, fov: [46, 42] });
      yield* S.line('doc', 'If we drive it back into the Rift... it could close the door. For good.');
      yield* S.line('cmd', "Then that's the plan.");
      yield* crewSay(S, 'c5warm', ['p2', "Hey {P}. You're holding a piece of a monster dimension. How does it feel?"], ['p1', '...Warm.', { hold: 2 }]);
    },
  },
  { // ===== 6: HADAL =====
    id: 'hadal', title: 'THE RIFT', sub: 'THE RIFT  ·  DEPTH 0', col: '#ff3a6e', music: 'boss',
    radio: { start: [['cmd', "Everything you've got, {P}. Everything!"]], phase2: [['doc', "It's calling more of them!"]], phase3: [['cmd', 'Energy spike! Hit it with EVERYTHING before it fires!']] },
    clash: { label: 'HOLD THE LINE!', act: 'punch', need: 18, anim: { upN: 1.2, upF: 1.2, armN: 0.8, armF: 0.8, jaw: 1 }, line: ['cmd', "It's pushing you back toward the Rift! HOLD!"], win: ['p1', 'Not one more step!'] },
    *intro(S) {
      const f = S.f, M = f.mech, K = f.kaijus[0], cx = A3.cx, cz = A3.cz;
      S.prop('rift', { kind: 'rift', x: cx, z: cz - 2500, glow: 0.7, s: 1 }); f.seaGlow = { x: cx, z: cz - 2400, col: '#ff2a6e', k: 0.5 };
      M.x = cx; M.z = cz + 1100; M.yaw = Math.PI / 2; S.grip(M);
      K.x = cx; K.z = cz - 640; K.yaw = -Math.PI / 2; S.gripK(K);
      Music.play('tension');
      yield* S.title(6, 'THE RIFT', 'THE RIFT  ·  DEPTH 0', '#ff3a6e');
      S.cam({ dur: 9, from: { p: [cx - 1700, 430, cz + 2500], l: [cx, 1000, cz - 2500] }, to: { p: [cx - 1350, 380, cz + 2050], l: [cx, 900, cz - 2500] }, fov: 50 });
      yield* S.line('cmd', 'This is it. Everything we have is behind you.');
      S.walk(M, cx, cz + 700, { speed: 0.5 });
      S.cam({ dur: 8, from: { p: () => [M.x + 300, 230, M.z + 520], l: [cx, 760, cz - 2500] }, to: { p: () => [M.x + 240, 210, M.z + 430], l: [cx, 700, cz - 2500] }, fov: [48, 44], sway: 6 });
      yield* crewSay(S, 'c6walk', ['p2', '{P}. Whatever happens down there...'], ['p1', 'We do it together.']);
      Sound.play('quake', 1.2); Cam.shake(0.6); yield* S.wait(0.8);
      K.set('emerge'); cueSting('reveal');
      S.cam({ dur: 4.4, from: { p: cAt(K, 1150, 150, 0), l: cHead(K, -60) }, to: { p: cAt(K, 1800, 170, 0), l: cHead(K, -40) }, fov: [54, 32], ease: 'io' });
      yield* S.until(() => K.st > 2.6 || K.state === 'cine', 5);
      closeUp(S, K, { side: 1, dur: 3, k: 1.3, h: 0.95, fov: [44, 40] });
      yield* S.until(() => K.state === 'cine', 2.5); slamMonster(K, { dur: 2, freeze: 1.6 }); yield* S.wait(0.6);
      yield* S.line('doc', "That's... that's the heartbeat. That's what's been sending them.");
      // the beam
      S.kface(K, M); S.kanim(K, { beam: 1, jaw: 1, upN: 0.3, upF: 0.3 }, 1.6); Sound.play('charge', 1.4);
      S.pose(M, SP.block); M.cineFace = K;
      const sa = yawTo(M.x - K.x, M.z - K.z) + Math.PI / 2;
      S.cam({ orbit: mid2(M, K), a: [sa + 0.18, sa], d: [1550, 1400], h: [340, 300], l: () => { const m = mid2(M, K)(); return [m[0], 290, m[2]]; }, dur: 3.6, fov: [46, 42] });
      yield* S.line('p2', 'Beam! Incoming!', { hold: 0.5 });
      const sc = K.scale || 1, mouth = () => { const [x, z] = K.local(200 * sc); return { x, y: K.y + 425 * sc, z }; }, beam = { on: false, done: false };
      S.task(() => { if (beam.done) { f.beam3 = null; return true; } if (!beam.on) return; const o = mouth(), L = Math.hypot(M.x - o.x, M.z - o.z); f.beam3 = { x: o.x, y: o.y, z: o.z, yaw: yawTo(M.x - o.x, M.z - o.z), len: L, w: 50, col: '#9fd0ff', t: 0.2, K }; });
      const parried = yield* S.qte({ type: 'timing', act: 'block', time: 1.3, slow: 0.25, label: 'PARRY THE BEAM!', glow: '#9fd0ff' }); // the ring lands as the beam fires
      beam.on = true; Sound.play('plasma'); yield* S.wait(parried ? 0.25 : 0.5); beam.done = true; f.beam3 = null;
      if (parried) { const o = mouth(), c = M.center(); FX3.flash(c.x, c.y, c.z, 260, '#9fd0ff'); FX3.flash(o.x, o.y, o.z, 380, '#ffffff'); FX3.shock(o.x, o.y, o.z, 520, '#9fd0ff'); Sound.play('parry'); Sound.play('boom', 1.6); Cam.shake(0.9); S.kanim(K, { beam: 0, jaw: 1, lean: -0.6 }, 6); f.storyFx = { kHurt: 0.06, kStagger: 1.6 }; yield* S.wait(0.4); yield* crewSay(S, 'c6parry', ['p2', 'Right back at you!']); }
      else { M.set('down'); const d = Math.hypot(M.x - K.x, M.z - K.z) || 1; M.vx = (M.x - K.x) / d * 800; M.vz = (M.z - K.z) / d * 800; M.hp = Math.max(1, M.hp - M.maxHp * 0.1); M.flashT = 0.3; Sound.play('hurt'); Cam.shake(1); S.kanim(K, { beam: 0, jaw: 0.4 }, 4); f.storyFx = {}; yield* S.wait(1.4); }
      S.cam({ dur: 3, from: { p: cAt(M, -280, 220, 220), l: cHead(K) }, to: { p: cAt(M, -240, 200, 200), l: cHead(K) }, fov: 44 });
      yield* S.until(() => M.state !== 'down', 2);
      yield* S.line('p1', "Let's close the door.");
    },
    *outro(S) {
      const f = S.f, M = f.mech, K = f.lastK || f.kaijus[0], cx = A3.cx, cz = A3.cz;
      const rift = S.prop('rift', { kind: 'rift', x: cx, z: cz - 2500 }); if (rift.glow === undefined) rift.glow = 1;
      S.grip(M); if (Music.stop) Music.stop(1.5);
      S.cam({ orbit: K, rel: K, a: [0.5, 1.0], d: [1700, 1500], h: [420, 360], l: () => [K.x, Math.max(80, K.y + 220), K.z], dur: 6, fov: 46 });
      yield* S.wait(2);
      yield* crewSay(S, 'c6over', ['p2', '...Is it over?', { hold: 1.4 }]);
      Sound.play('quake', 1.5); Cam.shake(0.8); const rz0 = rift.z; let qt = 0; S.task(r => { qt += r; rift.glow = 1 + Math.min(0.45, qt * 0.15); rift.s = 1 + Math.min(0.12, qt * 0.04); rift.z = lerp(rz0, cz - 1450, clamp(qt / 6, 0, 1)); f.seaGlow = { x: rift.x, z: rift.z, col: '#ff2a6e', k: 0.5 }; if (chance(r * 3)) Cam.shake(0.25); return !!rift.sealed; }); // the Rift surges toward the coast
      S.cam({ dur: 6, from: { p: cAt(M, -320, 260, 200), l: [rift.x, 900, rift.z] }, to: { p: cAt(M, -260, 240, 160), l: [rift.x, 1000, rift.z] }, fov: [46, 40], sway: 8 });
      yield* S.line('doc', "No! The Rift is collapsing outward. It'll swallow the whole coast!");
      yield* S.line('cmd', 'Tidebreaker. The core. NOW.');
      Music.play('heroic');
      const orb = S.prop('orb', { kind: 'orb', glow: 1.2, big: 1.3, held: true, hide: false }); S.task(() => { if (orb.thrown) return true; const h = handPos(M); orb.x = h[0]; orb.y = h[1]; orb.z = h[2]; });
      yield* crewSay(S, 'c6core', ['p2', '{P}... we go in together.'], ['p1', 'Together.']);
      S.unpose(M); const tx = rift.x, tz = cz - 1450 + 860; let w = S.walk(M, tx, tz, { speed: 0.8, near: 60 });
      S.cam({ dur: 9, from: { p: () => [M.x - 200, 210, M.z + 540], l: () => [rift.x, 820, rift.z] }, to: { p: () => [M.x - 150, 190, M.z + 430], l: () => [rift.x, 900, rift.z] }, fov: [50, 44], sway: 12 });
      for (let tries = 0; ; tries++) {
        yield* S.wait(1.4);
        const ok = yield* S.qte({ type: 'mash', act: 'punch', need: 16, time: 4.2, slow: 1, label: 'PUSH THROUGH!' });
        if (ok || tries >= 2) break;
        w.stop = true; M.set('hurt'); M.stun = 0.6; M.vz = 560; Cam.shake(0.6); FX3.splash(M.x, M.z, 40, 1.4);
        yield* crewSay(S, 'c6push', ['p2', "It's pushing us back! AGAIN!", { hold: 0.6 }]);
        yield* S.until(() => M.state === 'idle', 1.5); w = S.walk(M, tx, tz, { speed: 0.6, near: 60 });
      }
      w.stop = true; const m0 = [M.x, M.z]; let mu = 0; S.task(r => { mu = Math.min(1, mu + r / 1.4); M.x = lerp(m0[0], tx, easeInOut(mu)); M.z = lerp(m0[1], tz, easeInOut(mu)); return mu >= 1; }); // the last stretch, step by step
      S.pose(M, SP.liftUp); M.cineFace = { x: rift.x, z: rift.z }; yield* S.wait(1.4);
      S.cam({ dur: 5, from: { p: cAt(M, -640, 170, 520), l: () => [lerp(M.x, rift.x, 0.35), 520, lerp(M.z, rift.z, 0.35)] }, to: { p: cAt(M, -560, 150, 440), l: () => [lerp(M.x, rift.x, 0.35), 560, lerp(M.z, rift.z, 0.35)] }, fov: [50, 46] });
      yield* S.wait(1);
      for (let i = 0; i < 4; i++) { const ok = yield* S.qte({ type: 'press', act: 'ult', time: 2.6, slow: 0.3, label: 'OVERDRIVE: SEAL THE RIFT!', glow: '#ff3a6e' }); if (ok) break; if (i < 3) yield* crewSay(S, 'c6now', ['p2', 'Come on, {P}! NOW!', { hold: 0.6 }]); }
      orb.thrown = true; const o0 = [orb.x, orb.y, orb.z]; let ou = 0;
      S.task(r => { ou = Math.min(1, ou + r / 0.7); orb.x = lerp(o0[0], rift.x, ou); orb.y = lerp(o0[1], 200, ou) + Math.sin(ou * Math.PI) * 300; orb.z = lerp(o0[2], rift.z, ou); return ou >= 1; });
      S.pose(M, SP.punch); Sound.play('ultStart'); yield* S.wait(0.75);
      rift.sealed = true; S.fadeCol = '#ffffff'; S.fadeWant = 1; S.fadeSpd = 4; World.flash = 1; cueSting('impact'); Sound.play('boom', 3); Cam.shake(1); FX3.shock(rift.x, 400, rift.z, 2600, '#ffd0e0');
      yield* S.wait(0.4); if (Music.stop) Music.stop(0.2);
      yield* S.wait(1.6);
      // ...dawn
      S.unprop('rift'); S.unprop('orb'); f.seaGlow = null; for (const Q of f.kaijus) Q.gone = true;
      World.init('dawn'); Sound.setRain(0);
      S.pose(M, SP.kneel); M.cinePose = SP.kneel; M.pose = P(SP.kneel);
      Music.play('sad');
      S.cam({ dur: 12, from: { p: cAt(M, 420, 300, 1550), l: cHead(M, -150) }, to: { p: cAt(M, 340, 250, 1280), l: cHead(M, -140) }, fov: [38, 35] });
      S.fadeSpd = 0.33; S.fadeWant = 0; yield* S.wait(3.2);
      yield* crewSay(S, 'c6wake', ['p2', '{P}? ...{P}! Talk to me.'], ['p1', '...Still here.', { hold: 2, pre: 0.8 }]);
      yield* S.line('cmd', "Harbor Control to Tidebreaker. The Rift... is gone. It's just water now. You did it.");
      yield* S.line('doc', 'No more monsters. I may need a new job.');
      yield* crewSay(S, 'c6home', ['p2', "Hey, {P}... let's go home.", { hold: 2.2 }]);
      Music.play('ending'); S.pose(M, SP.stand); yield* S.wait(1.4); S.pose(M, SP.fist);
      S.cam({ dur: 9, from: { p: cAt(M, 700, 90, 300), l: cHead(M, 0) }, to: { p: cAt(M, 1250, 950, 700), l: () => [M.x, 700, M.z - 2400] }, fov: [44, 52], ease: 'io' });
      yield* S.wait(1.6); yield* crewSay(S, 'c6epi'); yield* S.wait(0.6); S.bigTitle('TIDEBREAKER', 'THE RIFT IS SEALED'); yield* S.wait(5); // the epilogue: what became of your crew
    },
  },
];
const INTERLUDES = [ // the debrief in the repair hangar after each chapter
  [['cmd', 'Good work out there. Repair crews are already on it.'], ['doc', "I've been watching the Rift. It sends them one at a time... like it's testing us."], ['p2', 'Then we keep passing the test.'], ['cmd', 'Next signal: Kessler Bay. And there is a storm rolling in.']],
  [['doc', 'I mapped every attack. Each monster surfaces a little further from the Rift than the last.'], ['p2', "So they're spreading out?"], ['doc', 'Or clearing a path.'], ['cmd', "North Shoals just lost three fishing boats in the fog. The drones can't see a thing. You're going in blind."]],
  [['cmd', 'Cape Solano. Something with wings just came over the horizon, heading straight for the evacuation zone.'], ['p2', 'It FLIES now?'], ['doc', 'Fast in the air, clumsy on the water. Get it down and keep it down.']],
  [['doc', 'I found something. They all come from one place: a heartbeat, deep inside the Rift.'], ['doc', 'My research station at Blackwater Reef was collecting samples of it.'], ['cmd', 'Was?'], ['doc', 'It stopped answering an hour ago.']],
  [['cmd', 'All units, listen up. The Rift is opening wider. Whatever has been sending these things is coming up itself.'], ['doc', "Readings are off every scale I have. Class Five. I'm calling it... HADAL."], ['p2', "{P}... let's go home after this one, okay?"], ['p1', 'After this one.'], ['cmd', "Tidebreaker. It's been an honor."]],
];

// ---------- the mid-fight CLASH (final fury) ----------
function clashScene(cl, K) {
  return function* (S) {
    const f = S.f, M = f.mech, big = K.def.height * (K.scale || 1);
    S.gripK(K); for (const K2 of f.kaijus) if (K2 !== K && kaijuLive(K2)) { S.gripK(K2); if (K2.state === 'move') { K2.move = null; K2.mem.m = {}; K2.set('cine'); } }
    f.projs = f.projs.filter(p => p.own === 'mech'); f.hazards = []; f.waves = []; f.decals = []; f.beam3 = null; f.inks = [];
    S.pose(M, SP.brace); M.cineFace = K; cueSting('impact');
    S.cam({ dur: 2.2, from: { p: cAt(M, -170, 140, 250), l: cHead(K) }, to: { p: cAt(M, -90, 110, 200), l: cHead(K) }, fov: [50, 38], sway: 6 });
    yield* S.until(() => K.state === 'cine', 2.6);
    const d = Math.hypot(M.x - K.x, M.z - K.z) || 1, ux = (M.x - K.x) / d, uz = (M.z - K.z) / d, stop = K.rad + M.rad + 20, a0 = yawTo(ux, uz) + 1.75;
    S.kgo(K, M.x - ux * stop, M.z - uz * stop, 900); S.kanim(K, cl.anim || { jaw: 1 }, 7); Sound.play('roar', 1, K.def.pitch || 1);
    S.cam({ orbit: mid2(M, K), a: [a0, a0 - 0.3], d: [1000 + big * 0.5, 900 + big * 0.45], h: [230, 200], l: () => { const m = mid2(M, K)(); return [m[0], 200 + big * 0.25, m[2]]; }, dur: 3.8, fov: [46, 40], roll: [0.06, 0.02] });
    yield* S.until(() => Math.hypot(M.x - K.x, M.z - K.z) < stop + 60, 1.6);
    K.cineGo = null; FX3.shock((M.x + K.x) / 2, 240, (M.z + K.z) / 2, 420, '#ffffff'); Sound.play('clang', 1.6); Sound.play('boom', 1); Cam.shake(0.8);
    if (cl.line) S.say(cl.line[0], cl.line[1]);
    const ok = yield* S.qte({ type: 'mash', act: cl.act || 'punch', need: cl.need || 14, time: 3.4, slow: 1, label: cl.label || 'OVERPOWER IT!' });
    S.clashOk = ok;
    if (ok) {
      S.pose(M, SP.upper); const c = K.aimPoint(); FX3.sparks(c.x, c.y, c.z, 30, '#ffd27a', 12); FX3.flash(c.x, c.y, c.z, 240, '#fff'); Sound.play('hit', 1.6); Sound.play('boom', 1.2); Cam.shake(0.7);
      K.hp = Math.max(1, K.hp - K.maxHp * 0.06); K.flash = 0.2; K.vx = -ux * 650; K.vz = -uz * 650; S.kanim(K, { jaw: 1, lean: -0.5 }, 10); M.addSync(35);
      if (cl.win) S.say(cl.win[0], cl.win[1]); f.banner('CLASH WON!', '#ffd23a', 1.4);
    } else { S.pose(M, SP.hurt); M.hp = Math.max(1, M.hp - M.maxHp * 0.08); M.flashT = 0.2; M.vx = ux * 500; M.vz = uz * 500; Sound.play('hurt'); Cam.shake(0.7); f.banner('OVERPOWERED!', '#ff5a5a', 1.2); }
    yield* S.wait(1.0);
  };
}
// ---------- the finisher: when the last monster drops, a finishing move plays like a movie (no buttons) ----------
const FINISHERS = {
  carapex: { name: 'SHELL BREAKER', line: ['p2', 'Flip it over, {P}!'], open: 'uppercut', spin: 'flip', final: 'hammer', high: 1 },
  voltmaw: { name: 'GROUNDING STRIKE', line: ['p1', "Let's give it back its lightning."], open: 'uppercut', spin: 'spiral', final: 'bolt', high: 1.1 },
  ripjaw: { name: 'JAWBREAKER', line: ['p2', 'Open wide, fish face!'], open: 'catch', spin: 'spin', final: 'hammer', high: 1 },
  stormwing: { name: 'SKYFALL', line: ['p1', 'Your turn to fall.'], open: 'uppercut', spin: 'tumble', final: 'dive', high: 1.45 },
  tethrax: { name: 'TIDE CUTTER', line: ['p2', 'Cut it loose!'], open: 'slash', spin: 'flip', final: 'hammer', high: 1 },
  hadal: { name: 'RIFTBREAKER', line: ['p1', 'For everyone it took.'], open: 'flurry', spin: 'flip', final: 'nova', high: 0.85 },
};
const SIGNATURE = { // every robot but AEGIS-7 has its own finishing move (AEGIS-7 adapts its move to each monster). Picked by the overdrive, so a forged robot finishes like the frame it borrows from
  anvil: { name: 'TECTONIC DRIVER', open: 'catch', spin: 'flip', final: 'hammer', quake: 1 },
  kestrel: { name: 'TALON STORM', open: 'flurry', spin: 'spin', final: 'dive' },
  orca: { name: 'DEEP BREACH', open: 'harpoon', spin: 'tumble', final: 'breach' },
  halberd: { name: 'SILVER CRESCENT', open: 'slash', spin: 'spin', final: 'crescent' },
  tempest: { name: 'ORBITAL VERDICT', open: 'rail', spin: 'flip', final: 'orbital' },
  solaris: { name: 'SUNFALL', open: 'uppercut', spin: 'spiral', final: 'nova' },
};
function finisherOf(M, K) { const sig = SIGNATURE[M.uk], fin = sig && crewOf(M.id).fin; return Object.assign({}, FINISHERS[K.def.id] || FINISHERS.carapex, sig || {}, fin ? { line: fin } : {}); }
const SPF = { // finisher poses
  windup: P({ aN: 0.4, eN: 2.3, aF: 1.4, eF: 1.0, lean: 0.25, crouch: 44, hN: 0.5, kN: 0.8, hF: -0.5, kF: 0.6, head: 0.12, glow: 1 }),
  hammer: P({ aN: 2.95, eN: 0.35, aF: 2.95, eF: 0.35, lean: -0.2, crouch: -6, jets: 1, glow: 1 }),
  smash: P({ aN: 1.05, eN: 0.15, aF: 1.05, eF: 0.15, lean: 0.7, crouch: 30, jets: 1, glow: 1 }),
  land: P({ crouch: 100, lean: 0.45, aN: 0.25, eN: 0.5, aF: 1.3, eF: 0.6, hN: 1.05, kN: 1.6, hF: -0.15, kF: 1.25, head: 0.25, glow: 0.8 }),
  dive: P({ lean: 0.9, crouch: -20, hN: -0.4, kN: 0.15, hF: 0.9, kF: 1.7, aN: 0.5, eN: 0.6, aF: 0.4, eF: 0.6, jets: 1, glow: 1 }),
  slash: P({ aN: 2.3, eN: 0.08, aF: 0.4, eF: 1.7, lean: 0.38, crouch: 32, blade: 1, glow: 1 }),
  cross: P({ aN: 0.5, eN: 1.5, aF: 1.6, eF: 0.1, lean: 0.4, crouch: 26, glow: 0.8 }),
  charge: P({ aN: 2.9, eN: 0.3, aF: 0.9, eF: 1.2, lean: -0.1, crouch: 20, head: -0.3, glow: 1, jets: 0.5 }),
  pull: P({ aN: 1.0, eN: 1.7, aF: 0.9, eF: 1.6, lean: -0.32, crouch: 46, hN: 0.35, kN: 0.7, hF: -0.7, kF: 0.45, head: 0.05, glow: 0.8 }), // hauling the harpoon line in
  rail: P({ aN: 1.57, eN: 0, aF: 0.9, eF: 1.3, cannon: 1, lean: 0.06, crouch: 26, hN: 0.4, hF: -0.4, glow: 1 }), // arm cannon levelled
  recoil: P({ aN: 1.9, eN: 0.1, aF: 0.9, eF: 1.3, cannon: 1, lean: -0.14, crouch: 30, hN: 0.4, hF: -0.4, glow: 0.4 }),
  iai: P({ aN: 0.2, eN: 1.6, aF: 0.75, eF: 1.9, lean: 0.5, crouch: 84, hN: 1.0, kN: 1.35, hF: -0.55, kF: 0.75, head: 0.1, blade: 1, glow: 1 }), // crouched, blade low: the draw
  cut: P({ aN: 2.95, eN: 0.05, aF: 0.35, eF: 1.3, lean: 0.2, crouch: 52, hN: 0.85, kN: 1.05, hF: -0.6, kF: 0.6, head: -0.35, blade: 1, glow: 1 }), // the follow-through, blade high
  sky: P({ aN: 3.05, eN: 0.08, aF: 0.6, eF: 1.4, cannon: 1, lean: -0.16, crouch: 14, head: -0.55, glow: 1 }), // cannon at the sky
};
function finHit(K, n, col) { const c = K.aimPoint(); CFX.impact(n); CFX.zoom(0.5, 0.25); FX3.sparks(c.x, c.y, c.z, 34, col, 14); FX3.flash(c.x, c.y, c.z, 320, col); FX3.shock(c.x, c.y, c.z, 520, col); Sound.play('hit', 2); Sound.play('boom', 1.3); Cam.shake(0.8); K.flash = 0.2; }
function* finOpen(S, FD, M, K, o) { // the opening blows, ending with an uppercut that throws it skyward
  const f = S.f, big = o.big, aim = () => { const c = K.aimPoint(); return [c.x, c.y, c.z]; };
  if (FD.open === 'flurry') { // a storm of blows, cut from every side
    const angs = [o.side + 0.55, o.side - 0.95, o.side + Math.PI - 0.45];
    for (let i = 0; i < 6; i++) { const a = angs[i % 3]; S.pose(M, i % 2 ? SPF.cross : SP.punch);
      S.cam({ dur: 0.3, from: { p: () => { const m = mid2(M, K)(); return [m[0] + Math.cos(a) * 950, 200 + (i % 2) * 130, m[2] - Math.sin(a) * 950]; }, l: aim }, fov: 46 });
      yield* S.wait(0.12); finHit(K, 1, i % 2 ? o.glow : '#ffffff'); yield* S.wait(0.16); }
  } else if (FD.open === 'slash') { // three blade slashes
    for (let i = 0; i < 3; i++) { S.pose(M, i % 2 ? SPF.cross : SPF.slash); const c = K.aimPoint();
      S.prop('slash' + i, { kind: 'slash', x: c.x, y: c.y, z: c.z, yaw: M.yaw + Math.PI / 2, rx: (i - 1) * 0.7, rz: rand(-0.5, 0.5), col: o.glow, life: 0.4, hide: false, s: 1.2 });
      const a = o.side + [0.6, -0.85, 0.2][i], dd = 950 + big * 0.45; S.cam({ dur: 0.35, from: { p: () => { const m = mid2(M, K)(); return [m[0] + Math.cos(a) * dd, 170 + i * 90, m[2] - Math.sin(a) * dd]; }, l: aim }, fov: 46 }); finHit(K, 2, o.glow); yield* S.wait(0.32); }
  } else if (FD.open === 'catch') { // it lunges; the robot catches it by the jaw and swings it round
    S.pose(M, SP.catch); const c0 = [K.x, K.z]; let u = 0;
    S.task(r => { u = Math.min(1, u + r * f.slow / 0.45); K.x = lerp(c0[0], M.x + o.ux * (M.rad + K.rad * 0.7), u); K.z = lerp(c0[1], M.z + o.uz * (M.rad + K.rad * 0.7), u); K.y = u * 170; return u >= 1; });
    S.cam({ dur: 1.4, from: { p: cAt(M, 320, 160, 600), l: cHead(M, -60) }, to: { p: cAt(M, 280, 170, 540), l: cHead(M, -50) }, fov: 50 });
    yield* S.wait(0.5); finHit(K, 2, o.blood);
    const yaw0 = M.yaw; let su = 0; CFX.speed(0.9);
    S.task(r => { su = Math.min(1, su + r * f.slow / 0.8); M.yaw = yaw0 + su * TAU; const d = M.rad + K.rad * 0.8, fw = a3f(M.yaw); K.x = M.x + fw[0] * d; K.z = M.z + fw[1] * d; K.yaw = M.yaw + Math.PI; K.y = 170 + Math.sin(su * Math.PI) * 70; return su >= 1; });
    yield* S.wait(0.85);
  } else if (FD.open === 'harpoon') { // ORCA: the harpoon bites, the line goes tight, and the monster is hauled in to be caught
    S.pose(M, SPF.rail); yield* S.wait(0.15); const h0 = handPos(M, 0), c0 = K.aimPoint(), hv = [c0.x - h0[0], c0.y - h0[1], c0.z - h0[2]], hl = Math.hypot(hv[0], hv[1], hv[2]) || 1, ht = hl / 2600;
    f.projs.push({ own: 'fx', fx: 1, kind: 'harpoon', x: h0[0], y: h0[1], z: h0[2], vx: hv[0] / hl * 2600, vy: hv[1] / hl * 2600, vz: hv[2] / hl * 2600, r: 26, life: ht, col: o.glow });
    Sound.play('dart'); Sound.play('clang', 0.6); FX3.flash(h0[0], h0[1], h0[2], 90, o.glow);
    const a = o.side + 0.3, dd = 1000 + big * 0.4; S.cam({ dur: 1.6, from: { p: () => { const m = mid2(M, K)(); return [m[0] + Math.cos(a) * dd, 200, m[2] - Math.sin(a) * dd]; }, l: () => { const m = mid2(M, K)(); return [m[0], 240, m[2]]; } }, fov: [48, 44] });
    yield* S.wait(ht); finHit(K, 2, o.glow); Sound.play('servo');
    S.prop('tether', { kind: 'tether', col: o.glow, hide: false, from: () => handPos(M, 0), to: aim });
    yield* S.wait(0.22); S.pose(M, SPF.pull); CFX.whip(-1); CFX.speed(0.6);
    const k0 = [K.x, K.z, K.y], tx = M.x + o.ux * (M.rad + K.rad * 0.7), tz = M.z + o.uz * (M.rad + K.rad * 0.7); let u = 0;
    S.task(r => { u = Math.min(1, u + r * f.slow / 0.55); const e = easeIn(u); K.x = lerp(k0[0], tx, e); K.z = lerp(k0[1], tz, e); K.y = lerp(k0[2], 170, e); if (chance(0.8)) FX3.splash(K.x, K.z, 8, 1.3); return u >= 1; });
    yield* S.until(() => u >= 1, 1.2); S.unprop('tether'); S.pose(M, SP.catch); finHit(K, 2, o.blood);
    const yaw0 = M.yaw; let su = 0; CFX.speed(0.9);
    S.task(r => { su = Math.min(1, su + r * f.slow / 0.8); M.yaw = yaw0 + su * TAU; const d = M.rad + K.rad * 0.8, fw = a3f(M.yaw); K.x = M.x + fw[0] * d; K.z = M.z + fw[1] * d; K.yaw = M.yaw + Math.PI; K.y = 170 + Math.sin(su * Math.PI) * 70; return su >= 1; });
    S.cam({ dur: 1.4, from: { p: cAt(M, 320, 160, 600), l: cHead(M, -60) }, to: { p: cAt(M, 280, 170, 540), l: cHead(M, -50) }, fov: 50 });
    yield* S.wait(0.85);
  } else if (FD.open === 'rail') { // TEMPEST: three rail-cannon shots point blank, each from a new angle; the third throws it skyward
    for (let i = 0; i < 3; i++) { const a = o.side + [-0.7, 0.75, 0.1][i], dd = 900 + big * 0.45;
      S.cam({ dur: 0.5, from: { p: () => { const m = mid2(M, K)(); return [m[0] + Math.cos(a) * dd, 160 + i * 80, m[2] - Math.sin(a) * dd]; }, l: aim }, fov: 46 });
      S.pose(M, SPF.rail); yield* S.wait(i ? 0.14 : 0.26);
      const h = handPos(M, 30), c = K.aimPoint(), v = [c.x - h[0], c.y - h[1], c.z - h[2]], L = Math.hypot(v[0], v[1], v[2]) || 1;
      f.projs.push({ own: 'fx', fx: 1, kind: 'lance', x: h[0], y: h[1], z: h[2], x0: h[0], y0: h[1], z0: h[2], dx: v[0] / L, dy: v[1] / L, dz: v[2] / L, len: L + 500, vx: 0, vy: 0, vz: 0, r: 40, w: 2.2, life: 0.32, col: o.glow });
      FX3.flash(h[0], h[1], h[2], 200, o.glow); Sound.play('plasma'); S.pose(M, SPF.recoil); finHit(K, i < 2 ? 2 : 3, o.glow);
      yield* S.wait(0.28); }
  }
  if (FD.open !== 'rail') { S.pose(M, SP.upper); finHit(K, 3, o.glow); } Sound.play('roar', 1.2, (K.def.pitch || 1) * 1.1);
  S.cam({ dur: 2.2, from: { p: cAt(M, -260, 70, 440), l: () => [K.x, Math.max(K.y, 0) + big * 0.5, K.z] }, to: { p: cAt(M, -330, 60, 530), l: () => [K.x, Math.max(K.y, 0) + big * 0.55, K.z] }, fov: [56, 50] });
  const y0 = K.y, p0 = K.pitch || 0, yw0 = K.yaw, H = 560 * (FD.high || 1); let u = 0; S.slow(0.35);
  S.task(r => { if (o.stop) return true; u = Math.min(1, u + r * f.slow / 0.8); K.y = y0 + easeOut(u) * H; if (FD.spin === 'flip') K.pitch = p0 - easeOut(u) * Math.PI; else if (FD.spin === 'tumble') { K.pitch = p0 - u * 2.4; K.yaw = yw0 + u * 1.5; } else K.yaw = yw0 + easeOut(u) * TAU * 1.25; if (chance(0.5)) FX3.blood(K.x, K.y + 100, K.z, 2, o.blood); return u >= 1; });
  yield* S.wait(0.95);
}
function* finFinal(S, FD, M, K, o) { // up after it, the last blow, and the sea explodes
  if (FD.final === 'crescent' || FD.final === 'orbital') { yield* finStand(S, FD, M, K, o); return; }
  const f = S.f, big = o.big, above = FD.final === 'dive' ? big * 0.95 : FD.final === 'nova' ? 0 : big * 0.35, my0 = M.y; let ju = 0;
  S.slow(0.5); Sound.play('ultStart', 0.8);
  if (FD.final === 'breach') { // ORCA: down into the sea, under the monster, and up out of the water behind it
    S.pose(M, SPF.dive); FX3.splash(M.x, M.z, 140, 2.6); Sound.play('splash', 2.2);
    const bx = M.x, bz = M.z, rd = K.rad + M.rad * 0.6, tx = K.x + o.ux * rd, tz = K.z + o.uz * rd; let su = 0;
    S.task(r => { su = Math.min(1, su + r / 0.42); const e = easeIn(su); M.y = lerp(my0, -640, e); M.x = lerp(bx, tx, e); M.z = lerp(bz, tz, e); if (chance(0.6)) FX3.splash(M.x, M.z, 10, 1.2); return su >= 1; });
    S.cam({ orbit: () => [K.x, 0, K.z], a: [o.side + 0.35, o.side + 0.55], d: [1500 + big * 0.4, 1350 + big * 0.35], h: [90, 140], l: () => [K.x, Math.max(K.y, 0) * 0.55 + 60, K.z], dur: 1.6, fov: [46, 42] });
    yield* S.wait(0.5); boil(S, tx, tz, 0.4, 160); yield* S.wait(0.2);
    M.yaw = yawTo(-o.ux, -o.uz); S.pose(M, SPF.hammer); FX3.splash(M.x, M.z, 300, 4.2); FX3.ring(M.x, M.z, 820, 'rgba(230,245,255,0.9)'); FX3.shock(M.x, 40, M.z, 900, o.glow); Sound.play('splash', 3); Sound.play('boom', 1.8); Cam.shake(0.8); CFX.whip(1);
    const ry0 = M.y; S.task(r => { ju = Math.min(1, ju + r / 0.42); M.y = lerp(ry0, Math.max(0, K.y + above), easeOut(ju)); if (chance(0.9)) FX3.splash(M.x, M.z, 12, 1.6); if (chance(0.7)) FX3.embers(M.x, M.y + 40, M.z, 2, o.glow); return ju >= 1; });
    yield* S.wait(0.45);
  } else {
    S.pose(M, FD.final === 'nova' ? SPF.charge : SPF.hammer); FX3.splash(M.x, M.z, 60, 2);
    S.task(r => { ju = Math.min(1, ju + r / 0.5); M.y = lerp(my0, Math.max(0, K.y + above), easeOut(ju)); if (chance(0.7)) FX3.embers(M.x, M.y + 40, M.z, 2, o.glow); return ju >= 1; });
    S.cam({ orbit: () => [(M.x + K.x) / 2, 0, (M.z + K.z) / 2], a: [o.side + 0.7, o.side + 1.6], d: [1300 + big * 0.4, 1150 + big * 0.35], h: () => Math.max(K.y, 0) * 0.8 + 160, l: () => [(M.x + K.x) / 2, (Math.max(M.y, 0) + K.y) / 2 + big * 0.3, (M.z + K.z) / 2], dur: 1.7, fov: [46, 40] });
    yield* S.wait(0.75);
  }
  if (FD.final === 'nova') { // a ball of light built over its head, then hurled
    const nb = S.prop('nova', { kind: 'glowball', col: o.glow, r: 10, hide: false, thrown: false }); let nu = 0;
    S.task(r => { if (nb.thrown) return true; nu = Math.min(1, nu + r / 1.1); const hp = handPos(M, 110); nb.x = hp[0]; nb.y = hp[1]; nb.z = hp[2]; nb.r = 10 + nu * 120; });
    eyeFlare(M, o.glow, 1.8, 1.1); Sound.play('charge', 1.6); CFX.aura(M, 1.6, o.glow);
    S.cam({ dur: 1.3, from: { p: cAt(M, -560, 60, 480), l: () => [nb.x, nb.y - 40, nb.z] }, to: { p: cAt(M, -500, 90, 420), l: () => [nb.x, nb.y - 60, nb.z] }, fov: [48, 42] }); // over the shoulder: the ball, then the monster beyond it
    yield* S.wait(1.15); nb.thrown = true; S.pose(M, SPF.smash); const b0 = [nb.x, nb.y, nb.z]; let bu = 0;
    S.task(r => { bu = Math.min(1, bu + r / 0.25); const c = K.aimPoint(); nb.x = lerp(b0[0], c.x, bu); nb.y = lerp(b0[1], c.y, bu); nb.z = lerp(b0[2], c.z, bu); return bu >= 1; });
    yield* S.wait(0.26); S.unprop('nova'); CFX.flash('#ffffff', 0.55);
  } else S.pose(M, FD.final === 'dive' ? SPF.dive : SPF.smash);
  finStrike(S, FD, K, o);
  yield* finCrash(S, FD, M, K, o);
}
function* finStand(S, FD, M, K, o) { // finishing from the ground: one flying cut (HALBERD) or a beam called down from orbit (TEMPEST)
  const f = S.f, big = o.big;
  if (FD.final === 'crescent') {
    S.slow(0.4); S.pose(M, SPF.iai); Sound.play('servo'); Sound.play('ultStart', 0.8); eyeFlare(M, o.glow, 1.5, 0.9); CFX.aura(M, 1.2, o.glow);
    const both = () => { const c = K.aimPoint(), hh = cineHead(M, 0); return [(M.x + K.x) / 2, (hh[1] + c.y) / 2, (M.z + K.z) / 2]; }; // framing the crouched robot and the monster above it
    S.cam({ dur: 1.3, from: { p: cAt(M, 220, 40, 1000), l: both }, to: { p: cAt(M, 200, 30, 940), l: both }, fov: [48, 44] }); // low and side-on: the robot coiled under the falling monster
    yield* S.wait(0.85);
    S.pose(M, SPF.cut); const h = handPos(M, 0), c = K.aimPoint(), v = [c.x - h[0], c.y - h[1], c.z - h[2]], L = Math.hypot(v[0], v[1], v[2]) || 1, sp = 3400;
    const cr = { own: 'fx', fx: 1, kind: 'crescent', x: h[0] + v[0] * 0.4, y: h[1] + v[1] * 0.4, z: h[2] + v[2] * 0.4, vx: v[0] / L * sp, vy: v[1] / L * sp, vz: v[2] / L * sp, r: 230 + big * 0.18, life: L / sp + 0.5, col: o.glow }; f.projs.push(cr); // already clear of the blade, so the robot reads
    CFX.whip(1); Sound.play('clang', 0.5); S.slow(0.12); // the cut hangs in the air: the swing and the crescent crawl...
    S.cam({ dur: 1.0, from: { p: cAt(M, 820, 50, 560), l: both }, to: { p: cAt(M, 780, 40, 520), l: both }, fov: [50, 47] }); // the robot mid follow-through, its crescent rising at the monster
    yield* S.wait(0.8); S.slow(1);
    yield* S.until(() => { const k = K.aimPoint(); return cr.dead || Math.hypot(cr.x - k.x, cr.y - k.y, cr.z - k.z) < 160; }, 0.6); // ...then it lands at full speed
    finStrike(S, FD, K, o); S.pose(M, SP.stand); Sound.play('clang', 1.2); // the blade folds away as the monster falls
  } else { // orbital: a beam up to the satellite, a target painted on the sea, and the sky answers
    S.slow(0.45); S.pose(M, SPF.sky); eyeFlare(M, o.glow, 1.6, 0.9); Sound.play('charge', 1.2);
    yield* S.wait(0.25); const h = handPos(M, 40);
    f.projs.push({ own: 'fx', fx: 1, kind: 'lance', x: h[0], y: h[1], z: h[2], x0: h[0], y0: h[1], z0: h[2], dx: 0, dy: 1, dz: 0, len: 4200, vx: 0, vy: 0, vz: 0, r: 14, w: 1, life: 0.55, col: o.glow }); Sound.play('plasma');
    S.cam({ dur: 1.2, from: { p: cAt(M, -420, 20, 260), l: cHead(M, 40) }, to: { p: cAt(M, -380, 10, 220), l: () => [M.x, 1800, M.z] }, fov: [52, 58] }); // low, tilting up the beam into the sky
    yield* S.wait(0.8);
    f.mark(K.x, K.z, 320 + K.rad, o.glow, 2.2); Sound.play('charge', 1.6);
    S.cam({ orbit: () => [K.x, 0, K.z], a: [o.side + 0.5, o.side + 0.75], d: [1700 + big * 0.4, 1500 + big * 0.35], h: [1750, 1900], l: () => [K.x, Math.max(K.y, 0) * 0.4, K.z], dur: 1.6, fov: [50, 47] }); // high above the rooftops, looking down: the target ring on the sea
    yield* S.wait(0.7);
    f.projs.push({ own: 'fx', fx: 1, kind: 'lance', x: K.x, y: 4600, z: K.z, x0: K.x, y0: 4600, z0: K.z, dx: 0, dy: -1, dz: 0, len: 4600, vx: 0, vy: 0, vz: 0, r: 120, w: 5, life: 1.4, col: o.glow });
    World.flash = 0.9; Sound.play('boom', 2.6); Sound.play('plasma'); FX3.splash(K.x, K.z, 160, 3.6);
    yield* S.wait(0.06); finStrike(S, FD, K, o);
  }
  yield* finCrash(S, FD, M, K, o);
}
function finStrike(S, FD, K, o) { // the last blow lands (on the storm eel, lightning answers it)
  const c = K.aimPoint(); CFX.impact(4); CFX.zoom(0.75, 0.28); FX3.flash(c.x, c.y, c.z, 560, '#ffffff', 0.4); FX3.shock(c.x, c.y, c.z, 950, o.glow); FX3.sparks(c.x, c.y, c.z, 60, o.glow, 18); Sound.play('boom', 2.5); Sound.play('hit', 2.2); Cam.shake(1); World.flash = Math.max(World.flash, 0.5);
  if (FD.final === 'bolt' || K.def.id === 'voltmaw') { S.prop('fbolt', { kind: 'bolt', x: K.x, y: 0, z: K.z, life: 0.7, hide: false }); World.flash = 1; Sound.play('thunder', 1.4); Sound.play('zap'); }
}
function* finCrash(S, FD, M, K, o) { // it falls into the sea, and the robot lands after it
  const big = o.big; o.stop = true; S.slow(1); const ky0 = K.y; let du = 0;
  S.task(r => { du = Math.min(1, du + r / 0.38); K.y = lerp(ky0, -big * 0.35, easeIn(du)); if (FD.final === 'dive') M.y = Math.max(0, K.y + 140); return du >= 1; });
  const sa = o.side + 0.35, hx = K.x, hz = K.z, hd = 1500 + big * 0.5;
  S.cam({ dur: 1.6, from: { p: [hx + Math.cos(sa) * hd, 210, hz - Math.sin(sa) * hd], l: [hx, 300 + big * 0.2, hz] }, to: { p: [hx + Math.cos(sa) * hd * 0.92, 180, hz - Math.sin(sa) * hd * 0.92], l: [hx, 250, hz] }, fov: [46, 43] });
  yield* S.until(() => du >= 1, 0.8);
  FX3.splash(K.x, K.z, 220, 4); FX3.ring(K.x, K.z, 900, 'rgba(230,245,255,0.9)'); FX3.shock(K.x, 60, K.z, 1300, '#cfe8ff'); Sound.play('splash', 3); Sound.play('boom', 2.2); Cam.shake(1); CFX.impact(2);
  if (FD.quake) { // ANVIL: the sea floor itself answers the blow
    Sound.play('quake', 1.4); CFX.impact(3); Cam.shake(1.4); World.flash = Math.max(World.flash, 0.35);
    for (let i = 0; i < 3; i++) FX3.ring(K.x, K.z, 1300 + i * 650, 'rgba(255,214,160,0.85)');
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = 700 + big * 0.3; FX3.splash(K.x + Math.cos(a) * r, K.z + Math.sin(a) * r, 120, 3); }
  }
  const my2 = M.y; let lu = 0;
  if (my2 > 5) S.task(r => { lu = Math.min(1, lu + r / 0.45); M.y = lerp(my2, 0, easeIn(lu)); if (lu >= 1) { FX3.splash(M.x, M.z, 90, 2.4); FX3.shock(M.x, 50, M.z, 420, '#cfe8ff'); Sound.play('splash', 2); } return lu >= 1; });
  yield* S.wait(0.5);
}
function finisherCine(K) {
  return function* (S) {
    const f = S.f, M = f.mech, FD = finisherOf(M, K), big = K.def.height * (K.scale || 1), sc = M.d.scale || 1, glow = (M.cols && M.cols.glow) || '#77ffff', blood = K.def.blood || '#ff5a5a';
    S.gripK(K); S.grip(M); K.cineGo = null; K.cineFace = null; K.vx = K.vz = 0; M.vx = M.vz = 0; K.pitch = 0;
    f.projs = f.projs.filter(p => p.own === 'mech'); f.hazards = []; f.waves = []; f.decals = []; f.beam3 = null; f.abyss = null; f.inks = [];
    const d0 = Math.hypot(K.x - M.x, K.z - M.z) || 1, ux = (K.x - M.x) / d0, uz = (K.z - M.z) / d0, side = yawTo(ux, uz) + Math.PI / 2, stand = K.rad + M.rad + 30, o = { ux, uz, big, glow, blood, side };
    M.yaw = yawTo(ux, uz); S.pose(M, SP.brace); S.kanim(K, { jaw: 1, lean: -0.45 }, 8);
    if (K.y > 10 || K.y < -10) S.task(r => { K.y = K.y > 0 ? Math.max(0, K.y - r * 1400) : Math.min(0, K.y + r * 1400); return Math.abs(K.y) < 1; }); // fliers and divers come to the waterline first
    // 1) the last hit stops time
    CFX.impact(3); CFX.freeze(0.85, blood); CFX.zoom(1, 0.5); Sound.play('boom', 1.5); if (Music.duck) Music.duck(0.45, 3);
    S.cam({ orbit: mid2(M, K), a: [side + 0.3, side + 0.12], d: [1250 + big * 0.6, 1080 + big * 0.5], h: [170, 150], l: () => { const m = mid2(M, K)(); return [m[0], 200 + big * 0.2, m[2]]; }, dur: 1.3, fov: [44, 40] });
    yield* S.wait(1.05);
    // 2) the pilots power up
    S.pose(M, SPF.windup); eyeFlare(M, glow, 1.8, 0.9); CFX.aura(M, 2, glow); Sound.play('charge', 1.4);
    S.cam({ dur: 2.2, from: { p: cAt(M, 600, 250 * sc, -430), l: cHead(M, -70) }, to: { p: cAt(M, 500, 290 * sc, -330), l: cHead(M, -45) }, fov: [40, 33] });
    S.say(FD.line[0], FD.line[1], { hold: 1.0 });
    yield* S.wait(1.3);
    CFX.slam({ title: FD.name, tag: 'FINISHER', sub: M.d.name + '   ·   ' + (Run.pilot || 'PILOT') + ' + ' + (M.d.copilot || 'ECHO'), col: glow, side: 'left', small: true, dur: 1.15, freeze: 0.55, quiet: true });
    yield* S.wait(0.95);
    // 3) the dash
    const sx = M.x, sz = M.z, tx = K.x - ux * stand, tz = K.z - uz * stand; let du = 0;
    S.pose(M, SP.punch);
    S.task(r => { du = Math.min(1, du + r * f.slow / 0.3); M.x = lerp(sx, tx, easeIn(du)); M.z = lerp(sz, tz, easeIn(du)); if (chance(0.8)) FX3.splash(M.x, M.z, 4, 1.1); return du >= 1; });
    CFX.whip(1); CFX.speed(0.45); Sound.play('dashSfx');
    S.cam({ dur: 0.5, from: { p: () => [M.x + Math.sin(M.yaw) * 640, 170, M.z + Math.cos(M.yaw) * 640], l: () => [M.x + ux * 220, 210, M.z + uz * 220] }, fov: 54 });
    yield* S.until(() => du >= 1, 0.8);
    yield* finOpen(S, FD, M, K, o);
    yield* finFinal(S, FD, M, K, o);
    // 4) the robot rises from the spray; the monster is finished
    K.inv = 0; K.cineHold = false; K.cineAnim = null; if (K.state !== 'dead') { K.hp = 0; f.quietKO = true; K.die(); }
    S.pose(M, SPF.land); boil(S, K.x, K.z, 2.8, 220);
    S.cam({ dur: 3.2, from: { p: cAt(M, 600, 45, -330), l: cHead(M, -170) }, to: { p: cAt(M, 500, 70, -270), l: cHead(M, -95) }, fov: [44, 37] });
    yield* S.wait(0.75); S.pose(M, SP.stand); eyeFlare(M, glow, 2.2, 0.75); Sound.play('servo');
    yield* S.wait(0.4); CFX.slam({ title: 'NEUTRALIZED', tag: K.def.name + '  DOWN', sub: 'THE TIDE IS BROKEN', col: '#77ffff', side: 'right', dur: 1.8, quiet: true });
    yield* S.wait(1.9);
  };
}

// ---------- the story director ----------
const STORY3 = {
  cinematic() { return !!(typeof R3 !== 'undefined' && R3 && R3.on && typeof Fight3 !== 'undefined'); },
  chapter(id) { return CHAPTERS.find(c => c.id === id); },
  interlude(i) { // the hangar debrief, with your co-pilot's own lines in it (23d: iN replaces the pilots' lines, iNx adds more, at { at: index } or the end)
    const base = INTERLUDES[i] || [], rep = crewLines('i' + i, null), add = crewLines('i' + i + 'x', null), out = []; let done = false;
    for (const l of base) { if (rep && (l[0] === 'p1' || l[0] === 'p2')) { if (!done) { out.push(...rep); done = true; } continue; } out.push(l); }
    if (rep && !done) out.push(...rep);
    if (add) { const at = add[0][2] && add[0][2].at; out.splice(at === undefined ? out.length : Math.min(at, out.length), 0, ...add); }
    return out;
  },
  fightEnter(f) {
    f.cineProps = new Map(); f.seaGlow = null; f.cineCockpit = false; f.cine = null;
    if (Run.mode !== 'story' || !this.cinematic() || f.roam || f.net) return;
    const ch = this.chapter(f.def.id); if (!ch) return;
    f.chapter = ch; f.radioSet = ch.radio; f.drawWorld = rdt => drawCineProps(f, rdt);
    f.storyPhase = (p, K) => STORY3.clash(f, p, K); f.storyOutro = rdt => STORY3.outroStep(f, rdt); f.spareK = K => STORY3.spare(f, K);
    f.nameCard = 0; if ((Save.data.storyMax || 0) < Run.stage) { Save.data.storyMax = Run.stage; Save.save(); }
    if (f.retry || !ch.intro) { Music.play(ch.music); return; }
    f.phase = 'cine'; f.controlsLocked = true; Music.play('tension', { fade: 0.15 }); // the scene sets the mood (not the fight track yet)
    for (const M of f.mechs) { M.set('idle'); M.y = 0; M.dropT = 0; M.pose = P({}); M.tpose = P({}); }
    for (const K of f.kaijus) K.cineHold = true;
    f.overlay = drawCineOverlay;
    f.cine = new Cine(f, ch.intro, { fade: 1, onEnd: () => STORY3.startFight(f) });
  },
  startFight(f) {
    const ch = f.chapter, fx = f.storyFx || {}, main = f.kaijus[0], M = f.mech;
    f.cine = null; f.overlay = null; f.cineCockpit = false; f.slow = 1; f.slowT = 0; f.beam3 = null;
    if (f.fogSave) { R3.fog.near = f.fogSave[0]; R3.fog.far = f.fogSave[1]; f.fogSave = null; }
    for (const K of f.kaijus) {
      K.cineHold = false; K.cineAnim = null; K.cineGo = null; K.cineFace = null; K.inv = 0; K.mem.e0 = K.mem.e1 = 0;
      if (K.state === 'hidden') { if (K === main) { K.set('idle'); K.y = 0; } else K.set('emerge'); } // a partner monster (LEGEND finale) shows up now
      else if (K.state !== 'emerge') { if (K.state === 'cine' || K.state === 'move' || K.state === 'grab') { K.move = null; K.mem.m = {}; if (K.grabbed) { const G = K.grabbed; K.grabbed = null; G.grabber = null; if (G.state === 'grabbed') G.set('idle'); } K.set('idle'); } K.y = 0; K.a.reach = 0; }
      K.aiT = Math.max(K.aiT || 0, 1.0);
    }
    for (const Q of f.mechs) { Q.cineCtl = null; Q.cinePose = null; Q.cineFace = null; Q.inv = 0.6; if (Q.state === 'cine' || Q.state === 'drop') { Q.set('idle'); Q.y = 0; } }
    if (M) { if (fx.sync) M.addSync(fx.sync); if (fx.hurt) M.hp = Math.max(1, M.hp - M.maxHp * fx.hurt); if (main) f.camYaw = yawTo(main.x - M.x, main.z - M.z); }
    if (main && fx.kHurt) main.hp = Math.max(1, main.hp - main.maxHp * fx.kHurt);
    if (main && fx.kStagger && kaijuLive(main)) main.stagger(fx.kStagger);
    f.phase = 'fight'; f.controlsLocked = false; f.banner('ENGAGE!', '#ffd23a', 1.3); Sound.play('confirm'); f.radio(f.double ? 'double' : 'start'); Music.play(ch.music);
  },
  clash(f, p, K) {
    const ch = f.chapter; if (!ch || !ch.clash || p < 3 || f.clashed || f.cine || f.phase !== 'fight' || K !== f.kaijus[0]) return;
    const M = f.mech; if (!mechLive(M) || M.state === 'grabbed' || M.state === 'ult' || M.state === 'grapple' || f.ult) return;
    f.clashed = true; f.phase = 'cine'; f.controlsLocked = true; f.overlay = drawCineOverlay;
    f.cine = new Cine(f, clashScene(ch.clash, K), { onEnd: S => STORY3.endClash(f, K, S) });
  },
  endClash(f, K, S) {
    const ok = S.clashOk !== false, M = f.mech;
    K.cineHold = false; K.cineAnim = null; K.cineGo = null; K.cineFace = null; K.inv = 0;
    if (kaijuLive(K)) { K.set('idle'); if (ok) K.stagger(2.2); else K.aiT = 0.8; }
    for (const K2 of f.kaijus) if (K2 !== K && K2.cineHold) { K2.cineHold = false; K2.inv = 0; if (K2.state === 'cine') K2.set('idle'); }
    if (M) { M.cineCtl = null; M.cinePose = null; M.cineFace = null; M.inv = 0.5; if (M.state === 'cine') M.set(ok ? 'idle' : 'down'); }
    f.cine = null; f.overlay = null; f.cineCockpit = false; f.slow = 1; f.slowT = 0;
    if (f.phase === 'cine') { f.phase = 'fight'; f.controlsLocked = false; }
  },
  spare(f, K) { // the last monster drops: instead of dying it becomes the target of a directed finishing move
    if (f.phase !== 'fight' || f.cine || f.ult || K.mem.throwFin || K.state === 'held' || K.state === 'thrown' || K.spared) return false;
    if (f.kaijus.some(o => o !== K && kaijuLive(o))) return false;
    const M = f.mech; if (!mechLive(M) || M.state === 'grabbed' || M.state === 'grapple') return false;
    K.spared = true; K.hp = 1;
    if (K.grabbed) { const G = K.grabbed; K.grabbed = null; if (G.state === 'grabbed') { G.grabber = null; G.set('idle'); } }
    K.move = null; K.mem.m = {}; K.tele = 0; K.warn = null; K.vx = K.vz = 0; K.set('cine'); K.inv = 999; K.cineHold = true;
    f.phase = 'cine'; f.controlsLocked = true; f.overlay = drawCineOverlay;
    f.cine = new Cine(f, finisherCine(K), { barsIn: false, onEnd: () => STORY3.endFinisher(f, K) });
    return true;
  },
  endFinisher(f, K) {
    const M = f.mech; f.cine = null; f.overlay = null; f.slow = 1; f.slowT = 0; f.cineCockpit = false;
    if (M) { M.cineCtl = null; M.cinePose = null; M.cineFace = null; M.y = 0; if (M.state === 'cine') M.set('idle'); }
    if (K.state !== 'dead') { K.inv = 0; K.cineHold = false; K.hp = 0; f.quietKO = true; K.die(); } // (skipped: it still goes down)
    if (f.phase === 'cine') { f.phase = 'fight'; f.controlsLocked = false; }
  },
  outroStep(f, rdt) {
    const ch = f.chapter; if (!ch || f.phase !== 'won' || !ch.outro || f.outroDone) return false;
    f.outT += rdt;
    if (!f.cine) {
      if (f.outT > 1.8) for (const m of f.mechs) if (m.state !== 'win' && m.state !== 'ko' && !m.gone && m.state !== 'cine') m.set('win');
      if (f.outT > 2.9) {
        f.overlay = drawCineOverlay;
        f.cine = new Cine(f, ch.outro, { onEnd: () => { f.cine = null; f.overlay = null; f.cineCockpit = false; f.outroDone = true; f.outT = 4.2; for (const m of f.mechs) { m.cineCtl = null; m.cinePose = null; m.cineFace = null; if (m.state === 'cine') m.set('win'); } } });
      }
    }
    return true;
  },
};
function drawCineProps(f, rdt) { if (!f.cineProps) return; for (const p of f.cineProps.values()) { if (p.hide) continue; const fn = CINE_PROPS[p.kind]; if (!fn) continue; try { fn(p, rdt); } catch (e) { reportError(e); p.hide = true; } } }

// ---------- the debrief in the repair hangar, then the upgrade pick ----------
class InterludeScene extends HangarScene {
  constructor(lines) { super(); this.lines = lines || []; }
  enter() {
    super.enter(); this.talk = this.lines.length > 0; const lines = this.lines;
    if (this.talk) this.cine = new Cine(this, function* (S) { yield* S.wait(0.7); for (const [w, t] of lines) yield* S.line(w, t); yield* S.wait(0.4); }, { dof: false, onEnd: () => { this.talk = false; this.cine = null; this.t = 0; } });
  }
  update(dt) { if (this.talk && this.cine) { this.t += dt; this.cine.step(dt); return; } super.update(dt); }
  draw() {
    if (!this.talk || !this.cine) return super.draw();
    ctx.clearRect(0, 0, W, H); idlePose(this.m, this.t);
    if (R3 && R3.on) { if (Math.sin(this.t * 9) > 0.3) FX.sparks(rand(-60, 60), GROUND - rand(200, 320), 2, -1, '#ffd27a', 5); const u = easeInOut(clamp(this.t / 16, 0, 1)); R3W.renderShowroom(this.m, this.t, { x: 0, spin: false, view: [0, lerp(300, 230, u), lerp(640, 900, u), lerp(0.62, 0.18, u), lerp(0.02, 0.08, u)] }); R3W.vignette(); }
    else { drawHangar(this.t); Cam.apply(); drawMech(this.m); Cam.screen(); }
    txt('DEBRIEF  ·  REPAIR BAY 3', W - 40, 112, 14, '#9fdcff', 'right', FONT_M, 0.8, 4);
    txt('NEXT: CHAPTER ' + (Run.stage + 1) + '  ·  ' + (CHAPTERS[Run.stage] ? CHAPTERS[Run.stage].title : ''), W - 40, 136, 13, '#ffd0a0', 'right', FONT_M, 0.8, 3);
    this.cine.draw();
  }
}
// ---------- credits ----------
class CreditsScene extends EndingScene {
  enter() { super.enter(); Music.play('ending'); this.end = 34; const md = MECHS[Run.mech] || MECHS.aegis;
    this.roll = [['TIDEBREAKER', 64, 'title'], ['', 30], ['STARRING', 16, 'head'], [Run.pilot + '  ·  PILOT 1', 24], [md.copilot + '  ·  PILOT 2', 24], ['CMDR. HALVERSEN  ·  HARBOR CONTROL', 20], ['DR. MAREN  ·  RIFT RESEARCH', 20], [md.name + '  ·  THE TIDEBREAKER', 20], ['', 30],
      ['THE MONSTERS', 16, 'head'], ['CARAPEX  ·  VOLTMAW  ·  RIPJAW', 22], ['STORMWING  ·  TETHRAX  ·  HADAL', 22], ['', 30],
      ['YOUR RUN', 16, 'head'], ['TIME  ' + fmtTime(Run.time) + '     SCORE  ' + Run.score, 20], ['GRADES  ' + Run.grades.join('  '), 20], ['DIFFICULTY  ' + DIFF[Run.diff].name, 18], ['', 30],
      ['MADE WITH', 16, 'head'], ['three.js  ·  PeerJS', 18], ['Every robot, monster, sound and song is made by code.', 16], ['', 40], ['THANK YOU FOR PLAYING', 30, 'title2']]; }
  update(dt) { this.t += dt; World.update(dt); Cam.update(dt, 1050 + Math.min(this.t, 20) * 3, 1); World.focus = { x: 1400, y: 300 };
    if ((hit('confirm') || Input.mouse.click) && this.t > 1) { if (this.t < this.end) { this.t = this.end; Sound.play('ui'); } else if (this.t > this.end + 1) { Sound.play('confirm'); setScene(new TitleScene()); } } }
  draw() {
    this.m.pose = poseMix(P({}), P({ aN: 2.95, eN: 0.25, lean: -0.06, head: -0.2, glow: 0.6 }), easeInOut(clamp((this.t - 2) / 1.5, 0, 1)));
    if (R3 && R3.on) { ctx.clearRect(0, 0, W, H); R3W.renderEnding(this); R3W.vignette(); } else { World.drawBack(); Cam.apply(); drawMech(this.m); drawParts(false); World.drawWaterFront(); World.drawFront(); }
    const g = ctx.createLinearGradient(W * 0.38, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.7)'); ctx.fillStyle = g; ctx.fillRect(W * 0.38, 0, W * 0.62, H);
    let y = H + 40 - Math.min(this.t, this.end) * 46; const x = W * 0.7;
    for (const [s, size, kind] of this.roll) { if (y > -60 && y < H + 60 && s) { if (kind === 'title' || kind === 'title2') txtGlow(s, x, y, size, '#fff', kind === 'title' ? '#3ad7ff' : '#ffcf8a', 'center', FONT_D, 1, 6); else txt(s, x, y, size, kind === 'head' ? '#ffcf8a' : '#eef4fa', 'center', kind === 'head' ? FONT_M : FONT_D, 1, kind === 'head' ? 6 : 2); } y += size + 22; }
    if (this.t >= this.end - 2) { const a = clamp((this.t - this.end + 2) / 1.5, 0, 1); txtGlow('THE RIFT IS SEALED', x, H * 0.36, 44, '#fff', '#ffcf8a', 'center', FONT_D, a, 6);
      if (Run.newUnlocks && Run.newUnlocks.length) txtGlow('UNLOCKED:  ' + Run.newUnlocks.join('   +   '), x, H * 0.48, 18, '#ffcf3a', '#ff8a00', 'center', FONT_D, a, 2);
      txt('CHAPTER SELECT IS NOW OPEN ON THE TITLE SCREEN', x, H * 0.56, 13, '#9fdcff', 'center', FONT_M, a, 3);
      if (this.t > this.end + 1) txt('PRESS ENTER', x, H - 40, 18, '#fff', 'center', FONT_D, 0.5 + 0.5 * Math.sin(this.t * 4), 4); }
  }
}
// ---------- chapter select (replay any chapter you have reached) ----------
class ChapterSelectScene {
  enter() { this.t = 0; this.sel = 0; Music.play('hangar'); this.max = Save.data.clears ? CHAPTERS.length - 1 : Math.min(CHAPTERS.length - 1, Save.data.storyMax || 0); }
  update(dt) {
    this.t += dt; menuNav(this, CHAPTERS.length + 1); hoverRow(this, W / 2, 200, 66, CHAPTERS.length + 1, 380);
    const c = clickRow(W / 2, 200, 66, CHAPTERS.length + 1, 380); if (c >= 0) this.sel = c;
    if (hit('back')) { Sound.play('ui'); setScene(new TitleScene()); return; }
    if ((hit('confirm') || c >= 0) && this.t > 0.3) {
      if (this.sel === CHAPTERS.length) { Sound.play('ui'); setScene(new TitleScene()); return; }
      if (this.sel > this.max) { Sound.play('ui', 3); return; }
      Sound.play('confirm'); Run.startStage = this.sel; setScene(new SelectScene('story'));
    }
  }
  draw() {
    drawHangar(this.t); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    txtGlow('CHAPTER SELECT', W / 2, 92, 44, '#fff', '#3ad7ff', 'center', FONT_D, 1, 8);
    CHAPTERS.forEach((ch, i) => {
      const y = 200 + i * 66, on = this.sel === i, open = i <= this.max, b = BOSSES.find(x => x.id === ch.id);
      ctx.fillStyle = on ? 'rgba(20,50,64,0.85)' : 'rgba(8,14,22,0.7)'; ctx.fillRect(W / 2 - 380, y - 28, 760, 56); ctx.fillStyle = open ? ch.col : '#3a424c'; ctx.fillRect(W / 2 - 380, y - 28, 6, 56);
      txt('CHAPTER ' + (i + 1), W / 2 - 350, y - 8, 12, open ? '#9fdcff' : '#56606a', 'left', FONT_M, 1, 3);
      txt(open ? ch.title : 'LOCKED', W / 2 - 350, y + 13, 22, open ? (on ? '#ffd23a' : '#fff') : '#56606a', 'left', FONT_D, 1, 2);
      if (open) txt(ch.sub + '  ·  ' + (b ? b.name : ''), W / 2 + 360, y + 4, 13, '#ffd0a0', 'right', FONT_M, 1, 2);
    });
    txt((this.sel === CHAPTERS.length ? '{>}  ' : '') + 'BACK', W / 2, 200 + CHAPTERS.length * 66, 20, this.sel === CHAPTERS.length ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3);
    txt('Later chapters start with some upgrades already fitted.', W / 2, H - 26, 13, '#8ab', 'center', FONT_M, 1, 2);
  }
}
