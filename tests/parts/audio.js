// 소리 담당 검사 (180~189). 귀 대신 악보·파형·재생 상태를 숫자로 확인
  // 180. 악보: 모든 곡이 24마디·60초 이상, 음계를 벗어나지 않고 의도치 않은 반음 겹침이 거의 없음
  const auScore = await page.evaluate(() => {
    const A = window.AUDIO, out = { bad: [], n: 0, short: [], mel: [] };
    for (const id in A.TRACKS) for (const pass of [0, 1]) {
      const s = A.compile(id, pass); out.n++;
      if (s.bad) out.bad.push(s.bad);
      if (s.bars.length < 24 || s.dur < 60) out.short.push(`${id} ${s.bars.length}마디 ${s.dur.toFixed(0)}초`);
      const at = n => { const b = s.bars[Math.floor(n.u / s.U)]; return b.ch[b.ch.length > 1 && n.u % s.U >= s.U / 2 ? 1 : 0]; };
      const off = s.notes.filter(n => s.strips[n.st].role !== 'drum' && !s.scale.includes(n.m % 12) && !at(n).pcs.includes(n.m % 12)); if (off.length) out.bad.push(`${id} 음계 밖 ${off.length}`);
      const sus = s.notes.filter(n => n.d >= 1.5 && n.role !== 'arp'); let rub = 0;
      for (const a of sus) for (const b of sus) if (a.m < b.m && (b.m - a.m) % 12 === 1 && b.m - a.m < 26 && Math.min(a.u + a.d, b.u + b.d) - Math.max(a.u, b.u) > 2) { const c = at(a.u > b.u ? a : b), has = m => c.pcs.includes(m % 12) || c.bass === m % 12; if (!(has(a.m) && has(b.m))) rub++; }   // 화음 자체가 품은 긴장(메이저7 등)은 괜찮음
      if (rub > sus.length * 0.01) out.bad.push(`${id} 반음 겹침 ${rub}/${sus.length}`);
      if (new Set(s.strips.filter(z => z.role === 'mel').map(z => z.inst)).size < 2) out.mel.push(id);
    }
    return out;
  });
  check('곡: 24마디·60초 이상, 음계 안, 반음 겹침 1% 이하', !auScore.bad.length && !auScore.short.length && auScore.n >= 40, JSON.stringify(auScore));
  // 편성·리듬·길이: 지역마다 제 악기가 있고, 같은 깔개·같은 리듬꼴로 쏠리지 않고, 탐험 곡은 2분 이상 돎
  const auBand = await page.evaluate(() => {
    const A = window.AUDIO, T = A.TRACKS, L = A.lab.info, out = { none: [], same: [], flat: [], brief: [], copy: [], pad: 0, n: 0 }, face = { forest: 'pipe', fungus: 'clar', dusk: 'lute', stone: 'tongue', grove: 'panpipe', sky: 'dulcimer', fen: 'reed', royal: 'organ', mine: 'jaw', crystal: 'rubglass', ember: 'duduk', frost: 'flag', echo: 'log', kiln: 'shawm', moon: 'zither', memory: 'musicbox' }, by = {};
    for (const id in T) {
      const s = A.compile(id), q = s.strips.filter(z => z.L !== 'battle' && z.L !== 'rage'), ins = new Set(q.map(z => z.inst)); out.n++;
      for (const n of s.notes) { const z = s.strips[n.st]; if (z.role !== 'drum' && !L.inst.includes(z.inst) && !L.voices.includes(z.inst)) out.none.push(id + ' ' + z.inst); }
      if (ins.has('strings') || ins.has('choir')) out.pad++;
      if (!T[id].fight) for (const i of ins) (by[i] ||= []).push(id);
      const rh = {}; let n = 0; for (const x of Object.values(T[id].S)) if (x.m) for (const b of x.m.split('|')) { const k = b.trim().split(/\s+/).map(t => (t[0] === '-' ? '-' : '') + t.split(':')[1]).join(); if (!/^-\d+$/.test(k)) { rh[k] = (rh[k] || 0) + 1; n++; } }
      if (Object.keys(rh).length < 7 || Math.max(...Object.values(rh)) / n > 0.34) out.flat.push(id + ' ' + Object.keys(rh).length);
      { const b = A.compile(id, 1), had = new Set(s.notes.map(n => n.role + n.u + ':' + n.m)), k = b.notes.filter(n => had.has(n.role + n.u + ':' + n.m)).length / b.notes.length; if (k > 0.9) out.copy.push(id + ' ' + k.toFixed(2)); }
      if (T[id].fight && id !== 'rush' && s.dur < 80) out.brief.push(id + ' ' + s.dur.toFixed(0));
      if (face[id] && s.dur < 120) out.brief.push(id + ' ' + s.dur.toFixed(0));
    }
    for (const id in face) if (!T[id].fight && by[face[id]]?.filter(x => face[x] && x !== id).length > 1) out.same.push(id + ':' + by[face[id]].join('/'));
    return out;
  });
  check('곡: 지역마다 제 악기, 현악·합창 깔개는 셋 중 둘 이하, 리듬꼴 일곱 가지 이상, 탐험 곡 2분·보스 곡 80초 이상, 바퀴마다 달라짐', !auBand.none.length && !auBand.same.length && !auBand.flat.length && !auBand.brief.length && !auBand.copy.length && auBand.pad <= auBand.n * 0.67, JSON.stringify(auBand));
  check('곡: 한 바퀴 안에서 가락 악기가 바뀜', !auScore.mel.length, auScore.mel.join(' '));

  // 181. 주제 가락(한 걸음 오르고 다섯 걸음 내려앉음)이 타이틀·휴식처·최종 보스·엔딩에서 다시 나옴
  const auTheme = await page.evaluate(() => Object.fromEntries(['title', 'rest', 'hart', 'ending', 'mine'].map(id => { const m = window.AUDIO.compile(id).notes.filter(n => n.role === 'mel').sort((a, b) => a.u - b.u); let k = 0; for (let i = 0; i + 2 < m.length; i++) if (m[i + 1].m - m[i].m === 2 && m[i + 2].m - m[i + 1].m === -7) k++; return [id, k]; })));
  check('주제 가락이 네 곡에서 되풀이됨', auTheme.title >= 4 && auTheme.rest >= 4 && auTheme.hart >= 4 && auTheme.ending >= 4 && auTheme.mine <= 1, JSON.stringify(auTheme));

  // 182. 모르는 방·곡·소리 이름: 스테이지에 맞는 곡으로 떨어지고 오류가 없음
  const auRoom = await page.evaluate(() => {
    const A = window.AUDIO, W = window.WORLD.rooms, out = {}; A.init();
    const add = (id, o) => { W[id] = { id, links: {}, ents: [], ...o }; };
    add('zz1', { stage: 2 }); add('zz2', { stage: 3, theme: '없는테마' }); add('zz3', { theme: 'grove' }); add('zz4', { stage: 1, links: { left: { to: 'cave' } } }); add('zz5', { stage: 1 });
    for (const id of ['zz1', 'zz2', 'zz3', 'zz4', 'zz5', 'start', 'ember3', 'frost7', 'mine3', '없는방']) out[id] = A.trackOf(id);
    A.room('zz3', 'forest'); out.ambTheme = A.stats.theme; A.room('없는방'); A.sfx('없는소리', 0, 1); A.sfx('constructor'); A.sfx(undefined); A.sfx('a.bird1'); A.music('없는곡'); out.fallback = A.current; A.music(null); out.none = A.current; A.mood({}); A.mood({ battle: 1, rest: 9 });
    for (const id of ['zz1', 'zz2', 'zz3', 'zz4', 'zz5']) delete W[id]; return out;
  });
  check('새 방: r.theme → 이어진 방 → 스테이지 순서로 곡을 고름', auRoom.zz1 === 'ember' && auRoom.zz2 === 'frost' && auRoom.zz3 === 'grove' && auRoom.zz4 === 'fungus' && auRoom.zz5 === 'forest' && auRoom.start === 'forest' && auRoom.ember3 === 'ember' && auRoom.frost7 === 'frost' && auRoom.mine3 === 'crystal' && auRoom.ambTheme === 'grove', JSON.stringify(auRoom));
  check('없는 이름을 불러도 조용히 넘어감', auRoom.fallback === 'boss' && auRoom.none === null, JSON.stringify(auRoom));

  // 183. 효과음: 이름마다 소리가 나고, 되풀이해도 파형이 다르고, 인물 말소리는 음색이 서로 다름
  const auFx = await page.evaluate(() => {
    const L = window.AUDIO.lab, names = window.AUDIO.SFX_NAMES, bad = [], same = [];
    const cen = x => { let a = 0, b = 0; for (let i = 1; i < x.length; i++) { a += (x[i] - x[i - 1]) ** 2; b += x[i] * x[i]; } return Math.sqrt(a / b); };
    for (const n of names) for (const f of n === 'step' || n === 'land' ? L.info.floors.map(k => `${n}.${k}`) : n === 'roar' ? L.info.roars.map(k => `${n}.${k}`) : [n]) {
      const a = L.fx(f, 0).ch[0]; let pk = 0; for (const v of a) { if (v !== v) pk = NaN; pk = Math.max(pk, Math.abs(v)); } if (!(pk > 0.05 && pk < 2.5) || Math.abs(a[0]) > 0.02 || Math.abs(a[a.length - 1]) > 0.02) bad.push(f + ' ' + pk.toFixed(2));
      if (L.info.fx[n][0] > 1) { const b = L.fx(f, 1).ch[0]; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; } if (Math.abs(ab) / Math.sqrt(aa * bb) > 0.995) same.push(f); }
    }
    const talk = [1, 2, 3, 4, 5, 6, 7].map(k => +[0, 1, 2].map(v => cen(L.fx('talk' + k, v).ch[0])).reduce((a, b) => a + b, 0).toFixed(3));
    return { bad, same, talk, has: ['talk1', 'talk7', 'quest', 'memory', 'travel', 'achieve', 'secret'].every(n => names.includes(n)) };
  });
  check('효과음: 모두 소리가 나고 앞뒤가 잘리지 않음, 되풀이마다 다름', !auFx.bad.length && !auFx.same.length && auFx.has, JSON.stringify(auFx));
  // 때리는 소리는 2~5kHz의 짧은 '짝'이 있고, 비슷한 일을 하는 소리끼리 밝기와 길이가 갈림
  const auHit = await page.evaluate(() => { const L = window.AUDIO.lab, out = {}; for (const n of ['hit', 'crunch', 'rock', 'land.grass', 'boom', 'breakwall', 'hurt']) { const r = L.fx(n, 0), x = r.ch[0]; let a = 0, b = 0, e = 0, t = 0; for (let i = 1; i < x.length; i++) { a += (x[i] - x[i - 1]) ** 2; b += x[i] ** 2; } for (let i = 0; i < x.length; i++) { e += x[i] ** 2; if (e > b * 0.95) { t = i / r.sr * 1000; break; } } out[n] = [Math.round(Math.sqrt(a / b) * r.sr / 2 / Math.PI), Math.round(t)]; } return out; });
  check('타격음: hit은 짧고 밝으며 rock·land·crunch와, boom·breakwall·hurt는 서로 다름', auHit.hit[0] > 1800 && auHit.hit[1] < 80 && auHit.crunch[1] > auHit.hit[1] * 2 && auHit.rock[0] < auHit.hit[0] * 0.7 && auHit['land.grass'][0] < auHit.rock[0] * 0.9 && auHit.boom[0] < auHit.hurt[0] * 0.8 && auHit.breakwall[1] > auHit.hurt[1] * 1.5, JSON.stringify(auHit));
  // 휘두르는 바람은 누른 뒤 30~55ms에 가장 세고(찌르기는 더 빠름) 맞은 소리와 정점이 겹치지 않음
  const auSwing = await page.evaluate(() => { const L = window.AUDIO.lab, at = n => Array.from({ length: L.info.fx[n][0] }, (_, k) => { const r = L.fx(n, k), x = r.ch[0], w = r.sr * 0.005 | 0; let best = 0, t = 0; for (let i = 0; i + w < x.length; i += r.sr / 1000 | 0) { let e = 0; for (let j = 0; j < w; j++) e += x[i + j] ** 2; if (e > best) { best = e; t = i / r.sr * 1000; } } return Math.round(t); }); return { swing: at('swing'), thrust: at('thrust'), hit: at('hit') }; });
  check('칼 소리: 휘두름 정점 30~55ms, 찌르기 15~45ms, 맞은 소리는 그보다 먼저', auSwing.swing.every(t => t >= 30 && t <= 55) && auSwing.thrust.every(t => t >= 15 && t <= 45) && auSwing.hit.every(t => t < 8), JSON.stringify(auSwing));
  check('인물 말소리 일곱은 음색이 다름', auFx.talk.slice().sort((a, b) => a - b).every((v, i, a) => !i || v / a[i - 1] > 1.03), JSON.stringify(auFx.talk));

  // 184. 악기의 음정: 기본 주파수가 8센트 안
  const auPitch = await page.evaluate(() => {
    const L = window.AUDIO.lab, bad = [];
    for (const [k, ms] of [['harp', [50, 64, 78]], ['lute', [52, 66]], ['bass', [36, 47]], ['kalimba', [64, 80]], ['celesta', [72, 86]], ['marimba', [55, 70]], ['glass', [74]], ['tongue', [62]], ['pipe', [74]], ['violin', [76]], ['cello', [50]], ['horn', [58]], ['duduk', [66]], ['dulcimer', [57, 74]], ['zither', [54, 73]], ['log', [57]], ['musicbox', [81]], ['bowl', [66]], ['clar', [64]], ['shawm', [71]], ['flag', [85]], ['whistle', [83]], ['panpipe', [76]], ['organ', [60]], ['rubglass', [76]]]) for (const m of ms) {
      const r = L.info.inst.includes(k) ? L.hit(k, m, 0) : L.line(k, [[{ t: 0, d: 1, m, v: 0.8 }]], 1, 2), x = r.ch[0], f = 440 * 2 ** ((m - 69) / 12), s0 = 0.15 * r.sr | 0, n = Math.min(x.length - s0, 0.5 * r.sr | 0); let best = 0, at = 0;
      for (let c = -40; c <= 40; c += 2) { const w = 2 * Math.PI * f * 2 ** (c / 1200) / r.sr; let a = 0, b = 0; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); a += x[s0 + i] * h * Math.cos(w * i); b += x[s0 + i] * h * Math.sin(w * i); } const e = a * a + b * b; if (e > best) { best = e; at = c; } }
      if (Math.abs(at) > 8) bad.push(`${k} ${m}: ${at}센트`);
    }
    return bad;
  });
  check('악기 음정이 8센트 안', !auPitch.length, auPitch.join(', '));

  // 185. 실제 재생: 곡이 시작되고, 싸움·휴식처·앉기·분노에 따라 층이 바뀜
  await page.evaluate(() => { H.setup('start', 20, 19); window.AUDIO.init(); }); await page.mouse.click(5, 5);
  const auWait = (f, ms = 15000) => page.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
  const auPlay = await auWait(() => { const s = window.AUDIO.stats; return s.started && s.nodes > 3 && s.space === 'wood'; });
  await page.evaluate(() => { const g = window.__game; H.setup('cave', 19, 4, { noEnemies: false }); const e = g.enemies[0]; if (e) { g.P.x = e.x - 60; g.P.y = e.y; } });
  const auFight = await auWait(() => window.AUDIO.stats.battle === 1);
  await page.evaluate(() => { H.setup('start', 6, 19); }); const auNear = await auWait(() => window.AUDIO.stats.near > 0.5);
  await page.evaluate(() => { window.__game.mode = 'bench'; }); const auSit = await auWait(() => window.AUDIO.current === 'rest' && window.AUDIO.stats.started);
  await page.evaluate(() => { window.__game.mode = 'play'; }); const auUp = await auWait(() => window.AUDIO.current === 'forest');
  await page.evaluate(() => window.AUDIO.music('boss')); const auBossOn = await auWait(() => window.AUDIO.stats.started && window.AUDIO.stats.nodes > 5);
  const auRage = await page.evaluate(() => { const a = window.AUDIO.raging; window.AUDIO.rage(); return [a, window.AUDIO.raging, window.AUDIO.current]; });
  check('재생: 곡 시작·싸움 층·휴식처 가까움', auPlay && auFight && auNear, JSON.stringify({ auPlay, auFight, auNear }));
  check('재생: 앉으면 주제 가락, 일어나면 지역 곡, 보스 분노', auSit && auUp && auBossOn && !auRage[0] && auRage[1] && auRage[2] === 'boss', JSON.stringify({ auSit, auUp, auBossOn, auRage }));

  // 186. 렌더: 소리가 넘치지 않고(-1dBFS 이하), 빈 곳과 튀는 소리가 없음, 동시에 도는 소리 수가 적음
  const auWave = await page.evaluate(async () => {
    const A = window.AUDIO, out = {};
    for (const [id, o] of [['title', {}], ['forest', { battle: 1 }], ['hart', { rage: 1 }]]) {
      const [l, r] = await A.render('music', id, 14, o); let pk = 0, gap = 0, run = 0, jump = 0;
      for (let i = 0; i < l.length; i++) { const v = Math.max(Math.abs(l[i]), Math.abs(r[i])); pk = Math.max(pk, v); if (i) jump = Math.max(jump, Math.abs(l[i] - l[i - 1])); if (v < 0.0006) { if (++run > gap && i > 48000) gap = run; } else run = 0; }
      out[id] = { peak: +(20 * Math.log10(pk)).toFixed(1), gap: +(gap / 48000).toFixed(2), jump: +jump.toFixed(3), perSec: +(A.stat.nodes / 14).toFixed(1), lines: A.stat.lines };
    }
    return out;
  });
  check('렌더: 최대치 -1dBFS 이하, 0.3초 넘는 빈틈·튀는 소리 없음, 부담 적음', Object.values(auWave).every(w => w.peak < -1 && w.gap < 0.3 && w.jump < 0.25 && w.perSec < 60 && w.lines <= 12), JSON.stringify(auWave));

  // 도입이 비지 않고, 반주가 양쪽으로 벌어지되 한 줄로 합쳐도 꺼지지 않으며, 한쪽으로 쏠리지 않음
  const auWide = await page.evaluate(async () => {
    const A = window.AUDIO, out = {}, was = [A.master(), A.mono()], pw = x => x.reduce((a, v) => a + v * v, 0) / x.length, db = v => +(10 * Math.log10(v + 1e-12)).toFixed(1);
    for (const id of ['frost', 'mine']) { const [l, r] = await A.render('music', id, 26); let lr = 0; for (let i = 0; i < l.length; i++) lr += l[i] * r[i]; const a = pw(l), b = pw(r), n = 480000, mix = l.map((v, i) => (v + r[i]) / 2); out[id] = { intro: db((pw(l.subarray(0, n)) + pw(r.subarray(0, n))) / (pw(l.subarray(n * 1.2)) + pw(r.subarray(n * 1.2)))), corr: +(lr / l.length / Math.sqrt(a * b)).toFixed(2), side: db(a / b), mono: db(pw(mix) / ((a + b) / 2)) }; }
    A.mono(true); let [l, r] = await A.render('music', 'frost', 3); out.mono = l.every((v, i) => v === r[i]); const full = pw(l); A.master(0.5); [l] = await A.render('music', 'frost', 3); out.half = db(pw(l) / full); out.kept = JSON.parse(localStorage.getItem('sporewood-volume-v1')); A.setVolume('master', 9); out.top = A.master(); A.master('x'); out.bad = A.master(); A.master(was[0]); A.mono(was[1]); out.back = [A.master(), A.mono()]; return out;
  });
  check('곡의 첫 10초가 비지 않고, 좌우가 넓되 모노로도 꺼지지 않음', ['frost', 'mine'].every(k => auWide[k].intro > -8 && auWide[k].corr < 0.9 && Math.abs(auWide[k].side) < 2.5 && auWide[k].mono > -3), JSON.stringify(auWide));
  check('전체 음량과 모노: 바로 듣고, 저장되고, 엉뚱한 값은 무시', auWide.mono && Math.abs(auWide.half + 6) < 0.6 && auWide.kept.master === 0.5 && auWide.kept.mono === true && auWide.top === 1 && auWide.bad === 1 && auWide.back.join() === '1,false', JSON.stringify(auWide));

  // 187. 새 지역: 방마다 알맞은 곡·환경음·바닥이 있고, 게임이 부르는 효과음 이름이 모두 실제로 있음
  const auNew = await page.evaluate(() => {
    const A = window.AUDIO, R = window.WORLD.rooms, out = { bad: [], tr: {} }; A.init();
    for (const id in R) { const th = R[id].theme; A.room(id, 'forest'); if (!A.TRACKS[A.trackOf(id)] || (th && A.stats.theme !== th)) out.bad.push(id); }
    for (const id of ['echo4', 'kiln2', 'kiln5', 'kiln6', 'rime1', 'moon3', 'memory', 'nook']) out.tr[id] = A.trackOf(id);
    A.room('start', 'forest'); out.names = A.SFX_NAMES; return out;
  });
  check('새 지역의 방마다 제 곡과 제 환경음', !auNew.bad.length && Object.values(auNew.tr).join() === 'echo,kiln,kiln,kiln,frost,moon,memory,crystal', JSON.stringify([auNew.bad, auNew.tr]));
  { const auSrc = require('fs').readdirSync(__dirname + '/../src').filter(f => f !== 'audio.js').map(f => require('fs').readFileSync(__dirname + '/../src/' + f, 'utf8')).join('\n'), auUsed = new Set([...auSrc.matchAll(/\bsnd\('(\w+)'/g), ...auSrc.matchAll(/voice: '(\w+)'/g)].map(m => m[1])), auMiss = [...auUsed].filter(n => !auNew.names.includes(n)); check('코드가 부르는 효과음 이름이 모두 있음', auUsed.size > 50 && !auMiss.length, auMiss.join(' ')); }

  // 188. 겹달 골짜기: 달그림자로 뒤집으면 가락 층이 꺼지고 유리·숨 층이 켜짐 / 메아리 뿌리굴: 가락이 한 마디 뒤에 되돌아옴
  const auMoon = await page.evaluate(async () => {
    const A = window.AUDIO, g = window.__game, s = A.compile('moon'), e = A.compile('echo'), out = {};
    out.mel = s.strips.filter(z => z.role === 'mel' && !['sun'].includes(z.L)).length; out.shade = [...new Set(s.strips.filter(z => z.L === 'shade').map(z => z.inst))].sort().join();
    const call = e.notes.filter(n => n.role === 'mel'), back = e.notes.filter(n => n.role === 'harm'); out.echo = back.length > 20 && back.every(b => call.some(c => c.m === b.m && Math.abs(c.u + 8 - b.u) < 1e-6)); out.free = back.every(b => !call.some(c => c.u < b.u + b.d && c.u + c.d > b.u));
    H.setup('moon1', 8, 19); g.S.shade = true; out.at = A.stats.side; H.tap('shade'); g.frames(3); out.on = [g.phase, A.stats.side]; g.frames(30); H.tap('shade'); g.frames(3); out.off = [g.phase, A.stats.side]; H.setup('start', 6, 19); out.left = A.stats.side; return out;
  });
  check('겹달 골짜기 곡은 뒤집기와 함께 편곡이 바뀜', auMoon.mel === 0 && auMoon.shade === 'glass,sigh,tongue' && auMoon.at === 0 && auMoon.on.join() === '1,1' && auMoon.off.join() === '0,0' && auMoon.left === 0, JSON.stringify(auMoon));
  check('메아리 뿌리굴 곡은 가락이 한 마디 뒤 빈자리로 되돌아옴', auMoon.echo && auMoon.free, JSON.stringify(auMoon));

  // 189. 기억의 회랑: 보스마다 그 보스의 단락부터 이어지고, 여섯 보스의 첫머리가 모두 들어 있음. 끝나면 원래 보스 곡으로
  const auSame = await page.evaluate(() => {
    const A = window.AUDIO, first = (id, sec, k) => { const s = A.compile(id), q = s.secs.find(x => x.s === sec); return s.notes.filter(n => n.role === 'mel' && n.u >= q.from * s.U).sort((a, b) => a.u - b.u).slice(0, k).map((n, i, a) => i ? n.m - a[i - 1].m : 0).join(); };
    return Object.fromEntries([['warden', 'W', 5], ['owl', 'O', 7], ['keeper', 'K', 5], ['boss', 'M', 8], ['crab', 'F', 8], ['hart', 'H', 10]].map(([b, sec, k]) => [b, [first(b, 'A', k), first('rush', sec, k)]]));
  });
  const auRush = [];
  for (const [b, sec] of [['owl', 'O'], ['hart', 'H']]) { await page.evaluate(b => { window.AUDIO.rush(true); window.AUDIO.music(b); }, b); await page.waitForFunction(() => window.AUDIO.stats.started, null, { timeout: 15000 }).catch(() => {}); auRush.push(await page.evaluate(() => [window.AUDIO.current, window.AUDIO.stats.sec].join(':'))); await page.evaluate(() => { window.AUDIO.music(null); }); auRush.push(await page.evaluate(() => window.AUDIO.current)); }
  auRush.push(await page.evaluate(() => { const A = window.AUDIO; A.room('memory', 'crystal'); const a = [A.current, A.stats.rush]; A.music('boss'); a.push(A.current); A.music(null); return a.join(); }));
  check('회랑 겨루기: 만난 보스의 단락부터, 싸움 사이에도 이어지고, 끝나면 돌아옴', auRush.join(' ') === 'rush:O rush rush:H rush memory,false,boss', auRush.join(' '));
  check('회랑 겨루기 곡에 여섯 보스의 첫머리', Object.values(auSame).every(([a, b]) => a === b), JSON.stringify(auSame));
