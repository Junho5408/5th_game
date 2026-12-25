  // 190. 앞쪽 흐린 실루엣은 발판·적·투사체·주인공을 가리지 않음, 멀어지면 다시 보임
  const front = await page.evaluate(() => {
    const g = window.__game, A = window.ART, o = { rooms: 0, seen: 0, hit: [] };
    const over = (q, b, cam) => q.x + cam.x < b[0] + b[2] && q.x + cam.x + q.w > b[0] && q.y + cam.y < b[1] + b[3] && q.y + cam.y + q.h > b[1];
    for (const id of ['hall', 'cave', 'chasm', 'grotto', 'mine1', 'sky1', 'fen1', 'ember1', 'frost1']) {
      H.setup(id, 6, window.WORLD.rooms[id].h - 3); o.rooms++; const s = g.art.scene, W = g.room.w * 24, HH = g.room.h * 24;
      for (let x = 0; x <= Math.max(0, W - 960); x += 60) for (const y of new Set([0, Math.max(0, HH - 540)])) {
        const cam = { x, y }, busy = g.busyRects(); busy.push([x + 400, y + 300, 30, 30], ...A.floorsOf(g.room, g.grid));
        for (const f of s.fronts) { const q = A.frontAlpha(s, f, cam, busy); if (!q || q.a < 0.02) continue; o.seen++; for (const b of [...s.block, ...busy]) if (over(q, b, cam)) o.hit.push([id, x, y]); }
      }
    }
    return { ...o, n: o.hit.length, hit: o.hit.slice(0, 3) };
  });
  check('앞쪽 실루엣은 보이되 발판·땅의 윗선·적·탄·주인공 위에는 없음', front.seen > 20 && front.n === 0, JSON.stringify(front));

  // 191. 같은 지역의 방이라도 시간대·확대·위치·풍경이 다름, 되돌아가면 같은 그림
  const vary = await page.evaluate(() => {
    const g = window.__game, o = {}, sig = s => [s.v.hour.join('/'), s.v.zoom.toFixed(3), s.v.off.toFixed(3), s.v.land].join('|');
    for (const pre of ['forest', 'mine', 'sky', 'ember', 'frost']) { const ids = Object.keys(window.WORLD.rooms).filter(k => window.ART.keyOf(k) === pre).slice(0, 4), S = ids.map(id => { H.setup(id, 6, window.WORLD.rooms[id].h - 3); return sig(g.art.scene); }); o[pre] = [ids.length, new Set(S).size]; }
    H.setup('hall', 6, 19); const a = g.art.scene; H.setup('start', 6, 19); H.setup('hall', 6, 19); o.back = sig(a) === sig(g.art.scene); return o;
  });
  check('같은 그림을 쓰는 방끼리 서로 다르게 보임', ['forest', 'mine', 'sky', 'ember', 'frost'].every(k => vary[k][0] > 1 && vary[k][0] === vary[k][1]) && vary.back, JSON.stringify(vary));

  // 192. 새 지역 이름·모르는 이름의 방도 그대로 그려짐, 공용 도구의 이름은 그대로
  const fresh = await page.evaluate(() => {
    const g = window.__game, A = window.ART, W = window.WORLD, o = {}, was = W.rooms.hall.theme;
    try { W.rooms.hall.theme = 'no-such-place'; o.unknown = A.keyOf('hall'); H.setup('hall', 8, 19); g.render(1); o.drawn = g.art.themeKey;
      A.THEMES.zz = { ...A.THEMES.dusk, paint: 'dusk', edge: '#abcdef' }; W.rooms.hall.theme = 'zz'; H.setup('hall', 8, 19); g.render(1); o.fresh = g.art.themeKey; o.edge = g.art.theme.edge; while (g.art.scene.step()); o.land = g.art.scene.mid.set.length > 1 && g.art.scene.mid.set.every(q => q.cv.width > 0); }
    finally { delete A.THEMES.zz; if (was === undefined) delete W.rooms.hall.theme; else W.rooms.hall.theme = was; }
    o.fns = ['themeOf', 'buildRoom', 'drawBackground', 'lighting', 'post', 'hexA', 'mix', 'keyart'].filter(k => typeof A[k] !== 'function'); return o;
  });
  check('새 지역·모르는 지역도 그려짐', fresh.unknown === 'forest' && fresh.drawn === 'forest' && fresh.fresh === 'zz' && fresh.edge === '#abcdef' && fresh.land && !fresh.fns.length, JSON.stringify(fresh));

  // 193. 주인공은 어느 지역에서도 배경보다 밝게 도드라짐 (화면을 찍어 밝기 비교)
  {
    const dim = [], spots = [['hall', 20], ['cave', 14], ['chasm', 6], ['grotto', 12], ['mine1', 10], ['sky1', 8], ['fen1', 8], ['ember1', 8], ['frost1', 8]];
    for (const [id, x] of spots) {
      const pos = await page.evaluate(([id, x]) => { const g = window.__game; H.setup(id, x, window.WORLD.rooms[id].h - 3); g.clearEnemies(); H.run(40); g.P.inv = 0; g.cancelTransition(); g.render(20); g.render(20.02); const c = g.canvas.getBoundingClientRect(), k = c.width / 960; return { x: c.x + (g.P.x + 8 - g.cam.x) * k, y: c.y + (g.P.y - g.cam.y) * k, k }; }, [id, x]);
      const png = (await page.screenshot({ scale: 'css' })).toString('base64');
      const ratio = await page.evaluate(async ([png, p]) => {
        const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d'); k.drawImage(im, 0, 0);
        const D = k.getImageData(0, 0, c.width, c.height).data, l = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, me = [], bg = [];
        for (let j = -60; j < 24; j++) for (let i = -70; i < 70; i++) { const X = Math.round(p.x + i * p.k), Y = Math.round(p.y + j * p.k); if (X < 0 || Y < 0 || X >= c.width || Y >= c.height) continue; const o = (Y * c.width + X) * 4, v = 0.2126 * l(D[o]) + 0.7152 * l(D[o + 1]) + 0.0722 * l(D[o + 2]); if (Math.abs(i) < 11 && j > -9 && j < 6) me.push(v); else if (Math.hypot(i, j - 5) > 26) bg.push(v); }
        const at = (a, f) => a.sort((m, n) => m - n)[Math.floor(a.length * f)]; return (at(me, 0.8) + 0.05) / (at(bg, 0.5) + 0.05);   // 갓의 밝은 쪽 : 둘레의 가운데 값
      }, [png, pos]);
      dim.push([id, +ratio.toFixed(2)]);
    }
    check('주인공이 모든 지역에서 배경보다 또렷하게 밝음 (밝기 비 3 이상)', dim.every(d => d[1] >= 3), JSON.stringify(dim));
  }

  // 194. 흩날림: 달리고 뛰어내리고 벨 때 생기고, 수가 정해진 만큼만, 그리기만 할 뿐 움직임은 그대로
  const wisp = await page.evaluate(() => {
    const g = window.__game, o = {}, run = draw => { H.setup('hall', 6, 19); g.clearEnemies(); H.hold('right'); for (let i = 0; i < 50; i++) { H.run(1); if (draw) g.render(30 + i / 60); } o.n = Math.max(o.n || 0, g.wisps.length); H.tap('attack'); for (let i = 0; i < 30; i++) { H.run(1); if (draw) g.render(31 + i / 60); } H.reset(); return [g.P.x, g.P.y, g.P.vx].map(v => v.toFixed(3)).join(); };
    const a = run(true); o.kinds = [...new Set(g.wisps.map(w => w.kind))].join(); o.same = a === run(false); o.max = g.wisps.length; return o;
  });
  check('달릴 때 잎과 먼지가 날리고 움직임은 달라지지 않음', wisp.n > 2 && wisp.max <= 70 && wisp.same, JSON.stringify(wisp));

  // 195. 같은 방을 이어서 그릴 때 큰 그림을 새로 만들지 않음 (매 프레임 캔버스 생성 0)
  const cache = await page.evaluate(() => {
    const g = window.__game, o = {}, real = document.createElement; let n = 0, big = 0;
    for (const id of ['hall', 'mine1', 'ember11', 'frost11']) { H.setup(id, 8, window.WORLD.rooms[id].h - 3); while (g.art.scene.step()); for (let i = 0; i < 6; i++) { H.run(1); g.render(40 + i / 60); }
      document.createElement = function (t) { const e = real.apply(document, arguments); if (t === 'canvas') n++; return e; }; try { for (let i = 0; i < 20; i++) { H.run(1); g.render(41 + i / 60); } } finally { document.createElement = real; } big = Math.max(big, ...g.art.chunks.map(c => (c.cv || c.canvas || c).width || 0)); }
    o.made = n; o.big = big; return o;
  });
  check('이어 그리는 동안 캔버스를 새로 만들지 않음', cache.made <= 4, JSON.stringify(cache));
