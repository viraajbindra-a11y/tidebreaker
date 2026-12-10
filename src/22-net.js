// ===================== 22 NET: online multiplayer — room codes, peer-to-peer =====================
// One player HOSTS: their computer runs the real game. Friends JOIN with a 5-letter room code. Each friend's buttons
// travel to the host; the host sends everyone the state of the world 20 times a second, plus every spark, sound and
// banner, so all screens show the same fight. Players connect directly to each other (WebRTC); a free public
// matchmaking service (PeerJS) only introduces them. Modes: CITY SANDBOX (drop in any time, robot or monster),
// CO-OP MISSION (robots vs one or two monsters) and ARENA VERSUS (robots vs monsters, all players).
const NET_VER = 1, NET_ID = 'tidebreaker-v1-room-', PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const NET_MODES = [['city', 'CITY SANDBOX'], ['coop', 'CO-OP MISSION'], ['versus', 'ARENA VERSUS']];
const NET_MODE_INFO = { city: 'Roam the city together — robots, monsters, or both. Friends can join any time.', coop: 'Team up as robots against one or two monsters.', versus: 'Robots against monsters in the arena. The last team standing wins.' };
const nr1 = v => Math.round(v * 10) / 10, nr2 = v => Math.round(v * 100) / 100, nri = v => Math.round(v);
const netNum = v => typeof v === 'number' ? Math.round(v * 10) / 10 : v === undefined ? null : v;
const POSE_KEYS = Object.keys(POSE0);
const NET_STATES_B = ['up', 'fall', 'rubble', 'rise'];
function netCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
function netPickList(mode) { // what a player can be in each mode
  const robots = MECH_ORDER.filter(id => !MECHS[id].locked || isUnlocked(id)).map(id => ({ kind: 'mech', id }));
  return mode === 'coop' ? robots : robots.concat(BOSSES.map(b => ({ kind: 'kaiju', id: b.id })));
}
function netPickName(p) { if (!p) return '?'; if (p.kind === 'kaiju') return (BOSSES.find(b => b.id === p.id) || {}).name || p.id; const d = MECHS[p.id]; return d ? d.name : p.id; }

