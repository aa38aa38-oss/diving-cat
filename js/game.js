'use strict';
const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], sgn = v => v < 0 ? -1 : 1;
const PI = Math.PI;
let VW = 426, TOUCH = matchMedia('(pointer:coarse)').matches, OY = 0;

/* ───────── 難度：起點由玩家選，過程中依表現微調（rk 0~1） ───────── */
const DIFF = [
  { n: '簡單', hp: 5, lives: 5, rk: .1, lo: 0, hi: .4, hpMul: .75, inv: 130, t: '五格血、五條命，敵人出手慢' },
  { n: '普通', hp: 3, lives: 3, rk: .35, lo: .15, hi: .75, hpMul: 1, inv: 105, t: '三格血、三條命，打得越好敵人越兇' },
  { n: '困難', hp: 1, lives: 5, rk: .5, lo: .35, hi: .9, hpMul: 1, inv: 90, t: '一擊斃命、五條命，街機原味' },
];
let dsel = clamp(+(localStorage.getItem('dc_diff') ?? 1), 0, 2);
const WPN = { P: { n: '手槍', cd: 9, len: 17 }, H: { n: '重機槍', cd: 4, len: 25, am: 160 }, S: { n: '散彈槍', cd: 25, len: 23, am: 26 }, R: { n: '追蹤魚雷', cd: 21, len: 24, am: 26 }, L: { n: '電鰻雷射', cd: 2, len: 24, am: 220 } };
let M = 'title', T = 0, P, K = {}, Kp = {}, cam, EN, BU, EB, GR_, IT, FX, PT, PO, TK, LK, BS, st, spawnI, lockI, shake = 0, stop = 0, flash = 0, flashC = '#fff', score = 0, D = DIFF[1], tipSeen = {}, going = 0, endT = 0, ambient = [], FI = [], fishT = 0, cur = 0, carry = null;

