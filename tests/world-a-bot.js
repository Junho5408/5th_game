// 1스테이지 새 방을 실제 조작으로 지나가 보는 봇 (tests/parts/world-a.js가 페이지에 넣어 씀)
(function () {
  const g = window.__game, P = g.P, tx = () => (P.x + 8) / 24, row = () => (P.y + P.h) / 24 - 1;
  const steer = x => { const d = x - tx(); g.held.right = d > 0.2; g.held.left = d < -0.2; };
  const near = (x, r) => P.onGround && Math.abs(row() - r) < 0.2 && Math.abs(tx() - x) < 0.7;
  const B = window.BOT = {
    log: [], tx, row,
    // 기본은 대시만 (사당까지 온 사람). 능력은 o로
    go(room, x, y, o = {}) { g.aim = { at: null, by: 'key' }; /* 앞 검사가 마우스로 공격했으면 칼이 포인터 쪽으로 나가므로 키보드로 되돌림 */ H.setup(room, x, y, { dash: true, claw: false, djump: false, maxHp: 99, bossDead: false, ...o }); P.hp = 99; g.frames(3); B.log = [room]; return true; },
    say(name, ok) { if (!ok) B.log.push([name, g.room.id, +tx().toFixed(1), +row().toFixed(1)]); return ok; },
    walk(x) { let n = 0; while (Math.abs(tx() - x) > 0.25 && n++ < 500) { steer(x); g.frames(1); } H.reset(); g.frames(3); return B.say('walk ' + x, Math.abs(tx() - x) < 0.8); },
    land(x, r, max = 300) { let n = 0; while (n++ < max) { steer(x); g.frames(1); if (near(x, r)) break; } H.reset(); g.frames(2); return B.say(`land ${x},${r}`, P.onGround && Math.abs(row() - r) < 0.2); },
    // 뛰어서 (x, r)에 내려앉기. at: 여기서 뜀, dash: n번째 프레임에 대시, dj: n번째에 이단 점프, flip: n번째에 달그림자
    hop(x, r, o = {}) {
      if (o.at != null) { let n = 0; while (Math.abs(tx() - o.at) > 0.2 && n++ < 200) { steer(o.at); g.frames(1); } H.reset(); }
      let n = 0; if (!o.fall) g.press('jump');
      while (n++ < 240) { steer(x); if (o.dash === n) { g.press('dash'); g.frames(1); g.release('dash'); } if (o.dj === n) { g.release('jump'); g.press('jump'); } if (o.flip === n) { g.press('shade'); g.frames(1); g.release('shade'); } if (o.hit === n) { if (o.down) g.held.down = true; g.press('attack'); g.frames(1); g.release('attack'); g.held.down = false; } g.frames(1); if (n > 5 && near(x, r)) break; }
      H.reset(); g.frames(1); return B.say(`hop ${x},${r}`, P.onGround && Math.abs(row() - r) < 0.2);
    },
    face(d) { H.hold(d); g.frames(1); H.reset(); g.frames(1); },
    ring(i) { const b = g.hums[i], c = (b.x + 18) / 24; const from = Math.abs(tx() - c); if (from > 1.6) { let n = 0; while (Math.abs(tx() - c) > 1.4 && n++ < 400) { steer(c); g.frames(1); } H.reset(); } B.face(tx() < c ? 'right' : 'left'); g.press('attack'); g.frames(2); g.release('attack'); const ok = b.sw > 0; g.frames(10); return B.say('ring ' + i, ok); },
    slash(d, n = 1, dir) { for (let i = 0; i < n; i++) { if (d) B.face(d); if (dir) g.held[dir] = true; g.press('attack'); g.frames(2); g.release('attack'); g.frames(24); if (dir) g.held[dir] = false; } return true; },
    cast(d, up) { let n = 0; while (P.skillCd > 0 && n++ < 90) g.frames(1); B.face(d); if (up) H.hold('up'); g.press('skill'); g.frames(1); g.release('skill'); H.reset(); g.frames(60); return true; },
    zip(i, x) { const h = g.room.hooks[i]; let n = 0; while (g.ringTarget() !== h && n++ < 90) { if (x != null) steer(x); g.frames(1); } H.reset(); if (g.ringTarget() !== h) return B.say('zip ' + i, false); g.press('skill'); g.frames(1); g.release('skill'); n = 0; while (P.hook && n++ < 90) g.frames(1); return true; },
    glide(pts, x, r) { let n; g.press('jump'); g.frames(12); g.release('jump'); g.frames(1); g.press('jump'); for (const [px, pr] of pts) { n = 0; while (n++ < 500 && row() > pr) { steer(px); g.frames(1); } } n = 0; while (n++ < 420) { steer(x); g.frames(1); if (P.onGround) break; } H.reset(); g.frames(2); return B.say(`glide ${x},${r}`, P.onGround && Math.abs(row() - r) < 0.2); },
    // 두 벽 사이를 번갈아 차고 오름 (벽 왼쪽 면·오른쪽 면 사이)
    chimney(r, first = 6) { let n = 0, d = 'left'; H.hold(d); g.press('jump'); g.frames(first); g.release('jump'); while (row() > r && n++ < 60) { H.reset(); H.hold(d); let k = 0; while (!P.wall && k++ < 40) g.frames(1); g.frames(1); g.press('jump'); g.frames(9); g.release('jump'); d = d === 'left' ? 'right' : 'left'; } H.reset(); return B.say('chimney ' + r, row() <= r + 1); },
    leave(d, max = 900) { const id = g.room.id; let n = 0; if (d === 'up') g.press('jump'); else if (d !== 'down') H.hold(d); while (g.room.id === id && n++ < max) g.frames(1); H.reset(); if (g.room.id !== id) g.clearEnemies(); g.frames(50); return g.room.id; },
    dig(x) { for (let i = 0; i < 5 && P.onGround; i++) { B.walk(x); g.press('jump'); g.frames(3); g.release('jump'); g.held.down = true; g.press('attack'); g.frames(2); g.release('attack'); g.held.down = false; g.frames(30); } return true; },   // 뛰면서 바닥 내려치기
    out() { return B.log.length > 1 ? JSON.stringify(B.log) : ''; },
  };
})();
