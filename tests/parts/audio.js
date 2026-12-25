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
    const talk = [1, 2, 3, 4, 5, 6].map(k => +[0, 1, 2].map(v => cen(L.fx('talk' + k, v).ch[0])).reduce((a, b) => a + b, 0).toFixed(3));
    return { bad, same, talk, has: ['talk1', 'talk6', 'quest', 'memory', 'travel', 'achieve', 'secret'].every(n => names.includes(n)) };
  });
  check('효과음: 모두 소리가 나고 앞뒤가 잘리지 않음, 되풀이마다 다름', !auFx.bad.length && !auFx.same.length && auFx.has, JSON.stringify(auFx));
  check('인물 말소리 여섯은 음색이 다름', auFx.talk.slice().sort((a, b) => a - b).every((v, i, a) => !i || v / a[i - 1] > 1.03), JSON.stringify(auFx.talk));

  // 184. 악기의 음정: 기본 주파수가 8센트 안
  const auPitch = await page.evaluate(() => {
    const L = window.AUDIO.lab, bad = [];
    for (const [k, ms] of [['harp', [50, 64, 78]], ['lute', [52, 66]], ['bass', [36, 47]], ['kalimba', [64, 80]], ['celesta', [72, 86]], ['marimba', [55, 70]], ['glass', [74]], ['tongue', [62]], ['pipe', [74]], ['violin', [76]], ['cello', [50]], ['horn', [58]], ['duduk', [66]]]) for (const m of ms) {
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
