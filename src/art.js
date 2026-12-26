// 포자의 숲 — 아트 레이어
// 스타일: 겹겹의 실루엣 배경 + 둥근 지형 + 빛나는 포자/버섯/수정 조명 ("그림책 실루엣")
// 방마다 정적 지형·배경을 한 번만 오프스크린 캔버스에 그려 두고 매 프레임 잘라 붙인다.
(function () {
  'use strict';
  const T = window.WORLD.T;

  // ───────────── 테마 ─────────────
  const THEMES = {
    forest: { sky: ['#2b4148', '#0e171b'], far: '#1d2f35', mid: '#14232a', tile: '#34524f', hi: '#5b8a7a', dk: '#1d302f', edge: '#8fd6b0', glow: '#c8ffd9', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'shelf', dark: 0.31, rays: 'rgba(210,255,225,0.06)', fog: 'rgba(143,214,176,0.10)', grade: '#3f7a6a' },
    fungus: { sky: ['#2a2140', '#0e0b17'], far: '#211a33', mid: '#181226', tile: '#4a3a63', hi: '#7a62a0', dk: '#271e38', edge: '#c49be0', glow: '#f0c8ff', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'shelf', dark: 0.31, rays: null, fog: 'rgba(196,155,224,0.10)', grade: '#5a3a7a', hang: true },
    dusk: { sky: ['#4a2d26', '#140c0b'], far: '#33201c', mid: '#231512', tile: '#5e4038', hi: '#9a6a52', dk: '#33221d', edge: '#e0a77a', glow: '#ffd6a8', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'lintel', dark: 0.25, rays: 'rgba(255,210,170,0.07)', fog: 'rgba(224,167,122,0.10)', grade: '#8a4a30' },
    stone: { sky: ['#222c35', '#0a0e12'], far: '#1a232b', mid: '#121a21', tile: '#3e4e5a', hi: '#6a8290', dk: '#222c34', edge: '#a6c3c9', glow: '#d8f4ff', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'bound', dark: 0.32, rays: 'rgba(200,230,255,0.04)', fog: 'rgba(166,195,201,0.08)', grade: '#3a5a6a', paintDim: 0.12, lift: 0.14 },
    grove: { sky: ['#1b3a28', '#08130d'], far: '#16301f', mid: '#0f2316', tile: '#2f5a3f', hi: '#5c9a63', dk: '#183220', edge: '#9be08a', glow: '#e4ffb0', motif: 'mushroom', deco: 'fern', under: 'roots', plank: 'bough', dark: 0.3, rays: 'rgba(220,255,180,0.07)', fog: 'rgba(155,224,138,0.10)', grade: '#3f7a3a' },
    royal: { sky: ['#3a1622', '#12060a'], far: '#2a0f19', mid: '#1d0a11', tile: '#5e2a3a', hi: '#9a4a5e', dk: '#331520', edge: '#ff9a8a', glow: '#ffc8c0', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'toad', dark: 0.27, rays: 'rgba(255,190,190,0.05)', fog: 'rgba(255,138,122,0.09)', grade: '#7a2a3a' },
    mine: { sky: ['#1e2236', '#080912'], far: '#181b2c', mid: '#10121f', tile: '#5a5676', hi: '#8a84b0', dk: '#2e2b48', edge: '#8fd0ff', glow: '#bfe8ff', motif: 'crystal', deco: 'crystal', under: 'drips', plank: 'rail', dark: 0.26, rays: null, fog: 'rgba(143,208,255,0.07)', grade: '#3a3a7a', hang: false, paintDim: 0.04, lift: 0.34 },
    crystal: { sky: ['#14284a', '#050b16'], far: '#11213d', mid: '#0b172b', tile: '#2f4a72', hi: '#5a80b0', dk: '#18263f', edge: '#a5f0ff', glow: '#e0fbff', motif: 'crystal', deco: 'crystal', under: 'drips', plank: 'rail', dark: 0.35, rays: 'rgba(180,240,255,0.05)', fog: 'rgba(165,240,255,0.10)', grade: '#2a5a8a' },
    // 바람 고원: 새벽 하늘빛, 구름이 걸린 바위 첨탑
    sky: { sky: ['#7f9fc0', '#22304a'], far: '#5a7696', mid: '#3d5470', tile: '#5f7088', hi: '#a6b8cc', dk: '#36435a', edge: '#eef5ff', glow: '#fff1cf', motif: 'cloud', deco: 'grass', under: 'roots', plank: 'bound', hang: false, dark: 0.12, rays: 'rgba(255,244,214,0.10)', fog: 'rgba(225,238,255,0.14)', grade: '#7a92b4' },
    fen: { sky: ['#183a3a', '#061312'], far: '#143130', mid: '#0d2423', tile: '#2c4a40', hi: '#5e8f72', dk: '#16291f', edge: '#a8e6b0', glow: '#f4ffb8', motif: 'mushroom', deco: 'fern', under: 'roots', plank: 'lily', hang: true, dark: 0.22, rays: null, fog: 'rgba(168,230,176,0.12)', grade: '#2f6a5a' },
    // 잿불 심층: 그을린 뿌리와 가마 굴뚝, 땅속에서 새어 나오는 불빛
    ember: { sky: ['#3a201a', '#0d0706'], far: '#2a1814', mid: '#1b0f0d', tile: '#4c3d3a', hi: '#8a665a', dk: '#291e1d', edge: '#ffab6e', glow: '#ffd09a', motif: 'mushroom', deco: 'grass', under: 'roots', plank: 'char', dark: 0.24, rays: null, fog: 'rgba(255,150,90,0.09)', grade: '#8a3a20', lift: 0.12 },
    // 서리별 정원: 얼어붙은 밤, 별빛과 눈
    frost: { sky: ['#262b52', '#080a18'], far: '#1e2344', mid: '#141834', tile: '#505a86', hi: '#98a6d8', dk: '#272d50', edge: '#d6e0ff', glow: '#f2f4ff', motif: 'mushroom', deco: 'crystal', under: 'drips', plank: 'birch', dark: 0.24, rays: 'rgba(214,224,255,0.06)', fog: 'rgba(200,214,255,0.12)', grade: '#4a56a0', lift: 0.1 },
    // 메아리 뿌리굴: 바랜 금빛 뼈버섯 굴. 그림은 돌 굴뚝 것을 물들여 씀 (paint: 그림, tint: 색)
    echo: { sky: ['#4a3a2c', '#120c0a'], far: '#33271f', mid: '#211813', tile: '#64513f', hi: '#a98a5e', dk: '#35291f', edge: '#ecd08a', glow: '#fff0bc', motif: 'mushroom', deco: 'fern', under: 'roots', plank: 'shelf', hang: true, dark: 0.3, rays: 'rgba(255,232,170,0.05)', fog: 'rgba(236,208,138,0.10)', grade: '#8a6a3a', paint: 'stone', tint: '#b8935e', paintDim: 0.08, lift: 0.26 },
    // 달 없는 둥지: 빛이 닿지 않는 보랏빛 밤
    nest: { sky: ['#2c2352', '#07050f'], far: '#211a40', mid: '#15102b', tile: '#473b72', hi: '#8f7cc8', dk: '#231c3e', edge: '#c9b4ff', glow: '#efe6ff', motif: 'crystal', deco: 'fern', under: 'roots', plank: 'birch', dark: 0.33, rays: null, fog: 'rgba(201,180,255,0.10)', grade: '#4a3a90', paint: 'frost', tint: '#6a4cc0' },
  };
  const ROOM_THEME = {
    start: 'forest', hall: 'forest', cave: 'fungus', shrine: 'fungus', chasm: 'dusk', belfry: 'dusk', sky1: 'sky', sky2: 'sky', sky3: 'sky', sky4: 'sky', shaft: 'stone',
    grotto: 'grove', sanctum: 'royal', throne: 'royal', mine1: 'mine', mine2: 'mine', mine3: 'crystal', mine4: 'mine',
    fen1: 'fen', fen2: 'fen', fen3: 'fen', fen4: 'fen',
    ember1: 'ember', ember2: 'ember', ember3: 'ember', ember4: 'ember', ember5: 'ember', ember6: 'ember', ember7: 'ember', ember8: 'ember', frost1: 'frost', frost2: 'frost', frost3: 'frost', frost4: 'frost', frost5: 'frost', frost6: 'frost', frost7: 'frost', frost8: 'frost', ember9: 'ember', ember10: 'ember', ember11: 'ember', ember12: 'ember', frost9: 'frost', frost10: 'frost', frost11: 'frost', frost12: 'frost', vault: 'forest',
  };
  Object.assign(THEMES, window.WORLD.themes);   // 다른 방 파일이 가져온 지역 색 (WORLD.themes)
  // 방의 지역 이름: 방에 직접 적은 theme이 먼저. 모르는 이름이면 이끼 숲
  const keyOf = id => { const k = (window.WORLD.rooms[id] || {}).theme || ROOM_THEME[id] || id; return THEMES[k] ? k : 'forest'; }, themeOf = id => THEMES[keyOf(id)];
  for (const id in window.WORLD.rooms) if (window.WORLD.rooms[id].theme) ROOM_THEME[id] = window.WORLD.rooms[id].theme;   // 이어지는 방(world-a·b)은 방에 적힌 테마로

  // ───────────── 도우미 ─────────────
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return function () {
      h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }
  function mix(a, b, t) {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const c = k => Math.round((A >> k & 255) * (1 - t) + (B >> k & 255) * t);
    return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
  }

  // ───────────── 배경 실루엣 ─────────────
  function silMushroom(c, x, base, h, w, color, glow, r) {
    c.fillStyle = color;
    const sw = w * 0.16, lean = (r() - 0.5) * w * 0.3;
    c.beginPath();
    c.moveTo(x - sw, base); c.quadraticCurveTo(x - sw * 0.6 + lean * 0.5, base - h * 0.5, x - sw * 0.5 + lean, base - h);
    c.lineTo(x + sw * 0.5 + lean, base - h); c.quadraticCurveTo(x + sw * 0.6 + lean * 0.5, base - h * 0.5, x + sw, base);
    c.fill();
    const cx = x + lean, cy = base - h;
    c.beginPath();
    c.moveTo(cx - w / 2, cy + h * 0.06);
    c.bezierCurveTo(cx - w / 2, cy - h * 0.32, cx + w / 2, cy - h * 0.32, cx + w / 2, cy + h * 0.06);
    c.quadraticCurveTo(cx, cy - h * 0.02, cx - w / 2, cy + h * 0.06);
    c.fill();
    if (glow) {
      c.fillStyle = glow;
      const n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { c.beginPath(); c.arc(cx + (r() - 0.5) * w * 0.7, cy - h * (0.05 + r() * 0.16), 1.5 + r() * w * 0.035, 0, 7); c.fill(); }
    }
  }
  function silPillar(c, x, base, h, w, color, r) {
    c.fillStyle = color; c.beginPath(); c.moveTo(x - w / 2, base);
    const steps = 6;
    for (let i = 1; i <= steps; i++) c.lineTo(x - w / 2 * (1 - i / steps * 0.35) + (r() - 0.5) * w * 0.25, base - h * i / steps);
    c.lineTo(x + (r() - 0.5) * w * 0.2, base - h - w * 0.2);
    for (let i = steps; i >= 1; i--) c.lineTo(x + w / 2 * (1 - i / steps * 0.35) + (r() - 0.5) * w * 0.25, base - h * i / steps);
    c.lineTo(x + w / 2, base); c.fill();
  }
  function silCrystal(c, x, base, h, w, color, glow, r) {
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const hh = h * (0.5 + r() * 0.5), ww = w * (0.3 + r() * 0.3), ox = (r() - 0.5) * w, tilt = (r() - 0.5) * ww;
      c.fillStyle = color;
      c.beginPath(); c.moveTo(x + ox - ww / 2, base); c.lineTo(x + ox - ww / 2 + tilt * 0.3, base - hh * 0.85); c.lineTo(x + ox + tilt, base - hh); c.lineTo(x + ox + ww / 2 + tilt * 0.3, base - hh * 0.85); c.lineTo(x + ox + ww / 2, base); c.fill();
      if (glow) { c.fillStyle = glow; c.beginPath(); c.moveTo(x + ox + tilt, base - hh); c.lineTo(x + ox + ww * 0.15 + tilt * 0.5, base - hh * 0.5); c.lineTo(x + ox + tilt * 0.6, base - hh * 0.45); c.fill(); }
    }
  }
  // 구름이 허리에 걸린 바위 첨탑
  function silCloud(c, x, base, h, w, color, cloud, r) {
    silPillar(c, x, base, h * 1.15, w * 0.45, color, r);
    c.fillStyle = cloud;
    const cy = base - h * (0.35 + r() * 0.45), n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse(x + (i - n / 2) * w * 0.28 + (r() - 0.5) * 20, cy + (r() - 0.5) * 18, w * (0.22 + r() * 0.18), 14 + r() * 16, 0, 0, 7); c.fill(); }
  }
  function hangRoots(c, w, color, r, count, maxLen) {
    c.strokeStyle = color; c.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = r() * w, len = maxLen * (0.3 + r() * 0.7);
      c.lineWidth = 1 + r() * 3;
      c.beginPath(); c.moveTo(x, -4); c.bezierCurveTo(x + (r() - 0.5) * 30, len * 0.4, x + (r() - 0.5) * 30, len * 0.7, x + (r() - 0.5) * 16, len); c.stroke();
    }
  }
  // ───────────── 그린 배경 (assets/bg/<테마>.jpg) ─────────────
  // 먼 풍경은 손그림 한 장, 가까운 실루엣·안개·포자는 코드로 — 그림이 없으면 코드 배경만으로 그린다.
  const PAINT_H = 648, painted = {}, loading = {};
  let lastPainted = false;
  let keyartImg = null;
  // 곧 볼 그림(이 방과 이웃 방)을 뒤에서 미리 풀어 둠: jpg를 방에 들어서는 순간 풀면 그 장면이 멈칫함
  const warm = keys => { for (const key of new Set(keys)) { const p = painted[key]; if (p && p.im.decode) p.im.decode().catch(() => {}); } };
  function loadPainted(key) {
    const th = THEMES[key];     if (painted[key] || loading[key]) return; const im = loading[key] = new Image();
    im.onload = () => { painted[key] = { width: Math.round(PAINT_H * im.width / im.height) * 2, im }; delete loading[key]; };   // 폭은 648 높이로 잰 논리 크기 (뒤집은 짝까지)
    im.onerror = () => { delete loading[key]; if (!th.paint || im.triedPaint) return; const b = loading[key] = new Image(); b.triedPaint = true; b.onload = () => { painted[key] = { width: Math.round(PAINT_H * b.width / b.height) * 2, im: b }; delete loading[key]; }; b.src = `assets/bg/${th.paint}.jpg`; };
    im.src = `assets/bg/${key}.jpg`;
  }
  // 그림 한 장과 뒤집은 짝을 나란히: 이음매 없는 띠. w는 두 장을 합친 폭. 화면(W) 밖이면 건너뜀
  function strip(c, art, x, y, w, h, W = 1e9) {
    const q = w / 2; if (x < W && x + q > 0) c.drawImage(art.im, x, y, q, h); if (x + q < W && x + w > 0) { c.save(); c.translate(x + w, y); c.scale(-1, 1); c.drawImage(art.im, 0, 0, q, h); c.restore(); }
  }
  function loadKeyart() { const im = new Image(); im.onload = () => { keyartImg = im; }; im.src = 'assets/keyart.jpg'; }
  if (typeof document !== 'undefined') { loadPainted('forest'); loadPainted(keyOf('start')); loadKeyart(); window.addEventListener('load', () => { for (const k in THEMES) loadPainted(k); }); }
  const bgCache = {};
  const LAYER_W = 1400, LAYER_H = 700;
  function background(themeKey) {
    if (bgCache[themeKey]) return bgCache[themeKey];
    const th = THEMES[themeKey], r = rng('bg-' + themeKey);
    const layers = [];
    for (const [depth, color, count, scale] of [[0, th.far, 9, 1.25], [1, th.mid, 7, 0.95]]) {
      const cv = canvas(LAYER_W, LAYER_H), c = cv.getContext('2d');
      const glow = depth === 0 ? hexA(th.glow, 0.18) : hexA(th.glow, 0.3);
      for (let i = 0; i < count; i++) {
        const x = (i + r() * 0.8) / count * LAYER_W, h = (200 + r() * 260) * scale, w = (90 + r() * 120) * scale;
        for (const dx of [0, -LAYER_W, LAYER_W]) {
          const rr = rng(`${themeKey}-${depth}-${i}`);
          if (th.motif === 'mushroom') silMushroom(c, x + dx, LAYER_H, h, w * 1.3, color, glow, rr);
          else if (th.motif === 'pillar') silPillar(c, x + dx, LAYER_H, h * 1.1, w * 0.7, color, rr);
          else if (th.motif === 'cloud') silCloud(c, x + dx, LAYER_H, h, w, color, mix(color, th.edge, depth ? 0.35 : 0.22), rr);
          else silCrystal(c, x + dx, LAYER_H, h, w, color, glow, rr);
        }
      }
      if (th.hang ?? th.motif !== 'mushroom') hangRoots(c, LAYER_W, color, r, depth ? 26 : 18, depth ? 160 : 110);
      // 아래쪽 땅 띠
      c.fillStyle = color; c.fillRect(0, LAYER_H - 40, LAYER_W, 40);
      layers.push(cv);
    }
    return (bgCache[themeKey] = { th, layers, motes: Array.from({ length: 60 }, () => ({ x: r(), y: r(), z: 0.2 + r() * 0.8, s: 1 + r() * 2.2, p: r() * 7 })) });
  }

  function drawBackground(ctx, themeKey, cam, time, VW, VH) {
    const sc = window.ART.scenery && window.ART.scenery(); if (sc && sc.id === themeKey) { lastPainted = sc.painted; window.ART.drawFar(ctx, sc, cam, time); return; }   // 방 풍경은 scenery.js가 미리 구워 둠
    themeKey = keyOf(themeKey); const bg = background(ROOM_THEME[themeKey] || themeKey);
    const th = bg.th;
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // 하늘 빛 번짐
    const halo = ctx.createRadialGradient(VW * 0.7, VH * 0.15, 10, VW * 0.7, VH * 0.15, VW * 0.6);
    halo.addColorStop(0, hexA(th.glow, 0.12)); halo.addColorStop(1, hexA(th.glow, 0));
    ctx.fillStyle = halo; ctx.fillRect(0, 0, VW, VH);
    // 빛줄기
    if (th.rays) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 330 + 120 - cam.x * 0.15) % (VW + 400) + VW + 400) % (VW + 400) - 200;
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 0.4 + i * 1.7);
        ctx.fillStyle = th.rays;
        ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 70, -10); ctx.lineTo(x + 260, VH); ctx.lineTo(x + 120, VH); ctx.fill();
      }
      ctx.restore();
    }
    // 손그림 먼 풍경
    const art = painted[ROOM_THEME[themeKey] || themeKey] || painted[th.paint];
    if (art) {
      const W = art.width, ox = -(((cam.x * 0.12) % W) + W) % W;
      const oy = Math.max(VH - PAINT_H, -Math.min(PAINT_H - VH, cam.y * 0.06));
      strip(ctx, art, ox, oy, W, PAINT_H, VW); if (ox + W < VW) strip(ctx, art, ox + W, oy, W, PAINT_H, VW);
      // 대기 원근: 먼 그림은 하늘색으로 살짝 눌러 앞쪽 지형이 또렷하게, 아래로 갈수록 더 어둡게
      if (th.lift) { ctx.save(); ctx.globalCompositeOperation = 'color-dodge'; ctx.globalAlpha = th.lift; ctx.fillStyle = '#9fa8c8'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
      ctx.fillStyle = hexA(th.sky[1], th.paintDim ?? 0.22); ctx.fillRect(0, 0, VW, VH);
      const low = ctx.createLinearGradient(0, VH * 0.35, 0, VH);
      low.addColorStop(0, hexA(th.sky[1], 0)); low.addColorStop(1, hexA(th.sky[1], 0.6));
      ctx.fillStyle = low; ctx.fillRect(0, 0, VW, VH);
    }
    lastPainted = !!art;
    // 시차 레이어 (그림이 있으면 가까운 실루엣 1장만)
    if (!art) bg.layers.forEach((layer, i) => {
      const f = i === 0 ? 0.18 : 0.38;
      const ox = -(((cam.x * f) % LAYER_W) + LAYER_W) % LAYER_W;
      const oy = VH - LAYER_H + 120 - Math.min(160, cam.y * f * 0.25) + (i === 0 ? -30 : 40);
      ctx.drawImage(layer, ox, oy); ctx.drawImage(layer, ox + LAYER_W, oy);
      // 레이어 사이 안개
      const fg = ctx.createLinearGradient(0, VH * 0.45, 0, VH);
      fg.addColorStop(0, hexA(th.sky[1], 0)); fg.addColorStop(1, th.fog);
      ctx.fillStyle = fg; ctx.fillRect(0, 0, VW, VH);
    });
    // 떠다니는 포자
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const m of bg.motes) {
      const x = ((m.x * VW - cam.x * m.z * 0.5 + Math.sin(time * 0.6 + m.p) * 12) % VW + VW) % VW;
      const y = ((m.y * VH - cam.y * m.z * 0.5 - time * 9 * m.z) % VH + VH) % VH;
      const a = 0.25 + 0.3 * Math.sin(time * 1.4 + m.p);
      ctx.fillStyle = hexA(th.glow, Math.max(0, a) * m.z);
      ctx.beginPath(); ctx.arc(x, y, m.s * m.z + 0.5, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ───────────── 지형 (방마다 한 번 그림) ─────────────
  // 충돌은 24px 타일 그대로 두고, 그림만 유기적으로: 타일 덩어리의 윤곽선을 따라 구불구불한 외곽을 만들고
  // 배경과 같은 붓결의 흙·바위·뿌리 질감(assets/terrain.jpg)을 지역색으로 물들여 채운다.
  const STATIC_SOLID = '#';
  let terrainImg = null;
  if (typeof document !== 'undefined') { const im = new Image(); im.onload = () => { terrainImg = im; }; im.src = 'assets/terrain.jpg'; }
  const wob = (x, y) => Math.sin(x * 0.061 + y * 0.043) * 0.5 + Math.sin(x * 0.137 - y * 0.119 + 1.7) * 0.32 + Math.sin(x * 0.29 + y * 0.23 + 4.1) * 0.18;
  // 타일 경계를 이어 닫힌 고리들로 (진행 방향의 오른쪽이 땅)
  function traceLoops(isSolid, x0, y0, x1, y1) {
    const next = new Map(), key = (x, y) => x + ',' + y;
    const add = (ax, ay, bx, by) => { const k = key(ax, ay); if (!next.has(k)) next.set(k, []); next.get(k).push([bx, by]); };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!isSolid(x, y)) continue;
      if (y > y0 && !isSolid(x, y - 1)) add(x, y, x + 1, y); else if (y === y0) add(x, y, x + 1, y);
      if (x === x1 || !isSolid(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (y === y1 || !isSolid(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (x === x0 || !isSolid(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const [k, list] of next) while (list.length) {
      const start = k.split(',').map(Number), pts = [start]; let cur = list.pop(), dir = [cur[0] - start[0], cur[1] - start[1]];
      while (cur[0] !== start[0] || cur[1] !== start[1]) {
        pts.push(cur);
        const outs = next.get(key(cur[0], cur[1])); if (!outs || !outs.length) break;
        // 모서리가 맞닿은 곳에서는 오른쪽으로 꺾어 덩어리를 따로 유지
        let pick = 0; if (outs.length > 1) for (let i = 0; i < outs.length; i++) { const d = [outs[i][0] - cur[0], outs[i][1] - cur[1]]; if (d[0] === -dir[1] && d[1] === dir[0]) pick = i; }
        const n = outs.splice(pick, 1)[0]; dir = [n[0] - cur[0], n[1] - cur[1]]; cur = n;
      }
      loops.push(pts);
    }
    return loops;
  }
  // 고리를 부드럽게: 윗면은 거의 평평(밟는 높이 유지), 벽은 살짝, 천장은 많이 울퉁불퉁, 모서리는 둥글게
  function organicLoop(pts) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[(i + n - 1) % n], a = pts[i], b = pts[(i + 1) % n], q = pts[(i + 2) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1], nx = dy, ny = -dx;   // 바깥 방향
      const cornerA = (a[0] - p[0]) !== dx || (a[1] - p[1]) !== dy, cornerB = (q[0] - b[0]) !== dx || (q[1] - b[1]) !== dy;
      const top = ny < 0, bottom = ny > 0;
      for (let s = 0; s < 4; s++) {
        const t = (s + 0.5) / 4; let inset = 0;
        if (cornerA && s === 0) inset = top ? 1.5 : 3.5; if (cornerB && s === 3) inset = top ? 1.5 : 3.5;
        const wx = (a[0] + dx * t) * T, wy = (a[1] + dy * t) * T, w = wob(wx, wy);
        const off = top ? w * 0.8 : bottom ? 2.5 + w * 4.5 : w * 2.6 - 0.6;
        out.push([wx + nx * (off - inset), wy + ny * (off - inset)]);
      }
    }
    return out;
  }
  function pathLoops(c, loops) {
    c.beginPath();
    for (const L of loops) {
      const n = L.length, m = (i, j) => [(L[i][0] + L[j][0]) / 2, (L[i][1] + L[j][1]) / 2];
      const s = m(n - 1, 0); c.moveTo(s[0], s[1]);
      for (let i = 0; i < n; i++) { const e = m(i, (i + 1) % n); c.quadraticCurveTo(L[i][0], L[i][1], e[0], e[1]); }
      c.closePath();
    }
  }
  function paintTexture(c, x, y, w, h, scale, alpha, mode) {
    if (!terrainImg) return;
    const iw = terrainImg.width * scale, ih = terrainImg.height * scale;
    c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = mode;
    const i0 = Math.floor(x / iw), i1 = Math.floor((x + w) / iw), j0 = Math.floor(y / ih), j1 = Math.floor((y + h) / ih);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {   // 한 칸씩 뒤집어 이음매 없이
      c.save(); c.translate(i * iw + (i & 1 ? iw : 0), j * ih + (j & 1 ? ih : 0)); c.scale(i & 1 ? -1 : 1, j & 1 ? -1 : 1); c.drawImage(terrainImg, 0, 0, iw, ih); c.restore();
    }
    c.restore();
  }
  // 발판: 지역마다 그곳 재료로 만들고, 명암은 주인공·몬스터와 같은 규칙(왼쪽 위 빛, 오른쪽 아래 그늘, 잉크 외곽선).
  // 밟는 면(y)은 언제나 곧고, 그 위에 지역색 밝은 선이 지나감. 밑으로 늘어지는 뾰족한 장식은 고드름·가시와 헷갈려서 쓰지 않음
  let INK = '#17110f', RIM = '';   // 먹빛: 방을 지을 때 그 지역의 어두운 색으로 바뀜
  const lineOf = base => window.ART.lineCol ? window.ART.lineCol(base, INK) : INK;
  function lump(c, path, base, y, h, o = {}) {
    const s = o.s ?? 3; path(); c.fillStyle = base; c.fill();
    c.save(); path(); c.clip();
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,240,205,0.24)'); g.addColorStop(0.5, 'rgba(255,240,205,0)'); g.addColorStop(1, 'rgba(24,8,44,0.36)'); c.fillStyle = g; c.fillRect(-1e4, y - 4, 4e4, h + 8);
    c.save(); c.translate(-s * 0.8, -s); path(); c.rect(-1e4, y - 80, 4e4, 200); c.fillStyle = 'rgba(30,10,52,0.34)'; c.fill('evenodd'); c.restore();
    c.save(); c.translate(s * 0.34, s * 0.42); path(); c.rect(-1e4, y - 80, 4e4, 200); c.fillStyle = 'rgba(255,246,220,0.34)'; c.fill('evenodd'); c.restore();
    if (o.inner) o.inner(); c.restore();
    path(); c.strokeStyle = lineOf(base); c.lineWidth = (o.lw || 2) * 0.86; c.lineJoin = 'round'; c.stroke();
    c.save(); c.globalCompositeOperation = 'destination-over'; c.translate(0.5, 0.9); path(); c.strokeStyle = mix(INK, '#05060c', 0.5); c.lineWidth = (o.lw || 2) * 1.55; c.stroke(); if (o.rim !== false && RIM) { c.translate(-0.9, -2.1); path(); c.strokeStyle = RIM; c.lineWidth = (o.lw || 2) * 0.9; c.stroke(); } c.restore();   // 그늘진 쪽(오른쪽 아래)은 굵게, 빛 받는 쪽 바깥에는 옅은 테두리 빛
  }
  // 물건 하나를 따로 그려 붓자국·지역 빛을 입힌 뒤 땅 그림에 붙임 (캐릭터와 같은 손질)
  let stampCv = null;
  function stamp(c, x, y, w, h, RS, th, draw, o = {}) {
    const W = Math.ceil(w * RS), H = Math.ceil(h * RS); if (!stampCv) stampCv = canvas(8, 8); stampCv.width = W; stampCv.height = H; const g = stampCv.getContext('2d'); g.setTransform(RS, 0, 0, RS, -x * RS, -y * RS); draw(g);
    window.ART.unify(stampCv, g, th, RS, h, { wash: 0.8, span: h * 0.36, ...o }); c.drawImage(stampCv, x, y, W / RS, H / RS);
  }
  const lines = (c, col, w, f) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); f(); c.stroke(); };
  // ───────────── 땅 장식 ─────────────
  // 캐릭터와 같은 명암·외곽선이되 선은 더 가늘고 색은 더 차분하게: 몬스터·물건·가시보다 먼저 눈에 띄지 않아야 함
  function tuft(c, r, x, y, th, tall) {   // 풀포기: 바깥으로 휘어 끝이 둥근 잎. 곧고 뾰족하면 가시로 보임
    const n = 3 + Math.floor(r() * 3), lean = (r() - 0.5) * 3, bl = Array.from({ length: n }, (_, i) => { const u = i - (n - 1) / 2; return [x + u * 2.2, u * 4.6 + lean, tall * (1.1 - Math.abs(u) * 0.22) * (0.8 + r() * 0.3), 2.1]; });
    const leaf = ([bx, l, h, w]) => {   // 휘는 잎맥을 따라 고르게 가늘어짐
      const L = [], R = []; for (let k = 0; k <= 7; k++) { const u = k / 7, v = 1 - u, px = v * v * bx + 2 * u * v * (bx + l * 0.12) + u * u * (bx + l * 1.15), py = v * v * (y + 2) + 2 * u * v * (y - h * 0.9) + u * u * (y - h), tx = 2 * v * l * 0.12 + 2 * u * l * 1.03, ty = -2 * v * (h * 0.9 + 2) - 2 * u * h * 0.1, m = Math.hypot(tx, ty) || 1, q = w * (1 - u * u * 0.78); L.push([px + ty / m * q, py - tx / m * q]); R.unshift([px - ty / m * q, py + tx / m * q]); }
      [...L, ...R].forEach((a, k) => k ? c.lineTo(...a) : c.moveTo(...a)); c.closePath();
    };
    c.lineJoin = 'round'; c.beginPath(); bl.forEach(leaf); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    bl.forEach((b, i) => { c.beginPath(); leaf(b); c.fillStyle = mix(th.edge, th.dk, [0.3, 0.42, 0.5, 0.58, 0.62][i]); c.fill(); });
  }
  function mushrooms(c, r, x, y, th, lights) {   // 버섯 무리: 큰 갓 하나에 작은 갓이 기대어 섬
    const royal = th === THEMES.royal, dots = royal || th === THEMES.fungus, capC = royal ? '#b8485a' : mix(th.edge, th.tile, 0.38), d = r() < 0.5 ? -1 : 1;
    const one = (mx, h, rad, lean) => {
      const tx = mx + lean, ty = y - h, sw = rad * 0.4;
      lump(c, () => { c.beginPath(); c.moveTo(mx - sw * 1.4, y + 2); c.quadraticCurveTo(mx - sw * 0.6, y - h * 0.5, tx - sw, ty); c.lineTo(tx + sw, ty); c.quadraticCurveTo(mx + sw, y - h * 0.5, mx + sw * 1.4, y + 2); c.closePath(); }, mix('#ecdcc4', th.dk, 0.3), ty, h, { s: 0.9, lw: 1.4 });
      const dome = () => { c.beginPath(); c.moveTo(tx - rad, ty + 0.6); c.bezierCurveTo(tx - rad * 0.95, ty - rad * 1.25, tx + rad * 0.95, ty - rad * 1.25, tx + rad, ty + 0.6); c.quadraticCurveTo(tx, ty + rad * 0.42, tx - rad, ty + 0.6); c.closePath(); };
      lump(c, dome, capC, ty - rad, rad * 1.3, { s: rad * 0.3, lw: 1.5, inner: () => { if (dots) { c.fillStyle = royal ? 'rgba(255,238,224,0.85)' : hexA(th.glow, 0.6); for (const [u, v, q] of [[-0.45, -0.32, 0.2], [0.12, -0.6, 0.22], [0.6, -0.2, 0.16]]) { c.beginPath(); c.arc(tx + rad * u, ty + rad * v, rad * q, 0, 7); c.fill(); } } } });
    };
    const big = 5.8 + r() * 1.8;
    if (r() < 0.7) one(x + d * (big + 1.5), 5 + r() * 2.5, 3.2 + r() * 0.8, d * 1.4);
    one(x, 9 + r() * 3.5, big, -d * 1.2);
    if (r() < 0.4) one(x - d * (big + 2.5), 4 + r() * 2, 2.8 + r() * 0.6, -d);
    lights.push({ x, y: y - 11, r: 56, i: 0.4, c: th.glow });
  }
  function crystals(c, r, x, y, th, lights) {   // 수정 무리: 끝이 뭉툭한 기둥. 왼쪽 면은 밝고 오른쪽 면은 어두움
    const n = 2 + Math.floor(r() * 2), hs = Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * 6.6, i === (n >> 1) ? 13 + r() * 6 : 6 + r() * 4, 2.9 + r() * 0.8, (i - (n - 1) / 2) * 3.4 + (r() - 0.5) * 2]);
    hs.sort((a, b) => b[1] - a[1]).forEach(([q, h, w, t]) => {
      const pts = [[q - w, y + 2], [q - w + t * 0.7, y - h * 0.76], [q + t - 0.8, y - h], [q + t + 0.9, y - h * 0.97], [q + w + t * 0.7, y - h * 0.66], [q + w, y + 2]];
      const path = () => { c.beginPath(); pts.forEach((a, i) => i ? c.lineTo(...a) : c.moveTo(...a)); c.closePath(); };
      path(); c.fillStyle = mix(th.edge, th.hi, 0.42); c.fill();
      c.beginPath(); c.moveTo(q + 0.4, y + 2); c.lineTo(q + 0.4 + t * 0.7, y - h * 0.58); c.lineTo(...pts[3]); c.lineTo(...pts[4]); c.lineTo(...pts[5]); c.closePath(); c.fillStyle = mix(th.hi, th.dk, 0.42); c.fill();
      lines(c, 'rgba(255,255,255,0.6)', 1, () => { c.moveTo(q - w + 1.6 + t * 0.1, y - h * 0.12); c.lineTo(q - w + 1.6 + t * 0.62, y - h * 0.66); });
      path(); c.strokeStyle = INK; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();
    });
    lights.push({ x, y: y - 8, r: 70, i: 0.5, c: th.glow });
  }
  function fern(c, r, x, y, th) {   // 고사리: 톱니 잎 두 장과 돌돌 말린 새순
    const col = mix(th.edge, th.dk, 0.42);
    for (const d of r() < 0.5 ? [-1, 1] : [1, -1]) {
      const l = 14 + r() * 5, ex = x + d * l, ey = y - l * 0.5, cx = x + d * 3, cy = y - l * 1.05, P = u => [(1 - u) ** 2 * x + 2 * u * (1 - u) * cx + u * u * ex, (1 - u) ** 2 * y + 2 * u * (1 - u) * cy + u * u * ey];
      const leaves = () => { c.beginPath(); for (let i = 0; i < 7; i++) { const u = 0.2 + i * 0.125, [px, py] = P(u), [qx, qy] = P(u + 0.03), a = Math.atan2(qy - py, qx - px), w = 1.5 + 2 * Math.sin(Math.PI * (0.25 + u * 0.68)); for (const k of [-1, 1]) { const b = a + k * 1.05, mx = px + Math.cos(b) * w, my = py + Math.sin(b) * w; c.moveTo(mx + Math.cos(b) * w, my + Math.sin(b) * w); c.ellipse(mx, my, w, 1.25, b, 0, 7); } } };
      const spine = () => { c.moveTo(x, y + 1); c.quadraticCurveTo(cx, cy, ex, ey); };
      leaves(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); lines(c, INK, 3.2, spine);
      leaves(); c.fillStyle = d < 0 ? col : mix(col, th.dk, 0.25); c.fill(); lines(c, mix(th.edge, th.dk, 0.2), 1.1, spine);
    }
    const h = 11 + r() * 5, curl = () => { c.moveTo(x, y + 1); c.quadraticCurveTo(x - 2, y - h * 0.6, x + 0.6, y - h); c.arc(x + 3, y - h, 2.4, Math.PI, Math.PI * 2.7); };
    lines(c, INK, 3.8, curl); lines(c, mix(th.edge, th.dk, 0.25), 1.8, curl);
  }
  function flower(c, r, x, y, th, lights) {   // 들꽃: 골짜기 마른 이삭 / 통로·서리 초롱꽃 / 고원 데이지 / 잿불 등꽃
    const h = 10 + r() * 5, l = (r() - 0.5) * 4, tx = x + l, ty = y - h, d = l < 0 ? -1 : 1;
    const stem = () => { c.moveTo(x, y + 1); c.quadraticCurveTo(x + l * 0.1, y - h * 0.6, tx, ty); }, leaf = () => { c.beginPath(); c.moveTo(x, y - 1); c.quadraticCurveTo(x - d * 5, y - 7, x - d * 6.4, y - 5.4); c.quadraticCurveTo(x - d * 5, y - 1.6, x, y - 1); c.closePath(); };
    const green = mix(th.edge, th.dk, 0.5), petal = (col, q, w, a, b, rot) => lump(c, () => { c.beginPath(); c.ellipse(q, w, a, b, rot, 0, 7); }, col, w - b, b * 2, { s: 0.7, lw: 1.2 });
    lines(c, INK, 3, stem); lines(c, green, 1.3, stem); lump(c, leaf, green, y - 7, 7, { s: 0.7, lw: 1.2 });
    if (th === THEMES.dusk) { const g = mix(th.edge, '#ffe0a0', 0.2); for (const i of [0, 1, 2]) for (const k of [-1, 1]) petal(mix(g, th.dk, 0.18), tx + k * 1.9, ty + 5.4 - i * 3, 2.3, 1.4, -k * 0.8); petal(g, tx, ty - 3, 1.4, 2.4, 0); }
    else if (th === THEMES.sky) { const w = mix('#f2f0ff', th.hi, 0.18); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; petal(w, tx + Math.cos(a) * 2.7, ty + Math.sin(a) * 2.7, 2, 1.4, a); } petal('#e8b65a', tx, ty, 1.7, 1.7, 0); }
    else {   // 고개 숙인 종 모양
      const ember = th === THEMES.ember, bx = tx + d * 3.4, neck = () => { c.moveTo(tx, ty); c.quadraticCurveTo(tx + d * 1.4, ty - 3, bx, ty - 1); }; lines(c, INK, 3, neck); lines(c, green, 1.3, neck);
      lump(c, () => { c.beginPath(); c.moveTo(bx - 1.4, ty - 1); c.bezierCurveTo(bx - 4, ty + 1, bx - 3.4, ty + 4, bx - 4.2, ty + 6); c.quadraticCurveTo(bx - 2, ty + 4.8, bx, ty + 6.8); c.quadraticCurveTo(bx + 2, ty + 4.8, bx + 4.2, ty + 6); c.bezierCurveTo(bx + 3.4, ty + 4, bx + 4, ty + 1, bx + 1.4, ty - 1); c.closePath(); }, ember ? '#d98a4e' : mix('#e6ecff', th.hi, 0.25), ty - 1, 8, { s: 0.9, lw: 1.3 });
    }
    lights.push({ x: tx, y: ty, r: 34, i: 0.35, c: th.glow });
  }
  function pebble(c, r, x, y, th) {   // 반쯤 묻힌 돌
    const w = 4 + r() * 4, h = w * (0.7 + r() * 0.25);
    lump(c, () => { c.beginPath(); c.moveTo(x - w, y + 2); c.bezierCurveTo(x - w * 1.05, y - h, x + w * 0.5, y - h * 1.5, x + w, y + 2); c.closePath(); }, mix(th.tile, th.hi, 0.4), y - h, h + 2, { s: 1.5, lw: 1.5 });
  }
  function platform(c, r, x0, x1, y, th) {
    if (window.ART.shapes.plank(c, r, x0, x1, y, th, lump)) return;
    const w = x1 - x0, k = th.plank, top = (a, b, col = mix(th.edge, '#ffffff', 0.18)) => lines(c, col, 1.7, () => { c.moveTo(a, y + 1.3); c.lineTo(b, y + 1.3); });
    // 위를 덮은 이끼·눈: 아래 가장자리가 둥글게 흘러내림
    const cover = (a, b, col, d) => {
      const n = Math.max(3, Math.round((b - a) / 13)), st = (b - a) / n, ds = Array.from({ length: n }, () => d * (0.55 + r() * 0.75));
      const path = () => { c.beginPath(); c.moveTo(a, y + 2.5); c.quadraticCurveTo(a + 1, y, a + 5, y); c.lineTo(b - 5, y); c.quadraticCurveTo(b - 1, y, b, y + 2.5); for (let i = n - 1; i >= 0; i--) { const q = a + st * i; c.bezierCurveTo(q + st * 0.95, y + 3 + ds[i], q + st * 0.05, y + 3 + ds[i], q, y + 3 + (i ? 0.6 : -0.5)); } c.closePath(); };
      lump(c, path, col, y, d + 4, { s: 1.6, lw: 1.6 });
    };
    if (k === 'shelf' || k === 'toad') {   // 선반버섯 / 군주의 붉은 갓
      const a = x0 - 5, b = x1 + 5, m = (a + b) / 2, ht = 16, toad = k === 'toad', lip = toad ? mix('#b23a4c', th.tile, 0.25) : mix(th.tile, th.edge, 0.42), under = toad ? mix('#e8c9b4', th.dk, 0.42) : mix(th.edge, th.dk, 0.55);
      const bowl = () => { c.beginPath(); c.moveTo(a + 5, y + 4); c.lineTo(b - 5, y + 4); c.bezierCurveTo(b - 12, y + 11, b - w * 0.24, y + ht, m, y + ht); c.bezierCurveTo(a + w * 0.24, y + ht, a + 12, y + 11, a + 5, y + 4); c.closePath(); };
      lump(c, bowl, under, y + 4, ht - 4, { s: 2, inner: () => lines(c, 'rgba(20,8,34,0.42)', 1.1, () => { for (let x = a + 9; x < b - 7; x += 6) { c.moveTo(x, y + 6); c.quadraticCurveTo(x + (m - x) * 0.05, y + 11, x + (m - x) * 0.16, y + ht); } }) });
      const n = Math.max(3, Math.round(w / 26)), st = (b - a) / n, ds = Array.from({ length: n }, () => 7.4 + r() * 2.2);
      const rim = () => { c.beginPath(); c.moveTo(a, y + 4.5); c.quadraticCurveTo(a, y, a + 9, y); c.lineTo(b - 9, y); c.quadraticCurveTo(b, y, b, y + 4.5); for (let i = n - 1; i >= 0; i--) { const q = a + st * i; c.quadraticCurveTo(q + st * 0.5, y + ds[i] + 2.4, q, y + (i ? 6 : 4.5)); } c.closePath(); };
      lump(c, rim, lip, y, 10, { s: 2.2, inner: () => {
        if (toad) { c.fillStyle = 'rgba(255,236,220,0.85)'; for (let x = a + 12 + r() * 8; x < b - 10; x += 15 + r() * 14) { c.beginPath(); c.ellipse(x, y + 4.4 + r(), 2.6 + r() * 1.8, 1.5 + r() * 0.5, 0, 0, 7); c.fill(); } }
        else if (th === THEMES.fungus) { c.fillStyle = hexA(mix(th.glow, '#ffffff', 0.2), 0.6); for (let x = a + 11 + r() * 5; x < b - 8; x += 8 + r() * 9) { c.beginPath(); c.arc(x, y + 4.4 + r() * 1.6, 0.9 + r() * 1.1, 0, 7); c.fill(); } }
        else lines(c, hexA(mix(th.edge, '#ffffff', 0.35), 0.5), 1.2, () => { for (let i = 0; i < n; i++) { const q = a + st * i; c.moveTo(q + 3, y + 4.2); c.quadraticCurveTo(q + st * 0.5, y + ds[i] - 1.4, q + st - 3, y + 4.2); } });
      } });
      top(a + 9, b - 9);
      return;
    }
    if (k === 'lily') {   // 큰 연잎: 테두리가 들려 있고, 자줏빛 뒷면에 굵은 잎맥이 부챗살로 뻗음
      const a = x0 - 5, b = x1 + 5, m = (a + b) / 2, col = mix(mix(th.hi, th.edge, 0.3), '#7fb850', 0.3), back = mix('#8a4660', th.tile, 0.38), ht = 12;
      const bowl = () => { c.beginPath(); c.moveTo(a + 3, y + 3); c.lineTo(b - 3, y + 3); c.bezierCurveTo(b - 7, y + 10, b - 18, y + ht, b - 30, y + ht); c.lineTo(a + 30, y + ht); c.bezierCurveTo(a + 18, y + ht, a + 7, y + 10, a + 3, y + 3); c.closePath(); };
      lump(c, bowl, back, y + 3, ht - 3, { s: 1.8, inner: () => lines(c, mix(back, '#ffd9c8', 0.5), 1.5, () => { for (let i = -5; i <= 5; i++) { c.moveTo(m + i * w * 0.055, y + ht); c.quadraticCurveTo(m + i * w * 0.08, y + 8, m + i * w * 0.105, y + 4); } }) });
      const rim = () => { c.beginPath(); c.moveTo(a - 1, y - 3); c.quadraticCurveTo(a + 3, y + 0.2, a + 11, y); c.lineTo(b - 11, y); c.quadraticCurveTo(b - 3, y + 0.2, b + 1, y - 3); c.quadraticCurveTo(b + 1.6, y + 4.6, b - 7, y + 5.4); c.lineTo(a + 7, y + 5.4); c.quadraticCurveTo(a - 1.6, y + 4.6, a - 1, y - 3); c.closePath(); };
      lump(c, rim, col, y - 3, 9, { s: 1.4 });
      top(a + 11, b - 11);
      return;
    }
    if (k === 'lintel') {   // 무너진 아치의 상인방: 모서리가 깨진 새김돌
      const a = x0 - 2, b = x1 + 2, col = mix(th.hi, th.tile, 0.45), ch = 3 + r() * 3, ch2 = 4 + r() * 4;
      const slab = () => { c.beginPath(); c.moveTo(a, y + 2); c.lineTo(a + 2, y); c.lineTo(b - 2, y); c.lineTo(b, y + 2); c.lineTo(b, y + 6); c.lineTo(b - 4, y + 7); c.lineTo(b - 4, y + 14 - ch2 * 0.5); c.lineTo(b - 4 - ch2, y + 15); c.lineTo(a + 4 + ch, y + 15); c.lineTo(a + 4, y + 15 - ch); c.lineTo(a + 4, y + 7); c.lineTo(a, y + 6); c.closePath(); };
      lump(c, slab, col, y, 15, { s: 2.2, inner: () => {
        lines(c, 'rgba(30,12,14,0.6)', 1.2, () => { c.moveTo(a + 3, y + 6.8); c.lineTo(b - 3, y + 6.8); });
        lines(c, 'rgba(30,12,14,0.42)', 1.1, () => { for (let x = a + 13; x < b - 10; x += 11) { c.moveTo(x - 3.6, y + 13); c.quadraticCurveTo(x - 3.6, y + 9, x, y + 9); c.quadraticCurveTo(x + 3.6, y + 9, x + 3.6, y + 13); } });
      } });
      const q = x0 + w * (0.25 + r() * 0.5); lines(c, INK, 1.5, () => { c.moveTo(q, y + 1.5); c.lineTo(q + 2.4, y + 5); c.lineTo(q + 0.6, y + 8.4); c.lineTo(q + 3, y + 12); });
      top(a + 3, b - 3);
      return;
    }
    if (k === 'rail' || k === 'char') {   // 갱목 / 불에 그을린 들보: 쇠띠를 두른 각재
      const char = k === 'char', a = x0 - 2, b = x1 + 2, col = char ? '#8a6556' : mix('#8a7690', th.tile, 0.35), iron = char ? '#a8938a' : '#8e98b4', ht = 13;
      const beam = () => { c.beginPath(); c.moveTo(a, y + 1.5); c.lineTo(a + 1.5, y); c.lineTo(b - 1.5, y); c.lineTo(b, y + 1.5); c.lineTo(b - 1, y + ht - 2); c.lineTo(b - 3, y + ht); c.lineTo(a + 3, y + ht); c.lineTo(a + 1, y + ht - 2); c.closePath(); };
      const grain = Array.from({ length: Math.round(w / 15) }, () => [x0 + 4 + r() * (w - 20), y + 4.5 + r() * 5.5, 7 + r() * 12]);
      lump(c, beam, col, y, ht, { s: 2.2, inner: () => {
        if (char) lines(c, 'rgba(18,8,12,0.55)', 1.2, () => { for (let x = a + 8, i = 0; x < b - 4; x += 9 + r() * 4, i++) { c.moveTo(x, y + 3); c.lineTo(x + 1.4, y + ht); c.moveTo(x, y + (i % 2 ? 6 : 8.6)); c.lineTo(x + 9, y + (i % 2 ? 6.6 : 8)); } });
        else lines(c, 'rgba(24,12,34,0.42)', 1.1, () => { for (const [x, q, l] of grain) { c.moveTo(x, q); c.lineTo(x + l, q); } });
      } });
      top(a + 3, b - 3);
      if (th === THEMES.crystal) for (const [d, e] of [[-6, 2.6], [0, 4], [6.4, 2.8]]) { const q = x0 + w * 0.62 + d, gem = () => { c.beginPath(); c.moveTo(q, y + 7 - e); c.lineTo(q + e * 0.8, y + 7); c.lineTo(q, y + 7 + e); c.lineTo(q - e * 0.8, y + 7); c.closePath(); }; lump(c, gem, mix(th.edge, th.hi, 0.3), y + 3, 8, { s: 1, lw: 1.4 }); }   // 나무에 박힌 수정
      for (const q of [x0 + 7, x1 - 14]) { const strap = () => { c.beginPath(); c.roundRect(q, y - 1, 7, ht + 2.6, 1.6); }; lump(c, strap, iron, y - 1, ht + 2, { s: 1.4, lw: 1.7 }); c.fillStyle = INK; c.beginPath(); c.arc(q + 3.5, y + 6.4, 1.2, 0, 7); c.fill(); }
      return;
    }
    // 통나무: bough 이끼 덮인 가지 / birch 눈 쌓인 자작나무 / bound 밧줄로 동여맨 통나무
    const pale = th === THEMES.sky, a = x0 - 3, b = x1 + 1, ht = 14;
    const col = k === 'birch' ? '#b9bdd6' : k === 'bough' ? mix('#8a6248', th.dk, 0.12) : pale ? '#a58c78' : mix('#8a6a54', th.tile, 0.3), wood = mix('#ecc79a', col, k === 'birch' ? 0.15 : 0.3);
    const trunk = () => { c.beginPath(); c.moveTo(a + 4, y); c.lineTo(b, y); c.lineTo(b, y + ht); for (let x = b - 16; x > a + 10; x -= 16) c.lineTo(x, y + ht + wob(x, y) * 1.1); c.lineTo(a + 4, y + ht); c.quadraticCurveTo(a, y + ht * 0.86, a, y + ht * 0.5); c.quadraticCurveTo(a, y + ht * 0.14, a + 4, y); c.closePath(); };
    const marks = Array.from({ length: Math.round(w / 13) }, () => [x0 + 6 + r() * (w - 24), y + 6 + r() * 5.5, k === 'birch' ? 3 + r() * 5 : 7 + r() * 12]);
    lump(c, trunk, col, y, ht, { s: 2.4, inner: () => lines(c, k === 'birch' ? 'rgba(38,28,58,0.72)' : 'rgba(28,12,20,0.42)', k === 'birch' ? 1.7 : 1.1, () => { for (const [x, q, l] of marks) { c.moveTo(x, q); c.lineTo(x + l, q); } }) });
    const face = () => { c.beginPath(); c.ellipse(b, y + ht / 2, 4, ht / 2, 0, 0, 7); };
    lump(c, face, wood, y, ht, { s: 1.2, lw: 1.8, inner: () => lines(c, 'rgba(80,38,30,0.5)', 0.9, () => { c.ellipse(b, y + ht / 2, 2, ht * 0.26, 0, 0, 7); }) });
    if (k === 'bough') cover(a + 1, b - 1, mix(th.hi, th.edge, 0.3), 5.5);
    else if (k === 'birch') cover(a + 1, b, '#dfe6fb', 4.6);
    else for (const q of w > 60 ? [x0 + 13, x1 - 24] : [x0 + w * 0.32]) {   // 세 번 감은 밧줄
      const rope = mix('#d8b985', col, 0.12), knotY = y + ht;
      const wrap = () => { c.beginPath(); c.roundRect(q, y - 1.2, 10, ht + 2.6, 2.6); };
      lump(c, wrap, rope, y - 1, ht + 2, { s: 1.4, lw: 1.7, inner: () => lines(c, 'rgba(70,34,24,0.6)', 1.1, () => { for (const d of [3.3, 6.6]) { c.moveTo(q + d - 0.8, y - 2); c.lineTo(q + d + 0.8, y + ht + 2); } }) });
      const tail = () => { c.beginPath(); c.moveTo(q + 4, knotY + 1); c.lineTo(q + 3, knotY + 7); c.lineTo(q + 7, knotY + 7.4); c.lineTo(q + 7, knotY + 1); c.closePath(); };
      lump(c, tail, rope, knotY, 7, { s: 1, lw: 1.5 });
    }
    if (k === 'bound') { const cuts = w > 60 ? [x0 + 13, x1 - 24] : [x0 + w * 0.32]; let q = a + 5; for (const u of [...cuts, b - 1]) { if (u - 2 > q) top(q, u - 2); q = u + 12; } } else top(a + 7, b - 5, k === 'birch' ? '#ffffff' : undefined);
  }
  // 넓은 땅속의 은은한 무늬: 묻힌 뿌리·조개·벽돌·결정. 땅보다 아주 조금만 밝아 눈길을 끌지 않음
  function buried(c, r, th, solid, X0, Y0, X1, Y1) {
    const deep = (x, y) => { for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (!solid(x + ox, y + oy)) return false; return true; }, used = [], m = th.motif;
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (let y = Y0 + 1; y < Y1; y += 2) for (let x = X0 + 1; x < X1; x += 2) {
      if (!deep(x, y) || r() > 0.5 || used.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2])) continue; const s = 26 + r() * 34, X = x * T + r() * 20, Y = y * T + r() * 20; used.push([x, y, 4 + s / 20]);
      c.save(); c.translate(X, Y); c.rotate((r() - 0.5) * 1.2); const k = r(), col = hexA(mix(th.hi, th.tile, 0.4), k < 0.3 ? 0.17 : 0.13); c.strokeStyle = c.fillStyle = col; c.lineWidth = 2.6;
      const P = f => { c.beginPath(); f(); c.stroke(); };
      if (k < 0.3) { P(() => { for (let a = 0; a < 15; a += 0.25) { const q = s * 0.5 * a / 15 + 1; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } }); for (let a = 9; a < 15; a += 0.8) { const q = s * 0.5 * a / 15; P(() => { c.moveTo(Math.cos(a) * q, Math.sin(a) * q); c.lineTo(Math.cos(a) * q * 0.72, Math.sin(a) * q * 0.72); }); } }   // 소용돌이 조개
      else if (m === 'mushroom') for (let i = 0; i < 4; i++) { c.lineWidth = 5 - i; P(() => { c.moveTo(-s, i * 9 - 14); c.bezierCurveTo(-s * 0.3, i * 14 - 40, s * 0.2, i * 6 + 20, s * 1.1, i * 16 - 26); }); if (i % 2) { c.beginPath(); c.ellipse(s * 0.2, i * 9 - 3, 5, 7, 0.4, 0, 7); c.fill(); } }   // 묻힌 뿌리와 씨
      else if (m === 'crystal') for (let i = 0; i < 4; i++) { const a = i * 0.7 - 1, l = s * (0.6 + (i % 2) * 0.4); c.save(); c.rotate(a); c.beginPath(); c.moveTo(-6, 0); c.lineTo(-5, -l * 0.8); c.lineTo(0, -l); c.lineTo(6, -l * 0.74); c.lineTo(6, 0); c.closePath(); c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1; c.restore(); }
      else if (k < 0.7) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if ((i * 3 + j + Math.floor(s)) % 4 === 0) continue; c.beginPath(); c.roundRect(-s * 0.8 + j * 27 + (i % 2) * 12, i * 14 - 20, 24, 11, 3); c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; }   // 묻힌 벽돌담
      else for (let i = 0; i < 4; i++) P(() => { c.moveTo(-s * 1.2, i * 11 - 16); c.quadraticCurveTo(0, i * 11 - 28 + s * 0.2, s * 1.2, i * 9 - 12); });   // 지층
      c.restore();
    }
    c.restore();
  }
  // 발판에 붙는 것들: 방마다·발판마다 다르게. 늘어진 것은 가늘고 끝이 둥글며, 밟는 면 위로는 아무것도 솟지 않음
  function trim(c, r, x0, x1, y, th, lights) {
    const w = x1 - x0, k = th.plank, leaf = mix(th.hi, th.edge, 0.35), dark = mix(th.dk, th.tile, 0.5);
    const string = (x, l, col, bead) => { const s = (r() - 0.5) * 9; lines(c, INK, 2.3, () => { c.moveTo(x, y + 9); c.quadraticCurveTo(x + s, y + 9 + l * 0.5, x + s * 0.4, y + 9 + l); }); lines(c, col, 1.1, () => { c.moveTo(x, y + 9); c.quadraticCurveTo(x + s, y + 9 + l * 0.5, x + s * 0.4, y + 9 + l); }); bead(x + s * 0.4, y + 9 + l, s, l); };
    const vine = (x, l) => string(x, l, leaf, (ex, ey, s) => { for (let q = 0.24, i = 0; q <= 1.01; q += 7 / l, i++) { const d = i % 2 ? 1 : -1, px = x + s * 2 * q * (1 - q) + s * 0.4 * q * q + d * 2.8, py = y + 9 + l * q; c.save(); c.translate(px, py); c.rotate(d * 0.7); c.beginPath(); c.ellipse(0, 0, 3.4, 1.7, 0, 0, 7); c.fillStyle = i % 3 ? leaf : mix(leaf, th.dk, 0.3); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.7; c.stroke(); c.restore(); } });
    const drop = (x, l) => string(x, l, mix(th.edge, th.hi, 0.4), (ex, ey) => { c.beginPath(); c.ellipse(ex, ey, 2, 2.7, 0, 0, 7); c.fillStyle = th.glow; c.fill(); lights.push({ x: ex, y: ey, r: 26, i: 0.3, c: th.glow }); });
    const n = w < 60 ? 1 : 2 + Math.floor(r() * 2), spots = Array.from({ length: n }, (_, i) => x0 + w * ((i + 0.2 + r() * 0.6) / n)), v = r();
    if (k === 'shelf' || k === 'toad') { if (v < 0.75) spots.forEach((x, i) => (i + (v * 10 | 0)) % 2 ? vine(x, 14 + r() * 26) : drop(x, 9 + r() * 15)); }
    else if (k === 'bough') { if (v < 0.8) spots.forEach(x => vine(x, 16 + r() * 34)); }
    else if (k === 'lily') spots.forEach(x => string(x, 16 + r() * 26, mix(th.hi, '#8a4660', 0.4), () => {}));
    else if (k === 'bound' || k === 'birch') { if (v < 0.6) { const x = spots[0], l = 13 + r() * 10, col = k === 'birch' ? '#8fa0dc' : mix('#d98a6a', th.hi, 0.3); lines(c, INK, 2.2, () => { c.moveTo(x, y + 12); c.lineTo(x, y + 17); }); lump(c, () => { c.beginPath(); c.moveTo(x - 5, y + 16); c.lineTo(x + 5, y + 16); c.lineTo(x + 5.4, y + 16 + l); c.lineTo(x + 0.4, y + 12.6 + l); c.lineTo(x - 5, y + 16 + l); c.closePath(); }, col, y + 16, l, { s: 1.4, lw: 1.4 }); lines(c, 'rgba(255,248,220,0.6)', 1.2, () => { c.arc(x, y + 22, 2, 0, 7); }); } else spots.forEach(x => string(x, 9 + r() * 12, mix('#d8b985', th.tile, 0.3), (a, b) => { c.beginPath(); c.arc(a, b, 1.9, 0, 7); c.fillStyle = '#d8b985'; c.fill(); })); }
    else if (k === 'lintel') { const x = v < 0.5 ? x0 + 10 : x1 - 10 - w * 0.34, q = w * 0.34; if (v < 0.75) lump(c, () => { c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x + q, y + 14); c.lineTo(x + q - 3, y + 21); c.lineTo(x + q * 0.6, y + 24); c.lineTo(x + q * 0.52, y + 20); c.lineTo(x + 5, y + 22); c.closePath(); }, mix(th.tile, th.hi, 0.24), y + 14, 10, { s: 1.8, lw: 1.6 }); if (v > 0.35) spots.forEach(x2 => vine(x2, 12 + r() * 18)); }
    else if (k === 'rail' || k === 'char') {
      if (v < 0.55) { const x = spots[0], l = 14 + r() * 12; lines(c, INK, 2.8, () => { c.moveTo(x, y + 12); c.lineTo(x, y + 12 + l); }); c.setLineDash([2.4, 2]); lines(c, '#a9a6bc', 1.3, () => { c.moveTo(x, y + 12); c.lineTo(x, y + 12 + l); }); c.setLineDash([]); const Y = y + 12 + l, lit = r() < 0.55; if (lit) { lump(c, () => { c.beginPath(); c.moveTo(x - 4, Y); c.lineTo(x + 4, Y); c.lineTo(x + 5, Y + 9); c.lineTo(x - 5, Y + 9); c.closePath(); }, mix(th.glow, '#ffc46a', 0.5), Y, 9, { s: 1, lw: 1.5 }); lines(c, INK, 1.2, () => { c.moveTo(x, Y); c.lineTo(x, Y + 9); }); lights.push({ x, y: Y + 5, r: 74, i: 0.55, c: mix(th.glow, '#ffc46a', 0.5) }); } else { c.beginPath(); c.arc(x + 1.6, Y + 2.4, 3, -2, 2.6); c.strokeStyle = '#8e98b4'; c.lineWidth = 1.7; c.stroke(); } }
      else { const a = x0 + 12 + r() * w * 0.2, b = a + w * (0.3 + r() * 0.2); lump(c, () => { c.beginPath(); c.moveTo(a, y + 12.6); c.lineTo(b, y + 12.6); c.lineTo(b - 4, y + 20); c.lineTo(a + 2, y + 19); c.closePath(); }, k === 'char' ? '#6a4c44' : mix('#6d5f82', th.tile, 0.4), y + 12, 8, { s: 1.6, lw: 1.5 }); }
      if (k === 'char') { const q = x0 + w * (0.3 + r() * 0.4); lines(c, hexA('#ff9a4a', 0.75), 1.3, () => { c.moveTo(q, y + 4); c.lineTo(q + 4, y + 7); c.lineTo(q + 2, y + 10); c.lineTo(q + 7, y + 12); }); lights.push({ x: q + 3, y: y + 8, r: 34, i: 0.35, c: '#ff9a4a' }); }
    }
  }
  const PLANT = { w: 72, h: 40, base: 34, cols: 14 };
  function buildRoom(room, grid, RS = 1) {
    const th = themeOf(room.id), r = rng('room-' + room.id); INK = window.ART.inkOf(th); RIM = hexA(window.ART.rimOf(th), 0.5);
    // 방 밖까지 땅이 이어지도록 여유를 두고 그림 (좁은 방에서 벽이 기둥처럼 떠 보이지 않게)
    const px = Math.max(2, Math.ceil((40 - room.w) / 2) + 2), py = 2;
    const W = (room.w + px * 2) * T, H = (room.h + py * 2) * T;
    const cv = canvas(W * RS, H * RS), c = cv.getContext('2d');
    c.scale(RS, RS); c.translate(px * T, py * T);
    const lights = [], plants = [];   // plants: 흔들리는 풀·고사리·들꽃. 지형 그림에 굽지 않고 따로 모아 게임이 매 프레임 그림
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const at = (x, y) => (x < 0 || y < 0 || x >= room.w || y >= room.h) ? '.' : grid[y][x];
    const solid = (x, y) => grid[cl(y, 0, room.h - 1)][cl(x, 0, room.w - 1)] === STATIC_SOLID;
    const X0 = -px, Y0 = -py, X1 = room.w + px - 1, Y1 = room.h + py - 1;
    const key = keyOf(room.id), shape = window.ART.shapes, open = key === 'sky' || room.theme === 'sky', solidG = solid, bare = (x, y) => solidG(x, y) && !(open && y < 2 && x > 0 && x < room.w - 1 && !solidG(x, 2));   // 하늘 방: 맨 위 두 줄은 구름이 대신 덮음 (부딪히는 자리는 그대로)
    const loops = traceLoops(bare, X0, Y0, X1, Y1).map(organicLoop);

    // 1) 바탕: 지역색 + 붓결 질감
    c.lineJoin = 'round'; pathLoops(c, loops); c.strokeStyle = hexA(INK, 0.5); c.lineWidth = 6.4; c.stroke(); pathLoops(c, loops); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();   // 땅 바깥으로 번지는 먹빛 (굵은 선 대신 두 겹)
    pathLoops(c, loops); c.save(); c.clip();
    c.fillStyle = mix(th.tile, th.dk, 0.25); c.fillRect(X0 * T, Y0 * T, W, H);
    paintTexture(c, X0 * T, Y0 * T, W, H, 0.5, 0.95, 'multiply');
    paintTexture(c, X0 * T, Y0 * T, W, H, 0.5, 0.5, 'overlay');
    c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.55; c.fillStyle = th.hi; c.fillRect(X0 * T, Y0 * T, W, H);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    // 깊이: 타일당 1픽셀 거리 그림을 부드럽게 늘려 안쪽으로 갈수록 어둠에 잠김 (네모 단차 없음)
    const gw = X1 - X0 + 1, gh = Y1 - Y0 + 1, dm = canvas(gw, gh), dc = dm.getContext('2d');
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let best = 9; if (!solid(x + X0, y + Y0)) best = 0; else for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) if (!solid(x + X0 + ox, y + Y0 + oy)) best = Math.min(best, Math.hypot(ox, oy));
      dc.fillStyle = hexA(mix(th.dk, '#020406', 0.72), cl((best - 0.55) / 2.9, 0, 1) * 0.86); dc.fillRect(x, y, 1, 1);
    }
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(dm, X0 * T, Y0 * T, W, H);
    buried(c, r, th, solid, X0, Y0, X1, Y1); shape.skin(c, th, key, INK, rng('skin-' + room.id), [X0 * T, Y0 * T, (X1 + 1) * T, (Y1 + 1) * T]);
    // 가장자리 빛: 넓고 옅은 번짐 + 가는 선
    c.lineJoin = 'round';
    for (const [lw, a] of [[20, 0.07], [11, 0.1], [5, 0.16]]) { pathLoops(c, loops); c.strokeStyle = hexA(th.hi, a); c.lineWidth = lw; c.stroke(); }
    c.restore();
    pathLoops(c, loops); c.strokeStyle = hexA(mix(th.hi, th.dk, 0.35), 0.75); c.lineWidth = 1.4; c.stroke();

    const plant = (x, y, bend, draw) => plants.push({ x, y, bend, ph: r() * 6.28, wet: at(Math.floor(x / T), Math.floor(y / T)) === 'w', b: 0, v: 0, draw });
    // 2) 윗면: 불규칙하게 흘러내린 이끼(또는 서리) + 풀포기 + 장식 / 아랫면: 뿌리·종유석
    const icy = th.deco === 'crystal';
    for (let y = 0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      if (!solid(x, y) || solid(x, y - 1)) continue;
      let e = x; while (e < X1 && solid(e + 1, y) && !solid(e + 1, y - 1)) e++;
      const a = x * T, b = (e + 1) * T, yy = y * T, L = !solid(x - 1, y), R = !solid(e + 1, y);
      // 풀포기는 무리 지어, 사이에는 빈 자리. 한 자리에는 장식 하나만. 뿌리는 뒤에 그리는 이끼 띠가 덮음
      let free = a + 8, gap = 0;
      for (let q = a + 14; q < b - 12; q += 15 + r() * 8) {
        const roll = r(), y0 = yy - 0.5, dense = wob(q * 0.6, yy * 3) > -0.15; if (q < free) continue;
        if (th.deco === 'mushroom' && roll < 0.13) { stamp(c, q - 26, y0 - 34, 52, 40, RS, th, g => mushrooms(g, r, q, y0, th, lights)); free = q + 26; }
        else if (icy && roll < (th === THEMES.frost ? 0.12 : 0.2)) { stamp(c, q - 26, y0 - 34, 52, 40, RS, th, g => crystals(g, r, q, y0, th, lights)); free = q + 28; }
        else if (th.deco === 'fern' && roll < 0.15) { plant(q, y0, 0.62, (g, k) => fern(g, k, 0, 0, th)); free = q + 32; }
        else if ((th.deco === 'grass' && roll < 0.09) || (th === THEMES.frost && roll < 0.2)) { plant(q, y0, 0.85, (g, k) => flower(g, k, 0, 0, th, [])); lights.push({ x: q, y: y0 - 12, r: 34, i: 0.35, c: th.glow }); free = q + 18; }
        else if (roll > 0.94 && th.deco !== 'mushroom') { stamp(c, q - 18, y0 - 26, 36, 32, RS, th, g => pebble(g, r, q, y0, th)); free = q + 16; }
        else if (!icy && dense) { const tall = (th.deco === 'fern' ? 13 : 11.5) * (0.7 + r() * 0.5); plant(q, y0, 1, (g, k) => tuft(g, k, 0, 0, th, tall)); if (++gap % 3 === 0) free = q + 34 + r() * 30; }
      }
      if (shape.floor(c, a + (L ? 0 : -2), b + (R ? 0 : 2), yy, th, key, rng(`floor-${room.id}-${x}-${y}`), lump)) { x = e; continue; }
      // 흘러내린 자락: 폭과 길이가 제각각인 둥근 물결 (같은 폭이면 차양처럼 보임). 오른쪽부터
      const drip = icy ? 3.4 : 5.4, sc = [], xl = a + (L ? 1 : -2); for (let q = b - (R ? 1 : -2); q > xl + 0.1;) { let w2 = 8 + r() * r() * 24; if (q - w2 < xl + 7) w2 = q - xl; q -= w2; sc.push([q, w2, drip * (0.5 + r() * 0.6 + w2 / 40 + (r() < 0.12 ? 0.8 : 0))]); }
      const cap = extra => { c.beginPath(); c.moveTo(a + (L ? 1 : -2), yy + (L ? 3 : 0)); if (L) c.quadraticCurveTo(a + 1, yy - 1, a + 6, yy - 1); else c.lineTo(a, yy - 1);
        for (let q = a + 8; q < b - 6; q += 8) c.lineTo(q, yy - 1 + wob(q, yy) * 0.8);
        if (R) { c.lineTo(b - 6, yy - 1); c.quadraticCurveTo(b - 1, yy - 1, b - 1, yy + 3); } else c.lineTo(b + 2, yy - 1);
for (const [q, w2, d] of sc) c.bezierCurveTo(q + w2 * 0.94, yy + 2.6 + d * extra, q + w2 * 0.06, yy + 2.6 + d * extra, q, yy + 4.2);
        c.closePath(); };
      const g = c.createLinearGradient(0, yy - 1, 0, yy + 14); g.addColorStop(0, mix(th.edge, th.hi, 0.3)); g.addColorStop(0.3, mix(th.hi, th.dk, 0.25)); g.addColorStop(1, mix(th.dk, '#04070a', 0.25));
      cap(1); c.fillStyle = 'rgba(0,0,0,0.35)'; c.save(); c.translate(0, 2.5); cap(1); c.fill(); c.restore(); cap(1); c.fillStyle = g; c.fill();
      cap(1); c.strokeStyle = INK; c.lineWidth = 1.7; c.lineJoin = 'round'; c.stroke();
      c.save(); cap(1); c.clip(); c.translate(0, -2.6); cap(1); c.rect(a - 40, yy - 40, b - a + 80, 100); c.fillStyle = 'rgba(24,8,44,0.3)'; c.fill('evenodd'); c.restore();   // 늘어진 끝의 그늘
      c.strokeStyle = mix(th.edge, '#ffffff', 0.18); c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(a + (L ? 5 : -2), yy - 0.2); for (let q = a + 12; q < b - 6; q += 8) c.lineTo(q, yy - 0.2 + wob(q, yy) * 0.8); c.lineTo(b - (R ? 5 : -2), yy - 0.2); c.stroke();
      x = e;
    }
    for (let y = Y0; y < Y1; y++) for (let x = X0; x <= X1; x++) {
      if (!bare(x, y) || solid(x, y + 1)) continue;
      const bx = x * T, by = (y + 1) * T;
      const col = mix(th.tile, '#0a0810', 0.42);
      if (th.under === 'roots' && r() < 0.42) for (let i = 0, n = 1 + Math.floor(r() * 2); i < n; i++) {   // 굵은 뿌리
        const rx = bx + 3 + r() * (T - 6), len = 9 + r() * r() * 34, sw = (r() - 0.5) * 12, w0 = 1.8 + r() * 1.5;
        const root = () => { c.beginPath(); c.moveTo(rx - w0, by - 2); c.quadraticCurveTo(rx + sw - w0 * 0.6, by + len * 0.6, rx + sw * 0.6 - 0.6, by + len); c.lineTo(rx + sw * 0.6 + 0.6, by + len); c.quadraticCurveTo(rx + sw + w0 * 0.6, by + len * 0.55, rx + w0, by - 2); };
        root(); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); lines(c, hexA(th.hi, 0.35), 0.9, () => { c.moveTo(rx - w0 * 0.4, by); c.quadraticCurveTo(rx + sw - w0 * 0.2, by + len * 0.5, rx + sw * 0.65, by + len * 0.8); });
      } else if (th.under === 'drips' && r() < 0.36) {   // 끝이 뭉툭한 종유석 (뾰족하면 떨어지는 고드름과 헷갈림)
        const sx = bx + 6 + r() * 12, len = 6 + r() * 11, w0 = 4 + r() * 3.5, tip = 1.9 + r();
        const nub = () => { c.beginPath(); c.moveTo(sx - w0, by - 2); c.quadraticCurveTo(sx - w0 * 0.62, by + len * 0.45, sx - tip, by + len - tip); c.arc(sx, by + len - tip, tip, Math.PI, 0, true); c.quadraticCurveTo(sx + w0 * 0.62, by + len * 0.45, sx + w0, by - 2); };
        nub(); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); lines(c, hexA(th.hi, 0.4), 0.9, () => { c.moveTo(sx - w0 * 0.55, by); c.quadraticCurveTo(sx - tip * 0.4, by + len * 0.4, sx - tip * 0.4, by + len * 0.75); });
      }
    }
    // 3) 발판·가시
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
      const t = grid[y][x];
      if (t === '=' && at(x - 1, y) !== '=') { let e = x; while (at(e + 1, y) === '=') e++; const X = x * T, E = (e + 1) * T; stamp(c, X - 16, y * T - 10, E - X + 32, 74, RS, th, g => { trim(g, r, X, E, y * T, th, lights); platform(g, r, X, E, y * T, th); }, { wash: 0.5, dab: 0.7, span: 20, dy: -14 }); }
      else if (t === '^') {
        stamp(c, x * T - 8, y * T - 8, T + 16, T + 16, RS, th, g => briar(g, r, x, y, th, y < room.h - 1 && !solid(x, y + 1) ? (solid(x - 1, y) ? 1 : solid(x + 1, y) ? -1 : 0) : 0), { wash: 0.5 });
      }
    }
    // 식물 모음판: 한 칸에 한 포기(뿌리가 칸의 (PW/2, PB)), 화면 해상도로 한 번만 그려 둠
    let sprites = null;
    if (plants.length) {
      sprites = canvas(PLANT.cols * PLANT.w * RS, Math.ceil(plants.length / PLANT.cols) * PLANT.h * RS); const g = sprites.getContext('2d');
      plants.forEach((p, i) => { p.sx = (i % PLANT.cols) * PLANT.w; p.sy = Math.floor(i / PLANT.cols) * PLANT.h; g.setTransform(RS, 0, 0, RS, (p.sx + PLANT.w / 2) * RS, (p.sy + PLANT.base) * RS); p.draw(g, rng(`plant-${room.id}-${i}`)); delete p.draw; });
      window.ART.unify(sprites, g, th, RS, PLANT.h, { wash: 0 }); g.globalCompositeOperation = 'source-atop'; g.setTransform(RS, 0, 0, RS, 0, 0);   // 뿌리 쪽은 땅 그늘에 잠김
      for (let y = 0; y < sprites.height / RS; y += PLANT.h) { const q = g.createLinearGradient(0, y + PLANT.base - 16, 0, y + PLANT.base); q.addColorStop(0, hexA(INK, 0)); q.addColorStop(1, hexA(INK, 0.55)); g.fillStyle = q; g.fillRect(0, y, PLANT.cols * PLANT.w, PLANT.h); }
    }
    // 큰 그림 한 장 대신 조각으로 잘라 보이는 것만 붙임 (큰 방·높은 방에서 훨씬 빠름)
    const chunks = [], CH = 20;
    for (let y = Y0; y <= Y1; y += CH) for (let x = X0; x <= X1; x += CH) {
      const w = Math.min(CH, X1 + 1 - x), h = Math.min(CH, Y1 + 1 - y); let any = false; for (let j = y - 3; j < y + h + 1 && !any; j++) for (let i = x - 1; i <= x + w; i++) if (solid(i, j) || '=^'.includes(at(i, j))) { any = true; break; } if (!any) continue;
      const k = canvas(w * T * RS, h * T * RS); k.getContext('2d').drawImage(cv, (x - X0) * T * RS, (y - Y0) * T * RS, k.width, k.height, 0, 0, k.width, k.height); chunks.push({ cv: k, x: x * T, y: y * T, w: w * T, h: h * T });
    }
    cv.width = cv.height = 0; const themeKey = keyOf(room.id), scene = window.ART.scene(room, grid, th, themeKey, RS); window.ART.enter(scene);
    warm([...Object.values(room.links || {}).filter(l => window.WORLD.rooms[l.to]).map(l => keyOf(l.to)), themeKey]);
    return { plants, sprites, theme: th, themeKey, scene, chunks, ink: INK, lights, ox: -px * T, oy: -py * T, RS, textured: !!terrainImg };
  }
  // 가시덤불: 붙어 있는 면(바닥·왼벽·오른벽)에서 바깥으로 돋음. dir 0 위로, 1 오른쪽으로, -1 왼쪽으로
  function briar(c, r, x, y, th, dir) {
    c.save();
    if (dir > 0) { c.translate(x * T, y * T); c.rotate(Math.PI / 2); } else if (dir < 0) { c.translate((x + 1) * T, (y + 1) * T); c.rotate(-Math.PI / 2); } else c.translate(x * T, (y + 1) * T);
    const s0 = dir > 0 ? y * T : dir < 0 ? -(y + 1) * T : x * T;   // 옆 칸과 덩굴이 이어지도록 물결은 방 좌표로
    const thorn = (u, h, w, l, back) => {
      const p = () => { c.beginPath(); c.moveTo(u - w, 1); c.quadraticCurveTo(u - w * 0.5 + l * 0.1, -h * 0.5, u + l, -h); c.quadraticCurveTo(u + w * 0.7 + l * 0.3, -h * 0.42, u + w, 1); c.closePath(); };
      p(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = back ? 2 : 2.8; c.stroke();
      const g = c.createLinearGradient(0, 0, 0, -h); g.addColorStop(0, back ? '#3a1c2c' : '#7a3044'); g.addColorStop(0.5, back ? '#5c3440' : '#c07a62'); g.addColorStop(1, back ? '#a07c70' : '#ffe9c8'); c.fillStyle = g; c.fill();
      if (!back) { c.strokeStyle = 'rgba(255,244,220,0.6)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(u - w * 0.45, -2); c.quadraticCurveTo(u - w * 0.2 + l * 0.1, -h * 0.5, u + l * 0.9, -h * 0.9); c.stroke(); }
    };
    for (const u of [6, 18]) thorn(u + (r() - 0.5) * 4, 15 + r() * 5, 3, (r() - 0.5) * 8, true);
    const vine = () => { c.beginPath(); for (let u = -1; u <= T + 1; u += 5) c.lineTo(u, -3.4 + Math.sin((s0 + u) * 0.21) * 1.9); };
    c.lineCap = 'butt'; for (const [col, w] of [[INK, 8], [mix('#8c3648', th.dk, 0.2), 5.2], ['rgba(255,196,176,0.4)', 1]]) { vine(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
    for (const [u, h] of [[4, 14], [12, 21], [20, 16]]) thorn(u + (r() - 0.5) * 2.4, h + (r() - 0.5) * 5, 3.3, (r() - 0.5) * 7, false);
    c.restore();
  }
  // 부서지는 벽: 틈을 메운 바윗덩이. 벽과 같은 질감에 모서리만 이 빠지게
  function boulder(c, x, y, s, th, seed, hp) {
    const k = n => { const v = Math.sin(seed * 12.99 + n * 78.23) * 43758.5; return v - Math.floor(v); }, q = 4;
    const pts = [[q + k(1) * 4, -0.5], [s - q - k(2) * 4, -0.5], [s + 0.5, q + k(3) * 3], [s + 0.5 - k(4) * 2, s * 0.55], [s + 0.5, s - q], [s - q - k(5) * 5, s + 0.5], [q + k(6) * 5, s + 0.5], [-0.5, s - q - k(7) * 3], [k(8) * 2, s * 0.45], [-0.5, q + k(9) * 2]];
    const path = () => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)); c.closePath(); };
    c.save(); c.lineJoin = 'round'; path(); c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(); path(); c.clip();
    c.fillStyle = mix(th.tile, '#ffffff', 0.3); c.fillRect(x - 1, y - 1, s + 2, s + 2); paintTexture(c, x, y, s, s, 0.5, 0.7, 'multiply');
    const g = c.createLinearGradient(x, y, x + s * 0.7, y + s); g.addColorStop(0, hexA(mix(th.hi, '#ffffff', 0.25), 0.4)); g.addColorStop(0.5, hexA(th.hi, 0.06)); g.addColorStop(1, 'rgba(4,3,12,0.55)'); c.fillStyle = g; c.fillRect(x - 1, y - 1, s + 2, s + 2);
    const m = 9 + k(10) * 6, crack = () => { c.beginPath(); c.moveTo(x + m - 5, y - 1); c.lineTo(x + m, y + 8); c.lineTo(x + m - 3, y + 14); c.lineTo(x + m + 2, y + s + 1); c.moveTo(x + m, y + 8); c.lineTo(x + s - 4, y + 5 + k(11) * 5); if (hp) { c.moveTo(x + m - 3, y + 14); c.lineTo(x + 1, y + 18); c.moveTo(x + m, y + 17); c.lineTo(x + s, y + 19); } };
    c.translate(0.9, 0.9); crack(); c.strokeStyle = hexA(mix(th.hi, '#ffffff', 0.4), 0.45); c.lineWidth = 1; c.stroke(); c.translate(-0.9, -0.9); crack(); c.strokeStyle = 'rgba(8,4,14,0.9)'; c.lineWidth = 1.7 + hp * 0.9; c.stroke();
    c.restore();
  }

  // ───────────── 조명 ─────────────
  let lightCv = null, vignette = null;
  function lighting(ctx, art, lights, cam, VW, VH) {
    if (!lightCv) { lightCv = canvas(VW / 2, VH / 2); lightCv.getContext('2d').scale(0.5, 0.5); }   // 부드러운 그림자라 반 크기면 충분
    const lc = lightCv.getContext('2d');
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, VW, VH);
    lc.fillStyle = `rgba(4,5,10,${art.theme.dark * (lastPainted ? 0.6 : 1)})`;
    lc.fillRect(0, 0, VW, VH);
    lc.globalCompositeOperation = 'destination-out';
    const vis = [];
    for (const l of lights) {
      const x = l.x - cam.x, y = l.y - cam.y;
      if (x < -l.r || y < -l.r || x > VW + l.r || y > VH + l.r) continue;
      vis.push([x, y, l]);
      const g = lc.createRadialGradient(x, y, 0, x, y, l.r);
      g.addColorStop(0, `rgba(0,0,0,${l.i})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
    }
    ctx.drawImage(lightCv, 0, 0, VW, VH);
    // 색 있는 빛 번짐
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, l] of vis) {
      if (!l.c) continue;
      const rr = l.r * 0.55;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, hexA(l.c, 0.16 * l.i)); g.addColorStop(1, hexA(l.c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.restore();
  }
  function post(ctx, art, VW, VH) {
    if (!vignette) {
      vignette = canvas(VW, VH);
      const c = vignette.getContext('2d');
      const g = c.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.35;
    ctx.fillStyle = art.theme.grade; ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
    ctx.drawImage(vignette, 0, 0);
  }

  // 화면 평균 밝기를 재어 40에 못 미친 방과 어두운 보스 방: 주인공 둘레에 빛 한 겹을 더함
  const DIM = new Set(['shaft', 'fen1', 'fen3', 'fen5', 'sky6', 'cave', 'cave2', 'shrine', 'sanctum', 'ember3', 'echo8', 'well1', 'throne', 'ember4', 'mine4', 'frost4']);
  window.ART = { DIM, strip, canvas, rng, keyOf, PLANT, traceLoops, paintTexture, terrain: () => terrainImg, THEMES, ROOM_THEME, themeOf, buildRoom, drawBackground, lighting, post, hexA, mix, keyart: () => keyartImg, painted, boulder, terrainReady: () => !!terrainImg };
})();
