// ===================== 17b A3 CONTROLLERS + TEAMS: who presses the buttons, who fights whom =====================
// Every fighter reads its buttons through a controller instead of the keyboard: this computer's keys / pad / touch
// (LocalCtl), a friend playing online (NetCtl, fed by network messages), or the computer itself (BotCtl).
Object.assign(BIND3, {
  kick: ['KeyR', 'KeyO', 'PadRight'],
  target: ['Tab', 'PadBack', 'TTarget'],          // switch which monster you are locked on to
  view: ['KeyV', 'PadL3', 'TView'],                // cockpit view on / off
  emote1: ['Digit1'], emote2: ['Digit2'], emote3: ['Digit3'], emote4: ['Digit4'],
});
const ACTS3 = ['fwd', 'back', 'left', 'right', 'punch', 'rocket', 'weapon', 'dash', 'block', 'grab', 'ult', 'kick', 'target', 'emote1', 'emote2', 'emote3', 'emote4'];
const BIT3 = {}; ACTS3.forEach((a, i) => { BIT3[a] = 1 << i; });
const EMOTES3 = ['emote1', 'emote2', 'emote3', 'emote4'];

const ctlOff = () => typeof F !== 'undefined' && F && (F.paused || F.chatting); // menus and the chat box take the keyboard
const LocalCtl = {
  local: true,
  held: a => !ctlOff() && held3(a), hit: a => !ctlOff() && hit3(a), up: a => up3(a),
  move: () => ctlOff() ? [0, 0] : moveInput3(),   // [right, forward] relative to the camera
  get camYaw() { return F ? F.camYaw : 0; },
};
function ctlMask(test) { let m = 0; for (const a of ACTS3) if (BIND3[a] && test(a)) m |= BIT3[a]; return m; }

class NetCtl { // a friend's buttons, arriving over the network
  constructor() { this.down = 0; this.pendP = 0; this.pendR = 0; this.pressed = 0; this.released = 0; this.mv = [0, 0]; this.cy = 0; this.lastSeq = -1; }
  feed(m) { // m: { q: sequence, d: held mask, p: presses since last message, r: releases, x, y: move stick, c: camera yaw }
    if (m.q <= this.lastSeq) return; this.lastSeq = m.q;
    this.down = m.d | 0; this.pendP |= m.p | 0; this.pendR |= m.r | 0;
    this.mv = [clamp(+m.x || 0, -1, 1), clamp(+m.y || 0, -1, 1)]; this.cy = +m.c || 0;
  }
  step() { this.pressed = this.pendP; this.released = this.pendR; this.pendP = 0; this.pendR = 0; } // once per simulation step
  held(a) { return !!(this.down & BIT3[a]); } hit(a) { return !!(this.pressed & BIT3[a]); } up(a) { return !!(this.released & BIT3[a]); }
  move() { return this.mv; } get camYaw() { return this.cy; }
  idle() { this.down = 0; this.pendP = this.pendR = 0; this.mv = [0, 0]; }
}

class BotCtl { // the computer playing a fighter: set() once per step with the buttons it wants held
  constructor() { this.down = new Set(); this.prev = new Set(); this.mv = [0, 0]; this.cy = 0; }
  set(keys, mv, cy) { this.prev = this.down; this.down = keys; this.mv = mv || [0, 0]; if (cy !== undefined) this.cy = cy; }
  held(a) { return this.down.has(a); } hit(a) { return this.down.has(a) && !this.prev.has(a); } up(a) { return !this.down.has(a) && this.prev.has(a); }
  move() { return this.mv; } get camYaw() { return this.cy; }
}
// world direction (x, z) -> camera-relative stick [right, forward] for a given camera yaw
function stickFor(cy, dx, dz) { const fw = a3f(cy), rt = [Math.sin(cy), Math.cos(cy)], L = Math.hypot(dx, dz) || 1; return [(dx * rt[0] + dz * rt[1]) / L, (dx * fw[0] + dz * fw[1]) / L]; }

// ---------- teams ----------
const kaijuLive = K => !!K && K.state !== 'hidden' && K.state !== 'dead' && !K.gone;
const mechLive = M => !!M && M.hp > 0 && M.state !== 'ko' && M.state !== 'drop' && !M.gone;
function nearestOf(list, x, z, maxD = 1e9, skip) { let best = null, bd = maxD; for (const e of list) { if (e === skip) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } } return best; }
// ---------- mouse look: click the game to capture the mouse (city + monster cameras), ESC lets it go ----------
const MouseLook = { dx: 0, on: false };
document.addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) MouseLook.dx += e.movementX || 0; });
document.addEventListener('pointerlockchange', () => { MouseLook.on = document.pointerLockElement === canvas; MouseLook.dx = 0; });
function wantMouseLook() { try { if (document.pointerLockElement !== canvas && canvas.requestPointerLock) { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } } catch (e) { } }