const NET = {
  active: false, role: null, peer: null, conn: null, conns: new Map(), code: '', mySeat: 0, status: '', err: '',
  lobby: null, inGame: false, rec: false, mute: false, ev: [], depth: 0, nidC: 0, stepN: 0, seq: 0, pend: { p: 0, r: 0 }, ping: 0, chat: [], bubbles: {}, snaps: [], fullRefresh: false, roster: [],
  // ---------------- connecting ----------------
  load() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (this._loading) return this._loading;
    return (this._loading = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = PEERJS_URL; s.async = true;
      s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('The online module did not start.'));
      s.onerror = () => { this._loading = null; rej(new Error('Could not load the online module. Check your internet connection.')); };
      document.head.appendChild(s);
    }));
  },
  openPeer(Peer, id) {
    return new Promise((res, rej) => {
      let done = false; const p = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
      const to = setTimeout(() => { if (!done) { done = true; try { p.destroy(); } catch (e) { } rej(new Error('The matchmaking server did not answer. Try again in a minute.')); } }, 15000);
      p.on('open', () => { if (done) return; done = true; clearTimeout(to); this.peer = p; res(p); });
      p.on('error', e => { if (!done) { done = true; clearTimeout(to); try { p.destroy(); } catch (x) { } rej(e); } else this.onPeerError(e); });
      p.on('disconnected', () => { if (this.active && this.peer === p && !p.destroyed) setTimeout(() => { try { if (!p.destroyed) p.reconnect(); } catch (e) { } }, 1500); });
    });
  },
  onPeerError(e) {
    if (this.joinRej && e && e.type === 'peer-unavailable') { const r = this.joinRej; this.joinRej = null; r(new Error('No room called ' + this.code + '. Check the code with your friend.')); return; }
    if (e && (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error')) this.status = 'Matchmaking server hiccup — games already connected keep going.';
  },
  myPick() { const p = Save.data.netPick; return p && (p.kind === 'kaiju' ? BOSSES.some(b => b.id === p.id) : MECHS[p.id]) ? p : { kind: 'mech', id: 'aegis' }; },
  meEntry(seat, name) { const pick = this.myPick(); return { seat, name, pick, cols: pick.kind === 'mech' ? mechCols(pick.id) : null, custom: pick.id === 'custom' ? Save.data.custom : null, ping: 0 }; },
  async host(name) {
    this.reset(); this.role = 'host'; this.mySeat = 0; this.status = 'Starting the online module...';
    const Peer = await this.load(); this.status = 'Opening a room...';
    for (let tries = 0; ; tries++) {
      this.code = netCode();
      try { await this.openPeer(Peer, NET_ID + this.code); break; } catch (e) { if (!(e && e.type === 'unavailable-id') || tries >= 3) throw e; }
    }
    this.active = true; this.status = '';
    this.lobby = { mode: 'city', env: Save.data.roamEnv || 'harbor', wild: true, stage: 0, diff: 'pilot', dbl: false, players: [this.meEntry(0, name)] };
    this.peer.on('connection', c => this.onConnection(c));
  },
  async join(code, name) {
    this.reset(); this.role = 'client'; this.code = code; this.status = 'Starting the online module...';
    const Peer = await this.load(); this.status = 'Looking for room ' + code + '...';
    await this.openPeer(Peer, null);
    const conn = this.peer.connect(NET_ID + code, { reliable: true, serialization: 'json' });
    await new Promise((res, rej) => {
      this.joinRej = rej; const to = setTimeout(() => { this.joinRej = null; rej(new Error('Could not reach room ' + code + '. Check the code, or try again.')); }, 15000);
      conn.on('open', () => { clearTimeout(to); this.joinRej = null; res(); });
      conn.on('error', e => { clearTimeout(to); this.joinRej = null; rej(e); });
    });
    this.conn = conn; this.active = true; this.status = 'Joining...'; this.welcomed = false;
    conn.on('data', m => { try { this.onClientData(m); } catch (e) { reportError(e); } });
    conn.on('close', () => this.lost('The host left the game.'));
    conn.send({ t: 'hello', v: NET_VER, name, pick: this.myPick(), cols: this.meEntry(0, name).cols, custom: this.myPick().id === 'custom' ? Save.data.custom : null });
    await new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('The host did not answer.')), 10000); this.onWelcome = () => { clearTimeout(to); res(); }; this.onNope = why => { clearTimeout(to); rej(new Error(why)); }; });
  },
  reset() {
    this.leaveQuiet(); Object.assign(this, { active: false, role: null, conn: null, code: '', mySeat: 0, status: '', err: '', lobby: null, inGame: false, rec: false, ev: [], nidC: 0, stepN: 0, seq: 0, ping: 0, chat: [], bubbles: {}, snaps: [], roster: [] });
    this.conns = new Map(); World.noAuto = false;
  },
  leaveQuiet() {
    try { if (this.conn) { this.conn.send({ t: 'bye' }); this.conn.close(); } } catch (e) { }
    for (const c of this.conns.values()) try { c.send({ t: 'end', bye: 1 }); c.close(); } catch (e) { }
    try { if (this.peer) this.peer.destroy(); } catch (e) { }
    this.peer = null; this.active = false; World.noAuto = false;
  },
  leave() { this.reset(); },
  lost(why) { // the connection to the host dropped
    if (!this.active || this.role !== 'client') return;
    this.reset(); this.err = why; setScene(new OnlineScene('error'));
  },
  send(m) { try { if (this.conn && this.conn.open) this.conn.send(m); } catch (e) { } },
  sendTo(seat, m) { const c = this.conns.get(seat); try { if (c && c.open) c.send(m); } catch (e) { } },
  broadcast(m) { for (const c of this.conns.values()) try { if (c.open) c.send(m); } catch (e) { } },
  // ---------------- host side ----------------
  onConnection(conn) {
    conn.on('data', m => { try { this.onHostData(conn, m); } catch (e) { reportError(e); } });
    conn.on('close', () => this.dropConn(conn)); conn.on('error', () => this.dropConn(conn));
  },
  freeSeat() { for (let s = 1; s <= 3; s++) if (!this.conns.has(s)) return s; return -1; },
  onHostData(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      const nope = why => { try { conn.send({ t: 'nope', why }); } catch (e) { } setTimeout(() => { try { conn.close(); } catch (e) { } }, 400); };
      if (m.v !== NET_VER) return nope('Your game and your friend\'s game are different versions. Both of you: refresh the page.');
      if (this.inGame && this.lobby.mode !== 'city') return nope('A match is already running. Join when it ends!');
      const seat = this.freeSeat(); if (seat < 0) return nope('That room is full (4 players max).');
      conn.seat = seat; this.conns.set(seat, conn);
      const p = { seat, name: String(m.name || 'PILOT').slice(0, 10).toUpperCase(), pick: this.validPick(m.pick), cols: m.cols || null, custom: m.custom || null, ping: 0 };
      this.lobby.players.push(p); conn.send({ t: 'welcome', seat, code: this.code, ver: NET_VER });
      this.pushLobby(); this.toast(p.name + ' JOINED');
      return;
    }
    const seat = conn.seat; if (!seat) return;
    const P = this.lobby.players.find(p => p.seat === seat);
    if (m.t === 'i') { const E = this.entOf(seat); if (E && E.ctl && E.ctl.feed) E.ctl.feed(m); }
    else if (m.t === 'pick' && P) { P.pick = this.validPick(m.pick); P.cols = m.cols || null; P.custom = m.custom || null; this.pushLobby(); if (m.go && this.inGame && this.lobby.mode === 'city') this.hostAddPlayer(seat); } // go = drop into the running city
    else if (m.t === 'chat' && P) this.chatMsg(seat, P.name, m.x);
    else if (m.t === 'ping') conn.send({ t: 'pong', ts: m.ts, ps: this.lobby.players.map(p => [p.seat, p.ping]) });
    else if (m.t === 'pg' && P) P.ping = m.ms | 0;
    else if (m.t === 'bye') this.dropConn(conn);
  },
  validPick(p) { const L = netPickList(this.lobby ? this.lobby.mode : 'city'); return p && L.some(e => e.kind === p.kind && e.id === p.id) ? { kind: p.kind, id: p.id } : (p && p.id === 'custom' && p.kind === 'mech' ? { kind: 'mech', id: 'custom' } : L[0]); },
  dropConn(conn) {
    const seat = conn.seat; if (!seat || !this.conns.has(seat) || this.conns.get(seat) !== conn) return;
    this.conns.delete(seat); const P = this.lobby && this.lobby.players.find(p => p.seat === seat);
    if (this.lobby) this.lobby.players = this.lobby.players.filter(p => p.seat !== seat);
    if (P) this.toast(P.name + ' LEFT');
    const E = this.entOf(seat); if (E) { E.gone = true; if (E.team === 'kaiju') E.state = 'dead'; }
    this.pushLobby(); if (this.inGame) this.broadcast({ t: 'roster', roster: this.rosterNow() });
  },
  toast(t) { if (F && F.banner && this.inGame) F.banner(t, '#7ff', 1.6); else this.status = t; },
  pushLobby() { if (this.role === 'host') this.broadcast({ t: 'lobby', l: this.lobby, g: this.inGame ? 1 : 0 }); },
  liveGame() { return this.role === 'host' ? this.inGame : !!this.hostInGame; }, // is the host's game running right now?
  setLobby(k, v) { this.lobby[k] = v; if (k === 'mode') for (const p of this.lobby.players) p.pick = this.validPick(p.pick); this.pushLobby(); },
  entOf(seat) { if (!F || !F.mechs) return null; return F.mechs.find(m => m.seat === seat && !m.gone) || F.kaijus.find(k => k.seat === seat && !k.gone) || null; },
  rosterEntry(p) {
    let id = p.pick.id; if (p.pick.kind === 'mech' && id === 'custom') { id = 'cu' + p.seat; if (p.custom) MECHS[id] = customDef(p.custom, id); else id = 'aegis'; }
    return { seat: p.seat, kind: p.pick.kind, id, name: p.name, cols: p.cols, custom: p.pick.id === 'custom' ? p.custom : null };
  },
  rosterNow() { return this.lobby.players.map(p => this.rosterEntry(p)); },
  startGame() {
    const L = this.lobby, roster = this.rosterNow();
    if (L.mode === 'versus' && !roster.some(r => r.kind === 'mech')) roster.push({ seat: 90, kind: 'mech', id: 'aegis', name: 'DEFENSE', bot: true }, { seat: 91, kind: 'mech', id: 'anvil', name: 'DEFENSE', bot: true });
    const partner = L.dbl ? (L.stage + 1 + Math.floor(rand(BOSSES.length - 1))) % BOSSES.length : -1;
    const st = { t: 'start', mode: L.mode, roster, env: L.env, wild: L.wild, stage: L.stage, diff: L.diff, dbl: L.mode === 'coop' && L.dbl, partner };
    this.inGame = true; this.ev = []; this.fullRefresh = true; this.roster = roster; this.lastStart = st;
    this.broadcast(st); this.pushLobby(); this.begin(st);
  },
  hostAddPlayer(seat) { // a friend drops into the running city
    const p = this.lobby.players.find(q => q.seat === seat); if (!p || !F || !F.spawnPlayer) return;
    if (this.entOf(seat)) return;
    const r = this.rosterEntry(p); F.spawnPlayer(Object.assign({}, r, { local: false }), F.mechs.length + F.kaijus.length);
    const E = this.entOf(seat); if (E && E.team === 'kaiju') E.nid = ++F.knid;
    this.roster = this.rosterNow(); this.fullRefresh = true;
    this.sendTo(seat, Object.assign({}, this.lastStart, { roster: this.roster, env: F.env, wild: F.wildOn, late: 1 }));
    this.broadcast({ t: 'roster', roster: this.roster });
  },
  endGame() { // host: everyone back to the lobby
    this.inGame = false; this.broadcast({ t: 'end' }); this.pushLobby(); setScene(new OnlineScene('lobby'));
  },
  chatMsg(seat, name, text) {
    text = String(text || '').replace(/[^\x20-\x7e]/g, '').slice(0, 60).trim(); if (!text) return;
    const m = { t: 'chat', s: seat, n: name, x: text };
    if (this.role === 'host') this.broadcast(m);
    this.addChat(m);
  },
  addChat(m) { this.chat.push({ s: m.s, n: m.n, x: m.x, t: Game.t }); if (this.chat.length > 8) this.chat.shift(); this.bubbles[m.s] = { x: m.x, t: Game.t }; Sound.play('radio'); },
  sayChat(text) { if (this.role === 'host') { const P = this.lobby.players.find(p => p.seat === 0); this.chatMsg(0, P ? P.name : 'HOST', text); } else this.send({ t: 'chat', x: String(text).slice(0, 60) }); },
  // ---------------- client side ----------------
  onClientData(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'welcome': this.mySeat = m.seat; this.welcomed = true; this.status = ''; if (this.onWelcome) { this.onWelcome(); this.onWelcome = null; } break;
      case 'nope': this.err = m.why; if (this.onNope) { this.onNope(m.why); this.onNope = null; } else this.lost(m.why); break;
      case 'lobby': this.lobby = m.l; this.hostInGame = !!m.g; break;
      case 'start': this.begin(m); break;
      case 's': this.snaps.push(m); if (this.snaps.length > 6) this.snaps.splice(0, this.snaps.length - 6); break;
      case 'roster': this.roster = m.roster; for (const r of m.roster) if (r.custom && r.id.startsWith('cu')) MECHS[r.id] = customDef(r.custom, r.id); if (F && F.netRoster) F.netRoster(m.roster); break;
      case 'chat': this.addChat(m); break;
      case 'end': this.inGame = false; if (m.bye) { this.lost('The host closed the room.'); return; } setScene(new OnlineScene('lobby')); break;
      case 'pong': this.ping = Math.round(performance.now() - m.ts); this.send({ t: 'pg', ms: this.ping }); if (m.ps && this.lobby) for (const [s, ms] of m.ps) { const P = this.lobby.players.find(p => p.seat === s); if (P) P.ping = ms; } break;
    }
  },
  begin(st) { // both host and friends: build the game for this roster
    for (const r of st.roster) if (r.custom && r.id.startsWith('cu')) MECHS[r.id] = customDef(r.custom, r.id);
    this.roster = st.roster; this.inGame = true; this.snaps = []; this.stepN = 0; this.mode = st.mode;
    Run.mode = 'net'; Run.roster = st.roster.map(r => Object.assign({}, r, { local: r.seat === this.mySeat })); Run.mySeat = this.mySeat; Run.coop = false;
    Run.diff = st.diff || 'pilot'; Run.netDouble = !!st.dbl; Run.netPartner = st.partner; Run.mods = {}; Run.ups = []; Run.pilot = (this.roster.find(r => r.seat === this.mySeat) || {}).name || 'PILOT';
    const host = this.role === 'host', o = { env: st.env, wild: st.wild, mode: st.mode };
    World.noAuto = !host;
    setScene(st.mode === 'city' ? (host ? new NetRoam(o) : new NetRoamView(o)) : (host ? new NetFight(st.stage, o) : new NetFightView(st.stage, o)), !!st.late);
  },
  // ---------------- every game step ----------------
  step(dt) {
    if (this.role === 'host') {
      if (this.inGame && F && F.net === 'host' && Game.scene === F) { if (++this.stepN % 3 === 0 && this.conns.size) { const S = this.buildSnap(F); this.broadcast(S); } else if (!this.conns.size) this.ev.length = 0; }
      return;
    }
    if (this.role === 'client' && this.inGame && F && F.net === 'client') {
      const off = F.paused || F.chatting;
      this.pend.p |= off ? 0 : ctlMask(hit3); this.pend.r |= ctlMask(up3);
      if (++this.stepN % 2 === 0) { const mv = off ? [0, 0] : moveInput3(); this.send({ t: 'i', q: ++this.seq, d: off ? 0 : ctlMask(held3), p: this.pend.p, r: this.pend.r, x: nr2(mv[0]), y: nr2(mv[1]), c: nr2(F.camYaw) }); this.pend.p = this.pend.r = 0; }
    }
    if (this.role === 'client' && Game.frame % 120 === 0) this.send({ t: 'ping', ts: performance.now() });
  },
  nidOf(o) { return o._nid || (o._nid = ++this.nidC); },
  // ---------------- host: the world in one message ----------------
  buildSnap(f) {
    const S = { t: 's', n: Game.frame, ph: f.phase, it: nr1(f.it || 0), ot: nr1(f.outT || 0), ko: nr1(f.koT || 0), sl: nr2(f.slow), wf: nr2(World.flash), env: World.envName, ti: nr1(f.time || 0) };
    S.m = f.mechs.filter(M => !M.gone).map(M => { const T = M.tgt(); return [M.seat, M.id, nri(M.x), nri(M.y), nri(M.z), nr2(M.yaw), nr2(M.legYaw), M.state, nr2(M.st), nr1(M.hp), nri(M.maxHp), nri(M.energy), nri(M.sync), M.flashT > 0 ? 1 : 0, M.held ? [M.held.kind, M.held.dur] : 0, M.chain, nr1(M.chainT), POSE_KEYS.map(k => nr2(M.pose[k])), T ? T.nid : 0, M.ai ? 1 : 0, M.name || '', M.emote || 0, nr1(Math.max(0, M.flowT || 0))]; });
    S.k = f.kaijus.filter(K => !K.gone).map(K => { const a = {}; for (const k in K.a) if (typeof K.a[k] === 'number') a[k] = nr2(K.a[k]);
      return [K.nid, K.def.id, K.seat, nri(K.x), nri(K.y), nri(K.z), nr2(K.yaw), nr2(K.pitch || 0), K.state, nr2(K.st), nr1(K.hp), nri(K.maxHp), K.phase, nr2(K.tele), K.teleCol, K.warn || '', K.flash > 0 ? 1 : 0, nri(K.rage || 0), K.guard ? 1 : 0, K.lockOn ? 1 : 0, K.player && K.tgt && K.tgt.seat !== undefined ? K.tgt.seat : -1, a,
        K.player ? PK_BTN.map(([b]) => { const mv = K.pkMove(b); return mv ? nr1(Math.max(0, K.cool[mv.id] || 0)) : 0; }).concat([nr1(Math.max(0, K.cool.lunge || 0))]) : 0, (K.mem.shell ? 1 : 0) | (K.mem.exposed ? 2 : 0), K.pilot || '', nr2(K.scale || 1)]; });
    S.p = f.projs.filter(p => !p.dead).map(p => [this.nidOf(p), p.kind, nri(p.x), nri(p.y), nri(p.z), nri(p.vx), nri(p.vy), nri(p.vz), p.col || '', nri(p.r || 0), nr2(p.life), nr2(p.delay || 0), p.own === 'mech' ? 1 : 0,
      p.kind === 'lance' ? [nri(p.x0), nri(p.y0), nri(p.z0), nr2(p.dx), nr2(p.dy), nr2(p.dz), nri(p.len), nr2(p.w || 1)] : p.kind === 'thrown' ? [p.item.kind, nr2(p.rot || 0), nr2(p.yaw || 0)] : p.kind === 'crawler' ? [nr2(p.yaw || 0)] : 0]);
    S.h = f.hazards.map(h => [this.nidOf(h), h.kind, nri(h.x), nri(h.z), nri(h.r), nr2(h.t), nr2(h.warn), h.fired ? 1 : 0, nr2(h.ft || 0), h.col || '#9ff']);
    S.w = f.waves.map(w => [this.nidOf(w), nri(w.x), nri(w.z), nri(w.r), nri(w.w), nri(w.rMax), w.dmg > 0 ? 1 : 0, nr2(w.delay || 0), w.col || '#fff']);
    S.d = f.decals.map(d => { let a; try { a = d.fn(d.K); } catch (e) { a = null; } return a ? [this.nidOf(d), [a.s, nri(a.x), nri(a.z), nri(a.r || 0), nri(a.r0 || 0), nri(a.r1 || 0), nr2(a.ang || 0), nr2(a.yaw || 0), nri(a.len || 0), nri(a.w || 0)], d.col, nr2(d.t), nr2(d.dur), nr2(d.life || 0)] : null; }).filter(Boolean);
    S.mk = f.marks.map(m => [this.nidOf(m), nri(m.x), nri(m.z), nri(m.r), m.col, nr2(m.t), nr2(m.life)]);
    const b = f.beam3; S.b = b ? [nri(b.x), nri(b.y), nri(b.z), nr2(b.yaw), nri(b.len), nri(b.w)] : 0;
    S.i = f.items.filter(it => it.state !== 'gone').map(it => [this.nidOf(it), it.kind, nri(it.x), nri(it.y), nri(it.z), nr2(it.yaw || 0), it.state, nr2(it.ph || 0)]);
    const h = f.supply && f.supply.heli; S.hl = h ? [nri(h.x), nri(h.y), nri(h.z), nr2(h.yaw), this.nidOf(h.item), h.phase] : 0;
    S.pd = f.pods ? f.pods.map(p => [nri(p.x), nri(p.y), nri(p.z)]) : 0;
    S.u = f.ult && f.ult.M ? [f.ult.M.seat, f.ult.K ? f.ult.K.nid : 0, nr2(f.ult.t), f.ult.side] : 0;
    S.fn = f.finisher && f.finisher.M && f.finisher.K ? [f.finisher.M.seat, f.finisher.K.nid] : 0;
    S.ab = f.abyss ? [nri(f.abyss.need), nri(f.abyss.got), nr1(f.abyss.t), nr1(f.abyss.max)] : 0;
    const full = this.fullRefresh; this.fullRefresh = false;
    S.pr = []; f.props.forEach((pr, i) => { const key = (pr.broken ? 1 : 0) + ',' + nr2(pr.fall) + ',' + nr1(pr.shake) + ',' + nri(pr.hp); if (full || key !== pr._nk) { pr._nk = key; S.pr.push([i, pr.broken ? 1 : 0, nr2(pr.fall), nr1(pr.shake), nri(pr.hp), nr2(pr.fdir || 0)]); } });
    if (f.blds) { S.bd = []; f.blds.forEach((bd, i) => { const st = NET_STATES_B.indexOf(bd.state), key = st + ',' + nr2(bd.dmg) + ',' + (bd.state === 'up' ? 0 : nr1(bd.t)); if (full || key !== bd._nk) { bd._nk = key; S.bd.push([i, st, nr2(bd.dmg), nr1(bd.t), nr2(bd.fdir || 0), nr2(bd.shake || 0)]); } }); S.sm = f.smashed; S.wn = f.wanted; }
    S.e = this.ev; this.ev = [];
    return S;
  },
};

