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
  check('붙어 베기만 해서는 보스가 금방 끝나지 않음 (수호자 35~50초, 화로지기 55~70초 언저리)', tank206.warden >= 28 && tank206.warden <= 55 && tank206.crab >= 50 && tank206.crab <= 80, JSON.stringify(tank206));

  // 207. 새 여정: 엔딩을 본 저장에서만, 가져가는 것과 두고 가는 것, 달라진 적·연속기·이야기
  const cyc207 = await page.evaluate(() => {
    const g = window.__game, GR = window.GROWTH, out = {}, has = () => g.PAUSE_OPTS.some(o => o[0] === 'cycle');
    H.setup('start', 6, 19); out.menu = [has()]; Object.assign(g.S, { ended: true, hartDead: true, bossDead: true, dash: true, claw: true, djump: true, ember: true, nail: 3, maxHp: 8, owned: ['1', '3', 'u1'], equipped: ['1', '3'], shards: 901, got: { 'mine3:26,6': true, 'cave2:5,19': true, 'hall:6,5': true, 'cave:3,3': true }, grow: { shop: { slot: 1, red: 1 }, scarf: 'red' }, story: { met: { post: 1 }, seen: { 'post:meet': 1 }, q: {} } }); g.frames(2); out.menu.push(has());
    g.GR.open('cycle', 'play'); g.frames(15); out.sel = g.GR.win.sel; H.tap('jump'); out.no = [g.mode, !!g.S.ended]; g.GR.open('cycle', 'play'); g.frames(15); H.tap('left'); H.tap('jump'); g.frames(120); const S = g.S; out.scene = g.mode;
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

  // 209. 스침 베기 연타: 피하지 않고 대시와 공격만 완벽하게 되풀이하는 봇(기름종이까지)은 보스 여덟에게 넷 중 하나도 못 이김. 같은 적에게 1.2초 안의 두 번째는 보통 칼, 다른 적에게는 바로 이어짐
  const spam209 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = { win: 0, n: 0, left: {} }, get = () => g.bossList().find(Boolean);
    for (const [k, room, x, nail, hp, flag] of [['warden', 'mine4', 3, 1, 5, 'wardenDead'], ['owl', 'belfry', 8, 1, 5, 'owlDead'], ['keeper', 'fen4', 40, 1, 6, 'fenDead'], ['boss', 'throne', 3, 2, 6, 'bossDead'], ['coil', 'kiln9', 4, 2, 7, 'coilDead'], ['crab', 'ember4', 3, 2, 7, 'crabDead'], ['ear', 'moon7', 4, 3, 8, 'earDead'], ['hart', 'frost4', 3, 3, 8, 'hartDead']]) { out.left[k] = [];
      for (let rep = 0; rep < 2; rep++) {
        H.setup(room, x, room === 'fen4' ? 16 : 19, { dash: true, claw: true, djump: k !== 'warden', ember: true, glide: true, bossDead: !['warden', 'owl', 'keeper'].includes(k), crabDead: true, nail, maxHp: hp, grow: { shop: { skimUp: 1 }, kept: { 'ember5:57,10': 1 } }, [flag]: false }); const D = room === 'fen4' ? 'left' : 'right';
        H.hold(D); for (let i = 0; i < 700; i++) { P.inv = 1; g.frames(1); const b = get(); if (b && b.state !== 'sleep') g.held[D] = false; if (b && !['sleep', 'wake'].includes(b.state)) break; } H.reset(); P.hp = hp; P.inv = 0; let t = 0;
        for (; t < 60 * 150; t++) { const b = get(); if (!b || b.state === 'dead' || P.dead) break; const dx = b.x + b.w / 2 - P.x - 8; g.held.right = dx > 0; g.held.left = dx < 0;
          if (P.dashCd <= 0 && Math.abs(dx) < 170 && P.y - b.y - b.h < 40) { g.press('dash'); g.frames(1); g.release('dash'); g.press('attack'); } else if (Math.abs(dx) < 70 && P.dashT <= 0) g.press('attack'); g.frames(1); g.release('attack'); }
        const b = get(); out.n++; if (!P.dead && (!b || b.state === 'dead')) out.win++; out.left[k].push(P.dead && b ? Math.round(100 * b.hp / b.maxHp) : 0); } }
    const SK = { dash: true, grow: { kept: { 'ember5:57,10': 1 }, shop: { skimUp: 1 } } }, cut = () => { P.dashCd = 0; P.atkCd = 0; g.press('dash'); g.frames(1); g.press('attack'); g.frames(3); const a = P.art, i = P.inv, c = P.dashCd; H.reset(); return [a, +i.toFixed(2), +c.toFixed(2)]; };
    const foe = (x, w) => { const e = g.makeEnemy('C', x, 19); e.hp = 99; e.y = P.y + P.h - e.h; e.vx = 0; return e; };
    H.setup('mine1', 20, 19, SK); g.enemies.length = 0; g.enemies.push(foe(22)); P.face = 1; out.one = cut(); g.frames(14); P.inv = 0; P.face = -1; out.two = cut(); g.frames(80); P.inv = 0; P.x = g.enemies[0].x - 50; P.face = 1; out.rest = cut();
    H.setup('mine1', 16, 19, SK); g.enemies.length = 0; g.enemies.push(foe(18), foe(26)); P.face = 1; out.chain = [cut()[0]]; g.frames(14); P.x = g.enemies[1].x - 50; out.chain.push(cut()[0]);
    g.cancelTransition(); H.reset(); return out;
  });
  check('스침 베기와 대시만 되풀이해서는 보스 여덟에게 넷 중 하나도 이기지 못함', spam209.n === 16 && spam209.win <= 4, JSON.stringify(spam209));
  check('스침은 같은 적에게 잠시 쉬었다가: 바로 또 하면 보통 칼, 1.2초 뒤에는 다시, 다른 적에게는 바로 이어짐', spam209.one[0] === 'skim' && spam209.one[1] > 0 && spam209.one[1] < 0.36 && spam209.two[0] !== 'skim' && spam209.two[1] <= 0 && spam209.rest[0] === 'skim' && spam209.chain.join() === 'skim,skim', JSON.stringify(spam209));

  // 210. 누르고 있으면 이어 베는 것은 그대로(같은 간격)이고, 세 번째마다 찌르기: 조금 더 멀리 닿고 더 밀치며 피해는 같음. 여덟 방향 조준에서도
  const poke210 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = { aim: [] };
    H.setup('hall', 10, 19); g.frames(40); P.face = 1; g.press('attack'); const at = [], th = [], reach = []; let was = 0; for (let f = 0; f < 60 * 3 && at.length < 7; f++) { g.frames(1); if (P.atkT > was) { at.push(f); th.push(P.thrust ? 1 : 0); reach.push(Math.round(g.swingBox().w)); } was = P.atkT; } H.reset(); out.gap = at.slice(1).map((v, i) => v - at[i]); out.th = th.join(''); out.reach = reach;
    const hit = n => { H.setup('hall', 10, 19); g.enemies.length = 0; g.frames(40); const e = g.makeEnemy('C', 11, 19); e.hp = 99; g.enemies.push(e); P.face = 1; let last = 0, r = null; g.press('attack'); was = 0; let k = 0; for (let f = 0; f < 120; f++) { e.x = P.x + 30; e.y = P.y + P.h - e.h; const h0 = e.hp; g.frames(1); if (P.atkT > was) k++; was = P.atkT; if (e.hp < h0 && k === n) { r = [h0 - e.hp, Math.round(Math.abs(e.kx))]; break; } } H.reset(); return r; }; out.hit = [hit(1), hit(2), hit(3)];
    const cv = g.canvas, box = cv.getBoundingClientRect(), ev = (type, a) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: box.left + (P.x + 8 - g.cam.x + Math.cos(a) * 110) / 960 * box.width, clientY: box.top + (P.y + 15 - g.cam.y + Math.sin(a) * 110) / 540 * box.height }));
    for (let i = 0; i < 8; i++) {   // 마우스를 누른 채 여덟 방향: 공중에 붙들어 두고 세 번
      const a = i * Math.PI / 4, res = [], pin = () => { P.x = 10 * 24; P.y = 11 * 24; P.vx = P.vy = 0; P.onGround = false; }; H.setup('hall', 10, 19); g.enemies.length = 0; pin(); g.frames(30); pin(); ev('pointermove', a); ev('pointerdown', a); was = 0; let bad = 0;
      for (let f = 0; f < 90 && res.length < 3; f++) { pin(); ev('pointermove', a); g.frames(1); if (P.atkT > was) { const b = g.swingBox(); res.push([P.thrust ? 1 : 0, P.atkDir + (P.atkDir === 'side' ? P.face : ''), Math.round(P.atkDir === 'side' ? b.w : b.h)]); } was = P.atkT; if (f % 3 === 0) try { g.render(5 + f / 60); } catch (e) { bad++; } }
      ev('pointerup', a); H.reset(); out.aim.push([bad, ...res.map(r => r.join(':'))].join()); }
    return out;
  });
  check('누르고 있으면 같은 간격으로 이어 베고, 세 번째마다 찌르기', poke210.gap.length === 6 && Math.max(...poke210.gap) - Math.min(...poke210.gap) <= 1 && poke210.gap[0] <= 23 && poke210.th === '0010010' && poke210.reach[2] > poke210.reach[1], JSON.stringify(poke210));
  check('찌르기는 피해가 같고 더 멀리 밀침', poke210.hit.every(Boolean) && poke210.hit[0][0] === poke210.hit[2][0] && poke210.hit[2][1] > poke210.hit[1][1] * 1.3, JSON.stringify(poke210.hit));
  check('여덟 방향 어디로 베어도 세 번째는 찌르기이고 그림이 그려짐', poke210.aim.every(s => /^0,0:([\w-]+):(\d+),0:\1:\2,1:\1:\d+$/.test(s)) && /side1/.test(poke210.aim[0]) && /down/.test(poke210.aim[2]) && /side-1/.test(poke210.aim[4]) && /up/.test(poke210.aim[6]), JSON.stringify(poke210.aim));

  // 211. 필수 길의 방은 네모난 상자가 아님: 천장 높이가 셋 이상이거나 바닥 높이가 둘 이상. 입장 자리·물건·적이 벽에 묻히지 않음
  const shape211 = await page.evaluate(() => {
    const W = window.WORLD, out = { flat: [], bury: [], kinds: {} }, solid = c => c === '#';
    for (const id of ['start', 'hall', 'shrine', 'sanctum', 'mine1', 'ember1', 'ember2', 'frost1', 'frost2']) { const r = W.rooms[id], top = new Set(), low = new Set();
      for (let x = 1; x < r.w - 1; x++) { let y = 0; while (y < r.h && solid(r.grid[y][x])) y++; if (y < r.h) top.add(y); y = 19; while (y > 0 && solid(r.grid[y][x])) y--; low.add(y); }
      out.kinds[id] = [top.size, low.size]; if (top.size < 3) out.flat.push(id);
      for (const m of [...Object.values(r.marks), ...r.ents]) if (solid(r.grid[m.y][m.x]) || solid(r.grid[m.y - 1][m.x]) && m.type !== 'L') out.bury.push(`${id}:${m.type || 'mark'}:${m.x},${m.y}`);
      for (const f of r.flips || []) for (let x = f.x0; x <= f.x1; x++) if (solid(r.grid[f.y0][x])) out.bury.push(`${id}:flip`); }
    out.steps = Object.values(out.kinds).filter(k => k[1] > 1).length; return out;
  });
  check('필수 길의 방 아홉은 천장과 바닥의 높낮이가 있고, 묻힌 자리가 없음', !shape211.flat.length && !shape211.bury.length && shape211.steps >= 6, JSON.stringify(shape211));

  // 212. 잿불 심층의 들머리: 이단 점프로만 오르는 턱. 없으면 어디로 갈지 한 줄, 한 번 지나간 저장은 막히지 않음
  const ledge212 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}; let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, foot = () => (P.y + P.h) / 24;
    const go = o => { H.setup('ember1', 2, 19, { dash: true, claw: true, bossDead: true, maxHp: 9, ...o }); P.hp = 9; };
    let over = 0, top = 99; for (let run = 0; run < 60; run++) { go({ owned: Object.keys(window.WORLD.sigils), equipped: run % 2 ? Object.keys(window.WORLD.sigils) : [], grow: { shop: { skimUp: 1 }, kept: { 'ember5:57,10': 1 } } });
      for (let f = 0; f < 60 * 12; f++) { if (f % 4 === 0) { const r = R(); g.held.right = r < 0.6; g.held.left = r > 0.72; g.held.up = R() < 0.2; g.held.down = !g.held.up && R() < 0.4; for (const [k, a] of [['jump', 0.5], ['dash', 0.35], ['attack', 0.35]]) R() < a ? g.press(k) : g.release(k); } P.hp = 9; g.frames(1); if (g.room.id !== 'ember1') break; if (P.x > 13 * 24 && foot() <= 13.2) { over++; break; } top = Math.min(top, foot()); } H.reset(); }
    out.over = over; out.top = +top.toFixed(1);
    const up = o => { go(o); P.x = 12 * 24; g.frames(3); g.press('jump'); g.frames(19); g.release('jump'); g.press('jump'); g.frames(12); H.hold('right'); for (let i = 0; i < 80 && !(P.onGround && i > 4); i++) g.frames(1); const r = foot(); g.release('jump'); for (let i = 0; i < 60; i++) g.frames(1); H.reset(); return [+r.toFixed(1), P.x > 19 * 24]; }; out.with = up({ djump: true }); out.without = up({});
    go({}); let said = 0; for (let i = 0; i < 60 * 8; i++) { g.frames(1); if (g.popup && /턱/.test(g.popup.text)) said = 1; } out.said = said; go({ djump: true }); said = 0; for (let i = 0; i < 60 * 8; i++) { g.frames(1); if (g.popup && /턱/.test(g.popup.text)) said = 1; } out.quiet = said;
    const marks = () => g.laterMarks('ember1').map(l => l.k).filter(k => k === 'djump').length; go({}); out.mark = [marks()]; g.S.visited.ember2 = true; out.mark.push(marks()); g.loadRoom('ember1', { mark: 'a' }); g.cancelTransition(); out.past = [17, 18, 19].map(y => g.grid[y][18]).join(''); g.loadRoom('ember1', { mark: 'b' }); g.cancelTransition(); return out;
  });
  check('들머리의 턱: 대시와 벽 타기를 아무렇게나 섞어도 못 넘고, 이단 점프로는 넘음', ledge212.over === 0 && ledge212.with[0] === 13 && ledge212.with[1] && !ledge212.without[1], JSON.stringify(ledge212));
  check('이단 점프가 없으면 어디로 갈지 알려 주고 지도에 표시, 이미 그 너머에 갔던 저장은 아래가 열려 있음', ledge212.said === 1 && ledge212.quiet === 0 && ledge212.mark.join() === '1,0' && ledge212.past === '...', JSON.stringify(ledge212));

  // 213. 새 여정을 빈 저장 칸에서: 지금 저장은 그대로 두고 새 칸에 씀. 빈 칸이 없으면 지금 칸에서만
  const slot213 = await page.evaluate(() => {
    const g = window.__game, PF = window.PLATFORM, out = {}, keep = {}, cur = PF.slot; for (const n of [1, 2, 3]) { keep[n] = localStorage.getItem(PF.slotKey(n)); localStorage.removeItem(PF.slotKey(n)); } PF.setSlot(1);
    const read = n => { const r = localStorage.getItem(PF.slotKey(n)); return r && JSON.parse(r); }, base = { ended: true, hartDead: true, bossDead: true, dash: true, claw: true, djump: true, nail: 2, maxHp: 8, shards: 100, grow: {} };
    H.setup('start', 6, 19, base); g.saveGame(); g.GR.open('cycle', 'play'); g.frames(15); out.n = g.GR.cycOpts().map(o => o.s); g.render(3); H.tap('right'); out.sel = g.GR.win.sel; H.tap('jump'); g.frames(120); const a = read(1), b = read(2); out.copy = [PF.slot, !!a.ended, a.maxHp, (a.grow || {}).cycle || 0, b && b.grow.cycle, b && !!b.ended]; H.tap('pause'); H.tap('dash'); g.mode = 'play';
    PF.setSlot(1); localStorage.setItem(PF.slotKey(3), localStorage.getItem(PF.slotKey(1))); H.setup('start', 6, 19, base); g.GR.open('cycle', 'play'); g.frames(15); out.full = g.GR.cycOpts().length; H.tap('right'); H.tap('jump'); g.frames(120); out.here = [PF.slot, read(1).grow.cycle, !!read(3).ended]; g.cancelTransition(); g.mode = 'play';
    for (const n of [1, 2, 3]) keep[n] === null ? localStorage.removeItem(PF.slotKey(n)) : localStorage.setItem(PF.slotKey(n), keep[n]); PF.setSlot(cur); H.setup('start', 6, 19); return out;
  });
  check('빈 저장 칸이 있으면 거기로 옮겨 새 여정을 떠날 수 있고, 지금 저장은 그대로 남음', slot213.n.length === 3 && slot213.sel === 1 && slot213.copy.join() === '2,true,8,0,1,false', JSON.stringify(slot213));
  check('빈 칸이 없으면 지금 칸에서만 떠남', slot213.full === 2 && slot213.here.join() === '1,1,true', JSON.stringify(slot213));

  // 214. 초반: 바람의 날개를 얻은 직후 골짜기를 알려 주고 지도에 표시. 갈림길의 언덕에는 기는 것과 나는 것이 함께
  const early214 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}; H.setup('shrine', 14, 19); const m = () => g.laterMarks('hall').filter(l => l.k === 'dash').length; g.S.visited.hall = true; g.S.dash = false; out.before = m(); let said = []; g.loadRoom('shrine', { x: 7, y: 17 }); g.cancelTransition(); for (let i = 0; i < 60 * 9; i++) { g.frames(1); if (g.popup && said[said.length - 1] !== g.popup.text) said.push(g.popup.text); }
    out.said = said; out.after = m(); g.S.visited.shaft = true; out.done = m(); H.setup('hall', 29, 19, { noEnemies: false }); const near = g.enemies.filter(e => e.x > 30 * 24 && e.x < 39 * 24); out.hill = near.map(e => e.type).sort().join(''); return out;
  });
  check('바람의 날개를 얻으면 골짜기를 건널 수 있다고 한 번 알려 주고, 지도의 갈림길에 표시가 뜸', early214.before === 0 && early214.said.length === 2 && /골짜기/.test(early214.said[1]) && early214.after === 1 && early214.done === 0, JSON.stringify(early214));
  check('갈림길의 언덕에는 기는 것과 나는 것이 함께 나옴', early214.hill === 'CF', JSON.stringify(early214));

  // 215. 보스의 길이 순서: 중간 보스는 같은 스테이지의 본 보스보다 적게 베고, 어느 보스도 스무 번 안에 끝나지 않음 (그때쯤의 보통 칼)
  const long215 = await page.evaluate(() => { const g = window.__game, out = {}, NAIL = { warden: 1, owl: 1, keeper: 1, boss: 2, coil: 2, crab: 2, ear: 3, hart: 3 }; for (const [k, room, x, y] of [['warden', 'mine4', 6, 19], ['owl', 'belfry', 9, 19], ['keeper', 'fen4', 40, 16], ['boss', 'throne', 6, 19], ['coil', 'kiln9', 6, 19], ['crab', 'ember4', 6, 19], ['ear', 'moon7', 6, 19], ['hart', 'frost4', 6, 19]]) { H.setup(room, x, y, { claw: true, dash: true, bossDead: k === 'coil' || k === 'crab' || k === 'ear' || k === 'hart', crabDead: k === 'ear' || k === 'hart' }); const b = g.bossList().find(Boolean); out[k] = b ? Math.ceil(b.maxHp / g.GR.scale(k, 1 + NAIL[k])) : 0; } H.setup('start', 6, 19); return out; });
  check('보스의 길이: 흙타래는 화로지기보다, 겹귀는 흰 사슴보다 짧고, 수호자와 올빼미도 스무 번 넘게 버팀', long215.coil < long215.crab && long215.ear < long215.hart && Object.values(long215).every(n => n > 20), JSON.stringify(long215));
