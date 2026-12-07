// ===================== 11a STORY: opening slides =====================
const STORY = [
  { text: 'Twelve years ago, a crack opened at the bottom of the Pacific. We called it the Rift.', draw(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02060e'); g.addColorStop(1, '#0a1a2c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = H - ((t * 40 + i * 53) % H); ctx.fillStyle = 'rgba(150,200,255,0.15)'; ctx.beginPath(); ctx.arc(x + Math.sin(t + i) * 10, y, 2 + (i % 3), 0, TAU); ctx.fill(); }
    const cy = H * 0.72, pul = 0.7 + 0.3 * Math.sin(t * 2);
    const rg = ctx.createRadialGradient(W / 2, cy, 10, W / 2, cy, 420); rg.addColorStop(0, `rgba(255,80,140,${0.7 * pul})`); rg.addColorStop(1, 'rgba(120,0,60,0)'); ctx.fillStyle = rg; ctx.fillRect(0, cy - 420, W, 840);
    ctx.strokeStyle = '#ffd0e0'; ctx.lineWidth = 4; ctx.shadowColor = '#ff3a8a'; ctx.shadowBlur = 30; ctx.beginPath(); let x = W / 2 - 260; ctx.moveTo(x, cy); for (let i = 0; i < 13; i++) { x += 40; ctx.lineTo(x, cy + (i % 2 ? -18 : 14) * Math.sin(i * 1.7)); } ctx.stroke();
    ctx.restore(); ctx.fillStyle = '#03070d'; blob([0, H, 0, cy + 40, 300, cy + 10, W / 2 - 280, cy + 30, W / 2 + 280, cy + 30, W - 300, cy + 6, W, cy + 50, W, H], '#03070d');
  } },
  { text: 'Then the monsters came out of it. Each one bigger than the last.', draw(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05070f'); g.addColorStop(1, '#22304a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0a0f18'; for (let i = 0; i < 26; i++) { const bw = 30 + (i * 37) % 60, bh = 60 + (i * 71) % 200; ctx.fillRect(i * 52, H * 0.66 - bh, bw, bh); }
    ctx.fillStyle = 'rgba(255,210,140,0.6)'; for (let i = 0; i < 160; i++) ctx.fillRect((i * 131) % W, H * 0.66 - 20 - (i * 47) % 220, 3, 4);
    const rise = Math.min(1, t / 3), mx = W * 0.62, my = H * 0.66 + 260 - rise * 300;
    blob([mx - 260, my + 300, mx - 220, my + 40, mx - 120, my - 120, mx, my - 170, mx + 140, my - 110, mx + 230, my + 40, mx + 260, my + 300], '#04060a');
    for (let i = 0; i < 7; i++) poly([mx - 120 + i * 40, my - 120 + Math.abs(i - 3) * 14, mx - 104 + i * 40, my - 190 + Math.abs(i - 3) * 20, mx - 88 + i * 40, my - 120 + Math.abs(i - 3) * 14], '#04060a');
    eye(mx - 40, my - 90, 6, '#ff9a3a'); eye(mx + 40, my - 94, 6, '#ff9a3a');
    ctx.fillStyle = '#0b1a2a'; ctx.fillRect(0, H * 0.66, W, H * 0.34); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const bx = 200 + i * 400, a = -Math.PI / 2 + Math.sin(t * 0.8 + i) * 0.5 + 0.3; ctx.fillStyle = 'rgba(220,235,255,0.12)'; ctx.beginPath(); ctx.moveTo(bx, H * 0.66); ctx.lineTo(bx + Math.cos(a - 0.05) * 900, H * 0.66 + Math.sin(a - 0.05) * 900); ctx.lineTo(bx + Math.cos(a + 0.05) * 900, H * 0.66 + Math.sin(a + 0.05) * 900); ctx.fill(); }
    ctx.restore();
  } },
  { text: 'Jets and tanks barely slowed them down. So we built something bigger.', draw(t) {
    drawHangar(t); const m = STORY.m || (STORY.m = dummyMech('aegis', W / 2));
    m.cols = MECHS.aegis.cols; Cam.x = W / 2; Cam.z = 1; Cam.sx = Cam.sy = 0; Cam.apply(); idlePose(m, t); drawMech(m); Cam.screen();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const sx = W / 2 - 160 + i * 150, sy = 240 + i * 90; if (Math.sin(t * 9 + i * 2) > 0.2) { glowDot(sx, sy, 30, '#ffd27a', 0.9); ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 5; k++) { ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(k * 1.3 + t * 7) * 30, sy + Math.abs(Math.sin(k + t * 5)) * 40); } ctx.stroke(); } } ctx.restore();
  } },
  { text: 'TIDEBREAKERS: giant robots, each one driven by two pilots working as one.', draw(t) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6); g.addColorStop(0, '#10263a'); g.addColorStop(1, '#02060c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const pul = 0.6 + 0.4 * Math.sin(t * 4);
    for (const [x, col] of [[W * 0.32, '#5ff3ff'], [W * 0.68, '#ffb347']]) { ctx.save(); ctx.translate(x, H * 0.42); blob([-90, 60, -100, -40, -50, -110, 50, -110, 100, -40, 90, 60], '#1b2533', '#0a0f16', 4); poly([-60, -40, 60, -40, 50, 0, -50, 0], hexA(col, 0.85)); glowDot(0, -20, 90, col, pul * 0.6); ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#bff'; ctx.shadowColor = '#7ff'; ctx.shadowBlur = 20; ctx.lineWidth = 3; ctx.beginPath(); for (let x = W * 0.32 + 100; x < W * 0.68 - 100; x += 6) { const y = H * 0.42 - 20 + Math.sin(x * 0.05 - t * 8) * 18 * pul; x === W * 0.32 + 100 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.restore();
    txt('PILOT 1', W * 0.32, H * 0.42 + 100, 16, '#7ff', 'center', FONT_M, 1, 4); txt('PILOT 2', W * 0.68, H * 0.42 + 100, 16, '#ffb347', 'center', FONT_M, 1, 4);
  } },
  { text: 'Tonight the Rift is waking up again. Suit up, pilot. The coast is counting on you.', draw(t) {
    if (World.envName !== 'storm') World.init('storm'); World.update(1 / 60); Cam.x = 1200; Cam.z = 1; Cam.sx = Cam.sy = 0; World.drawBack();
    const m = STORY.m2 || (STORY.m2 = dummyMech('aegis', 700)); m.cols = MECHS.aegis.cols; m.x = 700 + t * 22; m.face = 1;
    const w = Math.sin(t * 3); m.pose = P({ hN: 0.16 + w * 0.42, kN: 0.3 + Math.max(0, -w) * 0.5, hF: -0.2 - w * 0.42, kF: 0.24 + Math.max(0, w) * 0.5, crouch: 8 });
    Cam.apply(); drawMech(m); World.drawWaterFront(); Cam.screen();
    eye(W * 0.86, HORIZON - 8, 4, '#ff9a3a'); eye(W * 0.86 + 26, HORIZON - 10, 4, '#ff9a3a'); World.drawFront();
  } },
];
class StoryScene {
  constructor(next) { this.next = next; }
  enter() { this.i = 0; this.t = 0; Music.play('title'); }
  update(dt) {
    this.t += dt;
    const s = STORY[this.i], shown = Math.floor(this.t * 40);
    if (hit('back')) { this.finish(); return; }
    if (hit('confirm') || Input.mouse.click) {
      if (shown < s.text.length) this.t = s.text.length / 40 + 0.01;
      else { this.i++; this.t = 0; Sound.play('ui'); if (this.i >= STORY.length) this.finish(); }
    }
  }
  finish() { if (this.done) return; this.done = true; Sound.play('confirm'); this.next(); }
  draw() {
    const s = STORY[Math.min(this.i, STORY.length - 1)];
    Cam.screen(); ctx.save(); s.draw(this.t + 0.0001); ctx.restore(); Cam.screen();
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, H - 150, W, 150);
    const shown = s.text.slice(0, Math.floor(this.t * 40));
    wrapLines(shown, W - 260, 26, FONT_M).forEach((l, i) => txt(l, 130, H - 112 + i * 36, 26, '#eaf4ff', 'left', FONT_M));
    txt((this.i + 1) + ' / ' + STORY.length + '     ENTER next     ESC skip', W - 30, H - 22, 13, '#789', 'right', FONT_M, 1, 2);
  }
}
