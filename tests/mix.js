// 믹스 측정: 곡·효과음·환경음을 오프라인으로 렌더해 음량(LUFS 근사)을 재고 목표와 비교한다.
// 실행: NODE_PATH=$(npm root -g) node tests/mix.js            → 표 + 목표 벗어나면 실패
//       나눠서 동시에: --only=music:0/2, --only=music:1/2, --only=fx
//       NODE_PATH=$(npm root -g) node tests/mix.js --suggest  → 목표에 맞춘 레벨 표(JSON) 출력
const { chromium } = require('playwright');
const path = require('path');

// ───── 믹스 목표 (기본 볼륨: 음악 55%, 효과음 80%, 환경음 70%) ─────
// 음악은 통합 음량, 효과음은 100ms 구간 최대 음량. 단위 LUFS.
const MUSIC = { title: -25, rest: -25, ending: -24, boss: -22, warden: -22, owl: -22, keeper: -22, crab: -22, hart: -22, rush: -22, kilnBoss: -22, moonBoss: -22, memory: -25, _default: -24 };
const AMB = { _default: -38 };
const SFX = {
  // 자주 나는 작은 소리
  step: -32, tick: -30, healCharge: -30, shard: -26, map: -28, select: -24, deny: -24, spit: -24, crumble: -24,
  // 움직임·공격
  jump: -21, walljump: -21, djump: -20, land: -21, pogo: -20, swing: -19, thrust: -18, dash: -19, pop: -20, clink: -19, rock: -22, heal: -22,
  // 큰 사건
  flame: -18, ice: -21, star: -23,
  hum: -20, feather: -21, swoop: -19, chirp: -24, gust: -26,
  hit: -16, crunch: -15, ready: -21, splash: -20, croak: -16, gather: -18, release: -16, toll: -15, hurt: -14, boom: -14, breakwall: -14, gate: -16, roar: -15, die: -14, item: -18, ability: -17, rest: -20, wake: -20,
  // 부탁 해결·기억·빠른 이동·업적·비밀, 인물 말소리
  quest: -19, memory: -20, travel: -19, achieve: -18, secret: -20, talk1: -25, talk2: -25, talk3: -25, talk4: -25, talk5: -25, talk6: -25, talk7: -25,
  // 갈래 지역의 장치와 적
  startle: -22, tumble: -21, bellows: -19, bucket: -23, jar: -22, jarroll: -20, potbreak: -18, latch: -18, freeze: -21, thaw: -21, inhale: -20, fireblow: -17, mothcall: -22, petrify: -21, hook: -20,
};
const SHADE = [-6, 0.5];   // 달그림자로 뒤집은 편곡(shade)은 빛 쪽보다 조금 조용하되 사라지지 않아야 함 (LU)
const LAYER = { battle: 4, rage: 4 };   // 싸움·분노 층이 더해졌을 때 커져도 되는 만큼 (LU). 0.3 LU보다는 커져야 층이 들린 것
const TOL = 1.5;          // 허용 오차 (LU)
const PHONE_LOSS = 12;    // 250Hz 아래를 잘랐을 때 이보다 많이 줄면 "휴대폰에서 잘 안 들림"

function measureInPage() {
  // 측정이 매번 같도록 난수 고정 (물방울·반짝임·돌 부스러기 등)
  let seed = 12345; window.__reseed = () => { seed = 12345; }; Math.random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  // BS.1770 K-가중 필터 (48kHz 계수)
  const biq = (x, b, a) => {
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  };
  const kw = x => biq(biq(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]), [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
  const hp250 = x => { // RBJ 하이패스 250Hz, Q 0.707 → 작은 스피커 흉내
    const w = 2 * Math.PI * 250 / 48000, al = Math.sin(w) / (2 * 0.7071), c = Math.cos(w), a0 = 1 + al;
    return biq(biq(x, [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [1, -2 * c / a0, (1 - al) / a0]), [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [1, -2 * c / a0, (1 - al) / a0]);
  };
  const blocks = (L, R, win, hop) => {
    const out = [];
    for (let s = 0; s + win <= L.length; s += hop) { let e = 0; for (let i = s; i < s + win; i++) e += L[i] * L[i] + R[i] * R[i]; out.push(e / win); }
    return out;
  };
  const lufs = ms => -0.691 + 10 * Math.log10(ms + 1e-20);
  window.__mix = {
    integrated([L, R]) {
      const l = kw(L), r = kw(R), b = blocks(l, r, 19200, 4800).filter(m => lufs(m) > -70);
      if (!b.length) return -99;
      const rel = lufs(b.reduce((s, m) => s + m, 0) / b.length) - 10, g = b.filter(m => lufs(m) > rel);
      return lufs(g.reduce((s, m) => s + m, 0) / g.length);
    },
    short([L, R], phone) {
      let l = kw(L), r = kw(R); if (phone) { l = hp250(l); r = hp250(r); }
      return lufs(Math.max(...blocks(l, r, 4800, 1200)));
    },
    peak([L, R]) { let p = 0; for (const c of [L, R]) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i])); return 20 * Math.log10(p + 1e-12); },
  };
}

