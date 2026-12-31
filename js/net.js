'use strict';
/* 雙人連線：兩台裝置直接對連（WebRTC）。免費公共配對服務 PeerJS 只負責幫兩邊找到彼此，之後遊戲資料不經過它。沒有轉接站，所以兩邊網路都擋直連時會連不上。
   同步方式＝鎖步：只傳按鍵，兩邊用同一組亂數、同一套數學各自計算，結果就會一模一樣；定期核對，不一致時以房主的狀態為準。 */
const NET = (() => {
  const N = { on: false, link: false, wide: false, host: false, h: {}, tap: {}, stat: { stall: 0, sync: 0 } }, BITS = ['l', 'r', 'u', 'd', 'fire', 'jump', 'nade'];
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const cfg = { url: 'wss://0.peerjs.com/peerjs', lag: 0, loss: 0 }, VER = 1, PRE = 'divingcat-v1-';
  let ws, pc, fast, sure, room = '', my = '', other = '', beat, watch, iceQ = [], picks = [-1, -1], ready = [0, 0], epoch = 0, cfgS = null, seed = 1, dsel0 = null, lostT = 0, gone = false, retry;
  // 鎖步
  let f = 0, buf = [], sent = 0, acked = 0, delay = 4, rtt = 80, cmdQ = [], acc = 0, last = 0, lastRx = 0, lead = 0, stall = 0, okT = 0, sums = {}, snapF = -1, warm = 0;

  /* ── 兩邊要算出一樣的結果：自備亂數與三角函數（各家瀏覽器內建的會差在最後一位） ── */
  const nat = {}, KM = ['random', 'sin', 'cos', 'atan2', 'hypot'], TAU = 6.283185307179586, HP = 1.5707963267948966;
  const sin0 = x => { x -= Math.floor(x / TAU + .5) * TAU; if (x > HP) x = Math.PI - x; else if (x < -HP) x = -Math.PI - x; const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156)))))); };
  const at = z => { if (z > .4142135623730951) return .7853981633974483 + at((z - 1) / (z + 1)); if (z < -.4142135623730951) return -at(-z); const q = z * z; let s = 0; for (let k = 21; k > 0; k -= 2) s = 1 / k - q * s; return z * s; };
  const det = { random: () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, sin: sin0, cos: x => sin0(x + HP),
    atan2: (y, x) => { if (x === 0 && y === 0) return 0; const a = Math.abs(x) >= Math.abs(y) ? at(Math.abs(y / x)) : HP - at(Math.abs(x / y)), b = x < 0 ? Math.PI - a : a; return y < 0 ? -b : b; }, hypot: (a, b) => Math.sqrt(a * a + b * b) };
  for (const k of KM) nat[k] = Math[k];
  const same = fn => { for (const k of KM) Math[k] = det[k]; try { return fn(); } finally { for (const k of KM) Math[k] = nat[k]; } };

  /* ── 配對 ── */
  const say = (t, bad) => { $('nmsg').textContent = t; $('nmsg').classList.toggle('bad', !!bad); };
  const step = s => { for (const k of ['n0', 'n1', 'n2']) $(k).hidden = k !== s; };
  function open(code) {
    drop(); if (!Art.ok || !window.RTCPeerConnection || !window.WebSocket) { show('net'); step('n0'); return say('這台裝置的瀏覽器或網路不支援連線遊玩，請換 Chrome 或 Safari 再試。', 1); }
    show('net'); step('n0'); say('兩個人各用一台手機或電腦，一人開房間，另一人輸入房號。'); if (code) { $('ncode').value = code; join(code); }
  }
  let cid = ''; const plain = d => ({ type: d.type, sdp: d.sdp }), sig = (type, payload) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, payload: Object.assign({ type: 'data', connectionId: cid }, payload), dst: other })); };
  function dial(id, ready) {
    my = id; const w = ws = new WebSocket(`${cfg.url}?key=peerjs&id=${id}&token=${Math.random().toString(36).slice(2)}&version=1.5.4`); let open = 0;
    clearTimeout(watch); watch = setTimeout(() => { if (!open && ws === w) fail('連不上配對服務，請檢查網路後再試。'); }, 25000);
    w.onmessage = e => {
      if (ws !== w) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { open = 1; clearTimeout(watch); clearInterval(beat); beat = setInterval(() => w.readyState === 1 && w.send('{"type":"HEARTBEAT"}'), 5000); ready(); }
      else if (m.type === 'ID-TAKEN') { if (room && N.host) create(); else fail('配對失敗，請再試一次。'); }
      else if (m.type === 'EXPIRE') { if (!N.link && !N.host) fail('找不到這個房間。請確認房號，並請朋友把房間畫面開著。'); }
      else if (m.type === 'OFFER' && N.host && !N.link) { const q = m.payload; if (!q || !q.sdp || !q.metadata || q.metadata.v !== VER) return; other = m.src; cid = q.connectionId; if (pc) pc.close(); say('朋友來了，連線中…'); answer(q.sdp).catch(() => fail('連線失敗，請再試一次。')); }
      else if (m.type === 'ANSWER' && m.src === other && pc) pc.setRemoteDescription(m.payload.sdp).then(flush).catch(() => fail('連線失敗，請再試一次。'));
      else if (m.type === 'CANDIDATE' && m.src === other && m.payload && pc) { if (pc.remoteDescription) pc.addIceCandidate(m.payload.candidate).catch(() => {}); else iceQ.push(m.payload.candidate); }
    };
    w.onclose = w.onerror = () => { if (ws !== w) return; clearInterval(beat); if (!N.link) { if (open && N.host) { ws = null; retry = setTimeout(() => { if (M === 'net' && N.host && !N.link) dial(PRE + room, ready); }, 1500); } else fail('連不上配對服務，請檢查網路後再試。'); } };
  }
  const flush = () => { for (const c of iceQ.splice(0)) pc.addIceCandidate(c).catch(() => {}); };
  function create() {
    drop(); N.host = true; room = String(1000 + Math.random() * 9000 | 0); step('n1'); $('nroom').textContent = '····'; say('建立房間中…');
    dial(PRE + room, () => { $('nroom').textContent = room; say('把房號或連結傳給朋友，等對方加入。這個畫面請保持開著。'); });
  }
  function join(code) {
    code = String(code || '').replace(/[０-９]/g, c => c.charCodeAt(0) - 65296).replace(/\D/g, ''); if (code.length !== 4) return say('房號是四個數字。', 1);
    drop(); N.host = false; room = code; other = PRE + code; step('n2'); say(`尋找房間 ${code}…`);
    dial(PRE + 'g' + Math.random().toString(36).slice(2, 12), async () => {
      peer(); hook(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); hook(pc.createDataChannel('sure'));
      try { await pc.setLocalDescription(await pc.createOffer()); cid = 'dc_' + Math.random().toString(36).slice(2, 12); sig('OFFER', { sdp: plain(pc.localDescription), metadata: { v: VER }, label: cid, reliable: true, serialization: 'binary' }); } catch { fail('連線失敗，請再試一次。'); }
      watch = setTimeout(() => { if (!N.link) fail('兩邊的網路擋住了直接連線。請兩個人連同一個 Wi-Fi，或其中一人改用手機開熱點再試。'); }, 25000);
    });
  }
  async function answer(sdp) { peer(); pc.ondatachannel = e => hook(e.channel); await pc.setRemoteDescription(sdp); flush(); await pc.setLocalDescription(await pc.createAnswer()); sig('ANSWER', { sdp: plain(pc.localDescription) }); }
  function peer() {
    iceQ = []; const p = pc = new RTCPeerConnection(Object.assign({}, ICE));
    p.onicecandidate = e => { if (e.candidate && pc === p) sig('CANDIDATE', { candidate: e.candidate.toJSON() }); };
    p.onconnectionstatechange = () => { if (pc === p && N.link && p.connectionState === 'failed') lost(); };
  }
  function hook(ch) {
    ch.binaryType = 'arraybuffer'; if (ch.label === 'fast') fast = ch; else sure = ch; const rx = ch.label === 'fast' ? onFast : e => onSure(JSON.parse(e.data));
    ch.onmessage = e => { if (ch !== fast && ch !== sure) return; if (cfg.lag) { if (ch === fast && Math.random() < cfg.loss) return; setTimeout(() => rx(e), cfg.lag * (ch === fast ? .7 + Math.random() * .6 : 1)); } else rx(e); };
    ch.onopen = () => { if (fast && sure && fast.readyState === 'open' && sure.readyState === 'open') linked(); }; ch.onclose = () => { if (ch === sure && N.link) lost(); };
  }
  const tell = m => { if (sure && sure.readyState === 'open') sure.send(JSON.stringify(m)); };
  function linked() {
    if (N.link) return; clearTimeout(watch); clearInterval(beat); N.link = N.wide = true; gone = false; ME = N.host ? 0 : 1; picks = [-1, -1]; lastRx = performance.now(); if (ws) { const w = ws; ws = null; w.close(); }
    clearInterval(beat); beat = setInterval(() => { tell({ t: 'ping', s: performance.now() }); if (N.link && performance.now() - lastRx > 15000) lost(); }, 1000);
    if (location.search) try { history.replaceState(null, '', location.pathname); } catch { /* 直接開檔案時不需要 */ } Snd.play('pick'); choose();
  }
  /* ── 選貓、選關 ── */
  function choose() {
    ready = [0, 0]; catTaken = picks[1 - ME]; if (picks[ME] < 0) return pickCat(c => { if (picks[ME] >= 0 || picks[1 - ME] === c) return; picks[ME] = c; tell({ t: 'cat', c }); drawCards(c + 1); $('ctitle').textContent = '等朋友選好貓…'; both(); }, '連線成功！選一隻貓，兩人要選不同隻');
  }
  function both() {
    if (picks[0] < 0 || picks[1] < 0) return; if (picks[0] === picks[1]) { if (N.host) return; picks[1] = -1; catTaken = picks[0]; pop('朋友先選了這隻'); return choose(); }
    PARTY = picks.slice(); catDone = null; const go = () => { localStorage.setItem('dc_story3', '1'); showMap(); }; if (localStorage.getItem('dc_story3')) return showMap(); // 沒看過劇情的那一邊先看
    reset(); show('load'); $('lname').textContent = ''; loadStory(PARTY).then(() => { if (M !== 'load' || N.on) return; show('story'); SKIP = go; talk(OPENING(PARTY), go); });
  }
  N.waitMap = () => { show('net'); step('n2'); say('連線中！等房主選海域…'); Snd.music('title'); };
  N.stage = (n, k) => { if (!N.host || !N.link) return; const s = { t: 'stage', n, d: dsel, seed: Math.random() * 1e9 | 0, ep: ++epoch, keep: k ? carry1 : null }; tell(s); enter(s); };
  let carry1 = null, holdStart = null; N.finish = k => { carry1 = k; tell({ t: 'fin', ep: cfgS.ep }); N.on = false; use(ME); N.h = {}; };
  function enter(s) { if (dsel0 === null) dsel0 = dsel; TALK = null; SKIP = null; $('talk').hidden = true; cfgS = s; N.on = false; dsel = s.d; holdStart = null; goStage(s.n, s.keep); }
  N.ready = () => { $('lname').textContent = '等朋友載入…'; holdStart = cfgS.ep; tell({ t: 'ready', ep: cfgS.ep }); if (ready[1] === cfgS.ep) start(); };
  function start() {
    f = 0; buf = [[], []]; cmdQ = []; sums = {}; acc = 0; stall = okT = 0; snapF = -1; lead = 0; N.h = {}; N.tap = {}; delay = Math.max(2, Math.min(12, Math.ceil(rtt / 2 / 16.7) + 2)); sent = delay; for (let i = 0; i < delay; i++) buf[ME][i] = 0; acked = 0; warm = 90; seed = cfgS.seed; T = 0; tipSeen = {}; N.on = true; holdStart = null; same(begin); last = performance.now(); lastRx = last;
    if (early.length) { const q = early; early = []; q.forEach(onFast); }
  }
  let early = [];
  /* ── 收發 ── */
  function onSure(m) {
    lastRx = performance.now();
    if (m.t === 'ping') tell({ t: 'pong', s: m.s }); else if (m.t === 'pong') rtt += (Math.min(1000, performance.now() - m.s) - rtt) * .3;
    else if (m.t === 'cat') { picks[1 - ME] = m.c; catTaken = m.c; if (picks[ME] < 0) drawCards(); both(); }
    else if (m.t === 'stage' && !N.host) enter(m); else if (m.t === 'ready') { ready[1] = m.ep; if (holdStart === m.ep) start(); }
    else if (m.t === 'ck') { if (sums[m.f] !== undefined) check(m.f, m.h); else sums[m.f] = [m.h]; }
    else if (m.t === 'snap' && !N.host) snapIn.push(m); else if (m.t === 'bad' && N.host) wantSnap = 1; else if (m.t === 'fin') { if (N.on && cfgS && m.ep === cfgS.ep) setTimeout(() => { if (N.on && m.ep === cfgS.ep) { TALK = null; $('talk').hidden = true; use(0); results(); } }, 4000); } else if (m.t === 'bye') lost('朋友離開了房間');
  }
  // 封包：[場次, 我算到第幾格, 我收到對方幾格, 起始格, 按鍵…]
  function sendFast() { if (!fast || fast.readyState !== 'open' || fast.bufferedAmount > 20000) return; const a = Math.max(acked, sent - 60), n = sent - a, d = new Int32Array(4), k = new Uint16Array(n); d[0] = cfgS.ep; d[1] = f; d[2] = buf[1 - ME].length; d[3] = a; for (let i = 0; i < n; i++) k[i] = buf[ME][a + i]; const o = new Uint8Array(16 + n * 2); o.set(new Uint8Array(d.buffer), 0); o.set(new Uint8Array(k.buffer), 16); fast.send(o); }
  function onFast(e) {
    lastRx = performance.now(); const d = new Int32Array(e.data, 0, 4), k = new Uint16Array(e.data, 16); if (!N.on || !cfgS || d[0] !== cfgS.ep) { if (cfgS && d[0] === cfgS.ep && holdStart && early.length < 200) early.push(e); return; }
    const b = buf[1 - ME]; for (let i = 0; i < k.length; i++) { const q = d[3] + i; if (q === b.length) b.push(k[i]); } acked = Math.max(acked, d[2]); lead += ((f - d[1] - rtt / 2 / 16.7) - lead) * .05;
  }
  N.cmd = c => { if (cmdQ.length < 4) cmdQ.push(c); };
  function grab() { let v = 0; BITS.forEach((k, i) => { if (N.h[k] || N.tap[k]) v |= 1 << i; if (N.tap[k]) v |= 1 << i + 7; }); N.tap = {}; const c = cmdQ.shift(); return v & 0x1fff | (c ? c << 13 : 0); }
  function feed(i, v) {
    use(i); BITS.forEach((k, j) => { const on = v >> j & 1; if (on && (!K[k] || j < 6 && v >> j + 7 & 1)) { Kp[k] = 9; if (k === 'l' || k === 'r') lastH = k; } K[k] = on; });
    const c = v >> 13; if (c === 1) { if (TALK) talkNext(); } else if (c === 2) doPause(); else if (c === 3) { if (M === 'pause') show('play'); } else if (c === 4) doCont();
  }
  const sum = () => { let h = seed | 0; const m = v => { h = Math.imul(h ^ (v * 4096 | 0), 16777619); }; for (const p of PS) { m(p.x); m(p.y); m(p.hp); m(p.lives); m(p.am); } m(cam.x); m(score); m(EN.length); for (const e of EN) { m(e.x); m(e.y); m(e.hp); } m(BU.length); m(EB.length); m(IT.length); if (BS) { m(BS.x); m(BS.hp); } return h; };
  function check(q, h) { const a = sums[q]; if (Array.isArray(a)) { delete sums[q]; if (a[0] !== h) bad(); } else { sums[q] = undefined; delete sums[q]; if (a !== h) bad(); } }
  function bad() { if (f < snapF + 90) return; snapF = f; N.stat.sync++; N.host ? wantSnap = 1 : tell({ t: 'bad' }); }
  let wantSnap = 0, snapIn = [];
  /* 每次畫面更新：能算幾格就算幾格 */
  N.run = () => {
    const now = performance.now(), dt = Math.min(250, now - last); last = now; acc += dt * (lead > 1.2 ? .94 : 1); let n = 0; const o = buf[1 - ME];
    while (acc >= 16.6 && n < 6) {
      while (sent <= f + delay) buf[ME][sent++] = grab();
      if (o.length <= f) { stall++; okT = 0; N.stat.stall++; if (stall > 2 && warm <= 0 && delay < 14) { delay++; warm = 40; } acc = Math.min(acc, 34); break; }
      stall = 0; if (++okT > 900 && delay > 2 && delay > Math.ceil(rtt / 2 / 16.7) + 2) { delay--; okT = 0; } if (warm > 0) warm--;
      acc -= 1000 / 60; n++; same(tick); if (!N.on) break;
    }
    if (N.on) sendFast(); const w = N.on && (now - lastRx > 900 || stall > 45); if ($('wait').hidden === w) $('wait').hidden = !w; if (N.on && now - lastRx > 12000) lost(); return true;
  };
  function tick() {
    if (snapIn.length && snapIn[0].f <= f) { const s = snapIn.pop(), to = f; snapIn = []; unpack(s); sums = {}; f = s.f; while (f < to && N.on) one(); if (!N.on) return; }
    if (wantSnap && N.host && !TALK && M === 'play') { wantSnap = 0; tell(pack()); clean(); }
    one();
  }
  function one() {
    const a = buf[0][f], b = buf[1][f]; f++; feed(0, a); feed(1, b); use(0); step2(); if (!N.on) return; use(0);
    if (f % 60 === 0) { const h = sum(); tell({ t: 'ck', f, h }); const q = sums[f]; if (q !== undefined) { sums[f] = h; if (q[0] !== h) bad(); delete sums[f]; } else sums[f] = h; for (const k in sums) if (k < f - 1200) delete sums[k]; }
  }
  const step2 = () => window.STEP();
  /* ── 不一致時：房主把整個遊戲狀態送過去 ── */
  const VAR = { seed: [() => seed, v => seed = v], T: [() => T, v => T = v], score: [() => score, v => score = v], stop: [() => stop, v => stop = v], going: [() => going, v => going = v], endT: [() => endT, v => endT = v], fishT: [() => fishT, v => fishT = v], spawnI: [() => spawnI, v => spawnI = v], lockI: [() => lockI, v => lockI = v], cam: [() => cam, v => cam = v], EN: [() => EN, v => EN = v], BU: [() => BU, v => BU = v], EB: [() => EB, v => EB = v], GR_: [() => GR_, v => GR_ = v], IT: [() => IT, v => IT = v], PO: [() => PO, v => PO = v], FI: [() => FI, v => FI = v], ambient: [() => ambient, v => ambient = v] };
  let sprN = null; const sprites = () => { if (sprN) return sprN; const m = new Map(), go = (o, p, d) => { if (!o || typeof o !== 'object' || o instanceof Element || m.has(o) || d > 5) return; m.set(o, p); for (const k in o) go(o[k], p.concat(k), d + 1); }; for (const k in S) go(S[k], [k], 0); return m; };
  function pack() {
    const L = [], id = new Map(), sp = sprites(), enc = v => { if (typeof v === 'function' || v instanceof Element) return { u: 1 }; if (!v || typeof v !== 'object') return Number.isFinite(v) || typeof v !== 'number' ? v : { x: String(v) }; if (sp.has(v)) return { s: sp.get(v) }; const li = LOCKS.indexOf(v); if (li >= 0) return { lk: li }; if (id.has(v)) return { r: id.get(v) }; const n = L.length; id.set(v, n); L.push(null); const o = Array.isArray(v) ? [] : {}; for (const k in v) { const q = enc(v[k]); if (!q || q.u !== 1 || typeof q !== 'object') o[k] = q; } L[n] = o; return { r: n }; };
    const g = {}; for (const k in VAR) g[k] = enc(VAR[k][0]()); use(0); TKS[0] = TK; use(1); TKS[1] = TK; use(0); g.PS = enc(PS); g.TKS = enc(TKS); g.KS = enc([KS[0], KS[1]].map((_, i) => { use(i); return K; })); g.KP = enc([0, 1].map(i => { use(i); return Kp; })); use(0); g.LK = enc(LK); g.BS = enc(BS); g.st = enc(st); return { t: 'snap', f, M, g, L };
  }
  function clean() { FX = []; PT = []; shake = flash = 0; }
  function unpack(s) {
    const D0 = s.L.map(o => Array.isArray(o) ? [] : {}), kind = s.g.LK && s.L[s.g.LK.r] && s.L[s.g.LK.r].l, B = s.g.BS && s.g.BS.r;
    const dec = v => { if (!v || typeof v !== 'object') return v; if (v.x) return Number(v.x); if (v.s) return v.s.reduce((o, k) => o && o[k], S); if (v.lk !== undefined) return LOCKS[v.lk]; return D0[v.r]; };
    if (B !== undefined && B !== null) { if (!BS) { const l = kind && LOCKS[kind.lk]; if (l && l.boss) BS = l.boss === 'hermit' ? mkHermit() : l.boss === 'dragon' ? mkDragon() : mkBoss(l.boss); } if (BS) D0[B] = BS; } else BS = null;
    D0[s.g.st.r] = st; s.L.forEach((o, i) => { for (const k in o) D0[i][k] = dec(o[k]); }); for (const k in VAR) VAR[k][1](dec(s.g[k]));
    if (TALK) { TALK = null; $('talk').hidden = true; $('hud').style.opacity = 1; } if (M !== 'play') show('play'); PS = dec(s.g.PS); TKS = dec(s.g.TKS); KS = dec(s.g.KS); KPS = dec(s.g.KP); pi = 0; P = PS[0]; TK = TKS[0]; K = KS[0]; Kp = KPS[0]; LK = dec(s.g.LK); clean(); hs = '';
  }
  /* ── 離開與斷線 ── */
  function drop() { const l = N.link; clearTimeout(watch); clearTimeout(retry); clearInterval(beat); N.on = N.link = false; const w = ws, p = pc, a = fast, b = sure; ws = pc = fast = sure = null; if (w) { w.onclose = w.onerror = null; w.close(); } for (const c of [a, b]) if (c) c.onclose = c.onmessage = null; if (p) setTimeout(() => p.close(), l ? 300 : 0); $('wait').hidden = true; catTaken = -1; early = []; snapIn = []; wantSnap = 0; if (dsel0 !== null) { dsel = dsel0; dsel0 = null; } }
  N.leave = () => { tell({ t: 'bye' }); drop(); N.wide = false; ME = 0; PARTY = [csel]; title(); };
  function fail(t) { drop(); N.wide = false; ME = 0; step('n0'); say(t, 1); }
  function lost(why) {
    if (!N.link) return; const was = N.on, dd = cfgS ? cfgS.d : dsel, mid = was && (M === 'play' || M === 'pause' || M === 'cont'); drop(); why = why || '跟朋友的連線中斷了';
    if (!mid) { N.wide = false; const me = ME; ME = 0; PARTY = [csel]; if (me < 0) return; if (TALK) { TALK = null; $('talk').hidden = true; } title(); pop(why); return; }
    dsel0 = dsel; dsel = dd; solo(); if (TALK) { TALK = null; $('talk').hidden = true; $('hud').style.opacity = 1; } show('pause'); panel(why, '可以自己繼續把這一關打完。', '自己繼續玩', () => { if (P.out || P.lives <= 0) { P.lives = 1; P.out = 0; respawn(); } show('play'); }, '回主選單', () => { N.wide = false; title(); });
  }
  // 變回單人：只留下自己的貓
  function solo() { use(ME); const p = P, tk = TK; PARTY = [p.cat]; p.i = 0; PS = [p]; TKS = [tk, null]; KS = [{}, {}]; KPS = [{}, {}]; pi = 0; P = p; TK = tk; K = KS[0]; Kp = {}; ME = 0; for (const b of BU) b.o = 0; for (const n of GR_) n.o = 0; for (const e of EN) e.tg = 0; hs = ''; }
  N.back = () => { if (dsel0 !== null && !N.link) { dsel = dsel0; dsel0 = null; } N.wide = false; };
  N.open = open; N.cfg = cfg; N.create = create; N.join = join; N.dbg = () => ({ f, delay, rtt, lead, stall, sent, acked, buf: buf.map(b => b.length), seed, room, rx: performance.now() - lastRx, sum: PS.length > 1 ? sum() : 0 }); N.same = same; N.det = det; N.wreck = () => { EN.forEach(e => e.x += 3); P.x += 5; };
  N.ui = () => {
    $('nmake').onclick = () => { Snd.play('ui'); create(); }; $('njoin').onclick = () => { Snd.play('ui'); join($('ncode').value); }; $('ncode').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') join($('ncode').value); };
    let tapT = 0; $('ncode').addEventListener('touchstart', e => { if (document.activeElement === e.target || e.timeStamp - tapT < 500) e.preventDefault(); tapT = e.timeStamp; }, { passive: false }); // 連點輸入框時 iPhone 不會放大
    $('nback').onclick = () => { Snd.play('ui'); N.leave(); }; $('nshare').onclick = async () => { const u = (location.protocol === 'file:' ? 'https://aa38aa38-oss.github.io/diving-cat/' : location.href.split(/[?#]/)[0]) + '?room=' + room, t = `一起玩《潛水貓：龍王覺醒》！房號 ${room}`; Snd.play('ui'); try { if (navigator.share && TOUCH) await navigator.share({ title: '潛水貓', text: t, url: u }); else { await navigator.clipboard.writeText(t + ' ' + u); say('連結已複製，貼給朋友就可以了。'); } } catch (e) { if (e.name !== 'AbortError') say(u); } };
    const q = new URLSearchParams(location.search).get('room'); if (q) open(q);
  };
  addEventListener('pagehide', () => { if (N.link) tell({ t: 'bye' }); });
  return N;
})();
