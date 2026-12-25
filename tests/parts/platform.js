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
    o.labs = ['jump', 'attack', 'dash', 'skill', 'shade', 'heal', 'up'].map(g.lab).join(); PAD.on('DualSense 054c'); PAD.tap(11); o.ps = g.lab('jump') + g.lab('dash'); PAD.on('Pro Controller 057e'); PAD.tap(11); o.nin = g.lab('jump');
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
    PAD.tap(13, 0); o.map = g.mode; g.render(1); PAD.stick(1, 0); for (let i = 0; i < 6; i++) { H.run(1); g.render(1 + i * 0.04); } o.pan = g.held.right; PAD.stick(0, 0); PAD.tap(7); H.run(1); PAD.tap(1); o.mapOff = g.mode;
    PAD.tap(8); o.sel = g.mode; PAD.tap(8); o.selOff = g.mode; const r = g.room.ents.find(e => e.type === 'R'); g.loadRoom('start', { x: r.x, y: r.y }); g.clearEnemies(); H.run(8); PAD.tap(12); o.bench = g.mode; PAD.tap(0); o.eq = g.S.equipped.join(); PAD.tap(0, 1); o.benchOff = g.mode; o.eq2 = g.S.equipped.join();
    const tune = document.getElementById('tune'); PAD.tap(9, 13, 13, 13, 0); o.set = tune.hidden === false; const v = g.AU.vol.music; PAD.tap(5, 14); o.tab = document.querySelector('[data-go].on').dataset.go; o.vol = g.AU.vol.music < v; PAD.tap(15); PAD.tap(5, 5, 13, 15); o.shake = g.PF.opt.shake; PAD.tap(14); o.shakeBack = g.PF.opt.shake; PAD.tap(1); o.setOff = tune.hidden && g.mode === 'pause';
    PAD.tap(12, 0); o.ach = g.PF.screen; PAD.tap(13, 15, 1); o.achOff = g.PF.screen === null && g.mode === 'pause'; PAD.tap(12, 12, 12, 0); H.run(60); o.title = g.mode;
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
    H.setup('start', 8, 19); PAD.on(); PAD.tap(11); g.toggleTune(true); g.PF.showTab('조작'); document.querySelector('[data-padbind="jump"]').click(); PAD.tap(2); o.swap = g.PF.padBinds.jump.join() === '2' && g.PF.padBinds.attack.join() === '0'; document.querySelector('[data-padbind="jump"]').click(); PAD.tap(9); o.cancel = g.PF.padBinds.jump.join() === '2' && !document.getElementById('tune').hidden;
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
    g.PF.open('slots', true); o.fresh = g.PF.sel.row; K('confirm'); g.frames(60); o.mode = g.mode; o.slot = g.PF.slot; g.S.shards = 77; g.saveGame(); o.two = JSON.parse(localStorage.getItem('sporewood-slot2-v1')).shards; o.oneSafe = JSON.parse(localStorage.getItem('sporewood-save-v1')).dash === true;
    g.mode = 'title'; g.PF.open('slots'); o.cur = g.PF.sel.row; K('up'); K('confirm'); g.frames(60); o.cont = g.room.id + g.P.hp + g.S.dash; o.slotBack = g.PF.slot;
    g.mode = 'title'; g.PF.open('slots'); K('down'); K('right'); K('right'); K('right'); K('confirm'); o.ask1 = !!g.PF.dialog; K('confirm'); o.no = !g.PF.dialog && !!g.PF.slotInfo(2); K('confirm'); K('right'); K('confirm'); o.ask2 = !!g.PF.dialog && !!g.PF.slotInfo(2); K('right'); K('confirm'); o.gone = !g.PF.slotInfo(2) && !!g.PF.slotInfo(1); K('pause'); o.closed = !g.PF.screen; return o;
  });
  check('예전 저장이 1번 칸으로 이어짐 (방·시간·체력·보스 표시)', sl.old === '갈림길,1:02:05,6,1' && sl.empty && sl.first === '이어하기' && sl.cont === 'hall6true' && sl.slotBack === 1, JSON.stringify(sl));
  check('새 게임은 빈 칸에, 칸마다 따로 저장', sl.fresh === 1 && sl.mode === 'play' && sl.slot === 2 && sl.two === 77 && sl.oneSafe && sl.cur === 1, JSON.stringify(sl));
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
    const g = window.__game, o = {}, k = c => document.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true, cancelable: true })); H.setup('start', 8, 19); g.toggleTune(true); o.mode = g.mode; g.PF.showTab('화면');
    o.tabs = [...document.querySelectorAll('[data-go]')].filter(b => b.offsetParent).map(b => b.dataset.go).join(); o.dev = !document.querySelector('#tune-run').offsetParent && !document.querySelector('#snd-track').offsetParent;
    k('KeyE'); k('KeyE'); k('KeyE'); const L = () => document.activeElement.closest('[data-row]'); o.row = L().textContent.includes('글자 크기'); k('ArrowRight'); o.text = g.PF.opt.text; k('ArrowLeft'); k('ArrowDown'); k('ArrowDown'); k('ArrowRight'); o.flash = g.PF.flash; k('ArrowLeft'); k('ArrowDown'); k('ArrowRight'); o.heal = g.PF.opt.healTap; o.saved = JSON.parse(localStorage.getItem('sporewood-opts-v1')).healTap;
    o.still = !g.held.right && !g.pressed.right; k('Escape'); o.after = g.mode; o.shut = document.getElementById('tune').hidden;
    // 회복 한 번 누르기: 떼도 이어지고, 한 번 더 누르거나 움직이면 멈춤
    H.setup('start', 8, 19); const P = g.P; P.hp = 2; P.gauge = 99; H.tap('heal'); H.run(70); o.tap = P.hp; H.tap('heal'); H.run(3); o.off = P.healT === 0 && !g.held.heal; H.tap('heal'); H.run(3); const on = P.healT > 0; H.hold('right'); H.run(3); H.reset(); o.move = on && !g.held.heal; g.PF.setOpt('healTap', false);
    g.TUNE.run += 20; g.toggleTune(true); g.PF.showTab('조작'); o.odd = !!document.querySelector('#tune-back').offsetParent; document.querySelector('#tune-back').click(); o.fixed = g.TUNE.run === 250; g.toggleTune(false); return o;
  });
  check('설정 창: 화면·소리·조작·접근성만, 개발용 슬라이더와 소리 시험은 숨김', st5.tabs === '화면,소리,조작,접근성' && st5.dev, JSON.stringify(st5));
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
    o.mix = [L.t('잃어버린 결정 12개는 균사 동굴에'), L.t('[X] 대시 — 공중에서도 한 번'), L.t('2스테이지 통과'), L.t('균사 군주의 기억'), L.t('체력 +1   결정 +30   기록 3 / 9'), L.t('문양: 광석 껍질')]; o.same = L.t('Esc') === 'Esc';
    L.t('아직 표에 없는 글 7'); o.miss = L.missing(); g.toggleTune(false); g.toggleTune(true); await wait(); o.vol = document.querySelector('[data-go="소리"]').textContent; L.set('ko'); o.back = h.textContent + document.documentElement.lang; g.toggleTune(false); L.clearMissing(); return o;
  });
  check('영어 전환: 설정 창·제목·캔버스 글이 바뀌고 한국어로 되돌아옴', tr.dom === 'Settings' && tr.title === 'Sporewood' && tr.w && tr.vol === 'Sound' && tr.back === '설정ko' && tr.same, JSON.stringify(tr));
  check('숫자·이름·단추가 섞인 글도 옮기고, 없는 글은 목록에', tr.mix.join('|') === '12 lost crystals in Mycelium Cave|[X] Dash — once in the air, too|Stage 2 Cleared|Memory: The Mycelium Lord|Health +1   Crystals +30   Record 3 / 9|Sigil: Ore Shell' && tr.miss.join() === '아직 표에 없는 글 7', JSON.stringify(tr));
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