(async () => {
  const suggest = process.argv.includes('--suggest');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route(/fonts\./, r => r.abort());
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.evaluate(measureInPage);
  const only = process.argv.find(a => a.startsWith('--only='))?.slice(7) || '';   // music:0/2 처럼 곡을 나누거나 fx(환경음·효과음)만
  const res = await page.evaluate(async ({ MUSIC, AMB, SFX, only }) => {
    const [part, cut] = only.split(':'), [ci, cn] = (cut || '0/1').split('/').map(Number);
    const A = window.AUDIO, M = window.__mix, out = { music: {}, layer: {}, shade: {}, amb: {}, sfx: {}, lv: A.LV };
    for (const id of Object.keys(A.TRACKS).filter((_, i) => part !== 'fx' && i % cn === ci)) {
      const s0 = A.compile(id), from = s0.start[s0.secs[1].from], sec = Math.min(44, s0.dur - from), fight = A.TRACKS[id].fight, more = fight ? 'rage' : ['title', 'rest', 'ending', 'memory'].includes(id) ? null : 'battle';
      __reseed(); const buf = await A.render('music', id, sec, { comp: false, from });   // 도입이 끝난 첫 단락부터
      out.music[id] = { got: M.integrated(buf), want: MUSIC[id] ?? MUSIC._default };
      if (more) { __reseed(); const b2 = await A.render('music', id, 12, { comp: false, [more]: 1, from }), b1 = await A.render('music', id, 12, { comp: false, from }); out.layer[id] = { kind: more, up: M.integrated(b2) - M.integrated(b1) }; }
      if (A.TRACKS[id].melL) { __reseed(); out.shade[id] = M.integrated(await A.render('music', id, 30, { comp: false, shade: 1, from })) - M.integrated(await A.render('music', id, 30, { comp: false, from })); }
    }
    for (const id of part === 'music' ? [] : A.AMB_KEYS) {
      __reseed(); const buf = await A.render('amb', id, 12, { comp: false });
      out.amb[id] = { got: M.integrated(buf), want: AMB[id] ?? AMB._default };
    }
    for (const id of part === 'music' ? [] : Object.keys(SFX)) {
      __reseed(); const buf = await A.render('sfx', id, 3, { comp: false, k: 1 });
      out.sfx[id] = { got: M.short(buf), want: SFX[id], phone: M.short(buf) - M.short(buf, true) };
    }
    // 가장 붐비는 순간: 보스 곡 + 연속 타격/피격/폭발 → 컴프레서가 얼마나 누르는지, 클리핑 여부
    const ev = [[1, 'swing'], [1.05, 'hit'], [1.4, 'swing'], [1.45, 'hit'], [1.8, 'hurt'], [2.2, 'boom'], [2.5, 'roar'], [3, 'dash'], [3.3, 'hit']];
    const raw = await A.render('mix', null, 5, { comp: false, track: 'boss', events: ev, rage: 1 });
    const cmp = await A.render('mix', null, 5, { comp: true, track: 'boss', events: ev, rage: 1 });
    out.busy = { rawPeak: M.peak(raw), peak: M.peak(cmp), squash: M.short(raw) - M.short(cmp) };
    const missing = A.SFX_NAMES.filter(n => !(n in SFX));
    out.missing = missing;
    return out;
  }, { MUSIC, AMB, SFX, only });
  await browser.close();

  let bad = 0;
  const row = (kind, id, r) => {
    const d = r.got - r.want, ok = Math.abs(d) <= TOL, phoneBad = r.phone != null && r.phone > PHONE_LOSS;
    if (!ok || phoneBad) bad++;
    console.log(`${ok && !phoneBad ? 'OK  ' : 'FIX '} ${kind.padEnd(5)} ${id.padEnd(11)} ${r.got.toFixed(1).padStart(6)}  목표 ${String(r.want).padStart(4)}  차이 ${(d >= 0 ? '+' : '') + d.toFixed(1)}`
      + (r.phone != null ? `  휴대폰 손실 ${r.phone.toFixed(1)}${phoneBad ? ' ← 저음뿐' : ''}` : ''));
  };
  for (const [id, r] of Object.entries(res.music)) row('music', id, r);
  for (const [id, r] of Object.entries(res.layer)) { const ok = r.up > 0.3 && r.up < LAYER[r.kind]; if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'FIX '} layer ${id.padEnd(11)} ${r.kind === 'rage' ? '분노' : '싸움'} 층 +${r.up.toFixed(1)} LU`); }
  for (const [id, d] of Object.entries(res.shade)) { const ok = d > SHADE[0] && d < SHADE[1]; if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'FIX '} layer ${id.padEnd(11)} 그림자 편곡 ${d.toFixed(1)} LU`); }
  for (const [id, r] of Object.entries(res.amb)) row('amb', id, r);
  for (const [id, r] of Object.entries(res.sfx)) row('sfx', id, r);
  const busyOk = res.busy.peak < -1 && res.busy.squash < 4;
  if (!busyOk) bad++;
  console.log(`${busyOk ? 'OK  ' : 'FIX '} busy  보스전 최대 순간: 원래 피크 ${res.busy.rawPeak.toFixed(1)} dBFS → 출력 피크 ${res.busy.peak.toFixed(1)} dBFS, 컴프레서 누름 ${res.busy.squash.toFixed(1)} LU`);
  if (res.missing.length) { bad++; console.log('목표가 없는 효과음:', res.missing.join(', ')); }

  if (suggest) {
    const fix = (cur, r) => +((cur ?? 1) * Math.pow(10, (r.want - r.got) / 20)).toFixed(3);
    const T = {}, S = {}, Am = { ...res.lv.AMB_LV };
    for (const [id, r] of Object.entries(res.music)) T[id] = fix(res.lv.TRACK_LV[id], r);
    for (const [id, r] of Object.entries(res.sfx)) S[id] = fix(res.lv.SFX_LV[id], r);
    for (const [id, r] of Object.entries(res.amb)) Am[id] = fix(res.lv.AMB_LV[id], r);
    console.log('\nSUGGEST ' + JSON.stringify({ TRACK_LV: T, SFX_LV: S, AMB_LV: Am }));
  }
  console.log(bad ? `\n${bad}개 조정 필요` : '\n믹스 모두 목표 안');
  process.exit(bad && !suggest ? 1 : 0);
})();
