'use strict';
/* 關卡地形、平台、敵人配置，以及所有背景 */
const LEVEL = 6260, VH = 240, GH = 296;
const TERR = [[0, 198], [260, 198], [340, 188], [480, 188], [560, 198], [900, 198], [970, 184], [1080, 178], [1170, 184], [1240, 198], [2560, 198], [2578, 188], [2890, 188], [2908, 198], [3840, 198], [3930, 190], [4060, 190], [4061, 400], [4108, 400], [4109, 190], [4200, 196], [4760, 196], [4761, 400], [4812, 400], [4813, 194], [5080, 194], [5180, 182], [5330, 182], [5430, 198], [7000, 198]];
const GY = new Float32Array(LEVEL + 800); { let k = 0; for (let x = 0; x < GY.length; x++) { while (k < TERR.length - 2 && TERR[k + 1][0] <= x) k++; const [a, b] = TERR[k], [c, d] = TERR[k + 1]; GY[x] = Math.round(b + (d - b) * Math.max(0, Math.min(1, (x - a) / (c - a)))); } }
const gy = x => GY[Math.max(0, Math.min(GY.length - 1, x | 0))];
const secOf = x => x < 1640 ? 0 : x < 3860 ? 1 : 2;
// 單向平台：x, y, 寬, 樣式
const PLATS = [[640, 148, 74, 'coral'], [1030, 122, 70, 'coral'], [1330, 146, 72, 'coral'], [1450, 112, 60, 'coral'], [1433, 149, 94, 'base'], [1872, 157, 104, 'bus'], [2030, 124, 80, 'ledge'], [2240, 150, 84, 'ledge'], [2660, 132, 90, 'ledge'], [2980, 146, 84, 'ledge'], [3440, 142, 66, 'deck'], [3580, 142, 66, 'deck'], [4250, 142, 78, 'jade'], [4400, 108, 70, 'jade'], [4540, 142, 78, 'jade'], [4930, 140, 80, 'jade'], [5220, 132, 80, 'jade'], [5770, 146, 60, 'jade'], [5950, 146, 60, 'jade']].map(([x, y, w, t]) => ({ x, y, w, t }));
const SKY = [[['#c4fbee', '#5cd2d8', '#2a9fc0', '#1f7fa8'], '#3fb0c4', '#2688a8'], [['#8fe0d8', '#3ba6b8', '#1f7698', '#185a80'], '#2f8aa4', '#1d6284'], [['#c08ae0', '#6a55b8', '#3c3a90', '#2a2470'], '#5648a4', '#3a3084']];
const lerpC = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), f = s => Math.round((A >> s & 255) + ((B >> s & 255) - (A >> s & 255)) * t); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); };
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const NZ = (() => { const r = rng(99); return Float32Array.from({ length: 4096 }, () => r()); })();
function vnoise(x, y) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, n = (a, b) => NZ[((a * 37 + b * 101) & 4095)], s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g); return (n(X, Y) * (1 - s) + n(X + 1, Y) * s) * (1 - t) + (n(X, Y + 1) * (1 - s) + n(X + 1, Y + 1) * s) * t; }
const Wd = { sky: [], ground: [], far: null, mid: null, near: null, kelp: [] };
function buildSky(w) {
  Wd.sky = SKY.map(([cs]) => { const c = mkC(w, VH), g = c.getContext('2d'), im = g.createImageData(w, VH), d = new Uint32Array(im.data.buffer), n = 22, pal = Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * (cs.length - 1), k = Math.min(cs.length - 2, t | 0); return hex(lerpC(cs[k], cs[k + 1], t - k)); }); for (let y = 0; y < VH; y++) for (let x = 0; x < w; x++) { const v = Math.max(0, Math.min(n - 1, (y / VH * n + BAYER[(y & 3) * 4 + (x & 3)] * 1.1) | 0)); d[y * w + x] = pal[v]; } g.putImageData(im, 0, 0); return c; });
}
/* 背景物件 */
function building(g, x, base, w, h, col, r, lit) {
  const p = new Pix(w + 24, h + 16, 12, h + 14), D = lerpC(col, '#08243c', .22), D2 = lerpC(col, '#08243c', .4), L = lerpC(col, '#d8fff4', .16);
  const pts = [0, 0, 0, -h + r() * 14]; for (let i = 1; i < 5; i++) pts.push(i * w / 5, -h + r() * 16 - (i % 2) * 5); pts.push(w, -h + r() * 20, w, 0); p.poly(pts, col); p.tex((X, Y) => X < 12 + 3 ? L : X > 12 + w * .78 ? D : 0);
  const cw = 6 + (r() * 4 | 0), ch = 8 + (r() * 4 | 0); for (let y = -h + 22; y < -8; y += ch) for (let q = 5; q < w - 5; q += cw) { const k = r(); if (k < .84) p.rect(q, y, cw - 3, ch - 4, lit && k < .1 ? '#e8e08a' : D2); if (k < .1 && !lit) p.rect(q, y, cw - 3, 1, L); }
  if (r() < .5) p.rect(w * .3, -h - 6, 2, 14, D).rect(w * .3 - 3, -h - 2, 8, 1, D);
  for (let i = 0; i < w / 4; i++) { const q = r() * w, l = 3 + r() * 14, y = -h + 12 + r() * h * .5; p.line(q, y, q, y + l, lerpC(col, '#1c6a50', .45), r() < .3 ? 2 : 1); }
  const s = p.done(); g.save(); g.translate(Math.round(x), base); g.rotate((r() - .5) * .07); g.drawImage(s.c, -12, -h - 14); g.restore();
}
function pagoda(g, x, base, s, col, lit) {
  const p = new Pix(120, 190, 60, 186, s), D = lerpC(col, '#0c0830', .35), L = lerpC(col, '#ffd0f0', .2); let y = 0, w = 36;
  for (let i = 0; i < 4; i++) { p.rect(-w * .7, y - 30, w * 1.4, 30, col).rect(w * .3, y - 30, w * .4, 30, D); for (let q = -2; q <= 2; q++) p.rect(q * w * .26 - 2, y - 22, 4, 12, lit ? '#ffcf6a' : D); p.poly([-w - 12, y - 34, -w - 6, y - 30, w + 6, y - 30, w + 12, y - 34, w * .6, y - 42, -w * .6, y - 42], D).poly([-w - 12, y - 34, -w - 15, y - 41, -w - 4, y - 34], D).poly([w + 12, y - 34, w + 15, y - 41, w + 4, y - 34], D).line(-w * .6, y - 42, w * .6, y - 42, L); y -= 40; w *= .8; }
  p.rect(-1.5, y - 18, 3, 20, D).ell(0, y - 8, 4, 4, L); const o = p.done(); g.drawImage(o.c, Math.round(x - o.ax), base - o.ay);
}
function mount(g, x, base, w, h, col, seed) { g.fillStyle = col; for (let i = 0; i < w; i++) { const t = i / w, k = Math.sin(t * Math.PI) ** 1.2 * h * (.72 + vnoise(i / 19 + seed, seed) * .5) + vnoise(i / 5, seed + 9) * 5; g.fillRect(Math.round(x + i), Math.round(base - k), 1, Math.ceil(k) + 60); } }
function buildLayers() {
  const r = rng(5);
  const far = mkC(Math.ceil(LEVEL * .2) + 560, VH + 20), g = far.getContext('2d');
  for (let x = -60; x < far.width; x += 50 + r() * 40) { const c = SKY[secOf(x / .2 + 160)][1], s = secOf(x / .2 + 160); if (s === 0) mount(g, x, 220, 110 + r() * 90, 50 + r() * 70, lerpC(c, SKY[0][0][1], r() * .35), r() * 50 | 0); else if (s === 1) building(g, x, 230, 30 + r() * 30, 80 + r() * 90, lerpC(c, SKY[1][0][1], r() * .3), r, 0); else if (r() < .55) pagoda(g, x + 30, 228, .5 + r() * .25, c, 0); else mount(g, x, 220, 120, 60 + r() * 50, c, r() * 50 | 0); }
  const mid = mkC(Math.ceil(LEVEL * .5) + 560, VH + 20), m = mid.getContext('2d');
  for (let x = -40; x < mid.width; x += 46 + r() * 54) {
    const L = x / .5 + 200, s = secOf(L), c = SKY[s][2];
    if (s === 0) { if (r() < .5) mount(m, x, 226, 70 + r() * 80, 30 + r() * 44, c, r() * 50 | 0); else { const p = new Pix(70, 100, 35, 96), D = lerpC(c, '#ff9ab0', .22); for (let i = 0; i < 7; i++) { const a = -1.57 + (i - 3) * .3, l = 36 + r() * 34; let X = 0, Y = 0; for (let k = 0; k < 6; k++) { const nx = X + Math.cos(a + (r() - .5) * .8) * l / 6, ny = Y + Math.sin(a) * l / 6; p.limb(X, Y, nx, ny, 3.6 - k * .4, 3.2 - k * .4, i & 1 ? c : D); X = nx; Y = ny; } p.ell(X, Y, 3, 3, i & 1 ? c : D); } const o = p.done(); m.drawImage(o.c, Math.round(x), 226 - o.ay); } }
    else if (s === 1) building(m, x, 232, 40 + r() * 34, 60 + r() * 80, lerpC(c, '#2f8aa4', r() * .3), r, 1);
    else if (r() < .4) pagoda(m, x + 20, 230, .75 + r() * .2, c, 1); else { const p = new Pix(30, 170, 15, 166), h = 90 + r() * 60, D = lerpC(c, '#0c0830', .3); p.rect(-7, -h, 14, h, c).rect(3, -h, 4, h, D).rect(-10, -h - 5, 20, 6, D).rect(-10, -6, 20, 6, D); for (let y = 10; y < h; y += 13) p.curve([-7, -y, 0, -y - 5, 7, -y - 9], lerpC(c, '#ffcf6a', .4), 2); const o = p.done(); m.drawImage(o.c, Math.round(x), 230 - o.ay); }
  }
  Wd.far = far; Wd.mid = mid;
}
/* 前景地面 */
const GR = [['#3a2436', '#5e3b46', '#8a5a54', '#c08a64', '#e8bc80', '#fbe2a8', '#fff6d0'], ['#141c2a', '#222e3e', '#344454', '#4c6070', '#6a8290', '#8ea8ae', '#bcd4d0'], ['#160e34', '#28194e', '#40296e', '#5e4092', '#8460b4', '#b48ad4', '#e8c4f4']].map(a => a.map(hex));
function buildGround() {
  Wd.ground = []; const r = rng(17), CW = 512;
  for (let c = 0; c * CW < LEVEL + 600; c++) {
    const cv = mkC(CW, GH), g = cv.getContext('2d'), im = g.createImageData(CW, GH), d = new Uint32Array(im.data.buffer);
    for (let i = 0; i < CW; i++) { const x = c * CW + i, y0 = gy(x), wall = gy(x - 4) > y0 + 8 || gy(x + 4) > y0 + 8; for (let y = y0; y < GH; y++) { const dd = y - y0, s = secOf(x + (vnoise(x / 9, y / 9) - .5) * 60), P = GR[s]; let v; if (dd === 0) v = 6; else if (dd < 3) v = 5; else if (dd < 5 + vnoise(x / 6, 3) * 5) v = 4; else { const a = vnoise(x / 13, y / 8), b = vnoise(x / 4 + 40, y / 4); v = 3.3 - dd / 34 + (a - .5) * 2.4 + (b - .5) * 1 + BAYER[(y & 3) * 4 + (x & 3)] * .5; if (s === 1 && dd < 26) { v = dd < 12 ? 3 : 2.2; if (dd % 12 === 0 || (x + (dd / 12 | 0) * 14) % 28 === 0) v = 1; else v += (b - .5) * 1.1; } if (s === 2 && dd < 16) { v = 4; if (dd === 15 || x % 22 === 0) v = 1; else if (x % 22 === 1 || dd === 5) v = 5; else v += (b - .5) * .9; } } if (wall && dd > 2) v += .8; d[y * CW + i] = P[Math.max(0, Math.min(6, v | 0))]; } }
    g.putImageData(im, 0, 0); const hi = mkC(CW * 2, GH * 2), G = hi.getContext('2d'); G.imageSmoothingEnabled = false; G.scale(2, 2); G.drawImage(cv, 0, 0); if (Art.ok) reefGround(G, c * CW, CW); Wd.ground.push(hi);
  }
  const put = (s, x, y) => { for (let c = Math.floor((x - s.ax) / CW); c <= Math.floor((x - s.ax + s.w) / CW); c++) if (Wd.ground[c]) Wd.ground[c].getContext('2d').drawImage(s.c, Math.round(x - s.ax - c * CW), Math.round(y - s.ay), s.w, s.h); };
  const sz = (s, k) => ({ c: s.c, w: s.w * k, h: s.h * k, ax: s.ax * k, ay: s.ay * k });
  const P = (w, h, ax, ay, f) => { const p = new Pix(w, h, ax, ay); f(p); return p.outline('#14162a').done(); };
  const coral = (k, C) => P(50, 56, 25, 52, p => { if (k === 0) { for (let i = 0; i < 6; i++) { let X = (i - 2.5) * 2, Y = 0, a = -1.57 + (i - 2.5) * .26; for (let j = 0; j < 5; j++) { const l = 5 + r() * 3, nx = X + Math.cos(a) * l, ny = Y + Math.sin(a) * l; p.limb(X, Y, nx, ny, 2.6 - j * .25, 2.3 - j * .25, C); X = nx; Y = ny; a += (r() - .5) * .7; } p.ell(X, Y, 2.2, 2.2, C[4]); } } else if (k === 1) { p.ell(0, -8, 14, 10, C); for (let i = 0; i < 16; i++) { const x = r() * 22 - 11, y = -r() * 14 - 2; p.curve([x, y, x + 2, y - 1, x + 4, y], C[1]); } } else for (let i = 0; i < 5; i++) { const x = (i - 2) * 6, h = 14 + r() * 22; p.limb(x * .6, 0, x, -h, 3, 3.6, C).ell(x, -h - .6, 2.4, 1.4, C[0]); } });
  const CC = [['#7a1f46', '#b8345e', '#ee5a7c', '#ff95a0', '#ffd4cc'], R.fin, R.jelly, ['#1c5a50', '#2e8c74', '#4cc49a', '#92ecc0', '#dcffe4']];
  for (let x = 30; x < 1640; x += 34 + r() * 60) if (r() < .75) if (Art.ok) put(sz(tinted(S.reef[r() * 3 | 0], '#1c5a78', .42), .38 + r() * .32), x, gy(x) + 2); else put(coral(r() * 3 | 0, CC[r() * 4 | 0]), x, gy(x) + 2);
  const lamp = P(40, 110, 12, 106, p => p.limb(0, 0, 0, -88, 2, 1.6, R.ship).limb(0, -88, 16, -94, 1.6, 1.4, R.ship).poly([12, -95, 24, -95, 26, -89, 10, -89], R.ship).rect(12, -89, 12, 2, '#fff0a0').rect(-4, -5, 8, 5, R.ship));
  const sign = P(40, 70, 20, 66, p => p.limb(0, 0, 3, -44, 1.4, 1.4, R.ship).save().tr(3, -50, .25).ell(0, 0, 11, 11, R.red).ell(0, 0, 8, 8, '#f4f8f4').rect(-6, -1.6, 12, 3.4, '#c8262a').restore());
  const taxi = P(90, 44, 45, 40, p => { p.dith = .4; p.poly([-36, -8, -36, -18, -20, -21, -12, -32, 14, -32, 24, -20, 37, -17, 38, -7], R.tank); p.poly([-17, -21, -10, -30, 0, -30, 0, -21], '#1d5a78').poly([3, -21, 3, -30, 12, -30, 19, -21], '#1d5a78').line(-14, -23, -8, -29, '#8ce0ec').rect(-6, -37, 12, 5, '#fff6d0').rect(-4, -36, 8, 2, '#c8262a'); for (const x of [-22, 22]) p.ell(x, -7, 7.4, 7.4, R.gun).ell(x, -7, 3, 3, R.steel); for (let i = 0; i < 12; i++) p.ell(-34 + r() * 68, -10 - r() * 10, 1.6, 1.2, i & 1 ? '#a87252' : '#358048'); });
  const bus = P(124, 60, 8, 56, p => { p.dith = .4; p.rect(0, -41, 104, 34, R.red); p.dith = 0; p.rect(0, -41, 104, 3, '#ffb09a').rect(0, -20, 104, 3, '#f4ead0'); for (let i = 0; i < 6; i++) p.rect(5 + i * 16, -35, 12, 12, ['#6fc4d4', '#2b7a98', '#164a68']).line(7 + i * 16, -26, 13 + i * 16, -34, '#b8f4f8'); p.rect(100, -36, 4, 26, '#164a68'); for (const x of [20, 82]) p.ell(x, -7, 8.6, 8.6, R.gun).ell(x, -7, 3.6, 3.6, R.steel); for (let i = 0; i < 22; i++) p.line(r() * 102, -41, r() * 102, -38, '#358048'), p.ell(r() * 102, -10 - r() * 8, 2, 1.4, R.rust[2]); for (let i = 0; i < 9; i++) { const x = r() * 100; p.line(x, -40, x, -34 + r() * 8, '#358048', 2); } });
  const vend = P(34, 54, 17, 50, p => { p.rect(-13, -44, 26, 44, ['#a4e4f0', '#4cb0d0', '#2a78a8', '#1c5480']).rect(-10, -40, 14, 26, '#dffaff'); for (let i = 0; i < 9; i++) p.rect(-9 + (i % 3) * 4.4, -38 + (i / 3 | 0) * 8, 3, 6, ['#c8262a', '#f6cf4e', '#358048', '#f28a1c'][r() * 4 | 0]); p.rect(6, -34, 4, 8, '#14303c').rect(-9, -10, 13, 5, '#14303c').px(8, -20, '#ff5140'); });
  const lant = P(40, 60, 20, 56, p => { p.poly([-10, 0, -7, -5, 7, -5, 10, 0], R.ship).rect(-3, -26, 6, 22, R.ship).rect(-9, -30, 18, 4, R.ship).rect(-7, -42, 14, 12, ['#fff0a0', '#ffb848', '#e87818']).rect(-1, -42, 2, 12, '#50606c').poly([-14, -42, 14, -42, 6, -50, -6, -50], R.ship).ell(0, -52, 2.6, 2.6, R.gold); });
  const gate = P(170, 170, 85, 166, p => { p.dith = .5; for (const x of [-56, 56]) { p.limb(x, 0, x, -118, 8, 7, R.red); p.rect(x - 11, -8, 22, 8, R.ship); for (let y = 12; y < 110; y += 16) p.curve([x - 7, -y, x, -y - 6, x + 7, -y - 9], '#f6cf4e', 2); } p.rect(-70, -112, 140, 9, R.red).poly([-82, -126, -74, -118, 74, -118, 82, -126, 60, -138, -60, -138], R.gold).poly([-82, -126, -84, -138, -68, -128], R.gold).poly([82, -126, 84, -138, 68, -128], R.gold).rect(-22, -118, 44, 16, '#10203a').rect(-20, -116, 40, 12, '#1e80b4'); p.curve([-14, -110, -8, -113, 0, -108, 8, -113, 14, -109], '#fff3a6', 2); });
  const wreck = P(330, 130, 165, 124, p => { p.dith = .5; p.poly([-150, -58, -120, 0, 120, 0, 158, -76, 130, -66, -60, -56], R.wood); p.dith = 0; for (let y = 8; y < 60; y += 9) p.line(-122 - y * .4, -y, 124 + y * .4, -y - y * .1, R.wood[1]); p.limb(-30, -56, -22, -118, 3.4, 2.4, R.wood).limb(-54, -96, 14, -102, 1.6, 1.4, R.wood).limb(60, -62, 70, -104, 3, 2, R.wood); p.poly([-52, -95, 12, -101, 4, -70, -12, -78, -30, -66, -44, -74], ['#d8d4c0', '#a8a898', '#7c8480']); for (let i = 0; i < 6; i++) p.ell(-90 + i * 34, -34, 5, 5, '#1c1018'); p.poly([-20, 0, -12, -26, 4, -18, 16, -30, 26, 0], '#1c1018'); for (let i = 0; i < 26; i++) { const x = -140 + r() * 280, y = -50 + r() * 20; if (this_op(p, x, y)) p.line(x, y, x, y + 4 + r() * 12, '#358048', 2); } });
  const A = Art.ok, NG = (s, a) => A ? a : s; // 有新圖就換新圖
  put(NG(gate, S.gate), 5560, gy(5560) + 1); put(NG(wreck, S.wreck), 3560, 200);
  put(NG(bus, S.bus), 1872, 199); [1700, 2140, 2480, 2760, 3090].forEach(x => put(NG(lamp, S.lamp), x, gy(x) + 1)); if (!A) [1760, 2330, 2920].forEach(x => put(sign, x, gy(x) + 1)); [2150, 3040, 3250].forEach(x => put(NG(taxi, S.taxi), x, gy(x) + 2)); [2010, 2700, 3190].forEach(x => put(NG(vend, S.vend), x, gy(x) + 1));
  [3900, 4180, 4360, 4640, 4720, 4870, 5060, 5300, 5480, 5650, 6080].forEach(x => put(NG(lant, S.lant), x, gy(x) + 1)); for (let x = 3950; x < 6250; x += 70 + r() * 90) if (gy(x) < 250 && gy(x + 14) < 250 && gy(x - 14) < 250) put(A ? sz(tinted(S.pcor, '#38206a', .3), .6 + r() * .5) : coral(r() * 3 | 0, CC[[0, 2][r() * 2 | 0]]), x, gy(x) + 2);
  for (const q of PLATS) {
    if (q.t === 'bus' || q.t === 'base' && Art.ok) continue; const w = q.w;
    if (q.t === 'coral' && Art.ok) { const k = (w + 14) / S.ledge.w, s = sz(S.ledge, k), g0 = gy(q.x + w / 2), top = q.y - 5 * k; if (g0 < top + s.h + 24) s.h = g0 + 3 - top; else put(sz(S.ledge, (g0 + 6 - top - s.h * .86) / S.ledge.h), q.x + w / 2, g0 + 3); s.ay = 0; put(s, q.x + w / 2, top); continue; }
    if (A && q.t !== 'coral') { const s0 = q.t === 'jade' ? S.jade : q.t === 'deck' ? tinted(S.slab, '#7a4418', .5) : S.slab, k = (w + 12) / s0.w, s = sz(s0, k); s.ay = q.t === 'jade' ? 5 * k : 4 * k; put(s, q.x + w / 2, q.y); continue; }
    put(P(w + 12, 44, 6, 6, p => {
      p.dith = .5;
      if (q.t === 'coral' || q.t === 'base') { p.poly([0, 0, w, 0, w - 6, 8, w * .7, 14, w * .5, 24, w * .32, 13, 5, 8], CC[0]).rect(0, 0, w, 3, CC[0][4]); for (let i = 0; i < 9; i++) p.ell(5 + r() * (w - 10), 5 + r() * 4, 1.6, 1.6, CC[0][1]); }
      if (q.t === 'ledge') { p.rect(0, 0, w, 9, R.ship).rect(0, 0, w, 2, R.ship[4]); for (let x = 3; x < w - 3; x += 12) p.rect(x, 4, 6, 2, R.ship[1]); p.rect(6, 9, w - 12, 3, R.ship[0]); for (let i = 0; i < 9; i++) { const x = 4 + r() * (w - 8); p.line(x, 9, x, 12 + r() * 16, '#358048', r() < .4 ? 2 : 1); } }
      if (q.t === 'deck') { p.rect(0, 0, w, 7, R.wood).rect(0, 0, w, 2, R.wood[4]); for (let x = 9; x < w; x += 13) p.line(x, 1, x, 6, R.wood[0]); p.limb(8, 7, 12, 24, 1.6, 1.6, R.wood).limb(w - 8, 7, w - 12, 24, 1.6, 1.6, R.wood); }
      if (q.t === 'jade') { const J = ['#1c5a50', '#2e8c74', '#4cc49a', '#92ecc0', '#dcffe4']; p.rect(0, 0, w, 10, J).rect(0, 0, w, 2, J[4]).rect(4, 10, w - 8, 3, R.gold); for (let x = 5; x < w - 6; x += 11) p.curve([x, 7, x, 4, x + 5, 4, x + 5, 7], J[0]); p.poly([w * .4, 13, w * .6, 13, w * .5, 24], J); }
    }), q.x, q.y);
  }
  for (let x = 14; x < LEVEL; x += 26 + r() * 70) { const s = secOf(x); if (gy(x) < 250 && r() < [.8, .5, .35][s]) Wd.kelp.push({ x, h: 14 + r() * [34, 30, 24][s], p: r() * 6, c: [['#1e6a48', '#37a066'], ['#1c5a48', '#2e8060'], ['#6a2a7a', '#b050b0']][s], w: r() < .5 ? 3 : 2 }); }
}
/* 地面：沿著地形把岩層圖一欄一欄貼上去，段落交界用雜訊接起來 */
function reefGround(g, x0, n) {
  const TX = [Art.im.ground, Art.im.groundc, Art.im.groundp], BG = ['#2b1a14', '#161a20', '#150c2a'];
  const col = (s, i, x, y, d, l) => { const t = TX[s], W = t.width / 2, H = t.height / 2; let q = x % (s ? W * 2 : W); if (q >= W) q = W * 2 - 1 - q; if (d < H) g.drawImage(t, q * 2, d * 2, 2, Math.min(l, H - d) * 2, i, y + d, 1, Math.min(l, H - d)); if (d + l > H) { g.fillStyle = BG[s]; g.fillRect(i, y + Math.max(d, H), 1, d + l - Math.max(d, H)); } };
  for (let i = 0; i < n; i++) { const x = x0 + i, y = gy(x), D = GH - y; if (D <= 0) continue; if (Math.abs(x - 1640) > 30 && Math.abs(x - 3860) > 30) col(secOf(x), i, x, y, 0, D); else for (let d = 0; d < D; d += 3) col(secOf(x + (vnoise(x / 9, d / 9) - .5) * 60), i, x, y, d, 3); }
  g.fillStyle = '#0006'; for (let i = 0; i < n; i++) { const x = x0 + i, y = gy(x); if (y < GH && (gy(x - 3) > y + 8 || gy(x + 3) > y + 8)) g.fillRect(i, y + 3, 1, GH); } // 坑洞邊緣壓暗
}
/* 中景剪影：珊瑚、街燈和計程車、石燈籠和珊瑚 */
function buildReef() {
  if (!Art.ok) return; const r = rng(23), c = mkC((LEVEL * .5 + 600) * 2, VH * 2), g = c.getContext('2d'); g.scale(2, 2);
  const SET = [[S.reef[0], S.reef[1], S.reef[2], S.kelp], [S.lamp, S.taxi, S.vend, S.kelp, S.lamp, S.reef[1]], [S.pcor, S.lant, S.pcor, S.reef[0], S.lant]], C = ['#1d7390', '#1b5468', '#3c2c80'], A = [.62, .72, .7];
  for (let x = 10; x < c.width / 2; x += 60 + r() * 80) { const n = secOf(x * 2 + 200), s = tinted(SET[n][r() * SET[n].length | 0], C[n], A[n]), k = .9 + r() * .7; g.drawImage(s.c, x, 206 - s.h * k, s.w * k, s.h * k); }
  Wd.reef = c;
}
/* 敵人配置：[觸發 x, 種類, 選項] */
const SPAWN = [
  [196, 'pow', { w: 'H' }], [300, 'shrimp', { idle: 1 }], [318, 'barrel'], [334, 'shrimp', { idle: 1 }], [352, 'shrimp', { idle: 1 }], [440, 'puff', { y: 120 }], [520, 'shrimp'], [548, 'shrimp'], [610, 'box'], [672, 'gunner', { y: 140 }], [690, 'coins', { y: 128 }], [770, 'shrimp'], [800, 'jelly', { y: 120 }], [860, 'crab'], [930, 'pow', { w: 'S' }], [1010, 'shrimp'], [1034, 'gunner'], [1064, 'coins', { y: 100 }], [1110, 'puff', { y: 110 }], [1160, 'manta', { y: 62 }], [1200, 'barrel'], [1216, 'shrimp', { idle: 1 }], [1236, 'shrimp', { idle: 1 }],
  [1690, 'pow', { w: 'G' }], [1760, 'shrimp'], [1790, 'crab'], [1900, 'gunner', { y: 150 }], [1940, 'gunner', { y: 150 }], [1990, 'jelly', { y: 110 }], [2070, 'pow', { w: 'R', y: 118 }], [2110, 'conch'], [2170, 'shrimp'], [2200, 'shrimp', { l: 1 }], [2260, 'puff', { y: 100 }], [2285, 'coins', { y: 128 }], [2310, 'crab'], [2350, 'manta', { y: 56 }], [2380, 'box'],
  [2470, 'tank'], [2560, 'shrimp'], [2580, 'shrimp'], [2600, 'shrimp'], [2640, 'barrel'], [2690, 'gunner', { y: 126 }], [2720, 'gunner', { y: 126 }], [2740, 'crab'], [2790, 'shrimp'], [2810, 'shrimp'], [2850, 'conch'], [2880, 'manta', { y: 60 }], [2930, 'barrel'], [2950, 'crab'], [2980, 'crab'], [3020, 'gunner', { y: 140 }], [3060, 'puff', { y: 90 }], [3080, 'puff', { y: 120 }], [3140, 'conch'], [3160, 'shrimp'], [3180, 'shrimp'], [3210, 'pow', { w: 'F' }], [3260, 'pow', { w: 'H' }],
  [3880, 'pow', { w: 'L' }], [3940, 'elite'], [3970, 'shrimp'], [4000, 'coins', { y: 150 }], [4030, 'jelly', { y: 110 }], [4160, 'elite'], [4190, 'conch'],
  [4850, 'pow', { w: 'S' }], [4900, 'crab'], [4950, 'elite', { y: 134 }], [4970, 'coins', { y: 118 }], [5010, 'manta', { y: 56 }], [5060, 'elite'], [5090, 'elite', { l: 1 }], [5160, 'conch'], [5250, 'elite', { y: 126 }], [5270, 'crab'], [5290, 'puff', { y: 90 }], [5320, 'jelly', { y: 110 }], [5400, 'box'], [5430, 'pow', { w: 'R' }], [5470, 'pow', { w: 'F' }],
];
const LOCKS = [
  { x: 1400, waves: [[['shrimp', 1], ['shrimp', 1], ['shrimp', -1]], [['gunner', 1], ['gunner', -1], ['puff', 1, 90], ['puff', -1, 110]], [['crab', 1], ['shrimp', -1], ['shrimp', 1], ['manta', 1, 60]]], drop: 'H' },
  { x: 3560, boss: 'hermit' },
  { x: 4440, waves: [[['elite', 1], ['shrimp', 1], ['shrimp', -1], ['jelly', 1, 100]], [['crab', 1], ['crab', -1], ['puff', 1, 80], ['puff', -1, 80]], [['elite', 1], ['elite', -1], ['manta', 1, 56], ['manta', -1, 80], ['shrimp', 1]]], drop: 'F' },
  { x: 5890, boss: 'dragon' },
];
