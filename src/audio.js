// 포자의 숲 — 사운드 & 음악 (음원 파일 없이 전부 계산해서 만듦)
//
// 구조
//   LAB        악기·효과음·잔향을 "계산으로 연주"하는 곳. 현은 물리 모델(Karplus-Strong), 건반·종은 진동 모드의 합,
//              피리·현악·관악은 숨·활의 세기와 떨림까지 악구 단위로 이어서 그림. 웹 워커에서 돌아 게임이 버벅이지 않음.
//   SCORE      곡 데이터: 화음 · 가락 · 편성 (모두 이 게임을 위해 새로 쓴 오리지널)
//   compile    악보 → 음 목록 (성부 진행, 사람이 연주하듯 흔들리는 박자와 세기, 반복할 때마다 달라지는 악기와 꾸밈음)
//   엔진       음 목록을 조금씩 앞서 예약. 층(싸움·분노·휴식)의 크기를 상황에 맞게 바꿈
//   믹스 표    tests/mix.js로 재서 맞춘 크기
(function () {
  'use strict';

  // ═════════════ LAB: 소리 계산 (워커와 본문 양쪽에서 쓰므로 바깥 변수를 쓰지 않음) ═════════════
  function LAB() {
    const TAU = Math.PI * 2, mtof = m => 440 * Math.pow(2, (m - 69) / 12), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
    const rng = s => { let a = (Math.imul(s | 0, 0x9E3779B1) ^ 0x5bd1e995) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };
    const F32 = Float32Array;

    // ── 거르개 ──
    function coef(type, f, q, sr, db = 0) {
      const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b, a;
      if (type === 'lp') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
      else if (type === 'hp') { b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
      else if (type === 'bp') { b = [al, 0, -al]; a = [1 + al, -2 * c, 1 - al]; }
      else { const A = Math.pow(10, db / 40); b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; }
      return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
    }
    function biq(x, type, f, q, sr, db, out = x, gain = 1, add = false) {
      const [b0, b1, b2, a1, a2] = coef(type, f, q, sr, db); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; out[i] = add ? out[i] + y * gain : y * gain; }
      return out;
    }
    // 울림통: 원래 소리에 공명 몇 개를 더함
    function body(x, list, dry, sr) {
      const o = new F32(x.length); for (let i = 0; i < x.length; i++) o[i] = x[i] * dry;
      for (const [f, q, g] of list) biq(x, 'bp', f, q, sr, 0, o, g, true);
      return o;
    }
    // 가장 큰 80ms의 크기를 재서 고르게 (아주 낮은 소리는 덜 셈)
    function loud(chs, sr) {
      const w = sr * 0.08 | 0, h = w >> 2, k = 1 - Math.exp(-TAU * 110 / sr); let best = 0; const sq = new F32(chs[0].length);
      for (const c of chs) { let lp = 0; for (let i = 0; i < c.length; i++) { lp += (c[i] - lp) * k; const v = c[i] - lp; sq[i] += v * v / chs.length; } }
      const cum = new Float64Array(sq.length + 1); for (let i = 0; i < sq.length; i++) cum[i + 1] = cum[i] + sq[i];
      for (let s = 0; s < sq.length; s += h) best = Math.max(best, (cum[Math.min(sq.length, s + w)] - cum[s]) / w);
      return Math.sqrt(best);
    }
    function norm(chs, sr, target) { const g = target / (loud(chs, sr) + 1e-9); for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= g; return chs; }
    function tail(x, sr, sec) { const n = Math.min(x.length, sr * sec | 0); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; }

    // ── 진동 모드: [비율, 크기, 60dB 줄어드는 시간] ──
    function modes(out, sr, t0, f, list, amp, R, wob = 0) {
      const s0 = Math.max(0, t0 * sr | 0);
      for (const [r, a, t60] of list) {
        const ff = f * r * (1 + (R() - 0.5) * wob); if (ff > sr * 0.45) continue;
        const d = Math.pow(10, -3 / (sr * t60)), w = TAU * ff / sr, k = 2 * d * Math.cos(w), d2 = d * d;
        let y1 = 0, y2 = -Math.sin(w) / d * amp * a * (0.9 + R() * 0.2), n = Math.min(out.length, s0 + sr * t60 * 1.15 | 0);
        for (let i = s0; i < n; i++) { const y = k * y1 - d2 * y2; y2 = y1; y1 = y; out[i] += y; }
      }
    }
    // 움직이는 거르개를 지난 바람 소리. shape(u) 0~1 구간의 크기, freq(u) 가운데 높이
    function wind(out, sr, t0, dur, freq, q, amp, shape, R, type = 'bp') {
      const s0 = t0 * sr | 0, n = dur * sr | 0; let ic1 = 0, ic2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, e = 0, e1 = shape(0) * amp, k = 1 / q;
      for (let i = 0; i < n && s0 + i < out.length; i++) {
        if (i % 32 === 0) { const u = i / n; g = Math.tan(Math.PI * Math.min(freq(u), sr * 0.45) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; e = e1; e1 = shape(Math.min(1, u + 32 / n)) * amp; }
        const v0 = R() * 2 - 1, v3 = v0 - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const y = type === 'bp' ? v1 * k : type === 'lp' ? v2 : v0 - k * v1 - v2;
        out[s0 + i] += y * (e + (e1 - e) * (i % 32) / 32);
      }
    }
    // 쿵: 음이 미끄러져 내리는 낮은 울림
    function thump(out, sr, t0, f0, f1, dur, amp, tau = 0.25) {
      const s0 = t0 * sr | 0, n = dur * 1.6 * sr | 0; let ph = 0;
      for (let i = 0; i < n && s0 + i < out.length; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / (dur * tau)); ph += TAU * f / sr; out[s0 + i] += Math.sin(ph) * amp * Math.exp(-4.2 * t / dur) * Math.min(1, t * 700) * Math.min(1, (n - i) / (sr * 0.01)); }
    }

    // ── 뜯는 현: 한 주기의 파형이 줄을 돌며 조금씩 닳는다 ──
    function string(out, sr, t0, f, o, amp, R) {
      const P = sr / f, w = TAU * f / sr, t60 = o.t60 * Math.pow(220 / f, 0.35), g0 = Math.pow(10, -3 * P / (sr * t60)), fh = 3000, gh = Math.pow(10, -3 * P / (sr * o.th));
      const q = Math.min(0.249, (1 - Math.min(1, gh / g0) ** 2) / (4 * Math.sin(Math.PI * fh / sr) ** 2)), s = (1 - Math.sqrt(1 - 4 * q)) / 2;
      const g = Math.min(0.99995, g0 / Math.sqrt(1 - 4 * s * (1 - s) * Math.sin(w / 2) ** 2)), pd = Math.atan2(s * Math.sin(w), 1 - s + s * Math.cos(w)) / w;
      const D = P - pd, L = Math.max(1, Math.floor(D - 0.3)), fr = D - L, a = (1 - fr) / (1 + fr), n = out.length - (t0 * sr | 0), s0 = t0 * sr | 0;
      const line = new F32(n), H = Math.min(48, 0.42 * sr / f | 0), ex = Math.ceil(P), exc = new F32(ex);
      for (let h = 1; h <= H; h++) { const am = Math.abs(Math.sin(h * Math.PI * o.pos)) / Math.pow(h, o.tilt) * Math.exp(-h * f / o.bright) * (0.85 + R() * 0.3) * (R() < 0.5 ? -1 : 1); for (let i = 0; i < ex; i++) exc[i] += am * Math.sin(TAU * h * i / P); }
      let x1 = 0, f1 = 0, y1 = 0;
      for (let i = 0; i < n; i++) { const x = i >= L ? line[i - L] : 0, fl = (1 - s) * x + s * x1; x1 = x; const y = a * fl + f1 - a * y1; f1 = fl; y1 = y; const v = g * y + (i < ex ? exc[i] : 0); line[i] = v; out[s0 + i] += v * amp; }
    }

    // ── 한 번 치고 마는 악기들: (높이, 씨앗) → 소리 ──
    const secOf = (m, a, b) => clamp(a * Math.pow(2, (60 - m) / 24), b, a * 1.4);
    // 손톱·채가 닿는 순간: 아주 짧은 부딪힘 몇 개
    function nail(x, sr, t, f, amp, R) { modes(x, sr, t, f * (0.94 + R() * 0.12), [[1, 0.4, 0.012], [1.37, 0.34, 0.009], [1.81, 0.26, 0.007], [2.3, 0.18, 0.006]], amp, R, 0.06); wind(x, sr, t, 0.007, () => f * 1.3, 0.7, amp * 0.9, u => (1 - u) ** 2, R); }
    const HIT = {
      // ── 지역의 얼굴이 되는 악기 ──
      dulcimer(m, R) { const sr = 44100, x = new F32(secOf(m, 2.6, 1.2) * sr | 0), f = mtof(m), o = { t60: 3.2, th: 1.1, pos: 0.11, tilt: 0.95, bright: 11000 }; for (const [t, d, a] of [[0.001, 1, 0.5], [0.0025, 1.0016, 0.45], [0.004, 0.9987, 0.4]]) string(x, sr, t, f * d, o, a, R); nail(x, sr, 0, 4400, 0.7, R); modes(x, sr, 0, 310, [[1, 0.3, 0.05], [1.9, 0.2, 0.03]], 1, R, 0.05); return [sr, body(x, [[240, 2, 0.4], [700, 2, 0.35], [2600, 1.5, 0.3]], 0.75, sr)]; },   // 채로 치는 쇠줄
      zither(m, R) {   // 명주실을 뜯고 왼손으로 흔듦(농현)
        const sr = 44100, n = secOf(m, 2.3, 1.2) * sr | 0, x = new F32(n), f = mtof(m); string(x, sr, 0.002, f, { t60: 2.3, th: 0.42, pos: 0.09, tilt: 0.85, bright: 9000 }, 1, R); nail(x, sr, 0, 3000, 0.45, R); const y = body(x, [[190, 3, 0.5], [420, 3, 0.55], [980, 2.5, 0.4], [2700, 2, 0.3]], 0.6, sr), z = new F32(n), w = TAU * (4.6 + R()) / sr, D = 0.0125 / w;
        for (let i = 0; i < n; i++) { const p = i - D * Math.min(1, Math.max(0, i / sr - 0.16) * 3) * (1 - Math.cos(w * Math.max(0, i - 0.16 * sr))), j = Math.max(0, p | 0); z[i] = y[j] + ((y[j + 1] || 0) - y[j]) * (p - j); } return [sr, z];
      },
      jaw(m, R) { const sr = 32000, x = new F32(0.95 * sr | 0), f = mtof(m), a = 520 + R() * 180, b = 1700 + R() * 700; voice(x, sr, 0, 0.9, { f: () => f, F: [[glide(a, b, a * 1.2), 11, 1.6], [glide(a * 2.6, b * 1.7, a * 2.8), 9, 0.6], [4300, 5, 0.25]], jit: 0.002, br: 0.03, env: u => Math.min(1, u * 90) * Math.exp(-3.4 * u) * (1 - u), soft: 0.95, dry: 0.12 }, 1.4, R); nail(x, sr, 0, 3100, 0.5, R); return [sr, x]; },   // 입에 물고 튕기는 쇠혀
      cap(m, R) { const sr = 32000, x = new F32(0.5 * sr | 0), f = mtof(m || 45); thump(x, sr, 0, f * 1.5, f * 0.9, 0.2, 1, 0.3); modes(x, sr, 0, f * 2.6, [[1, 0.3, 0.07], [1.6, 0.2, 0.05]], 1, R, 0.05); wind(x, sr, 0, 0.02, () => 2600, 0.7, 1.1, u => (1 - u) ** 2, R); wind(x, sr, 0.012, 0.2, u => 3600 - 1800 * u, 0.8, 0.45, u => (1 - u) ** 2, R); return [sr, x]; },   // 마른 버섯 갓: 폭 꺼지며 포자가 샘
      bronze(m, R) { const sr = 44100, x = new F32(0.8 * sr | 0), f = mtof(m || 55); modes(x, sr, 0, f, [[1, 0.9, 0.5], [1.004, 0.5, 0.45], [2.02, 0.7, 0.3], [2.74, 0.55, 0.2], [4.1, 0.4, 0.13], [5.43, 0.3, 0.09], [8.2, 0.2, 0.05]], 1, R, 0.003); thump(x, sr, 0, f * 0.8, f * 0.5, 0.09, 0.8); nail(x, sr, 0, 3600, 0.7, R); return [sr, x]; },   // 손으로 막고 치는 청동 종
      char(m, R) { const sr = 32000, x = new F32(0.55 * sr | 0), f = mtof(m || 50); thump(x, sr, 0, f * 1.4, f * 0.8, 0.13, 1, 0.2); modes(x, sr, 0, f * 3.1, [[1, 0.6, 0.09], [1.47, 0.5, 0.07], [2.31, 0.4, 0.05], [3.8, 0.25, 0.03]], 1, R, 0.05); nail(x, sr, 0, 3000, 0.8, R); for (let k = 0; k < 7; k++) modes(x, sr, 0.03 + R() * R() * 0.4, 2200 + R() * 4000, [[1, 0.4, 0.012], [1.6, 0.25, 0.008]], 0.4 + R() * 0.5, R, 0.1); return [sr, x]; },   // 달군 숯덩이: 딱 갈라지고 불티가 튐
      icedrum(m, R) { const sr = 44100, x = new F32(0.9 * sr | 0), f = mtof(m || 48); thump(x, sr, 0, f * 4.2, f, 0.3, 1, 0.14); thump(x, sr, 0.004, f * 11, f * 2.6, 0.22, 0.3, 0.12); modes(x, sr, 0, f * 5.3, [[1, 0.24, 0.16], [1.83, 0.18, 0.11], [3.1, 0.12, 0.06]], 1, R, 0.02); wind(x, sr, 0, 0.012, () => 5200, 0.8, 1.1, u => (1 - u) ** 2, R); return [sr, x]; },   // 언 호수: 튕기며 가라앉는 울림
      log(m, R) { const sr = 32000, x = new F32(0.6 * sr | 0), f = mtof(m || 60); modes(x, sr, 0.001, f, [[1, 1, 0.42], [1.51, 0.3, 0.2], [2.74, 0.4, 0.13], [5.3, 0.26, 0.06], [8.8, 0.16, 0.035]], 1, R, 0.004); nail(x, sr, 0, 2700, 0.6, R); return [sr, x]; },   // 속 판 통나무
      waterdrum(m, R) { const sr = 32000, x = new F32(0.9 * sr | 0), f = mtof(m || 45); thump(x, sr, 0, f * 0.82, f * 1.12, 0.45, 1, 0.5); modes(x, sr, 0, f * 2.1, [[1, 0.4, 0.2], [1.7, 0.25, 0.12]], 1, R, 0.02); for (let k = 0; k < 4; k++) { const g = 520 + R() * 900; thump(x, sr, 0.02 + R() * 0.16, g, g * 1.7, 0.05, 0.16, 0.9); } wind(x, sr, 0, 0.03, () => 2400, 0.8, 0.7, u => (1 - u) ** 2, R); wind(x, sr, 0.004, 0.12, u => 4200 + 1500 * u, 1, 0.16, u => (1 - u) ** 2, R); return [sr, x]; },   // 물을 담은 북
      musicbox(m, R) { const sr = 44100, x = new F32(secOf(m, 2.2, 1.3) * sr | 0), f = mtof(m), k = Math.sqrt(900 / f); modes(x, sr, 0.004, f, [[1, 1, 1.9 * k], [1.0009, 0.3, 1.5 * k], [2.01, 0.12, 0.8 * k], [6.27, 0.2, 0.3], [9.4, 0.08, 0.1]], 1, R, 0.0008); nail(x, sr, 0, 7000, 0.4, R); wind(x, sr, 0, 0.003, () => 3000, 1, 0.3, u => 1 - u, R); return [sr, x]; },   // 태엽 빗살
      bowl(m, R) { const sr = 32000, x = new F32(3.4 * sr | 0), f = mtof(m); modes(x, sr, 0.001, f, [[1, 1, 3.3], [1.0035, 0.8, 3.1], [2.71, 0.5, 2], [2.722, 0.35, 1.8], [5.05, 0.3, 1.1], [7.9, 0.2, 0.6], [11.3, 0.1, 0.3]], 1, R, 0.0004); nail(x, sr, 0.003, 3900, 0.55, R); const a = 0.003 * sr | 0; for (let i = 0; i < a; i++) x[i] *= i / a; return [sr, x]; },   // 놋쇠 주발
      harp(m, R) { const sr = 44100, x = new F32(secOf(m, 2.6, 1.1) * sr | 0); string(x, sr, 0.002, mtof(m), { t60: 3.6, th: 0.95, pos: 0.23, tilt: 1.12, bright: 9500 }, 1, R); nail(x, sr, 0, 4200, 0.75, R); return [sr, body(x, [[190, 2, 0.5], [420, 2.5, 0.4], [950, 2, 0.25]], 0.8, sr)]; },
      lute(m, R) { const sr = 44100, x = new F32(secOf(m, 2, 0.9) * sr | 0), f = mtof(m), o = { t60: 2.4, th: 0.62, pos: 0.15, tilt: 0.95, bright: 10500 }; string(x, sr, 0.002, f, o, 0.6, R); string(x, sr, 0.006 + R() * 0.006, f * 1.0022, o, 0.5, R); nail(x, sr, 0, 5200, 0.6, R); return [sr, body(x, [[130, 3, 0.7], [260, 3, 0.7], [610, 3, 0.4], [1800, 2, 0.2]], 0.7, sr)]; },
      bass(m, R) { const sr = 32000, x = new F32(1.9 * sr | 0); string(x, sr, 0.003, mtof(m), { t60: 1.5, th: 0.24, pos: 0.2, tilt: 1, bright: 4200 }, 1, R); wind(x, sr, 0, 0.03, () => 700, 1, 0.25, u => 1 - u, R); nail(x, sr, 0, 3300, 0.35, R); const y = body(x, [[95, 2, 0.5], [210, 2.5, 0.8], [430, 2, 0.6]], 0.75, sr); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * 1.5); return [sr, y]; },
      pizz(m, R) { const sr = 32000, x = new F32(0.8 * sr | 0); for (let k = 0; k < 3; k++) string(x, sr, 0.002 + R() * 0.012, mtof(m) * (1 + (R() - 0.5) * 0.006), { t60: 0.7, th: 0.2, pos: 0.18, tilt: 1.05, bright: 6000 }, 0.5, R); nail(x, sr, 0.004, 3800, 0.55, R); return [sr, body(x, [[290, 3, 0.7], [520, 3, 0.5], [1100, 2, 0.3]], 0.6, sr)]; },
      kalimba(m, R) { const sr = 44100, x = new F32(secOf(m, 1.9, 0.9) * sr | 0), f = mtof(m), k = Math.sqrt(440 / f); modes(x, sr, 0.002, f, [[1, 1, 1.5 * k], [1.0014, 0.35, 1.2 * k], [2, 0.09, 0.5], [5.43, 0.42, 0.24], [8.9, 0.13, 0.1], [14.6, 0.09, 0.05]], 1, R, 0.0012); modes(x, sr, 0, 188, [[1, 0.35, 0.09], [1.9, 0.2, 0.06]], 1, R, 0.06); wind(x, sr, 0, 0.012, () => 3000, 1, 0.22, u => 1 - u, R); nail(x, sr, 0, 6200, 0.5, R); return [sr, x]; },
      marimba(m, R) { const sr = 32000, x = new F32(secOf(m, 1.3, 0.6) * sr | 0), f = mtof(m), k = Math.sqrt(330 / f); modes(x, sr, 0.001, f, [[1, 1, 1.0 * k], [3.98, 0.5, 0.26 * k], [9.6, 0.24, 0.1], [16.4, 0.1, 0.05]], 1, R, 0.001); nail(x, sr, 0, 3600, 0.4, R); wind(x, sr, 0, 0.022, u => 900 - 500 * u, 0.8, 0.55, u => (1 - u) ** 2, R, 'lp'); return [sr, x]; },
      celesta(m, R) { const sr = 44100, x = new F32(secOf(m, 2, 1.1) * sr | 0), f = mtof(m), k = Math.sqrt(700 / f); modes(x, sr, 0.001, f, [[1, 1, 1.8 * k], [1.0012, 0.4, 1.5 * k], [2, 0.2, 0.9 * k], [2.98, 0.07, 0.5 * k], [4.01, 0.32, 0.45 * k], [6.7, 0.2, 0.24], [9.1, 0.12, 0.14]], 1, R, 0.0006); nail(x, sr, 0, 6800, 0.32, R); wind(x, sr, 0, 0.008, () => 1500, 1, 0.2, u => 1 - u, R); return [sr, x]; },
      glass(m, R) { const sr = 44100, x = new F32(secOf(m, 2.8, 1.6) * sr | 0), f = mtof(m), k = Math.sqrt(700 / f); modes(x, sr, 0, f, [[1, 1, 2.6 * k], [1.0021, 0.7, 2.3 * k], [2.003, 0.16, 1.4 * k], [2.99, 0.14, 0.9 * k], [4.27, 0.16, 0.6 * k], [6.31, 0.12, 0.36 * k], [8.9, 0.08, 0.2]], 1, R, 0.0004); nail(x, sr, 0.004, 6400, 0.4, R); const a = 0.014 * sr | 0; for (let i = 0; i < a; i++) x[i] *= Math.sin(i / a * Math.PI / 2); return [sr, x]; },
      tongue(m, R) { const sr = 32000, x = new F32(secOf(m, 2.2, 1.2) * sr | 0), f = mtof(m); modes(x, sr, 0.001, f, [[1, 1, 1.9], [1.002, 0.4, 1.6], [2.001, 0.4, 0.9], [3.01, 0.26, 0.55], [5.2, 0.18, 0.2], [8.7, 0.1, 0.1], [13.1, 0.06, 0.06]], 1, R, 0.0008); nail(x, sr, 0, 3400, 0.45, R); wind(x, sr, 0, 0.03, () => 420, 0.8, 0.5, u => (1 - u) ** 2, R, 'lp'); return [sr, x]; },
      bell(m, R) { const sr = 44100, x = new F32(3.6 * sr | 0), f = mtof(m); modes(x, sr, 0.001, f, [[0.5, 0.5, 3.6], [1, 1, 3], [1.003, 0.5, 2.6], [1.5, 0.22, 1.7], [2, 0.75, 1.9], [2.006, 0.35, 1.5], [2.98, 0.3, 1], [4.1, 0.2, 0.55], [5.4, 0.12, 0.3], [6.8, 0.07, 0.2]], 1, R, 0.0015); wind(x, sr, 0, 0.02, () => 2600, 1, 0.5, u => 1 - u, R); return [sr, x]; },
      spic(m, R) { const r = bowed('strings', [[{ t: 0.01, d: 0.13, m, v: 0.95 }]], 0.5, (R() * 1e9) | 0, { att: 0.012, rel: 0.09, vib: 0, scatter: 0.012, lp: [2200, 7500], noise: 0.09, bite2: 0.9 }); return [r.sr, ...r.ch]; },
      stab(m, R) { const r = bowed('horn', [[{ t: 0.01, d: 0.22, m, v: 1.1 }]], 0.8, (R() * 1e9) | 0, { att: 0.02, rel: 0.12, vib: 0 }); return [r.sr, ...r.ch]; },
      // 두드림
      frame(m, R) { const sr = 32000, x = new F32(0.8 * sr | 0), f = 88 * (0.97 + R() * 0.06); thump(x, sr, 0, f * 1.5, f, 0.42, 1); modes(x, sr, 0, f, [[1.59, 0.5, 0.26], [2.14, 0.4, 0.2], [2.65, 0.28, 0.15], [3.5, 0.2, 0.1], [4.6, 0.14, 0.07]], 1, R, 0.03); wind(x, sr, 0, 0.03, u => 1400 - 900 * u, 0.8, 1, u => (1 - u) ** 2, R); wind(x, sr, 0, 0.022, () => 5200, 0.8, 0.9, u => (1 - u) ** 3, R); return [sr, x]; },
      rim(m, R) { const sr = 32000, x = new F32(0.25 * sr | 0); modes(x, sr, 0, 410 * (0.96 + R() * 0.08), [[1, 0.7, 0.09], [1.72, 0.7, 0.07], [2.9, 0.5, 0.05], [4.3, 0.4, 0.035]], 1, R, 0.02); wind(x, sr, 0, 0.018, () => 2600, 0.9, 1, u => (1 - u) ** 2, R); return [sr, x]; },
      taiko(m, R) { const sr = 32000, x = new F32(1.05 * sr | 0), f = 58 * (0.97 + R() * 0.06); thump(x, sr, 0, f * 1.8, f, 0.62, 1.05, 0.12); modes(x, sr, 0, f, [[1.6, 0.6, 0.4], [2.3, 0.5, 0.3], [3.1, 0.42, 0.22], [4.4, 0.32, 0.15], [6.1, 0.25, 0.1], [9.3, 0.18, 0.06]], 1.1, R, 0.03); wind(x, sr, 0, 0.06, u => 2100 - 1500 * u, 0.6, 2.4, u => (1 - u) ** 3, R); wind(x, sr, 0, 0.014, () => 4600, 0.8, 2, u => (1 - u) ** 2, R); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.3); return [sr, x]; },
      tom(m, R) { const sr = 32000, x = new F32(0.9 * sr | 0), f = mtof(m); thump(x, sr, 0, f * 1.45, f, 0.5, 1, 0.15); modes(x, sr, 0, f, [[1.6, 0.4, 0.25], [2.2, 0.25, 0.18], [3.3, 0.16, 0.1]], 1, R, 0.02); wind(x, sr, 0, 0.03, () => 1500, 0.8, 0.9, u => (1 - u) ** 2, R); wind(x, sr, 0, 0.016, () => 4800, 0.8, 0.9, u => (1 - u) ** 2, R); return [sr, x]; },
      shaker(m, R) { const sr = 44100, x = new F32(0.16 * sr | 0), pk = 0.35 + R() * 0.2; wind(x, sr, 0, 0.13, u => 5200 + 1800 * u, 0.9, 0.6, u => u < pk ? (u / pk) ** 2 : ((1 - u) / (1 - pk)) ** 2, R); for (let k = 0; k < 14; k++) modes(x, sr, (pk * 0.6 + R() * 0.5) * 0.13, 5200 + R() * 4200, [[1, 0.35, 0.008]], R(), R); return [sr, x]; },
      wood(m, R) { const sr = 32000, x = new F32(0.22 * sr | 0); modes(x, sr, 0, mtof(m || 79) * (0.985 + R() * 0.03), [[1, 1, 0.07], [2.57, 0.4, 0.035], [4.2, 0.2, 0.02]], 1, R, 0.01); wind(x, sr, 0, 0.008, () => 2200, 1, 0.6, u => 1 - u, R); return [sr, x]; },
      anvil(m, R) { const sr = 44100, x = new F32(1.3 * sr | 0); modes(x, sr, 0, 497 * (0.99 + R() * 0.02), [[1, 0.5, 0.7], [1.007, 0.3, 0.6], [2.31, 0.6, 0.8], [3.94, 0.55, 0.55], [5.72, 0.4, 0.4], [8.1, 0.3, 0.22], [11.2, 0.2, 0.12]], 1, R, 0.006); wind(x, sr, 0, 0.01, () => 4200, 0.8, 1.1, u => 1 - u, R); return [sr, x]; },
      jingle(m, R) { const sr = 44100, x = new F32(0.5 * sr | 0); for (let k = 0; k < 9; k++) modes(x, sr, R() * 0.05, 4700 + R() * 6500, [[1, 0.5, 0.12 + R() * 0.2]], 0.4 + R() * 0.6, R); return [sr, x]; },
      pot(m, R) { const sr = 32000, x = new F32(0.55 * sr | 0), f = mtof(m || 55); thump(x, sr, 0, f * 1.12, f, 0.3, 0.9, 0.3); modes(x, sr, 0, f, [[2.76, 0.4, 0.09], [4.3, 0.34, 0.07], [6.9, 0.26, 0.045], [10.4, 0.16, 0.03]], 1, R, 0.02); wind(x, sr, 0, 0.025, () => 1900, 0.9, 0.6, u => (1 - u) ** 2, R); return [sr, x]; },   // 항아리를 손바닥으로 두드림
      puff(m, R) { const sr = 32000, x = new F32(1.05 * sr | 0), out = m !== 62, f = 0.94 + R() * 0.12; if (out) { wind(x, sr, 0, 0.62, u => (1250 - 700 * u) * f, 1, 1, u => Math.min(1, u * 9) * (1 - u) ** 1.7, R); wind(x, sr, 0, 0.4, () => 3400, 0.8, 0.3, u => Math.min(1, u * 12) * (1 - u) ** 2, R); modes(x, sr, 0, 210 * f, [[1, 0.5, 0.06], [2.3, 0.4, 0.04], [4.1, 0.25, 0.03]], 1, R, 0.02); } else { wind(x, sr, 0, 0.75, u => (420 + 900 * u) * f, 1.6, 0.8, u => Math.sin(u * Math.PI) ** 1.5, R); for (let k = 0; k < 9; k++) modes(x, sr, 0.1 + k * 0.05 + R() * 0.02, 310 + k * 14, [[1, 0.1, 0.03], [2.7, 0.08, 0.02]], 1, R, 0.06); } return [sr, x]; },   // 풀무: 내쉼(60)과 들이쉼(62)
      sigh(m, R) { const sr = 32000, x = new F32(3.4 * sr | 0), f = mtof(m || 62); for (const [r, a] of [[1, 1], [2, 0.55], [3.01, 0.3]]) wind(x, sr, R() * 0.1, 3.1, u => f * r * (1 + 0.012 * Math.sin(u * 9 + r)), 45, a, u => Math.sin(Math.PI * Math.pow(u, 0.7)) ** 1.4, R); wind(x, sr, 0, 3, () => 1100, 1.2, 0.045, u => Math.sin(Math.PI * u) ** 2, R); return [sr, x]; },   // 음높이만 겨우 남은 숨
      swell(m, R) { const sr = 44100, x = new F32(2.2 * sr | 0); wind(x, sr, 0, 2.1, u => 1800 + 5200 * u, 0.6, 1, u => u < 0.82 ? (u / 0.82) ** 3 : ((1 - u) / 0.18) ** 1.5, R); wind(x, sr, 0, 2.1, u => 500 + 900 * u, 0.7, 0.4, u => u < 0.82 ? (u / 0.82) ** 3 : ((1 - u) / 0.18) ** 1.5, R); return [sr, x]; },
      crash(m, R) { const sr = 44100, x = new F32(2.4 * sr | 0); for (let k = 0; k < 40; k++) { const f = 380 * Math.pow(25, R()); modes(x, sr, R() * 0.004, f, [[1, 0.16, 0.5 + 1.8 * R() * Math.pow(900 / f, 0.25)]], 1, R); } wind(x, sr, 0, 2.2, u => 7500 - 3500 * u, 0.5, 0.7, u => Math.min(1, u * 60) * Math.exp(-5 * u) * (1 - u), R); return [sr, x]; },
    };

    // ── 활과 관: 여러 줄이 조금씩 어긋난 톱니파 → 활의 세기에 따라 여닫히는 거르개 → 울림통 ──
    // voices: 성부마다 [{t, d, m, v}] (이어진 음은 미끄러지며 이어짐)
    const VOX = {
      // hiss 활·숨이 음높이에 맞춰 끊어지며 내는 높은 소리 [가운데 높이, 크기], bite2 음을 새로 켤 때의 긁힘
      strings: { hiss: [5200, 0.3], n: 4, det: 8, vib: 8, vr: 5.3, att: 0.17, rel: 0.28, glide: 0.016, scatter: 0.05, lp: [900, 5200], noise: 0.035, dry: 0.36, body: [[280, 2.5, 0.55], [470, 3, 0.5], [860, 2.5, 0.35], [2500, 1.6, 0.4], [4800, 1.1, 0.35]], wide: 0.8, tr: 14 },
      violin: { hiss: [5600, 0.17], bite2: 0.9, n: 1, det: 0, vib: 15, vr: 5.7, att: 0.07, rel: 0.12, glide: 0.017, scatter: 0, lp: [1400, 6600], noise: 0.05, dry: 0.26, body: [[285, 5, 0.6], [460, 5, 0.75], [700, 4, 0.3], [1250, 3, 0.35], [2700, 1.8, 0.6], [5200, 1.1, 0.35]], wide: 0, tr: 10 },
      cello: { hiss: [4300, 0.3], bite2: 0.8, n: 1, det: 0, vib: 14, vr: 5.1, att: 0.09, rel: 0.16, glide: 0.022, scatter: 0, lp: [900, 6500], noise: 0.05, dry: 0.3, body: [[105, 3, 0.4], [225, 4, 0.75], [380, 4, 0.6], [640, 3, 0.4], [1450, 2.5, 0.35], [2400, 2, 0.35], [4200, 1.2, 0.35]], wide: 0, tr: 14 },
      horn: { hiss: [3600, 0.22], bite2: 0.3, n: 3, det: 5, vib: 4, vr: 4.6, att: 0.06, rel: 0.14, glide: 0.022, scatter: 0.012, lp: [280, 4600], bite: 2, noise: 0.012, dry: 0.6, body: [[430, 1.6, 0.6], [780, 2, 0.3], [2600, 1.2, 0.25]], wide: 0.4, tr: 10 },
      duduk: { hiss: [4600, 0.55], bite2: 0.5, n: 1, det: 0, vib: 18, vr: 4.8, att: 0.055, rel: 0.13, glide: 0.028, scatter: 0, lp: [1100, 5200], noise: 0.06, dry: 0.2, body: [[430, 2.2, 0.8], [880, 3, 0.55], [1700, 3, 0.25], [3900, 1.4, 0.3]], wide: 0, tr: 12, pulse: 0.38 },
      reed: { hiss: [5000, 0.4], bite2: 0.35, n: 3, det: 6, vib: 2, vr: 4, att: 0.05, rel: 0.09, glide: 0.006, scatter: 0.006, lp: [1900, 6000], noise: 0.012, dry: 0.4, body: [[620, 1.4, 0.45], [1500, 2, 0.3], [3400, 1.4, 0.25]], wide: 0.6, tr: 20, pulse: 0.3 },
      choir: { hiss: [5400, 0.42], n: 5, det: 11, vib: 17, vr: 5.4, att: 0.24, rel: 0.38, glide: 0.032, scatter: 0.07, lp: [1100, 4800], noise: 0.05, dry: 0.06, body: [[560, 7, 1], [980, 8, 0.6], [2700, 7, 0.34], [3500, 6, 0.24], [6200, 2, 0.2]], wide: 0.9, tr: 18 },
      // 지역의 얼굴이 되는 관·활: clar 흙으로 빚은 뭉툭한 피리(홀수 배음) · shawm 겹서 나팔 · flag 줄에 손끝만 댄 배음 · drone 바퀴로 켜는 지속음
      clar: { hiss: [3800, 0.36], bite2: 0.45, n: 1, det: 0, vib: 9, vr: 4.6, att: 0.05, rel: 0.12, glide: 0.014, scatter: 0, lp: [900, 4200], noise: 0.05, dry: 0.5, body: [[330, 2, 0.5], [1250, 2.5, 0.45], [3300, 1.5, 0.25]], wide: 0, tr: 10, pulse: 0.5 },
      shawm: { hiss: [5200, 0.45], bite2: 0.6, n: 1, det: 0, vib: 22, vr: 5.4, att: 0.03, rel: 0.09, glide: 0.024, scatter: 0, lp: [2000, 7500], noise: 0.05, dry: 0.12, body: [[820, 2.6, 0.75], [1750, 3, 0.7], [3100, 2.5, 0.45]], wide: 0, tr: 12, pulse: 0.19 },
      flag: { hiss: [4800, 0.16], bite2: 0.9, n: 2, det: 5, vib: 7, vr: 5, att: 0.13, rel: 0.3, glide: 0.012, scatter: 0.02, lp: [600, 2600], noise: 0.12, dry: 0.7, body: [[1500, 1.5, 0.3], [3400, 1.5, 0.3]], wide: 0.5, tr: 14 },
      drone: { hiss: [4200, 0.8], n: 2, det: 5, vib: 0, vr: 4, att: 0.12, rel: 0.2, glide: 0.01, scatter: 0.01, lp: [1500, 6000], noise: 0.05, dry: 0.16, body: [[310, 4, 0.6], [760, 4, 0.6], [1900, 3, 0.45], [3300, 2.5, 0.25]], wide: 0.4, tr: 14 },
    };
    function bowed(kind, voices, dur, seed, over) {
      const C = over ? { ...VOX[kind], ...over } : VOX[kind], sr = 32000, B = 64, n = Math.ceil(dur * sr / B) * B, many = voices.length > 1, two = C.wide || many, L = new F32(n), Rr = two ? new F32(n) : null, R = rng(seed), dt = B / sr;
      for (const [vi, V] of voices.entries()) {
        if (!V.length) continue;
        const place = many ? (vi / (voices.length - 1) - 0.5) * 1.1 : 0;   // 깔개의 성부를 왼쪽에서 오른쪽으로 나눠 앉힘
        const l = new F32(n), r = two ? new F32(n) : null, envs = new F32(n / B + 1), hs = C.hiss ? new F32(n) : null, hz = hs && r ? new F32(n) : null;
        for (let p = 0; p < C.n; p++) {
          const off = C.n > 1 ? (p / (C.n - 1) - 0.5) * 2 : 0, seat = C.n < 3 ? off : p ? ((p - 1) / (C.n - 2) - 0.5) * 2 : 0, dt0 = C.scatter * R(), det = seat * C.det * (C.n > 2 ? 0.85 : 1) + (R() - 0.5) * C.det * 0.4, vr = C.vr * (0.92 + R() * 0.16), pan = clamp(seat * C.wide * 0.9 + place, -0.95, 0.95), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), lvl = (C.n === 2 ? 0.95 : p ? 0.74 : 1.05) / Math.sqrt(0.5 + C.n * 0.5);
          let sc = 0, ph = R(), idx = 0, pit = V[0].m - 0.35, env = 0, on = V[0].t, vp = R() * TAU, drift = 0, dv = 0, wob = 0, last = -1;
          for (let b = 0; b < n; b += B) {
            const t = b / sr - dt0; while (idx < V.length - 1 && t >= V[idx + 1].t) idx++;
            const N = V[idx], play = t >= N.t && t < N.t + N.d, u = t - N.t;
            if (idx !== last && play) { const prev = V[idx - 1]; if (!prev || N.t - prev.t - prev.d > 0.03) pit = N.m - 0.4 * R(); on = N.t; last = idx; sc = 1; }
            sc *= Math.exp(-dt / 0.022); drift += (R() - 0.5) * 0.9 - drift * 0.04; dv += (R() - 0.5) * 0.12 - dv * 0.05;
            pit += (N.m - pit) * (1 - Math.exp(-dt / C.glide)); wob = clamp((u - 0.18) / 0.35, 0, 1); vp += TAU * vr * dt * (1 + dv * 0.3);
            const sw = N.d > 0.7 ? 0.74 + 0.34 * Math.sin(Math.PI * clamp(u / N.d, 0, 1)) : 1, bow = u < 0.05 && idx > 0 ? 0.72 : 1, tg = play ? N.v * sw * bow * (1 + dv * 0.25 + Math.sin(vp) * 0.05 * wob) : 0;
            const e0 = env; env += (tg - env) * (1 - Math.exp(-dt / ((tg > env ? C.att : C.rel) * 0.45)));
            const e1 = b + B >= n ? 0 : env; envs[b / B] += env / C.n;
            const cents = det + drift + Math.sin(vp) * C.vib * wob, inc = mtof(pit + cents / 100) / sr, pw = C.pulse;
            if (e0 < 1e-5 && e1 < 1e-5) { ph = (ph + inc * B) % 1; continue; }
            for (let i = 0; i < B; i++) {
              ph += inc; if (ph >= 1) ph -= 1;
              let s = 2 * ph - 1; if (ph < inc) { const x = ph / inc; s -= x + x - x * x - 1; } else if (ph > 1 - inc) { const x = (ph - 1) / inc; s -= x * x + x + x + 1; }
              if (pw) { let q = ph + pw; if (q >= 1) q -= 1; let z = 2 * q - 1; if (q < inc) { const x = q / inc; z -= x + x - x * x - 1; } else if (q > 1 - inc) { const x = (q - 1) / inc; z -= x * x + x + x + 1; } s = (s - z) * 0.8; }
              const e = (e0 + (e1 - e0) * i / B) * lvl; if (hs) { const q = 1 - ph, w = (R() * 2 - 1) * (q * q * q * 1.3 * e + sc * (C.bite2 || 0.25) * N.v * lvl * 0.5); hs[b + i] += w * (r ? gl : 1); if (hz) hz[b + i] += w * gr; }
              s *= e; if (r) { l[b + i] += s * gl; r[b + i] += s * gr; } else l[b + i] += s;
            }
          }
        }
        // 활이 줄을 긁고 숨이 서를 스치는 소리: 음높이의 주기를 타고 끊어지므로 음과 한 덩어리로 들림
        if (hs) for (const [x, y] of hz ? [[hs, L], [hz, Rr]] : [[hs, L]]) { biq(x, 'bp', C.hiss[0], 0.75, sr); biq(x, 'hp', C.hiss[0] * 0.42, 0.7, sr); for (let i = 0; i < n; i++) y[i] += x[i] * C.hiss[1]; }
        // 세게 켤수록 밝아짐 + 활·숨 소리
        for (const [x, y] of r ? [[l, L], [r, Rr]] : [[l, L]]) {
          let a = 0, c = 0, d = 0, nz = 0, n2 = 0;
          for (let b = 0; b < n; b += B) {
            const e = Math.min(1.2, envs[b / B]), k = 1 - Math.exp(-TAU * Math.min(12000, C.lp[0] + (C.lp[1] - C.lp[0]) * Math.pow(e, C.bite || 1.2)) / sr), nn = C.noise * e;
            for (let i = b; i < b + B; i++) { nz += (R() * 2 - 1 - nz) * 0.55; n2 += (nz - n2) * 0.12; a += (x[i] + (nz - n2) * nn - a) * k; c += (a - c) * k; d += (c - d) * 0.004; y[i] += c - d; }
          }
        }
      }
      const ch = [L]; if (Rr) ch.push(Rr);
      return { sr, ch: ch.map(x => body(x, C.body, C.dry, sr)) };
    }
    // ── 나무 피리: 배음의 세기가 숨을 따라 움직이고, 숨소리·떨림·음 사이의 미끄러짐이 함께 감 ──
    const PIPE = {
      pipe: { h: [1, 0.42, 0.26, 0.1, 0.06, 0.025, 0.012], br: 0.085, vib: 15, vr: 4.9, att: 0.035, glide: 0.01, chiff: 0.6, hi: 0.1 },
      ocarina: { h: [1, 0.1, 0.06, 0.012], br: 0.055, vib: 11, vr: 5.2, att: 0.045, glide: 0.014, chiff: 0.55, hi: 0.13 },
      whistle: { h: [1, 0.2, 0.07, 0.03], br: 0.06, vib: 19, vr: 5.6, att: 0.025, glide: 0.012, chiff: 0.5, hi: 0.06 },                       // 높은 바람 피리
      panpipe: { h: [1, 0.05, 0.24, 0.02, 0.05], br: 0.16, vib: 6, vr: 4.4, att: 0.022, glide: 0.004, chiff: 1.2, hi: 0.08 },                 // 갈대 묶음 피리: 숨이 많음
      organ: { h: [1, 0.62, 0.34, 0.42, 0.12, 0.2, 0.05, 0.16], br: 0.018, vib: 0, vr: 4, att: 0.05, glide: 0.002, chiff: 0.55, hi: 0.03 },   // 바람통 풍금
      rubglass: { h: [1, 0.05, 0.12, 0.02, 0.03], br: 0.012, vib: 7, vr: 5.9, att: 0.2, glide: 0.006, chiff: 0.1, hi: 0.09 },                // 젖은 손가락으로 문지른 유리잔
    };
    const SIN = new F32(4097); for (let i = 0; i <= 4096; i++) SIN[i] = Math.sin(i / 4096 * TAU);
    function piped(kind, voices, dur, seed) {
      const C = PIPE[kind], sr = 32000, B = 64, n = Math.ceil(dur * sr / B) * B, many = voices.length > 1, out = new F32(n), out2 = many ? new F32(n) : null, R = rng(seed), dt = B / sr;
      for (const [vi, V] of voices.entries()) {
        if (!V.length) continue;
        const place = many ? (vi / (voices.length - 1) - 0.5) * 1.1 : 0, gl = many ? Math.cos((place + 1) * Math.PI / 4) : 1, gr = Math.sin((place + 1) * Math.PI / 4);
        let hp2 = 0, idx = 0, last = -1, pit = V[0].m - 0.5, env = 0, ch = 0, ph = 0, vp = 0, drift = 0, flut = 0, i1 = 0, i2 = 0, hp = 0, amps = new F32(C.h.length), prev = new F32(C.h.length);
        for (let b = 0; b < n; b += B) {
          const t = b / sr; while (idx < V.length - 1 && t >= V[idx + 1].t) idx++;
          const N = V[idx], u = t - N.t, play = u >= 0 && u < N.d;
          if (idx !== last && play) { const p = V[idx - 1], gap = !p || N.t - p.t - p.d > 0.03; if (gap) { pit = N.m - 0.55; ch = 1; } else ch = Math.max(ch, 0.35); last = idx; }
          drift += (R() - 0.5) * 1.1 - drift * 0.05; flut += (R() - 0.5) * 0.16 - flut * 0.09;
          pit += (N.m - pit) * (1 - Math.exp(-dt / C.glide)); ch *= Math.exp(-dt / 0.028); vp += TAU * C.vr * dt * (1 + drift * 0.01);
          const wob = clamp((u - 0.22) / 0.4, 0, 1), vs = Math.sin(vp) * wob, sw = N.d > 0.6 ? 0.84 + 0.22 * Math.sin(Math.PI * Math.pow(clamp(u / N.d, 0, 1), 0.8)) : 0.97, tongue = u < 0.02 && idx > 0 ? 0.55 : 1;
          const tg = play ? N.v * sw * tongue * (1 + vs * 0.1 + flut * 0.3) : 0, e0 = env; env += (tg - env) * (1 - Math.exp(-dt / (tg > env ? C.att * 0.5 : 0.045))); const e1 = b + B >= n ? 0 : env;
          const f = mtof(pit + (drift * 1.2 + vs * C.vib) / 100), inc = f / sr, low = clamp((76 - pit) / 24, -0.3, 1);
          for (let h = 0; h < C.h.length; h++) { prev[h] = amps[h]; amps[h] = f * (h + 1) > 13000 ? 0 : C.h[h] * Math.pow(Math.max(0, env), 1 + h * 0.42) * (h === 1 ? 1 + low * 0.9 : 1 + low * 0.35) * (1 + ch * (h === 1 || h === 2 ? 1.6 : 0)); }
          const g = Math.tan(Math.PI * Math.min(0.4, inc * 2)), k = 0.35, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, nl = C.br * (0.5 + 0.5 * env) + ch * C.chiff * 0.18;
          for (let i = 0; i < B; i++) {
            const x = i / B; ph += inc; if (ph >= 1) ph -= 1; let s = 0;
            for (let h = 0; h < C.h.length; h++) { const q = ph * (h + 1), z = (q - Math.floor(q)) * 4096, j = z | 0; s += (prev[h] + (amps[h] - prev[h]) * x) * (SIN[j] + (SIN[j + 1] - SIN[j]) * (z - j)); }
            const e = e0 + (e1 - e0) * x, w = R() * 2 - 1, v3 = w - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; hp += (w - hp) * 0.5; hp2 += (w - hp - hp2) * 0.75; const jet = 0.45 + 0.55 * Math.max(0, 1 - 2 * ph) * 1.6;
            const y = s + (v1 * nl * 1.2 + hp2 * (C.hi * (0.4 + e * 0.8) * jet + ch * 0.12)) * Math.min(1, e * 1.4 + ch * 0.5); out[b + i] += y * gl; if (out2) out2[b + i] += y * gr;
          }
        }
      }
      return { sr, ch: out2 ? [out, out2] : [out] };
    }
    const lineOf = (kind, voices, dur, seed) => PIPE[kind] ? piped(kind, voices, dur, seed) : bowed(kind, voices, dur, seed);
    // 악기마다 크기가 같아지도록 기준 음으로 한 번 재 둠
    const REF = { pipe: 76, ocarina: 76, whistle: 82, panpipe: 74, organ: 64, rubglass: 78, clar: 64, shawm: 70, flag: 84, drone: 48, violin: 74, cello: 52, horn: 57, duduk: 64, reed: 64, choir: 64, strings: 62 }, gainOf = {};
    function line(kind, voices, dur, seed) {
      if (!gainOf[kind]) { const r = lineOf(kind, [[{ t: 0, d: 0.9, m: REF[kind], v: 0.8 }]], 1, 1); gainOf[kind] = 0.12 / loud(r.ch, r.sr); }
      const r = lineOf(kind, voices, dur, seed), g = gainOf[kind]; for (const c of r.ch) for (let i = 0; i < c.length; i++) c[i] *= g; return r;
    }
    const AIRUP = { harp: 4, glass: 4, shaker: 3 };   // 6~10kHz를 조금 더 (dB)
    function hit(inst, m, k) {
      const [sr, ...ch] = HIT[inst](m, rng(hash(inst) + m * 131 + k * 7919)); if (AIRUP[inst]) for (const c of ch) biq(c, 'pk', 7800, 0.7, sr, AIRUP[inst]); norm(ch, sr, 0.12); for (const c of ch) tail(c, sr, Math.min(0.25, c.length / sr * 0.2)); return { sr, ch };
    }

    // ── 잔향: 지역마다 다른 공간. er 첫 반사 수·간격, [낮은·가운데·높은] 소리가 사라지는 시간, slap 되돌아오는 메아리 ──
    const SPACE = {
      wood: { er: [14, 0.05], t: [1.0, 1.25, 0.7], g: [0.6, 1, 0.5], pre: 0.012 }, cave: { er: [10, 0.11], t: [2.6, 2.5, 0.9], g: [0.9, 1, 0.3], pre: 0.03, slap: [[0.19, 0.35], [0.37, 0.18]] },
      canyon: { er: [5, 0.09], t: [1.5, 1.7, 0.8], g: [0.5, 1, 0.45], pre: 0.03, slap: [[0.29, 0.5], [0.52, 0.28], [0.81, 0.14]] }, shaft: { er: [18, 0.08], t: [2.4, 2.7, 1.1], g: [0.7, 1, 0.4], pre: 0.02, slap: [[0.12, 0.3], [0.24, 0.2], [0.36, 0.13]] },
      hall: { er: [16, 0.09], t: [2.6, 2.6, 1.5], g: [0.8, 1, 0.55], pre: 0.03 }, tunnel: { er: [22, 0.05], t: [1.8, 1.7, 0.7], g: [1, 1, 0.3], pre: 0.008, slap: [[0.085, 0.4], [0.17, 0.3], [0.255, 0.2], [0.34, 0.13]] },
      glass: { er: [14, 0.07], t: [1.8, 2.6, 2.3], g: [0.35, 0.9, 1], pre: 0.02 }, open: { er: [4, 0.05], t: [0.7, 1.0, 0.7], g: [0.5, 1, 0.6], pre: 0.02, slap: [[0.34, 0.3], [0.6, 0.13]] },
      marsh: { er: [8, 0.07], t: [1.5, 1.6, 0.6], g: [0.8, 1, 0.3], pre: 0.02 }, kiln: { er: [16, 0.05], t: [1.9, 1.4, 0.5], g: [1, 0.9, 0.25], pre: 0.012 },
      echo: { er: [9, 0.09], t: [2.0, 2.3, 1.0], g: [0.7, 0.8, 0.35], pre: 0.03, slap: [[0.405, 0.75], [0.81, 0.45], [1.215, 0.26], [1.62, 0.14]] }, moon: { er: [7, 0.09], t: [1.4, 2.9, 2.5], g: [0.3, 1, 0.9], pre: 0.045 },
      frost: { er: [8, 0.08], t: [1.6, 2.7, 2.6], g: [0.3, 0.9, 1], pre: 0.03 }, arena: { er: [14, 0.07], t: [1.6, 1.6, 0.8], g: [0.7, 1, 0.5], pre: 0.015 },
    };
    function space(name, sr) {
      const C = SPACE[name] || SPACE.wood, R = rng(hash(name)), n = (Math.min(2.7, Math.max(...C.t) * 0.95 + C.pre) * sr) | 0, ch = [new F32(n), new F32(n)], k1 = 1 - Math.exp(-TAU * 420 / sr), k2 = 1 - Math.exp(-TAU * 3000 / sr), p0 = C.pre * sr | 0;
      for (const x of ch) {
        let a = 0, b = 0; const d = C.t.map(t => Math.pow(10, -3 / (sr * t))), e = C.g.slice();
        for (let i = p0; i < n; i++) { const w = R() * 2 - 1; a += (w - a) * k1; b += (w - b) * k2; const up = Math.min(1, (i - p0) / (sr * 0.018)); x[i] += (a * 2.6 * e[0] + (b - a) * 1.3 * e[1] + (w - b) * 0.7 * e[2]) * up * 0.3; e[0] *= d[0]; e[1] *= d[1]; e[2] *= d[2]; }
        for (let k = 0; k < C.er[0]; k++) { const at = p0 * 0.5 + R() * C.er[1] * sr | 0; x[at] += (R() < 0.5 ? -1 : 1) * 1.4 * (1 - at / (C.er[1] * sr + p0) * 0.6); }
        for (const [t, g] of C.slap || []) { const at = (t * (0.98 + R() * 0.04)) * sr | 0; for (let k = 0; k < 40; k++) { const j = at + (R() * R() * 0.012 * sr | 0); if (j < n) x[j] += (R() * 2 - 1) * g * 1.6; } }
        biq(x, 'hp', 130, 0.7, sr); tail(x, sr, 0.3);
      }
      return { sr, ch };
    }

    // ═════════ 효과음: 부딪힘(진동 모드) + 바람(거른 소음) + 울림(미끄러지는 저음) + 목소리(포먼트) ═════════
    const bell01 = p => u => u < p ? Math.sin(u / p * Math.PI / 2) ** 2 : Math.cos((u - p) / (1 - p) * Math.PI / 2) ** 2;
    const fall = k => u => Math.min(1, u * 50) * Math.exp(-k * u) * (1 - u), glide = (a, b, c) => c == null ? u => a * Math.pow(b / a, u) : u => u < 0.5 ? a * Math.pow(b / a, u * 2) : b * Math.pow(c / b, u * 2 - 1);
    // 악기 한 음을 효과음 안에 섞기 (넓게 들릴 소리는 두 채널)
    function put(X, t, inst, m, amp, pan = 0) {
      const h = hit(inst, m, 0), src = h.ch[0], s0 = t * X.sr | 0, r = h.sr / X.sr, two = X.ch.length > 1, gl = two ? Math.cos((pan + 1) * Math.PI / 4) * 1.41 : 1, gr = Math.sin((pan + 1) * Math.PI / 4) * 1.41;
      for (let i = 0; s0 + i < X.ch[0].length; i++) { const p = i * r, j = p | 0; if (j + 1 >= src.length) break; const v = (src[j] + (src[j + 1] - src[j]) * (p - j)) * amp * 8; X.ch[0][s0 + i] += v * gl; if (two) X.ch[1][s0 + i] += v * gr; }
    }
    // 이어진 선율 악기를 섞기
    function sing(X, t, kind, notes, dur, amp, seed) {
      const h = line(kind, [notes], dur, seed), s0 = t * X.sr | 0, r = h.sr / X.sr;
      X.ch.forEach((c, k) => { const src = h.ch[Math.min(k, h.ch.length - 1)]; for (let i = 0; s0 + i < c.length; i++) { const p = i * r, j = p | 0; if (j + 1 >= src.length) break; c[s0 + i] += (src[j] + (src[j + 1] - src[j]) * (p - j)) * amp * 8; } });
    }
    // 목청: 떨리는 성대(톱니 + 반 박자 낮은 울음) → 움직이는 포먼트 셋. P = {f 높이 곡선, F 포먼트 곡선들, jit 거칢, sub 낮은 울음, br 숨, env 크기}
    function voice(out, sr, t0, dur, P, amp, R) {
      const s0 = t0 * sr | 0, n = dur * sr | 0, st = P.F.map(() => [0, 0]), cf = P.F.map(() => [0, 0, 0]); let ph = R(), sp = R(), j = 0, inc = 0, e = 0, e1 = 0, lp = 0, am = R() * 6;
      for (let i = 0; i < n && s0 + i < out.length; i++) {
        if (i % 32 === 0) {
          const u = i / n; j += (R() - 0.5) * 0.7 - j * 0.12; inc = P.f(u) * (1 + j * (P.jit || 0)) / sr; e = e1; e1 = P.env(Math.min(1, u + 32 / n));
          P.F.forEach(([f, q], k) => { const g = Math.tan(Math.PI * Math.min(typeof f === 'function' ? f(u) : f, sr * 0.4) / sr), a1 = 1 / (1 + g * (g + 1 / q)); cf[k] = [a1, g * a1, g * g * a1]; });
        }
        ph += inc; if (ph >= 1) ph -= 1; sp += inc * 0.5; if (sp >= 1) sp -= 1; am += TAU * (P.trem || 0) / sr;
        let x = (2 * ph - 1) * (1 - (P.br || 0)) + (2 * sp - 1) * (P.sub || 0) + (R() * 2 - 1) * (P.br || 0) * 1.6; lp += (x - lp) * (P.soft || 0.5); x = lp * (P.trem ? 0.55 + 0.45 * Math.sin(am) : 1); let y = x * (P.dry || 0.08);
        for (let k = 0; k < cf.length; k++) { const s = st[k], [a1, a2, a3] = cf[k], v3 = x - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; y += v1 / P.F[k][1] * P.F[k][2] * 1.6; }
        out[s0 + i] += y * amp * (e + (e1 - e) * (i % 32) / 32);
      }
    }
    // 부스러기: 작은 조각이 흩어짐
    function bits(out, sr, t0, dur, n, f0, f1, amp, R, t60 = 0.02) { for (let k = 0; k < n; k++) { const u = R() * R(); modes(out, sr, t0 + u * dur, f0 * Math.pow(f1 / f0, R()), [[1, 1, t60 * (0.5 + R())], [1.83, 0.5, t60 * 0.6]], amp * (0.3 + R() * 0.7) * (1 - u * 0.6), R); } }
    const sat = (x, k) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / k; };
    // 이 게임의 주제 가락 첫머리 (레·미·라): 줍기·쉬기·업적 소리에도 숨어 있음
    const MOT = [74, 76, 69];

    // 바닥 재질별 발소리 (x 버퍼, k 세기)
    const FLOOR = {
      grass(x, sr, R) { wind(x, sr, 0, 0.07, glide(1100, 600), 0.9, 0.5, fall(3), R); wind(x, sr, 0.004, 0.09, () => 4200 + R() * 1500, 0.9, 0.22, bell01(0.3), R); thump(x, sr, 0, 170, 85, 0.05, 0.5); },
      leaf(x, sr, R) { bits(x, sr, 0, 0.09, 16, 1600, 6200, 0.35, R, 0.007); wind(x, sr, 0, 0.09, () => 3100 + R() * 800, 0.8, 0.35, bell01(0.25), R); thump(x, sr, 0, 160, 90, 0.05, 0.45); },
      soft(x, sr, R) { thump(x, sr, 0, 170 + R() * 50, 84 + R() * 22, 0.07, 0.7); wind(x, sr, 0, 0.07, glide(500, 900), 1.4, 0.6, bell01(0.35), R); wind(x, sr, 0.03, 0.05, () => 1500, 2, 0.12, bell01(0.4), R); },
      stone(x, sr, R) { modes(x, sr, 0, 620 * (0.9 + R() * 0.2), [[1, 0.7, 0.03], [1.9, 0.5, 0.022], [3.1, 0.4, 0.015]], 0.8, R, 0.05); thump(x, sr, 0, 150, 90, 0.04, 0.5); wind(x, sr, 0.008, 0.06, () => 2800 + R() * 900, 1, 0.24, fall(4), R); },
      wet(x, sr, R) { wind(x, sr, 0, 0.08, glide(700, 1500), 1.5, 0.4, bell01(0.3), R); thump(x, sr, 0.02 + R() * 0.02, 380, 760, 0.05, 0.3, 0.8); thump(x, sr, 0, 150, 80, 0.05, 0.5); },
      ash(x, sr, R) { wind(x, sr, 0, 0.09, glide(1500, 700), 0.8, 0.5, fall(3), R); bits(x, sr, 0, 0.07, 9, 900, 3400, 0.3, R, 0.01); thump(x, sr, 0, 140, 75, 0.05, 0.55); },
      snow(x, sr, R) { wind(x, sr, 0, 0.055, glide(1700, 2500), 1.6, 0.6, bell01(0.5), R); wind(x, sr, 0.045, 0.06, glide(2600, 1500), 1.6, 0.5, bell01(0.3), R); bits(x, sr, 0, 0.1, 12, 2000, 5200, 0.2, R, 0.006); thump(x, sr, 0, 150, 90, 0.05, 0.35); },
      clay(x, sr, R) { modes(x, sr, 0, 880 * (0.88 + R() * 0.24), [[1, 0.5, 0.035], [2.3, 0.35, 0.025], [4.2, 0.2, 0.015]], 0.8, R, 0.05); bits(x, sr, 0.005, 0.06, 6, 1500, 4600, 0.24, R, 0.012); thump(x, sr, 0, 160, 90, 0.045, 0.5); wind(x, sr, 0.004, 0.06, () => 2300, 0.9, 0.22, fall(4), R); },
      crystal(x, sr, R) { modes(x, sr, 0, 1500 * (0.92 + R() * 0.16), [[1, 0.35, 0.1], [2.32, 0.2, 0.08], [4.1, 0.1, 0.05]], 0.8, R, 0.03); modes(x, sr, 0, 640, [[1, 0.6, 0.03], [2.1, 0.4, 0.02]], 0.8, R, 0.08); thump(x, sr, 0, 150, 90, 0.04, 0.45); wind(x, sr, 0, 0.05, () => 3600, 1, 0.2, fall(4), R); },
    };
    const S = (sec, st, sr = 44100) => { const n = sec * sr | 0; return { sr, ch: st ? [new F32(n), new F32(n)] : [new F32(n)] }; };
    // [초, 넓게?, 그리는 법, 변주 수, 잔향]
    const FX = {
      jump: [0.26, 0, (x, sr, R) => { wind(x, sr, 0, 0.16, glide(420, 1500), 1.1, 0.7, bell01(0.35), R); thump(x, sr, 0, 170, 320 + R() * 40, 0.09, 0.55, 0.6); bits(x, sr, 0, 0.05, 5, 1500, 4200, 0.14, R, 0.008); }, 4, 0.05],
      walljump: [0.24, 0, (x, sr, R) => { wind(x, sr, 0, 0.08, glide(2600, 1200), 1.2, 0.6, fall(3), R); thump(x, sr, 0, 240, 110, 0.07, 0.9); modes(x, sr, 0, 540, [[1, 0.4, 0.03], [2.2, 0.3, 0.02]], 1, R, 0.08); wind(x, sr, 0.03, 0.15, glide(500, 1700), 1.1, 0.4, bell01(0.3), R); }, 3, 0.08],
      djump: [0.6, 1, (x, sr, R, y, X) => { for (const c of [x, y]) for (let k = 0; k < 3; k++) wind(c, sr, k * 0.055 + R() * 0.006, 0.09, glide(700 + k * 200, 2200 + k * 500), 1.2, 0.6 - k * 0.1, bell01(0.3), R); put(X, 0.02, 'celesta', 86, 0.1, -0.4); put(X, 0.07, 'celesta', 93, 0.08, 0.4); }, 3, 0.25],
      swing: [0.24, 0, (x, sr, R) => { const c = 0.85 + R() * 0.3, arc = (a, b, z) => u => u < 0.24 ? a * Math.pow(b / a, u / 0.24) : b * Math.pow(z / b, (u - 0.24) / 0.76); wind(x, sr, 0, 0.18, arc(800 * c, 3100 * c, 700 * c), 2.2, 1, bell01(0.2), R); wind(x, sr, 0.008, 0.11, arc(3800, 6800, 2800), 1.2, 0.3, bell01(0.28), R); thump(x, sr, 0, 190, 110, 0.07, 0.24); modes(x, sr, 0.03, 2650 * c, [[1, 0.05, 0.14], [2.41, 0.035, 0.1]], 1, R); }, 5, 0.06],   // 누른 뒤 40ms쯤에 가장 셈
      thrust: [0.32, 0, (x, sr, R) => { const c = 0.92 + R() * 0.16; wind(x, sr, 0, 0.075, glide(1500 * c, 5200 * c), 2.6, 1.1, bell01(0.55), R); wind(x, sr, 0.03, 0.17, glide(2600 * c, 900), 3, 0.5, bell01(0.12), R); thump(x, sr, 0.022, 150, 270, 0.06, 0.4, 0.4); modes(x, sr, 0.036, 3350 * c, [[1, 0.13, 0.24], [1.51, 0.08, 0.18], [2.32, 0.05, 0.1]], 1, R); modes(x, sr, 0.034, 900 * c, [[1, 0.2, 0.03], [1.7, 0.14, 0.02]], 1, R, 0.06); }, 3, 0.1],   // 찌르기: 곧게 좁아지는 바람 끝에 칼끝이 떨림
      dash: [0.42, 0, (x, sr, R) => { wind(x, sr, 0, 0.32, glide(300, 2600, 700), 0.9, 1, bell01(0.22), R); wind(x, sr, 0, 0.24, glide(3000, 7000, 3500), 0.8, 0.28, bell01(0.25), R); thump(x, sr, 0, 130, 65, 0.14, 0.8); for (let k = 0; k < 4; k++) wind(x, sr, 0.05 + k * 0.045, 0.035, () => 1300 + R() * 600, 1.2, 0.35 - k * 0.07, bell01(0.4), R); }, 3, 0.12],
      pogo: [0.42, 0, (x, sr, R, _, X) => { thump(x, sr, 0, 165, 390 + R() * 50, 0.16, 1, 0.45); thump(x, sr, 0.05, 330, 520, 0.12, 0.3, 0.6); wind(x, sr, 0, 0.05, () => 900, 1, 0.4, fall(4), R); put(X, 0, 'marimba', 67 + (R() * 3 | 0) * 2, 0.16); }, 3, 0.12],
      hit: [0.36, 0, (x, sr, R) => { const r = 0.9 + R() * 0.2; wind(x, sr, 0, 0.016, () => 3300 * r, 0.8, 3.4, u => (1 - u) ** 1.5, R); modes(x, sr, 0, 2350 * r, [[1, 1, 0.045], [1.43, 0.8, 0.035], [1.91, 0.55, 0.025], [2.6, 0.3, 0.018]], 1, R, 0.08); modes(x, sr, 0.001, 610 * r, [[1, 0.8, 0.06], [1.63, 0.6, 0.045]], 1, R, 0.06); thump(x, sr, 0, 240 * r, 96, 0.075, 1, 0.16); wind(x, sr, 0.012, 0.09, glide(4200 * r, 1500), 0.9, 1, fall(4), R); bits(x, sr, 0.015, 0.1, 6, 2200, 5200, 0.4, R, 0.012); sat(x, 1.3); }, 6, 0.1],   // 짝: 2~5kHz의 짧은 채찍 + 얕은 몸통
      crunch: [0.75, 0, (x, sr, R) => { wind(x, sr, 0, 0.014, () => 2700, 0.8, 4, u => (1 - u) ** 1.5, R); thump(x, sr, 0, 210, 58, 0.2, 1.1, 0.16); for (let k = 0; k < 6; k++) { const t = k * 0.036 + R() * 0.016; modes(x, sr, t, 900 + R() * 1500, [[1, 0.8, 0.045], [1.6, 0.6, 0.03], [2.4, 0.4, 0.02]], 1.5 - k * 0.16, R, 0.08); wind(x, sr, t, 0.03, () => 1800 + R() * 2400, 1.2, 1.9 - k * 0.22, fall(4), R); } bits(x, sr, 0.05, 0.45, 34, 1300, 5200, 0.8, R, 0.02); sat(x, 1.4); }, 4, 0.15],   // 와작: 껍데기가 여섯 번에 나눠 부서짐
      clink: [0.7, 0, (x, sr, R) => { modes(x, sr, 0, 1750 * (0.94 + R() * 0.12), [[1, 0.7, 0.35], [1.52, 0.5, 0.28], [2.63, 0.5, 0.3], [3.9, 0.35, 0.18], [5.4, 0.25, 0.1]], 0.7, R, 0.02); wind(x, sr, 0, 0.03, () => 4600, 0.8, 0.8, fall(4), R); thump(x, sr, 0, 260, 140, 0.05, 0.7); bits(x, sr, 0.01, 0.12, 8, 5200, 9500, 0.14, R, 0.02); }, 4, 0.25],
      hurt: [0.9, 0, (x, sr, R) => { wind(x, sr, 0, 0.02, () => 1900, 0.7, 3.4, u => (1 - u) ** 1.5, R); thump(x, sr, 0, 330, 74, 0.2, 1.1, 0.2); for (const [f, a] of [[740, 1], [784, 0.85], [1480, 0.5], [2093, 0.4], [3320, 0.25]]) modes(x, sr, 0.004, f, [[1, 0.5 * a, 0.5]], 1, R, 0.006); voice(x, sr, 0.015, 0.26, { f: glide(520, 230), F: [[820, 5, 1], [1500, 6, 0.8], [3000, 7, 0.4]], jit: 0.05, br: 0.3, env: bell01(0.12) }, 1.4, R); sat(x, 1.4); }, 3, 0.25],   // 윽: 반음으로 부딪는 유리 울림과 짧은 숨
      die: [2.4, 1, (x, sr, R, y, X) => { for (const c of [x, y]) { thump(c, sr, 0, 150, 36, 0.9, 1.4, 0.2); wind(c, sr, 0, 1.6, glide(2400, 160), 0.7, 0.8, fall(3), R, 'lp'); } sing(X, 0.05, 'cello', [{ t: 0, d: 0.5, m: 57, v: 1 }, { t: 0.5, d: 0.5, m: 53, v: 0.8 }, { t: 1, d: 1, m: 45, v: 0.7 }], 2.2, 0.6, 5); put(X, 0, 'bell', 45, 0.4, 0); }, 1, 0.5],
      heal: [1.6, 1, (x, sr, R, y, X) => { [74, 78, 81, 86].forEach((m, i) => { put(X, i * 0.075, 'kalimba', m, 0.3, i % 2 ? 0.35 : -0.35); }); put(X, 0.3, 'glass', 81, 0.16, 0); for (const c of [x, y]) wind(c, sr, 0, 0.9, glide(600, 2400), 1, 0.13, bell01(0.35), R); }, 1, 0.5],
      healCharge: [0.75, 1, (x, sr, R, y) => { for (const c of [x, y]) { wind(c, sr, 0, 0.7, glide(500, 1500), 3, 0.3, u => u * u * (1 - u) * 5, R); modes(c, sr, 0.05, 587, [[1, 0.1, 0.8], [1.5, 0.08, 0.7], [2.003, 0.05, 0.6]], 1, R, 0.006); } }, 2, 0.4],
      ready: [1, 1, (x, sr, R, y, X) => { put(X, 0, 'celesta', 81, 0.3, -0.2); put(X, 0.08, 'celesta', 88, 0.28, 0.25); }, 1, 0.45],
      shard: [0.4, 0, (x, sr, R) => { const f = 1760 * Math.pow(2, [0, 2, 4, 7, 9][R() * 5 | 0] / 12); modes(x, sr, 0, f, [[1, 0.7, 0.3], [2.32, 0.35, 0.18], [4.25, 0.2, 0.08]], 1, R, 0.004); wind(x, sr, 0, 0.012, () => 6000, 1, 0.3, fall(3), R); }, 6, 0.3],
      item: [3, 1, (x, sr, R, y, X) => { [62, 69, 74, 76, 81].forEach((m, i) => put(X, i * 0.13, 'harp', m, 0.34, (i - 2) * 0.2)); [[0.13, 86], [0.33, 88], [0.65, 93]].forEach(([t, m], i) => put(X, t, 'celesta', m, 0.2, i % 2 ? 0.4 : -0.4)); put(X, 0.65, 'harp', 86, 0.3, 0.2); put(X, 0.65, 'harp', 57, 0.3, -0.1); for (const c of [x, y]) wind(c, sr, 0.3, 1.2, glide(3500, 7000), 0.8, 0.05, bell01(0.4), R); }, 1, 0.45],
      ability: [4.2, 1, (x, sr, R, y, X) => { sing(X, 0, 'choir', [{ t: 0.1, d: 2.6, m: 62, v: 0.8 }], 3.6, 0.32, 3); sing(X, 0, 'choir', [{ t: 0.35, d: 2.4, m: 69, v: 0.8 }], 3.6, 0.28, 4); [50, 57, 62, 69, 74, 76, 81, 86, 88, 93].forEach((m, i) => put(X, 0.1 + i * 0.075, 'harp', m, 0.28, (i % 5 - 2) * 0.22)); [[0.9, 86], [1.15, 88], [1.35, 81], [1.75, 93]].forEach(([t, m]) => put(X, t, 'celesta', m, 0.26, 0.15)); put(X, 0, 'taiko', 0, 0.35, 0); }, 1, 0.5],
      rest: [2.8, 1, (x, sr, R, y, X) => { [[0, 69], [0.2, 74], [0.4, 76], [0.72, 81]].forEach(([t, m], i) => put(X, t, 'kalimba', m, 0.36, (i - 1.5) * 0.2)); put(X, 0, 'harp', 50, 0.32, 0); put(X, 0.72, 'harp', 57, 0.24, 0); for (const c of [x, y]) wind(c, sr, 0, 1.1, glide(400, 900, 350), 1, 0.12, bell01(0.4), R); }, 1, 0.5],
      wake: [3.8, 1, (x, sr, R, y, X) => { put(X, 0, 'bell', 50, 0.5, 0); put(X, 0, 'tongue', 62, 0.3, 0); put(X, 0.02, 'glass', 69, 0.12, 0.3); }, 1, 0.5],
      quest: [3, 1, (x, sr, R, y, X) => { sing(X, 0.05, 'ocarina', [{ t: 0, d: 0.28, m: 74, v: 0.8 }, { t: 0.28, d: 0.14, m: 76, v: 0.8 }, { t: 0.42, d: 0.3, m: 81, v: 0.95 }, { t: 0.72, d: 1.2, m: 78, v: 0.9 }], 2.4, 0.5, 8); [[0, 50], [0, 62], [0.42, 57], [0.42, 66], [0.72, 62], [0.8, 69], [0.88, 74]].forEach(([t, m], i) => put(X, t + 0.05, 'harp', m, 0.26, (i % 3 - 1) * 0.35)); put(X, 0.78, 'jingle', 0, 0.08, 0.3); }, 1, 0.4],
      memory: [4.6, 1, (x, sr, R, y, X) => { [81, 76, 74].forEach((m, k) => { const g = hit('glass', m, 0), c = X.ch[k % 2], n = 1.5 * sr | 0; for (let i = 0; i < n; i++) c[(k * 0.12 * sr | 0) + i] += (g.ch[0][n - i] || 0) * 2.2 * (i / n); }); [[1.7, MOT[0]], [2.15, MOT[1]], [2.4, MOT[2]]].forEach(([t, m], i) => { put(X, t, 'glass', m + 12, 0.24, (i - 1) * 0.4); put(X, t + 0.012, 'celesta', m, 0.16, (1 - i) * 0.3); }); sing(X, 0.4, 'choir', [{ t: 0.4, d: 2.8, m: 65, v: 0.6 }], 4, 0.2, 6); for (const c of [x, y]) wind(c, sr, 0, 3.6, glide(700, 1800, 600), 2, 0.12, bell01(0.42), R); }, 1, 0.6],
      travel: [2.6, 1, (x, sr, R, y, X) => { for (const c of [x, y]) { wind(c, sr, 0, 1.7, glide(250, 2600, 500), 1, 0.85, bell01(0.5), R); wind(c, sr, 0.3, 1.2, glide(2500, 7000, 3000), 0.9, 0.2, bell01(0.5), R); } for (let i = 0; i < 12; i++) put(X, 0.15 + i * 0.062, 'harp', 57 + [0, 5, 7, 12, 17, 19, 24, 29, 31, 36, 33, 36][i], 0.16 + i * 0.008, (i % 4 - 1.5) * 0.4); put(X, 1, 'celesta', 93, 0.16, 0); }, 1, 0.45],
      achieve: [3, 1, (x, sr, R, y, X) => { [[0, 62], [0, 69], [0.12, 74], [0.24, 76], [0.42, 81], [0.42, 66]].forEach(([t, m], i) => put(X, t, 'harp', m, 0.26, (i % 3 - 1) * 0.3)); sing(X, 0.36, 'horn', [{ t: 0.05, d: 0.9, m: 62, v: 0.8 }], 1.6, 0.26, 2); sing(X, 0.36, 'horn', [{ t: 0.05, d: 0.9, m: 66, v: 0.7 }], 1.6, 0.2, 3); put(X, 0.42, 'celesta', 93, 0.24, 0.2); put(X, 0.42, 'jingle', 0, 0.12, -0.3); put(X, 0.6, 'jingle', 0, 0.07, 0.3); }, 1, 0.4],
      secret: [3.2, 1, (x, sr, R, y, X) => { [[0, 74], [0.16, 80], [0.32, 78], [0.48, 85], [0.8, 81]].forEach(([t, m], i) => { put(X, t, 'glass', m, 0.26, i % 2 ? 0.45 : -0.45); put(X, t + 0.17, 'glass', m, 0.08, i % 2 ? -0.6 : 0.6); }); put(X, 0, 'tongue', 50, 0.24, 0); put(X, 0.8, 'tongue', 57, 0.2, 0); }, 1, 0.55],
      release: [3.6, 1, (x, sr, R, y, X) => { [57, 62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => put(X, 0.05 + i * 0.085, i % 2 ? 'celesta' : 'harp', m, 0.26, (i % 5 - 2) * 0.25)); sing(X, 0, 'choir', [{ t: 0.05, d: 1.7, m: 69, v: 0.8 }], 2.6, 0.32, 12); sing(X, 0, 'choir', [{ t: 0.2, d: 1.6, m: 66, v: 0.7 }], 2.6, 0.26, 13); for (const c of [x, y]) wind(c, sr, 0, 1.8, glide(600, 3800), 0.9, 0.28, bell01(0.3), R); }, 1, 0.5],
      flame: [1, 1, (x, sr, R, y) => { for (const c of [x, y]) { const p = Array.from({ length: 24 }, () => 0.55 + R() * 0.6); wind(c, sr, 0, 0.75, glide(350, 1500, 450), 0.6, 1.1, u => bell01(0.2)(u) * (p[u * 23 | 0] + (p[(u * 23 | 0) + 1 > 23 ? 23 : (u * 23 | 0) + 1] - p[u * 23 | 0]) * (u * 23 % 1)), R, 'lp'); wind(c, sr, 0, 0.5, glide(900, 3200, 1200), 0.8, 0.45, bell01(0.2), R); bits(c, sr, 0.05, 0.7, 14, 1500, 5200, 0.3, R, 0.008); thump(c, sr, 0, 110, 48, 0.4, 0.9); } }, 3, 0.15],
      ice: [1, 0, (x, sr, R) => { for (let k = 0; k < 9; k++) modes(x, sr, R() * R() * 0.16, 1500 * Math.pow(3.2, R()), [[1, 0.5, 0.25], [2.32, 0.3, 0.16], [4.1, 0.15, 0.08]], 0.4 + R() * 0.4, R, 0.02); wind(x, sr, 0, 0.09, () => 5200, 0.7, 0.8, fall(3), R); thump(x, sr, 0, 210, 100, 0.08, 0.8); bits(x, sr, 0.03, 0.4, 14, 3200, 8200, 0.16, R, 0.02); }, 4, 0.3],
      star: [1.3, 1, (x, sr, R, y, X) => { const up = R() * 5 - 2 | 0; [93, 88, 81].forEach((m, i) => put(X, i * (0.045 + R() * 0.025), 'celesta', m + up, 0.24, (i - 1) * 0.5)); for (const c of [x, y]) wind(c, sr, 0, 0.35, glide(7500, 3500), 1.2, 0.14, fall(3), R); }, 4, 0.5],
      gather: [0.95, 1, (x, sr, R, y) => { for (const c of [x, y]) { wind(c, sr, 0, 0.8, glide(180, 2300), 1.3, 1, u => u * u * Math.min(1, (1 - u) * 14), R); voice(c, sr, 0, 0.8, { f: glide(46, 118 + R() * 2), F: [[glide(260, 900), 3, 1], [glide(700, 2100), 4, 0.6]], jit: 0.03, sub: 0.5, trem: 13, env: u => u * Math.min(1, (1 - u) * 14) }, 1.2, R); for (let k = 0; k < 10; k++) modes(c, sr, 0.75 * Math.sqrt(k / 10), 700 + k * 260, [[1, 0.06, 0.08]], 1, R, 0.1); } }, 2, 0.3],
      croak: [0.75, 0, (x, sr, R) => { const f = 62 + R() * 8; voice(x, sr, 0, 0.42, { f: glide(f * 1.25, f), F: [[glide(420, 700), 5, 1], [glide(900, 1250), 6, 0.6], [2300, 6, 0.15]], jit: 0.05, sub: 0.6, trem: 24, env: bell01(0.3), soft: 0.7 }, 1.6, R); voice(x, sr, 0.44, 0.2, { f: glide(f * 1.5, f * 1.1), F: [[620, 5, 1], [1300, 6, 0.6]], jit: 0.04, sub: 0.5, trem: 30, env: bell01(0.25), soft: 0.7 }, 1.1, R); thump(x, sr, 0, 140, 70, 0.2, 0.5); sat(x, 1.4); }, 3, 0.25],
      splash: [0.9, 0, (x, sr, R) => { wind(x, sr, 0, 0.32, glide(700, 1900, 700), 0.7, 1, u => Math.min(1, u * 18) * (1 - u) ** 1.6, R); wind(x, sr, 0.02, 0.5, glide(3800, 5200), 0.8, 0.3, u => Math.min(1, u * 8) * (1 - u) ** 2, R); thump(x, sr, 0, 210, 80, 0.16, 0.9); for (let k = 0; k < 9; k++) { const f = 420 + R() * 1100; thump(x, sr, 0.05 + R() * 0.45, f, f * (1.4 + R() * 0.5), 0.05, 0.28 * R() + 0.06, 0.9); } }, 3, 0.2],
      land: [0.32, 0, (x, sr, R) => { thump(x, sr, 0, 150 + R() * 30, 66 + R() * 10, 0.09, 1.1, 0.2); wind(x, sr, 0.004, 0.09, glide(900, 380), 0.8, 1, fall(3), R); wind(x, sr, 0.02, 0.1, glide(2600, 1500), 0.9, 0.2, bell01(0.2), R); }, 2, 0.05],   // 폭: 발바닥과 옷자락
      boom: [1.9, 1, (x, sr, R, y) => { for (const c of [x, y]) { thump(c, sr, 0, 150, 33, 0.95, 1.9, 0.12); wind(c, sr, 0, 0.03, () => 1700, 0.6, 3, u => (1 - u) ** 2, R); wind(c, sr, 0.01, 1.2, glide(2600, 170), 0.6, 2.6, fall(2.4), R, 'lp'); wind(c, sr, 0.03, 0.7, glide(3800, 1300), 0.8, 0.9, fall(3), R); bits(c, sr, 0.18, 1.1, 22, 900, 3800, 0.4, R, 0.012); sat(c, 1.6); } }, 3, 0.35],   // 펑: 가장 낮고 길게 밀려나는 바람
      gate: [1.4, 0, (x, sr, R) => { wind(x, sr, 0, 0.26, () => 380, 1.4, 0.6, bell01(0.8), R); thump(x, sr, 0.22, 150, 40, 0.42, 1.8, 0.15); modes(x, sr, 0.22, 118, [[1, 0.8, 0.5], [1.73, 0.6, 0.38], [2.87, 0.5, 0.26], [4.4, 0.4, 0.16], [7.1, 0.25, 0.08]], 1, R, 0.04); wind(x, sr, 0.22, 0.2, glide(2600, 400), 0.7, 1.5, fall(4), R, 'lp'); modes(x, sr, 0.22, 470, [[1, 0.5, 0.14], [1.6, 0.4, 0.1], [2.7, 0.3, 0.06]], 1, R, 0.05); bits(x, sr, 0.26, 0.6, 14, 500, 2600, 0.45, R, 0.02); sat(x, 1.5); }, 1, 0.4],
      crumble: [0.7, 0, (x, sr, R) => { for (let k = 0; k < 6; k++) { const t = R() * 0.32; thump(x, sr, t, 220 + R() * 120, 110, 0.05, 0.45); wind(x, sr, t, 0.06, () => 700 + R() * 900, 1, 0.6, fall(3), R); } bits(x, sr, 0, 0.5, 24, 600, 3200, 0.35, R, 0.016); }, 3, 0.12],
      breakwall: [1.4, 0, (x, sr, R) => { thump(x, sr, 0, 240, 82, 0.16, 1.1, 0.16); wind(x, sr, 0, 0.02, () => 2300, 0.7, 2.8, u => (1 - u) ** 2, R); for (let k = 0; k < 15; k++) { const t = k ? 0.05 + 0.75 * Math.pow(k / 15, 1.25) + R() * 0.02 : 0, a = 1.4 * Math.pow(1 - k / 16, 0.9); modes(x, sr, t, 420 + R() * 900, [[1, 0.8, 0.055], [1.78, 0.6, 0.04], [3.05, 0.45, 0.026], [4.6, 0.25, 0.016]], a, R, 0.06); thump(x, sr, t, 210 + R() * 60, 120, 0.045, 0.5 * a); wind(x, sr, t, 0.02, () => 3000, 0.8, 0.7 * a, fall(4), R); } bits(x, sr, 0.1, 1, 40, 1100, 4800, 0.4, R, 0.016); sat(x, 1.3); }, 2, 0.25],   // 와르르: 벽돌이 차례로 떨어져 구름
      rock: [0.5, 0, (x, sr, R) => { const f = 0.9 + R() * 0.2; for (const [t, a] of [[0, 1], [0.052 + R() * 0.02, 0.45]]) { modes(x, sr, t, 760 * f, [[1, 1, 0.05], [1.57, 0.8, 0.04], [2.36, 0.6, 0.028], [3.9, 0.3, 0.016]], 1.2 * a, R, 0.05); wind(x, sr, t, 0.012, () => 2300, 0.8, 1.8 * a, u => (1 - u) ** 2, R); } thump(x, sr, 0, 190, 84, 0.09, 1, 0.16); bits(x, sr, 0.04, 0.24, 9, 1000, 3200, 0.3, R, 0.012); sat(x, 1.2); }, 4, 0.15],   // 딱: 돌과 돌
      spit: [0.26, 0, (x, sr, R) => { wind(x, sr, 0, 0.09, glide(2100, 700), 1.4, 0.9, fall(3), R); thump(x, sr, 0.01, 520, 190, 0.1, 0.8, 0.35); thump(x, sr, 0.035, 300, 520, 0.05, 0.25, 0.9); }, 3, 0.1],
      pop: [0.32, 0, (x, sr, R) => { thump(x, sr, 0, 420, 900 + R() * 200, 0.05, 1, 0.8); wind(x, sr, 0, 0.05, () => 2400, 0.8, 0.6, fall(4), R); bits(x, sr, 0.02, 0.16, 8, 1300, 4200, 0.2, R, 0.012); thump(x, sr, 0, 170, 90, 0.07, 0.6); }, 4, 0.18],
      tick: [0.12, 0, (x, sr, R) => { modes(x, sr, 0, 1180, [[1, 0.7, 0.045], [2.57, 0.35, 0.025], [4.1, 0.2, 0.012]], 1, R, 0.02); thump(x, sr, 0, 330, 210, 0.02, 0.35); }, 3, 0.03],
      select: [0.8, 0, (x, sr, R, _, X) => { put(X, 0, 'kalimba', 76, 0.4); put(X, 0.075, 'kalimba', 81, 0.4); }, 1, 0.18],
      deny: [0.4, 0, (x, sr, R, _, X) => { put(X, 0, 'marimba', 62, 0.5); put(X, 0.1, 'marimba', 59, 0.45); put(X, 0, 'wood', 67, 0.12); put(X, 0.1, 'wood', 64, 0.1); wind(x, sr, 0, 0.05, () => 500, 1, 0.2, fall(4), R); }, 1, 0.05],
      map: [0.45, 0, (x, sr, R) => { for (let k = 0; k < 5; k++) wind(x, sr, k * 0.055 + R() * 0.02, 0.08, glide(1500 + R() * 1500, 3500), 0.9, 0.5 + R() * 0.3, bell01(0.3), R); bits(x, sr, 0, 0.32, 14, 2500, 6500, 0.16, R, 0.005); }, 3, 0.05],
      chirp: [0.5, 0, (x, sr, R) => { const n = 2 + (R() * 2 | 0), f = 2300 + R() * 900; for (let k = 0; k < n; k++) thump(x, sr, k * 0.1 + R() * 0.02, f * (0.8 + R() * 0.15), f * (1.25 + R() * 0.3), 0.055, 0.7, 0.7); wind(x, sr, 0, 0.04, () => 4200, 2, 0.12, fall(3), R); }, 4, 0.3],
      gust: [1.5, 1, (x, sr, R, y) => { const a = 0.38 + R() * 0.15; for (const c of [x, y]) { wind(c, sr, 0, 1.4, glide(260, 950 + R() * 300, 300), 0.9, 1, bell01(a), R); wind(c, sr, 0.1, 1.2, glide(1200, 2900, 1400), 2.4, 0.22, bell01(a), R); } }, 3, 0.25],
      toll: [4.2, 1, (x, sr, R, y, X) => { for (const c of [x, y]) { modes(c, sr, 0, 110, [[0.5, 0.5, 4], [1, 0.9, 3.4], [1.004, 0.5, 3], [1.19, 0.5, 2.6], [1.5, 0.3, 1.9], [2, 0.9, 2.4], [2.008, 0.5, 2.1], [2.52, 0.35, 1.5], [3.01, 0.4, 1.3], [4.17, 0.35, 0.9], [5.43, 0.25, 0.55], [6.8, 0.18, 0.35], [8.2, 0.12, 0.2]], 0.7, R, 0.002); wind(c, sr, 0, 0.05, () => 2300, 0.7, 1.4, fall(4), R); thump(c, sr, 0, 150, 70, 0.16, 0.9); } }, 1, 0.4],
      feather: [0.4, 0, (x, sr, R) => { for (let k = 0; k < 4; k++) wind(x, sr, k * 0.05 + R() * 0.012, 0.07, glide(1500, 3400), 1, 0.7 - k * 0.1, bell01(0.35), R); }, 3, 0.15],
      swoop: [0.85, 0, (x, sr, R) => { const c = 0.9 + R() * 0.2; wind(x, sr, 0, 0.75, glide(330 * c, 2300 * c, 420 * c), 1.5, 1.1, bell01(0.45), R); wind(x, sr, 0.1, 0.55, glide(2400, 5200, 2200), 1.4, 0.25, bell01(0.45), R); thump(x, sr, 0.2, 120, 75, 0.3, 0.35); }, 3, 0.2],
    };
    // 새 지역의 장치와 적
    Object.assign(FX, {
      // 울림버섯: 속 빈 갓을 치면 둥 하고 배가 울리고, 같은 소리가 두 번 되돌아옴
      hum: [2.6, 1, (x, sr, R, y, X) => { const m = [50, 55, 57][R() * 3 | 0], f = mtof(m), w = 5 + R(); for (const [k, [t, a]] of [[0, 1], [0.3, 0.4], [0.62, 0.18]].entries()) { for (const [i, c] of [x, y].entries()) { const g = k ? ((k + i) % 2 ? 1.3 : 0.6) : 1; modes(c, sr, t, f, [[1, 0.9, 1.5], [1.006, 0.7, 1.3], [2, 0.4, 0.8], [3.02, 0.3, 0.5], [4.7, 0.22, 0.2]], a * g, R, 0.01); thump(c, sr, t, 190, 82, 0.14, 0.9 * a * g); wind(c, sr, t, 0.16, glide(1500, 420), 0.9, 0.6 * a * g, fall(3), R); } } for (const c of [x, y]) for (let i = 0; i < c.length; i++) c[i] *= 0.82 + 0.18 * Math.cos(TAU * w * i / sr); sing(X, 0.04, 'choir', [{ t: 0, d: 0.9, m: m + 12, v: 0.7 }], 1.6, 0.3, 21); }, 4, 0.6],
      // 잠귀쟁이: 콧소리를 삼키며 화들짝 / 몸을 말고 데굴데굴
      startle: [0.6, 0, (x, sr, R) => { const f = 0.9 + R() * 0.2; wind(x, sr, 0, 0.1, glide(700, 1500), 2.4, 0.8, bell01(0.7), R); voice(x, sr, 0.09, 0.24, { f: glide(270 * f, 780 * f), F: [[glide(620, 1000), 5, 1], [glide(1700, 2500), 6, 0.55]], jit: 0.03, br: 0.16, env: bell01(0.35), soft: 0.6 }, 1.5, R); voice(x, sr, 0.36, 0.1, { f: () => 820 * f, F: [[1050, 6, 1], [2500, 7, 0.4]], jit: 0.02, br: 0.2, env: bell01(0.2), soft: 0.6 }, 0.8, R); thump(x, sr, 0.09, 230, 140, 0.05, 0.4); }, 4, 0.18],
      tumble: [1, 0, (x, sr, R) => { for (let k = 0; k < 9; k++) { const t = 0.8 * Math.pow(k / 9, 0.82) + R() * 0.012, a = 1 - k * 0.07; thump(x, sr, t, 250 + R() * 60, 95, 0.07, 0.9 * a); wind(x, sr, t, 0.07, glide(1900, 700), 0.9, 0.7 * a, fall(3), R); bits(x, sr, t, 0.05, 3, 900, 3000, 0.22 * a, R, 0.01); } }, 3, 0.1],
      // 풀무: 나무 손잡이가 딱, 가죽이 삐걱, 바람이 훅
      bellows: [1.3, 1, (x, sr, R, y) => { for (const c of [x, y]) { modes(c, sr, 0, 420 * (0.95 + R() * 0.1), [[1, 0.7, 0.05], [1.9, 0.5, 0.035], [3.3, 0.35, 0.025]], 1.1, R, 0.04); thump(c, sr, 0, 210, 90, 0.09, 0.9); for (let k = 0; k < 8; k++) modes(c, sr, 0.03 + k * 0.022 + R() * 0.006, 260 + k * 26, [[1, 0.2, 0.03], [2.6, 0.18, 0.02]], 1, R, 0.05); wind(c, sr, 0.05, 1.1, glide(420, 1700, 520), 0.8, 1.3, u => Math.min(1, u * 9) * (1 - u) ** 1.4, R); wind(c, sr, 0.05, 0.7, glide(2600, 4600, 2400), 1, 0.35, u => Math.min(1, u * 10) * (1 - u) ** 2, R); } }, 3, 0.25],
      // 두레박: 밧줄이 끼익, 물통이 덜컥
      bucket: [0.9, 0, (x, sr, R) => { modes(x, sr, 0, 300 * (0.93 + R() * 0.14), [[1, 0.8, 0.07], [1.7, 0.6, 0.05], [2.9, 0.4, 0.03]], 1, R, 0.05); thump(x, sr, 0, 190, 85, 0.08, 0.8); const f = 330 + R() * 90; for (let k = 0; k < 16; k++) modes(x, sr, 0.08 + 0.42 * Math.pow(k / 16, 0.85) + R() * 0.006, f * (1 + 0.16 * Math.sin(k / 16 * 3)), [[1, 0.28, 0.04], [2.7, 0.24, 0.03], [5.1, 0.14, 0.015]], Math.sin((k + 1) / 17 * Math.PI), R, 0.02); modes(x, sr, 0.5, 980, [[1, 0.1, 0.14], [2.2, 0.07, 0.1]], 1, R, 0.03); }, 3, 0.25],
      // 항아리: 덜그럭거림 · 굴러감 · 깨짐
      jar: [0.8, 0, (x, sr, R) => { let t = 0; const f = 520 + R() * 80; for (let k = 0; k < 7; k++) { const a = 0.6 + 0.4 * k / 7; modes(x, sr, t, f * (k % 2 ? 1.16 : 1), [[1, 0.8, 0.07], [2.3, 0.4, 0.04], [4.1, 0.25, 0.025]], a, R, 0.04); thump(x, sr, t, 230, 130, 0.05, 0.6 * a); t += 0.115 - k * 0.009 + R() * 0.01; } }, 3, 0.2],
      jarroll: [1.3, 0, (x, sr, R) => { let t = 0, k = 0; const f = 430 + R() * 60; wind(x, sr, 0, 1.2, glide(240, 620), 0.8, 0.8, bell01(0.55), R); while (t < 1.05) { const a = Math.sin(Math.min(1, t / 1.15 + 0.12) * Math.PI); modes(x, sr, t, f * (1 + (k % 3) * 0.13), [[1, 0.6, 0.05], [2.3, 0.35, 0.03], [4.2, 0.2, 0.02]], a, R, 0.05); thump(x, sr, t, 180, 95, 0.05, 0.6 * a); t += Math.max(0.045, 0.13 - k * 0.009); k++; } }, 3, 0.2],
      potbreak: [0.95, 0, (x, sr, R) => { const f = 0.9 + R() * 0.2; thump(x, sr, 0, 420 * f, 150, 0.09, 1.1, 0.3); wind(x, sr, 0, 0.07, () => 2600, 0.7, 1.4, fall(4), R); for (let k = 0; k < 9; k++) modes(x, sr, R() * R() * 0.16, (560 + R() * 1500) * f, [[1, 0.6, 0.07], [2.31, 0.4, 0.05], [4.4, 0.24, 0.03]], 0.9 - k * 0.06, R, 0.04); bits(x, sr, 0.03, 0.6, 26, 1100, 5200, 0.5, R, 0.022); sat(x, 1.3); }, 5, 0.2],
      // 걸쇠: 톱니가 또르륵, 쇠막대가 철컥
      latch: [1, 0, (x, sr, R) => { for (let k = 0; k < 4; k++) modes(x, sr, k * 0.055, 1300 + k * 90, [[1, 0.5, 0.04], [2.4, 0.4, 0.03]], 1.4, R, 0.03); modes(x, sr, 0.25, 392, [[1, 0.6, 0.32], [1.51, 0.5, 0.26], [2.74, 0.5, 0.24], [4.6, 0.35, 0.15], [7.3, 0.2, 0.08]], 1, R, 0.02); thump(x, sr, 0.25, 230, 90, 0.12, 1.1); wind(x, sr, 0.25, 0.05, () => 3200, 0.8, 1, fall(4), R); }, 2, 0.35],
      // 뒤집기: 해 → 달은 반짝임이 빨려 들다 딱 굳고, 달 → 해는 녹아 풀려 오름 (자주 쓰므로 짧고 작게)
      freeze: [1.5, 1, (x, sr, R, y, X) => { for (const c of [x, y]) { wind(c, sr, 0, 0.17, glide(1200, 5200), 1.3, 0.7, u => u * u, R); for (let k = 0; k < 7; k++) modes(c, sr, 0.15 + R() * 0.05, 1250 * Math.pow(3, R()), [[1, 0.3, 0.12], [2.32, 0.2, 0.08], [4.1, 0.1, 0.05]], 0.8, R, 0.02); thump(c, sr, 0.16, 260, 120, 0.09, 0.8); modes(c, sr, 0.16, 700, [[1, 0.35, 0.05], [1.8, 0.25, 0.03]], 1, R, 0.05); } put(X, 0.17, 'glass', 85, 0.13, 0.35); put(X, 0.17, 'glass', 78, 0.16, -0.35); }, 3, 0.45],
      thaw: [1.4, 1, (x, sr, R, y, X) => { for (const c of [x, y]) { wind(c, sr, 0, 0.6, glide(600, 2600), 0.9, 0.6, bell01(0.25), R); for (let k = 0; k < 6; k++) { const f = 500 + R() * 900; thump(c, sr, 0.03 + R() * 0.35, f, f * 1.6, 0.05, 0.22, 0.8); } } [[0, 73], [0.07, 78], [0.14, 81], [0.21, 85]].forEach(([t, m], i) => put(X, t + R() * 0.012, 'harp', m, 0.26, (i - 1.5) * 0.3)); put(X, 0.21, 'celesta', 90, 0.1, 0.2); }, 3, 0.4],
      // 풍로: 뜨거운 숨을 후 들이쉬고 / 불바람을 길게 내뿜음
      inhale: [1, 0, (x, sr, R) => { wind(x, sr, 0, 0.86, glide(380, 1900), 1.4, 1.2, u => Math.pow(u, 1.6) * Math.min(1, (1 - u) * 16), R); voice(x, sr, 0, 0.84, { f: glide(74, 150), F: [[glide(330, 760), 4, 1], [glide(900, 1700), 5, 0.6]], jit: 0.08, br: 0.55, env: u => u * u * Math.min(1, (1 - u) * 14), soft: 0.7 }, 1.2, R); for (let k = 0; k < 10; k++) modes(x, sr, 0.2 + k * 0.06 + R() * 0.02, 640 + R() * 500, [[1, 0.2, 0.05], [2.4, 0.14, 0.03]], k / 10, R, 0.04); }, 2, 0.15],
      fireblow: [1.3, 1, (x, sr, R, y) => { for (const c of [x, y]) { const p = Array.from({ length: 30 }, () => 0.7 + R() * 0.45), e = u => Math.min(1, u * 14) * Math.min(1, (1 - u) * 3.4) * (p[u * 28 | 0] + (p[(u * 28 | 0) + 1] - p[u * 28 | 0]) * (u * 28 % 1)); thump(c, sr, 0, 150, 55, 0.35, 1.2); wind(c, sr, 0, 1.15, glide(900, 2100, 700), 0.6, 1.5, e, R, 'lp'); wind(c, sr, 0, 1.05, glide(1500, 3600, 1700), 0.8, 0.7, e, R); bits(c, sr, 0.05, 1, 24, 1300, 5000, 0.4, R, 0.009); sat(c, 1.4); } }, 2, 0.2],
      // 석등나방: 종이 날개가 파르르, 등갓이 짤랑 / 돌로 굳음
      mothcall: [0.75, 0, (x, sr, R, _, X) => { for (let k = 0; k < 9; k++) wind(x, sr, k * 0.042 + R() * 0.006, 0.04, glide(1500, 3000), 1.1, 0.8 * Math.sin((k + 1) / 10 * Math.PI), bell01(0.35), R); const f = 1480 + R() * 260; for (const [t, r] of [[0.1, 1], [0.24, 1.335]]) modes(x, sr, t, f * r, [[1, 0.4, 0.28], [2.32, 0.2, 0.16], [4.2, 0.1, 0.07]], 0.8, R, 0.01); }, 4, 0.3],
      petrify: [0.7, 0, (x, sr, R) => { for (let k = 0; k < 14; k++) { const u = k / 14; modes(x, sr, 0.2 * (1 - (1 - u) ** 2) + R() * 0.006, 1900 - 1300 * u, [[1, 0.4, 0.02], [1.8, 0.3, 0.014]], 0.4 + u * 0.6, R, 0.05); } wind(x, sr, 0, 0.24, glide(2600, 800), 1, 0.7, bell01(0.8), R); modes(x, sr, 0.22, 330 * (0.93 + R() * 0.14), [[1, 0.8, 0.09], [1.8, 0.6, 0.06], [3.1, 0.4, 0.035]], 1, R, 0.05); thump(x, sr, 0.22, 200, 80, 0.12, 0.9); }, 4, 0.2],
      // 별 고리: 손에 걸리는 순간 유리 고리가 울림
      hook: [1.1, 1, (x, sr, R, y, X) => { const m = [81, 83, 86][R() * 3 | 0]; put(X, 0.02 + R() * 0.006, 'glass', m, 0.26, -0.25); put(X, 0.05, 'celesta', m + 7, 0.16, 0.3); for (const c of [x, y]) { wind(c, sr, 0, 0.3, glide(800, 3200, 1400), 1.2, 0.7, bell01(0.35), R); modes(c, sr, 0.015, 620, [[1, 0.3, 0.04], [2.2, 0.2, 0.03]], 1, R, 0.04); } }, 5, 0.35],
    });
    // 보스마다 다른 울음
    const ROAR = {
      _(x, sr, R) { voice(x, sr, 0, 1.4, { f: glide(78, 122, 52), F: [[glide(380, 820, 330), 3.5, 1], [glide(900, 1700, 800), 4, 0.7], [2700, 4, 0.25]], jit: 0.09, sub: 0.8, br: 0.25, env: bell01(0.22), soft: 0.8 }, 1.6, R); wind(x, sr, 0, 1.3, glide(420, 1100, 260), 0.7, 0.7, bell01(0.25), R); thump(x, sr, 0, 95, 42, 0.7, 0.8); sat(x, 1.8); },
      boss(x, sr, R) { ROAR._(x, sr, R); voice(x, sr, 0.05, 1.5, { f: glide(52, 84, 38), F: [[glide(260, 560, 220), 3, 1], [glide(700, 1100, 500), 4, 0.6]], jit: 0.12, sub: 1, br: 0.2, trem: 19, env: bell01(0.3), soft: 0.8 }, 1.2, R); sat(x, 1.4); },
      warden(x, sr, R) { voice(x, sr, 0, 1.3, { f: glide(60, 88, 46), F: [[glide(300, 640, 280), 5, 1], [glide(1100, 1500, 900), 6, 0.6]], jit: 0.16, sub: 0.9, br: 0.3, trem: 27, env: bell01(0.25), soft: 0.8 }, 1.5, R); bits(x, sr, 0, 1, 34, 300, 1700, 0.5, R, 0.03); for (let k = 0; k < 8; k++) modes(x, sr, 0.1 + R() * 0.7, 900 + R() * 2100, [[1, 0.14, 0.5], [2.3, 0.08, 0.3]], 1, R); thump(x, sr, 0, 110, 45, 0.6, 1); sat(x, 1.6); },
      owl(x, sr, R) { voice(x, sr, 0, 0.5, { f: glide(330, 390, 300), F: [[430, 7, 1.2], [1100, 6, 0.3]], jit: 0.02, br: 0.2, env: bell01(0.3), soft: 0.35 }, 1.4, R); voice(x, sr, 0.42, 1, { f: glide(640, 1180, 420), F: [[glide(1100, 2100, 900), 4, 1], [3300, 4, 0.6]], jit: 0.07, sub: 0.6, br: 0.45, trem: 31, env: bell01(0.2), soft: 0.8 }, 1.2, R); wind(x, sr, 0.3, 1, glide(700, 2400, 600), 0.9, 0.6, bell01(0.3), R); sat(x, 1.5); },
      keeper(x, sr, R) { voice(x, sr, 0, 1.45, { f: glide(66, 104, 48), F: [[glide(340, 720, 260), 4, 1], [glide(820, 1300, 620), 5, 0.6], [2300, 5, 0.12]], jit: 0.06, sub: 0.9, br: 0.15, trem: 21, env: bell01(0.35), soft: 0.7 }, 1.8, R); for (let k = 0; k < 14; k++) { const f = 170 + R() * 420; thump(x, sr, R() * 1.2, f, f * 1.6, 0.07, 0.4, 0.8); } wind(x, sr, 0, 1.2, () => 650, 0.8, 0.4, bell01(0.3), R); sat(x, 1.6); },
      crab(x, sr, R) { voice(x, sr, 0, 1.3, { f: glide(70, 105, 58), F: [[glide(500, 1000, 420), 6, 1], [glide(1300, 2300, 1100), 7, 0.8], [3400, 6, 0.3]], jit: 0.2, sub: 0.7, br: 0.35, trem: 36, env: bell01(0.2), soft: 0.9 }, 1.4, R); for (let k = 0; k < 5; k++) modes(x, sr, k * 0.16 + R() * 0.05, 430 + R() * 260, [[1, 0.35, 0.3], [2.4, 0.3, 0.24], [4.1, 0.2, 0.15]], 1, R, 0.02); wind(x, sr, 0, 1.4, glide(300, 900, 250), 0.6, 1.1, bell01(0.3), R, 'lp'); sat(x, 1.6); },
      hart(x, sr, R) { voice(x, sr, 0, 1.7, { f: u => 196 * Math.pow(2, [0, 0.9, 1.5, 1.2, 0.3][u * 4 | 0] + ([0, 0.9, 1.5, 1.2, 0.3, 0.3][(u * 4 | 0) + 1] - [0, 0.9, 1.5, 1.2, 0.3][u * 4 | 0]) * (u * 4 % 1)), F: [[glide(620, 1300, 700), 5, 1], [glide(1500, 2600, 1500), 6, 0.6], [3600, 6, 0.3]], jit: 0.03, sub: 0.35, br: 0.28, env: bell01(0.35), soft: 0.55 }, 1.5, R); voice(x, sr, 0.05, 1.5, { f: glide(65, 98, 49), F: [[glide(300, 600, 260), 3, 1]], jit: 0.08, sub: 0.8, br: 0.2, env: bell01(0.3) }, 1, R); modes(x, sr, 0.35, 1320, [[1, 0.1, 1], [1.5, 0.07, 0.9], [2.01, 0.05, 0.7]], 1, R); sat(x, 1.4); },
    };
    // 인물별 말소리: 목의 생김새(포먼트)와 울리는 방식 자체가 다름
    const VOW = [[700, 1200], [420, 2100], [340, 850], [520, 1750], [600, 950], [300, 2300]];
    const TALK = {
      talk1(x, sr, R) { const v = VOW[R() * 6 | 0], f = 92 + R() * 26; voice(x, sr, 0, 0.17, { f: glide(f * 1.1, f * (0.85 + R() * 0.2)), F: [[v[0] * 0.8, 6, 1], [v[1] * 0.75, 8, 0.5], [2100, 8, 0.2]], jit: 0.12, sub: 0.7, br: 0.12, env: bell01(0.25) }, 1.4, R); modes(x, sr, 0, 480, [[1, 0.12, 0.04], [2.6, 0.08, 0.02]], 1, R, 0.1); },                       // 늙은 나무: 낮고 갈라진 목
      talk2(x, sr, R) { const f = 620 + R() * 260; thump(x, sr, 0, f, f * (1.25 + R() * 0.4), 0.1, 0.8, 0.8); thump(x, sr, 0.055, f * 2 * 1.1, f * 2 * 1.3, 0.05, 0.16, 0.8); voice(x, sr, 0, 0.12, { f: glide(f, f * 1.35), F: [[900, 6, 0.8], [2600, 8, 0.6]], jit: 0.02, br: 0.12, env: bell01(0.3) }, 0.6, R); },                                          // 어린 버섯: 뾱뾱 톡 쏘는 맑은 소리
      talk3(x, sr, R) { const v = VOW[R() * 6 | 0]; voice(x, sr, 0, 0.2, { f: () => 190, F: [[v[0] * 1.15, 9, 1], [v[1] * 1.1, 11, 0.9], [3400, 7, 0.5]], br: 0.94, jit: 0.05, env: bell01(0.4), soft: 0.95 }, 2.4, R); wind(x, sr, 0, 0.05, () => 5200, 1, 0.12, bell01(0.4), R); },                                                        // 나방: 숨만으로 속삭임
      talk4(x, sr, R, X) { const m = [76, 78, 81, 83, 86][R() * 5 | 0]; put(X, 0, 'glass', m, 0.3); put(X, 0.05 + R() * 0.03, 'celesta', m + [7, 12, 16][R() * 3 | 0], 0.26); voice(x, sr, 0, 0.15, { f: () => mtof(m - 12), F: [[1500, 9, 0.6], [2900, 10, 0.5]], br: 0.2, env: bell01(0.2) }, 0.35, R); },                                              // 정동: 유리 종이 부딪는 말
      talk5(x, sr, R) { const f = 128 + R() * 44; voice(x, sr, 0, 0.16, { f: glide(f, f * 0.8), F: [[glide(380, 760), 7, 1], [glide(1500, 1050), 8, 0.7]], jit: 0.04, sub: 0.3, trem: 34, env: bell01(0.2), soft: 0.8 }, 1.7, R); thump(x, sr, 0.02, 260, 420, 0.05, 0.25, 0.8); },                                                                          // 늪 사공: 그르륵 떠는 목
      talk6(x, sr, R) { const f = 235 * Math.pow(2, [0, 2, 4, 7][R() * 4 | 0] / 12), up = R() < 0.5 ? 1.07 : 0.93; voice(x, sr, 0, 0.26, { f: u => f * Math.pow(up, u) * (1 + 0.008 * Math.sin(u * 9)), F: [[280, 5, 1.3], [1050, 9, 0.22], [2300, 9, 0.12]], jit: 0.012, br: 0.05, env: bell01(0.4), soft: 0.3 }, 1.7, R); },                                                   // 입을 다물고 흥얼거리는 따뜻한 콧소리
    };
    // 왼손 장갑: 손가락을 툭 맞부딪고, 두꺼운 가죽 안에서 짧게 웅얼거림 (높낮이가 거의 없음)
    TALK.talk7 = (x, sr, R) => { const f = 128 + R() * 16, v = VOW[R() * 6 | 0]; voice(x, sr, 0.012, 0.13, { f: glide(f * 1.04, f * 0.88), F: [[v[0] * 0.7 + 90, 5, 1.2], [v[1] * 0.55 + 260, 6, 0.4]], jit: 0.05, sub: 0.25, br: 0.14, env: bell01(0.14), soft: 0.28 }, 1.9, R); thump(x, sr, 0, 240, 130, 0.045, 0.55); wind(x, sr, 0, 0.05, glide(1500, 700), 1.1, 0.5, fall(3), R); };
    for (const k in TALK) FX[k] = [k === 'talk4' ? 0.6 : 0.3, 0, (x, sr, R, _, X) => TALK[k](x, sr, R, X), 7, k === 'talk3' ? 0.25 : k === 'talk4' ? 0.35 : 0.12];
    // ── 환경음: 바탕(이음매 없이 도는 10초) + 가끔 나는 소리 ──
    const AIR = {
      bird1: [1.3, (x, sr, R) => { const f = 2600 + R() * 700, n = 3 + (R() * 4 | 0); for (let k = 0; k < n; k++) thump(x, sr, k * 0.13 + R() * 0.02, f * (1.15 + 0.12 * Math.sin(k * 2.1)), f * (0.92 + R() * 0.1), 0.075, 0.5 * Math.sin((k + 1) / (n + 1) * Math.PI), 0.6); }],
      bird2: [1.4, (x, sr, R) => { const f = 1700 + R() * 400; thump(x, sr, 0, f * 1.05, f, 0.24, 0.4, 0.5); thump(x, sr, 0.3, f * 1.34, f * 1.3, 0.12, 0.3, 0.5); thump(x, sr, 0.46, f * 0.92, f * 0.88, 0.4, 0.4, 0.5); }],
      cricket: [1.1, (x, sr, R) => { const f = 4300 + R() * 500; for (let g = 0; g < 3; g++) for (let k = 0; k < 4; k++) thump(x, sr, g * 0.3 + k * 0.032, f, f * 0.99, 0.02, 0.3, 0.5); }],
      frog: [0.9, (x, sr, R) => { const f = 150 + R() * 120, n = 1 + (R() * 3 | 0); for (let k = 0; k < n; k++) voice(x, sr, k * 0.24, 0.16, { f: glide(f, f * 1.25), F: [[glide(500, 900), 6, 1], [1700, 7, 0.4]], trem: 40, jit: 0.03, env: bell01(0.35) }, 1, R); }],
      drip: [0.6, (x, sr, R) => { const f = 700 + R() * 1200; thump(x, sr, 0, f, f * 1.7, 0.06, 0.6, 0.7); thump(x, sr, 0.07 + R() * 0.06, f * 1.4, f * 2.1, 0.035, 0.25, 0.7); modes(x, sr, 0, f * 2.3, [[1, 0.08, 0.1]], 1, R); }],
      crackle: [0.5, (x, sr, R) => { bits(x, sr, 0, 0.35, 4 + R() * 9 | 0, 900, 4800, 0.7, R, 0.007); if (R() < 0.4) wind(x, sr, 0, 0.12, () => 1300, 0.8, 0.4, fall(4), R); }],
      rustle: [1.3, (x, sr, R) => { wind(x, sr, 0, 1.2, () => 3300 + R() * 60, 0.6, 0.4, bell01(0.3 + R() * 0.3), R); bits(x, sr, 0, 1, 18, 2500, 6500, 0.12, R, 0.005); }],
      hoot: [2, (x, sr, R) => { for (const [t, d] of [[0, 0.22], [0.5, 0.7]]) voice(x, sr, t, d, { f: glide(330, 345, 318), F: [[350, 6, 1.4], [900, 6, 0.15]], jit: 0.01, br: 0.1, env: bell01(0.3), soft: 0.2 }, 1, R); }],
      creak: [1.2, (x, sr, R) => { const f = 190 + R() * 120; for (let k = 0; k < 26; k++) modes(x, sr, 0.9 * Math.pow(k / 26, 0.8) + R() * 0.012, f * (1 + k * 0.012), [[1, 0.3, 0.05], [2.7, 0.25, 0.03], [4.9, 0.15, 0.02]], Math.sin((k + 1) / 28 * Math.PI), R, 0.02); }],
      icecrack: [1.6, (x, sr, R) => { const f = 2100 + R() * 900; thump(x, sr, 0, f, f * 0.32, 0.5, 0.4, 0.12); modes(x, sr, 0.01, f * 0.5, [[1, 0.12, 0.6], [2.3, 0.08, 0.4]], 1, R); bits(x, sr, 0, 0.4, 8, 2400, 7000, 0.2, R, 0.012); }],
      chime: [2.4, (x, sr, R, X) => { for (let k = 0; k < 3; k++) put(X, k * (0.12 + R() * 0.3), 'glass', [86, 88, 91, 93, 98][R() * 5 | 0], 0.18 + R() * 0.12); }],
      rumble: [3, (x, sr, R) => { wind(x, sr, 0, 2.8, glide(80, 130, 70), 0.8, 1.3, bell01(0.4), R, 'lp'); bits(x, sr, 0.6, 1.6, 9, 300, 1500, 0.1, R, 0.02); }],
      flit: [1, (x, sr, R) => { const f = 150 + R() * 60; voice(x, sr, 0, 0.85, { f: glide(f, f * 1.25, f * 0.9), F: [[520, 3, 1], [1700, 3, 0.4]], jit: 0.03, br: 0.3, env: bell01(0.5), trem: 11, soft: 0.6 }, 0.8, R); }],
      pick: [1.6, (x, sr, R, X) => { put(X, 0, 'anvil', 0, 0.3); put(X, 0.012, 'rim', 0, 0.2); }],
      gurgle: [0.9, (x, sr, R) => { for (let k = 0; k < 6; k++) { const f = 240 + R() * 420; thump(x, sr, R() * 0.6, f, f * 1.7, 0.08, 0.4 * R() + 0.1, 0.9); } }],
    };
    Object.assign(AIR, {
      answer: [2.4, (x, sr, R, X) => { const m = [62, 65, 67, 69][R() * 4 | 0]; [[0, 0.3], [0.5, 0.17], [1, 0.09]].forEach(([t, a]) => put(X, t, 'tongue', m, a)); }],                       // 멀리서 울림버섯이 저희끼리 주고받음
      heart: [2.2, (x, sr, R) => { for (const [t, a] of [[0, 1], [0.3, 0.7]]) { thump(x, sr, t, 105, 52, 0.3, a); wind(x, sr, t, 0.2, () => 260, 1, 0.4 * a, fall(3), R); } }],
      potclink: [1.2, (x, sr, R) => { for (let k = 0; k < 2 + R() * 3; k++) modes(x, sr, k * (0.12 + R() * 0.12), 720 + R() * 700, [[1, 0.5, 0.12], [2.3, 0.3, 0.08], [4.2, 0.15, 0.04]], 0.6, R, 0.03); }],
      puff: [1.3, (x, sr, R, X) => { put(X, 0, 'puff', 62, 0.3); put(X, 0.62, 'puff', 60, 0.35); }],
      starfall: [2.2, (x, sr, R, X) => { const f = 5200 + R() * 1500; wind(x, sr, 0, 0.9, glide(f, f * 0.4), 9, 0.7, bell01(0.2), R); for (let k = 0; k < 5; k++) put(X, 0.1 + k * 0.11, 'glass', [102, 97, 93, 90, 85][k], 0.1 - k * 0.012); }],
      whisper: [1.8, (x, sr, R) => { for (let k = 0; k < 5; k++) { const v = VOW[R() * 6 | 0]; voice(x, sr, k * 0.24 + R() * 0.05, 0.22, { f: () => 170, F: [[v[0], 8, 1], [v[1], 9, 0.7], [3000, 7, 0.3]], br: 0.95, env: bell01(0.4), soft: 0.9 }, 1.2, R); } }],
    });
    for (const k in AIR) FX['a.' + k] = [AIR[k][0], 0, (x, sr, R, _, X) => AIR[k][1](x, sr, R, X), 5, 0.5];
    // 바탕: [바람 층들(높이, Q, 크기, 일렁임)], 물결, 불, 낮은 울림
    const BED = {
      forest: { w: [[320, 0.5, 0.8, 0.5], [2600, 0.7, 0.24, 0.8]] }, grove: { w: [[420, 0.5, 0.6, 0.4], [3000, 0.8, 0.2, 0.7]], water: 0.5 }, dusk: { w: [[260, 0.5, 1, 0.7], [900, 1.6, 0.3, 0.9]] }, fungus: { w: [[190, 0.8, 0.9, 0.3], [700, 1.2, 0.15, 0.5]], hum: [98, 0.2], water: 0.12 },
      stone: { w: [[230, 0.9, 1, 0.6], [560, 4, 0.35, 0.8]] }, royal: { w: [[170, 0.8, 0.9, 0.3], [1200, 1, 0.12, 0.5]], hum: [82.4, 0.32] }, sky: { w: [[520, 0.5, 0.9, 0.8], [1700, 1.4, 0.35, 0.9]] }, mine: { w: [[150, 1, 1, 0.3], [480, 2.5, 0.2, 0.6]], hum: [65.4, 0.3] },
      crystal: { w: [[300, 0.8, 0.5, 0.4], [3400, 2, 0.16, 0.7]], hum: [329.6, 0.06] }, fen: { w: [[280, 0.7, 0.6, 0.4], [3900, 5, 0.12, 0.3]], water: 0.9, bugs: 0.3 }, ember: { w: [[130, 0.7, 1.1, 0.6], [420, 0.7, 0.4, 0.8]], fire: 1 }, frost: { w: [[620, 1, 0.6, 0.8], [2300, 3, 0.3, 0.9], [5200, 1, 0.1, 0.6]] },
      echo: { w: [[210, 1.2, 0.9, 0.5], [620, 5, 0.3, 0.8]], hum: [98, 0.26], water: 0.1 }, kiln: { w: [[240, 0.6, 0.9, 0.7], [1100, 1.2, 0.22, 0.8]], fire: 0.35 }, kilnIn: { w: [[140, 0.7, 1.1, 0.5], [520, 0.8, 0.4, 0.8]], fire: 1, hum: [73.4, 0.14] },
      rime: { w: [[480, 1.4, 0.7, 0.8], [1900, 4, 0.34, 0.9]], hum: [123.5, 0.08], water: 0.08 }, moon: { w: [[380, 0.7, 0.5, 0.6], [2700, 3, 0.16, 0.9]], hum: [185, 0.12] }, nest: { w: [[360, 0.6, 0.7, 0.7], [3100, 0.9, 0.2, 0.9]], hum: [220, 0.05] }, memory: { w: [[200, 0.8, 0.7, 0.4], [1500, 2, 0.14, 0.7]], hum: [110, 0.24] },
    };
    function bed(name) {
      const C = BED[name], sr = 24000, T = 10, n = T * sr, xf = 1.2 * sr | 0, R = rng(hash('bed' + name)), ch = [0, 1].map(() => {
        const x = new F32(n + xf);
        for (const [f, q, g, w] of C.w) { const a = R() * 6, b = R() * 6; wind(x, sr, 0, T + 1.2, u => f * (1 + 0.35 * Math.sin(u * 11 + a) * w), q, g, u => 1 - w * 0.45 + w * 0.45 * Math.sin(u * 7 + b) * Math.sin(u * 17 + a), R); }
        if (C.water) for (let k = 0; k < 260 * C.water; k++) { const f = 320 + R() * R() * 1700; thump(x, sr, R() * (T + 1), f, f * (1.2 + R() * 0.5), 0.03 + R() * 0.05, 0.09 * R(), 0.9); }
        if (C.fire) { for (let k = 0; k < 90 * C.fire; k++) bits(x, sr, R() * T, 0.05, 2, 1200, 5000, 0.4 * R() * R() + 0.03, R, 0.006); }
        if (C.bugs) for (let k = 0; k < 26; k++) { const f = 3700 + R() * 900, t = R() * T; for (let j = 0; j < 5; j++) thump(x, sr, t + j * 0.045, f, f, 0.03, 0.05 * C.bugs, 1); }
        if (C.hum) { const [f, g] = C.hum; for (const [r, a] of [[1, 1], [1.003, 0.7], [1.5, 0.4], [2.002, 0.4], [3.01, 0.14]]) { const p = R() * 6, l = 0.1 + R() * 0.2; for (let i = 0; i < x.length; i++) x[i] += Math.sin(TAU * f * r * i / sr + p) * g * a * 0.3 * (0.6 + 0.4 * Math.sin(TAU * l * i / sr + p)); } }
        const o = new F32(n); for (let i = 0; i < n; i++) o[i] = x[i]; for (let i = 0; i < xf; i++) { const u = i / xf; o[i] = x[i] * Math.sin(u * Math.PI / 2) + x[n + i] * Math.cos(u * Math.PI / 2); } return o;
      });
      norm(ch, sr, 0.1); return { sr, ch };
    }
    // name: 'hit', 'swing', 'step.grass', 'roar.owl', 'a.bird1' …
    function fx(name, k) {
      const [base, sub] = name[0] === 'a' && name[1] === '.' ? [name] : name.split('.'), R = rng(hash(name) + k * 104729); let X;
      if (base === 'step') { X = S(0.16); FLOOR[sub || 'grass'](X.ch[0], X.sr, R); }
      else if (base === 'land') { X = S(0.32); FX.land[2](X.ch[0], X.sr, R); FLOOR[sub || 'grass'](X.ch[0], X.sr, R); }
      else if (base === 'roar') { X = S(1.9); (ROAR[sub] || ROAR._)(X.ch[0], X.sr, R); }
      else { const D = FX[base]; X = S(D[0], D[1]); D[2](X.ch[0], X.sr, R, X.ch[1] || X.ch[0], X); }
      norm(X.ch, X.sr, 0.12); for (const c of X.ch) { biq(c, 'hp', 32, 0.7, X.sr); const a = 0.0008 * X.sr | 0; for (let i = 0; i < a; i++) c[i] *= i / a; tail(c, X.sr, Math.min(0.12, c.length / X.sr * 0.25)); }
      return X;
    }
    const API = { hit, line, fx, bed, space, simple() { for (const k in VOX) VOX[k].n = Math.min(2, VOX[k].n); } };
    API.info = { fx: Object.fromEntries([...Object.keys(FX), 'step', 'roar'].map(k => [k, FX[k] ? [FX[k][3], FX[k][4]] : k === 'step' ? [6, 0.04] : [2, 0.4]])), floors: Object.keys(FLOOR), roars: Object.keys(ROAR), beds: Object.keys(BED), inst: Object.keys(HIT), voices: [...Object.keys(VOX), ...Object.keys(PIPE)], spaces: Object.keys(SPACE) };
    API.info.fx.land[0] = 4;
    return API;
  }

  // ═════════════ SCORE: 곡 (모두 오리지널) ═════════════
  // 단위 u = 8분음표. meter = 한 마디의 u 수(8 = 4/4, 6 = 3/4·6/8, 7, 10).  bpm = 4분음표 기준.
  // form 단락을 이어 붙인 순서. S[단락] = {c: 마디마다 화음('C,G'처럼 쉼표면 반씩), m: 가락 '음이름:길이'(길이 생략 = 2u, '-' 쉼표), v: 세기}
  // mi   가락 악기: 가락이 나올 때마다 차례로 바뀜 (한 바퀴 돌고 와도 이어서 바뀌어 덜 반복됨)
  // parts  p 화음 음을 아래부터 센 분산화음 · b 베이스(R 근음 5 다섯째 8 옥타브 a 다음 화음으로 가는 길목) · d 북(X x o 세기) · pad 화음 깔개 · harm 가락 아래 화음
  //        echo 가락을 그만큼(u) 늦게 되풀이 · in 나오는 단락('A2' = 두 번째 A부터) · L 층: battle(싸울 때) rage(보스 2단계) sun·shade(달그림자로 뒤집는 두 얼굴. melL: 가락이 속한 층)
  //
  // 이 게임의 주제: "한 걸음 오르고 다섯 걸음 내려앉는" 가락 (레·미·라 / 도·레·솔 …). 타이틀·휴식처·최종 보스·엔딩에서 다르게 다시 나옴.
  const SCORE = {
    // 타이틀: 주제를 처음 온전히 들려줌. 하프와 나무 피리, 두 번째는 첼로
    title: { bpm: 68, meter: 8, key: 'D aeolian', sp: 'wood', form: 'I A B A C R', mi: ['pipe', 'cello', 'pipe', 'violin'], mv: 0.62, mp: 0.24,
      S: { I: { c: 'Dm|Dm|Bbmaj7|C', v: 0.96 }, A: { c: 'Dm|C/E|F|Am7|Dm|C/E|Bbmaj7|Dm', m: 'D5:3 E5:1 A4:4|C5:3 D5:1 G4:3 A4:1|C5:2 D5:3 F5:3|E5:5 -:1 C5:2|D5:3 E5:1 A4:3 C5:1|D5:2 E5:3 G5:3|F5:4 E5:1 D5:1 C5:2|D5:6 -:2' },
        B: { c: 'Bbmaj7|C|Am7|Dm|Gm7|F/A|Bb|C|Am7', m: 'F5:3 G5:3 D5:2|-:1 E5:2 F5:1 C5:4|A4:1 C5:1 D5:1 E5:3 G5:2|F5:3 E5:1 D5:4|-:2 Bb4:1 D5:1 F5:2 Bb5:2|A5:5 G5:1 F5:2|G5:1 F5:1 D5:3 Bb4:3|E5:3 D5:1 C5:2 E5:2|E5:4 -:4' },
        C: { c: 'Dm|C|Bbmaj7|Gm7|Am7', m: 'D6:3 E6:1 A5:2 -:2|-:4 C6:1 D6:1 G5:2|-:4 F5:1 G5:1 D5:2|Bb5:3 A5:1 F5:4|E5:5 -:3', mi: 'celesta', v: 0.7 }, R: { c: 'Dm|C|Bbmaj7|Dm', m: 'D6:3 E6:1 A5:4|-:8|-:2 C6:1 D6:1 G5:4|-:8', mi: 'celesta', v: 0.6 } },
      parts: [{ i: 'harp', p: ['0 2 3 4 5 4 3 2', '0 2 3 5 . 3 2 1', '0 3 4 . 5 4 3 2'], lo: 50, v: 0.62, pan: -0.25 }, { i: 'harp', b: 'R:4 5:4', lo: 36, v: 0.52, in: 'A B R' }, { i: 'strings', pad: 3, lo: 53, hi: 70, v: 0.36, in: 'A2 B' }, { i: 'glass', p: ['. . . . 6 . . .', '. . 7 . . . . .'], lo: 62, v: 0.2, pan: 0.45, in: 'I B C' }, { i: 'cello', harm: 1, v: 0.32, pan: 0.3, in: 'A2' }] },
    // 휴식처: 주제를 칼림바 오르골로, 세 박자 자장가처럼
    rest: { bpm: 72, meter: 6, key: 'F major', sp: 'wood', form: 'I A B A', mi: ['kalimba', 'ocarina', 'kalimba'], mv: 0.62,
      S: { I: { c: 'Bbmaj7|C|Fmaj7|Fmaj7' }, A: { c: 'Bbmaj7|C|F/A|Am7|Bbmaj7|C|Dm7|Bb', m: 'D5:3 E5:1 A4:2|C5:3 D5:1 G4:2|A4:1 C5:2 F5:3|E5:4 -:2|D5:3 E5:1 A4:2|C5:3 D5:1 G4:1 G5:1|F5:3 C5:3|D5:4 -:2' }, B: { c: 'Gm7|Am7|C|F|Gm7|F/A|C', m: 'F5:3 G5:1 D5:2|-:1 E5:1 F5:1 C5:3|D5:1 E5:2 G5:3|F5:4 -:2|D5:1 F5:1 Bb5:4|A5:2 G5:1 F5:3|E5:4 -:2', v: 0.9 } },
      parts: [{ i: 'harp', p: ['. . 2 3 4 3', '. . 3 2 4 2'], lo: 50, v: 0.32, pan: -0.3 }, { i: 'harp', b: 'R:6', lo: 38, v: 0.4 }, { i: 'strings', pad: 2, lo: 53, hi: 66, v: 0.16 }, { i: 'glass', p: ['. . . . 7 .', '. . . . . .'], lo: 65, v: 0.15, pan: 0.4 }] },
    // 엔딩: 주제가 장조로 밝아짐. 피리 → 바이올린 → 다 함께
    ending: { bpm: 76, meter: 8, key: 'D major', sp: 'hall', form: 'I A B A C', mi: ['pipe', 'violin', 'strings', 'pipe', 'horn'], mv: 0.6, swell: 1,
      S: { I: { c: 'D|G/D|D|A' }, A: { c: 'D|Bm7|G|A|D/F#|G|Bm7|Gmaj7', m: 'D5:3 E5:1 A4:4|B4:3 C#5:1 F#4:3 A4:1|A4:1 B4:1 D5:3 F#5:3|E5:5 -:3|D5:3 E5:1 A4:3 D5:1|B4:1 D5:2 G5:5|F#5:3 E5:3 C#5:2|D5:6 -:2' },
        B: { c: 'G|A|Bm|G|D/F#|Em7|Bm7|A', m: 'F#5:3 G5:3 D5:2|-:1 E5:1 F#5:1 C#5:5|D5:1 E5:1 F#5:1 A5:5|B5:6 -:2|A5:3 F#5:3 D5:2|G5:1 F#5:1 E5:4 -:2|F#5:2 E5:1 D5:3 B4:2|E5:5 -:3' }, C: { c: 'G|D/F#|Em7|D|G|A|D|D', m: 'B5:3 A5:3 F#5:2|A5:5 D5:3|-:1 G5:1 F#5:1 E5:3 B4:2|D5:6 -:2|D5:2 E5:1 B5:5|A5:1 F#5:1 C#5:3 E5:3|D5:15 -:1', v: 0.95 } },
      parts: [{ i: 'harp', p: ['0 2 3 4 5 4 3 4', '0 2 4 5 6 5 4 2'], lo: 50, v: 0.46, pan: -0.3 }, { i: 'bass', b: ['R:8', 'R:4 5:4'], lo: 33, v: 0.45, in: 'A B C' }, { i: 'strings', pad: 3, lo: 54, hi: 72, v: 0.46, in: 'I B A2 C' }, { i: 'choir', pad: 3, lo: 57, hi: 74, v: 0.24, in: 'B A2 C' }, { i: 'horn', harm: 1, v: 0.3, pan: -0.3, in: 'A2 C' }, { i: 'celesta', p: ['5 . 6 . 7 . 6 .', '7 . 6 . 5 . 4 .'], lo: 62, v: 0.17, pan: 0.4, in: 'B A2' }, { i: 'frame', d: 'x.......o...o...', v: 0.24, in: 'B A2 C' }] },

    // ── 1스테이지 ──
    // 숲: 나무 피리와 하프의 6/8 산책. 가락은 다섯 마디씩, 자꾸 마디 머리를 비껴감
    forest: { bpm: 96, meter: 6, key: 'D dorian', sp: 'wood', form: 'I A B A C D A B R', mi: ['pipe', 'pipe', 'ocarina', 'cello', 'pipe'], mv: 0.6, mp: 0.24,
      S: { I: { c: 'Dm|Dm|G/D|G/D' }, A: { c: 'Dm|C|G/B|Dm|Am7|F|C|G/B|Am7|Dm', m: 'A4:1 D5:1 E5:1 F5:2 E5:1|-:1 D5:1 C5:1 D5:3|B4:2 C5:1 D5:1 G5:2|F5:1 E5:1 D5:1 A4:3|-:3 C5:1 D5:1 E5:1|F5:2 A5:1 G5:2 F5:1|E5:1 G5:2 C5:3|B4:1 D5:1 G5:1 F5:2 E5:1|C5:2 E5:1 D5:1 C5:1 A4:1|D5:4 -:2' },
        B: { c: 'F|Am7|G|Dm|F|F/A|C|Am7', m: '-:1 F5:1 G5:1 A5:3|G5:2 E5:4|D5:1 E5:1 G5:1 B5:2 A5:1|A5:1 F5:1 D5:4|-:1 F5:1 A5:1 C6:3|A5:2 C6:1 D6:2 C6:1|G5:1 A5:1 G5:1 E5:3|-:2 E5:1 D5:1 C5:1 B4:1' },
        C: { c: 'Dm|Dm|G/D|G/D|F|C|Dm|Dm', m: 'D5:1 F5:1 A5:1 G5:3|-:6|B4:1 D5:1 G5:1 F5:3|-:3 E5:1 D5:1 B4:1|C5:2 F5:1 A5:2 D6:1|C6:1 G5:2 E5:3|-:1 A5:1 F5:1 D5:3|-:6', mi: 'kalimba', v: 0.72 },
        D: { c: 'Em7|Am7|Dm|G|Em7|Am7|F|G|Am7|Am7', m: 'E4:3 G4:2 B4:1|A4:5 G4:1|F4:2 A4:1 D5:3|B4:2 A4:1 G4:3|-:1 B4:1 D5:1 E5:3|C5:4 B4:1 A4:1|A4:2 C5:1 F5:3|D5:3 B4:2 G4:1|E5:6|-:4 G4:1 A4:1', mi: 'cello', v: 0.85 }, R: { c: 'Dm|G/D|Dm|G/D', v: 0.6 } },
      parts: [{ i: 'harp', p: ['0 2 3 4 3 2', '0 2 4 . 2 1', '. 2 3 5 4 3', '0 3 . 4 3 2'], lo: 50, v: 0.46, pan: -0.3 }, { i: 'bass', b: ['R:4 5:2', 'R:3 8:2 a:1'], lo: 36, v: 0.48, in: 'A B D' }, { i: 'cello', harm: 1, v: 0.26, pan: 0.3, in: 'A2 B2' }, { i: 'frame', d: 'x.....o..o..', v: 0.22, in: 'A2 B' }, { i: 'shaker', d: '..o.o...o.o.', v: 0.1, pan: 0.3, in: 'B D' }, { i: 'glass', p: ['. . . . . 6', '. . 7 . . .', '. . . . . .'], lo: 62, v: 0.14, pan: 0.5, in: 'I C R' },
        { L: 'battle', i: 'log', m: 50, d: 'X..x..X.x.x.', v: 0.34 }, { L: 'battle', i: 'log', m: 62, d: '..o..x...x.o', v: 0.2, pan: -0.3 }, { L: 'battle', i: 'rim', d: '..x..xo.x.ox', v: 0.12, pan: 0.25 }, { L: 'battle', i: 'pizz', p: '0 0 2 0 1 2', lo: 50, v: 0.3, pan: 0.3 }] },
    // 버섯 동굴: 다섯 박자 마림바와 흙 피리
    fungus: { bpm: 84, meter: 10, key: 'E phrygian', sp: 'cave', form: 'I A B A C D', mi: ['clar', 'clar', 'glass', 'clar'], mv: 0.58,
      S: { I: { c: 'Em|Fmaj7|Em' }, A: { c: 'Em|Fmaj7|Em|Dm7|Em|Fmaj7|Em', m: 'B4:3 C5:1 B4:2 G4:4|-:2 A4:1 C5:1 E5:3 C5:3|G5:3 F5:1 E5:2 B4:4|D5:3 C5:2 A4:5|-:1 B4:1 D5:1 E5:3 G5:2 F5:2|E5:5 C5:1 A4:4|B4:6 -:4' },
        B: { c: 'Am|G|Fmaj7|Em|Am|C|Fmaj7|Em', m: 'E5:3 A5:3 G5:2 E5:2|D5:5 -:1 B4:2 D5:2|C5:1 E5:1 A5:4 G5:1 E5:3|B4:7 -:3|-:2 C5:1 E5:1 A5:3 B5:3|G5:2 E5:4 C5:4|A4:3 C5:3 F5:2 E5:2|E5:6 D5:1 C5:1 B4:2' }, C: { c: 'Em|Fmaj7|Em|Fmaj7', v: 0.62 },
        D: { c: 'Dm7|Em|Fmaj7|G|Dm7|Em|Fmaj7|Em', m: 'F5:1 A5:1 D5:1 -:4 C5:1 D5:2|G5:1 B5:1 E5:3 -:5|A5:1 C6:1 F5:1 -:4 E5:1 F5:2|D5:3 B5:3 G5:4|F5:1 D5:1 A4:3 -:3 C5:2|B4:5 E5:5|-:1 C5:1 E5:1 A5:1 C6:3 B5:3|G5:3 F5:1 E5:6', mi: 'kalimba', v: 0.8 } },
      parts: [{ i: 'marimba', p: ['0 . 2 3 . 2 4 . 3 .', '0 . 3 2 . 4 3 . 2 .', '. 0 2 . 3 . 4 2 . 1'], lo: 52, v: 0.5, pan: -0.3 }, { i: 'marimba', b: ['R:6 5:4', 'R:3 5:3 R:4'], lo: 40, v: 0.46 }, { i: 'clar', pad: 2, lo: 50, hi: 64, v: 0.18, in: 'I C D', pan: 0.25 }, { i: 'kalimba', p: ['. . . . . . . 5 . 6', '. . 6 . . . . . . .', '. . . . . . . . . .'], lo: 60, v: 0.22, pan: 0.45, in: 'I A B C' }, { i: 'wood', m: 74, d: '......o...........o.', v: 0.12, pan: 0.5 },
        { L: 'battle', i: 'tom', m: 40, d: 'X.....x...X...x.x...', v: 0.34 }, { L: 'battle', i: 'pot', m: 53, d: '..x..o..x..x..o..x.o', v: 0.24, pan: -0.3 }, { L: 'battle', i: 'marimba', p: '0+2 . 0 1 . 1 0+2 . 2 1', lo: 52, v: 0.3, pan: 0.25 }] },
    // 황혼 협곡: 일곱 박자(2+2+3)로 걷는 류트와 거친 바이올린
    dusk: { bpm: 94, meter: 7, key: 'E aeolian', sp: 'canyon', form: 'I A B A C D B R', mi: ['violin', 'violin', 'duduk', 'violin'], mv: 0.58, mp: 0.2,
      S: { I: { c: 'Em|Em|C|D', v: 1 }, A: { c: 'Em|Em|Am7|Bm7|G|D|Cmaj7|Em', m: 'E5:2 G5:2 F#5:1 E5:2|B4:5 D5:1 E5:1|C5:2 E5:2 A5:3|F#5:3 D5:1 B4:3|-:1 B4:1 D5:1 G5:2 A5:1 B5:1|A5:4 F#5:1 D5:2|E5:2 G5:1 C5:1 B4:3|E5:5 -:2' },
        B: { c: 'C|G|Am7|Em|C|D|Bm7|Bm7', m: 'G5:4 E5:1 C5:2|D5:2 B5:3 G5:2|A5:1 G5:1 E5:2 C5:3|-:2 E5:1 G5:1 B5:3|C6:2 B5:1 G5:1 E5:3|F#5:3 A5:1 D6:3|B5:4 A5:1 F#5:2|D5:1 F#5:1 B4:5' },
        C: { c: 'Em|D|C|D|Em|D|Em', m: 'E5:1 B4:1 E5:1 F#5:1 G5:3|F#5:1 D5:1 A4:5|E5:1 C5:1 G4:2 E5:1 D5:2|A4:4 -:3|G5:1 F#5:1 E5:2 B5:3|A5:1 F#5:1 D5:2 F#5:3|E5:4 -:3', mi: 'lute', v: 0.8 },
        D: { c: 'Am|Em|C|G|Am|Em|D|D', m: 'A4:4 C5:3|B4:2 G4:5|C5:2 D5:2 E5:3|D5:4 -:1 B4:1 D5:1|E5:4 A5:3|G5:2 E5:2 B4:3|D5:3 F#5:1 A5:3|F#5:5 E5:1 D5:1', mi: 'cello', v: 0.88 }, R: { c: 'Em|C|Am7|D', v: 0.65 } },
      parts: [{ i: 'lute', p: ['0 . 2 3 1 . 3', '0 . 3 2 4 3 .', '0 2 . 3 . 2 4', '0 . 2 . 3 2 1'], lo: 52, v: 0.5, pan: -0.28 }, { i: 'lute', b: ['R:4 5:3', 'R:2 R:2 5:3'], lo: 38, v: 0.42, in: 'I A B D' }, { i: 'frame', d: 'X...o...x.o.o.', v: 0.28, in: 'A B' }, { i: 'cello', harm: 1, v: 0.28, pan: 0.3, in: 'A2 B2' }, { i: 'shaker', d: '..o...o...o..o', v: 0.1, pan: 0.35, in: 'A2 B D' },
        { L: 'battle', i: 'frame', d: 'X..xX..xX.x.xx', v: 0.34 }, { L: 'battle', i: 'rim', d: '..x...x..x.x.o', v: 0.13, pan: 0.25 }, { L: 'battle', i: 'jingle', d: '....x...x...x.', v: 0.08, pan: -0.3 }, { L: 'battle', i: 'lute', p: '0 0 2 0 1 0 1', lo: 52, v: 0.26, pan: 0.35 }] },
    // 돌 굴뚝: 혀북의 느린 물결과 첼로 독백. 아홉 마디 안에 쉼이 많음
    stone: { bpm: 62, meter: 8, key: 'G aeolian', sp: 'shaft', form: 'I A B C A R', mi: ['cello', 'cello', 'cello', 'glass'], mv: 0.62, mp: -0.1,
      S: { I: { c: 'Gm|Gm|Ebmaj7|F', v: 1.06 }, A: { c: 'Gm|Gm/Bb|Cm7|Bb|Ebmaj7|F|Gm', m: '-:1 D5:5 Eb5:2|D5:3 Bb4:5|-:2 C5:1 Eb5:1 G5:4|F5:2 D5:4 -:2|Eb5:3 D5:2 Bb4:3|C5:1 D5:1 A4:6|G4:5 -:3' },
        B: { c: 'Ebmaj7|F|Dm7|Gm|Ebmaj7|F|Cm7|Gm|Dm7', m: 'Bb4:5 G4:1 Bb4:2|C5:3 A4:3 -:2|D5:1 C5:1 A4:4 F4:2|Bb4:6 -:2|-:3 D5:1 G5:4|F5:3 Eb5:1 C5:2 A4:2|Eb5:4 D5:1 C5:3|Bb4:2 D5:2 G5:4|A4:5 -:3' },
        C: { c: 'Cm7|Gm|Ebmaj7|Dm7|Cm7|F', m: 'G5:1 Eb5:1 C5:3 -:3|D5:1 Bb4:1 G4:3 -:3|G5:1 F5:1 Eb5:1 Bb4:5|A4:2 C5:1 F5:5|Eb5:3 G5:3 Bb5:2|A5:4 -:4', mi: 'tongue', v: 0.82 }, R: { c: 'Gm|Ebmaj7|Gm', v: 0.6 } },
      parts: [{ i: 'tongue', p: ['0 . 2 3 . 4 3 2', '0 . 3 2 . 1 2 .', '0 2 . 4 3 . 2 .', '. . 3 . 4 . 2 1'], lo: 55, v: 0.46, pan: -0.2 }, { i: 'tongue', b: 'R:8', lo: 43, v: 0.4 }, { i: 'choir', pad: 2, lo: 55, hi: 70, v: 0.17, in: 'I B' }, { i: 'bowl', p: ['0 . . . . . . .', '. . . . . . . .'], lo: 55, v: 0.2, pan: 0.4, in: 'C A2 R' }, { i: 'glass', p: ['. . . . . . 6 .', '. . . 7 . . . .', '. . . . . . . .'], lo: 62, v: 0.14, pan: 0.45, in: 'I A B' },
        { L: 'battle', i: 'taiko', d: 'X.......x..x..x.', v: 0.34 }, { L: 'battle', i: 'wood', m: 60, d: '..x.x.o...x.x.oo', v: 0.24, pan: 0.2 }, { L: 'battle', i: 'tongue', p: '0 0 1 0 2 0 1 2', lo: 55, v: 0.34, pan: 0.3 }] },
    // 이끼 정원: 갈대 묶음 피리와 첼레스타의 왈츠
    grove: { bpm: 90, meter: 6, key: 'F lydian', sp: 'wood', form: 'I A B A C D B R', mi: ['panpipe', 'panpipe', 'panpipe', 'celesta'], mv: 0.58, mp: 0.12,
      S: { I: { c: 'Fmaj7|G/F|Fmaj7|G/F', v: 1 }, A: { c: 'Fmaj7|G/F|Fmaj7|C/E|Dm7|G|Am7|G|Fmaj7', m: 'A5:2 G5:1 E5:3|-:1 D5:1 B4:1 D5:3|C5:1 E5:1 A5:2 B5:1 A5:1|G5:4 -:2|-:1 A5:1 B5:1 A5:1 F5:2|D5:3 G5:1 B5:2|C6:2 B5:1 A5:1 E5:2|G5:1 D5:3 B4:2|A4:4 -:2' },
        B: { c: 'Am7|Em7|Fmaj7|G|Am7|Em7|Dm7|G', m: 'E5:1 G5:1 C6:3 B5:1|B5:2 G5:4|A5:1 C6:1 A5:1 F5:1 E5:2|D5:5 -:1|-:2 E5:1 G5:1 C6:2|D6:3 B5:2 G5:1|F5:2 A5:1 C6:3|B5:1 A5:1 G5:4' },
        C: { c: 'Fmaj7|Em7|Dm7|C|Fmaj7|Em7|G|G', m: 'A5:1 E5:1 C5:1 A5:1 G5:2|-:3 B4:1 D5:1 G5:1|F5:1 D5:1 A4:1 F5:1 E5:2|-:6|C6:1 A5:1 E5:1 C6:1 B5:2|-:3 G5:1 B5:1 E5:1|D5:2 B5:2 G5:2|D5:4 -:2', mi: 'celesta', v: 0.74 },
        D: { c: 'Dm7|G|C|Am7|Dm7|Em7|Fmaj7|G|Am7|G', m: 'F5:3 A5:3|B5:2 A5:1 G5:3|E5:1 G5:1 C5:4|-:2 C5:1 E5:1 A5:2|F5:2 D5:1 A5:3|G5:4 E5:2|A5:1 B5:1 C6:1 E6:3|D6:2 B5:4|C6:3 B5:1 A5:2|G5:4 -:2', v: 0.9 }, R: { c: 'Fmaj7|G/F|Fmaj7|G/F|Fmaj7', v: 0.6 } },
      parts: [{ i: 'celesta', p: ['0 . 2 3 4 .', '. 2 3 . 4 3', '0 . 3 4 2 .', '. . 2 . 4 3'], lo: 60, v: 0.34, pan: -0.3 }, { i: 'pizz', b: ['R:3 5:3', 'R:4 5:2'], lo: 38, v: 0.46, in: 'I A B D' }, { i: 'panpipe', harm: 1, v: 0.3, pan: 0.35, in: 'B A2' }, { i: 'choir', pad: 2, lo: 57, hi: 70, v: 0.13, in: 'I D R' }, { i: 'shaker', d: '....o...o...', v: 0.09, pan: 0.3, in: 'B D' },
        { L: 'battle', i: 'tom', m: 45, d: 'X...x...x.x.', v: 0.3 }, { L: 'battle', i: 'rim', d: '..x...x.o.x.', v: 0.13, pan: 0.25 }, { L: 'battle', i: 'jingle', d: 'x.....o.x...', v: 0.08, pan: -0.35 }, { L: 'battle', i: 'pizz', p: '0 1 2 0 2 1', lo: 53, v: 0.28, pan: 0.3 }] },
    // 바람 고원: 쇠줄 양금의 물결 위로 높은 바람 피리. 마디를 넘어 당겨 부름
    sky: { bpm: 104, meter: 8, key: 'G major', sp: 'open', form: 'I A B A C D B R', mi: ['whistle', 'whistle', 'whistle', 'strings'], mv: 0.54, mp: 0.16,
      S: { I: { c: 'G|D/F#|C|C' }, A: { c: 'G|D/F#|Em7|C|G|D|C|G', m: '-:1 D5:1 G5:3 A5:1 B5:2|A5:1 F#5:3 D5:4|-:1 G5:1 F#5:1 G5:2 E5:1 B4:2|C5:5 E5:1 G5:2|B5:3 A5:1 G5:1 A5:3|D6:3 C6:1 A5:4|-:2 C6:1 B5:1 A5:1 G5:1 E5:2|G5:6 -:2' },
        B: { c: 'Em7|Bm7|C|G|Am7|C|D', m: 'B5:1 G5:2 E5:1 B5:4|A5:1 F#5:2 D5:5|E5:1 G5:1 C6:3 B5:3|D6:4 B5:1 G5:3|-:1 A5:1 C6:1 E6:3 D6:2|C6:3 G5:3 E5:2|F#5:1 A5:1 D6:6' },
        C: { c: 'Am7|Em7|C|D|Am7|Em7|C|D', m: 'C5:1 E5:1 A5:1 G5:3 E5:2|B4:1 D5:1 E5:6|C5:1 E5:1 G5:1 E5:3 C5:2|D5:3 F#5:1 A5:4|C5:1 E5:1 A5:1 B5:3 C6:2|B5:3 G5:1 E5:4|-:2 E5:1 G5:1 C6:2 E6:2|D6:5 -:3', mi: 'dulcimer', v: 0.8 },
        D: { c: 'C|G/B|Am7|G|C|D|Em7|D', m: 'E5:4 G5:3 C5:1|D5:6 B4:2|C5:2 E5:4 A5:2|B5:3 G5:5|E5:3 G5:3 C6:2|A5:4 F#5:3 D5:1|G5:1 F#5:1 E5:4 B4:2|A4:4 D5:4', mi: 'strings', v: 0.9 }, R: { c: 'G|D/F#|C|D', v: 0.65 } },
      parts: [{ i: 'dulcimer', p: ['0 2 3 4 5 4 3 2', '0 3 4 . 4 3 2 3', '0 2 4 3 . 4 6 5', '0 3 . 4 5 . 3 2'], lo: 55, v: 0.4, pan: -0.3 }, { i: 'bass', b: ['R:3 5:5', 'R:4 8:2 a:2'], lo: 36, v: 0.42, in: 'A B D' }, { i: 'strings', pad: 3, lo: 57, hi: 74, v: 0.28, in: 'I A2 B R' }, { i: 'shaker', d: 'o.x.o.x.o.x.o.x.', v: 0.1, pan: 0.35, in: 'A2 B D' }, { i: 'frame', d: 'x.....x...o.....', v: 0.22, in: 'A2 B' },
        { L: 'battle', i: 'frame', d: 'X..x..x.X..x..xx', v: 0.34 }, { L: 'battle', i: 'jingle', d: '..x...x...x...xo', v: 0.09, pan: 0.25 }, { L: 'battle', i: 'dulcimer', p: '0 1 0 2 0 1 0 2', lo: 55, v: 0.26, pan: 0.35 }] },
    // 반딧불 늪: 노 젓는 뱃노래. 손풍금과 물북
    fen: { bpm: 86, meter: 6, key: 'A aeolian', sp: 'marsh', form: 'I A B A C D B R', mi: ['reed', 'reed', 'ocarina', 'reed'], mv: 0.56,
      S: { I: { c: 'Am|Em|Am|Em' }, A: { c: 'Am|Em|F|C|Am|Em|F|Am', m: 'A4:1 C5:1 E5:1 D5:2 C5:1|B4:2 G4:1 E4:3|-:1 A4:1 C5:1 F5:2 E5:1|C5:3 E5:1 D5:1 C5:1|E5:2 A5:1 G5:1 E5:2|D5:1 B4:2 G4:3|A4:1 C5:1 F5:1 E5:1 C5:2|A4:4 -:2' },
        B: { c: 'C|G/B|Am|F|C|G|F|Dm7|Em', m: 'G5:2 E5:1 C5:1 E5:2|D5:4 B4:1 D5:1|C5:1 E5:2 A5:3|-:1 A5:1 G5:1 F5:1 C5:2|E5:1 G5:1 C6:1 B5:1 G5:2|B5:3 D5:3|A5:2 F5:1 C5:3|D5:1 F5:1 A5:1 C6:2 A5:1|B5:4 -:2' },
        C: { c: 'Am|F|C|G|Am|F|Dm7|Em', m: 'E5:1 A5:1 C6:1 B5:1 A5:2|-:1 C5:1 F5:1 A5:3|G5:1 E5:1 C5:1 D5:1 E5:2|-:1 B4:1 D5:1 G5:3|E5:1 A5:1 C6:1 D6:1 C6:2|-:1 A5:1 F5:1 C5:3|F5:2 D5:1 A4:1 C5:2|B4:4 -:2', mi: 'ocarina', v: 0.8 },
        D: { c: 'Dm|Am|Dm|Am|F|G|Em|Em', m: 'D5:3 F5:2 A5:1|E5:5 C5:1|D5:2 A4:1 F5:3|E5:4 -:2|A5:3 F5:2 C5:1|D5:2 G5:1 B5:3|G5:3 E5:2 B4:1|E5:5 -:1', mi: 'cello', v: 0.86 }, R: { c: 'Am|Em|F|Em', v: 0.6 } },
      parts: [{ i: 'pizz', p: ['0 . 2 3 . 2', '0 3 . 4 3 .', '0 . 3 . 4 2'], lo: 45, v: 0.46, pan: -0.25 }, { i: 'waterdrum', m: 45, d: ['x.......o...', 'x.....o...o.'], v: 0.34 }, { i: 'waterdrum', m: 52, d: ['....o.......', '..o.......o.'], v: 0.2, pan: 0.35 }, { i: 'bass', b: 'R:6', lo: 33, v: 0.38, in: 'A B D' }, { i: 'reed', pad: 2, lo: 52, hi: 66, v: 0.17, pan: 0.2, in: 'I C D R' }, { i: 'glass', p: ['. . . . 6 .', '. . . . . .', '. 7 . . . .'], lo: 60, v: 0.15, pan: 0.45, in: 'I C R' },
        { L: 'battle', i: 'waterdrum', m: 40, d: 'X.....x..x..', v: 0.4 }, { L: 'battle', i: 'waterdrum', m: 50, d: '..x.o..x.o.x', v: 0.26, pan: -0.3 }, { L: 'battle', i: 'wood', m: 76, d: '..x.x..x.x.o', v: 0.13, pan: 0.3 }, { L: 'battle', i: 'pizz', p: '0 0 1 0 2 1', lo: 45, v: 0.3, pan: 0.3 }] },
    // 왕궁: 버섯 갓 아래의 예배당. 바람통 풍금과 합창
    royal: { bpm: 68, meter: 8, key: 'E harmonic', sp: 'hall', form: 'I A B C A R', mi: ['choir', 'organ', 'choir', 'organ'], mv: 0.56,
      S: { I: { c: 'Em|Am|Em|B' }, A: { c: 'Em|Em|Am|B|C|Am|B|Em', m: 'B4:2 E5:3 F#5:3|G5:3 F#5:1 E5:1 B4:3|-:1 C5:1 E5:1 A5:3 E5:2|D#5:3 F#5:5|-:2 E5:1 G5:1 C6:4|B5:1 A5:1 E5:4 C5:2|F#5:3 E5:1 D#5:1 B4:3|E5:5 -:3' },
        B: { c: 'C|G|Am|Em|Am|C|B', m: 'G5:5 C6:3|B5:2 G5:1 D5:5|C6:3 B5:3 A5:2|G5:1 F#5:1 E5:6|-:2 A5:3 C6:3|B5:1 G5:1 E5:4 G5:2|F#5:4 D#5:4' },
        C: { c: 'Em|B|Am|Em|C|B|B', m: 'E4:1 F#4:1 G4:1 A4:1 B4:4|F#4:1 A4:1 B4:1 D#5:1 F#5:4|E5:1 C5:1 A4:1 C5:1 E5:2 A5:2|G5:3 B5:1 G5:1 E5:3|-:1 C5:1 E5:1 G5:1 C6:4|B5:3 A5:1 F#5:1 D#5:3|B4:5 -:3', mi: 'cello', v: 0.85 }, R: { c: 'Em|C|B', v: 0.65 } },
      parts: [{ i: 'organ', pad: 3, lo: 52, hi: 69, v: 0.24, pan: -0.15 }, { i: 'organ', b: ['R:8', 'R:4 5:4'], lo: 36, v: 0.32, pan: 0.1 }, { i: 'organ', p: ['1 2 3 2 4 3 2 3', '3 2 1 2 3 4 3 2', '2 3 4 5 4 3 4 2', '4 3 2 3 1 2 3 4'], lo: 57, v: 0.13, pan: 0.45, in: 'B A2 R' }, { i: 'choir', pad: 3, lo: 55, hi: 72, v: 0.24, in: 'B A2 R' }, { i: 'bell', m: 52, d: 'x...............................', v: 0.18, pan: -0.4 }, { i: 'bell', m: 64, d: '....................o...........', v: 0.1, pan: 0.4, in: 'A2 B' },
        { L: 'battle', i: 'taiko', d: 'X...x.....x.x...', v: 0.36 }, { L: 'battle', i: 'bell', m: 59, d: '......x.......o.', v: 0.12, pan: 0.3 }, { L: 'battle', i: 'frame', d: '..o.x.o.x.o.x.oo', v: 0.17, pan: 0.25 }, { L: 'battle', i: 'spic', p: '0 . 1 0 . 2 1 .', lo: 52, v: 0.24, pan: 0.3 }] },
    // 광산: 일노래. 뿔나팔이 매기고 쇠혀(구금)가 튕김
    mine: { bpm: 78, meter: 8, key: 'C aeolian', sp: 'tunnel', form: 'I A B A C D R', mi: ['horn', 'horn', 'cello', 'horn'], mv: 0.58,
      S: { I: { c: 'Cm|Cm|Ab|Gm', v: 1 }, A: { c: 'Cm|Cm|Gm|Cm|Cm|Ab|Fm|Gm|Cm', m: 'G4:1 G4:2 Ab4:1 G4:1 Eb4:3|C4:3 Eb4:1 G4:4|-:4 D4:1 G4:3|-:1 G4:1 C5:1 Bb4:1 G4:4|Eb4:1 F4:1 G4:3 C5:3|C5:2 Ab4:1 Eb4:5|-:3 F4:1 Ab4:1 C5:3|Bb4:3 G4:1 D4:4|C4:4 -:4' },
        B: { c: 'Fm|Cm|Ab|Eb|Fm|Gm|Gm', m: 'C5:3 Ab4:3 F4:2|G4:2 Eb4:1 C4:5|Ab4:1 C5:1 Eb5:4 C5:2|Bb4:5 -:1 G4:1 Bb4:1|C5:1 D5:1 Eb5:3 C5:3|D5:3 Bb4:1 G4:4|-:8' },
        C: { c: 'Ab|Bb|Cm|Ab|Fm|Gm', m: 'Eb5:4 C5:1 Ab4:3|D5:3 F5:2 Bb4:3|Eb5:5 D5:1 C5:2|-:2 C5:1 Eb5:1 Ab5:4|G5:1 F5:1 C5:3 Ab4:3|Bb4:2 D5:6', mi: 'cello', v: 0.88 },
        D: { c: 'Cm|Cm|Fm|Fm|Cm|Cm|Gm|Gm', m: 'C5:1 C5:1 Eb5:1 C5:5|-:8|F4:1 Ab4:1 C5:1 Ab4:5|-:8|G5:1 G5:1 Eb5:1 C5:5|-:4 Eb5:1 D5:1 C5:2|Bb4:1 D5:1 G4:6|-:8' }, R: { c: 'Cm|Ab|Cm', v: 0.62 } },
      parts: [{ echo: 8, v: 0.3, pan: 0.5, in: 'D' }, { i: 'anvil', d: ['....x...........', '....x.......o...'], v: 0.08, pan: 0.45 }, { i: 'wood', m: 67, d: 'o.....o.....o...', v: 0.18, pan: -0.4 }, { i: 'jaw', p: ['0 . . 0 . 0 . .', '0 . 0 . . 0 . 0', '. 0 0 . 0 . . 0'], lo: 36, v: 0.36, pan: 0.2 }, { i: 'marimba', p: ['0 . 1 2 . 1 3 .', '0 . 2 1 . 3 2 .'], lo: 48, v: 0.36, pan: -0.2, in: 'I B C D' }, { i: 'bass', b: ['R:3 R:3 5:2', 'R:6 a:2'], lo: 36, v: 0.46, in: 'I A B C' }, { i: 'choir', harm: 1, v: 0.24, pan: 0.25, in: 'A2 D' }, { i: 'horn', pad: 2, lo: 48, hi: 63, v: 0.3, pan: -0.1, in: 'I' },
        { L: 'battle', i: 'anvil', d: 'x...x.....x.x..o', v: 0.12, pan: -0.3 }, { L: 'battle', i: 'wood', m: 60, d: 'X..x..X...x.x...', v: 0.34 }, { L: 'battle', i: 'taiko', d: 'X.......X.....x.', v: 0.3 }, { L: 'battle', i: 'jaw', p: '0 0 . 0 0 . 0 0', lo: 36, v: 0.34, pan: 0.3 }] },
    // 수정 동굴: 문지른 유리잔이 노래하고 유리 종이 3+3+2로 튕김
    crystal: { bpm: 76, meter: 8, key: 'A lydian', sp: 'glass', form: 'I A B A C D', mi: ['rubglass', 'rubglass', 'rubglass', 'glass'], mv: 0.56,
      S: { I: { c: 'Amaj7|B/A|Amaj7|B/A' }, A: { c: 'Amaj7|B/A|Amaj7|G#m7|F#m7|B|Amaj7', m: 'C#5:3 E5:3 G#5:2|F#5:1 D#5:5 -:2|E5:3 C#5:3 A4:2|B4:3 D#5:5|-:3 C#5:3 F#5:2|A5:3 F#5:3 D#5:2|E5:6 -:2' },
        B: { c: 'C#m7|G#m7|Amaj7|E/G#|F#m7|C#m7|Amaj7|B', m: 'G#5:6 E5:2|D#5:3 B4:5|C#5:1 E5:2 A5:5|G#5:3 B5:3 E5:2|-:2 F#5:1 A5:2 C#6:3|B5:3 G#5:5|-:1 E5:2 C#5:3 A4:2|D#5:3 F#5:5' },
        C: { c: 'Amaj7|Amaj7|F#m7|F#m7|E|E|B|B', m: 'E6:1 -:2 C#6:1 -:2 G#5:2|-:8|C#6:1 -:2 A5:1 -:2 F#5:2|-:8|B5:1 -:2 G#5:1 -:2 E5:2|-:5 B5:3|D#6:1 -:2 B5:1 -:2 F#5:2|-:8', mi: 'glass', v: 0.8 },
        D: { c: 'F#m7|G#m7|Amaj7|B|C#m7|B', m: 'A4:3 C#5:3 F#5:2|D#5:5 B4:3|E5:3 G#5:3 C#6:2|B5:3 F#5:5|G#5:2 E5:3 C#5:3|D#5:6 -:2' } },
      parts: [{ i: 'glass', p: ['1 . . 2 . . 4 .', '1 . . 3 . . 5 .', '2 . . 4 . . 3 .', '1 . 2 . . 4 . 6'], lo: 57, v: 0.38, pan: -0.3 }, { i: 'bass', b: ['R:8', 'R:6 5:2'], lo: 33, v: 0.36 }, { i: 'rubglass', pad: 2, lo: 61, hi: 74, v: 0.2, pan: 0.25, in: 'I B C' }, { i: 'glass', p: ['. . . 7 . . . .', '. . . . . . 8 .', '. . . . . . . .', '. . . . 6 . . 7'], lo: 61, v: 0.18, pan: 0.5 },
        { L: 'battle', i: 'tom', m: 45, d: 'X.....x.....x...', v: 0.32 }, { L: 'battle', i: 'jingle', d: '....x.......x.o.', v: 0.1, pan: 0.35 }, { L: 'battle', i: 'glass', p: ['3 . 4 3 . 4 5 4', '4 . 3 4 . 5 3 5'], lo: 57, v: 0.28, pan: 0.35 }, { L: 'battle', i: 'pizz', p: '0 . 0 1 . 1 2 1', lo: 57, v: 0.26, pan: 0.2 }] },

    // ── 2스테이지: 잿불 심층. 두둑의 쉰 목소리와 바퀴로 켜는 지속음 ──
    ember: { bpm: 80, meter: 8, key: 'A phrygian', sp: 'kiln', form: 'I A B A C D R', mi: ['duduk', 'duduk', 'duduk', 'cello'], mv: 0.6,
      S: { I: { c: 'Am|Bb/A|Am' }, A: { c: 'Am|Bb|Am|Gm|Am|Dm|Gm|Am', m: 'E5:3 F5:1 E5:1 D5:1 C5:2|D5:5 -:3|E5:1 D5:1 C5:3 A4:3|Bb4:6 -:2|-:1 A4:1 C5:1 E5:5|F5:1 G5:1 F5:1 D5:5|-:2 D5:1 Bb4:2 G4:3|A4:5 -:3' },
        B: { c: 'F|Gm|Bb|Am|F|Gm|Am', m: 'A5:5 G5:1 F5:2|D5:3 Bb4:3 G4:2|F5:1 G5:1 F5:1 D5:5|E5:6 -:2|-:1 C5:1 F5:1 A5:3 C6:2|Bb5:3 A5:1 G5:1 D5:3|E5:3 F5:1 E5:4' },
        C: { c: 'Am|Gm|Am|Bb|Gm|Am', m: 'A3:3 C4:3 E4:2|D4:5 Bb3:3|C4:1 D4:1 E4:4 A4:2|F4:3 D4:5|G4:2 F4:1 D4:3 Bb3:2|A3:6 -:2', mi: 'cello', v: 0.85 },
        D: { c: 'Dm|Am|Dm|Am|Bb|Gm|Am', m: 'D5:1 F5:1 A5:6|G5:1 F5:1 E5:3 C5:3|-:3 D5:1 F5:1 G5:3|E5:5 -:1 E5:1 F5:1|D5:4 Bb4:1 D5:3|G4:1 Bb4:1 D5:3 F5:3|E5:6 -:2' }, R: { c: 'Am|Bb/A|Am', v: 0.65 } },
      parts: [{ i: 'drone', b: 'R:8', lo: 45, v: 0.24, pan: -0.2 }, { i: 'drone', pad: 1, lo: 50, hi: 60, v: 0.1, pan: 0.3, in: 'B D' }, { i: 'pizz', p: ['0 . . 2 . . 3 2', '0 . . 3 . . 2 1', '0 . 1 . . 3 2 .'], lo: 45, v: 0.5, pan: -0.28 }, { i: 'frame', d: ['X.....x.....x.o.', 'X..o..x...o.x.oo'], v: 0.3, in: 'A B D' }, { i: 'duduk', harm: 1, v: 0.24, pan: -0.25, in: 'A2' }, { i: 'cello', harm: 1, v: 0.22, pan: 0.3, in: 'D' },
        { L: 'battle', i: 'taiko', d: 'X..x..X.x.x.X...', v: 0.36 }, { L: 'battle', i: 'frame', d: '..x..xo.x.ox.xoo', v: 0.24, pan: 0.25 }, { L: 'battle', i: 'spic', p: '0 0 1 0 0 2 0 1', lo: 45, v: 0.24, pan: 0.3 }] },
    // ── 3스테이지: 서리별 정원. 놋쇠 주발과 줄 배음이 여섯 박자의 넓은 자리에 드문드문 ──
    frost: { bpm: 76, meter: 12, key: 'B aeolian', sp: 'frost', form: 'I A B A C D', mi: ['flag', 'flag', 'celesta', 'flag'], mv: 0.54,
      S: { I: { c: 'Bm|G', v: 1 }, A: { c: 'Bm|G|D|A/C#|Em7|F#m7', m: 'D6:3 C#6:1 F#5:8|-:3 B5:1 D6:5 B5:3|A5:4 F#5:2 D5:6|-:2 E5:2 A5:2 C#6:6|B5:5 G5:1 E5:6|A5:3 C#6:3 F#5:6' },
        B: { c: 'G|A|F#m7|Bm|Em7|A', m: 'B5:2 D6:4 G5:6|C#6:3 E6:7 -:2|-:4 A5:2 C#6:2 F#6:4|D6:6 B5:6|G5:1 B5:1 D6:4 E6:6|C#6:8 -:4' },
        C: { c: 'Bm|Bm|G|Em7|F#m7', m: 'F#5:6 D5:6|-:2 B4:4 F#5:6|G5:3 D5:9|-:6 E5:3 G5:3|F#5:8 -:4', mi: 'bowl', v: 0.85 },
        D: { c: 'D|A|Bm|F#m7|G|A', m: 'F#5:2 A5:2 D6:8|C#6:5 B5:1 A5:6|-:1 B5:1 C#6:1 D6:3 F#6:6|E6:4 C#6:2 A5:6|B5:3 G5:3 D5:3 G5:3|A5:9 -:3' } },
      parts: [{ i: 'bowl', p: ['0 . . . 2 . . . 3 . . .', '0 . . 3 . . . . 2 . . .', '. . 2 . . . 4 . . . 1 .'], lo: 54, v: 0.4, pan: -0.28 }, { i: 'bass', b: ['R:12', 'R:8 5:4'], lo: 35, v: 0.36, in: 'I A B D' }, { i: 'celesta', p: ['. . . . . 7 . . . . . .', '. . 8 . . . . . . 6 . .', '. . . . . . . . . . . .'], lo: 62, v: 0.17, pan: 0.5 }, { i: 'flag', pad: 2, lo: 72, hi: 84, v: 0.1, in: 'I B D', pan: 0.1 }, { i: 'choir', pad: 2, lo: 54, hi: 69, v: 0.17, in: 'I A2 D' },
        { L: 'battle', i: 'bowl', p: '0 . 1 0 . 1 0 . 1 0 2 1', lo: 54, v: 0.32, pan: 0.3 }, { L: 'battle', i: 'glass', p: '. 5 . . 6 . . 5 . . 7 .', lo: 54, v: 0.24, pan: -0.35 }, { L: 'battle', i: 'jingle', d: '....o...x...o.o.....x.o.', v: 0.1, pan: 0.35 }, { L: 'battle', i: 'taiko', d: 'X.......x.....x...x.....', v: 0.3 }] },

    // ── 갈래 지역 ──
    // 메아리 뿌리굴: 한 마디를 부르면 다음 마디에서 같은 가락이 반대쪽에서 되돌아옴. 가락의 절반은 비워 두고 메아리로 채움
    echo: { bpm: 74, meter: 8, key: 'G dorian', sp: 'echo', form: 'I A B A C R', mi: ['ocarina', 'ocarina', 'cello', 'ocarina'], mv: 0.6,
      S: { I: { c: 'Gm|Gm|C/G|C/G' }, A: { c: 'Gm|Gm|C/G|C/G|Bb|Bb|F|F', m: 'G4:2 Bb4:1 D5:5|-:8|E5:1 D5:1 C5:3 G5:3|-:8|F5:3 D5:3 Bb4:2|-:8|A4:1 C5:2 F5:5|-:8' },
        B: { c: 'Dm|Dm|Gm|Gm|Bb|Bb|C|C', m: 'A4:1 D5:1 F5:6|-:8|D5:3 Bb4:3 G4:2|-:8|D5:1 F5:1 Bb5:3 A5:3|-:8|G5:2 E5:3 C5:3|-:8' }, C: { c: 'Gm|Gm|F|F|Eb|Eb|Dm|Dm', m: 'G5:1 -:1 D5:1 -:1 Bb4:1 -:3|-:8|F5:1 -:1 C5:1 -:1 A4:1 -:3|-:8|G5:1 -:1 Bb4:1 -:1 G4:1 -:3|-:8|F5:1 -:1 D5:1 -:1 A4:1 -:3|-:8', mi: 'log', v: 0.8 }, R: { c: 'Gm|Gm|C/G|C/G', v: 0.6 } },
      parts: [{ echo: 8, v: 0.36, pan: 0.6 }, { i: 'log', p: ['0 . . 2 . . . .', '0 . . 3 . . . .'], lo: 50, v: 0.5, pan: -0.5 }, { i: 'log', p: ['. . . . 0 . . 2', '. . . . 0 . . 3'], lo: 50, v: 0.3, pan: 0.5 }, { i: 'bass', b: ['R:8', 'R:6 5:2'], lo: 31, v: 0.42, in: 'A B C' }, { i: 'choir', pad: 2, lo: 53, hi: 67, v: 0.2, in: 'I B R' }, { i: 'bowl', p: ['0 . . . . . . .', '. . . . . . . .'], lo: 55, v: 0.2, pan: 0.2, in: 'A2 C' },
        { L: 'battle', i: 'log', m: 47, d: 'X.....x...x.....', v: 0.44 }, { L: 'battle', i: 'log', m: 54, d: '...x.....x...x.x', v: 0.26, pan: 0.4 }, { L: 'battle', i: 'rim', d: '..x...o...x...oo', v: 0.13, pan: -0.3 }, { L: 'battle', i: 'pizz', p: '0 . 0 1 . 0 2 1', lo: 50, v: 0.3, pan: 0.3 }] },
    // 옹기골: 풀무가 들이쉬고 내쉬는 여섯 박자. 항아리를 손으로 두드리며 겹서 나팔로 부르는 일노래
    kiln: { bpm: 88, meter: 6, key: 'E dorian', sp: 'kiln', form: 'I A B A C D A B', mi: ['shawm', 'shawm', 'shawm', 'cello', 'shawm'], mv: 0.58,
      S: { I: { c: 'Em|A/E|Em|A/E' }, A: { c: 'Em|A|Em|D|Em|G|A|Em', m: 'E5:1 G5:1 F#5:1 E5:3|-:1 C#5:1 E5:1 A4:3|B4:2 E5:1 G5:1 F#5:1 E5:1|D5:4 -:2|E5:1 G5:1 B5:2 A5:1 G5:1|-:1 G5:1 D5:1 B4:3|C#5:1 E5:1 A5:1 G5:1 E5:2|E5:4 -:2' },
        B: { c: 'G|D/F#|A/E|Em|G|D|A|Bm', m: 'B5:2 D6:1 B5:1 G5:2|A5:3 F#5:1 D5:2|-:1 C#5:1 E5:1 A5:3|G5:1 F#5:1 E5:4|B5:3 D6:3|A5:1 F#5:1 D5:1 E5:3|C#5:2 E5:1 A5:1 C#6:2|B5:4 -:2' },
        C: { c: 'Em|Em|A|A|Em|Em|G|A', m: 'E4:1 G4:1 B4:1 E5:3|-:6|E4:1 A4:1 C#5:1 E5:3|-:6|G4:1 B4:1 E5:1 G5:3|-:6|D5:2 B4:1 G4:3|A4:2 C#5:1 E5:3', mi: 'marimba', v: 0.8 },
        D: { c: 'Em|D|A|A|Em|G|D|D', m: 'B4:3 E5:2 G5:1|F#5:4 D5:2|C#5:1 E5:1 A5:1 B5:3|A5:3 -:3|G5:2 E5:1 B4:3|D5:1 G5:1 B5:4|A5:2 F#5:1 D5:3|A4:4 -:2', mi: 'cello', v: 0.86 } },
      parts: [{ i: 'puff', m: 60, d: 'X...........', v: 0.32, pan: -0.35 }, { i: 'puff', m: 62, d: '......x.....', v: 0.27, pan: -0.25 }, { i: 'pot', m: 50, d: ['x.....o.....', 'x.....o...o.'], v: 0.5, pan: 0.15 }, { i: 'pot', m: 57, d: ['....x...o.x.', '....x...x.oo'], v: 0.34, pan: 0.35 }, { i: 'pizz', p: ['0 . 2 3 . 2', '0 . 3 2 . 1', '0 . 2 . 3 2'], lo: 52, v: 0.44, pan: -0.28 }, { i: 'bass', b: ['R:3 5:3', 'R:4 8:2'], lo: 33, v: 0.42, in: 'A B D' }, { i: 'drone', pad: 1, lo: 52, hi: 62, v: 0.12, in: 'I B C', pan: 0.2 }, { i: 'cello', harm: 1, v: 0.26, pan: 0.3, in: 'A2 B2' },
        { L: 'battle', i: 'pot', m: 43, d: 'X.....x..x..', v: 0.5 }, { L: 'battle', i: 'pot', m: 62, d: '..x.xo..x.xo', v: 0.3, pan: 0.3 }, { L: 'battle', i: 'puff', m: 60, d: '......X.....', v: 0.26, pan: 0.3 }, { L: 'battle', i: 'spic', p: '0 0 1 0 2 1', lo: 52, v: 0.22, pan: 0.3 }] },
    // 겹달 골짜기: 한 곡에 두 얼굴. 빛(sun)에서는 명주실 가락이 흐르고, 그림자(shade)로 뒤집으면 그 자리에서 가락이 멎고 유리와 숨만 남음
    moon: { bpm: 82, meter: 6, key: 'F# aeolian', sp: 'moon', form: 'I A B C D A B R', mi: ['zither', 'zither', 'cello', 'zither', 'zither'], mv: 0.6, melL: 'sun',
      S: { I: { c: 'F#m|D|F#m|E' }, A: { c: 'F#m|D|A|E|F#m|D|Bm|C#m', m: 'C#5:1 F#5:1 A5:1 G#5:1 F#5:2|-:1 E5:1 D5:1 F#5:3|C#5:2 E5:1 A5:3|G#5:1 F#5:1 E5:4|-:1 A5:1 B5:1 C#6:3|A5:1 F#5:1 D5:1 A5:3|B5:2 F#5:1 D5:3|G#5:4 -:2' },
        B: { c: 'D|E|C#m|F#m|D|E|A|C#m', m: 'F#5:3 A5:2 D6:1|B5:1 G#5:2 E5:3|-:1 E5:1 G#5:1 C#6:3|A5:4 F#5:1 G#5:1|A5:2 F#5:1 D6:3|B5:1 E6:2 B5:3|C#6:1 B5:1 A5:1 E5:3|G#5:5 -:1' }, C: { c: 'F#m|F#m|D|D|F#m|F#m|E|E', v: 0.78 },
        D: { c: 'Bm|C#m|D|F#m|Bm|C#m|D|E', m: 'B4:2 D5:1 F#5:3|E5:4 C#5:2|D5:1 F#5:1 A5:4|-:2 C#5:1 A5:1 G#5:1 F#5:1|D5:3 F#5:1 B5:2|G#5:2 E5:1 C#5:3|F#5:1 A5:1 D6:3 C#6:1|B5:4 -:2', mi: 'cello' }, R: { c: 'F#m|D|F#m|E', v: 0.65 } },
      parts: [{ i: 'choir', pad: 2, lo: 57, hi: 71, v: 0.13 }, { L: 'sun', i: 'zither', p: ['0 . 2 3 . 2', '0 2 . 4 3 .', '. 1 2 . 4 3', '0 . 3 . 2 1'], lo: 54, v: 0.42, pan: -0.3 }, { L: 'sun', i: 'bass', b: ['R:6', 'R:4 5:2'], lo: 33, v: 0.42, in: 'A B D' }, { L: 'sun', i: 'violin', harm: 1, v: 0.22, pan: 0.3, in: 'A2 B' }, { L: 'sun', i: 'celesta', p: ['. . . . 6 .', '. . 7 . . .', '. . . . . .'], lo: 66, v: 0.17, pan: 0.45 }, { L: 'sun', i: 'frame', d: 'x.....o.....', v: 0.18, in: 'B D' },
        { L: 'shade', i: 'glass', p: ['2 . . 4 . .', '. . . 3 . .', '1 . . 3 . .', '. . . 5 . .'], lo: 66, v: 0.85, pan: 0.3 }, { L: 'shade', i: 'glass', p: ['. 6 . . . .', '. . . . . .', '. . . . 5 .', '. . . . . .'], lo: 66, v: 0.5, pan: -0.5 }, { L: 'shade', i: 'sigh', p: ['0', '.', '1', '.'], lo: 62, v: 0.42, pan: -0.15 }, { L: 'shade', i: 'tongue', b: 'R:6', lo: 42, v: 0.3 },
        { L: 'battle', i: 'tom', m: 42, d: 'X.....x..x..', v: 0.34 }, { L: 'battle', i: 'jingle', d: '....o...x.o.', v: 0.1, pan: 0.35 }, { L: 'battle', i: 'zither', p: '0 . 1 0 2 1', lo: 54, v: 0.3, pan: 0.3 }] },
    // 기억의 회랑: 주제 가락 사이로, 여섯 보스의 첫머리가 태엽 소리로 느리게 지나감 (B 수호자·올빼미·등롱지기, C 군주·화로지기·사슴)
    memory: { bpm: 62, meter: 8, key: 'A aeolian', sp: 'hall', form: 'I A B C A', mi: ['musicbox', 'musicbox', 'cello'], mv: 0.58,
      S: { I: { c: 'Am|G|F|Em7' }, A: { c: 'Am|G|F|Em7|Am|G|F|Em', m: 'A5:3 B5:1 E5:4|G5:2 A5:1 D5:5|-:1 E5:1 G5:1 A5:2 C6:3|B5:5 -:3|A5:3 B5:1 E5:3 G5:1|A5:3 D6:5|C6:1 A5:2 F5:5|E5:5 -:3' },
        B: { c: 'Em|F|Am|Em7|Am|F|G|Em', m: 'B4:3 C5:1 B4:3 -:1|A4:3 F4:5|E5:3 A5:1 B5:3 C6:1|B5:3 A5:1 E5:2 -:2|E5:3 F5:1 E5:3 -:1|C5:2 A4:6|D5:3 G5:5|E5:5 -:3', mi: 'glass', v: 0.85 }, C: { c: 'Am|Em|Em|F|Am|G|F|Em7', m: 'A5:3 E5:1 A5:1 B5:1 C6:2|B5:3 G5:1 E5:2 -:2|E5:1 E5:1 G5:2 F5:1 E5:1 D5:2|F5:5 C5:3|A5:3 B5:1 E5:3 -:1|G5:3 A5:1 D5:3 -:1|F5:3 A5:1 C6:4|B5:6 -:2', mi: 'musicbox', v: 0.85 } },
      parts: [{ i: 'musicbox', p: ['. . 2 . 3 . 2 .', '. . 2 . 4 . 3 .', '. 3 . . 4 . . 2'], lo: 60, v: 0.26, pan: -0.28 }, { i: 'cello', b: 'R:8', lo: 40, v: 0.24, pan: 0.15 }, { i: 'choir', pad: 3, lo: 55, hi: 71, v: 0.17, in: 'I A' }, { i: 'bell', m: 45, d: 'x...............................................................', v: 0.2, pan: 0.35 }, { i: 'bowl', p: ['0 . . . . . . .', '. . . . . . . .'], lo: 57, v: 0.22, pan: 0.4, in: 'B C' }] },

    // ── 보스 ──
    // 잇달아 겨루기: 여섯 보스의 가락을 가단조 한 곡으로 엮음 (수호자 → 올빼미 → 등롱지기 → 군주 → 화로지기 → 사슴). 만난 보스의 단락부터 시작해 이어서 돎. 단락마다 그 보스의 악기와 북
    rush: { bpm: 140, meter: 8, key: 'A harmonic', sp: 'arena', fight: 1, swell: 1, form: 'W O K M F H', mi: ['horn', 'violin'], mv: 0.62,
      S: { W: { c: 'Em|F|Em|Dm|Em|F|Dm|Em', m: 'B4:3 C5:1 B4:4|A4:1 F4:5 -:2|G4:1 B4:1 E5:6|D5:2 F4:1 A4:5|E5:1 E5:1 D5:1 B4:5|C5:3 A4:3 F4:2|-:1 F4:1 A4:1 D5:3 A4:2|B4:6 -:2', mi: 'clar' }, O: { c: 'Am|Am|D|D|F|G|Am|Em', m: 'E5:3 A5:1 B5:3 C6:1|B5:1 A5:2 E5:5|-:1 F#5:1 A5:1 D6:5|C6:1 B5:1 A5:4 -:2|C6:2 A5:1 F5:1 C6:4|B5:3 G5:1 D5:4|-:1 E5:1 A5:1 C6:1 B5:1 A5:3|B5:6 -:2', mi: 'violin' },
        K: { c: 'Am|Am|Dm|E|Am|F|Dm,E|Am', m: 'E5:3 F5:1 E5:4|C5:3 A4:5|-:1 D5:1 E5:1 F5:5|E5:1 D5:1 B4:6|E5:2 A5:3 B5:3|C6:3 A5:1 F5:4|D5:1 F5:1 A5:2 G#5:2 B4:2|A4:5 -:3', mi: 'reed' }, M: { c: 'Am|Em|F|C|Dm|C|E|Am', m: 'A5:3 E5:1 A5:1 B5:1 C6:2|B5:1 B5:2 G5:1 E5:4|-:1 A5:1 C6:1 D6:3 C6:2|E6:6 -:2|F6:1 F6:1 E6:1 D6:3 A5:2|E6:2 C6:3 G5:3|-:1 G#5:1 B5:1 D6:1 B5:1 E6:3|A5:5 -:3', mi: 'horn' },
        F: { c: 'Em|F|Em|Dm|F|Em|Dm|Em', m: 'E5:1 E5:1 G5:2 F5:1 E5:1 D5:2|F5:5 C5:3|E5:1 E5:1 G5:2 A5:1 B5:3|-:2 A5:1 F5:1 D5:4|C6:3 A5:3 F5:2|B5:1 G5:1 E5:3 -:3|F5:1 F5:1 D5:2 A4:1 D5:3|E5:5 -:3', mi: 'duduk' }, H: { c: 'Am|G|F|E|Am|G|F,E|Am', m: 'A5:3 B5:1 E5:4|G5:3 A5:1 D5:4|E5:1 G5:1 A5:1 C6:5|B5:5 -:3|A5:3 B5:1 E5:3 C6:1|A5:1 B5:1 D6:6|C6:2 A5:1 F5:1 G#5:1 B5:3|A5:6 -:2', mi: 'violin' } },
      parts: [{ i: 'taiko', d: ['X.....x.X...x...', 'X.....x.X.x.x.xx'], v: 0.5 }, { i: 'frame', d: '....X.......X.o.', v: 0.3, pan: 0.15, in: 'W O K' }, { i: 'cap', m: 50, d: '....X.......X.o.', v: 0.4, pan: 0.2, in: 'M' }, { i: 'char', m: 50, d: '....X.x.....X.o.', v: 0.36, pan: 0.2, in: 'F' }, { i: 'icedrum', m: 52, d: '....X.......X.o.', v: 0.36, pan: 0.2, in: 'H' }, { i: 'spic', p: ['0 1 2 1 3 2 1 2', '0 0 1 0 2 0 1 0'], lo: 52, v: 0.42, pan: -0.25 }, { i: 'bass', b: ['R:3 R:3 5:2', 'R:3 R:3 a:2'], lo: 33, v: 0.52 }, { i: 'strings', pad: 3, lo: 55, hi: 72, v: 0.32, in: 'M H' }, { i: 'anvil', d: ['....x.......x...', '....x.......x..o'], v: 0.12, pan: 0.35, in: 'W F' }, { i: 'jaw', p: '0 . 0 0 . 0 0 .', lo: 36, v: 0.3, pan: 0.25, in: 'W' }, { i: 'bell', m: 45, d: 'X...............................', v: 0.26, pan: 0.3, in: 'O H' }, { i: 'waterdrum', m: 47, d: '..x...x.x...x.o.', v: 0.34, pan: -0.35, in: 'K' }, { i: 'drone', b: 'R:8', lo: 45, v: 0.18, in: 'F' }, { i: 'choir', harm: 1, v: 0.3, pan: 0.2, in: 'M H' }, { i: 'harp', p: '0 1 2 3 4 5 6 7', lo: 57, v: 0.24, pan: 0.35, in: 'O H' },
        { L: 'rage', i: 'taiko', d: '..x...x...x.x.xx', v: 0.42, pan: -0.2 }, { L: 'rage', i: 'choir', pad: 3, lo: 60, hi: 77, v: 0.4 }, { L: 'rage', i: 'stab', p: '1+2+3 . . 1+2+3 . . . .', lo: 52, v: 0.38, pan: 0.2 }, { L: 'rage', i: 'spic', p: '4 3 4 5 4 3 4 5', lo: 62, v: 0.3, pan: 0.35 }] },
    // 균사 군주: 묵직한 관악과 큰북. 넓게 뛰는 주제
    boss: { bpm: 134, meter: 8, key: 'D harmonic', sp: 'arena', fight: 1, swell: 1, form: 'I A B A C B A', mi: ['horn', 'strings', 'horn', 'choir'], mv: 0.62,
      S: { I: { c: 'Dm|Dm|Bb|A' }, A: { c: 'Dm|Am|Bb|F|Gm|F|A|Dm', m: 'D5:3 A4:1 D5:1 E5:1 F5:2|E5:1 E5:2 C5:1 A4:4|-:1 D5:1 F5:1 G5:3 F5:2|A5:6 -:2|Bb5:1 Bb5:1 A5:1 G5:3 D5:2|A5:2 F5:3 C5:3|-:1 C#5:1 E5:1 G5:1 E5:1 A5:3|D5:5 -:3' },
        B: { c: 'Bb|C|Dm|Gm|Bb|A|A', m: 'F5:5 D5:1 F5:2|G5:3 E5:5|-:2 A5:1 F5:1 D5:4|Bb4:1 D5:1 G5:3 A5:3|Bb5:3 F5:3 D5:2|E5:1 C#5:1 E5:3 G5:3|A5:6 -:2' }, C: { c: 'Dm|Dm|Gm|Gm|Bb|Bb|A|A', m: 'D4:6 F4:2|-:1 A4:1 F4:1 D4:5|G4:5 Bb4:3|D5:3 C5:1 Bb4:4|-:2 D5:3 F5:3|Bb4:6 -:2|C#5:3 E5:3 G5:2|A4:6 -:2', mi: 'cello', v: 0.75 } },
      parts: [{ i: 'taiko', d: ['X.....x.X...x...', 'X.....x.X.x.x.xx'], v: 0.5 }, { i: 'cap', m: 50, d: ['....X.......X..o', '....X..o....X.oo'], v: 0.42, pan: 0.2, in: 'A B' }, { i: 'spic', p: ['0 0 1 0 2 0 1 0', '0 0 2 0 1 0 2 1'], lo: 50, v: 0.4, pan: -0.25 }, { i: 'bass', b: ['R:3 R:3 R:2', 'R:3 R:3 a:2'], lo: 38, v: 0.55 }, { i: 'strings', pad: 3, lo: 57, hi: 74, v: 0.34, in: 'B A2 C' }, { i: 'log', m: 55, d: 'o.x.o.x.o.x.o.x.', v: 0.14, pan: 0.35, in: 'A B' }, { i: 'horn', harm: 1, v: 0.34, pan: 0.2, in: 'A2 B2' },
        { L: 'rage', i: 'cap', m: 43, d: '..x...x...x.x.xx', v: 0.5, pan: -0.25 }, { L: 'rage', i: 'choir', pad: 3, lo: 62, hi: 79, v: 0.36 }, { L: 'rage', i: 'stab', p: '1+2+3 . . 1+2+3 . . . .', lo: 50, v: 0.4, pan: 0.2 }, { L: 'rage', i: 'spic', p: '4 3 4 5 4 3 4 5', lo: 62, v: 0.3, pan: 0.35 }] },
    // 광맥 수호자: 일곱 박자로 절뚝이는 쇳소리. 쇠혀가 이를 갊
    warden: { bpm: 132, meter: 7, key: 'G phrygian', sp: 'tunnel', fight: 1, swell: 1, form: 'I A B A C B A R', mi: ['clar', 'horn', 'clar', 'cello'], mv: 0.62,
      S: { I: { c: 'Gm|Ab|Gm|Ab' }, A: { c: 'Gm|Ab|Gm|Fm|Gm|Ab|Fm|Gm', m: 'D5:3 Eb5:2 D5:2|C5:1 Ab4:6|-:2 Bb4:1 D5:1 G5:3|F5:2 Ab4:1 C5:4|G5:1 G5:1 F5:1 D5:4|Eb5:3 C5:1 Ab4:3|-:1 Ab4:1 C5:1 F5:2 C5:2|D5:5 -:2' },
        B: { c: 'Eb|Fm|Gm|Eb|Fm|Ab|Gm', m: 'G5:2 Bb5:5|Ab5:1 G5:1 F5:5|D5:3 G5:2 Bb4:2|-:1 Eb5:1 G5:1 Bb5:4|Ab5:4 F5:1 C5:2|Eb5:1 Ab5:1 C6:3 Ab5:2|G5:2 D5:3 -:2' }, C: { c: 'Gm|Ab|Gm|Ab|Fm|Fm|Gm|Gm', v: 0.75 }, R: { c: 'Gm|Ab|Gm|Fm', v: 0.8 } },
      parts: [{ i: 'taiko', d: ['X.....x...x...', 'X.....x...x.x.'], v: 0.46 }, { i: 'anvil', d: ['......x...x...', '......x...x..o'], v: 0.14, pan: 0.35 }, { i: 'jaw', p: ['0 0 . 0 . 0 .', '0 . 0 0 . 0 0'], lo: 31, v: 0.4, pan: 0.25 }, { i: 'wood', m: 64, d: 'o.o.o.x.o.x.o.', v: 0.2, pan: -0.3 }, { i: 'spic', p: ['0 0 1 0 2 0 1', '0 1 0 2 0 1 2'], lo: 55, v: 0.38, pan: -0.25 }, { i: 'bass', b: 'R:3 R:2 5:2', lo: 31, v: 0.52 }, { i: 'marimba', p: '2 . 3 4 . 3 2', lo: 55, v: 0.28, pan: 0.3, in: 'B C' }, { i: 'horn', pad: 2, lo: 50, hi: 64, v: 0.2, in: 'B C R' },
        { L: 'rage', i: 'wood', m: 50, d: '..x.x...x.x.xx', v: 0.5, pan: -0.25 }, { L: 'rage', i: 'anvil', d: 'x...x...x...x.', v: 0.13, pan: -0.35 }, { L: 'rage', i: 'choir', pad: 3, lo: 60, hi: 77, v: 0.32 }, { L: 'rage', i: 'stab', p: '1+2 . . 1+2 . 1+2 .', lo: 55, v: 0.38, pan: 0.2 }, { L: 'rage', i: 'spic', p: '4 5 4 3 4 5 3', lo: 63, v: 0.28, pan: 0.35 }] },
    // 종지기 올빼미: 휘도는 6/8, 마디마다 먼 종
    owl: { bpm: 168, meter: 6, key: 'B dorian', sp: 'canyon', fight: 1, swell: 1, form: 'I A B A C D B A E D B', mi: ['violin', 'whistle', 'violin', 'whistle'], mv: 0.6,
      S: { I: { c: 'Bm|Bm|E|E' }, A: { c: 'Bm|Bm|E|E|G|A|Bm|F#m', m: 'F#5:2 B5:1 C#6:2 D6:1|C#6:1 B5:2 F#5:3|-:1 G#5:1 B5:1 E6:3|D6:1 C#6:1 B5:4|D6:1 B5:1 G5:1 D6:3|C#6:2 A5:1 E5:3|-:1 F#5:1 B5:1 D6:1 C#6:1 B5:1|C#6:5 -:1' },
        B: { c: 'G|A|Bm|Bm|G|A|F#|F#', m: 'B5:4 G5:2|C#6:1 A5:2 E5:3|D6:1 C#6:1 B5:1 F#5:3|-:3 B5:1 D6:1 F#6:1|G6:2 D6:1 B5:3|E6:1 C#6:1 A5:1 E6:3|C#6:3 A#5:2 F#5:1|A#5:1 C#6:1 F#6:4' }, C: { c: 'Bm|A|G|A|Bm|A|G|F#m', v: 0.78 },
        D: { c: 'E|E|Bm|Bm|A|A|E|F#m|G|A', m: 'G#5:3 B5:3|E6:2 D6:1 B5:3|-:1 F#5:1 B5:1 D6:3|C#6:1 D6:1 C#6:1 B5:3|A5:2 C#6:1 E6:3|-:2 C#6:1 A5:1 B5:1 C#6:1|B5:4 G#5:2|A5:1 F#5:1 C#5:4|D6:3 B5:1 G5:2|E5:2 A5:1 C#6:3', v: 0.95 },
        E: { c: 'Bm|Bm|G|G|Em|Em|A|A|F#m|F#', m: 'B4:5 C#5:1|D5:3 F#4:3|G4:4 B4:2|-:1 D5:1 B4:1 G4:3|E4:2 G4:1 B4:3|E5:6|C#5:3 A4:3|-:2 E4:1 A4:1 C#5:2|F#4:5 A4:1|A#4:3 C#5:3', mi: 'cello', v: 0.78 } },
      parts: [{ i: 'bell', m: 47, d: 'X.......................', v: 0.34, pan: 0.3 }, { i: 'bell', m: 59, d: '......o...........o.....', v: 0.14, pan: -0.3 }, { i: 'frame', d: ['X...x.x..o..', 'X...x.x..x.o'], v: 0.42 }, { i: 'bronze', m: 59, d: ['....x..o..x.', '....x.o...xo'], v: 0.26, pan: 0.25 }, { i: 'spic', p: ['0 1 2 3 2 1', '0 2 1 3 1 2'], lo: 54, v: 0.4, pan: -0.25 }, { i: 'bass', b: ['R:3 5:3', 'R:3 8:2 a:1'], lo: 35, v: 0.5 }, { i: 'celesta', p: ['5 . 4 . 3 .', '6 . 5 . 4 .'], lo: 62, v: 0.18, pan: 0.4, in: 'B C E' }, { i: 'violin', harm: 1, v: 0.26, pan: 0.3, in: 'A2 D' },
        { L: 'rage', i: 'bronze', m: 47, d: 'X.x.x...x.x.', v: 0.46, pan: -0.25 }, { L: 'rage', i: 'choir', pad: 3, lo: 62, hi: 79, v: 0.34 }, { L: 'rage', i: 'spic', p: '5 4 3 5 4 3', lo: 62, v: 0.3, pan: 0.35 }, { L: 'rage', i: 'bell', m: 59, d: '......x...........x.....', v: 0.18, pan: -0.35 }] },
    // 늪의 등롱지기: 비틀거리는 풍금 왈츠와 물북
    keeper: { bpm: 156, meter: 6, key: 'A harmonic', sp: 'marsh', fight: 1, swell: 1, form: 'I A B A C D B E D A R', mi: ['reed', 'clar', 'reed', 'ocarina'], mv: 0.58,
      S: { I: { c: 'Am|E|Am|E' }, A: { c: 'Am|Am|Dm|E|Am|F|Dm,E|Am', m: 'E5:3 F5:1 E5:2|C5:2 A4:4|-:1 D5:1 E5:1 F5:3|E5:1 D5:1 B4:4|E5:1 A5:2 B5:3|C6:2 A5:1 F5:3|D5:1 F5:1 A5:1 G#5:1 E5:1 B4:1|A4:4 -:2' },
        B: { c: 'Dm|Am|E|Am|Dm|F|E', m: 'F5:2 A5:4|-:1 E5:1 C5:1 E5:3|B4:1 D5:1 G#5:4|A5:3 C6:2 A5:1|D6:1 A5:2 F5:3|C6:4 A5:1 F5:1|E5:5 -:1' }, C: { c: 'Am|Dm|Am|Dm|F|F|E|E', m: 'A4:5 C5:1|D5:4 A4:2|E4:4 A4:2|F4:6|A4:3 C5:3|F5:4 C5:2|E5:6|B4:5 -:1', mi: 'cello', v: 0.76 }, R: { c: 'Am|E|Am|E', v: 0.8 },
        D: { c: 'F|C|G|Am|F|C|Dm|Am|E|E', m: 'A5:1 C6:1 A5:1 F5:3|E5:2 G5:1 C5:3|-:1 D5:1 G5:1 B5:3|C6:1 B5:1 A5:1 E5:3|F5:3 A5:1 C6:2|G5:5 E5:1|D5:1 F5:1 A5:1 D6:3|C6:2 A5:1 E5:3|-:2 G#5:1 B5:3|E5:4 -:2', v: 0.95 },
        E: { c: 'Am|Am|F|F|Dm|Dm|E|E|Am|E', m: 'E5:1 -:2 E5:1 -:2|C5:2 B4:1 A4:3|F5:1 -:2 F5:1 -:2|E5:2 C5:1 A4:3|-:1 A4:1 D5:1 F5:2 A5:1|G5:1 F5:1 D5:4|E5:1 -:2 B4:1 -:2|G#4:2 B4:1 E5:3|-:1 C5:1 E5:1 A5:3|G#5:4 -:2', mi: 'ocarina', v: 0.8 } },
      parts: [{ i: 'waterdrum', m: 41, d: ['X...........', 'X.......x...'], v: 0.56 }, { i: 'waterdrum', m: 53, d: ['....x...x...', '....x...x.o.'], v: 0.34, pan: 0.25 }, { i: 'waterdrum', m: 36, d: ['X...........', 'X.......x...'], v: 0.36, pan: -0.1 }, { i: 'wood', m: 72, d: '..o...o...x.', v: 0.16, pan: -0.35 }, { i: 'pizz', p: ['. . 1+2 . 1+2 .', '. . 1+3 . 1+3 .', '. . 2+3 . 1 2'], lo: 52, v: 0.4, pan: -0.25 }, { i: 'bass', b: ['R:6', '5:6'], lo: 33, v: 0.55 }, { i: 'reed', pad: 3, lo: 52, hi: 69, v: 0.26, pan: 0.25, in: 'I B C D R' }, { i: 'spic', p: ['0 1 2 1 2 1', '0 2 1 3 2 1'], lo: 57, v: 0.28, pan: 0.3, in: 'B A2 D' },
        { L: 'rage', i: 'taiko', d: 'X.....x.....', v: 0.42, pan: -0.1 }, { L: 'rage', i: 'waterdrum', m: 48, d: 'x.x.xx..x.xx', v: 0.3, pan: 0.35 }, { L: 'rage', i: 'choir', pad: 3, lo: 60, hi: 77, v: 0.32 }, { L: 'rage', i: 'stab', p: '1+2 . . . 1+2 .', lo: 52, v: 0.34, pan: 0.2 }, { L: 'rage', i: 'spic', p: '4 5 6 5 4 3', lo: 64, v: 0.3, pan: 0.35 }] },
    // 화로지기: 모루를 내리치는 네 박. 두둑이 포효하고 지속음이 끓음
    crab: { bpm: 128, meter: 8, key: 'E phrygian', sp: 'kiln', fight: 1, swell: 1, form: 'I A B A C B A', mi: ['duduk', 'horn', 'duduk', 'horn'], mv: 0.62,
      S: { I: { c: 'Em|F|Em|F' }, A: { c: 'Em|F|Em|Dm|F|Em|Dm|Em', m: 'E5:1 E5:1 G5:2 F5:1 E5:1 D5:2|F5:5 C5:3|E5:1 E5:1 G5:2 A5:1 B5:3|-:2 A5:1 F5:1 D5:4|C6:3 A5:3 F5:2|B5:1 G5:1 E5:3 -:3|F5:1 F5:1 D5:2 A4:1 D5:3|E5:5 -:3' },
        B: { c: 'Am|G|F|Em|Am|G|Em', m: 'C5:3 E5:3 A5:2|B5:5 G5:3|-:1 A5:1 F5:1 C5:5|E5:6 -:2|A5:1 B5:1 C6:6|D6:3 B5:3 G5:2|E5:6 -:2' }, C: { c: 'Em|Em|F|F|Dm|Dm|Em|Em', m: 'E4:5 G4:3|-:2 F4:1 E4:5|A4:6 F4:2|C5:3 A4:5|D5:5 A4:3|F5:3 D5:3 A4:2|B4:6 -:2|E5:5 -:3', mi: 'cello', v: 0.76 } },
      parts: [{ i: 'taiko', d: ['X...x...X...x...', 'X...x...X...x.xx'], v: 0.5 }, { i: 'anvil', d: ['....X.......X...', '....X.......X..x'], v: 0.15, pan: 0.3 }, { i: 'puff', m: 60, d: 'X.......x.......', v: 0.2, pan: -0.35 }, { i: 'spic', p: ['0 0 0 1 0 0 2 1', '0 0 0 2 0 0 1 0', '0 1 0 0 2 0 1 0'], lo: 52, v: 0.42, pan: -0.25 }, { i: 'bass', b: ['R:2 R:2 R:2 R:2', 'R:2 R:2 R:2 a:2'], lo: 28, v: 0.52 }, { i: 'drone', b: 'R:8', lo: 40, v: 0.2, pan: 0.2 }, { i: 'horn', harm: 1, v: 0.32, pan: 0.2, in: 'A2 B2' },
        { i: 'char', m: 52, d: ['..x...x...x...x.', '..x...x...x.o.xo'], v: 0.34, pan: -0.3 }, { L: 'rage', i: 'char', m: 45, d: '..x.x.xx..x.x.xx', v: 0.46, pan: 0.25 }, { L: 'rage', i: 'choir', pad: 3, lo: 60, hi: 77, v: 0.34 }, { L: 'rage', i: 'stab', p: '1+2 . 1+2 . . 1+2 . .', lo: 52, v: 0.36, pan: 0.2 }, { L: 'rage', i: 'spic', p: ['4 4 5 4 3 4 5 6', '6 5 4 5 4 3 4 5', '3 4 5 4 6 5 4 4'], lo: 62, v: 0.3, pan: 0.35 }] },
    // 월식의 흰 사슴(최종 보스): 주제가 단조로 달림. C에서는 북만 남고 첼레스타가 주제를 원래 모습으로 되뇜
    hart: { bpm: 144, meter: 8, key: 'A harmonic', sp: 'arena', fight: 1, swell: 1, form: 'I A B A C A B', mi: ['violin', 'horn', 'strings', 'choir', 'violin'], mv: 0.62,
      S: { I: { c: 'Am|G|F|E' }, A: { c: 'Am|G|F|E|Am|G|F,E|Am', m: 'A5:3 B5:1 E5:4|G5:3 A5:1 D5:4|E5:1 G5:1 A5:1 C6:5|B5:5 -:3|A5:3 B5:1 E5:3 C6:1|A5:1 B5:1 D6:6|C6:2 A5:1 F5:1 G#5:1 B5:3|A5:6 -:2' },
        B: { c: 'F|G|Am|Dm|Am|E|E', m: 'C6:3 A5:3 F5:2|D6:1 B5:1 G5:6|E6:5 C6:1 A5:2|-:1 F6:1 D6:1 A5:5|E6:2 C6:3 A5:3|D6:1 B5:1 G#5:3 B5:3|E5:6 -:2' }, C: { c: 'Am|G|F|Em7|Am|G|F|E', m: 'A5:3 B5:1 E5:3 -:1|-:2 G5:1 A5:1 D5:4|E5:3 G5:1 A5:1 C6:3|B5:6 -:2|A5:3 B5:1 E5:3 -:1|G5:2 A5:1 D6:5|C6:3 A5:3 F5:2|E5:6 -:2', mi: 'celesta', v: 0.72 } },
      parts: [{ i: 'taiko', d: ['X.....x.X...x...', 'X.....x.X..x..x.'], v: 0.48 }, { i: 'icedrum', m: 52, d: ['....X.......X.o.', '....X..o....X.oo'], v: 0.36, pan: 0.2, in: 'A B' }, { i: 'spic', p: ['0 1 2 1 3 2 1 2', '0 2 1 2 3 1 2 1'], lo: 52, v: 0.42, pan: -0.25 }, { i: 'bass', b: ['R:3 R:3 5:2', 'R:3 R:3 a:2'], lo: 33, v: 0.52 }, { i: 'strings', pad: 3, lo: 57, hi: 74, v: 0.36, in: 'B A2 C' }, { i: 'harp', p: '0 1 2 3 4 5 6 7', lo: 57, v: 0.26, pan: 0.35, in: 'B C' }, { i: 'horn', harm: 1, v: 0.32, pan: 0.2, in: 'A2 B2' }, { i: 'jingle', d: '....o.......o...', v: 0.09, pan: 0.4, in: 'A B' },
        { L: 'rage', i: 'icedrum', m: 45, d: '..x...x...x.x.xx', v: 0.44, pan: -0.25 }, { L: 'rage', i: 'choir', pad: 3, lo: 62, hi: 79, v: 0.42 }, { L: 'rage', i: 'stab', p: '1+2+3 . . 1+2+3 . . 1+2 .', lo: 52, v: 0.38, pan: 0.2 }, { L: 'rage', i: 'spic', p: ['5 4 3 4 5 6 5 4', '4 5 6 5 3 4 5 6'], lo: 62, v: 0.3, pan: 0.35 }] },
    // 옹기골의 중간 보스: 3+3+2+2 열 박. 항아리 북과 풀무, 겹서 나팔
    kilnBoss: { bpm: 126, meter: 10, key: 'F# phrygian', sp: 'kiln', fight: 1, swell: 1, form: 'I A B A C B A', mi: ['shawm', 'horn', 'shawm', 'shawm'], mv: 0.6,
      S: { I: { c: 'F#m|G' }, A: { c: 'F#m|G|F#m|Em|G|F#m', m: 'C#5:3 F#5:3 E5:2 C#5:2|D5:5 B4:5|-:3 C#5:1 E5:2 F#5:2 A5:2|G5:3 E5:3 B4:4|G5:1 A5:1 B5:4 A5:2 G5:2|F#5:6 -:4' },
        B: { c: 'Bm|A|G|F#m|Bm|G', m: 'D5:3 F#5:3 B5:4|A5:2 E5:4 C#5:4|-:2 B4:1 D5:1 G5:6|F#5:3 E5:1 C#5:6|B5:5 F#5:1 D5:4|G5:3 D5:3 B4:4' }, C: { c: 'F#m|G|F#m|G', v: 0.78 } },
      parts: [{ i: 'pot', m: 43, d: ['X.....X.....X...X...', 'X.....X.....X...X.xx'], v: 0.62 }, { i: 'pot', m: 57, d: ['....x.....x...x.o.x.', '..o.x...o.x.o.x...xo'], v: 0.4, pan: 0.3 }, { i: 'puff', m: 60, d: 'X...........x.......', v: 0.26, pan: -0.35 }, { i: 'taiko', d: 'X.....x.....X...x...', v: 0.36 }, { i: 'spic', p: ['0 0 1 0 0 1 0 2 0 1', '0 1 0 0 2 0 1 0 2 1'], lo: 54, v: 0.36, pan: -0.25 }, { i: 'bass', b: 'R:3 R:3 5:2 R:2', lo: 30, v: 0.52 }, { i: 'drone', b: 'R:10', lo: 42, v: 0.18, pan: 0.2, in: 'I A C' }, { i: 'marimba', p: '2 . 3 2 . 3 4 . 3 .', lo: 54, v: 0.28, pan: 0.35, in: 'B C' },
        { L: 'rage', i: 'pot', m: 47, d: '..x.x...x.x...x.x.xx', v: 0.5, pan: -0.25 }, { L: 'rage', i: 'pot', m: 64, d: 'x.x.xx..x.x.x.x.xxxx', v: 0.26, pan: 0.4 }, { L: 'rage', i: 'choir', pad: 3, lo: 60, hi: 77, v: 0.32 }, { L: 'rage', i: 'stab', p: '1+2 . . 1+2 . . 1+2 . . .', lo: 54, v: 0.36, pan: 0.2 }] },
    // 겹달·얼음의 중간 보스: 일곱 박으로 미끄러지는 명주실과 줄 배음, 얼음 두드림
    moonBoss: { bpm: 130, meter: 7, key: 'C# aeolian', sp: 'arena', fight: 1, swell: 1, form: 'I A B A C B A R', mi: ['flag', 'zither', 'flag', 'violin'], mv: 0.6,
      S: { I: { c: 'C#m|A|C#m|A' }, A: { c: 'C#m|A|E|B|C#m|A|F#m|G#m', m: 'G#4:1 C#5:2 D#5:1 E5:3|-:1 E5:1 C#5:1 A5:4|G#5:2 E5:2 B4:3|F#5:4 D#5:3|E5:1 G#5:2 C#6:4|-:1 C#6:1 B5:1 A5:2 E5:2|F#5:3 A5:1 C#5:3|D#5:5 -:2' },
        B: { c: 'A|B|C#m|E|F#m|A|G#m', m: 'C#6:3 A5:1 E5:3|D#6:2 B5:2 F#5:3|-:2 E6:1 C#6:1 G#5:3|B5:5 G#5:2|A5:1 C#6:1 F#6:5|E6:3 C#6:2 A5:2|D#6:5 -:2' }, C: { c: 'C#m|C#m|A|A|F#m|F#m|G#m|G#m', v: 0.78 }, R: { c: 'C#m|A|F#m|G#m', v: 0.8 } },
      parts: [{ i: 'taiko', d: ['X...x...X.x...', 'X...x...X.x.xx'], v: 0.44 }, { i: 'jingle', d: '..o.x...o.x.o.', v: 0.12, pan: 0.35 }, { i: 'zither', p: ['0 2 1 3 2 1 2', '0 1 2 . 3 2 1'], lo: 52, v: 0.46, pan: -0.28 }, { i: 'glass', p: ['. . 6 . . 7 .', '5 . . . 6 . .'], lo: 61, v: 0.26, pan: 0.45 }, { i: 'bass', b: ['R:4 5:3', 'R:2 R:2 5:3'], lo: 37, v: 0.52 }, { i: 'bowl', p: ['0 . . . . . .', '. . . . . . .'], lo: 49, v: 0.34, pan: 0.2 }, { i: 'flag', pad: 2, lo: 72, hi: 85, v: 0.12, in: 'B C' }, { i: 'spic', p: '0 1 0 2 0 1 2', lo: 57, v: 0.26, pan: 0.3, in: 'B A2' },
        { L: 'rage', i: 'icedrum', m: 49, d: '..x...x...x.xx', v: 0.44, pan: -0.25 }, { L: 'rage', i: 'choir', pad: 3, lo: 61, hi: 78, v: 0.34 }, { L: 'rage', i: 'stab', p: '1+2 . . 1+2 . . .', lo: 52, v: 0.34, pan: 0.2 }, { L: 'rage', i: 'glass', p: '7 6 5 7 6 5 6', lo: 61, v: 0.3, pan: -0.4 }] },
  };

  // ═════════════ compile: 악보 → 음 목록 ═════════════
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, noteNo = s => { const m = /^([A-G])([#b]?)(-?\d)?$/.exec(s); if (!m) throw new Error('bad note: ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + (m[3] == null ? 0 : 12 * (+m[3] + 1)); };
  const MODES = { aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 10, 11], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11] };
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7], 6: [0, 4, 7, 9] };
  const mod12 = x => ((x % 12) + 12) % 12, clampN = (x, a, b) => Math.max(a, Math.min(b, x));
  function chord(s) { const [h, bs] = s.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(h), root = mod12(noteNo(m[1])), q = QUAL[m[2]]; if (!q) throw new Error('bad chord: ' + s); return { name: s, pcs: q.map(x => mod12(root + x)), root, bass: bs ? mod12(noteNo(bs)) : root }; }
  const keyScale = k => { const [r, m] = k.split(' '); return MODES[m].map(x => mod12(x + noteNo(r))); };
  // 악기 음역 (가락은 여기 들어오도록 옥타브를 옮김) · 가락을 맡을 때의 크기
  const RANGE = { pipe: [62, 91], ocarina: [64, 89], violin: [57, 93], cello: [38, 72], horn: [45, 75], duduk: [55, 81], choir: [55, 79], strings: [55, 91], reed: [52, 86], glass: [62, 96], celesta: [62, 100], kalimba: [57, 93], harp: [43, 95], marimba: [45, 88], lute: [45, 86], tongue: [50, 86], clar: [48, 84], shawm: [57, 86], flag: [71, 100], drone: [33, 62], whistle: [71, 100], panpipe: [58, 90], organ: [36, 91], rubglass: [60, 98], dulcimer: [48, 94], zither: [43, 90], jaw: [31, 52], log: [45, 76], musicbox: [66, 105], bowl: [50, 88] };
  const MELV = { pipe: 0.9, ocarina: 1, violin: 0.82, cello: 1.05, horn: 0.9, duduk: 0.95, choir: 1.05, strings: 0.9, reed: 0.8, glass: 1.9, celesta: 1.9, kalimba: 1.8, lute: 1.6, tongue: 1.7, marimba: 1.8, harp: 1.7, dulcimer: 1.6, zither: 1.5, musicbox: 1.8, bowl: 1.7, log: 1.8, clar: 0.95, shawm: 0.72, flag: 1, whistle: 0.85, panpipe: 1, organ: 0.75, rubglass: 1.05 };
  const BLOWN = { clar: 1, shawm: 1, flag: 1, drone: 1, whistle: 1, panpipe: 1, organ: 1, rubglass: 1, strings: 1, violin: 1, cello: 1, horn: 1, duduk: 1, reed: 1, choir: 1, pipe: 1, ocarina: 1 }, SECV = { I: 0.88, A: 0.9, B: 1, C: 0.75, R: 0.62 };
  const rngOf = s => { let a = 2166136261; for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const songs = {};
  // pass: 몇 바퀴째인지. 바퀴마다 가락 악기·분산화음 순서·꾸밈음·박자의 흔들림이 달라짐
  function compile(id, pass = 0) {
    const key = id + ':' + pass; if (songs[key]) return songs[key];
    const D = SCORE[id], U = D.meter, R = rngOf(key), gauss = () => (R() + R() + R() - 1.5) * 0.82, scale = keyScale(D.key), eighth = 30 / D.bpm, secs = D.form.split(' '), bars = [], count = {}, secList = [];
    for (const s of secs) {
      const sd = D.S[s], cs = sd.c.split('|'), occ = count[s] = (count[s] || 0) + 1; secList.push({ s, occ, from: bars.length, n: cs.length });
      cs.forEach((c, i) => { const hs = c.split(',').map(x => chord(x.trim())); bars.push({ s, occ, sd, i, n: cs.length, ch: hs, v: sd.v || SECV[s] || 0.85, end: i === cs.length - 1 }); });
    }
    // 박자: 마디마다 조금씩 늘고 줄며, 느린 곡은 단락 끝에서 살짝 늦춤
    const start = [0], loose = D.fight ? 0.002 : 0.011;
    bars.forEach((b, i) => { const f = 1 + loose * Math.sin(i * 0.9 + pass) + gauss() * loose * 0.35 + (b.end && !D.fight ? 0.028 : 0); start.push(start[i] + U * eighth * f); });
    const at = u => { const b = clampN(Math.floor(u / U + 1e-9), 0, bars.length - 1); return start[b] + (u - b * U) / U * (start[b + 1] - start[b]); };
    const song = { id, pass, dur: start[bars.length], bars, U, scale, key: D.key, hits: [], lines: [], strips: [], start, secs: secList, notes: [], fight: !!D.fight };
    const strip = (p, i, v, pan) => { const k = `${D.parts.indexOf(p)}:${i}`; let s = song.strips.findIndex(z => z.k === k); if (s < 0) s = song.strips.push({ k, inst: i, L: p.L || 'base', v, pan: pan ?? p.pan ?? 0, role: p.role || (p.d ? 'drum' : p.b ? 'bass' : p.pad ? 'pad' : p.p ? 'arp' : 'mel') }) - 1; return s; };
    const note = (st, role, u, d, m, v) => song.notes.push({ st, role, u, d, m, v, L: song.strips[st].L });
    // 정해진 악기로 음 하나를 침 (사람 손처럼 살짝 이르거나 늦음)
    const human = D.fight ? 0.005 : 0.011;
    const strike = (st, inst, u, m, v, sig = human, lag = 0, len = 0) => {
      const acc = u % U === 0 ? 1.08 : u % 2 ? 0.9 : 1, vel = clampN(v * acc * (1 + gauss() * 0.13), 0.05, 1.2), zone = m ? 2 * Math.round((m + (R() - 0.5) * 1.6) / 2) : 0;
      song.hits.push({ t: Math.max(0, at(u) + gauss() * sig + lag), st, inst, m: zone, k: m ? 0 : R() * 3 | 0, rate: m ? Math.pow(2, (m - zone) / 12 + gauss() * 0.0018) : 1 + gauss() * 0.015, v: vel, d: len ? at(Math.min(u + len, bars.length * U)) - at(u) : D.fight && m && inst === 'harp' ? 0.9 : 0 });
    };
    const active = (p, b) => !p.in || p.in.split(' ').some(x => x === b.s || (x[0] === b.s && b.occ >= +x.slice(1)));
    // 가락을 먼저 읽어 둠 (깔개가 가락과 반음으로 부딪히지 않게)
    const melAt = bars.map(() => []), mel = []; let turn = pass * 2;
    for (const sc of secList) {
      const sd = D.S[sc.s]; if (!sd.m) continue;
      const inst = sd.mi || D.mi[turn++ % D.mi.length], ns = []; let u = sc.from * U;
      for (const tok of sd.m.replace(/\|/g, ' ').trim().split(/\s+/)) { const [nm, l] = tok.split(':'), d = l ? +l : 2; if (nm !== '-') ns.push({ u, d, m: noteNo(nm) }); u += d; }
      if (Math.abs(u - (sc.from + sc.n) * U) > 1e-6) song.bad = `${id} ${sc.s}: melody length ${u - sc.from * U} ≠ ${sc.n * U}`;
      const [lo, hi] = RANGE[inst]; let best = 0, cost = 1e9; for (const sh of [0, -12, 12, -24]) { const c = ns.reduce((a, n) => a + Math.max(0, lo - n.m - sh) + Math.max(0, n.m + sh - hi), 0) * 3 + Math.abs(sh) * 0.1; if (c < cost) { cost = c; best = sh; } }
      const top = Math.max(...ns.map(n => n.m)), low = Math.min(...ns.map(n => n.m));
      ns.forEach((n, i) => { n.v = bars[sc.from].v * (0.74 + 0.22 * (n.m - low) / Math.max(1, top - low) + (n.u % U === 0 ? 0.06 : 0)); n.m += best; const nx = ns[i + 1]; n.tie = nx && nx.u - n.u - n.d < 1e-6; for (let b = Math.floor(n.u / U); b * U < n.u + n.d; b++) if (melAt[b]) melAt[b].push(n); });
      mel.push({ inst, ns, sc });
    }
    const padAt = bars.map(() => []), flows = {};   // 이어 부는 악기: 성부별 음을 모았다가 악구로 자름
    const flow = (st, voice, n) => ((flows[st] = flows[st] || [])[voice] = flows[st][voice] || []).push(n);
    for (const { inst, ns, sc } of mel) {
      const p = D.melPart = D.melPart || { pan: D.mp ?? 0.06, role: 'mel', L: D.melL }, st = strip(p, inst, D.mv * (MELV[inst] || 1)), orn = pass || sc.occ > 1 ? 0.3 : 0.14;
      ns.forEach((n, i) => {
        note(st, 'mel', n.u, n.d, n.m, n.v);
        const deg = scale.indexOf(mod12(n.m)), up = n.m + (deg >= 0 ? mod12(scale[(deg + 1) % scale.length] - scale[deg]) : 2), grace = n.d >= 3 && R() < orn && ['pipe', 'violin', 'duduk', 'lute', 'ocarina', 'cello', 'shawm', 'whistle', 'panpipe', 'clar', 'zither', 'dulcimer'].includes(inst) && up - n.m <= 2;
        if (BLOWN[inst]) { const g = grace ? 0.22 : 0; if (g) flow(st, 0, { u: n.u, d: g, m: up, v: n.v * 0.8 }); flow(st, 0, { u: n.u + g, d: (n.tie ? n.d : n.d * 0.96) - g, m: n.m, v: n.v }); }
        else { if (grace) strike(st, inst, n.u, up, n.v * 0.5); strike(st, inst, n.u, n.m, n.v, human * 0.8, grace ? 0.09 : 0.004); if (inst === 'lute' && n.d >= 4) strike(st, inst, n.u + n.d - 2, n.m, n.v * 0.45); if ((inst === 'celesta' || inst === 'glass') && n.d >= 4 && R() < 0.5) strike(st, inst, n.u, n.m + 12, n.v * 0.28, human, 0.015); }
      });
    }
    for (const p of D.parts) {
      if (p.echo) {   // 메아리: 방금 그 악기가 그 가락을 반대쪽에서 작게 되풀이
        for (const { inst, ns, sc } of mel) { if (!active(p, bars[sc.from])) continue; const st = strip(p, inst, p.v * (MELV[inst] || 1), p.pan * (sc.occ % 2 ? 1 : -1)); for (const n of ns) { const u = n.u + p.echo; if (u >= bars.length * U) continue; note(st, 'harm', u, n.d, n.m, n.v); if (BLOWN[inst]) flow(st, 0, { u, d: n.tie ? n.d : n.d * 0.96, m: n.m, v: n.v * 0.8 }); else strike(st, inst, u, n.m, n.v * 0.85); } }
        continue;
      }
      const st = strip(p, p.i, p.v), blown = BLOWN[p.i]; let prev = null;
      if (p.harm) { for (const { ns, sc } of mel) if (active(p, bars[sc.from])) { const [lo, hi] = RANGE[p.i]; for (const n of ns) { const b = bars[Math.min(bars.length - 1, Math.floor(n.u / U))], c = b.ch[b.ch.length > 1 && n.u % U >= U / 2 ? 1 : 0]; let m = null; for (let k = 3; k <= 10; k++) if (c.pcs.includes(mod12(n.m - k))) { m = n.m - k; break; } if (m == null || n.d < 1.5) continue; while (m > hi) m -= 12; while (m < lo) m += 12; if (mod12(m - n.m) % 11 < 2 && m !== n.m && mod12(m - n.m) !== 0) continue; note(st, 'harm', n.u, n.d, m, n.v); flow(st, 0, { u: n.u, d: n.d * 0.97, m, v: n.v * 0.85 }); } } continue; }
      bars.forEach((b, bi) => {
        if (!active(p, b)) { prev = null; return; }
        const u0 = bi * U, dyn = p.L === 'battle' || p.L === 'rage' ? 0.95 : b.v;
        if (p.pad) {
          b.ch.forEach((c, ci) => {
            const span = U / b.ch.length, us = u0 + ci * span, cand = []; for (let m = p.lo; m <= p.hi; m++) if (c.pcs.includes(m % 12)) cand.push(m);
            const heard = melAt[bi].filter(n => n.u < us + span && n.u + n.d > us && n.d >= 2).concat(padAt[bi].filter(n => n.u < us + span && n.u + n.d > us)).map(n => n.m), third = c.pcs[1]; let best = null, cost = 1e9;
            const pick = (k, set) => {
              if (set.length === p.pad) {
                let q = 0; const pcs = new Set(set.map(x => x % 12)); q += (p.pad - pcs.size) * 5 + (pcs.has(third) ? 0 : 6) + (pcs.has(c.root) ? 0 : 1.5);
                for (let i = 1; i < set.length; i++) { const g = set[i] - set[i - 1]; q += g < 3 ? 9 : g > 9 ? 2 : 0; }
                for (const h of heard) for (const s of set) { const g = Math.abs(h - s); q += g === 1 ? 14 : g === 13 || g === 11 && s > h ? 7 : 0; }
                if (prev) set.forEach((s, i) => { q += Math.abs(s - prev[i]) * 0.8; }); else q += Math.abs(set.reduce((a, x) => a + x, 0) / set.length - (p.lo + p.hi) / 2) * 0.4;
                if (q < cost) { cost = q; best = set.slice(); } return;
              }
              for (let i = k; i < cand.length; i++) { set.push(cand[i]); pick(i + 1, set); set.pop(); }
            };
            pick(0, []); prev = best;
            best.forEach((m, k) => { padAt[bi].push({ u: us, d: span, m }); note(st, 'pad', us, span, m, dyn); const V = flows[st] && flows[st][k], last = V && V[V.length - 1]; if (last && last.m === m && Math.abs(last.u + last.d - us) < 1e-6 && bi % 4) last.d += span; else flow(st, k, { u: us, d: span, m, v: dyn * 0.85, leg: 1 }); });
          });
        } else if (p.p) {
          const pats = [].concat(p.p), toks = pats[(bi + (bi >> 2) + pass) % pats.length].split(' '), g = U / toks.length;
          toks.forEach((tk, i) => { if (tk === '.') return; const c = b.ch[b.ch.length > 1 && i * g >= U / 2 ? 1 : 0], lad = []; for (let m = p.lo; lad.length < 12; m++) if (c.pcs.includes(m % 12)) lad.push(m); tk.split('+').forEach((x, j) => { const m = lad[+x]; note(st, 'arp', u0 + i * g, g, m, dyn); if (blown) flow(st, j, { u: u0 + i * g, d: g * 0.9, m, v: dyn * (0.6 + (i % 4 === 0 ? 0.2 : 0)), leg: 1 }); else strike(st, p.i, u0 + i * g, m, dyn * (0.68 + (i % 4 === 0 ? 0.2 : 0) + 0.04 * +x), human, j * 0.008); }); });
        } else if (p.b) {
          const pats = [].concat(p.b); let u = u0; const base = c => { let m = p.lo; while (m % 12 !== c.bass) m++; return m; };
          for (const tk of pats[bi % pats.length].split(' ')) {
            const [x, l] = tk.split(':'), c = b.ch[b.ch.length > 1 && u - u0 >= U / 2 ? 1 : 0], r = base(c); let m = r;
            if (x === '5') { const f = c.pcs.includes(mod12(c.bass + 7)) ? 7 : c.pcs.includes(mod12(c.bass + 8)) ? 8 : c.pcs.includes(mod12(c.bass + 6)) ? 6 : 12; m = r + f > p.lo + 14 ? r + f - 12 : r + f; } else if (x === '8') m = r + 12;
            else if (x === 'a') { const nx = base((bars[bi + 1] || bars[0]).ch[0]); m = nx > r ? nx - 1 : nx + 1; while (!scale.includes(mod12(m))) m += nx > r ? -1 : 1; if (Math.abs(m - nx) > 2) m = r; }
            note(st, 'bass', u, +l, m, dyn); if (blown) flow(st, 0, { u, d: +l, m, v: dyn * 0.8, leg: 1 }); else strike(st, p.i, u, m, dyn * (x === 'R' ? 0.95 : 0.8), human, 0, p.i === 'bass' ? +l : 0); u += +l;   // 베이스는 다음 음이 나오면 손으로 줄을 막음
          }
        } else if (p.d) {
          const pats = [].concat(p.d), pat = pats.length > 1 ? pats[b.end || bi % 4 === 3 ? 1 : 0] : pats[0], g = 0.5, n = U / g, off = pat.length > n ? (bi % (pat.length / n)) * n : 0;
          for (let i = 0; i < n; i++) { const x = pat[off + i]; if (x && x !== '.') strike(st, p.i, u0 + i * g, p.m || 0, dyn * { X: 1, x: 0.72, o: 0.42 }[x], human * 0.7); }
        }
      });
    }
    if (D.swell) { const p = D.swPart = D.swPart || { pan: 0, role: 'fx' }; for (const s of secList) if ('BKMFH'.includes(s.s) || (s.s === 'A' && s.occ > 1)) { const t = start[s.from]; song.hits.push({ t: Math.max(0, t - 1.72), st: strip(p, 'swell', 0.2), inst: 'swell', m: 0, k: 0, rate: 1, v: 0.8 }); if (D.fight) song.hits.push({ t, st: strip(p, 'crash', 0.24), inst: 'crash', m: 0, k: s.occ % 3, rate: 1, v: 0.9 }); } }
    song.hits.sort((a, b) => a.t - b.t);
    // 악구로 자르기: 쉼표에서 끊고, 깔개는 네 마디마다 활을 바꿈
    for (const st in flows) {
      const V = flows[st], pad = V.length > 1, cuts = new Set([0]);
      if (pad || V[0][0].leg) for (let b = 4; b < bars.length; b += 4) cuts.add(b * U);
      const segs = []; const add = (u0, u1) => { const vs = V.map(v => v.filter(n => n.u >= u0 - 1e-6 && n.u < u1 - 1e-6)); if (vs.some(v => v.length)) segs.push(vs); };
      if (cuts.size > 1) { const c = [...cuts].sort((a, b) => a - b); c.forEach((u, i) => add(u, c[i + 1] ?? 1e9)); }
      else { let s0 = V[0][0].u; V[0].forEach((n, i) => { const nx = V[0][i + 1]; if (!nx || nx.u - n.u - n.d > 0.45) { add(s0, n.u + 0.01); if (nx) s0 = nx.u; } }); }
      segs.forEach((vs, i) => {
        const t0 = Math.min(...vs.filter(v => v.length).map(v => at(v[0].u))), lag = pad ? 0 : gauss() * human * 0.8, voices = vs.map(v => v.map(n => { const t = at(n.u), e = at(Math.min(n.u + n.d, bars.length * U)); return { t: +(t - t0 + 0.02).toFixed(4), d: +(e - t).toFixed(4), m: n.m, v: +(n.v * (1 + gauss() * 0.05)).toFixed(3) }; })), end = Math.max(...voices.flat().map(n => n.t + n.d));
        song.lines.push({ t: Math.max(0, t0 - 0.02 + lag), dur: end + 0.55, st: +st, inst: song.strips[st].inst, voices, key: `L:${key}:${st}:${i}` });
      });
    }
    song.lines.sort((a, b) => a.t - b.t);
    songs[key] = song; const ks = Object.keys(songs); if (ks.length > 8) delete songs[ks[0]];
    return song;
  }

  // ═════════════ 믹스 표 (tests/mix.js 측정으로 맞춘 값) ═════════════
  const TRACK_LV = { title: 1.09, rest: 1.853, ending: 0.965, forest: 1.68, fungus: 2.575, dusk: 1.622, stone: 1.244, grove: 1.868, sky: 1.519, fen: 1.422, royal: 1.13, mine: 1.167, crystal: 1.636, ember: 1.531, frost: 1.358, boss: 1.12, warden: 1.571, owl: 1.592, keeper: 1.38, crab: 1.271, hart: 1.214, echo: 1.943, kiln: 1.552, moon: 2.176, memory: 2.011, rush: 1.369, kilnBoss: 1.338, moonBoss: 1.452 };
  const SFX_LV = { thrust: 0.8, step: 0.194, tick: 0.285, healCharge: 0.282, shard: 0.356, map: 0.264, select: 0.536, deny: 0.543, spit: 0.582, crumble: 0.514, jump: 0.749, walljump: 0.771, djump: 0.727, land: 0.717, pogo: 0.888, swing: 0.741, dash: 0.794, pop: 0.9, clink: 0.802, rock: 0.673, heal: 0.621, flame: 0.906, ice: 0.58, star: 0.483, feather: 0.597, swoop: 0.693, chirp: 0.404, gust: 0.341, hit: 1.2, crunch: 1.239, ready: 0.691, splash: 0.801, croak: 1.287, gather: 0.901, release: 1.231, toll: 1.39, hurt: 1.603, boom: 1.422, breakwall: 1.445, gate: 1.23, roar: 1.414, die: 1.411, item: 0.981, ability: 1.208, rest: 0.834, wake: 0.803, quest: 0.988, memory: 0.794, travel: 0.738, achieve: 0.98, secret: 0.854, talk1: 0.492, talk2: 0.51, talk3: 0.388, talk4: 0.441, talk5: 0.517, talk6: 0.478, hum: 0.816, talk7: 0.499, startle: 0.667, tumble: 0.786, bellows: 1.01, bucket: 0.661, jar: 0.538, jarroll: 0.719, potbreak: 0.952, latch: 1.102, freeze: 0.688, thaw: 0.711, inhale: 0.709, fireblow: 1.054, mothcall: 0.512, petrify: 0.751, hook: 0.791 };
  const AMB_LV = { forest: 0.121, grove: 0.123, dusk: 0.139, fungus: 0.129, stone: 0.164, royal: 0.138, sky: 0.135, mine: 0.133, crystal: 0.132, fen: 0.129, ember: 0.145, frost: 0.147, echo: 0.144, kiln: 0.139, kilnIn: 0.123, rime: 0.161, moon: 0.133, nest: 0.134, memory: 0.14 };
  // 음악 덕킹: [몇 dB 낮출지, 유지 시간(초)]
  const PUMP = { hurt: [5, 0.35], boom: [4, 0.4], breakwall: [4, 0.5], roar: [6, 0.9], gate: [3, 0.3], toll: [4, 0.6], item: [8, 1.1], ability: [9, 1.6], rest: [5, 0.8], quest: [8, 1.4], memory: [9, 2.6], achieve: [7, 1.2], secret: [8, 1.6], travel: [6, 1.2], hum: [2, 0.4], potbreak: [2, 0.2], fireblow: [3, 0.6], latch: [3, 0.3] };
  // 악기마다 잔향으로 보내는 양
  const WET = { cap: 0.25, bronze: 0.4, char: 0.28, icedrum: 0.4, harp: 0.4, dulcimer: 0.35, zither: 0.32, jaw: 0.2, log: 0.4, waterdrum: 0.3, musicbox: 0.45, bowl: 0.55, clar: 0.4, shawm: 0.42, flag: 0.6, drone: 0.25, whistle: 0.5, panpipe: 0.42, organ: 0.5, rubglass: 0.6, lute: 0.3, bass: 0.08, pizz: 0.3, kalimba: 0.4, marimba: 0.35, celesta: 0.55, glass: 0.7, tongue: 0.45, bell: 0.7, spic: 0.28, stab: 0.4, frame: 0.18, rim: 0.3, taiko: 0.22, tom: 0.22, shaker: 0.15, wood: 0.45, anvil: 0.6, jingle: 0.4, pot: 0.3, puff: 0.25, sigh: 0.6, swell: 0.3, crash: 0.3, strings: 0.45, violin: 0.42, cello: 0.34, horn: 0.5, duduk: 0.45, reed: 0.4, choir: 0.6, pipe: 0.48, ocarina: 0.5 };
  // 세게 칠수록 밝아지는 정도의 기준 높이 (없으면 거르지 않음)
  const TONE = { harp: 9500, lute: 10500, bass: 3400, pizz: 7000, kalimba: 11000, marimba: 7500, celesta: 13000, glass: 13000, tongue: 7000, spic: 8500, stab: 5000, dulcimer: 11000, zither: 9500, musicbox: 13000, bowl: 9000, log: 7000 };

  // ───────────── 지역 → 곡·환경음·바닥 ─────────────
  const ROOM_TRACK = {
    start: 'forest', hall: 'forest', cave: 'fungus', shrine: 'fungus', chasm: 'dusk', belfry: 'dusk', sky1: 'sky', sky2: 'sky', sky3: 'sky', sky4: 'sky', shaft: 'stone', grotto: 'grove',
    sanctum: 'royal', throne: 'royal', mine1: 'mine', mine2: 'mine', mine3: 'crystal', mine4: 'mine', vault: 'forest',
  };
  const STAGE_TRACK = { 1: 'forest', 2: 'ember', 3: 'frost' }, STAGE_FIGHT = { 1: 'boss', 2: 'crab', 3: 'hart' }, BOSS_OF = { B: 'boss', M: 'warden', N: 'owl', P: 'keeper', c: 'crab', h: 'hart' };
  const FLOOR_OF = { forest: 'grass', grove: 'grass', dusk: 'leaf', fungus: 'soft', stone: 'stone', royal: 'soft', sky: 'grass', mine: 'stone', crystal: 'crystal', fen: 'wet', ember: 'ash', frost: 'snow', echo: 'soft', kiln: 'clay', kilnIn: 'ash', rime: 'crystal', moon: 'crystal', nest: 'leaf', memory: 'stone' };
  const THEME_TRACK = { kilnIn: 'kiln', rime: 'frost', nest: 'crystal' };   // 곡 이름과 다른 테마
  // 환경음에 가끔 섞이는 소리: [이름, 평균 간격(초), 크기]
  const AMB = {
    forest: [['bird1', 7, 0.5], ['bird2', 11, 0.6], ['rustle', 9, 0.5], ['creak', 26, 0.35]], grove: [['bird2', 8, 0.6], ['drip', 3, 0.4], ['chime', 15, 0.4], ['rustle', 12, 0.5]], dusk: [['cricket', 6, 0.35], ['hoot', 18, 0.6], ['rustle', 10, 0.6]],
    fungus: [['drip', 2.2, 0.6], ['gurgle', 9, 0.6], ['flit', 14, 0.35], ['creak', 22, 0.4]], stone: [['drip', 3.5, 0.6], ['rumble', 20, 0.9], ['creak', 17, 0.35]], royal: [['creak', 14, 0.45], ['drip', 8, 0.4], ['rumble', 24, 0.9], ['chime', 21, 0.35]],
    sky: [['bird1', 12, 0.4], ['rustle', 6, 0.7], ['chime', 14, 0.35]], mine: [['drip', 3, 0.6], ['pick', 19, 0.4], ['rumble', 22, 1], ['creak', 15, 0.4]], crystal: [['drip', 2.4, 0.5], ['chime', 7, 0.45], ['icecrack', 22, 0.4]],
    fen: [['frog', 3.2, 0.55], ['cricket', 4.5, 0.35], ['drip', 5, 0.4], ['flit', 10, 0.35], ['gurgle', 7, 0.5]], ember: [['crackle', 1.6, 0.5], ['rumble', 14, 1]], frost: [['chime', 9, 0.4], ['icecrack', 11, 0.5]],
    echo: [['answer', 8, 0.55], ['drip', 3.4, 0.5], ['heart', 16, 0.8], ['gurgle', 15, 0.4]], kiln: [['potclink', 8, 0.45], ['puff', 13, 0.45], ['crackle', 5, 0.35], ['cricket', 12, 0.25]], kilnIn: [['crackle', 1.8, 0.5], ['puff', 10, 0.5], ['rumble', 16, 0.9], ['potclink', 18, 0.35]],
    rime: [['icecrack', 7, 0.5], ['drip', 6, 0.4], ['creak', 20, 0.35], ['chime', 16, 0.3]], moon: [['starfall', 8, 0.5], ['chime', 10, 0.35], ['whisper', 24, 0.3]], nest: [['rustle', 8, 0.5], ['starfall', 14, 0.4], ['hoot', 24, 0.4]], memory: [['whisper', 11, 0.4], ['chime', 13, 0.35], ['heart', 20, 0.6]],
  };
  const roomOf = id => (window.WORLD && window.WORLD.rooms[id]) || null;
  const stageOf = id => { const r = roomOf(id); return (r && r.stage) || (/^ember/.test(id) ? 2 : /^frost/.test(id) ? 3 : 1); };
  const knownTrack = id => { const r = roomOf(id) || {}; for (const x of [r.music, r.track, r.theme, THEME_TRACK[r.theme], ROOM_TRACK[id], String(id).replace(/\d+$/, '')]) if (x && SCORE[x] && !SCORE[x].fight) return x; return null; };
  // 처음 보는 방: 이어진 방의 곡 → 스테이지의 대표 곡 순서로 자연스럽게
  function trackOf(id) {
    const own = knownTrack(id); if (own) return own;
    const seen = new Set([id]); let edge = [id];
    for (let k = 0; k < 3; k++) { const next = []; for (const a of edge) for (const l of Object.values((roomOf(a) || {}).links || {})) { const to = l && l.to; if (!to || seen.has(to)) continue; seen.add(to); if (stageOf(to) !== stageOf(id)) continue; const t = knownTrack(to); if (t) return t; next.push(to); } edge = next; }
    return STAGE_TRACK[stageOf(id)] || 'frost';
  }

  // ───────────── 소리 창고: 워커가 계산해 둔 소리를 이름으로 꺼냄 ─────────────
  const L = LAB(), INFO = L.info, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // 이름 → 계산: 'H:harp:62:0' 악기 한 음 · 'F:hit:2' 효과음 · 'B:forest' 환경음 바탕 · 'S:cave:48000' 잔향
  function make(lab, key, args) {
    const [k, a, b, c] = key.split(':');
    return k === 'H' ? lab.hit(a, +b, +c) : k === 'F' ? lab.fx(a, +b) : k === 'B' ? lab.bed(a) : k === 'S' ? lab.space(a, +b) : lab.line(args.inst, args.voices, args.dur, args.seed);
  }
  const seedOf = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
  const lineArgs = l => ({ inst: l.inst, voices: l.voices, dur: l.dur, seed: seedOf(l.key) });
  function toBuffer(r) { const b = new AudioBuffer({ length: r.ch[0].length, numberOfChannels: r.ch.length, sampleRate: r.sr }); r.ch.forEach((c, i) => b.copyToChannel(c, i)); return b; }
  const CAP = navigator.maxTouchPoints > 1 ? 48e6 : 72e6, store = new Map(); let bytes = 0, worker = null, tried = false, busy = null, queue = [], slow = 0;
  function put(key, r) {
    let b; try { b = toBuffer(r); } catch (e) { return null; }
    b.used = performance.now(); store.set(key, b); bytes += b.length * b.numberOfChannels * 4;
    if (bytes > CAP) for (const [k, x] of [...store].filter(([k]) => k[0] !== 'F' && k !== key).sort((p, q) => p[1].used - q[1].used)) { store.delete(k); bytes -= x.length * x.numberOfChannels * 4; if (bytes < CAP * 0.75) break; }
    return b;
  }
  function openWorker() {
    tried = true;
    try {
      const src = `const L=(${LAB})(),make=${make};onmessage=e=>{const{key,args}=e.data;let r;try{r=make(L,key,args)}catch(x){postMessage({key});return}postMessage({key,sr:r.sr,ch:r.ch},r.ch.map(c=>c.buffer))}`;
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = e => { const j = busy; busy = null; if (e.data.ch && !store.has(e.data.key)) put(e.data.key, e.data); if (j) j.done = true; pumpQueue(); };
      worker.onerror = () => { worker = null; if (busy) queue.unshift(busy); busy = null; pumpQueue(); };
    } catch (e) { worker = null; }
  }
  function pumpQueue() {
    if (busy || !queue.length) return;
    if (!tried) openWorker();
    let bi = 0; for (let i = 1; i < queue.length; i++) if (queue[i].p < queue[bi].p) bi = i;
    busy = queue.splice(bi, 1)[0]; asked.delete(busy.key);
    if (worker) worker.postMessage({ key: busy.key, args: busy.args });
    else { clearTimeout(slow); slow = setTimeout(slowStep, 18); }
  }
  // 워커를 못 쓰는 곳: 본문에서 한 번에 하나씩, 여러 성부는 성부마다 나눠서 만듦
  function slowStep() {
    const j = busy; if (!j) return;
    try {
      if (!L.lite) { L.lite = true; L.simple(); }
      const a = j.args;
      if (a && a.voices && a.voices.length > 1) {
        const k = j.part = (j.part ?? -1) + 1, r = L.line(a.inst, [a.voices[k]], a.dur, a.seed + k);
        if (!j.acc) j.acc = r; else r.ch.forEach((c, i) => { const o = j.acc.ch[i]; for (let n = 0; n < o.length; n++) o[n] += c[n]; });
        if (k + 1 < a.voices.length) { slow = setTimeout(slowStep, 24); return; }
        put(j.key, j.acc);
      } else if (!store.has(j.key)) put(j.key, make(L, j.key, a));
    } catch (e) { /* 다음 소리로 */ }
    busy = null; pumpQueue();
  }
  const asked = new Map();
  // 있으면 돌려주고, 없으면 만들어 달라고 줄을 세움 (p가 작을수록 먼저)
  function need(key, p = 5, args) {
    const b = store.get(key); if (b) { b.used = performance.now(); return b; }
    if (busy && busy.key === key) return null;
    const q = asked.get(key); if (q) { if (p < q.p) q.p = p; return null; }
    const j = { key, p, args }; asked.set(key, j); queue.push(j); pumpQueue(); return null;
  }

  // ───────────── 출력 그래프 ─────────────
  // 음악 · 효과음 · 환경음이 저마다 마른 길과 젖은 길(잔향)을 가짐 → master → 부드러운 압축 → 마지막 한계막이
  let AC = null, G = null;
  const VOL_KEY = 'sporewood-volume-v1', vol = { music: 0.55, sfx: 0.8, amb: 0.7, master: 1, mono: false };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(VOL_KEY) || '{}')); } catch (e) { /* 기본값 */ }
  if (!(vol.master >= 0 && vol.master <= 1)) vol.master = 1;
  function buildGraph(ctx, useComp = true) {
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, g = { ctx };
    g.master = gain(0.9); g.last = gain(vol.master, ctx.destination); g.last.channelCountMode = 'explicit'; g.last.channelCount = vol.mono ? 1 : 2;   // 맨 끝: 전체 음량, 모노면 한 줄로 합침
    if (useComp) {
      const c = ctx.createDynamicsCompressor(); c.threshold.value = -17; c.knee.value = 14; c.ratio.value = 2.2; c.attack.value = 0.012; c.release.value = 0.24;
      const m = ctx.createDynamicsCompressor(); m.threshold.value = -5; m.knee.value = 2; m.ratio.value = 20; m.attack.value = 0.001; m.release.value = 0.09;
      const trim = gain(0.76); g.master.connect(c).connect(trim).connect(m).connect(gain(0.8, g.last)); g.comp = c;
    } else g.master.connect(g.last);
    g.revIn = gain(1); g.music = [gain(vol.music, g.master), gain(vol.music, g.revIn)]; g.musicIn = [gain(1, g.music[0]), gain(1, g.music[1])];
    g.sfx = [gain(vol.sfx, g.master), gain(vol.sfx, g.revIn)]; g.amb = [gain(vol.amb, g.master), gain(vol.amb, g.revIn)];
    g.rev = null; return g;
  }
  function setSpace(E, name, buf, now) {
    const { ctx, g } = E; if (g.rev && g.rev.name === name) return;
    const c = ctx.createConvolver(); c.buffer = buf; const o = ctx.createGain(); o.gain.setValueAtTime(g.rev && now != null ? 0.0001 : 0.85, now || 0); if (g.rev && now != null) o.gain.setTargetAtTime(0.85, now, 0.4); g.revIn.connect(c); c.connect(o).connect(g.master);
    const old = g.rev; g.rev = { name, c, o };
    if (old) { old.o.gain.setTargetAtTime(0.0001, now || 0, 0.4); setTimeout(() => { try { g.revIn.disconnect(old.c); old.o.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 2600); }
  }
  // 소리 하나 재생: E = {ctx, g}
  function shoot(E, buf, t, o, dest) {
    const { ctx } = E, s = ctx.createBufferSource(); s.buffer = buf; if (o.rate && o.rate !== 1) s.playbackRate.value = o.rate;
    let n = s; if (o.tone) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.min(16000, o.tone); n = n.connect(f); }
    const g = ctx.createGain(); g.gain.value = o.gain; n = n.connect(g);
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = clampN(o.pan, -1, 1); n = n.connect(p); }
    n.connect(dest[0]); if (o.wet && dest[1]) { const w = ctx.createGain(); w.gain.value = o.wet; n.connect(w).connect(dest[1]); }
    s.start(t, o.from || 0); return { s, g };
  }

  // ───────────── 음악 재생기 (게임과 측정이 같은 코드를 씀) ─────────────
  // 반주는 양쪽으로 넉넉히, 가락·베이스·큰북은 가운데
  const seatOf = z => z.role === 'mel' || z.role === 'bass' || z.role === 'pad' ? z.pan : clampN(z.pan * 1.9, -0.88, 0.88);
  const AIRY = { shaker: 2.2, rim: 1.7, jingle: 2, anvil: 1.3, wood: 1.3 };   // 높은 두드림은 조금 크게 (북에 묻히지 않게)
  const LAYER_ON = 0.02, LAYER = { base: 1, battle: 2.4, rage: 0.6, sun: 1, shade: 1.25 };
  class Player {
    constructor(E, id, o = {}) {
      this.E = E; this.id = id; this.pass = o.pass || 0; this.song = compile(id, this.pass); this.get = o.get; this.rate = 1; this.lv = { base: 1, battle: 0, rage: 0, sun: o.shade ? 0 : 1, shade: o.shade ? 1 : 0 }; this.calm = 1; this.near = 0; this.solo = o.solo; this.s0 = o.from || 0; this.t0 = null; this.born = o.born || 0; this.pend = []; this.live = new Set(); this.nodes = 0;
      const { ctx, g } = E; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.3; this.lp.frequency.value = 19000;
      this.out = [ctx.createGain(), ctx.createGain()]; const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 2600; air.gain.value = 4; this.lp.connect(air).connect(this.out[0]); this.out.forEach((x, i) => { x.gain.value = o.fade ? 0.0001 : TRACK_LV[id] ?? 1; x.connect(g.musicIn[i]); }); this.strips = new Map(); this.seek(this.s0);
    }
    seek(s) { this.hi = this.song.hits.findIndex(h => h.t >= s - 0.01); if (this.hi < 0) this.hi = this.song.hits.length; this.li = 0; while (this.li < this.song.lines.length && this.song.lines[this.li].t < s - 0.05) this.li++; }
    level(z) { const r = this.near; return z.v * LAYER[z.L] * this.lv[z.L] * (this.calm < 1 && z.role !== 'pad' ? this.calm : 1) * (z.role === 'drum' ? (1 - 0.8 * r) * (z.L === 'battle' ? 1 : this.song.fight ? 1.65 : 1.6) * (AIRY[z.inst] || 1) : z.role === 'bass' ? 1 - 0.45 * r : z.role === 'mel' ? 1 - 0.3 * r : 1); }
    strip(i) {
      const z = this.song.strips[i]; let st = this.strips.get(z.k); if (st) return st;
      const { ctx } = this.E, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); g.gain.value = this.level(z); p.pan.value = seatOf(z); w.gain.value = WET[z.inst] ?? 0.4; g.connect(p); p.connect(this.lp); p.connect(w); w.connect(this.out[1]);
      st = { g, z }; this.strips.set(z.k, st); return st;
    }
    relevel(t, tau) { for (const { g, z } of this.strips.values()) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(this.level(z), t, tau); } }
    on(L) { return this.lv[L] > LAYER_ON || L === 'sun' || L === 'shade'; }   // 빛과 그림자는 늘 함께 흐르게 두고 크기만 바꿈 (뒤집는 순간 바로 들리게)
    when(s) { return this.t0 + (s - this.s0) / this.rate; }
    pos(t) { return this.t0 == null ? this.s0 : this.s0 + (t - this.t0) * this.rate; }
    setRate(r, t) { this.s0 = this.pos(t); this.t0 = t; this.rate = r; for (const s of this.live) s.playbackRate.setValueAtTime(r, t); }
    // 앞으로 쓸 소리 미리 부탁
    ask(from, to, p) {
      const q = this.song; let ok = true;
      for (let i = this.hi; i < q.hits.length && q.hits[i].t < to; i++) { const h = q.hits[i]; if (h.t >= from && this.on(q.strips[h.st].L) && !this.get(`H:${h.inst}:${h.m}:${h.k}`, p)) ok = false; }
      for (let i = this.li; i < q.lines.length && q.lines[i].t < to; i++) { const l = q.lines[i]; if (this.on(q.strips[l.st].L) && !this.get(l.key, p, lineArgs(l))) ok = false; }
      return ok;
    }
    // now ~ until(실제 시각) 사이의 음을 예약
    run(now, until) {
      if (this.t0 == null) return;
      const T = this.pos(until);
      for (;;) {
        const q = this.song;
        while (this.hi < q.hits.length && q.hits[this.hi].t <= T) this.hit(q.hits[this.hi++], now);
        while (this.li < q.lines.length && q.lines[this.li].t <= T) { const l = q.lines[this.li++]; if (this.on(q.strips[l.st].L)) this.pend.push({ l, song: q, at: this.when(l.t) }); }
        this.pend = this.pend.filter(x => !this.play(x, now));
        if (T < q.dur) break;
        this.t0 = this.when(q.dur); this.s0 = 0; this.pass++; this.song = compile(this.id, this.pass); this.hi = this.li = 0;
        if (this.pos(until) < 0) break;
      }
    }
    hit(h, now) {
      const z = this.song.strips[h.st], t = this.when(h.t); if (t < now - 0.03 || !this.on(z.L) || (this.solo && this.solo !== z.role && this.solo !== z.inst && this.solo !== z.L)) return;
      const b = this.get(`H:${h.inst}:${h.m}:${h.k}`, 1) || (h.m && (this.get(`H:${h.inst}:${h.m - 2}:0`, 9, 0, 1) || this.get(`H:${h.inst}:${h.m + 2}:0`, 9, 0, 1))); if (!b) return;
      const v = h.v * this.vel(z.L), tone = TONE[h.inst], at = Math.max(now, t); this.nodes++;
      const n = shoot(this.E, b, Math.max(now, t), { rate: h.rate * this.rate, gain: Math.pow(v, 1.35), tone: tone && tone * Math.pow(2, (v - 0.62) * 2.6) * Math.pow(2, Math.max(0, h.m - 60) / 18) }, [this.strip(h.st).g]);
      if (h.d) { const e = at + h.d / this.rate + 0.03; n.g.gain.setTargetAtTime(0, e, 0.045); n.s.stop(e + 0.3); }
    }
    vel(L) { return L === 'base' && this.near ? 1 - 0.18 * this.near : 1; }
    play(x, now) {
      const { l, song } = x, z = song.strips[l.st]; if (this.solo && this.solo !== z.role && this.solo !== z.inst && this.solo !== z.L) return true;
      const late = (now - x.at) * this.rate; if (late > l.dur - 0.4) return true;
      const b = this.get(l.key, 0, lineArgs(l)); if (!b) return false;
      const t = Math.max(now, x.at), from = Math.max(0, late), keep = this.song; this.song = song; const st = this.strip(l.st); this.song = keep; this.nodes++;
      const n = shoot(this.E, b, t, { rate: this.rate, gain: 1, from }, [st.g]); if (from > 0.03) { n.g.gain.setValueAtTime(0.0001, t); n.g.gain.linearRampToValueAtTime(1, t + 0.12); }
      this.live.add(n.s); n.s.onended = () => { this.live.delete(n.s); n.g.disconnect(); if (this.drop) this.drop(l.key); }; return true;
    }
    stop(t, tau) { this.fading = true; this.out.forEach(x => { x.gain.cancelScheduledValues(t); x.gain.setTargetAtTime(0.0001, t, tau); }); setTimeout(() => { for (const s of this.live) try { s.stop(); } catch (e) { /* 이미 멈춤 */ } this.out.forEach(x => x.disconnect()); this.strips.clear(); }, tau * 7000 + 600); }
  }

  // ───────────── 게임에서의 재생 ─────────────
  let cur = null, wanted = null, under = null, sitT = 0, ducked = false, side = 0, rushOn = false; const memo = {}, mood = { battle: 0, rest: 0, sit: false, hot: -9 };
  const liveGet = (key, p, args, peek) => peek ? store.get(key) || null : need(key, p, args);
  const E = () => ({ ctx: AC, g: G }), RUSH_SEC = { warden: 'W', owl: 'O', keeper: 'K', boss: 'M', crab: 'F', hart: 'H' };
  function startTrack(id, keep) {
    if (!keep) under = null;
    if (id && !SCORE[id]) id = STAGE_FIGHT[stageOf(here || '')] || 'boss';
    let from = null; if (id === 'title' || id === 'ending') rushOn = false;
    if (rushOn) {   // 잇달아 겨루는 동안: 싸움 사이에는 북을 줄여 이어 가고, 새 보스를 만나면 그 보스의 단락부터
      if (id ? !SCORE[id].fight : !cur || cur.id === 'rush') { if (AC && cur && cur.id === 'rush') { cur.calm = 0.35; cur.relevel(AC.currentTime, 0.4); } return; }
      if (id) { const s = compile('rush', 0), q = s.secs.find(x => x.s === RUSH_SEC[id]); from = q ? s.start[q.from] : 0; id = 'rush'; }
    }
    if (!AC) { wanted = id; return; }
    if (cur && cur.id === id && from == null) return;
    const t = AC.currentTime;
    if (cur) { if (!SCORE[cur.id].fight && cur.t0 != null) { const s = cur.pos(t), sec = cur.song.secs.filter(x => cur.song.start[x.from] <= s).pop(); memo[cur.id] = { pass: cur.pass, from: sec ? cur.song.start[sec.from] : 0, t }; } cur.stop(t, id && SCORE[id].fight ? 0.22 : 0.5); }
    cur = null; if (!id) return;
    const m = memo[id], back = m && id !== 'title' && id !== 'ending' && id !== 'rest' && t - m.t < 240 ? m : {};
    cur = new Player(E(), id, { fade: true, get: liveGet, pass: back.pass, from: from ?? back.from, born: t, shade: side }); cur.drop = k => { const b = store.get(k); if (b) { store.delete(k); bytes -= b.length * b.numberOfChannels * 4; } }; cur.near = mood.rest;
    cur.asked = 0; cur.space = SCORE[id].sp; tickMusic();
  }
  function tickMusic() {
    const c = cur, t = AC.currentTime; if (!c) return;
    if (c.space) { const b = need(`S:${c.space}:${AC.sampleRate}`, 0); if (b) { setSpace(E(), c.space, b, t); c.space = null; } }
    if (c.t0 == null) {   // 첫머리에 쓸 소리가 다 되면 시작 (오래 걸리면 되는 것부터)
      const ok = c.ask(c.s0, c.s0 + 3.2, 0) && !c.space; if (!ok && t - c.born < 1.6) return;
      c.t0 = t + 0.05; const lv = TRACK_LV[c.id] ?? 1; c.out.forEach(x => { x.gain.cancelScheduledValues(t); x.gain.setValueAtTime(0.0001, t); x.gain.setTargetAtTime(lv, t + 0.03, SCORE[c.id].fight || c.id === 'title' ? 0.05 : 0.45); });
    }
    const s = c.pos(t); if (s - c.asked > 1.5 || !c.asked) { c.asked = s || 0.001; c.ask(s, s + 7, 3); }
    if (c.warm == null) { c.warm = 0; }
    if (c.warm < c.song.hits.length) { for (let k = 0; k < 160 && c.warm < c.song.hits.length; k++, c.warm++) { const h = c.song.hits[c.warm]; need(`H:${h.inst}:${h.m}:${h.k}`, c.song.strips[h.st].L === 'base' ? 6 : 7); } }   // 싸움 층까지 미리
    if (s > c.song.dur - 7 && c.pre !== c.pass) { c.pre = c.pass; const n = compile(c.id, c.pass + 1); for (const l of n.lines) if (l.t < 5 && c.on(n.strips[l.st].L)) need(l.key, 3, lineArgs(l)); for (const h of n.hits) if (h.t < 12) need(`H:${h.inst}:${h.m}:${h.k}`, 4); }
    c.run(t, t + (document.hidden ? 1.5 : 0.17));
  }
  function schedule() {
    if (!AC || AC.state !== 'running') return;
    const t = AC.currentTime;
    if (under !== null && !mood.sit && cur && cur.id === 'rest') { const u = under; startTrack(u); }
    else if (mood.sit && under === null && cur && !SCORE[cur.id].fight && cur.id !== 'title' && t - sitT > 0.7) { const u = cur.id; under = u; startTrack('rest', true); }
    if (cur) { const want = mood.battle && !mood.sit ? 1 : t - mood.hot < 3.2 ? 1 : 0; if (cur.lv.battle !== want && !SCORE[cur.id].fight) { cur.lv.battle = want; cur.relevel(t, want ? 0.3 : 1.1); cur.fadeB = t; } }
    tickMusic(); tickAmb(t);
  }
  // 게임이 알려 주는 상황: battle 적이 덤비는 중 · rest 휴식처까지의 가까움(0~1) · sit 앉아 있음
  function setMood(m) {
    if (!AC) return; const t = AC.currentTime;
    if (m.battle) mood.hot = t; mood.battle = !!m.battle;
    if (m.sit !== mood.sit) { mood.sit = !!m.sit; sitT = t; }
    const r = clampN(m.rest || 0, 0, 1); if (cur && Math.abs(r - cur.near) > 0.08 || (r === 0 && cur && cur.near)) { cur.near = r; cur.relevel(t, 0.5); cur.lp.frequency.setTargetAtTime(19000 * Math.pow(0.16, r), t, 0.5); } mood.rest = r;
  }

  // ───────────── 효과음 ─────────────
  let here = null, theme = 'forest', roomBoss = '_', lastV = {}, lastT = {};
  const keyOf = name => name === 'step' || name === 'land' ? `${name}.${FLOOR_OF[theme] || 'grass'}` : name === 'roar' ? `roar.${roomBoss}` : name;
  let swish = null;
  function fire(E2, name, t, pan, k, get) {
    const base = name.split('.')[0], full = name.includes('.') ? name : keyOf(name), info = INFO.fx[base], n = info[0]; let v = Math.random() * n | 0; if (v === lastV[full] && n > 1) v = (v + 1) % n;
    let b = get(`F:${full}:${v}`, 2); if (!b) for (let i = 0; i < n && !b; i++) if (store.has(`F:${full}:${i}`)) { v = i; b = store.get(`F:${full}:${i}`); }
    if (!b) { b = put(`F:${full}:${v}`, L.fx(full, v)); if (!b) return; } lastV[full] = v;
    const f = k == null ? 1 : 0.3 + 0.7 * clampN(k, 0, 1.2), tune = /^(item|ability|rest|quest|achieve|secret|memory|heal|ready|select|wake|toll|die|release)$/.test(base);
    const wob = tune ? 0 : (Math.random() + Math.random() - 1) * (base === 'step' ? 1.6 : 0.8);
    // 칼이 닿는 순간 휘두르는 바람을 비켜 세워 맞은 소리가 또렷하게
    if ((base === 'hit' || base === 'crunch' || base === 'clink') && swish && swish.ctx === E2.ctx && t - swish.t < 0.2) { swish.g.gain.setTargetAtTime(swish.v * 0.3, t, 0.012); swish = null; }
    const n1 = shoot(E2, b, t, { rate: Math.pow(2, wob / 12) * (k != null && k < 0.7 && !tune ? 1.06 : 1), gain: (SFX_LV[base] ?? 1) * f * (tune ? 1 : 0.9 + Math.random() * 0.2), pan, wet: info[1], tone: f < 0.75 && !tune ? 2600 + 9000 * f : 0 }, E2.g.sfx);
    if (base === 'swing' || base === 'thrust') swish = { ctx: E2.ctx, g: n1.g, v: n1.g.gain.value, t };
    if (PUMP[base]) pump(E2, t, ...PUMP[base]);
  }
  function sfx(name, pan = 0, k) {
    if (!AC || vol.sfx <= 0 || typeof name !== 'string' || !own(INFO.fx, name.split('.')[0]) || name[1] === '.') return;
    const t = AC.currentTime; if (t - (lastT[name] ?? -1) < 0.022) return; lastT[name] = t;   // 같은 순간에 겹친 같은 소리는 한 번만
    try { fire(E(), name, t, pan, k, need); } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
  }
  // 큰 소리가 날 때 음악을 잠깐 낮춰 소리가 묻히지 않게
  function pump(E2, t, db, hold) {
    if (ducked && E2.ctx === AC) return;
    const low = Math.pow(10, -db / 20); for (const { gain: g } of E2.g.musicIn) { g.cancelScheduledValues(t); if (E2.ctx === AC) g.setValueAtTime(g.value, t); g.setTargetAtTime(low, t, 0.02); g.setTargetAtTime(1, t + hold, hold * 0.6); }
  }

  // ───────────── 환경음 ─────────────
  let amb = null, ambWant = null;
  function setAmbience(id) { ambWant = own(AMB, id) ? id : null; if (AC) tickAmb(AC.currentTime); }
  function bedOn(E2, id, buf, t, rise) {
    const { ctx, g } = E2, s = ctx.createBufferSource(), a = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), lv = (AMB_LV[id] ?? 1);
    s.buffer = buf; s.loop = true; a.gain.setValueAtTime(rise ? 0.0001 : lv, t); if (rise) a.gain.setTargetAtTime(lv, t, 0.8); l.frequency.value = 0.043; lg.gain.value = lv * 0.22; l.connect(lg).connect(a.gain); s.connect(a).connect(g.amb[0]); s.start(t, Math.random() * 8); l.start(t); return { s, a, l };
  }
  const airGap = m => m * (0.45 + Math.random() * 1.1);
  function air(E2, id, x, t, get) { const v = Math.random() * 5 | 0, b = get(`F:a.${x[0]}:${v}`, 6); if (b) shoot(E2, b, t, { rate: 0.94 + Math.random() * 0.12, gain: x[2] * (AMB_LV[id] ?? 1) * (0.5 + Math.random() * 0.7) * 1.6, pan: Math.random() * 1.7 - 0.85, wet: 0.5 + Math.random() * 0.4, tone: 3500 + Math.random() * 8000 }, E2.g.amb); }
  function tickAmb(t) {
    if (ambWant !== (amb && amb.id)) {
      const buf = ambWant && need(`B:${ambWant}`, 4); if (ambWant && !buf) { if (!amb || amb.off) return; }
      if (amb && !amb.off) { const o = amb; o.off = true; o.n.a.gain.cancelScheduledValues(t); o.n.a.gain.setTargetAtTime(0.0001, t, 0.5); setTimeout(() => { try { o.n.s.stop(); o.n.l.stop(); o.n.a.disconnect(); } catch (e) { /* 이미 멈춤 */ } }, 3600); if (!ambWant) amb = null; }
      if (ambWant && buf) amb = { id: ambWant, n: bedOn(E(), ambWant, buf, t, true), next: AMB[ambWant].map(x => t + airGap(x[1]) * 0.6) };
    }
    if (amb && !amb.off) AMB[amb.id].forEach((x, i) => { if (t >= amb.next[i]) { amb.next[i] = t + airGap(x[1]); if (vol.amb > 0) air(E(), amb.id, x, t + 0.02, need); } });
  }

  // ───────────── 준비 순서 ─────────────
  // 자주 쓰는 효과음부터 조금씩. 화면이 처음 열리면 타이틀 첫머리와 메뉴 소리만 미리 만들어 둠
  const FIRST = ['tick', 'select', 'swing', 'thrust', 'jump', 'step', 'land', 'hit', 'clink', 'hurt', 'dash', 'shard', 'crunch', 'djump', 'walljump', 'pogo', 'rest'];
  const wantFx = (names, p) => names.forEach((n, i) => { const full = keyOf(n); for (let v = 0; v < INFO.fx[n][0]; v++) need(`F:${full}:${v}`, p + i * 0.01 + v * 0.4); });
  function prepare() { const s = compile('title', 0); for (const h of s.hits) if (h.t < 6) need(`H:${h.inst}:${h.m}:${h.k}`, 1); for (const l of s.lines) if (l.t < 6) need(l.key, 2, lineArgs(l)); wantFx(['tick', 'select'], 1.5); }
  function preloadFight(id) { if (!SCORE[id]) return; const s = compile(id, 0); for (const l of s.lines) if (l.t < 4 && s.strips[l.st].L === 'base') need(l.key, 8, lineArgs(l)); const seen = new Set(); for (const h of s.hits) { const k = `H:${h.inst}:${h.m}:${h.k}`; if (!seen.has(k)) { seen.add(k); need(k, h.t < 8 ? 8 : 9); } } if (AC) need(`S:${SCORE[id].sp}:${AC.sampleRate}`, 8); }
  function init() {
    if (AC) { if (AC.state !== 'running' && AC.state !== 'closed') AC.resume().catch(() => {}); return; }
    let ctx; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    AC = ctx; G = buildGraph(ctx); setInterval(schedule, 25);
    wantFx(FIRST, 2.5); setTimeout(() => wantFx(Object.keys(INFO.fx).filter(n => !FIRST.includes(n) && n[1] !== '.' && !/^talk/.test(n)), 9.5), 1500);
    if (wanted) startTrack(wanted); if (ambWant) tickAmb(ctx.currentTime);
  }
  if (document.readyState === 'complete') setTimeout(prepare, 120); else addEventListener('load', () => setTimeout(prepare, 120));
  const keepVol = () => { try { localStorage.setItem(VOL_KEY, JSON.stringify(vol)); } catch (e) { /* 무시 */ } };
  // 전체 음량(0~1)과 모노. 값을 주지 않으면 지금 값만 돌려줌
  function master(v) { if (v != null && Number.isFinite(+v)) { vol.master = clampN(+v, 0, 1); keepVol(); if (AC) G.last.gain.setTargetAtTime(vol.master, AC.currentTime, 0.05); } return vol.master; }
  function mono(on) { if (on != null) { vol.mono = !!on; keepVol(); if (AC) G.last.channelCount = vol.mono ? 1 : 2; } return vol.mono; }
  function setVolume(kind, v) {
    if (kind === 'master') return void master(v);
    vol[kind] = v; keepVol();
    if (AC && G[kind]) for (const g of G[kind]) g.gain.setTargetAtTime(v, AC.currentTime, 0.05);
  }

  window.AUDIO = {
    init, sfx, setVolume, master, mono, vol, TRACKS: SCORE, mood: setMood, trackOf, compile, lab: L,
    music(id) { startTrack(id || null); },
    // 보스가 분노하면: 잠깐 가라앉았다가 반음 높고 빠르게, 합창·금관·두 번째 큰북이 더해져 돌아옴
    rage() {
      if (!AC || !cur || cur.fading || cur.rage) return;
      const t = AC.currentTime, c = cur, lv = TRACK_LV[c.id] ?? 1; c.rage = true;
      c.out.forEach(x => { x.gain.cancelScheduledValues(t); x.gain.setTargetAtTime(lv * 0.06, t, 0.08); x.gain.setTargetAtTime(lv, t + 0.8, 0.1); });
      if (!SCORE[c.id].fight) return;
      if (c.t0 != null) c.setRate(Math.pow(2, 1 / 12), t); c.lv.rage = 1; c.relevel(t, 0.05);
      const s = c.pos(t); for (const l of c.song.lines) if (c.song.strips[l.st].L === 'rage' && l.t <= s && l.t + l.dur > s + 1) c.pend.push({ l, song: c.song, at: c.when(l.t) });
      c.ask(s, s + 7, 0);
    },
    // 달그림자로 뒤집음: 두 얼굴을 가진 곡(moon)은 그 자리에서 편곡이 바뀜
    phase(on) { side = on ? 1 : 0; if (!cur || !AC) return; cur.lv.sun = 1 - side; cur.lv.shade = side; cur.relevel(AC.currentTime, side ? 0.05 : 0.22); },
    // 기억의 회랑: 켜 두면 보스 곡 대신 여섯 가락을 엮은 곡이 이어짐
    rush(on) { rushOn = !!on; if (on) preloadFight('rush'); },
    get raging() { return !!(cur && cur.rage); },
    room(id, ambKey) {
      here = id; const r = roomOf(id) || {}, tr = trackOf(id); theme = own(AMB, r.theme) ? r.theme : own(AMB, tr) ? tr : own(AMB, ambKey) ? ambKey : 'forest';
      const b = (r.ents || []).find(e => own(BOSS_OF, e.type)); roomBoss = b ? BOSS_OF[b.type] : '_'; if (!b) rushOn = false; AUDIO.phase(0);
      startTrack(tr); setAmbience(theme);
      if (AC) { wantFx(['step', 'land'], 1); if (b) { wantFx(['roar'], 6); preloadFight(rushOn ? 'rush' : roomBoss); } if (r.ambush) preloadFight('warden'); if (r.chase) preloadFight(r.chase.dir === 'up' ? 'crab' : 'hart'); }
    },
    hush(on) { if (AC) (on ? AC.suspend() : AC.resume()).catch(() => {}); },   // 창이 가려진 동안 조용히
    duck(on) { ducked = on; if (!AC) return; for (const { gain: g } of G.musicIn) { g.cancelScheduledValues(AC.currentTime); g.setTargetAtTime(on ? 0.25 : 1, AC.currentTime, 0.3); } },
    length: (id, pass) => compile(id, pass).dur,
    // ── 측정용: 게임과 같은 재생기·그래프·크기로 오프라인 렌더. opt = {comp, battle, rage, rest, pass, from, solo, track, events, k, dry, bank(만든 소리를 다시 쓸 Map)} ──
    async render(kind, id, sec = 4, opt = {}) {
      const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(SR * sec), SR), g = buildGraph(ctx, opt.comp !== false), E2 = { ctx, g }, own2 = opt.bank || new Map(); let syn = 0;
      const get = (key, p, args, peek) => { let b = own2.get(key) || store.get(key); if (!b && !peek) { const t = performance.now(); b = toBuffer(make(L, key, args)); own2.set(key, b); syn += performance.now() - t; } return b; };
      const tid = kind === 'music' ? id : kind === 'mix' ? opt.track : null, sp = tid ? SCORE[tid].sp : kind === 'amb' && SCORE[id] ? SCORE[id].sp : 'wood'; if (!opt.dry) setSpace(E2, sp, get(`S:${sp}:${SR}`));
      let pl = null, peak = 0;
      if (tid) {
        pl = new Player(E2, tid, { get, pass: opt.pass, solo: opt.solo, from: opt.from, shade: opt.shade }); pl.t0 = 0; if (opt.battle) pl.lv.battle = 1; if (opt.rage) { pl.lv.rage = 1; pl.rate = Math.pow(2, 1 / 12); } if (opt.rest) { pl.near = opt.rest; pl.lp.frequency.value = 19000 * Math.pow(0.16, opt.rest); }
        pl.run(0, 1.2); for (let t = 1; t < sec; t++) ctx.suspend(t).then(() => { pl.run(t, t + 1.2); peak = Math.max(peak, pl.live.size); ctx.resume(); });
      }
      if (kind === 'sfx') fire(E2, id, 0, 0, opt.k, get);
      if (kind === 'amb') { bedOn(E2, id, get(`B:${id}`), 0, false); for (const x of AMB[id]) for (let t = airGap(x[1]) * 0.5; t < sec; t += airGap(x[1])) air(E2, id, x, t, get); }
      if (kind === 'mix') for (const [t, n] of opt.events) fire(E2, n, t, 0, undefined, get);
      const syn0 = syn, t0 = performance.now(), buf = await ctx.startRendering(); AUDIO.stat = { ms: performance.now() - t0 - (syn - syn0), synth: syn, sec, nodes: pl ? pl.nodes : 0, lines: peak };
      return [buf.getChannelData(0), buf.getChannelData(1)];
    },
    get stats() { return { side, rush: rushOn, sec: cur && cur.t0 != null ? (cur.song.secs.filter(x => cur.song.start[x.from] <= cur.pos(AC.currentTime) + 0.2).pop() || {}).s : null, bytes, held: store.size, queue: queue.length, busy: busy && busy.key, worker: !!worker, battle: cur ? cur.lv.battle : 0, near: cur ? cur.near : 0, started: !!(cur && cur.t0 != null), nodes: cur ? cur.nodes : 0, live: cur ? cur.live.size : 0, space: G && G.rev && G.rev.name, amb: amb && !amb.off ? amb.id : null, theme, roomBoss }; },
    get current() { return cur ? cur.id : AC ? null : wanted; },
    get ready() { return !!AC; },
    SFX_NAMES: Object.keys(INFO.fx).filter(n => n[1] !== '.'), AMB_KEYS: Object.keys(AMB), LV: { TRACK_LV, SFX_LV, AMB_LV },
  };
  const AUDIO = window.AUDIO;
})();

// 소리 시험 목록에만 나오는 곡 이름
(window.MORE_EN ||= []).push({
  '회랑 겨루기': 'Gallery gauntlet', '옹기골 겨루기': 'Potters’ duel', '겹달 겨루기': 'Twinmoon duel' 
});
