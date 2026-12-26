  // 230. 타이틀과 멈춤: 키·마우스·패드로 고르고 정하고 닫음. 글이 화면 안에 있고 서로 겹치지 않음
  await page.evaluate(require('./pad.js')); await page.evaluate(require('./ui-help.js'));
  const ti = await page.evaluate(() => {
    const g = window.__game, o = {}; g.cancelTransition(); g.mode = 'title'; UT.draw(3); const i0 = g.titleIdx; H.tap('down'); o.key = g.titleIdx === i0 + 1; H.tap('up'); o.back = g.titleIdx === i0; o.bad = UT.bad(); UT.over('설정'); UT.draw(1); o.over = g.titleIdx; UT.press('설정'); o.set = !document.querySelector('#tune').hidden; g.toggleTune(false);
    PAD.on(); PAD.tap(12); o.pad = g.titleIdx; PAD.tap(13); o.pad2 = g.titleIdx;
    H.setup('hall', 12, 19, { bossDead: true }); H.tap('pause'); UT.draw(2); o.pauseBad = UT.bad(); const p0 = g.pauseIdx; H.tap('down'); o.pk = g.pauseIdx === p0 + 1; UT.press('지도'); g.frames(1); o.pm = g.mode; H.tap('map'); g.mode = 'pause'; g.frames(1); PAD.tap(1); g.frames(2); o.pp = g.mode; return o;
  });
  check('타이틀: 키·마우스·패드로 고르고, 글이 겹치지 않음', ti.key && ti.back && ti.over >= 2 && ti.set && ti.pad !== ti.pad2 && !ti.bad.length, JSON.stringify(ti));
  check('멈춤: 키로 고르고 마우스로 열고 패드로 닫음', ti.pk && ti.pm === 'map' && ti.pp === 'play' && !ti.pauseBad.length, JSON.stringify(ti));

  // 231. 화면 글에 가운뎃점과 긴 줄표가 없음 (캔버스·설정 창·표지판, 한국어와 영어)
  await page.evaluate(require('./ui-help.js'));
  const dots = await page.evaluate(async () => {
    const g = window.__game, P = window.PLATFORM, L = g.L10N, out = [], BAD = /[·—]/, wait = () => new Promise(r => setTimeout(r, 30)); let n = 0; const look = at => { for (const t of UT.texts()) { n++; if (BAD.test(t.s)) out.push(`${at}: ${t.s}`); } };
    for (const lang of ['ko', 'en']) {
      L.set(lang); H.setup('start', 12, 19); g.mode = 'title'; look('타이틀'); for (const k of ['slots', 'ach', 'credits']) { P.open(k); look(k); P.close(); }
      for (const d of Object.values(g.DIFFS || {})) if (BAD.test(L.t(d.desc))) out.push(d.desc);
      const o = { bossDead: true, wardenDead: true, owlDead: true, fenDead: true, thread: true, dash: true, ember: true, glide: true, vine: true, shade: true, shards: 60, owned: Object.keys(window.WORLD.sigils), rests: { start: true, mine1: true } };
      H.setup('hall', 12, 19, o); look('놀이'); H.tap('pause'); look('멈춤'); g.mode = 'play'; H.tap('map'); look('지도'); g.mode = 'play';
      H.tap('journal'); for (let i = 0; i < 4; i++) { look('기록장'); H.tap('skill'); } g.mode = 'play'; UT.bench('start', o); for (let i = 0; i < 20; i++) { if (i % 6 === 0) look('휴식처'); H.tap('right'); } H.tap('pause');
      for (const id in window.WORLD.rooms) for (const t of window.WORLD.rooms[id].texts || []) { n++; for (const s of [t.str, t.alt]) if (s && BAD.test(L.t(s))) out.push(`${id}: ${L.t(s)}`); }
      for (const s of Object.values(window.WORLD.sigils)) if (BAD.test(L.t(s.desc))) out.push(s.desc);
      g.toggleTune(true); await wait(); if (BAD.test(document.querySelector('#tune').innerText)) out.push('설정: ' + document.querySelector('#tune').innerText.split('\n').filter(s => BAD.test(s)).join()); g.toggleTune(false);
    } L.set('ko'); g.ST.journal.tab = 0; await wait(); return { out, n };
  });
  check('화면 글에 가운뎃점(·)과 긴 줄표(—)가 없음', !dots.out.length && dots.n > 300, JSON.stringify(dots));

  // 232. 휴식처: 문양 17개가 한 화면에 들어가고, 키·마우스·패드로 꽂고 빼고 일어남
  await page.evaluate(require('./pad.js')); await page.evaluate(require('./ui-help.js'));
  const be = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, all = Object.keys(W.sigils), more = []; for (let i = 0; all.length + more.length < 17; i++) { const id = 'zz' + i; W.sigils[id] = { name: '시험 문양 ' + i, cost: 1, desc: '검사에서만 쓰는 문양' }; more.push(id); }
    const owned = all.concat(more), o = { n: owned.length, rooms: 0, bad: [] };
    const fit = id => { const L = g.benchLayout, R = L.rows; if (g.mode !== 'bench') return o.bad.push(id + ' 안 열림'); if (R.length < owned.length + 1) o.bad.push(id + ' 줄 ' + R.length); for (const [i, r] of R.entries()) { if (r.x < 0 || r.y < 0 || r.x + r.w > 960 || r.y + r.h > 540) o.bad.push(`${id} 밖 ${i}`); for (const q of R.slice(i + 1)) if (Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x) > 1 && Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y) > 1) o.bad.push(`${id} 겹침 ${i}`); } const t = UT.bad(); if (t.length) o.bad.push(id + ' ' + t.slice(0, 3).join()); };
    for (const id in W.rooms) if (W.rooms[id].ents.some(e => e.type === 'R')) { UT.bench(id, { owned, thread: true, rests: { start: true, mine1: true } }); fit(id); o.rooms++; H.tap('pause'); }
    UT.bench('start', { owned }); H.tap('right'); H.tap('confirm'); o.key = g.S.equipped.join(); H.tap('confirm'); o.off = g.S.equipped.join(); const r = g.benchLayout.rows[3]; UT.click(r.x + r.w / 2, r.y + r.h / 2); g.frames(1); o.mouse = g.S.equipped.join(); PAD.on(); PAD.tap(15); PAD.tap(0); o.pad = g.S.equipped.length; UT.press('일어나기'); g.frames(2); o.up = g.mode; for (const id of more) delete W.sigils[id]; return o;
  });
  check('휴식처: 문양을 열일곱 넘게 모아도 어느 휴식처에서나 겹치지 않고 들어감', be.n >= 17 && be.rooms > 8 && !be.bad.length, JSON.stringify(be));
  check('휴식처: 키·마우스·패드로 꽂고 빼고, 마우스로 일어남', be.key && be.off === '' && be.mouse && be.mouse !== be.key && be.pad === 2 && be.up === 'play', JSON.stringify(be));

  // 233. 놀이 화면: 체력 실·돈·기술 글이 다른 글과 겹치지 않음
  await page.evaluate(require('./ui-help.js'));
  const hu = await page.evaluate(() => {
    const g = window.__game, o = { bad: [], rooms: 0 }, full = { maxHp: 9, shards: 9999, dash: true, claw: true, djump: true, ember: true, glide: true, vine: true, shade: true, bossDead: true };
    const L = Object.keys(window.WORLD.rooms).filter(id => (window.WORLD.rooms[id].texts || []).length); for (const id of L.filter((k, i) => i % Math.ceil(L.length / 14) === 0)) { const r = window.WORLD.rooms[id], t = r.texts[0]; H.setup(id, Math.max(2, Math.min(r.w - 3, Math.round(t.x))), Math.min(r.h - 3, Math.round(t.y) + 3), full); window.PLATFORM.news.length = 0; g.banner && (g.banner.t = 0); UT.draw(9); const b = UT.bad(UT.texts(), { scroll: 1 }); if (b.length) o.bad.push(id + ' ' + b[0]); o.rooms++; }
    return o;
  });
  check('놀이 화면: 방마다 체력 실과 표지판 글이 겹치지 않음', hu.rooms > 9 && !hu.bad.length, JSON.stringify(hu));

  // 234. 지도와 실뿌리 길: 키·마우스·패드로 넘기고, 확대하고, 닫음
  await page.evaluate(require('./pad.js')); await page.evaluate(require('./ui-help.js'));
  const mp = await page.evaluate(() => {
    const g = window.__game, W = window.WORLD, o = {}, visited = Object.fromEntries(Object.keys(W.mapLayout).map(k => [k, true])), S = { visited, bossDead: true, wardenDead: true, thread: true, rests: { start: true, mine1: true, sky1: true } };
    H.setup('hall', 12, 19, S); H.tap('map'); UT.draw(20); o.mode = g.mode; o.bad = UT.bad(); const z0 = g.mapView.tz; UT.press('확대'); g.frames(1); o.zoom = g.mapView.tz > z0; H.tap('dash'); o.out = Math.abs(g.mapView.tz - z0) < 0.05; const s0 = g.mapView.st; H.tap('skill'); o.tabKey = g.mapView.st !== s0; UT.press('한 장으로'); g.frames(1); o.tab = g.mapView.st; UT.press('닫기'); g.frames(2); o.close = g.mode;
    H.tap('map'); PAD.on(); PAD.tap(1); g.frames(2); o.padClose = g.mode; H.setup('hall', 12, 19, S); g.S.met.mapN = 0; const words = () => UT.texts().some(t => t.s === '남은 물건'); o.leg = []; for (let i = 0; i < 3; i++) { H.tap('map'); UT.draw(1); o.leg.push(words()); H.tap('map'); }
    UT.bench('start', S); H.tap('up'); H.tap('up'); H.tap('confirm'); UT.draw(3); o.thread = g.mode; o.tbad = UT.bad(); UT.press('닫기'); g.frames(2); o.tclose = g.mode; return o;
  });
  check('지도: 확대·축소·나눔을 키와 마우스로, 닫기는 마우스와 패드로. 글이 겹치지 않음', mp.mode === 'map' && mp.zoom && mp.out && mp.tabKey && mp.tab === 0 && mp.close === 'play' && mp.padClose === 'play' && !mp.bad.length, JSON.stringify(mp));
  check('지도 풀이글은 처음 두 번만', mp.leg.join() === 'true,true,false', JSON.stringify(mp.leg));
  check('실뿌리 길: 열리고 마우스로 닫힘. 글이 겹치지 않음', mp.thread === 'thread' && mp.tclose === 'bench' && !mp.tbad.length, JSON.stringify(mp));

  // 235. 저장 칸·업적·제작 정보·물어보기: 키·마우스로 고르고 닫음. 두 언어 모두 글이 겹치지 않음
  await page.evaluate(require('./ui-help.js'));
  const sl = await page.evaluate(() => {
    const g = window.__game, P = window.PLATFORM, L = g.L10N, o = { bad: [] }, keep = {}; for (const n of [1, 2, 3]) keep[n] = localStorage.getItem(P.slotKey(n)); localStorage.setItem(P.slotKey(1), JSON.stringify({ ...g.newSave(), time: 5000, maxHp: 9, wardenDead: true, bench: { room: 'mine1', x: 4, y: 19 } })); localStorage.setItem(P.slotKey(2), JSON.stringify({ ...g.newSave(), time: 90000, bossDead: true }));
    g.mode = 'title'; for (const lang of ['ko', 'en']) { L.set(lang); for (const k of ['slots', 'ach', 'credits']) { P.open(k); UT.draw(2); const b = UT.bad(); if (b.length) o.bad.push(lang + k + ' ' + b.slice(0, 2).join()); H.tap('down'); H.tap('down'); const b2 = UT.bad(); if (b2.length) o.bad.push(lang + k + '2 ' + b2.slice(0, 2).join()); P.close(); } } L.set('ko');
    P.open('slots'); UT.draw(1); UT.press('지우기'); UT.draw(1); o.ask = UT.texts().some(t => t.s === '1번 칸을 지울까요?'); { const T = UT.texts(); o.askBad = UT.bad(T.slice(T.findIndex(t => t.s === '1번 칸을 지울까요?'))); } UT.press('그만두기'); UT.draw(1); o.kept = !!localStorage.getItem(P.slotKey(1)) && !UT.texts().some(t => t.s === '1번 칸을 지울까요?'); UT.press('닫기'); o.closed = !P.screen;
    P.open('ach'); const a = () => UT.texts().map(t => t.s).join('|'), a0 = a(); H.tap('down'); o.move = a() !== a0; UT.press('닫기'); o.closed2 = !P.screen; P.open('credits'); H.tap('pause'); o.closed3 = !P.screen; for (const n in keep) keep[n] == null ? localStorage.removeItem(P.slotKey(n)) : localStorage.setItem(P.slotKey(n), keep[n]); return o;
  });
  check('저장 칸·업적·제작 정보: 두 언어 모두 글이 화면 안에 있고 겹치지 않음', !sl.bad.length && !sl.askBad.length, JSON.stringify(sl));
  check('저장 칸 지우기는 물어보고, 그만두면 남음. 닫기는 어디서나 같은 말', sl.ask && sl.kept && sl.closed && sl.closed2 && sl.closed3 && sl.move, JSON.stringify(sl));

  // 236. 기록장·대화·결과: 키와 마우스로 넘기고 닫음. 글이 겹치지 않음
  await page.evaluate(require('./ui-help.js'));
  const jr = await page.evaluate(() => {
    const g = window.__game, L = g.L10N, o = { bad: [] }; for (const lang of ['ko', 'en']) { L.set(lang); H.setup('start', 12, 19, { bossDead: true }); const st = g.S.story; for (const m of window.STORY.MEMS) st.mem[m.id] = 1; for (const k of ['blink', 'post', 'moro', 'glove', 'bell', 'simmer']) st.met[k] = 1; for (const q in window.STORY.TEXT.QUESTS) st.q[q] = 1; H.tap('journal'); for (let i = 0; i < 4; i++) { const b = UT.bad(); if (b.length) o.bad.push(lang + i + ' ' + b.slice(0, 2).join()); H.tap('skill'); } H.tap('journal'); g.frames(2); } L.set('ko');
    H.setup('start', 12, 19, { bossDead: true }); g.ST.journal.tab = 0; H.tap('journal'); o.open = g.mode; UT.press('부탁'); o.tab = UT.texts().some(t => t.s === '아직 맡은 부탁이 없다'); g.ST.journal.tab = 0; UT.press('닫기'); g.frames(2); o.close = g.mode;
    const q = window.STORY.SPOTS.blink[2]; H.setup(q.room, q.x - 1, q.y, { bossDead: true }); g.frames(10); H.tap('up'); g.frames(120); o.talk = g.mode; o.talkBad = UT.bad(); for (let i = 0; i < 12 && !UT.texts().some(t => t.s.startsWith('(')); i++) { H.tap('dash'); g.frames(3); } o.askBad = UT.bad(); o.ask = UT.texts().filter(t => t.s.startsWith('(')).length; return o;
  });
  check('기록장: 네 갈래 모두 두 언어로 글이 겹치지 않고, 마우스로 넘기고 닫음', !jr.bad.length && jr.open === 'journal' && jr.tab && jr.close !== 'journal', JSON.stringify(jr));
  check('대화: 말과 고를 말이 겹치지 않음', jr.talk === 'talk' && !jr.talkBad.length && !jr.askBad.length && jr.ask >= 2, JSON.stringify(jr));

  // 237. 설정 창: 갈래와 값을 마우스·키로 고르고, 지금 값에 밑줄이 하나씩만. 좁은 휴대폰에서도 글이 창 밖으로 나가지 않음
  const se = await page.evaluate(() => {
    const g = window.__game, o = { over: [] }; H.setup('start', 12, 19); g.toggleTune(true); const el = document.querySelector('#tune'); for (const t of ['게임', '소리', '조작', '접근성']) { el.querySelector(`[data-go="${t}"]`).click(); for (const b of el.querySelectorAll('section:not([hidden]) .kr, section:not([hidden]) .tr')) if (b.scrollWidth > b.clientWidth + 1) o.over.push(t + b.innerText.slice(0, 12)); }
    el.querySelector('[data-go="접근성"]').click(); const G = [...el.querySelectorAll('section:not([hidden]) .seg')]; o.one = G.every(s => s.querySelectorAll('.on').length === 1); G[0].querySelectorAll('button')[1].click(); o.pick = g.PF.opt.shake; G[0].querySelectorAll('button')[0].click(); document.querySelector('#tune-close').click(); o.closed = el.hidden; return o;
  });
  check('설정: 갈래마다 글이 줄 안에 있고, 고른 값은 하나, 닫기로 닫힘', !se.over.length && se.one && se.pick === 0.4 && se.closed, JSON.stringify(se));

  // 238. 터치: 안 얻은 기술 단추는 없고, 공격과 점프가 가장 크고, 나그네가 단추 밑에 오면 옅어짐
  const tp = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await tp.route(/^https?:/, r => r.abort()); await tp.addInitScript(() => { try { localStorage.setItem('sporewood-hello-v1', '1'); } catch (e) { /* 막힌 창 */ } }); await tp.goto(page.url()); await tp.waitForFunction(() => window.__game);
  const tk = await tp.evaluate(() => {
    const g = window.__game, o = {}, vis = () => [...document.querySelectorAll('#touch .acts button')].filter(b => getComputedStyle(b).visibility !== 'hidden').map(b => b.dataset.a).sort().join(); g.manual = true; g.newGame(); g.loadRoom('start', { x: 12, y: 19 }); g.cancelTransition(); g.frames(5); g.render(20); o.none = vis(); Object.assign(g.S, { dash: true, ember: true, shade: true }); g.render(21); o.all = vis();
    const w = a => document.querySelector(`#touch [data-a="${a}"]`).getBoundingClientRect().width; o.big = Math.min(w('attack'), w('jump')) > 1.25 * Math.max(w('dash'), w('heal'), w('skill'), w('shade')); const ink = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 200); o.pics = [...document.querySelectorAll('#touch canvas')].every(ink);
    g.render(22); o.far = document.querySelector('.acts').classList.contains('thru'); g.P.x = g.cam.x + 80; g.render(23); o.near = document.querySelector('.pad').classList.contains('thru'); return o;
  });
  await tp.close();
  check('터치 단추: 얻은 기술만, 그림으로, 공격과 점프가 크고, 나그네 앞에서는 옅어짐', tk.none === 'attack,heal,jump' && tk.all === 'attack,dash,heal,jump,shade,skill' && tk.big && tk.pics && !tk.far && tk.near, JSON.stringify(tk));

  // 239. 얻은 것과 이름표: 뜬 동안 표지판은 비켜 주고, 다른 글과 겹치지 않음
  await page.evaluate(require('./ui-help.js'));
  const po = await page.evaluate(() => {
    const g = window.__game, L = g.L10N, o = { bad: [] }; for (const lang of ['ko', 'en']) { L.set(lang); for (const id of ['start', 'hall', 'cave']) { H.setup(id, 6, 19, { maxHp: 9 }); window.PLATFORM.news.length = 0; UT.draw(20); g.showPopup('바람의 날개', '[dash] 바람처럼 내닫는다. 공중에서도 한 번 된다.', g.itemArt('D')); UT.draw(24); const b = UT.bad(); if (b.length) o.bad.push(lang + id + ' ' + b.slice(0, 2).join()); } } L.set('ko'); return o;
  });
  check('얻은 것을 알리는 동안 다른 글과 겹치지 않음 (두 언어)', !po.bad.length, JSON.stringify(po));

  // 240. 칼 기술을 얻는 창과 중간 보스 막대: 키 그림이 든 글도, 모르는 [글자]가 든 글도 멈추지 않고 그려짐. 이름과 막대가 화면 안에
  await page.evaluate(require('./ui-help.js'));
  const pb = await page.evaluate(() => {
    const g = window.__game, L = g.L10N, o = { err: [], bad: [], names: [], got: [] };
    for (const lang of ['ko', 'en']) { L.set(lang);
      for (const [room, name] of [['cave2', 'dew'], ['ember5', 'skim']]) { const r = window.GROWTH.LIST.find(v => v.id === name), [id, at] = r.key.split(':'), [x, y] = at.split(',').map(Number); H.setup(id, x, y, { dash: true, claw: true, djump: true, ember: true, bossDead: true }); g.GR.take({ type: 'G', x, y, key: r.key }); try { for (let i = 0; i < 4; i++) g.render(3 + i / 10); o.bad.push(...UT.bad()); o.got.push(UT.texts().some(t => t.s === L.t(r.name))); } catch (e) { o.err.push(lang + name + ' ' + e.message); } g.cancelTransition(); }
      H.setup('start', 12, 19); g.showPopup('시험', '[Z] 모르는 단추'); try { g.render(5); } catch (e) { o.err.push('모르는 단추 ' + e.message); } g.cancelTransition();
      for (const [room, x, name] of [['kiln9', 6, '흙타래'], ['moon7', 10, '겹귀']]) { H.setup(room, x, 19, { maxHp: 7, bossDead: true, crabDead: true }); for (let i = 0; i < 900; i++) { const b = g.bossList().find(Boolean); g.P.inv = 9; g.P.hp = 7; if (b && b.state === 'sleep') g.P.x += 2; g.frames(1); if (i % 20 === 0) g.render(5 + i / 60); if (b && !['sleep', 'wake'].includes(b.state) && !g.ST.caps.length && i > 500) break; } for (let i = 0; i < 60; i++) g.render(30 + i / 60); const t = UT.texts().find(v => v.s === L.t(name) && v.y > 480); o.names.push(!!t && t.y + t.h < 540); }
    } L.set('ko'); H.setup('start', 12, 19); return o;
  });
  check('칼 기술 획득 창과 중간 보스 막대가 두 언어로 그려짐', !pb.err.length && !pb.bad.length && pb.names.join() === 'true,true,true,true' && pb.got.every(Boolean), JSON.stringify(pb));
