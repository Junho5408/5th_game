// 포자의 숲 — 사운드 & 음악 (WebAudio 합성, 외부 음원 없음)
// 음악은 모두 이 게임을 위해 새로 쓴 오리지널 곡: 지역마다 음계·코드 진행·모티프가 다르다.
(function () {
  'use strict';
  let AC = null, master, comp, musicBus, musicIn, sfxBus, ambBus, reverb, revSend, noiseBuf;
  let delay = 0, lv = 1, bus = null;  // 효과음 예약 시간 오프셋 · 소리별 레벨 · 출력 버스
  const VOL_KEY = 'sporewood-volume-v1';
  const vol = { music: 0.55, sfx: 0.8, amb: 0.7 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(VOL_KEY) || '{}')); } catch (e) { /* 기본값 */ }

  // 출력 그래프: 음악(트랙 → musicIn[덕킹] → musicBus[볼륨]) · 효과음 · 환경음 → master → 컴프레서
  function buildGraph(ctx, useComp = true) {
    const g = {};
    g.master = ctx.createGain(); g.master.gain.value = 0.9;
    g.comp = ctx.createDynamicsCompressor(); g.comp.threshold.value = -12; g.comp.knee.value = 8; g.comp.ratio.value = 3; g.comp.attack.value = 0.005; g.comp.release.value = 0.2;
    if (useComp) g.master.connect(g.comp).connect(ctx.destination); else g.master.connect(ctx.destination);
    g.musicBus = ctx.createGain(); g.musicBus.gain.value = vol.music; g.musicBus.connect(g.master);
    g.musicIn = ctx.createGain(); g.musicIn.connect(g.musicBus);
    g.sfxBus = ctx.createGain(); g.sfxBus.gain.value = vol.sfx; g.sfxBus.connect(g.master);
    g.ambBus = ctx.createGain(); g.ambBus.gain.value = vol.amb; g.ambBus.connect(g.master);
    // 리버브: 직접 만든 감쇠 노이즈 임펄스
    g.reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    g.reverb.buffer = ir;
    g.revSend = ctx.createGain(); g.revSend.gain.value = 0.5;
    g.revSend.connect(g.reverb).connect(g.master);
    g.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = g.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return g;
  }
  function useGraph(ctx, g) {
    AC = ctx; ({ master, comp, musicBus, musicIn, sfxBus, ambBus, reverb, revSend, noiseBuf } = g); bus = sfxBus;
  }
  function init() {
    if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
    let ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    useGraph(ctx, buildGraph(ctx));
    setInterval(schedule, 25);
    if (wanted) startTrack(wanted);
  }
  function setVolume(kind, v) {
    vol[kind] = v;
    try { localStorage.setItem(VOL_KEY, JSON.stringify(vol)); } catch (e) { /* 무시 */ }
    if (!AC) return;
    ({ music: musicBus, sfx: sfxBus, amb: ambBus })[kind].gain.setTargetAtTime(v, AC.currentTime, 0.05);
  }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // ───────────── 음원 기본 블록 ─────────────
  function env(g, t, a, peak, d, sustain, r, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sustain, t + a, d);
    g.gain.setTargetAtTime(0.0001, end, r);
  }
  function osc(type, freq, t, stop, dest, detune = 0) {
    const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(stop); return o;
  }
  function noise(t, dur, dest) {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    s.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur); return s;
  }
  function out(dest, pan, wet) {
    const g = AC.createGain();
    let node = g;
    if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(dest);
    if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w).connect(revSend); }
    return g;
  }

  // 악기
  const INST = {
    pad(m, t, dur, v, dest) {
      const g = out(dest, 0, 0.6), f = AC.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.5; f.connect(g);
      env(g, t, 0.9, v * 0.11, 0.6, 0.8, 0.5, t + dur);
      for (const d of [-7, 7]) osc('sawtooth', mtof(m), t, t + dur + 2.5, f, d);
      osc('triangle', mtof(m - 12), t, t + dur + 2.5, f);
    },
    organ(m, t, dur, v, dest) {
      const g = out(dest, 0, 0.7);
      env(g, t, 0.25, v * 0.07, 0.4, 0.85, 0.35, t + dur);
      for (const [k, a] of [[1, 1], [2, 0.5], [3, 0.25]]) { const gg = AC.createGain(); gg.gain.value = a; gg.connect(g); osc('sine', mtof(m) * k, t, t + dur + 2, gg); }
    },
    bell(m, t, dur, v, dest, pan) {
      const g = out(dest, pan, 0.8);
      env(g, t, 0.004, v * 0.16, 0.5, 0.0, 0.6, t + 0.05);
      osc('sine', mtof(m), t, t + 3, g);
      const g2 = AC.createGain(); g2.gain.value = 0.3; g2.connect(g);
      osc('sine', mtof(m) * 2.76, t, t + 3, g2);
    },
    pluck(m, t, dur, v, dest, pan) {
      const g = out(dest, pan, 0.45), f = AC.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.3); f.connect(g);
      env(g, t, 0.004, v * 0.14, 0.18, 0, 0.2, t + 0.05);
      osc('triangle', mtof(m), t, t + 1.4, f);
      osc('square', mtof(m), t, t + 0.3, f, 4);
    },
    bass(m, t, dur, v, dest) {
      const g = out(dest, 0, 0.05), f = AC.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 420; f.connect(g);
      env(g, t, 0.01, v * 0.2, 0.2, 0.6, 0.08, t + dur);
      osc('triangle', mtof(m), t, t + dur + 0.6, f);
      osc('sawtooth', mtof(m), t, t + dur + 0.6, f, -5);
    },
    lead(m, t, dur, v, dest) {
      const g = out(dest, 0.1, 0.5), f = AC.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 2400; f.connect(g);
      env(g, t, 0.03, v * 0.08, 0.3, 0.6, 0.15, t + dur);
      const o = osc('sawtooth', mtof(m), t, t + dur + 1, f, 3);
      const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 5; lg.gain.value = 6;
      lfo.connect(lg).connect(o.detune); lfo.start(t + 0.2); lfo.stop(t + dur + 1);
    },
    kick(t, v, dest) {
      const g = out(dest, 0, 0);
      env(g, t, 0.002, v * 0.5, 0.12, 0, 0.05, t + 0.02);
      const o = osc('sine', 140, t, t + 0.4, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    },
    hat(t, v, dest) {
      const g = out(dest, 0.2, 0), f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; f.connect(g);
      env(g, t, 0.001, v * 0.1, 0.02, 0, 0.01, t + 0.01); noise(t, 0.08, f);
    },
    snare(t, v, dest) {
      const g = out(dest, -0.1, 0.25), f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8; f.connect(g);
      env(g, t, 0.001, v * 0.3, 0.06, 0, 0.03, t + 0.02); noise(t, 0.25, f);
      const g2 = out(dest, 0, 0); env(g2, t, 0.001, v * 0.15, 0.05, 0, 0.02, t + 0.01); osc('triangle', 190, t, t + 0.15, g2);
    },
    clank(t, v, dest) {
      const g = out(dest, (Math.random() - 0.5) * 0.6, 0.6);
      env(g, t, 0.001, v * 0.09, 0.15, 0, 0.1, t + 0.02);
      for (const k of [1, 2.41, 3.77]) osc('square', 520 * k, t, t + 0.5, g);
    },
  };

  // ───────────── 곡 데이터 (오리지널) ─────────────
  // 음계: 0~6 = 음계 도수, 7 이상은 한 옥타브 위. 진행은 마디마다 코드의 근음 도수.
  // melody: [마디 안 16분음표 위치, 도수, 길이(16분음표)] — 진행 길이만큼 반복되는 모티프.
  const SCALES = {
    dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], hminor: [0, 2, 3, 5, 7, 8, 11], penta: [0, 3, 5, 7, 10, 12, 15],
  };
  const TRACKS = {
    title: { bpm: 66, root: 57, scale: 'dorian', prog: [0, 5, 3, 4], pad: 0.9, bellArp: [0, 4, 7, 9, 7, 4], arpEvery: 4,
      melody: [[[0, 4, 6], [6, 3, 2], [8, 2, 8]], [[0, 0, 6], [6, 2, 2], [8, 4, 8]], [[0, 5, 4], [4, 4, 4], [8, 2, 8]], [[0, 1, 6], [8, 0, 8]]], melInst: 'bell', melOct: 12 },
    forest: { bpm: 74, root: 50, scale: 'dorian', prog: [0, 3, 5, 4], pad: 0.8, bass: [0, 10], arp: [0, 2, 4, 6, 4, 2, 7, 4], arpEvery: 2, arpInst: 'pluck', arpOct: 12, arpVol: 0.5,
      melody: [[[0, 7, 4], [4, 9, 2], [6, 8, 2], [8, 7, 8]], [[4, 5, 4], [8, 6, 4], [12, 4, 4]], [[0, 4, 6], [6, 5, 2], [8, 7, 6]], [[0, 6, 12]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    fungus: { bpm: 60, root: 49, scale: 'phrygian', prog: [0, 1, 0, 6], pad: 1, bass: [0], sparkle: 0.18, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 4, 8], [8, 3, 8]], [[0, 1, 16]], [[4, 4, 4], [8, 5, 4], [12, 4, 4]], [[0, 0, 16]]], melInst: 'organ', melOct: 12, melEvery: 2 },
    dusk: { bpm: 84, root: 45, scale: 'penta', prog: [0, 0, 3, 2], pad: 0.6, bass: [0, 6, 10], arp: [0, 2, 1, 3, 2, 4, 3, 1], arpEvery: 2, arpInst: 'pluck', arpOct: 12, arpVol: 0.55,
      melody: [[[0, 4, 3], [3, 3, 3], [6, 2, 10]], [[0, 1, 4], [4, 2, 4], [8, 0, 8]], [[0, 4, 3], [3, 5, 3], [6, 6, 10]], [[0, 5, 4], [4, 3, 4], [8, 2, 8]]], melInst: 'lead', melOct: 12 },
    stone: { bpm: 58, root: 43, scale: 'minor', prog: [0, 5, 0, 6], pad: 1, bass: [0], sparkle: 0.12, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 4, 16]], [[0, 5, 8], [8, 4, 8]], [[0, 2, 16]], [[0, 1, 8], [8, 0, 8]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    grove: { bpm: 80, root: 53, scale: 'lydian', prog: [0, 1, 5, 4], pad: 0.7, bass: [0, 8], arp: [0, 4, 7, 4, 2, 4, 7, 9], arpEvery: 2, arpInst: 'bell', arpOct: 12, arpVol: 0.35,
      melody: [[[0, 7, 2], [2, 8, 2], [4, 9, 4], [8, 11, 8]], [[0, 10, 4], [4, 9, 4], [8, 8, 8]], [[0, 7, 2], [2, 9, 2], [4, 11, 4], [8, 12, 8]], [[0, 11, 4], [4, 9, 4], [8, 7, 8]]], melInst: 'pluck', melOct: 12 },
    // 메아리 뿌리굴: 같은 가락을 멀리서 한 번 더 되받는 북과 종
    echo: { bpm: 72, root: 47, scale: 'dorian', prog: [0, 0, 3, 6], pad: 0.75, bass: [0, 6], kick: [0, 3], arp: [0, 4, 0, 7, 4, 2], arpEvery: 4, arpInst: 'pluck', arpOct: 12, arpVol: 0.42,
      melody: [[[0, 4, 3], [4, 6, 3], [8, 4, 3], [12, 6, 3]], [[0, 7, 4], [8, 7, 6]], [[0, 5, 3], [4, 4, 3], [8, 5, 3], [12, 4, 3]], [[0, 2, 4], [8, 2, 6]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    // 반딧불 늪: 느린 6/8 느낌의 자장가, 물방울 같은 종소리와 낮게 깔린 패드
    fen: { bpm: 62, root: 50, scale: 'minor', prog: [0, 5, 2, 6], pad: 0.85, bass: [0, 12], arp: [0, 4, 7, 4, 9, 7], arpEvery: 3, arpInst: 'bell', arpOct: 12, arpVol: 0.28,
      sparkle: 0.08, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 4, 6], [6, 3, 2], [8, 2, 8]], [[0, 0, 4], [4, 2, 4], [8, 4, 8]], [[0, 5, 6], [6, 4, 2], [8, 2, 8]], [[0, 1, 4], [4, 0, 12]]], melInst: 'pluck', melOct: 12, melEvery: 2 },
    royal: { bpm: 64, root: 52, scale: 'hminor', prog: [0, 3, 6, 4], pad: 0.6, bass: [0, 8], organ: true,
      melody: [[[0, 4, 8], [8, 6, 8]], [[0, 7, 6], [6, 6, 2], [8, 4, 8]], [[0, 3, 8], [8, 2, 8]], [[0, 1, 6], [6, 2, 2], [8, 0, 8]]], melInst: 'organ', melOct: 12 },
    mine: { bpm: 70, root: 44, scale: 'phrygian', prog: [0, 0, 1, 0], pad: 0.7, bass: [0, 3, 10], clank: [4, 12], clankVol: 0.6, sparkle: 0.08, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 4, 4], [6, 3, 2], [8, 1, 8]], [[0, 0, 16]], [[0, 4, 4], [6, 5, 2], [8, 4, 8]], [[0, 1, 16]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    crystal: { bpm: 70, root: 59, scale: 'lydian', prog: [0, 4, 1, 4], pad: 0.6, arp: [0, 4, 7, 11, 14, 11, 7, 4], arpEvery: 2, arpInst: 'bell', arpOct: 0, arpVol: 0.3, sparkle: 0.2, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 4, 8], [8, 3, 8]], [[0, 4, 4], [4, 6, 4], [8, 7, 8]], [[0, 8, 8], [8, 7, 8]], [[0, 6, 16]]], melInst: 'bell', melOct: 12 },
    boss: { bpm: 138, root: 38, scale: 'minor', prog: [0, 0, 5, 6], pad: 0.5, bass: [0, 3, 6, 8, 11, 14], bassOct: 0, kick: [0, 6, 8, 14], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
      melody: [[[0, 7, 3], [3, 6, 3], [6, 7, 2], [8, 9, 4], [12, 7, 4]], [[0, 10, 6], [6, 9, 2], [8, 7, 8]], [[0, 5, 3], [3, 4, 3], [6, 5, 2], [8, 7, 4], [12, 9, 4]], [[0, 8, 8], [8, 7, 8]]], melInst: 'lead', melOct: 12 },
    warden: { bpm: 120, root: 43, scale: 'phrygian', prog: [0, 1, 0, 6], pad: 0.4, bass: [0, 4, 8, 10, 12], kick: [0, 8, 10], snare: [4, 12], clank: [2, 6, 10, 14], clankVol: 1,
      melody: [[[0, 4, 4], [4, 5, 4], [8, 4, 8]], [[0, 1, 8], [8, 0, 8]], [[0, 4, 4], [4, 6, 4], [8, 7, 8]], [[0, 5, 6], [6, 4, 2], [8, 1, 8]]], melInst: 'lead', melOct: 12 },
    // 종탑전: 4박마다 울리는 종 + 빠른 베이스, 도리안의 밝으면서 긴장된 색
    owl: { bpm: 126, root: 47, scale: 'dorian', prog: [0, 5, 6, 4], pad: 0.5, bass: [0, 3, 6, 10, 12], kick: [0, 7, 10], snare: [4, 12], hat: [2, 6, 10, 14],
      bellArp: [0, 4, 2, 4], arpEvery: 4,
      melody: [[[0, 4, 2], [2, 5, 2], [4, 6, 4], [8, 4, 4], [12, 2, 4]], [[0, 3, 6], [6, 2, 2], [8, 1, 8]], [[0, 4, 2], [2, 5, 2], [4, 7, 4], [8, 8, 4], [12, 7, 4]], [[0, 6, 8], [8, 4, 8]]], melInst: 'lead', melOct: 12 },
    // 등롱지기전: 늪 테마의 단조를 무겁게 — 느릿한 3박 느낌 위로 깊은 북, 오르간 같은 패드
    keeper: { bpm: 112, root: 45, scale: 'minor', prog: [0, 6, 5, 4], pad: 0.6, bass: [0, 6, 8, 12], kick: [0, 6, 12], snare: [8], hat: [4, 10, 14],
      bellArp: [0, 3, 7, 3], arpEvery: 4,
      melody: [[[0, 7, 4], [4, 6, 2], [6, 4, 2], [8, 3, 8]], [[0, 2, 4], [4, 3, 4], [8, 4, 8]], [[0, 7, 4], [4, 8, 2], [6, 9, 2], [8, 7, 8]], [[0, 6, 6], [6, 4, 2], [8, 3, 8]]], melInst: 'lead', melOct: 12 },
    // 바람 고원: 밝은 장조, 뜯는 아르페지오와 종소리 선율 — 높고 탁 트인 느낌
    sky: { bpm: 92, root: 55, scale: 'major', prog: [0, 4, 5, 3], pad: 0.7, bass: [0, 8], arp: [0, 4, 7, 9, 7, 4, 2, 4], arpEvery: 2, arpInst: 'pluck', arpOct: 12, arpVol: 0.4,
      sparkle: 0.12, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 9, 4], [4, 8, 2], [6, 7, 2], [8, 9, 8]], [[0, 11, 6], [6, 9, 2], [8, 7, 8]], [[0, 8, 4], [4, 7, 4], [8, 5, 4], [12, 4, 4]], [[0, 7, 16]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    // 잿불 심층: 낮게 끓는 프리지안, 대장간처럼 드문 쇳소리와 오르간 선율
    ember: { bpm: 72, root: 40, scale: 'phrygian', prog: [0, 1, 0, 5], pad: 0.9, bass: [0, 6, 8], clank: [12], clankVol: 0.4, arp: [0, 4, 7, 8, 7, 4], arpEvery: 4, arpInst: 'pluck', arpOct: 12, arpVol: 0.4,
      melody: [[[0, 4, 6], [6, 5, 2], [8, 4, 8]], [[0, 1, 8], [8, 2, 8]], [[0, 7, 6], [6, 5, 2], [8, 4, 8]], [[0, 1, 4], [4, 0, 12]]], melInst: 'organ', melOct: 24, melEvery: 2 },
    // 서리별 정원: 리디안의 높은 종소리가 별처럼 드문드문
    frost: { bpm: 64, root: 54, scale: 'lydian', prog: [0, 4, 5, 1], pad: 0.8, bass: [0], arp: [0, 7, 4, 9, 7, 11], arpEvery: 4, arpInst: 'bell', arpOct: 12, arpVol: 0.3, sparkle: 0.3, sparkleInst: 'bell', sparkleOct: 24,
      melody: [[[0, 7, 8], [8, 6, 8]], [[0, 4, 12]], [[0, 9, 6], [6, 8, 2], [8, 6, 8]], [[0, 3, 4], [4, 4, 12]]], melInst: 'bell', melOct: 12, melEvery: 2 },
    // 화로지기전: 망치질하듯 내려치는 박자
    crab: { bpm: 132, root: 40, scale: 'phrygian', prog: [0, 0, 1, 5], pad: 0.4, bass: [0, 2, 6, 8, 10, 14], kick: [0, 4, 8, 12], snare: [4, 12], clank: [2, 7, 10, 15], clankVol: 0.9,
      melody: [[[0, 7, 2], [2, 7, 2], [4, 8, 4], [8, 7, 4], [12, 5, 4]], [[0, 4, 8], [8, 5, 8]], [[0, 7, 2], [2, 7, 2], [4, 8, 4], [8, 10, 4], [12, 8, 4]], [[0, 7, 6], [6, 5, 2], [8, 4, 8]]], melInst: 'lead', melOct: 12 },
    // 월식의 흰 사슴전: 달리는 하모닉 마이너, 위에서 쏟아지는 종소리 아르페지오
    hart: { bpm: 146, root: 45, scale: 'hminor', prog: [0, 5, 3, 4], pad: 0.6, organ: true, bass: [0, 3, 6, 8, 11, 14], kick: [0, 6, 8, 14], snare: [4, 12], hat: [2, 6, 10, 14], bellArp: [0, 4, 7, 9, 7, 4, 2, 4], arpEvery: 2,
      melody: [[[0, 7, 4], [4, 9, 2], [6, 11, 2], [8, 10, 4], [12, 9, 4]], [[0, 12, 6], [6, 11, 2], [8, 9, 8]], [[0, 10, 4], [4, 9, 4], [8, 7, 4], [12, 6, 4]], [[0, 8, 4], [4, 6, 4], [8, 7, 8]]], melInst: 'lead', melOct: 12 },
    ending: { bpm: 70, root: 50, scale: 'major', prog: [0, 3, 4, 0], pad: 0.9, arp: [0, 2, 4, 7, 4, 2], arpEvery: 2, arpInst: 'bell', arpOct: 12, arpVol: 0.35,
      melody: [[[0, 4, 4], [4, 5, 4], [8, 7, 8]], [[0, 8, 6], [6, 7, 2], [8, 5, 8]], [[0, 6, 4], [4, 7, 4], [8, 8, 8]], [[0, 7, 16]]], melInst: 'bell', melOct: 12 },
  };
  // ───────────── 믹스 레벨 (tests/mix.js 측정으로 맞춘 값) ─────────────
  const TRACK_LV = { title: 0.62, forest: 0.69, fungus: 0.66, dusk: 0.81, stone: 0.7, grove: 0.74, royal: 0.96, mine: 0.91, crystal: 1.0, boss: 0.84, warden: 0.88, owl: 0.77, sky: 0.74, fen: 0.693, keeper: 0.813, ember: 0.74, frost: 0.773, crab: 0.853, hart: 0.733, ending: 0.73 };
  const SFX_LV = { step: 17.0, tick: 3.51, voice: 3.2, healCharge: 1.75, shard: 3.02, map: 7.38, select: 3.91, deny: 2.39, spit: 2.77, crumble: 17.97, jump: 3.42, walljump: 2.86, djump: 3.55, land: 1.94, pogo: 2.74, swing: 10.36, dash: 10.02, pop: 2.85, clink: 2.69, rock: 1.98, heal: 1.43, feather: 2.26, swoop: 4.67, chirp: 2.58, gust: 6.42, hit: 2.576, crunch: 1.903, ready: 2.665, splash: 2.341, croak: 2.993, gather: 1.687, release: 1.34, flame: 2.437, ice: 2.191, star: 1.991, toll: 1.19, hurt: 3.67, boom: 1.59, breakwall: 2.11, gate: 3.27, roar: 3.06, die: 2.55, item: 0.71, ability: 1.07, rest: 0.84, wake: 1.07 };
  const AMB_LV = { drip: 1, forest: 1.85, grove: 1.49, dusk: 1.75, fungus: 4.46, stone: 2.95, royal: 4.33, mine: 3.88, crystal: 6.21, sky: 0.98, fen: 2.824, ember: 3, frost: 3.055 };
  TRACK_LV.echo = 0.72; SFX_LV.hum = 0.8;
  // 음악 덕킹: [몇 dB 낮출지, 유지 시간(초)]
  const PUMP = { hurt: [5, 0.35], boom: [4, 0.4], breakwall: [4, 0.5], roar: [6, 0.9], gate: [3, 0.3], toll: [4, 0.6], item: [8, 1.1], ability: [9, 1.6], rest: [5, 0.8] };

  const ROOM_TRACK = {
    start: 'forest', hall: 'forest', cave: 'fungus', shrine: 'fungus', chasm: 'dusk', belfry: 'dusk', sky1: 'sky', sky2: 'sky', sky3: 'sky', sky4: 'sky', shaft: 'stone', grotto: 'grove',
    sanctum: 'royal', throne: 'royal', mine1: 'mine', mine2: 'mine', mine3: 'crystal', mine4: 'mine',
    fen1: 'fen', fen2: 'fen', fen3: 'fen', fen4: 'fen',
    ember1: 'ember', ember2: 'ember', ember3: 'ember', ember4: 'ember', ember5: 'ember', ember6: 'ember', ember7: 'ember', ember8: 'ember', frost1: 'frost', frost2: 'frost', frost3: 'frost', frost4: 'frost', frost5: 'frost', frost6: 'frost', frost7: 'frost', frost8: 'frost', ember9: 'ember', ember10: 'ember', ember11: 'ember', ember12: 'ember', frost9: 'frost', frost10: 'frost', frost11: 'frost', frost12: 'frost', vault: 'forest',
  };

  // ───────────── 시퀀서 ─────────────
  let cur = null, wanted = null;
  function deg(tr, d) {
    const sc = SCALES[tr.scale], n = sc.length;
    const o = Math.floor(d / n), i = ((d % n) + n) % n;
    return tr.root + sc[i] + 12 * o;
  }
  function startTrack(id) {
    if (!AC) { wanted = id; return; }
    if (cur && cur.id === id && !cur.fading) return;
    const t = AC.currentTime;
    if (cur) { cur.fading = true; cur.gain.gain.setTargetAtTime(0.0001, t, 0.5); const old = cur; setTimeout(() => old.gain.disconnect(), 4000); }
    cur = null;
    if (!id || !TRACKS[id]) return;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(TRACK_LV[id] ?? 1, t + 0.15, 0.6); g.connect(musicIn);
    cur = { id, tr: TRACKS[id], gain: g, step: 0, next: t + 0.2 };
  }
  function schedule() {
    if (!AC || !cur) return;
    const tr = cur.tr, spb = 60 / tr.bpm / 4;  // 16분음표 길이
    while (cur.next < AC.currentTime + 0.15) {
      playStep(tr, cur.step, cur.next, spb, cur.gain);
      cur.step++; cur.next += spb;
    }
  }
  function playStep(tr, step, t, spb, dest) {
    const bar = Math.floor(step / 16), s = step % 16, ci = bar % tr.prog.length, root = tr.prog[ci];
    if (s === 0 && tr.pad) for (const k of [0, 2, 4]) INST[tr.organ ? 'organ' : 'pad'](deg(tr, root + k), t, spb * 16, tr.pad, dest);
    if (tr.bass && tr.bass.includes(s)) INST.bass(deg(tr, root) - 12 + (tr.bassOct || 0), t, spb * 1.6, 1, dest);
    if (tr.arp && s % tr.arpEvery === 0) {
      const idx = (s / tr.arpEvery) % tr.arp.length;
      INST[tr.arpInst](deg(tr, root + tr.arp[idx]) + tr.arpOct, t, spb * 2, tr.arpVol, dest, (idx % 2 ? 0.3 : -0.3));
    }
    if (tr.bellArp && s % tr.arpEvery === 0) INST.bell(deg(tr, root + tr.bellArp[(s / tr.arpEvery) % tr.bellArp.length]) + 12, t, spb * 4, 0.35, dest, 0.25);
    const mb = tr.melEvery || 1;
    if (tr.melody && bar % mb === 0) {
      const phrase = tr.melody[Math.floor(bar / mb) % tr.melody.length];
      for (const [at, d, len] of phrase) if (at === s) INST[tr.melInst](deg(tr, d) + tr.melOct - 12, t, spb * len, 0.9, dest, -0.15);
    }
    if (tr.sparkle && Math.random() < tr.sparkle / 4) INST[tr.sparkleInst](deg(tr, root + [0, 2, 4, 6][Math.floor(Math.random() * 4)]) + tr.sparkleOct - 12, t, spb * 4, 0.25, dest, Math.random() - 0.5);
    if (tr.kick && tr.kick.includes(s)) INST.kick(t, 1, dest);
    if (tr.snare && tr.snare.includes(s)) INST.snare(t, 1, dest);
    if (tr.hat && tr.hat.includes(s)) INST.hat(t, s % 4 === 2 ? 1 : 0.6, dest);
    if (tr.clank && tr.clank.includes(s)) INST.clank(t, tr.clankVol, dest);
  }

  // ───────────── 효과음 ─────────────
  const now = () => AC.currentTime + delay;
  function at(sec, fn) { const d = delay; delay += sec; try { fn(); } finally { delay = d; } }
  function tone(type, f0, f1, dur, v, pan = 0, wet = 0.15, a = 0.003) {
    v *= lv;
    const t = now(), g = out(bus, pan, wet);
    env(g, t, a, v, dur * 0.35, 0, dur * 0.25, t + a + 0.01);
    const o = osc(type, f0, t, t + dur + 0.3, g);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  }
  function hiss(fType, f0, f1, dur, v, pan = 0, wet = 0.1, q = 1) {
    v *= lv;
    const t = now(), g = out(bus, pan, wet), f = AC.createBiquadFilter();
    f.type = fType; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    f.connect(g); env(g, t, 0.004, v, dur * 0.4, 0, dur * 0.2, t + 0.01); noise(t, dur + 0.3, f);
  }
  const SFX = {
    jump: p => { tone('triangle', 260, 420, 0.1, 0.12, p); hiss('bandpass', 1500, 3000, 0.08, 0.05, p); },
    djump: p => { hiss('bandpass', 900, 4000, 0.22, 0.12, p, 0.3, 2); tone('sine', 520, 900, 0.18, 0.08, p, 0.3); },
    walljump: p => { hiss('highpass', 2500, 1200, 0.08, 0.08, p); tone('triangle', 300, 480, 0.08, 0.1, p); },
    land: (p, k = 1) => { tone('sine', 140, 60, 0.1, 0.18 * k, p, 0); tone('triangle', 330, 150, 0.06, 0.1 * k, p, 0); hiss('bandpass', 1400, 400, 0.07, 0.08 * k, p, 0, 1.2); },
    step: p => hiss('bandpass', 1800 + Math.random() * 600, 900, 0.035, 0.035, p, 0, 3),
    swing: p => hiss('bandpass', 2600, 700, 0.12, 0.12, p, 0.1, 1.5),
    // 타격: 매번 음높이를 살짝 바꿔 반복해도 덜 질리게 + 낮은 '퍽' 한 겹
    hit: p => { const r = 0.88 + Math.random() * 0.24; tone('square', 200 * r, 80 * r, 0.08, 0.12, p, 0.1); hiss('lowpass', 3000 * r, 300, 0.1, 0.18, p, 0.1); tone('sine', 150 * r, 55, 0.09, 0.22, p, 0.05); },
    // 처치: 묵직한 저음 + 바스러지는 소리
    crunch: p => { tone('sine', 140, 40, 0.2, 0.22, p, 0.12); hiss('bandpass', 2400, 700, 0.14, 0.3, p, 0.15, 1.5); tone('triangle', 640, 220, 0.11, 0.2, p, 0.2); hiss('highpass', 4000, 2500, 0.05, 0.12, p, 0.1); },
    // 보스가 빛으로 풀려남: 맑은 화음이 번지고 숨이 빠져나감
    release: p => { [0, 7, 12, 16, 19, 24].forEach((n, i) => INST.bell(60 + n, now() + i * 0.07, 1.2, 0.8 * lv, bus, (i % 2 ? 0.35 : -0.35))); hiss('bandpass', 700, 3800, 1.1, 0.08, p, 0.7, 0.8); tone('sine', 262, 262, 1.4, 0.05, p, 0.7, 0.05); },
    // 불길이 솟음: 확 번지는 바람 + 낮은 울림
    flame: p => { hiss('bandpass', 400, 1800, 0.4, 0.2, p, 0.2, 0.7); hiss('lowpass', 900, 200, 0.5, 0.16, p, 0.2); tone('sine', 95, 50, 0.3, 0.14, p, 0.1); },
    // 얼음이 깨짐: 유리 같은 조각 소리
    ice: p => { [2100, 2900, 3700].forEach((f, i) => at(i * 0.03, () => tone('triangle', f * (0.95 + Math.random() * 0.1), f * 0.8, 0.12, 0.05, p, 0.4))); hiss('highpass', 5000, 3500, 0.12, 0.08, p, 0.3); },
    // 별빛: 위에서 아래로 떨어지는 짧은 종소리
    star: p => { [0, -5, -12].forEach((n, i) => at(i * 0.05, () => tone('sine', mtof(96 + n), mtof(96 + n), 0.25, 0.05, p, 0.6))); },
    // 분노 직전: 낮은 데서 차오르는 울림 + 빨려 드는 바람
    gather: p => { tone('sawtooth', 48, 150, 0.6, 0.12, p, 0.35, 0.35); tone('sine', 90, 420, 0.6, 0.1, p, 0.5, 0.4); hiss('bandpass', 260, 2600, 0.6, 0.14, p, 0.4, 1.2); },
    // 개굴: 낮게 떨리는 울음 (등롱지기)
    croak: p => { for (let i = 0; i < 3; i++) tone('sawtooth', 110 - i * 8, 70, 0.09 + i * 0.03, 0.12, p, 0.25); hiss('bandpass', 700, 300, 0.25, 0.12, p, 0.2, 3); tone('square', 220, 140, 0.18, 0.05, p, 0.2); },
    // 첨벙: 물 튀는 소리 + 꿀렁 하는 낮은 거품
    splash: p => { hiss('bandpass', 1400, 600, 0.22, 0.22, p, 0.2, 1.2); tone('sine', 320, 120, 0.12, 0.12, p, 0.2); hiss('highpass', 5000, 3000, 0.08, 0.06, p, 0.3); },
    // 회복 가능: 맑은 두 음 화음
    ready: p => { tone('sine', 880, 880, 0.22, 0.06, p, 0.35); tone('sine', 1320, 1320, 0.3, 0.05, p, 0.4); },
    clink: p => { tone('square', 1900, 1700, 0.12, 0.06, p, 0.4); tone('sine', 3100, 3000, 0.25, 0.05, p, 0.5); },
    dash: p => hiss('bandpass', 500, 3500, 0.18, 0.16, p, 0.1, 0.8),
    pogo: p => { tone('sine', 300, 700, 0.12, 0.13, p, 0.15); },
    hurt: p => { tone('sawtooth', 220, 55, 0.35, 0.16, p, 0.2); hiss('lowpass', 2500, 200, 0.3, 0.15, p); },
    die: () => { tone('sawtooth', 300, 40, 1.2, 0.18, 0, 0.5); hiss('lowpass', 2000, 100, 1.0, 0.12, 0, 0.5); },
    heal: () => [0, 4, 7, 12].forEach((n, i) => at(i * 0.07, () => tone('sine', mtof(72 + n), mtof(72 + n), 0.5, 0.08, 0, 0.6))),
    healCharge: () => tone('sine', 300, 600, 0.6, 0.03, 0, 0.4, 0.3),
    shard: p => tone('sine', 1700 + Math.random() * 500, 2400, 0.07, 0.05, p, 0.3),
    item: () => [0, 7, 12, 16, 19].forEach((n, i) => INST.bell(67 + n, now() + i * 0.11, 0.5, 0.9 * lv, bus, 0)),
    ability: () => [0, 4, 7, 11, 14, 19].forEach((n, i) => INST.bell(62 + n, now() + i * 0.13, 0.5, lv, bus, (i % 2 ? 0.3 : -0.3))),
    boom: p => { tone('sine', 90, 30, 0.5, 0.3, p, 0.2); tone('sawtooth', 170, 60, 0.35, 0.09, p, 0.2); hiss('bandpass', 1100, 220, 0.4, 0.2, p, 0.3, 0.8); hiss('lowpass', 1200, 80, 0.45, 0.2, p, 0.3); },
    roar: p => { tone('sawtooth', 110, 70, 1.1, 0.14, p, 0.5, 0.15); tone('sawtooth', 113, 72, 1.1, 0.12, p, 0.5, 0.15); hiss('bandpass', 600, 250, 1.0, 0.12, p, 0.5, 0.7); },
    gate: () => { tone('square', 70, 50, 0.4, 0.15, -0.6, 0.4); hiss('lowpass', 1500, 100, 0.4, 0.15, -0.6, 0.3); },
    crumble: p => { for (let i = 0; i < 4; i++) at(i * 0.06, () => hiss('bandpass', 900 + Math.random() * 1200, 300, 0.06, 0.06, p, 0.1, 2)); },
    breakwall: p => { hiss('lowpass', 2500, 100, 0.6, 0.25, p, 0.3); tone('sine', 120, 40, 0.4, 0.2, p); },
    spit: p => { tone('sine', 500, 180, 0.12, 0.08, p, 0.1); hiss('bandpass', 1200, 600, 0.06, 0.04, p); },
    pop: p => { tone('sine', 700, 200, 0.12, 0.1, p, 0.2); hiss('highpass', 3000, 1500, 0.1, 0.06, p); },
    rock: p => { hiss('lowpass', 1500, 150, 0.25, 0.14, p, 0.2); tone('sine', 110, 50, 0.2, 0.12, p); },
    rest: () => [0, 7, 12].forEach((n, i) => INST.bell(64 + n, now() + i * 0.16, 0.5, 0.8 * lv, bus, 0)),
    tick: () => tone('square', 900, 900, 0.03, 0.04, 0, 0),
    select: () => { tone('triangle', 660, 990, 0.08, 0.08, 0, 0.2); },
    deny: () => { tone('square', 200, 150, 0.15, 0.07, 0, 0); },
    map: () => hiss('bandpass', 1200, 2500, 0.15, 0.06, 0, 0.1, 1),
    wake: () => INST.bell(50, now(), 2, lv, bus, 0),
    voice: (p, k = {}) => tone(k.wave || 'triangle', (k.f || 600) * 0.94, k.f || 600, 0.045, k.wave === 'square' ? 0.03 : 0.07, p, 0.1),   // 말소리: 인물마다 높이와 음색이 다름
    // 울림버섯: 속이 빈 갓이 둥 울리고, 조금 뒤 멀리서 되돌아옴
    hum: p => { tone('sine', 196, 147, 0.7, 0.24, p, 0.6); tone('triangle', 392, 294, 0.35, 0.1, p, 0.6); hiss('bandpass', 900, 300, 0.09, 0.14, p, 0.3, 1.4); at(0.26, () => tone('sine', 196, 150, 0.6, 0.09, -p, 0.9)); at(0.5, () => tone('sine', 196, 152, 0.6, 0.045, p, 1)); },
    // 바람 고원
    chirp: p => { tone('sine', 2200, 3000, 0.06, 0.06, p, 0.2); at(0.09, () => tone('sine', 2400, 3400, 0.08, 0.06, p, 0.2)); },
    gust: p => hiss('bandpass', 300, 1400, 0.7, 0.1, p, 0.3, 0.7),
    // 종지기 올빼미
    toll: p => { tone('sine', 110, 110, 2.2, 0.25, p, 0.6); tone('sine', 303.6, 300, 1.6, 0.08, p, 0.6); tone('triangle', 220, 220, 1.8, 0.1, p, 0.5); hiss('bandpass', 2500, 1200, 0.1, 0.12, p, 0.3, 1.5); },
    feather: p => { hiss('highpass', 6000, 2500, 0.16, 0.1, p, 0.2); tone('triangle', 900, 1400, 0.08, 0.04, p, 0.2); },
    swoop: p => { hiss('bandpass', 400, 2600, 0.45, 0.14, p, 0.3, 1.4); tone('sine', 300, 180, 0.4, 0.05, p, 0.3); },
  };
  function sfx(name, pan = 0, k) {
    if (!AC || !SFX[name] || vol.sfx <= 0) return;
    lv = SFX_LV[name] ?? 1;
    try { SFX[name](pan, k); if (PUMP[name]) pump(...PUMP[name]); } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
    lv = 1;
  }
  // 큰 소리가 날 때 음악을 잠깐 낮춰 소리가 묻히지 않게 (사이드체인 덕킹 흉내)
  let ducked = false;
  function pump(db, hold) {
    if (ducked) return;
    const t = now(), gg = musicIn.gain, low = Math.pow(10, -db / 20);
    gg.cancelScheduledValues(t); gg.setValueAtTime(gg.value, t);
    gg.setTargetAtTime(low, t, 0.02); gg.setTargetAtTime(1, t + hold, hold * 0.6);
  }

  // ───────────── 환경음 ─────────────
  let amb = null;
  const AMB = {
    forest: { f: 500, q: 0.6, v: 0.05, wob: 0.15 }, grove: { f: 700, q: 0.6, v: 0.05, wob: 0.2 }, dusk: { f: 380, q: 0.7, v: 0.07, wob: 0.25 },
    fungus: { f: 220, q: 1.2, v: 0.05, wob: 0.08, drip: 0.5 }, stone: { f: 300, q: 0.8, v: 0.05, wob: 0.1, drip: 0.3 },
    royal: { f: 260, q: 1, v: 0.04, wob: 0.06 }, sky: { f: 900, q: 0.5, v: 0.06, wob: 0.3 }, mine: { f: 120, q: 1.5, v: 0.08, wob: 0.05, drip: 0.6 }, crystal: { f: 1800, q: 3, v: 0.015, wob: 0.1, drip: 0.9 },
    fen: { f: 340, q: 0.9, v: 0.05, wob: 0.12, drip: 0.7 },
    ember: { f: 170, q: 0.8, v: 0.07, wob: 0.35 }, frost: { f: 1100, q: 1.4, v: 0.03, wob: 0.18 },
  };
  function dripSound() { bus = ambBus; lv = AMB_LV.drip; try { tone('sine', 1400 + Math.random() * 1600, 700, 0.12, 0.03, Math.random() * 1.6 - 0.8, 0.8); } finally { bus = sfxBus; lv = 1; } }
  function ambSource(conf, t) {
    const g = AC.createGain(), f = AC.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = conf.f; f.Q.value = conf.q;
    g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(conf.v * (AMB_LV[conf.key] ?? 1), t, 0.8);
    const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.connect(f).connect(g).connect(ambBus); src.start(t);
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = conf.wob; lg.gain.value = conf.f * 0.5;
    lfo.connect(lg).connect(f.frequency); lfo.start(t);
    return { g, src, lfo };
  }
  function setAmbience(id) {
    if (!AC) return;
    const conf = AMB[id];
    if (amb && amb.id === id) return;
    if (amb) { const old = amb; old.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.4); setTimeout(() => { try { old.src.stop(); old.lfo.stop(); } catch (e) { /* 이미 멈춤 */ } }, 3000); clearInterval(old.drip); }
    amb = null;
    if (!conf) return;
    const { g, src, lfo } = ambSource({ ...conf, key: id }, AC.currentTime);
    const drip = conf.drip ? setInterval(() => { if (Math.random() < conf.drip * 0.35) dripSound(); }, 400) : 0;
    amb = { id, g, src, lfo, drip };
  }

  window.AUDIO = {
    init, sfx, setVolume, vol, TRACKS, AMB_KEYS: null,
    music(id) { startTrack(id); },
    // 보스가 분노하면: 음악이 잠깐 가라앉았다가, 한 음 높고 빠르게 + 잔박을 더해 돌아옴
    rage() {
      if (!AC || !cur || cur.fading || cur.rage) return;
      const t = AC.currentTime, g = cur.gain.gain, L = TRACK_LV[cur.id] ?? 1, tr = cur.tr;
      cur.rage = true; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(L * 0.08, t, 0.08); g.setTargetAtTime(L, t + 0.75, 0.12);
      cur.tr = { ...tr, bpm: tr.bpm * 1.1, root: tr.root + 1, hat: [...new Set([...(tr.hat || []), 0, 2, 4, 6, 8, 10, 12, 14])] };
    },
    get raging() { return !!(cur && cur.rage); },
    room(id, ambKey) { const r = window.WORLD.rooms[id] || {}; const th = (window.WORLD.themes || {})[ambKey]; startTrack(ROOM_TRACK[id] || r.track || (TRACKS[r.theme] ? r.theme : 'forest')); setAmbience(th ? th.amb : AMB[ambKey] ? ambKey : r.amb || 'stone'); },   // 이어지는 방은 방에 적힌 곡·환경음으로
    hush(on) { if (AC) (on ? AC.suspend() : AC.resume()).catch(() => {}); },   // 창이 가려진 동안 조용히
    duck(on) {
      ducked = on; if (!AC) return;
      const gg = musicIn.gain; gg.cancelScheduledValues(AC.currentTime); gg.setTargetAtTime(on ? 0.25 : 1, AC.currentTime, 0.3);
    },
    // ── 믹스 측정용: 오프라인으로 곡/효과음/환경음을 렌더 (실제 재생과 같은 그래프·레벨) ──
    async render(kind, id, sec = 4, opt = {}) {
      const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(SR * sec), SR);
      const saved = { AC, master, comp, musicBus, musicIn, sfxBus, ambBus, reverb, revSend, noiseBuf };
      const g = buildGraph(ctx, opt.comp !== false);
      useGraph(ctx, g);
      try {
        if (kind === 'music' || kind === 'mix') {
          const tid = kind === 'mix' ? opt.track : id, tr = TRACKS[tid], spb = 60 / tr.bpm / 4, tg = ctx.createGain();
          tg.gain.value = TRACK_LV[tid] ?? 1; tg.connect(musicIn);
          for (let st = 0, t = 0; t < sec; st++, t += spb) playStep(tr, st, t, spb, tg);
        }
        if (kind === 'sfx') { lv = SFX_LV[id] ?? 1; SFX[id](0, opt.k); lv = 1; }
        if (kind === 'amb') {
          const conf = AMB[id]; const a = ambSource({ ...conf, key: id }, 0); a.g.gain.setValueAtTime(conf.v * (AMB_LV[id] ?? 1), 0);
          if (conf.drip) for (let t = 0; t < sec; t += 0.4) if (Math.random() < conf.drip * 0.35) at(t, dripSound);
        }
        if (kind === 'mix') for (const [t, n] of opt.events) at(t, () => { lv = SFX_LV[n] ?? 1; SFX[n](0); if (PUMP[n]) pump(...PUMP[n]); lv = 1; });
      } finally { if (saved.AC) useGraph(saved.AC, saved); else { AC = null; bus = null; } }
      const buf = await ctx.startRendering();
      return [buf.getChannelData(0), buf.getChannelData(1)];
    },
    SFX_NAMES: null,
    get current() { return cur ? cur.id : AC ? null : wanted; },
    get ready() { return !!AC; },
  };
  window.AUDIO.SFX_NAMES = Object.keys(SFX);
  window.AUDIO.AMB_KEYS = Object.keys(AMB);
  window.AUDIO.LV = { TRACK_LV, SFX_LV, AMB_LV };
})();
