// 포자의 숲 — 풍경 레이어 (art.js 다음에 읽음)
// 방마다 한 번만 그려 두고 매 프레임에는 붙이기만 한다:
//   먼 그림(backdrop)  : assets/bg 그림을 방마다 다른 자리·배율·좌우·빛깔로 오려 구움
//   중간 풍경(mid)     : 지역의 눈길 끄는 것(종탑·가마·풍차…)과 덤불. 시차 0.42
//   뒷벽(back)         : 천장·벽에서 번져 나온 바위와 발판을 받치는 줄기·기둥. 방과 함께 움직임
//   앞 실루엣(front)   : 화면 가장자리의 흐릿한 잎·바위. 시차 1.25, 싸움·발판과 겹치면 스스로 사라짐
//   안개·빛줄기        : 무늬 한 장을 서로 다른 속도로 흘림
(function () {
  'use strict';
  const A = window.ART, { THEMES, mix, hexA, rng, canvas } = A, T = window.WORLD.T, TAU = Math.PI * 2;
  const VW = 960, VH = 540, MID_F = 0.42, MID_RS = 1, BACK_RS = 1, FRONT_F = 1.25;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  // ───────────── 공용 무늬 ─────────────
  // 붓자국: 밝고 어두운 짧은 붓질을 모은 투명한 무늬. 'source-atop'으로 얹으면 어떤 면이든 칠한 듯 얼룩짐
  let dabCv = null;
  function dabs() {
    if (dabCv) return dabCv;
    const S = 512, cv = canvas(S, S), c = cv.getContext('2d'), r = rng('dabs'); c.lineCap = 'round';
    for (let i = 0; i < 620; i++) {
      const x = r() * S, y = r() * S, l = 8 + r() * 26, w = 3 + r() * 8, a = -0.75 + (r() - 0.5) * 0.9 + Math.sin(x * 0.0123) * 0.5, lit = r() < 0.46;
      const n = 3 + Math.floor(r() * 3), dx = Math.cos(a), dy = Math.sin(a);
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        if (x + ox < -50 || x + ox > S + 50 || y + oy < -50 || y + oy > S + 50) continue;
        for (let k = 0; k < n; k++) {   // 붓털 몇 가닥
          const u = (k - (n - 1) / 2) * w / n, s = l * (0.7 + ((i * 7 + k * 13) % 10) / 22);
          c.strokeStyle = lit ? `rgba(255,240,208,${0.075 + (i % 5) * 0.022})` : `rgba(18,6,34,${0.1 + (i % 5) * 0.026})`; c.lineWidth = w / n * 1.25;
          c.beginPath(); c.moveTo(x + ox - dy * u - dx * s / 2, y + oy + dx * u - dy * s / 2); c.quadraticCurveTo(x + ox - dy * u * 1.4 - dy * 2, y + oy + dx * u * 1.4 + dx * 2, x + ox - dy * u + dx * s / 2, y + oy + dx * u + dy * s / 2); c.stroke();
        }
      }
    }
    return (dabCv = cv);
  }
  // 안개 띠: 가로로 이어지는 부드러운 뭉게
  let fogCv = null;
  function fog() {
    if (fogCv) return fogCv;
    const W = 512, H = 128, cv = canvas(W, H), c = cv.getContext('2d'), r = rng('fog');
    for (let i = 0; i < 46; i++) {
      const x = r() * W, y = H * (0.4 + r() * 0.42), rx = 40 + r() * 90, ry = 9 + r() * 22, a = 0.05 + r() * 0.1;
      for (const ox of [0, -W, W]) { if (x + ox < -rx || x + ox > W + rx) continue; c.save(); c.translate(x + ox, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
    }
    return (fogCv = cv);
  }
  const tintCache = new Map();
  function tinted(name, src, col) {   // 흰 무늬를 지역색으로 물들여 둠
    const k = name + col; let cv = tintCache.get(k); if (cv) return cv;
    cv = canvas(src.width, src.height); const c = cv.getContext('2d'); c.drawImage(src, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height); tintCache.set(k, cv); return cv;
  }
  let glowCv = null;
  function glowSprite(col) {   // 둥근 빛 한 장 (매번 그라데이션을 만들지 않게)
    if (!glowCv) { glowCv = canvas(128, 128); const c = glowCv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(0.7, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
    return col ? tinted('glow', glowCv, col) : glowCv;
  }
  let beamCv = null;
  function beam() {   // 비스듬한 빛줄기 묶음
    if (beamCv) return beamCv; const W = 260, H = 270, cv = canvas(W, H), c = cv.getContext('2d'), r = rng('beam');
    for (let i = 0; i < 7; i++) { const x = 14 + r() * 90, w = 6 + r() * 26, sp = 1.5 + r() * 0.8, a = 0.16 + r() * 0.24; for (let k = 0; k < 5; k++) { const q = w * (1 - k * 0.19), o = (w - q) / 2; c.fillStyle = `rgba(255,255,255,${a / 5})`; c.beginPath(); c.moveTo(x + o, 0); c.lineTo(x + o + q, 0); c.lineTo(x + 118 + o * sp + q * sp, H); c.lineTo(x + 118 + o * sp, H); c.fill(); } }
    c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    return (beamCv = cv);
  }
  const rocks = new Map();
  function rock(col, hi) {   // 땅 질감을 그 층의 색으로 물들여 둠 (좌우·위아래로 이어짐)
    let t = rocks.get(col); if (t) return t; if (rocks.size > 14) { for (const k of rocks.values()) k.width = 0; rocks.clear(); }
    t = canvas(1024, 576); const c = t.getContext('2d'); c.fillStyle = mix(col, hi, 0.3); c.fillRect(0, 0, 1024, 576); A.paintTexture(c, 0, 0, 1023, 575, 0.4, 0.85, 'multiply'); A.paintTexture(c, 0, 0, 1023, 575, 0.4, 0.5, 'overlay'); rocks.set(col, t); return t;
  }
  // 층 하나를 통째로 칠한 느낌으로: 붓자국 + 바위결 + 위쪽 가장자리의 역광
  function paintLayer(cv, rs, th, o = {}) {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (o.rim) {
      const t = canvas(W, H), g = t.getContext('2d'); g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(cv, 1.2 * rs, 2.2 * rs); g.globalCompositeOperation = 'source-in'; g.fillStyle = o.rimCol || th.edge; g.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-atop'; c.globalAlpha = o.rim; c.drawImage(t, 0, 0); c.globalAlpha = 1; t.width = 0;
    }
    if (o.tex && A.terrain()) { const t = rock(o.col || th.mid, th.hi), k = (o.ts || 1) * rs, w = t.width * k, h = t.height * k; c.globalCompositeOperation = 'source-atop'; c.globalAlpha = o.tex; for (let y = 0; y < H; y += h) for (let x = -(o.tx || 0) % w; x < W; x += w) c.drawImage(t, x, y, w, h); c.globalAlpha = 1; }   // 땅과 같은 바위결
    c.globalCompositeOperation = 'source-atop'; const d = dabs(), z = (o.z || 1.5) * rs; c.globalAlpha = o.dab ?? 0.7; for (let y = 0; y < H; y += 512 * z) for (let x = 0; x < W; x += 512 * z) c.drawImage(d, x, y, 512 * z, 512 * z);
    c.restore();
  }

  // ───────────── 풍경 요소 ─────────────
  // 원점은 땅에 닿는 가운데, 위가 -y. K: 바탕 b, 그늘 d, 밝은 면 l, 불빛 g. 키는 대략 300
  const F = (c, col, p) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => q.length === 2 ? (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])) : q.length === 4 ? c.quadraticCurveTo(...q) : c.bezierCurveTo(...q)); c.closePath(); c.fill(); };
  const S = (c, col, w, p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => q.length === 2 ? (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])) : q.length === 4 ? c.quadraticCurveTo(...q) : c.bezierCurveTo(...q)); c.stroke(); };
  const E = (c, col, x, y, rx, ry = rx, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
  const G = (c, K, x, y, r, a = 0.6, now) => { if (K.q && !now) { K.q.push([c.getTransform(), x, y, r, a]); return; } c.save();   // 불빛은 칠을 다 한 뒤에 얹어야 살아 있음
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glowSprite(K.g), x - r, y - r, r * 2, r * 2); c.restore(); };
  const win = (c, K, x, y, w, h) => { F(c, K.g, [[x - w, y], [x - w, y - h * 0.6], [x - w, y - h, x, y - h], [x + w, y - h, x + w, y - h * 0.6], [x + w, y]]); G(c, K, x, y - h * 0.5, w * 5, 0.5); };
  const shroom = (c, K, x, y, h, w, lean = 0) => {
    const tx = x + lean, ty = y - h;
    F(c, K.b, [[x - w * 0.14, y + 6], [x - w * 0.05, y - h * 0.5, tx - w * 0.06, ty], [tx + w * 0.06, ty], [x + w * 0.09, y - h * 0.5, x + w * 0.18, y + 6]]);
    F(c, K.d, [[x + w * 0.02, y + 6], [x + w * 0.04, y - h * 0.5, tx + w * 0.02, ty], [tx + w * 0.06, ty], [x + w * 0.09, y - h * 0.5, x + w * 0.18, y + 6]]);
    F(c, K.d, [[tx - w * 0.46, ty], [tx, ty + w * 0.12, tx + w * 0.46, ty], [tx, ty - w * 0.1, tx - w * 0.46, ty]]);
    for (let i = -5; i <= 5; i++) S(c, K.l2, 0.9, [[tx + i * w * 0.012, ty + w * 0.045], [tx + i * w * 0.082, ty + w * 0.012 - Math.abs(i) * w * 0.002]]);
    F(c, K.b, [[tx - w * 0.5, ty + w * 0.02], [tx - w * 0.44, ty - w * 0.36, tx + w * 0.44, ty - w * 0.36, tx + w * 0.5, ty + w * 0.02], [tx, ty - w * 0.09, tx - w * 0.5, ty + w * 0.02]]);
    F(c, K.l2, [[tx - w * 0.45, ty - w * 0.03], [tx - w * 0.36, ty - w * 0.28, tx + w * 0.04, ty - w * 0.29, tx + w * 0.16, ty - w * 0.24], [tx - w * 0.2, ty - w * 0.22, tx - w * 0.45, ty - w * 0.03]]);
    for (const [u, v, q] of [[-0.24, -0.13, 0.035], [0.02, -0.19, 0.045], [0.25, -0.11, 0.03]]) E(c, K.l, tx + u * w, ty + v * w, q * w, q * w * 0.6);
  };
  const brick = (c, K, x, y, w, h, n) => { for (let i = 1; i < n; i++) S(c, K.d, 1.2, [[x, y - h * i / n], [x + w, y - h * i / n]]); for (let i = 0; i < n; i++) for (let q = (i % 2) * 11 + 9; q < w - 4; q += 22) S(c, K.d, 1.1, [[x + q, y - h * i / n], [x + q, y - h * (i + 1) / n]]); };
  const crystal = (c, K, x, y, h, w, t) => { F(c, K.b, [[x - w, y + 4], [x - w + t * 0.7, y - h * 0.8], [x + t, y - h], [x + w + t * 0.7, y - h * 0.72], [x + w, y + 4]]); F(c, K.l2, [[x - w, y + 4], [x - w + t * 0.7, y - h * 0.8], [x + t, y - h], [x - w * 0.1 + t * 0.6, y - h * 0.66], [x - w * 0.2, y + 4]]); F(c, K.d, [[x + w * 0.4, y + 4], [x + w * 0.4 + t * 0.6, y - h * 0.62], [x + t, y - h], [x + w + t * 0.7, y - h * 0.72], [x + w, y + 4]]); };
  const rootStr = (c, K, w, p) => { S(c, K.b, w, p); c.save(); c.translate(-w * 0.2, -w * 0.16); S(c, K.l2, w * 0.22, p); c.restore(); };
  const LAND = {
    ledge(c, K) { F(c, K.b, [[-270, -272], [-120, -284, 40, -274], [130, -278, 150, -262], [160, -240, 96, -218], [60, -196, 20, -186], [-40, -166, -66, -120], [-130, -60, -170, -50], [-220, -20, -270, 0]]); F(c, K.l2, [[-270, -272], [-120, -284, 40, -274], [130, -278, 150, -262], [60, -256, -20, -262], [-150, -254, -270, -258]]); F(c, K.d, [[96, -218], [60, -196, 20, -186], [-40, -166, -66, -120], [-130, -60, -170, -50], [-220, -20, -270, 0], [-270, -90], [-120, -130, -90, -180], [-20, -214, 96, -218]]); },
    // 이끼 숲
    bigShroom(c, K, r) { shroom(c, K, 92, 0, 120, 120, 14); shroom(c, K, 0, 0, 236, 268, -14); shroom(c, K, -104, 0, 74, 88, -8); for (let i = 0; i < 6; i++) E(c, K.g, -90 + r() * 180, -210 + r() * 90, 1.6 + r() * 1.6); G(c, K, -14, -226, 120, 0.28); },
    hollowTree(c, K) {
      F(c, K.b, [[-128, 6], [-66, -14, -56, -96], [-52, -190, -84, -322], [84, -322], [50, -200, 62, -100], [70, -16, 134, 6]]); F(c, K.d, [[24, 6], [36, -110, 26, -322], [84, -322], [50, -200, 62, -100], [70, -16, 134, 6]]);
      rootStr(c, K, 17, [[-60, -214], [-110, -238, -140, -290]]); rootStr(c, K, 14, [[56, -176], [104, -190, 126, -238]]); for (const x of [-34, -14, 40]) S(c, K.d, 2, [[x, -20], [x + 8, -150, x - 6, -310]]);
      F(c, K.d, [[-30, -66], [-36, -132, -4, -142], [28, -132, 24, -66], [-2, -52, -30, -66]]); F(c, K.g, [[-21, -68], [-26, -122, -4, -130], [18, -122, 15, -68], [-3, -60, -21, -68]]); G(c, K, -4, -98, 88, 0.7);
      for (const [x, y, w] of [[-52, -178, 30], [-50, -160, 22], [56, -120, 28]]) F(c, K.l, [[x - w / 2, y], [x, y - w * 0.42, x + w / 2, y], [x, y + 4, x - w / 2, y]]);
    },
    rootArch(c, K) { for (const [w, o] of [[30, 0], [16, 22], [11, -20]]) rootStr(c, K, w, [[-170 + o, 10], [-150 + o, -190 + o, -10, -230 + o], [130, -240 + o, 158 - o, 10]]); rootStr(c, K, 9, [[-120, -150], [-60, -160, -40, -96]]); rootStr(c, K, 7, [[70, -214], [60, -170, 84, -132]]); E(c, K.l, -40, -86, 7, 10); G(c, K, -40, -84, 40, 0.5); for (const x of [-10, 24, 40]) S(c, K.b, 2.4, [[x, -226], [x + 8, -190, x - 2, -150 - x]]); },
    stoneRing(c, K) { for (const [x, h, w, t] of [[-150, 84, 34, -8], [-84, 128, 38, 5], [-4, 150, 44, -4], [80, 120, 38, 8], [148, 76, 32, 12]]) { F(c, K.b, [[x - w / 2, 6], [x - w * 0.5 + t, -h * 0.7, x - w * 0.24 + t, -h], [x + t, -h - 9, x + w * 0.34 + t, -h + 5], [x + w * 0.6 + t, -h * 0.6, x + w / 2, 6]]); F(c, K.d, [[x + w * 0.1, 6], [x + w * 0.2 + t, -h * 0.6, x + w * 0.34 + t, -h + 5], [x + w * 0.6 + t, -h * 0.6, x + w / 2, 6]]); S(c, K.g, 2, [[x - 5 + t * 0.6, -h * 0.62], [x + 3 + t * 0.6, -h * 0.72], [x - 1 + t * 0.6, -h * 0.5], [x + 6 + t * 0.6, -h * 0.44]]); G(c, K, x + t * 0.6, -h * 0.58, 26, 0.45); } },
    fallenLog(c, K) { F(c, K.b, [[-190, -2], [-180, -70, -120, -78], [120, -112], [176, -110, 180, -64], [170, -30, 120, -28], [-120, 12]]); E(c, K.d, 150, -70, 26, 42, 0.12); E(c, K.b, 152, -70, 16, 28, 0.12); S(c, K.d, 2.4, [[-150, -40], [0, -60, 120, -76]]); S(c, K.d, 2, [[-110, -16], [10, -34, 110, -48]]); rootStr(c, K, 13, [[-60, -84], [-66, -130, -104, -148]]); for (const [x, y, s] of [[-20, -92, 40], [10, -98, 28], [66, -104, 34]]) shroom(c, K, x, y, s, s); },
    // 균사 동굴
    podTower(c, K, r) { rootStr(c, K, 24, [[0, 8], [-24, -150, 10, -270]]); rootStr(c, K, 13, [[-8, -110], [-60, -130, -76, -190]]); rootStr(c, K, 12, [[-4, -160], [50, -170, 70, -226]]); for (const [x, y, q] of [[10, -278, 34], [-78, -204, 24], [72, -238, 26], [-30, -90, 15], [22, -120, 13]]) { E(c, K.b, x, y, q, q * 1.16); E(c, K.d, x + q * 0.2, y + q * 0.24, q * 0.76, q * 0.86); E(c, mix(K.b, K.g, 0.45), x - q * 0.1, y, q * 0.34, q * 0.5); G(c, K, x, y, q * 2.4, 0.4); } },
    coral(c, K, r) { const br = (x, y, a, l, w, n) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; rootStr(c, K, w, [[x, y], [x + Math.cos(a - 0.3) * l * 0.5, y + Math.sin(a - 0.3) * l * 0.5, ex, ey]]); if (n) for (const d of [-0.44, 0.38]) br(ex, ey, a + d + (r() - 0.5) * 0.3, l * 0.72, w * 0.68, n - 1); else { E(c, K.g, ex, ey, w * 0.6); } }; for (const [x, a] of [[-70, -1.9], [0, -1.5], [66, -1.2]]) br(x, 8, a, 92, 19, 3); G(c, K, 0, -190, 150, 0.22); },
    webCurtain(c, K) { rootStr(c, K, 26, [[-150, 10], [-170, -160, -120, -320]]); rootStr(c, K, 22, [[150, 10], [130, -170, 166, -320]]); for (let i = 0; i < 7; i++) S(c, K.l2, 1.8, [[-146 + i * 3, -290 + i * 42], [0, -230 + i * 40 + (i % 2) * 18, 148, -280 + i * 40]]); for (let i = -3; i <= 3; i++) S(c, K.l2, 1.4, [[i * 40, -300 + Math.abs(i) * 10], [i * 34 + 8, -160, i * 38, -20 - Math.abs(i) * 14]]); for (const [x, y] of [[-40, -190], [36, -140], [4, -240], [70, -210]]) { E(c, K.l, x, y, 6, 9); G(c, K, x, y, 30, 0.5); } },
    // 깊은 골짜기 · 통로
    bellTower(c, K) {
      F(c, K.b, [[-62, 6], [-54, -196], [-66, -204], [-64, -222], [-40, -224], [-34, -300], [-14, -290], [-6, -326], [14, -300], [40, -312], [44, -224], [66, -222], [66, -204], [56, -196], [64, 6]]); F(c, K.d, [[20, 6], [16, -300], [40, -312], [44, -224], [66, -222], [66, -204], [56, -196], [64, 6]]); brick(c, K, -54, -4, 110, 190, 11);
      F(c, K.d, [[-24, -230], [-24, -268, 2, -272], [28, -268, 28, -230]]); F(c, K.l, [[-13, -232], [-9, -254, 1, -256], [11, -254, 16, -232]]); F(c, K.d, [[-18, 4], [-18, -46, 2, -48], [22, -46, 22, 4]]); win(c, K, 0, -116, 8, 34); for (const [x, y, q] of [[-96, 2, 20], [-128, 4, 12], [94, 2, 24], [122, 4, 13]]) F(c, K.b, [[x - q, y + 4], [x - q * 0.8, y - q * 0.9], [x + q * 0.5, y - q * 1.1], [x + q, y + 4]]);
    },
    archBridge(c, K) { F(c, K.b, [[-230, 8], [-230, -190], [150, -190], [138, -166], [168, -150], [140, -120], [140, 8], [104, 8], [104, -60], [100, -126, 60, -128], [20, -126, 16, -60], [16, 8], [-24, 8], [-24, -60], [-28, -126, -68, -128], [-108, -126, -112, -60], [-112, 8], [-150, 8], [-150, -60], [-154, -120, -190, -126], [-212, -124, -230, -100]]); S(c, K.d, 3, [[-230, -172], [146, -172]]); for (let x = -220; x < 130; x += 26) S(c, K.d, 1.6, [[x, -188], [x, -174]]); F(c, K.d, [[92, 8], [104, -60], [100, -126, 60, -128], [120, -150, 140, -120], [140, 8]]); for (const x of [-190, -90, 40]) S(c, K.b, 2.2, [[x, -186], [x + 6, -150, x - 3, -116]]); },
    halfBell(c, K) { c.save(); c.rotate(-0.2); F(c, K.b, [[-104, 20], [-74, -20, -70, -96], [-66, -168, 0, -172], [66, -168, 70, -96], [74, -20, 104, 20]]); F(c, K.d, [[20, 20], [44, -60, 30, -166], [66, -160, 70, -96], [74, -20, 104, 20]]); F(c, K.l2, [[-92, 10], [-60, -30, -58, -96], [-54, -146, -26, -158], [-40, -110, -40, -70], [-46, -20, -70, 16]]); S(c, K.d, 4, [[-78, -34], [0, -18, 78, -34]]); S(c, K.d, 3, [[8, -170], [-4, -130], [12, -104], [0, -70]]); S(c, K.b, 14, [[-20, -170], [-18, -206, 0, -206], [18, -206, 20, -170]]); c.restore(); },
    columns(c, K, r) { [-150, -84, -20, 46, 118].forEach((x, i) => { const h = [150, 250, 96, 280, 190][i], w = 15; F(c, K.b, [[x - w - 5, 8], [x - w - 4, -10], [x - w, -12], [x - w + 2, -h], [x - 3, -h - 12 * r()], [x + 4, -h + 7], [x + w - 2, -h - 8], [x + w, -12], [x + w + 4, -10], [x + w + 5, 8]]); for (const d of [-6, 1]) S(c, K.d, 1.8, [[x + d, -16], [x + d, -h + 12]]); F(c, K.d, [[x + 7, 8], [x + 8, -h], [x + w - 2, -h - 8], [x + w + 5, 8]]); }); F(c, K.b, [[-104, -248], [-100, -270], [66, -296], [66, -276]]); },
    spiralStair(c, K) { F(c, K.b, [[-22, 8], [-16, -320], [16, -320], [22, 8]]); F(c, K.d, [[4, 8], [6, -320], [16, -320], [22, 8]]); for (let i = 0; i < 15; i++) { const u = i * 0.62, x = Math.cos(u) * 62, y = -10 - i * 21; if (Math.sin(u) > -0.35) F(c, Math.sin(u) > 0.3 ? K.l2 : K.b, [[0, y], [x, y - 3], [x * 1.05, y + 7], [0, y + 12]]); } win(c, K, 0, -240, 6, 24); },
    falls(c, K) { F(c, K.b, [[-150, 8], [-130, -200, -70, -250], [-20, -262, 60, -250], [130, -220, 150, 8], [84, 8], [70, -180, 40, -206], [-30, -206, -50, -170], [-66, -60, -64, 8]]); for (let i = 0; i < 9; i++) S(c, i % 3 ? K.l2 : K.l, 3 + i % 3 * 2.4, [[-40 + i * 11, -204], [-46 + i * 12, -90, -50 + i * 13, 4]]); G(c, K, 6, -6, 120, 0.3); },
    // 광산 · 수정
    mineWheel(c, K) { for (const d of [-1, 1]) { S(c, K.b, 13, [[d * 96, 8], [d * 20, -236]]); S(c, K.d, 3, [[d * 92, 8], [d * 18, -230]]); } for (const [y, w] of [[-70, 72], [-140, 50]]) S(c, K.b, 9, [[-w, y], [w, y]]); S(c, K.b, 7, [[-70, -70], [50, -140]]); c.strokeStyle = K.b; c.lineWidth = 9; c.beginPath(); c.arc(0, -246, 46, 0, TAU); c.stroke(); c.strokeStyle = K.l2; c.lineWidth = 2; c.beginPath(); c.arc(0, -246, 47, 3.3, 5.6); c.stroke(); for (let i = 0; i < 4; i++) S(c, K.b, 4, [[Math.cos(i * 0.785) * 44, -246 + Math.sin(i * 0.785) * 44], [-Math.cos(i * 0.785) * 44, -246 - Math.sin(i * 0.785) * 44]]); S(c, K.l2, 2, [[46, -246], [150, 6]]); S(c, K.d, 2.4, [[-4, -200], [-4, -40]]); F(c, K.b, [[-22, -44], [16, -44], [12, -14], [-18, -14]]); E(c, K.g, -3, -58, 4, 5); G(c, K, -3, -58, 44, 0.6); },
    trestle(c, K) { S(c, K.b, 10, [[-230, -150], [230, -150]]); S(c, K.l2, 2, [[-230, -156], [230, -156]]); for (let x = -200; x <= 200; x += 80) { S(c, K.b, 8, [[x, 8], [x + 10, -150]]); S(c, K.b, 8, [[x + 46, 8], [x + 36, -150]]); S(c, K.b, 4, [[x, -40], [x + 44, -110]]); S(c, K.b, 4, [[x + 46, -40], [x + 4, -110]]); } F(c, K.b, [[-54, -210], [38, -210], [28, -168], [-44, -168]]); F(c, K.d, [[10, -210], [38, -210], [28, -168], [4, -168]]); for (const x of [-30, 14]) E(c, K.d, x, -164, 9); for (const [x, h, w, t] of [[-32, 26, 8, -5], [-10, 38, 9, 3], [14, 24, 7, 6]]) crystal(c, K, x, -208, h, w, t); G(c, K, -8, -226, 60, 0.4); },
    gears(c, K) { const gear = (x, y, q, n, a) => { c.fillStyle = K.b; c.beginPath(); for (let i = 0; i < n * 4; i++) { const u = a + i / (n * 4) * TAU, k = i % 4 < 2 ? q : q * 0.84; c.lineTo(x + Math.cos(u) * k, y + Math.sin(u) * k); } c.closePath(); c.fill(); c.strokeStyle = K.d; c.lineWidth = q * 0.12; c.beginPath(); c.arc(x, y, q * 0.6, 0, TAU); c.stroke(); E(c, K.d, x, y, q * 0.18); c.strokeStyle = K.l2; c.lineWidth = 2; c.beginPath(); c.arc(x, y, q * 0.78, 3.4, 5.2); c.stroke(); for (let i = 0; i < 5; i++) S(c, K.b, q * 0.1, [[x, y], [x + Math.cos(a + i * 1.257) * q * 0.62, y + Math.sin(a + i * 1.257) * q * 0.62]]); }; gear(-50, -76, 112, 14, 0.1); gear(92, -34, 66, 10, 0.3); gear(66, -168, 44, 8, 0); },
    crystalGiant(c, K) { for (const [x, h, w, t] of [[-120, 110, 20, -34], [120, 130, 22, 40], [-66, 200, 28, -30], [74, 226, 30, 26], [2, 300, 38, -6], [-30, 96, 18, -10], [40, 84, 16, 12]]) crystal(c, K, x, 0, h, w, t); G(c, K, 0, -140, 170, 0.4); },
    geode(c, K) { c.save(); c.translate(0, -104); F(c, K.b, [[-128, 40], [-146, -60, -70, -112], [10, -146, 90, -100], [146, -50, 124, 40], [100, 104, 0, 112], [-104, 106, -128, 40]]); F(c, K.d, [[-92, 30], [-104, -44, -44, -76], [20, -98, 70, -66], [104, -30, 90, 30], [64, 74, 0, 76], [-74, 74, -92, 30]]); F(c, mix(K.d, K.g, 0.3), [[-60, 24], [-60, -30, -20, -46], [30, -56, 52, -30], [66, 20, 40, 44], [-40, 56, -60, 24]]); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.cos(a) * 82, y = Math.sin(a) * 68; F(c, i % 2 ? K.b : K.l2, [[x - Math.sin(a) * 15, y + Math.cos(a) * 15], [x * (0.3 + (i % 3) * 0.14), y * (0.3 + (i % 3) * 0.14)], [x + Math.sin(a) * 15, y - Math.cos(a) * 15]]); } G(c, K, 0, 0, 130, 0.6); c.restore(); },
    crystalArch(c, K, r) { for (let i = 0; i < 13; i++) { const a = Math.PI + i / 12 * Math.PI, x = Math.cos(a) * 150, y = Math.sin(a) * 210; c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2 + (r() - 0.5) * 0.6); crystal(c, K, 0, 20, 58 + r() * 40, 15 + r() * 7, (r() - 0.5) * 14); c.restore(); } G(c, K, 0, -80, 150, 0.3); },
    // 바람 고원
    windmill(c, K) { F(c, K.b, [[-50, 8], [-34, -190], [-40, -198], [0, -238], [40, -198], [34, -190], [52, 8]]); F(c, K.d, [[12, 8], [10, -228], [40, -198], [34, -190], [52, 8]]); for (const y of [-50, -104, -154]) S(c, K.d, 1.8, [[-42, y], [42, y]]); win(c, K, -4, -84, 8, 28); for (let i = 0; i < 4; i++) { c.save(); c.translate(0, -200); c.rotate(0.36 + i * Math.PI / 2); S(c, K.b, 5, [[0, 0], [132, 0]]); F(c, i % 2 ? K.b : K.l2, [[34, 3], [130, 3], [126, 30], [40, 24]]); for (const x of [58, 82, 106]) S(c, K.d, 1.6, [[x, 3], [x, 27]]); c.restore(); } E(c, K.d, 0, -200, 9); },
    floatRocks(c, K) { for (const [x, y, w] of [[-110, -190, 74], [70, -250, 96], [20, -110, 56]]) { F(c, K.b, [[x - w, y], [x - w * 0.8, y - 14, x - w * 0.2, y - 12], [x + w * 0.6, y - 18, x + w, y], [x + w * 0.7, y + w * 0.3, x + w * 0.26, y + w * 0.62], [x + w * 0.04, y + w * 0.98], [x - w * 0.2, y + w * 0.56], [x - w * 0.8, y + w * 0.36, x - w, y]]); F(c, K.d, [[x + w * 0.2, y + 4], [x + w, y], [x + w * 0.7, y + w * 0.3, x + w * 0.26, y + w * 0.62], [x + w * 0.04, y + w * 0.98]]); F(c, K.l2, [[x - w, y], [x, y - 24, x + w, y], [x, y + 9, x - w, y]]); S(c, K.b, 2.4, [[x - w * 0.5, y + w * 0.3], [x - w * 0.6, y + w * 0.8, x - w * 0.5, y + w * 1.1]]); } rootStr(c, K, 7, [[80, -262], [84, -300, 74, -322]]); for (const [x, y] of [[60, -330], [84, -338], [76, -318]]) E(c, K.b, x, y, 22, 15); },
    pennants(c, K) { const P = [[-190, -150], [-70, -240], [60, -200], [190, -260]]; for (const [x, y] of P) { S(c, K.b, 6, [[x, 8], [x + 3, y]]); E(c, K.l2, x + 3, y - 4, 6); } for (let i = 0; i < 3; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1]; S(c, K.b, 1.8, [[ax, ay], [(ax + bx) / 2, Math.max(ay, by) + 34, bx, by]]); for (let k = 1; k < 7; k++) { const u = k / 7, v = 1 - u, x = v * v * ax + 2 * u * v * (ax + bx) / 2 + u * u * bx, y = v * v * ay + 2 * u * v * (Math.max(ay, by) + 34) + u * u * by; F(c, k % 2 ? K.l2 : K.b, [[x - 7, y], [x + 7, y], [x + 3 + k % 3, y + 22]]); } } },
    nestSpire(c, K, r) { F(c, K.b, [[-70, 8], [-50, -100, -34, -170], [-30, -230, -16, -262], [22, -262], [30, -200, 44, -150], [60, -60, 84, 8]]); F(c, K.d, [[20, 8], [16, -150, 10, -262], [22, -262], [30, -200, 44, -150], [60, -60, 84, 8]]); for (let i = 0; i < 16; i++) S(c, i % 3 ? K.b : K.l2, 3.4, [[-58 + r() * 40, -262 - r() * 24], [4, -250 - r() * 10], [30 + r() * 36, -266 - r() * 22]]); for (const x of [-14, 8]) E(c, K.l, x, -282, 10, 13); },
    // 늪
    stiltHut(c, K) { for (const x of [-64, -22, 26, 66]) S(c, K.b, 7, [[x * 1.12, 20], [x, -110]]); S(c, K.b, 4, [[-66, -30], [30, -90]]); S(c, K.b, 9, [[-92, -110], [92, -110]]); F(c, K.b, [[-70, -112], [-64, -190], [62, -190], [70, -112]]); F(c, K.d, [[24, -112], [22, -190], [62, -190], [70, -112]]); F(c, K.b, [[-100, -180], [-40, -240, -8, -262], [36, -240, 100, -180], [0, -196, -100, -180]]); F(c, K.l2, [[-96, -181], [-44, -234, -8, -258], [-20, -220, -40, -192]]); win(c, K, -26, -130, 12, 36); S(c, K.b, 3, [[80, -186], [96, -170]]); E(c, K.g, 97, -158, 7, 9); G(c, K, 97, -158, 60, 0.7); for (let i = 0; i < 5; i++) S(c, K.b, 3, [[-92, -14 - i * 20], [-76, -14 - i * 20]]); S(c, K.b, 3, [[-92, 10], [-90, -108]]); S(c, K.b, 3, [[-76, 10], [-74, -108]]); },
    droopTree(c, K, r) { F(c, K.b, [[-54, 8], [-20, -60, -30, -170], [-36, -230, -90, -262], [-20, -250, 0, -280], [20, -240, 96, -250], [30, -220, 22, -160], [16, -60, 56, 8]]); for (let i = 0; i < 26; i++) { const x = -130 + i * 10.6, y = -262 + Math.abs(x) * 0.22 + r() * 16, l = 60 + r() * 120; S(c, i % 3 ? K.b : K.l2, 2 + r() * 2.4, [[x, y], [x + 8, y + l * 0.5, x - 3 + r() * 8, y + l]]); } for (const [x, y, q] of [[-96, -262, 44], [-30, -286, 56], [44, -280, 54], [102, -254, 42]]) E(c, K.b, x, y, q, q * 0.5); for (const [x, y] of [[-70, -150], [60, -130], [10, -100]]) { E(c, K.g, x, y, 4); G(c, K, x, y, 28, 0.6); } },
    boat(c, K) { c.save(); c.rotate(-0.22); F(c, K.b, [[-150, -40], [-120, 40, 40, 40], [130, 34, 168, -100], [120, -44, 60, -40]]); F(c, K.d, [[-150, -40], [-60, -24, 60, -40], [120, -44, 168, -100], [130, -20, 60, -10], [-80, 6, -150, -40]]); for (const o of [10, 24]) S(c, K.d, 2, [[-120 + o, o - 14], [20, o + 6, 128 - o * 0.4, -40 + o]]); S(c, K.b, 7, [[10, -36], [4, -190]]); F(c, K.l2, [[10, -180], [70, -150, 16, -70]]); c.restore(); S(c, K.b, 3, [[140, -132], [150, -112]]); E(c, K.g, 151, -100, 6, 8); G(c, K, 151, -100, 52, 0.7); },
    // 잿불
    kiln(c, K) { F(c, K.b, [[-112, 8], [-116, -100, -52, -150], [-34, -164], [-34, -250], [-42, -252], [-42, -268], [30, -268], [30, -252], [22, -250], [22, -168], [116, -130, 116, 8]]); F(c, K.d, [[40, 8], [70, -90, 16, -168], [22, -250], [30, -268], [22, -250], [22, -168], [116, -130, 116, 8]]); brick(c, K, -92, -2, 180, 120, 7); F(c, K.d, [[-42, 8], [-46, -62, 0, -66], [46, -62, 42, 8]]); F(c, K.g, [[-30, 8], [-32, -44, 0, -48], [32, -44, 30, 8]]); G(c, K, 0, -14, 120, 0.85); for (const [x, y] of [[-6, -210], [-10, -280]]) E(c, K.g, x, y, 4, 2); for (let i = 0; i < 4; i++) E(c, K.s, -6 + i * 13, -290 - i * 26, 16 + i * 9, 11 + i * 5); },
    chimneys(c, K) { [[-140, 190, 17], [-84, 270, 20], [-24, 220, 16], [50, 300, 22], [118, 180, 17]].forEach(([x, h, w], i) => { F(c, K.b, [[x - w * 1.3, 8], [x - w * 0.8, -h], [x + w * 0.8, -h], [x + w * 1.3, 8]]); F(c, K.d, [[x + w * 0.3, 8], [x + w * 0.2, -h], [x + w * 0.8, -h], [x + w * 1.3, 8]]); F(c, K.b, [[x - w * 1.05, -h], [x - w * 1.05, -h - 10], [x + w * 1.05, -h - 10], [x + w * 1.05, -h]]); for (const q of [0.3, 0.6]) S(c, K.d, 2.4, [[x - w * 1.1, -h * q], [x + w * 1.1, -h * q]]); if (i % 2) { E(c, K.g, x, -h - 10, w * 0.8, 4); G(c, K, x, -h - 14, 46, 0.7); } for (let k = 0; k < 3; k++) E(c, K.s, x + 8 + k * 14, -h - 24 - k * 24, 12 + k * 8, 8 + k * 5); }); },
    bellows(c, K) { F(c, K.b, [[-120, 8], [-112, -40], [112, -40], [120, 8]]); for (let i = 0; i < 6; i++) { const y = -40 - i * 26, w = 84 - i * 4; F(c, i % 2 ? K.b : K.l2, [[-w, y], [-w - 16, y - 13], [-w + 4, y - 26], [w - 4, y - 26], [w + 16, y - 13], [w, y]]); F(c, K.d, [[w * 0.3, y], [w * 0.3, y - 26], [w - 4, y - 26], [w + 16, y - 13], [w, y]]); } F(c, K.b, [[-70, -196], [-60, -222], [60, -222], [70, -196]]); S(c, K.b, 9, [[0, -220], [0, -270]]); S(c, K.b, 9, [[-50, -270], [96, -290]]); F(c, K.b, [[108, -34], [170, -22], [170, -8], [108, -6]]); E(c, K.g, 176, -14, 7, 6); G(c, K, 178, -14, 56, 0.7); },
    charTree(c, K) { F(c, K.b, [[-64, 8], [-26, -40, -28, -140], [-30, -210, -22, -290], [-4, -240], [10, -306], [22, -210, 24, -140], [26, -40, 70, 8]]); rootStr(c, K, 14, [[-24, -170], [-70, -190, -104, -256]]); rootStr(c, K, 9, [[-66, -204], [-96, -200, -126, -214]]); rootStr(c, K, 13, [[20, -150], [70, -176, 92, -240]]); rootStr(c, K, 7, [[62, -190], [96, -186, 118, -206]]); for (const p of [[[-8, -20], [-14, -70, 0, -110], [-10, -150, 2, -196]], [[10, -40], [16, -80, 4, -120]]]) { S(c, K.g, 3.4, p); } G(c, K, -4, -110, 90, 0.5); },
    // 서리별
    observatory(c, K) { F(c, K.b, [[-104, 8], [-96, -116], [-108, -120], [-106, -134], [106, -134], [108, -120], [96, -116], [104, 8]]); brick(c, K, -92, -4, 184, 108, 6); F(c, K.b, [[-98, -134], [-96, -238, 0, -242], [96, -238, 98, -134]]); F(c, K.l2, [[-92, -140], [-88, -226, -14, -236], [-56, -200, -60, -140]]); F(c, K.d, [[-14, -134], [-10, -200, 22, -241], [48, -236], [20, -190, 18, -134]]); c.save(); c.translate(14, -196); c.rotate(-0.62); F(c, K.b, [[-24, -13], [96, -17], [96, 17], [-24, 13]]); F(c, K.l2, [[-24, -13], [96, -17], [96, -9], [-24, -6]]); E(c, K.g, 97, 0, 5, 16); G(c, K, 100, 0, 60, 0.6); c.restore(); win(c, K, -50, -36, 10, 40); win(c, K, 50, -36, 10, 40); },
    fountain(c, K) { for (const [y, w, h] of [[8, 150, 34], [-84, 96, 24], [-160, 54, 18]]) { F(c, K.b, [[-w, y - h], [-w * 0.8, y, 0, y], [w * 0.8, y, w, y - h]]); F(c, K.l2, [[-w, y - h], [0, y - h + 12, w, y - h], [0, y - h - 9, -w, y - h]]); S(c, K.b, 16, [[0, y - h], [0, y - 80]]); } for (const [x, y, l] of [[-88, -106, 60], [-62, -102, 78], [58, -102, 74], [84, -106, 56], [-46, -176, 60], [44, -176, 62]]) { S(c, K.l, 7, [[x, y], [x * 1.05, y + l]]); S(c, K.l2, 3, [[x + 5, y], [x * 1.05 + 5, y + l * 0.7]]); } S(c, K.l, 5, [[0, -180], [-4, -260, -40, -196]]); S(c, K.l, 5, [[0, -180], [4, -256, 38, -196]]); G(c, K, 0, -190, 90, 0.35); },
    moonPoles(c, K) { for (const [x, h, q] of [[-120, 190, 17], [-10, 280, 26], [110, 220, 19]]) { S(c, K.b, 8, [[x, 8], [x - 4, -h * 0.6, x + 8, -h], [x + 20, -h - 26, x + 44, -h - 14]]); S(c, K.b, 2, [[x + 44, -h - 14], [x + 44, -h + 12]]); E(c, K.g, x + 44, -h + 12 + q, q); E(c, K.l2, x + 44 + q * 0.34, -h + 12 + q * 0.8, q * 0.82); G(c, K, x + 44, -h + 12 + q, q * 3.4, 0.6); } },
    iceArch(c, K) { F(c, K.b, [[-190, 8], [-176, -180, -70, -240], [30, -276, 130, -200], [190, -140, 196, 8], [128, 8], [120, -120, 60, -160], [-10, -200, -70, -150], [-120, -110, -122, 8]]); F(c, K.l2, [[-190, 8], [-176, -180, -70, -240], [30, -276, 130, -200], [30, -250, -60, -214], [-150, -160, -160, 8]]); for (const [x, y, l] of [[-60, -156, 40], [-24, -172, 56], [16, -170, 34], [50, -156, 48]]) F(c, K.l2, [[x - 7, y], [x, y + l], [x + 7, y]]); G(c, K, 0, -70, 140, 0.25); },
    // 이끼 정원 · 왕궁
    mossBoulders(c, K) { for (const [x, y, w, h] of [[-90, 6, 100, 96], [96, 6, 86, 74], [0, -58, 104, 88], [16, -132, 70, 64], [6, -186, 40, 40]]) { F(c, K.b, [[x - w, y], [x - w * 1.04, y - h * 1.04, x, y - h], [x + w * 1.05, y - h, x + w, y], [x, y + 12, x - w, y]]); F(c, K.d, [[x + w * 0.1, y + 6], [x + w * 0.8, y - h * 0.3, x + w * 0.5, y - h * 0.8], [x + w * 1.05, y - h * 0.8, x + w, y]]); F(c, K.l2, [[x - w * 0.86, y - h * 0.42], [x - w * 0.6, y - h * 1.02, x, y - h], [x + w * 0.6, y - h * 0.98, x + w * 0.7, y - h * 0.72], [x + w * 0.3, y - h * 0.6, x, y - h * 0.7], [x - w * 0.5, y - h * 0.5, x - w * 0.86, y - h * 0.42]]); } },
    giantFern(c, K) { for (const [d, l, h] of [[-1, 190, 150], [1, 200, 170], [-1, 110, 230], [1, 124, 250], [-1, 30, 290]]) { const Q = u => [d * l * u * u, -h * 2 * u * (1 - u) * 1.05 - h * 0.5 * u * u]; S(c, K.b, 5, [[0, 6], [0, -h * 1.05, d * l, -h * 0.5]]); for (let i = 2; i < 15; i++) { const u = i / 15, [x, y] = Q(u), w = 40 * Math.sin(Math.PI * (0.16 + u * 0.8)); for (const s of [-1, 1]) F(c, s < 0 ? K.b : K.l2, [[x, y], [x + d * w * 0.3 + s * w * 0.3, y + s * w * 0.5 - 4, x + d * w * 0.35, y + s * w], [x - 3, y + s * w * 0.4, x - 5, y + 2]]); } } },
    stumpTable(c, K) { F(c, K.b, [[-120, 8], [-84, -24, -80, -104], [80, -104], [84, -24, 124, 8]]); F(c, K.d, [[30, 8], [40, -60, 34, -104], [80, -104], [84, -24, 124, 8]]); E(c, K.l2, 0, -106, 86, 18); for (const q of [60, 38, 16]) { c.strokeStyle = K.d; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, -106, q, q * 0.2, 0, 0, TAU); c.stroke(); } F(c, K.b, [[-30, -110], [-28, -138], [-4, -138], [-2, -110]]); S(c, K.b, 3, [[-2, -132], [10, -130, 0, -118]]); shroom(c, K, 38, -108, 36, 44); for (const x of [-150, 146]) shroom(c, K, x, 6, 42, 78); G(c, K, 38, -140, 60, 0.4); },
    curtainArch(c, K) { for (const d of [-1, 1]) { F(c, K.b, [[d * 176, 8], [d * 150, -150, d * 130, -300], [d * 90, -300], [d * 116, -160, d * 116, 8]]); F(c, K.d, [[d * 150, 8], [d * 134, -150, d * 118, -300], [d * 90, -300], [d * 116, -160, d * 116, 8]]); } F(c, K.b, [[-150, -290], [0, -350, 150, -290], [90, -270], [0, -306, -90, -270]]); for (let i = 0; i < 11; i++) { const x = -86 + i * 17, l = 60 + Math.abs(i - 5) * 24 + (i % 3) * 14; S(c, i % 2 ? K.b : K.l2, 7, [[x, -296 + Math.abs(i - 5) * 2], [x + 5, -296 + l * 0.5, x - 2, -296 + l]]); E(c, K.g, x - 2, -292 + l, 3); } G(c, K, 0, -130, 130, 0.25); },
    crownRoots(c, K) { F(c, K.b, [[-120, 8], [-90, -50, -84, -92], [84, -92], [90, -50, 120, 8]]); F(c, K.d, [[20, 8], [30, -60, 26, -92], [84, -92], [90, -50, 120, 8]]); for (const [x, h, t] of [[-74, 150, -34], [-38, 200, -14], [0, 240, 4], [38, 200, 20], [74, 150, 38]]) { rootStr(c, K, 15, [[x, -88], [x + t * 0.1, -h * 0.7, x + t, -h]]); E(c, K.g, x + t, -h - 6, 8, 10); G(c, K, x + t, -h - 6, 38, 0.55); } for (const x of [-60, -20, 20, 60]) E(c, K.l2, x, -58, 9, 13); },
    stools(c, K) { shroom(c, K, -120, 4, 70, 130, 0); shroom(c, K, 126, 4, 84, 146, 4); shroom(c, K, 0, 4, 168, 210, 0); F(c, K.b, [[-46, -196], [-60, -290, 0, -306], [60, -290, 46, -196]]); F(c, K.l2, [[-34, -200], [-44, -276, 0, -290], [-14, -250, -12, -200]]); E(c, K.g, 0, -260, 8, 11); G(c, K, 0, -260, 60, 0.5); },
  };
  Object.assign(LAND, A.shapes.lands({ G, win, brick, crystal }));
  const FADE = new Set(['hollowTree', 'webCurtain', 'curtainArch', 'spiralStair']);   // 화면 위로 이어지는 것: 꼭대기가 잘린 듯 보이지 않게 흐려짐
  const KIT = {
    forest: ['bigShroom', 'hollowTree', 'stoneRing', 'rootArch', 'fallenLog'], fungus: ['podTower', 'coral', 'webCurtain', 'bigShroom'], dusk: ['bellTower', 'archBridge', 'halfBell', 'columns'], stone: ['spiralStair', 'falls', 'columns', 'bellTower'],
    grove: ['giantFern', 'mossBoulders', 'stumpTable', 'hollowTree'], royal: ['curtainArch', 'crownRoots', 'stools'], mine: ['mineWheel', 'trestle', 'gears', 'geode'], crystal: ['crystalGiant', 'geode', 'crystalArch'],
    sky: ['windmill', 'floatRocks', 'pennants', 'nestSpire'], fen: ['stiltHut', 'droopTree', 'boat', 'rootArch'], ember: ['kiln', 'chimneys', 'bellows', 'charTree'], frost: ['observatory', 'fountain', 'moonPoles', 'iceArch'],
  };
  // 뒤에 이어질 지역들도 저마다 다른 풍경을 씀 (이름이 없는 새 지역은 빌려 쓰는 그림이나 모양에 맞춰 고름)
