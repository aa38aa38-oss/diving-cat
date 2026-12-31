'use strict';
/* 新敵人（北極、海溝、實驗室、地心、遺跡）與三台新載具 */
Object.assign(ET, {
  pen: { hp: 2, w: 20, h: 36, s: 200, me: 1, ai: 'sol', v: .75 }, cyb: { hp: 5, w: 22, h: 44, s: 500, me: 1, ai: 'sol', v: .6, hv: 1 }, mole: { hp: 2, w: 20, h: 35, s: 200, me: 1, ai: 'sol', v: .8 }, anu: { hp: 5, w: 20, h: 46, s: 500, me: 1, ai: 'sol', v: .85 }, ali: { hp: 3, w: 18, h: 37, s: 300, me: 1, ai: 'sol', v: .9 },
  wal: { hp: 9, w: 34, h: 46, s: 500, me: 1, ai: 'conch', hv: 1 }, nar: { hp: 4, w: 54, h: 20, s: 400, air: 1 }, drone: { hp: 3, w: 24, h: 22, s: 300, air: 1 }, ang: { hp: 6, w: 46, h: 36, s: 500, air: 1 }, eel: { hp: 4, w: 58, h: 16, s: 400, air: 1 }, squ: { hp: 3, w: 42, h: 22, s: 300, air: 1 },
  mut: { hp: 4, w: 28, h: 44, s: 400, me: 1 }, sala: { hp: 5, w: 44, h: 26, s: 500, me: 1, hv: 1 }, bat: { hp: 1, w: 34, h: 22, s: 200, air: 1 }, ufo: { hp: 6, w: 46, h: 30, s: 600, air: 1 }, scab: { hp: 1, w: 28, h: 18, s: 100, me: 1 },
});
Object.assign(DEBRIS, { pen: ['#2a3448', '#f4f8ff', '#ff9a2a'], wal: ['#a8683c', '#d8a070', '#8a7a3c'], nar: ['#4a6a9a', '#a8c8e8'], cyb: ['#8a96a8', '#58ff9a', '#d8e0e8'], mut: ['#4a9a4a', '#a8e08a'], drone: ['#8a96a8', '#ff4a4a'], ang: ['#6a4430', '#ffd84a'], eel: ['#3a7ad0', '#ffe45a'], squ: ['#d83a3a', '#ff9a8a'], mole: ['#e8a888', '#8a6a3c'], sala: ['#4a3a38', '#ff8a2a'], bat: ['#4a2a20', '#ff8a2a'], anu: ['#ffc23c', '#2a2a34', '#58ffb0'], ali: ['#7adf5a', '#d8e0e8'], ufo: ['#a8b8c8', '#ff9a2a', '#7adf5a'], scab: ['#e8b03c', '#8a5a1c'], walrus: ['#a8683c', '#a8e8ff'], octo: ['#4a9a5a', '#8a96a8', '#7aff8a'], golem: ['#4a4048', '#ff8a2a', '#c07aff'], phar: ['#ffc23c', '#3a6ad0', '#58f0ff'] });
const NB = {}; // 新子彈的圖，開場時畫好
function buildShots() {
  const F = (w, h, f) => { const p = new Pix(w, h, w >> 1, h >> 1); f(p); return p.outline('#10202c').done(); }, orb = cs => [0, 1].map(k => F(16, 16, p => p.ell(0, 0, 4.6 + k * .8, 4.6 + k * .8, cs)));
  NB.g = orb(['#0c6a3a', '#2ad06a', '#a8ffb8', '#ffffff']); NB.c = orb(['#0a5a7a', '#22c0d8', '#a8fbff', '#ffffff']); NB.i = orb(['#2a6aa8', '#7ac8f0', '#d8f8ff', '#ffffff']); NB.f = [0, 1].map(k => F(20, 20, p => p.ell(0, 0, 6 + k, 6 + k, ['#a81c0c', '#f8601c', '#ffc23c', '#fff6c0'])));
  NB.ice = F(14, 34, p => p.poly([-5, -14, 5, -14, 0, 15], ['#4a9ad0', '#a8e4ff', '#e8fcff']).line(-1, -12, 0, 8, '#ffffff'));
}
/* 兵種的開火方式；回傳 [連發數, 間隔] */
const SHOT = {
  pen: (e, x, y, a) => { eb({ x, y, vx: Math.cos(a) * e.f * 1.9 * spd(), vy: Math.sin(a) * 1.9 * spd(), sp: NB.i }); return [2, 13]; },
  cyb: (e, x, y, a) => { eb({ x: x + e.f * 6, y: y - 12, vx: Math.cos(a) * e.f * 2.2 * spd(), vy: Math.sin(a) * 2.2 * spd(), r: 5, sp: NB.g }); return [3, 11]; },
  anu: (e, x, y, a) => { eb({ x: x + e.f * 10, y: y - 10, vx: Math.cos(a) * e.f * 2.7 * spd(), vy: Math.sin(a) * 2.7 * spd(), r: 5, sp: NB.g }); return [1, 0]; },
  ali: (e, x, y, a) => { for (const k of [-.12, .12]) eb({ x, y: y - 4, vx: Math.cos(a + k) * e.f * 2 * spd(), vy: Math.sin(a + k) * 2 * spd(), sp: NB.c }); if (e.gnd) e.vy = -3.2; return [1, 0]; },
  mole: (e, x, y, a, ad, dy) => { eb({ k: 't', x, y: y - 14, vx: e.f * clamp(ad / 46, 1.3, 2.7) * spd(), vy: clamp(dy / 50 - 1.2, -2.8, -.7), g: .037, r: 5, sp: S.z[4].rock, sc: .5, ro: .16 }); return [1, 0]; },
};
const face2 = (e, n) => { if (e.t % (n || 20) === 0) e.f = sgn(P.x - e.x); };
const back = e => { if (!inView(e.x, 10)) e.x += sgn(P.x - e.x) * 1.2; };
const warnE = (e, s = 1) => { txt(e.x, e.y - e.h - 10, '!', '#ff5a4a'); Snd.play('alert', .6, s); };
const FOE = {
  nar(e, dx, ad, dy, live) { // 獨角鯨：對準高度後筆直衝刺
    e.hot = e.st === 'dash'; e.wind = 0; const gl = gy(e.x) - 12;
    if (e.st === 'go') { e.f = sgn(dx); e.y += clamp((P.y - 8 - e.y) * .03, -.8, .8); e.x += ad > 150 ? e.f * 1.1 : ad < 100 ? -e.f * .7 : 0; back(e); if (--e.c <= 0 && inView(e.x, -16) && live && fireOK()) { e.st = 'aim'; e.c = 34 * slow(); warnE(e, 1.3); } }
    else if (e.st === 'aim') { e.wind = 1; e.x -= e.f * .3; if (--e.c <= 0) { e.st = 'dash'; e.c = 62; Snd.play('torp', .8, 1.3); } }
    else if (e.st === 'dash') { e.x += e.f * 4 * spd(); if (e.t % 3 === 0) bub(e.x - e.f * 26, e.y - 8, 1, .5); if (--e.c <= 0 || !inView(e.x, 40)) { e.st = 'go'; e.c = rnd(60, 110) * slow(); } }
    e.y = Math.min(e.y, gl);
  },
  drone(e, dx, ad, dy, live) { e.wind = 0; e.f = sgn(dx); const hx = clamp(P.x - e.f * (70 + (e.rg % 50)), cam.x + 26, cam.x + VW - 26); e.vx = clamp(e.vx + sgn(hx - e.x) * .05, -1.4, 1.4); e.x += e.vx; back(e); e.y = e.y0 + Math.sin(e.t * .05) * 8; if (--e.c <= 0 && inView(e.x, -12) && live) { if (e.st === 'go') { if (!fireOK()) return; e.st = 'aim'; e.c = 26 * slow(); } else { e.st = 'go'; e.c = rnd(80, 130) * slow(); const a = Math.atan2(dy, dx); eb({ x: e.x + e.f * 6, y: e.y - 6, vx: Math.cos(a) * 2 * spd(), vy: Math.sin(a) * 2 * spd(), sp: NB.g }); Snd.play('nade', .6, 1.8); } } e.wind = e.st === 'aim' ? 1 : 0; },
  ang(e, dx, ad, dy, live) { // 鮟鱇魚：慢慢靠近，張嘴猛撲
    e.hot = e.st === 'dash'; e.wind = 0;
    if (e.st === 'go') { e.f = sgn(dx); e.x += e.f * .6 * spd(); back(e); e.y += clamp(dy * .02, -.6, .6); if (--e.c <= 0 && Math.hypot(dx, dy) < 105 && live) { e.st = 'aim'; e.c = 28 * slow(); warnE(e, .7); } }
    else if (e.st === 'aim') { e.wind = 1; if (--e.c <= 0) { const a = Math.atan2(dy, dx); e.st = 'dash'; e.c = 26; e.vx = Math.cos(a) * 3.6; e.vy = Math.sin(a) * 3.6; Snd.play('bite', 1, .6); } }
    else if (e.st === 'dash') { e.x += e.vx; e.y += e.vy; e.vx *= .96; e.vy *= .96; if (--e.c <= 0) { e.st = 'go'; e.c = 70 * slow(); } }
    e.y = Math.min(e.y, gy(e.x) - 4);
  },
  eel(e, dx, ad) { // 電鰻：扭著橫越畫面，放電時碰到才會受傷
    if (e.st === 'go') { e.f = sgn(dx); e.st = 'fly'; } const z = e.t % 130; e.hot = z > 70; if (z === 58 && inView(e.x, 0)) Snd.play('zap', .35, 1.4); e.wz = z > 48 && z <= 70; e.x += e.f * 1.15 * spd(); e.y = Math.min(gy(e.x) - 6, e.y0 + Math.sin(e.t * .045) * 30);
    if (!inView(e.x, 50)) { if (e.lock || !e.back) { e.back = 1; e.f = sgn(P.x - e.x); } else if (!inView(e.x, 80)) e.gone = 1; }
  },
  squ(e, dx, ad, dy, live) { // 烏賊：一衝一停，停下時噴三發
    e.wind = 0; if (e.st === 'go') { e.vx *= .95; e.vy *= .95; e.x += e.vx; e.y += e.vy + Math.sin(e.t * .07) * .2; back(e); if (--e.c <= 0) { e.f = sgn(dx); const tx = clamp(P.x - e.f * rnd(80, 130), cam.x + 26, cam.x + VW - 26), ty = clamp(P.y - rnd(20, 90), 40, 190), a = Math.atan2(ty - e.y, tx - e.x); e.vx = Math.cos(a) * 4; e.vy = Math.sin(a) * 4; e.sn = (e.sn || 0) + 1; bub(e.x, e.y - 8, 4, .8); e.c = rnd(40, 60) * slow(); if (e.sn % 2 === 0 && live && inView(e.x, -10) && fireOK()) { e.st = 'aim'; e.c = 34 * slow(); } } }
    else { e.wind = 1; e.f = sgn(dx); e.vx *= .9; e.vy *= .9; e.x += e.vx; e.y += e.vy; if (--e.c <= 0) { const a = Math.atan2(dy, dx); for (const k of [-.3, 0, .3]) eb({ x: e.x + e.f * 18, y: e.y - 8, vx: Math.cos(a + k) * 1.6 * spd(), vy: Math.sin(a + k) * 1.6 * spd() }); Snd.play('nade', .6, .9); e.st = 'go'; e.c = 50 * slow(); } }
    e.y = clamp(e.y, 34, gy(e.x) - 6);
  },
  bat(e, dx, ad, dy, live) { // 火蝙蝠：在上方盤旋，看準了俯衝
    e.hot = e.st === 'dash'; e.wind = 0; if (e.st === 'go') { e.f = sgn(dx); e.x += Math.sin(e.t * .03 + e.rg) * 1.2 + (ad > 120 ? e.f : 0); back(e); e.y += clamp(e.y0 - e.y, -1.4, 1.4) + Math.sin(e.t * .11) * .5; if (--e.c <= 0 && ad < 130 && ad > 24 && live && fireOK()) { e.st = 'aim'; e.c = 22 * slow(); warnE(e, 1.7); } }
    else if (e.st === 'aim') { e.wind = 1; if (--e.c <= 0) { e.st = 'dash'; e.c = 0; e.vx = clamp(dx / 30, -3, 3); e.y1 = Math.max(e.y + 20, Math.min(P.y - 6, gy(P.x) - 4)); e.ys = e.y; } }
    else { e.c++; e.x += e.vx; e.y = e.ys + (e.y1 - e.ys) * Math.sin(Math.min(1, e.c / 60) * PI); if (e.c >= 60) { e.st = 'go'; e.c = rnd(50, 100) * slow(); } }
  },
  ufo(e, dx, ad, dy, live) { // 小飛碟：飛到頭頂，先亮一道細光再轟下來
    e.wind = 0; e.f = sgn(dx); if (e.st === 'go') { e.vx = clamp(e.vx + sgn(dx + P.vx * 20) * .06, -1.5, 1.5) * (ad < 12 ? .85 : 1); e.x += e.vx; back(e); e.y = e.y0 + Math.sin(e.t * .05) * 5; if (--e.c <= 0 && ad < 20 && live && fireOK()) { e.st = 'aim'; e.c = 38 * slow(); Snd.play('alert', .6, 1.8); } }
    else if (e.st === 'aim') { e.wind = 1; if (--e.c <= 0) { e.st = 'beam'; e.c = 26; Snd.play('laser', 1.2, .7); } }
    else { e.wind = 1; each(() => { if (!P.dead && Math.abs(P.x - e.x) < 13 + (P.tank ? 14 : 0) && P.y > e.y) hurtP(1, sgn(P.x - e.x)); }); if (--e.c <= 0) { e.st = 'go'; e.c = rnd(70, 120) * slow(); } }
  },
  mut(e, dx, ad, dy, live) { // 變種魚人：衝過來撲人
    e.wind = 0; e.hot = e.st === 'leap'; if (e.hr > 5) { e.vx = 0; phys(e, .15); return; }
    if (e.st === 'go' || e.st === 'idle') { e.f = sgn(dx); e.vx = ad > 70 || !inView(e.x, -14) ? e.f * 1.15 * spd() : ad < 40 ? -e.f * .5 : 0; if (gy(e.x + e.vx * 14) > 260) e.vx = 0; if (--e.c <= 0 && ad < 130 && live && fireOK()) { e.st = 'aim'; e.c = 24 * slow(); e.vx = 0; warnE(e, .9); } }
    else if (e.st === 'aim') { e.wind = 1; e.vx = 0; if (--e.c <= 0) { e.st = 'leap'; e.gnd = 0; e.f = sgn(dx); e.vx = e.f * clamp(ad / 38, 1.4, 3.2); e.vy = -3.6; e.c = 8; Snd.play('roar', .3, 2); } }
    else if (e.st === 'leap') { if (gy(e.x + e.vx * 8) > 260) e.vx *= .9; if (--e.c < 0 && e.gnd) { e.st = 'rest'; e.c = 40 * slow(); e.vx = 0; } } else if (--e.c <= 0) { e.st = 'go'; e.c = rnd(40, 80) * slow(); }
    phys(e, .13); if (e.y > 290) e.gone = 1; if (e.wall && e.gnd) e.vy = -3.6; e.an = (e.an || 0) + Math.abs(e.vx) * .1;
  },
  sala(e, dx, ad, dy, live) { // 熔岩蠑螈：靠近後噴一道火
    e.wind = 0; if (e.st === 'go' || e.st === 'idle') { face2(e); e.vx = ad > 90 ? e.f * .55 * spd() : 0; if (gy(e.x + e.vx * 24) > 260) e.vx = 0; if (--e.c <= 0 && ad < 105 && live && inView(e.x, -6) && fireOK()) { e.st = 'aim'; e.c = 30 * slow(); e.f = sgn(dx); warnE(e, .6); } }
    else if (e.st === 'aim') { e.wind = 1; e.vx = 0; if (--e.c <= 0) { e.st = 'fire'; e.c = 42; } }
    else if (e.st === 'fire') { e.wind = 1; if (e.c % 5 === 0) { eb({ x: e.x + e.f * 26, y: e.y - 15, vx: e.f * 2.5, vy: rnd(-.22, .12), sp: NB.f, r: 5, lf: 38 }); if (e.c % 10 === 0) Snd.play('jet', 1, .6); } if (--e.c <= 0) { e.st = 'rest'; e.c = 50 * slow(); } } else if (--e.c <= 0) { e.st = 'go'; e.c = rnd(40, 90) * slow(); }
    phys(e, .16); e.an = (e.an || 0) + Math.abs(e.vx) * .12;
  },
  scab(e, dx, ad) { e.hot = e.hr <= 0; if (e.t % 8 === 0 && ad > 46) e.f = sgn(dx); e.vx = e.hr > 5 ? 0 : e.f * 1.45 * spd(); if (gy(e.x + e.vx * 10) > 260) { e.vx = 0; e.f *= -1; } phys(e, .16); if (e.wall && e.gnd) e.vy = -3; e.an = e.t * .2; },
};
function drawFoe(e, W, x, fl) {
  const q = S.en[e.k], wi = e.st === 'aim' ? (e.t & 2) - 1 : 0, Y = ET[e.k].air ? e.y - e.h / 2 : e.y; let s = q.w[(e.t >> 3) & 1], r = 0;
  if (e.k === 'nar') s = q.w[e.st === 'dash' ? 0 : (e.t >> 3) & 1]; else if (e.k === 'ang') s = q.w[e.st === 'go' ? 0 : 1]; else if (e.k === 'eel') { s = q.w[e.hot || e.wz && e.t & 4 ? 1 : 0]; r = Math.cos(e.t * .045) * .22 * e.f; } else if (e.k === 'squ') s = q.w[Math.hypot(e.vx, e.vy) > 1.2 ? 0 : 1];
  else if (e.k === 'bat') s = q.w[e.st === 'dash' ? 0 : (e.t >> 2) & 1]; else if (e.k === 'sala') s = q.w[e.st === 'fire' || e.st === 'aim' && e.t & 4 ? 1 : 0]; else if (e.k === 'mut') s = e.st === 'leap' || e.st === 'aim' ? q.a : q.w[(e.an | 0) & 1]; else if (e.k === 'scab') r = Math.sin(e.an * 2) * .06; else if (e.k === 'wal') s = q.w[e.rc > 0 ? 1 : 0];
  if (e.k === 'ufo' && e.st !== 'go') { const G = gy(e.x), y0 = e.y; if (e.st === 'aim') { g.globalAlpha = .5; g.fillStyle = '#7affc0'; if (e.t & 4) g.fillRect(x - 1, y0, 2, G - y0); g.fillRect(x - 13, G - 2, 26, 2); g.globalAlpha = 1; } else for (const [c, w] of [['#1ca060', 26], ['#7affc0', 16], ['#ffffff', 7]]) { g.fillStyle = c; const j = rnd(-1, 1); g.fillRect(x - w / 2 + j, y0, w, G - y0); } }
  if (e.st === 'dig') { g.save(); g.beginPath(); g.rect(x - 40, 0, 80, e.y); g.clip(); spr(g, q.w[(e.t >> 2) & 1], x, e.y + e.c, fl); g.restore(); return; }
  spr(g, W(s), x + (e.k === 'wal' && e.wind ? (e.t & 2) - 1 : wi), Y, fl, r);
}
/* ───────── 載具：坦克、潛水艇、鑽地戰車、飛碟 ───────── */
const VEH = {
  tank: { n: '坦克', pop: '潛水坦克！', hp: 6, pw: 20, ph: 40, tip: ['<b>J</b> 機砲　<b>L</b> 主砲　<b>下＋K</b> 離開坦克', '<b>射擊</b>機砲，<b>手雷</b>發射主砲，<b>下＋跳躍</b>離開'] },
  sub: { n: '潛水艇', pop: '潛水艇！', hp: 7, fly: 1, pw: 28, ph: 36, sp: 2.1, tip: ['<b>方向鍵</b>八方向航行　<b>J</b> 機砲　<b>L</b> 追蹤魚雷　<b>下＋K</b> 離開', '<b>搖桿</b>八方向航行，<b>手雷</b>發射魚雷，<b>下＋跳躍</b>離開'] },
  drill: { n: '鑽地戰車', pop: '鑽地戰車！', hp: 9, pw: 26, ph: 44, tip: ['<b>J</b> 機砲　<b>L</b> 鑽頭衝刺　<b>下＋K</b> 離開', '<b>射擊</b>機砲，<b>手雷</b>鑽頭衝刺，<b>下＋跳躍</b>離開'] },
  ufoP: { n: '飛碟', pop: '搶到飛碟！', hp: 7, fly: 1, pw: 26, ph: 34, sp: 2.5, tip: ['<b>方向鍵</b>八方向飛行　<b>J</b> 雷射　<b>L</b> 向下光束　<b>下＋K</b> 離開', '<b>搖桿</b>八方向飛行，<b>手雷</b>向下光束，<b>下＋跳躍</b>離開'] },
};
// 雙人時一人一台
function spawnV(k, x) { each(i => { spawnV1(k, i ? (gy(x - 58) > 260 ? x + 58 : x - 58) : x); }); }
function spawnV1(k, x) { const v = VEH[k]; if (P.tank || TK && inView(TK.x, 0)) return; TK = { k, x, y: v.fly ? gy(x) - 26 : gy(x), vx: 0, vy: 0, hp: v.hp, max: v.hp, gnd: 1, cd: 0, t: 0, ram: 0, ray: 0 }; }
// 自動微調準頭：前方扇形內最近的敵人
function autoAim(x, y, f, lim = .6) { let a = 0, bd = 260; for (const e of targets()) { if (e.prop) continue; const dx = (e.x - x) * f, dy = e.y - e.h / 2 - y; if (dx < 8) continue; const q = Math.atan2(dy, dx), d = Math.hypot(dx, dy); if (Math.abs(q) < lim && d < bd) { bd = d; a = q; } } return a; }
function flyStep(dir) { // 潛水艇和飛碟：自由航行
  const t = TK, v = VEH[t.k], ud = (K.d ? 1 : 0) - (K.u || K.jump && !K.d ? 1 : 0); t.t++; if (Kp.jump > 0 && K.d) { Kp.jump = 0; return exitTank(); }
  const n = dir && ud ? .72 : 1; t.vx += clamp(dir * v.sp * n - t.vx, -.16, .16); t.vy += clamp(ud * v.sp * n - t.vy, -.16, .16); if (dir) P.f = dir; if (t.cd > 0) t.cd--; if (t.fl > 0) t.fl--; if (P.ray > 0) P.ray--;
  t.x = clamp(t.x + t.vx, cam.x + 34, Math.min(cam.x + VW - 36, LEVEL - 40)); const lo = Math.min(236, gy(t.x - 22), gy(t.x), gy(t.x + 22)) - 24; t.y += t.vy; if (t.y > lo) { t.y = Math.max(lo, t.y - 3); if (t.vy > 0) t.vy = 0; } t.y = Math.max(44, t.y);
  if (t.k === 'sub' && secOf(t.x) === 5) { exitTank(); pop('進入實驗室！'); return; } // 室內開不進去
  P.x = t.x; P.y = t.y + 19; P.vx = t.vx; P.vy = 0; P.gnd = 0; P.cr = 0; P.ang = 0; t.rot = clamp(t.vy * .07, -.16, .16) * P.f; if (t.k === 'sub' && T % 5 === 0) bub(t.x - P.f * 40, t.y + 2, 1, .4);
  if (K.fire && P.cd <= 0) { P.mz = 3; const f = P.f, x = t.x + f * (t.k === 'sub' ? 42 : 30), y = t.y + (t.k === 'sub' ? 6 : 14), a = autoAim(x, y, f); P.sa = a; if (t.k === 'sub') { P.cd = 5; shot({ x, y, vx: Math.cos(a) * f * 7.4, vy: Math.sin(a) * 7.4, d: 1.3 }); Snd.play('hmg'); } else { P.cd = 7; for (const o of [-4, 4]) shot({ x, y: y + o, vx: Math.cos(a) * f * 9, vy: Math.sin(a) * 9, d: 1, k: 'z' }); Snd.play('laser', 1, 1.6); } }
  if (Kp.nade > 0 && t.cd <= 0) { Kp.nade = 0; if (t.k === 'sub') { t.cd = 34; for (const s of [-.5, .5]) shot({ x: t.x + P.f * 8, y: t.y + 18, vx: P.f * 2, vy: s + .4, d: 5, l: 150, r: 5, k: 'r', a: P.f > 0 ? s * .6 : PI - s * .6 }); Snd.play('torp'); } else { t.cd = 80; t.ray = 34; Snd.play('beam'); shake = 4; } }
  if (t.ray > 0) { t.ray--; if (t.ray % 4 === 0) { const G = gy(t.x); for (const e of targets()) if (Math.abs(e.x - t.x) < e.w / 2 + 14 && e.y > t.y + 10) hitE(e, 2.2, clamp(t.x, e.x - e.w / 2, e.x + e.w / 2), e.y - e.h / 2, P.f, 'x'); if (G < 260) sparks(t.x + rnd(-10, 10), G - 2, 3, '#7affc0'); } for (const q of EB) if (Math.abs(q.x - t.x) < 16 && q.y > t.y) q.x0 = 1; }
}
function drillStep() { // 鑽頭衝刺：撞開一切，衝刺時不會受傷
  const t = TK; if (Kp.nade > 0 && t.cd <= 0) { Kp.nade = 0; t.cd = 60; t.ram = 32; Snd.play('cannon', 1, .7); shake = 5; }
  if (t.ram > 0) { t.ram--; t.vx = P.f * 4; P.inv = Math.max(P.inv, 4); shake = Math.max(shake, 2); const x = t.x + P.f * 44; if (t.ram % 3 === 0) { sparks(x, t.y - 26, 4, '#ffb04a', 3); bub(t.x - P.f * 36, t.y - 10, 2, 1); } if (t.ram % 5 === 0) for (const e of targets()) if (Math.abs(e.x - (t.x + P.f * 26)) < e.w / 2 + 28 && e.y > t.y - 54 && e.y - e.h < t.y) hitE(e, 4, x, t.y - 24, P.f, 'x'); for (const q of EB) if (Math.abs(q.x - x) < 26 && Math.abs(q.y - t.y + 26) < 34) { q.x0 = 1; sparks(q.x, q.y, 3); } }
}
// 走路碰到浮著的潛水艇、飛碟就上船；剛離開時要先走遠一點
function parkStep() { const t = TK, v = VEH[t.k]; if (!v.fly) return; const pit = gy(t.x) > 260, to = (pit ? 200 : gy(t.x)) - 26; t.t++; t.y += clamp(to - t.y, -1, 1); if (t.away && Math.hypot(P.x - t.x, P.y - 16 - t.y) > 62) t.away = 0; if (!P.dead && !t.away && !P.nt && Math.abs(P.x - t.x) < 32 && P.y > t.y - 26 && P.y < t.y + 40) enterTank(); }
function drawV(x, full) {
  const t = TK, v = VEH[t.k], f = full ? P.f : 1, w = s => t.fl > 0 ? tinted(s, '#fff', .7) : s, s = w(full ? ride(P.cat, t.k, S.v[t.k][0]) : S.v[t.k][1]), y = t.y + (v.fly ? Math.sin(T * .07) * 1.5 : full && Math.abs(t.vx) > .3 && T & 4 ? -1 : 0);
  if (t.ray > 0) { const G = Math.min(VH + 40, gy(t.x)), r = 1 - Math.abs(t.ray - 17) / 60; for (const [c, W] of [['#1ca060', 30], ['#7affc0', 20], ['#fff', 9]]) { g.fillStyle = c; g.fillRect(x - W * r / 2 + rnd(-1, 1), y + 12, W * r, G - y - 12); } }
  spr(g, s, x + (t.ram > 0 ? rnd(-1, 1) : 0), y, f < 0, t.rot && full ? t.rot : 0); if (t.ram > 0) { g.strokeStyle = '#ffe0a0'; for (let i = 0; i < 4; i++) { const a = T * .9 + i * 1.6; g.beginPath(); g.moveTo(x + f * 28, t.y - 26 + Math.sin(a) * 15); g.lineTo(x + f * 58, t.y - 26 + Math.sin(a) * 4); g.stroke(); } }
  if (full && P.mz) { const a = P.sa || P.ang || 0; spr(g, S.muz[3 - P.mz], t.k === 'drill' ? x + f * 30 : x + f * (t.k === 'sub' ? 46 : 34), t.k === 'drill' ? t.y - 44 : y + (t.k === 'sub' ? 6 : 14), f < 0, f * a); }
}
