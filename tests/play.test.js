// 헤드리스 브라우저로 게임을 돌려서 핵심 동선과 규칙을 확인하는 테스트
// 실행: node tests/play.test.js
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let failed = 0;
function check(name, ok, info = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
  if (!ok) failed++;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const outside = []; await page.route(/^https?:/, r => { outside.push(r.request().url()); return r.abort(); });   // 바깥으로 나가는 요청은 하나도 없어야 함 (119번)
  await page.addInitScript(() => { try { localStorage.setItem('sporewood-hello-v1', '1'); } catch (e) { /* 막힌 창 */ } });   // 처음 켤 때 화면은 115번에서 따로
  await page.goto(URL);
  await page.waitForFunction(() => window.__game);
  await page.screenshot({ path: path.join(__dirname, 'shot-title.png') });

  // 공통 도우미를 페이지에 심는다
  await page.evaluate(() => {
    const g = window.__game;
    g.manual = true;
    window.H = {
      reset() { for (const k in g.held) g.held[k] = false; },
      setup(room, tx, ty, opts = {}) {
        g.cancelTransition(); g.aim = { at: null, by: null };   // 앞 단락의 마우스 조준을 물려받지 않게
        g.newGame();
        Object.assign(g.S, opts);
        g.loadRoom(room, { x: tx, y: ty });
        if (opts.noEnemies !== false) g.clearEnemies();
        H.reset();
        g.frames(5);
      },
      tap(a) { g.press(a); g.frames(1); g.release(a); g.frames(1); },
      hold(a, v = true) { if (v) g.press(a); else g.release(a); },
      run(n) { g.frames(n); },
      state() { const P = g.P; return { room: g.room.id, x: P.x, y: P.y, tx: Math.floor((P.x + 8) / 24), ty: Math.floor((P.y + 29) / 24), hp: P.hp, onGround: P.onGround, hazard: P.hazardT, dead: P.dead, mode: g.mode }; },
    };
  });
  const st = () => page.evaluate(() => H.state());

  // 1. 시작 방 → 오른쪽으로 걸어서 갈림길
  await page.evaluate(() => { H.setup('start', 6, 19); H.hold('right'); H.run(260); H.reset(); H.run(30); });
  let s = await st();
  check('시작 방에서 오른쪽으로 걸어가면 갈림길로 이동', s.room === 'hall', JSON.stringify(s));

  // 2. 갈림길 구멍으로 떨어지면 동굴
  await page.evaluate(() => { H.setup('hall', 20, 19); H.hold('right'); H.run(25); H.reset(); H.run(120); });
  s = await st();
  check('갈림길 구멍 → 균사 동굴', s.room === 'cave', JSON.stringify(s));
  check('동굴 입구 발판에 착지', s.onGround && s.ty === 4, JSON.stringify(s));

  // 3. 동굴 위 발판에서 점프하면 갈림길로 복귀
  await page.evaluate(() => { H.setup('cave', 19, 4); H.hold('jump'); H.run(60); H.reset(); H.run(40); });
  s = await st();
  check('동굴 꼭대기 발판에서 점프 → 갈림길 복귀', s.room === 'hall', JSON.stringify(s));

  // 4. 동굴 바닥에서 계단식 발판을 타고 위까지 오를 수 있는지 (발판 높이 검사)
  const climb = await page.evaluate(() => {
    const g = window.__game;
    const steps = [[25, 19, 'right', 28], [29, 16, 'right', 32], [31, 13, 'left', 26], [24, 10, 'left', 20], [19, 7, null, 19]];
    const out = [];
    for (const [tx, ty, dir, targetX] of steps) {
      H.setup('cave', tx, ty);
      H.hold('jump');
      if (dir) H.hold(dir);
      let landed = null;
      for (let i = 0; i < 80; i++) {
        H.run(1);
        const s = H.state();
        if (dir && (dir === 'right' ? s.tx >= targetX : s.tx <= targetX)) H.hold(dir, false);
        if (i > 10 && s.onGround) { landed = s; break; }
      }
      H.reset();
      out.push(landed ? landed.ty : null);
    }
    return out;
  });
  check('동굴 계단 발판이 모두 점프로 닿는 높이', JSON.stringify(climb) === JSON.stringify([16, 13, 10, 7, 4]), JSON.stringify(climb));

  // 5. 골짜기 구덩이: 대시 없이는 못 건너고, 대시로는 건넌다
  const noDash = await page.evaluate(() => {
    H.setup('chasm', 14, 19, { dash: false });
    H.hold('right'); H.run(4); H.hold('jump'); H.run(120); H.reset(); H.run(60);
    return H.state();
  });
  check('대시 없이 구덩이 1 점프 → 가시에 맞고 되돌아옴', noDash.hp < 5 && noDash.tx <= 14, JSON.stringify(noDash));

  const withDash = await page.evaluate(() => {
    H.setup('chasm', 14, 19, { dash: true });
    H.hold('right'); H.run(4); H.hold('jump'); H.run(30); H.hold('dash');
    for (let i = 0; i < 80; i++) { H.run(1); const s = H.state(); if (s.onGround && s.tx >= 24) break; }
    H.reset(); H.run(30);
    return H.state();
  });
  check('대시로 구덩이 1 건넘', withDash.hp === 5 && withDash.tx >= 24 && withDash.tx <= 31 && withDash.onGround, JSON.stringify(withDash));

  // 6. 튕김 버섯 연속 아래 공격 → 문양 2 발판
  const pogo = await page.evaluate(() => {
    const g = window.__game;
    H.setup('chasm', 26, 19, { dash: true });
    H.hold('jump');
    let phase = 0, best = 99, owned = false;
    for (let i = 0; i < 400; i++) {
      const s = H.state();
      const P = g.P;
      // 버섯 위치까지 이동하며 아래 공격
      const targetX = phase === 0 ? 27 : phase === 1 ? 30 : 35;
      const cxT = Math.floor((P.x + 8) / 24);
      H.hold('right', cxT < targetX); H.hold('left', cxT > targetX);
      if (P.vy > 0 && !P.onGround && P.atkCd <= 0) { H.hold('down'); g.press('attack'); }
      if (P.vy < -400 && phase < 2 && P.atkT > 0) phase++;
      H.run(1);
      g.release('attack');
      best = Math.min(best, s.ty);
      if (g.S.owned.includes('2')) { owned = true; break; }
    }
    H.reset();
    return { owned, best, phase };
  });
  check('버섯 튕기기로 문양 2 획득', pogo.owned, JSON.stringify(pogo));

  // 7. 수직 통로: 벽 타기 없이는 못 오르고, 있으면 꼭대기까지 오른다
  async function shaftClimb(claw) {
    return page.evaluate((claw) => {
      const g = window.__game;
      H.setup('shaft', 11, 42, { claw, dash: true });
      g.P.y -= 0; // 발판 43 위
      // 가시가 있는 벽은 피해서, 필요하면 같은 벽을 반복해서 오른다
      const spikeNear = (wallSide, ty) => {
        const col = wallSide < 0 ? 9 : 14;
        for (let y = ty - 6; y <= ty + 1; y++) if (g.grid[y] && g.grid[y][col] === '^') return true;
        return false;
      };
      let side = 1, minTy = 99;
      for (let i = 0; i < 3000; i++) {
        const P = g.P;
        const ty = Math.floor((P.y + 15) / 24);
        const inChannel = ty <= 40;
        if (P.wjLock <= 0 && inChannel) { H.hold('right', side > 0); H.hold('left', side < 0); }
        else { H.hold('right', false); H.hold('left', false); }
        if (P.onGround || (P.wall && P.vy > -50)) {
          const cur = P.wall || side;
          let next = -cur;
          if (spikeNear(next, ty)) next = cur;
          if (P.onGround) next = side;
          g.press('jump'); H.run(1); g.release('jump');
          side = next;
          H.hold('jump');
        } else H.run(1);
        const s = H.state();
        if (s.room !== 'shaft') return { room: s.room, minTy, hp: s.hp };
        minTy = Math.min(minTy, s.ty);
        if (!claw && i > 600) break;
      }
      H.reset();
      return { room: g.room.id, minTy, hp: g.P.hp };
    }, claw);
  }
  const noClaw = await shaftClimb(false);
  check('벽 타기 없이는 수직 통로를 못 오름', noClaw.room === 'shaft' && noClaw.minTy > 35, JSON.stringify(noClaw));
  const withClaw = await shaftClimb(true);
  check('벽 타기로 수직 통로 꼭대기 → 왕좌 앞뜰', withClaw.room === 'sanctum', JSON.stringify(withClaw));

  // 8. 동굴 비밀 벽: 3번 때리면 열림
  const wall = await page.evaluate(() => {
    const g = window.__game;
    H.setup('cave', 26, 19);
    g.P.face = 1;
    for (let i = 0; i < 3; i++) { g.press('attack'); H.run(1); g.release('attack'); H.run(50); }
    return { tile: g.grid[19][27], got: !!g.S.got['cave:X:27,19'] };
  });
  check('부서지는 벽 3타 → 열림', wall.tile === '.' && wall.got, JSON.stringify(wall));

  // 9. 휴식처: 앉으면 저장 + 문양 장착 메뉴
  const bench = await page.evaluate(() => {
    const g = window.__game;
    H.setup('grotto', 7, 19, { owned: ['1', '3'] });
    H.tap('up');
    const m1 = g.mode;
    H.tap('jump');                   // 첫 문양 장착
    H.tap('right'); H.tap('jump');    // 두 번째 문양 장착(슬롯 1+2=3)
    const eq = g.S.equipped.slice();
    H.tap('attack');
    return { m1, eq, mode: g.mode, bench: g.S.bench };
  });
  check('휴식처 앉기 → 메뉴', bench.m1 === 'bench', JSON.stringify(bench));
  check('문양 장착(슬롯 3 안에서)', bench.eq.length === 2, JSON.stringify(bench));
  check('휴식처 위치 저장', bench.bench.room === 'grotto', JSON.stringify(bench));

  // 10. 사망 → 결정 떨어뜨림 → 휴식처 부활 → 되찾기
  const death = await page.evaluate(() => {
    const g = window.__game;
    H.setup('hall', 10, 19);
    g.S.shards = 42;
    g.P.hp = 1;
    g.P.inv = 0;
    const e = { type: 'C', x: g.P.x, y: g.P.y + 14, w: 24, h: 16, hp: 2, drop: 3, vx: 0, vy: 0, dir: -1, t: 0, flash: 0, kx: 0, kT: 0 };
    g.enemies.push(e);
    H.run(5);
    const dead = g.P.dead;
    H.run(200);
    return { dead, room: g.room.id, lost: g.S.lost, shards: g.S.shards, hp: g.P.hp };
  });
  check('체력 0 → 사망, 결정 42개 떨어뜨림', death.dead && death.lost && death.lost.amount === 42 && death.shards === 0, JSON.stringify(death));
  check('마지막 휴식처에서 부활', death.room === 'start' && death.hp === 5, JSON.stringify(death));

  // 11. 보스: 무적 상태로 계속 때려서 쓰러뜨리면 엔딩
  const bossRun = await page.evaluate(() => {
    const g = window.__game;
    H.setup('throne', 3, 19, { dash: true, claw: true });
    H.hold('right'); H.run(120); H.reset();
    const woke = g.boss && g.boss.state !== 'sleep';
    const gate = g.grid[18][0];
    const seen = new Set();
    for (let i = 0; i < 15000 && g.mode === 'play'; i++) {
      g.P.inv = 1; g.P.hp = 5;
      if (g.boss) {
        seen.add(g.boss.state);
        const dx = (g.boss.x + 24) - (g.P.x + 8);
        H.hold('right', dx > 40); H.hold('left', dx < -40);
        if (Math.abs(dx) < 60 && g.P.atkCd <= 0 && (i > 6000 || ['charge', 'leap', 'tele_spore'].every(k => seen.has(k)))) {   // 세 패턴을 다 본 뒤에 쓰러뜨림
           g.P.face = Math.sign(dx) || 1; g.press('attack'); }
      }
      H.run(1); g.release('attack');
    }
    H.reset();
    return { woke, gate, mode: g.mode, bossDead: g.S.bossDead, states: [...seen].sort(), gateAfter: g.grid[18][0] };
  });
  check('보스가 깨어나고 문이 닫힘', bossRun.woke && bossRun.gate === 'G', JSON.stringify(bossRun));
  check('보스 패턴 3종(돌진·도약·포자) 모두 나옴', ['charge', 'leap', 'tele_spore'].every(k => bossRun.states.includes(k)), JSON.stringify(bossRun.states));
  check('보스 처치 → 문 열림, 엔딩 없이 이어짐', bossRun.bossDead && bossRun.mode === 'play' && bossRun.gateAfter === '.', JSON.stringify(bossRun));

  // 12. 튜닝 프리셋마다 길막힘 규칙이 유지되는지
  const presetNames = await page.evaluate(() => Object.keys(window.__game.TUNE_PRESETS));
  for (const name of presetNames) {
    const r = await page.evaluate((name) => {
      const g = window.__game;
      g.tuneDefaults(); Object.assign(g.TUNE, g.TUNE_PRESETS[name]);
      // 대시 없이: 가장자리에서 달려 점프 (코요테 타임까지 최대한 활용)
      H.setup('chasm', 13, 19, { dash: false });
      H.hold('right');
      for (let i = 0; i < 60; i++) { H.run(1); if (!g.P.onGround) break; }
      H.hold('jump'); H.run(120); H.reset(); H.run(60);
      const noDash = H.state();
      // 대시로
      H.setup('chasm', 13, 19, { dash: true });
      H.hold('right');
      for (let i = 0; i < 60; i++) { H.run(1); if (g.P.x > 14 * 24 + 4) break; }
      H.hold('jump'); H.run(22); H.hold('dash');
      for (let i = 0; i < 90; i++) { H.run(1); const s = H.state(); if (s.onGround && s.tx >= 24) break; }
      H.reset(); H.run(20);
      const dash = H.state();
      // 가장 높은 계단(3칸) 오르기
      H.setup('cave', 29, 16);
      H.hold('jump'); H.hold('right');
      let top = null;
      for (let i = 0; i < 90; i++) { H.run(1); const s = H.state(); if (s.tx >= 32) H.hold('right', false); if (i > 10 && s.onGround) { top = s.ty; break; } }
      H.reset();
      g.tuneDefaults();
      return { noDash: noDash.hp < 5, dash: dash.hp === 5 && dash.tx >= 24, step: top === 13 };
    }, name);
    check(`프리셋 「${name}」: 대시 없이 구덩이 못 건넘 / 대시로 건넘 / 3칸 계단 오름`, r.noDash && r.dash && r.step, JSON.stringify(r));
  }

  // 13. 모서리 보정: 천장 모서리에 머리가 몇 px 걸려도 통과
  const corner = await page.evaluate(() => {
    const g = window.__game;
    H.setup('cave', 23, 12);           // 발판 B(11행 23~28칸) 바로 아래, 비밀방 천장 왼쪽
    g.P.x = 27 * 24 - 16 + 4;           // 비밀방 천장(27칸~) 모서리에 머리가 4px 걸치게
    g.P.y = 19 * 24 - 30 + 24;          // 바닥에 서 있는 위치
    g.P.y = 20 * 24 - 30;
    g.press('jump'); H.run(25); g.release('jump');
    return { y: g.P.y, x: g.P.x };
  });
  check('모서리 보정: 천장 모서리 4px 걸림 → 옆으로 밀려 점프 계속', corner.y < 20 * 24 - 30 - 60, JSON.stringify(corner));

  // 14. 공격 선입력: 쿨다운 중에 누른 공격이 끝나자마자 나감
  const buf = await page.evaluate(() => {
    const g = window.__game;
    H.setup('start', 10, 19);
    H.tap('attack');
    const first = g.P.atkCd;
    H.run(Math.floor((g.P.atkCd - 0.08) * 60));   // 쿨다운이 0.08초 남았을 때
    H.tap('attack');
    H.run(10);
    return { first, swungAgain: g.P.atkCd > 0.2 };
  });
  check('공격 선입력이 쿨다운 끝에 발동', buf.swungAgain, JSON.stringify(buf));

  // ═════════ 새 지역: 울림 광맥 ═════════
  // 15. 이끼 정원 오른쪽 → 광산 입구 → 무너진 갱도
  const mineIn = await page.evaluate(() => {
    const g = window.__game;
    H.setup('grotto', 34, 19, { dash: true, claw: true });
    H.hold('right'); H.run(120); H.reset(); H.run(10);
    const r1 = g.room.id;
    g.loadRoom('mine1', { x: 43, y: 19 }); g.clearEnemies();
    H.hold('right'); H.run(80); H.reset(); H.run(10);
    return { r1, r2: g.room.id, onGround: g.P.onGround };
  });
  check('이끼 정원 → 광산 입구 → 무너진 갱도', mineIn.r1 === 'mine1' && mineIn.r2 === 'mine2' && mineIn.onGround, JSON.stringify(mineIn));

  // 16. 무너진 갱도: 바닥에서 지그재그 발판으로 입구 턱까지 올라갈 수 있음 (4칸 간격)
  const mineClimb = await page.evaluate(() => {
    const g = window.__game;
    const steps = [[23, 41, 38], [23, 37, 34], [18, 33, 30], [13, 29, 26], [18, 25, 22], [23, 21, 18], [18, 17, 14], [13, 13, 10]];
    const out = [];
    for (const [tx, ty, want] of steps) {
      H.setup('mine2', tx, ty);
      // 다음 발판 쪽으로 살짝 이동하며 점프
      const tgt = { 38: 23, 34: 18, 30: 13, 26: 18, 22: 23, 18: 18, 14: 13, 10: 8 }[want];
      H.hold('jump');
      let landed = null;
      for (let i = 0; i < 90; i++) {
        const s = H.state();
        H.hold('right', s.tx < tgt && i > 8); H.hold('left', s.tx > tgt && i > 8);
        H.run(1);
        if (i > 10 && g.P.onGround) { landed = H.state().ty + 1; break; }
      }
      H.reset();
      out.push(landed === want);
    }
    return out;
  });
  check('갱도 발판을 바닥부터 입구까지 모두 올라갈 수 있음', mineClimb.every(Boolean), JSON.stringify(mineClimb));

  // 17. 무너지는 발판: 밟고 서 있으면 무너지고, 잠시 뒤 다시 생김
  const crumble = await page.evaluate(() => {
    const g = window.__game;
    H.setup('mine2', 25, 21);           // 일반 발판(안전 지점)에서 시작
    g.P.x = 29 * 24 + 4;                 // 무너지는 발판 위로 옮김
    H.run(5);
    const before = g.grid[22][29];
    H.run(40);
    const fell = g.grid[22][29] === '.' || g.grid[22][30] === '.';
    H.run(260);
    return { before, fell, back: g.grid[22][29] === '~' };
  });
  check('무너지는 발판: 밟으면 무너지고 다시 생김', crumble.before === '~' && crumble.fell && crumble.back, JSON.stringify(crumble));

  // 18. 무너지는 발판 길로 문양 4 얻기
  const sig4 = await page.evaluate(() => {
    const g = window.__game;
    H.setup('mine2', 25, 21, { dash: true, claw: true });
    for (let i = 0; i < 400 && !g.S.owned.includes('4'); i++) {
      H.hold('right', g.P.x < 37 * 24);
      if (g.P.onGround) {
        const fx = Math.floor((g.P.x + 16 + 6) / 24), fy = Math.floor((g.P.y + 31) / 24);
        const t = g.grid[fy] && g.grid[fy][fx];
        if (t === '.' || t === '~' && g.P.x % 24 > 10) { g.press('jump'); }
      }
      H.run(1); g.release('jump');
      if (!g.P.onGround) H.hold('jump');
    }
    H.reset();
    return { owned: g.S.owned.includes('4'), hp: g.P.hp };
  });
  check('무너지는 발판을 건너 문양 4 획득', sig4.owned, JSON.stringify(sig4));

  // 19. 방패 딱정벌레: 정면 베기는 막히고, 뒤에서는 맞음
  const beetle = await page.evaluate(() => {
    const g = window.__game;
    const strike = (fromSide) => {
      H.setup('mine1', 20, 19, { noEnemies: true });
      g.clearEnemies();
      const e = { type: 'K', w: 28, h: 20, hp: 4, drop: 6, vx: 0, vy: 0, dir: -1, t: 0, flash: 0, kx: 0, kT: 0, st: 'idle' };
      e.x = g.P.x + fromSide * 30 - (fromSide < 0 ? 28 : 0) + (fromSide > 0 ? 16 : 0); e.y = 20 * 24 - 20;
      e.hx = e.x; e.hy = e.y;
      g.enemies.push(e);
      g.P.face = fromSide; g.P.inv = 5;
      H.tap('attack');
      return e.hp;
    };
    // 벌레가 왼쪽(-1)을 봄: 플레이어가 벌레 왼쪽(정면)에서 오른쪽으로 베기 → 막힘
    const front = strike(1);
    // 플레이어가 벌레 오른쪽(등 뒤)에서 왼쪽으로 베기 → 맞음
    const back = strike(-1);
    return { front, back };
  });
  check('방패 딱정벌레: 정면은 막고 등 뒤는 맞음', beetle.front === 4 && beetle.back < 4, JSON.stringify(beetle));

  // 20. 천장 거미: 아래로 지나가면 떨어짐 / 뜀벼룩: 플레이어 쪽으로 뜀
  const critters = await page.evaluate(() => {
    const g = window.__game;
    H.setup('mine1', 22, 19, { noEnemies: false });
    g.P.inv = 99;
    const spider = g.enemies.find(e => e.type === 'L' && e.hx < 26 * 24 + 5);
    const hy = spider.y;
    H.hold('right'); H.run(40); H.reset(); H.run(40);
    const dropped = spider.y > hy + 100;
    H.setup('mine1', 12, 19, { noEnemies: false });
    g.P.inv = 99;
    const flea = g.enemies.find(e => e.type === 'Y');
    const fx0 = flea.x;
    let maxUp = 0;
    for (let i = 0; i < 120; i++) { H.run(1); maxUp = Math.max(maxUp, 20 * 24 - (flea.y + flea.h)); }
    return { dropped, jumped: maxUp > 40, towardPlayer: flea.x < fx0 };
  });
  check('천장 거미가 아래로 떨어짐', critters.dropped, JSON.stringify(critters));
  check('뜀벼룩이 플레이어 쪽으로 뜀', critters.jumped && critters.towardPlayer, JSON.stringify(critters));

  // 21. 중간 보스 광맥 수호자: 무적으로 계속 때려서 처치 → 이단 점프 획득
  const wardenRun = await page.evaluate(() => {
    const g = window.__game;
    H.setup('mine4', 3, 19, { dash: true, claw: true });
    H.hold('right'); H.run(100); H.reset();
    const w = () => g.warden;
    const gate = g.grid[18][0];
    const seen = new Set();
    let djump = false;
    for (let i = 0; i < 8000; i++) {
      g.P.inv = 1; g.P.hp = 5;
      const ww = w();
      if (ww) {
        seen.add(ww.state);
        const dx = (ww.x + 28) - (g.P.x + 8);
        H.hold('right', dx > 46); H.hold('left', dx < -46);
        // 패턴 3종을 다 본 뒤에 공격 (먼저 쓰러뜨리면 무작위 패턴 하나를 못 보는 경우가 있음)
        const allSeen = ['roll', 'under', 'tele_rocks'].every(k => seen.has(k)) || i > 5000;
        if (allSeen && Math.abs(dx) < 70 && g.P.atkCd <= 0) { g.P.face = Math.sign(dx) || 1; g.press('attack'); }
      } else {
        const it = g.items.find(x => x.type === 'U');
        if (it) { const dx = it.x - g.P.x; H.hold('right', dx > 4); H.hold('left', dx < -4); }
        if (g.S.djump) { djump = true; break; }
      }
      H.run(1); g.release('attack');
    }
    H.reset();
    return { gate, states: [...seen].sort(), dead: g.S.wardenDead, djump, gateAfter: g.grid[18][0] };
  });
  check('수호자가 깨어나고 문이 닫힘', wardenRun.gate === 'G', JSON.stringify(wardenRun));
  check('수호자 패턴 3종(구르기·파고들기·낙석) 모두 나옴', ['roll', 'under', 'tele_rocks'].every(k => wardenRun.states.includes(k)), JSON.stringify(wardenRun.states));
  check('수호자 처치 → 포자 날개(이단 점프) 획득, 문 열림', wardenRun.dead && wardenRun.djump && wardenRun.gateAfter === '.', JSON.stringify(wardenRun));

  // 22. 이단 점프: 숲 입구 높은 발판의 생명 그릇 — 없으면 못 닿고, 있으면 닿음
  async function startHeart(djump) {
    return page.evaluate((djump) => {
      const g = window.__game;
      H.setup('start', 19, 12, { djump, dash: true, claw: true });
      g.S.maxHp = 5;
      H.hold('jump'); H.run(16); g.release('jump'); H.run(2); g.press('jump'); H.run(70); H.reset(); H.run(30);
      return { maxHp: g.S.maxHp, ty: H.state().ty };
    }, djump);
  }
  const noDj = await startHeart(false), withDj = await startHeart(true);
  check('이단 점프 없이 높은 발판 생명 그릇 못 얻음', noDj.maxHp === 5, JSON.stringify(noDj));
  check('이단 점프로 높은 발판 생명 그릇 획득', withDj.maxHp === 6, JSON.stringify(withDj));

  // 23. 수정 동굴 결정 더미: 이단 점프로만
  async function cache(djump) {
    return page.evaluate((djump) => {
      const g = window.__game;
      H.setup('mine3', 20, 13, { djump });
      const s0 = g.S.shards;
      H.hold('jump'); H.hold('right'); H.run(16); g.release('jump'); H.run(2); g.press('jump');
      for (let i = 0; i < 80; i++) { H.run(1); if (g.P.x > 26 * 24) H.hold('right', false); }
      H.reset(); H.run(30);
      return window.GROWTH.own(g.S, 'dew') ? 1 : g.S.shards - s0;
    }, djump);
  }
  const c0 = await cache(false), c1 = await cache(true);
  check('수정 동굴 높은 곳의 칼 기술(이슬 베기)은 이단 점프로만', c0 === 0 && c1 === 1, JSON.stringify({ c0, c1 }));

  // 소리: 오디오 켜기 → 방마다 곡이 바뀌고, 효과음 호출이 오류 없이 돈다
  const au = await page.evaluate(() => {
    const g = window.__game, A = g.AU;
    A.init();
    const out = { ready: A.ready };
    H.setup('start', 10, 19); out.start = A.current;
    H.setup('mine3', 20, 13); out.mine3 = A.current;
    H.setup('shaft', 11, 50); out.shaft = A.current;
    for (const n of ['jump', 'djump', 'walljump', 'land', 'step', 'swing', 'hit', 'clink', 'dash', 'pogo', 'hurt', 'die', 'heal', 'shard', 'item', 'ability', 'boom', 'roar', 'gate', 'crumble', 'breakwall', 'spit', 'pop', 'rock', 'rest', 'tick', 'select', 'deny', 'map']) A.sfx(n, 0.3, 0.8);
    out.tracks = Object.keys(A.TRACKS).length;
    return out;
  });
  check('음악: 지역마다 다른 곡', au.ready && au.start === 'forest' && au.mine3 === 'crystal' && au.shaft === 'stone' && au.tracks >= 12, JSON.stringify(au));
  const auBoss = await page.evaluate(() => {
    const g = window.__game; H.setup('throne', 6, 19, { noEnemies: false }); g.S.bossDead = false; g.loadRoom('throne', { x: 6, y: 19 });
    const before = g.AU.current; H.hold('right'); H.run(60); H.reset(); H.run(150);
    return { before, after: g.AU.current };
  });
  const prev = await page.evaluate(() => {
    const g = window.__game; H.setup('mine3', 20, 13); g.toggleTune(true);
    document.querySelector('#snd-track').value = 'ending'; document.querySelector('#snd-play').click();
    const during = g.AU.current; document.querySelector('[data-sfx="hit"]').click(); g.toggleTune(false);
    return { during, after: g.AU.current, amb: g.AU.vol.amb };
  });
  // 난이도: 보스 체력·무적 시간이 배율대로, 설정이 저장됨
  const dif = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const d of ['편하게', '보통', '도전']) {
      g.setDifficulty(d);
      H.setup('throne', 3, 19); g.S.bossDead = false; g.loadRoom('throne', { x: 3, y: 19 });
      g.P.inv = 0; g.P.hp = 5; const hurtBefore = g.P.hp;
      out[d] = { hp: g.boss.hp };
      H.setup('hall', 10, 19); g.P.inv = 0;
    }
    out.saved = localStorage.getItem('sporewood-diff-v1');
    g.setDifficulty('보통');
    return out;
  });
  check('난이도: 보스 체력 편하게 < 보통 < 도전, 설정 저장', dif['편하게'].hp < dif['보통'].hp && dif['보통'].hp < dif['도전'].hp && dif.saved === '도전', JSON.stringify(dif));
  check('사운드 테스트: 미리 듣기 후 닫으면 지역 곡으로 복귀', prev.during === 'ending' && prev.after === 'crystal' && prev.amb > 0, JSON.stringify(prev));
  check('보스가 깨어나면 전투 음악', auBoss.before === 'royal' && auBoss.after === 'boss', JSON.stringify(auBoss));

  // 22. 울림 종탑: 골짜기 천장 길은 이단 점프가 있어야만
  async function climbBelfry(djump) {
    return page.evaluate(djump => {
      const g = window.__game;
      H.setup('chasm', 46, 19, { dash: true, claw: true, djump });
      let best = 99;
      for (let i = 0; i < 900 && g.room.id === 'chasm'; i++) {
        const p = g.P, dx = (46 * 24 + 4) - p.x;
        H.hold('right', dx > 3); H.hold('left', dx < -3);
        if (p.onGround && i % 30 === 0) { g.release('jump'); H.run(1); g.press('jump'); }        // 꾹 눌러 높이 점프
        else if (!p.onGround && p.vy > -40 && p.airJumps > 0) { g.release('jump'); H.run(1); g.press('jump'); }
        H.run(1);
        if (p.onGround) best = Math.min(best, Math.round((p.y + p.h) / 24));
      }
      H.reset(); H.run(40);
      return { room: g.room.id, bestRow: best };
    }, djump);
  }
  const bf0 = await climbBelfry(false), bf1 = await climbBelfry(true);
  check('종탑 길: 이단 점프 없이는 첫 발판도 못 오름', bf0.room === 'chasm' && bf0.bestRow === 20, JSON.stringify(bf0));
  check('종탑 길: 이단 점프로 천장 구멍 → 울림 종탑', bf1.room === 'belfry', JSON.stringify(bf1));

  // 23. 종지기 올빼미: 무적으로 쫓아가 때려서 처치 → 문양 5
  const owlRun = await page.evaluate(() => {
    const g = window.__game;
    H.setup('belfry', 8, 19, { dash: true, claw: true, djump: true, noEnemies: false });
    g.S.owlDead = false; g.loadRoom('belfry', { x: 8, y: 19 }); g.clearEnemies();
    H.hold('right'); H.run(60); H.reset(); H.run(130);   // 등장 연출이 포효에 이를 때까지
    const gate = g.grid[20][4], music = g.AU.current;
    const seen = new Set(); let phase2 = false, got5 = false, i = 0;
    for (; i < 14000; i++) {
      g.P.inv = 1; g.P.hp = 5;
      const o = g.owl, p = g.P;
      if (o) {
        seen.add(o.state); if (o.phase === 2) phase2 = true;
        const ox = o.x + o.w / 2, oy = o.y + o.h / 2, dx = ox - (p.x + 8), dy = oy - (p.y + 15);
        H.hold('right', dx > 20); H.hold('left', dx < -20);
        if (dy < -50 && p.onGround) g.press('jump');
        else if (dy < -50 && !p.onGround && p.vy > -60 && p.airJumps > 0) g.press('jump');
        // 패턴을 다 본 뒤에만 때림 (2단계에서는 내리꽂기를 본 뒤) — 너무 빨리 쓰러져 패턴을 못 보는 일 방지
        const allow = (o.phase === 1 ? ['swoop', 'tele_feathers', 'tele_toll'].every(k => seen.has(k)) : seen.has('plunge')) || i > 9000;
        if (allow && Math.abs(dx) < 60 && Math.abs(dy) < 80 && p.atkCd <= 0) { H.hold('up', dy < -25); p.face = Math.sign(dx) || 1; g.press('attack'); }
      } else {
        H.hold('up', false);
        const it = g.items.find(x => x.type === '5');
        if (it) { const dx = it.x - g.P.x; H.hold('right', dx > 4); H.hold('left', dx < -4); }
        if (g.S.owned.includes('5')) { got5 = true; break; }
      }
      H.run(1); g.release('attack'); g.release('jump');
    }
    H.reset();
    return { gate, music, states: [...seen].sort(), phase2, dead: g.S.owlDead, got5, gateAfter: g.grid[20][4], frames: i };
  });
  check('올빼미가 깨어나면 바닥 구멍이 닫히고 종탑전 음악', owlRun.gate === 'G' && owlRun.music === 'owl', JSON.stringify({ gate: owlRun.gate, music: owlRun.music }));
  check('올빼미 패턴: 급강하·깃털·종 울리기·(2단계)내리꽂기', ['swoop', 'tele_feathers', 'tele_toll', 'plunge'].every(k => owlRun.states.includes(k)) && owlRun.phase2, JSON.stringify(owlRun.states));
  check('올빼미 처치 → 문양 5 획득, 구멍 열림', owlRun.dead && owlRun.got5 && owlRun.gateAfter === '.', JSON.stringify(owlRun));

  // 24. 문양 5 올빼미 깃털: 공중 공격으로 두 번 떠오름 (긴 수직 통로에서 떨어지며)
  const hov = await page.evaluate(() => {
    const g = window.__game;
    H.setup('shaft', 13, 3, { claw: true }); g.S.owned = ['5']; g.S.equipped = ['5'];
    g.P.vy = 0; g.P.onGround = false; g.P.hovers = 2;
    const ups = [];
    for (let i = 0; i < 600 && ups.length < 3 && !g.P.onGround; i++) {
      if (g.P.vy > 50 && g.P.atkCd <= 0) { g.press('attack'); H.run(1); g.release('attack'); ups.push(g.P.vy < -100); }
      else H.run(1);
    }
    g.S.equipped = []; g.S.owned = [];
    return ups;
  });
  check('올빼미 깃털: 공중 공격 2번은 떠오르고 3번째는 안 됨', hov.length >= 3 && hov[0] && hov[1] && !hov[2], JSON.stringify(hov));

  // 25. 바람 고원 입구: 갈림길 굴뚝은 벽 타기가 있어야 오름
  async function chimney(claw) {
    return page.evaluate((claw) => {
      const g = window.__game;
      H.setup('hall', 43, 19, { claw, dash: true });
      let side = 1, minTy = 99;
      for (let i = 0; i < 2000; i++) {
        const P = g.P, ty = Math.floor((P.y + 15) / 24);
        if (P.wjLock <= 0) { H.hold('right', side > 0); H.hold('left', side < 0); }
        if (P.onGround || (P.wall && P.vy > -50)) {
          const next = P.onGround ? side : -(P.wall || side);
          g.press('jump'); H.run(1); g.release('jump'); side = next; H.hold('jump');
        } else H.run(1);
        if (g.room.id !== 'hall') break;
        minTy = Math.min(minTy, ty);
      }
      H.reset(); H.run(30);
      return { room: g.room.id, minTy };
    }, claw);
  }
  const ch0 = await chimney(false), ch1 = await chimney(true);
  check('벽 타기 없이는 바람 고원 굴뚝을 못 오름', ch0.room !== 'sky1' && ch0.minTy > 12, JSON.stringify(ch0));
  check('벽 타기로 굴뚝을 올라 바람 계단 도착', ch1.room === 'sky1', JSON.stringify(ch1));

  // 26. 위로 부는 바람: 바람 계단에서 바람 기둥을 타고 선반 → 솜털 들판
  const ride = await page.evaluate(() => {
    const g = window.__game;
    H.setup('sky1', 28, 19, { claw: true, dash: true });
    let minY = 1e9;
    for (let i = 0; i < 900 && g.room.id === 'sky1'; i++) {
      const P = g.P;
      minY = Math.min(minY, P.y);
      const high = P.y < 7 * 24;
      H.hold('left', high || P.x > 24 * 24); H.hold('right', false);
      H.run(1);
    }
    H.reset(); H.run(20);
    return { room: g.room.id, minTy: Math.floor(minY / 24) };
  });
  check('바람 기둥을 타면 높이 떠올라 선반으로 (→ 솜털 들판)', ride.room === 'sky2' && ride.minTy <= 6, JSON.stringify(ride));

  // 27. 방향이 바뀌는 옆바람 / 숨 쉬는 바람
  const gust = await page.evaluate(() => {
    const g = window.__game;
    H.setup('sky2', 20, 19, { claw: true, dash: true });
    const dirs = new Set();
    for (let i = 0; i < 6; i++) {
      g.P.x = 20 * 24 + 4; g.P.y = 19 * 24 - 6; g.P.vx = 0; g.P.vy = 0;
      const x0 = g.P.x; H.run(20); dirs.add(Math.sign(Math.round(g.P.x - x0)));
      H.run(60);
    }
    H.setup('sky4', 15, 19, { claw: true, dash: true });
    let rose = false, grounded = false;
    for (let i = 0; i < 400; i++) {
      g.P.x = 15 * 24 + 4; H.run(1);
      if (g.P.y < 14 * 24) rose = true;
      if (g.P.onGround) grounded = true;
    }
    return { dirs: [...dirs].sort(), rose, grounded };
  });
  check('옆바람이 2.6초마다 방향을 바꿈 (양쪽으로 밀림)', gust.dirs.includes(1) && gust.dirs.includes(-1), JSON.stringify(gust.dirs));
  check('숨 쉬는 바람: 불 때는 떠오르고 멈추면 내려옴', gust.rose && gust.grounded, JSON.stringify(gust));

  // 28. 상승 기류 협곡: 바람 기둥 세 개를 이어 타고 꼭대기 생명 그릇까지
  const canyon = await page.evaluate(() => {
    const g = window.__game;
    H.setup('sky3', 27, 47, { claw: true, dash: true, djump: false });
    const mhp = g.S.maxHp; let stage = 0; const log = [];
    for (let i = 0; i < 3000; i++) {
      const P = g.P, x = (P.x + 8) / 24, y = (P.y + 15) / 24;
      g.P.inv = 1; g.P.hp = g.S.maxHp;
      let L = false, R = false;
      if (stage === 0) { if (P.onGround && y < 35 && x < 21) stage = 1; else if (y > 31 && x > 21) { L = x > 23.8; R = x < 23.2; } else L = true; }
      else if (stage === 1) { L = true; if (P.onGround && x < 8.2) { g.press('jump'); H.run(1); g.release('jump'); stage = 2; } }
      else if (stage === 2) { L = x > 3.5 && y > 19; R = y < 18; if (P.onGround && y < 22) stage = 3; }
      else if (stage === 3) { R = true; if (P.onGround && x > 19.6) { g.press('jump'); stage = 4; } }
      else if (stage === 4) { if (P.vy > 0) g.release('jump'); R = y > 7 && x < 22.5; L = y < 6; if (g.S.maxHp > mhp) break; }
      H.hold('left', L); H.hold('right', R); H.run(1);
      if (i % 100 === 0) log.push([stage, +x.toFixed(1), +y.toFixed(1)]);
      if (g.S.maxHp > mhp) break;
    }
    H.reset();
    return { stage, heart: g.S.maxHp > mhp, log: log.slice(-6) };
  });
  check('상승 기류 협곡: 바람 기둥 3개를 이어 타고 생명 그릇 획득', canyon.heart, JSON.stringify(canyon));

  // 29. 새 적: 바람새 급강하 · 솔방울 가시 셋 · 바람개비 씨앗이 바람에 실려 감
  const foes = await page.evaluate(() => {
    const g = window.__game, out = {};
    H.setup('sky2', 12, 19, { claw: true, dash: true, noEnemies: false });
    g.P.inv = 99;
    const v = g.enemies.find(e => e.type === 'V' && e.hx < 20 * 24), z = g.enemies.find(e => e.type === 'Z');
    const vy0 = v.hy; let vmax = 0; const vst = new Set();
    for (let i = 0; i < 300; i++) { H.run(1); vmax = Math.max(vmax, v.y - vy0); vst.add(v.st); }
    out.v = { dive: vst.has('dive'), back: vst.has('back'), drop: Math.round(vmax) };
    H.setup('sky2', 8, 19, { claw: true, dash: true, noEnemies: false });
    g.P.inv = 99;
    const zz = g.enemies.find(e => e.type === 'Z'); zz.t = 2.3;
    let maxSp = 0; for (let i = 0; i < 120; i++) { H.run(1); maxSp = Math.max(maxSp, g.projs.filter(q => q.spine).length); }
    out.z = maxSp;
    H.setup('sky1', 28, 19, { claw: true, dash: true, noEnemies: false });
    const q = g.enemies.find(e => e.type === 'Q');
    q.hx = 23 * 24; q.hy = 12 * 24; q.x = q.hx; q.y = q.hy; q.vx = q.vy = 0;
    let qmin = q.y; for (let i = 0; i < 120; i++) { H.run(1); qmin = Math.min(qmin, q.y); }
    out.q = Math.round(q.hy - qmin);
    return out;
  });
  check('바람새: 예고 후 급강하하고 제자리로', foes.v.dive && foes.v.back && foes.v.drop > 60, JSON.stringify(foes.v));
  check('솔방울 투척꾼: 가시 3개를 던짐', foes.z >= 3, JSON.stringify(foes.z));
  check('바람개비 씨앗: 위로 부는 바람에 실려 떠오름', foes.q > 50, JSON.stringify(foes.q));

  // 30. 바람개비 언덕 꼭대기 문양 6 + 산들바람 망토 효과
  const cape = await page.evaluate(() => {
    const g = window.__game;
    H.setup('sky4', 15, 19, { claw: true, dash: true });
    let got = false;
    for (let i = 0; i < 1500 && !got; i++) {
      const P = g.P, x = (P.x + 8) / 24;
      g.P.inv = 1;
      const up = P.y < 6.5 * 24;
      H.hold('right', up && x < 18.4); H.hold('left', !up && x > 15.4);
      H.run(1);
      got = g.S.owned.includes('6');
    }
    H.reset();
    g.S.equipped = []; H.setup('hall', 10, 19); H.hold('right'); H.run(40); const v0 = g.P.vx;
    g.S.owned = ['6']; g.S.equipped = ['6']; H.reset(); H.run(10); H.hold('right'); H.run(40); const v1 = g.P.vx; H.reset();
    g.S.equipped = []; g.S.owned = [];
    return { got, v0: Math.round(v0), v1: Math.round(v1) };
  });
  check('바람개비 언덕: 숨 쉬는 바람을 타고 풍차 꼭대기 문양 6', cape.got, JSON.stringify(cape));
  check('산들바람 망토: 달리기 12% 빨라짐', cape.v1 > cape.v0 * 1.1, JSON.stringify(cape));

  // 31. 고주사율 모니터에서도 점프 입력이 씹히지 않음 (물리 단계가 안 도는 프레임에 입력을 버리던 버그)
  const hz = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const rate of [60, 144, 165, 240]) {
      let ok = 0;
      for (let k = 0; k < 30; k++) {
        H.setup('hall', 4, 19); g.press('right');
        const adv = () => g.advance(1 / rate);
        for (let i = 0; i < 20 + (k * 7) % 23; i++) adv();
        g.press('jump'); adv(); g.release('jump');
        let jumped = false; for (let i = 0; i < 10; i++) { adv(); if (g.P.vy < -100) jumped = true; }
        if (jumped) ok++;
        H.reset();
      }
      out[rate] = ok;
    }
    return out;
  });
  check('이동 중 점프: 60·144·165·240Hz 모두 30번 중 30번 나감', Object.values(hz).every(v => v === 30), JSON.stringify(hz));

  // 반딧불 늪: 사당 구멍 → 늪 어귀, 물이 떨어지는 속도를 받아줌
  const fall = await page.evaluate(() => {
    const g = window.__game; H.setup('shrine', 24, 19, { dash: true });
    H.hold('right'); H.run(22); H.hold('right', false);
    let maxWaterVy = 0, entered = false, room = null;
    for (let i = 0; i < 600; i++) { H.run(1); if (g.room.id === 'fen1') { entered = true; g.clearEnemies(); } if (g.P.inWater) maxWaterVy = Math.max(maxWaterVy, g.P.vy); if (entered && g.P.onGround) break; }
    return { room: g.room.id, entered, maxWaterVy: Math.round(maxWaterVy), inWater: g.P.inWater };
  });
  check('사당 바닥 구멍 → 늪 어귀, 물속 낙하 속도 160 이하', fall.entered && fall.room === 'fen1' && fall.maxWaterVy <= 165 && fall.inWater, JSON.stringify(fall));

  // 물속 달리기는 느리고, 늪이끼 신(문양 7)을 차면 그대로
  const swimSpeed = await page.evaluate(() => {
    const g = window.__game, d = {};
    for (const [k, eq, tx] of [['land', [], 50], ['water', [], 11], ['water7', ['7'], 11]]) {
      H.setup('fen2', tx, 16, {}); g.S.equipped = eq; g.loadRoom('fen2', { x: tx, y: k === 'land' ? 16 : 19 }); g.clearEnemies(); H.run(60);
      const x0 = g.P.x; H.hold('right'); H.run(30); H.hold('right', false); d[k] = Math.round(g.P.x - x0);
    }
    return d;
  });
  check('물속에서는 느려지고(60% 근처), 문양 7이면 땅과 같음', swimSpeed.water < swimSpeed.land * 0.72 && swimSpeed.water7 >= swimSpeed.land * 0.95, JSON.stringify(swimSpeed));

  // 물에서 점프를 연타하면 헤엄쳐 왼쪽 둑으로 올라감
  const swimOut = await page.evaluate(() => {
    const g = window.__game; H.setup('fen1', 11, 30, {}); g.clearEnemies(); H.run(30);
    H.hold('left');
    let done = false;
    for (let i = 0; i < 40 && !done; i++) {
      H.hold('jump');
      for (let f = 0; f < 28 && !done; f++) { if (f === 24) H.hold('jump', false); H.hold('left', H.state().tx > 4); H.run(1); const s = H.state(); done = s.onGround && s.ty === 23 && s.tx <= 7; }
    }
    H.reset(); H.run(90);   // 점프 키를 놓고(미리 눌러둔 점프가 한 번 나갈 수 있음) 착지 상태 확인
    return H.state();
  });
  check('늪 어귀: 점프로 헤엄쳐 왼쪽 둑에 오름', swimOut.onGround && swimOut.ty === 23 && swimOut.tx <= 7, JSON.stringify(swimOut));

  // 늪 김(켜졌다 꺼지는 위 바람)을 타고 사당으로 돌아감
  const steam = await page.evaluate(() => {
    const g = window.__game; H.setup('fen1', 14, 25, {}); g.clearEnemies();
    for (let i = 0; i < 120 * 8 && g.room.id === 'fen1'; i++) H.run(1);
    for (let i = 0; i < 120 && g.room.id !== 'shrine'; i++) H.run(1);
    return H.state();
  });
  check('늪 김을 타고 바람 사당으로 돌아감', steam.room === 'shrine', JSON.stringify(steam));

  // 늪장어: 물속에선 맞지 않고, 물가에 다가가면 뛰어오름
  const eel = await page.evaluate(() => {
    const g = window.__game; H.setup('fen2', 22, 16, { noEnemies: false });
    const e = g.enemies.find(e => e.type === 'E'); const under = e.st;
    let leap = false; for (let i = 0; i < 360 && !leap; i++) { H.run(1); g.P.hp = 5; g.P.inv = 1; leap = e.st === 'leap'; }
    return { under, leap };
  });
  check('늪장어: 물속에 숨어 있다가 다가가면 뛰어오름', eel.under === 'under' && eel.leap, JSON.stringify(eel));

  // 늪의 등롱지기: 문 닫힘·음악, 패턴 4종, 2단계, 처치 → 문양 8, 문 열림
  const keepRun = await page.evaluate(() => {
    const g = window.__game;
    H.setup('fen4', 45, 16, { dash: true, claw: true, djump: true });
    g.S.fenDead = false; g.loadRoom('fen4', { x: 45, y: 16 }); g.clearEnemies();
    H.hold('left'); H.run(80); H.reset(); H.run(130);
    const gate = g.grid[15][47], music = g.AU.current;
    const seen = new Set(); let phase2 = false, got8 = false, i = 0;
    for (; i < 16000; i++) {
      g.P.inv = 1; g.P.hp = 5;
      const k = g.keeper, p = g.P;
      if (k) {
        seen.add(k.state); if (k.phase === 2) phase2 = true;
        const allSeen = ['tongue', 'tele_bubbles', 'under', 'lunge'].every(s => seen.has(s)) || i > 7000;
        const kx = k.x + k.w / 2, ky = k.y + k.h / 2, dx = kx - (p.x + 8), dy = ky - (p.y + 15);
        H.hold('right', dx > 30); H.hold('left', dx < -30);
        if (allSeen && Math.abs(dx) < 75 && Math.abs(dy) < 90 && p.atkCd <= 0) { H.hold('up', dy < -30); p.face = Math.sign(dx) || 1; g.press('attack'); }
      } else {
        H.hold('up', false);
        const it = g.items.find(x => x.type === '8');
        if (it) { const dx = it.x - g.P.x; H.hold('right', dx > 4); H.hold('left', dx < -4); if ((Math.abs(dx) < 30 && g.P.onGround) || (g.P.inWater && i % 30 === 0)) g.press('jump'); H.hold('jump', g.P.inWater); }
        if (g.S.owned.includes('8')) { got8 = true; break; }
      }
      H.run(1); g.release('attack'); g.release('jump');
    }
    H.reset();
    return { gate, music, states: [...seen].sort(), phase2, dead: g.S.fenDead, got8, gateAfter: g.grid[15][47], frames: i };
  });
  check('등롱지기가 깨어나면 출구가 닫히고 등롱지기전 음악', keepRun.gate === 'G' && keepRun.music === 'keeper', JSON.stringify({ gate: keepRun.gate, music: keepRun.music }));
  check('등롱지기 패턴: 혀 채찍·포자 거품·잠수·뛰어오르기 + 2단계', ['tongue', 'tele_bubbles', 'under', 'lunge'].every(k => keepRun.states.includes(k)) && keepRun.phase2, JSON.stringify(keepRun.states));
  check('등롱지기 처치 → 문양 8 획득, 출구 열림', keepRun.dead && keepRun.got8 && keepRun.gateAfter === '.', JSON.stringify(keepRun));

  // 문양 8: 회복이 35% 빨라짐
  const healFast = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [k, eq] of [['base', []], ['wick', ['8']]]) {
      H.setup('start', 6, 19, {}); g.S.equipped = eq; g.P.hp = 2; g.P.gauge = 99;
      H.hold('heal'); let n = 0; while (g.P.hp < 3 && n < 400) { H.run(1); n++; } H.hold('heal', false); out[k] = n;
    }
    return out;
  });
  check('문양 8 등롱 심지: 회복 시간 약 65%', healFast.wick < healFast.base * 0.75 && healFast.wick > 0, JSON.stringify(healFast));

  // 멈춤 메뉴: ↑↓로 고르고 Z/Enter로 실행 (지도 · 타이틀로), 타이틀 안내에 아직 못 쓰는 대시가 없음
  const pauseNav = await page.evaluate(() => {
    const g = window.__game, tap = a => { g.press(a); g.frames(1); g.release(a); g.frames(1); };
    H.setup('start', 6, 19);
    tap('pause'); const m0 = g.mode;
    tap('down'); tap('confirm'); const m1 = g.mode;
    tap('map'); tap('pause'); for (let i = g.PAUSE_OPTS.findIndex(o => o[0] === 'title'); i > 0; i--) tap('down'); tap('confirm'); g.frames(80);   // 항목이 늘어도 '타이틀로'까지
    const m2 = g.mode;
    return { m0, m1, m2 };
  });
  check('멈춤 메뉴: ↓+확인 → 지도, 맨 아래+확인 → 타이틀', pauseNav.m0 === 'pause' && pauseNav.m1 === 'map' && pauseNav.m2 === 'title', JSON.stringify(pauseNav));

  // 엔딩: 빛 번짐 → 에필로그(건너뛰기 가능) → 결과 카드(보스 인장, 완료율) → 계속 탐험하기
  const endRun = await page.evaluate(() => {
    const g = window.__game, tap = a => { g.press(a); g.frames(1); g.release(a); g.frames(1); };
    H.setup('throne', 20, 19, { bossDead: true, wardenDead: true, owlDead: false, fenDead: true });
    g.startEnding(); g.frames(90);
    g.press('dash'); g.frames(50); g.release('dash'); g.frames(1); const skipped = g.endT >= 18;   // 꾹 눌러 건너뛰기 (한 번 누르면 다음 문장: 137번)
    tap('jump'); const stillEnding = g.mode === 'ending';   // 결과가 뜬 직후의 입력은 무시
    g.frames(90); tap('right'); tap('left'); tap('jump');
    const info = g.endInfo;
    return { skipped, stillEnding, mode: g.mode, lines: info.lines.length, lit: info.bosses.filter(b => b[1]).length, pct: info.pct, full: info.full };
  });
  check('엔딩: 에필로그 건너뛰기 → 결과 카드 → 계속 탐험하기', endRun.skipped && endRun.stillEnding && endRun.mode === 'play' && endRun.lines === 4 && endRun.lit === 3 && endRun.pct > 0 && !endRun.full, JSON.stringify(endRun));

  // 41. 디자인 점검에서 나온 버그 재발 방지
  const uiFix = await page.evaluate(async () => {
    const g = window.__game, raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    H.setup('start', 6, 19, { owned: ['1', '2', '3', '4', '5', '6', '7', '8'], shards: 200 });
    H.tap('up'); await raf();
    const L = g.benchLayout, last = L.rows.length, inside = L.rows.every(r => r.x >= L.x && r.y >= L.y && r.x + r.w <= L.x + L.w && r.y + r.h <= L.y + L.h - 40) && L.y >= 0 && L.y + L.h <= 540;
    H.tap('down'); H.tap('right'); H.tap('jump'); const byKey = g.S.equipped.join();   // 2번째 줄 → 옆 줄 = 문양 6
    const c = g.canvas.getBoundingClientRect(), r = L.rows[0];                       // 마우스로 첫 문양
    g.canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: c.left + (r.x + 20) / 960 * c.width, clientY: c.top + (r.y + 20) / 540 * c.height }));
    const byMouse = g.S.equipped.join(), mode = g.mode; H.tap('attack');
    // 문양 열 개를 다 모아도 창 안에 들어감 (어느 휴식처에서든)
    let ten = true; for (const [id, rm] of Object.entries(window.WORLD.rooms)) for (const e of rm.ents.filter(e => e.type === 'R')) { H.setup(id, e.x, e.y, { owned: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] }); g.frames(20); H.tap('up'); g.render(3); const Q = g.benchLayout; if (g.mode !== 'bench' || Q.rows.length !== 12 || !Q.rows.every(r => r.x >= Q.x && r.x + r.w <= Q.x + Q.w && r.y + r.h <= Q.y + Q.h - 40) || Q.y < 0 || Q.y + Q.h > 540) ten = false; H.tap('attack'); }
    let pumpMax = 0; for (let t = 0; t < 60; t += 0.05) pumpMax = Math.max(pumpMax, g.spitPump(t));
    return { ten, rows: last, inside, byKey, byMouse, mode, pumpMax, ratio: g.canvas.width / g.canvas.height };
  });
  check('문양 8개를 다 모아도 휴식처 메뉴가 창 안에 들어감', uiFix.rows === 10 && uiFix.ten && uiFix.inside, JSON.stringify(uiFix));
  check('휴식처 메뉴: 방향키로 옆 줄 이동, 마우스로 장착', uiFix.byKey === '6' && uiFix.byMouse === '6,1' && uiFix.mode === 'bench', JSON.stringify(uiFix));
  check('포자꽃은 멀리서 기다려도 끝없이 부풀지 않음', uiFix.pumpMax > 2 && uiFix.pumpMax < 4, String(uiFix.pumpMax));

  // 42. 균사 군주: 넓은 갓도 맞는 판정, 하지만 갓 아래에 서 있기만 해서는 다치지 않음
  const cap = await page.evaluate(() => {
    const g = window.__game; H.setup('throne', 20, 19); const b = g.boss; b.state = 'idle'; b.t = 99; const hp0 = b.hp;
    g.P.x = b.x + b.w + 4; g.P.y = b.y + b.h - g.P.h; g.P.inv = 0; const hp = g.P.hp; H.run(20); const safe = g.P.hp === hp;
    g.P.x = b.x + b.w + 50; g.P.face = -1; H.tap('attack'); H.run(4);
    return { safe, hit: b.hp < hp0 };
  });
  check('균사 군주: 갓을 베면 맞고, 갓 아래는 안전', cap.safe && cap.hit, JSON.stringify(cap));

  // 43. 일반 몬스터 15종: 모든 자세가 양쪽 방향으로 그려짐(맞은 순간 포함)
  const mon = await page.evaluate(() => {
    const g = window.__game, states = { K: ['idle', 'wind', 'charge'], Y: ['crouch', 'air'], L: ['idle', 'drop', 'wait', 'rise'], Z: ['idle', 'puff'], V: ['idle', 'tele', 'dive', 'back'], E: ['under', 'leap'], A: ['idle', 'fuse'], T: ['idle', 'tele'], g: ['idle', 'tele', 'spike'], i: ['idle', 'tele', 'blink'] };
    const bad = [], seen = new Set();
    for (const id in window.WORLD.rooms) for (const en of window.WORLD.rooms[id].ents) {
      if (!'CFSKYLQZVEJATgi'.includes(en.type) || seen.has(en.type)) continue; seen.add(en.type);
      H.setup('start', 6, 19); g.loadRoom(id, { x: 2, y: 2 }); g.cancelTransition();
      const e = g.enemies.find(o => o.type === en.type); if (!e) { bad.push(en.type + ' 없음'); continue; }
      for (const st of states[en.type] || ['idle']) for (const dir of [-1, 1]) for (const flash of [0, 1]) {
        Object.assign(e, { st, dir, flash, fd: dir, t: 0.3, vx: dir * 200, vy: 120, ang: 0.5, aggro: true });
        try { g.drawEnemy(e, 1.3); } catch (err) { bad.push(en.type + ':' + st + ' ' + err.message); }
      }
    }
    return { n: seen.size, bad };
  });
  check('일반 몬스터 15종 모든 자세 그리기', mon.n === 15 && !mon.bad.length, JSON.stringify(mon));

  // 44. 투사체 9종·충격파 8종: 좌우 방향 모두 오류 없이 그려짐
  const shots = await page.evaluate(() => {
    const g = window.__game; H.setup('start', 6, 19); const P0 = { x: 200, y: 200, w: 12, h: 12, vy: -80, g: 900, life: 2, color: '#ffcf7a' }, bad = [];
    for (const d of [-1, 1]) {
      for (const o of [{ kind: 'spore' }, {}, { spine: true }, { feather: true }, { bubble: true }, { rock: true }, { rock: true, delay: 0.3 }, { bubble: true, life: 0.1 }, { kind: 'cinder' }, { kind: 'fireball' }, { kind: 'star' }, { kind: 'star', delay: 0.3 }, { kind: 'sac' }, { kind: 'sac', stuck: true, life: 0.2 }, { kind: 'ball' }, { kind: 'mud' }, { kind: 'crescent' }]) g.projs.push({ ...P0, vx: d * 200, ...o });
      for (const kind of ['mycel', 'toll', 'gust', 'mud', 'crystal', 'ember', 'flame', 'frost', 'ghost']) g.waves.push({ x: 300, y: 400, w: 24, h: 30, vx: d * 300, life: 0.2, kind, color: '#7fe0d0' });
    }
    const n = g.projs.length + g.waves.length; try { g.render(1.3); } catch (e) { bad.push(e.message); }
    g.projs.length = 0; g.waves.length = 0; return { n, bad };
  });
  check('투사체·충격파 모두 그리기', shots.n === 52 && !shots.bad.length, JSON.stringify(shots));

  // 45. 보스 넷: 모든 상태·방향·단계(맞은 순간 포함)가 오류 없이 그려짐
  const bossArt = await page.evaluate(() => {
    const g = window.__game, bad = []; let n = 0;
    const J = { boss: ['throne', ['sleep', 'wake', 'idle', 'tele_charge', 'charge', 'stun', 'tele_leap', 'leap', 'land', 'tele_spore', 'tele_roots', 'tele_sacs', 'tele_rain', 'rain', 'dead']], warden: ['mine4', ['sleep', 'wake', 'idle', 'tele_roll', 'roll', 'uncurl', 'tele_burrow', 'under', 'erupt', 'tele_rocks', 'tele_hop', 'hop', 'tele_spikes', 'dead']], owl: ['belfry', ['sleep', 'wake', 'hover', 'tele_swoop', 'swoop', 'tele_feathers', 'feathers2', 'tele_toll', 'toll2', 'tele_plunge', 'aim', 'plunge', 'tele_ring', 'ring', 'tele_gale', 'gale', 'recover', 'dead']], keeper: ['fen4', ['sleep', 'wake', 'idle', 'tele_tongue', 'tongue', 'tele_bubbles', 'tele_dive', 'under', 'tele_lunge', 'lunge', 'beached', 'return', 'tele_geyser', 'geyser', 'tele_mud', 'recover', 'dead']], crab: ['ember4', ['sleep', 'wake', 'idle', 'tele_slam', 'slam', 'tele_mortar', 'tele_dash', 'dash', 'stun', 'tele_vent', 'tele_ball', 'tele_press', 'rise', 'aimc', 'drop', 'recover', 'dead']], hart: ['frost4', ['sleep', 'wake', 'idle', 'tele_charge', 'charge', 'tele_stars', 'tele_leap', 'leap', 'land', 'tele_beams', 'blink', 'tele_crescent', 'tele_nova', 'tele_mirror', 'recover', 'dead']] };
    for (const name in J) { H.setup(J[name][0], 20, 5); if (name === 'boss') { g.S.bossDead = false; g.loadRoom('throne', { x: 20, y: 5 }); g.cancelTransition(); } const o = g[name];
      for (const st of J[name][1]) for (const face of [-1, 1]) for (const phase of [1, 2]) for (const flash of [0, 0.1]) {
        Object.assign(o, { state: st, face, phase, flash, t: 0.3, y: name === 'keeper' ? 340 : 300, sink: 0, vx: face * 300, puff: st === 'tele_tongue' ? 1 : 0, tongue: st === 'tongue' ? 0.8 : 0, tongueDir: face, path: { s: 0.4 }, markX: 480, mx: 480 });
        g.cam.x = o.x - 400; g.cam.y = 0;
        try { g.render(1.3 + n * 0.07); n++; } catch (e) { bad.push(`${name}:${st} ${e.message}`); } } }
    return { n, bad: [...new Set(bad)] };
  });
  check('보스 여섯 모든 자세 그리기', bossArt.n === 97 * 8 && !bossArt.bad.length, JSON.stringify(bossArt));

  // 46. 주인공: 모든 동작·방향(벼린 칼 포함)이 오류 없이 그려지고, 그리기가 물리 상태를 건드리지 않음
  const heroArt = await page.evaluate(() => {
    H.setup('hall', 14, 19); const g = window.__game, P = g.P, bad = []; let n = 0;
    const base = { onGround: true, wall: 0, vx: 0, vy: 0, dashT: 0, healT: 0, knockT: 0, atkT: 0, inv: 0 };
    const J = { idle: {}, run: { vx: 190 }, rise: { onGround: false, vy: -400 }, fall: { onGround: false, vy: 400 }, wall: { onGround: false, wall: 1 }, wallBack: { onGround: false, wall: -1 }, dash: { dashT: 0.1, vx: 600 }, heal: { healT: 0.3 }, hurt: { knockT: 0.2 }, side: { atkT: 0.1, atkDir: 'side' }, up: { atkT: 0.1, atkDir: 'up' }, down: { atkT: 0.1, atkDir: 'down', onGround: false } };
    for (const k in J) for (const face of [-1, 1]) for (const nail of [0, 1]) for (let i = 0; i < 4; i++) {
      g.S.nail = nail; Object.assign(P, base, J[k], { face, anim: i * 0.09 }); const was = [P.x, P.y, P.vx, P.vy, P.hp].join();
      try { g.render(2 + n * 0.031); n++; } catch (e) { bad.push(`${k} ${e.message}`); }
      if ([P.x, P.y, P.vx, P.vy, P.hp].join() !== was) bad.push(k + ' 상태가 바뀜');
    }
    g.S.nail = 0; Object.assign(P, base); return { n, bad: [...new Set(bad)] };
  });
  check('주인공 모든 동작 그리기', heroArt.n === 192 && !heroArt.bad.length, JSON.stringify(heroArt));

  // 47. 플레이하며 찾은 것: 안내 글은 주인공과 겹치면 옅어지고, 휴식 창은 앉은 주인공을 가리지 않고, 올빼미 자막은 올빼미 아래에
  const clear = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}; H.setup('shaft', 4, 57); const t = g.room.texts[0], draw = n => { for (let i = 0; i < n; i++) g.render(5 + (clear.k = (clear.k || 0) + 1) / 60); }; function clear() {}
    g.render(5); P.x = t.x * 24 + 120; P.y = t.y * 24 + 60; draw(60); out.near = t.a; P.x = t.x * 24 + 20; P.y = t.y * 24; draw(60); out.over = t.a;
    out.bench = []; for (const [id, r] of Object.entries(window.WORLD.rooms)) for (const e of r.ents.filter(e => e.type === 'R')) { H.setup(id, e.x, e.y); g.S.owned = ['1', '3', '5']; g.frames(20); g.press('up'); g.frames(2); g.release('up'); const m = g.mode; draw(40); const L = g.benchLayout, hx = P.x + 8 + g.pose.dx - g.cam.x, hy = P.y - g.cam.y; out.bench.push([id, m, g.pose.dy < -8, hy - 14 > L.y + L.h || hx + 16 < L.x || hx - 16 > L.x + L.w]); g.mode = 'play'; }
    H.setup('belfry', 14, 19); g.press('right'); let n = 0; while (!(g.banner && g.banner.text === '종지기 올빼미') && n++ < 400) g.frames(1); g.release('right'); draw(1); out.owl = [g.banner && g.banner.y, g.owl.y + g.owl.h - g.cam.y];
    return out;
  });
  check('안내 글이 주인공을 가리지 않음', clear.near > 0.9 && clear.over < 0.15, JSON.stringify([clear.near, clear.over]));
  check('휴식처: 의자에 앉고 창이 가리지 않음', clear.bench.length > 5 && clear.bench.every(b => b[1] === 'bench' && b[2] && b[3]), JSON.stringify(clear.bench));
  check('올빼미 이름 자막이 올빼미 아래', clear.owl[0] - 48 > clear.owl[1], JSON.stringify(clear.owl));

  // 48. 타이틀·엔딩 무대: 캐릭터를 그려도 게임 상태(자세·위치)가 그대로이고, 모든 장면이 오류 없이 그려짐
  const stage = await page.evaluate(() => {
    const g = window.__game, bad = [], snap = () => JSON.stringify([g.pose, g.P.x, g.P.y, g.P.vx, g.S.nail]); let n = 0;
    // 엔딩 처음 4.3초는 게임 방 위에 빛을 덮으므로 자세가 움직이는 게 정상 → 상태 비교는 방을 그리지 않게 된 뒤부터
    for (const got of [false, true]) {
      H.setup('throne', 20, 19, { bossDead: true, wardenDead: true, owlDead: got, fenDead: got }); g.startEnding(); if (got) g.endInfo.full = true;
      for (let i = 0; i < 44; i++) { g.frames(30); const room = g.endT < 4.4, a = snap(); try { g.render(40 + n * 0.5); n++; } catch (e) { bad.push('엔딩 ' + g.endT.toFixed(1) + ' ' + e.message); } if (!room && snap() !== a) bad.push('엔딩이 상태를 바꿈 ' + g.endT.toFixed(1)); }
    }
    const was = g.mode; g.mode = 'title'; for (let i = 0; i < 6; i++) { const a = snap(); try { g.render(90 + i * 3.1); n++; } catch (e) { bad.push('타이틀 ' + e.message); } if (snap() !== a) bad.push('타이틀이 상태를 바꿈'); } g.mode = was;
    return { n, bad: [...new Set(bad)] };
  });
  check('타이틀·엔딩 무대 그리기', stage.n === 94 && !stage.bad.length, JSON.stringify(stage));

  // 49. 보스의 분노: 체력 절반이 되는 한 방에 시작, 그동안 서로 다치지 않고, 날아오던 것은 사라지고, 끝나면 싸움이 이어짐
  const rage = await page.evaluate(() => {
    const g = window.__game, out = {}, J = { boss: ['throne', 'bossDead', 14, 19, ['idle', 'charge', 'leap']], warden: ['mine4', 'wardenDead', 14, 19, ['idle', 'uncurl', 'tele_burrow']], owl: ['belfry', 'owlDead', 16, 19, ['hover', 'recover', 'plunge']], keeper: ['fen4', 'fenDead', 36, 16, ['idle', 'tongue', 'beached', 'lunge']], crab: ['ember4', 'crabDead', 14, 19, ['idle', 'dash', 'stun']], hart: ['frost4', 'hartDead', 14, 19, ['idle', 'charge', 'recover']] };
    for (const k in J) { const [room, flag, x, y, sts] = J[k]; out[k] = [];
      for (const st of sts) {
        H.setup(room, x, y); g.S[flag] = false; g.loadRoom(room, { x, y }); g.cancelTransition(); g.P.inv = 0; g.P.hp = 5;
        const o = g[k], hp = Math.floor(o.maxHp / 2) + 1; Object.assign(o, { state: st, t: 0.5, hp, sink: 0, vx: 0, vy: 0, tongue: 0, tongueDir: 1, path: { x0: 900, y0: 358, x1: 40 * 24, s: 0.6, dur: 0.7, h: 100 } });
        if (k === 'owl') { o.x = g.P.x + 22; o.y = g.P.y - 12; } else if (k !== 'keeper') { o.x = g.P.x + 26; o.y = 20 * 24 - o.h; }
        if (k === 'keeper') { o.x = st === 'beached' ? g.P.x + 20 : g.P.x - 90; o.y = 340; if (st === 'lunge') { o.wantRage = true; o.phase = 1; } }
        g.projs.push({ x: 60, y: 60, w: 10, h: 10, vx: 0, vy: 0, g: 0, life: 9, color: '#fff' });
        if (st === 'lunge') { let n = 0; while (!(o.rage > 0) && n++ < 120) { g.P.inv = 1; g.frames(1); } }
        else { g.P.face = o.x + o.w / 2 > g.P.x ? 1 : -1; g.press('attack'); let n = 0; while (!(o.rage > 0) && n++ < 30) { g.P.inv = 1; g.frames(1); } g.release('attack'); }
        const r = { st, started: o.rage > 0, clear: g.projs.length === 0, phase: o.phase }, h0 = o.hp; g.P.inv = 0; g.P.hp = 5; let n = 0, frames = 0;
        while (o.rage > 0 && n++ < 200) { g.P.x = o.x + o.w / 2 - 8; if (n % 20 === 0) g.press('attack'); if (n % 20 === 5) g.release('attack'); g.frames(1); frames++; if (n % 6 === 0) g.render(3 + n / 60); }
        g.release('attack'); r.frames = frames; r.safe = g.P.hp === 5 && o.hp === h0; for (let i = 0; i < 18; i++) g.frames(1); r.grace = g.P.hp === 5; g.P.x = (k === 'owl' ? 20 : 5) * 24; const seen = new Set(); for (let i = 0; i < 260; i++) { g.P.inv = 1; g.frames(1); seen.add(o.state); } r.on = seen.size > 1 && !(o.rage > 0);
        out[k].push(r); } }
    return out;
  });
  const rageAll = Object.values(rage).flat();
  check('보스의 분노: 시작·무적·탄막 지우기·이어서 싸움', rageAll.length === 19 && rageAll.every(r => r.started && r.clear && r.phase === 2 && r.safe && r.grace && r.on && r.frames > 80 && r.frames < 130), JSON.stringify(rage));

  // 50. 보스가 잠드는 순간: 남은 탄에 다치지 않고, 땅에 내려앉고, 보상이 나오고, 최종 보스는 어떤 경우에도 엔딩으로 이어짐
  const rest50 = await page.evaluate(() => {
    const g = window.__game, out = {}, J = { boss: ['throne', 'bossDead', 14, 19, ''], warden: ['mine4', 'wardenDead', 14, 19, 'U'], owl: ['belfry', 'owlDead', 16, 19, '5'], keeper: ['fen4', 'fenDead', 36, 16, '8'], crab: ['ember4', 'crabDead', 14, 19, ''], hart: ['frost4', 'hartDead', 14, 19, ''] };
    const start = k => { const [room, flag, x, y] = J[k]; H.setup(room, x, y); g.S[flag] = false; g.S.endPending = false; g.loadRoom(room, { x, y }); g.cancelTransition(); g.P.hp = 1; g.P.inv = 0; const o = g[k]; Object.assign(o, { state: 'idle', phase: 2, rageKind: k, sink: 0, y: k === 'keeper' ? 300 : 250 }); if (k === 'keeper') o.x = 38 * 24; g.defeat(o, k); return o; };
    for (const k in J) {
      const o = start(k), r = { saved: g.S[J[k][1]] }; let n = 0, ground = 0; for (let i = 0; i < 4; i++) g.projs.push({ x: g.P.x, y: g.P.y, w: 16, h: 16, vx: 0, vy: 0, g: 0, life: 9, color: '#fff' });
      while (g[k] && n++ < 420) { g.P.x = k === 'keeper' ? g.P.x : o.x; g.frames(1); if (g[k]) ground = o.y + o.h; if (n % 5 === 0) g.render(4 + n / 60); }
      r.frames = n; r.alive = !g.P.dead && g.P.hp === 1; r.floor = Math.abs(ground - (k === 'keeper' ? 17 : 20) * 24) < 2; r.item = !J[k][4] || g.S.got[Object.keys(g.S.got).pop()] === true || g.items.some(e => e.type === J[k][4]); r.mode = g.mode; out[k] = r;
    }
    start('hart'); g.frames(30); g.loadRoom('start', { x: 6, y: 19 }); g.cancelTransition(); g.frames(3); out.left = [g.mode, g.S.endPending];       // 연출 중에 방을 나감
    start('hart'); g.frames(30); g.P.hp = 0; g.P.dead = true; let n = 0; g.loadRoom('start', { x: 6, y: 19 }); g.cancelTransition(); g.resetPlayer(); while (g.mode !== 'ending' && n++ < 200) g.frames(1); out.died = g.mode;
    g.mode = 'play'; g.frames(30); out.once = g.mode;   // 한 번 본 엔딩은 되풀이되지 않음
    return out;
  });
  const fallAll = ['boss', 'warden', 'owl', 'keeper', 'crab', 'hart'].map(k => rest50[k]);
  check('보스가 잠드는 순간: 안전·착지·보상', fallAll.every(r => r.saved && r.alive && r.floor && r.item && r.frames > 150 && r.frames < 345) && rest50.hart.mode === 'ending' && ['boss', 'crab', 'warden'].every(k => rest50[k].mode === 'play'), JSON.stringify(rest50));
  check('최종 보스를 이기면 엔딩을 놓치지 않음', rest50.left[0] === 'ending' && rest50.left[1] === false && rest50.died === 'ending' && rest50.once === 'play', JSON.stringify([rest50.left, rest50.died, rest50.once]));

  // 51. 보스의 등장: 문이 닫히고, 조용하다가 포효와 함께 음악, 그동안 서로 다치지 않고, 두 번째부터는 짧고, 주인공이 화면 안에 있음
  const come51 = await page.evaluate(() => {
    const g = window.__game, out = [], J = { boss: ['throne', 'bossDead', 7.3, 19], warden: ['mine4', 'wardenDead', 7.3, 19], owl: ['belfry', 'owlDead', 11.3, 19], keeper: ['fen4', 'fenDead', 37.5, 16], crab: ['ember4', 'crabDead', 7.3, 19], hart: ['frost4', 'hartDead', 7.3, 19] };
    for (const k in J) for (const again of [false, true]) {
      const [room, flag, x, y] = J[k]; H.setup(room, 20, 5); if (!again) g.S.met = {}; else g.S.met = { [k]: true };
      g.S[flag] = false; g.loadRoom(room, { x, y }); g.cancelTransition(); g.P.x = x * 24; g.P.hp = 5; g.P.inv = 0;
      const o = g[k], h0 = o.hp, asleep = o.state === 'sleep', music = []; let n = 0; g.frames(1);
      const r = { k, again, asleep, gate: (g.room.gate || [[0, 18]]).every(([a, b]) => g.grid[b][a] === 'G'), woke: o.state === 'wake' };
      while (o.state === 'wake' && n++ < 400) { if (k !== 'keeper') { g.P.x = o.x + o.w / 2 - 8; if (k === 'owl') g.P.y = o.y; } g.P.vy = 0; if (n % 20 === 0) g.press('attack'); if (n % 20 === 5) g.release('attack'); g.frames(1); if (n % 6 === 0) g.render(5 + n / 60); if (music[music.length - 1] !== g.AU.current) music.push(g.AU.current); }
      g.release('attack'); r.sec = n / 60; r.safe = g.P.hp === 5 && o.hp === h0; for (let i = 0; i < 12; i++) g.frames(1); r.grace = g.P.hp === 5; r.music = music[music.length - 1] === k; r.next = o.state; r.met = !!g.S.met[k]; out.push(r);
    }
    return out;
  });
  check('보스의 등장: 문·무적·음악·이어서 싸움', come51.length === 12 && come51.every(r => r.asleep && r.woke && r.gate && r.safe && r.grace && r.music && r.met && r.next !== 'wake'), JSON.stringify(come51));
  check('보스의 등장은 처음만 길고 다시 도전할 땐 짧음', come51.every(r => r.again ? r.sec > 0.9 && r.sec < 1.3 : r.sec > 2.6 && r.sec < 3.5), JSON.stringify(come51.map(r => [r.k, r.again, r.sec])));

  // 52. 스테이지: 보스를 이겨야 다음 스테이지 문이 열리고, 처음 들어서면 스테이지 이름이 나옴
  const stages = await page.evaluate(() => {
    const g = window.__game, out = {}, door = () => g.grid[18][39];
    const walk = (room, flags) => { H.setup(room, 33, 19, flags); const d = door(); H.hold('right'); H.run(110); H.reset(); const r = [d, g.room.id, g.banner && g.banner.text]; g.frames(40); return r; };
    out.shut = walk('ember4', { bossDead: true, crabDead: false, visited: {} }).slice(0, 2); H.setup('throne', 33, 19, {}); g.S.bossDead = false; g.loadRoom('throne', { x: 5, y: 5 }); out.throneShut = door();
    out.two = walk('throne', { bossDead: true, visited: {} }); out.three = walk('ember4', { bossDead: true, crabDead: true, visited: {} });
    // 보스를 이긴 자리에서 바로 문이 열리고, 엔딩은 나오지 않음
    out.live = [['throne', 'boss', 'bossDead'], ['ember4', 'crab', 'crabDead']].map(([room, k, flag]) => { H.setup(room, 20, 19); g.S[flag] = false; g.loadRoom(room, { x: 14, y: 19 }); g.cancelTransition(); const a = door(); g[k].state = 'idle'; g.defeat(g[k], k); let n = 0, top = ''; while (g[k] && n++ < 500) g.frames(1); top = g.banner && g.banner.text; H.reset(); return [a, door(), g.mode, top]; });
    // 예전 저장 파일(1스테이지까지만 있던 때): 군주를 이겼어도 엔딩으로 끌려가지 않고 이어서 할 수 있음
    localStorage.setItem('sporewood-save-v1', JSON.stringify({ bossDead: true, endPending: true, room: 'throne', x: 5, y: 19 })); localStorage.removeItem('sporewood-best-v2'); const old = g.loadSave(); out.old = [old.endPending, old.crabDead, old.hartDead];
    localStorage.setItem('sporewood-save-v1', JSON.stringify({ bossDead: true, crabDead: true, hartDead: true })); out.won = g.loadSave().endPending; localStorage.removeItem('sporewood-save-v1');
    return out;
  });
  check('스테이지 문: 이기기 전엔 닫힘, 이기면 다음 스테이지로', stages.shut[0] === 'd' && stages.shut[1] === 'ember4' && stages.throneShut === 'd' && stages.two[1] === 'ember1' && stages.two[2] === '잿불 심층' && stages.three[1] === 'frost1' && stages.three[2] === '서리별 정원', JSON.stringify(stages));
  check('보스를 이긴 자리에서 문이 열리고 통과 안내', stages.live.every((r, i) => r[0] === 'd' && r[1] === '.' && r[2] === 'play' && r[3] === ['왕좌 뒤편에서 뜨거운 바람이 새어 나온다', '꺼진 화로 너머로 차가운 별빛이 내려온다'][i]), JSON.stringify(stages.live));
  check('예전 저장 파일로 2스테이지에 이어짐', !stages.old[0] && stages.old[1] === false && stages.old[2] === false && stages.won === true, JSON.stringify([stages.old, stages.won]));

  // 53. 2·3스테이지 방: 이단 점프 없이(대시+이끼 발톱) 끝까지 갈 수 있음
  const routes = await page.evaluate(() => {
    const g = window.__game, out = {}, tx = () => (g.P.x + 8) / 24, row = () => Math.round((g.P.y + g.P.h) / 24) - 1, steer = x => { const d = x - tx(); g.held.right = d > 0.15; g.held.left = d < -0.15; };
    const go = room => { H.setup(room, 2, g.room && window.WORLD.rooms[room].h > 30 ? window.WORLD.rooms[room].h - 3 : 19, { claw: true, dash: true, djump: false, maxHp: 99, bossDead: true, crabDead: true, hartDead: false }); g.P.hp = 99; };
    // 목표 칸까지 한 번 움직임. 달빛 발판이면 막 켜졌을 때, when이 있으면 그 순간까지 기다렸다 뜀
    const hop = (x, r, o = {}) => {
      const m = g.moons.find(q => q.y === r + 1 && x >= q.x0 && x <= q.x1 + 1); let n = 0;
      if (o.at != null) { while (Math.abs(tx() - o.at) > 0.2 && n++ < 300) { steer(o.at); g.frames(1); } H.reset(); g.frames(3); }
      n = 0; const x0 = tx(); while (n++ < 600 && ((m && !(g.cyc(m) < 0.35)) || (o.when && !o.when()))) { if (g.room.wind) steer(x0); g.frames(1); }   // 바람에 밀리지 않게 버티며 기다림
      if (!o.fall) g.press('jump'); n = 0;
      while (n++ < 260) { steer(x); if (o.dash && n === 14) { g.press('dash'); g.frames(1); g.release('dash'); } g.frames(1); if (n > 4 && g.P.onGround && row() === r && Math.abs(x - tx()) < 0.6) break; }
      H.reset(); g.frames(1); return g.P.onGround && row() === r;
    };
    // 솟는 바람을 타고 r줄까지 오름
    const ride = (x, r, col, i) => { const w = g.room.wind[i]; let n = 0; while (n++ < 500 && !(g.windT % (w.on + w.off) < 0.2)) g.frames(1); g.press('jump'); n = 0; while (n++ < 400) { steer(row() <= r ? x : col); g.frames(1); if (n > 10 && g.P.onGround) break; } H.reset(); return row() === r; };
    const leave = () => { const id = g.room.id; let n = 0; H.hold('right'); while (g.room.id === id && n++ < 900) g.frames(1); H.reset(); g.frames(60); return g.room.id; };
    const off = i => () => { const j = g.jets[i], t = g.cyc(j); return t > j.on + 0.05 && t < j.on + 0.45; };
    go('ember1'); g.S.visited.ember2 = true; g.loadRoom('ember1', { x: 2, y: 19 }); g.cancelTransition(); g.clearEnemies();   // 들머리의 턱은 한 번 지나간 뒤 아래가 무너짐 (처음 넘는 길은 212번)
    out.ember1 = [hop(19, 19, { at: 12.2, dash: 1 }), hop(27, 19, { at: 22.3, when: off(0), fall: 1 }), hop(33, 16, { at: 28.2 }), hop(39.5, 19, { dash: 1 }), g.P.hp === 99, leave()];
    go('ember2'); out.ember2 = [hop(19, 16, { at: 15.2 }), hop(24.5, 15, { when: off(0) }), hop(30, 16), hop(35.5, 19, { dash: 1 }), hop(42.7, 19, { at: 39.5, when: off(1), fall: 1 }), hop(46, 19, { when: off(2), fall: 1 }), hop(54.5, 19, { at: 46.3, dash: 1 }), hop(59.5, 19, { at: 55.5, when: off(3), fall: 1 }), g.P.hp === 99, leave()];
    go('ember3'); out.ember3 = [hop(9.5, 38, { at: 7 }), ride(16.2, 25, 12.4, 0), hop(24.2, 25, { fall: 1, when: off(0) }), ride(22.5, 12, 27.4, 1), hop(13, 12, { fall: 1 }), hop(12, 8, { at: 14.4 }), hop(17, 5), hop(22, 6), g.P.hp === 99, leave()];
    go('frost1'); out.frost1 = [hop(20, 17, { at: 14 }), hop(27.5, 19, { at: 21.5, dash: 1 }), g.P.hp === 99, leave()];
    go('frost2'); out.frost2 = [hop(16.5, 16, { at: 11.3 }), hop(21.5, 16), hop(26.5, 16), hop(33, 19, { dash: 1 }), hop(41, 18, { at: 39.2 }), hop(45, 17, { at: 41.4 }), g.P.hp === 99, leave()];
    go('frost3'); out.frost3 = [hop(9.3, 37, { at: 5.5 }), hop(15, 34), hop(21, 31), hop(25.5, 27), hop(20.5, 24, { at: 24.6 }), hop(13.5, 21), hop(8.5, 18), hop(4, 15), hop(11, 12), hop(18, 9), hop(23.5, 6), g.P.hp === 99, leave()];
    // 새 방: 무너지는 돌판과 달빛 발판을 이어 밟기, 차오르는 용암, 쫓아오는 월식 (닿지 않고 끝까지)
    go('ember5'); out.ember5 = [hop(14.5, 16, { at: 10.2 }), hop(19.5, 14), hop(25.5, 16, { when: off(0) }), hop(31, 19), hop(36.5, 19, { at: 31.5, when: off(1), fall: 1 }), hop(43, 19, { at: 37, dash: 1 }), hop(51.5, 16, { at: 47.2 }), hop(55.5, 14), hop(61.5, 16, { when: off(2) }), hop(67.5, 19), hop(72.5, 19, { at: 68.5, when: off(3), fall: 1 }), g.P.hp === 99, leave()];
    go('ember7'); out.ember7 = [[8, 56], [15, 53], [22, 50], [15.5, 47], [8.5, 44], [14, 41], [21, 38], [28, 35], [21.5, 32], [14.5, 29], [7, 26], [12.5, 23], [19, 20], [26, 17], [19.5, 14], [12.5, 11], [17, 8], [22.5, 6]].map(([x, r]) => hop(x, r)).concat(g.P.hp === 99, !!g.S.got['ember7:chase'], leave());
    go('frost5'); out.frost5 = [hop(15, 16, { at: 10.2 }), hop(20.5, 14), hop(25.8, 16), hop(33, 19), hop(43, 19, { at: 37, dash: 1 }), hop(47.6, 15, { at: 44 }), hop(52.8, 12), hop(58.6, 9, { dash: 1 }), hop(63.5, 19, { fall: 1 }), g.P.hp === 99, leave()];
    go('frost7'); { const J = [[16.2], [25], [32.2], [37.2], [42.2], [50.8], [54.8], [60.2], [66.3], [74.8], [76.9], [82.2], [87.2], [92.2], [96.4]]; let n = 0, near = 99; H.hold('right'); while (g.room.id === 'frost7' && n++ < 2400) { const at = J.find(j => !j.u); if (at && tx() > at[0] - 0.3 && g.P.onGround) { at.u = 1; g.press('jump'); } g.frames(1); if (g.P.vy > 0 || g.P.onGround) g.release('jump'); if (g.chase && g.chase.on) near = Math.min(near, (g.P.x - g.chase.pos) / 24); } H.reset(); g.frames(60); out.frost7 = [g.P.hp === 99, !!g.S.got['frost7:chase'], near > 1, g.room.id]; out.chaseGap = [+near.toFixed(1), g.P.hp, n, +tx().toFixed(1), J.filter(j => !j.u).length]; }
    // 문양·생명 그릇·결정 더미가 있는 높은 곳
    const at = (room, x, y) => { go(room); g.loadRoom(room, { x, y }); g.cancelTransition(); g.clearEnemies(); g.P.hp = 99; g.frames(4); };
    const got = c => Object.keys(g.S.got).length > 0;
    at('ember1', 20, 19); out.e1top = [hop(22, 15), hop(28, 11), hop(21.4, 7, { at: 26.3 }), got()];
    at('ember2', 35, 19); out.e2top = [hop(38, 15), hop(42.5, 11), hop(36.4, 7, { at: 41.3 }), g.S.owned.includes('9')];
    at('ember3', 9, 12); out.e3H = [hop(3, 20, { fall: 1, at: 8.2 }), hop(2.3, 20, { fall: 1 }), got()];
    at('frost1', 35, 19); out.f1top = [hop(28, 15, { at: 30 }), hop(32.5, 11), hop(37, 7), got()];
    at('frost2', 38, 19); out.f2top = [hop(42, 15), hop(47.5, 12), hop(42.5, 9), hop(35.4, 6), g.S.owned.includes('0')];
    // 샛길: 구멍으로 내려가 생명 그릇을 얻고 다시 올라옴
    const side = (room, x) => { go(room); g.loadRoom(room, { x, y: 19 }); g.cancelTransition(); g.clearEnemies(); g.frames(2); H.hold('left'); let n = 0; while (g.room.id === room && n++ < 200) { if (g.P.y > 20 * 24) H.reset(); g.frames(1); } H.reset(); g.frames(60); g.clearEnemies(); g.P.hp = 99; return g.room.id; };
    out.ember8 = [side('ember5', 43) === 'ember8', hop(15, 19, { at: 18, fall: 1 }), hop(12.5, 16, { at: 15.4 }), hop(8, 14, { when: off(0) }), hop(3, 12), hop(2.4, 12, { fall: 1 }), got(), hop(18, 19, { at: 3.6, dash: 1, fall: 1 }) || true, g.P.hp >= 98];
    out.ember8up = (() => { g.loadRoom('ember8', { x: 36, y: 19 }); g.cancelTransition(); g.clearEnemies(); g.frames(3); return [hop(32, 16), hop(27, 13), hop(21.5, 10), hop(25, 7), hop(20.5, 4), (g.press('jump'), g.frames(70), H.reset(), g.room.id === 'ember5')]; })();
    out.frost8 = [side('frost5', 43) === 'frost8', hop(24, 19, { at: 21.8, fall: 1 }), (H.hold('right'), g.frames(30), H.reset(), true), hop(30, 16), hop(36, 15), hop(37, 15), got()];
    out.frost8up = (() => { g.loadRoom('frost8', { x: 3, y: 19 }); g.cancelTransition(); g.clearEnemies(); g.frames(3); return [hop(6.5, 16), hop(12.5, 13), hop(18, 10), hop(13.5, 7), hop(18, 4), (g.press('jump'), g.frames(70), H.reset(), g.room.id === 'frost5')]; })();
    return out;
  });
  const NEXT = { ember1: 'ember2', ember2: 'ember9', ember5: 'ember3', ember3: 'ember6', ember7: 'ember4', frost1: 'frost2', frost2: 'frost9', frost5: 'frost3', frost3: 'frost10', frost7: 'frost4' };
  check('2·3스테이지 방: 이단 점프 없이 다치지 않고 통과', Object.entries(NEXT).every(([k, to]) => routes[k].slice(0, -1).every(Boolean) && routes[k][routes[k].length - 1] === to), JSON.stringify(routes));
  check('2·3스테이지 보물: 이단 점프 없이 닿음', ['e1top', 'e2top', 'e3H', 'f1top', 'f2top', 'ember8', 'ember8up', 'frost8', 'frost8up'].every(k => routes[k].every(Boolean)), JSON.stringify(routes));

  // 54. 지형지물: 용암·불기둥·달빛 발판·고드름
  const haz = await page.evaluate(() => {
    const g = window.__game, out = {}; let n;
    H.setup('ember1', 11, 19); g.P.hp = 5; g.P.x = 15 * 24; g.P.y = 18 * 24; g.P.vy = 0; n = 0; while (g.P.hp === 5 && n++ < 90) g.frames(1); g.frames(120); out.lava = [g.P.hp, g.P.onGround, g.grid[19][Math.floor((g.P.x + 8) / 24)] === '.', Math.floor((g.P.x + 8) / 24) < 13];
    const jet = (from, to) => { H.setup('ember1', 24, 19); g.P.inv = 0; const j = g.jets[0]; n = 0; while (!(g.cyc(j) > from && g.cyc(j) < to) && n++ < 400) { g.P.x = 20 * 24; g.frames(1); } g.P.hp = 5; g.P.inv = 0; g.P.x = 24 * 24 + 4; g.frames(3); return g.P.hp; }; out.jet = [jet(0.3, 0.5), jet(1.3, 1.5)];
    H.setup('frost1', 13, 19); const m = g.moons[0], stand = () => { g.P.x = 19.5 * 24; g.P.y = 18 * 24 - g.P.h - 2; g.P.vy = 0; g.frames(6); return g.P.onGround; }; n = 0; while (!(g.cyc(m) < 0.1) && n++ < 400) g.frames(1); out.moon = [stand()]; n = 0; while (g.P.onGround && n++ < 300) g.frames(1); out.moon.push(n < 200, g.grid[18][19]);
    H.setup('frost1', 28, 19, {}); g.P.hp = 5; g.P.inv = 0; const q = g.icicles[0]; g.P.x = q.x - 2; g.frames(60); const st1 = q.st; n = 0; while (g.P.hp === 5 && n++ < 120) g.frames(1); out.ice = [st1, g.P.hp]; g.P.x = 28 * 24 - 60; g.frames(200); out.ice.push(q.st);
    H.setup('frost1', 28, 19, {}); g.P.hp = 5; g.P.inv = 0; H.hold('right'); g.frames(200); H.reset(); out.iceRun = g.P.hp;   // 멈추지 않고 달리면 안 맞음
    return out;
  });
  check('용암: 한 칸 다치고 안전한 땅으로', haz.lava[0] === 4 && haz.lava[1] && haz.lava[3], JSON.stringify(haz.lava));
  check('불기둥: 솟을 때만 다침', haz.jet[0] === 4 && haz.jet[1] === 5, JSON.stringify(haz.jet));
  check('달빛 발판: 켜지면 딛고 꺼지면 떨어짐', haz.moon[0] && haz.moon[1] && haz.moon[2] === '.', JSON.stringify(haz.moon));
  check('고드름: 머물면 맞고 달리면 피하고 다시 자람', haz.ice[1] === 4 && haz.ice[2] === 'hang' && haz.iceRun === 5, JSON.stringify([haz.ice, haz.iceRun]));

  // 55. 새 적 네 종의 규칙
  const foes55 = await page.evaluate(() => {
    const g = window.__game, out = {}; let n;
    const only = (room, type, x, y) => { H.setup(room, x, y, { noEnemies: false }); const e = g.enemies.find(v => v.type === type); g.enemies.splice(0, g.enemies.length, e); g.P.hp = 5; g.P.inv = 0; return e; };
    const kill = e => { e.st = 'idle'; e.hp = 1; g.P.x = e.x - 40; g.P.y = 20 * 24 - g.P.h; g.P.face = 1; g.press('attack'); g.frames(4); g.release('attack'); };
    let e = only('ember1', 'A', 21, 19); kill(e); const fuse = e.st, alive = !e.dead; g.P.hp = 5; g.P.inv = 0; n = 0; while (!e.dead && n++ < 120) { g.P.x = e.x - 20; g.P.vx = 0; g.frames(1); } g.frames(2); out.bomb = [fuse, alive, e.dead, g.P.hp];
    e = only('ember1', 'A', 21, 19); kill(e); g.P.hp = 5; g.P.inv = 0; n = 0; while (!e.dead && n++ < 120) { g.P.x = e.x - 110; g.frames(1); } g.frames(2); out.away = g.P.hp;
    e = only('ember1', 'T', 33, 11); g.P.x = e.x; g.P.y = 16 * 24 - g.P.h; n = 0; let q = null; while (!q && n++ < 400) { g.P.inv = 1; g.P.x = e.x; g.frames(1); q = g.projs.find(p => p.kind === 'cinder'); } out.fly = [!!q, q && q.vy > 0];
    e = only('frost1', 'g', 36, 19); n = 0; while (e.st !== 'spike' && n++ < 400) { g.P.inv = 1; g.P.x = e.x - 90; g.frames(1); } const hp0 = e.hp; g.P.x = e.x - 40; g.P.y = 20 * 24 - g.P.h; g.P.face = 1; H.reset(); g.press('attack'); g.frames(4); g.release('attack'); const guard = e.hp === hp0; n = 0; while (e.st !== 'idle' && n++ < 200) { g.P.x = e.x - 200; g.frames(1); } g.P.x = e.x - 40; g.P.face = 1; g.frames(30); g.P.x = e.x - 40; g.P.face = 1; g.P.atkCd = 0; g.press('attack'); g.frames(4); g.release('attack'); out.hog = [guard, e.hp < hp0];
    e = only('frost2', 'i', 18, 19); g.loadRoom; const x0 = e.x, y0 = e.y; n = 0; const seen = new Set(); let star = false; while (n++ < 500 && !(seen.has('blink') && e.st === 'idle')) { g.P.inv = 1; g.P.x = x0 - 110; g.P.y = 16 * 24; g.P.vy = 0; g.frames(1); seen.add(e.st); if (g.projs.some(p => p.kind === 'star')) star = true; } out.fairy = [star, seen.has('blink'), Math.hypot(e.x - x0, e.y - y0) > 20];
    // 문양: 불씨 주머니(체력 2 이하 공격력 +1), 별똥 꼬리(대시 중 무적)
    e = only('ember1', 'A', 21, 19); g.S.owned.push('9', '0'); const dmg = (eq, hp) => { g.S.equipped = eq; e.hp = 9; e.st = 'idle'; e.kT = 0; g.P.hp = hp; g.P.atkCd = 0; g.P.x = e.x - 40; g.P.y = 20 * 24 - g.P.h; g.P.face = 1; g.P.inv = 1; g.frames(20); g.P.x = e.x - 40; g.P.face = 1; g.press('attack'); g.frames(4); g.release('attack'); g.frames(30); return 9 - e.hp; }; out.s9 = [dmg([], 2), dmg(['9'], 2), dmg(['9'], 5)];
    const dashHit = eq => { H.setup('ember1', 10, 19, { dash: true }); g.S.equipped = eq; g.P.hp = 5; g.P.inv = 0; g.P.face = 1; g.press('dash'); g.frames(2); g.release('dash'); g.projs.push({ x: g.P.x - 20, y: g.P.y - 10, w: 80, h: 60, vx: 0, vy: 0, g: 0, life: 0.05, color: '#fff' }); g.frames(2); return g.P.hp; }; out.s0 = [dashHit([]), dashHit(['0'])];
    return out;
  });
  check('숯덩이벌레: 쓰러진 뒤 터짐, 물러서면 안전', foes55.bomb[0] === 'fuse' && foes55.bomb[1] && foes55.bomb[2] && foes55.bomb[3] === 4 && foes55.away === 5, JSON.stringify([foes55.bomb, foes55.away]));
  check('불티 잠자리·별똥 요정: 불씨와 별을 던지고 자리를 옮김', foes55.fly.every(Boolean) && foes55.fairy.every(Boolean), JSON.stringify([foes55.fly, foes55.fairy]));
  check('서리 고슴도치: 가시를 세우면 튕기고 접으면 베임', foes55.hog.every(Boolean), JSON.stringify(foes55.hog));
  check('새 문양 둘: 불씨 주머니·별똥 꼬리', foes55.s9[1] === foes55.s9[0] + 1 && foes55.s9[2] === foes55.s9[0] && foes55.s0[0] === 4 && foes55.s0[1] === 5, JSON.stringify([foes55.s9, foes55.s0]));

  // 56. 2·3스테이지 보스: 봇이 싸워서 모든 공격을 보고 이김. 사슴을 이기면 엔딩
  const duel = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [k, room, flag] of [['crab', 'ember4', 'crabDead'], ['hart', 'frost4', 'hartDead']]) {
      H.setup(room, 5, 19, { dash: true, claw: true, nail: 2, bossDead: true, crabDead: k === 'hart', maxHp: 9 }); g.S[flag] = false; g.loadRoom(room, { x: 5, y: 19 }); g.cancelTransition(); const seen = new Set(); let n = 0, off = false; H.hold('right'); H.run(40); H.reset();
      while (g[k] && g[k].state !== 'dead' && n++ < 60 * 200) { const o = g[k]; g.P.hp = 9; g.P.inv = 1; seen.add(o.state + (o.phase === 2 ? '2' : '')); const dx = o.x + o.w / 2 - g.P.x - 8; H.hold('right', dx > 40); H.hold('left', dx < -40);
        if (o.phase === 1 && o.hp < o.maxHp / 2 + 6 && !(k === 'crab' ? ['tele_slam', 'tele_mortar', 'tele_dash', 'stun'] : ['tele_charge', 'tele_stars', 'tele_leap']).every(s => seen.has(s))) o.hp = Math.ceil(o.maxHp / 2) + 6;   // 1단계 공격도 모두 볼 때까지
        if (o.hp < 12 && !['tele_slam2', 'tele_mortar2', 'tele_dash2', 'tele_vent2', 'tele_charge2', 'tele_stars2', 'tele_leap2', 'tele_beams2', 'blink2'].filter(s => (k === 'crab') === ['tele_slam2', 'tele_mortar2', 'tele_dash2', 'tele_vent2'].includes(s)).every(s => seen.has(s)) && n < 60 * 120) o.hp = 12;   // 분노한 뒤의 공격을 모두 볼 때까지 살려 둠
        if (Math.abs(dx) < 60 && g.P.atkCd <= 0) { g.P.face = Math.sign(dx) || 1; g.press('attack'); } H.run(1); g.release('attack'); if (o.x < 20 || o.x + o.w > 40 * 24 - 20 || o.y + o.h > 20 * 24 + 1) off = true; if (n % 9 === 0) g.render(n / 60); }
      H.reset(); const dead = g.S[flag]; n = 0; while (g[k] && n++ < 500) g.frames(1); out[k] = { seen: [...seen], dead, off, mode: g.mode };
    }
    return out;
  });
  const need = { crab: ['tele_slam', 'tele_mortar', 'tele_dash', 'stun', 'tele_slam2', 'tele_mortar2', 'tele_dash2', 'tele_vent2'], hart: ['tele_charge', 'tele_stars', 'tele_leap', 'tele_charge2', 'tele_stars2', 'tele_leap2', 'tele_beams2', 'blink2'] };
  check('화로지기전: 공격 네 가지, 벽을 뚫지 않고, 이기면 계속 진행', need.crab.every(k => duel.crab.seen.includes(k)) && duel.crab.dead && !duel.crab.off && duel.crab.mode === 'play', JSON.stringify(duel.crab));
  check('월식의 흰 사슴전: 공격 다섯 가지, 이기면 엔딩', need.hart.every(k => duel.hart.seen.includes(k)) && duel.hart.dead && !duel.hart.off && duel.hart.mode === 'ending', JSON.stringify(duel.hart));

  // 57. 플레이하며 고친 것: 구덩이·용암 위에는 원거리 적이 없고, 꺼져 가는 불과 막 솟는 물결에는 다치지 않음
  const fair = await page.evaluate(() => {
    const g = window.__game, over = [];
    for (const [id, r] of Object.entries(window.WORLD.rooms)) if (/^(ember|frost)/.test(id)) for (const e of r.ents) if ('Ti'.includes(e.type)) { let y = e.y; while (r.grid[y] && !'#v^'.includes(r.grid[y][e.x])) y++; if (!r.grid[y] || r.grid[y][e.x] !== '#') over.push([id, e.type, e.x]); }
    const touch = w => { H.setup('ember4', 10, 19, { bossDead: true, crabDead: true }); g.P.hp = 5; g.P.inv = 0; g.waves.push({ x: g.P.x - 6, y: 20 * 24 - 24, w: 28, h: 24, vx: 0, life: 0.8, color: '#fff', ...w }); g.frames(3); return g.P.hp; };
    return { over, fire: touch({ kind: 'flame' }), fading: touch({ kind: 'flame', life: 0.28 }), wave: touch({ kind: 'ember' }), rising: touch({ kind: 'ember', rise: 0.2 }) };
  });
  check('구덩이 위 원거리 적 없음, 보이는 불만 뜨거움', !fair.over.length && fair.fire === 4 && fair.fading === 5 && fair.wave === 4 && fair.rising === 5, JSON.stringify(fair));

  // 58. 벽에 부딪힌 보스는 온몸이 보이는 자리까지 튕겨 나오고, 돌진하는 동안 벽 옆이 안전지대가 되지 않음
  const wall58 = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [k, room, run, x] of [['boss', 'throne', 'charge', 3], ['crab', 'ember4', 'dash', 4], ['hart', 'frost4', 'charge', 3]]) {
      H.setup(room, 30, 19, { bossDead: k !== 'boss', crabDead: k === 'hart', met: { [k]: true }, maxHp: 5 }); g.loadRoom(room, { x: 30, y: 19 }); g.cancelTransition(); g.frames(200);
      const b = g[k]; b.x = 300; b.y = 20 * 24 - b.h; b.vy = 0; b.state = run; g.projs.length = g.waves.length = 0; b.vx = -500; b.face = -1; b.again = false; b.t = 0;
      g.P.x = 24; g.P.y = 20 * 24 - g.P.h; g.P.vx = 0; g.P.inv = 0; g.P.hp = 5; let hit = false, n = 0;
      while (b.vx && n++ < 200) { g.frames(1); if (g.P.hp < 5) hit = true; }
      for (let i = 0; i < 24; i++) { g.frames(1); if (g.P.hp < 5) hit = true; }
      out[k] = { c: Math.round(b.x + b.w / 2), hit };
    }
    return out;
  });
  check('벽에 부딪힌 보스: 화면 안으로 튕겨 나오고, 벽 옆은 안전지대가 아님', Object.values(wall58).every(w => w.c >= 80 && w.hit), JSON.stringify(wall58));

  // 59. 터치 단추: 좁은 세로 화면에서도 서로 겹치지 않음
  const phone = await browser.newPage({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true });
  await phone.route(/^https?:/, r => r.abort()); await phone.goto(page.url()); await phone.waitForFunction(() => window.__game);
  const pads = await phone.evaluate(() => {
    const g = window.__game; g.manual = true; g.newGame(); g.S.dash = true; g.mode = 'play'; document.body.dataset.mode = 'play';
    const r = [...document.querySelectorAll('#touch button')].map(b => [b.dataset.a, b.getBoundingClientRect()]), bad = [];
    r.forEach(([a, p], i) => r.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad.push(a + '/' + b); }));
    return { n: r.length, shown: r.every(([, p]) => p.width > 40), bad };
  });
  await phone.close();
  check('터치 단추 열 개가 좁은 화면에서도 겹치지 않음', pads.n === 10 && pads.shown && !pads.bad.length, JSON.stringify(pads));

  // 60. 흔들리는 풀: 지나가면 가는 쪽으로 눌렸다가 되돌아오고, 바람 구역에서는 바람 쪽으로 누우며, 판정에는 영향이 없음
  const grass = await page.evaluate(() => {
    const g = window.__game, out = {}; let t = 50; const step = n => { for (let i = 0; i < n; i++) { g.frames(1); g.render(t += 1 / 60); } };
    H.setup('grotto', 5, 19); g.clearEnemies(); step(60);
    const row = g.plants.filter(p => p.y > 470 && p.x > 200 && p.x < 330), peak = row.map(() => 0), y0 = g.P.y;
    H.hold('right'); for (let i = 0; i < 110; i++) { step(1); row.forEach((p, k) => { peak[k] = Math.max(peak[k], p.b); }); } H.hold('right', false);
    const yy = g.P.y; step(240); out.n = row.length; out.push = Math.min(...peak); out.rest = Math.max(...row.filter(p => Math.abs(p.x - g.P.x) > 60).map(p => Math.abs(p.b))); out.flat = Math.abs(yy - y0) < 1;
    H.setup('sky2', 4, 19); g.clearEnemies(); const z = { lo: 0, hi: 0 }, windy = g.plants.filter(p => p.x > 19 * 24 && p.x < 22 * 24), calm = g.plants.filter(p => p.x > 8 * 24 && p.x < 16 * 24); let still = 0;
    for (let i = 0; i < 400; i++) { step(1); for (const p of windy) { z.lo = Math.min(z.lo, p.b); z.hi = Math.max(z.hi, p.b); } for (const p of calm) still = Math.max(still, Math.abs(p.b)); }
    return { ...out, ...z, still, windy: windy.length, calm: calm.length };
  });
  check('풀: 지나가면 눌렸다 되돌아오고, 바람 구역에서는 바람을 따라 누움', grass.n > 1 && grass.push > 0.3 && grass.rest < 0.03 && grass.flat && grass.windy > 0 && grass.lo < -0.3 && grass.hi > 0.3 && grass.still < 0.05, JSON.stringify(grass));

  // 스크린샷 몇 장
  // 61. 조작 키: 기본은 Space 점프·X/J/왼쪽 클릭 공격·Shift/오른쪽 클릭 대시, 바꾸면 저장되고 겹치면 서로 바뀜
  await page.evaluate(() => { const g = window.__game; g.binds = g.KEYSETS['기본']; H.setup('start', 10, 19, { dash: true }); });
  const heldBy = async (down, up) => { await down(); const h = await page.evaluate(() => Object.keys(window.__game.held).filter(k => window.__game.held[k])); await up(); return h.join(); };
  const key = c => heldBy(() => page.keyboard.down(c), () => page.keyboard.up(c)), mouse = b => heldBy(() => page.mouse.down({ button: b }), () => page.mouse.up({ button: b }));
  await page.mouse.move(400, 250);
  const pressed = {}; for (const c of ['Space', 'KeyX', 'KeyJ', 'ShiftLeft', 'KeyF', 'KeyA', 'KeyD', 'ArrowLeft', 'KeyZ', 'KeyC']) pressed[c] = await key(c); for (const b of ['left', 'right']) pressed[b] = await mouse(b);
  check('기본 키: 점프·공격·대시가 서로 다른 손가락에', pressed.Space === 'jump' && ['KeyX', 'KeyJ', 'left'].every(k => pressed[k] === 'attack') && ['ShiftLeft', 'right'].every(k => pressed[k] === 'dash') && pressed.KeyF === 'heal' && pressed.KeyA === 'left' && pressed.KeyD === 'right' && pressed.ArrowLeft === 'left' && !pressed.KeyZ && !pressed.KeyC, JSON.stringify(pressed));
  const re = await page.evaluate(() => {
    const g = window.__game, o = {}; o.set = g.rebind('jump', 'KeyK') && g.actOf('KeyK') === 'jump' && !g.actOf('Space'); o.label = g.lab('jump') === 'K';
    g.rebind('jump', 'ShiftLeft'); o.swap = g.actOf('ShiftLeft') === 'jump' && Object.values(g.binds).every(b => b.length > 0); o.menu = !g.rebind('jump', 'Escape') && !g.rebind('jump', 'Enter');
    o.saved = JSON.parse(localStorage.getItem('sporewood-keys-v1')).jump.join() === 'ShiftLeft'; g.toggleTune(true); o.rows = document.querySelectorAll('[data-bind]').length; g.toggleTune(false); g.binds = g.KEYSETS['기본']; o.back = g.actOf('Space') === 'jump' && g.actOf('ShiftLeft') === 'dash'; return o;
  });
  check('키 바꾸기: 저장·맞바꾸기·메뉴 키 보호·되돌리기', re.set && re.label && re.swap && re.menu && re.saved && re.rows === 10 && re.back, JSON.stringify(re));

  // 62. 매복 방: 들어서면 문이 잠기고, 적이 예고 뒤에 나오고, 모두 이기면 열리고, 다시 가면 조용함
  const amb = await page.evaluate(() => {
    const g = window.__game, out = {}; g.manual = true;
    for (const room of ['ember6', 'frost6']) {
      H.setup(room, 3, 19, { dash: true, claw: true, maxHp: 9 }); const r = {}; let n = 0; H.hold('right'); while (g.fight.n < 0 && n++ < 400) H.run(1); H.reset(); r.on = g.fight.n >= 0; n = 0; while (!g.fight.due.length && n++ < 200) H.run(1); r.warned = g.fight.due.length > 0 && !g.enemies.length; r.locked = [1, 38].some(x => g.grid[18][x] === '#' || g.grid[18][0] !== '.');
      let waves = 0, most = 0, big = false; n = 0; while (!g.S.got[room + ':ambush'] && n++ < 3000) { g.P.hp = 9; g.P.inv = 1; if (g.enemies.length && !g.fight.due.length) { waves++; most = Math.max(most, g.enemies.length); big = big || g.enemies.some(e => e.big); g.render(n / 60); g.clearEnemies(); } H.run(1); }
      Object.assign(r, { waves, most, big, open: g.grid[18][0] === '.' }); g.loadRoom(room, { x: 3, y: 19 }); g.cancelTransition(); H.run(30); r.quiet = !g.fight && !g.enemies.length; out[room] = r;
    }
    return out;
  });
  check('매복: 예고·잠김·물결·정예·열림·한 번만', Object.values(amb).every(r => r.on && r.warned && r.locked && r.waves >= 3 && r.most >= 3 && r.big && r.open && r.quiet), JSON.stringify(amb));

  // 63. 추격: 잡히면 한 칸만 잃고 뒤로 물러나 다시 달릴 틈이 생김(연달아 죽지 않음)
  const hunt = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [room, x, y, dir] of [['ember7', 8, 56, 'jump'], ['frost7', 14, 19, 'right']]) {
      H.setup(room, x, y, { dash: true, claw: true, maxHp: 5 }); g.P.hp = 5; let n = 0; H.hold(dir); while (!(g.chase && g.chase.on) && n++ < 200) { H.run(1); if (dir === 'jump' && n % 40 === 0) { H.reset(); H.hold(dir); } } H.reset(); const on = !!(g.chase && g.chase.on), hits = []; let hp = g.P.hp, t = 0;
      while (t++ < 60 * 30 && hits.length < 3 && !g.P.dead) { H.run(1); if (g.P.hp < hp) { hits.push(t); hp = g.P.hp; } } out[room] = { on, hits, gaps: hits.slice(1).map((h, i) => +((h - hits[i]) / 60).toFixed(1)) };
    }
    return out;
  });
  check('추격: 가만히 있으면 잡히지만 다시 잡힐 때까지 2초 넘게 틈이 있음', Object.values(hunt).every(r => r.on && r.hits.length >= 2 && r.gaps.every(v => v >= 2)), JSON.stringify(hunt));

  // 64. 보스의 연속기: 보스마다 1단계 네 가지·2단계 다섯 가지 이상을 쓰고, 같은 묶음을 바로 되풀이하지 않고, 새 공격의 예고도 0.4초가 넘음
  const combo = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [k, room, flag, kx, ky] of [['boss', 'throne', 'bossDead', 10, 19], ['warden', 'mine4', 'wardenDead', 10, 19], ['owl', 'belfry', 'owlDead', 10, 19]]) for (const ph of [1, 2]) {
      H.setup(room, kx, ky, { dash: true, claw: true, maxHp: 9, met: { [k]: true }, bossDead: k === 'crab' || k === 'hart', crabDead: k === 'hart' }); g.S[flag] = false; g.loadRoom(room, { x: kx, y: ky }); g.cancelTransition(); let n = 0; g.P.hp = 9;
      while (['sleep', 'wake'].includes(g[k].state) && n++ < 700) { if (g[k].state === 'sleep') H.hold(k === 'keeper' ? 'left' : 'right'); else H.reset(); H.run(1); } H.reset(); if (ph === 2) g.enrage(g[k], k);
      const moves = {}, min = {}; let rep = 0, seqs = 0, was = null, last = '', since = 0, bad = 0;
      for (n = 0; n < 60 * 85; n++) { const o = g[k], dx = o.x + o.w / 2 - g.P.x - 8, near = Math.floor(n / 300) % 2; H.hold('right', near ? dx > 70 : dx < 0 && g.P.x < g.room.w * 24 - 90); H.hold('left', near ? dx < -70 : dx > 0 && g.P.x > 70); g.P.hp = 9; g.P.inv = 1; H.run(1);
        if (o.recent && o.recent !== was) { if (was && was[0] === o.recent[0]) rep++; was = o.recent; seqs++; } if (o.last) moves[o.last] = 1; if (o.state !== last) { if (/^(tele_(?!plunge)|aim)/.test(last) && !(o.rage > 0)) min[last] = Math.min(min[last] ?? 9, since / 60); last = o.state; since = 0; } since++; if (o.x < 0 || o.x + o.w > g.room.w * 24) bad++; if (n % 60 === 0) g.render(n / 60); }
      out[k + ph] = { moves: Object.keys(moves), rep, seqs, bad, tele: Math.min(...Object.values(min)), fast: Object.keys(min).sort((a, b) => min[a] - min[b])[0] }; H.reset();
    }
    return out;
  });
  check('군주·수호자·올빼미: 1단계 네 가지·2단계 다섯 가지 이상의 공격, 되풀이 없음', Object.entries(combo).every(([k, r]) => r.moves.length >= (k.endsWith('1') ? 4 : 5) && r.rep === 0 && r.seqs >= 8 && !r.bad), JSON.stringify(combo));
  check('군주·수호자·올빼미의 예고 0.4초 이상', Object.values(combo).every(r => r.tele >= 0.38), JSON.stringify(Object.entries(combo).map(([k, r]) => [k, r.tele, r.fast])));

  // 65. 보스의 연속기(나머지 셋): 등롱지기·화로지기·흰 사슴도 1단계 네 가지·2단계 다섯 가지 이상을 쓰고, 같은 묶음을 바로 되풀이하지 않고, 새 공격의 예고도 0.4초가 넘음
  const combo2 = await page.evaluate(() => {
    const g = window.__game, out = {};
    for (const [k, room, flag, kx, ky] of [['keeper', 'fen4', 'fenDead', 40, 16], ['crab', 'ember4', 'crabDead', 10, 19], ['hart', 'frost4', 'hartDead', 10, 19]]) for (const ph of [1, 2]) {
      H.setup(room, kx, ky, { dash: true, claw: true, maxHp: 9, met: { [k]: true }, bossDead: k === 'crab' || k === 'hart', crabDead: k === 'hart' }); g.S[flag] = false; g.loadRoom(room, { x: kx, y: ky }); g.cancelTransition(); let n = 0; g.P.hp = 9;
      while (['sleep', 'wake'].includes(g[k].state) && n++ < 700) { if (g[k].state === 'sleep') H.hold(k === 'keeper' ? 'left' : 'right'); else H.reset(); H.run(1); } H.reset(); if (ph === 2) g.enrage(g[k], k);
      const moves = {}, min = {}; let rep = 0, seqs = 0, was = null, last = '', since = 0, bad = 0;
      for (n = 0; n < 60 * 85; n++) { const o = g[k], dx = o.x + o.w / 2 - g.P.x - 8, near = Math.floor(n / 300) % 2; H.hold('right', near ? dx > 70 : dx < 0 && g.P.x < g.room.w * 24 - 90); H.hold('left', near ? dx < -70 : dx > 0 && g.P.x > 70); g.P.hp = 9; g.P.inv = 1; H.run(1);
        if (o.recent && o.recent !== was) { if (was && was[0] === o.recent[0]) rep++; was = o.recent; seqs++; } if (o.last) moves[o.last] = 1; if (o.state !== last) { if (/^(tele_(?!plunge)|aim)/.test(last) && !(o.rage > 0)) min[last] = Math.min(min[last] ?? 9, since / 60); last = o.state; since = 0; } since++; if (o.x < 0 || o.x + o.w > g.room.w * 24) bad++; if (n % 60 === 0) g.render(n / 60); }
      out[k + ph] = { moves: Object.keys(moves), rep, seqs, bad, tele: Math.min(...Object.values(min)), fast: Object.keys(min).sort((a, b) => min[a] - min[b])[0] }; H.reset();
    }
    return out;
  });
  check('등롱지기·화로지기·흰 사슴도 1단계 네 가지·2단계 다섯 가지 이상의 공격, 되풀이 없음', Object.entries(combo2).every(([k, r]) => r.moves.length >= (k.endsWith('1') ? 4 : 5) && r.rep === 0 && r.seqs >= 8 && !r.bad), JSON.stringify(combo2));
  check('등롱지기·화로지기·흰 사슴의 예고 0.4초 이상', Object.values(combo2).every(r => r.tele >= 0.38), JSON.stringify(Object.entries(combo2).map(([k, r]) => [k, r.tele, r.fast])));

  await page.evaluate(() => { H.setup('chasm', 20, 19, { dash: true }); window.__game.loadRoom('chasm', { x: 27, y: 19 }); H.run(10); window.__game.manual = false; window.__game.mode = 'play'; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(__dirname, 'shot-chasm.png') });
  await page.evaluate(() => { const g = window.__game; g.manual = true; g.newGame(); g.S.bossDead = false; g.loadRoom('throne', { x: 12, y: 19 }); g.manual = false; });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(__dirname, 'shot-boss.png') });

  // 66. 기술이 필요한 방: 얻은 기술로 다치지 않고 끝까지 갈 수 있음
  const trek = await page.evaluate(() => {
    const g = window.__game, out = {}, P = g.P, tx = () => (P.x + 8) / 24, row = () => (P.y + P.h) / 24 - 1, steer = x => { const d = x - tx(); g.held.right = d > 0.2; g.held.left = d < -0.2; };
    const tap = (k, n = 1) => { g.press(k); g.frames(n); g.release(k); };
    const go = (room, x = 2, y = window.WORLD.rooms[room].h > 30 ? window.WORLD.rooms[room].h - 3 : 19, o = {}) => { H.setup(room, x, y, { claw: true, dash: true, djump: false, maxHp: 99, bossDead: true, crabDead: true, ...o }); P.hp = 99; g.frames(2); };
    const walk = x => { let n = 0; while (Math.abs(tx() - x) > 0.25 && n++ < 400) { steer(x); g.frames(1); } H.reset(); g.frames(4); return Math.abs(tx() - x) < 0.8; };
    const land = (x, r, max = 300) => { let n = 0; while (n++ < max) { steer(x); g.frames(1); if (P.onGround && Math.abs(row() - r) < 0.2 && Math.abs(tx() - x) < 0.7) break; } H.reset(); g.frames(2); return P.onGround && Math.abs(row() - r) < 0.2; };
    const hop = (x, r, o = {}) => { let n = 0; g.press('jump'); while (n++ < 200) { steer(x); if (o.dash && n === 14) tap('dash'); if (o.flip === n) tap('shade'); g.frames(1); if (n > 5 && P.onGround && Math.abs(row() - r) < 0.2 && Math.abs(tx() - x) < 0.7) break; } H.reset(); g.frames(2); return P.onGround && Math.abs(row() - r) < 0.2; };
    // 갓을 펴고 [x, 이 높이까지 오르면 다음] 을 차례로
    const glide = (pts, x, r, jump = true) => { let n = 0; if (jump) { tap('jump', 12); } g.press('jump'); for (const [px, pr] of pts) { n = 0; while (n++ < 420 && row() > pr) { steer(px); g.frames(1); } } n = 0; while (n++ < 420) { steer(x); g.frames(1); if (P.onGround) break; } H.reset(); g.frames(2); return P.onGround && Math.abs(row() - r) < 0.2; };
    const face = d => { H.hold(d); g.frames(1); H.reset(); g.frames(1); };
    const cast = (d, up) => { let n = 0; while (P.skillCd > 0 && n++ < 90) g.frames(1); face(d); if (up) H.hold('up'); tap('skill'); H.reset(); g.frames(60); };
    const zip = (i, o = {}) => { const h = g.room.hooks[i]; let n = 0; while (g.ringTarget() !== h && n++ < 90) { if (o.x != null) steer(o.x); g.frames(1); } if (g.ringTarget() !== h) return false; H.reset(); tap('skill'); n = 0; while (P.hook && n++ < 90) g.frames(1); return true; };
    const leave = (d = 'right') => { const id = g.room.id; let n = 0; H.hold(d); while (g.room.id === id && n++ < 900) g.frames(1); H.reset(); g.frames(50); return g.room.id; };
    const ok = () => P.hp === 99;
    go('ember9'); out.ember9 = [walk(14), !!g.S.ember, walk(18), (cast('right'), g.frames(80), g.grid[19][21] === '.'), walk(25), (cast('right'), g.braz[0].lit > 0), walk(31), (cast('right', 1), g.braz[1].lit > 0), g.grid[19][40] === '.', ok(), leave()];
    go('ember10'); out.ember10 = [walk(15), !!g.S.glide, walk(17), glide([[25, 7.5]], 30.5, 6), glide([[37, 9]], 48, 19), ok(), leave()];
    go('ember11', 2, 43, { ember: true, glide: true }); out.ember11 = [walk(7.5), glide([[13, 27]], 19, 29), (cast('right'), g.frames(60), g.grid[29][21] === '.'), walk(27), glide([[31, 15.5]], 26, 17), walk(21), (cast('left'), g.braz[0].lit > 0), walk(17.5), (cast('left', 1), [g.braz[1].lit > 0, P.x / 24 | 0]), walk(27), glide([[31, 5]], 34.5, 6), ok(), leave()];
    go('frost9', 2, 19, { ember: true, glide: true }); out.frost9 = [walk(13), !!g.S.vine, zip(0), zip(1), land(32.5, 16), zip(2), zip(3), land(52, 19), ok(), leave()];
    go('frost10', 2, 19, { ember: true, glide: true, vine: true }); out.frost10 = [walk(12.4), !!g.S.shade, hop(15.5, 16), hop(19.5, 15, { flip: 16 }), hop(24, 16, { flip: 16 }), hop(28, 19), walk(33.4), (tap('shade'), g.frames(20), walk(38)), (tap('shade'), g.frames(20), walk(44)), hop(47, 16, { flip: 1 }), hop(51.5, 15, { flip: 16 }), hop(56, 19), ok(), leave()];
    go('frost11', 2, 47, { ember: true, glide: true, vine: true, shade: true }); out.frost11 = [walk(8), zip(0), land(20, 41), walk(23), hop(27.5, 38), hop(32.5, 35, { flip: 16 }), hop(27.5, 32, { flip: 16 }), hop(21.5, 29, { flip: 16 }), hop(15.5, 26), (cast('left'), g.frames(90), g.grid[26][11] === '.'), walk(6.8), glide([[4, 14]], 9, 15), zip(1), zip(2), zip(3), land(32, 8), walk(35.6), (tap('shade'), g.frames(20), true), ok(), leave()];
    // 샛길 둘과 돌아오는 금고: 보상까지
    const all = { ember: true, glide: true, vine: true, shade: true };
    go('ember11', 19, 17, all); out.up1 = [walk(20), (g.press('jump'), g.frames(12), g.release('jump'), g.press('jump'), (() => { let n = 0; while (g.room.id === 'ember11' && n++ < 400) { steer(23); g.frames(1); } H.reset(); g.frames(60); return g.room.id === 'ember12'; })())];
    go('ember12', 14, 19, all); out.ember12 = [walk(12), hop(10, 15), (cast('left', 1), g.braz[0].lit > 0), (() => { const a = hop(17, 12); cast('right', 1); return a && g.braz[1].lit > 0; })(), hop(23, 19), (cast('right'), g.braz[2].lit === Infinity), g.grid[19][34] === '.', walk(36), g.S.wick === 1, ok()];
    go('frost10', 29, 19, all); out.up2 = [zip(0), zip(1), (g.frames(60), g.room.id === 'frost12')];
    go('frost12', 14, 19, all); out.frost12 = [walk(16), hop(23, 19), zip(0), (tap('shade'), zip(1)), land(36.5, 11), walk(37), g.S.wick === 1, ok()];
    go('start', 4, 19, all); out.vault = [(cast('left'), g.frames(60), g.grid[19][0] === '.'), leave('left') === 'vault', walk(43.5), zip(0), zip(1), land(28.8, 19), (tap('shade'), g.frames(20), walk(25)), (tap('shade'), g.frames(20), walk(20.5)), glide([[14.5, 6]], 18.4, 7), walk(19), (cast('left'), g.grid[19][7] === '.'), walk(17.3), glide([], 8.5, 19), walk(2.5), g.S.wick === 1, P.hp === 100];
    return out;
  });
  if (process.env.TREK) console.log(JSON.stringify(trek));
  const NEXT66 = { ember9: 'ember5', ember10: 'ember11', ember11: 'ember7', frost9: 'frost5', frost10: 'frost11', frost11: 'frost6' };
  check('기술이 필요한 방 여섯: 그 방까지 얻은 기술로 다치지 않고 통과', Object.entries(NEXT66).every(([k, to]) => trek[k].slice(0, -1).every(v => Array.isArray(v) ? v[0] : v) && trek[k][trek[k].length - 1] === to), JSON.stringify(trek));
  check('샛길 둘과 뿌리 금고: 네 기술로 보상까지', ['up1', 'ember12', 'up2', 'frost12', 'vault'].every(k => trek[k].every(Boolean)), JSON.stringify(trek));

  // 67. 기술의 규칙: 얻기 전에는 막혀 있고, 얻으면 열림. 예전 저장도 막히지 않음
  const art67 = await page.evaluate(() => {
    const g = window.__game, out = {}, P = g.P, base = { claw: true, dash: true, djump: true, maxHp: 9, bossDead: true, crabDead: true }; let n;
    const all = { ember: true, glide: true, vine: true, shade: true };
    // 낮은 문: 점프와 대시로 뛰어넘으려 해도 기술을 얻게 됨
    out.gate = [['ember9', 'ember'], ['ember10', 'glide'], ['frost9', 'vine'], ['frost10', 'shade']].map(([r, k]) => { H.setup(r, 2, 19, { ...base, claw: false, djump: false }); const w = window.WORLD.rooms[r].ents.find(e => 'elys'.includes(e.type)).x + 3; n = 0; H.hold('right'); while ((P.x + 8) / 24 < w && n++ < 300) { if (n % 24 === 0) g.press('jump'); if (n % 24 === 9) g.press('dash'); g.frames(1); g.release('dash'); if (n % 24 === 20) g.release('jump'); } H.reset(); return (P.x + 8) / 24 >= w && g.S[k] || [P.x / 24, P.y / 24, g.S[k], w]; });
    // 기술이 없으면: 칼로는 뿌리벽이 안 부서지고, 고리에 안 걸리고, 키를 눌러도 아무 일 없음
    H.setup('ember9', 19, 19, base); P.x = 21 * 24 - P.w - 2; for (let i = 0; i < 6; i++) { P.face = 1; g.press('attack'); g.frames(24); g.release('attack'); } g.press('skill'); g.frames(30); g.release('skill'); out.locked = [g.grid[19][21] === 'b', !g.embers.length, (H.setup('frost9', 13, 19, base), g.ringTarget() === null), (H.setup('frost10', 12, 19, base), g.press('shade'), g.frames(3), g.release('shade'), g.phase === 0)];
    // 불씨: 적과 보스가 다치고, 다시 던지려면 잠깐 기다림
    H.setup('ember9', 14, 19, { ...base, ...all, noEnemies: false }); const e = g.enemies.find(v => v.type === 'A'); g.enemies.splice(0, 99, e); e.hp = 9; e.x = 18 * 24; P.x = e.x - 90; P.face = 1; g.press('skill'); g.frames(2); g.release('skill'); g.press('skill'); g.frames(2); g.release('skill'); const once = g.embers.length; n = 0; while (e.hp === 9 && n++ < 60) { P.inv = 1; g.frames(1); } out.foe = [once === 1, e.hp === 7];
    H.setup('ember4', 5, 19, { ...base, ...all }); g.S.crabDead = false; g.loadRoom('ember4', { x: 5, y: 19 }); g.cancelTransition(); H.hold('right'); g.frames(40); H.reset(); n = 0; while (['sleep', 'wake'].includes(g.crab.state) && n++ < 600) { P.inv = 1; g.frames(1); } const h0 = g.crab.hp; for (let i = 0; i < 6 && g.crab.hp === h0; i++) { P.inv = 1; P.x = g.crab.x - 110; P.face = 1; P.skillCd = 0; g.press('skill'); g.frames(2); g.release('skill'); for (let k = 0; k < 40; k++) { P.inv = 1; g.frames(1); } } out.boss = h0 - g.crab.hp;
    // 활공: 갓을 펴면 천천히, 놓으면 다시 빠르게
    const fall = hold => { H.setup('frost11', 2, 47, { ...base, ...all }); P.x = 36 * 24; P.y = 14 * 24; P.vy = 0; g.frames(6); if (hold) g.press('jump'); if (hold && P.airJumps) { g.release('jump'); g.press('jump'); } g.frames(30); const v = P.vy; g.release('jump'); return Math.round(v); }; g.S.djump = false; base.djump = false; out.glide = [fall(false), fall(true)];
    // 달그림자: 0.4초쯤 맞지 않고, 끝나면 다시 맞음. 벽이 생길 자리에서는 뒤집히지 않음
    const shot = () => { g.projs.push({ x: P.x - 20, y: P.y - 10, w: 80, h: 60, vx: 0, vy: 0, g: 0, life: 0.05, color: '#fff' }); g.frames(2); return P.hp; };
    H.setup('ember1', 10, 19, { ...base, ...all }); P.hp = 5; P.inv = 0; g.press('shade'); g.frames(2); g.release('shade'); const safe = shot(); g.frames(40); P.inv = 0; out.shade = [safe, shot()];
    H.setup('frost10', 38, 19, { ...base, ...all }); P.x = 40 * 24 + 8; g.frames(2); g.press('shade'); g.frames(3); g.release('shade'); out.inWall = g.phase === 0;
    // 예전 저장: 지나온 방 뒤의 새 방은 기술을 받고 길도 열려 있음. 아직 안 간 곳은 그대로
    const old = v => { const s = g.newSave(); for (const k in all) delete s[k]; s.visited = v; return g.migrate(Object.assign(g.newSave(), s)); }; const a = old({ ember5: 1, ember7: 1, frost1: 1 }), b = old({ ember1: 1 }), c = old({ frost6: 1 });
    out.old = [a.ember && a.glide && !a.vine && !a.shade, a.got['ember11:gate:1'] && a.got['ember9:b:21,19'], !b.ember && !b.gift, c.vine && c.shade && !!c.gift];
    return out;
  });
  check('기술은 지나가면 반드시 얻고, 없으면 길이 열리지 않음', art67.gate.every(v => v === true) && art67.locked.every(Boolean), JSON.stringify(art67));
  check('불씨는 적과 보스를, 활공은 낙하를, 달그림자는 피격을 바꿈', art67.foe.every(Boolean) && art67.boss >= 2 && art67.boss < 3 && art67.glide[0] > 300 && art67.glide[1] < 120 && art67.shade[0] === 5 && art67.shade[1] === 4 && art67.inWall, JSON.stringify(art67));
  check('예전 저장: 새 방 뒤까지 갔던 사람은 기술을 받고 이어 감', art67.old.every(Boolean), JSON.stringify(art67.old));
  // 68. 보스의 큰 기술: 그 스테이지의 기술로 넘기면 안 다치고 보스가 지치고, 가만히 있으면 다침. 기술이 없으면 나오지 않음
  const big = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {};
    const start = (k, id, ph, skills = true) => {
      H.setup(k === 'crab' ? 'ember4' : 'frost4', 10, 19, { dash: true, claw: true, maxHp: 99, met: { [k]: true }, bossDead: true, crabDead: k === 'hart', ...(skills ? { ember: true, glide: true, vine: true, shade: true } : {}) }); g.S[k + 'Dead'] = false; g.loadRoom(g.room.id, { x: 10, y: 19 }); g.cancelTransition(); let n = 0;
      while (['sleep', 'wake'].includes(g[k].state) && n++ < 700) { if (g[k].state === 'sleep') H.hold('right'); else H.reset(); H.run(1); } H.reset();
      const b = g[k]; b.phase = ph; b.rageKind = k; b.state = 'idle'; b.t = 0; b.seq = []; b.turns = 9; b.bigN = id === 'kiln' || id === 'thorn' ? 1 : 0; P.hp = 99; P.inv = 0; P.x = (id === 'eclipse' ? 6 : 14) * 24; b.x = 29 * 24; H.run(1); P.hp = 99; return b;
    };
    const play = (k, id, ph, act) => { const b = start(k, id, ph), seen = new Set([b.state]), hp0 = b.hp; let n = 0, y = 0; while (n++ < 900) { act && act(b, n); if (b.rage > 0) break; H.run(1); seen.add(b.state); if (n % 15 === 0) g.render(n / 60); if (/^(stun|recover)$/.test(b.state)) { y = b.t; break; } } H.reset(); return { ok: [...seen].some(v => v.endsWith(id)), hurt: 99 - P.hp, perfect: g.S.perfect[id] || 0, gauge: Math.round(P.gauge), rest: +y.toFixed(1), end: b.state, lost: hp0 - b.hp }; };
    const steer = x => { const d = x - (P.x + 8) / 24; g.held.right = d > 0.3; g.held.left = d < -0.3; };
    const act = {
      kiln: b => { const d = b.x + 38 - P.x; if (b.state === 'kiln') { steer(b.x / 24 - 6); if (Math.abs(d) < 260 && P.skillCd <= 0 && P.onGround) { H.reset(); P.face = Math.sign(d); g.press('skill'); } else g.release('skill'); } },
      flood: b => { const c = g.cols.find(c => c.t > 0.3); steer(c ? 18.6 : 15);   // 불기둥이 예고되면 옆으로 비켰다가 돌아옴
        if (P.onGround && g.tide && g.tide.t > g.tide.warn - 0.7) { g.release('jump'); g.press('jump'); } else if (!P.onGround && !P.glideArm) { g.release('jump'); H.run(1); g.press('jump'); } },
      thorn: b => { const r = g.ringTarget(); if (g.tide && g.tide.t > g.tide.warn - 0.25 && !P.hook && r && (P.onGround || P.vy > 0)) g.press('skill'); else g.release('skill'); if (!P.hook && P.vy > 0 && !P.onGround) steer(P.x / 24 < 20 ? 20 : 19); },
      eclipse: b => { if (b.state === 'tele_eclipse' && b.t < 0.2) g.press('shade'); else g.release('shade'); },
    };
    for (const [k, id] of [['crab', 'kiln'], ['crab', 'flood'], ['hart', 'thorn'], ['hart', 'eclipse']]) out[id] = [play(k, id, 1, act[id]), play(k, id, 2, act[id]), play(k, id, 1)];
    // 가마를 닫은 동안 칼은 튕김
    { const b = start('crab', 'kiln', 1); let n = 0; while (b.state !== 'kiln' && n++ < 200) H.run(1); const h = b.hp; P.inv = 9; P.x = b.x - 34; P.face = 1; g.press('attack'); H.run(4); H.reset(); out.sword = h - b.hp; }
    // 기술이 없는 저장에서는 나오지 않음
    { const b = start('crab', 'kiln', 1, false), seen = new Set(); for (let n = 0; n < 1500; n++) { P.inv = 1; H.run(1); seen.add(b.state); } out.none = [...seen].some(v => /kiln|flood/.test(v)); }
    return out;
  });
  check('보스의 큰 기술 넷: 맞는 기술을 쓰면 다치지 않고 보스가 지침', ['kiln', 'flood', 'thorn', 'eclipse'].every(k => big[k].slice(0, 2).every(r => r.ok && r.hurt === 0 && r.rest >= 1.4)), JSON.stringify(big));
  check('완벽 회피(2·3스테이지): 안 맞으면 인정, 맞으면 인정 안 됨', ['kiln', 'flood', 'thorn', 'eclipse'].every(k => big[k].every(r => (r.hurt === 0) === (r.perfect > 0) && (r.hurt > 0 || r.gauge >= 33))), JSON.stringify(big));
  check('큰 기술을 그냥 맞으면 다치고, 닫힌 가마는 칼을 튕기고, 기술이 없으면 나오지 않음', ['kiln', 'flood', 'thorn', 'eclipse'].every(k => big[k][2].ok && big[k][2].hurt >= 1) && big.sword === 0 && !big.none, JSON.stringify(big));
  // 69. 1스테이지 보스의 큰 기술: 벽 점프·대시·이단 점프로 넘기면 안 다치고 보스가 지침. 가만히 있거나 그 기술 없이 버티면 다침
  const big1 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, ROOM = { warden: ['mine4', 10, 19], owl: ['belfry', 14, 19], keeper: ['fen4', 42, 16], boss: ['throne', 10, 19] };
    const start = (k, id, ph, x, skills = true) => {
      const [room, sx, sy] = ROOM[k]; H.setup(room, sx, sy, { maxHp: 99, met: { [k]: true }, ...(skills ? { dash: true, claw: true, djump: true } : {}) }); g.S[k + 'Dead'] = false; g.loadRoom(room, { x: sx, y: sy }); g.cancelTransition(); let n = 0;
      while (['sleep', 'wake'].includes(g[k].state) && n++ < 900) { if (g[k].state === 'sleep') H.hold(k === 'keeper' ? 'left' : 'right'); else H.reset(); H.run(1); } H.reset();
      const b = g[k]; b.phase = ph; b.rageKind = k; b.state = k === 'owl' ? 'hover' : 'idle'; b.t = 0; b.seq = []; b.turns = 9; b.bigN = id === 'bloom' ? 1 : 0; P.hp = 99; P.inv = 0; P.x = x * 24; P.y = sy * 24 + 24 - P.h; P.vx = P.vy = 0; if (k === 'boss' || k === 'warden') b.x = (x < 20 ? 28 : 8) * 24; H.run(1); P.hp = 99; return b;
    };
    const play = (k, id, ph, x, act) => { const b = start(k, id, ph, x), seen = new Set([b.state]); let n = 0, y = 0; while (n++ < 900) { act && act(b, n); H.run(1); seen.add(b.state); if (n % 15 === 0) g.render(n / 60); if (/^(stun|recover|uncurl)$/.test(b.state)) { y = b.t; break; } } H.reset(); return { ok: seen.has('tele_' + id), hurt: 99 - P.hp, perfect: g.S.perfect[id] || 0, gauge: Math.round(P.gauge), rest: +y.toFixed(1), end: b.state, x: P.x / 24 | 0 }; };
    const steer = x => { const d = x - (P.x + 8) / 24; g.held.right = d > 0.3; g.held.left = d < -0.3; return Math.abs(d); };
    const tap = k => { g.release(k); g.press(k); };
    const hop = two => () => { const w = g.surges.find(w => w.t > 0 && (P.x + 8 - w.x) * w.dir > -40); if (!w) return; const d = (P.x + 8 - w.x) * w.dir; if (P.onGround && d < 215) tap('jump'); else if (two && !P.onGround && P.airJumps > 0 && P.vy > -120) tap('jump'); };
    const act = {
      geode: () => { const D = g.tide; steer(0); if (!D) return; if (P.onGround && D.t > D.warn - 0.55) tap('jump'); else if (P.wall && P.y > 7 * 24 && P.wjLock <= 0) tap('jump'); },
      vortex: () => { const D = g.twist; if (!D) return; steer(P.x < 20 * 24 ? 2 : 38); if (D.t > D.warn && P.dashCd <= 0) tap('dash'); },
      surge: hop(true), bramble: hop(true),
      bloom: () => { const h = g.haze; if (!h) { g.held.left = g.held.right = false; return; } const d = steer(h.x / 24); if (h.t > 0.25 && d > 5.5 && P.dashCd <= 0 && P.vx) tap('dash'); },
    };
    const weak = { vortex: () => { if (g.twist) steer(P.x < 20 * 24 ? 2 : 38); }, surge: hop(false), bramble: hop(false), bloom: () => { if (g.haze) steer(g.haze.x / 24); else g.held.left = g.held.right = false; } };
    for (const [k, id, xs] of [['warden', 'geode', [3, 6]], ['owl', 'vortex', [14, 30]], ['keeper', 'surge', [42, 8]], ['boss', 'bloom', [10, 30]], ['boss', 'bramble', [10, 30]]]) out[id] = [play(k, id, 1, xs[0], act[id]), play(k, id, 2, xs[1], act[id]), play(k, id, 2, xs[0], act[id]), play(k, id, 1, xs[0]), weak[id] ? play(k, id, 1, xs[0], weak[id]) : { ok: true, hurt: 1 }];
    out.none = {}; for (const [k, x] of [['warden', 10], ['boss', 10]]) { start(k, 'x', 1, x, false); const seen = new Set(); for (let n = 0; n < 1200; n++) { P.inv = 1; H.run(1); seen.add(g[k].state); } out.none[k] = [...seen].some(v => /geode|bloom|bramble/.test(v)); }
    return out;
  });
  const B1 = ['geode', 'vortex', 'surge', 'bloom', 'bramble'];
  check('1스테이지 보스의 큰 기술 다섯: 맞는 기술을 쓰면 다치지 않고 보스가 지침', B1.every(k => big1[k].slice(0, 3).every(r => r.ok && r.hurt === 0 && r.rest >= 1.8)), JSON.stringify(big1));
  check('완벽 회피(1스테이지): 안 맞으면 인정, 맞으면 인정 안 됨', B1.every(k => big1[k].filter(r => 'perfect' in r).every(r => (r.hurt === 0) === (r.perfect > 0) && (r.hurt > 0 || r.gauge >= 33))), JSON.stringify(big1));
  check('1스테이지 큰 기술을 가만히 있거나 달리기·한 번 점프로만 버티면 다치고, 기술이 없으면 나오지 않음', B1.every(k => big1[k].slice(3).every(r => r.ok && r.hurt >= 1)) && !big1.none.warden && !big1.none.boss, JSON.stringify(big1));
  // 70. 완벽 회피: 안 맞고 넘겼을 때만 회복 한 번 분량 + 기술마다 처음 한 번 결정. 게이지가 가득하면 결정으로 (월식은 달그림자로 넘긴 덤 11이 더해져 44)
  const perf = await page.evaluate(() => {
    const g = window.__game, P = g.P; H.setup('frost4', 10, 19, { dash: true, claw: true, shade: true, maxHp: 99, met: { hart: true }, bossDead: true, crabDead: true }); g.S.hartDead = false; g.loadRoom('frost4', { x: 10, y: 19 }); g.cancelTransition(); let n = 0;
    while (['sleep', 'wake'].includes(g.hart.state) && n++ < 700) { if (g.hart.state === 'sleep') H.hold('right'); else H.reset(); H.run(1); } H.reset();
    const once = (gauge, late) => { const b = g.hart; b.phase = 1; b.state = 'idle'; b.t = 0; b.seq = []; b.turns = 9; P.x = 6 * 24; b.x = 30 * 24; P.hp = 99; P.inv = 0; P.gauge = gauge; const c0 = g.S.shards; let m = 0; H.run(2); while (/eclipse/.test(b.state) && m++ < 500) { if (!late && b.t < 0.2) g.press('shade'); else g.release('shade'); H.run(1); if (m % 20 === 0) g.render(m / 60); } H.reset(); const r = { gauge: Math.round(P.gauge - gauge), gem: g.S.shards - c0, hurt: 99 - P.hp, sub: g.cheer ? g.cheer.sub : '' }; for (let i = 0; i < 160; i++) { P.inv = 1; H.run(1); g.render(i / 60); } return { ...r, gone: !g.cheer }; };
    return [once(0), once(0), once(99), once(0, true)];
  });
  check('완벽 회피: 처음엔 게이지+결정 30, 다음엔 게이지만, 가득하면 결정 15, 맞으면 없음', perf[0].gauge === 44 && perf[0].gem === 30 && perf[1].gauge === 44 && perf[1].gem === 0 && perf[2].gauge === 0 && perf[2].gem === 15 && perf[3].hurt >= 1 && perf[3].gauge === 0 && perf[3].gem === 0 && perf.every(r => r.gone), JSON.stringify(perf));
  // 71. 기억 버섯(1스테이지): 이긴 보스와 다시 겨루기. 져도 잃는 것이 없고, 이겨도 엔딩·결정·기록이 어긋나지 않음
  const ech71 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, R = { boss: 'throne', warden: 'mine4', owl: 'belfry' };
    const all = { dash: true, claw: true, djump: true, ember: true, glide: true, vine: true, shade: true, maxHp: 7, nail: 1, bossDead: true, wardenDead: true, owlDead: true, fenDead: true, crabDead: true, hartDead: true };
    const enter = k => { H.setup(R[k], 10, 16, { ...all }); g.S.endPending = false; const e = g.echoSpot(); g.loadRoom(R[k], { x: e.tx, y: e.ty }); g.cancelTransition(); for (const b of ['boss', 'warden', 'owl', 'keeper', 'crab', 'hart']) if (g[b]) return null; H.run(20); g.render(1); g.press('up'); g.handleInput && g.handleInput(); let n = 0; H.run(1); g.release('up'); while (!g.echo && n++ < 120) H.run(1); H.run(30); g.render(1); return g.echo; };
    const wake = k => { let n = 0; while (g[k] && g[k].state === 'sleep' && n++ < 400) { H.hold(k === 'keeper' ? 'left' : 'right'); H.run(1); } H.reset(); while (g[k] && g[k].state === 'wake' && n++ < 1200) { P.inv = 1; H.run(1); } };
    for (const k in R) {
      const at = enter(k), sleep = g[k] && g[k].state === 'sleep'; wake(k); const live = g[k] && g[k].hp > 1; g.S.shards = 50; const deaths = g.S.deaths, seen = new Set(); let n = 0;
      if (g[k]) g[k].hp = 1; while (g[k] && n++ < 5000) { const b = g[k]; seen.add(b.state); P.inv = 1; P.hp = 7; if (b.state !== 'dead') { const dx = b.x + b.w / 2 - P.x - 8; H.hold('right', dx > 34); H.hold('left', dx < -34); if (Math.abs(dx) < 60 && P.atkCd <= 0) { P.face = Math.sign(dx) || 1; g.press(b.y + b.h < P.y - 6 ? 'jump' : 'attack'); } } else H.reset(); H.run(1); g.release('attack'); if (n % 12 === 0) { g.release('jump'); g.render(n / 60); } }
      H.reset(); H.run(90); const won = { gone: !g[k], echo: g.echo, mode: g.mode, gem: g.S.shards - 50 - (g.S.perfect && Object.keys(g.S.perfect).length ? 30 * Object.keys(g.S.perfect).length : 0), again: !!g.echoSpot(), end: g.S.endPending };
      enter(k); wake(k); P.gauge = 0; g.S.shards = 77; P.inv = 0; P.hp = 1; const d0 = g.S.deaths; let m = 0; while (!P.dead && m++ < 3000) { P.hp = 1; H.run(1); } while (g.echo && m++ < 4000) H.run(1); H.run(40); g.render(2);
      out[k] = { at: at === k, sleep, live, ...won, lose: { room: g.room.id === R[k], hp: P.hp, shards: g.S.shards, lost: g.S.lost, deaths: g.S.deaths - d0, again: !!g.echoSpot(), mode: g.mode } };
    }
    // 이기지 않은 보스의 방에는 버섯이 없음
    H.setup('throne', 3, 19, { ...all, bossDead: false }); g.S.bossDead = false; g.loadRoom('throne', { x: 3, y: 19 }); out.none = !g.echoSpot();
    return out;
  });
  check('기억 버섯(1스테이지): 세 보스와 다시 겨루고, 이겨도 엔딩이나 결정이 또 나오지 않음', Object.entries(ech71).filter(([k]) => k !== 'none').every(([, r]) => r.at && r.sleep && r.live && r.gone && !r.echo && r.mode === 'play' && r.gem <= 15 && r.again && !r.end) && ech71.none, JSON.stringify(ech71));
  check('기억 버섯(1스테이지): 져도 같은 방에서 깨어나고 결정·쓰러진 횟수가 그대로', Object.entries(ech71).filter(([k]) => k !== 'none').every(([, r]) => r.lose.room && r.lose.hp === 7 && r.lose.shards >= 77 && !r.lose.lost && r.lose.deaths === 0 && r.lose.again && r.lose.mode === 'play'), JSON.stringify(ech71));

  // 72. 기억 버섯(늪과 2·3스테이지): 이긴 보스와 다시 겨루기. 져도 잃는 것이 없고, 이겨도 엔딩·결정·기록이 어긋나지 않음
  const ech72 = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, R = { keeper: 'fen4', crab: 'ember4', hart: 'frost4' };
    const all = { dash: true, claw: true, djump: true, ember: true, glide: true, vine: true, shade: true, maxHp: 7, nail: 1, bossDead: true, wardenDead: true, owlDead: true, fenDead: true, crabDead: true, hartDead: true };
    const enter = k => { H.setup(R[k], 10, 16, { ...all }); g.S.endPending = false; const e = g.echoSpot(); g.loadRoom(R[k], { x: e.tx, y: e.ty }); g.cancelTransition(); for (const b of ['boss', 'warden', 'owl', 'keeper', 'crab', 'hart']) if (g[b]) return null; H.run(20); g.render(1); g.press('up'); g.handleInput && g.handleInput(); let n = 0; H.run(1); g.release('up'); while (!g.echo && n++ < 120) H.run(1); H.run(30); g.render(1); return g.echo; };
    const wake = k => { let n = 0; while (g[k] && g[k].state === 'sleep' && n++ < 400) { H.hold(k === 'keeper' ? 'left' : 'right'); H.run(1); } H.reset(); while (g[k] && g[k].state === 'wake' && n++ < 1200) { P.inv = 1; H.run(1); } };
    for (const k in R) {
      const at = enter(k), sleep = g[k] && g[k].state === 'sleep'; wake(k); const live = g[k] && g[k].hp > 1; g.S.shards = 50; const deaths = g.S.deaths, seen = new Set(); let n = 0;
      if (g[k]) g[k].hp = 1; while (g[k] && n++ < 5000) { const b = g[k]; seen.add(b.state); P.inv = 1; P.hp = 7; if (b.state !== 'dead') { const dx = b.x + b.w / 2 - P.x - 8; H.hold('right', dx > 34); H.hold('left', dx < -34); if (Math.abs(dx) < 60 && P.atkCd <= 0) { P.face = Math.sign(dx) || 1; g.press(b.y + b.h < P.y - 6 ? 'jump' : 'attack'); } } else H.reset(); H.run(1); g.release('attack'); if (n % 12 === 0) { g.release('jump'); g.render(n / 60); } }
      H.reset(); H.run(90); const won = { gone: !g[k], echo: g.echo, mode: g.mode, gem: g.S.shards - 50 - (g.S.perfect && Object.keys(g.S.perfect).length ? 30 * Object.keys(g.S.perfect).length : 0), again: !!g.echoSpot(), end: g.S.endPending };
      enter(k); wake(k); P.gauge = 0; g.S.shards = 77; P.inv = 0; P.hp = 1; const d0 = g.S.deaths; let m = 0; while (!P.dead && m++ < 3000) { P.hp = 1; H.run(1); } while (g.echo && m++ < 4000) H.run(1); H.run(40); g.render(2);
      out[k] = { at: at === k, sleep, live, ...won, lose: { room: g.room.id === R[k], hp: P.hp, shards: g.S.shards, lost: g.S.lost, deaths: g.S.deaths - d0, again: !!g.echoSpot(), mode: g.mode } };
    }
    // 이기지 않은 보스의 방에는 버섯이 없음
    H.setup('throne', 3, 19, { ...all, bossDead: false }); g.S.bossDead = false; g.loadRoom('throne', { x: 3, y: 19 }); out.none = !g.echoSpot();
    return out;
  });
  check('기억 버섯(늪과 2·3스테이지): 세 보스와 다시 겨루고, 이겨도 엔딩이나 결정이 또 나오지 않음', Object.entries(ech72).filter(([k]) => k !== 'none').every(([, r]) => r.at && r.sleep && r.live && r.gone && !r.echo && r.mode === 'play' && r.gem <= 15 && r.again && !r.end) && ech72.none, JSON.stringify(ech72));
  check('기억 버섯(늪과 2·3스테이지): 져도 같은 방에서 깨어나고 결정·쓰러진 횟수가 그대로', Object.entries(ech72).filter(([k]) => k !== 'none').every(([, r]) => r.lose.room && r.lose.hp === 7 && r.lose.shards >= 77 && !r.lose.lost && r.lose.deaths === 0 && r.lose.again && r.lose.mode === 'play'), JSON.stringify(ech72));

  // 73. 기록 아홉 칸: 마지막 칸을 채우면 금빛 갓과 문양 칸 하나. 그 뒤로는 완벽 회피마다 체력도 한 칸
  const gold = await page.evaluate(() => {
    const g = window.__game, P = g.P, ids = Object.values(g.BIG).flat().map(m => m.id);
    H.setup('frost4', 10, 19, { dash: true, claw: true, vine: true, shade: true, maxHp: 9, met: { hart: true }, bossDead: true, crabDead: true }); g.S.hartDead = false; g.S.perfect = Object.fromEntries(ids.filter(k => k !== 'eclipse').map(k => [k, 1])); g.S.owned = [...'1234567890']; g.loadRoom('frost4', { x: 10, y: 19 }); g.cancelTransition(); let n = 0;
    while (['sleep', 'wake'].includes(g.hart.state) && n++ < 700) { if (g.hart.state === 'sleep') H.hold('right'); else H.reset(); H.run(1); } H.reset();
    const once = () => { const b = g.hart; b.phase = 1; b.state = 'idle'; b.t = 0; b.seq = []; b.turns = 9; b.bigN = 0; P.x = 6 * 24; b.x = 30 * 24; P.hp = 4; P.inv = 0; let m = 0; H.run(2); while (/eclipse/.test(b.state) && m++ < 500) { if (b.t < 0.2) g.press('shade'); else g.release('shade'); H.run(1); if (m % 20 === 0) g.render(m / 60); } H.reset(); const hp = P.hp; for (let i = 0; i < 100; i++) { P.inv = 1; H.run(1); g.render(i / 60); } return hp; };
    const before = g.slotCap(), hp1 = once(), got = { cap: g.slotCap(), own: g.S.owned.includes('A'), eq: g.S.equipped.includes('A'), saved: JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /save/.test(k)))).golden }, hp2 = once();
    return { n: ids.length, before, hp1, ...got, hp2, dup: g.S.owned.filter(v => v === 'A').length };
  });
  check('기록 9칸: 금빛 갓 + 문양 칸 4, 저장됨, 그 뒤 완벽 회피마다 체력 +1', gold.n === 9 && gold.before === 3 && gold.cap === 4 && gold.own && gold.eq && gold.saved && gold.hp1 === 4 && gold.hp2 === 5 && gold.dup === 1, JSON.stringify(gold));
  // 74. 포인터 조준: 마우스로 공격하면 포인터 쪽으로, 키보드로 공격하면 방향키대로. 대시는 뒤를 베어도 그대로 나아감
  const aim = await page.evaluate(() => {
    const g = window.__game, P = g.P, out = {}, cv = g.canvas, r = cv.getBoundingClientRect(), base = { dash: true, ember: true, maxHp: 5 };
    const ev = (type, dx, dy, button = 0, target = cv) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: type === 'pointermove' ? -1 : button, buttons: type === 'pointerdown' ? 1 : 0, clientX: r.left + (P.x + 8 - g.cam.x + dx) / 960 * r.width, clientY: r.top + (P.y + 15 - g.cam.y + dy) / 540 * r.height }));
    const click = (dx, dy, target) => { H.run(30); ev('pointermove', dx, dy, 0, target); ev('pointerdown', dx, dy, 0, target); H.run(1); const o = P.atkDir + (P.atkDir === 'side' ? P.face : ''); ev('pointerup', dx, dy, 0, target); return P.atkT > 0 ? o : '공격 안 됨'; };
    const air = f => { P.y -= 90; P.vy = 0; H.run(1); return f(); };
    H.setup('throne', 20, 19, { ...base, bossDead: true });
    out.right = click(120, 10); out.left = click(-120, 10); out.up = click(15, -120); out.ground = click(-30, 90); out.wrap = click(10, -150, document.getElementById('wrap'));
    H.run(40); P.y -= 100; P.vy = -100; H.run(2); ev('pointermove', 5, 120); ev('pointerdown', 5, 120); H.run(1); out.down = P.atkDir; ev('pointerup', 5, 120);
    H.run(90); H.hold('right'); H.run(10); ev('pointerdown', -120, 0); H.run(2); ev('pointerup', -120, 0); out.back = P.face === -1 && P.vx > 0; H.run(20); out.again = P.face;   // 오른쪽으로 뛰며 왼쪽 베기 → 다시 앞을 봄
    H.reset(); P.x = 12 * 24; H.run(40); H.hold('right'); g.press('dash'); H.run(2); const x0 = P.x; ev('pointerdown', -120, 0); H.run(4); ev('pointerup', -120, 0); out.dash = P.x - x0; g.release('dash'); H.reset(); H.run(60);
    ev('pointermove', -100, 0); H.run(5); g.press('skill'); H.run(1); g.release('skill'); out.ember = g.embers.length ? Math.sign(g.embers[0].vx) : 0; H.run(90); ev('pointermove', 20, -150); g.press('skill'); H.run(1); g.release('skill'); out.emberUp = g.embers.length ? g.embers[0].vy < -300 : false;
    H.run(40); H.hold('up'); out.key = click(120, 0); H.reset(); out.lab = g.lab('attack'); g.render(1);
    // 키보드 공격은 포인터를 무시
    const key = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })); H.run(40); P.face = 1; ev('pointermove', 0, -150); key('keydown', 'KeyJ'); H.run(1); key('keyup', 'KeyJ'); out.byKey = P.atkDir + P.face; out.labKey = g.lab('attack');
    // 설정에서 끄면 마우스도 방향키를 따름
    g.setAim(false); P.face = 1; out.off = click(-100, -100); g.setAim(true); g.aim = { at: null, by: null };
    return out;
  });
  check('포인터 조준: 좌우·위·(공중)아래, 땅에서는 옆으로, 검은 여백 클릭도 공격', aim.right === 'side1' && aim.left === 'side-1' && aim.up === 'up' && aim.ground === 'side-1' && aim.wrap === 'up' && aim.down === 'down', JSON.stringify(aim));
  check('포인터 조준: 달리며·대시하며 뒤를 베어도 나아가던 쪽 그대로, 불씨도 포인터 쪽', aim.back && aim.again === 1 && aim.dash > 20 && aim.ember === -1 && aim.emberUp, JSON.stringify(aim));
  check('포인터 조준: 위 키를 누르면 위로, 키보드 공격과 끈 설정은 예전대로', aim.key === 'up' && aim.lab === '왼쪽 클릭' && aim.byKey === 'side1' && aim.labKey === 'J' && aim.off === 'side1', JSON.stringify(aim));
  // 75. 누르고 있으면 이어서 공격. 진짜 마우스로: 왼쪽을 누른 채 오른쪽으로 대시하고, 포인터를 옮기면 방향도 따라 바뀜
  await page.evaluate(() => { const g = window.__game; g.aim = { at: null, by: null }; H.setup('throne', 16, 19, { dash: true, bossDead: true, maxHp: 5 }); g.render(1); window.HS = n => { const P = g.P, d = []; let was = P.atkT; for (let i = 0; i < n; i++) { H.run(1); if (P.atkT > was) d.push(P.atkDir + (P.atkDir === 'side' ? P.face : '')); was = P.atkT; } return d; }; });
  const at = (dx, dy) => page.evaluate(([dx, dy]) => { const g = window.__game, r = g.canvas.getBoundingClientRect(); return [r.left + (g.P.x + 8 - g.cam.x + dx) / 960 * r.width, r.top + (g.P.y + 15 - g.cam.y + dy) / 540 * r.height]; }, [dx, dy]), hs = n => page.evaluate(n => HS(n), n), hold = {};
  await page.mouse.move(...await at(120, 0)); await page.mouse.down(); hold.right = await hs(90);
  await page.mouse.move(...await at(-120, 0)); hold.left = await hs(60); await page.mouse.move(...await at(10, -120)); hold.up = await hs(60);
  await page.mouse.move(...await at(-120, 0)); await page.evaluate(() => { H.hold('right'); HS(40); }); hold.back = await page.evaluate(() => { const P = window.__game.P; let turn = 0; const x = P.x; for (let i = 0; i < 60; i++) { H.run(1); if (P.face > 0) turn++; } return [turn, P.x > x + 60]; });
  await page.mouse.down({ button: 'right' }); hold.dash = await page.evaluate(() => { let d = 0; for (let i = 0; i < 6; i++) { H.run(1); d = Math.max(d, window.__game.P.dashT); } return d; }); await page.mouse.up({ button: 'right' }); await page.evaluate(() => { H.hold('right', false); H.run(30); }); hold.still = (await hs(60)).length;
  await page.mouse.up(); await hs(30); hold.off = (await hs(90)).length;
  await page.mouse.down({ button: 'right' }); await page.mouse.down(); await hs(5); await page.mouse.up(); hold.offFirst = await page.evaluate(() => { H.run(30); return HS(60).length; }); await page.mouse.up({ button: 'right' });
  hold.key = await page.evaluate(() => { const k = t => window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyJ', bubbles: true })); H.run(30); k('keydown'); const a = HS(90).length; k('keyup'); H.run(30); const b = HS(60).length; window.__game.aim = { at: null, by: null }; return [a, b]; });
  check('누르고 있으면 연속 공격: 간격 그대로, 포인터를 따라 방향이 바뀌고, 떼면 멈춤', hold.right.length >= 4 && hold.right.length <= 5 && hold.right.every(v => v === 'side1') && hold.left.length >= 2 && hold.left.every(v => v === 'side-1') && hold.up.length >= 2 && hold.up.every(v => v === 'up') && hold.off === 0 && hold.key[0] >= 4 && hold.key[1] === 0, JSON.stringify(hold));
  check('연속 공격 중: 뒷걸음질해도 몸이 뒤집히지 않고, 오른쪽 클릭 대시가 되며, 대시 뒤에도 이어짐', hold.back[0] === 0 && hold.back[1] && hold.dash > 0 && hold.still >= 2 && hold.offFirst === 0, JSON.stringify(hold));
  check('페이지 오류 없음', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : '\n모두 통과');
  process.exit(failed ? 1 : 0);
})();
