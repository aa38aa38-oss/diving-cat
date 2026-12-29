'use strict';
/* Gemini 生成的圖。畫布用 2 倍密度，所以圖檔的 2 點 = 遊戲裡的 1 格。缺圖時會自動退回程式畫的舊圖。 */
const Art = { im: {}, ok: 0 };
const ART = { cat: 'png', shrimp: 'png', coral0: 'png', coral1: 'png', coral2: 'png', kelp: 'png', barrel: 'png', box: 'png', ledge: 'png', tied: 'png', sci: 'png', items: 'png', catbig: 'png', face0: 'png', face1: 'png', face2: 'png', facedr: 'png', ground: 'png', coralsea: 'jpg', story0: 'jpg', story1: 'jpg', story2: 'jpg', story3: 'jpg' };
function loadArt(tick) {
  const names = Object.keys(ART); let n = 0;
  return Promise.all(names.map(k => new Promise(r => { const i = new Image(), end = ok => { if (ok) Art.im[k] = i; tick(++n / names.length); r(); }; i.onload = () => end(1); i.onerror = () => end(0); i.src = `art/${k}.${ART[k]}`; }))).then(() => { Art.ok = names.every(k => Art.im[k]) ? 1 : 0; });
}
// 從圖集切一格；ax/ay 是腳底位置（圖檔像素）
function cut(im, x, y, w, h, ax, ay, k = 2, kx) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return { c, w: w / k, h: h / k, ax: ax / k, ay: ay / k }; }
const whole = (k, d = 2) => { const i = Art.im[k]; return cut(i, 0, 0, i.width, i.height, i.width / 2, i.height, d); };
const SHEET = { sci: [60, 76, 30, 75], items: [35, 34, 17, 33] }; // 每格寬、高、腳底 x、腳底 y
/* 貓：每列一種下半身（站、跑 0~7、跳），每欄一種上半身（平舉、斜上、朝上、丟手雷）；最後一列是蹲、空中朝下、倒地 */
const POSE = [[18, -24.7], [16, -34], [7, -41.5], [18, -24.7], [19, -18.5], [12, -7]]; // 各瞄準動作的槍口位置
function applyArt() {
  if (!Art.ok) return; const A = Art.im;
  S.cat = []; for (let r = 0; r < 11; r++) for (let c = 0; c < 4; c++) S.cat.push(cut(A.cat, c * 117, r * 102, 117, 102, 58, 98));
  const sh = r => { const f = Array.from({ length: 8 }, (_, i) => cut(A.shrimp, i * 92, r * 81, 92, 81, 47, 80)); return { walk: f.slice(0, 4), aim: f[4], thr: f[5], up: f[5], scare: f[6], hurt: f[7] }; };
  S.shrimp = sh(0); S.gunner = sh(1); S.elite = sh(2);
  S.reef = [whole('coral0'), whole('coral1'), whole('coral2')]; S.kelp = whole('kelp'); S.ledge = whole('ledge'); S.barrel = whole('barrel'); S.box = whole('box');
  const t = whole('tied'); S.pow.tied = [t, Object.assign({}, t, { ay: t.ay + .5 })];
  const face = k => cut(A[k], 0, 0, 102, 102, 51, 51, 1); S.catPort = [face('face0'), face('face1'), face('face2')]; S.drPort = S.drPortR = face('facedr'); S.catBig = whole('catbig');
  const q = SHEET.sci, s = i => cut(A.sci, i * q[0], 0, q[0], q[1], q[2], q[3]); S.pow.free = [s(0), s(1)]; S.pow.salute = s(2); S.pow.cheer = s(3);
  const u = SHEET.items, v = i => cut(A.items, i * u[0], 0, u[0], u[1], u[2], u[3]); S.can = v(0); const coin = v(1); S.coin = [1, .7, .2, .7].map(k => { const c = document.createElement('canvas'); c.width = coin.c.width; c.height = coin.c.height; const w = c.width * k; c.getContext('2d').drawImage(coin.c, (c.width - w) / 2, 0, w, c.height); return Object.assign({}, coin, { c }); }); S.pearl = [v(2), v(2)]; for (const k of [...S.coin, ...S.pearl]) k.ay = k.h / 2 + 2;
}
