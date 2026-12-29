'use strict';
/* 像素繪製引擎＋所有角色造型。沒有任何外部圖片，全部在載入時畫出來。
   座標原點＝角色的腳底中央（或指定的錨點），一律面向右。 */
const hexCache = {};
function hex(h) {
  if (hexCache[h] !== undefined) return hexCache[h];
  const n = parseInt(h.slice(1), 16);
  return hexCache[h] = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const LX = -.42, LY = -.74, LZ = .52;

class Pix {
  constructor(w, h, ax, ay, s = 1) {
    this.w = Math.ceil(w * s); this.h = Math.ceil(h * s); this.ax = ax * s; this.ay = ay * s;
    this.d = new Uint32Array(this.w * this.h);
    this.m = { a: 0, x: this.ax, y: this.ay, s }; this.st = []; this.dith = 0;
  }
  save() { this.st.push({ ...this.m }); return this; }
  restore() { this.m = this.st.pop(); return this; }
  tr(x, y, rot = 0, s = 1) { const p = this.T(x, y); this.m = { a: this.m.a + rot, x: p[0], y: p[1], s: this.m.s * s }; return this; }
  T(x, y) { const m = this.m, c = Math.cos(m.a) * m.s, n = Math.sin(m.a) * m.s; return [m.x + x * c - y * n, m.y + x * n + y * c]; }
  put(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  shade(ramp, v, x, y) {
    const n = ramp.length; let i = v * n + (this.dith ? BAYER[(y & 3) * 4 + (x & 3)] * this.dith : 0);
    return hex(ramp[i < 0 ? 0 : i >= n ? n - 1 : i | 0]);
  }
  ell(cx, cy, rx, ry, ramp, rot = 0) {
    const [X, Y] = this.T(cx, cy), s = this.m.s, a = this.m.a + rot, c = Math.cos(a), n = Math.sin(a), R = Math.max(rx, ry) * s + 1;
    const flat = typeof ramp === 'string';
    for (let y = Math.floor(Y - R); y <= Y + R; y++) for (let x = Math.floor(X - R); x <= X + R; x++) {
      const dx = x + .5 - X, dy = y + .5 - Y, lx = (dx * c + dy * n) / (rx * s), ly = (-dx * n + dy * c) / (ry * s), q = lx * lx + ly * ly;
      if (q > 1) continue;
      if (flat) { this.put(x, y, hex(ramp)); continue; }
      const nx = lx * c - ly * n, ny = lx * n + ly * c, nz = Math.sqrt(1 - q);
      this.put(x, y, this.shade(ramp, Math.max(0, (nx * LX + ny * LY + nz * LZ + .45) / 1.45), x, y));
    }
    return this;
  }
  limb(x1, y1, x2, y2, r1, r2, ramp) {
    const A = this.T(x1, y1), B = this.T(x2, y2), s = this.m.s; r1 *= s; r2 *= s;
    const R = Math.max(r1, r2) + 1, vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy || 1e-6, flat = typeof ramp === 'string';
    for (let y = Math.floor(Math.min(A[1], B[1]) - R); y <= Math.max(A[1], B[1]) + R; y++)
      for (let x = Math.floor(Math.min(A[0], B[0]) - R); x <= Math.max(A[0], B[0]) + R; x++) {
        const px = x + .5 - A[0], py = y + .5 - A[1], t = Math.min(1, Math.max(0, (px * vx + py * vy) / L)), r = r1 + (r2 - r1) * t;
        const nx = (px - vx * t) / r, ny = (py - vy * t) / r, q = nx * nx + ny * ny;
        if (q > 1) continue;
        this.put(x, y, flat ? hex(ramp) : this.shade(ramp, Math.max(0, (nx * LX + ny * LY + Math.sqrt(1 - q) * LZ + .45) / 1.45), x, y));
      }
    return this;
  }
  poly(pts, ramp) { // pts = [x,y,x,y...]；ramp 是陣列時由上往下變暗
    const P = []; for (let i = 0; i < pts.length; i += 2) P.push(this.T(pts[i], pts[i + 1]));
    let y0 = 1e9, y1 = -1e9; for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const flat = typeof ramp === 'string';
    for (let y = Math.floor(y0); y <= y1; y++) {
      const yc = y + .5, xs = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++)
        this.put(x, y, flat ? hex(ramp) : this.shade(ramp, 1 - (y - y0) / (y1 - y0 + .01), x, y));
    }
    return this;
  }
  rect(x, y, w, h, ramp) { return this.poly([x, y, x + w, y, x + w, y + h, x, y + h], ramp); }
  line(x1, y1, x2, y2, c, t = 1) {
    const A = this.T(x1, y1), B = this.T(x2, y2), n = Math.ceil(Math.max(Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]), 1)), k = Math.max(1, Math.round(t * this.m.s)), o = (k - 1) >> 1;
    for (let i = 0; i <= n; i++) { const x = Math.floor(A[0] + (B[0] - A[0]) * i / n), y = Math.floor(A[1] + (B[1] - A[1]) * i / n); for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) this.put(x + a - o, y + b - o, hex(c)); }
    return this;
  }
  px(x, y, c) { return this.line(x, y, x, y, c); }
  curve(pts, c, t = 1) { for (let i = 0; i + 3 < pts.length; i += 2) this.line(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], c, t); return this; }
  // 只在已經有顏色的地方加花紋
  tex(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x; if (this.d[i]) { const c = fn(x, y, this.d[i]); if (c) this.d[i] = typeof c === 'string' ? hex(c) : c; } } return this; }
  rim(c) { const s = this.d.slice(), w = this.w, C = hex(c); for (let y = 1; y < this.h; y++) for (let x = 1; x < w; x++) { const i = y * w + x; if (s[i] && !s[i - w]) this.d[i] = C; } return this; }
  outline(c = '#0a0a14') {
    const s = this.d.slice(), w = this.w, h = this.h, C = hex(c);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!s[i] && ((x && s[i - 1]) || (x < w - 1 && s[i + 1]) || (y && s[i - w]) || (y < h - 1 && s[i + w]))) this.d[i] = C; }
    return this;
  }
  done() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const g = c.getContext('2d'), im = g.createImageData(this.w, this.h); new Uint32Array(im.data.buffer).set(this.d); g.putImageData(im, 0, 0);
    return { c, w: this.w, h: this.h, ax: Math.round(this.ax), ay: Math.round(this.ay) };
  }
}
function tinted(s, col, alpha = 1) {
  const k = 't' + col + alpha; if (s[k]) return s[k];
  const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d');
  g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha; g.fillStyle = col; g.fillRect(0, 0, s.w, s.h);
  return s[k] = { c, w: s.w, h: s.h, ax: s.ax, ay: s.ay };
}
// 畫圖：flip 左右翻、rot 旋轉、fy 上下翻
function spr(g, s, x, y, flip, rot = 0, fy = 1, sc = 1) {
  if (!s) return; x = Math.round(x); y = Math.round(y);
  if (!flip && !rot && fy === 1 && sc === 1) { g.drawImage(s.c, x - s.ax, y - s.ay); return; }
  g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale((flip ? -1 : 1) * sc, fy * sc); g.drawImage(s.c, -s.ax, -s.ay); g.restore();
}

