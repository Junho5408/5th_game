// 화면(UI)의 재료와 도구. window.UIK
//
// 원칙: 창마다 재료가 다르다. 상자를 새로 만들지 말고, 그 화면이 놓인 곳의 물건을 쓴다.
//   UIK.plain(x, y, w, h, 진하기)   틀 없는 어둠. 가장자리가 풀어지는 그늘만 깐다 (대화, 확인, 알림, 멈춤)
//   UIK.pool(x, y, w, h, 진하기)    둥글게 고인 어둠. 글 몇 줄 뒤에만 (얻은 것, 멈춤)
//   UIK.soil(제목, 곁글)            땅속 단면. 화면 전체 (지도, 실뿌리 길). 돌려주는 값 = 제목 끝 x
//   UIK.paper(x, y, w, h)           그림자극 종이 막. 글자는 UIK.INK (기록장, 기억)
//   UIK.road()                      밤길. 화면 전체를 덮음 (업적, 설정, 제작 정보, 저장 칸). 돌려주는 함수(x) = 길의 높이
//   UIK.branch(x0, x1, y, 씨앗)     휘어진 가지. 돌려주는 함수(x)로 그 자리의 높이를 얻어 물건을 건다 (휴식처)
// 고르기: 고른 것 하나에만 잎칼이 놓이고, 화면의 빛은 그 잎칼 끝 한 점이다.
//   UIK.word(글, x, y, { on, act, hover, size, align, mat })   누를 수 있는 글자. 상자 없음. on이면 앞에 잎칼
//   UIK.list([[글, act, 곁글]…], 고른 번호, x, y, { hover(i) })  세로 목록
//   UIK.close(닫는 함수, mat)       오른쪽 위 '닫기' (모든 창이 같은 자리, 같은 말)
//   UIK.rich('[dash] 내닫는다', x, y, 색)   글 사이의 [이름]을 키 그림으로 바꿔 그림
// 글자 크기는 다섯 가지만: UIK.T.s 13 · m 15 · l 20 · xl 30 · xxl 46
(() => {
  let G = null;
  const T = { s: 13, m: 15, l: 20, xl: 30, xxl: 46 }, INK = { fg: '#2b1a18', mid: 'rgba(43,26,24,0.78)', dim: 'rgba(43,26,24,0.45)', hot: '#9c2f1c' };
  const BONE = '#ece4cc', MID = 'rgba(236,228,204,0.8)', DIM = 'rgba(236,228,204,0.5)', LIT = '#fff8e2', GOLD = '#f2c35b';
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const rnd = i => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const K = n => G.PF.textK(n), px = n => +n.toFixed(1), disp = n => `${px(n * K(n))}px ${G.DISPLAY}`, body = n => `${px((G.TOUCH ? n + 2 : n) * K(n))}px ${G.FONT}`, cache = new Map();
  const keep = (k, make) => { let v = cache.get(k); if (!v) { if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(k, v = make()); } return v; };

  // ───────────── 재료 ─────────────
  let shade = null;   // 가장자리가 풀어지는 그늘 (아홉 조각으로 늘여 씀)
  function plain(x, y, w, h, a = 0.8, f = 40) {
    if (!shade) { const n = 96, q = 32; shade = cv(n, n); const g = shade.getContext('2d'), im = g.createImageData(n, n), s = v => ease(Math.min(v + 0.5, n - v - 0.5) / q); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; im.data[o] = 4; im.data[o + 1] = 8; im.data[o + 2] = 12; im.data[o + 3] = 255 * s(i) * s(j); } g.putImageData(im, 0, 0); }
    const c = G.ctx, al = c.globalAlpha; c.globalAlpha = al * a; f = Math.min(f, w / 2 + 20, h / 2 + 20); const X = [x - f, x, x + w, x + w + f], Y = [y - f, y, y + h, y + h + f], S = [0, 32, 64, 96];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (X[i + 1] - X[i] > 0.1 && Y[j + 1] - Y[j] > 0.1) c.drawImage(shade, S[i], S[j], 32, 32, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j]);
    c.globalAlpha = al;
  }
  // 둥글게 고인 어둠: 글 몇 줄 뒤에 (알림, 멈춤, 확인)
  function pool(x, y, w, h, a = 0.8) {
    const im = keep('pool', () => { const q = cv(128, 128), g = q.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const u = i / 8; r.addColorStop(u, `rgba(4,8,12,${1 - ease(clamp((u - 0.3) / 0.7))})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); return q; }), c = G.ctx, al = c.globalAlpha;
    c.globalAlpha = al * a; c.drawImage(im, x - w * 0.34, y - h * 0.34, w * 1.68, h * 1.68); c.globalAlpha = al;
  }
  // 땅속 단면: 위는 밤 숲의 바닥, 아래는 흙 층과 돌과 잔뿌리
  const GROUND = 84, top = x => GROUND + Math.sin(x * 0.013) * 3 + Math.sin(x * 0.047 + 1) * 1.6;
  function soil(title, side) {
    const W = G.VW, H = G.VH, R = G.RS;
    const im = keep('soil' + R, () => {
      const q = cv(W * R, H * R), g = q.getContext('2d'); g.scale(R, R);
      const sky = g.createLinearGradient(0, 0, 0, GROUND + 8); sky.addColorStop(0, '#060c12'); sky.addColorStop(1, '#12262a'); g.fillStyle = sky; g.fillRect(0, 0, W, GROUND + 10);
      for (const [n, col, hh] of [[9, '#0c1a1f', 40], [13, '#0a1418', 24]]) for (let i = 0; i < n; i++) { const x = 330 + rnd(i + n) * 640, h = hh * (0.5 + rnd(i * 3 + n)), r = h * 0.42; g.fillStyle = col; g.beginPath(); g.moveTo(x - r * 0.16, GROUND + 6); g.lineTo(x - r * 0.1, GROUND - h); g.lineTo(x + r * 0.1, GROUND - h); g.lineTo(x + r * 0.16, GROUND + 6); g.fill(); g.beginPath(); g.ellipse(x, GROUND - h, r, r * 0.8, 0, Math.PI, 0); g.fill(); }
      const line = d => { g.beginPath(); for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, d(x)); g.lineTo(W + 8, H + 8); g.lineTo(-8, H + 8); g.closePath(); };
      line(top); const e = g.createLinearGradient(0, GROUND, 0, H); e.addColorStop(0, '#2c211b'); e.addColorStop(0.35, '#221a18'); e.addColorStop(1, '#141014'); g.fillStyle = e; g.fill();
      for (const [y, a, c] of [[170, 9, '#1f1816'], [262, 12, '#1a1517'], [372, 14, '#151217'], [466, 10, '#100e14']]) { line(x => y + Math.sin(x * 0.007 + y) * a + Math.sin(x * 0.031 + y * 2) * a * 0.25); g.fillStyle = c; g.fill(); }
      g.save(); line(top); g.clip(); if (window.ART.brushFill) window.ART.brushFill(g, 0, GROUND, W, H - GROUND, 0.16, 1.4);
      for (let i = 0; i < 46; i++) { const x = rnd(i) * W, y = 110 + rnd(i + 90) * 420, r = 3 + rnd(i + 40) ** 3 * 17; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + rnd(i + k), rr = r * (0.75 + rnd(i * 7 + k) * 0.4); g.lineTo(x + Math.cos(a) * rr * 1.25, y + Math.sin(a) * rr * 0.8); } g.closePath(); g.fillStyle = 'rgba(132,112,98,0.13)'; g.fill(); g.strokeStyle = 'rgba(6,4,6,0.35)'; g.lineWidth = 1; g.stroke(); }
      g.restore(); g.lineCap = 'round';
      for (let i = 0; i < 17; i++) { let x = 20 + i * 57 + rnd(i) * 30, y = top(x), a = Math.PI / 2 + (rnd(i + 5) - 0.5), w = 2.6; const n = 5 + rnd(i + 8) * 10; for (let k = 0; k < n; k++) { const x1 = x + Math.cos(a) * 9, y1 = y + Math.sin(a) * 9; g.strokeStyle = 'rgba(112,88,66,0.5)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); x = x1; y = y1; a += (rnd(i * 13 + k) - 0.5) * 1.1; w *= 0.86; } }
      g.strokeStyle = '#4d8367'; g.lineWidth = 2.6; g.beginPath(); for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, top(x)); g.stroke();
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(146,208,170,0.75)'; g.beginPath(); for (let x = 0; x < W; x += 5 + rnd(x) * 9) { const h = 3 + rnd(x + 3) * 7; g.moveTo(x, top(x)); g.quadraticCurveTo(x, top(x) - h * 0.6, x + (rnd(x + 7) - 0.5) * 8, top(x) - h); } g.stroke();
      return q;
    });
    const c = G.ctx; c.drawImage(im, 0, 0, W, H); c.textAlign = 'left'; c.font = disp(T.xl); c.fillStyle = BONE; c.fillText(title, 40, 56); const w = c.measureText(title).width;
    if (side) { c.font = body(T.m); c.fillStyle = MID; c.fillText(side, 40 + w + 16, 55); } return 40 + w + 16;
  }
  // 밤길: 메뉴에서 여는 화면들(업적, 설정, 제작 정보, 저장 칸)이 놓이는 곳. 뒤가 비치지 않게 화면 전체를 덮음. 돌려주는 값 = 그 x에서 길의 높이
  const roadY = x => 486 + Math.sin(x * 0.012) * 4 + Math.sin(x * 0.05) * 1.4;
  function road() {
    const W = G.VW, H = G.VH, R = G.RS; G.ctx.drawImage(keep('road' + R, () => {
      const q = cv(W * R, H * R), g = q.getContext('2d'); g.scale(R, R); const sky = g.createLinearGradient(0, 0, 0, 500); sky.addColorStop(0, '#050a0f'); sky.addColorStop(0.62, '#0a161a'); sky.addColorStop(1, '#17302f'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      for (const [n, col, hh] of [[11, '#0f2023', 150], [17, '#0c1a1c', 84]]) for (let i = 0; i < n; i++) { const x = (i + rnd(i * 3 + n)) / n * W, h = hh * (0.45 + rnd(i * 5 + n) * 0.75), r = h * 0.34, l = (rnd(i + n) - 0.5) * 14; g.fillStyle = col; g.beginPath(); g.moveTo(x - r * 0.16, 500); g.quadraticCurveTo(x - r * 0.1, 500 - h * 0.5, x + l - r * 0.09, 486 - h); g.lineTo(x + l + r * 0.09, 486 - h); g.quadraticCurveTo(x + r * 0.12, 500 - h * 0.5, x + r * 0.2, 500); g.fill(); g.beginPath(); g.moveTo(x + l - r, 490 - h); g.bezierCurveTo(x + l - r * 0.9, 490 - h - r * 1.1, x + l + r * 0.9, 490 - h - r * 1.1, x + l + r, 490 - h); g.quadraticCurveTo(x + l, 496 - h, x + l - r, 490 - h); g.fill(); }
      const line = () => { g.beginPath(); for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, roadY(x)); }; line(); g.lineTo(W + 8, H + 4); g.lineTo(-8, H + 4); g.closePath(); g.fillStyle = '#0a1112'; g.fill(); g.lineCap = 'round'; line(); g.strokeStyle = '#3d7a5f'; g.lineWidth = 2.2; g.stroke();
      g.strokeStyle = 'rgba(120,186,150,0.6)'; g.lineWidth = 1.2; g.beginPath(); for (let x = 0; x < W; x += 6 + rnd(x) * 13) { const h = 3 + rnd(x + 3) * 6; g.moveTo(x, roadY(x)); g.quadraticCurveTo(x, roadY(x) - h * 0.6, x + (rnd(x + 7) - 0.5) * 8, roadY(x) - h); } g.stroke(); return q; }), 0, 0, W, H); return roadY;
  }
  // 설정이 열린 동안: 길가 의자에 앉아 쉬는 나그네
  function rest(t) { const Y = road(), x = 862; G.d.shroom(x - 74, Y(x - 74), 0.9, 1, t, -1); G.d.shroom(x + 58, Y(x + 58), 1.2, 1, t, 1); G.ctx.save(); G.ctx.translate(x, Y(x)); G.ctx.scale(1.15, 1.15); G.d.rest({ x: -22, y: -14, w: 44 }, t); G.ctx.restore(); G.d.hero(x, Y(x), 1.15, -1, 'sit', t, { sit: 1, sx: -9, blur: 8, nail: G.S ? G.S.nail : 0 }); }
  // 그림자극 종이 막: 위아래 나무 대에 매인 종이. 등불이 뒤에서 비쳐 가운데가 밝다
  function paper(x, y, w, h) {
    const R = G.RS, M = 26, im = keep(`paper${w}x${h}x${R}`, () => {
      const q = cv((w + M * 2) * R, (h + M * 2) * R), g = q.getContext('2d'); g.scale(R, R); g.translate(M, M);
      const edge = () => { g.beginPath(); g.moveTo(2, 0); g.lineTo(w - 2, 0); for (let i = 1; i <= 24; i++) g.lineTo(w - 1 - rnd(i) * 3.4, h * i / 24); for (let i = 24; i >= 0; i--) g.lineTo(1 + rnd(i + 50) * 3.4, h * i / 24); g.closePath(); };
      g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 18 * R; edge(); g.fillStyle = '#c08a4a'; g.fill(); g.restore();
      const a = g.createRadialGradient(w * 0.52, h * 0.46, 30, w * 0.52, h * 0.5, w * 0.68); a.addColorStop(0, '#f8e3b0'); a.addColorStop(0.55, '#ecc585'); a.addColorStop(1, '#c08a4a'); edge(); g.fillStyle = a; g.fill(); g.save(); g.clip();
      for (let i = 0; i < 150; i++) { const px = rnd(i) * w, py = rnd(i + 300) * h, l = 10 + rnd(i + 600) * 46, b = (rnd(i + 900) - 0.5) * 0.7; g.strokeStyle = i % 3 ? 'rgba(120,70,26,0.10)' : 'rgba(255,246,214,0.2)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + l * 0.5, py + b * 18, px + l, py + b * l); g.stroke(); }
      for (const [bx, by, br] of [[w * 0.03, h * 0.9, 60], [w * 0.97, h * 0.12, 70]]) { const s = g.createRadialGradient(bx, by, 4, bx, by, br); s.addColorStop(0, 'rgba(110,56,20,0.25)'); s.addColorStop(1, 'rgba(110,56,20,0)'); g.fillStyle = s; g.fillRect(bx - br, by - br, br * 2, br * 2); }
      g.restore();
      for (const yy of [-5, h - 5]) { const b = g.createLinearGradient(0, yy, 0, yy + 11); b.addColorStop(0, '#8a5c38'); b.addColorStop(0.4, '#5c3a24'); b.addColorStop(1, '#2c1912'); g.fillStyle = b; g.beginPath(); g.moveTo(-16, yy + 2); g.quadraticCurveTo(w / 2, yy - 1.5, w + 16, yy + 1); g.lineTo(w + 17, yy + 9); g.quadraticCurveTo(w / 2, yy + 12, -17, yy + 10); g.closePath(); g.fill(); g.strokeStyle = '#1c100c'; g.lineWidth = 1.4; g.stroke();
        g.strokeStyle = '#e9d6a4'; g.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const px = 18 + i * (w - 36) / 8; g.beginPath(); g.moveTo(px - 3, yy - 0.5); g.lineTo(px + 3, yy + 11); g.stroke(); } }
      return q;
    });
    G.ctx.drawImage(im, x - M, y - M, w + M * 2, h + M * 2);
  }
  // 가지: x0에서 x1로 뻗음. 돌려주는 값 = 그 x에서의 높이
  function branch(x0, x1, y, seed = 0) {
    const c = G.ctx, L = x1 - x0, Y = x => { const u = (x - x0) / L; return y - Math.sin(u * 2.6 + seed) * 7 + Math.sin(u * 9 + seed * 3) * 1.8; }, wd = x => 5.2 * (1 - 0.72 * (x - x0) / L);
    for (const [e, col, dy] of [[1.7, '#140d10', 0], [0, '#6b4c38', 0], [-1.7, '#9a7050', -1]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 40; i++) { const x = x0 + L * i / 40; c.lineTo(x, Y(x) + dy - Math.max(0.3, wd(x) + e)); } for (let i = 40; i >= 0; i--) { const x = x0 + L * i / 40; c.lineTo(x, Y(x) + dy + Math.max(0.3, (wd(x) + e) * (dy ? 0.1 : 1))); } c.closePath(); c.fill(); }
    for (let i = 0; i < 5; i++) { const x = x0 + L * (0.12 + i * 0.19 + rnd(i + seed) * 0.06), a = -1.1 + rnd(i * 5 + seed) * 0.8, l = 12 + rnd(i + 9 + seed) * 10; G.d.at(x, Y(x) - 2, a + Math.sin(G.t * 1.4 + i) * 0.05, () => G.d.mass(G.d.blade(l, 3.4, 0.5), '#7fae62', 0, -3.4, l, 7, { lw: 1.2, s: 1 })); }
    return Y;
  }

  // ───────────── 고르기 ─────────────
  // 잎칼: 고른 것 앞에 눕는다. 끝에만 빛 한 점
  function mark(x, y, mat, len = 24) {
    const c = G.ctx, k = Math.sin(G.t * 3) * 1.2; if (mat === 'paper') { c.save(); c.translate(x - len + k, y); c.fillStyle = INK.hot; c.beginPath(); c.moveTo(-3, -1); c.lineTo(5, -1); c.quadraticCurveTo(len * 0.5, -5.5, len, 0); c.quadraticCurveTo(len * 0.5, 5, 5, 1); c.lineTo(-3, 1); c.closePath(); c.fill(); c.restore(); return; }
    c.save(); c.translate(x + k, y); G.d.halo(13, GOLD, 0.55); c.restore(); G.d.leaf(x - len + k, y, 0, len, false);
  }
  // 문양마다 제 색
  const TONE = ['#ffe6a6', '#a9e6c8', '#ffb98c', '#b9d4ff', '#f3a9b8', '#d9c2ff', '#e4e39a', '#9fe0ea'], sigilCol = id => TONE[id === 'A' ? 0 : [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 8];
  const fg = (mat, on) => mat === 'paper' ? on ? INK.hot : INK.fg : on ? LIT : MID;
  function word(str, x, y, o = {}) {
    const c = G.ctx, n = o.size || T.l; c.font = o.body ? body(n) : disp(n); c.textAlign = 'left'; let w = c.measureText(str).width; if (o.max && w > o.max) w = o.max;
    const X = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; c.fillStyle = o.col || (o.off ? o.mat === 'paper' ? INK.dim : DIM : fg(o.mat, o.on)); c.fillText(str, X, y, o.max);
    if (o.on && !o.bare) mark(X - 10, y - n * 0.34, o.mat, o.len);
    if (o.line) { c.fillRect(X, y + n * 0.32, w, 1.4); }
    if (o.act) { const p = o.pad ?? (G.TOUCH ? 14 : 8), z = [X - (o.lead ?? 34), y - n * 0.9 - p, w + (o.lead ?? 34) + 14, n * 1.25 + p * 2]; G.zone(...z, o.act, o.hover); return { x: z[0], y: z[1], w: z[2], h: z[3], end: X + w }; }
    return { x: X, y: y - n, w, h: n * 1.3, end: X + w };
  }
  function list(items, sel, x, y, o = {}) {
    const c = G.ctx, step = o.step || 34, R = [];
    items.forEach(([l, act, note, off], i) => {
      const yy = y + i * step, r = word(l, x, yy, { ...o, on: sel === i, off, act, hover: o.hover && (() => o.hover(i)), pad: (step - (o.size || T.l) * 1.25) / 2 });
      if (note) { c.font = body(T.s); c.fillStyle = o.mat === 'paper' ? INK.mid : DIM; c.textAlign = 'left'; c.fillText(note, r.end + 14, yy - 1); } R.push(r);
    });
    return R;
  }
  function close(act, mat, y = 54) {
    const c = G.ctx, x = G.VW - 40; c.font = body(T.m); const w = c.measureText('닫기').width; c.textAlign = 'left'; c.fillStyle = mat === 'paper' ? INK.fg : BONE; c.fillText('닫기', x - w, y);
    let l = x - w; if (!G.TOUCH) { const k = G.PF.sys('back'), kw = G.keyW(k); G.keycap(l - kw - 8, y - 5, k, mat); l -= kw + 8; } G.zone(l - 14, y - 32, x - l + 40, 52, act); return l;
  }
  // 글 사이의 [이름]을 키 그림으로. x는 가운데
  function rich(str, x, y, col = BONE, n = T.m, max = 860) {
    const c = G.ctx, F = () => { c.font = body(n); }, P = G.TR(str).split(/(\[\w+\])/).filter(Boolean).map(s => { const m = /^\[(\w+)\]$/.exec(s); if (m && G.isKey(m[1])) { const k = G.keyOf(m[1]); return { k, w: G.keyW(k) }; } F(); return { s, w: c.measureText(s).width }; });
    const W = P.reduce((a, p) => a + p.w, 0), z = Math.min(1, max / W); c.save(); c.translate(x, y); c.scale(z, z); let q = -W / 2; c.textAlign = 'left';
    for (const p of P) { if (p.k) G.keycap(q, -5, p.k); else { F(); c.textAlign = 'left'; c.fillStyle = col; c.fillText(p.s, q, 0); } q += p.w; } c.restore(); return W * z;
  }

  // ───────────── 싸움 중 표시: 화면 위에 늘어진 실 한 가닥 ─────────────
  // 가운데 = 체력 꼬투리. 오른쪽 끝 = 회복 봉오리와 기술. 왼쪽 끝 = 결정. 맞으면 실이 출렁이고 꼬투리가 떨어진다
  let hudHp = -1, jolt = 0, near = 0; const fall = [];
  // 보스의 남은 힘: 땅에 누운 뿌리 한 줄기. 산 데는 색이 돌고, 양끝부터 말라 가운데로 줄어듦. mad는 떨림
  const HAIRS = Array.from({ length: 22 }, (_, i) => [(i + 0.5) / 22 * 2 - 1 + (rnd(i * 3.1) - 0.5) * 0.05, i % 2 ? 1 : -1, 5 + rnd(i * 7.7) * 7, (rnd(i * 1.9) - 0.5) * 10]);
  function root(x, y, w, f, col, mad, t) {
    const c = G.ctx, R = w / 2, Y = u => y + Math.sin(u * 7) * 1.8 + Math.sin(u * 17 + 1) * 0.8 + (mad ? Math.sin(u * 30 + t * 11) * 0.8 * mad : 0), th = u => 5.2 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.7;
    const body = (k, g) => { c.beginPath(); for (let i = -40; i <= 40; i++) { const u = i / 40 * k; c[i > -40 ? 'lineTo' : 'moveTo'](x + u * R, Y(u) - th(i / 40) * g); } for (let i = 40; i >= -40; i--) { const u = i / 40 * k; c.lineTo(x + u * R, Y(u) + th(i / 40) * g); } c.closePath(); };
    const hair = (list, g, s, lw) => { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); for (const [u, d, l, b] of list) { c.moveTo(x + u * R, Y(u)); c.quadraticCurveTo(x + u * R + b * 0.3, Y(u) + d * l * 0.6 * g, x + u * R + b * g, Y(u) + d * l * g); } c.stroke(); };
    c.save(); c.lineCap = c.lineJoin = 'round'; hair(HAIRS, 0.8, 'rgba(206,190,160,0.34)', 1); body(1, 0.42); c.fillStyle = 'rgba(206,190,160,0.42)'; c.fill();   // 마른 뿌리
    if (f > 0) { const on = HAIRS.filter(h => Math.abs(h[0]) < f - 0.04); hair(on, 1, 'rgba(8,10,12,0.9)', 4); body(f, 1.1); c.strokeStyle = 'rgba(8,10,12,0.9)'; c.lineWidth = 3.4; c.stroke(); hair(on, 1, col, 1.7); c.fillStyle = col; c.fill(); body(f, 1.1); c.fill(); c.strokeStyle = 'rgba(255,244,214,0.55)'; c.lineWidth = 1.2; c.beginPath(); for (let i = -30; i <= 30; i++) { const u = i / 32 * f; c[i > -30 ? 'lineTo' : 'moveTo'](x + u * R, Y(u) - th(i / 32) * 0.45); } c.stroke(); }
    c.restore();
  }
  const strand = () => { const n = G.S.maxHp, gap = n > 9 ? 23 : 26, W = n * gap + 44, x0 = G.VW / 2 - W / 2; return { n, gap, W, x0, at: u => [x0 + W * u, -3 + 20 * (1 - (2 * u - 1) ** 2)] }; };
  const budAt = () => { const L = G.S ? strand() : { x0: 400, W: 160 }; return G.TOUCH ? [L.x0 + L.W + 52, 40] : [G.VW - 44, 44]; };
  function pod(x, y, a, full, low, t, k = 1) {
    const c = G.ctx; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.strokeStyle = 'rgba(236,228,204,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 6); c.stroke();
    c.beginPath(); c.moveTo(0, 5); c.bezierCurveTo(10, 11, 9, 25, 0, 26); c.bezierCurveTo(-9, 25, -10, 11, 0, 5);
    if (full) { c.fillStyle = '#eee4c6'; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(120,96,60,0.28)'; c.beginPath(); c.ellipse(6, 20, 8, 12, 0.3, 0, 7); c.fill(); c.restore(); c.beginPath(); c.moveTo(0, 5); c.bezierCurveTo(10, 11, 9, 25, 0, 26); c.bezierCurveTo(-9, 25, -10, 11, 0, 5); c.strokeStyle = low ? G.d.hexA('#ff7b6b', 0.65 + 0.35 * Math.sin(t * 8)) : '#2b2318'; c.lineWidth = low ? 2.4 : 1.4; c.stroke(); c.fillStyle = '#7fcfb0'; c.beginPath(); c.ellipse(-2.5, 13, 2, 3.5, 0.3, 0, 7); c.fill(); }
    else { c.fillStyle = 'rgba(5,12,14,0.55)'; c.fill(); c.strokeStyle = 'rgba(236,228,204,0.42)'; c.lineWidth = 1.2; c.stroke(); }
    c.restore();
  }
  function hud(dt) {
    const c = G.ctx, S = G.S, P = G.P, t = G.t, L = strand(), { n, gap } = L;
    if (hudHp < 0 || P.hp > hudHp) hudHp = P.hp;
    if (P.hp < hudHp) { for (let i = P.hp; i < hudHp; i++) fall.push({ i, t: 0 }); hudHp = P.hp; jolt = 1; near = 1.5; }
    jolt = Math.max(0, jolt - dt * 1.6); near = Math.max(0, near - dt);
    const low = P.hp <= 1 && !P.dead, sw = (x, i) => Math.sin(t * 1.6 + i * 0.9) * 0.06 + Math.sin(t * 26 + i) * 0.34 * jolt * jolt;
    plain(L.x0 + 6, -30, L.W - 12, 56, 0.5, 30);
    const px = i => { const u = (22 + (i + 0.5) * gap) / L.W, [x, y] = L.at(u); return [x, y + Math.sin(t * 24 + i * 0.7) * 3 * jolt * jolt]; };
    c.strokeStyle = 'rgba(236,228,204,0.62)'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 24; i++) c.lineTo(...L.at(i / 24)); c.stroke();
    for (let i = 0; i < n; i++) { const [x, y] = px(i); pod(x, y, sw(x, i), i < P.hp, low, t); }
    for (let k = fall.length - 1; k >= 0; k--) { const f = fall[k]; f.t += dt; if (f.t > 0.8) { fall.splice(k, 1); continue; } const [x, y] = px(Math.min(f.i, n - 1)), a = 1 - f.t / 0.8; c.fillStyle = G.d.hexA('#ff7b6b', 0.5 * a); c.beginPath(); c.arc(x, y + 16, 10 + (1 - a) * 18, 0, 7); c.fill(); c.save(); c.globalAlpha *= a; pod(x + f.t * 14, y + 260 * f.t * f.t, f.t * 3, true, false, t); c.restore(); }
    // 결정: 왼쪽 끝에 매달림
    c.strokeStyle = 'rgba(236,228,204,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(28, -2); c.lineTo(28, 14); c.stroke();
    G.d.mass(G.d.poly([[28, 13], [35, 21], [28, 33], [21, 21]]), GOLD, 21, 13, 14, 20, { lw: 1.4, s: 1.6 });
    c.lineJoin = 'round'; c.textAlign = 'left'; c.font = `bold 17px ${G.FONT}`; c.strokeStyle = 'rgba(4,9,12,0.8)'; c.lineWidth = 4; c.strokeText(String(S.shards), 44, 29); c.fillStyle = BONE; c.fillText(String(S.shards), 44, 29);
    if (S.lost && G.WD.rooms[S.lost.room]) { const s = `잃어버린 결정 ${S.lost.amount}개는 ${G.WD.rooms[S.lost.room].name}에`; c.font = body(T.s); c.strokeText(s, 20, 52); c.fillStyle = '#b8e2ff'; c.fillText(s, 20, 52); }
    // 회복 봉오리
    const [bx, by] = budAt(), per = G.GAUGE_MAX / 6, ready = P.gauge >= G.HEAL_COST, pu = G.budPulse; G.budPulse = Math.max(0, pu - dt);
    c.strokeStyle = 'rgba(236,228,204,0.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx + 5, -2); c.quadraticCurveTo(bx - 3, by * 0.4, bx, by - 24); c.stroke();
    c.save(); c.translate(bx, by); { const s = 1 + Math.min(0.7, pu) * 0.22; c.scale(s, s); } c.rotate(Math.sin(t * 1.1) * 0.05);
    for (let i = 0; i < 6; i++) {
      const f = clamp((P.gauge - i * per) / per); c.save(); c.rotate(-Math.PI / 2 + i / 6 * Math.PI * 2);
      c.beginPath(); c.ellipse(15, 0, 12, 7.5, 0, 0, 7); c.fillStyle = 'rgba(8,16,18,0.85)'; c.fill(); c.strokeStyle = 'rgba(236,228,204,0.42)'; c.lineWidth = 1.2; c.stroke();
      if (f > 0) { c.globalAlpha = 0.4 + 0.6 * f; c.beginPath(); c.ellipse(15, 0, 12 * (0.45 + 0.55 * f), 7.5 * (0.45 + 0.55 * f), 0, 0, 7); c.fillStyle = f >= 1 ? '#8fe0c0' : '#5aa58c'; c.fill(); c.globalAlpha = 1; } c.restore();
    }
    if (pu > 0.3) { c.strokeStyle = G.d.hexA(GOLD, (pu - 0.3) * 2); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10 + (0.7 - pu) * 40, 0, 7); c.stroke(); }
    if (ready) G.knot(0, 0, 7 + Math.sin(t * 4) + pu * 4, GOLD, true); else { c.fillStyle = '#1a2a2a'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.strokeStyle = 'rgba(236,228,204,0.4)'; c.lineWidth = 1.2; c.stroke(); }
    c.restore();
    // 얻은 기술: 봉오리 왼쪽에 길이가 다른 실로 매달림. 같은 키를 쓰는 둘은 한 실에서 갈라짐 (터치는 단추에 그림이 있음)
    if (!G.TOUCH) {
      const by2 = {}; for (const k in G.SKILLS) if (S[k]) (by2[G.SKILLS[k].act] ||= []).push(k); let x = bx - 38;
      Object.keys(by2).reverse().forEach((act, i) => {
        const L = by2[act], two = L.length > 1, y = 34 + (i % 2) * 5, w = two ? 80 : 48, mx = x - w / 2; x -= w; c.strokeStyle = 'rgba(236,228,204,0.42)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(mx, -2);
        if (two) { c.lineTo(mx, 5); for (const d of [-20, 20]) { c.moveTo(mx, 5); c.quadraticCurveTo(mx + d, 6, mx + d, y - 18); } } else c.lineTo(mx, y - 18); c.stroke();
        L.forEach((k, j) => {
          const q = G.SKILLS[k], X = two ? mx + (j ? 20 : -20) : mx, cd = k === 'ember' ? P.skillCd / q.cd : k === 'shade' && !G.room.flips ? P.shadeCd / q.cd : 0, now = k === 'vine' ? !!G.ringTarget() : k === 'glide' ? P.gliding : false;
          c.save(); c.translate(X, y); if (now) G.d.halo(32, q.col, 0.7); c.beginPath(); c.arc(0, 0, 18.5, 0, 7); c.fillStyle = 'rgba(6,13,16,0.72)'; c.fill(); if (now) { c.strokeStyle = q.col; c.lineWidth = 1.8; c.stroke(); }
          c.globalAlpha *= cd > 0 ? 0.4 : 1; c.save(); c.scale(1.26, 1.26); G.skillGlyph(k, t); c.restore(); if (cd > 0) { c.globalAlpha = 1; c.strokeStyle = q.col; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 18.5, -Math.PI / 2, -Math.PI / 2 + (1 - Math.min(1, cd)) * Math.PI * 2); c.stroke(); } c.restore();
        });
        const kn = G.lab(act); c.font = `bold 13px ${G.FONT}`; c.textAlign = 'center'; c.strokeStyle = 'rgba(4,9,12,0.8)'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeText(kn, mx, y + 34); c.fillStyle = BONE; c.fillText(kn, mx, y + 34);
      });
    }
  }
  // 맞은 직후: 눈이 가 있는 나그네 머리 위에도 남은 꼬투리를 잠깐
  function hudNear() {
    if (near <= 0 || G.P.dead) return; const c = G.ctx, S = G.S, P = G.P, n = S.maxHp, x = P.x + P.w / 2 - G.cam.x, y = P.y - G.cam.y; if (y < 96) return;
    c.save(); c.globalAlpha *= Math.min(1, near * 2); for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2; pod(x + u * 11.5, y - 44 + u * u * 0.5, u * 0.05, i < P.hp, P.hp <= 1, G.t, 0.48); } c.restore();
  }

  // ───────────── 얻은 것: 틀 없이 물건을 크게 ─────────────
  function popup(p) {
    const c = G.ctx, y0 = p.y ??= (() => { const hy = G.P.y - G.cam.y; return hy > 300 ? 118 : 350; })(), a = Math.min(1, p.t * 2), art = p.art; c.save(); c.globalAlpha = a; const big = Math.min(1.3, G.PF.opt.text);
    c.font = disp(T.xl * big); const w1 = c.measureText(p.text).width; c.font = body(T.m); const w2 = Math.min(860, c.measureText(p.sub || '').width), w = Math.max(w1, w2, 200), h = (art ? 78 : 0) + 34 + (p.sub ? 30 : 0);
    pool(480 - w / 2, y0 - 14, w, h + 16, 0.86); let y = y0;
    if (art) { const s = 1 + 0.12 * ease(1 - (p.age || 0) / 0.4); c.save(); c.translate(480, y + 34); c.scale(s, s); art(); c.restore(); y += 78; }
    c.textAlign = 'center'; c.font = disp(T.xl * big); c.fillStyle = LIT; c.fillText(p.text, 480, y + 26, 860); if (p.sub) rich(p.sub, 480, y + 58, BONE); c.restore();
  }

  // ───────────── 휴식처: 의자 옆 가지에 걸린 문양과, 나그네의 목도리에 꽂은 문양 ─────────────
  function bench(o) {   // o: { list, sel, per, hx, hy, layout, act(i), hover(i), can(문양) }
    const c = G.ctx, S = G.S, t = G.t, sig = o.list.filter(i => i.kind === 'sigil'), rest = o.list.filter(i => i.kind !== 'sigil'), nS = sig.length, per = o.per, rows = Math.max(1, Math.ceil(nS / per)), rh = 84;
    const dim = keep('benchdim', () => { const q = cv(256, 256), g = q.getContext('2d'), a = g.createRadialGradient(128, 128, 18, 128, 128, 128); a.addColorStop(0, 'rgba(2,6,8,0)'); a.addColorStop(1, 'rgba(2,6,8,0.7)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256); return q; });
    { const r = 230, x = o.hx, y = o.hy; c.drawImage(dim, x - r, y - r, r * 2, r * 2); c.fillStyle = 'rgba(2,6,8,0.7)'; c.fillRect(0, 0, G.VW, Math.max(0, y - r)); c.fillRect(0, y + r, G.VW, G.VH); c.fillRect(0, y - r, Math.max(0, x - r), r * 2); c.fillRect(x + r, y - r, G.VW, r * 2); }
    const rs = G.TOUCH ? 38 : 29, low = Math.max(116, rest.length * rs + 16), w = 640, h = rows * rh + 14 + low + 40, y = clamp(o.hy - 40 - h, 6, 90), x = y + h > o.hy - 30 ? (o.hx < G.VW / 2 ? G.VW - w - 16 : 16) : clamp(o.hx - w / 2, 16, G.VW - w - 16), flip = o.hx > x + w / 2;
    Object.assign(o.layout, { x, y, w, h, rows: [] }); plain(x + 24, y + 24, w - 48, h - 48, 0.72, 60);
    const step = (w - 30) / per, X = i => x + 15 + (i % per + 0.5) * step, Q = o.list[o.sel] || {}, used = G.slotsUsed(), cap = G.slotCap(), drop = i => 28 + [0, 9, 3, 12, 6, 1, 10, 4, 8, 2][i % per % 10];
    for (let r = 0; r < rows; r++) { const Y = branch(x - (r ? 0 : 6), x + w - (r % 2 ? 40 : 8), y + 16 + r * rh, r * 1.7);
      for (let i = r * per; i < Math.min(nS, (r + 1) * per); i++) {
        const id = sig[i].id, on = S.equipped.includes(id), sel = i === o.sel, bx = X(i), by = Y(bx), d = drop(i), a = Math.sin(t * 1.3 + i * 1.7) * 0.05, ok = o.can(id);
        c.save(); c.translate(bx, by); c.rotate(a); c.strokeStyle = on ? 'rgba(236,228,204,0.38)' : 'rgba(236,228,204,0.7)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, d - 20); c.stroke();
        if (on) { c.beginPath(); c.arc(0, d - 15, 5, 0, 7); c.stroke(); if (sel) mark(-12, d - 14, null, 20); }   // 꽂아 간 자리: 빈 고리만
        else { if (sel) G.d.halo2(0, d + 2, 42, 'rgba(255,226,150,0.6)'); c.globalAlpha *= ok ? 1 : 0.5; G.amulet(0, d + 2, sel ? 21 : 18.5, id, { col: sigilCol(id) }); }
        c.restore(); const q = { x: bx - step / 2 + 1, y: y + 18 + r * rh, w: step - 2, h: rh - 14 }; o.layout.rows.push(q); G.zone(q.x, q.y, q.w, q.h, () => o.act(i), () => o.hover(i));
      } }
    const y1 = y + rows * rh + 14, tx = x + 26, tw = w - 250;
    if (Q.kind === 'sigil') {
      const s = G.WD.sigils[Q.id]; c.textAlign = 'left'; c.font = disp(T.l + 4); c.fillStyle = LIT; c.fillText(s.name, tx, y1 + 24); const nw = c.measureText(s.name).width; c.font = body(T.s); c.fillStyle = DIM; c.fillText(s.cost ? S.equipped.includes(Q.id) ? '빼면 자리가 빈다' : o.can(Q.id) ? `목도리 ${s.cost}칸` : `${s.cost}칸이 필요하다` : '자리를 차지하지 않는다', tx + nw + 14, y1 + 23);
      c.font = body(T.m); c.fillStyle = BONE; G.wrap(s.desc, tw).slice(0, 2).forEach((l, i) => c.fillText(l, tx, y1 + 48 + i * 19 * K(T.m)));
    } else { const D = { nail: ['잎칼 벼리기', `결정 ${G.NAIL_COST}개를 갈아 날을 세운다. 칼이 한 단계 세진다.`], thread: ['실뿌리 길', '쉬어 본 다른 휴식처로 뿌리를 타고 간다.'], leave: nS ? ['', '몸이 낫고, 여기까지 저장되었다.'] : ['', '몸이 낫고, 여기까지 저장되었다. 문양을 찾으면 이 가지에 걸린다.'] }[Q.kind] || ['', '']; c.textAlign = 'left'; if (D[0]) { c.font = disp(T.l + 4); c.fillStyle = LIT; c.fillText(D[0], tx, y1 + 24); } c.font = body(T.m); c.fillStyle = BONE; G.wrap(D[1], tw).slice(0, 2).forEach((l, i) => c.fillText(l, tx, y1 + (D[0] ? 48 : 24) + i * 20 * K(T.m))); }
    // 목도리: 나그네의 목에서 풀려나와 자리만큼 구멍이 나 있다
    { const sy = y1 + 92 + (K(T.m) - 1) * 26 + (G.TOUCH ? 8 : 0), L = 44 + cap * 34, a0 = tx - 4, wav = u => Math.sin(u * 5 - t * 1.5) * 2.4, P0 = flip ? [a0 + L, sy] : [a0, sy], neck = [o.hx + (flip ? 9 : -9), o.hy + 15], col = '#4fc3b0', bz = u => { const v = 1 - u, X1 = P0[0] + (flip ? 74 : -46), Y1 = P0[1] + 4, X2 = neck[0] + (flip ? 40 : -40), Y2 = neck[1] - 30, y0 = P0[1] + wav(flip ? 1 : 0); return [v * v * v * P0[0] + 3 * v * v * u * X1 + 3 * v * u * u * X2 + u * u * u * neck[0], v * v * v * y0 + 3 * v * v * u * Y1 + 3 * v * u * u * Y2 + u * u * u * neck[1]]; };
      const band = e => { const end = flip ? a0 : a0 + L, d = flip ? -1 : 1, we = wav(flip ? 0 : 1); c.beginPath(); if (flip) { c.moveTo(end - 13 - e, sy - 15 - e + we); c.lineTo(end - 1, sy + we); c.lineTo(end - 15 - e, sy + 13 + e + we); for (let i = 1; i <= 20; i++) c.lineTo(a0 + L * i / 20, sy + 13 + e + wav(i / 20)); for (let i = 20; i >= 1; i--) c.lineTo(a0 + L * i / 20, sy - 13 - e + wav(i / 20)); } else { for (let i = 0; i <= 19; i++) c.lineTo(a0 + L * i / 20, sy - 13 - e + wav(i / 20)); c.lineTo(end + 13 + e, sy - 15 - e + we); c.lineTo(end + d, sy + we); c.lineTo(end + 15 + e, sy + 13 + e + we); for (let i = 19; i >= 0; i--) c.lineTo(a0 + L * i / 20, sy + 13 + e + wav(i / 20)); } c.closePath(); };   // 끝은 나그네의 것처럼 제비꼬리로 갈라짐
      const ribbon = e => { const A = [], B = []; for (let i = 0; i <= 26; i++) { const u = i / 26, p = bz(u), q = bz(Math.min(1, u + 0.02)), r = bz(Math.max(0, u - 0.02)), dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, hw = 13 - 9.5 * ease(u * 1.15) + e; A.push([p[0] - dy / l * hw, p[1] + dx / l * hw]); B.unshift([p[0] + dy / l * hw, p[1] - dx / l * hw]); } c.beginPath(); for (const p of A.concat(B)) c.lineTo(...p); c.closePath(); }, tied = o.hy > y + h - 10;
      c.fillStyle = '#0d1a1b'; if (tied) { ribbon(1.6); c.fill(); } band(1.6); c.fill(); if (tied) { c.fillStyle = '#37a294'; ribbon(0); c.fill(); }   // 테두리를 먼저 다 깔아 접힌 자리에 틈이 안 보이게
      band(0); c.fillStyle = col; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(8,50,60,0.3)'; c.fillRect(a0 - 20, sy + 3, L + 40, 14); c.strokeStyle = 'rgba(230,255,244,0.5)'; c.lineWidth = 1; c.setLineDash([4, 4]); for (const d of [-9.5, 9.5]) { c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(a0 + L * i / 20, sy + d + wav(i / 20)); c.stroke(); } c.setLineDash([]); c.restore();
      const hole = k => a0 + 38 + k * 34; for (let k = 0; k < cap; k++) { const q = hole(k), yy = sy + wav((q - a0) / L); c.fillStyle = 'rgba(8,34,40,0.72)'; c.beginPath(); c.ellipse(q, yy, 9, 5, 0, 0, 7); c.fill(); }
      let k = 0; for (const id of S.equipped) { const n = G.WD.sigils[id].cost, q = n ? hole(k + (n - 1) / 2) : a0 + 14, yy = sy + wav((q - a0) / L); if (n > 1) { c.strokeStyle = '#f3e6bd'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(hole(k), yy); c.lineTo(hole(k + n - 1), yy); c.stroke(); } if (Q.id === id) G.d.halo2(q, yy, 30, 'rgba(255,226,150,0.6)'); G.amulet(q, yy, 14.5, id, { col: sigilCol(id) }); k += n; } }
    rest.forEach((it, i) => { const n = nS + i, lab = { nail: '잎칼 벼리기', thread: '실뿌리 길', leave: '일어나기' }[it.kind], off = it.kind === 'nail' && S.shards < G.NAIL_COST, q = word(lab, x + w - 176, y1 + 24 + i * rs, { on: n === o.sel, off, act: () => o.act(n), hover: () => o.hover(n), pad: G.TOUCH ? 6 : 1, max: 160 }); o.layout.rows.push({ x: q.x, y: q.y, w: Math.min(q.w, x + w - q.x), h: rs - 2 }); });
    if (!G.TOUCH) G.hints([[G.PF.sys(nS ? 'move4' : 'move'), '고르기'], [G.PF.sys('ok'), Q.kind === 'sigil' ? S.equipped.includes(Q.id) ? '빼기' : '꽂기' : '정하기'], [G.PF.sys('back'), '닫기']], 480, G.VH - 18);   // 다른 화면처럼 맨 아래 줄
  }

  // ───────────── 멈춤: 나그네 곁의 글자 ─────────────
  function pause(o) {   // o: { opts: [[글, 키, 곁글]…], sel, hx, hy, head, note, act(i), hover(i) }
    const c = G.ctx, n = o.opts.length, step = G.TOUCH ? 44 : 38, h = 74 + n * step, left = o.hx > G.VW / 2, x = left ? clamp(o.hx - 330, 70, 560) : clamp(o.hx + 96, 70, 620), y = clamp(o.hy - h * 0.62, 70, G.VH - h - 50);
    c.fillStyle = 'rgba(3,7,10,0.42)'; c.fillRect(0, 0, G.VW, G.VH); pool(x - 40, y - 10, 320, h + 40, 0.92);
    c.textAlign = 'left'; c.font = disp(T.xl); c.fillStyle = BONE; c.fillText(o.head, x, y + 26); if (o.note) { c.font = body(T.s); c.fillStyle = MID; c.fillText(o.note, x, y + 48); }
    o.opts.forEach(([l, key, note], i) => { const yy = y + 86 + i * step, q = word(l, x + 26, yy, { on: i === o.sel, act: () => o.act(i), hover: () => o.hover(i), pad: (step - 25) / 2 }); if (key) G.keycap(q.end + 12, yy - 6, key); else if (note) { c.font = body(T.s); c.fillStyle = DIM; c.textAlign = 'left'; c.fillText(note, q.end + 14, yy - 1); } });
  }

  // ───────────── 타이틀 뒤의 화면들: 저장 칸, 업적, 제작 정보, 물어보기 (논리는 platform.js) ─────────────
  const en = () => window.L10N && window.L10N.lang === 'en';
  // 시간을 말로: 저장 칸과 결과 화면이 같은 꼴
  const span = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return en() ? h ? `${h} hour${h > 1 ? 's' : ''} ${m} minute${m === 1 ? '' : 's'}` : `${m} minute${m === 1 ? '' : 's'}` : h ? `${h}시간 ${m}분` : `${m}분`; };
  const [TENS, ONES] = ' 열 스물 서른 마흔 쉰 예순 일흔 여든 아흔/ 한 두 세 네 다섯 여섯 일곱 여덟 아홉'.split('/').map(v => v.split(' ')), times = n => n > 99 || n < 1 ? String(n) : n === 20 ? '스무' : TENS[Math.floor(n / 10)] + ONES[n % 10];
  function head(title, close_, side) {
    const c = G.ctx; c.textAlign = 'left'; c.font = disp(T.xl); c.fillStyle = BONE; c.fillText(title, 60, 62); const w = c.measureText(title).width; if (side) { c.font = body(T.m); c.fillStyle = MID; c.fillText(side, 60 + w + 16, 61); } if (close_) close(close_, null, 60);
  }
  // 고르는 값: 지금 값에만 밑줄
  function value(str, x, y, on, act, hover) { const c = G.ctx, r = word(str, x, y, { size: T.l, on: false, col: on ? LIT : DIM, act, hover, lead: 12, pad: G.TOUCH ? 12 : 8 }); if (on) { c.strokeStyle = LIT; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(r.x + 11, y + 7); c.quadraticCurveTo((r.x + 12 + r.end) / 2, y + 9.5, r.end, y + 6.5); c.stroke(); } return r.end; }
  // 저장 한 칸의 그림: 마지막으로 앉은 휴식처와 그 고장
  const bgs = {}; function bgOf(id) { const th = window.ART.themeOf(id), k = th.paint || window.ART.ROOM_THEME[id] || 'forest'; if (!bgs[k]) { const im = bgs[k] = new Image(); im.onload = () => { im.ok = true; }; im.src = `assets/bg/${k}.jpg`; } return bgs[k]; }
  function seat(id, w, h, someone, nail) {
    const im = id ? bgOf(id) : null, R = G.RS; return keep(`seat${id}${w}${someone}${nail}${im && im.ok ? 1 : 0}${R}`, () => {
      const q = cv(w * R, h * R), g = q.getContext('2d'); g.scale(R, R); const gy = h - 13;
      if (im && im.ok) { const s = w / im.width * 1.15, ih = im.height * s; g.drawImage(im, -w * 0.05, (h - ih) * 0.62, w * 1.15, ih); g.fillStyle = 'rgba(4,8,12,0.34)'; g.fillRect(0, 0, w, h); } else { g.fillStyle = '#0a1216'; g.fillRect(0, 0, w, h); }
      const th = window.ART.themeOf(id || 'start'); g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, gy + Math.sin(x * 0.06) * 1.4); g.lineTo(w, h); g.lineTo(0, h); g.fillStyle = id ? '#0a1213' : '#0c1416'; g.fill(); g.strokeStyle = id ? th.edge || '#4d8367' : 'rgba(236,228,204,0.25)'; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, gy + Math.sin(x * 0.06) * 1.4); g.stroke();
      G.on(g, () => { g.save(); g.translate(w * 0.36, gy + 1); g.scale(1.18, 1.18); if (!id) g.globalAlpha = 0.34; G.d.rest({ x: -22, y: -14, w: 44 }, 1.2); g.restore(); if (someone) G.d.hero(w * 0.36, gy + 1, 1.18, -1, 'sit', 1.2, { sit: 1, sx: 13 - 22, blur: 8, nail }); });
      g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, w, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.1, '#000'); m.addColorStop(0.6, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h);
      return q;
    });
  }
  const FLAGS = [['warden', 'wardenDead'], ['owl', 'owlDead'], ['keeper', 'fenDead'], ['boss', 'bossDead'], ['crab', 'crabDead'], ['hart', 'hartDead']];
  function emblems(x, y, s, gap, k = 0.7) { const c = G.ctx; FLAGS.forEach(([id, f], i) => { const X = x + i * gap; if (s[f]) { c.save(); c.translate(X, y); c.scale(k, k); G.emblem(id); c.restore(); } else { c.strokeStyle = 'rgba(236,228,204,0.34)'; c.lineWidth = 1.2; c.beginPath(); c.arc(X, y + 2, 4, 0, 7); c.stroke(); } }); }
  function slotRow(o) {   // o: { n, y, v(정보), on, col, last, cells, act(col), hover(col) }
    const c = G.ctx, { v, y, on } = o, h = 98, x = 60, tx = 330; c.save(); c.globalAlpha *= on ? 1 : 0.62; c.drawImage(seat(v && v.s.bench.room, 290, h, !!v, v ? v.nail : 0), x, y, 290, h); c.restore();
    if (on && o.col === 0) mark(tx - 10, y + 27);
    c.textAlign = 'left'; c.font = disp(v ? T.l + 4 : T.l); c.fillStyle = on ? LIT : v ? MID : DIM; const name = v ? v.room : '아직 아무도 앉지 않은 의자'; c.fillText(name, tx, y + 34); const nw = c.measureText(name).width;
    G.zone(x, y, 840, on ? 62 : h, () => o.act(0), () => o.hover(0));
    if (v) { c.font = body(T.m); c.fillStyle = on ? MID : DIM; const reg = v.stage ? v.stage.name : ''; c.fillText(reg, tx + nw + 14, y + 33); c.textAlign = 'right'; c.fillText(span(v.time), 900, y + 33); c.textAlign = 'left'; const a = on ? 1 : 0.6; c.save(); c.globalAlpha *= a; for (let i = 0; i < v.hp; i++) pod(tx + 7 + i * 12, y + 43, 0, true, false, 0, 0.46); emblems(tx + 22 + Math.max(5, v.hp) * 12 + 14, y + 52, v.s, 25, 0.62); c.restore(); }
    if (on) { let X = tx; const L = o.cells.slice(1); L.forEach(([a, l], i) => { const s = o.col === i + 1; const r = word(l, X + (s ? 22 : 0), y + 88, { size: T.m, body: true, on: s, len: 16, col: a === 'del' ? s ? '#ff9a8c' : 'rgba(255,154,140,0.7)' : null, act: () => o.act(i + 1), hover: () => o.hover(i + 1), lead: 10, pad: G.TOUCH ? 8 : 4 }); X = r.end + 26; }); if (o.last) { c.font = body(T.s); c.fillStyle = DIM; c.textAlign = 'right'; c.fillText('마지막으로 한 칸', 900, y + 88); } }
  }
  function dialog(d, act, hover) {
    const c = G.ctx; road(); pool(200, 150, 560, 230, 0.7); c.textAlign = 'center'; c.font = disp(T.xl); c.fillStyle = LIT; c.fillText(d.text, 480, 226, 800); c.font = body(T.m); c.fillStyle = MID; c.fillText(d.sub, 480, 256, 800);
    c.font = disp(T.l); const W = d.opts.map(([l]) => c.measureText(l).width), gap = 90; let x = 480 - (W[0] + W[1] + gap) / 2; d.opts.forEach(([l], i) => { word(l, x, 314, { on: d.idx === i, col: i ? d.idx === i ? '#ff9a8c' : 'rgba(255,154,140,0.75)' : null, act: () => act(i), hover: () => hover(i), pad: 12 }); x += W[i] + gap; });
  }
  // 업적의 그림: 되도록 게임 속 실물
  const wheel = f => { const c = G.ctx; c.save(); f(c); c.restore(); }, PIC = {
    dash: () => G.item('D'), skills: () => wheel(c => { ['ember', 'glide', 'vine', 'shade'].forEach((k, i) => { c.save(); c.translate(i % 2 ? 9 : -9, i < 2 ? -8 : 9); c.scale(0.8, 0.8); G.skillGlyph(k, 1); c.restore(); }); }),
    warden: () => G.emblem('warden'), owl: () => G.emblem('owl'), keeper: () => G.emblem('keeper'), lord: () => G.emblem('boss'), crab: () => G.emblem('crab'), hart: () => G.emblem('hart'),
    bosses: () => wheel(c => { c.scale(0.42, 0.42); FLAGS.forEach(([k], i) => { const a = -Math.PI / 2 + i * Math.PI / 3; c.save(); c.translate(Math.cos(a) * 30, Math.sin(a) * 30); G.emblem(k); c.restore(); }); }),
    perfect1: () => G.d.at(0, 0, -0.6, () => G.d.mass(G.d.ell(0, 0, 11, 6.4), '#ffd86a', -11, -7, 22, 13, { lw: 1.4, s: 1.6 })), perfect: () => { for (let i = 0; i < 6; i++) G.d.at(0, 0, -Math.PI / 2 + i * Math.PI / 3, () => G.d.mass(G.d.ell(9, 0, 7, 4.4), '#ffd86a', 2, -5, 14, 9, { lw: 1.2, s: 1.2 })); G.d.mass(G.d.ell(0, 0, 4, 4), '#fff3c4', -4, -4, 8, 8, { lw: 1.2, s: 1 }); },
    nail: () => G.d.leaf(-17, 11, -0.62, 40, true), vessels: () => G.item('H'), sigil5: () => G.amulet(0, 0, 14, '1', { col: sigilCol('1') }), sigils: () => G.amulet(0, 0, 14, 'A', {}), hard: () => G.d.at(0, 12, -Math.PI / 2, () => { for (const a of [-0.5, 0, 0.5]) G.d.at(0, 0, a, () => G.d.mass(G.d.blade(26 - Math.abs(a) * 12, 4.4, 0.3), '#c98a96', 0, -4, 24, 8, { lw: 1.3, s: 1.3 })); }),
    all: () => { for (const [x, k] of [[-9, 0.9], [8, 0.8], [0, 1.35]]) G.d.shroom(x, 13, k, 1, 1, 0); }, fast: () => G.d.at(-12, 9, -0.66, () => G.d.mass(G.d.blade(32, 7, 0.55), '#bfe8ff', 0, -7, 32, 14, { lw: 1.4, s: 1.8 })), nodeath: () => { G.d.strokes('#1a2a1c', 4, () => { G.ctx.moveTo(0, 13); G.ctx.quadraticCurveTo(-3, 0, 1, -12); }); G.d.strokes('#7fae62', 2.2, () => { G.ctx.moveTo(0, 13); G.ctx.quadraticCurveTo(-3, 0, 1, -12); }); for (const [y, a] of [[4, -0.5], [-1, Math.PI + 0.5], [-7, -0.7]]) G.d.at(-1, y, a, () => G.d.mass(G.d.blade(13, 4, 0.5), '#9ccc66', 0, -4, 13, 8, { lw: 1.2, s: 1.1 })); },
    trial: () => { const c = G.ctx, st = (x, y, r) => G.d.mass(G.d.poly(Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })), '#ffe9a0', x - r, y - r, r * 2, r * 2, { lw: 1.2, s: 1 }); G.d.strokes('rgba(255,233,160,0.6)', 1.2, () => { c.moveTo(-11, 8); c.lineTo(0, -8); c.lineTo(12, 3); }); st(-11, 8, 5); st(0, -8, 7); st(12, 3, 5); },
    vale: () => { G.ctx.save(); G.d.moon(-5, 1, 9, false, 1); G.d.moon(8, -5, 5, true, 1); G.ctx.restore(); }, cycle: () => { G.d.halo(26, '#ffcf8a', 0.7); G.d.mass(G.d.ell(0, 2, 9, 9), '#ffc46a', -9, -7, 18, 18, { lw: 1.4, s: 2 }); },
    rush: () => scarfEnd('#4fc3b0'), rushgold: () => scarfEnd('#ffd05a'), friends: () => G.figure('blink', 0, 13, 0.9), favors: () => G.d.mass(G.d.poly([[-12, -7], [12, -7], [12, 8], [-12, 8]]), '#fff3d8', -12, -7, 24, 15, { lw: 1.4, s: 1.4 }) || G.d.strokes('rgba(140,96,60,0.9)', 1.3, () => { G.ctx.moveTo(-12, -7); G.ctx.lineTo(0, 2); G.ctx.lineTo(12, -7); }),
    mems: () => { const c = G.ctx; G.d.mass(G.d.ell(0, 0, 12, 12), '#26305c', -12, -12, 24, 24, { lw: 1.5, s: 1.6 }); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0, 0, 11, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(-7, 0, 0, -11); c.fill(); },
    echo: () => { for (const r of [15, 10, 5]) { G.ctx.strokeStyle = G.d.hexA('#9ff0e2', 1 - r / 22); G.ctx.lineWidth = 2; G.ctx.beginPath(); G.ctx.arc(0, 0, r, 0, 7); G.ctx.stroke(); } },
    map: () => { G.d.mass(G.d.poly([[-14, -8], [-5, -11], [5, -8], [14, -11], [14, 8], [5, 11], [-5, 8], [-14, 11]]), '#e2c48c', -14, -11, 28, 22, { lw: 1.4, s: 1.6 }); G.d.strokes('rgba(90,52,28,0.8)', 1.2, () => { const c = G.ctx; c.moveTo(-10, 3); c.quadraticCurveTo(-4, -6, 1, 1); c.quadraticCurveTo(5, 6, 10, -4); }); },
  };
  const scarfEnd = col => { G.d.mass(G.d.poly([[-13, -9], [-2, -13, 11, -8], [7, 0, 13, 9], [6, 8], [3, 12], [-2, 7], [-8, 9], [-8, 0, -13, -9]]), col, -13, -12, 26, 24, { lw: 1.5, s: 2.2 }); };
  const cap = (x, y, h, r, on, lean = 0) => G.d.cap(x, y, h, r, on ? '#7fe6c4' : '#26343a', on ? '#eafff4' : '#3c494c', lean);   // 업적 버섯: 이루면 갓이 켜짐 (번지는 빛은 없음)
  function ach(o) {   // o: { list: [{ id, name, desc, on, hid, p, icon(c) }], i, top, rows, close, pick(i) }
    const c = G.ctx, n = o.list.length, have = o.list.filter(a => a.on).length, step = 32, y0 = 112, Y = road(); head('업적', o.close, `${n}개 가운데 ${have}개`);
    // 길가의 버섯이 업적 하나씩. 이룬 것만 불이 켜져 있고, 나그네는 지금 보는 것 앞에 서 있음
    const at = i => 46 + (i + 0.5) * 868 / n; o.list.forEach((a, i) => { const x = at(i); G.d.shroom(x, Y(x), 0.62 + (i * 7 % 5) * 0.07, a.on ? 1 : 0, a.on ? G.t : 0, i % 2 ? 1 : -1); G.zone(x - 13, 452, 26, 44, () => o.pick(i)); });
    ach.x = ach.x == null ? at(o.i) : ach.x + (at(o.i) - ach.x) * 0.2; const go = at(o.i) - ach.x, run = Math.abs(go) > 3; if (run) ach.f = Math.sign(go); G.d.hero(ach.x, Y(ach.x), 0.98, ach.f || 1, run ? 'run' : 'idle', G.t, { dist: ach.x, blur: 8, nail: G.S ? G.S.nail : 0 });
    for (let r = 0; r < o.rows; r++) {   // 목록: 이름과 설명이 한 줄. 이룬 것 앞에는 그 물건이 놓임
      const i = o.top + r, a = o.list[i]; if (!a) break; const y = y0 + r * step, sel = i === o.i, nm = word(a.hid ? '아직 모르는 일' : a.name, 112, y, { on: sel, bare: true, col: sel ? LIT : a.on ? BONE : DIM, act: () => o.pick(i), hover: () => o.pick(i), lead: 40, pad: 2, max: 246 }); if (sel) mark(100, y - 6, null, 22);
      if (a.on) { c.save(); c.translate(384, y - 7); c.scale(0.72, 0.72); if (PIC[a.id]) PIC[a.id](); else { c.strokeStyle = BONE; c.lineWidth = 1.6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); a.icon(c); c.stroke(); } c.restore(); }
      c.textAlign = 'left'; c.font = body(T.m + 1); c.fillStyle = sel ? LIT : a.on ? BONE : MID; const p = sel && a.p && !a.on && !a.hid ? `${a.p[0]} / ${a.p[1]}` : '', w = p ? c.measureText(p).width + 18 : 0; c.fillText(a.hid ? '아직 못 가 본 곳에 있다' : a.desc, 410, y - 1, 490 - w); if (p) { c.textAlign = 'right'; c.fillStyle = GOLD; c.fillText(p, 900, y - 1); }
    }
    // 줄기: 지금 보는 곳만큼 굵다
    const H = o.rows * step - 8, Y0 = y0 - 16; c.strokeStyle = 'rgba(154,112,80,0.35)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(60, Y0); c.lineTo(60, Y0 + H); c.stroke(); c.strokeStyle = '#9a7050'; c.lineWidth = 6; c.beginPath(); c.moveTo(60, Y0 + H * o.top / n); c.lineTo(60, Y0 + H * Math.min(1, (o.top + o.rows) / n)); c.stroke(); if (G.TOUCH) { G.zone(30, Y0 - 10, 56, H / 2, () => o.pick(Math.max(0, o.i - o.rows))); G.zone(30, Y0 + H / 2, 56, H / 2 + 10, () => o.pick(Math.min(n - 1, o.i + o.rows))); }
  }
  function news(n, e) {   // 업적 알림: 체력 실의 오른쪽 끝에 버섯 갓 하나가 실에 매달려 내려온다. 어둠도 빛도 깔지 않고, 글은 짙은 테두리로 읽힘
    const c = G.ctx, k = ease(e), hud = G.S && !G.TOUCH, L = hud ? strand() : null, x = G.TOUCH ? 610 : clamp(L.x0 + L.W * 0.95, 470, 640), y0 = G.TOUCH ? -2 : L.at(0.95)[1], y = y0 + (G.TOUCH ? 116 : 102) * k, sw = Math.sin(G.t * 2.1) * 0.07 + (1 - k) * 0.5;
    c.save(); c.globalAlpha *= Math.min(1, e * 2); c.translate(x, y0); c.rotate(sw); c.strokeStyle = 'rgba(8,14,16,0.75)'; c.lineCap = 'round'; for (const [w, s] of [[3.6, 'rgba(8,14,16,0.7)'], [1.4, 'rgba(236,228,204,0.85)']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y - y0 - 22); c.stroke(); }
    c.save(); c.translate(0, y - y0); c.scale(1.7, 1.7); G.d.cap(0, 0, 9, 9, '#c4553a', '#e9dcc0', 0); G.d.dots('#f6ead0', [[-4, -11.6, 1.7], [1.8, -13.6, 2], [5.6, -10.4, 1.2]]); c.restore(); c.restore();
    c.save(); c.globalAlpha *= clamp((e - 0.8) * 5); c.textAlign = 'left'; c.lineJoin = 'round'; const X = x + 26, yt = y0 + (G.TOUCH ? 116 : 102), put = (s, yy, f, col, m) => { c.font = f; c.strokeStyle = 'rgba(6,12,14,0.88)'; c.lineWidth = 4.5; c.strokeText(s, X, yy, m); c.fillStyle = col; c.fillText(s, X, yy, m); };
    put(n.name, yt - 8, disp(T.l + 2), LIT, 960 - X - 14); put(n.desc, yt + 14, body(T.m), BONE, 960 - X - 14); c.restore();
  }
  function credits(rows, close_, time) {
    const c = G.ctx; road(); head('제작 정보', close_); rows.forEach(([k, v], i) => { const y = 122 + i * 42; c.textAlign = 'left'; c.font = disp(17); c.fillStyle = MID; c.fillText(k, 60, y, 190); c.font = body(T.m); c.fillStyle = BONE; c.fillText(v, 264, y, 640); });
    // 글 아래를 걸어 지나가는 나그네
    const X = (time * 46) % 1100 - 70; for (const [x, k, l] of [[120, 1.1, -1], [394, 0.8, 1], [610, 1.3, -1], [842, 0.9, 1]]) G.d.shroom(x, roadY(x), k, clamp((X - x) / 40 + 0.5), time, l); G.d.hero(X, roadY(X), 1.2, 1, 'run', time, { dist: time * 46 / 1.2, blur: 8 });
  }
  function hintRow(L, x, y, align = 'left') { const c = G.ctx, P = L.map(([k, l]) => { const kw = G.keyW(k); c.font = body(T.s); return [k, l, kw, c.measureText(l).width]; }), W = P.reduce((a, p) => a + p[2] + p[3] + 6, 0) + (P.length - 1) * 18; let X = align === 'right' ? x - W : align === 'center' ? x - W / 2 : x; for (const [k, l, kw, lw] of P) { G.keycap(X, y, k); c.font = body(T.s); c.textAlign = 'left'; c.fillStyle = MID; c.fillText(l, X + kw + 6, y + 4); X += kw + 6 + lw + 18; } return W; }

  // ───────────── 타이틀 ─────────────
  function title(items, sel, act, hover) {
    const c = G.ctx, x = 76; c.textAlign = 'left'; c.shadowColor = 'rgba(2,8,10,0.85)'; c.shadowBlur = 14 * G.RS; c.fillStyle = '#f6eed6'; c.font = disp(92); c.fillText('포자의 숲', x - 4, en() ? 150 : 164); c.font = disp(T.l); c.fillStyle = 'rgba(246,238,214,0.9)'; c.fillText('달이 지지 않는 밤', x + 4, 202); c.shadowBlur = 0;
    let y = 274; const step = G.TOUCH ? 48 : 36; items.forEach((o, i) => { const first = !i, n = first ? T.xl : T.l; c.shadowColor = 'rgba(2,8,10,0.9)'; c.shadowBlur = 8 * G.RS; const r = word(o.label, x + 26, y, { size: n, on: i === sel, len: 30, act: () => act(i), hover: () => hover(i), pad: (step - 25) / 2 }); c.shadowBlur = 0;
      if (o.sub) { c.font = body(T.m); c.fillStyle = MID; c.shadowBlur = 8 * G.RS; c.fillText(o.sub, x + 27, y + 24); c.shadowBlur = 0; const w = c.measureText(o.sub).width; if (o.side) for (const d of [-1, 1]) G.zone(d < 0 ? x + 10 : x + 27 + w / 2, y + 7, w / 2 + 17, 24, () => { hover(i); o.side(d); }, () => hover(i)); }
      y += first ? step + (o.sub ? 24 : 8) : step; });
    if (!G.TOUCH) hintRow([[G.PF.sys('move'), '고르기'], [G.PF.sys('ok'), '정하기']], x + 26, 506);
  }

  // ───────────── 결과: 숲을 다녀온 이야기 ─────────────
  function results(o) {   // o: { res, E, S, opts, sel, on(i): 문양이 켜짐, act(i), hover(i) }
    const c = G.ctx, { res, E, S } = o, a = k => clamp((res - k) / 0.7), A0 = [326, 112], A1 = [986, 60], at = u => [A0[0] + (A1[0] - A0[0]) * u, A0[1] + (A1[1] - A0[1]) * u + Math.sin(u * Math.PI) * 74];
    c.save(); c.globalAlpha = a(0); const ln = ease(res / 1.6); c.strokeStyle = 'rgba(240,236,214,0.8)'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(...at(ln * i / 40)); c.stroke();
    E.bosses.forEach(([name, done, id], i) => { const u = 0.12 + i * 0.148, [x, y] = at(u), k = clamp((res - 0.9 - i * 0.22) / 0.35), sw = Math.sin(G.t * 1.2 + i) * 0.05; if (k <= 0) return; if (done && k >= 1) o.on(i); c.save(); c.globalAlpha = k; c.translate(x, y); c.rotate(sw); c.strokeStyle = 'rgba(240,236,214,0.7)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, done ? 18 : 26); c.stroke(); if (done) { c.translate(0, 36); const z = 1.45 + 0.5 * (1 - ease(k)); c.scale(z, z); G.emblem(id); } else { c.beginPath(); c.arc(0, 31, 5, 0, 7); c.stroke(); } c.restore(); });
    pool(400, 222, 480, 118, 0.62 * a(0.2)); c.textAlign = 'left'; c.globalAlpha = a(0.2); c.font = disp(T.xl); c.fillStyle = LIT; c.fillText('흰 사슴이 잠들었다', 420, 252);
    const m = S.deaths, eng = en(), t1 = eng ? m ? `You walked for ${span(S.time)} and fell ${m === 1 ? 'once' : m === 2 ? 'twice' : m + ' times'}.` : `You walked for ${span(S.time)} and never fell.` : m ? `${span(S.time)}을 걸었고, ${m > 10 ? m + '번' : times(m) + ' 번'} 쓰러졌다.` : `${span(S.time)}을 걸었고, 한 번도 쓰러지지 않았다.`, t2 = !E.cs.got ? eng ? `All ${E.cs.total} hidden things are still out there.` : `숨은 것 ${E.cs.total}개는 아직 숲에 있다.` : eng ? `You found ${E.cs.got} of ${E.cs.total} hidden things.` : `숨은 것 ${E.cs.total}개 중 ${E.cs.got}개를 찾았다.`;
    c.font = body(17); c.fillStyle = BONE; c.globalAlpha = a(0.9); c.fillText(t1 + (E.newTime ? eng ? ' Your quickest yet.' : ' 이제까지 가장 빠른 걸음이었다.' : ''), 420, 284, 520); c.globalAlpha = a(1.5); c.fillText(t2, 420, 310, 520);
    c.globalAlpha = a(2.1); c.fillStyle = MID; c.font = body(T.m); c.fillText(E.full ? '이제 숲에 불 꺼진 갓은 하나도 없다.' : '아직 꺼진 갓이 남아 있다. 숲은 기다릴 것이다.', 420, 335, 520);
    c.globalAlpha = a(2.4); c.font = disp(T.l); const ws = o.opts.map(([, l]) => c.measureText(l).width), gap = 72; let X = 480 - (ws.reduce((p, v) => p + v, 0) + gap * (ws.length - 1)) / 2; o.opts.forEach(([, l], i) => { word(l, X, 504, { on: i === o.sel, act: res > 0.9 ? () => o.act(i) : null, hover: () => o.hover(i), pad: 10 }); X += ws[i] + gap; });
    c.restore();
  }

  // 새 여정: 결과 화면의 달에서 이어진 실. 왼쪽에는 가져가는 것이 아직 매여 있고, 실이 풀린 자리 아래 길에는 두고 가는 것이 떨어져 있다
  function cycle(o) {   // o: { t, title, keepT, keep, leaveT, leave, lines, kept: [그림…], left: [그림…], sel, opts, act(i), hover(i) }
    const c = G.ctx, t = o.t, Y = road(), x0 = 96, y0 = 74, X1 = 600, at = u => [x0 + (X1 - x0) * u, y0 + 26 * u + Math.sin(u * Math.PI) * 34];
    c.save(); c.translate(x0 - 20, y0 - 8); G.d.moon(0, 0, 34, false, t); c.restore();
    c.lineCap = 'round'; c.strokeStyle = 'rgba(240,236,214,0.8)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 3; i <= 40; i++) c.lineTo(...at(i / 40)); c.stroke();
    { const [x, y] = at(1); c.lineWidth = 1.1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 14 + i * 4, y + 4 + i * 3, x + 6 + i * 9 + Math.sin(t * 1.4 + i) * 3, y + 24 + i * 8, x + 20 + i * 8 + Math.sin(t * 1.1 + i) * 5, y + 38 + i * 13); c.stroke(); } }   // 풀린 끝
    const kept = [...o.kept.filter(Boolean), () => G.item('D'), () => G.item('W')]; kept.forEach((f, i) => { const u = 0.2 + i * 0.14, [x, y] = at(u); c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.2 + i) * 0.05); c.strokeStyle = 'rgba(240,236,214,0.7)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 24 + (i % 2) * 10); c.stroke(); c.translate(0, 44 + (i % 2) * 10); f(); c.restore(); });
    const left = [() => { c.save(); c.scale(1.5, 1.5); pod(0, -14, 0.5, true, false, 0); c.restore(); }, ...['ember', 'glide', 'vine', 'shade'].map(k => () => { c.save(); c.scale(1.25, 1.25); G.skillGlyph(k, 0.4); c.restore(); }), ...o.left, () => { for (const [x, y, s] of [[-10, 3, 1], [4, 5, 0.8], [-2, -6, 0.9]]) { c.save(); c.translate(x, y); c.scale(s, s); G.d.mass(G.d.poly([[0, -9], [7, -1], [0, 10], [-7, -1]]), GOLD, -7, -9, 14, 19, { lw: 1.3, s: 1.5 }); c.restore(); } }];
    left.forEach((f, i) => { const x = 584 + i * 50 + (i % 3) * 5; G.ctx.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(x, Y(x) + 1, 18, 4, 0, 0, 7); c.fill(); c.save(); c.translate(x, Y(x) - 14); c.rotate([0.2, -0.3, 0.14, 0.4, -0.2, 0.1, 0][i % 7]); f(); c.restore(); });
    c.textAlign = 'left'; c.font = disp(T.xl); c.fillStyle = LIT; c.fillText(o.title, 60, 254); c.font = body(16); c.fillStyle = BONE; let y = 286; for (const s of o.lines) for (const l of G.wrap(s, 760)) { c.fillText(l, 60, y); y += 24 * K(15); }
    y += 14; const row = (h, s) => { c.font = disp(T.l); c.fillStyle = BONE; c.fillText(h, 60, y); const w = c.measureText(h).width; c.font = body(T.m); c.fillStyle = MID; c.fillText(s, 60 + Math.max(100, w + 20), y - 1, 730); y += 30; }; row(o.keepT, o.keep); row(o.leaveT, o.leave);
    y = Math.max(434, Math.min(450, y + 14)); let x = 84; o.opts.forEach((l, i) => { const r = word(l, x, y, { size: 24, on: o.sel === i, act: () => o.act(i), hover: () => o.hover(i), pad: 10 }); x = r.end + 66; });
  }

  // 어둠 위에서 쓰던 색 → 종이 위의 먹색
  const ONPAPER = { '#fff': INK.hot, [BONE]: INK.fg, 'rgba(236,228,204,0.68)': INK.mid }, inkOf = col => ONPAPER[col] || (/^#[b-f]/.test(col) ? '#7a3b12' : col);
  window.UIK = { attach(g) { G = g; }, root, road, rest, inkOf, T, INK, BONE, MID, DIM, LIT, plain, pool, soil, paper, branch, mark, word, list, close, rich, hud, hudNear, budAt, popup, bench, pause, head, value, slotRow, dialog, ach, news, credits, hintRow, title, results, cycle, span, sigilCol, pod, disp, body, clamp, ease, rnd };
})();

// ═════════════ 영어 ═════════════
(window.MORE_EN ||= []).push({
  '아직 만나지 못했다': 'Not met yet', '{}, {}, 맞음 {}': '{0}, {1}, hit {2} times', '아직 모르는 곳': 'Somewhere unknown',
  '[dash] 바람처럼 내닫는다. 공중에서도 한 번 된다.': '[dash] Dash. It works once in the air, too.', '벽에 붙어 [jump] 누르면 벽을 차고 오른다.': 'Cling to a wall and press [jump] to kick off it.', '꼬투리가 하나 더 열렸다.': 'One more seedpod has opened.',
  '공중에서 [jump] 한 번 더 누르면 다시 뛴다.': 'Press [jump] again in the air to jump a second time.', '[skill] 마른 것은 타고, 화로는 켜진다.': '[skill] Dry things burn. Braziers light.', '공중에서 [jump] 누르고 있으면 갓을 펴고 천천히 내려온다.': 'Hold [jump] in the air to open your cap and drift down.',
  '별 고리가 빛날 때 [skill] 누르면 고리로 날아간다.': 'When a star ring glows, [skill] pulls you to it.', '[shade] 빛과 그림자를 맞바꾼다. 그 순간엔 맞지 않는다.': '[shade] Swap light and shadow. Nothing can hit you as they turn.', '불씨가 더 뜨거워지고, 달그림자가 빨리 돌아온다.': 'Your embers burn hotter, and Moonshade comes back sooner.',
  '문양 꽂을 자리가 하나 늘었다.': 'You can set one more sigil.', ', 지금 여기': ', you are here', '지금 여기': 'you are here', '한 장으로': 'All on one sheet', '방 {}곳 중 {}곳, 숨은 것 {}개 중 {}개': '{1} of {0} rooms, {3} of {2} hidden things', '완벽하게 피한 큰 기술 {} / {}': 'Great attacks dodged perfectly {0} / {1}',
  '이야기와 규칙, 그림, 소리를 모두 이 게임을 위해 새로 만들었습니다': 'Story, rules, art and sound were all made new for this game', '캐릭터, 보스, 화면': 'Characters, bosses, screens', '음악과 효과음': 'Music and sound', '송명, 고운돋움, Noto Sans (SIL 오픈 글꼴 라이선스, assets/fonts)': 'Song Myung, Gowun Dodum, Noto Sans (SIL Open Font License, assets/fonts)',
  '빼면 자리가 빈다': 'Take it out to free the space', '목도리 {}칸': 'Takes {0} on the scarf', '{}칸이 필요하다': 'Needs {0} free', '자리를 차지하지 않는다': 'Takes no space', '결정 {}개를 갈아 날을 세운다. 칼이 한 단계 세진다.': 'Grind {0} crystals into the edge. The blade gets one step stronger.', '쉬어 본 다른 휴식처로 뿌리를 타고 간다.': 'Ride the roots to another haven you have rested at.',
  '몸이 낫고, 여기까지 저장되었다.': 'You are healed, and your journey is saved up to here.', '몸이 낫고, 여기까지 저장되었다. 문양을 찾으면 이 가지에 걸린다.': 'You are healed, and your journey is saved. Sigils you find will hang on this branch.', '빼기': 'Take out', '꽂기': 'Set', '정하기': 'Confirm',
  '아직 아무도 앉지 않은 의자': 'No one has sat here yet', '{}개 가운데 {}개': '{1} of {0}', '아직 모르는 일': 'Not known yet', '아직 못 가 본 곳에 있다': "Somewhere you haven't been yet", '달이 지지 않는 밤': 'The night the moon would not set', '아직 꺼진 갓이 남아 있다. 숲은 기다릴 것이다.': 'Some caps are still dark. The forest will wait.', '넘기기': 'Turn', '다른 갈래': 'Other pages', '듣기': 'Listen', '원래 곡': 'Original track', '바꾸기 ': 'Change',
  '화로 문에는 밑불이 둘 든다. 하나는 재 너머 풀무에, 하나는 옹기골 아랫가마에 있다': 'The hearth door takes two bedfires. One is past the ash, one in the lower kiln', '겹달 문에는 반달이 둘 든다. 하나는 별자리 사이에, 하나는 골짜기 바닥에 있다': 'The twin-moon door takes two half-moons. One is among the stars, one on the valley floor',
  '처음이라면 이쯤에서': 'A good place to start', '방향키와 Z X C': 'Arrows and Z X C', '기술이 있어야 하는 곳': 'Needs a skill', '갈림길 문의 열쇠': 'Key for a crossroads door', '전체 음량': 'Overall volume', '한쪽 소리': 'Mono sound', '두 귀에 같은 소리가 들려요': 'Both ears hear the same sound', '게임 속도': 'Game speed', '느리게 하면 피할 틈이 늘어나요': 'Slower gives you more time to dodge', '조금 느리게': 'A little slower', '느리게': 'Slower', '이 키를 쓰던 동작은 이제': 'The action that had it is now', '{} 단추': '{0} button', '{}. 기억 목도리를 얻었다': '{0}. You got the memory scarf',
  // 숫자를 말로 붙인 문장은 ui.js가 두 언어로 따로 만듦 (아래는 검사용 짝)
  '열 스물 서른 마흔 쉰 예순 일흔 여든 아흔/ 한 두 세 네 다섯 여섯 일곱 여덟 아홉': 'ten twenty thirty', '스무': 'twenty', '번': 'times', '{}을 걸었고, {} 쓰러졌다.': 'You walked for {0} and fell {1}.', '숨은 것 {}개는 아직 숲에 있다.': 'All {0} hidden things are still out there.', '{}시간 {}분': '{0} hours {1} minutes', '{}분': '{0} minutes', '{}을 걸었고, {} 번 쓰러졌다.': 'You walked for {0} and fell {1} times.', '{}을 걸었고, 한 번도 쓰러지지 않았다.': 'You walked for {0} and never fell.', '숨은 것 {}개 중 {}개를 찾았다.': 'You found {1} of {0} hidden things.', '이제까지 가장 빠른 걸음이었다.': 'Your quickest yet.',
});
