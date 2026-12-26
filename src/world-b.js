// 2·3스테이지에 이어지는 방과 새 적
//
// 2스테이지  옹기골(kiln1~6): 항아리를 굽던 마을. 풀무·두레박·항아리·안쪽 걸쇠
//   ember9 바닥 → kiln1 → kiln2 → kiln3 → ember3 바닥: ember5(녹아내린 다리)를 거치지 않는 또 하나의 길
//   kiln4 → ember2 바닥(아래에서만 열리는 지름길)   kiln5 → ember10 바닥(갓 활공으로 여는 길)   kiln6 ← ember1 천장(불씨 + 활공)
// 3스테이지  얼음 뿌리 굴·별그네 절벽(rime1~2): frost9 바닥 → rime1 → frost8 → rime2 → frost3 바닥. frost5를 거치지 않는 길
//   겹달 골짜기(moon1~6): 달그림자를 얻은 뒤의 지역. 규칙은 하나 — 빛에서는 흐르고, 그림자에서는 굳는다
//   memory 기억의 회랑: 여섯 보스를 모두 이긴 뒤, 잇달아 겨루기
//
// 이 파일에서 더해진 방 속성 (타일·엔티티는 world.js와 같음)
//   r.bellows 풀무 {x, y, g, dur, dir}: 베거나 불씨를 맞히면 같은 g의 바람(r.wind의 bel: g)이 dur초 동안 붊. 던진 불씨도 실려 감
//   r.lifts   두레박 {x, y, w, to: [x, y], v, ph}        r.pots  항아리 [x, y, 모양]
//   r.levers  걸쇠 {x, y, g, also}: 치면 r.gates의 g가 열림. also는 다른 방의 문까지 여는 표시
//   r.hatches 아래에서 열어 둔 바닥 문 {x0, x1, y, g}     r.slick 미끄러운 바닥 [x0, x1]
//   r.wind의 by: 0 빛에서만 / 1 그림자에서만 부는 바람     r.hooks의 mv {dx, dy, per, ph}: 흔들리는 별 고리
//   r.still   겹달 골짜기의 규칙을 따르는 방: 그림자에서는 두레박·별·적의 탄이 멈추고 발판이 됨
//   r.stars   흐르는 별 {x, y, vx, vy, every, ph, len(칸)}: 빛에서는 다치고 그림자에서는 발판
//   r.ice     얼어붙는 물 {x0, x1, y}(수면 줄)            r.falls 폭포 {x0, x1, y0, y1}: 빛에서는 지나가고, 그림자에서는 얼음벽
//   r.flips의 burn: 그림자에서는 다리, 빛에서는 살을 에는 빛살
//   r.braz의 wet: 빛에서는 물이 떨어져 꺼지는 화로         r.trial 시험 {from, to}: 다쳐도 체력이 줄지 않고 시간만 잼
(function () {
  'use strict';
  const WD = window.WORLD, T = WD.T, { rooms, mapLayout, sigils, makeRoom } = WD;

  // ───────────── 지역의 색 ─────────────
  // paint: 빌려 쓰는 배경 그림, amb: 주변 소리, brick: 화로 문 벽돌 색
  WD.themes = {
    kiln: { region: '옹기골', paint: 'dusk', amb: 'ember', sky: ['#5a3022', '#160b08'], far: '#3a2018', mid: '#28150f', tile: '#6b4334', hi: '#c08a5e', dk: '#38211a', edge: '#ffcf96', glow: '#ffe2b4', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'lintel', dark: 0.24, rays: 'rgba(255,214,160,0.08)', fog: 'rgba(255,190,120,0.10)', grade: '#9a5228' },
    kilnIn: { region: '비탈 가마', paint: 'ember', amb: 'ember', sky: ['#4a2016', '#120705'], far: '#331610', mid: '#210e0a', tile: '#5f3a2e', hi: '#b0704c', dk: '#301a14', edge: '#ffb878', glow: '#ffd49a', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'lintel', dark: 0.28, rays: null, fog: 'rgba(255,150,90,0.12)', grade: '#a04a20', lift: 0.16 },
    rime: { region: '얼음 뿌리 굴', paint: 'crystal', amb: 'frost', sky: ['#1c3d5e', '#061019'], far: '#17324c', mid: '#0f2235', tile: '#4a6f92', hi: '#a4d2ee', dk: '#223a52', edge: '#c6f2ff', glow: '#eafcff', motif: 'crystal', deco: 'crystal', under: 'drips', plank: 'birch', dark: 0.3, rays: 'rgba(200,240,255,0.06)', fog: 'rgba(180,230,255,0.12)', grade: '#3a7aa0', lift: 0.05, brick: ['#6d8fb4', '#84a8cc'] },
    moon: { region: '겹달 골짜기', paint: 'fungus', amb: 'frost', sky: ['#3a2a5e', '#0c0818'], far: '#2a1f48', mid: '#1a1330', tile: '#584a86', hi: '#b7a2ea', dk: '#2a2148', edge: '#eed6ff', glow: '#ffeec4', motif: 'mushroom', deco: 'crystal', under: 'drips', plank: 'birch', dark: 0.26, rays: 'rgba(255,236,190,0.05)', fog: 'rgba(214,190,255,0.12)', grade: '#6a4aa0', hang: true, brick: ['#5d4f94', '#7463ad'] },
    memory: { region: '기억의 회랑', paint: 'stone', amb: 'crystal', sky: ['#27405c', '#070d18'], far: '#1c3048', mid: '#132234', tile: '#4a6480', hi: '#9fc0dc', dk: '#22344a', edge: '#cfe4ff', glow: '#e8f4ff', motif: 'pillar', deco: 'mushroom', under: 'roots', plank: 'bound', dark: 0.32, rays: 'rgba(190,220,255,0.07)', fog: 'rgba(180,210,255,0.10)', grade: '#4a6aa0', lift: 0.06 },
  };

  const room = (id, name, w, h, theme, stage, track) => { const r = rooms[id] = makeRoom(id, name, w, h).border(); Object.assign(r, { theme, stage, track, texts: r.texts, wind: [], pots: [], levers: [], lifts: [], bellows: [], gates: [] }); return r; };
  const pots = (r, y, ...xs) => { for (const [i, x] of xs.entries()) r.pots.push([x, y, (x * 7 + y + i) % 4]); return r; };
  // 바닥 틈: 서 있을 수 있고, 아래를 누른 채 점프하면 내려감. 아래 방의 천장 구멍과 이어짐
  const hatch = (up, x0, x1, mu, down, md) => { const u = rooms[up], y = u.h - 2; u.fill(x0, y, x1, y, '=').fill(x0, y + 1, x1, y + 1, '.'); u.mark(mu, (x0 + x1) >> 1, y - 1); u.links.down = { to: down, at: md }; rooms[down].links.up = { to: up, at: mu }; };
  const roof = (r, x0, x1, k) => { r.fill(x0, 0, x1, 1, '.').fill(x0 - 2, 5, x1 + 2, 5, '=').mark(k, (x0 + x1) >> 1, 4); return r; };

  // ───────────── 2스테이지: 옹기골 ─────────────
  // 어귀: 마을 담을 풀무 바람으로 넘음. 왼쪽은 항아리 곳간, 오른쪽은 골목
  {
    const r = room('kiln1', '옹기골 어귀', 56, 22, 'kiln', 2, 'kiln');
    r.fill(0, 17, 0, 19, '.').fill(55, 17, 55, 19, '.').mark('a', 2, 19).mark('b', 53, 19); roof(r, 8, 11, 'u');
    r.fill(3, 9, 6, 9, '=').fill(8, 13, 11, 13, '=').fill(3, 16, 5, 16, '=');
    r.fill(31, 9, 33, 19, '#').fill(34, 9, 37, 10, '#').fill(38, 16, 41, 16, '=').fill(41, 12, 44, 12, '=').fill(46, 9, 50, 9, '=');
    r.bellows.push({ x: 24, y: 19, g: 1, dur: 2.6 }); r.wind.push({ x0: 27, x1: 29, y0: 4, y1: 19, fy: -420, bel: 1 });
    pots(r, 19, 13, 19, 36, 47, 48); pots(r, 8, 35, 36, 47); pots(r, 15, 4);
    r.ent('R', 16, 19).ent('stove', 45, 19).ent('jar', 39, 19).ent('T', 41, 5).ent('G', 49, 8);
    r.text(20, 14, '[attack] 풀무를 치면 바람이 솟는다').text(2, 13, '← 항아리 곳간');
    r.links = { left: { to: 'kiln4', at: 'b' }, right: { to: 'kiln2', at: 'a' } };
  }
  // 풀무 골목: 옆바람을 등지고 용암을 건너고, 솟는 바람에 불씨를 실어 높은 화로를 켬
  {
    const r = room('kiln2', '풀무 골목', 72, 22, 'kiln', 2, 'kiln');
    r.fill(0, 17, 0, 19, '.').fill(71, 17, 71, 19, '.').mark('a', 2, 19).mark('b', 69, 19); roof(r, 36, 39, 'u');
    r.fill(14, 20, 29, 20, 'v').fill(21, 17, 23, 17, '~').fill(40, 16, 43, 16, '=').fill(35, 12, 38, 12, '=').fill(40, 8, 43, 8, '=');
    r.fill(54, 2, 55, 19, 'q').gates.push({ x0: 54, y0: 2, x1: 55, y1: 19, g: 1 });
    r.braz = [{ x: 46, y: 19, g: 1 }, { x: 51, y: 5, g: 1 }]; r.fill(50, 6, 52, 6, '=');
    r.fill(60, 16, 63, 16, '=').fill(57, 12, 59, 12, '=').fill(61, 8, 65, 8, '=');
    r.bellows.push({ x: 11, y: 19, g: 1, dur: 2.6, dir: 1 }, { x: 32, y: 19, g: 2, dur: 2.6, dir: -1 }, { x: 48, y: 19, g: 3, dur: 2.6 });
    r.wind.push({ x0: 12, x1: 30, y0: 9, y1: 19, fx: 240, bel: 1 }, { x0: 13, x1: 31, y0: 9, y1: 19, fx: -240, bel: 2 }, { x0: 49, x1: 52, y0: 3, y1: 19, fy: -420, bel: 3 });
    pots(r, 19, 5, 6, 34, 57, 58, 66); pots(r, 7, 62, 63); pots(r, 11, 36);
    r.ent('T', 24, 7).ent('jar', 41, 19).ent('stove', 62, 19).ent('A', 67, 19).ent('Z', 42, 7).ent('G', 64, 7);
    r.text(4, 14, '바람을 등지고 뛰기').text(44, 10, '불씨도 바람을 탄다');
    r.links = { left: { to: 'kiln1', at: 'b' }, right: { to: 'kiln3', at: 'a' } };
  }
  // 두레박 우물: 오르내리는 두레박을 갈아타며 굴뚝 심장까지
  {
    const r = room('kiln3', '두레박 우물', 32, 44, 'kiln', 2, 'kiln');
    r.fill(0, 40, 8, 43, '#').fill(0, 37, 0, 39, '.').mark('a', 2, 39); r.fill(9, 41, 10, 42, '#').fill(11, 41, 30, 42, 'w'); roof(r, 4, 6, 'u');   // 9~10칸은 물에서 올라오는 디딤돌
    r.fill(25, 22, 31, 23, '#').fill(31, 19, 31, 21, '.').mark('b', 29, 21); r.fill(1, 14, 4, 15, '#').fill(1, 26, 3, 26, '=').fill(26, 33, 30, 33, '=');
    r.lifts.push({ x: 10, y: 39, w: 4, to: [10, 26], v: 88, ph: 0 }, { x: 15, y: 24, w: 4, to: [20, 24], v: 70, ph: 0.4 }, { x: 20, y: 20, w: 4, to: [20, 11], v: 80, ph: 0 }, { x: 15, y: 9, w: 4, to: [8, 9], v: 62, ph: 0.5 });
    pots(r, 13, 1); pots(r, 21, 26); pots(r, 32, 28, 29); pots(r, 39, 5);
    r.ent('T', 23, 28).ent('T', 9, 17).ent('V', 25, 11).ent('E', 22, 41).ent('jar', 28, 32).ent('G', 3, 13);
    r.text(3, 34, '두레박은 쉬지 않고 오르내린다').text(24, 17, '가마굴 →');
    r.links = { left: { to: 'kiln2', at: 'b' }, right: { to: 'kiln5', at: 'a' } };
  }
  // 천 개의 항아리: 시렁마다 항아리. 그 가운데 몇은 항아리가 아님
  {
    const r = room('kiln4', '천 개의 항아리', 56, 22, 'kiln', 2, 'kiln');
    r.fill(55, 17, 55, 19, '.').mark('b', 53, 19).fill(9, 0, 11, 1, 'q').fill(7, 5, 13, 5, '=').mark('u', 10, 4);
    r.gates.push({ x0: 9, y0: 0, x1: 11, y1: 1, g: 'lid' }); r.levers.push({ x: 13, y: 4, g: 'lid', also: 'ember2:gate:lid' });
    r.fill(1, 14, 7, 16, '#').fill(7, 17, 7, 19, 'X');
    r.fill(15, 16, 23, 16, '=').fill(27, 16, 35, 16, '=').fill(39, 16, 47, 16, '=').fill(21, 12, 29, 12, '=').fill(33, 12, 42, 12, '=').fill(12, 9, 18, 9, '=').fill(26, 8, 36, 8, '=').fill(46, 11, 51, 11, '=');
    pots(r, 19, 11, 12, 17, 18, 22, 29, 30, 36, 41, 42, 48); pots(r, 15, 16, 17, 21, 28, 31, 32, 40, 43, 46); pots(r, 11, 22, 23, 27, 34, 38, 39); pots(r, 7, 27, 28, 33, 35); pots(r, 8, 14, 17); pots(r, 10, 48, 50); pots(r, 13, 2, 4);
    r.ent('jar', 25, 19).ent('jar', 19, 15).ent('jar', 34, 15).ent('jar', 25, 11).ent('jar', 36, 11).ent('jar', 30, 7).ent('jar', 44, 19).ent('stove', 14, 19).ent('G', 3, 19).ent('G', 47, 10);
    r.text(46, 14, '항아리마다 숨소리가 들린다').text(12, 2, '걸쇠를 치면 뚜껑이 열린다');
    r.links = { right: { to: 'kiln1', at: 'a' } };
  }
  // 가마굴: 비탈을 따라 이어진 가마. 불길이 아래 칸부터 차례로 치솟음. 들머리의 용암은 갓을 펴야 건넘
  {
    const r = room('kiln5', '비탈 가마', 72, 40, 'kilnIn', 2, 'kiln');
    r.fill(0, 35, 0, 37, '.').mark('a', 2, 37); roof(r, 64, 66, 'u');
    r.fill(14, 38, 33, 38, 'v').fill(14, 24, 33, 25, '#').fill(34, 34, 44, 37, '#').fill(45, 30, 55, 37, '#').fill(56, 26, 70, 37, '#');
    r.wind.push({ x0: 18, x1: 20, y0: 27, y1: 37, fy: -280, glide: true }, { x0: 27, x1: 29, y0: 27, y1: 37, fy: -280, glide: true }, { x0: 66, x1: 69, y0: 5, y1: 25, fy: -420, bel: 1 }, { x0: 36, x1: 39, y0: 4, y1: 21, fy: -280, glide: true });
    r.bellows.push({ x: 63, y: 25, g: 1, dur: 3 });
    r.jets = [[37, 34], [42, 34], [48, 30], [53, 30], [59, 26]].map(([x, y], i) => ({ x, y, h: 4, on: 0.8, off: 2.2, ph: 3 - i * 0.42 }));
    r.fill(2, 12, 10, 13, '#').fill(1, 18, 4, 18, '=').fill(46, 20, 50, 20, '=').fill(52, 14, 55, 14, '=');
    pots(r, 37, 5, 8, 9); pots(r, 25, 69); pots(r, 11, 3, 9); pots(r, 23, 17, 30); pots(r, 19, 47); pots(r, 29, 46);
    r.ent('jar', 11, 37).ent('stove', 40, 33).ent('stove', 51, 29).ent('A', 61, 25).ent('V', 26, 9).ent('V', 47, 9).ent('*', 6, 11).ent('G', 53, 13);
    r.text(3, 32, '갓을 펴지 않고는 건널 수 없다').text(56, 21, '불길은 아래 칸부터 차례로 솟는다').text(56, 3, '← 멀리, 오래 활공');
    r.links = { left: { to: 'kiln3', at: 'b' } };
  }
  // 굴뚝 꼭대기: 열기를 타고 끊긴 굴뚝을 올라 하늘을 봄
  {
    const r = room('kiln6', '굴뚝 꼭대기', 32, 44, 'kiln', 2, 'kiln');
    r.fill(1, 0, 30, 1, '.').fill(14, 42, 17, 42, '=').fill(14, 43, 17, 43, '.').mark('a', 12, 41);
    r.fill(7, 25, 14, 26, '#').fill(1, 32, 2, 32, '=').fill(17, 22, 23, 22, '~').fill(14, 10, 22, 11, '#').fill(6, 14, 10, 14, '=').fill(26, 33, 30, 34, '#').fill(1, 8, 6, 9, '#');
    r.wind.push({ x0: 3, x1: 5, y0: 20, y1: 41, fy: -280, glide: true, on: 3, off: 1.4 }, { x0: 25, x1: 28, y0: 5, y1: 30, fy: -280, glide: true, on: 2.8, off: 1.6 });
    r.jets = [{ x: 9, y: 25, h: 5, on: 0.9, off: 1.9, ph: 0 }, { x: 20, y: 42, h: 5, on: 1, off: 1.8, ph: 0.6 }];
    pots(r, 41, 22, 24); pots(r, 9, 21); pots(r, 32, 28, 29); pots(r, 7, 2, 3);
    r.ent('stove', 12, 24).ent('T', 17, 31).ent('V', 9, 19).ent('A', 24, 41).ent('j', 18, 9).ent('G', 4, 7);
    r.text(5, 38, '열기가 솟을 때 갓을 펴기').text(8, 6, '재 너머로 하늘이 보인다');
    r.links = { down: { to: 'ember1', at: 'c' } };
  }

  // ───────────── 3스테이지: 얼음 뿌리 굴 · 별그네 절벽 ─────────────
  // 바닥이 미끄러워 멈추기 어려움
  {
    const r = room('rime1', '얼음 뿌리 굴', 60, 22, 'rime', 3, 'frost');
    r.fill(59, 17, 59, 19, '.').mark('b', 57, 19); roof(r, 8, 10, 'u'); r.fill(3, 9, 6, 9, '=').fill(8, 13, 11, 13, '=').fill(3, 16, 6, 16, '=');
    r.fill(19, 20, 24, 20, '.').fill(19, 21, 24, 21, '^').fill(36, 20, 42, 20, '.').fill(36, 21, 42, 21, '^').fill(27, 2, 29, 15, '#').fill(46, 2, 48, 16, '#');
    r.fill(31, 12, 34, 12, '=').fill(37, 8, 42, 8, '='); r.slick = [[12, 56]]; r.icicles = [16, 32, 44, 52];
    r.ent('g', 32, 19).ent('Y', 15, 19).ent('Y', 53, 19).ent('V', 22, 8).ent('V', 40, 13).ent('G', 40, 7);
    r.text(12, 14, '얼음 위에서는 일찍 멈추기');
    r.links = { right: { to: 'frost8', at: 'l' } };
  }
  // 흔들리는 별 고리를 이어 잡음. 오른쪽 문은 겹달 골짜기 쪽에서만 열림
  {
    const r = room('rime2', '별그네 절벽', 50, 30, 'rime', 3, 'frost');
    r.fill(0, 16, 10, 27, '#').fill(0, 13, 0, 15, '.').mark('a', 2, 15); r.fill(11, 27, 35, 27, '^').fill(36, 16, 49, 27, '#').fill(49, 13, 49, 15, '.').mark('b', 47, 15); roof(r, 38, 40, 'u');
    r.fill(44, 2, 45, 12, '#').fill(44, 13, 45, 15, 'q').gates.push({ x0: 44, y0: 13, x1: 45, y1: 15, g: 'lock' }); r.levers.push({ x: 46, y: 15, g: 'lock' });
    r.fill(40, 12, 43, 12, '=').fill(36, 9, 39, 9, '=').fill(21, 18, 24, 18, '=').fill(1, 8, 4, 8, '=').fill(15, 23, 18, 23, '=').fill(28, 22, 31, 22, '=');
    r.hooks = [{ x: 16, y: 10, mv: { dx: 2, dy: 0, per: 3.4, ph: 0 } }, { x: 24, y: 10, mv: { dx: 0, dy: 2.2, per: 3, ph: 0.6 } }, { x: 32, y: 10, mv: { dx: 2, dy: 0.6, per: 3.8, ph: 1.4 } }, { x: 5, y: 11, mv: { dx: 0, dy: 1, per: 4, ph: 0 } }];
    r.ent('lamp', 22, 14).ent('lamp', 30, 14).ent('V', 13, 7).ent('g', 42, 15).ent('i', 37, 13).ent('G', 2, 7);
    r.text(2, 11, '고리가 가까이 올 때 [skill]').text(46, 10, '걸쇠');
    r.links = { left: { to: 'frost8', at: 'r' }, right: { to: 'moon4', at: 'a' } };
  }

  // ───────────── 3스테이지: 겹달 골짜기 ─────────────
  // 어귀: 흐르는 별이 그림자에서는 굳는다는 것을 배움
  {
    const r = room('moon1', '겹달 골짜기', 60, 22, 'moon', 3, 'moon');
    r.still = true; r.fill(59, 17, 59, 19, '.').mark('b', 57, 19); roof(r, 8, 11, 'u'); r.fill(3, 9, 6, 9, '=').fill(8, 13, 11, 13, '=').fill(3, 16, 5, 16, '=');
    r.fill(23, 20, 37, 20, '.').fill(23, 21, 37, 21, '^');
    r.stars = [{ x: 38, y: 17, vx: -100, vy: 0, every: 1.5, ph: 0, len: 15 }];
    r.fill(43, 16, 46, 16, '=').fill(48, 12, 52, 12, '=');
    r.ent('R', 15, 19).ent('lamp', 45, 9).ent('g', 46, 19).ent('lamp', 54, 8).ent('G', 51, 11);
    r.fill(50, 20, 52, 20, '=').fill(50, 21, 52, 21, '.').mark('c', 51, 19);
    r.text(18, 14, '빛에서는 별이 흐르고, 그림자에서는 굳는다').text(20, 11, '뛰어올라 [shade]').text(47, 14, '[down]+[jump] 아래로');
    r.links = { right: { to: 'moon2', at: 'a' }, down: { to: 'moon4', at: 'u' } };
  }
  // 여울: 그림자에서는 물이 얼어 길이 되고, 폭포는 벽이 됨. 빛에서는 물살이 뒤로 밀고, 폭포는 지나갈 수 있음
  {
    const r = room('moon2', '별이 굳는 여울', 76, 26, 'moon', 3, 'moon');
    r.still = true; r.fill(0, 17, 0, 19, '.').fill(75, 17, 75, 19, '.').mark('a', 2, 19).mark('b', 73, 19); roof(r, 63, 66, 'u'); r.fill(59, 9, 62, 9, '=').fill(65, 13, 68, 13, '=').fill(60, 16, 63, 16, '=');
    r.fill(1, 20, 74, 23, '#').fill(12, 20, 54, 23, 'w'); r.fill(0, 20, 0, 25, '#').fill(75, 20, 75, 25, '#');
    r.ice = [{ x0: 12, x1: 54, y: 20 }]; r.falls = [{ x0: 24, x1: 25, y0: 2, y1: 19 }, { x0: 40, x1: 41, y0: 2, y1: 19 }];
    r.wind.push({ x0: 12, x1: 54, y0: 20, y1: 23, fx: -190, by: 0 });
    r.fill(29, 9, 36, 10, '#').fill(17, 14, 20, 14, '='); r.stars = [{ x: 39, y: 15, vx: -90, vy: 0, every: 2.1, ph: 0.4, len: 26 }];
    r.ent('E', 32, 22).ent('E', 48, 22).ent('lamp', 18, 8).ent('lamp', 47, 9).ent('i', 58, 12).ent('g', 70, 19).ent('G', 33, 8);
    r.text(4, 14, '그림자에서는 물도 폭포도 언다').text(27, 13, '폭포 앞에서 뛰어 다시 빛으로');
    r.links = { left: { to: 'moon1', at: 'b' }, right: { to: 'moon3', at: 'a' } };
  }
  // 두 겹 못: 얼어붙은 폭포를 벽 삼아 오르고, 빛에서만 도는 두레박을 갈아탐
  {
    const r = room('moon3', '물레 도는 못', 40, 44, 'moon', 3, 'moon');
    r.still = true; r.fill(0, 37, 0, 39, '.').mark('a', 2, 39).fill(39, 8, 39, 10, '.').mark('b', 37, 10);
    r.fill(0, 40, 11, 43, '#').fill(12, 41, 12, 42, '#').fill(13, 41, 38, 42, 'w'); r.ice = [{ x0: 13, x1: 38, y: 41 }];
    r.fill(18, 24, 19, 37, '#'); r.falls = [{ x0: 13, x1: 14, y0: 20, y1: 40 }, { x0: 32, x1: 33, y0: 2, y1: 40 }]; r.fill(11, 18, 16, 19, '#');
    r.lifts.push({ x: 21, y: 25, w: 4, to: [21, 16], v: 76, ph: 0 }, { x: 26, y: 15, w: 4, to: [26, 12], v: 40, ph: 0 });
    r.stars = [{ x: 30, y: 21, vx: -84, vy: 0, every: 2.6, ph: 0 }]; r.fill(35, 11, 39, 12, '#').fill(1, 13, 6, 14, '#').fill(8, 16, 9, 16, '=').fill(35, 26, 38, 26, '=').fill(28, 31, 30, 31, '=');
    r.ent('lamp', 27, 31).ent('lamp', 9, 27).ent('V', 24, 8).ent('g', 3, 12).ent('E', 26, 42).ent('G', 2, 12).ent('G', 37, 25);
    r.text(3, 34, '언 폭포는 벽처럼 탈 수 있다').text(21, 28, '물레는 빛에서만 돈다');
    r.links = { left: { to: 'moon2', at: 'b' }, right: { to: 'moon5', at: 'a' } };
  }
  // 빛살 회랑: 살을 에는 빛살이 그림자에서는 다리가 됨
  {
    const r = room('moon4', '빛살 회랑', 68, 22, 'moon', 3, 'moon');
    r.still = true; r.fill(0, 17, 0, 19, '.').mark('a', 2, 19); roof(r, 58, 61, 'u'); r.fill(63, 9, 66, 9, '=').fill(58, 13, 61, 13, '=').fill(63, 16, 66, 16, '=');
    r.fill(37, 20, 50, 20, '.').fill(37, 21, 50, 21, '^').fill(12, 20, 28, 20, '.').fill(12, 21, 28, 21, '^').fill(32, 2, 33, 14, '#');
    r.flips = [{ x0: 37, x1: 50, y0: 20, y1: 20, s: 1, burn: true }, { x0: 25, x1: 28, y0: 18, y1: 18, s: 1, burn: true }, { x0: 19, x1: 22, y0: 17, y1: 17, s: 0 }, { x0: 12, x1: 16, y0: 18, y1: 18, s: 1, burn: true }, { x0: 42, x1: 46, y0: 16, y1: 16, s: 0 }, { x0: 36, x1: 40, y0: 12, y1: 12, s: 1, burn: true }, { x0: 42, x1: 46, y0: 8, y1: 8, s: 0 }, { x0: 24, x1: 30, y0: 8, y1: 8, s: 1, burn: true }];
    r.ent('lamp', 45, 12).ent('lamp', 20, 10).ent('lamp', 8, 13).ent('g', 31, 19).ent('i', 54, 8).ent('i', 9, 9).ent('G', 37, 7).ent('G', 27, 5); r.fill(35, 8, 38, 8, '=');
    r.text(52, 14, '← 별그네 절벽으로').text(40, 17, '빛살은 그림자에서 다리가 된다');
    r.links = { left: { to: 'rime2', at: 'b' } };
  }
  // 샘: 물이 떨어지는 화로는 폭포가 언 동안에만 켜져 있음
  {
    const r = room('moon5', '별이 잠든 샘', 60, 22, 'moon', 3, 'moon');
    r.still = true; r.fill(0, 17, 0, 19, '.').fill(59, 17, 59, 19, '.').mark('a', 2, 19).mark('b', 57, 19).mark('c', 46, 19);
    r.falls = [{ x0: 17, x1: 18, y0: 2, y1: 17 }, { x0: 33, x1: 34, y0: 2, y1: 13 }]; r.braz = [{ x: 17, y: 19, g: 1, wet: true, hold: 99 }, { x: 33, y: 15, g: 1, wet: true, hold: 99 }]; r.fill(31, 16, 36, 16, '=');
    r.fill(40, 2, 41, 11, '#').fill(40, 12, 41, 19, 'q').gates.push({ x0: 40, y0: 12, x1: 41, y1: 19, g: 1 }); r.fill(22, 20, 28, 20, '.').fill(22, 21, 28, 21, '^');
    r.fill(47, 16, 51, 16, '='); r.stars = [{ x: 30, y: 12, vx: -70, vy: 26, every: 2.4, ph: 0, len: 16 }];
    r.ent('R', 6, 19).ent('lamp', 24, 8).ent('lamp', 36, 9).ent('g', 36, 19).ent('i', 12, 10).ent('H', 49, 15);
    r.text(10, 14, '폭포를 얼리고 화로를 켜기').text(50, 12, '별길 시험. 넘어져도 괜찮다');
    r.links = { left: { to: 'moon3', at: 'b' }, right: { to: 'moon6', at: 'a' } };
  }
  // 별길 시험: 별 덩굴·활공·달그림자를 쉬지 않고 이어 쓰는 길
  {
    const r = room('moon6', '별길 시험', 116, 24, 'moon', 3, 'moon');
    r.still = true; r.trial = { from: 8, to: 107 }; r.fill(0, 17, 0, 19, '.').mark('a', 2, 19).fill(115, 17, 115, 19, '.').mark('b', 113, 19);
    r.fill(1, 20, 114, 23, '#').fill(9, 20, 33, 21, '.').fill(9, 22, 33, 22, '^').fill(38, 20, 66, 21, '.').fill(38, 22, 66, 22, '^').fill(71, 20, 103, 21, '.').fill(71, 22, 103, 22, '^');
    r.hooks = [{ x: 15, y: 13 }, { x: 24, y: 11, mv: { dx: 2, dy: 0, per: 3, ph: 0 } }, { x: 78, y: 12 }, { x: 96, y: 11 }];
    r.stars = [{ x: 33, y: 16, vx: -80, vy: 0, every: 2.2, ph: 0.3, len: 18 }, { x: 100, y: 15, vx: -90, vy: 0, every: 1.8, ph: 0, len: 26 }];
    r.wind.push({ x0: 43, x1: 46, y0: 4, y1: 21, fy: -280, glide: true, by: 0 }, { x0: 55, x1: 58, y0: 4, y1: 21, fy: -280, glide: true, by: 1 });
    r.falls = [{ x0: 50, x1: 51, y0: 2, y1: 21 }]; r.flips = [{ x0: 62, x1: 65, y0: 18, y1: 18, s: 0 }, { x0: 72, x1: 75, y0: 18, y1: 18, s: 1, burn: true }, { x0: 84, x1: 87, y0: 17, y1: 17, s: 1, burn: true }, { x0: 90, x1: 90, y0: 2, y1: 21, s: 0 }];
    r.ent('k', 110, 19);
    r.text(2, 14, '고리에서 고리로, 멈추지 않기').text(35, 14, '바람도 빛과 그림자를 탄다').text(105, 14, '나가는 문은 샘으로 이어진다 →');
    r.links = { left: { to: 'moon5', at: 'b' }, right: { to: 'moon5', at: 'c' } };
  }
  // 기억의 회랑: 이긴 보스의 기억이 매달린 복도
  {
    const r = room('memory', '기억의 회랑', 52, 22, 'memory', 3, 'memory');
    r.fill(0, 17, 0, 19, '.').mark('a', 2, 19).fill(24, 19, 32, 19, '#').fill(26, 18, 30, 18, '#');
    r.fill(6, 13, 9, 13, '=').fill(46, 13, 49, 13, '='); r.hall = { x: 28, y: 17, peg: 40 };
    r.ent('R', 9, 19); r.links = { left: { to: 'frost4', at: 'r' } };
  }

  // ───────────── 기존 방에 낸 문 ─────────────
  hatch('ember9', 24, 26, 'd', 'kiln1', 'u'); rooms.ember9.text(23, 16, '[down]+[jump] 바닥 틈으로');
  hatch('ember8', 26, 28, 'd', 'kiln2', 'u');
  hatch('ember3', 4, 6, 'd', 'kiln3', 'u');
  hatch('ember10', 14, 16, 'd', 'kiln5', 'u');
  hatch('frost9', 53, 55, 'd', 'rime1', 'u');
  hatch('frost3', 4, 6, 'd', 'rime2', 'u');
  hatch('frost10', 32, 34, 'd', 'moon1', 'u'); rooms.frost10.text(33, 14, '[down]+[jump] 겹달 골짜기');
  hatch('frost11', 4, 6, 'd', 'moon2', 'u');
  rooms.moon4.links.up = { to: 'moon1', at: 'c' };
  {   // ember2 바닥의 뚜껑: 항아리 곳간에서 걸쇠를 쳐야 열림
    const r = rooms.ember2; r.fill(10, 20, 12, 21, 'q').mark('d', 11, 19); r.gates = [{ x0: 10, y0: 20, x1: 12, y1: 21, g: 'lid' }]; r.hatches = [{ x0: 10, x1: 12, y: 20, g: 'lid' }];
    r.links.down = { to: 'kiln4', at: 'u' }; rooms.kiln4.links.up = { to: 'ember2', at: 'd' };
  }
  {   // ember1 천장: 마른 뿌리를 태우고 열기를 타고 오름
    const r = rooms.ember1; r.fill(26, 0, 28, 1, 'b').mark('c', 27, 11); r.wind = [{ x0: 26, x1: 28, y0: 0, y1: 11, fy: -280, glide: true }]; r.links.up = { to: 'kiln6', at: 'a' };
    r.text(29, 6, '천장에 마른 뿌리가 엉켜 있다');
  }
  {   // frost8 아래층 왼쪽과 벼랑 위 오른쪽
    const r = rooms.frost8; r.fill(0, 17, 0, 19, '.').mark('l', 2, 19).fill(39, 13, 39, 15, '.').mark('r', 36, 15);
    r.links.left = { to: 'rime1', at: 'b' }; r.links.right = { to: 'rime2', at: 'a' };
  }
  {   // 월식의 뜰: 흰 사슴을 보낸 뒤에 열림
    const r = rooms.frost4; r.fill(39, 17, 39, 19, '.').mark('r', 37, 19); r.door = { tiles: [[39, 17], [39, 18], [39, 19]], flag: 'hartDead' }; r.links.right = { to: 'memory', at: 'a' };
  }
  // 원래 방에도 새 적을 섞음
  rooms.ember12.ent('stove', 29, 19); rooms.ember11.ent('jar', 23, 29); rooms.frost12.ent('lamp', 20, 9); rooms.frost5.ent('lamp', 40, 9);

  Object.assign(mapLayout, {
    kiln1: { x: 32, y: -2, w: 4, h: 2 }, kiln2: { x: 36, y: 0, w: 7, h: 2 }, kiln3: { x: 43, y: -2, w: 3, h: 4 }, kiln4: { x: 26, y: -2, w: 6, h: 2 }, kiln5: { x: 46, y: -5, w: 8, h: 5 }, kiln6: { x: 21, y: -8, w: 4, h: 4 },
    rime1: { x: 79, y: -13, w: 6, h: 2 }, rime2: { x: 89, y: -13, w: 5, h: 3 },
    moon1: { x: 93, y: -16, w: 5, h: 2 }, moon2: { x: 98, y: -16, w: 6, h: 2 }, moon3: { x: 104, y: -19, w: 4, h: 5 }, moon4: { x: 94, y: -14, w: 5, h: 2 }, moon5: { x: 108, y: -19, w: 5, h: 2 }, moon6: { x: 113, y: -19, w: 9, h: 2 },
    memory: { x: 121, y: -21, w: 4, h: 2 },
  });
  Object.assign(sigils, {
    j: { name: '겹불씨', cost: 2, desc: '불씨를 던지면 위로 하나 더 날아간다' },
    k: { name: '굳은 별빛', cost: 2, desc: '달그림자로 날아오는 것을 삼켜 봉오리를 채운다' },
  });

  for (const id in rooms) if (rooms[id].still) rooms[id].flips ||= [];   // 뒤집을 발판이 없어도 빛/그림자는 뒤집힘

  // ───────────── 새 적의 몸 ─────────────
  // jar 구르는 옹기: 항아리인 척하다가 굴러 옴. 구르는 동안은 베이지 않고, 벽에 부딪히면 어지러워함
  // stove 풍로: 제자리에서 숨을 들이마신 뒤 불바람을 길게 뿜음. 들이마실 때 불씨를 먹이면 크게 다침
  // lamp 석등나방: 빛에서는 날아들고, 그림자에서는 돌이 되어 떨어짐. 굳은 등은 밟을 수 있고, 높은 데서 떨어지면 깨짐
  WD.foes = { jar: { w: 26, h: 24, hp: 4, drop: 6 }, stove: { w: 30, h: 28, hp: 6, drop: 8 }, lamp: { w: 24, h: 22, hp: 3, drop: 6 } };

  // ───────────── 글 ─────────────
  const TXT = {
    rushTitle: '기억의 회랑', rushSub: '여섯 보스와 잇달아 겨루기', rushLock: n => `아직 만나지 못한 기억이 있다 (${n} / 6)`, rushGo: '회랑으로 들어가기',
    rushFirst: '쓰러져도 잃는 것은 없다', rushNext: '숨을 돌려 체력 두 칸을 채웠다', wakeT: '기억에서 깨어났다', wakeS: n => n ? `보스 ${n}명을 넘었다. 버섯 앞에서 다시` : '버섯 앞에서 다시 겨룰 수 있다',
    grade: ['금빛', '은빛', '구릿빛'], doneT: g => `${g} 기억`, scarfOn: '기억 목도리 두르기', scarfOff: '기억 목도리 풀기', best: '최고 기록', none: '아직 기록이 없다',
    trialT: '별길 시험', trialOk: '별길을 끝까지 걸었다', trialBest: '새 기록', hits: n => `맞음 ${n}`,
  };
  const SCARF = ['#ffd45e', '#dfe8ff', '#e09a66'];
  const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

  // ───────────── 움직임 ─────────────
  WD.attachB = E => {
    const { P, SOLID, INK, SUN, MOON, UI, FONT, DISPLAY, MON, HYPHA, RAGE, ECHO, VW, VH, GRAV, MAXFALL, snd, burst, cx, cy, overlap, TL,
      mass, form, poly, ell, limb, strokes, dots, halo, halo2, spore, hypha, blade, at, ease, toadstool, flameAt, lerp, hexA } = E;
    SOLID.I = 1;   // 얼어붙은 물·폭포
    Object.assign(HYPHA, { jar: '#ffd9a0', stove: '#ffb060', lamp: '#e6d6ff' });
    const RUSH = ['mine4', 'belfry', 'fen4', 'throne', 'ember4', 'frost4'], FLAG = { warden: 'wardenDead', owl: 'owlDead', keeper: 'fenDead', boss: 'bossDead', crab: 'crabDead', hart: 'hartDead' };
    let B = { room: null, bel: {}, lifts: [], pots: [], levers: [], stars: [], ft: 0, t: 0 }, rush = null, trial = null, shown = 0;
    for (const id in rooms) for (const z of rooms[id].wind || []) if (z.bel) z.live = () => (B.bel[z.bel] || 0) > 0; else if (z.by != null) z.live = p => p === z.by;
    for (const id in rooms) for (const h of rooms[id].hooks || []) if (h.mv) { h.ox = h.x; h.oy = h.y; }

    // 아래에서 열어 둔 뚜껑은 디딜 수 있는 틈이 됨 (방 그림을 만들기 전에)
    function prep() { const R = E.room; for (const h of R.hatches || []) if (E.S.got[`${R.id}:gate:${h.g}`]) for (let x = h.x0; x <= h.x1; x++) { E.grid[h.y][x] = '='; E.grid[h.y + 1][x] = '.'; } }
    function build() {
      const R = E.room, mask = (E.S.pots || {})[R.id] || 0; if (rush && rush.room !== R.id) rush = null;
      trial = R.trial ? { t: 0, on: false, done: false, n: 0 } : null; shown = 0;
      B = { room: R, t: 0, ft: 40, bel: {}, belPop: {}, ride: null, foot: P.y + P.h, was: null, graze: null,
        lifts: (R.lifts || []).map(l => ({ ...l, px: 0, py: 0, dx: 0, dy: 0, w: l.w * T, wt: l.w })), pots: (R.pots || []).map(([x, y, k], i) => ({ i, x: x * T, y: (y + 1) * T - 22, w: 24, h: 22, k, paid: i > 30 || !!(mask & (1 << i)), gone: false })),
        levers: (R.levers || []).map(l => ({ ...l, on: !!E.S.got[`${R.id}:gate:${l.g}`], pop: 0 })), stars: (R.stars || []).map(s => ({ ...s, life: starLife(s) })) };
      moveLifts(); moveHooks(); P.dropT = 0;   // 틈으로 내려온 뒤 바로 아래 발판은 디딤
    }
    // 별이 벽에 닿을 때까지의 시간 (얼음은 세지 않음)
    function starLife(s) { let t = 0; const R = E.room; for (; t < (s.len ? s.len * T / Math.hypot(s.vx, s.vy) : 30); t += 0.05) { const x = Math.floor((s.x * T + 12 + s.vx * t) / T), y = Math.floor((s.y * T + 12 + s.vy * t) / T); if (x < 0 || y < 0 || x >= R.w || y >= R.h || R.grid[y][x] === '#') break; } return t; }
    const frozen = () => !!(E.room && E.room.still && E.phase === 1);
    function starList() {
      const out = []; for (const [i, s] of B.stars.entries()) for (let k = Math.floor((B.ft - s.ph) / s.every); ; k--) { const age = B.ft - s.ph - k * s.every; if (age > s.life) break; out.push({ x: s.x * T + 12 + s.vx * age, y: s.y * T + 12 + s.vy * age, s, id: i * 10000 + k, k: Math.min(1, age / 0.4, (s.life - age) / 0.3) }); }
      return out;
    }
    const liftAt = l => { const X = l.to[0] - l.x, Y = l.to[1] - l.y, D = Math.hypot(X, Y) * T, go = D / l.v, rest = 0.7, per = 2 * (go + rest), t = (B.ft + l.ph * per) % per, q = t < rest ? 0 : t < rest + go ? (t - rest) / go : t < 2 * rest + go ? 1 : 1 - (t - 2 * rest - go) / go, e = q * q * (3 - 2 * q) * 0.35 + q * 0.65; return [(l.x + X * e) * T, (l.y + Y * e) * T]; };
    function moveLifts() { for (const l of B.lifts) { const [x, y] = liftAt(l); l.dx = B.t ? x - l.px : 0; l.dy = B.t ? y - l.py : 0; l.px = x; l.py = y; } }
    function moveHooks() { for (const h of E.room.hooks || []) if (h.mv) { const a = (B.ft / h.mv.per + h.mv.ph) * Math.PI * 2; h.x = h.ox + Math.sin(a) * h.mv.dx; h.y = h.oy + Math.sin(a) * h.mv.dy; } }

    // 달그림자로 뒤집힐 때: 물과 폭포가 얼거나 녹음. 얼음 자리에 있던 주인공은 위나 옆으로 밀려남
    function flip() {
      const R = E.room, on = E.phase === 1, g = E.grid; if (!R) return;
      for (const q of R.ice || []) {
        for (let x = q.x0; x <= q.x1; x++) g[q.y][x] = on ? 'I' : 'w';
        if (on && overlap(P, { x: q.x0 * T, y: q.y * T, w: (q.x1 - q.x0 + 1) * T, h: T })) { const y = q.y * T - P.h; if (E.boxFree(P.x, y, P.w, P.h)) { P.y = y; P.vy = Math.min(0, P.vy); } }
      }
      for (const f of R.falls || []) {
        for (let y = f.y0; y <= f.y1; y++) for (let x = f.x0; x <= f.x1; x++) g[y][x] = on ? 'I' : R.grid[y][x];
        if (on && overlap(P, { x: f.x0 * T, y: f.y0 * T, w: (f.x1 - f.x0 + 1) * T, h: (f.y1 - f.y0 + 1) * T })) { const L = f.x0 * T - P.w, Q = (f.x1 + 1) * T, near = cx(P) < (L + P.w + Q) / 2 ? [L, Q] : [Q, L]; for (const x of near) if (E.boxFree(x, P.y, P.w, P.h)) { P.x = x; break; } }
      }
      if (B.room !== R || !R.still) return;
      if (on) { B.graze = null; } else B.graze = B.ride && B.ride.star != null ? { id: B.ride.star, t: 0.9 } : null;   // 딛고 있던 별이 다시 흘러도 바로 다치지 않게
    }
    const slickAt = p => { if (!p.onGround) return false; const x = Math.floor(cx(p) / T), y = Math.floor((p.y + p.h + 1) / T); return E.tileAt(x, y) === 'I' || (E.room.slick || []).some(([a, b]) => x >= a && x <= b && E.tileAt(x, y) === '#'); };
    const grip = (p, dir) => slickAt(p) ? (dir ? 0.11 : 0.05) : 1;

    // 딛고 설 수 있는 것: 두레박, 굳은 별과 탄, 돌이 된 석등
    function footholds() {
      const L = B.lifts.map(l => ({ key: l, x: l.px, y: l.py, w: l.w, dx: l.dx, dy: l.dy }));
      if (frozen()) { for (const s of starList()) L.push({ key: s.id, star: s.id, x: s.x - 23, y: s.y - 9, w: 46, dx: 0, dy: 0 }); for (const q of E.projs) if (!(q.delay > 0)) L.push({ key: q, x: cx(q) - 18, y: cy(q) - 8, w: 36, dx: 0, dy: 0 }); }
      for (const e of E.enemies) if (e.type === 'lamp' && e.st === 'stone' && !e.dead) { L.push({ key: e, x: e.x - 4, y: e.y, w: e.w + 8, dx: 0, dy: e.y - (e.py ?? e.y) }); }
      return L;
    }
    function carry() {
      const was = B.ride; B.ride = null;
      if (!P.dead && P.hazardT <= 0 && !P.hook && P.vy >= 0 && P.dashT <= 0 && P.dropT <= 0) {
        const foot = P.y + P.h; let best = null;
        for (const q of footholds()) { if (P.x + P.w <= q.x + 2 || P.x >= q.x + q.w - 2 || foot < q.y - 1.5 || B.foot > q.y - q.dy + 3.5) continue; if (!best || q.y < best.y) best = q; }
        if (best && !(P.onGround && best.dy > 0)) {
          if (best.dx) E.moveX(P, best.dx);
          const y = best.y - P.h;
          if (E.boxFree(P.x, y, P.w, P.h)) {
            const same = was && was.key === best.key; P.y = y; if (!same) { snd('land', cx(P), Math.min(1, P.vy / 700)); if (best.key.to) snd('bucket', cx(P), 0.4 + Math.min(0.6, P.vy / 700)); if (P.vy > 200) { P.sx = 1.2; P.sy = 0.84; } burst(cx(P), foot, 5, '#cbb', 70, 0.3, 2, 0); }
            P.vy = 0; P.onGround = true; P.wall = 0; P.gliding = false; P.glideArm = false; P.coyote = E.TUNE.coyote; P.airDash = true; P.airJumps = 1; P.hovers = 2; P.lastRing = null; B.ride = best;
          }
        }
      }
      B.foot = P.y + P.h;
    }

    // ── 매 순간 ──
    function update(dt) {
      const R = E.room, ice = frozen(); B.t += dt; if (!ice) B.ft += dt;
      moveLifts(); moveHooks();
      for (const g in B.bel) if (B.bel[g] > 0) B.bel[g] -= dt;
      for (const g in B.belPop) B.belPop[g] = Math.max(0, B.belPop[g] - dt * 2.6);
      for (const l of B.levers) l.pop = Math.max(0, l.pop - dt * 3);
      if (R.bellows && R.bellows.length) for (const q of E.embers) {   // 던진 불씨도 풀무에 맞고, 바람에 실림
        for (const b of R.bellows) if (!(B.bel[b.g] > b.dur - 0.3) && overlap(q, { x: b.x * T - 4, y: b.y * T - 6, w: 32, h: 30 })) { pump(b); q.life = 0; }
        for (const z of R.wind) if (z.bel && z.live() && q.x / T >= z.x0 - 0.5 && q.x / T < z.x1 + 1 && q.y / T >= z.y0 && q.y / T < z.y1 + 1) { q.life = Math.max(q.life, 0.8); if (z.fy) { q.vy += (z.fy - q.vy) * Math.min(1, dt * 7); q.vx *= 1 - Math.min(1, dt * 5); q.x += ((z.x0 + z.x1 + 1) / 2 * T - cx(q)) * Math.min(1, dt * 4); } if (z.fx) q.x += z.fx * dt; }
      }
      carry();
      // 폭포: 빛에서는 아래로 짓누름
      if (!ice) for (const f of R.falls || []) if (P.dashT <= 0 && overlap(P, { x: f.x0 * T + 4, y: f.y0 * T, w: (f.x1 - f.x0 + 1) * T - 8, h: (f.y1 - f.y0 + 1) * T })) { P.vy = Math.min(420, P.vy + 1500 * dt); if (Math.random() < 0.4) E.parts.push({ x: cx(P) + (Math.random() - 0.5) * 20, y: P.y, vx: (Math.random() - 0.5) * 160, vy: -60, life: 0.4, max: 0.4, color: '#dff4ff', size: 2.4, g: 700 }); }
      // 빛살과 흐르는 별
      const can = !P.dead && P.hazardT <= 0;
      if (E.phase === 0) for (const f of R.flips || []) if (f.burn && can && overlap(P, { x: f.x0 * T + 3, y: f.y0 * T + 3, w: (f.x1 - f.x0 + 1) * T - 6, h: 8 })) { if (P.inv <= 0 && P.shadeT <= 0) burst(cx(P), P.y + P.h, 12, '#ffe9a8', 200, 0.5, 3); E.hurt(1, cx(P) + (P.vx || P.face)); }
      if (B.graze && (B.graze.t -= dt) <= 0) B.graze = null;
      if (!ice && can && B.stars.length) for (const s of starList()) if (s.k > 0.8 && !(B.graze && B.graze.id === s.id) && overlap(P, { x: s.x - 8, y: s.y - 7, w: 16, h: 14 })) { E.hurt(1, s.x); break; }
      if (!ice) for (const b of E.braz) if (b.wet && b.lit > 0 && b.lit !== Infinity) { b.lit = 0; snd('splash', b.x * T, 0.6); burst(b.x * T + 12, b.y * T, 14, '#dfeaf4', 90, 0.8, 3, -60); }
      if (trial) runTrial(dt); if (rush) runRush(dt);
    }
    function pump(b) { B.bel[b.g] = b.dur; B.belPop[b.g] = 1; snd('bellows', b.x * T); E.shake(2); for (let i = 0; i < 10; i++) E.parts.push({ x: b.x * T + 12 + (b.dir || 1) * 14, y: b.y * T + 8 + Math.random() * 12, vx: (b.dir || 1) * (120 + Math.random() * 160), vy: (Math.random() - 0.5) * 60, life: 0.4, max: 0.4, color: '#f4e6cc', size: 3, g: 0 }); }
    function pull(l) {
      if (l.on) return; const R = E.room, S = E.S; l.on = true; l.pop = 1; S.got[`${R.id}:gate:${l.g}`] = true; if (l.also) S.got[l.also] = true; snd('gate', l.x * T, 0.7); snd('latch', l.x * T); E.shake(6);
      for (const g of R.gates.filter(o => o.g === l.g)) for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) { E.grid[y][x] = '.'; burst(x * T + 12, y * T + 12, 6, '#d9b89a', 170, 0.7, 3); } E.saveGame();
    }
    function smash(p, dir) {
      if (p.gone) return; p.gone = true; snd('potbreak', p.x); const c = POT[p.k % 4]; for (let i = 0; i < 12; i++) E.parts.push({ x: cx(p), y: cy(p), vx: (dir || 0) * 120 + (Math.random() - 0.5) * 260, vy: -80 - Math.random() * 240, life: 0.7, max: 0.7, color: i % 3 ? c[0] : c[1], size: 3 + Math.random() * 3, g: 900 });
      if (!p.paid) { p.paid = true; const m = E.S.pots ||= {}; m[B.room.id] = (m[B.room.id] || 0) | (1 << p.i); E.dropShards(cx(p), cy(p), 1 + p.k % 3); }
    }
    // 잎칼이 닿은 것. 내려치면 튕겨 오를 수 있는 것이면 true
    function swing(box) {
      let up = false; const once = o => { if (P.swingHits.has(o)) return false; P.swingHits.add(o); return true; };
      for (const b of E.room.bellows || []) if (overlap(box, { x: b.x * T - 6, y: b.y * T - 4, w: 36, h: 28 }) && once(b)) { pump(b); E.slashSpark(b.x * T + 12, b.y * T + 8); up = true; }
      for (const l of B.levers) if (overlap(box, { x: l.x * T - 4, y: l.y * T - 10, w: 32, h: 34 }) && once(l)) { if (!l.on) { E.slashSpark(l.x * T + 12, l.y * T); if (l.after && !E.S[l.after]) { snd('deny', l.x * T); continue; } pull(l); } }
      for (const p of B.pots) if (!p.gone && overlap(box, p) && once(p)) { E.slashSpark(cx(p), cy(p)); smash(p, P.atkDir === 'side' ? P.face : 0); up = true; }
      return up;
    }

    // ── 새 적 ──
    const ahead = e => { const t = E.tileAt(Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T), Math.floor((e.y + e.h + 3) / T)); return SOLID[t] || '=~u'.includes(t); };
    const go = (e, st) => { e.st = st; e.t = 0; };
    const BREATH = 138;
    const FOE = {
      jar(e, dt, dx, dy) {
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt); const ground = E.moveY(e, e.vy * dt) === 'down'; if (ground) e.vy = 0;
        if (e.kT > 0 && e.st !== 'roll') E.moveX(e, e.kx * 0.5 * dt);
        const near = Math.abs(dx) < (e.woke ? 260 : 132) && Math.abs(dy) < 64 && !P.dead; e.safe = e.st === 'idle' && !e.woke;
        if (e.st === 'idle') { if (e.flash > 0 || (near && e.t > (e.woke ? 0.45 : 0.1))) { e.woke = true; e.dir = Math.sign(dx) || 1; go(e, 'tele'); snd('jar', cx(e)); } }
        else if (e.st === 'tele') { if (e.t > TL(0.55)) { go(e, 'roll'); e.spin = 0; snd('jarroll', cx(e)); } }
        else if (e.st === 'roll') {
          const v = Math.min(340, 110 + e.t * 760) * e.dir; e.spin = (e.spin || 0) + v / 13 * dt; const hit = E.moveX(e, v * dt);
          for (const p of B.pots) if (!p.gone && overlap(e, p)) smash(p, e.dir);
          if (Math.random() < 0.4) E.parts.push({ x: cx(e), y: e.y + e.h, vx: -v * 0.2, vy: -40, life: 0.3, max: 0.3, color: '#d8b290', size: 3, g: 200 });
          if (hit) { go(e, 'dizzy'); e.long = 1; e.vy = -170; snd('rock', cx(e)); E.shake(3); burst(e.dir > 0 ? e.x + e.w : e.x, cy(e), 8, '#d8a27a', 160, 0.4, 3); }
          else if ((ground && !ahead(e)) || e.t > 1.5) { go(e, 'dizzy'); e.long = 0.45; }
        } else if (e.st === 'dizzy' && e.t > e.long) go(e, 'idle');
      },
      stove(e, dt, dx, dy) {
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt); if (E.moveY(e, e.vy * dt) === 'down') e.vy = 0;
        if (e.kT > 0) E.moveX(e, e.kx * 0.35 * dt);
        const mouth = () => ({ x: e.dir > 0 ? e.x + e.w - 8 : e.x - 40, y: e.y - 12, w: 48, h: e.h + 12 });
        if (e.st === 'idle') { e.dir = Math.sign(dx) || 1; if (e.t > 0.7 && Math.abs(dx) < 214 && dy > -70 && dy < 40 && !P.dead) { go(e, 'inhale'); snd('inhale', cx(e)); } }
        else if (e.st === 'inhale') {
          if (Math.random() < 0.7) { const x = cx(e) + e.dir * (50 + Math.random() * 80); E.parts.push({ x, y: cy(e) + (Math.random() - 0.5) * 60, vx: -e.dir * 190, vy: (Math.random() - 0.5) * 20, life: 0.4, max: 0.4, color: '#ffe0b0', size: 2.4, g: 0 }); }
          for (const q of E.embers) if (q.life > 0 && overlap(q, mouth())) { q.life = 0; e.hp -= 5; e.flash = 0.2; snd('boom', cx(e), 0.7); burst(cx(e), cy(e), 26, '#ffb04a', 320, 0.6, 4); E.shake(5); go(e, 'cough'); if (e.hp <= 0) { E.killEnemy(e); return; } }
          if (e.st === 'inhale' && e.t > TL(0.8)) { go(e, 'blow'); snd('fireblow', cx(e)); E.shake(3); }
        } else if (e.st === 'blow') {
          const L = BREATH * Math.min(1, e.t / 0.16), box = { x: e.dir > 0 ? e.x + e.w : e.x - L, y: e.y - 4, w: L, h: 28 };
          if (e.t < 0.95 && !P.dead && P.hazardT <= 0 && overlap(P, box)) E.hurt(1, cx(e));
          if (Math.random() < 0.8) E.parts.push({ x: cx(e) + e.dir * 20, y: e.y + 8 + Math.random() * 10, vx: e.dir * (260 + Math.random() * 160), vy: (Math.random() - 0.6) * 70, life: 0.4, max: 0.4, color: Math.random() < 0.5 ? '#ffd27a' : '#ff8a3c', size: 3.4, g: -60 });
          if (e.t > 1) go(e, 'cough');
        } else if (e.st === 'cough' && e.t > 1.15) go(e, 'idle');
      },
      lamp(e, dt, dx, dy, dist) {
        const still = !!E.room.still || !!(E.room.flips && E.room.flips.length); if (!still && P.shadeT > 0 && dist < 230) e.hold = 1.5; e.hold = Math.max(0, (e.hold || 0) - dt);
        const stone = still ? E.phase === 1 : e.hold > 0; e.py = e.y; e.safe = stone;
        if (stone) {
          if (e.st !== 'stone') { go(e, 'stone'); e.vy = 0; e.from = e.y; e.vx = 0; snd('petrify', cx(e)); burst(cx(e), cy(e), 10, '#cfc4e6', 120, 0.4, 2); }
          e.vy = Math.min(700, e.vy + 1500 * dt); const v = e.vy, land = E.moveY(e, e.vy * dt) === 'down';
          if (land) { e.vy = 0; if (v > 60) { snd('rock', cx(e)); burst(cx(e), e.y + e.h, 8, '#cfc4e6', 130, 0.4, 3); } if (e.y - e.from > 5 * T) { e.hp -= 2; e.flash = 0.12; e.from = e.y; if (e.hp <= 0) { E.killEnemy(e); return; } } e.from = e.y; }
          const tx = Math.floor(cx(e) / T), ty = Math.floor((e.y + e.h - 2) / T); if ('^v'.includes(E.tileAt(tx, ty)) || e.y > E.room.h * T) E.killEnemy(e);
          return;
        }
        if (e.st === 'stone') { go(e, 'back'); snd('feather', cx(e), 0.6); }
        if (e.kT > 0) { E.moveX(e, e.kx * dt); return; }
        if (e.st === 'idle') {
          e.x += (e.hx + Math.sin(e.t * 1.1 + e.hx) * 46 - e.x) * Math.min(1, dt * 1.8); e.y += (e.hy + Math.sin(e.t * 2.3 + e.hx) * 12 - e.y) * Math.min(1, dt * 2); e.dir = Math.sign(dx) || 1;
          if (dist < 250 && e.t > 1.5 && !P.dead) { go(e, 'tele'); snd('mothcall', cx(e)); }
        } else if (e.st === 'tele') { e.y -= 26 * dt; e.dir = Math.sign(dx) || 1; if (e.t > TL(0.55)) { const d = Math.max(1, dist); e.vx = dx / d * 330; e.vy = dy / d * 330 + 60; go(e, 'dive'); snd('swoop', cx(e), 0.6); } }
        else if (e.st === 'dive') { e.vy -= 420 * dt; const a = E.moveX(e, e.vx * dt), b = E.moveY(e, e.vy * dt, false); if (a || b || e.t > 1.05) go(e, 'back'); }   // 내려왔다가 완만하게 떠오르는 활 모양
        else { const hx = e.hx - e.x, hy = e.hy - e.y, d = Math.hypot(hx, hy); if (d < 8 || e.t > 4) go(e, 'idle'); else { const q = Math.min(d, 150 * dt); e.x += hx / d * q; e.y += hy / d * q; } }
      },
    };
    const clink = e => (e.type === 'jar' && e.st === 'roll') || (e.type === 'lamp' && e.st === 'stone');
    function twin() { const L = E.embers, q = L[L.length - 1]; if (q) L.push({ ...q, vx: q.vx * 0.86, vy: q.vy - 210, g: Math.max(q.g, 560) }); }
    function crystal() { let n = 0; for (const q of E.projs) if (!(q.delay > 0) && Math.hypot(cx(q) - cx(P), cy(q) - cy(P)) < 118) { q.life = 0; n++; burst(cx(q), cy(q), 9, '#e6d0ff', 150, 0.5, 3, 0); } if (n) { E.projs = E.projs.filter(q => q.life > 0); E.addGauge(Math.min(33, n * 11)); snd('ice', cx(P)); } }

    // ── 별길 시험 ──
    function runTrial(dt) {
      const R = E.room.trial, D = trial; if (P.hazardT > 0 && !D.fell) { D.fell = true; D.n++; } if (P.hazardT <= 0) D.fell = false;
      if (!D.on && !D.done && P.x > R.from * T && P.x < (R.from + 6) * T) { D.on = true; D.t = 0; D.n = 0; snd('star', cx(P)); }
      if (D.on) { D.t += dt; if (P.x < (R.from - 1) * T) D.on = false; if (P.x > R.to * T && P.onGround) { D.on = false; D.done = true; const all = E.S.trials ||= {}, best = all[E.room.id], fresh = !best || D.t < best; if (fresh) all[E.room.id] = Math.round(D.t * 100) / 100; snd('ability'); burst(cx(P), cy(P), 40, '#ffe9a8', 300, 1, 4, 0); E.showBanner(TXT.trialOk, `${clock(D.t)}${fresh && best ? `   ${TXT.trialBest}` : best && !fresh ? `   ${TXT.best} ${clock(best)}` : ''}`, 3.4); E.saveGame(); } }
    }

    // ── 기억의 회랑 ──
    const beaten = () => RUSH.filter(id => E.S[FLAG[ECHO[id][0]]]).length;
    function enter(i) {
      const id = RUSH[i], [kind, x, y] = ECHO[id], hp = i ? Math.min(E.S.maxHp, P.hp + 2) : E.S.maxHp, g = i ? P.gauge : 0;
      Object.assign(rush, { i, room: id, kind, end: 0 }); E.echoNext = kind; E.resetPlayer(); E.loadRoom(id, { x, y }); P.hp = rush.hp = hp; P.gauge = g; P.inv = 1; E.showBanner(`${RAGE[kind].name}의 기억`, i ? TXT.rushNext : TXT.rushFirst, 2.4);
    }
    function startRush() { snd('toll', cx(P)); snd('gather', cx(P)); const g0 = P.gauge; E.startTransition(() => { rush = { t: 0, hits: 0, g0 }; E.AU.rush(true); enter(0); }); }
    const gradeOf = r => r.t <= 450 && r.hits <= 6 ? 0 : r.t <= 700 && r.hits <= 18 ? 1 : 2;
    function runRush(dt) {
      const r = rush; if (E.transition || P.dead) return;
      if (P.hp < r.hp) r.hits += r.hp - P.hp; r.hp = P.hp;
      if (E.echo) { r.t += dt; return; }
      P.inv = Math.max(P.inv, 0.4); r.end += dt; if (r.end < 1.1) return;
      E.startTransition(() => { if (r.i < RUSH.length - 1) enter(r.i + 1); else finish(); });
    }
    function finish() {
      const r = rush, S = E.S, g = gradeOf(r), old = S.rush, first = !old; rush = null;
      const rec = { t: Math.round(r.t * 10) / 10, hits: r.hits, grade: g, n: (old ? old.n : 0) + 1 };
      S.rush = old && (old.grade < g || (old.grade === g && old.t <= rec.t)) ? { ...old, n: rec.n } : rec;
      home(); S.shards += first ? 120 : 40; snd('ability'); burst(cx(P), P.y, 50, SCARF[g], 320, 1.3, 4, -20); E.showBanner(TXT.doneT(TXT.grade[g]), `${clock(r.t)}, ${TXT.hits(r.hits)}${first ? '. 기억 목도리를 얻었다' : ''}`, 5); E.saveGame();
    }
    function home() { AUoff(); E.resetPlayer(); E.loadRoom('memory', { x: 22, y: 19 }); }
    const AUoff = () => { E.AU.duck(false); E.AU.rush(false); };
    function wake() { if (!rush) return false; const n = rush.i, g = rush.g0; rush = null; home(); P.gauge = g; E.showBanner(TXT.wakeT, TXT.wakeS(n), 3); return true; }
    // 위 키로 쓰는 것
    const spotNow = () => { const H = E.room && E.room.hall; if (!H || P.dead || !P.onGround) return null; return Math.abs(cx(P) - (H.x * T + 12)) < 60 ? 'cap' : Math.abs(cx(P) - (H.peg * T + 12)) < 34 && E.S.rush ? 'peg' : null; };
    function use() {
      const s = spotNow(); if (s === 'cap') { if (beaten() < 6) { snd('deny'); return true; } startRush(); return true; }
      if (s === 'peg') { E.S.scarfOff = !E.S.scarfOff; snd('item'); burst(cx(P), cy(P), 16, scarf(), 140, 0.6, 3, 0); E.saveGame(); return true; }
      return false;
    }
    const scarf = () => E.S.rush && !E.S.scarfOff ? SCARF[E.S.rush.grade] : '#4fd8bd';

    // ───────────── 그리기 ─────────────
    // 여러 번 찍는 그림은 한 번만 그려 두고 붙임 (해상도가 바뀌면 다시)
    const stamps = new Map(); let k01 = 0;
    function stamp(key, r, paint) {
      const RS = E.RS; let s = stamps.get(key); if (!s || s.RS !== RS) { const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(r * 2 * RS); const g = cv.getContext('2d'), old = E.ctx; g.setTransform(RS, 0, 0, RS, r * RS, r * RS); E.ctx = g; try { paint(g); } finally { E.ctx = old; } s = { cv, RS, r }; stamps.set(key, s); }
      return s;
    }
    const put = (s, x, y, sx = 1, sy = sx, rot = 0) => { const c = E.ctx; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(sx, sy); c.drawImage(s.cv, -s.r, -s.r, s.r * 2, s.r * 2); c.restore(); };
    const seen = (x0, x1) => x1 > E.cam.x - 50 && x0 < E.cam.x + VW + 50;
    const POT = [['#c9784c', '#f0b07a', '#5fb0a0'], ['#a8604a', '#dc9a74', '#e8c06a'], ['#8f6a62', '#c8a090', '#7a9ac4'], ['#d08a50', '#f6c488', '#b85a4a']];
    const POT_SHAPE = [[[-6, -20], [-14, -16, -12.5, -8], [-11, -1, -6, 0], [6, 0], [11, -1, 12.5, -8], [14, -16, 6, -20]], [[-5, -24], [-11, -20, -9.5, -10], [-9, -1, -5.5, 0], [5.5, 0], [9, -1, 9.5, -10], [11, -20, 5, -24]],
      [[-10, -15], [-14, -9, -9, -2], [-8, 0, -6, 0], [6, 0], [8, 0, 9, -2], [14, -9, 10, -15]], [[-4, -23], [-8, -19, -5, -15], [-14, -11, -10.5, -3], [-9, 0, -5, 0], [5, 0], [9, 0, 10.5, -3], [14, -11, 5, -15], [8, -19, 4, -23]]];
    // 항아리 하나 (바닥 가운데가 원점): 흙빛 몸에 흘러내린 유약, 테두리와 뚜껑
    function pot(k, C = c => c, W = false, lid = 0) {
      const c = E.ctx, [clay, , glaze] = POT[k], body = poly(POT_SHAPE[k]), top = POT_SHAPE[k][0][1], rw = -POT_SHAPE[k][0][0];
      mass(body, C(clay), -13, top, 26, -top, { lw: 1.7, s: 2.8, shade: 'rgba(60,14,40,0.34)' });
      if (!W) { c.save(); body(); c.clip(); c.fillStyle = hexA(glaze, 0.85); poly([[-15, top - 2], [15, top - 2], [15, top + 7], [12, top + 13, 9, top + 7], [6, top + 5, 4, top + 10], [1, top + 16, -2, top + 8], [-5, top + 5, -7, top + 11], [-11, top + 14, -15, top + 7]])(); c.fill(); strokes('rgba(255,255,240,0.5)', 1.6, () => { c.moveTo(-rw - 1.6, top + 6); c.quadraticCurveTo(-rw - 4, top + 11, -rw - 1.6, top + 16); }); c.restore(); body(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(); }
      form(ell(0, top, rw + 1.4, 2.6), C('#4a2a26'), -rw - 1, top - 3, rw * 2 + 2, 5, { lw: 1.4 });
      if (k === 0 || k === 2) { c.save(); c.translate(0, top - 1 - lid * 5); c.rotate(lid * 0.24); mass(poly([[-rw - 1.8, 0.8], [-rw, -5, 0, -5], [rw, -5, rw + 1.8, 0.8], [0, 3, -rw - 1.8, 0.8]]), C(POT[k][1]), -rw - 2, -5, rw * 2 + 4, 6, { lw: 1.4, s: 1.4 }); form(ell(0, -5.4, 2.4, 1.8), C(glaze), -2.4, -7, 5, 4, { lw: 1.2 }); c.restore(); }
    }
    MON.jar = (e, t, C, W) => {
      const c = E.ctx, st = e.st, roll = st === 'roll', tele = st === 'tele', diz = st === 'dizzy', hid = st === 'idle' && !e.woke, k = ease(e, 'dk', tele || (st === 'idle' && e.woke) ? 1 : 0, 16), eye = '#ffd35c';
      c.translate(0, 12); if (tele) c.translate(Math.sin(t * 58) * 1.3, 0);
      if (!hid && !roll) for (const [x, d] of [[-7, -1], [-2, 1], [4, -1], [8, 1]]) limb([[x, -3], [x + d * 2.4, -1.4 + Math.sin(t * 12 + x) * k], [x + d * 3 * (0.4 + k), 0.4]], 2, C('#f0dcae'));
      c.translate(0, -3 * k);
      if (roll) { c.translate(0, -12); c.rotate(e.spin || 0); c.translate(0, 12); } else if (diz) { c.translate(e.dir * -2, 0); c.rotate(e.dir * (0.3 + Math.sin(t * 9) * 0.12) * (E.lightFlip || 1)); }
      const lid = tele ? 0.5 + 0.5 * Math.abs(Math.sin(t * 26)) : hid ? Math.max(0, Math.sin(t * 1.7 + e.hx) - 0.93) * 9 : diz ? 0.5 : k * 0.35;
      pot(0, C, W, roll ? 0 : lid);
      if (hid) { if (lid > 0.15 && !W) dots(hexA(eye, 0.8), [[-2.6, -19.4, 1.1], [3, -19.4, 1.1]]); return; }
      if (!W) dots('#3a1c1c', [[4, -11, 5.4, 0.8]]);
      if (diz) strokes(eye, 1.3, () => { for (const x of [1.6, 6.6]) { c.moveTo(x - 1.5, -12.5); c.lineTo(x + 1.5, -9.5); c.moveTo(x + 1.5, -12.5); c.lineTo(x - 1.5, -9.5); } });
      else { spore(e, t, 1.6, -11.4, 1.9, 1.5, 0.3, tele || roll ? '#ff7a4a' : eye, W, 0.3); spore(e, t, 6.8, -11.4, 1.9, 1.5, -0.3, tele || roll ? '#ff7a4a' : eye, W, 0.3); }
      strokes(W ? '#fff' : 'rgba(40,16,20,0.75)', 1.2, () => { c.moveTo(-9, -15); c.lineTo(-6, -10); c.lineTo(-8, -6); });
      if (!roll) hypha(e, t, [[-10, -14, 3.6, 7], [-11, -9, 2.9, 6]]);
      if (diz && !W) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; dots('#ffe28a', [[Math.cos(a) * 12, -26 + Math.sin(a) * 3, 1.5]]); }
    };
    MON.stove = (e, t, C, W) => {
      const c = E.ctx, st = e.st, inh = st === 'inhale', blow = st === 'blow', cough = st === 'cough', u = ease(e, 'dk', inh ? 1 : 0, 6), b = ease(e, 'db', blow ? 1 : 0, 20), br = Math.sin(t * 2.4 + e.hx) * 0.4, hot = inh || blow;
      c.translate(0, 14); if (inh) c.translate(Math.sin(t * 54) * 0.9 * u, 0);
      for (const x of [-9, 0, 9]) mass(poly([[x - 3.4, -6], [x + 3.4, -6], [x + 2.4, 0], [x - 2.4, 0]]), C('#6e4238'), x - 3, -6, 7, 6, { lw: 1.3, s: 1 });
      c.translate(-b * 3 + u * -1.5, 0); c.scale(1 + u * 0.13 - b * 0.05, 1 + u * 0.1 - b * 0.12);
      // 굴뚝
      at(-8, -22, -0.22, () => { mass(poly([[-3.6, 4], [-3, -8], [3, -8], [3.6, 4]]), C('#7e4c3c'), -4, -8, 8, 12, { lw: 1.4, s: 1.4 }); form(ell(0, -8, 4.2, 1.8), C('#a86e50'), -4, -10, 8, 4, { lw: 1.2 }); });
      if (!W) for (let i = 0; i < 3; i++) { const q = (t * (cough ? 1.3 : 0.5) + i / 3) % 1; dots(`rgba(${cough ? '90,80,84' : '200,180,170'},${(cough ? 0.6 : 0.28) * (1 - q)})`, [[-10 - q * 5 + Math.sin(t * 2 + i) * 2, -32 - q * 16, 2 + q * 4]]); }
      const body = poly([[-13, -3], [-19, -14, -12, -23], [-1, -28.6, 9, -23], [17, -17, 13, -3], [0, 0.4, -13, -3]]);
      mass(body, C('#b8694a'), -16, -26, 31, 25, { lw: 1.8, s: 3.2, shade: 'rgba(70,12,40,0.36)' });
      if (!W) { c.save(); body(); c.clip(); strokes('rgba(70,26,24,0.45)', 1.2, () => { c.moveTo(-18, -9); c.quadraticCurveTo(-4, -5, 4, -8); c.moveTo(-18, -17); c.quadraticCurveTo(-8, -14, -2, -16); c.moveTo(-9, -8); c.lineTo(-8, -15); c.moveTo(-3, -16); c.lineTo(-4, -24); }); dots('rgba(255,180,120,0.5)', [[-10, -12, 1.4], [-6, -20, 1.2]]); c.restore(); }
      // 아궁이 입
      const my = -9.5, r = 6.2 + b * 2.4 - u * 1.4; mass(ell(10.5, my, r, r * 0.94), C('#8a4a38'), 10.5 - r, my - r, r * 2, r * 2, { lw: 1.6, s: 1.5 }); c.fillStyle = W ? '#fff' : hot ? '#ffcf6a' : '#3a1418'; ell(11.4, my, r * 0.66, r * 0.62)(); c.fill();
      if (!W) { if (hot) { c.save(); c.translate(11, my); halo(20 + u * 10, '#ffab4a', 0.7); c.restore(); } else dots('#ff8a3c', [[10.4, my + 1.8, 1.4], [13, my + 2, 1]]); }
      for (const x of [1.6, 8]) spore(e, t, x, -19.4 + br, 2.2, hot ? 1.7 : cough ? 0.6 : 1.4, x < 4 ? 0.34 : -0.3, hot ? '#ff6a3a' : '#ffd35c', W, 0.24);
      mass(poly([[-14, -20], [-12, -27, -4, -26], [1, -25.6, 0, -22.6], [-3, -20, -5, -22], [-6.4, -16, -9, -17.4], [-11, -14, -13, -17], [-14.6, -17, -14, -20]]), C('#9ccc66'), -14, -27, 15, 12, { lw: 1.2, s: 1.4 });
      E.toadstool(-13, -14, 6, 3.4, C('#f0a24a'), C('#fff0d2'), -2.4); hypha(e, t, [[-14, -8, 2.9, 7], [-13, -5, 2.5, 6]]);
    };
    MON.lamp = (e, t, C, W) => {
      const c = E.ctx, stone = e.st === 'stone', k = ease(e, 'dk', stone ? 1 : 0, 18), tele = e.st === 'tele', dive = e.st === 'dive', flap = Math.sin(t * (dive ? 26 : tele ? 34 : 13) + e.hx), M = (a, b) => C(window.ART.mix(a, b, k));
      if (dive && !stone) c.rotate(0.35 * (E.lightFlip || 1) * (e.vy > 0 ? 1 : -0.6)); if (tele) c.translate(Math.sin(t * 50), 0);
      if (!W && !stone) { c.save(); halo(tele || dive ? 34 : 27, tele || dive ? '#ff9a6a' : '#ffd98a', 0.5); c.restore(); }
      // 종이 날개: 빛에서는 퍼덕이고, 돌이 되면 몸을 감쌈
      for (const d of [-1, 1]) { c.save(); c.scale(d, 1); c.rotate(lerp(-0.25 + flap * 0.5, 0.95, k)); const wing = poly([[3, -4], [10, -16, 21, -14], [24, -8, 18, -3], [22, 2, 15, 6], [8, 6, 3, 2]]); mass(wing, M(d < 0 ? '#d9b6ec' : '#f0d4ff', '#8d86a8'), 3, -15, 20, 21, { lw: 1.5, s: 2.2, shade: 'rgba(70,24,120,0.32)' }); if (!W) { strokes(hexA('#7a52a8', 0.5), 1, () => { c.moveTo(4, -2); c.quadraticCurveTo(11, -8, 19, -11); c.moveTo(5, 0); c.lineTo(17, 0); }); dots(window.ART.mix('#ff9ac0', '#6d668c', k), [[14.6, -8.4, 2.5], [13.4, 2, 1.7]]); } c.restore(); }
      // 석등: 갓, 불 칸, 받침
      mass(poly([[-5, 6], [5, 6], [7.6, 11], [-7.6, 11]]), M('#a79cc4', '#8f88a4'), -8, 6, 16, 5, { lw: 1.4, s: 1.2 });
      mass(poly([[-6.4, -5], [6.4, -5], [5.6, 6.6], [-5.6, 6.6]]), M('#b9aed6', '#9a93b0'), -6.4, -5, 13, 12, { lw: 1.5, s: 1.8 });
      c.fillStyle = W ? '#fff' : stone ? '#3a3450' : '#ffdf90'; c.beginPath(); E.roundRect(-3.9, -3, 7.8, 7.6, 2.4); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke();
      if (stone) { if (!W) strokes('#cfc4ee', 1.2, () => { c.moveTo(-2.2, 0.8); c.lineTo(2.2, 0.8); }); } else { if (!W) c.fillStyle = '#c23a2a'; spore(e, t, 0.6, 0.8, 2.3, tele || dive ? 2.4 : 1.7, 0, tele || dive ? '#e0341e' : '#a84a28', W, 0); }
      mass(poly([[-11.4, -3.6], [-6, -7, -3.4, -11.6], [0, -13.4, 3.4, -11.6], [6, -7, 11.4, -3.6], [0, -1.6, -11.4, -3.6]]), M('#8f7fc0', '#7d7696'), -11, -13, 22, 11, { lw: 1.6, s: 1.8 }); form(ell(0, -12.6, 2.2, 2.4), M('#d8c6ff', '#a8a0bc'), -2, -15, 4, 5, { lw: 1.2 });
      if (stone && !W) { strokes('rgba(40,30,60,0.7)', 1.1, () => { if (e.hp < 3) { c.moveTo(-4, -7); c.lineTo(-1, -2); c.lineTo(-4, 3); c.lineTo(0, 9); } }); dots('#8fbf7a', [[-7, -5.4, 2, 0.6], [6, 9.6, 1.8, 0.6]]); } else hypha(e, t, [[-3, 11, 1.9, 7], [3, 11, 1.3, 8]]);
    };

    // 겹달: 해를 품은 달과 그늘진 달. 지금 켜진 쪽이 환하고 큼
    function sky(time) {
      k01 = lerp(k01, E.phase, E.rdt * 9); if (!E.room || E.art.theme !== WD_MOON()) return; const c = E.ctx, k = k01, cam = E.cam;
      const A = stamp('moonA', 120, g => { halo(118, '#ffd98a', 0.5); g.fillStyle = '#ffe9b4'; ell(0, 0, 44, 44)(); g.fill(); g.save(); ell(0, 0, 44, 44)(); g.clip(); g.fillStyle = 'rgba(232,160,90,0.35)'; ell(14, 12, 40, 40)(); g.fill(); dots('rgba(214,140,80,0.35)', [[-14, -10, 8], [10, 8, 11], [-6, 20, 5], [18, -18, 5]]); g.restore(); });
      const Z = stamp('moonB', 120, g => { halo(118, '#a98cff', 0.5); g.fillStyle = '#cdb8ff'; ell(0, 0, 38, 38)(); g.fill(); g.save(); ell(0, 0, 38, 38)(); g.clip(); g.fillStyle = 'rgba(70,40,150,0.55)'; ell(-13, -6, 36, 36)(); g.fill(); dots('rgba(90,60,170,0.35)', [[16, 6, 6], [22, -12, 4], [12, 24, 5]]); g.restore(); });
      const ox = -cam.x * 0.05, oy = -cam.y * 0.05; c.save(); c.globalAlpha = 0.4 + 0.55 * (1 - k); put(A, 690 + ox, 138 + oy, 0.78 + 0.34 * (1 - k)); c.globalAlpha = 0.4 + 0.55 * k; put(Z, 838 + ox, 210 + oy, 0.78 + 0.4 * k); c.restore();
    }
    const WD_MOON = () => window.ART.THEMES.moon;
    function drawBellows(b, time) {
      const c = E.ctx, x = b.x * T + 12, y = (b.y + 1) * T, p = B.belPop[b.g] || 0, on = B.bel[b.g] > 0, d = b.dir || 1, h = 13 * (1 - 0.55 * p) + (on ? 0 : Math.sin(time * 1.6 + b.x) * 0.6);
      c.save(); c.translate(x, y); c.scale(d, 1);
      mass(poly([[-15, -5], [13, -5], [14, 0], [-16, 0]]), '#8a5a40', -16, -5, 30, 5, { lw: 1.6, s: 1.3 });
      if (b.dir) mass(poly([[11, -10], [22, -8.6], [22, -3.4], [11, -2]]), '#c9a06a', 11, -10, 11, 8, { lw: 1.5, s: 1.3 }); else at(13, -5, -1.2, () => mass(poly([[-1, -4], [11, -2.8], [11, 2.8], [-1, 4]]), '#c9a06a', 0, -4, 11, 8, { lw: 1.5, s: 1.3 }));
      for (let i = 0; i < 3; i++) { const yy = -5 - h * i / 3, w = 12.6 - i * 0.6; mass(poly([[-w, yy], [-w - 2.6, yy - h / 6, -w + 0.6, yy - h / 3], [w - 0.6, yy - h / 3], [w + 2.6, yy - h / 6, w, yy]]), i % 2 ? '#b5493e' : '#d06a4c', -w, yy - h / 3, w * 2, h / 3, { lw: 1.4, s: 1 }); }
      mass(poly([[-15, -5 - h], [13, -5 - h], [12, -10 - h], [-14, -10 - h]]), '#a9744e', -15, -10 - h, 28, 5, { lw: 1.6, s: 1.4 }); form(ell(-1, -11.6 - h, 5, 2.6), '#f2cf8a', -6, -14 - h, 10, 5, { lw: 1.4 });
      c.restore();
    }
    function back(time) {
      const R = E.room, c = E.ctx, S = E.S; if (B.room !== R) return;
      // 미끄러운 바닥의 윤기
      for (const [a, b] of R.slick || []) for (let x = Math.max(a, Math.floor(E.cam.x / T)); x <= Math.min(b, Math.ceil((E.cam.x + VW) / T)); x++) if (E.tileAt(x, 20) === '#') { c.fillStyle = 'rgba(226,247,255,0.5)'; c.fillRect(x * T, 20 * T + 1, T, 3); if (x % 3 === 0) { c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x * T + 4 + (x * 7) % 9, 20 * T + 1, 11, 2); } }
      for (const p of B.pots) if (!p.gone && seen(p.x, p.x + 24)) put(stamp('pot' + p.k, 30, () => { E.ctx.translate(0, 14); pot(p.k); }), p.x + 12, p.y + 22 - 14);
      for (const b of R.bellows || []) if (seen(b.x * T, b.x * T)) drawBellows(b, time);
      for (const l of B.levers) {   // 걸쇠: 말뚝에 끼운 나무 고리와 밧줄
        const x = l.x * T + 12, y = (l.y + 1) * T; if (!seen(x, x)) continue; c.save(); c.translate(x, y); if (!l.on) { c.save(); c.translate(0, -26); halo(24, '#ffe28a', 0.35 + 0.15 * Math.sin(time * 3)); c.restore(); }
        mass(poly([[-4, 0], [-3.2, -24], [3.2, -24], [4, 0]]), '#9a6a4a', -4, -24, 8, 24, { lw: 1.6, s: 1.4 }); c.translate(0, -24); c.rotate(l.on ? 0.9 - l.pop * 0.5 : -0.75 + Math.sin(time * 2) * 0.03); mass(poly([[-3, -2.8], [17, -2.4], [20, 0, 17, 2.4], [-3, 2.8]]), '#d9a868', -3, -3, 23, 6, { lw: 1.6, s: 1.2 }); form(ell(0, 0, 3.6, 3.6), l.on ? '#8fe0c0' : '#ffcf6a', -4, -4, 8, 8, { lw: 1.4 }); c.restore();
      }
      // 두레박 줄과 두레박
      for (const l of B.lifts) if (seen(Math.min(l.x, l.to[0]) * T, (Math.max(l.x, l.to[0]) + l.wt) * T)) {
        const cy0 = Math.min(l.y, l.to[1]) * T - 70, x0 = l.x * T + l.w / 2, x1 = l.to[0] * T + l.w / 2, mx = l.px + l.w / 2, moon = R.still, flatway = Math.abs(l.to[0] - l.x) > 1, py = flatway ? cy0 : Math.max(T, cy0);
        if (flatway) strokes('rgba(30,18,16,0.75)', 3, () => { c.moveTo(x0, py); c.lineTo(x1, py); });
        for (const d of [-1, 1]) { strokes('rgba(24,14,14,0.8)', 3.2, () => { c.moveTo(mx + d * 2, py); c.lineTo(mx + d * (l.w / 2 - 5), l.py); }); strokes(moon ? '#c9b4ea' : '#d9b07a', 1.4, () => { c.moveTo(mx + d * 2, py); c.lineTo(mx + d * (l.w / 2 - 5), l.py); }); }
        c.save(); c.translate(mx, py); c.rotate(l.py / 9 + l.px / 9); mass(ell(0, 0, 7, 7), moon ? '#8f7cc4' : '#a9744e', -7, -7, 14, 14, { lw: 1.6, s: 1.6 }); strokes(INK, 1.3, () => { c.moveTo(-6, 0); c.lineTo(6, 0); c.moveTo(0, -6); c.lineTo(0, 6); }); c.restore();
        put(stamp(`lift${l.wt}${moon ? 1 : 0}`, 64, () => { const w = l.w / 2; mass(poly([[-w, 0], [w, 0], [w - 5, 15], [w - 14, 19, 0, 19], [-w + 14, 19, -w + 5, 15]]), moon ? '#7d6bb4' : '#a86f4a', -w, 0, l.w, 19, { lw: 1.8, s: 2.6 }); strokes('rgba(30,14,20,0.4)', 1.1, () => { for (let q = -w + 14; q < w - 6; q += 13) { E.ctx.moveTo(q, 4); E.ctx.lineTo(q * 0.94, 17); } }); mass(poly([[-w - 2, -1], [w + 2, -1], [w + 1, 5], [-w - 1, 5]]), moon ? '#e4d2ff' : '#e6b981', -w, -1, l.w, 6, { lw: 1.6, s: 1.3 }); strokes(moon ? '#ffe9b0' : '#7a4a34', 2, () => { E.ctx.moveTo(-w + 6, 11); E.ctx.lineTo(w - 6, 11); }); }), mx, l.py);
      }
      // 빛살: 양 끝의 거울 조각 사이를 지나는 뜨거운 빛
      for (const f of R.flips || []) if (f.burn && seen(f.x0 * T, (f.x1 + 1) * T)) {
        const x = f.x0 * T, w = (f.x1 - f.x0 + 1) * T, y = f.y0 * T + 6, on = E.phase === 0; if (on) { c.save(); c.globalCompositeOperation = 'lighter'; const q = 0.75 + 0.25 * Math.sin(time * 22 + f.x0); for (const [h, col, a] of [[22, '#ff9a4a', 0.16], [11, '#ffd27a', 0.4], [4, '#fff6d8', 0.95]]) { c.fillStyle = hexA(col, a * q); c.fillRect(x, y - h / 2, w, h); } for (let i = 0; i < w / 40; i++) { const u = (time * 1.4 + i * 0.37) % 1; dots(hexA('#fff0c0', 1 - u), [[x + ((i * 97 + 13) % w), y - u * 20, 1.8]]); } c.restore(); }
        for (const [ex, d] of [[x, 1], [x + w, -1]]) mass(poly([[ex - d * 7, y - 8], [ex + d * 2, y], [ex - d * 7, y + 8], [ex - d * 10, y]]), on ? '#ffe2a0' : '#b7a2ea', ex - 9, y - 8, 18, 16, { lw: 1.5, s: 1.5 });
      }
      if (R.hall) drawHall(R, time);
    }
    // 앞쪽: 폭포·얼음·흐르는 별·불바람
    function front(time) {
      const R = E.room, c = E.ctx, ice = frozen(); if (B.room !== R) return;
      if (!ice) for (const q of R.ice || []) { const x0 = Math.max(q.x0 * T, E.cam.x), x1 = Math.min((q.x1 + 1) * T, E.cam.x + VW); let y1 = q.y; while (y1 < R.h && R.grid[y1][q.x0] === 'w') y1++; if (x1 > x0) { c.fillStyle = 'rgba(92,72,190,0.3)'; c.fillRect(x0, q.y * T + 3, x1 - x0, (y1 - q.y) * T - 1); } }   // 골짜기의 물은 보랏빛
      for (const f of R.falls || []) {
        const x = f.x0 * T, y = f.y0 * T, w = (f.x1 - f.x0 + 1) * T, h = (f.y1 - f.y0 + 1) * T; if (!seen(x, x + w)) continue; const y0 = Math.max(y, E.cam.y - 10), y1 = Math.min(y + h, E.cam.y + VH + 10); if (y1 < y0) continue;
        if (!ice) {
          c.fillStyle = 'rgba(196,214,255,0.24)'; c.fillRect(x + 2, y0, w - 4, y1 - y0); c.fillStyle = 'rgba(240,246,255,0.16)'; c.fillRect(x + w * 0.3, y0, w * 0.34, y1 - y0);
          strokes('rgba(244,250,255,0.72)', 1.8, () => { for (let i = 0; i < 7; i++) { const qx = x + 5 + (i * 0.618 % 1) * (w - 10), L = 60 + i * 9; for (let q = y0 - ((y0 - time * (420 + i * 40) - i * 37) % L + L) % L; q < y1; q += L) { const a = Math.max(y0, q), b = Math.min(y1, q + 24 + i * 3); if (b > a) { c.moveTo(qx, a); c.lineTo(qx, b); } } } });
          if (y + h <= y1 + 1) for (let i = 0; i < 6; i++) { const u = (time * 1.6 + i / 6) % 1; dots(`rgba(240,248,255,${0.6 * (1 - u)})`, [[x + w / 2 + (i - 2.5) * (6 + u * 6), y + h - Math.sin(u * 3) * 12, 3 + u * 3]]); }
        } else {
          c.fillStyle = 'rgba(158,186,240,0.94)'; c.fillRect(x, y0, w, y1 - y0); c.fillStyle = 'rgba(232,242,255,0.8)'; c.fillRect(x + 3, y0, 5, y1 - y0); c.fillStyle = 'rgba(66,66,150,0.28)'; c.fillRect(x + w - 10, y0, 10, y1 - y0);
          strokes('rgba(255,255,255,0.55)', 1.5, () => { for (let q = Math.floor(y0 / 46) * 46; q < y1; q += 46) { const d = (q / 46 % 3) * 6; c.moveTo(x + 13 + d, Math.max(y0, q + 4)); c.lineTo(x + 18 + d, Math.min(y1, q + 32)); } }); strokes(INK, 2, () => { c.moveTo(x, y0); c.lineTo(x, y1); c.moveTo(x + w, y0); c.lineTo(x + w, y1); });
          if (y + h <= y1 + 1) for (let i = 0; i < 3; i++) mass(poly([[x + i * w / 3, y + h - 1], [x + (i + 0.5) * w / 3, y + h + 10 + (i % 2) * 5], [x + (i + 1) * w / 3, y + h - 1]]), '#cfe0ff', x + i * w / 3, y + h, w / 3, 12, { lw: 1.4, s: 1.1 });
        }
      }
      if (ice) for (const q of R.ice || []) { const x0 = Math.max(q.x0 * T, E.cam.x - 20), x1 = Math.min((q.x1 + 1) * T, E.cam.x + VW + 20), y = q.y * T; if (x1 < x0) continue; c.fillStyle = 'rgba(166,196,246,0.94)'; c.fillRect(x0, y, x1 - x0, 20); c.fillStyle = '#f0f6ff'; c.fillRect(x0, y, x1 - x0, 4); c.fillStyle = 'rgba(70,70,150,0.3)'; c.fillRect(x0, y + 13, x1 - x0, 7); strokes('rgba(255,255,255,0.7)', 1.4, () => { for (let x = Math.ceil(x0 / 62) * 62; x < x1; x += 62) { c.moveTo(x, y + 5); c.lineTo(x + 12, y + 11); c.lineTo(x + 7, y + 17); } }); strokes(INK, 1.8, () => { c.moveTo(x0, y); c.lineTo(x1, y); c.moveTo(x0, y + 20); c.lineTo(x1, y + 20); }); }
      if (B.stars.length) for (const s of starList()) {
        if (!seen(s.x, s.x) || s.k <= 0) continue; c.save(); c.globalAlpha = Math.max(0, s.k);
        if (!ice) { const v = Math.hypot(s.s.vx, s.s.vy), ux = s.s.vx / v, uy = s.s.vy / v; for (const [w, col, L] of [[9, 'rgba(255,190,110,0.28)', 44], [4, 'rgba(255,240,190,0.8)', 30]]) strokes(col, w, () => { c.moveTo(s.x, s.y); c.lineTo(s.x - ux * L, s.y - uy * L); }); put(stamp('star', 30, () => { halo(28, '#ffd98a', 0.75); starShape(11, '#fff2b8'); }), s.x, s.y, 1, 1, time * 3 + s.id); }
        else put(stamp('starIce', 40, g => { halo(36, '#b79cff', 0.6); mass(poly([[-23, -8], [23, -8], [16, 3], [6, 7], [0, 13], [-7, 6], [-17, 3]]), '#b9a4f0', -23, -8, 46, 20, { lw: 1.8, s: 2.6, light: 'rgba(255,255,255,0.85)', shade: 'rgba(60,30,140,0.36)' }); g.translate(0, -0.6); starShape(6.4, '#fff2b8'); }), s.x, s.y);
        c.restore();
      }
      if (ice) for (const q of E.projs) if (!(q.delay > 0) && seen(q.x, q.x)) put(stamp('projIce', 26, () => mass(poly([[-18, -7], [18, -7], [12, 5], [0, 10], [-12, 5]]), '#cdb9ff', -18, -7, 36, 17, { lw: 1.7, s: 2.2, light: 'rgba(255,255,255,0.85)' })), cx(q), cy(q));
      for (const e of E.enemies) if (e.type === 'stove' && e.st === 'blow' && !e.dead) {   // 불바람: 입에서 점점 넓어지는 세 겹의 불
        const L = BREATH * Math.min(1, e.t / 0.16) * (e.t > 0.9 ? Math.max(0, 1 - (e.t - 0.9) / 0.1) : 1), x = cx(e) + e.dir * 9, y = e.y + 4; c.save(); c.translate(x, y); c.scale(e.dir, 1);
        for (const [k, col, j] of [[1, '#d8452a', 0], [0.76, '#ff8a34', 2], [0.44, '#ffe08a', 4]]) { const n = 8, side = d => Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return [u * L * (0.7 + 0.3 * k), 5 + d * (1.5 + Math.min(1, u * 5) * 2.5 + u * 13 * k) * (1 + 0.2 * Math.sin(u * 13 - time * 30 + j + d))]; }), a = side(-1), b = side(1).reverse(); c.fillStyle = col; c.beginPath(); a.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.quadraticCurveTo(L * (0.9 + 0.28 * k), 5 + Math.sin(time * 24 + j) * 5, b[0][0], b[0][1]); b.forEach(([px, py]) => c.lineTo(px, py)); c.closePath(); if (!j) { c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); } c.fill(); }
        c.restore();
      }
    }
    const starShape = (r, col) => mass(() => { const c = E.ctx; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }, col, -r, -r, r * 2, r * 2, { lw: 1.6, s: 1.8 });

    // 회랑의 그림: 천장에 매달린 기억 방울 여섯과 가운데의 큰 버섯
    const ORB = [13, 17, 21, 35, 39, 43];
    const EMBLEM = {   // 보스마다 하나의 표지
      warden: () => { for (const [x, h, l] of [[-7, 13, -3], [6, 12, 3], [0, 20, 0]]) mass(poly([[x - 4, 9], [x + l - 3.4, 9 - h * 0.7], [x + l, 9 - h], [x + l + 3.4, 9 - h * 0.6], [x + 4, 9]]), '#c9a5ff', x - 4, 9 - h, 8, h, { lw: 1.4, s: 1.3 }); },
      owl: () => { at(-7, 9, -0.9, () => mass(blade(24, 6, 0.55), '#e8c088', 0, -6, 24, 12, { lw: 1.5, s: 1.8 })); strokes('rgba(90,50,30,0.7)', 1.2, () => { E.ctx.moveTo(-7, 9); E.ctx.lineTo(7, -8); }); },
      keeper: () => { mass(poly([[-6, -7], [6, -7], [8, 1, 5, 8], [-5, 8], [-8, 1, -6, -7]]), '#ffe08a', -8, -7, 16, 15, { lw: 1.5, s: 1.8 }); mass(poly([[-7, -6], [0, -13, 7, -6]]), '#5e8f72', -7, -10, 14, 5, { lw: 1.4, s: 1.1 }); },
      boss: () => { toadstool(0, 10, 11, 11, '#e0506a', '#ffe2d0', 0); dots('#ffe9e0', [[-4, -5, 2], [3, -7, 1.6], [6, -2, 1.3]]); },
      crab: () => { mass(poly([[-10, 8], [-10, -6, 0, -8], [10, -6, 10, 8]]), '#c4694c', -10, -8, 20, 16, { lw: 1.6, s: 2 }); E.ctx.fillStyle = '#2c1414'; ell(0, 4, 5, 5)(); E.ctx.fill(); flameAt(0, 8, 4, 11, 1); },
      hart: () => { for (const d of [-1, 1]) for (const [q, w] of [[INK, 4.6], ['#f0f3ff', 2.4]]) strokes(q, w, () => { const c = E.ctx; c.moveTo(d * 1.5, 9); c.quadraticCurveTo(d * 9, 4, d * 8, -8); c.moveTo(d * 7, 1); c.lineTo(d * 13, -4); c.moveTo(d * 8, -2); c.lineTo(d * 3, -7); }); },
    };
    function drawHall(R, time) {
      const c = E.ctx, S = E.S, n = beaten();
      ORB.forEach((tx, i) => {
        const kind = ECHO[RUSH[i]][0], on = S[FLAG[kind]], x = tx * T + 12, y = (7.4 + (i % 2) * 1.6) * T + Math.sin(time * 1.3 + i) * 4; if (!seen(x, x)) return;
        strokes('rgba(200,220,255,0.35)', 1.4, () => { c.moveTo(x, 2 * T); c.quadraticCurveTo(x + Math.sin(time + i) * 5, y - 50, x, y - 30); });
        put(stamp('orb' + kind + (on ? 1 : 0), 60, g => { if (on) halo(58, RAGE[kind].col, 0.5); g.fillStyle = on ? hexA(window.ART.mix(RAGE[kind].col, '#1c2a4a', 0.72), 0.94) : '#18222f'; ell(0, 0, 29, 29)(); g.fill(); if (on) { g.save(); g.scale(1.25, 1.25); EMBLEM[kind](); g.restore(); } else { g.strokeStyle = 'rgba(190,210,240,0.28)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 21, 2.6, 4.2); g.stroke(); } ell(0, 0, 29, 29)(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.strokeStyle = on ? '#dfeaff' : '#5a6a84'; g.lineWidth = 1.8; g.stroke(); strokes('rgba(255,255,255,0.6)', 2.4, () => g.arc(0, 0, 23, 3.5, 4.6)); }), x, y);
      });
      const x = R.hall.x * T + 12, y = (R.hall.y + 1) * T, br = Math.sin(time * 1.6), open = n >= 6; c.save(); c.translate(x, y - 60); halo(130 + br * 6, open ? '#a9c4ff' : '#5a6a90', open ? 0.55 : 0.25); c.restore();
      const cap = open ? '#a9c4ff' : '#66789c'; for (const [dx, h, r] of [[-46, 24, 11], [44, 30, 13], [-29, 40, 14], [30, 18, 9]]) toadstool(x + dx, y, h, r, window.ART.mix(cap, '#4a5aa0', 0.3), '#dfe6ff', dx * 0.08);
      mass(poly([[x - 13, y], [x - 7, y - 30, x - 9, y - 76], [x + 9, y - 76], [x + 7, y - 30, x + 14, y]]), '#c3cfee', x - 13, y - 76, 27, 76, { lw: 1.8, s: 3.4 }); toadstool(x, y - 66, 8 + br, 38, cap, '#c3cfee', 0); dots('rgba(255,255,255,0.8)', [[x - 16, y - 100, 5, 0.7], [x + 8, y - 108, 6, 0.6], [x + 24, y - 92, 4, 0.8]]);
      if (open) for (let i = 0; i < 6; i++) { const a = time * 0.6 + i * Math.PI / 3; dots(hexA(RAGE[ECHO[RUSH[i]][0]].col, 0.9), [[x + Math.cos(a) * 62, y - 66 + Math.sin(a) * 18, 3]]); }
      if (S.rush) {   // 목도리 걸이
        const px = R.hall.peg * T + 12, py = 20 * T; mass(poly([[px - 3, py], [px - 2.4, py - 44], [px + 2.4, py - 44], [px + 3, py]]), '#8a7a92', px - 3, py - 44, 6, 44, { lw: 1.6, s: 1.3 }); mass(poly([[px - 14, py - 46], [px + 14, py - 46], [px + 13, py - 41], [px - 13, py - 41]]), '#a896b0', px - 14, py - 46, 28, 5, { lw: 1.5, s: 1.2 });
        if (S.scarfOff) mass(poly([[px - 8, py - 45], [px + 1, py - 46], [px + 3, py - 30, px - 1 + br * 2, py - 14], [px - 8 + br * 2, py - 16], [px - 6, py - 30, px - 8, py - 45]]), SCARF[S.rush.grade], px - 9, py - 46, 12, 32, { lw: 1.6, s: 2 });
      }
    }
    // 겹달 골짜기: 켜진 쪽의 빛깔을 화면에 얇게
    function tone() { if (!E.room || !E.room.still) return; const c = E.ctx, k = k01; c.fillStyle = k > 0.5 ? `rgba(84,60,214,${0.2 * k})` : `rgba(255,190,104,${0.09 * (1 - k)})`; c.fillRect(0, 0, VW, VH); }
    function note(str, x, y, size, col, align = 'center') { const c = E.ctx; c.font = `${size}px ${FONT}`; c.textAlign = align; c.lineJoin = 'round'; c.strokeStyle = 'rgba(4,8,14,0.82)'; c.lineWidth = 4; c.strokeText(str, x, y); c.fillStyle = col; c.fillText(str, x, y); }
    function hud(time) {
      const R = E.room, c = E.ctx, S = E.S; if (!R || E.mode !== 'play') return; c.save(); const late = Math.max(0, Math.min(1, (B.t - 2.8) * 2)); c.globalAlpha = late;   // 방 이름이 사라진 뒤에
     
      if (rush) { note(`${rush.i + 1} / 6   ${clock(rush.t)}   ${TXT.hits(rush.hits)}`, VW / 2, 74, 16, UI.bone); for (let i = 0; i < 6; i++) { c.fillStyle = i < rush.i ? UI.gold : i === rush.i ? '#cfe0ff' : 'rgba(236,228,204,0.3)'; c.beginPath(); c.arc(VW / 2 + (i - 2.5) * 14, 88, i === rush.i ? 4.4 : 3, 0, 7); c.fill(); } }
      if (trial) { const best = (S.trials || {})[R.id]; note(TXT.trialT, VW / 2, 70, 15, '#ffe9b4'); if (trial.on || trial.done) note(clock(trial.t), VW / 2, 94, 22, UI.bone); if (best) note(`${TXT.best} ${clock(best)}`, VW / 2, trial.on || trial.done ? 114 : 90, 13, 'rgba(236,228,204,0.75)'); }
      c.globalAlpha = 1;
      const s = R.hall && spotNow(); shown = lerp(shown, s ? 1 : 0, E.rdt * 9);
      if (R.hall) {
        for (const [i, tx] of ORB.entries()) { const x = tx * T + 12 - E.cam.x, d = Math.abs(cx(P) - tx * T - 12); if (d < 60) { const kind = ECHO[RUSH[i]][0]; c.globalAlpha = 1 - d / 60; if (S[FLAG[kind]]) note(RAGE[kind].name, x, (7.4 + (i % 2) * 1.6) * T + 54 - E.cam.y, 14, '#dfe8ff'); c.globalAlpha = 1; } }
        if (s === 'cap') {   // 무엇을 하는 곳인지는 발밑 흙에 두 줄로, 누를 것만 갓 위에 (이름은 방에 들어설 때 뜸)
          const n = beaten(), x = R.hall.x * T + 12 - E.cam.x, y = Math.min(20 * T - E.cam.y + 26, VH - 32), r = S.rush, a = n < 6 ? TXT.rushLock(n) : TXT.rushSub, b = n < 6 ? '' : r ? `${TXT.best}  ${TXT.grade[r.grade]}, ${clock(r.t)}, ${TXT.hits(r.hits)}` : TXT.none; c.globalAlpha = shown;
          c.font = `16px ${FONT}`; const w = Math.max(c.measureText(a).width, c.measureText(b).width); window.UIK.pool(x - w / 2 - 24, y - 20, w + 48, b ? 48 : 30, 0.9); c.textAlign = 'center'; c.fillStyle = UI.bone; c.fillText(a, x, y); if (b) { c.font = `14px ${FONT}`; c.fillStyle = r ? SCARF[r.grade] : 'rgba(236,228,204,0.75)'; c.fillText(b, x, y + 21); }
          if (n >= 6) E.hints([[E.TOUCH ? '↑' : E.lab('up'), TXT.rushGo]], x, R.hall.y * T - 122 - E.cam.y, '#cfdcff');
        }
        else if (s === 'peg') { c.globalAlpha = shown; E.hints([[E.TOUCH ? '↑' : E.lab('up'), S.scarfOff ? TXT.scarfOn : TXT.scarfOff]], R.hall.peg * T + 12 - E.cam.x, 20 * T - 72 - E.cam.y, SCARF[S.rush.grade]); }
      }
      c.restore();
    }
    function lights(L) {
      const R = E.room, ice = frozen(); if (B.room !== R) return;
      for (const e of E.enemies) if (e.type === 'lamp' && e.st !== 'stone') L.push({ x: cx(e), y: cy(e), r: 96, i: 0.6, c: '#ffd98a' }); else if (e.type === 'stove') L.push({ x: cx(e) + e.dir * (e.st === 'blow' ? 60 : 10), y: cy(e), r: e.st === 'blow' ? 150 : 74, i: 0.6, c: '#ff9a4a' });
      if (B.stars.length) for (const s of starList()) if (seen(s.x, s.x)) L.push({ x: s.x, y: s.y, r: 78, i: 0.6 * Math.max(0, s.k), c: ice ? MOON : SUN });
      for (const l of B.levers) if (!l.on) L.push({ x: l.x * T + 12, y: l.y * T, r: 70, i: 0.6, c: '#ffe28a' });
      for (const l of B.lifts) L.push({ x: l.px + l.w / 2, y: l.py, r: 76, i: 0.45 });
      for (const b of R.bellows || []) L.push({ x: b.x * T + 12, y: b.y * T, r: 70, i: 0.5 });
      for (const f of R.flips || []) if (f.burn && !ice) for (let x = f.x0 * T + 40; x < (f.x1 + 1) * T; x += 110) L.push({ x, y: f.y0 * T, r: 90, i: 0.6, c: '#ffd27a' });
      for (const f of R.falls || []) L.push({ x: (f.x0 + f.x1 + 1) / 2 * T, y: Math.max(f.y0 * T, Math.min((f.y1 + 1) * T, cy(P))), r: 120, i: 0.4, c: '#cfe0ff' });
      if (R.hall) { ORB.forEach((tx, i) => { if (E.S[FLAG[ECHO[RUSH[i]][0]]]) L.push({ x: tx * T + 12, y: 9 * T, r: 110, i: 0.7, c: RAGE[ECHO[RUSH[i]][0]].col }); }); L.push({ x: R.hall.x * T, y: (R.hall.y - 2) * T, r: 220, i: 0.85, c: '#b4ccff' }); }
    }
    // 두 열쇠의 문·물레·불숨·거울 그림자·달 웅덩이 (src/roads-b.js)
    E.pull = pull; const RB = WD.attachRoads(E);
    return { ...Object.fromEntries(Object.entries({ prep, build, update, back, front, hud, lights }).map(([k, f]) => [k, (...a) => { f(...a); RB[k](...a); }])), flip, swing: box => { const a = swing(box); return RB.swing(box) || a; }, roads: RB, clink, grip, wake, use, crystal, twin, scarf, sky, tone, emblem: id => EMBLEM[id](), still: frozen, soft: () => !!trial, foe: (e, dt, dx, dy, dist) => FOE[e.type](e, dt, dx, dy, dist),
      startRush, starList, footholds, RUSH, gradeOf, stamps, get B() { return B; }, get rush() { return rush; }, get trial() { return trial; } };
  };
})();