/* ───────── 輸入：按鍵有緩衝，稍微早按也算 ───────── */
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyJ: 'fire', KeyZ: 'fire', KeyK: 'jump', KeyX: 'jump', Space: 'jump', KeyL: 'nade', KeyC: 'nade' };
/* ───────── 一到兩位玩家：P、K、TK 永遠指向「現在輪到的那隻貓」，use() 負責切換 ───────── */
let PS = [], KS = [{}, {}], KPS = [{}, {}], TKS = [null, null], LH = ['r', 'r'], pi = 0, ME = 0, PARTY = [0];
function use(i) { if (i === pi || !PS[i]) return; TKS[pi] = TK; KS[pi] = K; KPS[pi] = Kp; LH[pi] = lastH; pi = i; P = PS[i]; TK = TKS[i]; K = KS[i]; Kp = KPS[i]; lastH = LH[i]; }
function each(f, all) { if (PS.length < 2) return f(0); const o = pi; for (let i = 0; i < PS.length; i++) if (all || !PS[i].out) { use(i); f(i); } use(o); }
const duo = () => PS.length > 1, live2 = p => !p.out && !p.dead;
function nearP(x) { let b = -1, bd = 1e9; for (let i = 0; i < PS.length; i++) if (live2(PS[i])) { const d = Math.abs(PS[i].x - x); if (d < bd) { bd = d; b = i; } } return b; }
// 敵人挑最近的貓下手；已經盯上的那隻優先，才不會左右搖擺
function aimAt(o) { if (!duo()) return; const c = PS[o.tg]; let b = nearP(o.x); if (b < 0) b = PS[0].out ? 1 : 0; else if (c && live2(c) && Math.abs(c.x - o.x) < Math.abs(PS[b].x - o.x) + 50) b = o.tg; o.tg = b; use(b); }
function aimBoss(b) { if (!duo()) return; if (st.t % 260 === 0) b.tt = b.tt ? 0 : 1; const i = b.tt ? 1 : 0; use(live2(PS[i]) ? i : live2(PS[1 - i]) ? 1 - i : PS[0].out ? 1 : 0); }
let lastH = 'r'; const HK = () => NET.on ? NET.h : K, rel = k => { HK()[k] = 0; }, talkAct = () => NET.on ? NET.cmd(1) : talkNext();
function press(k) { if (NET.on) { NET.h[k] = 1; NET.tap[k] = 1; return; } if (!K[k]) { Kp[k] = 9; if (k === 'l' || k === 'r') lastH = k; } K[k] = 1; }
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) togglePause(); return; }
  if (e.code === 'KeyM') { muteBtn(); return; }
  const k = KEY[e.code]; if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (k) { e.preventDefault(); if (!e.repeat) press(k); }
  if (e.repeat) return;
  if (M === 'map' || M === 'cats') return mapKey(k); if (M === 'title' && (e.code === 'Enter' || k === 'fire' || k === 'jump')) startGame(); else if (TALK && (k === 'fire' || k === 'jump' || e.code === 'Enter')) talkAct();
});
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) rel(k); });
addEventListener('blur', () => { NET.h = {}; if (NET.on) return; K = {}; if (M === 'play') togglePause(true); });
$('stage').addEventListener('pointerup', () => { if (TALK) talkAct(); });
{ // 觸控：搖桿＋可滑動換鍵的按鈕
  const stk = $('stick'), knob = $('knob'), btn = $('btns'), bs = [...document.querySelectorAll('.b')]; let sid = null; const held = new Map();
  // 浮動搖桿：拇指按哪裡，中心就在哪裡；推超過範圍時中心跟著走，反方向一拉就有反應
  const zone = $('zone'), REACH = 40, DEG = 180 / PI; let ox = 0, oy = 0, rx = 0, ry = 0, tap = null;
  const mv = e => {
    if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 7) { [ox, oy] = tap; tap = null; } // 開始推了，就以按下的位置為中心
    let x = e.clientX - ox, y = e.clientY - oy, d = Math.hypot(x, y); if (d > REACH) { const q = 1 - REACH / d; ox += x * q; oy += y * q; x = e.clientX - ox; y = e.clientY - oy; d = REACH; }
    stk.style.transform = `translate(${ox - rx}px,${oy - ry}px)`; knob.style.transform = `translate(${x}px,${y}px)`;
    // 方向有「黏性」：進入和離開的角度不同，拇指微微抖動不會來回切換
    const H0 = HK(), was = H0.l || H0.r || H0.u || H0.d, on = d > (was ? 6 : 9), el = Math.atan2(Math.abs(y), Math.abs(x)) * DEG, set = (k, v) => v ? press(k) : rel(k);
    const H = on && el < (H0.l || H0.r ? 66 : 58), U = on && y < 0 && el > (H0.u ? 26 : 34), D = on && y > 0 && el > (H0.d ? 30 : 38); set('l', H && x < 0); set('r', H && x > 0); set('u', U); set('d', D);
  };
  const up = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = stk.style.transform = ''; for (const k of 'lrud') rel(k); if (TALK && e.type === 'pointerup') talkAct(); };
  zone.addEventListener('pointerdown', e => {
    if (sid !== null) return; sid = e.pointerId; zone.setPointerCapture(sid); stk.style.transform = ''; const r = stk.getBoundingClientRect(); rx = r.left + r.width / 2; ry = r.top + r.height / 2; ox = e.clientX; oy = e.clientY;
    const x = ox - rx, y = oy - ry, d = Math.hypot(x, y); if (Math.abs(x) > r.width * .28 && d < r.width * .56) { tap = [e.clientX, e.clientY]; ox -= Math.sign(x) * 24; } else tap = null; mv(e); // 直接點在搖桿左右邊緣＝立刻往那邊走
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, up);
  const hit = e => { let b = null, bd = 1.35; for (const q of bs) { const r = q.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; b = q; } } return b; };
  const upd = () => { const on = new Set(held.values()); for (const q of bs) { const v = on.has(q); q.classList.toggle('on', v); if (v) press(q.dataset.k); else rel(q.dataset.k); } };
  btn.addEventListener('pointerdown', e => { btn.setPointerCapture(e.pointerId); held.set(e.pointerId, hit(e)); upd(); }); btn.addEventListener('pointermove', e => { if (held.has(e.pointerId)) { const h = hit(e); if (h && h !== held.get(e.pointerId)) { held.set(e.pointerId, h); upd(); } } }); for (const n of ['pointerup', 'pointercancel']) btn.addEventListener(n, e => { held.delete(e.pointerId); upd(); });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !TOUCH) { TOUCH = true; fit(); } }, true);
}
/* ───────── 排版 ───────── */
function fit() {
  const root = document.documentElement, vw = root.clientWidth, vh = root.clientHeight, cs = getComputedStyle(root), sv = k => parseFloat(cs.getPropertyValue('--safe-' + k)) || 0, port = vh > vw * 1.05; let w = vw, h = vh, x = 0, y = 0;
  if (port) { y = sv('t') + 56; h = Math.min(vw * (NET.wide ? 240 / 426 : .8), vh - y - 200); if (NET.wide) { w = h * 426 / 240; x = (vw - w) / 2; } } else { const a = NET.wide ? 426 / 240 : clamp(w / h, 1.35, 2.25); if (w / h > a) { w = h * a; x = (vw - w) / 2; } else { h = w / a; y = (vh - h) / 2; } }
  const s = $('stage').style; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px';
  root.style.setProperty('--sb', y + h + 'px'); root.style.setProperty('--pt', y + h + Math.max(16, (vh - y - h - 190) / 2) + 'px');
  $('app').className = (port ? 'port' : 'land') + (TOUCH ? ' touch' : ''); OY = TOUCH && !port ? 24 : 8;
  const n = NET.wide ? 426 : clamp(Math.round(VH * w / h / 2) * 2, 300, 540); if (n !== VW || cv.width !== n * 2) { VW = n; if (P && !duo() && M === 'title') cam.max = LEVEL - VW; cv.width = VW * 2; cv.height = VH * 2; g.setTransform(2, 0, 0, 2, 0, 0); buildSky(VW); mkLogo(); }
  $('pad').hidden = !(TOUCH && (M === 'play' || M === 'pause'));
}
/* ───────── 訊息 ───────── */
let popT; const popMe = t => pi === ME && pop(t); function pop(t) { const e = $('pop'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
function tip(k, desk, touch) { if (tipSeen[k] || pi !== ME) return; tipSeen[k] = 1; const e = $('tip'); e.innerHTML = TOUCH ? touch || desk : desk; e.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => e.classList.remove('on'), 4200); }
let TALK = null; const FACE = { dr: ['水龍王', () => S.drPort], drR: ['水龍王', () => S.drPortR], sci: ['科學家', () => S.pow.salute], herm: ['砲艦蟹', () => S.hFace || S.crab.atk], walrus: ['冰甲海象王', () => S.bf.walrus], octo: ['生化章魚博士', () => S.bf.octo], golem: ['熔岩巨人', () => S.bf.golem], phar: ['外星法老', () => S.bf.phar], tv: ['緊急廣播', null], sm: ['小水龍', () => S.drSmall[0]] };
function talk(lines, cb) { TALK = { lines, i: -1, cb, n: 0 }; K = {}; $('talk').hidden = false; $('talk').classList.toggle('up', M === 'play'); $('talk').classList.toggle('card', M === 'story' && !!Art.ok); $('tip').classList.remove('on'); $('hud').style.opacity = 0; talkNext(); }
function talkNext() {
  const t = TALK; if (!t) return; if (t.i >= 0 && t.n < t.s.length) { t.n = 999; $('said').textContent = t.s; return; }
  if (++t.i >= t.lines.length) { $('talk').hidden = true; $('hud').style.opacity = 1; TALK = null; each(() => { Kp = {}; }, 1); t.cb && t.cb(); return; }
  const [w, tx, sc] = t.lines[t.i]; t.s = tx; let f = FACE[w]; if (f && Array.isArray(tx)) t.s = tx[PARTY[Math.max(0, nCat(t) - 1) % PARTY.length]]; if (!f) { const c = whoSays(t, w); t.s = sayAs(c, tx); f = [CATS[c].n, () => catFace(c, w)]; } const c = $('face').getContext('2d'); if (sc !== undefined) st.scene = sc; t.n = 0; $('who').textContent = f[0]; $('said').textContent = ''; c.imageSmoothingEnabled = false; c.clearRect(0, 0, 102, 102); $('face').style.display = f[1] ? '' : 'none';
  if (f[1]) { const s = f[1](), k = s.w > 80 ? 1 : 2.4; c.drawImage(s.c, 51 - s.w * k / 2, 51 - s.h * k / 2 + (k > 1 ? 4 : 0), s.w * k, s.h * k); } Snd.play('ui', .5);
}
/* ───────── 開局 ───────── */
function reset() {
  D = DIFF[dsel]; score = 0; cam = { x: 0, y: 0, min: 0, max: LEVEL - VW }; EN = []; BU = []; EB = []; GR_ = []; IT = []; FX = []; PT = []; PO = []; FI = []; fishT = 40; TK = null; LK = null; BS = null; spawnI = 0; lockI = 0; going = 0; shake = stop = flash = 0;
  st = { rk: D.rk, kills: 0, shots: 0, combo: 0, comboT: 0, bestC: 0, pows: 0, hurt: 0, deaths: 0, conts: 0, t: 0, pity: 0, scene: 0, fireT: 0, lag: 0 };
  TKS = [null, null]; KPS = [{}, {}]; KS = [{}, {}]; Kp = {}; pi = 0; PS = PARTY.map((c, i) => mkP(c, i)); P = PS[0];
  ambient = Array.from({ length: 14 }, (_, i) => ({ x: rnd(VW), y: rnd(30, 170), v: rnd(.15, .6) * (i & 1 ? 1 : -1), k: i % 3, p: rnd(6) }));
}
function mkP(cat, i) {
  return { cat, i, out: 0, ray: 0, sa: 0, x: NET.link ? 74 - i * 30 : TOUCH ? Math.min(165, VW * .37) : 60, y: -20, vx: 0, vy: 1, f: 1, ang: 0, w: 'P', am: 0, cd: 0, nd: 10, hp: D.hp, lives: D.lives, inv: 150, fuel: 48, gnd: 0, coy: 0, run: 0, cr: 0, claw: 0, rec: 0, dead: 0, tank: 0, jet: 0, sq: 0, mz: 0, drop: 0, beam: 0, eat: 0, ate: 0 };
}
function show(m) { M = m; $('menu').hidden = m !== 'title'; $('map').hidden = m !== 'map'; $('cats').hidden = m !== 'cats'; $('net').hidden = m !== 'net'; $('load').hidden = m !== 'load'; $('hud').hidden = !(m === 'play' || m === 'pause'); $('tools').hidden = m === 'title' || m === 'load' || m === 'map' || m === 'cats' || m === 'net'; $('skip').hidden = m !== 'story'; $('pause').hidden = m !== 'play' && m !== 'pause'; if (m !== 'pause' && m !== 'cont' && m !== 'res') $('over').hidden = true; if (m !== 'play') { K = {}; } fit(); }
const LVM = n => ['level', 'lv2', 'lv3', 'lv4', 'lv5', 'lv6'][clamp(n, 0, 5)]; // 每一關自己的曲子
function title() { if (NET.wide || !NET.link) NET.back(); PARTY = [csel]; reset(); show('title'); Snd.music('title', LVM(cleared())); menuUI(); }
function menuUI() { [...$('diff').children].forEach((b, i) => b.classList.toggle('on', i === dsel)); $('dtext').textContent = DIFF[dsel].t; const c = cleared(), b = STAGES.reduce((a, _, i) => a + (+localStorage.getItem(`dc_s${i}_${dsel}`) || 0), 0); $('best').textContent = c || b ? `已打通 ${c}／6 片海域${b ? '　總分 ' + b.toLocaleString() : ''}` : ''; $('start').textContent = '單人出擊'; }
// 打通幾關（三種難度共用）。舊版打到第二段的玩家，直接開放第二關
const cleared = () => +(localStorage.getItem('dc_clear') ?? ([0, 1, 2].some(d => +localStorage.getItem('dc_prog' + d) > 54) ? 1 : 0)) || 0;
[...$('diff').children].forEach((b, i) => b.onclick = () => { dsel = i; localStorage.setItem('dc_diff', i); Snd.play('ui'); menuUI(); });
$('start').onclick = () => startGame(); $('story').onclick = () => startGame(1); $('duo').onclick = () => { Snd.play('ui'); NET.open(); }; $('mute').onclick = () => muteBtn(); $('pause').onclick = () => togglePause(); $('skip').onclick = () => { TALK = null; $('talk').hidden = true; $('hud').style.opacity = 1; const s = SKIP; SKIP = null; s ? s() : goStage(0); }; let SKIP = null;
function muteBtn() { $('mute').textContent = Snd.toggle() ? '靜音' : '音效'; } $('mute').textContent = Snd.muted ? '靜音' : '音效';
function startGame(again) { // 先選貓，再看劇情或選海域
  Snd.play('weapon'); pickCat(() => { PARTY = [csel]; if (again || !localStorage.getItem('dc_story3')) playStory(); else cleared() ? showMap() : goStage(0); });
}
function playStory() {
  const go = () => { localStorage.setItem('dc_story3', '1'); cleared() ? showMap() : goStage(0); }; reset(); show('load'); $('lname').textContent = '';
  loadStory(PARTY).then(() => { if (M !== 'load') return; show('story'); SKIP = go; talk(OPENING(PARTY), go); });
}
/* 選關：打通一關就開下一關 */
function showMap(sel) {
  if (!NET.link) NET.back();
  if (NET.link && !NET.host) return NET.waitMap();
  show('map'); Snd.music('title', LVM(cleared())); const c = cleared(), box = $('cells'); box.innerHTML = ''; $('mapd').textContent = DIFF[dsel].n + '難度';
  STAGES.forEach((s, i) => { const b = document.createElement('button'), rk = localStorage.getItem(`dc_r${i}_${dsel}`), lock = i > c; b.disabled = lock; b.className = lock ? 'lock' : i === Math.min(c, 5) ? 'next' : ''; b.innerHTML = `<b>${i + 1} ${s.n}</b><small>${lock ? '尚未解鎖' : rk ? '評價 ' + rk : i < c ? '已打通' : '出擊！'}</small>`; b.onclick = () => { Snd.play('weapon'); NET.link ? NET.stage(i) : goStage(i); }; box.append(b); });
  box.children[Math.min(sel ?? c, c, 5)].focus({ preventScroll: true });
}
function mapKey(k) { const ct = M === 'cats', bs = [...$(ct ? 'cards' : 'cells').children], i = Math.max(0, bs.indexOf(document.activeElement)), to = i + ({ l: -1, r: 1, u: ct ? -2 : -3, d: ct ? 2 : 3 }[k] || 0); if (k === 'fire' || k === 'jump') return bs[i].click(); if (bs[to] && !bs[to].disabled) { bs[to].focus({ preventScroll: true }); Snd.play('ui', .5); } }
$('mback').onclick = () => { Snd.play('ui'); NET.link ? NET.leave() : title(); };
let goN = 0; function goStage(n, keep) { // 載入那一關的圖，再開始
  const id = ++goN; carry = keep || null; $('lbar').style.transform = 'scaleX(0)'; $('lname').textContent = STAGES[n].full; show('load');
  return Promise.all([loadStageArt(n, p => { $('lbar').style.transform = `scaleX(${p})`; }), ...PARTY.map(loadCat), ...(n === 5 ? [loadStory([-1])] : [])]).then(a => a.every(Boolean)).then(ok => new Promise(r => setTimeout(() => r(ok), 30))).then(ok => {
    if (id !== goN) return; if (!ok) { show('cont'); return panel('圖片沒有載入完成', '請確認網路後再試一次。', '再試一次', () => goStage(n, keep), '選關地圖', () => showMap()); }
    cur = n; setStage(n); if (NET.link) return NET.ready(n); begin(); if (START[n + 1] && Art.ok) setTimeout(() => { for (const k in START[n + 1]) getArt(k, START[n + 1][k]); }, 6000); // 玩的時候先偷偷載下一關
  });
}
function begin() {
  reset(); each(i => { const c = carry && carry[i]; if (c) { P.w = c.w; P.am = c.am; P.nd = Math.max(10, c.nd); P.lives = Math.max(D.lives, c.lives); } else if (cur) { P.w = 'H'; P.am = 160; } });
  hs = ''; hudCombo(); $('tip').classList.remove('on'); $('boss').hidden = true; show('play'); Snd.music(LVM(cur), 'boss'); Snd.play('splash'); pop(STG.full);
  st.introT = STG.intro ? 66 : 54;
}
function togglePause(force) { if (M === 'play') { if (TALK || NET.on && force) return; NET.on ? NET.cmd(2) : doPause(); } else if (M === 'pause' && !force) NET.on ? NET.cmd(3) : show('play'); }
function doPause() { if (M !== 'play' || TALK) return; show('pause'); panel('暫停', '', '繼續', () => togglePause(), NET.link ? '離開房間' : '選關地圖', () => NET.link ? NET.leave() : showMap(cur)); }
function panel(t, html, a, fa, b, fb) { $('ot').textContent = t; $('obody').innerHTML = html; $('o1').disabled = false; $('o1').textContent = a; $('o1').onclick = () => { Snd.play('ui'); fa(); }; $('o2').textContent = b; $('o2').onclick = () => { Snd.play('ui'); fb(); }; $('over').hidden = false; }
const prog = () => Math.min(99, Math.round(P.x / LOCKS[LOCKS.length - 1].x * (BS ? 88 : 92) + (BS ? (1 - BS.hp / BS.max) * 11 : 0)));
function saveBest() { const b = `dc_s${cur}_${dsel}`, nb = score > (+localStorage.getItem(b) || 0); if (nb) localStorage.setItem(b, score); return nb; }
function gameOver() {
  const p = prog(); show('cont'); const left = BS ? `${BS.n}只剩 ${Math.ceil(BS.hp / BS.max * 100)}% 血了！` : p > 55 ? STG.hint : '貓有九條命，再來！';
  panel(duo() ? '兩隻貓都倒下了' : CATS[P.cat].n + '倒下了', `${STG.full}　前進 ${p}%<div class="bar"><i style="width:${p}%"></i></div>${left}<br>分數 ${score.toLocaleString()}`, '原地接關', () => NET.on ? NET.cmd(4) : doCont(), NET.link ? '離開房間' : '選關地圖', () => NET.link ? NET.leave() : showMap(cur));
}
function doCont() { if (M !== 'cont') return; st.conts++; score = 0; st.rk = D.lo; show('play'); each(() => { P.lives = D.lives; P.out = 0; respawn(); P.w = 'H'; P.am = 160; }, 1); }
// 雙人時先倒下的貓，在同伴撐過一波敵人後歸隊
function reviveAll() { if (!duo()) { if (P.dead) respawn(); return; } const o = PS.find(live2) || PS[0]; each(() => { if (P.out) { P.out = 0; P.lives = 1; P.x = o.x; respawn(); pop(CATS[P.cat].n + '歸隊！'); } else if (P.dead) respawn(); }, 1); }
/* ───────── 工具 ───────── */
function bub(x, y, n = 1, sp = .5) { for (let i = 0; i < n; i++) if (PT.length < 260) PT.push({ k: 'b', x, y, vx: rnd(-sp, sp), vy: rnd(-sp, sp * .3), s: rnd(3.4) | 0, l: rnd(40, 100), p: rnd(6) }); }
function sparks(x, y, n, c = '#ffd23c', sp = 2) { for (let i = 0; i < n; i++) if (PT.length < 260) { const a = rnd(6.28), v = rnd(.4, sp); PT.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, l: rnd(8, 20) }); } }
function gibs(x, y, n, cs) { for (let i = 0; i < n; i++) PT.push({ k: 'g', x, y, vx: rnd(-2, 2), vy: rnd(-3, -.6), c: pick(cs), s: rnd(1, 4) | 0, l: rnd(40, 80) }); }
function txt(x, y, t, c = '#fff') { PT.push({ k: 't', x, y, vx: 0, vy: -.5, t: '' + t, c, l: 44 }); }
function boom(x, y, sz = 'M', snd = 1) { FX.push({ s: S['boom' + sz], x, y, t: 0, r: rnd(6.28), v: 2.4 }); bub(x, y, sz === 'L' ? 22 : sz === 'M' ? 10 : 4, sz === 'L' ? 2.6 : 1.7); if (sz !== 'S') { shake = Math.max(shake, sz === 'L' ? 9 : 4); PT.push({ k: 'r', x, y, vx: 0, vy: 0, s: 6, l: 14, v: sz === 'L' ? 6 : 3.6 }); } if (snd) Snd.play(sz === 'L' ? 'boomL' : 'boom', sz === 'S' ? .5 : 1); }
function add(n, x, y) { const m = 1 + Math.min(4, st.combo / 5 | 0); score += n * m; if (x !== undefined) txt(x, y, n * m, m > 1 ? '#ffd23c' : '#fff'); }
function floorAt(x, y0, y1, drop) { let f = gy(x), pl = null; if (!drop) for (const q of PLATS) if (x > q.x - 3 && x < q.x + q.w + 3 && y0 <= q.y + 1 && y1 >= q.y && q.y < f) { f = q.y; pl = q; } return [f, pl]; }
function phys(o, grav, mx = 2.7) { // 共用的走路與落地
  o.vy = Math.min(mx, o.vy + grav); let nx = o.x + o.vx; if (gy(nx + sgn(o.vx) * 5) < o.y - 9 && gy(o.x) >= gy(nx + sgn(o.vx) * 5)) { nx = o.x; o.wall = 1; } else o.wall = 0; o.x = nx;
  const was = o.gnd, ny = o.y + o.vy; let [f] = floorAt(o.x, o.y, ny + (was ? 5 : 0), o.drop > 0); if (o.vy >= 0 && ny >= f - (was ? 5 : 0) && f < 300) { o.y = f; o.vy = 0; o.gnd = 1; } else { o.y = ny; o.gnd = 0; } return !was && o.gnd;
}
const over = (a, x, y, r = 0) => x > a.x - a.w / 2 - r && x < a.x + a.w / 2 + r && y > a.y - a.h - r && y < a.y + r;
const inView = (x, m = 20) => x > cam.x - m && x < cam.x + VW + m;
/* ───────── 玩家 ───────── */
function hurtP(d = 1, fx = 0) {
  if (P.inv > 0 || P.dead || TALK || M !== 'play' || st.won) return false;
  if (P.tank) { TK.hp -= d; P.inv = 34; TK.fl = 6; shake = 6; Snd.play('clink'); sparks(TK.x, TK.y - 24, 10); if (TK.hp <= 0) { const n = VEH[TK.k].n; boom(TK.x, TK.y - 20, 'L'); exitTank(1); TK = null; P.inv = D.inv + 30; pop(n + '報銷！'); } return true; }
  P.hp -= d; st.hurt++; st.combo = 0; st.rk = clamp(st.rk - .13, D.lo, D.hi); if (pi === ME) { flash = 5; flashC = '#ff3a3a'; } shake = 6; stop = duo() ? 3 : 6;
  if (P.hp <= 0) { P.dead = 1; P.vy = -3; P.vx = -P.f * 1.2; P.gnd = 0; P.beam = 0; Snd.play('die'); st.deaths++; st.rk = clamp(st.rk - .22, D.lo, D.hi); bub(P.x, P.y - 20, 14, 1.6); }
  else { P.inv = D.inv; P.vy = -2; P.vx = (fx || -P.f) * 1.8; Snd.play('hurt'); bub(P.x, P.y - 20, 6, 1.2); if (P.hp === 1) st.pity += 5; }
  return true;
}
const pit = x => gy(x) > 260;
function safeX() { for (let i = 0; i < 80 && (pit(P.x) || pit(P.x + 34) || pit(P.x - 14)); i++) P.x -= 4; if (P.x < cam.x + 14) { P.x = cam.x + 14; while (pit(P.x) || pit(P.x - 14)) P.x += 4; } }
function respawn() { P.dead = 0; P.hp = D.hp; P.inv = 190; P.w = 'P'; P.am = 0; P.nd = Math.max(P.nd, 10); P.vx = 0; P.vy = 1; P.gnd = 0; P.x = clamp(P.x, cam.x + 40, cam.x + VW - 60); safeX(); P.y = -16; EB = EB.filter(b => Math.abs(b.x - P.x) > 90); Snd.play('meow'); }
function giveW(w) { P.sq = 6; if (w === 'G') { P.nd += 10; popMe('手雷＋10'); Snd.play('pick'); return; } if (w === 'F') { if (P.hp < D.hp) { P.hp = Math.min(D.hp, P.hp + 2); popMe('鮮魚補血！'); } else add(1000, P.x, P.y - 40); if (P.tank) TK.hp = Math.min(TK.max, TK.hp + 3); Snd.play('pick'); return; } if (w === 'U') { P.lives++; popMe('多一條命！'); Snd.play('win'); return; } P.am = (P.w === w ? Math.min(P.am, WPN[w].am) : 0) + WPN[w].am; P.w = w; popMe(WPN[w].n + '！'); Snd.play('weapon'); }
function enterTank() { const v = VEH[TK.k]; P.tank = 1; TK.gnd = 0; TK.vx = TK.vy = 0; P.inv = Math.max(P.inv, 40); Snd.play('weapon'); popMe(v.pop); tip('tk' + TK.k, ...v.tip); }
function exitTank(force) { P.tank = 0; P.x = TK.x; P.y = TK.y - (VEH[TK.k].fly ? 12 : 38); P.vy = -3.4; P.vx = 0; P.gnd = 0; P.nt = 50; P.fuel = 48; P.inv = Math.max(P.inv, 40); TK.away = 1; TK.ray = TK.ram = 0; TK.rot = 0; }
// 目前的瞄準動作：0 平舉 1 斜上 2 朝上 4 蹲 5 空中朝下
function aimPose() { const a = P.ang; return a < -1.15 ? 2 : a < -.3 ? 1 : a > .3 && !P.gnd ? 5 : P.cr ? 4 : 0; }
function muzzle() { if (Art.ok) { const [x, y] = POSE[aimPose()]; return [P.x + P.f * x, P.y + y + P.bob, P.ang]; } const a = P.ang, L = WPN[P.w].len, sy = P.y - 17 + (P.cr ? 5 : 0) + P.bob; return [P.x + P.f * (1 + Math.cos(a) * L), sy - 2 + Math.sin(a) * L, a]; }
function shot(o) { BU.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, d: 1, l: 70, r: 3, k: 'b' }, o)); BU[BU.length - 1].o = pi; st.shots++; }
function fire() {
  const w = P.w, W = WPN[w], [x, y, a] = muzzle(), c = Math.cos(a) * P.f, s = Math.sin(a); P.cd = W.cd; P.rec = w === 'H' ? 2 : 4; P.mz = 3; st.fireT = 40;
  if (w === 'P') { shot({ x, y, vx: c * 6.4, vy: s * 6.4 }); Snd.play('shoot'); }
  if (w === 'H') { const j = rnd(-.05, .05); shot({ x, y: y + rnd(-1.5, 1.5), vx: Math.cos(a + j) * P.f * 7.4, vy: Math.sin(a + j) * 7.4 }); Snd.play('hmg'); if (T & 1) PT.push({ k: 'g', x: P.x + P.f * 8, y: y, vx: -P.f * rnd(.5, 1.5), vy: rnd(-2.4, -1.4), c: '#f6cf4e', s: 1, l: 40 }); }
  if (w === 'S') { for (let i = 0; i < 8; i++) { const j = (i - 3.5) * .085, v = rnd(6, 8); shot({ x, y, vx: Math.cos(a + j) * P.f * v, vy: Math.sin(a + j) * v, d: 1.5, l: 15, r: 5, k: 'p', pr: 1 }); } FX.push({ s: S.boomS, x: x + c * 14, y: y + s * 14, t: 3, r: 0, v: 1.6 }); Snd.play('shotgun'); shake = Math.max(shake, 3); P.vx -= P.f * .8; }
  if (w === 'R') { shot({ x, y, vx: c * 2, vy: s * 2, d: 5, l: 150, r: 5, k: 'r', a: Math.atan2(s, c) }); Snd.play('torp'); }
  if (w === 'L') { P.beam = 3; const N = 280; for (const e of targets()) { if (beamHit(e, x, y, c, s, N, 5)) hitE(e, .42, clamp(x + c * Math.abs(e.x - x), e.x - e.w / 2, e.x + e.w / 2), clamp(y + s * 40, e.y - e.h, e.y), c, 'l'); } for (const q of EB) if (q.k !== 'o' && beamHit({ x: q.x, y: q.y + 6, w: 12, h: 12 }, x, y, c, s, N, 5)) { q.x0 = 1; boom(q.x, q.y, 'S', 0); } if (T % 4 < 2) Snd.play('laser'); }
  if (w !== 'P' && --P.am <= 0) { P.w = 'P'; P.cd = 14; popMe('彈藥用完'); }
}
function beamHit(e, x, y, c, s, N, r) { const cx = e.x, cy = e.y - e.h / 2, t = clamp((cx - x) * c + (cy - y) * s, 0, N), dx = Math.abs(x + c * t - cx), dy = Math.abs(y + s * t - cy); return t > 0 && dx < e.w / 2 + r && dy < e.h / 2 + r; }
function playerStep() {
  if (P.dead) { P.dead++; P.vy += .07; P.x += P.vx * .5; P.y = Math.min(P.y + P.vy, gy(P.x) > 260 ? 330 : gy(P.x)); if (P.dead > 105) { if (--P.lives <= 0) { P.lives = 0; P.out = 1; if (PS.every(p => p.out)) gameOver(); else pop(CATS[P.cat].n + '倒下了！撐過這一波就會歸隊'); } else respawn(); } return; }
  if (P.inv > 0) P.inv--; if (P.cd > 0) P.cd--; if (P.rec > 0) P.rec--; if (P.mz > 0) P.mz--; if (P.claw > 0) P.claw--; if (P.drop > 0) P.drop--; if (P.nt > 0) P.nt--; if (P.beam > 0) P.beam--; if (P.sq > 0) P.sq--; if (st.fireT > 0) st.fireT--; if (P.ncd > 0) P.ncd--;
  const dir = K.l && K.r ? (lastH === 'l' ? -1 : 1) : (K.r ? 1 : 0) - (K.l ? 1 : 0); P.bob = 0; // 左右同時按：後按的優先
  if (P.tank) return VEH[TK.k].fly ? flyStep(dir) : tankStep(dir); if (TK) parkStep(); if (P.tank) return;
  P.cr = K.d && P.gnd && !K.u; const mx = P.cr ? .75 : 1.85, ac = P.gnd ? .3 : .2;
  if (dir) { P.vx = clamp(P.vx + dir * ac, -Math.max(mx, Math.abs(P.vx) - .1), Math.max(mx, Math.abs(P.vx) - .1)); P.f = dir; } else P.vx *= P.gnd ? .7 : .93; if (Math.abs(P.vx) < .06) P.vx = 0;
  // 瞄準
  // 照越南大戰的規則：按上＝朝正上方，邊走邊按也一樣；只有重機槍能打斜向，轉向時會掃出一道扇形
  const hm = P.w === 'H', dg = hm && dir ? .5 : 1, ta = K.u ? -PI / 2 * dg : K.d && !P.gnd ? PI / 2 * dg : 0; P.ang = hm ? P.ang + clamp(ta - P.ang, -.14, .14) : ta;
  // 跳躍：離開平台後 7 格內仍可跳；太早按會先記住
  P.coy = P.gnd ? 7 : P.coy - 1;
  if (Kp.jump > 0 && P.coy > 0) { Kp.jump = 0; if (K.d && P.gnd && floorAt(P.x, P.y - 1, P.y + 1)[1]) { P.drop = 14; P.gnd = 0; P.y += 3; P.coy = 0; } else { P.vy = -4.2; P.gnd = 0; P.coy = 0; Snd.play('jump'); bub(P.x, P.y, 5, .8); } }
  P.jet = 0; if (!P.gnd && K.jump && P.vy > -1.1 && P.fuel > 0 && !P.drop) { P.jet = 1; P.fuel--; P.vy = Math.max(-1.75, P.vy - .4); if (T % 2) bub(P.x - P.f * 7, P.y - 8, 1, .5); if (T % 6 === 0) Snd.play('jet'); }
  if (!K.jump && P.vy < -1.6 && !P.gnd) P.vy *= .86; if (P.gnd) P.fuel = 48;
  const vy = P.vy; if (phys(P, P.jet ? 0 : P.vy < 0 ? .17 : .15, K.d && !P.gnd ? 3.2 : 2.6)) { if (vy > 1.2) { bub(P.x, P.y, 4, .9); Snd.play('land'); P.sq = 5; } }
  P.x = clamp(P.x, cam.x + 10, Math.min(cam.x + VW - 12, LEVEL - 20)); P.run += Math.abs(P.vx) * .16; if (P.gnd && Math.abs(P.vx) > .3) P.bob = -(Math.floor(P.run * 2) & 1);
  if (P.y > 285) { P.inv = 0; if (P.hp > 1) { hurtP(1); P.y = 60; P.vy = 0; safeX(); P.inv = D.inv; } else { hurtP(9); safeX(); } return; }
  // 近戰貓爪
  if (K.fire && P.cd <= 0) { const n = targets().find(e => e.me && Math.abs(e.y - P.y) < 26 && (e.x - P.x) * P.f > -8 && Math.abs(e.x - P.x) < e.w / 2 + 17); if (n && P.claw <= 0 && Math.abs(P.ang) < .5) { P.claw = 14; P.cd = 15; hitE(n, 5, n.x - P.f * 4, n.y - n.h * .6, P.f, 'c'); Snd.play('claw'); stop = 3; } else fire(); }
  if (Kp.nade > 0 && P.nd > 0 && !(P.ncd > 0)) { Kp.nade = 0; P.nd--; P.ncd = 16; P.rec = 5; Snd.play('nade'); throwG(); }
  // 坦克、人質、道具
  if (TK && !VEH[TK.k].fly && Math.abs(P.x - TK.x) < 70) tip('board', '跳到車上，或在車旁按<b>下</b>，就能駕駛！', '跳到車上，或在車旁把搖桿往<b>下</b>拉，就能駕駛！');
  if (TK && !VEH[TK.k].fly && !P.nt && Math.abs(P.x - TK.x) < 24 && ((P.vy > 0 && P.y > TK.y - 44 && P.y < TK.y - 20) || (P.y > TK.y - 20 && K.d))) enterTank();
}
/* 手雷：短而快的低拋。出手時鎖定前方近處的敵人，飛行中會稍微轉向它；碰到敵人或落地就爆 */
const NADE = { reach: 135, sp: 5.2, turn: .2, r: 46, d: 8 };
function nadeAim(x, y, f, up) { let b = null, bd = NADE.reach; for (const e of targets()) { if (e.prop || e.k === 'mine') continue; const dx = (e.x - x) * f, dy = e.y - e.h / 2 - y, gap = Math.hypot(Math.max(0, Math.abs(dx) - e.w / 2), dy); if (dx < -8 || up && dy > 10 || gap > NADE.reach) continue; const q = gap + (up ? Math.abs(dx) * .6 : Math.max(0, -dy) * .4); if (q < bd) { bd = q; b = e; } } return b; }
function throwG() {
  const x = P.x + P.f * 8, y = P.y - 24, e = nadeAim(x, y, P.f, K.u); let a = K.u ? -1.2 : -.28; if (e) a = clamp(Math.atan2(e.y - e.h / 2 - y, Math.max(6, (e.x - x) * P.f)) - .1, -1.5, .75);
  GR_.push({ x, y, vx: Math.cos(a) * P.f * NADE.sp, vy: Math.sin(a) * NADE.sp, t: 0, o: pi, e: e && (e.boss || e), p: e && e.p });
}
function nadeStep(n, tg) {
  n.t++; let e = n.e && tg.find(q => (q.boss || q) === n.e && q.p === n.p);
  if (e && n.t < 40) { const a = Math.atan2(n.vy, n.vx), b = Math.atan2(e.y - e.h / 2 - n.y, e.x - n.x); let d = b - a; if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; const q = a + clamp(d, -NADE.turn, NADE.turn); n.vx = Math.cos(q) * NADE.sp; n.vy = Math.sin(q) * NADE.sp; }
  else { n.vy += .22; n.vx *= .985; }
  for (let i = 0; i < 2; i++) { n.x += n.vx / 2; n.y += n.vy / 2; if (tg.some(q => (q.hp > 0 || q.boss) && over(q, n.x, n.y, 6)) || n.y > gy(n.x) - 3 || n.vy > 0 && n.y > floorAt(n.x, n.y - n.vy, n.y)[0] - 3) return 1; }
  return 0;
}
function tankStep(dir) {
  const t = TK, dr = t.k === 'drill'; t.vx = clamp(t.vx + dir * .12, -1.5, 1.5); if (!dir) t.vx *= .85; if (dir) P.f = dir; let ta = 0; if (K.u) ta = dir ? -PI / 4 : -PI / 2; P.ang += (ta - P.ang) * .2;
  if (Kp.jump > 0 && t.gnd) { Kp.jump = 0; if (K.d) return exitTank(); t.vy = -4.4; t.gnd = 0; Snd.play('jump'); } if (!t.gnd && K.jump && t.vy > -1 && t.vy < 1.4) t.vy -= .1;
  if (phys(t, .16, 3)) { shake = 3; bub(t.x, t.y, 8, 1.2); } t.x = clamp(t.x, cam.x + 30, Math.min(cam.x + VW - 32, LEVEL - 34)); if (dr) drillStep(); t.tr = (t.tr || 0) + t.vx; P.x = t.x; P.y = t.y - 6; P.gnd = t.gnd; P.cr = 0; if (t.cd > 0) t.cd--; if (t.fl > 0) t.fl--;
  if (t.y > 285) { exitTank(1); P.y = 60; TK = null; safeX(); P.inv = D.inv; return; }
  const mx = t.x + P.f * (4 + Math.cos(P.ang) * 22), my = t.y - (dr ? 44 : 32) + Math.sin(P.ang) * 22;
  if (K.fire && P.cd <= 0) { P.cd = 5; P.mz = 3; const j = rnd(-.04, .04); shot({ x: mx, y: my, vx: Math.cos(P.ang + j) * P.f * 7.4, vy: Math.sin(P.ang + j) * 7.4, d: 1.3 }); Snd.play('hmg'); }
  if (!dr && Kp.nade > 0 && t.cd <= 0) { Kp.nade = 0; t.cd = 44; shot({ x: t.x + P.f * 30, y: t.y - 22, vx: P.f * 4.6, vy: -.5, d: 9, k: 'c', r: 7, l: 90 }); Snd.play('cannon'); shake = 5; t.vx -= P.f * 1.4; FX.push({ s: S.boomS, x: t.x + P.f * 34, y: t.y - 22, t: 1, r: 0, v: 2 }); }
  for (const e of EN) if (e.me && !e.big && Math.abs(e.x - t.x) < 30 && Math.abs(e.y - t.y) < 24 && Math.abs(t.vx) > .5) hitE(e, 4, e.x, e.y - 10, P.f, 'x');
}
/* ───────── 敵人 ───────── */
const ET = { shrimp: { hp: 1, w: 18, h: 32, s: 100, me: 1 }, gunner: { hp: 2, w: 18, h: 32, s: 200, me: 1 }, elite: { hp: 4, w: 18, h: 32, s: 400, me: 1 }, crab: { hp: 9, w: 32, h: 32, s: 500, me: 1 }, puff: { hp: 2, air: 1, w: 20, h: 20, s: 200 }, jelly: { hp: 3, air: 1, w: 24, h: 30, s: 200 }, manta: { hp: 5, air: 1, w: 40, h: 16, s: 400 }, conch: { hp: 9, w: 28, h: 28, s: 500, me: 1 }, mine: { hp: 1, w: 14, h: 14, s: 50 }, barrel: { hp: 2, w: 18, h: 28, s: 50, prop: 1 }, box: { hp: 3, w: 24, h: 26, s: 50, prop: 1, me: 1 } };
function spawn(k, x, o = {}) {
  if (k === 'pow') { PO.push({ x, y: o.y || gy(x), w: o.w, s: 0, t: 0 }); return; } if (k === 'coins') { for (let i = 0; i < 5; i++) IT.push({ k: 'coin', x: x - 24 + i * 12, y: o.y - Math.sin(i / 4 * PI) * 10, vx: 0, vy: 0, fix: 1, t: i * 4 }); return; }
  if (VEH[k]) return spawnV(k, x);
  const e = Object.assign({ k, x, y: o.y || gy(x), vx: 0, vy: 0, t: rnd(30) | 0, st: o.idle ? 'idle' : 'go', c: rnd(20, 80) | 0, f: -1, fl: 0, gnd: 0, seen: 0 }, ET[k]); if (ET[k].air) e.y0 = e.y; if (o.dig) { e.st = 'dig'; e.c = 40; Snd.play('land', 1, .6); } e.hp *= e.prop || k === 'shrimp' ? 1 : D.hpMul * (duo() && ET[k].hp > 3 ? 1.35 : 1); e.rg = rnd(80, 150); if (o.l) e.x = cam.x - 16, e.y = gy(e.x); if (o.lock) { e.lock = 1; if (!ET[k].air) { const s = sgn(cam.x + VW / 2 - e.x); for (let i = 0; i < 90 && gy(e.x) > 260; i++) e.x += s * 2; if (!o.y) e.y = gy(e.x); } } EN.push(e); return e;
}
const targets = () => { const a = EN.filter(e => e.hp > 0 && e.st !== 'dig' && inView(e.x, 10)); if (BS && BS.hp > 0 && BS.act) a.push(...BS.parts()); return a; };
/* 受擊反應：k 越大越明顯。hr 倒數期間身體後仰、壓扁、抖動；先白閃再轉紅 */
const DEBRIS = { shrimp: ['#ff7a5a', '#ffb090'], gunner: ['#5ad0c0', '#b8fff0'], elite: ['#c07aff', '#e8c8ff'], crab: ['#e0402a', '#ffb52c'], puff: ['#ffd84a', '#fff0b0'], jelly: ['#c07aff', '#ff9ae0'], manta: ['#5a6a8a', '#a8b8d8'], conch: ['#e8a890', '#ffe0d0'], barrel: ['#a0522d', '#ffb52c'], box: ['#a0703c', '#e0b070'], hermit: ['#e0402a', '#8a96a8'], dragon: ['#3aa0d0', '#ffd84a'] };
function react(e, d, x, y, dir, src, n = 2) {
  const auto = e.hr > 5; e.fl = src === 'l' || auto ? 7 : 10; e.hr = d >= 4 || src === 'c' ? 15 : 10; e.hm = d >= 4 || src === 'c' ? 1.5 : 1; e.hd = dir || 1;
  if (src !== 'l' || T % 5 === 0) { PT.push({ k: 'h', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: 0, vy: 0, l: 7, s: d >= 4 ? 13 : 9, r: rnd(1.5) }); if (PT.length < 240) for (let i = 0; i < n; i++) PT.push({ k: 'g', x, y, vx: e.hd * rnd(.4, 2) + rnd(-.5, .5), vy: rnd(-2.6, -.8), c: pick(DEBRIS[e.k] || ['#fff']), s: rnd(2, 4) | 0, l: rnd(24, 44) }); }
}
function hitE(e, d, x, y, dir, src) {
  if (e.boss) { const b = e.boss, h = b.hp; b.hit(e, d, x, y, src); if (b.hp < h && b.hp > 0) react(b, d, x, y, dir || sgn(b.x - P.x), src, e.p === 'seg' ? 0 : 2); return; }
  if (e.hp <= 0) return; if (e.k === 'crab' && e.st === 'guard' && dir === -e.f && src !== 'x' && src !== 'c') { if (T % 3 === 0) { sparks(x, y, 3, '#fff'); Snd.play('clink', .7); } e.hp -= d * .12; e.kb = dir * .6; e.hr = 6; e.hm = .5; e.hd = dir; tip('crab', '蟹將在防禦！丟<b>手雷</b>、用<b>貓爪</b>，或跳到背後', '蟹將在防禦！丟<b>手雷</b>，或跳到背後'); if (e.hp > 0) return; } else e.hp -= d;
  react(e, d, x, y, dir, src); if (!e.prop && !ET[e.k].hv && !['crab', 'conch', 'manta', 'mine'].includes(e.k)) e.kb = (dir || 0) * 1.3; else if (d >= 4 && e.k === 'crab') e.kb = (dir || 0) * 3; if (e.st === 'idle') { e.st = 'scare'; e.c = 26; } sparks(x, y, src === 'l' ? 1 : 3, src === 'l' ? '#8cf6ff' : '#ffd23c', 1.8); if (src !== 'l' || T % 6 < 2) Snd.play('hit', 1.35, e.k === 'crab' || e.k === 'conch' || ET[e.k].hv ? .75 : 1);
  if (e.hp <= 0) killE(e, dir, src);
}
function killE(e, dir, src) {
  e.hp = 0; e.gone = 1; const y = e.y - e.h / 2;
  if (e.prop) { if (e.k === 'barrel') { boom(e.x, y, 'L'); splash(e.x, y, 58, 9, 1); stop = 4; } else { gibs(e.x, y, 14, R.wood); Snd.play('hit', 1.6); drop(e.x, y, 1); } return; }
  if (e.k === 'mine') { boom(e.x, e.y - 7, 'S'); return; }
  st.kills++; st.combo++; st.comboT = 150; st.bestC = Math.max(st.bestC, st.combo); st.rk = clamp(st.rk + .008, D.lo, D.hi); st.pity++; add(e.s, e.x, e.y - e.h - 4); hudCombo(); if (st.combo % 5 === 0) Snd.play('combo', 1, 1 + st.combo / 60);
  if (e.k === 'puff') { boom(e.x, y, 'M'); splash(e.x, y, 34, 3, 1); } else if (S.en[e.k]) { if (!ET[e.k].hv && e.k !== 'ufo' && e.k !== 'drone') FX.push({ corpse: S.en[e.k].h, x: e.x, y: ET[e.k].air ? y - 14 : e.y - 16, vx: dir * rnd(.8, 2.2), vy: rnd(-3.4, -2), r: 0, vr: dir * rnd(.06, .2), t: 0, v: 1, fl: e.f < 0 }); Snd.play('kill', 1, rnd(.8, 1.2)); boom(e.x, y, e.s >= 400 && !e.me || ET[e.k].hv ? 'M' : 'S', 0); gibs(e.x, y, 8, DEBRIS[e.k]); } else if (['shrimp', 'gunner', 'elite'].includes(e.k)) { FX.push({ corpse: S[e.k].hurt, x: e.x, y: e.y - 16, vx: dir * rnd(.8, 2.2), vy: rnd(-3.4, -2), r: 0, vr: dir * rnd(.06, .2), t: 0, v: 1 }); if (!Art.ok) FX.push({ corpse: S.helmet, x: e.x, y: e.y - 30, vx: dir * rnd(.3, 1.4), vy: rnd(-4, -3), r: 0, vr: rnd(-.3, .3), t: 0, v: 1 }); Snd.play('kill', 1, rnd(.85, 1.25)); boom(e.x, y, 'S', 0); } else { boom(e.x, y, 'M'); gibs(e.x, y, 12, e.k === 'crab' ? R.crab : e.k === 'conch' ? R.shell : e.k === 'manta' ? R.manta : R.jelly); }
  if (src === 'c' || e.hpmax > 5) stop = Math.max(stop, 3); drop(e.x, y, 0);
}
function drop(x, y, box) { // 越缺補給越容易掉
  const need = (P.w === 'P' ? .1 : .015) + (P.hp <= 1 && D.hp > 1 ? .12 : 0) + st.pity * .006; if (box || Math.random() < need) { st.pity = 0; const w = P.hp <= Math.ceil(D.hp / 2) && D.hp > 1 && Math.random() < .55 ? 'F' : P.nd < 4 && Math.random() < .5 ? 'G' : pick(['H', 'S', 'R', 'L', 'H', 'G']); IT.push({ k: w, x, y, vx: 0, vy: -2.4, t: 0 }); } else for (let i = rnd(2) | 0; i-- > 0;) IT.push({ k: pick(['coin', 'can', 'pearl']), x, y, vx: rnd(-1, 1), vy: rnd(-2.6, -1.4), t: 0 });
}
function splash(x, y, r, d, all) { for (const e of targets()) if (Math.hypot(clamp(x, e.x - e.w / 2, e.x + e.w / 2) - x, clamp(y, e.y - e.h, e.y) - y) < r) hitE(e, d, e.x, e.y - e.h / 2, sgn(e.x - x), 'x'); }
const fireOK = () => EN.filter(e => e.wind).length < 2 + st.rk * 3; // 同時出手的敵人有上限
const slow = () => 1.4 - st.rk * .65, spd = () => .78 + st.rk * .42;
function eb(o) { if (EB.length < 90) EB.push(Object.assign({ k: 'o', vx: 0, vy: 0, g: 0, r: 4, t: 0, d: 1 }, o)); }
function enemyStep(e) {
  e.t++; if (e.fl > 0) e.fl--; if (e.hr > 0) e.hr--; const dx = P.x - e.x, ad = Math.abs(dx), dy = P.y - 16 - (e.y - e.h / 2), live = !P.dead; if (e.kb) { e.x += e.kb; e.kb = 0; }
  if (e.prop) { if (e.y < gy(e.x)) e.y = Math.min(gy(e.x), e.y + 2); return; }
  if (!e.lock && e.x < cam.x - 60) { e.gone = 1; return; }
  if (e.st === 'dig') { if (e.t % 4 === 0) gibs(e.x + rnd(-10, 10), e.y - 2, 1, ['#8a6a4a', '#5a4038', '#ffb04a']); if (--e.c <= 0) { e.st = 'go'; e.c = 30 * slow(); } return; }
  if (e.y > 300) { e.gone = 1; return; } if (e.lock && !inView(e.x, 0)) { if ((e.off = (e.off || 0) + 1) > 360) { e.off = 0; e.x = clamp(e.x, cam.x + 12, cam.x + VW - 12); if (gy(e.x) > 260) { e.gone = 1; return; } if (!ET[e.k].air) e.y = Math.min(e.y, gy(e.x)); } } else e.off = 0; // 封鎖時躲在畫面外太久就請進來
  switch (ET[e.k].ai || e.k) {
    case 'shrimp': case 'gunner': case 'elite': case 'sol': {
      e.wind = 0; const gun = e.k !== 'shrimp' && e.k !== 'mole'; if (e.hr > 5) { e.vx = 0; phys(e, .15); break; } // 被打到會愣一下
      if (e.st === 'idle') { e.vx = 0; if (ad < 105) { e.st = 'scare'; e.c = 34; txt(e.x, e.y - 44, '!', '#ffd23c'); Snd.play('alert', .7); } }
      else if (e.st === 'scare') { e.vx = 0; if (--e.c <= 0) { e.st = 'go'; e.c = 50 * slow(); } }
      else if (e.st === 'go') { e.f = sgn(dx); const plat = e.y < gy(e.x) - 8; if (ad > e.rg || !inView(e.x, -14)) e.vx = plat ? 0 : e.f * (ET[e.k].v || (e.k === 'elite' ? 1.05 : .8)); else e.vx = ad < 34 && gun ? -e.f * .6 : 0; if (gy(e.x + e.vx * 14) > 260) e.vx = 0; if (--e.c <= 0 && inView(e.x, -8) && live && fireOK()) { e.st = 'aim'; e.c = Math.round((gun ? 32 : 28) * slow()); e.vx = 0; e.n = 0; } }
      else if (e.st === 'aim') { e.wind = 1; e.vx = 0; e.f = sgn(dx); if (--e.c <= 0) { const x = e.x + e.f * 14, y = e.y - 16; if (SHOT[e.k]) { const [n, w] = SHOT[e.k](e, x, y, clamp(Math.atan2(dy, ad), -.8, .5), ad, dy); Snd.play('nade', .6, e.k === 'mole' ? 1 : 1.7); if (++e.n < n) e.c = w; else { e.st = 'thr'; e.c = 22; } } else if (!gun) { const v = clamp(ad / 46, 1.3, 2.7) * spd(); eb({ k: 't', x, y: y - 9, vx: e.f * v, vy: clamp(dy / 50 - 1, -2.6, -.5), g: .035, r: 4 }); e.st = 'thr'; e.c = 22; } else { const a = clamp(Math.atan2(dy, ad), -.75, .5), sh = e.k === 'elite' ? 3 : 0; for (let i = sh ? -1 : 0; i <= (sh ? 1 : 0); i++) eb({ x, y, vx: Math.cos(a + i * .2) * e.f * 1.75 * spd(), vy: Math.sin(a + i * .2) * 1.75 * spd() }); Snd.play('nade', .6, 1.6); if (++e.n < (sh ? 1 : 2)) e.c = 14; else { e.st = 'thr'; e.c = 22; } } } }
      else if (e.st === 'thr') { if (--e.c <= 0) { e.st = 'go'; e.c = rnd(60, 130) * slow(); e.rg = rnd(60, 150); } }
      phys(e, .15); if (e.wall && e.gnd) e.vy = -3.6; if (e.y > 290) e.gone = 1; e.an = (e.an || 0) + Math.abs(e.vx) * .13; break; }
    case 'crab':
      e.wind = 0; if (e.st === 'go') e.st = 'guard';
      if (e.st === 'guard') { if (e.t % 24 === 0) e.f = sgn(dx); e.vx = e.f * .6 * spd(); if (gy(e.x + e.vx * 20) > 260) e.vx = 0; if (ad < 44 && live && Math.abs(dy) < 50 && --e.c < 0) { e.st = 'wind'; e.c = 30 * slow(); e.vx = 0; Snd.play('alert', .6, .6); txt(e.x, e.y - 44, '!', '#ff5a4a'); } }
      else if (e.st === 'wind') { e.wind = 1; e.vx = 0; if (--e.c <= 0) { e.st = 'atk'; e.c = 14; e.vx = e.f * 3; Snd.play('claw', 1, .6); } }
      else if (e.st === 'atk') { e.vx *= .9; each(() => { if (!P.dead && (P.x - e.x) * e.f > -6 && Math.abs(P.x - e.x) < 40 && P.y > e.y - 36) hurtP(1, e.f); }); if (--e.c <= 0) { e.st = 'rest'; e.c = 60 * slow(); e.vx = 0; } } else if (--e.c <= 0) { e.st = 'guard'; e.c = 20; }
      phys(e, .16); e.an = (e.an || 0) + Math.abs(e.vx) * .16; break;
    case 'puff': { const sp = .5 * spd(); if (e.st === 'go') { e.x += clamp(dx / 40, -1, 1) * sp + (inView(e.x, 0) ? 0 : sgn(dx) * .8); e.y += clamp((P.y - 8 - e.y) / 40, -1, 1) * sp * .7 + Math.sin(e.t * .08) * .3; e.f = sgn(dx); if (Math.hypot(dx, P.y - 14 - e.y + 10) < 42 && live) { e.st = 'swell'; e.c = 46 * slow(); Snd.play('alert', .6, 1.4); } } else { e.wind = 1; e.w = e.h = 30; if (--e.c <= 0) { e.gone = 1; boom(e.x, e.y - 12, 'M'); for (let i = 0; i < 8; i++) { const a = i * .785 + .39; eb({ x: e.x, y: e.y - 12, vx: Math.cos(a) * 1.8 * spd(), vy: Math.sin(a) * 1.8 * spd() }); } } } break; }
    case 'jelly': e.x += clamp(dx / 60, -1, 1) * .3 * spd() + (inView(e.x, 0) ? 0 : sgn(dx)); e.y = e.y0 + Math.sin(e.t * .035) * 26; if (e.st === 'go') { if (--e.c <= 0 && ad < 90) { e.st = 'wind'; e.c = 40 * slow(); } } else if (e.st === 'wind') { if (--e.c <= 0) { e.st = 'zap'; e.c = 40; Snd.play('zap', .6); } } else { each(() => { if (!P.dead && Math.hypot(P.x - e.x, P.y - 16 - (e.y - 15)) < 38) hurtP(1, sgn(P.x - e.x)); }); if (--e.c <= 0) { e.st = 'go'; e.c = 110 * slow(); } } break;
    case 'manta': if (e.st === 'go') { e.f = sgn(dx); e.st = 'fly'; } e.x += e.f * 1.5; e.y = e.y0 + Math.sin(e.t * .06) * 8; if (e.t % Math.round(44 * slow()) === 0 && inView(e.x, -10)) { const m = spawn('mine', e.x, { y: e.y + 12 }); m.lock = 0; } if (!inView(e.x, 60)) { if (e.lock && !e.back) { e.back = 1; e.f *= -1; } else if (!inView(e.x, 90)) e.gone = 1; } break;
    case 'mine': e.y += .8; e.x += Math.sin(e.t * .1) * .3; if (e.y >= gy(e.x) || e.y >= gy(e.x) - 1) { e.gone = 1; boom(e.x, e.y - 6, 'M'); each(() => { if (!P.dead && Math.hypot(P.x - e.x, P.y - 10 - e.y) < 28) hurtP(1); }); } break;
    case 'conch': e.f = sgn(dx); if (!inView(e.x, -22)) { if (gy(e.x + e.f * 20) < 260) e.x += e.f * .8; e.c = Math.max(e.c, 30); } if (e.y < gy(e.x) - 1) phys(e, .15); e.wind = 0; if (--e.c <= 0 && inView(e.x, -10) && live) { e.wind = 1; if (e.c < -26 * slow()) { e.c = 120 * slow(); e.rc = 10; const tm = 78, g0 = .05; eb({ k: 's', x: e.x + e.f * 20, y: e.y - 24, vx: clamp(dx - e.f * 20, -230, 230) / tm, vy: -tm * g0 / 2, g: g0, r: 5 }); Snd.play('cannon', .5, 1.3); bub(e.x + e.f * 22, e.y - 24, 5, 1); } } if (e.rc > 0) e.rc--; break;
    default: FOE[e.k](e, dx, ad, dy, live);
  }
  if (!e.prop) each(() => { if (!P.dead && over(e, P.x, P.y - (P.tank ? 14 : 14), P.tank ? 12 : 3) && (e.hot || e.k === 'mine' || e.k === 'puff' && e.st === 'swell' || e.k === 'manta' || e.k === 'jelly') && !P.inv) { if (e.k === 'mine') { e.gone = 1; boom(e.x, e.y - 6, 'S'); } hurtP(1, sgn(P.x - e.x)); } });
}
function recoil(e, px, py, f) { // 只動畫面，不動碰撞範圍
  if (!(e.hr > 0)) return f(); const k = Math.min(1, e.hr / 9) * e.hm, j = e.hr & 2 ? 1 : -1; g.save(); g.translate(px + e.hd * 5 * k + j * k, py); g.rotate(e.hd * .2 * k); g.scale(1 + .13 * k, 1 - .15 * k); g.translate(-px, -py); f(); g.restore();
}
function drawE(e) { const air = ET[e.k].air; recoil(e, Math.round(e.x - cam.x), air ? e.y - e.h / 2 : e.y, () => drawE0(e)); }
function drawE0(e) {
  const low = e.hp < e.hpmax * .4 && e.hpmax > 4 && T % 26 < 5, x = e.x - cam.x, fl = e.f < 0, W = s => e.fl > 7 ? tinted(s, '#ffffff', .85) : e.fl > 1 ? tinted(s, '#ff2414', .5) : low ? tinted(s, '#ff2414', .3) : s;
  if (S.en[e.k] && ET[e.k].ai === 'sol' && e.st !== 'dig') { const q = S.en[e.k], sc = e.st === 'scare', s = e.hr > 3 || sc ? q.h : e.st === 'aim' || e.st === 'thr' ? q.a : q.w[(e.an * 1.4 | 0) & 1]; spr(g, W(s), x + (sc ? (e.t & 2) - 1 : 0), e.y - (e.st === 'idle' && (e.t >> 4) & 1 ? 1 : 0), fl); if (e.st === 'aim' && e.c < 14 && e.c & 2) { const X = x + e.f * (e.k === 'anu' ? 34 : 20), Y = e.y - (e.k === 'mole' ? 34 : e.k === 'cyb' ? 30 : e.k === 'anu' ? 34 : 19); g.fillStyle = '#fff'; g.fillRect(X - 2, Y, 5, 1); g.fillRect(X, Y - 2, 1, 5); } }
  else if (S.en[e.k]) drawFoe(e, W, x, fl);
  else if (e.k === 'shrimp' || e.k === 'gunner' || e.k === 'elite') { const q = S[e.k], i = e.st === 'idle' ? (e.t >> 3) & 1 : (e.an | 0) & 3; const s = e.hr > 3 && q.hurt ? q.hurt : e.st === 'scare' ? q.scare : e.st === 'aim' ? (e.k === 'shrimp' ? q.aim : q.aim) : e.st === 'thr' ? (e.k === 'shrimp' ? q.thr : q.up) : q.walk[i]; spr(g, W(s), x + (e.st === 'scare' ? (e.t & 2) - 1 : 0), e.y - (e.st === 'idle' && (e.t >> 4) & 1 ? 2 : 0), fl); if (e.st === 'aim' && e.c < 14 && e.c & 2) { g.fillStyle = '#fff'; g.fillRect(x + e.f * 16 - 2, e.y - (e.k === 'shrimp' ? 27 : 17), 5, 1); g.fillRect(x + e.f * 16, e.y - (e.k === 'shrimp' ? 29 : 19), 1, 5); } }
  else if (e.k === 'crab') { const q = S.crab; spr(g, W(e.st === 'guard' ? q.guard[(e.an | 0) & 3] : e.st === 'atk' ? q.atk : q.walk[(e.an | 0) & 3]), x + (e.st === 'wind' ? (e.t & 2) - 1 : 0), e.y, fl); }
  else if (e.k === 'puff') spr(g, W(S.puff[e.st === 'swell' ? ((e.c >> 2) & 1) + 1 : 0]), x, e.y - 10, fl);
  else if (e.k === 'jelly') { if (e.st === 'zap' || e.st === 'wind') { g.strokeStyle = e.st === 'zap' ? '#e8ffff' : '#ff9ae0'; g.globalAlpha = e.st === 'zap' ? 1 : .5; for (let k = 0; k < (e.st === 'zap' ? 3 : 1); k++) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, r = 34 + (e.st === 'zap' ? rnd(-5, 5) : 0); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, e.y - 15 + Math.sin(a) * r); } g.stroke(); } g.globalAlpha = 1; } spr(g, W(e.st === 'zap' && S.jellyZ || S.jelly[(e.t >> 3) & 3]), x, e.y - 14, fl); }
  else if (e.k === 'manta') spr(g, W(S.manta[(e.t >> 3) & 3]), x, e.y - 8, fl); else if (e.k === 'conch') spr(g, W(S.conch[e.rc > 0 ? 1 : 0]), x + (e.wind ? (e.t & 2) - 1 : 0), e.y, fl); else if (e.k === 'mine') spr(g, S.mine[(e.t >> 2) & 1], x, e.y - 7, 0); else spr(g, W(S[e.k]), x, e.y, 0);
}
/* ───────── 魔王：寄居蟹砲艦 ───────── */
function mkHermit() {
  const b = { k: 'hermit', n: '砲艦蟹', x: cam.x + VW + 110, y: 198, f: -1, hp: 170 * D.hpMul, act: 0, st: 'in', t: 0, c: 0, ca: 0, cl: 0, fl: 0, n2: 0 }; b.max = b.hp;
  b.parts = () => [{ boss: b, p: 'body', x: b.x - 36, y: b.y - 12, w: 40, h: 48, me: 1 }, { boss: b, p: 'ship', x: b.x + 24, y: b.y - 28, w: 90, h: 64 }];
  b.hit = (e, d, x, y) => { if (b.hp <= 0) return; b.hp -= d; b.fl = 3; sparks(x, y, 2); Snd.play('hit'); if (b.hp <= 0) bossDie(b); };
  b.step = () => {
    b.t++; if (b.fl > 0) b.fl--; const rg = b.hp < b.max * .5, dx = P.x - b.x; if (b.st === 'in') { b.x -= .9; b.mv = 1; if (b.t % 30 === 0) { shake = 4; Snd.play('land', 2, .5); } if (b.x < cam.x + VW - 84) { b.st = 'talk'; talk([['herm', '此路不通！想過去，先問問我這身戰艦！'], ['cat', c4('喔？是海鮮拼盤自己走過來了。', '哇，好大一盤！可以配罐頭嗎？', '螃蟹。阿婆攤子上，一斤六百。', '打擾了。借過一下，謝謝。')]], () => { b.st = 'rest'; b.c = 40; b.act = 1; Snd.music('boss', 'win'); }); } return; }
    if (b.hp <= 0) return bossDeath(b, 130, stageClear);
    b.mv = 0; const home = cam.x + VW - 84 + Math.sin(b.t * .008) * 24; let ta = -.35;
    if (b.st === 'rest') { b.x += clamp(home - b.x, -.5, .5); b.mv = 1; if (--b.c <= 0) { b.n2++; b.st = Math.abs(dx) < 86 ? 'claw' : ['arc', 'mg', 'arc', 'call'][b.n2 % 4]; b.c = b.st === 'claw' ? 40 : b.st === 'mg' ? 110 : b.st === 'arc' ? 100 : 40; if (b.st === 'claw') Snd.play('alert', 1, .5); } }
    else if (b.st === 'arc') { ta = -.9; b.c--; const n = rg ? 18 : 26; if (b.c < 76 && b.c % n === 0) { const tm = 84, tx = P.x + rnd(-26, 26); eb({ k: 's', x: b.x - 26, y: b.y - 118, vx: (tx - b.x + 26) / tm, vy: -1.7, g: .072, r: 6, mark: tx }); Snd.play('cannon', .8); FX.push({ s: S.boomS, x: b.x - 28, y: b.y - 122, t: 1, r: 0, v: 2 }); shake = 3; b.rc = 8; } }
    else if (b.st === 'mg') { b.c--; ta = .3; if (b.c > 78 && b.c % 8 === 0) sparks(b.x - 58, b.y - 40, 3, '#ff8a9a'); if (b.c < 76 && b.c % (rg ? 7 : 9) === 0) { const a = PI + Math.sin((76 - b.c) / 76 * PI * 1.5) * .34 - .04; eb({ x: b.x - 58, y: b.y - 34, vx: Math.cos(a) * 2.1 * spd(), vy: -Math.sin(a) * 2.1 * spd() }); Snd.play('nade', .5, 1.5); } }
    else if (b.st === 'claw') { b.c--; b.cl = b.c > 12 ? Math.min(1, (40 - b.c) / 20) : -1; if (b.c === 12) { shake = 7; Snd.play('boom', .8); boom(b.x - 92, b.y - 4, 'S', 0); } if (b.c < 12) each(() => { const d = P.x - b.x; if (d < 0 && d > -122 && P.y > b.y - 44) hurtP(1, -1); }); }
    else if (b.st === 'call') { b.c--; if (b.c === 20) { spawn('shrimp', cam.x - 14, { lock: 1 }); if (rg) spawn('shrimp', cam.x - 34, { lock: 1 }); Snd.play('roar', .5, 1.7); } }
    if (b.rc > 0) b.rc--; if (b.st !== 'rest' && b.c <= 0) { b.st = 'rest'; b.c = (rg ? 40 : 62) * slow(); b.cl = 0; } b.ca += (ta - b.ca) * .12;
    each(() => { if (P.x > b.x - 52 && P.y > b.y - 60) hurtP(1, -1), P.x = Math.min(P.x, b.x - 54); });
    if (!IT.length && P.w === 'P' && b.t % 500 === 0) IT.push({ k: pick(['H', 'S', 'R']), x: cam.x + VW * .3, y: -10, vx: 0, vy: 0, t: 0, air: 1 });
  };
  b.draw = () => { const x = b.x - cam.x, w = s => b.fl > 1 && b.fl & 2 ? tinted(s, '#fff', .6) : s, i = b.mv ? (b.t >> 3) & 3 : 0; const ai = ((Math.round(b.ca / (PI / 12)) % 24) + 24) % 24; if (Art.ok) { spr(g, w(S.hermit[i]), x, b.y + 2 - (b.mv && i & 1 ? 1 : 0), 1); spr(g, w(S.hGun), x + 18 + (b.rc || 0) * .5, b.y - 104, 1, -b.ca * .8); } else { spr(g, w(S.hCannon[ai]), x + 30 + (b.rc || 0) * .5, b.y - 104, 1); spr(g, w(S.hermit[i]), x, b.y + 2, 1); } const c = b.cl; spr(g, w(S.hClaw[c > 0 ? 1 : 0]), x - 44, b.y - 30 - (c > 0 ? c * 12 : 0), 1, c > 0 ? c * .9 : c < 0 ? -.42 : Math.sin(b.t * .05) * .1); };
  return b;
}
/* ───────── 魔王：水龍王 ───────── */
function mkDragon() {
  const b = { k: 'dragon', n: '水龍王', x: cam.x + VW + 80, y: 90, a: 0, side: 1, hp: 430 * D.hpMul, act: 0, st: 'in', t: 0, c: 0, mo: 0, fl: 0, ph: 1, i: 0, segs: [], th: [], sp: [], beam: null, warn: 0 }; b.max = b.hp; for (let i = 0; i < 24; i++) b.segs.push({ x: b.x + i * 15, y: b.y, a: 0 });
  const R_ = i => [18, 18, 18, 18, 18, 18, 18, 18, 18, 16.5, 16.5, 16.5, 15, 15, 15, 13, 13, 11, 11, 9, 9, 7, 7, 5][i], SI = i => [18, 16.5, 15, 13, 11, 9, 7, 5].indexOf(R_(i));
  b.parts = () => { const o = [{ boss: b, p: 'head', x: b.x - b.side * 26, y: b.y + 22, w: 74, h: 46 }]; if (b.st !== 'dash') for (let i = 1; i < 12; i++) { const s = b.segs[i]; if (inView(s.x, 0)) o.push({ boss: b, p: 'seg', x: s.x, y: s.y + 14, w: 28, h: 28 }); } return o; };
  b.hit = (e, d, x, y, src) => { if (b.hp <= 0 || b.st === 'rage') return; const m = e.p === 'head' ? 1 : .28; if (b.sF === T && e.p === 'seg' && (src === 'x' || src === 'l')) return; b.sF = T; b.hp -= d * m; if (m === 1) b.fl = 3; sparks(x, y, 2, m === 1 ? '#ffd23c' : '#8cf6ff'); if (T % 2) Snd.play('hit', m === 1 ? 1 : .4); const np = b.hp < b.max * .34 ? 3 : b.hp < b.max * .68 ? 2 : 1; if (b.hp <= 0) { b.warn = 0; b.beam = null; b.th = []; b.sp = []; bossDie(b); } else if (np > b.ph) { b.ph = np; b.st = 'rage'; b.c = 110; b.beam = null; b.warn = 0; b.i = 0; EB = []; pop(np === 3 ? '龍王暴怒！' : '龍王發怒！'); Snd.play('roar'); IT.push({ k: np === 3 ? 'L' : 'R', x: cam.x + VW / 2, y: -10, vx: 0, vy: 0, t: 0, air: 1 }, { k: 'F', x: cam.x + VW * .3, y: -40, vx: 0, vy: 0, t: 0, air: 1 }); } };
  const SEQ = { 1: ['volley', 'dash', 'volley', 'beam'], 2: ['thunder', 'volley', 'dash', 'summon', 'beam'], 3: ['tail', 'dash', 'thunder', 'beam', 'volley', 'summon'] };
  const mouth = () => [b.x - b.side * 60, b.y + 8];
  b.step = () => {
    b.t++; if (b.fl > 0) b.fl--; const L = cam.x, hx = b.side > 0 ? L + VW - 58 : L + 58; let tx = hx, ty = 96 + Math.sin(b.t * .03) * 16, sp = 2.4, mo = 0; const q = slow();
    if (b.hp <= 0) { b.x += Math.sin(b.t * .9) * 1.4; b.y = Math.min(b.y + .28, 170); b.mo = 2; bossDeath(b, 210, dragonEnd); follow(); return; }
    switch (b.st) {
      case 'in': tx = hx; sp = 1.7; if (b.t === 10) { Snd.play('roar'); shake = 9; } if (Math.abs(b.x - hx) < 3) { b.st = 'talk'; talk([['dr', '區區一隻貓，也敢闖進朕的龍宮？'], ['cat', c4('你把全世界的罐頭工廠都淹了。', '我的八百七十二罐罐頭，還來！', '你淹了一個老人家的攤子。', '失禮了。請您把海水收回去。')], ['dr', c4('……就為了罐頭？', '……就為了罐頭？', '……就為了一個攤子？', '……你就這樣走進來講道理？')], ['catS', c4('就為了罐頭。', '是八百七十二罐！', '一個攤子，就夠了。', '是的。講不通，我也準備了手雷。')]], () => { b.st = 'rest'; b.c = 50; b.act = 1; Snd.play('roar'); pop('決戰水龍王！'); shake = 10; }); } break;
      case 'talk': break;
      case 'rest': if (--b.c <= 0) { const s = SEQ[b.ph]; b.st = s[b.i++ % s.length]; b.c = 0; b.v = b.i; } break;
      case 'rage': mo = 2; sp = 1; if (b.c % 8 === 0) { shake = 7; const [x, y] = mouth(); bub(x, y, 6, 3); } if (--b.c <= 0) { b.st = 'rest'; b.c = 30; } break;
      case 'volley': { const w = 34 * q | 0, n = b.ph === 1 ? 2 : 3; mo = b.c > w * .4 ? 2 : 1; if (b.c < w) { const [x, y] = mouth(); if (b.c % 3 === 0) FX.push({ ch: 1, x, y, t: 0, v: 1 }); } else if ((b.c - w) % 44 === 0) { const k = (b.c - w) / 44; if (k < n) { const [x, y] = mouth(), a0 = Math.atan2(P.y - 14 - y, P.x - x), m = b.ph === 1 ? (k % 2 ? .5 : 1) : k % 2 ? 1.5 : 1; for (let i = -m; i <= m; i++) eb({ k: 'B', x, y, vx: Math.cos(a0 + i * .36) * 1.6 * spd(), vy: Math.sin(a0 + i * .36) * 1.6 * spd(), r: 6 }); Snd.play('torp', 1, .7); } else rest(); } b.c++; break; }
      case 'dash': { const lo = b.v % 2 === 0 || b.ph === 1 && b.i < 4, y = 198 - (lo ? 20 : 66), w = 56 * q | 0; mo = 1; if (b.c === 0) b.out = 1; b.c++; if (b.out === 1) { tx = b.side > 0 ? L + VW + 90 : L - 90; ty = y; sp = 4; if (Math.abs(b.x - tx) < 5) { b.out = 2; b.c = 1; b.warn = { y, h: 34, lo }; Snd.play('warn'); } } else if (b.out === 2) { tx = b.x; ty = y; if (b.c > w) { b.out = 3; b.warn = 0; Snd.play('roar', .8, 1.3); } } else { tx = b.x; b.x -= b.side * (5 + b.ph * .5); b.y = y; shake = Math.max(shake, 3); if (T % 2) bub(b.x, y + 10, 2, 1.4); each(() => { if (Math.abs(P.x - (b.x - b.side * 16)) < 46 && Math.abs(P.y - 15 - y) < 26) hurtP(1, -b.side); }); if (b.side > 0 ? b.x < L - 300 : b.x > L + VW + 300) { b.side *= -1; b.x = b.side > 0 ? L + VW + 120 : L - 120; b.y = 70; for (let i = 0; i < 24; i++) { b.segs[i].x = b.x + b.side * i * 14; b.segs[i].y = 70 + i * 3; } rest(); } } break; }
      case 'beam': { const lo = (b.v + b.ph) % 2 === 0, w = 58 * q | 0, y = lo ? 198 - 12 : 198 - 38; mo = b.c > w - 16 ? 2 : 1; ty = y - 8; sp = 2.2; b.c++; if (b.c < w) { const [x, yy] = mouth(); if (b.c % 2 === 0) FX.push({ ch: 1, x, y: yy, t: 0, v: 1 }); b.warn = b.c > 14 && { y, h: 18, lo }; } else if (b.c < w + (lo ? 36 : 56)) { b.warn = 0; if (b.c === w) { Snd.play('beam', 1.4); } b.y = y - 8; ty = b.y; b.beam = { y, r: 9 }; shake = Math.max(shake, 4); each(() => { const top = P.y - (P.tank ? VEH[TK.k].ph : P.cr ? 23 : 33); if (P.y > y - 7 && top < y + 7 && (mouth()[0] - P.x) * b.side > 0) hurtP(1, -b.side); }); } else { b.beam = null; if (b.ph === 3 && !b.twice) { b.twice = 1; b.v++; b.c = 0; } else { b.twice = 0; rest(); } } break; }
      case 'thunder': { mo = 2; const wv = b.ph === 3 ? 2 : 1; if (b.c % 95 === 0 && b.c / 95 < wv) { b.th = [{ x: P.x, t: 0 }]; const n = 3 + b.ph; for (let i = 0; i < n; i++) b.th.push({ x: L + 24 + (i + rnd(.2, .8)) * (VW - 48) / n, t: 0 }); b.th = b.th.filter((h, i) => !i || Math.abs(h.x - P.x) > 46); Snd.play('warn'); } b.c++; if (b.c > wv * 95) rest(); break; }
      case 'tail': { mo = 1; if (b.c % 52 === 0 && b.c < 200) { b.sp.push({ x: P.x + P.vx * 14, t: 0 }); Snd.play('alert', .8, .5); } b.c++; if (b.c > 235) rest(); break; }
      case 'summon': mo = 2; if (b.c === 20) { Snd.play('roar', .7, 1.2); if (EN.length < 4) { spawn(b.ph === 3 ? 'elite' : 'shrimp', L - 14, { lock: 1 }); spawn(b.ph === 3 ? 'elite' : 'gunner', L + VW + 14, { lock: 1 }); } IT.push({ k: P.hp < D.hp && Math.random() < .5 ? 'F' : pick(['H', 'S', 'R', 'L']), x: L + rnd(.3, .7) * VW, y: -10, vx: 0, vy: 0, t: 0, air: 1 }); } if (++b.c > 60) rest(); break;
    }
    if (b.t % 620 === 0 && P.w === 'P' && b.act) IT.push({ k: pick(['H', 'S', 'R', 'L']), x: L + rnd(.3, .7) * VW, y: -10, vx: 0, vy: 0, t: 0, air: 1 });
    b.x += clamp(tx - b.x, -sp, sp); b.y += clamp((ty - b.y) * .1, -sp, sp); b.mo += clamp(mo - b.mo, -.2, .2); follow();
    for (const h of b.th) { h.t++; const w = 46 * q | 0; h.w = w; if (h.t === w) { Snd.play('zap'); flash = 3; flashC = '#dff'; shake = 6; boom(h.x, gy(h.x) - 4, 'S', 0); } if (h.t >= w && h.t < w + 12) each(() => { if (Math.abs(P.x - h.x) < 15) hurtP(1, sgn(P.x - h.x)); }); } b.th = b.th.filter(h => h.t < h.w + 16);
    for (const s of b.sp) { s.t++; const w = 40 * q | 0; s.w = w; if (s.t === w) { Snd.play('boom', .8); shake = 6; gibs(s.x, 196, 10, ['#8460b4', '#40296e', '#b48ad4']); } if (s.t > w && s.t < w + 26) each(() => { if (Math.abs(P.x - s.x) < 17 && P.y > 198 - 96) hurtP(1, sgn(P.x - s.x)); }); } b.sp = b.sp.filter(s => s.t < s.w + 40);
  };
  const rest = () => { b.st = 'rest'; b.c = [86, 66, 48][b.ph - 1] * slow(); b.warn = 0; b.out = 0; };
  const follow = () => { let px = b.x, py = b.y; const calm = b.st !== 'dash' || b.out !== 3; for (let i = 0; i < 24; i++) { const s = b.segs[i], L = i ? R_(i) * .92 : 8; if (calm) { const wx = b.x + b.side * (i * 12 + 6), wy = b.y + Math.sin(i * .42 + b.t * .035) * Math.min(56, i * 9) + i * 2; s.x += (wx - s.x) * .03; s.y += (wy - s.y) * .05; } const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1; s.x = px + dx / d * L; s.y = py + dy / d * L; s.a = Math.atan2(py - s.y, px - s.x); px = s.x; py = s.y; } };
  b.draw = () => {
    const A = S.dr[b.ph === 3 ? 'r' : 'b'], w = s => b.fl > 1 && b.fl & 2 || (b.hp <= 0 && b.t & 4) ? tinted(s, '#fff', .55) : s, C = cam.x;
    for (const s of b.sp) { const q = s.t - s.w, up = q < 0 ? 0 : q < 5 ? q / 5 : q < 26 ? 1 : 1 - (q - 26) / 14; if (q < 0) { if (s.t & 4) { g.fillStyle = '#ff5140'; g.fillRect(s.x - C - 15, 195, 30, 3); } g.fillStyle = '#e8c4f4'; g.fillRect(s.x - C + rnd(-14, 14), 196 - rnd(8), 2, 2); } else { g.save(); g.beginPath(); g.rect(0, 0, VW, 199); g.clip(); spr(g, A.spike, s.x - C, 200 + (1 - up) * 104); g.restore(); } }
    for (let i = 23; i >= 0; i--) { const s = b.segs[i], bk = Math.cos(s.a) < 0, rot = bk ? s.a - PI : s.a; if (i === 23) spr(g, w(A.tail), s.x - C, s.y, 0, s.a, 1); if (i === 5 || i === 13) spr(g, w(A.leg), s.x - C, s.y + 8, bk, Math.sin(b.t * .06 + i) * .3); spr(g, w(A.seg[SI(i)]), s.x - C, s.y, bk, rot); }
    const x = b.x - C, fl = b.side > 0, f = -b.side; if (!Art.ok) for (const k of [0, 1]) { g.strokeStyle = b.ph === 3 ? '#ffc238' : '#e4eef6'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 9; i++) g[i ? 'lineTo' : 'moveTo'](x + f * (58 - i * 6), b.y + (k ? 2 : -10) + (k ? 1 : -1) * i * 2.4 + Math.sin(b.t * .09 - i * .6 + k * 2) * i * .8); g.stroke(); } g.lineWidth = 1;
    spr(g, w(A.head[Art.ok && b.hp <= 0 ? 3 : clamp(Math.round(b.mo), 0, 2)]), x, b.y, fl);
    if (b.beam) { const [mx] = mouth(), y = b.beam.y, r = b.beam.r + Math.sin(T * 1.3) * 1.5, X = mx - C, x0 = b.side > 0 ? 0 : X, ww = b.side > 0 ? X : VW - X; g.fillStyle = b.ph === 3 ? '#ff5a28' : '#2a90f0'; g.fillRect(x0, y - r, ww, r * 2); g.fillStyle = b.ph === 3 ? '#ffc238' : '#84e4ff'; g.fillRect(x0, y - r * .66, ww, r * 1.32); g.fillStyle = '#fff'; g.fillRect(x0, y - r * .3, ww, r * .6); for (let i = 0; i < 12; i++) g.fillRect(x0 + rnd(ww), y + rnd(-r, r) * 1.3, rnd(4, 14), 1); spr(g, S.boomS[2 + (T >> 1 & 1)], X, y); }
    if (b.warn) laneWarn(b);
    for (const h of b.th) { const X = h.x - C, G = gy(h.x); if (h.t < h.w) { g.globalAlpha = .15 + h.t / h.w * .3; g.fillStyle = '#ffe45a'; g.fillRect(X - 13, 0, 26, G); g.globalAlpha = 1; if (h.t & 4) { g.fillRect(X - 13, G - 2, 26, 2); } } else { for (const [c, W] of [['#5ad0ff', 7], ['#e8ffff', 3]]) { g.fillStyle = c; let q = X; for (let y = 0; y < G; y += 8) { const n = clamp(q + rnd(-8, 8), X - 9, X + 9); g.fillRect(Math.min(q, n) - W / 2, y, Math.abs(n - q) + W, 8); q = n; } } } }
  };
  return b;
}
function bossDie(b) { b.dt = 0; stop = 14; flash = 8; flashC = '#fff'; EB = []; for (const e of EN) if (!e.prop) killE(e, 1, 'x'); add(b.k === 'dragon' ? 50000 : 10000 + cur * 3000, b.x, b.y - 50); Snd.play('boomL'); $('boss').hidden = true; if (b.k === 'dragon') { st.won = 1; Snd.music(null); } }
function bossDeath(b, n, cb) { b.dt++; shake = Math.max(shake, 4); if (b.dt % 7 === 0) { const s = b.segs && Math.random() < .6 ? pick(b.segs.slice(0, 14)) : { x: b.x + rnd(-60, 60), y: b.y - (b.segs ? 0 : 50) + rnd(-36, 30) }; boom(s.x, s.y, Math.random() < .3 ? 'L' : 'M'); } if (b.dt === n) { boom(b.x, b.y - (b.segs ? 0 : 40), 'L'); boom(b.x - 40, b.y - 30, 'L'); boom(b.x + 40, b.y - 20, 'L'); flash = 16; flashC = '#fff'; cb(); } }
function stageClear() { // 打倒關底魔王：說兩句話，再結算
  const x = BS.x; BS = null; LK = { hold: 1, x: cam.x }; st.won = 1; EB = []; Snd.music('win', LVM(cur + 1)); reviveAll(); pop('海域打通！'); for (let i = 0; i < 10; i++) IT.push({ k: pick(['coin', 'pearl', 'can']), x: clamp(x + rnd(-60, 60), cam.x + 20, cam.x + VW - 20), y: 120, vx: rnd(-2, 2), vy: rnd(-3, -1), t: 0 });
  st.outT = 150;
}
function dragonEnd() {
  const x = clamp(BS.x, cam.x + 90, cam.x + VW - 90); BS = null; LK = { hold: 1 }; st.sm = { x, y: 120, t: 0 }; Snd.music('win', 'title'); reviveAll(); each(() => { if (P.tank) exitTank(); TK = null; });
  st.fin = () => talk([['sm', '嗚……其實朕只是氣到膨脹。你們不要再亂丟垃圾了啦。'], ['cat0', c4('……原來你這麼小一隻。', '咦，縮水了！好可愛喔！', '……還是個孩子。', '哎呀，原來是位小朋友。')], ['cat0', c4('走吧，跟本喵回家。家裡有罐頭。', '走，回家吃罐頭！我分你一半！', '走。阿婆會多留一條魚。', '請到我家坐坐。有點心喔。')], ['sm', '有鮪魚口味的嗎？']], ending);
}
function ending() { // 結局圖卡
  if (!Art.ok) return results(); show('story'); $('skip').hidden = true; talk([['tv', '海水退了。人類回家了，海邊也開始撿垃圾了。', 4], ['cat0', c4('海乾淨了，罐頭也有人分了。收工。', '八百七十二罐，找回來啦！……咦，剩八百七十罐？', '阿婆的攤子又開了。今天，她留了五條魚。', '平安招回來了。那麼，我回神社繼續上班。'), 4], ['sm', '潛水貓，明天吃什麼口味？', 4], ['cat', c4('排隊。本喵先選。', '全部口味都來一罐！', '……鮪魚。', '各位先請。'), 4]], results);
}
function results() {
  const last = cur === 5, tb = Math.max(0, 300 - (st.t / 60 | 0)) * 50, pb = st.pows * 2000, nd = st.hurt === 0 ? 30000 : 0; score += tb + pb + nd; const nb = saveBest(), pn = PS.length, pt = 100 - st.deaths / pn * 11 - st.hurt / pn * 3 - st.conts * 25 + st.pows * 2 + Math.min(20, st.bestC / 2), rk = pt >= 105 ? 'S' : pt >= 80 ? 'A' : pt >= 50 ? 'B' : 'C', m = st.t / 3600 | 0, s = String((st.t / 60 | 0) % 60).padStart(2, '0');
  const q = `dc_r${cur}_${dsel}`, old = localStorage.getItem(q); if (!old || 'SABC'.indexOf(rk) < 'SABC'.indexOf(old)) localStorage.setItem(q, rk); const c = cleared(); if (cur <= c) localStorage.setItem('dc_clear', Math.max(c, cur + 1)); const n = cur, keep = PS.map(p => ({ w: p.w, am: p.am, nd: p.nd, lives: p.lives })); show('res'); if (NET.link) NET.finish(keep);
  panel(last ? '海洋恢復和平' : STG.n + '　打通！', `<div class="rk">${rk}</div>${score.toLocaleString()} 分${nb ? '　新紀錄！' : ''}<br>時間 ${m}:${s}　最高連擊 ${st.bestC}　救出 ${st.pows}／${SPAWN.filter(q => q[1] === 'pow').length} 人　吃魚 ${st.fish || 0} 條<br>${last ? dsel < 2 ? `下一個挑戰：${DIFF[dsel + 1].n}難度` : '你已征服最高難度！' : '下一站：' + STAGES[n + 1].n}`, last ? '選關地圖' : '前往下一關', () => last ? showMap(5) : NET.link ? NET.stage(n + 1, 1) : goStage(n + 1, keep), NET.link ? '離開房間' : last ? '回主選單' : '選關地圖', () => NET.link ? NET.leave() : last ? title() : showMap());
  if (NET.link && !NET.host) { $('o1').textContent = '等房主開下一關…'; $('o1').disabled = true; }
}
/* ───────── 主迴圈 ───────── */
function step() {
  if (duo()) use(0); T++; if (TALK) { const t = TALK, s = t.s; if (t.n < s.length && T % 2 === 0) { t.n++; $('said').textContent = s.slice(0, t.n); if (t.n % 2) Snd.play('text'); } }
  if (M !== 'play') return; if (stop > 0) { stop--; return; } if (shake > 0) shake -= .5; if (flash > 0) flash--; each(() => { for (const k in Kp) if (Kp[k] > 0) Kp[k]--; }, 1); if (BS && BS.hr > 0) BS.hr--;
  if (TALK) { fxStep(); each(() => { K = {}; if (!P.dead) { P.vx *= .7; if (!P.tank) phys(P, .15); } }); if (BS && BS.st === 'talk' && BS.segs) BS.step(); camStep(); return; }
  st.t++; if (st.comboT > 0 && --st.comboT === 0) { st.combo = 0; hudCombo(); } if (st.t % 600 === 0) st.rk = clamp(st.rk + .02, D.lo, D.hi);
  if (st.t === st.introT) { if (STG.intro) talk(STG.intro, () => pop('任務開始！')); else tip('mv', '<b>方向鍵</b>移動　<b>J</b> 射擊　<b>K</b> 跳躍', '左邊搖桿移動，右邊<b>射擊</b>和<b>跳躍</b>'); if (TALK) return; }
  each(() => { if (M === 'play') playerStep(); }); if (M !== 'play') return;
  if (st.t === 330) tip('nd', '<b>L</b> 丟手雷　按住 <b>K</b> 噴射上升', '<b>手雷</b>丟炸彈，按住<b>跳躍</b>噴射上升');
  while (spawnI < SPAWN.length && SPAWN[spawnI][0] < cam.x + VW + 26) { const s = SPAWN[spawnI++]; spawn(s[1], s[0], s[2]); }
  lockStep(); for (const e of EN) if (!e.gone) { aimAt(e); enemyStep(e); } EN = EN.filter(e => !e.gone); if (BS) { aimBoss(BS); BS.step(); } use(0);
  bullets(); items(); fishStep(); fxStep(); camStep(); if (st.sm) { if (++st.sm.t === 90) st.fin(); st.sm.y = Math.min(188, st.sm.y + .7); }
  if (st.outT && --st.outT === 0) { K = {}; talk(STG.out || [['cat', '下一片海域！']], results); }
  if (T % 4 === 0) hud();
}
function lockStep() {
  if (!LK && lockI < LOCKS.length) { const l = LOCKS[lockI], x = clamp(l.x - VW / 2, 0, LEVEL - VW); if (cam.x >= x - 1) { lockI++; LK = { l, x, w: -1, c: 30 }; cam.x = x; if (l.boss) { pop('警告！'); Snd.play('warn'); EN = EN.filter(e => e.prop); EB = []; if (l.boss === 'dragon') each(() => { if (P.tank) exitTank(); }); BS = l.boss === 'hermit' ? mkHermit() : l.boss === 'dragon' ? mkDragon() : mkBoss(l.boss); if (duo()) BS.max = BS.hp *= 1.7; if (l.boss !== 'hermit') { if (l.boss === 'dragon') Snd.music('boss', 'win'); each(() => { if (P.w === 'P') giveW('H'); P.nd = Math.max(P.nd, 10); }); } } else pop('敵軍來襲！'); } }
  if (LK && LK.l && !LK.l.boss) { if (!EN.some(e => e.lock && !e.prop && e.k !== 'mine') && --LK.c <= 0) { LK.w++; LK.c = 34; const w = LK.l.waves[LK.w]; if (!w) { IT.push({ k: LK.l.drop, x: cam.x + VW / 2, y: -10, vx: 0, vy: 0, t: 0, air: 1 }); LK = null; going = 200; Snd.play('pick'); if (duo() && PS.some(p => p.out)) reviveAll(); return; } w.forEach(([k, s, y], i) => { const x = s > 0 ? cam.x + VW + 18 + i * 16 : cam.x - 18 - i * 16, dg = k === 'mole', e = spawn(k, dg ? clamp(cam.x + VW / 2 + s * (VW * .34 - i * 26), cam.x + 20, cam.x + VW - 20) : x, { y, lock: 1, dig: dg }); e.f = -s; }); } }
  if (going > 0) going--;
}
function camStep() { if (LK) { cam.x += clamp(LK.x - cam.x || 0, -2, 2); return; } let t = P.x - VW * (P.f > 0 ? .36 : .44), cap = 1e9;
  if (duo()) { // 兩隻貓都要在畫面裡：鏡頭跟著中間走；落後太久的會坐泡泡追上來
    const a = PS.filter(live2); if (!a.length) return; const hi = Math.max(...a.map(p => p.x)), lo = Math.min(...a.map(p => p.x)); t = (hi + lo) / 2 - VW * .4; cap = lo - 16;
    if (a.length > 1 && hi > cam.x + VW * .62 && lo < cam.x + 34) { if (++st.lag > 110) { st.lag = 0; each(() => { if (P.x === lo && !P.tank) { bub(P.x, P.y - 16, 14, 1.4); P.x = hi - 24; P.y = 10; P.vy = 1; P.inv = Math.max(P.inv, 70); P.gnd = 0; safeX(); bub(P.x, P.y, 14, 1.4); Snd.play('jet'); popMe('坐泡泡追上隊友！'); } }); } } else st.lag = 0;
  }
  const nx = clamp(Math.max(cam.x, cam.x + clamp((t - cam.x) * .09, 0, Math.max(0, Math.min(3.4, cap - cam.x)))), 0, LEVEL - VW); const l = LOCKS[lockI]; cam.x = l ? Math.min(nx, clamp(l.x - VW / 2, 0, LEVEL - VW)) : nx; }
