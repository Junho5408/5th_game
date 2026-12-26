// 1스테이지에 이어지는 방 (갈래길·지름길·비밀)
//
//   메아리 뿌리굴 echo1~8   늪 어귀 ↔ 갈라진 수직 통로 바닥 ↔ 무너진 갱도를 잇는 선택 지역. 울림버섯을 울려 잠든 발판을 깨우며 다님
//   바람 뒷길     sky5·6    바람 계단 위 → 왕좌 앞뜰. 문은 왕좌 쪽에서만 열림
//   곳간 cave2, 다락 fen5   골짜기 바닥 ↔ 균사 동굴 ↔ 뿌리굴, 늪 ↔ 사당을 잇는 짧은 길
//   nook·mine5·grotto2      달그림자·별 덩굴·갓 활공으로만 닿는 방 (1스테이지에서는 자국만 보임)
//
// 이 파일에서 쓰는 칸 자료(그리기·움직임은 game.js의 '울림버섯' 묶음)
//   r.bells {x, y, r, g, hang, c}   r.echoes {x0, x1, y0, y1}   r.hold(초)   r.humGates {x0, y0, x1, y1, g}   r.fakes {x0, y0, x1, y1, side}
//   r.choir {x, y, hold, g}         r.later {x, y, k, to, got} 지도의 '아직 못 여는 곳'                         링크의 secret: 찾기 전에는 지도에 안 나옴
//   링크의 burst: 아래에서 올라오면 저쪽 방 바닥의 금 간 돌(X)이 뚫림
//   엔티티 n 잠귀쟁이, x·z 문양 B·C, k 매듭 고리(문양 칸 +1)
(function () {
  const W = window.WORLD, R = W.rooms;
  function room(id, name, w, h, theme, at, o = {}) {
    const r = Object.assign(W.makeRoom(id, name, w, h).border(), { stage: 1, theme }, o);
    R[id] = r; W.mapLayout[id] = { x: at[0], y: at[1], w: at[2], h: at[3] };
    r.plat = (...L) => { for (const [x0, x1, y, ch] of L) r.fill(x0, y, x1, y, ch || '='); return r; };
    r.echo = (...L) => { r.echoes = L.map(([x0, x1, y0, y1]) => ({ x0, x1, y0, y1: y1 ?? y0 })); return r; };
    r.pit = (x0, x1) => r.fill(x0, r.h - 2, x1, r.h - 2, '.').fill(x0, r.h - 1, x1, r.h - 1, '^');
    r.foes = (...L) => { for (const [t, x, y] of L) r.ent(t, x, y); return r; };
    return r;
  }
  const open = (r, side, a, b) => side === 'left' ? r.fill(0, a, 0, b, '.') : side === 'right' ? r.fill(r.w - 1, a, r.w - 1, b, '.') : side === 'up' ? r.fill(a, 0, b, 1, '.') : r.fill(a, r.h - 2, b, r.h - 1, '.');
  const link = (r, side, to, at, o) => { r.links[side] = { to, at, ...o }; };

  // ───────────── 메아리 뿌리굴 ─────────────
  const echo = { track: 'echo', amb: 'fungus' };
  { // 1. 어귀: 울림버섯을 처음 만남. 넓은 가시 구덩이 위로 발판이 깨어남
    const r = room('echo1', '귀 기울인 어귀', 40, 22, 'echo', [6, 7, 4, 2], { ...echo, hold: 6 }).pit(13, 26);
    open(r, 'left', 17, 19); link(r, 'left', 'fen1', 'c'); open(r, 'right', 17, 19); link(r, 'right', 'echo2', 'a');
    r.mark('a', 2, 19).mark('b', 37, 19); r.ent('R', 5, 19);
    r.bells = [{ x: 10, y: 19, r: 15 }, { x: 29, y: 19, r: 15 }];
    r.echo([16, 18, 17], [21, 23, 16], [31, 33, 16], [35, 37, 12]).plat([28, 33, 8]);
    r.foes(['G', 30, 7], ['F', 20, 10], ['n', 35, 19]);
    r.text(8, 14, '울림버섯을 베면 잠든 발판이 깨어난다');
  }
  { // 2. 회랑: 섬에서 섬으로, 울림이 닿는 만큼만. 마지막은 뛰어올라 매달린 버섯을 베어야 이어짐
    const r = room('echo2', '울림 회랑', 64, 22, 'echo', [10, 7, 6, 2], { ...echo, hold: 6 }).pit(14, 53).fill(24, 18, 26, 21, '#').fill(39, 18, 41, 21, '#');
    open(r, 'left', 17, 19); link(r, 'left', 'echo1', 'b'); open(r, 'right', 17, 19); link(r, 'right', 'echo3', 'a'); open(r, 'up', 5, 8); link(r, 'up', 'cave2', 'c');
    r.fill(4, 2, 4, 13, '#').fill(9, 2, 9, 13, '#');
    r.mark('a', 2, 19).mark('b', 61, 19).mark('c', 6, 3);
    r.bells = [{ x: 11, y: 19, r: 16 }, { x: 25, y: 17, r: 11 }, { x: 40, y: 17, r: 7 }, { x: 46, y: 12, r: 8, hang: true }, { x: 56, y: 19, r: 9 }];
    r.echo([5, 6, 16], [7, 8, 12], [5, 6, 8], [7, 8, 4], [16, 17, 17], [20, 21, 16], [29, 30, 16], [33, 34, 14], [36, 37, 16], [43, 45, 17], [48, 49, 16], [51, 52, 17]);
    r.foes(['F', 31, 9], ['J', 20, 11], ['F', 50, 9], ['n', 60, 19]);
  }
  { // 3. 긴 목구멍: 울릴 때마다 위로 다음 계단이 깨어나는 세로 굴. 꼭대기는 수직 통로의 금 간 바닥
    const r = room('echo3', '긴 목구멍', 30, 50, 'echo', [16, 4, 3, 5], { ...echo, hold: 6.5 });
    open(r, 'left', 45, 47); link(r, 'left', 'echo2', 'b'); open(r, 'right', 45, 47); link(r, 'right', 'echo4', 'a'); open(r, 'up', 13, 16); link(r, 'up', 'shaft', 'e', { burst: true });
    r.mark('a', 2, 47).mark('b', 27, 47).mark('t', 19, 3);
    r.fill(1, 36, 8, 37, '#').fill(21, 24, 28, 25, '#').fill(1, 12, 8, 13, '#');
    r.bells = [{ x: 15, y: 47, r: 12 }, { x: 3, y: 35, r: 17 }, { x: 26, y: 23, r: 17 }, { x: 3, y: 11, r: 14 }];
    r.echo([18, 20, 44], [12, 14, 40], [11, 13, 32], [17, 19, 28], [16, 18, 20], [10, 12, 16], [10, 12, 8], [14, 17, 4]);
    r.foes(['F', 15, 34], ['n', 22, 47], ['n', 23, 23], ['S', 7, 11], ['F', 15, 14], ['C', 6, 47]);
  }
  { // 4. 고요한 호수: 섬마다 잠귀쟁이가 잠. 가운데 버섯을 울리면 보물 길이 열리지만 모두 깨어남
    const r = room('echo4', '고요한 호수', 48, 22, 'echo', [19, 7, 5, 2], { ...echo, hold: 7 });
    r.fill(1, 17, 7, 19, '#').fill(8, 17, 39, 19, 'w').fill(40, 17, 46, 19, '#').fill(0, 17, 0, 19, '#').fill(47, 17, 47, 19, '#');
    for (const [a, b] of [[14, 17], [23, 26], [32, 35]]) r.fill(a, 16, b, 19, '#');
    open(r, 'left', 14, 16); link(r, 'left', 'echo3', 'b'); open(r, 'right', 14, 16); link(r, 'right', 'echo5', 'a'); r.fill(42, 17, 44, 21, '.'); link(r, 'down', 'echo7', 'a');
    r.mark('a', 2, 16).mark('b', 45, 16).mark('d', 40, 16);
    r.bells = [{ x: 24, y: 15, r: 13 }]; r.echo([19, 20, 13], [28, 30, 10]).plat([22, 26, 6], [9, 11, 13], [13, 15, 10], [10, 12, 7]);
    r.fill(1, 7, 7, 7, '#').fill(7, 2, 7, 6, 'b');   // 마른 뿌리 너머 작은 다락
    r.foes(['G', 24, 5], ['G', 3, 6], ['n', 15, 15], ['n', 33, 15], ['E', 11, 18], ['E', 29, 18], ['J', 37, 11], ['F', 18, 5]);
  }
  { // 5. 잠귀 굴: 매복. 구르다 벽에 부딪힌 순간이 틈
    const r = room('echo5', '잠귀 굴', 40, 22, 'echo', [24, 7, 4, 2], echo);
    open(r, 'left', 17, 19); link(r, 'left', 'echo4', 'b'); open(r, 'right', 17, 19); link(r, 'right', 'echo6', 'a');
    r.mark('a', 2, 19).mark('b', 37, 19).plat([5, 10, 16], [29, 34, 16], [15, 24, 13]);
    r.ambush = { x: 7, waves: [[['n', 14, 19], ['n', 30, 19]], [['F', 12, 9], ['F', 28, 9], ['n', 33, 19]], [['n', 30, 19, true], ['S', 20, 12]]] };
  }
  { // 6. 솟는 소리: 울리면 벽이 솟음. 두 벽 사이를 차고 올라 광산으로 (이끼 발톱)
    const r = room('echo6', '솟는 소리', 30, 34, 'echo', [28, 6, 3, 3], { ...echo, hold: 8 });
    open(r, 'left', 29, 31); link(r, 'left', 'echo5', 'b'); open(r, 'up', 19, 22); link(r, 'up', 'mine2', 'u', { burst: true });
    r.mark('a', 2, 31).mark('t', 20, 3);
    r.fill(16, 18, 28, 19, '#'); r.plat([18, 23, 7], [19, 22, 4]);
    r.bells = [{ x: 7, y: 31, r: 14 }, { x: 25, y: 17, r: 13 }];
    r.echo([10, 10, 13, 28], [14, 14, 19, 26], [12, 12, 3, 14], [16, 16, 8, 12]);
    r.foes(['Y', 20, 31], ['n', 25, 31], ['L', 24, 20], ['F', 6, 14]);
  }
  { // 7. 울림 심장: 세 버섯을 이어 울리면 뿌리 심장이 깨어나 실뿌리 길이 열림
    const r = room('echo7', '울림 심장', 48, 22, 'echo', [19, 9, 5, 2], { ...echo, hold: 7 }).pit(14, 29);
    open(r, 'up', 39, 42); link(r, 'up', 'echo4', 'd'); r.fill(1, 9, 3, 19, '#').fill(0, 17, 3, 19, '.'); link(r, 'left', 'echo8', 'a', { secret: true });
    r.fakes = [{ x0: 0, y0: 17, x1: 3, y1: 19 }]; r.mark('a', 38, 5).mark('l', 6, 19); r.ent('R', 43, 19);
    r.plat([36, 41, 16], [32, 36, 12], [37, 41, 8], [39, 42, 4]);
    r.bells = [{ x: 32, y: 19, r: 20, c: true }, { x: 9, y: 19, r: 22, c: true }, { x: 14, y: 7, r: 20, c: true }];
    r.choir = { x: 22, y: 8, hold: 9, g: 'heart' };
    r.echo([26, 28, 17], [21, 23, 15], [16, 18, 17], [4, 6, 16], [7, 9, 12]).plat([11, 16, 8]);
    r.fill(1, 6, 6, 6, '#').fill(6, 2, 6, 5, '.'); r.humGates = [{ x0: 6, y0: 2, x1: 6, y1: 5, g: 'heart' }]; r.ent('x', 3, 5);   // 문양은 심장이 깨어나야 열리는 다락에
    r.foes(['J', 21, 13], ['C', 35, 19]);
  }
  { // 8. 소리 없는 방 (숨은 방): 잠든 굴쥐들 사이를 칼을 쓰지 않고 지나가야 하는 방. 그릇에 닿으려면 한 번은 울려야 함
    const r = room('echo8', '소리 없는 방', 40, 22, 'echo', [15, 9, 4, 2], { ...echo, hold: 6 });
    open(r, 'right', 17, 19); link(r, 'right', 'echo7', 'l'); r.mark('a', 37, 19);
    r.fill(12, 2, 35, 10, '#'); r.plat([2, 5, 12]);
    r.bells = [{ x: 9, y: 19, r: 9 }, { x: 22, y: 14, r: 9, hang: true }]; r.echo([7, 9, 16]);
    r.foes(['H', 3, 11], ['n', 31, 19], ['n', 26, 19], ['n', 21, 19], ['n', 16, 19], ['n', 5, 19]);
  }

  // ───────────── 갈래길 ─────────────
  { // 뿌리 등불 곳간: 골짜기 바닥에서 떨어져 들어옴. 화로 셋을 이어 켜면 균사 동굴로 가는 문이 열림
    const r = room('cave2', '뿌리 등불 곳간', 48, 22, 'fungus', [9, 4, 5, 2]);
    open(r, 'left', 17, 19); link(r, 'left', 'cave', 'c'); open(r, 'up', 30, 33); link(r, 'up', 'chasm', 'd', { burst: true }); open(r, 'down', 40, 43); link(r, 'down', 'echo2', 'c');
    r.mark('a', 2, 19).mark('b', 27, 4).mark('c', 45, 19);
    r.fill(11, 2, 12, 16, '#').fill(12, 17, 12, 19, 'q'); r.gates = [{ x0: 12, y0: 17, x1: 12, y1: 19, g: 1 }]; r.braz = [{ x: 17, y: 19, g: 1, hold: 6 }, { x: 25, y: 15, g: 1, hold: 6 }, { x: 35, y: 11, g: 1, hold: 6 }];
    r.plat([23, 28, 16], [31, 36, 12], [25, 29, 8], [30, 33, 4]).foes(['G', 5, 19], ['G', 8, 19], ['L', 19, 2], ['S', 30, 19], ['Y', 36, 19], ['C', 21, 19]);
  }
  { // 물안개 다락: 늪 위에 고인 물안개. 사당 쪽 문은 이쪽에서만 깨움
    const r = room('fen5', '물안개 다락', 48, 22, 'fen', [-3, 5, 5, 2]);
    open(r, 'right', 17, 19); link(r, 'right', 'shrine', 'l'); open(r, 'down', 31, 34); link(r, 'down', 'fen2', 'u');
    r.mark('a', 29, 19).mark('b', 45, 19);
    r.fill(13, 16, 27, 19, '#').fill(1, 17, 12, 19, 'w').fill(41, 2, 41, 16, '#');
    r.bells = [{ x: 37, y: 19, r: 12, g: 1 }]; r.humGates = [{ x0: 41, y0: 17, x1: 41, y1: 19, g: 1 }];
    r.flips = [{ x0: 17, x1: 20, y0: 12, y1: 12, s: 1 }, { x0: 11, x1: 14, y0: 9, y1: 9, s: 1 }]; r.plat([3, 7, 7]);
    r.foes(['G', 5, 6], ['G', 3, 19], ['E', 8, 18], ['J', 9, 11], ['J', 24, 9], ['Y', 18, 15], ['Y', 25, 15], ['J', 36, 10]);
  }
  { // 실구름 골짜기: 밟으면 흩어지는 구름을 디디고, 번갈아 부는 바람을 비껴 오름
    const r = room('sky5', '실구름 골짜기', 40, 44, 'sky', [6, -4, 4, 4]);
    open(r, 'down', 33, 36); link(r, 'down', 'sky1', 'u'); open(r, 'right', 5, 7); link(r, 'right', 'sky6', 'a');
    r.mark('a', 30, 41).mark('b', 36, 7);
    r.fill(34, 8, 39, 9, '#').fill(9, 8, 19, 9, '#');
    r.plat([25, 29, 38, '~'], [19, 22, 35, '~'], [10, 16, 32], [18, 21, 29, '~'], [24, 27, 26, '~'], [30, 36, 23], [24, 26, 20, '~'], [17, 20, 18, '~'], [8, 13, 16], [23, 25, 8, '~'], [28, 31, 8, '~']);
    r.wind = [{ x0: 17, y0: 21, x1: 29, y1: 30, fx: 150, flip: 2.4 }, { x0: 4, y0: 4, x1: 6, y1: 16, fy: -380 }];
    r.fill(1, 31, 6, 41, '#').fill(1, 39, 6, 41, '.'); r.fakes = [{ x0: 1, y0: 39, x1: 6, y1: 41 }];   // 구석의 속 빈 벽
    r.foes(['G', 2, 41], ['Q', 14, 27], ['V', 27, 16], ['Z', 33, 22], ['Q', 33, 31], ['V', 14, 4], ['Z', 15, 7], ['Y', 18, 41]);
  }
  { // 옥좌 뒷길: 왕좌 앞뜰에서 문을 깨우면 바람 고원까지 곧장
    const r = room('sky6', '옥좌 뒷길', 30, 22, 'royal', [10, -4, 3, 2]);
    open(r, 'left', 17, 19); link(r, 'left', 'sky5', 'b'); open(r, 'right', 17, 19); link(r, 'right', 'sanctum', 'l');
    r.mark('a', 2, 19).mark('b', 27, 19).fill(8, 2, 9, 16, '#').fill(8, 17, 8, 19, '.').fill(9, 17, 9, 19, '.');
    r.bells = [{ x: 14, y: 19, r: 9, g: 1 }]; r.humGates = [{ x0: 9, y0: 17, x1: 9, y1: 19, g: 1 }];
    r.plat([18, 22, 16], [12, 15, 12], [17, 21, 8]).foes(['G', 19, 7], ['K', 21, 19], ['F', 24, 10], ['F', 13, 6]);
  }

  // ───────────── 나중에 얻는 기술로만 닿는 방 ─────────────
  { // 달 없는 둥지: 빛과 그림자 발판만으로 이루어진 비밀 방 (숲 입구의 흐린 발판을 밟고 올라옴)
    const r = room('nook', '달 없는 둥지', 40, 22, 'nest', [4, 1, 2, 1], { track: 'crystal', amb: 'frost' }).pit(10, 33);
    open(r, 'down', 2, 5); link(r, 'down', 'start', 'u'); r.mark('a', 8, 19); r.fill(34, 10, 38, 21, '#');
    const F = (x0, x1, y0, s, y1 = y0) => ({ x0, x1, y0, y1, s });
    r.flips = [F(12, 14, 17, 0), F(17, 19, 15, 1), F(22, 24, 13, 0), F(20, 20, 2, 0, 10), F(27, 29, 12, 1), F(25, 25, 2, 1, 9), F(32, 32, 2, 0, 19)];
    r.ent('z', 36, 9);
  }
  { // 별이 떨어진 갱: 별 고리에서 고리로. 벽은 가시라 붙을 수 없음
    const r = room('mine5', '별이 떨어진 갱', 40, 44, 'crystal', [29, 0, 4, 4]);
    open(r, 'down', 30, 33); link(r, 'down', 'mine3', 'u'); r.mark('a', 26, 41); r.fill(1, 6, 1, 35, '^').fill(38, 6, 38, 35, '^');
    r.hooks = [{ x: 24, y: 34 }, { x: 15, y: 29 }, { x: 23, y: 21 }, { x: 30, y: 14 }, { x: 23, y: 8 }];
    r.plat([7, 12, 27], [28, 34, 19]).fill(10, 8, 20, 9, '#').foes(['*', 12, 7], ['K', 14, 41], ['L', 26, 2], ['Y', 31, 18], ['n', 8, 26]);
  }
  { // 이끼 온실: 유리 지붕 아래 갇힌 열기. 갓을 펴고 세 기둥을 갈아탐
    const r = room('grotto2', '이끼 온실', 40, 44, 'grove', [17, -2, 4, 4]);
    open(r, 'down', 22, 25); link(r, 'down', 'grotto', 'u'); r.mark('a', 19, 41); r.fill(1, 5, 1, 34, '^').fill(38, 5, 38, 34, '^');
    r.wind = [{ x0: 22, y0: 26, x1: 25, y1: 43, fy: -280, glide: true }, { x0: 4, y0: 13, x1: 7, y1: 30, fy: -280, glide: true }, { x0: 31, y0: 5, x1: 34, y1: 22, fy: -280, glide: true }];
    r.plat([11, 18, 28], [25, 29, 18]).fill(10, 15, 16, 16, '#').fill(14, 8, 26, 9, '#');
    r.foes(['o', 17, 7], ['G', 12, 14], ['S', 14, 27], ['S', 14, 14], ['F', 20, 22], ['S', 24, 7], ['F', 33, 26], ['C', 10, 41], ['C', 32, 41]);
  }

  // ───────────── 원래 있던 방에 낸 길과 자국 (바닥과 원래 길은 그대로) ─────────────
  const flip = (x0, x1, y) => ({ x0, x1, y0: y, y1: y, s: 1 });
  // 숲 입구: 시작하자마자 보이는 흐린 그림자 발판이 천장 구멍으로 이어짐
  { const r = R.start; r.flips = [flip(33, 35, 7), flip(28, 30, 4)]; open(r, 'up', 28, 31); link(r, 'up', 'nook', 'a'); r.mark('u', 30, 9); r.later = [{ x: 31, y: 5, k: 'shade', to: 'nook' }]; }
  { const r = R.hall; r.flips = [flip(12, 15, 9), flip(5, 8, 6)]; r.ent('G', 6, 5); r.later = [{ x: 7, y: 7, k: 'shade', got: 'hall:6,5' }, { x: 45, y: 17, k: 'dash', need: 'dash', to: 'shaft' }]; }
  // 균사 동굴의 비밀 칸 너머, 사당 왼쪽 벽
  { const r = R.cave; r.fill(39, 17, 39, 19, 'b'); link(r, 'right', 'cave2', 'a'); r.mark('c', 37, 19); r.ent('Y', 13, 19); }
  { const r = R.shrine; open(r, 'left', 17, 19); link(r, 'left', 'fen5', 'b'); r.mark('l', 2, 19); }
  // 골짜기: 가운데 섬의 금 간 바닥, 고리 너머 결정
  { const r = R.chasm; r.fill(26, 20, 27, 21, 'X'); link(r, 'down', 'cave2', 'b'); r.mark('d', 29, 19); r.hooks = [{ x: 13, y: 11 }, { x: 8, y: 5 }]; r.fill(2, 6, 5, 6, '='); r.ent('G', 3, 5); r.later = [{ x: 8, y: 6, k: 'vine', got: 'chasm:3,5' }]; r.ent('F', 25, 7); }
  // 수직 통로: 바닥의 금 간 돌 아래가 뿌리굴, 벽 속 마른 뿌리 칸
  { const r = R.shaft; r.fill(11, 58, 12, 59, 'X'); link(r, 'down', 'echo3', 't'); r.mark('e', 8, 57); r.fill(3, 22, 7, 24, '.').fill(8, 22, 8, 24, 'b'); r.ent('G', 4, 24); r.ent('F', 12, 10); r.ent('C', 17, 57); }
  // 이끼 정원: 꽃 옆에서 솟는 열기
  { const r = R.grotto; r.wind = [{ x0: 22, y0: 0, x1: 25, y1: 19, fy: -280, glide: true }]; open(r, 'up', 22, 25); link(r, 'up', 'grotto2', 'a'); r.mark('u', 20, 15); r.later = [{ x: 23, y: 3, k: 'glide', to: 'grotto2' }]; r.ent('F', 12, 9); }
  { const r = R.sanctum; open(r, 'left', 17, 19); link(r, 'left', 'sky6', 'b'); r.mark('l', 2, 19); r.ent('C', 30, 16); r.ent('F', 14, 5); }
  // 광산: 갱도 바닥의 금 간 돌, 벽 속 칸 / 수정 동굴 천장의 별 고리
  { const r = R.mine2; r.fill(32, 42, 33, 43, 'X'); link(r, 'down', 'echo6', 't'); r.mark('u', 29, 41); r.fill(1, 22, 8, 22, '#').fill(1, 26, 8, 26, '#').fill(8, 23, 8, 25, 'b'); r.ent('G', 3, 25); r.ent('C', 20, 41); }
  { const r = R.mine3; r.hooks = [{ x: 31, y: 10 }, { x: 34, y: 1 }]; open(r, 'up', 33, 36); link(r, 'up', 'mine5', 'a'); r.mark('u', 30, 4); r.later = [{ x: 34, y: 3, k: 'vine', to: 'mine5' }]; r.ent('L', 20, 2); }
  // 바람 고원: 계단 위 천장 구멍, 들판의 뜨거운 바람 주머니
  { const r = R.sky1; r.fill(28, 8, 31, 8, '=').fill(33, 5, 36, 5, '='); open(r, 'up', 34, 37); link(r, 'up', 'sky5', 'a'); r.mark('u', 29, 7); }
  { const r = R.sky2; r.fill(55, 2, 55, 8, '#').fill(61, 2, 61, 8, '#').fill(56, 5, 60, 5, '='); r.wind.push({ x0: 56, y0: 2, x1: 60, y1: 19, fy: -280, glide: true }); r.ent('G', 58, 4); r.later = [{ x: 58, y: 8, k: 'glide', got: 'sky2:58,4' }]; r.ent('Q', 10, 9); }
  R.sky3.ent('Q', 12, 40); R.sky4.ent('Q', 31, 15);
  // 늪: 물가 너머 뿌리굴 어귀, 천장의 다락, 그림자 발판
  { const r = R.fen1; r.fill(26, 26, 28, 27, '#'); open(r, 'right', 23, 25); link(r, 'right', 'echo1', 'a'); r.mark('c', 27, 25); }
  { const r = R.fen2; r.fill(38, 8, 42, 8, '=').fill(34, 4, 37, 4, '='); open(r, 'up', 36, 39); link(r, 'up', 'fen5', 'a'); r.mark('u', 40, 7); r.ent('J', 16, 9); }
  { const r = R.fen3; r.flips = [flip(24, 26, 15), flip(19, 21, 11)]; r.fill(24, 8, 28, 9, '#'); r.ent('G', 27, 7); r.later = [{ x: 24, y: 12, k: 'shade', got: 'fen3:27,7' }]; }

  // ───────────── 문양 ─────────────
  W.sigils.B = { name: '울림 뒤꿈치', cost: 1, desc: '높은 데서 내려앉으면 울림이 번져 잠든 발판을 깨운다' };
  W.sigils.C = { name: '그림자 걸음', cost: 2, desc: '달그림자를 쓰면 앞으로 미끄러진다. 공중에서도 된다' };
})();
