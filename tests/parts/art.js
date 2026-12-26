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

  // 196. 지역마다 제 그림: 큰 해상도로, 다른 지역 것을 빌려 쓰지 않음
  await page.waitForFunction(() => Object.keys(window.ART.painted).length >= Object.keys(window.ART.THEMES).length, null, { timeout: 60000 });
  const paints = await page.evaluate(() => { const A = window.ART, o = { small: [], lent: [], n: 0 }; for (const k in A.THEMES) { const p = A.painted[k]; o.n++; if (!p || p.im.naturalWidth < 2000) o.small.push(k); else if (!p.im.src.endsWith(`/${k}.jpg`)) o.lent.push(k); } return o; });
  const bgSize = (() => { const fs = require('fs'), d = require('path').join(process.cwd(), 'assets/bg'); return fs.existsSync(d) ? fs.readdirSync(d).reduce((s, f) => s + fs.statSync(d + '/' + f).size, 0) : 0; })();
  check('지역 열아홉 곳이 저마다 2000폭 넘는 제 그림을 가짐, 모두 8MB 안쪽', paints.n >= 19 && !paints.small.length && !paints.lent.length && bgSize > 1e6 && bgSize < 8e6, JSON.stringify({ ...paints, MB: +(bgSize / 1e6).toFixed(1) }));

  // 197. 방의 생김새: 지역마다 천장이 다르고 발판 모양이 여럿, 부딪히는 자리는 그대로
  const forms = await page.evaluate(() => {
    const g = window.__game, A = window.ART, o = { ceil: 0, none: [], moved: [], blank: [] }, X = A.shapes, fns = new Set(); for (const k in A.THEMES) { const f = X.CEIL[k]; if (f) { o.ceil++; fns.add(f); } else o.none.push(k); } o.kinds = fns.size; o.planks = new Set(Object.values(A.THEMES).map(t => t.plank)).size;
    for (const id of ['sky1', 'throne', 'kiln1', 'echo1', 'mine1', 'moon1', 'memory']) { H.setup(id, 6, window.WORLD.rooms[id].h - 3); const was = g.grid.map(r => r.join('')).join('\n'), a = A.buildRoom(g.room, g.grid, 1); while (a.scene.step()); if (was !== g.grid.map(r => r.join('')).join('\n')) o.moved.push(id); if (a.scene.back.width < 100 || !a.chunks.length) o.blank.push(id); }
    H.setup('sky1', 6, 18); const t = g.grid[0].indexOf('#', 4); o.roof = g.grid[1][t]; return o;
  });
  check('지역마다 천장 모양이 다르고 발판 모양이 열 가지 넘음, 방의 칸은 그대로', !forms.none.length && forms.kinds >= 19 && forms.planks >= 12 && !forms.moved.length && !forms.blank.length && forms.roof === '#', JSON.stringify(forms));

  // 198. 맞은 순간: 멈춘 첫 장면에 궤적이 70% 넘게 펼쳐지고 적이 눌려 있음. 멈추는 시간과 움직임은 그리지 않을 때와 같음
  const stop = await page.evaluate(() => {
    const g = window.__game, o = {}, go = draw => { H.setup('hall', 12, 19, { noEnemies: false }); const e = g.enemies.find(q => !q.dead && q.type === 'C') || g.enemies[0]; e.hp = 99; H.run(20); g.P.x = e.x - 32; g.P.y = e.y + e.h - g.P.h - 0.1; g.P.face = 1; g.P.vx = 0; g.P.inv = 9; g.press('attack'); let first = null, n = 0; for (let i = 0; i < 24; i++) { const hp = e.hp; H.run(1); if (draw) g.render(50 + i / 60); if (!first && e.hp < 99) { first = draw ? { cut: g.pose.cut, j: e.j || 0, at: i } : { at: i }; } if (hp !== e.hp) n++; } g.release('attack'); return { first, hits: n, x: g.P.x.toFixed(2), ex: e.x.toFixed(2) }; };
    const a = go(true), b = go(false); return { a, b };
  });
  check('멈춘 장면에서 궤적이 펼쳐지고 적이 눌림, 판정과 시간은 그대로', stop.a.first && stop.a.first.cut >= 0.7 && stop.a.first.j >= 0.2 && stop.a.first.at === stop.b.first.at && stop.a.hits === stop.b.hits && stop.a.x === stop.b.x, JSON.stringify(stop));

  // 199. 어두운 방도 읽힘: 화면 평균 밝기(0~255)가 26을 넘음. 보스 무대의 먼 풍경은 보스와 다른 빛깔
  {
    const lum = [];
    for (const [id, x] of [['throne', 12], ['ember3', 8], ['fen3', 8], ['cave2', 14], ['ember4', 12], ['frost4', 12]]) {
      await page.evaluate(([id, x]) => { const g = window.__game; H.setup(id, x, window.WORLD.rooms[id].h - 3, { bossDead: true, crabDead: true, hartDead: true }); g.cancelTransition(); while (g.art.scene.step()); g.render(20); g.render(20.02); }, [id, x]);
      const png = (await page.screenshot({ scale: 'css' })).toString('base64');
      lum.push([id, await page.evaluate(async b => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = 240; c.height = 135; const k = c.getContext('2d'); k.drawImage(im, 0, 0, 240, 135); const D = k.getImageData(0, 0, 240, 135).data; let s = 0; for (let i = 0; i < D.length; i += 4) s += 0.299 * D[i] + 0.587 * D[i + 1] + 0.114 * D[i + 2]; return +(s / (D.length / 4)).toFixed(1); }, png)]);
    }
    const hue = await page.evaluate(() => { const g = window.__game, h = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, o = {}; for (const id of ['throne', 'ember4']) { H.setup(id, 12, 19, { bossDead: true, crabDead: true }); const [r, , b] = h(g.art.scene.th.grade); o[id] = b > r; } return o; });
    check('어두웠던 방의 평균 밝기가 26을 넘고 군주·화로지기 무대는 찬 빛', lum.every(q => q[1] > 26) && hue.throne && hue.ember4, JSON.stringify({ lum, hue }));
  }

  // 220. 보스의 등장·퇴장: 여섯과 중간 보스 둘이 저마다 다른 그림, 길이는 그대로, 끝까지 오류 없이 그려짐. 군주·사슴은 맞는 자리도 그림만큼 큼
  const stage = await page.evaluate(() => {
    const g = window.__game, A = window.ART, o = { bad: [], drawn: 0 }, K = ['warden', 'owl', 'keeper', 'boss', 'crab', 'hart', 'coil', 'ear']; o.come = new Set(K.map(k => String(A.stage.come[k]))).size; o.die = new Set(K.map(k => String(A.stage.die[k]))).size;
    const c = document.createElement('canvas').getContext('2d'); for (const k of K) { const C = g.COME[k], D = g.DIE[k], base = { x: 480, y: 420, cx: 480, gy: 470, surf: 408, time: 3, col: C.col, b: { face: 1 }, cam: { x: 0, y: 0 } }; try { for (let q = 0; q <= C.at + 1.35; q += 0.05) { A.stage.come[k](c, { ...base, q, at: C.at, e: q - C.at, stir: C.stir }); o.drawn++; } for (let q = 0; q <= D.end; q += 0.05) { A.stage.die[k](c, { ...base, q, pop: D.pop, e: q - D.pop, end: D.end, gaps: [0.3, 0.55, 0.78].map(v => v * D.pop) }); o.drawn++; } } catch (e) { o.bad.push(k + ': ' + e.message); } }
    o.len = K.map(k => [g.COME[k].at, g.DIE[k].end].join('/')).join(); const b = { x: 100, y: 100, w: 48, h: 64 }, r = g.hurtBox.boss(b); o.box = [Math.round(r.w), Math.round(r.h), Math.round(r.y + r.h)]; return o;
  });
  check('보스마다 등장·퇴장 그림이 다르고 길이는 그대로', stage.come === 8 && stage.die === 8 && !stage.bad.length && stage.len === '1.5/2.7,1.6/2.8,1.7/2.9,1.9/4.7,1.8/4.5,2/4,1.7/2.9,1.8/3', JSON.stringify(stage));
  check('커진 군주는 맞는 자리도 넓고 발밑은 그대로', stage.box[0] === 99 && stage.box[1] === 117 && stage.box[2] === 164, JSON.stringify(stage.box));

  // 221. 방 풍경은 나눠 만듦: 들어선 순간에는 먼 그림만, 뒤이어 한 장면에 한 조각씩, 되돌아오면 다시 만들지 않음
  const parts2 = await page.evaluate(() => {
    const g = window.__game, o = {}; H.setup('mine3', 8, 19); H.setup('fen2', 8, 19); H.setup('hall', 8, 19); H.setup('grotto', 8, 19); const s = g.art.scene; o.left = s.steps.length; o.far = s.far.width > 0; let n = 0; g.render(59); o.first = s.steps.length === o.left; while (s.steps.length && n < 60) { const was = s.steps.length; g.render(60 + n / 60); if (was - s.steps.length !== 1 && s.steps.length - was !== 1) o.jump = true; n++; } o.n = n; o.set = s.mid.set.length; H.setup('hall', 8, 19); H.setup('grotto', 8, 19); o.same = g.art.scene === s && !s.steps.length; return o;
  });
  check('방 풍경을 한 장면에 한 조각씩 만들고 되돌아오면 다시 씀', parts2.left > 1 && parts2.first && parts2.far && !parts2.jump && parts2.n <= parts2.left + 2 && parts2.set > 1 && parts2.same, JSON.stringify(parts2));

  // 222. 천장 구멍의 가로 이음선: 구멍 안쪽 밝기가 위에서 아래로 이어짐 (칼로 자른 듯 뛰지 않음)
  {
    const jump = [];
    for (const [id, px] of [['mine3', 14], ['kiln2', 40], ['cave', 20], ['grotto', 20]]) {
      const hole = await page.evaluate(([id, px]) => { const g = window.__game; H.setup(id, px, window.WORLD.rooms[id].h - 3); while (g.art.scene.step()); for (let i = 0; i < 30; i++) { g.P.inv = 9; g.frames(1); } for (let i = 0; i < 8; i++) g.render(30 + i / 30); const r = g.grid[0]; let a = r.indexOf('.'), b = a; while (r[b + 1] === '.') b++; return { x: a * 24 - g.cam.x + 14, w: (b - a + 1) * 24 - 28, y: g.cam.y }; }, [id, px]);
      const png = (await page.screenshot({ scale: 'css' })).toString('base64');
      jump.push([id, await page.evaluate(async ([b, h]) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = 960; c.height = 540; const k = c.getContext('2d'); k.drawImage(im, 0, 0, 960, 540); const x = Math.max(0, Math.round(h.x)), w = Math.min(Math.round(h.w), 960 - x), D = k.getImageData(x, 0, w, 96).data, L = (x, y) => { const q = (y * w + x) * 4; return 0.299 * D[q] + 0.587 * D[q + 1] + 0.114 * D[q + 2]; }; let m = 0; for (let y = 34; y < 66; y++) { const d = []; for (let i = 0; i < w; i++) d.push(L(i, y + 1) - L(i, y)); d.sort((a, b) => a - b); m = Math.max(m, Math.abs(d[w >> 1])); }   /* 가운데값: 구멍에 걸친 작은 물건은 빼고 온 폭의 선만 */ return +m.toFixed(1); }, [png, hole])]);
    }
    check('천장 구멍에 가로로 잘린 밝기 선이 없음', jump.every(q => q[1] < 4.5), JSON.stringify(jump));
  }

  // 223. 중간 풍경이 조각 밖으로 잘리지 않음: 표지물 모두와 발치의 띠 (가마 연기·수정 끝)
  const cut = await page.evaluate(() => {
    const A = window.ART, B = A.MIDBOX, bad = [], top = f => { const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 640; const c = cv.getContext('2d', { willReadFrequently: true }); c.translate(500, 560); f(c); const D = c.getImageData(0, 0, 1000, 640).data; let y0 = 640, x0 = 1000, x1 = 0; for (let y = 0; y < 640; y++) for (let x = 0; x < 1000; x++) if (D[(y * 1000 + x) * 4 + 3] > 8) { if (y < y0) y0 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; } return { up: 560 - y0, side: Math.max(500 - x0, x1 - 500) }; }; let n = 0, most = 0;
    for (const name in A.LAND) { const q = top(c => A.LAND[name](c, { ...A.palette(A.THEMES.mine, 0), q: [] }, A.rng('t'))); n++; most = Math.max(most, q.up); if (q.up > B.h * B.foot - 4 || (q.side > 268 && name !== 'ledge')) bad.push([name, q.up, q.side]); }   // 턱(ledge)은 벽에 붙어 화면 밖에서 끝남
    let low = 0; for (const k in A.THEMES) { const r = A.rng('b' + k), K = A.palette(A.THEMES[k], 0); for (let i = 0; i < 12; i++) low = Math.max(low, top(c => A.brushAt(c, K, A.THEMES[k], 0, 0, r)).up); } return { n, most, low, room: B.under, bad };
  });
  check('표지물과 발치의 수정이 조각 높이에서 잘리지 않음', !cut.bad.length && cut.n > 30 && cut.low < cut.room - 4, JSON.stringify(cut));

  // 224. 흰 사슴의 월식은 이름 글을 가리지 않음. 여덟 보스의 분노도 저마다 다른 그림이고 길이는 그대로
  const rages = await page.evaluate(() => {
    const g = window.__game, S = window.ART.stage, o = { hit: 0, bad: [], drawn: 0 }; for (let x = 40; x <= 920; x += 20) { const q = S.eclipse({ x, y: 400 }), r = q.R + 66; if (q.X + r > 250 && q.X - r < 710) o.hit++; }
    const c = document.createElement('canvas').getContext('2d'), K = Object.keys(g.RAGE), T0 = 1.8, POP = 0.55; o.kinds = new Set(K.map(k => String(S.rage[k]))).size; o.n = K.length; for (const k of K) try { for (let q = 0.02; q < T0; q += 0.05) { S.rage[k](c, { x: 600, y: 420, cx: 600, gy: 470, surf: 408, q, k: Math.min(1, q / POP), e: q - POP, out: q < POP ? 0 : 1, col: g.RAGE[k].col, time: 3 + q, b: { face: 1 }, cam: { x: 0, y: 0 } }); o.drawn++; } } catch (e) { o.bad.push(k + ': ' + e.message); }
    H.setup('throne', 14, 19); g.S.bossDead = false; g.loadRoom('throne', { x: 14, y: 19 }); g.cancelTransition(); g.boss.state = 'idle'; g.enrage(g.boss, 'boss'); o.len = g.boss.rage; return o;
  });
  check('월식이 보스 이름을 비켜 뜨고, 여덟 보스의 분노가 저마다 다름', rages.hit === 0 && rages.n === 8 && rages.kinds === 8 && !rages.bad.length && rages.len === 1.8, JSON.stringify(rages));

  // 225. 처치 조각: 적마다 정해진 재료로 다섯 갈래, 조각 수는 정해진 만큼, 사라지면 남지 않음
  const debris = await page.evaluate(() => {
    const g = window.__game, S = window.ART.stage, T = ['C', 'F', 'S', 'K', 'Y', 'L', 'Q', 'Z', 'V', 'E', 'J', 'A', 'T', 'g', 'i', 'n', 'jar', 'stove', 'lamp'], o = { kinds: new Set(T.map(t => S.bits(t, 'forest')[0])).size, plain: T.filter(t => S.bits(t, 'forest') === undefined).length, mine: S.bits('C', 'mine')[0] };
    H.setup('hall', 12, 19); g.killEnemy({ type: 'C', x: 400, y: 380, w: 24, h: 16, hp: 0, drop: 0 }); g.render(5); o.n = g.parts ? g.parts.filter(q => q.k).length : -1; H.run(90); g.render(6); o.left = g.parts ? g.parts.filter(q => q.k).length : -1; return o;
  });
  check('처치 조각이 적의 재료에 따라 다르고 곧 사라짐', debris.kinds === 5 && debris.mine === 'gem' && debris.n === 15 && debris.left === 0, JSON.stringify(debris));
