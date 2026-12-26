// 포자의 숲 (Sporewood) — 오리지널 2D 메트로배니아 액션
// 장르 공통 규칙(능력으로 열리는 길, 아래 공격 튕기기, 게이지 회복, 휴식처 저장,
// 사망 시 재화 떨어뜨리고 되찾기, 장착 슬롯 강화)을 자체 수치로 구현했다.
(function () {
  'use strict';
  const WD = window.WORLD;
  const PF = window.PLATFORM, TR = window.L10N.t;   // 게임패드·저장 칸·설정·업적 / 화면 글 번역
  const T = WD.T;
  const VW = 960, VH = 540;
  const cv = document.getElementById('game');
  let ctx = cv.getContext('2d');   // 몬스터는 잠시 작은 캔버스로 바꿔 그림 (drawEnemyLit)
  // 화면 해상도에 맞춰 선명하게: 게임 좌표는 960×540 그대로, 실제 픽셀은 RS배로 그린다
  let RS = 1, rsCap = 2;
  function fitCanvas() {
    const css = cv.clientWidth || VW, want = Math.max(1, Math.min(rsCap, Math.ceil(css * (window.devicePixelRatio || 1) / VW * 4) / 4));
    if (want === RS && cv.width === Math.round(VW * RS)) return;
    RS = want; cv.width = Math.round(VW * RS); cv.height = Math.round(VH * RS);
  }

  // ───────────── 상수 ─────────────
  const STEP = 1 / 120;
  const GRAV = 2000, MAXFALL = 900; // 적·보스용 고정값
  const WALL_SLIDE = 110, WJ_X = 300, WJ_Y = 600, WJ_LOCK = 0.16;

  // ───────────── 조작감 튜닝값 (튜닝 패널에서 실시간 변경) ─────────────
  // [키, 이름, 최소, 최대, 간격, 기본값, 단위, 설명]
  const TUNE_DEFS = [
    ['run', '달리기 속도', 150, 400, 5, 250, 'px/s', '최고 이동 속도'],
    ['accel', '가속 시간', 0, 0.15, 0.005, 0.03, '초', '최고 속도까지 걸리는 시간 (0 = 즉시)'],
    ['airControl', '공중 조작', 0.3, 1, 0.05, 0.85, '×', '공중에서 방향 바꾸는 힘'],
    ['jumpH', '점프 높이', 2.5, 7, 0.1, 4.4, '칸', '꾹 눌렀을 때 최고 높이'],
    ['jumpT', '상승 시간', 0.2, 0.5, 0.01, 0.33, '초', '정점까지 걸리는 시간 (짧을수록 경쾌)'],
    ['fallMul', '낙하 가속', 1, 2.5, 0.05, 1.4, '×', '떨어질 때 중력 배율 (클수록 묵직)'],
    ['apexHang', '정점 체공', 0, 0.8, 0.05, 0.4, '', '정점 근처에서 중력을 줄여 잠깐 떠 있기'],
    ['maxFall', '최대 낙하 속도', 500, 1400, 10, 950, 'px/s', ''],
    ['jumpCut', '점프 끊기', 0.2, 1, 0.05, 0.45, '×', '버튼을 일찍 떼면 상승 속도에 곱함'],
    ['coyote', '코요테 타임', 0, 0.2, 0.01, 0.1, '초', '발판을 벗어난 뒤에도 점프 가능한 시간'],
    ['jumpBuf', '점프 선입력', 0, 0.25, 0.01, 0.12, '초', '착지 직전 누른 점프를 기억'],
    ['actBuf', '공격·대시 선입력', 0, 0.25, 0.01, 0.12, '초', '쿨다운 중 누른 입력을 기억'],
    ['dashV', '대시 속도', 400, 1200, 10, 780, 'px/s', ''],
    ['dashT', '대시 시간', 0.08, 0.3, 0.01, 0.16, '초', ''],
    ['dashCd', '대시 재사용', 0.1, 1.2, 0.05, 0.45, '초', ''],
    ['pogo', '튕기기 힘', 350, 800, 10, 580, 'px/s', '아래 공격으로 튕겨 오르는 속도'],
    ['corner', '모서리 보정', 0, 12, 1, 7, 'px', '머리가 모서리에 살짝 걸리면 옆으로 밀어줌'],
    ['hitstop', '타격 정지', 0, 0.12, 0.005, 0.06, '초', '적을 때렸을 때 멈칫하는 시간'],
    ['shake', '화면 흔들림', 0, 2, 0.1, 1, '×', ''],
    ['camLook', '카메라 앞보기', 0, 140, 5, 70, 'px', '바라보는 쪽을 더 보여줌'],
  ];
  const TUNE_PRESETS = {
    '기본': {},
    '묵직하게': { jumpT: 0.29, fallMul: 1.9, apexHang: 0.15, accel: 0.06, airControl: 0.7, hitstop: 0.07, shake: 1.3, dashV: 820 },
    '경쾌하게': { run: 270, accel: 0, airControl: 1, jumpT: 0.3, fallMul: 1.55, apexHang: 0.45, dashCd: 0.35 },
    '둥실둥실': { run: 220, jumpT: 0.34, fallMul: 1.3, apexHang: 0.5, airControl: 1, accel: 0.02, maxFall: 760 },
  };
  // 난이도: 보스 체력 · 공격 예고 시간 · 피격 후 무적 시간 · 포자 게이지 차는 양 배율
  const DIFFS = {
    '편하게': { hp: 0.7, tele: 1.35, inv: 1.4, gauge: 1.5, desc: '보스 체력 -30% · 예고 1.35배 길게 · 무적 1.4배 · 회복 게이지 1.5배' },
    '보통': { hp: 1, tele: 1, inv: 1, gauge: 1, desc: '처음 설계한 그대로' },
    '도전': { hp: 1.25, tele: 0.85, inv: 0.85, gauge: 0.85, desc: '보스 체력 +25% · 예고 짧게 · 무적·회복 게이지 줄어듦' },
  };
  const DIFF_KEY = 'sporewood-diff-v1';
  let diffName = '보통';
  try { const d = localStorage.getItem(DIFF_KEY); if (DIFFS[d]) diffName = d; } catch (e) { /* 기본값 */ }
  let DIFF = DIFFS[diffName];
  function setDifficulty(name) {
    if (!DIFFS[name]) return;
    diffName = name; DIFF = DIFFS[name];
    try { localStorage.setItem(DIFF_KEY, name); } catch (e) { /* 무시 */ }
  }
  const TL = x => Math.max(Math.min(x, 0.4), x * DIFF.tele);   // 예고 시간 (도전에서도 0.4초 밑으로는 안 줄임)
  const BHP = base => Math.round(base * DIFF.hp * GR.bossHp());   // 보스 체력
  const TUNE_KEY = 'sporewood-tune-v1';
  const TUNE = {};
  function tuneDefaults() { for (const d of TUNE_DEFS) TUNE[d[0]] = d[5]; }
  tuneDefaults();
  try { Object.assign(TUNE, JSON.parse(localStorage.getItem(TUNE_KEY) || '{}')); } catch (e) { /* 기본값 사용 */ }
  const saveTune = () => { try { localStorage.setItem(TUNE_KEY, JSON.stringify(TUNE)); } catch (e) { /* 무시 */ } };
  // 점프 높이·상승 시간 → 중력·점프 속도
  const pGrav = () => 2 * TUNE.jumpH * T / (TUNE.jumpT * TUNE.jumpT);
  const pJump = () => 2 * TUNE.jumpH * T / TUNE.jumpT;
  const ATK_CD = 0.36, ATK_LIFE = 0.16, ATK_ACTIVE = 0.1, NAIL = 42;
  const HEAL_COST = 33, HEAL_TIME = 0.85, GAUGE_MAX = 99, GAUGE_HIT = 11;
  const INVULN = 1.1, NAIL_UPGRADE_COST = 100, BOSS_HP = 176, WARDEN_HP = 43, OWL_HP = 37, CRAB_HP = 192, HART_HP = 304;
  const ENEMY_TYPES = 'CFSKYLQZVEJATgin', COLLECTIBLES = 'DWUHelys*1234567890xzojk';
  const SIGIL_ENT = { x: 'B', z: 'C' };   // 문양 B·C는 적 종류(B 군주, C 이끼등)와 글자가 겹쳐 방에는 x·z로 적음
  const SOLID = { '#': 1, X: 1, G: 1, d: 1, b: 1, q: 1, p: 1, z: 1 };   // b 마른 뿌리벽, q 화로 문, p 켜진 빛/그림자 벽
  // 스테이지: 방 이름으로 구분. 앞 스테이지의 보스를 이겨야 다음으로 가는 문이 열림
  const STAGES = [null, { name: '안개 숲', first: 'start', col: '#8fe0c0' }, { name: '잿불 심층', first: 'ember1', col: '#ff9a5a', after: '왕좌 뒤편에서 뜨거운 바람이 새어 나온다' }, { name: '서리별 정원', first: 'frost1', col: '#c9d4ff', after: '꺼진 화로 너머로 차가운 별빛이 내려온다' }];
  const stageOf = id => WD.rooms[id] && WD.rooms[id].stage || (id.startsWith('ember') ? 2 : id.startsWith('frost') ? 3 : 1);   // 새 방은 r.stage로 직접 정할 수 있음

  const PAL = {
    start: ['#1b2a33', '#0c1419', '#34505a', '#8fd6b0'],
    hall: ['#1d2633', '#0d121b', '#3a4a5e', '#9fc7d8'],
    cave: ['#211b2e', '#0e0b15', '#46375c', '#c49be0'],
    shrine: ['#2a2a3a', '#111019', '#55516e', '#e8e0b0'],
    chasm: ['#2b2222', '#120d0d', '#5a3f3a', '#e0a77a'],
    shaft: ['#1a2128', '#0a0e12', '#3c4b55', '#a6c3c9'],
    grotto: ['#16291f', '#08130d', '#2f5a3f', '#9be08a'],
    sanctum: ['#2c2030', '#120b14', '#5c3f60', '#f0b3d6'],
    throne: ['#300f18', '#120508', '#5e2433', '#ff8a7a'],
    mine1: ['#1e2030', '#0b0c14', '#4a4560', '#8fd0ff'],
    mine2: ['#1b1d2c', '#08090f', '#433f58', '#7cc4ff'],
    mine3: ['#13233a', '#060b14', '#2f4a6e', '#a5f0ff'],
    mine4: ['#24182e', '#0c0710', '#4f3a64', '#c9a5ff'],
  };

  // ───────────── 입력 ─────────────
  let TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
  // 키는 동작마다 여러 개를 둘 수 있고, 설정 창에서 바꿀 수 있음(브라우저에 저장). 이동은 방향키와 WASD 둘 다.
  // 점프·공격·대시는 서로 다른 손가락(엄지·검지·새끼)에 놓아 헷갈려 누르지 않게 함. Mouse0/2 = 왼쪽/오른쪽 클릭
  const ACTIONS = { left: '왼쪽', right: '오른쪽', up: '위 · 쉬기', down: '아래', jump: '점프', attack: '공격', dash: '대시', heal: '회복 (꾹)', skill: '불씨·덩굴', shade: '달그림자' };
  const KEYSETS = {
    '기본': { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space'], attack: ['KeyX', 'KeyJ', 'Mouse0'], dash: ['ShiftLeft', 'ShiftRight', 'Mouse2'], heal: ['KeyF'], skill: ['KeyE', 'KeyK'], shade: ['KeyQ', 'KeyL'] },
    '예전 (Z X C)': { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], jump: ['KeyZ', 'Space'], attack: ['KeyX'], dash: ['KeyC', 'ShiftLeft'], heal: ['KeyA'], skill: ['KeyS'], shade: ['KeyD'] },
  };
  const SYSKEYS = { Escape: 'pause', Enter: 'confirm', Tab: 'map', KeyM: 'map', KeyP: 'pause', KeyT: 'tune', KeyN: 'journal' };   // 겹치면 동작 키가 먼저
  const BIND_KEY = 'sporewood-keys-v1', cloneKeys = o => JSON.parse(JSON.stringify(o));
  let binds = cloneKeys(KEYSETS['기본']);
  try { const b = JSON.parse(localStorage.getItem(BIND_KEY) || 'null'); if (b) {
    const used = Object.values(b).flat(), old = JSON.stringify(b.jump) === '["KeyZ","Space"]' ? '예전 (Z X C)' : '기본';   // 기술 키가 생기기 전에 저장한 배치: 바꾼 키는 그대로 두고 빈 동작만 채움
    for (const a of ['skill', 'shade']) if (!b[a]) { const f = KEYSETS[old][a].concat('KeyV', 'KeyB', 'KeyG', 'KeyH').filter(c => !used.includes(c)); b[a] = KEYSETS[old][a].filter(c => f.includes(c)); if (!b[a].length) b[a] = [f[0]]; used.push(...b[a]); }
    if (Object.keys(ACTIONS).every(a => Array.isArray(b[a]) && b[a].length && b[a].every(c => typeof c === 'string'))) binds = b;
  } } catch (e) { /* 기본값 */ }
  const saveKeys = () => { try { localStorage.setItem(BIND_KEY, JSON.stringify(binds)); } catch (e) { /* 무시 */ } };
  const actOf = code => Object.keys(ACTIONS).find(a => binds[a].includes(code)) || SYSKEYS[code];
  // 새 키로 바꿈: 다른 동작이 쓰던 키면 거기서 빼고, 그 동작의 키가 없어지면 서로 맞바꿈
  function rebind(a, code) {
    if (code === 'Escape' || code === 'Enter' || code === 'Tab') return false;
    const o = Object.keys(ACTIONS).find(k => k !== a && binds[k].includes(code)), was = binds[a];
    if (o) { binds[o] = binds[o].filter(c => c !== code); if (!binds[o].length) binds[o] = [was.find(c => c !== code)]; }
    binds[a] = [code]; delete lastCode[a]; for (const k in held) held[k] = false; saveKeys(); return true;
  }
  const KEYNAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Mouse0: '왼쪽 클릭', Mouse1: '가운데 클릭', Mouse2: '오른쪽 클릭',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps' };
  const keyName = c => KEYNAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '숫자판 ');
  // 안내에 보여 줄 키: 마지막에 실제로 누른 키. 아직이면 이동하는 손에 맞춰(WASD로 걷는 사람에겐 X 대신 J)
  const lastCode = {};
  // 포인터 조준: 마우스로 공격하면 포인터가 있는 쪽(위·아래·좌·우)으로 벰. 키보드로 공격하면 예전처럼 방향키를 따름
  const AIM_KEY = 'sporewood-aim-v1'; let aimOn = true, aimAt = null, atkBy = null;   // aimAt = 포인터 자리(화면 960×540 기준), atkBy = 마지막 공격이 마우스인지 키인지
  try { aimOn = localStorage.getItem(AIM_KEY) !== 'keys'; } catch (e) { /* 기본값 */ }
  function setAim(on) { aimOn = on; try { localStorage.setItem(AIM_KEY, on ? 'mouse' : 'keys'); } catch (e) { /* 무시 */ } }
  const wasdUser = () => ['left', 'right'].some(k => /^Key/.test(lastCode[k] || '')), mouseBtn = () => binds.attack.find(c => /^Mouse/.test(c));
  const mouseUser = () => aimOn && !!aimAt && !!mouseBtn() && (atkBy === 'mouse' || (!atkBy && wasdUser()));   // 아직 공격해 보지 않았으면, WASD로 걸으며 마우스를 움직인 사람
  const mouseDir = p => {   // 포인터 쪽으로 가장 가까운 방향. 땅에서는 아래 공격이 없으니 좌우로
    const dx = aimAt.x - (cx(p) - cam.x), dy = aimAt.y - (cy(p) - cam.y), far = Math.hypot(dx, dy) > 14;
    return { dir: held.up || (far && -dy > Math.abs(dx)) ? 'up' : !p.onGround && (held.down || (far && dy > Math.abs(dx))) ? 'down' : 'side', face: Math.abs(dx) > 8 ? Math.sign(dx) : p.face };
  };
  function lab(a) {
    const pad = PF.padLab(a); if (pad) return pad;
    if (SYSKEYS[a]) return keyName(a);
    if (a === 'attack' && mouseUser()) return keyName(mouseBtn());
    const L = binds[a]; if (L.includes(lastCode[a])) return keyName(lastCode[a]);
    return keyName(wasdUser() && L.find(c => ['KeyJ', 'KeyE', 'KeyQ'].includes(c) || ['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(c)) || L[0]);
  }
  const btn = a => TOUCH ? { jump: '점프', attack: '공격', dash: '대시', heal: '회복', skill: '기술', shade: '그림자', up: '위' }[a] + ' 단추' : lab(a);
  const held = {}, pressed = {};
  function press(a) { if (a === 'heal' && PF.healKey(true)) return; if (!held[a]) pressed[a] = true; held[a] = true; audioInit(); }
  function release(a) { if (a === 'heal' && PF.healKey(false)) return; held[a] = false; }
  let capture = null;   // 설정 창에서 새 키를 기다리는 중
  const inPanel = e => e.target instanceof Element && e.target.closest('#tune') && /^(BUTTON|INPUT|SELECT)$/.test(e.target.tagName);
  addEventListener('keydown', e => {
    if (capture) { e.preventDefault(); if (!e.repeat) { const f = capture; capture = null; f(e.code); } return; }
    const a = actOf(e.code);
    if (!a || e.metaKey || (e.ctrlKey && !/^Control/.test(e.code) && !binds.attack.concat(binds.jump, binds.dash, binds.heal, binds.skill, binds.shade).some(c => /^Control/.test(c)))) return;   // Ctrl+R 같은 브라우저 단축키는 그대로
    if (inPanel(e) && !['tune', 'pause'].includes(a)) return;   // 설정 창의 단추·슬라이더를 키보드로 쓰는 중
    e.preventDefault();
    if (!e.repeat) { lastCode[a] = e.code; if (a === 'attack') atkBy = 'key'; press(a); }
  });
  addEventListener('keyup', e => { const a = actOf(e.code); if (a) release(a); });
  addEventListener('blur', () => { for (const k in held) held[k] = false; });
  const consume = a => { if (pressed[a]) { pressed[a] = false; return true; } return false; };

  // 캔버스 안 버튼 (타이틀 메뉴, 멈춤 메뉴): 그릴 때마다 영역을 다시 등록하고 클릭·호버로 고름
  let clickZones = [];
  const zone = (x, y, w, h, act, hover) => clickZones.push({ x, y, w, h, act, hover });
  function canvasPos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 960, y: (e.clientY - r.top) / r.height * 540 }; }
  const hitZone = q => clickZones.find(z => q.x >= z.x && q.x <= z.x + z.w && q.y >= z.y && q.y <= z.y + z.h);
  // 마우스 단추를 하나 누른 채 다른 단추를 누르거나 떼면 브라우저는 pointermove로만 알려 줌 → 눌린 단추를 직접 견줘서, 공격을 누른 채로도 대시가 되고 떼는 순간 멈추게 함
  const MBIT = [1, 4, 2, 8, 16]; let mouseDown = 0;
  function mouseSync(e) {
    MBIT.forEach((bit, button) => {
      const a = actOf('Mouse' + button);
      if (mouseDown & bit && !(e.buttons & bit)) { if (a) release(a); }
      else if (!(mouseDown & bit) && e.buttons & bit && mode === 'play' && !capture && (e.target === cv || outside(e))) mousePress(e, button);
    });
    mouseDown = e.buttons;
  }
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') mouseDown = e.buttons | MBIT[e.button]; }, true);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { aimAt = canvasPos(e); mouseSync(e); } });
  cv.addEventListener('pointermove', e => { const z = hitZone(canvasPos(e)); cv.style.cursor = z ? 'pointer' : ''; if (z && z.hover) z.hover(); });
  const mousePress = (e, button = e.button) => { const c = 'Mouse' + button, a = actOf(c); if (!a) return; e.preventDefault(); lastCode[a] = c; aimAt = canvasPos(e); if (a === 'attack') atkBy = 'mouse'; press(a); };   // 마우스 공격·대시
  const outside = e => mode === 'play' && !capture && (e.target === document.documentElement || e.target === document.body || e.target.id === 'wrap');   // 화면 위아래의 검은 여백을 가리켜도 공격이 됨
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && outside(e)) mousePress(e); });
  addEventListener('contextmenu', e => { if (outside(e)) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    const q = canvasPos(e), z = hitZone(q); audioInit();
    if (capture && e.pointerType === 'mouse') { const f = capture; capture = null; e.preventDefault(); f('Mouse' + e.button); return; }
    if (z && e.button === 0) { e.preventDefault(); z.act(); }
    else if (mode === 'play' && e.pointerType === 'mouse') mousePress(e);
    else if (mode === 'map') { mapDrag = q; cv.setPointerCapture?.(e.pointerId); }     // 지도: 끌어서 옮기기
    else if (mode === 'ending') { press('jump'); setTimeout(() => release('jump'), 60); }   // 엔딩: 눌러서 넘기기
  });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (e.pointerType === 'mouse') mouseSync(e); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  let mapDrag = null;
  cv.addEventListener('pointermove', e => {
    if (!mapDrag || mode !== 'map') return;
    const q = canvasPos(e), k = mapScale() * mapView.zoom; mapPan((mapDrag.x - q.x) / k, (mapDrag.y - q.y) / k); mapDrag = q;
  });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { mapDrag = null; });
  // 터치 버튼
  document.querySelectorAll('[data-a]').forEach(b => {
    const a = b.dataset.a;
    const up = e => { e.preventDefault(); release(a); b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (a === 'attack') atkBy = 'key'; press(a); b.classList.add('on'); });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
  });

  // ───────────── 소리 (audio.js) ─────────────
  const AU = window.AUDIO;
  const audioInit = () => AU.init();
  addEventListener('pointerdown', audioInit);
  // 화면 가로 위치 → 좌우 소리 위치
  const panX = x => (x == null || !room) ? 0 : Math.max(-0.8, Math.min(0.8, (x - cam.x - VW / 2) / (VW / 2) * 0.8));
  const snd = (name, x, k) => AU.sfx(name, panX(x), k);
  const SND = {
    jump: () => snd('jump', cx(P)), swing: () => snd('swing', cx(P)), hit: () => snd('hit', cx(P) + P.face * 30),
    hurt: () => snd('hurt', cx(P)), dash: () => snd('dash', cx(P)), pick: () => snd('select'), shard: () => snd('shard', cx(P)),
    heal: () => snd('heal'), boom: () => snd('boom', cx(P)), clink: () => snd('clink', cx(P) + P.face * 30), item: () => snd('item'),
  };
  AU.music('title');

  // 음악 층: 적이 덤비면 타악이 더해지고, 휴식처 가까이에서는 부드러워지고, 앉으면 이 게임의 주제 가락이 흐름
  let moodT = 0;
  function moodTick(dt) {
    if ((moodT -= dt) > 0 || !AU.ready || mode === 'pause' || mode === 'map') return;
    moodT = 0.2;
    const on = mode === 'play' && room && !P.dead, near = on ? Math.min(999, ...benches.map(b => Math.hypot(cx(P) - b.x - b.w / 2, cy(P) - b.y))) : 999;
    AU.mood({ battle: on && enemies.some(e => !e.dead && Math.abs(cx(e) - cx(P)) < 250 && Math.abs(cy(e) - cy(P)) < 110), rest: (330 - near) / 250, sit: mode === 'bench' });
  }

  // ───────────── 저장 ─────────────
  const BEST_KEY = 'sporewood-best-v2';   // v2: 3스테이지까지의 기록
  function newSave() {
    return {
      dash: false, claw: false, maxHp: 5, owned: [], equipped: [], shards: 0, nail: 0,
      djump: false, wardenDead: false, owlDead: false, fenDead: false, crabDead: false, hartDead: false,
      bench: { room: 'start', x: 6, y: 19 }, visited: {}, got: {}, bossDead: false,
      ember: false, glide: false, vine: false, shade: false, wick: 0,   // 2·3스테이지 기술, 포자 심지
      lost: null, deaths: 0, time: 0, endPending: false, met: {}, perfect: {}, golden: false,
      rests: {}, thread: false, loops: 0, grow: {},   // 쉬어 본 휴식처, 실뿌리 길, 매듭 고리(문양 칸)
    };
  }
  const SKILLS = {
    ember: { name: '불씨 던지기', act: 'skill', col: '#ffab5a', cd: 0.75 }, glide: { name: '갓 활공', act: 'jump', col: '#ffd9a0' },
    vine: { name: '별 덩굴', act: 'skill', col: '#b8ec8a' }, shade: { name: '달그림자', act: 'shade', col: '#c9b4ff', cd: 1.6 },
  };
  let S = newSave();
  function saveGame() { PF.writeSave(S); }   // 고른 저장 칸에 (1번 칸 = sporewood-save-v1)
  // 기술이 생기기 전의 저장: 이미 지나온 길에 새 방이 끼어들었으므로, 그 방의 기술을 주고 길을 열어 둠
  function migrate(s) {
    const V = s.visited, open = id => { const r = WD.rooms[id]; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.grid[y][x] === 'b') s.got[`${id}:b:${x},${y}`] = true; for (const g of r.gates || []) s.got[`${id}:gate:${g.g}`] = true; };
    if (!Object.keys(s.rests).length) for (const id in V) if (WD.rooms[id] && WD.rooms[id].ents.some(e => e.type === 'R')) s.rests[id] = true;   // 예전 저장: 가 본 방의 휴식처는 쉬어 본 것으로
    const n = [];
    for (const [k, room, past, more] of [['ember', 'ember9', ['ember5', 'ember3', 'ember7', 'frost1']], ['glide', 'ember10', ['ember7', 'ember4', 'frost1', 'frost3'], 'ember11'], ['vine', 'frost9', ['frost5', 'frost3', 'frost6', 'frost4']], ['shade', 'frost10', ['frost6', 'frost7', 'frost4'], 'frost11']])
      if (!s[k] && !V[room] && past.some(id => V[id])) { s[k] = true; n.push(SKILLS[k].name); open(room); if (more) open(more); }
    if (n.length) s.gift = n.join(' · ');
    return s;
  }
  function loadSave(n) {
    try { const raw = localStorage.getItem(PF.slotKey(n)); if (raw) { const s = migrate(PF.mend(Object.assign(newSave(), JSON.parse(raw)))); s.endPending = !!s.hartDead && !s.ended && (!!s.endPending || !localStorage.getItem(BEST_KEY)); return s; } }   // 엔딩 기록이 없으면 아직 못 본 것
    catch (e) { /* 무시 */ }
    return null;
  }
  const has = id => S.equipped.includes(id);
  // 수집 요소: 능력 3, 생명 그릇 3, 문양 7
  function collectStats() {
    let total = 0, got = 0;
    for (const id in WD.rooms) for (const e of WD.rooms[id].ents) {
      if (!COLLECTIBLES.includes(e.type)) continue;
      total++; if (S.got[`${id}:${e.x},${e.y}`]) got++;
    }
    return { got, total };
  }
  const slotCap = () => 3 + (S.golden ? 1 : 0) + (S.loops || 0) + GR.slot();   // 완벽 회피 기록을 다 모으면 한 칸 더
  const slotsUsed = () => S.equipped.reduce((n, id) => n + WD.sigils[id].cost, 0);

  // ───────────── 상태 ─────────────
  let mode = 'title';
  let room, grid, enemies, items, projs, waves, parts, shardDrops, benches, bouncers, boss, warden, owl, keeper, crab, hart, bell, xHp, crumbles, art;
  const bossList = () => [boss, warden, owl, keeper, crab, hart, ...MB.list()];
  let cam = { x: 0, y: 0, look: 0, lookY: 0 }, shake = 0, freeze = 0, transition = null, hurtFlash = 0;
  const kick = { x: 0, y: 0 }, impacts = []; let budPulse = 0;  // 타격감: 화면 밀림, 타격 섬광, 꽃봉오리 맥동
  let banner = null, popup = null, menuIdx = 0, titleIdx = 0, deathT = 0, endT = 0;
  let manual = false;
  const lastSafe = { x: 0, y: 0 };
  const P = {
    x: 0, y: 0, w: 16, h: 30, vx: 0, vy: 0, face: 1, onGround: false, coyote: 0, jumpBuf: 0,
    jumping: false, dashT: 0, dashDir: 1, dashCd: 0, airDash: true, wall: 0, lastWall: 0, wallCoyote: 0,
    wjLock: 0, knockT: 0, inv: 0, hp: 5, gauge: 0, healT: 0, atkT: 0, atkCd: 0, atkDir: 'side',
    swingHits: null, dropT: 0, hazardT: 0, hazardMoved: false, dead: false, anim: 0,
    atkBuf: 0, dashBuf: 0, sx: 1, sy: 1, lookT: 0, dustT: 0, airJumps: 0, scarf: null,
    skillBuf: 0, shadeBuf: 0, skillCd: 0, shadeCd: 0, shadeT: 0, flipCd: 0, hook: null, ringCd: 0, lastRing: null, gliding: false, glideArm: false, throwT: 0,
  };

  // ───────────── 타일/충돌 ─────────────
  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= room.w || ty >= room.h) return '.';
    return grid[ty][tx];
  }
  const solidAt = (tx, ty) => SOLID[tileAt(tx, ty)] === 1;
  function moveX(o, dx) {
    o.x += dx;
    const t0 = Math.floor(o.y / T), t1 = Math.floor((o.y + o.h - 0.01) / T);
    if (dx > 0) {
      const tx = Math.floor((o.x + o.w - 0.01) / T);
      for (let ty = t0; ty <= t1; ty++) if (solidAt(tx, ty)) { o.x = tx * T - o.w; return true; }
    } else if (dx < 0) {
      const tx = Math.floor(o.x / T);
      for (let ty = t0; ty <= t1; ty++) if (solidAt(tx, ty)) { o.x = (tx + 1) * T; return true; }
    }
    return false;
  }
  function moveY(o, dy, oneway = true) {
    const prevBottom = o.y + o.h;
    o.y += dy;
    const l = Math.floor(o.x / T), r = Math.floor((o.x + o.w - 0.01) / T);
    if (dy > 0) {
      const ty = Math.floor((o.y + o.h - 0.01) / T);
      for (let tx = l; tx <= r; tx++) {
        const t = tileAt(tx, ty);
        if (SOLID[t] || (oneway && (t === '=' || t === '~' || t === 'm' || t === 'u') && !o.dropping && prevBottom <= ty * T + 0.5)) {
          o.y = ty * T - o.h; return 'down';
        }
      }
    } else if (dy < 0) {
      const ty = Math.floor(o.y / T);
      for (let tx = l; tx <= r; tx++) if (solidAt(tx, ty)) { o.y = (ty + 1) * T; return 'up'; }
    }
    return null;
  }
  function overlapTile(o, ch, inset = 3) {
    const l = Math.floor((o.x + inset) / T), r = Math.floor((o.x + o.w - inset) / T);
    const t = Math.floor((o.y + inset) / T), b = Math.floor((o.y + o.h - 1) / T);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (tileAt(tx, ty) === ch) return true;
    return false;
  }
  function touchingWall(o) {
    const t = Math.floor((o.y + 4) / T), b = Math.floor((o.y + o.h - 4) / T);
    const lx = Math.floor((o.x - 1) / T), rx = Math.floor((o.x + o.w + 1) / T);
    for (let ty = t; ty <= b; ty++) {
      if (solidAt(lx, ty)) return -1;
      if (solidAt(rx, ty)) return 1;
    }
    return 0;
  }
  function boxFree(x, y, w, h) {
    const l = Math.floor(x / T), r = Math.floor((x + w - 0.01) / T);
    const t = Math.floor(y / T), b = Math.floor((y + h - 0.01) / T);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (solidAt(tx, ty)) return false;
    return true;
  }
  // 점프하다 머리가 모서리에 몇 px 걸리면 옆으로 살짝 밀어 통과시킨다
  function cornerCorrect(o, dy) {
    const ny = o.y + dy;
    if (boxFree(o.x, ny, o.w, o.h)) return;
    for (let d = 1; d <= TUNE.corner; d++) {
      for (const s of [1, -1]) {
        if (boxFree(o.x + s * d, ny, o.w, o.h) && boxFree(o.x + s * d, o.y, o.w, o.h)) { o.x += s * d; return; }
      }
    }
  }
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const cx = o => o.x + o.w / 2, cy = o => o.y + o.h / 2;

  // ───────────── 파티클/연출 ─────────────
  function burst(x, y, n, color, speed = 200, life = 0.5, size = 3, g = 600) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color, size, g });
    }
  }
  function showBanner(text, sub, dur = 2.6, y = 0) { banner = { text, sub, t: dur, max: dur, y }; }
  // 스테이지 카드: 새 스테이지에 처음 들어설 때와, 보스를 이겨 통과했을 때
  function showStage(n) { showBanner(STAGES[n].name, WD.rooms[STAGES[n].first].name, 3.4); banner.card = STAGES[n].col; banner.top = `${n}스테이지`; if (n === 2) banner.y = 100; /* 첫 방의 결정 더미와 겹치지 않게 위로 */ }
  function stageClear(n) { if (echo) return; showBanner(`${n}스테이지 통과`, `${STAGES[n + 1].after}  →`, 4, P.y - cam.y < 190 ? 330 : 104); snd('ability'); saveGame(); }
  function openDoor() {
    if (!room.door || tileAt(...room.door.tiles[0]) !== 'd') return;
    for (const [x, y] of room.door.tiles) { grid[y][x] = '.'; burst(x * T + 6, y * T + 12, 16, STAGES[stageOf(room.links.right.to)].col, 240, 0.9, 4); }
    snd('breakwall', room.door.tiles[0][0] * T); shake = Math.max(shake, 8);
  }
  function showPopup(text, sub) { popup = { text, sub, t: 3.2 }; }

  // ───────────── 방 불러오기 ─────────────
  // ───────────── 늪물 ─────────────
  let water = { tiles: [], runs: [] };
  const isWater = (x, y) => tileAt(Math.floor(x / T), Math.floor(y / T)) === 'w';
  function buildWater() {
    const tiles = [], runs = [];
    for (let y = 0; y < room.h; y++) {
      let run = null;
      for (let x = 0; x < room.w; x++) {
        if (grid[y][x] !== 'w') { run = null; continue; }
        tiles.push([x, y]);
        if (y > 0 && grid[y - 1][x] === 'w') { run = null; continue; }
        if (run && run.x1 === x - 1) run.x1 = x; else { run = { x0: x, x1: x, y }; runs.push(run); }
      }
    }
    water = { tiles, runs };
  }
  function splash(x, y, n) {
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = 90 + Math.random() * 200; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, max: 0.5, color: i % 3 ? '#9fe8d0' : '#e8fff4', size: 2.5, g: 900 }); }
  }
  function surfaceAbove(x, y) { let ty = Math.floor(y / T); const tx = Math.floor(x / T); while (ty > 0 && tileAt(tx, ty - 1) === 'w') ty--; return ty * T; }
  function makeEnemy(type, tx, ty, boss) {
    const base = {
      C: { w: 24, h: 16, hp: 2, drop: 3 },
      F: { w: 20, h: 18, hp: 3, drop: 4 },
      S: { w: 22, h: 22, hp: 3, drop: 5 },
      K: { w: 28, h: 20, hp: 4, drop: 6 },
      Y: { w: 18, h: 16, hp: 2, drop: 3 },
      L: { w: 20, h: 18, hp: 3, drop: 4 },
      Q: { w: 18, h: 18, hp: 2, drop: 3 },
      Z: { w: 22, h: 22, hp: 4, drop: 6 },
      V: { w: 22, h: 16, hp: 3, drop: 5 },
      E: { w: 26, h: 14, hp: 3, drop: 5 },
      J: { w: 20, h: 20, hp: 2, drop: 4 },
      A: { w: 26, h: 20, hp: 4, drop: 6 },
      T: { w: 24, h: 16, hp: 4, drop: 6 },
      g: { w: 28, h: 20, hp: 5, drop: 7 },
      i: { w: 20, h: 22, hp: 4, drop: 7 },
      n: { w: 30, h: 20, hp: 4, drop: 6 },
    }[type] || WD.foes[type];
    const e = Object.assign({ type, vx: 0, vy: 0, dir: -1, t: Math.random() * 2, flash: 0, kx: 0, kT: 0, aggro: false }, base);
    e.x = tx * T + (T - e.w) / 2;
    e.y = (ty + 1) * T - e.h;
    if (type === 'L') e.y = ty * T;           // 천장에 매달려 있음
    if (type === 'E') { e.st = 'under'; e.t = Math.random(); }
    if (type === 'J' || type === 'T' || type === 'i') e.y = ty * T;
    if (boss) { const x = cx(e), y = e.y + e.h; e.big = 1.5; e.w = Math.round(e.w * 1.5); e.h = Math.round(e.h * 1.5); e.x = x - e.w / 2; e.y = y - e.h; e.hp = e.hp * 4; e.drop *= 4; }   // 우두머리: 크고 질김
    e.hx = e.x; e.hy = e.y; if (e.st !== 'under') e.st = 'idle';
    return e;
  }
  function spawnEnemies() {
    enemies = [];
    for (const e of room.ents) if (WD.foes[e.type]) enemies.push(makeEnemy(e.type, e.x, e.y));   // world-b.js의 새 적 (이름이 여러 글자)
    for (const e of room.ents) if (ENEMY_TYPES.includes(e.type)) enemies.push(makeEnemy(e.type, e.x, e.y));
    enemies = GR.vary(enemies);   // 새 여정: 자리마다 다른 적
  }
  function loadRoom(id, spawn) {
    echo = echoNext; echoNext = null;
    room = WD.rooms[id];
    grid = room.grid.map(r => r.slice());
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
      if (grid[y][x] === 'X' && S.got[`${id}:X:${x},${y}`]) grid[y][x] = '.';
    }
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) if (grid[y][x] === 'b' && S.got[`${id}:b:${x},${y}`]) grid[y][x] = '.';
    for (const g of room.gates || []) if (S.got[`${id}:gate:${g.g}`] || g.skill && (S[g.skill] || spawn.mark === g.from && (S.got[`${id}:gate:${g.g}`] = true))) for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) grid[y][x] = '.';
    if (room.door && (echo || !S[room.door.flag])) for (const [x, y] of room.door.tiles) grid[y][x] = 'd';
    WB.prep();
    art = window.ART.buildRoom(room, grid, RS);
    buildWater(); buildHazards(); buildEvents(); buildSkills(); buildHum();
    AU.room(id, art.themeKey);
    items = []; projs = []; waves = []; parts = []; shardDrops = []; benches = []; bouncers = []; boss = null; warden = null; owl = null; keeper = null; crab = null; hart = null; bell = room.id === 'belfry' ? { swing: 0, ang: 0 } : null; xHp = {}; crumbles = {};
    MB.reset(); spawnEnemies();
    for (const e of room.ents) {
      if (ENEMY_TYPES.includes(e.type)) continue;
      if (WD.foes[e.type]) continue;
      if (e.type === 'U' && !S.wardenDead) continue;   // 수호자를 쓰러뜨려야 나타남
      if (e.type === '5' && !S.owlDead) continue;      // 올빼미를 쓰러뜨려야 나타남
      if (e.type === '8' && !S.fenDead) continue;      // 등롱지기를 쓰러뜨려야 나타남
      if (e.type === 'R') benches.push({ tx: e.x, ty: e.y, x: e.x * T - 8, y: (e.y + 1) * T - 14, w: 40, h: 14 });
      else if (e.type === 'O') bouncers.push({ x: e.x * T + 2, y: e.y * T + 4, w: 20, h: 18, squash: 0 });
      else if (e.type === 'B') { if (echo || !S.bossDead) boss = makeBoss(e.x, e.y); }
      else if (e.type === 'M') { if (echo || !S.wardenDead) warden = makeWarden(e.x, e.y); }
      else if (e.type === 'N') { if (echo || !S.owlDead) owl = makeOwl(e.x, e.y); }
      else if (e.type === 'P') { if (echo || !S.fenDead) keeper = makeKeeper(e.x, e.y); }
      else if (e.type === 'c') { if (echo || !S.crabDead) crab = makeCrab(e.x, e.y); }
      else if (e.type === 'h') { if (echo || !S.hartDead) hart = makeHart(e.x, e.y); }
      else if (MB.spawn(e)) continue;   // 중간 보스 (foes-b.js)
      else {
        const key = `${id}:${e.x},${e.y}`;
        if (!S.got[key]) items.push({ type: SIGIL_ENT[e.type] || e.type, x: e.x * T + 4, y: e.y * T + 2, w: 16, h: 20, key, t: Math.random() * 6 });
      }
    }
    if (spawn.mark) placeAt(room.marks[spawn.mark].x, room.marks[spawn.mark].y);
    else placeAt(spawn.x, spawn.y);
    WB.build();
    lastSafe.x = P.x; lastSafe.y = P.y;
    if (!S.visited[id]) { S.visited[id] = true; const n = stageOf(id); if (STAGES[n].first === id) showStage(n); else showBanner(room.name, '', 2.6); }
    snapCamera();
  }
  function placeAt(tx, ty) { P.x = tx * T + (T - P.w) / 2; P.y = (ty + 1) * T - P.h; }

  function startTransition(cb) { transition = { t: 0, phase: 'out', cb }; }

  function newGame() {
    S = newSave();
    resetPlayer();
    loadRoom(WD.startRoom, { x: S.bench.x, y: S.bench.y });
    mode = 'play';
    saveGame();
  }
  function titleStart(i) {
    if (mode !== 'title' || transition) return;
    const L = PF.titleItems(); titleIdx = Math.min(i, L.length - 1); L[titleIdx].act();
  }
  function beginGame(n) { snd('select'); startTransition(() => { const s = n && loadSave(n); if (s) continueGame(s); else { newGame(); ST.intro(); } }); }   // n번 칸을 이어서, 없으면 새로
  function continueGame(saved) {
    S = saved;
    resetPlayer();
    loadRoom(S.bench.room, { x: S.bench.x, y: S.bench.y });
    mode = 'play';
    GR.asked();
    if (S.gift) { showPopup('새 기술을 익혔다', S.gift); popup.t = 6; delete S.gift; saveGame(); }
  }
  function resetPlayer() {
    Object.assign(P, { vx: 0, vy: 0, hp: S.maxHp, gauge: 0, dead: false, inv: 0, dashT: 0, healT: 0, atkT: 0, knockT: 0, hazardT: 0, wjLock: 0, face: 1,
      atkCd: 0, dashCd: 0, atkBuf: 0, dashBuf: 0, jumpBuf: 0, airJumps: 0, sx: 1, sy: 1, skillBuf: 0, shadeBuf: 0, skillCd: 0, shadeCd: 0, shadeT: 0, flipCd: 0, hook: null, lastRing: null, gliding: false, glideArm: false, throwT: 0, art: null, skimT: 0 });
  }

  // ───────────── 플레이어 ─────────────
  function hurt(n, srcX, ignoreInv) {
    if (P.dead || mode !== 'play') return;
    if (!ignoreInv && P.shadeT > 0) return;   // 달그림자: 그림자인 동안은 맞지 않음
    if (!ignoreInv && (P.inv > 0 || (has('0') && P.dashT > 0))) return;
    if (dying()) { if (!ignoreInv) return; n = 0; }   // 보스를 쓰러뜨린 뒤: 가시는 되돌려 보내기만 함
    if (WB.soft()) n = 0;   // 시험 방: 부딪혀도 체력은 줄지 않음
    if (bigRun && n > 0) { bigRun.hit = true; S.met['hit_' + bigRun.id] = 1; }
    P.hp -= n; P.inv = INVULN * (has('4') ? 1.6 : 1) * DIFF.inv; P.healT = 0; P.dashT = 0;
    freeze = 0.12; shake = 9; hurtFlash = 0.35; SND.hurt(); if (n > 1) { freeze = 0.2; shake = 15; snd('crunch', cx(P)); }   // 큰 일격
    burst(cx(P), cy(P), 14, '#ffffff', 260, 0.4, 3);
    if (srcX != null) { P.knockT = 0.18; P.vx = (cx(P) < srcX ? -1 : 1) * 280; P.vy = -320; P.jumping = false; }
    if (P.hp <= 0) die();
  }
  function hazardHit() {
    if (P.hazardT > 0 || P.dead) return;
    hurt(1, null, true);
    if (P.dead) return;
    P.hook = null; P.gliding = false; P.hazardT = 0.55; P.hazardMoved = false; P.vx = 0; P.vy = 0;
  }
  function die() {
    P.dead = true; P.hp = 0; deathT = 1.5; snd('die'); AU.duck(true);
    if (echo) { burst(cx(P), cy(P), 40, '#a9c8ff', 320, 1, 4); return; }   // 기억 속에서는 잃는 것이 없음
    S.deaths++;
    const at = P.hazardT > 0 ? lastSafe : P;
    if (S.shards - GR.lose(S.shards) > 0) S.lost = { room: room.id, x: at.x, y: at.y, amount: S.shards };
    { const keep = GR.lose(S.shards); if (S.lost && S.shards > 0) S.lost.amount -= keep; S.shards = keep; }   // 질긴 주머니 끈: 절반은 남음
    burst(cx(P), cy(P), 40, '#e8d9b5', 320, 1, 4);
    saveGame();
  }
  function respawnAtBench() {
    AU.duck(false);
    resetPlayer();
    loadRoom(S.bench.room, { x: S.bench.x, y: S.bench.y });
  }
  function updateSafe() {
    const l = Math.floor(P.x / T), r = Math.floor((P.x + P.w - 0.01) / T);
    const fy = Math.floor((P.y + P.h + 1) / T);
    if (!(solidAt(l, fy) || tileAt(l, fy) === '=') || !(solidAt(r, fy) || tileAt(r, fy) === '=')) return;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) if ('^v'.includes(tileAt(l + dx, fy + dy))) return;
    lastSafe.x = P.x; lastSafe.y = P.y;
  }
  function standingOnOneWay() {
    if (!P.onGround) return false;
    const fy = Math.floor((P.y + P.h + 1) / T);
    const l = Math.floor(P.x / T), r = Math.floor((P.x + P.w - 0.01) / T);
    for (let tx = l; tx <= r; tx++) if (solidAt(tx, fy)) return false;
    return '=~mu'.includes(tileAt(l, fy)) || '=~mu'.includes(tileAt(r, fy));
  }
  const nailDamage = () => 1 + S.nail + (has('3') ? 1 : 0) + (has('9') && P.hp <= 2 ? 1 : 0);
  function pogo() { S.met.l_pogo = 9; snd('pogo', cx(P)); P.vy = -TUNE.pogo; P.airDash = true; P.airJumps = 1; P.hovers = 2; P.jumping = true; P.dashT = 0; P.sx = 0.8; P.sy = 1.2; }
  function swingBox() {
    if (P.art) return GR.box();   // 이슬 베기·스침 베기 (growth.js)
    const r = NAIL + GR.reach();
    if (P.atkDir === 'up') return { x: P.x - 12, y: P.y - r, w: P.w + 24, h: r };
    if (P.atkDir === 'down') return { x: P.x - 12, y: P.y + P.h - 4, w: P.w + 24, h: r };
    return { x: P.face > 0 ? P.x + P.w : P.x - r, y: P.y - 6, w: r, h: P.h + 4 };
  }
  function addGauge(n) {
    const before = P.gauge;
    P.gauge = Math.min(GAUGE_MAX, P.gauge + n * DIFF.gauge);
    budPulse = Math.max(budPulse, 0.25);
    if (Math.floor(before / HEAL_COST) < Math.floor(P.gauge / HEAL_COST)) { budPulse = 0.7; snd('ready'); }
  }

  // 무너지는 발판
  function stepOnCrumble() {
    const fy = Math.floor((P.y + P.h + 1) / T);
    for (const tx of [Math.floor(P.x / T), Math.floor((P.x + P.w - 0.01) / T)]) {
      if (tileAt(tx, fy) !== '~') continue;
      const k = tx + ',' + fy;
      if (!crumbles[k]) { crumbles[k] = { x: tx, y: fy, t: 0.45, back: 0 }; snd('crumble', tx * T); }
    }
  }
  function updateCrumbles(dt) {
    for (const k in crumbles) {
      const c = crumbles[k];
      if (c.t > 0) {
        c.t -= dt;
        if (Math.random() < 0.3) parts.push({ x: c.x * T + Math.random() * T, y: c.y * T + 6, vx: 0, vy: 40, life: 0.4, max: 0.4, color: '#8a7f99', size: 2, g: 400 });
        if (c.t <= 0) { grid[c.y][c.x] = '.'; c.back = 2.5; burst(c.x * T + T / 2, c.y * T + 4, 8, '#8a7f99', 120, 0.5, 3); }
      } else if ((c.back -= dt) <= 0 && !overlap(P, { x: c.x * T, y: c.y * T, w: T, h: T })) {
        grid[c.y][c.x] = '~'; delete crumbles[k];
      }
    }
  }
  function updatePlayer(dt) {
    const p = P;
    if (p.dead) return;
    p.anim += dt;
    for (const k of ['inv', 'dashCd', 'atkCd', 'coyote', 'jumpBuf', 'knockT', 'wjLock', 'dropT', 'wallCoyote', 'atkBuf', 'dashBuf', 'skillBuf', 'shadeBuf', 'skillCd', 'shadeCd', 'shadeT', 'flipCd', 'ringCd', 'throwT']) p[k] = Math.max(0, p[k] - dt);
    const ease = Math.min(1, dt * 14);
    p.sx += (1 - p.sx) * ease; p.sy += (1 - p.sy) * ease;
    p.atkT = Math.max(0, p.atkT - dt);

    if (p.hazardT > 0) {
      p.hazardT -= dt;
      if (p.hazardT < 0.27 && !p.hazardMoved) { p.x = lastSafe.x; p.y = lastSafe.y; p.hazardMoved = true; snapCamera(); }
      if (p.hazardT <= 0) p.hazardT = 0;
      return;
    }

    const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    if (consume('jump')) { p.jumpBuf = Math.max(TUNE.jumpBuf, STEP); p.glideArm = !p.onGround && p.coyote <= 0 && !p.wall; }
    if (consume('skill')) p.skillBuf = Math.max(TUNE.actBuf, STEP);
    if (consume('shade')) p.shadeBuf = Math.max(TUNE.actBuf, STEP);
    if (p.shadeBuf > 0 && S.shade) useShade(p);
    if (p.skillBuf > 0 && (S.ember || S.vine)) useSkill(p);
    if (p.hook) { flyHook(p, dt); return; }
    if (consume('attack')) p.atkBuf = Math.max(TUNE.actBuf, STEP);
    if (consume('dash')) p.dashBuf = Math.max(TUNE.actBuf, STEP);

    // 회복 (게이지 소모)
    const canHeal = held.heal && p.onGround && p.dashT <= 0 && p.knockT <= 0 && p.gauge >= HEAL_COST && p.hp < S.maxHp;
    if (canHeal) {
      p.healT += dt;
      if (Math.random() < 0.5) parts.push({ x: cx(p) + (Math.random() - 0.5) * 50, y: cy(p) + (Math.random() - 0.5) * 50, vx: 0, vy: -30, life: 0.4, max: 0.4, color: '#bff5d0', size: 2, g: 0, to: p });
      if (p.healT >= HEAL_TIME * (has('8') ? 0.65 : 1)) { p.hp++; p.gauge -= HEAL_COST; p.healT = 0; SND.heal(); burst(cx(p), cy(p), 16, '#bff5d0', 160, 0.5, 3, 0); }
    } else p.healT = 0;
    const healing = p.healT > 0;

    // 대시
    if (p.dashBuf > 0 && S.dash && p.dashCd <= 0 && p.airDash && !healing && p.knockT <= 0) {
      p.dashBuf = 0;
      p.dashT = TUNE.dashT; p.dashCd = has('1') ? TUNE.dashCd / 2 : TUNE.dashCd;
      if (p.wall) p.face = -p.wall; else if (dir) p.face = dir;
      p.dashDir = p.face;
      if (!p.onGround) p.airDash = false;
      p.jumping = false; p.sx = 1.35; p.sy = 0.75; SND.dash();
      burst(cx(p) - p.face * 10, cy(p), 6, '#e8d9b5', 120, 0.25, 3, 0);
    }
    // 공격 (누르고 있으면 이어서)
    if (GR.ready(p)) p.atkCd = 0;
    if ((p.atkBuf > 0 || held.attack) && p.atkCd <= 0 && !healing) {
      p.atkBuf = 0;
      p.atkT = ATK_LIFE; p.atkCd = ATK_CD; p.swingHits = new Set();
      const m = atkBy === 'mouse' && aimOn && aimAt && mouseDir(p);
      p.atkDir = m ? m.dir : held.up ? 'up' : (held.down && !p.onGround) ? 'down' : 'side'; if (m) p.face = m.face;
      if (p.atkDir === 'side' && p.wall) p.face = -p.wall;
      // 문양 5 올빼미 깃털: 공중 공격 때 잠깐 떠오름 (점프마다 2번)
      if (has('5') && !p.onGround && !p.wall && p.hovers > 0 && p.atkDir !== 'down' && p.vy > -120) {
        p.hovers--; p.vy = -170; p.jumping = false;
        burst(cx(p), cy(p) + 6, 6, '#ffcf7a', 90, 0.3, 2);
      }
      GR.begin(p);
      SND.swing();
    }

    // 가로 이동
    if (p.dashT > 0) {
      p.dashT -= dt; p.vx = p.dashDir * TUNE.dashV; p.vy = 0;
      if (Math.random() < 0.45) parts.push({ x: cx(p) - p.dashDir * 8, y: cy(p) + (Math.random() - 0.5) * 22, vx: -p.dashDir * 90, vy: 0, life: 0.28, max: 0.28, color: '#a8f0de', size: 3.4, g: 0 });
      if (p.dashT <= 0) p.vx = p.dashDir * TUNE.run; // 대시가 끝나면 달리기 속도로 이어짐
    } else if (p.knockT > 0 || p.wjLock > 0) {
      /* 넉백·벽 점프 중에는 조작 잠금 */
    } else if (healing) p.vx = 0;
    else {
      const target = dir * TUNE.run * (has('6') ? 1.12 : 1) * (p.inWater && !has('7') ? 0.6 : 1);
      const ctrl = p.onGround ? 1 : TUNE.airControl;
      if (TUNE.accel <= 0 && ctrl >= 1 && WB.grip(p, dir) >= 1) p.vx = target;
      else {
        const rate = TUNE.run / Math.max(0.001, TUNE.accel) * ctrl * WB.grip(p, dir);
        const d = target - p.vx, m = rate * dt;
        p.vx = Math.abs(d) <= m ? target : p.vx + Math.sign(d) * m;
      }
      if (dir && p.atkT <= 0 && !(held.attack && atkBy === 'mouse' && aimOn && p.dashT <= 0)) p.face = dir;   // 포인터 쪽으로 이어서 베는 동안에는 뒷걸음질해도 몸을 돌리지 않음
    }

    // 늪물: 몸통이 물에 잠기면 느려지고, 땅처럼 점프(헤엄)할 수 있음
    const wasIn = p.inWater;
    p.inWater = !p.dead && isWater(cx(p), cy(p) + 4);
    if (p.inWater) { p.coyote = Math.max(p.coyote, 0.06); p.airDash = true; if (p.vy > 0 || !p.jumping) p.airJumps = 1; }
    if (wasIn !== p.inWater && Math.abs(p.vy) > 60) { splash(cx(p), surfaceAbove(cx(p), cy(p) + 4) , p.inWater ? 14 : 8); snd('splash', cx(p)); }

    // 바람: 위로 부는 바람은 그 속도까지 띄우고, 옆바람은 몸을 밀어냄
    // 갓 활공: 공중에서 점프를 한 번 더 눌러 쥐고 있으면 갓이 펴짐. 뜨거운 바람은 갓을 편 동안에만 떠오름
    if (!held.jump || p.onGround || p.wall) p.glideArm = false;
    const heat = S.glide && p.glideArm && windAt(cx(p), cy(p), true), hot = heat && heat.glide;
    const gl = S.glide && p.glideArm && p.dashT <= 0 && p.knockT <= 0 && !p.inWater && (p.vy > 20 || hot || (p.gliding && p.vy > -60));
    if (gl && !p.gliding) { snd('gust', cx(p), 0.5); p.sx = 1.2; p.sy = 0.86; }
    p.gliding = gl;
    const wd = p.dashT <= 0 && !p.dead ? windAt(cx(p), cy(p), gl) : null, lift = wd && wd.fy < 0 && !p.wall;
    p.inWind = !!wd;
    if (wd) {
      if (lift) { p.vy += (wd.fy - p.vy) * Math.min(1, dt * 5); p.jumping = false; }
      if (wd.fx) { let f = wd.fx; if (has('6') && dir && Math.sign(f) !== dir) f *= 0.5; moveX(p, f * dt); }
      if (Math.random() < 0.3) parts.push({ x: cx(p) + (Math.random() - 0.5) * 16, y: p.y + p.h, vx: (wd.fx || 0) * 0.5, vy: wd.fy ? wd.fy * 0.4 : 0, life: 0.35, max: 0.35, color: '#eef5ff', size: 2, g: 0 });
    }

    // 중력: 떨어질 때는 더 세게, 점프를 누른 채 정점 근처에서는 약하게 (위로 부는 바람 속에서는 바람이 대신)
    if (p.dashT <= 0 && !lift) {
      let g = pGrav();
      if (p.vy > 0) g *= TUNE.fallMul;
      else if (p.jumping && held.jump && Math.abs(p.vy) < 140) g *= 1 - TUNE.apexHang;
      if (p.inWater) {
        // 물속: 가라앉는 힘이 약하고 빨리 떨어지지 않음 (들어올 때 속도는 물이 받아줌)
        g *= 0.35;
        if (p.vy > 150) p.vy += (150 - p.vy) * Math.min(1, dt * 9);
        p.vy = Math.min(has('7') ? 230 : 160, p.vy + g * dt);
      } else if (gl) p.vy = p.vy > GLIDE_V ? Math.max(GLIDE_V, p.vy - 3400 * dt) : Math.min(GLIDE_V, p.vy + g * 0.5 * dt);
      else p.vy = Math.min(TUNE.maxFall, p.vy + g * dt);
    }

    // 벽 붙기
    p.wall = 0;
    if (S.claw && !p.onGround && p.dashT <= 0) {
      const side = touchingWall(p);
      if (side && (dir === side || p.lastCling === side) && p.wjLock <= 0) p.wall = side;
    }
    p.lastCling = p.wall;
    if (p.wall) {
      if (p.vy > WALL_SLIDE) p.vy = WALL_SLIDE;
      if (p.atkT <= 0) p.face = -p.wall;
      p.airDash = true; p.airJumps = 1; p.hovers = 2; p.wallCoyote = 0.1; p.lastWall = p.wall;
    }

    // 점프
    if (p.jumpBuf > 0 && !healing) {
      if (held.down && standingOnOneWay()) { p.dropT = 0.25; p.jumpBuf = 0; }
      else if (p.onGround || p.coyote > 0) {
        p.vy = -pJump() * (p.inWater && !p.onGround ? (has('7') ? 1 : 0.78) : 1); p.jumping = true; p.coyote = 0; p.jumpBuf = 0; p.onGround = false; SND.jump();
        p.sx = 0.75; p.sy = 1.28; burst(cx(p), p.y + p.h, 5, '#8a9', 90, 0.25, 2, 0);
      } else if (S.claw && (p.wall || p.wallCoyote > 0)) {
        const w = p.wall || p.lastWall;
        p.vx = -w * WJ_X; p.vy = -WJ_Y; p.wjLock = WJ_LOCK; p.face = -w;
        p.jumping = true; p.jumpBuf = 0; p.wallCoyote = 0; p.wall = 0; p.lastCling = 0; snd('walljump', cx(p));
        p.sx = 0.8; p.sy = 1.2;
        burst(w > 0 ? p.x + p.w : p.x, cy(p), 6, '#cfe', 120, 0.3, 2);
      } else if (S.djump && p.airJumps > 0 && p.dashT <= 0) {
        // 이단 점프: 포자를 터뜨려 한 번 더 뛰어오름
        p.airJumps--; p.vy = -pJump() * 0.85; p.jumping = true; p.jumpBuf = 0;
        p.sx = 0.8; p.sy = 1.25; snd('djump', cx(p));
        for (let i = 0; i < 12; i++) { const a = Math.PI / 2 + (Math.random() - 0.5) * 2; parts.push({ x: cx(p), y: p.y + p.h, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.35, max: 0.35, color: '#a5f0ff', size: 3, g: 0 }); }
      }
    }
    if (p.jumping && !held.jump && p.vy < 0) { p.vy *= TUNE.jumpCut; p.jumping = false; }
    if (p.vy >= 0) p.jumping = false;

    // 이동
    moveX(p, p.vx * dt);
    p.dropping = p.dropT > 0;
    if (p.vy < 0 && TUNE.corner > 0) cornerCorrect(p, p.vy * dt);
    const fallSpeed = p.vy;
    const hit = moveY(p, p.vy * dt);
    const was = p.onGround;
    p.onGround = hit === 'down';
    if (hit === 'down') p.vy = 0;
    else if (hit === 'up') { p.vy = Math.max(0, p.vy); p.jumping = false; }
    if (p.onGround) {
      p.lastRing = null; p.coyote = TUNE.coyote; p.airDash = true; p.airJumps = 1; p.hovers = 2;
      stepOnCrumble();
      if (!was) {
        const k = Math.min(1, fallSpeed / 900);
        if (k > 0.3) { p.sx = 1 + 0.35 * k; p.sy = 1 - 0.3 * k; }
        if (k > 0.15) snd('land', cx(p), Math.min(1, k * 1.3));
        burst(cx(p), p.y + p.h, 3 + Math.round(8 * k), '#8a9', 60 + 120 * k, 0.3, 2, 0);
      }
      if (Math.abs(p.vx) > TUNE.run * 0.8) {
        p.dustT -= dt;
        p.stepT = (p.stepT || 0) - dt;
        if (p.stepT <= 0) { p.stepT = 0.27; snd('step', cx(p)); }
        if (p.dustT <= 0) { p.dustT = 0.11; parts.push({ x: cx(p) - Math.sign(p.vx) * 6, y: p.y + p.h - 2, vx: -p.vx * 0.15, vy: -30, life: 0.3, max: 0.3, color: '#8a9', size: 3, g: 0 }); }
      }
      updateSafe();
    }

    if (overlapTile(p, '^')) hazardHit();
    else if (overlapTile(p, 'v')) { if (P.hazardT <= 0) { burst(cx(p), p.y + p.h, 24, '#ffb04a', 260, 0.6, 3); snd('flame', cx(p)); } hazardHit(); }
    if (p.atkT > ATK_LIFE - ATK_ACTIVE || p.skimT > 0) resolveSwing();
  }

  // ───────────── 기술: 불씨 던지기 · 별 덩굴 · 달그림자 ─────────────
  const GLIDE_V = 78, HOOK_R = 252, HOOK_V = 700;
  let embers = [], burns = [], braz = [], phase = 0, flipFx = 0;
  function buildSkills() {
    embers = []; burns = []; clearBig(); cheer = null; phase = 0; flipFx = 0; P.hook = null; P.lastRing = null; P.gliding = false; P.shadeT = 0;
    braz = (room.braz || []).map(b => ({ ...b, lit: S.got[`${room.id}:gate:${b.g}`] ? Infinity : 0, pop: 0 }));
    setFlips();
  }
  function setFlips() { for (const f of room.flips || []) for (let y = f.y0; y <= f.y1; y++) for (let x = f.x0; x <= f.x1; x++) grid[y][x] = f.s !== phase ? '.' : f.y0 === f.y1 ? 'u' : 'p'; WB.flip(); }
  // 달그림자: 잠깐 그림자가 되어 맞지 않음. 빛/그림자 발판이 있는 방에서는 둘이 자리를 바꿈(이건 기다리지 않고 연달아 쓸 수 있음)
  function useShade(p) {
    const F = room.flips; if (F ? p.flipCd > 0 : p.shadeCd > 0) return;
    p.shadeBuf = 0;
    if (F) {
      if (F.some(f => f.s !== phase && f.y0 !== f.y1 && overlap(p, { x: f.x0 * T, y: f.y0 * T, w: (f.x1 - f.x0 + 1) * T, h: (f.y1 - f.y0 + 1) * T }))) { snd('deny'); p.flipCd = 0.2; return; }   // 벽이 생길 자리에 서 있음
      phase ^= 1; p.flipCd = 0.2; flipFx = 1; setFlips(); snd(phase ? 'freeze' : 'thaw', cx(p)); AU.phase(phase);
    }
    if (p.shadeCd <= 0) { p.shadeT = 0.42; p.shadeCd = Math.max(0.8 - 0.05 * WB.roads.wells(), SKILLS.shade.cd - 0.25 * S.wick - 0.3 * WB.roads.wells()); burst(cx(p), cy(p), 18, '#b79cff', 200, 0.5, 3, 0); if (has('C')) shadeStep(p); if (has('k')) WB.crystal(p); }
    if (!F) snd('star', cx(p), 0.7);
  }
  // 문양 '그림자 걸음': 달그림자를 쓰면 바라보는 쪽으로 미끄러짐 (대시와 따로 셈)
  function shadeStep(p) { const d = (held.right ? 1 : 0) - (held.left ? 1 : 0) || (p.wall ? -p.wall : p.face); p.face = p.dashDir = d; p.dashT = TUNE.dashT; p.jumping = false; p.wall = 0; p.sx = 1.3; p.sy = 0.78; snd('dash', cx(p), 0.6); }
  // 겨눌 별 고리: 바라보는 쪽을 먼저, 막히지 않고 닿는 것 가운데 가장 가까운 것. 방금 쓴 고리는 땅을 밟거나 잠깐 지나야 다시
  const hooksNow = () => (room.hooks || []).filter(h => !h.tide || (tide && tide.kind === 'thorn'));
  function ringTarget() {
    if (!S.vine || P.dead) return null; let best = null, bd = 1e9;
    for (const h of hooksNow()) {
      const x = h.x * T + 12, y = h.y * T + 12, dx = x - cx(P), dy = y - cy(P), d = Math.hypot(dx, dy);
      if (d > HOOK_R || d < 26 || (h === P.lastRing && P.ringCd > 0)) continue;
      const v = d + (dx * P.face < -30 ? 160 : 0) + (h === P.lastRing ? 200 : 0); if (v >= bd) continue;
      let free = true; for (let q = 12; q < d - 10 && free; q += 10) free = !solidAt(Math.floor((cx(P) + dx * q / d) / T), Math.floor((cy(P) + dy * q / d) / T));
      if (free) { bd = v; best = h; }
    }
    return best;
  }
  function useSkill(p) {
    if (p.healT > 0 || p.hook) return;
    const h = ringTarget();
    if (h) {
      p.skillBuf = 0; p.hook = { h, x: h.x * T + 12, y: h.y * T + 18, t: 0, dir: Math.sign(h.x * T + 12 - cx(p)) || p.face }; p.lastRing = h; p.ringCd = 0.9; p.dashT = 0; p.atkT = 0; p.jumping = false; p.onGround = false; p.gliding = false; p.face = p.hook.dir;
      S.rings = (S.rings || 0) + 1; snd('hook', cx(p)); return;
    }
    if (!S.ember || p.skillCd > 0) return;
    p.skillBuf = 0; p.skillCd = SKILLS.ember.cd; p.throwT = 0.2; const m = mouseUser() && mouseDir(p), up = m ? m.dir === 'up' : held.up, down = m ? m.dir === 'down' : held.down; if (m) p.face = m.face; if (p.wall) p.face = -p.wall;
    const v = up ? [260, -590] : down && !p.onGround ? [130, 380] : [560, -30];
    // 앞에 꺼진 화로가 있으면 그 위로 떨어지게 던짐 (높은 화로는 위를 누른 채). 그 앞에 적이 있으면 적에게 곧게
    const x0 = cx(p) + p.face * 10, y0 = cy(p) - 6, foe = !up && enemies.some(e => !e.dead && !ghost(e) && (cx(e) - x0) * p.face > -10 && Math.abs(cx(e) - x0) < 240 && Math.abs(cy(e) - y0) < 40), aim = down || foe ? null : braz.filter(b => !(b.lit === Infinity || b.lit > 1)).map(b => ({ dx: (b.x * T + 12 - x0) * p.face, up: y0 - (b.y * T + 4) })).filter(b => b.dx > 0 && b.dx < 380 && b.up > -120 && b.up < (up ? 250 : 50)).sort((m, n) => m.dx - n.dx)[0];
    if (aim) { const top = Math.max(aim.up, 0) + 34; v[1] = -Math.sqrt(1280 * top); v[0] = Math.min(520, aim.dx / ((-v[1] + Math.sqrt(1280 * (top - aim.up))) / 640)); }
    embers.push({ x: cx(p) + p.face * 10 - 6, y: cy(p) - 12, w: 12, h: 12, vx: p.face * v[0], vy: v[1], g: aim || up ? 640 : 420, life: 2.4, kind: 'cinder', color: '#ffab5a' }); snd('flame', cx(p), 0.7); snd('swing', cx(p), 0.5);
    if (has('j')) WB.twin(p);
  }
  function flyHook(p, dt) {
    const h = p.hook, dx = h.x - cx(p), dy = h.y - cy(p), d = Math.hypot(dx, dy); h.t += dt; p.onGround = false; p.wall = 0; p.healT = 0;
    const off = vy => { p.hook = null; p.vx = h.dir * TUNE.run * 1.15; p.vy = vy; p.airDash = true; p.airJumps = 1; p.hovers = 2; p.coyote = 0; p.sx = 0.8; p.sy = 1.2; };
    if (p.jumpBuf > 0 && h.t > 0.05) { p.jumpBuf = 0; p.glideArm = false; off(-pJump() * 0.92); p.jumping = true; snd('djump', cx(p)); burst(cx(p), cy(p), 10, '#d8f5a8', 160, 0.4, 2, 0); return; }
    if (d < 15 || h.t > 0.8) { off(-470); snd('pogo', cx(p), 0.7); burst(h.x, h.y - 6, 14, '#fff0b0', 200, 0.5, 3, 0); return; }
    const sp = Math.min(HOOK_V, 260 + h.t * 3400), k = Math.min(1, sp * dt / d); p.vx = dx / d * sp; p.vy = dy / d * sp;
    const a = moveX(p, dx * k), b = moveY(p, dy * k, false); if (a || b) h.t += dt * 5;   // 모서리에 걸리면 곧 놓음
    if (Math.random() < 0.5) parts.push({ x: cx(p), y: cy(p), vx: 0, vy: 20, life: 0.35, max: 0.35, color: '#c8f09a', size: 2.4, g: 60 });
    if (overlapTile(p, '^') || overlapTile(p, 'v')) hazardHit();
  }
  // 불이 붙은 뿌리벽은 이어진 칸을 따라 차례로 타 없어짐
  function ignite(tx, ty) {
    const seen = { [tx + ',' + ty]: 1 }, q = [[tx, ty, 0]];
    for (const [x, y, n] of q) { burns.push({ x, y, t: -n * 0.045 }); S.got[`${room.id}:b:${x},${y}`] = true; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + i) + ',' + (y + j); if (!seen[k] && tileAt(x + i, y + j) === 'b') { seen[k] = 1; q.push([x + i, y + j, n + 1]); } } }
    snd('flame', tx * T); snd('breakwall', tx * T, 0.6); saveGame();
  }
  function lightBrazier(b) {
    const fresh = !(b.lit > 0); b.lit = b.hold || Infinity; b.pop = 1; snd('flame', b.x * T); if (fresh) burst(b.x * T + 12, b.y * T + 2, 22, '#ffb35a', 240, 0.6, 3);
    const key = `${room.id}:gate:${b.g}`, G = braz.filter(o => o.g === b.g); if (S.got[key] || !G.every(o => o.lit > 0)) return;
    for (const o of G) o.lit = Infinity; S.got[key] = true; shake = 8; snd('gate'); snd('ability');
    for (const g of room.gates.filter(o => o.g === b.g)) for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) { grid[y][x] = '.'; burst(x * T + 12, y * T + 12, 5, '#c9a08a', 160, 0.7, 3); }
    saveGame();
  }
  function emberHit(q) {   // 불씨가 적에게: 방패와 서리 가시도 뚫음
    const dmg = 2 + S.wick, spark = o => { o.flash = 0.12; q.life = 0; SND.hit(); slashSpark(cx(q), cy(q)); freeze = Math.max(freeze, 0.03); };
    for (const e of enemies) if (!e.dead && !ghost(e) && overlap(q, e)) { e.hp -= dmg; e.kT = 0.15; e.kx = Math.sign(q.vx) * 120; spark(e); if (e.type === 'g' && e.st === 'spike') e.t = 9; if (e.hp <= 0) killEnemy(e); return; }
    for (const [b, kind, box, bad, kill] of [[boss, 'boss', boss && bossHurt(boss), ['dead', 'sleep'], killBoss], [warden, 'warden', warden, ['dead', 'sleep', 'under'], killWarden], [owl, 'owl', owl, ['dead', 'sleep'], killOwl], [keeper, 'keeper', keeper, [], killKeeper], [crab, 'crab', crab && crabHurt(crab), ['dead', 'sleep', 'blink'], () => defeat(crab, 'crab')], [hart, 'hart', hart && hartHurt(hart), ['dead', 'sleep', 'blink', 'thorn'], () => defeat(hart, 'hart')], ...MB.hits().map(([b, k, hb, bad]) => [b, k, hb, bad, () => defeat(b, k)])]) {
      if (!b || bad.includes(b.state) || b.state === 'dead' || (b === keeper && !keeperHittable(b)) || !overlap(q, box)) continue;
      if (b.rage > 0 || b.state === 'wake' || (b === warden && ['roll', 'tele_roll', 'hop', 'tele_hop'].includes(b.state))) { q.life = 0; SND.clink(); slashSpark(cx(q), cy(q)); return; }
      if (b.state === 'kiln') { b.fed++; b.hp -= 2; snd('gather', cx(b)); burst(cx(b) - 12, cy(b), 22, '#ffd27a', 260, 0.6, 3); }
      b.hp -= GR.scale(kind, dmg); spark(b); if (b.hp <= 0) kill();
      else if (b.phase === 1 && b.hp <= b.maxHp / 2) { if (b === keeper && ['lunge', 'return'].includes(b.state)) b.wantRage = true; else enrage(b, kind); }
      return;
    }
  }
  function updateSkills(dt) {
    flipFx = Math.max(0, flipFx - dt * 2.4);
    for (const q of embers) {
      q.life -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const tx = Math.floor(cx(q) / T), ty = Math.floor(cy(q) / T);
      if (Math.random() < 0.6) parts.push({ x: cx(q), y: cy(q), vx: (Math.random() - 0.5) * 40, vy: -30, life: 0.4, max: 0.4, color: Math.random() < 0.5 ? '#ffd27a' : '#ff8a3c', size: 2.6, g: -60 });
      const b = braz.find(o => overlap(q, { x: o.x * T - 5, y: o.y * T - 16, w: T + 10, h: T + 16 }));
      if (b) { lightBrazier(b); q.life = 0; continue; }
      emberHit(q); if (q.life <= 0) continue;
      const near = [[tx, ty], [Math.floor((cx(q) + Math.sign(q.vx) * 8) / T), ty]].find(([x, y]) => tileAt(x, y) === 'b' && !burns.some(o => o.x === x && o.y === y));
      if (near) { ignite(...near); q.life = 0; } else if (solidAt(tx, ty)) { q.life = 0; burst(cx(q), cy(q), 12, '#ffab5a', 180, 0.4, 3); snd('flame', cx(q), 0.35); }
    }
    embers = embers.filter(q => q.life > 0 && q.y < room.h * T + 40);
    for (const b of burns) { b.t += dt; if (b.t > 0 && Math.random() < 0.35) parts.push({ x: b.x * T + Math.random() * T, y: b.y * T + Math.random() * T, vx: (Math.random() - 0.5) * 60, vy: -80, life: 0.6, max: 0.6, color: Math.random() < 0.5 ? '#ffd27a' : '#ff7a3c', size: 3, g: -40 }); if (b.t > 0.5) { grid[b.y][b.x] = '.'; burst(b.x * T + 12, b.y * T + 12, 4, '#5a3a2c', 90, 0.6, 3); } }
    burns = burns.filter(b => b.t <= 0.5);
    for (const b of braz) { b.pop = Math.max(0, b.pop - dt * 3); if (b.lit > 0 && b.lit !== Infinity) { b.lit -= dt; if (b.lit <= 0) { b.lit = 0; snd('pop', b.x * T, 0.6); burst(b.x * T + 12, b.y * T, 8, '#8a7f86', 80, 0.7, 3, -40); } } }
  }

  function resolveSwing() {
    const box = swingBox();
    const hitsDown = P.atkDir === 'down';
    let pogod = false, recoil = false;
    const nail = nailDamage(), dmg = nail * GR.mult();
    for (const e of enemies) {
      if (e.dead || P.swingHits.has(e) || !overlap(box, e) || ghost(e)) continue;
      P.swingHits.add(e);
      if (WD.foes[e.type] && WB.clink(e)) { SND.clink(); slashSpark(cx(e), cy(e)); shake = Math.max(shake, 2); if (hitsDown) pogod = true; else if (P.atkDir === 'side') { P.vx = -P.face * 300; P.knockT = 0.12; } continue; }
      // 방패 딱정벌레: 정면에서 옆으로 벤 공격은 튕겨냄
      if (e.type === 'K' && P.art !== 'skim' && P.atkDir === 'side' && Math.sign(cx(P) - cx(e)) === e.dir) {
        SND.clink(); slashSpark(cx(e) + e.dir * 12, cy(e)); shake = Math.max(shake, 2);
        P.vx = -P.face * 300; P.knockT = 0.12; e.kT = 0.1; e.kx = -e.dir * 60;
        continue;
      }
      // 서리 고슴도치: 가시를 세운 동안은 베이지 않음 (내려치면 튕겨 오를 수는 있음)
      if (e.type === 'g' && e.st === 'spike' && P.art !== 'skim') {
        SND.clink(); slashSpark(cx(e), e.y); shake = Math.max(shake, 2);
        if (hitsDown) pogod = true; else { P.vx = -P.face * 300; P.knockT = 0.12; }
        continue;
      }
      e.hp -= dmg * GR.toFoe(e); e.flash = 0.12; e.kT = 0.15;
      e.kx = (P.atkDir === 'side' ? P.face : Math.sign(cx(e) - cx(P)) || 1) * ('FQVTi'.includes(e.type) ? 280 : 160);
      if (e.type === 'V' && e.st === 'dive') { e.st = 'back'; e.t = 0; }
      if (P.atkDir === 'up' && e.type === 'F') e.vy = -200;
      addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 2.5); SND.hit();
      slashSpark(cx(e), cy(e));
      if (e.hp <= 0) killEnemy(e);
      if (hitsDown) pogod = true; else if (P.atkDir === 'side') recoil = true;
    }
    for (const b of bossList()) if (b && (b.rage > 0 || ['wake', 'tele_kiln', 'kiln'].includes(b.state)) && !P.swingHits.has(b) && overlap(box, b === boss ? bossHurt(b) : b)) { P.swingHits.add(b); SND.clink(); slashSpark(cx(b), cy(P)); if (hitsDown) pogod = true; }
    if (boss && boss.state !== 'dead' && boss.state !== 'sleep' && !P.swingHits.has(boss) && overlap(box, bossHurt(boss))) {
      P.swingHits.add(boss);
      boss.hp -= GR.toBoss('boss', nail); boss.flash = 0.1; addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 3); SND.hit();
      slashSpark(cx(boss), cy(P));
      burst(cx(P) + P.face * 30, cy(P), 10, '#ffd0c0', 240, 0.35, 2);
      if (hitsDown) pogod = true; else if (P.atkDir === 'side') recoil = true;
      if (boss.hp <= 0) killBoss();
      else if (boss.phase === 1 && boss.hp <= boss.maxHp / 2) enrage(boss, 'boss');
    }
    if (warden && !['dead', 'sleep', 'under'].includes(warden.state) && !P.swingHits.has(warden) && overlap(box, warden)) {
      const w = warden;
      P.swingHits.add(w);
      if (P.art !== 'skim' && ['roll', 'tele_roll', 'hop', 'tele_hop'].includes(w.state)) {
        SND.clink(); slashSpark(cx(w), cy(w)); if (!hitsDown) { P.vx = -P.face * 300; P.knockT = 0.12; }
      } else {
        w.hp -= GR.toBoss('warden', nail); w.flash = 0.1; addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 3); SND.hit();
        slashSpark(cx(w), cy(P));
        if (!hitsDown && P.atkDir === 'side') recoil = true;
        if (w.hp <= 0) killWarden();
        else if (w.phase === 1 && w.hp <= w.maxHp / 2) enrage(w, 'warden');
      }
      if (hitsDown) pogod = true;
    }
    if (owl && !['dead', 'sleep'].includes(owl.state) && owl.y > 0 && !P.swingHits.has(owl) && overlap(box, owl)) {
      const o = owl;
      P.swingHits.add(o);
      o.hp -= GR.toBoss('owl', nail); o.flash = 0.1; addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 3); SND.hit();
      slashSpark(cx(o), cy(o));
      burst(cx(o), cy(o), 8, '#e8dcc0', 220, 0.4, 2);
      if (!hitsDown && P.atkDir === 'side') recoil = true;
      if (hitsDown) pogod = true;
      if (o.hp <= 0) killOwl();
      else if (o.phase === 1 && o.hp <= o.maxHp / 2) enrage(o, 'owl');
    }
    if (keeperHittable(keeper) && !P.swingHits.has(keeper) && overlap(box, keeper)) {
      const k = keeper;
      P.swingHits.add(k);
      k.hp -= GR.toBoss('keeper', nail); k.flash = 0.1; addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 3); SND.hit();
      slashSpark(cx(k), Math.min(cy(k), cy(P)));
      burst(cx(k), cy(k), 8, '#a8e6b0', 220, 0.4, 2);
      if (!hitsDown && P.atkDir === 'side') recoil = true;
      if (hitsDown) pogod = true;
      if (k.hp <= 0) killKeeper();
      else if (k.phase === 1 && k.hp <= k.maxHp / 2) { if (['lunge', 'return'].includes(k.state)) k.wantRage = true; else enrage(k, 'keeper'); }   // 뛰어오르는 중이면 내려앉은 뒤에
    }
    for (const [b, kind, mb] of [[crab, 'crab'], [hart, 'hart'], ...MB.hits()]) {
      const hb = b && (mb || (b === hart ? hartHurt(b) : crabHurt(b)));
      if (!b || ['dead', 'sleep', 'wake', 'blink', 'thorn', 'tele_kiln', 'kiln'].includes(b.state) || P.swingHits.has(b) || !overlap(box, hb)) continue;
      P.swingHits.add(b);
      b.hp -= GR.toBoss(kind, nail); b.flash = 0.1; addGauge(GAUGE_HIT); freeze = Math.max(freeze, TUNE.hitstop); shake = Math.max(shake, 3); SND.hit();
      slashSpark(Math.max(hb.x, Math.min(hb.x + hb.w, cx(P) + (P.atkDir === 'side' ? P.face * 34 : 0))), Math.max(hb.y + 6, Math.min(hb.y + hb.h, cy(P))));
      burst(cx(P) + P.face * 30, cy(P), 8, kind === 'crab' ? '#ffb27a' : '#e6ebff', 230, 0.4, 2);
      if (hitsDown) pogod = true; else if (P.atkDir === 'side') recoil = true;
      if (b.hp <= 0) defeat(b, kind);
      else if (b.phase === 1 && b.hp <= b.maxHp / 2) enrage(b, kind);
    }
    for (const q of projs) if ((q.bubble || q.kind === 'sac') && !(q.delay > 0) && q.life > 0 && overlap(box, q)) {
      q.life = 0; q.done = true; burst(q.x + 8, q.y + 8, 10, q.color, 160, 0.35, 2); snd('pop', q.x); addGauge(4);
      if (hitsDown) pogod = true;
    }
    if (hitsDown) for (const b of bouncers) {
      if (!P.swingHits.has(b) && overlap(box, b)) { P.swingHits.add(b); b.squash = 0.2; pogod = true; burst(cx(b), b.y, 6, '#f6c', 140, 0.3, 2); }
    }
    for (const b of hums) if (!P.swingHits.has(b) && overlap(box, b)) { P.swingHits.add(b); ringHum(b); if (hitsDown) pogod = true; }
    GR.swing(box);
    if (MB.swing(box) && hitsDown) pogod = true;
    if (WB.swing(box) && hitsDown) pogod = true;   // 풀무·걸쇠·항아리
    // 부서지는 벽
    const l = Math.floor(box.x / T), r = Math.floor((box.x + box.w - 1) / T);
    const t = Math.floor(box.y / T), b = Math.floor((box.y + box.h - 1) / T);
    let wallHit = false;
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) {
      if (grid[ty]?.[tx] !== 'X' || wallHit || P.swingHits.has('X')) continue;
      wallHit = true; P.swingHits.add('X');
      const k = `${tx},${ty}`;
      xHp[k] = (xHp[k] || 0) + 1; shake = 3; SND.hit();
      burst(tx * T + T / 2, ty * T + T / 2, 6, '#b9a', 160, 0.4, 3);
      if (xHp[k] >= 3 || P.art) breakWall(tx, ty);
    }
    GR.after();
    if (pogod) pogo();
    if (recoil && P.knockT <= 0 && P.art !== 'skim') { P.vx = -P.face * 160; P.knockT = 0.06; }
  }
  // 베기 방향으로 튀는 불꽃
  function impact(x, y, ang, big) {
    impacts.push({ x, y, ang, t: 0, max: big ? 0.34 : 0.2, big, tw: (Math.random() - 0.5) * 0.5 });
    const k = big ? 7 : 4; kick.x += Math.cos(ang) * k; kick.y += Math.sin(ang) * k;
  }
  function slashSpark(x, y) {
    const ang = P.atkDir === 'up' ? -Math.PI / 2 : P.atkDir === 'down' ? Math.PI / 2 : (P.face > 0 ? 0 : Math.PI);
    impact(x, y, ang, false);
    for (let i = 0; i < 10; i++) {
      const a = ang + (Math.random() - 0.5) * 1.2, s = 200 + Math.random() * 320;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color: i % 3 ? '#fff' : '#ffe28a', size: 3, g: 0 });
    }
  }
  function breakWall(tx, ty) {
    // 같은 열의 이어진 X를 모두 무너뜨림
    let y0 = ty; while (grid[y0 - 1]?.[tx] === 'X') y0--;
    for (let y = y0; grid[y]?.[tx] === 'X'; y++) {
      grid[y][tx] = '.'; S.got[`${room.id}:X:${tx},${y}`] = true;
      burst(tx * T + T / 2, y * T + T / 2, 14, '#b9a', 260, 0.7, 4);
    }
    if (ty >= room.h - 2) for (const x of [tx - 1, tx + 1]) if (grid[ty][x] === 'X') breakWall(x, ty);   // 금 간 바닥은 옆 칸까지 한꺼번에
    snd('breakwall', tx * T); shake = 8; saveGame();
  }
  const ghost = e => (e.type === 'E' && e.st === 'under') || (e.type === 'A' && e.st === 'fuse') || (e.type === 'i' && e.st === 'blink');   // 베이지도 닿지도 않는 순간
  function killEnemy(e) {
    if (e.type === 'A' && e.st !== 'fuse' && P.art !== 'dew') { e.st = 'fuse'; e.t = 0; e.vx = 0; snd('gather', cx(e)); return; }   // 숯덩이벌레는 달아올랐다가 터짐
    e.dead = true;
    freeze = Math.max(freeze, 0.09); shake = Math.max(shake, 5);
    impact(cx(e), cy(e), P.atkDir === 'up' ? -Math.PI / 2 : P.atkDir === 'down' ? Math.PI / 2 : (P.face > 0 ? 0 : Math.PI), true);
    snd('crunch', cx(e));
    burst(cx(e), cy(e), 26, '#e8d9b5', 320, 0.6, 3);
    burst(cx(e), cy(e), 8, hexA(window.ART.themeOf(room.id).edge, 1), 180, 0.9, 4);
    snd('pop', cx(e));
    dropShards(cx(e), cy(e), e.drop);
  }
  function dropShards(x, y, n) {
    n = Math.round(n * (has('2') ? 1.25 : 1));
    for (let i = 0; i < n; i++) shardDrops.push({ x: x - 3, y: y - 3, w: 7, h: 7, vx: (Math.random() - 0.5) * 260, vy: -200 - Math.random() * 220, t: 0 });
  }

  // ───────────── 지형지물: 용암 · 불기둥 · 달빛 발판 · 고드름 ─────────────
  let lava = [], jets = [], moons = [], icicles = [], cols = [];
  function buildHazards() {
    lava = []; cols = [];
    for (let y = 0; y < room.h; y++) for (let x = 0, run = null; x < room.w; x++) {
      if (grid[y][x] !== 'v') { run = null; continue; }
      if (run) run.x1 = x; else { run = { x0: x, x1: x, y }; lava.push(run); }
    }
    jets = (room.jets || []).map(j => ({ ...j, was: true }));
    moons = (room.moon || []).map(m => ({ ...m, was: null }));
    icicles = (room.icicles || []).map(x => ({ x: x * T + 5, y: 2 * T, w: 14, h: 30, st: 'hang', t: 0, vy: 0, top: 2 * T }));
    updateMoons();
  }
  const cyc = z => (windT + (z.ph || 0)) % (z.on + z.off);                 // 켜진 뒤 흐른 시간 (on을 넘으면 꺼짐)
  function updateMoons() {
    for (const m of moons) {
      const on = cyc(m) < m.on; if (on === m.was) continue;
      for (let x = m.x0; x <= m.x1; x++) grid[m.y][x] = on ? 'm' : '.';
      if (m.was != null && Math.abs((m.x0 + m.x1) / 2 * T - cx(P)) < 420) { if (on) snd('star', m.x0 * T, 0.5); burst((m.x0 + m.x1 + 1) / 2 * T, m.y * T + 5, 8, '#dfe6ff', 110, 0.5, 2, 40); }
      m.was = on;
    }
  }
  // ───────────── 매복과 추격 ─────────────
  // 매복: 가운데로 들어서면 양쪽 문이 닫히고 물결이 차례로 나타남(자리를 먼저 빛으로 예고). 다 물리치면 문이 열리고 다시는 일어나지 않음
  // 추격: 용암이 아래에서 차오르거나(up) 월식이 왼쪽에서 밀려옴(right). 닿으면 한 칸 다치고 마지막 발판으로, 쫓아오던 것도 그만큼 물러나 숨 돌릴 틈을 줌
  let fight = null, chase = null;
  function buildEvents() {
    const A = room.ambush, C = room.chase;
    fight = A && !S.got[room.id + ':ambush'] ? { x: A.x, waves: A.waves, n: -1, wait: 0, due: [], done: false } : null;
    chase = C && !S.got[room.id + ':chase'] ? { ...C, pos: C.from * T, on: false, rest: 0, gone: 0 } : null;
  }
  function bars(closed) { for (const side of ['left', 'right']) if (room.links[side]) for (let y = 17; y <= 19; y++) { const x = side === 'left' ? 0 : room.w - 1; grid[y][x] = closed ? 'G' : '.'; burst(x * T + 12, y * T + 12, 7, '#a89f92', 150, 0.6, 3, 300); } }
  function updateEvents(dt) {
    const F = fight, C = chase;
    if (F && !F.done) {
      if (F.n < 0) { if (P.x > F.x * T) { F.n = 0; F.wait = 0.7; bars(true); shake = 8; snd('gate'); snd('roar'); AU.music('warden'); showBanner('매복', `물결 ${F.waves.length}번을 막아 내기`, 2); } }
      else if (F.due.length) { for (const d of F.due) d.t -= dt; const now = F.due.filter(d => d.t <= 0); F.due = F.due.filter(d => d.t > 0); for (const d of now) { const e = makeEnemy(d.type, d.x, d.y, d.big); e.t = 0; enemies.push(e); burst(cx(e), cy(e), 18, STAGES[stageOf(room.id)].col, 240, 0.6, 3, 0); snd('pop', cx(e)); } }
      else if (!enemies.length) {
        F.wait -= dt;
        if (F.wait <= 0) {
          if (F.n >= F.waves.length) { F.done = true; S.got[room.id + ':ambush'] = true; bars(false); snd('ability'); showBanner('매복을 물리쳤다', '길이 다시 열린다', 2.6); dropShards(room.w * T / 2, 12 * T, 30); AU.room(room.id, art.themeKey); saveGame(); }
          else { F.due = F.waves[F.n].map(([type, x, y, big], i) => ({ type, x, y, big, t: 0.8 + i * 0.18, max: 0.8 + i * 0.18 })); F.n++; F.wait = 0.9; snd('gather'); }
        }
      }
    }
    if (C && !C.gone) {
      const up = C.dir === 'up', me = up ? P.y + P.h : P.x, end = C.to * T;
      if (!C.on) { if (up ? me < C.at * T : me > C.at * T) { C.on = true; C.rest = 0.6; shake = 12; snd('boom'); snd('roar'); AU.music(up ? 'crab' : 'hart'); showBanner(up ? '용암이 차오른다' : '월식이 쫓아온다', up ? '위로' : '오른쪽으로 달리기', 2, up ? 0 : 150); } }
      else {
        if (P.hazardT > 0) { C.pos = up ? Math.max(C.pos, lastSafe.y + P.h + 7 * T) : Math.min(C.pos, lastSafe.x - 11 * T); C.rest = 1.1; }
        const gap = up ? C.pos - me : me - C.pos;
        if (C.rest > 0) C.rest -= dt;
        else C.pos += (up ? -1 : 1) * C.v * TL(1) ** -1 * (gap > 11 * T ? 2.2 : gap > 8 * T ? 1.25 : 1) * dt;   // 멀어지면 빨리 따라붙음
        if (Math.random() < 0.3) shake = Math.max(shake, gap < 5 * T ? 3 : 1.4);
        if (P.hazardT <= 0 && !P.dead && gap < (up ? 2 : -4)) hazardHit();
        if (up ? me < end : me > end) { C.gone = 0.001; S.got[room.id + ':chase'] = true; shake = 9; snd('ability'); showBanner('벗어났다', up ? '용암이 가라앉는다' : '어둠이 물러난다', 2.4); AU.room(room.id, art.themeKey); saveGame(); }
      }
    } else if (C) { C.gone += dt; C.pos += (C.dir === 'up' ? 1 : -1) * 420 * dt; if (C.gone > 4) chase = null; }
  }
  const JET_WARN = 0.55, JET_W = 18;
  // 불기둥·달빛 기둥: warn 동안 예고 → live 동안 다침
  const COLC = { fire: '#ffb04a', root: '#ff9aa6', gem: '#c9a5ff', geyser: '#9fe8d0' };
  const inRoom = () => { cols = cols.filter(c => c.x > 1.3 * T && c.x < (room.w - 1.3) * T); };
  const addCol = (x, o) => cols.push({ x, y: 20 * T, w: 34, h: 9 * T, warn: 0.65, live: 0.5, t: 0, kind: 'fire', ...o });
  function updateHazards(dt) {
    updateMoons();
    for (const j of jets) {
      const t = cyc(j), on = t < j.on, jx = j.x * T + T / 2;
      if (on && !j.was && Math.abs(jx - cx(P)) < 480) snd('flame', jx, 0.6);
      j.was = on;
      if (on && t > 0.07 && P.hazardT <= 0 && overlap(P, { x: jx - JET_W / 2, y: (j.y - j.h) * T + 6, w: JET_W, h: j.h * T - 6 })) hurt(1, jx);
    }
    for (const c of cols) {
      const was = c.t; c.t += dt; if (c.t < 0) continue;
      if (was < c.warn && c.t >= c.warn) { snd({ fire: 'flame', root: 'rock', gem: 'ice', geyser: 'splash' }[c.kind] || 'star', c.x, c.kind === 'root' ? 0.6 : 1); shake = Math.max(shake, 4); burst(c.x, c.y, 10, COLC[c.kind] || '#e6ebff', 260, 0.5, 3); }
      if (c.t > c.warn + 0.05 && c.t < c.warn + c.live && P.hazardT <= 0 && overlap(P, { x: c.x - c.w / 2 + 4, y: c.y - c.h, w: c.w - 8, h: c.h })) hurt(1, c.x);
    }
    cols = cols.filter(c => c.t < c.warn + c.live + 0.25);
    for (const q of icicles) {   // 아래로 지나가면 떨다가 떨어지고, 잠시 뒤 다시 자람
      q.t += dt;
      if (q.st === 'hang') { if (q.t > 0.6 && Math.abs(cx(P) - q.x - 7) < 44 && P.y > q.y) { q.st = 'shake'; q.t = 0; snd('crumble', q.x); } }
      else if (q.st === 'shake') { if (q.t > TL(0.45)) { q.st = 'fall'; q.vy = 60; } }
      else if (q.st === 'fall') {
        q.vy = Math.min(760, q.vy + 1700 * dt); q.y += q.vy * dt;
        if (overlap(P, q)) hurt(1, q.x + 7);
        if (solidAt(Math.floor((q.x + 7) / T), Math.floor((q.y + q.h) / T))) { q.st = 'gone'; q.t = 0; snd('ice', q.x); burst(q.x + 7, q.y + q.h - 4, 14, '#dbe6ff', 200, 0.5, 3); q.y = q.top; }
      } else if (q.t > 2.6) { q.st = 'hang'; q.t = 0; }
    }
  }
  function explode(e) {   // 숯덩이벌레가 터짐: 주인공도 다치고, 곁의 다른 벌레도 휘말림
    e.dead = true; const x = cx(e), y = cy(e);
    snd('boom', x); snd('flame', x); shake = Math.max(shake, 8); freeze = Math.max(freeze, 0.05); impact(x, y, -Math.PI / 2, true);
    burst(x, y, 34, '#ff9a4a', 380, 0.6, 4); burst(x, y, 14, '#fff0b8', 240, 0.4, 3);
    if (P.hazardT <= 0 && Math.hypot(cx(P) - x, cy(P) - y) < BLAST) hurt(1, x);
    for (const o of enemies) if (o !== e && !o.dead && !ghost(o) && Math.hypot(cx(o) - x, cy(o) - y) < BLAST + 12) { o.hp -= 4; o.flash = 0.12; if (o.hp <= 0) killEnemy(o); }
    dropShards(x, y, e.drop);
  }
  const BLAST = 66, FUSE = 0.8;

  // ───────────── 바람 ─────────────
  let windT = 0, lastFlip = 0;
  const windOn = z => z.live ? z.live(phase) : z.tide ? !!tide : !z.on || (windT % (z.on + z.off)) < z.on;
  const windFx = z => z.flip ? z.fx * (Math.floor(windT / z.flip) % 2 ? -1 : 1) : (z.fx || 0);
  function windAt(x, y, glide) {   // glide: 갓을 편 주인공만 뜨거운 바람에 실림
    if (!room.wind && !blow) return null;
    const tx = x / T, ty = y / T;
    let fx = blow, fy = 0, hot = false;
    for (const z of room.wind || []) {
      if (tx < z.x0 || tx >= z.x1 + 1 || ty < z.y0 || ty >= z.y1 + 1 || !windOn(z) || (z.glide && !glide)) continue;
      if (z.glide) hot = true; fx += windFx(z); if (z.fy) fy = Math.min(fy, z.fy);
    }
    return fx || fy ? { fx, fy, glide: hot } : null;
  }
  function updateWind(dt) {
    windT += dt;
    if (!room.wind) return;
    const fz = room.wind.find(z => z.flip);
    if (fz) {
      const f = Math.sign(windFx(fz));
      if (f !== lastFlip) { if (lastFlip) snd('gust', ((fz.x0 + fz.x1) / 2) * T); lastFlip = f; }
    }
  }

  // ───────────── 적 ─────────────
  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.dead) continue;
      e.t += dt; e.flash = Math.max(0, e.flash - dt); e.kT = Math.max(0, e.kT - dt);
      const dx = cx(P) - cx(e), dy = cy(P) - cy(e), dist = Math.hypot(dx, dy);
      if (WD.foes[e.type]) WB.foe(e, dt, dx, dy, dist);
      if (e.type === 'C') {
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        e.vx = e.kT > 0 ? e.kx : e.dir * 55;
        const blocked = moveX(e, e.vx * dt);
        const g = moveY(e, e.vy * dt);
        if (g === 'down') {
          e.vy = 0;
          if (e.kT <= 0) {
            const fx = e.dir > 0 ? e.x + e.w + 2 : e.x - 2;
            const below = tileAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T));
            if (blocked || !(SOLID[below] || below === '=' || below === '~')) e.dir *= -1;
          }
        }
      } else if (e.type === 'n') { moleAI(e, dt, dist, dx);
      } else if (e.type === 'A') {
        // 숯덩이벌레: 느릿느릿 걷다가, 쓰러지면 달아올라 터짐 (물러설 시간 0.8초)
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        if (e.st === 'fuse') { if (moveY(e, e.vy * dt) === 'down') e.vy = 0; if (e.kT > 0) moveX(e, e.kx * dt); if (e.t > FUSE) explode(e); continue; }
        e.vx = e.kT > 0 ? e.kx : e.dir * 48;
        const blocked = moveX(e, e.vx * dt);
        if (moveY(e, e.vy * dt) === 'down') {
          e.vy = 0;
          const below = tileAt(Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T), Math.floor((e.y + e.h + 2) / T));
          if (e.kT <= 0 && (blocked || !(SOLID[below] || below === '='))) e.dir *= -1;
        }
      } else if (e.type === 'T') {
        // 불티 잠자리: 머리 위로 따라와 꼬리 끝 불씨를 떨굼
        e.cd = Math.max(0, (e.cd ?? 0.6) - dt);
        const tx = dist < 420 && !P.dead ? Math.max(e.hx - 100, Math.min(e.hx + 100, cx(P) - e.w / 2)) : e.hx + Math.sin(e.t * 0.9) * 70;
        if (e.kT > 0) moveX(e, e.kx * dt);
        else if (e.st === 'tele') { if (e.t > TL(0.4)) { e.st = 'idle'; e.t = 0; e.cd = 1.3; projs.push({ x: cx(e) - 6, y: e.y + e.h, w: 12, h: 12, vx: 0, vy: 40, g: 620, life: 4, kind: 'cinder', color: '#ffb05a', fire: true }); snd('spit', cx(e)); } }
        else {
          e.vx = Math.max(-150, Math.min(150, (tx - e.x) * 2.2)); moveX(e, e.vx * dt); e.dir = Math.sign(dx) || 1;
          if (e.cd <= 0 && Math.abs(dx) < 40 && dy > 30 && dy < 420 && !P.dead) { e.st = 'tele'; e.t = 0; snd('chirp', cx(e)); }
        }
        e.y += (e.hy + Math.sin(e.t * 2.6) * 7 - e.y) * Math.min(1, dt * 4);
      } else if (e.type === 'g') {
        // 서리 고슴도치: 가까이 가면 몸을 웅크렸다가 얼음 가시를 세움
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        if (e.st === 'idle' && e.t > 1.5 && dist < 230) { e.st = 'tele'; e.t = 0; }
        else if (e.st === 'tele' && e.t > TL(0.4)) { e.st = 'spike'; e.t = 0; snd('ice', cx(e)); }
        else if (e.st === 'spike' && e.t > 1.3) { e.st = 'idle'; e.t = 0; }
        e.vx = e.kT > 0 ? e.kx : e.st === 'idle' ? e.dir * 44 : 0;
        const blocked = moveX(e, e.vx * dt);
        if (moveY(e, e.vy * dt) === 'down') {
          e.vy = 0;
          const below = tileAt(Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T), Math.floor((e.y + e.h + 2) / T));
          if (e.st === 'idle' && e.kT <= 0 && (blocked || !(SOLID[below] || below === '='))) e.dir *= -1;
        }
      } else if (e.type === 'i') {
        // 별똥 요정: 겨누었다가 별을 쏘고, 빛으로 흩어져 다른 자리에 나타남
        e.dir = Math.sign(dx) || 1;
        if (e.kT > 0) { moveX(e, e.kx * dt * 0.6); if (e.st === 'tele') { e.st = 'idle'; e.t = 0.6; } }
        if (e.st === 'idle') { e.y += ((e.by ?? e.hy) + Math.sin(e.t * 2.2) * 6 - e.y) * Math.min(1, dt * 5); if (e.t > 1.7 && dist < 300 && !P.dead) { e.st = 'tele'; e.t = 0; snd('chirp', cx(e)); } }
        else if (e.st === 'tele') {
          if (e.t < TL(0.6) - 0.18) e.aim = Math.atan2(dy, dx);           // 쏘기 직전에는 겨눈 방향이 굳음
          if (e.t > TL(0.6)) {
            projs.push({ x: cx(e) - 6, y: cy(e) - 6, w: 12, h: 12, vx: Math.cos(e.aim) * 340, vy: Math.sin(e.aim) * 340, g: 0, life: 2.4, kind: 'star', color: '#ffe9a8' });
            snd('star', cx(e)); burst(cx(e), cy(e), 14, '#e6ebff', 170, 0.5, 2, 0); e.st = 'blink'; e.t = 0;
          }
        } else if (e.t > 0.6) {
          const spots = [[-84, -10], [84, -10], [0, -40], [-50, 34], [50, 34], [0, 0]].map(([a, b]) => [e.hx + a, e.hy + b]).filter(([a, b]) => boxFree(a, b, e.w, e.h) && Math.hypot(a - e.x, b - e.y) > 40);
          const at = spots[Math.floor(Math.random() * spots.length)] || [e.hx, e.hy]; e.x = at[0]; e.y = e.by = at[1]; e.st = 'idle'; e.t = 0.3; burst(cx(e), cy(e), 10, '#ffe9a8', 130, 0.5, 2, 0);
        }
      } else if (e.type === 'E') {
        // 늪장어: 물속에서 어슬렁거리다 주인공이 물가에 오면 포물선으로 뛰어올랐다 다시 잠김
        if (e.st === 'under') {
          e.x += (e.hx + Math.sin(e.t * 1.1) * 26 - e.x) * Math.min(1, dt * 2); e.y = e.hy;
          e.dir = Math.sign(dx) || e.dir;
          if (e.t > 1.5 && Math.abs(dx) < 170 && dy < 30 && dy > -150 && !P.dead) {
            e.st = 'leap'; e.t = 0; e.lx = e.x; e.ldir = e.dir;
            splash(cx(e), surfaceAbove(cx(e), e.y), 12); snd('splash', cx(e));
          }
        } else {
          const k = e.t / 0.95;
          if (k >= 1) { e.st = 'under'; e.t = 0; e.y = e.hy; splash(cx(e), surfaceAbove(cx(e), e.hy), 10); snd('splash', cx(e)); }
          else { e.x = e.lx + e.ldir * 64 * k + (e.kT > 0 ? e.kx * 0.02 : 0); e.y = e.hy - Math.sin(Math.PI * k) * 120; e.ang = Math.atan2(-Math.cos(Math.PI * k) * 120 * Math.PI, e.ldir * 64); }
        }
      } else if (e.type === 'J') {
        // 반딧불 해파리: 빛을 깜빡이며 둥실둥실, 가까우면 천천히 다가옴
        if (!e.aggro && dist < 230) e.aggro = true;
        if (e.kT > 0) { e.vx = e.kx * 0.6; e.vy *= 0.9; }
        else if (e.aggro && !P.dead) {
          const pulse = Math.max(0, Math.sin(e.t * 2.6));   // 오므렸다 펴며 밀고 나감
          e.vx += (Math.sign(dx) * 70 - e.vx) * dt * 1.5; e.vy += ((dy > 0 ? 40 : -90) * pulse - e.vy * 0.8) * dt * 2.5;
        } else { e.vx *= 0.95; e.vy = Math.sin(e.t * 1.6) * 18; }
        moveX(e, e.vx * dt); moveY(e, e.vy * dt, false);
        e.dir = Math.sign(dx) || 1;
      } else if (e.type === 'F') {
        if (!e.aggro && dist < 260) e.aggro = true;
        if (e.kT > 0) { e.vx = e.kx; e.vy *= 0.9; }
        else if (e.aggro && !P.dead) {
          e.vx += Math.sign(dx) * 340 * dt; e.vy += Math.sign(dy) * 340 * dt;
          const s = Math.hypot(e.vx, e.vy); if (s > 135) { e.vx *= 135 / s; e.vy *= 135 / s; }
        } else { e.vx *= 0.95; e.vy = Math.sin(e.t * 2) * 25; }
        moveX(e, e.vx * dt); moveY(e, e.vy * dt, false);
        e.dir = Math.sign(dx) || 1;
      } else if (e.type === 'S') {
        e.dir = Math.sign(dx) || 1;
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        if (moveY(e, e.vy * dt) === 'down') e.vy = 0;
        if (e.t > 1.9 && dist < 440 && !P.dead) {
          e.t = 0;
          const tt = 0.9, g = 900;
          let vx = dx / tt; vx = Math.max(-340, Math.min(340, vx));
          const vy = (dy - 0.5 * g * tt * tt) / tt;
          projs.push({ x: cx(e) - 5, y: e.y - 4, w: 10, h: 10, vx, vy: Math.max(-700, vy), g, life: 4, color: '#c8f06a' });
          burst(cx(e), e.y, 5, '#c8f06a', 100, 0.3, 2); snd('spit', cx(e));
        }
      } else if (e.type === 'K') {
        // 방패 딱정벌레: 순찰하다가 정면에 플레이어가 보이면 돌진
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        const ahead = Math.sign(dx) === e.dir && Math.abs(dx) < 190 && Math.abs(dy) < 40;
        if (e.st === 'idle' && ahead && e.t > 1) { e.st = 'wind'; e.t = 0; }
        if (e.st === 'wind' && e.t > TL(0.35)) { e.st = 'charge'; e.t = 0; }
        if (e.st === 'charge' && e.t > 0.8) { e.st = 'idle'; e.t = 0; }
        const sp = e.st === 'charge' ? 230 : e.st === 'wind' ? 0 : 40;
        e.vx = e.kT > 0 ? e.kx : e.dir * sp;
        const blocked = moveX(e, e.vx * dt);
        if (moveY(e, e.vy * dt) === 'down') {
          e.vy = 0;
          const fx = e.dir > 0 ? e.x + e.w + 2 : e.x - 2;
          const below = tileAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T));
          if (e.kT <= 0 && (blocked || !(SOLID[below] || below === '=' || below === '~'))) { e.dir *= -1; if (e.st === 'charge') e.st = 'idle'; }
        }
      } else if (e.type === 'Y') {
        // 뜀벼룩: 잠깐 웅크렸다가 플레이어 쪽으로 껑충
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        if (e.kT > 0) e.vx = e.kx;
        moveX(e, e.vx * dt);
        if (moveY(e, e.vy * dt) === 'down') {
          e.vy = 0; e.vx *= 0.6;
          if (e.st !== 'crouch') { e.st = 'crouch'; e.t = -0.4 - Math.random() * 0.6; }
          else if (e.t > 0 && dist < 380) { e.dir = Math.sign(dx) || 1; e.vy = -560; e.vx = e.dir * 170; e.st = 'air'; }
        }
      } else if (e.type === 'L') {
        // 천장 거미: 바로 아래로 오면 실을 타고 뚝 떨어졌다가 다시 올라감
        if (e.st === 'idle') {
          e.x = e.hx; e.y = e.hy + Math.sin(e.t * 2) * 2;
          if (Math.abs(dx) < 36 && dy > 0 && dy < 460) { e.st = 'drop'; e.vy = 0; }
        } else if (e.st === 'drop') {
          e.vy = Math.min(700, e.vy + 1800 * dt);
          if (moveY(e, e.vy * dt, false) === 'down') { e.st = 'wait'; e.t = 0; shake = Math.max(shake, 2); }
        } else if (e.st === 'wait') { if (e.t > 0.9) e.st = 'rise'; }
        else if (e.st === 'rise') { e.y -= 140 * dt; if (e.y <= e.hy) { e.y = e.hy; e.st = 'idle'; } }
        if (e.kT > 0) moveX(e, e.kx * dt * 0.3);
      } else if (e.type === 'Q') {
        // 바람개비 씨앗: 집 근처를 떠돌다가 바람을 만나면 실려 갔다 돌아옴
        const wd = windAt(cx(e), cy(e));
        if (e.kT > 0) e.vx = e.kx;
        else {
          const ax = (e.hx - e.x) * 0.8 + (dist < 220 ? Math.sign(dx) * 40 : 0) + (wd ? wd.fx * 0.8 : 0);
          const ay = (e.hy + Math.sin(e.t * 1.7) * 18 - e.y) * 1.2 + (wd && wd.fy ? wd.fy * 0.4 : 0);
          e.vx = (e.vx + ax * dt) * 0.985; e.vy = (e.vy + ay * dt) * 0.985;
          const sp = Math.hypot(e.vx, e.vy); if (sp > 200) { e.vx *= 200 / sp; e.vy *= 200 / sp; }
        }
        moveX(e, e.vx * dt); moveY(e, e.vy * dt, false);
        e.dir = Math.sign(e.vx) || 1;
      } else if (e.type === 'Z') {
        // 솔방울 투척꾼: 다가오면 부풀었다가 가시 셋을 포물선으로 던짐
        e.dir = Math.sign(dx) || 1;
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        if (moveY(e, e.vy * dt) === 'down') e.vy = 0;
        if (e.kT > 0) moveX(e, e.kx * dt * 0.4);
        if (e.st === 'idle' && e.t > 2.2 && dist < 380 && !P.dead) { e.st = 'puff'; e.t = 0; }
        if (e.st === 'puff' && e.t > TL(0.5)) {
          e.st = 'idle'; e.t = 0;
          const tt = 0.85, g = 900;
          for (const k of [-1, 0, 1]) {
            const vx = Math.max(-360, Math.min(360, dx / tt + k * 90));
            const vy = (dy - 0.5 * g * tt * tt) / tt - Math.abs(k) * 60;
            projs.push({ x: cx(e) - 4, y: e.y - 4, w: 8, h: 8, vx, vy: Math.max(-720, vy), g, life: 4, color: '#d9b26a', spine: true });
          }
          snd('spit', cx(e));
        }
      } else if (e.type === 'V') {
        // 바람새: 맴돌다가 퍼덕이며 예고 → 일직선 급강하 → 제자리로
        if (e.kT > 0) moveX(e, e.kx * dt);
        else if (e.st === 'idle') {
          e.x += (e.hx + Math.sin(e.t * 1.3) * 30 - e.x) * Math.min(1, dt * 2);
          e.y += (e.hy + Math.sin(e.t * 2.1) * 10 - e.y) * Math.min(1, dt * 2);
          e.dir = Math.sign(dx) || 1;
          if (dist < 300 && e.t > 1.5 && !P.dead) { e.st = 'tele'; e.t = 0; snd('chirp', cx(e)); }
        } else if (e.st === 'tele') {
          if (e.t > TL(0.45)) { const d = Math.max(1, dist); e.vx = dx / d * 520; e.vy = dy / d * 520; e.st = 'dive'; e.t = 0; e.dir = Math.sign(e.vx) || 1; }
        } else if (e.st === 'dive') {
          const bx = moveX(e, e.vx * dt), by = moveY(e, e.vy * dt, false);
          if (bx || by || e.t > 0.65) { e.st = 'back'; e.t = 0; }
        } else if (e.st === 'back') {
          const hx = e.hx - e.x, hy = e.hy - e.y, hd = Math.hypot(hx, hy);
          if (hd < 6) { e.st = 'idle'; e.t = 0; } else { const sp = Math.min(hd, 200 * dt); e.x += hx / hd * sp; e.y += hy / hd * sp; }
        }
      }
      if (!P.dead && P.hazardT <= 0 && !e.safe && !e.dead && overlap(P, e) && !ghost(e) && !(e.type === 'n' && e.st !== 'roll')) hurt(1, cx(e));
    }
    enemies = enemies.filter(e => !e.dead);
  }
  // 불덩이가 바닥에 떨어진 자리에 잠깐 불이 남음
  function landFire(q) {
    snd('flame', q.x, 0.5); const ty = Math.floor((q.y + q.h / 2) / T), tx = Math.floor((q.x + q.w / 2) / T);
    if (!solidAt(tx, ty - 1) && q.kind === 'fireball') waves.push({ x: q.x + q.w / 2 - 14, y: ty * T - 22, w: 28, h: 22, vx: 0, life: 0.85, kind: 'flame', color: '#ff9a4a' });
  }
  function updateProjectiles(dt) {
    if (WB.still()) return;   // 겹달 골짜기의 그림자: 날아가던 것이 모두 굳음
    const add = [];
    for (const q of projs) {
      if (q.delay > 0) { q.delay -= dt; continue; }
      if (q.hang > 0) {   // 보스 둘레를 돌다가 하나씩 겨누어 날아감
        const o = q.own; q.hang -= dt; q.ang += dt * 2.6; const a = Math.atan2(cy(P) - q.y - q.h / 2, cx(P) - q.x - q.w / 2), sp = q.hang > 0 ? 40 : q.sp;
        if (o && q.hang > 0.12) { q.x = cx(o) + Math.cos(q.ang) * 74 - q.w / 2; q.y = cy(o) + Math.sin(q.ang) * 58 - q.h / 2; }
        q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; if (q.hang <= 0) snd('feather', q.x, 0.6); continue;
      }
      q.life -= dt; q.vx += (q.ax || 0) * dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.bounce > 0) {   // 구르는 쇳덩이: 바닥에 튕기고 벽에서 돌아옴
        const mx = Math.floor((q.x + (q.vx > 0 ? q.w : 0)) / T), my = Math.floor(cy(q) / T), fy = Math.floor((q.y + q.h) / T);
        if (solidAt(mx, my)) { q.vx = -q.vx; q.x += q.vx * dt * 2; snd('rock', q.x); }
        if (q.vy > 0 && solidAt(Math.floor(cx(q) / T), fy)) { q.y = fy * T - q.h; q.bounce--; q.vy = -q.up; snd('rock', q.x); shake = Math.max(shake, 3); burst(cx(q), fy * T, 8, q.color, 160, 0.4, 3); if (!q.bounce) { q.life = 0; burst(cx(q), cy(q), 20, q.color, 260, 0.5, 4); landFire({ ...q, y: q.y + q.h - 8, kind: 'fireball' }); } }
        if (q.life > 0 && overlap({ x: q.x + 4, y: q.y + 4, w: q.w - 8, h: q.h - 8 }, P)) hurt(1, cx(q));
        continue;
      }
      if (q.kind === 'sac' && !q.stuck && solidAt(Math.floor(cx(q) / T), Math.floor((q.y + q.h) / T))) { q.stuck = true; q.g = q.vx = q.vy = 0; q.y = Math.floor((q.y + q.h) / T) * T - q.h; q.life = 1.5; snd('spit', q.x); }
      if (q.kind === 'sac' && q.life <= 0 && !q.done) { q.done = true; snd('pop', q.x); burst(cx(q), cy(q), 14, q.color, 220, 0.5, 3); for (let i = 0; i < 4; i++) add.push({ x: cx(q) - 6, y: q.y - 8, w: 12, h: 12, vx: (i - 1.5) * 105, vy: -430 + Math.abs(i - 1.5) * 50, g: 900, life: 3, kind: 'spore', color: q.color }); }
      if (solidAt(Math.floor((q.x + q.w / 2) / T), Math.floor((q.y + q.h / 2) / T))) { q.life = 0; burst(q.x + 5, q.y + 5, 5, q.color, 100, 0.3, 2); if (q.rock) snd('rock', q.x); if (q.fire) landFire(q); if (q.kind === 'star') snd('ice', q.x, 0.6); }
      if (q.life > 0 && overlap(q, P)) { hurt(q.heavy ? GR.heavy() : 1, q.x + q.w / 2); if (q.kind !== 'crescent') q.life = 0; q.done = true; }
    }
    projs.push(...add);
    projs = projs.filter(q => q.life > 0 && q.y < room.h * T + 50);
    for (const w of waves) {
      if (w.top && Math.abs(w.vx) < w.top) w.vx += Math.sign(w.vx) * 560 * dt;   // 천천히 일어나 빨라지는 물결: 코앞에서도 보고 뛸 수 있음
      w.x += w.vx * dt; w.life -= dt;
      const fx = w.vx > 0 ? w.x + w.w : w.x;
      if (solidAt(Math.floor(fx / T), Math.floor((w.y + w.h / 2) / T))) w.life = 0;
      // 솟는 중(rise)이거나 꺼져 가는 불에는 다치지 않음: 작게 보일 때는 판정도 없음
      if (w.rise > 0) w.rise -= dt;
      else if (w.life > (w.kind === 'flame' ? 0.3 : 0) && overlap(w.kind === 'flame' ? { x: w.x + 5, y: w.y + 5, w: w.w - 10, h: w.h - 5 } : w, P)) hurt(w.heavy ? GR.heavy() : 1, w.x + w.w / 2);
      if (Math.random() < 0.6) parts.push({ x: w.x + Math.random() * w.w, y: w.y + w.h, vx: 0, vy: -80, life: 0.3, max: 0.3, color: '#ff8a7a', size: 3, g: 0 });
    }
    waves = waves.filter(w => w.life > 0);
  }

  // ───────────── 보스의 연속기 ─────────────
  // 공격 하나마다 쉬지 않고, 정해 둔 묶음을 이어서 쓴 뒤에 길게 숨을 고름(그때가 때릴 틈).
  // '<'는 가까울 때, '>'는 멀 때만. 최근에 쓴 묶음은 피하므로 같은 흐름이 되풀이되지 않음. 예고는 묶음 안에서도 줄이지 않음
  const COMBOS = {
    boss: { 1: ['charge', 'leap', 'spore', 'roots', '<leap roots', '>roots charge', 'sacs charge', 'spore leap'],
      2: ['dcharge', 'leap leap roots', 'sacs leap', 'rain', '>roots dcharge', 'spore charge leap', '<roots leap', 'charge rain'] },
    warden: { 1: ['roll', 'burrow', 'rocks', 'hop', 'spikes', 'rocks roll'], 2: ['burrow burrow burrow', 'hop roll', 'spikes burrow', 'rocks hop', 'roll spikes', 'rocks burrow'] },
    owl: { 1: ['swoop', 'feathers', 'toll', 'ring', 'swoop swoop', 'toll swoop'], 2: ['swoop swoop feathers', 'gale', 'ring plunge', 'plunge plunge toll', 'toll swoop', 'gale swoop', 'feathers plunge', 'ring swoop'] },
    keeper: { 1: ['tongue', 'bubbles', 'dive', 'geyser', 'mud', 'mud tongue'], 2: ['geyser tongue', 'dive dive', 'mud dive', 'bubbles geyser', 'tongue mud', 'geyser mud dive'] },
    crab: { 1: ['<slam', '<slam slam', '>mortar', 'dash', '>ball', 'press', '<slam ball', 'mortar dash'], 2: ['<slam slam vent', 'ball dash', 'press press slam', 'mortar dash', 'vent ball', '<slam press', 'dash slam vent', '>mortar vent'] },
    hart: { 1: ['charge', 'stars', 'leap', 'crescent', 'leap charge', '>crescent leap', 'stars charge'], 2: ['mirror', 'crescent leap', 'nova charge', 'blink leap', 'beams crescent', 'stars charge', 'leap nova', 'blink crescent'] },
  };
  // 큰 기술: 그 스테이지에서 얻은 기술로 넘기는 순간. 묶음 두세 개마다 번갈아 나오고, 잘 넘기면 보스가 지쳐 긴 틈이 생김. 기술이 없으면 나오지 않음
  const BIG = {
    warden: [{ id: 'geode', name: '수정 솟기', skill: 'claw', tip: '수정이 솟는다! 벽에 붙어 [jump] 벽 점프로 버티기' }],
    owl: [{ id: 'vortex', name: '회오리', skill: 'dash', tip: '빨려 들어간다! 바깥쪽으로 [dash] 대시' }],
    keeper: [{ id: 'surge', name: '큰 물결', skill: 'djump', tip: '큰 물결이 온다! [jump] 두 번 점프로 넘기' }],
    boss: [{ id: 'bloom', name: '포자 만개', skill: 'dash', tip: '포자가 터진다! 빈 빛기둥으로 [dash] 대시' }, { id: 'bramble', name: '뿌리 물결', skill: 'djump', tip: '뿌리가 밀려온다! [jump] 두 번 점프로 넘기' }],
    crab: [{ id: 'kiln', name: '닫힌 가마', skill: 'ember', tip: '가마가 닫혔다! [skill] 불씨 두 번으로 터뜨리기' }, { id: 'flood', name: '용암 넘치기', skill: 'glide', tip: '용암이 넘친다! 열기 위에서 공중 [jump] 꾹' }],
    hart: [{ id: 'thorn', name: '서리 가시밭', skill: 'vine', tip: '가시가 돋는다! [skill] 별 고리로 옮겨 다니기' }, { id: 'eclipse', name: '월식', skill: 'shade', tip: '고리가 몸에 닿는 순간 [shade] 달그림자' }],
  };
  let tide = null, tip = null, sky = 0, flash = 0;   // tide: 바닥에서 차오르는 것(용암·서리 가시). tip: 큰 기술을 처음 몇 번 만날 때의 안내. sky·flash: 월식의 어둠과 번쩍임
  // 완벽 회피: 큰 기술 하나를 처음부터 끝까지 한 번도 안 맞고 넘기면 회복 한 번 분량의 게이지. 이미 가득 찼으면 결정으로. 기술마다 처음 한 번은 결정을 더 줌
  let bigRun = null, cheer = null;
  const BIG_N = Object.values(BIG).reduce((n, l) => n + l.length, 0), PERFECT_FIRST = 30, PERFECT_FULL = 15;
  function endBig(won = true) {
    if (tip) tip.on = false; const r = bigRun; bigRun = null; if (!r || r.hit || !won || P.dead) return;
    const got = S.perfect ||= {}, first = !got[r.id], full = P.gauge >= GAUGE_MAX - 1, gem = (first ? PERFECT_FIRST : 0) + (full ? PERFECT_FULL : 0); got[r.id] = (got[r.id] || 0) + 1; S.shards += gem;
    if (!full) addGauge(HEAL_COST / DIFF.gauge); budPulse = 0.7;
    const hp = has('A') && P.hp < S.maxHp; if (hp) P.hp++;
    cheer = { t: 0, x: cx(P), y: P.y, sub: [hp ? '체력 +1' : '', full ? '' : '회복 1회 충전', gem ? `결정 +${gem}` : '', first ? `기록 ${Object.keys(got).length} / ${BIG_N}` : ''].filter(Boolean).join('   ') };
    snd('star', cx(P)); snd('release', cx(P), 0.6); burst(cx(P), cy(P), 26, '#ffe28a', 240, 0.7, 3, 0);
    if (!S.golden && Object.keys(got).length >= BIG_N) grantGolden();
  }
  // 기록 아홉 칸을 다 모음: 문양 칸 하나 더 + 칸을 차지하지 않는 금빛 갓
  function grantGolden() {
    S.golden = true; if (!S.owned.includes('A')) S.owned.push('A'); if (!has('A')) S.equipped.push('A');
    showBanner('금빛 갓을 얻었다', '문양 칸 +1 · 완벽하게 피할 때마다 체력도 한 칸 회복', 5, P.y - cam.y < 190 ? 330 : 104); snd('ability'); shake = Math.max(shake, 6);
    for (const [n, v] of [[40, 340], [30, 180]]) burst(cx(P), P.y, n, '#ffd86a', v, 1.4, 4, -20); saveGame();
  }
  // 기억 버섯: 이긴 보스의 방에 남아, 그 보스와 다시 겨루게 해 줌. 져도 잃는 것이 없고, 이겨도 기록 말고는 달라지지 않음
  const ECHO = { mine4: ['warden', 4, 19], belfry: ['owl', 9, 19], fen4: ['keeper', 42, 16], throne: ['boss', 5, 19], ember4: ['crab', 5, 19], frost4: ['hart', 5, 19] };
  let echo = null, echoNext = null, echoGauge = 0;
  const echoSpot = () => { const E = room && ECHO[room.id]; return E && !echo && S[DIE[E[0]].flag] && !S.endPending && !bossList().some(Boolean) ? { kind: E[0], x: E[1] * T + 12, y: (E[2] + 1) * T, tx: E[1], ty: E[2] } : null; };
  const nearEcho = () => { const e = P.onGround && echoSpot(); return e && Math.abs(cx(P) - e.x) < 34 ? e : null; };
  function startEcho(e) { snd('toll', e.x); snd('gather', e.x); echoGauge = P.gauge; startTransition(() => { echoNext = e.kind; loadRoom(room.id, { x: e.tx, y: e.ty }); P.hp = S.maxHp; P.vx = P.vy = 0; showBanner(`${RAGE[e.kind].name}의 기억`, '져도 잃는 것은 없다', 2.6); }); }
  function wakeFromEcho() { if (WB.wake()) return; const [, x, y] = ECHO[room.id]; AU.duck(false); resetPlayer(); P.gauge = echoGauge; loadRoom(room.id, { x, y }); showBanner('기억에서 깨어났다', '버섯 앞에서 다시 겨룰 수 있다', 2.6); }
  // 1스테이지의 큰 기술. twist: 빨아들이는 회오리(올빼미), haze: 빈 빛기둥만 남기고 터지는 포자(군주), surges: 방을 훑는 높은 물결·뿌리(등롱지기·군주)
  let twist = null, haze = null, surges = [];
  const SURGE_H = 5.6 * T, HAZE_R = 54;   // 한 번 점프(4.4칸)로는 못 넘는 높이
  function addSurges(kind, n, warn) { const W = room.w * T, dir = cx(P) < W / 2 ? -1 : 1; for (let i = 0; i < n; i++) surges.push({ kind, dir, x: dir > 0 ? -70 : W + 70, v: 430, t: -warn - i * 1.45, i, fy: (kind === 'swamp' ? 17 : 20) * T }); }
  function nextHaze(warn) { const W = room.w * T, d = Math.random() < 0.5 ? -1 : 1, ok = x => x > 2.8 * T && x < W - 2.8 * T, a = cx(P) + d * 390; haze = { x: ok(a) ? a : cx(P) - d * 390, t: 0, warn: Math.max(1.1, warn) }; snd('gather', haze.x, 0.7); }
  function updateBig(dt) {
    if (!hart) flash = Math.max(0, flash - dt * 2.6);
    if (twist) {
      const D = twist, q = (D.t += dt) - D.warn, d = BELL_X - cx(P); D.slack = Math.max(0, (D.slack || 0) - dt);
      if (q >= 0 && q - dt < 0) { shake = 8; snd('gust', BELL_X); snd('roar', BELL_X, 0.6); }
      if (q > 0 && q < D.live) {
        if (Math.floor(q / 0.6) !== Math.floor((q - dt) / 0.6)) snd('gust', BELL_X, 0.7);
        blow = D.slack > 0 ? 0 : Math.sign(d) * D.pull * Math.min(1, q / 0.4, (D.live - q) / 0.3);
        if (Math.random() < 0.9) { const e = Math.random() < 0.5 ? -1 : 1; parts.push({ x: BELL_X + e * (160 + Math.random() * 300), y: 8 * T + Math.random() * 12 * T, vx: -e * (380 + Math.random() * 260), vy: 0, life: 0.5, max: 0.5, color: '#e8dcc0', size: 2.5, g: 0 }); }
        if (Math.abs(d) < 56 && !P.dead && P.inv <= 0) { hurt(1, BELL_X); P.inv = Math.max(P.inv, 1.9); P.vy = -420; D.slack = 0.7; }
      }
      if (q > D.live + 0.4) twist = null;
    }
    for (const w of surges) {
      const was = w.t; w.t += dt; if (w.t < 0) { if (w.i === 0 && Math.random() < 0.6) parts.push({ x: w.dir > 0 ? T + Math.random() * 60 : room.w * T - T - Math.random() * 60, y: w.fy - 4, vx: w.dir * 40, vy: -120 - Math.random() * 160, life: 0.5, max: 0.5, color: w.kind === 'swamp' ? '#8fe8c4' : '#ff9fb0', size: 3, g: 300 }); continue; }
      if (was < 0) { shake = 9; snd(w.kind === 'swamp' ? 'splash' : 'crunch', w.x); snd('boom', w.x, 0.8); }
      w.x += w.dir * w.v * dt; shake = Math.max(shake, 2);
      if (!P.dead && P.inv <= 0 && Math.abs(cx(P) - w.x) < 28 && P.y + P.h > w.fy - SURGE_H + 10 && P.y < w.fy + 1.2 * T) { hurt(1, w.x); P.inv = Math.max(P.inv, 1.2); }   // 웅덩이 깊이 잠수하면 물결이 위로 지나감
    }
    surges = surges.filter(w => w.x > -120 && w.x < room.w * T + 120);
    if (haze) {
      const h = haze, was = h.t; h.t += dt;
      if (h.t >= h.warn && was < h.warn) {
        const ok = Math.abs(cx(P) - h.x) < HAZE_R + 4; h.ok = ok; shake = 11; SND.boom(); snd('pop', cx(P));
        for (let i = 0; i < 46; i++) { const x = T + Math.random() * (room.w - 2) * T; if (Math.abs(x - h.x) > HAZE_R) burst(x, 5 * T + Math.random() * 15 * T, 2, '#ffb0dc', 220, 0.5, 4); }
        if (!ok && !P.dead) hurt(1, null);
      }
      if (h.t > h.warn + 0.3) haze = null;
    }
  }
  const TIDE_LOOK = { lava: { rise: 0.45, col: '#ff8a3c', part: '#ffb05a', sfx: 'flame' }, thorn: { rise: 0.16, col: '#cfdcff', part: '#dfe6ff', sfx: 'ice' }, gem: { rise: 0.16, col: '#c9a5ff', part: '#dcc4ff', sfx: 'ice' } };
  const TIDE_TOP = 14.7 * T, clearBig = () => { tide = null; tip = null; sky = 0; flash = 0; bigRun = null; twist = null; haze = null; surges = []; };
  function bigMove(b, kind) {
    const L = (BIG[kind] || []).filter(m => S[m.skill]); if (!L.length) return null;
    b.turns = (b.turns ?? 1) + 1; if (b.turns < (echo ? 2 : 3)) return null;
    b.bigN = (b.bigN ?? -1) + 1; const left = echo ? L.filter(m => !(S.perfect || {})[m.id]) : [], m = left.length ? left[b.bigN % left.length] : L[b.bigN % L.length]; b.turns = 0; b.seq = []; b.len = 1;   // 기억 속에서는 아직 못 채운 기술부터
    const k = 'tip_' + m.id; S.met[k] = (S.met[k] || 0) + 1; const saw = 'hit_' + m.id, tell = PF.opt.tips === 'all' || PF.opt.tips !== 'off' && (S.met[k] === 1 || S.met[saw]); S.met[saw] = 0; if (tell) { tip = { str: m.tip, x: 0, y: 0, top: true, on: true }; if (banner) banner.t = Math.min(banner.t, 0.12); }   // 안내가 배너와 겹치지 않게
    bigRun = { id: m.id, hit: false };
    return b.last = m.id;
  }
  function setTide(kind, warn, live) { tide = { kind, t: 0, warn, live, y: 20 * T + 20 }; }
  const tideHot = () => tide && tide.t > tide.warn;
  function updateTide(dt) {
    if (tip && !tip.on && (tip.a || 0) < 0.03) tip = null;
    const D = tide; if (!D) return; D.t += dt; const q = D.t - D.warn, low = 20 * T + 20, K = TIDE_LOOK[D.kind], rise = K.rise, ez = v => v * v * (3 - 2 * v);
    if (q < 0) { if (Math.random() < 0.5) parts.push({ x: 30 + Math.random() * (room.w * T - 60), y: 20 * T - 2, vx: 0, vy: -60 - Math.random() * 90, life: 0.5, max: 0.5, color: K.part, size: 3, g: 0 }); return; }
    if (q - dt < 0) { shake = 9; snd(K.sfx, cx(P)); snd('boom', cx(P), 0.6); }
    D.y = q < rise ? low + (TIDE_TOP - low) * ez(q / rise) : q < D.live ? TIDE_TOP : TIDE_TOP + (low - TIDE_TOP) * ez(Math.min(1, (q - D.live) / 0.5));
    if (q > D.live + 0.5) { tide = null; return; }
    // 닿으면 한 칸 다치고 위로 튕겨 오름: 갓을 펴거나 고리를 잡을 기회
    if (!P.dead && !P.hook && P.y + P.h > D.y + 10 && P.vy > -200) { if (P.shadeT <= 0 && P.inv <= 0) { hurt(1, null); P.inv = Math.max(P.inv, 1.9); } P.vy = -780; P.jumping = false; P.airDash = true; P.airJumps = 1; P.coyote = 0; P.onGround = false; burst(cx(P), D.y, 12, K.part, 220, 0.5, 3); }
  }
  function nextMove(b, kind) {
    if (!b.seq || !b.seq.length) { const m = bigMove(b, kind); if (m) return m; }
    if (!b.seq || !b.seq.length) {
      const near = Math.abs(cx(P) - cx(b)) < 190, all = GR.combos(kind, COMBOS[kind])[b.phase].filter(c => c[0] === '<' ? near : c[0] === '>' ? !near : true), old = b.recent || [], fresh = all.filter(c => !old.includes(c)), pool = fresh.length ? fresh : [all.reduce((m, c) => old.indexOf(c) > old.indexOf(m) ? c : m)];   // 모두 최근에 썼으면 가장 오래된 것
      const c = pool[Math.floor(Math.random() * pool.length)]; b.recent = [c, ...old.filter(o => o !== c)].slice(0, GR.combos(kind, COMBOS[kind])[b.phase].length - 2); b.seq = c.replace(/^[<>]/, '').split(' '); b.len = b.seq.length;
    }
    return b.last = b.seq.shift();
  }
  // 묶음 사이의 숨: 이어질 때는 짧게, 다 끝나면 길게
  function paceBosses() {
    for (const b of bossList()) {
      if (!b || b.state === b.was) continue; b.was = b.state; const more = b.seq && b.seq.length > 0;
      if (/^(stun|recover|uncurl|land)$/.test(b.state)) b.t = more ? Math.min(b.t, 0.26) : b.len > 1 ? b.t * 1.3 : b.t;
      else if (/^(idle|hover)$/.test(b.state) && more) b.t = Math.min(b.t, 0.1);
    }
  }
  // 새 동작은 이미 있는 자세 그림을 빌려 씀
  const POSE = { tele_roots: 'tele_leap', tele_sacs: 'tele_spore', tele_rain: 'tele_spore', rain: 'wake', tele_dcharge: 'tele_charge', tele_hop: 'tele_roll', hop: 'roll', tele_spikes: 'tele_rocks', tele_ring: 'tele_feathers', ring: 'tele_feathers', tele_gale: 'tele_plunge', gale: 'tele_feathers',
    tele_geyser: 'tele_dive', geyser: 'tele_bubbles', tele_mud: 'tele_tongue', tele_ball: 'tele_mortar', tele_press: 'tele_dash', rise: 'wake', aimc: 'wake', drop: 'tele_slam', tele_crescent: 'tele_stars', tele_nova: 'tele_beams', tele_mirror: 'tele_beams',
    tele_kiln: 'tele_dash', tele_flood: 'tele_slam', flood: 'wake', tele_thorn: 'tele_leap', tele_eclipse: 'tele_beams',
    tele_geode: 'tele_rocks', tele_vortex: 'tele_plunge', vortex: 'tele_feathers', tele_surge: 'tele_dive', tele_bloom: 'tele_spore', bloom: 'wake', fallen: 'leap', tele_bramble: 'tele_leap', bramble: 'land' };
  let blow = 0;   // 올빼미의 날갯짓: 방 전체에 부는 옆바람

  // ───────────── 중간 보스: 광맥 수호자 ─────────────
  // 패턴: 몸을 말아 벽에 튕기며 구르기(무적) / 땅속으로 파고들어 발밑에서 솟구치기 / 천장 낙석
  function makeWarden(tx, ty) {
    return { x: tx * T - 16, y: (ty + 2) * T - 44, w: 56, h: 44, hp: BHP(WARDEN_HP), maxHp: BHP(WARDEN_HP), vx: 0, vy: 0, state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1, bounces: 0, mx: 0 };
  }
  const killWarden = () => defeat(warden, 'warden');
  function updateWarden(dt) {
    const w = warden;
    if (!w) return;
    w.flash = Math.max(0, w.flash - dt);
    const fast = w.phase === 2, floorY = 20 * T;
    if (w.state === 'dead') { dyingFall(w, dt); if (dyingStep(w, dt)) warden = null; return; }
    if (w.rage > 0) { rageStep(w, dt); w.vy = Math.min(1100, w.vy + GRAV * dt); if (moveY(w, w.vy * dt, false) === 'down') w.vy = 0; return; }
    const toP = Math.sign(cx(P) - cx(w)) || 1;
    w.t -= dt;
    switch (w.state) {
      case 'sleep':
        if (P.x > 7 * T) awaken(w, 'warden');
        break;
      case 'wake': if (comeStep(w, dt)) { w.state = 'idle'; w.t = 0.4; } break;
      case 'idle':
        w.face = toP; w.vx = 0;
        if (w.t <= 0) {
          const pick = nextMove(w, 'warden');
          w.state = 'tele_' + pick; w.t = TL({ roll: 0.55, hop: 0.5, spikes: 0.55 }[pick] || 0.45);
          if (pick === 'geode') { w.t = TL(1.9) - 0.5; setTide('gem', TL(1.9), fast ? 4 : 3.2); snd('roar', cx(w)); shake = 7; }
        }
        break;
      case 'tele_roll': if (w.t <= 0) { w.state = 'roll'; w.vx = w.face * (fast ? 470 : 390); w.bounces = fast ? 2 : 1; } break;
      case 'roll':
        if (Math.random() < 0.5) parts.push({ x: cx(w), y: w.y + w.h, vx: -w.vx * 0.2, vy: -50, life: 0.3, max: 0.3, color: '#8a7f99', size: 4, g: 0 });
        if (moveX(w, w.vx * dt)) {
          shake = 6; SND.boom();
          if (--w.bounces < 0) { w.vx = 0; w.state = 'uncurl'; w.t = fast ? 0.6 : 0.9; }
          else w.vx = -w.vx;
        }
        break;
      case 'uncurl': if (w.t <= 0) { w.state = 'idle'; w.t = fast ? 0.45 : 0.8; } break;
      case 'tele_hop': if (w.t <= 0) { w.state = 'hop'; w.hops = fast ? 4 : 3; w.vy = 0; w.air = false; } break;
      case 'hop':                          // 통통 튀기: 공이 되어 주인공 쪽으로 튀며 다가옴. 밑으로 지나가거나 물러서기
        if (!w.air) { if (w.hops-- <= 0) { w.vx = 0; w.state = 'uncurl'; w.t = fast ? 0.8 : 1.1; break; } w.air = true; w.vy = -600; w.vx = Math.max(-270, Math.min(270, (cx(P) - cx(w)) / 0.75)); w.face = Math.sign(w.vx) || w.face; snd('djump', cx(w)); }
        if (moveX(w, w.vx * dt)) w.vx = -w.vx;
        break;
      case 'tele_spikes': if (w.t <= 0) {  // 수정 이랑: 한 줄이 솟고 나면 그 사이에서 다음 줄
        shake = 8; SND.boom(); for (const k of fast ? [0, 1, 2] : [0, 1]) for (let x = 2.6 * T + (k % 2) * 2.3 * T; x < room.w * T - 1.5 * T; x += 4.6 * T) addCol(x, { kind: 'gem', w: 42, h: 62, t: -k * 0.8, warn: TL(0.65), live: 0.35 });
        w.state = 'uncurl'; w.t = 1.5;
      } break;
      case 'tele_burrow':
        if (w.t <= 0) { w.state = 'under'; w.t = fast ? 0.8 : 1.0; w.mx = cx(P); burst(cx(w), floorY, 20, '#8a7f99', 220, 0.6, 4); }
        break;
      case 'tele_geode': if (w.t <= 0) { w.state = 'under'; w.deep = true; w.t = 9; w.mx = cx(w); burst(cx(w), floorY, 24, '#8a7f99', 240, 0.6, 4); } break;   // 땅속 깊이 들어가 수정을 밀어 올림
      case 'under':
        if (w.deep) {
          w.t = 9; if (tide) break;
          w.deep = false; endBig(); w.x = room.w * T / 2 - w.w / 2; w.y = floorY - w.h; w.vy = -420; w.state = 'uncurl'; w.t = fast ? 2 : 2.5; shake = 8; SND.boom(); burst(cx(w), floorY, 30, '#c9a5ff', 260, 0.7, 4); break;
        }
        if (w.t > 0.45) w.mx += (cx(P) - w.mx) * Math.min(1, dt * 6);   // 처음엔 따라오다가 멈춤 → 피할 틈
        if (Math.random() < 0.7) parts.push({ x: w.mx + (Math.random() - 0.5) * 40, y: floorY - 2, vx: 0, vy: -90, life: 0.3, max: 0.3, color: '#c9a5ff', size: 3, g: 300 });
        if (w.t <= 0) {
          w.x = Math.max(T, Math.min(room.w * T - T - w.w, w.mx - w.w / 2)); w.y = floorY - w.h; w.vy = -650;
          w.state = 'erupt'; w.t = 0.6; shake = 9; SND.boom();
          waves.push({ x: w.mx - 14, y: floorY - 96, w: 28, h: 96, vx: 0, life: 0.3, kind: 'crystal', color: '#c9a5ff' });
        }
        break;
      case 'erupt': if (w.t <= 0 && w.vy === 0) { w.state = 'idle'; w.t = fast ? 0.55 : 1.0; } break;
      case 'tele_rocks':
        if (w.t <= 0) {
          const n = fast ? 6 : 4, xs = [cx(P)];
          while (xs.length < n) { const x = T * 2 + Math.random() * (room.w * T - T * 4); if (xs.every(o => Math.abs(o - x) > 70)) xs.push(x); }
          xs.forEach((x, i) => projs.push({ x: x - 9, y: 2 * T, w: 18, h: 18, vx: 0, vy: 0, g: 1400, life: 3, delay: TL(0.6) + i * 0.1, color: '#9d8fb5', rock: true }));
          shake = 8; SND.boom(); w.state = 'idle'; w.t = fast ? 0.9 : 1.3;
        }
        break;
    }
    if (w.state !== 'under') {
      w.vy = Math.min(1100, w.vy + GRAV * dt);
      if (moveY(w, w.vy * dt, false) === 'down') {
        w.vy = 0; if (w.state === 'hop' && w.air) { w.air = false; shake = Math.max(shake, 6); SND.boom(); for (const d of [-1, 1]) waves.push({ x: cx(w) + d * 24 - 11, y: floorY - 24, w: 22, h: 24, vx: d * 60, top: 250, rise: 0.22, life: 0.62, kind: 'crystal', color: '#c9a5ff' }); }
      }
      if (w.state !== 'sleep' && w.state !== 'wake' && P.hazardT <= 0 && overlap(P, { x: w.x + 4, y: w.y + 6, w: w.w - 8, h: w.h - 6 })) hurt(1, cx(w));
    }
  }

  // ───────────── 선택 보스: 종지기 올빼미 ─────────────
  // 하늘을 나는 보스. 패턴마다 끝나면 낮게 내려와 숨을 고름 → 그때가 공격할 틈.
  //   급강하(곡선으로 훑고 지나감) / 깃털 부채(조준 탄막) / 종 울리기(바닥 충격파, 뛰어넘기)
  //   2단계: 모두 빨라지고, 탄막·충격파가 두 번, 화면 위로 사라졌다가 내리꽂기 추가
  const BELL_X = 20.5 * T, BEAM_Y = 7 * T;
  function makeOwl(tx, ty) {
    return { x: BELL_X - 22, y: BEAM_Y - 40, w: 44, h: 40, hp: BHP(OWL_HP), maxHp: BHP(OWL_HP), state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1,
      side: 1, path: null, markX: 0, vy: 0 };
  }
  const killOwl = () => defeat(owl, 'owl');
  function owlFly(o, tx, ty, k, dt) {   // 목표 위치로 부드럽게 (k: 따라붙는 빠르기)
    const a = Math.min(1, dt * k);
    o.x += (tx - o.w / 2 - o.x) * a; o.y += (ty - o.h / 2 - o.y) * a;
  }
  function owlTollWaves(fast) {
    for (const d of [-1, 1]) waves.push({ x: BELL_X - 14, y: 20 * T - 40, w: 28, h: 40, vx: d * (fast ? 400 : 330), life: 3, kind: 'toll', color: '#7fe0d0' });
  }
  function updateOwl(dt) {
    const o = owl; blow = 0;
    if (!o) return;
    o.flash = Math.max(0, o.flash - dt);
    const fast = o.phase === 2, floorY = 20 * T, minX = 2 * T + 22, maxX = room.w * T - 2 * T - 22;
    if (o.state === 'dead') { o.vy = Math.min(900, o.vy + GRAV * dt); o.y = Math.min(floorY - o.h, o.y + o.vy * dt); if (dyingStep(o, dt)) owl = null; return; }
    if (o.rage > 0) { rageStep(o, dt); owlFly(o, Math.max(minX, Math.min(maxX, cx(o))), 9 * T + Math.sin(o.rage * 40) * 2, 4, dt); return; }
    o.t -= dt;
    const px = cx(P);
    if (o.state !== 'swoop' && o.state !== 'plunge') o.face = Math.sign(px - cx(o)) || o.face;
    switch (o.state) {
      case 'sleep':
        if (P.x > 11 * T) awaken(o, 'owl');
        break;
      case 'wake':
        if (comeQ(o) >= o.come.at) owlFly(o, BELL_X, 5.5 * T, 3, dt);   // 포효와 함께 날아오름
        if (comeStep(o, dt)) { o.state = 'hover'; o.t = 0.6; }
        break;
      case 'hover': {
        const hx = Math.max(minX, Math.min(maxX, px + o.side * 150));
        owlFly(o, hx, 7.5 * T + Math.sin(performance.now() / 300) * 10, fast ? 4 : 3, dt);
        if (o.t <= 0) {
          const pick = nextMove(o, 'owl'); o.gside = px < room.w * T / 2 ? 1 : -1;
          o.state = 'tele_' + pick; o.t = TL(pick === 'toll' ? (fast ? 0.7 : 0.9) : (fast ? 0.45 : 0.55));
          o.side = -o.side;
          if (pick === 'vortex') { o.t = TL(1.6); twist = { t: 0, warn: TL(1.6), live: fast ? 4.2 : 3.4, pull: fast ? 430 : 400 }; snd('toll', BELL_X, 0.7); if (bell) bell.swing = 1; }
        }
        break;
      }
      case 'tele_swoop':
        o.y -= 30 * dt;
        if (o.t <= 0) {
          const x0 = cx(o), y0 = cy(o), x1 = Math.max(minX, Math.min(maxX, x0 + 2 * (px - x0)));
          // 2차 베지어: 가운데에서 플레이어 머리 높이까지 내려옴
          o.path = { x0, y0, x1, y1: y0, cx: px, cy: ((floorY - 26) - 0.5 * y0) / 0.5, s: 0, dur: fast ? 0.75 : 0.95 };
          o.state = 'swoop'; o.face = Math.sign(x1 - x0) || 1; snd('swoop', x0);
        }
        break;
      case 'swoop': {
        const pa = o.path; pa.s = Math.min(1, pa.s + dt / pa.dur);
        const s = pa.s, u = 1 - s;
        o.x = u * u * pa.x0 + 2 * u * s * pa.cx + s * s * pa.x1 - o.w / 2;
        o.y = u * u * pa.y0 + 2 * u * s * pa.cy + s * s * pa.y1 - o.h / 2;
        if (Math.random() < 0.5) parts.push({ x: cx(o), y: cy(o), vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#e8dcc0', size: 4, g: 0 });
        if (s >= 1) { o.state = 'recover'; o.t = fast ? 0.6 : 0.9; }
        break;
      }
      case 'tele_feathers':
        owlFly(o, cx(o), 6.5 * T, 3, dt);
        if (o.t <= 0) { owlFeathers(o, fast); o.state = fast ? 'feathers2' : 'recover'; o.t = fast ? 0.4 : 0.9; }
        break;
      case 'feathers2':
        if (o.t <= 0) { owlFeathers(o, fast); o.state = 'recover'; o.t = 0.7; }
        break;
      case 'tele_ring':     // 깃털 고리: 둘레를 돌던 깃털이 하나씩 겨누어 날아옴
        owlFly(o, cx(o), 7 * T, 3, dt);
        if (o.t <= 0) { const n = fast ? 9 : 6; for (let i = 0; i < n; i++) projs.push({ x: cx(o), y: cy(o), w: 10, h: 10, vx: 0, vy: 0, g: 0, life: 3, color: '#ffcf7a', feather: true, own: o, ang: i / n * Math.PI * 2, hang: 0.7 + i * 0.24, sp: fast ? 380 : 330 }); snd('feather', cx(o)); o.state = 'ring'; o.t = 0.7 + n * 0.24; }
        break;
      case 'ring':
        owlFly(o, Math.max(minX, Math.min(maxX, cx(o) + (cx(o) < room.w * T / 2 ? 30 : -30))), 6.5 * T + Math.sin(o.t * 4) * 12, 2, dt);
        if (o.t <= 0) { o.state = 'recover'; o.t = fast ? 0.8 : 1.1; }
        break;
      case 'tele_gale':     // 돌풍: 한쪽 끝으로 날아가 날개를 치며 밀어냄. 낮은 깃털은 뛰어넘고 높은 깃털은 그대로 서기
        owlFly(o, o.gside > 0 ? maxX - 26 : minX + 26, 14 * T, 6, dt); o.face = -o.gside;
        if (o.t <= 0) { o.state = 'gale'; o.t = 3; o.n = 0; snd('gust', cx(o)); }
        break;
      case 'gale':
        o.face = -o.gside; owlFly(o, o.gside > 0 ? maxX - 26 : minX + 26, 14 * T + Math.sin(o.t * 16) * 5, 6, dt); blow = -o.gside * 120;
        if (Math.random() < 0.8) parts.push({ x: cx(o), y: 6 * T + Math.random() * 14 * T, vx: -o.gside * (500 + Math.random() * 300), vy: 0, life: 0.9, max: 0.9, color: '#e8dcc0', size: 2.5, g: 0 });
        if (o.n < 5 && o.t < 2.6 - o.n * 0.5) { const low = o.n % 2 === 0; projs.push({ x: cx(o) - 5, y: floorY - (low ? 19 : 62), w: 10, h: 10, vx: -o.gside * 340, vy: 0, g: 0, life: 4, color: '#ffcf7a', feather: true }); snd('feather', cx(o)); o.n++; }
        if (o.t <= 0) { o.state = 'recover'; o.t = 1.1; }
        break;
      case 'tele_vortex':   // 회오리: 종 위에서 날갯짓해 방 전체를 가운데로 빨아들임. 달리기로는 못 버티고 대시로 벗어나야 함
        owlFly(o, BELL_X, BEAM_Y - 26, 5, dt); if (o.t <= 0) o.state = 'vortex';
        break;
      case 'vortex':
        owlFly(o, BELL_X, BEAM_Y - 26 + Math.sin(o.t * 14) * 5, 5, dt);
        if (!twist) { o.state = 'recover'; o.t = fast ? 2 : 2.5; endBig(); }
        break;
      case 'tele_toll':
        owlFly(o, BELL_X, BEAM_Y - 26, 5, dt);
        if (o.t <= 0) {
          snd('toll', BELL_X); shake = 8; if (bell) bell.swing = 1;
          for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; parts.push({ x: BELL_X, y: BEAM_Y + 36, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 0.5, max: 0.5, color: '#7fe0d0', size: 3, g: 0 }); }
          owlTollWaves(fast);
          o.state = fast ? 'toll2' : 'recover'; o.t = fast ? 0.6 : 1.0;
        }
        break;
      case 'toll2':
        if (o.t <= 0) { snd('toll', BELL_X); shake = 6; if (bell) bell.swing = 1; owlTollWaves(fast); o.state = 'recover'; o.t = 0.8; }
        break;
      case 'tele_plunge':   // 화면 위로 사라짐
        o.y -= 700 * dt;
        if (o.y < -80) { o.y = -80; o.state = 'aim'; o.t = TL(0.7); o.markX = px; }
        break;
      case 'aim':           // 떨어질 자리를 표시하며 따라오다가 고정
        if (o.t > 0.25) o.markX += (px - o.markX) * Math.min(1, dt * 8);
        o.x = Math.max(minX, Math.min(maxX, o.markX)) - o.w / 2;
        if (o.t <= 0) { o.state = 'plunge'; o.vy = 300; snd('swoop', o.markX); }
        break;
      case 'plunge':
        o.vy = Math.min(1300, o.vy + 4000 * dt); o.y += o.vy * dt;
        if (o.y >= floorY - o.h) {
          o.y = floorY - o.h; shake = 10; snd('boom', cx(o));
          burst(cx(o), floorY, 24, '#e8dcc0', 260, 0.5, 3);
          for (const d of [-1, 1]) waves.push({ x: cx(o) - 12, y: floorY - 28, w: 24, h: 28, vx: d * 280, life: 0.7, kind: 'gust', color: '#ffcf7a' });
          o.state = 'recover'; o.t = 1.0;
        }
        break;
      case 'recover':       // 낮게 내려와 숨 고르기 → 공격할 틈
        owlFly(o, Math.max(minX, Math.min(maxX, cx(o))), floorY - 3.2 * T, 2.5, dt);
        if (o.t <= 0) { o.state = 'hover'; o.t = fast ? 0.35 : 0.6; }
        break;
    }
    if (o.state !== 'sleep' && o.state !== 'wake' && o.y > 0 && P.hazardT <= 0 && overlap(P, { x: o.x + 6, y: o.y + 6, w: o.w - 12, h: o.h - 10 })) hurt(1, cx(o));
  }
  function owlFeathers(o, fast) {
    const n = fast ? 7 : 5, sp = fast ? 360 : 300, base = Math.atan2(cy(P) - cy(o), cx(P) - cx(o));
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.22;
      projs.push({ x: cx(o) - 5, y: cy(o) - 5, w: 10, h: 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: 3, color: '#ffcf7a', feather: true });
    }
    snd('feather', cx(o));
  }

  // ───────────── 늪 보스: 늪의 등롱지기 ─────────────
  // 웅덩이에 반쯤 잠긴 두꺼비. 뒤집어쓴 나룻배에서 뻗은 등불이 약점처럼 흔들린다.
  //   혀 채찍(땅을 훑음, 뛰어넘기) / 포자 거품(천천히 따라오는 빛 방울, 베면 터짐) / 잠수 기습(물밑 등불이 따라오다 뛰어오름)
  //   2단계(절반): 등롱이 붉게 타고 모든 동작이 빨라짐, 잠수 기습 뒤 거품 연사, 착지 충격파
  const KEEPER_HP = 92;
  function makeKeeper(tx, ty) {
    const hx = (tx + 0.5) * T;
    return { x: hx - 51, y: 17 * T - 50, w: 102, h: 69, hx, hp: BHP(KEEPER_HP), maxHp: BHP(KEEPER_HP), state: 'sleep', t: 0, face: 1, flash: 0, last: null, phase: 1,
      tongue: 0, tongueDir: 1, path: null, puff: 0, sink: 1 };
  }
  const KEEP_SURF = () => 17 * T;            // 웅덩이 수면 높이
  const keeperPoolX = x => Math.max(15.5 * T, Math.min(32.5 * T, x));
  function keeperHittable(k) { return k && !['sleep', 'dead', 'under', 'tele_lunge'].includes(k.state) && k.sink < 0.6; }
  const killKeeper = () => defeat(keeper, 'keeper');
  function keeperBubbles(k, n) {
    const mx = cx(k) + k.face * 39, my = k.y + 10;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.5;
      projs.push({ x: mx - 8, y: my - 8, w: 16, h: 16, vx: Math.cos(a) * 170 + k.face * 40, vy: Math.sin(a) * 170, g: 0, life: 3.3, color: k.phase === 2 ? '#ffb07a' : '#e8ff9a', bubble: true, delay: i * 0.12, hp: 1 });
    }
    snd('spit', cx(k));
  }
  function keeperLeap(k, x1, dur, h) {
    k.path = { x0: cx(k), y0: k.y, x1, s: 0, dur, h }; k.face = Math.sign(x1 - cx(k)) || k.face;
  }
  function updateKeeper(dt) {
    const k = keeper;
    if (!k) return;
    k.flash = Math.max(0, k.flash - dt);
    const fast = k.phase === 2, px = cx(P), surf = KEEP_SURF(), floorY = 17 * T;
    if (k.state === 'dead') {   // 웅덩이에서는 천천히 가라앉고, 뭍에서는 그 자리에 엎드림
      const pool = cx(k) > 14 * T && cx(k) < 34 * T, rest = pool ? surf - 50 + k.sink * 60 : floorY - k.h;
      k.vy = Math.min(900, (k.vy || 0) + GRAV * dt); k.y = Math.min(rest, k.y + k.vy * dt);
      if (pool && k.y >= rest) { k.sink = Math.min(0.5, k.sink + dt * 0.22); if (Math.random() < 0.3) splash(cx(k) + (Math.random() - 0.5) * 50, surf, 2); }
      if (dyingStep(k, dt)) keeper = null;
      return;
    }
    if (k.wantRage && !['lunge', 'return'].includes(k.state)) { k.wantRage = false; enrage(k, 'keeper'); }
    if (k.rage > 0) { rageStep(k, dt); if (k.state === 'beached') k.y = floorY - k.h; else { k.sink += (0 - k.sink) * Math.min(1, dt * 6); k.y = surf - 50 + k.sink * 66; if (Math.random() < 0.5) splash(cx(k) + (Math.random() - 0.5) * 90, surf, 1); } return; }
    k.t -= dt;
    const inPool = () => { const x = cx(k); return x > 14 * T && x < 34 * T; };
    if (!['lunge', 'return', 'tongue'].includes(k.state)) k.face = Math.sign(px - cx(k)) || k.face;
    // 꼬리표: 잠김 정도 (0: 반쯤 나옴, 1: 완전히 잠김)
    const rising = k.state === 'wake' && k.come && comeQ(k) >= k.come.at, sinkTo = ['sleep', 'under', 'tele_lunge'].includes(k.state) ? 1 : k.state === 'wake' && !rising ? 0.86 : 0;
    if (!['lunge', 'return'].includes(k.state)) { k.sink += (sinkTo - k.sink) * Math.min(1, dt * (rising ? 9 : 4)); k.y = surf - 50 + k.sink * (['sleep', 'wake'].includes(k.state) ? 54 : 66); }
    switch (k.state) {
      case 'sleep':
        if (P.x < 38 * T) awaken(k, 'keeper');
        break;
      case 'wake':
        if (comeStep(k, dt)) { k.state = 'idle'; k.t = 0.6; }
        break;
      case 'idle': {
        // 웅덩이 안에서 플레이어 쪽으로 천천히 헤엄
        const tx = keeperPoolX(px - k.face * 60);
        k.x += (tx - cx(k)) * Math.min(1, dt * 1.2);
        if (k.t <= 0) {
          const pick = nextMove(k, 'keeper');
          k.state = 'tele_' + pick;
          k.t = TL(pick === 'dive' ? 0.5 : pick === 'tongue' ? (fast ? 0.5 : 0.65) : (fast ? 0.45 : 0.6));
          if (pick === 'tongue' || pick === 'geyser') snd('croak', cx(k));
          if (pick === 'surge') { k.t = 0.7; addSurges('swamp', fast ? 2 : 1, TL(1.7)); snd('roar', cx(k), 0.7); }
        }
        break;
      }
      case 'tele_tongue':   // 볼이 부풀며 입을 앙다묾
        k.puff = Math.min(1, k.puff + dt * 3);
        if (k.t <= 0) { k.state = 'tongue'; k.t = 0.62; k.tongue = 0; k.tongueDir = k.face; k.puff = 0; snd('swoop', cx(k)); }
        break;
      case 'tongue': {
        // 뻗기 0.16초 → 머묾 0.12초 → 거둬들이기(피해 없음). 피해 구간 0.28초라 한 번의 점프로 넘을 수 있음
        const e = 0.62 - k.t, reach = 9.5 * T, live = e < 0.28;
        k.tongue = e < 0.16 ? e / 0.16 : e < 0.28 ? 1 : Math.max(0, 1 - (e - 0.28) / 0.34);
        const len = reach * k.tongue, mx = cx(k) + k.tongueDir * 42, ty = floorY - 16;
        const box = k.tongueDir > 0 ? { x: mx, y: ty - 5, w: len, h: 10 } : { x: mx - len, y: ty - 5, w: len, h: 10 };
        if (live && len > 8 && P.hazardT <= 0 && overlap(P, box)) hurt(1, cx(k));
        if (k.t <= 0) { k.tongue = 0; k.state = fast ? 'tele_bubbles' : 'recover'; k.t = fast ? TL(0.4) : 0.9; }
        break;
      }
      case 'tele_geyser':   // 물기둥: 발밑을 쫓아 차례로 솟음. 계속 움직이기
        if (k.t <= 0) { k.state = 'geyser'; k.n = 0; k.t = 0; }
        break;
      case 'geyser':
        if (k.t <= 0) { if (k.n++ < (fast ? 6 : 4)) { addCol(Math.max(2 * T, Math.min((room.w - 2) * T, cx(P) + P.vx * 0.22)), { kind: 'geyser', y: floorY, w: 38, h: 8 * T, warn: TL(0.55), live: 0.34 }); snd('splash', cx(P), 0.4); k.t = fast ? 0.34 : 0.44; } else { k.state = 'recover'; k.t = fast ? 0.9 : 1.2; } }
        break;
      case 'tele_mud':      // 진흙 던지기: 볼에 물었던 진흙을 포물선으로 흩뿌림
        k.puff = Math.min(1, k.puff + dt * 3);
        if (k.t <= 0) {
          const n = fast ? 6 : 4, x0 = cx(k) + k.face * 36, y0 = k.y + 12, g = 900; k.puff = 0; snd('spit', x0); snd('croak', x0);
          for (let i = 0; i < n; i++) { const tt = 0.95 + (i % 2) * 0.16, tx = Math.max(2 * T, Math.min((room.w - 2) * T, px + (i - (n - 1) / 2) * 76)); projs.push({ x: x0 - 8, y: y0 - 8, w: 16, h: 16, vx: (tx - x0) / tt, vy: (floorY - y0 - 0.5 * g * tt * tt) / tt, g, life: 3, delay: i * 0.07, kind: 'mud', color: '#8fae5a' }); }
          k.state = 'recover'; k.t = fast ? 0.7 : 1.0;
        }
        break;
      case 'tele_bubbles':  // 등롱이 부풀어 밝아짐
        if (k.t <= 0) { keeperBubbles(k, fast ? 5 : 3); k.state = 'recover'; k.t = fast ? 0.7 : 1.0; }
        break;
      case 'tele_dive':     // 깊이 숨 들이쉬고 잠수
        if (k.t <= 0) { k.state = 'under'; k.t = fast ? 1.1 : 1.5; splash(cx(k), surf, 16); snd('splash', cx(k)); }
        break;
      case 'tele_surge':    // 큰 물결: 잠수해서 웅덩이 물을 통째로 밀어붙임. 한 번 점프로는 못 넘음
        if (k.t <= 0) { k.state = 'under'; k.deep = true; k.t = 9; splash(cx(k), surf, 26); snd('splash', cx(k)); }
        break;
      case 'under': {       // 물밑 등불이 플레이어 아래로 따라옴
        if (k.deep) { k.t = 9; k.x += (keeperPoolX(px) - cx(k)) * Math.min(1, dt * 1.6); if (!surges.length) { k.deep = false; k.state = 'recover'; k.t = fast ? 2.1 : 2.6; endBig(); } break; }
        const tx = keeperPoolX(px);
        k.x += (tx - cx(k)) * Math.min(1, dt * (fast ? 3.2 : 2.4));
        if (Math.random() < 0.2) parts.push({ x: cx(k) + (Math.random() - 0.5) * 40, y: surf + 4, vx: 0, vy: -40, life: 0.5, max: 0.5, color: '#bfffe0', size: 2, g: 0 });
        if (k.t <= 0) { k.state = 'tele_lunge'; k.t = TL(fast ? 0.4 : 0.55); }
        break;
      }
      case 'tele_lunge':    // 수면이 끓어오름 (자리 고정)
        if (Math.random() < 0.7) splash(cx(k) + (Math.random() - 0.5) * 50, surf, 1);
        if (k.t <= 0) {
          const x1 = Math.max(3 * T, Math.min(45 * T, px));
          k.state = 'lunge'; keeperLeap(k, x1, fast ? 0.7 : 0.85, 150); k.sink = 0;
          splash(cx(k), surf, 26); snd('splash', cx(k)); snd('croak', cx(k));
        }
        break;
      case 'lunge':
      case 'return': {
        const pa = k.path; pa.s = Math.min(1, pa.s + dt / pa.dur);
        const s = pa.s, x = pa.x0 + (pa.x1 - pa.x0) * s;
        const landX = pa.x1, landY = (landX > 14 * T && landX < 34 * T) ? surf - 50 : floorY - k.h;
        k.x = x - k.w / 2; k.y = pa.y0 + (landY - pa.y0) * s - Math.sin(Math.PI * s) * pa.h;
        if (s >= 1) {
          if (inPool()) {
            splash(cx(k), surf, 24); snd('splash', cx(k)); shake = 5;
            if (fast && k.state === 'lunge') { keeperBubbles(k, 3); }
            k.state = 'recover'; k.t = fast ? 0.6 : 0.9;
          } else {
            // 땅에 떨어짐: 쿵 + (2단계) 충격파, 그대로 숨 고르기 → 공격 기회
            shake = 9; snd('boom', cx(k)); burst(cx(k), floorY, 20, '#a8e6b0', 240, 0.5, 3);
            if (fast) for (const d of [-1, 1]) waves.push({ x: cx(k) - 12, y: floorY - 26, w: 24, h: 26, vx: d * 300, life: 0.8, kind: 'mud', color: '#ffb07a' });
            k.state = 'beached'; k.t = fast ? 0.9 : 1.3;
          }
        }
        break;
      }
      case 'beached':       // 뭍에서 숨을 헐떡임 → 다시 웅덩이로 뛰어듦
        k.y = floorY - k.h;
        if (k.t <= 0) { k.state = 'return'; keeperLeap(k, keeperPoolX(cx(k)) + (cx(k) < 24 * T ? 3 * T : -3 * T), 0.7, 110); }
        break;
      case 'recover':
        if (k.t <= 0) { k.state = 'idle'; k.t = fast ? 0.35 : 0.7; }
        break;
    }
    // 몸에 닿으면 피해 (잠겨 있을 때는 제외)
    if (k.sink < 0.5 && !['sleep', 'wake', 'beached', 'return'].includes(k.state) && P.hazardT <= 0 && overlap(P, { x: k.x + 8, y: k.y + 8, w: k.w - 16, h: k.h - 12 })) hurt(1, cx(k));
  }
  function updateBubbles(dt) {
    for (const q of projs) {
      if (!q.bubble || q.delay > 0) continue;
      // 천천히 플레이어 쪽으로 휘어 들어옴 (빠르게 움직이면 따돌릴 수 있게 회전 한계)
      const dx = cx(P) - (q.x + q.w / 2), dy = cy(P) - (q.y + q.h / 2), d = Math.hypot(dx, dy) || 1;
      const sp = 108;
      q.vx += (dx / d * sp - q.vx) * Math.min(1, dt * 1.1); q.vy += (dy / d * sp - q.vy) * Math.min(1, dt * 1.1);
      if (q.life < 0.25 && !q.popped) { q.popped = true; burst(q.x + 8, q.y + 8, 8, q.color, 120, 0.3, 2); snd('pop', q.x); }
    }
  }

  // ───────────── 보스의 분노 (체력 절반) ─────────────
  // 힘 모으기 → RAGE_POP에서 폭발(색·음악이 바뀜) → 숨 고르기. 그동안 보스는 공격하지도 다치지도 않고, 닿아도 아프지 않음. 플레이어는 계속 움직일 수 있음
  const RAGE_T = 1.8, RAGE_POP = 0.55;
  const RAGE = {
    boss: { col: '#ffb648', name: '균사 군주', line: '갈라진 갓 사이로, 묻어 둔 불씨가 깨어난다', roar: ['roar'], next: 'idle' },
    warden: { col: '#ff9ae0', name: '광맥 수호자', line: '달아오른 수정이 갑옷 밑에서 울기 시작한다', roar: ['roar'], next: 'idle' },
    owl: { col: '#ff8a4a', name: '종지기 올빼미', line: '깨진 종이 울고, 깃털마다 노을이 옮겨붙는다', roar: ['roar', 'toll'], next: 'hover' },
    keeper: { col: '#ff8a5a', name: '늪의 등롱지기', line: '등불이 붉게 물들고, 고요하던 늪이 끓어오른다', roar: ['roar', 'croak'], next: 'recover' },
    crab: { col: '#ffc24a', name: '화로지기', line: '등에 진 가마가 하얗게 달아올라, 바닥까지 끓는다', roar: ['roar', 'flame'], next: 'idle' },
    hart: { col: '#ff9ac8', name: '월식의 흰 사슴', line: '뿔에 걸린 달이 그림자에 먹히고, 별들이 떨어진다', roar: ['roar', 'star'], next: 'idle' },
  };
  const isHot = b => b.phase === 2 && !(b.rage > RAGE_T - RAGE_POP);
  const ragePose = (b, gather, pop) => b.state === 'wake' && b.come ? (comeQ(b) < b.come.at * 0.5 ? 'sleep' : comeQ(b) < b.come.at ? gather : pop) : !(b.rage > 0) ? POSE[b.state] || b.state : b.rage > RAGE_T - RAGE_POP ? gather : pop;
  const raging = () => bossList().find(b => b && b.rage > 0) || null;
  function enrage(b, kind) {
    const R = RAGE[kind];
    b.seq = []; b.recent = []; b.shade = 0; blow = 0; clearBig(); b.turns = 1; b.phase = 2; b.rage = RAGE_T; b.rageKind = kind; b.vx = 0; b.vy = Math.max(0, b.vy || 0); b.flash = 0.18; b.t = 0.7;
    b.seq = GR.opener(kind); b.len = b.seq.length;   // 분노 직후에는 2단계 전용 흐름부터
    if (b.state !== 'beached') b.state = R.next;
    if (kind === 'keeper') { b.tongue = 0; b.puff = 0; }
    // 날아오던 것들은 빛 부스러기로 흩어짐
    for (const q of projs) if (!(q.delay > 0)) burst(q.x + q.w / 2, q.y + q.h / 2, 6, q.color || R.col, 120, 0.4, 2);
    for (const w of waves) burst(w.x + w.w / 2, w.y + w.h / 2, 8, w.color || R.col, 120, 0.4, 2);
    projs = []; waves = []; cols = [];
    freeze = Math.max(freeze, 0.16); shake = Math.max(shake, 6); snd('gather', cx(b)); AU.rage();
  }
  function rageStep(b, dt) {
    const R = RAGE[b.rageKind], was = b.rage; b.rage = Math.max(0, b.rage - dt); b.face = Math.sign(cx(P) - cx(b)) || b.face;
    const pop = RAGE_T - RAGE_POP;
    if (b.rage > pop) { shake = Math.max(shake, 1.5); return; }
    if (was > pop) {
      shake = 15; b.flash = 0.08; for (const n of R.roar) snd(n, cx(b)); snd('boom', cx(b)); if (b === owl && bell) bell.swing = 1;
      burst(cx(b), cy(b), 46, R.col, 420, 0.9, 4); burst(cx(b), cy(b), 18, '#fff3d0', 260, 0.6, 3);
      if (b === keeper && b.state !== 'beached') splash(cx(b), KEEP_SURF(), 34);
      showBanner(R.name, R.line, 2.1, b === owl ? 330 : 0);
    }
    if (b.rage > 0.45) shake = Math.max(shake, 4.5);
    if (b.rage <= 0) { b.t = 0.7; if (overlap(P, { x: b.x - 20, y: b.y - 20, w: b.w + 40, h: b.h + 40 })) P.inv = Math.max(P.inv, 0.7); }   // 겹쳐 서 있었다면 빠져나올 틈
  }
  // 분노 연출의 카메라: 보스 쪽으로 살짝 당겨졌다 돌아옴
  function rageZoom() {
    const ez = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, d = dying();
    if (d) { const D = DIE[d.dieKind], q = dieQ(d); return { z: 1 + Math.min(1, TUNE.shake) * 0.17 * ez(q / 0.5) * ez(1 - (q - D.pop) / 0.8), x: Math.max(0, Math.min(VW, cx(d) - cam.x)), y: Math.max(0, Math.min(VH, cy(d) - cam.y)) }; }
    const c = coming(), at = v => ({ x: Math.max(0, Math.min(VW, cx(v) - cam.x)), y: Math.max(0, Math.min(VH, cy(v) - cam.y)) });
    if (c) { if (!c.come.full) return null; const q = comeQ(c), e = q - c.come.at; return { z: 1 + Math.min(1, TUNE.shake) * (0.12 * ez(q / c.come.at) + 0.07 * ez(e / 0.1)) * ez(1 - (e - 0.45) / 0.8), x: at(c).x, y: Math.max(375, at(c).y) }; }   // 중심을 낮게 잡아 바닥의 주인공이 화면 밖으로 밀리지 않게
    const b = raging(); if (!b) return null;
    const q = RAGE_T - b.rage;
    return { z: 1 + 0.13 * Math.min(1, TUNE.shake) * ez(q / RAGE_POP) * ez(b.rage / 0.5), x: Math.max(0, Math.min(VW, cx(b) - cam.x)), y: Math.max(0, Math.min(VH, cy(b) - cam.y)) };
  }
  // 화면 효과. 연출이 끝난 뒤에도 불티와 가장자리 빛은 싸움이 끝날 때까지 남음
  function drawRage(time) {
    const AB = activeBoss(), b = AB && AB.b; if (!b || b.phase !== 2 || !b.rageKind) return;
    const R = RAGE[b.rageKind], q = b.rage > 0 ? RAGE_T - b.rage : 9, bx = cx(b) - cam.x, by = cy(b) - cam.y - (b === boss ? 20 : 0), cl = v => Math.max(0, Math.min(1, v));
    if (q < RAGE_POP) {   // 모으기: 어두워지며 빛이 빨려 듦
      const k = cl(q / RAGE_POP), g = ctx.createRadialGradient(bx, by, 30, bx, by, 520 - 260 * k); g.addColorStop(0, 'rgba(4,4,10,0)'); g.addColorStop(1, `rgba(4,4,10,${0.55 * cl(k * 2)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      ctx.save(); ctx.translate(bx, by); halo(40 + 60 * k, R.col, 0.55 * k); ctx.restore();
      ctx.lineCap = 'round'; for (let i = 0; i < 34; i++) { const u = cl(k * 1.5 - rnd(i) * 0.5), a = rnd(i + 70) * Math.PI * 2 + u * 0.9, r = (150 + rnd(i + 30) * 170) * (1 - u * u), l = 6 + 26 * u; if (u <= 0 || u >= 1) continue; strokes(hexA(i % 4 ? R.col : '#fff3d0', 0.85 * Math.min(1, u * 3)), 1.4 + rnd(i + 5) * 1.4, () => { ctx.moveTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); ctx.lineTo(bx + Math.cos(a - 0.05) * (r + l), by + Math.sin(a - 0.05) * (r + l)); }); }
      return;
    }
    if (q < RAGE_T) {   // 폭발: 충격 고리와 빛살
      const e = q - RAGE_POP, out = cl(e / 0.12) * cl((RAGE_T - RAGE_POP - e) / 0.5);
      const g = ctx.createRadialGradient(bx, by, 90, bx, by, 620); g.addColorStop(0, hexA(R.col, 0.1 * out)); g.addColorStop(1, `rgba(6,3,8,${0.55 * out})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + rnd(i) * 0.2, r0 = 110 + rnd(i + 8) * 70 + e * 120, l = 60 + rnd(i + 3) * 170, f = out * (0.25 + 0.25 * Math.abs(Math.sin(time * 26 + i * 2.1))); strokes(hexA(R.col, f), 1.4 + rnd(i + 15) * 2.4, () => { ctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0); ctx.lineTo(bx + Math.cos(a) * (r0 + l), by + Math.sin(a) * (r0 + l)); }); }
      for (const d of [0, 0.13, 0.32]) { const u = cl((e - d) / 0.75); if (u <= 0 || u >= 1) continue; const r = 20 + 560 * (1 - (1 - u) ** 2.4); strokes(hexA(R.col, 0.5 * (1 - u)), 16 * (1 - u) + 2, () => { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, 7); }); strokes(hexA('#fff6dc', 0.9 * (1 - u)), 3.4 * (1 - u) + 0.6, () => { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, 7); }); }
      const fl = cl(1 - e / 0.22) * 0.28 * Math.min(1, TUNE.shake);   // 화면 흔들림을 줄이면 번쩍임도 줄어듦
      if (fl > 0) { ctx.fillStyle = hexA('#fff3d8', fl * PF.flash); ctx.fillRect(0, 0, VW, VH); }
    }
    // 분노한 동안 계속: 바닥에서 오르는 불티 + 가장자리 빛
    const on = cl((q - RAGE_POP) / 0.8), eg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VW * 0.62); eg.addColorStop(0, hexA(R.col, 0)); eg.addColorStop(1, hexA(R.col, on * (0.13 + 0.05 * Math.sin(time * 3.2)))); ctx.fillStyle = eg; ctx.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 18; i++) { const u = (time * (0.09 + rnd(i) * 0.1) + rnd(i + 11)) % 1; dots(hexA(R.col, on * 0.75 * Math.sin(u * Math.PI)), [[rnd(i + 21 + Math.floor(time * (0.09 + rnd(i) * 0.1) + rnd(i + 11))) * VW + Math.sin(time * 1.6 + i) * 12, VH - 40 - u * 380, 1 + rnd(i + 4) * 1.5]]); }
  }

  // ───────────── 보스의 등장 ─────────────
  // 문이 닫히고 조용해짐 → stir마다 뒤척임 → at에서 포효하며 음악·이름. 처음 만날 때만 길게(S.met), 다시 도전할 때는 1.1초로 짧게
  const COME = {
    warden: { at: 1.5, stir: [0.4, 0.8, 1.15], col: '#c9a5ff', sfx: 'rock', roar: ['roar'], name: '광맥 수호자', line: '잃어버린 연장을 두른 정동석' },
    owl: { at: 1.6, stir: [0.4, 0.85, 1.25], col: '#ffcf7a', sfx: 'feather', roar: ['roar', 'toll'], name: '종지기 올빼미', line: '떨어진 종에 깃든 탑의 파수꾼', y: 350 },
    keeper: { at: 1.7, stir: [0.45, 0.9, 1.3], col: '#ffe08a', sfx: 'splash', roar: ['roar', 'croak'], name: '늪의 등롱지기', line: '나룻배를 뒤집어쓰고 사공을 흉내 내는 것' },
    boss: { at: 1.9, stir: [0.5, 1, 1.5], col: '#ff8a6a', sfx: 'crunch', roar: ['roar'], name: '균사 군주', line: '숲의 오래된 주인' },
    crab: { at: 1.8, stir: [0.45, 0.95, 1.4], col: '#ff9a5a', sfx: 'crunch', roar: ['roar', 'flame'], name: '화로지기', line: '버려진 가마를 집 삼은 늙은 소라게' },
    hart: { at: 2, stir: [0.5, 1, 1.55], col: '#dfe6ff', sfx: 'ice', roar: ['roar', 'release'], name: '월식의 흰 사슴', line: '속 빈 자작나무에 밤하늘을 품은 것' },
  };
  const comeQ = b => b.come ? b.come.end - b.t : 9;   // 깨어나기 시작한 뒤 흐른 시간
  const coming = () => bossList().find(b => b && b.state === 'wake' && b.come) || null;
  function awaken(b, kind) {
    const C = COME[kind], full = !(S.met ||= {})[kind], at = full ? C.at : 0.3;
    b.state = 'wake'; b.come = { kind, full, at, end: full ? at + 1.35 : 1.1 }; b.t = b.come.end; S.met[kind] = true;
    setGate(true); shake = 9; snd('gate'); AU.music(null);
    for (const [x, y] of room.gate || [[0, 17], [0, 18], [0, 19]]) burst(x * T + 12, y * T + 12, 7, '#a89f92', 150, 0.6, 3, 300);
  }
  function comeStep(b, dt) {   // 끝나면 true
    if (!b.come) return b.t <= 0;
    const M = b.come, C = COME[M.kind], q = comeQ(b), hit = at => q - dt < at && q >= at, x = cx(b), y = cy(b);
    b.face = Math.sign(cx(P) - x) || b.face;
    if (M.full) C.stir.forEach((at, i) => {
      if (!hit(at)) return;
      shake = Math.max(shake, 2.5 + i * 1.5); snd(C.sfx, x);
      if (b === keeper) splash(x + (i - 1) * 22, KEEP_SURF(), 8 + i * 4);
      else if (b === owl) { if (bell) bell.swing = 0.35 + i * 0.2; snd('toll', x); for (let j = 0; j < 5 + i * 3; j++) parts.push({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * 70, vy: -20, life: 1.8, max: 1.8, color: '#e8dcc0', size: 4, g: 60 }); }
      else { burst(x, b.y + b.h - 6, 8 + i * 4, C.col, 150, 0.7, 3); for (let j = 0; j < 7 + i * 4; j++) parts.push({ x: x + (Math.random() - 0.5) * 420, y: cam.y + 20 + Math.random() * 40, vx: 0, vy: 40 + Math.random() * 80, life: 1.3, max: 1.3, color: j % 3 ? '#8d8178' : '#c7b7a4', size: 2.5 + Math.random() * 2.5, g: 520 }); }   // 천장에서 떨어지는 부스러기
    });
    if (hit(M.at)) {
      shake = M.full ? 14 : 9; for (const n of C.roar) snd(n, x); if (M.full) snd('boom', x); AU.music(C.tune || M.kind);
      burst(x, y, 40, C.col, 400, 0.9, 4); if (b === owl && bell) bell.swing = 1; if (b === keeper) splash(x, KEEP_SURF(), 40);
      if (!echo) showBanner(C.name, C.line, M.full ? 2 : 1.6, C.y || 0); if (M.full && !echo) banner.card = C.col;
    }
    if (M.full && q > M.at && q < M.at + 0.7) shake = Math.max(shake, 4);
    if (b.t > 0) return false;
    if (overlap(P, { x: b.x - 20, y: b.y - 20, w: b.w + 40, h: b.h + 40 })) P.inv = Math.max(P.inv, 0.7);
    return true;
  }
  const comeBars = () => { const b = coming(); if (!b || !b.come.full) return 0; const u = Math.max(0, Math.min(1, comeQ(b) / 0.35, b.t / 0.35)); return u * u * (3 - 2 * u); };   // 위아래 검은 띠
  // 등장·퇴장의 가운데 그림: 화면 좌표로 옮겨 stage.js의 보스별 그림에 넘김
  function stageArt(when, kind, b, o) { const f = window.ART.stage[when][kind]; if (!f) return; ctx.save(); f(ctx, { ...o, b, cam, cx: cx(b) - cam.x, gy: (b === owl ? 20 * T : b.y + b.h) - cam.y, surf: b === keeper ? KEEP_SURF() - cam.y : undefined }); ctx.restore(); }
  function drawCome(time) {
    const b = coming(); if (!b) return;
    const M = b.come, C = COME[M.kind], q = comeQ(b), e = q - M.at, cl = v => Math.max(0, Math.min(1, v)), L = b === keeper && e < 0 ? keeperLure(b, time) : null, bx = (L ? L.x : cx(b)) - cam.x, by = (L ? L.y : cy(b) - (b === boss ? 16 : 0)) - cam.y;
    if (M.full) {   // 어둠 속에 보스만 남음 → 포효에 걷힘
      const d = (b === keeper ? 0.74 : 0.66) * cl(q / 0.4) * cl(1 - e / 0.3), g = ctx.createRadialGradient(bx, by, 46, bx, by, 330); g.addColorStop(0, 'rgba(4,4,10,0)'); g.addColorStop(1, `rgba(4,4,10,${d})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      stageArt('come', M.kind, b, { x: bx, y: by, q, at: M.at, e, stir: C.stir, col: C.col, time }); return;   // 처음 만날 때: 보스마다 다른 그림 (stage.js)
    }
    if (e < 0) return;
    // 포효: 가장자리에서 보스를 향해 꽂히는 집중선 + 울림 고리
    const out = cl(e / 0.06) * cl(1 - (e - 0.35) / 0.5) * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 44; i++) { const f = Math.floor(time * 22), a = i / 44 * Math.PI * 2 + rnd(i + f % 7) * 0.12, r0 = 250 + rnd(i * 3 + f % 5) * 170, w = 0.006 + rnd(i + 9) * 0.012; ctx.fillStyle = hexA(i % 3 ? C.col : '#fff6e0', out * (0.1 + 0.2 * rnd(i + f % 11))); poly([[bx + Math.cos(a) * r0, by + Math.sin(a) * r0], [bx + Math.cos(a - w) * 1100, by + Math.sin(a - w) * 1100], [bx + Math.cos(a + w) * 1100, by + Math.sin(a + w) * 1100]])(); ctx.fill(); }
    for (const d of [0, 0.16, 0.32]) { const u = cl((e - d) / 0.7); if (u <= 0 || u >= 1) continue; const r = 30 + 430 * (1 - (1 - u) ** 2); strokes(hexA(C.col, (M.full ? 0.5 : 0.28) * (1 - u)), 10 * (1 - u) + 1.5, () => { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, 7); }); }
    ctx.restore();
  }

  // ───────────── 보스가 잠드는 순간 ─────────────
  // 마지막 한 방(멈춤 + 느린 시간) → 몸에서 빛이 새어 나옴(gaps) → pop에서 빛으로 풀려남 → 보상·자막. 이겼으면 가시가 아닌 것에는 다치지 않음
  const DIE = {
    warden: { pop: 1.35, end: 2.7, col: '#d9b8ff', sfx: 'clink', cry: 'roar', shards: 28, item: 'U', flag: 'wardenDead', room: 'mine4', line: '무거운 갑옷을 벗고, 깊은 땅의 꿈으로 돌아갔다' },
    owl: { pop: 1.45, end: 2.8, col: '#ffcf7a', sfx: 'feather', cry: 'toll', shards: 30, item: '5', flag: 'owlDead', room: 'belfry', line: '마지막 종소리와 함께, 긴 파수를 마쳤다' },
    keeper: { pop: 1.5, end: 2.9, col: '#ffe08a', sfx: 'pop', cry: 'croak', shards: 30, item: '8', flag: 'fenDead', room: 'fen4', line: '붉던 등불이 꺼지고, 늪이 다시 고요해졌다' },
    boss: { pop: 1.9, end: 4.7, col: '#ffd98a', sfx: 'ready', cry: 'roar', shards: 40, flag: 'bossDead', line: '숲의 오래된 주인이 마침내 눈을 감았다' },
    crab: { pop: 1.7, end: 4.5, col: '#ffb870', sfx: 'crunch', cry: 'roar', shards: 45, flag: 'crabDead', line: '가마의 불이 스러지고, 깊은 땅이 식어 간다' },
    hart: { pop: 2.1, end: 4, col: '#e6ebff', sfx: 'star', cry: 'roar', shards: 60, flag: 'hartDead' },
  };
  let slowT = 0;
  const dying = () => bossList().find(b => b && b.state === 'dead' && b.dieKind) || null;
  const dieQ = b => DIE[b.dieKind].end - b.t;                       // 쓰러진 뒤 흐른 시간
  const dieA = b => b && b.state === 'dead' && b.dieKind ? Math.max(0, Math.min(1, 1 - (dieQ(b) - DIE[b.dieKind].pop) / 0.55)) : 1;   // 몸의 불투명도
  const gaps = D => [0.3, 0.55, 0.78].map(k => k * D.pop);          // 빛이 새는 세 순간
  function defeat(b, kind) {
    const D = DIE[kind];
    b.state = 'dead'; b.dieKind = kind; b.t = D.end; b.rage = 0; b.wantRage = false; b.vx = 0; b.vy = Math.min(0, b.vy || 0) * 0.3 - (kind === 'owl' ? 160 : 0); b.flash = 0.12; b.cut = P.face * (P.atkDir === 'side' ? 0.32 : 1.2);
    if (kind === 'keeper') { b.tongue = 0; b.puff = 0; }
    for (const q of projs) if (!(q.delay > 0)) burst(q.x + q.w / 2, q.y + q.h / 2, 6, q.color || D.col, 120, 0.4, 2);
    projs = []; waves = []; cols = []; clearBig();
    freeze = 0.38; slowT = 0.6; shake = 14; snd('boom', cx(b)); snd('crunch', cx(b)); AU.music(null);
    burst(cx(b), cy(b), 40, D.col, 420, 1, 4);
    // 기록은 바로 남김 (연출 중에 게임을 꺼도 이긴 것은 이긴 것). 최종 보스는 엔딩을 볼 때까지 표시해 둠
    S[D.flag] = true; if (kind === 'hart' && !echo) S.endPending = true; if (kind !== 'owl' || S.owned.includes('5')) setGate(false); saveGame();   // 종탑은 바닥이 출구라, 보상을 주운 뒤에 열림 (서 있던 채로 떨어지지 않게)
  }
  function dyingFall(b, dt) { b.vy = Math.min(1100, b.vy + GRAV * dt); if (moveY(b, b.vy * dt, false) === 'down') b.vy = 0; }
  function dyingStep(b, dt) {   // 끝나면 true
    const D = DIE[b.dieKind], was = dieQ(b); b.t -= dt; const q = dieQ(b), hit = at => was < at && q >= at, x = cx(b), y = cy(b);
    if (hit(0.12)) snd(D.cry, x);
    gaps(D).forEach((at, i) => { if (hit(at)) { shake = Math.max(shake, 5 + i * 2); b.flash = 0.05; snd(D.sfx, x); snd('hit', x); burst(x + (Math.random() - 0.5) * b.w * 0.6, y + (Math.random() - 0.5) * b.h * 0.6, 14, D.col, 300, 0.6, 3); } });
    if (hit(D.pop)) {
      shake = 11; snd('release', x); snd('boom', x);
      for (let i = 0; i < 70; i++) parts.push({ x: x + (Math.random() - 0.5) * b.w * 1.3, y: y + (Math.random() - 0.5) * b.h * 1.2, vx: (Math.random() - 0.5) * 150, vy: -30 - Math.random() * 150, life: 1.2 + Math.random() * 1.2, max: 2.4, color: i % 3 ? D.col : '#fffbe6', size: 2.5 + Math.random() * 3, g: -40 });
      const bits = { warden: ['#b48aff', 34, 700, 420], owl: ['#e8dcc0', 34, 70, 190], keeper: ['#a8e6b0', 26, 340, 300], crab: ['#b4683e', 34, 720, 380], hart: ['#e6ebff', 44, 60, 170] }[b.dieKind];   // 수정 조각 / 흩날리는 깃털 / 이끼
      if (bits) for (let i = 0; i < bits[1]; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * bits[3] * 1.6, vy: -Math.random() * bits[3], life: 1.8, max: 1.8, color: bits[0], size: 5, g: bits[2] });
      if (!echo) dropShards(x, y, D.shards); if (b === owl && bell) bell.swing = 1;
      const e = D.item && room.ents.find(v => v.type === D.item), key = e && `${room.id}:${e.x},${e.y}`;
      if (e && !S.got[key] && !items.some(v => v.key === key)) { items.push({ type: D.item, x: e.x * T + 4, y: e.y * T + 2, w: 16, h: 20, key, t: 0 }); burst(e.x * T + 12, e.y * T + 12, 24, '#fff3b0', 160, 0.9, 3, -60); }
    }
    if (echo && hit(D.pop + 0.35)) { const L = BIG[b.dieKind]; if (!L) showBanner('기억이 옅어진다', '언제든 다시 겨룰 수 있다', 3, P.y - cam.y < 190 ? 330 : 104); else showBanner('기억이 옅어진다', `완벽 회피 ${L.filter(m => (S.perfect || {})[m.id]).length} / ${L.length}`, 3, P.y - cam.y < 190 ? 330 : 104); AU.room(room.id, art.themeKey); }
    else if (D.line && hit(D.pop + 0.35)) { showBanner(`${RAGE[b.dieKind].name}, 잠들다`, D.line, 3, P.y - cam.y < 190 ? 330 : 104); AU.room(room.id, art.themeKey); }
    if (hit(D.pop + 0.9)) openDoor();
    return b.t <= 0;
  }
  function drawDying(time) {
    const b = dying(); if (!b) return;
    const D = DIE[b.dieKind], q = dieQ(b), x = cx(b) - cam.x, y = cy(b) - cam.y - (b === boss ? 14 : 0), cl = v => Math.max(0, Math.min(1, v)), calm = Math.min(1, TUNE.shake);
    const e = q - D.pop, dark = cl(1 - e / 0.4) * (0.5 + 0.12 * cl(q / D.pop));
    const g = ctx.createRadialGradient(x, y, 60, x, y, 460); g.addColorStop(0, 'rgba(4,4,10,0)'); g.addColorStop(1, `rgba(4,4,10,${dark})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    if (q < 0.22) {   // 마지막 한 방: 몸을 가르는 빛줄기
      const k = 1 - q / 0.22, L = 190; ctx.save(); ctx.translate(x, y); ctx.rotate(b.cut);
      for (const [c, w] of [[hexA(D.col, 0.55), 15], ['#fffdf2', 6]]) { ctx.fillStyle = c; poly([[-L, 0], [0, -w * k], [L, 0], [0, w * k]])(); ctx.fill(); } ctx.restore();
    }
    const soft = cl(e / 0.12) * cl(1 - e / 1.1); if (soft > 0) { ctx.save(); ctx.translate(x, y); halo(340, D.col, 0.4 * soft); ctx.restore(); }
    stageArt('die', b.dieKind, b, { x, y, q, pop: D.pop, e, end: D.end, gaps: gaps(D), col: D.col, time });   // 보스마다 다른 마지막 (stage.js)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fl = e < 0 ? 0 : cl(1 - e / 0.3) * 0.26 * calm; if (fl > 0) { ctx.fillStyle = hexA('#fff6e0', fl * PF.flash); ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  // ───────────── 보스: 균사 군주 ─────────────
  function makeBoss(tx, ty) {
    return { x: tx * T - 12, y: (ty + 2) * T - 64, w: 48, h: 64, hp: BHP(BOSS_HP), maxHp: BHP(BOSS_HP), vx: 0, vy: 0, state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1 };
  }
  function setGate(closed) {
    const tiles = room.gate || [[0, 17], [0, 18], [0, 19]];
    for (const [x, y] of tiles) grid[y][x] = closed ? 'G' : '.';
  }
  // 그림이 판정보다 큰 보스는 벽에 붙으면 몸이 화면 밖으로 잘림 → 멈춰 있을 때 온몸이 보이는 자리까지 튕겨 나옴
  const WALL_PAD = { boss: 92, warden: 66, crab: 84, hart: 88 };
  function offWall(dt) {
    for (const [k, b] of [['boss', boss], ['warden', warden], ['crab', crab], ['hart', hart]]) {
      if (!b || b.vx || !/^(stun|recover|uncurl|land|idle|dead|tele_)/.test(b.state)) continue;
      const lo = T + WALL_PAD[k], c = cx(b), to = Math.max(lo, Math.min(room.w * T - lo, c));
      if (to !== c) moveX(b, (to - c) * Math.min(1, dt * 10));
    }
  }
  const killBoss = () => defeat(boss, 'boss');
  function updateBoss(dt) {
    const b = boss;
    if (!b) return;
    b.flash = Math.max(0, b.flash - dt);
    const fast = b.phase === 2;
    if (b.state === 'dead') { dyingFall(b, dt); if (dyingStep(b, dt)) { boss = null; stageClear(1); } return; }
    if (b.rage > 0) { rageStep(b, dt); b.vy = Math.min(1100, b.vy + GRAV * dt); if (moveY(b, b.vy * dt, false) === 'down') b.vy = 0; return; }
    const toP = Math.sign(cx(P) - cx(b)) || 1;
    b.t -= dt;
    switch (b.state) {
      case 'sleep':
        if (P.x > 7 * T) awaken(b, 'boss');
        break;
      case 'wake': if (comeStep(b, dt)) { b.state = 'idle'; b.t = 0.5; } break;
      case 'idle':
        b.face = toP;
        if (b.t <= 0) {
          const pick = nextMove(b, 'boss'); b.turn = pick === 'dcharge';
          b.state = 'tele_' + (pick === 'dcharge' ? 'charge' : pick);
          b.t = TL({ charge: fast ? 0.45 : 0.55, dcharge: 0.45, leap: 0.4, spore: 0.45, roots: 0.5, sacs: 0.45, rain: 0.8, bloom: 0.8, bramble: 0.9 }[pick]); if (pick === 'bramble') addSurges('root', fast ? 2 : 1, TL(1.6)); if (pick === 'rain' || pick === 'bloom' || pick === 'bramble') snd('gather', cx(b));
        }
        break;
      case 'tele_charge': if (b.t <= 0) { b.state = 'charge'; b.vx = b.face * (fast ? 620 : 500); } break;
      case 'charge':
        if (Math.random() < 0.5) parts.push({ x: cx(b), y: b.y + b.h, vx: -b.vx * 0.2, vy: -60, life: 0.3, max: 0.3, color: '#a55', size: 4, g: 0 });
        if (b.turn && (cx(b) - cx(P)) * b.face > 120) { b.turn = false; b.vx = 0; b.face = -b.face; b.state = 'tele_charge'; b.t = TL(0.45); snd('crunch', cx(b)); break; }   // 지나쳤다가 돌아서서 한 번 더
        if (moveX(b, b.vx * dt)) { b.vx = 0; b.state = 'stun'; b.t = fast ? 0.4 : 0.6; shake = 7; SND.boom(); }
        break;
      case 'tele_roots': if (b.t <= 0) {   // 균사 뿌리: 지팡이를 박으면 가시가 줄지어 달려 나감. 뛰어넘거나 사이에 서기
        shake = 7; snd('crunch', cx(b)); for (const d of fast ? [-1, 1] : [b.face]) for (let i = 0; i < 13; i++) addCol(cx(b) + d * (72 + i * 62), { kind: 'root', w: 30, h: 54, t: -i * 0.1, warn: TL(0.5), live: 0.26 });
        inRoom(); b.state = 'land'; b.t = fast ? 0.7 : 0.95;
      } break;
      case 'tele_sacs': if (b.t <= 0) {    // 포자 주머니: 바닥에 붙었다가 터짐. 그 전에 베면 사라짐
        for (const k of [-1, 0, 1]) { const tt = 0.8, tx = Math.max(2 * T, Math.min((room.w - 2) * T, cx(P) + k * 118)); projs.push({ x: cx(b) - 9, y: b.y - 10, w: 18, h: 18, vx: (tx - cx(b)) / tt, vy: (20 * T - b.y - 0.5 * 1000 * tt * tt) / tt, g: 1000, life: 5, kind: 'sac', color: '#ff9fd0' }); }
        snd('spit', cx(b)); b.state = 'idle'; b.t = fast ? 0.7 : 1.0;
      } break;
      case 'tele_rain': if (b.t <= 0) { b.state = 'rain'; b.t = 2.9; b.n = 0; b.gap = cx(P); snd('roar', cx(b)); shake = 9; } break;
      case 'rain': {                       // 포자 비: 세 번 쏟아지고, 그때마다 빈틈이 옆으로 옮겨 감
        if (b.n < 3 && b.t < 2.7 - b.n * 0.85) {
          const lo = 3.5 * T, hi = (room.w - 3.5) * T, d = b.gap < lo + 5 * T ? 1 : b.gap > hi - 5 * T ? -1 : Math.random() < 0.5 ? -1 : 1; b.gap = Math.max(lo, Math.min(hi, b.gap + (b.n ? d * 4.6 * T : 0)));
          for (let x = 1.6 * T; x < (room.w - 1.5) * T; x += 40) if (Math.abs(x - b.gap) > 58) projs.push({ x: x - 6, y: 2.2 * T + Math.random() * 14, w: 12, h: 12, vx: 0, vy: 210, g: 170, life: 4, kind: 'spore', color: '#ff9fd0' });
          b.n++; shake = Math.max(shake, 5); snd('spit', b.gap);
        }
        if (b.t <= 0) { b.state = 'stun'; b.t = 1.1; }
        break;
      }
      case 'tele_bloom': if (b.t <= 0) { b.state = 'bloom'; b.n = 0; b.t = 0.45; snd('roar', cx(b)); shake = 8; } break;
      case 'bloom':                        // 만개: 천장에 매달려 방 가득 포자를 터뜨림. 빈 빛기둥은 달리기로는 못 닿을 만큼 떨어져 있음
        b.vx = 0; b.vy = 0; b.y += (5.6 * T - b.y) * Math.min(1, dt * 6); b.x += (room.w * T / 2 - b.w / 2 - b.x) * Math.min(1, dt * 5);
        if (haze || b.t > 0) break;
        if (b.n < (fast ? 4 : 3)) { nextHaze(TL(b.n ? (fast ? 1.15 : 1.25) : 1.7)); b.n++; } else { b.state = 'fallen'; endBig(); }
        break;
      case 'tele_bramble': if (b.t <= 0) { b.state = 'bramble'; shake = 8; snd('crunch', cx(b)); } break;
      case 'bramble': if (!surges.length) { b.state = 'stun'; b.t = fast ? 1.9 : 2.3; endBig(); } break;   // 뿌리 물결: 두 번 점프로 넘기
      case 'stun': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.35 : 0.7; } break;
      case 'tele_leap':
        if (b.t <= 0) {
          b.state = 'leap'; b.vy = -780;
          b.vx = Math.max(-430, Math.min(430, (cx(P) - cx(b)) / 0.95));
        }
        break;
      case 'leap': moveX(b, b.vx * dt); break;
      case 'land': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.35 : 0.7; } break;
      case 'tele_spore':
        if (b.t <= 0) {
          const n = fast ? 7 : 5;
          for (let i = 0; i < n; i++) {
            projs.push({ x: cx(b) - 6, y: b.y - 6, w: 12, h: 12, vx: (i - (n - 1) / 2) * 95 + b.face * 40, vy: -520 - Math.random() * 140, g: 900, life: 4, kind: 'spore', color: '#ff9fd0' });
          }
          SND.swing(); b.state = 'idle'; b.t = fast ? 0.6 : 1.0;
        }
        break;
    }
    // 중력
    b.soft = Math.max(0, (b.soft || 0) - dt);
    if (b.state !== 'bloom') b.vy = Math.min(1100, b.vy + (b.state === 'leap' ? 1650 : GRAV) * dt);
    const g = b.state === 'bloom' ? '' : moveY(b, b.vy * dt, false);
    if (g === 'down') {
      if (b.state === 'fallen') { b.state = 'stun'; b.t = fast ? 2 : 2.5; b.soft = 0.9; shake = 11; SND.boom(); burst(cx(b), b.y + b.h, 30, '#ff9fd0', 260, 0.7, 4); }   // 떨어진 자리에 있던 주인공은 비킬 틈을 줌
      if (b.state === 'leap') {
        b.state = 'land'; b.t = 0.35; shake = 9; SND.boom();
        for (const d of [-1, 1]) waves.push({ x: cx(b) - 9, y: b.y + b.h - 22, w: 18, h: 22, vx: d * (fast ? 400 : 330), life: 3 });
      }
      b.vy = 0;
    }
    if (!['sleep', 'wake', 'bloom', 'fallen'].includes(b.state) && b.soft <= 0 && P.hazardT <= 0 && overlap(P, { x: b.x + 4, y: b.y + 6, w: b.w - 8, h: b.h - 6 })) hurt(['charge', 'dcharge'].includes(b.state) ? GR.heavy() : 1, cx(b));
  }

  // ───────────── 2스테이지 보스: 화로지기 ─────────────
  // 패턴: 큰 집게 내려치기(+불 물결) / 가마 굴뚝에서 불덩이 쏘아 올리기 / 게걸음 돌진 → 벽에 박혀 틈 / (분노) 바닥에서 불기둥
  function makeCrab(tx, ty) {
    return { x: tx * T - 26, y: (ty + 2) * T - 56, w: 76, h: 56, hp: BHP(CRAB_HP), maxHp: BHP(CRAB_HP), vx: 0, vy: 0, state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1 };
  }
  const crabHurt = b => ({ x: b.x - 8, y: b.y - 22, w: b.w + 16, h: b.h + 22 });
  function updateCrab(dt) {
    const b = crab; if (!b) return;
    b.flash = Math.max(0, b.flash - dt);
    const fast = b.phase === 2, floorY = 20 * T, fall = () => { b.vy = Math.min(1100, b.vy + GRAV * dt); if (moveY(b, b.vy * dt, false) === 'down') b.vy = 0; };
    if (b.state === 'dead') { dyingFall(b, dt); if (dyingStep(b, dt)) { crab = null; stageClear(2); } return; }
    if (b.rage > 0) { rageStep(b, dt); fall(); return; }
    const dx = cx(P) - cx(b), toP = Math.sign(dx) || 1;
    b.t -= dt;
    switch (b.state) {
      case 'sleep': if (P.x > 7 * T) awaken(b, 'crab'); break;
      case 'wake': if (comeStep(b, dt)) { b.state = 'idle'; b.t = 0.5; } break;
      case 'idle':
        b.face = toP;
        if (Math.abs(dx) > 120) moveX(b, toP * (fast ? 95 : 70) * dt);
        if (b.t <= 0) {
          const pick = nextMove(b, 'crab');
          if (pick === 'kiln') { b.state = 'tele_kiln'; b.t = TL(0.7); snd('clink', cx(b)); snd('gather', cx(b)); break; }
          if (pick === 'flood') { b.state = 'tele_flood'; b.t = TL(1.9); setTide('lava', TL(1.9), fast ? 4 : 3.4); snd('roar', cx(b)); shake = 7; break; }
          b.state = 'tele_' + pick; b.t = TL({ slam: fast ? 0.5 : 0.6, mortar: 0.5, dash: fast ? 0.5 : 0.6, vent: 0.6, ball: 0.5, press: 0.5 }[pick]);
          if (pick === 'dash' || pick === 'press') snd('clink', cx(b)); if (pick === 'mortar') snd('gather', cx(b));
        }
        break;
      // 가마 닫기: 칼이 안 드는 채로 달아오름. 불씨를 두 번 넣으면 안에서 터져 뻗고, 그냥 두면 크게 터짐
      case 'tele_kiln': if (b.t <= 0) { b.state = 'kiln'; b.t = b.full = 5.2; b.fed = 0; b.spit = 1.1; } break;
      case 'kiln':
        if ((b.spit -= dt) <= 0) { b.spit = fast ? 0.95 : 1.25; const tt = 1.05, g = 900, x0 = cx(b) - b.face * 28, y0 = b.y - 30, tx = Math.max(1.6 * T, Math.min(38.4 * T, cx(P))); snd('spit', cx(b)); projs.push({ x: x0 - 9, y: y0 - 9, w: 18, h: 18, vx: (tx - x0) / tt, vy: (floorY - y0 - 0.5 * g * tt * tt) / tt, g, life: 4, kind: 'fireball', color: '#ff9a4a', fire: true }); }
        if (b.fed >= 2) {
          b.state = 'stun'; b.t = 3; b.flash = 0.12; endBig(); shake = 13; freeze = Math.max(freeze, 0.12); SND.boom(); snd('flame', cx(b)); projs = projs.filter(q => !q.fire);
          burst(cx(b), b.y + 10, 46, '#ffd27a', 420, 0.9, 4); addGauge(GAUGE_HIT * 2);
        } else if (b.t <= 0) {
          endBig(false); shake = 14; SND.boom(); snd('flame', cx(b)); burst(cx(b), b.y + 10, 50, '#ff9a4a', 440, 0.9, 4); b.state = 'recover'; b.t = 1.1;
          for (const d of [-1, 1]) for (const k of [0, 1]) waves.push({ x: cx(b) + d * (50 + k * 6) - 13, y: floorY - 26, w: 26, h: 26, vx: d * (90 - k * 40), top: 330 - k * 120, rise: 0.2, life: 4, kind: 'ember', color: '#ff9a4a' });
          for (let i = 0; i < 7; i++) { const tt = 1.25 + (i % 2) * 0.12, g = 900, tx = (3 + i * 5.7) * T, y0 = b.y - 36; projs.push({ x: cx(b) - 9, y: y0 - 9, w: 18, h: 18, vx: (tx - cx(b)) / tt, vy: (floorY - y0 - 0.5 * g * tt * tt) / tt, g, life: 4, delay: i * 0.05, kind: 'fireball', color: '#ff9a4a', fire: true }); }
          for (const q of [...waves, ...projs]) q.heavy = true;   // 가마 폭발은 두 칸
        }
        break;
      // 용암 넘치기: 가운데로 가 바닥을 두드리면 온 바닥이 잠김. 열기 기둥 위에서 갓을 펴고 버티기
      case 'tele_flood': { const to = room.w * T / 2 - cx(b); moveX(b, Math.max(-300 * dt, Math.min(300 * dt, to))); if (Math.abs(to) > 4) b.face = Math.sign(to); if (Math.random() < 0.08) { shake = Math.max(shake, 5); snd('rock', cx(b), 0.6); } if (b.t <= 0) { b.state = 'flood'; b.spit = 1.0; } break; }
      case 'flood': if (fast && tide && tide.t - tide.warn < tide.live - 1 && (b.spit -= dt) <= 0) { b.spit = 1.6; const z = room.wind.reduce((m, o) => Math.abs((o.x0 + o.x1 + 1) / 2 * T - cx(P)) < Math.abs((m.x0 + m.x1 + 1) / 2 * T - cx(P)) ? o : m); snd('gather', cx(b)); addCol((z.x0 + z.x1 + 1) / 2 * T, { t: 0, warn: TL(0.85), live: 0.35, w: 92, h: 18 * T }); }   // 2단계: 타고 있는 열기에서 불기둥. 옆으로 활공해 비켰다가 돌아오기
        if (!tide) { b.state = 'stun'; b.t = fast ? 1.7 : 2.1; endBig(); snd('splash', cx(b)); burst(cx(b), b.y, 24, '#8a7f86', 160, 1, 4, -40); } break;
      case 'tele_slam': if (b.t <= 0) {
        b.state = 'slam'; b.t = 0.3; shake = 9; SND.boom(); const x = cx(b) + b.face * 74; burst(x, floorY, 18, '#ffb27a', 260, 0.5, 3);
        for (const d of fast ? [-1, 1] : [b.face]) waves.push({ x: cx(b) + d * 60 - 13, y: floorY - 26, w: 26, h: 26, vx: d * 90, top: fast ? 340 : 290, rise: 0.2, life: 3.4, kind: 'ember', color: '#ff9a4a' });
      } break;
      case 'slam': {
        const f = b.face, box = { x: f > 0 ? cx(b) + 24 : cx(b) - 112, y: floorY - 44, w: 88, h: 44 };
        if (b.t > 0.18 && P.hazardT <= 0 && overlap(P, box)) hurt(1, cx(b));
        if (b.t <= 0) { b.state = 'recover'; b.t = fast ? 0.55 : 0.8; }
        break;
      }
      case 'tele_mortar': if (b.t <= 0) {
        const n = fast ? 6 : 4, g = 900, x0 = cx(b) - b.face * 20, y0 = b.y - 36; snd('flame', cx(b)); shake = 5;
        for (let i = 0; i < n; i++) { const tt = 1.15 + (i % 2) * 0.12, tx = Math.max(1.6 * T, Math.min(38.4 * T, cx(P) + (i - (n - 1) / 2) * 92)); projs.push({ x: x0 - 9, y: y0 - 9, w: 18, h: 18, vx: (tx - x0) / tt, vy: (floorY - y0 - 0.5 * g * tt * tt) / tt, g, life: 4, delay: i * 0.09, kind: 'fireball', color: '#ff9a4a', fire: true }); }
        b.state = 'recover'; b.t = fast ? 0.9 : 1.2;
      } break;
      case 'tele_dash': if (b.t <= 0) { b.state = 'dash'; b.vx = b.face * (fast ? 520 : 430); snd('swoop', cx(b)); } break;
      case 'dash':
        if (Math.random() < 0.6) parts.push({ x: cx(b) - b.face * 30, y: b.y + b.h, vx: -b.vx * 0.2, vy: -80, life: 0.4, max: 0.4, color: Math.random() < 0.5 ? '#ff9a4a' : '#7a6258', size: 4, g: 0 });
        if (moveX(b, b.vx * dt)) { b.vx = 0; b.state = 'stun'; b.t = fast ? 1.0 : 1.35; shake = 10; SND.boom(); burst(cx(b) + b.face * 40, cy(b), 20, '#b4683e', 260, 0.6, 4); }
        break;
      case 'stun': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.3 : 0.6; } break;
      case 'tele_ball': if (b.t <= 0) {    // 쇳덩이: 바닥을 튕기며 굴러다님. 튀어 오를 때 밑으로 지나가기
        snd('flame', cx(b)); shake = 5; for (let i = 0; i < (fast ? 2 : 1); i++) projs.push({ x: cx(b) - b.face * 20 - 14, y: b.y - 40, w: 28, h: 28, vx: b.face * (190 + i * 95), vy: -330 - i * 120, g: 1250, life: 9, delay: i * 0.45, bounce: 6, up: 560 - i * 40, kind: 'ball', color: '#ff9a4a' });
        b.state = 'recover'; b.t = fast ? 0.8 : 1.1;
      } break;
      case 'tele_press': if (b.t <= 0) { b.state = 'rise'; b.vx = 0; SND.boom(); shake = 8; burst(cx(b), floorY, 26, '#ffb27a', 300, 0.6, 4); } break;
      case 'rise': b.y -= 1250 * dt; if (b.y < -160) { b.y = -160; b.state = 'aimc'; b.t = TL(0.8); } return;     // 화면 위로 뛰어올랐다가 표시된 자리로 떨어짐
      case 'aimc': if (b.t > 0.28) b.x = Math.max(1.5 * T, Math.min((room.w - 1.5) * T - b.w, b.x + (cx(P) - cx(b)) * Math.min(1, dt * 9))); if (b.t <= 0) { b.state = 'drop'; snd('swoop', cx(b)); } return;
      case 'drop': b.y += 1250 * dt;
        if (b.y >= floorY - b.h) {
          b.y = floorY - b.h; b.vy = 0; shake = 13; SND.boom(); snd('flame', cx(b)); burst(cx(b), floorY, 34, '#ffb27a', 360, 0.7, 4); b.state = 'recover'; b.t = fast ? 0.7 : 1.0;
          for (const d of [-1, 1]) waves.push({ x: cx(b) + d * 50 - 13, y: floorY - 26, w: 26, h: 26, vx: d * 90, top: fast ? 330 : 280, rise: 0.2, life: 3.4, kind: 'ember', color: '#ff9a4a' });
        }
        if (P.hazardT <= 0 && overlap(P, { x: b.x + 6, y: b.y, w: b.w - 12, h: b.h })) hurt(GR.heavy(), cx(b)); return;
      case 'tele_vent': if (b.t <= 0) {
        for (const i of [-2, -1, 0, 1, 2]) addCol(cx(P) + i * 142, { t: -Math.abs(i) * 0.12, warn: TL(0.7), live: 0.5, w: 38, h: 10 * T });
        cols = cols.filter(c => c.x > 1.5 * T && c.x < 38.5 * T);
        b.state = 'recover'; b.t = 1.5;
      } break;
      case 'recover': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.35 : 0.65; } break;
    }
    fall();
    if (!['sleep', 'wake', 'tele_flood', 'flood'].includes(b.state) && P.hazardT <= 0 && overlap(P, { x: b.x + 6, y: b.y + 4, w: b.w - 12, h: b.h - 4 })) hurt(1, cx(b));
  }

  // ───────────── 3스테이지 보스: 월식의 흰 사슴 ─────────────
  // 패턴: 뿔 돌진 / 별 떨어뜨리기 / 높이 뛰어 내려찍기(+서리 물결) / (분노) 달빛 기둥 두 번 · 빛으로 사라졌다 나타나 돌진
  function makeHart(tx, ty) {
    return { x: tx * T - 20, y: (ty + 2) * T - 66, w: 60, h: 66, hp: BHP(HART_HP), maxHp: BHP(HART_HP), vx: 0, vy: 0, state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1, again: false, set: 0 };
  }
  const hartGone = b => b.state === 'blink' || b.state === 'thorn';
  // 마지막 급 보스는 그림을 크게: 발밑을 축으로 키우고, 맞는 자리도 그림만큼 넓힘 (닿아서 다치는 몸통과 움직임은 그대로)
  const HUGE = { boss: 1.3, hart: 1.28 }, grown = (b, r, k) => ({ x: cx(b) + (r.x - cx(b)) * k, y: b.y + b.h + (r.y - b.y - b.h) * k, w: r.w * k, h: r.h * k });
  const huge = (b, k, f) => { const x = cx(b), y = b.y + b.h; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); f(); ctx.restore(); };
  const hartHurt = b => grown(b, { x: b.x - 6, y: b.y - 16, w: b.w + 12, h: b.h + 16 }, HUGE.hart);
  function updateHart(dt) {
    const b = hart; if (!b) return;
    b.flash = Math.max(0, b.flash - dt);
    const fast = b.phase === 2, floorY = 20 * T, W = room.w * T, fall = g => { b.vy = Math.min(1100, b.vy + g * dt); if (moveY(b, b.vy * dt, false) === 'down') { b.vy = 0; return true; } return false; };
    if (b.state === 'dead') { dyingFall(b, dt); if (dyingStep(b, dt)) { hart = null; if (!echo) startEnding(); } return; }
    if (b.rage > 0) { rageStep(b, dt); fall(GRAV); return; }
    const dx = cx(P) - cx(b), toP = Math.sign(dx) || 1;
    b.t -= dt;
    switch (b.state) {
      case 'sleep': if (P.x > 7 * T) awaken(b, 'hart'); break;
      case 'wake': if (comeStep(b, dt)) { b.state = 'idle'; b.t = 0.5; } break;
      case 'idle':
        b.face = toP; b.vx = Math.abs(dx) < 110 ? -toP * 80 : Math.abs(dx) > 300 ? toP * 90 : 0; moveX(b, b.vx * dt);
        if (b.t <= 0) {
          const pick = nextMove(b, 'hart'); b.vx = 0; b.shade = 0;
          if (pick === 'thorn') { b.state = 'tele_thorn'; b.t = TL(1.6); setTide('thorn', TL(1.6), fast ? 4 : 3.4); snd('ice', cx(b)); snd('star', cx(b)); }
          else if (pick === 'eclipse') { b.state = 'tele_eclipse'; b.t = b.full = TL(1.7); b.again = fast; b.clean = true; snd('toll', cx(b)); }
          else if (pick === 'blink') { b.state = 'blink'; b.t = 0.55; snd('release', cx(b), 0.5); burst(cx(b), cy(b), 40, '#e6ebff', 260, 0.7, 3, 0); }
          else { b.state = 'tele_' + pick; b.again = fast; b.t = TL({ charge: fast ? 0.5 : 0.6, stars: 0.55, leap: 0.45, beams: 0.6, crescent: 0.5, nova: 0.6, mirror: 0.6 }[pick]); if (pick === 'charge') snd('crunch', cx(b)); else snd('star', cx(b)); }
        }
        break;
      // 서리 가시밭: 사슴이 달빛으로 사라지고 온 바닥에 가시가 돋음. 별 고리를 옮겨 다니며 버티기
      case 'tele_thorn': if (b.t <= 0) { b.state = 'thorn'; snd('release', cx(b)); burst(cx(b), cy(b), 40, '#e6ebff', 260, 0.7, 3, 0); } break;
      case 'thorn': if (!tide) {
        endBig(); b.x = W / 2 - b.w / 2; b.y = floorY - b.h; b.face = toP; b.state = 'recover'; b.t = fast ? 1.8 : 2.2; snd('star', cx(b)); burst(cx(b), cy(b), 30, '#e6ebff', 220, 0.6, 3, 0);
        if (Math.abs(cx(P) - W / 2) < 60) P.inv = Math.max(P.inv, 0.7);
      } break;
      // 월식: 하늘이 먹히고, 조여 오는 고리가 몸에 닿는 순간 온 방이 번쩍임. 그때 그림자가 되어 있으면 지나감
      case 'tele_eclipse': sky = Math.min(1, sky + dt * 2.2); if (b.t <= 0) {
        const ok = P.shadeT > 0 || (has('0') && P.dashT > 0); if (!ok) { hurt(1, null); b.clean = false; } flash = 1; shake = 12; SND.boom(); snd('release', cx(P)); burst(cx(P), cy(P), ok ? 40 : 16, ok ? '#c9b4ff' : '#ffffff', 340, 0.8, 3, 0); if (ok) addGauge(GAUGE_HIT);
        if (b.again) { b.again = false; b.t = b.full = 2; snd('toll', cx(b), 0.7); } else { b.state = 'recover'; b.t = b.clean ? 2.4 : 0.9; endBig(); }
      } break;
      case 'tele_charge': if (b.t <= 0) { b.state = 'charge'; b.vx = b.face * (fast ? 640 : 540); snd('swoop', cx(b)); } break;
      case 'charge':
        if (Math.random() < 0.6) parts.push({ x: cx(b) - b.face * 26, y: b.y + b.h - Math.random() * 30, vx: -b.vx * 0.15, vy: -30, life: 0.5, max: 0.5, color: '#dfe6ff', size: 3, g: 0 });
        if (moveX(b, b.vx * dt)) {
          b.vx = 0; shake = 7; SND.boom(); burst(cx(b) + b.face * 40, cy(b), 18, '#dfe6ff', 240, 0.6, 3);
          if (b.again) { b.again = false; b.face = -b.face; b.state = 'tele_charge'; b.t = TL(0.5); } else { b.state = 'recover'; b.t = fast ? 0.75 : 1.05; }
        }
        break;
      case 'tele_stars': if (b.t <= 0) {
        // 방 전체에 고르게 떨어지되, 줄 사이에는 늘 몸이 들어갈 틈이 있음
        const n = fast ? 8 : 6, gap = (W - 3 * T) / n, off = Math.random() * gap; for (let i = 0; i < n; i++) projs.push({ x: 1.5 * T + off + i * gap - 9, y: 2.3 * T, w: 18, h: 18, vx: 0, vy: 260, g: 520, life: 4, delay: TL(0.6) + ((i * 5) % n) * 0.09, kind: 'star', color: fast ? '#ffc0dc' : '#ffe9a8' });
        b.state = 'recover'; b.t = fast ? 1.0 : 1.4;
      } break;
      case 'tele_leap': if (b.t <= 0) { b.state = 'leap'; b.vy = -860; b.vx = Math.max(-460, Math.min(460, dx / 1.0)); snd('djump', cx(b)); } break;
      case 'leap': moveX(b, b.vx * dt); break;
      case 'land': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.35 : 0.7; } break;
      case 'tele_beams': if (b.t <= 0) {
        // 달빛 기둥: 한 줄이 꺼지면 그 사이로 다음 줄 → 옆 칸으로 옮겨 서야 함
        for (const k of [0, 1]) for (let x = (3 + k * 3) * T; x < W - 1.5 * T; x += 6 * T) addCol(x, { kind: 'moon', w: 46, h: 18 * T, t: -k * 0.75, warn: TL(0.65), live: 0.4 });
        b.state = 'recover'; b.t = 1.9;
      } break;
      case 'tele_crescent': if (b.t <= 0) {   // 초승달: 던진 달이 돌아옴. 낮은 것은 뛰어넘고 높은 것은 그대로 서기 → 돌아올 때 한 번 더
        for (const [i, up] of fast ? [[0, 20], [1, 66], [2, 20]] : [[0, 20], [1, 66]]) projs.push({ x: cx(b) + b.face * 20 - 15, y: floorY - up - 9, w: 30, h: 18, vx: b.face * 620, ax: -b.face * 620, vy: 0, g: 0, life: 2.7, delay: i * 0.42, kind: 'crescent', color: fast ? '#ffc0dc' : '#e6ebff' });
        snd('swoop', cx(b)); b.state = 'recover'; b.t = fast ? 1.5 : 1.8;
      } break;
      case 'tele_nova': if (b.t <= 0) {       // 별 터뜨리기: 두 겹의 고리. 둘째 고리는 첫째의 틈으로 옴
        for (const k of [0, 1]) for (let i = 0; i < 9; i++) { const a = -Math.PI + (i + (k ? 0.5 : 0)) / 9 * Math.PI + 0.06; projs.push({ x: cx(b) - 8, y: b.y + 14, w: 16, h: 16, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235, g: 90, life: 4, delay: k * 0.6, kind: 'star', color: '#ffc0dc' }); }
        shake = 8; snd('release', cx(b), 0.6); b.state = 'recover'; b.t = 1.3;
      } break;
      case 'tele_mirror': if (b.t <= 0) { b.state = 'blink'; b.shade = 3; b.t = 0.35; snd('release', cx(b)); burst(cx(b), cy(b), 50, '#e6ebff', 300, 0.8, 3, 0); } break;
      case 'blink': if (b.t <= 0 && b.shade > 0) {   // 월식 분신: 그림자 사슴 셋이 양쪽에서 번갈아 달려온 뒤 진짜가 나타남
        const side = b.shade % 2 ? 1 : -1; b.shade--; b.t = b.shade ? 0.85 : 1.15; const x = side > 0 ? W - 2.4 * T : 2.4 * T; snd('star', x); burst(x, floorY - 30, 20, '#ff9ac8', 200, 0.6, 3, 0);
        waves.push({ x: x - 21, y: floorY - 44, w: 42, h: 44, vx: -side * 12, top: 600, rise: 0.5, life: 5, kind: 'ghost', color: '#ff9ac8' });
      } else if (b.t <= 0) {
        const side = cx(P) < W / 2 ? 1 : -1; b.x = Math.max(1.2 * T, Math.min(W - 1.2 * T - b.w, cx(P) + side * 250 - b.w / 2)); b.y = floorY - b.h; b.face = -side; b.again = false;
        b.state = 'tele_charge'; b.t = TL(0.55); snd('star', cx(b)); burst(cx(b), cy(b), 30, '#ffc0dc', 220, 0.6, 3, 0);
      } break;
      case 'recover': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.35 : 0.65; } break;
    }
    if (b.state !== 'tele_eclipse') sky = Math.max(0, sky - dt * 2.5); flash = Math.max(0, flash - dt * 2.6);
    if (!hartGone(b) && fall(b.state === 'leap' ? 1700 : GRAV) && b.state === 'leap') {
      b.state = 'land'; b.t = fast ? 0.5 : 0.7; b.vx = 0; shake = 10; SND.boom(); snd('ice', cx(b));
      for (const d of [-1, 1]) waves.push({ x: cx(b) + d * 20 - 13, y: floorY - 28, w: 26, h: 28, vx: d * (fast ? 390 : 330), life: 3, kind: 'frost', color: '#cfdcff' });
    }
    if (!['sleep', 'wake', 'blink', 'thorn'].includes(b.state) && P.hazardT <= 0 && overlap(P, { x: b.x + 6, y: b.y + 8, w: b.w - 12, h: b.h - 8 })) hurt(b.state === 'charge' ? GR.heavy() : 1, cx(b));
  }

  // ───────────── 아이템/결정/휴식처 ─────────────
  const ITEM_INFO = {
    get D() { return ['바람의 날개', `[${btn('dash')}] 대시 — 공중에서도 한 번`]; },
    get W() { return ['이끼 발톱', `벽에 붙은 채로 [${btn('jump')}] — 벽 점프`]; },
    H: ['생명 그릇', '최대 체력 +1'],
    get U() { return ['포자 날개', `공중에서 [${btn('jump')}] 한 번 더 — 이단 점프`]; },
    get e() { return ['불씨 던지기', `[${btn('skill')}] 불씨를 던져 태우고 켜기 — [${btn('up')}] 누른 채 던지면 위로`]; },
    get l() { return ['갓 활공', `공중에서 [${btn('jump')}] 한 번 더 누르고 있기 — 천천히 내려앉고, 열기를 타고 오르기`]; },
    get y() { return ['별 덩굴', `별 고리가 빛날 때 [${btn('skill')}] — 고리로 날아가기`]; },
    get s() { return ['달그림자', `[${btn('shade')}] 빛과 그림자 뒤집기 — 잠깐 동안은 맞지 않음`]; },
    '*': ['포자 심지', '불씨 피해 +1, 달그림자를 더 자주'],
  };
  const SKILL_OF = { e: 'ember', l: 'glide', y: 'vine', s: 'shade' };
  // 기술을 얻는 순간 열리는 문 (r.gates의 skill): 얻기 전에는 그 길로 빠지지 않게 막아 둠
  function openSkillGates(k) {
    for (const g of room.gates || []) if (g.skill === k && !S.got[`${room.id}:gate:${g.g}`]) { S.got[`${room.id}:gate:${g.g}`] = true; shake = Math.max(shake, 5); snd('gate', g.x0 * T); for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) { grid[y][x] = '.'; burst(x * T + 12, y * T + 12, 6, '#c9a08a', 160, 0.7, 3); } }
  }
  function updateItems(dt) {
    for (const it of items) {
      it.t += dt;
      if (!overlap(P, it) || GR.blocked(it)) continue;
      it.taken = true; S.got[it.key] = true; snd('DWUelys*'.includes(it.type) ? 'ability' : 'item'); freeze = 0.15;
      burst(cx(it), cy(it), 30, '#fff3b0', 300, 0.8, 3);
      if (GR.take(it)) { /* 모은 것 (growth.js) */ }
      else if (it.type === 'D') { S.dash = true; showPopup(...ITEM_INFO.D); openSkillGates('dash'); }
      else if (it.type === 'W') { S.claw = true; showPopup(...ITEM_INFO.W); }
      else if (it.type === 'H') { S.maxHp++; P.hp = S.maxHp; showPopup(...ITEM_INFO.H); }
      else if (it.type === 'U') { S.djump = true; showPopup(...ITEM_INFO.U); }
      else if (SKILL_OF[it.type]) { S[SKILL_OF[it.type]] = true; showPopup(...ITEM_INFO[it.type]); popup.t = 5; }
      else if (it.type === '*') { S.wick++; showPopup(...ITEM_INFO['*']); }
      else if (it.type === 'G') { S.shards += 60; showPopup('결정 더미', '포자 결정 60개'); }
      else if (it.type === 'o') { S.loops++; showPopup('매듭 고리', '문양 슬롯이 한 칸 늘었다'); }
      else { S.owned.push(it.type); if (it.type === '5' && room.gate) setGate(false); const s = WD.sigils[it.type]; showPopup('문양: ' + s.name, s.desc + ' · 휴식처에서 장착'); }
      saveGame();
    }
    items = items.filter(i => !i.taken);

    for (const s of shardDrops) {
      s.t += dt;
      const dx = cx(P) - cx(s), dy = cy(P) - cy(s), d = Math.hypot(dx, dy);
      if (has('2') && d < 150 && s.t > 0.3) { s.vx = dx / d * 420; s.vy = dy / d * 420; s.x += s.vx * dt; s.y += s.vy * dt; }
      else {
        s.vy = Math.min(600, s.vy + 900 * dt); s.vx *= 0.99;
        if (moveX(s, s.vx * dt)) s.vx *= -0.5;
        if (moveY(s, s.vy * dt) === 'down') { s.vy *= -0.35; s.vx *= 0.8; if (Math.abs(s.vy) < 40) s.vy = 0; }
      }
      if (s.t > 0.25 && overlap(P, { x: s.x - 6, y: s.y - 6, w: s.w + 12, h: s.h + 12 })) { s.got = true; S.shards++; SND.shard(); }
    }
    shardDrops = shardDrops.filter(s => !s.got && s.y < room.h * T + 40);

    if (S.lost && S.lost.room === room.id && !P.dead) {
      if (overlap(P, { x: S.lost.x - 6, y: S.lost.y - 4, w: 28, h: 36 })) {
        S.shards += S.lost.amount; showPopup('결정 회수', `포자 결정 ${S.lost.amount}개를 되찾았다`);
        burst(S.lost.x + 8, S.lost.y + 15, 30, '#9fd8ff', 260, 0.8, 3); S.lost = null; SND.item(); saveGame();
      }
    }
  }
  function nearBench() {
    if (!P.onGround) return null;
    return benches.find(b => Math.abs(cx(P) - (b.x + b.w / 2)) < 30) || null;
  }
  function sitBench(b) {
    P.hp = S.maxHp; P.vx = 0;
    S.bench = { room: room.id, x: b.tx, y: b.ty }; S.rests[room.id] = true;
    spawnEnemies();
    saveGame(); snd('rest');
    mode = 'bench'; menuIdx = 0;
  }
  function benchMenu() {
    const list = S.owned.slice().sort((a, b) => (+a || 10) - (+b || 10) || (a < b ? -1 : 1)).map(id => ({ kind: 'sigil', id }));
    if (S.nail < 1) list.push({ kind: 'nail' });
    if (threadOpen() && Object.keys(S.rests).length > 1) list.push({ kind: 'thread' });
    list.push({ kind: 'leave' });
    return list;
  }

  // ───────────── 방 이동 ─────────────
  function checkExits() {
    if (P.dead || P.hazardT > 0) return;
    let d = null;
    if (cx(P) < 0) d = 'left';
    else if (cx(P) > room.w * T) d = 'right';
    else if (P.y < 0) d = 'up';
    else if (P.y > room.h * T) d = 'down';
    if (!d) return;
    const link = room.links[d];
    if (!link) {
      if (d === 'down') { P.hp = Math.min(P.hp, 1); hurt(1, null, true); }
      else { P.x = Math.max(0, Math.min(room.w * T - P.w, P.x)); P.y = Math.max(0, P.y); }
      return;
    }
    const vy = P.vy, vx = P.vx;
    startTransition(() => {
      loadRoom(link.to, { mark: link.at });
      if (d === 'down') P.vy = vy;
      else if (d === 'up') { P.vy = 0; if (link.burst) for (let x = 0; x < room.w; x++) if (grid[room.h - 1][x] === 'X') breakWall(x, room.h - 1); }   // 아래에서 금 간 바닥을 뚫고 올라옴
      else { P.vx = vx; P.vy = Math.min(vy, 0); }
      saveGame();
    });
  }

  // ───────────── 카메라 ─────────────
  function camTarget() {
    const rw = room.w * T, rh = room.h * T;
    let x = cx(P) - VW / 2 + cam.look, y = cy(P) - VH / 2 - 20 + cam.lookY;
    { const v = WB.roads.view(); if (v != null) x = v; }
    x = rw <= VW ? (rw - VW) / 2 : Math.max(0, Math.min(rw - VW, x));
    y = rh <= VH ? (rh - VH) / 2 : Math.max(0, Math.min(rh - VH, y));
    return { x, y };
  }
  function snapCamera() { const t = camTarget(); cam.x = t.x; cam.y = t.y; }
  function updateCamera(dt) {
    // 바라보는 쪽 앞보기 + 가만히 ↑/↓ 누르면 위·아래 둘러보기 + 빠르게 떨어지면 아래를 미리 보여줌
    cam.look += (P.face * TUNE.camLook - cam.look) * Math.min(1, dt * 2.5);
    const idle = P.onGround && Math.abs(P.vx) < 5 && P.atkT <= 0;
    const lookDir = idle ? (held.down ? 1 : held.up ? -1 : 0) : 0;
    P.lookT = lookDir ? P.lookT + dt : 0;
    let ly = P.lookT > 0.35 ? lookDir * 140 : 0;
    if (P.vy > 500) ly = Math.min(120, (P.vy - 500) * 0.4);
    cam.lookY += (ly - cam.lookY) * Math.min(1, dt * 4);
    const t = camTarget(), k = 1 - Math.exp(-8 * dt);
    cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k;
  }

  // ───────────── 메인 업데이트 ─────────────
  function updateParticles(dt) {
    for (const q of parts) {
      q.life -= dt;
      if (q.to) { q.x += (cx(q.to) - q.x) * 6 * dt; q.y += (cy(q.to) - q.y) * 6 * dt; }
      else { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    }
    parts = parts.filter(q => q.life > 0);
    if (parts.length > 600) parts.splice(0, parts.length - 600);
  }
  function step(dt) {
    if (transition) {
      transition.t += dt;
      if (transition.phase === 'out' && transition.t >= 0.16) { transition.cb(); transition.phase = 'in'; transition.t = 0; }
      else if (transition.phase === 'in' && transition.t >= 0.2) transition = null;
      return;
    }
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    if (popup) { popup.t -= dt; if (popup.t <= 0) popup = null; }
    shake = Math.max(0, shake - dt * 30);
    hurtFlash = Math.max(0, hurtFlash - dt);
    ST.step(dt);   // 이야기: 대화·기억·자막·뒷이야기 (story.js)
    if (mode === 'ending') { endT += dt; return; }
    if (mode !== 'play') return;
    if (freeze > 0) { freeze -= dt; return; }
    if (slowT > 0) { slowT -= dt; dt *= 0.3; }
    S.time += dt;
    if (P.dead) {
      deathT -= dt; updateParticles(dt);
      if (deathT <= 0) startTransition(echo ? wakeFromEcho : respawnAtBench);
      return;
    }
    if (echo && !bossList().some(Boolean)) echo = null;
    if (S.endPending && !hart) { startEnding(); return; }   // 최종 보스를 이겼는데 엔딩을 못 본 채 방을 나갔거나 껐다 켠 경우
    updatePlayer(dt);
    WB.update(dt); GR.step(dt);
    updateScarf(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateWarden(dt);
    updateOwl(dt);
    updateKeeper(dt);
    updateCrab(dt);
    updateHart(dt);
    MB.update(dt);
    paceBosses(); updateTide(dt); updateBig(dt);
    offWall(dt);
    updateBubbles(dt);
    updateWind(dt);
    updateHazards(dt);
    updateEvents(dt);
    if (bell) { bell.swing = Math.max(0, bell.swing - dt * 0.5); }
    updateCrumbles(dt);
    updateProjectiles(dt);
    updateSkills(dt); updateHum(dt);
    for (const b of bouncers) b.squash = Math.max(0, b.squash - dt);
    updateItems(dt);
    updateParticles(dt);
    checkExits();
    updateCamera(dt);
  }

  // 한 프레임마다 처리하는 메뉴 입력
  function handleMenus() {
    if (PF.tick()) return;
    if (transition) return;
    if (ST.menu()) return;
    if (GR.menu()) return;
    if (mode === 'title') {
      if (consume('tune')) toggleTune();
      const opts = PF.titleItems();
      if (consume('up')) { titleIdx = (titleIdx + opts.length - 1) % opts.length; snd('tick'); }
      if (consume('down')) { titleIdx = (titleIdx + 1) % opts.length; snd('tick'); }
      titleIdx = Math.min(titleIdx, opts.length - 1);
      { const o = opts[titleIdx]; if (o.side) { if (consume('left')) o.side(-1); if (consume('right')) o.side(1); } }
      if (consume('jump') || consume('confirm')) titleStart(titleIdx);
      return;
    }
    if (consume('tune')) toggleTune();
    if (mode === 'play') {
      if (consume('pause')) { mode = 'pause'; pauseIdx = 0; return; }
      if (consume('map')) { mode = 'map'; snd('map'); return; }
      if (pressed.up && !transition && !P.dead && WB.use()) { pressed.up = false; return; }
      if (!P.dead && P.hazardT <= 0 && pressed.up) {
        const b = nearBench();
        if (b) { pressed.up = false; sitBench(b); } else if (!transition) { const e = nearEcho(); if (e) { pressed.up = false; startEcho(e); } }
      }
      return;
    }
    if (mode === 'map') {
      if (consume('map') || consume('pause') || consume('attack')) { mode = 'play'; mapView.open = false; snd('map'); }
      if (consume('jump') || consume('confirm')) mapZoom(1.5);
      if (consume('dash')) mapZoom(1 / 1.5);
      if (consume('skill')) mapTab();
      return;
    }
    if (mode === 'pause') {
      if (consume('up')) { pauseIdx = (pauseIdx + PAUSE_OPTS.length - 1) % PAUSE_OPTS.length; snd('tick'); }
      if (consume('down')) { pauseIdx = (pauseIdx + 1) % PAUSE_OPTS.length; snd('tick'); }
      if (consume('pause')) mode = 'play';
      else if (consume('confirm') || consume('jump')) pauseAct(PAUSE_OPTS[pauseIdx][0]);
      else if (consume('map')) pauseAct('map');
      return;
    }
    if (mode === 'thread') { threadMenu(); return; }
    if (mode === 'bench') {
      const list = benchMenu();
      if (consume('up')) { menuIdx = (menuIdx + list.length - 1) % list.length; snd('tick'); }
      if (consume('down')) { menuIdx = (menuIdx + 1) % list.length; snd('tick'); }
      const nS = S.owned.length, per = benchPer();   // 문양이 두 줄이면 ←→로 옆 줄
      if (consume('right')) { if (menuIdx < nS && menuIdx + per < nS) menuIdx += per; else if (menuIdx >= nS && menuIdx < list.length - 1) menuIdx++; snd('tick'); }
      if (consume('left')) { if (menuIdx < nS && menuIdx >= per) menuIdx -= per; else if (menuIdx > nS) menuIdx--; snd('tick'); }
      if (consume('attack') || consume('pause')) { mode = 'play'; saveGame(); return; }
      if (consume('jump') || consume('confirm')) {
        benchAct(menuIdx);
      }
      return;
    }
    if (mode === 'ending') updateEnding();
  }

  // ───────────── 그리기 ─────────────
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const FONT = '"Gowun Dodum", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const DISPLAY = '"Song Myung", "Gowun Dodum", "Noto Serif KR", "AppleMyungjo", "Batang", serif';
  if (document.fonts) for (const f of ['48px "Song Myung"', '16px "Gowun Dodum"', 'bold 16px "Gowun Dodum"']) document.fonts.load(f).catch(() => {});
  const bgSpores = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.6, s: Math.random() * 2 + 1, p: Math.random() * 6 }));

  // ───────────── 흔들리는 풀 ─────────────
  // 늘 부는 산들바람 + 바람 구역 + 지나가는 몸·충격파에 눌렸다가 용수철처럼 되돌아옴. 보기용이라 판정과 무관
  const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let plantAir = 0;
  function drawPlants() {
    if (!art.sprites) return;
    const { w: PW, h: PH, base: PB } = window.ART.PLANT, dt = Math.min(rdt, 1 / 30), CUT = 9, t = lastRT;
    const mv = []; const add = (o, k) => { if (o) mv.push([cx(o), o.y + o.h, o.w / 2 + 11, Math.max(-1, Math.min(1, (o.vx || 0) / 260)) * k, k]); };
    if (!P.dead) add(P, 1); for (const e of enemies) if (!e.dead && !ghost(e)) add(e, 0.7);
    for (const o of [boss, warden, crab, hart, ...MB.list()]) if (o && o.state !== 'under') add(o, 1.2); for (const q of waves) if (q.vx) add(q, 1);
    const thud = P.onGround && plantAir > 330 ? Math.min(1, plantAir / 700) : 0; plantAir = P.onGround ? 0 : Math.max(0, P.vy);   // 높은 데서 내려앉으면 둘레의 풀이 바깥으로 확 눕음
    for (const p of art.plants) {
      if (p.x < cam.x - 40 || p.x > cam.x + VW + 40 || p.y < cam.y - 20 || p.y > cam.y + VH + 40) continue;
      let to = 0; const wd = windAt(p.x, p.y - 8);
      if (wd) to += Math.max(-0.62, Math.min(0.62, wd.fx / 260)) * (0.85 + Math.sin(t * 9 + p.ph) * 0.15) + (wd.fy ? Math.sin(t * 13 + p.ph) * 0.3 : 0);
      for (const [x, y, r, vx, k] of mv) { const d = p.x - x, n = 1 - Math.abs(d) / r; if (n > 0 && Math.abs(y - p.y) < 14) to += (vx * 0.75 + (d < 0 ? -1 : 1) * 0.3 * k) * Math.min(1, n * 1.8); }
      if (thud && Math.abs(P.y + P.h - p.y) < 10) { const d = p.x - cx(P); if (Math.abs(d) < 64) p.v += Math.sign(d || 1) * 9 * thud * (1 - Math.abs(d) / 64); }
      const stiff = p.wet ? 34 : 150, damp = p.wet ? 5 : 8.5; p.v += ((Math.max(-1, Math.min(1, to)) - p.b) * stiff - p.v * damp) * dt; p.b = Math.max(-1.2, Math.min(1.2, p.b + p.v * dt));
      const air = CALM ? 0 : p.wet ? Math.sin(t * 0.9 + p.x * 0.03 + p.ph * 0.3) * 0.2 : Math.sin(t * 1.7 - p.x * 0.02 + p.ph * 0.25) * (0.06 + 0.09 * Math.max(0, Math.sin(t * 0.45 - p.x * 0.005))) + Math.sin(t * 3.9 + p.ph) * 0.018;
      const k = (p.b + air) * p.bend, lo = k * 0.6, hi = k * 1.25;   // 아래 토막은 덜, 위 토막은 더 기울여 휘어 보이게
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 1 - Math.min(0.3, Math.abs(k) * 0.24));
      ctx.save(); ctx.transform(1, 0, -lo, 1, 0, 0); ctx.drawImage(art.sprites, p.sx * RS, (p.sy + PB - CUT) * RS, PW * RS, (PH - PB + CUT) * RS, -PW / 2, -CUT, PW, PH - PB + CUT); ctx.restore();
      ctx.transform(1, 0, -hi, 1, (lo - hi) * CUT, 0); ctx.drawImage(art.sprites, p.sx * RS, p.sy * RS, PW * RS, (PB - CUT + 1.5) * RS, -PW / 2, -PB, PW, PB - CUT + 1.5);   // 이음매가 비치지 않게 조금 겹침
      ctx.restore();
    }
  }
  // 정적 지형은 방을 불러올 때 art.js가 한 장으로 그려 둠 → 화면에 보이는 부분만 잘라 붙임
  // 살아 있는 불꽃 한 송이 (바닥 가운데 x, y)
  function flameAt(x, y, w, h, t) {
    const s = Math.sin(t * 9) * w * 0.22, h1 = h * (0.92 + 0.08 * Math.sin(t * 13)), F = (k, c, o) => mass(poly([[x - w * k, y - h1 * 0.18 * k], [x - w * k * 1.1, y - h1 * 0.5 * k, x + s * k, y - h1 * k], [x + w * k * 1.2, y - h1 * 0.46 * k, x + w * k, y - h1 * 0.18 * k], [x + w * k * 0.7, y, x, y], [x - w * k * 0.7, y, x - w * k, y - h1 * 0.18 * k]]), c, x - w, y - h1, w * 2, h1, o);
    F(1, '#ff8a3c', { lw: 1.8, s: 2, light: 'rgba(255,220,140,0.6)', shade: 'rgba(190,30,40,0.34)' }); ctx.save(); ctx.globalAlpha *= 0.95; poly([[x - w * 0.5, y - h1 * 0.1], [x - w * 0.5, y - h1 * 0.34, x + s * 0.4, y - h1 * 0.6], [x + w * 0.56, y - h1 * 0.3, x + w * 0.5, y - h1 * 0.1], [x, y, x - w * 0.5, y - h1 * 0.1]])(); ctx.fillStyle = '#ffeaa0'; ctx.fill(); ctx.restore();
  }
  const SUN = '#ffd27a', MOON = '#b8a2ff';
  function drawSkillProps(time) {
    // 빛/그림자 발판과 벽: 켜진 쪽은 채워진 유리판, 꺼진 쪽은 점선만
    for (const f of room.flips || []) {
      const on = f.s === phase, x = f.x0 * T, y = f.y0 * T, w = (f.x1 - f.x0 + 1) * T, flat = f.y0 === f.y1, h = flat ? 10 : (f.y1 - f.y0 + 1) * T, c = f.s ? MOON : SUN, mx = x + w / 2; if (x + w < cam.x - 40 || x > cam.x + VW + 40 || (f.burn && !on)) continue;
      ctx.save();
      if (!on) { ctx.globalAlpha = 0.55; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -time * 8; ctx.strokeStyle = c; ctx.lineWidth = 1.7; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.setLineDash([]); }
      else {
        if (flat) { const g = ctx.createLinearGradient(0, y + 6, 0, y + 44); g.addColorStop(0, hexA(c, 0.34)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.fillRect(x + 6, y + 6, w - 12, 38); mass(poly([[x, y + 1], [mx, y - 1.6, x + w, y + 1], [x + w - 3, y + 8, x + w - 11, y + 9], [x + 11, y + 9], [x + 3, y + 8, x, y + 1]]), c, x, y - 1, w, 10, { lw: 1.8, s: 2.2, light: 'rgba(255,255,255,0.8)', shade: 'rgba(80,40,140,0.32)' }); }
        else { ctx.globalAlpha = 0.9; mass(poly([[x + 1, y], [x + w - 1, y], [x + w - 1, y + h], [x + 1, y + h]]), f.s ? window.ART.mix(c, '#3a2a66', 0.4) : window.ART.mix(c, '#e07f30', 0.45), x, y, w, h, { lw: 2, s: 3.4, light: hexA('#ffffff', 0.55) }); strokes(hexA('#ffffff', 0.34), 2, () => { for (let q = 14; q < h - 20; q += 46) { ctx.moveTo(x + 5, y + q + 16); ctx.lineTo(x + w - 5, y + q); } }); window.ART.daub(ctx, x + 1.5, y, w - 3, h); }
      }
      // 어느 쪽인지 보이는 표식: 해 / 초승달
      const marks = flat ? [y + 4] : [y + h * 0.3, y + h - 60]; ctx.globalAlpha = on ? 1 : 0.6;
      for (const q of marks) { ctx.save(); ctx.translate(mx, q); if (f.s) mass(() => { ctx.beginPath(); ctx.arc(0, 0, 5.4, 0.7, 5.6); ctx.quadraticCurveTo(-3, 0, 4.13, 3.48); ctx.closePath(); }, '#efe6ff', -6, -6, 12, 12, { lw: 1.4, s: 0.9 }); else { strokes(INK, 3.4, () => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); ctx.lineTo(Math.cos(a) * 7.6, Math.sin(a) * 7.6); } }); strokes('#fff3c4', 1.6, () => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); ctx.lineTo(Math.cos(a) * 7.6, Math.sin(a) * 7.6); } }); mass(ell(0, 0, 3.8, 3.8), '#fff3c4', -4, -4, 8, 8, { lw: 1.4, s: 0.9 }); } ctx.restore(); }
      ctx.restore();
    }
    // 화로: 돌 대접. 켜지면 불꽃, 금세 식는 화로는 남은 시간만큼 불이 작아짐
    for (const b of braz) {
      const x = b.x * T + 12, y = (b.y + 1) * T, k = b.lit === Infinity ? 1 : b.lit > 0 ? 0.35 + 0.65 * b.lit / b.hold : 0;
      if (k) { ctx.save(); ctx.translate(x, y - 24); halo(46 + 10 * b.pop, '#ffb35a', 0.5 * k + 0.2); ctx.restore(); if (k < 1 && b.lit < 2.2 && Math.floor(time * 8) % 2) ctx.globalAlpha = 0.55; flameAt(x, y - 17, 9 * (0.6 + 0.4 * k), 30 * k * (1 + 0.3 * b.pop), time + b.x); ctx.globalAlpha = 1; }
      mass(poly([[x - 5, y - 9], [x + 5, y - 9], [x + 6, y - 3, x + 10, y], [x - 10, y], [x - 6, y - 3, x - 5, y - 9]]), '#8b7480', x - 10, y - 9, 20, 9, { lw: 1.7, s: 1.8 });
      mass(poly([[x - 14, y - 19], [x, y - 16.6, x + 14, y - 19], [x + 12, y - 8.6, x, y - 8], [x - 12, y - 8.6, x - 14, y - 19]]), '#a98c92', x - 14, y - 19, 28, 11, { lw: 1.8, s: 2.2 });
      ctx.fillStyle = k ? '#ffcf7a' : '#2c2028'; ell(x, y - 18.4, 11.4, 2.4)(); ctx.fill(); if (!k) dots(hexA('#ff9a5a', 0.5 + 0.4 * Math.sin(time * 2 + b.x)), [[x - 3, y - 18.4, 1.3], [x + 4, y - 18.2, 1]]);
    }
    // 별 고리: 덩굴로 엮은 고리 안의 별. 겨눈 고리는 밝게 부풀고 쓸 키를 보여 줌
    const aim = mode === 'play' && ringTarget();
    for (const h of hooksNow()) {
      const x = h.x * T + 12, y = h.y * T + 12 + Math.sin(time * 1.8 + h.x) * 1.6, on = h === aim || (P.hook && P.hook.h === h), r = 13 + (on ? 1.6 + Math.sin(time * 9) * 0.8 : 0);
      ctx.save(); ctx.translate(x, y); halo(on ? 46 : 28, on ? '#ffe9a0' : '#b8ec8a', on ? 0.75 : 0.32); ctx.rotate(Math.sin(time * 0.8 + h.x) * 0.2);
      for (const [c, w] of [[INK, 7], ['#79a85a', 4.4]]) strokes(c, w, () => { ctx.moveTo(r, 0); ctx.arc(0, 0, r, 0, 7); }); strokes('rgba(236,255,200,0.7)', 1.2, () => ctx.arc(0, 0, r + 0.8, 3.4, 5.6));
      for (const a of [0.5, 2.4, 4.3]) at(Math.cos(a) * r, Math.sin(a) * r, a + 0.7, () => mass(blade(8, 2.8), '#a5d86a', 0, -3, 8, 6, { lw: 1.2, s: 1 }));
      mass(() => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 3.1 : 7; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }, on ? '#fff6c8' : '#ffdf8a', -7, -7, 14, 14, { lw: 1.5, s: 1.4 });
      ctx.restore();
      if (h === aim && ((S.rings || 0) < 8 || h.tide)) { ctx.save(); ctx.translate(x - 12, y - 34); keycap(0, 0, TOUCH ? '기술' : lab('skill')); ctx.restore(); }
    }
  }
  function drawVine(time) {   // 손에서 고리까지 뻗은 덩굴
    const h = P.hook; if (!h) return; const x0 = cx(P) + P.face * 6, y0 = P.y + 6, x1 = h.x, y1 = h.y - 6, L = Math.hypot(x1 - x0, y1 - y0) || 1, k = Math.min(1, h.t * 14), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    const Q = u => { const w = Math.sin(u * 9 + time * 30) * 5 * Math.sin(u * Math.PI) * Math.max(0, 1 - h.t * 3); return [x0 + (x1 - x0) * u + nx * w, y0 + (y1 - y0) * u + ny * w]; }, line = () => { for (let i = 0; i <= 14; i++) i ? ctx.lineTo(...Q(i / 14 * k)) : ctx.moveTo(...Q(0)); };
    strokes(INK, 5.6, line); strokes('#79b858', 3.2, line); strokes('rgba(240,255,200,0.7)', 1, line); for (let u = 0.15; u < k; u += 34 / L) { const [x, y] = Q(u); at(x, y, Math.atan2(y1 - y0, x1 - x0) + (Math.round(u * L / 34) % 2 ? 0.9 : -0.9), () => mass(blade(8, 2.7), '#a5d86a', 0, -3, 8, 6, { lw: 1.1, s: 1 })); }
  }
  function drawTiles() {
    // 해상도가 바뀌었거나 지형 질감이 늦게 도착했으면 방 그림을 다시 만듦
    if (art.RS !== RS || (!art.textured && window.ART.terrainReady())) art = window.ART.buildRoom(room, grid, RS);
    INK = art.ink; RIM = window.ART.rimOf(art.theme); window.ART.drawBack(ctx, art, cam); drawPlants();   // 뿌리는 땅 그림이 덮음
    window.ART.drawGround(ctx, art, cam);
    const th = art.theme;
    const x0 = Math.max(0, Math.floor(cam.x / T) - 1), x1 = Math.min(room.w - 1, Math.floor((cam.x + VW) / T) + 1);
    const y0 = Math.max(0, Math.floor(cam.y / T) - 1), y1 = Math.min(room.h - 1, Math.floor((cam.y + VH) / T) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = grid[y][x], px = x * T, py = y * T;
      if (t === '~') {
        const c = crumbles[x + ',' + y], j = c && c.t > 0 ? (Math.random() - 0.5) * 3 : 0;
        const col = window.ART.mix(th.edge, '#6a5f8c', 0.4), qx = px + j;
        // 맞물린 돌판: 옆 칸과 붙여 그려 한 장의 금 간 발판으로 읽히게 하고, 끝 칸만 둥글게 깎음
        const on = (q) => grid[y][q] === '~', L = on(x - 1) ? 0 : 2, R = on(x + 1) ? 0 : 2, h = (x * 7 + y * 3) % 5, d = 10 + h % 3;
        mass(poly([[qx + L, py + 1], [qx + T - R, py + 1], [qx + T - R * 1.6, py + 7, qx + T - R * 2, py + 10], [qx + 17 + h % 3, py + d + 1.5], [qx + 9 + h % 4, py + 10.6], [qx + 5, py + d + 1], [qx + L * 1.6, py + 10]]), col, qx, py, T, 13, { lw: 1.7, s: 1.6 });
        window.ART.daub(ctx, qx + L + 1, py + 1, T - R - L - 2, 8.5); strokes(hexA(th.edge, 0.95), 1.8, () => { ctx.moveTo(qx + L + 1, py + 1); ctx.lineTo(qx + T - R - 1, py + 1); });
        const m = qx + 7 + h * 2; strokes('rgba(12,8,24,0.7)', 1.1, () => { ctx.moveTo(m, py + 2); ctx.lineTo(m + 2.4, py + 5); ctx.lineTo(m + 0.6, py + 9); });
      } else if (t === 'b') {   // 마른 뿌리벽: 이어진 칸을 따라 뒤엉켜 내려옴
        const up = tileAt(x, y - 1) === 'b', dn = tileAt(x, y + 1) === 'b', h = (x * 13 + y * 7) % 5; ctx.fillStyle = 'rgba(14,8,10,0.86)'; ctx.fillRect(px, py, T, T);
        ctx.save(); ctx.beginPath(); ctx.rect(px - 5, py - (up ? 0 : 6), T + 10, T + (up ? 0 : 6) + (dn ? 0 : 3)); ctx.clip();
        for (const [k, w, c] of [[0, 5.4, '#7d5a48'], [2, 7, '#a87a58'], [1, 6, '#c39568']]) {
          const vx = q => px + 4 + k * 8 + Math.sin(q * 0.075 + k * 2.4 + x) * 5, line = o => { for (let q = py - 8; q <= py + T + 8; q += 4) q === py - 8 ? ctx.moveTo(vx(q) + o, q) : ctx.lineTo(vx(q) + o, q); };
          strokes(INK, w + 3, () => line(0)); strokes(c, w, () => line(0)); strokes('rgba(40,14,30,0.32)', w * 0.34, () => line(w * 0.28)); strokes('rgba(255,232,190,0.5)', 1.1, () => line(-w * 0.26));
        }
        strokes('rgba(60,30,24,0.8)', 1.1, () => { ctx.moveTo(px + 6 + h, py + 8); ctx.lineTo(px + 10 + h, py + 12); ctx.moveTo(px + 15, py + 15 + h); ctx.lineTo(px + 19, py + 13 + h); });
        if (h < 2) at(px + 12, py + 10, 0.6 + h * 1.8, () => mass(blade(12, 3.6), '#d9a45e', 0, -4, 12, 8, { lw: 1.2, s: 1 }));   // 바싹 마른 잎
        ctx.restore(); const f = burns.find(o => o.x === x && o.y === y); if (f && f.t > 0) { ctx.globalAlpha = Math.min(1, f.t * 6); flameAt(px + 12, py + T + 2, 13, 34, uiT + x + y * 0.7); ctx.globalAlpha = 1; }
      } else if (t === 'q' && room.gates.some(g => g.skill)) {   // 기술을 얻으면 열리는 바닥: 덩굴로 엮은 나무 널
        const top = grid[y - 1]?.[x] !== 'q', bx = top ? px + 1 : px + 3, bw = top ? T - 2 : T - 6;
        mass(poly([[bx, py + 1], [px + T / 2, py - 0.5, bx + bw, py + 1.4], [bx + bw + 0.8, py + T / 2, bx + bw, py + T - 2], [px + T / 2, py + T - 0.4, bx, py + T - 1.6], [bx - 0.8, py + T / 2, bx, py + 1]]), (x + y) % 2 ? '#8a7550' : '#7a6646', px, py, T, T, { lw: 1.6, s: 2 });
        strokes('rgba(52,38,22,0.55)', 1.1, () => { ctx.moveTo(px + 6, py + 5); ctx.quadraticCurveTo(px + 11, py + 11, px + 7, py + 19); ctx.moveTo(px + 16, py + 6); ctx.quadraticCurveTo(px + 14, py + 13, px + 17, py + 18); });
        if (top) strokes('#7fb58a', 2.2, () => { ctx.moveTo(px - 1, py + 6); ctx.quadraticCurveTo(px + T / 2, py + 12, px + T + 1, py + 6); });
      } else if (t === 'q') {   // 화로 문: 그을린 가마 벽돌, 틈에서 새는 붉은 빛
        mass(poly([[px + 1, py + 1], [px + T / 2, py, px + T - 1, py + 1], [px + T, py + T / 2, px + T - 1, py + T - 1], [px + T / 2, py + T, px + 1, py + T - 1], [px, py + T / 2, px + 1, py + 1]]), art.theme.brick ? art.theme.brick[(x + y) % 2] : (x + y) % 2 ? '#7e5350' : '#8d6058', px, py, T, T, { lw: 1.8, s: 2.2 });
        window.ART.daub(ctx, px + 1, py + 1, T - 2, T - 2); const gl = 0.45 + 0.3 * Math.sin(uiT * 2 + y * 0.6); strokes(`rgba(255,150,80,${gl})`, 1.6, () => { ctx.moveTo(px + 5, py + 8 + (x * 5 + y * 3) % 7); ctx.lineTo(px + 11, py + 12); ctx.lineTo(px + 18, py + 9 + (y * 5) % 6); });
      } else if (t === 'X') {
        const hp = xHp[x + ',' + y] || 0;
        window.ART.boulder(ctx, px, py, T, th, x * 3 + y, hp);
      } else if (t === 'G') {
        // 보스방을 닫는 가시덩굴: 이어진 칸을 따라 자람(문은 세로, 바닥 구멍은 가로). 물결은 방 좌표로 정해 옆 칸과 이어짐
        const flat = (grid[y][x - 1] === 'G' || grid[y][x + 1] === 'G') && grid[y - 1]?.[x] !== 'G' && grid[y + 1]?.[x] !== 'G', q0 = flat ? px : py;
        ctx.fillStyle = 'rgba(30,6,12,0.85)'; ctx.fillRect(px, py, T, T);
        const vx = (k, q) => 7 + k * 10 + Math.sin(q * 0.1 + k * 2.6) * 4;
        ctx.save(); if (flat) { ctx.translate(0, py + T); ctx.rotate(-Math.PI / 2); } else ctx.translate(px, 0);
        ctx.beginPath(); ctx.rect(-12, q0, T + 24, T); ctx.clip();
        for (const k of [0, 1]) {
          const thorns = [[q0 + 4 + k * 6, k ? 1 : -1], [q0 + 15 + k * 3, k ? -1 : 1]];
          for (const [q, d] of thorns) at(vx(k, q), q, d > 0 ? -0.45 : Math.PI + 0.45, () => mass(poly([[0, -3.6], [6, -2.6, 12, 0], [6, 1.6, 0, 3.4]]), '#ffd9b0', 0, -3.6, 12, 7.2, { lw: 1.3, s: 1.1 }));
          const vine = () => { for (let q = q0 - 4; q <= q0 + T + 4; q += 4) q === q0 - 4 ? ctx.moveTo(vx(k, q), q) : ctx.lineTo(vx(k, q), q); };
          strokes(INK, 9, vine); strokes(k ? '#a8424c' : '#8c3648', 6.2, vine); ctx.save(); ctx.translate(1.7, 0); strokes('rgba(44,8,40,0.34)', 2.4, vine); ctx.translate(-3.5, 0); strokes('rgba(255,206,180,0.55)', 1.1, vine); ctx.restore();
        }
        ctx.restore();
      }
    }
  }
  // 발밑 그림자
  function groundY(x, y) {
    const tx = Math.floor(x / T);
    for (let ty = Math.floor(y / T); ty < Math.floor(y / T) + 6; ty++) {
      const t = tileAt(tx, ty);
      if (SOLID[t] || t === '=' || t === '~' || t === 'm') return ty * T;
    }
    return null;
  }
  // 닿는 그림자: 넓고 옅은 것 + 발밑의 짙은 것. 떠오르면 작아지고 옅어짐
  function shadow(x, y, w) {
    const gy = groundY(x, y);
    if (gy == null) return;
    const d = Math.max(0, gy - y), a = Math.max(0, 0.35 - d / 300);
    if (a <= 0) return;
    const k = 1 - d / 400; ctx.fillStyle = hexA(INK, a * 1.15); ctx.beginPath(); ctx.ellipse(x + 2, gy + 1.6, w * 1.35 * k, 4, 0, 0, 7); ctx.fill();
    if (d < 40) { ctx.fillStyle = hexA(INK, 0.6 * (1 - d / 40)); ctx.beginPath(); ctx.ellipse(x + 0.6, gy + 0.8, w * 0.92, 2.2, 0, 0, 7); ctx.fill(); }
  }
  // 주인공: 버섯 갓 + 참나무 잎 판초 + 바람에 날리는 청록 목도리
  function updateScarf(dt) {
    const p = P, calm = p.onGround && Math.abs(p.vx) < 10, ax = p.x + 8 - p.face * 3 + pose.dx, ay = p.y + 15 + pose.dy;
    if (!p.scarf) p.scarf = Array.from({ length: 7 }, () => ({ x: ax, y: ay }));
    p.scarf[0].x = ax; p.scarf[0].y = ay;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1], q = p.scarf[i];
      const tx = prev.x + (p.wall ? p.face * 1.3 : -p.face * (calm ? 2.7 : 3.2)) - p.vx * 0.003 + Math.sin(p.anim * 7 + i) * 0.8;
      const ty = prev.y + (p.wall ? -1.8 : calm ? 1.9 : 1.2) - p.vy * 0.003 + Math.cos(p.anim * 6 + i) * 0.6;
      q.x += (tx - q.x) * Math.min(1, dt * 26); q.y += (ty - q.y) * Math.min(1, dt * 26);
      const lx = q.x - prev.x, ly = q.y - prev.y, l = Math.hypot(lx, ly); if (l > 5.4) { q.x = prev.x + lx / l * 5.4; q.y = prev.y + ly / l * 5.4; }
      if (p.onGround && !pose.dy) q.y = Math.min(q.y, p.y + p.h - 2);
    }
  }
  // ───────────── 캐릭터: 한 가지 그리기 규칙 ─────────────
  // 빛은 왼쪽 위에서. 모든 형태 = 바탕색 + 오른쪽 아래 그림자 면 + 왼쪽 위 빛 + 짙은 외곽선.
  // 외곽선은 새까만 색이 아니라 지금 방의 어두운 색(art.ink)이고, 면마다 그 면의 색이 섞인다. 그늘진 쪽(오른쪽 아래)이 굵고 빛 받는 쪽이 가늘다
  let INK = '#17110f', RIM = '#c8e6da', onSprite = false, heroInk = false;   // onSprite: 따로 그린 한 장 위라서 겉 테두리만 굵게 덧댈 수 있음
  const lineOf = base => window.ART.lineCol(base, INK);
  function outline(path, base, lw) {
    ctx.lineJoin = 'round'; if (!onSprite || lw < 1.25) { path(); ctx.strokeStyle = lineOf(base); ctx.lineWidth = lw * 0.86; ctx.stroke(); return; }
    ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.translate(0.4 * lightFlip, 0.55); path(); ctx.strokeStyle = heroInk ? '#0c0a12' : INK; ctx.lineWidth = lw * (heroInk ? 1.35 : 1.2); ctx.stroke();
    ctx.translate(-0.85 * lightFlip, -1.25); path(); ctx.strokeStyle = RIM; ctx.lineWidth = lw * 0.72; ctx.stroke(); ctx.restore();   // 왼쪽 위 바깥으로만 비치는 테두리 빛
    path(); ctx.strokeStyle = lineOf(base); ctx.lineWidth = lw * 0.62; ctx.stroke();
  }
  let lightFlip = 1;   // 좌우로 뒤집어 그리는 동안에도 빛은 왼쪽 위에서
  function form(path, base, bx, by, bw, bh, o = {}) {
    path(); ctx.fillStyle = base; ctx.fill();
    if (base !== '#fff') {
      ctx.save(); path(); ctx.clip();
      ctx.fillStyle = o.shade || 'rgba(12,6,24,0.34)';
      ctx.beginPath(); ctx.ellipse(bx + bw * (0.5 + 0.3 * lightFlip), by + bh * 1.0, bw * 0.78, bh * 0.62, 0, 0, 7); ctx.fill();
      ctx.fillStyle = o.light || 'rgba(255,248,225,0.3)';
      ctx.beginPath(); ctx.ellipse(bx + bw * (0.5 - 0.22 * lightFlip), by + bh * 0.1, bw * 0.42, bh * 0.3, -0.3 * lightFlip, 0, 7); ctx.fill();
      ctx.restore();
    }
    if (o.line !== false) outline(path, base, o.lw || 1.3);
  }
  const ell = (x, y, rx, ry, a = 0) => () => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, 7); };
  const dome = (x, y, rx, ry) => () => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0); ctx.closePath(); };
  function eyeDot(x, y, r, color, glow) {
    if (glow) { ctx.fillStyle = hexA(color, 0.3); ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, 7); ctx.fill(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // 잎칼: 덩굴 감은 손잡이 + 톱니 진 잎 칼날 + 잎맥 (+x 방향으로 뻗음). 벼린 칼은 잎맥과 날이 금빛
  function leafBlade(hx, hy, ang, len, gold = false, bend = 0) {   // bend: 휘두르는 힘에 잎끝이 뒤로 휨
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    const L = len, u = (L - 4) / 4, B = x => bend * Math.max(0, (x - 6) / (L - 6)) ** 2;
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(4, 0); ctx.stroke();
    ctx.strokeStyle = '#b98455'; ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(4, 0); ctx.stroke();
    const V = (...a) => a.map((v, i) => i % 2 ? v + B(a[i - 1]) : v), side = s => [V(4 + u * 0.5, 3.6 * s, 4 + u * 1.3, 3.7 * s), V(4 + u * 1.45, 3 * s), V(4 + u * 2, 3.7 * s, 4 + u * 2.5, 2.8 * s), V(4 + u * 2.65, 2.1 * s)];
    const p = side(-1), q = side(1);
    const leaf = () => { ctx.beginPath(); ctx.moveTo(3.5, 0);
      ctx.quadraticCurveTo(...p[0]); ctx.lineTo(...p[1]); ctx.quadraticCurveTo(...p[2]); ctx.lineTo(...p[3]); ctx.quadraticCurveTo(...V(4 + u * 3.3, -1.8, L, 0));
      ctx.quadraticCurveTo(...V(4 + u * 3.3, 1.8), ...q[3]); ctx.lineTo(q[2][2], q[2][3]); ctx.quadraticCurveTo(q[2][0], q[2][1], ...q[1]); ctx.lineTo(q[0][2], q[0][3]); ctx.quadraticCurveTo(q[0][0], q[0][1], 3.5, 0); ctx.closePath(); };
    mass(leaf, gold ? '#d6e86a' : '#a6e06e', 4, -4, L - 4, 8, { s: 1.5, light: 'rgba(250,255,220,0.75)', shade: 'rgba(16,80,60,0.36)', lw: 1.3 });
    ctx.strokeStyle = gold ? '#fff0a0' : 'rgba(240,255,215,0.9)'; ctx.lineWidth = gold ? 1.2 : 0.8; ctx.beginPath(); ctx.moveTo(4.5, 0); ctx.quadraticCurveTo(4 + u * 2, 0, L - 2, B(L - 2)); ctx.stroke();
    ctx.lineWidth = 0.55; ctx.beginPath(); for (const k of [0.8, 1.6, 2.4]) for (const s of [-1, 1]) { ctx.moveTo(4 + u * k, B(4 + u * k)); ctx.lineTo(4 + u * (k + 0.45), 1.9 * s + B(4 + u * k)); } ctx.stroke();
    mass(ell(4, 0, 1.4, 2.7), gold ? '#ffd05a' : '#6fa552', 2.6, -2.7, 2.8, 5.4, { lw: 1, s: 1 });
    ctx.restore();
  }
  // ───────────── 애니메이션 상태 (그리기 전용, 물리와 무관) ─────────────
  // 게임 상태(속도·땅·벽·대시·회복·피격·공격)에서 목표 자세를 정하고 부드럽게 따라간다.
  const pose = { flow: 0, flowV: 0, bend: 0, lean: 0, crouch: 0, capLift: 0, idleT: 0, turn: 1, capA: 0, capV: 0, swing: null, alt: 1, dx: 0, dy: 0, cut: 0, held: 0 };
  const ghosts = [], healMotes = [];
  let rdt = 1 / 60, lastRT = 0;
  const lerp = (a, b, k) => a + (b - a) * Math.min(1, k);
  function updatePose(p) {
    const dt = rdt, f = p.face;
    const moving = p.onGround && Math.abs(p.vx) > 10, air = !p.onGround && !p.wall, atk = p.atkT > 0;
    const hurt = p.knockT > 0 || hurtFlash > 0.22;
    let lean = 0, crouch = 0, cap = 0;
    if (p.dashT > 0) lean = 0.3 * f;
    else if (hurt) { lean = -0.32 * f; cap = 2; }
    else if (p.healT > 0) crouch = 3.4;
    else if (atk) { lean = p.atkDir === 'side' ? 0.17 * f : p.atkDir === 'up' ? -0.1 * f : 0; crouch = p.atkDir === 'side' && p.onGround ? 1 : 0; }
    else if (p.wall) lean = -0.2 * p.wall;
    else if (air) { lean = Math.max(-0.16, Math.min(0.16, p.vx / 1500)); cap = p.vy > 140 ? 2.4 : 0; }
    else if (moving) lean = 0.25 * Math.sign(p.vx) + Math.sin(p.anim * 36) * 0.035 * f;   // 앞으로 쏟아지듯 달림
    pose.lean = lerp(pose.lean, lean, dt * 18); pose.crouch = lerp(pose.crouch, crouch, dt * 14); pose.capLift = lerp(pose.capLift, cap, dt * 10);
    // 돌아설 때 몸이 몇 프레임 동안 홱 돎 (공격은 즉시)
    if (pose.turn * f < 0 && !pose.swap) pose.capV -= 5.5 * f; pose.swap = pose.turn * f < 0; pose.turn = atk || p.dashT > 0 ? f : lerp(pose.turn, f, dt * 15);   // 돌아서면 갓이 한 박자 늦게 따라 돎
    // 갓은 몸보다 한 박자 늦게 따라오는 용수철
    const want = Math.max(-0.3, Math.min(0.3, -p.vx * 0.0009)) + (moving ? Math.sin(p.anim * 36 - 1.1) * 0.13 * f : 0) + (air ? Math.max(-0.1, Math.min(0.1, p.vy * 0.0002)) * -f : 0);
    pose.capV += ((want - pose.capA) * 260 - pose.capV * 17) * Math.min(dt, 0.03); pose.capA = Math.max(-0.46, Math.min(0.46, pose.capA + pose.capV * Math.min(dt, 0.03)));
    if (p.swingHits !== pose.swing) { pose.swing = p.swingHits; pose.alt = -pose.alt; pose.cut = 0; }   // 연속 베기: 내려 베고 올려 벰
    // 맞아서 멈춘 동안: 칼이 끝까지 지나간 가장 큰 그림을 보여 줌 (판정·시간은 그대로)
    if (atk && freeze > 0 && p.swingHits && p.swingHits.size) { pose.cut = 0.9; pose.held = 1; } else pose.held = Math.max(0, pose.held - dt * 9);
    // 천은 속도를 한 박자 늦게 따라와, 멈추거나 돌아서면 앞으로 한 번 쓸렸다가 가라앉음. 잎칼 끝은 휘두르는 반대쪽으로 휨
    { const h = Math.min(dt, 0.03); pose.flowV += ((-p.vx * 0.012 - pose.flow) * 150 - pose.flowV * 11) * h; pose.flow = Math.max(-5, Math.min(5, pose.flow + pose.flowV * h)); const e = atk ? Math.max(0, 1 - (1 - p.atkT / ATK_LIFE) / 0.6) : 0; pose.bend = lerp(pose.bend, atk ? -8 * e * pose.alt : Math.sin(lastRT * (moving ? 11 : 2.2)) * (moving ? 1.1 : 0.4) - Math.max(-2, Math.min(3, p.vy * 0.004)), dt * 30); }
    flourishes(p, { moving, air, atk }, dt);
    const idle = p.onGround && !moving && !atk && p.healT <= 0 && p.dashT <= 0 && !hurt;
    pose.idleT = idle ? pose.idleT + dt : 0;
    // 대시 잔상
    if (p.dashT > 0 && (!ghosts.length || Math.abs(ghosts[ghosts.length - 1].x - p.x) > 9)) ghosts.push({ x: p.x, y: p.y, f, a: 0.36 });
    for (const g of ghosts) g.a -= dt * 2.6;
    while (ghosts.length && ghosts[0].a <= 0) ghosts.shift();
    // 회복 중 피어오르는 포자
    if (p.healT > 0 && Math.random() < 0.6) healMotes.push({ x: p.x + 8 + (Math.random() - 0.5) * 22, y: p.y + 28, vy: -26 - Math.random() * 30, a: 1, s: 1 + Math.random() * 1.4 });
    for (const m of healMotes) { m.y += m.vy * dt; m.a -= dt * 1.4; }
    while (healMotes.length && healMotes[0].a <= 0) healMotes.shift();
    // 휴식처: 의자 위로 옮겨 앉음 (그림만 옮기고 실제 위치는 그대로)
    const seat = mode === 'bench' && benches.find(b => Math.abs(cx(p) - (b.x + b.w / 2)) < 40), sit = !!seat;
    pose.dx = lerp(pose.dx, sit ? seat.x + 13 - cx(p) : 0, dt * 14); pose.dy = lerp(pose.dy, sit ? -10 : 0, dt * 14); if (!sit && Math.abs(pose.dy) < 0.3) pose.dx = pose.dy = 0;
    if (mode === 'bench') updateScarf(dt);
    return { moving, air, hurt, idle, atk, sit };
  }
  // ── 흩날림(그리기 전용): 달릴 때 뒤로 끌리는 잎·눈·불티, 뛰고 내려앉고 돌아설 때 이는 먼지, 벨 때 튀는 잎조각 ──
  const swingE = p => Math.max(pose.cut, 1 - (1 - Math.min(1, (1 - p.atkT / ATK_LIFE) / 0.55)) ** 2);   // 칼이 지나간 정도 0~1 (그림용)
  const wisps = [], fly = { air: 0, face: 1, step: 0, swing: null, dash: 0, wall: 0 };
  function wisp(kind, x, y, vx, vy, life, s) { if (wisps.length > (CALM ? 24 : 70)) wisps.shift(); wisps.push({ kind, x, y, vx, vy, t: 0, life, s, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 9, c: Math.random() < 0.5 }); }
  function flourishes(p, st, dt) {
    if (p.dead || mode !== 'play') { fly.air = 0; return; }
    const R = Math.random, gy = p.y + p.h, f = p.face, mid = p.x + p.w / 2, puff = (n, spread, v) => { for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; wisp('dust', mid + d * spread * R(), gy - 1 - R() * 3, d * v * (0.4 + R()), -8 - R() * 16, 0.32 + R() * 0.28, 5 + R() * 6); } };
    if (p.onGround && fly.air > 260) { const k = Math.min(1, fly.air / 760); puff(Math.round(3 + 7 * k), 9, 34 + 80 * k); for (let i = 0; i < 4 * k; i++) wisp('leaf', mid + (R() - 0.5) * 22, gy - 3, (R() - 0.5) * 130, -50 - R() * 80 * k, 0.7 + R() * 0.5, 1); }
    fly.air = p.onGround ? 0 : Math.max(0, p.vy);
    if (p.onGround && f !== fly.face && Math.abs(p.vx) > 40) puff(4, 5, 46); fly.face = f;
    const fast = p.dashT > 0, sp = Math.abs(p.vx); if ((st.moving && p.onGround) || fast) { fly.step -= dt * (fast ? 5 : sp / 200); if (fly.step <= 0) { fly.step = 0.13; wisp('leaf', mid - f * (6 + R() * 6), gy - 3 - R() * (fast ? 22 : 9), -p.vx * 0.12 - f * 18 * R(), -16 - R() * 34, 0.6 + R() * 0.5, 0.75 + R() * 0.5); if (!fast && R() < 0.7) wisp('dust', mid - f * 5, gy - 1, -f * (12 + R() * 18), -5 - R() * 8, 0.35, 3.4 + R() * 3); } }
    if (p.wall && p.vy > 40) { fly.wall -= dt; if (fly.wall <= 0) { fly.wall = 0.05; wisp('dust', p.wall > 0 ? p.x + p.w : p.x, gy - 6 - R() * 8, -p.wall * (8 + R() * 14), -14 * R(), 0.34, 3 + R() * 3); } }
    if (st.atk && p.swingHits !== fly.swing) { fly.swing = p.swingHits; const b = swingBox(), up = p.atkDir === 'up' ? -1 : p.atkDir === 'down' ? 1 : 0; for (let i = 0; i < 4; i++) wisp('leaf', b.x + b.w * (up ? R() : f > 0 ? 0.55 + R() * 0.45 : R() * 0.45), b.y + b.h * (up ? (up < 0 ? R() * 0.4 : 0.6 + R() * 0.4) : R()), up ? (R() - 0.5) * 90 : f * (50 + R() * 90), up ? up * 60 : (R() - 0.5) * 90, 0.35 + R() * 0.3, 0.8); }
  }
  const LITTER = { spark: ['#ffb35a', '#ff7a3c'], snow: ['#f4f7ff', '#c4d2ff'] };
  function drawWisps() {
    const dt = rdt, th = art.theme, kind = th.deco === 'crystal' ? 'snow' : art.themeKey === 'ember' ? 'spark' : 'leaf', cols = LITTER[kind] || [window.ART.mix(th.edge, th.hi, 0.35), window.ART.mix(th.hi, th.dk, 0.2)], dust = window.ART.glowSprite(window.ART.mix(th.hi, th.edge, 0.35));
    for (let i = wisps.length - 1; i >= 0; i--) {
      const w = wisps[i]; w.t += dt; if (w.t >= w.life) { wisps.splice(i, 1); continue; } const k = 1 - w.t / w.life, d = Math.exp(-dt * (w.kind === 'dust' ? 5 : 2.4)); w.vx *= d; w.vy = w.vy * d + (w.kind === 'dust' ? -6 : kind === 'spark' ? -40 : 46) * dt; w.x += (w.vx + (w.kind === 'dust' ? 0 : Math.sin(w.a + w.t * 7) * 16)) * dt; w.y += w.vy * dt;
      if (w.kind === 'dust') { const r = w.s * (1.7 - k * 0.8); ctx.globalAlpha = 0.34 * k; ctx.drawImage(dust, w.x - r, w.y - r * 0.8, r * 2, r * 1.6); continue; }
      ctx.globalAlpha = Math.min(1, k * 2.2); ctx.fillStyle = cols[w.c ? 1 : 0]; ctx.beginPath();
      if (kind === 'leaf') { const a = w.a + w.va * w.t, c = Math.cos(a) * 3.8 * w.s, s = Math.sin(a) * 3.8 * w.s, b = 0.55 * Math.cos(w.a + w.t * 9); ctx.moveTo(w.x - c, w.y - s); ctx.quadraticCurveTo(w.x - s * b, w.y + c * b, w.x + c, w.y + s); ctx.quadraticCurveTo(w.x + s * 0.6, w.y - c * 0.6, w.x - c, w.y - s); } else ctx.arc(w.x, w.y, (kind === 'snow' ? 1.5 : 1.2) * w.s * (0.5 + k * 0.7), 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawGhost(g) {
    ctx.save(); ctx.globalAlpha = Math.max(0, g.a); ctx.translate(g.x + 8, g.y + 30); ctx.scale(g.f * 1.16, 0.9); ctx.strokeStyle = '#d9fff2'; ctx.lineCap = 'round'; for (const [y, l, w] of [[-22, 26, 1.6], [-14, 34, 2.4], [-7, 22, 1.4]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(-10 - l, y + 1); ctx.stroke(); } ctx.rotate(0.3); ctx.fillStyle = window.ART.mix('#62dcc4', '#f79a45', Math.max(0, g.a * 2 - 0.2));
    poly([[-8, -6], [-5, -15], [5, -15], [7, -6], [0, -3, -8, -6]])(); ctx.fill(); heroCap(0)(); ctx.fill();
    ctx.restore();
  }
  const heroCap = y => poly([[-15, y - 19.4], [-14.6, y - 25.4, -10.5, y - 32.6, -4.2, y - 33.4], [3.6, y - 34.2, 11.8, y - 28.2, 14.2, y - 21.6], [14, y - 19.7, 11.6, y - 20], [0, y - 23.8, -12, y - 17.8], [-14.6, y - 17.2, -15, y - 19.4]]);
  // 갓 한 벌: 주름, 갓, 도톰한 반점, 뒤로 삐져나온 균사 한 올 (쓰러졌을 때도 같은 그림)
  function heroCapFull(heal, time) {
    hypha({ flash: 0, hx: 0 }, time, [[-13, -19.4, 2.5, 5.6]], 1, heal ? '#d9ffe8' : '#ffe9b0');
    mass(poly([[-13.6, -18.8], [-1, -26, 13.2, -20.8], [10.6, -18, 0.4, -19.8], [-7.6, -16, -13.6, -18.8]]), heal ? '#e2fbe9' : '#ffe3b4', -13.6, -22, 27, 6, { lw: 1.3, s: 1 });
    strokes('rgba(170,92,48,0.8)', 0.8, () => { for (const [a, b, y] of [[-11, -9.8, -17.7], [-8, -7, -17.7], [-5, -4.2, -18.5], [-2, -1.6, -19.3], [4.6, 4.2, -19.3], [7.6, 6.9, -18.9], [10.4, 9.4, -18.8]]) { ctx.moveTo(a, y); ctx.lineTo(b, y - 2.2); } });
    const gold = !heal && S && has('A'); mass(heroCap(0), heal ? '#9df2c6' : gold ? '#ffcf3f' : '#f79a45', -15, -34, 29, 15, { lw: 1.8, s: 2.7, light: 'rgba(255,240,200,0.62)', shade: heal ? 'rgba(20,110,120,0.36)' : gold ? 'rgba(196,84,10,0.42)' : 'rgba(150,20,60,0.36)' });
    ctx.save(); heroCap(0)(); ctx.clip();
    if (gold) { const g = (time * 26) % 90 - 45; ctx.fillStyle = 'rgba(255,255,235,0.55)'; poly([[g, -36], [g + 5, -36], [g - 3, -14], [g - 8, -14]])(); ctx.fill(); }   // 스치는 윤기
    const sp = [[-7, -27.5, 2.9, 0.82], [2.2, -30, 2.4, 0.74], [8.8, -24.6, 1.9, 1.05], [0.6, -24.6, 1.3, 0.8], [-12.6, -21.8, 1.4, 0.95]], L = lightFlip;
    dots(heal ? 'rgba(20,90,90,0.4)' : 'rgba(130,24,40,0.42)', sp.map(([x, y, r, k]) => [x + 0.55 * L, y + 0.75, r * 1.06, k])); dots(heal ? '#d5f5de' : '#ffdcae', sp); dots('#fffaea', sp.map(([x, y, r, k]) => [x - r * 0.14 * L, y - r * 0.16, r * 0.72, k]));
    ctx.restore();
  }
  // 자세표: 발 두 개 [x,y], 무릎 앞으로 나온 정도, 칼 든 손 [x,y]·칼 각도, 뒷손 [x,y]. 원점은 발밑 가운데, 오른쪽을 봄
  function heroPose(p, st, time) {
    const ph = p.anim * 18, br = Math.sin(time * 2.4), s = Math.sin(ph), c = Math.cos(ph);
    let P2 = { fa: [3.6, 0], fb: [-3.4, 0], h: [10.2, -6.6 + br * 0.4], a: 0.3 + br * 0.04, b: [-8.6, -5.8 + br * 0.4], face: 'calm' };
    if (st.moving) P2 = { fa: [c * 6.5, -Math.max(0, -s) * 5], fb: [-c * 6.5, -Math.max(0, s) * 5], h: [7.4 - c * 4, -7 - Math.abs(c) * 1.2], a: 0.3 - c * 0.45, b: [-3.5 + c * 6.5, -7.4 - Math.abs(c) * 1.6], face: 'go' };
    if (st.air) P2 = p.vy < -40 ? { fa: [5, -6.4], fb: [-4, 0.6], h: [8.5, -8], a: 0.95, b: [-8, -14.5], face: 'go' }
      : { fa: [4.4, -2.6], fb: [-4.6, -4.4], h: [10.4, -14.6 + Math.sin(time * 22) * 0.6], a: -0.35, b: [-9.6, -15 - Math.sin(time * 22) * 0.6], face: 'wide' };
    if (p.gliding) P2 = { fa: [4, -3.6 + Math.sin(time * 7) * 1.2], fb: [-3.6, -2.2 - Math.sin(time * 7) * 1.2], h: [9.4, -18.6], a: 0.9, b: [-8.6, -19.4], face: 'go' };
    if (p.hook) P2 = { fa: [-3, -3], fb: [-7, -5], h: [-6, -9], a: 2.4, b: [9.4, -21], face: 'fierce' };
    if (p.throwT > 0 && !p.gliding) { P2.b = [11 - p.throwT * 40, -14 - p.throwT * 20]; P2.face = 'fierce'; }
    if (p.wall) { const s2 = p.wall === p.face ? 1 : -1; P2 = { fa: [5.4 * s2, -7.4], fb: [5.8 * s2, -0.6], h: [-9 * s2, -7], a: s2 > 0 ? 2.1 : 1, b: [11.4 * s2, -19], face: 'go' }; }
    if (p.healT > 0) P2 = { fa: [5, 0], fb: [-6.6, 0], h: [11.6, -13.4], a: Math.PI / 2, b: [11.2, -10.2], face: 'closed', front: true, len: 15 };
    if (st.hurt) P2 = { fa: [7, -3.4], fb: [2.4, -1], h: [9.6, -15], a: -0.7, b: [-8.4, -15.5], face: 'ouch' };
    if (p.dashT > 0) P2 = { fa: [-3.4, -2.6], fb: [-7.6, -4.6], h: [-6.6, -10.2], a: Math.PI + 0.1, b: [8.4, -11.4], face: 'fierce' };
    if (st.sit) P2 = { fa: [6.4, 5 + Math.sin(time * 1.7) * 0.7], fb: [1.6, 5 - Math.sin(time * 1.7) * 0.7], h: [9.4, -4.4], a: 1.25, b: [6, -5], face: 'closed', front: true, len: 17 };
    if (st.atk) {
      const e = swingE(p), sw = (-1.15 + e * 2.15) * pose.alt, base = p.atkDir === 'side' ? 0 : p.atkDir === 'up' ? -Math.PI / 2 : Math.PI / 2;
      const o = p.atkDir === 'side' ? [4, -9.4] : p.atkDir === 'up' ? [3, -19] : [2, -7.5], A = base + sw, r = p.atkDir === 'side' ? 8.5 : 6;
      P2.h = [o[0] + Math.cos(A) * r, o[1] + Math.sin(A) * r]; P2.a = A; P2.len = 29; P2.face = 'fierce'; P2.sw = sw; P2.b = p.atkDir === 'up' ? [-7, -6.5] : [-8.6, -12];
      if (p.atkDir === 'down') { P2.fa = [6, -7]; P2.fb = [-5.4, -7.6]; } else if (p.onGround && !st.moving) { P2.fa = [7, 0]; P2.fb = [-6.4, 0]; }
    }
    return P2;
  }
  // 목도리: 끝이 갈라진 띠. 물리 점을 따라 폭이 변함
  function drawScarf(pts, time, v = P, thick = 1) {
    // 바람결: 끝으로 갈수록 크게 물결침
    const n = pts.length, wind = Math.min(1, Math.hypot(v.vx, v.vy) / 240), sc = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = Math.sin(time * (3 + wind * 15) - i * 1.15) * i / (n - 1) * (0.8 + wind * 3.4); return { x: q.x - (b.y - a.y) / l * w, y: q.y + (b.x - a.x) / l * w }; });
    const up = [], dn = [];
    for (let i = 0; i < n; i++) { const a = sc[Math.max(0, i - 1)], b = sc[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = (1.7 + 1.5 * Math.sin(i / (n - 1) * 2.4)) * thick, nx = -(b.y - a.y) / l * w, ny = (b.x - a.x) / l * w; up.push([sc[i].x + nx, sc[i].y + ny]); dn.unshift([sc[i].x - nx, sc[i].y - ny]); }
    const m = sc[n - 2], e = sc[n - 1], notch = [m.x + (e.x - m.x) * 0.25, m.y + (e.y - m.y) * 0.25], path = poly([...up, notch, ...dn]);
    ctx.lineJoin = 'round'; path(); ctx.strokeStyle = lineOf(WB.scarf()); ctx.lineWidth = 2.1; ctx.stroke(); ctx.fillStyle = thick < 1 ? window.ART.mix(WB.scarf(), '#0c3a44', 0.3) : WB.scarf(); ctx.fill();
    ctx.save(); path(); ctx.clip();
    ctx.strokeStyle = 'rgba(30,40,110,0.36)'; ctx.lineWidth = 2.2; ctx.beginPath(); dn.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.stroke();
    ctx.strokeStyle = 'rgba(235,255,248,0.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); up.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.stroke();
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 1.3; ctx.beginPath(); for (const i of [n - 3, n - 4]) { const j = n - 1 - i; ctx.moveTo(...up[i]); ctx.lineTo(...dn[j]); } ctx.stroke();
    ctx.restore();
  }
  function drawHero(p, st, time) {
    const Q = heroPose(p, st, time), f = p.face, heal = p.healT > 0, gold = (p.nail ?? S.nail) > 0;
    if (p.scarf) { ctx.save(); ctx.translate(0, 1.6); drawScarf(p.scarf.slice(0, 5), time + 0.7, p, 0.72); ctx.restore(); drawScarf(p.scarf, time, p); }   // 두 갈래 목도리
    const tw = Math.abs(pose.turn) < 0.34 ? 0.34 * f : pose.turn;
    ctx.translate(Math.round(p.x) + 8 + pose.dx, Math.round(p.y) + p.h + pose.dy); ctx.rotate(pose.lean); { const s1 = st.moving ? Math.sin(p.anim * 36) * 0.075 : 0, br = st.idle ? Math.sin(time * 2.4) * 0.028 : 0, tn = (1 - Math.min(1, Math.abs(pose.turn))) * 0.12, hold = pose.held * 0.1, k = 1.35; ctx.scale((1 + (p.sx - 1) * k + s1 - br + hold) * tw, 1 + (p.sy - 1) * k - s1 + br + tn - hold * 0.6); }   // 발디딤마다 눌렸다 늘어나고, 서 있으면 숨을 쉼
    lightFlip = Math.sign(tw);
    const by = pose.crouch + (st.idle ? Math.sin(time * 2.4) * 0.9 : 0) - (st.moving ? Math.abs(Math.sin(p.anim * 18)) * 2.7 - 0.6 : 0);
    const leg = (hx, q, back) => {
      const k = [(hx + q[0]) / 2 + 1.6, (-7.5 + by + q[1]) / 2 - 0.6];
      limb([[hx, -7.5 + by], [k[0], k[1], q[0], q[1] - 2.6]], 2.6, back ? '#6d5a58' : '#8d7568');
      // 도토리 깍지 신발
      const [x, y] = q; mass(poly([[x - 2.9, y], [x - 3.4, y - 3.6, x - 2.4, y - 4.4], [x + 1.6, y - 4.4], [x + 5, y - 3.6, x + 4.6, y]]), back ? '#9a6a48' : '#c98d5a', x - 3, y - 4.4, 8, 4.4, { lw: 1.2, s: 1 }); strokes(back ? '#d9b98c' : '#ffe3b0', 1.3, () => { ctx.moveTo(x - 2.5, y - 4.5); ctx.lineTo(x + 1.5, y - 4.5); });
    };
    const hand = (sx, sy, q, col) => { limb([[sx, sy + by], [(sx + q[0]) / 2 - 0.4, (sy + q[1]) / 2 + by + 1.2, q[0], q[1] + by]], 2.3, col); mass(ell(q[0], q[1] + by, 2.3, 2.2), '#fff0d2', q[0] - 2, q[1] + by - 2, 4.6, 4.4, { lw: 1.1, s: 0.8 }); };
    const sword = () => leafBlade(Q.h[0], Q.h[1] + by, Q.a, Q.len || 19, gold, pose.bend || 0);
    const swordBack = p.dashT > 0;
    if (!Q.front) hand(-4.4, -10.4, Q.b, '#7a9c58');
    if (swordBack) sword();
    leg(-2.4, Q.fb, true); leg(2.4, Q.fa, false);
    // 참나무 잎 판초: 큰 잎 두 장을 목에서 여며 겹침. 잎끝이 바람과 낙하에 들린다
    const drag = Math.max(-4, Math.min(3.4, pose.flow * f)) * (p.wall ? 0 : 1), puff = p.onGround ? 0 : Math.max(-1.5, Math.min(3.4, p.vy * 0.007)), flut = Math.sin(time * 9) * (st.moving || st.air ? 0.9 : 0.15);
    const oak = (d, x1, y1, base, vein) => { const X = u => d * 1.2 + (x1 - d * 1.2) * u, Y = u => -14.8 + by + (y1 + 14.8 - by) * u;
      mass(poly([[-d * 2.6, -14.8 + by], [d * 4.4, -14.8 + by], [X(0.5) + d * 5.4, Y(0.42), X(0.72) + d * 3.6, Y(0.7)], [X(0.8) + d * 1.5, Y(0.78)], [X(1) + d * 3, Y(0.92), x1, y1], [X(0.9) - d * 3, y1 + 1.4, X(0.72) - d * 3.4, y1 - 0.4], [X(0.6) - d * 3, y1 - 1.6], [X(0.5) - d * 5.4, y1 + 0.4, X(0.3) - d * 5.4, Y(0.66)], [-d * 5, Y(0.3), -d * 2.6, -14.8 + by]]), base, Math.min(0, x1) - 3, -15 + by, 13, y1 + 15 - by, { lw: 1.3, s: 1.5, shade: 'rgba(16,40,80,0.34)', light: 'rgba(250,255,214,0.55)' });
      strokes(vein, 0.8, () => { ctx.moveTo(d * 0.6, -11.6 + by); ctx.quadraticCurveTo(X(0.5), Y(0.5), X(0.9), Y(0.88)); ctx.moveTo(X(0.5), Y(0.56)); ctx.lineTo(X(0.5) + d * 2.6, Y(0.6)); ctx.moveTo(X(0.52), Y(0.6)); ctx.lineTo(X(0.42) - d * 1.6, Y(0.82)); }); };
    const y1 = -4.4 - puff + by, vein = heal ? 'rgba(240,255,246,0.75)' : 'rgba(240,255,200,0.75)';
    oak(-1, -9 - puff * 0.5 + drag, y1 + flut, heal ? '#74cfa0' : '#78a856', vein);
    oak(1, 8.6 + puff * 0.5 + drag * 0.4, y1 - flut, heal ? '#a4eec2' : '#9cca64', vein);
    // 얼굴
    const hx = 1.6 + (st.moving ? 1.3 + Math.sin(p.anim * 36 - 0.6) * 0.7 : 0), hy = -16.8 + by * 0.95 + (st.moving ? Math.sin(p.anim * 36 - 0.9) * 0.7 : 0), up = st.atk && p.atkDir === 'up' ? -1.2 : st.atk && p.atkDir === 'down' ? 1 : st.idle ? (held.up ? -1.1 : held.down ? 0.9 : 0) : 0;
    const look = st.idle && pose.idleT > 4 ? Math.sin((pose.idleT - 4) * 1.1) * 1.4 : 0;
    mass(ell(hx, hy, 8.2, 6.3), '#ffebc8', hx - 8, hy - 6, 16, 12, { lw: 1.4, s: 1.7, top: 'rgba(150,70,40,0.34)', low: 'rgba(200,90,70,0.16)', shade: 'rgba(170,80,70,0.26)', light: 'rgba(255,255,250,0.5)' });
    ctx.save(); ell(hx, hy, 7.8, 5.9)(); ctx.clip(); ctx.fillStyle = 'rgba(90,40,14,0.3)'; ctx.beginPath(); ctx.ellipse(hx - 1, hy - 5, 10, 2.7, 0.06, 0, 7); ctx.fill(); ctx.restore();
    const blink = st.idle && (time % 3.3) < 0.12, F = blink ? 'closed' : Q.face, E = [[0.8 + look * 0.8, 1.4], [6 + look * 0.7, 1.25]], ey = hy + 0.2 + up, D = '#2a1712';
    if (F === 'closed') strokes(D, 1.1, () => { for (const [x] of E) { ctx.moveTo(x - 1.5, ey); ctx.quadraticCurveTo(x, ey + 1.6, x + 1.5, ey); } });
    else if (F === 'ouch') strokes(D, 1.2, () => { const [a, b] = [E[0][0], E[1][0]]; ctx.moveTo(a - 1.4, ey - 1.5); ctx.lineTo(a + 1.2, ey); ctx.lineTo(a - 1.4, ey + 1.5); ctx.moveTo(b + 1.4, ey - 1.5); ctx.lineTo(b - 1.2, ey); ctx.lineTo(b + 1.4, ey + 1.5); });
    else {
      const k = F === 'wide' ? 1.15 : 1;
      for (const [x, r] of E) { ctx.fillStyle = D; ctx.beginPath(); ctx.ellipse(x, ey, r * k, 2.4 * k, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 0.35 * lightFlip, ey - 0.95, 0.72, 0, 7); ctx.fill(); }
      if (F === 'fierce') strokes(D, 1.2, () => { ctx.moveTo(E[0][0] - 1.8, ey - 3.4); ctx.lineTo(E[0][0] + 1.5, ey - 2); ctx.moveTo(E[1][0] + 1.7, ey - 3.3); ctx.lineTo(E[1][0] - 1.1, ey - 2); });
    }
    dots('rgba(240,130,100,0.7)', [[-2.4 + look * 0.5, hy + 2.9, 1.5, 0.7], [8 + look * 0.3, hy + 2.6, 1, 0.8]]);
    if (F === 'wide' || F === 'ouch') dots('#7a2f2a', [[3.3, hy + 3.7, 0.95, 1.2]]);
    else if (F === 'calm' || F === 'closed') strokes('rgba(90,40,26,0.9)', 0.8, () => { ctx.moveTo(2.5, hy + 3); ctx.quadraticCurveTo(3.5, hy + 4, 4.5, hy + 3); });
    // 목에 감은 목도리
    mass(poly([[-5.6, -13 + by], [0.8, -9.6 + by, 7, -12.8 + by], [8, -11 + by, 6, -10 + by], [0.8, -7.2 + by, -5, -10.2 + by], [-6.8, -11.2 + by, -5.6, -13 + by]]), WB.scarf(), -6, -14 + by, 13, 5, { lw: 1.3, s: 1.3, shade: 'rgba(30,40,110,0.32)', light: 'rgba(235,255,248,0.65)' });
    mass(ell(4.6, -10.4 + by, 1.7, 1.9), '#ffc95e', 3, -12.2 + by, 3.4, 3.8, { lw: 1, s: 0.8 });   // 씨앗 단추
    // 버섯 갓: 뒤로 살짝 처진 챙, 아래로 보이는 주름
    ctx.save(); ctx.translate(0, -20 + by); ctx.rotate(pose.capA * f + (Q.face === 'ouch' ? -0.14 : p.dashT > 0 ? -0.2 : 0)); ctx.translate(hx - 1.6, 20 - pose.capLift - (st.moving ? 0.9 + Math.sin(p.anim * 36 - 1.5) * 1.3 : 0) - (st.idle ? Math.max(0, Math.sin(time * 2.4 - 0.5)) * 0.35 : 0));
    pose.open = lerp(pose.open || 0, p.gliding ? 1 : 0, rdt * 16); if (pose.open > 0.02) { ctx.translate(0, -20 - pose.open * 4); ctx.scale(1 + pose.open * 0.62, 1 + pose.open * (0.1 + Math.sin(time * 8) * 0.03)); ctx.translate(0, 20); }   // 활공: 갓을 활짝 폄
    heroCapFull(heal, time);
    ctx.restore();
    // 앞쪽 팔과 칼
    if (Q.front) hand(3.4, -9.8, Q.b, '#94bf66');
    if (!swordBack) sword();
    hand(p.dashT > 0 ? -2 : 5, -9.8, Q.h, '#a2cf6e');
    if (swordBack) hand(4.6, -9.8, Q.b, '#a2cf6e');
  }
  const HERO_LIT = { hero: true, wash: 0.22, dab: 0.6, rim: 'rgba(255,240,205,0.8)' };   // 주인공은 덜 물들여 늘 가장 또렷하게
  let heroNow = null;
  // 쓰러지면 갓만 남아 낙엽처럼 흔들리며 내려앉음
  function drawFallenCap(p) {
    const t = Math.max(0, 1.5 - deathT), gy = groundY(p.x + 8, p.y + 10) ?? p.y + 90, y0 = p.y + p.h - 4, k = Math.min(1, t / 0.85), y = Math.min(gy, y0 - 26 * Math.sin(Math.min(1, t / 0.3) * Math.PI / 2) + (gy - y0 + 26) * k * k), sw = Math.sin(t * 9) * (1 - k);
    litSprite(p.x + 8, y - 8, 68, 8, () => {
      ctx.translate(p.x + 8 + sw * 11, y); ctx.scale(p.face, 1); lightFlip = p.face; ctx.rotate(sw * 0.5 + 0.1 * k); ctx.translate(0, 18);
      heroCapFull(false, t);
    }, '#fff0cd', HERO_LIT);
  }
  function drawPlayer(time) {
    const p = P; heroNow = null;
    if (p.dead) { ghosts.length = 0; healMotes.length = 0; drawFallenCap(p, time); return; }
    const st = updatePose(p);
    drawWisps(); for (const g of ghosts) drawGhost(g);
    if (healMotes.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const m of healMotes) { ctx.fillStyle = hexA('#8fe0c0', 0.8 * m.a); ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, 7); ctx.fill(); }
      if (p.healT > 0) { ctx.translate(p.x + 8, p.y + 15); halo(34, '#8fe0c0', 0.4); }
      ctx.restore();
    }
    shadow(p.x + 8, p.y + p.h, 10);
    if (st.atk) drawSlash(p);
    heroNow = () => {
      ctx.save(); if (p.inv > 0 && p.knockT <= 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha *= 0.35;
      if (p.shadeT > 0) { ctx.globalAlpha *= 0.55; ctx.save(); ctx.translate(p.x + 8, p.y + 14); halo(40, '#a98cff', 0.8); for (const [c, w] of [[INK, 5], ['#c9b4ff', 2.6]]) strokes(c, w, () => ctx.arc(0, 0, 24 + (0.42 - p.shadeT) * 20, time * 9, time * 9 + 4.4)); ctx.restore(); }
      litSprite(p.x + 8 + pose.dx, p.y + 15 + pose.dy, 68, 8, () => drawHero(p, st, time), '#fff0cd', HERO_LIT); ctx.restore();
    };
    heroNow();
  }
  // 베기 궤적: 바깥 둘레가 실제로 닿는 거리(swingBox)와 같음. 칼이 지나간 만큼만 밝고, 닿는 범위 전체는 옅게
  function drawSlash(p) {
    if (p.art) return;   // growth.js가 그림
    const b = swingBox(), a = p.atkT / ATK_LIFE, R = NAIL - 1 + GR.reach(), f = p.face, gold = S.nail > 0, tc = GR.trail();
    ctx.save();
    if (p.atkDir === 'side') { ctx.translate(f > 0 ? b.x : b.x + b.w, b.y + b.h / 2); ctx.scale(f, 1); }
    else if (p.atkDir === 'up') { ctx.translate(b.x + b.w / 2, b.y + b.h); ctx.scale(f, 1); ctx.rotate(-Math.PI / 2); }
    else { ctx.translate(b.x + b.w / 2, b.y); ctx.scale(f, 1); ctx.rotate(Math.PI / 2); }
    ctx.scale(1, pose.alt);
    const e = swingE(p), lead = -0.75 + e * 1.9, tail = -1.2, big = 1 + pose.held * 0.75;
    const moon = (from, to, w, peak) => { const N = 40; ctx.beginPath(); for (let i = 0; i <= N; i++) { const q = from + (to - from) * i / N; ctx.lineTo(Math.cos(q) * R, Math.sin(q) * R); } for (let i = N; i >= 0; i--) { const u = i / N, q = from + (to - from) * u, r = R - w * Math.pow(u, peak) * Math.sqrt(1 - u ** 7); ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); } ctx.closePath(); };
    const fade = Math.max(pose.held, Math.min(1, a * 1.8));
    if (pose.held > 0.05) { ctx.fillStyle = `rgba(14,26,24,${0.62 * pose.held})`; ctx.save(); ctx.translate(-1.6, 1.4); moon(tail, lead + 0.05, 17 * big + 5, 1.15); ctx.fill(); ctx.restore(); }   // 멈춘 순간: 먹으로 받친 굵은 초승달
    ctx.fillStyle = `rgba(190,240,150,${0.2 * fade})`; moon(-1.2, 1.2, 9, 0.5); ctx.fill();
    ctx.fillStyle = tc ? `rgba(${tc[0]},${0.7 * fade})` : gold ? `rgba(240,214,90,${0.6 * fade})` : `rgba(168,240,128,${0.72 * fade})`; moon(tail, lead, 17 * big, 1.3); ctx.fill();
    ctx.fillStyle = tc ? `rgba(${tc[1]},${0.95 * fade})` : gold ? `rgba(255,250,215,${0.95 * fade})` : `rgba(246,255,226,${0.95 * fade})`; moon(tail, lead, 9 * big, 1.7); ctx.fill();
    // 마른 붓결: 안쪽으로 갈라지는 가는 가닥과 끊긴 꼬리
    ctx.lineCap = 'round'; for (let i = 0; i < 8; i++) { const h = Math.sin(i * 12.9 + (pose.alt > 0 ? 1 : 4)) * 0.5 + 0.5, r = R - 2.5 - i * 2.5, q0 = tail + 0.12 + h * 0.75, q1 = lead - 0.04 - i * 0.045; if (q1 <= q0) continue; ctx.strokeStyle = i % 3 === 1 ? `rgba(24,60,40,${0.3 * fade})` : tc ? `rgba(${tc[2]},${(0.75 - i * 0.07) * fade})` : gold ? `rgba(255,236,150,${(0.75 - i * 0.07) * fade})` : `rgba(214,255,170,${(0.75 - i * 0.07) * fade})`; ctx.lineWidth = 1.7 - i * 0.12; ctx.beginPath(); ctx.arc(0, 0, r, q0, q1); ctx.stroke(); }
    ctx.restore();
  }
  function eyeE(e, time, x, y, r, color, glow) {
    if ((time + e.hx * 0.37 + e.x * 0.011) % 3.7 < 0.11) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.stroke(); }
    else eyeDot(x, y, r, color, glow);
  }
  // 포자꽃이 뱉기 직전 부푸는 정도: 사정거리 밖에서 기다리는 동안 끝없이 커지지 않게 막음
  const spitPump = t => Math.min(3.4, Math.max(0, t - 1.5) * 8) * (t > 1.9 ? 0.85 + 0.15 * Math.sin(t * 5) : 1);
  // ───────────── 일반 몬스터 ─────────────
  // 모두 오른쪽을 보는 자세로 그리고 좌우로 뒤집는다(빛은 form이 늘 왼쪽 위로 맞춤). 그림은 판정보다 조금 크다.
  // 원점: 땅 몬스터는 발밑 가운데, 나는 몬스터는 몸 가운데.
  const poly = (pts, close = true) => () => { ctx.beginPath(); pts.forEach((p, i) => p.length === 2 ? (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])) : p.length === 4 ? ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]) : ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5])); if (close) ctx.closePath(); };
  function limb(pts, w, col) {   // 마디 있는 다리·팔: 짙은 외곽선 위에 색
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const p = poly(pts, false);
    p(); ctx.strokeStyle = lineOf(col); ctx.lineWidth = w + 1.9; ctx.stroke(); p(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  const strokes = (col, w, f) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); f(); ctx.stroke(); };
  const dots = (col, list) => { ctx.fillStyle = col; for (const [x, y, r, k = 1] of list) { ctx.beginPath(); ctx.ellipse(x, y, r, r * k, 0, 0, 7); ctx.fill(); } };
  const gait = (ph, i, n, a, lift) => { const q = ph + i / n * Math.PI * 2 * 1.5; return [Math.sin(q) * a, -Math.max(0, Math.cos(q)) * lift]; };
  function toadstool(x, y, h, r, cap, stem, lean = 0) {
    limb([[x, y], [x + lean * 0.3, y - h * 0.5, x + lean, y - h]], r * 0.55, stem);
    mass(poly([[x + lean - r, y - h + r * 0.25], [x + lean - r * 0.9, y - h - r * 1.25, x + lean + r * 0.9, y - h - r * 1.25, x + lean + r, y - h + r * 0.25], [x + lean, y - h + r * 0.6, x + lean - r, y - h + r * 0.25]]), cap, x + lean - r, y - h - r, r * 2, r * 1.4, { lw: 1.1, s: 1 });
  }
  // ── 몬스터 전용 그리기 도구 ──
  // 설정: 숲의 물건(그루터기·솔방울·꽈리·숯…)에 균사가 깃들어 움직인다. 이어 붙인 자리마다 균사 실이 삐져나온다.
  // 명암은 모양을 따라감: 위에서 아래로 어두워지고, 모양을 살짝 밀어 생긴 초승달이 그림자와 빛이 된다.
  function mass(path, base, x, y, w, h, o = {}) {
    path(); ctx.fillStyle = base; ctx.fill();
    const s = o.s ?? Math.min(w, h) * 0.2, L = lightFlip;
    if (base !== '#fff' && s <= 1.25) {   // 비늘·깃·다리 같은 작은 조각: 잘라내기 없이 결 하나로 밝은 면과 그늘을 나눔 (잘라내기가 비쌈)
      const g = ctx.createLinearGradient(x, y, x + w * 0.15, y + h); g.addColorStop(0, 'rgba(255,246,220,0.42)'); g.addColorStop(0.4, 'rgba(255,246,220,0.08)'); g.addColorStop(0.56, 'rgba(34,10,58,0.06)'); g.addColorStop(0.64, 'rgba(34,10,58,0.2)'); g.addColorStop(1, 'rgba(34,10,58,0.26)'); ctx.fillStyle = g; ctx.fill();
    } else if (base !== '#fff') {
      ctx.save(); path(); ctx.clip();
      const big = () => ctx.rect(x - 60, y - 60, w + 120, h + 120);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, o.top || 'rgba(255,240,205,0.26)'); g.addColorStop(0.5, 'rgba(255,240,205,0)'); g.addColorStop(1, o.low || 'rgba(24,8,44,0.24)'); ctx.fillStyle = g; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.save(); ctx.translate(-s * 0.8 * L, -s); path(); big(); ctx.fillStyle = o.shade || 'rgba(34,10,58,0.32)'; ctx.fill('evenodd'); ctx.restore();
      if (o.light !== false) { ctx.translate(s * 0.34 * L, s * 0.38); path(); big(); ctx.fillStyle = o.light || 'rgba(255,246,220,0.5)'; ctx.fill('evenodd'); }
      ctx.restore();
    }
    if (o.line !== false) outline(path, base, o.lw || 1.3);
  }
  // 물건에 깃든 균사의 눈: 끝이 뾰족한 씨앗 모양. 성나면 붉게 커짐
  function spore(e, t, x, y, rx, ry, a, col, W, glow = 0.3) {
    if (!W && glow) { const g = ctx.createRadialGradient(x, y, 0.5, x, y, rx * 3); g.addColorStop(0, hexA(col, glow)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - rx * 3, y - rx * 3, rx * 6, rx * 6); }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if ((t + e.hx * 0.37 + e.x * 0.011) % 3.7 < 0.11) strokes(col, 1, () => { ctx.moveTo(-rx, 0); ctx.lineTo(rx, 0); });
    else { ctx.fillStyle = W ? '#fff' : col; ctx.beginPath(); ctx.moveTo(-rx, 0); ctx.quadraticCurveTo(0, -ry * 1.7, rx, 0); ctx.quadraticCurveTo(0, ry * 1.7, -rx, 0); ctx.fill(); if (!W) { ctx.fillStyle = 'rgba(255,255,245,0.85)'; ctx.beginPath(); ctx.ellipse(-rx * 0.1, -ry * 0.15, rx * 0.34, ry * 0.42, 0, 0, 7); ctx.fill(); } }
    ctx.restore();
  }
  const PROP = { flash: 0, hx: 0 };   // 소품에 돋은 균사 실용
  const HYPHA = { A: '#ffa04a', T: '#ffa04a', g: '#cfe4ff', i: '#cfe4ff' };
  function hypha(e, t, list, k = 1, col) {   // 삐져나온 균사 실과 끝의 포자 [x, y, 각도, 길이]
    const c = e.flash > 0 ? '#fff' : col || HYPHA[e.type] || '#f2e6b8';
    for (const [x, y, a, l] of list) { const b = a + Math.sin(t * 2.3 + x * 0.9 + e.hx) * 0.22, ex = x + Math.cos(b) * l, ey = y + Math.sin(b) * l, q = p => { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + 0.9) * l * 0.7, y + Math.sin(a + 0.9) * l * 0.7, ex, ey); }; strokes(INK, 1.7 * k, q); strokes(c, 0.75 * k, q); dots(c, [[ex, ey, 0.95 * k]]); }
  }
  // 한쪽 끝이 뾰족한 잎날: 날개깃·다리·결정에 두루 씀
  const blade = (l, w, k = 0.4) => poly([[0, -w * 0.3], [l * k, -w, l, 0], [l * k, w, 0, w * 0.3]]);
  const at = (x, y, a, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); f(); ctx.restore(); };
  const ease = (e, key, to, k = 14) => { e[key] = e[key] == null ? to : lerp(e[key], to, rdt * k); return e[key]; };   // 자세가 뚝 끊기지 않게 (그리기 전용)
  const MON = {
    // 이끼등: 걸어 다니는 그루터기. 뿌리가 다리이고, 광산에서는 속이 수정으로 찬 바위가 된다
    C(e, t, C, W) {
      const ph = t * 9 + e.hx, sw = Math.sin(ph) * 0.035, icy = art.theme.deco === 'crystal', moss = window.ART.mix(window.ART.mix(art.theme.hi, art.theme.edge, 0.6), '#d6f08a', 0.35), bark = icy ? '#9a90c4' : '#c08a62';
      for (let i = 0; i < 4; i++) { const [dx, dy] = gait(ph, i, 4, 2.8, 2.6), lx = -9.5 + i * 5.6; limb([[lx, -6], [lx - 2.4 + dx * 0.3, -3.6 + dy], [lx + dx + 1.6, -0.9 + dy]], 2.4, C(icy ? '#7a72a0' : '#93674c')); }
      // 고개: 옹이 같은 이마 아래 눈 하나
      ctx.save(); ctx.translate(0, Math.sin(ph * 2) * 0.5);
      mass(poly([[6, -11], [10, -16.4, 16.4, -14.4], [22, -12.4, 21.4, -7], [20.6, -2.4, 14.4, -2.4], [8, -2.6, 6, -5]]), C(icy ? '#c6bfe6' : '#eac48c'), 6, -16, 16, 14, { lw: 1.5, s: 2 });
      if (!W) { ctx.fillStyle = '#2a1a20'; ctx.beginPath(); ctx.ellipse(15.8, -8, 4, 3.4, 0.1, 0, 7); ctx.fill(); }
      spore(e, t, 16.2, -7.8, 3.2, 2.1, 0.1, '#ffd35c', W, 0.16);
      form(poly([[8.4, -12.4], [14, -17, 22, -11.4], [16, -12, 9, -10]]), C(icy ? '#57507a' : '#9ccc74'), 8, -16, 14, 6, { lw: 1.1 });
      ctx.restore();
      ctx.rotate(sw);
      if (!icy) toadstool(3.4, -18.4, 6, 4, C('#e8854e'), C('#f4e6c6'), 1.4), toadstool(-1.6, -18, 3.4, 2.7, C('#f0b050'), C('#f4e6c6'), -1.4);
      mass(poly([[-14.5, -3], [-11.6, -8, -11.6, -17.4], [-2, -14.8, 7.6, -17.4], [7.4, -9, 11, -3.4], [8, -1.6, 5.6, -4], [2.6, -1, -0.6, -3.8], [-4, -0.8, -7, -3.8], [-10, -0.6, -14.5, -3]]), C(bark), -14, -17, 25, 16, { lw: 1.6 });
      strokes(W ? '#fff' : 'rgba(40,20,26,0.55)', 1, () => { for (const [x, b] of [[-8, -1.6], [-4.4, -0.6], [0.2, 0.4], [4, 1.4]]) { ctx.moveTo(x, -14.5); ctx.quadraticCurveTo(x + b * 0.4, -9, x + b, -5); } });
      if (!icy) for (const [y, r] of [[-12.4, 2.6]]) form(poly([[5.4, y], [6 + r, y - r * 0.8, 6 + r * 1.2, y + 0.8], [5.4 + r * 0.6, y + 1.8, 5.4, y + 1.4]]), C('#f2c784'), 5, y - 2, r * 1.6, 3.6, { lw: 0.9 });
      form(ell(-2, -17.2, 9.6, 2.9), C(icy ? '#3c2f5c' : '#ecca92'), -11.6, -20, 19, 5.8, { lw: 1.3 });
      if (icy) for (const [x, h, l] of [[-7, 9, -3.4], [3, 8, 3], [-2, 14, 0.4]]) mass(poly([[x - 2.6, -16.4], [x + l - 2, -16 - h * 0.7], [x + l, -17 - h], [x + l + 2, -16 - h * 0.6], [x + 2.6, -16.4]]), C(art.theme.edge), x - 3, -16 - h, 6, h, { lw: 1.1, light: 'rgba(255,255,255,0.8)' });
      else { strokes(W ? '#fff' : 'rgba(150,96,54,0.8)', 0.8, () => { ctx.ellipse(-2.4, -17.2, 6.2, 1.7, 0, 0, 7); ctx.moveTo(0.4, -17.2); ctx.ellipse(-2.6, -17.2, 3, 0.8, 0, 0, 7); });
        mass(poly([[-13, -16.4], [-12.6, -20.8, -6, -20.2], [-1, -20.6, 0.4, -18], [-1.6, -16.6, -3.6, -16.4], [-3.4, -12, -5.4, -11.6], [-7, -12.4, -7.4, -14.6], [-8.6, -9, -10.4, -8.8], [-12, -10, -12, -13.4], [-14, -13.4, -13, -16.4]]), C(moss), -13.6, -20.6, 14, 12, { lw: 1.2 }); }
      hypha(e, t, [[-12, -8, -2.5, 7], [-12.6, -5.6, 2.9, 6], [-11.8, -10, -2, 5]]);
    },
    // 껍질기사: 온몸을 가리는 나무껍질 방패, 그 뒤는 무방비한 말랑한 배. 어디를 때려야 하는지가 곧 생김새
    K(e, t, C, W) {
      const wind = e.st === 'wind', ch = e.st === 'charge', hot = wind || ch, ph = t * (ch ? 24 : 7) + e.hx, k = ease(e, 'dk', wind ? 1 : 0, 16), c = ease(e, 'dc', ch ? 1 : 0, 18), bob = wind ? 0 : Math.abs(Math.sin(ph)) * (ch ? 1.6 : 0.9), br = Math.sin(t * 3 + e.hx) * 0.5;
      if (wind) ctx.translate(Math.sin(t * 60) * 1.1, 0);
      for (let i = 0; i < 4; i++) { const [dx, dy] = wind ? [-2 - i, 0] : gait(ph, i, 4, ch ? 5.5 : 3, 3.4), lx = -9 + i * 6; limb([[lx, -9], [lx + 2.6 + dx * 0.3, -6 + dy], [lx + dx, -0.9 + dy]], 2.6, C('#5c6c90')); }
      ctx.translate(-3.6 * k + c * 2, -bob);
      // 말랑한 배: 뒤로 갈수록 작아지는 마디
      for (const [x, y, rx, ry, s] of [[-18, -7.6, 4.4, 4.4, 1.5], [-13, -9.2, 6, 6.2, 1], [-6.6, -11, 7.6, 8.4, 0.5]]) { mass(ell(x - k * s, y + br * s * 0.4, rx, ry), C('#f0bf9c'), x - rx, y - ry, rx * 2, ry * 2, { lw: 1.5, shade: 'rgba(150,40,70,0.34)' }); if (!W) dots('rgba(226,92,96,0.75)', [[x - k * s - 0.4, y + 0.6, rx * 0.26, 1.2]]); }
      ctx.rotate(-0.13 * k + 0.12 * c);
      // 어깨 갑옷
      mass(poly([[-8, -17], [-6, -26, 3, -26.6], [11, -26, 12, -14], [12, -7, 8, -5], [1, -6, 0, -12], [-3, -14.6, -8, -17]]), C('#7f9fdc'), -8, -26, 20, 21, { lw: 1.6 });
      strokes(W ? '#fff' : 'rgba(18,16,34,0.55)', 1.2, () => { ctx.moveTo(-4.4, -21.4); ctx.quadraticCurveTo(2, -19, 3.4, -9); ctx.moveTo(1, -25); ctx.quadraticCurveTo(7, -20, 7, -9); });
      ctx.translate(12.4 - k, -14 + k * 1.4); ctx.rotate(-0.1 * k + 0.12 * c);
      // 갈라진 뿔
      for (const [a, l, w] of [[-1.95, 11, 2.6], [-0.95 + c * 0.35, 17, 3.3]]) at(0.6, -12, a, () => mass(poly([[0, -w], [l * 0.6, -w * 1.1, l, w * 0.9], [l * 0.5, w * 0.9, 0, w]]), C('#f0e0b4'), 0, -w, l, w * 2, { lw: 1.4 }));
      // 방패
      mass(poly([[-6.4, -12.4], [-3.4, -16.6], [-0.4, -14], [3.2, -17.4], [6.4, -13.4], [11, -8, 10, 2], [8.6, 10.6, 2.8, 15.2], [-4.6, 11.4, -6.6, 2], [-7.6, -6, -6.4, -12.4]]), C('#d29252'), -7, -16, 16, 30, { lw: 1.9, s: 3 });
      strokes(W ? '#fff' : 'rgba(62,30,16,0.75)', 1.1, () => { for (const [x, a] of [[-3.4, -2], [0.4, 0], [5, 2.4]]) { ctx.moveTo(x, -12); ctx.quadraticCurveTo(x + a - 1, -7, x + a * 0.8, -4.6); ctx.moveTo(x + a * 0.8, 4.4); ctx.quadraticCurveTo(x + a, 8, x - 0.2, 12); } });
      for (const [y, r] of [[-9.6, 3.6], [7, 2.8]]) form(poly([[7.6, y], [9 + r, y - r * 0.9, 9 + r * 1.2, y + 1], [7.6 + r * 0.6, y + 2, 7.4, y + 1.8]]), C('#ffd08a'), 7, y - 2, r * 1.6, 4, { lw: 1 });   // 선반버섯
      form(ell(1.4, -0.4, 5.6, 4), C('#4a2a1c'), -4, -4.4, 11, 8, { lw: 1.2, light: 'rgba(255,200,140,0.18)' });
      spore(e, t, 1.8, -0.4, hot ? 4.3 : 3.3, hot ? 2.5 : 1.5, 0.08, hot ? '#ff5a3c' : '#ffd35c', W, hot ? 0.55 : 0.3);
    },
    // 뜀버섯: 주름진 대가 용수철인 외다리 먹물버섯. 납작하게 눌렸다가 쭉 늘어나며 뜀
    Y(e, t, C, W) {
      const air = e.st === 'air', cr = e.st === 'crouch' ? Math.min(1, Math.max(0, 1 + e.t * 2.5)) : 0, v = air ? Math.max(-1, Math.min(1, e.vy / 500)) : 0;
      const len = ease(e, 'sl', air ? 9 - v * 4.5 : 8.6 - cr * 5.4, 26), foot = air ? 3 - v * 3 : 0, lean = air ? -v * 0.16 : Math.sin(t * 2.6 + e.hx) * 0.04;
      ctx.rotate(lean);
      for (const [x, y] of [[-6, 0], [6.4, 0], [1, 0.4]]) limb([[0, foot - 2.4], [x * 0.9, foot - (air ? 0.4 : 3), x * (air ? 0.62 : 1.15), foot + (air ? 3.4 + Math.abs(v) * 2.4 + (x === 1 ? 1.6 : 0) : -0.9)]], 1.3, C('#c79a78'));
      const n = cr > 0.5 ? 3 : 5, top = foot - 2 - len;
      for (let i = 0; i < n; i++) { const u = i / (n - 1), y = foot - 2.4 - u * len, r = 4.3 + (cr * 1.8) + (i % 2 ? 0 : 0.9); mass(ell(Math.sin(u * 3) * 0.6, y, r, 1.5 + len * 0.11), C(i % 2 ? '#dcb98c' : '#fbeccb'), -r, y - 2.4, r * 2, 4.8, { lw: 1, s: 0.7 }); }
      // 얼굴
      mass(ell(0.4, top - 2.8, 7.4, 6 - cr * 0.8), C('#f8e8c8'), -7, top - 9, 14.4, 11, { lw: 1.4 });
      for (const [x, r] of [[-0.8, 1.9], [4.9, 2.2]]) { ctx.fillStyle = W ? '#fff' : '#2c1826'; ctx.beginPath(); ctx.ellipse(x, top - 0.6 + cr * 0.2, r, r * (1.3 - cr * 0.55), 0, 0, 7); ctx.fill(); if (!W) dots('#ffd35c', [[x + 0.6, top - 1.4 + cr * 0.2, 0.95]]); }
      // 갓: 녹아내리는 자락. 떨어질 땐 뒤집힐 듯 들림
      const y0 = top - 5 - (v > 0 ? v * 2.4 : 0), h = 14 - cr * 3.6 - v * 1.4, f = 1 + cr * 0.14 + Math.max(0, v) * 0.16, dr = i => Math.sin(t * 5 + i * 1.7) * 0.7;
      ctx.save(); ctx.translate(0, y0); ctx.scale(f, 1);
      const cap = poly([[-12, 1], [-12.6, -h * 0.5, -5.4, -h], [-1.4, -h - 3.4, 3, -h], [11, -h * 0.55, 13, 1], [12.6, 6.4 + dr(1), 9.8, 2.2], [7.6, 5 + dr(2), 6, 0.8], [3, 2 + dr(3), 0.6, 0.4], [-2, 2 + dr(4), -4.4, 1], [-6.6, 8 + dr(5), -8.4, 1.8], [-11, 5.4 + dr(6), -12, 1]]);
      mass(cap, C('#ffce44'), -12.6, -h - 2, 26, h + 8, { lw: 1.7, s: 3.2 });
      if (!W) { ctx.save(); cap(); ctx.clip(); const g = ctx.createLinearGradient(0, -5, 0, 5); g.addColorStop(0, 'rgba(92,34,74,0)'); g.addColorStop(0.75, 'rgba(92,34,74,0.95)'); ctx.fillStyle = g; ctx.fillRect(-15, -6, 30, 16); strokes('rgba(122,60,40,0.5)', 0.9, () => { for (const x of [-8, -3.4, 2, 7.4]) { ctx.moveTo(x * 0.5, -h * 0.72); ctx.quadraticCurveTo(x * 1.05, -h * 0.4, x * 1.1, 2); } }); dots('rgba(255,250,225,0.9)', [[-3.6, -h * 0.66, 1.9, 0.75], [2.6, -h * 0.86, 1.5, 0.7], [5.8, -h * 0.5, 1.6, 0.8], [-7.4, -h * 0.36, 1.3, 0.85]]); ctx.restore(); cap(); ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.stroke(); }
      ctx.restore();
    },
    // 실거미: 평소엔 다리를 오므린 꽃봉오리. 떨어질 때 활짝 피며 분홍 속을 드러냄
    L(e, t, C, W) {
      const near = e.st === 'idle' && Math.abs(cx(P) - cx(e)) < 90, o = ease(e, 'op', { idle: near ? 0.16 : 0, drop: 1, wait: 0.86, rise: 0.3 }[e.st] ?? 0, 18), gnd = e.st === 'wait' ? 1 : 0, sh = near ? Math.sin(t * 46) * 0.7 : 0;
      ctx.translate(sh, 0);
      const leg = (d, i) => {
        const w = Math.sin(t * 2.6 + i * 1.4 + d) * 0.6, mix = (a, b) => a + (b - a) * o;
        const kx = d * mix(8.6 - i * 1.4, 13 + (i % 2) * 2.4), ky = mix(-6 + i * 1.5, -13 + i * 5.2 + (gnd ? 2 : 0)), tx = d * mix(4.6 - i * 1.3, 21 - i * 1.5), ty = mix(11 + i * 0.9, gnd ? 8.6 : -13 + i * 7.4 + w);
        const a = Math.atan2(ty - ky, tx - kx), l = Math.hypot(tx - kx, ty - ky);
        limb([[d * 3, -4 + i], [kx, ky]], 2, C('#7663a4'));
        at(kx, ky, a, () => { mass(poly([[-1.6, -2.1], [l * 0.45, -2.9, l + 1, 0], [l * 0.45, 2.5, -1.6, 1.8]]), C(i % 2 ? '#a88be0' : '#8f74cc'), -1, -3, l, 6, { lw: 1.2, s: 1 }); strokes(W ? '#fff' : 'rgba(255,140,184,0.75)', 0.8, () => { ctx.moveTo(1, 0.3); ctx.lineTo(l * 0.7, 0.2); }); });
      };
      const open = o > 0.45; for (const d of [-1, 1]) for (const i of open ? [3, 2, 1, 0] : [0, 1]) leg(d, i);
      if (o > 0.3 && !W) { ctx.save(); ctx.translate(0, 3); halo(20, '#ff6a9a', 0.35 * o); ctx.restore(); }
      mass(poly([[0, -15], [7.4, -13, 8.6, -5], [8.4, 1.6, 0, 3], [-8.4, 1.6, -8.6, -5], [-7.4, -13, 0, -15]]), C('#6a57a4'), -8.6, -15, 17.2, 18, { lw: 1.5 });
      strokes(W ? '#fff' : 'rgba(255,150,196,0.55)', 1, () => { for (const x of [-4.8, 0, 4.8]) { ctx.moveTo(x * 0.4, -13); ctx.quadraticCurveTo(x * 1.35, -7, x, 0); } });
      form(poly([[-7.4, -10.4], [-6, -16, 0, -16.4], [6, -16, 7.4, -10.4], [5, -8.4, 3.6, -11], [1.8, -7.8, 0, -11], [-1.8, -7.8, -3.6, -11], [-5, -8.4, -7.4, -10.4]]), C('#a9b86a'), -7, -16, 14, 8, { lw: 1.2 });   // 꽃받침
      mass(poly([[-6.8, 2], [-6, -3, 0, -3], [6, -3, 6.8, 2], [6, 8.4, 0, 9.4], [-6, 8.4, -6.8, 2]]), C('#f0719c'), -7, -3, 14, 12, { lw: 1.4, shade: 'rgba(90,10,70,0.4)' });
      for (const d of [-1, 1]) form(poly([[d * 1, 7.6], [d * 5, 7.2], [d * (2 + o * 2.4), 12 + o * 2]]), C('#fff0dc'), -5, 7, 10, 6, { lw: 1 });
      for (const [x, y, r] of [[-2.7, 3.4, 2.2], [2.7, 3.4, 2.2], [-4.9, 0.2, 1.1], [4.9, 0.2, 1.1]]) { if (!W) dots('#2c1030', [[x, y, r + 0.6]]); spore(e, t, x, y, r * (0.85 + o * 0.2), r * 0.62, x > 0 ? -0.45 : 0.45, '#ffe27a', W, 0.2); }
      if (!open) for (const d of [-1, 1]) { leg(d, 3); leg(d, 2); }
    },
    // 포자나방: 삭은 나뭇잎 날개와 긴 꼬리 자락. 쫓아올 때 감겨 있던 날개 눈이 뜨임
    F(e, t, C, W) {
      const fl = Math.sin(t * (e.aggro ? 26 : 13) + e.hx), sq = 0.76 + 0.24 * fl, op = ease(e, 'op', e.aggro ? 1 : 0, 10);
      ctx.rotate(Math.max(-0.25, Math.min(0.25, e.vx * 0.0016)) * e.dir);
      for (const d of [-1, 1]) {
        ctx.save(); ctx.scale(d * sq, 1); ctx.rotate(-fl * 0.16);
        const w1 = Math.sin(t * 5 + d + e.hx) * 2, w2 = Math.sin(t * 5 - 1 + d + e.hx) * 3;
        mass(poly([[1, 1], [9, 1, 12, 7], [13, 10, 10, 12], [9.4, 16, 12.6 + w2, 20.6], [8 + w1, 18.6, 6.4, 13.6], [2, 11, 1, 4]]), C('#9b83c4'), 1, 1, 13, 24, { lw: 1.4, s: 2 });
        const fore = poly([[1, -2], [4, -12, 15, -16], [20, -17.4, 24, -14.6], [21.4, -11.8, 22.4, -8.6], [18.6, -7.6, 18.8, -3.6], [15, -3.4, 13.6, 1], [8, 4, 1, 3]]);
        mass(fore, C('#dccff0'), 1, -17, 23, 20, { lw: 1.5, s: 2.6, shade: 'rgba(84,42,130,0.42)' });
        if (!W) {
          ctx.save(); fore(); ctx.clip(); strokes('rgba(124,86,172,0.85)', 3.4, () => { ctx.moveTo(14, -16.8); ctx.lineTo(24.4, -15); ctx.lineTo(22, -8); ctx.lineTo(18.6, -4); ctx.lineTo(13.6, 1.6); ctx.lineTo(7, 4); }); ctx.restore();
          strokes('rgba(104,70,150,0.6)', 0.9, () => { for (const [x, y] of [[18, -14], [17.6, -7], [11.6, 0]]) { ctx.moveTo(1.6, -0.6); ctx.quadraticCurveTo(x * 0.5, y * 0.62 - 1, x, y); } });
          // 날개 눈: 감은 눈금 → 뜬 눈
          at(12.4, -8, -0.5, () => { ctx.fillStyle = '#2b1440'; ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 0.8 + 3 * op, 0, 0, 7); ctx.fill(); if (op > 0.2) { ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.ellipse(0, 0, 2.5, 2.5 * op, 0, 0, 7); ctx.fill(); dots('#ffe9b0', [[0.7, -0.8, 1 * op]]); } });
        }
        ctx.restore();
      }
      mass(poly([[-3.6, 3], [-4.6, 10, 0, 15], [4.6, 10, 3.6, 3]]), C('#7a5684'), -4.5, 3, 9, 12, { lw: 1.3 });
      strokes(W ? '#fff' : 'rgba(255,225,235,0.45)', 1, () => { for (let i = 0; i < 3; i++) { ctx.moveTo(-3 + i * 0.6, 6 + i * 2.5); ctx.quadraticCurveTo(0, 7.4 + i * 2.5, 3 - i * 0.6, 6 + i * 2.5); } });
      // 고사리 더듬이
      for (const d of [-1, 1]) at(d * 2, -6.6, d * (0.5 + fl * 0.05) - Math.PI / 2, () => { const fern = () => { ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -1.6 * d, 13, 2.6 * d); for (const x of [3.4, 5.8, 8.2, 10.6]) { const y = (-1.6 * 2 * (x / 13) * (1 - x / 13) + 2.6 * (x / 13) ** 2) * d; ctx.moveTo(x, y); ctx.lineTo(x + 1.6, y - 2.6 * d); ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 1.8 * d); } }; strokes(INK, 2.8, fern); strokes(C('#ffe6b4'), 1.1, fern); });
      // 털깃: 성나면 부풀음
      const R = 7.4 + op * 1.5, ruff = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = i % 2 ? R : R * 0.76; ruff.push([Math.cos(a) * r, 1 + Math.sin(a) * r * 0.8]); }
      mass(poly(ruff), C('#fbeed6'), -R, -R * 0.8, R * 2, R * 1.7, { lw: 1.3, shade: 'rgba(120,70,120,0.36)' });
      mass(poly([[-5, -1], [-6, -9, 0, -9.4], [6, -9, 5, -1], [3, 2.6, 0, 2.6], [-3, 2.6, -5, -1]]), C('#6c4488'), -5.4, -9, 11, 12, { lw: 1.3 });
      for (const d of [-1, 1]) spore(e, t, d * 2.4 + 0.5, -2.8, 2.3, 1.2 + op * 0.7, d * (0.3 + op * 0.22) * -1, e.aggro ? '#ff8a4a' : '#ffe9b0', W, 0.1 + op * 0.25);
    },
    // 포자꽃: 물을 머금은 벌레잡이통. 통 속 빛물이 차오르면 뚜껑이 열리며 뱉음 (수위 = 남은 시간)
    S(e, t, C, W) {
      const p = spitPump(e.t), k = p / 3.4, fill = Math.min(1, 0.18 + e.t / 1.9 * 0.82), sw = Math.sin(t * 1.6 + e.hx) * 0.03;
      for (const [a, l, c] of [[-2.8, 17, '#3f7a4a'], [-0.34, 16, '#3f7a4a'], [-2.35, 12, '#67a857'], [-0.8, 11, '#67a857']]) at(0, -1, a + sw, () => { mass(blade(l, 4), C(c), 0, -4, l, 8, { lw: 1.2, s: 1 }); strokes(W ? '#fff' : 'rgba(225,255,200,0.45)', 0.8, () => { ctx.moveTo(1, 0); ctx.lineTo(l * 0.8, 0); }); });
      strokes(C(INK), 3, () => { ctx.moveTo(-8, -12); ctx.bezierCurveTo(-18, -13, -19, -22, -13.6, -22.4); ctx.bezierCurveTo(-10.6, -22, -12, -18, -14.4, -19); }); strokes(C('#8cc25c'), 1.4, () => { ctx.moveTo(-8, -12); ctx.bezierCurveTo(-18, -13, -19, -22, -13.6, -22.4); ctx.bezierCurveTo(-10.6, -22, -12, -18, -14.4, -19); });
      ctx.rotate(sw - k * 0.07); const b = 1 + k * 0.12; ctx.scale(b, 1 + k * 0.03);
      // 뚜껑 (뒤쪽 경첩)
      const lid = () => at(-5.4, -26.6, -0.42 - k * 0.75, () => { mass(poly([[-1, 1.6], [2, -5.6, 11, -6], [18, -5.4, 20.4, 0.4], [15, 2.8, 9, 2.4], [3, 2.8, -1, 1.6]]), C('#f0567e'), -1, -6, 21, 9, { lw: 1.5, s: 1.8 }); strokes(W ? '#fff' : 'rgba(255,190,205,0.6)', 0.9, () => { ctx.moveTo(0.6, 0.6); ctx.quadraticCurveTo(9, -3, 18.4, -0.4); ctx.moveTo(6, -1.2); ctx.lineTo(9, -4.6); ctx.moveTo(10.4, -1.6); ctx.lineTo(13.6, -4.2); }); });
      lid();
      const pot = poly([[-6.4, -26], [-6, -20, -9, -15], [-13.4, -9, -8.6, -3.4], [-5, 0, 0, 0], [6.4, 0, 9.4, -4.4], [12.4, -10, 10.4, -18], [5, -22, -6.4, -26]]);
      mass(pot, C('#b4de62'), -12, -26, 23, 26, { lw: 1.7, s: 3.4 });
      if (!W) {
        ctx.save(); pot(); ctx.clip(); const y = -1 - fill * 19, wv = x => y + Math.sin(t * 4 + x * 0.5) * 0.7;
        const g = ctx.createLinearGradient(0, y, 0, 0); g.addColorStop(0, `rgba(240,255,140,${0.55 + k * 0.4})`); g.addColorStop(1, `rgba(176,232,72,${0.25 + k * 0.3})`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-14, 1); for (let x = -14; x <= 14; x += 2) ctx.lineTo(x, wv(x)); ctx.lineTo(14, 1); ctx.fill();
        strokes('rgba(150,34,74,0.62)', 1, () => { for (const x of [-6, -1.4, 3.6, 8]) { ctx.moveTo(x * 0.6 + 1, -25); ctx.quadraticCurveTo(x * 1.5, -14, x * 0.7, -1); } });
        dots('rgba(150,34,74,0.55)', [[-6.8, -10, 1.3], [-2, -6.6, 1], [2, -13, 1.2], [6.6, -8, 1.3], [-3.6, -16.6, 1]]); dots('rgba(255,255,220,0.85)', [0, 1, 2].map(i => { const u = (t * 0.6 + i / 3) % 1; return [-4 + i * 4, -2 - u * (fill * 17), 0.9]; }));
        ctx.restore();
      }
      // 입: 뚜껑 그늘 아래 눈 둘
      at(2.6, -22, 0.42, () => {
        mass(ell(0, 0, 10.4, 6.4 + k), C('#ef6f88'), -10.4, -7, 21, 14, { lw: 1.5, s: 1.6 });
        ctx.fillStyle = W ? '#fff' : '#321226'; ctx.beginPath(); ctx.ellipse(0.3, 0, 7.8, 4.2 + k * 1.1, 0, 0, 7); ctx.fill();
        if (!W && k > 0.05) { ctx.save(); ctx.scale(1, 0.7); halo(9 + k * 8, '#e9ff8c', k * 0.95); ctx.restore(); }
        for (const [x, a] of [[-3, 0.3], [3.4, -0.3]]) spore(e, t, x, -0.9, 2.5 - k * 0.5, 1.6 - k * 0.6, a, '#f4ff9a', W, 0.2);
        for (const x of [-5.6, -1.8, 2, 5.8]) form(poly([[x - 1.3, 4.6 + k - Math.abs(x) * 0.3], [x, 2.6 + k - Math.abs(x) * 0.2], [x + 1.3, 4.6 + k - Math.abs(x) * 0.3]]), C('#fff3dc'), x - 1, 0, 3, 3, { lw: 0.8 });
      });
      hypha(e, t, [[-10.4, -7, 2.9, 6], [10.6, -8, -0.4, 6], [10.4, -5.6, 0.1, 5]]);
    },
    // 바람개비 씨앗: 도는 홀씨 우산에 매달린 떠돌이. 우산살이 진짜로 앞뒤로 돎
    Q(e, t, C, W) {
      const spin = t * 3.4 + e.hx, tilt = Math.max(-0.45, Math.min(0.45, e.vx * 0.004)) * e.dir, bob = Math.sin(t * 2.4 + e.hx);
      ctx.rotate(tilt); const n = 11, hy = -7.5, tips = [];
      for (let i = 0; i < n; i++) { const a = spin + i / n * Math.PI * 2; tips.push([Math.cos(a) * 16.5, hy - 9 + Math.sin(a) * 3.6 + bob * 0.5, Math.sin(a)]); }
      if (!W) { ctx.fillStyle = 'rgba(255,250,230,0.14)'; ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(-17, hy - 9); ctx.quadraticCurveTo(0, hy - 19, 17, hy - 9); ctx.fill(); }
      const ray = ([x, y, z]) => {
        const f = 0.62 + 0.38 * z, a = Math.atan2(y - hy, x), q = () => { ctx.moveTo(0, hy); ctx.quadraticCurveTo(x * 0.5, hy - 2.4, x, y); };
        ctx.globalAlpha = W ? 1 : 0.6 + 0.4 * Math.max(0, z); strokes(INK, 2, q); strokes(C('#f7edd0'), 0.9, q);
        const r = 2.7 + z * 0.4; dots(INK, [[x, y, r + 1]]);   // 솜뭉치와 잔털
        strokes(C('rgba(255,250,232,0.75)'), 0.7, () => { for (let j = 0; j < 8; j++) { const b = a + j / 8 * Math.PI * 2; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * (r + 2.2), y + Math.sin(b) * (r + 2)); } });
        dots(C(z > -0.2 ? '#fffdf0' : '#cfc6b6'), [[x, y, r]]); if (!W) dots('rgba(150,120,150,0.35)', [[x + 0.8, y + 0.9, r * 0.6]]); ctx.globalAlpha = 1;
      };
      tips.sort((a, b) => a[2] - b[2]).forEach(ray);
      at(0, hy + 1, -tilt * 0.8 + Math.sin(t * 2 + e.hx) * 0.07, () => {   // 매달린 씨앗은 진자처럼 흔들림
        limb([[0, -1], [1.2, 3, 0, 6]], 1.5, C('#a5b45c'));
        form(ell(0, -0.6, 2.6, 1.8), C('#c9d67a'), -2.6, -2.4, 5.2, 3.6, { lw: 1 });
        for (const d of [-1, 1]) limb([[d * 4, 9], [d * 6.6, 5.6], [d * 1.4, 2.6 + (d > 0 ? 1.4 : 0)]], 1.3, C('#8a5a3c'));
        mass(poly([[0, 4], [7.4, 5, 6.8, 11], [6, 16, 1.4, 19], [0, 23, -3.4, 22.4], [-2, 20.6, -2.6, 18.4], [-6.4, 15.4, -6.8, 11], [-7.4, 5, 0, 4]]), C('#d2905a'), -7, 4, 14, 18, { lw: 1.5, s: 2.4 });
        strokes(W ? '#fff' : 'rgba(66,30,20,0.6)', 0.9, () => { for (const x of [-4.4, 4.6]) { ctx.moveTo(x * 0.6, 5.2); ctx.quadraticCurveTo(x * 1.3, 11, x * 0.3, 17.4); } });
        if (!W) { ctx.fillStyle = '#371a18'; ctx.beginPath(); ctx.ellipse(1.2, 11, 5, 3.7, 0, 0, 7); ctx.fill(); }
        spore(e, t, 1.6, 11, 3.6, 2.1, 0, '#ffe27a', W, 0.35);
      });
    },
    // 솔방울 투척꾼: 솔방울 비늘 도롱이를 걸친 심술쟁이. 던지기 전 도롱이가 우산처럼 펼쳐짐
    Z(e, t, C, W) {
      const p = e.st === 'puff' ? Math.min(1, e.t / 0.4) : 0, sh = p ? Math.sin(t * 55) * p * 0.8 : 0, br = Math.sin(t * 2.4 + e.hx) * 0.5;
      ctx.translate(sh, 0);
      for (const d of [-1, 1]) { limb([[d * 4, -7], [d * 4.6, -0.9]], 2, C('#6b4630')); limb([[d * 4.6 - 1, -0.9], [d * 4.6 + 3.6, -0.9]], 1.6, C('#6b4630')); }
      ctx.translate(0, br * 0.4 - p * 2.4);
      // 뒷손
      limb([[-7, -15], [-14 - p, -13 - p * 5], [-17, -8 - p * 13]], 1.8, C('#b07a50'));
      const rows = [[-8.6, 11.6, 6, 8.6], [-14, 9.8, 5, 8], [-19.4, 7.4, 4, 7.2]];
      rows.forEach(([y, half, n, l], r) => {
        form(ell(0, y - 1, half + 1, 5), C('#4a2c20'), -half, y - 6, half * 2, 10, { lw: 1.4 });
        for (const back of [1, 0]) for (let i = 0; i < n; i++) { if ((i % 2) !== back) continue; const u = i / (n - 1) * 2 - 1, a = Math.PI / 2 - u * (0.55 + p * 0.85) + Math.sin(t * 2.4 + i + r) * 0.03;
          at(u * half, y - 2, a, () => { const L = l + p * 3.6; mass(poly([[-2.4, -2.9], [L * 0.5, -4.4, L, -1], [L + 1.4, 0], [L, 1], [L * 0.5, 4.4, -2.4, 2.9]]), C(['#c4824e', '#d6945a', '#e4a768'][r]), -2, -4, L + 2, 8, { lw: 1.2, s: 1.2 }); strokes(W ? '#fff' : 'rgba(255,226,160,0.85)', 1.2, () => { ctx.moveTo(L - 0.6, -1.4); ctx.lineTo(L + 0.4, 0); ctx.lineTo(L - 0.6, 1.4); }); }); }
      });
      // 고깔 아래 얼굴
      form(poly([[-6, -25], [-6, -17, 3, -16.4], [11, -17, 11, -25]]), C('#2c1618'), -6, -26, 17, 10, { lw: 1.3, light: 'rgba(0,0,0,0)' });
      for (const [x, a] of [[1.2, 0.32], [7, -0.32]]) spore(e, t, x, -20.4, 2.7 + p * 0.4, 1.5 + p * 0.7, a, p ? '#ff7a3c' : '#ffd35c', W, 0.35 + p * 0.3);
      mass(poly([[-9.4, -22.4], [-6, -31, 0, -37], [2, -39.4, 5, -38.4], [4.4, -36.4, 6, -34], [11, -29, 14.6, -22.6], [8, -25.4, 2.4, -24.4], [-3.6, -25.6, -9.4, -22.4]]), C('#c07e4e'), -9, -38, 24, 16, { lw: 1.6, s: 2.8 });
      strokes(W ? '#fff' : 'rgba(58,26,20,0.65)', 1, () => { for (const [y, x0, x1] of [[-33.6, -2.4, 6], [-28.8, -5.4, 10]]) { ctx.moveTo(x0, y); const n = 3; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; ctx.quadraticCurveTo((a + b) / 2, y + 4.4, b, y); } } });
      hypha(e, t, [[4, -38, -2.3, 6], [3.6, -37.4, -0.9, 5]]);
      // 던지는 손: 솔잎 셋을 부채처럼
      const hx = 14 - p * 3, hy = -10 - p * 17; for (const a of [-0.42, 0, 0.42]) at(hx, hy, -1.1 - p * 0.45 + a * (0.5 + p * 0.7), () => form(blade(9 + p * 6, 2.3, 0.3), C('#ffe48e'), 0, -2, 12, 4, { lw: 0.9, shade: 'rgba(160,90,20,0.25)' }));
      limb([[8, -15], [14.6, -13 - p * 6], [hx, hy]], 1.9, C('#b07a50'));
    },
    // 바람새: 버들잎 날개깃을 부채처럼 접고 펴는 새. 예고 땐 활짝, 급강하 땐 화살 하나로 접힘
    V(e, t, C, W) {
      const tele = e.st === 'tele', dive = e.st === 'dive', hot = tele || dive, o = ease(e, 'op', tele ? 1 : 0, 20), dv = ease(e, 'dv', dive ? 1 : 0, 24), flick = tele && Math.floor(t * 14) % 2 === 0 && !W;
      if (dive) ctx.rotate(Math.atan2(e.vy, Math.abs(e.vx))); else ctx.rotate(tele ? 0.32 : -0.08 + Math.sin(t * 2) * 0.05);
      const fl = Math.sin(t * 8 + e.hx), mix = window.ART.mix;
      const wing = back => {
        const n = dv > 0.5 ? 3 : 5;
        for (let i = 0; i < n; i++) { const u = i / (n - 1), id = -1.75 - u * 1.05 + (fl * (0.75 - u * 0.2) - 0.1), up = -0.95 - u * 1.75 + Math.sin(t * 40) * 0.03, dn = Math.PI + 0.1 - (u - 0.4) * 0.34; let a = id + (up - id) * o; a += ((a > 0 ? dn : dn - Math.PI * 2) - a) * dv;
          const l = (22 - Math.abs(u - 0.25) * 9) * (1 + o * 0.16 + dv * 0.2), c = mix(back ? '#4668a0' : '#5f8cc8', back ? '#6d94c4' : '#b2d4f6', u);
          at((back ? 2.6 : -0.6) - u * 3.4, -3 + u * 1.4, a, () => { mass(blade(l, 3.7, 0.55), C(flick ? mix(c, '#fff4c8', 0.6) : c), 0, -3.6, l, 7.2, { lw: 1.1, s: 1.1 }); strokes(W ? '#fff' : 'rgba(255,244,200,0.75)', 1, () => { ctx.moveTo(l * 0.62, 0); ctx.lineTo(l * 0.94, 0); }); }); }
      };
      wing(true);
      for (const d of [-1, 1]) { const w = Math.sin(t * 5 + d) * (dive ? 0.5 : 3), y = d * (3.4 - dv * 2) + w; strokes(C(INK), 3, () => { ctx.moveTo(-7, d); ctx.quadraticCurveTo(-16, d * 2 + w * 0.4, -25, y); }); strokes(C('#ffd98a'), 1.2, () => { ctx.moveTo(-7, d); ctx.quadraticCurveTo(-16, d * 2 + w * 0.4, -25, y); }); at(-24, y, Math.PI - d * 0.14, () => mass(blade(9, 3, 0.45), C('#4f78ac'), 0, -3, 9, 6, { lw: 1.2, s: 1 })); }
      for (const [a, l] of [[2.6, 9 + o * 3], [2.95, 11 + o * 3], [3.3, 8]]) at(7, -6, a + o * 0.35, () => form(blade(l, 1.9), C('#f2a54a'), 0, -2, l, 4, { lw: 1.1 }));
      const body = poly([[-10, 1.4], [-6, -7.6, 3, -7.8], [9, -10.4, 13.6, -6], [15.4, -3.4, 14, -0.6], [11, 6.6, 1.6, 7], [-6, 7, -10, 1.4]]);
      mass(body, C('#86aede'), -10, -9, 25, 16, { lw: 1.6, s: 2.4 });
      if (!W) { ctx.save(); body(); ctx.clip(); ctx.fillStyle = '#fbf3e2'; ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(6, 0.4, -9, 4); ctx.lineTo(-6, 9); ctx.lineTo(14, 9); ctx.fill(); ctx.fillStyle = 'rgba(60,40,100,0.26)'; ctx.beginPath(); ctx.ellipse(1, 8, 12, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#26365c'; ctx.beginPath(); ctx.moveTo(16, -4); ctx.quadraticCurveTo(10, -9.4, 3.4, -4.6); ctx.quadraticCurveTo(8.6, -0.2, 16, -0.6); ctx.fill(); ctx.restore(); body(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); }
      mass(poly([[13.4, -5], [19, -5, 23.6, 0.4], [18, -0.6, 13.6, 0]]), C('#f2a54a'), 13, -5, 10, 6, { lw: 1.3 });
      spore(e, t, 9.6, -3.8, hot ? 3 : 2.5, hot ? 1.7 : 1.4, 0.18, hot ? '#ff5a3c' : '#ffe9a8', W, hot ? 0.5 : 0.15);
      wing(false);
      if (dive) strokes('rgba(240,248,255,0.5)', 1.4, () => { for (const y of [-11, 0, 10]) { ctx.moveTo(-26, y); ctx.lineTo(-46 - Math.abs(y), y); } });
    },
    // 늪장어: 물속에선 미끼 등불과 눈빛만. 뛰어오를 때 턱을 활짝 벌리고 목의 산호빛 아가미를 편다
    E(e, t, C, W) {
      if (e.st === 'under') { const bl = Math.sin(t * 1.7 + e.hx) > 0.92, ly = -9 + Math.sin(t * 2.2 + e.hx) * 1.6; ctx.globalAlpha = 0.2; ctx.fillStyle = '#04120e'; ctx.beginPath(); ctx.ellipse(-8, 2, 25, 5.5, Math.sin(t) * 0.06, 0, 7); ctx.fill(); ctx.globalAlpha = 0.55; strokes('#9fdc9a', 1, () => { ctx.moveTo(4, -2); ctx.quadraticCurveTo(8, -11, 16, ly); }); ctx.save(); ctx.translate(16, ly); halo(11, '#ffe27a', 0.6); ctx.restore(); ctx.globalAlpha = 0.95; dots('#fff0b0', [[16, ly, 1.9]]); if (!bl) { spore(e, t, 1.4, -1, 2.4, 1.3, 0.3, '#d8ff7a', W, 0.4); spore(e, t, 9.4, -1, 2.4, 1.3, -0.3, '#d8ff7a', W, 0.4); } ctx.globalAlpha = 1; return; }
      const N = 14, wv = i => Math.sin(t * 17 - i * 0.62) * i * 0.6, X = i => 9 - i * 3.6, R = i => (i < 3 ? 5.6 + i * 0.7 : 7 * (1 - (i - 3) / (N - 2.6)) + 0.6), body = s => { const a = []; for (let i = 0; i < N; i++) a.push([X(i), wv(i) + s * R(i)]); return a; };
      const top = body(-1), bot = body(1).reverse(), k = Math.min(1, e.t / 0.95), jaw = 0.1 + 0.62 * Math.max(0, Math.sin(Math.min(1, k * 1.25) * Math.PI)), fin = [[top[2][0], top[2][1]]];
      for (let i = 2; i < N - 1; i++) fin.push([(top[i][0] + top[i + 1][0]) / 2 - 3, top[i][1] - 8 + (i % 2) * 2, top[i + 1][0], top[i + 1][1]]);
      form(poly([...fin, ...body(0).slice(2).reverse()]), C('#ff9a72'), -38, -12, 46, 14, { lw: 1.2, light: 'rgba(255,236,190,0.5)', shade: 'rgba(150,30,70,0.35)' });
      const tl = [X(N - 1), wv(N - 1)]; mass(poly([[tl[0] + 4, tl[1] - 1], [tl[0] - 4, tl[1] - 9, tl[0] - 14, tl[1] - 8], [tl[0] - 8, tl[1], tl[0] - 13, tl[1] + 8], [tl[0] - 4, tl[1] + 7, tl[0] + 4, tl[1] + 1]]), C('#ff9a72'), tl[0] - 14, tl[1] - 8, 18, 16, { lw: 1.2 });
      mass(poly([[10, -6], ...top, ...bot, [10, 6]]), C('#4f9a80'), -38, -8, 50, 16, { lw: 1.6, s: 2.6 });
      if (!W) { strokes('rgba(220,255,190,0.35)', 2, () => { for (let i = 2; i < N - 1; i++) i === 2 ? ctx.moveTo(X(i), wv(i) + R(i) * 0.55) : ctx.lineTo(X(i), wv(i) + R(i) * 0.55); }); for (let i = 2; i < N - 1; i++) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 9 - i); dots('#e2ff8a', [[X(i), wv(i) - 0.6, 1.9 - i * 0.08]]); } ctx.globalAlpha = 1; }
      // 목 아가미 깃
      const gill = s => { for (const [a, l] of [[2.2, 12], [2.62, 14], [3.0, 11]]) at(5, s * 3.4, s * -(a + Math.sin(t * 12 + a) * 0.1), () => { mass(blade(l, 2.7, 0.5), C('#ff8a76'), 0, -3, l, 6, { lw: 1.1, s: 0.8, shade: 'rgba(150,20,70,0.35)' }); strokes(W ? '#fff' : 'rgba(255,240,210,0.7)', 0.8, () => { ctx.moveTo(2, 0); ctx.lineTo(l * 0.8, 0); }); }); };
      gill(1);
      // 입: 아래턱 → 입속 → 위턱
      if (!W) { ctx.fillStyle = '#5c1530'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6 + Math.cos(jaw) * 15, Math.sin(jaw) * 15); ctx.lineTo(6 + Math.cos(jaw * 0.5) * 17, -Math.sin(jaw * 0.5) * 17); ctx.fill(); }
      at(5, 2, jaw, () => { mass(poly([[-3, 0], [8, -1.6, 17, -1.8], [17.4, 2, 10, 5], [2, 7, -4, 4]]), C('#57937a'), -3, -2, 20, 8, { lw: 1.5, s: 1.6 }); for (const x of [6, 10.4, 14.6]) form(poly([[x - 1.4, -1], [x + 0.4, -5.4], [x + 1.4, -1.2]]), C('#fff4dc'), x - 1, -5, 3, 4, { lw: 0.9 }); });
      at(5, -1, -jaw * 0.5, () => { for (const x of [8.4, 12.8, 17]) form(poly([[x - 1.4, 1], [x + 0.2, 5.8], [x + 1.4, 0.8]]), C('#fff4dc'), x - 1, 1, 3, 4, { lw: 0.9 }); mass(poly([[-5, 2], [-7, -5, 0, -8.4], [8, -10.6, 15, -5], [20.6, -2, 20, 1.6], [12, 2.6, 4, 2]]), C('#5cab8c'), -6, -10, 26, 12, { lw: 1.6, s: 2.2 });
        if (!W) dots('#1f3a38', [[7.4, -4, 3.7, 0.86]]); spore(e, t, 7.8, -4, 3.3, 2, 0.2, '#ffe27a', W, 0.45);
        const lx = 17 + Math.sin(t * 6) * 1.2, ly = -16; strokes(INK, 2.6, () => { ctx.moveTo(5, -8.4); ctx.quadraticCurveTo(8, -18, lx, ly); }); strokes(C('#7cc49a'), 1.1, () => { ctx.moveTo(5, -8.4); ctx.quadraticCurveTo(8, -18, lx, ly); }); if (!W) { ctx.save(); ctx.translate(lx, ly); halo(12, '#ffe27a', 0.6); ctx.restore(); } form(ell(lx, ly, 2.5, 2.5), C('#fff0a8'), lx - 2, ly - 2, 5, 5, { lw: 1 }); });
      gill(-1);
    },
    // 반딧불 해파리: 물에 뜬 초롱꽃. 비치는 꽃잎 속에 갇힌 반딧불이가 맴돌며 빛을 냄
    J(e, t, C, W) {
      const p = Math.sin(e.t * 2.6), sx = 1 - p * 0.13, sy = 1 + p * 0.12, ox = Math.sin(t * 1.9 + e.hx) * 5.6, oy = -6 + Math.sin(t * 2.7 + e.hx) * 1.2;
      if (!W) { ctx.save(); ctx.translate(0, -2); halo(29, '#deffa0', 0.4 + p * 0.1); ctx.restore(); }
      ctx.rotate(Math.max(-0.3, Math.min(0.3, e.vx * 0.005)) * e.dir);
      // 꽃술 리본: 끝으로 갈수록 가늘어지는 띠
      const rib = (x, l, w, c, i) => { const n = 9, a = [], b = []; for (let k = 0; k <= n; k++) { const u = k / n, X = x * sx * (1 + u * 0.25) + Math.sin(t * 3 + i * 1.7 - k * 0.75) * (0.4 + u * 4), Y = 2 + u * l * (1 - p * 0.14), r = w * (1 - u) * (0.75 + 0.35 * Math.sin(k * 2.2 + t * 4)) + 0.3; a.push([X - r, Y]); b.unshift([X + r, Y]); } form(poly([...a, ...b]), C(c), x - 4, 2, 8, l, { lw: 1.1 }); };
      rib(-8.6, 18, 1.7, '#6fc7ae', 0); rib(8.6, 19, 1.7, '#6fc7ae', 1); rib(-3.4, 25, 2.5, '#b9f2c8', 2); rib(3.8, 22, 2.5, '#b9f2c8', 3);
      ctx.save(); ctx.scale(sx, sy);
      // 안쪽 치마
      form(poly([[-10, 0], [-12, 5, -8, 7], [-6.4, 4.4, -4.6, 5.4], [-2.4, 9, 0, 6], [2.4, 9, 4.6, 5.4], [6.4, 4.4, 8, 7], [12, 5, 10, 0]]), C('#3f8f80'), -11, 0, 22, 8, { lw: 1.2 });
      const bell = poly([[-6.4, -14], [-13.4, -10, -14.6, 0], [-16.4, 3, -18, 4.6], [-12, 6.6, -9, 3], [-6, 7.6, -3, 3.4], [0, 7.8, 3, 3.4], [6, 7.6, 9, 3], [12, 6.6, 18, 4.6], [16.4, 3, 14.6, 0], [13.4, -10, 6.4, -14]]);
      if (!W) { ctx.fillStyle = 'rgba(16,44,48,0.55)'; bell(); ctx.fill(); }
      ctx.globalAlpha = W ? 1 : 0.6; mass(bell, W ? '#fff' : '#7fd6b8', -17, -14, 34, 20, { line: false, s: 3, light: 'rgba(240,255,225,0.75)' }); ctx.globalAlpha = 1;
      if (!W) {
        ctx.save(); bell(); ctx.clip(); ctx.translate(ox, oy); halo(13, '#fbffb4', 0.95); ctx.restore();
        strokes('rgba(226,255,226,0.55)', 1, () => { for (const x of [-10, -5, 0, 5, 10]) { ctx.moveTo(x * 0.45, -14); ctx.quadraticCurveTo(x * 1.25, -7, x * 1.2, 2.4); } });
        // 갇힌 반딧불이
        at(ox, oy, Math.cos(t * 1.9 + e.hx) * 0.5, () => { ctx.fillStyle = 'rgba(36,60,44,0.55)'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0.6, d * 2, 2.3, 1, d * (0.5 + Math.sin(t * 40) * 0.3), 0, 7); ctx.fill(); } dots('#2f4a38', [[1, 0, 1.7, 0.7]]); dots('#ffffe0', [[-1.6, 0, 1.9, 0.9]]); });
      }
      bell(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
      // 꽃받침과 꼭지
      strokes(C(INK), 3.2, () => { ctx.moveTo(0, -17); ctx.quadraticCurveTo(0, -23, 5, -23.4); }); strokes(C('#5f9a5e'), 1.4, () => { ctx.moveTo(0, -17); ctx.quadraticCurveTo(0, -23, 5, -23.4); });
      mass(poly([[-10.4, -8], [-8, -15, 0, -18.4], [8, -15, 10.4, -8], [7, -9.6, 5, -12.4], [3, -8.6, 0, -8.2], [-3, -8.6, -5, -12.4], [-7, -9.6, -10.4, -8]]), C('#5f9a5e'), -10, -18, 20, 13, { lw: 1.4, s: 1.8 });
      ctx.restore();
      if (e.aggro || W) for (const d of [-1, 1]) spore(e, t, d * 5 + 1, 0.4, 2.2, 1.2, d * -0.35, '#1c3a30', W, 0);
      else for (const d of [-1, 1]) strokes('#1c3a30', 1.2, () => { ctx.moveTo(d * 5 - 1, -0.6); ctx.quadraticCurveTo(d * 5 + 1, 1.2, d * 5 + 3, -0.6); });
    },
    // 숯덩이벌레: 달아오른 속불을 숯 조각이 감싼 벌레. 쓰러지면 조각이 벌어지며 속불이 드러남
    A(e, t, C, W) {
      const fuse = e.st === 'fuse', k = fuse ? Math.min(1, e.t / FUSE) : 0, ph = t * 8 + e.hx, bl = fuse && Math.floor(e.t * (8 + k * 22)) % 2 === 0, br = 0.5 + 0.5 * Math.sin(t * 3 + e.hx), op = 0.9 + br * 0.35 + k * 5.4, sh = fuse ? Math.sin(t * 70) * (0.5 + k) : 0;
      if (!W) { ctx.save(); ctx.translate(-1, -11); halo(25 + k * 28, bl ? '#ffd07a' : '#ff7a2c', 0.32 + k * 0.5); ctx.restore(); }
      for (let i = 0; i < 4; i++) { const [dx, dy] = fuse ? [Math.sin(t * 50 + i) * 1.2, 0] : gait(ph, i, 4, 3, 2.8), lx = -10 + i * 6.4; limb([[lx, -7], [lx - 2.6 + dx * 0.3, -4.6 + dy], [lx + dx, -0.9 + dy]], 2.5, C('#4a3434')); }
      ctx.translate(sh, 0);
      // 머리: 부지깽이 같은 턱
      ctx.save(); ctx.translate(k * 3, k * -1);
      for (const y of [-3.4, -7]) form(poly([[15, y - 1.6], [21.4, y - 1.4], [23, y + (y < -5 ? 2.4 : -1.4)], [19, y + 1.4], [15, y + 1.6]]), C('#7a625c'), 15, y - 2, 8, 4, { lw: 1.1 });
      mass(poly([[8, -12], [14, -14.6], [19, -10.4], [18.6, -4], [13, -1.8], [7, -4]]), C('#84696a'), 7, -14, 12, 12, { lw: 1.6, s: 2 });
      spore(e, t, 14.4, -8.2, 3.1, fuse ? 2.3 : 1.7, 0.16, fuse ? '#fff0c0' : '#ffc04a', W, 0.5);
      ctx.restore();
      // 속불
      const core = poly([[-14, -5], [-15, -15, -7, -18.6], [2, -21, 9, -14], [12, -7, 8, -3], [-4, -1, -14, -5]]);
      if (W) { core(); ctx.fillStyle = '#fff'; ctx.fill(); } else { const g = ctx.createRadialGradient(-2, -10, 1, -2, -10, 15 + k * 3); g.addColorStop(0, bl ? '#ffffff' : '#fff2b0'); g.addColorStop(0.5, bl ? '#fff0b8' : '#ffae3c'); g.addColorStop(1, '#f0501c'); ctx.save(); ctx.translate(-2, -10); ctx.scale(1 + k * 0.24, 1 + k * 0.24); ctx.translate(2, 10); core(); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); }
      // 숯 조각: 가운데에서 바깥으로 밀려남
      for (const [pts, c] of [[[[-15.4, -3.4], [-16.6, -10], [-12, -12.4], [-8, -8.6], [-9, -2.6]], '#6a5660'], [[[-15.6, -11.6], [-12, -18.4], [-6.4, -20.4], [-4.6, -14.6], [-7.6, -10], [-11.6, -13]], '#8a7079'], [[[-5.2, -20.8], [2.4, -21.4], [5, -16], [0.6, -11.6], [-3.4, -14.8]], '#9c828c'], [[[6, -15.8], [3.4, -20.6], [9, -17.4], [12.4, -10], [6.6, -8.8], [2, -11.6]], '#7c646e'], [[[-6.8, -9], [-3.6, -13], [0.4, -10], [1, -3], [-7.6, -2.4]], '#745e68'], [[[1.8, -10], [6, -7.4], [12, -8.6], [11, -2.8], [2.4, -2.4]], '#64505c']]) {
        const mx = pts.reduce((s, q) => s + q[0], 0) / pts.length, my = pts.reduce((s, q) => s + q[1], 0) / pts.length, d = Math.hypot(mx + 2, my + 10) || 1, ux = (mx + 2) / d * op, uy = (my + 10) / d * op * (my > -8 ? 0.35 : 1);
        ctx.save(); ctx.translate(ux, uy); mass(poly(pts), C(c), mx - 6, my - 6, 12, 12, { lw: 1.2, s: 1.5, light: 'rgba(255,214,190,0.55)' }); if (!W) strokes('rgba(20,10,18,0.5)', 0.8, () => { ctx.moveTo(mx - 1.6, my - 2); ctx.lineTo(mx + 0.4, my + 0.6); ctx.lineTo(mx + 2.4, my + 0.2); }); ctx.restore();
      }
      if (!W) for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i / 4) % 1; dots(hexA('#ffc06a', 0.9 * (1 - q)), [[-7 + i * 4.4 + Math.sin(t * 3 + i) * 2, -23 - q * 15 - k * 4, 1.6 * (1 - q * 0.6)]]); }
    },
    // 불티 잠자리: 꼬리에 꽈리 등불을 매단 잠자리. 떨구기 전 꼬리를 몸 아래로 말고 꽈리가 벌어짐
    T(e, t, C, W) {
      const tele = e.st === 'tele', u = ease(e, 'tu', tele ? 1 : 0, 16), fl = Math.sin(t * 46), mix = (a, b) => a + (b - a) * u, tx = mix(-17, 0), ty = mix(-1 + Math.sin(t * 3) * 1.4, 8), sw = Math.sin(t * 3.4 + e.hx) * 0.16 * (1 - u);
      const wings = back => { for (const [x, l, a] of back ? [[1, 22, -2.35], [6, 21, -1.0]] : [[-1, 24, -2.0], [4, 23, -1.35]]) at(x, -5, a + fl * (back ? -0.2 : 0.22), () => {
        ctx.globalAlpha = W ? 1 : back ? 0.6 : 0.85; mass(poly([[0, -0.8], [l * 0.3, -4.4, l * 0.72, -4.6], [l, -4, l + 1, 0], [l * 0.86, 1.4, l * 0.8, 3], [l * 0.62, 2, l * 0.5, 3.4], [l * 0.24, 2.6, 0, 1]]), W ? '#fff' : '#ffcf96', 0, -5, l, 8, { lw: 1.2, s: 1.4 });
        if (!W) { strokes('rgba(140,60,30,0.65)', 0.8, () => { ctx.moveTo(1, 0); ctx.lineTo(l * 0.95, -1); for (const q of [0.3, 0.5, 0.7]) { ctx.moveTo(l * q, -0.4); ctx.lineTo(l * (q + 0.12), -3.8); ctx.moveTo(l * q, -0.4); ctx.lineTo(l * (q + 0.1), 2); } }); strokes('#5a2a24', 2, () => { ctx.moveTo(l * 0.84, -3.8); ctx.quadraticCurveTo(l + 0.6, -3, l + 0.2, 0.2); }); } ctx.globalAlpha = 1; }); };
      wings(true);
      const mid = [mix(-10, -15), mix(-6, 4)]; limb([[0, -1], [mid[0], mid[1], tx, ty]], 3.8, C('#a44a34')); if (!W) for (const q of [0.25, 0.45, 0.65, 0.85]) { const a = 2 * q * (1 - q), b = q * q; dots('#ffb86a', [[a * mid[0] + b * tx, (1 - q) ** 2 * -1 + a * mid[1] + b * ty, 1.1]]); }
      // 꽈리
      if (!W) { ctx.save(); ctx.translate(tx, ty + 7); halo(18 + u * 12, '#ff9a3c', 0.55 + u * 0.35); ctx.restore(); }
      at(tx, ty, sw, () => {
        const o = u * 3.4; form(ell(0, 6.6 + u, 3.3 + u * 0.8, 3.3 + u * 0.8), C('#fff0a8'), -4, 3, 8, 8, { lw: 1, shade: 'rgba(240,120,20,0.5)' });
        for (const [s, c] of [[-1, '#e8622c'], [1, '#ff8438']]) at(0, 0, -s * u * 0.32, () => mass(poly([[0, -1.4], [s * 7.6, 1, s * 6.4, 7], [s * 5, 11, s * (1.4 + o * 0.3), 13], [s * 2.6, 6, 0, -1.4]]), C(c), s < 0 ? -7 : 0, -1, 7, 14, { lw: 1.3, s: 1.4 }));
        form(poly([[-3.4, 0.8], [-2, -2.6, 0, -2.6], [2, -2.6, 3.4, 0.8], [0, 1.6, -3.4, 0.8]]), C('#8a9a4a'), -3, -3, 7, 4, { lw: 1 });
      });
      strokes(C(INK), 1.5, () => { for (const x of [2, 5.4, 8]) { ctx.moveTo(x, 2.6); ctx.lineTo(x + 2.4, 5.6); ctx.lineTo(x + 0.6 + Math.sin(t * 5 + x) * 0.8, 9); } });
      mass(poly([[-4, -2], [-3, -9, 5, -9], [11, -8.6, 11, -2], [10, 4.4, 3, 4.4], [-3, 4, -4, -2]]), C('#c25a3a'), -4, -9, 15, 13, { lw: 1.6, s: 2.2 });
      wings(false);
      mass(ell(13.4, -1.8, 5.2, 5), C('#7a3430'), 8, -7, 10.4, 10, { lw: 1.4 });
      mass(ell(14.4, -3.6, 4.3, 4.1), C(tele ? '#fff0a0' : '#ffc24a'), 10, -8, 8.6, 8, { lw: 1.2, shade: 'rgba(220,70,20,0.45)' }); if (!W) { dots('rgba(130,40,20,0.55)', [[13, -2.8, 0.7], [15, -2.4, 0.7], [16.6, -3.6, 0.7], [14.4, -4.6, 0.7], [12.6, -5, 0.6]]); dots('#fffbe6', [[13.2, -5.6, 1.1, 0.8]]); }
    },
    // 서리 고슴도치: 결정을 등에 눕힌 매끈한 눈덩이. 웅크리면 결정이 떨리고, 세우면 온몸이 별처럼 벌어짐
    g(e, t, C, W) {
      const tele = e.st === 'tele', sp = e.st === 'spike', ph = t * 8 + e.hx, u = sp ? Math.min(1, e.t / 0.07) * (e.t > 1.05 ? 1 - (e.t - 1.05) * 0.7 : 1) : 0, tl = ease(e, 'tl', tele || sp ? 1 : 0, 18), jt = tele ? Math.sin(t * 64) * 1.1 : sp && e.t > 1.05 ? Math.sin(t * 60) : 0;
      ctx.translate(jt, 0);
      if (!sp && !tele) for (let i = 0; i < 4; i++) { const [dx, dy] = gait(ph, i, 4, 3, 2.6), lx = -8 + i * 5.6; limb([[lx, -5], [lx + dx, -0.9 + dy]], 3, C('#4e5688')); }
      if (!W && sp) { ctx.save(); ctx.translate(0, -12); halo(36, '#cfe0ff', 0.5 * u); ctx.restore(); }
      // 결정: 육각 기둥, 밝은 면과 어두운 면
      const cry = (x, y, a, l, w, c) => at(x, y, a, () => { form(poly([[-2, -w * 0.8], [l * 0.72, -w], [l, 0], [l * 0.72, w], [-2, w * 0.8]]), C(c), -2, -w, l, w * 2, { line: false, shade: 'rgba(0,0,0,0)', light: 'rgba(0,0,0,0)' }); if (!W) { const lit = Math.cos(a) * lightFlip > 0 ? -1 : 1; ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.beginPath(); ctx.moveTo(-2, lit * w * 0.8); ctx.lineTo(l * 0.72, lit * w); ctx.lineTo(l, 0); ctx.lineTo(l * 0.6, lit * w * 0.12); ctx.lineTo(-2, 0); ctx.fill(); } poly([[-2, -w * 0.8], [l * 0.72, -w], [l, 0], [l * 0.72, w], [-2, w * 0.8]])(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke(); });
      const Q = [[-12, -6, 3.2, 3.32, 13, 25], [-9, -10, 3.32, 2.98 + 0.72, 15, 21], [5, -12, 3.6, 5.72, 12, 21], [-6.4, -13, 3.5, 4.06, 16, 30], [2.6, -13.4, 3.56, 5.24, 14, 27], [-2, -14, 3.52, 4.66, 17, 24]];
      Q.forEach(([x, y, a0, a1, l0, l1], i) => cry(x, y, a0 + (a1 - a0) * u + (tele ? Math.sin(t * 50 + i) * 0.07 + 0.12 : Math.sin(t * 2 + i) * 0.02), l0 + (l1 - l0) * u - tl * (1 - u) * 1.5, 2.6 + u * 0.7, i % 2 ? '#7fa0e8' : '#a6c0f8'));
      // 몸: 눈 덮인 둥근 등
      const d = tl * 1.6; mass(poly([[-15, -3], [-16, -12, -7, -15 + d], [3, -17.6 + d, 9, -11 + d], [12, -7, 11, -2.6], [2, -0.8, -15, -3]]), C('#8494dc'), -15, -16, 26, 15, { lw: 1.6, s: 2.6 });
      const snow = poly([[-15.4, -7.6], [-14, -14.4, -6, -15.6 + d], [3, -18 + d, 9.6, -11 + d], [8, -8.4, 5.6, -10.4 + d], [3.4, -6.8, 0.4, -10], [-2.6, -6, -5.6, -9.6], [-8.4, -5.6, -10.6, -8.4], [-13, -5.6, -15.4, -7.6]]); mass(snow, C('#f4f8ff'), -15, -17, 25, 11, { lw: 1.3, shade: 'rgba(90,110,200,0.4)' });
      // 얼굴: 웅크리면 몸속으로 파고듦
      ctx.save(); ctx.translate(-tl * 5, tl * 1);
      mass(poly([[6, -11], [12, -12, 16, -7.6], [21, -6.4, 21.4, -4], [20, -1.8, 13, -1.6], [7, -1.4, 5, -4]]), C('#aeb8ee'), 5, -12, 16, 10, { lw: 1.4 });
      form(ell(20.8, -4.8, 2, 1.8), C('#ff9ab0'), 19, -6.6, 4, 3.6, { lw: 1 });
      form(poly([[4, -9], [3.4, -15.4, 7.6, -15], [11, -13, 9, -9.4]]), C('#c8d0f4'), 4, -15, 6, 6, { lw: 1.2 });
      if (!W) dots('#262a58', [[13, -7, 2.8, 0.85]]); spore(e, t, 13.2, -7, 2.5, tele || sp ? 1.8 : 1.4, 0.22, tele || sp ? '#ff7a5a' : '#ffe9a8', W, 0.3);
      ctx.restore();
      if (!W && !sp) for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i / 2) % 1; dots(`rgba(235,244,255,${0.45 * (1 - q)})`, [[21 + q * 9 - tl * 5, -4 - q * 5, 1.4 + q * 2.4]]); }
    },
    // 별똥 요정: 머릿결이 혜성 꼬리로 흐르는 밤의 아이. 겨눌 때 두 손 사이의 별이 자라남
    i(e, t, C, W) {
      const tele = e.st === 'tele', gone = e.st === 'blink' ? Math.max(0, 1 - e.t / 0.16) : e.st === 'idle' && e.t < 0.5 && e.by ? Math.min(1, (e.t - 0.3) / 0.15) : 1; if (gone <= 0) return;
      const u = tele ? Math.min(1, e.t / 0.35) : 0, k = ease(e, 'dk', tele ? 1 : 0, 14), sw = Math.sin(t * 3.2 + e.hx) * 2, s2 = Math.sin(t * 3.2 - 1 + e.hx) * 2.6; ctx.globalAlpha *= gone;
      if (!W) { ctx.save(); ctx.translate(2, -2); halo(tele ? 34 : 25, '#ffe9a8', tele ? 0.55 : 0.34); ctx.restore(); }
      const a = e.aim == null ? 0 : e.dir > 0 ? e.aim : Math.PI - e.aim, hx = 9 + (Math.cos(a) * 14 - 9) * k, hy = 5 + (Math.sin(a) * 14 - 5) * k;
      if (tele && !W && e.aim != null) { const lock = e.t > TL(0.6) - 0.18; strokes(hexA(lock ? '#fff6d8' : '#ffe9a8', lock ? 0.9 : 0.35), lock ? 1.8 : 1, () => { ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.lineTo(Math.cos(a) * (lock ? 120 : 70), Math.sin(a) * (lock ? 120 : 70)); }); }
      // 혜성 머릿결: 뒤로 세 가닥
      const lock3 = poly([[7, -12.6], [0, -21, -9, -20], [-17, -19, -23, -25 + sw], [-22, -16, -14, -13.4], [-21, -12, -27, -14 + s2], [-23, -6, -13, -6], [-18, -3, -21, -2 - sw * 0.6], [-13, 2, -4, 1], [6, 0, 7, -12.6]]);
      mass(lock3, C('#8490f4'), -26, -24, 34, 26, { lw: 1.6, s: 2.6, shade: 'rgba(24,12,80,0.42)' });
      if (!W) { ctx.save(); lock3(); ctx.clip(); const g = ctx.createLinearGradient(-27, 0, -4, 0); g.addColorStop(0, 'rgba(255,233,168,0.9)'); g.addColorStop(1, 'rgba(255,233,168,0)'); ctx.fillStyle = g; ctx.fillRect(-28, -28, 26, 32); ctx.restore(); dots('#f0f3ff', [[-10, -16, 0.9], [-6, -11, 0.7], [-12, -9, 0.8], [-3, -16.6, 0.8], [-9, -3.6, 0.7]]); }
      // 옷자락: 아래로 흩어지는 밤안개
      const gown = poly([[-4, -2], [-9, 7, -7, 12], [-8, 17, -12 - sw * 0.5, 19], [-5, 20, -2, 15.6], [0, 20, -1 - sw * 0.6, 23], [5, 20, 5, 14], [9, 6, 5, -2]]); mass(gown, C('#5c66d4'), -10, -2, 18, 24, { lw: 1.5, s: 2.2 });
      if (!W) { ctx.save(); gown(); ctx.clip(); const g = ctx.createLinearGradient(0, 8, 0, 22); g.addColorStop(0, 'rgba(150,170,255,0)'); g.addColorStop(1, 'rgba(170,190,255,0.85)'); ctx.fillStyle = g; ctx.fillRect(-14, 6, 24, 18); ctx.restore(); dots('#f0f3ff', [[-4, 5, 0.8], [2.4, 8, 0.9], [-2, 10.4, 0.7]]); }
      const star = (x, y, r, rot) => { const pts = []; for (let i = 0; i < 8; i++) { const b = rot + i * Math.PI / 4, q = i % 2 ? r * 0.38 : r; pts.push([x + Math.cos(b) * q, y + Math.sin(b) * q]); } if (!W) { ctx.save(); ctx.translate(x, y); halo(r * 2.2, '#fff0b0', 0.7); ctx.restore(); } form(poly(pts), C('#fff0a8'), x - r, y - r, r * 2, r * 2, { lw: 1.3, light: 'rgba(255,255,255,0.9)', shade: 'rgba(255,150,50,0.35)' }); };
      limb([[-3, 2], [2 + k * 2, 8 - k * 4], [hx - 3, hy + 2.6]], 1.9, C('#b4bcff'));
      // 얼굴
      mass(ell(3, -7, 7.4, 7), C('#fff3b4'), -4.4, -14, 14.8, 14, { lw: 1.5, shade: 'rgba(230,120,60,0.34)' });
      form(poly([[-5.4, -6], [-4, -16.4, 5, -15.4], [10.6, -14, 10.8, -8.4], [8, -10.4, 6.4, -12], [4, -9, 0.4, -9.4], [-1.6, -5, -3, -1.6], [-5, -3, -5.4, -6]]), C('#a2acff'), -5, -16, 16, 14, { lw: 1.3 });
      for (const [x, b] of [[2.8, 0.1], [7.6, -0.1]]) { if (tele) strokes('#3a2458', 1.6, () => { ctx.moveTo(x - 1.5, -6 - b * 6); ctx.lineTo(x + 1.5, -6 + b * 6); }); else eyeE(e, t, x, -6, 1.35, '#3a2458', false); }
      star(hx, hy, 4.4 + k * 1.6 + u * 4, tele ? t * 7 : Math.sin(t * 2) * 0.3);
      limb([[3.4, 2.4], [7, 5 - k * 2], [hx - 1.4, hy + (k ? -2 : 3.4)]], 1.9, C('#cdd3ff'));
    },
  };
  const FOOT = 'CKYSZAgn';   // 발밑이 원점인 몬스터
  const MON_SCALE = { K: 0.84, Z: 0.84, S: 0.9 };   // 키 큰 몬스터는 판정에 가깝게 줄임: 보이는 데를 베면 맞아야 함
  // 출렁임(그리기 전용): 켜지는 순간 툭 밀리고 용수철처럼 잦아듦
  let squish = 0;   // 보스가 맞았을 때 litSprite가 한 장 안에서 살짝 누름
  function jelly(o, on, kick) {
    if (on && !o.jOn) { o.jv = (o.jv || 0) + kick; o.jSide = P.atkDir === 'side'; } if (on && !o.jOn || o.jHold) { o.jHold = freeze > 0; o.j = Math.max(o.j || 0, kick * 0.036); o.jv = Math.max(o.jv || 0, kick * 0.3); } o.jOn = on; if (o.jHold) return o.j;   // 멈춘 동안은 가장 눌린 채로
    if (!o.j && !o.jv) return 0; const dt = Math.min(rdt, 1 / 30);
    for (let i = 0; i < 2; i++) { o.jv += (-(o.j || 0) * 620 - o.jv * 17) * dt / 2; o.j = Math.max(-0.3, Math.min(0.36, (o.j || 0) + o.jv * dt / 2)); } if (Math.abs(o.j) < 0.002 && Math.abs(o.jv) < 0.05) o.j = o.jv = 0; return o.j;
  }
  function drawEnemy(e, time) {
    const W = e.flash > 0, C = c => W ? '#fff' : c, foot = FOOT.includes(e.type), hit = e.kT > 0 ? e.kT / 0.15 : 0;
    // 돌아설 때 종이처럼 홱 뒤집히지 않고 짧게 돌아섬 (그리기 전용)
    e.fd = e.fd == null ? e.dir : lerp(e.fd, e.dir, rdt * 16); const fd = Math.abs(e.fd) < 0.3 ? 0.3 * (e.dir || 1) : e.fd;
    ctx.save(); ctx.translate(cx(e), foot ? e.y + e.h : cy(e));
    const ms = MON_SCALE[e.type] || 1; const q = jelly(e, hit > 0, 8.5); if (e.jSide) ctx.transform(ms * (1 - q * 0.85), 0, -q * 0.75 * P.face, ms * (1 + q * 0.62), q * 9 * P.face + (e.jHold ? Math.sin(lastRT * 95) * 1.4 : 0), 0); else ctx.transform(ms * (1 + q * 0.95), 0, -q * 0.5 * Math.sign(e.vx || P.face), ms * (1 - q), 0, 0);   // 맞으면 납작해졌다가 두어 번 출렁이며 돌아옴
    if (e.type === 'E' && e.st !== 'under') { ctx.rotate(e.ang || 0); if (Math.cos(e.ang || 0) < 0) { ctx.scale(1, -1); lightFlip = -1; } }
    else { ctx.scale(fd, 1); lightFlip = Math.sign(fd); }
    MON[e.type](e, time, C, W);
    lightFlip = 1; ctx.restore();
  }
  // 작은 캔버스에 캐릭터를 다 그린 뒤 한 번에 옮기며 테두리 빛을 입힘.
  // 선·면마다 빛을 따로 입히면 느리고, 앞에 그린 부분이 뒤 그림의 빛에 덮여 색이 탁해진다.
  const sprites = new Map();
  function litSprite(wx, wy, size, blur, paint, rim, o) {   // rim: 뒤에 까는 둥근 빛의 색(주인공처럼 늘 눈에 띄어야 하는 것만). o: 물들이는 세기 (ART.unify)
    const main = ctx, m = main.getTransform(), half = Math.ceil(size * m.a), X = m.a * wx + m.e, Y = m.d * wy + m.f;
    if (X < -half || Y < -half || X > cv.width + half || Y > cv.height + half) return;
    let s = sprites.get(size); if (!s) { const c = document.createElement('canvas'); s = { c, g: c.getContext('2d') }; sprites.set(size, s); }
    const ox = Math.round(X) - half, oy = Math.round(Y) - half;
    if (s.c.width !== half * 2) s.c.width = s.c.height = half * 2;
    s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(0, 0, half * 2, half * 2);
    s.g.save(); s.g.setTransform(m.a, 0, 0, m.d, m.e - ox, m.f - oy);   // 픽셀에 딱 맞춰 옮겨 흐려지지 않게
    ctx = s.g; onSprite = true; heroInk = !!(o && o.hero) || size > 90; const rimWas = RIM; if (o && o.rim) RIM = o.rim; try { if (squish) { ctx.translate(wx, wy + size * 0.5); ctx.scale(1 + squish, 1 - squish); ctx.translate(-wx, -wy - size * 0.5); } paint(); } finally { ctx = main; onSprite = heroInk = false; RIM = rimWas; lightFlip = 1; s.g.restore(); }
    s.g.save(); window.ART.unify(s.c, s.g, art ? art.theme : window.ART.THEMES.forest, m.a, size, o); s.g.restore();
    if (o && o.hero || size > 90) { const q = main.globalAlpha, k = o && o.hero ? 58 : size * 0.8; main.globalAlpha = q * 0.4; main.drawImage(window.ART.glowSprite('#070a14'), wx - k, wy - k * 0.86, k * 2, k * 1.72); main.globalAlpha = q; }   // 주인공·보스 뒤 배경만 살짝 눌러 어디서나 도드라지게
    if (rim) { const q = main.globalAlpha, g = window.ART.glowSprite(rim), R2 = 27 + blur * 1.4; main.globalAlpha = q * 0.42; main.drawImage(g, wx - R2, wy - R2, R2 * 2, R2 * 2); main.globalAlpha = q; }
    main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.drawImage(s.c, ox, oy); main.restore();
  }
  function drawEnemyLit(e, time) {
    if (e.type === 'L') strokes('rgba(230,230,255,0.6)', 1.1, () => { ctx.moveTo(cx(e), e.hy); ctx.lineTo(cx(e), e.y); });
    if (e.big) { const f = e.y + e.h; ctx.save(); ctx.translate(cx(e), f); ctx.scale(e.big, e.big); ctx.translate(-cx(e), -f); const w = e.w, h = e.h, x = e.x, y = e.y; e.w = w / e.big; e.h = h / e.big; e.x = x + (w - e.w) / 2; e.y = f - e.h;
      litSprite(cx(e), cy(e), 78, 7, () => drawEnemy(e, time)); Object.assign(e, { x, y, w, h }); ctx.restore(); return; }
    litSprite(cx(e), cy(e), 78, 7, () => drawEnemy(e, time));
  }
  // ───────────── 울림버섯 · 잠든 발판 · 잠든 문 · 속 빈 벽 · 잠귀쟁이 (1스테이지 메아리 뿌리굴, src/world-a.js) ─────────────
  // r.bells 울림버섯 {x, y(발밑 칸), r(울림이 닿는 칸 수), g(여는 문), hang(천장에 매달림), c(함께 울려야 하는 것)}: 베거나 불씨로 맞히면 둥근 울림이 번짐
  // r.echoes 잠든 발판·벽 {x0, x1, y0, y1}: 울림이 닿으면 r.hold초 동안만 단단해짐      r.humGates 잠든 뿌리문 {x0, y0, x1, y1, g}: 같은 g의 울림버섯으로만 열림(저장됨)
  // r.fakes 속 빈 벽 {x0, y0, x1, y1}: 벽처럼 보이지만 지나갈 수 있음. 틈으로 포자가 빨려 들고, 울림이 닿으면 반짝임
  // r.choir {hold}: c인 울림버섯을 hold초 안에 모두 울리면 뿌리 심장이 깨어남
  let hums = [], rings = [], sleeps = [], humGates = [], fakes = [], veil = null, humFall = 0;
  const HUM_V = 620, HUM_COL = '#9ff0e2';
  const humKey = g => `${room.id}:hum:${g}`;
  const humFill = (f, ch) => { for (let y = f.y0; y <= f.y1; y++) for (let x = f.x0; x <= f.x1; x++) grid[y][x] = ch; };
  const humBox = f => ({ x: f.x0 * T, y: f.y0 * T, w: (f.x1 - f.x0 + 1) * T, h: (f.y1 - f.y0 + 1) * T });
  function buildHum() {
    hums = (room.bells || []).map(b => ({ tx: b.x, ty: b.y, x: b.x * T - 6, y: b.y * T - 8, w: 36, h: 32, max: (b.r || 13) * T, g: b.g, hang: b.hang, c: b.c, lit: 0, sw: 0, cd: 0 }));
    rings = []; sleeps = (room.echoes || []).map(e => ({ ...e, t: 0, want: 0, pop: 0 })); veil = null; humFall = 0;
    fakes = (room.fakes || []).map(f => ({ ...f, a: 1, glint: 0, b: humBox(f), d: 0 }));
    humGates = (room.humGates || []).map(g => ({ ...g, open: !!S.got[humKey(g.g)], k: S.got[humKey(g.g)] ? 1 : 0 }));
    for (const e of sleeps) humFill(e, '.'); for (const g of humGates) humFill(g, g.open ? '.' : 'z');
  }
  function addRing(x, y, max, o = {}) { rings.push({ x, y, r: 6, max, seen: new Set(), ...o }); }
  function ringHum(b) {
    if (b.cd > 0) return; b.cd = 0.3; b.sw = 1; snd('hum', cx(b)); shake = Math.max(shake, 2.5); burst(cx(b), b.y + 8, 12, HUM_COL, 170, 0.5, 3, 60);
    addRing(cx(b), b.y + 12, b.max, { g: b.g });
    if (b.c && !S.got[room.id + ':choir']) {
      b.lit = room.choir.hold; const L = hums.filter(o => o.c), n = L.filter(o => o.lit > 0).length;
      if (n < L.length) snd('ready', cx(b)); else wakeHeart();
    }
  }
  function wakeHeart() {
    S.got[room.id + ':choir'] = true; S.thread = true; for (const b of hums) if (b.c) b.lit = Infinity;
    shake = 12; snd('toll'); snd('ability'); const h = room.choir; addRing(h.x * T, h.y * T, 40 * T, { g: h.g }); burst(h.x * T, h.y * T, 50, '#fff0bc', 380, 1.1, 4, 0);
    showPopup('실뿌리 길이 깨어났다', '휴식처에 앉아 쉬어 본 다른 휴식처로 갈 수 있다'); popup.t = 5; saveGame();
  }
  function openHumGate(g) {
    g.open = true; S.got[humKey(g.g)] = true; humFill(g, '.'); shake = 7; snd('gate'); snd('release', g.x0 * T, 0.6);
    for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) burst(x * T + 12, y * T + 12, 6, '#d8b98a', 150, 0.8, 3); saveGame();
  }
  const ringDist = (q, b) => Math.hypot(Math.max(b.x - q.x, 0, q.x - b.x - b.w), Math.max(b.y - q.y, 0, q.y - b.y - b.h));
  function updateHum(dt) {
    // 문양 '울림 뒤꿈치': 높은 데서 내려앉으면 발밑에서 울림이 번짐
    if (P.onGround) { if (humFall > 560 && has('B')) { addRing(cx(P), P.y + P.h, 11 * T); snd('hum', cx(P), 0.6); burst(cx(P), P.y + P.h, 12, HUM_COL, 170, 0.45, 3, 60); } humFall = 0; } else humFall = Math.max(0, P.vy);
    for (const b of hums) {
      b.sw = Math.max(0, b.sw - dt * 1.3); b.cd = Math.max(0, b.cd - dt);
      if (b.lit > 0 && b.lit !== Infinity) { b.lit -= dt; if (b.lit <= 0) { b.lit = 0; snd('pop', cx(b), 0.5); } }
      for (const q of embers) if (q.life > 0 && overlap(q, b)) { q.life = 0; ringHum(b); burst(cx(q), cy(q), 10, '#ffab5a', 160, 0.4, 3); }
    }
    for (const q of rings) {
      q.r += HUM_V * dt;
      for (const e of sleeps) if (!q.seen.has(e) && ringDist(q, humBox(e)) <= q.r) { q.seen.add(e); e.want = 1.2; }
      for (const g of humGates) if (!g.open && q.g === g.g && ringDist(q, humBox(g)) <= q.r) openHumGate(g);
      for (const f of fakes) if (!q.seen.has(f) && ringDist(q, f.b) <= q.r) { q.seen.add(f); f.glint = 1.8; }
      for (const e of enemies) if (e.type === 'n' && !q.seen.has(e) && ringDist(q, e) <= q.r) { q.seen.add(e); wakeMole(e); }
    }
    rings = rings.filter(q => q.r < q.max);
    const hold = room.hold || 5;
    for (const e of sleeps) {
      e.pop = Math.max(0, e.pop - dt * 3);
      if (e.want > 0) {
        e.want -= dt; const b = humBox(e), flat = e.y0 === e.y1;
        if (flat || !overlap(P, b)) { if (!(e.t > 0)) { snd('pop', b.x + b.w / 2, 0.45); e.pop = 1; } e.t = e.hold || hold; e.want = 0; humFill(e, flat ? 'u' : 'p'); }
      }
      if (e.t > 0) { const was = e.t; e.t -= dt; if (e.t < 1.2 && Math.floor(e.t * 5) !== Math.floor(was * 5) && Math.abs(cx(P) - (e.x0 + e.x1 + 1) / 2 * T) < 300) snd('tick', cx(P), 0.4); if (e.t <= 0) { e.t = 0; humFill(e, '.'); const b = humBox(e); burst(b.x + b.w / 2, b.y + 5, 7, HUM_COL, 80, 0.6, 2.5, -30); } }
    }
    for (const g of humGates) g.k += ((g.open ? 1 : 0) - g.k) * Math.min(1, dt * 5);
    for (const f of fakes) {
      const near = overlap(P, { x: f.b.x - 4, y: f.b.y, w: f.b.w + 8, h: f.b.h }); f.a += ((near ? 0 : 1) - f.a) * Math.min(1, dt * 9); f.glint = Math.max(0, f.glint - dt); f.d -= dt;
      if (near && !S.got[`${room.id}:fake:${f.b.x}`]) { S.got[`${room.id}:fake:${f.b.x}`] = true; snd('secret'); }   // 처음 찾은 숨은 길
      if (f.d <= 0 && f.a > 0.5) {   // 벽 틈으로 빨려 드는 포자: 가까이 가면 보이는 단서
        f.d = 0.22; const side = f.side || 1, x = side > 0 ? f.b.x + f.b.w : f.b.x, y = f.b.y + Math.random() * f.b.h; parts.push({ x: x + side * (44 + Math.random() * 20), y: y - 8, vx: -side * 62, vy: 6, life: 0.85, max: 0.85, color: art.theme.glow, size: 2.6, g: 0 });
      }
    }
  }
  // 잠귀쟁이: 큰 귀를 덮고 자는 이끼 굴쥐. 곁에서 칼을 휘두르거나 울림이 닿으면 귀를 세우고(예고) 굴러 옴. 자는 동안은 닿아도 다치지 않음
  function wakeMole(e) { if (e.st === 'idle') { e.st = 'perk'; e.t = 0; e.dir = Math.sign(cx(P) - cx(e)) || 1; snd('startle', cx(e)); } }
  function moleAI(e, dt, dist, dx) {
    e.vy = Math.min(MAXFALL, e.vy + GRAV * dt); if (moveY(e, e.vy * dt) === 'down') e.vy = 0;
    const go = v => { if (moveX(e, v * dt)) return true; const b = tileAt(Math.floor((v > 0 ? e.x + e.w + 2 : e.x - 2) / T), Math.floor((e.y + e.h + 2) / T)); return !(SOLID[b] || b === '=' || b === '~' || b === 'u'); };   // 벽이나 낭떠러지
    if (e.st === 'idle') { if (e.kT > 0 || (P.atkT > ATK_LIFE - ATK_ACTIVE && dist < 170 && !P.dead) || (fight && !fight.done && fight.n > 0 && e.t > 0.35)) wakeMole(e); }
    else if (e.st === 'perk') { e.dir = Math.sign(dx) || e.dir; if (e.t > TL(0.6)) { e.st = 'roll'; e.t = 0; snd('tumble', cx(e)); } }
    else if (e.st === 'roll') {
      if (e.kT <= 0 && go(e.dir * 330)) { e.st = 'dizzy'; e.t = 0; e.vy = -170; snd('rock', cx(e), 0.7); burst(cx(e) + e.dir * 12, e.y + e.h, 8, '#c9b48c', 140, 0.4, 3); }
      else if (e.t > 1.5) { e.st = 'dizzy'; e.t = 0.3; }
      if (Math.random() < 0.4) parts.push({ x: cx(e) - e.dir * 10, y: e.y + e.h - 2, vx: -e.dir * 50, vy: -40, life: 0.35, max: 0.35, color: '#b8a78a', size: 3, g: 100 });
    } else if (e.st === 'dizzy') { if (e.kT > 0) go(e.kx); if (e.t > 1.1 && dist < 330 && !P.dead) { e.st = 'perk'; e.t = 0; } else if (e.t > 3) { e.st = 'idle'; e.t = 0; } }
  }
  MON.n = (e, t, C, W) => {
    const st = e.st, up = ease(e, 'ear', st === 'perk' ? 1 : st === 'dizzy' ? 0.35 : 0, 18), fur = C('#8f7fae'), paw = C('#e8b48e'), inn = C('#f2b8a0');
    const ear = (x, y, a, k) => at(x, y, a, () => { mass(poly([[-3, 0], [-9 * k, -9, -5 * k, -20], [0, -26, 5 * k, -20], [9 * k, -9, 3, 0]]), fur, -8, -24, 16, 24, { lw: 1.5, s: 2 }); if (!W) mass(poly([[-1.4, -3], [-5 * k, -10, -2.6 * k, -17], [0, -21, 2.6 * k, -17], [5 * k, -10, 1.4, -3]]), inn, -5, -20, 10, 17, { lw: 0.9, s: 1.2 }); });
    if (st === 'roll') {   // 귀로 몸을 감싸고 구르는 공
      ctx.translate(0, -12); ctx.rotate(t * 17); mass(ell(0, 0, 13, 12.4), fur, -13, -12, 26, 24, { lw: 1.7, s: 3 });
      for (const a of [0.4, 2.5, 4.6]) at(0, 0, a, () => mass(poly([[2, -5], [12, -9, 15.4, -1], [12, 3, 3, 3]]), inn, 2, -8, 13, 11, { lw: 1.3, s: 1.5 }));
      strokes(W ? '#fff' : 'rgba(50,30,70,0.5)', 1.2, () => { ctx.arc(0, 0, 7, 0.4, 3.4); }); return;
    }
    const br = st === 'idle' ? Math.sin(t * 1.7 + e.hx) * 0.9 : 0, lean = st === 'dizzy' ? Math.sin(t * 6) * 0.13 : 0;
    if (st === 'perk') ctx.translate(Math.sin(t * 55) * 0.9, -2.5 * up);
    ctx.rotate(lean);
    if (up > 0.05) ear(3, -15, 0.75 - 1.05 * up, 0.9);
    for (const x of [-8, 5]) mass(ell(x, -2, 4.4, 2.6), paw, x - 4, -4.6, 9, 5, { lw: 1.3, s: 1 });
    mass(poly([[-15, -2], [-18, -13 - br, -7, -18.6 - br], [2, -22 - br, 9, -15.4 - br], [17, -13, 18.6, -6.6], [19, -1.6, 12, -1.6], [0, 0.6, -15, -2]]), fur, -16, -20, 34, 19, { lw: 1.7, s: 3.2 });
    if (!W) strokes('rgba(236,224,255,0.45)', 1, () => { for (const [x, y] of [[-10, -10], [-5, -14.4], [-3, -7.4], [2, -12]]) { ctx.moveTo(x, y); ctx.lineTo(x - 2.4, y + 2.4); } });
    mass(ell(18, -6.4, 2.7, 2.3), C('#ff9d9d'), 15, -9, 6, 5, { lw: 1.2, s: 0.8 });   // 코
    if (st === 'idle') { if (!W) strokes('#2a1a30', 1.5, () => { ctx.arc(11, -8.6, 2.6, 0.35, 2.8); }); ear(2, -14.6, -1.95 - br * 0.02, 1.05); }   // 귀를 이불처럼 덮고 잠
    else { if (st === 'dizzy') strokes(W ? '#fff' : '#2a1a30', 1.3, () => { for (let i = 0; i < 16; i++) { const a = i * 0.7 + t * 5; ctx.lineTo(11.4 + Math.cos(a) * i * 0.25, -9 + Math.sin(a) * i * 0.25); } }); else spore(e, t, 11.6, -9.6, 3.5, 3.7, 0, '#ffe07a', W, 0.3); ear(-2, -16, st === 'dizzy' ? -1.2 : -0.7 + 0.5 * up, 1.1); }
    strokes(W ? '#fff' : 'rgba(40,20,50,0.7)', 0.9, () => { for (const a of [-0.25, 0.1, 0.4]) { ctx.moveTo(15, -4.4); ctx.lineTo(15 + Math.cos(a) * 9, -4.4 + Math.sin(a) * 9); } });
    if (st === 'idle' && !W) for (let i = 0; i < 2; i++) { const k = (t * 0.45 + i * 0.5 + e.hx) % 1; ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9; mass(ell(20 + k * 7 + Math.sin(k * 8) * 2, -12 - k * 20, 1.8 + k * 2.2, 1.8 + k * 2.2), '#e6dcff', 16, -36, 8, 8, { lw: 1, s: 0.8 }); ctx.globalAlpha = 1; }   // 잠방울
    hypha(e, t, [[-14, -8, -2.6, 7], [-13, -12, -2.1, 6]]);
  };
  function drawHums(time) {
    const seen = b => b.x + b.w > cam.x - 60 && b.x < cam.x + VW + 60;
    // 잠든 발판: 자는 동안은 점점이 떠 있는 포자 윤곽, 깨어나면 촘촘히 엮인 균사판. 사라지기 전에 깜박임
    for (const e of sleeps) {
      const b = humBox(e), flat = e.y0 === e.y1, h = flat ? 11 : b.h; if (!seen(b)) continue; const on = e.t > 0, k = on ? (e.t < 1.2 ? 0.55 + 0.45 * Math.sin(e.t * 26) : 1) : 0;
      ctx.save();
      if (on) {
        ctx.globalAlpha = 0.35 + 0.65 * k; ctx.save(); ctx.translate(b.x + b.w / 2, b.y + h / 2); ctx.scale(Math.max(1, b.w / 70), Math.max(1, h / 60)); halo(46, HUM_COL, 0.3); ctx.restore(); const o = -3 * e.pop;
        mass(flat ? poly([[b.x, b.y + 1 + o], [b.x + b.w / 2, b.y - 2 + o, b.x + b.w, b.y + 1 + o], [b.x + b.w - 5, b.y + 11 + o, b.x + b.w / 2, b.y + 10 + o], [b.x + 5, b.y + 11 + o, b.x, b.y + 1 + o]]) : poly([[b.x + 1, b.y], [b.x + b.w - 1, b.y], [b.x + b.w - 1, b.y + h], [b.x + 1, b.y + h]]), '#6fcfc0', b.x, b.y, b.w, h, { lw: 1.9, s: 2.6, light: 'rgba(240,255,250,0.75)' });
        strokes('rgba(230,255,248,0.75)', 1.2, () => { if (flat) for (let x = b.x + 8; x < b.x + b.w - 6; x += 11) { ctx.moveTo(x, b.y + 2 + o); ctx.lineTo(x + 5, b.y + 8 + o); } else for (let y = b.y + 10; y < b.y + h - 6; y += 22) { ctx.moveTo(b.x + 4, y + 9); ctx.lineTo(b.x + b.w - 4, y); } });
      } else {
        const n = Math.max(3, Math.round((flat ? b.w : h) / 12)); ctx.globalAlpha = 0.5 + 0.18 * Math.sin(time * 1.6 + b.x);
        dots(HUM_COL, [...Array(n + 1)].flatMap((_, i) => flat ? [[b.x + 3 + (b.w - 6) * i / n, b.y + 4 + Math.sin(time * 1.3 + i) * 1.4, i % 2 ? 1.5 : 2.3]] : [[b.x + 3, b.y + h * i / n, i % 2 ? 1.5 : 2.3], [b.x + b.w - 3, b.y + h * i / n, i % 2 ? 2.3 : 1.5]]));
        ctx.globalAlpha *= 0.45; strokes(HUM_COL, 1, () => { if (flat) { ctx.moveTo(b.x + 3, b.y + 4); ctx.lineTo(b.x + b.w - 3, b.y + 4); } else ctx.rect(b.x + 3, b.y, b.w - 6, h); });
      }
      ctx.restore();
    }
    // 잠든 뿌리문: 맞물린 뿌리 두 가닥과 가운데 귀 모양 눈. 울림버섯이 있는 쪽에서만 깨울 수 있음
    for (const g of humGates) {
      const b = humBox(g); if (!seen(b) || g.k > 0.98) continue; ctx.save(); ctx.globalAlpha = 1 - g.k; ctx.fillStyle = 'rgba(12,8,14,0.9)'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.beginPath(); ctx.rect(b.x - 8, b.y - 1, b.w + 16, b.h + 2); ctx.clip();
      for (const s of [-1, 1]) { const vx = q => b.x + b.w / 2 + s * (Math.sin(q * 0.06) * b.w * 0.36 + g.k * 14), line = () => { for (let q = b.y - 6; q <= b.y + b.h + 6; q += 4) q === b.y - 6 ? ctx.moveTo(vx(q), q) : ctx.lineTo(vx(q), q); }; strokes(INK, 14, line); strokes(s > 0 ? '#9a8462' : '#86704f', 10.6, line); ctx.save(); ctx.translate(-2.4, 0); strokes('rgba(255,240,200,0.45)', 1.6, line); ctx.restore(); }
      ctx.restore(); const y = b.y + b.h / 2, x = b.x + b.w / 2; ctx.save(); ctx.globalAlpha = 1 - g.k; ctx.translate(x, y); halo(30, HUM_COL, 0.28 + 0.12 * Math.sin(time * 1.5)); mass(ell(0, 0, 11, 13), '#d9b98c', -11, -13, 22, 26, { lw: 1.9, s: 2.4 }); strokes(INK, 1.8, () => { ctx.arc(0, -1, 6, -2.4, 1.7); ctx.moveTo(1.6, 1.6); ctx.arc(0, -1, 2.8, 0.9, 3.8, true); }); ctx.restore();
    }
    // 울림버섯: 가죽북처럼 팽팽한 갓. 맞으면 출렁이고, 심장을 깨우는 것은 갓에 불이 켜짐
    for (const b of hums) {
      if (!seen(b)) continue; const x = cx(b), gy = b.hang ? b.y + 15 : (b.ty + 1) * T, w = Math.sin((1 - b.sw) * 26) * b.sw, lit = b.lit > 0 ? (b.lit === Infinity ? 1 : 0.45 + 0.55 * b.lit / room.choir.hold) : 0;
      ctx.save(); ctx.translate(x, gy); if (b.hang) { let ty = b.ty - 1; while (ty > 0 && !solidAt(b.tx, ty)) ty--; const L = b.y - (ty + 1) * T + 4; ctx.save(); ctx.rotate(w * 0.05); for (const [c, q] of [[INK, 5], ['#9c8258', 2.8]]) strokes(c, q, () => { ctx.moveTo(0, -8 - L); ctx.quadraticCurveTo(w * 9, -8 - L / 2, 0, -8); }); ctx.restore(); }
      ctx.save(); ctx.translate(0, b.hang ? 0 : -20); halo(b.sw > 0 ? 64 : 40, lit ? '#ffe08a' : HUM_COL, 0.22 + 0.5 * b.sw + 0.3 * lit); ctx.restore();
      if (!b.hang) { mass(poly([[-6, 0], [-3.6, -8, -5, -17], [5, -17], [3.6, -8, 6.4, 0]]), '#e9d6ae', -6, -17, 13, 17, { lw: 1.8, s: 2.2 }); ctx.translate(0, -16); }
      ctx.rotate(w * 0.16); ctx.scale(1 + 0.12 * w, 1 - 0.14 * w);
      mass(poly([[-19, 1], [-19, -15, 0, -17], [19, -15, 19, 1], [10, 6, 0, 6], [-10, 6, -19, 1]]), lit ? '#ffce6a' : '#c98f58', -19, -17, 38, 23, { lw: 2, s: 3.4 });
      mass(ell(0, -8.6, 12.6, 5.6), lit ? '#fff3c4' : '#f2dcae', -12, -14, 25, 11, { lw: 1.6, s: 1.8 });
      strokes(lit ? 'rgba(200,120,40,0.7)' : 'rgba(40,130,120,0.75)', 1.3, () => { ctx.ellipse(0, -8.6, 7.4, 3, 0, 0, 7); ctx.moveTo(3.2, -8.6); ctx.ellipse(0, -8.6, 3.2, 1.3, 0, 0, 7); });
      dots('#fff0c8', [[-14.6, -3, 1.6], [14.4, -3, 1.6], [-8, 2.6, 1.4], [8, 2.6, 1.4], [0, 3.6, 1.4]]); ctx.restore();
    }
    // 뿌리 심장
    if (room.choir) { const h = room.choir, on = !!S.got[room.id + ':choir'], n = hums.filter(b => b.c && b.lit > 0).length, x = h.x * T, y = h.y * T, beat = on ? Math.max(0, Math.sin(time * 2.6)) ** 6 : 0; if (Math.abs(x - cam.x - VW / 2) < VW) drawHeart(x, y, on, on ? 1 : n / 3, beat, time); }
    // 번지는 울림
    for (const q of rings) { const k = 1 - q.r / q.max; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const [d, a, w] of [[0, 0.75, 4], [22, 0.4, 2.4], [40, 0.22, 1.6]]) if (q.r > d) { ctx.strokeStyle = hexA(HUM_COL, a * Math.min(1, k * 1.8)); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(q.x, q.y, q.r - d, 0, 7); ctx.stroke(); } ctx.restore(); }
  }
  function drawHeart(x, y, on, k, beat, time) {   // 천장 뿌리에 감긴 커다란 매듭. 깨어나면 속이 빛나며 뜀
    const top = 40 - y, wood = window.ART.mix('#8a6a4c', '#d8a45e', k * 0.7), lit = c => window.ART.mix('#3a2820', c, 0.15 + 0.85 * k);
    ctx.save(); ctx.translate(x, y); halo(170 + 30 * beat, on ? '#ffe08a' : '#b98f58', 0.14 + 0.4 * k);
    const cord = (x0, x1, w) => { const q = () => { ctx.moveTo(x0, top); ctx.bezierCurveTo(x0 * 0.7, top * 0.5, x1 * 1.8, -70, x1, -30); }; strokes(INK, w + 4, q); strokes(wood, w, q); ctx.save(); ctx.translate(-w * 0.24, 0); strokes('rgba(255,236,190,0.35)', w * 0.2, q); ctx.restore(); if (k) strokes(hexA('#ffe9a8', 0.7 * k * (0.7 + 0.3 * Math.sin(time * 3 + x0))), 1.6, q); };
    for (const [a, b, w] of [[-120, -24, 9], [118, 24, 9], [-58, -12, 13], [64, 13, 12], [4, 0, 15]]) cord(a, b, w);
    ctx.scale(1 + 0.045 * beat, 1 + 0.06 * beat);
    mass(poly([[0, -40], [36, -42, 41, -10], [43, 22, 16, 42], [4, 50, 0, 64], [-5, 50, -16, 42], [-43, 22, -41, -10], [-36, -42, 0, -40]]), wood, -43, -42, 86, 92, { lw: 2.6, s: 7 });
    ctx.save(); poly([[0, -40], [36, -42, 41, -10], [43, 22, 16, 42], [0, 50, -16, 42], [-43, 22, -41, -10], [-36, -42, 0, -40]])(); ctx.clip();
    mass(ell(0, 0, 17, 24, 0.3), lit('#fff0b0'), -17, -24, 34, 48, { lw: 2, s: 3, shade: hexA('#ff9a3a', 0.35 * k + 0.1) });   // 속이 빈 가운데
    for (const [r, o, w] of [[25, 0.2, 10], [35, -0.35, 10]]) for (const s of [-1, 1]) { const q = () => { ctx.save(); ctx.rotate(o); ctx.ellipse(s * 5, 0, r * 0.72, r * 1.12, 0, s > 0 ? -1.35 : 1.8, s > 0 ? 1.35 : 4.5); ctx.restore(); }; strokes(INK, w + 3, q); strokes(wood, w, q); strokes('rgba(255,236,190,0.28)', 1.6, q); }   // 감긴 뿌리
    ctx.restore();
    if (on) for (let i = 0; i < 12; i++) { const a = i * 0.524 + time * 0.3, r = 60 + 10 * Math.sin(time * 2 + i * 2); dots(hexA('#fff0b8', 0.7), [[Math.cos(a) * r, Math.sin(a) * r, 1.8]]); }
    ctx.restore();
  }
  // 속 빈 벽: 막힌 벽처럼 한 번 더 그려 둔 그림을 주인공 위에 덮음. 들어서면 스르르 걷힘
  function drawVeil(time) {
    if (!fakes.length) return;
    if (!veil || veil.RS !== RS || veil.textured !== art.textured) { const g = room.grid.map(r => r.slice()); for (const f of fakes) for (let y = f.y0; y <= f.y1; y++) for (let x = f.x0; x <= f.x1; x++) g[y][x] = '#'; const v = window.ART.buildRoom(room, g, RS), M = 46;   // 둘레를 넉넉히 떼어 가장자리를 흐려야 이음매가 안 보임
       veil = { RS, textured: v.textured, list: fakes.map(f => { const c = document.createElement('canvas'), b = f.b; c.width = (b.w + M * 2) * RS; c.height = (b.h + M * 2) * RS; const q = c.getContext('2d'); for (const k of v.chunks) q.drawImage(k.cv, (k.x - b.x + M) * RS, (k.y - b.y + M) * RS, k.w * RS, k.h * RS); q.globalCompositeOperation = 'destination-out'; const F = 34 * RS; for (const [x0, y0, x1, y1] of [[0, 0, F, 0], [c.width, 0, c.width - F, 0], [0, 0, 0, F], [0, c.height, 0, c.height - F]]) { const m = q.createLinearGradient(x0, y0, x1, y1); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = m; q.fillRect(0, 0, c.width, c.height); } return { c, x: b.x - M, y: b.y - M, w: b.w + M * 2, h: b.h + M * 2 }; }) }; }
    fakes.forEach((f, i) => { const v = veil.list[i]; if (f.a > 0.01) { ctx.globalAlpha = f.a; ctx.drawImage(v.c, v.x, v.y, v.w, v.h); ctx.globalAlpha = 1; }
      if (f.glint > 0 && f.a > 0.2) { ctx.save(); ctx.globalAlpha = Math.min(1, f.glint) * (0.6 + 0.4 * Math.sin(time * 16)); strokes(HUM_COL, 2.4, () => ctx.rect(f.b.x + 3, f.b.y + 2, f.b.w - 6, f.b.h - 4)); ctx.restore(); } });
  }
  function humLights(L) {
    for (const b of hums) L.push({ x: cx(b), y: b.y + 10, r: 90 + 60 * b.sw + (b.lit > 0 ? 50 : 0), i: 0.55, c: b.lit > 0 ? '#ffe08a' : HUM_COL });
    for (const e of sleeps) L.push({ x: (e.x0 + e.x1 + 1) / 2 * T, y: Math.min(e.y1 * T, Math.max(e.y0 * T, cy(P))), r: e.t > 0 ? 84 : 46, i: e.t > 0 ? 0.5 : 0.22, c: HUM_COL });
    for (const g of humGates) if (!g.open) L.push({ x: g.x0 * T + 12, y: (g.y0 + g.y1 + 1) / 2 * T, r: 74, i: 0.5, c: HUM_COL });
    for (const q of rings) for (let i = 0; i < 6; i++) { const a = i * 1.047; L.push({ x: q.x + Math.cos(a) * q.r, y: q.y + Math.sin(a) * q.r, r: 90, i: 0.4 * (1 - q.r / q.max), c: HUM_COL }); }
    if (room.choir) L.push({ x: room.choir.x * T, y: room.choir.y * T, r: 210, i: S.got[room.id + ':choir'] ? 0.85 : 0.45, c: '#ffe08a' });
  }

  // ───────────── 실뿌리 길: 쉬어 본 휴식처끼리 오감 ─────────────
  // 뿌리 심장(echo7)을 깨우거나 균사 군주를 쓰러뜨리면 열림. 휴식처는 방의 R에서 저절로 모으므로 새 방의 휴식처도 따로 적지 않아도 됨
  const threadOpen = () => !!(S.thread || S.bossDead);
  const threadStops = () => Object.keys(WD.mapLayout).filter(id => S.rests[id]).flatMap(id => { const e = WD.rooms[id].ents.find(o => o.type === 'R'), m = WD.mapLayout[id]; return e ? [{ id, x: e.x, y: e.y, mx: m.x + (e.x + 0.5) / WD.rooms[id].w * m.w, my: m.y + (e.y + 0.5) / WD.rooms[id].h * m.h }] : []; });
  const threadView = { x: 0, y: 0, k: 0, sel: null, stops: [], links: [] };
  function openThread() {
    const L = threadStops(), V = threadView; V.stops = L; V.sel = room.id; V.k = 0; V.links = [];
    const inn = [L[0]], out = L.slice(1); while (out.length) { let b = null; for (const p of inn) for (const q of out) { const d = Math.hypot(p.mx - q.mx, p.my - q.my); if (!b || d < b.d) b = { p, q, d }; } V.links.push([b.p, b.q]); inn.push(b.q); out.splice(out.indexOf(b.q), 1); }   // 가까운 것끼리 잇는 실
    mode = 'thread'; snd('map');
  }
  function threadMove(dx, dy) {
    const V = threadView, a = V.stops.find(s => s.id === V.sel); let best = null, bd = 1e9;
    for (const s of V.stops) { const x = s.mx - a.mx, y = s.my - a.my, f = x * dx + y * dy, side = Math.abs(x * dy - y * dx); if (s === a || f < 0.2) continue; const d = f + side * 2.2; if (d < bd) { bd = d; best = s; } }
    if (best) { V.sel = best.id; snd('tick'); }
  }
  function threadRide(id) {
    const s = threadView.stops.find(o => o.id === id); if (!s) return; if (id === room.id) { mode = 'bench'; return; }
    mode = 'play'; P.vx = 0; snd('travel', cx(P)); burst(cx(P), cy(P), 40, '#fff0b8', 260, 0.8, 3, -80);
    startTransition(() => { loadRoom(id, { x: s.x, y: s.y }); S.bench = { room: id, x: s.x, y: s.y }; P.vx = 0; P.vy = 0; saveGame(); burst(cx(P), cy(P), 40, '#fff0b8', 260, 0.9, 3, 0); });
  }
  function threadMenu() {
    if (consume('left')) threadMove(-1, 0); if (consume('right')) threadMove(1, 0); if (consume('up')) threadMove(0, -1); if (consume('down')) threadMove(0, 1);
    if (consume('attack') || consume('pause') || consume('map')) { mode = 'bench'; snd('map'); return; }
    if (consume('jump') || consume('confirm')) threadRide(threadView.sel);
  }
  function drawThread(time) {
    const V = threadView, a = V.stops.find(s => s.id === V.sel), B = mapBounds(stageOf(V.sel)), k1 = Math.min(MAPV.w / (B.maxX - B.minX + 2), MAPV.h / (B.maxY - B.minY + 2.4), 46), x1 = (B.minX + B.maxX) / 2, y1 = (B.minY + B.maxY) / 2;
    if (!V.k) { V.k = k1; V.x = x1; V.y = y1; } V.k = lerp(V.k, k1, rdt * 7); V.x = lerp(V.x, x1, rdt * 7); V.y = lerp(V.y, y1, rdt * 7);
    const X = m => MAPV.x + MAPV.w / 2 + (m - V.x) * V.k, Y = m => MAPV.y + MAPV.h / 2 + (m - V.y) * V.k;
    ctx.fillStyle = 'rgba(2,6,8,0.66)'; ctx.fillRect(0, 0, VW, VH); panel(24, 18, VW - 48, VH - 36);
    ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.font = `32px ${DISPLAY}`; ctx.fillText('실뿌리 길', 52, 66); const tw = ctx.measureText('실뿌리 길').width; ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.68)'; ctx.fillText('쉬어 본 휴식처로 뿌리를 타고 간다', 52 + tw + 18, 64);
    ctx.textAlign = 'right'; ctx.fillStyle = UI.gold; ctx.fillText(`${stageOf(V.sel)}스테이지`, VW - 60, 64); thread(48, 88, VW - 48, 1.5, 'rgba(236,228,204,0.18)', 1);
    ctx.save(); ctx.beginPath(); ctx.rect(MAPV.x, MAPV.y - 6, MAPV.w, MAPV.h + 6); ctx.clip();
    for (const id in WD.mapLayout) { if (!S.visited[id]) continue; const m = WD.mapLayout[id], th = window.ART.themeOf(id); ctx.globalAlpha = 0.5; ctx.fillStyle = hexA(th.sky[1], 0.95); roundRect(X(m.x), Y(m.y), m.w * V.k, m.h * V.k, 5); ctx.fill(); ctx.imageSmoothingEnabled = false; ctx.drawImage(thumb(id), X(m.x) + 1, Y(m.y) + 1, m.w * V.k - 2, m.h * V.k - 2); ctx.imageSmoothingEnabled = true; }
    ctx.globalAlpha = 1;
    V.links.forEach(([p, q], n) => { const x0 = X(p.mx), y0 = Y(p.my), dx = X(q.mx) - x0, dy = Y(q.my) - y0, L = Math.hypot(dx, dy) || 1, hot = p === a || q === a, w = u => Math.sin(u * L / 26 + time * 1.6 + n) * 3 * Math.sin(u * Math.PI), pt = u => [x0 + dx * u - dy / L * w(u), y0 + dy * u + dx / L * w(u)], N = Math.max(6, L / 8 | 0);
      for (const [c, lw] of [['rgba(8,12,10,0.8)', 5], [hexA(hot ? UI.gold : UI.lichen, hot ? 0.9 : 0.5), hot ? 2.2 : 1.5]]) strokes(c, lw, () => { for (let i = 0; i <= N; i++) i ? ctx.lineTo(...pt(i / N)) : ctx.moveTo(...pt(0)); });
      const u = (time * 0.35 + n * 0.37) % 1; knot(...pt(u), 1.8, '#fff4d0'); });
    for (const s of V.stops) { const x = X(s.mx), y = Y(s.my), on = s === a; knot(x, y, on ? 7 + Math.sin(uiT * 5) : 4.6, on ? '#fff4d0' : UI.gold, true); if (s.id === room.id) { ctx.strokeStyle = UI.lichen; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke(); } zone(x - 16, y - 16, 32, 32, () => { if (V.sel === s.id) threadRide(s.id); else { V.sel = s.id; snd('tick'); } }); }
    { const r = WD.rooms[a.id], label = r.name + (a.id === room.id ? '  (지금 여기)' : ''); ctx.font = `bold 16px ${FONT}`; const w = ctx.measureText(label).width + 28, x = Math.max(MAPV.x + w / 2 + 4, Math.min(MAPV.x + MAPV.w - w / 2 - 4, X(a.mx))), y = Math.max(MAPV.y + 30, Y(a.my) - 34); ctx.fillStyle = 'rgba(8,16,17,0.92)'; roundRect(x - w / 2, y - 17, w, 28, 9); ctx.fill(); ctx.strokeStyle = hexA(UI.gold, 0.7); ctx.lineWidth = 1.2; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = '#fff4d0'; ctx.fillText(label, x, y + 3); }
    ctx.restore();
    if (TOUCH) { let bx = VW - 46; for (const [l, f] of [['닫기', () => { mode = 'bench'; }], ['가기', () => threadRide(V.sel)]]) { bx -= 84; ctx.fillStyle = 'rgba(236,228,204,0.06)'; roundRect(bx, VH - 72, 84, 36, 8); ctx.fill(); ctx.strokeStyle = 'rgba(236,228,204,0.3)'; ctx.lineWidth = 1; ctx.stroke(); ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = UI.bone; ctx.fillText(l, bx + 42, VH - 49); zone(bx, VH - 72, 84, 36, f); bx -= 10; } }
    else hints([[PF.sys('move4'), '고르기'], [PF.sys('ok'), '가기'], [PF.sys('back'), '돌아가기']], VW / 2, VH - 50);
  }

  // ───────────── 지도: 아직 못 여는 곳 (기술별 표시) ─────────────
  // 방의 장치에서 저절로 찾음. r.later {x, y, k, to(이 방에 가 보면 지움), got(이것을 얻으면 지움)}로 자리를 직접 정할 수도 있음
  const LATER_COL = { ember: '#ffab5a', glide: '#ffd9a0', vine: '#b8ec8a', shade: '#c9b4ff', hum: '#9ff0e2' }, laterCache = {};
  function laterMarks(id) {
    if (!laterCache[id]) {
      const r = WD.rooms[id], L = (r.later || []).slice(), set = new Set(L.map(l => l.k)), add = (x, y, k, o) => L.push({ x, y, k, ...o });
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.grid[y][x] === 'b' && r.grid[y - 1]?.[x] !== 'b' && r.grid[y][x - 1] !== 'b') add(x, y + 1, 'ember', { got: `${id}:b:${x},${y}`, stay: 1 });
      for (const g of r.gates || []) if (!g.key && !g.skill) add(g.x0, (g.y0 + g.y1) / 2, 'ember', { got: `${id}:gate:${g.g}`, stay: 1 });
      for (const g of r.humGates || []) add(g.x0, (g.y0 + g.y1) / 2, 'hum', { got: `${id}:hum:${g.g}`, stay: 1 });
      const w = (r.wind || []).find(z => z.glide), h = (r.hooks || [])[0], f = (r.flips || []).find(o => o.s);
      if (w && !set.has('glide')) add((w.x0 + w.x1) / 2, w.y0 + 1, 'glide'); if (h && !set.has('vine')) add(h.x, h.y, 'vine'); if (f && !set.has('shade')) add((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, 'shade');
      laterCache[id] = L;
    }
    return laterCache[id].filter(l => !(l.got && S.got[l.got]) && !(l.to && S.visited[l.to]) && (l.stay || l.got || l.to || !S[l.k]));
  }
  function drawLater(k, x, y, able) {
    ctx.save(); ctx.translate(x, y); if (able) { ctx.globalAlpha = 0.5 + 0.3 * Math.sin(uiT * 4); knot(0, 0, 9, LATER_COL[k]); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#0c1414'; ell(0, 0, 7.4, 7.4)(); ctx.fill(); ctx.strokeStyle = LATER_COL[k]; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = LATER_COL[k];
    if (k === 'ember') { ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(5, 0, 3, 3.4); ctx.quadraticCurveTo(0, 6, -3, 3.4); ctx.quadraticCurveTo(-4, 0, 0, -5); ctx.fill(); }
    else if (k === 'glide') { ctx.beginPath(); ctx.moveTo(-5, 1.6); ctx.quadraticCurveTo(-4, -4.6, 0, -4.6); ctx.quadraticCurveTo(4, -4.6, 5, 1.6); ctx.quadraticCurveTo(0, 0, -5, 1.6); ctx.fill(); strokes(LATER_COL[k], 1.2, () => { ctx.moveTo(0, 0.6); ctx.lineTo(0, 4.4); }); }
    else if (k === 'vine') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 2.1 : 5; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.fill(); }
    else if (k === 'shade') { ctx.beginPath(); ctx.arc(0, 0, 4.6, 0.7, 5.6); ctx.quadraticCurveTo(-2.4, 0, 3.5, 3); ctx.fill(); }
    else strokes(LATER_COL[k], 1.3, () => { ctx.arc(0, 0, 1.4, 0, 7); ctx.moveTo(4.4, 0); ctx.arc(0, 0, 4.4, 0, 7); });
    ctx.restore();
  }

  // ───────────── 투사체와 충격파 ─────────────
  // 던진 적의 재료가 떨어져 나온 조각이다 (올빼미의 지붕널, 화로지기의 벽돌, 솔방울의 비늘…).
  // 원점은 판정 한가운데. 모두 짙은 외곽선 + 밝은 속빛이라 어떤 배경에서도 위험해 보인다. 꼬리는 속도에서 되짚어 그림(상태 없음).
  const halo = (r, c, a) => { const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r); g.addColorStop(0, hexA(c, a)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); };
  const ell2 = (x, y, rx, ry, col) => { ctx.clip('evenodd'); ctx.fillStyle = col; ell(x, y, rx, ry)(); ctx.fill(); };
  function trail(q, color, r, n = 5, gap = 0.028) {   // 지나온 포물선 위의 옅은 알갱이
    for (let i = n; i > 0; i--) { const s = i * gap; ctx.globalAlpha = 0.42 * (1 - i / (n + 1)); dots(color, [[-q.vx * s, -q.vy * s + 0.5 * q.g * s * s, r * (1 - i / (n + 2))]]); }
    ctx.globalAlpha = 1;
  }
  // 종지기 올빼미의 지붕널 한 장: 앞은 뾰족하게 쪼개지고 뒤에 못이 박힘 (깃과 내리꽂기 바람이 함께 씀)
  const slat = (l, w, c) => {
    mass(poly([[0, -w * 0.62], [l * 0.42, -w * 1.02], [l * 0.74, -w], [l * 0.7, -w * 0.5], [l, 0], [l * 0.72, w * 0.36], [l * 0.78, w * 0.92], [l * 0.4, w * 1.04], [0, w * 0.68]]), c, 0, -w, l, w * 2, { lw: 1.5, s: 1.6 });
    strokes('rgba(90,44,24,0.6)', 1, () => { ctx.moveTo(l * 0.24, -w * 0.26); ctx.lineTo(l * 0.8, -w * 0.12); ctx.moveTo(l * 0.36, w * 0.46); ctx.lineTo(l * 0.66, w * 0.42); });
  };
  const PROJ = {
    // 균사 군주의 포자 주머니: 바닥에 붙으면 부풀다가 터짐
    sac(q, t) {
      const k = q.stuck ? Math.max(0, 1 - q.life / 1.5) : 0, r = 9 + k * 5 + (k > 0.6 ? Math.sin(t * 40) * 1 : 0); halo(26, q.color, 0.5 + k * 0.4); ctx.translate(0, q.stuck ? 9 - r * 0.86 : 0);
      if (q.stuck) strokes('#f6e6cc', 1.6, () => { for (const d of [-1, 1]) { ctx.moveTo(d * 4, r * 0.7); ctx.quadraticCurveTo(d * (r + 4), r * 0.5, d * (r + 7), r * 0.86); } });
      mass(ell(0, 0, r, r * 0.88), k > 0.6 && Math.floor(t * 12) % 2 ? '#ffe0ee' : '#e0679a', -r, -r, r * 2, r * 2, { lw: 1.8, s: 2.6 }); dots('#ffd9e8', [[-r * 0.4, -r * 0.3, 2.4], [r * 0.35, -r * 0.1, 1.8], [0, r * 0.36, 1.6]]);
    },
    // 화로지기의 달군 쇳덩이
    ball(q, t) {
      halo(40, '#ff8a3a', 0.6); ctx.rotate(q.x * 0.045); mass(ell(0, 0, 14, 14), '#7a4a44', -14, -14, 28, 28, { lw: 2.2, s: 4, light: 'rgba(255,190,120,0.6)' });
      for (const [c, w] of [['#ff9a3c', 3.6], ['#ffe6a0', 1.5]]) strokes(c, w, () => { ctx.moveTo(-11, -3); ctx.lineTo(-3, 1); ctx.lineTo(1, -6); ctx.lineTo(9, -7); ctx.moveTo(-3, 1); ctx.lineTo(1, 10); });
    },
    // 등롱지기의 진흙
    mud(q, t) {
      const a = Math.atan2(q.vy, q.vx); halo(22, '#c8e07a', 0.5); ctx.rotate(a); mass(poly([[9, 0], [8, -8, -2, -8], [-12, -6, -17, 0], [-12, 6, -2, 8], [8, 8, 9, 0]]), '#7d9150', -17, -8, 26, 16, { lw: 1.8, s: 2.4 }); dots('#dff0a0', [[2, -3, 2], [-3, 2, 1.4]]);
    },
    // 흰 사슴의 초승달
    crescent(q, t) {
      halo(38, q.color, 0.65); strokes(hexA(q.color, 0.5), 2.4, () => { const d = -Math.sign(q.vx || 1); ctx.moveTo(d * 16, -5); ctx.lineTo(d * (18 + Math.abs(q.vx) * 0.05), -5); ctx.moveTo(d * 16, 5); ctx.lineTo(d * (18 + Math.abs(q.vx) * 0.035), 5); });
      ctx.rotate(t * 13); mass(poly([[-12, -11], [8, -17, 14, 0], [8, 17, -12, 11], [3, 8, 4, 0], [3, -8, -12, -11]]), q.color, -13, -15, 27, 30, { lw: 1.9, s: 2.4, light: 'rgba(255,255,255,0.9)', shade: 'rgba(90,60,170,0.34)' });
    },
    // 포자꽃: 통 속 빛물에 젖은 갈고리 씨앗. 빛물이 방울져 떨어짐
    seed(q, t) {
      halo(21, q.color, 0.7); trail(q, q.color, 4.6); ctx.rotate(t * 9 * (q.vx < 0 ? -1 : 1));
      for (let i = 0; i < 6; i++) at(0, 0, i / 6 * Math.PI * 2, () => mass(poly([[3.6, -2.7], [8, -2.6, 11, 2.2], [7, 1.8, 3.6, 2.7]]), '#e6f79a', 3.6, -2.7, 7.4, 5.4, { lw: 1.1, s: 0.8 }));
      mass(ell(0, 0, 6.6, 6.6), '#bfe85c', -6.6, -6.6, 13.2, 13.2, { lw: 1.5, s: 1.9, shade: 'rgba(20,90,50,0.38)', light: 'rgba(255,255,225,0.75)' });
      strokes('rgba(50,110,40,0.6)', 1.3, () => { ctx.moveTo(-1.6, -5.4); ctx.quadraticCurveTo(1.4, 0, -1.4, 5.6); ctx.moveTo(2.6, -4.8); ctx.quadraticCurveTo(5, 0, 2.6, 4.8); }); strokes('#fbffdc', 1.9, () => { ctx.moveTo(-4, -1.8); ctx.quadraticCurveTo(-3.4, -3.6, -2, -4.2); });
    },
    // 솔방울: 도롱이에서 뜯어 던진 비늘 세 겹. 맨 앞 비늘 끝이 가시
    spine(q, t) {
      halo(17, '#ffce7a', 0.55); trail(q, '#ffd98c', 2.4, 4); ctx.rotate(Math.atan2(q.vy, q.vx));
      // 뒤로 젖혀진 비늘 세 겹(미늘) + 맨 앞 가시
      for (const [x, w, c] of [[-9, 5.4, '#9a6238'], [-4.4, 6.8, '#c08048'], [0.6, 6.4, '#dca064']]) mass(poly([[x + 6, 0], [x + 2, -w * 0.62], [x - 3.4, -w], [x - 1.4, -w * 0.3], [x - 2.4, 0], [x - 1.4, w * 0.3], [x - 3.4, w], [x + 2, w * 0.62]]), c, x - 3.4, -w, 9.4, w * 2, { lw: 1.3, s: 1 });
      mass(poly([[15, 0], [6, -3.4, 0.6, -2.6], [-0.8, 0, 0.6, 2.6], [6, 3.4, 15, 0]]), '#ffd998', 0, -3, 15, 6, { lw: 1.3, s: 1 });
    },
    // 종지기 올빼미: 날개에서 떨어진 지붕널
    feather(q, t) {
      halo(18, q.color, 0.45); ctx.rotate(Math.atan2(q.vy, q.vx));
      strokes(hexA(q.color, 0.4), 1.7, () => { for (const y of [-3, 3]) { ctx.moveTo(-14, y); ctx.lineTo(-30 - y * 2, y * 0.6); } });
      ctx.rotate(Math.sin(t * 16 + q.vy) * 0.09); ctx.translate(-13, 0);
      slat(29, 5.6, '#ecc48c'); mass(ell(3.4, 0, 2.1, 2.1), '#ffc95e', 1.2, -2.1, 4.2, 4.2, { lw: 1.1, s: 0.8 });
    },
    // 광맥 수호자: 정동석 조각. 돌껍질 안에 수정 속이 보인다. 떨어지기 전엔 천장에서 금이 가며 흔들림
    rock(q, t) {
      const wait = q.delay > 0, sd = q.x * 0.7;
      if (wait) {
        const p = 0.5 + 0.5 * Math.sin(t * 30); ctx.translate(Math.sin(t * 55 + sd) * 1.3, -7);
        ctx.save(); ctx.translate(0, 9); halo(26, '#d9c0ff', 0.45 + 0.45 * p); ctx.restore();
        strokes(`rgba(244,232,255,${0.5 + 0.5 * p})`, 2, () => { ctx.moveTo(-20, 1); ctx.lineTo(-14, -2); ctx.lineTo(-9, 1); ctx.moveTo(20, 0); ctx.lineTo(15, -3); ctx.lineTo(9, 0); });
      } else { halo(20, '#c9a5ff', 0.4); strokes('rgba(214,190,255,0.45)', 1.8, () => { for (const x of [-7, 0, 7]) { ctx.moveTo(x, -13); ctx.lineTo(x, -17 - Math.min(26, q.vy * 0.05) - (x ? 0 : 6)); } }); ctx.rotate(Math.sin(sd) * 0.5 + q.y * 0.004 * (Math.sin(sd) > 0 ? 1 : -1)); }
      mass(poly([[-7, -9.6], [3.6, -11], [11, -4], [10, 6], [2.4, 11.4], [-7.4, 9.6], [-11.6, 1]]), '#a99ac6', -11.6, -11, 22.6, 22.4, { lw: 1.8, s: 2.8 });
      const gem = poly([[-4.4, -5.4], [3, -6.6], [7, -0.4], [4.6, 5.6], [-1.6, 6.6], [-6.4, 1.4]]); mass(gem, '#7a4fc0', -6.4, -6.6, 13.4, 13.2, { lw: 1.2, s: 1 });
      for (const [a, l, c] of [[-2.5, 6.4, '#c9a5ff'], [-0.7, 6, '#e3ccff'], [0.9, 5.4, '#b48cf2'], [2.4, 6, '#d6b8ff']]) at(0.3, 0, a, () => { ctx.fillStyle = c; poly([[0.4, -1.9], [l * 0.7, -1.6], [l, 0], [l * 0.7, 1.6], [0.4, 1.9]])(); ctx.fill(); });
      dots('#ffffff', [[0.3, 0, wait ? 2.4 : 1.5]]);
    },
    // 늪의 등롱지기: 사공의 등불을 한 조각씩 가둔 거품. 터지기 직전엔 떨림
    bubble(q, t) {
      const end = q.life < 0.6 ? 1 : 0, w = Math.sin(t * (end ? 34 : 6) + q.x * 0.1) * (end ? 1.4 : 0.8), fl = Math.sin(t * 11 + q.x) * 0.7;
      halo(20, q.color, 0.55); ctx.fillStyle = hexA(q.color, 0.2); ell(0, 0, 9.4 + w, 9.4 - w)(); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(-14, -14, 28, 28); ctx.ellipse(-1.6, -1.9, 8.8 + w, 8.8 - w, 0, 0, 7); ell2(0, 0, 9.4 + w, 9.4 - w, hexA('#2a5a4a', 0.34)); ctx.restore();
      ctx.save(); ctx.translate(Math.sin(t * 3 + q.y * 0.05), 1.4); mass(poly([[0, 4.4], [-5, 3.8, -4.2, -0.6], [-3, -3.4, fl, -7], [3.4, -3, 4.2, -0.4], [4.8, 3.8, 0, 4.4]]), end ? '#ff8a5a' : '#ffc24a', -4.2, -7, 8.4, 11.4, { lw: 1.2, s: 1 }); dots('#fffbe0', [[0, 1.4, 1.9, 1.2]]); ctx.restore();
      ell(0, 0, 9.4 + w, 9.4 - w)(); ctx.strokeStyle = 'rgba(16,28,24,0.85)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = window.ART.mix(q.color, '#ffffff', 0.25); ctx.lineWidth = 1.5; ctx.stroke();
      strokes('rgba(255,255,255,0.95)', 1.9, () => { ctx.arc(0, 0, 6.8, Math.PI * 1.08, Math.PI * 1.42); }); dots('rgba(255,255,255,0.95)', [[1.6, -6.8, 1]]);
    },
    // 균사 군주: 산호 갓을 쓴 포자 덩이
    spore(q, t) {
      halo(23, q.color, 0.7); trail(q, q.color, 5); ctx.rotate(Math.max(-0.8, Math.min(0.8, q.vx * 0.003)) + Math.sin(t * 10 + q.vx) * 0.2);
      hypha(PROP, t * 3, [[-4, 3, 2, 9], [0, 3.4, 1.7, 10], [4, 3, 1.3, 9]], 1.15, '#ffd9ea');
      mass(ell(0, 2.4, 4, 3.4), '#ffe9d0', -4, -1, 8, 6.8, { lw: 1.2, s: 1 });
      mass(poly([[-9, 2.5], [-9.4, -9, 0, -9], [9.4, -9, 9, 2.5], [4.4, 5, 0, 3.4], [-4.4, 5, -9, 2.5]]), '#f0567c', -9, -9, 18, 13, { lw: 1.6, s: 2, shade: 'rgba(90,0,90,0.36)', light: 'rgba(255,225,235,0.6)' });
      dots('rgba(110,0,60,0.4)', [[-3.2, -2.9, 1.8, 0.85], [2.4, -4.9, 1.5, 0.8], [5, -0.3, 1.3, 0.9]]); dots('#ffe9c4', [[-3.7, -3.5, 1.8, 0.85], [2, -5.5, 1.5, 0.8], [4.6, -0.9, 1.3, 0.9], [-7, 0.4, 0.9]]);
    },
    // 불티 잠자리: 꼬리에서 떨어진 불붙은 꽈리. 갈라진 껍질 사이로 속불이 비침
    cinder(q, t) {
      halo(20, '#ff9a4a', 0.7); trail(q, '#ffb05a', 3.6, 4); ctx.rotate(Math.atan2(q.vy, q.vx) - Math.PI / 2); const w = Math.sin(t * 22) * 1.6;
      mass(poly([[-4.6, -1], [-5, -7, -2.6 + w * 0.6, -10], [-1.4, -8, w, -15], [1.6, -8.6, 3.4 + w * 0.5, -11], [4.6, -6, 4.6, -1]]), '#ffc24a', -5, -14, 10, 13, { lw: 1.4, s: 1 });
      mass(poly([[0, 9.4], [-2.6, 6.4, -6, 4], [-8, -1.4, -4.4, -4.4], [0, -6.4, 4.4, -4.4], [8, -1.4, 6, 4], [2.6, 6.4, 0, 9.4]]), '#ff7f3a', -7, -5.4, 14, 14.8, { lw: 1.5, s: 1.8, light: 'rgba(255,236,180,0.7)', shade: 'rgba(150,10,40,0.34)' });
      strokes('rgba(140,30,20,0.6)', 0.9, () => { for (const d of [-1, 1]) { ctx.moveTo(d * 2.4, -4.6); ctx.quadraticCurveTo(d * 4.6, 1.6, d * 0.8, 7); } }); dots('#fff3b8', [[0, 0.6, 2.1, 1.5]]);
    },
    // 화로지기: 달궈진 가마 벽돌. 벽돌 조각 사이 줄눈이 이글거림
    fireball(q, t) {
      halo(30, '#ff8a3c', 0.75); trail(q, '#ffa04a', 6.4, 5); ctx.rotate(t * 7 * (q.vx < 0 ? -1 : 1));
      const lump = poly([[-8.6, -9.4], [3, -11], [10.4, -7.6], [9.4, -1], [11.2, 5], [6.6, 10.4], [-5, 10.6], [-10.8, 6.6], [-9.6, 0], [-11, -5.6]]);
      mass(lump, '#ffb43c', -11, -11, 22, 22, { lw: 1.9, s: 1.2, light: 'rgba(255,255,220,0.8)' }); ctx.save(); lump(); ctx.clip();
      for (const [x, y, w, c] of [[-13, -12, 13, '#c4603f'], [1.6, -12, 12, '#a54a36'], [-13, -3.2, 7, '#a54a36'], [-4.4, -3.2, 10.4, '#d8784e'], [7.6, -3.2, 6, '#b8553a'], [-13, 4.6, 14.6, '#b8553a'], [3.2, 4.6, 12, '#c4603f']]) { const h = y < -10 ? 7.2 : y > 4 ? 8 : 6.2; mass(() => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 1.2); }, c, x, y, w, h, { s: 1, line: false }); }
      ctx.restore(); lump(); ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke(); dots('rgba(255,236,150,0.95)', [[0.8, -4, 1.7], [-5.2, 3.8, 1.5], [6.8, 4, 1.4]]);
    },
    // 별: 예고 중엔 하늘에서 반짝이며 떨어질 자리를 비추고, 떨어지며 꼬리를 끎
    star(q, t) {
      const wait = q.delay > 0, R = q.w * 0.62;
      if (wait) { const H = 20 * T - q.y - q.h / 2, p = 0.5 + 0.5 * Math.sin(t * 26), g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, hexA(q.color, 0.3 + 0.2 * p)); g.addColorStop(1, hexA(q.color, 0.05)); ctx.fillStyle = g; ctx.fillRect(-q.w * 0.42, 0, q.w * 0.84, H); for (const [c, w] of [[INK, 4], [q.color, 2]]) strokes(c, w, () => { ctx.ellipse(0, H - 2, 13, 3, 0, 0, 7); }); ctx.scale(0.75 + 0.3 * p, 0.75 + 0.3 * p); }
      else { const a = Math.atan2(q.vy, q.vx); ctx.save(); ctx.rotate(a); const g = ctx.createLinearGradient(-46, 0, 0, 0); g.addColorStop(0, hexA(q.color, 0)); g.addColorStop(1, hexA(q.color, 0.75)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-48, 0); ctx.lineTo(0, -R * 0.8); ctx.lineTo(0, R * 0.8); ctx.fill(); ctx.restore(); }
      halo(R * 2.7, q.color, 0.7); ctx.rotate(t * (wait ? 2 : 8)); const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.56 : R * 1.2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      mass(poly(pts), q.color, -R, -R, R * 2, R * 2, { lw: 1.6, s: R * 0.2, light: 'rgba(255,255,255,0.8)', shade: 'rgba(90,40,150,0.32)' });
      ctx.fillStyle = 'rgba(110,60,150,0.22)'; for (let i = 0; i < 5; i++) { const [x0, y0] = pts[i * 2], [x1, y1] = pts[i * 2 + 1]; poly([[0, 0], [x0 * 0.94, y0 * 0.94], [x1 * 0.94, y1 * 0.94]])(); ctx.fill(); } dots('#fffdf2', [[0, 0, R * 0.3]]);
    },
  };
  function drawProj(q, time) {
    ctx.save(); ctx.translate(q.x + q.w / 2, q.y + q.h / 2); PROJ[q.rock ? 'rock' : q.spine ? 'spine' : q.feather ? 'feather' : q.bubble ? 'bubble' : q.kind || 'seed'](q, time); ctx.restore();
    if (q.rock && q.delay > 0 && Math.random() < 0.3) parts.push({ x: q.x + Math.random() * q.w, y: q.y, vx: 0, vy: 60, life: 0.4, max: 0.4, color: '#8a7f99', size: 2, g: 300 });
  }
  // 충격파: 원점은 바닥 가운데, 오른쪽으로 나아가는 모습. W·H는 판정 크기
  const WAVE = {
    // 균사 군주: 땅에서 앞으로 휘며 솟는 산호 균사
    mycel(w, t, W, H) {
      const k = t * 14; strokes('rgba(255,190,190,0.6)', 2, () => { for (const [x, y] of [[-14, -3], [-20, -8]]) { ctx.moveTo(x, y); ctx.lineTo(x - 13, y); } });
      for (const [x, h, c] of [[-9, 0.55, '#ff7a92'], [-3, 0.85, '#ff9aa6'], [5, 1.12, '#ffc2b8']]) {
        const hh = H * h * (0.94 + 0.08 * Math.sin(k + x)), l = 5 + h * 3;
        mass(poly([[x - 5, 0], [x - 4, -hh * 0.6, x + l, -hh], [x + l * 0.5, -hh * 0.62, x + l * 0.95, -hh * 0.46], [x + l * 0.35, -hh * 0.4, x + 5, 0]]), c, x - 5, -hh, 10 + l, hh, { lw: 1.6, s: 1.6, shade: 'rgba(130,0,90,0.34)', light: 'rgba(255,244,235,0.7)' });
        mass(ell(x + l - 0.6, -hh + 0.8, 2.5, 2.5), '#fff0d2', x + l - 3, -hh - 1.7, 5, 5, { lw: 1.1, s: 0.8 });
      }
    },
    // 종소리: 앞으로 밀려가는 겹겹의 울림
    toll(w, t, W, H) {
      const p = (t * 3) % 1;
      const g = ctx.createLinearGradient(-W * 0.9, 0, W * 0.5, 0); g.addColorStop(0, 'rgba(127,224,208,0)'); g.addColorStop(1, 'rgba(150,240,222,0.6)'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-W * 0.9, 0); ctx.quadraticCurveTo(-W * 0.3, -H * 0.9, 1, -H - 2); ctx.quadraticCurveTo(W * 0.85, -H * 0.5, W * 0.42, 0); ctx.fill();
      for (let i = 0; i < 3; i++) { const o = i * 8 + p * 8 - 4, a = i ? 0.85 - (i + p) * 0.24 : 1, r = 1 - i * 0.13, f = () => { ctx.moveTo(1 - o, -H * r - 1); ctx.quadraticCurveTo(W * 0.85 - o, -H * 0.5 * r, W * 0.42 - o, 0); }; ctx.globalAlpha = Math.max(0.1, a); strokes('#123c3c', 5.2 - i, f); strokes(i ? '#7fe0d0' : '#e6fff8', 2.8 - i * 0.6, f); } ctx.globalAlpha = 1;
      dots('#e6fff8', [[-6, -H * 0.75, 1.3], [2, -H * 0.35, 1.1], [-12, -H * 0.3, 1.2]]);
    },
    // 내리꽂기: 날개 지붕널과 흙먼지 소용돌이
    gust(w, t, W, H) {
      strokes('rgba(255,228,170,0.6)', 1.7, () => { for (const y of [-0.22, -0.5]) { ctx.moveTo(-W * 0.6, y * H); ctx.lineTo(-W * 1.35, y * H + 1); } });
      for (const [x, a, l] of [[-0.42, -2.0, 0.72], [-0.2, -1.62, 0.95], [0.02, -1.25, 1.08], [0.16, -0.82, 0.98]]) {
        at(x * W, -1, a + Math.sin(t * 22 + x * 9) * 0.06, () => slat(H * l, 5, x < 0 ? '#d9ac74' : '#f0c88e'));
      }
      for (const [x, r] of [[-0.6, 4], [-0.3, 5.4], [0.32, 5], [0.05, 6]]) mass(ell(x * W, -r * 0.55, r * 1.2, r * (0.85 + Math.sin(t * 16 + x * 8) * 0.12)), '#e6c8a0', x * W - r, -r * 1.4, r * 2.2, r * 1.7, { lw: 1.3, s: 1.2 });
      for (const [x, y, a] of [[-0.75, -0.9, 0], [-1, -0.45, 4]]) { ctx.save(); ctx.translate(x * W, y * H + Math.sin(t * 9 + a) * 2); ctx.rotate(t * 5 + a); mass(poly([[-4.6, -1.8], [4, -2.2], [5, 0], [3.6, 2], [-4.4, 1.7]]), '#ffdca4', -5, -2, 10, 4, { lw: 1, s: 0.8 }); ctx.restore(); }
    },
    // 늪의 등롱지기: 불빛 머금은 진흙 물결
    mud(w, t, W, H) {
      mass(poly([[-W * 0.85, 0], [-W * 0.45, -H * 0.3, -W * 0.1, -H * 0.85], [W * 0.15, -H * 1.18, W * 0.62, -H * 0.86], [W * 0.3, -H * 0.8, W * 0.3, -H * 0.52], [W * 0.34, -H * 0.2, W * 0.56, 0]]), '#94a052', -W * 0.8, -H, W * 1.4, H, { lw: 1.8, s: 3, shade: 'rgba(40,30,50,0.42)', light: 'rgba(255,214,150,0.75)' });
      strokes('#ffc48f', 1.5, () => { ctx.moveTo(-W * 0.4, -H * 0.42); ctx.quadraticCurveTo(-W * 0.05, -H * 1.02, W * 0.52, -H * 0.9); });
      strokes('rgba(20,26,12,0.55)', 1.2, () => { ctx.moveTo(-W * 0.35, 0); ctx.quadraticCurveTo(-W * 0.1, -H * 0.5, W * 0.12, -H * 0.66); });
      for (const [x, y, r, s] of [[0.5, -1.08, 2.6, 0], [0.1, -1.2, 1.8, 2], [0.78, -0.8, 1.7, 4]]) { const yy = y * H - Math.abs(Math.sin(t * 8 + s)) * 4; mass(ell(x * W, yy, r, r), '#ffc48f', x * W - r, yy - r, r * 2, r * 2, { lw: 1.1, s: 0.7 }); }
    },
    // 광맥 수호자: 발밑을 뚫고 솟는 수정 기둥
    crystal(w, t, W, H) {
      const u = Math.min(1, (0.3 - w.life) / 0.05 + 0.5);
      for (const [x, h, r, l, c] of [[-10, 0.55, 5, -7, '#a37fe6'], [10, 0.62, 5, 7, '#ad8aee'], [0, 1.03, 8, 1, '#d6b8ff'], [-6, 0.3, 4, -5, '#b691f0'], [7, 0.34, 4, 5, '#b691f0']]) {
        const hh = H * h * u; mass(poly([[x - r, 0], [x + l - r * 0.8, -hh * 0.82], [x + l, -hh], [x + l + r * 0.8, -hh * 0.78], [x + r, 0]]), c, x - r, -hh, r * 2, hh, { lw: 1.7, s: r * 0.34, light: 'rgba(255,255,255,0.7)' });
        strokes('rgba(255,250,255,0.75)', 1.1, () => { ctx.moveTo(x + l, -hh + 2); ctx.lineTo(x + l * 0.7 + 1, -hh * 0.74); ctx.lineTo(x + 1, -2); });
      }
      for (let i = -2; i <= 2; i++) mass(poly([[i * 7 - 3.8, 0], [i * 7 - 1, -5 - (i & 1) * 3], [i * 7 + 3.8, 0]]), '#a99ac6', i * 7 - 4, -7, 8, 7, { lw: 1.2, s: 0.9 });
    },
    // 화로지기: 바닥을 핥으며 달리는 불 물결
    ember(w, t, W, H) {
      strokes('rgba(255,170,90,0.6)', 2, () => { for (const [x, y] of [[-14, -4], [-18, -11]]) { ctx.moveTo(x, y); ctx.lineTo(x - 14, y); } });
      for (const [x, h, c, s] of [[-8, 0.62, '#d8452a', 0], [-1, 0.95, '#ff7a34', 2], [6, 1.14, '#ffb04a', 4]]) { const hh = H * h * (0.92 + 0.12 * Math.sin(t * 19 + s)); mass(poly([[x - 6, 0], [x - 7, -hh * 0.5, x + 6, -hh], [x + 3, -hh * 0.62, x + 8, -hh * 0.44], [x + 9, -hh * 0.16, x + 6, 0]]), c, x - 6, -hh, 14, hh, { lw: 1.6, s: 1.7, light: 'rgba(255,245,190,0.75)', shade: 'rgba(150,0,50,0.3)' }); }
      dots('#fff3c4', [[3, -5, 3.4, 1.3], [-5, -4, 2.2, 1.2]]);
    },
    // 바닥에 남은 불: 제자리에서 타다 사그라듦
    flame(w, t, W, H) {
      const k = Math.min(1, w.life / 0.3);
      for (const [x, h, c, s] of [[-8, 0.7, '#e2552c', 0], [8, 0.62, '#e2552c', 3], [0, 1.05, '#ff9a3c', 1.4]]) { const hh = H * h * k * (0.88 + 0.16 * Math.sin(t * 17 + s)); mass(poly([[x - 6, 0], [x - 8, -hh * 0.45, x + Math.sin(t * 13 + s) * 2, -hh], [x + 8, -hh * 0.45, x + 6, 0]]), c, x - 6, -hh, 12, hh, { lw: 1.5, s: 1.6, light: 'rgba(255,245,190,0.75)', shade: 'rgba(150,0,50,0.28)' }); }
      dots('#fff3c4', [[0, -4 * k, 3 * k, 1.4]]);
    },
    // 흰 사슴: 앞으로 기울어 솟는 얼음 결정
    frost(w, t, W, H) {
      strokes('rgba(220,232,255,0.65)', 1.8, () => { for (const [x, y] of [[-14, -3], [-19, -9]]) { ctx.moveTo(x, y); ctx.lineTo(x - 13, y); } });
      for (const [x, h, l, r, c] of [[-10, 0.5, 4, 4.6, '#8ea6e6'], [-3, 0.82, 7, 5.4, '#b4c6f6'], [6, 1.14, 10, 6, '#e2eaff']]) { const hh = H * h * (0.95 + 0.06 * Math.sin(t * 20 + x)); mass(poly([[x - r, 0], [x + l - r * 0.7, -hh * 0.74], [x + l, -hh], [x + l + r * 0.7, -hh * 0.66], [x + r, 0]]), c, x - r, -hh, r * 2 + l, hh, { lw: 1.6, s: 1.7, light: 'rgba(255,255,255,0.8)', shade: 'rgba(60,40,160,0.32)' }); strokes('rgba(255,255,255,0.85)', 1.1, () => { ctx.moveTo(x + l, -hh + 2); ctx.lineTo(x + l * 0.6 + 1, -hh * 0.6); ctx.lineTo(x + 1, -2); }); }
    },
  };
  function drawWave(w, time) {
    if (w.kind === 'ghost') {   // 월식 분신: 흰 사슴의 그림자
      const d = Math.sign(w.vx) || 1, up = w.rise > 0 ? 1 - w.rise / 0.5 : 1, b = { x: -30, y: -66, w: 60, h: 66, vx: d * 500, vy: 0, face: d, flash: 1, phase: 2, state: w.rise > 0 ? 'tele_charge' : 'charge', t: 0.3, ...(w.memo || {}) }; w.memo = null;
      ctx.save(); ctx.translate(w.x + w.w / 2, w.y + w.h); ctx.globalAlpha = 0.66 + 0.34 * up; litSprite(0, -72, 122, 16, () => { ctx.scale(d, 1); drawHartBody(b, time); ctx.globalCompositeOperation = 'source-atop'; const g = ctx.createLinearGradient(0, -130, 0, 0); g.addColorStop(0, '#ffe6f2'); g.addColorStop(0.55, '#ff8ec4'); g.addColorStop(1, '#a03c9a'); ctx.fillStyle = g; ctx.fillRect(-120, -190, 240, 200); }, '#ff9ac8'); ctx.restore(); return;
    }
    ctx.save(); ctx.translate(w.x + w.w / 2, w.y + w.h);
    ctx.save(); ctx.translate(0, -w.h * 0.4); ctx.scale(1, Math.min(1.6, w.h / w.w)); halo(w.w * 1.5, w.color || '#ff9a86', 0.6); ctx.restore();
    if (w.vx < 0) { ctx.scale(-1, 1); lightFlip = -1; }
    if (w.rise > 0) ctx.scale(1, 1 - w.rise / 0.2 * 0.7);
    WAVE[w.kind || 'mycel'](w, time, w.w, w.h); lightFlip = 1; ctx.restore();
  }
  // 균사 군주: 산호 뿔관을 쓴 늙은 왕. 선반버섯 어깨덮개, 균사 수염, 불씨를 품은 뿌리 지팡이. 갓 밑 주름이 안에서 타오른다.
  // 그림은 판정보다 크다: 몸통 접촉 피해는 48×64 그대로, 맞는 판정은 그림에 맞춰 넓힘(bossHurt).
  const bossHurt = b => grown(b, { x: b.x - 14, y: b.y - 26, w: b.w + 28, h: b.h + 26 }, HUGE.boss);
  // 자세표 [기울기, 주저앉음, 머리x, 머리y, 갓 각도, 앞손x, 앞손y, 지팡이 각도, 뒷손x, 뒷손y, 구슬 크기, 화난 눈썹]. 상태가 바뀌면 부드럽게 옮겨 감
  const KING = {
    idle: [0, 0, 0, 0, 0, 34, -35, 0.04, -29, -20, 1, 0.5], sleep: [0.03, 13, 6, 5, 0.17, 27, -30, -0.12, -21, -12, 0.55, 0],
    wake: [-0.06, -3, -2, -3, -0.13, 41, -52, 0.22, -40, -50, 1.3, 1], tele_charge: [-0.17, 9, 12, 5, 0.42, 13, -24, -1.15, -31, -30, 0.9, 1.2],
    charge: [0.24, 5, 13, 5, 0.46, -14, -27, -1.75, -35, -36, 1, 1.2], stun: [-0.1, 8, -5, 3, -0.24, 25, -14, 0.75, -25, -9, 0.6, -0.8],
    tele_leap: [0.04, 19, 2, 3, 0.07, 36, -9, 1.2, -36, -7, 1, 1], leap: [0.05, -7, 0, -3, -0.1, 33, -68, 0.5, -37, -62, 1.2, 1],
    drop: [0.03, -3, 3, 2, 0.12, 27, -58, 2.75, -38, -66, 1.5, 1.2], land: [0, 20, 3, 5, 0.06, 40, -9, 1.35, -41, -6, 1, 1],
    tele_spore: [-0.05, -4, -2, -3, -0.12, 33, -62, 0.05, -35, -76, 2.1, 0.8], dead: [0.06, 17, 6, 6, 0.2, 27, -24, -0.2, -19, -9, 0.7, -1],
  };
  function drawBoss(time, b = boss) {
    if (!b) return;
    const st = ragePose(b, 'land', 'wake'), W = b.flash > 0, C = teleC(W, blink(b.state, time)), hot = isHot(b), sleep = st === 'sleep', dead = st === 'dead', tele = st.startsWith('tele');
    const want = KING[st === 'leap' && b.vy > 60 ? 'drop' : st] || KING.idle, p = b.pose ||= want.slice(); for (let i = 0; i < want.length; i++) p[i] = lerp(p[i], want[i], rdt * (st === 'land' ? 30 : 17));
    const [lean, sq, hdx, hdy, tilt, fx, fy, sa, bx, by, orb, brow] = p, f = b.face, flick = Math.sin(time * 5) * 0.5 + 0.5;
    const ember = dead ? '#ffe3a0' : hot ? '#ffb648' : '#ff6a48', br = Math.sin(time * (sleep ? 1.2 : 2.1)), jit = st === 'tele_charge' || (dead && b.t > 0.6) ? Math.sin(time * 70) * 1.3 : 0;
    const drag = Math.max(-11, Math.min(11, -(b.vx || 0) * 0.02 * f)), fly = st === 'leap' ? Math.max(-8, Math.min(8, -(b.vy || 0) * 0.012)) : 0, sy = -52 + sq + br * 0.6;
    ctx.save(); ctx.translate(b.x + 24 + jit, b.y + 64); ctx.scale(f, 1); lightFlip = f; ctx.rotate(lean);
    if (!W) { ctx.save(); ctx.translate(hdx, -58 + sq + hdy); halo(74, ember, sleep ? 0.14 : 0.3 + flick * 0.1 + (st === 'tele_spore' || dead ? 0.25 : 0)); ctx.restore(); }
    const root = C(dead ? '#c4a896' : '#c08a72');
    const hand = (x, y, up, big = 1) => { for (let i = -1; i <= 1; i++) { const a = (up ? -Math.PI / 2 : Math.PI / 2) + i * 0.55; limb([[x, y], [x + Math.cos(a) * 6 * big + i * 1.4, y + Math.sin(a) * 5 * big, x + Math.cos(a) * 9 * big, y + Math.sin(a) * 10 * big]], 2, root); } mass(ell(x, y, 4.8, 4.4), root, x - 4.8, y - 4, 10, 9, { lw: 1.4, s: 1.2 }); };
    const arm = (s, x, y, robe) => { const ex = (s * 15 + x) / 2 + s * 5, ey = (sy + 8 + y) / 2 + 7; limb([[ex, ey], [x, y]], 4, root); const nx = x - ex, ny = y - ey, l = Math.hypot(nx, ny) || 1, wx = ex + nx * 0.42, wy = ey + ny * 0.42, px = -ny / l * 7.5, py = nx / l * 7.5; mass(poly([[s * 13, sy + 1], [ex - px * 0.4, ey - 6, wx - px, wy - py], [wx + nx / l * 5, wy + ny / l * 5, wx + px, wy + py + 2], [ex, ey + 9, s * 12, sy + 14]]), robe, Math.min(s * 8, wx) - 6, Math.min(sy, wy) - 4, Math.abs(wx - s * 8) + 14, Math.abs(wy - sy) + 18, { lw: 1.7, s: 2.6 }); };
    // 뒷팔
    arm(-1, bx, by, C(hot ? '#8c2f44' : '#742f4b')); hand(bx, by, by < -40);
    // 옷자락: 어두운 안감 → 붉은 옷 → 앞섶 (끝은 실뿌리로 갈라짐)
    const wid = sq * 0.45 + Math.abs(fly) * 0.5;
    const skirt = (l, r, top, tl, tr, n, ph, y0 = 0) => { const a = [[tl, top], [l * 0.62, top * 0.5, l + drag, y0 - 2 - fly * 0.6]]; for (let i = 0; i < n; i++) { const x0 = l + (r - l) * (i + 0.5) / n + drag, x1 = l + (r - l) * (i + 1) / n + drag; a.push([x0, y0 - 8 - fly + Math.sin(time * 2.3 + i + ph) * 1.4, x1, y0 - (i % 2 ? 2.4 : 0) - fly * 0.4]); } a.push([r * 0.66, top * 0.5, tr, top]); return poly(a); };
    mass(skirt(-37 - wid, 35 + wid, sy + 4, -15, 15, 8, 0), C('#5a2340'), -37, sy, 74, -sy, { lw: 1.9, s: 3 });
    mass(skirt(-33 - wid, 29 + wid, sy + 2, -16, 16, 7, 1.4, -2.5), C(hot ? '#b43c4a' : '#a03a58'), -33, sy, 64, -sy, { lw: 1.9, s: 5 });
    if (!W) { strokes('rgba(60,10,34,0.4)', 1.2, () => { for (const k of [-0.8, -0.5, -0.2]) { ctx.moveTo(k * 15, sy + 12); ctx.quadraticCurveTo(k * 24, sy * 0.45, k * 33 + drag, -8 - fly); } }); }
    mass(skirt(-7, 22 + wid * 0.6, sy + 4, -3, 13, 4, 2.7, -5), C('#ecc7a2'), -7, sy, 30, -sy, { lw: 1.5, s: 3.4, shade: 'rgba(120,40,50,0.36)' });
    if (!W) strokes('rgba(120,60,50,0.5)', 0.9, () => { for (const k of [0, 5, 10, 15]) { ctx.moveTo(3 + k * 0.5, sy + 16); ctx.quadraticCurveTo(2 + k, sy * 0.4, k + drag, -9 - fly); } });
    if (hot && !W) strokes(hexA(ember, 0.5 + flick * 0.4), 1.6, () => { ctx.moveTo(-24 + drag, -8); ctx.lineTo(-20, -18); ctx.lineTo(-22, -26); ctx.lineTo(-15, -36); ctx.moveTo(-20, -18); ctx.lineTo(-13, -20); });
    // 허리끈: 균사로 꿴 숲의 물건들. 이 왕이 깨운 것들의 씨앗
    { const by2 = sy * 0.5, hang = (x, l, k, f2) => { const y = by2 + 3 + Math.abs(x) * -0.05, a = Math.sin(time * 2.1 + k) * 0.1 + drag * 0.03; at(x, y, a, () => { strokes(INK, 2.4, () => { ctx.moveTo(0, 0); ctx.lineTo(0, l); }); strokes(C('#f2e6b8'), 1.1, () => { ctx.moveTo(0, 0); ctx.lineTo(0, l); }); ctx.translate(0, l); f2(); }); };
      for (const [c, w2] of [[INK, 4], [C('#f2e6b8'), 2]]) strokes(c, w2, () => { ctx.moveTo(-24, by2 + 1); ctx.quadraticCurveTo(0, by2 + 9, 23, by2); });
      hang(-22, 3, 0, () => { mass(ell(0, 6, 4.4, 6), C('#c08a5a'), -4, 0, 9, 12, { lw: 1.4, s: 1.4 }); if (!W) strokes('rgba(80,40,24,0.75)', 1, () => { for (const y of [3, 6, 9]) { ctx.moveTo(-3.6, y); ctx.lineTo(-1.2, y + 2); ctx.lineTo(1.2, y); ctx.lineTo(3.6, y + 2); } }); });
      hang(-12.5, 5, 1.4, () => shard(0, 0, 12, 3.6, Math.PI, C('#b9a2ff'), 1.4));
      hang(24, 2, 3, () => { mass(poly([[0, 0], [6.4, 2, 5, 8], [3, 11, 0, 13], [-3, 11, -5, 8], [-6.4, 2, 0, 0]]), C('#ff9a4a'), -5, 0, 10, 13, { lw: 1.4, s: 1.4 }); if (!W) dots('#ffeeb0', [[0, 6.4, 1.9, 1.3]]); }); }
    threads(b, time, W, [[-32 - wid + drag, -5, 2.75, 13], [-28 - wid + drag, -3, 2.95, 18], [31 + wid + drag, -5, 0.4, 13], [27 + wid + drag, -3, 0.2, 17]], hexA(ember, 0.95));
    // 선반버섯 어깨덮개 (나이테 무늬)
    const shelf = (x, y, r, a, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); mass(poly([[-r, 0], [-r * 0.95, -r * 0.72, 0, -r * 0.72], [r * 0.95, -r * 0.72, r, 0], [0, r * 0.42, -r, 0]]), C(c), -r, -r * 0.7, r * 2, r, { lw: 1.6, s: 1.8 }); if (!W) { strokes('#f3d9b0', 1.8, () => { ctx.moveTo(-r * 0.9, 0.4); ctx.quadraticCurveTo(0, r * 0.4, r * 0.9, 0.4); }); strokes('rgba(70,26,20,0.45)', 1, () => { ctx.moveTo(-r * 0.7, -r * 0.16); ctx.quadraticCurveTo(0, r * 0.16, r * 0.7, -r * 0.16); ctx.moveTo(-r * 0.45, -r * 0.34); ctx.quadraticCurveTo(0, -r * 0.1, r * 0.45, -r * 0.34); }); } ctx.restore(); };
    shelf(-23, sy + 14, 12, -0.5, '#c4754a'); shelf(-18, sy + 5, 13, -0.3, '#e29a56'); shelf(22, sy + 12, 11, 0.45, '#c4754a'); shelf(16, sy + 5, 12, 0.25, '#e29a56');
    // 지팡이: 뒤틀린 뿌리 끝에 불씨 구슬
    const staff = () => { ctx.save(); ctx.translate(fx, fy); ctx.rotate(sa); const cs = Math.cos(sa + lean), low = st === 'leap' || cs < 0.15 ? 33 : Math.max(8, Math.min(35, (-1 - fy) / cs)); limb([[0, low], [3, low * 0.4, -0.5, 0], [-3.5, -20, 1, -38]], 3.8, C('#a5714c')); limb([[1, -38], [-13, -44, -9, -57], [-3, -66, 6, -61], [11, -57, 9, -51]], 3, C('#a5714c')); limb([[-1, -28], [6, -32, 9, -38]], 2, C('#a5714c')); if (!W) dots('#8fae5e', [[-3, -22, 2], [2, -12, 1.5], [-9, -52, 1.6]]);
      ctx.translate(0.5, -51); if (!W) halo(13 + orb * 9, ember, sleep ? 0.3 : 0.75); form(ell(0, 0, 4.6 + orb * 1.9, 4.6 + orb * 1.9), C(ember), -7, -7, 14, 14, { lw: 1.4, light: 'rgba(255,255,230,0.75)', shade: 'rgba(170,20,30,0.35)' }); if (!W) dots('#fff6d8', [[0, 0.5, 1.4 + orb * 0.8]]); ctx.restore(); };
    const back = st === 'charge' || st === 'tele_charge'; if (back) { staff(); arm(1, fx, fy, C(hot ? '#c44a58' : '#b24262')); hand(fx, fy, false); }
    // 머리: 여기서부터 갓까지 함께 끄덕임
    ctx.save(); ctx.translate(hdx, hdy + sq + br * 0.8); ctx.translate(2, -56); ctx.rotate(tilt); ctx.translate(-2, 56);
    // 뿔관 (갓 뒤에서 솟는 산호)
    const horn = (x, y, a, l, w, n) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, c = C(dead ? '#d9c4a8' : hot ? '#ffc98a' : '#f0b78e'); if (n > 0) { horn(x2, y2, a - 0.5, l * 0.72, w * 0.72, n - 1); horn(x2, y2, a + 0.4, l * 0.8, w * 0.72, n - 1); } limb([[x, y], [(x + x2) / 2 + Math.cos(a + 1.5) * 1.6, (y + y2) / 2 + Math.sin(a + 1.5) * 1.6, x2, y2]], w, c); if (n === 0 && !W) dots(sleep ? '#c98a70' : ember, [[x2, y2, w * 0.62 + (tele ? 0.7 : 0)]]); };
    for (const [x, y, a, l, n] of [[-31, -84, -2.25, 10, 1], [31, -84, -0.9, 10, 1], [-14, -92, -1.9, 13, 2], [14, -92, -1.24, 13, 2]]) horn(x, y, a, l, 4.4, n);
    // 갓 안쪽: 타오르는 주름
    form(poly([[-50, -67], [0, -78, 50, -67], [40, -56, 2, -55], [-38, -56, -50, -67]]), C(hot ? '#6c1c2a' : '#551a2c'), -50, -76, 100, 22, { lw: 1.6 });
    if (!W) for (let i = -13; i <= 13; i++) strokes(hexA(ember, sleep ? 0.2 : 0.4 + 0.3 * Math.sin(time * 4 + i * 0.7) + (st === 'tele_spore' ? 0.25 : 0)), 1.5, () => { ctx.moveTo(i * 1.7 + 1, -66); ctx.quadraticCurveTo(i * 2.8, -63, i * 3.5, -67 + 10 * Math.sqrt(1 - (i / 14) ** 2)); });
    // 얼굴: 옹이 진 나무껍질
    mass(poly([[-15, -67], [-17, -56, -11, -47], [2, -39, 15, -47], [22, -56, 19, -67]]), C(dead ? '#94705f' : '#7d4d4c'), -16, -67, 36, 26, { lw: 1.7, s: 3, top: 'rgba(30,4,16,0.4)', light: 'rgba(255,190,150,0.2)' });
    const eyes = [[-4.6, -57, 3.7], [11.4, -57, 3.4], [-10.6, -61.6, 1.7], [17, -61.4, 1.5], [-7.6, -51.4, 1.4], [13.6, -51.2, 1.3]];
    if (!W) {
      if (sleep || dead) strokes(dead ? '#ffe9bd' : 'rgba(255,150,120,0.6)', 1.5, () => { for (const [x, y, r] of eyes) { ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.7, x + r, y); } });
      else if (st === 'stun') { for (const [x, y, r] of eyes.slice(0, 2)) strokes(ember, 1.3, () => { for (let i = 0; i <= 16; i++) { const a = i * 0.75 + time * 9, q = r * 1.15 * i / 16; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }); dots(hexA(ember, 0.55), eyes.slice(2)); }
      else for (const [x, y, r] of eyes) { if (r > 3) { ctx.fillStyle = '#34121c'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 1.15, (x < 3 ? 0.24 : -0.24) * brow, 0, 7); ctx.fill(); } spore({ hx: 0, x: 0 }, time, x, y, r * 1.36, r * 0.9, (x < 3 ? 0.24 : -0.24) * brow, ember, W, r > 3 ? 0.5 : 0.25); }
    }
    // 이끼 눈썹과 코
    for (const [x, s] of [[-4.8, 1], [11.6, -1]]) limb([[x - 6 * s, -62.4 - brow * 1.6], [x, -64 + Math.max(0, brow) * 0.6, x + 5 * s, -61.4 + brow * 1.3]], 2.1, C('#a3bd68'));
    form(ell(4.4, -51.5, 3, 3.4), C(dead ? '#b08a74' : '#a0665a'), 1.4, -55, 6, 7, { lw: 1.2 });
    const roar = st === 'wake' || st === 'tele_spore'; if (roar) form(ell(3.6, -44.5, 5.4, 4 + Math.sin(time * 40) * 0.6), C('#2a0a12'), -2, -49, 11, 9, { lw: 1.3 });
    // 균사 수염: 가닥마다 따로 흔들림
    const bl = sleep || dead ? 24 : 30;
    for (const [x, l, k] of [[-12, 0.66, 0], [15, 0.62, 1], [-7, 0.88, 2], [11, 0.84, 3], [2, 1, 4]]) { const s = drag * 0.9 + Math.sin(time * 2.4 + k * 1.3) * 1.8, y0 = roar ? -42 : -48, y1 = y0 + bl * l - fly * 1.5; mass(poly([[x - 5, y0], [x - 6, (y0 + y1) / 2, x + s, y1], [x + 6.5, (y0 + y1) / 2, x + 5, y0], [x, y0 - 4, x - 5, y0]]), C(dead ? '#fff0d0' : '#f8e8cc'), x - 5, y0, 11, y1 - y0, { lw: 1.4, s: 1.9, shade: 'rgba(150,70,80,0.32)' }); if (!W && k > 1) dots(ember, [[x + s * 0.75, y1 - 5, 1.5]]); }
    if (!roar) mass(poly([[-9, -47], [-3, -51.6, 3.6, -48], [10, -51.6, 16, -47], [10, -42.6, 3.6, -45.4], [-3, -42.6, -9, -47]]), C(dead ? '#fff0d0' : '#fff4de'), -9, -51, 25, 8, { lw: 1.4, s: 1.4 });
    // 갓: 넓고 무거운 챙, 돋은 무늬
    threads(b, time, W, [[-49, -62, 2.1, 14], [-44, -60, 1.7, 11], [47, -62, 1, 14], [42, -60, 1.4, 11]]);
    const sqz = st === 'land' ? 1 - Math.min(1, b.t / 0.35) : 1; ctx.translate(0, -66); ctx.scale(1 + (1 - sqz) * 0.08, 1 - (1 - sqz) * 0.16); ctx.translate(0, 66);
    const cap = poly([[-54, -64], [-52, -84, -31, -101, -3, -101], [27, -101, 50, -85, 54, -65], [50, -58, 41, -62], [33, -58, 25, -63.4], [13, -61, 2, -65], [-9, -61, -20, -63.4], [-29, -58, -38, -62], [-48, -57, -54, -64]]);
    mass(cap, C(dead ? '#c47a70' : hot ? '#e2503f' : '#d2425a'), -54, -101, 108, 42, { lw: 2.4, s: 8, light: 'rgba(255,220,200,0.42)', shade: 'rgba(60,4,50,0.34)' });
    ctx.save(); cap(); ctx.clip();
    const spots = [[-35, -76, 5.2], [-15, -89, 6.6], [9, -80, 4.4], [24, -91, 3.8], [38, -75, 5.2], [-2, -97, 3], [-25, -67.5, 2.8], [22, -69.5, 3], [-46, -68, 2.4]];
    dots('rgba(50,6,24,0.36)', spots.map(([x, y, r]) => [x + 0.8, y + 1.3, r * 1.1, 0.72])); dots(W ? '#fff' : dead ? '#fff3da' : '#f8dcb6', spots.map(([x, y, r]) => [x, y, r, 0.72]));
    if (!W) strokes('rgba(255,235,215,0.55)', 1.5, () => { lightFlip > 0 ? ctx.ellipse(-3, -64, 45, 32.5, 0, 3.7, 4.3) : ctx.ellipse(-1, -64, 45, 32.5, 0, 5.15, 5.75); });
    if ((hot || dead) && !W) for (const [w, c] of [[4, hexA(ember, 0.35)], [1.7, dead ? '#fffbe6' : '#ffe2a0']]) strokes(c, w, () => { ctx.moveTo(-6, -101); ctx.lineTo(-1, -90); ctx.lineTo(-9, -82); ctx.lineTo(-4, -72); ctx.moveTo(-1, -90); ctx.lineTo(13, -86); ctx.lineTo(18, -74); ctx.moveTo(34, -90); ctx.lineTo(30, -81); ctx.lineTo(36, -70); ctx.moveTo(-40, -86); ctx.lineTo(-33, -82); });
    ctx.restore();
    if (sleep) { toadstool(-30, -90, 8, 4.6, '#c98a4c', '#e9dcc0', -2); toadstool(-23, -95, 5, 3.2, '#c98a4c', '#e9dcc0', 1); toadstool(33, -87, 7, 4, '#c98a4c', '#e9dcc0', 2); if (!W) dots('#7d9a56', [[4, -100, 8, 0.36], [14, -98.6, 6, 0.4], [-40, -81, 5, 0.5]]); }
    ctx.restore();
    // 앞팔 + 지팡이
    if (!back) { staff(); arm(1, fx, fy, C(hot ? '#c44a58' : '#b24262')); hand(fx, fy, false, 0.7); }
    // 예고·상태 효과
    if (!W) {
      if (st === 'tele_spore') for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + time * 5, q = 30 * Math.max(0.15, Math.min(1, b.t / 0.45)); dots(i % 2 ? '#ffc0dc' : ember, [[fx + 3 + Math.cos(a) * q, fy - 51 + Math.sin(a) * q * 0.8, 2.3]]); }
      if (st === 'stun') for (let i = 0; i < 4; i++) { const a = time * 5 + i * Math.PI / 2; dots(Math.sin(a) > 0 ? '#fff0b8' : '#c9925c', [[-14 + Math.cos(a) * 34, -108 + Math.sin(a) * 6, 2.4]]); }
      if (st === 'tele_leap' || st === 'tele_charge') strokes('rgba(255,215,190,0.6)', 1.8, () => { for (const d of st === 'tele_leap' ? [-1, 1] : [-1]) for (const k of [0, 1, 2]) { ctx.moveTo(d * (44 + k * 6), -2 - k * 5); ctx.lineTo(d * (50 + k * 7 + flick * 4), -4 - k * 8); } });
      if (st === 'charge') strokes(hexA(ember, 0.5), 2.4, () => { for (const y of [-84, -58, -34, -12]) { ctx.moveTo(-50, y); ctx.lineTo(-74 - (y % 3) * 6, y); } });
      if (hot && !dead) for (let i = 0; i < 6; i++) { const k = (time * 0.55 + i / 6) % 1; dots(hexA(ember, 0.85 * (1 - k)), [[Math.sin(i * 2.4 + time) * 34, -72 - k * 58, 2 * (1 - k * 0.5)]]); }
      if (dead) for (let i = 0; i < 9; i++) { const k = (time * 0.7 + i / 9) % 1; dots(hexA('#fff0bd', 1 - k), [[Math.sin(i * 1.9) * 40 + Math.sin(time * 2 + i) * 4, -20 - k * 90, 2.6 * (1 - k * 0.4)]]); }
    }
    ctx.restore();
  }
  // ───────────── 보스 셋: 광맥 수호자 · 늪의 등롱지기 · 종지기 올빼미 ─────────────
  // 오른쪽을 보는 자세로 그려 뒤집는다. 공격 예고는 깜빡임 + 공격마다 다른 자세.
  const teleC = (white, on) => white ? () => '#fff' : on ? c => window.ART.mix(c, '#ffffff', 0.42) : c => c;
  const blink = (st, time) => st.startsWith('tele') && Math.floor(time * 14) % 2 === 0;
  const shard = (x, y, l, r, a, c, lw = 1.2) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); form(poly([[-r, 2], [-r * 0.8, -l * 0.7], [0, -l], [r * 0.8, -l * 0.62], [r, 2]]), c, -r, -l, r * 2, l, { lw, light: 'rgba(255,255,255,0.6)' }); ctx.restore(); };

  // 버려진 쇠붙이와 나무: 보스들이 두루 씀
  const IRON = '#b4bfd4', IRON2 = '#7d88a6', WOOD = '#b0815a';
  const threads = (b, t, W, list, col = '#f2e6b8') => hypha({ flash: W ? 1 : 0, hx: 0 }, t, list, 1.7, col);
  // 광맥 수호자: 반으로 쪼개진 정동석이 광부들의 삽과 곡괭이를 주워 단 것. 돌판이 벌어지면 수정 속이 드러난다
  function drawWardenBody(w, time) {
    const st = ragePose(w, 'uncurl', 'tele_rocks'), C = teleC(w.flash > 0, blink(w.state, time)), W = w.flash > 0, hot = isHot(w), sleep = st === 'sleep', dead = st === 'dead';
    const cr = hot ? '#ff9ae0' : '#a9dcff', cr2 = hot ? '#ffd0f0' : '#d9ecff', ph = time * (st === 'idle' ? 3 : 7), br = Math.sin(time * (sleep ? 1.4 : 2.4)) * 0.018;
    const st1 = hot ? '#a273b0' : '#8d84b6', st2 = hot ? '#b484bf' : '#a097c8', st3 = hot ? '#c698cc' : '#b3aad8', deep = hot ? '#6b2f66' : '#4b3f78';
    // 마노 띠: 쪼개진 정동석의 단면
    const agate = (x, y, rx, ry) => { form(ell(x, y, rx, ry), C('#f3ecff'), x - rx, y - ry, rx * 2, ry * 2, { lw: 1.8 }); if (!W) { for (const [k, c] of [[0.84, hot ? '#d88ac8' : '#a48ade'], [0.7, '#e9dcff'], [0.6, deep]]) dots(c, [[x, y, rx * k, ry / rx]]); } };
    if (st === 'roll' || st === 'tele_roll') {   // 공: 단면을 닫고 통째로 굴러옴
      const roll = st === 'roll', spin = roll ? time * 15 : Math.sin(time * 45) * 0.09;
      if (roll) strokes(hexA(cr, 0.45), 2.4, () => { for (const y of [-34, -21, -8]) { ctx.moveTo(-28, y); ctx.lineTo(-56 - (y === -21 ? 14 : 0), y); } });
      ctx.translate(0, -23); ctx.save(); ctx.rotate(spin);
      for (let i = 0; i < 7; i++) shard(Math.sin(i * 0.9) * 19, -Math.cos(i * 0.9) * 19, 12 + (i % 3) * 3, 4.4, i * 0.9, C(i % 2 ? cr : cr2)); ctx.restore();
      const rock = () => { ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + spin, r = 23.5 + (i % 2 ? -1.6 : 0.8); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
      mass(rock, C(st2), -24, -24, 48, 48, { lw: 2.1, s: 5 });
      if (!W) { ctx.save(); ctx.rotate(spin);
        for (const [c, l] of [['rgba(23,17,15,0.75)', 2.6], [hexA(cr, hot ? 0.95 : 0.7), 1.1]]) strokes(c, l, () => { for (const q of [[[-23, -4], [-13, -7], [-9, -20]], [[22, 6], [14, 11], [11, 21]], [[-14, 18], [-9, 11], [-13, -7]], [[14, 11], [-9, 11]], [[12, -20], [15, -8], [23, -3]]]) q.forEach((v, i) => i ? ctx.lineTo(...v) : ctx.moveTo(...v)); });
        agate(3, -1, 10.5, 9); for (const [x, y, l, a] of [[-1, 2, 7, -0.5], [3, 3, 9, 0], [7, 2, 7, 0.5]]) shard(x, y, l, 2.4, a, cr, 0.9); ctx.restore(); }
      return;
    }
    const dig = st === 'tele_burrow', roar = st === 'tele_rocks', up = st === 'erupt', limp = st === 'uncurl' || dead, gap = ease(w, 'dg', roar ? 5 : up ? 3 : sleep ? 0 : 0.9, 14), grow = ease(w, 'dc', roar ? 1.45 : up ? 1.2 : sleep ? 0.72 : dead ? 0.6 : 1, 14);
    ctx.scale(1 - br, 1 + br); if (dig) { ctx.translate(Math.sin(time * 50) * 1.2, 2); ctx.rotate(0.13); } if (roar) { ctx.translate(-5, 0); ctx.rotate(-0.2); } if (up) ctx.rotate(-0.3); if (dead) { ctx.translate(Math.sin(time * 40) * 1.5, 3); ctx.rotate(-0.08); }
    for (let i = 0; i < 4; i++) { const [dx, dy] = sleep || limp || dig ? [0, 0] : gait(ph, i, 4, 3, 3), lx = -29 + i * 12; limb([[lx, -12], [lx - 4, -7 + dy * 0.5], [lx - 1 + dx, -1.4 + dy]], 4, C(hot ? '#7c5488' : '#6c638f')); }
    // 삽: 부러진 자루 + 반짝이게 닳은 날
    const shovel = (x, y, a, back) => at(x, y, a, () => { limb([[-13, 0.6], [2, 0]], 3.6, C(back ? '#86604a' : WOOD)); mass(poly([[0, -4], [3, -9.4], [16, -9, 27, 0.6], [16, 9.4, 3, 9], [0, 4]]), C(back ? IRON2 : IRON), 0, -9, 27, 18, { lw: 1.8, s: 2.4 }); if (W) return; strokes('rgba(40,34,70,0.5)', 1.4, () => { ctx.moveTo(4, 0.4); ctx.lineTo(16, 0.5); }); strokes(back ? 'rgba(255,255,255,0.35)' : '#f7faff', 1.7, () => { ctx.moveTo(14, 7.4); ctx.quadraticCurveTo(21, 5, 25.4, 0.8); ctx.quadraticCurveTo(22, -3, 17, -5.6); }); });
    const beat = dig ? Math.sin(time * 32) : 0, a1 = roar ? -1.15 + Math.sin(time * 30) * 0.12 : up ? -1.25 : dig ? 0.62 + beat * 0.4 : limp || sleep ? 0.12 : 0.16 + Math.sin(ph) * 0.12, rz = roar || up ? 1 : 0;
    limb([[16, -18], [28 + rz * 6, -19 - rz * 6], [32 + rz * 7, -11 - rz * 16 - beat * 3]], 4.6, C(hot ? '#7c5488' : '#6c638f')); shovel(34 + rz * 7, -11 - rz * 17 - beat * 3, a1 - 0.1 + rz * 0.3, true);
    // 돌판 사이로 보이는 수정 속
    form(poly([[-44, -9], [-46, -24], [-34, -40], [10, -43], [27, -30], [28, -9], [0, -5]]), W ? '#fff' : sleep ? window.ART.mix(cr, deep, 0.55) : cr, -46, -42, 74, 36, { lw: 1.8 });
    if (!W && !sleep) { ctx.save(); ctx.translate(-8, -36); halo(30 + gap * 6, cr, 0.25 + gap * 0.08); ctx.restore(); }
    // 갈라진 돌껍질 세 쪽: 예고 때 벌어짐
    const slab = (pts, c, dx, dy, a, x, y, ww, h, cuts) => { ctx.save(); ctx.translate(dx * gap, dy * gap); ctx.rotate(a * gap); mass(poly(pts), C(c), x, y, ww, h, { lw: 2, s: 4.4 }); if (!W) { strokes('rgba(40,24,70,0.42)', 1.3, () => cuts.forEach(q => q.forEach((v, i) => i ? ctx.lineTo(...v) : ctx.moveTo(...v)))); strokes('rgba(255,250,255,0.4)', 1, () => cuts.forEach(q => q.forEach((v, i) => i ? ctx.lineTo(v[0] + 1.1, v[1] + 1) : ctx.moveTo(v[0] + 1.1, v[1] + 1)))); } ctx.restore(); };
    slab([[-30, -43], [-14, -39], [-3, -40], [-1, -22], [-6, -3], [-16, -6], [-28, -3.4], [-24, -24]], st2, 0, 0.35, 0, -30, -42, 30, 38, [[[-20, -34], [-15, -22], [-19, -12]], [[-15, -22], [-7, -18]]]);
    // 등의 쪼개진 단면과 거기서 솟은 수정 밭
    for (const [x, y, l, r, a] of [[-25, -40, 13, 4, -0.6], [-2, -41, 14, 4.2, 0.5], [-17, -42, 19, 5.2, -0.24]]) shard(x, y, l * grow, r, a, sleep && !W ? window.ART.mix(cr, '#5a5480', 0.4) : C(cr2));
    agate(-12, -40, 20, 6.6);
    for (const [x, y, l, r, a] of [[-7, -39, 23, 5.8, 0.12], [-22, -38, 12, 4, -0.42], [-14, -37, 15, 4.6, -0.12], [2, -38, 12, 3.8, 0.4]]) shard(x, y, l * grow, r, a, sleep && !W ? window.ART.mix(cr, '#4a4668', 0.4) : C(cr));
    if (roar && !W) { ctx.save(); ctx.translate(-8, -48); halo(38, cr, 0.6); ctx.restore(); }
    slab([[-45, -8], [-49, -23], [-40, -38], [-29, -43], [-24, -24], [-29, -3.6], [-38, -6]], st1, -1, 0, -0.018, -49, -42, 25, 38, [[[-44, -25], [-36, -20], [-37, -10]], [[-36, -20], [-31, -28]]]);
    slab([[-3, -40], [10, -45], [23, -37], [31, -22], [28, -6], [15, -3], [8, -6], [-5, -2.6], [0, -21]], st3, 0.7, -0.5, 0.02, -4, -44, 35, 40, [[[8, -40], [12, -28], [5, -14]], [[12, -28], [24, -24]]]);
    threads(w, time, W, [[-44, -14, 2.8, 12], [-46, -19, -2.8, 9], [-25, -14, 1.9, 7]], hot ? '#ffc4ec' : '#e6dcff');
    // 머리: 냇돌 얼굴에 박힌 녹슨 곡괭이
    const hx = 26 + (dig ? 2 : 0), hy = -20 + (dig ? 7 : limp ? 5 : sleep ? 5 : 0) + (st === 'idle' ? Math.sin(time * 2.4) * 0.8 : 0), jaw = roar ? 6 : 0;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(limp ? 0.25 : roar ? -0.12 : 0);
    limb([[3, -12], [-3, -30]], 4.4, C(WOOD)); form(poly([[-6.4, -28], [-7, -33], [-3.4, -30.6], [-1.6, -34], [0.4, -28]]), C('#e2b98a'), -7, -34, 7, 6, { lw: 1.1 });   // 부러진 자루
    mass(poly([[4, 2], [13, 9 + jaw, 1, 12 + jaw], [-9, 11, -10, 2]]), C(st1), -10, 2, 21, 13, { lw: 1.6, s: 2.4 }); if (roar && !W) dots('#241536', [[3, 6, 6, 0.75]]);
    mass(poly([[-15, 3], [-16, -10], [-7, -17], [6, -16], [14, -8], [14, 1], [7, 6], [-6, 7]]), C(st3), -16, -17, 30, 24, { lw: 2, s: 3.4 });
    if (!W) { ctx.fillStyle = '#2b1c40'; poly([[-6, -3], [-1, -9, 6, -8], [12, -6, 11, -1], [4, 3.6, -3, 1.6], [-6, 0, -6, -3]])(); ctx.fill(); }
    if (sleep || limp) strokes(limp ? '#ffd166' : '#b9a6e0', 1.9, () => { ctx.moveTo(-2, -2.6); ctx.quadraticCurveTo(3, 0, 8, -2.6); }); else spore({ hx: 0, x: 0 }, time, 3.2, -3, 6, 3.7, 0.08, hot ? '#ff8ad8' : '#ffd166', W, 0.42);
    mass(poly([[-13, -9], [-15, -17, -23, -19], [-11, -23, -2, -19], [10, -22, 22, -30], [30, -34, 39, -32], [27, -26, 17, -15], [9, -8, 2, -9.6], [-6, -11, -13, -9]]), C(IRON), -23, -33, 62, 25, { lw: 1.9, s: 2.6 });
    if (!W) { dots('rgba(186,104,64,0.75)', [[-6, -15, 3, 0.6], [14, -19, 3.4, 0.6], [6, -13.6, 1.8, 0.7]]); strokes('#f7faff', 1.6, () => { ctx.moveTo(24, -28.6); ctx.quadraticCurveTo(31, -32, 36, -31.6); }); }
    ctx.restore();
    limb([[8, -15], [16 + rz * 6, -9 - rz * 2], [20 + rz * 11, -7 - rz * 4 + beat * 3]], 5.4, C(hot ? '#8d6298' : '#7d74a2')); shovel(22 + rz * 11, -7 - rz * 4 + beat * 3, a1 + rz * 0.7, false);
    if (!W) strokes('#f2e6b8', 1.5, () => { for (const k of [0, 3, 6]) { ctx.moveTo(17 + rz * 11 + k * 0.8, -11 - rz * 4 + beat * 3); ctx.lineTo(15 + rz * 11 + k * 0.8, -4 - rz * 4 + beat * 3); } });
  }
  function drawWarden(time) {
    const w = warden; if (!w) return;
    if (w.state === 'under') {   // 땅속: 들썩이는 흙무더기, 자리가 굳으면 금이 환해짐
      const lock = w.t <= 0.45, y = 20 * T, k = lock ? 1 : 0.55;
      ctx.save(); ctx.translate(w.mx + (lock ? Math.sin(time * 60) * 1.4 : 0), y); ctx.save(); ctx.scale(1.3, 0.6); halo(38, '#c9a5ff', 0.35 + 0.45 * k); ctx.restore();
      for (const [x, l, a] of [[-13, 9, -0.5], [0, 14, 0.05], [12, 10, 0.5]]) shard(x, 0, l * k + 3, 3.6, a, '#c9a5ff');
      for (const [x, r, s] of [[-19, 7, 0], [18, 7, 2], [-8, 9, 4], [9, 9, 1], [0, 8, 3]]) form(poly([[x - r, 1], [x - r * 0.7, -r * 0.8 - Math.abs(Math.sin(time * 18 + s)) * 2.4], [x + r * 0.3, -r - Math.abs(Math.sin(time * 18 + s)) * 2.4], [x + r, 1]]), '#9385b8', x - r, -r, r * 2, r, { lw: 1.4 });
      strokes(`rgba(240,226,255,${0.35 + 0.6 * k})`, 1.8, () => { ctx.moveTo(-32, 0); ctx.lineTo(-22, -2); ctx.lineTo(-14, 0.5); ctx.moveTo(14, 0.5); ctx.lineTo(23, -2); ctx.lineTo(33, 0); });
      ctx.restore(); return;
    }
    const f = w.state === 'roll' || w.state === 'hop' ? Math.sign(w.vx || w.face) : w.face;
    litSprite(cx(w), w.y + w.h - 26, 92, 12, () => { ctx.translate(cx(w), w.y + w.h); ctx.scale(f, 1); lightFlip = f; drawWardenBody(w, time); });
  }

  // ───────────── 화로지기: 버려진 가마를 등에 진 늙은 소라게 ─────────────
  // 자세표 [주저앉음, 기울기, 큰집게x, 큰집게y, 집게각, 벌림, 가마불, 눈높이]
  const CRAB = {
    kiln: [15, 0, 36, -25, 0.16, 0, 1.25, 0.1],
    idle: [0, 0, 50, -19, 0.05, 0.3, 0.6, 1], sleep: [17, 0, 37, -25, 0.16, 0, 0.18, 0], wake: [-7, -0.07, 47, -66, -0.95, 1, 1.1, 1.3],
    tele_slam: [-5, -0.13, 26, -80, -1.5, 0.6, 0.8, 1.2], slam: [7, 0.06, 74, -21, 0.12, 0, 0.9, 0.9], tele_mortar: [11, 0.11, 45, -25, 0.05, 0.1, 1.5, 0.6],
    tele_dash: [9, -0.05, 29, -24, -0.35, 0.1, 0.8, 0.8], dash: [2, 0.07, 57, -25, -0.1, 0.25, 0.9, 1], stun: [13, -0.15, 48, -12, 0.4, 0.7, 0.35, 0.5], tele_vent: [15, 0, 46, -23, 0.3, 0, 1.5, 0.6], dead: [16, 0.03, 44, -26, 0.2, 0.1, 0.3, 0.15],
  };
  function drawCrabBody(b, time) {
    const st = ragePose(b, 'tele_vent', 'wake'), W = b.flash > 0, C = teleC(W, blink(b.state, time)), hot = isHot(b), shut = st === 'sleep' || st === 'dead';
    const want = CRAB[st] || CRAB.idle, p = b.pose ||= want.slice(); for (let i = 0; i < want.length; i++) p[i] = lerp(p[i], want[i], rdt * (st === 'slam' ? 34 : 15));
    const [sq, lean, kx, ky, ka, open, fire, eh] = p, fc = hot ? '#fff0b0' : '#ffb04a', fl = 0.5 + 0.5 * Math.sin(time * 9) * Math.sin(time * 5.3), mv = st === 'dash' ? 26 : st === 'idle' ? 8 : 0, ph = time * mv, br = Math.sin(time * (shut ? 1.3 : 2.4));
    const clay = hot ? '#e0693e' : '#d9835a', clay2 = hot ? '#a8452c' : '#a85e44', coal = hot ? '#96594e' : '#8d7280', brick = hot ? ['#c4694c', '#b5583f', '#d27a58'] : ['#b98472', '#a87262', '#c89584'];
    if (st.startsWith('tele') || (st === 'dead' && b.t > 0.6)) ctx.translate(Math.sin(time * 66) * 1.1, 0);
    // 숯 다리: 마디마다 불씨가 남아 있음
    for (const r of [0, 1]) for (let i = 0; i < 3; i++) { const [dx, dy] = mv ? gait(ph, i + r * 1.5, 3, 7, 6) : [0, 0], bx = -22 + i * 17 + r * 3, d = i === 0 ? -1 : i === 1 ? -0.2 : 0.8, k = shut ? 0.55 : 1, jx = bx + d * 20 * k + dx * 0.4, jy = -30 * k + sq + dy * 0.7, ex = bx + d * 27 + dx, ey = -1 + dy, c = C(r ? coal : '#665260');
      limb([[bx, -19 + sq], [jx, jy]], r ? 6.6 : 6, c); const a = Math.atan2(ey - jy, ex - jx), l = Math.hypot(ex - jx, ey - jy); at(jx, jy, a, () => mass(poly([[-4, -4.4], [l * 0.55, -4.6], [l + 1, 0], [l * 0.6, 4], [-4, 4.4]]), c, -4, -4.6, l + 5, 9, { lw: 1.6, s: 1 })); if (!W) dots(hexA(fc, shut ? 0.35 : 0.65 + 0.3 * fl), [[jx, jy, 2]]); }
    ctx.translate(0, sq); ctx.rotate(lean);
    // 작은 집게: 부러진 부젓가락
    limb([[14, -26], [34, -34 + br, 36, -23]], 4.6, C(clay2)); for (const a of [-0.34 - br * 0.06, 0.3]) at(36, -23, a, () => mass(poly([[-2, -2.6], [13, -2.6], [18, 0.4], [13, 2.4], [-2, 2.6]]), C(IRON2), -2, -3, 20, 6, { lw: 1.4, s: 1 }));
    // 가마: 벽돌을 쌓아 올린 둥근 화덕 + 굴뚝
    if (!W) { ctx.save(); ctx.translate(-16, -44); halo(62 + fire * 16, '#ff8a3c', 0.18 + fire * 0.2); ctx.restore(); }
    const kiln = poly([[-46, -14], [-53, -50, -34, -66], [-16, -80, 4, -68], [22, -54, 17, -16], [-14, -8, -46, -14]]);
    mass(poly([[-37, -62], [-41, -90], [-18, -94], [-15, -68]]), C(brick[1]), -41, -92, 26, 30, { lw: 2, s: 3.4 }); if (!W) strokes('rgba(70,24,24,0.5)', 1.2, () => { for (const y of [-72, -80]) { ctx.moveTo(-38, y + 2); ctx.lineTo(-17, y - 1); } ctx.moveTo(-28, -72); ctx.lineTo(-29, -80); });
    mass(poly([[-45, -87], [-46, -92], [-44, -97], [-15, -101], [-12, -96], [-13, -91]]), C(brick[2]), -45, -100, 32, 13, { lw: 1.9, s: 2 });
    if (!W) { ctx.save(); ctx.translate(-30, -99); halo(16 + fire * 14, fc, 0.3 + fire * 0.4); for (let i = 0; i < (shut ? 2 : 5); i++) { const q = (time * (0.6 + fire * 0.5) + i / 5) % 1; dots(hexA(i % 2 ? fc : '#ff7a34', (1 - q) * Math.min(1, fire + 0.2)), [[Math.sin(time * 4 + i * 2) * (3 + q * 5), -q * (18 + fire * 24), 3.4 * (1 - q * 0.7)]]); } ctx.restore(); }
    mass(kiln, C(brick[0]), -50, -76, 70, 64, { lw: 2.3, s: 7 });
    if (!W) { ctx.save(); kiln(); ctx.clip();
      for (const [x, y, c] of [[-46, -26, 1], [-33, -58, 2], [-20, -67, 1], [6, -36, 1], [5, -57, 2], [-45, -47, 1], [9, -25, 2], [-40, -36, 2], [-7, -66, 2]]) { ctx.fillStyle = hexA(brick[c], 0.8); ctx.fillRect(x, y, 12, 8); }
      strokes('rgba(74,26,26,0.62)', 1.5, () => { for (let r = 0; r < 6; r++) { const y = -18 - r * 10; ctx.moveTo(-54, y + 2); ctx.quadraticCurveTo(-16, y + 7, 22, y); for (let i = 0; i < 6; i++) { const x = -48 + i * 13 + (r % 2) * 6; ctx.moveTo(x, y + 4); ctx.lineTo(x + 1, y - 6); } } });
      ctx.restore(); mass(poly([[-49, -47], [-48, -58, -39, -63], [-28, -72, -19, -72], [-17, -67, -23, -66], [-24, -58, -29, -63], [-33, -51, -37, -59], [-41, -45, -44, -52], [-47, -42, -49, -47]]), hot ? '#a89a52' : '#a3b765', -49, -72, 32, 28, { lw: 1.4, s: 2 }); }
    if (hot && !W) for (const [w, c] of [[4.4, 'rgba(255,170,70,0.45)'], [1.8, '#ffe6a0']]) strokes(c, w, () => { ctx.moveTo(-44, -24); ctx.lineTo(-38, -33); ctx.lineTo(-42, -42); ctx.moveTo(-38, -33); ctx.lineTo(-31, -36); ctx.moveTo(13, -28); ctx.lineTo(8, -40); ctx.lineTo(12, -52); ctx.lineTo(4, -62); });
    // 아궁이: 불을 머금은 입. 아치 돌 + 벌어진 쇠창살
    const door = poly([[-27, -19], [-30, -48, -12, -50], [6, -48, 4, -20], [-12, -16, -27, -19]]);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i / 6 * 0.96), x = -12 + Math.cos(a) * 18.4, y = -31 + Math.sin(a) * 19.6; at(x, y, a, () => mass(poly([[-3, -4.6], [4.6, -5.4], [4.6, 5.4], [-3, 4.6]]), C(i % 2 ? clay : brick[2]), -3, -5, 8, 10, { lw: 1.4, s: 1 })); }
    form(door, C('#2e0f14'), -28, -48, 32, 30, { lw: 2.1 }); if (!W) { ctx.save(); door(); ctx.clip(); ctx.translate(-12, -21); halo(28, fc, 0.4 + fire * 0.4); for (const [x, h, s] of [[-8, 15, 0], [7, 14, 2], [0, 22, 1]]) { const hh = h * (0.4 + fire * 0.6) * (0.85 + 0.2 * Math.sin(time * 12 + s)); ctx.fillStyle = s === 1 ? fc : '#ff7a34'; poly([[x - 6, 4], [x - 7, -hh * 0.4, x + Math.sin(time * 9 + s) * 2, -hh], [x + 7, -hh * 0.4, x + 6, 4]])(); ctx.fill(); } ctx.restore();
      for (const [c, w] of [[INK, 4], [IRON2, 1.9]]) strokes(c, w, () => { for (const [x, d] of [[-20, -1.4], [-12, 0], [-4, 1.4]]) { ctx.moveTo(x, -18); ctx.quadraticCurveTo(x + d * (1 + fire * 1.6), -31, x, -46); } }); }
    // 얼굴: 엎어진 항아리 조각 밑에서 내다보는 소라게
    mass(poly([[6, -9], [2, -28, 18, -31], [36, -32, 40, -18], [40, -8, 28, -6], [14, -4, 6, -9]]), C(clay), 4, -31, 36, 26, { lw: 2, s: 3.6 });
    if (!W) strokes('rgba(110,30,20,0.5)', 1.3, () => { ctx.moveTo(11, -17); ctx.quadraticCurveTo(22, -21, 38, -16); });
    for (const [x, y, d] of [[21, -31, -1], [32, -30, 1]]) { const ey = y - 6 - eh * 9 + br * 0.6, ex = x + d * 2 + 2; limb([[x, y + 3], [x + d, (y + ey) / 2, ex, ey]], 3, C(clay)); mass(ell(ex, ey, 5, 5.2), C('#3a1a1c'), ex - 5, ey - 5, 10, 10, { lw: 1.5, s: 1.4 }); if (!W) shut ? strokes('#ff9a5a', 1.5, () => { ctx.moveTo(ex - 3, ey); ctx.quadraticCurveTo(ex, ey + 2.2, ex + 3, ey); }) : spore({ hx: 0, x: 0 }, time, ex + 0.9, ey, 3.7, 2.9, 0.12 * d, fc, W, 0.4); }
    mass(poly([[3, -22], [5, -33], [12, -30], [18, -36], [27, -31], [35, -34], [42, -20], [36, -23], [30, -20], [22, -24], [14, -20], [9, -23]]), C(clay2), 3, -36, 39, 16, { lw: 1.7, s: 2 }); if (!W) strokes('#f6d3a0', 1.3, () => { for (const x of [11, 19, 27]) { ctx.moveTo(x, -27); ctx.lineTo(x + 3, -29.6); ctx.lineTo(x + 6, -27); } });
    strokes(C(INK), 1.7, () => { for (const d of [0, 5, 10]) { ctx.moveTo(25 + d, -11); ctx.quadraticCurveTo(27 + d, -6, 25 + d + Math.sin(time * 7 + d) * 1.6, -2); } });
    threads(b, time, W, [[37, -27, -0.8, 15], [39, -23, -0.4, 13], [-47, -20, 2.8, 11], [-49, -27, -2.9, 9]], '#ffd9a0');
    // 큰 집게: 대장간 쇠집게. 끝이 달아오르면 온다
    const hot2 = st === 'tele_slam' || st === 'slam' || hot, heat = ease(b, 'dg', hot2 ? 1 : shut ? 0.1 : 0.34, 10); limb([[26, -20], [(26 + kx) / 2 + 6, Math.min(-22, (ky - 20) / 2 - 8), kx - Math.cos(ka) * 6, ky - Math.sin(ka) * 6]], 7.4, C(clay));
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(ka); if (!W && heat > 0.5) { ctx.save(); ctx.translate(26, -4); halo(32, fc, 0.55 * heat); ctx.restore(); }
    const tong = (path, x, y, w, h, c) => { mass(path, C(c), x, y, w, h, { lw: 2.1, s: 3 }); if (W) return; ctx.save(); path(); ctx.clip(); const g = ctx.createLinearGradient(8, 0, 38, 0); g.addColorStop(0, 'rgba(255,70,20,0)'); g.addColorStop(0.55, `rgba(255,96,30,${0.85 * heat})`); g.addColorStop(1, `rgba(255,226,130,${heat})`); ctx.fillStyle = g; ctx.fillRect(0, -30, 48, 56); ctx.restore(); path(); ctx.strokeStyle = INK; ctx.lineWidth = 2.1; ctx.stroke(); };
    ctx.save(); ctx.rotate(open * 0.34); tong(poly([[-6, 2], [2, 9], [14, 17, 30, 12], [38, 8, 40, 1], [34, 4, 27, 4], [16, 5, 9, -2]]), -6, -2, 46, 18, IRON2); ctx.restore();
    ctx.save(); ctx.rotate(-open * 0.2); tong(poly([[-10, 4], [-12, -8], [-4, -17], [12, -24, 28, -19], [40, -14, 43, -1], [35, -8, 27, -8], [15, -8, 10, 1], [2, 8, -10, 4]]), -12, -22, 55, 28, IRON); if (!W) strokes('rgba(50,40,70,0.45)', 1.4, () => { ctx.moveTo(0, -13); ctx.quadraticCurveTo(13, -19, 26, -14.6); }); ctx.restore();
    mass(ell(0, -3, 5, 5), C(clay2), -5, -8, 10, 10, { lw: 1.8, s: 1.6 }); if (!W) dots('#ffe6c0', [[-1, -4.4, 1.5]]); ctx.restore();
    if (!W) {
      if (st === 'stun') for (let i = 0; i < 4; i++) { const a = time * 5 + i * Math.PI / 2; dots(Math.sin(a) > 0 ? '#fff0b8' : '#c9925c', [[26 + Math.cos(a) * 24, -62 + Math.sin(a) * 5, 2.4]]); }
      if (st === 'dash') strokes('rgba(255,190,120,0.5)', 2.4, () => { for (const y of [-78, -52, -28]) { ctx.moveTo(-54, y); ctx.lineTo(-80 - (y % 5) * 5, y); } });
      if (st === 'tele_dash') strokes('rgba(255,215,190,0.65)', 1.8, () => { for (const k of [0, 1, 2]) { ctx.moveTo(-46 - k * 6, -3 - k * 5 - sq); ctx.lineTo(-54 - k * 8 - fl * 4, -5 - k * 8 - sq); } });
    }
  }
  function drawCrab(time) { const b = crab; if (b && b.state === 'aimc') { const k = 1 - Math.max(0, b.t) / TL(0.8), x = cx(b); drawColumn('fire', x, 20 * T, 84, 18 * T, -1, 1, 1, time); dots(`rgba(20,8,10,${0.3 + 0.4 * k})`, [[x, 20 * T - 1, 16 + 30 * k, 0.16]]); for (const i of [0, 1, 2]) { const y = 20 * T - 150 + i * 34 + (time * 90 % 34); for (const [c, w] of [[INK, 7], ['#ffb04a', 3.6]]) strokes(c, w, () => { ctx.moveTo(x - 13, y - 9); ctx.lineTo(x, y); ctx.lineTo(x + 13, y - 9); }); } } if (b) litSprite(cx(b), b.y + b.h - 52, 122, 12, () => { ctx.translate(cx(b), b.y + b.h); ctx.scale(b.face, 1); lightFlip = b.face; drawCrabBody(b, time); }); }

  // ───────────── 월식의 흰 사슴: 속이 빈 자작나무 고목. 옆구리 구멍 안이 밤하늘이고, 가지 뿔 사이에 균사로 달을 매달았다 ─────────────
  // 자세표 [몸 낮춤, 기울기, 머리x, 머리y, 머리각, 접은 다리]
  const HART = {
    idle: [0, 0, 36, -78, 0.12, 0], sleep: [25, 0, 40, -40, 0.4, 1], wake: [-2, -0.16, 27, -88, -0.4, 0], tele_charge: [8, 0.08, 48, -45, 0.8, 0], charge: [2, 0.04, 54, -50, 0.78, 0],
    tele_stars: [1, -0.05, 26, -90, -0.55, 0], tele_beams: [1, -0.05, 26, -90, -0.55, 0], tele_leap: [15, 0.04, 40, -58, 0.3, 0], leap: [-3, -0.28, 36, -80, 0.05, 0], drop: [0, 0.26, 44, -66, 0.5, 0], land: [13, 0.06, 44, -58, 0.45, 0], recover: [4, 0.02, 41, -62, 0.4, 0], dead: [25, 0, 42, -37, 0.45, 1],
  };
  // 달: 월식이면 검은 달에 붉은 테
  function moonDisc(x, y, r, dark, time) {
    ctx.save(); ctx.translate(x, y); halo(r * 2.4, dark ? '#ff8ab8' : '#e6ebff', dark ? 0.6 + 0.12 * Math.sin(time * 5) : 0.55);
    mass(ell(0, 0, r, r), dark ? '#241a3c' : '#eef0ff', -r, -r, r * 2, r * 2, { lw: 1.6, s: r * 0.3, light: dark ? 'rgba(255,140,190,0.35)' : 'rgba(255,255,255,0.9)', shade: dark ? 'rgba(0,0,0,0.4)' : 'rgba(110,120,190,0.3)' });
    if (dark) { strokes('#ff9ac8', r * 0.13, () => { ctx.arc(0, 0, r * 0.93, -2.6, 0.5); }); strokes('#fff0f8', r * 0.06, () => { ctx.arc(0, 0, r * 0.95, -1.8, -0.4); }); }
    else dots('rgba(140,150,205,0.42)', [[-r * 0.32, -r * 0.2, r * 0.25, 0.9], [r * 0.3, r * 0.26, r * 0.2, 0.9], [r * 0.12, -r * 0.46, r * 0.13], [-r * 0.24, r * 0.44, r * 0.14]]);
    ctx.restore();
  }
  function drawHartBody(b, time) {
    const st = ragePose(b, 'tele_leap', 'wake'), W = b.flash > 0, C = teleC(W, blink(b.state, time)), hot = isHot(b), shut = st === 'sleep' || st === 'dead';
    const want = HART[st === 'leap' && b.vy > 60 ? 'drop' : st] || HART.idle, p = b.pose ||= want.slice(); for (let i = 0; i < want.length; i++) p[i] = lerp(p[i], want[i], rdt * (st === 'land' ? 28 : 14));
    const [sq, lean, hx, hy0, ha, fold] = p, run = st === 'charge', air = st === 'leap', walk = st === 'idle' && Math.abs(b.vx || 0) > 5, ph = time * (run ? 24 : 9) * (walk && b.vx * b.face < 0 ? -1 : 1), br = Math.sin(time * (shut ? 1.2 : 2.2)), hy = hy0 + br * 0.9;
    const bark = hot ? '#e2cfe4' : '#f6f1ea', bark2 = hot ? '#a98bb8' : '#b7b3cf', peel = hot ? '#ffd9e6' : '#fffaf0', wood = hot ? '#d98aa0' : '#e6bf94', mark = hot ? '#8a2f62' : '#4a4468', twig = hot ? '#c06a96' : '#cfc3cf', twig2 = hot ? '#8a4a78' : '#9a90ae', gl = hot ? '#ff9ac8' : '#dfe6ff', call = st === 'tele_stars' || st === 'tele_beams', SH = 'rgba(66,54,140,0.3)';
    if (st.startsWith('tele') || (st === 'dead' && b.t > 0.6)) ctx.translate(Math.sin(time * 64) * 0.9, 0);
    if (!W) { ctx.save(); ctx.translate(4, -46 + sq); halo(66, gl, shut ? 0.16 : 0.3); ctx.restore(); }
    // 자작나무 껍질눈: 짧고 짙은 가로줄
    const ticks = list => { if (!W) strokes(mark, 1.5, () => { for (const [x, y, l] of list) { ctx.moveTo(x - l / 2, y); ctx.quadraticCurveTo(x, y + 0.9, x + l / 2, y - 0.2); } }); };
    // 다리: 가지 두 마디. 아래로 갈수록 검어짐
    const leg = (x, k, col, back, far) => {
      const top = -32 + sq; let kx, ky, fx, fy;
      if (fold > 0.5) { kx = x + (back ? 13 : 12); ky = -9; fx = x + (back ? -3 : -4); fy = -3; }
      else if (air) { const u = b.vy < 60; kx = x + (back ? -9 : 11); ky = -20; fx = x + (back ? (u ? -27 : -8) : (u ? 15 : 23)); fy = back ? (u ? -6 : -9) : (u ? -13 : 0); }
      else { const [dx, dy] = run ? gait(ph, k, 2, 17, 13) : walk ? gait(ph, k, 2, 7, 6) : [st === 'tele_charge' && !back && k === 0 ? Math.sin(time * 16) * 7 : 0, st === 'tele_charge' && !back && k === 0 ? -5 : 0]; kx = x + dx * 0.45 + (back ? -5 : 3); ky = -17 + sq * 0.5 + dy * 0.6; fx = x + dx + (back ? -2 : 1); fy = dy; }
      const seg = (x0, y0, x1, y1, w0, w1) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); at(x0, y0, a, () => { mass(poly([[-1, -w0], [l * 0.4, -w1 * 0.9], [l + 1, -w1], [l + 1, w1], [l * 0.4, w1 * 0.9], [-1, w0], [-2 - w0 * 1.5, 0, -1, -w0]]), col, -w0, -w0, l + w0 + 1, w0 * 2, { lw: 1.6, s: 1 }); if (!W && !far) strokes(mark, 1.2, () => { for (const u of [0.42, 0.72]) { ctx.moveTo(l * u, -w1 * 0.7); ctx.lineTo(l * u + 0.6, w1 * 0.3); } }); }); };
      seg(kx, ky, fx, fy - 3, 2.6, 1.9); seg(x, top, kx, ky, back ? 5.4 : 4.4, 2.8);
      form(poly([[fx - 3, fy - 5.4], [fx + 2.6, fy - 5.4], [fx + 5, fy], [fx - 3.6, fy]]), C(hot ? '#6a2450' : '#4a4468'), fx - 3, fy - 5, 8, 5, { lw: 1.2 });
    };
    ctx.save(); if (air) ctx.rotate(lean);
    leg(-20, 1, C(bark2), true, true); leg(18, 1, C(bark2), false, true);
    if (!air) ctx.rotate(lean);
    // 꼬리: 말려 벗겨진 껍질
    mass(poly([[-26, -45 + sq], [-37, -56 + sq + br * 2, -42, -46 + sq], [-40, -42 + sq], [-36, -45 + sq], [-37, -36 + sq], [-32, -39 + sq], [-26, -37 + sq]]), C(peel), -42, -52 + sq, 17, 16, { lw: 1.6, s: 1.8, shade: SH });
    // 목 → 몸통: 옹이 진 줄기
    mass(poly([[8, -46 + sq], [16, -62 + sq, hx - 9, hy - 5], [hx + 2, hy + 9], [hx - 2, -42 + sq, 25, -29 + sq], [14, -24 + sq, 8, -46 + sq]]), C(bark), 6, hy, hx - 2, -hy - 26, { lw: 1.9, s: 3.4, shade: SH });
    { const nx = u => 18 + (hx - 20) * u, ny = u => -50 + sq + (hy + 52 - sq) * u; ticks([[nx(0.42) - 1, ny(0.42), 6], [nx(0.66) + 1, ny(0.66) + 2, 5], [nx(0.84) - 1, ny(0.84) + 2, 4]]); }
    mass(poly([[-29, -38 + sq], [-31, -56 + sq, -12, -54 + sq], [4, -56 + sq, 16, -55 + sq], [31, -46 + sq, 26, -31 + sq], [18, -22 + sq, 2, -25 + sq], [-14, -21 + sq, -24, -26 + sq], [-29, -31 + sq, -29, -38 + sq]]), C(bark), -30, -55 + sq, 58, 33, { lw: 2, s: 4.6, shade: SH });
    ticks([[-24, -49 + sq, 5], [-6, -52 + sq, 7], [-25, -31 + sq, 4], [9, -28 + sq, 6], [-10, -26 + sq, 5]]);
    // 속 빈 고목: 옆구리 구멍 안에 밤하늘이 있다. 별을 부를 때 환해짐
    const sky = ease(b, 'dg', call ? 1 : shut ? 0.15 : 0.45, 10), hole = poly([[-20, -40 + sq], [-19, -49 + sq, -8, -48 + sq], [2, -50 + sq, 8, -42 + sq], [9, -34 + sq, -1, -32 + sq], [-14, -29 + sq, -20, -40 + sq]]);
    if (!W && call) { ctx.save(); ctx.translate(-6, -40 + sq); halo(30, gl, 0.8); ctx.restore(); }
    form(poly([[-23, -40 + sq], [-22, -52 + sq, -8, -50.6 + sq], [4, -53 + sq, 11, -43 + sq], [12, -31 + sq, -1, -29 + sq], [-17, -26 + sq, -23, -40 + sq]]), C(wood), -23, -52 + sq, 35, 25, { lw: 1.5 });
    form(hole, W ? '#fff' : hot ? '#4a1244' : '#251f58', -20, -49 + sq, 29, 18, { lw: 1.4, light: hot ? 'rgba(255,90,170,0.35)' : 'rgba(120,130,255,0.35)' });
    if (!W) { const S3 = [[-15, -41], [-9, -45], [-4, -38], [2, -43], [5, -37]]; strokes(hexA(gl, 0.3 + sky * 0.6), 0.9, () => S3.forEach(([x, y], i) => i ? ctx.lineTo(x, y + sq) : ctx.moveTo(x, y + sq))); dots(hot ? '#ffd0e6' : '#fff6cc', S3.map(([x, y], i) => [x, y + sq, (1.3 + sky * 1.5) * (1 + 0.25 * Math.sin(time * 5 + i * 1.7))])); dots(hexA('#ffffff', 0.7), [[-12, -36 + sq, 0.7], [-1, -46 + sq, 0.7], [0, -34.6 + sq, 0.7]]); }
    // 가슴 갈기: 종잇장처럼 말려 벗겨진 껍질
    at(21, -50 + sq, 0.08 + br * 0.03, () => {
      mass(poly([[-11, 0], [-13, 9, -10, 17], [-7.4, 12.6], [-5.6, 23, -1, 28.6], [1, 20], [4, 25, 8.6, 25.4], [8, 17], [11, 18.6, 14.4, 17], [12.6, 8, 9.6, 0], [0, -6, -11, 0]]), C(hot ? '#eebfd4' : '#dfd8ea'), -13, -4, 27, 32, { lw: 1.6, s: 2, shade: SH });
      mass(poly([[-11, -1], [-12.4, 5, -8.6, 10], [-6, 6.6], [-4, 13, 0.4, 16], [2, 10.4], [5, 13.4, 9, 13], [8.4, 8], [11, 8.6, 13, 6.6], [11.4, 1, 9.4, -2], [0, -8, -11, -1]]), C(peel), -12, -6, 25, 22, { lw: 1.5, s: 1.8, shade: SH });
      if (!W) strokes(mark, 1.2, () => { for (const [x, y] of [[-6, 1.6], [2, 5], [6, 1], [-3, 18.6]]) { ctx.moveTo(x - 1.8, y); ctx.lineTo(x + 1.6, y + 0.5); } }); });
    // 머리와 가지 뿔, 균사로 매단 달
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ha);
    const antler = (s, col, far2) => { const x = far2 ? 2 : -3; limb([[x, -7], [x - 14 * s, -16, x - 19 * s, -34]], 4, col); limb([[x - 19 * s, -34], [x - 23 * s, -50, x - 13 * s, -64]], 3, col); limb([[x - 13 * s, -19], [x - 22 * s, -21, x - 30 * s, -31]], 2.6, col); limb([[x - 23 * s, -24], [x - 30 * s, -22]], 1.8, col); limb([[x - 20 * s, -40], [x - 27 * s, -44, x - 34 * s, -54]], 2.3, col); limb([[x - 27 * s, -46], [x - 35 * s, -45]], 1.6, col); limb([[x - 20 * s, -52], [x - 23 * s, -60, x - 27 * s, -68]], 2, col);
      if (!W) { strokes(mark, 1.1, () => { for (const [q, y] of [[14, -21], [18.6, -30], [20.6, -45], [17, -58]]) { ctx.moveTo(x - (q - 1.6) * s, y); ctx.lineTo(x - (q + 1.6) * s, y + 0.6); } }); for (const [q, y, a] of [[13, -65, -1.2], [30, -31, -2.5], [34, -54, -2], [27, -68, -1.8], [30, -22, 3]]) { ctx.fillStyle = hexA(gl, 0.95); at(x - q * s, y, s > 0 ? a : Math.PI - a, () => { blade(5.4, 2.1)(); ctx.fill(); }); } } };
    antler(-0.82, C(twig2), true);
    if (!b.moonless) { const up = call ? 1 + 0.12 * Math.sin(time * 22) : 1; if (!W) strokes('#f2e6b8', 1, () => { for (const [x, y] of [[-20, -56], [-14, -62], [13, -62], [19, -54]]) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x * 0.6, -58, x * 0.34, -44 - 13 * up); } }); W ? (form(ell(0, -44, 14, 14), '#fff', -14, -58, 28, 28)) : moonDisc(0, -44, 14 * up, hot, time); }
    antler(0.9, C(twig), false);
    at(-7, -4, Math.PI + 0.42, () => mass(blade(17, 5.4, 0.45), C(peel), 0, -5, 17, 10, { lw: 1.5, s: 1.2 }));   // 귀
    mass(poly([[-9, 4], [-11, -10, 1, -10], [9, -9, 14, -3], [22, 0, 24, 5], [23, 11, 15, 10], [4, 11, -2, 10], [-8, 10, -9, 4]]), C(bark), -10, -10, 34, 21, { lw: 1.8, s: 2.8, shade: SH });
    ticks([[-4, 5, 4], [12, 6.6, 4], [-4.6, -5.4, 3.4]]);
    form(poly([[19, 1], [25, 2, 24.6, 6], [22, 9, 19.6, 6]]), C(hot ? '#6a2450' : '#4a4468'), 19, 1, 6, 7, { lw: 1.1 }); if (st === 'wake') strokes(C(INK), 2, () => { ctx.moveTo(13, 9); ctx.lineTo(20, 9 + Math.sin(time * 40)); });
    if (!W) { if (shut) strokes(mark, 1.8, () => { ctx.moveTo(0.4, -1); ctx.quadraticCurveTo(4.6, 2.2, 8.6, -0.4); }); else { ctx.fillStyle = mark; poly([[-0.8, -1.4], [4, -6.8, 10.4, -0.6], [5, 3.4, -0.8, -1.4]])(); ctx.fill(); spore({ hx: 0, x: 0 }, time, 4.9, -1.4, 4.2, 2.6, 0.12, hot ? '#ff5a9e' : '#8fb0ff', W, 0.4); } if (hot) strokes('#ff5a9e', 1.6, () => { ctx.moveTo(2, 3); ctx.quadraticCurveTo(3, 6, 1.6, 9); }); }
    ctx.restore();
    ctx.restore(); ctx.save(); if (air) ctx.rotate(lean); leg(-23, 0, C(bark), true); leg(14, 0, C(bark), false); ctx.restore();
    if (!W) {
      if (run) strokes(hexA(gl, 0.6), 2.2, () => { for (const y of [-70, -48, -26, -10]) { ctx.moveTo(-42, y); ctx.lineTo(-72 - (y % 7) * 4, y); } });
      if (hot && !shut) for (let i = 0; i < 6; i++) { const k = (time * 0.5 + i / 6) % 1; dots(hexA(gl, 0.85 * (1 - k)), [[Math.sin(i * 2.4 + time) * 34, -30 - k * 80, 2 * (1 - k * 0.5)]]); }
      if (st === 'recover') for (let i = 0; i < 2; i++) { const k = (time * 1.3 + i / 2) % 1; dots(hexA('#ffffff', 0.4 * (1 - k)), [[hx + 26 + k * 16, hy + 14 - k * 4, 3 + k * 4]]); }
    }
  }
  function drawHart(time) { const b = hart; if (b && !hartGone(b)) huge(b, HUGE.hart, () => litSprite(cx(b), b.y + b.h - 72, 122, 12, () => { ctx.translate(cx(b), b.y + b.h); ctx.scale(b.face, 1); lightFlip = b.face; drawHartBody(b, time); })); }

  // ───────────── 지형지물 그리기 ─────────────
  // 불기둥·달빛 기둥: age<0 예고(가는 빛+바닥 표식), 0~live 다침, 그 뒤 사그라듦
  function drawColumn(kind, x, y, w, h, age, live, k, time) {
    const fire = kind === 'fire', col = fire ? '#ff9a3c' : COLC[kind] || '#e6ebff', cl = v => Math.max(0, Math.min(1, v));
    ctx.save(); ctx.translate(x, y);
    if (age < 0) {
      const p = 0.5 + 0.5 * Math.sin(time * 28), g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, hexA(col, 0)); g.addColorStop(0.5, hexA(col, 0.1 + 0.16 * k + 0.08 * p)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h, w, h);
      for (const [c, l] of [[INK, 4.4], [col, 2.3]]) strokes(c, l, () => { ctx.ellipse(0, -2, w * 0.5 * (0.5 + 0.5 * k), 4, 0, 0, 7); });
      if (fire) for (let i = 0; i < 4; i++) { const q = (time * 2.4 + i / 4) % 1; dots(hexA('#ffb05a', 1 - q), [[(i - 1.5) * w * 0.2, -q * (16 + 26 * k), 2.4 * (1 - q * 0.6)]]); }
      ctx.restore(); return;
    }
    const a = age < live ? cl(age / 0.06) : 1 - cl((age - live) / 0.22), ww = w * (0.35 + 0.65 * a) / 2; ctx.globalAlpha = a;
    if (kind === 'root' || kind === 'gem') {   // 땅에서 솟는 가시: 균사 산호 / 수정
      const g = kind === 'gem', hh = h * 1.12 * a; ctx.globalAlpha = 1; dots('rgba(20,10,16,0.55)', [[0, 0, w * 0.62, 0.2]]);
      for (const [x, k, l, c] of g ? [[-w * 0.3, 0.62, -5, '#8f6fd8'], [w * 0.3, 0.7, 5, '#a585ea'], [0, 1, 0, '#d3b8ff']] : [[-w * 0.32, 0.6, -8, '#e0607c'], [w * 0.3, 0.7, 7, '#f07d92'], [0, 1, 2, '#ffb3b0']]) { const r = w * 0.19, t2 = hh * k; mass(poly(g ? [[x - r, 2], [x + l - r, -t2 * 0.72], [x + l, -t2], [x + l + r, -t2 * 0.66], [x + r, 2]] : [[x - r, 2], [x - r, -t2 * 0.6, x + l, -t2], [x + r * 1.1, -t2 * 0.5, x + r, 2]]), c, x - r, -t2, r * 2 + 4, t2, { lw: 1.9, s: 2.2, light: 'rgba(255,255,255,0.7)', shade: 'rgba(70,10,90,0.32)' }); }
      ctx.restore(); return;
    }
    if (kind === 'geyser') {   // 물기둥
      ctx.globalAlpha = a * 0.92; const top = -h * a, W2 = ww * 1.1; mass(poly([[-W2, 2], [-W2 * 0.7, top * 0.5, -W2 * 0.9, top + 14], [-W2 * 1.5, top - 6, -W2 * 0.4, top + 2], [0, top - 16 + Math.sin(time * 30) * 4, W2 * 0.4, top + 2], [W2 * 1.5, top - 6, W2 * 0.9, top + 14], [W2 * 0.7, top * 0.5, W2, 2]]), '#4fae9c', -W2, top, W2 * 2, h, { lw: 2.4, s: 4, light: 'rgba(230,255,240,0.6)' });
      strokes('rgba(235,255,245,0.75)', 2.2, () => { for (const x of [-0.4, 0.1, 0.5]) { const o = (time * 3 + x) % 1; ctx.moveTo(x * W2, -h * o * 0.7); ctx.lineTo(x * W2, -h * o * 0.7 - 26); } }); for (let i = 0; i < 6; i++) { const q = (time * 2 + i / 6) % 1; dots(hexA('#d8fff0', 1 - q), [[Math.sin(i * 2.6) * (14 + q * 30), top + q * 50 - 10, 3 * (1 - q * 0.5)]]); }
      ctx.restore(); return;
    }
    if (fire) { const n = 15, side = (d, s, r) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), q = d > 0 ? 1 - u : u; return [d * r * (1 - q * q * 0.8) * (1 + 0.16 * Math.sin(q * 16 - time * 26 + s + d)), -h * a * q * 0.96]; });
      for (const [r, c, s] of [[1.25, '#d8452a', 0], [0.9, '#ff8a34', 2], [0.5, '#ffe08a', 4]]) { ctx.fillStyle = c; ctx.beginPath(); [...side(-1, s, ww * r), [Math.sin(time * 16 + s) * 4, -h * a * (1.05 - s * 0.035)], ...side(1, s, ww * r)].forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); if (!s) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); } ctx.fill(); }
      for (let i = 0; i < 5; i++) { const q = (time * 1.7 + i / 5) % 1; dots(hexA('#ffcf7a', 1 - q), [[Math.sin(i * 3 + time * 5) * ww * 1.3, -h * q, 2.2]]); }
    } else { ctx.globalCompositeOperation = 'lighter'; for (const [r, c, al] of [[1.25, '#8fa0ff', 0.5], [0.8, '#dfe6ff', 0.75], [0.36, '#ffffff', 0.9]]) { const g = ctx.createLinearGradient(-ww * r, 0, ww * r, 0); g.addColorStop(0, hexA(c, 0)); g.addColorStop(0.3, hexA(c, al)); g.addColorStop(0.7, hexA(c, al)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.fillRect(-ww * r, -h, ww * 2 * r, h); } ctx.save(); ctx.scale(1, 0.24); halo(ww * 2.4, '#ffffff', 0.9); ctx.restore(); }
    ctx.restore();
  }
  function drawHazards(time) {
    if (room.door && tileAt(...room.door.tiles[0]) === 'd') {   // 봉인된 문: 엉킨 뿌리와 박동하는 매듭
      const [x, y] = room.door.tiles[0], col = STAGES[stageOf(room.links.right.to)].col, p = 0.5 + 0.5 * Math.sin(time * 2);
      ctx.save(); ctx.translate(x * T, y * T); ctx.fillStyle = 'rgba(8,5,12,0.9)'; ctx.fillRect(2, 0, T, 3 * T);
      const root = window.ART.mix(art.theme.tile, '#c08a62', 0.72);
      for (const [a, m, b2, w] of [[2, 20, 4, 5], [12, -4, 16, 6], [21, 9, 10, 5], [7, 22, 21, 4]]) { const pts = [[a, -2], [m, 3 * T * 0.5, b2, 3 * T + 2]]; limb(pts, w, root); ctx.save(); ctx.translate(-w * 0.22, 0); poly(pts, false)(); ctx.strokeStyle = 'rgba(255,240,205,0.32)'; ctx.lineWidth = w * 0.24; ctx.stroke(); ctx.restore(); }
      ctx.translate(12, 1.5 * T); halo(34, col, 0.35 + 0.35 * p); hypha(PROP, time, [[-7, -7, -2.4, 11], [7, -8, -0.8, 12], [-8, 6, 2.6, 11], [7, 7, 0.7, 10], [0, 9, 1.6, 9]], 1.2, window.ART.mix(col, '#fff3cf', 0.5));
      mass(ell(0, 0, 9, 10), window.ART.mix(root, '#ffffff', 0.08), -9, -10, 18, 20, { lw: 1.9, s: 2.4 }); mass(ell(0, 0, 4.4 + p, 5 + p), col, -5, -6, 10, 12, { lw: 1.3, s: 1.5, light: 'rgba(255,255,255,0.7)' }); ctx.restore();
    }
    for (const j of jets) {
      const t = cyc(j), x = j.x * T + T / 2, y = j.y * T, left = j.on + j.off - t;
      if (x < cam.x - 60 || x > cam.x + VW + 60) continue;
      if (t < j.on) drawColumn('fire', x, y, JET_W + 6, j.h * T, t, j.on - 0.1, 1, time); else if (left < JET_WARN) drawColumn('fire', x, y, JET_W + 6, j.h * T, -1, 1, 1 - left / JET_WARN, time);
      const lit = t < j.on || left < JET_WARN;
      mass(poly([[x - 17, y + 3], [x - 15, y - 3, x - 10, y - 7], [x + 10, y - 7], [x + 15, y - 3, x + 17, y + 3]]), '#a87868', x - 17, y - 7, 34, 10, { lw: 1.7, s: 2 });
      strokes('rgba(50,20,30,0.55)', 1.1, () => { ctx.moveTo(x - 10, y - 3); ctx.lineTo(x - 8, y + 1.6); ctx.moveTo(x + 11, y - 2.6); ctx.lineTo(x + 8, y); ctx.lineTo(x + 9, y + 2); });
      ctx.fillStyle = INK; ell(x, y - 6.4, 9.4, 2.7)(); ctx.fill(); ctx.fillStyle = lit ? '#ffd07a' : '#d65a34'; ell(x, y - 6, 7.4, 1.6)(); ctx.fill();
    }
    for (const m of moons) {
      const t = cyc(m), on = t < m.on, x0 = m.x0 * T, W = (m.x1 - m.x0 + 1) * T, y = m.y * T, end = m.on - t, soon = m.on + m.off - t;
      const a = on ? (end < 0.7 ? 0.45 + 0.4 * Math.abs(Math.sin(time * 16)) : 1) : 0;
      ctx.save(); ctx.translate(x0, y);
      if (!on) { ctx.globalAlpha = soon < 0.45 ? 0.75 : 0.32; ctx.setLineDash([5, 6]); ctx.strokeStyle = '#cfdcff'; ctx.lineWidth = 1.5; ctx.strokeRect(2, 1, W - 4, 7); ctx.setLineDash([]); ctx.restore(); continue; }
      ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, 4, 0, 46); g.addColorStop(0, 'rgba(210,222,255,0.42)'); g.addColorStop(1, 'rgba(210,222,255,0)'); ctx.fillStyle = g; for (const k of [0, 8]) { ctx.globalAlpha = a * (k ? 0.5 : 0.6); ctx.beginPath(); ctx.moveTo(6 + k * 2, 5); ctx.lineTo(W - 6 - k * 2, 5); ctx.lineTo(W + 12 - k * 3, 46); ctx.lineTo(-12 + k * 3, 46); ctx.fill(); } ctx.globalAlpha = a;
      mass(poly([[0, 1], [W / 2, -2, W, 1], [W - 2, 6, W - 9, 6.4], [W / 2, 9, 9, 6.4], [2, 6, 0, 1]]), '#d3dcff', 0, -1, W, 9, { lw: 1.7, s: 2, light: 'rgba(255,255,255,0.9)', shade: 'rgba(70,60,170,0.34)' });
      strokes('#ffffff', 2, () => { ctx.moveTo(5, 1.2); ctx.quadraticCurveTo(W / 2, -1.6, W - 5, 1.2); }); for (let i = 0; i < 4; i++) { const q = (time * 0.5 + i / 4) % 1; dots(`rgba(240,244,255,${1 - q})`, [[W * (0.15 + i * 0.23), 12 + q * 26, 1.4]]); }
      ctx.restore();
    }
    for (const q of icicles) {
      if (q.st === 'gone' && q.t < 0.9) continue; const grow = q.st === 'gone' ? Math.min(1, (q.t - 0.9) / 1.6) : 1, sh = q.st === 'shake' ? Math.sin(time * 70) * 1.8 : 0;
      ctx.save(); ctx.translate(q.x + 7 + sh, q.y - 5); if (q.st === 'shake') halo(28, '#e6ebff', 0.6); if (q.st === 'fall') strokes('rgba(220,232,255,0.5)', 1.8, () => { for (const x of [-5, 0, 5]) { ctx.moveTo(x, -4); ctx.lineTo(x, -26 - (x ? 0 : 10)); } }); ctx.scale(1, grow);
      for (const [x, l, r] of q.st === 'fall' ? [[0, 36, 7]] : [[-8, 15, 4], [8, 19, 4], [0, 36, 7]]) mass(poly([[x - r, 0], [x - r * 0.6, l * 0.5, x, l], [x + r * 0.6, l * 0.5, x + r, 0]]), '#c8d8ff', x - r, 0, r * 2, l, { lw: 1.6, s: r * 0.36, light: 'rgba(255,255,255,0.9)', shade: 'rgba(60,50,160,0.34)' });
      strokes('rgba(255,255,255,0.8)', 1.1, () => { ctx.moveTo(-2.6, 3); ctx.lineTo(-0.6, 26); }); ctx.restore();
    }
  }
  function drawEvents(time) {
    if (fight) for (const d of fight.due) {   // 나타날 자리 예고
      const k = 1 - d.t / d.max, x = d.x * T + T / 2, y = d.y * T + T / 2, col = STAGES[stageOf(room.id)].col, r = (d.big ? 40 : 26) * (1.5 - 0.6 * k);
      ctx.save(); ctx.translate(x, y); halo(r * 1.5, col, 0.2 + 0.5 * k); ctx.rotate(time * 3); for (const [c, w] of [[INK, 4.6], [col, 2.4]]) strokes(c, w, () => { for (let i = 0; i < 3; i++) { ctx.moveTo(Math.cos(i * 2.1) * r, Math.sin(i * 2.1) * r); ctx.arc(0, 0, r, i * 2.1, i * 2.1 + 1.3); } }); ctx.restore();
      dots(hexA('#fff6dc', k), [[x, y, 3 + 4 * k]]);
    }
    const C = chase; if (!C || (!C.on && !C.gone)) return;
    if (C.dir === 'up') drawMagma(C.pos, time);
    else {   // 월식: 가장자리가 너울거리는 밤. 먹힌 달의 고리가 앞장섬
      const x = C.pos, y0 = cam.y - 10, y1 = cam.y + VH + 10, x0 = cam.x - 20; if (x < x0 - 60) return;
      const edge = (py, o) => x - o + Math.sin(py * 0.028 + time * 3.1) * 12 + Math.sin(py * 0.07 - time * 4.3) * 6, body = o => { ctx.beginPath(); ctx.moveTo(x0 - 80, y0); for (let py = y0; py <= y1; py += 10) ctx.lineTo(edge(py, o), py); ctx.lineTo(x0 - 80, y1); ctx.closePath(); };
      const gg = ctx.createLinearGradient(x - 20, 0, x + 130, 0); gg.addColorStop(0, 'rgba(8,6,26,0.62)'); gg.addColorStop(1, 'rgba(8,6,26,0)'); ctx.fillStyle = gg; ctx.fillRect(x - 20, y0, 150, y1 - y0);
      body(-6); ctx.fillStyle = '#c9a8f0'; ctx.fill(); body(0); ctx.fillStyle = '#3a2a62'; ctx.fill(); body(16); ctx.fillStyle = '#17112e'; ctx.fill(); body(40); ctx.fillStyle = '#0a0718'; ctx.fill();
      const my = Math.max(cam.y + 150, Math.min(cam.y + VH - 190, P.y - 60)), mx = x - 62; ctx.save(); ctx.translate(mx, my); halo(120, '#ff9ac8', 0.5); for (const [c, w] of [[INK, 13], ['#ffd9ec', 7.5], ['#ffffff', 2.6]]) strokes(c, w, () => { ctx.moveTo(44, 0); ctx.arc(0, 0, 44, 0, 7); }); ctx.fillStyle = '#0a0718'; ell(0, 0, 41, 41)(); ctx.fill();
      for (const s of [-1, 1]) { ctx.fillStyle = '#ffd9ec'; ell(12 + s * 11, -3 + s * 1.5, 4.6, 6.4)(); ctx.fill(); } ctx.restore();   // 고리 안에서 이쪽을 보는 눈
      for (let i = 0; i < 14; i++) { const q = (time * 0.9 + rnd(i)) % 1, py = y0 + rnd(i + 9) * (y1 - y0); dots(hexA(i % 3 ? '#c9a8f0' : '#ffffff', 1 - q), [[edge(py, 0) + q * 70, py + Math.sin(time * 4 + i) * 6, 2.6 * (1 - q * 0.6)]]); }
    }
  }
  function drawMagma(y, time) {   // 화면 아래까지 차오른 용암
      const x0 = cam.x - 10, x1 = cam.x + VW + 10, b = cam.y + VH + 20; if (y > b) return;
      const top = px => y + Math.sin(px * 0.03 + time * 2.4) * 4 + Math.sin(px * 0.08 - time * 1.7) * 2, line = () => { ctx.beginPath(); for (let px = x0; px <= x1; px += 8) px === x0 ? ctx.moveTo(px, top(px)) : ctx.lineTo(px, top(px)); };
      const gg = ctx.createLinearGradient(0, y - 130, 0, y); gg.addColorStop(0, 'rgba(255,120,40,0)'); gg.addColorStop(1, 'rgba(255,130,50,0.42)'); ctx.fillStyle = gg; ctx.fillRect(x0, y - 130, x1 - x0, 134);
      line(); ctx.lineTo(x1, b); ctx.lineTo(x0, b); ctx.closePath(); const g = ctx.createLinearGradient(0, y, 0, y + 150); g.addColorStop(0, '#ff9a3c'); g.addColorStop(0.3, '#e2501f'); g.addColorStop(1, '#6a1610'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); for (let r = 0; r < 5; r++) for (let i = 0; i < 12; i++) { const px = x0 + ((i * 92 + r * 41 + Math.sin(time * 0.4 + i + r) * 14 - cam.x * 0) % (x1 - x0)), py = y + 14 + r * 44; if (py < b) mass(poly([[px, py + 6], [px + 14, py - 2, px + 34, py + 4], [px + 40, py + 13, px + 20, py + 15], [px + 4, py + 15, px, py + 6]]), '#6e2c26', px, py - 2, 40, 17, { lw: 1.4, s: 2, light: 'rgba(255,170,90,0.6)' }); } ctx.restore();
      line(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); line(); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 0; i < 16; i++) { const q = (time * 0.7 + rnd(i)) % 1, px = x0 + rnd(i + 40) * (x1 - x0); dots(hexA('#ffb05a', 0.95 * (1 - q)), [[px + Math.sin(time * 3 + i) * 8, y - q * 120, 2.8 * (1 - q * 0.6)]]); }
  }
  // 큰 기술의 그림: 차오르는 용암·서리 가시, 닫힌 가마의 과녁, 월식의 고리
  // 가시밭은 한 번만 그려 두고 통째로 밀어 올림 (백 개 넘는 가시를 매 장면 다시 그리면 느림)
  const tideArt = {};
  function tideSheet(kind) {
    const W = room.w * T, fy = 20 * T, key = kind + W; if (tideArt[key]) return tideArt[key];
    const c = tideArt[key] = document.createElement('canvas'), main = ctx; c.width = W * 2; c.height = (fy + 10 - TIDE_TOP + 30) * 2; ctx = c.getContext('2d'); ctx.scale(2, 2); ctx.translate(0, 30 - TIDE_TOP);
    for (const far of [1, 0]) for (let i = 0; i < 58; i++) { const x = T + (i + (far ? 0.5 : 0)) * 17, r = rnd(i + far * 70), h = Math.max(0, (fy - TIDE_TOP) * (far ? 0.84 : 0.94 + r * 0.14)), w = 7 + r * 4, lean = (rnd(i + 31) - 0.5) * 16; 
      mass(poly([[x - w, fy + 6], [x - w * 0.6 + lean * 0.4, fy - h * 0.55, x + lean, fy - h], [x + w * 0.8 + lean * 0.4, fy - h * 0.5, x + w, fy + 6]]), kind === 'gem' ? far ? '#7a5cc4' : i % 3 ? '#b795f2' : '#d6bcff' : far ? '#7f92d8' : '#c7d6ff', x - w, fy - h, w * 2, h, { lw: 1.7, s: 2.6, shade: 'rgba(40,40,150,0.36)' }); if (!far && h > 30) strokes('rgba(255,255,255,0.75)', 1.3, () => { ctx.moveTo(x - w * 0.35, fy - h * 0.2); ctx.lineTo(x + lean * 0.7 - 1, fy - h * 0.8); }); }
    ctx = main; return c;
  }
  function drawTide(time) {
    const D = tide; if (!D) return; const q = D.t - D.warn, fy = 20 * T, W = room.w * T;
    if (q < 0) { const k = D.t / D.warn, c = TIDE_LOOK[D.kind].col, g = ctx.createLinearGradient(0, TIDE_TOP, 0, fy); g.addColorStop(0, hexA(c, 0)); g.addColorStop(1, hexA(c, (0.16 + 0.34 * k) * (0.75 + 0.25 * Math.sin(time * (8 + k * 14))))); ctx.fillStyle = g; ctx.fillRect(T, TIDE_TOP, W - 2 * T, fy - TIDE_TOP);
      ctx.save(); ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 30; ctx.strokeStyle = hexA(c, 0.35 + 0.4 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T, TIDE_TOP + 6); ctx.lineTo(W - T, TIDE_TOP + 6); ctx.stroke(); ctx.restore(); if (D.kind === 'lava') return; }   // 점선까지 잠긴다는 표시
    if (D.kind === 'lava') { ctx.save(); ctx.beginPath(); ctx.rect(T, 0, W - 2 * T, fy); ctx.clip(); drawMagma(D.y, time); ctx.restore(); return; }
    const top = q < 0 ? fy - 9 - 12 * D.t / D.warn : D.y, sheet = tideSheet(D.kind);
    ctx.save(); ctx.beginPath(); ctx.rect(T, 0, W - 2 * T, fy + 2); ctx.clip(); if (q < 0) ctx.drawImage(sheet, 0, 40, W * 2, sheet.height - 40, 0, top - 6, W, fy + 6 - top); else ctx.drawImage(sheet, 0, top - 30, W, sheet.height / 2);   // 예고: 납작하게 눌린 싹
    ctx.restore();
  }
  // 회오리: 종 밑에서 바닥까지 내려온 깔때기. 지붕널 깃이 둘레를 돎
  function drawTwist(time) {
    const D = twist; if (!D) return; const q = D.t - D.warn, fy = 20 * T, top = BEAM_Y + 30, k = q < 0 ? 0.25 + 0.45 * D.t / D.warn : Math.min(1, 0.7 + q * 2) * Math.max(0, Math.min(1, (D.live + 0.4 - q) / 0.4)), N = 12;
    const wid = i => (16 + 46 * Math.pow(i / N, 1.3)) * k, mid = i => BELL_X + Math.sin(time * 5 + i * 0.55) * 9 * k, yy = i => fy - (fy - top) * i / N, L = [], R = [];
    for (let i = 0; i <= N; i++) { L.push([mid(i) - wid(i), yy(i)]); R.unshift([mid(i) + wid(i), yy(i)]); }
    const bulge = (p, q, d) => ctx.quadraticCurveTo((p[0] + q[0]) / 2 + d * (5 + 9 * k), (p[1] + q[1]) / 2, q[0], q[1]);   // 층층이 부푼 옆선
    ctx.save(); ctx.translate(BELL_X, fy - 90); halo(150 * k, '#ffe9b0', 0.3); ctx.restore();
    const seen = q < 0 ? 0.5 : 0.92; ctx.save(); ctx.globalAlpha = seen;
    mass(() => { ctx.beginPath(); ctx.moveTo(...L[0]); for (let i = 1; i <= N; i++) bulge(L[i - 1], L[i], -1); ctx.ellipse(mid(N), top, wid(N), 13 * k, 0, Math.PI, Math.PI * 2); for (let i = 1; i <= N; i++) bulge(R[i - 1], R[i], 1); ctx.closePath(); }, '#d9c7a2', BELL_X - 70, top, 140, fy - top, { lw: 2.4, s: 6, shade: 'rgba(90,60,70,0.34)' });
    for (let i = 0; i < 11; i++) { const f = (i / 11 + time * 0.55) % 1, n = f * N, a = Math.floor(n), u = n - a, x = lerp(mid(a), mid(Math.min(N, a + 1)), u), w = lerp(wid(a), wid(Math.min(N, a + 1)), u) * 0.94, y = yy(n); strokes(i % 2 ? 'rgba(255,250,228,0.9)' : 'rgba(120,88,74,0.55)', i % 2 ? 2.2 : 1.8, () => { ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + 13 * k, x + w, y - 2); }); }
    ell(mid(N), top, wid(N) * 0.94, 11 * k)(); ctx.fillStyle = '#7d6257'; ctx.fill(); strokes('rgba(255,250,228,0.8)', 2, () => ctx.ellipse(mid(N), top, wid(N) * 0.94, 11 * k, 0, 0, Math.PI));   // 열린 아가리
    ctx.restore();
    for (let i = 0; i < 7; i++) { const a = time * (5 + i % 3) + i * 1.9, h = 30 + i * 38, r = (50 + h * 0.16) * k; ctx.save(); if (Math.sin(a) < -0.2) ctx.globalAlpha = 0.35; drawProj({ feather: true, x: BELL_X + Math.cos(a) * r - 5, y: fy - h - 5 + Math.sin(a) * 7, w: 10, h: 10, vx: -Math.sin(a) * 200, vy: 20, color: '#ffcf7a' }, time); ctx.restore(); }
    dots(`rgba(20,12,16,${0.35 * k})`, [[BELL_X, fy, 60 * k, 0.16]]);
    if (q < 0) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const f = (time * 0.9 + i / 3) % 1, x = BELL_X + d * (330 - 220 * f), y = fy - 70; ctx.globalAlpha = Math.sin(f * Math.PI) * 0.8; for (const [c, w] of [[INK, 6], ['#ffe9b0', 3]]) strokes(c, w, () => { ctx.moveTo(x + d * 9, y - 11); ctx.lineTo(x, y); ctx.lineTo(x + d * 9, y + 11); }); ctx.globalAlpha = 1; }   // 빨려 드는 방향
  }
  // 방을 훑는 높은 물결 / 뿌리
  function drawSurges(time) {
    const W = room.w * T;
    for (const w of surges) {
      const sw = w.kind === 'swamp', d = w.dir, top = w.fy - SURGE_H, col = sw ? '#8fe8c4' : '#ff9fb0';
      if (w.t < 0) {
        if (w.i) continue; const k = Math.min(1, 1 + w.t / 1.7), ex = d > 0 ? T : W - T;
        ctx.save(); ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 60 * d; ctx.strokeStyle = hexA(col, 0.35 + 0.4 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T, top + 6); ctx.lineTo(W - T, top + 6); ctx.stroke(); ctx.restore();   // 점선까지 닿는다는 표시
        const ax = Math.max(cam.x + 40, Math.min(cam.x + VW - 40, ex)); for (let i = 0; i < 3; i++) { const f = (time * 1.1 + i / 3) % 1, x = ax + d * (10 + 120 * f), y = w.fy - 64; ctx.globalAlpha = Math.sin(f * Math.PI); for (const [c, l] of [[INK, 7], [col, 3.6]]) strokes(c, l, () => { ctx.moveTo(x - d * 11, y - 14); ctx.lineTo(x, y); ctx.lineTo(x - d * 11, y + 14); }); ctx.globalAlpha = 1; }
        continue;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(T, 0, W - 2 * T, w.fy + 3); ctx.clip(); ctx.translate(w.x, w.fy); ctx.scale(d, 1); lightFlip = d; const H = SURGE_H, b = Math.sin(time * 9) * 3;
      if (sw) {   // 앞으로 말리는 물마루: 늪물 몸통 + 거품 테
        const body = poly([[-150, 4], [-96, -18, -70, -H * 0.55], [-52, -H * 0.96 + b, -4, -H + b], [34, -H + 2 + b, 44, -H * 0.74 + b], [46, -H * 0.62, 34, -H * 0.58 + b], [26, -H * 0.76, 8, -H * 0.72], [-12, -H * 0.62, 4, -H * 0.3], [12, -14, 40, 4]]);
        mass(body, '#2f8a78', -150, -H, 200, H, { lw: 2.6, s: 9, shade: 'rgba(8,40,60,0.42)' });
        strokes('rgba(200,255,228,0.95)', 3.4, () => { ctx.moveTo(-72, -H * 0.55); ctx.quadraticCurveTo(-52, -H * 0.93 + b, -4, -H + 4 + b); ctx.quadraticCurveTo(32, -H + 5 + b, 41, -H * 0.74 + b); });
        strokes('rgba(150,240,205,0.55)', 2, () => { for (const o of [0, 1, 2]) { ctx.moveTo(-104 + o * 26, -8); ctx.quadraticCurveTo(-72 + o * 20, -H * 0.3, -46 + o * 15, -H * (0.62 + o * 0.08)); } });
        dots('#e4fff2', [0, 1, 2, 3, 4, 5].map(i => [38 + Math.sin(time * 11 + i * 2) * 8, -H * 0.62 + i * 15, 5.4 - i * 0.6])); dots('rgba(224,255,240,0.9)', [0, 1, 2, 3, 4].map(i => [34 + i * 7, -4 - Math.abs(Math.sin(time * 12 + i)) * 14, 4.6]));
      } else {   // 앞으로 쏠리며 구르는 뿌리 다발
        for (const [x, k, l, r, c, ph] of [[-88, 0.5, 30, 13, '#a83e5e', 0], [-60, 0.74, 34, 14, '#c9506c', 1], [30, 0.56, 26, 11, '#c9506c', 2], [-34, 0.95, 34, 15, '#e0607c', 3], [6, 0.78, 32, 13, '#f07d92', 4], [-12, 1, 40, 15, '#ffb3b0', 5]]) {
          const h = H * k * (1 + 0.03 * Math.sin(time * 13 + ph * 1.7)), tx = x + l + Math.sin(time * 8 + ph) * 4;
          mass(poly([[x - r, 5], [x - r * 0.9 - 8, -h * 0.55, tx, -h], [x + r + 8, -h * 0.5, x + r, 5]]), c, x - r, -h, r * 2 + l, h, { lw: 2.3, s: 4, shade: 'rgba(80,14,60,0.36)' });
          strokes('rgba(255,236,226,0.6)', 1.5, () => { ctx.moveTo(x - r * 0.3, -h * 0.12); ctx.quadraticCurveTo(x - r * 0.4, -h * 0.5, tx - 5, -h * 0.84); });
        }
        dots('#ffd9e6', [0, 1, 2, 3, 4, 5].map(i => [-90 + i * 26, -6 - Math.abs(Math.sin(time * 10 + i * 1.3)) * 20, 4.4])); dots('rgba(40,20,26,0.8)', [0, 1, 2, 3, 4].map(i => [-80 + i * 30, 0, 9, 0.5]));
      }
      lightFlip = 1; ctx.restore();
    }
  }
  // 만개: 빈 빛기둥 밖으로 포자가 짙어지다가 한꺼번에 터짐
  function drawStrands(time) {   // 매달린 균사 줄 (몸 뒤)
    if (boss && boss.state === 'bloom') { const b = boss; for (const [c, w] of [[INK, 5], ['#f3d2dc', 2.4]]) strokes(c, w, () => { for (const o of [-46, -20, 16, 44]) { ctx.moveTo(cx(b) + o * 1.5, T); ctx.quadraticCurveTo(cx(b) + o * 1.4 + Math.sin(time * 2 + o) * 5, b.y - 20, cx(b) + o * 0.4, b.y + 24); } }); }
  }
  function drawHaze(time) {
    const h = haze; if (!h) return; const fy = 20 * T, W = room.w * T, k = Math.min(1, h.t / h.warn), pop = h.t > h.warn ? 1 - (h.t - h.warn) / 0.3 : 0, l = h.x - HAZE_R, r = h.x + HAZE_R, a = pop ? 0.62 * pop : 0.1 + 0.26 * k * k + (k > 0.7 ? 0.08 * Math.sin(time * 34) : 0);
    const pc = pop ? '#ffb4de' : '#e8549c', pg = ctx.createLinearGradient(0, T, 0, 5 * T); pg.addColorStop(0, hexA(pc, 0)); pg.addColorStop(1, hexA(pc, Math.max(0, a))); ctx.save(); ctx.fillStyle = pg;   // 벽·천장 쪽은 옅게 번져서 네모난 테두리가 안 보임
    for (const [x0, x1] of [[T, l], [r, W - T]]) for (let x = x0, w; x < x1; x += w) { const e = x < T + 60 ? T + 60 : W - T - 60, edge = x < T + 60 || x >= e; w = Math.min(edge ? 4 : e - x, x1 - x); const m = x + w / 2; ctx.globalAlpha = Math.min(1, (m - T) / 60, (W - T - m) / 60); ctx.fillRect(x, T, w, fy - T); } ctx.restore();
    const D = []; for (let i = 0; i < 90; i++) { const x = T + rnd(i) * (W - 2 * T), y = fy - ((rnd(i + 200) * 440 + time * (24 + rnd(i + 90) * 40)) % 440); if (Math.abs(x - h.x) > HAZE_R + 8) D.push([x + Math.sin(time * 2 + i) * 5, y, (1.5 + rnd(i + 40) * 2.6) * (0.5 + 1.1 * k)]); } dots(hexA('#ffc6e4', 0.35 + 0.5 * k), D);
    const g = ctx.createLinearGradient(0, T, 0, fy); g.addColorStop(0, 'rgba(255,244,200,0.05)'); g.addColorStop(1, `rgba(255,240,180,${0.34 + 0.1 * Math.sin(time * 9)})`); ctx.fillStyle = g; ctx.fillRect(l, T, HAZE_R * 2, fy - T);
    for (const [c, w] of [[INK, 5], ['#fff0b0', 2.6]]) strokes(c, w, () => { for (const x of [l, r]) { ctx.moveTo(x, T); ctx.lineTo(x, fy); } });
    strokes(INK, 7, () => ctx.ellipse(h.x, fy - 2, HAZE_R, 9, 0, 0, 7)); strokes('rgba(255,240,176,0.4)', 4, () => ctx.ellipse(h.x, fy - 2, HAZE_R, 9, 0, 0, 7)); strokes('#fff0b0', 4, () => ctx.ellipse(h.x, fy - 2, HAZE_R, 9, 0, Math.PI / 2, Math.PI / 2 + Math.PI * 2 * k));   // 다 차면 터짐
    const dx = h.x - cx(P); if (Math.abs(dx) > HAZE_R && !pop) { const d = Math.sign(dx); for (let i = 0; i < 2; i++) { const f = (time * 1.8 + i / 2) % 1, x = cx(P) + d * (30 + 34 * f), y = cy(P) - 4; ctx.globalAlpha = Math.sin(f * Math.PI); for (const [c, w] of [[INK, 6], ['#fff0b0', 3]]) strokes(c, w, () => { ctx.moveTo(x - d * 7, y - 9); ctx.lineTo(x, y); ctx.lineTo(x - d * 7, y + 9); }); ctx.globalAlpha = 1; } }
  }
  function drawKiln(time) {
    const b = crab; if (!b || !/kiln/.test(b.state)) return; const k = b.state === 'kiln' ? 1 - b.t / b.full : 0, x = cx(b) - b.face * 12, y = b.y + b.h - 36, col = k > 0.7 && Math.floor(time * 12) % 2 ? '#fff0b0' : '#ff9a3c';
    ctx.save(); ctx.translate(x, y); halo(60 + 70 * k + 6 * Math.sin(time * 14), '#ff8a3c', 0.35 + 0.45 * k); ctx.restore();
    // 부채꼴로 차오르는 고리: 다 차면 터짐
    for (const [c, w] of [[INK, 7], ['rgba(255,240,210,0.35)', 3]]) strokes(c, w, () => { ctx.moveTo(x + 58, y); ctx.arc(x, y, 58, 0, 7); }); strokes(col, 4, () => ctx.arc(x, y, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k));
    for (const i of [0, 1]) { const ex = x - 18 + i * 36, ey = b.y - 74 + Math.sin(time * 4 + i) * 2, on = (b.fed || 0) > i; ctx.save(); ctx.translate(ex, ey); ell(0, 0, 13, 13)(); ctx.fillStyle = on ? '#ffb35a' : 'rgba(12,10,14,0.8)'; ctx.fill(); ctx.strokeStyle = on ? '#fff0b0' : '#ffb35a'; ctx.lineWidth = 2; ctx.stroke(); ctx.scale(0.85, 0.85); if (!on) ctx.globalAlpha = 0.75; skillGlyph('ember', time + i); ctx.restore(); }   // 넣어야 할 불씨 두 개
  }
  function drawEclipse(time) {   // 화면 좌표
    if (sky > 0.01) {
      const x = cx(P) - cam.x, y = cy(P) - cam.y; ctx.save(); const g = ctx.createRadialGradient(x, y, 60, x, y, 620); g.addColorStop(0, `rgba(14,6,34,${0.25 * sky})`); g.addColorStop(1, `rgba(8,4,24,${0.86 * sky})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      const b = hart; if (b && b.state === 'tele_eclipse') {
        const k = Math.max(0, b.t / b.full), r = 24 + 300 * k, now = b.t < 0.36, c = now ? '#fff0b0' : '#ff9ac8';
        ctx.globalAlpha = Math.min(1, sky * 1.2); strokes(INK, 5, () => ctx.arc(x, y, 24, 0, 7)); strokes('rgba(201,180,255,0.95)', 2, () => ctx.arc(x, y, 24, 0, 7));   // 몸 둘레의 기준 고리
        strokes(INK, now ? 11 : 8, () => ctx.arc(x, y, r, 0, 7)); strokes(c, now ? 6 : 4, () => ctx.arc(x, y, r, 0, 7));
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + time * 0.8; dots(c, [[x + Math.cos(a) * r, y + Math.sin(a) * r, now ? 5 : 3.6]]); }
        if (S.met.tip_eclipse <= 3 && b.t < 0.6) keycap(x - 12, y - 58, TOUCH ? '그림자' : lab('shade'));
      } ctx.restore();
    }
    if (flash > 0) { ctx.fillStyle = `rgba(255,240,250,${0.7 * flash * flash * PF.flash})`; ctx.fillRect(0, 0, VW, VH); }
  }
  function drawLava(time) {
    for (const r of lava) {
      const x0 = r.x0 * T - 2, x1 = (r.x1 + 1) * T + 2, y = r.y * T + 6, b = (r.y + 1) * T + 3; if (x1 < cam.x || x0 > cam.x + VW) continue;
      const top = px => y + Math.sin(px * 0.045 + time * 1.5) * 1.7 + Math.sin(px * 0.11 - time * 1.1) * 0.9, a = Math.max(x0, cam.x - 30), z = Math.min(x1, cam.x + VW + 30);
      ctx.save(); const gg = ctx.createLinearGradient(0, y - 46, 0, y); gg.addColorStop(0, 'rgba(255,130,50,0)'); gg.addColorStop(1, 'rgba(255,130,50,0.32)'); ctx.fillStyle = gg; for (const k of [0, 6, 12, 18]) { ctx.globalAlpha = 0.34; ctx.fillRect(x0 + 4 + k, y - 46, x1 - x0 - 8 - k * 2, 46); } ctx.globalAlpha = 1;
      const line = () => { ctx.beginPath(); for (let px = a; px < z + 6; px += 6) { const q = Math.min(px, z); px === a ? ctx.moveTo(q, top(q)) : ctx.lineTo(q, top(q)); } };
      line(); ctx.lineTo(z, b); ctx.lineTo(a, b); ctx.closePath(); const g = ctx.createLinearGradient(0, y, 0, b); g.addColorStop(0, '#ff9a3c'); g.addColorStop(0.45, '#e2501f'); g.addColorStop(1, '#7a1a12'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); for (let i = Math.floor((a - x0) / 46); x0 + i * 46 < z; i++) { const px = x0 + i * 46 + Math.sin(time * 0.35 + i * 2) * 9; mass(poly([[px, y + 7], [px + 10, y + 2, px + 24, y + 6], [px + 28, y + 11, px + 15, y + 13], [px + 3, y + 13, px, y + 7]]), '#6e2c26', px, y + 3, 28, 10, { lw: 1.2, s: 1.6, light: 'rgba(255,170,90,0.6)' }); } ctx.restore();
      line(); ctx.strokeStyle = 'rgba(60,12,8,0.7)'; ctx.lineWidth = 4.4; ctx.stroke(); line(); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2.2; ctx.stroke();
      for (let i = 0; i < r.x1 - r.x0 + 1; i += 2) { const q = (time * 0.42 + rnd(i + r.x0)) % 1, px = x0 + 14 + i * T; if (px < a || px > z) continue; if (q < 0.3) form(ell(px, y - 1, 5 * q / 0.3, 4 * q / 0.3), '#ffb04a', px - 5, y - 5, 10, 8, { lw: 1 }); else dots(hexA('#ffb05a', 0.9 * (1 - q)), [[px + Math.sin(time * 2 + i) * 6, y - (q - 0.3) * 74, 1.8 * (1 - q * 0.5)]]); }
      ctx.restore();
    }
  }

  // 등롱(미끼 불빛) 끝 위치: 이마에서 휘어 나온 줄기 끝
  function keeperLure(k, time) {
    if (k.state === 'under' || k.state === 'tele_lunge') return { x: cx(k) + Math.sin(time * 2.2) * 3, y: KEEP_SURF() + 22 };
    const sw = Math.sin(time * 2.2) * 6 + (k.state === 'tele_bubbles' ? Math.sin(time * 20) * 2 : 0);
    return { x: cx(k) + k.face * (47 + sw * 0.6), y: k.y + k.h - 104 + Math.cos(time * 2.2) * 4 };
  }
  // 늪의 등롱지기: 가라앉은 나룻배를 뒤집어쓴 늙은 두꺼비. 뱃전이 곧 위턱이라 입을 벌리면 배가 통째로 들린다. 사공의 등불을 아직 들고 있다
  function drawKeeperBody(k, time) {
    const st = k.state === 'beached' ? 'beached' : ragePose(k, 'tele_dive', 'tele_bubbles'), W = k.flash > 0, C = teleC(W, false), hot = isHot(k), lc = hot ? '#ff8a5a' : '#ffe08a', f = k.face;
    const air = st === 'lunge' || st === 'return', beach = st === 'beached', shut = st === 'sleep' || st === 'dead', dive = st === 'tele_dive', bub = st === 'tele_bubbles';
    const br = shut ? 0 : Math.sin(time * (beach ? 9 : 2.4)) * (beach ? 0.035 : 0.018), s = air ? k.path.s : 0;
    const L = keeperLure(k, time), lx = (L.x - cx(k)) * f, ly = L.y - (k.y + k.h);
    const skin = hot ? '#a08a46' : '#7fae5c', dark = hot ? '#75622f' : '#5a8748', pale = hot ? '#f0c898' : '#eadfa6', wart = hot ? '#c8ae62' : '#a9d07c', hull = hot ? '#a8664a' : '#b58a5e', hull2 = hot ? '#8c4f3c' : '#98704a', trim = hot ? '#d09468' : '#dcb484';
    const jaw = ease(k, 'dg', k.tongue > 0 ? 0.24 : bub ? 0.27 : air ? 0.2 : beach ? 0.1 + 0.05 * Math.sin(time * 9) : k.puff > 0 ? 0.03 : 0, 20);
    // 뒷다리: 접힘 / 도약 때 뒤로 뻗음
    for (const b of [1, 0]) { const x0 = -27 - b * 5, c = C(b ? dark : skin);
      if (air) { limb([[x0, -20], [-50, -14 + b * 6], [-62, 2 + s * 8 + b * 6]], 10, c); for (const a of [2.5, 2.05, 1.6]) limb([[-62, 2 + s * 8 + b * 6], [-62 + Math.cos(a) * 13, 2 + s * 8 + b * 6 + Math.sin(a) * 13]], 3, c); }
      else { mass(ell(x0 - 6, -14, 20, 14, -0.35), c, x0 - 26, -28, 40, 28, { lw: 2, s: 4.4 }); mass(poly([[x0 - 22, -1], [x0 - 14, -9, x0 + 4, -7], [x0 + 16, -5, x0 + 17, -1]]), c, x0 - 22, -9, 39, 8, { lw: 1.7, s: 1.8 }); } }
    ctx.save(); ctx.scale(1 - br * 0.6 + (dive ? 0.05 : 0) + (beach ? 0.06 : 0), 1 + br + (dive ? 0.1 : 0) - (beach ? 0.1 : 0)); if (air) ctx.rotate((s - 0.45) * 0.7);
    const sw = Math.sin(time * 1.8) * 2, lifted = f2 => { ctx.save(); ctx.translate(-38, -26); ctx.rotate(-jaw); ctx.translate(38, 26); f2(); ctx.restore(); };
    // 뚫린 고물에서 자란 부들
    lifted(() => { for (const [x, h, l] of [[-44, 24, -9], [-33, 36, -5], [-23, 26, 2]]) { limb([[x, -46], [x + l * 0.5, -46 - h * 0.5, x + l + sw, -48 - h]], 1.8, C('#86ac58')); at(x + l + sw, -50 - h, (l + sw) * 0.03, () => mass(() => { ctx.beginPath(); ctx.roundRect(-3.2, -8, 6.4, 15, 3.2); }, C('#a8683c'), -3, -8, 6, 15, { lw: 1.3, s: 1.2 })); }
      at(-39, -46, -2.2 + sw * 0.03, () => mass(blade(26, 3, 0.35), C('#9cc566'), 0, -3, 26, 6, { lw: 1.2, s: 1 })); at(-50, -42, -2.6 + sw * 0.03, () => mass(blade(20, 2.6, 0.35), C('#86ac58'), 0, -3, 20, 6, { lw: 1.2, s: 1 })); });
    // 입속: 배의 늑재가 이빨처럼 보임
    if (jaw > 0.02) { form(poly([[-14, -24], [6, -40, 28, -48 - jaw * 40], [50, -50 - jaw * 60, 55, -40], [57, -26, 48, -20], [20, -16, -14, -24]]), C('#5a2036'), -14, -56, 70, 38, { lw: 2.1, light: 'rgba(255,140,150,0.12)' }); if (!W) dots('#e07a8a', [[34, -25, 15, 0.3]]); }
    // 두꺼비 몸: 아래턱과 배
    const body = poly([[-52, -28], [-59, -10, -44, -4], [0, 1, 40, -5], [55, -10, 57, -24], [57, -31, 50, -31], [26, -25, 4, -28], [-24, -32, -52, -28]]);
    mass(body, C(skin), -54, -31, 110, 31, { lw: 2.2, s: 4.6 });
    if (!W) { ctx.save(); body(); ctx.clip();
      ctx.fillStyle = pale; ctx.beginPath(); ctx.moveTo(60, -25); ctx.quadraticCurveTo(26, -17, 4, -20); ctx.quadraticCurveTo(-8, -10, -14, 2); ctx.lineTo(60, 2); ctx.fill(); ctx.fillStyle = 'rgba(90,50,40,0.2)'; ctx.beginPath(); ctx.ellipse(28, 3, 46, 11, 0, 0, 7); ctx.fill();
      strokes('rgba(120,84,44,0.42)', 1.2, () => { for (const y of [-13, -8]) { ctx.moveTo(-2, y); ctx.quadraticCurveTo(24, y + 5, 54, y - 3); } }); ctx.restore();
      dots(wart, [[-20, -14, 3, 0.9], [-12, -21, 2.4, 0.9], [-8, -12, 2, 0.9]]); }
    if (!air) { mass(poly([[-51, -3], [-57, -24, -36, -26], [-15, -26, -12, -10], [-10, -3, -18, -2]]), C(skin), -53, -26, 42, 24, { lw: 1.9, s: 4 }); mass(poly([[-37, 0], [-31, -8.4, -14, -7], [-3, -5, 0, 0]]), C(skin), -37, -8, 37, 8, { lw: 1.7, s: 1.6 }); if (!W) dots(wart, [[-39, -17, 3.2, 0.9], [-29, -20, 2.4, 0.9], [-45, -10, 2.2, 0.9], [-24, -13, 2, 0.9]]); }
    // 앞발
    const fx = beach ? 42 : air ? 46 : 32, fy = air ? -8 - s * 6 : -1; limb([[20, -18], [fx + 5, -13 - (air ? 4 : 0)], [fx, fy - 3]], 8.4, C(skin)); for (const [dx, dy] of [[-8, 0], [3, 1], [13, 0]]) { limb([[fx, fy - 3], [fx + dx, fy + dy]], 3.2, C(skin)); dots(C(pale), [[fx + dx, fy + dy - 0.4, 2]]); }
    // 목주머니: 혀 채찍 예고
    if (k.puff > 0 || beach) { const p = beach ? 0.35 + 0.25 * Math.sin(time * 9) : k.puff; mass(ell(38, -18 + p * 2, 14 + p * 9, 8 + p * 10), C('#ffe9ae'), 24 - p * 9, -26 - p * 8, 28 + p * 18, 16 + p * 20, { lw: 1.9, s: 4, shade: 'rgba(200,90,60,0.36)' }); if (!W) strokes('rgba(200,110,70,0.5)', 1.3, () => { for (const a of [-0.5, 0, 0.5]) { ctx.moveTo(29, -18 + a * 14); ctx.quadraticCurveTo(40 + p * 8, -18 + a * 24, 48 + p * 8, -18 + a * 16); } }); }
    // 배: 뒤집힌 선체. 뱃머리가 주둥이, 뱃전이 윗입술
    lifted(() => {
      if (jaw > 0.05) for (const [x, l] of [[8, 5], [18, 7], [28, 8], [38, 7], [47, 6]]) mass(poly([[x - 2.6, -29], [x + 2.6, -30], [x + 1.6, -28 + l], [x - 1.4, -28 + l]]), C('#f0d8ae'), x - 3, -30, 6, l + 2, { lw: 1.2, s: 1 });
      const boat = poly([[-56, -25], [-53, -31], [-60, -37], [-54, -42], [-57, -50], [-46, -52], [-40, -61, -28, -66], [-6, -74, 18, -69], [44, -62, 60, -42], [66, -35, 61, -29], [52, -29, 40, -27], [0, -20, -56, -25]]);
      mass(boat, C(hull), -58, -72, 122, 50, { lw: 2.3, s: 6 });
      ctx.save(); boat(); ctx.clip();
      if (!W) { // 덧댄 널과 판자 이음새
        ctx.fillStyle = hexA(hull2, 0.75); ctx.beginPath(); ctx.moveTo(-60, -41); ctx.quadraticCurveTo(0, -48, 64, -37); ctx.lineTo(64, -31); ctx.quadraticCurveTo(0, -37, -60, -33); ctx.fill();
        for (const [c, w2, dy] of [['rgba(60,30,22,0.75)', 1.7, 0], ['rgba(255,236,200,0.4)', 1.1, 1.5]]) strokes(c, w2, () => { ctx.moveTo(-60, -41 + dy); ctx.quadraticCurveTo(0, -49 + dy, 64, -37 + dy); ctx.moveTo(-58, -51 + dy); ctx.quadraticCurveTo(4, -62 + dy, 56, -44 + dy); ctx.moveTo(-30, -47 + dy); ctx.lineTo(-29, -55 + dy); ctx.moveTo(24, -45 + dy); ctx.lineTo(23, -54 + dy); });
        dots('rgba(50,26,22,0.8)', [[-33, -49, 1.1], [-26, -50, 1.1], [20, -49, 1.1], [27, -48.4, 1.1], [-12, -40, 1.1], [30, -37, 1.1]]);
        if (hot) for (const [w2, c] of [[4, 'rgba(255,140,60,0.45)'], [1.6, '#ffe2a0']]) strokes(c, w2, () => { ctx.moveTo(-50, -33); ctx.lineTo(-41, -38); ctx.lineTo(-43, -47); ctx.lineTo(-34, -53); ctx.moveTo(52, -34); ctx.lineTo(46, -41); ctx.lineTo(50, -47); }); }
      ctx.restore();
      // 뱃전: 밝은 테
      mass(poly([[-57, -30], [0, -26, 40, -33], [54, -35, 65, -37], [66, -30, 60, -27.6], [44, -27, 38, -26], [0, -19, -55, -23.4]]), C(trim), -57, -37, 122, 16, { lw: 1.8, s: 1.6 });
      mass(poly([[-14, -34], [2, -38], [4, -23], [-12, -21]]), C(hot ? '#c98a5c' : '#cfc19a'), -14, -38, 18, 17, { lw: 1.4, s: 1.4 }); if (!W) dots('#4a3226', [[-10, -32, 1.2], [0, -35, 1.2], [-9, -24, 1.2], [1, -26, 1.2]]);
      // 이끼와 버섯
      mass(poly([[-49, -50], [-44, -66, -24, -70], [-8, -76, 4, -71], [8, -66, 1, -65], [-3, -54, -9, -63], [-14, -49, -20, -60], [-26, -44, -31, -56], [-37, -40, -41, -51], [-45, -44, -49, -50]]), C(hot ? '#b0a85a' : '#a4d06a'), -49, -74, 54, 32, { lw: 1.6, s: 3 });
      if (!W) strokes(hot ? '#a89c50' : '#8fbd5e', 2, () => { for (const [x, l] of [[-46, 13], [-34, 17], [-22, 12]]) { ctx.moveTo(x, -49); ctx.quadraticCurveTo(x - 1 + Math.sin(time * 2 + x) * 2, -49 + l * 0.6, x + Math.sin(time * 2 + x) * 3, -49 + l); } });
      toadstool(-41, -61, 8, 6.6, C('#e8854e'), C('#f4e6c6'), -3); toadstool(-30, -67, 6, 5, C('#f0b050'), C('#f4e6c6'), 1);
      // 눈: 뱃바닥을 뚫고 솟은 두꺼비 눈
      for (const [ex, ey, r] of [[34, -65, 10], [13, -69, 11.5]]) {
        mass(ell(ex, ey + 1, r + 2.8, r + 2.4), C(skin), ex - r - 3, ey - r - 1, r * 2 + 6, r * 2 + 4, { lw: 2, s: 2.6 });
        if (shut) { strokes(INK, 2.2, () => { ctx.moveTo(ex - r * 0.8, ey + 2); ctx.quadraticCurveTo(ex, ey + 6, ex + r * 0.8, ey + 2); }); continue; }
        mass(ell(ex + 1, ey + 1, r * 0.84, r * 0.84), C(hot ? '#ff9a4a' : '#ffd256'), ex - r, ey - r, r * 2, r * 2, { lw: 1.5, s: 2, shade: 'rgba(200,80,0,0.4)' });
        if (!W) { ctx.fillStyle = '#26120e'; ctx.beginPath(); ctx.moveTo(ex - r * 0.5, ey + 1.8); ctx.quadraticCurveTo(ex + 2, ey - r * 0.42, ex + r * 0.78, ey + 1.8); ctx.quadraticCurveTo(ex + 2, ey + r * 0.6, ex - r * 0.5, ey + 1.8); ctx.fill(); dots('#fffbe6', [[ex - 1.8, ey - 2.4, 1.9]]); }
        const lid = beach ? 0.2 : k.puff > 0 || dive ? 0.1 : -0.35; mass(poly([[ex - r - 1.6, ey + r * lid], [ex - r, ey - r * 1.5, ex + 1, ey - r * 1.3], [ex + r * 1.2, ey - r * 1.3, ex + r + 2.8, ey + r * (lid + 0.25)], [ex, ey + r * (lid - 0.1), ex - r - 1.6, ey + r * lid]]), C(dark), ex - r, ey - r * 1.3, r * 2, r, { lw: 1.6, s: 1.8 });
      }
      threads(k, time, W, [[-55, -36, 2.9, 11], [-57, -46, -2.7, 9], [58, -31, 1.1, 8]]);
    });
    ctx.restore();
    // 등불: 휜 낚싯대 끝에 걸린 사공의 나무등
    const pul = 1 + Math.sin(time * (hot ? 9 : 4)) * 0.06 + (bub ? 0.35 + Math.sin(time * 30) * 0.06 : 0), out = st === 'dead';
    limb([[-5 - jaw * 44, -69 - jaw * 34], [-2 - jaw * 40, -116, lx - 12, ly - 24], [lx - 2, ly - 23, lx, ly - 13 * pul]], 2.8, C('#c99a5a')); if (!W) strokes('rgba(90,50,24,0.7)', 1.4, () => { if (jaw < 0.04) { ctx.moveTo(-6, -83); ctx.lineTo(-1.6, -82.4); ctx.moveTo(-3, -97); ctx.lineTo(2, -95); } });
    ctx.save(); ctx.translate(lx, ly); if (!W && !out) halo(38 * pul, lc, 0.75); ctx.scale(pul, pul); ctx.rotate(Math.sin(time * 2.2) * 0.1);
    form(poly([[-8, -8], [8, -8], [9.4, 9], [-9.4, 9]]), out ? '#6a6248' : C(lc), -9, -8, 18, 17, { lw: 1.8, shade: 'rgba(220,100,20,0.3)' });
    if (!W && !out) { const h = 1 + Math.sin(time * 11) * 0.12; ctx.fillStyle = '#fffdf0'; poly([[-3.4, 6], [-5, -0.5, 0, -6 * h], [5, -0.5, 3.4, 6]])(); ctx.fill(); }
    for (const x of [-8.6, 8.6]) limb([[x * 0.94, -8], [x * 1.06, 9]], 1.8, C(WOOD)); if (!W) strokes('rgba(80,46,24,0.8)', 1.3, () => { ctx.moveTo(0, -8); ctx.lineTo(0, -6); ctx.moveTo(-9, 1); ctx.lineTo(-5, 1); ctx.moveTo(5, 1); ctx.lineTo(9, 1); });
    mass(poly([[-12.6, -7], [-7, -14], [7, -14], [12.6, -7]]), C(hull2), -12, -14, 25, 7, { lw: 1.6, s: 1.2 }); mass(poly([[-10.6, 8.4], [10.6, 8.4], [9, 12.4], [-9, 12.4]]), C(hull2), -10, 8, 21, 4, { lw: 1.5, s: 1 }); ctx.restore();
  }
  function drawKeeper(time) {
    const k = keeper; if (!k) return;
    const mx = cx(k), hot = isHot(k), lc = hot ? '#ff8a5a' : '#ffe08a';
    if (k.state === 'under' || k.state === 'tele_lunge') {   // 물밑: 큰 그림자 + 눈빛 + 등불, 솟기 직전엔 물결 고리
      const lure = keeperLure(k, time), y = KEEP_SURF(), go = k.state === 'tele_lunge';
      ctx.save(); ctx.translate(mx, y + 34); ctx.fillStyle = 'rgba(4,14,12,0.5)'; for (const [x, yy, rx, ry] of [[0, 0, 46, 17], [-30, 7, 18, 9], [30, 7, 18, 9]]) { ctx.beginPath(); ctx.ellipse(x, yy, rx, ry, 0, 0, 7); ctx.fill(); }
      for (const d of [-1, 1]) eyeDot(d * 11 + k.face * 10, -8, go ? 3 : 2.2, lc, true); ctx.restore();
      ctx.save(); ctx.translate(lure.x, lure.y); halo(go ? 40 : 30, lc, 0.85); mass(ell(0, 0, 6, 7.4), lc, -6, -7, 12, 15, { lw: 1.6, s: 1.6, shade: 'rgba(230,100,40,0.34)' }); dots('#fffdf0', [[0, 0.5, 2.6, 1.2]]); ctx.restore();
      if (go) for (let i = 0; i < 3; i++) { const p = (time * 1.8 + i / 3) % 1; ctx.strokeStyle = hexA(lc, 0.85 * (1 - p)); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(mx, y + 2, 16 + p * 44, 3 + p * 6, 0, 0, 7); ctx.stroke(); }
      return;
    }
    litSprite(mx, k.y + k.h - 58, 122, 12, () => { ctx.translate(mx, k.y + k.h); ctx.scale(k.face, 1); lightFlip = k.face; drawKeeperBody(k, time); });
    if (k.tongue > 0) {   // 혀: 뿌리는 굵고 끝은 끈끈한 방울. 거둬들일 땐(피해 없음) 어둡게
      const d = k.tongueDir, sx = mx + d * 42, ty = 17 * T - 16, len = 9.5 * T * k.tongue, safe = k.t < 0.34, base = safe ? '#9a5a68' : '#f07f92';
      ctx.save(); ctx.translate(sx, ty); ctx.scale(d, 1); const wv = i => Math.sin(time * 30 + i) * (safe ? 2.5 : 0.6);
      form(poly([[-6, -6], [len * 0.5, -3.6 + wv(0), len - 4, -4], [len - 4, 4], [len * 0.5, 4.4 + wv(1), -6, 6], [-17, 5, -17, 0], [-17, -5, -6, -6]]), base, -4, -6, len + 4, 12, { lw: 1.8 });
      strokes('rgba(255,235,235,0.65)', 1.4, () => { ctx.moveTo(2, -2.6); ctx.quadraticCurveTo(len * 0.5, -1.4 + wv(0), len - 8, -2); });
      mass(poly([[len - 8, -5], [len + 1, -10, len + 6, -4], [len + 3, 0], [len + 7, 5], [len, 9.5, len - 8, 5]]), base, len - 8, -8, 15, 16, { lw: 1.9, s: 2 }); dots('#ffe9ec', [[len - 1, -4, 1.7]]); ctx.restore();
    }
  }

  // 종지기 올빼미: 떨어진 종에 깃들어 스스로 종지기가 된 것. 몸은 청동 종, 날개는 종루의 지붕널, 얼굴은 통나무 단면의 나이테
  function drawOwlBody(o, time) {
    const st = ragePose(o, 'recover', 'tele_feathers'), W = o.flash > 0, C = teleC(W, blink(o.state, time)), hot = isHot(o), eye = hot ? '#ff6a3a' : '#ffb93c';
    const perch = st === 'sleep', dead = st === 'dead', swoop = st === 'swoop', plunge = st === 'plunge', fan = st === 'tele_feathers', wind = st === 'tele_swoop', toll = st === 'tele_toll', rise = st === 'tele_plunge', rest = st === 'recover', shut = perch || dead;
    ctx.translate(0, ease(o, 'dc', rest ? -11 : 0, 18));   // 내려앉으면 추가 땅에 묻히지 않게
    if (swoop) ctx.rotate(0.5); if (wind) ctx.rotate(-0.2); if (dead) ctx.rotate(0.5);
    const patina = hot ? '#8f9a92' : '#74b8a4', patina2 = hot ? '#6d746f' : '#4f9483', gold = '#eab255', bark = hot ? '#7a4a40' : '#8f6549', plank = hot ? ['#a07a68', '#8a6456'] : ['#c09a70', '#a47f5a'];
    const beat = Math.sin(time * (rise ? 26 : toll ? 5 : rest ? 8 : 11)), lift = shut ? -1.25 : plunge ? 1.25 : swoop ? 0.72 : wind ? 1.05 + beat * 0.05 : fan ? 0.5 + Math.sin(time * 40) * 0.04 : toll ? 0.95 + beat * 0.12 : 0.15 + beat * 0.6;
    const spread = shut ? 0.12 : plunge ? 0.1 : swoop ? 0.5 : fan ? 1.35 : 1, swing = Math.sin(time * (toll ? 24 : 4)) * (toll ? 0.5 : 0.1);
    // 지붕널 깃: 비바람에 닳아 끝이 갈라진 널빤지
    const shingle = (l, r, c, tip) => { mass(poly([[0, -r * 0.6], [l * 0.5, -r * 1.15], [l * 0.96, -r * 1.05], [l * 0.9, -r * 0.3], [l, 0.2], [l * 0.92, r * 0.35], [l * 0.95, r], [l * 0.45, r * 1.1], [0, r * 0.7]]), c, 0, -r, l, r * 2, { lw: 1.4, s: 1 }); if (W) return; strokes('rgba(66,36,26,0.5)', 0.9, () => { ctx.moveTo(l * 0.2, -r * 0.2); ctx.lineTo(l * 0.84, -r * 0.35); ctx.moveTo(l * 0.4, r * 0.45); ctx.lineTo(l * 0.8, r * 0.4); }); if (tip) { ctx.fillStyle = fan ? '#fff0b8' : 'rgba(255,232,186,0.62)'; poly([[l * 0.72, -r * 1.05], [l * 0.95, -r * 0.98], [l * 0.89, -r * 0.3], [l * 0.98, 0.2], [l * 0.91, r * 0.35], [l * 0.94, r * 0.9], [l * 0.74, r]])(); ctx.fill(); } };
    const wing = d => { ctx.save(); ctx.scale(d, 1); if (d < 0) lightFlip *= -1; const a = -lift * 0.85, wx = 13 + Math.cos(a) * 17, wy = -7 + Math.sin(a) * 17;
      if (fan && !W) { ctx.save(); ctx.translate(wx + 14, wy + 6); halo(34, '#ffe9b0', 0.4); ctx.restore(); }
      for (let i = 5; i >= 0; i--) at(wx, wy, a + i * 0.33 * spread, () => shingle(38 - i * 3.2, 5.2, C(plank[i % 2]), true));
      for (let i = 3; i >= 0; i--) at(13 + (wx - 13) * (0.2 + i * 0.22), -7 + (wy + 7) * (0.2 + i * 0.22), a + 1.15 * Math.max(0.35, spread) + i * 0.06, () => shingle(20, 4.6, C(plank[(i + 1) % 2]), false));
      limb([[9, -8], [wx, wy]], 6.4, C(bark)); if (!W) dots('#ffe0a0', [[wx, wy, 1.7]]); ctx.restore(); if (d < 0) lightFlip *= -1; };
    if (!shut) { wing(-1); wing(1); }
    // 종 안쪽과 쇠갈고리 발톱, 추
    const ext = plunge ? 11 : swoop ? 8 : 0;
    form(ell(0, 23, 21, 5.4), C('#1f2c2c'), -21, 18, 42, 10, { lw: 1.8 });
    for (const d of [-1, 1]) { const x = d * 11, y = 25 + ext; limb([[x, 20], [x, y]], 3.6, C(IRON2)); for (const dx of [-5, 0.6, 5.6]) mass(poly([[x + dx * 0.3 - 1.8, y - 1], [x + dx * 1.3 + (dx < 0 ? -2.6 : 2), y + 2, x + dx * 0.9, y + 9], [x + dx * 0.5, y + 4, x + dx * 0.3 + 1.8, y - 1]]), C(IRON), x + dx - 3, y - 1, 6, 10, { lw: 1.2, s: 1 }); }
    at(0, 4, swing, () => { limb([[0, 12], [0, 25]], 2.6, C(bark)); if (toll && !W) { ctx.save(); ctx.translate(0, 27); halo(28, '#9ff0de', 0.9); ctx.restore(); } mass(ell(0, 27, 5.4, 5.6), C(gold), -5.4, 21.4, 11, 11, { lw: 1.5, s: 1.8 }); });
    // 종 몸통: 녹청 위에 닳아 드러난 금빛 띠
    ctx.save(); ctx.rotate(-swing * 0.28);
    const bell = poly([[-8, -15], [-14.6, -14, -14.6, -5], [-14.6, 9, -20, 15.6], [-25.4, 19.4], [-24.4, 23], [0, 28.6, 24.4, 23], [25.4, 19.4], [20, 15.6], [14.6, 9, 14.6, -5], [14.6, -14, 8, -15]]);
    mass(bell, C(patina), -25, -15, 50, 41, { lw: 2.1, s: 5.4 });
    if (!W) { ctx.save(); bell(); ctx.clip();
      // 돋을띠 둘과 닳은 입술, 어깨의 종유(돌기)
      for (const [y, w2] of [[2.6, 1.6], [6.2, 1.2]]) { strokes(hexA(patina2, 0.95), w2 + 1, () => { ctx.moveTo(-20, y + 1); ctx.quadraticCurveTo(0, y + 6.4, 20, y + 1); }); strokes('rgba(226,255,240,0.55)', 0.9, () => { ctx.moveTo(-20, y); ctx.quadraticCurveTo(0, y + 5.4, 20, y); }); }
      strokes('rgba(20,50,50,0.55)', 6.4, () => { ctx.moveTo(-26, 19.4); ctx.quadraticCurveTo(0, 25.4, 26, 19.4); }); strokes(gold, 4.6, () => { ctx.moveTo(-26, 20.2); ctx.quadraticCurveTo(0, 26.2, 26, 20.2); }); strokes('rgba(255,248,214,0.8)', 1.2, () => { ctx.moveTo(-22, 19.6); ctx.quadraticCurveTo(-12, 22.4, 0, 22.8); });
      strokes('rgba(224,255,242,0.6)', 2.6, () => { lightFlip > 0 ? (ctx.moveTo(-10, -4), ctx.quadraticCurveTo(-10, 7, -14, 14)) : (ctx.moveTo(10, -4), ctx.quadraticCurveTo(10, 7, 14, 14)); });
      for (const [w2, c] of hot ? [[4, 'rgba(255,120,50,0.5)'], [1.7, '#ffe0a0']] : [[1.5, 'rgba(20,40,40,0.7)']]) strokes(c, w2, () => { ctx.moveTo(15, 26); ctx.lineTo(11, 17); ctx.lineTo(14, 12); ctx.lineTo(9, 7); if (hot) { ctx.lineTo(13, -2); ctx.moveTo(14, 16); ctx.lineTo(7, 14); ctx.moveTo(-20, 22); ctx.lineTo(-14, 12); ctx.lineTo(-16, 6); } });
      ctx.restore(); }
    ctx.restore();
    if (shut) for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); if (d < 0) lightFlip *= -1; for (const [x, y, a, l, i] of [[17, -5, 1.36, 30, 0], [13.6, -7, 1.42, 25, 1], [11, -9, 1.5, 18, 0]]) at(x, y, a, () => shingle(l, 5, C(plank[i]), i === 0 && l > 20)); ctx.restore(); if (d < 0) lightFlip *= -1; }
    // 종을 매달던 밧줄이 목도리
    for (const [c, w2] of [[INK, 6.8], [C('#d9b071'), 4.6]]) strokes(c, w2, () => { ctx.moveTo(-14, -10.6); ctx.quadraticCurveTo(0, -0.4, 14, -10.6); }); if (!W) strokes('rgba(110,66,30,0.65)', 1.1, () => { for (let i = -3; i <= 3; i++) { const x = i * 4, y = -5.4 - x * x * 0.026; ctx.moveTo(x - 1.6, y + 2); ctx.lineTo(x + 1.6, y - 2.4); } });
    limb([[9, -7], [12.4, -2, 10, 4 + swing * 3]], 2.2, C('#d9b071'));
    // 머리: 통나무 단면. 나이테 두 벌이 그대로 올빼미 눈
    ctx.save(); ctx.translate(plunge ? 0 : 1.5, -6 + (perch ? 3 : 0) + (swoop ? 2 : 0)); ctx.rotate(swoop ? -0.35 : wind ? 0.2 : perch ? 0.12 : Math.sin(time * 1.3) * 0.05);
    const ear = ease(o, 'dg', fan || wind || rise || toll ? 5 : shut ? -5 : 0, 16);
    for (const d of [-1, 1]) { mass(poly([[d * 19, -13], [d * 25, -25 - ear], [d * 22.4, -26 - ear], [d * 23.6, -37 - ear], [d * 17, -32 - ear * 0.7], [d * 14, -34 - ear * 0.6], [d * 4, -26]]), C(bark), d > 0 ? 4 : -25, -37 - ear, 21, 24, { lw: 1.6, s: 2 }); if (!W) strokes('rgba(255,226,170,0.5)', 1, () => { ctx.moveTo(d * 13, -25); ctx.lineTo(d * 20.4, -32 - ear); }); }
    mass(poly([[-21, -12], [-22, -23, -16, -28], [-9, -33, 0, -31], [9, -33, 16, -28], [22, -23, 21, -12], [20, -3, 11, 1], [0, 5, -11, 1], [-20, -3, -21, -12]]), C(bark), -21, -31, 42, 34, { lw: 2.1, s: 3 });
    const face = poly([[0, -23], [8, -30, 15, -24], [21, -14, 13, -4], [6, 1, 0, 2], [-6, 1, -13, -4], [-21, -14, -15, -24], [-8, -30, 0, -23]]);
    mass(face, C('#f6dfae'), -18, -27, 36, 29, { lw: 1.4, s: 2.2, shade: 'rgba(170,100,40,0.34)' });
    if (!W) { ctx.save(); face(); ctx.clip(); strokes('rgba(178,116,58,0.75)', 1.1, () => { for (const d of [-1, 1]) for (const r of [8, 10.4, 13]) { ctx.moveTo(d * 8 + r, -13); ctx.ellipse(d * 8, -13, r, r * 0.96, 0, 0, 7); } }); ctx.fillStyle = '#f6dfae'; ctx.fillRect(-0.9, -22, 1.8, 10); strokes('rgba(120,70,34,0.7)', 1.1, () => { ctx.moveTo(0, -23); ctx.lineTo(0, -12); }); ctx.restore(); }
    for (const d of [-1, 1]) {
      const ex = d * 8;
      if (shut) strokes('#5a3420', 2.3, () => { ctx.moveTo(ex - 4.8, -13); ctx.quadraticCurveTo(ex, -9.4, ex + 4.8, -13); });
      else { if (!W) { dots('#35202a', [[ex, -13, 6.6]]); dots(hexA(eye, 0.28), [[ex, -13, 9]]); } const pr = fan || wind || rise || toll ? 1 : 1.5; dots(W ? '#fff' : eye, [[ex, -13, 5.3]]); if (!W) { dots('rgba(255,246,200,0.7)', [[ex - 1, -15, 2.6, 0.7]]); ctx.fillStyle = '#26120e'; poly([[ex, -17.6], [ex + pr * 2, -13, ex, -8.4], [ex - pr * 2, -13, ex, -17.6]])(); ctx.fill(); }
        mass(poly([[d * 1.2, -15.6], [d * 8, -22.6, d * 20, -25], [d * 15.6, -18.6, d * 4, -13]]), C(hot ? '#5c3430' : '#6b4634'), d > 0 ? 1 : -20, -25, 19, 11, { lw: 1.3, s: 1 }); }
    }
    mass(poly([[-3.8, -10], [0, -13, 3.8, -10], [3.8, -3, 0.4, 1.6], [-3.2, -3, -3.8, -10]]), C(gold), -3.8, -12, 8, 13, { lw: 1.5, s: 1 });
    if (shut && !W) { dots('#a8c96a', [[-9, -29.4, 6, 0.4], [4, -30.4, 4, 0.4]]); }
    threads(o, time, W, [[-19, -5, 2.5, 8], [20, -6, 0.9, 8]]);
    ctx.restore();
  }
  function drawOwl(time) {
    const o = owl; if (!o) return;
    if (o.state === 'aim') {   // 떨어질 자리: 좁아지는 빛기둥 + 바닥 표식
      const k = 0.5 + 0.5 * Math.sin(time * 30), y = 20 * T, g = ctx.createLinearGradient(o.markX - 24, 0, o.markX + 24, 0); g.addColorStop(0, 'rgba(255,207,122,0)'); g.addColorStop(0.5, `rgba(255,207,122,${0.22 + 0.16 * k})`); g.addColorStop(1, 'rgba(255,207,122,0)');
      ctx.fillStyle = g; ctx.fillRect(o.markX - 24, 2 * T, 48, 18 * T); ctx.save(); ctx.translate(o.markX, y - 2);
      for (const [c, w] of [[INK, 4.6], ['#ffdf9a', 2.4]]) strokes(c, w, () => { ctx.ellipse(0, 0, 23, 5, 0, 0, 7); for (const d of [-1, 1]) { ctx.moveTo(d * 8, -15 - k * 4); ctx.lineTo(0, -8 - k * 4); } }); ctx.restore(); return;
    }
    if (o.y < -o.h) return;
    const still = ['sleep', 'dead', 'plunge', 'swoop'].includes(o.state), y = cy(o) + (still ? 0 : Math.sin(time * 3.2) * 2.5);
    if (o.state === 'plunge' || o.state === 'swoop') { ctx.save(); ctx.translate(cx(o), y); if (o.state === 'swoop') ctx.scale(o.face, 1); strokes('rgba(255,232,190,0.5)', 2, () => { for (const d of [-14, 0, 14]) if (o.state === 'plunge') { ctx.moveTo(d, -44); ctx.lineTo(d, -84 - (d ? 0 : 20)); } else { ctx.moveTo(-34, d - 8); ctx.lineTo(-66 - (d ? 0 : 16), d - 16); } }); ctx.restore(); }
    litSprite(cx(o), y, 84, 12, () => { ctx.translate(cx(o), y); ctx.scale(o.face, 1); lightFlip = o.face; drawOwlBody(o, time); });
  }
  // 바람 구역: 흐르는 바람 줄기
  // 바람길: 양옆이 스르르 사라지는 빛 기둥 + 휘어지며 길어졌다 가늘어지는 바람 가닥
  function drawWind() {
    if (!room.wind) return;
    ctx.save(); ctx.lineCap = 'round';
    for (const z of room.wind) {
      if (z.tide && !tide) continue;
      const x0 = z.x0 * T, y0 = z.y0 * T, w = (z.x1 - z.x0 + 1) * T, h = (z.y1 - z.y0 + 1) * T, on = windOn(z), fx = windFx(z), up = !!z.fy, RGB = z.glide ? '255,176,104' : '238,245,255', K = z.glide ? 1.9 : 1;
      const k = on ? 1 : 0.28, g = up ? ctx.createLinearGradient(x0, 0, x0 + w, 0) : ctx.createLinearGradient(0, y0, 0, y0 + h);
      g.addColorStop(0, `rgba(${RGB},0)`); g.addColorStop(0.5, `rgba(${RGB},${0.085 * k * K})`); g.addColorStop(1, `rgba(${RGB},0)`);
      ctx.fillStyle = g; if (z.glide) { ctx.save(); for (let q = 0; q < 5; q++) { ctx.globalAlpha = (q + 0.5) / 5; ctx.fillRect(x0, y0 + q * 16, w, 16); } ctx.restore(); ctx.fillRect(x0, y0 + 80, w, h - 80); } else ctx.fillRect(x0, y0, w, h);
      const n = Math.round(w * h / 1900), sp = on ? 260 : 40, len = up ? h : w, d = Math.sign(fx) || 1;
      for (let i = 0; i < n; i++) {
        const a = (i * 0.6180339) % 1, b = (i * 0.4142 + 0.3) % 1, v = 0.75 + (i * 0.27 % 1) * 0.5, p = (windT * sp * v + b * len) % len, e = Math.min(1, p / 60, (len - p) / 60);
        const L = (up ? 26 : 34) * (0.7 + v * 0.5), al = 0.42 * k * e; if (al < 0.02) continue;
        const bend = Math.sin(windT * 1.6 + i * 1.9) * 5;
        for (let s = 0; s < 2; s++) {   // 머리는 굵고 꼬리는 가늘게
          ctx.strokeStyle = `rgba(${RGB},${Math.min(1, al * K * 0.8) * (s ? 1 : 0.45)})`; ctx.lineWidth = s ? 1.5 : 0.9; const l = s ? L * 0.45 : L;
          ctx.beginPath();
          if (up) { const x = x0 + (0.08 + a * 0.84) * w, y = y0 + h - p; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + bend, y + l * 0.5, x + bend * 0.4, y + l); }
          else { const x = d > 0 ? x0 + p : x0 + w - p, y = y0 + (0.06 + a * 0.88) * h; ctx.moveTo(x, y); ctx.quadraticCurveTo(x - d * l * 0.5, y + bend, x - d * l, y + bend * 0.4); }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function drawBell(time) {
    if (!bell) return;
    const x0 = 14 * T, x1 = 27 * T;
    for (const x of [x0 + 10, x1 - 10]) { limb([[x, 2 * T], [x, BEAM_Y]], 2.6, '#8a6848'); }
    mass(poly([[x0, BEAM_Y], [x1, BEAM_Y - 0.6], [x1 + 3, BEAM_Y + 4], [x1 - 1, BEAM_Y + 9.4], [x0 + 2, BEAM_Y + 9], [x0 - 3, BEAM_Y + 5]]), '#8a6448', x0, BEAM_Y, x1 - x0, 9, { lw: 1.6, s: 2 });
    strokes('rgba(50,26,18,0.45)', 1, () => { for (let x = x0 + 22; x < x1 - 40; x += 74) { ctx.moveTo(x, BEAM_Y + 5); ctx.lineTo(x + 34, BEAM_Y + 4.6); } });
    // 올빼미가 떨어져 나온 종의 짝: 같은 청동, 같은 녹청
    const ang = Math.sin(time * 7) * 0.35 * bell.swing, big = poly([[-9, 11], [-18, 12, -18, 24], [-18, 41, -25, 47], [-30, 51], [-29, 55], [0, 60, 29, 55], [30, 51], [25, 47], [18, 41, 18, 24], [18, 12, 9, 11]]);
    ctx.save(); ctx.translate(BELL_X, BEAM_Y + 9); ctx.rotate(ang);
    limb([[0, -3], [0, 12]], 4, '#d9b071'); form(ell(0, 54, 25, 4.6), '#1f2c2c', -25, 50, 50, 9, { lw: 1.6 });
    at(0, 20, -ang * 1.3, () => { limb([[0, 10], [0, 36]], 2.6, '#8f6549'); mass(ell(0, 39, 5.6, 5.6), '#c98f3e', -5.6, 33, 11, 11, { lw: 1.5, s: 1.8 }); });
    mass(big, '#5f9485', -30, 11, 60, 47, { lw: 2, s: 6 }); ctx.save(); big(); ctx.clip();
    strokes('rgba(20,50,50,0.55)', 7, () => { ctx.moveTo(-31, 51); ctx.quadraticCurveTo(0, 57, 31, 51); }); strokes('#c98f3e', 4.6, () => { ctx.moveTo(-31, 52); ctx.quadraticCurveTo(0, 58, 31, 52); });
    for (const y of [22, 26]) strokes('rgba(30,70,64,0.8)', 1.4, () => { ctx.moveTo(-20, y); ctx.quadraticCurveTo(0, y + 6, 20, y); });
    ctx.restore(); strokes('rgba(16,30,30,0.85)', 1.8, () => { ctx.moveTo(6, 13); ctx.lineTo(2, 26); ctx.lineTo(9, 35); ctx.lineTo(4, 57); });
    ctx.restore();
  }
  // ───────────── 소품: 줍는 것 · 문양 부적 · 튕김 버섯 · 안내 글 ─────────────
  // 문양마다 고유한 그림 (숫자 대신). 원점 중심, 반지름 약 9 안에 그림
  function sigilGlyph(id, col) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const P2 = f => { ctx.beginPath(); f(); ctx.stroke(); }, F2 = f => { ctx.beginPath(); f(); ctx.fill(); };
    if (id === '1') P2(() => { ctx.moveTo(-8, -2); ctx.bezierCurveTo(-2, -2, 6, -1, 6, -5); ctx.bezierCurveTo(6, -8, 1, -8, 1.5, -5); ctx.moveTo(-6, 2); ctx.bezierCurveTo(0, 2, 8, 2, 8, 5); ctx.bezierCurveTo(8, 8, 3, 8, 3.5, 5.5); });
    else if (id === '2') { P2(() => { ctx.arc(0, -1, 6, Math.PI, 0); ctx.moveTo(-6, -1); ctx.lineTo(-6, 3); ctx.moveTo(6, -1); ctx.lineTo(6, 3); }); F2(() => { ctx.moveTo(0, 0); ctx.lineTo(2.8, 4); ctx.lineTo(0, 8); ctx.lineTo(-2.8, 4); }); }
    else if (id === '3') { F2(() => { ctx.moveTo(-6, 7); ctx.quadraticCurveTo(-5, -5, 7, -8); ctx.quadraticCurveTo(6, 4, -6, 7); }); ctx.strokeStyle = 'rgba(20,14,8,0.7)'; ctx.lineWidth = 1; P2(() => { ctx.moveTo(-7, 8); ctx.lineTo(4, -5); }); }
    else if (id === '4') { P2(() => { ctx.moveTo(-7, 5); ctx.bezierCurveTo(-9, -8, 9, -8, 7, 5); ctx.closePath(); for (const d of [-3.5, 0, 3.5]) { ctx.moveTo(d * 0.4, 5); ctx.lineTo(d * 1.1, -3.6 + Math.abs(d) * 0.3); } }); }
    else if (id === '5') { F2(() => { ctx.moveTo(6, -8); ctx.bezierCurveTo(-4, -7, -7, 0, -4, 5); ctx.bezierCurveTo(4, 4, 8, -2, 6, -8); }); ctx.strokeStyle = 'rgba(20,14,8,0.7)'; ctx.lineWidth = 1; P2(() => { ctx.moveTo(4, -6); ctx.lineTo(-7, 8); ctx.moveTo(1, -2); ctx.lineTo(-3, -2); ctx.moveTo(-1, 1); ctx.lineTo(4, 0); }); }
    else if (id === '6') { P2(() => { ctx.moveTo(0, -7); ctx.quadraticCurveTo(-8, 0, -7, 7); ctx.quadraticCurveTo(-3, 4, 0, 7); ctx.quadraticCurveTo(4, 4, 8, 6); ctx.quadraticCurveTo(7, -2, 0, -7); ctx.moveTo(0, -5); ctx.lineTo(0, 3); }); }
    else if (id === '7') { F2(() => { ctx.moveTo(-3, -7); ctx.lineTo(2, -7); ctx.lineTo(2, 0); ctx.quadraticCurveTo(8, 1, 7, 5); ctx.lineTo(-4, 5); ctx.closePath(); }); P2(() => { ctx.moveTo(-7, 8); ctx.quadraticCurveTo(-3.5, 6.5, 0, 8); ctx.quadraticCurveTo(3.5, 9.5, 7, 8); }); }
    else if (id === '9') { F2(() => { ctx.moveTo(0, -9); ctx.bezierCurveTo(2, -4, 7, -1, 6, 4); ctx.bezierCurveTo(5, 9, -5, 9, -6, 4); ctx.bezierCurveTo(-6.5, 1, -3, 0, -3, -3); ctx.bezierCurveTo(-1, -2, 0, -5, 0, -9); }); ctx.fillStyle = 'rgba(20,14,8,0.65)'; F2(() => { ctx.moveTo(0.5, 0); ctx.quadraticCurveTo(4, 4, 0.5, 6.6); ctx.quadraticCurveTo(-3, 4, 0.5, 0); }); }
    else if (id === '0') { F2(() => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.4 : 5.6; ctx.lineTo(3 + Math.cos(a) * r, -3 + Math.sin(a) * r); } ctx.closePath(); }); P2(() => { ctx.moveTo(-1.5, 1); ctx.lineTo(-8, 7.5); ctx.moveTo(1.5, 3); ctx.lineTo(-3, 8); ctx.moveTo(-3, -2); ctx.lineTo(-8, 2.5); }); }
    else if (id === 'A') { F2(() => { ctx.moveTo(-9, 2); ctx.bezierCurveTo(-8, -10, 8, -10, 9, 2); ctx.quadraticCurveTo(0, 5, -9, 2); }); P2(() => { ctx.moveTo(-2.4, 4.4); ctx.lineTo(-2, 9); ctx.lineTo(2, 9); ctx.lineTo(2.4, 4.4); }); ctx.fillStyle = 'rgba(20,14,8,0.6)'; F2(() => { ctx.arc(-3, -2.6, 1.7, 0, 7); ctx.moveTo(4.6, -4); ctx.arc(3, -4, 1.4, 0, 7); }); }
    else if (id === 'B') { P2(() => { ctx.moveTo(-5, -8); ctx.lineTo(-4, 1); ctx.quadraticCurveTo(-7, 5, -3, 5); ctx.lineTo(5, 5); ctx.quadraticCurveTo(7, 1, 0, 0); ctx.lineTo(0, -8); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(0, 11, 8, 8); }); F2(() => { ctx.arc(-2, -4, 1.3, 0, 7); }); }
    else if (id === 'C') { F2(() => { ctx.arc(3, 0, 6, 0, 7); }); ctx.globalAlpha *= 0.6; P2(() => { ctx.arc(-1, 0, 6, 1.9, 4.4); ctx.moveTo(-6, -5); ctx.arc(-4.5, 0, 5.4, 2, 4.3); }); }
    else if (id === 'j') { for (const [x, y, k] of [[-3.4, 1.6, 1], [4.2, -2, 0.72]]) F2(() => { ctx.moveTo(x, y - 8 * k); ctx.bezierCurveTo(x + 2 * k, y - 3 * k, x + 5.4 * k, y, x + 4.4 * k, y + 3.4 * k); ctx.bezierCurveTo(x + 3 * k, y + 7 * k, x - 3 * k, y + 7 * k, x - 4.4 * k, y + 3.4 * k); ctx.bezierCurveTo(x - 5 * k, y, x - 1.6 * k, y - 1.6 * k, x, y - 8 * k); }); }
    else if (id === 'k') { P2(() => { ctx.arc(0, 0, 8, 0.6, 5.7); }); F2(() => { ctx.moveTo(1.4, -5.6); ctx.lineTo(5.4, 0); ctx.lineTo(1.4, 5.6); ctx.lineTo(-2.6, 0); }); }
    else if (id[1]) GR.glyph(id);
    else if (id === '8') { P2(() => { ctx.moveTo(-5, 8); ctx.quadraticCurveTo(-7, -7, 2, -7); ctx.quadraticCurveTo(5, -7, 4, -3); }); F2(() => ctx.ellipse(4, 1, 3.4, 4.2, 0, 0, 7)); }
  }
  // 기술 그림 (줍는 것과 HUD에서 함께 씀). 원점 중심, 반지름 약 9
  function skillGlyph(id, t = 0) {
    if (id === 'ember') flameAt(0, 8, 6.6, 17, t);
    else if (id === 'glide') { ctx.save(); ctx.scale(0.56, 0.56); ctx.translate(0, 27); heroCapFull(false, 0); ctx.restore(); }
    else if (id === 'vine') { for (const [c, w] of [[INK, 4.6], ['#79b858', 2.6]]) strokes(c, w, () => { ctx.moveTo(-6, 8); ctx.bezierCurveTo(-11, -2, 2, 3, -1, -4); }); at(-6, 2, 3.5, () => mass(blade(6, 2.2), '#a5d86a', 0, -2, 6, 4, { lw: 1, s: 0.8 })); ctx.save(); ctx.translate(2.6, -3.4); mass(() => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 2.7 : 6; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }, '#ffe9a0', -6, -6, 12, 12, { lw: 1.4, s: 1.2 }); ctx.restore(); }
    else if (id === 'shade') { mass(ell(0, 0, 8.4, 8.4), '#6b52b8', -8, -8, 17, 17, { lw: 1.5, s: 1.6 }); ctx.save(); ell(0, 0, 7.6, 7.6)(); ctx.clip(); ctx.fillStyle = SUN; ctx.beginPath(); ctx.arc(-5.4, -2.4, 8.4, 0, 7); ctx.fill(); ctx.restore(); }
    else { for (const [c, w] of [[INK, 4.4], ['#d9b98c', 2.4]]) strokes(c, w, () => { ctx.moveTo(-1, 9); ctx.quadraticCurveTo(3, 4, 0, 1); }); flameAt(0, 2, 4.4, 12, t); }
  }
  function amulet(x, y, r, id, o = {}) {   // 뼈빛 테두리의 둥근 나무 부적
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 14, r / 14);
    if (o.glow) { const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 30); g.addColorStop(0, hexA(o.glow, 0.45)); g.addColorStop(1, hexA(o.glow, 0)); ctx.fillStyle = g; ctx.fillRect(-30, -30, 60, 60); }
    // 나무를 가로로 자른 조각: 껍질 테, 나이테, 위쪽 초승달 빛
    if (o.dim) { const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15); g.addColorStop(0, '#26322f'); g.addColorStop(1, '#141d1c'); ctx.fillStyle = g; ell(0, 0, 13, 13)(); ctx.fill(); }
    else { mass(ell(0, 0, 14, 14), '#d9b280', -14, -14, 28, 28, { lw: 1.6, s: 2 }); mass(ell(0, 0, 11.4, 11.4), '#4c3226', -11, -11, 22, 22, { lw: 1.1, s: 1.6, light: 'rgba(255,226,180,0.28)' }); strokes('rgba(255,220,170,0.16)', 0.9, () => { ctx.ellipse(0.6, 0.4, 8.4, 8, 0, 0, 7); ctx.moveTo(5.8, 0.4); ctx.ellipse(0.8, 0.4, 5, 4.7, 0, 0, 7); }); }
    if (o.dim || o.ring) { ell(0, 0, 13, 13)(); ctx.strokeStyle = o.ring || '#cdb98c'; ctx.lineWidth = 1.8; ctx.stroke(); }
    if (id) sigilGlyph(id, o.col || '#ffe6a6');
    ctx.restore();
  }
  const halo2 = (x, y, r, col) => { const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  function drawItem(it) {
    if (GR.drawItem(it)) return;
    const t = it.t, x = it.x + 8, y = it.y + 9 + Math.sin(t * 2.2) * 2.5;
    const tint = { D: '#bfe8ff', W: '#a8ec90', U: '#a5f0ff', G: '#ffd873', H: '#ffc9a8', e: '#ffab5a', l: '#ffd0a0', y: '#b8ec8a', s: '#b79cff', '*': '#fff0a0' }[it.type] || '#ffe08a';
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30); g.addColorStop(0, hexA(tint, 0.5)); g.addColorStop(0.4, hexA(tint, 0.16)); g.addColorStop(1, hexA(tint, 0));
    ctx.fillStyle = g; ctx.fillRect(x - 30, y - 30, 60, 60);
    for (let i = 0; i < 5; i++) { const a = t * 0.9 + i * 1.257, rr = 15 + Math.sin(t * 1.7 + i * 2) * 3; ctx.fillStyle = hexA(tint, 0.45 + 0.4 * Math.sin(t * 3 + i)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7, 1.1, 0, 7); ctx.fill(); }
    ctx.translate(x, y);
    const leaf = (a, l, w, c, o = {}) => at(0, 0, a, () => { mass(blade(l, w, o.k ?? 0.45), c, 0, -w, l, w * 2, { lw: 1.3, s: 1.5, light: 'rgba(255,255,255,0.6)', shade: o.shade || 'rgba(40,30,130,0.3)' }); strokes(o.vein || 'rgba(255,255,255,0.75)', 0.8, () => { ctx.moveTo(2, 0); ctx.lineTo(l * 0.82, 0); }); });
    const open = Math.sin(t * 2.5) * 0.08;   // 균사 실은 달지 않음: 실은 몬스터의 표시라 줍는 것이 벌레처럼 보임
    if (it.type === 'D') {   // 바람깃: 깃 세 장을 도토리 깍지에 꽂음
      ctx.translate(-7, 6);      for (const [a, l, c] of [[-0.02, 17, '#8fcdf2'], [-1.12, 15, '#a9dcf8'], [-0.56, 20, '#cdeeff']]) leaf(a - open, l, 4, c, { k: 0.6 });
      at(0, 0, -0.56, () => mass(poly([[-3.4, 0], [-3, -4, 2, -4], [3.4, 0, 2, 4], [-3, 4, -3.4, 0]]), '#c98d5a', -3.4, -4, 7, 8, { lw: 1.3, s: 1.2 })); at(0, 0, -0.56, () => { strokes('#ffe3b0', 1.4, () => { ctx.moveTo(2, -3.4); ctx.quadraticCurveTo(3.2, 0, 2, 3.4); }); strokes(INK, 2.2, () => { ctx.moveTo(-3.4, 0); ctx.lineTo(-5.4, 0.4); }); });
    } else if (it.type === 'U') {   // 단풍 씨앗: 날개 두 장
      for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); if (d < 0) lightFlip = -1; leaf(0.3 + open, 11, 3.8, '#a5ecf6', { k: 0.65 }); leaf(-0.5 - open, 16, 5, '#8fe0f4', { k: 0.7 }); strokes('rgba(30,90,130,0.4)', 0.7, () => { for (const u of [6, 9, 12]) { ctx.moveTo(u, -u * 0.5); ctx.lineTo(u + 1.6, -u * 0.5 - 3.2); } }); lightFlip = 1; ctx.restore(); }
      mass(ell(0, 0.6, 3.8, 5.6), '#ffe9b8', -3.8, -5, 7.6, 11, { lw: 1.4, s: 1.4 });
    } else if (it.type === 'W') {   // 가시 발톱: 이끼 띠에 꿴 가시 셋
      for (const i of [-1, 1, 0]) mass(poly([[i * 6 - 3, -7], [i * 6 + 4.4, -1, i * 6 - 1.6, 11 - Math.abs(i) * 2], [i * 6 + 8, 2, i * 6 + 3, -7]]), i ? '#e9dcae' : '#fff3cf', i * 6 - 3, -8, 9, 19, { lw: 1.4, s: 1.5, shade: 'rgba(120,60,60,0.34)' });
      mass(poly([[-10.4, -7], [-10, -11.4, 0, -11], [10, -11.4, 10.4, -7], [9, -3.4, 6.4, -4.6], [4, -2, 1.4, -4.2], [-2, -1.6, -4.4, -4.4], [-8.6, -2.6, -10.4, -7]]), '#8cc566', -10, -11, 21, 9, { lw: 1.4, s: 1.7 });
    } else if (it.type === 'G') {   // 결정 더미: 돌 받침에서 돋은 포자 결정
      for (const [dx, h, w, tl] of [[-6, 12, 3.8, -5], [6.4, 11, 3.6, 5], [0, 19, 5, 0.6]]) { const y0 = 8, top = y0 - h; mass(poly([[dx - w, y0], [dx + tl - w * 0.9, top + h * 0.34], [dx + tl, top], [dx + tl + w * 0.9, top + h * 0.4], [dx + w, y0]]), '#ffd05e', dx - w + Math.min(0, tl), top, w * 2 + Math.abs(tl), h, { lw: 1.4, s: 1.5, light: 'rgba(255,255,225,0.8)', shade: 'rgba(190,70,50,0.36)' }); strokes('rgba(255,250,215,0.85)', 0.9, () => { ctx.moveTo(dx + tl, top + 1.4); ctx.lineTo(dx + tl * 0.6 - w * 0.1, top + h * 0.42); ctx.lineTo(dx - w * 0.1, y0 - 1); }); }
      mass(poly([[-12, 10.6], [-11.4, 5.4, -6.4, 6.4], [-2, 3.8, 2.4, 6.2], [9, 4.6, 11.8, 10.6]]), '#a88c9c', -12, 5, 24, 6, { lw: 1.4, s: 1.2 });
    } else if (it.type === 'H') {   // HUD의 체력 꼬투리와 같은 씨앗
      strokes(INK, 3.6, () => { ctx.moveTo(0, -8); ctx.quadraticCurveTo(1, -12, 4.4, -13.4); }); strokes('#a87a54', 1.6, () => { ctx.moveTo(0, -8); ctx.quadraticCurveTo(1, -12, 4.4, -13.4); });
      mass(() => { ctx.beginPath(); ctx.moveTo(0, -9); ctx.bezierCurveTo(10.4, -3, 9.4, 10.6, 0, 11.4); ctx.bezierCurveTo(-9.4, 10.6, -10.4, -3, 0, -9); }, '#fff0d2', -9, -9, 18, 20, { lw: 1.6, s: 3, shade: 'rgba(190,80,90,0.3)' });
      ctx.fillStyle = '#6fd2b0'; ell(-1.6, 1.4, 2.4, 4.2, 0.3)(); ctx.fill(); dots('#e2fff2', [[-2.3, -0.2, 0.9, 1.5]]);
      for (const d of [-1, 1]) { ctx.save(); ctx.translate(0, -8.4); leaf(d > 0 ? 0.12 : Math.PI - 0.12, 10, 3.2, '#9ccc66', { shade: 'rgba(16,40,80,0.34)', vein: 'rgba(240,255,200,0.75)' }); ctx.restore(); }
    } else if (it.type === 'e') flameAt(0, 10, 9, 25, t);
    else if (it.type === 'l') { ctx.scale(0.86, 0.86); ctx.translate(0, 27 + open * 14); heroCapFull(false, t); }
    else if (it.type === 'y' || it.type === 's' || it.type === '*') { ctx.scale(1.5, 1.5); skillGlyph(it.type === 'y' ? 'vine' : it.type === 's' ? 'shade' : 'wick', t); }
    else if (it.type === 'o') { for (const [q, c] of [[-4.6, '#ffd86a'], [4.6, '#ffe9a8']]) { strokes(INK, 6, () => ctx.ellipse(q, 0, 7, 8.4, 0.2 * q, 0, 7)); strokes(c, 3.2, () => ctx.ellipse(q, 0, 7, 8.4, 0.2 * q, 0, 7)); } dots('#fffbe6', [[-8, -5.6, 1.4], [8.4, -5, 1.4]]); }
    else amulet(0, 0, 13, it.type, {});
    ctx.restore();
  }
  function drawEcho(time) {
    const e = echoSpot(); if (!e) return; const { x, y } = e, col = RAGE[e.kind].col, L = BIG[e.kind] || [], done = L.length > 0 && L.every(m => (S.perfect || {})[m.id]), br = Math.sin(time * 2), near = nearEcho() ? 1 : 0;
    halo2(x, y - 26, 62 + br * 4 + near * 12, 'rgba(150,190,255,0.5)');
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; if (Math.sin(a) < 0) toadstool(x + Math.cos(a) * 30, y + 1 + Math.sin(a) * 3, 6 + (i % 3), 3.6, '#7f9cf0', '#dfe6ff', 0.6); }
    toadstool(x - 13, y, 15, 7, '#7f9cf0', '#dfe6ff', -3); toadstool(x + 13, y, 11, 6, '#9ab4ff', '#dfe6ff', 2.4); toadstool(x, y, 24 + br * 0.5, 13, done ? '#ffcf3f' : '#a9c4ff', '#eef2ff', 0);
    dots('rgba(255,255,255,0.85)', [[x - 5, y - 33 - br * 0.5, 1.9], [x + 4, y - 35 - br * 0.5, 1.5]]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; if (Math.sin(a) >= 0) toadstool(x + Math.cos(a) * 30, y + 1 + Math.sin(a) * 3, 6 + (i % 3), 3.6, '#7f9cf0', '#dfe6ff', 0.6); }
    // 떠 있는 기억 방울: 큰 기술마다 하나. 완벽하게 넘긴 것은 금빛으로 참
    L.forEach((m, i) => { const bx = x + (i - (L.length - 1) / 2) * 24, by = y - 64 + Math.sin(time * 1.8 + i * 1.4) * 3, on = (S.perfect || {})[m.id]; ctx.save(); ctx.translate(bx, by); halo(18, on ? '#ffd86a' : col, 0.55); mass(ell(0, 0, 7.4, 7.4), on ? '#ffd045' : '#51618f', -7, -7, 15, 15, { lw: 1.6, s: 1.8 }); dots('rgba(255,255,255,0.85)', [[-2.4, -2.8, 1.7]]); ctx.restore(); });
  }
  function drawRest(b, time) {   // 휴식처: 이끼 덮인 통나무 의자 + 휘어진 가지에 걸린 도토리 등불
    const x = b.x, y = b.y, gy = y + 14, px = x + b.w + 7, hx = x + b.w / 2 + 8, lx = hx + Math.sin(time * 1.3) * 1.5, ly = y - 26;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    halo2(lx, ly, 38 + Math.sin(time * 3) * 2, 'rgba(255,220,150,0.6)');
    // 가지 기둥
    at(px + 2.4, gy - 34, -0.75, () => mass(poly([[0, -2], [7, -1.6, 13, -0.4], [7, 1.8, 0, 2]]), '#a97a52', 0, -2, 13, 4, { lw: 1.3, s: 0.8 }));
    mass(poly([[px + 6, gy], [px + 2.8, gy - 5, px + 3, gy - 14], [px + 8, gy - 32, px + 2.4, gy - 55.6, hx - 1, gy - 58.6], [hx - 3, gy - 57, hx - 0.6, gy - 55], [px - 5.4, gy - 51, px + 1.6, gy - 32, px - 1.6, gy - 14], [px - 2, gy - 5, px - 5.6, gy]]), '#a97a52', hx, gy - 58, px - hx + 6, 58, { lw: 1.6, s: 1.7 });
    strokes('rgba(66,32,24,0.5)', 0.9, () => { ctx.moveTo(px + 0.6, gy - 5); ctx.quadraticCurveTo(px + 0.6, gy - 14, px + 2.2, gy - 22); });
    for (const [dx, dy, r] of [[3, -15, 3.6], [2.8, -9.4, 2.6]]) mass(poly([[px + dx - 1, gy + dy], [px + dx + r * 0.6, gy + dy - r, px + dx + r * 1.5, gy + dy + 0.4], [px + dx + r * 0.5, gy + dy + 1.8, px + dx - 1, gy + dy + 1.6]]), '#ffc97e', px + dx - 1, gy + dy - 2, 6, 4, { lw: 1.1, s: 0.8 });
    for (const [dx, dy, a, l] of [[10.4, -42.6, -1.5, 10], [10.4, -42.6, -0.2, 9], [4.4, -45, 0.35, 8]]) at(px + dx, gy + dy, a + Math.sin(time * 1.6 + dx) * 0.06, () => mass(blade(l, 2.7, 0.5), '#9ccc66', 0, -2.7, l, 5.4, { lw: 1.1, s: 1 }));
    // 등불: 도토리 깍지 뚜껑, 얇은 껍질 안의 불빛
    strokes(INK, 1.4, () => { ctx.moveTo(hx, gy - 56); ctx.lineTo(lx, ly - 10); });
    hypha(PROP, time, [[lx, ly + 9, 1.57, 7]], 1, '#ffe9b0');
    mass(ell(lx, ly + 0.6, 7, 8.8), '#ffd684', lx - 7, ly - 8, 14, 18, { lw: 1.6, s: 2.2, shade: 'rgba(230,100,40,0.36)', light: 'rgba(255,255,235,0.75)' });
    halo2(lx, ly + 1, 6, 'rgba(255,255,225,0.85)');
    strokes('rgba(170,80,30,0.6)', 0.9, () => { for (const d of [-3.4, 0, 3.4]) { ctx.moveTo(lx + d * 0.5, ly - 6); ctx.quadraticCurveTo(lx + d * 1.6, ly + 1, lx + d * 0.4, ly + 8.6); } });
    mass(poly([[lx - 6.6, ly - 5], [lx - 6, ly - 11, lx, ly - 11.4], [lx + 6, ly - 11, lx + 6.6, ly - 5], [lx, ly - 3, lx - 6.6, ly - 5]]), '#b87c4c', lx - 6.6, ly - 11, 13, 7, { lw: 1.4, s: 1.2 });
    // 의자: 뿌리 다리 위에 반으로 쪼갠 통나무
    for (const d of [0, 1]) { const q = d ? x + b.w - 11 : x + 8, k = d ? 1 : -1; mass(poly([[q - 4.4, y + 4], [q + 4.4, y + 4], [q + 3.4, gy - 4, q + 5.6 + k * 1.4, gy], [q - 5.6 + k * 1.4, gy], [q - 3.4, gy - 4, q - 4.4, y + 4]]), '#8d6248', q - 5, y + 4, 11, 10, { lw: 1.4, s: 1.4 }); }
    mass(poly([[x - 5, y - 2.4], [x + b.w - 3, y - 2.8], [x + b.w, y + 1, x + b.w - 4, y + 6.4], [x + b.w / 2, y + 8.6, x - 3, y + 6.6], [x - 7, y + 2, x - 5, y - 2.4]]), '#b98458', x - 5, y - 3, b.w + 5, 11, { lw: 1.7, s: 2.2 });
    strokes('rgba(70,34,24,0.5)', 1, () => { ctx.moveTo(x + 14, y + 2.4); ctx.quadraticCurveTo(x + 22, y + 1.4, x + 31, y + 2.6); ctx.moveTo(x + 8, y + 5); ctx.lineTo(x + 20, y + 5.2); });
    mass(ell(x + b.w - 3.4, y + 1.8, 3.2, 4.6), '#f0cd96', x + b.w - 6.6, y - 3, 6.4, 9.2, { lw: 1.3, s: 1 }); strokes('rgba(160,96,54,0.8)', 0.8, () => ctx.ellipse(x + b.w - 3.2, y + 2, 1.4, 2.3, 0, 0, 7));
    mass(poly([[x - 6.4, y - 1.4], [x - 5.6, y - 6, x + 2, y - 5.4], [x + 9, y - 6, x + 13, y - 2.6], [x + 12, y, x + 9.6, y - 0.4], [x + 9, y + 4.4, x + 7, y + 4], [x + 5, y + 3, x + 4.4, y + 0.8], [x + 2.6, y + 7, x + 0.6, y + 6.6], [x - 1.4, y + 5.4, x - 2, y + 2], [x - 6, y + 2.4, x - 6.4, y - 1.4]]), '#9ccc66', x - 6, y - 6, 19, 12, { lw: 1.3, s: 1.5 });
    toadstool(x - 5, gy, 6.4, 3.8, '#f79a45', '#fff0d2', -1); toadstool(x - 0.4, gy, 4, 2.8, '#f0b050', '#fff0d2', 0.8);
    ctx.restore();
  }
  function drawBouncer(b, time) {   // 떠 있는 우산버섯: 갓 아래로 실뿌리를 늘어뜨리고 둥실거림
    const sq = Math.min(1, b.squash / 0.2), x = b.x + 10, y = b.y + 12 + Math.sin(time * 1.8 + b.x) * 1.6 + sq * 3;
    ctx.save(); ctx.translate(x, y);
    halo2(0, 0, 32, 'rgba(255,160,215,0.4)');
    for (const i of [-1, 0, 1]) { const e = i * 3.4 + Math.sin(time * 1.7 + i) * 1.6; strokes('rgba(255,217,238,0.55)', 1.3, () => { ctx.moveTo(i * 2.6, 9); ctx.quadraticCurveTo(i * 3.4 - Math.sin(time * 2.2 + i) * 2, 14, e, 18 - Math.abs(i) * 3); }); }   // 뜬 실뿌리: 외곽선 없이 옅게 (몬스터의 균사 실과 구별)
    mass(poly([[-4, 0], [-3.4, 6, -5, 9.6], [0, 12, 5, 9.6], [3.4, 6, 4, 0]]), '#fff0e2', -5, 0, 10, 11, { lw: 1.4, s: 1.6 });
    ctx.scale(1 + sq * 0.22, 1 - sq * 0.4);
    mass(poly([[-14, 1.4], [0, -3, 14, 1.4], [9, 6, 0, 6], [-9, 6, -14, 1.4]]), '#ffd9e4', -14, -1, 28, 7, { lw: 1.3, s: 1 }); strokes('rgba(180,70,120,0.6)', 0.8, () => { for (const d of [-9, -5.4, -1.8, 1.8, 5.4, 9]) { ctx.moveTo(d, 5 - Math.abs(d) * 0.16); ctx.lineTo(d * 0.86, 2); } });
    const cap = () => { ctx.beginPath(); ctx.moveTo(-17, 2); ctx.bezierCurveTo(-16, -16, 16, -16, 17, 2); ctx.quadraticCurveTo(0, 4.6, -17, 2); ctx.closePath(); };
    mass(cap, '#f279b4', -17, -12, 34, 15, { lw: 1.8, s: 2.8, light: 'rgba(255,240,248,0.6)', shade: 'rgba(110,20,130,0.34)' });
    const sp = [[-8.6, -3.6, 2.4, 0.8], [0, -7.6, 2.8, 0.7], [8, -4, 2.1, 0.85], [13.2, -0.2, 1.2, 0.9], [-13.4, 0, 1.2, 0.9]]; ctx.save(); cap(); ctx.clip(); dots('rgba(130,20,90,0.36)', sp.map(([a, c, r, k]) => [a + 0.5, c + 0.7, r * 1.06, k])); dots('#fff4fa', sp); ctx.restore();
    ctx.restore();
  }
  // 월드 안내 글: 조명 위에 그려 어두운 방에서도 읽히고, 가까이 갔을 때만 떠오름. [jump]처럼 동작 이름을 쓰면 지금 정해진 키 모양
  const KEY2BTN = { jump: '점프', attack: '공격', dash: '대시', skill: '기술', shade: '그림자', heal: '회복', map: '지도' };
  // 기술 이야기를 하는 글은 그 기술을 얻은 뒤에만. 글에 need를 적으면 그것이 먼저
  const SIGN_NEED = [['dash', /\[dash\]|대시/], ['shade', /\[shade\]|그림자에서|달그림자|공중에서 뒤집기|그림자의 바람/], ['claw', /벽에 붙어서|벽 점프|벽을 뒤집기/], ['glide', /갓을 펴(?!지)|활공/], ['ember', /불씨 던지기|화로를|이 화로는/], ['vine', /\[skill\]|고리에서|날아가는 중에/]];
  const signNeed = t => t.need ??= (SIGN_NEED.find(([, re]) => re.test(t.str)) || [''])[0], signOn = t => !signNeed(t) || !!S[signNeed(t)];
  const signs = () => { const L = room.texts.filter(signOn); if (tip) L.push(tip); const l = PF.lesson; if (l) L.push(l); return L; };
  // 포인터 조준: 클릭하면 벨 쪽을 주인공 곁의 작은 잎으로 보여 줌
  let aimA = null;
  function drawAim() {
    if (mode !== 'play' || P.dead || transition || TOUCH || !mouseUser()) { aimA = null; return; }
    const m = mouseDir(P), face = m.dir === 'side' && P.wall ? -P.wall : m.face, to = m.dir === 'up' ? -Math.PI / 2 : m.dir === 'down' ? Math.PI / 2 : face > 0 ? 0 : Math.PI;
    aimA = aimA == null ? to : aimA + Math.atan2(Math.sin(to - aimA), Math.cos(to - aimA)) * Math.min(1, rdt * 26);
    ctx.save(); ctx.translate(cx(P) - cam.x, cy(P) - 2 - cam.y); ctx.rotate(aimA); ctx.translate(37, 0); ctx.globalAlpha = P.atkT > 0 ? 0.25 : 0.8;
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(2, -6.5, -5, -5); ctx.quadraticCurveTo(-1.5, 0, -5, 5); ctx.quadraticCurveTo(2, 6.5, 9, 0); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#d9f59a'; ctx.fill(); ctx.restore();
  }
  function drawSigns() {
    PF.big(true); for (const t of signs()) {
      const str0 = t.alt && !TOUCH && mouseUser() ? t.alt : t.str, str = TR(str0), parts = str.replace(/\[(jump|attack|dash|skill|shade|heal|map|journal|left|right|up|down)\](\s*)/g, (m, k, sp, i) => TOUCH && KEY2BTN[k] ? str.slice(i + m.length).toLowerCase().startsWith(TR(KEY2BTN[k]).toLowerCase()) ? '' : `[${KEY2BTN[k]}]${sp}` : `[${TOUCH && KEYSETS['기본'][k] ? keyName(KEYSETS['기본'][k][0]) : k === 'map' || k === 'journal' ? PF.sys(k) : lab(k)}]${sp}`).split(/(\[[^\]]+\])/).filter(s => s.trim());
      ctx.font = `16px ${FONT}`; let w = 0;
      const ms = parts.map(s => { const key = s[0] === '['; let m; if (key) { ctx.font = `bold 12px ${FONT}`; m = Math.max(24, ctx.measureText(s.slice(1, -1)).width + 14); } else { ctx.font = `16px ${FONT}`; m = ctx.measureText(s.trim()).width; } w += m + 7; return { s: key ? s.slice(1, -1) : s.trim(), key, m }; }); w -= 7;
      const wx = t.x * T + w / 2, wy = t.y * T + 10, d = Math.hypot(Math.max(0, Math.abs(cx(P) - wx) - w / 2), (cy(P) - wy) * 0.8);
      const over = (o, pad) => Math.abs(cx(o) - wx) < w / 2 + 20 + pad && Math.abs(cy(o) - 4 - wy) < 22 + o.h / 2;
      const show = t.top ? 1 : over(P, 14) ? 0.1 : enemies.some(e => over(e, 6)) ? 0.4 : 1;   // 싸움이나 이동을 가리지 않게 옅어짐
      t.a = lerp(t.a || 0, (t.top ? t.on : d < 230) && !P.dead && mode === 'play' && !(banner && (banner.top || t.lesson) && banner.t > 0.5) ? show : 0, rdt * (show < 1 ? 14 : 6)); if (t.a < 0.02) continue;
      const fit = Math.min(1, (VW - 48) / w);   // 글자를 키웠거나 긴 글이면 화면 너비에 맞춤
      let x = t.top ? (VW - w) / 2 : Math.max(24, Math.min(VW - w - 24, t.x * T - cam.x)); const y = (t.top ? 84 : Math.max(96, Math.min(VH - 60, wy - cam.y))) + (1 - t.a) * 6;
      ctx.save(); ctx.globalAlpha = t.a;
      ctx.save(); ctx.translate(x + w / 2, y - 1); ctx.scale(w / 2 + 46, 25); const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1); g.addColorStop(0, 'rgba(3,9,11,0.72)'); g.addColorStop(0.6, 'rgba(3,9,11,0.5)'); g.addColorStop(1, 'rgba(3,9,11,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
      if (fit < 1) { ctx.translate(24, y); ctx.scale(fit, fit); ctx.translate(-x, -y); }
      for (const p of ms) { if (p.key) keycap(x, y, p.s); else { ctx.font = `16px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.fillText(p.s, x, y + 5); } x += p.m + 7; }
      ctx.restore();
    }
    PF.big(false);
  }
  // 앞쪽 실루엣이 가리면 안 되는 것들
  function busyRects() {
    const out = [], add = (o, m = 14) => { if (o) out.push([o.x - m, o.y - m, o.w + m * 2, o.h + m * 2]); }; add(P, 30);
    for (const e of enemies) add(e); for (const o of bossList()) add(o, 40); for (const o of MB.busy()) add(o, 10); for (const o of projs) add(o, 20); for (const o of waves) add(o, 20); for (const o of embers) add(o); for (const o of benches) add(o, 34); for (const o of bouncers) add(o); for (const o of items) out.push([o.x - 10, o.y - 14, 36, 44]); for (const o of shardDrops) out.push([o.x - 6, o.y - 6, 18, 18]);
    for (const c of cols) out.push([c.x - c.w / 2 - 10, c.y - c.h, c.w + 20, c.h]); for (const j of jets) out.push([j.x * T - 4, (j.y - j.h) * T, 32, j.h * T + T]); for (const m of moons) out.push([m.x0 * T, m.y * T - 6, (m.x1 - m.x0 + 1) * T, 26]); for (const b of braz) out.push([b.x * T - 8, b.y * T - 30, 40, 56]);
    for (const h of hooksNow()) out.push([h.x * T - 10, h.y * T - 10, 44, 44]); for (const f of room.flips || []) out.push([f.x0 * T, f.y0 * T, (f.x1 - f.x0 + 1) * T, (f.y1 - f.y0 + 1) * T]); for (const t of room.texts) out.push([t.x * T - 10, t.y * T - 20, 300, 48]); for (const i of icicles) out.push([(i.x ?? 0) - 6, (i.y ?? 0) - 6, 36, 60]);
    if (S.lost && S.lost.room === room.id) out.push([S.lost.x - 14, S.lost.y - 14, 44, 50]); if (tide) out.push([0, tide.y - 60, room.w * T, 200]); return out;
  }
  function drawWorld(time) {
    window.ART.drawBackground(ctx, room.id, cam, time, VW, VH);
    WB.sky(time);
    ctx.save();
    const sk = shake * TUNE.shake * PF.shake; if (PF.shake < 1) { kick.x *= PF.shake; kick.y *= PF.shake; }
    const sx = sk > 0 ? (Math.random() - 0.5) * sk : 0, sy = sk > 0 ? (Math.random() - 0.5) * sk : 0;
    kick.x *= Math.exp(-rdt * 22); kick.y *= Math.exp(-rdt * 22);
    ctx.translate(Math.round((-cam.x + sx + kick.x) * RS) / RS, Math.round((-cam.y + sy + kick.y) * RS) / RS);
    drawTiles();
    drawHazards(time);
    drawSkillProps(time); drawHums(time);
    drawBell(time);
    WB.back(time);
    drawWind();
    for (const b of benches) drawRest(b, time); drawEcho(time);
    for (const b of bouncers) drawBouncer(b, time);
    for (const it of items) drawItem(it);
    ST.drawWorld(time);
    // 잃어버린 결정(잔흔)
    if (S.lost && S.lost.room === room.id) {
      const lx = S.lost.x + 8, ly = S.lost.y + 14 + Math.sin(time * 2) * 4;
      // 푸른 불씨로 남은 나: 갓 쓴 혼불
      ctx.save(); ctx.translate(lx, ly); halo(30, '#9fd8ff', 0.5); const w = Math.sin(time * 4);
      mass(poly([[-6, -2], [6, -2], [6.4, 6, 4 + w, 11], [2.4, 7], [0, 8, -1 - w, 13], [-2.6, 7], [-5.4, 9, -6, -2]]), '#cdebff', -6, -2, 12, 14, { lw: 1.3, s: 1.6, shade: 'rgba(40,60,190,0.3)' });
      ctx.save(); ctx.scale(0.68, 0.68); ctx.translate(0, 18); mass(heroCap(0), '#8fccfb', -15, -34, 29, 15, { lw: 2, s: 2.7, shade: 'rgba(40,40,170,0.36)' }); dots('#e6f6ff', [[-7, -27.5, 2.5, 0.82], [2.2, -30, 2.1, 0.74], [8.8, -24.6, 1.6, 1.05]]); ctx.restore();
      dots('#12284a', [[-1, 1.4, 1.1, 1.6], [3, 1.4, 1.05, 1.6]]); ctx.restore();
    }
    for (const s of shardDrops) { ctx.save(); ctx.translate(s.x + 3.5, s.y + 3); mass(poly([[0, -5.4], [3.9, -0.8], [0, 5.4], [-3.9, -0.8]]), '#ffd05e', -3.9, -5.4, 7.8, 10.8, { lw: 1.3, s: 1 }); strokes('rgba(255,252,225,0.95)', 0.9, () => { ctx.moveTo(-2.4, -0.9); ctx.lineTo(0, -3.8); }); ctx.restore(); }
    for (const e of enemies) shadow(cx(e), e.y + e.h, e.w * 0.5);
    if (boss && boss.state !== 'sleep' && dieA(boss) > 0.5) shadow(cx(boss), boss.y + boss.h, 38);
    if (warden && warden.state !== 'under' && dieA(warden) > 0.5) shadow(cx(warden), warden.y + warden.h, 30);
    if (crab && dieA(crab) > 0.5) shadow(cx(crab), crab.y + crab.h, 52);
    if (hart && !hartGone(hart) && dieA(hart) > 0.5) shadow(cx(hart), hart.y + hart.h, 36);
    if (owl && owl.y > 0 && owl.state !== 'sleep' && dieA(owl) > 0.5) shadow(cx(owl), owl.y + owl.h, 22);
    // 어두운 실루엣 지형 위에서도 보이도록 캐릭터에 지역색 역광(테두리 빛)
    for (const e of enemies) drawEnemyLit(e, time);
    drawStrands(time); if (surges.length && surges[0].kind === 'root') drawSurges(time);
    for (const [b, f] of [[boss, () => huge(boss, HUGE.boss, () => litSprite(cx(boss), boss.y + 10, 130, 12, () => drawBoss(time)))], [warden, () => drawWarden(time)], [owl, () => drawOwl(time)], [keeper, () => drawKeeper(time)], [crab, () => drawCrab(time)], [hart, () => drawHart(time)]]) { const a = dieA(b); if (b && a > 0) { ctx.save(); ctx.globalAlpha = a; squish = jelly(b, b.flash > 0, 2.6); f(); squish = 0; ctx.restore(); } }
    MB.draw(time);
    for (const q of projs) if (q.rock || q.kind === 'star' || !(q.delay > 0)) drawProj(q, time);
    for (const c of cols) if (c.t >= 0) drawColumn(c.kind, c.x, c.y, c.w, c.h, c.t - c.warn, c.live, c.t / c.warn, time);
    for (const w of waves) drawWave(w, time);
    for (const q of embers) { drawProj(q, time); ctx.save(); ctx.translate(cx(q), cy(q)); halo(26, '#ffab5a', 0.55); ctx.restore(); }
    if (surges.length && surges[0].kind === 'swamp') drawSurges(time);
    drawVine(time); drawPlayer(time); GR.drawWorld(time);
    drawWater(time); WB.front(time); drawLava(time); drawEvents(time); drawTwist(time); drawHaze(time); drawTide(time); drawKiln(time); drawVeil(time);
    if (tide && !P.dead) for (const q of embers) drawProj(q, time);
    if (P.inWater && heroNow) { ctx.save(); ctx.globalAlpha = 0.5; heroNow(); ctx.restore(); }
    for (const q of parts) { const k = Math.max(0, q.life / q.max), r = q.size * (0.35 + 0.3 * k), v = Math.min(1.2, Math.hypot(q.vx, q.vy) / 220); ctx.globalAlpha = k; ctx.fillStyle = q.color; ctx.beginPath(); ctx.ellipse(q.x, q.y, r * (1 + v), r, Math.atan2(q.vy, q.vx), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    drawImpacts();
    // 휴식처 안내
    const nb = mode === 'play' && !P.dead && nearBench();
    ctx.restore();
    // 조명: 어둠을 깔고 빛나는 것들 주변만 걷어냄
    const L = art.lights.slice();
    if (!P.dead) L.push({ x: cx(P), y: cy(P) - 4, r: 210, i: 0.95, c: '#fff3d6' });
    for (const b of benches) L.push({ x: b.x + b.w / 2 + 6, y: b.y - 22, r: 180, i: 0.9, c: '#ffdca0' });
    { const e = echoSpot(); if (e) L.push({ x: e.x, y: e.y - 34, r: 170, i: 0.9, c: '#b4ccff' }); }
    for (const it of items) L.push({ x: it.x + 8, y: it.y + 10, r: 120, i: 0.8, c: '#fff3b0' });
    for (const b of bouncers) L.push({ x: b.x + 10, y: b.y + 8, r: 70, i: 0.6, c: '#ff8ad8' });
    for (const q of projs) if (q.rock || q.kind === 'star' || !(q.delay > 0)) L.push({ x: q.x + q.w / 2, y: q.y + q.h / 2, r: 60, i: 0.6, c: q.color });
    for (const w of waves) L.push({ x: w.x + w.w / 2, y: w.y + w.h * 0.5, r: 40 + w.h * 0.7, i: 0.6, c: w.color || '#ff8a7a' });
    for (const s of shardDrops) L.push({ x: s.x + 3, y: s.y + 3, r: 26, i: 0.5, c: '#ffe28a' });
    // 몬스터마다 색 없는 옅은 빛: 어두운 곳에서도 생김새가 읽히게 (물속 장어는 제외)
    for (const e of enemies) if (!(e.type === 'E' && e.st === 'under')) L.push({ x: cx(e), y: cy(e) - 4, r: 58, i: 0.5 });
    for (const e of enemies) if (e.type === 'S' || e.type === 'L') L.push({ x: cx(e), y: cy(e), r: 50, i: 0.4, c: e.type === 'S' ? '#c8f06a' : '#ff6a8a' });
    for (const e of enemies) if (e.type === 'J') L.push({ x: cx(e), y: cy(e), r: 80 + Math.sin(e.t * 2.6) * 10, i: 0.55, c: '#d8ff9a' }); else if (e.type === 'E' && e.st !== 'under') L.push({ x: cx(e), y: cy(e), r: 45, i: 0.35, c: '#d8ff7a' });
    for (const r of water.runs) if (r.x1 - r.x0 >= 2) L.push({ x: (r.x0 + r.x1 + 1) / 2 * T, y: r.y * T + 6, r: Math.min(160, (r.x1 - r.x0 + 1) * T * 0.6), i: 0.3, c: '#7fe8c8' });
    if (S.lost && S.lost.room === room.id) L.push({ x: S.lost.x + 8, y: S.lost.y + 14, r: 130, i: 0.85, c: '#9fd8ff' });
    if (boss) L.push({ x: cx(boss), y: boss.y + 30, r: 170, i: 0.55, c: '#ff8a7a' });
    if (warden && warden.state !== 'under') L.push({ x: cx(warden), y: warden.y + 16, r: 150, i: 0.5, c: '#c9a5ff' });
    if (keeper) { const lp = keeperLure(keeper, uiT); L.push({ x: lp.x, y: lp.y, r: keeper.state === 'under' ? 90 : 170, i: keeper.state === 'tele_bubbles' ? 0.85 : 0.6, c: isHot(keeper) ? '#ff8a5a' : '#ffe08a' }); }
    if (P.healT > 0 && has('8')) L.push({ x: cx(P), y: cy(P), r: 140, i: 0.6, c: '#bff5d0' });
    if (owl && owl.y > -owl.h) L.push({ x: cx(owl), y: owl.y + 14, r: 150, i: 0.55, c: isHot(owl) ? '#ff8a5a' : '#ffcf7a' });
    if (crab) L.push({ x: cx(crab), y: crab.y + 6, r: 190, i: crab.state === 'sleep' ? 0.35 : 0.6, c: isHot(crab) ? '#ffc24a' : '#ff9a5a' });
    if (hart && !hartGone(hart)) L.push({ x: cx(hart), y: hart.y - 20, r: 210, i: hart.state === 'sleep' ? 0.4 : 0.65, c: isHot(hart) ? '#ff9ac8' : '#dfe6ff' });
    for (const e of enemies) if (e.type === 'A' || e.type === 'T' || e.type === 'i') L.push({ x: cx(e), y: cy(e), r: e.st === 'fuse' ? 110 : 60, i: 0.45, c: e.type === 'i' ? '#ffe9a8' : '#ff9a4a' });
    for (const r of lava) L.push({ x: (r.x0 + r.x1 + 1) / 2 * T, y: r.y * T, r: Math.min(230, 60 + (r.x1 - r.x0 + 1) * T * 0.55), i: 0.55, c: '#ff8a3c' });
    for (const j of jets) { const t = cyc(j); if (t < j.on) L.push({ x: j.x * T + 12, y: (j.y - j.h / 2) * T, r: 50 + j.h * T * 0.8, i: 0.6, c: '#ffa04a' }); }
    for (const m of moons) if (cyc(m) < m.on) L.push({ x: (m.x0 + m.x1 + 1) / 2 * T, y: m.y * T + 4, r: 74, i: 0.4, c: '#dfe6ff' });
    for (const c of cols) if (c.t > c.warn) L.push({ x: c.x, y: c.y - c.h * 0.4, r: 60 + c.h * 0.5, i: 0.5, c: c.kind === 'fire' ? '#ffa04a' : '#dfe6ff' });
    for (const q of embers) L.push({ x: cx(q), y: cy(q), r: 110, i: 0.8, c: '#ffab5a' });
    for (const b of braz) if (b.lit > 0) L.push({ x: b.x * T + 12, y: b.y * T, r: 170, i: 0.8, c: '#ffb35a' });
    for (const b of burns) if (b.t > 0) L.push({ x: b.x * T + 12, y: b.y * T + 12, r: 90, i: 0.5, c: '#ff9a4a' });
    for (const h of hooksNow()) L.push({ x: h.x * T + 12, y: h.y * T + 12, r: 80, i: 0.55, c: '#ffe9a0' });
    humLights(L);
    for (const f of room.flips || []) if (f.s === phase) L.push({ x: (f.x0 + f.x1 + 1) / 2 * T, y: Math.min(f.y1 * T, Math.max(f.y0 * T, cy(P))), r: 84, i: 0.45, c: f.s ? MOON : SUN });
    if (tide) for (let x = 90; x < room.w * T; x += 150) L.push({ x, y: Math.min(tide.y, 20 * T) - 8, r: 170, i: 0.6, c: TIDE_LOOK[tide.kind].col });
    if (twist) for (const y of [9, 13, 18]) L.push({ x: BELL_X, y: y * T, r: 190, i: 0.6, c: '#ffe9b0' });
    for (const w of surges) if (w.t > 0) for (const y of [30, 100]) L.push({ x: w.x, y: w.fy - y, r: 170, i: 0.7, c: w.kind === 'swamp' ? '#8fe8c4' : '#ff9fb0' });
    if (haze) for (let y = 4; y < 21; y += 5) L.push({ x: haze.x, y: y * T, r: 150, i: 0.8, c: '#fff0b0' });
    if (bell) L.push({ x: BELL_X, y: BEAM_Y + 40, r: 120 + 60 * bell.swing, i: 0.45 + 0.4 * bell.swing, c: '#ffd59a' });
    ST.lights(L); WB.lights(L); MB.lights(L);
    window.ART.lighting(ctx, art, L, cam, VW, VH);
    window.ART.post(ctx, art, VW, VH); WB.tone(); window.ART.drawFront(ctx, art, cam, time, busyRects());
    if (flipFx > 0) { ctx.save(); const c = phase ? MOON : SUN, r = (1 - flipFx) * 900, x = cx(P) - cam.x, y = cy(P) - cam.y; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(c, 0.5 * flipFx); ctx.lineWidth = 26 * flipFx; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore(); }   // 뒤집힐 때 번지는 고리
    drawEclipse(time); drawAim(time);
    if (echo) { const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VW * 0.62); g.addColorStop(0, 'rgba(120,150,255,0)'); g.addColorStop(1, 'rgba(120,150,255,0.3)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }   // 기억 속: 푸른 가장자리
    drawSigns();
    const ne = mode === 'play' && !P.dead && !transition && nearEcho();
    if (ne) {
      const L = BIG[ne.kind] || [], ex = Math.max(120, Math.min(TOUCH ? 730 : VW - 120, ne.x - cam.x)), ey = Math.min(TOUCH ? 318 : VH, ne.y - 104 - cam.y);   // 휴대폰: 방향·동작 단추에 가리지 않게
      hints([[TOUCH ? '↑' : lab('up'), `${RAGE[ne.kind].name}, 다시 겨루기`]], Math.max(130, ex), ey - 22, '#cfdcff');
      ctx.font = `13px ${FONT}`; const ws = L.map(m => ctx.measureText(m.name).width + 18), tw = ws.reduce((a, b) => a + b, 0) + (L.length - 1) * 14; let x = Math.max(24, ex - tw / 2);
      L.forEach((m, i) => { const on = (S.perfect || {})[m.id]; ell(x + 5, ey + 3, 4.4, 4.4)(); if (on) { ctx.fillStyle = UI.gold; ctx.fill(); } else { ctx.strokeStyle = 'rgba(236,228,204,0.6)'; ctx.lineWidth = 1.4; ctx.stroke(); } ctx.font = `13px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = on ? UI.gold : 'rgba(236,228,204,0.8)'; ctx.fillText(m.name, x + 15, ey + 7.5); x += ws[i] + 14; });
    }
    if (nb) {
      PF.big(true); hints([[TOUCH ? '↑' : lab('up'), '쉬기']], nb.x + nb.w / 2 - cam.x, nb.y - 56 - cam.y, '#ffdca0'); PF.big(false);
    }
    if (hurtFlash > 0) {
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VW * 0.65);
      g.addColorStop(0, 'rgba(160,0,20,0)'); g.addColorStop(1, `rgba(160,0,20,${hurtFlash * 1.4 * PF.flash})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (P.hazardT > 0) { ctx.fillStyle = `rgba(0,0,0,${0.85 - Math.abs(P.hazardT - 0.27) * 3})`; ctx.fillRect(0, 0, VW, VH); }
  }
  // ───────────── UI: "균사 실" 디자인 언어 ─────────────
  // 모든 UI를 한 재료로 그린다 — 빛나는 균사 실(가는 곡선)과 실에 맺힌 포자 매듭(작은 원).
  // 색: 뼈빛(글자) · 밤물(바탕) · 이끼빛(생명/게이지) · 포자금(강조/선택) · 불씨(피해/보스)
  const UI = { bone: '#ece4cc', lichen: '#8fe0c0', gold: '#f2c35b', ember: '#ff7b6b', mist: '#9fd8ff' };
  const hexA = window.ART.hexA;
  let uiT = 0;
  function knot(x, y, r, color, glow) {
    if (glow) { ctx.fillStyle = hexA(color, 0.22); ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // 물결치는 실 한 가닥
  function thread(x0, y, x1, amp, color, width, phase = 0) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y);
    const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 46));
    for (let i = 1; i <= n; i++) {
      const xa = x0 + (i - 0.5) / n * (x1 - x0), xb = x0 + i / n * (x1 - x0);
      ctx.quadraticCurveTo(xa, y + (i % 2 ? -amp : amp) * Math.cos(phase + i), xb, y);
    }
    ctx.stroke();
  }
  // 가운데 매듭이 달린 장식 실 (제목 밑줄)
  function flourish(cxp, y, half, color) {
    thread(cxp - half, y, cxp - 10, 2.5, hexA(color, 0.55), 1.5);
    thread(cxp + 10, y, cxp + half, 2.5, hexA(color, 0.55), 1.5);
    knot(cxp - half, y, 2, hexA(color, 0.7)); knot(cxp + half, y, 2, hexA(color, 0.7));
    knot(cxp, y, 4, UI.gold, true);
  }
  function panel(x, y, w, h) {
    ctx.drawImage(window.ART.panelArt(w, h, RS), x - 12, y - 12, w + 24, h + 24);
  }
  function selRow(x, y, w, h) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(242,195,91,0.24)'); g.addColorStop(1, 'rgba(242,195,91,0)');
    ctx.fillStyle = g; roundRect(x, y, w, h, 9); ctx.fill();
    knot(x + 14, y + h / 2, 4 + Math.sin(uiT * 5) * 0.7, UI.gold, true);
  }
  // 키 모양 안내: [Z] 점프
  function keycap(x, y, label) {
    ctx.font = `bold 12px ${FONT}`;
    const w = Math.max(24, ctx.measureText(label).width + 14); if (PF.drawCap(ctx, x, y, label, w)) return w;
    ctx.fillStyle = 'rgba(236,228,204,0.1)'; roundRect(x, y - 12, w, 22, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(236,228,204,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = UI.bone; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + 3.5);
    return w;
  }
  function hints(list, cxp, y, color = 'rgba(236,228,204,0.72)') {
    const parts = list.map(([k, l]) => { ctx.font = `bold 12px ${FONT}`; const kw = Math.max(24, ctx.measureText(k).width + 14); ctx.font = `13px ${FONT}`; return { k, l, kw, lw: ctx.measureText(l).width }; });
    const total = parts.reduce((s, p) => s + p.kw + 6 + p.lw, 0) + (parts.length - 1) * 18;
    let x = cxp - total / 2;
    for (const p of parts) {
      keycap(x, y, p.k); x += p.kw + 6;
      ctx.font = `13px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.fillText(p.l, x, y + 4); x += p.lw + 18;
    }
  }
  function activeBoss() {
    const L = [[boss, '균사 군주'], [warden, '광맥 수호자'], [owl, '종지기 올빼미'], [keeper, '늪의 등롱지기'], [crab, '화로지기'], [hart, '월식의 흰 사슴'], ...MB.list().map(b => [b, MB.name()])];
    for (const [b, name] of L) if (b && b.state !== 'sleep' && b.state !== 'dead' && b.hp > 0) {
      const u = b.state === 'wake' && b.come ? (b.t - 0.02) / 0.6 : b.state === 'wake' ? 1 : 0;   // 등장 끝 무렵에 실이 차오름
      if (u < 1) return { b, name: echo ? name + '의 기억' : name, fill: 1 - Math.max(0, u) ** 2 };
    }
    return null;
  }
  // HUD: 왼쪽 위 "포자 덩굴" — 꽃봉오리(회복 게이지 6장 꽃잎) + 실에 매달린 씨앗 꼬투리(체력)
  let hudHp = -1, barA = 0; const hudLoss = [];
  // 쓰러졌을 때: 화면이 주인공 쪽으로 어두워지고, 무슨 일이 있었는지 알려줌
  // 늪물: 반투명 청록 물 + 수면 아래 빛 띠 + 출렁이는 수면 선
  function drawWater(time) {
    if (!water.tiles.length) return;
    ctx.save();
    ctx.fillStyle = 'rgba(16,58,56,0.58)';
    for (const [x, y] of water.tiles) { const l = tileAt(x - 1, y) === '#' ? 4 : 0, r = tileAt(x + 1, y) === '#' ? 4 : 0, d = tileAt(x, y + 1) === '#' ? 2 : 0; ctx.fillRect(x * T - l, y * T, T + l + r, T + d); }
    for (const r of water.runs) {
      const x0 = r.x0 * T - (tileAt(r.x0 - 1, r.y) === '#' ? 4 : 0), x1 = (r.x1 + 1) * T + (tileAt(r.x1 + 1, r.y) === '#' ? 4 : 0), sy = r.y * T + 3;
      const g = ctx.createLinearGradient(0, sy - 3, 0, sy + 22);
      g.addColorStop(0, 'rgba(150,255,220,0.26)'); g.addColorStop(1, 'rgba(150,255,220,0)');
      ctx.fillStyle = g; ctx.fillRect(x0, sy - 2, x1 - x0, 24);
      ctx.beginPath();
      for (let px = x0; px <= x1; px += 4) { const yy = sy + Math.sin(px * 0.07 + time * 2.2) * 1.3 + Math.sin(px * 0.023 - time * 1.3) * 1.1; px === x0 ? ctx.moveTo(px, yy) : ctx.lineTo(px, yy); }
      ctx.strokeStyle = 'rgba(190,255,230,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
      // 수면 반짝임
      ctx.fillStyle = 'rgba(230,255,240,0.7)';
      for (let i = 0; i < (r.x1 - r.x0 + 1); i += 2) { const k = (time * 0.5 + i * 0.37 + r.y) % 1; if (k < 0.25) ctx.fillRect(x0 + i * T + ((i * 7) % T), sy - 1 + Math.sin(time + i), 2, 1); }
    }
    ctx.restore();
  }
  // 타격 섬광: 길쭉한 별(타격 방향) + 퍼지는 고리 + 칼자국 선. 멈춤 동안에도 진행돼 '꽂히는' 느낌
  function drawImpacts() {
    if (!impacts.length) return;
    ctx.save(); ctx.globalAlpha = PF.flash; ctx.globalCompositeOperation = 'lighter';
    for (const m of impacts) {
      m.t += rdt;
      const k = Math.min(1, m.t / m.max), a = 1 - k, S = m.big ? 1.6 : 1;
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ang + m.tw);
      // 칼자국: 타격 방향을 가로지르는 가는 선
      ctx.strokeStyle = `rgba(255,250,230,${a})`; ctx.lineWidth = (m.big ? 4 : 2.5) * a + 0.5; ctx.lineCap = 'round';
      const L = (24 + 30 * Math.min(1, k * 4)) * S;
      ctx.beginPath(); ctx.moveTo(-L * 0.6, -L * 0.25); ctx.lineTo(L * 0.6, L * 0.25); ctx.stroke();
      // 별: 앞뒤로 길고 위아래로 짧은 네 갈래
      const r = (k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75) * 22 * S;
      ctx.fillStyle = `rgba(255,236,170,${0.9 * a})`;
      ctx.beginPath(); ctx.moveTo(r * 1.6, 0); ctx.lineTo(r * 0.16, r * 0.16); ctx.lineTo(0, r * 0.55); ctx.lineTo(-r * 0.16, r * 0.16);
      ctx.lineTo(-r * 0.9, 0); ctx.lineTo(-r * 0.16, -r * 0.16); ctx.lineTo(0, -r * 0.55); ctx.lineTo(r * 0.16, -r * 0.16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, 7); ctx.fill();
      // 고리
      ctx.strokeStyle = m.big ? `rgba(255,200,150,${0.8 * a})` : `rgba(255,240,200,${0.6 * a})`; ctx.lineWidth = 2 * a + 0.5;
      ctx.beginPath(); ctx.arc(0, 0, (6 + k * 26) * S, 0, 7); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    for (let i = impacts.length - 1; i >= 0; i--) if (impacts[i].t >= impacts[i].max) impacts.splice(i, 1);
  }
  function drawDeath() {
    const t = Math.min(1, 1 - deathT / 1.5), e = t * t * (3 - 2 * t);
    const px = cx(P) - cam.x, py = cy(P) - cam.y;
    const g = ctx.createRadialGradient(px, py, 20, px, py, VW * (1.1 - 0.7 * e));
    g.addColorStop(0, `rgba(4,8,10,${0.25 * e})`); g.addColorStop(1, `rgba(4,8,10,${0.92 * e})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const a = Math.max(0, Math.min(1, (t - 0.15) / 0.35));
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 10 * RS;
    ctx.fillStyle = UI.bone; ctx.font = `44px ${DISPLAY}`; ctx.fillText('쓰러졌다', VW / 2, VH / 2 - 6);
    flourish(VW / 2, VH / 2 + 14, 150, UI.gold);
    ctx.font = `15px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.85)';
    const sub = S.lost && S.lost.room === room.id ? `포자 결정 ${S.lost.amount}개를 이곳에 떨어뜨렸다 · 돌아와서 되찾자` : '마지막 휴식처에서 다시 깨어난다';
    ctx.fillText(sub, VW / 2, VH / 2 + 44);
    ctx.restore();
  }
  // 완벽 회피: 머리 위 글자와, 봉오리 게이지로 날아가는 꽃잎 빛
  function drawCheer() {
    const c = cheer; if (!c) return; c.t += rdt; if (c.t > 2.1) { cheer = null; return; }
    const pop = Math.min(1, c.t / 0.16), a = Math.min(1, (2.1 - c.t) / 0.4), big = 1 + 0.35 * (1 - pop), x = Math.max(150, Math.min(VW - 150, cx(P) - cam.x)), py0 = P.y - cam.y, y = (py0 < 210 ? py0 + 78 : Math.min(VH - 170, py0 - 74)) - 14 * Math.min(1, c.t / 0.5);
    for (let i = 0; i < 9; i++) { const f = (c.t - 0.12 - i * 0.05) / 0.62; if (f <= 0 || f >= 1) continue; const e = f * f * (3 - 2 * f), sx = c.x - cam.x, sy = c.y - cam.y + 10, px = lerp(sx, 46, e) + Math.sin(f * Math.PI) * (i - 4) * 14, py = Math.max(14, lerp(sy, 46, e) - Math.sin(f * Math.PI) * (40 + i * 6));
      ctx.save(); ctx.translate(px, py); halo(16, '#ffe28a', 0.6); ctx.rotate(f * 5 + i); mass(ell(0, 0, 6, 3.4), '#ffd86a', -6, -4, 12, 8, { lw: 1.3, s: 1 }); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    ctx.save(); ctx.scale(big, big); ctx.font = `bold 17px ${FONT}`; ctx.lineWidth = 4.5; ctx.strokeText('완벽 회피!', 0, 0); ctx.fillStyle = '#ffe28a'; ctx.fillText('완벽 회피!', 0, 0); ctx.restore();
    ctx.font = `12px ${FONT}`; ctx.lineWidth = 3.5; ctx.strokeText(c.sub, 0, 17); ctx.fillStyle = UI.bone; ctx.fillText(c.sub, 0, 17); ctx.restore();
  }
  function drawHUD() {
    const t = uiT;
    if (hudHp < 0 || P.hp > hudHp) hudHp = P.hp;
    if (P.hp < hudHp) { for (let i = P.hp; i < hudHp; i++) hudLoss.push({ i, t: 0.6 }); hudHp = P.hp; }
    const bars = comeBars(); ctx.save(); ctx.translate(0, -120 * bars);
    const shade = ctx.createRadialGradient(70, 44, 10, 70, 44, 230);
    shade.addColorStop(0, 'rgba(3,9,11,0.5)'); shade.addColorStop(1, 'rgba(3,9,11,0)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 300, 274);
    // 꽃봉오리 게이지
    const bx = 46, by = 46, petals = 6, per = GAUGE_MAX / petals;
    ctx.save(); ctx.translate(bx, by); { const ps = 1 + Math.min(0.7, budPulse) * 0.22; ctx.scale(ps, ps); }
    for (let i = 0; i < petals; i++) {
      const f = Math.max(0, Math.min(1, (P.gauge - i * per) / per));
      ctx.save(); ctx.rotate(-Math.PI / 2 + i / petals * Math.PI * 2);
      ctx.beginPath(); ctx.ellipse(15, 0, 12, 7.5, 0, 0, 7);
      ctx.fillStyle = 'rgba(8,16,18,0.85)'; ctx.fill();
      ctx.strokeStyle = 'rgba(236,228,204,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      if (f > 0) {
        ctx.globalAlpha = 0.35 + 0.65 * f;
        ctx.beginPath(); ctx.ellipse(15, 0, 12 * (0.45 + 0.55 * f), 7.5 * (0.45 + 0.55 * f), 0, 0, 7);
        ctx.fillStyle = f >= 1 ? UI.lichen : '#5aa58c'; ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    const ready = P.gauge >= HEAL_COST;
    budPulse = Math.max(0, budPulse - rdt);
    if (budPulse > 0.3) { ctx.strokeStyle = hexA(UI.gold, (budPulse - 0.3) * 2); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10 + (0.7 - budPulse) * 40, 0, 7); ctx.stroke(); }
    if (ready) knot(0, 0, 7 + Math.sin(t * 4) * 1 + budPulse * 4, UI.gold, true);
    else { ctx.fillStyle = '#1a2a2a'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(236,228,204,0.4)'; ctx.stroke(); }
    ctx.restore();
    // 덩굴 실과 꼬투리
    const x0 = bx + 26, ty = 30, gap = 27, x1 = x0 + S.maxHp * gap + 10;
    thread(x0, ty, x1, 2.2, 'rgba(236,228,204,0.55)', 1.6, t * 0.8);
    knot(x1, ty, 2.2, 'rgba(236,228,204,0.7)');
    const low = P.hp <= 1 && !P.dead;
    for (let i = 0; i < S.maxHp; i++) {
      const px = x0 + 16 + i * gap, full = i < P.hp;
      ctx.save(); ctx.translate(px, ty); ctx.rotate(Math.sin(t * 1.6 + i * 0.9) * 0.07);
      ctx.strokeStyle = 'rgba(236,228,204,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(10, 11, 9, 25, 0, 26); ctx.bezierCurveTo(-9, 25, -10, 11, 0, 5);
      if (full) {
        const g = ctx.createLinearGradient(0, 5, 0, 26); g.addColorStop(0, '#fff8e4'); g.addColorStop(1, '#cfc4a2');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = low ? hexA(UI.ember, 0.6 + 0.4 * Math.sin(t * 8)) : 'rgba(60,50,30,0.5)'; ctx.lineWidth = low ? 2 : 1; ctx.stroke();
        ctx.fillStyle = hexA(UI.lichen, 0.9); ctx.beginPath(); ctx.ellipse(-2.5, 13, 2, 3.5, 0.3, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(5,12,14,0.6)'; ctx.fill(); ctx.strokeStyle = 'rgba(236,228,204,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();
    }
    for (let k = hudLoss.length - 1; k >= 0; k--) {
      const L = hudLoss[k]; L.t -= 1 / 60; if (L.t <= 0) { hudLoss.splice(k, 1); continue; }
      const px = x0 + 16 + L.i * gap, a = L.t / 0.6;
      ctx.fillStyle = hexA(UI.ember, 0.5 * a); ctx.beginPath(); ctx.arc(px, ty + 16, 10 + (1 - a) * 16, 0, 7); ctx.fill();
    }
    // 얻은 기술: 그림과 키. 다시 쓸 때까지 어둡게 차오름
    Object.keys(SKILLS).filter(k => S[k]).forEach((k, i) => {
      const q = SKILLS[k], x = 40 + i * 44, y = 112, cd = k === 'ember' ? P.skillCd / q.cd : k === 'shade' && !room.flips ? P.shadeCd / q.cd : 0, act = k === 'vine' ? !!ringTarget() : k === 'glide' ? P.gliding : false;
      ctx.save(); ctx.translate(x, y); if (act) halo(26, q.col, 0.7); ell(0, 0, 14, 14)(); ctx.fillStyle = 'rgba(8,16,18,0.72)'; ctx.fill(); ctx.strokeStyle = act ? q.col : 'rgba(236,228,204,0.4)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = cd > 0 ? 0.4 : 1; ctx.save(); ctx.scale(0.92, 0.92); skillGlyph(k, t); ctx.restore(); ctx.globalAlpha = 1;
      if (cd > 0) { ctx.strokeStyle = q.col; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + (1 - Math.min(1, cd)) * Math.PI * 2); ctx.stroke(); }
      if (!TOUCH) { ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(236,228,204,0.78)'; ctx.fillText(lab(q.act), 0, 27); } ctx.restore();
    });
    // 결정
    const sx = x0 + 10, sy = ty + 48;
    ctx.save(); ctx.translate(sx, sy - 5); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = hexA(UI.gold, 0.25); ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = UI.gold; ctx.fillRect(-5, -5, 10, 10); ctx.fillStyle = '#fff4cc'; ctx.fillRect(-5, -5, 4, 4);
    ctx.restore();
    ctx.font = `bold 18px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.fillText(String(S.shards), sx + 14, sy + 1);
    if (S.lost) {
      ctx.font = `13px ${FONT}`; ctx.fillStyle = UI.mist;
      ctx.fillText(`잃어버린 결정 ${S.lost.amount}개는 ${WD.rooms[S.lost.room].name}에`, sx + 24 + ctx.measureText(String(S.shards)).width + 12, sy);
    }
    ctx.restore();
    if (bars > 0) { ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, VW, 36 * bars); ctx.fillRect(0, VH - 36 * bars, VW, 36 * bars + 1); }
    // 보스 체력: 아래쪽 한 가닥 실
    const AB = activeBoss();
    barA = AB ? Math.max(0, Math.min(1, barA + (ST.caps.length ? -rdt * 6 : rdt * 2.5))) : 0;   // 보스의 말이 떠 있는 동안에는 막대를 감춰 겹치지 않게
    if (AB && barA > 0) {
      ctx.save(); ctx.globalAlpha = barA;
      const w = 460, x = VW / 2 - w / 2, y = VH - 22, f = Math.max(0, AB.b.hp) / AB.b.maxHp * AB.fill;
      const sh = ctx.createLinearGradient(0, VH - 90, 0, VH); sh.addColorStop(0, 'rgba(3,6,8,0)'); sh.addColorStop(1, 'rgba(3,6,8,0.82)');
      ctx.fillStyle = sh; ctx.fillRect(0, VH - 90, VW, 90);
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 8 * RS; ctx.font = `20px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.fillStyle = UI.bone; ctx.fillText(AB.name, VW / 2, y - 11); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(236,228,204,0.25)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
      const mad = isHot(AB.b) && AB.b.rageKind, bc = mad ? RAGE[AB.b.rageKind].col : UI.ember, pop = mad && AB.b.rage > 0 ? AB.b.rage / (RAGE_T - RAGE_POP) : 0;
      ctx.shadowColor = bc; ctx.shadowBlur = (mad ? 16 + 14 * pop : 10) * RS; ctx.strokeStyle = bc; ctx.lineWidth = 4 + 4 * pop; ctx.beginPath(); ctx.moveTo(x, y);
      if (mad) { const x1 = x + w * f; for (let px = x; px < x1; px += 5) ctx.lineTo(px, y + Math.sin(px * 0.16 + uiT * 9) * (0.9 + 3 * pop) * Math.min(1, (x1 - px) / 20)); ctx.lineTo(x1, y); } else ctx.lineTo(x + w * f, y); ctx.stroke();
      ctx.shadowBlur = 0;
      knot(x - 8, y, 3, UI.bone); knot(x + w + 8, y, 3, UI.bone); knot(x + w / 2, y + 8, 2, 'rgba(236,228,204,0.6)'); ctx.restore();
    }
    if (banner) {
      const a = Math.max(0, Math.min(1, (banner.max - banner.t) * 2.5, banner.t * 1.5));
      ctx.globalAlpha = a; ctx.textAlign = 'center';
      if (!banner.y) banner.y = banner.top ? (Math.abs(P.y - cam.y - 220) < 120 ? 104 : 240) : P.y - cam.y < 190 ? 330 : 104;   // 위쪽으로 들어오면 주인공을 가리지 않게 아래에
      const by = banner.y + (banner.card ? 14 : 0), bandH = banner.card ? 150 : banner.sub ? 110 : 84;
      // 가로로 납작한 타원형 어둠 (가운데 진하고 가장자리로 사라짐)
      const cyb = by - 14 + bandH / 2 - 20, gb = ctx.createRadialGradient(0, 0, 4, 0, 0, 1);
      gb.addColorStop(0, 'rgba(3,8,10,0.6)'); gb.addColorStop(1, 'rgba(3,8,10,0)');
      ctx.save(); ctx.translate(VW / 2, cyb); ctx.scale(340, bandH * 0.75); ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 16 * RS;
      ctx.font = `${banner.card ? 66 : 48}px ${DISPLAY}`; ctx.fillStyle = UI.bone;
      if (banner.card) {   // 보스 이름 카드: 글자가 하나씩 내려꽂힘
        const wide = ctx.measureText(banner.text).width + 5 * [...TR(banner.text)].length; if (wide > 620) ctx.font = `${Math.floor(66 * 620 / wide)}px ${DISPLAY}`;   // 긴 이름은 왼쪽 위 체력·결정과 겹치지 않게 줄임
        const e = banner.max - banner.t, chars = [...TR(banner.text)], gap = 5, W = chars.map(c => ctx.measureText(c).width + gap); let x = VW / 2 - (W.reduce((a, v) => a + v, 0) - gap) / 2;
        ctx.textAlign = 'left'; chars.forEach((c, i) => { const u = Math.max(0, Math.min(1, (e - i * Math.min(0.05, 0.5 / chars.length)) / 0.18)); ctx.globalAlpha = a * u; ctx.shadowColor = u < 1 ? banner.card : 'rgba(0,0,0,0.85)'; ctx.fillText(c, x, by - 22 * (1 - u) ** 2); x += W[i]; }); ctx.globalAlpha = a; ctx.textAlign = 'center';
      } else ctx.fillText(banner.text, VW / 2, by);
      if (banner.top) { ctx.font = `20px ${DISPLAY}`; ctx.fillStyle = banner.card || UI.gold; ctx.fillText(banner.top, VW / 2, by - 66); ctx.font = `66px ${DISPLAY}`; }
      ctx.shadowBlur = 0;
      const half = Math.min(260, ctx.measureText(banner.text).width / 2 + 50) * Math.min(1, (banner.max - banner.t) * 1.6);
      flourish(VW / 2, by + 18, Math.max(12, half), banner.card || UI.bone);
      if (banner.sub) { PF.big(true); ctx.font = `16px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.8)'; ctx.fillText(banner.sub, VW / 2, by + 46, VW - 60); PF.big(false); }
      ctx.globalAlpha = 1;
    }
    if (popup) {
      ctx.globalAlpha = Math.min(1, popup.t * 2); PF.big(true);
      ctx.font = `15px ${FONT}`; const w = Math.min(VW - 40, Math.max(540, ctx.measureText(popup.sub).width + 60)), h = 92, x = VW / 2 - w / 2, y = VH - 168 + Math.max(0, ((popup.t % 100) > 2.9 && popup.t <= 3.2 ? popup.t - 2.9 : 0) * 60);
      panel(x, y, w, h);
      ctx.textAlign = 'center'; ctx.fillStyle = UI.gold; ctx.font = `28px ${DISPLAY}`; ctx.fillText(popup.text, VW / 2, y + 42, w - 40);
      ctx.fillStyle = 'rgba(236,228,204,0.85)'; ctx.font = `15px ${FONT}`; ctx.fillText(popup.sub, VW / 2, y + 70, w - 40); PF.big(false);
      ctx.globalAlpha = 1;
    }
  }
  // ───────────── 지도: 방 안 지형 + 연결 통로 + 미탐험 출구 + 확대/이동 ─────────────
  const REGION = { forest: '안개 숲', fungus: '균사 동굴', dusk: '노을 골짜기', stone: '돌 굴뚝', grove: '이끼 정원', royal: '균사 왕궁', mine: '옛 광산', crystal: '수정 동굴', sky: '바람 고원', fen: '반딧불 늪', ember: '잿불 심층', frost: '서리별 정원', echo: '메아리 뿌리굴', nest: '달 없는 둥지' };
  for (const k in WD.themes) REGION[k] = WD.themes[k].region;
  const mapView = { st: 0, open: false, x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tz: 1 };
  const MAPV = { x: 44, y: 100, w: VW - 88, h: VH - 178 };
  const roomThumb = {}, doorCache = {};
  function mapBounds(stage = mapView.st) {
    const vis = Object.keys(WD.mapLayout).filter(id => (S.visited[id] || (room && id === room.id)) && (!stage || stageOf(id) === stage));
    const L = vis.map(id => WD.mapLayout[id]);
    return { minX: Math.min(...L.map(m => m.x)), maxX: Math.max(...L.map(m => m.x + m.w)), minY: Math.min(...L.map(m => m.y)), maxY: Math.max(...L.map(m => m.y + m.h)) };
  }
  // 방 지형을 1타일=1픽셀 그림으로 (빈 곳=밝게, 벽=투명, 발판·가시는 색)
  function thumb(id) {
    if (roomThumb[id]) return roomThumb[id];
    const r = WD.rooms[id], th = window.ART.themeOf(id);
    const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h;
    const c = cv.getContext('2d'), img = c.createImageData(r.w, r.h);
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const open = rgb(window.ART.mix(th.tile, th.edge, 0.3)), plat = rgb(th.edge), spike = [255, 123, 107];
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const ch = r.grid[y][x], i = (y * r.w + x) * 4;
      let col = null, a = 255;
      if (ch === '#' || ch === 'X' || (r.fakes && r.fakes.some(f => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1))) continue;
      if (ch === '=') col = plat; else if (ch === '^') col = spike; else if (ch === 'w') { col = [90, 200, 180]; a = 210; } else if (ch === 'v') col = [255, 138, 60]; else if (ch === 'b' || ch === 'q' || ch === 'z') { col = [168, 118, 84]; a = 230; } else { col = open; a = 150; }
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = a;
    }
    c.putImageData(img, 0, 0);
    return (roomThumb[id] = cv);
  }
  // 방 가장자리에서 열린 칸의 가운데 = 출구 위치 (타일 좌표)
  function doorAt(id, side) {
    const k = id + side; if (doorCache[k]) return doorCache[k];
    const r = WD.rooms[id], open = [];
    const edge = side === 'left' ? (i => r.grid[i][0]) : side === 'right' ? (i => r.grid[i][r.w - 1]) : side === 'up' ? (i => r.grid[0][i]) : (i => r.grid[r.h - 1][i]);
    const n = side === 'left' || side === 'right' ? r.h : r.w;
    for (let i = 0; i < n; i++) if (edge(i) !== '#') open.push(i);
    const mid = open.length ? open[Math.floor(open.length / 2)] : n / 2;
    const p = side === 'left' ? { x: 0, y: mid + 0.5 } : side === 'right' ? { x: r.w, y: mid + 0.5 } : side === 'up' ? { x: mid + 0.5, y: 0 } : { x: mid + 0.5, y: r.h };
    return (doorCache[k] = p);
  }
  const OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };
  function openMap() {
    // 지금 있는 스테이지가 화면에 꽉 차게 (다른 스테이지는 끌거나 축소해서 봄)
    mapView.st = stageOf(room.id); const B = mapBounds();
    mapView.open = true; mapView.zoom = mapView.tz = Math.max(1, Math.min(4, mapScale(B) / mapScale()));
    mapView.x = mapView.tx = (B.minX + B.maxX) / 2; mapView.y = mapView.ty = (B.minY + B.maxY) / 2;
  }
  // 스테이지마다 따로 펼치고, '전체'에서는 한 장에 이어 봄 (방을 하나라도 가 본 스테이지만)
  const mapTabs = () => { const L = STAGE_IDS.filter(n => Object.keys(WD.mapLayout).some(id => S.visited[id] && stageOf(id) === n)); return L.length > 1 ? [...L, 0] : L; };
  const STAGE_IDS = Object.keys(STAGES).map(Number).filter(Boolean);
  function mapTab(n) { const L = mapTabs(); if (L.length < 2) return; mapView.st = n ?? L[(L.indexOf(mapView.st) + 1) % L.length]; const B = mapBounds(); mapView.zoom = mapView.tz = 1; mapView.x = mapView.tx = (B.minX + B.maxX) / 2; mapView.y = mapView.ty = (B.minY + B.maxY) / 2; snd('tick'); }
  function drawMapTabs() {
    const L = mapTabs(); if (L.length < 2) return; let x = MAPV.x + 8; const y = MAPV.y + 4, big = TOUCH ? 34 : 24;
    for (const n of L) { const on = n === mapView.st, col = n ? STAGES[n].col : UI.bone, label = n ? `${n}스테이지` : '전체'; ctx.font = `${on ? 'bold ' : ''}14px ${FONT}`; const w = ctx.measureText(label).width + 26; ctx.fillStyle = on ? 'rgba(10,18,18,0.96)' : 'rgba(10,18,18,0.8)'; roundRect(x, y, w, big, 8); ctx.fill(); ctx.strokeStyle = hexA(col, on ? 0.95 : 0.35); ctx.lineWidth = on ? 1.8 : 1.1; ctx.stroke(); ctx.fillStyle = on ? col : hexA(col, 0.65); ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + big / 2 + 5); zone(x, y, w, big, () => mapTab(n)); x += w + 8; }
    if (!TOUCH) hints([[lab('skill'), '넘겨 보기']], x + 60, y + 13);
  }
  function mapZoom(k) { mapView.tz = Math.max(0.8, Math.min(4, mapView.tz * k)); if (k < 1 && mapView.tz <= 1.05) { const B = mapBounds(); mapView.tx = (B.minX + B.maxX) / 2; mapView.ty = (B.minY + B.maxY) / 2; } }   // 다 들어오는 크기까지 줄이면 가운데로
  function mapPan(dx, dy) {
    const B = mapBounds();
    mapView.tx = Math.max(B.minX, Math.min(B.maxX, mapView.tx + dx));
    mapView.ty = Math.max(B.minY, Math.min(B.maxY, mapView.ty + dy));
  }
  function mapScale(B = mapBounds()) { return Math.min(70, Math.min(MAPV.w / (B.maxX - B.minX + 1.5), (MAPV.h - (mapTabs().length > 1 ? 44 : 0)) / (B.maxY - B.minY + 1.5))); }
  function nameSpot(id, r, w, fs, P2) {
    const pts = WD.rooms[id].ents.filter(e => e.type === 'R' || 'BMNPch'.includes(e.type) || COLLECTIBLES.includes(e.type) && !S.got[`${id}:${e.x},${e.y}`]).concat(laterMarks(id)).map(e => P2(id, e.x + 0.5, e.y + 0.5)); if (id === room.id) pts.push(P2(id, cx(P) / T, cy(P) / T));
    return [[r.x + 6, r.y + fs + 3], [r.x + r.w - w - 6, r.y + fs + 3], [r.x + 6, r.y + r.h - 6], [r.x + r.w - w - 6, r.y + r.h - 6]].find(([x, y]) => !pts.some(q => q.x > x - 9 && q.x < x + w + 9 && q.y > y - fs - 5 && q.y < y + 9));
  }
  function drawMap() {
    if (!mapView.open) openMap();
    const dt = rdt, k = mapScale() * mapView.zoom;
    { const sp = dt * 7 / mapView.zoom; mapPan((held.right ? sp : 0) - (held.left ? sp : 0), (held.down ? sp : 0) - (held.up ? sp : 0)); }
    mapView.x = lerp(mapView.x, mapView.tx, dt * 12); mapView.y = lerp(mapView.y, mapView.ty, dt * 12); mapView.zoom = lerp(mapView.zoom, mapView.tz, dt * 12);
    const S0 = mapScale() * mapView.zoom;
    const ox = MAPV.x + MAPV.w / 2 - mapView.x * S0, oy = MAPV.y + MAPV.h / 2 + (mapTabs().length > 1 ? 22 : 0) - mapView.y * S0;
    const R = id => { const m = WD.mapLayout[id]; return { x: ox + m.x * S0, y: oy + m.y * S0, w: m.w * S0, h: m.h * S0 }; };
    const P2 = (id, tx, ty) => { const r = R(id), rm = WD.rooms[id]; return { x: r.x + 2 + tx / rm.w * (r.w - 4), y: r.y + 2 + ty / rm.h * (r.h - 4) }; };
    ctx.fillStyle = 'rgba(2,6,8,0.66)'; ctx.fillRect(0, 0, VW, VH);
    panel(24, 18, VW - 48, VH - 36);
    // 머리말: 지역 + 방 이름 / 탐험 현황
    const th = window.ART.themeOf(room.id), reg = REGION[window.ART.ROOM_THEME[room.id]] || '';
    ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.font = `32px ${DISPLAY}`; ctx.fillText('지도', 52, 66);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = UI.gold; ctx.fillText(`${stageOf(room.id)}스테이지 · ${reg}`, 130, 52);
    ctx.font = `bold 16px ${FONT}`; ctx.fillStyle = UI.bone; ctx.fillText(room.name, 130, 72);
    const ids = Object.keys(WD.mapLayout), seen = ids.filter(id => S.visited[id]).length, cs = collectStats();
    ctx.textAlign = 'right'; ctx.font = `13px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.6)';
    ctx.fillText('탐험한 방', VW - 190, 52); ctx.fillText('찾은 물건', VW - 60, 52);
    ctx.font = `22px ${DISPLAY}`; ctx.fillStyle = UI.bone; ctx.fillText(`${seen} / ${ids.length}`, VW - 190, 76); ctx.fillText(`${cs.got} / ${cs.total}`, VW - 60, 76);
    thread(48, 88, VW - 48, 1.5, 'rgba(236,228,204,0.18)', 1);
    // 지도 영역
    ctx.save(); ctx.beginPath(); ctx.rect(MAPV.x, MAPV.y, MAPV.w, MAPV.h); ctx.clip();
    // 바탕 점무늬 (축척 감)
    ctx.fillStyle = 'rgba(236,228,204,0.06)';
    const g = S0, gx0 = ((ox % g) + g) % g, gy0 = ((oy % g) + g) % g;
    for (let x = MAPV.x + gx0; x < MAPV.x + MAPV.w; x += g) for (let y = MAPV.y + gy0; y < MAPV.y + MAPV.h; y += g) ctx.fillRect(x - 1, y - 1, 2, 2);
    // 지역 이름 (방문한 방들의 가운데 위)
    const regs = {};
    const here = id => S.visited[id] && (!mapView.st || stageOf(id) === mapView.st);
    for (const id of ids) if (here(id)) { const t = window.ART.ROOM_THEME[id], r = R(id); (regs[t] ||= []).push(r); }
    ctx.textAlign = 'center'; ctx.font = `${Math.round(Math.min(30, 12 + S0 * 0.18))}px ${DISPLAY}`; ctx.fillStyle = 'rgba(236,228,204,0.38)';
    const allR = ids.filter(here).map(R);
    for (const t in regs) {
      const L = regs[t], cxr = L.reduce((s, r) => s + r.x + r.w / 2, 0) / L.length, top = Math.min(...L.map(r => r.y)), label = REGION[t] || '';
      const w = ctx.measureText(label).width, box = { x: cxr - w / 2, y: top - 8 - 22, w, h: 24 };
      if (allR.some(r => r.x < box.x + box.w && r.x + r.w > box.x && r.y < box.y + box.h && r.y + r.h > box.y)) continue;
      ctx.fillText(label, cxr, top - 8);
    }
    // 연결 통로 / 아직 안 가본 출구
    const drawn = new Set();
    for (const id of ids) {
      if (!here(id)) continue;
      for (const side in WD.rooms[id].links) {
        const dr = WD.rooms[id].door; if (dr && side === 'right' && !S[dr.flag]) continue;   // 아직 닫힌 문
        if (WD.rooms[id].links[side].secret && !S.visited[WD.rooms[id].links[side].to]) continue;   // 숨은 방은 찾은 뒤에
        const to = WD.rooms[id].links[side].to, a = doorAt(id, side), A = P2(id, a.x, a.y);
        if (S.visited[to] && !here(to)) {   // 다른 스테이지로 이어지는 길: 화살표와 이름
          const n = stageOf(to), d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[side], L = Math.max(14, S0 * 0.4), X = A.x + d[0] * L, Y = A.y + d[1] * L, col = STAGES[n].col;
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(X, Y); ctx.stroke(); ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.atan2(d[1], d[0])); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-2, -6); ctx.lineTo(-2, 6); ctx.fill(); ctx.restore();
          ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = col; ctx.textAlign = d[0] < 0 ? 'right' : d[0] ? 'left' : 'center'; ctx.fillText(`${n}스테이지`, X + d[0] * 14, Y + 4 + d[1] * 18); ctx.textAlign = 'center';
        } else if (S.visited[to]) {
          const key = [id, to].sort().join('|'); if (drawn.has(key)) continue; drawn.add(key);
          const b = doorAt(to, OPP[side]), B = P2(to, b.x, b.y);
          ctx.strokeStyle = 'rgba(236,228,204,0.55)'; ctx.lineWidth = Math.max(2, S0 * 0.06); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
        } else {
          const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[side], L = Math.max(10, S0 * 0.35);
          ctx.strokeStyle = hexA(UI.gold, 0.6); ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + d[0] * L, A.y + d[1] * L); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = hexA(UI.gold, 0.8); ctx.beginPath(); ctx.arc(A.x + d[0] * L, A.y + d[1] * L, 3.5 + Math.sin(uiT * 3) * 0.6, 0, 7); ctx.stroke();
        }
      }
    }
    // 방
    GR.map(R, ids, uiT);
    for (const id of ids) {
      if (!here(id)) continue;
      const r = R(id), tth = window.ART.themeOf(id), cur = id === room.id;
      ctx.fillStyle = hexA(tth.sky[1], 0.95); roundRect(r.x, r.y, r.w, r.h, Math.min(6, S0 * 0.12)); ctx.fill();
      ctx.save(); roundRect(r.x, r.y, r.w, r.h, Math.min(6, S0 * 0.12)); ctx.clip();
      ctx.imageSmoothingEnabled = false; ctx.drawImage(thumb(id), r.x + 2, r.y + 2, r.w - 4, r.h - 4); ctx.imageSmoothingEnabled = true;
      ctx.restore();
      roundRect(r.x, r.y, r.w, r.h, Math.min(6, S0 * 0.12));
      if (cur) { ctx.shadowColor = UI.gold; ctx.shadowBlur = (8 + Math.sin(uiT * 3) * 4) * RS; ctx.strokeStyle = UI.gold; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0; }
      else { ctx.strokeStyle = mapView.st ? hexA(tth.edge, 0.55) : hexA(STAGES[stageOf(id)].col, 0.9); ctx.lineWidth = mapView.st ? 1.2 : 1.8; ctx.stroke(); }
      // 표시: 휴식처 등불 / 남은 물건 / 살아 있는 보스
      for (const e of WD.rooms[id].ents) {
        const q = P2(id, e.x + 0.5, e.y + 0.5);
        if (e.type === 'R') { ctx.strokeStyle = UI.gold; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(q.x, q.y + 4); ctx.lineTo(q.x, q.y - 4); ctx.stroke(); knot(q.x, q.y - 5, 3, UI.gold, true); }
        else if (COLLECTIBLES.includes(e.type) && !S.got[`${id}:${e.x},${e.y}`] && !(e.type === 'U' && !S.wardenDead) && !(e.type === '5' && !S.owlDead) && !(e.type === '8' && !S.fenDead)) {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.PI / 4 + uiT); ctx.fillStyle = UI.lichen; ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore();
        } else if ((e.type === 'B' && !S.bossDead) || (e.type === 'M' && !S.wardenDead) || (e.type === 'N' && !S.owlDead) || (e.type === 'P' && !S.fenDead) || (e.type === 'c' && !S.crabDead) || (e.type === 'h' && !S.hartDead) || (MB.flagOf(e.type) && !S[MB.flagOf(e.type)])) {
          ctx.strokeStyle = UI.ember; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, 5 + Math.sin(uiT * 4), 0, 7); ctx.stroke(); knot(q.x, q.y, 2, UI.ember);
        }
      }
      for (const l of laterMarks(id)) { const q = P2(id, l.x + 0.5, l.y + 0.5); drawLater(l.k, q.x, q.y, l.k !== 'hum' && S[l.k]); }
      for (const o of WB.roads.mapMarks(id)) { const q = P2(id, o.x + 0.5, o.y + 0.5); ctx.save(); ctx.translate(q.x, q.y); o.paint(); ctx.restore(); }
      // 방 이름: 공간이 있으면 표시보다 위에 그림
      const fs = Math.round(Math.max(11, Math.min(15, S0 * 0.22)));
      ctx.font = `${cur ? 'bold ' : ''}${fs}px ${FONT}`; ctx.textAlign = 'left';
      const nw = ctx.measureText(WD.rooms[id].name).width, spot = nw < r.w - 10 && r.h > fs * 2.2 ? nameSpot(id, r, nw, fs, P2) : null;   // 표시와 겹치지 않는 모서리. 없으면 확대했을 때만
      if (spot) {
        ctx.fillStyle = cur ? '#fff4d0' : 'rgba(236,228,204,0.85)'; ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 4 * RS;
        ctx.fillText(WD.rooms[id].name, spot[0], spot[1]); ctx.shadowBlur = 0;
      }
      if (S.lost && S.lost.room === id) { const q = P2(id, S.lost.x / T, S.lost.y / T); knot(q.x, q.y, 4, UI.mist, true); }
      if (cur) {
        const q = P2(id, cx(P) / T, cy(P) / T);
        knot(q.x, q.y, 4.5 + Math.sin(uiT * 6) * 0.8, '#fff4d0', true);
        ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.moveTo(q.x + P.face * 11, q.y); ctx.lineTo(q.x + P.face * 6, q.y - 4); ctx.lineTo(q.x + P.face * 6, q.y + 4); ctx.fill();
      }
    }
    ctx.restore(); drawMapTabs();
    // 범례 + 조작
    const ly = VH - 52;
    const leg = [['me', '나'], ['bench', '휴식처'], ['item', '남은 물건'], ['boss', '보스'], ['exit', '안 가본 길'], ['later', '아직 못 여는 곳'], ['lost', '잃어버린 결정']];
    let lx = 56; ctx.font = `13px ${FONT}`; ctx.textAlign = 'left';
    for (const [kind, l] of leg) {
      if (kind === 'me') knot(lx, ly - 4, 4, '#fff4d0', true);
      else if (kind === 'bench') knot(lx, ly - 4, 3.5, UI.gold, true);
      else if (kind === 'item') { ctx.save(); ctx.translate(lx, ly - 4); ctx.rotate(Math.PI / 4); ctx.fillStyle = UI.lichen; ctx.fillRect(-3, -3, 6, 6); ctx.restore(); }
      else if (kind === 'boss') { ctx.strokeStyle = UI.ember; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly - 4, 5, 0, 7); ctx.stroke(); }
      else if (kind === 'later') drawLater('hum', lx, ly - 4);
      else if (kind === 'exit') { ctx.strokeStyle = hexA(UI.gold, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(lx, ly - 4, 4, 0, 7); ctx.stroke(); }
      else knot(lx, ly - 4, 4, UI.mist, true);
      ctx.fillStyle = 'rgba(236,228,204,0.75)'; ctx.fillText(l, lx + 10, ly); lx += ctx.measureText(l).width + (leg.length > 6 ? 24 : 30);
    }
    // 오른쪽 아래: 눌러도 되는 조작 단추
    let bx = VW - 46;
    for (const [key, label, act] of [[PF.sys('mapClose'), '닫기', 'map'], [PF.sys('zoomOut') || lab('dash'), '축소', 'dash'], [PF.sys('zoomIn') || lab('jump'), '확대', 'jump']]) {
      ctx.font = `13px ${FONT}`; const lw = ctx.measureText(label).width, kw = TOUCH ? 0 : (ctx.font = `bold 12px ${FONT}`, Math.max(24, ctx.measureText(key).width + 14)), bw = lw + (TOUCH ? 34 : 24 + kw), bh = TOUCH ? 34 : 28, by = ly - 4 - bh / 2; bx -= bw;
      ctx.fillStyle = 'rgba(236,228,204,0.05)'; roundRect(bx, by, bw, bh, 8); ctx.fill(); ctx.strokeStyle = 'rgba(236,228,204,0.22)'; ctx.lineWidth = 1; ctx.stroke();
      if (!TOUCH) keycap(bx + 6, ly - 4, key);
      ctx.font = `13px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.fillText(label, bx + (TOUCH ? 17 : 12 + kw), ly);
      zone(bx, by, bw, bh, () => { press(act); release(act); }); bx -= 8;
    }
    ctx.textAlign = 'right'; ctx.font = `13px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.6)'; const how = PF.device === 'pad' ? '스틱으로 이동' : '끌어서 이동'; if (lx < bx - 12 - ctx.measureText(how).width) ctx.fillText(how, bx - 6, ly);   // 범례와 겹치면 적지 않음
  }
  // 휴식처: 문양은 두 줄 목록(부적 그림 + 설명), 아래에 벼리기·일어나기. 8개를 다 모아도 한 화면에 들어간다.
  function benchAct(i) {
    const it = benchMenu()[i]; if (!it) return;
    menuIdx = i;
    if (it.kind === 'leave') mode = 'play';
    else if (it.kind === 'thread') openThread();
    else if (it.kind === 'sigil') {
      if (has(it.id)) S.equipped = S.equipped.filter(x => x !== it.id);
      else if (slotsUsed() + WD.sigils[it.id].cost <= slotCap()) S.equipped.push(it.id);
      else { shake = 4; snd('deny'); }
      SND.pick();
    } else if (it.kind === 'nail') {
      if (S.shards >= NAIL_UPGRADE_COST) { S.shards -= NAIL_UPGRADE_COST; S.nail = 1; SND.item(); showPopup('잎칼 벼리기', '칼날이 매워졌다. 다음은 소인의 숫돌로'); menuIdx = 0; }
      else { shake = 4; snd('deny'); }
    }
    saveGame();
  }
  const benchPer = () => S.owned.length > 18 ? 10 : S.owned.length > 16 ? 9 : S.owned.length > 12 ? 8 : S.owned.length > 10 ? 6 : S.owned.length > 8 ? 5 : 4;      // 한 줄에 놓는 문양 수
  const benchLayout = { x: 0, y: 0, w: 0, h: 0, rows: [] };   // 테스트에서 넘침을 확인
  function drawBench() {
    // 등불 둘레만 남기고 어둡게: 의자에 앉은 모습이 보이도록
    const hx = cx(P) + pose.dx - cam.x, hy = P.y - cam.y, dim = ctx.createRadialGradient(hx, hy, 34, hx, hy, 230);
    dim.addColorStop(0, 'rgba(2,6,8,0)'); dim.addColorStop(1, 'rgba(2,6,8,0.66)'); ctx.fillStyle = dim; ctx.fillRect(0, 0, VW, VH);
    const list = benchMenu(), nS = S.owned.length, per = benchPer(), rows = Math.max(1, Math.min(per, nS)), tight = per > 6, rh = per > 9 ? 29 : per > 8 ? 32 : per > 6 ? 37 : per > 5 ? 38 : per > 4 ? 45 : 58, up = (58 - rh) / 2;
    const w = nS > 4 ? 780 : 640, h = (TOUCH ? 178 : 208) + rows * rh;
    // 창은 주인공을 피해 위로, 자리가 모자라면 옆으로도 비킴
    const y = Math.max(16, Math.min(VH / 2 - h / 2, hy - 34 - h)), x = y + h > hy - 30 ? (hx < VW / 2 ? VW - w - 20 : 20) : w <= 700 && y < 96 ? 240 : VW / 2 - w / 2;   // 왼쪽 위 체력 표시와도 겹치지 않게
    Object.assign(benchLayout, { x, y, w, h, rows: [] });
    panel(x, y, w, h);
    ctx.textAlign = 'left'; ctx.fillStyle = UI.bone; ctx.font = `34px ${DISPLAY}`; ctx.fillText('휴식처', x + 36, y + 54);
    ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.68)'; ctx.fillText('체력을 채우고 여기까지 저장했다', x + 144, y + 52);
    // 오른쪽 위: 슬롯 매듭 + 결정
    const used = slotsUsed(); let rx = x + w - 36;
    ctx.textAlign = 'right'; ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = UI.bone; ctx.fillText(String(S.shards), rx, y + 53); rx -= ctx.measureText(String(S.shards)).width + 14;
    ctx.save(); ctx.translate(rx, y + 47); ctx.rotate(Math.PI / 4); ctx.fillStyle = UI.gold; ctx.fillRect(-4.5, -4.5, 9, 9); ctx.restore(); rx -= 30;
    for (let i = slotCap() - 1; i >= 0; i--, rx -= 19) { if (i < used) knot(rx, y + 47, 5.5, UI.lichen); else { ctx.strokeStyle = 'rgba(236,228,204,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(rx, y + 47, 5, 0, 7); ctx.stroke(); } }
    ctx.textAlign = 'right'; ctx.font = `13px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.68)'; ctx.fillText('문양 슬롯', rx, y + 52);
    thread(x + 30, y + 78, x + w - 30, 1.5, 'rgba(236,228,204,0.2)', 1);
    const y0 = y + 92, cw = nS > 4 ? (w - 72) / 2 : w - 60;
    const row = (i, bx, by, bw, bh) => { benchLayout.rows.push({ x: bx, y: by, w: bw, h: bh }); zone(bx, by, bw, bh, () => benchAct(i), () => { if (menuIdx !== i) { menuIdx = i; snd('tick'); } }); };
    if (!nS) { ctx.fillStyle = 'rgba(236,228,204,0.55)'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('아직 찾은 문양이 없다', x + w / 2, y0 + 34); }
    let btn = 0; const nBtn = list.length - nS, bw = Math.min(330, (w - 72 - (nBtn - 1) * 14) / nBtn), rb = tight ? rh - 2 : rh - 6;   // 문양이 많으면 줄을 바짝
    list.forEach((it, i) => {
      const sel = i === menuIdx;
      if (it.kind === 'sigil') {
        const s = WD.sigils[it.id], on = has(it.id), bx = x + 30 + Math.floor(i / per) * (cw + 12), by = y0 + (i % per) * rh, fits = on || used + s.cost <= slotCap();
        if (on) { ctx.fillStyle = 'rgba(143,224,192,0.09)'; roundRect(bx, by, cw, rb, 10); ctx.fill(); }
        if (sel) { ctx.fillStyle = 'rgba(242,195,91,0.14)'; roundRect(bx, by, cw, rb, 10); ctx.fill(); ctx.strokeStyle = 'rgba(242,195,91,0.75)'; ctx.lineWidth = 1.2; ctx.stroke(); }
        amulet(bx + 30, by + (tight ? rb / 2 : 26 - up), tight ? 12 : per > 5 ? 14 : 18, it.id, { dim: !on, ring: on ? UI.lichen : 'rgba(236,228,204,0.4)', col: on ? '#ffe6a6' : 'rgba(236,228,204,0.75)', glow: on ? UI.lichen : null });
        ctx.textAlign = 'left'; ctx.font = `bold ${tight ? 14 : 16}px ${FONT}`; ctx.fillStyle = sel ? '#fff' : UI.bone; ctx.fillText(s.name, bx + 60, by + (tight ? 13 : 23 - up));
        ctx.font = `${tight ? 12 : 13}px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.68)'; ctx.fillText(s.desc, bx + 60, by + (tight ? rb - 4 : per > 5 ? 28 : 42 - up), cw - 74);
        ctx.textAlign = 'right';
        if (on) { ctx.fillStyle = UI.lichen; ctx.font = `13px ${FONT}`; ctx.fillText('장착함', bx + cw - 14, by + (tight ? 13 : 23 - up)); }
        else for (let k = 0; k < s.cost; k++) { ctx.strokeStyle = fits ? hexA(UI.lichen, 0.9) : 'rgba(236,228,204,0.3)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(bx + cw - 20 - k * 13, by + (tight ? 9 : 18 - up), 4, 0, 7); ctx.stroke(); }
        row(i, bx, by, cw, rb);
      } else {
        const total = nBtn * bw + (nBtn - 1) * 14, bx = x + w / 2 - total / 2 + btn++ * (bw + 14), by = y0 + rows * rh + 10;
        const can = it.kind !== 'nail' || S.shards >= NAIL_UPGRADE_COST;
        ctx.fillStyle = sel ? 'rgba(242,195,91,0.16)' : 'rgba(236,228,204,0.04)'; roundRect(bx, by, bw, 42, 10); ctx.fill();
        ctx.strokeStyle = sel ? 'rgba(242,195,91,0.75)' : 'rgba(236,228,204,0.2)'; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.font = `19px ${DISPLAY}`; ctx.fillStyle = !can ? 'rgba(236,228,204,0.5)' : sel ? '#fff' : UI.bone;
        if (it.kind !== 'nail') { ctx.textAlign = 'center'; ctx.fillText(it.kind === 'leave' ? '일어나기' : '실뿌리 길', bx + bw / 2, by + 28); }
        else { ctx.textAlign = 'left'; ctx.fillText('잎칼 벼리기', bx + 18, by + 28, nBtn > 2 ? bw - 108 : bw); ctx.textAlign = 'right'; ctx.font = `13px ${FONT}`; ctx.fillStyle = can ? UI.gold : 'rgba(236,228,204,0.5)'; ctx.fillText(`결정 ${NAIL_UPGRADE_COST}개`, bx + bw - 16, by + 26); }
        row(i, bx, by, bw, 42);
      }
    });
    if (!TOUCH) hints([[PF.sys(nS > 4 ? 'move4' : 'move'), '고르기'], [PF.device === 'pad' ? PF.sys('ok') : lab('jump'), '확인'], [PF.sys('back'), '닫기']], x + w / 2, y + h - 30);
  }
  const PAUSE_OPTS = [['resume', '계속하기', 'Esc'], ['map', '지도', 'M'], ['tune', '설정', 'T'], ['title', '타이틀로', '', '마지막 휴식처부터']];   // [동작, 이름, 키(지도·멈춤·설정은 패드면 패드 단추로), 작은 설명]. 더할 때는 여기에 줄을 넣고 pauseAct에서 처리 (네 번째 뒤에 함수를 넣어도 됨: [.., .., '', '', () => …])
  PAUSE_OPTS.splice(2, 0, ['ach', '업적', '', '', () => PF.open('ach')]);
  PAUSE_OPTS.splice(2, 0, ['journal', '기록장', 'N']);
  let pauseIdx = 0;
  function pauseAct(a) {
    snd('select'); const own = PAUSE_OPTS.find(o => o[0] === a); if (own && own[4]) { own[4](); return; }
    if (a === 'resume') mode = 'play';
    else if (a === 'map') { mode = 'map'; snd('map'); }
    else if (a === 'journal') ST.openJournal();
    else if (a === 'tune') toggleTune(true);
    else if (a === 'title') startTransition(() => { mode = 'title'; titleIdx = 0; room = null; AU.music('title'); });
  }
  function drawPause() {
    ctx.fillStyle = 'rgba(2,6,8,0.62)'; ctx.fillRect(0, 0, VW, VH);
    const w = 400, h = 156 + PAUSE_OPTS.length * 46, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
    panel(x, y, w, h);
    ctx.textAlign = 'center'; ctx.fillStyle = UI.bone; ctx.font = `36px ${DISPLAY}`; ctx.fillText('잠시 멈춤', VW / 2, y + 58);
    flourish(VW / 2, y + 74, 80, UI.bone);
    ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.6)'; { const n = Object.keys(S.perfect || {}).length; ctx.fillText(room.name + (n ? `      완벽 회피 ${n} / ${BIG_N}` : ''), VW / 2, y + 100); }
    PAUSE_OPTS.forEach(([a, label, key0, note], i) => {
      const key = TOUCH || !key0 ? '' : PF.sys({ resume: 'pause', map: 'map', tune: 'tune', journal: 'journal' }[a]) ?? key0;
      const by = y + 124 + i * 46, bw = 260, bx = VW / 2 - bw / 2, sel = i === pauseIdx;
      ctx.fillStyle = sel ? 'rgba(242,195,91,0.16)' : 'rgba(236,228,204,0.04)'; roundRect(bx, by, bw, 38, 9); ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(242,195,91,0.75)' : 'rgba(236,228,204,0.18)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.font = `19px ${DISPLAY}`; ctx.textAlign = 'left'; ctx.fillStyle = sel ? '#fff' : 'rgba(236,228,204,0.75)'; ctx.fillText(label, bx + 18, by + 26);
      if (key) { ctx.font = `bold 12px ${FONT}`; const kw = Math.max(24, ctx.measureText(key).width + 14); keycap(bx + bw - kw - 12, by + 19, key); }
      else if (note) { ctx.font = `12px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(236,228,204,0.5)'; ctx.fillText(note, bx + bw - 14, by + 24); }
      if (sel) knot(bx - 12, by + 19, 4 + Math.sin(uiT * 5) * 0.7, UI.gold, true);
      zone(bx, by, bw, 38, () => { pauseIdx = i; pauseAct(a); }, () => { if (pauseIdx !== i) { pauseIdx = i; snd('tick'); } });
    });
    ctx.textAlign = 'center';
  }
  // ───────────── 타이틀·엔딩 무대: 게임 속 캐릭터를 그대로 크게 세움 ─────────────
  const rnd = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  // 주인공을 (x, y)=발밑에 k배로. act: stand 바람 맞으며 서기 | run 걷기(dist = 걸은 거리) | sit 의자에 앉기(sit 0→1). 게임 상태는 건드리지 않음
  function stageHero(x, y, k, face, act, time, o = {}) {
    const was = { ...pose }, wind = act === 'stand' ? 1 : act === 'run' ? 0.9 : 0.25, sit = o.sit || 0;
    Object.assign(pose, { lean: act === 'run' ? 0.1 * face : 0, crouch: 0, capLift: 0, capA: 0, turn: face, alt: 1, idleT: act === 'stand' ? time % 24 : 0, dx: (o.sx || 0) * sit, dy: -10 * sit, flow: act === 'run' ? -1.4 * face : act === 'stand' ? (-1 + Math.sin(time * 1.6) * 0.8) * face : 0, bend: Math.sin(time * 1.8) * 0.7 });
    const v = act === 'run' ? 130 : act === 'stand' ? 95 : 0, p = { x: -8, y: -30, w: 16, h: 30, vx: v, vy: 0, face, wall: 0, onGround: true, dashT: 0, healT: 0, knockT: 0, atkT: 0, atkDir: 'side', sx: 1, sy: 1, nail: o.nail ?? S.nail, anim: (o.dist || 0) / 26 * Math.PI * 2 / 18 };
    p.scarf = Array.from({ length: 8 }, (_, i) => ({ x: pose.dx - face * (3 + i * (1.9 + wind * 2.9)), y: -15 + pose.dy + i * (2.5 - wind * 2) + Math.sin(time * (1.6 + wind * 1.6) - i * 0.62) * i * (0.25 + wind * 0.5) }));
    const st = { moving: act === 'run', air: false, hurt: false, idle: act !== 'run', atk: false, sit: act === 'sit' };
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = `rgba(0,0,0,${0.4 * (1 - sit)})`; ctx.beginPath(); ctx.ellipse(0, 0.6, 12, 2.4, 0, 0, 7); ctx.fill();
    try { litSprite(pose.dx, -15 + pose.dy, 74, o.blur || 16, () => drawHero(p, st, time), o.rim || '#96ffe1', HERO_LIT); } finally { ctx.restore(); Object.assign(pose, was); }
  }
  // 앞쪽 이끼 언덕: h(x) = 땅 높이. 풀잎은 바람에 흔들림
  function stageGround(h, x0, x1, time, seed = 0) {
    const top = () => { for (let x = x0; x <= x1; x += 12) x === x0 ? ctx.moveTo(x, h(x)) : ctx.lineTo(x, h(x)); };
    let hi = VH; for (let x = x0; x <= x1; x += 24) hi = Math.min(hi, h(x));
    const g = ctx.createLinearGradient(0, hi, 0, VH); g.addColorStop(0, '#1d4038'); g.addColorStop(0.35, '#0e2422'); g.addColorStop(1, '#050c0e');
    ctx.beginPath(); top(); ctx.lineTo(x1, VH + 20); ctx.lineTo(x0, VH + 20); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip(); window.ART.brushFill(ctx, x0, hi, x1 - x0, VH - hi, 0.32, 1.3); ctx.restore();   // 게임 속 땅과 같은 붓자국
    dots('rgba(120,200,160,0.1)', Array.from({ length: 26 }, (_, i) => { const x = x0 + rnd(i + seed) * (x1 - x0); return [x, h(x) + 12 + rnd(i + 40 + seed) * 46, 3 + rnd(i + 80) * 8, 0.5]; }));
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [c, w, a, len] of [['#0c1d1b', 3.4, 0, 11], ['#4f8f6d', 1.7, 0, 10], ['#a8ecc4', 1, 3, 7]]) strokes(c, w, () => { for (let i = 0, x = x0 + a; x < x1; i++, x += 5 + rnd(i + a + seed) * 6) { const l = len * (0.5 + rnd(i * 3 + a + seed)), sw = Math.sin(time * 1.7 + x * 0.03) * 2.6 + (rnd(i + 9) - 0.5) * 6; ctx.moveTo(x, h(x) + 3); ctx.quadraticCurveTo(x, h(x) - l * 0.5, x + sw, h(x) - l); } });
    strokes('#3d7a5f', 4.5, top); ctx.save(); ctx.translate(0, -1.4); strokes('rgba(178,240,204,0.55)', 1.3, top); ctx.restore();
  }
  // 빛나는 버섯. on = 0(꺼짐) → 1(켜짐)
  function stageShroom(x, y, k, on, time, lean = 0) {
    ctx.save(); ctx.translate(x, y + 2); ctx.scale(k, k); const mix = window.ART.mix, c = mix('#2d4a4a', '#54d6b2', on);
    if (on > 0.02) { ctx.save(); ctx.translate(lean, -10); halo(30, '#7dffd8', on * (0.5 + 0.1 * Math.sin(time * 2 + x))); ctx.restore(); }
    toadstool(0, 0, 11, 7, c, mix('#51605c', '#dffbe9', on), lean); if (on > 0.4) dots(hexA('#eafff4', on), [[lean - 2.6, -14.2, 1.2, 0.8], [lean + 1.6, -15.4, 1.4, 0.8], [lean + 4.4, -13, 0.8, 0.9]]); ctx.restore();
  }
  function drawTitle(time) {
    const items = PF.titleItems(), saved0 = [1, 2, 3].map(PF.slotInfo).find(Boolean), en = window.L10N.lang === 'en';
    const sc = cv.clientWidth / VW, big = sc > 0 && sc < 0.8 ? Math.min(1.7, 0.8 / sc) : 1;
    const ka = window.ART.keyart && window.ART.keyart();
    if (ka) {
      // 천천히 다가가는 카메라
      const z = 1.19 + 0.02 * Math.sin(time * 0.05), iw = VW * z, ih = iw * ka.height / ka.width;   // 큰 버섯이 오른쪽에 오도록 그림의 왼쪽을 보여 줌
      ctx.drawImage(ka, -12 + Math.sin(time * 0.07) * 8, (VH - ih) * 0.45, iw, ih);
    } else window.ART.drawBackground(ctx, 'forest', { x: time * 30, y: 0 }, time, VW, VH);
    // 떨어지는 포자
    for (const s of bgSpores) {
      const x = (s.x * VW + Math.sin(time * 0.6 + s.p) * 30) % VW, y = (s.y * VH + time * 18 * s.z) % VH;
      ctx.fillStyle = `rgba(255,222,150,${0.35 + 0.35 * Math.sin(time * 2 + s.p)})`; ctx.beginPath(); ctx.arc(x, y, s.s * s.z, 0, 7); ctx.fill();
    }
    const vg = ctx.createLinearGradient(0, 0, 0, VH);
    vg.addColorStop(0, 'rgba(3,8,10,0.35)'); vg.addColorStop(0.45, 'rgba(3,8,10,0.05)'); vg.addColorStop(1, 'rgba(3,8,10,0.85)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
    // 큰 버섯의 빛을 등지고 언덕에 선 주인공
    const TX = 300, HX = 712, up = TOUCH ? 0 : (big - 1) * 88, hill = x => 432 - up + ((x - HX) / 210) ** 2 * 46 + Math.sin(x * 0.045) * 2.5 + (x < HX ? ((HX - x) / 210) ** 4 * 16 : 0);
    ctx.save(); ctx.translate(HX, 350 - up); halo(190, '#8dffdc', 0.3 + 0.05 * Math.sin(time * 1.3)); ctx.restore();
    stageGround(hill, 408, 972, time);
    for (const [x, k, l] of [[596, 1.5, -2], [618, 1.05, 1], [822, 1.25, 1], [846, 2, 3], [880, 1.3, -1]]) stageShroom(x, hill(x), k, 0.85 + 0.15 * Math.sin(time * 1.1 + x), time, l);
    stageHero(HX, hill(HX), 3.5, -1, 'stand', time, { nail: saved0 ? saved0.nail || 0 : 0, blur: 20 });
    for (let i = 0; i < 12; i++) { const k = (time * (0.05 + rnd(i) * 0.05) + rnd(i + 20)) % 1, a = Math.sin(k * Math.PI); dots(hexA('#ffe2a0', 0.9 * a), [[HX + (rnd(i + 5) - 0.5) * 330 + Math.sin(time * 0.8 + i) * 14, 440 - up - k * 230, 1.2 + rnd(i + 60) * 1.8]]); }
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255,210,120,0.55)'; ctx.shadowBlur = 30 * RS;
    ctx.fillStyle = '#f6eed6'; ctx.font = `96px ${DISPLAY}`; ctx.fillText('포자의 숲', TX, 176);
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 12 * RS; ctx.fillText('포자의 숲', TX, 176);
    ctx.shadowBlur = 0;
    flourish(TX, 202, 150, UI.bone);
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8 * RS;
    ctx.font = `italic 18px ${FONT}`; ctx.fillStyle = 'rgba(246,238,214,0.92)'; ctx.fillText(en ? '작은 나그네와 꺼진 숲의 이야기' : 'Sporewood', TX, 232);
    ctx.shadowBlur = 0;
    // 메뉴: 키보드·패드는 한 줄 목록, 터치는 큰 단추 두 줄
    items.forEach((o, i) => {
      const on = i === titleIdx, hov = () => { if (titleIdx !== i) { titleIdx = i; snd('tick'); } };
      if (TOUCH) {
        const w = i ? 178 : 366, bx = i ? TX - 183 + ((i - 1) % 2) * 188 : TX - 183, by = i ? 342 + Math.floor((i - 1) / 2) * 66 : 262, h = i ? 56 : 68;
        ctx.fillStyle = 'rgba(6,15,17,0.62)'; roundRect(bx, by, w, h, 14); ctx.fill(); ctx.strokeStyle = i ? 'rgba(236,228,204,0.35)' : hexA(UI.gold, 0.75); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.font = `${i ? 21 : 27}px ${DISPLAY}`; ctx.fillStyle = i ? UI.bone : '#fff'; ctx.fillText(o.label, bx + w / 2, by + (o.sub ? 31 : h / 2 + 8), w - 16); if (o.sub) { ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.75)'; ctx.fillText(o.sub, bx + w / 2, by + 54, w - 20); }
        zone(bx, by, w, h, () => titleStart(i)); return;
      }
      const y = i ? 305 + i * 33 : 276; ctx.font = `${i ? 22 : 30}px ${DISPLAY}`; ctx.fillStyle = on ? '#fff' : i ? 'rgba(236,228,204,0.62)' : 'rgba(236,228,204,0.8)'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8 * RS; ctx.fillText(o.label, TX, y);
      const hw = ctx.measureText(o.label).width / 2 + 22; if (o.sub) { ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.75)'; ctx.fillText(o.sub, TX, y + 22); } ctx.shadowBlur = 0;
      if (o.side) for (const d of [-1, 1]) zone(TX + d * 75 - 35, y + 6, 70, 22, () => { titleIdx = i; o.side(d); }, hov);   // 아랫줄의 ‹ › 를 눌러 난이도 바꾸기
      zone(TX - 150, y - (i ? 24 : 30), 300, i ? 33 : 56, () => titleStart(i), hov);
      if (on) { knot(TX - hw, y - 8, 4 + Math.sin(time * 5) * 0.7, UI.gold, true); knot(TX + hw, y - 8, 4 + Math.sin(time * 5) * 0.7, UI.gold, true); }
    });
    // 처음부터 쓸 수 있는 조작만 보여 줌 (대시·벽 점프 등은 얻을 때 알려 줌)
    const both = a => [...new Set(binds[a].map(keyName))].slice(0, 2).join(' · '), arrows = binds.left[0] === 'ArrowLeft' && binds.right[0] === 'ArrowRight', H1 = [[(arrows ? '←→' : keyName(binds.left[0]) + ' ' + keyName(binds.right[0])) + (binds.left.includes('KeyA') && binds.right.includes('KeyD') && arrows ? ' · A D' : ''), '이동'], [both('jump'), '점프'], [both('attack'), '공격'], [both('heal'), PF.opt.healTap ? '눌러서 회복' : '꾹 눌러 회복']], H2 = [[PF.sys('move'), '고르기'], [PF.sys('ok'), '확인'], [PF.sys('map'), '지도'], [PF.sys('pause'), '멈춤']]; if (PF.device === 'pad') { H1[0][0] = PF.sys('move'); for (const [i, a] of [[1, 'jump'], [2, 'attack'], [3, 'heal']]) H1[i][0] = lab(a); }
    ctx.save();
    if (TOUCH) { /* 조작 단추가 화면에 있으므로 키 안내 생략 */ }
    else if (big > 1) {
      ctx.translate(VW / 2, 0); ctx.scale(big, big);
      hints(H1, 0, (VH - 66 * big) / big); hints(H2, 0, (VH - 30 * big) / big);
    } else { hints(H1, TX - 14, 474); hints(H2, TX - 26, 512, 'rgba(236,228,204,0.6)'); }
    ctx.restore();
  }
  // ───────────── 엔딩: 빛이 번짐 → 에필로그 4줄 → 결과 카드 ─────────────
  const END_BLOOM = 3.0, END_LINE = 3.8, END_EPI = END_BLOOM + END_LINE * 4;
  let endInfo = null, endIdx = 0, endWas = 0, endWait = 0, endSkip = 0, endOpen = false;   // endOpen: 이제부터 누름을 셈, endSkip: Shift를 누르고 있은 시간
  function startEnding() {
    mode = 'ending'; endT = 0; endIdx = 0; endWas = endWait = endSkip = 0; endOpen = held.dash = false; S.endPending = false; AU.music('ending');
    const cs = collectStats(), bossesAll = [['균사 군주', S.bossDead], ['광맥 수호자', S.wardenDead], ['종지기 올빼미', S.owlDead], ['늪의 등롱지기', S.fenDead], ['화로지기', S.crabDead], ['월식의 흰 사슴', S.hartDead]];
    const pct = Math.round((cs.got + bossesAll.filter(b => b[1]).length) / (cs.total + bossesAll.length) * 100);
    let best = null; try { best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null'); } catch (e) { /* 무시 */ }
    const newTime = !best || S.time < best.time, newPct = !best || pct > best.pct;
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ time: best ? Math.min(best.time, S.time) : S.time, pct: best ? Math.max(best.pct, pct) : pct })); } catch (e) { /* 무시 */ }
    const full = pct >= 100;
    S.ended = true; S.endTime ??= S.time; S.endDeaths ??= S.deaths;   // 업적 판정용
    endInfo = { cs, pct, bosses: bossesAll, newTime: newTime && !!best, newPct: newPct && !!best, full, fx: {},
      lines: [GR.endLine('월식이 걷히고, 흰 사슴은 뿔에 걸어 두었던 달을 하늘에 돌려주었다.'),
        '달빛이 식은 재를 지나 숲까지 내려오자, 잠들어 있던 버섯들이 하나둘 불을 켠다.',
        '작은 나그네는 마지막 휴식처에 앉아 처음으로 아무것도 서두르지 않았다.',
        full ? '이제 숲에 불 꺼진 갓은 하나도 없다.' : '의자는 아직 따뜻했다. 나그네는 잠깐 졸았다.'] };
    saveGame();
  }
  const END_OPTS = [['explore', '계속 탐험하기'], ['title', '타이틀로'], ['cycle', '새 여정']];
  function endAct(a) {
    snd('select');
    if (a === 'cycle') { GR.open('cycle', 'ending'); return; }
    if (a === 'explore') { mode = 'play'; AU.room(room.id, art.themeKey); }
    else startTransition(() => { mode = 'title'; titleIdx = 0; room = null; AU.music('title'); });
  }
  function updateEnding() {
    const res = endT - END_EPI;
    if (res < 0) {   // 연출 중: 누르면 다음 문장, Shift를 꾹 누르고 있으면 결과로. 보스를 치던 손이 한 번 쉴 때까지는 누름을 세지 않음
      const hit = [consume('jump'), consume('confirm'), consume('attack')].some(Boolean), open = endT > 1 && endT >= endWait, dt = Math.max(0, endT - endWas); endWas = endT;
      if (!endOpen) { if (hit || held.jump || held.attack) endWait = endT + 0.4; else endOpen = open; }
      endSkip = held.dash ? endSkip + dt : 0; if (endSkip > 0.7) { endSkip = 0; endT = END_EPI; return; }
      if (hit && endOpen) endT = Math.min(END_EPI, END_BLOOM + END_LINE * (Math.floor(Math.max(-1, (endT - END_BLOOM) / END_LINE)) + 1));
      return;
    }
    if (res < 0.9) { consume('jump'); consume('confirm'); return; }
    if (consume('left') || consume('up')) { endIdx = (endIdx + END_OPTS.length - 1) % END_OPTS.length; snd('tick'); }
    if (consume('right') || consume('down')) { endIdx = (endIdx + 1) % END_OPTS.length; snd('tick'); }
    if (consume('jump') || consume('confirm')) endAct(END_OPTS[endIdx][0]);
  }
  // 화면 공간의 떠오르는 포자 빛 (상태 없이 시간으로 계산)
  function endSpores(t, n, alpha) {
    for (let i = 0; i < n; i++) {
      const sd = (i * 97.13) % 1, sp = 18 + ((i * 53.7) % 1) * 30;
      const y = VH + 20 - ((t * sp + i * 61) % (VH + 60)), x = ((i * 137.5) % VW) + Math.sin(t * 0.6 + i) * 18;
      const r = 1.2 + sd * 2.2, a = alpha * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 2.1)));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, `rgba(255,226,150,${a})`); g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    }
  }
  function wrapText(str, maxW) {
    str = TR(str);
    const out = []; let cur = '';
    for (const w of str.split(' ')) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur); return out;
  }
  // 에필로그 장면: 문장마다 하나씩 ① 군주가 잠듦 ② 버섯이 차례로 켜짐 ③ 나그네가 걸어와 의자에 앉음 ④ 남은 빛(다 모았으면 모두 켜짐)
  function endScene(e, time) {
    const E = endInfo, clamp = v => Math.max(0, Math.min(1, v)), L = i => e - i * END_LINE, gy = x => 436 + Math.sin(x * 0.011 + 0.6) * 7 + Math.sin(x * 0.05) * 1.6, KX = 236, BX = 700, K = 2;
    stageGround(gy, -12, 972, time, 7);
    // 하늘로 돌아간 달
    { const up = clamp((e - 0.6) / 3.2), my = 330 - 236 * (1 - (1 - up) ** 3), mx = KX + 40 + 30 * up; ctx.save(); ctx.translate(mx, my); halo(130, '#dfe6ff', 0.4 * clamp(e / 1.2)); ctx.globalAlpha *= clamp(e / 1.2); moonDisc(0, 0, 27, false, time); ctx.restore(); }
    // 흰 사슴: 다리를 접고 잠듦. 별 부스러기가 가라앉으며 옅어짐
    ctx.save(); ctx.translate(KX, gy(KX) + 3); ctx.scale(1.65, 1.65); litSprite(0, -50, 118, 14, () => drawHartBody({ x: -30, y: -66, w: 60, h: 66, vx: 0, vy: 0, t: 0, flash: 0, phase: 1, face: 1, state: 'sleep', moonless: true, pose: HART.sleep.slice() }, time), 'rgba(214,224,255,0.55)'); ctx.restore();
    const red = 1 - clamp((e - 1.5) / 5); if (red > 0) for (let i = 0; i < 40; i++) { const k = (rnd(i) + e * (0.06 + rnd(i + 50) * 0.06)) % 1; dots(hexA('#dfe6ff', 0.75 * red * Math.sin(k * Math.PI)), [[rnd(i + 9) * 520 - 10 + Math.sin(e + i) * 10, 200 + k * 236, 1.4 + rnd(i + 30) * 1.8]]); }
    // 버섯: 왼쪽부터 켜짐. 다 모으지 못했으면 마지막 하나는 꺼진 채
    const M = [[64, 1.7, -2], [96, 1.1, 1], [372, 1.4, 1], [404, 2.1, -2], [452, 1.2, 2], [560, 1.6, -1], [588, 1, 1], [842, 1.9, 2], [876, 1.2, -1], [918, 1.7, 1]];
    M.forEach(([x, k, l], i) => stageShroom(x, gy(x), k, i === M.length - 1 ? (E.full ? clamp((L(3) - 0.6) / 0.8) : 0) : clamp((L(1) - 0.2 - i * 0.28) / 0.6), time, l));
    // 휴식처와 나그네
    const y = gy(BX), w = 44, q = clamp((L(2) - 0.1) / 2), hx = 1010 - (1010 - BX) * q, sit = clamp((L(2) - 2.1) / 0.35);
    ctx.save(); ctx.translate(BX, y + 1); ctx.scale(K, K); drawRest({ x: -w / 2, y: -14, w }, time); ctx.restore();
    if (L(2) > 0) stageHero(hx, y + 1, K, -1, q < 1 ? 'run' : sit > 0 ? 'sit' : 'stand', time, { dist: (1010 - hx) / K, sit: sit * sit * (3 - 2 * sit), sx: 13 - w / 2, blur: 12, rim: 'rgba(255,240,205,0.6)' });
  }
  function drawEnding(time) {
    const t = endT, E = endInfo; if (!E) return;
    const clamp = v => Math.max(0, Math.min(1, v));
    // 1) 빛이 번짐: 아레나 위로 따뜻한 빛과 포자가 차오름
    if (t < END_BLOOM + 0.8) {
      const k = clamp(t / END_BLOOM), g = ctx.createRadialGradient(VW / 2, VH * 0.55, 10, VW / 2, VH * 0.55, 80 + 700 * k);
      g.addColorStop(0, `rgba(255,236,190,${0.9 * k})`); g.addColorStop(0.5, `rgba(255,210,140,${0.45 * k})`); g.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      endSpores(t * 1.6, 40, k);
      ctx.fillStyle = `rgba(255,246,225,${clamp((t - END_BLOOM + 0.9) / 0.9)})`; ctx.fillRect(0, 0, VW, VH);
    }
    // 2) 에필로그: 키아트 위로 천천히 다가가는 카메라 + 문장
    if (t >= END_BLOOM) {
      const e = t - END_BLOOM, ka = window.ART.keyart && window.ART.keyart();
      ctx.save(); ctx.globalAlpha = clamp(e / 1.2);
      ctx.fillStyle = '#04090b'; ctx.fillRect(0, 0, VW, VH);
      if (ka) { const z = 1.08 + Math.min(e, 30) * 0.006, iw = VW * z, ih = iw * ka.height / ka.width; ctx.drawImage(ka, (VW - iw) / 2, (VH - ih) / 2 - Math.min(e, 30) * 1.2, iw, ih); }
      const res = t - END_EPI;
      ctx.fillStyle = 'rgba(3,8,10,0.42)'; ctx.fillRect(0, 0, VW, VH);
      endScene(e, time);
      if (res > 0) { ctx.fillStyle = `rgba(3,8,10,${0.72 * clamp(res / 0.8)})`; ctx.fillRect(0, 0, VW, VH); }
      const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VW * 0.65); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
      endSpores(t, 34, 0.9);
      // 흰 화면에서 서서히 풀려남
      ctx.globalAlpha = 1; ctx.fillStyle = `rgba(255,246,225,${clamp(1 - e / 1.0) * clamp((t - END_BLOOM + 0.9) / 0.9)})`; ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
      if (res < 0) {
        const li = Math.min(3, Math.floor(e / END_LINE)), le = e - li * END_LINE;
        const a = clamp(le / 0.9) * clamp((END_LINE - le) / 0.7);
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.font = `28px ${DISPLAY}`; ctx.fillStyle = li === 3 && E.full ? UI.gold : UI.bone;
        ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 14 * RS;
        let ls = wrapText(E.lines[li], 720); if (ls.length === 2) ls = wrapText(E.lines[li], ctx.measureText(E.lines[li]).width / 2 + 50);   // 두 줄이면 길이를 비슷하게
        ls.forEach((s, j) => ctx.fillText(s, VW / 2, 500 + (j - (ls.length - 1)) * 36 + (1 - clamp(le / 0.9)) * 6));
        ctx.restore();
        ST.endHint(endSkip / 0.7, () => { endT = END_EPI; });
      } else drawEndResults(res);
    }
  }
  function drawEndResults(res) {
    const E = endInfo, clamp = v => Math.max(0, Math.min(1, v)), ease = v => 1 - Math.pow(1 - clamp(v), 3);
    ctx.save(); ctx.globalAlpha = clamp(res / 0.8); ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 16 * RS;
    ctx.fillStyle = UI.gold; ctx.font = `46px ${DISPLAY}`; ctx.fillText('흰 사슴이 잠들었다', VW / 2, 104 - (1 - ease(res / 0.8)) * 10);
    ctx.shadowBlur = 0;
    flourish(VW / 2, 124, 190 * ease(res / 1.0), UI.bone);
    // 숫자가 차오르는 기록
    const cnt = (v, i) => v * ease((res - 0.5 - i * 0.18) / 1.1);
    const tm = cnt(S.time, 0), m = Math.floor(tm / 60), s = Math.floor(tm % 60);
    const stats = [[`${m}:${String(s).padStart(2, '0')}`, '플레이 시간', E.newTime], [String(Math.round(cnt(S.deaths, 1))), '쓰러진 횟수'],
      [`${Math.round(cnt(E.cs.got, 2))} / ${E.cs.total}`, '수집'], [`${Math.round(cnt(E.pct, 3))}%`, '완료율', E.newPct]];
    stats.forEach(([v, l, rec], i) => {
      const x = VW / 2 + (i - 1.5) * 190, a = clamp((res - 0.4 - i * 0.18) / 0.5);
      ctx.globalAlpha = a;
      ctx.font = `38px ${DISPLAY}`; ctx.fillStyle = UI.bone; ctx.fillText(v, x, 200);
      ctx.font = `14px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.6)'; ctx.fillText(l, x, 226);
      if (rec && res > 1.8) { ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = UI.gold; ctx.fillText('새 기록', x, 158); }
    });
    // 보스 인장: 쓰러뜨린 보스는 불이 켜짐
    ctx.globalAlpha = clamp((res - 1.4) / 0.5);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = 'rgba(236,228,204,0.5)'; ctx.fillText('잠재운 수호자', VW / 2, 272);
    E.bosses.forEach(([name, done], i) => {
      const x = VW / 2 + (i - (E.bosses.length - 1) / 2) * 142, on = done && res > 1.6 + i * 0.25;
      if (on && !E.fx['b' + i]) { E.fx['b' + i] = true; snd('ready'); }
      if (on) { const g = ctx.createRadialGradient(x, 306, 0, x, 306, 26); g.addColorStop(0, 'rgba(242,195,91,0.45)'); g.addColorStop(1, 'rgba(242,195,91,0)'); ctx.fillStyle = g; ctx.fillRect(x - 26, 280, 52, 52); }
      knot(x, 306, on ? 7 : 5, on ? UI.gold : 'rgba(236,228,204,0.25)', on);
      ctx.font = `15px ${DISPLAY}`; ctx.fillStyle = on ? UI.bone : 'rgba(236,228,204,0.35)'; ctx.fillText(done ? name : '? ? ?', x, 340);
    });
    ctx.globalAlpha = clamp((res - 2.6) / 0.6);
    // 버튼 (클릭 / ←→ + Z)
    END_OPTS.forEach(([a, label], i) => {
      const bw = 200, bx = VW / 2 - END_OPTS.length * 110 + 10 + i * 220, by = 418, sel = i === endIdx;
      ctx.fillStyle = sel ? 'rgba(242,195,91,0.16)' : 'rgba(236,228,204,0.05)'; roundRect(bx, by, bw, 40, 9); ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(242,195,91,0.75)' : 'rgba(236,228,204,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.font = `19px ${DISPLAY}`; ctx.fillStyle = sel ? '#fff' : 'rgba(236,228,204,0.75)'; ctx.fillText(label, bx + bw / 2, by + 27);
      if (res > 0.9) zone(bx, by, bw, 40, () => { endIdx = i; endAct(a); }, () => { if (endIdx !== i) { endIdx = i; snd('tick'); } });
    });
    ctx.restore();
  }
  function render(time) {
    rdt = Math.max(0, Math.min(0.05, time - lastRT)); lastRT = time;
    uiT = time;
    clickZones = [];
    fitCanvas();
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    if (document.body.dataset.mode !== mode) document.body.dataset.mode = mode;   // 터치 단추는 플레이 중에만 (index.html의 CSS)
    // 터치 대시 버튼은 대시를 얻은 뒤에만
    if (dashBtn) dashBtn.style.visibility = mode === 'title' || !S || !S.dash ? 'hidden' : '';
    if (skillBtn) skillBtn.style.visibility = S && (S.ember || S.vine) ? '' : 'hidden'; if (shadeBtn) shadeBtn.style.visibility = S && S.shade ? '' : 'hidden';
    if (mode === 'title' || !room) { INK = '#10201e'; RIM = 'rgba(200,255,232,0.75)'; drawTitle(time); }
    else {
      const covered = mode === 'ending' && endT >= END_BLOOM + 1.3 || ST.covers() || mode === 'shop';   // 에필로그가 화면을 다 덮은 뒤에는 방을 그리지 않음
      if (!covered) {
        const Z = PF.shake ? rageZoom() || ST.zoom() : ST.zoom(); ctx.save(); if (Z) { ctx.translate(Z.x, Z.y); ctx.scale(Z.z, Z.z); ctx.translate(-Z.x, -Z.y); }
        drawWorld(time); if (mode !== 'ending') { drawCome(time); drawRage(time); drawDying(time); } ctx.restore();
      }
      if (P.dead && mode === 'play') drawDeath();
      if (!covered) { drawHUD(); WB.hud(time); drawCheer(); }
      if (mode === 'map') drawMap();
      else if (mode === 'bench') drawBench();
      else if (mode === 'thread') drawThread(time);
      else if (mode === 'pause') drawPause();
      else if (mode === 'ending') drawEnding(time);
      ST.drawUI(time); GR.drawUI(time);
    }
    PF.draw(time);
    if (transition) {
      const a = transition.phase === 'out' ? transition.t / 0.16 : 1 - transition.t / 0.2;
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(1, a))})`; ctx.fillRect(0, 0, VW, VH);
    }
  }

  // ───────────── 조작감 튜닝 패널 ─────────────
  // 현재 값으로 점프를 시뮬레이션해서 높이·거리를 계산 (레벨 길막힘 경고용)
  function simulateJump() {
    const g0 = pGrav(), dt = 1 / 240;
    let vy = -pJump(), y = 0, t = 0, peak = 0;
    while (t < 3) {
      let g = g0;
      if (vy > 0) g *= TUNE.fallMul; else if (Math.abs(vy) < 140) g *= 1 - TUNE.apexHang;
      vy = Math.min(TUNE.maxFall, vy + g * dt); y += vy * dt; t += dt;
      peak = Math.min(peak, y);
      if (y >= 0 && vy > 0) break;
    }
    const air = t + TUNE.coyote;
    return { height: -peak / T, dist: TUNE.run * air / T, dashDist: TUNE.dashV * TUNE.dashT / T, air: t };
  }
  let tuneEl = null;
  function buildTune() {
    tuneEl = document.getElementById('tune');
    if (!tuneEl) return;
    const presets = Object.keys(TUNE_PRESETS).map(k => `<button type="button" data-preset="${k}">${k}</button>`).join('');
    const rows = TUNE_DEFS.map(([k, label, min, max, st, def, unit, desc]) => `
      <label class="tr" data-row title="${desc}">
        <span class="tl">${label}<small>${desc}</small></span>
        <output id="tv-${k}"></output>
        <input type="range" id="tune-${k}" min="${min}" max="${max}" step="${st}">
      </label>`).join('');
    tuneEl.innerHTML = `<div class="box">
      <div class="th"><b>설정</b><button type="button" id="tune-close" aria-label="닫기">✕</button></div>
      <div class="tabs" role="tablist">${['게임', '소리', '조작', '접근성', '고급'].map(k => `<button type="button" data-go="${k}">${k}</button>`).join('')}</div>
      <div class="tbody">
      <section data-tab="게임">
      <div class="tsec">난이도</div>
      <div class="seg wide" id="diff-btns" data-row data-live>${Object.keys(DIFFS).map(k => `<button type="button" data-diff="${k}">${k}</button>`).join('')}</div>
      <p class="tnote" id="diff-desc"></p>
      ${PF.html.screen()}</section>
      <section data-tab="소리">
      <label class="tr" data-row><span class="tl">음악</span><output id="vv-music"></output><input type="range" id="vol-music" min="0" max="1" step="0.05"></label>
      <label class="tr" data-row><span class="tl">효과음</span><output id="vv-sfx"></output><input type="range" id="vol-sfx" min="0" max="1" step="0.05"></label>
      <label class="tr" data-row><span class="tl">환경음</span><output id="vv-amb"></output><input type="range" id="vol-amb" min="0" max="1" step="0.05"></label>
      </section>
      <section data-tab="조작">
      <div class="kr" id="tune-odd" data-row hidden><span>조작감 값이 바뀌어 있어요<small>예전에 조절한 점프·대시 값이에요</small></span><button type="button" id="tune-back">처음대로</button></div>
      <div class="tkeys"><div class="tsec">키보드 · 마우스</div><div class="tp" id="key-sets" data-row>${Object.keys(KEYSETS).map(k => `<button type="button" data-keyset="${k}">${k}</button>`).join('')}</div>
      ${Object.entries(ACTIONS).map(([a, n]) => `<div class="kr" data-row><span>${n}</span><output id="key-${a}"></output><button type="button" data-bind="${a}">바꾸기</button></div>`).join('')}
      <div class="kr" data-row><span>마우스 공격 방향</span><div class="seg" data-live><button type="button" data-aim="1">포인터 쪽</button><button type="button" data-aim="">방향키</button></div></div>
      <p class="tnote" id="key-msg"></p></div>
      ${PF.html.pad()}
      </section>
      <section data-tab="접근성">${PF.html.access()}
      </section>
      <section data-tab="고급">
      <div class="tsec">사운드 테스트</div>
      <div class="tp" data-row><select id="snd-track">${Object.keys(TRACK_NAMES).map(k => `<option value="${k}">${TRACK_NAMES[k]}</option>`).join('')}</select>
        <button type="button" id="snd-play">▶ 듣기</button><button type="button" id="snd-stop">■ 원래 곡</button></div>
      <div class="tp tsfx" data-row>${SFX_TEST.map(([k, n]) => `<button type="button" data-sfx="${k}">${n}</button>`).join('')}</div>
      <div class="tsec">조작감</div>
      <div class="tp" data-row>${presets}</div>
      <div id="tune-read" class="tread"></div>
      ${rows}
      <div class="tp" data-row><button type="button" id="tune-copy">값 복사</button><span id="tune-msg"></span></div>
      </section></div>
      <p class="tfoot">방향키로 고르고 Enter로 바꿔요 · Q E 칸 이동 · Esc 닫기</p></div>`;
    tuneEl.querySelector('#tune-back').addEventListener('click', () => { tuneDefaults(); saveTune(); refreshTune(); snd('select'); });
    for (const [k, , , , , , unit] of TUNE_DEFS) {
      const inp = tuneEl.querySelector('#tune-' + k);
      inp.addEventListener('input', () => { TUNE[k] = parseFloat(inp.value); saveTune(); refreshTune(); });
    }
    const showDiff = () => {
      tuneEl.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('on', b.dataset.diff === diffName));
      tuneEl.querySelector('#diff-desc').textContent = DIFFS[diffName].desc + ' (보스 체력은 다음 보스전부터)';
    };
    tuneEl.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { setDifficulty(b.dataset.diff); showDiff(); snd('select'); }));
    showDiff(); PF.onDiff = showDiff;
    tuneEl.querySelector('#snd-play').addEventListener('click', () => { AU.init(); previewing = true; AU.music(tuneEl.querySelector('#snd-track').value); });
    tuneEl.querySelector('#snd-stop').addEventListener('click', restoreMusic);
    tuneEl.querySelectorAll('[data-sfx]').forEach(b => b.addEventListener('click', () => { AU.init(); AU.sfx(b.dataset.sfx, 0, 1); }));
    for (const k of ['music', 'sfx', 'amb']) {
      const inp = tuneEl.querySelector('#vol-' + k);
      inp.value = AU.vol[k];
      const show = () => { tuneEl.querySelector('#vv-' + k).textContent = Math.round(AU.vol[k] * 100) + '%'; };
      inp.addEventListener('input', () => { AU.init(); AU.setVolume(k, parseFloat(inp.value)); show(); if (k === 'sfx') snd('jump'); });
      show();
    }
    tuneEl.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      tuneDefaults(); Object.assign(TUNE, TUNE_PRESETS[b.dataset.preset]); saveTune(); refreshTune();
    }));
    // 조작 키: 바꾸기를 누르면 다음에 누르는 키(또는 마우스 단추)로
    const KEYMSG = '바꾸기를 누른 뒤 원하는 키나 마우스 단추를 누르세요. 이미 쓰던 키를 고르면 서로 바뀌어요.', keyMsg = t => { tuneEl.querySelector('#key-msg').textContent = t || KEYMSG; };
    const showKeys = () => {
      for (const a in ACTIONS) tuneEl.querySelector('#key-' + a).textContent = [...new Set(binds[a].map(keyName))].join(' · ');
      tuneEl.querySelectorAll('[data-bind]').forEach(b => { b.textContent = '바꾸기'; b.classList.remove('on'); });
      tuneEl.querySelectorAll('[data-keyset]').forEach(b => b.classList.toggle('on', JSON.stringify(KEYSETS[b.dataset.keyset]) === JSON.stringify(binds)));
    };
    tuneEl.querySelectorAll('[data-keyset]').forEach(b => b.addEventListener('click', () => { capture = null; binds = cloneKeys(KEYSETS[b.dataset.keyset]); for (const k in lastCode) delete lastCode[k]; saveKeys(); showKeys(); keyMsg(); snd('select'); }));
    tuneEl.querySelectorAll('[data-bind]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.bind; showKeys(); b.textContent = '취소: Esc'; b.classList.add('on'); keyMsg(`${ACTIONS[a]}에 쓸 키를 누르세요…`);
      capture = code => { const ok = rebind(a, code); showKeys(); keyMsg(ok ? `${ACTIONS[a]}: ${keyName(code)}` : code === 'Escape' ? '' : `${keyName(code)} 키는 메뉴에 쓰여서 고를 수 없어요.`); if (ok) snd('select'); };
    }));
    tuneEl.addEventListener('pointerdown', e => { if (!capture || !e.target.closest('.kr button.on')) { if (capture && e.pointerType === 'mouse') { e.preventDefault(); e.stopPropagation(); const f = capture; capture = null; f('Mouse' + e.button); swallow = true; } } }, true);
    const showAim = () => tuneEl.querySelectorAll('[data-aim]').forEach(b => b.classList.toggle('on', !!b.dataset.aim === aimOn));
    tuneEl.querySelectorAll('[data-aim]').forEach(b => b.addEventListener('click', () => { setAim(!!b.dataset.aim); showAim(); snd('select'); })); showAim();
    let swallow = false; tuneEl.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } else if (e.detail > 0 && e.target.tagName === 'BUTTON') e.target.blur(); }, true);
    tuneEl.addEventListener('contextmenu', e => e.preventDefault());
    tuneEl.addEventListener('change', e => { if (e.target.type === 'range') e.target.blur(); });   // 만진 뒤 바로 게임을 이어서 할 수 있게
    showKeys(); keyMsg();
    tuneEl.querySelector('#tune-close').addEventListener('click', () => toggleTune(false));
    tuneEl.querySelector('#tune-copy').addEventListener('click', () => {
      const txt = JSON.stringify(TUNE, (key, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v, 1);
      const msg = tuneEl.querySelector('#tune-msg');
      navigator.clipboard?.writeText(txt).then(() => { msg.textContent = '복사됨'; }, () => { msg.textContent = '복사가 막혀 있어요'; });
    });
    PF.bindPanel(tuneEl);
    refreshTune();
  }
  function refreshTune() {
    if (!tuneEl) return;
    tuneEl.querySelector('#tune-odd').hidden = PF.DEV || TUNE_DEFS.every(d => Math.abs(+TUNE[d[0]] - d[5]) < 1e-6);
    for (const [k, , , , st, , unit] of TUNE_DEFS) {
      const inp = tuneEl.querySelector('#tune-' + k);
      inp.value = TUNE[k];
      const dec = st < 0.01 ? 3 : st < 1 ? 2 : 0;
      tuneEl.querySelector('#tv-' + k).textContent = (+TUNE[k]).toFixed(dec) + (unit ? ' ' + unit : '');
    }
    // 지금 값과 정확히 같은 프리셋에 불 켜기 (슬라이더를 만지면 꺼짐)
    tuneEl.querySelectorAll('[data-preset]').forEach(b => {
      const want = {}; for (const d of TUNE_DEFS) want[d[0]] = d[5]; Object.assign(want, TUNE_PRESETS[b.dataset.preset]);
      const on = TUNE_DEFS.every(d => Math.abs(+TUNE[d[0]] - +want[d[0]]) < 1e-6);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    const r = simulateJump();
    const warn = [];
    if (r.height < 3.2) warn.push('점프가 3칸보다 낮으면 일부 발판에 못 올라가요');
    if (r.dist >= 8.3) warn.push('대시 없이 가시 구덩이(9칸)를 건널 수 있어서 길막힘이 풀려요');
    if (r.dist + r.dashDist < 9.5) warn.push('대시를 써도 가시 구덩이를 건너기 빠듯해요');
    tuneEl.querySelector('#tune-read').innerHTML =
      `<div>점프 높이 <b>${r.height.toFixed(1)}칸</b> · 체공 <b>${r.air.toFixed(2)}초</b></div>` +
      `<div>제자리 점프 가로 거리 <b>${r.dist.toFixed(1)}칸</b> · 대시 거리 <b>${r.dashDist.toFixed(1)}칸</b></div>` +
      warn.map(w => `<div class="twarn">⚠ ${w}</div>`).join('');
  }
  const TRACK_NAMES = { title: '타이틀', rest: '휴식처', forest: '숲', fungus: '버섯 동굴', dusk: '황혼 협곡', stone: '돌 굴뚝', grove: '이끼 정원',
    royal: '왕궁', mine: '광산', crystal: '수정 동굴', boss: '보스전', warden: '수호자전', owl: '종탑전', sky: '바람 고원', fen: '반딧불 늪', keeper: '등롱지기전', ember: '잿불 심층', frost: '서리별 정원', crab: '화로지기전', hart: '흰 사슴전', ending: '엔딩' };
  const SFX_TEST = [['jump', '점프'], ['djump', '이단 점프'], ['land', '착지'], ['step', '발소리'], ['swing', '공격'], ['hit', '타격'], ['clink', '막힘'],
    ['dash', '대시'], ['pogo', '튕기기'], ['hurt', '피격'], ['heal', '회복'], ['shard', '조각'], ['boom', '폭발'], ['roar', '포효'], ['toll', '종소리'], ['feather', '깃털'], ['item', '아이템'], ['ability', '능력']];
  Object.assign(TRACK_NAMES, { echo: '메아리 뿌리굴', kiln: '옹기골', moon: '겹달 골짜기', memory: '기억의 회랑', rush: '회랑 겨루기', kilnBoss: '옹기골 겨루기', moonBoss: '겹달 겨루기' });   // 영어 이름은 audio.js의 MORE_EN
  let previewing = false;
  // 미리 듣기 뒤 지금 상황에 맞는 곡으로 되돌리기
  function restoreMusic() {
    previewing = false;
    if (mode === 'title') AU.music('title');
    else if (mode === 'ending') AU.music('ending');
    else if (boss && !['sleep', 'dead'].includes(boss.state)) AU.music('boss');
    else if (warden && !['sleep', 'dead'].includes(warden.state)) AU.music('warden');
    else if (owl && !['sleep', 'dead'].includes(owl.state)) AU.music('owl');
    else if (keeper && !['sleep', 'dead'].includes(keeper.state)) AU.music('keeper');
    else if (crab && !['sleep', 'dead'].includes(crab.state)) AU.music('crab');
    else if (hart && !['sleep', 'dead'].includes(hart.state)) AU.music('hart');
    else if (MB.awake()) AU.music(MB.awake());
    else if (room) AU.room(room.id, art.themeKey);
  }
  let tuneFrom = false;
  function toggleTune(force) {
    if (!tuneEl) buildTune();
    if (!tuneEl) return;
    const open = force ?? tuneEl.hidden, was = !tuneEl.hidden;
    tuneEl.hidden = !open;
    if (!PF.DEV && open !== was) { if (open && mode === 'play') { mode = 'pause'; pauseIdx = 0; tuneFrom = true; } else if (!open && tuneFrom) { if (mode === 'pause') mode = 'play'; tuneFrom = false; } }   // 놀다가 열면 멈춰 두었다가, 닫으면 바로 이어서 (?dev에서는 멈추지 않고 만져 보기)
    if (open) refreshTune();
    else { capture = null; if (previewing) restoreMusic(); }
    if (open !== was) PF.panelShown(open);
  }
  const dashBtn = document.querySelector('#touch [data-a="dash"]'), skillBtn = document.querySelector('#touch [data-a="skill"]'), shadeBtn = document.querySelector('#touch [data-a="shade"]');

  // ───────────── 이야기 (story.js) ─────────────
  // 인물·부탁·기억·도입·뒷이야기·기록장. 여기서는 상태와 그리기 도구만 건네줌. ctx는 그리는 중에 바뀌므로 늘 G.ctx로 읽음
  const ST = window.STORY.create({
    P, held, pressed, consume, snd, burst, cam, zone, hints, panel, knot, roundRect, wrap: wrapText, lab, shadow, FONT, DISPLAY, sys: PF.sys, textScale: () => PF.opt.text, get TOUCH() { return TOUCH; }, END_EPI, drawRest, stageGround, stageHero, stageShroom, coming, dying, dieQ, nearBench,
    draw: { mass, limb, poly, ell, dots, strokes, halo, litSprite, hexA, rnd, toadstool, INK },
    get S() { return S; }, get room() { return room; }, get ctx() { return ctx; }, get mode() { return mode; }, set mode(v) { mode = v; }, get endT() { return endT; }, set endT(v) { endT = v; }, get endInfo() { return endInfo; }, get transition() { return transition; }, get echo() { return echo; }, get fight() { return fight; }, get phase() { return phase; }, get embers() { return embers; }, get hums() { return hums; }, get grid() { return grid; }, get WB() { return WB; }, get popupOn() { return !!popup; },
    shop() { GR.open('shop'); }, get relics() { return GR.relics; }, bossLine: k => GR.bossLine(k), bosses: bossList, save: saveGame, popup: showPopup, banner: showBanner, flip(v) { lightFlip = v; }, on(g, f) { const was = ctx; ctx = g; try { f(); } finally { ctx = was; } },
  });

  // ───────────── 루프 ─────────────
  let last = performance.now(), acc = 0;
  // 화면 한 프레임만큼 게임을 진행. 물리 단계가 한 번도 안 돈 프레임(120Hz 이상 모니터에서 생김)에는
  // 방금 누른 입력을 지우지 않고 다음 단계로 넘겨야 점프·공격이 씹히지 않는다.
  function advance(dt) {
    handleMenus();
    acc += dt;
    let ran = false;
    while (acc >= STEP) { step(STEP); acc -= STEP; ran = true; }
    if (ran) for (const k in pressed) pressed[k] = false;
  }
  // 느린 기기에서는 해상도를 한 단계씩 낮춰 부드러움을 지킴
  let slowN = 0, slowSum = 0;
  function watchSpeed(ms) {
    if (ms > 250 || document.hidden || RS <= 1) { slowN = slowSum = 0; return; }
    slowSum += ms; if (++slowN < 90) return;
    if (slowSum / slowN > 24) rsCap = Math.max(1, RS - 0.5);
    slowN = slowSum = 0;
  }
  function frame(now) {
    watchSpeed(now - last);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!manual) advance(dt);
    moodTick(dt);
    render(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // platform.js에 건네주는 도구
  PF.attach({
    WD, P, UI, FONT, DISPLAY, VW, VH, AU, STAGES, COLLECTIBLES, BIG_N, HEAL_COST, held, pressed, press, release, consume, snd, wake: audioInit, stageOf, newSave, loadSave, toggleTune, begin: beginGame,
    panel, flourish, thread, knot, roundRect, keycap, hints, zone, clearZones() { clickZones = []; }, get ctx() { return ctx; },
    get mode() { return mode; }, get S() { return S; }, get room() { return room; }, get shake() { return shake; }, get busy() { return !!transition; }, get touch() { return TOUCH; }, get echo() { return !!echo; }, get difficulty() { return diffName; }, DIFFS, setDifficulty, mouse: () => mouseUser(), get enemies() { return enemies; }, get bouncers() { return bouncers; }, get popup() { return popup; }, get talking() { return ST.caps.length > 0; }, get topBusy() { return !!(banner || tip && tip.on); }, get fighting() { return !!activeBoss(); }, capturing: () => !!capture,
    setInput(touch, d) { TOUCH = touch; if (d === 'pad') atkBy = 'pad'; else if (atkBy === 'pad') atkBy = null; }, setSharp(v) { rsCap = v; },
    pause() { mode = 'pause'; pauseIdx = 0; for (const k in held) held[k] = false; },
  });
  // ───────────── 2·3스테이지에 이어지는 방 (src/world-b.js): 엔진 쪽 도구를 넘겨 줌 ─────────────
  const EB = {
    P, SOLID, VW, VH, INK, SUN, MOON, UI, FONT, DISPLAY, MON, HYPHA, RAGE, ECHO, get TOUCH() { return TOUCH; }, TUNE, SND, AU, cam, held, STEP, MAXFALL,
    get ctx() { return ctx; }, set ctx(v) { ctx = v; }, get room() { return room; }, get grid() { return grid; }, get S() { return S; }, get art() { return art; }, get phase() { return phase; }, get windT() { return windT; }, get mode() { return mode; }, get rdt() { return rdt; }, get RS() { return RS; },
    get enemies() { return enemies; }, get projs() { return projs; }, set projs(v) { projs = v; }, get embers() { return embers; }, get parts() { return parts; }, get braz() { return braz; }, get transition() { return transition; }, get echo() { return echo; }, set echoNext(v) { echoNext = v; }, get lightFlip() { return lightFlip; },
    shake(n) { shake = Math.max(shake, n); }, freeze(n) { freeze = Math.max(freeze, n); }, consumeUp() { pressed.up = false; }, rideReset() { P.lastRing = null; },
    snd, burst, splash, hurt, hazardHit, moveX, moveY, tileAt, solidAt, boxFree, overlap, cx, cy, TL, has, lab, nailDamage, killEnemy, GRAV, BHP, COMBOS, COME, DIE, POSE, WALL_PAD, awaken, comeStep, enrage, rageStep, dyingFall, dyingStep, defeat, nextMove, ragePose, isHot, teleC, blink, threads, addCol, dieA,
    get waves() { return waves; }, set lightFlip(v) { lightFlip = v; }, jelly(b, f) { squish = jelly(b, b.flash > 0, 1.7); f(); squish = 0; }, dropShards, slashSpark, impact, startTransition, loadRoom, resetPlayer, saveGame, showBanner, showPopup, addGauge, bossList, windAt, bars, hideTip() { tip = null; },
    mass, form, poly, ell, limb, strokes, dots, halo, halo2, spore, hypha, blade, at, ease, toadstool, flameAt, lerp, hexA, hints, keycap, panel, roundRect, thread, knot, shadow, litSprite, PROP,
  };
  const WB = WD.attachB(EB), MB = WD.attachMid(EB);   // MB: 중간 보스 둘 (src/foes-b.js)

  // ───────────── 성장: 소포 보관소 · 칼 기술 · 모은 것 · 새 여정 (src/growth.js) ─────────────
  const GR = window.GROWTH.create({
    P, held, pressed, consume, snd, burst, cx, cy, overlap, has, addGauge, GAUGE_HIT, COLLECTIBLES, PAUSE_OPTS, FONT, DISPLAY, panel, hints, zone, roundRect, wrap: wrapText, lab, amulet, stageOf, makeEnemy, newSave, save: saveGame, tile: tileAt, solid: solidAt, bosses: bossList,
    draw: { mass, poly, ell, dots, strokes, halo, limb, hexA, INK },
    get S() { return S; }, get ctx() { return ctx; }, get room() { return room; }, get mode() { return mode; }, set mode(v) { mode = v; }, get projs() { return projs; }, get enemies() { return enemies; }, get items() { return items; }, get TOUCH() { return TOUCH; }, get transition() { return transition; }, get time() { return uiT; }, get easy() { return DIFF.hp < 1; },
    boss: k => ({ boss, warden, owl, keeper, crab, hart })[k], freeze(n) { freeze = Math.max(freeze, n); }, popup(a, b, t) { showPopup(a, b); if (t) popup.t = t; }, go: startTransition, figure: (...a) => ST.figure(...a), knot, intro: c => ST.intro(c),
    start(s) { S = s; resetPlayer(); loadRoom(WD.startRoom, { x: S.bench.x, y: S.bench.y }); mode = 'play'; saveGame(); },
  });
  { const was = WB.scarf; WB.scarf = () => GR.scarf(was); }

  // 테스트·디버그용 훅
  window.__game = {
    GR,
    ST,
    WB, MB, bossList, ECHO, mapView, mapScale,
    P, held, pressed, lastSafe,
    get S() { return S; }, get mode() { return mode; }, set mode(v) { mode = v; }, startEnding, get endT() { return endT; }, set endT(v) { endT = v; }, get endInfo() { return endInfo; },
    get room() { return room; }, get grid() { return grid; }, get enemies() { return enemies; },
    get boss() { return boss; }, get warden() { return warden; }, get owl() { return owl; }, get keeper() { return keeper; }, get crab() { return crab; }, get hart() { return hart; }, get cols() { return cols; }, get fight() { return fight; }, get chase() { return chase; }, get moons() { return moons; }, get jets() { return jets; }, get windT() { return windT; }, get icicles() { return icicles; }, cyc, STAGES, stageOf, ghost, get projs() { return projs; }, get waves() { return waves; }, render, get windT() { return windT; }, windAt: (x, y, g) => windAt(x, y, g), get items() { return items; },
    set manual(v) { manual = v; }, advance,
    newGame, loadRoom, saveGame, loadSave, resetPlayer, drawCrab, drawHart, openDoor,
    clearEnemies() { enemies = []; },
    get plants() { return art.plants; }, hurtBox: { boss: bossHurt, hart: hartHurt }, HUGE, benchLayout, pose, enrage, RAGE, defeat, DIE, COME, comeQ, drawShot: { proj: drawProj, wave: drawWave }, drawProp: { item: drawItem, rest: drawRest, bouncer: drawBouncer, amulet }, drawFoe: { boss: drawBoss, warden: drawWardenBody, owl: drawOwlBody, keeper: drawKeeperBody, crab: drawCrabBody, hart: drawHartBody }, get banner() { return banner; }, spitPump, drawEnemy, cam, canvas: cv, get RS() { return RS; }, set rsCap(v) { rsCap = v; },
    PF, L10N: window.L10N, PAUSE_OPTS, get titleIdx() { return titleIdx; }, get pauseIdx() { return pauseIdx; }, get clickZones() { return clickZones; }, get shake() { return shake; }, set shake(v) { shake = v; },
    TUNE, TUNE_PRESETS, tuneDefaults, simulateJump, toggleTune, AU, setDifficulty, DIFFS, get difficulty() { return diffName; },
    cancelTransition() { transition = null; freeze = 0; slowT = 0; banner = null; popup = null; },
    frames(n) { for (let i = 0; i < n; i++) { handleMenus(); step(STEP); step(STEP); for (const k in pressed) pressed[k] = false; } },
    get embers() { return embers; }, get braz() { return braz; }, get phase() { return phase; }, ringTarget, SKILLS, migrate, newSave, BIG, get tide() { return tide; }, get twist() { return twist; }, get cheer() { return cheer; }, get echo() { return echo; }, echoSpot, slotCap, get popup() { return popup; }, get haze() { return haze; }, get surges() { return surges; }, get tip() { return tip; }, get sky() { return sky; },
    signs, bigMove, showBanner, mapScale, mapView, set tip(v) { tip = v; },
    get art() { return art; }, windAt, busyRects, get wisps() { return wisps; },
    get hums() { return hums; }, get rings() { return rings; }, get sleeps() { return sleeps; }, get humGates() { return humGates; }, get fakes() { return fakes; }, laterMarks, threadStops, threadView, threadRide, threadOpen, drawMon: MON,
    press, release, rebind, lab, setAim, mouseUser, get aim() { return { on: aimOn, at: aimAt, by: atkBy }; }, set aim(v) { aimAt = v.at; atkBy = v.by; }, actOf, KEYSETS, get binds() { return binds; }, set binds(v) { binds = cloneKeys(v); },
  };
})();
