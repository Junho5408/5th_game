// 게임패드 · 저장 칸 · 전체 화면 · 설정 · 업적 · 제작 정보
// game.js가 끝에서 PLATFORM.attach(host)로 자기 도구(상태, 그리기 함수)를 건네주고, 이 파일은 그것만 씀.
// 저장소 이름: sporewood-save-v1(1번 칸, 예전 저장 그대로) · sporewood-slot2-v1 · sporewood-slot3-v1 · sporewood-slot-v1(고른 칸) · sporewood-opts-v1 · sporewood-pad-v1 · sporewood-ach-v1
(function () {
  'use strict';
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } },
    json(k, d) { try { return JSON.parse(LS.get(k)) || d; } catch (e) { return d; } },
  };
  // 설치판(desktop/)이 window.sporeDesk를 주면 저장을 파일에도 남기고, 켤 때 그 파일에서 되살림. 없으면 아무 일도 하지 않음 (브라우저 저장만)
  //   sporeDesk = { load() → 글|null, save(글), unlock(업적 id), quit() }
  const DESK = window.sporeDesk || null;
  if (DESK) try { for (const [k, v] of Object.entries(JSON.parse(DESK.load() || '{}'))) if (/^sporewood-/.test(k) && typeof v === 'string') LS.set(k, v); if (window.L10N && LS.get('sporewood-lang-v1')) window.L10N.set(LS.get('sporewood-lang-v1')); } catch (e) { /* 파일이 깨졌으면 브라우저 저장으로 */ }
  function mirror() {
    if (DESK) try { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sporewood-/.test(k)) o[k] = localStorage.getItem(k); } DESK.save(JSON.stringify(o)); } catch (e) { /* 다음 저장 때 다시 */ }
  }
  addEventListener('pagehide', mirror); addEventListener('visibilitychange', () => { if (document.hidden) mirror(); });
  let G = null;   // game.js가 건네준 도구. 화면 그림은 window.UIK(src/ui.js)
  const DEV = /[?&#]dev\b/.test(location.search + location.hash);   // 주소에 ?dev를 붙이면 만드는 사람용 '고급' 칸이 보임
  const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;   // 기기에서 움직임 줄이기를 켜 둔 사람

  // ───────────── 설정값 ─────────────
  const OPT_KEY = 'sporewood-opts-v1';
  const opt = Object.assign({ shake: calm ? 0.4 : 1, flash: calm ? 0.35 : 1, text: 1, healTap: false, rumble: 1, glyph: 'auto', dead: 0.3, sharp: 2, tips: 'first', speed: 1 }, LS.json(OPT_KEY, {}));
  function setOpt(k, v) { opt[k] = v; LS.set(OPT_KEY, JSON.stringify(opt)); mirror(); applyOpt(k); }
  function applyOpt(k) { if (G && (!k || k === 'sharp')) G.setSharp(opt.sharp); if (k === 'healTap') healOn = false; }
  // 글자 크게: PF.big(true) ~ PF.big(false) 사이에 정한 글꼴만 커짐 (안내 글·대화). 상자 너비는 measureText로 재므로 함께 늘어남
  let bigOn = 1; const fd = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font'), grown = new Map();
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', { configurable: true, enumerable: true, get: fd.get, set(v) {
    if (bigOn === 1) return fd.set.call(this, v);
    const k = bigOn + v; let f = grown.get(k); if (!f) grown.set(k, f = v.replace(/([\d.]+)px/, (m, n) => +(n * bigOn).toFixed(1) + 'px')); fd.set.call(this, f);
  } });
  const big = on => { bigOn = on ? opt.text : 1; };
  // 메뉴·설정·기록장의 글: 자리가 정해진 화면이라 조금 덜 키움. n이 큰 제목은 그대로
  const textK = (n = 13) => bigOn !== 1 || n > 24 ? 1 : 1 + (opt.text - 1) * (n > 17 ? 0.45 : G && G.touch ? 0.5 : 0.8);

  // ───────────── 게임패드 ─────────────
  // 표준 매핑(0 아래 1 오른쪽 2 왼쪽 3 위 / 4·5 어깨 / 6·7 방아쇠 / 8 Select 9 Start / 12~15 십자키). 100~103은 왼쪽 스틱을 단추처럼 본 것
  const PAD_KEY = 'sporewood-pad-v1', PAD_DEF = { jump: [0], attack: [2], dash: [1, 7], skill: [3], shade: [4], heal: [6, 5], journal: [11] };
  const PAD_NAME = { jump: '점프', attack: '공격', dash: '대시', skill: '기술 (불씨, 덩굴)', shade: '달그림자', heal: '회복 (꾹)', journal: '기록장' };
  const clone = o => JSON.parse(JSON.stringify(o));
  let padBinds = clone(PAD_DEF); { const b = LS.json(PAD_KEY, null); if (b && !b.journal) b.journal = [[11, 10, 9, 8].find(i => !Object.values(b).flat().includes(i))];   /* 기록장 단추가 생기기 전의 설정 */ if (b && Object.keys(PAD_DEF).every(a => Array.isArray(b[a]) && b[a].length && b[a].every(Number.isInteger))) padBinds = b; }
  const GLYPH = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '⧉', '≡', 'LS', 'RS', '↑', '↓', '←', '→'],
    ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '⧉', '≡', 'L3', 'R3', '↑', '↓', '←', '→'],
    nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', '↑', '↓', '←', '→'],
  };
  const TINT = { xbox: { A: '#8fd68a', B: '#ff8d7d', X: '#8cc4ff', Y: '#f2d06b' }, ps: { '✕': '#9cc0ff', '○': '#ff9a94', '□': '#f0a8d8', '△': '#8fe0c0' }, nin: {} };
  const DIRS = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 100: 'up', 101: 'down', 102: 'left', 103: 'right' };
  let device = COARSE ? 'touch' : 'key', padIx = -1, padId = '', padCap = null;
  const down = {}, acts = {}, rep = {};   // 눌린 단추 · 그 단추가 누른 동작 · 메뉴에서 꾹 눌러 넘기기
  const style = () => opt.glyph !== 'auto' ? opt.glyph : /xbox|xinput|045e/i.test(padId) ? 'xbox' : /054c|dualshock|dualsense|playstation|wireless controller/i.test(padId) ? 'ps' : /057e|nintendo|joy-?con|pro controller/i.test(padId) ? 'nin' : 'xbox';
  const okBtn = () => style() === 'nin' ? 1 : 0;   // 확인 단추: 닌텐도 배치는 오른쪽(A)
  // 설정 창 안내의 키 이름: 패드를 잡으면 그 패드의 단추 이름으로
  function keyNames() { if (panel) for (const e of panel.querySelectorAll('[data-sys]')) e.textContent = sys(e.dataset.sys); }
  function setDevice(d) {
    if (device === d) return; device = d;
    if (document.body) document.body.dataset.input = d; keyNames();
    if (G) G.setInput(d === 'pad' ? false : COARSE, d);
  }
  addEventListener('keydown', () => setDevice('key'), true);
  addEventListener('pointerdown', e => setDevice(e.pointerType === 'mouse' ? 'key' : 'touch'), true);
  const pads = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected !== false); } catch (e) { return []; } };
  const btnDown = b => !!b && (b.pressed || b.value > 0.35);
  const busyPad = p => p.buttons.some(btnDown) || Math.hypot(p.axes[0] || 0, p.axes[1] || 0) > 0.6;
  // 지금 화면에서 그 단추가 하는 일
  function padAction(i) {
    if (DIRS[i]) return DIRS[i];
    const where = panelOpen() ? 'panel' : screen || dialog ? 'menu' : G.mode === 'play' ? 'play' : G.mode === 'map' ? 'map' : 'menu', ok = okBtn(), no = 1 - ok;
    if (where === 'play') return i === 8 ? 'map' : i === 9 ? 'pause' : Object.keys(padBinds).find(a => padBinds[a].includes(i));
    if (where === 'map') return { [ok]: 'jump', [no]: 'map', 2: 'dash', 4: 'shade', 5: 'skill', 6: 'dash', 7: 'jump', 8: 'map', 9: 'map' }[i];
    if (where === 'panel') return { [ok]: 'confirm', [no]: 'pause', 4: 'tabL', 5: 'tabR', 6: 'tabL', 7: 'tabR', 9: 'pause' }[i];
    if (where === 'menu' && (G.mode === 'talk' || G.mode === 'scene') && !screen && !dialog) return i === 9 ? 'pause' : Object.keys(padBinds).find(a => padBinds[a].includes(i));   // 대화·그림자극: 화면 안내가 놀 때 단추 이름을 쓰므로 그대로
    if (G.mode === 'journal' && !screen && !dialog && (i === 4 || i === 5 || padBinds.journal.includes(i))) return i === 4 ? 'shade' : i === 5 ? 'skill' : 'journal';   // 기록장: LB·RB로 칸 넘기기
    return { [ok]: 'confirm', [no]: 'pause', 8: 'map', 9: G.mode === 'title' && !screen && !dialog ? 'confirm' : 'pause' }[i];
  }
  function padDown(i) {
    if (padCap) { if (i < 100 && ![8, 9, 12, 13, 14, 15].includes(i)) { const f = padCap; padCap = null; f(i); } else if (i === 9) { const f = padCap; padCap = null; f(-1); } return; }
    const a = padAction(i); if (!a) return;
    if (panelOpen()) { acts[i] = null; panelNav(a); } else { G.press(a); acts[i] = a; }
    if (DIRS[i]) rep[i] = performance.now() + 380;
  }
  function padUp(i) { const a = acts[i]; delete acts[i]; delete rep[i]; if (a && !Object.values(acts).includes(a)) G.release(a); }
  function padDrop() { for (const i in down) if (down[i]) { down[i] = false; padUp(i); } }
  function pollPad() {
    const list = pads(); let p = list.find(q => q.index === padIx);
    const other = list.find(q => q !== p && busyPad(q)); if (other && !(p && busyPad(p))) { if (p) padDrop(); p = other; padIx = p.index; padId = p.id || ''; toast('게임패드를 연결했어요'); }
    if (!p) {
      if (padIx >= 0) { padIx = -1; padDrop(); if (device === 'pad') { setDevice(COARSE ? 'touch' : 'key'); autoPause(); toast('게임패드 연결이 끊겨서 잠시 멈췄어요'); } }
      return;
    }
    if (p.id !== padId) padId = p.id || '';
    const now = {}; for (let i = 0; i < 16; i++) now[i] = btnDown(p.buttons[i]);
    // 스틱: 가로는 작게만 밀어도 걷고, 위·아래는 분명히 밀었을 때만 (걷다가 위로 베거나 쉬는 일이 없게). 놓는 값은 조금 낮게 잡아 떨림을 막음
    const x = p.axes[0] || 0, y = p.axes[1] || 0, near = i => down[i] ? opt.dead * 0.75 : opt.dead, far = i => (down[i] ? 0.8 : 1) * Math.max(0.5, opt.dead);
    now[102] = x < -near(102) && Math.abs(x) > Math.abs(y) * 0.35; now[103] = x > near(103) && Math.abs(x) > Math.abs(y) * 0.35;
    now[100] = y < -far(100) && Math.abs(y) > Math.abs(x) * 0.6; now[101] = y > far(101) && Math.abs(y) > Math.abs(x) * 0.6;
    if (G.mode !== 'play' || panelOpen()) { if (Math.abs(x) > Math.abs(y)) now[100] = now[101] = false; else now[102] = now[103] = false; }   // 메뉴에서는 한 번에 한 방향만
    const t = performance.now();
    for (const k in now) {
      const i = +k; if (now[i] && !down[i]) { down[i] = true; setDevice('pad'); G.wake(); padDown(i); }
      else if (!now[i] && down[i]) { down[i] = false; padUp(i); }
      else if (now[i] && rep[i] && t > rep[i] && (panelOpen() || !['play', 'map'].includes(G.mode))) { rep[i] = t + 95; if (panelOpen()) panelNav(DIRS[i]); else if (acts[i]) G.pressed[acts[i]] = true; }
    }
  }
  function rumble(strong, weak, ms) {
    if (device !== 'pad' || !opt.rumble) return; const p = pads().find(q => q.index === padIx), v = p && p.vibrationActuator; if (!v || !v.playEffect) return;
    try { const r = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong * opt.rumble), weakMagnitude: Math.min(1, weak * opt.rumble) }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 지원 안 함 */ }
  }
  let feel = { hp: 0, shake: 0, gauge: 0 };
  function feelPad() {   // 화면이 흔들리거나 맞았을 때를 보고 진동
    const f = { hp: G.P.hp, shake: G.shake, gauge: G.P.gauge };
    if (G.mode === 'play') { if (f.hp < feel.hp) rumble(0.85, 0.6, 220); else if (f.shake > feel.shake + 3) rumble(Math.min(1, f.shake / 15), 0.35, 90 + f.shake * 12); else if (f.gauge > feel.gauge) rumble(0, 0.35, 45); }
    feel = f;
  }
  const padLab = a => device !== 'pad' ? null : a === 'up' ? '↑' : a === 'down' ? '↓' : a === 'left' ? '←' : a === 'right' ? '→' : padBinds[a] ? GLYPH[style()][padBinds[a][0]] : null;
  // 메뉴 키 이름: 확인·뒤로·멈춤·지도·고르기
  function sys(k) {
    const g = GLYPH[style()], pad = device === 'pad';
    return { ok: pad ? g[okBtn()] : 'Enter', back: pad ? g[1 - okBtn()] : 'Esc', pause: pad ? g[9] : 'Esc', map: pad ? g[8] : 'M', tune: pad ? '' : 'T', move: pad ? '✥' : '↑↓', move4: pad ? '✥' : '방향키', zoomIn: pad ? g[7] : null, zoomOut: pad ? g[6] : null, mapClose: pad ? g[1 - okBtn()] : 'M', journal: pad ? g[padBinds.journal[0]] : 'N', tabL: pad ? g[4] : 'Q', tabR: pad ? g[5] : 'E' }[k];
  }
  // 패드 단추 그림 (keycap 대신). 그렸으면 true
  function drawCap(c, x, y, label, w) {
    if (device !== 'pad') return false;
    const bone = '#ece4cc', st = style(), mx = x + w / 2, my = y - 1, tint = TINT[st][label] || bone, line = (col, lw, f) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); f(); c.stroke(); };
    c.save(); c.textAlign = 'center';
    const disc = () => { c.beginPath(); c.arc(mx, my, 11, 0, 7); c.fillStyle = 'rgba(8,16,18,0.82)'; c.fill(); c.strokeStyle = tint; c.globalAlpha *= 0.85; c.lineWidth = 1.4; c.stroke(); c.globalAlpha /= 0.85; };
    if (label === '✥') { disc(); line(bone, 1.6, () => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(mx + a * 3, my + b * 3); c.lineTo(mx + a * 6.5, my + b * 6.5); } }); }
    else if ('↑↓←→'.includes(label)) { disc(); c.translate(mx, my); c.rotate({ '↑': 0, '→': Math.PI / 2, '↓': Math.PI, '←': -Math.PI / 2 }[label]); line(bone, 1.8, () => { c.moveTo(0, 5); c.lineTo(0, -5); c.moveTo(-3.6, -1.4); c.lineTo(0, -5); c.lineTo(3.6, -1.4); }); }
    else if (label === '≡') { disc(); line(bone, 1.6, () => { for (const d of [-3.6, 0, 3.6]) { c.moveTo(mx - 4.6, my + d); c.lineTo(mx + 4.6, my + d); } }); }
    else if (label === '⧉') { disc(); line(bone, 1.4, () => { c.rect(mx - 5, my - 4.6, 6.4, 6); c.rect(mx - 1.6, my - 1.4, 6.4, 6); }); }
    else if (st === 'ps' && '✕○□△'.includes(label)) { disc(); line(tint, 1.9, () => { if (label === '✕') { c.moveTo(mx - 4, my - 4); c.lineTo(mx + 4, my + 4); c.moveTo(mx + 4, my - 4); c.lineTo(mx - 4, my + 4); } else if (label === '○') c.arc(mx, my, 4.8, 0, 7); else if (label === '□') c.rect(mx - 4.2, my - 4.2, 8.4, 8.4); else { c.moveTo(mx, my - 5); c.lineTo(mx + 5, my + 3.6); c.lineTo(mx - 5, my + 3.6); c.closePath(); } }); }
    else if (label.length === 1) { disc(); c.fillStyle = tint; c.font = `bold 13px ${G.FONT}`; c.fillText(label, mx, y + 3.7); }
    else { G.roundRect(x, y - 12, w, 22, 7); c.fillStyle = 'rgba(8,16,18,0.82)'; c.fill(); c.strokeStyle = 'rgba(236,228,204,0.7)'; c.lineWidth = 1.4; c.stroke(); c.fillStyle = bone; c.font = `bold 12px ${G.FONT}`; c.fillText(label, mx, y + 3.4); }
    c.restore(); return true;
  }
  // 패드 단추 바꾸기: 다른 동작이 쓰던 단추면 거기서 빼고, 비면 서로 맞바꿈
  function padRebind(a, i) {
    if (!(i >= 0 && i < 12) || i === 8 || i === 9) return false;
    const o = Object.keys(padBinds).find(k => k !== a && padBinds[k].includes(i)), was = padBinds[a];
    if (o) { padBinds[o] = padBinds[o].filter(c => c !== i); if (!padBinds[o].length) padBinds[o] = [was.find(c => c !== i) ?? PAD_DEF[o][0]]; }
    padBinds[a] = [i]; LS.set(PAD_KEY, JSON.stringify(padBinds)); return true;
  }

  // ───────────── 회복: 누르고 있기 대신 한 번 누르기 ─────────────
  let healOn = false, healHp = 0;
  // press/release가 회복일 때 먼저 물어봄. true면 여기서 처리함
  function healKey(isDown) {
    if (!opt.healTap || !G || G.mode !== 'play') return false;
    if (isDown) { if (!healOn && G.held.heal) return true; healOn = !healOn; healHp = G.P.hp; G.held.heal = healOn; }
    return true;
  }
  function healTick() {
    if (!healOn) return; const h = G.held, P = G.P;
    if (h.left || h.right || h.jump || h.attack || h.dash || P.hp < healHp || P.hp >= G.S.maxHp || P.gauge < G.HEAL_COST || G.mode !== 'play' || P.dead) { healOn = false; h.heal = false; }
    healHp = Math.max(healHp, P.hp);
  }

  // ───────────── 저장 칸 ─────────────
  const SLOT_KEY = 'sporewood-slot-v1', slotKey = (n = slot) => n === 1 ? 'sporewood-save-v1' : `sporewood-slot${n}-v1`;
  let slot = Math.max(1, Math.min(3, +LS.get(SLOT_KEY) || 1)), storageOk = true;
  function setSlot(n) { slot = n; LS.set(SLOT_KEY, n); }
  function writeSave(s) { storageOk = LS.set(slotKey(), JSON.stringify({ ...s, at: Date.now() })); mirror(); }
  // 저장에 지금은 없는 방이 적혀 있으면(방 이름이 바뀌었거나 손상된 저장) 마지막에 쉬어 본 휴식처로, 그것도 없으면 처음 자리로
  function mend(s) {
    const R = G.WD.rooms, ok = b => b && R[b.room] && b.x >= 0 && b.x < R[b.room].w && b.y >= 0 && b.y < R[b.room].h, base = G.newSave();
    for (const k of ['visited', 'rests', 'got', 'met']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    if (!ok(s.bench)) { const id = Object.keys(s.rests).reverse().find(k => R[k] && R[k].ents.some(e => e.type === 'R')), e = id && R[id].ents.find(o => o.type === 'R'); s.bench = e ? { room: id, x: e.x, y: e.y } : base.bench; }
    if (s.lost && !R[s.lost.room]) s.lost = null; for (const k in s.visited) if (!R[k]) delete s.visited[k];
    return s;
  }
  const BOSSES = [['wardenDead', '광맥 수호자'], ['owlDead', '종지기 올빼미'], ['fenDead', '늪의 등롱지기'], ['bossDead', '균사 군주'], ['crabDead', '화로지기'], ['hartDead', '월식의 흰 사슴']];
  const things = () => things.L ||= Object.entries(G.WD.rooms).flatMap(([id, r]) => r.ents.filter(e => G.COLLECTIBLES.includes(e.type)).map(e => ({ type: e.type, key: `${id}:${e.x},${e.y}` })));
  const found = (s, f = () => true) => { const L = things().filter(f); return [L.filter(e => s.got[e.key]).length, L.length]; };
  function percent(s) { const [a, b] = found(s); return Math.floor((a + BOSSES.filter(q => s[q[0]]).length) / (b + BOSSES.length) * 100); }
  // 칸 하나의 요약. 저장 글이 그대로면 지난번 것을 다시 씀 (타이틀에서 매 프레임 물어봄)
  const memo = {};
  function slotInfo(n) {
    const raw = LS.get(slotKey(n)); if (memo[n] && memo[n].raw === raw) return memo[n].v;
    let v = null; const s = raw && G.loadSave(n);
    if (s) { const r = G.WD.rooms[s.bench.room]; v = { s, room: r ? r.name : '', stage: G.STAGES[G.stageOf(s.bench.room)], pct: percent(s), time: s.time || 0, deaths: s.deaths || 0, at: s.at || 0, hp: s.maxHp, nail: s.nail || 0, bosses: BOSSES.map(q => !!s[q[0]]) }; }
    memo[n] = { raw, v }; return v;
  }
  const slotsUsed = () => [1, 2, 3].filter(slotInfo);
  const clock = t => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
  // 내보내기 글: SPORE1.<검사값>.<base64>. 옮겨 적다 깨진 글은 검사값으로 걸러 냄
  const sum = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const b64 = t => { let s = ''; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };
  function exportText(n) { const s = LS.json(slotKey(n), null); if (!s) return ''; const b = b64(JSON.stringify({ v: 1, save: s, ach })); return `SPORE1.${sum(b)}.${b}`; }
  function parseImport(txt) {
    const m = String(txt).replace(/\s+/g, '').match(/^SPORE1\.([0-9a-z]+)\.([A-Za-z0-9+/=]+)$/); if (!m || sum(m[2]) !== m[1]) return null;
    let d; try { d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)))); } catch (e) { return null; }
    // 저장에 원래 있는 칸만, 원래와 같은 꼴일 때만 받아들임
    const s = d && d.save, base = G.newSave(), kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v; if (kind(s) !== 'object') return null;
    const out = {}; for (const k in s) if (!(k in base) || base[k] === null || kind(s[k]) === kind(base[k])) out[k] = s[k];
    const full = Object.assign(base, out); if (!full.bench || !(full.maxHp > 0 && full.maxHp < 30)) return null;
    full.owned = full.owned.filter(id => G.WD.sigils[id]); full.equipped = full.equipped.filter(id => full.owned.includes(id)); mend(full);
    return { save: full, ach: kind(d.ach) === 'object' ? d.ach : {} };
  }
  function importTo(n, txt) {
    const d = parseImport(txt); if (!d) return false;
    if (!LS.set(slotKey(n), JSON.stringify(d.save))) return false;
    for (const a of ACH) if (d.ach[a.id] && !ach[a.id]) ach[a.id] = d.ach[a.id]; LS.set(ACH_KEY, JSON.stringify(ach)); setSlot(n); return true;
  }
  // 저장 옮기기 창 (글자 복사 · 파일)
  let io = null;
  function openIO(n, load) {
    closeIO(); io = document.createElement('div'); io.id = 'pf-io'; io.setAttribute('role', 'dialog');
    io.innerHTML = `<div class="box"><div class="th"><b>${load ? '저장 불러오기' : '저장 내보내기'}</b><button type="button" data-io="close"><kbd>Esc</kbd>닫기</button></div>
      <p class="tnote">${load ? '내보내 둔 글을 붙여 넣거나 파일을 고르세요.' : '이 글을 복사해 두거나 파일로 저장해 두면, 이 기기의 저장이 지워져도 되살릴 수 있어요.'}</p>
      <textarea spellcheck="false" ${load ? '' : 'readonly'} aria-label="저장 글"></textarea><p class="tnote" id="io-msg"></p>
      <div class="tp" data-row>${load ? '<button type="button" data-io="apply">이 글로 불러오기</button><button type="button" data-io="pick">파일 고르기</button>' : '<button type="button" data-io="copy">글자 복사</button><button type="button" data-io="file">파일로 저장</button>'}</div><input type="file" accept=".txt,.spore,text/plain" hidden></div>`;
    document.body.append(io);
    const ta = io.querySelector('textarea'), msg = t => { io.querySelector('#io-msg').textContent = t; }, file = io.querySelector('input');
    if (!load) ta.value = exportText(n);
    const apply = txt => { if (importTo(n, txt)) { closeIO(); toast('저장을 불러왔어요'); G.snd('select'); } else { msg('읽을 수 없는 글이에요. 처음부터 끝까지 그대로 옮겼는지 확인해 주세요.'); G.snd('deny'); } };
    file.addEventListener('change', () => { const f = file.files[0]; if (f) f.text().then(t => { ta.value = t; apply(t); }); });
    io.addEventListener('click', e => {
      const k = e.target.dataset && e.target.dataset.io; if (!k) return;
      if (k === 'close') closeIO(); else if (k === 'apply') apply(ta.value); else if (k === 'pick') file.click();
      else if (k === 'copy') { const done = () => msg('복사했어요. 메모장 같은 곳에 붙여 넣어 두세요.'), old = () => { ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (er) { /* 막힘 */ } ok ? done() : msg('자동 복사가 막혀 있어요. 글을 직접 골라 복사해 주세요.'); }; navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(ta.value).then(done, old) : old(); }
      else if (k === 'file') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })); a.download = `sporewood-${n}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); msg('파일로 저장했어요.'); }
    });
    focusRow(load ? null : io.querySelector('[data-io="copy"]')); if (load) ta.focus();
  }
  function closeIO() { if (io) { io.remove(); io = null; } }

  // ───────────── 전체 화면 · 자동 멈춤 ─────────────
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement, fsCan = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  function fullscreen() {
    const root = document.documentElement, no = () => toast('이 창에서는 전체 화면이 막혀 있어요. 새 창에서 열면 돼요.');
    if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (!fsCan() || document.fullscreenEnabled === false) return no();
    try { const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (p && p.then) p.then(() => { const k = navigator.keyboard; if (k && k.lock) k.lock(['Escape']).catch(() => {}); }, () => device === 'pad' ? toast('전체 화면은 키보드나 마우스로 켜 주세요 (Alt+Enter)') : no()); } catch (e) { no(); }   // 키보드 잠금이 되면 Esc가 전체 화면을 끄지 않고 멈춤으로 쓰임 (길게 누르면 나감)
  }
  addEventListener('keydown', e => { if (e.altKey && e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) fullscreen(); } }, true);
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!fsEl()) autoPause(); syncPanel(); });
  function autoPause() { if (G && G.mode === 'play' && !(DEV && panelOpen())) G.pause(); }
  addEventListener('blur', () => autoPause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); if (G && G.AU.hush) G.AU.hush(document.hidden); });

  // ───────────── 짧은 알림 (DOM) ─────────────
  let toastEl = null, toastT = 0;
  let toastQ = null; const toastWait = () => G && G.room && (G.mode === 'scene' || G.mode === 'talk' || G.mode === 'play' && (G.popup || G.talking));   // 이야기 글이나 아래 알림이 떠 있으면 끝난 뒤에
  function toast(t) {
    if (toastWait()) { toastQ = t; return; } toastQ = null;
    if (!document.body) return; if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'pf-toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 3200);
  }

  // ───────────── 업적 ─────────────
  // 저장 상태(s)만 보고 판정: prog(s) → [지금, 목표]. 새 업적은 이 표에 한 줄 더하거나, 다른 파일에서 (window.MORE_ACH ||= []).push({...}). hide: 이루기 전에는 이름을 가림
  const ACH_KEY = 'sporewood-ach-v1', yes = v => [v ? 1 : 0, 1], FAST = 2 * 3600;
  const ACH = [
    { id: 'dash', icon: 'wing', name: '첫 바람', desc: '바람의 날개를 얻기', prog: s => yes(s.dash) },
    { id: 'skills', icon: 'flame', name: '네 가지 재주', desc: '기술 네 가지를 다 익히기', prog: s => [['ember', 'glide', 'vine', 'shade'].filter(k => s[k]).length, 4] },
    { id: 'warden', icon: 'gem', name: '금 간 수정', desc: '광맥 수호자를 잠재우기', prog: s => yes(s.wardenDead) },
    { id: 'owl', icon: 'bell', name: '마지막 종소리', desc: '종지기 올빼미를 잠재우기', prog: s => yes(s.owlDead) },
    { id: 'keeper', icon: 'lamp', name: '등불을 끄고', desc: '늪의 등롱지기를 잠재우기', prog: s => yes(s.fenDead) },
    { id: 'lord', icon: 'cap', name: '오래된 주인', desc: '균사 군주를 잠재우기', prog: s => yes(s.bossDead) },
    { id: 'crab', icon: 'kiln', name: '식은 가마', desc: '화로지기를 잠재우기', hide: true, prog: s => yes(s.crabDead) },
    { id: 'hart', icon: 'moon', name: '달을 돌려주다', desc: '월식의 흰 사슴을 잠재우기', hide: true, prog: s => yes(s.hartDead) },
    { id: 'bosses', icon: 'crown', name: '모두 잠든 밤', desc: '여섯 보스를 모두 잠재우기', prog: s => [BOSSES.filter(b => s[b[0]]).length, BOSSES.length] },
    { id: 'perfect1', icon: 'spark', name: '한 끗 차이', desc: '큰 기술 하나를 완벽하게 피하기', prog: s => yes(Object.keys(s.perfect || {}).length) },
    { id: 'perfect', icon: 'star', name: '스치지도 않게', desc: '모든 큰 기술을 완벽하게 피하기', prog: s => [Object.keys(s.perfect || {}).length, G.BIG_N] },
    { id: 'nail', icon: 'blade', name: '벼린 잎', desc: '휴식처에서 잎칼을 벼리기', prog: s => yes(s.nail) },
    { id: 'vessels', icon: 'heart', name: '가득 찬 그릇', desc: '생명 그릇을 모두 찾기', prog: s => found(s, e => e.type === 'H') },
    { id: 'sigil5', icon: 'leaf', name: '문양 모으기', desc: '문양 다섯 개를 찾기', prog: s => [Math.min(5, s.owned.length), 5] },
    { id: 'sigils', icon: 'tree', name: '문양 박사', desc: '금빛 갓까지 모든 문양 찾기', prog: s => [s.owned.length, Object.keys(G.WD.sigils).length] },
    { id: 'map', icon: 'map', name: '발 닿지 않은 곳 없이', desc: '지도의 모든 방에 가 보기', prog: s => { const L = Object.keys(G.WD.mapLayout); return [L.filter(id => s.visited[id]).length, L.length]; } },
    { id: 'all', icon: 'sun', name: '모든 빛을 되찾다', desc: '숨은 물건을 하나도 빠짐없이 찾기', prog: s => found(s) },
    { id: 'fast', icon: 'clock', name: '바람보다 빠르게', desc: '두 시간 안에 이야기 끝내기', prog: s => yes(s.ended && (s.endTime ?? s.time) < FAST) },
    { id: 'nodeath', icon: 'shield', name: '꺾이지 않는 줄기', desc: '한 번도 쓰러지지 않고 이야기 끝내기', prog: s => yes(s.ended && (s.endDeaths ?? s.deaths) === 0) },
    { id: 'hard', icon: 'peak', name: '가장 험한 길', desc: '처음부터 끝까지 도전 난이도로 이야기 끝내기', prog: s => yes(s.ended && s.diffMin === 2) },
  ];
  // 이야기(S.story)·회랑(S.rush)·시험(S.trials) 업적. 예전 저장에는 이 칸들이 없을 수 있음
  const told = (s, k) => (s.story || {})[k] || {}, count = (o, f) => Object.values(o).filter(f).length, TX = () => window.STORY.TEXT;
  (window.MORE_ACH ||= []).push(
    { id: 'echo', icon: 'spark', name: '메아리의 심장', desc: '메아리 뿌리굴의 울림 심장을 깨우기', prog: s => yes(s.got['echo7:choir']) },
    { id: 'friends', icon: 'lamp', name: '숲의 이웃들', desc: '이야기를 나눌 이를 모두 만나기', prog: s => [Object.keys(told(s, 'met')).length, Object.keys(TX().WHO).length] },
    { id: 'favors', icon: 'heart', name: '모두의 부탁', desc: '부탁을 하나도 빠짐없이 들어주기', prog: s => [count(told(s, 'q'), v => v === 2), Object.keys(TX().QUESTS).length] },
    { id: 'mems', icon: 'moon', name: '열두 기억', desc: '숲에 떠 있는 기억 열두 개를 모두 만지기', prog: s => [Object.keys(told(s, 'mem')).length, TX().MEMS.length] },
    { id: 'vale', icon: 'map', name: '겹달 아래에서', desc: '겹달 골짜기의 모든 방에 가 보기', prog: s => { const L = Object.values(G.WD.rooms).filter(r => r.theme === 'moon'); return [L.filter(r => s.visited[r.id]).length, L.length]; } },
    { id: 'trial', icon: 'clock', name: '별길을 걷는 이', desc: '별길 시험을 끝까지 통과하기', prog: s => yes(Object.keys(s.trials || {}).length) },
    { id: 'rush', icon: 'shield', name: '잇달아 여섯', desc: '기억의 회랑에서 여섯 보스를 잇달아 이기기', prog: s => yes(s.rush) },
    { id: 'rushgold', icon: 'crown', name: '금빛 목도리', desc: '기억의 회랑을 금빛으로 마치기', prog: s => yes(s.rush && s.rush.grade === 0) },
  );
  ACH.push(...window.MORE_ACH);
  const ach = LS.json(ACH_KEY, {}), news = [];   // news: 화면에 띄울 알림
  let newsT = 0, newsOn = false;
  function checkAch(s) {
    const fresh = []; for (const a of ACH) { if (ach[a.id]) continue; let p; try { p = a.prog(s); } catch (e) { continue; } if (p[0] >= p[1] && p[1] > 0) { ach[a.id] = Date.now(); fresh.push(a); } }
    if (!fresh.length) return; LS.set(ACH_KEY, JSON.stringify(ach));
    if (fresh.length > 3) news.push({ icon: 'star', name: `업적 ${fresh.length}개 달성`, desc: '멈춤 메뉴의 업적에서 볼 수 있어요' }); else news.push(...fresh); if (DESK && DESK.unlock) for (const a of fresh) DESK.unlock(a.id);
  }
  // 업적 그림: 반지름 9 안의 선 그림
  const ICON = {
    wing: c => { c.moveTo(-8, 5); c.quadraticCurveTo(-4, -7, 8, -7); c.quadraticCurveTo(4, -2, 0, -1); c.moveTo(5, -3); c.quadraticCurveTo(2, 3, -3, 2); c.moveTo(2, 1); c.quadraticCurveTo(-1, 6, -8, 5); },
    flame: c => { c.moveTo(0, 8); c.bezierCurveTo(-8, 7, -7, -1, -2, -4); c.quadraticCurveTo(-1, -1, 1, -1); c.quadraticCurveTo(3, -4, 1, -9); c.bezierCurveTo(8, -3, 9, 7, 0, 8); },
    gem: c => { c.moveTo(0, 8); c.lineTo(-8, -2); c.lineTo(-4, -7); c.lineTo(4, -7); c.lineTo(8, -2); c.closePath(); c.moveTo(-8, -2); c.lineTo(8, -2); c.moveTo(-3, -2); c.lineTo(0, 8); c.lineTo(3, -2); },
    bell: c => { c.moveTo(-7, 4); c.quadraticCurveTo(-5, 1, -5, -2); c.bezierCurveTo(-5, -9, 5, -9, 5, -2); c.quadraticCurveTo(5, 1, 7, 4); c.closePath(); c.moveTo(2, 6.5); c.arc(0, 6, 2, 0.2, 2.9); },
    lamp: c => { c.moveTo(0, -9); c.lineTo(0, -5); c.moveTo(-4, -5); c.lineTo(4, -5); c.bezierCurveTo(9, 0, 6, 6, 3, 7); c.lineTo(-3, 7); c.bezierCurveTo(-6, 6, -9, 0, -4, -5); c.moveTo(0, -1); c.lineTo(0, 3); },
    cap: c => { c.moveTo(-9, 1); c.bezierCurveTo(-8, -10, 8, -10, 9, 1); c.quadraticCurveTo(0, 4, -9, 1); c.moveTo(-3, 3); c.lineTo(-3.5, 8); c.lineTo(3.5, 8); c.lineTo(3, 3); },
    kiln: c => { c.moveTo(-8, 7); c.lineTo(-7, -1); c.quadraticCurveTo(0, -11, 7, -1); c.lineTo(8, 7); c.closePath(); c.moveTo(-3, 7); c.lineTo(-3, 3); c.quadraticCurveTo(0, -1, 3, 3); c.lineTo(3, 7); },
    moon: c => { c.arc(0, 0, 8, 0.9, 5.3); c.quadraticCurveTo(-3, 0, 5, 6.2); },
    crown: c => { c.moveTo(-8, 6); c.lineTo(-8, -4); c.lineTo(-3.5, 0); c.lineTo(0, -7); c.lineTo(3.5, 0); c.lineTo(8, -4); c.lineTo(8, 6); c.closePath(); },
    spark: c => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); c.lineTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5); const b = a + Math.PI / 4; c.moveTo(Math.cos(b) * 4, Math.sin(b) * 4); c.lineTo(Math.cos(b) * 6, Math.sin(b) * 6); } },
    star: c => { for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.8 : 9; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(0, -9); } },
    blade: c => { c.moveTo(-6, 7); c.quadraticCurveTo(-6, -4, 8, -8); c.quadraticCurveTo(6, 5, -4, 5); c.moveTo(-8, 8.5); c.lineTo(3, -3); },
    heart: c => { c.moveTo(0, 8); c.bezierCurveTo(-13, -1, -6, -11, 0, -4); c.bezierCurveTo(6, -11, 13, -1, 0, 8); },
    leaf: c => { c.moveTo(-7, 7); c.bezierCurveTo(-9, -6, 1, -9, 8, -8); c.bezierCurveTo(9, 1, 4, 9, -7, 7); c.moveTo(-7, 7); c.lineTo(3, -3); },
    tree: c => { c.moveTo(0, 8); c.lineTo(0, -8); for (const [y, w] of [[-3, 5], [1, 7], [5, 5]]) { c.moveTo(-w, y - 3); c.quadraticCurveTo(-w * 0.4, y, 0, y); c.quadraticCurveTo(w * 0.4, y, w, y - 3); } },
    map: c => { c.moveTo(-8, -6); c.lineTo(-3, -8); c.lineTo(3, -6); c.lineTo(8, -8); c.lineTo(8, 6); c.lineTo(3, 8); c.lineTo(-3, 6); c.lineTo(-8, 8); c.closePath(); c.moveTo(-3, -8); c.lineTo(-3, 6); c.moveTo(3, -6); c.lineTo(3, 8); },
    sun: c => { c.arc(0, 0, 4, 0, 6.3); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(Math.cos(a) * 6.3, Math.sin(a) * 6.3); c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); } },
    clock: c => { c.arc(0, 0, 8, 0, 6.3); c.moveTo(0, -5); c.lineTo(0, 0); c.lineTo(3.6, 2.4); },
    shield: c => { c.moveTo(0, -9); c.quadraticCurveTo(4, -6, 8, -6); c.bezierCurveTo(8, 2, 5, 6, 0, 9); c.bezierCurveTo(-5, 6, -8, 2, -8, -6); c.quadraticCurveTo(-4, -6, 0, -9); c.moveTo(0, -4); c.lineTo(0, 4); },
    peak: c => { c.moveTo(-9, 7); c.lineTo(-2, -7); c.lineTo(2, 0); c.lineTo(4, -3); c.lineTo(9, 7); c.closePath(); c.moveTo(-4, -3); c.lineTo(-2, -1); c.lineTo(0, -3.4); },
  };
  function drawNews(dt) {
    // 위쪽 자리는 한 번에 하나만: 방·보스 이름 > 보스 기술 안내 > 업적 > 배우기 안내. 자리가 비기를 기다리고, 떠 있다가 밀리면 비켰다가 다시 뜸
    newsOn = false; if (!news.length || screen || !['play', 'pause'].includes(G.mode)) return; if (G.mode === 'play' && (G.topBusy || G.popup || G.P.dead)) { newsT = newsT > 2 ? Math.max(newsT, 3.85) : 0; if (!newsT) return; } newsOn = true;
    const n = news[0], D = 4.2; if (!newsT) G.snd('achieve');
    newsT += dt; const k = Math.min(1, newsT / 0.35, (D - newsT) / 0.35); if (newsT >= D) { news.shift(); newsT = 0; return; }
    const e = 1 - (1 - Math.max(0, k)) ** 3; window.UIK.news(n, e);   // 생김새는 src/ui.js
  }

  // ───────────── 배우기 안내: 필요한 순간에 한 번씩, 위쪽 한 줄로 (그리기는 game.js의 drawSigns) ─────────────
  // S.met.l_<이름> = 보여 준 횟수, 9면 스스로 해 봐서 더는 안 뜸
  const calmNow = () => G.P.onGround && !G.enemies.some(e => !e.dead && Math.hypot(e.x - G.P.x, e.y - G.P.y) < 280), foeAt = f => G.enemies.concat(G.bouncers).some(e => !e.dead && f(e.x + e.w / 2 - G.P.x - G.P.w / 2, e.y + e.h / 2 - G.P.y - G.P.h / 2));
  const LESSONS = [
    { id: 'heal', max: 3, str: () => opt.healTap ? '땅에 서서 [heal] 회복' : '땅에 서서 [heal] 꾹 눌러 회복', cue: () => G.P.hp < G.S.maxHp && G.P.gauge >= G.HEAL_COST },
    { id: 'pogo', max: 1, str: () => G.mouse() ? '뛰어올라 마우스로 발밑을 가리키고 [attack] 베면 튕겨 오른다' : '뛰어올라 [down] 누른 채 [attack] 베면 튕겨 오른다', cue: () => !G.fighting && !G.P.onGround && foeAt((x, y) => Math.abs(x) < 50 && y > 20 && y < 150) },
    { id: 'aim', max: 1, str: () => '[attack] 마우스가 가리키는 쪽을 벤다. 위와 아래도 된다', cue: () => G.mouse() && !G.touch && !G.fighting && foeAt((x, y) => Math.abs(x) < 200 && Math.abs(y) > 50 && Math.abs(y) < 180), done: () => G.mouse() && G.P.atkT > 0 && G.P.atkDir !== 'side' },
    { id: 'map', max: 1, str: () => '[map] 지나온 길을 지도로 보기', cue: () => { const n = Object.keys(G.S.visited).length; return n >= 4 && n <= 14 && !G.fighting && calmNow(); }, done: () => G.mode === 'map' },
    { id: 'journal', max: 1, str: () => G.touch ? '만난 이들의 이야기는 멈춤 메뉴의 기록장에' : '[journal] 만난 이들의 이야기를 기록장에서 보기', cue: () => { const n = Object.keys((G.S.story || {}).met || {}).length; return n >= 1 && n <= 3 && !G.fighting && calmNow(); }, done: () => G.mode === 'journal' },
  ];
  let lesson = null, lessonAt = -9, healWas = 0;
  function teach() {
    const s = G.S, P = G.P; if (!s || !G.room) return; const met = s.met, now = s.time;
    if (P.hp > healWas && G.held.heal) met.l_heal = 9; healWas = P.hp;   // 스스로 회복해 봄
    if (lesson && lesson.of !== s) lesson = null; if (lessonAt > now) lessonAt = -9;
    for (const l of LESSONS) if (l.done && met['l_' + l.id] !== 9 && l.done()) met['l_' + l.id] = 9;
    if (lesson) { const l = lesson.l; if (G.mode === 'play' && (met['l_' + l.id] === 9 || now - lesson.t0 > 9 || G.topBusy || newsOn || l.id === 'heal' && !l.cue())) { lesson.on = false; lessonAt = now; } if (!lesson.on && lesson.a < 0.03) lesson = null; return; }
    if (G.mode !== 'play' || G.busy || G.echo || opt.tips === 'off' || P.dead || G.topBusy || G.popup || newsOn || now < 2 || now - lessonAt < 5 || G.room.texts.some(t => t.a > 0.1)) return;
    const l = LESSONS.find(o => (met['l_' + o.id] || 0) < o.max && l0(o, now, met) && o.cue()); if (!l) return;
    met['l_' + l.id] = (met['l_' + l.id] || 0) + 1; met['t_' + l.id] = now; lesson = { str: l.str(), need: '', x: 0, y: 0, top: true, lesson: true, on: true, a: 0, l, t0: now, of: s };
  }
  const l0 = (o, now, met) => !met['l_' + o.id] || now - (met['t_' + o.id] || 0) > 40;   // 같은 안내는 40초 넘게 띄워서

  // ───────────── 화면: 저장 칸 · 업적 · 제작 정보 · 물어보기 ─────────────
  const DIFF_N = ['편하게', '보통', '도전'], diffStep = d => { const i = DIFF_N.indexOf(G.difficulty), n = Math.max(0, Math.min(2, i + d)); if (n !== i) setDiff(n); }, setDiff = i => { G.setDifficulty(DIFF_N[i]); api.onDiff(); mirror(); G.snd('tick'); };
  let screen = null, dialog = null, sel = { row: 0, col: 0 }, achI = 0, achTop = 0;
  function open(id, fresh) { screen = id; if (id === 'slots') { const e = [1, 2, 3].find(n => !slotInfo(n)); sel = { row: slot - 1, col: 0 }; if (fresh && e) sel.row = e - 1; } if (id === 'ach') { achI = achTop = 0; } G.snd('select'); }
  function close() { if (screen === 'first') { LS.set(HELLO, '1'); mirror(); } screen = null; G.snd('tick'); }
  // 처음 켰을 때 한 번: 언어·난이도·글자 크기
  const HELLO = 'sporewood-hello-v1', TEXTS = [1, 1.2, 1.4]; let firstI = 0;
  const FIRST = () => [
    { name: 'Language', opts: ['한국어', 'English'], at: () => window.L10N.lang === 'en' ? 1 : 0, set: i => { window.L10N.set(i ? 'en' : 'ko', true); G.snd('tick'); } },
    { name: '난이도', opts: DIFF_N, at: () => DIFF_N.indexOf(G.difficulty), set: setDiff, note: () => G.DIFFS[G.difficulty].desc },
    { name: '글자 크기', opts: ['보통', '크게', '아주 크게'], at: () => Math.max(0, TEXTS.indexOf(opt.text)), set: i => { setOpt('text', TEXTS[i]); syncPanel(); G.snd('tick'); }, note: () => '모든 글이 이 크기로 보여요' },
  ];
  function drawFirst() {
    const c = G.ctx, F = FIRST(); window.UIK.head('시작하기 전에', null, '나중에 설정에서 언제든 바꿀 수 있어요');
    F.forEach((f, r) => {
      const y = 150 + r * 92, on = firstI === r; window.UIK.word(f.name, 104, y, { on, act: () => { firstI = r; }, hover: null, pad: 6 });
      const at = f.at(); let x = 330; f.opts.forEach((o, i) => { x = window.UIK.value(o, x, y, i === at, () => { firstI = r; f.set(i); }) + 44; });
      if (f.note) { c.textAlign = 'left'; c.font = window.UIK.body(13); c.fillStyle = 'rgba(236,228,204,0.8)'; c.fillText(f.note(), 330, y + 36, 560); }
    });
    window.UIK.word('다 골랐어요', 104, 436, { size: window.UIK.T.xl, on: firstI >= F.length, act: close, hover: () => { if (firstI !== F.length) { firstI = F.length; G.snd('tick'); } } });
    if (!G.touch) window.UIK.hintRow([[sys('move4'), '고르기'], [sys('ok'), '다음'], [sys('back'), '건너뛰기']], 104, 504);
  }
  function ask(text, sub, okLabel, act) { dialog = { text, sub, idx: 0, opts: [['그만두기', () => {}], [okLabel, act]] }; G.snd('select'); }
  function dialogAct(i) { const d = dialog; dialog = null; G.snd('select'); d.opts[i][1](); }
  const cells = n => slotInfo(n) ? [['play', '이어하기'], ['out', '내보내기'], ['in', '불러오기'], ['del', '지우기']] : [['new', '새로 시작'], ['in', '불러오기']];
  function slotAct(n, a) {
    if (a === 'play' || a === 'new') { screen = null; setSlot(n); G.snd('select'); G.begin(a === 'new' ? null : n); }
    else if (a === 'out') openIO(n, false);
    else if (a === 'in') slotInfo(n) ? ask('이 칸에 덮어쓸까요?', '지금 들어 있는 저장은 사라져요', '덮어쓰기', () => openIO(n, true)) : openIO(n, true);
    else if (a === 'del') ask(`${n}번 칸을 지울까요?`, '이 칸의 진행이 모두 사라져요', '지우기', () => ask('정말 지울까요?', '한 번 지우면 되돌릴 수 없어요', '정말 지우기', () => { LS.del(slotKey(n)); sel = { row: n - 1, col: 0 }; toast('저장을 지웠어요'); }));
  }
  // 화면이 열려 있는 동안의 입력. true면 게임 쪽 메뉴는 쉼
  function screenKeys() {
    const c = G.consume, tick = () => G.snd('tick');
    if (dialog) { if (c('left') || c('up')) { dialog.idx = 0; tick(); } if (c('right') || c('down')) { dialog.idx = 1; tick(); } if (c('confirm') || c('jump')) dialogAct(dialog.idx); else if (c('pause') || c('attack')) dialogAct(0); return true; }
    if (!screen) return false;
    if (c('pause')) { close(); return true; }
    if (screen === 'slots') {
      if (c('up')) { sel.row = (sel.row + 3) % 4; tick(); } if (c('down')) { sel.row = (sel.row + 1) % 4; tick(); }
      if (sel.row === 3) { if (c('left')) diffStep(-1); if (c('right')) diffStep(1); if (c('confirm') || c('jump')) diffStep(1); return true; }
      const L = cells(sel.row + 1); if (c('left')) { sel.col = Math.max(0, Math.min(sel.col, L.length - 1) - 1); tick(); } if (c('right')) { sel.col = Math.min(L.length - 1, sel.col + 1); tick(); }
      if (c('confirm') || c('jump')) slotAct(sel.row + 1, L[Math.min(sel.col, L.length - 1)][0]);
    } else if (screen === 'first') {
      const F = FIRST(); if (c('up')) { firstI = Math.max(0, firstI - 1); tick(); } if (c('down')) { firstI = Math.min(F.length, firstI + 1); tick(); }
      if (firstI < F.length) { const f = F[firstI], i = f.at(); if (c('left') && i > 0) f.set(i - 1); if (c('right') && i < f.opts.length - 1) f.set(i + 1); }
      if (c('confirm') || c('jump')) { if (firstI < F.length) { firstI++; tick(); } else close(); }
    } else if (screen === 'ach') {
      const go = d => { const n = Math.max(0, Math.min(ACH.length - 1, achI + d)); if (n !== achI) { achI = n; tick(); } };
      if (c('up')) go(-1); if (c('down')) go(1); if (c('left')) go(-ACH_ROWS); if (c('right')) go(ACH_ROWS);
      if (c('confirm') || c('jump')) close();
    } else if (c('confirm') || c('jump')) close();
    return true;
  }
  addEventListener('wheel', e => { if (screen === 'ach') { achI = Math.max(0, Math.min(ACH.length - 1, achI + (e.deltaY > 0 ? 1 : -1))); } }, { passive: true });
  function drawSlots() {
    const c = G.ctx, pick = (r, col) => { if (!dialog && (sel.row !== r || sel.col !== col)) { sel = { row: r, col }; G.snd('tick'); } }; window.UIK.head('저장 칸', close);
    for (let n = 1; n <= 3; n++) { const L = cells(n), on = sel.row === n - 1; window.UIK.slotRow({ n, y: 88 + (n - 1) * 108, v: slotInfo(n), on, col: Math.min(sel.col, L.length - 1), last: n === slot, cells: L, act: i => { sel = { row: n - 1, col: i }; slotAct(n, L[i][0]); }, hover: i => pick(n - 1, i) }); }
    { const y = 438; let x = 330; window.UIK.word('난이도', 104, y, { on: sel.row === 3, act: () => pick(3, 0), hover: () => pick(3, 0), pad: 4 }); DIFF_N.forEach((d, i) => { x = window.UIK.value(d, x, y, d === G.difficulty, () => { sel = { row: 3, col: 0 }; setDiff(i); }) + 36; }); c.textAlign = 'left'; c.font = window.UIK.body(13); c.fillStyle = window.UIK.MID; c.fillText(G.DIFFS[G.difficulty].desc, 332, y + 23, 570); }
    c.textAlign = 'left'; c.font = window.UIK.body(13); c.fillStyle = storageOk ? window.UIK.DIM : '#ff9a8c'; c.fillText(storageOk ? '저장은 이 기기에만 남아요. 가끔 내보내기로 따로 챙겨 두세요.' : '이 창에서는 저장이 막혀 있어요. 창을 닫으면 진행이 사라져요.', 60, 512, 840);
  }
  const ACH_ROWS = 11;
  function drawAch() {
    if (achI < achTop) achTop = achI; if (achI > achTop + ACH_ROWS - 1) achTop = achI - ACH_ROWS + 1; const s = G.S;
    window.UIK.ach({ i: achI, top: achTop, rows: ACH_ROWS, close, pick: i => { if (achI !== i) { achI = i; G.snd('tick'); } }, list: ACH.map((a, i) => { const on = !!ach[a.id]; let p = null; if (i === achI && !on && G.room) try { p = a.prog(s); } catch (e) { /* 무시 */ } return { id: a.id, name: a.name, desc: a.desc, on, hid: a.hide && !on, p: p && p[1] > 1 ? p : null, icon: ICON[a.icon] || ICON.star }; }) });
  }
  const CREDITS = [['게임', '이야기와 규칙, 그림, 소리를 모두 이 게임을 위해 새로 만들었습니다'], ['배경 그림', '이미지 생성 도구(Canva)로 만들고 게임에 맞게 다듬었습니다'], ['캐릭터, 보스, 화면', '모두 코드로 그렸습니다'], ['음악과 효과음', '녹음 없이 코드로 만든 소리입니다'], ['프로그램과 글', 'AI의 도움을 받아 만들었습니다'], ['글꼴', '송명, 고운돋움, Noto Sans (SIL 오픈 글꼴 라이선스, assets/fonts)'], ['개인 정보', '아무것도 모으거나 보내지 않습니다. 저장은 이 기기에만 있습니다']];
  const drawCredits = time => window.UIK.credits(CREDITS, close, time);
  function drawDialog() { G.clearZones(); window.UIK.dialog(dialog, dialogAct, i => { if (dialog && dialog.idx !== i) { dialog.idx = i; G.snd('tick'); } }); }
  let lastT = 0;
  const covers = () => !!(screen && screen !== 'first' || dialog || !DEV && panel && !panel.hidden);   // 뒤의 화면을 다 덮고 있는가 (game.js는 그동안 방과 멈춤 목록을 그리지 않음)
  function draw(time) {
    const dt = Math.max(0, Math.min(0.05, time - lastT)); lastT = time;
    const scr = screen || (covers() ? 'tune' : ''); if (document.body.dataset.screen !== scr) document.body.dataset.screen = scr;
    if (!screen && !dialog && covers()) { G.clearZones(); window.UIK.rest(time); }   // 설정이 열려 있음 (글은 index.html의 #tune)
    if (screen || dialog) {
      if (screen && !dialog) { G.clearZones(); if (screen === 'first') { const c = G.ctx; c.fillStyle = 'rgba(4,9,12,0.52)'; c.fillRect(0, 0, G.VW, G.VH); window.UIK.plain(0, 40, 690, 470, 0.72, 160); } else window.UIK.road(); ({ slots: drawSlots, ach: drawAch, credits: drawCredits, first: drawFirst })[screen](time); }
      if (dialog) drawDialog();
    }
    drawNews(dt);
  }
  // 타이틀 메뉴
  function titleItems() {
    const used = slotsUsed(), cur = slotInfo(slot) ? slot : used.sort((a, b) => slotInfo(b).at - slotInfo(a).at)[0], v = cur && slotInfo(cur);
    return [v ? { label: '이어하기', sub: v.room, act: () => { setSlot(cur); G.begin(cur); } } : { label: '새 게임', sub: G.touch ? `난이도 ${G.difficulty}` : `‹ 난이도 ${G.difficulty} ›`, side: diffStep, act: () => { setSlot(1); G.begin(null); } },
      { label: v ? '다른 칸' : '저장 칸', act: () => open('slots', !!v) }, { label: '설정', act: () => G.toggleTune(true) }, { label: '업적', act: () => open('ach') }, { label: '제작 정보', act: () => open('credits') }];
  }

  // ───────────── 설정 창 ─────────────
  // 한 줄 = 이름 + 고르는 단추들. data-live: 옆으로 옮기면 바로 바뀜
  const seg = (k, name, note, list) => `<div class="kr" data-row><span>${name}${note ? `<small>${note}</small>` : ''}</span><div class="seg" data-live data-opt="${k}">${list.map(([v, l]) => `<button type="button" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div></div>`;
  const html = {
    screen: () => seg('text', '글자 크기', '', [[1, '보통'], [1.2, '크게'], [1.4, '아주 크게']]) + seg('tips', '도움말', '처음만: 처음 볼 때와 그 기술에 맞은 다음', [['all', '항상'], ['first', '처음만'], ['off', '끄기']]) + seg('lang', 'Language', '', [['ko', '한국어'], ['en', 'English']]) + (fsCan() ? `<div class="kr" data-row><span>전체 화면<small>Alt + Enter로도 바뀌어요</small></span><button type="button" id="pf-fs">켜기</button></div>` : '') + seg('sharp', '그림 선명도', '느린 기기에서는 가볍게', [[2, '선명하게'], [1, '가볍게']]),
    pad: () => `<div id="pad-sec"><div class="tsec">게임패드</div><p class="tnote" id="pad-state"></p>${Object.entries(PAD_NAME).map(([a, n]) => `<div class="kr" data-row><span>${n}</span><output id="pad-${a}"></output><button type="button" data-padbind="${a}">바꾸기</button></div>`).join('')}
      ${seg('rumble', '진동', '', [[1, '세게'], [0.45, '약하게'], [0, '끄기']])}${seg('glyph', '단추 그림', '', [['auto', '자동'], ['xbox', 'A B X Y'], ['ps', '✕ ○ □ △'], ['nin', 'B A Y X']])}${seg('dead', '스틱 여유', '저절로 걸으면 넓게', [[0.2, '좁게'], [0.3, '보통'], [0.45, '넓게']])}
      <div class="kr" data-row><span></span><button type="button" id="pad-reset">패드 단추 처음대로</button></div></div>`,
    mono: () => seg('mono', '한쪽 소리', '두 귀에 같은 소리가 들려요', [[false, '끄기'], [true, '켜기']]).replace('data-row', 'data-row data-need="mono"'),
    access: () => seg('shake', '화면 흔들림', '', [[1, '그대로'], [0.4, '약하게'], [0, '없음']]) + seg('flash', '번쩍임', '빛에 예민하다면 줄이기', [[1, '그대로'], [0.35, '줄이기']]) + seg('healTap', '회복 단추', '', [[false, '누르고 있기'], [true, '한 번 누르기']]) + seg('speed', '게임 속도', '느리게 하면 피할 틈이 늘어나요', [[1, '그대로'], [0.9, '조금 느리게'], [0.8, '느리게']]),
  };
  let panel = null, tab = '게임'; const ADV = '고급';
  const panelOpen = () => !!io || !!(panel && !panel.hidden);
  function bindPanel(el) {
    panel = el; if (!DEV) el.querySelectorAll(`[data-tab="${ADV}"]`).forEach(b => { b.dataset.off = '1'; });
    el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.go)));
    el.querySelectorAll('[data-opt]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = JSON.parse(b.dataset.v), k = g.dataset.opt; if (k === 'lang') window.L10N.set(v, true); else if (k === 'mono') { G.AU.init(); G.AU.mono(v); mirror(); } else setOpt(k, v); if (k === 'rumble') rumble(0.8, 0.5, 160); syncPanel(); G.snd('select'); }));
    const fb = el.querySelector('#pf-fs'); if (fb) fb.addEventListener('click', fullscreen);
    el.querySelectorAll('[data-padbind]').forEach(b => b.addEventListener('click', () => { padCap = null; syncPanel(); b.textContent = '단추를 누르세요'; b.classList.add('on'); const a = b.dataset.padbind; padCap = i => { if (padRebind(a, i)) G.snd('select'); syncPanel(); }; }));
    el.querySelector('#pad-reset').addEventListener('click', () => { padBinds = clone(PAD_DEF); LS.del(PAD_KEY); syncPanel(); G.snd('select'); });
    el.addEventListener('pointerdown', e => { if (e.target === el) G.toggleTune(false); });   // 창 바깥을 누르면 닫힘
    for (const r of el.querySelectorAll('[data-need]')) r.hidden = typeof G.AU[r.dataset.need] !== 'function';   // 소리 쪽에 그 기능이 있을 때만
    { const m = el.querySelector('#vol-master'), v = el.querySelector('#vv-master'), show = () => { v.textContent = Math.round(+m.value * 100) + '%'; }; m.value = G.AU.master ? G.AU.master() : 1; m.addEventListener('input', () => { G.AU.init(); G.AU.master(+m.value); mirror(); show(); G.snd('jump'); }); show(); }   // 값과 저장은 소리 쪽이 가짐
    showTab(tab); syncPanel();
  }
  function showTab(t) { if (!panel) return; tab = t; panel.querySelectorAll('section[data-tab]').forEach(s => { s.hidden = s.dataset.tab !== t; }); panel.querySelectorAll('[data-go]').forEach(b => { b.classList.toggle('on', b.dataset.go === t); b.hidden = b.dataset.go === ADV && !DEV; }); const b = panel.querySelector('.tbody'); if (b) b.scrollTop = 0; }
  function syncPanel() {
    if (!panel) return; keyNames(); panel.style.setProperty('--z', opt.text > 1 ? opt.text > 1.3 ? 1.3 : 1.15 : 1);
    panel.querySelectorAll('[data-opt]').forEach(g => { const k = g.dataset.opt, v = JSON.stringify(k === 'lang' ? window.L10N.lang : k === 'mono' ? !!G.AU.mono && G.AU.mono() : opt[k]); g.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }); });
    for (const a in PAD_NAME) panel.querySelector('#pad-' + a).textContent = padBinds[a].map(i => GLYPH[style()][i]).join(', ');
    panel.querySelectorAll('[data-padbind]').forEach(b => { b.textContent = '바꾸기'; b.classList.remove('on'); });
    panel.querySelector('#pad-state').textContent = pads().length ? '게임패드가 연결되어 있어요. 이동은 왼쪽 스틱이나 십자키예요.' : '게임패드를 연결하고 아무 단추나 누르면 바로 쓸 수 있어요.';
    const fb = panel.querySelector('#pf-fs'); if (fb) fb.textContent = fsEl() ? '끄기' : '켜기';
  }
  function panelShown(on) { if (on) { const A = panel.querySelector('#pad-sec'), B = panel.querySelector('div.tkeys:not(.tsec)'); if (device === 'pad') A.parentNode.insertBefore(A, B); else B.after(A);   /* 지금 쓰는 쪽을 먼저 */ syncPanel(); if (device !== 'touch') focusRow(rowsNow()[0]); } else { padCap = null; if (panel && panel.contains(document.activeElement)) document.activeElement.blur(); } }
  const box = () => io || panel, rowsNow = () => [...box().querySelectorAll('[data-row]')].filter(r => r.offsetParent);
  function focusRow(r) { if (!r) return; const t = r.matches('button,input,select') ? r : r.querySelector('button.on,input') || r.querySelector('button,select'); if (t) { t.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); } }
  function panelNav(a) {
    if (padCap && a !== 'pause') return;
    const cur = document.activeElement, inside = box().contains(cur) ? cur : null, L = rowsNow(), i = inside ? L.findIndex(r => r.contains(cur)) : -1, onTab = inside && cur.dataset.go;
    if (a === 'pause') { if (padCap) { padCap = null; syncPanel(); return; } if (io) closeIO(); else G.toggleTune(false); G.snd('tick'); return; }
    if (a === 'tabL' || a === 'tabR') { if (io) return; const T = [...panel.querySelectorAll('[data-go]')].filter(b => !b.hidden), k = T.findIndex(b => b.dataset.go === tab), n = T[(k + (a === 'tabL' ? T.length - 1 : 1)) % T.length]; showTab(n.dataset.go); if (onTab) n.focus(); else focusRow(rowsNow()[0]); G.snd('tick'); return; }
    if (a === 'up' || a === 'down') { const n = onTab ? (a === 'down' ? 0 : -1) : i < 0 ? 0 : i + (a === 'down' ? 1 : -1); if (n < 0) { const b = panel && !io && panel.querySelector('[data-go].on'); if (b) b.focus(); } else focusRow(L[Math.min(n, L.length - 1)]); G.snd('tick'); return; }
    if (a === 'left' || a === 'right') {
      const d = a === 'left' ? -1 : 1; if (onTab) return panelNav(d < 0 ? 'tabL' : 'tabR'); if (!inside) return focusRow(L[0]);
      if (cur.type === 'range') { cur.value = +cur.value + d * +cur.step; cur.dispatchEvent(new Event('input')); return; }
      if (cur.tagName === 'SELECT') { cur.selectedIndex = Math.max(0, Math.min(cur.options.length - 1, cur.selectedIndex + d)); return; }
      const g = cur.closest('.seg,.tp'), B = g ? [...g.querySelectorAll('button')] : [], n = B[B.indexOf(cur) + d]; if (n) { n.focus(); if (g.hasAttribute('data-live')) n.click(); else G.snd('tick'); } return;
    }
    if (a === 'confirm') { if (inside && cur.tagName === 'BUTTON') cur.click(); else if (!inside) focusRow(L[0]); }
  }
  // 창이 열려 있을 때의 키보드: 방향키로 줄과 값을 옮기고, 게임에는 넘기지 않음. (?dev에서 창 밖을 만지는 중이면 게임을 그대로 조작)
  addEventListener('keydown', e => {
    if (!G || !panelOpen() || G.capturing()) return; const t = e.target, inside = t instanceof Element && box().contains(t);
    if (DEV && !io && !inside) return;
    if (e.code === 'Tab' || e.ctrlKey || e.metaKey) { e.stopImmediatePropagation(); return; }
    if (t.tagName === 'TEXTAREA' && e.code !== 'Escape') { e.stopImmediatePropagation(); return; }
    const a = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Escape: 'pause', KeyT: 'pause', KeyQ: 'tabL', KeyE: 'tabR', Enter: 'confirm', Space: 'confirm' }[e.code];
    e.stopImmediatePropagation(); if (a) { e.preventDefault(); if (!(e.repeat && (a === 'confirm' || a === 'pause'))) panelNav(a); }
  }, true);

  // ───────────── 매 프레임 (game.js의 handleMenus 맨 앞) ─────────────
  let ticks = 0;
  function tick() {
    if (!G) return false;
    pollPad(); healTick(); feelPad(); teach(); if (toastQ && !toastWait()) toast(toastQ); if (screen === 'first' && G.mode !== 'title') screen = null;
    const s = G.S; if (G.mode === 'play' && s && !G.echo) { const d = { '편하게': 0, '보통': 1, '도전': 2 }[G.difficulty]; s.diffMin = Math.min(d, s.diffMin ?? (s.time < 5 ? d : 0)); }   // 지금까지 고른 가장 쉬운 난이도 (업적용)
    if (++ticks % 30 === 0 && s && G.room && ['play', 'bench', 'ending', 'pause'].includes(G.mode)) checkAch(s);
    if (panelOpen() && (io || !DEV)) { for (const k in G.pressed) G.pressed[k] = false; return true; }
    if (G.busy) return !!(screen || dialog);
    return screenKeys();
  }
  function attach(host) {
    G = host; if (document.body) document.body.dataset.input = device; applyOpt();
    // 타이틀 오른쪽 위: 언어와 전체 화면
    const bar = document.createElement('div'); bar.id = 'pf-corner'; bar.innerHTML = `<button type="button" id="pf-lang"></button>${fsCan() ? '<button type="button" id="pf-full" aria-label="전체 화면"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button>' : ''}`; document.body.append(bar);
    const lb = bar.querySelector('#pf-lang'), show = () => { lb.textContent = window.L10N.lang === 'ko' ? 'English' : '한국어'; }; show(); window.L10N.onChange(() => { show(); syncPanel(); });
    bar.addEventListener('click', e => { if (e.target === lb) window.L10N.set(window.L10N.lang === 'ko' ? 'en' : 'ko', true); else if (e.target.id === 'pf-full') fullscreen(); else if (e.target.id === 'pf-quit') { mirror(); DESK.quit(); } e.target.blur(); });
    if (DESK && DESK.quit) bar.insertAdjacentHTML('beforeend', '<button type="button" id="pf-quit">끝내기</button>');
    if (!LS.get(HELLO) && !LS.get(OPT_KEY) && !slotsUsed().length) { screen = 'first'; firstI = 0; }
  }
  const api = window.PLATFORM = {
    attach, mend, covers, textK, onDiff() {}, get lesson() { return lesson; }, get newsOn() { return newsOn; }, mirror, tick, draw, big, opt, setOpt, DEV, html, bindPanel, panelShown, showTab, syncPanel, panelOpen, open, close, titleItems, toast,
    padLab, sys, drawCap, padRebind, get padBinds() { return padBinds; }, get device() { return device; }, setDevice, healKey,
    slotKey, setSlot, writeSave, slotInfo, exportText, importTo, get slot() { return slot; }, get screen() { return screen; }, get dialog() { return dialog; }, get sel() { return sel; },
    ACH, ach, news, checkAch, fullscreen, autoPause, percent, clock,
    get flash() { return opt.flash; }, get shake() { return opt.shake; },
  };
})();
