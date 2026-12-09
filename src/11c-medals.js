// ===================== 11c MEDALS: goals to chase, each with a reward or bragging rights =====================
// Earned medals live in Save.data.medals, running totals (parries, perfect dodges...) in Save.data.mstat.
// Some medals unlock a new paint job (PAINTS entries with unlock: 'paint_...').
const MEDALS = [
  { id: 'first', name: 'FIRST CATCH', desc: 'Win your first fight.' },
  { id: 'story', name: 'RIFT SEALED', desc: 'Beat the story.' },
  { id: 'legend', name: 'LEGEND OF THE TIDE', desc: 'Beat the story on LEGEND.', reward: 'paint_royal', rname: 'ROYAL PAINT' },
  { id: 'squid', name: 'SQUID SLAYER', desc: 'Defeat TETHRAX.', reward: 'paint_abyssal', rname: 'ABYSSAL PAINT' },
  { id: 'flow', name: 'IN THE FLOW', desc: 'Land a 20-hit chain.', reward: 'paint_chrome', rname: 'CHROME PAINT' },
  { id: 'dodge', name: 'UNTOUCHABLE', desc: 'Pull off 10 perfect dodges.', stat: 'dodges', need: 10, reward: 'paint_neon', rname: 'NEON NIGHT PAINT' },
  { id: 'parry', name: 'IRON WALL', desc: 'Land 25 parries.', stat: 'parries', need: 25 },
  { id: 'escape', name: 'ESCAPE ARTIST', desc: 'Break free from 5 monster grabs.', stat: 'escapes', need: 5 },
  { id: 'flawless', name: 'FLAWLESS', desc: 'Win a fight with 90% hull or more left.' },
  { id: 'finisher', name: 'FINISHER', desc: 'Land a finishing move.' },
  { id: 'cockpit', name: 'FROM THE INSIDE', desc: 'Win a fight in cockpit view.' },
  { id: 'coop', name: 'DRIFT PARTNERS', desc: 'Win a fight with a co-pilot or a friend.' },
  { id: 'rush10', name: 'TIDE TURNER', desc: 'Reach wave 10 in Rift Rush.', reward: 'paint_tiger', rname: 'TIGER PAINT' },
  { id: 'wreck', name: 'WRECKING CREW', desc: 'Smash 50 towers in the City Sandbox.', stat: 'towers', need: 50 },
  { id: 'monster', name: 'BE THE MONSTER', desc: 'Play every monster in the City Sandbox.', stat: 'pk', need: 6 },
  { id: 'forge', name: 'FORGED', desc: 'Save your own robot in the Mech Forge.' },
  { id: 'online', name: 'FRIENDS IN THE DEEP', desc: 'Finish an online match.' },
  { id: 'potato', name: 'SPUD PILOT', desc: 'Win a fight in POTATO graphics.' },
  { id: 'reflex', name: 'QUICK REFLEXES', desc: 'Get PERFECT on 10 story quick-time events.', stat: 'qtePerfect', need: 10 },
];
const TOASTS = [];
const Medals = {
  has(id) { return !!(Save.data.medals && Save.data.medals[id]); },
  count() { return MEDALS.filter(m => this.has(m.id)).length; },
  stat(k) { const v = Save.data.mstat && Save.data.mstat[k]; return typeof v === 'object' && v ? Object.keys(v).length : (v || 0); },
  give(id) {
    if (this.has(id)) return; const m = MEDALS.find(x => x.id === id); if (!m) return;
    Save.data.medals = Save.data.medals || {}; Save.data.medals[id] = 1; if (m.reward) unlockItem(m.reward); Save.save();
    TOASTS.push({ m, t0: performance.now() }); Sound.play('confirm', 1.5); setTimeout(() => Sound.play('ultStart', 0.5), 120);
  },
  add(k, n = 1) { // running totals: count up, then hand out the medal that needs them
    Save.data.mstat = Save.data.mstat || {}; Save.data.mstat[k] = (Save.data.mstat[k] || 0) + n;
    for (const m of MEDALS) if (m.stat === k && Save.data.mstat[k] >= m.need) this.give(m.id);
    if (Save.data.mstat[k] % 5 === 0) Save.save();
  },
  addSet(k, item) { // collections (every monster played): a set of names
    Save.data.mstat = Save.data.mstat || {}; const s = Save.data.mstat[k] = (Save.data.mstat[k] && typeof Save.data.mstat[k] === 'object') ? Save.data.mstat[k] : {};
    if (!s[item]) { s[item] = 1; Save.save(); } for (const m of MEDALS) if (m.stat === k && Object.keys(s).length >= Math.min(m.need, BOSSES.length)) this.give(m.id);
  },
  onWin(f) { // a monster went down and the robots won
    if (Run.mode === 'training' || (f.me && f.me.team === 'kaiju')) return; // in a versus match a monster player lost
    this.give('first');
    const M = f.mech; if (M && M.hp / M.maxHp >= 0.9) this.give('flawless');
    const ks = f.kaijus || (f.kaiju ? [f.kaiju] : []); if (ks.some(k => k.def && k.def.id === 'tethrax')) this.give('squid');
    if (f.is3 && Save.data.cockpit) this.give('cockpit');
    if (Run.coop || (f.mechs && f.mechs.filter(m => !m.ai).length > 1)) this.give('coop');
    if (typeof R3 !== 'undefined' && R3 && R3.on && R3.potato) this.give('potato');
  },
};
// a medal symbol: ribbon, rim and star (dim and locked when not earned yet)
function drawMedal(x, y, r, got, col = '#ffd23a') {
  ctx.save();
  ctx.fillStyle = got ? '#b3262e' : '#2a3038'; ctx.beginPath(); ctx.moveTo(x - r * 0.75, y - r * 1.9); ctx.lineTo(x - r * 0.15, y - r * 1.9); ctx.lineTo(x + r * 0.35, y - r * 0.6); ctx.lineTo(x - r * 0.25, y - r * 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = got ? '#2c6bd6' : '#232a32'; ctx.beginPath(); ctx.moveTo(x + r * 0.75, y - r * 1.9); ctx.lineTo(x + r * 0.15, y - r * 1.9); ctx.lineTo(x - r * 0.35, y - r * 0.6); ctx.lineTo(x + r * 0.25, y - r * 0.6); ctx.closePath(); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); g.addColorStop(0, got ? '#fff3b0' : '#4a525c'); g.addColorStop(1, got ? col : '#20262e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = got ? '#7a5a10' : '#3a424c'; ctx.stroke();
  ctx.fillStyle = got ? '#8a6410' : '#3a424c'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.27 : r * 0.62; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawToasts() { // "MEDAL EARNED" cards, on top of any screen
  const now = performance.now(); for (let i = TOASTS.length - 1; i >= 0; i--) if (now - TOASTS[i].t0 > 4200) TOASTS.splice(i, 1);
  if (!TOASTS.length) return; ctx.save(); ctx.setTransform(RS, 0, 0, RS, 0, 0);
  TOASTS.slice(0, 3).forEach((T, i) => {
    const age = (now - T.t0) / 1000, a = Math.min(1, age * 5, (4.2 - age) * 2.5), y = 92 + i * 74 - (1 - Math.min(1, age * 5)) * 30, w = 420, x = W / 2 - w / 2;
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(8,12,20,0.88)'; ctx.fillRect(x, y, w, 64); ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, 62);
    drawMedal(x + 40, y + 38, 15, true);
    txt('MEDAL EARNED', x + 72, y + 16, 11, '#ffd23a', 'left', FONT_M, a, 3); txt(T.m.name, x + 72, y + 36, 20, '#fff', 'left', FONT_D, a, 1);
    txt(T.m.rname ? 'UNLOCKED: ' + T.m.rname : T.m.desc, x + 72, y + 54, 11, T.m.rname ? '#7ff' : '#9ab', 'left', FONT_M, a);
  });
  ctx.restore();
}
class MedalsScene {
  enter() { this.t = 0; Music.play('hangar'); }
  update(dt) { this.t += dt; if (this.t > 0.3 && (hit('back') || hit('confirm') || hit('pause') || Input.mouse.click)) { Sound.play('ui'); setScene(new TitleScene()); } }
  draw() {
    drawHangar(this.t); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    txtGlow('MEDALS', W / 2, 62, 48, '#fff', '#ffd23a', 'center', FONT_D, 1, 8);
    txt(Medals.count() + ' / ' + MEDALS.length + ' EARNED', W / 2, 102, 14, '#ffd23a', 'center', FONT_M, 1, 4);
    const cols = 3, cw = 400, ch = Math.min(86, Math.floor((H - 168) / Math.ceil(MEDALS.length / cols))), tight = ch < 80, x0 = W / 2 - cols * cw / 2, y0 = 126;
    MEDALS.forEach((m, i) => {
      const cx = x0 + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * (ch + 2), got = Medals.has(m.id);
      ctx.fillStyle = got ? 'rgba(40,34,10,0.75)' : 'rgba(10,14,20,0.7)'; ctx.fillRect(cx + 6, cy, cw - 12, ch - 6); ctx.strokeStyle = got ? 'rgba(255,210,58,0.7)' : 'rgba(120,140,160,0.25)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx + 6.5, cy + 0.5, cw - 13, ch - 7);
      drawMedal(cx + 42, cy + (tight ? 40 : 48), tight ? 14 : 16, got); // tight: short rows once there are many medals
      txt(m.name, cx + 72, cy + (tight ? 17 : 20), 17, got ? '#fff' : '#8d9aa8', 'left', FONT_D, 1, 1);
      txt(m.desc, cx + 72, cy + (tight ? 36 : 42), 11.5, got ? '#d8e2ec' : '#7d8a98', 'left', FONT_M);
      if (m.stat && !got) { const v = Math.min(Medals.stat(m.stat), Math.min(m.need, m.stat === 'pk' ? BOSSES.length : m.need)), n = m.stat === 'pk' ? Math.min(m.need, BOSSES.length) : m.need; bar(cx + 72, cy + (tight ? 49 : 58), 200, 6, v / n, null, '#ffd23a'); txt(v + ' / ' + n, cx + 282, cy + (tight ? 52 : 61), 10, '#9ab', 'left', FONT_M); }
      else if (m.rname) txt((got ? 'UNLOCKED: ' : 'REWARD: ') + m.rname, cx + 72, cy + (tight ? 53 : 62), 10.5, got ? '#7ff' : '#6a7d90', 'left', FONT_M, 1, 1);
    });
    txt('PAINT REWARDS SHOW UP WHEN YOU PICK A ROBOT  ·  ENTER / ESC / CLICK TO GO BACK', W / 2, H - 22, 12, '#8ab', 'center', FONT_M, 1, 2);
  }
}