// ---------------- the host records every effect while its game runs, so friends see and hear the same things ----------------
(function () {
  for (const k of Object.keys(FX3)) { const fn = FX3[k]; FX3[k] = function (...a) { if (NET.rec && !NET.mute && !NET.depth) NET.ev.push(['f', k].concat(a.map(netNum))); NET.depth++; try { return fn.apply(this, a); } finally { NET.depth--; } }; }
  const sp = Sound.play; Sound.play = function (n, a, b) { if (NET.rec && !NET.mute) NET.ev.push(['s', n, netNum(a), netNum(b)]); return sp.call(Sound, n, a, b); };
  const cs = Cam.shake; Cam.shake = function (a) { if (NET.rec && !NET.mute) NET.ev.push(['c', netNum(a)]); return cs.call(Cam, a); };
  const mp = Music.play; Music.play = function (n, o) { const was = Music.cur, r = mp.call(Music, n, o); if (NET.rec && Music.cur && Music.cur !== was) NET.ev.push(['m', Music.cur]); return r; }; // friends get the track that actually plays (e.g. 'fight' -> 'fight_storm')
  const wl = World.lightning; World.lightning = function (f) { if (NET.rec) NET.ev.push(['l']); return wl.call(World, f); };
  const P = Fight3.prototype, bn = P.banner, pu = P.popup, ra = P.radio;
  P.banner = function (t, col, life, seat) { if (NET.rec && !NET.mute) NET.ev.push(['b', t, col || '#fff', netNum(life === undefined ? 1.2 : life), seat === undefined ? null : seat]); return bn.call(this, t, col, life, seat); };
  P.popup = function (t, x, y, z, col, size) { if (NET.rec && !NET.mute) NET.ev.push(['p', String(t), netNum(x), netNum(y), netNum(z), col, netNum(size === undefined ? 24 : size)]); return pu.call(this, t, x, y, z, col, size); };
  P.radio = function (key, who) { if (NET.rec && !NET.mute) NET.ev.push(['r', key, who && who.seat !== undefined ? who.seat : -1]); return ra.call(this, key, who); };
})();

