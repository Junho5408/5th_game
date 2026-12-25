  // 160. 2·3스테이지에 이어진 새 방: 실제 물리로 지나갈 수 있고, 들어가면 다시 나올 수 있음 (이단 점프 없이)
  const roads160 = await page.evaluate(() => {
    const g = window.__game, W = g.WB, out = {}, P = g.P, tx = () => (P.x + 8) / 24, row = () => (P.y + P.h) / 24 - 1, steer = x => { const d = x - tx(); g.held.right = d > 0.2; g.held.left = d < -0.2; };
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
    const ok = () => P.hp === P.maxHp;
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

  // 161. 3스테이지의 새 방: 별·폭포·빛살을 뒤집어 가며 실제 물리로 지나감
  const moon161 = await page.evaluate(() => {
    const g = window.__game, W = g.WB, out = {}, P = g.P, { go, walk, land, hop, glide, cast, cut, zip, until, flip, leave, drop, climb, tap, near, tx, row, steer, ok, board, swim, chimney, L } = window.R160;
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
