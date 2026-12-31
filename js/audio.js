'use strict';
/* 音效用 ZzFX（MIT，vendor/zzfx.min.js）合成；先算好存起來，遊戲中只播放，手機才不會卡。 */
const Snd = (() => {
  const real = zzfxX, buf = {}, last = {}; let master, sfxG, musG, muted = localStorage.getItem('dc_mute') === '1';
  const DEF = { // 音量,隨機,頻率,起音,持續,放音,波形,曲線,滑音,滑音變化,跳音,跳音時間,重複,雜訊,調變,破碎,延遲,持續音量,衰減,顫音,濾波
    shoot: [1.1, .05, 420, 0, .01, .06, 4, 1.6, -9, .4, 0, 0, 0, .6], hmg: [1, .05, 300, 0, .01, .05, 4, 1.8, -7, .5, 0, 0, 0, 1.4, 0, .1],
    shotgun: [2, .05, 160, 0, .05, .26, 4, 2.4, -2, .1, 0, 0, 0, 2, 0, .3], torp: [1.3, .05, 130, .02, .1, .22, 3, 1.4, 6, -.3, 0, 0, 0, 1.2],
    laser: [.55, .02, 900, 0, .04, .05, 2, 1.8, -12, 0, 0, 0, .01, .2], cannon: [2.4, .05, 90, 0, .08, .4, 4, 2.4, -1, 0, 0, 0, 0, 1.6, 0, .4],
    boom: [2.2, .08, 70, .01, .12, .5, 4, 2.2, -.6, 0, 0, 0, 0, 1.8, 0, .6, 0, .7, .1], boomL: [2.8, .05, 45, .02, .3, 1.1, 4, 2, -.2, 0, 0, 0, 0, 2, 0, .8, .08, .7, .2],
    hit: [.8, .1, 240, 0, .01, .05, 3, 1.4, -6, 0, 0, 0, 0, 2.4], clink: [1, .05, 1500, 0, .01, .12, 1, 1, 0, 0, 500, .02], kill: [1.1, .15, 520, 0, .04, .16, 2, 1.6, -7, .1, 0, 0, .03, .6],
    jump: [.7, .05, 210, .01, .03, .12, 0, 1, 7, 0], jet: [.35, .2, 90, .02, .05, .06, 4, .6, 1, 0, 0, 0, 0, 1], land: [.6, .1, 90, 0, .01, .07, 4, 1, -2],
    bite: [1.7, .08, 260, 0, .012, .06, 4, 1.8, -14, .8, 0, 0, .035, 1.6, 0, .15],
    claw: [1.2, .05, 700, 0, .02, .1, 3, 2, -18, .6, 0, 0, 0, 1], pick: [1.1, 0, 520, .01, .06, .2, 1, 1.4, 0, 0, 260, .06], coin: [.7, 0, 1180, 0, .03, .14, 1, 1.6, 0, 0, 590, .04], weapon: [1.6, 0, 220, .01, .14, .3, 2, 1.4, 0, 0, 110, .07, .1, 0, 0, 0, .05],
    hurt: [1.9, .03, 620, .02, .1, .28, 2, 1.2, -4.5, 0, 0, 0, 0, .1, 6], die: [2, 0, 700, .03, .3, .7, 2, 1.2, -3, 0, 0, 0, 0, 0, 9, 0, .1], meow: [1.5, .03, 480, .06, .14, .26, 2, 1.1, 3, -.18, 0, 0, 0, 0, 4],
    nade: [.8, .05, 260, .01, .04, .1, 0, 1, 4], alert: [.9, 0, 900, 0, .05, .08, 1, 1, 0, 0, 300, .04], roar: [2.8, .05, 75, .12, .7, .8, 2, 2.4, -.35, 0, 0, 0, 0, .7, 14, .2, .12, .8], zap: [2, .1, 120, 0, .08, .3, 4, 3, 3, -1, 0, 0, .02, 3], beam: [1.5, .05, 60, .05, .3, .3, 3, 1.6, 1, 0, 0, 0, 0, 1.2, 30, .1],
    text: [.35, .1, 540, 0, .01, .02, 1, 1], ui: [.9, 0, 440, 0, .03, .1, 1, 1.4, 0, 0, 220, .04], warn: [1.3, 0, 330, .01, .16, .12, 3, 1, 0, 0, -110, .14, .3], splash: [1.6, .05, 200, .02, .1, .5, 4, .8, -1, 0, 0, 0, 0, .5], combo: [.8, 0, 660, 0, .04, .12, 1, 1.4, 0, 0, 330, .05], win: [1.6, 0, 392, .02, .3, .4, 1, 1.4, 0, 0, 196, .12, .36],
  };
  function build() {
    let got; const nul = { connect() { }, start() { } }, V = zzfxV; zzfxV = 1;
    zzfxX = { createBuffer: (c, n, r) => got = real.createBuffer(c, n, r), createBufferSource: () => nul, destination: 0 };
    for (const k in DEF) { const a = DEF[k].slice(); a[0] = .3; a[1] = 0; zzfx(...a); buf[k] = [got, DEF[k][0], DEF[k][1]]; }
    zzfxX = real; zzfxV = V;
    master = real.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 6; const out = real.createGain(); out.gain.value = muted ? 0 : .8; master.connect(out); out.connect(real.destination);
    sfxG = real.createGain(); sfxG.connect(master); musG = real.createGain(); musG.gain.value = .34; musG.connect(master); bgm = real.createGain(); bgm.gain.value = .85; bgm.connect(master); master.out = out;
  }
  function play(k, vol = 1, rate = 1) {
    if (real.state !== 'running') return; const t = real.currentTime, b = buf[k]; if (!b || t - (last[k] || -1) < .035) return; last[k] = t;
    const s = real.createBufferSource(), g = real.createGain(); s.buffer = b[0]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * b[2]); g.gain.value = b[1] * vol; s.connect(g); g.connect(sfxG); s.start();
  }
  /* ── 音樂：16 分音符編曲器 ── */
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, fq = s => 440 * 2 ** ((N[s[0]] + (s[1] === '#' ? 1 : 0) + (+s.slice(-1) + 1) * 12 - 69) / 12), seq = s => s.trim().split(/[\s|]+/);
  const SONG = {
    title: { bpm: 104, lead: seq('A4 . . . E5 . . D5 C5 . . . B4 . C5 . | A4 . . . . . E4 . A4 . B4 . C5 . D5 . | E5 . . . G5 . . E5 D5 . . . C5 . D5 . | B4 . . . . . . . E5 . D5 . B4 . G#4 .'), bass: seq('A2 . . A2 . . A2 . F2 . . F2 . . F2 . | D2 . . D2 . . D2 . A2 . . A2 . . G2 . | C3 . . C3 . . C3 . G2 . . G2 . . G2 . | E2 . . E2 . . E2 . E2 . E2 . G#2 . B2 .'), drum: 'k...h...s...h...' },
    level: { bpm: 152, lead: seq('A4 . . A4 C5 . B4 . A4 . E5 . . . D5 C5 | C5 . . A4 F4 . A4 . C5 . . . B4 . A4 . | B4 . . G4 D5 . C5 . B4 . G4 . A4 . B4 . | C5 . B4 . G#4 . B4 . E5 . . . . . E5 F5 | E5 . . C5 A4 . C5 . E5 . . D5 C5 . D5 . | F5 . . E5 D5 . C5 . A4 . . . C5 . D5 . | D5 . . B4 G4 . B4 . D5 . E5 . D5 . B4 . | A4 . . . A4 . B4 C5 A4 . . . . . . .'), bass: seq('A2 . A2 A3 . A2 A2 . A2 . A2 A3 . A2 G2 . | F2 . F2 F3 . F2 F2 . F2 . F2 F3 . F2 F2 . | G2 . G2 G3 . G2 G2 . G2 . G2 G3 . G2 G2 . | E2 . E2 E3 . E2 E2 . E2 . E2 E3 . G#2 B2 . | A2 . A2 A3 . A2 A2 . A2 . A2 A3 . A2 A2 . | F2 . F2 F3 . F2 F2 . D2 . D2 D3 . D2 D2 . | G2 . G2 G3 . G2 G2 . G2 . G2 G3 . G2 G#2 . | A2 . A2 A3 . A2 A2 . A2 . E2 . A2 . . .'), drum: 'k.h.s.hkk.h.s.hh' },
    boss: { bpm: 172, lead: seq('E5 . . . F5 . E5 . . . B4 . C5 . B4 . | A4 . . . . . B4 C5 B4 . . . . . . . | E5 . . . F5 . G5 . . . F5 . E5 . D#5 . | E5 . . . . . . . B4 . D#5 . F#5 . B5 . | A5 . . . G5 . F5 . E5 . F5 . E5 . C5 . | D5 . . . C5 . B4 . A4 . . . C5 . B4 . | A4 . C5 . E5 . A5 . G#5 . . . E5 . F5 . | E5 . . . . . D#5 . E5 . . . . . . .'), bass: seq('E2 E2 . E2 F2 . E2 . E2 E2 . E2 G2 . F2 . | A2 A2 . A2 A#2 . A2 . E2 E2 . E2 F2 . E2 . | E2 E2 . E2 F2 . E2 . E2 E2 . E2 G2 . F2 . | B2 B2 . B2 C3 . B2 . B2 B2 . B2 D#3 . B2 . | F2 F2 . F2 F3 . F2 . C3 C3 . C3 C3 . C3 . | D3 D3 . D3 D3 . D3 . A2 A2 . A2 A2 . A2 . | A2 A2 . A2 A2 . A2 . E2 E2 . E2 E2 . E2 . | E2 E2 . E2 F2 . D#2 . E2 E2 . E2 E2 . E2 .'), drum: 'k.hks.hkk.hks.ss' },
    win: { bpm: 126, lead: seq('C5 . E5 . G5 . . . A5 . G5 . E5 . . . | F5 . E5 . D5 . . . G5 . . . . . . . | C5 . E5 . G5 . . . C6 . B5 . A5 . . . | G5 . F5 . D5 . B4 . C5 . . . . . . .'), bass: seq('C3 . G2 . C3 . G2 . F2 . C3 . F2 . C3 . | D3 . A2 . D3 . A2 . G2 . D3 . G2 . D3 . | C3 . G2 . C3 . G2 . A2 . E3 . F2 . C3 . | G2 . D3 . G2 . B2 . C3 . G2 . C3 . . .'), drum: 'k.h.s.h.k.h.s.h.' },
  };
  let song = null, step = 0, next = 0, noise;
  function tone(f, t, d, type, v) { const o = real.createOscillator(), g = real.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(musG); o.start(t); o.stop(t + d + .02); }
  function drum(c, t) {
    if (c === 'k') { const o = real.createOscillator(), g = real.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); g.connect(musG); o.start(t); o.stop(t + .18); return; }
    if (!noise) { noise = real.createBuffer(1, 8820, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = real.createBufferSource(), g = real.createGain(), f = real.createBiquadFilter(), D = c === 's' ? .14 : .04; s.buffer = noise; f.type = c === 's' ? 'bandpass' : 'highpass'; f.frequency.value = c === 's' ? 1800 : 7000; g.gain.setValueAtTime(c === 's' ? .8 : .28, t); g.gain.exponentialRampToValueAtTime(.001, t + D); s.connect(f); f.connect(g); g.connect(musG); s.start(t); s.stop(t + D + .02);
  }
  /* ── 背景音樂檔（Gemini 生成；[循環起點, 循環長度, 開始播放處]，level 是第一關，lv2～lv6 是其他關）：只留兩首在記憶體，循環點對準小節；載不到時改用上面的編曲器 ── */
  const TRK = { title: [.5, 64], level: [.5, 78], boss: [.5, 79.0494], win: [8.7423, 48, 0], lv2: [.5, 76.8000], lv3: [.5, 82.2859], lv4: [26.1, 51.2, .5], lv5: [25.7632, 50.518, .5], lv6: [25.4351, 49.87, .5] }, bank = {}; let nxt = null, bgm, cur = null, chip = false;
  const load = n => bank[n] || (bank[n] = fetch('music/' + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => real.decodeAudioData(b, ok, no))).catch(() => { delete bank[n]; return null; }));
  async function track(n) {
    if (cur) { const c = cur, t = real.currentTime; cur = null; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + .35); c.s.stop(t + .4); }
    chip = false; if (!n) return; const b = await load(n); if (song !== n || cur) return; if (!b) { chip = true; step = 0; next = 0; return; }
    const s = real.createBufferSource(), g = real.createGain(), [a, len, from = a] = TRK[n]; s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = a + len; s.connect(g); g.connect(bgm); s.start(0, from); cur = { s, g };
    for (const k in bank) if (k !== n && k !== nxt) delete bank[k]; if (nxt) setTimeout(() => { if (song === n && nxt) load(nxt); }, 2500);
  }
  setInterval(() => {
    if (!chip || !song || real.state !== 'running' || document.hidden) return; const s = SONG[song] || SONG.level, q = 15 / s.bpm; if (next < real.currentTime) next = real.currentTime + .03;
    while (next < real.currentTime + .16) { const i = step % s.lead.length, l = s.lead[i], b = s.bass[i % s.bass.length], c = s.drum[i % 16]; if (l !== '.') { tone(fq(l), next, q * 3.4, 'square', .2); tone(fq(l) * 1.004, next, q * 3, 'sawtooth', .1); } if (b !== '.') tone(fq(b), next, q * 1.8, 'triangle', .75); if (c !== '.') drum(c, next); next += q; step++; }
  }, 40);
  build();
  const unlock = () => { if (real.state !== 'running') real.resume().catch(() => { }); };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) real.suspend(); else real.resume().catch(() => { }); });
  return { play, music(n, then = null) { /* then：接下來會用到的曲子，先載好 */ nxt = then; if (song !== n) { song = n; track(n); } }, get bgm() { return { song, chip, on: !!cur, bank: Object.keys(bank), len: cur && cur.s.buffer.duration }; }, get muted() { return muted; }, toggle() { muted = !muted; localStorage.setItem('dc_mute', muted ? '1' : '0'); master.out.gain.value = muted ? 0 : .8; return muted; } };
})();
