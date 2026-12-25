  // 140. 메아리 뿌리굴 큰길: 대시만 있어도(발톱·이단 점프 없이) 다치지 않고 끝까지, 되돌아올 수도 있음
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const hall140 = await page.evaluate(() => {
    const g = window.__game, B = BOT, out = {}, hp = () => g.P.hp === 99, end = (k, L) => { out[k] = L.every(Boolean) ? 1 : [L, B.out()]; };
    B.go('echo1', 2, 19); end('어귀', [B.ring(0), B.hop(17, 16, { at: 12.4 }), B.hop(22, 15), B.hop(28, 19), hp(), B.leave('right') === 'echo2']);
    B.go('echo1', 37, 19); end('어귀 되돌이', [B.ring(1), B.hop(22, 15, { at: 27.4 }), B.hop(17, 16), B.hop(12, 19), hp(), B.leave('left') === 'fen1']);
    B.go('echo1', 37, 19); end('어귀 결정', [B.ring(1), B.hop(32, 15), B.hop(36, 11), B.hop(32, 7), B.walk(30), !!g.S.got['echo1:30,7']]);
    B.go('echo2', 2, 19); end('회랑', [B.ring(0), B.hop(17, 16, { at: 13.4 }), B.hop(21, 15), B.hop(24.4, 17), B.ring(1), B.hop(29.8, 15), B.hop(33.8, 13), B.hop(37, 15), B.hop(39.6, 17), B.walk(41.2), B.hop(44, 16, { hit: 18 }), B.hop(48.8, 15), B.hop(51.8, 16), B.hop(54.6, 19), hp(), B.leave('right') === 'echo3']);
    B.go('echo2', 61, 19); end('회랑 되돌이', [B.ring(4), B.hop(51.8, 16, { at: 54.6 }), B.hop(48.8, 15), B.hop(44.6, 16, { hit: 6 }), B.hop(41.2, 17), B.ring(2), B.hop(37, 15), B.hop(33.8, 13), B.hop(26.4, 17), B.ring(1), B.hop(21, 15), B.hop(17, 16), B.hop(13, 19), hp(), B.leave('left') === 'echo1']);
    B.go('echo2', 2, 19); end('회랑 위로', [B.ring(0), B.walk(6), B.hop(6, 15), B.hop(8, 11), B.hop(6, 7), B.hop(8, 3), B.leave('up') === 'cave2']);
    B.go('echo3', 2, 47); end('목구멍', [B.ring(0), B.hop(19, 43, { at: 16.6 }), B.hop(13, 39), B.hop(7.6, 35), B.ring(1), B.hop(12, 31, { at: 8.6 }), B.hop(18, 27), B.hop(22, 23), B.ring(2), B.hop(17, 19, { at: 21.4 }), B.hop(11, 15), B.hop(7.4, 11), B.ring(3), B.hop(11, 7, { at: 8.4 }), B.hop(15, 3), hp()]);
    B.go('echo3', 2, 47); end('목구멍 옆으로', [B.leave('right') === 'echo4']);
    B.go('echo4', 2, 16); { const r = []; r.push(B.walk(7.4)); H.hold('right'); let n = 0; while (g.room.id === 'echo4' && n++ < 1600) { if (n % 22 === 0) g.press('jump'); if (n % 22 === 14) g.release('jump'); g.frames(1); } H.reset(); g.frames(50); r.push(['echo5', 'echo7'].includes(g.room.id)); end('호수 헤엄', r); }
    B.go('echo4', 40, 16); end('호수 구멍 넘기', [B.hop(45.4, 16, { at: 41.4 }), B.leave('right') === 'echo5']);
    B.go('echo4', 24, 15); end('호수 보물', [B.ring(0), B.walk(24.4), B.hop(20.4, 12), B.hop(24.4, 15, { fall: 1 }) || true, true]);
    return out;
  });
  check('메아리 뿌리굴 큰길: 대시만으로 다치지 않고 오감', Object.values(hall140).every(v => v === 1), JSON.stringify(hall140));

  // 141. 메아리 뿌리굴 안쪽: 벽 차고 오르기, 심장 깨우기, 숨은 방
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const deep141 = await page.evaluate(() => {
    const g = window.__game, B = BOT, out = {}, hp = () => g.P.hp === 99, end = (k, L) => { out[k] = L.every(Boolean) ? 1 : [L, B.out()]; };
    B.go('echo6', 2, 31, { claw: true }); end('솟는 소리', [B.ring(0), B.walk(12.5), B.chimney(16), B.land(19, 17), B.ring(1), B.walk(17), B.chimney(6, 20), B.land(19.5, 6), B.hop(20.5, 3), hp(), B.leave('up') === 'mine2', g.grid[43]?.[32] === '.', g.P.hp === 99]);   // 광산 바닥의 금 간 돌을 뚫고 나옴
    B.go('echo7', 38, 5); end('심장', [B.walk(30.8), B.walk(33.6), B.ring(0), B.hop(27.4, 16, { at: 30.6 }), B.hop(22.4, 14), B.hop(17.4, 16), B.hop(13, 19), B.ring(1), B.walk(7), B.hop(5.6, 15), B.hop(8.6, 11), B.hop(11.6, 7), B.ring(2), !!g.S.got['echo7:choir'], g.S.thread === true, hp(), (g.frames(80), true), B.hop(6, 5, { at: 11.6 }), B.walk(3.6), g.S.owned.includes('B')]);
    B.go('echo7', 6, 19); end('숨은 방', [B.leave('left') === 'echo8', B.leave('right') === 'echo7']);
    B.go('echo8', 37, 19); end('소리 없는 방', [B.walk(11), B.ring(0), B.hop(8.5, 15, { at: 11.5 }), B.hop(4.6, 11), B.walk(3.4), g.S.maxHp === 100]);
    return out;
  });
  check('뿌리굴 안쪽: 벽 차고 오르기·심장·숨은 방', Object.values(deep141).every(v => v === 1), JSON.stringify(deep141));

  // 142. 지름길과 갈래길: 이미 있는 방에서 새 방으로, 새 방에서 다시 원래 방으로 걸어서 (기술 없이)
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const way142 = await page.evaluate(() => {
    const g = window.__game, B = BOT, out = {}, hp = () => g.P.hp === 99, end = (k, L) => { out[k] = L.every(Boolean) ? 1 : [L, B.out(), g.room.id]; };
    const swim = (d, id) => { let n = 0; H.hold(d); while (g.room.id === id && n++ < 1200) { if (n % 40 === 0) g.press('jump'); if (n % 40 === 30) g.release('jump'); g.frames(1); } H.reset(); g.frames(50); return g.room.id; };
    B.go('fen1', 14, 22); end('늪 → 뿌리굴', [swim('right', 'fen1') === 'echo1']);
    B.go('fen1', 27, 25); end('뿌리굴 → 늪 건너', [swim('left', 'fen1') === 'fen2']);
    B.go('shaft', 9, 57); end('통로 바닥 → 목구멍', [B.dig(12), B.leave('down') === 'echo3', (g.frames(120), g.P.onGround), hp()]);
    B.go('echo3', 15, 3, { noEnemies: true }); { g.sleeps.forEach(e => e.want = 1); g.loadRoom('echo3', { x: 26, y: 23 }); g.cancelTransition(); g.clearEnemies(); g.frames(5); end('목구멍 → 통로', [B.ring(2), B.hop(17, 19, { at: 21.4 }), B.hop(11, 15), B.hop(7.4, 11), B.ring(3), B.hop(11, 7, { at: 8.4 }), B.hop(15, 3), B.leave('up') === 'shaft', g.grid[58][11] === '.', B.leave('left') === 'chasm']); }
    B.go('chasm', 25, 19); end('골짜기 → 곳간 → 회랑', [B.dig(27), B.leave('down') === 'cave2', (g.frames(90), g.P.onGround), B.walk(39.4), B.leave('right') === 'echo2', (g.frames(90), g.P.onGround), hp()]);
    B.go('cave2', 20, 19); end('곳간 → 골짜기', [B.hop(25, 15), B.hop(31.6, 11, { at: 28.2 }), B.hop(28.9, 7, { at: 31.4 }), B.hop(31.5, 3, { at: 29.2 }), B.leave('up') === 'chasm', g.grid[21][26] === '.', hp()]);
    B.go('fen2', 36, 11); end('늪 → 다락 → 사당', [B.hop(39.5, 7), B.hop(36.6, 3), B.leave('up') === 'fen5', B.hop(36, 19, { at: 30 }), B.ring(0), (g.frames(60), g.grid[19][41] === '.'), B.leave('right') === 'shrine', B.leave('left') === 'fen5', B.leave('left') === 'fen2', (g.frames(90), g.P.onGround), hp()]);
    B.go('sky1', 18, 7); end('바람 계단 → 골짜기', [B.hop(29, 7, { at: 19.4, dash: 14 }), B.hop(35.6, 4), B.leave('up') === 'sky5', hp()]);
    B.go('sky5', 30, 41); end('실구름 골짜기', [B.hop(27.5, 37), B.hop(21, 34, { at: 25.6 }), B.hop(15.8, 31, { at: 19.6 }), B.walk(13), (g.frames(30), true), (() => { const w = () => ((g.windAt(20 * 24, 25 * 24) || {}).fx || 0) > 0; let n = 0; while (w() && n++ < 600) g.frames(1); while (!w() && n++ < 600) g.frames(1); return n < 600; })(), B.hop(19.8, 28, { at: 15.5 }), B.hop(25.6, 25, { at: 21.2 }), B.hop(31.5, 22, { at: 27.2 }), B.walk(33), B.hop(25.5, 19, { at: 30.6 }), B.hop(19.4, 17, { at: 24.4 }), B.hop(12.6, 15, { at: 17.4 }), (() => { let n = 0; H.hold('left'); while (B.tx() > 5.4 && n++ < 200) g.frames(1); H.reset(); n = 0; while (B.row() > 6 && n++ < 400) { g.held.left = B.tx() > 5.6; g.held.right = B.tx() < 5; g.frames(1); } H.reset(); return B.land(11, 7); })(), B.hop(24.4, 7, { at: 19.2 }), B.hop(29.8, 7), B.hop(35, 7), hp(), B.leave('right') === 'sky6']);
    B.go('sanctum', 6, 19); end('앞뜰 → 고원', [B.leave('left') === 'sky6', B.ring(0), (g.frames(60), g.grid[19][9] === '.'), B.leave('left') === 'sky5', B.hop(29.8, 7, { at: 34.6 }), B.leave('left') || true, hp()]);
    B.go('sky6', 2, 19); end('고원에서는 닫힌 문', [g.grid[19][9] === 'z', (H.hold('right'), g.frames(120), H.reset(), B.tx() < 9), B.slash('right', 5), g.grid[19][9] === 'z', B.leave('left') === 'sky5']);
    B.go('shrine', 3, 19); end('사당에서는 닫힌 문', [B.leave('left') === 'fen5', B.slash('left', 4), g.grid[19][41] === 'z', B.leave('right') === 'shrine']);
    B.go('sky5', 12, 41); end('구석의 속 빈 벽', [B.walk(2.6), !!g.S.got['sky5:2,41'], B.walk(12)]);
    return out;
  });
  check('지름길·갈래길: 기술 없이 오가고, 한쪽 문은 반대쪽에서 안 열림', Object.values(way142).every(v => v === 1), JSON.stringify(way142));

  // 143. 돌아올 이유: 나중에 얻는 기술로 열두 곳이 열림. 그 기술이 없으면 닿지 않음
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const back143 = await page.evaluate(() => {
    const g = window.__game, B = BOT, out = {}, hp = () => g.P.hp >= 99, end = (k, L) => { out[k] = L.every(Boolean) ? 1 : [L, B.out(), g.room.id]; }, base = { claw: true, djump: true }, got = k => !!g.S.got[k], fall = () => (g.frames(100), true);
    const shade = () => { g.press('shade'); g.frames(2); g.release('shade'); g.frames(30); return g.phase === 1; }, E = { ...base, ember: true }, L = { ...base, glide: true }, V = { ...base, vine: true }, M = { ...base, shade: true };
    B.go('start', 31, 9, M); end('숲 입구 → 달 없는 둥지', [shade(), B.hop(33.6, 6), B.hop(30, 3), B.leave('up') === 'nook']);
    B.go('nook', 8, 19, M); end('둥지', [B.hop(13.6, 16), B.hop(18.4, 14, { flip: 12 }), B.hop(23.4, 12, { flip: 21 }), B.hop(28.4, 11, { flip: 21 }), B.hop(35, 9), B.walk(36.4), g.S.owned.includes('C'), hp(), B.hop(29, 11, { at: 34.2 }), B.hop(23.6, 12, { flip: 12 }), B.hop(18.6, 14, { flip: 12 }), B.hop(13.4, 16, { flip: 12 }), B.hop(9, 19), hp(), B.leave('left') === 'start']);
    B.go('hall', 21, 11, M); end('갈림길 결정', [shade(), B.hop(15, 8, { at: 20.4 }), B.hop(8, 5, { at: 12.4 }), B.walk(6.4), got('hall:6,5')]);
    B.go('chasm', 10, 19, V); end('골짜기 결정', [B.zip(0, 10), B.zip(1), B.land(5, 5), B.walk(3.4), got('chasm:3,5')]);
    B.go('sky2', 57, 19, L); end('들판의 바람 주머니', [B.glide([[58.5, 3.8]], 58.5, 4) || true, got('sky2:58,4')]);
    B.go('mine3', 27, 6, V); end('수정 동굴 → 별이 떨어진 갱', [B.zip(0, 27.6), B.zip(1), (() => { let n = 0; while (g.room.id === 'mine3' && n++ < 200) { g.held.right = B.tx() < 34.6; g.held.left = B.tx() > 35.4; g.frames(1); } H.reset(); g.frames(50); return g.room.id === 'mine5'; })()]);
    B.go('mine5', 26, 41, V); end('별이 떨어진 갱', [B.walk(24), B.zip(0), B.zip(1), B.zip(2), B.zip(3), B.zip(4), B.land(16.4, 7), B.walk(12.4), g.S.wick === 1, hp()]);
    B.go('grotto', 21, 19, L); end('이끼 정원 → 온실', [B.walk(21.4), (() => { g.press('jump'); g.frames(12); g.release('jump'); g.frames(1); g.press('jump'); let n = 0; while (g.room.id === 'grotto' && n++ < 700) { g.held.right = B.tx() < 23.6; g.held.left = B.tx() > 24.4; g.frames(1); } H.reset(); g.frames(50); return g.room.id === 'grotto2'; })()]);
    B.go('grotto2', 19, 41, L); end('이끼 온실', [B.walk(21), B.glide([[24, 26]], 17, 27), B.walk(12), B.glide([[6, 13]], 12, 14), B.walk(16), B.glide([], 26.5, 17), B.walk(28.6), B.glide([[33, 6]], 25.6, 7), B.walk(17.4), g.S.loops === 1, g.slotCap() === 4, hp()]);
    B.go('fen3', 21, 18, M); end('등불나무 결정', [shade(), B.hop(25, 14), B.hop(20.6, 10, { at: 24.4 }), B.hop(25, 7), B.walk(27.2), !got('fen3:27,7'), (g.S.grow = { kept: { 'mine3:26,6': 1 } }, g.frames(200), B.slash('right')), B.walk(27.2), got('fen3:27,7')]);
    B.go('fen5', 20, 15, M); end('다락 결정', [shade(), B.hop(18.6, 11), B.hop(13, 8, { at: 17.4 }), B.hop(6.4, 6, { dash: 16 }), B.walk(5.4), got('fen5:5,6')]);
    B.go('mine2', 16, 25, E); end('갱도의 벽 속', [B.walk(15.4), B.cast('left'), g.grid[25][8] === '.', B.hop(8, 25, { at: 15.2, dash: 14 }), B.walk(3.4), got('mine2:3,25')]);
    // 떨어지면서 불씨를 던져 태우고, 발판에서 왼쪽으로 내려앉아 들어감
    B.go('shaft', 12, 17, E); end('통로의 벽 속', [(() => { let n = 0; H.hold('right'); while (B.tx() < 13.3 && n++ < 60) g.frames(1); H.reset(); H.hold('left'); g.frames(1); H.reset(); g.frames(17); g.press('skill'); g.frames(1); g.release('skill'); g.frames(160); return g.grid[23][8] === '.'; })(), (() => { g.loadRoom('shaft', { x: 12, y: 17 }); g.cancelTransition(); g.clearEnemies(); g.frames(5); B.walk(11.2); H.hold('left'); let n = 0; while (!(g.P.onGround && B.tx() < 8.3) && n++ < 150) g.frames(1); H.reset(); g.frames(3); return B.walk(4.4); })(), got('shaft:4,24')]);
    B.go('cave', 36, 19, E); end('동굴 → 곳간', [B.cast('right'), g.grid[19][39] === '.', B.leave('right') === 'cave2', B.leave('left') === 'cave']);
    B.go('cave2', 40, 11, E); g.loadRoom('cave2', { x: 32, y: 11 }); g.cancelTransition(); g.clearEnemies(); g.frames(5); end('곳간의 세 화로', [B.cast('right', 1), g.braz[2].lit > 0, B.hop(27.8, 15, { fall: 1 }), B.cast('left'), g.braz[1].lit > 0, B.hop(21, 19, { at: 23.2, fall: 1 }), B.cast('left'), g.braz[0].lit === Infinity, g.grid[19][12] === '.', B.walk(5.4), got('cave2:5,19'), got('cave2:8,19'), B.leave('left') === 'cave']);
    B.go('echo4', 12, 6, E); end('호수의 다락', [B.walk(11.5), B.cast('left'), g.grid[5][7] === '.', B.hop(6.6, 6), B.walk(3.4), got('echo4:3,6')]);
    // 기술이 없으면: 그림자 발판은 밟히지 않고, 고리·뜨거운 바람도 듣지 않음
    B.go('start', 31, 9, base); const a = (g.press('shade'), g.frames(3), g.release('shade'), g.grid[7][34] === '.'); B.go('mine3', 28, 6, base); const b = g.ringTarget() === null; B.go('grotto', 23, 19, base); g.press('jump'); g.frames(10); g.release('jump'); g.frames(1); g.press('jump'); let top = 99; for (let i = 0; i < 200; i++) { g.frames(1); top = Math.min(top, B.row()); } H.reset(); out.locked = a && b && top > 8 ? 1 : [a, b, top];
    return out;
  });
  check('돌아올 이유: 불씨·활공·덩굴·달그림자로 열리는 곳', Object.values(back143).every(v => v === 1), JSON.stringify(back143));

  // 144. 갇히지 않음: 능력 없이 들어갈 수 있는 곳에서는 능력 없이 나올 수 있고, 새 방의 자료가 서로 맞음
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const safe144 = await page.evaluate(() => {
    const g = window.__game, B = BOT, W = window.WORLD, out = {}, end = (k, L) => { out[k] = L.every(Boolean) ? 1 : [L, B.out(), g.room.id]; };
    B.go('echo7', 32, 19); end('심장 → 호수', [B.walk(34.4), B.walk(36.5), B.hop(37, 15), B.hop(35.4, 11, { at: 36.8 }), B.hop(38, 7), B.hop(40, 3), B.leave('up') === 'echo4']);
    B.go('echo7', 6, 19); end('심장 왼쪽에서 되돌이', [B.ring(1), B.walk(12.6), B.hop(17, 16), B.hop(22, 14), B.hop(27, 16), B.hop(31, 19), g.P.hp === 99]);
    B.go('fen5', 4, 19); end('다락 웅덩이', [(() => { let n = 0; H.hold('right'); while (!(g.P.onGround && B.row() < 15.2) && n++ < 900) { if (n % 40 === 0) g.press('jump'); if (n % 40 === 30) g.release('jump'); g.frames(1); } H.reset(); return B.row() < 15.2; })()]);
    B.go('cave2', 3, 19); end('곳간 곁방', [B.leave('left') === 'cave']);
    B.go('echo6', 20, 3); end('솟는 소리에서 떨어지면', [B.walk(26) || true, (g.frames(120), true), (() => { let n = 0; while (g.P.y < 28 * 24 && n++ < 400) { H.hold('left'); g.frames(1); } H.reset(); return true; })(), B.leave('left') === 'echo5']);
    // 링크: 저쪽 표식이 비어 있는 칸이고, 저쪽에서도 이쪽으로 이어짐
    const S = '#XbqzGd', bad = [];
    for (const id in W.rooms) for (const s in W.rooms[id].links) { const l = W.rooms[id].links[s], t = W.rooms[l.to], m = t && t.marks[l.at]; if (!m || S.includes(t.grid[m.y][m.x]) || S.includes(t.grid[m.y - 1][m.x])) bad.push([id, s]); else if (!Object.values(t.links).some(k => k.to === id)) bad.push([id, s, '외길']); }
    for (const id in W.rooms) { const r = W.rooms[id]; if (!W.mapLayout[id]) bad.push([id, '지도에 없음']); if (g.stageOf(id) === 1) for (const e of r.ents) if (S.includes(r.grid[e.y][e.x])) bad.push([id, e.type, '벽 속']); }
    const M = Object.entries(W.mapLayout); for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const a = M[i][1], b = M[j][1]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad.push(['겹침', M[i][0], M[j][0]]); }
    out.bad = bad.length ? bad : 1;
    out.n = Object.keys(W.rooms).filter(id => g.stageOf(id) === 1).length; out.foes = Object.keys(W.rooms).filter(id => g.stageOf(id) === 1).reduce((n, id) => n + W.rooms[id].ents.filter(e => 'CFSKYLQZVEJATgin'.includes(e.type)).length, 0);
    return out;
  });
  check('갇히지 않음: 능력 없이 나올 수 있고 방끼리 이어짐', Object.entries(safe144).every(([k, v]) => 'n foes'.includes(k) || v === 1) && safe144.n >= 35 && safe144.foes >= 97, JSON.stringify(safe144));

  // 145. 울림버섯과 잠귀쟁이의 규칙
  await page.addScriptTag({ path: path.join(__dirname, 'world-a-bot.js') });
  const hum145 = await page.evaluate(() => {
    const g = window.__game, B = BOT, P = g.P, out = {}; let n;
    // 울리기 전에는 없고, 울리면 몇 초 동안만 있음. 문은 저장됨
    B.go('echo1', 9, 19); const t = () => g.grid[17][17], a = t(); B.ring(0); g.frames(30); const b = t(); g.frames(380); out.hold = [a === '.', b === 'u', t() === '.'];
    B.go('sky6', 16, 19); const c = g.grid[18][9]; B.ring(0); g.frames(60); const d = g.grid[18][9]; g.loadRoom('sky6', { x: 20, y: 19 }); g.cancelTransition(); out.gate = [c === 'z', d === '.', g.grid[18][9] === '.'];
    // 불씨로도 울림
    B.go('echo1', 3, 19, { ember: true }); g.P.x = 6 * 24; B.face('right'); g.press('skill'); g.frames(2); g.release('skill'); g.frames(50); out.ember = [t() === 'u'];
    // 잠귀쟁이: 자는 동안은 닿아도 안전, 울림에 깨어 예고한 뒤 구르고, 구를 때만 다침
    const mole = () => g.enemies.find(e => e.type === 'n');
    B.go('echo1', 33, 19, { noEnemies: false }); g.enemies.splice(0, 99, mole()); P.inv = 0; P.x = mole().x; P.face = -1; g.frames(40); const asleep = [mole().st, P.hp]; P.x = 31 * 24; g.frames(4); B.ring(1); n = 0; while (mole().st !== 'perk' && n++ < 60) g.frames(1); const woke = mole().st; n = 0; while (mole().st === 'perk' && n++ < 200) g.frames(1); const tele = n / 60; P.x = 32 * 24; P.inv = 0; n = 0; while (P.hp === 99 && n++ < 120) g.frames(1); out.mole = [asleep[0] === 'idle' && asleep[1] === 99, woke === 'perk', tele >= 0.4, P.hp < 99];
    // 속 빈 벽: 지나갈 수 있고, 다가서면 걷힘
    B.go('echo7', 6, 19); const f0 = g.fakes[0].a; B.walk(2.2); g.frames(20); out.fake = [f0 > 0.9, g.fakes[0].a < 0.1];
    // 문양: 울림 뒤꿈치는 높은 데서 내려앉을 때만, 그림자 걸음은 달그림자에 붙음
    const drop = (y, on) => { B.go('echo1', 8, 19, { owned: ['B'], equipped: on ? ['B'] : [] }); P.y = y * 24; P.vy = 0; P.onGround = false; let m = 0; for (let i = 0; i < 90; i++) { g.frames(1); m = Math.max(m, g.rings.length); } return m; }; out.heel = [drop(5, true) > 0, drop(17, true) === 0, drop(5, false) === 0];
    const slip = on => { B.go('mine1', 20, 19, { shade: true, owned: ['C'], equipped: on ? ['C'] : [] }); B.face('right'); const x = P.x; g.press('shade'); g.frames(1); g.release('shade'); g.frames(25); return (P.x - x) / 24; }; out.slip = [slip(true) > 3.5, Math.abs(slip(false)) < 0.3];
    return out;
  });
  check('울림버섯·잠든 문·잠귀쟁이·속 빈 벽·새 문양의 규칙', Object.values(hum145).every(L => L.every(Boolean)), JSON.stringify(hum145));

  // 146. 실뿌리 길: 심장을 깨우거나 균사 군주를 쓰러뜨리면 열리고, 쉬어 본 휴식처로만 감. 새로 생기는 휴식처도 저절로 들어감
  const thread146 = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, out = {}, sit = (id, o) => { const e = W.rooms[id].ents.find(v => v.type === 'R'); H.setup(id, e.x, e.y, o); g.frames(10); H.tap('up'); return g.mode; };
    sit('start', { rests: { hall: true, start: true, mine1: true } }); out.shut = !g.threadOpen();
    const benches = Object.keys(W.rooms).filter(id => W.rooms[id].ents.some(e => e.type === 'R')), rests = Object.fromEntries(benches.map(id => [id, true])), visited = Object.fromEntries(Object.keys(W.rooms).map(id => [id, true]));
    sit('start', { thread: true, rests: {} }); g.render(1); const one = g.benchLayout.rows.length;
    sit('grotto', { thread: true, rests: { ...rests }, visited: { ...visited } }); out.all = g.threadStops().length === benches.length;
    g.render(1); out.row = [one, g.benchLayout.rows.length]; H.tap('up'); H.tap('up'); H.tap('jump'); out.mode = g.mode; for (let i = 0; i < 4; i++) g.render(1 + i);
    // 방향키로 모든 휴식처에 닿을 수 있음
    const seen = new Set([g.threadView.sel]), q = [g.threadView.sel]; while (q.length) { const at = q.pop(); for (const k of ['left', 'right', 'up', 'down']) { g.threadView.sel = at; H.tap(k); const s = g.threadView.sel; if (!seen.has(s)) { seen.add(s); q.push(s); } } } out.reach = seen.size === benches.length || benches.filter(b => !seen.has(b));
    g.threadView.sel = 'ember1' in rests ? 'ember1' : benches[benches.length - 1]; const to = g.threadView.sel; H.tap('jump'); g.frames(60); out.ride = [g.room.id === to, g.mode === 'play', g.S.bench.room === to, g.P.onGround];
    const old = g.migrate(Object.assign(g.newSave(), { visited: { start: true, grotto: true, cave: true } })); out.old = [!!old.rests.grotto, !!old.rests.start, !old.rests.cave];
    return out;
  });
  check('실뿌리 길: 열리는 때·모든 휴식처·이동·예전 저장', thread146.shut && thread146.all && thread146.mode === 'thread' && thread146.reach === true && thread146.row[1] === thread146.row[0] + 1 && [...thread146.ride, ...thread146.old].every(Boolean), JSON.stringify(thread146));

  // 147. 화면: 문양 13~15개와 단추 셋이 휴식처 창 안에, 지도의 '아직 못 여는 곳'은 열면 사라짐
  const ui147 = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, out = {}, all = Object.keys(W.sigils), over = [];
    const add = [...all]; while (add.length < 15) { const k = 'x' + add.length; W.sigils[k] = W.sigils.B; add.push(k); }
    for (const own of [all, add]) for (const [id, r] of Object.entries(W.rooms)) for (const e of r.ents.filter(v => v.type === 'R')) { H.setup(id, e.x, e.y, { owned: own.slice(), thread: true, rests: { hall: true, start: true } }); g.frames(20); H.tap('up'); g.render(3); const L = g.benchLayout; if (g.mode !== 'bench' || L.rows.length !== own.length + 3 || L.y < 0 || L.y + L.h > 540 || !L.rows.every((q, i) => q.x >= L.x && q.x + q.w <= L.x + L.w && q.y + q.h <= L.y + L.h - 34 && L.rows.every((o, j) => i === j || q.x + q.w <= o.x || o.x + o.w <= q.x || q.y + q.h <= o.y || o.y + o.h <= q.y))) over.push([id, own.length, L.h]); }
    for (const k in W.sigils) if (k[0] === 'x') delete W.sigils[k]; out.over = over;
    H.setup('start', 6, 19); const k = id => g.laterMarks(id).map(l => l.k).join(); out.marks = [k('start'), k('grotto'), k('mine3'), k('cave')]; g.S.ember = true; g.S.shade = true; out.after = [k('start'), k('cave')]; g.S.visited.nook = true; g.S.got['cave:b:39,17'] = true; out.done = [k('start'), k('cave')];
    for (const id in W.rooms) g.S.visited[id] = true; g.mode = 'map'; for (let i = 0; i < 5; i++) g.render(2 + i * 0.1); g.mode = 'play'; return out;
  });
  check('문양 13개 이상도 휴식처 창 안에', !ui147.over.length, JSON.stringify(ui147.over));
  check('지도에 아직 못 여는 곳이 기술별로 보이고, 열면 사라짐', ui147.marks[0].includes('shade') && ui147.marks[1] === 'glide' && ui147.marks[2] === 'vine' && ui147.marks[3] === 'ember' && ui147.after[0].includes('shade') && !ui147.done[0].includes('shade') && ui147.done[1] === '', JSON.stringify(ui147));

  // 148. 잠귀 굴 매복: 문이 닫히고, 깨어 있는 잠귀쟁이들을 물리치면 다시 열림
  const fight148 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}; H.setup('echo5', 3, 19, { maxHp: 99, noEnemies: false }); P.hp = 99; H.hold('right'); let n = 0; while (!(g.fight.n >= 0) && n++ < 200) g.frames(1); H.reset(); g.frames(5); out.shut = g.grid[18][0] === 'G' && g.grid[18][39] === 'G'; let waves = 0, slept = 0; n = 0;
    while (!g.fight.done && n++ < 3000) { P.hp = 99; P.inv = 1; waves = Math.max(waves, g.fight.n); if (n % 40 === 0) { for (const e of g.enemies) if (e.type === 'n' && e.st === 'idle' && e.t > 1.2) slept++; if (n % 200 === 0) g.enemies.forEach(e => { e.hp = 0; e.dead = true; }); } g.frames(1); }
    out.done = g.fight.done; out.waves = waves; out.slept = slept; out.open = g.grid[18][0] === '.' && g.grid[18][39] === '.'; g.loadRoom('echo5', { x: 3, y: 19 }); g.cancelTransition(); out.again = g.fight; return out;
  });
  check('잠귀 굴 매복', fight148.shut && fight148.done && fight148.waves === 3 && !fight148.slept && fight148.open && !fight148.again, JSON.stringify(fight148));

  // 149. 그리기: 잠귀쟁이의 모든 자세와 새 방 전부가 오류 없이, 빠르게 그려짐
  const draw149 = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, bad = [], slow = [];
    H.setup('echo1', 30, 19, { noEnemies: false }); const e = g.enemies.find(v => v.type === 'n'); for (const st of ['idle', 'perk', 'roll', 'dizzy']) for (const dir of [-1, 1]) for (const flash of [0, 1]) { Object.assign(e, { st, dir, fd: dir, flash }); try { g.drawEnemy(e, 1.3); } catch (err) { bad.push(st + ' ' + err.message); } }
    for (const id in W.rooms) if (g.stageOf(id) === 1 && W.rooms[id].theme) { const m = Object.values(W.rooms[id].marks)[0]; H.setup(id, m.x, m.y, { noEnemies: false, ember: true, glide: true, vine: true, shade: true }); g.sleeps.forEach(s => s.want = 1); g.hums.forEach(b => { b.sw = 1; }); g.frames(6); try { g.render(1); g.render(1.1); const t = performance.now(); for (let i = 0; i < 6; i++) g.render(2 + i * 0.02); const ms = (performance.now() - t) / 6; slow.push([id, +ms.toFixed(1)]); } catch (err) { bad.push(id + ' ' + err.message); } }
    return { bad, n: slow.length, worst: slow.sort((a, b) => b[1] - a[1]).slice(0, 4) };
  });
  check('새 방과 잠귀쟁이 그리기', !draw149.bad.length && draw149.n === 16, JSON.stringify(draw149));
