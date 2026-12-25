// 2·3스테이지의 중간 보스 둘
//
// 흙타래 (kiln9, 'coil', coilDead)  빚다 만 큰 항아리. 물레 위에 흙 띠를 쌓아 몸을 세우고 단지 뚜껑을 눌러쓴 것.
//   꼬리 휩쓸기 · 용수철 뛰기 · 굴렁쇠(베어서 되돌려 보내면 크게 다침) · 물레 돌기 · 바닥 가마숨 · (2단계) 뚜껑 던지기
//   풀무를 치면 솟는 바람에 물레 돌던 흙타래가 떠올라 무너짐
// 겹귀 (moon7, 'ear', earDead)  달에서 방아를 찧다 내려온 토끼. 한쪽 귀는 환한 달, 한쪽 귀는 그늘진 달.
//   방아 찧기 · 세 번 뛰기 · 별떡(그림자에서는 굳음) · 겹귀 날리기(환한 귀는 빛에서만, 그늘진 귀는 그림자에서만 다침) · 절굿공이 던지기 · (2단계) 엇갈린 달빛, 그림자 짝
//   뛰어오른 사이에 달그림자로 뒤집으면 못에 비친 제 모습에 놀라 떨어짐
//
// game.js의 보스 틀(등장·분노·처치·묶음·기억 버섯)을 그대로 씀. WD.attachMid(E) → { reset, spawn, list, hits, swing, update, draw, … }
(function () {
  'use strict';
  const WD = window.WORLD, T = WD.T;
  const DEF = {
    coil: {
      hp: 220, w: 64, h: 72, flag: 'coilDead', tune: 'kilnBoss', light: ['#ffb27a', '#ffd06a'], pad: 62,
      combos: { 1: ['<sweep', 'hoop', '<sweep spring', 'spin', '>hoop spring', 'vents', '>spin sweep'], 2: ['lid sweep', 'hoop spin', '<sweep sweep spring', 'spring spring', 'vents hoop', 'lid spin', 'spin vents'] },
      come: { at: 1.7, stir: [0.45, 0.9, 1.35], col: '#ffb27a', sfx: 'rock', roar: ['roar', 'crumble'], name: '흙타래', line: '끝내 가마에 들지 못한 큰 항아리' },
      rage: { col: '#7ae0d0', name: '흙타래', line: '쌓인 띠마다 유약이 흘러, 저 혼자 구워지기 시작한다', roar: ['roar', 'flame'], next: 'idle' },
      die: { pop: 1.5, end: 2.9, col: '#ffcf9a', sfx: 'rock', cry: 'crumble', shards: 40, flag: 'coilDead', room: 'kiln9', line: '물레가 멎고, 마침내 제 모양으로 굳었다' }, echo: ['kiln9', 6, 19],
    },
    ear: {
      hp: 285, w: 50, h: 82, flag: 'earDead', tune: 'moonBoss', light: ['#e6dcff', '#ffd6a0'], pad: 60,
      combos: { 1: ['<pound', 'hops', '>stars', 'ears', '<pound pound', '>throw', 'stars hops', 'ears pound', 'throw pound'], 2: ['moons', 'hops ears', '<pound pound hops', 'throw stars', 'ears ears', 'moons pound', '>throw hops', 'stars ears'] },
      come: { at: 1.8, stir: [0.5, 1, 1.45], col: '#d9ccff', sfx: 'toll', roar: ['roar', 'star'], name: '겹귀', line: '두 달을 한 귀씩 듣는 방아꾼' },
      rage: { col: '#ff9ad0', name: '겹귀', line: '못 속의 그림자가, 따로 방아를 찧기 시작한다', roar: ['roar', 'release'], next: 'idle' },
      die: { pop: 1.6, end: 3, col: '#e6dcff', sfx: 'star', cry: 'release', shards: 50, flag: 'earDead', room: 'moon7', line: '공이를 내려놓고, 달 한가운데로 돌아갔다' }, echo: ['moon7', 12, 19],
    },
  };
  const POSES = { hop3: 'air', mid: 'idle' };

  WD.attachMid = E => {
    const { P, INK, GRAV, snd, burst, cx, cy, overlap, TL, mass, form, poly, ell, limb, strokes, dots, halo, at, lerp, hexA, ease, spore, threads, teleC, blink, litSprite, tileAt } = E;
    for (const k in DEF) { const D = DEF[k]; E.COMBOS[k] = D.combos; E.COME[k] = { ...D.come, tune: D.tune }; E.RAGE[k] = D.rage; E.DIE[k] = D.die; E.WALL_PAD[k] = D.pad; const [room, x, y] = D.echo; E.ECHO[room] = [k, x, y]; }
    Object.assign(E.POSE, POSES);
    let M = { b: null, kind: null, obj: [], blown: {} };
    const floorY = 20 * T, reset = () => { M = { b: null, kind: null, obj: [], blown: {} }; }, list = () => [M.b], still = () => !!(E.room && E.room.still && E.phase === 1);
    function spawn(e) {
      const D = DEF[e.type]; if (!D) return false;
      if (E.echo || !E.S[D.flag]) { M.kind = e.type; M.b = { x: e.x * T - D.w / 2 + 12, y: (e.y + 2) * T - D.h, w: D.w, h: D.h, hp: E.BHP(D.hp), maxHp: E.BHP(D.hp), vx: 0, vy: 0, state: 'sleep', t: 0, face: -1, flash: 0, last: null, phase: 1, hx: 0, spin: 0 }; } return true;
    }
    const BAD = ['dead', 'sleep', 'wake'], hurtBox = b => M.kind === 'coil' ? { x: b.x - 8, y: b.y - 12, w: b.w + 16, h: b.h + 12 } : { x: b.x - 8, y: b.y - 6, w: b.w + 16, h: b.h + 6 };
    const debut = (b, seq) => { if (b.phase === 2 && !b.shown) { b.shown = true; b.seq = seq; b.len = seq.length; } };   // 2단계의 첫 기술은 언제나 새 기술
    const hits = () => M.b ? [[M.b, M.kind, hurtBox(M.b), BAD]] : [];
    const can = () => !P.dead && P.hazardT <= 0, touch = (box, x) => { if (can() && overlap(P, box)) E.hurt(1, x); };
    const wave = (x, d, top, col, kind) => E.waves.push({ x: x - 13, y: floorY - 26, w: 26, h: 26, vx: d, top, rise: 0.2, life: 3.2, kind, color: col });
    const walls = b => [1.4 * T, (E.room.w - 1.4) * T - b.w];
    // 칼에 닿는 것: 굴렁쇠를 되돌려 침
    function swing(box) { let up = false; for (const o of M.obj) if (o.k === 'hoop' && !P.swingHits.has(o) && overlap(box, { x: o.x - 22, y: o.y - 22, w: 44, h: 44 })) { P.swingHits.add(o); o.mine = true; o.vx = (P.atkDir === 'side' ? P.face : Math.sign(cx(M.b || P) - o.x) || 1) * 430; o.vy = -120; o.t = 0; snd('clink', o.x); E.slashSpark(o.x, o.y); E.shake(4); E.addGauge(8); up = true; } return up; }

    function update(dt) {
      const b = M.b; objects(dt); if (!b) return; const D = DEF[M.kind];
      b.flash = Math.max(0, b.flash - dt); const fall = () => { b.vy = Math.min(1100, b.vy + GRAV * dt); if (E.moveY(b, b.vy * dt, false) === 'down') { b.vy = 0; return true; } return false; };
      if (b.state === 'dead') { M.obj = []; E.dyingFall(b, dt); if (E.dyingStep(b, dt)) M.b = null; return; }
      if (b.rage > 0) { M.obj = []; E.rageStep(b, dt); fall(); return; }
      const dx = cx(P) - cx(b), toP = Math.sign(dx) || 1, fast = b.phase === 2; b.t -= dt;
      if (b.state === 'sleep') { if (P.x > 7 * T && P.y > 10 * T || (M.kind === 'ear' && P.y > 13 * T)) E.awaken(b, M.kind); }
      else if (b.state === 'wake') { if (E.comeStep(b, dt)) { b.state = 'idle'; b.t = 0.45; } }
      else (M.kind === 'coil' ? coil : ear)(b, dt, dx, toP, fast, fall);
      if (M.b && !['sleep', 'wake', 'dead', 'stun'].includes(b.state)) touch({ x: b.x + 6, y: b.y + 8, w: b.w - 12, h: b.h - 10 }, cx(b));
    }
    const walk = (b, v, dt) => { const [lo, hi] = walls(b); b.x = Math.max(lo, Math.min(hi, b.x + v * dt)); return b.x === lo || b.x === hi; };

    // ───────────── 흙타래 ─────────────
    const SWEEP = 172;
    function coil(b, dt, dx, toP, fast, fall) {
      const R = E.room; b.spin += dt * (b.state === 'spin' ? 22 : b.state === 'idle' ? 5 : 1.5);
      switch (b.state) {
        case 'idle': b.face = toP; if (Math.abs(dx) > 120) walk(b, toP * (fast ? 96 : 74), dt);
          if (b.t <= 0) { debut(b, ['lid', 'sweep']); const k = E.nextMove(b, 'coil'); b.state = 'tele_' + k; b.t = TL({ sweep: fast ? 0.46 : 0.54, spring: 0.5, hoop: 0.5, spin: 0.6, vents: 0.55, lid: 0.55 }[k]); snd({ sweep: 'crumble', spring: 'crumble', hoop: 'rock', spin: 'gather', vents: 'gather', lid: 'clink' }[k], cx(b), 0.8); } break;
        case 'tele_sweep': if (b.t <= 0) { b.state = 'sweep'; b.t = 0.36; snd('swoop', cx(b)); E.shake(5); } break;
        case 'sweep': { const u = 1 - b.t / 0.36, L = SWEEP * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2); if (u < 0.75) touch({ x: b.face > 0 ? cx(b) + 20 : cx(b) - 20 - L, y: floorY - 26, w: L, h: 24 }, cx(b)); if (Math.random() < 0.5) burst(cx(b) + b.face * (30 + L), floorY - 4, 2, '#d9a37a', 120, 0.4, 3); if (b.t <= 0) { b.state = 'recover'; b.t = fast ? 0.5 : 0.72; } break; }
        case 'tele_spring': b.face = toP; if (b.t <= 0) { b.state = 'spring'; b.vy = -840; b.vx = Math.max(-430, Math.min(430, dx / 0.92)); snd('djump', cx(b)); snd('rock', cx(b), 0.6); burst(cx(b), floorY, 14, '#d9a37a', 220, 0.5, 3); } break;
        case 'spring': walk(b, b.vx, dt); if (b.vy > -200) b.vy += GRAV * 0.35 * dt; if (fall()) { b.vx = 0; b.state = 'recover'; b.t = fast ? 0.6 : 0.85; E.shake(11); snd('boom', cx(b)); burst(cx(b), floorY, 26, '#e8b48a', 330, 0.6, 4); for (const d of [-1, 1]) wave(cx(b) + d * 46, d * 95, fast ? 330 : 280, fast ? '#7ae0d0' : '#d9a37a', 'mud'); } return;
        case 'tele_hoop': if (b.t <= 0) { snd('spit', cx(b)); snd('rock', cx(b), 0.6); E.shake(4); for (let i = 0; i < (fast ? 2 : 1); i++) M.obj.push({ k: 'hoop', x: cx(b) + b.face * 40, y: b.y + 6, vx: b.face * (250 + i * 90), vy: -140 - i * 160, delay: i * 0.5, t: 0, a: 0, bounces: 0, trail: 0, fast }); b.state = 'recover'; b.t = fast ? 0.75 : 1; } break;
        case 'tele_spin': b.face = toP; if (b.t <= 0) { b.state = 'spin'; b.t = fast ? 2.1 : 1.8; b.vx = b.face * 120; b.fling = 0.35; b.lift = 0; M.blown = {}; snd('gust', cx(b)); } break;
        case 'spin': {
          b.vx += (toP * (fast ? 330 : 270) - b.vx) * Math.min(1, dt * 2.1); if (walk(b, b.vx, dt)) b.vx *= -0.7; if (Math.random() < 0.5) burst(cx(b), floorY - 3, 1, '#c98a64', 200, 0.4, 3);
          if ((b.fling -= dt) <= 0) { b.fling = fast ? 0.34 : 0.46; const d = Math.random() < 0.5 ? -1 : 1; snd('spit', cx(b), 0.5); E.projs.push({ x: cx(b) - 8, y: b.y - 4, w: 15, h: 15, vx: d * (90 + Math.random() * 190), vy: -420 - Math.random() * 120, g: 980, life: 3, kind: 'mud', color: fast ? '#8fe8d8' : '#d9a37a' }); }
          const z = (R.wind || []).find(z => z.bel && z.live && z.live() && cx(b) > (z.x0 - 0.6) * T && cx(b) < (z.x1 + 1.6) * T); if (z) { b.state = 'float'; b.t = 0.85; b.vx = 0; b.vy = -300; b.zx = (z.x0 + z.x1 + 1) / 2 * T; snd('gust', cx(b)); snd('crumble', cx(b)); E.shake(5); break; }
          if (b.t <= 0) { b.vx = 0; b.state = 'recover'; b.t = fast ? 0.7 : 1; } break;
        }
        case 'float': b.x += (b.zx - cx(b)) * Math.min(1, dt * 6); b.y += (floorY - 5.6 * T - b.h - b.y) * Math.min(1, dt * 3.4); b.vy = 0; if (Math.random() < 0.5) burst(cx(b), b.y + b.h, 2, '#d9a37a', 180, 0.5, 3); if (b.t <= 0) { b.state = 'topple'; b.vy = 0; } return;   // 풀무 바람에 떠오른 물레
        case 'topple': if (fall()) { b.state = 'stun'; b.t = 2.7; b.seq = []; b.hp -= E.nailDamage() * 2; b.flash = 0.12; E.shake(13); E.freeze(0.1); snd('boom', cx(b)); snd('rock', cx(b)); burst(cx(b), floorY, 40, '#e8b48a', 380, 0.8, 4); E.addGauge(22); if (b.hp <= 0) E.defeat(b, 'coil'); else if (b.phase === 1 && b.hp <= b.maxHp / 2) E.enrage(b, 'coil'); } return;
        case 'tele_vents': if (b.t <= 0) { E.shake(7); snd('boom', cx(b), 0.7); const zs = R.wind.map(z => (z.x0 + z.x1 + 1) / 2 * T); for (const x of zs) E.addCol(x, { warn: TL(0.75), live: 0.6, w: 74, h: 12 * T }); const n = fast ? 5 : 3; for (let i = 0; i < n; i++) M.obj.push({ k: 'aim', t: -0.35 - i * (fast ? 0.42 : 0.55) }); b.state = 'recover'; b.t = fast ? 1.5 : 1.6; } break;
        case 'tele_lid': if (b.t <= 0) { snd('dash', cx(b)); M.obj.push({ k: 'lid', x: cx(b) + b.face * 20, y: b.y - 10, vx: b.face * 470, back: false, t: 0, a: 0 }); b.state = 'bare'; b.t = 2.6; } break;   // 뚜껑이 돌아올 때까지 민머리: 틈
        case 'bare': b.face = toP; if (!M.obj.some(o => o.k === 'lid')) { b.state = 'recover'; b.t = 0.3; snd('clink', cx(b)); } else if (b.t <= -1) M.obj = M.obj.filter(o => o.k !== 'lid'); break;
        case 'recover': case 'stun': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.3 : 0.55; } break;
        default: b.state = 'idle'; b.t = 0.4;
      }
      fall();
    }

    // ───────────── 겹귀 ─────────────
    function ear(b, dt, dx, toP, fast, fall) {
      const W = E.room.w * T, flipped = b.lastPhase != null && b.lastPhase !== E.phase; b.lastPhase = E.phase; b.twinX = fast ? W - cx(b) : null;
      const pound = x => { for (const d of [-1, 1]) wave(x + d * 34, d * 105, fast ? 310 : 260, '#cdb8ff', 'crystal'); E.shake(9); snd('boom', x); snd('toll', x, 0.5); burst(x, floorY, 18, '#e6dcff', 280, 0.6, 3); };
      switch (b.state) {
        case 'idle': b.face = toP; if (Math.abs(dx) > 130) { if (fall() && b.vy === 0) { b.vy = -190; } walk(b, toP * (fast ? 120 : 92), dt); }
          if (b.t <= 0 && b.y + b.h > floorY - 3) { debut(b, ['moons']); const k = E.nextMove(b, 'ear'); b.state = 'tele_' + k; b.t = TL({ pound: fast ? 0.46 : 0.56, hops: 0.48, stars: 0.55, ears: 0.6, throw: 0.55, moons: 0.7 }[k]); b.vy = 0; snd({ pound: 'gather', hops: 'crumble', stars: 'toll', ears: 'release', throw: 'gather', moons: 'gather' }[k], cx(b), 0.8); } break;
        case 'tele_pound': if (b.t > 0.16) b.face = toP; if (b.t <= 0) { b.state = 'pound'; b.t = 0.24; pound(cx(b) + b.face * 62); if (b.twinX != null && E.phase === 1) pound(b.twinX - b.face * 62); } break;
        case 'pound': if (b.t > 0.1) touch({ x: b.face > 0 ? cx(b) + 14 : cx(b) - 98, y: floorY - 66, w: 84, h: 66 }, cx(b)); if (b.t <= 0) { b.state = 'recover'; b.t = fast ? 0.5 : 0.72; } break;
        case 'tele_hops': b.face = toP; if (b.t <= 0) { b.n = 3; b.state = 'hop'; b.vy = -690; b.vx = Math.max(-300, Math.min(300, dx / 0.66)); snd('djump', cx(b)); } break;
        case 'hop': {
          walk(b, b.vx, dt);
          if (flipped && b.y + b.h < floorY - 20) { b.state = 'tumble'; b.vx = 0; b.vy = Math.max(b.vy, 200); snd('hurt', cx(b), 0.6); snd('crumble', cx(b)); burst(cx(b), cy(b), 22, '#ffe9b4', 260, 0.7, 3, 0); break; }
          if (fall()) { E.shake(6); snd('land', cx(b)); burst(cx(b), floorY, 10, '#e6dcff', 200, 0.5, 3); if (--b.n > 0) { b.state = 'crouch'; b.t = 0.2; } else { pound(cx(b)); b.state = 'recover'; b.t = fast ? 0.65 : 0.9; } } return;
        }
        case 'crouch': b.face = toP; if (b.t <= 0) { b.state = 'hop'; b.vy = -690; b.vx = Math.max(-320, Math.min(320, dx / 0.66)); snd('djump', cx(b), 0.8); } break;
        case 'tumble': if (fall()) { b.state = 'stun'; b.t = 2.1; b.seq = []; E.shake(9); snd('boom', cx(b)); burst(cx(b), floorY, 22, '#ffe9b4', 300, 0.7, 4); E.addGauge(16); } return;
        case 'tele_stars': if (b.t <= 0) { const n = fast ? 7 : 5; snd('star', cx(b)); snd('toll', cx(b)); E.shake(5); for (let i = 0; i < n; i++) { const tt = 1.05 + (i % 3) * 0.14, g = 820, x0 = cx(b) + b.face * 26, y0 = b.y + 24, tx = Math.max(1.6 * T, Math.min(W - 1.6 * T, cx(P) + (i - (n - 1) / 2) * 84)); E.projs.push({ x: x0 - 9, y: y0 - 9, w: 17, h: 17, vx: (tx - x0) / tt, vy: (floorY - y0 - 0.5 * g * tt * tt) / tt, g, life: 6, kind: 'star', color: '#ffe9b4' }); } b.state = 'recover'; b.t = fast ? 0.85 : 1.1; } break;
        case 'tele_ears': b.face = toP; if (b.t <= 0) { const n = fast ? 3 : 2, s0 = E.phase; for (let i = 0; i < n; i++) M.obj.push({ k: 'cres', s: (s0 + i) % 2, x: cx(b) + b.face * 30, y: floorY - 30, vx: b.face * 330, delay: i * 0.62, t: 0 }); snd('swoop', cx(b)); b.state = 'recover'; b.t = 0.5 + n * 0.5; } break;
        case 'tele_throw': b.face = toP; if (b.t <= 0) { snd('dash', cx(b)); snd('swoop', cx(b)); M.obj.push({ k: 'pestle', x: cx(b) + b.face * 34, y: floorY - 22, vx: b.face * 440, t: 0, a: 0, back: false }); b.state = 'empty'; b.t = 3.4; } break;
        case 'empty': b.face = toP; if (!M.obj.some(o => o.k === 'pestle')) { b.state = 'recover'; b.t = 0.35; snd('clink', cx(b)); } else if (b.t <= -4) M.obj = M.obj.filter(o => o.k !== 'pestle'); break;
        case 'tele_moons': { const to = W / 2 - cx(b); walk(b, Math.max(-260, Math.min(260, to * 6)), dt); if (b.t <= 0) { b.state = 'moons'; b.t = 0.6; const s = E.phase; for (let r = 0; r < 2; r++) M.obj.push({ k: 'pillars', s: r ? 1 - s : s, t: -r * 1.35, warn: TL(1.0), live: 0.42, n: 7 }); snd('release', cx(b)); E.shake(6); } break; }
        case 'moons': if (!M.obj.some(o => o.k === 'pillars')) { b.state = 'recover'; b.t = 1.3; } break;
        case 'recover': case 'stun': if (b.t <= 0) { b.state = 'idle'; b.t = fast ? 0.28 : 0.5; } break;
        default: b.state = 'idle'; b.t = 0.4;
      }
      // 그림자 짝: 2단계에는 방 한가운데를 거울 삼아 같이 움직임. 그림자 쪽에 있을 때만 다침
      if (b.twinX != null && E.phase === 1 && !['stun', 'recover', 'idle'].includes(b.state)) touch({ x: b.twinX - b.w / 2 + 6, y: b.y + 8, w: b.w - 12, h: b.h - 10 }, b.twinX);
      if (b.state !== 'idle' || Math.abs(dx) <= 130) fall();
    }

    // ───────────── 따로 날아다니는 것들 ─────────────
    const pillarW = () => (E.room.w - 2) * T / 7;
    function objects(dt) {
      const b = M.b, W = E.room.w * T;
      for (const o of M.obj) {
        if (o.dead) continue;
        if (o.delay > 0) { o.delay -= dt; continue; } const was = o.t; o.t += dt;
        if (o.k === 'hoop') {
          o.vy += 1150 * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.a += o.vx / 20 * dt; if (o.y > floorY - 20) { if (o.vy > 160) snd('rock', o.x, 0.35); o.y = floorY - 20; o.vy = o.vy > 220 ? -o.vy * 0.32 : 0; }
          if (o.x < T + 20 || o.x > W - T - 20) { o.x = Math.max(T + 20, Math.min(W - T - 20, o.x)); o.vx *= -1; o.bounces++; snd('rock', o.x, 0.7); burst(o.x, o.y, 8, '#d9a37a', 200, 0.5, 3); if (o.mine || o.bounces > 1) o.dead = true; }
          if (o.fast && !o.mine && o.vy === 0 && (o.trail -= dt) <= 0 && o.vx) { o.trail = 0.3; M.obj.push({ k: 'patch', x: o.x, t: -0.12 }); }
          if (o.mine) { if (b && !BAD.includes(b.state) && overlap({ x: o.x - 18, y: o.y - 18, w: 36, h: 36 }, hurtBox(b))) { o.dead = true; b.hp -= E.nailDamage() * 2; b.flash = 0.12; snd('hit', o.x); snd('rock', o.x); E.shake(7); E.freeze(0.07); burst(o.x, o.y, 26, '#ffcf9a', 320, 0.7, 4); if (b.hp <= 0) E.defeat(b, 'coil'); else if (b.phase === 1 && b.hp <= b.maxHp / 2) E.enrage(b, 'coil'); break; } }
          else touch({ x: o.x - 14, y: o.y - 14, w: 28, h: 32 }, o.x); if (o.t > 7) o.dead = true;
        } else if (o.k === 'patch') { if (o.t > 0.1 && o.t < 0.85) touch({ x: o.x - 11, y: floorY - 20, w: 22, h: 20 }, o.x); if (o.t > 1) o.dead = true; }
        else if (o.k === 'aim') { if (was < 0 && o.t >= 0) { E.addCol(Math.max(2 * T, Math.min(W - 2 * T, cx(P))), { warn: TL(0.62), live: 0.34, w: 44, h: 9 * T }); snd('gather', cx(P), 0.5); o.dead = true; } }
        else if (o.k === 'lid') {   // 나갈 때는 머리 위로, 돌아올 때는 발밑으로
          o.a += dt * 24; o.x += o.vx * dt; if (!o.back) { o.y += (floorY - 74 - o.y) * Math.min(1, dt * 5); if (o.x < T + 26 || o.x > W - T - 26) { o.back = true; o.vx = 0; o.wait = TL(0.42); o.x = Math.max(T + 26, Math.min(W - T - 26, o.x)); snd('clink', o.x); E.shake(4); } }
          else { o.y += (floorY - 15 - o.y) * Math.min(1, dt * 10); if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) { o.vx = (Math.sign((b ? cx(b) : W / 2) - o.x) || 1) * 440; snd('swoop', o.x); } } else if (!b || Math.abs(o.x - cx(b)) < 24) o.dead = true; }
          touch({ x: o.x - 19, y: o.y - 8, w: 38, h: 16 }, o.x);
        } else if (o.k === 'cres') { o.x += o.vx * dt; if (E.phase === o.s) touch({ x: o.x - 13, y: o.y - 20, w: 26, h: 46 }, o.x); if (o.x < 10 || o.x > W - 10) o.dead = true; }
        else if (o.k === 'pestle') {   // 그림자에서는 허공에 굳음
          if (still()) continue; o.a += dt * 17; o.x += o.vx * dt; if (!o.back && (o.x < T + 30 || o.x > W - T - 30)) { o.back = true; o.vx = 0; o.wait = TL(0.4); snd('clink', o.x); E.shake(5); burst(o.x, o.y, 12, '#e6dcff', 220, 0.5, 3); }
          if (o.back) { if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) { o.vx = (Math.sign((b ? cx(b) : W / 2) - o.x) || 1) * 470; snd('swoop', o.x); } } else if (!b || Math.abs(o.x - cx(b)) < 26) o.dead = true; }
          touch({ x: o.x - 22, y: o.y - 12, w: 44, h: 28 }, o.x);
        } else if (o.k === 'pillars') {
          if (was < 0 && o.t >= 0) snd('gather', cx(P)); if (was < o.warn && o.t >= o.warn) { snd('release', cx(P)); snd('boom', cx(P), 0.7); E.shake(9); }
          if (o.t > o.warn + 0.04 && o.t < o.warn + o.live) { const i = Math.floor((cx(P) - T) / pillarW()), s = (i + o.s) % 2; if (s === E.phase && can()) E.hurt(1, cx(P) - P.face); } if (o.t > o.warn + o.live + 0.25) o.dead = true;
        }
      }
      M.obj = M.obj.filter(o => !o.dead);
    }

    // ───────────── 그림: 흙타래 ─────────────
    //            [눌림, 기움, 띠 사이, 뚜껑 뜸, 꼬리, 팔 각도, 눈 크기]
    const COIL = {
      idle: [0, 0, 1, 2, 0, 0.2, 1], sleep: [16, 0, 0.5, -3, 0, 0.8, 0], wake: [-10, -0.05, 1.5, 12, 0, -1.7, 1.4], dead: [18, 0.1, 0.5, -2, 0, 0.9, 0], recover: [8, 0.07, 0.85, 0, 0.1, 0.9, 0.7], stun: [22, 0.24, 0.55, 8, 0, 0.9, 0.3],
      tele_sweep: [4, -0.24, 1, 3, -0.7, -0.9, 1.2], sweep: [10, 0.26, 0.9, 2, 1, 0.6, 1.2], tele_spring: [30, 0, 0.42, -2, 0, 0.5, 0.8], spring: [-26, 0.08, 1.7, 8, 0, -1.4, 1.3], tele_hoop: [-6, -0.2, 1.3, 16, 0, -1.6, 1.2], tele_spin: [8, -0.1, 0.9, 1, -0.3, -0.5, 0.6], spin: [2, 0, 1.05, 4, 0.34, -0.2, 1.1],
      tele_vents: [-14, 0, 1.4, 20, 0, -2.1, 1.4], tele_lid: [2, -0.3, 1.1, 10, 0, -2.2, 1.2], bare: [0, 0.04, 1, 2, 0, 0.2, 1.3], float: [-16, 0.3, 1.9, 14, 0.2, -2, 1.5], topple: [-20, 0.5, 2, 20, 0.2, -2.2, 1.6],
    };
    // 단지 뚜껑: 눈을 가리는 챙과 꼭지
    function lidArt(C, W, hot) { mass(poly([[-31, 3], [-30, -5, -17, -10], [0, -18, 17, -10], [30, -5, 31, 3], [16, 9, 0, 9], [-16, 9, -31, 3]]), C(hot ? '#3f9f98' : '#b0694c'), -31, -14, 62, 22, { lw: 2.1, s: 4 }); if (!W) strokes(hot ? 'rgba(220,255,244,0.6)' : 'rgba(255,226,190,0.4)', 1.6, () => { const c = E.ctx; c.moveTo(-23, -2); c.quadraticCurveTo(0, -11, 23, -2); }); mass(poly([[-5, -12], [-7, -18, -4.5, -21], [0, -24, 4.5, -21], [7, -18, 5, -12]]), C(hot ? '#ffcf7a' : '#e89a64'), -7, -23, 14, 11, { lw: 1.8, s: 2 }); }
    function drawCoilBody(b, time) {
      const c = E.ctx, st = E.ragePose(b, 'tele_spring', 'wake'), W = b.flash > 0, C = teleC(W, blink(b.state, time)), hot = E.isHot(b), out = st === 'sleep' || st === 'dead';
      const want = COIL[st] || COIL.idle, p = b.pose ||= want.slice(); for (let i = 0; i < want.length; i++) p[i] = lerp(p[i], want[i], Math.min(1, E.rdt * (st === 'sweep' ? 30 : 15))); const [sq, lean, gap, lid, tail, arm, eye] = p, br = Math.sin(time * (out ? 1.2 : 2.6));
      const clay = hot ? ['#d8744c', '#c9623f', '#e08a5a'] : ['#cfcad6', '#b9b2c4', '#e2dce4'], gl = hot ? '#5fd0c4' : null; if (st.startsWith('tele') || (st === 'dead' && b.t > 0.6)) c.translate(Math.sin(time * 62) * 1.2, 0);
      // 물레
      const sp = b.spin; mass(poly([[-9, -4], [9, -4], [13, 0], [-13, 0]]), C('#5f4438'), -13, -4, 26, 5, { lw: 1.6, s: 1 }); mass(poly([[-44, -11], [-44, -15, -30, -16], [30, -16], [44, -15, 44, -11], [42, -4, 24, -3], [-24, -3], [-42, -4, -44, -11]]), C('#9a6c50'), -44, -16, 88, 13, { lw: 2, s: 2.6 });
      if (!W) strokes('rgba(60,26,20,0.6)', 2, () => { for (let i = 0; i < 7; i++) { const a = sp + i / 7 * 6.283; if (Math.cos(a) < 0) continue; const x = Math.sin(a) * 42; c.moveTo(x, -13); c.lineTo(x * 0.95, -5); } });
      // 바닥을 쓰는 꼬리 (흙 띠의 끝)
      if (Math.abs(tail) > 0.06) { const L = tail > 0 ? tail * SWEEP : tail * 46, y = -14, pts = []; for (let i = 0; i <= 13; i++) { const u = i / 13; pts.push([20 * Math.sign(L) * (1 - u) * 0.6 + L * u + (L > 0 ? 22 : -20) * u, y - (tail < 0 ? u * 34 : Math.sin(u * 6.4 - time * 24) * 5 * (1 - u))]); } for (let i = 13; i > 0; i--) { const [x, yy] = pts[i], r = 12 - i * 0.45; mass(ell(x, yy, r * 1.3, r), C(clay[i % 3]), x - r, yy - r, r * 2, r * 2, { lw: 1.9, s: 2.4 }); } if (tail > 0.4 && !W) strokes('rgba(255,226,200,0.6)', 2.4, () => { for (const k of [0, 1, 2]) { c.moveTo(40 + k * 22, -30 - k * 4); c.lineTo(80 + k * 30, -28 - k * 4); } }); }
      c.translate(0, -15); c.rotate(lean * 0.4); if (!W && !out) { c.save(); c.translate(0, -34); halo(74, hot ? '#7ae0d0' : '#ffb27a', 0.22); c.restore(); }
      // 쌓은 흙 띠 다섯: 물레가 돌면 저마다 다른 쪽으로 흔들림
      const N = st === 'tele_hoop' || (b.last === 'hoop' && b.state === 'recover') ? 5 : 5, H = Math.max(5.6, (15 - sq * 0.26) * (0.75 + gap * 0.25)); let y = 0; const R = [35, 38, 34, 29, 25], tops = [];
      for (let i = 0; i < N; i++) { const wob = Math.sin(time * (st === 'spin' ? 18 : 2.6) + i * 1.25) * (st === 'spin' ? 3.6 : out ? 0.3 : 1.2) * (0.4 + i * 0.3), x = wob + lean * i * 15 + (st === 'float' || st === 'topple' ? Math.sin(time * 14 + i * 2) * 8 : 0), r = R[i] + sq * 0.24, h = 9.2 + (st === 'tele_spring' ? -1.4 : 0); y -= i ? H : 7; tops.push([x, y, r]);
        mass(poly([[x - r, y], [x - r, y - h, x - r + 9, y - h], [x + r - 9, y - h - 1], [x + r, y - h, x + r, y], [x + r, y + h, x + r - 9, y + h], [x - r + 9, y + h + 1], [x - r, y + h, x - r, y]]), C(clay[i % 3]), x - r, y - h, r * 2, h * 2, { lw: 2.2, s: 3.6 });
        if (!W) { strokes('rgba(70,50,92,0.42)', 1.3, () => { const o = (sp * 12 + i * 17) % 22; for (let q = -r + 9 + o; q < r - 7; q += 22) { c.moveTo(x + q, y - 4); c.quadraticCurveTo(x + q + 3, y, x + q + 1, y + 5); } }); if (gl) { c.fillStyle = hexA(gl, 0.85); c.beginPath(); c.moveTo(x - r + 5, y - h + 2); for (let q = 0; q <= 6; q++) { const X = x - r + 5 + q / 6 * (r * 2 - 10); c.quadraticCurveTo(X - 4, y - h + 9 + ((q * 7 + i * 3) % 5) * 1.7, X, y - h + 4); } c.lineTo(x + r - 6, y - h + 1); c.fill(); strokes('rgba(236,255,250,0.7)', 1.2, () => { c.moveTo(x - r + 11, y - h + 3.4); c.lineTo(x - r + 21, y - h + 2.8); }); } } }
      // 팔: 흙 띠 두 가닥. 앞손에는 나무 칼(흙 깎는 도구)
      const [ax, ay] = tops[2], hand = (d, a, tool) => { const sx = ax + d * 30, sy = ay, ex = sx + d * (13 + Math.cos(a) * 9), ey = sy + Math.sin(a) * 15 + 6, hx = ex + d * Math.cos(a) * 15, hy = ey + Math.sin(a) * 17; if (tool) at(hx, hy, d > 0 ? a - 0.35 : Math.PI - a, () => { mass(poly([[-5, -2.4], [16, -3], [27, -5.4, 31, 0], [27, 5, 16, 3], [-5, 2.4]]), C('#e0b67e'), -5, -5, 36, 10, { lw: 1.7, s: 1.6 }); }); limb([[sx - d * 6, sy], [ex, ey], [hx, hy]], 7.6, C(clay[1])); mass(ell(hx, hy, 5.8, 5.4), C(clay[2]), hx - 6, hy - 6, 12, 12, { lw: 1.7, s: 1.8 }); };
      hand(-1, out ? 0.9 : arm * 0.8 + 0.3 + br * 0.06, false); hand(1, arm + br * 0.08, true);
      // 얼굴: 뚜껑과 맨 위 띠 사이의 어둠에서 내다보는 눈
      const [hx, hy0] = tops[4], hy = hy0 - 13; mass(poly([[hx - 20, hy + 8], [hx - 24, hy - 9, hx - 13, hy - 13], [hx + 13, hy - 13], [hx + 24, hy - 9, hx + 20, hy + 8], [hx, hy + 13, hx - 20, hy + 8]]), C('#38201f'), hx - 22, hy - 13, 44, 24, { lw: 2, s: 2.4, light: 'rgba(255,190,140,0.25)' });
      const ec = hot ? '#8ffff0' : '#ffd27a'; if (!W) for (const d of [0, 1]) { const X = hx + 2 + d * 12.5, Y = hy - 1; if (out) strokes('#c99a6a', 1.8, () => { c.moveTo(X - 4, Y); c.quadraticCurveTo(X, Y + 3, X + 4, Y); }); else if (st === 'stun') strokes(ec, 1.9, () => { c.moveTo(X - 3.4, Y - 3.4); c.lineTo(X + 3.4, Y + 3.4); c.moveTo(X + 3.4, Y - 3.4); c.lineTo(X - 3.4, Y + 3.4); }); else spore({ hx: 0, x: 0 }, time, X, Y, 4.6, 3.4 * eye, d ? -0.26 : 0.3, ec, W, 0.5); }
      if (!W && !out) strokes('#1c0e10', 1.8, () => { c.moveTo(hx + 4, hy + 7.4); c.quadraticCurveTo(hx + 9, hy + 7.4 + (st === 'wake' || st.startsWith('tele') ? 5 : -2), hx + 14, hy + 7); });
      if (!['bare'].includes(b.state)) { c.save(); c.translate(hx, hy - 12 - lid - (st === 'spin' ? Math.abs(Math.sin(time * 15)) * 4 : 0)); c.rotate(lean * 0.3 + (st === 'stun' ? 0.3 : 0) + Math.sin(time * 9) * 0.02 * lid * 0.3); lidArt(C, W, hot); c.restore(); if (st === 'tele_vents' && !W) for (let i = 0; i < 5; i++) { const u = (time * 1.8 + i / 5) % 1; dots(hexA(i % 2 ? '#ffd27a' : '#ff8a3c', 1 - u), [[hx + Math.sin(i * 2.1 + time * 5) * 12, hy - 14 - u * 32, 4.4 * (1 - u * 0.6)]]); } }
      else { const f = 0.8 + 0.2 * Math.sin(time * 12); dots(hot ? '#ffb27a' : '#d9a37a', [[hx - 6, hy - 13, 5, 0.6], [hx + 7, hy - 14, 6, 0.6]]); c.save(); c.translate(hx, hy - 16); halo(22, ec, 0.6 * f); c.restore(); }
      threads(b, time, W, [[tops[3][0] - 27, tops[3][1] - 5, 2.7, 12], [tops[1][0] - 36, tops[1][1], 3, 10], [tops[4][0] + 21, tops[4][1] - 6, 0.1, 11]], '#ffe6c0');
      if (!W && st === 'stun') for (let i = 0; i < 4; i++) { const a = time * 5 + i * 1.57; dots(Math.sin(a) > 0 ? '#fff0b8' : '#c9925c', [[hx + Math.cos(a) * 30, hy - 36 + Math.sin(a) * 6, 2.6]]); }
      if (!W && st === 'spin') strokes('rgba(255,232,206,0.5)', 2.2, () => { for (const [q, r] of [[-14, 46], [-38, 42], [-62, 36]]) { c.moveTo(-r, q); c.quadraticCurveTo(0, q + 12, r, q); } });
      if (!W && st === 'tele_spring') strokes('rgba(255,226,196,0.7)', 2, () => { for (const d of [-1, 1]) for (const k of [0, 1]) { c.moveTo(d * (46 + k * 8), 10 - k * 7); c.lineTo(d * (55 + k * 9), 5 - k * 9); } });
    }

    // ───────────── 그림: 겹귀 ─────────────
    //            [몸 높이, 기움, 앞손 x, 앞손 y, 공이 각도, 환한 귀, 그늘 귀, 뒷발 벌림, 눈]
    const EAR = {
      idle: [0, 0, 21, -34, -1.25, -0.12, -0.5, 0, 1], sleep: [-14, 0.12, 20, -22, -0.1, -1.5, -1.8, 0, 0], wake: [5, -0.12, 14, -66, -1.6, 0.15, -0.35, 4, 1.5], dead: [-14, 0.2, 22, -16, 0.3, -1.6, -1.9, 0, 0], recover: [-5, 0.08, 22, -26, -0.5, -0.6, -0.95, 2, 0.8], stun: [-14, 0.24, 20, -14, 0.4, -1.4, 0.7, 6, 0.2],
      tele_pound: [6, -0.2, -2, -82, -2.4, 0.1, -0.2, 5, 1.3], pound: [-10, 0.3, 38, -24, 0.28, -0.9, -1.2, 8, 1.2], tele_hops: [-18, 0.1, 16, -24, -1, -1.1, -1.4, -2, 1], air: [6, 0.2, 18, -44, -1.9, -1.2, -1.5, 16, 1.2], hop: [6, 0.2, 18, -44, -1.9, -1.2, -1.5, 16, 1.2], crouch: [-16, 0.1, 18, -24, -1, -0.8, -1, -2, 1.1], tumble: [0, 0.9, 10, -60, -2.6, 0.7, -1.8, 12, 1.5],
      tele_stars: [4, -0.06, 25, -62, 1.57, 0.05, -0.3, 0, 1.1], tele_ears: [2, -0.28, 12, -30, -1.4, 0.5, 0.3, 4, 1.4], tele_throw: [0, -0.26, -18, -56, 3.0, -0.3, -0.7, 6, 1.3], empty: [-2, 0.02, 20, -34, 0, 0.12, -0.28, 0, 1.3], tele_moons: [2, 0, 8, -84, -1.57, 0.32, 0.05, 2, 1.3], moons: [4, 0, 4, -92, -1.57, 0.42, 0.15, 2, 1.5],
    };
    function pestleArt(C, W, hot) { mass(poly([[-34, -5.6], [-32, -8.8, -20, -7.6], [-12, -3.4], [12, -3.4], [20, -7.6], [32, -8.8, 34, -5.6], [36, 0, 34, 5.6], [32, 8.8, 20, 7.6], [12, 3.4], [-12, 3.4], [-20, 7.6], [-32, 8.8, -34, 5.6], [-36, 0, -34, -5.6]]), C('#c9a884'), -35, -8, 70, 16, { lw: 2, s: 2.8 }); if (W) return; strokes(hot ? '#ff9ad0' : '#8f6fd0', 3, () => { const c = E.ctx; for (const x of [-22, 22]) { c.moveTo(x, -6.6); c.lineTo(x, 6.6); } }); strokes('rgba(96,60,50,0.5)', 1.1, () => { const c = E.ctx; c.moveTo(-31, -2); c.lineTo(-25, -1); c.moveTo(25, 2); c.lineTo(32, 1); }); }
    function drawEarBody(b, time, ghost) {
      const c = E.ctx, st = E.ragePose(b, 'tele_hops', 'wake'), W = !ghost && b.flash > 0, dark = '#7a5cc8', C = ghost ? k => window.ART.mix(k, '#4a2fa8', 0.72) : teleC(W, blink(b.state, time)), hot = E.isHot(b), out = st === 'sleep' || st === 'dead';
      const want = EAR[st] || EAR.idle, p = b.pose ||= want.slice(); if (!ghost) for (let i = 0; i < want.length; i++) p[i] = lerp(p[i], want[i], Math.min(1, E.rdt * (st === 'pound' ? 34 : 15))); const [up, lean, hx, hy, pa, e1, e2, legs, eye] = p, br = Math.sin(time * (out ? 1.3 : 2.5));
      const fur = hot ? '#e9d3ee' : '#dfe4fb', fur2 = hot ? '#c7a6d2' : '#b4bfe6', dk = hot ? '#8a4fae' : '#6e5bb0', gold = '#ffe2a0'; if (st.startsWith('tele') || (st === 'dead' && b.t > 0.6)) c.translate(Math.sin(time * 62) * 1.1, 0);
      // 긴 뒷발
      const foot = (x, k, col) => { const X = x + k; limb([[x - 7, -24 + up * 0.4], [x - 13 - k * 0.4, -12], [X - 5, -4]], 8.4, C(col)); mass(poly([[X - 12, -1], [X - 13, -9, X - 3, -9], [X + 9, -9, X + 15, -2], [X + 14, 1, X + 8, 0.6], [X - 12, -1]]), C(col), X - 13, -9, 28, 10, { lw: 1.9, s: 2 }); };
      foot(-8, -legs, fur2); foot(8, legs * 0.7, fur);
      c.translate(0, up); c.rotate(lean * 0.6);
      // 꼬리와 등에 멘 절구(돌)
      mass(ell(-25, -20, 7, 7), C(gold), -32, -27, 14, 14, { lw: 1.7, s: 2 });
      at(-23, -46 + br * 0.5, -0.24, () => { mass(poly([[-13, -15], [13, -15], [11, -2, 6, 5], [9, 14], [-9, 14], [-6, 5], [-11, -2, -13, -15]]), C('#8f8aa8'), -13, -15, 26, 29, { lw: 2, s: 3.6 }); form(ell(0, -15, 13, 4.4), C('#5a5478'), -13, -19, 26, 8, { lw: 1.8 }); if (!W) { dots('#fff3cf', [[-3, -17, 3.6, 0.8], [4, -16.6, 3, 0.8]]); strokes('rgba(50,40,80,0.5)', 1.3, () => { c.moveTo(-7, -8); c.lineTo(-4, 0); c.lineTo(-7, 6); }); } });
      // 몸: 반은 환하고 반은 그늘진 털, 가슴의 서리
      const body = poly([[-17, -10], [-24, -34, -14, -54], [-6, -66, 5, -62], [18, -54, 18, -32], [19, -16, 12, -9], [0, -3, -17, -10]]); mass(body, C(fur), -22, -64, 41, 56, { lw: 2.3, s: 6 });
      if (!W) { c.save(); body(); c.clip(); c.fillStyle = C(dk); c.globalAlpha *= 0.86; poly([[-26, -4], [-28, -70], [-8, -70], [-14, -52, -5, -40], [4, -26, -6, -14], [-10, -6, -4, 2]])(); c.fill(); c.restore(); body(); c.strokeStyle = INK; c.lineWidth = 2.3; c.stroke(); }
      mass(poly([[1, -56], [14, -58, 19, -48], [16, -44], [20, -38], [14, -37], [15, -29], [8, -33], [4, -26], [1, -36], [-5, -42, 1, -56]]), C('#ffffff'), -4, -57, 24, 30, { lw: 1.6, s: 2.6 });
      strokes(C(INK), 5.2, () => { c.moveTo(-20, -25); c.quadraticCurveTo(0, -17, 18, -25); }); strokes(C('#e9b06a'), 2.8, () => { c.moveTo(-20, -25); c.quadraticCurveTo(0, -17, 18, -25); }); mass(ell(12, -20, 5, 5), C(gold), 7, -25, 10, 10, { lw: 1.6, s: 1.8 });   // 짚 띠와 달 노리개
      const pest = !ghost && ['empty'].includes(b.state) ? false : true, armA = (x0, y0, x1, y1, col) => limb([[x0, y0], [(x0 + x1) / 2 + 5, (y0 + y1) / 2 + 8, x1, y1]], 7, C(col));
      armA(-3, -46, hx - 9 * Math.cos(pa), hy - 9 * Math.sin(pa) + 2, dk); if (pest) at(hx, hy, pa, () => pestleArt(C, W, hot));
      // 두 귀: 한쪽은 환한 초승달, 한쪽은 그늘진 초승달
      c.save(); c.translate(6, -68); c.rotate(lean * 0.3 + (out ? 0.12 : 0)); const wig = Math.sin(time * 3.1) * 0.05, thrown = b.state === 'recover' && b.last === 'ears';
      const earArt = (x, y, a, col, inn, k) => { c.save(); c.translate(x, y); c.rotate(a + wig * k); if (thrown) c.scale(0.7, 0.55); if (!W && !ghost) { c.save(); c.translate(-6, -30); halo(28, col, 0.35); c.restore(); } mass(poly([[-5, 2], [-20, -24, -5, -56], [-3, -61, 1, -58], [-5, -36, 6, -18], [10, -6, 6, 2], [0, 6, -5, 2]]), C(col), -15, -60, 24, 62, { lw: 2.1, s: 4 }); if (!W) { strokes(inn, 2.6, () => { c.moveTo(-1, -5); c.quadraticCurveTo(-11, -24, -4, -46); }); dots(inn, [[2, -8, 1.8], [-3, -18, 1.3]]); } c.restore(); };
      earArt(-7, -9, e2 - 0.1, dk, 'rgba(206,184,255,0.75)', -1);
      // 얼굴
      mass(poly([[-15, 3], [-19, -9, -10, -15], [2, -20, 12, -12], [21, -8, 24, 0], [25, 5, 18, 8], [4, 14, -15, 3]]), C(fur), -17, -17, 41, 27, { lw: 2.2, s: 4.4 });
      if (!W) { c.save(); poly([[-15, 3], [-19, -9, -10, -15], [-4, -17, -2, -16], [-7, -4, -1, 9], [-8, 8, -15, 3]])(); c.fillStyle = hexA(ghost ? '#3a2490' : dk, 0.86); c.fill(); c.restore(); }
      earArt(3, -12, e1 + 0.12, '#ffe9b4', 'rgba(226,150,70,0.7)', 1);
      if (!W) { const X = 9.4, Y = -3.6; if (out) strokes('#4a3a6e', 1.9, () => { c.moveTo(X - 4.4, Y); c.quadraticCurveTo(X, Y + 3.4, X + 4.4, Y); }); else if (st === 'stun') strokes('#4a3a6e', 2, () => { c.moveTo(X - 3.6, Y - 3.6); c.lineTo(X + 3.6, Y + 3.6); c.moveTo(X + 3.6, Y - 3.6); c.lineTo(X - 3.6, Y + 3.6); }); else { dots('#2a1c46', [[X, Y, 5.4, 0.95 * eye]]); spore({ hx: 0, x: 0 }, time, X + 0.5, Y, 4.2, 3.4 * eye, 0.2, hot ? '#ff7ab8' : '#ffb84a', W, 0.4); strokes('#5a4486', 2.2, () => { c.moveTo(X - 6, Y - 6.4); c.lineTo(X + 5.4, Y - 4.2 + (eye > 1.1 ? 1.4 : -1)); }); }
        dots('#e88aa6', [[23.4, 0.4, 2.6, 0.8]]); strokes('#4a3a6e', 1.4, () => { c.moveTo(22, 3); c.quadraticCurveTo(18, 6.4, 14, 5); }); mass(poly([[17, 5.4], [21.4, 4.6], [20.6, 9.4], [17.6, 9.8]]), '#fff', 17, 5, 5, 5, { lw: 1.1, s: 0.6 }); strokes('rgba(245,246,255,0.85)', 1.1, () => { for (const k of [-1, 0, 1]) { c.moveTo(18, 2 + k * 1.4); c.lineTo(34, 1 + k * 5 + br); } }); }
      c.restore(); armA(9, -45, hx + 9 * Math.cos(pa), hy + 9 * Math.sin(pa) + 2, fur); mass(ell(hx + 9 * Math.cos(pa), hy + 9 * Math.sin(pa) + 1, 5.4, 5), C('#ffffff'), hx, hy - 5, 11, 10, { lw: 1.6, s: 1.6 });
      if (ghost) return; threads(b, time, W, [[-20, -40, 2.8, 12], [-17, -14, 2.6, 9], [17, -30, 0.3, 9]], '#e6dcff'); if (W) return;
      if (st === 'stun') for (let i = 0; i < 4; i++) { const a = time * 5 + i * 1.57; dots(Math.sin(a) > 0 ? '#fff0b8' : '#b9a4f0', [[10 + Math.cos(a) * 26, -96 + Math.sin(a) * 6, 2.6]]); }
      if (st === 'tele_pound') strokes('rgba(230,220,255,0.7)', 2, () => { for (const k of [0, 1, 2]) { c.moveTo(hx + 30 + k * 7, hy + 6 + k * 9); c.lineTo(hx + 40 + k * 9, hy + 14 + k * 11); } }); if (st === 'tele_stars') { c.save(); c.translate(hx, hy); halo(34, '#ffe9b4', 0.7); c.restore(); }
      if (st === 'moons' || st === 'tele_moons') { c.save(); c.translate(hx, hy - 16); halo(48, E.phase ? dark : '#ffe2a0', 0.8); c.restore(); }
      if (st === 'air' || st === 'hop') strokes('rgba(230,226,255,0.55)', 2.2, () => { for (const y of [-60, -36, -14]) { c.moveTo(-30, y); c.lineTo(-52 - (y % 5) * 3, y + 8); } });
    }
    

    // ───────────── 그림: 날아다니는 것들과 바닥의 예고 ─────────────
    function drawObj(o, time) {
      const c = E.ctx; if (o.delay > 0 && o.k !== 'cres') return; c.save();
      if (o.k === 'hoop') { c.translate(o.x, o.y); halo(36, o.mine ? '#fff0c0' : o.fast ? '#7ae0d0' : '#ffb27a', 0.5); c.rotate(o.a); mass(() => { c.beginPath(); c.arc(0, 0, 20, 0, 7); c.moveTo(10, 0); c.arc(0, 0, 10, 0, 7, true); }, o.fast ? '#d8744c' : '#cfcad6', -20, -20, 40, 40, { lw: 2.2, s: 4 }); strokes('rgba(92,46,36,0.55)', 1.6, () => { for (let i = 0; i < 6; i++) { const a = i * 1.047; c.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); c.lineTo(Math.cos(a + 0.24) * 18.5, Math.sin(a + 0.24) * 18.5); } }); if (o.fast) dots('#7ae0d0', [[14, 0, 2.6], [-8, 12, 2.4], [-6, -13, 2.2]]); }
      else if (o.k === 'patch') { const u = Math.max(0, Math.min(1, o.t / 0.12, (1 - o.t) / 0.2)); if (u > 0) { E.flameAt(o.x, floorY + 2, 10, 24 * u, time + o.x); } }
      else if (o.k === 'lid') { if (o.back && o.wait > 0) strokes(`rgba(255,226,150,${0.4 + 0.3 * Math.sin(time * 26)})`, 2, () => { c.setLineDash([9, 9]); const to = M.b ? cx(M.b) : o.x; c.moveTo(o.x, floorY - 15); c.lineTo(to, floorY - 15); }); c.setLineDash([]); c.translate(o.x, o.y); halo(36, '#7ae0d0', 0.6); c.scale(Math.cos(o.a) * 0.35 + 0.75, 0.86); c.rotate(Math.sin(o.a) * 0.12); lidArt(q => q, false, true); }
      else if (o.k === 'cres') {
        const on = E.phase === o.s, col = o.s ? '#8f6cff' : '#ffd98a', k = o.delay > 0 ? 0.3 : on ? 1 : 0.32; c.translate(o.x, o.y + 3); c.globalAlpha = k; if (on) halo(46, col, 0.7); c.scale(Math.sign(o.vx) || 1, 1); if (on) strokes(hexA(col, 0.5), 3, () => { for (const y of [-12, 0, 12]) { c.moveTo(-14, y); c.lineTo(-40 - Math.abs(y), y); } });
        mass(poly([[-10, -27], [15, -22, 15, 0], [15, 22, -10, 27], [4, 14, 4, 0], [4, -14, -10, -27]]), o.s ? '#8f74e4' : '#ffe9b4', -10, -26, 26, 52, { lw: 2.2, s: 4 }); if (!on) { c.setLineDash([4, 5]); strokes(col, 1.6, () => { c.moveTo(-10, -27); c.quadraticCurveTo(15, -22, 15, 0); c.quadraticCurveTo(15, 22, -10, 27); }); c.setLineDash([]); }
      } else if (o.k === 'pestle') { if (o.back && o.wait > 0) { strokes(`rgba(230,220,255,${0.4 + 0.3 * Math.sin(time * 26)})`, 2, () => { c.setLineDash([9, 9]); c.moveTo(o.x, o.y); c.lineTo(M.b ? cx(M.b) : o.x, o.y); }); c.setLineDash([]); } c.translate(o.x, o.y); halo(44, still() ? '#a98cff' : '#e6dcff', 0.5); c.rotate(o.a); pestleArt(q => still() ? window.ART.mix(q, '#b9a4f0', 0.6) : q, false, true); }
      else if (o.k === 'pillars' && o.t >= 0) {   // 엇갈린 달빛: 환한 기둥은 빛에서, 그늘 기둥은 그림자에서 다침
        const w = pillarW(), u = Math.min(1, o.t / o.warn), live = o.t > o.warn, f = live ? Math.max(0, 1 - (o.t - o.warn) / (o.live + 0.25)) : 0; for (let i = 0; i < 7; i++) { const s = (i + o.s) % 2, x = T + i * w, col = s ? '#6a48e0' : '#ffd27a', bad = s === E.phase; if (x > E.cam.x + E.VW || x + w < E.cam.x) continue;
          c.globalAlpha = live ? (bad ? 0.85 : 0.4) * f : 0.1 + 0.2 * u * (bad ? 1 : 0.6); c.fillStyle = col; c.fillRect(x + 3, 2 * T, w - 6, floorY - 2 * T); if (live) { c.globalAlpha *= 0.8; c.fillStyle = s ? '#c9b4ff' : '#fff6d8'; c.fillRect(x + w * 0.24, 2 * T, w * 0.52, floorY - 2 * T); }
          c.globalAlpha = 1; dots(hexA(col, 0.4 + 0.5 * u), [[x + w / 2, floorY - 2, w * 0.44 * u, 0.12]]); c.save(); c.translate(x + w / 2, floorY - 26); c.globalAlpha = live ? f : 0.5 + 0.5 * u; mass(ell(0, 0, 11, 11), s ? '#5a3fc0' : '#ffe9b4', -11, -11, 22, 22, { lw: 1.8, s: 2.4 }); if (bad && !live) strokes('#fff', 1.8, () => c.arc(0, 0, 15 + 3 * Math.sin(time * 14), 0, 7)); c.restore(); }
      }
      c.restore();
    }
    function draw(time) {
      const b = M.b, c = E.ctx; for (const o of M.obj) if (o.k === 'pillars') drawObj(o, time);
      if (b) {
        const a = E.dieA(b), coilK = M.kind === 'coil'; if (a > 0) {
          if (a > 0.5) E.shadow(cx(b), floorY, coilK ? 46 : 30);
          if (b.twinX != null && b.state !== 'dead' && !(b.rage > 0)) litSprite(b.twinX, b.y + b.h - 56, 124, 12, () => { const g = E.ctx; g.globalAlpha *= E.phase === 1 ? 0.92 : 0.34; g.translate(b.twinX, b.y + b.h); g.scale(-b.face, 1); E.lightFlip = -b.face; drawEarBody(b, time, true); });
          c.save(); c.globalAlpha = a; E.jelly(b, () => litSprite(cx(b), b.y + b.h - 56, 128, 12, () => { const g = E.ctx; g.translate(cx(b), b.y + b.h); g.scale(b.face, 1); E.lightFlip = b.face; if (b.state === 'tumble') { g.translate(0, -40); g.rotate(-time * 9); g.translate(0, 40); } (coilK ? drawCoilBody : drawEarBody)(b, time); })); c.restore();
        }
      }
      for (const o of M.obj) if (o.k !== 'pillars') drawObj(o, time);
    }
    function lights(L) {
      const b = M.b; if (b) { const D = DEF[M.kind]; L.push({ x: cx(b), y: b.y + 10, r: 190, i: b.state === 'sleep' ? 0.42 : 0.65, c: D.light[E.isHot(b) ? 1 : 0] }); if (b.twinX != null) L.push({ x: b.twinX, y: b.y + 20, r: 120, i: E.phase ? 0.6 : 0.25, c: '#a98cff' }); }
      for (const o of M.obj) if (!(o.delay > 0)) if (o.k === 'pillars') { if (o.t >= 0) for (let x = 90; x < E.room.w * T; x += 160) L.push({ x, y: 14 * T, r: 230, i: 0.6, c: '#e6dcff' }); } else if (o.x) L.push({ x: o.x, y: o.y || floorY, r: o.k === 'patch' ? 50 : 90, i: 0.6, c: o.k === 'cres' ? (o.s ? '#a98cff' : '#ffd98a') : '#ffd0a0' });
    }
    const awake = () => M.b && !['sleep', 'dead'].includes(M.b.state) ? DEF[M.kind].tune : null, flagOf = t => DEF[t] && DEF[t].flag;
    return { DEF, reset, spawn, list, hits, swing, update, draw, lights, awake, flagOf, name: () => M.kind ? DEF[M.kind].come.name : '', busy: () => M.obj.filter(o => o.x).map(o => ({ x: o.x - 24, y: (o.y || floorY) - 24, w: 48, h: 48 })), get b() { return M.b; }, get kind() { return M.kind; }, get obj() { return M.obj; } };
  };

  (window.MORE_ACH ||= []).push(
    { id: 'coil', icon: 'kiln', name: '제 모양', desc: '흙타래를 잠재우기', hide: true, prog: s => [s.coilDead ? 1 : 0, 1] }, { id: 'ear', icon: 'moon', name: '달방아를 멈추다', desc: '겹귀를 잠재우기', hide: true, prog: s => [s.earDead ? 1 : 0, 1] },
    { id: 'wells', icon: 'moon', name: '고인 달빛', desc: '달 웅덩이 둘에 모두 몸 담그기', prog: s => [Object.keys(s.wells || {}).length, 2] });
  (window.MORE_EN ||= []).push({
    '흙타래': 'Claycoil', '끝내 가마에 들지 못한 큰 항아리': 'The great jar that never reached the fire', '쌓인 띠마다 유약이 흘러, 저 혼자 구워지기 시작한다': 'Glaze runs down every coil, and it begins to fire itself', '물레가 멎고, 마침내 제 모양으로 굳었다': 'The wheel stopped, and at last it set in its own shape',
    '겹귀': 'Twain-Ear', '두 달을 한 귀씩 듣는 방아꾼': 'A miller who hears one moon with each ear', '못 속의 그림자가, 따로 방아를 찧기 시작한다': 'The shadow in the pool begins to pound on its own', '공이를 내려놓고, 달 한가운데로 돌아갔다': 'It set down the pestle and went home to the middle of the moon',
    '제 모양': 'Its Own Shape', '흙타래를 잠재우기': 'Lay Claycoil to rest', '달방아를 멈추다': 'Still the Moon Mill', '겹귀를 잠재우기': 'Lay Twain-Ear to rest', '고인 달빛': 'Pooled Moonlight', '달 웅덩이 둘에 모두 몸 담그기': 'Bathe in both moonwells',
    '“아직이야. 아직 덜 됐어. 손을 떼면 무너져.”': '"Not yet. I\'m not done. If the hands let go, I fall."', '“…아. 이런 모양이었구나, 나.”': '"...Ah. So this was my shape."', '“다시 빚어 줄 텐가? 이번엔 예쁘게.”': '"Will you shape me again? Prettier, this time."',
    '“한 귀는 온다 하고, 한 귀는 간다 하네. 너는 어느 쪽이냐?”': '"One ear says coming, one ear says going. Which are you?"', '“이제야… 두 귀가 같은 소리를 듣는구나.”': '"At last... both ears hear the same sound."', '“떡은 다 쪘다. 한 판 더 뛰자.”': '"The rice cake\'s done. Come, one more hop."',
  });
})();