/* ───────── 色盤 ───────── */
const R = {
  suit: ['#0c1120', '#151d33', '#22304f', '#36486f', '#5a7299'],
  fur: ['#0a0a12', '#151622', '#242636', '#3b3f55', '#646b88'],
  steel: ['#2b3342', '#475469', '#6f8097', '#a3b4c6', '#e2edf5'],
  gun: ['#15171f', '#2a2e3a', '#464d5e', '#717b8f', '#aab5c4'],
  fin: ['#8a3208', '#c9550c', '#f28a1c', '#ffbf3f', '#ffe48a'],
  red: ['#4a0a16', '#8a1420', '#c8262a', '#ee5140', '#ff9468'],
  shrimp: ['#6b1a18', '#a8321f', '#de5a2c', '#f98b4a', '#ffc78a'],
  shrimpB: ['#143a5a', '#1f6284', '#3292a8', '#62c4c4', '#b4f0dc'],
  shrimpG: ['#4c1f63', '#7a3292', '#ab50b8', '#d884d6', '#ffc4ee'],
  crab: ['#4d0c20', '#8c1a28', '#c7332f', '#ea6244', '#ffa273'],
  gold: ['#5c3208', '#98610f', '#d19a24', '#f6cf4e', '#fff3a6'],
  puff: ['#6e4a10', '#ab7d18', '#dcb02e', '#f8dc62', '#fff6b8'],
  jelly: ['#5b2a86', '#8b45b0', '#bf6dd2', '#eda2ea', '#ffe0fb'],
  manta: ['#101a3c', '#1b2c5c', '#2c4a86', '#4a74b4', '#86b4dc'],
  shell: ['#4a2a3c', '#7e4a55', '#b87a72', '#e4b096', '#fbe3c4'],
  tank: ['#6b4306', '#a8720c', '#e0a51a', '#fbd044', '#fff0a0'],
  rust: ['#2c1a1c', '#54302a', '#7e4c38', '#a87252', '#cfa27c'],
  ship: ['#1e2630', '#333f4c', '#50606c', '#768791', '#a6b6ba'],
  wood: ['#3a1f14', '#5f3620', '#8a5430', '#b57c48', '#dcae78'],
  skin: ['#8c4a34', '#c07a52', '#e8ab7c', '#fbd0a4', '#fff0d4'],
  dragon: ['#0b2350', '#124a86', '#1e80b4', '#46b8d0', '#a4f0e4'],
  dragonR: ['#48081c', '#86142a', '#c42c30', '#ee6238', '#ffb45c'],
  belly: ['#8a6a3c', '#bf9a58', '#e6cb86', '#fbeab8', '#fffbe6'],
  mane: ['#c9d8e8', '#e4eef6', '#ffffff'], maneR: ['#e08a18', '#ffc238', '#fff0a0'],
  green: ['#12301f', '#1e5230', '#358048', '#62b064', '#a8dc8c'],
};
const S = {}; // 所有圖
const frames = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/* ───────── 潛水貓 ───────── */
function catHead(p, mood = 0) { // 原點＝脖子
  p.poly([-6, -11, -5, -20, 0, -13], R.fur).poly([-4.6, -13, -4.2, -17.5, -1.6, -13], '#a4506a');
  p.ell(1, -7.5, 8.6, 7.4, R.fur);
  p.poly([2, -13, 6.5, -20.5, 8.6, -11], R.fur).poly([3.8, -13, 6.2, -17.6, 7.3, -12.5], '#d87890');
  p.limb(-6.5, -9, 4, -12.8, 1, 1, '#1d2436');                       // 面鏡綁帶
  p.poly([1, -12.5, 10, -12.5, 11.5, -10, 11, -4.6, 8.4, -3.4, 2, -3.6, 0, -6], '#e8eef4');   // 白框
  p.poly([2, -11.4, 9.4, -11.4, 10.4, -9.6, 10, -5.4, 8, -4.4, 2.6, -4.6, 1, -6.4], ['#1580a8', '#28b0cc', '#6fe0e6']);
  if (mood === 2) { p.line(2.6, -10, 4.4, -7, '#0c1120').line(4.4, -10, 2.6, -7, '#0c1120').line(7, -10, 8.8, -7, '#0c1120').line(8.8, -10, 7, -7, '#0c1120'); }
  else {
    p.ell(3.9, -7.7, 1.75, 2.4, '#f8f05a').ell(8, -7.7, 1.6, 2.4, '#f8f05a');
    p.rect(3.9, -9.4, 1, 3.6, '#10121c').rect(8, -9.4, 1, 3.6, '#10121c');
    if (mood === 1) p.line(2, -10.6, 5.4, -9.4, '#0c1120').line(6.8, -9.4, 9.8, -10.6, '#0c1120');
  }
  p.line(2.4, -10.8, 3.4, -10.8, '#ffffff');
  p.ell(8.2, -1.6, 2.8, 2.2, R.gun).px(8.6, -2, '#ff8a2a');            // 呼吸器
  p.line(1, -1.6, -3, -.4, '#d8dce8').line(1.5, -2.6, -2.5, -2.8, '#9aa2b8');
}
function catUpper(p, mood) { // 原點＝髖部
  p.limb(-7.4, -1, -6.2, -10, 2.7, 2.7, R.steel).limb(-8, -4.4, -4.8, -4.8, .9, .9, '#f28a1c').rect(-7.4, -14.6, 2.6, 2.2, R.gun);
  p.limb(-.6, -1.5, .6, -8.6, 4.6, 5.2, R.suit);
  p.poly([-3, -10.4, 4.8, -10.4, 5.2, -3.4, -3.4, -3], ['#2b3a30', '#41543e', '#617a54']); // 戰術背心
  p.line(-2, -10, 3.8, -3.6, '#f28a1c').rect(1.4, -6.4, 3, 2.6, '#22301f').rect(-2.6, -5.8, 2.6, 2.4, '#22301f').px(3.4, -9, '#58f0ff');
  p.limb(-4.4, -.6, 4.4, -.6, 1, 1, '#141824').px(1, -1, '#d19a24');
  p.save().tr(1, -10.6); catHead(p, mood); p.restore();
  p.curve([-6, -13.6, -4, -14.6, -1, -11.6, 5, -10.6, 8, -11.6], '#2a2e3a');
  p.limb(-4, -10.6, 5, -10.4, 1.3, 1.5, R.red);                         // 圍巾
}
function catLeg(p, hx, hy, fx, fy, back, fa = 0) {
  const kx = (hx + fx) / 2 + 2.2, ky = (hy + fy) / 2 - .6, r = back ? R.suit.slice(0, 4) : R.suit;
  p.limb(hx, hy, kx, ky, 2.7, 2.2, r).limb(kx, ky, fx, fy - 1.8, 2.2, 1.8, r);
  p.save().tr(fx, fy - 1.4, fa); p.poly([-2.4, -1.4, 1.4, -1.6, 8.4, .2, 8.6, 1.4, -2.4, 1.4], back ? R.fin.slice(0, 3) : R.fin); p.restore();
}
function buildCat() {
  const LW = 34, LH = 24;
  const legs = f => { const p = new Pix(LW, LH, 15, 20); f(p); return p.outline().done(); };
  S.legIdle = [legs(p => { catLeg(p, -2.4, -9, -4, 0, 1); catLeg(p, 2, -9, 3, 0); })];
  S.legRun = frames(8, i => legs(p => { const a = i / 8 * 6.283, L = (t, b) => catLeg(p, b ? -1.5 : 1.5, -9, Math.sin(t) * 7.5, -Math.max(0, Math.cos(t)) * 5.5, b, -Math.sin(t) * .5 + (Math.cos(t) > 0 ? .35 : 0)); L(a + 3.1416, 1); L(a, 0); }));
  S.legJump = [legs(p => { catLeg(p, -2, -9, -6, -1, 1, .7); catLeg(p, 2, -9, 4, -4, 0, .4); })];
  S.legFall = [legs(p => { catLeg(p, -2, -9, -5, 1, 1, .9); catLeg(p, 2, -9, 3, 1, 0, .8); })];
  S.legCrouch = [legs(p => { catLeg(p, -2, -4, -5, 0, 1); catLeg(p, 2, -4, 5, 0); })];
  S.catUp = [0, 1, 2].map(m => { const p = new Pix(36, 42, 17, 36); catUpper(p, m); return p.rim('#7f9cc6').outline().done(); });
  S.catFace = (() => { const p = new Pix(28, 26, 12, 23); catHead(p, 1); return p.rim('#7f9cc6').outline().done(); })();
  const pt = m => { const p = new Pix(34, 34, 14, 29, 3); p.dith = .55; p.limb(-1, 2, 1, 8, 9, 11, R.suit); p.limb(-9, 1, 9, 1, 2.4, 2.8, R.red); catHead(p, m); return p.outline().done(); };
  S.catPort = [pt(0), pt(1), pt(2)];
  { const p = new Pix(74, 56, 30, 44, 3); p.dith = .5; catLeg(p, -2.4, -9, -7, 0, 1); catLeg(p, 2, -9, 6, 0); p.save().tr(0, -9); catUpper(p, 1); p.restore(); p.save().tr(1, -17, -.32); gunDraw(p, 'H'); p.restore(); S.catBig = p.outline().done(); }
  // 武器（含手臂），24 個角度
  S.gun = {}; for (const w of ['P', 'H', 'S', 'R', 'L']) S.gun[w] = frames(24, i => { const p = new Pix(64, 64, 32, 32); p.tr(0, 0, i / 24 * 6.28318); gunDraw(p, w); return p.outline().done(); });
  S.claw = frames(3, i => { const p = new Pix(40, 40, 8, 22); for (let k = 0; k < 3; k++) { const o = k * 5; p.curve([4 + i * 3, -17 + o, 16 + i * 4, -11 + o, 20 + i * 4, -2 + o, 14 + i * 3, 8 + o], i === 2 ? '#8ce8f4' : '#ffffff', i === 1 ? 2 : 1); } return p.done(); });
  { const p = new Pix(40, 46, 17, 38); p.save().tr(0, -4); p.limb(-1, -2, 1, -12, 5, 5, ['#9fd8f0', '#d4f4ff', '#ffffff']); p.save().tr(1, -13); catHead(p, 2); p.restore(); p.restore(); p.tex((x, y, c) => null); p.limb(-4, -37, 6, -37, 1.2, 1.2, '#fff080'); p.poly([-5, -14, -16, -22, -14, -10], '#ffffff'); S.ghost = p.outline('#bfeaff').done(); }
}
function gunDraw(p, w) { // 原點＝肩膀，朝右
  p.limb(0, 0, 4, 3.4, 2.3, 2, R.suit).limb(4, 3.4, 8, 1.6, 2, 1.7, R.suit).ell(8.4, 1.4, 1.9, 1.7, R.fur);
  if (w === 'P') p.rect(8, -2, 8, 3, R.gun).rect(8, 0, 2.6, 3.4, R.gun).px(15, -2, '#e2edf5');
  if (w === 'H') p.rect(3, -2, 14, 4.4, R.gun).rect(17, -1, 6, 2, R.steel).rect(22, -1.6, 2, 3.2, R.gun).ell(11, 4, 3, 3, R.gold).rect(6, -4, 6, 1.4, R.gun).rect(0, -1.4, 4, 3, R.gun);
  if (w === 'S') p.rect(2, -.6, 6, 3.4, R.wood).rect(7, -2.2, 14, 2.2, R.gun).rect(8, 0, 11, 1.6, R.gun).rect(12, 0, 5, 2.8, R.wood).rect(20, -2.6, 2, 3, R.steel);
  if (w === 'R') p.limb(-2, -2.4, 16, -2.4, 3.2, 3.2, R.green).limb(15, -2.4, 19, -2.4, 3.6, 3.8, R.green).ell(20.4, -2.4, 2.4, 2.6, R.red).rect(4, -6.4, 4, 1.4, R.gun).line(3, -5, 3, 0, '#f6cf4e');
  if (w === 'L') { p.limb(-3, 2, 3, -1, 1.2, 2, R.puff).limb(3, -1, 10, -.4, 2, 2.6, R.puff).limb(10, -.4, 18, -1, 2.6, 3.2, R.puff); p.ell(19, -1, 4, 3.4, R.puff).line(19, .8, 23, .4, '#5a2a08').ell(19.4, -3, 1.6, 1.6, '#ffffff').px(20, -3, '#10121c').line(17.4, -5, 20.6, -4.2, '#5a2a08'); for (let i = 0; i < 4; i++) p.px(3 + i * 4, -1.6, '#58f0ff'); p.rect(7, 2, 5, 1.6, R.gun); }
}
/* ───────── 蝦兵蟹將 ───────── */
function shrimp(p, o) {
  const c = o.ramp, b = o.bob || 0;
  p.line(-1, -9, o.f1, -1, c[1], 2).line(2, -9, o.f2, -1, c[2], 2).line(o.f1, -1, o.f1 + 2, -1, c[1]).line(o.f2, -1, o.f2 + 2, -1, c[2]);
  p.save().tr(0, -b);
  p.poly([-9, -7, -15, -11, -14, -6, -16, -2, -9, -4], c);
  p.ell(-8, -7, 3.4, 3, c).ell(-5, -9.5, 4.2, 3.8, c).ell(-2, -13, 5, 4.6, c).ell(0, -18, 5.6, 5.4, c);
  p.curve([-7, -4.6, -4.6, -6.4, -1, -9], R.belly[2]).px(3, -13, R.belly[3]).px(3.6, -16, R.belly[3]);
  for (const [x, y] of [[-6.6, -8.6], [-4, -12], [-3.4, -16]]) p.line(x - 1, y - 1, x + 1.4, y + 2, c[1]);
  p.ell(2, -24, 6, 5.4, c).poly([5, -25, 13, -24, 6, -21.6], c);
  p.curve([6, -26, 2, -33, -8, -36, -17, -33 + b * 2], c[3]).curve([7, -26, 6, -34, -2, -39, -11, -39 + b * 2], c[2]);
  p.poly([-5, -26, -3, -31, 2, -32.6, 7, -30.5, 8.4, -26.5], R.steel).limb(-5, -26, 8.6, -26.4, .9, .9, '#f6cf4e').limb(1, -33, 1.4, -35, .8, .8, '#f6cf4e');
  p.poly([1, -35, -5, -38, -7, -33, -2, -34], R.red);
  if (o.scared) { p.ell(5, -24.4, 3, 3.6, '#ffffff').ell(10, -24.8, 2.6, 3.4, '#ffffff').px(5.4, -24, '#10121c').px(10.4, -24.4, '#10121c').ell(8, -18, 1.8, 2.6, '#4a0a16'); p.limb(0, -18, -6, -26, 1.4, 1.2, c).limb(3, -18, 10, -29, 1.4, 1.2, c); }
  else { p.ell(6, -23.8, 2.3, 2.3, '#ffffff').px(7, -23.6, '#10121c').px(7, -24.4, '#10121c').line(4, -26, 8, -25, '#3a0a10'); }
  p.restore();
}
function trident(p, a, x = 4, y = -15) { p.save().tr(x, y, a).limb(-13, 0, 13, 0, .8, .8, '#8a5430').line(13, -3, 13, 3, '#e2edf5').line(13, -3, 18, -3, '#e2edf5').line(13, 0, 20, 0, '#ffffff').line(13, 3, 18, 3, '#a3b4c6').restore(); }
function buildFoes() {
  const mk = (ramp, gun) => {
    const F = f => { const p = new Pix(60, 60, 28, 48); f(p); return p.outline().done(); };
    const arm = (p, x, y) => p.limb(2, -17, x, y, 1.5, 1.3, ramp);
    const hold = (p, a) => { if (gun) { arm(p, 7, -15); p.save().tr(5, -15, a).rect(-3, -1.6, 13, 3.4, R.gun).limb(10, 0, 13, 0, 2, 2.8, R.gold).ell(2, -3, 2.4, 2, '#8cf0f4').restore(); } else { trident(p, a); arm(p, 5, -14.6); } };
    return {
      walk: frames(4, i => F(p => { const a = i / 4 * 6.283; shrimp(p, { ramp, f1: Math.sin(a) * 4 - 1, f2: -Math.sin(a) * 4 + 1, bob: i & 1 }); hold(p, gun ? .1 : -.25); })),
      aim: F(p => { shrimp(p, { ramp, f1: -4, f2: 4 }); if (gun) hold(p, 0); else { trident(p, .1, -3, -25); p.limb(1, -18, -3, -25, 1.5, 1.3, ramp); } }),
      up: F(p => { shrimp(p, { ramp, f1: -4, f2: 4 }); hold(p, -.6); }),
      thr: F(p => { shrimp(p, { ramp, f1: -5, f2: 5 }); arm(p, 11, -15); }),
      scare: F(p => shrimp(p, { ramp, f1: -3, f2: 4, scared: 1, bob: 1 })),
      hurt: F(p => shrimp(p, { ramp, f1: -6, f2: 7, scared: 1 })),
    };
  };
  S.shrimp = mk(R.shrimp, 0); S.gunner = mk(R.shrimpB, 1); S.elite = mk(R.shrimpG, 1);
  { const p = new Pix(44, 12, 22, 6); trident(p, 0, 0, 0); S.trident = p.outline().done(); }
  { const p = new Pix(22, 18, 9, 14); p.poly([-5, 0, -3, -5, 2, -6.6, 7, -4.5, 8.4, -.5], R.steel).limb(-5, 0, 8.6, -.4, .9, .9, '#f6cf4e').poly([1, -9, -5, -12, -7, -7, -2, -8], R.red); S.helmet = p.outline().done(); }
  // 蟹將
  const claw = (p, x, y, a, s, open) => { p.save().tr(x, y, a, s); p.ell(4, 0, 7, 6, R.crab); p.poly([6, -5, 18, -8 - open, 20, -2 - open * .6, 9, 1], R.crab).poly([6, 5, 16, 6 + open, 19, 1 + open * .5, 9, 0], R.crab.slice(0, 4)); for (let i = 0; i < 3; i++) p.px(11 + i * 2.6, -1.5 - open * .5, '#fff3d0'); p.restore(); };
  const crab = (i, mode) => {
    const p = new Pix(84, 62, 40, 54), a = i / 4 * 6.283, b = i & 1;
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const o = Math.sin(a + k * 2.1 + s) * 2.5, kx = s * (15 + k * 3), fx = s * (12 + k * 5) + o; p.limb(s * 9, -11, kx, -13 + k * 2, 1.8, 1.5, R.crab.slice(0, 3)).limb(kx, -13 + k * 2, fx, -.5, 1.5, .8, R.crab.slice(0, 4)); }
    p.save().tr(0, -b);
    if (mode !== 'guard') { p.limb(-11, -18, -18, -22, 2.4, 2.2, R.crab); claw(p, -19, -23, -1.9 + (mode === 'atk' ? -.4 : 0), .85, 2); }
    p.ell(0, -15, 15, 10, R.crab); p.poly([-11, -11, 11, -11, 8, -6.4, -8, -6.4], R.belly);
    p.poly([-13, -19, -9, -25, 9, -25, 13, -19, 9, -16, -9, -16], R.gold).ell(0, -20, 2.6, 2.6, R.red).line(-12, -19, 12, -19, '#5c3208');
    p.poly([-9, -25, -15, -34, -5, -26], R.gold).poly([9, -25, 15, -34, 5, -26], R.gold);
    p.limb(-1, -25, -1, -29, 1.2, 1.2, R.crab).limb(6, -25, 6, -29, 1.2, 1.2, R.crab).ell(-1, -30, 2.7, 2.7, '#ffffff').ell(6, -30, 2.7, 2.7, '#ffffff').rect(-.4, -31, 1.8, 2, '#10121c').rect(6.6, -31, 1.8, 2, '#10121c').line(-4, -33.4, 1, -31.6, '#4d0c20', 1).line(9, -33.4, 4.4, -31.6, '#4d0c20', 1);
    if (mode === 'guard') { claw(p, 13, -9, -1.35, 1.25, 0); claw(p, 6, -7, -1.2, .95, 0); }
    else if (mode === 'atk') { p.limb(11, -18, 18, -17, 2.6, 2.4, R.crab); claw(p, 19, -17, 0, 1.15, 4); }
    else { p.limb(11, -18, 17, -22, 2.4, 2.2, R.crab); claw(p, 18, -23, -1.1, 1, 2); }
    p.restore(); return p.outline().done();
  };
  S.crab = { walk: frames(4, i => crab(i, 'walk')), guard: frames(4, i => crab(i, 'guard')), atk: crab(0, 'atk') };
  // 河豚
  S.puff = [8, 11, 15].map((r, k) => { const p = new Pix(52, 52, 26, 26), n = 14; for (let i = 0; i < n; i++) { const a = i / n * 6.283; p.save().tr(0, 0, a).poly([r - 2, -1.6, r + 2 + k * 1.6, 0, r - 2, 1.6], '#fff6d8').restore(); } p.poly([-r + 1, 0, -r - 6, -5, -r - 5, 5], R.fin); p.ell(0, 0, r, r * .94, R.puff); p.ell(1, r * .45, r * .72, r * .42, R.belly.slice(2)); for (let i = 0; i < 7; i++) { const a = -2.7 + i * .42; p.px(Math.cos(a) * r * .66, Math.sin(a) * r * .66, '#8a5a10'); } p.ell(r * .42, -r * .2, 2.6 + k * .5, 2.8 + k * .5, '#ffffff').rect(r * .42, -r * .2 - 1, 2, 2.4, '#10121c').line(r * .1, -r * .2 - 4, r * .8, -r * .2 - 2.6, '#6e4a10', 1).ell(r * .74, r * .28, 1.8, 1.3 + k * .5, '#8a1420'); p.poly([-3, r * .1, -8, r * .2 + 2, -3, r * .1 + 4], R.fin); return p.outline().done(); });
  S.jelly = frames(4, i => { const p = new Pix(40, 52, 20, 18), s = Math.sin(i / 4 * 6.283) * 1.6; for (let k = 0; k < 5; k++) { const pts = []; for (let j = 0; j < 8; j++) pts.push((k - 2) * 4.4 + Math.sin(j * .9 + i * 1.57 + k) * (1 + j * .3), 2 + j * 3.6); p.curve(pts, k & 1 ? '#eda2ea' : '#8b45b0', k === 2 ? 2 : 1); } p.ell(0, -3 + s * .3, 13 + s, 11 - s, R.jelly); p.poly([-14, 0, 14, 0, 11, 4, 7, 2, 3, 5, 0, 2, -4, 5, -7, 2, -11, 4], R.jelly.slice(0, 3)); p.ell(-4, 0, 1.8, 2.2, '#ffffff').ell(5, 0, 1.8, 2.2, '#ffffff').px(-4, 0, '#2a1040').px(5, 0, '#2a1040').line(-6, -3, -2.4, -2, '#5b2a86').line(7, -3, 3.4, -2, '#5b2a86').line(-7, -9, -3, -11, '#ffffff'); return p.outline('#2a1040').done(); });
  S.manta = frames(4, i => { const p = new Pix(84, 48, 42, 24), w = Math.sin(i / 4 * 6.283) * 9; p.curve([-14, 1, -24, 2, -32, -1, -40, 2], R.manta[2]); p.poly([-14, 0, -4, -4, -8, -8 - w, -17, -14 - w, 6, -6, 14, 0], R.manta.slice(0, 3)); p.ell(0, 0, 17, 5.6, R.manta); p.poly([-12, 1, 10, 1, 0, 6 + w * .9, -13, 13 + w], R.manta); p.poly([14, -2, 21, -5, 20, -1], R.manta).poly([14, 2, 21, 5, 19, 1], R.manta); p.ell(12, -1.6, 1.8, 1.6, '#ff5140').px(12, -2, '#ffffff'); p.rect(-4, 4, 6, 3, R.gun); return p.outline().done(); });
  S.conch = [0, 1].map(k => { const p = new Pix(60, 46, 28, 40), x = -k * 3; p.ell(-1, -4, 16, 5, R.rust); p.save().tr(x, 0); p.limb(4, -14, 19, -22, 7, 5.4, R.shell).ell(20.6, -22.6, 5, 5.6, R.gold, -.5).ell(21.4, -23, 3, 3.6, '#1a0c14', -.5); p.ell(-2, -14, 12, 11, R.shell).ell(-7, -19, 7.4, 6.6, R.shell).ell(-11, -23, 4.4, 4, R.shell).ell(-13.4, -26, 2.2, 2, R.shell); for (const [r, sx, sy] of [[12, -2, -14], [7.4, -7, -19]]) { const q = []; for (let a = 1.8; a < 5; a += .35) q.push(sx + Math.cos(a) * r * .62, sy + Math.sin(a) * r * .62); p.curve(q, '#7e4a55'); } p.ell(4, -9, 3, 3, '#ffffff').px(5, -9, '#10121c').line(1, -13, 7, -11, '#4a2a3c', 1); p.restore(); return p.outline().done(); });
  // 人質：被綁的科學家
  const pow = (i, free) => { const p = new Pix(36, 46, 16, 42), b = i & 1; p.line(-2, -9, free ? -4 - i : -3, -1, '#3a4a6b', 2).line(2, -9, free ? 4 + i : 3, -1, '#3a4a6b', 2); p.save().tr(0, -b); p.limb(0, -11, 0, -18, 5, 5, ['#8fa3b8', '#c4d2de', '#ffffff']); p.line(0, -20, 0, -8, '#8fa3b8').rect(-1, -20, 2, 5, '#c8262a'); p.ell(0, -27, 5.6, 5.6, R.skin); p.poly([-6, -28, -6, -34, 0, -35, 6, -33, 5, -30, -3, -30], R.steel.slice(2)); p.ell(1, -21.6, 4.6, 3.6, R.steel.slice(2)); p.ell(2, -27, 1.8, 1.8, '#dffaff').ell(5, -27, 1.6, 1.8, '#dffaff').px(2, -27, '#10121c').px(5, -27, '#10121c'); if (free === 1) p.limb(-4, -18, -9, -28, 1.7, 1.5, '#e8f0f6').limb(4, -18, 9, -28, 1.7, 1.5, '#e8f0f6'); else if (!free) for (let k = 0; k < 3; k++) p.line(-5.4, -17 + k * 3, 5.4, -16 + k * 3, '#b57c48', 1); else p.limb(3, -18, 7, -24, 1.7, 1.5, '#e8f0f6'); p.restore(); const o = p.outline(); return o.done(); };
  S.pow = { tied: [pow(0, 0), pow(1, 0)], free: [pow(0, 1), pow(1, 1)], salute: pow(0, 2) };
}
/* ───────── 載具、寄居蟹砲艦 ───────── */
function buildBig() {
  S.tank = frames(4, i => { const p = new Pix(84, 60, 42, 54); p.limb(-22, -7, 22, -7, 7.2, 7.2, R.gun); for (let k = 0; k < 5; k++) { p.ell(-20 + k * 10, -6.6, 4.4, 4.4, R.steel).ell(-20 + k * 10, -6.6, 1.6, 1.6, '#2a2e3a'); } for (let k = 0; k < 14; k++) { const x = -26 + ((k * 4 + i) % 56); if (x < 27) { p.px(x, -14, '#717b8f'); p.px(x, -.6, '#717b8f'); } } p.dith = .4; p.limb(-15, -22, 15, -22, 12, 11.5, R.tank); p.dith = 0; p.poly([-24, -15, 25, -15, 28, -12, -27, -12], R.tank.slice(0, 3)); p.poly([-26, -22, -34, -29, -33, -15], R.red).rect(-35, -23, 3, 3, R.gun); p.ell(9, -22, 7, 7, R.steel).ell(9, -22, 5, 5, ['#125a80', '#1f9cbc', '#7ae8ec']).line(6, -25, 8, -26, '#ffffff'); p.ell(-8, -21, 3.6, 3.6, R.steel).ell(-8, -21, 2.2, 2.2, '#28b0cc'); p.rect(-10, -36, 16, 4, R.tank).limb(-11, -33, 7, -33, 1.4, 1.4, R.gun); p.limb(-16, -33, -16, -42, 1.1, 1.1, R.gun).limb(-16, -42, -12, -42, 1.4, 1.4, R.gun); for (let k = 0; k < 6; k++) p.px(-20 + k * 7, -13.6, '#6b4306'); p.line(-16, -17, -3, -17, '#c8262a', 2); return p.outline().done(); });
  S.tankGun = frames(24, i => { const p = new Pix(60, 60, 30, 30); p.tr(0, 0, i / 24 * 6.28318); p.ell(0, 0, 5, 5, R.gun).limb(0, 0, 18, 0, 2.6, 2.2, R.steel).rect(17, -3, 5, 6, R.gun); return p.outline().done(); });
  // 寄居蟹砲艦
  S.hermit = frames(4, i => { const p = new Pix(190, 140, 90, 130), a = i / 4 * 6.283; p.dith = .35; for (let k = 0; k < 4; k++) { const o = Math.sin(a + k * 1.6) * 4, bx = -34 + k * 20; p.limb(bx, -26, bx + 6 + o, -36, 4.5, 4, R.crab.slice(0, 3)).limb(bx + 6 + o, -36, bx + 12 + o, -1, 4, 1.6, R.crab.slice(0, 4)); } p.poly([-74, -34, -66, -62, 20, -66, 34, -30, 10, -20, -60, -20], R.ship); p.poly([-74, -34, 34, -30, 10, -20, -60, -20], ['#4a1418', '#7e2624', '#a43a30']); for (let k = 0; k < 9; k++) p.ell(-60 + k * 9, -46 + (k % 2), 2.4, 2.4, R.gun); p.poly([-50, -64, -46, -84, -6, -86, 2, -65], R.ship).rect(-42, -79, 32, 4, '#7ae8ec'); p.poly([-40, -85, -36, -100, -18, -100, -14, -86], R.ship).limb(-28, -100, -28, -122, 1.6, 1, R.gun).limb(-36, -110, -20, -110, 1, 1, R.gun).poly([-27, -121, -8, -117, -27, -111], R.red); p.limb(-50, -84, -54, -98, 5, 5, R.rust); const r = rng(7); for (let k = 0; k < 60; k++) { const x = -70 + r() * 96, y = -88 + r() * 64, w = this_op(p, x, y); if (w) p.ell(x, y, 1 + r() * 2.4, 1 + r() * 1.6, r() < .5 ? R.rust[2] : R.green[2]); } p.ell(36, -30, 20, 15, R.crab).poly([22, -24, 50, -24, 46, -17, 26, -17], R.belly); p.limb(36, -42, 35, -52, 2, 2, R.crab).limb(46, -40, 48, -50, 2, 2, R.crab).ell(35, -55, 4.6, 4.6, '#ffffff').ell(48, -53, 4.6, 4.6, '#ffffff').rect(36, -56, 3, 3, '#10121c').rect(49, -54, 3, 3, '#10121c').limb(30, -61, 38, -58, 1.2, 1.2, '#4d0c20').limb(53, -59, 46, -57, 1.2, 1.2, '#4d0c20'); p.curve([44, -28, 49, -26, 54, -28], '#4d0c20'); return p.outline().done(); });
  S.hCannon = frames(24, i => { const p = new Pix(110, 110, 55, 55); p.tr(0, 0, i / 24 * 6.28318); p.dith = .3; p.limb(4, -5, 38, -5, 3.4, 2.8, R.steel).limb(36, -5, 42, -5, 4, 4, R.gun).limb(4, 5, 38, 5, 3.4, 2.8, R.steel).limb(36, 5, 42, 5, 4, 4, R.gun).ell(0, 0, 14, 12, R.ship).ell(-1, -1, 4, 4, R.red); return p.outline().done(); });
  S.hClaw = [0, 1].map(k => { const p = new Pix(76, 60, 10, 32); p.dith = .3; p.limb(0, 0, 14, -2, 5, 6, R.crab).ell(26, 0, 14, 12, R.crab).poly([28, -11, 52, -18 - k * 4, 60, -6 - k * 4, 34, 1], R.crab).poly([28, 11, 50, 14 + k * 4, 56, 4 + k * 3, 34, 0], R.crab.slice(0, 4)); for (let i = 0; i < 5; i++) p.poly([35 + i * 4, -3 - k * 2 - i * .5, 37 + i * 4, 1 - k * 2 - i * .5, 39 + i * 4, -3 - k * 2 - i * .5], '#fff3d0'); return p.outline().done(); });
}
function this_op(p, x, y) { const t = p.T(x, y), i = (t[1] | 0) * p.w + (t[0] | 0); return p.d[i] !== 0; }
/* ───────── 水龍王 ───────── */
function dragonHead(p, C, M, open) { // 原點＝脖子
  const G = R.gold;
  for (let i = 0; i < 11; i++) { const a = 1.7 + i * .29, L = 30 + (i % 3) * 7; p.save().tr(12, 0, a).poly([4, -8, L, 1 + (i % 2) * 4, 6, 8], i % 2 ? M : [M[0], M[0], M[1]]).restore(); }
  p.limb(14, -18, 0, -36, 4, 3, G).limb(0, -36, -16, -44, 3, 1.4, G).limb(0, -36, 2, -50, 2.6, 1.2, G).limb(24, -18, 14, -42, 3.6, 2.6, G).limb(14, -42, 0, -58, 2.6, 1, G).limb(14, -42, 22, -56, 2.4, 1, G);
  // 下顎
  p.save().tr(20, 8, open * .55); p.limb(0, 0, 38, 4, 8, 5.4, C).limb(4, -4, 36, 0, 3.4, 2.6, '#6a1024'); if (open > .3) p.limb(6, -5, 30, -4, 2.4, 1.6, R.red.slice(2)); for (let i = 0; i < 6; i++) p.poly([12 + i * 5, -1, 14 + i * 5, -8 + (i === 5 ? -2 : 0), 16 + i * 5, -1], '#fffbe6'); p.poly([-4, 6, 4, 20, 10, 7, 14, 22, 20, 9, 24, 18, 28, 8], M); p.restore();
  if (open > .2) p.poly([20, 2, 58, 2, 56, 10, 28, 12 + open * 8], '#3a0614');
  p.ell(18, -5, 20, 16, C); p.limb(26, -5, 58, -5, 12, 8.6, C); p.ell(63, -9, 8, 6.6, C).ell(66, -9, 2.2, 1.8, '#0a0a14').ell(58, -13, 5, 4, C);
  p.limb(30, 2, 64, 0, 2.6, 2.2, C.slice(1, 4)); for (let i = 0; i < 7; i++) { const k = i === 6 ? 11 : i % 2 ? 5 : 7; p.poly([32 + i * 5, 2, 36.4 + i * 5, 2, 34.4 + i * 5, 2 + k], '#fffbe6'); }
  p.save().tr(18, -5); for (let y = -10; y < 10; y += 5) for (let x = -14; x < 14; x += 6) if (x * x / 190 + y * y / 120 < 1) p.curve([x + (y & 1 ? 3 : 0), y, x + 2, y + 2, x + 4, y], C[1]); p.restore();
  p.ell(32, -11, 6.6, 5.4, '#2a0814').ell(33, -11, 5, 4, ['#ff9a1c', '#ffd83c', '#fff8b0']).rect(33.6, -14, 1.8, 6, '#2a0008').px(31, -13, '#ffffff');
  p.poly([20, -20, 42, -13, 44, -16, 32, -24], G).poly([20, -20, 12, -28, 32, -24], G);
  p.poly([8, 2, -4, 16, 14, 12], M).poly([2, -6, -14, 2, 4, 6], M);
}
function buildDragon() {
  S.dr = {};
  for (const [k, C, M] of [['b', R.dragon, R.mane], ['r', R.dragonR, R.maneR]]) {
    const o = S.dr[k] = {};
    o.head = [0, .5, 1].map(q => { const p = new Pix(130, 120, 44, 68); p.dith = .5; dragonHead(p, C, M, q); return p.outline().done(); });
    o.seg = [18, 16.5, 15, 13, 11, 9, 7, 5].map(r => { const p = new Pix(r * 3.2 + 8, r * 3.6 + 8, r * 1.6 + 4, r * 2 + 4); p.dith = .5; p.poly([-r * .7, -r * .7, -r * .9, -r * 1.75, r * .5, -r * .8], M); p.ell(0, 0, r * 1.15, r, C); p.dith = 0; const step = Math.max(4, r / 3.2); for (let y = -r; y < r * .4; y += step) { const od = Math.round(y / step) & 1; for (let x = -r; x < r; x += step * 1.3) { const X = x + (od ? step * .65 : 0); if (X * X / (r * r * .95) + y * y / (r * r * .72) < 1) p.curve([X - step * .5, y, X, y + step * .5, X + step * .5, y], C[1]); } } p.poly([-r * .9, r * .5, r * .9, r * .5, r * .5, r * .97, -r * .5, r * .97], R.belly); p.line(-r * .3, r * .5, -r * .3, r * .95, '#8a6a3c').line(r * .3, r * .5, r * .3, r * .95, '#8a6a3c'); return p.outline().done(); });
    { const p = new Pix(50, 56, 14, 10); p.dith = .4; p.limb(0, 0, 8, 16, 8, 5, C).limb(8, 16, 18, 24, 5, 4, C); for (const a of [-.5, 0, .5, 1]) p.save().tr(19, 25, a + .3).limb(0, 0, 8, 0, 2.6, 1.6, C).poly([7, -2, 15, 1, 7, 2], '#fffbe6').restore(); o.leg = p.outline().done(); }
    { const p = new Pix(60, 60, 50, 30); for (let i = 0; i < 5; i++) p.save().tr(0, 0, 3.14 + (i - 2) * .38).poly([0, -4, 38 - Math.abs(i - 2) * 6, 0, 0, 4], M).restore(); p.ell(0, 0, 6, 5, C); o.tail = p.outline().done(); }
    { const p = new Pix(44, 110, 22, 106); p.dith = .4; p.poly([-16, 0, -9, -50, -2, -100, 4, -60, 12, 0], C); for (let i = 0; i < 6; i++) p.poly([8 - i * 1.4, -8 - i * 14, 17 - i * 1.6, -20 - i * 14, 6 - i * 1.4, -18 - i * 14], M); for (let i = 0; i < 7; i++) p.curve([-12 + i * 1.6, -8 - i * 12, -4 + i * .5, -4 - i * 12, 4 - i * .3, -8 - i * 12], C[1]); o.spike = p.outline().done(); }
  }
  { const p = new Pix(34, 34, 12, 17, 3); p.dith = .5; p.m.s *= .3; p.tr(-4, 12); dragonHead(p, R.dragon, R.mane, 0); S.drPort = p.outline().done(); }
  { const p = new Pix(34, 34, 12, 17, 3); p.dith = .5; p.m.s *= .3; p.tr(-4, 12); dragonHead(p, R.dragonR, R.maneR, .6); S.drPortR = p.outline().done(); }
  S.drBig = (() => { const p = new Pix(130, 120, 44, 68, 1.7); p.dith = .6; dragonHead(p, R.dragon, R.mane, .7); return p.outline().done(); })();
  // 消氣後的小龍
  S.drSmall = frames(2, i => { const p = new Pix(44, 34, 20, 28), C = R.dragon; p.limb(-14, -4 - i, -7, -7, 1.4, 3, C).limb(-7, -7, 2, -6 + i, 3, 4, C).poly([-14, -4, -20, -9 - i, -19, -1], R.mane); p.ell(7, -12, 8, 7.4, C).ell(13, -9.6, 4, 3.4, C).limb(3, -18, 0, -23, 1.3, .8, R.gold).limb(8, -18, 9, -24, 1.3, .8, R.gold).poly([0, -10, -5, -14, 1, -16], R.mane); p.ell(8, -12.6, 2.8, 3.2, '#ffffff').rect(8, -13.6, 2.2, 3, '#10121c').px(8, -14, '#ffffff').px(15, -10.6, '#0a0a14').px(6, -8.6, '#ff94a8'); return p.outline().done(); });
}
/* ───────── 子彈、道具、爆炸 ───────── */
function buildItems() {
  const F = (w, h, ax, ay, f, o) => { const p = new Pix(w, h, ax, ay); f(p); return (o === null ? p : p.outline(o)).done(); };
  S.bul = F(14, 7, 7, 3, p => p.limb(-4, .5, 3, .5, 1, 1.6, ['#f08a18', '#ffd23c', '#fffbd0']), null);
  S.pel = F(6, 6, 3, 3, p => p.ell(0, 0, 2, 2, ['#f08a18', '#ffd23c', '#fffbd0']), null);
  S.torp = [0, 1].map(k => F(26, 14, 14, 7, p => { p.poly([-7, -1, -12, -5, -11, 5], R.red).limb(-6, 0, 4, 0, 2.8, 2.8, R.green).ell(6, 0, 3.4, 2.8, R.red).ell(5, -1, 1.2, 1.2, '#ffffff').px(5, -1, '#10121c').line(1, 1.4, 5, 1.8, '#ffffff'); p.line(-12, k ? -3 : 3, -12, 0, '#e2edf5'); }));
  S.gren = frames(4, i => F(14, 14, 7, 7, p => { p.tr(0, 0, i * 1.571); p.ell(0, 0.6, 4, 4, R.green).rect(-1.6, -5.6, 3.4, 2.4, R.gun).line(2, -5, 4, -2, '#e2edf5').line(-3, 0, 3, 0, '#f6cf4e'); }));
  S.shellP = F(16, 12, 8, 6, p => p.limb(-4, 0, 3, 0, 3, 3, R.gold).ell(4, 0, 3, 2.8, R.red));
  S.eb = [0, 1].map(k => F(12, 12, 6, 6, p => p.ell(0, 0, 4 + k * .7, 4 + k * .7, ['#c81e5a', '#ff4a7c', '#ffb0c0', '#ffffff']), '#6a0a34'));
  S.ebB = [0, 1].map(k => F(20, 20, 10, 10, p => p.ell(0, 0, 7 + k, 7 + k, ['#1444b8', '#2a90f0', '#84e4ff', '#ffffff']), '#0a1c5c'));
  S.eshell = F(18, 18, 9, 9, p => p.ell(0, 0, 5.4, 5.4, R.gun).ell(0, 0, 2, 2, '#ff5140'));
  S.mine = [0, 1].map(k => F(22, 22, 11, 11, p => { for (let i = 0; i < 8; i++) p.save().tr(0, 0, i * .785).rect(5, -1, 4, 2, R.steel).restore(); p.ell(0, 0, 6, 6, R.gun).ell(0, 0, 2, 2, k ? '#ff5140' : '#5c1010'); }));
  S.crate = {}; for (const [k, C, ch] of [['H', R.gold], ['S', R.red], ['R', R.green], ['L', R.manta], ['G', R.gun], ['F', R.fin], ['U', R.jelly]]) S.crate[k] = F(26, 24, 13, 21, p => { p.rect(-10, -17, 20, 17, C).rect(-10, -17, 20, 2, C[4]).rect(-10, -2, 20, 2, C[0]).rect(-10, -17, 2, 17, C[3]).rect(8, -17, 2, 17, C[1]); icon(p, k); });
  function icon(p, k) {
    const w = '#ffffff', L = { H: ['1..1', '1..1', '1111', '1..1', '1..1'], S: ['.111', '1...', '.11.', '...1', '111.'], R: ['111.', '1..1', '111.', '1.1.', '1..1'], L: ['1...', '1...', '1...', '1...', '1111'], U: ['.11.', '1111', '1111', '.11.', '....'] };
    if (L[k] && k !== 'U') { p.ell(0, -8.5, 6.4, 6.4, '#10121c'); L[k].forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') p.rect(-4 + x * 2, -13.5 + y * 2, 2, 2, w); })); }
    if (k === 'G') p.ell(0, -8, 4.6, 4.6, R.green).rect(-1.6, -15, 3.4, 3, R.steel).line(3, -14, 5, -10, w);
    if (k === 'F') p.ell(-1, -8.5, 5.4, 3.4, ['#5aa0c8', '#9ad8ec', '#ffffff']).poly([3, -8.5, 8, -12, 8, -5], '#9ad8ec').px(-4, -9, '#10121c');
    if (k === 'U') p.save().tr(-1, -2, 0, .62), catHead(p, 1), p.restore();
  }
  S.can = F(20, 16, 10, 13, p => p.rect(-7, -10, 14, 10, R.red).rect(-7, -11, 14, 2, R.steel).rect(-7, -1, 14, 1.4, R.steel).ell(-1, -5, 3.6, 2.2, '#ffffff').poly([2, -5, 5, -7, 5, -3], '#ffffff'));
  S.pearl = frames(2, i => F(12, 12, 6, 6, p => p.ell(0, 0, 4, 4, ['#b89ad0', '#e4d0f0', '#ffffff']).px(i ? 1 : -1, -1, '#ffffff'), '#4a3a6a'));
  S.coin = frames(4, i => F(14, 14, 7, 7, p => p.ell(0, 0, [5, 3.6, 1.4, 3.6][i], 5, R.gold).rect(-.6, -2.4, [1.4, 1, .6, 1][i], 5, '#98610f')));
  S.barrel = F(24, 30, 12, 27, p => { p.dith = .3; p.rect(-8, -22, 16, 22, R.red).ell(0, -22, 8, 2.4, R.red.slice(2)); p.dith = 0; p.rect(-8, -17, 16, 1.4, '#4a0a16').rect(-8, -7, 16, 1.4, '#4a0a16').rect(-7.4, -21, 2, 20, '#ff9468').poly([0, -15, 4.6, -8, -4.6, -8], '#f6cf4e').rect(-.4, -13, 1.2, 3.4, '#10121c'); });
  S.box = F(28, 28, 14, 25, p => { p.rect(-11, -21, 22, 21, R.wood).rect(-11, -21, 22, 3, R.wood[3]).rect(-11, -3, 22, 3, R.wood[1]).line(-10, -18, 9, -4, R.wood[1], 2).line(9, -18, -10, -4, R.wood[1], 2).rect(-11, -21, 3, 21, R.wood[3]).rect(8, -21, 3, 21, R.wood[1]); });
  // 爆炸
  const boom = (sz, n, seed) => frames(14, f => {
    const p = new Pix(sz, sz, sz / 2, sz / 2), r = rng(seed), t = f / 13, B = [], H = sz / 2;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = i ? H * (.16 + r() * .46) : 0, q = .25 + .75 * Math.pow(t, .4), dl = i ? r() * .2 : 0, tt = Math.max(0, t - dl), rr = H * (i ? .15 + r() * .19 : .36) * Math.min(1, .4 + tt * 7) * (1 - Math.max(0, tt - .45) * 1.1); if (t >= dl && rr > .6) B.push([H + Math.cos(a) * d * q, H + Math.sin(a) * d * q * .9 - tt * H * .22, rr, tt, r()]); }
    B.sort((a, b) => b[3] - a[3]);
    const col = ['#1c1626', '#3a2a3a', '#6a3430', '#b84018', '#ee7418', '#ffb42c', '#ffec80', '#ffffff'].map(hex), N = Array.from({ length: 64 }, r);
    for (const b of B) for (let y = Math.floor(b[1] - b[2]); y <= b[1] + b[2]; y++) for (let x = Math.floor(b[0] - b[2]); x <= b[0] + b[2]; x++) {
      const dx = (x + .5 - b[0]) / b[2], dy = (y + .5 - b[1]) / b[2], q = dx * dx + dy * dy, ns = N[((x >> 1) & 7) + ((y >> 1) & 7) * 8]; if (q > 1 - ns * .12) continue;
      if (t > .6 && ns < (t - .6) * 2) continue;
      const h = 8.6 - b[3] * 9.5 - b[4] * 1.4 + (-dx * .5 - dy * 1.1) * 1.3 - q * 1.5 + BAYER[(y & 3) * 4 + (x & 3)] * .7; p.put(x, y, col[Math.max(0, Math.min(7, h | 0))]);
    }
    return p.done();
  });
  S.boomS = boom(44, 9, 3); S.boomM = boom(80, 15, 11); S.boomL = boom(136, 24, 23);
  S.muz = frames(3, i => F(22, 18, 2, 9, p => { const k = [1, .8, .5][i]; p.poly([0, -2, 12 * k, -6 * k, 9 * k, -1, 19 * k, 0, 9 * k, 1.6, 12 * k, 6 * k, 0, 2], '#ffb428').poly([0, -1.4, 9 * k, -2.4 * k, 14 * k, 0, 9 * k, 2.6 * k, 0, 1.6], '#fff8c0'); }, null));
  S.bub = [1, 2, 3, 4, 6].map(r => F(r * 2 + 4, r * 2 + 4, r + 2, r + 2, p => { for (let a = 0; a < 6.283; a += .5 / r) p.px(Math.cos(a) * r, Math.sin(a) * r, a > 2.6 && a < 5 ? '#e8ffff' : '#7cc8dc'); if (r > 1) p.px(-r * .4, -r * .5, '#ffffff'); }, null));
  S.fish = [['#f6cf4e', '#ffffff'], ['#5ad0e0', '#d0ffff'], ['#ff8a5a', '#ffe0c0']].map(c => [0, 1].map(k => F(14, 10, 7, 5, p => p.ell(1, 0, 4, 2.4, c[0]).line(-1, .8, 3, .8, c[1]).poly([-2, 0, -6, -3 + k, -6, 3 - k], c[0]).px(3.4, -.6, '#10121c'), null)));
}
function buildSprites() { buildCat(); buildFoes(); buildBig(); buildDragon(); buildItems(); }
