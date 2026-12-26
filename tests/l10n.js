// 번역 안 된 글 찾기: 소스의 한국어 문자열을 모두 뽑아 src/l10n.js 표로 옮겨 보고, 남은 것을 보여 줌
// 실행: node tests/l10n.js            (빠른 검사: 소스만 봄. 빠진 글이 있으면 종료 코드 1)
//       node tests/l10n.js --json     (빠진 글을 { "한국어": "" } 꼴로. 채워서 src/l10n.js의 표에 붙이면 됨)
//       NODE_PATH=$(npm root -g) node tests/l10n.js --play   (영어로 게임을 돌며 실제로 화면에 나온 글도 확인)
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), HAN = /[ㄱ-ㆎ가-힣]/;
// 주석·정규식을 건너뛰며 문자열만 뽑는 작은 해석기. `${…}`는 자리표시 {}로 바꾸고, 그 안의 문자열도 따로 뽑음
function strings(src, line0 = 1) {
  const out = []; let i = 0, last = '', line = line0;
  const isRe = () => !last || /[=(,:;!&|?{}[+\-*%~^<>]$/.test(last) || /(^|\W)(return|typeof|case|in|of)$/.test(last);
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i); line += src.slice(i, e).split('\n').length - 1; i = e + 2; continue; }
    if (c === '/' && isRe()) { let cls = false; i++; while (src[i] !== '/' || cls) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; } i++; while (/[a-z]/.test(src[i])) i++; last = 're'; continue; }
    if (c === "'" || c === '"') { let s = ''; const at = line; i++; while (src[i] !== c) { if (src[i] === '\\') { i++; s += src[i] === 'n' ? '\n' : src[i] === 'u' ? (i += 4, String.fromCharCode(parseInt(src.slice(i - 3, i + 1), 16))) : src[i]; } else s += src[i]; i++; } i++; last = 's'; out.push({ s, line: at }); continue; }
    if (c === '`') {
      let s = ''; const at = line; i++;
      while (src[i] !== '`') {
        if (src[i] === '\\') { s += src[i + 1]; i += 2; }
        else if (src[i] === '$' && src[i + 1] === '{') { let k = 1, j = i + 2; while (k) { const q = src[j]; if (q === '`') { let n = 0; j++; while (src[j] !== '`' || n) { if (src[j] === '\\') j++; else if (src[j] === '$' && src[j + 1] === '{') n++; else if (src[j] === '}' && n) n--; else if (src[j] === '`') { j++; while (src[j] !== '`') j++; } j++; } } else if (q === "'" || q === '"') { j++; while (src[j] !== q) { if (src[j] === '\\') j++; j++; } } else if (q === '{') k++; else if (q === '}') k--; j++; } out.push(...strings(src.slice(i + 2, j - 1), line)); line += src.slice(i, j).split('\n').length - 1; i = j; s += '{}'; }
        else { if (src[i] === '\n') line++; s += src[i++]; }
      }
      i++; last = 's'; out.push({ s, line: at }); continue;
    }
    if (/[\w$]/.test(c)) { let w = ''; while (/[\w$]/.test(src[i] || '')) w += src[i++]; last = w; continue; }
    if (HAN.test(c)) { let w = ''; while (HAN.test(src[i] || '')) w += src[i++]; last = 'k'; out.push({ s: w, line }); continue; }   // 따옴표 없는 한국어 이름표
    last = c; i++;
  }
  return out;
}
// HTML 조각이면 태그 사이의 글과 aria-label·title·placeholder만
const pieces = s => /<\/?[a-z]/i.test(s) ? [...s.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<meta[^>]*>|<!--[\s\S]*?-->/g, '').matchAll(/(?:aria-label|title|placeholder)="([^"]*)"|>([^<]+)</g)].map(m => (m[1] || m[2]).trim()) : [s];
function load() { const w = { window: {}, navigator: { language: 'en', languages: ['en'] }, localStorage: { getItem: () => null, setItem() {} } }; w.window = w; for (const f of fs.readdirSync(path.join(root, 'src')).filter(f => f !== 'l10n.js')) for (const m of fs.readFileSync(path.join(root, 'src', f), 'utf8').matchAll(/\(window\.MORE_EN \|\|= \[\]\)\.push\(\{[\s\S]*?\n\s*\}\);/g)) vm.runInNewContext(m[0], w); vm.runInNewContext(fs.readFileSync(path.join(root, 'src/l10n.js'), 'utf8'), w); w.L10N.set('en'); return w.L10N; }
function missing() {
  const L = load(), seen = new Set(), out = [];
  for (const f of [...fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js') && f !== 'l10n.js').map(f => 'src/' + f), 'index.html']) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    for (const { s, line } of f.endsWith('.html') ? [{ s: src, line: 1 }] : strings(src)) for (const p of pieces(s)) {
      const k = p.trim(); if (!HAN.test(k) || seen.has(k)) continue; seen.add(k);
      if (!L.knows(k)) out.push({ s: k, at: `${f}:${line}` });
      // 이어 붙이는 글: 쉼표·빈칸·마침표나 '의'로 시작하면 앞에 방 이름 같은 말이 붙음. 붙은 채로도 옮겨지는지
      if (/^([ ,.]|의 )/.test(p) && !/<|\n/.test(s) && p === s && !/\beng\b|TENS/.test(src.split('\n')[line - 1]) && !L.knows('숲 입구' + p))   // 두 언어를 따로 만드는 줄은 뺌
        out.push({ s: '숲 입구' + p, at: `${f}:${line} (이어 붙인 글)` });
    }
  }
  return { out, total: seen.size };
}
// 영어로 온 게임을 훑음: 모든 방·줍기·메뉴·보스 연출·엔딩. 번역 안 된 채 그려진 글과 화면 밖으로 넘친 글을 모음
async function play() {
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.route(/^https?:/, r => r.abort()); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('sporewood-hello-v1', '1')); await p.goto('file://' + path.join(root, 'index.html')); await p.waitForFunction(() => window.__game);
  await p.evaluate(() => {
    const drawn = new Set(), g = window.__game, wide = new Map(), pr = CanvasRenderingContext2D.prototype, fill = pr.fillText; g.manual = true; g.L10N.set('en'); g.L10N.clearMissing();
    pr.fillText = function (s, x, y, mw) {   // 실제로 그려지는 왼쪽·오른쪽 끝을 재어 화면 밖이면 적음
      const m = this.getTransform(), k = this.canvas.width / 960; if (this.canvas === g.canvas && this.globalAlpha > 0.05 && g.mode !== 'map') { const w = Math.min(mw || 1e9, this.measureText(s).width), a = this.textAlign, l = x - (a === 'center' ? w / 2 : a === 'right' ? w : 0), L = (m.a * l + m.e) / k, Q = (m.a * (l + w) + m.e) / k; if (L < 2 || Q > 958) wide.set(g.L10N.t(String(s)), `${Math.round(L)}~${Math.round(Q)}`); }
      drawn.add(s); return fill.apply(this, arguments);
    };
    let T = 100; const see = (n = 1) => { for (let i = 0; i < n; i++) { g.frames(6); g.render(T += 0.1); } }, tap = a => { g.press(a); g.frames(1); g.release(a); }, still = () => { g.P.inv = 9; g.P.hp = g.S.maxHp; }, W = window.WORLD;
    g.setDifficulty('편하게'); g.newGame(); see(8);
    const all = () => Object.assign(g.S, { dash: true, claw: true, djump: true, ember: true, glide: true, vine: true, shade: true, maxHp: 9, owned: Object.keys(W.sigils), equipped: ['1'], shards: 999, golden: true });
    all(); g.S.nail = 0;
    for (const id in W.rooms) { const r = W.rooms[id], m = Object.values(r.marks || {})[0] || { x: 3, y: 3 }; g.cancelTransition(); g.loadRoom(id, { x: m.x, y: m.y }); still(); see(3); for (const t of r.texts || []) { g.P.x = t.x * 24; g.P.y = t.y * 24 + 60; still(); g.cam.x = g.P.x - 480; g.cam.y = g.P.y - 270; for (let i = 0; i < 12; i++) g.render(T += 0.05); } }
    for (const id in W.rooms) for (const e of W.rooms[id].ents) if ('DWUHelys*1234567890G'.includes(e.type)) { g.cancelTransition(); g.S.got = {}; g.S.wardenDead = g.S.owlDead = g.S.fenDead = true; g.loadRoom(id, { x: e.x, y: e.y }); still(); see(2); }
    all(); for (const [id, k] of [['mine4', 'warden'], ['belfry', 'owl'], ['fen4', 'keeper'], ['throne', 'boss'], ['ember4', 'crab'], ['frost4', 'hart']]) {
      g.cancelTransition(); g.S.wardenDead = g.S.owlDead = g.S.fenDead = g.S.bossDead = g.S.crabDead = g.S.hartDead = false; g.S.met = {}; g.loadRoom(id, { x: 6, y: 17 }); const c = W.rooms[id].w * 12, b = g[k]; if (!b) continue;
      for (let i = 0; i < 260 && b.state === 'sleep'; i++) { g.P.x += (b.x > g.P.x ? 1 : -1) * 3; still(); g.frames(1); } for (let i = 0; i < 30; i++) { still(); see(1); }
      g.enrage(b, k); for (let i = 0; i < 20; i++) { still(); see(1); } for (let i = 0; i < 260; i++) { still(); g.P.x = c; see(1); }
      b.hp = 0; g.defeat(b, k); for (let i = 0; i < 60; i++) { still(); see(1); }
    }
    g.cancelTransition(); g.S.endPending = false; g.S.hartDead = false; g.loadRoom('start', { x: 6, y: 19 }); g.clearEnemies(); see(2);
    for (const m of ['bench', 'map', 'pause']) { g.mode = m; see(3); } for (const s of ['slots', 'ach', 'credits']) { g.PF.open(s); see(2); if (s === 'ach') for (let i = 0; i < 10; i++) { tap('down'); see(1); } if (s === 'slots') { for (let i = 0; i < 3; i++) tap('right'); tap('confirm'); see(1); tap('right'); tap('confirm'); see(1); tap('pause'); } tap('pause'); }
    // 이야기: 도입, 모든 대화(고르는 말·대답까지), 기억의 두 쪽, 기록장, 실뿌리 길, 회랑 표지, 뒷이야기
    const ST = g.ST, D = window.STORY.TEXT, one = (l, v) => Object.fromEntries(l.map(k => [k, v])), people = Object.keys(D.WHO), story = v => ({ met: one(people, 1), q: one(Object.keys(D.QUESTS), v), mem: one(D.MEMS.map(m => m.id), 3), tea: 1, dial: 1, dawn: 1 }); g.mode = 'play'; all(); g.S.nail = 0;
    const say = lines => { const L = ST.talk; for (const l of lines) { L.lines = [{ text: g.L10N.t(l.text || l), w: l.w }]; L.i = 0; L.n = 1e4; see(1); } };
    ST.intro(); for (let i = 0; i < 4; i++) { ST.scene.i = i; ST.scene.t = 2; see(1); } tap('dash');
    for (const id of people) { const w = D.WHO[id]; g.cancelTransition(); g.S.story = story(0); ST.start(id); for (const n of w.talk) { say(n.say); if (n.ask) { ST.talk.ask = n.ask; see(1); ST.talk.ask = null; say(n.re.flat()); } } say(Object.values(w.idle).flat(2)); say([w.hi, w.hit, ...D.WINDTOP, ...D.TEA.flat(), ...D.RIDE]); for (const k in D.LETTERS) say(D.LETTERS[k].say.map(text => ({ text, w: k }))); g.mode = 'play'; }
    for (const m of D.MEMS) for (const side of [0, 1]) { ST.openMem(m); ST.scene.side = side; ST.scene.t = 5; see(1); tap('dash'); }
    for (const v of [0, 1, 2]) { g.S.story = v ? story(v) : { met: {}, q: {}, mem: {} }; ST.openJournal('play'); for (const t of [0, 1, 2, 3]) { ST.journal.tab = t; for (let i = 0; i < 16; i++) { ST.journal.sel[t] = t > 2 ? i : i % (t ? 9 : 6); see(1); } } tap('pause'); }
    g.S.thread = true; g.S.rests = one(Object.keys(W.rooms).filter(id => W.rooms[id].ents.some(e => e.type === 'R')), true); g.S.visited = one(Object.keys(W.rooms), true); const bench = W.rooms.start.ents.find(e => e.type === 'R'); g.loadRoom('start', { x: bench.x, y: bench.y }); g.clearEnemies(); still(); g.frames(20); tap('up'); see(1); for (let i = 0; i < 12 && g.mode === 'bench'; i++) { tap('up'); see(1); if (i) tap('jump'); } if (g.mode !== 'thread') throw new Error('실뿌리 길이 안 열림: ' + g.mode); for (const id in g.S.rests) { g.threadView.sel = id; see(1); } tap('attack'); tap('attack');
    for (const [d, rush] of [[false, null], [true, null], [true, { grade: 0, t: 700, hits: 1, n: 1 }]]) { for (const k of ['wardenDead', 'owlDead', 'fenDead', 'bossDead', 'crabDead', 'hartDead']) g.S[k] = d; g.S.rush = rush; const h = W.rooms.memory.hall; for (const x of [h.x, h.peg]) { g.cancelTransition(); g.loadRoom('memory', { x, y: 17 }); still(); for (let i = 0; i < 20; i++) { still(); see(1); } } }
    // 성장: 소인의 좌판(물건 하나하나, 모자람·받음·잠김), 새 여정 창, 모은 것 줍기, 새 여정의 말
    { const GR = window.GROWTH, LS = GR.LIST, n0 = g.S.nail; for (const [grow, shards, nail] of [[{}, 0, 0], [{ kept: one(LS.map(r => r.key), 1) }, 9999, 2], [{ kept: one(LS.map(r => r.key), 1), cycle: 1, shop: one(GR.GOODS.map(v => v.id), 1), scarf: 'red', trail: 'moon' }, 50, 4]]) { g.S.grow = grow; g.S.shards = shards; g.S.nail = nail; g.GR.open('shop'); for (let i = 0; i < GR.GOODS.length; i++) { g.GR.win.sel = i; see(1); } g.GR.close(); g.GR.open('cycle', 'play'); see(3); g.GR.close(); }
      for (const r of LS) { g.S.grow = {}; g.S.got = {}; g.GR.take({ type: 'G', key: r.key, x: 0, y: 0 }); see(2); } for (const m of [0, 1, 3]) { g.S.got = one(LS.filter(r => r.kind !== 'art').slice(0, 4 + m * 4).map(r => r.key), 1); for (const r of LS) { g.GR.take({ type: 'G', key: r.key, x: 0, y: 0 }); see(1); } } ST.intro(GR.TEXT.CYCLE.intro.map(([pic, text]) => ({ pic, text }))); for (let i = 0; i < 4; i++) { ST.scene.i = i; ST.scene.t = 2; see(1); } tap('dash'); g.S.got = {}; g.S.grow = {}; g.S.nail = n0; g.mode = 'play'; }
    g.S.trials = { moon6: 41.2 }; g.cancelTransition(); g.loadRoom('moon6', { x: 8, y: 19 }); still(); see(10);
    g.S.story = story(1); g.startEnding(); ST.startEpilogue(); for (let i = 0; i < ST.scene.cards.length; i++) { ST.scene.i = i; ST.scene.t = 2; see(1); } g.S.story = story(2); ST.startEpilogue(); for (let i = 0; i < ST.scene.cards.length; i++) { ST.scene.i = i; ST.scene.t = 2; see(1); } tap('dash');
    g.mode = 'play'; g.S.shards = 5; g.P.inv = 0; g.P.hp = 0; g.P.dead = true; g.render(T += 1); g.P.dead = false;
    g.toggleTune(true); g.toggleTune(false);
    g.S.hartDead = true; g.startEnding(); for (let i = 0; i < 90; i++) { g.endT = i * 0.25; g.render(T += 0.05); } g.mode = 'title'; g.render(T += 1); g.toggleTune(true);
    window.L10NR = { miss: g.L10N.missing(), wide: [...wide], seen: drawn.size };
  });
  await p.waitForTimeout(100); const R = await p.evaluate(() => {   // DOM 글은 바뀐 뒤 조금 있다가 옮겨짐
    const dom = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!/SCRIPT|STYLE/.test(w.currentNode.parentNode.nodeName) && /[가-힣]/.test(w.currentNode.nodeValue)) dom.push(w.currentNode.nodeValue.trim());
    return { ...window.L10NR, dom: dom.filter(t => !['한국어', 'Language'].includes(t)) };
  });
  await b.close(); for (const m of new Set([...R.miss, ...R.dom])) console.log('화면에 나온 번역 안 된 글\t' + JSON.stringify(m)); for (const [s, at] of R.wide) console.log(`화면 밖으로 넘침 (${at})\t${JSON.stringify(s)}`); for (const e of new Set(errs)) console.log('오류\t' + e);
  console.log(`영어로 돌아본 결과: 그려진 글 ${R.seen}가지, 번역 안 된 글 ${new Set([...R.miss, ...R.dom]).size}개, 넘친 글 ${R.wide.length}개, 오류 ${errs.length}개`); return new Set([...R.miss, ...R.dom]).size + R.wide.length + errs.length;
}
module.exports = { strings, missing };
if (require.main === module) (async () => {
  const { out, total } = missing();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(Object.fromEntries(out.map(o => [o.s, ''])), null, 1)); return; }
  for (const o of out) console.log(`${o.at}\t${JSON.stringify(o.s)}`);
  console.log(`소스의 한국어 글 ${total}개 중 번역 안 된 글 ${out.length}개`);
  let bad = out.length;
  if (process.argv.includes('--play')) bad += await play();
  process.exit(bad ? 1 : 0);
})();
