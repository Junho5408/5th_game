// 2·3스테이지의 갈래: 두 열쇠를 찾아 오는 큰 문, 달 웅덩이, 놀이가 다른 방들, 갈래를 알려 주는 그림
//
// 2스테이지  ember2에서 갈라짐. 오른쪽은 잿불 길(끝: ember12의 붉은 밑불), 바닥 뚜껑 아래는 옹기골 길(끝: kiln9의 푸른 밑불).
//            둘을 모으면 ember11 꼭대기의 화로 문이 열림. 어느 쪽부터 가도 됨
//   kiln4 → kiln7 물레간 → kiln8 불숨 고개 → kiln9 덜 빚은 가마(흙타래) → kiln2로 올라옴
// 3스테이지  frost10에서 갈라짐. 위는 별자리(frost12, 환한 반달), 아래는 겹달 골짜기(moon1~5 → moon8 → moon7, 그늘진 반달).
//            둘을 모으면 frost6 끝의 겹달 문이 열림
// 되돌아가기  달그림자를 얻으면 아래 두 스테이지의 달 웅덩이(well1: 뿌리 금고 위, well2: 녹아내린 다리 위)가 눈을 뜸. 웅덩이마다 달그림자가 빨라짐
//
// 이 파일에서 더해진 방 속성
//   r.seal {x, y, keys: [이름 둘], look} 두 열쇠의 문(막는 칸은 r.gates의 g: 'seal')     r.keys [{x, y, k, after}] 열쇠. after는 보스를 이긴 뒤에
//   r.mural {x, y, keys, look} 갈림길의 벽그림     r.wheels [{x, y, w, dir}] 도는 물레(축을 베면 거꾸로)     r.pestles [{x, w, y, ph}] 흙 찧는 공이
//   r.breath {x0, x1, per} 가마의 불숨(바람 오는 쪽 가까이에 벽이 있으면 안전)     r.mirror {c, orbs, beams, g} 거울 그림자
//   r.well {x, y} 달 웅덩이     r.gates의 key: true는 '불씨로 여는 곳' 표시에서 뺌
(function () {
  'use strict';
  const WD = window.WORLD, T = WD.T, { rooms, mapLayout, makeRoom } = WD;
  const stg = id => /^(ember|kiln|well2)/.test(id) ? 2 : /^(frost|rime|moon|memory)/.test(id) ? 3 : 1;
  const room = (id, name, w, h, theme, stage, track) => { const r = rooms[id] = makeRoom(id, name, w, h).border(); Object.assign(r, { theme, stage, track, texts: r.texts, wind: [], pots: [], levers: [], lifts: [], bellows: [], gates: [] }); return r; };
  const pots = (r, y, ...xs) => { for (const [i, x] of xs.entries()) r.pots.push([x, y, (x * 7 + y + i) % 4]); return r; };
  const hatch = (up, x0, x1, mu, down, md) => { const u = rooms[up], y = u.h - 2; u.fill(x0, y, x1, y, '=').fill(x0, y + 1, x1, y + 1, '.'); u.mark(mu, (x0 + x1) >> 1, y - 1); u.links.down = { to: down, at: md }; rooms[down].links.up = { to: up, at: mu }; };
  const roof = (r, x0, x1, k) => { r.fill(x0, 0, x1, 1, '.').fill(x0 - 2, 5, x1 + 2, 5, '=').mark(k, (x0 + x1) >> 1, 4); return r; };

  // ───────────── 2스테이지: 옹기골 아랫마을 ─────────────
  // 물레간: 용암 위에서 도는 물레를 갈아탐. 물레는 올라선 것을 옆으로 나르고, 그 끝에서는 공이가 흙을 찧음. 축을 베면 거꾸로 돎
  {
    const r = room('kiln7', '물레간', 64, 22, 'kiln', 2, 'ember'); roof(r, 55, 58, 'u');
    r.fill(60, 9, 62, 9, '=').fill(54, 13, 57, 13, '=').fill(60, 16, 62, 16, '='); r.fill(12, 20, 47, 20, 'v');
    r.fill(41, 18, 45, 18, '=').fill(31, 16, 36, 16, '=').fill(22, 18, 27, 18, '=').fill(14, 15, 19, 15, '='); r.fill(1, 9, 5, 9, '=').fill(7, 12, 9, 12, '=');
    r.wheels = [{ x: 41, y: 18, w: 5, dir: 1 }, { x: 31, y: 16, w: 6, dir: 1 }, { x: 22, y: 18, w: 6, dir: -1 }, { x: 14, y: 15, w: 6, dir: 1 }];
    r.pestles = [{ x: 33, w: 2, y: 16, ph: 0 }, { x: 25, w: 2, y: 18, ph: 1.3 }, { x: 16, w: 2, y: 15, ph: 0.6 }];
    pots(r, 19, 49, 50, 59, 10); pots(r, 8, 2, 3); pots(r, 15, 61);
    r.ent('T', 29, 7).ent('T', 9, 6).ent('stove', 52, 19).ent('G', 4, 8);
    r.text(47, 12, '물레의 축을 베면 거꾸로 돈다').text(27, 12, '공이가 들린 사이에');
  }
  // 불숨 고개: 가마 안쪽에서 불숨이 불어 올 때마다 벽 뒤로 숨음
  {
    const r = room('kiln8', '불숨 고개', 64, 22, 'kilnIn', 2, 'ember'); roof(r, 8, 11, 'u');
    r.fill(3, 9, 6, 9, '=').fill(8, 13, 11, 13, '=').fill(3, 16, 6, 16, '='); r.fill(63, 17, 63, 19, '.').mark('b', 61, 19);
    r.fill(19, 17, 20, 19, '#').fill(27, 17, 28, 19, '#').fill(32, 20, 42, 20, 'v').fill(34, 17, 37, 17, '=').fill(38, 14, 39, 19, '#').fill(49, 17, 50, 19, '#');
    r.breath = { x0: 13, x1: 55, per: 4.6 };
    pots(r, 19, 2, 14, 22, 58); pots(r, 16, 27, 49); r.ent('A', 24, 19).ent('T', 45, 9).ent('stove', 46, 19).ent('R', 59, 19).ent('G', 4, 8);
    r.text(12, 14, '불숨이 오기 전에 벽 뒤로');
  }
  // 덜 빚은 가마: 흙타래의 방. 두 풀무의 바람이 가운데 양쪽에서 솟음
  {
    const r = room('kiln9', '덜 빚은 가마', 44, 22, 'kilnIn', 2, 'ember'); r.fill(0, 17, 0, 19, '.').mark('a', 2, 19).mark('c', 21, 19);
    r.fill(38, 0, 40, 1, 'q').fill(36, 5, 42, 5, '=').mark('u', 39, 4); r.gates.push({ x0: 38, y0: 0, x1: 40, y1: 1, g: 'lid', key: true }); r.levers.push({ x: 42, y: 4, g: 'lid', also: 'kiln2:gate:lid', after: 'coilDead' });
    r.fill(36, 16, 39, 16, '=').fill(40, 12, 42, 12, '=').fill(35, 8, 38, 8, '=').fill(4, 16, 7, 16, '=');
    r.bellows.push({ x: 10, y: 19, g: 1, dur: 2.2, dir: 1 }, { x: 32, y: 19, g: 2, dur: 2.2, dir: -1 }); r.wind.push({ x0: 13, x1: 15, y0: 6, y1: 19, fy: -420, bel: 1 }, { x0: 27, x1: 29, y0: 6, y1: 19, fy: -420, bel: 2 });
    r.ent('coil', 24, 18); r.keys = [{ x: 21, y: 18, k: 'blue', after: 'coilDead' }];
    r.links = { left: { to: 'kiln8', at: 'b' } }; rooms.kiln8.links.right = { to: 'kiln9', at: 'a' };
  }
  hatch('kiln4', 50, 52, 'd', 'kiln7', 'u'); hatch('kiln7', 4, 6, 'd', 'kiln8', 'u');
  {   // kiln2 바닥의 뚜껑: 흙타래의 방에서 걸쇠를 쳐야 열림. 화로 벽은 오른쪽에서도 걸쇠로 열 수 있음(잿불 길부터 온 사람)
    const r = rooms.kiln2; r.fill(7, 20, 9, 21, 'q').mark('k', 8, 19); r.gates.push({ x0: 7, y0: 20, x1: 9, y1: 21, g: 'lid', key: true }); r.hatches = [{ x0: 7, x1: 9, y: 20, g: 'lid' }];
    r.links.down = { to: 'kiln9', at: 'u' }; rooms.kiln9.links.up = { to: 'kiln2', at: 'k' }; r.levers.push({ x: 57, y: 19, g: 1 }); r.pots = r.pots.filter(p => p[0] !== 57);
  }
  // 갈림길: 뚜껑의 걸쇠가 위에도 있음
  { const r = rooms.ember2; r.levers = [{ x: 9, y: 19, g: 'lid', also: 'kiln4:gate:lid' }]; for (const id of ['ember2', 'kiln4']) for (const g of rooms[id].gates) if (g.g === 'lid') g.key = true;
    r.mural = { x: 8.6, y: 14.4, keys: ['red', 'blue'], look: 'hearth' }; r.text(3, 11, '화로 문에는 밑불이 둘 든다. 하나는 재 너머 풀무에, 하나는 옹기골 아랫가마에 있다'); }
  rooms.ember12.keys = [{ x: 37, y: 18, k: 'red' }]; rooms.ember12.braz.forEach(b => { b.hold = 12; });
  { const r = rooms.ember11; r.fill(39, 4, 39, 6, 'q'); r.gates.push({ x0: 39, y0: 4, x1: 39, y1: 6, g: 'seal', key: true }); r.seal = { x: 38, y: 6, keys: ['red', 'blue'], look: 'hearth' }; }

  // ───────────── 3스테이지: 겹달 골짜기의 바닥 ─────────────
  // 거울 그림자: 오른쪽 절반에 거꾸로 선 내 그림자. 그림자가 빛에 닿으면 나도 다치고, 달 방울은 그림자만 만질 수 있음
  {
    const r = room('moon8', '마주 걷는 그림자', 60, 22, 'moon', 3, 'crystal'); roof(r, 9, 12, 'u'); r.fill(13, 9, 15, 9, '=').fill(9, 13, 12, 13, '=').fill(13, 16, 15, 16, '=');
    r.fill(6, 2, 6, 15, '#').fill(6, 16, 6, 19, 'q').gates.push({ x0: 6, y0: 16, x1: 6, y1: 19, g: 'twin', key: true }); r.fill(40, 20, 58, 20, '.').fill(40, 21, 58, 21, '^').fill(38, 2, 39, 21, '#');
    r.fill(26, 16, 29, 16, '=').fill(20, 13, 23, 13, '=').fill(26, 10, 29, 10, '=').fill(33, 13, 37, 13, '=').fill(32, 7, 37, 7, '=');
    r.mirror = { c: 39, g: 'twin', orbs: [[56, 11], [42, 18], [43, 5]], beams: [{ x: 52.5, y0: 2, y1: 20, on: 1.5, off: 1.5, ph: 0 }, { x: 46.5, y0: 2, y1: 20, on: 1.4, off: 1.8, ph: 1.4 }, { x: 50.5, y0: 2, y1: 10, on: 1.6, off: 1.4, ph: 0.7 }] };
    r.ent('i', 24, 7).ent('lamp', 31, 5).ent('G', 28, 9);
    r.text(17, 10, '건너편의 나는 빛에 닿으면 안 된다').text(1, 13, '아래로');
  }
  // 달 뜨는 못: 겹귀의 방
  {
    const r = room('moon7', '달 뜨는 못', 44, 22, 'moon', 3, 'crystal'); r.still = true; r.fill(2, 0, 4, 1, '.').fill(1, 5, 6, 5, '=').mark('u', 3, 4).mark('c', 21, 19).mark('a', 5, 19);
    r.fill(4, 16, 8, 16, '=').fill(1, 12, 4, 12, '=').fill(5, 8, 8, 8, '=').fill(35, 16, 39, 16, '=').fill(39, 12, 42, 12, '='); r.gate = [[2, 1], [3, 1], [4, 1]];
    r.ent('ear', 28, 18).ent('G', 41, 11); r.keys = [{ x: 21, y: 18, k: 'dim', after: 'earDead' }];
  }
  hatch('moon5', 9, 11, 'd', 'moon8', 'u'); hatch('moon8', 2, 4, 'd', 'moon7', 'u');
  {   // 물레 도는 못 꼭대기에서 별무리 연못으로: 걸쇠를 쳐야 열림
    const r = rooms.moon3; r.fill(35, 0, 37, 1, 'q').fill(34, 5, 38, 5, '=').fill(36, 8, 38, 8, '=').mark('u', 36, 4); r.gates.push({ x0: 35, y0: 0, x1: 37, y1: 1, g: 'lid', key: true }); r.levers.push({ x: 38, y: 7, g: 'lid', also: 'frost6:gate:lid' });
    const f = rooms.frost6; f.fill(30, 20, 32, 21, 'q').mark('d', 31, 19); (f.gates ||= []).push({ x0: 30, y0: 20, x1: 32, y1: 21, g: 'lid', key: true }); f.hatches = [{ x0: 30, x1: 32, y: 20, g: 'lid' }]; f.links.down = { to: 'moon3', at: 'u' }; r.links.up = { to: 'frost6', at: 'd' };
    f.fill(35, 2, 36, 13, '#').fill(35, 14, 36, 19, 'q').gates.push({ x0: 35, y0: 14, x1: 36, y1: 19, g: 'seal', key: true }); f.seal = { x: 36, y: 19, keys: ['lit', 'dim'], look: 'moons' };
  }
  { const r = rooms.frost10; r.mural = { x: 30.6, y: 15.2, keys: ['lit', 'dim'], look: 'moons' }; r.text(19, 7, '겹달 문에는 반달이 둘 든다. 하나는 별자리 사이에, 하나는 골짜기 바닥에 있다'); }
  rooms.frost12.keys = [{ x: 36, y: 10, k: 'lit' }];

  // ───────────── 달 웅덩이: 3스테이지의 기술로 아래 스테이지에 되돌아올 이유 ─────────────
  // 뿌리 금고 천장 위: 뒤집을 때마다 딛던 것이 사라지는 뿌리 다리
  {
    const r = room('well1', '뿌리 위의 달 웅덩이', 48, 22, 'grove', 1, 'grove'); r.fill(3, 20, 5, 21, '.').mark('a', 9, 19);
    r.fill(14, 20, 40, 20, '.').fill(14, 21, 40, 21, '^').fill(41, 12, 46, 19, '#');
    r.flips = [{ x0: 16, x1: 18, y0: 17, y1: 17, s: 0 }, { x0: 22, x1: 24, y0: 15, y1: 15, s: 1 }, { x0: 28, x1: 30, y0: 13, y1: 13, s: 0 }, { x0: 33, x1: 33, y0: 2, y1: 19, s: 0 }]; r.hooks = [{ x: 36, y: 7 }];
    r.well = { x: 43, y: 11 }; r.ent('F', 20, 9).ent('i', 26, 7).ent('G', 45, 11); r.text(11, 13, '딛고, 뒤집고, 다음 뿌리로');
    const v = rooms.vault; v.fill(2, 0, 4, 1, '.').fill(1, 5, 3, 5, '=').fill(4, 9, 6, 9, '=').fill(1, 13, 3, 13, '=').fill(4, 16, 6, 16, '=').mark('u', 2, 4); v.links.up = { to: 'well1', at: 'a' }; r.links = { down: { to: 'vault', at: 'u' } };
    (v.later ||= []).push({ x: 3, y: 3, k: 'shade', to: 'well1' });
  }
  // 녹아내린 다리 위: 식은 가마에 고인 달빛. 빛살 다리와 폭포를 뒤집어 건넘
  {
    const r = room('well2', '재 위의 달 웅덩이', 48, 22, 'kilnIn', 2, 'ember'); r.still = true; r.fill(11, 20, 15, 21, '.').mark('a', 8, 19); r.fill(20, 20, 39, 20, 'v');
    r.flips = [{ x0: 21, x1: 24, y0: 18, y1: 18, s: 1, burn: true }, { x0: 27, x1: 29, y0: 16, y1: 16, s: 0 }]; r.hooks = [{ x: 33, y: 9 }]; r.falls = [{ x0: 37, x1: 38, y0: 2, y1: 19 }];
    r.well = { x: 43, y: 19 }; r.ent('lamp', 25, 8).ent('T', 31, 5).ent('G', 45, 19); r.fill(1, 14, 5, 14, '='); r.text(16, 14, '빛살은 그림자에서만 다리가 된다');
    const e = rooms.ember5; e.fill(44, 0, 48, 1, '.'); e.hooks = [{ x: 46, y: 11 }, { x: 46, y: 1 }]; e.links.up = { to: 'well2', at: 'a' }; r.links = { down: { to: 'ember5', at: 'c' } }; (e.later ||= []).push({ x: 46, y: 3, k: 'vine', to: 'well2' });
  }

  Object.assign(mapLayout, {
    kiln7: { x: 26, y: 0, w: 6, h: 2 }, kiln8: { x: 26, y: 2, w: 6, h: 2 }, kiln9: { x: 32, y: 2, w: 5, h: 2 },
    moon8: { x: 108, y: -17, w: 6, h: 2 }, moon7: { x: 108, y: -15, w: 5, h: 2 }, well1: { x: -4, y: 0, w: 4, h: 2 }, well2: { x: 37, y: -6, w: 5, h: 2 },
  });
  for (const id in mapLayout) if (stg(id) > 1) mapLayout[id].y -= 4;   // 1스테이지 광산 방들과 겹치지 않게 2·3스테이지를 통째로 위로
  for (const id in rooms) if (rooms[id].still) rooms[id].flips ||= [];

  // ───────────── 글 ─────────────
  const KEY = {
    red: { name: '붉은 밑불', sub: '재 속에 묻어 두어도 꺼지지 않는 불', col: '#ff8a4a', at: 'ember12' }, blue: { name: '푸른 밑불', sub: '가마 속에서 가장 뜨겁던 불', col: '#7ad4ff', at: 'kiln9' },
    lit: { name: '환한 반달', sub: '빛 쪽의 달 조각', col: '#ffe2a0', at: 'frost12' }, dim: { name: '그늘진 반달', sub: '그림자 쪽의 달 조각', col: '#c4a6ff', at: 'moon7' },
  };
  const TXT = {
    need: { hearth: '밑불이 모자라다', moons: '달이 이지러져 있다' }, more: { red: '붉은 밑불은 재의 협곡 위, 숨은 풀무에', blue: '푸른 밑불은 옹기골 아래, 덜 빚은 가마에', lit: '환한 반달은 뒤집힌 연못 위, 별자리 사이에', dim: '그늘진 반달은 겹달 골짜기 바닥, 달 뜨는 못에' },
    open: { hearth: '화로 문이 열렸다', moons: '겹달이 차올랐다' },
    wellT: '달 웅덩이', wellHint: '숲 입구의 뿌리 금고 위, 잿불의 녹아내린 다리 위에서 달빛이 고인다', wellGot: n => `달 웅덩이 ${n} / 2`, wellSub: '달그림자가 더 빨리 돌아온다', wellAsk: '웅덩이에 서서 달그림자',
    twin: n => `달 방울 ${n} / 3`,
  };
  const SEALS = { ember11: s => s.crabDead || s.visited.ember7 || s.visited.ember4 || s.visited.frost1, frost6: s => s.hartDead || s.visited.frost7 || s.visited.frost4 };

  WD.attachRoads = E => {
    const { P, INK, UI, FONT, VW, VH, snd, burst, cx, cy, overlap, mass, form, poly, ell, limb, strokes, dots, halo, hypha, blade, at, flameAt, lerp, hexA, litSprite, PROP } = E, mix = (...a) => window.ART.mix(...a);
    let D = { room: null }, seenGate = null;
    const has = k => !!E.S.got['key:' + k], isOpen = (id, g = 'seal') => !!E.S.got[`${id}:gate:${g}`], cyc01 = (t, per, ph) => ((t + ph) % per + per) % per;
    // 이 문이 생기기 전의 저장: 이미 그 너머를 다녀온 사람에게는 열려 있음
    function prep() {
      const R = E.room, S = E.S; for (const id in SEALS) if (!isOpen(id) && SEALS[id](S)) S.got[`${id}:gate:seal`] = true;
      for (const g of R.gates || []) if (g.g === 'seal' && isOpen(R.id)) for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) E.grid[y][x] = '.';
    }
    function build() {
      const R = E.room; D = { room: R, t: 0, wheels: (R.wheels || []).map(w => ({ ...w, a: 0, v: w.dir * 118, pop: 0 })), orbs: (R.mirror ? R.mirror.orbs : []).map(([x, y], i) => ({ x, y, i, got: isOpen(R.id, R.mirror.g) })), twinHit: 0, seal: null, cast: 0, exits: exits(R), wellT: 0, was: E.phase, said: 0 };
    }
    // 바닥 틈과 천장 구멍: 잎·재·눈과 새는 빛으로 알려 줌
    function exits(R) {
      const out = [], run = (y, ok, dir) => { let a = -1; for (let x = 0; x <= R.w; x++) { const on = x < R.w && ok(x); if (on && a < 0) a = x; if (!on && a >= 0) { out.push({ x: a * T, w: (x - a) * T, y: y * T, dir }); a = -1; } } };
      if (R.links.down) run(R.h - 2, x => (R.grid[R.h - 1][x] === '.' && '=.'.includes(R.grid[R.h - 2][x])) || ((R.hatches || []).some(h => x >= h.x0 && x <= h.x1)), 'down');
      if (R.links.up) run(2, x => '.b'.includes(R.grid[0][x]) || ((R.gates || []).some(g => g.g === 'lid' && g.y0 === 0 && x >= g.x0 && x <= g.x1)), 'up'); return out;
    }
    const exitOpen = e => { const x = Math.floor((e.x + e.w / 2) / T), y = e.dir === 'down' ? E.room.h - 1 : 0; return E.tileAt(x, y) === '.'; };

    // ── 매 순간 ──
    const PEST = { per: 2.9, up: 1.35, shake: 0.55, drop: 0.12, hold: 0.4 };
    const pestle = p => { const q = cyc01(D.t, PEST.per, p.ph), top = 6.5 * T, low = p.y * T; if (q < PEST.up) return { y: top, st: 'up' }; let u = q - PEST.up; if (u < PEST.shake) return { y: top, st: 'shake', k: u / PEST.shake }; u -= PEST.shake; if (u < PEST.drop) return { y: top + (low - top) * (u / PEST.drop) ** 2, st: 'drop' }; u -= PEST.drop; if (u < PEST.hold) return { y: low, st: 'hold' }; u -= PEST.hold; return { y: low + (top - low) * Math.min(1, u / (PEST.per - PEST.up - PEST.shake - PEST.drop - PEST.hold)), st: 'rise' }; };
    const BREATH = { warn: 1.15, blow: 1.15 };
    const breath = () => { const b = E.room.breath; if (!b) return null; const q = cyc01(D.t, b.per, 0), q0 = b.per - BREATH.warn - BREATH.blow; return q < q0 ? { st: 'rest', k: q / q0 } : q < q0 + BREATH.warn ? { st: 'warn', k: (q - q0) / BREATH.warn } : { st: 'blow', k: (q - q0 - BREATH.warn) / BREATH.blow }; };
    // 불어오는 쪽(오른쪽) 세 칸 반 안에, 몸을 가려 주는 벽이 있으면 안전
    const sheltered = o => { const y = Math.floor((o.y + o.h - 8) / T), x0 = Math.floor((o.x + o.w) / T); for (let x = x0; x <= x0 + 3; x++) if (E.solidAt(x, y)) return true; return false; };
    const beamOn = b => { const q = cyc01(D.t, b.on + b.off, b.ph); return q < b.on ? { on: true, k: Math.min(1, q / 0.1, (b.on - q) / 0.1) } : { on: false, k: Math.max(0, 1 - (b.on + b.off - q) / 0.55) }; };
    const twinX = () => 2 * E.room.mirror.c * T - cx(P), twinOn = () => { const m = E.room.mirror; return m && cx(P) > 18.8 * T && cx(P) < m.c * T; };
    function update(dt) {
      const R = E.room, S = E.S; if (D.room !== R) return; D.t += dt; D.twinHit = Math.max(0, D.twinHit - dt); D.cast = Math.max(0, D.cast - dt);
      const can = !P.dead && P.hazardT <= 0;
      for (const w of D.wheels) {
        w.pop = Math.max(0, w.pop - dt * 3); w.v += (w.dir * 118 - w.v) * Math.min(1, dt * 7); w.a += w.v * dt;
        if (can && P.onGround && Math.abs(P.y + P.h - w.y * T) < 2 && cx(P) > w.x * T && cx(P) < (w.x + w.w) * T) E.moveX(P, w.v * dt);
      }
      for (const p of R.pestles || []) { const q = pestle(p), x = p.x * T; if (q.st !== p.was) { if (q.st === 'hold' && p.was) { snd('rock', x); if (Math.abs(x - cx(P)) < 400) E.shake(4); burst(x + p.w * 12, p.y * T, 12, '#c98a64', 190, 0.5, 3); } if (q.st === 'shake') snd('crumble', x, 0.4); p.was = q.st; }
        if (can && (q.st === 'drop' || q.st === 'hold') && overlap(P, { x: x + 5, y: q.y - 60, w: p.w * T - 10, h: 58 })) E.hurt(1, x + p.w * 12); }
      const br = breath(); if (br) {
        const b = R.breath; if (br.st !== D.brWas) { if (br.st === 'warn') snd('gather', b.x1 * T, 0.8); if (br.st === 'blow' && D.brWas) { snd('flame', cx(P)); snd('gust', cx(P)); E.shake(6); } D.brWas = br.st; }
        if (br.st === 'blow' && br.k > 0.1 && br.k < 0.85 && can && P.x > b.x0 * T && P.x < b.x1 * T && !sheltered(P)) E.hurt(1, P.x + 200);
      }
      if (R.mirror) mirror(R.mirror, can);
      for (const k of keysHere()) if (can && overlap(P, { x: k.x * T - 8, y: k.y * T - 10, w: 40, h: 48 })) take(k);
      if (R.seal && !isOpen(R.id)) seal(R.seal, dt);
      if (R.well && !(S.wells || {})[R.id] && P.onGround && Math.abs(cx(P) - R.well.x * T - 12) < 40 && Math.abs(P.y + P.h - (R.well.y + 1) * T) < 4 && E.phase === 1 && S.shade) soak(R);
      if (S.shade && !S.met.wells && D.t > 5 && P.onGround && !E.busy && (R.well || R.ents.some(e => e.type === 'R')) && !E.bossList().some(b => b && b.state !== 'dead') && !(S.wells && (S.wells.well1 || S.wells.well2))) { S.met.wells = 1; E.showPopup(TXT.wellT, TXT.wellHint); }
    }
    const keysHere = () => (E.room.keys || []).filter(k => !has(k.k) && (!k.after || (E.S[k.after] && !E.echo && !E.bossList().some(Boolean))));
    function take(k) {
      const K = KEY[k.k], S = E.S; S.got['key:' + k.k] = true; snd('ability'); snd('release', cx(P), 0.6); E.shake(4); burst(k.x * T + 12, k.y * T + 8, 40, K.col, 300, 1, 4, -40); burst(k.x * T + 12, k.y * T + 8, 14, '#fffbe6', 180, 0.8, 3, 0);
      E.showPopup(K.name, K.sub); E.saveGame();
    }
    function mirror(m, can) {
      if (!twinOn()) return; const x = twinX(), box = { x: x - 8, y: P.y, w: 16, h: P.h };
      for (const o of D.orbs) if (!o.got && overlap(box, { x: o.x * T - 8, y: o.y * T - 8, w: 40, h: 40 })) {
        o.got = true; snd('star', o.x * T); burst(o.x * T + 12, o.y * T + 12, 24, '#ffe9b4', 220, 0.8, 3, 0); const n = D.orbs.filter(q => q.got).length;
        if (n < D.orbs.length) E.showPopup(TXT.twin(n), ''); else { snd('ability'); E.pull({ g: m.g, x: 6, y: 18 }); }
      }
      if (can && D.twinHit <= 0) for (const b of m.beams) if (beamOn(b).on && beamOn(b).k > 0.9 && overlap(box, { x: b.x * T - 5, y: b.y0 * T, w: 34, h: (b.y1 - b.y0) * T })) { D.twinHit = 1.2; burst(x, cy(P), 24, '#fff0c0', 260, 0.7, 3, 0); snd('hurt', x, 0.5); E.hurt(1, cx(P) - P.face); }
    }
    function seal(s, dt) {
      const near = !P.dead && P.onGround && cx(P) > s.x * T - 74 && cx(P) < s.x * T + 40 && Math.abs(P.y + P.h - (s.y + 1) * T) < 30, n = s.keys.filter(has).length;
      if (D.seal != null) { const was = D.seal; D.seal += dt; for (const [i, t0] of [0.25, 0.75].entries()) if (was < t0 && D.seal >= t0) { snd('star', s.x * T); snd('clink', s.x * T); E.shake(3); burst(s.x * T + (i ? 18 : -18), (s.y - 3.2) * T, 18, KEY[s.keys[i]].col, 200, 0.7, 3, 0); }
        if (was < 1.5 && D.seal >= 1.5) { E.pull({ g: 'seal', x: s.x, y: s.y }); snd('ability'); E.showBanner(TXT.open[s.look], '', 2.6); } return; }
      if (near && n === 2) { D.seal = 0; snd('gather', s.x * T); }
      else if (near && !D.said) { D.said = 1; snd('deny'); const miss = s.keys.find(k => !has(k)); E.showPopup(TXT.need[s.look], TXT.more[miss]); } else if (!near && cx(P) < s.x * T - 200) D.said = 0;
    }
    function soak(R) {
      const S = E.S, w = S.wells ||= {}; w[R.id] = 1; const n = Object.keys(w).length; snd('ability'); snd('toll', cx(P), 0.6); E.shake(5); burst(cx(P), P.y + P.h, 60, '#c9b4ff', 320, 1.2, 4, -30); burst(cx(P), P.y + P.h, 24, '#fff3cf', 200, 1, 3, -60); P.hp = S.maxHp; D.cast = 2.4;
      E.showPopup(TXT.wellGot(n), TXT.wellSub); E.saveGame();
    }
    const wells = () => Object.keys(E.S.wells || {}).length;
    // 칼이 닿은 것: 물레의 축
    function swing(box) {
      let up = false; for (const w of D.wheels) { const x = (w.x + w.w / 2) * T; if (overlap(box, { x: x - 12, y: w.y * T - 28, w: 24, h: 34 }) && !P.swingHits.has(w)) { P.swingHits.add(w); w.dir = -w.dir; w.pop = 1; snd('clink', x); snd('rock', x, 0.5); E.slashSpark(x, w.y * T - 18); up = true; } } return up;
    }

    // ───────────── 그림 ─────────────
    const cache = new Map(), img = (key, w, h, paint) => { let c = cache.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); cache.set(key, c); } return c; };
    const seen = (x0, x1) => x1 > E.cam.x - 60 && x0 < E.cam.x + VW + 60;
    const cone = col => img('cone' + col, 64, 128, g => { const a = g.createLinearGradient(0, 0, 0, 128); a.addColorStop(0, hexA(col, 0)); a.addColorStop(1, hexA(col, 0.6)); g.fillStyle = a; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(50, 128); g.lineTo(14, 128); g.fill(); const b = g.createLinearGradient(0, 0, 64, 0); b.addColorStop(0, '#000'); b.addColorStop(0.3, 'rgba(0,0,0,0)'); b.addColorStop(0.7, 'rgba(0,0,0,0)'); b.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = b; g.fillRect(0, 0, 64, 128); });
    // 틈에서 새는 빛: 밝은 쪽 끝은 방 밖에 두고 옆은 스르르 옅어지게 (끝이 방 안에 있으면 칼로 자른 듯한 가로줄이 생김)
    const seep = col => img('seep' + col, 64, 128, g => { for (let y = 0; y < 128; y++) { const h = 32 - y * 0.1, a = 0.62 * (y / 128) ** 1.5, q = g.createLinearGradient(32 - h, 0, 32 + h, 0); q.addColorStop(0, hexA(col, 0)); q.addColorStop(0.32, hexA(col, a * 0.7)); q.addColorStop(0.5, hexA(col, a)); q.addColorStop(0.68, hexA(col, a * 0.7)); q.addColorStop(1, hexA(col, 0)); g.fillStyle = q; g.fillRect(0, y, 64, 1); } });
    const seepBox = e => { const down = e.dir === 'down', y0 = down ? E.room.h * T + 12 : -12, len = down ? 176 : 222, W = e.w * (down ? 1.7 : 2.1); return { x: e.x + e.w / 2 - W / 2, w: W, y0, y1: down ? y0 - len : y0 + len }; };   // y0: 밝은 끝(방 밖), y1: 사라지는 끝
    const bit = (x, y, a, s, cold, col, k) => { const c = E.ctx; c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = k; if (cold) dots(col, [[0, 0, s * 0.55]]); else { c.fillStyle = INK; blade(s * 2.6, s)(); c.fill(); c.fillStyle = col; c.translate(0.8, 0); blade(s * 2.1, s * 0.66)(); c.fill(); } c.restore(); };
    // 갈래 안내: 틈에서 새는 빛 + 바람에 실려 오르내리는 잎(2스테이지), 눈송이(3스테이지)
    function guides(time) {
      const c = E.ctx, R = E.room, th = E.art.theme, cold = stg(R.id) === 3; const L = cold ? ['#f4f8ff', '#cfe0ff'] : stg(R.id) === 2 ? ['#ffb45a', '#ff8a4a', '#ffe0a0'] : ['#b8ec8a', '#8fe0c0'];
      for (const e of D.exits) {
        if (!seen(e.x, e.x + e.w)) continue; const on = exitOpen(e), mid = e.x + e.w / 2, down = e.dir === 'down', y = down ? e.y : 2 * T, k = on ? 1 : 0.3, B = seepBox(e);
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (0.34 + 0.08 * Math.sin(time * 1.7 + e.x)) * k; c.translate(B.x, B.y0); if (!down) c.scale(1, -1); c.drawImage(seep(th.glow || '#ffe2b4'), 0, -Math.abs(B.y1 - B.y0), B.w, Math.abs(B.y1 - B.y0)); c.restore();
        if (!on) continue;
        for (let i = 0; i < 7; i++) { const u = (time * (0.16 + (i % 3) * 0.045) + i * 0.379) % 1, s = 2.6 + (i % 3) * 0.7, fade = Math.sin(u * Math.PI); const yy = down ? y + 6 - u * 108 : y - 26 + u * 168, xx = mid + Math.sin(time * 1.1 + i * 2.2 + u * 5) * e.w * (down ? 0.2 + u * 0.5 : 0.24 + u * 0.3); bit(xx, yy, Math.sin(time * 2 + i) * 1.3 + i, s, cold, L[i % L.length], 0.85 * fade); }
      }
    }
    // 열쇠 그림: 밑불(타는 숯을 감싼 재)과 반달
    function key(k, r, time, off) {
      const c = E.ctx, K = KEY[k]; if (off) { c.save(); c.globalAlpha *= 0.85; ell(0, 0, r, r)(); c.fillStyle = 'rgba(14,8,14,0.85)'; c.fill(); strokes(hexA(K.col, 0.4), 1.5, () => { c.setLineDash([3, 4]); c.arc(0, 0, r - 1, 0, 7); }); c.setLineDash([]); c.restore(); return; }
      halo(r * 2.6, K.col, 0.6 + 0.12 * Math.sin(time * 5));
      if (k === 'red' || k === 'blue') {
        const h = k === 'red'; for (const [s, col, j] of [[1.1, h ? '#d8452a' : '#3a78e0', 0], [0.76, h ? '#ff8a34' : '#66c4ff', 2], [0.42, h ? '#ffe9a0' : '#eafcff', 4]]) { const w = Math.sin(time * 11 + j) * r * 0.12; form(poly([[0, r * 0.7], [-r * s, r * 0.6, -r * 0.8 * s, -r * 0.1], [-r * 0.5 * s, -r * 0.6 * s, w, -r * 1.45 * s], [r * 0.62 * s, -r * 0.6 * s, r * 0.84 * s, -r * 0.06], [r * s, r * 0.6, 0, r * 0.7]]), col, -r, -r * 1.5, r * 2, r * 2.2, { line: !j, lw: 1.8 }); }
        mass(poly([[-r * 0.95, r * 0.3], [-r * 0.5, r * 0.62, 0, r * 0.42], [r * 0.5, r * 0.62, r * 0.95, r * 0.3], [r * 0.8, r * 1.05, 0, r * 1.1], [-r * 0.8, r * 1.05, -r * 0.95, r * 0.3]]), h ? '#6d4a4a' : '#4c5a7c', -r, r * 0.3, r * 2, r * 0.8, { lw: 1.6, s: 1.6 });
      } else {
        const d = k === 'lit' ? 1 : -1; c.save(); c.scale(d, 1); mass(poly([[r * 0.12, -r * 1.1], [-r * 1.3, -r, -r * 1.3, r, r * 0.12, r * 1.1], [r * 0.34, r * 0.4, -r * 0.1, r * 0.1], [r * 0.3, -r * 0.3, r * 0.12, -r * 1.1]]), k === 'lit' ? '#ffeebc' : '#b79cff', -r, -r, r * 1.3, r * 2.2, { lw: 1.8, s: r * 0.26 }); dots(k === 'lit' ? 'rgba(214,150,80,0.45)' : 'rgba(70,40,150,0.5)', [[-r * 0.5, -r * 0.35, r * 0.17], [-r * 0.3, r * 0.35, r * 0.24], [-r * 0.72, r * 0.18, r * 0.1]]); c.restore();
      }
    }
    // 두 자리가 난 문
    function drawSeal(s, time) {
      const c = E.ctx, x = s.x * T + (s.look === 'moons' ? 0 : 12), y = (s.y + 1) * T, open = isOpen(E.room.id), t = D.seal, put = i => has(s.keys[i]) && (open || t == null ? open || true : true), glow = open ? 0.25 : 0.4 + 0.2 * Math.sin(time * 2);
      c.save(); c.translate(x, y);
      if (s.look === 'hearth') {   // 화로 문: 벽돌 아치와 두 불자리
        const gone = t != null && t > 1.5 || open; mass(poly([[-31, 0], [-32, -78], [-24, -112, 2, -113], [26, -113, 30, -78], [30, 0], [20, 0], [20, -66], [-20, -66], [-21, 0]]), '#94604f', -32, -112, 62, 112, { lw: 2.2, s: 5 }); strokes('rgba(60,20,20,0.5)', 1.3, () => { for (let i = 0; i < 6; i++) { const yy = -8 - i * 11; c.moveTo(-31, yy); c.lineTo(-21, yy); c.moveTo(20, yy); c.lineTo(30, yy); } c.moveTo(-26, -72); c.lineTo(26, -72); });
        if (!gone) { mass(poly([[-20, 0], [-20, -66], [20, -66], [20, 0]]), '#4a2a2c', -20, -66, 40, 66, { lw: 2, s: 4 }); strokes('#c4886a', 3, () => { for (const q of [-12, 0, 12]) { c.moveTo(q, -4); c.lineTo(q, -62); } }); strokes('#8d5a4a', 2.4, () => { for (const q of [-18, -40]) { c.moveTo(-18, q); c.lineTo(18, q); } }); c.save(); c.translate(0, -30); halo(40, '#ff8a4a', glow * (0.4 + 0.6 * s.keys.filter(has).length / 2)); c.restore(); }
        for (const i of [0, 1]) { c.save(); c.translate(i ? 14 : -14, -90); const lit = has(s.keys[i]) && (t == null || t > (i ? 0.75 : 0.25)); mass(ell(0, 0, 11.6, 11.6), '#6a3f3a', -12, -12, 23, 23, { lw: 1.8, s: 2 }); c.fillStyle = '#1c0d12'; ell(0, 0, 8.6, 8.6)(); c.fill(); if (lit || open) { c.save(); c.translate(0, 1.5); key(s.keys[i], 6.4, time); c.restore(); } else strokes(hexA(KEY[s.keys[i]].col, 0.5 + 0.3 * Math.sin(time * 3 + i)), 1.5, () => c.arc(0, 0, 5.4, 0, 7)); c.restore(); }
      } else {   // 겹달 문: 두 반달이 맞물리면 둥근 달
        c.translate(0, -188); halo(70, '#d9ccff', glow * 0.7); mass(ell(0, 0, 33, 33), '#5a6f9c', -33, -33, 66, 66, { lw: 2.4, s: 6 }); c.fillStyle = '#0e1430'; ell(0, 0, 25, 25)(); c.fill(); strokes('rgba(210,226,255,0.5)', 1.6, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.26; c.moveTo(Math.cos(a) * 27.5, Math.sin(a) * 27.5); c.lineTo(Math.cos(a) * 31, Math.sin(a) * 31); } });
        for (const i of [0, 1]) { const lit = open || (has(s.keys[i]) && (t == null || t > (i ? 0.75 : 0.25))), d = i ? 1 : -1; c.save(); c.translate(d * (lit ? 0.6 : 0), 0); if (lit) key(s.keys[i], 20, time); else strokes(hexA(KEY[s.keys[i]].col, 0.45 + 0.25 * Math.sin(time * 3 + i * 2)), 2, () => { c.setLineDash([4, 5]); c.arc(0, 0, 20, d > 0 ? -1.57 : 1.57, d > 0 ? 1.57 : 4.71); }); c.setLineDash([]); c.restore(); }
      }
      c.restore();
    }
    // 갈림길의 벽그림: 문 하나와 거기서 갈라지는 두 길. 찾은 열쇠에는 불이 들어옴
    function drawMural(m, time) {
      const c = E.ctx, x = m.x * T, y = m.y * T, moon = m.look === 'moons', bg = moon ? '#33456f' : '#54302a', ln = moon ? '#cfe0ff' : '#ffcf96'; if (!seen(x - 90, x + 90)) return; c.save(); c.translate(x, y);
      c.save(); c.globalAlpha = 0.92; mass(poly([[-70, 34], [-76, -6, -62, -40], [-20, -52, 26, -47], [70, -44, 73, -4], [76, 22, 66, 36], [0, 44, -70, 34]]), bg, -76, -50, 150, 92, { lw: 2.2, s: 5, light: 'rgba(255,240,210,0.2)' }); c.restore();
      const path = () => { c.moveTo(0, -8); c.lineTo(0, 6); c.quadraticCurveTo(0, 18, -26, 17); c.lineTo(-42, 17); c.moveTo(0, 6); c.quadraticCurveTo(0, 18, 26, 17); c.lineTo(42, 17); }; strokes('rgba(10,5,10,0.55)', 5, path); strokes(ln, 2.2, path);
      if (moon) { ell(0, -24, 14, 14)(); c.fillStyle = '#101838'; c.fill(); strokes(ln, 2, () => c.arc(0, -24, 14, 0, 7)); strokes(ln, 1.5, () => { c.moveTo(0, -37); c.quadraticCurveTo(5, -28, 0, -24); c.quadraticCurveTo(-5, -20, 0, -11); }); }
      else { poly([[-15, -9], [-15, -28], [-11, -41, 0, -41], [11, -41, 15, -28], [15, -9]])(); c.fillStyle = '#25100f'; c.fill(); c.strokeStyle = ln; c.lineWidth = 2; c.stroke(); strokes(ln, 1.4, () => { for (const q of [-7, 0, 7]) { c.moveTo(q, -10); c.lineTo(q, -26); } }); dots(ln, [[-5, -32, 2.2], [5, -32, 2.2]]); }
      for (const i of [0, 1]) { c.save(); c.translate(i ? 53 : -53, 15); key(m.keys[i], 9.5, time, !has(m.keys[i])); c.restore(); }
      c.restore();
    }
    function drawWheel(w, time) {
      const c = E.ctx, x0 = w.x * T, W = w.w * T, y = w.y * T, mid = x0 + W / 2; if (!seen(x0, x0 + W)) return; c.save(); c.translate(mid, y);
      const bed = (E.room.h - 1.5) * T - y; mass(poly([[-7, 14], [7, 14], [10, bed], [-10, bed]]), '#7a4a38', -10, 14, 20, bed, { lw: 2, s: 2 });
      mass(poly([[-W / 2 + 14, 13], [W / 2 - 14, 13], [W / 2 - 30, 25], [-W / 2 + 30, 25]]), '#8a5540', -W / 2, 13, W, 12, { lw: 1.8, s: 2 });
      mass(poly([[-W / 2 - 1, 1], [-W / 2 + 2, -2, -W / 2 + 10, -2], [W / 2 - 10, -2], [W / 2 - 2, -2, W / 2 + 1, 1], [W / 2 + 1, 10, W / 2 - 7, 15], [-W / 2 + 7, 15], [-W / 2 - 1, 10, -W / 2 - 1, 1]]), '#d29a72', -W / 2, -2, W, 17, { lw: 2.1, s: 3 });
      c.save(); c.beginPath(); c.rect(-W / 2 + 3, 0, W - 6, 13); c.clip(); strokes('rgba(96,44,30,0.6)', 2.2, () => { const n = 9; for (let i = 0; i < n; i++) { const a = (w.a / (W / 2) + i / n * Math.PI * 2) % (Math.PI * 2), z = Math.cos(a); if (z < 0) continue; const x = Math.sin(a) * W / 2; c.moveTo(x, 2); c.lineTo(x * 0.96, 12); } }); c.restore();
      const d = Math.sign(w.v) || 1; for (let i = 0; i < 3; i++) { const u = (time * 1.5 + i / 3) % 1, x = d * (u - 0.5) * (W - 26); strokes(`rgba(255,238,200,${0.75 * Math.sin(u * Math.PI)})`, 2.2, () => { c.moveTo(x - d * 5, 3); c.lineTo(x, 6.6); c.lineTo(x - d * 5, 10); }); }
      c.translate(0, -2); const p = w.pop; mass(poly([[-4, 0], [-3, -20], [3, -20], [4, 0]]), '#a9744e', -4, -20, 8, 20, { lw: 1.7, s: 1.3 }); c.translate(0, -20); c.rotate(-d * (0.5 - p * 1.1)); c.save(); halo(22, '#ffe28a', 0.35 + 0.15 * Math.sin(time * 3)); c.restore(); mass(poly([[-3, 0], [-2, -13], [2, -13], [3, 0]]), '#ffcf6a', -3, -13, 6, 13, { lw: 1.5, s: 1 }); mass(ell(0, -14, 4.6, 4.6), '#ff9a5a', -5, -19, 9, 9, { lw: 1.5, s: 1 }); c.restore();
    }
    function drawPestle(p, time) {
      const c = E.ctx, q = pestle(p), x = (p.x + p.w / 2) * T, w = p.w * T; if (!seen(x - 40, x + 40)) return; const sh = q.st === 'shake' ? Math.sin(time * 70) * 2.2 : 0; c.save(); c.translate(x + sh, 0);
      if (q.st === 'shake') { c.save(); c.translate(-sh, p.y * T); c.scale(1, 0.25); halo(w * 0.9, '#ff8a4a', 0.35 + 0.5 * q.k); c.restore(); dots(`rgba(30,10,10,${0.25 + 0.4 * q.k})`, [[-sh, p.y * T - 1, w * 0.5, 0.16]]); }
      mass(poly([[-7, 2 * T], [7, 2 * T], [7, q.y - 54], [-7, q.y - 54]]), '#8a5a40', -7, 2 * T, 14, q.y - 100, { lw: 2, s: 2.4 }); strokes('rgba(50,20,14,0.6)', 1.6, () => { for (let y = 2 * T + 10 + (q.y % 22); y < q.y - 58; y += 22) { c.moveTo(-6, y); c.lineTo(6, y + 3); } });
      mass(poly([[-w / 2 + 9, q.y - 58], [w / 2 - 9, q.y - 58], [w / 2 - 1, q.y - 40, w / 2, q.y - 12], [w / 2 - 4, q.y, 0, q.y], [-w / 2 + 4, q.y, -w / 2, q.y - 12], [-w / 2 + 1, q.y - 40, -w / 2 + 9, q.y - 58]]), '#a9a0b8', -w / 2, q.y - 58, w, 58, { lw: 2.3, s: 5 }); strokes('rgba(48,34,62,0.45)', 2, () => { c.moveTo(-w / 2 + 6, q.y - 44); c.lineTo(w / 2 - 6, q.y - 44); }); dots('rgba(201,122,84,0.8)', [[-9, q.y - 6, 6, 0.5], [7, q.y - 9, 5, 0.6], [0, q.y - 3, 8, 0.35]]); mass(poly([[-14, q.y - 55], [14, q.y - 55], [13, q.y - 61], [-13, q.y - 61]]), '#d9b07a', -14, q.y - 61, 28, 6, { lw: 1.7, s: 1 });
      c.restore();
    }
    // 불숨: 예고에는 재가 가마 쪽으로 빨려 들고, 불 때는 벽마다 뒤에 어두운 그늘이 남음
    function drawBreath(time) {
      const R = E.room, b = R.breath, c = E.ctx, q = breath(), x0 = Math.max(b.x0 * T, E.cam.x - 20), x1 = Math.min(b.x1 * T, E.cam.x + VW + 20), top = 2 * T, H = 18 * T;
      { const x = b.x1 * T, y = 20 * T, hot = q.st === 'warn' ? q.k : q.st === 'blow' ? 1 : 0.15; if (seen(x - 60, x + 90)) { c.save(); c.translate(x, y);   // 불숨이 나오는 벽돌 굴뚝: 바람구멍 셋
        mass(poly([[-16, 0], [-14, -430], [40, -430], [42, 0]]), '#8f5444', -16, -430, 58, 430, { lw: 2.6, s: 7 }); strokes('rgba(60,20,20,0.42)', 1.5, () => { for (let i = 1; i < 18; i++) { const yy = -i * 24; c.moveTo(-15, yy); c.lineTo(41, yy); c.moveTo(i % 2 ? 4 : 22, yy); c.lineTo(i % 2 ? 4 : 22, yy + 24); } });
        for (const vy of [-52, -190, -328]) { c.save(); c.translate(12, vy); mass(ell(0, 0, 25, 29), '#c4785a', -25, -29, 50, 58, { lw: 2.2, s: 4 }); c.fillStyle = '#2a0d10'; ell(-2, 0, 18, 22)(); c.fill(); c.fillStyle = hexA('#ffb04a', 0.2 + 0.75 * hot); ell(-2, 3, 14, 16)(); c.fill(); c.fillStyle = hexA('#fff0b0', 0.85 * hot); ell(-2, 6, 8, 9)(); c.fill(); halo(64, '#ff8a3c', 0.12 + 0.5 * hot); c.restore(); } c.restore(); } }
      if (x1 <= x0) return; c.save(); c.beginPath(); c.rect(x0, top - 40, x1 - x0, H + 80); c.clip();
      if (q.st === 'warn') { c.fillStyle = `rgba(255,130,50,${0.05 + 0.1 * q.k})`; c.fillRect(x0, top, x1 - x0, H); for (let i = 0; i < 26; i++) { const u = (time * (0.9 + (i % 5) * 0.12) + i * 0.377) % 1, x = x0 + u * (x1 - x0), y = top + 60 + (i * 97 % 350); dots(`rgba(255,190,110,${0.8 * q.k * Math.sin(u * Math.PI)})`, [[x, y, 1.6 + i % 3]]); strokes(`rgba(255,190,110,${0.35 * q.k})`, 1.4, () => { c.moveTo(x, y); c.lineTo(x - 26, y); }); } }
      if (q.st === 'blow') {
        const a = Math.min(1, q.k / 0.1, (1 - q.k) / 0.18), front = b.x1 * T - Math.min(1, q.k / 0.12) * (b.x1 - b.x0) * T, xs = Math.max(x0, front); c.globalAlpha = a;
        c.fillStyle = 'rgba(255,96,30,0.4)'; c.beginPath(); c.moveTo(x1, top); for (let i = 0; i <= 18; i++) c.lineTo(xs + (front > x0 ? 26 + Math.sin(i * 1.9 + time * 21) * 22 + Math.sin(i * 0.7 - time * 13) * 18 : 0), top + H * i / 18); c.lineTo(x1, top + H); c.fill(); c.fillStyle = 'rgba(255,196,96,0.22)'; c.fillRect(xs + 70, top + 40, x1 - xs - 70, H - 60);
        for (let i = 0; i < 34; i++) { const L = 90 + (i % 6) * 34, sp = 1500 + (i % 7) * 160, W = x1 - x0 + L * 2, x = x1 + L - ((time * sp + i * 173) % W), y = top + 14 + (i * 61 % (H - 24)) + Math.sin(time * 9 + i) * 5; if (x + L < xs) continue; strokes(i % 3 ? 'rgba(255,190,90,0.8)' : 'rgba(255,246,200,0.9)', 2 + i % 4, () => { c.moveTo(Math.max(xs, x), y); c.quadraticCurveTo(x + L * 0.5, y - 5, x + L, y + 2); }); }
        // 벽 뒤의 그늘: 안전한 자리가 눈에 보이게
        for (let x = Math.floor(b.x0); x < b.x1; x++) if (E.solidAt(x, 18) && !E.solidAt(x - 1, 18)) { let yy = 18; while (E.solidAt(x, yy - 1) && yy > 3) yy--; const X = x * T, Y = yy * T, g = c.createLinearGradient(X - 3.4 * T, 0, X, 0); g.addColorStop(0, 'rgba(40,14,20,0)'); g.addColorStop(0.5, 'rgba(40,14,20,0.72)'); g.addColorStop(1, 'rgba(40,14,20,0.86)'); c.fillStyle = g; c.fillRect(X - 3.4 * T, Y + 4, 3.4 * T, 20 * T - Y - 4); }
      }
      c.restore();
    }
    // 거울 그림자
    function drawMirror(m, time) {
      const c = E.ctx, x = m.c * T, n = D.orbs.filter(o => o.got).length;
      if (seen(x - 60, 59 * T)) { c.save(); c.fillStyle = 'rgba(70,44,150,0.24)'; c.fillRect(m.c * T + 24, 2 * T, 19 * T, 18 * T); c.restore();
        for (let y = 3 * T; y < 20 * T; y += 46) mass(poly([[x - 12, y], [x + 3, y - 16], [x + 14, y + 4], [x + 2, y + 22]]), (y / 46 | 0) % 2 ? '#c9b4ff' : '#a78ce6', x - 12, y - 16, 26, 38, { lw: 1.7, s: 3, light: 'rgba(255,255,255,0.7)' }); }
      for (const b of m.beams) {   // 빛기둥
        const q = beamOn(b), X = b.x * T + 12, y = b.y0 * T, h = (b.y1 - b.y0) * T; if (!seen(X - 30, X + 30)) continue;
        if (q.on) { c.save(); c.globalCompositeOperation = 'lighter'; for (const [w, col, a] of [[46, '#ff9a4a', 0.16], [28, '#ffd27a', 0.38], [11, '#fff6d8', 0.9]]) { c.fillStyle = hexA(col, a * q.k); c.fillRect(X - w / 2, y, w, h); } c.restore(); }
        else if (q.k > 0) { c.fillStyle = `rgba(255,226,150,${0.3 * q.k})`; c.fillRect(X - 9, y, 18, h); strokes(`rgba(255,240,190,${0.8 * q.k})`, 1.4, () => { c.setLineDash([6, 8]); c.moveTo(X, y); c.lineTo(X, y + h); }); c.setLineDash([]); }
        mass(poly([[X - 15, y - 2], [X + 15, y - 2], [X + 9, y + 11], [X - 9, y + 11]]), q.on ? '#ffe9b0' : '#8f7cc4', X - 15, y - 2, 30, 13, { lw: 1.8, s: 1.8 });
      }
      for (const o of D.orbs) { const X = o.x * T + 12, y = o.y * T + 12 + Math.sin(time * 2 + o.i) * 3; if (!seen(X, X)) continue; c.save(); c.translate(X, y); if (o.got) { c.globalAlpha = 0.25; ell(0, 0, 9, 9)(); c.strokeStyle = '#ffe9b4'; c.lineWidth = 1.5; c.stroke(); } else { halo(34, '#d6c2ff', 0.75); mass(poly([[0, -15], [11, -3, 10, 5], [7, 13, 0, 13], [-7, 13, -10, 5], [-11, -3, 0, -15]]), '#ecdcff', -10, -15, 20, 28, { lw: 1.8, s: 3 }); dots('#fffdf0', [[-3, 1, 2.6, 1.4]]); } c.restore(); }
      if (twinOn() && !P.dead) { const X = twinX(), y = P.y + P.h; if (seen(X, X)) { c.save(); c.translate(X, y); if (D.twinHit > 0.9) c.translate(Math.sin(time * 80) * 3, 0); twin(time); c.restore(); if (cx(P) > (m.c - 12) * T) strokes('rgba(200,180,255,0.18)', 1.2, () => { c.setLineDash([3, 9]); c.moveTo(cx(P), cy(P)); c.lineTo(X, cy(P)); c.setLineDash([]); }); c.setLineDash([]); } }
      // 문 위의 달 방울 세 자리
      const gx = 6 * T + 12; if (seen(gx, gx)) for (let i = 0; i < 3; i++) { c.save(); c.translate(gx, 13.6 * T - i * 26); mass(ell(0, 0, 9, 9), '#3c3168', -9, -9, 18, 18, { lw: 1.6, s: 1.6 }); if (i < n) { halo(20, '#ffe9b4', 0.7); dots('#fff3cf', [[0, 0, 5]]); } c.restore(); }
    }
    // 그림자가 된 나: 갓을 쓴 짙은 실루엣에 별빛 눈
    function twin(time) {
      const c = E.ctx, run = P.onGround && Math.abs(P.vx) > 30, ph = time * 15, f = -P.face, air = !P.onGround; c.scale(f, 1); halo(34, '#8f6cff', 0.45);
      const leg = (d, k) => limb([[d * 2.4, -9], [d * 2.6 + (run ? Math.sin(ph + k) * 5 : air ? d * 2 : 0), air ? -3 : -0.8 - (run ? Math.max(0, Math.cos(ph + k)) * 4 : 0)]], 3.4, '#2a1d58'); leg(-1, 0); leg(1, 3.14);
      mass(poly([[-6, -7], [-6.6, -17, 0, -18], [6.6, -17, 6, -7], [0, -4, -6, -7]]), '#3a2a78', -7, -18, 14, 13, { lw: 1.5, s: 2 }); mass(poly([[-3, -15], [-13, -14 + Math.sin(time * 7) * 2, -19 - Math.min(9, Math.abs(P.vx) * 0.03), -11 + Math.sin(time * 9) * 3], [-10, -9, -2, -11]]), '#c9b4ff', -20, -16, 18, 8, { lw: 1.3, s: 1 });
      mass(poly([[-13, -18], [-12, -31, 0, -32], [12, -31, 13, -18], [6, -14.6, 0, -16], [-6, -14.6, -13, -18]]), '#4a3796', -13, -32, 26, 17, { lw: 1.7, s: 3.4, light: 'rgba(214,190,255,0.75)' }); dots('#e6d6ff', [[1, -13.4, 1.5, 1.4], [5, -13.4, 1.4, 1.4]]); dots('rgba(214,190,255,0.7)', [[-5, -25, 2], [4, -27, 1.5]]);
    }
    function drawWell(w, time) {
      const c = E.ctx, x = w.x * T + 12, y = (w.y + 1) * T, done = (E.S.wells || {})[E.room.id], k = 0.5 + 0.5 * Math.sin(time * 1.6); if (!seen(x - 80, x + 80)) return; c.save(); c.translate(x, y);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = done ? 0.18 : 0.4 + 0.12 * k; c.drawImage(cone('#cdb8ff'), -58, -190, 116, 190); c.restore();
      for (const [dx, s] of [[-46, 9], [44, 11], [-34, 6], [33, 6]]) mass(poly([[dx - s, 1], [dx - s * 0.7, -s, dx, -s * 1.1], [dx + s * 0.8, -s, dx + s, 1]]), '#7d74a2', dx - s, -s, s * 2, s, { lw: 1.6, s: 1.6 });
      dots(INK, [[0, 0, 41, 0.2]]); dots(done ? '#5a4c90' : '#8a6ce0', [[0, 0, 38, 0.18]]); dots(done ? '#7a6ab4' : '#d6c2ff', [[-3, -1, 28, 0.13]]); dots(done ? '#9a8acc' : '#fff6dc', [[2 + k * 3, -1.5, 9, 0.22]]); strokes(`rgba(236,224,255,${0.5 * (1 - (time * 0.6) % 1)})`, 1.4, () => c.ellipse(0, -1, 38 * ((time * 0.6) % 1), 6.4 * ((time * 0.6) % 1), 0, 0, 7));
      if (!done || D.cast > 0) for (let i = 0; i < 6; i++) { const u = (time * 0.3 + i / 6) % 1; dots(hexA(i % 2 ? '#e6d6ff' : '#fff3cf', (1 - u) * 0.9), [[Math.sin(i * 2.4 + time) * 26, -u * 84, 2.4]]); } c.restore();
    }
    function back(time) {
      const R = E.room; if (D.room !== R) return; guides(time); if (R.mural) drawMural(R.mural, time); if (R.seal) drawSeal(R.seal, time); if (R.well) drawWell(R.well, time);
      for (const w of D.wheels) drawWheel(w, time); if (R.mirror) drawMirror(R.mirror, time);
      for (const k of keysHere()) { const c = E.ctx, x = k.x * T + 12, y = k.y * T + 4 + Math.sin(time * 2) * 3; c.save(); c.translate(x, y); key(k.k, 13, time); c.restore(); strokes(hexA(KEY[k.k].col, 0.5), 1.4, () => { const u = (time * 0.7) % 1; c.ellipse(x, (k.y + 1) * T, 14 + 22 * u, 3 + 4 * u, 0, 0, 7); }); }
    }
    function front(time) { const R = E.room; if (D.room !== R) return; for (const p of R.pestles || []) drawPestle(p, time); if (R.breath) drawBreath(time); }
    function hud() {
      const R = E.room; if (!R || !R.well || (E.S.wells || {})[R.id] || E.mode !== 'play' || !E.S.shade) return; const d = Math.abs(cx(P) - R.well.x * T - 12); if (d > 90 || Math.abs(P.y + P.h - (R.well.y + 1) * T) > 40) return;
      E.hints([[E.TOUCH ? '그림자' : E.lab('shade'), TXT.wellAsk]], Math.min(E.TOUCH ? 620 : 850, R.well.x * T + 12 - E.cam.x), (R.well.y + 1) * T - 120 - E.cam.y, '#e6d6ff');
    }
    function lights(L) {
      const R = E.room; if (D.room !== R) return; for (const e of D.exits) if (seen(e.x, e.x + e.w) && exitOpen(e)) L.push({ x: e.x + e.w / 2, y: e.dir === 'down' ? e.y - 18 : 3 * T, r: 90, i: 0.55 });
      for (const k of keysHere()) L.push({ x: k.x * T + 12, y: k.y * T, r: 150, i: 0.85, c: KEY[k.k].col }); if (R.seal) L.push({ x: R.seal.x * T, y: (R.seal.y - (R.seal.look === 'moons' ? 7 : 2.4)) * T, r: 150, i: 0.75, c: R.seal.look === 'moons' ? '#d9ccff' : '#ffb070' });
      if (R.mural) L.push({ x: R.mural.x * T, y: R.mural.y * T, r: 150, i: 0.75 }); if (R.well) L.push({ x: R.well.x * T, y: R.well.y * T, r: 190, i: 0.8, c: '#cdb8ff' }); for (const w of D.wheels) L.push({ x: (w.x + w.w / 2) * T, y: w.y * T, r: 90, i: 0.5 });
      if (R.breath) { const q = breath(); L.push({ x: R.breath.x1 * T, y: 15 * T, r: 220, i: q.st === 'rest' ? 0.45 : 0.8, c: '#ff9a4a' }); if (q.st === 'blow') for (let x = R.breath.x0 * T; x < R.breath.x1 * T; x += 210) if (seen(x, x)) L.push({ x, y: 12 * T, r: 260, i: 0.7, c: '#ff9a4a' }); }
      if (R.mirror) { for (const b of R.mirror.beams) if (beamOn(b).on) L.push({ x: b.x * T, y: Math.max(b.y0 * T, Math.min(b.y1 * T, cy(P))), r: 130, i: 0.7, c: '#ffd98a' }); for (const o of D.orbs) if (!o.got) L.push({ x: o.x * T, y: o.y * T, r: 90, i: 0.7, c: '#d6c2ff' }); if (twinOn()) L.push({ x: twinX(), y: cy(P), r: 110, i: 0.7, c: '#a98cff' }); }
    }
    // 열쇠의 지도 표시: 벽그림에 파인 홈과 같은, 이가 난 고리
    const notch = col => { const c = E.ctx; for (const [s, w] of [['#0b0f12', 5], [col, 2.2]]) { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 4.4, 0, 7); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 7.6, Math.sin(a) * 7.6); } c.stroke(); } }, wellSign = () => { halo(12, '#cdb8ff', 0.7); dots('#cdb8ff', [[0, 0, 5, 0.5]]); };
    const mapSign = k => k === 'key' ? notch('#e9dcc0') : wellSign();
    // 큰 지도에 얹는 표시: 두 자리 문, 찾아 둔 열쇠, 달 웅덩이
    function mapMarks(id) {
      const r = rooms[id], S = E.S, out = []; if (r.seal) out.push({ x: r.seal.x, y: r.seal.y - 2, paint: () => { const o = isOpen(id); if (o) return; ell(0, 0, 9, 6)(); E.ctx.fillStyle = '#120c14'; E.ctx.fill(); E.ctx.strokeStyle = r.seal.look === 'moons' ? '#cfe0ff' : '#ffb070'; E.ctx.lineWidth = 1.5; E.ctx.stroke(); for (const i of [0, 1]) dots(has(r.seal.keys[i]) ? KEY[r.seal.keys[i]].col : 'rgba(236,228,204,0.25)', [[i ? 4 : -4, 0, 2.6]]); } });
      for (const k of r.keys || []) if (!has(k.k)) out.push({ x: k.x, y: k.y, kind: 'key', paint: () => notch(KEY[k.k].col) });
      if (r.well && !(S.wells || {})[id]) out.push({ x: r.well.x, y: r.well.y, kind: 'well', paint: wellSign }); return out;
    }
    return { view: () => D.room === E.room && twinOn() ? E.room.mirror.c * T - VW / 2 : null, prep, build, update, swing, back, front, hud, lights, mapMarks, mapSign, wells, has, KEY, pestle, breath, sheltered, beamOn, twinX, twinOn, get D() { return D; } };
  };

  (window.MORE_EN ||= []).push({
    '언제든 다시 겨룰 수 있다': 'Come back for another bout anytime', '넘겨 보기': 'Turn page', '전체': 'All',
    '물레간': 'The Wheel Loft', '불숨 고개': 'Firebreath Pass', '덜 빚은 가마': 'The Unfinished Kiln', '마주 걷는 그림자': 'The Shadow That Walks Opposite', '달 뜨는 못': 'Moonrise Pool', '뿌리 위의 달 웅덩이': 'Moonwell Above the Roots', '재 위의 달 웅덩이': 'Moonwell Above the Ash',
    '물레의 축을 베면 거꾸로 돈다': 'Strike a wheel\'s post to turn it back', '공이가 들린 사이에': 'Go while the pestle is up', '불숨이 오기 전에 벽 뒤로': 'Get behind a wall before the fire breathes',
    '건너편의 나는 빛에 닿으면 안 된다': 'The me across the way must not touch the light', '아래로': 'Down', '딛고, 뒤집고, 다음 뿌리로': 'Step, flip, on to the next root', '빛살은 그림자에서만 다리가 된다': 'Light beams turn to bridges only in shadow',
    '붉은 밑불': 'Red Bedfire', '재 속에 묻어 두어도 꺼지지 않는 불': 'A fire that lives on even buried in ash', '푸른 밑불': 'Blue Bedfire', '가마 속에서 가장 뜨겁던 불': 'The hottest fire the kiln ever held', '환한 반달': 'Bright Half-Moon', '빛 쪽의 달 조각': 'The moon\'s piece on the side of light', '그늘진 반달': 'Shaded Half-Moon', '그림자 쪽의 달 조각': 'The moon\'s piece on the side of shadow',
    '밑불이 모자라다': 'A bedfire is missing', '달이 이지러져 있다': 'The moon is not whole', '붉은 밑불은 재의 협곡 위, 숨은 풀무에': 'The Red Bedfire is at the hidden bellows above Ash Ravine', '푸른 밑불은 옹기골 아래, 덜 빚은 가마에': 'The Blue Bedfire is in the Unfinished Kiln below Potter\'s Hollow', '환한 반달은 뒤집힌 연못 위, 별자리 사이에': 'The Bright Half-Moon is among the constellations above the Upturned Pond', '그늘진 반달은 겹달 골짜기 바닥, 달 뜨는 못에': 'The Shaded Half-Moon is at Moonrise Pool, the floor of Twin-Moon Valley',
    '화로 문이 열렸다': 'The hearth door is open', '겹달이 차올랐다': 'The twin moons are full', '달 웅덩이': 'Moonwells', '숲 입구의 뿌리 금고 위, 잿불의 녹아내린 다리 위에서 달빛이 고인다': 'Moonlight is pooling above the Root Vault at the forest\'s edge, and above the Molten Bridge',
    '달 웅덩이 {}': 'Moonwell {0}', '달 웅덩이 {} / 2': 'Moonwell {0} / 2', '달그림자가 더 빨리 돌아온다': 'Moonshade returns sooner', '웅덩이에 서서 달그림자': 'Moonshade while standing in the well', '달 방울 {} / 3': 'Moon drops {0} / 3',
  });
})();
