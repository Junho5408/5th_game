// 포자의 숲 — 아트 레이어
// 스타일: 겹겹의 실루엣 배경 + 둥근 지형 + 빛나는 포자/버섯/수정 조명 ("그림책 실루엣")
// 방마다 정적 지형·배경을 한 번만 오프스크린 캔버스에 그려 두고 매 프레임 잘라 붙인다.
(function () {
  'use strict';
  const T = window.WORLD.T;

  // ───────────── 테마 ─────────────
  const THEMES = {
    forest: { sky: ['#2b4148', '#0e171b'], far: '#1d2f35', mid: '#14232a', tile: '#34524f', hi: '#5b8a7a', dk: '#1d302f', edge: '#8fd6b0', glow: '#c8ffd9', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'fungus', dark: 0.38, rays: 'rgba(210,255,225,0.06)', fog: 'rgba(143,214,176,0.10)', grade: '#3f7a6a' },
    fungus: { sky: ['#2a2140', '#0e0b17'], far: '#211a33', mid: '#181226', tile: '#4a3a63', hi: '#7a62a0', dk: '#271e38', edge: '#c49be0', glow: '#f0c8ff', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'fungus', dark: 0.5, rays: null, fog: 'rgba(196,155,224,0.10)', grade: '#5a3a7a', hang: true },
    dusk: { sky: ['#4a2d26', '#140c0b'], far: '#33201c', mid: '#231512', tile: '#5e4038', hi: '#9a6a52', dk: '#33221d', edge: '#e0a77a', glow: '#ffd6a8', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'wood', dark: 0.25, rays: 'rgba(255,210,170,0.07)', fog: 'rgba(224,167,122,0.10)', grade: '#8a4a30' },
    stone: { sky: ['#222c35', '#0a0e12'], far: '#1a232b', mid: '#121a21', tile: '#3e4e5a', hi: '#6a8290', dk: '#222c34', edge: '#a6c3c9', glow: '#d8f4ff', motif: 'pillar', deco: 'grass', under: 'drips', plank: 'wood', dark: 0.45, rays: 'rgba(200,230,255,0.04)', fog: 'rgba(166,195,201,0.08)', grade: '#3a5a6a' },
    grove: { sky: ['#1b3a28', '#08130d'], far: '#16301f', mid: '#0f2316', tile: '#2f5a3f', hi: '#5c9a63', dk: '#183220', edge: '#9be08a', glow: '#e4ffb0', motif: 'mushroom', deco: 'fern', under: 'roots', plank: 'fungus', dark: 0.3, rays: 'rgba(220,255,180,0.07)', fog: 'rgba(155,224,138,0.10)', grade: '#3f7a3a' },
    royal: { sky: ['#3a1622', '#12060a'], far: '#2a0f19', mid: '#1d0a11', tile: '#5e2a3a', hi: '#9a4a5e', dk: '#331520', edge: '#ff9a8a', glow: '#ffc8c0', motif: 'mushroom', deco: 'mushroom', under: 'roots', plank: 'fungus', dark: 0.42, rays: 'rgba(255,190,190,0.05)', fog: 'rgba(255,138,122,0.09)', grade: '#7a2a3a' },
    mine: { sky: ['#1e2236', '#080912'], far: '#181b2c', mid: '#10121f', tile: '#46435e', hi: '#726e94', dk: '#24223a', edge: '#8fd0ff', glow: '#bfe8ff', motif: 'crystal', deco: 'crystal', under: 'drips', plank: 'rail', dark: 0.55, rays: null, fog: 'rgba(143,208,255,0.07)', grade: '#3a3a7a', hang: false },
    crystal: { sky: ['#14284a', '#050b16'], far: '#11213d', mid: '#0b172b', tile: '#2f4a72', hi: '#5a80b0', dk: '#18263f', edge: '#a5f0ff', glow: '#e0fbff', motif: 'crystal', deco: 'crystal', under: 'drips', plank: 'rail', dark: 0.48, rays: 'rgba(180,240,255,0.05)', fog: 'rgba(165,240,255,0.10)', grade: '#2a5a8a' },
    // 바람 고원: 새벽 하늘빛, 구름이 걸린 바위 첨탑
    sky: { sky: ['#7f9fc0', '#22304a'], far: '#5a7696', mid: '#3d5470', tile: '#5f7088', hi: '#a6b8cc', dk: '#36435a', edge: '#eef5ff', glow: '#fff1cf', motif: 'cloud', deco: 'grass', under: 'roots', plank: 'wood', hang: false, dark: 0.12, rays: 'rgba(255,244,214,0.10)', fog: 'rgba(225,238,255,0.14)', grade: '#7a92b4' },
    fen: { sky: ['#183a3a', '#061312'], far: '#143130', mid: '#0d2423', tile: '#2c4a40', hi: '#5e8f72', dk: '#16291f', edge: '#a8e6b0', glow: '#f4ffb8', motif: 'mushroom', deco: 'fern', under: 'roots', plank: 'fungus', hang: true, dark: 0.42, rays: null, fog: 'rgba(168,230,176,0.12)', grade: '#2f6a5a' },
  };
  const ROOM_THEME = {
    start: 'forest', hall: 'forest', cave: 'fungus', shrine: 'fungus', chasm: 'dusk', belfry: 'dusk', sky1: 'sky', sky2: 'sky', sky3: 'sky', sky4: 'sky', shaft: 'stone',
    grotto: 'grove', sanctum: 'royal', throne: 'royal', mine1: 'mine', mine2: 'mine', mine3: 'crystal', mine4: 'mine',
    fen1: 'fen', fen2: 'fen', fen3: 'fen', fen4: 'fen',
  };
  const themeOf = id => THEMES[ROOM_THEME[id] || id] || THEMES.forest;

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
  const PAINT_H = 648, painted = {};
  let lastPainted = false;
  let keyartImg = null;
  function loadPainted(key) {
    const im = new Image();
    im.onload = () => {
      // 좌우 뒤집은 그림을 이어 붙여 이음매 없는 띠를 만든다
      const w = Math.round(PAINT_H * im.width / im.height), cv = canvas(w * 2, PAINT_H), c = cv.getContext('2d');
      c.drawImage(im, 0, 0, w, PAINT_H);
      c.save(); c.translate(w * 2, 0); c.scale(-1, 1); c.drawImage(im, 0, 0, w, PAINT_H); c.restore();
      painted[key] = cv;
    };
    im.src = `assets/bg/${key}.jpg`;
  }
  function loadKeyart() { const im = new Image(); im.onload = () => { keyartImg = im; }; im.src = 'assets/keyart.jpg'; }
  if (typeof document !== 'undefined') { for (const k in THEMES) loadPainted(k); loadKeyart(); }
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
    const bg = background(ROOM_THEME[themeKey] || themeKey);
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
    const art = painted[ROOM_THEME[themeKey] || themeKey];
    if (art) {
      const W = art.width, ox = -(((cam.x * 0.12) % W) + W) % W;
      const oy = Math.max(VH - PAINT_H, -Math.min(PAINT_H - VH, cam.y * 0.06));
      ctx.drawImage(art, ox, oy); if (ox + W < VW) ctx.drawImage(art, ox + W, oy);
      // 대기 원근: 먼 그림은 하늘색으로 살짝 눌러 앞쪽 지형이 또렷하게, 아래로 갈수록 더 어둡게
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
  const STATIC_SOLID = '#';
  function buildRoom(room, grid) {
    const th = themeOf(room.id), r = rng('room-' + room.id);
    const W = room.w * T, H = room.h * T;
    const cv = canvas(W, H), c = cv.getContext('2d');
    const lights = [];
    const at = (x, y) => (x < 0 || y < 0 || x >= room.w || y >= room.h) ? (y < 0 || y >= room.h ? '#' : '.') : grid[y][x];
    const solid = (x, y) => at(x, y) === STATIC_SOLID;
    // 바깥(방 밖)은 열린 출구 쪽만 비어 있도록: 좌우 밖은 같은 행의 가장자리 타일을 따름
    const solidE = (x, y) => (x < 0 || x >= room.w) ? solid(Math.max(0, Math.min(room.w - 1, x)), y) : solid(x, y);

    // 1) 깊이에 따라 색이 어두워지는 바탕
    const depth = [];
    for (let y = 0; y < room.h; y++) {
      depth.push([]);
      for (let x = 0; x < room.w; x++) {
        if (!solid(x, y)) { depth[y].push(-1); continue; }
        let d = 0;
        for (d = 1; d <= 3; d++) {
          let open = false;
          for (let oy = -d; oy <= d && !open; oy++) for (let ox = -d; ox <= d; ox++) if (!solidE(x + ox, y + oy)) { open = true; break; }
          if (open) break;
        }
        depth[y].push(d);
      }
    }
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
      const d = depth[y][x]; if (d < 0) continue;
      const px = x * T, py = y * T;
      const up = !solidE(x, y - 1), dn = !solidE(x, y + 1), lf = !solidE(x - 1, y), rt = !solidE(x + 1, y);
      const rad = 9;
      // 전경은 그림 배경과 분리되도록 어두운 실루엣 쪽으로 (깊을수록 더 어둡게)
      c.fillStyle = mix(mix(th.tile, th.dk, 0.55), '#05080a', 0.3 + 0.45 * Math.min(1, (d - 1) / 3));
      c.beginPath();
      c.roundRect(px, py, T, T, [up && lf ? rad : 0, up && rt ? rad : 0, dn && rt ? rad : 0, dn && lf ? rad : 0]);
      c.fill();
      // 질감 점
      if (r() < 0.55) { c.fillStyle = hexA('#000000', 0.12 + r() * 0.1); c.beginPath(); c.ellipse(px + 4 + r() * 16, py + 4 + r() * 16, 1.5 + r() * 3, 1 + r() * 2, 0, 0, 7); c.fill(); }
      if (d >= 2 && r() < 0.15) { c.strokeStyle = hexA('#000000', 0.15); c.lineWidth = 1; c.beginPath(); c.moveTo(px, py + 6 + r() * 12); c.lineTo(px + T, py + 6 + r() * 12); c.stroke(); }
      // 노출면 테두리 빛
      c.fillStyle = hexA(th.hi, 0.4);
      if (lf) c.fillRect(px, py + (up ? rad : 0), 2, T - (up ? rad : 0) - (dn ? rad : 0));
      if (rt) c.fillRect(px + T - 2, py + (up ? rad : 0), 2, T - (up ? rad : 0) - (dn ? rad : 0));
      if (dn) { c.fillStyle = hexA('#000000', 0.25); c.fillRect(px + (lf ? rad : 0), py + T - 3, T - (lf ? rad : 0) - (rt ? rad : 0), 3); }
    }
    // 2) 윗면: 이끼 띠 + 풀 + 장식 / 아랫면: 뿌리·종유석
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
      if (!solid(x, y)) continue;
      const px = x * T, py = y * T;
      if (!solidE(x, y - 1) && y > 0) {
        const lf = !solidE(x - 1, y), rt = !solidE(x + 1, y);
        c.fillStyle = th.edge; c.globalAlpha = 0.85;
        c.beginPath(); c.roundRect(px + (lf ? 3 : 0), py, T - (lf ? 3 : 0) - (rt ? 3 : 0), 4, 2); c.fill();
        c.globalAlpha = 1;
        // 풀잎
        c.strokeStyle = th.edge; c.lineWidth = 1.5; c.lineCap = 'round';
        const blades = th.deco === 'crystal' ? 1 : 3 + Math.floor(r() * 3);
        for (let i = 0; i < blades; i++) {
          const bx = px + 2 + r() * (T - 4), bh = 3 + r() * (th.deco === 'fern' ? 10 : 6);
          c.globalAlpha = 0.5 + r() * 0.5;
          c.beginPath(); c.moveTo(bx, py + 1); c.quadraticCurveTo(bx + (r() - 0.5) * 4, py - bh * 0.6, bx + (r() - 0.5) * 6, py - bh); c.stroke();
        }
        c.globalAlpha = 1;
        // 장식
        const roll = r();
        if (th.deco === 'mushroom' && roll < 0.2) {
          const n = 1 + Math.floor(r() * 3);
          for (let i = 0; i < n; i++) {
            const mx = px + 4 + r() * 16, mh = 4 + r() * 7, mr = 2.5 + r() * 3;
            c.fillStyle = hexA('#e8e0d0', 0.8); c.fillRect(mx - 0.8, py - mh, 1.6, mh);
            c.fillStyle = th.glow; c.beginPath(); c.ellipse(mx, py - mh, mr, mr * 0.7, 0, Math.PI, 0); c.fill();
            lights.push({ x: mx, y: py - mh, r: 46, i: 0.55, c: th.glow });
          }
        } else if (th.deco === 'crystal' && roll < 0.22) {
          const n = 2 + Math.floor(r() * 2), bx = px + 4 + r() * 14;
          for (let i = 0; i < n; i++) {
            const hh = 6 + r() * 12, ww = 3 + r() * 3, ox = (i - n / 2) * 4, tilt = (r() - 0.5) * 6;
            c.fillStyle = hexA(th.glow, 0.9);
            c.beginPath(); c.moveTo(bx + ox - ww / 2, py + 1); c.lineTo(bx + ox + tilt, py - hh); c.lineTo(bx + ox + ww / 2, py + 1); c.fill();
            c.fillStyle = hexA('#ffffff', 0.6); c.beginPath(); c.moveTo(bx + ox + tilt, py - hh); c.lineTo(bx + ox + 0.5, py - hh * 0.4); c.lineTo(bx + ox - 1, py - hh * 0.45); c.fill();
          }
          lights.push({ x: bx, y: py - 8, r: 70, i: 0.7, c: th.glow });
        } else if (th.deco === 'fern' && roll < 0.25) {
          const fx = px + 6 + r() * 12, dir = r() < 0.5 ? -1 : 1;
          c.strokeStyle = mix(th.edge, '#ffffff', 0.15); c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(fx, py); c.quadraticCurveTo(fx + dir * 4, py - 14, fx + dir * 10, py - 16); c.stroke();
          for (let i = 1; i < 5; i++) { const t = i / 5; c.beginPath(); c.moveTo(fx + dir * 10 * t * t, py - 16 * t); c.lineTo(fx + dir * (10 * t * t + 4), py - 16 * t + 2); c.stroke(); }
        } else if (th.deco === 'grass' && roll < 0.12) {
          c.fillStyle = hexA(th.glow, 0.8); c.beginPath(); c.arc(px + 6 + r() * 12, py - 3, 1.8, 0, 7); c.fill();
          lights.push({ x: px + 12, y: py - 4, r: 34, i: 0.35, c: th.glow });
        }
      }
      if (!solidE(x, y + 1) && y < room.h - 1) {
        if (th.under === 'roots' && r() < 0.45) {
          c.strokeStyle = hexA(th.tile, 0.95); c.lineCap = 'round';
          const n = 1 + Math.floor(r() * 2);
          for (let i = 0; i < n; i++) {
            const rx = px + 3 + r() * 18, len = 6 + r() * 22;
            c.lineWidth = 1 + r() * 2;
            c.beginPath(); c.moveTo(rx, py + T - 1); c.bezierCurveTo(rx + (r() - 0.5) * 8, py + T + len * 0.4, rx + (r() - 0.5) * 8, py + T + len * 0.8, rx + (r() - 0.5) * 6, py + T + len); c.stroke();
          }
        } else if (th.under === 'drips' && r() < 0.4) {
          c.fillStyle = mix(th.tile, th.dk, 0.3);
          const sx = px + 4 + r() * 14, len = 5 + r() * 12;
          c.beginPath(); c.moveTo(sx - 4, py + T - 1); c.lineTo(sx, py + T + len); c.lineTo(sx + 4, py + T - 1); c.fill();
        }
      }
    }
    // 3) 발판·가시
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
      const t = grid[y][x], px = x * T, py = y * T;
      if (t === '=') {
        const lf = at(x - 1, y) !== '=', rt = at(x + 1, y) !== '=';
        if (th.plank === 'fungus') {
          // 선반버섯: 둥근 윗면 + 아래 주름
          c.fillStyle = mix(th.edge, th.tile, 0.45);
          c.beginPath(); c.roundRect(px - (lf ? 2 : 0), py, T + (lf ? 2 : 0) + (rt ? 2 : 0), 7, [lf ? 6 : 0, rt ? 6 : 0, rt ? 6 : 0, lf ? 6 : 0]); c.fill();
          c.fillStyle = hexA(th.edge, 0.9); c.fillRect(px, py, T, 2);
          c.strokeStyle = hexA('#000000', 0.3); c.lineWidth = 1;
          for (let i = 2; i < T; i += 4) { c.beginPath(); c.moveTo(px + i, py + 7); c.lineTo(px + i + 1, py + 10); c.stroke(); }
        } else {
          // 나무/레일 판자
          c.fillStyle = th.plank === 'rail' ? '#6a6480' : '#7a5a44';
          c.fillRect(px, py, T, 6);
          c.fillStyle = hexA('#ffffff', 0.18); c.fillRect(px, py, T, 1.5);
          c.fillStyle = hexA('#000000', 0.35); c.fillRect(px + T - 1, py, 1, 6);
          c.fillStyle = th.plank === 'rail' ? '#a6a0c0' : '#3a2a20';
          c.fillRect(px + 4, py + 2, 2, 2); c.fillRect(px + T - 7, py + 2, 2, 2);
          if (lf || rt) { c.fillStyle = hexA('#000000', 0.4); c.fillRect(lf ? px + 2 : px + T - 5, py + 6, 3, 6); }
        }
      } else if (t === '^') {
        for (let i = 0; i < 3; i++) {
          const sx = px + i * 8, tip = py + 3 + (i % 2) * 3;
          const g = c.createLinearGradient(0, py + T, 0, tip);
          g.addColorStop(0, '#2a1f24'); g.addColorStop(1, '#efe2d4');
          c.fillStyle = g;
          c.beginPath(); c.moveTo(sx, py + T); c.quadraticCurveTo(sx + 3, py + T * 0.55, sx + 4, tip); c.quadraticCurveTo(sx + 5, py + T * 0.55, sx + 8, py + T); c.fill();
        }
      }
    }
    return { theme: th, themeKey: ROOM_THEME[room.id] || 'forest', canvas: cv, lights };
  }

  // ───────────── 조명 ─────────────
  let lightCv = null, vignette = null;
  function lighting(ctx, art, lights, cam, VW, VH) {
    if (!lightCv) lightCv = canvas(VW, VH);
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
    ctx.drawImage(lightCv, 0, 0);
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

  window.ART = { THEMES, ROOM_THEME, themeOf, buildRoom, drawBackground, lighting, post, hexA, mix, keyart: () => keyartImg, painted };
})();
