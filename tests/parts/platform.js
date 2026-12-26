  // 100. 게임패드: 이동·점프·연속 공격·위아래 베기·대시·회복, 화면 안내가 패드 단추로, 키를 누르면 되돌아옴
  await page.evaluate(require('./pad.js'));
  const gp = await page.evaluate(() => {
    const g = window.__game, P = g.P, o = {}; g.binds = g.KEYSETS['기본']; H.setup('hall', 12, 19, { dash: true, ember: true, shade: true }); PAD.on(); o.before = g.lab('jump');
    const x = P.x; PAD.stick(0.15, 0); H.run(20); o.dead = Math.abs(P.x - x); PAD.stick(0.6, 0.1); H.run(20); o.walk = P.x - x > 30; PAD.stick(0, 0); H.run(10); o.stop = Math.abs(P.vx) < 1;
    PAD.set(14, 1); H.run(12); o.dpad = P.vx < 0; PAD.set(14, 0); H.run(5);
    PAD.set(0, 1); H.run(8); o.jump = !P.onGround && P.vy < 0; PAD.stick(0, 1); PAD.set(2, 1); H.run(2); o.down = P.atkDir; PAD.set(2, 0); PAD.set(0, 0); PAD.stick(0, 0); H.run(80);
    PAD.stick(0.3, -0.9); H.run(1); PAD.set(2, 1); H.run(2); o.up = P.atkDir; PAD.stick(0, 0); let n = 0, was = P.atkCd; for (let i = 0; i < 90; i++) { H.run(1); if (P.atkCd > was) n++; was = P.atkCd; } o.hold = n; PAD.set(2, 0); H.run(40); was = P.atkCd; o.rest = was;
    PAD.stick(1, 0); H.run(8); o.diag = (PAD.stick(0.9, -0.4), H.run(2), g.held.up); PAD.stick(0, 0); H.run(4);
    PAD.set(7, 0.6); H.run(2); o.dash = P.dashT > 0; PAD.set(7, 0); H.run(60); P.hp = 3; P.gauge = 99; PAD.set(6, 1); H.run(70); o.heal = P.hp; PAD.set(6, 0); H.run(4); o.healOff = P.healT;
    o.labs = ['jump', 'attack', 'dash', 'skill', 'shade', 'heal', 'up'].map(g.lab).join(); PAD.on('DualSense 054c'); PAD.tap(10); o.ps = g.lab('jump') + g.lab('dash'); PAD.on('Pro Controller 057e'); PAD.tap(10); o.nin = g.lab('jump');
    P.inv = 0; g.PF.setOpt('rumble', 1); window.RUMBLE = []; P.hp -= 1; H.run(1); o.rumble = RUMBLE.length; g.PF.setOpt('rumble', 0); P.hp -= 1; H.run(1); o.quiet = RUMBLE.length === o.rumble; g.PF.setOpt('rumble', 1); return o;
  });
  check('패드로 걷기·십자키·점프·대시·회복, 스틱을 살짝 건드린 것은 무시', gp.dead < 1 && gp.walk && gp.stop && gp.dpad && gp.jump && gp.dash && gp.heal === 4 && gp.healOff === 0, JSON.stringify(gp));
  check('패드 공격: 누르고 있으면 이어서, 스틱 위·아래로 방향, 비스듬히 달릴 때는 위가 아님', gp.hold >= 3 && gp.hold <= 5 && gp.up === 'up' && gp.down === 'down' && !gp.diag, JSON.stringify(gp));
  check('화면 안내가 패드 단추로 (Xbox·PS·닌텐도), 진동은 끌 수 있음', gp.before === 'Space' && gp.labs === 'A,X,B,Y,LB,LT,↑' && gp.ps === '✕○' && gp.nin === 'B' && gp.rumble === 1 && gp.quiet, JSON.stringify(gp));
  await page.keyboard.press('KeyV'); check('키보드를 누르면 안내도 키보드로', await page.evaluate(() => window.__game.lab('jump')) === 'Space');

  // 101. 패드만으로 모든 메뉴: 타이틀 → 저장 칸 → 놀기 → 멈춤 → 지도(옮기기·확대) → 휴식처 → 설정 → 업적 → 타이틀 → 엔딩
  await page.evaluate(require('./pad.js'));
  const pm = await page.evaluate(() => {
    const g = window.__game, o = {}; localStorage.removeItem('sporewood-slot2-v1'); H.setup('start', 6, 19, { owned: ['1', '2'], equipped: [] }); g.saveGame(); PAD.on(); PAD.tap(9); o.pause = g.mode;
    for (let i = g.PAUSE_OPTS.findIndex(q => q[0] === 'map'); i > 0; i--) PAD.tap(13); PAD.tap(0); o.map = g.mode; g.render(1); PAD.stick(1, 0); for (let i = 0; i < 6; i++) { H.run(1); g.render(1 + i * 0.04); } o.pan = g.held.right; PAD.stick(0, 0); PAD.tap(7); H.run(1); PAD.tap(1); o.mapOff = g.mode;
    PAD.tap(8); o.sel = g.mode; PAD.tap(8); o.selOff = g.mode; const r = g.room.ents.find(e => e.type === 'R'); g.loadRoom('start', { x: r.x, y: r.y }); g.clearEnemies(); H.run(8); PAD.tap(12); o.bench = g.mode; PAD.tap(0); o.eq = g.S.equipped.join(); PAD.tap(0, 1); o.benchOff = g.mode; o.eq2 = g.S.equipped.join();
    const tune = document.getElementById('tune'); const item = k => { const n = g.PAUSE_OPTS.findIndex(q => q[0] === k); while (g.pauseIdx !== n) PAD.tap(13); PAD.tap(0); }; PAD.tap(9); item('tune'); o.set = tune.hidden === false; const v = g.AU.vol.music, all = g.AU.master(); PAD.tap(5, 14); o.tab = document.querySelector('[data-go].on').dataset.go; o.vol = g.AU.master() < all; PAD.tap(15, 13, 14); o.vol = o.vol && g.AU.master() === all && g.AU.vol.music < v; PAD.tap(15); PAD.tap(5, 5, 15); o.shake = g.PF.opt.shake; PAD.tap(14); o.shakeBack = g.PF.opt.shake; PAD.tap(1); o.setOff = tune.hidden && g.mode === 'pause';
    item('ach'); o.ach = g.PF.screen; PAD.tap(13, 15, 1); o.achOff = g.PF.screen === null && g.mode === 'pause'; item('title'); H.run(60); o.title = g.mode;
    PAD.tap(13, 0); o.slots = g.PF.screen; PAD.tap(1, 12, 12, 0); o.items = g.titleIdx; o.scr2 = g.PF.screen; PAD.tap(1); while (g.titleIdx) PAD.tap(12); PAD.tap(0); H.run(60); o.play = g.mode;
    g.S.hartDead = true; g.startEnding(); g.endT = 99; PAD.tap(15); g.endT = 99; PAD.tap(0); H.run(60); o.end = g.mode; PAD.off(); H.run(1); return o;
  });
  check('패드만으로 멈춤·지도·휴식처', pm.pause === 'pause' && pm.map === 'map' && pm.pan && pm.mapOff === 'play' && pm.sel === 'map' && pm.selOff === 'play' && pm.bench === 'bench' && pm.eq === '1' && pm.eq2 === '' && pm.benchOff === 'play', JSON.stringify(pm));
  check('패드만으로 설정: 칸 옮기기·음량·단추 고르기·닫기', pm.set && pm.tab === '소리' && pm.vol && pm.shake === 0.4 && pm.shakeBack === 1 && pm.setOff, JSON.stringify(pm));
  check('패드만으로 업적·타이틀·저장 칸·이어하기·엔딩', pm.ach === 'ach' && pm.achOff && pm.title === 'title' && pm.slots === 'slots' && pm.play === 'play' && pm.end === 'title', JSON.stringify(pm));

  // 102. 패드 연결이 끊기거나 창을 벗어나면 자동 멈춤 (누르던 단추도 놓임), 패드 단추 바꾸기는 저장되고 겹치면 맞바꿈
  await page.evaluate(require('./pad.js'));
  const po = await page.evaluate(() => {
    const g = window.__game, o = {}; H.setup('start', 8, 19); PAD.on(); PAD.stick(1, 0); H.run(6); o.held = g.held.right; PAD.off(); H.run(1); o.mode = g.mode; o.rel = !g.held.right; o.lab = g.lab('jump'); o.msg = document.querySelector('#pf-toast').textContent;
    H.setup('start', 8, 19); H.hold('right'); window.dispatchEvent(new Event('blur')); o.blur = g.mode === 'pause' && !g.held.right; g.mode = 'bench'; window.dispatchEvent(new Event('blur')); o.keep = g.mode === 'bench';
    H.setup('start', 8, 19); PAD.on(); PAD.tap(10); g.toggleTune(true); g.PF.showTab('조작'); document.querySelector('[data-padbind="jump"]').click(); PAD.tap(2); o.swap = g.PF.padBinds.jump.join() === '2' && g.PF.padBinds.attack.join() === '0'; document.querySelector('[data-padbind="jump"]').click(); PAD.tap(9); o.cancel = g.PF.padBinds.jump.join() === '2' && !document.getElementById('tune').hidden;
    o.saved = JSON.parse(localStorage.getItem('sporewood-pad-v1')).jump.join() === '2'; g.toggleTune(false); H.run(2); PAD.set(2, 1); H.run(6); o.jump = g.P.vy < 0; PAD.set(2, 0); g.toggleTune(true); document.querySelector('#pad-reset').click(); g.toggleTune(false); o.back = g.PF.padBinds.jump.join() === '0'; PAD.off(); H.run(1); return o;
  });
  check('패드가 빠지면 멈추고 알려 줌, 누르던 방향도 놓임', po.held && po.mode === 'pause' && po.rel && po.lab === 'Space' && /끊겨/.test(po.msg), JSON.stringify(po));
  check('창을 벗어나면 자동 멈춤 (놀고 있을 때만)', po.blur && po.keep, JSON.stringify(po));
  check('패드 단추 바꾸기: 맞바꿈·취소·저장·처음대로', po.swap && po.cancel && po.saved && po.jump && po.back, JSON.stringify(po));

  // 103. 저장 칸: 예전 저장은 1번 칸 그대로, 칸마다 따로 저장, 지우기는 두 번 확인
  const sl = await page.evaluate(() => {
    const g = window.__game, o = {}, K = c => { g.press(c); g.frames(1); g.release(c); g.frames(1); }; for (const k of ['sporewood-slot2-v1', 'sporewood-slot3-v1']) localStorage.removeItem(k); g.PF.setSlot(1);
    localStorage.setItem('sporewood-save-v1', JSON.stringify({ dash: true, maxHp: 6, time: 3725, deaths: 2, visited: { start: true }, got: { 'start:1,1': true }, bossDead: true, bench: { room: 'hall', x: 5, y: 19 } })); g.cancelTransition(); g.mode = 'title';
    const i1 = g.PF.slotInfo(1); o.old = [i1.room, g.PF.clock(i1.time), i1.hp, i1.bosses.filter(Boolean).length].join(); o.empty = !g.PF.slotInfo(2); o.first = g.PF.titleItems()[0].label;
    g.PF.open('slots', true); o.fresh = g.PF.sel.row; K('confirm'); g.frames(60); o.intro = g.mode; K('dash'); g.frames(10); o.mode = g.mode; o.slot = g.PF.slot; g.S.shards = 77; g.saveGame(); o.two = JSON.parse(localStorage.getItem('sporewood-slot2-v1')).shards; o.oneSafe = JSON.parse(localStorage.getItem('sporewood-save-v1')).dash === true;
    g.mode = 'title'; g.PF.open('slots'); o.cur = g.PF.sel.row; K('up'); K('confirm'); g.frames(60); o.cont = g.room.id + g.P.hp + g.S.dash; o.slotBack = g.PF.slot;
    g.mode = 'title'; g.PF.open('slots'); K('down'); K('right'); K('right'); K('right'); K('confirm'); o.ask1 = !!g.PF.dialog; K('confirm'); o.no = !g.PF.dialog && !!g.PF.slotInfo(2); K('confirm'); K('right'); K('confirm'); o.ask2 = !!g.PF.dialog && !!g.PF.slotInfo(2); K('right'); K('confirm'); o.gone = !g.PF.slotInfo(2) && !!g.PF.slotInfo(1); K('pause'); o.closed = !g.PF.screen; return o;
  });
  check('예전 저장이 1번 칸으로 이어짐 (방·시간·체력·보스 표시)', sl.old === '갈림길,1:02:05,6,1' && sl.empty && sl.first === '이어하기' && sl.cont === 'hall6true' && sl.slotBack === 1, JSON.stringify(sl));
  check('새 게임은 빈 칸에, 칸마다 따로 저장', sl.fresh === 1 && sl.intro === 'scene' && sl.mode === 'play' && sl.slot === 2 && sl.two === 77 && sl.oneSafe && sl.cur === 1, JSON.stringify(sl));
  check('지우기: 기본은 그만두기, 두 번 확인해야 지워짐', sl.ask1 && sl.no && sl.ask2 && sl.gone && sl.closed, JSON.stringify(sl));

  // 104. 저장 내보내기·불러오기: 그대로 되살아나고, 깨진 글·엉뚱한 글은 거절하고 있던 저장을 지킴
  const ie = await page.evaluate(() => {
    const g = window.__game, o = {}; g.PF.setSlot(1); H.setup('hall', 6, 19, { shards: 321, owned: ['1'], deaths: 4 }); g.saveGame(); const t = g.PF.exportText(1); o.len = t.length; o.form = /^SPORE1\./.test(t);
    localStorage.removeItem('sporewood-save-v1'); o.ok = g.PF.importTo(3, t.slice(0, 40) + '\n  ' + t.slice(40)); const s = g.loadSave(3); o.back = [s.shards, s.owned.join(), s.deaths, g.PF.slot].join(); const keep = localStorage.getItem('sporewood-slot3-v1');
    o.bad = [t.slice(0, -9), t.replace(/.$/, 'A') + 'A', '안녕', '', 'SPORE1.x.e30='].map(v => g.PF.importTo(3, v)).join(); o.kept = localStorage.getItem('sporewood-slot3-v1') === keep;
    g.mode = 'title'; g.PF.open('slots'); g.press('right'); g.frames(1); g.release('right'); g.press('confirm'); g.frames(1); g.release('confirm'); const io = document.querySelector('#pf-io'); o.win = !!io && io.querySelector('textarea').value.startsWith('SPORE1.'); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); o.shut = !document.querySelector('#pf-io') && g.PF.screen === 'slots';
    g.PF.close(); localStorage.removeItem('sporewood-slot3-v1'); g.PF.setSlot(1); return o;
  });
  check('저장 글로 내보냈다가 다른 칸에 되살리기 (줄바꿈이 섞여도)', ie.form && ie.ok && ie.back === '321,1,4,3', JSON.stringify(ie));
  check('깨진 글은 거절하고 있던 저장은 그대로, 창은 Esc로 닫힘', ie.bad === 'false,false,false,false,false' && ie.kept && ie.win && ie.shut, JSON.stringify(ie));

  // 105. 설정 창: 플레이어용 네 칸만 보이고 개발용은 숨김, 놀다가 열면 멈췄다가 닫으면 이어짐, 방향키로 조작, 고른 값은 저장
  const st5 = await page.evaluate(() => {
    const g = window.__game, o = {}, k = c => document.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true, cancelable: true })); H.setup('start', 8, 19); g.PF.showTab('게임'); g.toggleTune(true); o.mode = g.mode;
    o.tabs = [...document.querySelectorAll('[data-go]')].filter(b => b.offsetParent).map(b => b.dataset.go).join(); o.dev = !document.querySelector('#tune-run').offsetParent && !document.querySelector('#snd-track').offsetParent;
    const L = () => document.activeElement.closest('[data-row]'); k('ArrowDown'); o.row = L().textContent.includes('글자 크기'); k('ArrowRight'); o.text = g.PF.opt.text; k('ArrowLeft'); k('KeyE'); k('KeyE'); k('KeyE'); k('ArrowDown'); k('ArrowRight'); o.flash = g.PF.flash; k('ArrowLeft'); k('ArrowDown'); k('ArrowRight'); o.heal = g.PF.opt.healTap; o.saved = JSON.parse(localStorage.getItem('sporewood-opts-v1')).healTap;
    o.still = !g.held.right && !g.pressed.right; k('Escape'); o.after = g.mode; o.shut = document.getElementById('tune').hidden;
    // 회복 한 번 누르기: 떼도 이어지고, 한 번 더 누르거나 움직이면 멈춤
    H.setup('start', 8, 19); const P = g.P; P.hp = 2; P.gauge = 99; H.tap('heal'); H.run(70); o.tap = P.hp; H.tap('heal'); H.run(3); o.off = P.healT === 0 && !g.held.heal; H.tap('heal'); H.run(3); const on = P.healT > 0; H.hold('right'); H.run(3); H.reset(); o.move = on && !g.held.heal; g.PF.setOpt('healTap', false);
    g.TUNE.run += 20; g.toggleTune(true); g.PF.showTab('조작'); o.odd = !!document.querySelector('#tune-back').offsetParent; document.querySelector('#tune-back').click(); o.fixed = g.TUNE.run === 250; g.toggleTune(false); return o;
  });
  check('설정 창: 게임·소리·조작·접근성만, 개발용 슬라이더와 소리 시험은 숨김', st5.tabs === '게임,소리,조작,접근성' && st5.dev, JSON.stringify(st5));
  check('놀다가 열면 멈추고 닫으면 이어짐, 방향키로 고르고 저장됨', st5.mode === 'pause' && st5.after === 'play' && st5.shut && st5.row && st5.text === 1.2 && st5.flash === 0.35 && st5.heal === true && st5.saved === true && st5.still, JSON.stringify(st5));
  check('회복 한 번 누르기: 떼도 이어지고 다시 누르거나 움직이면 멈춤', st5.tap >= 3 && st5.off && st5.move, JSON.stringify(st5));
  check('예전에 바꿔 둔 조작감은 알려 주고 되돌릴 수 있음', st5.odd && st5.fixed, JSON.stringify(st5));

  // 106. 업적: 저장 상태만 보고 달성, 한 번만 알림, 저장됨. 새 줄을 더해도 판정됨
  const ac = await page.evaluate(() => {
    const g = window.__game, F = g.PF, o = {}; for (const k in F.ach) delete F.ach[k]; F.news.length = 0; H.setup('start', 8, 19); F.checkAch(g.S); o.none = Object.keys(F.ach).length; o.n = F.ACH.length; o.ids = new Set(F.ACH.map(a => a.id)).size;
    g.S.dash = true; H.run(31); o.dash = !!F.ach.dash && F.news.length; H.run(31); o.once = F.news.length; o.saved = !!JSON.parse(localStorage.getItem('sporewood-ach-v1')).dash;
    const s = Object.assign(g.newSave(), { hartDead: true, ended: true, endTime: 7300, endDeaths: 0, diffMin: 1 }); F.checkAch(s); o.end = [!!F.ach.hart, !!F.ach.fast, !!F.ach.nodeath, !!F.ach.hard].join(); s.endTime = 7100; s.diffMin = 2; F.checkAch(s); o.end2 = [!!F.ach.fast, !!F.ach.hard].join();
    for (const a of F.ACH) { const p = a.prog(g.newSave()); if (!(p[1] > 0) || p[0] >= p[1]) (o.odd ||= []).push(a.id); }
    F.ACH.push({ id: 'zz', icon: 'star', name: '시험', desc: '시험', prog: v => [v.shards, 5] }); s.shards = 5; F.checkAch(s); o.add = !!F.ach.zz; F.ACH.pop(); delete F.ach.zz; F.news.length = 0;
    g.setDifficulty('도전'); H.setup('start', 8, 19); H.run(3); o.d2 = g.S.diffMin; g.setDifficulty('편하게'); H.run(2); g.setDifficulty('도전'); H.run(2); o.d0 = g.S.diffMin; g.setDifficulty('보통'); return o;
  });
  check('업적: 처음엔 없음 → 조건을 이루면 한 번 알리고 저장', ac.none === 0 && ac.n >= 15 && ac.ids === ac.n && ac.dash === 1 && ac.once === 1 && ac.saved && !ac.odd, JSON.stringify(ac));
  check('업적: 빠르게·안 쓰러지고·도전 난이도는 엔딩 때 값으로', ac.end === 'true,false,true,false' && ac.end2 === 'true,true' && ac.add && ac.d2 === 2 && ac.d0 === 0, JSON.stringify(ac));

  // 107. 언어: 영어로 바꾸면 캔버스·DOM 글이 바뀌고 되돌아오며, 숫자·이름이 섞인 글도 옮김. 빠진 글은 목록으로
  const tr = await page.evaluate(async () => {
    const g = window.__game, L = g.L10N, o = {}, c = g.canvas.getContext('2d'), wait = () => new Promise(r => setTimeout(r, 30)); g.toggleTune(true); const h = document.querySelector('#tune .th b'), ko = c.measureText('포자의 숲').width; L.set('en'); L.clearMissing(); await wait();
    o.dom = h.textContent; o.title = document.title; o.w = c.measureText('포자의 숲').width === c.measureText('Sporewood').width && ko !== c.measureText('Sporewood').width;
    o.mix = [L.t('잃어버린 결정 12개는 균사 동굴에'), L.t('여기 결정 60개를 흘렸다. 주우러 오자.'), L.t('방 84곳 중 67곳, 숨은 것 37개 중 5개'), L.t('균사 군주의 기억'), L.t('체력 +1   결정 +30   기록 3 / 9'), L.t('문양: 광석 껍질')]; o.same = L.t('Esc') === 'Esc';
    L.t('아직 표에 없는 글 7'); o.miss = L.missing(); g.toggleTune(false); g.toggleTune(true); await wait(); o.vol = document.querySelector('[data-go="소리"]').textContent; L.set('ko'); o.back = h.textContent + document.documentElement.lang; g.toggleTune(false); L.clearMissing(); return o;
  });
  check('영어 전환: 설정 창·제목·캔버스 글이 바뀌고 한국어로 되돌아옴', tr.dom === 'Settings' && tr.title === 'Sporewood' && tr.w && tr.vol === 'Sound' && tr.back === '설정ko' && tr.same, JSON.stringify(tr));
  check('숫자·이름·단추가 섞인 글도 옮기고, 없는 글은 목록에', tr.mix.join('|') === '12 lost crystals in Mycelium Cave|You dropped 60 crystals here. Come back for them.|67 of 84 rooms, 5 of 37 hidden things|Memory: The Mycelium Lord|Health +1   Crystals +30   Record 3 / 9|Sigil: Ore Shell' && tr.miss.join() === '아직 표에 없는 글 7', JSON.stringify(tr));
  { const { out, total } = require('./l10n.js').missing(); check('소스의 한국어 글이 모두 번역표에 있음 (node tests/l10n.js)', out.length === 0 && total > 300, out.slice(0, 5).map(x => x.at + ' ' + x.s).join(' / ')); }

  // 108. 전체 화면: 막힌 창에서는 오류 없이 알려 주고, 화면 흔들림·번쩍임 값이 그리기에 쓰임
  const fs8 = await page.evaluate(async () => {
    const g = window.__game, o = {}, R = document.documentElement; R.requestFullscreen = () => Promise.reject(new Error('막힘')); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', altKey: true })); await new Promise(r => setTimeout(r, 20)); o.msg = document.querySelector('#pf-toast').textContent; o.key = !g.pressed.confirm; delete R.requestFullscreen;
    H.setup('start', 8, 19); const pr = CanvasRenderingContext2D.prototype, o0 = pr.translate; let moves = []; pr.translate = function (a, b) { moves.push(a + ',' + b); return o0.call(this, a, b); };
    const jitter = () => { const S = new Set(); for (let i = 0; i < 8; i++) { g.frames(3); g.shake = 9; moves = []; g.render(50 + i * 0.001); S.add(moves[0]); } return S.size; }; g.PF.setOpt('shake', 1); o.on = jitter(); g.PF.setOpt('shake', 0); o.off = jitter(); g.PF.setOpt('shake', 1); pr.translate = o0;
    o.opts = [g.PF.shake, g.PF.flash].join(); return o;
  });
  check('전체 화면이 막히면 조용히 알려 줌', /막혀/.test(fs8.msg) && fs8.key && fs8.opts === '1,1', JSON.stringify(fs8));
  check('화면 흔들림 없음을 고르면 화면이 흔들리지 않음', fs8.on > 3 && fs8.off === 1, JSON.stringify(fs8));

  // 109. 패드만으로 이야기: 도입 넘기기·건너뛰기, 대화와 고르기, 기억 뒤집기, 기록장(여닫기·칸·항목), 실뿌리 길. 안내에 나온 단추가 실제로 그 일을 함
  await page.evaluate(require('./pad.js'));
  const ps9 = await page.evaluate(() => {
    const g = window.__game, ST = g.ST, o = {}, clear = () => localStorage.removeItem('sporewood-save-v1'), title = () => { g.cancelTransition(); H.reset(); g.mode = 'title'; g.frames(2); while (g.titleIdx) PAD.tap(12); };
    g.PF.setSlot(1); clear(); PAD.on(); title(); PAD.tap(0); g.frames(40); o.intro = g.mode; PAD.tap(0); o.next = ST.scene.i; let n = 0; while (g.mode === 'scene' && n++ < 20) { g.frames(20); PAD.tap(0); } o.end = g.mode; g.frames(40);
    clear(); title(); PAD.tap(0); g.frames(40); PAD.tap(1); o.skip = g.mode; clear(); title(); PAD.tap(0); g.frames(40); PAD.tap(9); o.skip2 = g.mode;
    // 대화: A 다음, B 건너뛰기, 십자키로 고르기. 기억: LB로 뒤집기, B로 닫기
    const q = window.STORY.SPOTS.blink[1], talk = () => { H.setup(q.room, q.x - 1, q.y, { shade: true }); H.run(20); PAD.tap(12); }; talk(); o.talk = g.mode; PAD.tap(0, 0); o.line = ST.talk.i; PAD.tap(1); o.ask = ST.asking(); PAD.tap(13); o.sel = ST.talk.sel; PAD.tap(0); n = 0; while (g.mode === 'talk' && n++ < 20) PAD.tap(0); o.quest = g.mode + g.S.story.q.glow;
    PAD.on('Pro Controller 057e'); talk(); o.nin = g.lab('jump'); PAD.tap(0, 0); o.ninNext = g.mode === 'talk' && ST.talk.i === 1; PAD.tap(1); o.ninSkip = ST.asking(); g.mode = 'play'; PAD.on();
    H.setup('start', 6, 19, { shade: true, story: { met: { blink: 1, post: 1 }, q: { glow: 1, gems: 2 }, mem: { promise: 1, spring: 1 } } }); PAD.tap(9); const at = g.PAUSE_OPTS.findIndex(v => v[0] === 'journal'); while (g.pauseIdx !== at) PAD.tap(13); PAD.tap(0); o.book = g.mode; g.render(1);
    PAD.tap(13); o.row = ST.journal.sel[0]; PAD.tap(5); o.tab = ST.journal.tab; PAD.tap(13); o.row1 = ST.journal.sel[1]; PAD.tap(5); PAD.tap(15); o.cell = ST.journal.sel[2]; PAD.tap(0); o.view = g.mode + ST.scene.m.id; H.run(3); PAD.tap(4); o.flip = g.S.story.mem.spring; PAD.tap(1); o.backTo = g.mode; PAD.tap(4); o.tabBack = ST.journal.tab; g.render(2); PAD.tap(1); o.shut = g.mode; PAD.tap(1); o.play = g.mode;
    // 실뿌리 길
    const W = window.WORLD.rooms, e = W.start.ents.find(v => v.type === 'R'); H.setup('start', e.x, e.y, { thread: true, rests: { start: true, hall: true, shrine: true }, visited: { start: true, hall: true, shrine: true } }); g.frames(10); PAD.tap(12); o.bench = g.mode; n = 0; while (g.mode === 'bench' && n++ < 9) { PAD.tap(12); if (g.benchLayout && n >= 2) PAD.tap(0); } o.thread = g.mode;
    if (g.mode === 'thread') { g.render(3); PAD.tap(1); o.threadOff = g.mode; PAD.tap(0); o.again = g.mode; n = 0; while (g.threadView.sel === 'start' && n < 4) PAD.tap([15, 13, 14, 12][n++]); const to = g.threadView.sel; PAD.tap(0); g.frames(60); o.ride = to !== 'start' && g.room.id === to && g.mode === 'play'; }
    PAD.off(); H.run(1); return o;
  });
  check('패드로 도입: A로 넘기고 B·Start로 건너뜀', ps9.intro === 'scene' && ps9.next === 1 && ps9.end === 'play' && ps9.skip === 'play' && ps9.skip2 === 'play', JSON.stringify(ps9));
  check('패드로 대화: 넘기기·건너뛰기·고르기, 닌텐도 배치에서도 안내대로', ps9.talk === 'talk' && ps9.line === 1 && ps9.ask && ps9.sel === 1 && ps9.quest === 'play1' && ps9.nin === 'B' && ps9.ninNext && ps9.ninSkip, JSON.stringify(ps9));
  check('패드로 기록장: 열기·항목·칸 넘기기·기억 보기와 뒤집기·닫기', ps9.book === 'journal' && ps9.row === 1 && ps9.tab === 1 && ps9.row1 === 1 && ps9.cell === 1 && ps9.view === 'scenespring' && ps9.flip === 3 && ps9.backTo === 'journal' && ps9.tabBack === 1 && ps9.shut === 'pause' && ps9.play === 'play', JSON.stringify(ps9));
  check('패드로 실뿌리 길: 열기·돌아가기·고르기·이동', ps9.bench === 'bench' && ps9.thread === 'thread' && ps9.threadOff === 'bench' && ps9.again === 'thread' && ps9.ride, JSON.stringify(ps9));

  // 110. 이야기·회랑·시험 업적은 저장에서 읽고, 그 칸이 없는 예전 저장도 괜찮음
  const ac10 = await page.evaluate(() => {
    const g = window.__game, F = g.PF, D = window.STORY.TEXT, of = id => F.ACH.find(a => a.id === id), ids = ['echo', 'friends', 'favors', 'mems', 'vale', 'trial', 'rush', 'rushgold'], o = { all: ids.every(of) }, val = s => ids.map(id => of(id).prog(s).join('/')).join(' '), all = (L, v) => Object.fromEntries(L.map(k => [k, v]));
    const old = g.newSave(); for (const k of ['story', 'rush', 'trials']) delete old[k]; o.old = val(old);
    const s = Object.assign(g.newSave(), { story: { met: { blink: 1 }, q: { glow: 2, gems: 1 }, mem: { promise: 1, spring: 3 } }, rush: { grade: 1, t: 900, hits: 9 }, trials: {} }); o.mid = val(s);
    s.story = { met: all(Object.keys(D.WHO), 1), q: all(Object.keys(D.QUESTS), 2), mem: all(D.MEMS.map(m => m.id), 1) }; s.rush.grade = 0; s.trials.moon6 = 40; s.got['echo7:choir'] = true; for (const r of Object.values(window.WORLD.rooms)) if (r.theme === 'moon') s.visited[r.id] = true; o.full = ids.every(id => { const p = of(id).prog(s); return p[0] === p[1] && p[1] > 0; }); o.vale = of('vale').prog(s)[1]; return o;
  });
  check('새 업적 여덟: 예전 저장 0, 하는 만큼 오르고, 다 하면 참', ac10.all && new RegExp(`^0/1 0/8 0/12 0/12 0/${ac10.vale} 0/1 0/1 0/1$`).test(ac10.old) && new RegExp(`^0/1 1/8 1/12 2/12 0/${ac10.vale} 0/1 1/1 0/1$`).test(ac10.mid) && ac10.full && ac10.vale > 3, JSON.stringify(ac10));

  // 111. 영어 글도 자리에 들어감: 대사 세 줄, 기억 한 줄, 자막 두 줄, 기록장 이름 한 줄 (글자를 가장 크게 해도 대화 창을 넘지 않음)
  const en11 = await page.evaluate(() => {
    const g = window.__game, D = window.STORY.TEXT, L = g.L10N, c = document.createElement('canvas').getContext('2d'), F = '"Gowun Dodum", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', K = '"Song Myung", "Noto Serif KR", "AppleMyungjo", "Batang", serif', bad = []; L.set('en');
    const fit = (ko, font, w, max) => { const s = L.t(ko); if (/[가-힣]/.test(s)) bad.push(['번역 없음', ko]); c.font = font; let n = 1, cur = ''; for (const v of s.split(' ')) { const t = cur ? cur + ' ' + v : v; if (c.measureText(t).width > w && cur) { n++; cur = v; } else cur = t; } if (n > max) bad.push([n, s]); }, talk = s => fit(s, `23px ${F}`, 660, 3);
    for (const w of Object.values(D.WHO)) { for (const t of w.talk) { t.say.forEach(talk); (t.ask || []).forEach(s => fit(s, `20px ${F}`, 280, 1)); (t.re || []).flat().forEach(talk); } Object.values(w.idle).flat(2).forEach(talk); fit(w.want, `18px ${F}`, 488, 3); fit(w.after, `18px ${F}`, 488, 3); fit(w.kind, `16px ${F}`, 310, 1); fit(w.hi, `16px ${F}`, 300, 1); fit(w.hit, `16px ${F}`, 300, 1); }
    D.TEA.flat().concat(D.WINDTOP).forEach(talk); for (const l of Object.values(D.LETTERS)) { l.say.forEach(s => fit(s, `25px ${K}`, 660, 3)); fit(l.to, `24px ${K}`, 480, 1); } for (const m of D.MEMS) { [...m.light, ...m.shade].forEach(s => fit(s, `20px ${K}`, 880, 1)); fit(m.title, `16px ${K}`, 200, 1); }
    for (const b of Object.values(D.BOSS)) for (const s of [b.come, b.die, b.again]) fit(s, `23px ${K}`, 520, 2); for (const s of [...D.RIDE, ...Object.values(D.STAGE)]) fit(s, `23px ${K}`, 760, 2); for (const s of [...D.INTRO.map(v => v[1]), ...D.DAWN, D.NOTYET, ...Object.values(D.EPILOGUE).flatMap(e => [e.yes, e.no])]) fit(s, `28px ${K}`, 800, 2);
    for (const q of Object.values(D.QUESTS)) { fit(q.desc, `18px ${F}`, 488, 4); fit(q.done, `18px ${F}`, 488, 3); fit(q.name, `18px ${K}`, q.max > 1 ? 195 : 235, 1); fit(q.charm, `15px ${F}`, 178, 1); }
    // 가장 큰 글자
    g.PF.setOpt('text', 1.4); H.setup('start', 10, 19); const tall = []; for (const w of Object.keys(D.WHO)) for (const t of D.WHO[w].talk) { g.ST.start(w); const T = g.ST.talk; T.lines = t.say.map(s => ({ text: L.t(s) })); T.ask = null; for (T.i = 0; T.i < T.lines.length; T.i++) { T.n = 1e4; g.render(3); if (T.wrapped.length > 3 || T.size < 23 || T.wrapped.length === 3 && T.size > 27) tall.push([T.size, T.wrapped.length, T.lines[T.i].text]); } g.mode = 'play'; } g.PF.setOpt('text', 1); L.set('ko'); return { bad, tall };
  });
  check('영어 대사·기억·기록장 글이 자리에 들어감', en11.bad.length === 0, JSON.stringify(en11.bad));
  check('가장 큰 글자로도 대화가 창 안에', en11.tall.length === 0, JSON.stringify(en11.tall.slice(0, 5)));

  // 112. 회랑의 버섯·목도리 걸이 앞에 서도 화면이 그려짐 (키보드·패드·터치 안내, 여섯 보스를 이기기 전과 뒤)
  await page.evaluate(require('./pad.js'));
  const hall12 = await page.evaluate(() => {
    const g = window.__game, h = window.WORLD.rooms.memory.hall, bad = []; let n = 0; const boss = v => Object.fromEntries(['wardenDead', 'owlDead', 'fenDead', 'bossDead', 'crabDead', 'hartDead'].map(k => [k, v]));
    for (const dev of ['key', 'pad', 'touch']) for (const [done, rush] of [[false, null], [true, null], [true, { grade: 1, t: 700, hits: 3, n: 1 }]]) for (const [x, y] of [[h.x, 17], [h.peg, 19]]) {
      H.setup('memory', x, y, { ...boss(done), rush }); if (dev === 'pad') { PAD.on(); PAD.tap(10); } else PAD.off(); g.frames(2); if (g.mode === 'pause') H.tap('pause'); if (dev === 'touch') g.PF.setDevice('touch'); for (let i = 0; i < 30; i++) { g.frames(2); try { g.render(5 + i * 0.05); n++; } catch (e) { bad.push([dev, done, e.message]); break; } }
    }
    PAD.off(); H.run(1); g.PF.setDevice('key'); H.reset(); return { bad, n };
  });
  check('회랑의 버섯과 목도리 걸이 앞에서도 그리기 오류 없음', hall12.bad.length === 0 && hall12.n === 540, JSON.stringify(hall12));

  // 113. 안내 글: 기술을 얻기 전에는 그 기술 이야기를 하지 않음 (모든 방), 배우기 안내는 필요한 순간에 한 번
  await page.evaluate(require('./pad.js'));
  const sg13 = await page.evaluate(() => {
    const g = window.__game, WD = window.WORLD, S0 = ['dash', 'claw', 'ember', 'glide', 'vine', 'shade'], o = { early: [], lost: [] };
    for (const r of Object.values(WD.rooms)) { if (!r.texts.length) continue; H.setup(r.id, ...Object.values(r.marks)[0] ? [Object.values(r.marks)[0].x, Object.values(r.marks)[0].y] : [3, 3]); const a = new Set(g.signs().filter(t => !t.top)); for (const t of r.texts) if (a.has(t) && /\[(dash|skill|shade)\]|활공|벽 점프/.test(t.str)) o.early.push(r.id + ' ' + t.str);
      for (const k of S0) g.S[k] = true; if (g.signs().filter(t => !t.top).length !== r.texts.length) o.lost.push(r.id); }
    let T = 1; const say = () => { g.frames(1); g.render(T += 1 / 60); return g.PF.lesson && g.PF.lesson.on ? g.PF.lesson.str : ''; }, P = g.P, wait = n => { for (let i = 0; i < n; i++) { const s = say(); if (s) return s; } return ''; };
    H.setup('hall', 5, 19); g.cancelTransition(); g.S.visited.hall = true; g.S.time = 100; g.enemies.length = 0; g.S.met.l_map = 9; g.PF.news.length = 0; o.none = wait(60); P.hp = 2; P.gauge = 99; o.heal = wait(60); H.hold('heal'); g.frames(60); H.reset(); o.healed = P.hp; for (let i = 0; i < 40; i++) say(); o.gone = !g.PF.lesson; P.hp = 2; P.gauge = 99; g.S.time += 100; o.again = wait(60);
    P.hp = g.S.maxHp; g.S.met = { l_heal: 9 }; g.S.visited = { a1: 1, a2: 1, a3: 1, hall: 1 }; g.S.time += 100; o.map = wait(60); H.tap('map'); o.mapMode = g.mode; H.tap('map'); g.S.time += 100; o.mapAgain = wait(60);
    g.S.met = { l_map: 9 }; g.PF.setOpt('tips', 'off'); P.hp = 2; P.gauge = 99; g.S.time += 100; o.off = wait(60); g.PF.setOpt('tips', 'first'); PAD.on(); PAD.tap(10); o.pad = wait(60); o.glyph = g.lab('heal'); PAD.off(); H.run(1); g.PF.setDevice('key'); H.reset(); return o;
  });
  check('기술 이야기를 하는 안내 글은 그 기술을 얻은 뒤에만, 얻으면 모두 보임', sg13.early.length === 0 && sg13.lost.length === 0, JSON.stringify(sg13));
  check('배우기 안내: 다치고 게이지가 차면 회복, 해 보면 사라지고 다시 안 뜸', !sg13.none && /회복/.test(sg13.heal) && sg13.healed > 2 && sg13.gone && !sg13.again, JSON.stringify(sg13));
  check('배우기 안내: 지도는 네 방째에 한 번, 도움말을 끄면 없음, 패드로도 나옴', /지도/.test(sg13.map) && sg13.mapMode === 'map' && !sg13.mapAgain && !sg13.off && /회복/.test(sg13.pad) && sg13.glyph === 'LT', JSON.stringify(sg13));

  // 114. 바람 사당: 바람깃을 얻기 전에는 오른쪽에서 달려 들어와도 늪으로 빠지지 않고, 얻으면 바닥이 열림. 예전 저장(이미 얻음)·아래에서 올라온 때는 열려 있음
  const sh14 = await page.evaluate(() => {
    const g = window.__game, P = g.P, o = {}; H.setup('shrine', 29, 19); H.hold('left'); H.run(150); o.room = g.room.id; o.x = Math.round(P.x / 24); H.reset(); const hole = () => [26, 27, 28].map(x => g.grid[20][x]).join('');
    o.shut = hole(); P.x = 7 * 24; P.y = 16 * 24; H.run(30); o.dash = g.S.dash; o.open = hole(); o.saved = !!g.S.got['shrine:gate:wind']; g.loadRoom('shrine', { x: 24, y: 19 }); o.keep = hole();
    H.setup('shrine', 24, 19, { dash: true }); o.old = hole(); H.setup('fen1', 5, 5); g.loadRoom('shrine', { mark: 'b' }); o.below = hole(); return o;
  });
  check('사당 바닥은 바람깃을 얻어야 열림', sh14.room === 'shrine' && sh14.x < 26 && sh14.shut === 'qqq' && sh14.dash && sh14.open === '...' && sh14.saved && sh14.keep === '...' && sh14.old === '...' && sh14.below === '...', JSON.stringify(sh14));

  // 115. 처음 켤 때 언어·난이도·글자 크기, 건너뛰기. 두 번째부터는 안 뜸. 새 게임 자리에서도 난이도를 보고 바꿈
  const fresh = await browser.newPage({ viewport: { width: 960, height: 540 } }); await fresh.route(/^https?:/, r => r.abort()); await fresh.goto(page.url()); await fresh.waitForFunction(() => window.__game);
  const hi15 = await fresh.evaluate(() => {
    const g = window.__game, o = {}, K = a => { g.press(a); g.frames(1); g.release(a); g.frames(1); }; g.manual = true; g.frames(2); o.shown = g.PF.screen; g.render(1); o.zones = g.clickZones.length; K('right'); o.lang = g.L10N.lang; K('left'); K('confirm'); K('left'); o.diff = g.difficulty; K('down'); K('right'); o.text = g.PF.opt.text; K('confirm'); K('confirm'); o.shut = !g.PF.screen && g.mode === 'title'; o.kept = localStorage.getItem('sporewood-hello-v1');
    g.render(2); o.sub = g.PF.titleItems()[0].sub; g.titleIdx; K('right'); o.diff2 = g.difficulty; g.PF.open('slots'); K('up'); K('right'); o.diff3 = g.difficulty; g.render(3); K('pause'); return o;
  });
  await fresh.reload(); await fresh.waitForFunction(() => window.__game); hi15.again = await fresh.evaluate(() => { localStorage.clear(); return window.__game.PF.screen; });
  await fresh.reload(); await fresh.waitForFunction(() => window.__game); hi15.skip = await fresh.evaluate(() => { const g = window.__game; g.manual = true; g.frames(1); const was = g.PF.screen; g.press('pause'); g.frames(1); g.release('pause'); return was + g.PF.screen + g.difficulty; }); await fresh.close();
  check('처음 켤 때 화면: 언어·난이도·글자 크기, 한 번만, 건너뛸 수 있음', hi15.shown === 'first' && hi15.zones > 8 && hi15.lang === 'en' && hi15.diff === '편하게' && hi15.text === 1.2 && hi15.shut && hi15.kept === '1' && hi15.again === null && hi15.skip === 'firstnull보통', JSON.stringify(hi15));
  check('새 게임 자리와 저장 칸에서 난이도를 보고 바꿈', /난이도 편하게/.test(hi15.sub) && hi15.diff2 === '보통' && hi15.diff3 === '도전', JSON.stringify(hi15));

  // 116. 위쪽 알림은 한 번에 하나: 방 이름·보스 기술 안내가 떠 있으면 업적은 기다렸다가 뜸. 보스의 말이 끝난 뒤 체력 막대. 이야기 중의 알림은 뒤로 미룸
  const nt16 = await page.evaluate(() => {
    const g = window.__game, o = { both: 0, bar: 0, line: 0 }; let T = 50; const step = () => { g.frames(1); g.render(T += 1 / 60); };
    H.setup('chasm', 5, 14); g.PF.news.length = 0; g.showBanner('이름', '', 1.5); g.PF.news.push({ id: 'x', icon: 'star', name: '업적', desc: '글' }); let seen = 0; for (let i = 0; i < 420; i++) { step(); if (g.PF.newsOn) { seen++; if (g.banner) o.both++; } } o.seen = seen; o.left = g.PF.news.length;
    const pr = CanvasRenderingContext2D.prototype, fill = pr.fillText; let names = [];
    for (const [id, x, name] of [['throne', 6, '균사 군주'], ['ember4', 6, '화로지기'], ['mine4', 6, '광맥 수호자']]) {
      H.setup(id, x, 19, { claw: true, dash: true }); const P = g.P; let on = 0, over = 0, talk = 0; pr.fillText = function (s, X, Y) { if (Y > 480 && Y < 530 && String(s).includes(name) && this.globalAlpha > 0.05 && String(s).length < name.length + 3) names.push(1); return fill.apply(this, arguments); };
      for (let i = 0; i < 700; i++) { P.inv = 9; P.hp = g.S.maxHp; if (i < 200) P.vx = 120; names = []; step(); const c = g.ST.caps.length; if (c) talk++; if (names.length) { on++; if (c) over++; } } pr.fillText = fill; o[id] = [talk > 20, on > 60, over];
    }
    H.setup('start', 8, 19); g.mode = 'scene'; g.PF.toast('먼저'); document.querySelector('#pf-toast') || (g.mode = 'play', g.PF.toast('먼저'), H.run(1), g.mode = 'scene'); document.querySelector('#pf-toast').textContent = ''; g.PF.toast('나중에'); o.wait = document.querySelector('#pf-toast').textContent === ''; g.mode = 'play'; H.run(2); o.then = document.querySelector('#pf-toast').textContent; H.reset(); return o;
  });
  check('업적 알림은 방 이름이 사라진 뒤에 뜨고, 이야기 중의 알림은 미룸', nt16.both === 0 && nt16.seen > 200 && nt16.left === 0 && nt16.wait && nt16.then === '나중에', JSON.stringify(nt16));
  check('보스의 첫 대사가 다 사라진 뒤에 체력 막대가 나옴', ['throne', 'ember4', 'mine4'].every(k => nt16[k][0] && nt16[k][1] && nt16[k][2] < 12), JSON.stringify(nt16));

  // 117. 보스 큰 기술 안내글: 처음 볼 때와 그 기술에 맞은 다음에만 (항상·끄기도), 멈춤 메뉴의 기록장 단추 이름, 저장의 없는 방
  await page.evaluate(require('./pad.js'));
  const tp17 = await page.evaluate(() => {
    const g = window.__game, o = {}; H.setup('frost4', 6, 19, { ember: true, glide: true, vine: true, shade: true, dash: true, claw: true }); H.run(20); const b = g.hart; if (!b) return { none: g.room.id };
    const go = () => { b.turns = 9; b.bigN = -1; g.tip = null; const id = g.bigMove(b, 'hart'); return [id, !!g.tip]; }; const [id, a] = go(); o.first = a; o.second = go()[1]; g.S.met['hit_' + id] = 1; o.hit = go()[1]; o.after = go()[1]; g.PF.setOpt('tips', 'all'); o.all = go()[1]; g.PF.setOpt('tips', 'off'); g.S.met = {}; o.off = go()[1]; g.PF.setOpt('tips', 'first'); g.tip = null;
    H.setup('start', 8, 19); PAD.on(); PAD.tap(10); PAD.tap(11); o.pad = g.mode; PAD.tap(11); o.close = g.mode; o.sys = g.PF.sys('journal'); g.toggleTune(true); o.row = !!document.querySelector('[data-padbind="journal"]'); g.toggleTune(false); PAD.off(); H.run(1); g.PF.setDevice('key'); o.key = g.PF.sys('journal');
    localStorage.setItem('sporewood-slot3-v1', JSON.stringify({ dash: true, maxHp: 6, bench: { room: 'no_such_room', x: 5, y: 5 }, visited: { hall: true, no_such_room: true }, rests: { start: true, shrine: true, gone: true }, lost: { room: 'gone', x: 1, y: 1, amount: 3 }, got: {} })); const s = g.PF.slotInfo(3); o.mend = s && s.s.bench.room + s.s.bench.x + s.s.lost + !!s.s.visited.no_such_room; g.cancelTransition(); g.mode = 'title'; g.PF.open('slots'); g.PF.sel.row = 2; g.PF.sel.col = 0; g.press('confirm'); g.frames(1); g.release('confirm'); g.frames(40); o.at = g.room.id + g.P.hp; g.render(3); localStorage.removeItem('sporewood-slot3-v1'); g.PF.setSlot(1); H.reset(); return o;
  });
  check('보스 큰 기술 안내: 처음과 맞은 다음에만, 항상·끄기', tp17.first && !tp17.second && tp17.hit && !tp17.after && tp17.all && !tp17.off, JSON.stringify(tp17));
  check('패드의 기록장 단추: 놀다가 열고 닫음, 화면에도 그 이름', tp17.pad === 'journal' && tp17.close === 'play' && tp17.sys === 'RS' && tp17.row && tp17.key === 'N', JSON.stringify(tp17));
  check('저장에 없는 방이 적혀 있으면 쉬어 본 휴식처에서 이어짐', tp17.mend === 'shrine22nullfalse' && tp17.at === 'shrine6', JSON.stringify(tp17));

  // 118. 설치판 다리: window.sporeDesk가 있으면 파일의 저장을 되살리고, 저장할 때마다 넘겨 줌. 업적도 알림. (없을 때는 다른 모든 검사가 그 경우)
  const desk = await browser.newPage(); await desk.route(/^https?:/, r => r.abort()); await desk.addInitScript(() => { window.DISK = { file: JSON.stringify({ 'sporewood-hello-v1': '1', 'sporewood-diff-v1': '도전', 'sporewood-save-v1': JSON.stringify({ dash: true, bench: { room: 'shrine', x: 22, y: 19 }, visited: { shrine: true }, got: {} }), other: 'x' }), un: [], quit: 0 }; window.sporeDesk = { load: () => DISK.file, save: t => { DISK.file = t; }, unlock: id => DISK.un.push(id), quit: () => DISK.quit++ }; });
  await desk.goto(page.url()); await desk.waitForFunction(() => window.__game);
  const dk18 = await desk.evaluate(() => { const g = window.__game, o = {}; g.manual = true; o.room = g.PF.slotInfo(1).room; o.diff = g.difficulty; o.other = localStorage.getItem('other'); g.PF.titleItems()[0].act(); g.frames(60); g.S.shards = 77; g.saveGame(); const f = JSON.parse(DISK.file); o.saved = JSON.parse(f['sporewood-save-v1']).shards; o.keys = Object.keys(f).every(k => /^sporewood-/.test(k)); g.PF.checkAch(g.S); o.un = DISK.un.length > 0; document.querySelector('#pf-quit').click(); o.quit = DISK.quit; return o; }); await desk.close();
  check('설치판 저장 다리: 파일에서 되살리고, 저장과 업적을 넘겨 줌', dk18.room === '바람 사당' && dk18.diff === '도전' && dk18.other === null && dk18.saved === 77 && dk18.keys && dk18.un && dk18.quit === 1, JSON.stringify(dk18));

  // 119. 글꼴: 소스의 모든 글자가 같이 넣은 글꼴에 있고, 바깥으로 나가는 요청이 없음. 지도: 이름이 표시에 가려지지 않고 끝까지 줄이면 다 들어옴
  const ft19 = require('./fonts.js').missing();
  check('소스의 모든 글자가 글꼴에 있음 (빠졌으면 tools/fonts.py로 다시 추리기)', ft19.have > 2700 && ft19.lost.length === 0, JSON.stringify(ft19.lost.slice(0, 8)));
  const mp19 = await page.evaluate(async () => {
    const g = window.__game, WD = window.WORLD, o = {}; await document.fonts.ready; o.fonts = ['16px "Gowun Dodum"', '20px "Song Myung"'].map(f => document.fonts.check(f, '숲')).join(); o.local = [...document.querySelectorAll('link,script')].every(e => !/^https?:/.test(e.src || e.href || ''));
    H.setup('hall', 5, 19); for (const id in WD.rooms) g.S.visited[id] = true; g.mode = 'map'; g.render(1); g.mapView.st = 0; for (let i = 0; i < 8; i++) { H.tap('dash'); } for (let i = 0; i < 90; i++) g.render(2 + i / 60); const L = Object.values(WD.mapLayout), k = g.mapScale() * g.mapView.zoom, w = (Math.max(...L.map(m => m.x + m.w)) - Math.min(...L.map(m => m.x))) * k, h = (Math.max(...L.map(m => m.y + m.h)) - Math.min(...L.map(m => m.y))) * k; const cx0 = (Math.max(...L.map(m => m.x + m.w)) + Math.min(...L.map(m => m.x))) / 2; o.fit = [Math.round(w), Math.round(h), Math.abs(cx0 - g.mapView.x) < 0.5]; g.mode = 'play'; H.reset(); return o;
  });
  check('글꼴은 파일로, 바깥 주소는 하나도 없음', mp19.fonts === 'true,true' && mp19.local && outside.length === 0, JSON.stringify([mp19, outside]));
  check('지도를 끝까지 줄이면 온 숲이 한 화면에', mp19.fit[0] <= 872 && mp19.fit[1] <= 362 && mp19.fit[2], JSON.stringify(mp19));