function bullets() {
  const tg = targets();
  for (const b of BU) {
    use(b.o); b.l--; if (b.k === 'r') { let best = null, bd = 190; for (const e of tg) { if (e.prop) continue; const d = Math.hypot(e.x - b.x, e.y - e.h / 2 - b.y); if (d < bd) { bd = d; best = e; } } const sp = Math.min(5, Math.hypot(b.vx, b.vy) + .14); if (best) { let da = Math.atan2(best.y - best.h / 2 - b.y, best.x - b.x) - b.a; da = Math.atan2(Math.sin(da), Math.cos(da)); b.a += clamp(da, -.13, .13); } b.vx = Math.cos(b.a) * sp; b.vy = Math.sin(b.a) * sp; if (T % 3 === 0) bub(b.x, b.y, 1, .3); } if (b.k === 'c') b.vy += .04;
    for (let n = 0; n < 2 && !b.x0; n++) { b.x += b.vx / 2; b.y += b.vy / 2; for (const e of tg) if ((e.hp > 0 || e.boss) && over(e, b.x, b.y, b.r) && !(b.hs && b.hs.includes(e.boss || e))) { if (b.k === 'r' || b.k === 'c') { boom(b.x, b.y, b.k === 'c' ? 'L' : 'M'); splash(b.x, b.y, b.k === 'c' ? 40 : 26, b.d); b.x0 = 1; } else { hitE(e, b.d, b.x, b.y, sgn(b.vx), 'b'); if (b.pr) (b.hs = b.hs || []).push(e.boss || e); else b.x0 = 1; } break; } if (!b.x0 && b.y > gy(b.x)) { b.x0 = 1; if (b.k === 'r' || b.k === 'c') { boom(b.x, b.y, 'M'); splash(b.x, b.y, 26, b.d); } else sparks(b.x, gy(b.x), 2, '#fff', 1); } }
    if (!b.x0) for (const q of EB) if (q.k !== 'o' && !q.x0 && Math.abs(q.x - b.x) < q.r + 6 && Math.abs(q.y - b.y) < q.r + 6) { q.x0 = 1; if (!b.pr) b.x0 = 1; score += 20; if (q.k === 't') sparks(q.x, q.y, 5, '#fff'); else boom(q.x, q.y, 'S', 0); Snd.play('clink', .8); break; }
    for (const p of PO) if (!p.s && Math.abs(p.x - b.x) < 10 && b.y > p.y - 34 && b.y < p.y) { freeP(p); if (b.k !== 'r') b.x0 = 1; }
  } BU = BU.filter(b => !b.x0 && b.l > 0 && inView(b.x, 16) && b.y > -30);
  for (const n of GR_) { use(n.o || 0); if (T % 3 === 0) bub(n.x, n.y, 1, .2); const hit = nadeStep(n, tg); if (hit) { n.x0 = 1; boom(n.x, n.y - 6, 'L'); splash(n.x, n.y - 6, NADE.r, NADE.d); for (const p of PO) if (!p.s && Math.abs(p.x - n.x) < 40) freeP(p); } } GR_ = GR_.filter(n => !n.x0 && n.y < 320);
  use(0);
  for (const b of EB) { b.t++; b.vy += b.g; b.x += b.vx; b.y += b.vy; if (b.wv) { b.y = gy(b.x); if (b.y > 260) b.x0 = 1; } if (b.lf && b.t > b.lf) b.x0 = 1; each(() => { if (P.dead || b.x0) return; const ph = P.tank ? VEH[TK.k].ph : P.cr ? 21 : 30, pw = P.tank ? VEH[TK.k].pw : 5; if (Math.abs(b.x - P.x) < pw + b.r * .6 && b.y > P.y - ph - b.r * .5 && b.y < P.y + b.r * .4 && hurtP(1, sgn(b.vx))) { b.x0 = 1; if (b.k === 's') boom(b.x, b.y, 'M'); } }); if (!b.wv && b.y > gy(b.x) - (b.k === 's' ? 3 : 0)) { b.x0 = 1; if (b.k === 's') { if (b.pd && BS && BS.pud) BS.pud.push({ x: b.x, t: 0 }); boom(b.x, b.y, 'M'); each(() => { if (!P.dead && Math.hypot(P.x - b.x, P.y - 10 - b.y) < 24) hurtP(1); }); } else sparks(b.x, b.y, 3, '#ffb0c0', 1); } }
  EB = EB.filter(b => !b.x0 && inView(b.x, 40) && b.y > -120 && b.t < 420);
}
function freeP(p) { p.s = 1; p.t = 0; st.pows++; add(500, p.x, p.y - 40); Snd.play('pick'); }
/* 啃魚：小魚游到嘴邊就自動啃。每三條補一格血，滿血改加分；不會打斷射擊 */
const FISHN = 3;
function fishStep() {
  each(() => { if (P.eat > 0) { P.eat--; if (P.eat === 26 || P.eat === 17) { Snd.play('bite', .8, 1.15); sparks(P.x + P.f * 9, P.y - 25, 2, '#fff', .7); } } });
  if (--fishT <= 0) { // 從畫面外游進來，打魔王時少一點
    fishT = rnd(110, 210) * (BS ? 2 : 1); if (FI.filter(f => !f.d).length < 5) { const s = Math.random() < .7 ? 1 : -1, x = s > 0 ? cam.x + VW + 16 : cam.x - 16; FI.push({ x, y: gy(x) > 260 ? rnd(110, 165) : gy(x) - pick([16, 24, 30, 48, 66]), v: -s * rnd(.35, .7), k: rnd(3) | 0, p: rnd(6), t: 0, d: 0 }); }
  }
  for (const f of FI) {
    f.t++; if (f.d) { f.d++; f.y -= .35; f.x += Math.sin(f.d * .15) * .4; continue; }
    if (duo()) { const i = nearP(f.x); if (i >= 0) use(i); }
    const mx = P.x + P.f * 8, my = P.y - (P.cr ? 15 : 25), dx = f.x - mx, dy = f.y - my, near = !P.dead && !P.tank && Math.abs(dx) < 46 && Math.abs(dy) < 30;
    f.x += f.v * (near ? 1.7 : 1); f.y += Math.sin(T * .05 + f.p) * .16; const G = gy(f.x) - 9; if (G < 240 && f.y > G) f.y = G; // 靠近時會嚇到游快一點，但貓追得上
    if (near) tip('fish', '靠近<b>小魚</b>就會啃來吃，三條補一格血');
    if (!P.dead && !P.tank && P.eat < 12 && Math.abs(dx) < 17 && Math.abs(dy) < 17) {
      f.d = 1; P.eat = 36; P.ek = f.k; if (!K.fire && Math.abs(P.vx) < .3 && Math.abs(f.x - P.x) > 3) P.f = sgn(f.x - P.x); st.fish = (st.fish || 0) + 1; Snd.play('bite'); bub(f.x, f.y, 5, .8); sparks(f.x, f.y, 5, ['#ff9a3c', '#ffd84a', '#7ad8f0'][f.k], 1.2);
      if (P.hp < D.hp) { if (++P.ate >= FISHN) { P.ate = 0; P.hp++; popMe('吃飽了，補血！'); Snd.play('meow'); hud(); } } else { P.ate = 0; add(300, f.x, f.y - 14); }
    }
  }
  use(0); FI = FI.filter(f => f.d < 50 && f.x > cam.x - 40 && f.x < cam.x + VW + 40);
}
function drawFish(cx) {
  for (const f of FI) { const x = f.x - cx, up = Math.sin(f.t * .25) * .12; if (f.d) { g.globalAlpha = clamp((50 - f.d) / 25, 0, 1); spr(g, S.bone || S.fish[f.k][0], x, f.y, f.v < 0, Math.sin(f.d * .12) * .3); g.globalAlpha = 1; } else spr(g, S.food ? S.food[f.k] : S.fish[f.k][(T >> 3) & 1], x, f.y, f.v < 0, up); }
  each(() => { if (P.eat > 0 && P.ate > 0 && !P.dead) for (let i = 0; i < FISHN; i++) { const s = S.food ? S.food[0] : S.fish[2][0]; spr(g, i < P.ate ? s : tinted(s, '#0a1a2c', .85), P.x - cx + (i - 1) * 15, P.y - 56, 0, 0, 1, S.food ? .6 : 1); } }); // 頭上顯示吃了幾條
}
function items() {
  for (const p of PO) { p.t++; if (p.s === 0) each(() => { if (p.s) return; if (Math.abs(p.x - P.x) < 60) tip('pow', '<b>射擊</b>繩子救出人質，會送你武器！'); if (Math.abs(p.x - P.x) < 15 && Math.abs(p.y - P.y) < 24 && !P.dead && !P.tank && K.fire) freeP(p); }); else if (p.s === 1 && p.t === 34) { IT.push({ k: p.w, x: p.x + 14, y: p.y - 24, vx: .5, vy: -2, t: 0 }); p.s = 2; p.t = 0; } else if (p.s === 2 && p.t > 46) { p.x -= 1.8; if (p.x < cam.x - 30) p.gone = 1; } } PO = PO.filter(p => !p.gone && p.x > cam.x - 60);
  for (const i of IT) { i.t++; if (!i.fix) { i.vy = Math.min(i.air ? .8 : 2, i.vy + .08); i.x = clamp(i.x + i.vx, cam.x + 8, cam.x + VW - 8); i.vx *= .96; const f = floorAt(i.x, i.y, i.y + i.vy)[0] - (i.k.length > 1 ? 5 : 0); if (i.vy > 0 && i.y + i.vy >= f) { i.y = f; i.vy = 0; i.vx = 0; i.air = 0; } else i.y += i.vy; } if (duo()) { const n = nearP(i.x); if (n < 0) continue; use(n); } const big = i.k.length === 1, dx = P.x - i.x, dy = P.y - 16 - i.y, d = Math.hypot(dx, dy); if (P.dead) continue; if (!big && d < 46) { i.x += dx / d * 2.4; i.y += dy / d * 2.4; i.fix = 1; } if (d < (P.tank ? 34 : big ? 24 : 14) && i.t > 8) { i.gone = 1; if (big) each(() => { if (!P.dead) giveW(i.k); }); else { add({ coin: 100, can: 300, pearl: 500 }[i.k], i.x, i.y - 8); Snd.play('coin'); } } if (i.t > 1100 && !i.fix) i.gone = 1; } IT = IT.filter(i => !i.gone && i.x > cam.x - 30 && i.y < 300); use(0);
}
function fxStep() { if (THEME[secOf(cam.x + VW / 2)].lava) for (let i = (170 - T % 170) % 170; i < VW; i += 170) if (gy(cam.x + i) > 260) sparks(cam.x + i, 224, 2, '#ffb04a', 1.4); for (const f of FX) { f.t += f.s ? 1 / f.v : 1; if (f.corpse) { f.x += f.vx; f.y += f.vy; f.vy += .11; f.r += f.vr; if (f.t > 60) f.gone = 1; } else if (f.ch) { if (f.t > 14) f.gone = 1; } else if (f.t >= 14) f.gone = 1; } FX = FX.filter(f => !f.gone); for (const p of PT) { p.l--; p.x += p.vx; p.y += p.vy; if (p.k === 'b') { p.vx *= .94; p.vy = p.vy * .94 - .05; p.x += Math.sin(T * .1 + p.p) * .3; } else if (p.k === 's') { p.vx *= .92; p.vy *= .92; } else if (p.k === 'g') { p.vy += .1; p.vx *= .98; if (p.y > gy(p.x)) { p.y = gy(p.x); p.vy *= -.4; p.vx *= .6; } } else if (p.k === 'r') p.s += p.v; } PT = PT.filter(p => p.l > 0 && p.y > -20); }
/* ───────── HUD ───────── */
let hs = ''; function hud() { if (!duo()) return hud1(); const o = pi; use(ME); hud1(); use(o); const q = PS[1 - ME], t = `${CATS[q.cat].n} × ${q.lives}　` + (q.out ? '等待歸隊' : '◆'.repeat(Math.max(0, q.hp))); if ($('mate').textContent !== t) $('mate').textContent = t; $('mate').style.color = CATS[q.cat].c; }
function hud1() { const w = P.tank ? VEH[TK.k].n : WPN[P.w].n, a = P.tank ? '裝甲 ' + TK.hp : P.w === 'P' ? '無限' : P.am, k = [P.hp, P.lives, w, a, P.nd, score, BS && BS.act && BS.hp > 0 ? BS.hp | 0 : ''].join(); if (k === hs) return; hs = k; $('lives').textContent = CATS[P.cat].n + ' × ' + P.lives; if (!duo()) $('mate').textContent = ''; $('hp').innerHTML = '◆'.repeat(Math.max(0, P.hp)) + '<s>' + '◆'.repeat(Math.max(0, D.hp - Math.max(0, P.hp))) + '</s>'; $('wname').textContent = w; $('ammo').textContent = a; $('nades').textContent = P.nd; $('score').textContent = score.toLocaleString(); const b = BS && BS.act && BS.hp > 0; $('boss').hidden = !b; if (b) { $('bname').textContent = BS.n; $('bbar').style.transform = `scaleX(${BS.hp / BS.max})`; } }
function hudCombo() { const e = $('combo'); if (st.combo < 3) { e.textContent = ''; return; } const m = 1 + Math.min(4, st.combo / 5 | 0); e.textContent = `${st.combo} 連擊${m > 1 ? ' ×' + m : ''}`; e.classList.remove('k'); void e.offsetWidth; e.classList.add('k'); }
/* ───────── 繪圖 ───────── */
const DG = { 0: '757', 1: '262', 2: '717', 3: '717', '!': '222' }, FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111', '!': '010010010000010' };
function num(t, x, y, c) { x = Math.round(x - t.length * 2); y = Math.round(y); for (const p of [['#0a0a14', 1], [c, 0]]) { g.fillStyle = p[0]; for (let i = 0; i < t.length; i++) { const f = FONT[t[i]]; if (f) for (let k = 0; k < 15; k++) if (f[k] === '1') { if (p[1]) g.fillRect(x + i * 4 + k % 3 - 1, y + (k / 3 | 0) - 1, 3, 3); else g.fillRect(x + i * 4 + k % 3, y + (k / 3 | 0), 1, 1); } } } }
// 圖卡鋪滿畫面，z 放大、px/py 平移 (0~1)
function cover(im, z = 1, px = .5, py = .5) { const k = Math.max(VW / im.width, VH / im.height) * z, w = im.width * k, h = im.height * k; g.imageSmoothingEnabled = true; g.drawImage(im, (VW - w) * px, (VH - h) * py, w, h); g.imageSmoothingEnabled = false; }
// 三段遠景：珊瑚海 → 沉沒城市 → 龍宮，交界處慢慢淡入
function farBack(k, cx, al) {
  const b = Art.im[k], w = b.width / 2, h = b.height / 2, o = cx * .12; g.globalAlpha = al;
  for (let n = Math.floor(o / w); n * w - o < VW; n++) { const x = Math.round((n * w - o) * 2) / 2; if (n & 1) { g.save(); g.translate(x + w, 0); g.scale(-1, 1); g.drawImage(b, 0, -34, w, h); g.restore(); } else g.drawImage(b, x, -34, w, h); }
}
function backdrop(cx) {
  if (!Art.ok) oldBack(cx); else {
    const L = cx + VW / 2; let th = SECS[0][1], pe = 0; for (const [e, t] of SECS) { const al = pe ? clamp((L - pe + 160) / 320, 0, 1) : 1; if (al > 0) { farBack(THEME[t].bg, cx, al); if (al > .5) th = t; } pe = e; } const TH = THEME[th];
    g.globalCompositeOperation = 'lighter'; g.fillStyle = TH.ray; for (let i = 0; i < 5; i++) { const x = ((i * 113 - cx * .12) % (VW + 160) + VW + 160) % (VW + 160) - 60, q = 16 + (i * 13) % 26; g.globalAlpha = Math.max(0, .035 + .03 * Math.sin(T * .013 + i * 2)); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + q, 0); g.lineTo(x + q - 56, 215); g.lineTo(x - 90, 215); g.fill(); } g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1; const rx = Math.round(cx) / 2; g.drawImage(Wd.reef, rx * 2, 0, VW * 2, VH * 2, 0, 0, VW, VH);
    if (TH.mote) { const [c, v, z] = TH.mote; g.fillStyle = c; for (let i = 0; i < 34; i++) { const d = .4 + (i % 5) * .15, y = ((i * 71 + T * v * d) % 230 + 230) % 230, x = ((i * 97 + Math.sin(T * .01 + i) * 14 - cx * .5 * d) % (VW + 20) + VW + 20) % (VW + 20) - 10; g.globalAlpha = .25 + .45 * Math.abs(Math.sin(T * .02 + i * 1.7)); g.fillRect(x, y, z + (i % 3 ? 0 : 1), z + (i % 3 ? 0 : 1)); } g.globalAlpha = 1; }
  }
  for (const f of ambient) { f.x += f.v; const x = ((f.x - cx * .6) % (VW + 40) + VW + 40) % (VW + 40) - 20; const s = S.fish[f.k][(T >> 3) & 1]; g.globalAlpha = Art.ok ? .55 : 1; spr(g, Art.ok ? tinted(s, '#123a5c', .7) : s, x, f.y + Math.sin(T * .02 + f.p) * 5, f.v < 0); g.globalAlpha = 1; }
}
function oldBack(cx) {
  const L = cx + VW / 2, bl = (e, w = 160) => clamp((L - e + w) / (w * 2), 0, 1), a = bl(1640), b = bl(3860); g.globalAlpha = 1; g.drawImage(Wd.sky[a >= 1 ? 1 : 0], 0, 0); if (a > 0 && a < 1) { g.globalAlpha = a; g.drawImage(Wd.sky[1], 0, 0); } if (b > 0) { g.globalAlpha = b; g.drawImage(Wd.sky[2], 0, 0); } g.globalAlpha = 1;
  const im = (c, f, y) => { const x = Math.min(c.width - VW, Math.round(cx * f)); g.drawImage(c, x, 0, VW, c.height, 0, y, VW, c.height); }; im(Wd.far, .2, 0);
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = ((i * 97 - cx * .12) % (VW + 160) + VW + 160) % (VW + 160) - 60, w = 16 + (i * 13) % 26, al = (.05 + .035 * Math.sin(T * .013 + i * 2)) * (1 - b * .6); g.globalAlpha = Math.max(0, al); g.fillStyle = b > .5 ? '#e0a0ff' : '#dcfff0'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 56, 215); g.lineTo(x - 90, 215); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  im(Wd.mid, .5, 0);
}
function groundLayer(cx) {
  for (const k of Wd.kelp) { const x = k.x - cx; if (x < -20 || x > VW + 20) continue; if (Art.ok) { spr(g, tinted(S.kelp, THEME[secOf(k.x)].kc, THEME[secOf(k.x)].ka), x, gy(k.x) + 3, k.w > 2, Math.sin(T * .025 + k.p) * .06, 1, k.h / 58); continue; } const n = k.h / 3 | 0, Y = gy(k.x); for (let i = 0; i < n; i++) { g.fillStyle = k.c[i & 1]; const o = Math.sin(T * .03 + k.p + i * .35) * i * .28; g.fillRect(Math.round(x + o) + (i & 1 ? -1 : 0), Y - i * 3 - 2, k.w, 3); if (i % 3 === 1) g.fillRect(Math.round(x + o) + (i & 2 ? 2 : -3), Y - i * 3 - 3, 3, 2); } }
  if (THEME[secOf(cx + VW / 2)].lava) for (let i = 0; i < VW; i += 4) if (gy(cx + i) > 260) { const y = 224 + Math.sin((cx + i) * .06 + T * .05) * 2; g.fillStyle = '#ffd24a'; g.fillRect(i, y, 4, 2); g.fillStyle = '#ff7a1c'; g.fillRect(i, y + 2, 4, 9); g.fillStyle = '#c8320c'; g.fillRect(i, y + 11, 4, 60); }
  for (let c = Math.floor(cx / 512); c <= Math.floor((cx + VW) / 512); c++) if (Wd.ground[c]) g.drawImage(Wd.ground[c], Math.round(c * 512 - cx), 0, 512, GH);
  g.fillStyle = '#ffffff'; for (let i = 0; i < VW; i += 6) { const X = cx + i | 0, v = Math.sin(X * .05 + T * .03) + Math.sin(X * .031 - T * .022); if (v > 1.1 && gy(X) < 250) { g.globalAlpha = .28; g.fillRect(i, gy(X) + 1, 6, 1); } } g.globalAlpha = 1;
}
function ribbon(x, y, n, dir, len, c1, c2, w, ph, lift) { let px = x, py = y; for (let i = 0; i < n; i++) { const a = Math.sin(T * .12 - i * .7 + ph) * (.25 + i * .06), nx = px + dir * len * Math.cos(a), ny = py + Math.sin(a) * len + lift; g.fillStyle = i & 1 && c2 ? c2 : c1; const W = Math.max(1, w - (w > 3 ? 0 : i * .3)); g.fillRect(Math.round(Math.min(px, nx)) - 0, Math.round(ny - W / 2), Math.ceil(len) + 1, Math.round(W)); px = nx; py = ny; } }
function drawP() {
  const x = Math.round(P.x - cam.x), f = P.f;
  if (Art.ok && !P.tank) return drawCat(x, f);
  if (P.dead) { if (P.dead < 46) { spr(g, S.legJump[0], x, P.y, f < 0, -f * P.dead * .05); spr(g, S.catUp[2], x, P.y - 9, f < 0, -f * P.dead * .05); } else { g.globalAlpha = clamp((105 - P.dead) / 40, 0, .9); spr(g, S.ghost, x + Math.sin(P.dead * .1) * 6, P.y - (P.dead - 46) * 1.1, f < 0); g.globalAlpha = 1; } return; }
  if (P.tank && TK.k !== 'tank') return drawV(Math.round(TK.x - cam.x), 1);
  if (P.tank) { const t = TK, X = Math.round(t.x - cam.x), w = s => t.fl > 0 ? tinted(s, '#fff', .7) : s; const by = Math.abs(t.vx) > .3 && T & 4 ? -1 : 0, R = Art.ok ? 33 : 24, gun = () => { if (Art.ok) spr(g, w(S.tankBar), X + f * 4, t.y - 32 + by, f < 0, f * P.ang); else spr(g, w(S.tankGun[((Math.round(P.ang / (PI / 12)) % 24) + 24) % 24]), X + f * 4, t.y - 32, f < 0); }; if (!Art.ok) { spr(g, w(S.catFace), X - f * 4, t.y - 34, f < 0); gun(); } const tn = ((t.tr | 0) % 4 + 4) % 4; spr(g, w(ride(P.cat, tn < 2 ? 'tank0' : 'tank1', S.tank[tn])), X, t.y + by, f < 0); if (Art.ok) gun(); if (P.mz) spr(g, S.muz[3 - P.mz], X + f * (4 + Math.cos(P.ang) * R), t.y - 32 + Math.sin(P.ang) * R, f < 0, f * P.ang); return; }
  if (P.inv > 0 && P.inv % 6 < 2 && !TALK) return; const cr = P.cr ? 5 : 0, sq = P.sq > 2 ? 1 : 0, y = Math.round(P.y), uy = y - 9 + cr + P.bob + sq + (P.gnd && !P.vx && (T >> 5) & 1 ? 1 : 0), mv = Math.abs(P.vx);
  ribbon(x - f * 5, y - 10 + cr, 6, -f, 2.6, '#151622', '#3b3f55', 3, 1, P.gnd ? -.9 : .6); ribbon(x - f * 4, uy - 11, 6, -f, 3, '#c8262a', '#ee5140', 3.4, 0, mv > .5 ? -.1 : P.vy > .5 ? -1.4 : .7);
  const lg = P.cr ? S.legCrouch[0] : !P.gnd ? (P.vy < .3 ? S.legJump[0] : S.legFall[0]) : mv > .3 ? S.legRun[(P.run * 2.2 | 0) & 7] : S.legIdle[0]; spr(g, lg, x, y, f < 0); spr(g, S.catUp[st.fireT || P.w !== 'P' ? 1 : 0], x, uy, f < 0);
  const ai = ((Math.round(P.ang / (PI / 12)) % 24) + 24) % 24, rc = P.rec ? Math.min(2, P.rec) : 0; spr(g, S.gun[P.w][ai], x + f - f * Math.round(Math.cos(P.ang) * rc), uy - 8 - Math.round(Math.sin(P.ang) * rc), f < 0); const [mx, my, a] = muzzle(); if (P.mz && P.w !== 'L') spr(g, S.muz[3 - P.mz], mx - cam.x, my, f < 0, f * a);
  drawAids(x, y, f, mx, my, a); if (P.jet) { g.fillStyle = T & 2 ? '#fff' : '#8cf0f4'; g.fillRect(x - f * 8 - 1, y - 9 + cr, 3, 4 + (T & 3)); }
}
// 雷射光束、貓爪、噴射燃料條
function drawAids(x, y, f, mx, my, a) {
  if (P.beam) { const c = Math.cos(a) * f, s = Math.sin(a); for (const [col, w] of [['#2a90f0', 6], ['#8cf6ff', 3], ['#ffffff', 1]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(mx - cam.x, my); for (let i = 1; i < 15; i++) g.lineTo(mx - cam.x + c * i * 20 - s * rnd(-3, 3), my + s * i * 20 + c * rnd(-3, 3)); g.stroke(); } g.lineWidth = 1; }
  if (P.claw > 4) spr(g, S.claw[clamp((14 - P.claw) / 3 | 0, 0, 2)], x + f * 6, y, f < 0);
  if (P.fuel < 48 && !P.gnd) { g.fillStyle = '#0a0a14'; g.fillRect(x - 11, y + 5, 22, 4); g.fillStyle = P.fuel > 14 ? '#58f0ff' : '#ff5a4a'; g.fillRect(x - 10, y + 6, P.fuel / 48 * 20, 2); }
}
function drawCat(x, f) {
  const Q = S.skin[P.cat] || S.skin[0];
  if (P.dead) { if (P.dead < 46) spr(g, Q.cat[42], x, P.y, f < 0, -f * Math.min(P.dead, 16) * .03); else { g.globalAlpha = clamp((105 - P.dead) / 60, 0, .75); spr(g, tinted(Q.cat[0], '#dff6ff', .75), x + Math.sin(P.dead * .1) * 6, P.y - (P.dead - 46) * 1.1, f < 0); g.globalAlpha = 1; } return; }
  if (P.inv > 0 && P.inv % 6 < 2 && !TALK) return; const p = aimPose(), mv = Math.abs(P.vx) > .3, row = !P.gnd ? 9 : mv ? 1 + ((P.run * 2.2 | 0) & 7) : 0, i = p > 3 ? 36 + p : row * 4 + (p === 0 && P.ncd > 5 ? 3 : p), y = Math.round(P.y), rc = P.rec ? Math.min(2, P.rec) * .5 : 0;
  if (P.jet) { g.fillStyle = T & 2 ? '#fff' : '#8cf0f4'; g.fillRect(x - f * 11 - 1, y - 17, 3, 5 + (T & 3)); }
  const wc = Q.catW[P.w], cs = !wc || i > 40 || i < 40 && (i & 3) === 3 ? Q.cat[i] : wc[i === 40 ? 3 : i], ea = P.eat > 0 && Q.catE && !(K.fire && P.eat < 24) ? Q.catE[P.eat <= 9 && row === 0 ? 3 : row * 4 + (P.eat > 30 ? 0 : P.eat > 18 ? 1 : 2)] : 0; spr(g, ea || cs, x - f * rc, y, f < 0, 0, P.sq > 2 ? .94 : 1); const [mx, my, a] = muzzle(); if (P.mz && P.w !== 'L') spr(g, S.muz[3 - P.mz], mx - cam.x, my, f < 0, f * a);
  drawAids(x, y, f, mx, my, a);
}
// 雙人時，頭上的箭頭標出兩隻貓；自己的有白邊
function drawAll() { if (!duo()) return drawP(); for (const i of [1 - ME, ME]) { if (PS[i].out) continue; use(i); drawP(); if (P.dead) continue; const x = Math.round(P.x - cam.x), y = Math.round(P.y - (P.tank ? VEH[TK.k].ph + 32 : P.eat > 0 ? 78 : 65)); for (const [c, o] of i === ME ? [['#0a1020', 2], ['#fff', 1], [CATS[P.cat].c, 0]] : [['#0a1020', 1], [CATS[P.cat].c, 0]]) { g.fillStyle = c; for (let k = 0; k < 5 + o; k++) g.fillRect(x - 4 - o + k, y + 6 - o + k, 9 + o * 2 - k * 2, 1); } } use(ME); }
function draw() {
  if (duo()) use(PS[ME].out ? 1 - ME : ME);
  g.imageSmoothingEnabled = false; if (M === 'title' || M === 'cats' || M === 'net') return drawTitle(); if (M === 'story' || st.scene === 4) return drawStory(st.scene);
  const cx = Math.round(cam.x), sx = shake > 0 ? Math.round(rnd(-shake, shake) * .6) : 0, sy = shake > 0 ? Math.round(rnd(-shake, shake) * .5) : 0, rx = cam.x; cam.x = cx; backdrop(cx); g.save(); g.translate(sx, sy - OY); const bd = () => { const k = (BS.hr || 0) / 10 * (BS.hm || 1); g.save(); g.translate((BS.hd || 1) * 4 * k + (BS.hr & 2 ? k : -k) * 1.5, 0); BS.draw(); g.restore(); }; if (BS && BS.k === 'dragon') bd();
  groundLayer(cx); if (BS && BS.k === 'dragon' && BS.beam) { } if (BS && BS.k !== 'dragon') bd();
  for (const p of PO) spr(g, p.s === 0 ? S.pow.tied[(p.t >> 4) & 1] : p.s === 1 ? S.pow.free[(p.t >> 2) & 1] : p.t < 46 ? S.pow.salute : S.pow.free[(p.t >> 2) & 1], p.x - cx, p.y, !Art.ok && p.s === 2 && p.t > 46); each(() => { if (TK && !P.tank) { if (TK.k !== 'tank') drawV(TK.x - cx, 0); else if (Art.ok) { spr(g, S.tankE, TK.x - cx, TK.y); spr(g, S.tankBar, TK.x - cx + 4, TK.y - 32); } else { spr(g, S.tankGun[0], TK.x - cx + 4, TK.y - 32); spr(g, S.tank[0], TK.x - cx, TK.y); } if (T & 16) { g.fillStyle = '#ffd23c'; for (let k = 0; k < 6; k++) g.fillRect(TK.x - cx - 6 + k, TK.y - 66 + k, 12 - k * 2, 1); } } }, 1);
  for (const e of EN) if (inView(e.x, 60)) drawE(e); if (st.sm) spr(g, S.drSmall[(st.sm.t >> 4) & 1], st.sm.x - cx, st.sm.y, st.sm.x > P.x);
  for (const i of IT) { const s = S.crate[i.k] || (i.k === 'coin' ? S.coin[(i.t >> 2) & 3] : i.k === 'pearl' ? S.pearl[(i.t >> 3) & 1] : S.can); if (i.t > 960 && i.t & 4 && !i.fix) continue; if (i.air) { g.strokeStyle = '#e8ffff'; g.beginPath(); g.arc(i.x - cx, i.y - 9, 17, 0, 6.3); g.stroke(); } spr(g, s, i.x - cx, i.y - (i.k.length === 1 && !i.air ? Math.round(Math.sin(i.t * .1) + 1) : 0)); }
  drawFish(cx); drawAll(); for (const n of GR_) spr(g, S.gren[(n.t >> 2) & 3], n.x - cx, n.y); for (const b of BU) { const a = Math.atan2(b.vy, b.vx); if (b.k === 'p') spr(g, S.pel, b.x - cx, b.y); else b.k === 'z' ? (g.fillStyle = '#2ad070', g.save(), g.translate(b.x - cx, b.y), g.rotate(a), g.fillRect(-9, -2, 18, 4), g.fillStyle = '#eafff0', g.fillRect(-8, -1, 16, 2), g.restore()) : spr(g, b.k === 'r' ? S.torp[(T >> 1) & 1] : b.k === 'c' ? S.shellP : S.bul, b.x - cx, b.y, 0, a); }
  for (const f of FX) { if (f.corpse) { if (f.t > 40 && f.t & 2) continue; spr(g, f.corpse, f.x - cx, f.y + 14, f.fl === undefined ? f.vx > 0 : f.fl, f.r); } else if (f.ch) { const a = f.r = f.r || rnd(6.28), d = (14 - f.t) * 2.4; g.fillStyle = f.t & 1 ? '#fff' : '#84e4ff'; g.fillRect(f.x - cx + Math.cos(a) * d, f.y + Math.sin(a) * d, 2, 2); } else spr(g, f.s[Math.min(13, f.t | 0)], f.x - cx, f.y); }
  for (const b of EB) { if (b.mark && b.t & 4) { g.fillStyle = '#ff5140'; const Y = gy(b.mark); g.fillRect(b.mark - cx - 9, Y - 1, 18, 2); g.fillRect(b.mark - cx - 1, Y - 6, 2, 6); } if (b.wv) drawWave(b, b.x - cx); else if (b.sp) { const q = b.sp.length ? b.sp[(b.t >> 2) & 1] : b.sp; spr(g, q, b.x - cx, b.y, 0, b.ro ? b.t * b.ro : 0, 1, b.sc || 1); } else if (b.k === 't') spr(g, S.trident, b.x - cx, b.y, 0, Math.atan2(b.vy, b.vx)); else spr(g, b.k === 's' ? S.eshell : b.k === 'B' ? S.ebB[(b.t >> 2) & 1] : S.eb[(b.t >> 2) & 1], b.x - cx, b.y); }
  for (const p of PT) { const x = p.x - cx; if (p.k === 'b') spr(g, S.bub[p.s], x, p.y); else if (p.k === 't') { if (p.t === '!') { const X = Math.round(x) - 2, Y = Math.round(p.y) - 6; g.fillStyle = '#10121c'; g.fillRect(X - 1, Y - 1, 6, 16); g.fillStyle = p.c; g.fillRect(X, Y, 4, 9); g.fillRect(X, Y + 11, 4, 3); } else num(p.t, x, p.y, p.c); } else if (p.k === 'h') { const R = p.s * (1.15 - Math.abs(p.l - 4) * .16); g.save(); g.translate(x, p.y); g.rotate(p.r); for (const [c, q] of [['#ff9a2a', 1], ['#fff', .62]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * PI / 6, w = (i & 1 ? .34 : 1) * R * q; g.lineTo(Math.cos(a) * w, Math.sin(a) * w); } g.fill(); } g.restore(); } else if (p.k === 'r') { g.strokeStyle = '#e8ffff'; g.globalAlpha = p.l / 14; g.lineWidth = 2; g.beginPath(); g.arc(x, p.y, p.s, 0, 6.3); g.stroke(); g.globalAlpha = 1; g.lineWidth = 1; } else { g.fillStyle = p.c; const s = p.s || 1; g.fillRect(Math.round(x), Math.round(p.y), s, s); } }
  if (Art.ok) gloom(cx); g.restore(); cam.x = rx;
  if (going > 0 && going % 40 < 26) { g.fillStyle = '#10121c'; const X = VW - 62, Y = 96; for (const [c, o] of [['#3a0d12', 2], ['#ffd23c', 0]]) { g.fillStyle = c; g.fillRect(X - o, Y - 4 - o, 24 + o * 2, 9 + o * 2); for (let k = 0; k < 12 + o; k++) g.fillRect(X + 24 + k, Y - 12 + k - o, 1, Math.max(0, 25 - k * 2 + o * 2)); } }
  if (flash > 0) { g.globalAlpha = Math.min(.75, flash * .09); g.fillStyle = flashC; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; } if (P.hp === 1 && D.hp > 1 && !P.dead) { g.globalAlpha = .22 + .14 * Math.sin(T * .12); g.fillStyle = '#ff2a2a'; g.fillRect(0, 0, VW, 4); g.fillRect(0, VH - 4, VW, 4); g.fillRect(0, 0, 4, VH); g.fillRect(VW - 4, 0, 4, VH); g.globalAlpha = 1; }
}
// 海溝很黑，只有貓的頭燈照得到的地方是亮的
let DARK; function gloom(cx) {
  const L = cx + VW / 2; let a = 0, pe = 0; for (const [e, t] of SECS) { if (THEME[t].dark) a = Math.min(1, pe ? (L - pe + 160) / 320 : 1, (e - L + 160) / 320); pe = e; } if (a <= 0) return;
  if (!DARK) { DARK = mkC(540, 300); const c = DARK.getContext('2d'), G = c.createRadialGradient(270, 150, 24, 270, 150, 150); G.addColorStop(0, '#02061800'); G.addColorStop(.45, '#0206183c'); G.addColorStop(1, '#020618b0'); c.fillStyle = G; c.fillRect(0, 0, 540, 300); }
  g.globalAlpha = a; g.imageSmoothingEnabled = true; g.drawImage(DARK, P.x - cx - VW * 1.05, P.y - 20 - 300, VW * 2.1, 600); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
}
function drawWave(b, x) { const r = b.r * Math.min(1, b.t / 6), c = STG.z === 4 ? ['#ff6a1c', '#ffd24a'] : ['#7ac8f0', '#ffffff'], s = sgn(b.vx); for (let i = 0; i < 3; i++) { const h = r * (1.7 - i * .45), X = x - s * i * 8; g.fillStyle = c[0]; g.beginPath(); g.moveTo(X - 7, b.y + 1); g.lineTo(X + s * 5, b.y - h); g.lineTo(X + 7, b.y + 1); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.moveTo(X - 3, b.y + 1); g.lineTo(X + s * 4, b.y - h * .7); g.lineTo(X + 4, b.y + 1); g.fill(); } }
let LOGO; function mkLogo() {
  LOGO = mkC(VW, 110); const c = LOGO.getContext('2d', { willReadFrequently: true }), F = z => `900 ${z}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const put = (t, z, y, cs) => { c.font = F(z); for (const [w, col, o] of [[z * .3, '#0a1020', 3], [z * .24, '#7a1420', 2], [z * .1, '#fff4d8', 0]]) { c.lineWidth = w; c.strokeStyle = col; c.strokeText(t, VW / 2, y + o); } const G = c.createLinearGradient(0, y - z / 2, 0, y + z / 2); cs.forEach((q, i) => { G.addColorStop(i / cs.length, q); G.addColorStop((i + .98) / cs.length, q); }); c.fillStyle = G; c.fillText(t, VW / 2, y); };
  const z = Math.min(58, VW / 5.6); put('潛水貓', z, 38, ['#ffe45a', '#ffc22c', '#f8901c', '#e4521c', '#b82420']); put('龍王覺醒', z * .42, 38 + z * .86, ['#dcffff', '#7ae0f0', '#2a9ad0', '#1c5fa0']); const im = c.getImageData(0, 0, VW, 110), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 120 ? 255 : 0; c.putImageData(im, 0, 0);
}
function drawTitle() {
  const port = VW < 340; if (Art.ok) {
    cover(Art.im.story0, 1.08 + Math.sin(T * .006) * .03, port ? .56 : .5 + Math.sin(T * .004) * .3, .3); const G = g.createLinearGradient(0, 0, 0, VH); G.addColorStop(0, '#04101cd0'); G.addColorStop(.4, '#04101c20'); G.addColorStop(.75, '#04101c60'); G.addColorStop(1, '#04101cf0'); g.fillStyle = G; g.fillRect(0, 0, VW, VH);
    if (M === 'title') { spr(g, S.bigs[csel] || S.catBig, VW * (port ? .22 : .17), VH - 14 + Math.sin(T * .04) * 2, 0); g.drawImage(LOGO, 0, port ? 4 : 2); }
    if (T % 9 === 0) PT.push({ k: 'b', x: cam.x + rnd(VW), y: VH, vx: 0, vy: -1, s: rnd(4) | 0, l: 200, p: rnd(6) }); fxStep(); for (const p of PT) if (p.k === 'b') spr(g, S.bub[p.s], p.x - cam.x, p.y); return;
  }
  backdrop(2300 + T * .25); g.globalAlpha = .4; g.fillStyle = '#0a0a2c'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; const x = VW * .77, y = 118 + Math.sin(T * .02) * 5; for (let i = 13; i >= 0; i--) { const X = x + 26 + i * 15 * (port ? .8 : 1), Y = y + 14 + Math.sin(i * .6 + T * .025) * (10 + i * 5), s = S.dr.b.seg[Math.min(6, i / 2 | 0)]; spr(g, s, X, Y, 1, Math.sin(i * .6 + T * .025) * .4, 1, 1.35); }
  spr(g, S.drBig, x, y, 1, Math.sin(T * .02) * .04); const cy = VH - 4; g.fillStyle = '#0c0a24'; for (let i = 0; i < VW; i++) g.fillRect(i, VH - 18 - vnoise(i / 14, 4) * 14 - (i < VW * .45 ? 8 : 0), 1, 60); spr(g, S.catBig, VW * (port ? .2 : .17), VH - 26 + Math.round(Math.sin(T * .04)), 0); g.drawImage(LOGO, 0, port ? 4 : 2);
  if (T % 9 === 0) PT.push({ k: 'b', x: cam.x + rnd(VW), y: VH, vx: 0, vy: -1, s: rnd(4) | 0, l: 200, p: rnd(6) }); fxStep(); for (const p of PT) if (p.k === 'b') spr(g, S.bub[p.s], p.x - cam.x, p.y);
}
function drawStory(n) {
  if (Art.ok) { // 圖卡：慢慢推近，換卡時閃白
    if (st.card !== n) { st.card = n; st.cardT = T; } const t = T - st.cardT, z = 1.02 + Math.min(t, 600) * .00022, q = [[.5, .35], [.4 + Math.min(t, 600) * .0004, .5], [.5, .3], [.45, .4], [.5, .3], [.62, .3], [.5, .3], [.5, .3], [.5, .3]][n]; cover(Art.im[SCENES[n]] || Art.im.story1, z, q[0], q[1]);
    if (n === 1 && t < 90) { const s = (90 - t) / 30; g.drawImage(cv, 0, 0, cv.width, cv.height, rnd(-s, s), rnd(-s, s), VW, VH); } if (n === 3) for (let i = 0; i < 9; i++) spr(g, S.bub[i % 5], (i * 61 + T * .3) % VW, VH - (T * 1.4 + i * 47) % VH);
    if (t < 14) { g.globalAlpha = 1 - t / 14; g.fillStyle = n ? '#fff' : '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; } return;
  }
  if (n === 0) { g.fillStyle = '#050a1c'; g.fillRect(0, 0, VW, VH); g.globalAlpha = .55 + .25 * Math.sin(T * .06); spr(g, S.drBig, VW * .42, 96, 0); g.globalAlpha = 1; if (T % 50 < 4) { g.fillStyle = '#ff3a3a'; g.globalAlpha = .25; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; } }
  else if (n === 1) { backdrop(2300 + T * .2); const y = 60 + Math.sin(T * .03) * 6; g.fillStyle = '#ffb488'; g.fillRect(0, 0, VW, y); g.fillStyle = '#ffe0b0'; g.beginPath(); g.arc(VW * .7, y, 26, 0, 7); g.fill(); g.drawImage(Wd.sky[1], 0, y, VW, 40, 0, y, VW, 40); g.fillStyle = '#fff'; for (let i = 0; i < VW; i += 5) g.fillRect(i, y + Math.sin(i * .08 + T * .1) * 3, 5, 2); const p = Wd.mid; g.drawImage(p, 1100, 60, VW, 200, 0, 40, VW, 200); }
  else { backdrop(n === 2 ? 600 : 900 + T * 2); if (n === 3) for (let i = 0; i < 8; i++) spr(g, S.bub[i % 5], (i * 61 + T) % VW, VH - (T * 3 + i * 47) % VH); spr(g, S.catBig, VW * .45, n === 2 ? 158 : 128 + Math.sin(T * .1) * 5, 0, n === 3 ? .35 : 0, 1, 1); }
}
let last = 0, acc = 0, LOOP = true;
function frame(t) { requestAnimationFrame(frame); if (!LOOP) return; acc += Math.min(100, t - last); last = t; let n = 0; if (NET.on) { if (NET.run()) draw(); return; } while (acc >= 16.6 && n++ < 5) { acc -= 1000 / 60; step(); } if (acc < -17) acc = 0; if (n) draw(); }

window.STEP = () => step();
$('cback').onclick = () => { Snd.play('ui'); NET.link ? NET.leave() : title(); };
