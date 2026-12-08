// ===================== 01 CORE: canvas, math, input, save, loop =====================
const W = 1280, H = 720;
const GROUND = 652;            // sea floor line (feet)
const WATER = 592;             // water surface line
const ARENA_L = 150, ARENA_R = 2250;
const TAU = Math.PI * 2;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let RS = 1, FIT = 1;
function resize() {
  const b = document.body, r = b ? b.getBoundingClientRect() : null, cs = b ? getComputedStyle(b) : null;
  const vw = r && r.width ? r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : window.innerWidth;
  const vh = r && r.height ? Math.min(r.height, window.innerHeight) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) : window.innerHeight;
  FIT = Math.max(0.1, Math.min(vw / W, vh / H));
  const dpr = window.devicePixelRatio || 1;
  RS = Math.max(0.5, Math.min(FIT * dpr, typeof R3 !== 'undefined' && R3 && R3.potato ? 1 : 1.6)); // potato mode: the screen text is drawn at normal sharpness only
  canvas.width = Math.round(W * RS); canvas.height = Math.round(H * RS);
  const cw = Math.round(W * FIT), ch = Math.round(H * FIT);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  const wrap = document.getElementById('wrap'); if (wrap) { wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px'; }
  if (typeof R3 !== 'undefined' && R3 && R3.on) R3.resize(cw, ch);
}
window.addEventListener('resize', resize); resize();