Object.assign(KIT, { echo: ['ringRoot', 'echoHorn', 'rootArch', 'podTower'], nest: ['hangNest', 'nestEggs', 'charTree', 'nestSpire'], kiln: ['kilnRow', 'jarTower', 'chimneys', 'archBridge'], kilnIn: ['fireMouth', 'shelfStack', 'bellows'], rime: ['frozenBell', 'iceArch', 'falls', 'crystalGiant'], moon: ['moonGate', 'shadowDial', 'moonPoles', 'observatory'], memory: ['sixPillar', 'frames', 'fountain', 'spiralStair'] });
  // 보스의 무대: 보스와 맞서는 빛깔로 먼 풍경을 물들이고(땅은 그 지역 색 그대로), 표지물도 그 보스의 것으로. [하늘 위·아래, 물감, 세기, 표지물]
  const STAGE = {
    throne: [['#30346e', '#0b0a1c'], '#4a55b8', 0.72, ['throneSeat', 'crownRoots', 'curtainArch']], ember4: [['#2c5560', '#081114'], '#3f8494', 0.7, ['chimneys', 'charTree', 'bellows']], frost4: [['#3a2a6e', '#0b0719'], '#5a3aa8', 0.6, ['moonGate', 'iceArch', 'fountain']],
    mine4: [['#5a4430', '#140d08'], '#a8763a', 0.6, ['mineWheel', 'trestle', 'gears']], fen4: [['#54406e', '#120b1a'], '#8a5aa0', 0.55, ['droopTree', 'stiltHut', 'boat']], belfry: [['#5a3448', '#160a10'], '#c0607a', 0.24, ['bellTower', 'halfBell', 'columns']],
    kiln9: [['#33526a', '#0a0f18'], '#4a7a9a', 0.62, ['jarTower', 'shelfStack', 'bellows']], moon7: [['#245070', '#070f1e'], '#3a7ca8', 0.6, ['moonGate', 'shadowDial', 'observatory']],
  }, staged = {};
  const stageOf = (id, th) => { const q = STAGE[id]; if (!q) return th; return staged[id] ||= { ...th, sky: q[0], grade: q[1], mid: mix(th.mid, q[0][1], 0.6), stage: q }; };
  const paintOf = (key, th) => A.painted[key] || A.painted[th.paint];
  const kitOf = (key, th) => th.stage?.[3] || th.land || KIT[key] || KIT[th.paint] || KIT[{ mushroom: 'forest', pillar: 'stone', crystal: 'crystal', cloud: 'sky' }[th.motif] || 'forest'];
  // 낮은 덤불: 층의 아래 가장자리를 메움
  function brush(c, K, th, x, y, r) {
    const m = th.motif, h = 24 + r() * 46;
    if (m === 'mushroom') { const q = r(); if (q < 0.45) shroom(c, K, x, y, h * 1.2, h * 1.5, (r() - 0.5) * 12); else if (th.deco === 'fern' || q > 0.75) for (let i = -3; i <= 3; i++) S(c, i % 2 ? K.b : K.l2, 4.5, [[x, y + 4], [x + i * 7, y - h, x + i * 17, y - h * 0.9 + Math.abs(i) * 9]]); else F(c, K.b, [[x - h * 1.6, y + 8], [x - h, y - h, x, y - h * 0.8], [x + h, y - h, x + h * 1.6, y + 8]]); }
    else if (m === 'crystal') for (const [d, k] of [[-16, 0.7], [14, 0.8], [0, 1.2]]) crystal(c, K, x + d, y, h * k * 1.4, 9, d * 0.5);
    else if (m === 'cloud') { if (r() < 0.5) { F(c, K.b, [[x - h * 1.5, y + 8], [x - h * 1.4, y - h * 0.9, x - h * 0.4, y - h * 0.9], [x + h * 0.4, y - h * 1.3, x + h, y - h * 0.5], [x + h * 1.5, y - h * 0.3, x + h * 1.6, y + 8]]); F(c, K.l2, [[x - h * 1.2, y - h * 0.3], [x - h, y - h * 0.86, x - h * 0.4, y - h * 0.9], [x, y - h * 1.05, x + h * 0.3, y - h * 0.94], [x - h * 0.3, y - h * 0.5, x - h * 1.2, y - h * 0.3]]); } else for (let i = -5; i <= 5; i++) S(c, i % 2 ? K.b : K.l2, 3, [[x + i * 4, y + 6], [x + i * 7, y - h, x + i * 10 + h * 0.6, y - h * (1.3 - Math.abs(i) * 0.09)]]); }
    else { F(c, K.b, [[x - h * 1.4, y + 8], [x - h * 1.1, y - h * 0.6], [x - h * 0.4, y - h * 1.1], [x + h * 0.5, y - h * 0.7], [x + h * 1.3, y + 8]]); F(c, K.d, [[x, y + 8], [x + h * 0.2, y - h * 0.8], [x + h * 0.5, y - h * 0.7], [x + h * 1.3, y + 8]]); }
  }
  const inkOf = th => th.ink || (th.ink = mix(mix(th.dk, '#06040c', 0.62), th.grade || th.dk, 0.16));

  // ───────────── 방의 풍경 만들기 ─────────────
  // 같은 그림을 쓰는 방들의 시간대·날씨: [덮는 색, 방식, 세기, 해·달빛 색 세기, 안개]
  const HOURS = [['#8fb0c0', 'soft-light', 0.12, 0.1, 0.7], ['#ffb070', 'soft-light', 0.34, 0.2, 0.8], ['#22307a', 'soft-light', 0.5, 0.08, 1], ['#c8d8e8', 'screen', 0.09, 0.14, 1.5], ['#3a8a7a', 'soft-light', 0.36, 0.14, 1.1]];
  function backdrop(room, key, th, r, v, RS = 1) {
    const RW = room.w * T, RH = room.h * T, W = Math.ceil(VW + Math.max(0, RW - VW) * 0.12), H = Math.ceil(VH + Math.min(150, Math.max(0, RH - VH) * 0.12)), cv = canvas(W * RS, H * RS), c = cv.getContext('2d'); c.scale(RS, RS); cv.lw = W; cv.lh = H;
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const art = paintOf(key, th), hr = v.hour;
    if (art) {
      const z = Math.max(v.zoom, H / 648), aw = art.width * z, ah = 648 * z, half = aw / 2, ox = -((v.side ? half : 0) + v.off * Math.max(0, half - W)), oy = -(ah - H) * v.up; c.imageSmoothingQuality = 'high';
      for (let x = ox; x < W; x += aw) A.strip(c, art, x, oy, aw, ah, W);
      if (th.stage) { c.globalCompositeOperation = 'color'; c.globalAlpha = th.stage[2]; c.fillStyle = th.stage[1]; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.45; c.fillStyle = mix(th.stage[1], '#ffffff', 0.4); c.fillRect(0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    c.globalCompositeOperation = hr[1]; c.globalAlpha = hr[2]; c.fillStyle = mix(hr[0], th.grade, 0.55);   // 시간대 빛은 지역의 물감과 섞어 씀 (따뜻한 곳이 푸르죽죽해지지 않게)
     c.fillRect(0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // 하늘 빛이 번지는 자리도 방마다 다름
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = hr[3] * (key === 'sky' ? 0.5 : 1); const gx = W * v.sun, gr = 420; c.drawImage(glowSprite(th.glow), gx - gr, H * 0.16 - gr, gr * 2, gr * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (v.stars) stars(c, th, W * (0.25 + r() * 0.5), H * 0.27, r);
    if (art) { c.fillStyle = hexA(mix(th.sky[1], '#04060c', 0.3), Math.min(0.1, (th.paintDim ?? 0.22) * 0.4)); c.fillRect(0, 0, W, H); g = c.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, hexA(th.sky[1], 0)); g.addColorStop(1, hexA(th.sky[1], 0.5)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    return cv;
  }
  function stars(c, th, x, y, r) {   // 방마다 다른 별자리: 버섯 · 물고기 · 등롱 · 나뭇잎
    const Z = [[[-90, 0], [-60, -50], [0, -72], [62, -48], [92, 4], [16, -4], [20, 66], [-14, 68], [-12, -4], [-90, 0]], [[-100, 0], [-40, -40], [30, -34], [76, 0], [112, -30], [108, 34], [76, 0], [26, 36], [-46, 34], [-100, 0]], [[0, -84], [0, -50], [-44, -30], [-36, 40], [0, 56], [36, 40], [44, -30], [0, -50]], [[-90, 60], [-50, 20], [-46, -40], [10, -70], [80, -64], [70, 0], [20, 36], [-50, 20], [20, -14], [80, -64]]][Math.floor(r() * 4)];
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.5); c.globalCompositeOperation = 'lighter'; c.strokeStyle = hexA(th.edge, 0.3); c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); Z.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); c.setLineDash([]);
    for (const [a, b] of Z) { E(c, hexA(th.glow, 0.95), a, b, 2.4); c.globalAlpha = 0.5; c.drawImage(glowSprite(th.glow), a - 14, b - 14, 28, 28); c.globalAlpha = 1; }
    for (let i = 0; i < 40; i++) E(c, hexA(th.glow, 0.2 + r() * 0.5), (r() - 0.5) * 700, (r() - 0.5) * 260, 0.5 + r()); c.restore();
  }
  // 붓으로 두른 먹선: 그림 뒤에 먹빛 그림자를 조금씩 밀어 깔아 윤곽만 남김
  function inked(t, g, Z, col, w = 1.7) {
    const q = canvas(t.width, t.height), c = q.getContext('2d'); c.drawImage(t, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, t.width, t.height);   // 종이는 그림 크기에 꼭 맞게 새로 (큰 종이를 돌려 쓰면 통째로 베끼느라 느림)
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; for (const [x, y] of [[-0.9, -0.8], [1, 1]]) g.drawImage(q, x * w * Z, y * w * Z); g.restore(); q.width = 0;
  }
  const palette = (th, k) => { const b = mix(mix(th.mid, th.grade, 0.34), th.sky[0], 0.3); return { b: mix(b, th.sky[1], k), d: mix(mix(b, th.sky[1], 0.6), th.sky[1], k), l: mix(b, th.edge, 0.46), l2: mix(b, th.edge, 0.25), g: mix('#ffbe6e', th.glow, 0.35), s: hexA(mix(b, th.edge, 0.3), 0.16) }; };
  function midLayer(room, key, th, r, v, RS = 1, steps) {   // 표지물마다 한 걸음씩 steps에 쌓아 두고 나눠 그림
    const RW = room.w * T, RH = room.h * T, W = VW + Math.max(0, RW - VW) * MID_F, H = VH + Math.max(0, RH - VH) * MID_F, set = [], Z = Math.min(RS, MID_RS);
    const K = palette(th, 0), kit = kitOf(key, th), base = H - 52, n = Math.max(1, Math.round(W / 620)); let k = th.stage ? 0 : v.land;
    // 뒤쪽: 옅은 풍경 하나 더 (멀어서 하늘빛에 잠김)
    const put = (name, x, y, s, f, KK, haze) => steps.push(() => {   // 하나씩 따로 칠해 붙임: 꼭대기는 하늘빛, 발치는 안개빛
      const w = 540 * s, h = 410 * s, t = canvas(w * Z, h * Z), g = t.getContext('2d'), Q = g.createLinearGradient(0, 0, 0, h * Z); g.scale(Z, Z); g.translate(w / 2, h * 0.92); g.scale(s * f, s); KK = { ...KK, q: [] }; LAND[name](g, KK, r); inked(t, g, Z, mix(KK.d, inkOf(th), haze ? 0.35 : 0.75));
      paintLayer(t, Z, th, { rim: haze ? 0.3 : 0.55, z: 1.5, tex: haze ? 0.1 : 0.2, tx: x * Z, col: KK.b }); if (FADE.has(name)) { const q = g.createLinearGradient(0, 0, 0, h * 0.42); g.save(); g.setTransform(Z, 0, 0, Z, 0, 0); q.addColorStop(0, '#000'); q.addColorStop(0.35, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, 0, w, h * 0.42); g.restore(); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; const m = mix(th.sky[0], th.grade, 0.22);
      Q.addColorStop(0, hexA(th.sky[1], 0.34)); Q.addColorStop(0.45, hexA(m, 0.02)); Q.addColorStop(1, hexA(m, 0.5)); g.fillStyle = Q; g.fillRect(0, 0, t.width, t.height); g.globalCompositeOperation = 'source-over'; for (const [M, ...q] of KK.q) { g.setTransform(M); G(g, KK, ...q, true); } set.push({ cv: t, x: Math.round(x - w / 2), y: Math.round(y - h * 0.92), w: t.width / Z, h: t.height / Z, a: haze ? 0.75 : 0.97 });
    });
    const far = { ...K, b: mix(K.b, th.sky[0], 0.5), d: mix(K.d, th.sky[0], 0.4), l: mix(K.l, th.sky[0], 0.5), l2: mix(K.l2, th.sky[0], 0.5) };
    const L = []; for (let i = 0; i < n; i++) { const x = (i + (th.stage ? 0.5 : (v.side ? 0.26 : 0.74) + (r() - 0.5) * 0.12)) / n * W; L.push([kit[(k + i) % kit.length], x, base + 6, (0.9 + r() * 0.26) * (RH < 700 ? 1 : 1.15), r() < 0.5 ? -1 : 1, K]); if (n > 1 || r() < 0.75) put(kit[(k + i + 1 + Math.floor(r() * (kit.length - 1))) % kit.length], (x + W / n * (0.42 + r() * 0.16)) % W, base - 6, 0.5 + r() * 0.14, 1, far, true); } for (const q of L) put(...q);
    // 높은 방: 벽에서 튀어나온 턱마다 하나씩
    for (let y = base - 430, i = 0; y > 190; y -= 330, i++) { const d = (i + v.land) % 2 ? 1 : -1, x = d > 0 ? W - 130 - r() * 110 : 130 + r() * 110; put('ledge', d > 0 ? W - 120 : 120, y + 270, 1, -d, K); put(kit[(k + i + 1) % kit.length], x, y, 0.62 + r() * 0.16, -d, K); }
    steps.push(() => { const BH = 132, under = canvas(W * MID_RS, BH * MID_RS), c = under.getContext('2d'); c.scale(MID_RS, MID_RS); c.translate(0, BH - H); for (let x = -20; x < W + 60; x += 70 + r() * 120) brush(c, K, th, x, base + 8, r);
    c.fillStyle = K.b; c.beginPath(); c.moveTo(-10, H + 10); c.lineTo(-10, base); for (let x = 0; x <= W + 40; x += 40) c.quadraticCurveTo(x - 20, base - 7 + Math.sin(x * 0.031 + k) * 9, x, base + Math.sin(x * 0.017 + k) * 6); c.lineTo(W + 10, H + 10); c.fill();
    paintLayer(under, MID_RS, th, { z: 1.7, tex: 0.5, col: K.b });
    // 아래로 갈수록 안개에 잠김
    c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, H - BH, 0, H); g.addColorStop(0, hexA(mix(th.sky[0], th.grade, 0.3), 0.2)); g.addColorStop(0.6, hexA(mix(th.sky[0], th.grade, 0.4), 0.36)); g.addColorStop(1, hexA(mix(th.sky[1], th.grade, 0.14), 0.66)); c.fillStyle = g; c.fillRect(0, H - BH, W, BH); set.push({ cv: under, x: 0, y: H - BH, w: under.width / MID_RS, h: BH, a: 1 }); });
    return { set, W, H };
  }
  // 뒷벽과 발판 받침 (방 좌표)
  // 세 걸음으로 나눔: 모양 → 먹선 → 붓자국. 다 되면 done(그림)
  function backLayer(room, grid, th, r, px, py, key, steps, done) {
    const W = (room.w + px * 2) * T, H = (room.h + py * 2) * T, cv = canvas(W * BACK_RS, H * BACK_RS), c = cv.getContext('2d'); c.scale(BACK_RS, BACK_RS); c.translate(px * T, py * T);
    const solid = (x, y) => grid[cl(y, 0, room.h - 1)][cl(x, 0, room.w - 1)] === '#', K = palette(th, 0.38), wall = mix(mix(th.dk, th.mid, 0.4), th.sky[1], 0.25), wK = { ...K, b: wall, d: mix(wall, th.sky[1], 0.5), l2: mix(wall, th.hi, 0.16), l: mix(wall, th.hi, 0.3) };
    // 발판 받침: 밟는 면 아래에서 시작해 안개 속으로 사라짐
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) if (grid[y][x] === '=' && (x === 0 || grid[y][x - 1] !== '=')) { let e = x; while (grid[y][e + 1] === '=') e++; support(c, K, th, x * T, (e + 1) * T, y * T, r, room, grid); }
    // 벽·천장에서 번져 나온 바위: 땅보다 어둡고 흐릿해서 밟을 곳과 헷갈리지 않음
    const v0 = r() * 9, N = (x, y, f) => Math.sin(x * 0.031 * f + y * 0.017 * f + v0) * 0.5 + Math.sin(x * 0.073 * f - y * 0.061 * f + v0 * 2) * 0.3 + Math.sin(x * 0.19 * f + y * 0.17 * f + v0 * 3) * 0.2;
    const rag = A.shapes.rag(key), sky = key === 'sky', body = sky ? (x, y) => solid(x, y) && !(y < 2 && x > 0 && x < room.w - 1 && !solid(x, 2)) : solid; A.shapes.ceil(c, wK, th, key, room, solid, r);
    for (const [col, k] of [[hexA(wall, 0.55), 1.5], [wall, 1]]) {   // 옅은 겹 하나 뒤, 짙은 겹 하나 앞
      c.fillStyle = col; c.beginPath();
      for (const L of A.traceLoops(body, -px, -py, room.w + px - 1, room.h + py - 1)) {
        const P = []; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dy = b[1] - a[1], nx = dy, ny = -dx; for (const t of [0.17, 0.5, 0.83]) { const x = (a[0] + dx * t) * T, y = (a[1] + dy * t) * T, n = 0.5 + 0.5 * N(x, y, k); const d = ny < 0 ? -2 : ny > 0 ? (5 + (4 + 44 * n * n + 7 * N(x, y, 4)) * rag) * k : (3 + (1 + 30 * n * n + 5 * N(x, y, 4)) * Math.max(rag, 0.25)) * k * (solid((x + nx * 4) / T | 0, (y / T | 0) + 1) ? 0.5 : 1); P.push([x + nx * d, y + ny * d]); } }
        P.forEach((p, i) => { const q = P[(i + 1) % P.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? c.quadraticCurveTo(p[0], p[1], m[0], m[1]) : c.moveTo(m[0], m[1]); }); c.closePath();
      }
      c.fill();
    }
    // 늘어진 덩굴·실: 가늘고 끝이 둥글어 고드름·가시와 구별됨
    for (let y = 0; y < room.h - 3; y++) for (let x = 0; x < room.w; x++) if (rag >= 0.5 && solid(x, y) && !solid(x, y + 1) && !solid(x, y + 3) && r() < (th.hang || th.under === 'roots' ? 0.2 : 0.08)) {
      const X = x * T + r() * T, Y = (y + 1) * T, l = 34 + r() * r() * 110, s = (r() - 0.5) * 22; S(c, wK.l2, 1.8, [[X, Y - 4], [X + s, Y + l * 0.5, X + s * 0.4, Y + l]]);
      if (th.under === 'roots') for (let q = 0.3; q < 1; q += 13 / l) { const d = Math.round(q * 9) % 2 ? 1 : -1; E(c, wK.l, X + s * q * (1.4 - q) + d * 4, Y + l * q, 4.4, 2, d * 0.6); } else E(c, wK.l, X + s * 0.4, Y + l, 2.6);
    }
    steps.unshift(() => inked(cv, c, BACK_RS, mix(wall, inkOf(th), 0.8)), () => { paintLayer(cv, BACK_RS, th, { z: 1.4, tex: 0.26, col: wall, rim: 0.3 }); done(cv); });
  }
  function support(c, K, th, x0, x1, y, r, room, grid) {
    const w = x1 - x0, m = (x0 + x1) / 2, k = th.plank; let gy = y + 24; while (gy < room.h * T && !'#='.includes(grid[Math.floor(gy / T)]?.[Math.floor(m / T)] || '#')) gy += T;
    let cy = y - 24; while (cy > 0 && !'#='.includes(grid[Math.floor(cy / T)]?.[Math.floor(m / T)] || '#')) cy -= T; cy += T;
    const len = Math.min(gy - y, 250), up = Math.min(y - cy, 230), full = gy - y <= 250;
    const fade = (a, b) => { const g = c.createLinearGradient(0, a, 0, b); g.addColorStop(0, hexA(K.b, 0.92)); g.addColorStop(0.3, hexA(K.b, 0.82)); g.addColorStop(1, full && b > a ? hexA(K.b, 0.22) : hexA(K.b, 0)); return g; }, gd = fade(y + 6, y + len);
    if (k === 'shelf' || k === 'toad' || k === 'lily') { const s = (r() - 0.5) * 40, q = k === 'lily' ? 0.05 : 0.11; F(c, gd, [[m - w * q * 1.3, y + 8], [m - w * q * 0.6 + s, y + len * 0.5, m - w * q * 1.2 + s * 0.7, y + len + 4], [m + w * q * 1.5 + s * 0.7, y + len + 4], [m + w * q * 0.6 + s, y + len * 0.5, m + w * q * 1.3, y + 8]]); if (k !== 'lily') { F(c, gd, [[m - w * q * 1.7, y + 34], [m, y + 26, m + w * q * 1.7, y + 34], [m, y + 46, m - w * q * 1.7, y + 34]]); } }
    else if (k === 'lintel') { const q = 15; F(c, gd, [[m - q - 7, y + 12], [m - q - 7, y + 20], [m - q, y + 24], [m - q + 1, y + len], [m + q - 1, y + len], [m + q, y + 24], [m + q + 7, y + 20], [m + q + 7, y + 12]]); for (const d of [-6, 2]) S(c, hexA(K.d, 0.7), 2, [[m + d, y + 28], [m + d, y + len * 0.6]]); }
    else if (k === 'rail' || k === 'char') { for (const d of [-1, 1]) S(c, gd, 8, [[m + d * (w / 2 - 14), y + 12], [m + d * (w / 2 - 18), y + len]]); const h = Math.min(len * 0.7, 66); S(c, gd, 4.5, [[m - w / 2 + 16, y + 14], [m + w / 2 - 18, y + h]]); S(c, gd, 4.5, [[m + w / 2 - 16, y + 14], [m - w / 2 + 18, y + h]]); }
    else if (k === 'bough' || k === 'birch') { const d = r() < 0.5 ? -1 : 1; F(c, gd, [[m - 8, y + 10], [m - 4, y + len * 0.4, m + d * 26 - 13, y + len], [m + d * 26 + 16, y + len], [m + 12, y + len * 0.4, m + 10, y + 10]]); S(c, gd, 7, [[m + 4, y + len * 0.42], [m + d * 16, y + 34, m + d * w * 0.36, y + 12]]); }
    else { const g = fade(y, y - up); for (const d of [-1, 1]) S(c, g, 2.6, [[m + d * (w / 2 - 12), y + 4], [m + d * (w / 2 - 18), y - up * 0.5, m + d * (w / 2 - 15), y - up]]); }
  }
  // 앞 실루엣: 작게 그려 크게 붙여서 초점이 나간 듯 흐림
  const frontCache = {};
  function frontSprites(key, th) {
    if (frontCache[key]) return frontCache[key]; const col = mix(inkOf(th), '#030305', 0.45), lit = mix(col, th.grade, 0.16), out = [];
    const make = (w, h, up, f) => { const Z = 0.3, cv = canvas(w * Z, h * Z), c = cv.getContext('2d'); c.scale(Z, Z); c.translate(w / 2, up ? 0 : h); f(c); out.push({ cv, w, h, up }); }, r = rng('front-' + key), m = th.motif;
    const leaf = (c, a, l, w, k) => { c.save(); c.rotate(a); F(c, k, [[0, 0], [w, -l * 0.5, 0, -l], [-w, -l * 0.5, 0, 0]]); c.restore(); };
    if (m === 'mushroom') { make(250, 130, false, c => { for (let i = -4; i <= 4; i++) leaf(c, i * 0.3 + (r() - 0.5) * 0.2, 78 + r() * 34, 15, i % 2 ? col : lit); }); make(230, 124, false, c => { const K = { b: col, d: col, l: lit, l2: lit, g: th.glow }; shroom(c, K, -30, 0, 70, 130, 8); shroom(c, K, 64, 0, 38, 72, -4); }); make(320, 150, true, c => {   // 늘어진 덩굴 커튼
        for (let i = 0; i < 15; i++) { const x = -140 + i * 20 + (r() - 0.5) * 12, l = (34 + r() * 88) * (1 - Math.abs(i - 7) / 15), s = (r() - 0.5) * 20; S(c, col, 3.4, [[x, -4], [x + s, l * 0.5, x + s * 0.5, l]]); for (let q = 4, k = 0; q < l; q += 7, k++) { const d = k % 2 ? 1 : -1, u = q / l; c.save(); c.translate(x + s * 2 * u * (1 - u) + s * 0.5 * u * u, q); c.rotate(d * 0.5 + (r() - 0.5) * 0.4); F(c, k % 3 ? col : lit, [[0, 0], [7 * d, 2, 9 * d, 15 - u * 5], [d, 9, 0, 0]]); c.restore(); } }
        F(c, col, [[-160, 0], [-90, 26, -40, 12], [10, 30, 60, 13], [110, 24, 160, 0]]); }); }
    else if (m === 'crystal') { make(220, 120, false, c => { const K = { b: col, l2: lit, d: col }; for (const [x, h, w, t] of [[-60, 60, 15, -18], [-18, 96, 19, -6], [28, 74, 16, 10], [66, 44, 13, 18]]) crystal(c, K, x, 0, h, w, t); }); make(260, 86, false, c => F(c, col, [[-126, 0], [-90, -56], [-40, -44], [4, -78], [52, -50], [98, -58], [126, 0]])); make(280, 100, true, c => F(c, col, [[-136, 0], [-80, 46, -56, 26], [-20, 96, 10, 40], [50, 70, 70, 30], [110, 40, 136, 0]])); }
    else { make(240, 110, false, c => { for (let i = -6; i <= 6; i++) leaf(c, i * 0.2 + (r() - 0.5) * 0.12, 70 + r() * 36, 6, i % 2 ? col : lit); }); make(270, 92, false, c => F(c, col, [[-130, 0], [-110, -46], [-60, -74], [-14, -50], [30, -84], [86, -60], [130, 0]])); make(300, 110, true, c => { F(c, col, [[-146, 0], [-90, 40, -50, 24], [0, 60, 40, 30], [90, 44, 146, 0]]); for (const x of [-60, 10, 70]) S(c, col, 4.4, [[x, 10], [x + 8, 60, x - 3, 78 + r() * 26]]); }); }
    return (frontCache[key] = out);
  }

  function floorsOf(room, grid) { const out = [], top = (x, y) => y > 0 && grid[y][x] === '#' && grid[y - 1][x] !== '#'; for (let y = 1; y < room.h; y++) for (let x = 0; x < room.w; x++) if (top(x, y)) { let e = x; while (e + 1 < room.w && top(e + 1, y)) e++; out.push([x * T, y * T - 20, (e - x + 1) * T, 26]); x = e; } return out; }
  const RECENT = [];   // 방금 지나온 방들의 풍경은 들고 있다가 되돌아갈 때 다시 씀
  function scene(room, grid, base, key, RS = 1) { const th = stageOf(room.id, base);   // 먼 그림만 바로 만들고 뒷벽과 표지물은 steps에 쌓아, 방이 밝아지는 동안 한 장면에 하나씩
    const old = RECENT.find(s => s.id === room.id && s.th === th && s.painted === !!paintOf(key, th) && s.w === room.w && s.RS === RS && !s.dead); if (old) { RECENT.splice(RECENT.indexOf(old), 1); RECENT.push(old); return old; }
    const r = rng('scene-' + room.id), ids = Object.keys(window.WORLD.rooms).filter(k => A.keyOf(k) === key), i = Math.max(0, ids.indexOf(room.id));   // 같은 지역 안에서 차례로 돌려 이웃끼리 겹치지 않게
    const first = i === 0, v = { hour: HOURS[i % HOURS.length], zoom: first ? 1 : 1.02 + ((i * 0.37) % 1) * 0.42, off: first ? 0 : (i * 0.618) % 1, up: 0.3 + ((i * 0.41) % 1) * 0.6, sun: 0.18 + ((i * 0.53) % 1) * 0.64, land: i, side: i % 2, stars: th === THEMES.frost || key === 'sky' && i % 2 === 1 };
    const px = Math.max(2, Math.ceil((40 - room.w) / 2) + 2), py = 2;
    const steps = [], sub = k => rng(k + '-' + room.id);
    const s = { RS, steps, step() { const f = steps.shift(); if (f) f(); return steps.length; }, id: room.id, w: room.w, th, key, v, painted: !!paintOf(key, th), refresh() { this.painted = true; this.far = backdrop(room, key, th, rng('scene-' + room.id), v, RS); }, far: backdrop(room, key, th, r, v, RS), mid: null, back: canvas(1, 1), px, py, RW: room.w * T, RH: room.h * T, fronts: [] }; steps.push(() => backLayer(room, grid, th, sub('back'), px, py, key, steps, cv => { s.back = cv; })); s.mid = midLayer(room, key, th, sub('mid'), v, RS, steps);
    // 앞 실루엣 자리: 바닥 쪽과 천장 쪽 (시차 좌표)
    // 겹치면 안 되는 붙박이들
    s.block = []; for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) if ('=~^vXqbdG'.includes(grid[y][x])) { let e = x; while (grid[y][e + 1] === grid[y][x]) e++; s.block.push([x * T, y * T - 4, (e - x + 1) * T, T]); x = e; }
    // 밟는 땅의 윗선도 가리지 않음 (어두운 덩어리가 걸치면 구덩이처럼 보임)
    s.block.push(...floorsOf(room, grid));
    // 방에 적힌 물건이면 이름을 몰라도 모두 비켜 감 (칸 좌표 x·y 또는 x0~x1)
    for (const k in room) if (Array.isArray(room[k]) && k !== 'grid') for (const o of room[k]) { if (!o || typeof o !== 'object') continue; const x0 = o.x0 ?? o.x, y0 = o.y0 ?? o.y; if (!(x0 >= 0 && x0 <= room.w && y0 >= 0 && y0 <= room.h)) continue; s.block.push([x0 * T - 14, y0 * T - 26, ((o.x1 ?? x0) - x0 + 1) * T + 28, ((o.y1 ?? y0) - y0 + 1) * T + 40]); }
    // 카메라가 지나는 동안 가장 오래 빈자리에 머무는 곳을 골라 세움 (발판이 많은 방에서는 흙 쪽으로 더 내려앉음)
    const F0 = frontSprites(key, th), W = VW + Math.max(0, s.RW - VW) * FRONT_F, cams = []; for (let i = 0; i < 9; i++) for (const y of new Set([0, Math.max(0, s.RH - VH)])) cams.push({ x: Math.max(0, s.RW - VW) * i / 8, y });
    const cand = []; for (let x = 20; x < W; x += 74) for (const dy of [4, 34, 62, 'low']) { const f = { x: x + r() * 50, s: F0[Math.floor(r() * F0.length)], f: r() < 0.5 ? -1 : 1, z: 0.95 + r() * 0.45, dy }; if (dy === 'low') f.dy = Math.max(4, f.s.h * f.z - 30); let on = 0, n = 0; for (const cam of cams) { const q = frontAlpha(s, f, cam, []); if (q) { n++; on += q.a; } } if (n && on / n > 0.2) cand.push([on / n * (f.s.h * f.z - f.dy), f]); }
    cand.sort((a, b) => b[0] - a[0]); for (const [, f] of cand) if (s.fronts.length < W / 330 && s.fronts.every(o => Math.abs(o.x - f.x) > (o.s.up === f.s.up ? 330 : 170))) s.fronts.push(f);
    RECENT.push(s); if (RECENT.length > 3) { const o = RECENT.shift(); o.dead = true; o.steps.length = 0; o.far.width = o.back.width = 0; for (const q of o.mid.set) q.cv.width = 0; }
    return s;
  }

  // ───────────── 매 프레임 ─────────────
  let cur = null;
  const enter = s => { cur = s; };
  const motes = (() => { const r = rng('motes'); return Array.from({ length: 54 }, () => ({ x: r(), y: r(), z: 0.25 + r() * 0.9, s: 1 + r() * 2, p: r() * 7 })); })();
  const AIR = { ember: [-26, 5, 'spark'], frost: [22, -10, 'snow'], dusk: [16, 22, 'leaf'], grove: [13, 12, 'leaf'], sky: [6, 38, 'seed'], royal: [-12, 4, 'spore'] };
  function drawAir(ctx, th, key, cam, time) {
    const [vy, vx, kind] = th.air || AIR[key] || [-9, 0, 'spore'], fall = kind === 'leaf'; ctx.save(); if (!fall) ctx.globalCompositeOperation = 'lighter'; const g = glowSprite(kind === 'spark' ? '#ffb070' : th.glow), leafA = mix(th.edge, th.hi, 0.4), leafB = mix(th.hi, th.dk, 0.3);
    for (let i = 0; i < (fall ? 24 : 42); i++) {
      const m = motes[i], x = (((m.x * (VW + 40) - cam.x * m.z * 0.5 + time * vx * m.z + Math.sin(time * 0.6 + m.p) * 14) % (VW + 40)) + VW + 40) % (VW + 40) - 20, y = (((m.y * (VH + 40) - cam.y * m.z * 0.5 + time * vy * m.z) % (VH + 40)) + VH + 40) % (VH + 40) - 20;
      if (fall) { ctx.globalAlpha = 0.25 + 0.35 * m.z; ctx.fillStyle = i % 3 ? leafA : leafB; ctx.beginPath(); ctx.ellipse(x, y, 3.6 * m.z + 1, (1.1 + Math.sin(time * 1.6 + m.p) * 0.9) * m.z + 0.5, Math.sin(time * 0.9 + m.p) * 1.2, 0, 7); ctx.fill(); continue; }
      const a = (kind === 'snow' ? 0.5 : 0.3 + 0.3 * Math.sin(time * 1.4 + m.p)) * Math.min(1, m.z), q = (m.s * m.z + 0.5) * (kind === 'snow' ? 1.9 : 2.8); if (a <= 0.02) continue; ctx.globalAlpha = a; ctx.drawImage(g, x - q, y - q, q * 2, q * 2);
    }
    ctx.restore();
  }
  function drawFog(ctx, col, x, y, w, h, a) { const f = tinted('fog', fog(), col), W = 1024; ctx.globalAlpha = a; let q = -(((x % W) + W) % W); for (; q < w; q += W) ctx.drawImage(f, q, y, W, h); ctx.globalAlpha = 1; }
  function drawFar(ctx, s, cam, time) {
    if (s.shown) s.step(); s.shown = true;   // 들어선 첫 장면은 먼 그림만으로 가볍게
    if (!s.painted && paintOf(s.key, s.th)) s.refresh(); const { th, key } = s, over = Math.max(0, s.RW - VW), overY = Math.max(0, s.RH - VH), ux = over ? cl(cam.x / over, 0, 1) : 0.5, uy = overY ? cl(cam.y / overY, 0, 1) : 0.5;
    const snap = q => Math.round(q * s.RS) / s.RS; ctx.drawImage(s.far, snap(-(s.far.lw - VW) * ux), snap(-(s.far.lh - VH) * uy), s.far.width / s.RS, s.far.height / s.RS);
    if (th.rays) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const b = tinted('beam', beam(), th.glow); for (let i = 0; i < 3; i++) { const x = ((i * 430 + 90 + s.v.sun * 400 - cam.x * (0.13 + i * 0.05)) % (VW + 520) + VW + 520) % (VW + 520) - 330; ctx.globalAlpha = (th.rayA || 0.26) * (0.6 + 0.4 * Math.sin(time * 0.4 + i * 1.7)); ctx.drawImage(b, x, -10, 520, 520 + i * 20); } ctx.restore(); }
    const fogC = mix(th.edge, th.sky[0], 0.45), fa = s.v.hour[4]; drawFog(ctx, fogC, cam.x * 0.24 + time * 5, VH - 330 - 60 * (1 - uy), VW, 250, 0.2 * fa);
    const mx = snap(-(s.mid.W - VW) * ux), my = snap(-(s.mid.H - VH) * uy); for (const q of s.mid.set) if (q.x + mx < VW && q.x + mx + q.w > 0 && q.y + my < VH && q.y + my + q.h > 0) { ctx.globalAlpha = q.a; ctx.drawImage(q.cv, q.x + mx, q.y + my, q.w, q.h); } ctx.globalAlpha = 1;
    drawFog(ctx, fogC, cam.x * 0.6 - time * 9 + 300, VH - 210, VW, 220, 0.24 * fa);
    drawAir(ctx, th, key, cam, time);
  }
  // 땅보다 뒤, 방과 함께 움직이는 층 (ctx는 이미 방 좌표)
  function drawBack(ctx, art, cam) {
    const s = art.scene; if (!s) return; const Z = BACK_RS, sx = Math.max(0, cam.x + s.px * T - 12), sy = Math.max(0, cam.y + s.py * T - 12), sw = Math.min(s.back.width / Z - sx, VW + 24), sh = Math.min(s.back.height / Z - sy, VH + 24);
    if (sw > 0 && sh > 0) ctx.drawImage(s.back, sx * Z, sy * Z, sw * Z, sh * Z, sx - s.px * T, sy - s.py * T, sw, sh);
  }
  // 땅 그림: 화면에 걸친 조각만
  function drawGround(ctx, art, cam) { for (const k of art.chunks) if (k.x < cam.x + VW + 14 && k.y < cam.y + VH + 14 && k.x + k.w > cam.x - 14 && k.y + k.h > cam.y - 14) ctx.drawImage(k.cv, k.x, k.y, k.w, k.h); }
  // 앞쪽 안개와 실루엣. busy: 가리면 안 되는 것들 [x, y, w, h] (방 좌표). 가까워지면 옅어져 닿기 전에 사라짐
  function frontAlpha(s, f, cam, busy) {
    const w = f.s.w * f.z, h = f.s.h * f.z, x = f.x - cam.x * FRONT_F - w / 2, y = f.s.up ? -f.dy : VH - h + f.dy; if (x > VW || x + w < 0) return null;
    let d = 90; const X = x + cam.x, Y = y + cam.y; for (const L of [s.block, busy]) for (const b of L) { const dx = Math.max(0, b[0] - X - w, X - b[0] - b[2]), dy = Math.max(0, b[1] - Y - h, Y - b[1] - b[3]); if (dx < 90 && dy < 90) d = Math.min(d, Math.max(dx, dy)); }
    return { x, y, w, h, a: cl((d - 8) / 44, 0, 1) * 0.94 };
  }
  function drawFront(ctx, art, cam, time, busy) {
    const s = art.scene; if (!s) return; const fogC = mix(s.th.edge, s.th.sky[0], 0.3), low = s.RH - cam.y;   // 바닥에 깔리는 안개는 땅에만
    if (low < VH + 60) drawFog(ctx, fogC, cam.x * 1.15 + time * 14, low - 74, VW, 96, 0.13 * s.v.hour[4]);
    for (const f of s.fronts) { const q = frontAlpha(s, f, cam, busy); if (!q || q.a < 0.02) continue; ctx.save(); ctx.globalAlpha = q.a; ctx.translate(q.x + q.w / 2 + Math.sin(time * 0.7 + f.x) * 2, q.y); ctx.scale(f.f, 1); ctx.drawImage(f.s.cv, -q.w / 2, 0, q.w, q.h); ctx.restore(); }
  }

  // ───────────── 캐릭터를 풍경에 녹이기 ─────────────
  // 따로 그려 둔 캐릭터 한 장에: 붓자국 → 지역의 하늘빛(위)·그늘빛(아래). 테두리 빛은 모양마다 외곽선과 함께 그림(game.js의 outline, art.js의 lump)
  const washes = new Map();
  function wash(th, k) {
    const id = th.sky[1] + th.edge + k; let w = washes.get(id); if (w) return w;
    w = canvas(4, 128); const c = w.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 128), amb = mix(th.sky[1], th.grade || th.dk, 0.4); g.addColorStop(0, hexA(th.edge, 0.2 * k)); g.addColorStop(0.36, hexA(mix(th.edge, amb, 0.5), 0.08 * k)); g.addColorStop(0.62, hexA(amb, 0.2 * k)); g.addColorStop(1, hexA(amb, 0.5 * k)); c.fillStyle = g; c.fillRect(0, 0, 4, 128); washes.set(id, w); return w;
  }
  function unify(cv, g, th, scale, size, o = {}) {   // cv: 픽셀 크기의 정사각 그림, g: 그 문맥. scale: 논리 1칸 = 픽셀 수
    const n = cv.width, m = cv.height; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
    const d = dabs(), z = scale * 0.46; g.globalAlpha = o.dab ?? 0.95; for (let y = 0; y < m; y += 512 * z) for (let x = 0; x < n; x += 512 * z) { const w = Math.min(512 * z, n - x), h = Math.min(512 * z, m - y); g.drawImage(d, 0, 0, w / z, h / z, x, y, w, h); } g.globalAlpha = 1;
    const k = o.wash ?? 0.85, h = (o.span || Math.min(size, 78) * 0.42) * scale; if (k > 0) { const w = wash(th, k); const y0 = m / 2 - h + (o.dy || 0) * scale, y1 = y0 + h * 2, W = w.width, H = w.height;
      g.drawImage(w, 0, y0, n, h * 2); if (y0 > 0) g.drawImage(w, 0, 0, W, 1, 0, 0, n, y0); if (y1 < m) g.drawImage(w, 0, H - 1, W, 1, 0, y1, n, m - y1); }   // 키 큰 그림에서 빛이 뚝 끊기지 않게 위아래 끝색을 이어 바름
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // 방에 바로 그리는 판(뒤집는 벽·부서지는 발판…)에 붓자국만 얹음
  function daub(ctx, x, y, w, h, a = 0.8) { const d = dabs(), z = 0.62; ctx.save(); ctx.globalAlpha *= a; const X = ((x % 200) + 200) % 200, Y = ((y % 100) + 100) % 100; for (let q = 0; q < h; q += 200) ctx.drawImage(d, X / z, Y / z, Math.min(w, 110) / z, Math.min(h - q, 200) / z, x, y + q, Math.min(w, 110), Math.min(h - q, 200)); ctx.restore(); }
  const rimOf = th => th.rim || (th.rim = mix(th.edge, '#ffffff', 0.3));
  const lineCache = new Map();
  function lineCol(base, ink) {   // 외곽선: 새까만 색 대신 그 면의 색을 어둡게 눌러 지역 먹빛과 섞음
    if (base[0] !== '#' || base.length !== 7) return ink; const k = base + ink; let v = lineCache.get(k); if (!v) { if (lineCache.size > 900) lineCache.clear(); lineCache.set(k, v = mix(mix(base, '#0a0414', 0.72), ink, 0.45)); } return v;
  }
  // 붓자국을 넓게 깔기 (지금 잘라낸 영역 안에)
  function brushFill(ctx, x, y, w, h, a = 1, z = 0.9) { const d = dabs(), q = 512 * z; ctx.save(); ctx.globalAlpha *= a; for (let j = y; j < y + h; j += q) for (let i = x; i < x + w; i += q) { const W = Math.min(q, x + w - i), H = Math.min(q, y + h - j); ctx.drawImage(d, 0, 0, W / z, H / z, i, j, W, H); } ctx.restore(); }
  // 창: 물감이 번진 어두운 종이에 네 귀퉁이만 덩굴이 감김. 크기마다 한 번만 그려 둠
  const panels = new Map();
  function panelArt(w, h, RS) {
    const id = [Math.round(w), Math.round(h), RS, !!A.terrain()].join(); let cv = panels.get(id); if (cv) return cv; if (panels.size > 7) { for (const k of panels.values()) k.width = 0; panels.clear(); }
    const P = 12; cv = canvas((w + P * 2) * RS, (h + P * 2) * RS); const c = cv.getContext('2d'), r = rng('panel' + Math.round(w)); c.scale(RS, RS); c.translate(P, P);
    const edge = o => { c.beginPath(); const n = (a, b) => (r() - 0.5) * 2.2, q = [[14, o], [w - 14, o], [w - o, 14], [w - o, h - 14], [w - 14, h - o], [14, h - o], [o, h - 14], [o, 14]]; q.forEach(([x, y], i) => { if (!i) { c.moveTo(x, y); return; } const [a, b] = q[i - 1], L = Math.hypot(x - a, y - b); if (i % 2) { const m = Math.max(1, Math.round(L / 46)); for (let k = 1; k <= m; k++) { const u = (k - 0.5) / m, v = k / m; c.quadraticCurveTo(a + (x - a) * u + n(), b + (y - b) * u + n(), a + (x - a) * v, b + (y - b) * v); } } else c.quadraticCurveTo(i === 2 ? w - o : i === 4 ? w - o : i === 6 ? o : o, i === 2 ? o : i === 4 ? h - o : i === 6 ? h - o : o, x, y); }); c.quadraticCurveTo(o, o, 14, o); c.closePath(); };
    edge(0); c.save(); c.clip(); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(18,35,36,0.96)'); g.addColorStop(1, 'rgba(6,14,16,0.96)'); c.fillStyle = g; c.fillRect(-2, -2, w + 4, h + 4);
    if (A.terrain()) { c.globalAlpha = 0.2; const t = rock('#1d3a38', '#5b8a7a'); for (let y = 0; y < h; y += 576) for (let x = 0; x < w; x += 1024) c.drawImage(t, x, y); c.globalAlpha = 1; } brushFill(c, 0, 0, w, h, 0.16, 1.7);
    const v = c.createRadialGradient(w / 2, h * 0.44, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.62); v.addColorStop(0, 'rgba(3,9,11,0.34)'); v.addColorStop(0.7, 'rgba(3,9,11,0.1)'); v.addColorStop(1, 'rgba(3,9,11,0.5)'); c.fillStyle = v; c.fillRect(0, 0, w, h); c.restore();
    c.lineJoin = 'round'; edge(0); c.strokeStyle = '#0a1614'; c.lineWidth = 3; c.stroke(); edge(1.4); c.strokeStyle = 'rgba(143,214,176,0.34)'; c.lineWidth = 1.2; c.stroke(); edge(7); c.strokeStyle = 'rgba(236,228,204,0.14)'; c.lineWidth = 1; c.stroke();
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {   // 귀퉁이 덩굴
      c.save(); c.translate(x, y); c.scale(sx, sy); for (const [a, b, l] of [[1, 0, 58], [0, 1, 46]]) { const Q = u => { const o = Math.sin(u * 7) * 2.4 + 1.6; return a ? [3 + l * u, o] : [o, 3 + l * u]; }; c.beginPath(); for (let u = 0; u <= 1; u += 0.05) c.lineTo(...Q(u)); c.strokeStyle = '#0a1614'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#5b8a6a'; c.lineWidth = 1.9; c.stroke();
        for (let u = 0.16, i = 0; u < 1.05; u += 0.17, i++) { const [px, py] = Q(Math.min(1, u)), d = i % 2 ? 1 : -1, an = (a ? 0 : Math.PI / 2) + d * 0.85, z = 9 - u * 3.4; c.save(); c.translate(px, py); c.rotate(an); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(z * 0.5, -z * 0.42, z, 0); c.quadraticCurveTo(z * 0.5, z * 0.42, 0, 0); c.fillStyle = i % 3 ? '#79a86a' : '#5b8a6a'; c.fill(); c.strokeStyle = '#0a1614'; c.lineWidth = 0.9; c.stroke(); c.restore(); } }
      E(c, '#0a1614', 4, 4, 4.4); E(c, '#8fe0c0', 4, 4, 2.9); E(c, 'rgba(255,255,255,0.7)', 3.2, 3.2, 0.9); c.restore();
    }
    panels.set(id, cv); return cv;
  }
  Object.assign(A, { brushFill, panelArt, scene, enter, drawFar, drawBack, drawGround, drawFront, frontAlpha, floorsOf, unify, daub, rimOf, lineCol, inkOf, glowSprite, tinted, dabs, paintLayer, LAND, KIT, palette, HOURS, scenery: () => cur });
})();