// ---------------- shared by the host's game and friends' screens: chat, name tags ----------------
const NETPLAY = {
  netInit() {
    this.extraHints = (this.extraHints || []).concat(['ENTER  chat with friends']);
    this.drawTags = NETPLAY.drawTags; this.drawChat = NETPLAY.drawChat;
  },
  chatKeys() { // ENTER opens the chat box
    if (this.chatting || this.paused || this.photo) return;
    if (Input.pressed.has('Enter') || Input.pressed.has('NumpadEnter')) {
      this.chatting = true; this.chatText = ''; Input.clearAll();
      Input.textTarget = e => { if (e.key === 'Enter') { const t = this.chatText.trim(); if (t) NET.sayChat(t); this.chatting = false; Input.textTarget = null; Input.clearAll(); } else if (e.key === 'Escape') { this.chatting = false; Input.textTarget = null; Input.clearAll(); } else if (e.key === 'Backspace') this.chatText = this.chatText.slice(0, -1); else if (e.key.length === 1 && this.chatText.length < 60) this.chatText += e.key; };
    }
  },
  drawTags() { // names over friends' robots and monsters, a health bar, and their latest chat line
    for (const E of this.mechs.concat(this.kaijus)) {
      if (E.gone || E === this.me || E.seat === undefined || E.seat < 0 || E.seat >= 90 || E.state === 'hidden') continue;
      if (E.team === 'mech' && (E.state === 'drop' || E.state === 'ko')) continue;
      const top = E.team === 'kaiju' ? E.y + E.def.height * (E.scale || 1) * 0.95 + 70 : E.y + E.hgt + 50, q = R3.project3(E.x, top, E.z); if (q.behind || q.x < -50 || q.x > W + 50) continue;
      const name = E.team === 'kaiju' ? E.pilot : E.name, col = E.team === 'kaiju' ? E.def.blood : E.cols.glow, fr = clamp(E.hp / E.maxHp, 0, 1);
      txtGlow(name || '', q.x, q.y - 16, 15, '#fff', col, 'center', FONT_D, 0.95, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(q.x - 40, q.y - 4, 80, 6); ctx.fillStyle = fr > 0.5 ? '#3fe08a' : fr > 0.25 ? '#ffc43a' : '#ff4a4a'; ctx.fillRect(q.x - 40, q.y - 4, 80 * fr, 6);
      const B = NET.bubbles[E.seat]; if (B && Game.t - B.t < 6) { ctx.save(); ctx.font = '15px ' + FONT_M; const w = Math.min(320, ctx.measureText(B.x).width + 20); ctx.fillStyle = 'rgba(250,250,255,0.92)'; rrect(q.x - w / 2, q.y - 58, w, 26, 8); ctx.fill(); ctx.restore(); txt(B.x, q.x, q.y - 45, 15, '#102030', 'center', FONT_M); }
    }
  },
  drawChat() {
    const L = NET.chat.filter(c => Game.t - c.t < 14 || this.chatting), x = 24, y0 = H - 140 - L.length * 20;
    L.forEach((c, i) => { const a = this.chatting ? 1 : Math.min(1, (14 - (Game.t - c.t)) / 2); txt(c.n + ':', x, y0 + i * 20, 14, '#ffd23a', 'left', FONT_M, a, 1); ctx.save(); ctx.font = '14px ' + FONT_M; const nw = ctx.measureText(c.n + ': ').width; ctx.restore(); txt(c.x, x + nw + 6, y0 + i * 20, 14, '#eef', 'left', FONT_M, a); });
    if (this.chatting) { ctx.fillStyle = 'rgba(2,8,14,0.85)'; ctx.fillRect(16, H - 132, 520, 30); txt('SAY: ' + this.chatText + (Math.sin(Game.t * 8) > 0 ? '_' : ' '), 26, H - 117, 15, '#fff', 'left', FONT_M); txt('ENTER send · ESC cancel', 528, H - 117, 11, '#9ab', 'right', FONT_M); }
  },
};

// ---------------- the host's games ----------------
class NetRoam extends Roam3 {
  enter() { super.enter(); this.net = 'host'; NETPLAY.netInit.call(this); this.banner('ROOM ' + NET.code + ' — FRIENDS CAN JOIN ANY TIME', '#7ff', 3); }
  update(rdt) { NETPLAY.chatKeys.call(this); super.update(rdt); }
  quit() { NET.endGame(); }
  pauseOpts() { const o = super.pauseOpts(); o[o.length - 1] = ['END GAME (BACK TO LOBBY)', () => NET.endGame()]; return o; }
}
class NetFight extends Fight3 {
  constructor(stage, o) { super(stage); this.o = o || {}; }
  enter() { super.enter(); this.net = 'host'; this.arrowCam = !!(this.me && this.me.team === 'kaiju'); this.hint = 1; NETPLAY.netInit.call(this); }
  update(rdt) { NETPLAY.chatKeys.call(this); super.update(rdt); }
  pauseOpts() { return [['RESUME', () => { this.paused = false; }], [() => this.hint ? 'HIDE CONTROLS' : 'SHOW CONTROLS', () => { this.hint = this.hint ? 0 : 1; }], ['END MATCH (BACK TO LOBBY)', () => NET.endGame()]]; }
  updateOutro(rdt) { // the match is over: show who won, then everyone returns to the lobby
    this.outT += rdt;
    if (this.phase === 'won' && this.outT > 1.8) for (const m of this.mechs) if (m.state !== 'win' && m.state !== 'ko' && !m.gone) m.set('win');
    if (this.outT > 8 && !this.ended) { this.ended = true; NET.endGame(); }
  }
  afterWin() { }
}

// ---------------- friends' screens: the same game, driven by the host's messages ----------------
const NETVIEW = {
  viewInit() {
    this.net = 'client'; World.noAuto = true; this.lastSnapN = -1; this.pm = new Map(); this.hm = new Map(); this.wm = new Map(); this.dm = new Map(); this.mm = new Map(); this.im = new Map();
    for (const M of this.mechs) { M.mirror = true; M.ctl = null; }
    for (const K of this.kaijus) { K.mirror = true; }
    NETPLAY.netInit.call(this);
  },
  viewUpdate(rdt) {
    NETPLAY.chatKeys.call(this);
    if (this.paused) this.updateOptsMenu(); else if (hit('pause') && !this.chatting) this.openPause();
    if (hit3('view') && !this.chatting && !this.paused) viewKey(this);
    if (this.photo) { this.updatePhoto(rdt); World.update(rdt * 0.25); return; }
    if (this.roam && Input.mouse.click && !this.paused && !MouseLook.on && !Input.touchMode && !this.chatting) wantMouseLook();
    while (NET.snaps.length) this.netApply(NET.snaps.shift());
    World.update(rdt);
    for (const b of this.banners) b.life -= rdt; this.banners = this.banners.filter(b => b.life > 0);
    this.updateRadio(rdt); Cam.update(rdt, Cam.x, 1);
    const dt = rdt * (this.slow || 1);
    updateP3(dt);
    for (const p of this.pops) { p.life -= dt; p.y += 70 * dt; } this.pops = this.pops.filter(p => p.life > 0);
    if (this.ult) this.ult.t += dt;
    // glide every robot and monster toward where the host says it is
    const k = 1 - Math.exp(-15 * rdt), kp = 1 - Math.exp(-22 * rdt);
    for (const M of this.mechs) { if (M._tx === undefined) continue; M.x += (M._tx - M.x) * k; M.y += (M._ty - M.y) * k; M.z += (M._tz - M.z) * k; M.yaw += wrapA(M._tyaw - M.yaw) * k; M.legYaw += (M._tleg - M.legYaw) * k; if (M._tpose) POSE_KEYS.forEach((key, i) => { M.pose[key] += (M._tpose[i] - M.pose[key]) * kp; }); M.flashT -= rdt; M.st += dt; }
    for (const K of this.kaijus) { if (K._tx === undefined) continue; K.x += (K._tx - K.x) * k; K.y += (K._ty - K.y) * k; K.z += (K._tz - K.z) * k; K.yaw += wrapA(K._tyaw - K.yaw) * k; K.pitch += ((K._tpitch || 0) - (K.pitch || 0)) * k; if (K._ta) for (const key in K._ta) K.a[key] = K.a[key] === undefined ? K._ta[key] : K.a[key] + (K._ta[key] - K.a[key]) * kp; K.flash -= rdt; K.st += dt; }
    for (const p of this.projs) if (p.kind !== 'lance' && !(p.delay > 0)) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.spin) p.rot += p.spin * dt; } else if (p.delay > 0) p.delay -= dt;
    for (const h of this.hazards) { h.t += dt; if (h.fired) h.ft += dt; }
    for (const w of this.waves) { if (w.delay > 0) w.delay -= dt; else w.r += (w.spd || 640) * dt; }
    for (const d of this.decals) d.t += dt; for (const m of this.marks) m.t += dt;
    if (this.cityAnim) this.cityAnim(dt);
    if (this.roam && Input.pressed.has('KeyT') && !this.chatting && !this.paused) this.banner('ONLY THE HOST CAN CHANGE THE TIME OF DAY', '#9ab', 1.2);
    this.kaiju = this.focusK ? this.focusK() : this.kaiju;
    this.updateCamYaw(rdt);
  },
  addMirrorMech(r) { // a robot we have not seen yet (someone joined, or the city's defense force)
    const id = MECHS[r[1]] ? r[1] : 'aegis', M = new Mech3(id, {}), ro = NET.roster.find(x => x.seat === r[0]);
    M.seat = r[0]; M.mirror = true; M.isLocal = r[0] === NET.mySeat; M.name = r[20] || (ro && ro.name) || 'PILOT'; if (ro && ro.cols) M.cols = ro.cols; M.x = r[2]; M.y = r[3]; M.z = r[4]; M.yaw = r[5];
    this.mechs.push(M); if (M.isLocal) { this.mech = M; this.me = M; } return M;
  },
  addMirrorKaiju(r) {
    const def = BOSSES.find(b => b.id === r[1]) || BOSSES[0], K = new Kaiju3(def, r[2] >= 0 ? PK_DIFF : DIFF.pilot);
    K.nid = r[0]; K.seat = r[2]; K.player = r[2] >= 0; K.mirror = true; K.isLocal = r[2] === NET.mySeat; K.pilot = r[24] || def.name; K.x = r[3]; K.y = r[4]; K.z = r[5]; K.yaw = r[6]; K.state = r[8];
    if (K.isLocal) { K.ctl = LocalCtl; this.me = K; this.mech = null; }
    this.kaijus.push(K); return K;
  },
  netRoster(roster) { for (const r of roster) { const M = this.mechs.find(m => m.seat === r.seat); if (M) { M.name = r.name; if (r.cols) M.cols = r.cols; } const K = this.kaijus.find(k => k.seat === r.seat); if (K) K.pilot = r.name; } },
  netApply(S) {
    if (S.n <= this.lastSnapN) return; this.lastSnapN = S.n;
    this.phase = S.ph; this.it = S.it; this.outT = S.ot; this.koT = S.ko; this.slow = S.sl; this.time = S.ti; World.flash = Math.max(World.flash, S.wf);
    if (S.env && S.env !== World.envName) { World.init(S.env); if (R3 && R3.on) R3.setEnv(S.env); this.env = S.env; }
    // robots
    const seenM = new Set();
    for (const r of S.m) {
      let M = this.mechs.find(m => m.seat === r[0]); if (!M) M = this.addMirrorMech(r); seenM.add(M); M.gone = false;
      if (M.id !== r[1] && MECHS[r[1]]) { M.id = r[1]; M.d = MECHS[r[1]]; }
      const first = M._tx === undefined; M._tx = r[2]; M._ty = r[3]; M._tz = r[4]; M._tyaw = r[5]; M._tleg = r[6]; M._tpose = r[17];
      if (first || Math.hypot(M.x - r[2], M.z - r[4]) > 900) { M.x = r[2]; M.y = r[3]; M.z = r[4]; M.yaw = r[5]; }
      if (M.state !== r[7]) { M.state = r[7]; M.st = r[8]; } M.hp = r[9]; M.maxHp = r[10]; M.energy = r[11]; M.sync = r[12]; if (r[13]) M.flashT = 0.06;
      M.held = r[14] ? this.heldItem(M, r[14][0], r[14][1]) : null; M.chain = r[15]; M.chainT = r[16]; M.ai = !!r[19]; M.emote = r[21] || null; M.flowT = r[22] || 0;
      if (M.isLocal && M.state !== M._lastSt) { if (M.state === 'dash' && R3) R3.punch(0.12, 7); M._lastSt = M.state; } // our own dash on a friend's screen
      M.mlockNid = r[18];
    }
    for (const M of this.mechs) if (!seenM.has(M)) M.gone = true;
    // monsters
    const seenK = new Set();
    for (const r of S.k) {
      let K = this.kaijus.find(k => k.nid === r[0]); if (!K) K = this.addMirrorKaiju(r); seenK.add(K); K.gone = false;
      const first = K._tx === undefined; K._tx = r[3]; K._ty = r[4]; K._tz = r[5]; K._tyaw = r[6]; K._tpitch = r[7]; K._ta = r[21];
      if (first || Math.hypot(K.x - r[3], K.z - r[5]) > 1200) { K.x = r[3]; K.y = r[4]; K.z = r[5]; K.yaw = r[6]; Object.assign(K.a, r[21]); }
      if (K.state !== r[8]) { K.state = r[8]; K.st = r[9]; } K.hp = r[10]; K.maxHp = r[11]; K.phase = r[12]; K.tele = r[13]; K.teleCol = r[14]; K.warn = r[15] || null; if (r[16]) K.flash = 0.07;
      K.rage = r[17]; K.guard = !!r[18]; K.lockOn = !!r[19]; K.tgtSeat = r[20]; K.mem.shell = !!(r[23] & 1); K.mem.exposed = !!(r[23] & 2); K.pilot = r[24] || K.pilot; K.scale = r[25] || K.scale;
      if (r[22]) { PK_BTN.forEach(([b], i) => { const mv = K.pkMove(b); if (mv) K.cool[mv.id] = r[22][i]; }); K.cool.lunge = r[22][PK_BTN.length] || 0; }
    }
    for (const K of this.kaijus) if (!seenK.has(K)) K.gone = true;
    for (const M of this.mechs) M.mlock = M.mlockNid ? this.kaijus.find(k => k.nid === M.mlockNid) || null : null;
    for (const K of this.kaijus) K.tgt = K.tgtSeat >= 0 ? this.mechs.find(m => m.seat === K.tgtSeat) || null : null;
    // projectiles, hazards, shockwaves, warning zones
    this.projs = this.syncList(this.pm, S.p, (r, p) => {
      Object.assign(p, { kind: r[1], x: r[2], y: r[3], z: r[4], vx: r[5], vy: r[6], vz: r[7], col: r[8], r: r[9], life: r[10], delay: r[11], own: r[12] ? 'mech' : 'kaiju' });
      const e = r[13]; if (p.kind === 'lance' && e) Object.assign(p, { x0: e[0], y0: e[1], z0: e[2], dx: e[3], dy: e[4], dz: e[5], len: e[6], w: e[7] || 1 }); else if (p.kind === 'thrown' && e) { if (!p.item || p.item.kind !== e[0]) p.item = makeItem(e[0], 0); p.rot = e[1]; p.yaw = e[2]; } else if (p.kind === 'crawler' && e) p.yaw = e[0];
    });
    this.hazards = this.syncList(this.hm, S.h, (r, h) => Object.assign(h, { kind: r[1], x: r[2], z: r[3], r: r[4], t: r[5], warn: r[6], fired: !!r[7], ft: r[8], col: r[9], fx: h.fx }));
    this.waves = this.syncList(this.wm, S.w, (r, w) => Object.assign(w, { x: r[1], z: r[2], r: r[3], w: r[4], rMax: r[5], dmg: r[6] ? 1 : 0, delay: r[7], col: r[8] }));
    this.decals = this.syncList(this.dm, S.d, (r, d) => { const a = r[1]; d.area = { s: a[0], x: a[1], z: a[2], r: a[3], r0: a[4], r1: a[5], ang: a[6], yaw: a[7], len: a[8], w: a[9] }; d.col = r[2]; d.t = r[3]; d.dur = r[4]; d.life = r[5]; });
    this.marks = this.syncList(this.mm, S.mk, (r, m) => Object.assign(m, { x: r[1], z: r[2], r: r[3], col: r[4], t: r[5], life: r[6] }));
    this.beam3 = S.b ? { x: S.b[0], y: S.b[1], z: S.b[2], yaw: S.b[3], len: S.b[4], w: S.b[5] } : null;
    this.items = this.syncList(this.im, S.i, (r, it) => { if (!it.kind) Object.assign(it, makeItem3(r[1], r[2], r[4], r[5])); Object.assign(it, { x: r[2], y: r[3], z: r[4], yaw: r[5], state: r[6], ph: r[7] }); });
    if (S.hl) { const it = this.im.get(S.hl[4]); this.supply.heli = it ? { x: S.hl[0], y: S.hl[1], z: S.hl[2], yaw: S.hl[3], item: it, phase: S.hl[5] } : null; } else if (this.supply) this.supply.heli = null;
    this.pods = S.pd ? S.pd.map(p => ({ x: p[0], y: p[1], z: p[2] })) : null;
    if (S.u) { const M = this.mechs.find(m => m.seat === S.u[0]), K = this.kaijus.find(k => k.nid === S.u[1]); this.ult = M ? { M, K: K || null, t: S.u[2], side: S.u[3] } : null; } else this.ult = null;
    if (S.fn) { const M = this.mechs.find(m => m.seat === S.fn[0]), K = this.kaijus.find(k => k.nid === S.fn[1]); this.finisher = M && K ? { M, K } : null; } else this.finisher = null;
    this.abyss = S.ab ? { need: S.ab[0], got: S.ab[1], t: S.ab[2], max: S.ab[3] } : null;
    for (const r of S.pr) { const pr = this.props[r[0]]; if (pr) Object.assign(pr, { broken: !!r[1], fall: r[2], shake: r[3], hp: r[4], fdir: r[5] }); }
    if (S.bd && this.blds) for (const r of S.bd) { const b = this.blds[r[0]]; if (!b) continue; const st = NET_STATES_B[r[1]]; if (b.state !== st) { b.state = st; b.t = r[3]; } else if (Math.abs(b.t - r[3]) > 0.4) b.t = r[3]; b.dmg = r[2]; b.fdir = r[4]; b.shake = r[5]; b.netDirty = true; }
    if (S.sm !== undefined) { this.smashed = S.sm; this.wanted = S.wn; }
    for (const e of S.e) try { this.netEvent(e); } catch (x) { }
  },
  syncList(map, rows, fill) { // keep the same object for the same thing from one message to the next (so 3D models are reused)
    const out = [], seen = new Set();
    for (const r of rows) { let o = map.get(r[0]); if (!o) { o = {}; map.set(r[0], o); } fill(r, o); out.push(o); seen.add(r[0]); }
    for (const k of [...map.keys()]) if (!seen.has(k)) map.delete(k);
    return out;
  },
  heldItem(M, kind, dur) { if (!M._held || M._held.kind !== kind) M._held = makeItem(kind, 0); M._held.dur = dur; return M._held; },
  netEvent(e) {
    switch (e[0]) {
      case 'f': if (FX3[e[1]]) FX3[e[1]](...e.slice(2).map(v => v === null ? undefined : v)); break;
      case 's': Sound.play(e[1], e[2] === null ? undefined : e[2], e[3] === null ? undefined : e[3]); break;
      case 'c': Cam.shake(e[1] * 0.6); break;
      case 'b': this.banner(e[1], e[2], e[3], e[4] === null ? undefined : e[4]); break;
      case 'p': this.popup(e[1], e[2], e[3], e[4], e[5], e[6]); break;
      case 'r': this.radio(e[1], e[2] >= 0 ? { seat: e[2] } : null); break;
      case 'm': Music.play(e[1]); break;
      case 'l': World.lightning(); break;
      case 'x': if (typeof e[3] === 'number' && e[3] !== NET.mySeat) break; if (typeof CFX !== 'undefined' && CFX[e[1]]) { try { CFX[e[1]](...JSON.parse(e[2])); } catch (er) { } } break; // e[3]: meant for one seat only (CFX.forSeat)
    }
  },
};
class NetRoamView extends Roam3 {
  enter() { super.enter(); NETVIEW.viewInit.call(this); }
  update(rdt) { NETVIEW.viewUpdate.call(this, rdt); }
  cityAnim(dt) { // falling and rebuilding towers, animated on this computer from what the host reports
    const set = this.W3.set;
    for (const b of this.blds) {
      if (b.state === 'up') { if (b.netDirty || b.shake > 0.01) { b.netDirty = false; set.write(b, 0, b.shake > 0.01 ? Math.sin(World.t * 55 + b.x) * 0.012 * b.shake : 0, 0, 1); b.shake = Math.max(0, (b.shake || 0) - dt * 2.5); } continue; }
      b.t += dt;
      if (b.state === 'fall') { const u = Math.min(1, b.t / 2.6); set.write(b, b.h * 0.72 * easeIn(u), 0.3 * easeIn(u), b.fdir, 1 - 0.25 * u); if (chance(dt * 18)) FX3.smoke(b.x + rand(-b.w, b.w) * 0.5, rand(40, b.h * (1 - u * 0.7)), b.z + rand(-b.d, b.d) * 0.5, 2, 'rgba(120,118,112,0.5)', 1.6); }
      else if (b.state === 'rubble') { if (b.netDirty) { b.netDirty = false; set.write(b, 0, 0, 0, Math.min(1, 46 / b.h)); } }
      else if (b.state === 'rise') { const u = Math.min(1, b.t / 6); set.write(b, 0, 0, 0, lerp(Math.min(1, 46 / b.h), 1, easeOut(u))); }
    }
    set.flush(); set.blink(World.t);
  }
  pauseOpts() { return [['RESUME', () => { this.paused = false; }], ['PHOTO MODE', () => { this.paused = false; this.startPhoto(); }], [() => this.hint ? 'HIDE CONTROLS' : 'SHOW CONTROLS', () => { this.hint = this.hint ? 0 : 1; }], ['LEAVE GAME', () => { NET.leave(); setScene(new OnlineScene()); }]]; }
  spawnPlayer(r, i) { super.spawnPlayer(r, i); const E = this.mechs.concat(this.kaijus).find(e => e.seat === r.seat); if (E) { E.mirror = true; if (E.team === 'mech') E.ctl = null; } }
}
class NetFightView extends Fight3 {
  constructor(stage, o) { super(stage); this.o = o || {}; }
  enter() { super.enter(); this.arrowCam = !!(this.me && this.me.team === 'kaiju'); this.hint = 1; NETVIEW.viewInit.call(this); }
  update(rdt) { NETVIEW.viewUpdate.call(this, rdt); }
  pauseOpts() { return [['RESUME', () => { this.paused = false; }], [() => this.hint ? 'HIDE CONTROLS' : 'SHOW CONTROLS', () => { this.hint = this.hint ? 0 : 1; }], ['LEAVE GAME', () => { NET.leave(); setScene(new OnlineScene()); }]]; }
}
for (const C of [NetRoamView, NetFightView]) for (const k of ['addMirrorMech', 'addMirrorKaiju', 'netRoster', 'netApply', 'syncList', 'heldItem', 'netEvent']) C.prototype[k] = NETVIEW[k];

// ---------------- keep the host's game running when its browser tab is hidden ----------------
(function () {
  let tick = null;
  try { tick = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},16)'], { type: 'text/javascript' }))); }
  catch (e) { tick = { set onmessage(fn) { setInterval(fn, 16); } }; }
  tick.onmessage = () => { if (NET.active && (document.hidden || performance.now() - lastFrameT > 120)) { try { advance(performance.now()); } catch (e) { reportError(e); } } }; // the browser stopped drawing us (hidden / throttled tab): keep the game going
})();
