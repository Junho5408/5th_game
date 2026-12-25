  // 200. 이슬 베기: 칼을 쉬면 맺히고, 누르고 있는 이어 베기는 예전 그대로
  const dew200 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, DEW = { get grow() { return { kept: { 'mine3:26,6': 1 } }; } };
    const holdCount = o => { H.setup('mine1', 20, 19, { ...o }); P.face = 1; let n = 0, was = 0, arts = 0; g.press('attack'); for (let i = 0; i < 180; i++) { g.frames(1); if (P.atkT > was) { n++; if (P.art) arts++; } was = P.atkT; } H.reset(); return [n, arts]; };
    out.hold = [holdCount({}), holdCount(DEW)];
    const foe = (o, wait, type = 'K') => { H.setup('mine1', 20, 19, { ...o, noEnemies: false }); const e = g.enemies.find(e => e.type === type) || g.enemies[0]; g.enemies.splice(0, g.enemies.length, e); e.hp = 40; g.frames(wait); P.inv = 9; e.x = P.x + 34; e.y = P.y + P.h - e.h; e.face = e.dir = 1; e.vx = 0; P.face = 1; g.press('attack'); g.frames(10); H.reset(); return [40 - e.hp, P.art]; };
    out.hit = [foe({}, 150)[0], foe(DEW, 150)[0], foe(DEW, 20)[0], foe({ grow: { kept: { 'mine3:26,6': 1 }, shop: { dewUp: 1 } } }, 62)[0]];
    // 날아오던 것을 씻어 냄
    H.setup('mine1', 20, 19, DEW); g.frames(150); g.projs.push({ x: P.x + 60, y: P.y + 4, w: 10, h: 10, vx: 0, vy: 0, g: 0, life: 5, kind: 'spore', color: '#fff' }); P.face = 1; g.press('attack'); g.frames(8); H.reset(); out.wash = g.projs.filter(q => q.life > 0).length;
    // 봉오리: 이슬로만 열림
    const bud = (o, wait) => { H.setup('fen3', 25, 7, o); g.frames(wait); P.face = 1; g.press('attack'); g.frames(8); H.reset(); H.hold('right'); g.frames(50); H.reset(); return !!g.S.got['fen3:27,7']; }; out.bud = [bud({}, 150), bud(DEW, 5), bud(DEW, 150)];
    return out;
  });
  check('누르고 있으면 이어서 공격하는 것은 이슬 베기를 익혀도 그대로 (횟수 같음, 맺히지 않음)', dew200.hold[0][0] >= 6 && dew200.hold[0][0] === dew200.hold[1][0] && dew200.hold[0][1] === 0 && dew200.hold[1][1] <= 1, JSON.stringify(dew200.hold));
  check('이슬 베기: 쉬었다 베면 두 배, 덜 쉬면 보통, 새벽 한 병이면 더 빨리', dew200.hit.join() === '1,2,1,2', JSON.stringify(dew200.hit));
  check('이슬 베기: 날아오는 것을 씻어 내고, 이슬 봉오리는 이슬로만 열림', dew200.wash === 0 && dew200.bud.join() === 'false,false,true', JSON.stringify(dew200));

  // 201. 스침 베기: 대시 중 공격. 방패 앞을 뚫고 지나감
  const skim201 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, SK = { dash: true, get grow() { return { kept: { 'ember5:57,10': 1 } }; } };
    const run = o => { H.setup('mine1', 20, 19, { ...o, noEnemies: false }); const e = g.enemies.find(e => e.type === 'K'); if (!e) return 'no K'; g.enemies.splice(0, g.enemies.length, e); e.hp = 40; e.x = P.x + 60; e.y = P.y + P.h - e.h; e.dir = e.face = -1; e.vx = 0; P.face = 1; P.hp = 5; const x0 = P.x; g.press('dash'); g.frames(2); g.press('attack'); let art = null; for (let i = 0; i < 16; i++) { e.dir = e.face = -1; g.frames(1); art ||= P.art; } H.reset(); return [40 - e.hp, art, P.hp, Math.round(P.x - x0) > 60]; };
    out.k = [run({ dash: true }), run(SK)];
    const bud = o => { H.setup('kiln5', 51.5, 13, o); P.face = 1; g.press('dash'); g.frames(2); g.press('attack'); g.frames(14); H.reset(); return !!(g.S.grow.open || {})['kiln5:53,13']; }; out.bud = [bud({ dash: true }), bud(SK)];
    // 구르는 수호자를 멈춰 세움
    const roll = o => { H.setup('mine4', 6, 19, { ...o, claw: false }); H.hold('right'); for (let i = 0; i < 400 && (!g.warden || g.warden.state === 'sleep'); i++) g.frames(1); H.reset(); for (let i = 0; i < 600 && g.warden.state === 'wake'; i++) g.frames(1); const w = g.warden; w.state = 'roll'; w.t = 3; w.vx = 0; P.inv = 9; P.x = w.x - 60; P.y = w.y + w.h - P.h; P.face = 1; g.press('dash'); g.frames(2); g.press('attack'); g.frames(8); H.reset(); return w.state; }; out.roll = [roll({ dash: true }), roll(SK)];
    return out;
  });
  check('스침 베기: 방패를 앞에서 뚫고 다치지 않고 지나감. 익히기 전에는 막힘', skim201.k[0][0] === 0 && skim201.k[1][0] >= 1 && skim201.k[1][1] === 'skim' && skim201.k[1][2] === 5 && skim201.k[1][3], JSON.stringify(skim201));
  check('스침 봉오리는 스침으로만 끊어지고, 구르는 수호자는 스침에 멈춤', skim201.bud.join() === 'false,true' && skim201.roll[0] === 'roll' && skim201.roll[1] === 'uncurl', JSON.stringify(skim201));

  // 202. 소인의 좌판: 결정의 벌이와 쓸 곳이 맞고, 사는 규칙이 지켜짐
  const shop202 = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, GR = window.GROWTH, out = {}, S = o => Object.assign(g.newSave(), { shards: 9999, grow: {} }, o);
    const piles = Object.values(W.rooms).reduce((n, r) => n + r.ents.filter(e => e.type === 'G' && !GR.RELICS[`${r.id}:${e.x},${e.y}`]).length, 0) * 60, quests = Object.values(window.STORY.TEXT.QUESTS).reduce((n, q) => n + (q.gem || q.reward || 0), 0);
    out.cost = 100 + GR.GOODS.filter(v => v.id !== 'blade').reduce((n, v) => n + v.cost, 0) + GR.BLADE[2] + GR.BLADE[3]; out.piles = piles; out.quests = quests;
    const i = id => GR.GOODS.findIndex(v => v.id === id), st = (s, id) => GR.shopState(s)[i(id)].state, all = Object.fromEntries(GR.LIST.map(r => [r.key, 1]));
    let s = S({ nail: 0 }); out.blade = [st(s, 'blade')]; s.nail = 1; out.blade.push(st(s, 'blade'), GR.shopTake(s, i('blade')), s.nail, st(s, 'blade')); s.grow.kept = all; out.blade.push(st(s, 'blade'), GR.shopTake(s, i('blade')), s.nail, st(s, 'blade'), s.shards);
    s = S({}); out.lock = [st(s, 'dewUp'), st(s, 'skimUp'), st(s, 'spring')]; s.grow.kept = all; out.lock.push(st(s, 'dewUp'), st(s, 'skimUp'), st(s, 'spring')); s.shards = 10; out.short = [st(s, 'reach'), GR.shopTake(s, i('reach')), s.shards];
    s = S({}); out.wear = [GR.shopTake(s, i('red')), s.grow.scarf, GR.shopTake(s, i('blue')), s.grow.scarf, GR.shopTake(s, i('red')), s.grow.scarf, GR.shopTake(s, i('red')), s.grow.scarf, s.shards];
    // 화면에서: 키보드로 고르고 받고 닫음, 누르기로 받음, 칸·문양·목도리가 실제로 먹음
    H.setup('start', 6, 19, { shards: 1000 }); g.GR.open('shop'); g.frames(15); out.mode = [g.mode]; const cap = g.slotCap(); for (let k = 0; k < 4; k++) H.tap('right'); out.sel = GR.GOODS[g.GR.win.sel].id; H.tap('jump'); out.cap = [cap, g.slotCap(), g.S.shards]; H.tap('jump'); out.again = g.S.shards;
    g.render(50); const z = g.clickZones, tap = k => z[k] && (z[k].act || z[k].fn || z[k][4])(); out.zones = z.length; g.GR.act(i('u1')); g.GR.act(i('pink')); out.own = [g.S.owned.includes('u1'), g.WB.scarf(), g.S.shards]; H.tap('dash'); out.mode.push(g.mode);
    const back = g.migrate(JSON.parse(JSON.stringify(g.S))); out.back = [back.grow.shop.slot, back.grow.scarf];
    return out;
  });
  check('좌판의 값을 모두 더하면 한 번 다 모았을 때 버는 결정의 80~100%쯤', (() => { const inc = shop202.piles + shop202.quests + 233 + 1174 + 160 + 270;   // 더미 + 부탁 + 보스 + 적 한 바퀴 + 회랑 + 다치지 않고 이기기
    return shop202.cost / inc > 0.78 && shop202.cost / inc <= 1; })(), JSON.stringify([shop202.cost, shop202.piles, shop202.quests]));
  check('칼 벼리기: 첫 번은 휴식처, 다음은 결정, 마지막은 별무늬 쇳조각까지', shop202.blade.join() === 'locked,ready,bought,2,locked,ready,bought,3,sold,' + (9999 - 260 - 520), JSON.stringify(shop202.blade));
  check('좌판: 잠긴 것·모자란 것은 살 수 없고, 꾸밈은 두르고 풀 수 있음', shop202.lock.join() === 'locked,locked,locked,ready,ready,ready' && shop202.short.join() === 'short,,10' && shop202.wear.join() === 'bought,red,bought,blue,worn,red,worn,,9799', JSON.stringify(shop202));
  check('좌판을 키보드로 쓰고, 산 것이 바로 먹고 저장됨', shop202.mode.join() === 'shop,play' && shop202.sel === 'slot' && shop202.cap.join() === '3,4,580' && shop202.again === 580 && shop202.zones >= 14 && shop202.own.join() === 'true,#ff9fc0,260' && shop202.back.join() === '1,pink', JSON.stringify(shop202));

  // 203. 좌판·새 여정·모은 것 그림: 오류 없고, 글이 화면 밖으로 나가지 않음 (한국어·영어)
  const draw203 = await page.evaluate(() => {
    const g = window.__game, GR = window.GROWTH, out = { over: [], n: 0 }, pr = CanvasRenderingContext2D.prototype, fill = pr.fillText; let T = 60;
    pr.fillText = function (s, x, y, mw) { const m = this.getTransform(), k = this.canvas.width / 960; if (this.canvas === g.canvas) { out.n++; const w = Math.min(mw || 1e9, this.measureText(s).width), a = this.textAlign, l = m.a / k * (x - (a === 'center' ? w / 2 : a === 'right' ? w : 0)) + m.e / k, r = l + w * m.a / k, b = m.d / k * y + m.f / k; if (l < -1 || r > 961 || b > 541) out.over.push([g.mode, s]); } return fill.apply(this, arguments); };
    try {
      for (const L of ['ko', 'en']) { g.L10N.set(L); for (const [grow, shards] of [[{}, 0], [{ kept: Object.fromEntries(GR.LIST.map(r => [r.key, 1])), cycle: 1, shop: { slot: 1, u1: 1, red: 1 }, scarf: 'red' }, 9999]]) {
        H.setup('start', 6, 19, { shards, grow, ended: true, nail: 2 }); const before = JSON.stringify(g.S); g.GR.open('shop'); g.S.grow.seen = grow.seen; g.frames(15); for (let i = 0; i < GR.GOODS.length; i++) { g.GR.win.sel = i; g.render(T += 0.2); } g.GR.close(); g.GR.open('cycle'); g.frames(15); g.render(T += 0.2); g.GR.close();
        g.ST.openJournal(); g.ST.journal.tab = 3; for (let i = 0; i < 16; i++) { g.ST.journal.sel[3] = i; g.render(T += 0.2); } g.ST.journal.tab = 0; g.mode = 'play'; out.same = (out.same ?? true) && JSON.parse(before).shards === g.S.shards;
      } }
    } finally { pr.fillText = fill; g.L10N.set('ko'); }
    return out;
  });
  check('좌판·새 여정·모은 것 화면: 글이 넘치지 않음 (한국어·영어)', draw203.over.length === 0 && draw203.n > 300 && draw203.same, JSON.stringify(draw203.over.slice(0, 5)) + draw203.n);

  // 204. 모은 것: 원래 있던 결정 더미 자리에 놓이고, 조각 넷은 문양이 됨. 예전 저장에서 이미 주운 자리는 가진 것으로 셈
  const rel204 = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, GR = window.GROWTH, out = {};
    out.place = GR.LIST.filter(r => { const [id, p] = r.key.split(':'), [x, y] = p.split(','); return !(W.rooms[id] && W.rooms[id].ents.some(e => e.type === 'G' && e.x === +x && e.y === +y)); }).map(r => r.key);
    out.names = new Set(GR.LIST.map(r => r.name + r.desc)).size; H.setup('start', 6, 19); const s0 = g.S.shards; out.pieces = [];
    for (const r of GR.LIST.filter(r => r.kind === 'piece')) { g.S.got[r.key] = true; g.GR.take({ type: 'G', key: r.key }); out.pieces.push(g.S.owned.includes('u3')); } out.shards = g.S.shards - s0;
    const old = g.newSave(); delete old.grow; old.got = { 'mine3:26,6': true, 'cave2:5,19': true, 'hall:6,5': true }; localStorage.setItem(g.PF.slotKey(), JSON.stringify(old)); const m = g.loadSave(); localStorage.removeItem(g.PF.slotKey()); out.old = [GR.count(m), GR.own(m, 'dew'), typeof m.grow];
    H.setup('cave2', 6, 19); H.hold('left'); g.frames(60); H.reset(); out.pick = [!!g.S.got['cave2:5,19'], g.S.shards];
    g.ST.openJournal(); g.frames(20); for (let i = 0; i < 40 && g.ST.journal.tab !== 3; i++) H.tap('right'); out.tab = [g.ST.journal.tab, g.GR.relics.n]; const a = g.ST.journal.sel[3]; H.tap('right'); H.tap('down'); out.move = [a, g.ST.journal.sel[3]]; g.ST.journal.tab = 0; H.tap('pause'); out.mode = g.mode; return out;
  });
  check('모은 것 16개는 모두 원래 결정 더미 자리에 있고 이름·이야기가 다름', rel204.place.length === 0 && rel204.names >= 14, JSON.stringify(rel204));
  check('부적 조각 넷이 모이면 문양 하나, 주우면 결정 대신 기록장에', rel204.pieces.join() === 'false,false,false,true' && rel204.shards === 0 && rel204.pick.join() === 'true,0' && rel204.tab.join() === '3,16' && rel204.move[1] === rel204.move[0] + 9 && rel204.mode === 'pause', JSON.stringify(rel204));
  check('성장 자료가 없던 예전 저장도 읽히고, 이미 주운 자리는 가진 것으로', rel204.old.join() === '3,true,object', JSON.stringify(rel204.old));

  // 205. 보스 균형: 보통 공격력에서 버티고, 가장 센 칼이어도 60% 밑으로 줄지 않음. 큰 일격은 두 칸('편하게'는 한 칸), 분노 직후에는 2단계 기술부터
  const bal205 = await page.evaluate(() => {
    const g = window.__game, GR = g.GR, NOM = window.GROWTH.NOM, out = { ratio: {}, open: {}, heavy: [] };
    for (const k in NOM) out.ratio[k] = [1, 2, 3, 4, 5, 6, 8].map(d => +(NOM[k] / GR.scale(k, d)).toFixed(2));
    for (const [k, r, x, y, o] of [['warden', 'mine4', 6, 19, {}], ['owl', 'belfry', 9, 19, { claw: true }], ['boss', 'throne', 5, 19, { djump: true }], ['crab', 'ember4', 5, 19, { ember: true }], ['hart', 'frost4', 5, 19, { glide: true }]]) { H.setup(r, x, y, { claw: k !== 'warden', dash: true, ...o }); const b = g[k]; if (!b) { out.open[k] = 'none'; continue; } g.enrage(b, k); out.open[k] = b.seq.join(' '); }
    for (const d of ['보통', '편하게']) { g.setDifficulty(d); H.setup('throne', 12, 19, { djump: true, claw: true, dash: true, maxHp: 5 }); const b = g.boss, P = g.P; b.state = 'charge'; b.t = 1; b.vx = 0; P.hp = 5; P.inv = 0; P.x = b.x + b.w / 2; P.y = b.y + b.h - P.h; g.frames(2); out.heavy.push(5 - P.hp); H.setup('throne', 12, 19, { djump: true, claw: true, dash: true, maxHp: 5 }); g.boss.state = 'idle'; g.boss.t = 9; P.hp = 5; P.inv = 0; P.x = g.boss.x + 40; P.y = g.boss.y + g.boss.h - P.h; g.frames(2); out.heavy.push(5 - P.hp); }
    g.setDifficulty('보통'); return out;
  });
  check('센 칼이어도 보스 처치 시간이 보통의 60% 밑으로 줄지 않고, 약한 칼도 너무 오래 걸리지 않음', Object.values(bal205.ratio).every(r => Math.min(...r) >= 0.6 && Math.max(...r) <= 2.05 && r.every((v, i) => !i || v <= r[i - 1])), JSON.stringify(bal205.ratio));
  check('큰 일격은 두 칸, 보통 부딪힘은 한 칸, 편하게에서는 모두 한 칸', bal205.heavy.join() === '2,1,1,1', JSON.stringify(bal205.heavy));
  check('분노한 다음에는 2단계에만 있는 기술부터', Object.values(bal205.open).every(v => v.length > 3 && v !== 'none'), JSON.stringify(bal205.open));

  // 206. 피하지 않고 붙어 베기만 하는 봇의 처치 시간 (수호자·화로지기)
  const tank206 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {};
    for (const [k, room, x, y, o] of [['warden', 'mine4', 5, 19, { nail: 1 }], ['crab', 'ember4', 5, 19, { nail: 2, djump: true, ember: true, glide: true }]]) { const res = [];
      for (let rep = 0; rep < 3; rep++) {
        H.setup(room, x, y, { dash: true, claw: true, maxHp: 9, ...o }); P.hp = 9; H.hold('right'); let i = 0; while (i++ < 400 && g[k].state === 'sleep') g.frames(1); H.reset(); i = 0; while (i++ < 900 && g[k].state === 'wake') g.frames(1); let f = 0;
        for (; f < 60 * 150; f++) { const b = g[k]; if (!b || b.state === 'dead') break; const dx = b.x + b.w / 2 - P.x - 8, dy = b.y + b.h / 2 - P.y - 14; g.held.left = g.held.right = false; if (Math.abs(dx) > b.w / 2 + 26 || Math.abs(dx) > 4 && f % 3 === 0) g.held[dx > 0 ? 'right' : 'left'] = true; g.held.up = dy < -50 && Math.abs(dx) < 70; if (f % 22 === 0) { g.release('attack'); g.press('attack'); } if (f % 22 === 2) g.release('attack'); if (dy < -60 && P.onGround && f % 30 === 0) g.press('jump'); if (f % 30 === 20) g.release('jump'); g.frames(1); P.hp = 9; }
        res.push(f / 60);
      } H.reset(); out[k] = Math.round(res.reduce((a, b) => a + b) / 3); }
    g.cancelTransition(); return out;
  });
  check('붙어 베기만 해서는 보스가 금방 끝나지 않음 (수호자 25~35초, 화로지기 55~70초 언저리)', tank206.warden >= 21 && tank206.warden <= 42 && tank206.crab >= 50 && tank206.crab <= 80, JSON.stringify(tank206));

  // 207. 새 여정: 엔딩을 본 저장에서만, 가져가는 것과 두고 가는 것, 달라진 적·연속기·이야기
  const cyc207 = await page.evaluate(() => {
    const g = window.__game, GR = window.GROWTH, out = {}, has = () => g.PAUSE_OPTS.some(o => o[0] === 'cycle');
    H.setup('start', 6, 19); out.menu = [has()]; Object.assign(g.S, { ended: true, hartDead: true, bossDead: true, dash: true, claw: true, djump: true, ember: true, nail: 3, maxHp: 8, owned: ['1', '3', 'u1'], equipped: ['1', '3'], shards: 901, got: { 'mine3:26,6': true, 'cave2:5,19': true, 'hall:6,5': true, 'cave:3,3': true }, grow: { shop: { slot: 1, red: 1 }, scarf: 'red' }, story: { met: { post: 1 }, seen: { 'post:meet': 1 }, q: {} } }); g.frames(2); out.menu.push(has());
    g.GR.open('cycle', 'play'); g.frames(15); out.sel = g.GR.win.sel; H.tap('jump'); out.no = [g.mode, !!g.S.ended]; g.GR.open('cycle', 'play'); g.frames(15); H.tap('right'); H.tap('jump'); g.frames(120); const S = g.S; out.scene = g.mode;
    out.keep = [S.grow.cycle, S.nail, S.owned.join(''), S.dash, S.claw, S.shards, GR.count(S), GR.own(S, 'dew'), S.grow.shop.slot, S.grow.scarf]; out.leave = [S.djump, S.ember, S.ended, S.bossDead, S.maxHp, Object.keys(S.got).length]; H.tap('dash'); H.tap('pause'); g.mode = 'play'; g.frames(2); out.menu.push(has()); const raw = JSON.stringify(g.S); out.save = g.migrate(JSON.parse(raw)).grow.cycle;
    const count = c => { let n = 0, t = ''; for (const id of ['mine1', 'cave', 'ember1', 'frost1']) { H.setup(id, 3, 5, { noEnemies: false, ...(c ? { grow: { cycle: 1 } } : {}) }); n += g.enemies.length; t += g.enemies.map(e => e.type).join(''); } return [n, t]; }; const a = count(0), b = count(1); out.foes = [a, b];
    H.setup('start', 6, 19, { grow: { cycle: 1 } }); out.say = [g.ST.nextNode('blink').id, g.GR.bossLine('boss') !== null]; H.setup('start', 6, 19); out.say.push(g.ST.nextNode('blink').id, g.GR.bossLine('boss'));
    return out;
  });
  check('새 여정은 엔딩을 본 뒤에만 멈춤 창에 나오고, 처음에는 ‘아직’이 골라져 있음', cyc207.menu.join() === 'false,true,false' && cyc207.sel === 0 && cyc207.no.join() === 'play,true', JSON.stringify(cyc207));
  check('새 여정: 칼·문양·모은 것·소포·날개·발톱은 가져가고, 나머지 기술과 진행은 처음부터', cyc207.keep.join() === '1,3,13u1,true,true,450,3,true,1,red' && !cyc207.leave[0] && !cyc207.leave[1] && !cyc207.leave[2] && !cyc207.leave[3] && cyc207.leave[4] === 5 && cyc207.leave[5] === 0 && cyc207.save === 1 && cyc207.scene === 'scene', JSON.stringify(cyc207));
  check('새 여정: 적의 자리와 이야기의 첫마디가 달라짐', cyc207.foes[1][0] >= cyc207.foes[0][0] && cyc207.foes[0][1] !== cyc207.foes[1][1] && cyc207.say.join() === 'cyc,true,meet,', JSON.stringify(cyc207));

  // 208. 새 여정의 연속기: 보스 여섯이 모두 끝까지 싸울 수 있고 멈추지 않음
  const fight208 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {};
    for (const [k, r, x, y, d] of [['warden', 'mine4', 5, 19], ['owl', 'belfry', 9, 19], ['keeper', 'fen4', 42, 16, 'left'], ['boss', 'throne', 5, 19], ['crab', 'ember4', 5, 19], ['hart', 'frost4', 5, 19]]) {
      H.setup(r, x, y, { grow: { cycle: 1 }, claw: k !== 'warden', dash: true, djump: k !== 'warden', ember: k === 'crab' || k === 'hart', maxHp: 9 }); P.hp = 9; H.hold(d || 'right'); let i = 0; while (i++ < 500 && g[k] && g[k].state === 'sleep') { P.hp = 9; g.frames(1); } H.reset(); const seen = new Set(), long = {}; let last = '', run = 0, max = 0;
      for (let f = 0; f < 60 * 50; f++) { const b = g[k]; if (!b || b.state === 'dead') break; if (f === 60 * 25 && b.phase === 1) g.enrage(b, k); g.frames(1); P.hp = 9; seen.add(b.state); if (b.state === last) run++; else { run = 0; last = b.state; } max = Math.max(max, run); }
      out[k] = [seen.size, max, g[k] && g[k].phase];
    }
    g.cancelTransition(); return out;
  });
  check('새 여정의 보스 여섯: 새 연속기로 오래 싸워도 멈추거나 오류 나지 않음', Object.values(fight208).every(v => v[0] >= 6 && v[1] < 60 * 9), JSON.stringify(fight208));
