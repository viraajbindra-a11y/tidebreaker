// ===================== 22b ONLINE LOBBY: host or join a room, pick robot or monster, choose the game =====================
const NET_TIMES = ROAM.TIMES;
class OnlineScene {
  constructor(state) { this.start = state || 'menu'; }
  enter() {
    this.t = 0; this.sel = 0; this.busy = ''; this.code = ''; this.mechs = {}; this.ks = {}; Music.play('hangar'); Input.textTarget = null; Input.clearAll();
    this.name = Save.data.name || '';
    this.state = this.start === 'error' ? 'error' : NET.active ? 'lobby' : 'menu';
    if (this.state === 'menu' && !this.name) this.typeName();
  }
  fail(e) { this.busy = ''; this.state = 'error'; this.err = (e && (e.message || e.type)) ? String(e.message || e.type) : 'Something went wrong.'; NET.reset(); Sound.play('ui', 3); }
  typeName(then) {
    this.state = 'name'; Input.clearAll();
    Input.textTarget = e => { if (e.key === 'Enter') { this.name = (this.name.trim() || 'PILOT' + Math.floor(rand(10, 99))).toUpperCase(); Save.data.name = this.name; Save.save(); Input.textTarget = null; Input.clearAll(); this.state = 'menu'; this.sel = 0; } else if (e.key === 'Escape') { Input.textTarget = null; Input.clearAll(); this.state = 'menu'; } else if (e.key === 'Backspace') this.name = this.name.slice(0, -1); else if (/^[a-zA-Z0-9 \-]$/.test(e.key) && this.name.length < 10) { this.name += e.key.toUpperCase(); Sound.play('ui', 2); } };
  }
  typeCode() {
    this.state = 'code'; this.code = ''; Input.clearAll();
    Input.textTarget = e => { if (e.key === 'Enter' && this.code.length === 5) { Input.textTarget = null; Input.clearAll(); this.doJoin(); } else if (e.key === 'Escape') { Input.textTarget = null; Input.clearAll(); this.state = 'menu'; } else if (e.key === 'Backspace') this.code = this.code.slice(0, -1); else if (/^[a-zA-Z0-9]$/.test(e.key) && this.code.length < 5) { this.code += e.key.toUpperCase(); Sound.play('ui', 2); } };
  }
  doHost() { this.state = 'busy'; this.busy = 'OPENING A ROOM...'; NET.host(this.name).then(() => { this.state = 'lobby'; this.sel = 0; Sound.play('confirm'); }).catch(e => this.fail(e)); }
  doJoin() { this.state = 'busy'; this.busy = 'JOINING ROOM ' + this.code + '...'; NET.join(this.code, this.name).then(() => { this.state = 'lobby'; this.sel = 0; Sound.play('confirm'); }).catch(e => this.fail(e)); }
  menuRows() { return [['HOST A GAME', () => this.doHost()], ['JOIN A GAME (TYPE A CODE)', () => this.typeCode()], ['YOUR NAME: ' + (this.name || '?'), () => this.typeName()], ['BACK', () => setScene(new TitleScene())]]; }
  me() { return NET.lobby && NET.lobby.players.find(p => p.seat === NET.mySeat); }
  cyclePick(d) {
    const L = netPickList(NET.lobby.mode), P = this.me(); if (!P) return; let i = L.findIndex(e => e.kind === P.pick.kind && e.id === P.pick.id); i = (i + d + L.length) % L.length;
    const pick = L[i]; Save.data.netPick = pick; Save.save(); P.pick = pick; P.cols = pick.kind === 'mech' ? mechCols(pick.id) : null; P.custom = pick.id === 'custom' ? Save.data.custom : null; Sound.play('ui');
    if (NET.role === 'host') NET.pushLobby(); else NET.send({ t: 'pick', pick, cols: P.cols, custom: P.custom });
  }
  lobbyRows() {
    const L = NET.lobby, host = NET.role === 'host', R = [[() => 'YOU:  {<} ' + netPickName(this.me() && this.me().pick) + ' {>}', () => this.cyclePick(1), d => this.cyclePick(d)]];
    if (host && !NET.inGame) {
      const set = (k, v) => { NET.setLobby(k, v); Sound.play('ui'); };
      R.push([() => 'GAME:  {<} ' + NET_MODES.find(m => m[0] === L.mode)[1] + ' {>}', () => set('mode', NET_MODES[(NET_MODES.findIndex(m => m[0] === L.mode) + 1) % 3][0]), d => set('mode', NET_MODES[(NET_MODES.findIndex(m => m[0] === L.mode) + d + 3) % 3][0])]);
      if (L.mode === 'city') {
        const ti = () => NET_TIMES.findIndex(t => t[0] === L.env);
        R.push([() => 'TIME OF DAY:  {<} ' + roamTimeName(L.env) + ' {>}', () => set('env', NET_TIMES[(ti() + 1) % NET_TIMES.length][0]), d => set('env', NET_TIMES[(ti() + d + NET_TIMES.length) % NET_TIMES.length][0])]);
        R.push([() => 'WILD MONSTERS + DEFENSE FORCE: ' + (L.wild ? 'ON' : 'OFF'), () => set('wild', !L.wild), () => set('wild', !L.wild)]);
      } else {
        const st = d => set('stage', (L.stage + d + BOSSES.length) % BOSSES.length);
        R.push([() => (L.mode === 'coop' ? 'MISSION' : 'ARENA') + ':  {<} ' + (L.stage + 1) + ' · ' + (L.mode === 'coop' ? BOSSES[L.stage].name : ENVS[BOSSES[L.stage].env].label.split(' — ')[0]) + ' {>}', () => st(1), st]);
        if (L.mode === 'coop') {
          R.push([() => 'MONSTERS:  {<} ' + (L.dbl ? 'TWO AT ONCE' : 'ONE') + ' {>}', () => set('dbl', !L.dbl), () => set('dbl', !L.dbl)]);
          const D = ['rookie', 'pilot', 'legend'], di = () => Math.max(0, D.indexOf(L.diff));
          R.push([() => 'DIFFICULTY:  {<} ' + DIFF[L.diff].name + ' {>}', () => set('diff', D[(di() + 1) % 3]), d => set('diff', D[(di() + d + 3) % 3])]);
        }
      }
      R.push(['START GAME', () => { Sound.play('confirm'); NET.startGame(); }]);
    }
    if (host && NET.inGame) R.push(['BACK TO THE CITY', () => NET.begin(Object.assign({}, NET.lastStart, { roster: NET.rosterNow() }))]);
    if (!host && NET.liveGame() && NET.lobby && NET.lobby.mode === 'city') R.push(['JOIN THE CITY NOW', () => { const P = this.me(); NET.send({ t: 'pick', pick: P.pick, cols: P.cols, custom: P.custom, go: 1 }); this.busy = 'DROPPING IN...'; }]);
    R.push([host ? 'CLOSE ROOM' : 'LEAVE ROOM', () => { NET.leave(); this.state = 'menu'; this.sel = 0; }]);
    return R;
  }
  update(dt) {
    this.t += dt;
    if (!R3 || !R3.on) { if (hit('confirm') || hit('back') || Input.mouse.click) setScene(new TitleScene()); return; }
    if (this.state === 'name' || this.state === 'code' || this.state === 'busy') { if (this.state === 'busy' && hit('back')) { NET.reset(); this.state = 'menu'; } return; }
    if (this.state === 'error') { if (hit('confirm') || hit('back') || Input.mouse.click) { this.state = 'menu'; this.sel = 0; NET.err = ''; } return; }
    if (this.state === 'lobby' && !NET.active) { this.state = 'menu'; this.sel = 0; return; }
    const R = this.state === 'menu' ? this.menuRows() : this.lobbyRows(), y0 = this.state === 'menu' ? 360 : 440, dy = this.state === 'menu' ? 56 : 40;
    if (this.sel >= R.length) this.sel = R.length - 1;
    menuNav(this, R.length);
    if (R[this.sel][2]) { if (hit('navLeft')) R[this.sel][2](-1); if (hit('navRight')) R[this.sel][2](1); }
    hoverRow(this, W / 2, y0, dy, R.length, 340); const c = clickRow(W / 2, y0, dy, R.length, 340); if (c >= 0) this.sel = c;
    if (hit('confirm') || c >= 0) { Sound.play('confirm'); R[this.sel][1](); }
    if (hit('back')) { if (this.state === 'lobby') { NET.leave(); this.state = 'menu'; this.sel = 0; } else setScene(new TitleScene()); }
  }
  draw() {
    if (!R3 || !R3.on) { drawHangar(this.t); txtGlow('ONLINE PLAY NEEDS FULL 3D', W / 2, H / 2 - 20, 34, '#fff', '#7ff'); txt('Turn on GAME STYLE: FULL 3D in More Options. Press ENTER to go back.', W / 2, H / 2 + 30, 16, '#cde', 'center', FONT_M); return; }
    ctx.clearRect(0, 0, W, H);
    const P = this.state === 'lobby' && this.me(), pick = P ? P.pick : NET.myPick();
    if (pick.kind === 'mech' && MECHS[pick.id]) { const m = this.mechs[pick.id] || (this.mechs[pick.id] = dummyMech(pick.id, 0)); m.cols = mechCols(pick.id); idlePose(m, this.t); R3W.renderShowroom(m, this.t, { x: 0, cx: -120 }); }
    else { const def = BOSSES.find(b => b.id === pick.id) || BOSSES[0], k = this.ks[def.id] || (this.ks[def.id] = new Kaiju3(def, PK_DIFF)); k.state = 'idle'; k.a.ph = this.t; k.a.breathe = Math.sin(this.t * 2); k.a.jaw = 0.25 + 0.2 * Math.sin(this.t * 1.3); R3W.renderKaijuShowroom(k, this.t, { x: 0, cx: -120 }); }
    R3W.vignette(); ctx.fillStyle = 'rgba(2,6,12,0.45)'; ctx.fillRect(0, 0, W, H);
    txtGlow('ONLINE', W / 2, 48, 40, '#fff', '#7ff', 'center', FONT_D, 1, 8);
    if (this.state === 'name') { txt('Type your pilot name — friends will see it over your head', W / 2, 300, 16, '#cde', 'center', FONT_M); txtGlow(this.name + (Math.sin(this.t * 6) > 0 ? '_' : ' '), W / 2, 370, 56, '#fff', '#7ff', 'center', FONT_D, 1, 6); txt('ENTER to save', W / 2, 440, 15, '#9ab', 'center', FONT_M); return; }
    if (this.state === 'code') { txt('Type the 5-letter room code your friend sees on their screen', W / 2, 300, 16, '#cde', 'center', FONT_M); txtGlow((this.code + '_____').slice(0, 5).split('').join(' '), W / 2, 380, 64, '#fff', '#ffd23a', 'center', FONT_D, 1, 10); txt('ENTER to join   ·   ESC back', W / 2, 460, 15, '#9ab', 'center', FONT_M); return; }
    if (this.state === 'busy') { txtGlow(this.busy, W / 2, 330, 30, '#fff', '#7ff', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 5), 4); txt(NET.status || '', W / 2, 380, 15, '#9cf', 'center', FONT_M); txt('ESC to cancel', W / 2, 430, 13, '#789', 'center', FONT_M); return; }
    if (this.state === 'error') { txtGlow("COULDN'T CONNECT", W / 2, 300, 40, '#fff', '#ff5a5a', 'center', FONT_D, 1, 5); wrapLines(this.err || NET.err || '', 760, 17).forEach((l, i) => txt(l, W / 2, 360 + i * 26, 17, '#fdd', 'center', FONT_M)); txt('Online play needs internet. Some school or office networks block it.', W / 2, 470, 14, '#9ab', 'center', FONT_M); txt('PRESS ENTER', W / 2, 520, 18, '#ffd23a', 'center', FONT_D, 0.6 + 0.4 * Math.sin(this.t * 5), 3); return; }
    if (this.state === 'menu') {
      txt('Play with friends on other computers. One of you hosts, everyone else types the room code.', W / 2, 100, 15, '#cde', 'center', FONT_M);
      this.menuRows().forEach((r, i) => txt((this.sel === i ? '{>}  ' : '') + r[0] + (this.sel === i ? '  {<}' : ''), W / 2, 360 + i * 56, this.sel === i ? 28 : 22, this.sel === i ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 3));
      txt('Your friends see your name over your robot or monster.', W / 2, H - 40, 13, '#789', 'center', FONT_M);
      return;
    }
    // ---- lobby ----
    const L = NET.lobby; if (!L) { txt('Waiting for the host...', W / 2, 300, 18, '#cde', 'center', FONT_M); return; }
    txt('ROOM CODE', 140, 100, 14, '#9cf', 'center', FONT_M, 1, 4); txtGlow(NET.code, 140, 140, 52, '#fff', '#ffd23a', 'center', FONT_D, 1, 8); txt(NET.role === 'host' ? 'Tell your friends this code' : 'You are in!', 140, 178, 13, '#cde', 'center', FONT_M);
    ctx.fillStyle = 'rgba(2,8,14,0.72)'; ctx.fillRect(28, 210, 300, 4 * 52 + 24); txt('PLAYERS', 46, 230, 13, '#9cf', 'left', FONT_M, 1, 3);
    for (let i = 0; i < 4; i++) { const p = L.players[i], y = 262 + i * 52; if (!p) { txt('— empty —', 46, y, 15, '#456', 'left', FONT_M); continue; } const mine = p.seat === NET.mySeat; txt((p.seat === 0 ? 'HOST  ' : '') + p.name + (mine ? '  (YOU)' : ''), 46, y - 8, 16, mine ? '#ffd23a' : '#fff', 'left', FONT_D, 1, 1); txt(netPickName(p.pick) + (p.pick.kind === 'kaiju' ? '  · MONSTER' : '  · ROBOT') + (p.seat && p.ping ? '   ' + p.ping + 'ms' : ''), 46, y + 12, 12, p.pick.kind === 'kaiju' ? '#ff9a9a' : '#7ff', 'left', FONT_M); }
    txt(NET_MODES.find(m => m[0] === L.mode)[1], W - 220, 230, 22, '#fff', 'center', FONT_D, 1, 3); wrapLines(NET_MODE_INFO[L.mode], 330, 13).forEach((l, i) => txt(l, W - 220, 258 + i * 18, 13, '#cde', 'center', FONT_M));
    if (NET.liveGame()) txtGlow(NET.role === 'host' ? 'GAME RUNNING' : (L.mode === 'city' ? 'THE CITY IS LIVE — JOIN ANY TIME' : 'MATCH IN PROGRESS — WAIT FOR THE NEXT ONE'), W - 220, 330, 16, '#fff', '#7ff', 'center', FONT_D, 0.7 + 0.3 * Math.sin(this.t * 4), 2);
    else if (NET.role !== 'host') txt('Waiting for the host to start...', W - 220, 330, 15, '#9cf', 'center', FONT_M, 0.6 + 0.4 * Math.sin(this.t * 4));
    ctx.fillStyle = 'rgba(2,8,14,0.78)'; const R = this.lobbyRows(); ctx.fillRect(W / 2 - 360, 412, 720, R.length * 40 + 16);
    R.forEach((r, i) => { const s = typeof r[0] === 'function' ? r[0]() : r[0], on = this.sel === i; txt((on ? '{>}  ' : '') + s, W / 2, 440 + i * 40, on ? 22 : 18, on ? '#ffd23a' : '#a9b8c8', 'center', FONT_D, 1, 2); });
    txt('{^} {v} choose   {<} {>} change   ENTER select   ESC leave' + (NET.status ? '   ·   ' + NET.status : ''), W / 2, H - 24, 13, '#9ab', 'center', FONT_M, 1, 1);
  }
}
