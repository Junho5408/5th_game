// 난이도 측정: 보스전을 봇으로 실제로 돌려서
//   1) 공격 예고 시간(실제로 관찰된 tele_* 상태 길이, 단계별)
//   2) 쉬지 않고 때릴 때 걸리는 시간 (= 플레이어가 아무리 잘해도 걸리는 최소 시간에 가까움)
//   3) 피하지 않는 봇이 1분에 맞는 횟수 (= 보스가 주는 압박의 상대 비교)
//   4) 보스에서 가장 가까운 휴식처까지 방 수 (= 다시 도전할 때 걷는 거리)
// 실행: NODE_PATH=$(npm root -g) node tests/difficulty.js [난이도]   [보스 id들]   (난이도: 편하게 | 보통 | 도전, 기본 보통 / 보스: warden,owl,boss,crab,hart 가운데 골라 나눠 돌릴 수 있음)
const { chromium } = require('playwright');
const path = require('path');

const REACT = 0.4;   // 사람이 보고 → 판단 → 누르기까지 넉넉히 잡은 시간(초)

(async () => {
  const diff = process.argv[2] || '보통';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route(/fonts\./, r => r.abort());
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__game);
  const res = await page.evaluate(async ([diff, only]) => {
    const g = window.__game;
    g.manual = true;
    if (g.setDifficulty) g.setDifficulty(diff);
    const reset = () => { for (const k in g.held) g.held[k] = false; };
    const hold = (a, v = true) => (v ? g.press(a) : g.release(a));
    const FPS = 60;   // frames(1) = 1/60초

    // 보스별: 방, 시작 위치, 깨우기, 보스 가져오기, 플레이어 능력/바늘 단계(그 시점에 보통 가진 것)
    const BOSSES = [
      { id: 'warden', name: '광맥 수호자', room: 'mine4', at: [3, 19], get: () => g.warden, flag: 'wardenDead', S: { dash: true, claw: true, nail: 0 } },
      { id: 'owl', name: '종지기 올빼미', room: 'belfry', at: [8, 19], get: () => g.owl, flag: 'owlDead', S: { dash: true, claw: true, djump: true, nail: 1 } },
      { id: 'boss', name: '균사 군주', room: 'throne', at: [3, 19], get: () => g.boss, flag: 'bossDead', S: { dash: true, claw: true, djump: true, nail: 1 } },
      { id: 'crab', name: '화로지기', room: 'ember4', at: [3, 19], get: () => g.crab, flag: 'crabDead', S: { dash: true, claw: true, djump: true, nail: 2, bossDead: true } },
      { id: 'hart', name: '월식의 흰 사슴', room: 'frost4', at: [3, 19], get: () => g.hart, flag: 'hartDead', S: { dash: true, claw: true, djump: true, nail: 2, bossDead: true, crabDead: true } },
    ];
    function setup(b, mortal) {
      g.cancelTransition(); g.newGame();
      Object.assign(g.S, b.S, { maxHp: mortal ? 99 : 5 });
      g.S[b.flag] = false;
      g.loadRoom(b.room, { x: b.at[0], y: b.at[1] }); g.clearEnemies(); reset();
      g.P.hp = g.S.maxHp;
      hold('right'); g.frames(70); reset();
    }
    // 단순한 공격 봇: 보스 쪽으로 붙어서 위/옆으로 벤다 (나는 보스면 점프+이단 점프)
    function botStep(o) {
      const p = g.P, ox = o.x + o.w / 2, oy = o.y + o.h / 2, dx = ox - (p.x + 8), dy = oy - (p.y + 15);
      hold('right', dx > 30); hold('left', dx < -30);
      if (dy < -50 && p.onGround) g.press('jump');
      else if (dy < -50 && !p.onGround && p.vy > -60 && p.airJumps > 0) g.press('jump');
      if (Math.abs(dx) < 60 && Math.abs(dy) < 80 && p.atkCd <= 0) { hold('up', dy < -25); p.face = Math.sign(dx) || 1; g.press('attack'); }
    }
    const out = {};
    for (const b of BOSSES.filter(v => !only || only.split(',').includes(v.id))) {
      // 1·2) 무적으로 때리기: 처치 시간 + 예고 시간 관찰
      setup(b, false);
      const tele = {}; let prev = null, startPhase = 1, since = 0, frames = 0, hits = 0, lastHp = null;
      const maxHp = b.get().hp;
      for (; frames < 60 * 240; frames++) {
        const o = b.get();
        if (!o || o.state === 'dead') break;
        g.P.inv = 1; g.P.hp = 5;
        if (o.state !== prev) {   // 상태가 바뀔 때만 끊음 (예고 중에 단계가 바뀌어도 하나로 셈)
          // 분노로 끊긴 예고는 빼고 잼
          if (prev && /^(tele_|aim)/.test(prev) && !(o.rage > 0)) { const k = prev + '@' + startPhase; tele[k] = Math.min(tele[k] ?? 99, since / FPS); }
          prev = o.state; since = 0; startPhase = o.phase;
        }
        since++;
        if (lastHp != null && o.hp < lastHp) hits++;
        lastHp = o.hp;
        botStep(o); g.frames(1); g.release('attack'); g.release('jump');
      }
      // 3) 압박: 피하지 않는 봇, 60초 동안 맞은 횟수
      setup(b, true);
      let lost = 0;
      for (let f = 0; f < 60 * 60; f++) {
        const o = b.get(); if (!o || o.state === 'dead') break;
        const before = g.P.hp; botStep(o); g.frames(1); g.release('attack'); g.release('jump');
        if (g.P.hp < before) lost += before - g.P.hp;
        if (g.P.hp < 10) g.P.hp = 99;
      }
      out[b.id] = { name: b.name, hp: maxHp, killSec: +(frames / FPS).toFixed(1), swingsLanded: hits, tele, hitsPerMin: lost };
    }
    // 4) 다시 도전 거리: 보스 방 → 가장 가까운 휴식처 (방 수, 링크 양방향)
    const R = window.WORLD.rooms, adj = {};
    for (const id in R) for (const d in R[id].links) { const t = R[id].links[d].to; (adj[id] ||= new Set()).add(t); (adj[t] ||= new Set()).add(id); }
    const hasBench = id => R[id].ents.some(e => e.type === 'R');
    out.runback = {};
    for (const [id, room] of [['warden', 'mine4'], ['owl', 'belfry'], ['boss', 'throne'], ['crab', 'ember4'], ['hart', 'frost4']]) {
      const seen = { [room]: 0 }, q = [room];
      while (q.length) { const c = q.shift(); if (hasBench(c)) { out.runback[id] = { rooms: seen[c], bench: c }; break; } for (const n of adj[c] || []) if (!(n in seen)) { seen[n] = seen[c] + 1; q.push(n); } }
    }
    return out;
  }, [diff, process.argv[3] || '']);
  await browser.close();

  console.log(`난이도: ${diff}\n`);
  let warn = 0;
  for (const id of ['warden', 'owl', 'boss', 'crab', 'hart']) {
    const r = res[id]; if (!r) continue;
    console.log(`■ ${r.name}  체력 ${r.hp} · 쉬지 않고 때려도 ${r.killSec}초 · 피하지 않으면 1분에 ${r.hitsPerMin}번 맞음 · 휴식처까지 ${res.runback[id].rooms}방 (${res.runback[id].bench})`);
    for (const [k, v] of Object.entries(r.tele).sort()) {
      const low = v < REACT;
      if (low) warn++;
      console.log(`   ${low ? '⚠' : ' '} 예고 ${k.padEnd(18)} ${v.toFixed(2)}초${low ? `  ← ${REACT}초보다 짧음` : ''}`);
    }
  }
  console.log(`\nJSON ${JSON.stringify(res)}`);
  console.log(warn ? `\n예고가 짧은 공격 ${warn}개` : '\n모든 예고가 기준 이상');
})();
