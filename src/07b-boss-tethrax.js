// ===================== 07b BOSS: Tethrax, the deep-sea grasper =====================
// A towering cephalopod. It walks on four thick tentacles and hunts with two long arms that REACH down a line and drag
// robots into its beak, blinds them with ink, spins with its arms flung wide, and in its fury churns the sea into a maelstrom.
const TETHRAX = {
  id: 'tethrax', name: 'TETHRAX', cls: 'IV', hp: 880, poise: 105, halfW: 145, height: 470, speed: 85, prefer: [60, 300], pitch: 0.75, phases: [0.66, 0.33],
  blood: '#b46bff', env: 'reef', cols: { main: '#4a0e22', dark: '#1a040b', light: '#86304a', belly: '#c98a7c', glow: '#b46bff', horn: '#24170f' },
  intel: 'A deep-sea grasper. When an arm coils back, a red line shows where it will REACH: step out of the line or it drags you into its beak. Stay out of its INK. When it churns up a MAELSTROM, dash away from the pull.',
  anim: { armN: 0, armF: 0, upN: 0, upF: 0, whipN: 0, whipF: 0, reach: 0, rf: 0, rs: 0, ry: 0, ink: 0 },
  emerge: stdEmerge, teleSpot: K => [120, -270],
  hurt: K => [{ x: K.x - 150, y: GROUND - 470 + K.yOff, w: 300, h: 440 }],
  armorMult(K) { return K.mem.exposed ? 1.4 : 1; },
  draw(K, a) {
    const c = this.cols, br = a.breathe * 5, ph = a.ph, w = a.walk || 0;
    const arm = far => { // a long hunting arm: it coils, reaches, rises and whips
      const ex = far ? a.armF : a.armN, up = far ? a.upF : a.upN, wh = far ? a.whipF : a.whipN, rch = far ? 0 : a.reach;
      const sx = 60, sy = -300 + br, len = 260 + clamp(ex, -0.5, 1.5) * 170 + rch * Math.max(0, (a.rf || 0) - 260), ang = 0.55 - up * 1.25 + wh * 0.35 - rch * 0.5;
      const pts = tailPath(sx, sy, ang, len, 30, 12, ph * 2.2 + (far ? 1.7 : 0), 0.55 * (1 - rch * 0.8));
      drawSpine(pts, far ? c.dark : c.main, c.dark);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hexA(c.glow, 0.45); for (let k = 3; k < pts.length - 1; k += 2) { ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1] + pts[k][2] * 0.5, 3.5, 0, TAU); ctx.fill(); } ctx.restore(); // glowing suckers
      const tp = pts[pts.length - 1], tq = pts[pts.length - 2]; ctx.save(); ctx.translate(tp[0], tp[1]); ctx.rotate(Math.atan2(tp[1] - tq[1], tp[0] - tq[0])); poly([0, -8, 34, 0, 0, 8, 8, 0], c.horn, '#000'); ctx.restore(); // the hook on the tip
    };
    arm(true);
    for (let i = 0; i < 4; i++) { // four walking tentacles, each lifting in turn
      const s = i < 2 ? -1 : 1, back = i % 2, p = w * 2 + i * 1.57, lift = Math.max(0, Math.sin(p)) * 18;
      drawSpine(tailPath(s * 30, -190 + br * 0.5, Math.PI / 2 - s * (0.55 + back * 0.25), 210 - lift, 36, 9, ph * 1.4 + i, 0.5), back ? c.dark : c.main, c.dark);
    }
    // the body and the great soft mantle swept up and back
    blob([-120, -120, -150, -230 + br, -200, -380 + br, -170, -500 + br, -90, -520 + br, -20, -450 + br, 40, -330 + br, 110, -240, 100, -140, 20, -100], c.main, c.dark, 5);
    blob([-150, -330 + br, -170, -470 + br, -110, -505 + br, -70, -440 + br, -90, -340 + br], c.dark);
    blob([10, -120, 0, -220 + br, 70, -260 + br, 120, -200, 100, -130], c.belly);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) { const t = i / 7; glowDot(lerp(-10, -150, t), lerp(-300, -470, t) + br, 9 + (i % 2) * 4, c.glow, 0.5 + 0.4 * Math.sin(ph * 2.6 + i)); } ctx.restore();
    // the face: a cluster of eyes over a hooked beak, ringed by feelers
    ctx.save(); ctx.translate(95, -255 + br); ctx.rotate(a.head * 0.25 + a.lean * 0.25);
    blob([-60, -40, 0, -78, 70, -60, 105, -10, 80, 40, 10, 50, -50, 30], c.main, c.dark, 4);
    blob([-30, -62, 30, -86, 90, -58, 40, -48], c.dark);
    eye(55, -40, 13, c.glow); eye(25, -48, 9, c.glow); eye(62, -68, 6, '#ff4f9a'); eye(30, -74, 5, '#ff4f9a');
    poly([70, -6, 128, 6, 104, 34, 82, 20], c.horn, '#000');
    ctx.save(); ctx.translate(76, 18); ctx.rotate(a.jaw * 0.55); poly([0, -4, 46, 6, 20, 26], c.horn, '#000'); ctx.restore();
    for (let i = 0; i < 4; i++) drawSpine(tailPath(60 + i * 8, 26, Math.PI / 2 - 0.4 + i * 0.12, 60, 7, 5, ph * 4 + i * 1.3, 0.6), c.light, c.dark);
    if (a.ink > 0.05) { ctx.fillStyle = `rgba(28,6,40,${(a.ink * 0.8).toFixed(3)})`; ctx.beginPath(); ctx.arc(120, 20, 24 + 40 * a.ink, 0, TAU); ctx.fill(); }
    ctx.restore();
    arm(false);
  },
  passive(K, dt) { if (K.state !== 'move') { for (const k of ['armN', 'armF', 'upN', 'upF', 'whipN', 'whipF', 'reach', 'ink']) D(K, k, 0, 4, dt); D(K, 'jaw', 0.12, 4, dt); } },
  moves: [
    stdMove({ id: 'whip', range: [-80, 300], w: 3, cd: 1.3, tele: 0.5, act: 0.22, rec: 0.45, atk: { dmg: 11, kb: 280 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 0.8, 9, dt); D(K, 'armN', -0.3, 9, dt); } else if (ph === 'act') { D(K, 'upN', -0.3, 26, dt); D(K, 'armN', 1.3, 26, dt); } else { D(K, 'upN', 0, 5, dt); D(K, 'armN', 0, 5, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 330, 30, 1.3); }, box: K => K.box(60, 480, -420, -60) }),
    stdMove({ id: 'slam', range: [-80, 340], w: 1.6, cd: 5.5, phase: 2, tele: 0.9, act: 0.2, rec: 1.0, unblock: true, label: 'DODGE!', atk: { dmg: 14, kb: 400, down: true },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'upN', 1.4, 6, dt); D(K, 'upF', 1.4, 6, dt); D(K, 'jaw', 1, 6, dt); } else if (ph === 'act') { D(K, 'upN', -0.5, 30, dt); D(K, 'upF', -0.5, 30, dt); D(K, 'armN', 1.2, 30, dt); D(K, 'armF', 1.2, 30, dt); } else { for (const k of ['upN', 'upF', 'armN', 'armF']) D(K, k, 0, 3, dt); D(K, 'jaw', 0.2, 3, dt); } },
      onAct(K) { FX.splash(K.x + K.face * 300, 100, 2.4); Sound.play('boom', 1.4); Cam.shake(0.8); F.spawnWave(K, 1); }, onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = false; },
      box: K => K.box(80, 460, -300, 0) }),
    stdMove({ id: 'reach', range: [100, 700], w: 2, cd: 6.5, tele: 0.8, act: 0.26, rec: 0.9, unblock: true, label: 'DODGE!', atk: { grab: true, dmg: 20, grabLen: 2.4 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'armN', -0.5, 6, dt); D(K, 'upN', 0.4, 6, dt); D(K, 'jaw', 0.8, 5, dt); } else if (ph === 'act') { K.a.reach = 1; K.a.rf = 260 + u * 520; D(K, 'upN', 0.05, 20, dt); } else { D(K, 'reach', 0, 4, dt); D(K, 'armN', 0, 4, dt); D(K, 'upN', 0, 4, dt); } },
      onRec(K) { K.mem.exposed = true; }, onEnd(K) { K.mem.exposed = false; },
      box: K => K.box(100, 800, -380, -120) }),
    { id: 'ink', range: [100, 2000], w: 1.3, cd: 9,
      run(K, t, dt) { const m = K.mem.m; D(K, 'ink', t < 0.6 ? 1 : 0, 8, dt); D(K, 'jaw', t < 0.8 ? 1 : 0.2, 6, dt); if (t < 0.6) K.telegraph(t / 0.6 * 0.8, false, 'INK!');
        if (!m.f && t > 0.6) { m.f = 1; Sound.play('hiss', 1); Sound.play('splash', 0.6); for (let i = 0; i < 2 + K.phase; i++) { const tx = F.mech.x + (i - 1.5) * 80, dx = tx - K.x; F.projs.push({ own: 'kaiju', kind: 'glob', x: K.x + K.face * 190, y: GROUND - 240 + K.yOff, vx: dx / 0.85, vy: -160, g: 700, r: 22, dmg: 5, kb: 110, blockable: true, life: 3, col: '#2a0a3a' }); } }
        return t > 1.2; } },
    stdMove({ id: 'whirl', range: [-80, 260], w: 1.6, cd: 6, phase: 2, tele: 0.6, act: 0.4, rec: 0.7, atk: { dmg: 12, kb: 340 },
      pose(K, ph, u, dt) { if (ph === 'tele') { D(K, 'armN', 1.2, 6, dt); D(K, 'armF', 1.2, 6, dt); D(K, 'upN', 0.3, 6, dt); D(K, 'upF', 0.3, 6, dt); } else if (ph === 'act') { D(K, 'whipN', Math.sin(u * 20), 30, dt); D(K, 'whipF', -Math.sin(u * 20), 30, dt); } else for (const k of ['armN', 'armF', 'upN', 'upF', 'whipN', 'whipF']) D(K, k, 0, 4, dt); },
      onAct(K) { FX.splash(K.x, 60, 2); Sound.play('whoosh', 1.4); }, box: K => K.box(-320, 360, -380, 0) }),
    { id: 'tentacles', range: [-80, 2000], w: 2, cd: 6, phase: 3,
      run(K, t, dt) { if (!K.mem.m.s) { K.mem.m.s = 1; Sound.play('roar', 0.9, 0.8); for (let i = 0; i < 3; i++) F.hazard({ kind: 'tentacle', x: F.mech.x + (i === 0 ? 0 : rand(-360, 360)), w: 70, warn: K.T(0.9) + i * 0.25, dmg: 12, stun: 0.5, col: '#b46bff' }); }
        K.telegraph(0.6, true, 'DODGE!'); D(K, 'jaw', 0.8, 5, dt); D(K, 'upN', 0.9, 5, dt); D(K, 'upF', 0.9, 5, dt); return t > 1.6; }, rest: 0.5 },
  ],
};
