// 포자의 숲 — 월드 데이터
// 방은 빌더 함수로 만든다 (아스키 아트 대신 좌표로 찍어서 줄 길이 실수를 막음).
//
// 타일 문자
//   '#' 벽/바닥        '.' 빈 공간       '=' 한 방향 발판(아래에서 통과)
//   '^' 가시(피해 + 마지막 안전 지점으로 복귀)
//   'X' 부서지는 벽(공격 3번)
// 엔티티 (타일 위에 따로 저장)
//   R 휴식처, C 기어다니는 벌레, F 날벌레, S 포자 뱉는 꽃, O 튕김 버섯(아래 공격으로 튕김)
//   D 대시 능력, W 벽 타기 능력, H 생명 그릇(+1 최대 체력), 1/2/3 문양, B 보스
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
    r.mark('a', 2, 19).mark('b', 45, 19).mark('c', 28, 19);
    r.text(18, 6, '↓ 아래에서 바람 소리가 들린다');
    r.links.left = { to: 'start', at: 'a' };
    r.links.right = { to: 'chasm', at: 'a' };
    r.links.down = { to: 'cave', at: 'a' };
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
    r.ent('F', 50, 8).ent('C', 52, 19).ent('S', 58, 19);
    r.mark('a', 2, 19).mark('b', 61, 19);
    r.text(4, 14, 'C 대시');
    r.text(24, 6, '버섯 위에서 ↓ + X 로 튕겨 오르기');
    r.links.left = { to: 'hall', at: 'b' };
    r.links.right = { to: 'shaft', at: 'a' };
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
    r.ent('R', 7, 19);
    r.fill(28, 18, 32, 19, '#');
    r.ent('W', 30, 17);
    r.fill(33, 6, 38, 6, '=');
    r.ent('3', 36, 5);
    r.fill(14, 16, 19, 16, '=');
    r.ent('S', 17, 15).ent('S', 24, 19).ent('C', 12, 19);
    r.mark('a', 2, 19);
    r.text(30, 13, '벽에 붙어서 Z');
    r.links.left = { to: 'shaft', at: 'b' };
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

  // 지도 배치 (지도 화면용, 단위: 칸)
  const mapLayout = {
    start: { x: 0, y: 2, w: 4, h: 2 },
    hall: { x: 4, y: 2, w: 5, h: 2 },
    cave: { x: 5, y: 4, w: 4, h: 2 },
    shrine: { x: 2, y: 4, w: 3, h: 2 },
    chasm: { x: 9, y: 2, w: 6, h: 2 },
    shaft: { x: 15, y: -2, w: 2, h: 6 },
    grotto: { x: 17, y: 2, w: 4, h: 2 },
    sanctum: { x: 13, y: -4, w: 4, h: 2 },
    throne: { x: 17, y: -4, w: 4, h: 2 },
  };

  // 문양(장착 강화) — 슬롯 3칸
  const sigils = {
    '1': { name: '질풍 포자', cost: 1, desc: '대시 재사용 대기시간이 절반이 된다' },
    '2': { name: '결정 자석', cost: 1, desc: '포자 결정을 멀리서 끌어오고, 25% 더 얻는다' },
    '3': { name: '균사 칼날', cost: 2, desc: '바늘 공격력 +1' },
  };

  window.WORLD = { T, rooms, mapLayout, sigils, startRoom: 'start' };
})();
