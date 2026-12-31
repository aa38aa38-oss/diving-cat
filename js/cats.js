'use strict';
/* 四隻潛水貓：能力相同，長相、個性、台詞不同。台詞寫成四個一組，順序＝墨墨、花捲、魚骨、圓圓 */
const CATS = [
  { n: '墨墨', b: '黑貓', c: '#ff6a55', r: '隊長', d: '最怕碰水，但為了罐頭可以破例。' },
  { n: '花捲', b: '白底花貓', c: '#5ac0ff', r: '爆破手', d: '貪吃又樂觀，三年份存糧全被沖走。' },
  { n: '魚骨', b: '魚骨紋米克斯', c: '#7ad85a', r: '老街貓', d: '魚市場長大，話少，有恩必報。' },
  { n: '圓圓', b: '日本短尾貓', c: '#ffd23c', r: '招財貓', d: '神社來的，再兇的敵人也先打招呼。' },
];
let csel = Math.min(3, Math.max(0, +(localStorage.getItem('dc_cat') ?? 0) || 0));
const c4 = (...a) => a;
// 這句話由誰說：指定角色（c0~c3），或輪流由場上的貓說
const nCat = t => { let n = 0; for (let i = 0; i < t.i; i++) if (/^cat/.test(t.lines[i][0]) && t.lines[i][0] !== 'catS') n++; return n; };
function whoSays(t, w) { if (w[0] === 'c' && w[1] >= '0' && w[1] <= '3') return +w[1]; const n = nCat(t); return PARTY[(w === 'catS' && n ? n - 1 : n) % PARTY.length]; } // catS＝同一隻貓接著說
const sayAs = (c, x) => Array.isArray(x) ? x[c] : x;
const catFace = (c, w) => (S.ports && S.ports[c] || S.catPort)[w === 'cat0' ? 0 : w === 'catX' ? 2 : 1];
/* 開場劇情：共同的前兩張、四貓集合、出場貓自己的身世、一起出發 */
const SCENES = ['story0', 'story1', 'team', 'dive', 'finale', 'story2', 'bk1', 'bk2', 'bk3'];
const BACK = [
  [['c0', '本喵最討厭碰水。連洗澡都沒洗過。', 5], ['c0', '但是人類沒了，罐頭就沒了。這件事，沒得商量。', 5]],
  [['c1', '我存了三年的罐頭……一夜之間，全部漂走了！', 6], ['c1', '一共八百七十二罐。我要一罐一罐，跟龍王討回來！', 6]],
  [['c2', '魚市場的阿婆，每天收攤都會留一條魚給我。', 7], ['c2', '現在市場淹了，阿婆也撤走了。這條命，是她養大的。', 7]],
  [['c3', '我在神社招手，招了三百年的平安。', 8], ['c3', '光招手好像不夠了。所以這一次，我親自出門。', 8]],
];
const OPENING = list => [
  ['dr', '三千年了……是誰在朕的頭頂倒垃圾！', 0], ['tv', '全球海面急速上升！水龍王宣布：三天內消滅全人類！', 1],
  ['tv', '最後的希望，是祕密基地裡的四隻潛水貓。', 2],
  ['c0', '人類沒了，誰來開罐頭？', 2], ['c1', '早餐是罐頭、午餐是罐頭、宵夜也是罐頭耶！', 2], ['c2', '魚市場也淹了。這筆帳，得找龍王算。', 2], ['c3', '打擾了。請讓我也一起去。', 2],
  ...list.flatMap(c => BACK[c]),
  ...(list.length > 1 ? [['cat', ['跟緊本喵，別走丟了。', '有伴真好！罐頭對分喔！', '背後交給你。', '一起加油，請多指教。'], 3], ['cat', ['本喵最討厭碰水……但今天，破例。', '出發！目標：海底大餐！', '下水。', '那麼，我們出門了。'], 3]]
    : [[`c${list[0]}`, ['本喵先下去探路。你們守好罐頭。', '我先衝！你們隨時接應喔！', '我打頭陣。後面交給你們。', '由我先行一步。後援就拜託各位了。'][list[0]], 3], [`c${list[0]}`, ['本喵最討厭碰水……但今天，破例。', '出發！目標：海底大餐！', '下水。', '那麼，我出門了。'][list[0]], 3]]),
];
function loadStory(list) { return Art.ok ? Promise.all(['team', 'dive', 'finale', 'story2', 'bk1', 'bk2', 'bk3'].filter((k, i) => i < 2 || list.includes(i - 3)).map(k => getArt(k, 'jpg'))) : Promise.resolve(); }
/* 選貓畫面：單人選一隻；連線時兩邊各選一隻不同的 */
let catDone = null, catTaken = -1;
function pickCat(cb, title) {
  catDone = cb; $('ctitle').textContent = title || '選一隻貓出擊'; show('cats'); drawCards();
  const b = $('cards').children[csel]; (b.disabled ? [...$('cards').children].find(x => !x.disabled) : b).focus({ preventScroll: true });
}
function drawCards(lock) {
  const box = $('cards'), had = [...box.children].indexOf(document.activeElement); box.innerHTML = '';
  CATS.forEach((c, i) => {
    const b = document.createElement('button'), im = document.createElement('canvas'), s = S.bigs && S.bigs[i] || S.catBig; im.width = s.c.width; im.height = s.c.height; im.getContext('2d').drawImage(s.c, 0, 0);
    b.style.setProperty('--c', c.c); b.append(im); const t = document.createElement('div'); t.innerHTML = `<b>${c.n}</b><i>${c.b}</i><small>${catTaken === i ? '朋友選了這隻' : c.d}</small>`; b.append(t);
    b.disabled = catTaken === i || !!lock && lock !== i + 1; b.className = lock === i + 1 ? 'on' : ''; b.onclick = () => { if (!catDone) return; csel = i; localStorage.setItem('dc_cat', i); Snd.play('meow'); catDone(i); };
    box.append(b);
  });
  if (had >= 0 && !box.children[had].disabled) box.children[had].focus({ preventScroll: true });
}
