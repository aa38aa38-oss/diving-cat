'use strict';
/* Gemini 生成的圖。畫布用 2 倍密度，所以圖檔的 2 點 = 遊戲裡的 1 格。缺圖時會自動退回程式畫的舊圖。 */
const Art = { im: {}, ok: 0 };
const ART = { cat: 'png', shrimp: 'png', coral0: 'png', coral1: 'png', coral2: 'png', kelp: 'png', barrel: 'png', box: 'png', ledge: 'png', tied: 'png', sci: 'png', items: 'png', catbig: 'png', face0: 'png', face1: 'png', face2: 'png', facedr: 'png', ground: 'png', coralsea: 'jpg', city: 'jpg', palace: 'jpg', groundc: 'png', groundp: 'png', catH: 'png', catS: 'png', catR: 'png', catL: 'png', catE: 'png', food: 'png', foes: 'png', dragon: 'png', hermit: 'png', props: 'png', scene: 'png', fx: 'png', crates: 'png', story0: 'jpg', story1: 'jpg', heroes: 'png' };
const getArt = (k, ext) => Art.im[k] ? Promise.resolve(1) : new Promise(r => { const i = new Image(); i.onload = () => { Art.im[k] = i; r(1); }; i.onerror = () => r(0); i.src = `art/${k}.${ext}`; });
/* 第二到第五關的圖等到要玩時才載入，開場比較快 */
const START = { 1: { bgIce: 'jpg', grIce: 'png', s2: 'png', veh: 'png' }, 2: { bgTrench: 'jpg', bgLab: 'jpg', grTrench: 'png', grLab: 'png', s3: 'png', veh: 'png' }, 3: { bgCore: 'jpg', grCore: 'png', s4: 'png', veh: 'png' }, 4: { bgRuin: 'jpg', grRuin: 'png', s5: 'png', veh: 'png' } };
function loadStageArt(n, tick = () => {}) {
  const q = START[n]; if (!q) return Promise.resolve(true); if (!Art.ok) return Promise.resolve(false); const ks = Object.keys(q); let i = 0;
  return Promise.all(ks.map(k => getArt(k, q[k]).then(ok => { tick(++i / ks.length); return ok; }))).then(a => { if (!a.every(Boolean)) return false; applyStage(n + 1); return true; });
}
const AT = (k, n) => { const [x, y, w, h, ax, ay] = ATL[k][n]; return cut(Art.im[k], x, y, w, h, ax, ay); };
const EN_ART = { pen: 2, wal: 2, nar: 2, cyb: 3, mut: 3, drone: 3, ang: 3, eel: 3, squ: 3, mole: 4, sala: 4, bat: 4, anu: 5, ali: 5, ufo: 5, scab: 5 };
const BOSS_FACE = { walrus: [2, 'boss0', 6, 42, 170], octo: [3, 'boss0', 66, 78, 178], golem: [4, 'boss0', 78, 22, 124], phar: [5, 'boss1', 62, 0, 100] };
function applyStage(z) {
  if (!S.v) { S.v = {}; for (const k of ['sub', 'drill', 'ufoP']) S.v[k] = [AT('veh', k), AT('veh', k + 'E')]; } if (S.z[z]) return; const q = S.z[z] = {}, A = ATL['s' + z]; for (const n in A) q[n] = AT('s' + z, n);
  for (const k in EN_ART) if (EN_ART[k] === z) { const w0 = q[k + '0'] || q[k], w1 = q[k + '1'] || w0; S.en[k] = { w: [w0, w1], a: q[k + 'A'] || w0, h: q[k + 'H'] || w0 }; }
  for (const k in BOSS_FACE) { const [b, n, x, y, d] = BOSS_FACE[k]; if (b !== z) continue; const c = document.createElement('canvas'), a = A[n]; c.width = c.height = 102; c.getContext('2d').drawImage(Art.im['s' + z], a[0] + x, a[1] + y, d, Math.min(d, a[3] - y), 0, 0, 102, 102 * Math.min(d, a[3] - y) / d); S.bf[k] = { c, w: 102, h: 102, ax: 51, ay: 51 }; }
}
S.z = {}; S.en = {}; S.bf = {};
function loadArt(tick) {
  const names = Object.keys(ART); let n = 0;
  return Promise.all(names.map(k => getArt(k, ART[k]).then(() => tick(++n / names.length)))).then(() => { Art.ok = names.every(k => Art.im[k]) ? 1 : 0; });
}
// 從圖集切一格；ax/ay 是腳底位置（圖檔像素）
function cut(im, x, y, w, h, ax, ay, k = 2, kx) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return { c, w: w / k, h: h / k, ax: ax / k, ay: ay / k }; }
const whole = (k, d = 2) => { const i = Art.im[k]; return cut(i, 0, 0, i.width, i.height, i.width / 2, i.height, d); };
// 一隻貓的全部動作圖：基本、四種武器、啃魚
function mkSkin(n) { const A = Art.im, f = (k, m) => Array.from({ length: m }, (_, i) => cut(A[k], i % 4 * 117, (i >> 2) * 102, 117, 102, 58, 98)), q = { cat: f(n, 44), catW: {}, catE: f(n + 'E', 40) }; for (const w of 'HSRL') q.catW[w] = f(n + w, 40); return q; }
// 載具裡坐的是選到的那隻貓：在原圖上蓋掉頭和圍巾
const RIDE = { drill: [0, 45], sub: [1, 62], ufoP: [2, 48], tank0: [3, 56], tank1: [4, 56] }, rideC = {};
function ride(c, k, s) {
  if (!c || !Art.ok || !RIDE[k]) return s; const id = c + k; if (rideC[id]) return rideC[id]; const [i, x] = RIDE[k], q = document.createElement('canvas'), t = q.getContext('2d'); q.width = s.c.width; q.height = s.c.height; t.drawImage(s.c, 0, 0);
  t.drawImage(Art.im.heroes, 556 + i % 3 * 74, (c - 1) * 270 + (i / 3 | 0) * 60, 74, 60, x, 0, 74, 60); return rideC[id] = Object.assign({}, s, { c: q });
}
// 另外三隻貓：選到才載入動作圖
function loadCat(c) { if (!c || !Art.ok || S.skin[c]) return Promise.resolve(true); const n = 'c' + c; return Promise.all(['', 'H', 'S', 'R', 'L', 'E'].map(w => getArt(n + w, 'png'))).then(a => { if (!a.every(Boolean)) return false; S.skin[c] = S.skin[c] || mkSkin(n); return true; }); }
const SHEET = { sci: [60, 76, 30, 75], items: [35, 34, 17, 33] }; // 每格寬、高、腳底 x、腳底 y
/* 貓：每列一種下半身（站、跑 0~7、跳），每欄一種上半身（平舉、斜上、朝上、丟手雷）；最後一列是蹲、空中朝下、倒地 */
const POSE = [[18, -24.7], [16, -34], [7, -41.5], [18, -24.7], [19, -18.5], [12, -7]]; // 各瞄準動作的槍口位置
function applyArt() {
  if (!Art.ok) return; const A = Art.im;
  S.skin = [mkSkin('cat')]; S.cat = S.skin[0].cat;
  const sh = r => { const f = Array.from({ length: 8 }, (_, i) => cut(A.shrimp, i * 92, r * 81, 92, 81, 47, 80)); return { walk: f.slice(0, 4), aim: f[4], thr: f[5], up: f[5], scare: f[6], hurt: f[7] }; };
  S.shrimp = sh(0); S.gunner = sh(1); S.elite = sh(2);
  S.reef = [whole('coral0'), whole('coral1'), whole('coral2')]; S.kelp = whole('kelp'); S.ledge = whole('ledge'); S.barrel = whole('barrel'); S.box = whole('box');
  const t = whole('tied'); S.pow.tied = [t, Object.assign({}, t, { ay: t.ay + .5 })];
  const face = k => cut(A[k], 0, 0, 102, 102, 51, 51, 1); S.catPort = [face('face0'), face('face1'), face('face2')]; S.drPort = S.drPortR = face('facedr'); S.catBig = whole('catbig');
  const q = SHEET.sci, s = i => cut(A.sci, i * q[0], 0, q[0], q[1], q[2], q[3]); S.pow.free = [s(0), s(1)]; S.pow.salute = s(2); S.pow.cheer = s(3);
  const u = SHEET.items, v = i => cut(A.items, i * u[0], 0, u[0], u[1], u[2], u[3]); S.can = v(0); const coin = v(1); S.coin = [1, .7, .2, .7].map(k => { const c = document.createElement('canvas'); c.width = coin.c.width; c.height = coin.c.height; const w = c.width * k; c.getContext('2d').drawImage(coin.c, (c.width - w) / 2, 0, w, c.height); return Object.assign({}, coin, { c }); }); S.pearl = [v(2), v(2)]; for (const k of [...S.coin, ...S.pearl]) k.ay = k.h / 2 + 2;
  const F = n => AT('foes', n), H = n => AT('hermit', n), Q = n => AT('props', n), Z = n => AT('scene', n);
  S.bigs = [S.catBig]; S.ports = [S.catPort]; for (let i = 0; i < 3; i++) { const y = i * 270; S.bigs[i + 1] = cut(A.heroes, 306, y, 250, 269, 125, 269); S.ports[i + 1] = [0, 1, 2].map(k => cut(A.heroes, k * 102, y, 102, 102, 51, 51, 1)); } S.food = [0, 1, 2].map(i => AT('food', 'f' + i)); S.bone = AT('food', 'bone');
  // 敵人
  const c0 = F('crab0'), c1 = F('crab1'), G0 = F('crabG'), G1 = F('crabG1'); S.crab = { walk: [c0, c1, c0, c1], guard: [G0, G1, G0, G1], atk: F('crabA') };
  S.puff = [F('puff0'), F('puff1'), F('puff2')]; const j = F('jelly0'); S.jelly = [j, F('jelly1'), j, F('jelly2')]; S.jellyZ = F('jellyZ');
  const m0 = F('manta0'), m1 = F('manta1'); S.manta = [m0, m0, m1, m1]; S.conch = [F('conch0'), F('conch1')]; S.mine = [F('mine0'), tinted(F('mine0'), '#ff3a2a', .3)]; S.drSmall = [F('sm0'), F('sm1')]; const tp = F('torp'); S.torp = [tp, tp];
  // 坦克（貓已經坐在艙口裡）
  S.tank = [F('tank0'), F('tank0'), F('tank1'), F('tank1')]; S.tankE = F('tankE'); S.tankBar = F('tankGun');
  // 兩隻魔王
  S.hermit = [0, 1, 2, 3].map(i => H('body' + i)); S.hGun = H('gun'); S.hClaw = [H('claw0'), H('claw1')];
  const hf = document.createElement('canvas'); hf.width = hf.height = 102; { const q = ATL.hermit.body0; hf.getContext('2d').drawImage(A.hermit, q[0] + q[2] * .56, q[1] + q[3] * .38, 140, 140, 0, 0, 102, 102); } S.hFace = { c: hf, w: 102, h: 102, ax: 51, ay: 51 };
  const dr = v => ({ head: [0, 1, 2, 3].map(i => AT('dragon', v + 'head' + i)), seg: [0, 1, 2, 3, 4, 5, 6, 7].map(i => AT('dragon', v + 'seg' + i)), leg: AT('dragon', v + 'leg'), tail: AT('dragon', v + 'tail'), spike: AT('dragon', v + 'spike') }); S.dr = { b: dr('b'), r: dr('r') }; S.drBig = S.dr.b.head[0];
  // 場景道具
  for (const n of ['bus', 'taxi', 'lamp', 'vend', 'slab', 'jade', 'lant', 'pcor']) S[n] = Q(n); S.wreck = Z('wreck'); S.gate = Z('gate');
  // 補給箱、手榴彈、爆炸
  for (const k of 'HSRLGFU') if (ATL.crates[k]) S.crate[k] = AT('crates', k); const gr = AT('crates', 'gren'); S.gren = [0, 1, 2, 3].map(i => { const n = 40, c = document.createElement('canvas'); c.width = c.height = n; const t = c.getContext('2d'); t.translate(n / 2, n / 2); t.rotate(i * Math.PI / 2); t.drawImage(gr.c, -gr.c.width / 2, -gr.c.height / 2); return { c, w: n / 2, h: n / 2, ax: n / 4, ay: n / 4 }; });
  const seq = [0, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], bm = k => { const f = Array.from({ length: 8 }, (_, i) => { const s = AT('fx', 'b' + i); return { c: s.c, w: s.w * k, h: s.h * k, ax: s.ax * k, ay: s.ay * k }; }); return seq.map(i => f[i]); }; S.boomS = bm(.42); S.boomM = bm(.75); S.boomL = bm(1.2);
}
