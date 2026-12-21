// 포자의 숲 — 월드 데이터
// 방은 빌더 함수로 만든다 (아스키 아트 대신 좌표로 찍어서 줄 길이 실수를 막음).
//
// 타일 문자
//   '#' 벽/바닥        '.' 빈 공간       '=' 한 방향 발판(아래에서 통과)
//   '~' 무너지는 발판(밟으면 잠시 뒤 무너지고 다시 생김)
//   '^' 가시(피해 + 마지막 안전 지점으로 복귀)
//   'X' 부서지는 벽(공격 3번)
// 엔티티 (타일 위에 따로 저장)
//   R 휴식처, C 기어다니는 벌레, F 날벌레, S 포자 뱉는 꽃, O 튕김 버섯(아래 공격으로 튕김)
//   K 방패 딱정벌레(앞쪽 공격 막음), Y 뜀벼룩, L 천장 거미(아래로 떨어짐)
//   D 대시 능력, W 벽 타기 능력, U 이단 점프 능력, H 생명 그릇(+1 최대 체력)
//   Q 바람개비 씨앗(바람에 떠다님), Z 솔방울 투척꾼(가시 세 갈래), V 바람새(맴돌다 급강하)
//   1~6 문양, G 결정 더미(+60), B 보스, M 중간 보스, N 종지기 올빼미(종탑 보스)
// 바람 구역 (r.wind): 타일 사각형 안에서 몸을 밀어냄
//   fy < 0 : 위로 부는 바람(그 속도까지 떠오름)   fx : 옆으로 미는 바람(px/s)
//   flip   : 몇 초마다 옆바람 방향이 뒤집힘          on/off : 몇 초 불고 몇 초 쉬는 바람
//   a~h 입장 위치 표식
(function () {
  const T = 24; // 타일 크기(px)

  function makeRoom(id, name, w, h) {
    const grid = [];
    for (let y = 0; y < h; y++) grid.push(new Array(w).fill('.'));
    const r = { id, name, w, h, grid, ents: [], marks: {}, links: {}, texts: [] };
    r.fill = (x0, y0, x1, y1, ch) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = ch;
      return r;
    };
    r.border = () => {
      r.fill(0, 0, w - 1, 1, '#');
      r.fill(0, h - 2, w - 1, h - 1, '#');
      r.fill(0, 0, 0, h - 1, '#');
      r.fill(w - 1, 0, w - 1, h - 1, '#');
      return r;
    };
    r.ent = (type, x, y) => { r.ents.push({ type, x, y }); return r; };
    r.mark = (k, x, y) => { r.marks[k] = { x, y }; return r; };
    r.text = (x, y, str) => { r.texts.push({ x, y, str }); return r; };
    return r;
  }

  const rooms = {};

  // 1. 숲 입구 — 시작 지점
  {
    const r = makeRoom('start', '숲 입구', 40, 22).border();
    r.fill(39, 17, 39, 19, '.');                 // 오른쪽 출구
    r.fill(10, 16, 15, 16, '=');
    r.fill(19, 13, 24, 13, '=');
    r.fill(28, 10, 32, 10, '=');
    r.fill(17, 6, 21, 6, '=');                   // 이단 점프로만 닿는 높은 발판
    r.ent('H', 19, 5);
    r.ent('R', 6, 19);
    r.mark('a', 37, 19);
    r.text(6, 14, '← → 이동   Z 점프');
    r.text(20, 8, 'X 공격   ↑/↓ + X 위·아래 공격');
    r.text(6, 11, '휴식처에서 ↑ : 쉬기 · 저장');
    r.links.right = { to: 'hall', at: 'a' };
    rooms.start = r;
  }

  // 2. 갈림길 — 오른쪽은 깊은 골짜기, 아래는 동굴
  {
    const r = makeRoom('hall', '갈림길', 48, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(47, 17, 47, 19, '.');
    r.fill(22, 20, 25, 21, '.');                 // 아래로 떨어지는 구멍
    r.fill(8, 16, 13, 16, '=');
    r.fill(34, 16, 39, 16, '=');
    r.fill(20, 12, 27, 12, '=');
    r.ent('C', 14, 19).ent('C', 33, 19).ent('F', 24, 6);
    r.fill(40, 2, 40, 14, '#');                  // 굴뚝 벽 → 벽 타기로 바람 고원까지
    r.fill(41, 0, 46, 1, '.');
    r.mark('a', 2, 19).mark('b', 45, 19).mark('c', 28, 19).mark('d', 43, 3);
    r.text(18, 6, '↓ 아래에서 바람 소리가 들린다');
    r.text(30, 10, '위에서 바람이 내려온다 →');
    r.links.left = { to: 'start', at: 'a' };
    r.links.right = { to: 'chasm', at: 'a' };
    r.links.down = { to: 'cave', at: 'a' };
    r.links.up = { to: 'sky1', at: 'a' };
    rooms.hall = r;
  }

  // 3. 균사 동굴 — 비밀 벽 뒤에 문양 1
  {
    const r = makeRoom('cave', '균사 동굴', 40, 22).border();
    r.fill(18, 0, 21, 1, '.');                   // 위쪽 구멍(갈림길로)
    r.fill(0, 17, 0, 19, '.');                   // 왼쪽 출구(사당으로)
    r.fill(27, 17, 38, 17, '#');                 // 비밀 방 천장
    r.fill(27, 18, 27, 19, 'X');                 // 부서지는 벽
    r.ent('1', 36, 19);
    r.fill(30, 14, 35, 14, '=');                 // 계단식 발판(위로 복귀)
    r.fill(23, 11, 28, 11, '=');
    r.fill(17, 8, 22, 8, '=');
    r.fill(17, 5, 22, 5, '=');
    r.ent('C', 8, 19).ent('C', 20, 19).ent('F', 9, 9);
    r.mark('a', 19, 3).mark('b', 2, 19);
    r.links.up = { to: 'hall', at: 'c' };
    r.links.left = { to: 'shrine', at: 'a' };
    rooms.cave = r;
  }

  // 4. 바람 사당 — 대시 획득 + 휴식처
  {
    const r = makeRoom('shrine', '바람 사당', 32, 22).border();
    r.fill(31, 17, 31, 19, '.');
    r.fill(5, 18, 9, 19, '#');                   // 제단
    r.ent('D', 7, 17);
    r.ent('R', 22, 19);
    r.fill(12, 16, 17, 16, '=');
    r.ent('F', 14, 9).ent('C', 15, 19);
    r.mark('a', 29, 19);
    r.links.right = { to: 'cave', at: 'b' };
    rooms.shrine = r;
  }

  // 5. 깊은 골짜기 — 대시가 있어야 건널 수 있는 가시 구덩이 두 개
  {
    const r = makeRoom('chasm', '깊은 골짜기', 64, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(63, 17, 63, 19, '.');
    r.fill(15, 20, 23, 20, '.').fill(15, 21, 23, 21, '^');   // 구덩이 1 (9칸)
    r.fill(32, 20, 40, 20, '.').fill(32, 21, 40, 21, '^');   // 구덩이 2 (9칸)
    r.ent('O', 27, 16).ent('O', 30, 13);                     // 튕김 버섯 → 문양 2
    r.fill(32, 10, 37, 10, '=');
    r.ent('2', 35, 9);
    r.ent('F', 50, 8).ent('C', 55, 19).ent('S', 59, 19);
    r.ent('R', 50, 19);                          // 종탑 가는 길 휴식처 (다시 도전하기 쉽게)
    // 천장 구멍 → 울림 종탑 (발판 간격 5칸: 이단 점프가 있어야 오를 수 있음)
    r.fill(45, 0, 47, 1, '.');
    r.fill(44, 15, 48, 15, '=').fill(44, 10, 48, 10, '=').fill(44, 5, 48, 5, '=');
    r.mark('a', 2, 19).mark('b', 61, 19).mark('c', 46, 4);
    r.text(41, 13, '높은 곳에서 종소리가…');
    r.text(4, 14, 'C 대시');
    r.text(24, 6, '버섯 위에서 ↓ + X 로 튕겨 오르기');
    r.links.left = { to: 'hall', at: 'b' };
    r.links.right = { to: 'shaft', at: 'a' };
    r.links.up = { to: 'belfry', at: 'a' };
    rooms.chasm = r;
  }

  // 6. 수직 통로 — 벽 타기 능력이 있어야 올라갈 수 있음
  {
    const r = makeRoom('shaft', '수직 통로', 24, 60).border();
    r.fill(0, 55, 0, 57, '.');                   // 왼쪽(골짜기)
    r.fill(23, 55, 23, 57, '.');                 // 오른쪽(동굴 정원)
    r.fill(9, 0, 14, 1, '.');                    // 꼭대기 출구
    r.fill(1, 2, 8, 39, '#').fill(15, 2, 22, 39, '#');   // 통로 벽(폭 6칸)
    r.fill(3, 55, 7, 55, '=');
    r.fill(9, 52, 13, 52, '=');
    r.fill(15, 49, 19, 49, '=');
    r.fill(9, 46, 13, 46, '=');
    r.fill(10, 43, 13, 43, '=');
    r.fill(9, 26, 9, 27, '^');                   // 통로 중간 가시(왼벽)
    r.fill(14, 14, 14, 15, '^');                 // 통로 위쪽 가시(오른벽)
    r.fill(11, 30, 12, 30, '=').fill(11, 18, 12, 18, '=');   // 통로 중간 쉼터
    r.ent('F', 11, 33);
    r.mark('a', 2, 57).mark('b', 21, 57).mark('c', 11, 4);
    r.text(2, 51, '너무 높다…');
    r.links.left = { to: 'chasm', at: 'b' };
    r.links.right = { to: 'grotto', at: 'a' };
    r.links.up = { to: 'sanctum', at: 'a' };
    rooms.shaft = r;
  }

  // 7. 이끼 정원 — 벽 타기 획득 + 휴식처 + 문양 3
  {
    const r = makeRoom('grotto', '이끼 정원', 40, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(39, 17, 39, 19, '.');                 // 오른쪽 → 울림 광맥
    r.ent('R', 7, 19);
    r.fill(28, 18, 32, 19, '#');
    r.ent('W', 30, 17);
    r.fill(33, 6, 38, 6, '=');
    r.ent('3', 36, 5);
    r.fill(14, 16, 19, 16, '=');
    r.ent('S', 17, 15).ent('S', 24, 19).ent('C', 12, 19);
    r.mark('a', 2, 19).mark('b', 37, 19);
    r.text(30, 13, '벽에 붙어서 Z');
    r.links.left = { to: 'shaft', at: 'b' };
    r.links.right = { to: 'mine1', at: 'a' };
    rooms.grotto = r;
  }

  // 8. 왕좌 앞뜰 — 휴식처 + 생명 그릇
  {
    const r = makeRoom('sanctum', '왕좌 앞뜰', 40, 22).border();
    r.fill(17, 20, 22, 21, '.');                 // 아래 구멍(수직 통로로)
    r.fill(39, 17, 39, 19, '.');
    r.ent('R', 6, 19);
    r.fill(27, 17, 32, 17, '=');
    r.fill(20, 14, 25, 14, '=');
    r.fill(13, 11, 18, 11, '=');
    r.fill(6, 8, 11, 8, '=');
    r.ent('H', 8, 7);
    r.ent('F', 30, 6);
    r.mark('a', 24, 19).mark('b', 37, 19);
    r.text(27, 6, '이 너머에 균사 군주가 잠들어 있다');
    r.links.down = { to: 'shaft', at: 'c' };
    r.links.right = { to: 'throne', at: 'a' };
    rooms.sanctum = r;
  }

  // 9. 균사 왕좌 — 보스
  {
    const r = makeRoom('throne', '균사 왕좌', 40, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(8, 16, 13, 16, '=');
    r.fill(26, 16, 31, 16, '=');
    r.ent('B', 30, 18);
    r.mark('a', 2, 19);
    r.links.left = { to: 'sanctum', at: 'b' };
    rooms.throne = r;
  }


  // ═════════════ 새 지역: 울림 광맥 ═════════════
  // 10. 광산 입구 — 휴식처, 새 적 소개
  {
    const r = makeRoom('mine1', '광산 입구', 48, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(47, 17, 47, 19, '.');
    r.ent('R', 6, 19);
    r.fill(14, 16, 19, 16, '=');
    r.fill(22, 13, 27, 13, '=');
    r.fill(33, 2, 34, 3, '#');                   // 천장 돌출부(거미 둥지)
    r.ent('L', 25, 2).ent('L', 33, 4);
    r.ent('Y', 16, 19).ent('K', 36, 19);
    r.mark('a', 2, 19).mark('b', 45, 19);
    r.text(9, 10, '방패 딱정벌레는 앞을 막는다 — 뒤나 위에서 노려라');
    r.links.left = { to: 'grotto', at: 'b' };
    r.links.right = { to: 'mine2', at: 'a' };
    rooms.mine1 = r;
  }

  // 11. 무너진 갱도 — 세로로 내려가는 방, 무너지는 발판 위 문양 4
  {
    const r = makeRoom('mine2', '무너진 갱도', 40, 44).border();
    r.fill(0, 7, 0, 9, '.');                     // 왼쪽 위 입구
    r.fill(39, 39, 39, 41, '.');                 // 오른쪽 아래 출구
    r.fill(1, 10, 9, 11, '#');                   // 입구 턱
    // 지그재그 발판 (4칸 간격, 겹치게 배치해서 위로도 올라갈 수 있음)
    r.fill(10, 14, 16, 14, '=');
    r.fill(15, 18, 21, 18, '=');
    r.fill(20, 22, 26, 22, '=');
    r.fill(15, 26, 21, 26, '=');
    r.fill(10, 30, 16, 30, '=');
    r.fill(15, 34, 21, 34, '=');
    r.fill(20, 38, 26, 38, '=');
    // 오른쪽 곁가지: 가시 선반 위 무너지는 발판 → 문양 4
    r.fill(28, 31, 38, 31, '#').fill(28, 30, 38, 30, '^');
    r.fill(29, 22, 30, 22, '~');
    r.fill(33, 20, 34, 20, '~');
    r.fill(36, 18, 38, 18, '#');
    r.ent('4', 37, 17);
    r.ent('L', 33, 32).ent('K', 31, 41).ent('Y', 8, 41).ent('F', 30, 10);
    r.mark('a', 2, 9).mark('b', 37, 41);
    r.text(27, 14, '밟으면 무너진다');
    r.links.left = { to: 'mine1', at: 'b' };
    r.links.right = { to: 'mine3', at: 'a' };
    rooms.mine2 = r;
  }

  // 12. 수정 동굴 — 휴식처, 이단 점프로 닿는 결정 더미
  {
    const r = makeRoom('mine3', '수정 동굴', 40, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(39, 17, 39, 19, '.');
    r.ent('R', 5, 19);
    r.fill(16, 14, 21, 14, '=');
    r.fill(24, 7, 28, 7, '=');                   // 이단 점프로만
    r.ent('G', 26, 6);
    r.ent('Y', 22, 19).ent('Y', 30, 19).ent('L', 12, 2);
    r.mark('a', 2, 19).mark('b', 37, 19);
    r.text(24, 4, '반짝이는 무언가가 높은 곳에…');
    r.links.left = { to: 'mine2', at: 'b' };
    r.links.right = { to: 'mine4', at: 'a' };
    rooms.mine3 = r;
  }

  // 13. 수호자의 방 — 중간 보스, 처치하면 이단 점프
  {
    const r = makeRoom('mine4', '광맥 수호자의 방', 40, 22).border();
    r.fill(0, 17, 0, 19, '.');
    r.fill(8, 16, 13, 16, '=');
    r.fill(26, 16, 31, 16, '=');
    r.ent('M', 28, 18);
    r.ent('U', 19, 18);                          // 수호자를 쓰러뜨리면 나타남
    r.mark('a', 2, 19);
    r.links.left = { to: 'mine3', at: 'b' };
    rooms.mine4 = r;
  }

  // 14. 울림 종탑 — 선택 보스 '종지기 올빼미', 처치하면 문양 5
  {
    const r = makeRoom('belfry', '울림 종탑', 40, 22).border();
    r.fill(3, 20, 6, 21, '.');                   // 바닥 구멍(골짜기로)
    r.fill(8, 15, 12, 15, '=').fill(27, 15, 31, 15, '=');
    r.fill(17, 11, 22, 11, '=');
    r.ent('N', 20, 6);                           // 종 들보 위에 앉아 있음
    r.ent('5', 20, 18);                          // 올빼미를 쓰러뜨리면 나타남
    r.mark('a', 8, 19);
    r.gate = [[3, 20], [4, 20], [5, 20], [6, 20]];
    r.links.down = { to: 'chasm', at: 'c' };
    rooms.belfry = r;
  }

  // ───────────── 바람 고원 (갈림길 위, 벽 타기 필요) ─────────────
  // 15. 바람 계단 — 위로 부는 바람을 처음 만나는 곳
  {
    const r = makeRoom('sky1', '바람 계단', 40, 22).border();
    r.fill(30, 20, 35, 21, '.');                 // 바닥 구멍(갈림길 굴뚝으로)
    r.fill(0, 5, 0, 7, '.');                     // 왼쪽 위 출구 → 솜털 들판
    r.fill(1, 8, 19, 9, '#');                    // 위쪽 선반
    r.wind = [{ x0: 22, y0: 3, x1: 25, y1: 19, fy: -380 }];
    r.ent('Q', 10, 5).ent('Q', 12, 15);
    r.mark('a', 28, 19).mark('b', 2, 7);
    r.text(8, 13, '바람 기둥 안에서는 몸이 떠오른다 ↗');
    r.links.down = { to: 'hall', at: 'd' };
    r.links.left = { to: 'sky2', at: 'a' };
    rooms.sky1 = r;
  }

  // 16. 솜털 들판 — 휴식처 + 방향이 바뀌는 옆바람 위의 가시 구덩이
  {
    const r = makeRoom('sky2', '솜털 들판', 64, 22).border();
    r.fill(63, 17, 63, 19, '.');
    r.fill(0, 17, 0, 19, '.');
    r.fill(22, 20, 32, 20, '.').fill(22, 21, 32, 21, '^');   // 가시 구덩이 (11칸)
    r.ent('R', 48, 19);
    r.fill(8, 15, 12, 15, '=').fill(52, 15, 56, 15, '=');
    r.fill(40, 7, 44, 7, '=');
    r.ent('G', 42, 6);
    r.wind = [
      { x0: 18, y0: 10, x1: 36, y1: 19, fx: 190, flip: 2.6 },   // 2.6초마다 방향이 바뀜
      { x0: 37, y0: 2, x1: 38, y1: 19, fy: -360 },
    ];
    r.ent('V', 30, 6).ent('V', 12, 8).ent('Q', 46, 11).ent('Z', 14, 19);
    r.mark('a', 61, 19).mark('b', 2, 19);
    r.text(19, 7, '바람이 등 뒤에서 불 때 건너기');
    r.links.right = { to: 'sky1', at: 'b' };
    r.links.left = { to: 'sky3', at: 'a' };
    rooms.sky2 = r;
  }

  // 17. 상승 기류 협곡 — 바람 기둥을 이어 타고 오르는 높은 방, 꼭대기에 생명 그릇
  {
    const r = makeRoom('sky3', '상승 기류 협곡', 30, 50).border();
    r.fill(29, 45, 29, 47, '.');                 // 오른쪽 아래 → 솜털 들판
    r.fill(0, 5, 0, 7, '.');                     // 왼쪽 위 → 바람개비 언덕
    r.fill(7, 34, 19, 35, '#');                  // 선반 1
    r.fill(1, 47, 6, 47, '^');                   // 왼쪽 바닥 가시
    r.fill(9, 21, 20, 22, '#');                  // 선반 2
    r.fill(28, 12, 28, 18, '^');                 // 오른벽 가시
    r.fill(1, 8, 19, 9, '#');                    // 꼭대기 선반
    r.wind = [
      { x0: 22, y0: 29, x1: 25, y1: 47, fy: -380 },
      { x0: 2, y0: 16, x1: 5, y1: 33, fy: -380 },
      { x0: 21, y0: 4, x1: 24, y1: 20, fy: -400 },
    ];
    r.ent('H', 16, 7);
    r.ent('Z', 12, 20).ent('V', 14, 28).ent('Q', 12, 14);
    r.mark('a', 27, 47).mark('b', 2, 7);
    r.text(8, 43, '바람 기둥을 이어 타고 위로');
    r.links.right = { to: 'sky2', at: 'b' };
    r.links.left = { to: 'sky4', at: 'a' };
    rooms.sky3 = r;
  }

  // 18. 바람개비 언덕 — 숨 쉬듯 불었다 멈추는 바람, 풍차 꼭대기에 문양 6
  {
    const r = makeRoom('sky4', '바람개비 언덕', 40, 22).border();
    r.fill(39, 5, 39, 7, '.');
    r.fill(30, 8, 38, 9, '#');                   // 들어오는 선반
    r.fill(17, 7, 19, 19, '#');                  // 풍차 기둥
    r.ent('6', 18, 6);
    r.wind = [
      { x0: 14, y0: 2, x1: 16, y1: 19, fy: -400, on: 2.2, off: 1.4 },   // 불었다 멈췄다
      { x0: 26, y0: 2, x1: 28, y1: 19, fy: -380 },                      // 돌아가는 길
    ];
    r.ent('Q', 8, 10).ent('Q', 23, 12).ent('V', 6, 5);
    r.mark('a', 37, 7);
    r.text(3, 17, '바람이 숨을 쉰다 — 불 때 올라타기');
    r.links.right = { to: 'sky3', at: 'b' };
    rooms.sky4 = r;
  }

  // 지도 배치 (지도 화면용, 단위: 칸)
  const mapLayout = {
    start: { x: 0, y: 2, w: 4, h: 2 },
    hall: { x: 4, y: 2, w: 5, h: 2 },
    cave: { x: 5, y: 4, w: 4, h: 2 },
    shrine: { x: 2, y: 4, w: 3, h: 2 },
    chasm: { x: 9, y: 2, w: 6, h: 2 },
    belfry: { x: 10, y: 0, w: 4, h: 2 },
    sky1: { x: 6, y: 0, w: 4, h: 2 },
    sky2: { x: 0, y: -1, w: 6, h: 2 },
    sky3: { x: -3, y: -5, w: 3, h: 5 },
    sky4: { x: -7, y: -5, w: 4, h: 2 },
    shaft: { x: 15, y: -2, w: 2, h: 6 },
    grotto: { x: 17, y: 2, w: 4, h: 2 },
    sanctum: { x: 13, y: -4, w: 4, h: 2 },
    throne: { x: 17, y: -4, w: 4, h: 2 },
    mine1: { x: 21, y: 2, w: 5, h: 2 },
    mine2: { x: 26, y: 2, w: 3, h: 4 },
    mine3: { x: 29, y: 4, w: 4, h: 2 },
    mine4: { x: 33, y: 4, w: 4, h: 2 },
  };

  // 문양(장착 강화) — 슬롯 3칸
  const sigils = {
    '1': { name: '질풍 포자', cost: 1, desc: '대시 재사용 대기시간이 절반이 된다' },
    '2': { name: '결정 자석', cost: 1, desc: '포자 결정을 멀리서 끌어오고, 25% 더 얻는다' },
    '3': { name: '균사 칼날', cost: 2, desc: '바늘 공격력 +1' },
    '4': { name: '광석 껍질', cost: 1, desc: '피격 후 무적 시간이 1.6배' },
    '6': { name: '산들바람 망토', cost: 1, desc: '달리기가 12% 빨라지고, 맞바람에 절반만 밀린다' },
    '5': { name: '올빼미 깃털', cost: 1, desc: '공중에서 공격하면 잠깐 떠오른다 (점프마다 2번)' },
  };

  window.WORLD = { T, rooms, mapLayout, sigils, startRoom: 'start' };
})();
