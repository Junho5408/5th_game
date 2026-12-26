  // 160. 2·3스테이지에 이어진 새 방: 실제 물리로 지나갈 수 있고, 들어가면 다시 나올 수 있음 (이단 점프 없이)
  const roads160 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, out = {}, P = g.P, tx = () => (P.x + 8) / 24, row = () => (P.y + P.h) / 24 - 1, steer = x => { const d = x - tx(); g.held.right = d > 0.2; g.held.left = d < -0.2; };
    const tap = (k, n = 1) => { g.press(k); g.frames(n); g.release(k); }, near = r => P.onGround && Math.abs(row() - r) < 0.25;
    const go = (room, x, y, o = {}) => { H.setup(room, x, y, { claw: true, dash: true, djump: false, maxHp: 99, bossDead: true, crabDead: true, ember: true, ...o }); P.hp = 99; P.inv = 999; g.frames(2); };
    const walk = x => { let n = 0; while (Math.abs(tx() - x) > 0.25 && n++ < 500) { steer(x); g.frames(1); } H.reset(); g.frames(4); return Math.abs(tx() - x) < 0.9; };
    const land = (x, r, max = 300) => { let n = 0; while (n++ < max) { steer(x); g.frames(1); if (near(r) && Math.abs(tx() - x) < 0.8) break; } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    const hop = (x, r, o = {}) => { let n = 0; g.press('jump'); while (n++ < 220) { steer(x); if (o.dash === n) tap('dash'); if (o.flip && [].concat(o.flip).includes(n)) tap('shade'); g.frames(1); if (n > 5 && near(r) && Math.abs(tx() - x) < (o.tol || 0.8)) break; } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    const glide = (pts, x, r) => { let n = 0; tap('jump', 12); g.press('jump'); for (const [px, pr] of pts) { n = 0; while (n++ < 420 && (row() > pr || Math.abs(tx() - px) > 0.8)) { steer(px); g.frames(1); } } n = 0; while (n++ < 700) { steer(x); g.frames(1); if (P.onGround && Math.abs(tx() - x) < 3) break; } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    const face = d => { H.hold(d); g.frames(1); H.reset(); g.frames(1); };
    const cast = (d, up) => { let n = 0; while (P.skillCd > 0 && n++ < 90) g.frames(1); face(d); if (up) H.hold('up'); tap('skill'); H.reset(); g.frames(60); };
    const cut = d => { face(d); tap('attack'); g.frames(20); };
    const zip = (i, o = {}) => { const h = (g.room.hooks || [])[i]; let n = 0; if (!h) return 'no hook'; while (g.ringTarget() !== h && n++ < 240) { if (o.x != null) steer(o.x); g.frames(1); } if (g.ringTarget() !== h) return false; H.reset(); tap('skill'); n = 0; while (P.hook && n++ < 90) g.frames(1); return true; };
    const until = (f, max = 900) => { let n = 0; while (!f() && n++ < max) g.frames(1); return n <= max; };
    const flip = () => { until(() => P.flipCd <= 0); tap('shade'); g.frames(6); return true; };
    const leave = d => { const id = g.room.id; let n = 0; H.hold(d); while (g.room.id === id && n++ < 900) g.frames(1); H.reset(); g.clearEnemies(); g.frames(70); return g.room.id; };
    const drop = () => { const id = g.room.id; g.press('down'); g.frames(2); g.press('jump'); g.frames(4); g.release('jump'); g.release('down'); until(() => g.room.id !== id, 300); g.clearEnemies(); g.frames(90); return g.room.id; };
    const climb = x => { const id = g.room.id; let n = 0; g.press('jump'); while (g.room.id === id && n++ < 60) { steer(x); g.frames(1); } H.reset(); g.clearEnemies(); g.frames(70); return g.room.id; };   // 천장 구멍으로 뛰어오름
    const ok = () => P.hp === g.S.maxHp;
    window.R160 = { go, walk, land, hop, glide, cast, cut, zip, until, flip, leave, drop, climb, tap, near, tx, row, steer, ok, face };
    const T = 24, G = { glide: true }, V = { glide: true, vine: true }, A = { glide: true, vine: true, shade: true };
    // 들머리: 바닥 틈으로 내려갔다가 다시 올라옴
    for (const [a, x, y, b, o] of [['ember9', 25, 19, 'kiln1'], ['ember8', 27, 19, 'kiln2'], ['ember3', 5, 41, 'kiln3'], ['ember10', 15, 19, 'kiln5'], ['frost9', 54, 19, 'rime1', V], ['frost3', 5, 41, 'rime2', V], ['frost10', 33, 19, 'moon1', A], ['frost11', 5, 47, 'moon2', A], ['moon1', 51, 19, 'moon4', A]]) { go(a, x, y, o); const m = drop(), at = [Math.round(tx()), Math.round(row())], ground = P.onGround, back = climb(window.WORLD.rooms[b].marks.u.x); g.frames(40); out[`hatch ${a}`] = [m === b || m, ground || at, back === a || back, g.room.id === a && P.onGround]; }
    // 어귀: 발판으로 천장까지, 풀무 바람으로 담 넘기
    go('kiln1', 7, 19); out.kiln1 = [hop(4, 15), hop(9, 12), hop(5, 8), hop(9, 4), land(15, 19), walk(22.6), (cut('right'), W.B.bel[1] > 0), (() => { let n = 0; while (row() > 7 && n++ < 200) { steer(28.5); g.frames(1); } return row() <= 7.2; })(), land(32.5, 8), land(39.5, 15), ok(), leave('right') === 'kiln2'];
    go('kiln1', 13, 19); out.kiln1b = [leave('left') === 'kiln4']; go('kiln1', 43, 19); out.kiln1c = [hop(40, 15), hop(42.5, 11), hop(48, 8)];
    const swim = (x, r) => { let n = 0; while (n++ < 400) { steer(x); g.held.jump = false; if (n % 14 === 0) g.press('jump'); g.frames(1); if (near(r) && Math.abs(tx() - x) < 0.8) break; } H.reset(); return near(r) || [tx(), row()]; };
    // 두레박: i번째가 cond일 때 뛰어 올라타고, till까지 실려 감
    const L = i => W.B.lifts[i], board = (i, cond, till, o = {}) => { until(() => cond(L(i).py / 24, L(i).px / 24, L(i).dy), 1500); g.press('jump'); let n = 0; while (n++ < 160 && !(W.B.ride && W.B.ride.key === L(i))) { steer(L(i).px / 24 + L(i).wt / 2); if (n === o.dash) tap('dash'); g.frames(1); } H.reset(); if (!(W.B.ride && W.B.ride.key === L(i))) return ['miss', tx(), row()]; n = 0; while (n++ < 900 && !till(L(i).py / 24, L(i).px / 24)) { steer(L(i).px / 24 + L(i).wt / 2); g.frames(1); } H.reset(); return !!(W.B.ride && W.B.ride.key === L(i)) || ['fell', tx(), row()]; };
    const wind = (x, r) => { let n = 0; while (row() > r && n++ < 400) { steer(x); g.frames(1); } return row() <= r + 0.3 || [tx(), row()]; };
    const chimney = r => { let n = 0, d = 1; while (row() > r && n++ < 900) { g.held.right = d > 0; g.held.left = d < 0; if (P.onGround || P.wall) { g.release('jump'); g.frames(1); g.press('jump'); g.frames(2); d = P.vx > 20 ? 1 : P.vx < -20 ? -1 : -d; } g.frames(1); } H.reset(); return row() <= r + 0.3 || [tx(), row()]; };
    go('kiln2', 2, 19); out.kiln2 = [walk(9.8), (cut('right'), W.B.bel[1] > 0), walk(12.6), hop(22.5, 16), hop(31.5, 19, { dash: 14 }), walk(44), (cast('right'), g.braz[0].lit > 0), walk(46.8), (cut('right'), W.B.bel[3] > 0), walk(49.4), (cast('right', 1), g.frames(40), g.braz[1].lit > 0), g.grid[19][54] === '.', ok(), leave('right') === 'kiln3'];
    go('kiln2', 36, 19); out.kiln2b = [walk(34.2), (cut('left'), W.B.bel[2] > 0), walk(31), hop(21.5, 16), hop(12.5, 19, { dash: 14 }), ok(), leave('left') === 'kiln1'];
    go('kiln2', 45, 19); out.kiln2c = [walk(42), hop(41, 15), hop(37.5, 11), hop(41, 7), hop(38.5, 4), climb(37.5) === 'ember8'];
    go('kiln3', 2, 39); out.kiln3 = [walk(8), board(0, y => y > 37.5, y => y < 26.6), board(1, (y, x) => x < 15.6, (y, x) => x > 19.6), hop(27, 21), board(2, (y, x, d) => y > 18.5 && d > 0, y => y < 11.6), board(3, (y, x) => x > 13.5 && L(2).py / 24 < 12.5, (y, x) => x < 8.6), hop(6.5, 4), ok(), climb(5) === 'ember3'];
    go('kiln3', 20, 40); out.kiln3b = [swim(7, 39), leave('left') === 'kiln2']; go('kiln3', 28, 21); out.kiln3c = [leave('right') === 'kiln5', leave('left') === 'kiln3', land(20, 41, 400) !== null];
    go('kiln4', 53, 19); out.kiln4 = [walk(20), hop(20, 15), hop(22, 11), hop(17, 8), hop(12, 4), (cut('right'), g.S.got['ember2:gate:lid'] === true), climb(10) === 'ember2', P.onGround, drop() === 'kiln4', walk(8.4), (() => { for (let i = 0; i < 3; i++) { P.x = 8.2 * 24; cut('left'); g.frames(12); } return true; })(), ok()];
    go('kiln5', 2, 37, G); out.kiln5 = [walk(12.6), glide([[19.5, 29], [28.5, 29]], 35.5, 33), walk(43.5), hop(46.5, 29), walk(54.5), hop(57.5, 25), walk(61.7), (cut('right'), W.B.bel[1] > 0), wind(67.5, 4.4), land(65.5, 4), climb(65) === 'ember10', ok()];
    go('kiln5', 62, 4, G); out.kiln5b = [walk(61.4), glide([[37.7, 5]], 8, 11), walk(6.5), g.S.wick === 1, ok()]; go('kiln5', 35, 33, G); out.kiln5c = [walk(34.6), glide([[28.5, 27.5], [19.5, 29]], 11, 37), leave('left') === 'kiln3', ok()];
    go('ember1', 21, 7, G); out.ember1 = [walk(22.8), (cast('right', 1), g.frames(60), g.grid[0][27] === '.'), land(28, 11), walk(27.4), (() => { tap('jump', 10); g.press('jump'); let n = 0; while (g.room.id === 'ember1' && n++ < 400) { steer(27.5); g.frames(1); } H.reset(); g.clearEnemies(); g.frames(70); return g.room.id === 'kiln6'; })(), P.onGround, ok()];
    go('kiln6', 12, 41, G); out.kiln6 = [walk(7), glide([[4.5, 21.5]], 9.5, 24), walk(13.4), hop(18.5, 21), hop(22.8, 21), glide([[26.8, 6]], 20.5, 9), walk(18.4), g.S.owned.includes('j'), land(12, 24, 400), land(15.5, 41, 400), drop() === 'ember1', ok()];
    window.R160 = { ...window.R160, swim, board, wind, chimney, L, bad: null };
    return out;
  });
  if (process.env.TREK) console.log(JSON.stringify(roads160, null, 0).replace(/\],"/g, '],\n"'));
  const bad160 = o => Object.entries(o).filter(([, v]) => !v.every(x => x === true)).map(([k, v]) => k + JSON.stringify(v));
  check('새 방 들머리와 옹기골 여섯 방: 내려가고, 되돌아오고, 끝까지 지나감 (이단 점프 없이)', !bad160(roads160).length, bad160(roads160).join(' '));

  // (이어서) 3스테이지의 새 방: 별·폭포·빛살을 뒤집어 가며 실제 물리로 지나감. 위에서 만든 봇의 손발(R160)을 같이 씀
  const moon161 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, out = {}, P = g.P, { go, walk, land, hop, glide, cast, cut, zip, until, flip, leave, drop, climb, tap, near, tx, row, steer, ok, board, swim, chimney, L } = window.R160;
    const V = { glide: true, vine: true }, A = { glide: true, vine: true, shade: true }, dark = v => { if ((g.phase === 1) !== v) flip(); return (g.phase === 1) === v; };
    // 굳은 별 디딤: 빛에서 별이 x 근처에 올 때까지 기다렸다 굳히고, 그 별로 뛰어오름
    const stars = () => W.starList().filter(s => s.k > 0.9).map(s => [s.x / 24, s.y / 24]), onto = s => { let n = 0; g.press('jump'); while (n++ < 200) { steer(s[0]); g.frames(1); if (n > 8 && P.onGround) break; } H.reset(); g.frames(2); return P.onGround && Math.abs(tx() - s[0]) < 1.6 && Math.abs(row() - s[1]) < 2; };
    const soar = (x, r) => { let n = 0; g.press('jump'); while (n++ < 500 && !(n > 3 && P.onGround)) { steer(x); g.frames(1); } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    go('rime1', 14, 19, V); out.rime1 = [walk(17.2), hop(26.5, 19, { dash: 14, tol: 2 }), walk(34), hop(44, 19, { dash: 14, tol: 2 }), ok(), leave('right') === 'frost8', walk(31.5), hop(35, 15), leave('right') === 'rime2', walk(9.6), zip(0), zip(1), zip(2), land(38, 15), hop(41.5, 11), hop(37.5, 8), hop(39.5, 4), ok(), climb(39) === 'frost3'];
    go('rime1', 44, 19, V); out.rime1b = [hop(34.5, 19, { dash: 14, tol: 2 }), walk(27), hop(17, 19, { dash: 14, tol: 2 }), walk(8), hop(4.5, 15), hop(9.5, 12), hop(5, 8), hop(9, 4), climb(9) === 'frost9', ok()];
    go('rime2', 38, 15, V); out.rime2b = [zip(2), zip(1), zip(0), land(9, 15), ok(), leave('left') === 'frost8'];
    go('rime2', 47, 15, A); out.rime2c = [(cut('left'), g.frames(30), g.grid[15][44] === '.'), leave('left') !== 'moon4', true]; go('rime2', 41, 15, V); out.rime2d = [g.grid[15][44] === 'q'];
    go('moon1', 22, 19, A); out.moon1 = [walk(22), dark(false), until(() => stars().some(s => Math.abs(s[0] - 26.6) < 0.5)), dark(true), (() => { const q = stars().sort((a, b) => a[0] - b[0]).filter(s => s[0] > 25.5 && s[0] < 38); return q.length >= 2 && q.slice(0, 2).every(onto) || JSON.stringify(q); })(), hop(39.6, 19, { tol: 1.6 }), ok(), leave('right') === 'moon2'];
    go('moon2', 8, 19, A); out.moon2 = [dark(true), walk(22.3), hop(27.6, 19, { flip: [4, 28], tol: 1.5 }), walk(38.3), hop(43.6, 19, { flip: [4, 28], tol: 1.5 }), walk(56), ok(), leave('right') === 'moon3'];
    go('moon2', 57, 19, A); out.moon2b = [dark(true), walk(43.4), hop(38, 19, { flip: [4, 28], tol: 1.5 }), walk(27.4), hop(22.2, 19, { flip: [4, 28], tol: 1.5 }), walk(9), ok(), leave('left') === 'moon1'];
    go('moon2', 66, 19, A); out.moon2c = [hop(62, 15), hop(66.5, 12), hop(61, 8), hop(64, 4), climb(64.5) === 'frost11'];
    go('moon2', 12, 21, A); out.moon2d = [walk(20) || true, swim(10, 19)];
    go('moon3', 6, 39, A); out.moon3 = [walk(11.6), dark(false), hop(16.5, 40, { flip: 26, tol: 1.2 }), chimney(22.4), land(18.6, 23), dark(false), board(0, (y, x, d) => y > 22 && d > 0, y => y < 16.8), board(1, (y, x, d) => y > 12.5 && L(0).py / 24 < 18, y => y < 12.3), hop(36.4, 10, { dash: 16 }), ok(), leave('right') === 'moon5'];
    go('moon3', 30, 42, A); out.moon3b = [dark(false), swim(9, 39), leave('left') === 'moon2'];
    go('moon4', 59, 4, A); out.moon4 = [land(64.5, 8), land(55, 19), dark(true), walk(30), (() => hop(26.8, 17))(), hop(20.6, 16, { flip: 14 }), hop(14.6, 17, { flip: 14 }), hop(10, 19), ok(), leave('left') === 'rime2'];
    go('moon4', 10, 19, A); out.moon4b = [dark(true), hop(14.4, 17), hop(20.4, 16, { flip: 14 }), hop(26.4, 17, { flip: 14 }), hop(30.6, 19), walk(54), walk(62.5), hop(64.8, 15), hop(60, 12), hop(64.5, 8), hop(60, 4), climb(59.5) === 'moon1', ok()];
    go('moon5', 6, 19, A); out.moon5 = [walk(14), dark(true), (cast('right'), g.braz[0].lit > 0), walk(20.6), hop(30, 19, { dash: 14 }), walk(29.8), (cast('right', 1), g.braz[1].lit > 0), (g.frames(40), g.grid[19][40] === '.'), dark(false), g.frames(120) || g.grid[19][40] === '.', walk(45.5), hop(49, 15), g.S.got && Object.keys(g.S.got).length > 0, ok(), leave('right') === 'moon6'];
    go('moon6', 2, 19, A); out.moon6 = [!!W.trial, dark(false), walk(8), zip(0), zip(1, { x: 21 }), soar(35.5, 19), walk(37), (() => { tap('jump', 12); g.press('jump'); let n = 0; while (row() > 9 && n++ < 300) { steer(44.5); g.frames(1); } n = 0; while (tx() < 53 && n++ < 200) { steer(56.5); g.frames(1); } flip(); n = 0; g.press('jump'); while (row() > 10 && n++ < 300) { steer(56.5); g.frames(1); } n = 0; while (n++ < 400 && !P.onGround) { steer(68.5); g.frames(1); } H.reset(); return near(19) || [tx(), row()]; })(), dark(true), walk(69.5), hop(73.8, 17), zip(2), (soar(85.6, 16), P.onGround), (g.press('jump'), zip(3, { x: 94 })), soar(105, 19), walk(110), g.S.owned.includes('k'), g.S.trials && g.S.trials.moon6 > 5, ok(), leave('right') === 'moon5', P.x / 24 > 44];
    return out;
  });
  if (process.env.TREK) console.log(JSON.stringify(moon161, null, 0).replace(/\],"/g, '],\n"'));
  const bad161 = o => Object.entries(o).filter(([, v]) => !v.every(x => x === true)).map(([k, v]) => k + JSON.stringify(v));
  check('얼음 뿌리 굴 · 별그네 절벽 · 겹달 골짜기: 다치지 않고 끝까지 지나감', !bad161(moon161).length, bad161(moon161).join(' '));

  // 162. 새 방의 짜임: 자리가 겹치지 않고, 문이 서로 이어지고, 적·보상의 수, 한쪽에서만 열리는 문
  const plan162 = await page.evaluate(() => {
    const g = window.__game, WD = window.WORLD, R = WD.rooms, L = WD.mapLayout, ids = Object.keys(R), out = {}, foe = 'CFSKTAZDVEgyYi';
    const fresh = ids.filter(id => /^(kiln|rime|moon)\d|^memory$/.test(id)), old = ids.filter(id => /^(ember|frost)\d/.test(id));
    out.count = fresh.length; out.stage = fresh.every(id => [2, 3].includes(R[id].stage) && WD.themes[R[id].theme].region);
    out.overlap = ids.filter(a => fresh.some(b => a !== b && L[a] && L[a][0] < L[b][0] + R[b].w && L[a][0] + R[a].w > L[b][0] && L[a][1] < L[b][1] + R[b].h && L[a][1] + R[a].h > L[b][1]));
    out.links = fresh.concat(old).flatMap(id => Object.entries(R[id].links || {}).filter(([, l]) => !R[l.to] || !R[l.to].marks[l.at]).map(([d]) => id + d));
    const foes = id => R[id].ents.filter(e => WD.foes[e.type] || (e.type.length === 1 && foe.includes(e.type))).map(e => e.type); out.added = fresh.reduce((n, id) => n + foes(id).length, 0);
    const mixes = fresh.map(id => foes(id).sort().join('+')).filter(Boolean); out.mixes = [mixes.length, new Set(mixes).size];
    out.gems = fresh.reduce((n, id) => n + R[id].ents.filter(e => e.type === 'G').length, 0); out.bowls = fresh.reduce((n, id) => n + R[id].ents.filter(e => e.type === 'H').length, 0); out.benches = fresh.filter(id => R[id].ents.some(e => e.type === 'R'));
    // 여섯 방의 들머리에 서 있을 때 화면 안 글은 한국어, 이름은 모두 다름
    out.names = new Set(ids.map(id => R[id].name)).size === ids.length;
    // 땅에 사는 새 적은 모두 놓인 자리의 바닥을 딛고 있음
    out.falls = fresh.concat(old).flatMap(id => R[id].ents.filter(e => e.type === 'jar' || e.type === 'stove').filter(e => R[id].grid[e.y][e.x] !== '.' || !'#='.includes((R[id].grid[e.y + 1] || '')[e.x] || ' ')).map(e => [id, e.type]));
    // 뚜껑은 처음에는 막혀 있고, 아래에서 열면 위에서도 지나갈 수 있음
    H.setup('ember2', 11, 19, {}); out.lid0 = g.grid[20][11] === 'q'; g.S.got['ember2:gate:lid'] = true; g.loadRoom('ember2', { x: 11, y: 19 }); g.clearEnemies(); out.lid1 = g.grid[20][11] === '=' && g.grid[21][11] === '.';
    return out;
  });
  check('새 방: 14개 이상, 자리 안 겹침, 문이 모두 이어짐, 적 45마리 이상이고 방마다 다른 조합', plan162.count >= 14 && plan162.stage && !plan162.overlap.length && !plan162.links.length && !plan162.falls.length && plan162.added >= 45 && plan162.mixes[0] === plan162.mixes[1] && plan162.names, JSON.stringify(plan162));
  check('생명 그릇은 하나, 결정 더미와 휴식처가 있고, 곳간 뚜껑은 걸쇠를 쳐야 열림', plan162.bowls === 1 && plan162.gems >= 8 && plan162.benches.length >= 3 && plan162.lid0 && plan162.lid1, JSON.stringify(plan162));

  // 163. 새 적 셋: 구르는 옹기, 풍로, 석등나방
  const foes163 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, P = g.P, out = {}, A = { claw: true, dash: true, ember: true, glide: true, vine: true, shade: true, maxHp: 99, bossDead: true };
    const only = (room, x, y, type, px, py) => { H.setup(room, px, py, { ...A, noEnemies: false }); const e = g.enemies.find(q => q.type === type); for (const q of g.enemies) if (q !== e) q.dead = true; e.x = x * 24; e.y = (y + 1) * 24 - e.h; e.hx = e.x; e.hy = e.y; P.hp = 99; P.inv = 0; P.vx = 0; e.woke = false; e.st = 'idle'; e.t = 0; return e; }, slash = d => { g.held[d] = true; g.frames(1); H.reset(); g.press('attack'); g.frames(1); g.release('attack'); g.frames(14); };
    // 옹기: 멀리서는 가만히, 가까이 가면 떨다가 구르고, 구를 때는 튕겨 내고, 벽에 부딪혀 어지러울 때 베임
    let e = only('kiln4', 40, 19, 'jar', 20, 19), n = 0; g.frames(120); out.asleep = e.st === 'idle' && !e.woke; P.x = 44 * 24; const seen = []; while (n++ < 400 && !seen.includes('dizzy')) { g.frames(1); if (seen[seen.length - 1] !== e.st) seen.push(e.st); P.inv = 9; } out.jar = seen.join('>');
    e.st = 'roll'; e.t = 0; e.dir = 1; e.x = P.x - 60; let hp = e.hp; slash('left'); out.rollSafe = e.hp === hp; e.st = 'dizzy'; e.t = 0; e.long = 1; e.x = P.x - 34; hp = e.hp; slash('left'); out.dizzyHit = e.hp < hp;
    // 풍로: 불바람은 앞쪽만. 들이마실 때 불씨를 먹이면 크게 다침
    const blow = back => { const q = only('kiln2', 60, 19, 'stove', 57, 19); let m = 0; while (q.st !== 'blow' && m++ < 400) { g.frames(1); P.inv = 9; } if (back) P.x = q.x + 60; P.inv = 0; const h = P.hp; g.frames(40); return h - P.hp; }; out.blow = [blow(false), blow(true)];
    e = only('kiln2', 60, 19, 'stove', 55, 19); n = 0; while (e.st !== 'inhale' && n++ < 400) { g.frames(1); P.inv = 9; } hp = e.hp; g.embers.push({ x: e.x - 18, y: e.y + 6, w: 12, h: 12, vx: 60, vy: 0, g: 0, life: 1, kind: 'cinder', color: '#fff' }); g.frames(6); out.fed = [hp - e.hp, e.st];
    // 석등나방: 빛에서는 날아들고, 그림자에서는 돌이 되어 떨어져 베이지도 다치게 하지도 않음. 높은 데서 떨어지면 깨짐. 디딜 수 있음
    e = only('moon4', 54, 14, 'lamp', 55, 19); n = 0; const lamp = []; while (n++ < 500 && !lamp.includes('dive')) { g.frames(1); P.inv = 9; if (lamp[lamp.length - 1] !== e.st) lamp.push(e.st); } out.lamp = lamp.join('>');
    e = only('moon4', 54, 17, 'lamp', 57, 19); g.press('shade'); g.frames(1); g.release('shade'); g.frames(60); out.stone = [e.st, Math.round((e.y + e.h) / 24)]; hp = e.hp; P.inv = 0; P.x = e.x + 4; const h0 = P.hp; g.frames(20); out.safe = P.hp === h0; P.x = e.x + 34; slash('left'); out.stoneHit = e.hp === hp; P.x = e.x + 4; P.y = e.y - 90; P.vy = 0; g.frames(60); out.stand = P.onGround && Math.abs(P.y + P.h - e.y) < 3;
    e = only('moon4', 54, 8, 'lamp', 57, 19); hp = e.hp; g.press('shade'); g.frames(1); g.release('shade'); g.frames(90); out.fall = hp - e.hp;
    // 뒤집는 방이 아니어도 달그림자를 쓰면 잠깐 굳음
    e = only('rime2', 22, 14, 'lamp', 6, 15); P.x = e.x - 60; P.y = e.y - 20; g.press('shade'); g.frames(1); g.release('shade'); g.frames(10); const a = e.st; g.frames(240); out.pass = [a, e.st !== 'stone'];
    return out;
  });
  check('구르는 옹기: 다가가야 깨어나고, 구를 때는 튕겨 내고, 벽에 부딪히면 베임', foes163.asleep && foes163.jar.endsWith('tele>roll>dizzy') && foes163.rollSafe && foes163.dizzyHit, JSON.stringify(foes163));
  check('풍로: 앞쪽만 불바람, 들이마실 때 불씨를 먹이면 크게 다침', foes163.blow[0] > 0 && foes163.blow[1] === 0 && foes163.fed[0] >= 5 && foes163.fed[1] === 'cough', JSON.stringify(foes163));
  check('석등나방: 빛에서 날아들고 그림자에서 돌이 됨 (디딤돌, 높은 데서 떨어지면 깨짐)', foes163.lamp.endsWith('tele>dive') && foes163.stone[0] === 'stone' && foes163.safe && foes163.stoneHit && foes163.stand && foes163.fall >= 2 && foes163.pass[0] === 'stone' && foes163.pass[1], JSON.stringify(foes163));

  // 164. 겹달 골짜기의 규칙: 빛에서는 흐르고 그림자에서는 굳음. 어디에서 뒤집어도 갇히지 않음
  const still164 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, P = g.P, out = {}, A = { claw: true, dash: true, ember: true, glide: true, vine: true, shade: true, maxHp: 99, bossDead: true }, tap = k => { g.press(k); g.frames(1); g.release(k); };
    const flip = () => { let n = 0; while (P.flipCd > 0 && n++ < 60) g.frames(1); tap('shade'); g.frames(4); }, star = () => W.starList().map(s => s.x).join();
    H.setup('moon1', 12, 19, A); let a = star(); g.frames(20); out.flow = star() !== a; flip(); a = star(); g.frames(60); out.still = star() === a;
    P.hp = 99; P.inv = 0; const s = W.starList().find(q => q.k > 0.9 && q.x > 14 * 24); P.x = s.x - 8; P.y = s.y - 80; P.vy = 0; g.frames(50); out.stand = P.onGround && P.y + P.h < s.y + 2 && P.hp === 99; flip(); P.x = 12 * 24; P.shadeT = 0; P.inv = 0; const h = P.hp; for (let i = 0; i < 300 && P.hp === h; i++) { const q = W.starList().find(z => z.k > 0.9 && z.x > 14 * 24); if (q) { P.x = q.x - 8; P.y = q.y - 15; P.vy = 0; P.shadeT = 0; P.inv = Math.min(P.inv, 0); } g.frames(1); } out.hurt = h - P.hp;
    H.setup('moon2', 8, 19, A); out.water = [g.grid[20][20], g.grid[10][24]]; flip(); out.ice = [g.grid[20][20], g.grid[10][24]];
    // 물속·폭포 속·얼음 위 어디에서 뒤집어도 벽 안에 끼지 않고 다시 움직일 수 있음
    const free = () => { const x0 = P.x; g.held.right = true; g.frames(20); g.held.right = false; const r = P.x - x0; g.held.left = true; g.frames(40); H.reset(); return g.boxFree ? true : Math.abs(r) > 4 || P.x < x0 - 4; }; const inside = () => { for (const [x, y] of [[P.x + 1, P.y + 1], [P.x + P.w - 1, P.y + 1], [P.x + 1, P.y + P.h - 2], [P.x + P.w - 1, P.y + P.h - 2]]) { const c = (g.grid[Math.floor(y / 24)] || '')[Math.floor(x / 24)]; if (c === '#' || c === 'I') return true; } return false; };
    out.stuck = []; for (const [room, pts] of Object.entries({ moon2: [[20, 20], [20, 21], [30, 22], [24, 12], [25, 19], [24.5, 6], [41, 15], [53, 20]], moon3: [[13, 30], [14, 39], [20, 41], [32, 20], [33, 39], [16, 40]], moon5: [[17, 8], [18, 17], [33, 10]], moon6: [[50, 12], [51, 6]] })) for (const [x, y] of pts) { H.setup(room, 4, room === 'moon3' ? 39 : 19, A); P.x = x * 24; P.y = y * 24 - 6; P.vy = 0; flip(); const bad = inside(); g.frames(60); if (bad || inside()) out.stuck.push([room, x, y, +(P.x / 24).toFixed(1), +(P.y / 24).toFixed(1)]); }
    // 빛살: 빛에서는 데고, 그림자에서는 다리
    H.setup('moon4', 44, 19, A); P.hp = 99; P.inv = 0; P.hazardT = 0; P.x = 44 * 24; P.y = 19 * 24 - 6; P.vy = 0; g.frames(12); out.burn = 99 - P.hp; H.setup('moon4', 52, 19, A); flip(); P.hp = 99; P.inv = 0; P.x = 44 * 24; P.y = 19 * 24 - 20; P.vy = 0; g.frames(40); out.bridge = [P.hp, P.onGround, Math.round((P.y + P.h) / 24)];
    // 젖는 화로는 폭포가 언 동안만 켜져 있음
    H.setup('moon5', 14, 19, A); flip(); g.braz[0].lit = 50; g.frames(10); const lit = g.braz[0].lit > 0; flip(); g.frames(10); out.wet = [lit, g.braz[0].lit > 0];
    // 물레는 그림자에서 멈춤
    H.setup('moon3', 4, 39, A); g.frames(120); const y = () => W.B.lifts[0].py; let y0 = y(); g.frames(30); const ran = y() !== y0; flip(); y0 = y(); g.frames(60); out.lift = [ran, y() === y0];
    return out;
  });
  check('겹달 골짜기: 별·물·폭포·물레가 빛에서는 흐르고 그림자에서는 굳음', still164.flow && still164.still && still164.stand && still164.hurt > 0 && still164.water.join('') === 'w.' && still164.ice.join('') === 'II' && still164.lift.every(Boolean), JSON.stringify(still164));
  check('빛살은 빛에서 데고 그림자에서는 다리, 젖는 화로는 언 동안만 켜짐, 어디서 뒤집어도 끼지 않음', still164.burn > 0 && still164.bridge[0] === 99 && still164.bridge[1] && still164.bridge[2] === 20 && still164.wet[0] && !still164.wet[1] && !still164.stuck.length, JSON.stringify(still164));

  // 165. 기억의 회랑: 여섯 보스를 이겨야 열리고, 잇달아 겨루고, 져도 잃지 않고, 기록과 목도리가 남음
  const rush165 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, P = g.P, out = {}, A = { claw: true, dash: true, ember: true, glide: true, vine: true, shade: true, maxHp: 7, wardenDead: true, owlDead: true, fenDead: true, bossDead: true, crabDead: true }, up = () => { g.press('up'); g.frames(2); g.release('up'); g.frames(90); };
    H.setup('memory', 28, 17, A); up(); out.locked = !W.rush && g.room.id === 'memory';
    H.setup('frost4', 38, 19, { ...A, hartDead: true }); g.frames(10); H.hold('right'); let n = 0; while (g.room.id === 'frost4' && n++ < 400) g.frames(1); H.reset(); g.frames(40); out.door = g.room.id;
    H.setup('memory', 28, 17, { ...A, hartDead: true, shards: 77 }); P.hp = 3; P.gauge = 20; up(); const seen = [], hps = []; out.start = [!!W.rush, P.hp];
    const KEY = { mine4: 'warden', belfry: 'owl', fen4: 'keeper', throne: 'boss', ember4: 'crab', frost4: 'hart' }, wake = k => { let m = 0; while (g[k] && g[k].state === 'sleep' && m++ < 400) { H.hold(k === 'keeper' ? 'left' : 'right'); H.run(1); } H.reset(); while (g[k] && g[k].state === 'wake' && m++ < 1200) { P.inv = 1; H.run(1); } };
    const beat = k => { let m = 0; if (g[k]) g[k].hp = 1; while (g[k] && m++ < 5000) { const b = g[k]; P.inv = 1; if (b.state !== 'dead') { const dx = b.x + b.w / 2 - P.x - 8; H.hold('right', dx > 34); H.hold('left', dx < -34); if (Math.abs(dx) < 60 && P.atkCd <= 0) { P.face = Math.sign(dx) || 1; g.press(b.y + b.h < P.y - 6 ? 'jump' : 'attack'); } } else H.reset(); H.run(1); g.release('attack'); if (m % 12 === 0) g.release('jump'); } H.reset(); return !g[k]; };
    const old = JSON.stringify([g.S.shards, g.S.deaths, g.S.wardenDead]);
    for (let i = 0; i < 6 && W.rush; i++) { const id = g.room.id, k = KEY[id]; H.run(30); hps.push(P.hp); wake(k); seen.push(id); if (i === 1) { P.hp -= 3; H.run(3); } if (!beat(k)) { seen.push('stuck'); break; } let m = 0; while (W.rush && g.room.id === id && m++ < 900) H.run(1); H.run(60); }
    out.seen = seen.join('>'); out.hps = hps; g.render(3); out.rec = g.S.rush && { ...g.S.rush }; out.end = [g.room.id, !!W.rush, g.mode, g.S.endPending || false, P.gauge]; out.shards = g.S.shards; out.saved = JSON.parse(localStorage.getItem('sporewood-save-v1') || '{}').rush;
    out.scarf = W.scarf(); P.x = 40 * 24; P.y = 19 * 24 - 6; H.run(20); up(); out.off = [g.S.scarfOff, W.scarf()]; up(); out.on = [g.S.scarfOff, W.scarf()]; out.grade = [W.gradeOf({ t: 300, hits: 2 }), W.gradeOf({ t: 300, hits: 9 }), W.gradeOf({ t: 900, hits: 0 })];
    // 지면: 회랑에서 깨어나고, 결정·죽은 횟수·기록이 그대로
    H.setup('memory', 28, 17, { ...A, hartDead: true, shards: 77 }); P.gauge = 20; const d0 = g.S.deaths, b0 = g.S.bench && g.S.bench.room; up(); wake('warden'); n = 0; while (!P.dead && n++ < 3000) { P.inv = 0; P.hp = 1; H.run(1); } n = 0; while (W.rush && n++ < 900) H.run(1); H.run(60); out.lose = [g.room.id, g.S.shards, g.S.deaths - d0, !g.S.lost, P.hp, Math.round(P.gauge), !g.S.rush, (g.S.bench && g.S.bench.room) === b0, g.mode];
    return out;
  });
  check('기억의 회랑: 여섯 보스를 이겨야 열리고 숫사슴의 방에서 이어짐', rush165.locked && rush165.door === 'memory' && rush165.start[0] && rush165.start[1] === 7, JSON.stringify(rush165));
  check('기억의 회랑: 여섯을 잇달아 겨루고 사이 회복은 둘까지, 시간·맞은 횟수로 등급과 목도리', rush165.seen === 'mine4>belfry>fen4>throne>ember4>frost4' && rush165.hps.join() === '7,7,6,7,7,7' && rush165.rec && rush165.rec.hits === 3 && rush165.rec.t > 1 && rush165.saved && rush165.saved.hits === 3 && rush165.end[0] === 'memory' && !rush165.end[1] && rush165.end[2] === 'play' && !rush165.end[3] && rush165.off[0] && rush165.off[1] === '#4fd8bd' && !rush165.on[0] && rush165.on[1] === rush165.scarf && rush165.scarf !== '#4fd8bd' && rush165.grade.join('') === '012', JSON.stringify(rush165));
  check('기억의 회랑: 져도 결정·쓰러진 횟수·쉼터가 그대로', JSON.stringify(rush165.lose) === JSON.stringify(['memory', 77, 0, true, 7, 20, true, true, 'play']), JSON.stringify(rush165.lose));

  // 166. 별길 시험은 넘어져도 잃지 않음. 새 문양 둘, 항아리의 결정은 한 번만, 예전 저장도 읽힘
  const bits166 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, P = g.P, out = {}, A = { claw: true, dash: true, ember: true, glide: true, vine: true, shade: true, maxHp: 7, bossDead: true, crabDead: true }, tap = k => { g.press(k); g.frames(1); g.release(k); };
    H.setup('moon6', 8, 19, A); P.hp = 3; H.hold('right'); g.frames(40); H.reset(); g.frames(200); out.fall = [P.hp, g.room.id, P.dead, W.trial.n >= 1]; for (let i = 0; i < 3; i++) { P.x = 12 * 24; P.y = 21 * 24; g.frames(200); } out.fall2 = [P.hp, P.dead];
    H.setup('kiln1', 10, 19, A); g.S.owned = ['j', 'k']; g.S.equipped = []; tap('skill'); g.frames(2); const one = g.embers.length; g.frames(120); g.S.equipped = ['j']; tap('skill'); g.frames(2); out.twin = [one, g.embers.length];
    const spit = eq => { H.setup('kiln1', 10, 19, A); g.S.owned = ['j', 'k']; g.S.equipped = eq; P.inv = 99; P.gauge = 0; g.projs.push({ x: P.x + 60, y: P.y, w: 12, h: 12, vx: 0, vy: 0, g: 0, life: 5, color: '#fff' }); tap('shade'); g.frames(3); return [g.projs.length, P.gauge > 0]; }; out.dust = [spit([]), spit(['k'])];
    H.setup('kiln4', 20, 19, A); const p = W.B.pots.find(q => q.y > 18 * 24 && q.x > 16 * 24), hit = () => { const q = W.B.pots[p.i]; P.x = q.x - 26; P.y = 20 * 24 - 30; P.face = 1; H.hold('right'); g.frames(1); H.reset(); tap('attack'); g.frames(10); return q.gone; }; const a = hit(), paid = (g.S.pots || {}).kiln4; g.loadRoom('kiln4', { x: 20, y: 19 }); g.clearEnemies(); out.pot = [a, paid > 0, W.B.pots[p.i].gone, W.B.pots[p.i].paid];
    // 이 지역이 생기기 전의 저장
    const old = { ...g.newSave(), hp: 5, bossDead: true, shards: 9 }; for (const k of ['rush', 'pots', 'trials', 'scarfOff']) delete old[k]; localStorage.setItem('sporewood-save-v1', JSON.stringify(old)); const back = g.loadSave(); out.old = [!!back, back && back.shards]; H.setup('kiln4', 20, 19, {}); Object.assign(g.S, g.migrate ? g.migrate(back) : back); for (const id of ['kiln4', 'moon6', 'memory']) { g.loadRoom(id, { x: 4, y: 19 }); g.frames(30); g.render(1); } out.scarf = W.scarf(); return out;
  });
  check('별길 시험: 떨어져도 체력이 그대로이고 바로 앞에서 다시', bits166.fall[0] === 3 && bits166.fall[1] === 'moon6' && !bits166.fall[2] && bits166.fall[3] && bits166.fall2[0] === 3 && !bits166.fall2[1], JSON.stringify(bits166));
  check('겹불씨는 불씨 둘, 굳은 별빛은 둘레의 투사체를 별가루로. 항아리의 결정은 한 번만', bits166.twin.join() === '1,2' && bits166.dust[0][0] === 1 && bits166.dust[1][0] === 0 && bits166.dust[1][1] && bits166.pot[0] && bits166.pot[1] && !bits166.pot[2] && bits166.pot[3], JSON.stringify(bits166));
  check('새 지역이 생기기 전의 저장도 읽힘', bits166.old[0] && bits166.old[1] === 9 && bits166.scarf === '#4fd8bd', JSON.stringify(bits166));

  // 168. 두 갈래: 물레간·불숨 고개·흙타래, 거울 그림자·겹귀, 달 웅덩이까지 실제 물리로 지나감 (이단 점프 없이). 어느 갈래부터든 두 열쇠를 모아 문을 염
  const fork168 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, W = g.WB, RB = W.roads, P = g.P, out = {}, tx = () => (P.x + 8) / 24, row = () => (P.y + P.h) / 24 - 1, steer = x => { const d = x - tx(); g.held.right = d > 0.2; g.held.left = d < -0.2; };
    const tap = (k, n = 1) => { g.press(k); g.frames(n); g.release(k); }, near = r => P.onGround && Math.abs(row() - r) < 0.25, face = d => { H.hold(d); g.frames(1); H.reset(); g.frames(1); }, until = (f, max = 900) => { let n = 0; while (!f() && n++ < max) g.frames(1); return n <= max; };
    const go = (room, x, y, o = {}) => { H.setup(room, x, y, { claw: true, dash: true, djump: false, maxHp: 99, bossDead: true, ember: true, ...o }); g.clearEnemies(); P.hp = 99; P.inv = 0; g.frames(2); };
    const walk = x => { let n = 0; while (Math.abs(tx() - x) > 0.25 && n++ < 500) { steer(x); g.frames(1); } H.reset(); g.frames(4); return Math.abs(tx() - x) < 0.9; };
    const land = (x, r, max = 300) => { let n = 0; while (n++ < max) { steer(x); g.frames(1); if (near(r) && Math.abs(tx() - x) < 0.8) break; } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    const hop = (x, r, o = {}) => { let n = 0; g.press('jump'); while (n++ < 220) { steer(x); if (o.flip === n) tap('shade'); g.frames(1); if (n > 5 && near(r) && Math.abs(tx() - x) < (o.tol || 0.8)) break; } H.reset(); g.frames(2); return near(r) || [tx(), row()]; };
    const cut = d => { face(d); tap('attack'); g.frames(20); }, flip = () => { until(() => P.flipCd <= 0); tap('shade'); g.frames(6); }, dark = v => { if ((g.phase === 1) !== v) flip(); return (g.phase === 1) === v; }, ok = () => P.hp === 99;
    const leave = d => { const id = g.room.id; let n = 0; H.hold(d); while (g.room.id === id && n++ < 900) g.frames(1); H.reset(); g.clearEnemies(); g.frames(70); return g.room.id; };
    const drop = () => { const id = g.room.id; g.press('down'); g.frames(2); g.press('jump'); g.frames(4); g.release('jump'); g.release('down'); until(() => g.room.id !== id, 300); g.clearEnemies(); g.frames(90); return g.room.id; };
    const climb = x => { const id = g.room.id; let n = 0; g.press('jump'); while (g.room.id === id && n++ < 60) { steer(x); g.frames(1); } H.reset(); g.clearEnemies(); g.frames(70); return g.room.id; };
    const down = () => { const r0 = row(); g.press('down'); g.frames(2); g.press('jump'); g.frames(4); g.release('jump'); g.release('down'); until(() => P.onGround && row() > r0 + 0.5, 200); return row() > r0; };
    const wheel = (i, dir) => { const w = RB.D.wheels[i], mid = w.x + w.w / 2; let n = 0; if (w.dir !== dir) { while (Math.abs(tx() - (mid - 1.1 * P.face)) > 0.5 && n++ < 120) { steer(mid + (tx() < mid ? -1.1 : 1.1)); g.frames(1); } H.reset(); face(Math.sign(mid - tx()) || 1); tap('attack'); g.frames(8); } return w.dir === dir; };
    const pest = i => { const p = g.room.pestles[i]; until(() => RB.pestle(p).st === 'rise', 400); return until(() => RB.pestle(p).st === 'up', 200); }, calm = () => until(() => RB.breath().st === 'blow', 700) && until(() => RB.breath().st === 'rest', 200);
    const fight = (max = 9000) => { let n = 0; while (g.bossList().some(Boolean) && n++ < max) { const q = g.bossList().find(Boolean); P.inv = 9; P.hp = 99; const d = q.x + q.w / 2 - P.x - 8; g.held.right = d > 50; g.held.left = d < -50; if (Math.abs(d) <= 50) P.face = Math.sign(d) || 1; g.release('attack'); if (Math.abs(d) < 92) g.press('attack'); g.frames(1); } g.release('attack'); H.reset(); g.frames(60); P.hp = 99; P.inv = 0; return !g.bossList().some(Boolean); };
    // 입구: 위에서도 뚜껑을 열 수 있음
    go('ember2', 8, 19); out.lid = [g.grid[20][11] === 'q', walk(7.9), (cut('right'), g.S.got['ember2:gate:lid'] === true && g.S.got['kiln4:gate:lid'] === true), walk(11.4), drop() === 'kiln4', P.onGround];
    go('kiln4', 48, 19); out.kiln4 = [walk(51), drop() === 'kiln7', P.onGround, climb(56.5) === 'kiln4'];
    // 갓 활공도 없이 (2스테이지에 막 들어온 몸으로)
    go('kiln7', 50, 19); out.kiln7 = [walk(48.6), hop(44.5, 17), wheel(0, -1), pest(0), hop(35.6, 15, { tol: 1.4 }), wheel(1, -1), hop(26, 17, { tol: 1.4 }), wheel(2, -1), pest(2), hop(18.6, 14, { tol: 1.4 }), wheel(3, -1), hop(10.5, 19, { tol: 2 }), ok(), walk(5), drop() === 'kiln8'];
    go('kiln8', 12, 19); out.kiln8 = [walk(17), calm(), hop(24.6, 19, { tol: 1.2 }), walk(25.6), calm(), ok(), hop(30.8, 19), hop(35.5, 16), calm(), ok(), hop(38.8, 13), hop(46, 19), walk(47.5), calm(), ok(), hop(52.5, 19, { tol: 1 }), walk(60), ok(), leave('right') === 'kiln9'];
    go('kiln9', 2, 19); g.S.nail = 2; out.kiln9 = [walk(9), g.MB.b.state !== 'sleep' && g.grid[18][0] === 'G', fight(), g.S.coilDead, g.grid[18][0] === '.', walk(21.5), g.S.got['key:blue'] === true, walk(33.8), hop(36.6, 15), walk(38.5), hop(41, 11), walk(40.5), hop(37, 7), walk(38), hop(41, 4), (cut('right'), g.S.got['kiln2:gate:lid'] === true), walk(39), climb(39) === 'kiln2', drop() === 'kiln9'];
    go('kiln2', 60, 19); out.kiln2 = [g.grid[19][54] === 'q', walk(57.8), (cut('left'), g.grid[19][54] === '.')];
    go('ember12', 36, 18); g.frames(10); out.red = [g.S.got['key:red'] === true];
    // 화로 문: 하나로는 안 열리고, 순서를 바꿔 모아도 열림
    for (const [i, ks] of [['red', 'blue'], ['blue', 'red']].entries()) { go('ember11', 37, 6); const L = [g.grid[5][39] === 'q', walk(37.2), g.grid[5][39] === 'q']; g.S.got['key:' + ks[0]] = true; g.frames(200); L.push(g.grid[5][39] === 'q'); g.S.got['key:' + ks[1]] = true; g.frames(260); L.push(g.grid[5][39] === '.', leave('right') === 'ember7'); out['hearth' + i] = L; }
    const A = { glide: true, vine: true, shade: true, crabDead: true, hartDead: false };
    go('frost12', 36, 11, A); g.frames(10); out.lit = [g.S.got['key:lit'] === true]; go('moon5', 14, 19, A); out.moon5 = [walk(10), drop() === 'moon8', P.onGround];
    const orbs = () => RB.D.orbs.filter(o => o.got).length, off = (...xs) => until(() => xs.every(x => { const b = g.room.mirror.beams.find(q => Math.abs(78 - (q.x + 0.5) - x) < 1), s = RB.beamOn(b); return s.on; }) || xs.length > 1, 900) && until(() => xs.every(x => { const s = RB.beamOn(g.room.mirror.beams.find(q => Math.abs(78 - (q.x + 0.5) - x) < 1)); return !s.on && s.k === 0; }), 3000);
    go('moon8', 20, 19, A); out.moon8 = [g.grid[18][6] === 'q', off(25), walk(28.4), hop(27.5, 15), off(25), hop(22.2, 12), orbs() === 1, off(25, 27), hop(28.6, 9, { tol: 0.6 }), off(31), hop(33.6, 6), walk(35), orbs() === 2, down(), down(), walk(36.4), (tap('jump', 10), g.frames(60), orbs() === 3), ok(), (g.frames(200), g.grid[18][6] === '.'), off(31), walk(28.6), off(25), walk(20), walk(3), drop() === 'moon7', ok()];
    go('moon7', 14, 19, A); g.S.nail = 3; out.moon7 = [fight(), g.S.earDead, walk(21), g.S.got['key:dim'] === true, walk(9), hop(7, 15), walk(5.5), hop(3, 11), hop(6.5, 7), hop(4, 4), climb(3) === 'moon8'];
    go('moon3', 36, 10, A); out.moon3 = [hop(37.4, 7), (cut('right'), g.S.got['frost6:gate:lid'] === true), hop(36, 4), climb(36) === 'frost6'];
    go('frost6', 33, 19, A); g.S.got['key:lit'] = true; g.frames(200); out.twin = [g.grid[16][35] === 'q']; g.S.got['key:dim'] = true; g.frames(260); out.twin.push(g.grid[16][35] === '.' && g.grid[16][36] === '.');
    // 달 웅덩이: 달그림자를 얻은 뒤 되돌아와야 닿음. 하나마다 달그림자가 빨라짐
    const fling = (x, r) => { g.press('jump'); g.frames(8); tap('shade'); let n = 0; while (!g.ringTarget() && n++ < 60) g.frames(1); g.release('jump'); tap('skill'); n = 0; while (P.hook && n++ < 90) g.frames(1); return land(x, r, 200); }, zip = i => { const h = g.room.hooks[i]; let n = 0; while (g.ringTarget() !== h && n++ < 240) g.frames(1); if (g.ringTarget() !== h) return false; tap('skill'); n = 0; while (P.hook && n++ < 90) g.frames(1); return true; };
    go('vault', 5, 19, A); out.vault = [walk(5), hop(5, 15), hop(2.5, 12), hop(5, 8), hop(2.3, 4), climb(3) === 'well1'];
    go('well1', 9, 19, A); P.hp = 50; out.well1 = [dark(false), walk(12.6), hop(17, 16), walk(17.8), hop(23, 14, { flip: 16 }), hop(29, 12, { flip: 16 }), fling(43, 11), walk(43.5), dark(true), (g.frames(10), !!g.S.wells.well1), P.hp === 99]; until(() => P.flipCd <= 0 && P.shadeCd <= 0); tap('shade'); out.cd1 = +P.shadeCd.toFixed(2); g.frames(120);
    go('ember5', 46, 15, A); out.ember5 = [zip(0), g.frames(20) || true, zip(1), (g.frames(60), g.room.id === 'well2'), P.onGround];
    const w1 = { well1: 1 }; go('well2', 8, 19, A); g.S.wells = w1; out.well2 = [walk(10), dark(false), hop(17.4, 19), walk(18.5), hop(22.5, 17, { flip: 16 }), walk(23.8), hop(28, 15, { flip: 14 }), zip(0), (() => { let n = 0; while (n++ < 200 && !P.onGround) { steer(43); g.frames(1); } H.reset(); return near(19); })(), walk(43), dark(true), (g.frames(10), !!g.S.wells.well2), ok()];
    until(() => P.flipCd <= 0 && P.shadeCd <= 0); tap('shade'); out.cd2 = +P.shadeCd.toFixed(2); return out;
  });
  const bad168 = Object.entries(fork168).filter(([, v]) => Array.isArray(v) && !v.every(x => x === true)).map(([k, v]) => k + JSON.stringify(v));
  check('두 갈래와 달 웅덩이의 방을 다치지 않고 지나감, 두 열쇠는 어느 순서로 모아도 문이 열림', !bad168.length, bad168.join(' '));
  check('달 웅덩이마다 달그림자가 빨리 돌아옴', fork168.cd1 > 1.2 && fork168.cd1 < 1.35 && fork168.cd2 > 0.9 && fork168.cd2 < 1.05, `${fork168.cd1} → ${fork168.cd2}`);

  // 169. 갈래의 짜임: 방 그래프로 볼 때 어느 열쇠부터든 갈 수 있고, 둘 중 하나라도 없으면 화로지기·흰 사슴에 못 감. 예전 저장은 막히지 않음
  const graph169 = await page.evaluate(() => {
    const g = window.__game, R = window.WORLD.rooms, out = {};
    // 열쇠 없이 닿는 방들. shut: 잠긴 문 [방, 쪽]
    const reach = (from, shut) => { const seen = new Set([from]), q = [from]; while (q.length) { const id = q.pop(); for (const [d, l] of Object.entries(R[id].links || {})) if (!shut.some(([a, b]) => a === id && b === d) && !seen.has(l.to)) { seen.add(l.to); q.push(l.to); } } return seen; };
    const S2 = reach('ember1', [['ember11', 'right'], ['ember7', 'left']]), S3 = reach('frost1', [['frost6', 'right'], ['frost7', 'left'], ['frost1', 'left']]);
    out.s2 = ['ember12', 'kiln9', 'ember11', 'kiln2'].every(id => S2.has(id)) && !S2.has('ember4'); out.s3 = ['frost12', 'moon7', 'frost6'].every(id => S3.has(id)) && !S3.has('frost4');
    // 잿불 길을 막아도 푸른 밑불에, 옹기골 길을 막아도 붉은 밑불에 닿음 = 서로 기다리지 않음
    const cut = (a, b) => [[a, b], ['ember11', 'right']]; out.free = reach('ember2', cut('ember2', 'right')).has('kiln9') && reach('ember2', cut('ember2', 'down')).has('ember12') && reach('frost10', [['frost10', 'right']]).has('moon7') && reach('frost10', [['frost10', 'down']]).has('frost12');
    // 문마다 필요한 열쇠가 실제로 놓여 있고, 벽그림의 열쇠와 같음
    const keys = Object.values(R).flatMap(r => (r.keys || []).map(k => k.k)); out.keys = keys.length === 4 && ['ember11', 'frost6'].every(id => R[id].seal.keys.every(k => keys.includes(k))) && R.ember2.mural.keys.join() === R.ember11.seal.keys.join() && R.frost10.mural.keys.join() === R.frost6.seal.keys.join();
    // 예전 저장: 그 너머를 다녀온 사람에게는 열려 있음
    const old = (room, x, y, o, v) => { H.setup(room, x, y, o); g.S.got = {}; for (const id of v) g.S.visited[id] = true; g.loadRoom(room, { x, y }); g.clearEnemies(); g.frames(3); const s = R[room].seal, gt = R[room].gates.find(q => q.g === 'seal'); return g.grid[gt.y1][gt.x0] === '.'; };
    const base = { claw: true, dash: true, bossDead: true, ember: true }; delete g.S.visited.ember7;
    const wipe = () => { for (const k in g.S.visited) delete g.S.visited[k]; }; out.old = []; for (const [r, x, y, o, v, want] of [['ember11', 36, 6, {}, [], false], ['ember11', 36, 6, { crabDead: true }, [], true], ['ember11', 36, 6, {}, ['ember7'], true], ['frost6', 20, 19, {}, [], false], ['frost6', 20, 19, {}, ['frost4'], true], ['frost6', 20, 19, { hartDead: true }, [], true]]) { wipe(); out.old.push(old(r, x, y, { ...base, crabDead: false, hartDead: false, ...o }, v) === want); }
    // 저장했다 불러와도 열쇠·문·웅덩이가 그대로
    wipe(); H.setup('ember11', 30, 7, base); g.S.got['key:red'] = true; g.S.wells = { well1: 1 }; g.S.coilDead = true; g.saveGame(); const s = g.loadSave(); out.save = s.got['key:red'] === true && s.wells.well1 === 1 && s.coilDead === true; return out;
  });
  check('어느 갈래부터든 갈 수 있고, 두 열쇠가 다 있어야 문이 열림', graph169.s2 && graph169.s3 && graph169.free && graph169.keys, JSON.stringify(graph169));
  check('예전 저장: 이미 그 너머에 다녀온 사람에게는 문이 열려 있고, 새 기록은 저장됨', graph169.old.every(Boolean) && graph169.save, JSON.stringify(graph169));

  // 170. 새 장치의 규칙: 물레는 나르고 뒤집힘, 공이·불숨·거울 빛은 예고 뒤에만 다치고 피할 곳이 있음
  const gear170 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, RB = g.WB.roads, P = g.P, out = {}, until = (f, n = 900) => { while (!f() && n-- > 0) g.frames(1); return n > 0; }, hurtAt = (f, ready) => { if (ready) { P.inv = 9; ready(); } P.hp = 9; P.inv = 0; f(); return 9 - P.hp; };   // ready: 자리에 서기 전, 때를 기다리는 동안은 세지 않음
    const go = (r, x, y, o) => { H.setup(r, x, y, { claw: true, dash: true, maxHp: 9, bossDead: true, ...o }); g.clearEnemies(); g.frames(3); };
    go('kiln7', 43, 17); const x0 = P.x; g.frames(20); const a = P.x - x0; RB.D.wheels[0].dir = -1; g.frames(30); const x1 = P.x; g.frames(15); out.wheel = a > 10 && P.x < x1 - 8;
    const p = g.room.pestles[0]; let warn = 0, ph = ''; until(() => RB.pestle(p).st === 'up'); until(() => { const s = RB.pestle(p).st; if (s === 'shake') warn += 1 / 60; return s === 'drop'; }); out.pestWarn = +warn.toFixed(2);
    out.pest = [hurtAt(() => { for (let i = 0; i < 50; i++) { P.x = 34 * 24 - 8; P.y = 16 * 24 - 30; g.frames(1); } }, () => until(() => RB.pestle(p).st === 'shake')), hurtAt(() => { for (let i = 0; i < 50; i++) { P.x = 31.6 * 24; P.y = 16 * 24 - 30; g.frames(1); } }, () => { until(() => RB.pestle(p).st === 'up'); until(() => RB.pestle(p).st === 'shake'); })];
    const gust = x => hurtAt(() => { until(() => RB.breath().st === 'warn'); let w = 0; until(() => { P.x = x * 24; w += 1 / 60; return RB.breath().st === 'blow'; }); out.breathWarn = +w.toFixed(2); for (let i = 0; i < 80; i++) { P.x = x * 24; g.frames(1); } }); go('kiln8', 15, 19); out.breath = [gust(15), gust(17.4), gust(24)];
    go('moon8', 30, 19, { glide: true, vine: true, shade: true, crabDead: true }); const b = g.room.mirror.beams[0], mx = 78 - (b.x + 0.5); out.twin = Math.abs(RB.twinX() / 24 - (78 - (P.x + 8) / 24)) < 0.05;
    out.beam = [hurtAt(() => { for (let i = 0; i < 40; i++) { P.x = mx * 24 - 8; g.frames(1); } }, () => { until(() => !RB.beamOn(b).on); until(() => RB.beamOn(b).on); }), hurtAt(() => { for (let i = 0; i < 40; i++) { P.x = 28.6 * 24 - 8; g.frames(1); } }, () => { until(() => !RB.beamOn(b).on); until(() => RB.beamOn(b).on); })];
    out.cam = Math.abs(g.cam.x - (39 * 24 - 480)) < 3; return out;   // 나와 그림자가 한 화면에
  });
  check('물레·공이·불숨·거울 그림자: 예고 0.4초 이상, 숨을 곳에서는 안 다침', gear170.wheel && gear170.pestWarn >= 0.4 && gear170.breathWarn >= 0.4 && gear170.pest.join() === '1,0' && gear170.breath[0] === 1 && gear170.breath[1] === 0 && gear170.breath[2] === 0 && gear170.twin && gear170.beam.join() === '1,0' && gear170.cam, JSON.stringify(gear170));

  // 171. 중간 보스 둘: 기술이 다섯 가지 이상(2단계에 새것), 예고 0.4초 이상, 붙어 베기만 하면 28~45초 (본 보스보다 짧음), 지역 장치로 큰 틈
  const mids171 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, P = g.P, out = {}, A = { claw: true, dash: true, ember: true, glide: true, bossDead: true, maxHp: 9 }, B3 = { ...A, crabDead: true, vine: true, shade: true, hartDead: false };
    for (const [kind, room, nail, o] of [['coil', 'kiln9', 1, A], ['ear', 'moon7', 2, B3]]) {
      const times = [], tele = {}, seen = { 1: new Set(), 2: new Set() }; let raged = false;
      for (let k = 0; k < 3; k++) {
        H.setup(room, 9, 19, o); g.S.nail = nail; g.S.got = {}; g.loadRoom(room, { x: 9, y: 19 }); let t = 0, t0 = null, was = '', run = 0;
        while (t < 150) { const q = g.MB.b; if (!q || q.state === 'dead') break; if (t0 == null && !['sleep', 'wake'].includes(q.state)) t0 = t; if (q.rage > 0) raged = true;
          if (q.state !== was) { if (was.startsWith('tele_') && !(q.rage > 0)) tele[was] = Math.min(tele[was] ?? 9, run); was = q.state; run = 0; if (was.startsWith('tele_')) seen[q.phase].add(was); } run += 1 / 60;
          const d = q.x + q.w / 2 - P.x - 8; g.held.right = d > 52; g.held.left = d < -52; if (Math.abs(d) <= 52) P.face = Math.sign(d) || 1; g.release('attack'); if (Math.abs(d) < 90) g.press('attack'); P.inv = 9; P.hp = 9; g.frames(1); t += 1 / 60; }
        times.push(+(t - t0).toFixed(1)); }
      g.release('attack'); H.reset(); out[kind] = { times, avg: +(times.reduce((a, b) => a + b) / 3).toFixed(1), n1: seen[1].size, fresh: [...seen[2]].filter(s => !seen[1].has(s)), all: new Set([...seen[1], ...seen[2]]).size, min: +Math.min(...Object.values(tele)).toFixed(2), raged, dead: g.S[g.MB.DEF[kind].flag] };
    }
    const ready = (room, o) => { H.setup(room, 14, 19, o); const b = g.MB.b; for (let i = 0; i < 400 && ['sleep', 'wake'].includes(b.state); i++) { P.inv = 9; P.x = 14 * 24; g.frames(1); } g.MB.obj.length = 0; g.projs.length = 0; b.seq = ['x']; return b; };
    // 풀무: 바람 위를 돌던 흙타래가 떠올랐다 무너짐. 굴렁쇠: 베면 되돌아가 크게 다침
    { const b = ready('kiln9', A), hp = b.hp; b.state = 'spin'; b.t = 3; b.fling = 9; b.vx = 0; b.x = 13 * 24; g.WB.B.bel[1] = 2; P.x = 20 * 24; let f = false; for (let i = 0; i < 200 && b.state !== 'stun'; i++) { P.inv = 9; g.frames(1); f ||= b.state === 'float'; } out.topple = f && b.state === 'stun' && b.hp < hp && b.t > 2; }
    { const b = ready('kiln9', A), hp = b.hp; b.x = 24 * 24; b.state = 'recover'; b.t = 5; P.x = 14 * 24; P.y = 20 * 24 - 30; g.MB.obj.push({ k: 'hoop', x: P.x + 60, y: 460, vx: -200, vy: 0, t: 0, a: 0, bounces: 0 }); P.face = 1; P.inv = 9; g.press('attack'); g.frames(2); g.release('attack'); const o = g.MB.obj[0], back = o && o.mine && o.vx > 0; g.frames(60); out.hoopDmg = [hp - b.hp, g.MB.obj.filter(q => q.k === 'hoop').length]; out.hoop = back && hp - b.hp === (1 + g.S.nail) * 2 && !out.hoopDmg[1]; }   // 되돌아간 굴렁쇠는 한 번만 다치게 하고 사라짐
    // 겹귀: 뛰어오른 사이에 뒤집으면 떨어짐. 환한 귀는 빛에서만, 그늘진 귀는 그림자에서만
    { const b = ready('moon7', B3); b.x = 26 * 24; b.state = 'tele_hops'; b.t = 0; P.x = 12 * 24; g.frames(16); const up = b.state === 'hop'; P.flipCd = 0; g.press('shade'); g.frames(1); g.release('shade'); let f = false; for (let i = 0; i < 90 && b.state !== 'stun'; i++) { P.inv = 9; g.frames(1); f ||= b.state === 'tumble'; } out.fall = up && f && b.state === 'stun' && b.t > 1.8; }
    out.ears = []; for (const s of [0, 1]) for (const ph of [0, 1]) { const b = ready('moon7', B3); if (g.phase !== ph) { P.flipCd = 0; g.press('shade'); g.frames(1); g.release('shade'); g.frames(40); } b.x = 34 * 24; b.state = 'recover'; b.t = 9; P.x = 12 * 24; P.hp = 9; P.inv = 0; P.shadeT = 0; g.MB.obj.push({ k: 'cres', s, x: P.x + 90, y: 450, vx: -330, delay: 0, t: 0 }); g.frames(50); out.ears.push(9 - P.hp); }
    return out;
  });
  for (const k of ['coil', 'ear']) check(`${k === 'coil' ? '흙타래' : '겹귀'}: 기술 다섯 가지 이상과 2단계의 새 기술, 예고 0.4초 이상, 붙어 베면 28~45초`, mids171[k].n1 >= 5 && mids171[k].fresh.length >= 1 && mids171[k].min >= 0.4 && mids171[k].raged && mids171[k].dead && mids171[k].avg >= 28 && mids171[k].avg <= 45, JSON.stringify(mids171[k]));
  check('지역 장치로 틈을 만듦: 풀무에 떠오른 흙타래, 되돌려 친 굴렁쇠, 뒤집기에 놀란 겹귀, 빛·그림자에만 다치는 귀', mids171.topple && mids171.hoop && mids171.fall && mids171.ears.join() === '1,0,0,1', JSON.stringify({ t: mids171.topple, h: mids171.hoop, hd: mids171.hoopDmg, f: mids171.fall, e: mids171.ears }));

  // 172. 중간 보스의 앞뒤: 문이 닫히고, 지면 다시 처음부터, 이기면 저장되고 열쇠가 나오고, 기억 버섯으로 다시 겨룸. 지도·업적에도 나옴
  const after172 = await page.evaluate(() => {
    window.__game.aim = { at: null, by: null }; const g = window.__game, P = g.P, out = {}, o = { claw: true, dash: true, ember: true, glide: true, vine: true, shade: true, bossDead: true, crabDead: true, hartDead: false, maxHp: 5 };
    for (const [kind, room, flag, key] of [['coil', 'kiln9', 'coilDead', 'blue'], ['ear', 'moon7', 'earDead', 'dim']]) {
      const L = out[kind] = {}; H.setup(room, 12, 19, o); L.asleep = g.MB.b.state === 'sleep' || g.MB.b.state === 'wake'; L.keyHidden = !g.S.got['key:' + key]; for (let i = 0; i < 300 && ['sleep', 'wake'].includes(g.MB.b.state); i++) { P.inv = 9; g.frames(1); } const [gx, gy] = (g.room.gate || [[0, 18]])[0]; L.shut = g.grid[gy][gx] === 'G'; L.bar = g.bossList().filter(Boolean).length === 1;
      // 짐: 쉼터로 돌아가고, 다시 오면 온전함
      g.MB.b.hp = 40; P.inv = 0; P.shadeT = 0; P.hp = 1; let n = 0; while (!P.dead && n++ < 1500) { P.inv = 0; P.x = g.MB.b.x + 10; g.frames(1); } L.lost = P.dead; n = 0; while (P.dead && n++ < 600) g.frames(1); g.frames(60); L.away = !g.S[flag]; g.cancelTransition(); g.loadRoom(room, { x: 12, y: 19 }); L.again = g.MB.b.hp === g.MB.b.maxHp;
      const b = g.MB.b; for (let i = 0; i < 300 && ['sleep', 'wake'].includes(b.state); i++) { P.inv = 9; g.frames(1); } b.hp = 0; g.defeat(b, kind); L.saved = g.loadSave()[flag] === true; for (let i = 0; i < 260; i++) { P.inv = 9; g.frames(1); } L.gone = !g.MB.b; L.open = g.grid[gy][gx] === '.'; L.stage = g.mode === 'play'; H.setup(room, 21, 19, { ...o, [flag]: true }); g.frames(5); L.key = g.S.got['key:' + key] === true; L.stay = !g.MB.b;
      // 기억 버섯
      g.S.endPending = false; const [, ex, ey] = g.ECHO ? g.ECHO[room] : [0, kind === 'coil' ? 6 : 12, 19]; P.x = ex * 24 + 4; P.y = (ey + 1) * 24 - 30; g.frames(20); for (let i = 0; i < 6; i++) g.render(2 + i / 6); g.press('up'); g.frames(2); g.release('up'); n = 0; while (!g.echo && n++ < 200) g.frames(1); L.echo = !!g.echo && !!g.MB.b; if (g.MB.b) { const e = g.MB.b; for (let i = 0; i < 300 && ['sleep', 'wake'].includes(e.state); i++) { P.inv = 9; g.frames(1); } e.hp = 0; g.defeat(e, kind); for (let i = 0; i < 300; i++) { P.inv = 9; g.frames(1); g.render(i / 60); } L.echoEnd = !g.MB.b && g.mode === 'play'; }
    }
    out.ach = g.PF && g.PF.ACH ? ['coil', 'ear', 'wells'].every(id => g.PF.ACH.some(a => a.id === id)) : 'none'; return out;
  });
  const ok172 = o => Object.values(o).every(v => v === true);
  check('흙타래·겹귀: 등장·패배·다시 도전·승리 저장·열쇠·기억 버섯', ok172(after172.coil) && ok172(after172.ear) && after172.ach === true, JSON.stringify(after172));

  // 173. 지도: 스테이지마다 따로 꽉 차게 펼치고 넘겨 봄. 방 자리가 겹치지 않음. 열쇠 문·웅덩이 표시. 틈 안내와 새 그림이 오류 없이 그려짐
  const map173 = await page.evaluate(() => {
    const g = window.__game, WD = window.WORLD, L = WD.mapLayout, ids = Object.keys(L), out = {}, P = g.P, cut = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    out.overlap = ids.flatMap((a, i) => ids.slice(i + 1).filter(b => cut(L[a], L[b])).map(b => a + '+' + b)); out.missing = Object.keys(WD.rooms).filter(id => !L[id]);
    H.setup('ember2', 8, 19, { bossDead: true }); for (const id of ids) g.S.visited[id] = true; g.mode = 'map'; g.mapView.open = false; const tap = k => { g.press(k); g.frames(1); g.release(k); g.frames(1); }, fits = n => { const v = g.mapView, D = ids.filter(id => !n || g.stageOf(id) === n).map(id => L[id]), k = g.mapScale() * v.zoom, w = (Math.max(...D.map(m => m.x + m.w)) - Math.min(...D.map(m => m.x))) * k, h = (Math.max(...D.map(m => m.y + m.h)) - Math.min(...D.map(m => m.y))) * k; return w <= 872 && h <= 362 && (w > 500 || h > 220); };
    g.render(1); out.tabs = [[g.mapView.st, fits(2)]]; for (let i = 0; i < 4; i++) { tap('skill'); for (let j = 0; j < 4; j++) g.render(2 + i + j / 10); out.tabs.push([g.mapView.st, fits(g.mapView.st)]); } tap('map'); g.mode = 'play';
    out.marks = g.WB.roads.mapMarks('ember11').length === 1 && g.WB.roads.mapMarks('ember12').length === 1 && g.WB.roads.mapMarks('well1').length === 1;
    // 바닥 틈·천장 구멍마다 안내가 있음 (2·3스테이지에서 위아래로 이어지는 방)
    out.guide = ids.filter(id => g.stageOf(id) > 1 && (WD.rooms[id].links.down || WD.rooms[id].links.up)).filter(id => { const m = Object.values(WD.rooms[id].marks)[0]; g.cancelTransition(); g.loadRoom(id, { x: m.x, y: m.y }); g.clearEnemies(); g.frames(1); g.render(9); const E = g.WB.roads.D.exits, r = WD.rooms[id]; return (r.links.down && !E.some(e => e.dir === 'down')) || (r.links.up && !E.some(e => e.dir === 'up')); });
    for (const id of ['kiln7', 'kiln8', 'kiln9', 'moon8', 'moon7', 'well1', 'well2', 'ember2', 'ember11', 'frost6', 'frost10']) { const m = Object.values(WD.rooms[id].marks)[0]; g.cancelTransition(); g.loadRoom(id, { x: m.x, y: m.y }); for (let i = 0; i < 40; i++) { P.inv = 9; P.hp = g.S.maxHp; g.frames(8); g.render(3 + i / 8); } }
    return out;
  });
  check('큰 지도: 스테이지마다 한 화면에 들어오고 넘겨 볼 수 있음, 방 자리 안 겹침, 표시', !map173.overlap.length && !map173.missing.length && map173.tabs.map(t => t[0]).join() === '2,3,0,1,2' && map173.tabs.every(t => t[1]) && map173.marks, JSON.stringify(map173));
  check('2·3스테이지의 바닥 틈과 천장 구멍마다 잎·빛 안내가 있음', !map173.guide.length, JSON.stringify(map173.guide));
