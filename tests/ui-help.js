// 화면 검사 도우미 (tests/parts/ui.js가 페이지에 넣어 씀): 마우스 누르기·올리기, 한 프레임에 그린 글의 자리 모으기
module.exports = () => {
  const g = window.__game, cv = g.canvas, ev = (type, x, y) => { const c = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: c.left + x / 960 * c.width, clientY: c.top + y / 540 * c.height })); };
  cv.setPointerCapture = () => {};   // 지어낸 포인터라 붙잡을 수 없음
  const U = window.UT = {
    draw(n = 2) { for (let i = 0; i < n; i++) g.render(U.t += 1 / 30); }, t: 900,
    mid: z => [z.x + z.w / 2, z.y + z.h / 2],
    click(x, y) { ev('pointerdown', x, y); ev('pointerup', x, y); }, move(x, y) { ev('pointermove', x, y); },
    // 이 글자가 그려진 자리를 누름
    press(label) { const r = U.texts().find(t => t.s.trim() === label); if (!r) return false; U.click(r.x + r.w / 2, r.y + r.h / 2); return true; },
    over(label) { const r = U.texts().find(t => t.s.trim() === label); if (!r) return false; U.move(r.x + r.w / 2, r.y + r.h / 2); return true; },
    // 마지막 한 프레임에 화면에 그린 글: [{ s, x, y, w, h, a }] (960×540 자리)
    texts() {
      const p = CanvasRenderingContext2D.prototype, was = p.fillText, out = []; U.draw(1);
      p.fillText = function (s, x, y, max) {
        if (this.canvas === cv && String(s).trim()) { const m = this.measureText(s), k = max && m.width > max ? max / m.width : 1, w = m.width * k, M = this.getTransform(), S = cv.width / 960, X = x - (this.textAlign === 'center' ? w / 2 : this.textAlign === 'right' ? w : 0), q = [[X, y - m.actualBoundingBoxAscent], [X + w, y + m.actualBoundingBoxDescent]].map(([a, b]) => [(M.a * a + M.c * b + M.e) / S, (M.b * a + M.d * b + M.f) / S]);
          out.push({ s: window.L10N.t(String(s)), x: q[0][0], y: q[0][1], w: q[1][0] - q[0][0], h: q[1][1] - q[0][1], a: this.globalAlpha, col: this.fillStyle }); }
        return was.apply(this, arguments);
      };
      try { U.draw(1); } finally { p.fillText = was; } return out;
    },
    // 화면 밖으로 나갔거나 서로 겹친 글
    bad(list = U.texts(), o = {}) {
      const L = list.filter(t => t.a > 0.35 && t.w > 3), out = []; for (const t of L) if (!o.scroll && (t.x < -2 || t.y < -4 || t.x + t.w > 962 || t.y + t.h > 543)) out.push('밖: ' + t.s);
      L.forEach((a, i) => L.slice(i + 1).forEach(b => { if (a.s === b.s) return; const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2 && h > 2.5) out.push(`겹침: ${a.s} / ${b.s}`); })); return out;
    },
    bench(id, o) { const b = window.WORLD.rooms[id].ents.find(e => e.type === 'R'); H.setup(id, b.x, b.y, o); g.frames(20); H.tap('up'); U.draw(2); },
  };
};