// ---------- math ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const chance = p => Math.random() < p;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const sign = v => v < 0 ? -1 : 1;
const approach = (v, t, s) => v < t ? Math.min(v + s, t) : Math.max(v - s, t);
const smooth = t => t * t * (3 - 2 * t);
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeIn = t => Math.pow(clamp(t, 0, 1), 3);
const easeInOut = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeBack = t => { t = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
function mulberry32(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rectsHit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function hexA(hex, a) { // '#rrggbb' -> rgba string
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function mixHex(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const r = Math.round(lerp(a >> 16 & 255, b >> 16 & 255, t)), g = Math.round(lerp(a >> 8 & 255, b >> 8 & 255, t)), bl = Math.round(lerp(a & 255, b & 255, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

// ---------- text ----------
const FONT_D = '"Arial Black", "Helvetica Neue", Impact, sans-serif';
const FONT_M = 'Menlo, Consolas, "Courier New", monospace';
const GLYPH_TOKEN = /\{[<>^vdox]\}/;
function txt(s, x, y, size, color, align = 'center', font = FONT_D, alpha = 1, spacing = 0) {
  s = String(s);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillStyle = color;
  if (!GLYPH_TOKEN.test(s)) { ctx.fillText(s, x, y); ctx.restore(); return; }
  // strings with {<} {>} {^} {v} {d} {o} {x}: text runs plus hand-drawn glyphs (01b-art)
  const parts = s.split(/(\{[<>^vdox]\})/), gw = size * 0.85, ws = parts.map(p => GLYPH_TOKEN.test(p) ? gw : ctx.measureText(p).width), total = ws.reduce((a, b) => a + b, 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x; ctx.textAlign = 'left';
  parts.forEach((p, i) => { if (GLYPH_TOKEN.test(p)) drawGlyph(p[1], cx + ws[i] / 2, y, size * 0.62, color); else if (p) ctx.fillText(p, cx, y); cx += ws[i]; });
  ctx.restore();
}
function txtGlow(s, x, y, size, color, glow, align = 'center', font = FONT_D, alpha = 1, spacing = 0) {
  if (typeof R3 !== 'undefined' && R3 && R3.potato) { txt(s, x, y, size, color, align, font, alpha, spacing); return; } // blurred glows are slow to draw on Chromebooks
  ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = size * 0.6;
  txt(s, x, y, size, color, align, font, alpha, spacing); ctx.restore();
}
function wrapLines(s, maxW, size, font = FONT_M) {
  ctx.save(); ctx.font = `${size}px ${font}`;
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); ctx.restore(); return lines;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// ---------- input ----------
const BIND = {
  left: ['ArrowLeft', 'KeyA', 'PadLeft', 'TLeft'], right: ['ArrowRight', 'KeyD', 'PadRight', 'TRight'],
  block: ['ArrowDown', 'KeyS', 'PadLB', 'PadLT', 'PadDown', 'TBlock'],
  punch: ['KeyJ', 'KeyZ', 'PadA', 'TPunch'], rocket: ['KeyK', 'KeyX', 'PadX', 'TRocket'],
  weapon: ['KeyL', 'KeyC', 'PadY', 'TWeapon'], grab: ['KeyW', 'ArrowUp', 'PadUp', 'TGrab'], dash: ['Space', 'ShiftLeft', 'ShiftRight', 'PadB', 'TDash'],
  ult: ['KeyI', 'KeyV', 'KeyU', 'PadRB', 'PadRT', 'TUlt'],
  navUp: ['ArrowUp', 'KeyW', 'PadUp'], navDown: ['ArrowDown', 'KeyS', 'PadDown'],
  navLeft: ['ArrowLeft', 'KeyA', 'PadLeft'], navRight: ['ArrowRight', 'KeyD', 'PadRight'],
  confirm: ['Enter', 'NumpadEnter', 'Space', 'KeyJ', 'KeyZ', 'PadA', 'PadStart', 'TTap'],
  back: ['Escape', 'PadB'], pause: ['Escape', 'KeyP', 'PadStart', 'TPause'], mute: ['KeyM'],
};
const Input = {
  down: new Set(), pendP: new Set(), pendR: new Set(), pressed: new Set(), released: new Set(),
  mouse: { x: 0, y: 0, click: false, pendClick: false, moved: false },
  touchMode: false, padOn: false, textTarget: null, firstInputHooks: [], gotFirst: false,
  step() {
    this.pressed = this.pendP; this.released = this.pendR; this.pendP = new Set(); this.pendR = new Set();
    this.mouse.click = this.mouse.pendClick; this.mouse.pendClick = false;
  },
  press(code) { if (!this.down.has(code)) this.pendP.add(code); this.down.add(code); this.first(); },
  release(code) { if (this.down.has(code)) this.pendR.add(code); this.down.delete(code); },
  first() { if (!this.gotFirst) { this.gotFirst = true; this.firstInputHooks.forEach(f => f()); } },
  clearAll() { this.down.clear(); this.pendP.clear(); this.pendR.clear(); this.pressed.clear(); this.released.clear(); },
};
const held = a => BIND[a].some(c => Input.down.has(c));
const hit = a => BIND[a].some(c => Input.pressed.has(c));
const up = a => BIND[a].some(c => Input.released.has(c));

window.addEventListener('keydown', e => {
  if (Input.textTarget) { Input.textTarget(e); e.preventDefault(); Input.first(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  Input.touchMode = false; Input.press(e.code);
});
window.addEventListener('keyup', e => Input.release(e.code));
window.addEventListener('blur', () => { for (const c of [...Input.down]) Input.release(c); });

function toLogical(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left) / r.width * W, y: (cy - r.top) / r.height * H };
}
canvas.addEventListener('mousemove', e => { const p = toLogical(e.clientX, e.clientY); Input.mouse.x = p.x; Input.mouse.y = p.y; Input.mouse.moved = true; });
canvas.addEventListener('mousedown', e => { const p = toLogical(e.clientX, e.clientY); Input.mouse.x = p.x; Input.mouse.y = p.y; Input.mouse.pendClick = true; Input.first(); });

// ---------- touch: virtual buttons ----------
const TOUCH_BTNS = [
  { code: 'TLeft', x: 95, y: 610, r: 58, label: '{<}' }, { code: 'TRight', x: 235, y: 610, r: 58, label: '{>}' },
  { code: 'TBlock', x: 165, y: 495, r: 46, label: 'BLOCK' },
  { code: 'TPunch', x: 1010, y: 625, r: 56, label: 'PUNCH' }, { code: 'TRocket', x: 1140, y: 560, r: 56, label: 'ROCKET' },
  { code: 'TWeapon', x: 1040, y: 490, r: 46, label: 'WEAPON' }, { code: 'TDash', x: 1180, y: 430, r: 42, label: 'DASH' },
  { code: 'TUlt', x: 900, y: 650, r: 44, label: 'ULT' }, { code: 'TGrab', x: 1180, y: 330, r: 40, label: 'GRAB' }, { code: 'TPause', x: 1236, y: 40, r: 30, label: 'II' },
];
const TOUCH_BTNS3 = [ // full-3D fights: a thumb joystick on the left, buttons on the right
  { code: 'TPunch', x: 1020, y: 630, r: 56, label: 'PUNCH' }, { code: 'TRocket', x: 1150, y: 565, r: 54, label: 'ROCKET' }, { code: 'TWeapon', x: 1050, y: 500, r: 44, label: 'WEAPON' },
  { code: 'TDash', x: 1185, y: 445, r: 42, label: 'DASH' }, { code: 'TBlock', x: 890, y: 640, r: 46, label: 'BLOCK' }, { code: 'TUlt', x: 900, y: 530, r: 38, label: 'ULT' },
  { code: 'TGrab', x: 1185, y: 345, r: 38, label: 'GRAB' }, { code: 'TPause', x: 1236, y: 40, r: 30, label: 'II' }, { code: 'TTarget', x: 1060, y: 395, r: 34, label: 'TARGET' }, { code: 'TView', x: 1236, y: 262, r: 28, label: 'VIEW' },
];
Input.joy = { on: false, x: 0, y: 0, bx: 0, by: 0, id: undefined };
const touchOwner = new Map();
function touchHandler(e) {
  e.preventDefault(); Input.touchMode = true; Input.first();
  const active = new Set(), joyMode = !!(Game.scene && Game.scene.is3), btns = joyMode ? TOUCH_BTNS3 : TOUCH_BTNS, J = Input.joy; let joyT = null;
  for (const t of e.touches) {
    const p = toLogical(t.clientX, t.clientY);
    let got = null;
    for (const b of btns) if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.15) { got = b.code; break; }
    if (got) active.add(got);
    else if (joyMode && p.x < W * 0.45 && (J.id === undefined || J.id === t.identifier)) joyT = { id: t.identifier, p };
  }
  if (joyT) { if (J.id !== joyT.id) { J.id = joyT.id; J.bx = joyT.p.x; J.by = joyT.p.y; } const dx = joyT.p.x - J.bx, dy = joyT.p.y - J.by, L = Math.hypot(dx, dy), m = Math.min(1, L / 80); J.x = L ? dx / L * m : 0; J.y = L ? dy / L * m : 0; J.on = true; }
  else { J.on = false; J.id = undefined; J.x = J.y = 0; }
  if (e.type === 'touchstart') { const t = e.changedTouches[0]; const p = toLogical(t.clientX, t.clientY); Input.mouse.x = p.x; Input.mouse.y = p.y; Input.mouse.pendClick = true; Input.press('TTap'); setTimeout(() => Input.release('TTap'), 50); }
  for (const b of TOUCH_BTNS.concat(TOUCH_BTNS3)) { if (active.has(b.code)) Input.press(b.code); else if (!TOUCH_BTNS.concat(TOUCH_BTNS3).some(o => o.code === b.code && active.has(o.code))) Input.release(b.code); }
  touchOwner.set('a', active);
}
['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(n => canvas.addEventListener(n, touchHandler, { passive: false }));
function drawTouchButtons(fightMode) {
  if (!Input.touchMode) return;
  ctx.save();
  const is3 = !!(Game.scene && Game.scene.is3), J = Input.joy;
  if (is3 && fightMode) { const bx = J.on ? J.bx : 160, by = J.on ? J.by : 410; ctx.globalAlpha = 0.3; ctx.strokeStyle = '#7ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, 80, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#7ff'; ctx.beginPath(); ctx.arc(bx + J.x * 80, by + J.y * 80, 34, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.8; txt('MOVE', bx, by + 104, 13, '#dff', 'center', FONT_D); }
  for (const b of (is3 ? TOUCH_BTNS3 : TOUCH_BTNS)) {
    if (!fightMode && b.code !== 'TPause') continue;
    const on = Input.down.has(b.code);
    ctx.globalAlpha = on ? 0.55 : 0.28;
    ctx.fillStyle = on ? '#7ff' : '#123'; ctx.strokeStyle = '#7ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.9; txt(b.label, b.x, b.y, b.label.length > 2 ? 15 : 26, '#dff', 'center', FONT_D);
  }
  ctx.restore();
}

// ---------- gamepad ----------
const PAD_MAP = ['PadA', 'PadB', 'PadX', 'PadY', 'PadLB', 'PadRB', 'PadLT', 'PadRT', 'PadBack', 'PadStart', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight'];
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && [...pads].find(x => x && x.connected);
  if (!p) return;
  const st = new Set();
  p.buttons.forEach((b, i) => { if (PAD_MAP[i] && (b.pressed || b.value > 0.5)) st.add(PAD_MAP[i]); });
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0; Input.stick = { x: Math.abs(ax) > 0.15 ? ax : 0, y: Math.abs(ay) > 0.15 ? ay : 0 };
  if (ax < -0.45) st.add('PadLeft'); if (ax > 0.45) st.add('PadRight');
  if (ay < -0.6) st.add('PadUp'); if (ay > 0.6) st.add('PadDown');
  for (const c of PAD_MAP) if (c) { if (st.has(c)) { if (!Input.down.has(c)) { Input.padOn = true; Input.touchMode = false; } Input.press(c); } else Input.release(c); }
}

// ---------- save ----------
const Save = {
  key: 'tidebreakerSave1',
  data: { name: '', vol: 0.8, music: true, mute: true, best: {}, clears: 0, shake: true },
  load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) { } },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { } },
};
Save.load();

// ---------- scenes & loop ----------
const Game = { scene: null, nextScene: null, fade: 1, fadeTarget: 0, t: 0, frame: 0, paused: false, timeScale: 1 };
function setScene(s, instant) {
  if (instant || !Game.scene) { Game.scene = s; s.enter && s.enter(); Game.fade = 1; Game.fadeTarget = 0; return; }
  Game.nextScene = s; Game.fadeTarget = 1;
}
function updateGame(dt) {
  Game.t += dt;
  if (hit('mute')) { Save.data.mute = !Save.data.mute; Save.save(); if (typeof Sound !== 'undefined') Sound.applyVolume(); }
  if (Game.nextScene) {
    Game.fade = approach(Game.fade, 1, dt * 3.2);
    if (Game.fade >= 1) { const s = Game.nextScene; Game.nextScene = null; Game.scene = s; s.enter && s.enter(); Game.fadeTarget = 0; }
  } else Game.fade = approach(Game.fade, 0, dt * 2.4);
  const N = typeof NET !== 'undefined' ? NET : null;
  if (Game.scene && Game.scene.update) { if (N && N.role === 'host' && N.inGame) N.rec = true; try { Game.scene.update(dt); } finally { if (N) N.rec = false; } }
  if (N && N.active) N.step(dt); // online: send the world to friends / our buttons to the host
}
function drawGame() {
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (typeof CFX !== 'undefined') CFX.frame(); // cinematic effects: timers + shader values for this frame
  if (Game.scene && Game.scene.draw) Game.scene.draw();
  if (typeof CFX !== 'undefined') CFX.draw();  // impact ink, speed lines, name slams, lens flares
  if (Game.fade > 0.001) { ctx.fillStyle = `rgba(0,0,0,${Game.fade})`; ctx.fillRect(0, 0, W, H); }
  if (typeof drawToasts === 'function') drawToasts(); // medals earned
}
const STEP = 1 / 60;
let lastT = performance.now(), acc = 0, fpsAvg = 60;
function advance(now) { // run the fixed 60-per-second game steps that are due
  let dt = (now - lastT) / 1000; lastT = now;
  if (dt > 0.25) dt = 0.25; if (dt > 0) fpsAvg = lerp(fpsAvg, 1 / dt, 0.05);
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) { Input.step(); try { updateGame(STEP); } catch (err) { reportError(err); } acc -= STEP; steps++; Game.frame++; }
  if (steps >= 5) acc = 0;
}
let lastFrameT = 0;
let prevNow = 0;
function frame(now) {
  if (prevNow && typeof R3 !== 'undefined' && R3 && R3.on && R3.tuneRes) R3.tuneRes(now - prevNow); prevNow = now;
  lastFrameT = performance.now(); pollGamepad(); advance(now);
  try { drawGame(); } catch (err) { reportError(err); }
  requestAnimationFrame(frame);
}
const ERRORS = [];
function reportError(err) { if (ERRORS.length < 20) { ERRORS.push(String(err && err.stack || err)); console.error(err); } }
