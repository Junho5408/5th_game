// 성장: 소인의 소포 보관소(결정으로 사는 곳), 새 칼 기술 두 가지(이슬 베기·스침 베기), 모은 것, 보스가 받는 피해와 큰 일격, 새 여정(두 번째 바퀴).
// 저장은 S.grow 하나: shop 받은 소포, scarf·trail 지금 두른 것, open 열린 봉오리, kept 앞 여정에서 가져온 물건, cycle 몇 번째 여정(0부터).
// 모은 것은 지도에 놓인 결정 더미(G) 자리 가운데 열여섯 곳을 골라 바꾼 것: 자리 이름만 여기 적으므로 예전 저장에서 이미 주운 더미는 그대로 '모은 것'이 됨.
(function () {
  'use strict';
  const WD = window.WORLD, T = 24, TX = window.STORY.TEXT;
  // ═════════════ 자료 ═════════════
  // kind: art 칼 기술, piece 문양 조각(넷이면 문양), iron 쇳조각(칼을 끝까지 벼릴 때), old 떠난 이들의 물건. lock: 그 칼 기술로 베어야 열리는 봉오리
  const RELICS = {
    'mine3:26,6': { id: 'dew', kind: 'art', name: '이슬 베기', desc: '칼을 잠시 쉬면 이슬이 맺힌다. 다음 한 번은 넓고 세게 베며 날아오는 것도 씻어 낸다. 뜨거운 것은 이슬을 싫어한다.' },
    'ember5:57,10': { id: 'skim', kind: 'art', name: '스침 베기', desc: '대시하는 동안 공격하면 베면서 지나간다. 방패와 가시를 뚫고, 구르는 것도 멈춰 세운다.' },
    'cave2:5,19': { id: 'p1', kind: 'piece', name: '쪼개진 문양, 물결', desc: '네 조각으로 쪼개진 문양. 물결 무늬의 시작이 남아 있다.' },
    'sky6:19,7': { id: 'p2', kind: 'piece', lock: 'dew', name: '쪼개진 문양, 바람', desc: '가장자리가 닳았다. 누군가 오래 만지작거린 모양이다.' },
    'kiln4:3,19': { id: 'p3', kind: 'piece', name: '쪼개진 문양, 불', desc: '그을렸지만 금은 가지 않았다.' },
    'moon3:2,12': { id: 'p4', kind: 'piece', name: '쪼개진 문양, 달', desc: '맞춰 보면 물결이 한 바퀴를 돌아 제자리로 온다.' },
    'echo4:3,6': { id: 'i1', kind: 'iron', name: '별무늬 쇳조각', desc: '하늘에서 떨어진 쇠. 잎칼을 끝까지 벼리려면 두 조각이 든다.' },
    'kiln2:64,7': { id: 'i2', kind: 'iron', name: '별무늬 쇳조각', desc: '하늘에서 떨어진 쇠. 잎칼을 끝까지 벼리려면 두 조각이 든다.' },
    'rime2:2,7': { id: 'i3', kind: 'iron', name: '별무늬 쇳조각', desc: '하늘에서 떨어진 쇠. 잎칼을 끝까지 벼리려면 두 조각이 든다.' },
    'hall:6,5': { id: 'o1', kind: 'old', name: '반들반들한 곡괭이 자루', desc: '광부의 것. 왼쪽만 반들반들하다. 오른손에는 늘 다른 것을 쥐고 있었나 보다.' },
    'fen3:27,7': { id: 'o2', kind: 'old', lock: 'dew', name: '두 번 낸 뱃삯', desc: '사공이 받아 둔 동전 두 닢. 하나는 가는 몫, 하나는 돌아오는 몫이다.' },
    'grotto2:12,14': { id: 'o3', kind: 'old', name: '소리 없는 방울추', desc: '종지기가 종에서 떼어 둔 추. 혼자 흔들면 아무 소리도 나지 않는다.' },
    'sky5:2,41': { id: 'o4', kind: 'old', name: '세 번 묶은 끈', desc: '풀리지 않게 세 번 묶었다. 서두르는 사람의 매듭이다.' },
    'kiln5:53,13': { id: 'o5', kind: 'old', lock: 'skim', name: '굽다 만 찻잔', desc: '도공의 것. 손가락 자국이 아직 말랑해 보인다.' },
    'rime1:40,7': { id: 'o6', kind: 'old', lock: 'skim', name: '접힌 별자리표', desc: '별지기의 것. 마지막 칸은 비어 있고, “돌아와서 그릴 것”이라고 적혀 있다.' },
    'moon4:27,5': { id: 'o7', kind: 'old', name: '봄 한 줌', desc: '마른 씨앗 한 줌. 누군가 여기까지는 들고 왔다.' },
  };
  const LIST = Object.entries(RELICS).map(([key, r]) => Object.assign(r, { key, room: key.split(':')[0] })), N_OLD = 7, N_PIECE = 4, N_IRON = 2;
  const S1 = s => s.grow || {}, gotKey = (s, k) => !!((s.got || {})[k] || (S1(s).kept || {})[k]), own = (s, id) => LIST.some(r => r.id === id && gotKey(s, r.key)), count = (s, kind) => LIST.filter(r => (!kind || r.kind === kind) && gotKey(s, r.key)).length;
  // 새 문양: 둘은 소포로, 하나는 문양 조각 넷으로
  Object.assign(WD.sigils, {
    u1: { name: '이어 베는 숨', cost: 1, desc: '쉬지 않고 이어 벤 세 번째 찌르기는 절반 더 세다' },
    u2: { name: '질긴 주머니 끈', cost: 1, desc: '쓰러져도 결정의 절반은 손에 남는다' },
    u3: { name: '되도는 물결', cost: 2, desc: '이슬 베기와 스침 베기로 맞히면 게이지가 두 배로 찬다' },
  });
  // ── 소포 보관소 ── 칼은 첫 번째만 휴식처에서, 그다음부터 여기서. 값은 모두 합쳐 한 여정에서 얻는 결정의 다섯 가운데 넷쯤 (tests/parts/growth.js가 셈)
  const BLADE = [0, 0, 260, 520, 700];
  // text: 고른 물건 밑에 적는 한 문장. wear: 받은 뒤 두르거나 바르는 꾸밈
  const GOODS = [
    { id: 'blade', name: s => s.nail === 2 ? '별무늬 숫돌' : s.nail >= 3 ? '별빛 숫돌' : '고운 숫돌', text: '받는 이가 적히지 않은 숫돌이올시다. 갈아 쓰시면 잎칼이 한층 매워집니다.',
      price: s => BLADE[Math.max(2, (s.nail || 0) + 1)] || 0, have: s => s.nail >= (S1(s).cycle ? 4 : 3), lock: s => !s.nail ? '첫 벼리기는 휴식처에서 하고 오십시오' : s.nail === 2 && count(s, 'iron') < N_IRON ? '별무늬 쇳조각 두 개를 가져오시면 갈아 드리지요' : '', buy: s => { s.nail++; } },
    { id: 'reach', cost: 300, name: '접어 부친 긴 잎', text: '펴서 칼끝에 이으시면 조금 더 먼 데까지 닿사옵니다.' },
    { id: 'dewUp', cost: 240, name: '찬 새벽 한 병', text: '뚜껑을 살살 여십시오. 칼에 이슬이 훨씬 빨리 맺힙니다.', lock: s => own(s, 'dew') ? '' : '이슬 베기를 익히신 뒤에 쓸모가 있겠습니다' },
    { id: 'skimUp', cost: 240, name: '미끄러운 기름종이', text: '발밑에 까시면 스침 베기로 맞힌 뒤에 한결 빨리 또 미끄러지십니다.', lock: s => own(s, 'skim') ? '' : '스침 베기를 익히신 뒤에 쓸모가 있겠습니다' },
    { id: 'slot', cost: 420, name: '빈 문양 끈', text: '문양은 없고 끈만 왔습니다. 하나 더 매다실 수 있겠지요.' },
    { id: 'u1', cost: 220, sigil: 1, text: '쉬지 않고 베는 분께 어울리는 문양입니다. 세 번째 찌르기가 더 매섭습니다.' },
    { id: 'u2', cost: 220, sigil: 1, text: '소인의 가방끈과 같은 끈이올시다. 쓰러지셔도 결정 절반은 손에 남습니다.' },
    { id: 'map', cost: 160, name: '소문 지도', text: '배달하며 들은 소문을 적었습니다. 안 가 보신 방과 거기 남은 물건이 보입니다.' },
    { id: 'moon', cost: 150, wear: 'trail', name: '달빛 분', text: '칼에 바르는 가루라 칼자국이 달빛으로 물듭니다. 얼굴에 바르시면 안 됩니다.' },
    { id: 'fire', cost: 150, wear: 'trail', name: '노을 분', text: '받는 곳이 ‘해 지는 쪽’인데 해가 안 져서 못 보냈습니다. 칼자국이 노을빛이 됩니다.' },
    { id: 'red', cost: 100, wear: 'scarf', name: '단풍 목도리', text: '가을에 부치신 것인데 가을이 오지 않았습니다.', col: '#ef6f52' },
    { id: 'blue', cost: 100, wear: 'scarf', name: '먹물 목도리', text: '소인이 잉크를 쏟은 것은 아니올시다. 아마도.', col: '#6d8df0' },
    { id: 'pink', cost: 100, wear: 'scarf', name: '복숭아 목도리', text: '상자를 열면 아직 꽃 냄새가 납니다.', col: '#ff9fc0' },
    { id: 'spring', cost: 0, wear: 'scarf', name: '일곱이 짠 목도리', text: '여섯 분이 한 줄씩 짜고 한 줄은 비워 두셨습니다. 볼 때마다 빛깔이 다릅니다.', lock: s => count(s, 'old') < N_OLD ? '떠난 이들의 물건을 다 보신 분께 드리라 하셨습니다' : '' },
  ];
  for (const g of GOODS) { g.price ||= () => g.cost; g.have ||= s => !!(S1(s).shop || {})[g.id]; g.lock ||= () => ''; if (g.sigil) g.name = WD.sigils[g.id].name; g.title = typeof g.name === 'function' ? g.name : () => g.name; }
  // 가게의 지금 모습 (그림과 무관한 자료). state: sold 받아 감 / worn 두르는 중 / own 두를 수 있음 / locked 아직 / short 모자람 / ready 받을 수 있음. say: 고른 물건 밑의 한 문장
  function shopState(s) {
    return GOODS.map(g => { const have = g.have(s), lock = have ? '' : g.lock(s), price = have ? 0 : g.price(s), worn = !!g.wear && S1(s)[g.wear] === g.id;
      return { id: g.id, name: g.title(s), price, wear: g.wear || null, sigil: !!g.sigil, state: have ? (g.wear ? (worn ? 'worn' : 'own') : 'sold') : lock ? 'locked' : s.shards < price ? 'short' : 'ready', say: have && !g.wear ? '이미 드린 소포이옵니다. 잘 쓰고 계시지요?' : lock || g.text }; });
  }
  // 값을 치르고 받거나, 받은 꾸밈을 두르고 풀기. 돌려주는 값: 'bought' | 'worn' | null
  function shopTake(s, i) {
    const g = GOODS[i], q = shopState(s)[i], o = s.grow ||= {}; o.shop ||= {};
    if (q.state === 'own' || q.state === 'worn') { o[g.wear] = q.state === 'worn' ? null : g.id; return 'worn'; } if (q.state !== 'ready') return null;
    s.shards -= q.price; if (g.buy) g.buy(s); else o.shop[g.id] = 1; if (g.sigil && !s.owned.includes(g.id)) s.owned.push(g.id); if (g.wear) o[g.wear] = g.id; return 'bought';
  }
  const TRAIL = { moon: ['150,176,255', '236,242,255', '196,214,255'], fire: ['255,128,72', '255,238,196', '255,178,110'] };
  // ── 보스 ── 그 보스를 만날 때의 보통 공격력. 이보다 세면 조금만 더, 약하면 조금만 덜 들어감
  const NOM = { warden: 2, owl: 2, keeper: 2, boss: 3, coil: 2, crab: 3, ear: 3, hart: 4 };
  const scale = (kind, d) => { const n = NOM[kind] || 2; return d <= n ? n * Math.pow(d / n, 0.5) : Math.min(n / 0.74, n * Math.pow(d / n, 0.4)); };
  // 분노한 다음 맨 먼저 쓰는, 2단계에만 있는 흐름
  const OPENER = { warden: ['burrow', 'burrow', 'burrow'], owl: ['gale', 'swoop'], keeper: ['geyser', 'mud', 'dive'], boss: ['rain', 'dcharge'], crab: ['vent', 'ball'], hart: ['mirror', 'crescent'], coil: ['lid', 'sweep'], ear: ['moons', 'pound'] };
  // 새 여정의 연속기: 첫 단계부터 두셋씩 잇고, 2단계는 끝맺음이 다름
  const COMBOS2 = {
    warden: { 1: ['roll hop', 'burrow burrow', 'rocks burrow', 'hop spikes', 'spikes roll', 'rocks hop'], 2: ['burrow burrow roll', 'hop hop spikes', 'spikes burrow rocks', 'rocks roll hop', 'roll burrow spikes', 'rocks spikes burrow'] },
    owl: { 1: ['swoop feathers', 'ring swoop', 'toll feathers', 'swoop toll', 'feathers swoop swoop', 'ring toll'], 2: ['gale feathers', 'plunge ring plunge', 'swoop plunge toll', 'toll gale swoop', 'ring feathers plunge', 'gale plunge', 'swoop swoop swoop', 'feathers toll plunge'] },
    keeper: { 1: ['mud tongue', 'bubbles dive', 'dive geyser', 'geyser bubbles', 'tongue tongue', 'mud dive'], 2: ['dive geyser dive', 'geyser mud tongue', 'bubbles tongue dive', 'mud mud geyser', 'tongue geyser bubbles', 'dive bubbles tongue'] },
    boss: { 1: ['charge roots', 'leap leap', 'spore charge', 'roots spore', '<roots leap roots', '>charge leap', 'sacs leap', 'dcharge'], 2: ['dcharge leap', 'rain roots', 'leap roots dcharge', 'sacs dcharge', '>rain dcharge', 'spore roots leap', '<leap roots leap', 'rain leap charge'] },
    crab: { 1: ['<slam ball', '<slam dash', '>mortar ball', 'dash slam', '>ball dash', 'press slam', '<press slam', 'vent'], 2: ['<slam vent slam', 'ball press dash', 'press vent press', 'mortar press', 'vent dash slam', '<slam slam press', 'dash dash vent', '>mortar ball vent'] },
    hart: { 1: ['charge leap', 'stars crescent', 'leap crescent', 'crescent charge', 'nova', '>crescent stars', 'charge charge'], 2: ['mirror leap', 'crescent blink leap', 'nova crescent', 'blink charge leap', 'beams leap', 'stars nova', 'leap mirror', 'blink nova crescent'] },
    coil: { 1: ['<sweep sweep', 'spring spring', 'hoop spin', '>hoop hoop', 'vents spring', '<spring sweep', '>spin vents'], 2: ['lid spring', 'hoop lid', '<sweep spin sweep', 'vents spring spring', 'spin hoop', 'lid vents', '>hoop spring sweep'] },
    ear: { 1: ['<pound hops', 'stars pound', 'ears hops', '>throw stars', 'hops hops', '>stars ears', '<pound throw'], 2: ['moons hops', 'ears throw', '<pound hops pound', 'stars moons', 'hops stars pound', 'throw throw', '>ears moons'] },
  };
  // 새 여정의 적: 같은 자리에 다른 적이 서 있음 (땅은 땅끼리, 하늘은 하늘끼리)
  const SWAP = { 1: { C: 'K', Y: 'C', K: 'A', F: 'V', Q: 'F', V: 'T' }, 2: { A: 'g', K: 'A', C: 'K', Y: 'K', T: 'i', V: 'T', F: 'T' }, 3: { g: 'A', K: 'g', i: 'V', V: 'T', F: 'i', C: 'g' } }, GROUND = 'CKAg';
  const CYCLE = {
    intro: [['still', '아침이 왔고, 숲은 처음으로 저녁을 기다렸다.'], ['promise', '“이번에는 우리가 기다릴게.”'], ['hold', '달은 기울고 다시 찬다. 밤도 그렇다.'], ['rise', '의자에서, 나그네가 다시 일어선다.']],
    end: '두 번째 밤에도 달은 제때 기울었다. 이제 아무도 붙들지 않는다.',
    boss: { warden: '“또 자네인가. 이번에는 연장이 자네를 기억하네.”', owl: '“같은 종이라도, 두 번째는 다르게 울리지.”', keeper: '“단골이시군. 이번 물길은 좀 거치오.”', boss: '“다시 왔구나. 나도 기다리는 법을 새로 배웠다.”', crab: '“두 번 구운 그릇은 쉽게 안 깨져.”', hart: '“이번에는 달이 나를 따라온다.”', coil: '“두 번 빚으니 금이 어디로 가는지 알겠다.”', ear: '“떡이 식기도 전에 또 왔네.”' },
    talk: { blink: ['어, 저기요! 우리 처음 보죠?', '…이상하다. 처음인데 모자가 낯익어요.', '한 번 잊은 걸 또 잊으면, 그건 기억나는 걸까요?'], post: ['소인, 인사 올립니다. …어, 이 문장에 이미 도장이 찍혀 있사옵니다.', '같은 편지가 두 번 왔군요. 이런 것은 되돌려 보내지 않습니다. 반가운 소식이니까요.'], simmer: ['앉게, 앉게. 자네 잔은 아직 따뜻하네.', '한 번 우린 잎도 물이 좋으면 다시 향이 나지. 두 번째 밤도 그렇다네.'] },
  };
  for (const id in CYCLE.talk) TX.WHO[id].talk.unshift({ id: 'cyc', if: k => !!S1(k.S).cycle, say: CYCLE.talk[id] });
  TX.WHO.post.talk.splice(3, 0, { id: 'shop', then: 'shop', say: ['그리고 이쪽은 소인의 골칫거리올시다. 찾아가지 않은 소포들이지요.', '보관료로 결정을 조금 내시면 열어 보셔도 됩니다. 임자가 늦으시니, 쓰시는 분이 임자이옵니다.'] });
  const UT = {
    gorge: '이제 깊은 골짜기를 건널 수 있겠다', gorgeSub: '갈림길로 돌아가 오른쪽으로', ledge: '한 번 뛰어서는 닿지 않는 턱이다', ledgeSub: '두 번 뛰게 해 줄 날개는 이끼 정원 너머, 광맥 수호자가 지키고 있다',
    cycNew: n => `${n}번 칸에서 떠나기`, cycHere: '이 칸에서 떠나기', cycSafe: '빈 칸에서 떠나면 지금 여정은 그대로 남는다.', cycAgain: '숲이 처음부터 다시 시작된다.',
    take: '받기', wear: '두르기', off: '풀기', dust: '바르기', wipe: '닦아 내기', short: n => `결정이 ${n}개 모자랍니다`, tab: '모은 것', none: '아직 어딘가에 있다', where: '찾은 곳', close: '닫기', carry: '가진 결정',
    lockDew: '이슬 베기로 베면 열릴 것 같다', lockSkim: '스침 베기로 끊으면 열릴 것 같다', kinds: { art: '칼 기술', piece: '쪼개진 문양', iron: '벼리는 재료', old: '떠난 이들의 물건' }, pile: '결정 더미', pile60: '포자 결정 60개',
    cyc: '새 여정', cycT: '두 번째 밤으로', cycK: '가져간다', cycV: '두고 간다', cycL: ['잎칼과 칼 기술, 문양, 모은 것, 소포, 바람의 날개, 이끼 발톱', '생명 그릇, 다른 기술, 지도, 결정 절반', '숲이 처음부터 다시 시작된다. 이 저장 칸에 덮어쓴다.', '지금 여정을 남기려면 먼저 저장을 내보낸다.'], cycGo: '떠나기', cycNo: '조금 더 있기', cycB: '두 번째 밤',
  };
  (window.MORE_ACH ||= []).push(
    { id: 'relics', icon: 'gem', name: '남기고 간 것들', desc: '기록장의 모은 것을 모두 찾기', prog: s => [count(s), LIST.length] },
    { id: 'cycle', icon: 'moon', name: '두 번째 아침', desc: '새 여정을 끝까지 걷기', hide: true, prog: s => [s.ended && S1(s).cycle ? 1 : 0, 1] });

  // ═════════════ 움직임 ═════════════
  function create(G) {
    const COLS = 7, { P, held, snd, burst, cx, cy, overlap } = G, { mass, poly, ell, dots, strokes, halo, limb, hexA, INK } = G.draw, tr = s => window.L10N ? window.L10N.t(s) : s, gold = '#f2c35b', bone = '#ece4cc', dim = 'rgba(236,228,204,0.68)';
    const gr = () => { const g = G.S.grow ||= {}; g.shop ||= {}; g.open ||= {}; g.kept ||= {}; return g; }, art = id => own(G.S, id), cyc = () => S1(G.S).cycle || 0, bought = id => !!(S1(G.S).shop || {})[id];
    // ── 칼 기술 ──
    // 이슬 베기: 칼을 안 쓰는 동안 저절로 맺힘. 누르고 있으면 이어 베는 원래 공격과 부딪히지 않음 (이어 베는 동안에는 맺히지 않을 뿐)
    let dew = 0, grace = 0, chain = 0, since = 9, fx = [], told = 0, deny = 0; const DEW = () => bought('dewUp') ? 0.8 : 1.35, REACH = () => bought('reach') ? 9 : 0;
    const dewOn = () => art('dew') && dew >= DEW();
    function step(dt) {
      guide(dt); since += dt; clock += dt; deny = Math.max(0, deny - dt); grace = P.dashT > 0 ? 0.09 : Math.max(0, grace - dt); P.skimT = Math.max(0, (P.skimT || 0) - dt); if (P.knockT > 0 || P.hazardT > 0) P.skimT = 0;
      if (P.atkT <= 0 && P.skimT <= 0) P.art = null;
      if (!art('dew') || P.dead) dew = 0; else if (P.atkT <= 0 && !held.attack) { const was = dew; dew = Math.min(DEW(), dew + dt); if (was < DEW() && dew >= DEW() && near(330)) snd('shard', cx(P), 0.5); }
      for (const f of fx) { f.t += dt; if (f.kind === 'skim' && P.art === 'skim') f.x1 = cx(P) + f.d * 40; } fx = fx.filter(f => f.t < f.max);
      const O = G.PAUSE_OPTS, i = O.findIndex(o => o[0] === 'cycle'); if (G.S.ended && i < 0) O.splice(O.length - 1, 0, ['cycle', UT.cyc, '', '', () => open('cycle', 'pause')]); else if (!G.S.ended && i >= 0) O.splice(i, 1);
    }
    // 길잡이 한 줄: 바람의 날개를 얻은 직후 어디로 갈지, 두 번 뛰어야 닿는 턱 앞에서 날개가 어디 있는지
    let windT = 0, ledgeT = 0;
    function guide(dt) {
      if (windT > 0 && (windT -= dt) <= 0) G.popup(UT.gorge, UT.gorgeSub, 5.5);
      const L = G.room.past; if (!L || G.S.djump || !G.solid(L.tiles[0][0], L.tiles[0][1]) || P.x > L.tiles[0][0] * T) { ledgeT = 0; return; }
      const was = ledgeT; ledgeT += dt; if (was < 6 && ledgeT >= 6) G.popup(UT.ledge, UT.ledgeSub, 7);
    }
    // 스침은 같은 적에게 1.2초에 한 번: 그 사이에 또 대시해 베면 보통 칼 (연타로 무적·대시를 돌려받지 못하게). 다른 적에게는 바로 이어짐
    const SKIM_REST = 1.2, skimmed = new Map(); let clock = 0;
    const tired = () => { const d = P.dashDir, zone = { x: d > 0 ? P.x - 30 : P.x - 130, y: P.y - 30, w: P.w + 160, h: P.h + 60 }; for (const [o, t] of skimmed) { if (clock - t > SKIM_REST || o.dead || o.state === 'dead') skimmed.delete(o); else if (overlap(zone, o)) return true; } return false; };
    const near = r => G.bosses().some(b => b && !['sleep', 'dead'].includes(b.state)) || G.enemies.some(e => !e.dead && Math.hypot(cx(e) - cx(P), cy(e) - cy(P)) < r);
    const ready = p => p.atkBuf > 0 && p.dashT > 0 && p.atkCd < 0.24 && !P.art && art('skim') && !tired();   // 대시 중에 새로 누른 공격은 앞의 칼을 기다리지 않음
    function begin(p) {   // 칼을 휘두르는 순간: 어떤 칼인지 정함
      chain = since < 0.52 ? chain + 1 : 1; since = 0; p.art = null; p.artN = 0; p.thrust = false;
      if (art('skim') && (p.dashT > 0 || grace > 0) && !tired()) { p.art = 'skim'; p.skimT = p.dashT + 0.11; p.atkDir = 'side'; p.face = p.dashDir; fx.push({ kind: 'skim', x0: cx(p) - p.dashDir * 14, x1: cx(p) + p.dashDir * 40, y: cy(p), d: p.dashDir, t: 0, max: 0.34 }); snd('swoop', cx(p), 0.45); }
      else if (dewOn()) { p.art = 'dew'; fx.push({ kind: 'dew', t: 0, max: 0.3, dir: p.atkDir, d: p.face }); snd('splash', cx(p), 0.4); snd('star', cx(p), 0.35); for (let i = 0; i < 3; i++) burst(cx(p) + (p.atkDir === 'side' ? p.face * 40 : 0), cy(p) + (p.atkDir === 'up' ? -44 : p.atkDir === 'down' ? 40 : 0), 6, ['#dff8ff', '#9fe6ff', '#b8f0c0'][i], 220, 0.45, 3); }
      else if (chain % 3 === 0) { p.thrust = true; snd('thrust', cx(p)); }   // 이어 벤 세 번째는 찌르기: 조금 더 멀리, 조금 더 세게 밀침
      dew = 0;
    }
    function box() {
      if (P.art === 'skim') return { x: P.dashDir > 0 ? P.x - 8 : P.x - 42, y: P.y - 8, w: P.w + 50, h: P.h + 12 };
      const r = 84 + REACH(); if (P.atkDir === 'up') return { x: cx(P) - 58, y: P.y - r, w: 116, h: r + 8 }; if (P.atkDir === 'down') return { x: cx(P) - 58, y: P.y + P.h - 10, w: 116, h: r - 14 };
      return { x: P.face > 0 ? P.x : P.x + P.w - r, y: P.y - 32, w: r, h: P.h + 40 };
    }
    const mult = () => (P.art === 'dew' ? 2 : P.art === 'skim' ? 1.5 : 1) * (G.has('u1') && chain % 3 === 0 ? 1.5 : 1);
    const heat = ['A', 'T'];
    const toFoe = e => (P.art === 'dew' && heat.includes(e.type) ? 1.5 : 1);
    function toBoss(kind, d) {   // d: 지금 공격력(칼) — 칼 기술의 배는 깎이지 않음
      const w = kind === 'warden' && G.boss('warden'); if (w && P.art === 'skim' && ['roll', 'hop'].includes(w.state)) { w.state = 'uncurl'; w.t = 1.9; w.vx = 0; w.seq = []; G.freeze(0.1); snd('clink', cx(w)); burst(cx(w), cy(w), 24, '#c9a5ff', 300, 0.6, 4); }   // 구르는 수호자를 멈춰 세움
      if (kind === 'crab' && P.art === 'dew') { burst(cx(G.boss('crab')), cy(P), 12, '#e8f6ff', 160, 0.8, 4); snd('ice', cx(P), 0.4); return scale(kind, d) * mult() * 1.4; }   // 이슬에 식음
      return scale(kind, d) * mult();
    }
    function after() {   // 한 번 휘두른 칼이 맞힌 것들
      if (!P.art) return; let n = 0; for (const o of P.swingHits) if (o && typeof o === 'object' && 'hp' in o) { n++; if (P.art === 'skim' && !skimmed.has(o)) skimmed.set(o, clock); } if (n <= (P.artN || 0)) return; P.artN = n;
      if (G.has('u3')) G.addGauge(G.GAUGE_HIT);
      if (P.art === 'skim') { P.inv = Math.max(P.inv, P.dashT + 0.18); if (bought('skimUp')) { P.dashCd = Math.min(P.dashCd, 0.25); P.airDash = true; } }
    }
    function swing(b) {   // 칼이 지나간 자리의 다른 것들: 날아오던 탄, 봉오리
      if (P.art === 'dew') for (const q of G.projs) if (!(q.delay > 0) && q.life > 0 && !q.rock && q.kind !== 'ball' && overlap(b, q)) { q.life = 0; q.done = true; burst(cx(q), cy(q), 8, '#cff4ff', 150, 0.4, 2); G.addGauge(3); }
      for (const it of G.items) { const r = RELICS[it.key]; if (!r || !locked(it) || !overlap(b, { x: it.x - 12, y: it.y - 12, w: 40, h: 44 })) continue; if (P.swingHits.has(it)) continue; P.swingHits.add(it); it.shut = 0.4;
        if (P.art === r.lock) { gr().open[it.key] = 1; snd('release', it.x); snd('pop', it.x); burst(it.x + 8, it.y + 10, 34, r.lock === 'dew' ? '#bff0ff' : '#b8f08a', 260, 0.9, 4); G.save(); } else { snd('clink', it.x, 0.7); tellLock(r); } }
    }
    // ── 모은 것 ──
    const relicOf = it => it.type === 'G' && RELICS[it.key] && !(S1(G.S).kept || {})[it.key] ? RELICS[it.key] : null;
    const locked = it => { const r = relicOf(it); return !!(r && r.lock && !(S1(G.S).open || {})[it.key]); };
    function tellLock(r) { if (deny > 0) return; deny = 2.5; G.popup(tr(UT.kinds[r.kind]), tr(r.lock === 'dew' ? UT.lockDew : UT.lockSkim)); }
    function blocked(it) { if (!locked(it)) return false; tellLock(relicOf(it)); return true; }
    function take(it) {   // 주웠을 때. 여기서 처리했으면 true
      const s = G.S, r = relicOf(it); if (it.type === 'D' && !cyc()) windT = 3.4;
      if (!r) { if (WD.sigils[it.type] && s.owned.includes(it.type)) { s.shards += 60; G.popup(UT.pile, UT.pile60); return true; } return false; }   // 앞 여정에서 이미 가진 문양
      if (r.kind === 'art') { snd('ability'); G.popup(tr(r.name), r.id === 'dew' ? tr('칼을 잠시 쉬었다가 [attack] 이슬 맺힌 칼로 넓게 베기') : tr('대시하는 동안 [attack] 베면서 스쳐 지나가기'), 6); }
      else if (r.kind === 'piece') { const n = count(s, 'piece'); if (n >= N_PIECE && !s.owned.includes('u3')) { s.owned.push('u3'); snd('ability'); G.popup(WD.sigils.u3.name, '문양이 하나로 이어졌다. 휴식처에서 달 수 있다', 6); } else G.popup(r.name, `문양 조각을 ${n}개 찾았다. 넷이면 하나가 된다`); }
      else if (r.kind === 'iron') { const n = count(s, 'iron'); G.popup(r.name, n > N_IRON ? '쇳조각은 충분하다. 결정 60개와 바꿨다' : n < N_IRON ? '하나 더 있으면 소인이 칼을 갈아 줄 것이다' : '두 개를 모았다. 소인이 칼을 갈아 줄 것이다'); if (n > N_IRON) s.shards += 60; }
      else { const n = count(s, 'old'); G.popup(r.name, n >= N_OLD ? '소인이 맡아 둔 소포가 있다고 한다' : '떠난 이의 물건이다. 기록장에 적어 두었다'); }
      return true;
    }
    // ── 창: 소포 보관소 · 새 여정 ──
    let win = null;
    function open(kind, ret = 'play') { win = { kind, sel: kind === 'shop' && win && win.kind === 'shop' ? win.sel : 0, ret, t: 0, no: 0, got: null }; G.mode = kind; for (const k in held) held[k] = false; P.vx = 0; snd(kind === 'shop' ? 'map' : 'gather'); if (kind === 'shop') { gr().seen = 1; } }
    function close() { const r = win ? win.ret : 'play'; for (const k of ['atkBuf', 'jumpBuf', 'dashBuf', 'skillBuf', 'shadeBuf']) P[k] = 0; G.mode = r; snd('map'); G.save(); }
    function act(i) {
      win.sel = i; const r = shopTake(G.S, i); gr(); if (!r) { win.no = 0.4; snd(shopState(G.S)[i].state === 'sold' ? 'tick' : 'deny'); return; }
      win.got = { i, t: 0 }; snd(r === 'bought' ? 'quest' : 'item'); G.save();
    }
    const use = (...a) => a.some(k => G.consume(k));
    function menu() {
      if (G.mode !== 'shop' && G.mode !== 'cycle') return false; if (!win) { G.mode = 'play'; return true; }
      const d = 1 / 60; win.t += d; win.no = Math.max(0, win.no - d); if (win.got) win.got.t += d; if (win.t < 0.15) { for (const k in G.pressed) G.pressed[k] = false; return true; }
      if (use('pause', 'dash') || (win.kind === 'shop' && use('attack'))) { close(); return true; }
      if (win.kind === 'cycle') { const O = cycOpts(), n = O.length, d = use('left', 'up') ? n - 1 : use('right', 'down') ? 1 : 0; if (d) { win.sel = (win.sel + d) % n; snd('tick'); } if (use('jump', 'confirm', 'attack')) O[win.sel].act(); return true; }
      const n = GOODS.length; let i = win.sel; if (use('left')) i = i % COLS ? i - 1 : Math.min(n - 1, i + COLS - 1); if (use('right')) i = i % COLS < COLS - 1 && i < n - 1 ? i + 1 : i - i % COLS; if (use('up', 'down')) i = i + COLS < n ? i + COLS : i % COLS; if (i !== win.sel) { win.sel = i; snd('tick'); }
      if (use('jump', 'confirm')) act(win.sel); return true;
    }
    // ── 새 여정 ──
    const KEEP = ['owned', 'golden', 'nail', 'perfect', 'rush', 'scarfOff', 'deaths', 'time', 'endTime', 'endDeaths', 'diffMin', 'dash', 'claw'];
    function nextSave(s) {
      const n = G.newSave(), g = S1(s); for (const k of KEEP) if (s[k] !== undefined) n[k] = JSON.parse(JSON.stringify(s[k]));
      n.shards = Math.floor((s.shards || 0) / 2); const kept = { ...(g.kept || {}) }; for (const r of LIST) if (gotKey(s, r.key)) kept[r.key] = 1;
      n.grow = { shop: { ...(g.shop || {}) }, open: {}, kept, scarf: g.scarf || null, trail: g.trail || null, cycle: (g.cycle || 0) + 1 };
      let used = 0; const cap = 3 + (n.golden ? 1 : 0) + (n.grow.shop.slot ? 1 : 0); n.equipped = (s.equipped || []).filter(id => WD.sigils[id] && (used += WD.sigils[id].cost) <= cap || (WD.sigils[id] && (used -= WD.sigils[id].cost, false)));   // 매듭 고리는 다시 찾아야 하므로 넘치는 문양은 풀어 둠
      return n;
    }
    // 고를 것: 빈 저장 칸이 있으면 거기로 옮겨 떠날 수 있음 (지금 저장은 그 자리에 그대로 남음)
    const spare = () => { const p = window.PLATFORM; return p ? [1, 2, 3].find(n => n !== p.slot && !p.slotInfo(n)) : 0; };
    function cycOpts() { const e = spare(); return [{ s: tr(UT.cycNo), act: close }, ...(e ? [{ s: tr(UT.cycNew(e)), act: () => depart(e) }] : []), { s: tr(e ? UT.cycHere : UT.cycGo), act: () => depart() }]; }
    const cycLines = () => spare() && win.sel < 2 ? [UT.cycAgain, UT.cycSafe] : UT.cycL.slice(2);   // 이 칸에 덮어쓰는 것을 고르고 있으면 그 경고를 보여 줌
    function depart(to) { if (G.transition) return; snd('select'); if (to) G.save(); G.go(() => { win = null; if (to) window.PLATFORM.setSlot(to); G.start(nextSave(G.S)); G.intro(CYCLE.intro.map(([pic, text]) => ({ pic, text }))); }); }
    function vary(list) {   // 새 여정: 자리마다 다른 적, 셋에 하나는 둘이 함께
      skimmed.clear(); ledgeT = 0;   // 방이 바뀌면 스침 자국도 잊음
      if (!cyc()) return list; const map = SWAP[G.stageOf(G.room.id)] || {}, out = [];
      list.forEach((e, i) => {
        const x = Math.floor(cx(e) / T), y = Math.floor((e.y + e.h - 1) / T), to = i % 3 !== 2 && map[e.type], m = to ? G.makeEnemy(to, x, y) : e; m.hp = Math.ceil(m.hp * 1.5); out.push(m);
        if (i % 3 === 0 && GROUND.includes(e.type)) for (const d of [3, -3, 4, -4]) { const X = x + d, free = X > 2 && X < G.room.w - 3 && [0, 1].every(k => G.tile(X, y - k) === '.') && G.solid(X, y + 1) && G.solid(X + 1, y + 1) && G.solid(X - 1, y + 1); if (!free) continue; const t = G.makeEnemy(e.type, X, y); t.hp = Math.ceil(t.hp * 1.5); out.push(t); break; }
      });
      return out;
    }

    // ═════════════ 그림 ═════════════
    const sw = (t, a, b = 0) => Math.sin(t * a + b), C = () => G.ctx;
    const drop = (x, y, r, col = '#bdeeff') => { mass(poly([[x, y - r * 1.7], [x + r * 0.5, y - r * 0.7, x + r, y - r * 0.1, x + r, y + r * 0.3], [x + r, y + r * 1.4, x - r, y + r * 1.4, x - r, y + r * 0.3], [x - r, y - r * 0.1, x - r * 0.5, y - r * 0.7, x, y - r * 1.7]]), col, x - r, y - r * 1.7, r * 2, r * 3, { lw: 1.1, s: r * 0.5 }); dots('rgba(255,255,255,0.95)', [[x - r * 0.34, y, r * 0.24, 1.4]]); };
    const leafP = (l, w) => poly([[0, 0], [l * 0.25, -w, l * 0.7, -w, l, 0], [l * 0.7, w * 0.8, l * 0.25, w * 0.8, 0, 0]]);
    const at = (x, y, a, k, f) => { const c = C(); c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); f(); c.restore(); };
    const blade = (col = '#a8dc7a') => { mass(leafP(21, 5.2), col, 0, -5, 21, 10, { lw: 1.4, s: 1.8 }); strokes('rgba(255,255,235,0.8)', 0.9, () => { C().moveTo(2, 0); C().lineTo(18, 0); }); limb([[-6, 0], [1, 0]], 2.6, '#a87a54'); };
    const PIC = {
      dew: t => { at(-9, 9, -0.8, 0.95, () => blade('#a5e0c8')); drop(6 + sw(t, 2) * 0.6, 3, 3.6); drop(-1, -4, 2.2); },
      skim: t => { at(-8, 5, -0.36, 0.95, () => blade('#c6e87a')); for (const [y, l, a] of [[-6, 13, 0.9], [2, 9, 0.6], [9, 15, 0.8]]) strokes(`rgba(232,255,190,${a})`, 1.5, () => { const o = sw(t, 5, y) * 1.4; C().moveTo(-12 + o, y); C().lineTo(-12 + l + o, y - 2.4); }); },
      piece: (t, i = 0) => at(0, 0, i * Math.PI / 2, 1, () => { mass(poly([[1, -1], [1, -12], [11, -12, 12, -1], [8, -2.4], [6, 0.6], [1, -1]]), '#d9b280', 0, -12, 12, 13, { lw: 1.4, s: 1.6 }); strokes('#7a4a2c', 1.3, () => { C().moveTo(3, -8); C().bezierCurveTo(6, -10, 6, -4, 9, -6); }); }),
      iron: t => { mass(poly([[-10, 4], [-7, -7], [0, -10], [9, -5], [10, 4], [3, 9], [-5, 8]]), '#8795a8', -10, -10, 20, 19, { lw: 1.5, s: 2.4 }); strokes('rgba(230,240,255,0.85)', 1, () => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.2, c = C(); c.moveTo(-Math.cos(a) * 5, -Math.sin(a) * 5); c.lineTo(Math.cos(a) * 5, Math.sin(a) * 5); } }); dots('#fff', [[0, 0, 1.6 + sw(t, 3) * 0.3]]); },
      o1: () => { at(0, 0, 0.72, 1, () => { limb([[0, 12], [0, -9]], 4.2, '#b07a4c'); strokes('rgba(255,240,205,0.85)', 1.2, () => { C().moveTo(-1.4, 7); C().lineTo(-1.4, -4); }); mass(poly([[-10, -7], [-2, -13, 6, -10], [3, -6, -10, -7]]), '#8a94a4', -10, -13, 16, 7, { lw: 1.4, s: 1.4 }); }); },
      o2: () => { for (const [x, y, c] of [[-4, 3, '#d9a94e'], [4.4, -2.6, '#f0c96a']]) { mass(ell(x, y, 7, 7), c, x - 7, y - 7, 14, 14, { lw: 1.4, s: 2 }); strokes('rgba(90,50,20,0.75)', 1.2, () => { C().moveTo(x - 3.4, y + 1.4); C().quadraticCurveTo(x, y + 4, x + 3.4, y + 1.4); C().moveTo(x, y + 1.6); C().lineTo(x, y - 3.4); C().lineTo(x + 2.8, y); }); } },
      o3: t => at(0, -11, sw(t, 1.8) * 0.24, 1, () => { strokes(INK, 3.4, () => { C().moveTo(0, 0); C().lineTo(0, 14); }); strokes('#c8b48a', 1.6, () => { C().moveTo(0, 0); C().lineTo(0, 14); }); mass(ell(0, 16, 5.6, 6.2), '#c79a52', -5.6, 10, 11, 12, { lw: 1.4, s: 1.9 }); }),
      o4: () => { for (const [w, c] of [[4.4, INK], [2.4, '#e07a5c']]) strokes(c, w, () => { const q = C(); q.moveTo(-1, 1); q.bezierCurveTo(-16, -10, -10, 8, 0, 1); q.bezierCurveTo(10, -10, 15, 7, 1, 1); q.moveTo(-1, 2); q.lineTo(-7, 11); q.moveTo(1, 2); q.lineTo(8, 10); }); for (const d of [-2.2, 0, 2.2]) limb([[d, -2.4], [d, 4]], 1.6, '#f0a082'); },
      o5: () => { mass(poly([[-8, -6], [8, -6], [8, 9, 0, 9], [-8, 9, -8, -6]]), '#cfa58a', -8, -6, 16, 15, { lw: 1.5, s: 2.2 }); dots('#5a3a30', [[0, -6, 7, 0.3]]); dots('rgba(110,66,50,0.55)', [[-3, 1, 1.8, 1.3], [1, 2.6, 1.8, 1.3], [4.6, 0.6, 1.6, 1.3]]); },
      o6: () => { mass(poly([[-11, -8], [-3.6, -6], [3.6, -9], [11, -6], [11, 8], [3.6, 5.6], [-3.6, 8.6], [-11, 6]]), '#e8dcc0', -11, -9, 22, 18, { lw: 1.4, s: 1.8 }); strokes('rgba(70,80,140,0.8)', 0.9, () => { const c = C(); c.moveTo(-8, 2); c.lineTo(-5, -3); c.lineTo(0, 0); c.lineTo(3, -4); }); dots('#4a5aa8', [[-8, 2, 1.3], [-5, -3, 1.5], [0, 0, 1.3], [3, -4, 1.6]]); strokes('rgba(70,80,140,0.45)', 0.8, () => { C().rect(5.6, -3, 3.6, 7); }); },
      o7: t => { mass(poly([[-10, -1], [-9, 9, 0, 9.6], [9, 9, 10, -1], [0, 2.4, -10, -1]]), '#9a7a5a', -10, -1, 20, 11, { lw: 1.4, s: 2 }); for (const [x, y, a] of [[-5, -1, 0.3], [0, -2.6, -0.4], [5, -1, 0.7], [-2, 0.6, 1]]) at(x, y, a, 1, () => mass(ell(0, 0, 2.9, 1.8), '#e8d09a', -3, -2, 6, 4, { lw: 1, s: 0.7 })); strokes('#8fd06a', 1.5, () => { C().moveTo(0, -4); C().quadraticCurveTo(-0.6, -8, 1 + sw(t, 1.6), -11); }); dots('#b8f08a', [[2.6 + sw(t, 1.6), -11, 2.1, 0.6]]); },
      reach: () => { at(-12, 9, -0.66, 1.16, () => blade('#c8ec8a')); strokes('rgba(90,120,60,0.8)', 1.2, () => { C().setLineDash([2.4, 2.4]); C().moveTo(6, -4); C().lineTo(12, -9); }); C().setLineDash([]); },
      blade: () => { mass(poly([[-12, 4], [-9, 1], [11, 1], [12, 5], [10, 9], [-10, 9]]), '#8d99a6', -12, 1, 24, 8, { lw: 1.4, s: 1.8 }); at(-9, 0, -0.5, 1, () => blade('#ffe08a')); dots('#fff', [[10, -7, 1.6], [6, -10, 1]]); },
      dewUp: t => { mass(poly([[-3, -6], [-3, -10], [3, -10], [3, -6], [9, -3, 8, 5], [8, 10, 0, 10], [-8, 10, -8, 5], [-9, -3, -3, -6]]), '#bfe6f2', -8, -10, 16, 20, { lw: 1.5, s: 2.4 }); mass(ell(0, -11, 3.8, 2.4), '#b07a4c', -4, -13, 8, 5, { lw: 1.2, s: 0.8 }); drop(0, 4 + sw(t, 1.6) * 0.8, 2.6, '#7fd0f2'); },
      skimUp: () => { mass(poly([[-11, -7], [0, -11, 10, -7], [12, 0, 10, 8], [0, 5, -10, 9], [-8, 0, -11, -7]]), '#f0dfa8', -11, -10, 22, 19, { lw: 1.4, s: 2 }); strokes('rgba(190,130,50,0.6)', 1.1, () => { for (const y of [-4, 0, 4]) { C().moveTo(-7, y); C().quadraticCurveTo(0, y - 3, 7, y - 0.6); } }); },
      slot: () => { for (const [w, c] of [[4, INK], [2, '#d9b280']]) strokes(c, w, () => { C().arc(0, -3, 8, 2.4, 7.0); }); limb([[-5.4, 3], [-2, 10]], 1.8, '#d9b280'); limb([[5.4, 3], [2, 10]], 1.8, '#d9b280'); strokes(gold, 1.5, () => { C().setLineDash([2.6, 2.4]); C().arc(0, -3, 4, 0, 7); }); C().setLineDash([]); },
      map: () => { mass(poly([[-12, -7], [-4, -10], [4, -7], [12, -10], [12, 7], [4, 10], [-4, 7], [-12, 10]]), '#efe2bc', -12, -10, 24, 20, { lw: 1.4, s: 1.8 }); strokes('rgba(120,70,40,0.75)', 1.3, () => { C().setLineDash([2.4, 2.2]); C().moveTo(-8, 4); C().quadraticCurveTo(-2, -5, 6, 2); }); C().setLineDash([]); strokes('#d0523c', 1.8, () => { C().moveTo(5, -4); C().lineTo(9, 0); C().moveTo(9, -4); C().lineTo(5, 0); }); },
      moon: () => powder('#dfe7ff', '#8fa6ff'), fire: () => powder('#ffc48a', '#ff7a48'),
      red: t => cloth('#ef6f52', t), blue: t => cloth('#6d8df0', t), pink: t => cloth('#ff9fc0', t), spring: t => cloth(spring(t), t),
    };
    const powder = (a, b) => { mass(poly([[-9, 0], [9, 0], [7, 9, 0, 9.6], [-7, 9, -9, 0]]), '#7d5a48', -9, 0, 18, 10, { lw: 1.4, s: 1.8 }); mass(poly([[-8.4, 0], [-3, -8, 1, -9], [5, -7, 8.4, 0], [0, 2.6, -8.4, 0]]), a, -8, -9, 17, 11, { lw: 1.3, s: 1.8 }); dots(b, [[5, -10, 1.4], [-6, -8, 1.1], [9, -5, 1]]); };
    // 접어 놓은 목도리: 띠를 세 겹으로 접고 한쪽 끝을 늘어뜨림. 나그네 것과 같은 줄무늬와 갈라진 끝
    const cloth = (col, t) => {
      const c = C(), dk = window.ART.mix(col, '#1c1420', 0.38), lt = window.ART.mix(col, '#fff2dc', 0.62), f = sw(t, 2) * 0.8, edge = p => { p(); c.strokeStyle = 'rgba(40,18,26,0.62)'; c.lineWidth = 1; c.lineJoin = 'round'; c.stroke(); };
      const tail = poly([[4, 2], [9, 3, 11, 8 + f], [13, 12 + f], [8.6, 10.4 + f], [5.4, 13.4 + f], [5, 8, 0, 6]]); tail(); c.fillStyle = dk; c.fill(); edge(tail); strokes(lt, 1.3, () => { c.moveTo(4.6, 7); c.lineTo(10, 5.6); c.moveTo(6, 10.4 + f * 0.6); c.lineTo(11, 8.6 + f * 0.6); });
      for (let i = 0; i < 3; i++) { const y = 4 - i * 4.6, x = i * 0.9 - 1, p = poly([[x - 12, y], [x - 13, y - 5, x - 8, y - 5.2], [x + 8, y - 5.8], [x + 13.4, y - 5.4, x + 12, y - 0.4], [x + 11, y + 1.4, x + 6, y + 1], [x - 8, y + 1.6], [x - 11.6, y + 1.8, x - 12, y]]); p(); c.fillStyle = i === 1 ? window.ART.mix(col, '#1c1420', 0.14) : col; c.fill(); c.save(); p(); c.clip(); strokes(lt, 1.5, () => { for (const q of [-7, 6]) { c.moveTo(x + q, y + 2); c.lineTo(x + q + 0.8, y - 6); } }); strokes(dk, 1.2, () => { c.moveTo(x - 12, y + 0.8); c.lineTo(x + 12, y + 0.4); }); c.restore(); edge(p); }
    };
    const spring = t => { const L = ['#ffb35a', '#ffd86a', '#a8e08a', '#7fd8e0', '#a9b4ff', '#ffa8c8'], q = (t * 0.35) % L.length, i = Math.floor(q); return window.ART.mix(L[i], L[(i + 1) % L.length], q - i); };
    const pic = (r, t) => r.kind === 'piece' ? (() => { const i = +r.id[1] - 1, a = i * Math.PI / 2 - Math.PI / 4; at(-Math.cos(a) * 8.4, -Math.sin(a) * 8.4, 0, 1, () => PIC.piece(t, i)); })() : r.kind === 'iron' ? PIC.iron(t) : PIC[r.id](t);
    function glyph(id) {   // 새 문양의 그림
      const c = C(); if (id === 'u1') { for (const [x, y, k] of [[-6, 6, 0.6], [-1, 1, 0.8], [5, -5, 1]]) { c.beginPath(); c.arc(x, y, 5 * k, -2.2, 0.9); c.stroke(); } }
      else if (id === 'u2') { c.beginPath(); c.moveTo(-3, -4); c.bezierCurveTo(-11, 2, -7, 9, 0, 9); c.bezierCurveTo(7, 9, 11, 2, 3, -4); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-3, -4); c.quadraticCurveTo(-6, -9, -1, -8.4); c.quadraticCurveTo(5, -9, 3, -4); c.stroke(); c.strokeStyle = 'rgba(20,14,8,0.75)'; c.beginPath(); c.moveTo(-4.4, -2.6); c.quadraticCurveTo(0, -0.6, 4.4, -2.6); c.moveTo(1, -1.6); c.lineTo(3, 4); c.stroke(); }
      else if (id === 'u3') { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 6.6 + Math.sin(a * 6) * 1.6; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(r, 0); } c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill(); }
    }
    function drawItem(it) {   // 바닥에 놓인 것. 그렸으면 true
      const r = relicOf(it); if (!r) return false; const c = C(), t = it.t, shut = locked(it), y = it.y + 9 + (shut ? 0 : sw(t, 2.2) * 2.5), col = r.kind === 'art' ? (r.id === 'dew' ? '#bff0ff' : '#d8ff9a') : r.kind === 'iron' ? '#cfe0ff' : r.kind === 'piece' ? '#ffd8a0' : '#ffc8b0';
      c.save(); c.translate(it.x + 8, y); halo(shut ? 26 : r.kind === 'art' ? 40 : 30, shut ? (r.lock === 'dew' ? '#9fe0ff' : '#b8f08a') : col, 0.42); if (!shut) for (let i = 0; i < 5; i++) { const a = t * 0.9 + i * 1.257; dots(hexA(col, 0.45 + 0.4 * sw(t, 3, i)), [[Math.cos(a) * 17, Math.sin(a) * 12, 1.2]]); }
      if (shut) { it.shut = Math.max(0, (it.shut || 0) - 0.016); c.rotate(Math.sin(it.shut * 50) * it.shut * 0.4); const dewy = r.lock === 'dew', B = dewy ? ['#5b86c8', '#7fb0e6', '#a5d4f6'] : ['#4f7d3e', '#74a852', '#a2cf6c'], br = 1 + sw(t, 1.6) * 0.03; c.scale(br, br);
        for (const [a, k, w] of [[-0.62, 0, 1], [0.62, 0, 1], [-0.3, 1, 1], [0.3, 1, 1], [0, 2, 1.1]]) at(0, 12, a - Math.PI / 2, 1, () => mass(leafP(26 * w, 6.4), B[k], 0, -6, 26, 12, { lw: 1.4, s: 2 }));
        if (dewy) { drop(-6, 2, 1.8); drop(5, 6, 2.2); drop(0, -8, 1.7); } else for (const [y0, d] of [[-4, 1], [3, -1]]) for (const [w, q] of [[3.6, INK], [1.8, '#d9c07a']]) strokes(q, w, () => { c.moveTo(-9, y0 - d * 2.4); c.quadraticCurveTo(0, y0 + 4, 9, y0 + d * 2.4); }); }
      else { c.scale(r.kind === 'art' ? 1.2 : 1, r.kind === 'art' ? 1.2 : 1); pic(r, t); } c.restore(); return true;
    }
    // 칼자국. 이슬: 물방울이 맺힌 넓은 호, 스침: 지나온 길을 따라 난 긴 잎 자국
    function drawWorld(t) {
      const c = C(), tc = TRAIL[S1(G.S).trail];
      for (const f of fx) { const q = f.t / f.max, a = Math.min(1, (1 - q) * 1.8);
        if (f.kind === 'dew') {
          const R = 84 + REACH(), e = 1 - (1 - Math.min(1, q / 0.5)) ** 2, tail = -1.35, lead = tail + e * 2.75; c.save(); c.translate(cx(P), cy(P) + (f.dir === 'down' ? -6 : 0)); c.scale(f.d, 1); if (f.dir !== 'side') c.rotate(f.dir === 'up' ? -Math.PI / 2 : Math.PI / 2); else c.translate(-7, 0);
          const arc = (w, pw, col) => { c.beginPath(); for (let i = 0; i <= 44; i++) { const z = tail + (lead - tail) * i / 44; c.lineTo(Math.cos(z) * R, Math.sin(z) * R * 0.92); } for (let i = 44; i >= 0; i--) { const u = i / 44, z = tail + (lead - tail) * u, r = R - w * Math.pow(u, pw) * Math.sqrt(1 - u ** 7); c.lineTo(Math.cos(z) * r, Math.sin(z) * r * 0.92); } c.closePath(); c.fillStyle = col; c.fill(); };
          arc(40, 0.7, `rgba(${tc ? tc[0] : '120,214,236'},${0.34 * a})`); arc(26, 1.1, `rgba(${tc ? tc[2] : '176,240,236'},${0.62 * a})`); arc(12, 1.6, `rgba(${tc ? tc[1] : '244,255,250'},${0.96 * a})`);
          for (let i = 0; i < 9; i++) { const z = tail + (i + 0.5) / 9 * 2.7; if (z > lead) continue; const r = R + 3 + q * (10 + i % 3 * 9), s = 1.4 + i % 3 * 0.8; dots(`rgba(230,252,255,${a})`, [[Math.cos(z) * r, Math.sin(z) * r * 0.92 + q * q * 10, s]]); } c.restore();
        } else {
          const x0 = f.x0 + (f.x1 - f.x0) * Math.max(0, q - 0.35) * 1.2, L = Math.abs(f.x1 - x0), w = 17 * (1 - q * 0.8); c.save(); c.translate(x0, f.y); c.scale(f.d, 1);
          const leaf = (k, col, y = 0) => { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(L * 0.4, y - w * k, L * 0.8, y - w * k, L, y); c.bezierCurveTo(L * 0.8, y + w * k * 0.7, L * 0.4, y + w * k * 0.7, 0, y); c.fillStyle = col; c.fill(); };
          leaf(1, `rgba(${tc ? tc[0] : '150,214,96'},${0.42 * a})`); leaf(0.56, `rgba(${tc ? tc[2] : '206,248,140'},${0.75 * a})`); leaf(0.2, `rgba(${tc ? tc[1] : '252,255,232'},${0.96 * a})`);
          for (const [y, u] of [[-13, 0.15], [12, 0.3], [-20, 0.4]]) strokes(`rgba(${tc ? tc[2] : '222,255,170'},${0.6 * a})`, 1.6, () => { c.moveTo(L * u, y * (1 - q * 0.4)); c.lineTo(L * (u + 0.42), y * 0.7 * (1 - q * 0.4)); }); c.restore();
        } }
      // 맺히는 이슬: 등 뒤 칼 둘레에 방울이 하나씩, 다 맺히면 반짝
      if (art('dew') && !P.dead && dew > 0.25 && P.atkT <= 0 && G.mode === 'play') { const k = dew / DEW(), x = cx(P) - P.face * 11, y = P.y + 10, n = Math.min(3, Math.floor(k * 3)); if (k >= 1) { c.save(); c.translate(x, y + 2); halo(17, '#aeeeff', 0.4 + 0.12 * sw(t, 4)); c.restore(); }
        for (let i = 0; i < n; i++) { const a = t * 1.6 + i * 2.1, s = k >= 1 ? 2.3 : 1.7; drop(x + Math.cos(a) * 6, y + 3 + Math.sin(a) * 7, s * 0.8, '#c8f4ff'); } if (k >= 1) { const z = (t * 0.9) % 1; strokes(`rgba(255,255,255,${0.9 * Math.sin(z * Math.PI)})`, 1.2, () => { const r = 6 * Math.sin(z * Math.PI); c.moveTo(x - r, y - 7); c.lineTo(x + r, y - 7); c.moveTo(x, y - 7 - r); c.lineTo(x, y - 7 + r); }); } }
    }
    // ── 창 그리기 ──
    const put = (s, x, y, size, col, font = G.FONT, align = 'left', mw) => { const c = C(); c.font = `${size}px ${font}`; c.textAlign = align; c.fillStyle = col; mw ? c.fillText(s, x, y, mw) : c.fillText(s, x, y); return Math.min(mw || 1e9, c.measureText(s).width); };
    const block = (s, x, y, size, col, w, lh = 1.5) => { const c = C(); c.font = `${size}px ${G.FONT}`; c.textAlign = 'left'; c.fillStyle = col; const L = G.wrap(tr(s), w); L.forEach((v, i) => c.fillText(v, x, y + i * size * lh)); return y + L.length * size * lh; };
    const gem = (x, y, s = 4.5) => { const c = C(); c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = gold; c.fillRect(-s, -s, s * 2, s * 2); c.restore(); };
    // 소인의 좌판: 땅에 편 보자기 위에 물건을 늘어놓고, 고른 것 하나만 등불 아래로 들어 올려 이름과 값과 한마디를 적음. 이 함수만 바꾸면 갈아입힐 수 있음 (자료는 shopState, 누르기는 pick·act)
    // 자리는 손으로 늘어놓은 듯 조금씩 어긋나고, 목도리 넷은 오른쪽에 한 무더기로 겹쳐 둔다
    const HEAP = [[622, 330, -0.1], [688, 306, 0.13], [748, 337, -0.05], [816, 311, 0.1]], SET = [[-6, 5], [8, -7], [-3, 8], [9, 2], [-9, -5], [4, 9], [-5, -4], [6, 6], [-10, -6], [7, 4]];
    const spot = i => { if (GOODS[i].wear === 'scarf') { const [x, y, a] = HEAP[i - GOODS.length + 4]; return { x, y, a, k: 2.35, w: 64 }; } const row = Math.floor(i / COLS), q = i % COLS - (COLS - 1) / 2, d = SET[i % SET.length]; return { x: 480 + q * (row ? 116 : 104) + (row ? 0 : 6) + d[0], y: (row ? 318 : 226) + d[1], a: Math.sin(i * 1.7 + 0.6) * 0.14, k: row ? 2.2 : 1.9, w: 100 }; };
    let night = null;
    function ground() {   // 어두운 땅과 바느질한 보자기 (한 번만 그려 둠)
      if (night) return night; const Z = 2, q = document.createElement('canvas'); q.width = 960 * Z; q.height = 540 * Z; night = q; const g = q.getContext('2d'); g.scale(Z, Z); const rnd = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
      const bg = g.createLinearGradient(0, 0, 0, 540); bg.addColorStop(0, '#0a1618'); bg.addColorStop(0.34, '#142a29'); bg.addColorStop(0.36, '#1c2a22'); bg.addColorStop(1, '#0a1110'); g.fillStyle = bg; g.fillRect(0, 0, 960, 540);
      for (let i = 0; i < 13; i++) { const x = 30 + i * 76 + rnd(i + 70) * 40, h = 70 + rnd(i + 80) * 90, w = 16 + rnd(i + 88) * 22; g.fillStyle = `rgba(28,62,60,${0.35 + rnd(i) * 0.3})`; g.beginPath(); g.moveTo(x - 4, 196); g.lineTo(x - 3, 196 - h); g.lineTo(x + 3, 196 - h); g.lineTo(x + 5, 196); g.fill(); g.beginPath(); g.moveTo(x - w, 200 - h); g.bezierCurveTo(x - w * 0.8, 196 - h - w * 1.3, x + w * 0.8, 196 - h - w * 1.3, x + w, 200 - h); g.quadraticCurveTo(x, 206 - h, x - w, 200 - h); g.fill(); }   // 먼 버섯들
      for (let i = 0; i < 90; i++) { const x = rnd(i) * 960, h = 6 + rnd(i + 200) * 18; g.strokeStyle = `rgba(${90 + rnd(i + 7) * 40},150,110,0.35)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 196); g.quadraticCurveTo(x, 190 - h * 0.5, x + (rnd(i + 3) - 0.5) * 12, 194 - h); g.stroke(); }
      const cloth = o => { g.beginPath(); g.moveTo(104 - o, 178 + o * 0.2); g.bezierCurveTo(300, 168, 660, 186, 862 + o, 176); g.bezierCurveTo(880 + o, 240, 906 + o, 320, 928 + o, 384 + o); g.bezierCurveTo(700, 402 + o, 640, 378 + o, 470, 394 + o); g.bezierCurveTo(300, 404 + o, 200, 380 + o, 34 - o, 392 + o); g.bezierCurveTo(60 - o, 320, 88 - o, 250, 104 - o, 178); g.closePath(); };
      g.save(); g.translate(0, 7); cloth(3); g.fillStyle = 'rgba(0,0,0,0.45)'; g.filter = 'blur(5px)'; g.fill(); g.restore(); cloth(0); const cg = g.createLinearGradient(0, 170, 0, 400); cg.addColorStop(0, '#5a3b46'); cg.addColorStop(0.5, '#7d4a4c'); cg.addColorStop(1, '#5e3640'); g.fillStyle = cg; g.fill();
      g.save(); cloth(0); g.clip(); const TC = ['rgba(214,150,96,0.16)', 'rgba(60,34,60,0.28)', 'rgba(120,160,130,0.14)']; for (let i = 0; i < 9; i++) { g.fillStyle = TC[i % 3]; g.beginPath(); const x = rnd(i + 31) * 900, y = 180 + rnd(i + 61) * 170, w = 60 + rnd(i + 90) * 90; g.moveTo(x, y); g.lineTo(x + w, y - 8 + rnd(i) * 14); g.lineTo(x + w - 6, y + 58); g.lineTo(x - 6, y + 62 - rnd(i + 4) * 12); g.closePath(); g.fill(); g.setLineDash([5, 5]); g.strokeStyle = 'rgba(240,214,170,0.22)'; g.lineWidth = 1.2; g.stroke(); }
      g.setLineDash([]); for (let i = 0; i < 26; i++) { g.strokeStyle = i % 2 ? 'rgba(255,220,190,0.05)' : 'rgba(20,8,20,0.12)'; g.lineWidth = 6 + rnd(i) * 16; g.beginPath(); const x = rnd(i + 12) * 960; g.moveTo(x, 170); g.quadraticCurveTo(x + (rnd(i + 5) - 0.5) * 90, 280, x + (rnd(i + 6) - 0.5) * 160, 410); g.stroke(); } g.restore();
      g.save(); g.setLineDash([7, 6]); g.strokeStyle = 'rgba(240,214,170,0.42)'; g.lineWidth = 1.6; cloth(-9); g.stroke(); g.restore(); return q;
    }
    function drawShop(view, w, t) {
      const c = C(), q = view[w.sel], sh = w.no > 0 ? Math.sin(w.no * 60) * 6 * w.no : 0; c.drawImage(ground(), 0, 0, 960, 540);
      G.figure('post', 150, 186, 2.7, t, { bow: w.got && w.got.t < 1 ? Math.sin(w.got.t * Math.PI) * 0.8 : 0 });
      const p = spot(w.sel); c.save(); c.translate(p.x, p.y - 20); halo(92, '#ffd89a', 0.34); c.restore();
      view.forEach((g, i) => {
        const o = spot(i), on = i === w.sel, up = on ? 20 + sw(t, 2.4) * 2 : 0, gone = g.state === 'sold', k = o.k * (on ? 1.18 : 1), seed = i * 1.7;
        dots(`rgba(16,6,14,${0.5 - up * 0.008})`, [[o.x, o.y + (on ? 21 : 17), 26 - up * 0.3, 0.26]]);
        if (gone) { c.save(); c.translate(o.x, o.y + 12); c.rotate(Math.sin(seed) * 0.2); mass(poly([[-22, -6], [-4, -11, 21, -7], [18, 2, 24, 8], [0, 13, -21, 9], [-17, 1, -22, -6]]), '#b99a72', -22, -10, 45, 22, { lw: 1.3, s: 2 }); strokes('rgba(120,70,50,0.7)', 1.6, () => { c.moveTo(-2, -9); c.quadraticCurveTo(3, 0, 0, 11); c.moveTo(-20, 1); c.quadraticCurveTo(0, -3, 21, 1); }); c.restore(); }   // 풀어 간 포장지만 남음
        else { c.save(); c.translate(o.x + (on ? sh : 0), o.y - up); c.rotate(on ? 0 : o.a); c.scale(k, k); if (g.state === 'locked') c.globalAlpha = 0.5; g.sigil ? G.amulet(0, 0, 12, g.id, {}) : PIC[g.id](on ? t : 0.6); c.restore(); if (g.state === 'worn') { c.save(); c.translate(o.x + 22, o.y - up - 20); c.rotate(0.4); limb([[0, 0], [2, 9]], 2.2, '#e9dcae'); mass(ell(0, -3, 4.4, 4.4), '#e86f52', -4, -7, 9, 9, { lw: 1.2, s: 1.2 }); c.restore(); } }   // 지금 쓰는 것에는 빨간 핀
        G.zone(o.x - o.w / 2, o.y - 44, o.w, 84, () => { if (!win) return; if (win.sel === i) act(i); else { win.sel = i; snd('tick'); } }, () => { if (win && win.sel !== i && !G.TOUCH) { win.sel = i; snd('tick'); } });
      });
      // 고른 것 하나: 이름, 값, 한 문장
      put(tr(q.name), 480, 440, 31, '#fff6df', G.DISPLAY, 'center', 620); const even = (s, z) => { c.font = `18px ${G.FONT}`; return G.wrap(tr(s), z); }, L = even(q.say, 720); L.forEach((v, i) => put(v, 480, 472 + i * 25, 18, q.state === 'locked' ? '#d9b7a0' : '#d9d2bb', G.FONT, 'center'));
      if (q.price) { const v = String(q.price), y = p.y + 40, tw = 74, x = p.x; c.save(); c.translate(x + sh, y - 4); c.rotate(-0.05); mass(poly([[-tw / 2, -12], [tw / 2 - 8, -13], [tw / 2, 0], [tw / 2 - 9, 13], [-tw / 2, 12]]), q.state === 'short' ? '#c9a08c' : '#efe0b8', -tw / 2, -13, tw, 26, { lw: 1.4, s: 2 }); gem(-17, 0, 4.2); put(v, 9, 6, 18, q.state === 'short' ? '#7a2c22' : '#3a281c', G.FONT, 'center'); c.restore(); }
      const verb = q.state === 'ready' ? UT.take : q.state === 'own' ? (q.wear === 'scarf' ? UT.wear : UT.dust) : q.state === 'worn' ? (q.wear === 'scarf' ? UT.off : UT.wipe) : '', cw = put(String(G.S.shards), 44, 33, 20, bone); gem(28, 26, 4.5);
      if (q.state === 'short') put(tr(UT.short(q.price - G.S.shards)), 58 + cw, 32, 15, '#e0a490');
      if (G.TOUCH) { window.UIK.close(close); if (verb) word(tr(verb), 872, 512, () => win && act(win.sel), true); } else G.hints([...(verb ? [[G.sys('ok'), tr(verb)]] : []), [G.sys('back'), tr(UT.close), close]], 480, 522, dim);
    }
    // 글씨만으로 된 단추: 밑에 실 한 줄
    function word(s, x, y, act2, strong) { const c = C(), w = put(s, x, y, 24, strong ? '#fff' : bone, G.DISPLAY, 'center'); strokes(strong ? gold : 'rgba(236,228,204,0.4)', 1.6, () => { c.moveTo(x - w / 2 - 6, y + 9); c.quadraticCurveTo(x, y + 13, x + w / 2 + 6, y + 8); }); G.zone(x - 64, y - 36, 128, 56, act2); return w; }
    function drawCycle(t) {   // 생김새는 src/ui.js의 UIK.cycle
      const c = C(), O = cycOpts(), z = (k, f) => () => { c.save(); c.scale(k, k); f(); c.restore(); }, some = G.S.owned.filter(id => !WD.sigils[id].cost || true).slice(0, 1), rel = LIST.find(r => gotKey(G.S, r.key) && r.kind === 'old');
      window.UIK.cycle({ t, title: tr(UT.cycT), keepT: tr(UT.cycK), keep: tr(UT.cycL[0]), leaveT: tr(UT.cycV), leave: tr(UT.cycL[1]), lines: cycLines().map(tr), sel: win.sel, opts: O.map(o => o.s),
        kept: [z(1.7, () => at(-10, 8, -0.7, 1, () => blade('#a5e06a'))), some.length ? z(1.1, () => G.amulet(0, 0, 14, some[0], {})) : null, z(1.7, rel ? () => pic(rel, 0.6) : () => PIC.o3(0.6)), z(1.6, () => PIC.moon())],
        left: [z(1.9, () => PIC.map())], act: i => { if (win) O[i].act(); }, hover: i => { if (win && win.sel !== i) { win.sel = i; snd('tick'); } } });
    }
    const relics = { n: LIST.length, cols: 8, get name() { return UT.tab; },
      draw({ X, Y, W, H, top, sel, pick, t }) {   // 종이에 붉은 먹으로 그은 줄 위의 물건들. 못 찾은 것은 물건이 눌려 있던 옅은 자국만. 쇳조각은 한자리에 겹치고 곁에 몇 개인지
        const c = C(), s = G.S, ink = window.UIK.inkOf, hot = window.UIK.INK.hot, put0 = (a, x, y, z, ...r) => put(a, x, y, z * G.textK(z), ...r), block0 = (a, x, y, z, ...r) => block(a, x, y, z * G.textK(z), ...r), iron = LIST.filter(r => r.kind === 'iron'), nIron = iron.filter(r => gotKey(s, r.key)).length; { const put = (a, x, y, z, col, ...r) => put0(a, x, y, z, ink(col), ...r), block = (a, x, y, z, col, ...r) => block0(a, x, y, z, ink(col), ...r);
        for (const y of [top + 94, top + 198]) { c.strokeStyle = 'rgba(156,47,28,0.62)'; c.lineCap = 'round'; for (const [d, w] of [[0, 2.4], [1.4, 1.1]]) { c.lineWidth = w; c.beginPath(); c.moveTo(X + 34, y + d); c.bezierCurveTo(X + W * 0.3, y - 3 + d, X + W * 0.6, y + 4 - d, X + W - 36, y - 1 + d); c.stroke(); } }
        LIST.forEach((r, i) => { const x = X + 32 + (i % 8) * 101.5 + 47 + [0, 5, -4, 3, -6, 2, 6, -3][i % 8], y = top + Math.floor(i / 8) * 104 + 62, on = sel === i, g = gotKey(s, r.key), heap = r.kind === 'iron' && nIron > 1, first = heap && iron.find(q => gotKey(s, q.key)) === r;
          c.save(); c.translate(x, y); c.rotate(((i * 37) % 11 - 5) * 0.022);
          if (heap && g && !first) { if (on) { c.strokeStyle = hot; c.lineWidth = 1.8; c.beginPath(); c.arc(0, 6, 15, 0.3, 6.1); c.stroke(); } }   // 무더기로 옮겨 놓은 자리
          else if (g) { if (first) for (const [dx, dy] of [[-15, 4], [13, 6]].slice(0, nIron - 1)) { c.save(); c.translate(dx, dy); c.scale(1.5, 1.5); PIC.iron(0.6); c.restore(); } c.scale(2.1, 2.1); pic(r, on ? t : 0.6); }
          else { c.save(); c.scale(2, 2); c.globalAlpha *= on ? 0.3 : 0.15; c.fillStyle = on ? hot : '#2b1a18'; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = 7.5 + ((i * 7 + k * 5) % 4) * 1.3; c.lineTo(Math.cos(a) * q, 1 + Math.sin(a) * q * 0.9); } c.closePath(); c.fill(); c.restore(); }
          c.restore(); if (first) put(`× ${nIron}`, x + 30, y - 18, 16, '#fff'); if (on) { c.strokeStyle = hot; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 30, y + 37); c.quadraticCurveTo(x, y + 42, x + 31, y + 36); c.stroke(); window.UIK.mark(x - 40, y + 14, 'paper', 16); }
          G.zone(x - 49, y - 50, 98, 92, () => pick(i)); });
        const r = LIST[sel], g = gotKey(s, r.key), y = top + 240; if (g) put(tr(r.name), X + 36, y, 28, '#fff', G.DISPLAY); put(tr(UT.kinds[r.kind]), X + W - 38, y - 4, 16, '#ffdf9a', G.FONT, 'right'); if (g) { const y1 = block(r.desc, X + 36, y + 34, 18, bone, W - 74); put(`${tr(UT.where)}   ${tr(WD.rooms[r.room].name)}`, X + 36, y1 + 8, 15, dim); } else put(tr(UT.none), X + 36, y, 18, dim);
        put(`${count(s)} / ${LIST.length}`, X + W - 38, Y + H - 24, 16, dim, G.FONT, 'right'); }
      } };
    // 소문 지도: 안 가 본 방의 자리와 남은 물건 수
    function map(R, ids, time) {
      if (!bought('map')) return; const c = C(), s = G.S; for (const id of ids) { if (s.visited[id]) continue; const r = R(id), left = WD.rooms[id].ents.filter(e => G.COLLECTIBLES.includes(e.type) && !s.got[`${id}:${e.x},${e.y}`]).length; if (!s.bossDead && G.stageOf(id) > 1 || !s.crabDead && G.stageOf(id) > 2) continue;
        c.save(); c.setLineDash([4, 4]); G.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4); c.fillStyle = 'rgba(236,228,204,0.05)'; c.fill(); c.strokeStyle = 'rgba(236,228,204,0.42)'; c.lineWidth = 1.2; c.stroke(); c.restore();
        for (let i = 0; i < left; i++) { c.save(); c.translate(r.x + r.w / 2 + (i - (left - 1) / 2) * 11, r.y + r.h / 2); c.rotate(Math.PI / 4 + time); c.fillStyle = '#8fe0c0'; c.globalAlpha = 0.8; c.fillRect(-2.5, -2.5, 5, 5); c.restore(); } }
    }
    return {
      step, begin, box, ready, mult, toFoe, toBoss, scale, after, swing, take, blocked, drawItem, drawWorld, glyph, menu, vary, map, relics, art, dewOn, nextSave, open, close, act, depart, cycOpts,
      drawUI(t) { if (!win) return; if (G.mode === 'shop') drawShop(shopState(G.S), win, t); else if (G.mode === 'cycle') drawCycle(t); },
      reach: REACH, slot: () => bought('slot') ? 1 : 0, scarf: (was) => { const id = S1(G.S).scarf; return id === 'spring' ? spring(G.time) : (GOODS.find(g => g.id === id) || {}).col || was(); }, trail: () => TRAIL[S1(G.S).trail] || null,
      heavy: () => G.easy ? 1 : 2, opener: kind => (OPENER[kind] || []).slice(), combos: (kind, base) => cyc() && COMBOS2[kind] || base, bossHp: () => cyc() ? 1.2 : 1, bossLine: kind => cyc() ? CYCLE.boss[kind] : null, endLine: s => cyc() ? CYCLE.end : s,
      lose: n => G.has('u2') ? Math.floor(n / 2) : 0, cycle: cyc, spill(it) { return relicOf(it); }, locked, RELICS, GOODS, shop: () => shopState(G.S), get win() { return win; }, get dew() { return dew; }, set dew(v) { dew = v; }, get chain() { return chain; },
      asked() { const g = gr(); if (!G.S.ended || g.asked) return; g.asked = 1; open('cycle'); },
    };
  }
  window.GROWTH = { create, shopState, shopTake, RELICS, LIST, GOODS, BLADE, NOM, COMBOS2, count, own, TEXT: { UT, CYCLE } };
})();
// ═════════════ 영어 ═════════════
(window.MORE_EN ||= []).push({
  '이슬 베기': 'Dew Cut', '칼을 잠시 쉬면 이슬이 맺힌다. 다음 한 번은 넓고 세게 베며 날아오는 것도 씻어 낸다. 뜨거운 것은 이슬을 싫어한다.': 'Rest the blade and dew gathers on it. The next cut is wide and heavy, and washes away whatever is flying at you. Hot things hate dew.',
  '스침 베기': 'Skimming Cut', '대시하는 동안 공격하면 베면서 지나간다. 방패와 가시를 뚫고, 구르는 것도 멈춰 세운다.': 'Attack while dashing to cut straight through. It ignores shields and spines, and stops things that roll.',
  '쪼개진 문양, 물결': 'Broken Sigil, Ripple', '쪼개진 문양, 바람': 'Broken Sigil, Wind', '쪼개진 문양, 불': 'Broken Sigil, Fire', '쪼개진 문양, 달': 'Broken Sigil, Moon',
  '네 조각으로 쪼개진 문양. 물결 무늬의 시작이 남아 있다.': 'A sigil broken in four. This piece holds the start of a ripple.', '가장자리가 닳았다. 누군가 오래 만지작거린 모양이다.': 'The edge is worn. Someone turned it over in their fingers for a long time.', '그을렸지만 금은 가지 않았다.': 'Scorched, but not cracked.', '맞춰 보면 물결이 한 바퀴를 돌아 제자리로 온다.': 'Fitted together, the ripple goes all the way round and comes home.',
  '별무늬 쇳조각': 'Starmarked Iron', '하늘에서 떨어진 쇠. 잎칼을 끝까지 벼리려면 두 조각이 든다.': 'Iron that fell from the sky. Finishing the leaf blade takes two pieces.',
  '반들반들한 곡괭이 자루': 'Polished Pick Handle', '광부의 것. 왼쪽만 반들반들하다. 오른손에는 늘 다른 것을 쥐고 있었나 보다.': "The miner's. Only the left side is polished. The right hand must have always been holding something else.",
  '두 번 낸 뱃삯': 'Fare, Paid Twice', '사공이 받아 둔 동전 두 닢. 하나는 가는 몫, 하나는 돌아오는 몫이다.': 'Two coins the ferryman put aside. One for going, one for coming back.',
  '소리 없는 방울추': 'Silent Clapper', '종지기가 종에서 떼어 둔 추. 혼자 흔들면 아무 소리도 나지 않는다.': 'The bellkeeper took this out of the bell. Shaken on its own, it makes no sound.',
  '세 번 묶은 끈': 'Thrice-Tied Lace', '풀리지 않게 세 번 묶었다. 서두르는 사람의 매듭이다.': 'Tied three times so it would hold. The knot of someone in a hurry.',
  '굽다 만 찻잔': 'Half-Fired Cup', '도공의 것. 손가락 자국이 아직 말랑해 보인다.': "The potter's. The fingerprints still look soft.",
  '접힌 별자리표': 'Folded Star Chart', '별지기의 것. 마지막 칸은 비어 있고, “돌아와서 그릴 것”이라고 적혀 있다.': "The stargazer's. The last square is empty, and says “draw this when I'm back.”",
  '봄 한 줌': 'A Handful of Spring', '마른 씨앗 한 줌. 누군가 여기까지는 들고 왔다.': 'A handful of dry seeds. Someone carried them this far.',
  '이어 베는 숨': 'Unbroken Breath', '쉬지 않고 이어 벤 세 번째 찌르기는 절반 더 세다': 'Keep cutting and every third thrust bites harder', '질긴 주머니 끈': 'Stout Pouch String', '쓰러져도 결정의 절반은 손에 남는다': 'When you fall, half of your crystals stay in your hand', '되도는 물결': 'Returning Ripple', '이슬 베기와 스침 베기로 맞히면 게이지가 두 배로 찬다': 'Dew Cut and Skimming Cut fill the gauge twice as fast',
  '별무늬 숫돌': 'Starmarked Whetstone', '별빛 숫돌': 'Starlight Whetstone', '고운 숫돌': 'Fine Whetstone', '받는 이가 적히지 않은 숫돌이올시다. 갈아 쓰시면 잎칼이 한층 매워집니다.': 'A whetstone with no name on the label. Put it to your leaf blade and the blade will bite harder.',
  '첫 벼리기는 휴식처에서 하고 오십시오': 'Kindly have the blade sharpened once at a resting place first', '별무늬 쇳조각 두 개를 가져오시면 갈아 드리지요': 'Bring me two pieces of starmarked iron and I shall see to it',
  '접어 부친 긴 잎': 'A Long Leaf, Folded', '펴서 칼끝에 이으시면 조금 더 먼 데까지 닿사옵니다.': 'Unfold it, fix it to the tip, and your blade will reach a little farther.',
  '찬 새벽 한 병': 'A Bottle of Cold Dawn', '뚜껑을 살살 여십시오. 칼에 이슬이 훨씬 빨리 맺힙니다.': 'Open it gently. Dew will gather on your blade much sooner.', '이슬 베기를 익히신 뒤에 쓸모가 있겠습니다': 'This will be of use once you have learned the Dew Cut',
  '미끄러운 기름종이': 'Slippery Oilpaper', '발밑에 까시면 스침 베기로 맞힌 뒤에 한결 빨리 또 미끄러지십니다.': 'Lay it underfoot. Land a Skimming Cut and you may dash again much sooner.', '스침 베기를 익히신 뒤에 쓸모가 있겠습니다': 'This will be of use once you have learned the Skimming Cut',
  '빈 문양 끈': 'An Empty Sigil Cord', '문양은 없고 끈만 왔습니다. 하나 더 매다실 수 있겠지요.': 'No sigil, only the cord. It will hold one more.',
  '쉬지 않고 베는 분께 어울리는 문양입니다. 세 번째 찌르기가 더 매섭습니다.': 'A sigil for those who never stop swinging. The third one, the thrust, is the fierce one.', '소인의 가방끈과 같은 끈이올시다. 쓰러지셔도 결정 절반은 손에 남습니다.': 'The very same string as my satchel. Should you fall, half of your crystals stay with you.',
  '소문 지도': 'Map of Rumors', '배달하며 들은 소문을 적었습니다. 안 가 보신 방과 거기 남은 물건이 보입니다.': 'Rumors I heard on my rounds. It shows rooms you have not seen, and what still lies in them.',
  '달빛 분': 'Moonlight Powder', '칼에 바르는 가루라 칼자국이 달빛으로 물듭니다. 얼굴에 바르시면 안 됩니다.': 'For the blade, to color your cuts like moonlight. Not for the face, if you please.', '노을 분': 'Sunset Powder', '받는 곳이 ‘해 지는 쪽’인데 해가 안 져서 못 보냈습니다. 칼자국이 노을빛이 됩니다.': 'Addressed to “where the sun sets.” It never set, so here it is. Your cuts will glow like dusk.',
  '단풍 목도리': 'Autumn Scarf', '가을에 부치신 것인데 가을이 오지 않았습니다.': 'Posted for autumn. Autumn did not come.', '먹물 목도리': 'Ink Scarf', '소인이 잉크를 쏟은 것은 아니올시다. 아마도.': 'I did not spill ink on it. I think.', '복숭아 목도리': 'Peach Scarf', '상자를 열면 아직 꽃 냄새가 납니다.': 'Open the box and it still smells of blossom.',
  '일곱이 짠 목도리': 'Scarf of Seven Hands', '여섯 분이 한 줄씩 짜고 한 줄은 비워 두셨습니다. 볼 때마다 빛깔이 다릅니다.': 'Six of them knitted a row each, and left one row empty. It is a different color every time I look.', '떠난 이들의 물건을 다 보신 분께 드리라 하셨습니다': 'I was told to give it to the one who has seen all that they left behind', '이미 드린 소포이옵니다. 잘 쓰고 계시지요?': 'That parcel is already yours. I trust it is treating you well?',
  '받기': 'Take', '두르기': 'Wear', '풀기': 'Take off', '바르기': 'Apply', '닦아 내기': 'Wipe off', '결정이 {}개 모자랍니다': 'You are {} crystals short', '모은 것': 'Keepsakes', '아직 어딘가에 있다': 'Still out there somewhere', '찾은 곳': 'Found in', '닫기': 'Close', '가진 결정': 'Crystals',
  '이슬 베기로 베면 열릴 것 같다': 'A Dew Cut might open it', '스침 베기로 끊으면 열릴 것 같다': 'A Skimming Cut might sever it', '칼 기술': 'Blade art', '쪼개진 문양': 'Broken sigil', '벼리는 재료': 'For sharpening', '떠난 이들의 물건': 'Left by those who went', '결정 더미': 'Crystal Pile', '포자 결정 60개': '60 spore crystals',
  '칼날이 매워졌다. 다음은 소인의 숫돌로': 'The blade bites harder. Next, ask the postmaster for a whetstone', '새 여정': 'New Journey', '두 번째 밤으로': 'Into the Second Night', '가져간다': 'You bring', '두고 간다': 'You leave', '잎칼과 칼 기술, 문양, 모은 것, 소포, 바람의 날개, 이끼 발톱': 'Your blade and its arts, sigils, keepsakes, parcels, Windwing, Moss Claws', '생명 그릇, 다른 기술, 지도, 결정 절반': 'Life Vessels, other skills, the map, half your crystals',
  '숲이 처음부터 다시 시작된다. 이 저장 칸에 덮어쓴다.': 'The forest starts over, in this same save slot.', '지금 여정을 남기려면 먼저 저장을 내보낸다.': 'To keep this journey, export the save first.', '떠나기': 'Set out', '조금 더 있기': 'Stay a while', '두 번째 밤': 'Second Night',
  '이제 깊은 골짜기를 건널 수 있겠다': 'Now I could cross the Deep Hollow', '갈림길로 돌아가 오른쪽으로': 'Back to The Crossing, then right', '한 번 뛰어서는 닿지 않는 턱이다': 'One jump will not reach this ledge',
  '두 번 뛰게 해 줄 날개는 이끼 정원 너머, 광맥 수호자가 지키고 있다': 'Beyond the Moss Garden, the Vein Warden guards the wings for a second jump',
  '{}번 칸에서 떠나기': 'Set out in slot {}', '이 칸에서 떠나기': 'Set out in this slot', '숲이 처음부터 다시 시작된다.': 'The forest starts over.', '빈 칸에서 떠나면 지금 여정은 그대로 남는다.': 'Set out in an empty slot and this journey stays as it is.',
  '남기고 간 것들': 'What They Left Behind', '기록장의 모은 것을 모두 찾기': 'Find every keepsake in the journal', '두 번째 아침': 'The Second Morning', '새 여정을 끝까지 걷기': 'Walk a new journey to its end',
  '칼을 잠시 쉬었다가 [attack] 이슬 맺힌 칼로 넓게 베기': 'Rest the blade a moment, then [attack] for one wide, dewy cut', '대시하는 동안 [attack] 베면서 스쳐 지나가기': 'Press [attack] during a dash to cut straight through',
  '문양이 하나로 이어졌다. 휴식처에서 달 수 있다': 'The sigil is whole again. You can wear it at a resting place', '문양 조각을 {}개 찾았다. 넷이면 하나가 된다': 'Sigil pieces found: {}. Four make a whole', '쇳조각은 충분하다. 결정 60개와 바꿨다': 'You have enough iron. Traded for 60 crystals', '하나 더 있으면 소인이 칼을 갈아 줄 것이다': 'One more, and the postmaster can sharpen your blade', '두 개를 모았다. 소인이 칼을 갈아 줄 것이다': 'That makes two. The postmaster will sharpen your blade', '소인이 맡아 둔 소포가 있다고 한다': 'The postmaster is said to be holding a parcel for you', '떠난 이의 물건이다. 기록장에 적어 두었다': 'It belonged to one who left. Noted in your journal',
  '아침이 왔고, 숲은 처음으로 저녁을 기다렸다.': 'Morning came, and for the first time the forest waited for evening.', '“이번에는 우리가 기다릴게.”': "“This time, we'll do the waiting.”", '달은 기울고 다시 찬다. 밤도 그렇다.': 'The moon wanes and fills again. So does the night.', '의자에서, 나그네가 다시 일어선다.': 'From the bench, the wanderer rises once more.', '두 번째 밤에도 달은 제때 기울었다. 이제 아무도 붙들지 않는다.': 'On the second night, too, the moon waned on time. No one holds it back now.',
  '“두 번 빚으니 금이 어디로 가는지 알겠다.”': '“Shaped twice, I know where the cracks run.”', '“떡이 식기도 전에 또 왔네.”': '“Back already? The rice cakes are still warm.”',
  '“또 자네인가. 이번에는 연장이 자네를 기억하네.”': '“You again. This time, the tools remember you.”', '“같은 종이라도, 두 번째는 다르게 울리지.”': '“The same bell never rings the same way twice.”', '“단골이시군. 이번 물길은 좀 거치오.”': '“A regular, I see. The water is rougher this time.”', '“다시 왔구나. 나도 기다리는 법을 새로 배웠다.”': '“You came back. I, too, have learned a new way to wait.”', '“두 번 구운 그릇은 쉽게 안 깨져.”': "“A pot fired twice doesn't break so easily.”", '“이번에는 달이 나를 따라온다.”': '“This time, the moon follows me.”',
  '어, 저기요! 우리 처음 보죠?': "Oh, hello! We haven't met, have we?", '…이상하다. 처음인데 모자가 낯익어요.': "…Strange. We've never met, but I know that hat.", '한 번 잊은 걸 또 잊으면, 그건 기억나는 걸까요?': 'If I forget something I already forgot, does that mean I remember it?',
  '소인, 인사 올립니다. …어, 이 문장에 이미 도장이 찍혀 있사옵니다.': 'Your humble postmaster greets you. …Oh. This sentence has already been stamped.', '같은 편지가 두 번 왔군요. 이런 것은 되돌려 보내지 않습니다. 반가운 소식이니까요.': 'The same letter, delivered twice. I do not return such things. Good news is welcome any number of times.',
  '앉게, 앉게. 자네 잔은 아직 따뜻하네.': 'Sit, sit. Your cup is still warm.', '한 번 우린 잎도 물이 좋으면 다시 향이 나지. 두 번째 밤도 그렇다네.': 'Good water will bring the scent back even to steeped leaves. A second night is much the same.',
  '그리고 이쪽은 소인의 골칫거리올시다. 찾아가지 않은 소포들이지요.': 'And these, I confess, are my great trouble. Parcels no one has come for.', '보관료로 결정을 조금 내시면 열어 보셔도 됩니다. 임자가 늦으시니, 쓰시는 분이 임자이옵니다.': 'Pay a few crystals for the storage and you may open them. The owners are late, so the owner shall be whoever makes use of them.',
});
