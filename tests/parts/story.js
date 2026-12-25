  // 120. 이야기 자리: 인물·기억 자국은 장마다 모두 단단한 바닥 위, 서로·휴식처와 떨어져 있음
  const place = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, D = window.STORY, R = window.WORLD.rooms, bad = [], T = 24;
    const spots = [1, 2, 3, 4].flatMap(ch => Object.entries(D.SPOTS).map(([id, s]) => ({ ch, id, ...s[ch] }))), marks = D.MEMS.map(m => ({ id: m.id, room: m.room, x: m.x, y: m.y }));
    for (const q of [...spots, ...marks, D.GARLAND]) {
      if (!R[q.room]) { bad.push(['방 없음', q]); continue; }
      const p = ST.settle(q); if (!p || p.x !== q.x || p.y !== q.y) bad.push(['바닥 아님', q.id, q.room, q.x, q.y]);
    }
    for (const a of [...spots, ...marks]) {
      H.setup(a.room, a.x, a.y); const b = g.ST && window.WORLD.rooms[a.room].ents.filter(e => e.type === 'B' || e.type === 'b'); void b; g.P.onGround = true; if (g.S.bench && g.bench) bad.push('?');
      for (const o of [...spots, ...marks]) if (o !== a && o.room === a.room && (!o.ch || !a.ch || o.ch === a.ch) && o.y === a.y && Math.abs(o.x - a.x) < 3) bad.push(['겹침', a.id, o.id, a.room]);
    }
    // 가까이 가서 위를 누르면 실제로 말이 걸림 (휴식처가 먼저 잡히지 않음)
    const flags = { 1: {}, 2: { bossDead: true }, 3: { bossDead: true, crabDead: true }, 4: { bossDead: true, crabDead: true, hartDead: true } };
    for (const q of spots) { H.setup(q.room, q.x - 1, q.y, flags[q.ch]); H.run(10); H.tap('up'); if (g.mode !== 'talk' || !ST.talk || ST.talk.who !== q.id) bad.push(['말 걸기 안 됨', q.ch, q.id, q.room, g.mode]); }
    for (const m of marks) { H.setup(m.room, m.x, m.y); H.run(10); H.tap('up'); if (g.mode !== 'scene' || ST.scene.m.id !== m.id) bad.push(['기억 안 열림', m.id, g.mode]); }
    let top = 0; const W = D.WINDMILL; for (let x = W.x0; x <= W.x1; x++) for (let y = W.y0; y <= W.y1; y++) if (ST.stands(R[W.room], x, y)) top++;
    return { bad, n: spots.length + marks.length, top };
  });
  check('인물 여섯(장마다)과 기억 열두 곳: 바닥 위, 서로 안 겹침, 가까이 가서 위를 누르면 열림', place.bad.length === 0 && place.n === 36 && place.top > 0, JSON.stringify(place));

  // 121. 이야기 자리는 안전함: 적이 있는 그대로 5초 서 있어도 다치지 않음
  const calm = await page.evaluate(() => {
    const g = window.__game, D = window.STORY, bad = [], flags = { 1: {}, 2: { bossDead: true }, 3: { bossDead: true, crabDead: true }, 4: { bossDead: true, crabDead: true, hartDead: true } }, seen = new Set();
    const all = [1, 2, 3, 4].flatMap(ch => Object.entries(D.SPOTS).map(([id, s]) => ({ ch, id, ...s[ch] }))).concat(D.MEMS.map(m => ({ ch: ['ember', 'kiln'].some(k => m.room.startsWith(k)) ? 2 : m.room.startsWith('frost') || m.room === 'vault' ? 3 : 1, id: m.id, room: m.room, x: m.x, y: m.y })));
    for (const q of all) { H.setup(q.room, q.x, q.y, { ...flags[q.ch], wardenDead: true, owlDead: true, fenDead: true, bossDead: true, noEnemies: false }); g.loadRoom(q.room, { x: q.x, y: q.y }); g.cancelTransition(); const hp = g.P.hp; let at = 0; for (let i = 0; i < 300 && !at; i++) { g.frames(1); if (g.P.hp < hp) at = i; } if (at) bad.push([q.id, q.room, q.x, at]); }
    return bad;
  });
  check('이야기 자리에 5초 서 있어도 적·함정에 다치지 않음', calm.length === 0, JSON.stringify(calm));

  // 122. 대화 창: 한 글자씩 → 누르면 끝까지 → 누르면 다음 줄. 대시로 건너뛰기, 고르기, 닫은 뒤 누르고 있던 공격이 이어지지 않음, 화면 누르기
  const box = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, out = {}, q = window.STORY.SPOTS.blink[1], open = () => { H.setup(q.room, q.x - 1, q.y); H.run(5); H.tap('up'); };
    open(); H.run(14); const t = ST.talk, n0 = t.n; out.typing = n0 > 0 && n0 < t.lines[0].text.length; out.still = g.P.vx === 0;
    H.tap('jump'); out.full = ST.talk.i === 0 && ST.talk.n >= t.lines[0].text.length; H.tap('jump'); out.next = ST.talk.i === 1 && ST.talk.n < 3;
    g.render(3); const L = t.lines.length; H.tap('dash'); out.toAsk = ST.asking() && ST.talk.i === L - 1; H.tap('dash'); out.stay = g.mode === 'talk' && ST.asking(); H.tap('down'); out.sel = ST.talk.sel; H.tap('jump'); out.re = ST.talk.lines.length > 0 && !ST.talk.ask;
    let k = 0; while (g.mode === 'talk' && k++ < 20) H.tap('attack'); out.closed = g.mode === 'play'; out.quest = g.S.story.q.glow; out.pick = g.S.story.pick['blink:meet']; H.run(1); out.swing = g.P.atkT; out.jump = g.P.vy; out.saved = g.loadSave().story.q.glow === 1;
    H.run(60); H.tap('up'); out.idle = !!ST.talk && !ST.talk.node; g.press('attack'); g.frames(1); g.frames(1); while (g.mode === 'talk') { g.pressed.attack = true; g.frames(1); } g.frames(12); out.held = g.P.atkT <= 0 && !g.held.attack; g.release('attack');
    // 휴대폰처럼 화면을 눌러 넘기기
    open(); g.render(4); const r = g.canvas.getBoundingClientRect(), tap = () => { g.render(4); g.canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.4 })); g.canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })); g.frames(1); };
    tap(); out.touchFull = ST.talk.i === 0 && ST.talk.n >= ST.talk.lines[0].text.length; tap(); out.touchNext = ST.talk.i === 1;
    return out;
  });
  check('대화: 한 글자씩, 누르면 끝까지·다음 줄, 고르기, 건너뛰기, 화면 누르기', box.typing && box.still && box.full && box.next && box.toAsk && box.stay && box.sel === 1 && box.re && box.closed && box.quest === 1 && box.pick === 1 && box.idle && box.touchFull && box.touchNext && box.saved, JSON.stringify(box));
  check('대화를 공격 키로 넘겨도 닫힌 뒤 칼이 휘둘러지지 않음', box.swing <= 0 && box.held && box.jump >= 0, JSON.stringify([box.swing, box.held, box.jump]));

  // 123. 진행에 따라 이야기가 달라짐: 얻은 기술·이긴 보스·스테이지. 모든 이야기는 열 길이 있음
  const nodes = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, W = window.STORY.TEXT.WHO, out = {}, first = (id, S) => { H.setup('start', 6, 19, S); return ST.nextNode(id)?.id; }, met = id => ({ met: { [id]: 1 }, seen: { [id + ':meet']: 1 } });
    out.post = [first('post', {}), first('post', { story: met('post') }), first('post', { fenDead: true, story: met('post') })];
    out.moro = [first('moro', { story: met('moro') }), first('moro', { shade: true, story: met('moro') }), first('moro', { hartDead: true, story: { ...met('moro'), seen: { 'moro:meet': 1 } } })];
    out.bell = [first('bell', { story: met('bell') }) || '-', first('bell', { claw: true, story: met('bell') }), first('bell', { vine: true, story: met('bell') })];
    out.simmer = [first('simmer', { story: met('simmer') }), first('simmer', { ember: true, story: met('simmer') })];
    out.glove = [first('glove', { story: met('glove') }), first('glove', { wardenDead: true, story: { ...met('glove'), q: { gems: 1 } } })];
    // 다 이룬 상태에서 끝까지 말을 걸면 모든 이야기가 나옴 (장이 지나간 이야기·미룬 갈래 빼고)
    const got = {}, all = { dash: true, claw: true, ember: true, vine: true, shade: true, wardenDead: true, owlDead: true, fenDead: true };
    for (const ch of [1, 2, 3, 4]) for (const id in W) {
      const s = { q: {}, seen: Object.fromEntries((got[id] || []).map(n => [`${id}:${n}`, 1])), mem: Object.fromEntries(window.STORY.MEMS.map(m => [m.id, 3])), let: { keeper: 1, boss: 1, crab: 1 }, tea: ch > 2 ? 1 : 0, dial: 1, rings3: 1 };
      for (const q in window.STORY.TEXT.QUESTS) if (ch > 1) s.q[q] = 2;
      H.setup('start', 6, 19, { ...all, bossDead: ch > 1, crabDead: ch > 2, hartDead: ch > 3, perfect: { geode: true }, story: s }); if (ch === 1) g.S.got = Object.fromEntries(Object.values(window.WORLD.rooms).flatMap(r => r.ents.filter(e => e.type === 'G').map(e => [`${r.id}:${e.x},${e.y}`, true])));
      for (let i = 0; i < 24; i++) { const n = ST.nextNode(id); if (!n) break; g.S.story.seen[`${id}:${n.id}`] = 1; (got[id] ||= []).push(n.id); if (n.quest) g.S.story.q[n.quest] ||= 1; if (n.done) g.S.story.q[n.done] = 2; }
    }
    for (const id in W) { H.setup('start', 6, 19, { grow: { cycle: 1 } }); const n = ST.nextNode(id); if (n && n.id === 'cyc') (got[id] ||= []).push('cyc'); }   // 새 여정에서만 듣는 첫마디
    out.miss = Object.keys(W).flatMap(id => W[id].talk.filter(n => !(got[id] || []).includes(n.id)).map(n => id + ':' + n.id)); out.count = Object.keys(W).reduce((a, id) => a + W[id].talk.length, 0);
    return out;
  });
  check('진행에 따라 말이 바뀜 (기술·보스·스테이지)', nodes.post[0] === 'meet' && nodes.post[1] !== 'letters' && nodes.post[2] === 'letters' && nodes.moro[1] === 'dial' && nodes.moro[0] !== 'dial' && nodes.bell[1] === 'wind' && nodes.bell[2] === 'rings' && nodes.simmer[1] === 'tea' && nodes.glove[1] === 'geode', JSON.stringify(nodes));
  check('들을 길이 없는 이야기가 없음', nodes.miss.filter(n => !['post:one'].includes(n)).length === 0 && nodes.count > 35, JSON.stringify(nodes.miss));

  // 124. 부탁: 지금 있는 놀이로 끝까지 가능하고, 보상은 결정과 정표뿐 (새 기술·공격력·체력 없음)
  const quest = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, Q = window.STORY.TEXT.QUESTS, out = {}, T = 24, end = () => { let k = 0; while (g.mode !== 'play' && k++ < 60) { H.tap('dash'); if (ST.asking()) H.tap('jump'); } }, all = { dash: true, claw: true, ember: true, vine: true, shade: true, wardenDead: true, owlDead: true, fenDead: true, bossDead: true };
    const power = () => JSON.stringify([g.S.maxHp, g.S.nail, g.S.owned, g.S.slots, g.S.wick, g.S.ember, g.S.vine, g.S.shade, g.S.dash, g.S.claw]);
    const at = (id, S = {}, story = {}) => { const s = { met: { [id]: 1 }, seen: { [id + ':meet']: 1 }, q: {}, ...story }; H.setup('start', 6, 19, { ...all, ...S, story: s }); const q = ST.spotOf(id); if (q) { g.loadRoom(q.room, { x: q.x - 2, y: q.y }); g.cancelTransition(); g.clearEnemies(); H.run(4); } return g.S; };
    const say = id => { ST.start(id); end(); };
    const run = (name, f) => { const r = f(), P0 = r.power; out[name] = { q: g.S.story.q[name], gem: g.S.shards - r.gem, same: power() === P0 }; }, base = () => ({ power: power(), gem: g.S.shards });
    // 결정 더미 셋 (보물 파일에 있는 자리를 그대로 셈)
    run('gems', () => { at('glove'); const b = base(); g.S.story.seen['glove:c2'] = 1; say('glove'); const keys = Object.values(window.WORLD.rooms).flatMap(r => r.ents.filter(e => e.type === 'G').map(e => `${r.id}:${e.x},${e.y}`)); out.piles = keys.length; for (const k of keys.slice(0, 3)) g.S.got[k] = true; say('glove'); return b; });
    run('geode', () => { at('glove', {}, { q: { gems: 2 }, seen: { 'glove:meet': 1, 'glove:gems': 1, 'glove:gemsok': 1 } }); const b = base(); say('glove'); g.S.perfect = { geode: true }; say('glove'); return b; });
    run('glow', () => { at('blink', {}, { q: { glow: 1 } }); const b = base(); for (const m of window.STORY.MEMS) { g.S.story.mem[m.id] = 1; } for (let i = 0; i < 6; i++) say('blink'); return b; });
    // 바람: 딸랑을 태우고 → 풍차 기둥 꼭대기에 내려서면 끝
    run('wind', () => { at('bell'); const b = base(); say('bell'); out.ride = [g.S.story.ride, !ST.here.some(h => h.id === 'bell')]; const W = window.STORY.WINDMILL; let p = null; for (let y = W.y0; y <= W.y1 && !p; y++) for (let x = W.x0; x <= W.x1; x++) if (ST.stands(window.WORLD.rooms[W.room], x, y)) { p = { x, y }; break; } H.setup; g.loadRoom(W.room, p); g.cancelTransition(); g.clearEnemies(); H.run(20); out.top = g.mode; end(); out.off = g.S.story.ride; return b; });
    // 불씨: 진짜로 던져서 화덕에 (첫물 → 추운 곳에서 두물)
    run('tea', () => { at('simmer'); const b = base(); say('simmer'); const toss = () => { const h = ST.here.find(h => h.id === 'simmer'); let n = 0; for (const d of [60, 90, 120, 150, 30]) { if (g.mode === 'talk') break; g.P.x = h.x - d - 8; if (g.P.x < 30) continue; g.P.face = 1; g.P.skillCd = 0; H.run(2); g.P.hp = 1; H.tap('skill'); n = 0; while (g.mode === 'play' && n++ < 60) H.run(1); } const m = g.mode; end(); return m; }; out.tea1 = [toss(), g.S.story.tea, g.P.hp === g.S.maxHp]; g.S.crabDead = true; const q = ST.spotOf('simmer'); g.loadRoom(q.room, { x: q.x - 4, y: q.y }); g.cancelTransition(); g.clearEnemies(); H.run(3); out.early = [toss(), g.S.story.tea]; g.loadRoom(q.room, { x: q.x - 1, y: q.y }); g.cancelTransition(); g.clearEnemies(); H.run(3); say('simmer'); say('simmer'); say('simmer'); say('simmer'); out.tea2 = [toss(), g.S.story.tea]; return b; });
    // 해시계: 부탁을 맡고 그 앞에서 달그림자
    run('dial', () => { at('moro'); const b = base(); say('moro'); H.run(20); g.P.x = ST.here.find(h => h.id === 'moro').x - 50; H.run(5); H.tap('shade'); let n = 0; while (g.mode === 'play' && n++ < 120) H.run(1); out.dialTalk = g.mode; end(); if (g.S.story.q.dial !== 2) say('moro'); return b; });
    run('under', () => { at('moro', {}, { q: { dial: 2 }, dial: 1, seen: { 'moro:meet': 1, 'moro:dial': 1, 'moro:dialok': 1 } }); const b = base(); say('moro'); for (const m of window.STORY.MEMS.slice(0, 6)) { ST.openMem(m); H.run(4); H.tap('shade'); H.run(4); H.tap('dash'); } say('moro'); return b; });
    // 별 고리 셋: 땅을 밟지 않고
    run('rings', () => { at('bell', {}, { q: { wind: 2 }, seen: { 'bell:meet': 1, 'bell:wind': 1, 'bell:owl': 1 } }); const b = base(); say('bell'); const hook = () => { g.P.hook = { h: { x: 1, y: 1 }, x: g.P.x, y: g.P.y - 60, t: 0, dir: 1 }; ST.step(1 / 120); g.P.hook = null; ST.step(1 / 120); }; g.P.onGround = false; hook(); hook(); g.P.onGround = true; ST.step(1 / 120); g.P.onGround = false; hook(); out.broke = !g.S.story.rings3; hook(); hook(); out.three = !!g.S.story.rings3; H.run(40); say('bell'); return b; });
    run('letters', () => { at('post'); const b = base(); say('post'); for (const k of ['keeper', 'boss', 'crab']) g.S.story.let[k] = 1; for (let i = 0; i < 3; i++) say('post'); return b; });
    out.want = Object.fromEntries(Object.keys(Q).map(k => [k, Q[k].gem])); return out;
  });
  const bads = Object.keys(quest.want).filter(k => { const o = quest[k]; return !o || o.q !== 2 || !o.same || o.gem < quest.want[k] || o.gem > quest.want[k] + 60; });
  check('부탁 아홉 가지를 모두 끝낼 수 있고, 보상은 결정뿐', Object.keys(quest.want).length === 9 && bads.length === 0 && quest.piles >= 3, JSON.stringify([bads, quest]));
  check('바람: 갓 위에 탔다가 풍차 꼭대기에서 내림. 불씨: 던져서 물이 끓고 체력 회복, 식기 전에는 두 번 안 됨. 해시계: 뒤집으면 말을 걸어 옴. 고리: 땅을 밟으면 처음부터', quest.ride[0] === 1 && quest.ride[1] && quest.top === 'talk' && quest.off === 0 && quest.tea1[0] === 'talk' && quest.tea1[1] === 1 && quest.tea1[2] && quest.early[1] === 1 && quest.tea2[1] === 2 && quest.dialTalk === 'talk' && quest.broke && quest.three, JSON.stringify([quest.ride, quest.top, quest.tea1, quest.early, quest.tea2, quest.dialTalk, quest.broke, quest.three]));

  // 125. 늦은 편지: 기억 버섯에서 다시 이기면 편지가 놓임
  const mail = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, all = { dash: true, claw: true, ember: true, shade: true, wardenDead: true, owlDead: true, fenDead: true, bossDead: true, crabDead: true, hartDead: true }, out = {};
    for (const [k, room] of [['boss', 'throne'], ['crab', 'ember4']]) {
      H.setup(room, 10, 16, { ...all, story: { q: { letters: 1 }, met: { post: 1 } } }); g.S.endPending = false; const e = g.echoSpot(); g.loadRoom(room, { x: e.tx, y: e.ty }); g.cancelTransition(); H.run(20); H.tap('up'); let n = 0; while (!g.echo && n++ < 120) H.run(1); H.run(20); g.P.x = g[k].x - 150; n = 0; while (!(ST.caps[0] && ST.caps[0].t > 0) && n++ < 400) { g.P.inv = 1; H.run(1); }
      const line = ST.caps[0] && ST.caps[0].text; g[k].state = 'idle'; g.defeat(g[k], k); n = 0; while (g.mode === 'play' && n++ < 900) { g.P.inv = 1; H.run(1); } out[k] = [line, g.mode, ST.talk && ST.talk.lines[0].w, g.S.story.let[k]]; n = 0; while (g.mode === 'talk' && n++ < 20) H.tap('jump');
    }
    out.again = { boss: window.STORY.TEXT.BOSS.boss.again, crab: window.STORY.TEXT.BOSS.crab.again }; return out;
  });
  check('기억 버섯에서 이기면 편지를 곁에 놓음, 다시 만난 보스는 다른 말을 함', ['boss', 'crab'].every(k => mail[k][0] === mail.again[k] && mail[k][1] === 'talk' && mail[k][2] === k && mail[k][3] === 1), JSON.stringify(mail));

  // 126. 기억: 만지면 열리고 저장됨, 달그림자를 얻으면 그늘 쪽으로 뒤집힘, 열두 개면 깜빡이 떠올림
  const memo = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, M = window.STORY.MEMS, out = {}, m = M[0], open = S => { H.setup(m.room, m.x, m.y, S); H.run(20); H.tap('up'); };
    open({}); out.open = g.mode; H.tap('shade'); out.noFlip = ST.scene.side === 0; H.run(5); H.tap('jump'); H.tap('jump'); out.closed = g.mode; out.one = g.S.story.mem[m.id]; out.saved = g.loadSave().story.mem[m.id]; out.ground = g.P.onGround;
    open({ shade: true }); H.run(5); H.tap('shade'); out.side = ST.scene.side; out.three = g.S.story.mem[m.id]; H.tap('left'); out.back = ST.scene.side; H.tap('dash'); out.skip = g.mode; out.shadeUsed = g.P.shadeT;
    out.pics = M.filter(m => !ST.PIC[m.id] || m.light.length !== 2 || m.shade.length !== 2).map(m => m.id);
    const q = window.STORY.SPOTS.blink[1]; H.setup('start', q.x - 1, 19, { story: { met: { blink: 1 }, q: { glow: 1 }, seen: { 'blink:meet': 1, 'blink:m4': 1, 'blink:m8': 1 }, mem: Object.fromEntries(M.map(m => [m.id, 1])) } }); out.m12 = ST.nextNode('blink').id; return out;
  });
  check('기억 자국: 만지면 열리고 저장, 달그림자가 있어야 그늘 쪽, 열둘이면 마지막 이야기', memo.open === 'scene' && memo.noFlip && memo.closed === 'play' && memo.one === 1 && memo.saved === 1 && memo.side === 1 && memo.three === 3 && memo.back === 0 && memo.skip === 'play' && memo.shadeUsed <= 0 && memo.pics.length === 0 && memo.m12 === 'm12', JSON.stringify(memo));

  // 127. 도입: 타이틀에서 새로 시작할 때만, 15초 안, 건너뛸 수 있음. 예전 저장은 그대로 이어짐
  const intro = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, out = {}, title = () => { g.cancelTransition(); H.reset(); g.mode = 'title'; g.frames(2); };
    localStorage.removeItem('sporewood-save-v1'); title(); H.tap('jump'); g.frames(40); out.mode = g.mode; out.kind = ST.scene && ST.scene.kind; let n = 0; while (g.mode === 'scene' && n++ < 3000) g.frames(1); out.sec = n / 60; out.after = [g.mode, g.room.id, g.S.time];
    localStorage.removeItem('sporewood-save-v1'); title(); H.tap('jump'); g.frames(40); H.tap('dash'); out.skip = g.mode;
    title(); H.tap('jump'); g.frames(60); out.cont = g.mode;   // 이어하기
    const old = g.newSave(); delete old.story; old.time = 300; old.bossDead = true; old.shards = 7; localStorage.setItem('sporewood-save-v1', JSON.stringify(old)); title(); H.tap('jump'); g.frames(60); out.old = [g.mode, g.S.shards, g.S.bossDead]; const q = ST.spotOf('blink'); g.loadRoom(q.room, { x: q.x - 1, y: q.y }); g.cancelTransition(); g.clearEnemies(); H.run(5); H.tap('up'); out.oldTalk = g.mode;
    H.setup('start', 6, 19); H.run(5); out.direct = g.mode; return out;
  });
  check('도입: 새로 시작할 때 15초 안에 끝나고 건너뛸 수 있음, 이어하기에는 안 나옴', intro.mode === 'scene' && intro.kind === 'intro' && intro.sec > 8 && intro.sec <= 15 && intro.after[0] === 'play' && intro.after[1] === 'start' && intro.after[2] < 0.05 && intro.skip === 'play' && intro.cont === 'play' && intro.direct === 'play', JSON.stringify(intro));
  check('이야기 칸이 없는 예전 저장도 그대로 읽히고 말을 걸 수 있음', intro.old[0] === 'play' && intro.old[1] === 7 && intro.old[2] === true && intro.oldTalk === 'talk', JSON.stringify([intro.old, intro.oldTalk]));

  // 128. 보스의 한마디: 여섯 보스 모두 나타날 때와 잠들 때 자막이 나옴. 싸움을 멈추지 않음
  const lines = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, B = window.STORY.TEXT.BOSS, out = {}, J = { warden: ['mine4', 'wardenDead'], owl: ['belfry', 'owlDead'], keeper: ['fen3', 'fenDead'], boss: ['throne', 'bossDead'], crab: ['ember4', 'crabDead'], hart: ['frost4', 'hartDead'] };
    const room = k => { for (const r of Object.values(window.WORLD.rooms)) { g.cancelTransition(); try { H.setup(r.id, 3, 3, { noEnemies: true }); } catch (e) { continue; } if (g[k]) return r.id; } };
    for (const k in J) {
      const r = room(k); H.setup(r, 10, 16, { dash: true, claw: true }); let n = 0; const b = g[k]; let come = null, die = null; g.P.x = b.x - 120; g.P.y = b.y; while (n++ < 900 && !come) { g.P.inv = 1; g.P.hp = 5; g.frames(1); if (ST.caps[0] && ST.caps[0].t > 0) come = ST.caps[0].text; if (g.mode !== 'play') break; if (n % 60 === 0) g.P.x += (b.x > g.P.x ? 1 : -1) * 48; }
      if (g[k]) { g[k].state = 'idle'; g.defeat(g[k], k); n = 0; while (n++ < 300 && !die) { g.frames(1); const c = ST.caps[0]; if (c && c.t > 0 && c.text !== come) die = c.text; } }
      out[k] = [r, come === B[k].come, die === B[k].die, come, die];
    }
    return out;
  });
  check('여섯 보스: 나타날 때·잠들 때 한마디', Object.values(lines).every(v => v[1] && v[2]), JSON.stringify(lines));

  // 129. 엔딩: 만난 이들의 뒷이야기, 기억을 다 모았으면 마중 장면이 더해지고, 결과 화면으로 돌아옴. 아무도 안 만났으면 예전 그대로
  const epi = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, M = window.STORY.MEMS, out = {}, all = { bossDead: true, wardenDead: true, owlDead: true, fenDead: true, crabDead: true, hartDead: true };
    const go = story => { H.setup('frost3', 6, 41, { ...all, ...(story ? { story } : {}) }); g.startEnding(); g.frames(90); H.tap('jump'); g.frames(4); const cards = ST.scene ? ST.scene.cards.map(c => c.who || (c.dawn != null ? 'dawn' : 'seat')) : null, m = g.mode; let n = 0; while (g.mode === 'scene' && n++ < 200) { g.render(n); g.frames(18); H.tap('jump'); } g.frames(80); return { m, cards, back: g.mode, res: g.endT > 18, once: !ST.scene, dawn: !!g.S.story.dawn }; };
    out.none = go(null); out.some = go({ met: { blink: 1, moro: 1 }, mem: { hat: 1 } }); out.full = go({ met: Object.fromEntries(Object.keys(window.STORY.TEXT.WHO).map(k => [k, 1])), mem: Object.fromEntries(M.map(m => [m.id, 1])), q: { glow: 2 } });
    H.tap('jump'); out.play = g.mode; H.setup('start', 10, 19, { ...all, story: { met: {}, mem: {} } }); return out;
  });
  check('엔딩: 만난 이마다 뒷이야기 한 장, 기억을 다 모으면 마중 네 장, 그 뒤 결과 화면', epi.some.m === 'scene' && epi.some.cards.join() === 'blink,moro,seat' && epi.some.back === 'ending' && epi.some.once && !epi.some.dawn && epi.full.cards.length === 10 && epi.full.cards.slice(6).every(c => c === 'dawn') && epi.full.dawn && epi.full.back === 'ending' && epi.play === 'play', JSON.stringify(epi));
  check('아무도 만나지 않았으면 엔딩은 예전 그대로', epi.none.m === 'ending' && !epi.none.cards && epi.none.back === 'ending', JSON.stringify(epi.none));

  // 130. 기록장: 멈춤 메뉴와 N 키로 열리고, 인물·부탁·기억을 보며, 연 곳으로 돌아감
  const book = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, out = {}, S = { shade: true, story: { met: { blink: 1, post: 1 }, q: { glow: 1, gems: 2 }, mem: { promise: 1, spring: 3 } } };
    H.setup('start', 6, 19, S); H.tap('pause'); for (let i = g.PAUSE_OPTS ? g.PAUSE_OPTS.findIndex(o => o[0] === 'journal') : 2; i > 0; i--) H.tap('down'); H.tap('confirm'); out.pause = g.mode; g.render(1); H.tap('right'); out.tab = ST.journal.tab; g.render(2); H.tap('down'); g.render(2); out.sel = ST.journal.sel[1]; H.tap('right'); g.render(3); H.tap('confirm'); out.view = [g.mode, ST.scene && ST.scene.m.id]; H.run(3); H.tap('shade'); out.flip = g.S.story.mem.promise; H.tap('dash'); out.back = g.mode; H.tap('down'); H.tap('jump'); out.locked = g.mode; H.tap('pause'); out.toPause = g.mode; H.tap('pause');
    const key = t => window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyN', bubbles: true })); H.run(3); key('keydown'); g.frames(1); key('keyup'); out.n = g.mode; key('keydown'); g.frames(1); key('keyup'); out.off = g.mode;
    H.setup('start', 6, 19); H.tap('pause'); ST.openJournal(); for (const t of [0, 1, 2]) { ST.journal.tab = t; g.render(5); } out.empty = true; return out;
  });
  check('기록장: 멈춤 메뉴·N 키로 열림, 탭 넘기기, 기억 다시 보기와 뒤집기, 연 곳으로 돌아감', book.pause === 'journal' && book.tab === 1 && book.sel === 1 && book.view[0] === 'scene' && book.view[1] === 'promise' && book.flip === 3 && book.back === 'journal' && book.locked === 'journal' && book.toPause === 'pause' && book.n === 'journal' && book.off === 'play' && book.empty, JSON.stringify(book));

  // 131. 글: 모두 글상자 안에 들어가고(세 줄까지), 고르는 말은 단추 안, 자막은 두 줄까지. 빈 글 없음
  const words = await page.evaluate(() => {
    const D = window.STORY.TEXT, c = document.createElement('canvas').getContext('2d'), F = '"Gowun Dodum", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', K = '"Song Myung", "Noto Serif KR", "AppleMyungjo", "Batang", serif', bad = [];
    const rows = (s, font, w) => { c.font = font; let n = 1, cur = ''; for (const v of s.split(' ')) { const t = cur ? cur + ' ' + v : v; if (c.measureText(t).width > w && cur) { n++; cur = v; } else cur = t; if (c.measureText(cur).width > w) n = 99; } return n; }, fit = (s, font, w, max, at) => { if (typeof s !== 'string' || !s.trim() || rows(s, font, w) > max) bad.push([at, s]); };
    let n = 0; const talk = (s, at) => { n++; fit(s, `23px ${F}`, 660, 3, at); };
    for (const [id, w] of Object.entries(D.WHO)) { for (const t of w.talk) { t.say.forEach(s => talk(s, id + ':' + t.id)); (t.ask || []).forEach(s => fit(s, `20px ${F}`, 280, 1, 'ask')); (t.re || []).flat().forEach(s => talk(s, id + ':re')); if (t.ask && t.ask.length !== t.re.length) bad.push(['고른 말과 대답 수', id, t.id]); } for (const k of [1, 2, 3, 4]) { if (!(w.idle[k] || []).length) bad.push(['할 말 없음', id, k]); w.idle[k].flat().forEach(s => talk(s, id + ':idle')); } for (const k of ['hi', 'hit']) fit(w[k], `16px ${F}`, 300, 1, k); fit(w.want, `18px ${F}`, 488, 3, id); fit(w.after, `18px ${F}`, 488, 3, id); }
    D.TEA.flat().concat(D.WINDTOP).forEach(s => talk(s, 'tea')); for (const l of Object.values(D.LETTERS)) l.say.forEach(s => fit(s, `25px ${K}`, 660, 3, l.to));
    for (const m of D.MEMS) for (const s of [...m.light, ...m.shade]) fit(s, `24px ${K}`, 860, 1, m.id); for (const b of Object.values(D.BOSS)) for (const s of [b.come, b.die, b.again]) fit(s, `23px ${K}`, 520, 2, 'boss'); for (const s of [...D.RIDE, ...Object.values(D.STAGE)]) fit(s, `23px ${K}`, 520, 2, 'cap');
    for (const s of [...D.INTRO.map(v => v[1]), ...D.DAWN, D.NOTYET, ...Object.values(D.EPILOGUE).flatMap(e => [e.yes, e.no])]) fit(s, `28px ${K}`, 800, 2, 'epi'); for (const q of Object.values(D.QUESTS)) { fit(q.desc, `18px ${F}`, 488, 4, q.name); fit(q.done, `18px ${F}`, 488, 3, q.name); }
    return { bad, n, over: D.INTRO.length * 3.5 };
  });
  check('모든 대사와 글이 자리에 들어감', words.bad.length === 0 && words.n > 150, JSON.stringify(words));

  // 132. 그리기는 상태를 바꾸지 않음: 인물·정표·기억 그림·기록장·뒷이야기
  const pure = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, bad = [], snap = () => JSON.stringify([g.S, g.P.x, g.P.y, g.P.vx, g.P.face, g.mode, ST.talk && [ST.talk.i, ST.talk.n, ST.talk.sel], ST.scene && [ST.scene.t, ST.scene.i, ST.scene.side], ST.journal && [ST.journal.tab, ST.journal.sel]]);
    const look = (name, n = 4) => { g.render(1); const a = snap(); for (let i = 0; i < n; i++) try { g.render(2 + i * 1.7); } catch (e) { bad.push(name + ' ' + e.message); } if (snap() !== a) bad.push(name + '이(가) 상태를 바꿈'); };
    const story = { met: Object.fromEntries(Object.keys(window.STORY.TEXT.WHO).map(k => [k, 1])), q: Object.fromEntries(Object.keys(window.STORY.TEXT.QUESTS).map(k => [k, 2])), mem: Object.fromEntries(window.STORY.MEMS.map((m, i) => [m.id, i % 2 ? 3 : 1])), tea: 2, dial: 1, dawn: 1 }, all = { shade: true, bossDead: true, wardenDead: true, owlDead: true, fenDead: true, crabDead: true, hartDead: true };
    H.setup('start', 8, 19, { ...all, story }); H.run(5); look('마지막 장 입구'); for (const id in story.met) { ST.start(id); g.frames(20); look(id); H.tap('dash'); H.tap('dash'); let k = 0; while (g.mode !== 'play' && k++ < 9) H.tap('jump'); }
    for (const m of window.STORY.MEMS) for (const s of [0, 1]) { ST.openMem(m); ST.scene.side = s; ST.scene.t = 3; look(m.id + s, 2); H.tap('dash'); }
    for (const t of [0, 1, 2]) { ST.openJournal('play'); ST.journal.tab = t; look('기록장' + t); H.tap('pause'); }
    ST.intro(); for (let i = 0; i < 4; i++) { ST.scene.i = i; look('도입' + i, 2); } H.tap('dash'); g.startEnding(); ST.startEpilogue(); for (let i = 0; i < ST.scene.cards.length; i++) { ST.scene.i = i; ST.scene.t = 2; look('뒷이야기' + i, 2); } H.tap('dash'); g.mode = 'play';
    return bad;
  });
  check('이야기 그림은 게임 상태를 바꾸지 않고 오류가 없음', pure.length === 0, JSON.stringify(pure));
