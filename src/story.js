// 포자의 숲 — 이야기: 인물 · 대화 · 부탁 · 기억 자국 · 그림자극 · 기록장
// 글은 전부 이 파일 위쪽의 자료에 모아 둠(번역은 문장 하나가 한 묶음). 아래쪽 create(G)가 game.js의 도구를 받아 움직임과 그림을 맡음.
//
// 중심 이야기
//   여섯 사람이 “달이 이지러지기 전에 돌아올게” 하고 봄을 얻으러 떠났다. 남은 것들은 그들이 늦은 사람이 되지 않게 밤을 멈췄다.
//   (사슴은 달을 뿔에 걸고, 군주는 그림자를 움직이는 불을 묻고, 올빼미는 같은 시각만 쳤다.) 그런데 달이 없어 돌아오는 길이 어두워졌다.
//   나그네는 의자 옆 가지에 걸려 기다리던 아이의 모자다. 기다리던 것 가운데 혼자 일어나 걸었고, 달을 돌려놓아 길을 밝힌다. 기다림이 마중이 된다.
//   기억 자국의 밝은 쪽은 '남기고 간 말', 그늘 쪽은 '하지 못하고 간 말'. 달그림자를 얻으면 뒤집어 읽을 수 있다.
(function () {
  'use strict';
  // ═════════════ 자리: 방을 고치면 여기만 옮기면 됨 (x, y = 발이 놓이는 칸) ═════════════
  // 장(章) 1 안개 숲 · 2 균사 군주를 재운 뒤 · 3 화로지기를 재운 뒤 · 4 흰 사슴을 재운 뒤(모두 숲 입구로 마중 나옴)
  const SPOTS = {
    blink: { 1: { room: 'start', x: 11, y: 19 }, 2: { room: 'ember1', x: 7, y: 19 }, 3: { room: 'frost3', x: 5, y: 41 }, 4: { room: 'start', x: 11, y: 19 } },
    post: { 1: { room: 'start', x: 31, y: 19 }, 2: { room: 'ember9', x: 6, y: 19 }, 3: { room: 'frost2', x: 6, y: 19 }, 4: { room: 'start', x: 32, y: 19 } },
    moro: { 1: { room: 'chasm', x: 6, y: 19 }, 2: { room: 'ember3', x: 4, y: 41 }, 3: { room: 'frost10', x: 4, y: 19 }, 4: { room: 'start', x: 18, y: 19 } },
    glove: { 1: { room: 'mine3', x: 3, y: 19 }, 2: { room: 'ember2', x: 14, y: 19 }, 3: { room: 'frost9', x: 4, y: 19 }, 4: { room: 'start', x: 28, y: 19 } },
    bell: { 1: { room: 'sky1', x: 18, y: 19 }, 2: { room: 'ember11', x: 5, y: 43 }, 3: { room: 'frost5', x: 5, y: 19 }, 4: { room: 'start', x: 25, y: 19 } },
    simmer: { 1: { room: 'sanctum', x: 10, y: 19 }, 2: { room: 'ember10', x: 8, y: 19 }, 3: { room: 'frost1', x: 10, y: 19 }, 4: { room: 'start', x: 14, y: 19 } },
  };
  // 딸랑이 바람을 맞고 싶어 하는 곳 (이 네모 안에 들어가면 도착)
  const WINDMILL = { room: 'sky4', x0: 16, x1: 20, y0: 1, y1: 7 };
  // 정표 줄: 끝낸 부탁마다 하나씩 걸리는 곳 (숲 입구 휴식처 위)
  const GARLAND = { room: 'start', x: 4, y: 19 };

  // ═════════════ 기억 자국 ═════════════
  // light: 남기고 간 말, shade: 하지 못하고 간 말 (달그림자로 뒤집어 읽음)
  const MEMS = [
    { id: 'promise', room: 'start', x: 22, y: 19, title: '여섯의 약속',
      light: ['“달이 이지러지기 전에 돌아올게.”', '여섯이 같은 말을 하고, 같은 길로 걸어갔다.'],
      shade: ['남은 것들은 매일 밤 달을 올려다보았다.', '이지러지지만 않으면, 아직 늦은 것이 아니었다.'] },
    { id: 'spring', room: 'shrine', x: 3, y: 19, title: '봄을 얻으러',
      light: ['산 너머에는 봄이 먼저 온다고 했다.', '한 사람이 한 줌씩, 여섯 줌만 얻어 오면 될 일이었다.'],
      shade: ['숲의 땅은 그때 이미 깊이 얼어 있었다.', '걱정할까 봐, 떠나는 이들은 그 말을 하지 않았다.'] },
    { id: 'tools', room: 'mine1', x: 10, y: 19, title: '벽에 기댄 연장',
      light: ['광부는 망치와 정을 벽에 기대 놓았다.', '“금방 쓸 거니까 치우지 마.”'],
      shade: ['돌은 치우지 않았다. 녹이 슬까 봐 품에 안았다.', '안은 채로 굳어서, 이제는 내려놓는 법을 모른다.'] },
    { id: 'toll', room: 'chasm', x: 11, y: 19, title: '한 번 친 종',
      light: ['종지기는 떠나며 종을 딱 한 번 쳤다.', '그 소리가 그치기 전에 한 번 더 돌아보려고.'],
      shade: ['올빼미는 소리가 그치지 않게 다시 쳤다. 또 쳤다.', '시각이 그 자리에 눌러앉을 때까지.'] },
    { id: 'boat', room: 'fen2', x: 55, y: 16, title: '뒤집어 둔 배',
      light: ['사공은 나룻배를 뒤집어 놓고 갔다.', '“비 오면 들어가 있어.” 두꺼비에게 한 말이었다.'],
      shade: ['두꺼비는 배 밑에서 사공의 노래를 따라 불렀다.', '손님은 한 번도 오지 않았고, 노래만 늘었다.'] },
    { id: 'count', room: 'sanctum', x: 14, y: 19, title: '하루만 더',
      light: ['“하루만 더 기다리자.” 숲의 주인이 말했다.', '모두 고개를 끄덕였다. 어렵지 않은 말이었다.'],
      shade: ['하루만 더, 는 세기 쉬운 말이다.', '그래서 아무도 몇 번째인지 세지 않았다.'] },
    { id: 'fire', room: 'ember2', x: 42, y: 19, title: '묻은 불',
      light: ['불이 있으면 그림자가 움직이고, 그림자가 움직이면 시간이 간다.', '그래서 숲은 왕좌 아래에 불을 묻었다.'],
      shade: ['묻은 자리가 따뜻해서, 추운 것들이 밤마다 모여 잤다.', '시간은 못 가게 했어도, 온기까지 막지는 못했다.'] },
    { id: 'kiln', room: 'ember7', x: 22, y: 6, title: '사흘 뒤의 가마',
      light: ['도공은 가마를 봉하며 말했다. “사흘 뒤에 열면 돼.”', '안에는 돌아와서 함께 쓸 찻잔이 들어 있었다.'],
      shade: ['소라게는 사흘째 되는 날에도 열지 않았다.', '열면, 다 된 것이 되니까.'] },
    { id: 'letter', room: 'frost1', x: 13, y: 19, title: '산에서 온 편지',
      light: ['첫 번째 편지. “산을 넘는 중. 달이 밝아서 길이 잘 보여.”', '숲은 기뻐서, 달을 더 단단히 붙들기로 했다.'],
      shade: ['두 번째 편지. “이상해. 오늘은 달이 안 떠.”', '그 편지는 아무도 소리 내어 읽지 않았다.'] },
    { id: 'deer', room: 'frost3', x: 22, y: 6, title: '뿔에 건 달',
      light: ['흰 사슴은 둥근 달을 따서 제 뿔에 걸었다.', '이지러지지 않게. 아무도 늦은 사람이 되지 않게.'],
      shade: ['하늘에 달이 없으니 산길이 어두웠다.', '거의 다 온 여섯은 고개 위에서 걸음을 멈췄다.'] },
    { id: 'hat', room: 'frost7', x: 118, y: 19, title: '가지에 건 모자',
      light: ['아이는 숲 입구 의자 옆 가지에 모자를 걸었다.', '“자리 맡아 줘. 내가 제일 먼저 올게.”'],
      shade: ['포자 하나가 모자에 내려앉은 밤, 모자에 발이 돋았다.', '기다리던 것 가운데, 그 모자만 일어나 걸었다.'] },
    { id: 'lamp', room: 'vault', x: 9, y: 19, title: '맨 처음 묻은 것',
      light: ['숲이 맨 처음 묻어 둔 것은 보물이 아니었다.', '돌아오는 이들의 길에 켜 줄 등불이었다.'],
      shade: ['기다리는 등불은 제 발밑만 비춘다.', '들고 걸어가야, 그것을 마중이라고 부른다.'] },
  ];

  // ═════════════ 부탁 ═════════════
  const QUESTS = {
    glow: { who: 'blink', name: '잊고 간 것들', desc: '반은 밝고 반은 어두운 동그라미를 찾아 만져 보기. 네 개, 여덟 개, 열두 개를 볼 때마다 깜빡에게 들려주기.', done: '깜빡은 등불 안에 살던 불빛이었다. 모자와 나란히 걸려 있던.', gem: 60, max: 12, charm: '되찾은 등불' },
    gems: { who: 'glove', name: '셋까지만', desc: '손이 잘 닿지 않는 곳에 숨은 결정 더미 셋을 찾고 왼짝에게 돌아가기.', done: '광부는 셋까지만 캤다. 넷부터는 땅의 몫이라고.', gem: 30, max: 3, charm: '세 알의 결정' },
    geode: { who: 'glove', name: '오른짝의 행방', desc: '광맥 수호자의 방에 돋은 기억 버섯에서 다시 겨루기. ‘수정 솟기’를 한 번도 맞지 않고 넘겨 품 안을 들여다보기.', done: '오른짝은 없었다. 광부가 한 짝만 끼고 떠난 것이다.', gem: 40, max: 1, charm: '장갑 실밥' },
    wind: { who: 'bell', name: '바람 제일 센 데', desc: '딸랑을 갓 위에 태우고 바람개비 언덕의 풍차 기둥 꼭대기까지 올라가기.', done: '딸랑은 아무도 쳐 본 적 없는 시간을 쳤다.', gem: 40, max: 1, charm: '바람 방울' },
    letters: { who: 'post', name: '늦은 편지', desc: '기억 버섯에서 늪의 등롱지기, 균사 군주, 화로지기와 다시 겨뤄 이기고, 잠든 곁에 편지를 놓아두기.', done: '마지막 한 통은 ‘내 모자’에게 온 편지였다.', gem: 60, max: 3, charm: '뜯은 봉투' },
    tea: { who: 'simmer', name: '뭉근한 불', desc: '뭉근의 화덕에 불씨를 던져 물 끓이기. 식으면 추운 곳에서 한 번 더.', done: '두물이 제일 맛있다. 잔은 돌려주지 말고 또 와서 쓰라고 했다.', gem: 40, max: 2, charm: '일곱째 찻잔' },
    rings: { who: 'bell', name: '별 방울 셋', desc: '별 덩굴로 별 고리 셋을, 땅에 발을 대지 않고 이어서 울리기.', done: '셋만 이으면 뭐든 노래가 된다.', gem: 40, max: 3, charm: '별 방울' },
    dial: { who: 'moro', name: '멈춘 해시계', desc: '모로의 해시계 앞에서 달그림자로 빛과 그림자를 뒤집기.', done: '그림자가 한 뼘 움직였다. 아주 늦은 저녁이 왔다.', gem: 30, max: 1, charm: '움직이는 그림자' },
    under: { who: 'moro', name: '그늘 쪽', desc: '기억 여섯 개의 그늘 쪽을 읽기. 기억 자국 앞이나 기록장에서 달그림자로 뒤집을 수 있음.', done: '밝은 쪽은 남기고 간 말, 그늘 쪽은 하지 못하고 간 말.', gem: 40, max: 6, charm: '두 빛 동그라미' },
  };

  // ═════════════ 인물 ═════════════
  // talk: 위에서부터, 아직 안 했고 조건(if)이 맞는 첫 이야기. ask: 선택지, re: 고른 것마다의 대답, wait: 고르면 미루는 번호
  // quest: 이야기 끝에 맡는 부탁, done: 이야기 끝에 끝나는 부탁. idle: 새 이야기가 없을 때 장마다 돌아가며
  const WHO = {
    blink: {
      name: '깜빡', kind: '잊어버린 반딧불', voice: 'talk2', hi: '어, 저기요!', hit: '앗, 깜빡이야!', want: '제 기억을 하나라도 찾고 싶어 한다. 빛나는 동그라미를 남의 것이라도 보고 싶다고.',
      after: '아이의 등불 안에 살던 불빛. 떠나던 밤, 모자와 같은 가지에 남았다.',
      talk: [
        { id: 'meet', say: ['어, 일어났네요. …아니다, 처음 뵙는 건가?', '저는 깜빡이에요. 자주 깜빡해서 깜빡이. 어, 이 말 했나요?', '숲 곳곳에 반은 밝고 반은 어두운 동그라미가 떠 있어요. 만지면 누가 두고 간 일이 떠올라요.', '제 건 하나도 안 남아서요. 남의 것이라도 보고 와서, 이야기해 줄래요?'],
          ask: ['(갓을 끄덕인다)', '(갓을 갸웃한다)'], re: [['고마워요! 그럼 부탁한 거예요. …뭘 부탁했더라.', '아, 동그라미요. 동그라미!'], ['걱정 말아요. 저도 잘 모르면서 부탁한 거예요.', '보이면 만져만 보세요. 아프지는 않아요. 조금 쓸쓸할 수는 있어요.']], quest: 'glow' },
        { id: 'm4', if: k => k.mem >= 4, gem: 20, say: ['네 개나 봤어요? 여섯 사람이 달을 보고 약속을 했다고요.', '이상하다. 저 그 밤을 알아요. 날고 있지 않았는데, 땅이 저 아래에서 흔들흔들했어요.', '누가 저를 들고 걸은 것처럼요.'] },
        { id: 'm8', if: k => k.mem >= 8, gem: 30, say: ['여기 보세요, 꼬리! 켜졌죠? 아, 꺼졌다. 아니다, 켜졌다.', '냄새가 하나 기억났어요. 유리하고, 기름하고, 작은 손에서 나던 풀 냄새요.', '누구 손이었는지는… 거의 다 왔는데. 혀끝에 있어요. 저 혀 있나요?'] },
        { id: 'm12', if: k => k.mem >= 12, done: 'glow', say: ['등불이요. 저, 등불 안에 살았어요. 그 아이 등불이요.', '떠나던 밤에 아이가 유리문을 열어 줬어요. “길은 달이 비춰 줄 테니까, 너는 여기서 쉬어.”', '그러고는 모자를 벗어서 제 옆 가지에 걸었어요.', '…그 모자가 당신이네요. 우리, 같이 걸려 있었잖아요.', '저는 다 잊고 떠다녔는데, 당신은 일어나서 걸었네요. 좋은 짝이에요, 우리.'], then: 'dawn' },
        { id: 'c2', if: k => k.ch === 2, say: ['여기는 벽에 제가 커다랗게 있어요! 움직이면 따라 움직여요.', '이게 그림자래요. 위에서는 한 번도 안 움직였는데.', '저만큼 컸으면 좋겠다. …어, 뭐가요? 뭐가 컸으면 좋겠다고요?'] },
        { id: 'c3', if: k => k.ch === 3, say: ['추우면 기억이 또렷해져요. 대신 말이… 느려… 져… 요.', '저 위에 흰 사슴이 있어요. 욕심쟁이는 아니에요.', '손이 없어서, 뿔로 들고 있는 거예요. 아주 오래요.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['아침이에요. 이거 아침 맞죠? 처음이라서요.', '이렇게 밝은데도 제 꼬리가 보여요? …보인다고요? 다행이다.'] },
      ],
      idle: { 1: [['빛이 깜빡이는 건 고장이 아니에요. 생각하는 중이에요.'], ['기억은 모이면 서로 옆구리를 찔러요. 그러다 하나가 “아!” 하는 거예요.'], ['어디까지 얘기했죠? …아직 시작 안 했구나.']], 2: [['따뜻하니까 졸려요. 졸리니까 잊어요. 저 방금 뭐 했죠?']], 3: [['눈은 소리를 덮어요. 그래서 여기가 이렇게 조용한가 봐요.']], 4: [['오늘은 아무것도 안 잊었어요. 아마도요.']] },
    },
    post: {
      name: '소인', kind: '절하는 우편배달 방아깨비', voice: 'talk5', hi: '소인, 여기 있사옵니다.', hit: '아이고, 등기 우편이!', want: '떠난 이들이 보낸 편지를 받을 이에게 전하고 싶어 한다. 문을 두드리면 다들 덤비지만.',
      after: '가방이 가벼워졌다. 마지막 편지의 주소는 ‘숲 입구 의자, 내 모자 앞’이었다.',
      talk: [
        { id: 'meet', say: ['소인, 인사 올립니다. 이름도 소인이옵고, 찍는 것도 소인이올시다.', '떠나신 분들이 보낸 편지를 맡고 있습니다만, 받으실 분들이 통 문을 안 열어 주십니다.', '두드리면 덤비시지요. 소인은 다리만 길지 싸움은 못 합니다.'] },
        { id: 'letters', if: k => k.S.fenDead || k.S.bossDead || k.S.crabDead, quest: 'letters', say: ['지키던 분들이 하나둘 잠드신다 들었습니다. 이제야 편지를 드릴 수 있겠군요.', '주무시는 분께 어찌 전하느냐고요? 그 방에 푸른 버섯이 돋았을 겁니다. 기억 속의 그분은 깨어 계십니다.', '한 판 겨뤄 드리고, 곁에 놓아만 주십시오. 늪의 등롱지기, 왕좌의 군주, 가마의 화로지기. 모두 세 통입니다.'] },
        { id: 'one', if: k => k.letters >= 1 && k.letters < 3, say: ['전하셨군요! 받으신 분이 뭐라 하시던가요?', '…아무 말씀도요? 그것이 가장 긴 답장이지요.'] },
        { id: 'last', if: k => k.letters >= 3, done: 'letters', say: ['세 통, 모두 배달하였습니다. 소인의 가방이 이렇게 가벼운 것은 처음이올시다.', '그런데 바닥에 한 통이 남았습니다. 주소가 묘하군요. “숲 입구 의자, 내 모자 앞.”', '…소인이 눈치가 없어 이제야 알아보았습니다. 받으시지요.'], letter: 'hat' },
        { id: 'c2', if: k => k.ch === 2, say: ['더운 곳에서는 우표가 저절로 떨어집니다. 편지들이 모두 벌거숭이가 되었습니다.', '부끄럽지 않게 뒤집어 두었습니다.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['눈길에는 발자국이 남지요. 누가 다녀갔는지 편지보다 먼저 압니다.', '그런데 이 앞 고개에, 숲으로 오다가 멈춰 선 발자국이 여섯 쌍 있습니다.', '길이 어두워서였겠지요. 달만 있었어도.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['오늘은 배달할 것이 없습니다. 보내신 분들이 직접 오신다니까요.', '이렇게 기쁜 실업은 처음이올시다.'] },
      ],
      idle: { 1: [['편지는 늦어도 편지입니다. 빠른 것은 소문이지요.'], ['자꾸 절을 하는 것은 버릇이 아니라 무릎 때문이올시다.']], 2: [['재가 앉으면 글씨가 흐려집니다. 후, 하고 불어 드리겠습니다.']], 3: [['발이 곱아 도장이 떨립니다. 그래도 받는 분 이름만은 반듯하게 모십니다.']], 4: [['답장을 쓰실 분은 소인에게 맡기십시오. 이번에는 금방 갑니다.']] },
    },
    moro: {
      name: '모로', kind: '거꾸로 말하는 두더지', voice: 'talk1', hi: '잘 가!', bye: '어서 와.', hit: '고맙군. …안 고맙다는 뜻이야.', want: '해시계의 그림자가 움직이는 것을 보고 싶어 한다. 그래야 저녁밥 때가 오니까.',
      after: '드디어 저녁을 먹었다. 밀린 저녁이 아직 많다.',
      talk: [
        { id: 'meet', if: k => !k.S.dash, say: ['잘 가.', '만날 때 하는 말이 아니라고? 나는 거꾸로 하지. 그래야 헤어질 때 “어서 와” 하거든.', '이건 해시계야. 해가 없으니 달시계고, 달이 안 움직이니… 그냥 돌이지.', '저 건너로 가고 싶거든 내려가게. 건너는 법은 늘 아래쪽에 있어.'] },
        { id: 'meet', say: ['잘 가.', '만날 때 하는 말이 아니라고? 나는 거꾸로 하지. 그래야 헤어질 때 “어서 와” 하거든.', '이건 해시계야. 해가 없으니 달시계고, 달이 안 움직이니… 그냥 돌이지.'] },
        { id: 'dialok', if: k => k.dial, done: 'dial', say: ['움직였다! 한 뼘이나!', '방금 저녁이 됐어. 그것도 아주 늦은 저녁이.', '…배고프군. 이렇게 반가운 배고픔은 처음이야.'] },
        { id: 'dial', if: k => k.S.shade, quest: 'dial', say: ['오, 등에 달을 붙이고 왔군. 뒤집을 줄 알게 됐어.', '부탁 하나 하세. 이 돌 앞에서 한 번 뒤집어 봐.', '빛이 안 움직이면 그림자를 움직이면 될 것 아닌가. 왜 아무도 그 생각을 못 했을까.'] },
        { id: 'under', if: k => k.q('dial') === 2, quest: 'under', say: ['기억에도 그늘진 쪽이 있네. 밝은 쪽은 남기고 간 말이고, 그늘 쪽은 못 하고 간 말이지.', '동그라미 앞에서, 아니면 기록장에서 뒤집어 봐. 여섯 개쯤 읽으면 내 말을 알 걸세.'] },
        { id: 'both', if: k => k.under >= 6 && k.q('under') >= 1, done: 'under', say: ['그래, 읽어 보니 어느 쪽이 진짜던가?'], ask: ['밝은 쪽', '그늘 쪽', '둘 다'], re: [['남긴 말을 믿는군. 떠난 쪽이 들으면 좋아할 대답이야.'], ['못 한 말이 더 무겁긴 하지. 그래도 무겁다고 다 진짜는 아니야.'], ['맞았어. 잎사귀도 뒤집어 봐야 한 장이지.']] },
        { id: 'night', if: k => k.ch < 4, say: ['저 그림자 보이나? 손톱만큼도 안 움직여. 덕분에 나는 늙지를 않아.', '대신 저녁밥 때도 안 오지. 얼마나 굶었는지 셀 수도 없어.', '자네는 어떤가. 이 밤이 끝나면 좋겠나?'], ask: ['끝나면 좋겠다', '조금만 더 이대로'], re: [['그럼 누군가는 “늦은 사람”이 되겠구먼. …늦어도 오는 게 낫지만.'], ['다들 그렇게 말했어. 하루만 더. 참 세기 쉬운 말이라, 아무도 세지 않았지.']] },
        { id: 'lord', if: k => k.S.bossDead, say: ['주인 양반을 재웠다지. 나쁜 양반은 아니었네. 셈이 서툴렀을 뿐.', '빛만 붙들면 되는 줄 알았던 게야. 그림자 쪽이 먼저 멎은 줄도 모르고.'] },
        { id: 'c2', if: k => k.ch === 2, say: ['봐, 움직인다! 벽에서 내 코가 걸어 다녀.', '불이 있으면 그림자가 움직이고, 그림자가 움직이면 시간이 가지. 그래서 이 불을 묻은 거야.', '묻어도 여태 타고 있었다니. 시간도 고집이 세군.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['어서 와. …아차, 똑바로 말해 버렸네. 아침은 두더지를 이상하게 만들어.', '저게 해라는 거지? 눈부셔서 하나도 안 보이는군. 훌륭해.'] },
      ],
      idle: { 1: [['땅속에서는 눈을 감는 쪽이 더 잘 보여.'], ['나는 밤에 일하고 낮에 자는데, 계속 밤이니 쉬는 날이 없어.'], ['위로 가려면 내려가고, 가까이 가려면 멀리 돌게. 여태 틀린 적이 없어.']], 2: [['그림자가 춤을 추니 어지럽군. 눈은 원래 안 보이지만.']], 3: [['별은 밤에 난 구멍이야. 반대편은 아주 환할걸.'], ['추운 데서는 뒤로 걷게. 발자국이 먼저 도착하니 덜 심심해.']], 4: [['저녁 먹고 잤더니 또 아침이라니. 하루가 이렇게 바쁜 것이었나.']] },
    },
    glove: {
      name: '왼짝', kind: '걸어 다니는 왼손 장갑', voice: 'talk3', hi: '뭐.', hit: '…때렸냐?', want: '함께 있던 오른짝을 찾는다. 걱정하는 티는 내지 않는다.',
      after: '오른짝은 광부가 끼고 갔다. 한 손은 시릴 테니, 마중을 가기로 했다.',
      talk: [
        { id: 'meet', say: ['뭐.', '장갑 처음 봐? 왼손이야. 왼짝이라고 불러.', '광부 손에 끼워져 있었어. 떠나던 날 아침에 한 짝만 찾더라. 나는 침대 밑에 있었고.'] },
        { id: 'gems', quest: 'gems', say: ['돌 볼 줄 알아? 좋은 건 꼭 손 안 닿는 데 있어.', '결정 더미 셋. 찾으면 와서 말해.', '…그냥. 요즘도 나오나 해서.'] },
        { id: 'gemsok', if: k => k.gems >= 3, done: 'gems', say: ['셋 찾았네.', '그 양반도 셋까지만 캤어. 넷부터는 땅 몫이라고.', '너, 손 괜찮다. 장갑은 아니지만.'] },
        { id: 'geodeok', if: k => k.geode, done: 'geode', say: ['망치, 정, 등잔. …장갑은 없었다고.', '그럼 끼고 간 거네. 한 짝만.', '바보 아냐. 한 손은 시릴 거 아냐.', '…나도 더 가 볼래. 시린 손이 하나 있을 것 같아서.'] },
        { id: 'geode', if: k => k.S.wardenDead, quest: 'geode', say: ['그 돌덩이, 재웠다며. 연장을 잔뜩 껴안고 있었지.', '거기 오른짝도 있었나 해서. 싸우느라 못 봤겠지만.', '그 방에 푸른 버섯 났을 거야. 다시 만나서, 수정이 솟을 때 한 대도 맞지 말고 버텨. 그때 품이 벌어져.'] },
        { id: 'c2', if: k => k.ch === 2, say: ['여긴 장갑이 필요 없는 데네. 기분 나빠.', '그래도 가마 옆은 좋아. 젖으면 여기서 말려 줬어.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['여기네. 장갑이 필요한 데.', '눈 위에 손 짚은 자국 봤어. 오른손은 장갑, 왼손은 맨손.', '…왔다가, 어두워서 멈춘 거야. 안 온 게 아니고.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['마중이 뭔지 알아? 장갑 들고 서 있는 거야.', '나는 내가 장갑이니까, 그냥 서 있으면 돼.'] },
      ],
      idle: { 1: [['손이 하나라 박수는 못 쳐. 불만 없어.'], ['실밥 당기지 마. 간지러워.']], 2: [['뜨거운 거 있으면 말해. 잡아 줄게. 나 그러라고 있는 거야.']], 3: [['주머니 없지? 그럼 입김 불어.']], 4: [['오른짝 오면 뭐라고 하지. …“뭐.” 하지, 뭐.']] },
    },
    bell: {
      name: '딸랑', kind: '굴러떨어진 작은 방울', voice: 'talk4', hi: '딸랑!', hit: '딸라라랑!', want: '큰 종이 한 번도 치지 않은 ‘그다음 시간’을 듣고 싶어 한다.',
      after: '아무도 쳐 본 적 없는 시간을 쳤다. 언제였는지는 아무도 모른다.',
      talk: [
        { id: 'meet', say: ['딸랑! 아, 나 말한 거 아니야. 걸으면 소리가 나.', '나는 딸랑이! 큰 종 옆에 매달려 있었는데 떨어졌어. 올빼미가 너무 많이 쳐서.', '큰 종은 맨날 똑같은 시간만 쳐. 나는 그다음 시간이 궁금한데!'] },
        { id: 'wind', if: k => k.S.claw, quest: 'wind', wait: 1, carry: true, say: ['나, 바람이 제일 센 데 가 보고 싶어! 바람개비 언덕 꼭대기!', '다리가 짧아서 계단도 산이거든. 갓 위에 태워 주면 안 돼? 나 가벼워! 조금 시끄럽고!'], ask: ['(갓을 숙여 준다)', '(나중에)'], re: [['우아, 높다! 딸랑딸랑! 출발!'], ['알았어! 소리 안 내고 기다릴게. …딸랑.']] },
        { id: 'owl', if: k => k.S.owlDead, say: ['올빼미 잠들었어? 그럼 조용히 걸을게. 딸… 딸ㄹ… 아, 안 되네.', '소리가 그치면 돌아보는 사람이 없어질까 봐, 한숨도 안 자고 쳤대.', '나였으면 노래를 했을 텐데!'] },
        { id: 'ringsok', if: k => k.rings >= 3, done: 'rings', say: ['딴, 딴, 딴! 들었어! 그거 노래야!', '셋만 이으면 뭐든 노래가 된대. 우리는 둘이니까, 하나만 더 있으면 되겠다!'] },
        { id: 'rings', if: k => k.S.vine, quest: 'rings', say: ['별에도 방울이 달렸어! 저기 반짝이는 고리들!', '근데 띄엄띄엄 울리면 노래가 아니잖아. 발이 땅에 닿기 전에 셋을 이어서 울려 줘!'] },
        { id: 'c2', if: k => k.ch === 2, say: ['앗, 뜨거! 여기서는 딸랑이 아니라 덜렁이야. 쇠가 늘어나서 소리가 낮아졌어.', '근데 저 아래에서 꼬르륵 소리 나! 불도 배고픈가 봐.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['너무 추워서 소리가 얼었어. 봐, 딸… 랑. 랑이 늦게 나와.', '얼어 있던 소리는 봄에 한꺼번에 울린대. 엄청 시끄럽겠다! 좋겠다!'] },
        { id: 'c4', if: k => k.ch === 4, say: ['아침은 몇 번 쳐야 돼? 아무도 몰라? 그럼 많이!', '딸랑딸랑딸랑딸랑!'] },
      ],
      idle: { 1: [['딸랑은 “안녕”이고, 딸랑딸랑은 “빨리 와”야.'], ['바람은 발이 없는데 어떻게 위로 올라가?']], 2: [['덜렁. 덜렁. 이 소리도 나쁘지 않아.']], 3: [['별은 떨어질 때 소리가 나? 나는 났는데!']], 4: [['딸랑딸랑딸랑! 이건 “벌써 왔어?”야!']] },
    },
    simmer: {
      name: '뭉근', kind: '주전자를 진 달팽이', voice: 'talk6', hi: '앉게, 앉게.', hit: '어허, 찌그러지네.', want: '늦는 손님들에게 알맞게 끓인 차를 내고 싶어 한다. 서두르지는 않는다.',
      after: '잔을 일곱 개 놓았다. 하나는 늘 넉넉하게.',
      talk: [
        { id: 'meet', say: ['앉게. 물은 아직 안 끓었네.', '언제 끓느냐고? 불이 없어서 모르겠네. 누가 불을 죄다 땅에 묻어 버렸거든.', '나는 뭉근이야. 주전자를 졌더니 다들 달팽이인 줄 아는데… 음, 달팽이가 맞네.'] },
        { id: 'tea2', if: k => k.ch >= 3 && k.tea === 1, say: ['식었네. 괜찮아. 식는 건 차가 하는 일이고, 데우는 건 우리가 하는 일이지.', '불씨 하나만 더 부탁해도 되겠나?'] },
        { id: 'tea', if: k => k.S.ember, quest: 'tea', say: ['자네 손에서 불 냄새가 나는군. 반가운 냄새야.', '내 화덕에 불씨 하나만 던져 주게. 세게 말고, 뭉근하게.'] },
        { id: 'kiln', say: ['이 주전자도 저 아래 가마에서 났지. 굽던 사람이 그러더군. “급하게 식히면 금이 가요.”', '그 사람 떠나고 여태 식히는 중이라네. 급하지 않게.'] },
        { id: 'cups', if: k => k.S.crabDead, say: ['가마가 열렸다면서. 찻잔이 여섯이랬는데 일곱이 나왔다네.', '하나는 문지기 몫이었던 게지. 그것도 모르고 여태 문 앞을 지켰으니, 원.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['추운 데서는 김이 잘 보여 좋아. 따뜻한 것이 어디 있는지 다 보이거든.', '손님들도 저 고개에서 이 김을 보았으면 좋겠네.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['손님 오는 소리보다 물이 먼저 끓었네. 이런 날도 있군.', '자네도 앉게. 이번에는 정말로 앉아도 되네.'] },
      ],
      idle: { 1: [['천천히 가게. 서두르면 늦는다네.'], ['뜨거운 건 식고, 식은 건 데우면 되지. 깨진 것만 아니면.']], 2: [['아래가 이렇게 따뜻한 줄 알았으면 진작 올 것을. …진작 출발했는데 지금 온 거라네.']], 3: [['눈으로 끓인 찻물은 하늘 맛이 난다네. 싱겁다는 뜻이야.']], 4: [['잔을 일곱 개 놓았네. 하나는 늘 넉넉하게.']] },
    },
  };
  // 불씨가 뭉근의 화덕에 닿았을 때 (첫물, 두물)
  const TEA = [
    ['김이 오르는군. 이 소리를 얼마 만에 듣나.', '첫물은 버리는 거라고들 하지. 나는 기다린 사람에게 준다네. 마시게.'],
    ['두물이 제일 맛있지. 첫물은 성급하고, 세물은 쓸쓸하거든.', '이 잔은 자네 걸세. 돌려줄 생각 말고, 또 와서 쓰게.'],
  ];
  // 풍차 꼭대기에 닿은 딸랑
  const WINDTOP = ['들려? 내 소리가 저 아래까지 가!', '지금 몇 시냐면… 모르는 시간이야! 아무도 안 쳐 본 시간!', '있잖아. 큰 종도 사실은 이거 치고 싶었을 거야.'];
  const RIDE = ['우아아아! 딸랑딸랑딸랑!', '더 높이! 더 높이!', '나 지금 노래하는 거야!'];
  // 늦은 편지
  const LETTERS = {
    keeper: { to: '늪의 등롱지기에게, 사공이', say: ['“배는 잘 있니? 비 새는 데는 이끼로 막으면 돼.”', '“내 노래 흉내는 그만하면 됐어. 이제 네 노래를 불러.”'] },
    boss: { to: '숲의 주인께, 여섯이 함께', say: ['“늦을 것 같다고 말씀드렸어야 했는데, 걱정하실까 봐 못 했습니다.”', '“하루만 더, 하지 마시고 먼저 주무세요. 가서 깨워 드리겠습니다.”'] },
    crab: { to: '가마 앞 소라게에게, 도공이', say: ['“가마는 사흘이면 연다. 네가 겁이 많아서 적어 둔다.”', '“잔은 일곱 개 구웠다. 하나는 네 거야.”'] },
    hat: { to: '숲 입구 의자, 내 모자 앞', say: ['“모자야. 거의 다 왔는데, 길이 안 보여.”', '“네가 없으니까 머리가 시려. 너는 안 추워?”', '“기다리다 심심하면, 마중 나와도 돼.”'] },
  };

  // ═════════════ 보스의 한마디: 왜 비켜 주지 않는지 / 잠들며 / 기억 버섯에서 다시 만났을 때 ═════════════
  const BOSS = {
    warden: { col: '#d9b8ff', come: '“내려놓아라. 돌아와서 쓸 연장이다.”', die: '“…녹슬지 않게 했다고, 전해 다오.”', again: '“또 왔나. 이번엔 네가 한번 들어 봐.”' },
    owl: { col: '#ffd59a', come: '“조용히. 종소리가 그치면, 돌아보는 이가 없어진다.”', die: '“…아. 그쳐도, 들리는구나.”', again: '“심심하던 참이야. 한 번 울리고 가렴.”' },
    keeper: { col: '#ffe9a8', come: '“이 배는 자리가 다 찼소. 빈자리에도 임자가 있소.”', die: '“손님은 없었소. …실은, 알고 있었소.”', again: '“빈자리 있소. 타시오.”' },
    boss: { col: '#ffb6a0', come: '“하루만 더. 그들이 떠난 밤에서 하루도 넘기지 않겠다.”', die: '“너는… 기다리지 않고, 걸었구나.”', again: '“어서 오너라. 이번에는 내가 손님을 맞는구나.”' },
    crab: { col: '#ffc88a', come: '“식으면 안 돼. 그 사람 그릇이 아직 안에 있어.”', die: '“열어 봐도… 되겠지. 다 익었을 게야.”', again: '“식었는데도 따뜻하지? 들어와.”' },
    hart: { col: '#e6ebff', come: '“달이 기울면 밤이 가고, 밤이 가면 그들은 늦은 이가 된다.”', die: '“무거웠어. …놓아도, 달은 거기 있구나.”', again: '“달 없이 뛰니 가볍다. 따라와 봐.”' },
    coil: { col: '#ffc89a', come: '“아직이야. 아직 덜 됐어. 손을 떼면 무너져.”', die: '“…아. 이런 모양이었구나, 나.”', again: '“다시 빚어 줄 텐가? 이번엔 예쁘게.”' },
    ear: { col: '#e0d4ff', come: '“한 귀는 온다 하고, 한 귀는 간다 하네. 너는 어느 쪽이냐?”', die: '“이제야… 두 귀가 같은 소리를 듣는구나.”', again: '“떡은 다 쪘다. 한 판 더 뛰자.”' },
  };
  // 스테이지에 처음 들어설 때
  const STAGE = { ember1: '왕좌 아래는 따뜻했다. 시간이 가지 않게 묻어 둔 불이, 아직 꺼지지 않은 채였다.', frost1: '불을 지나온 그림자가 다시 움직인다. 이제 모자란 것은 하나, 하늘에 없는 달이다.' };

  // ═════════════ 도입 · 뒷이야기 · 마중 ═════════════
  const INTRO = [['promise', '“달이 이지러지기 전에 돌아올게.”'], ['hold', '그래서 숲은, 달이 이지러지지 못하게 했다.'], ['still', '그날 밤이 아직 끝나지 않았다.'], ['rise', '기다리던 것 하나가, 의자에서 일어선다.']];
  const EPILOGUE = {
    blink: { if: k => k.q('glow') === 2, yes: '깜빡은 등불 안으로 돌아가지 않았다. 이제는 모자 위에서 깜빡인다.', no: '깜빡은 오늘도 무언가를 잊었다. 그래도 숲이 밝아진 것만은 잊지 않았다.' },
    post: { if: k => k.q('letters') === 2, yes: '소인의 가방은 비었다. 가벼워진 소인은 전보다 두 배 높이 뛰었다.', no: '소인은 남은 편지를 안고 길목에 섰다. 이번에는 문이 열릴 것이다.' },
    moro: { if: k => k.q('dial') === 2, yes: '모로는 저녁을 세 번 먹었다. 밀린 저녁이 아직 많이 남았다.', no: '모로의 해시계에 해가 들었다. 모로는 눈이 부셔서 보지 못했다.' },
    glove: { if: k => k.q('geode') === 2, yes: '왼짝은 시린 손을 마중하러 나섰다. 뭐라고 인사할지는 정하지 못했다.', no: '왼짝은 숲 입구에서 손을 흔들었다. 손이 곧 몸이라, 온몸으로 흔들었다.' },
    bell: { if: k => k.q('wind') === 2, yes: '딸랑은 아무도 쳐 본 적 없는 시간을 쳤다. 숲은 그것을 아침이라 부르기로 했다.', no: '딸랑은 아침을 몇 번 쳐야 하는지 몰라서, 그냥 많이 쳤다.' },
    simmer: { if: k => k.q('tea') === 2, yes: '뭉근은 잔을 일곱 개 놓고 물을 올렸다. 이번에는 알맞게 끓을 것이다.', no: '뭉근의 물은 아직 끓지 않았다. 손님도 아직이니, 늦은 것은 아니다.' },
  };
  const NOTYET = '숲 입구 의자에는, 아직 누군가를 기다리는 자리가 있다.';
  const DAWN = ['숲에 첫 아침이 왔다. 그림자들이 다시 길어졌다.', '나그네의 그림자는 숲 어귀를 지나고, 언덕을 넘고, 길 끝까지 닿았다.', '그 끝에, 누군가의 신발이 있었다.', '“거기 있었구나. 내 모자.”'];

  // 화면 글
  const UI = {
    talk: '말 걸기', look: '기억 만지기', next: '다음', skip: '건너뛰기', pick: '고르기', ok: '결정', flip: '빛과 그늘 뒤집기', light: '밝은 쪽', shade: '그늘 쪽', close: '닫기', mem: '기억', tapNext: '화면을 눌러 넘기기',
    took: '부탁을 맡았다', done: '부탁을 들어주었다', gem: '포자 결정', deliver: '편지를 곁에 놓아두었다', enough: '들려줄 이야기가 생겼다', chain: '이어 울린 고리',
    journal: '기록장', tabs: ['인물', '부탁', '기억', '모은 것'], nobody: '아직 만난 이가 없다', noquest: '아직 맡은 부탁이 없다', unknown: '? ? ?', where: '지금 있는 곳', riding: '갓 위', charm: '정표', reward: '받은 것', prog: '지금까지', dawn: '마중', flipNote: '달그림자를 얻으면 뒤집어 볼 수 있다', notyet: '어딘가에 아직 떠 있다', view: '펼쳐 보기', garland: '끝낸 부탁의 정표는 숲 입구 휴식처에 걸린다',
  };
  const TEXT = { MEMS, QUESTS, WHO, TEA, WINDTOP, RIDE, LETTERS, BOSS, STAGE, INTRO, EPILOGUE, NOTYET, DAWN, UI };
  window.STORY = { TEXT, SPOTS, MEMS, WINDMILL, GARLAND, create: G => create(G) };
  // ═════════════ 움직임 ═════════════
  function create(G) {
    const T = 24, ROOMS = window.WORLD.rooms, P = G.P, IDS = Object.keys(WHO), MEM = Object.fromEntries(MEMS.map(m => [m.id, m]));
    const tr = s => window.L10N && window.L10N.t ? window.L10N.t(s) : s;   // 줄바꿈·한 글자씩 나오기 전에 문장째로 옮김
    const cl = v => Math.max(0, Math.min(1, v)), ez = v => { v = cl(v); return v * v * (3 - 2 * v); }, HERO = () => P.x + 8;
    // 저장: S.story 하나. met 만난 이, seen 들은 이야기, q 부탁(1 맡음 2 끝남), mem 기억(1 밝은 쪽 3 그늘 쪽까지), let 전한 편지, pick 고른 답
    const st = () => { const s = G.S.story ||= {}; for (const k of ['met', 'seen', 'q', 'mem', 'let', 'pick', 'say', 'told', 'stage', 'last']) s[k] ||= {}; return s; };
    const chapter = S => S.hartDead ? 4 : S.crabDead ? 3 : S.bossDead ? 2 : 1;
    let gemKeys = null;
    const gems = S => { gemKeys ||= Object.values(ROOMS).flatMap(r => r.ents.filter(e => e.type === 'G').map(e => `${r.id}:${e.x},${e.y}`)); return gemKeys.filter(k => S.got[k]).length; };
    function facts() {
      const S = G.S, s = st();
      return { S, s, ch: chapter(S), q: id => s.q[id] || 0, mem: Object.keys(s.mem).length, under: Object.values(s.mem).filter(v => v === 3).length, gems: gems(S), geode: !!(S.perfect || {}).geode, dial: !!s.dial, rings: s.rings3 ? 3 : 0, letters: Object.keys(s.let).length, tea: s.tea || 0 };
    }
    const progress = (id, k) => Math.min(QUESTS[id].max, k.q(id) === 2 ? QUESTS[id].max : { glow: k.mem, gems: k.gems, geode: k.geode ? 1 : 0, wind: 0, letters: k.letters, tea: k.tea, rings: k.rings || chainN(), dial: k.dial ? 1 : 0, under: k.under }[id]);
    // 바닥이 바뀌었어도 공중에 뜨거나 벽에 박히지 않게, 가장 가까운 설 자리로
    function stands(r, x, y) { const g = r.grid, sol = c => c && '#=X'.includes(c), free = c => c === '.'; return x > 0 && x < r.w - 1 && y > 1 && y < r.h - 1 && sol(g[y + 1][x]) && free(g[y][x]) && (free(g[y - 1][x]) || g[y - 1][x] === '='); }
    function settle(q) {
      const r = ROOMS[q.room]; if (!r) return null; if (stands(r, q.x, q.y)) return q;
      let best = null, bd = 1e9; for (let y = 2; y < r.h - 1; y++) for (let x = 1; x < r.w - 1; x++) { const d = Math.abs(x - q.x) + Math.abs(y - q.y) * 1.5; if (d < bd && stands(r, x, y)) { bd = d; best = { room: q.room, x, y }; } }
      return best;
    }
    const spotOf = (id, S = G.S) => S.story && S.story.ride && id === 'bell' ? null : SPOTS[id][chapter(S)];

    // ── 방에 있는 것들 ──
    let here = [], marks = [], seenRoom = null, seenS = null, wasEcho = false, bubble = null, caps = [], chain = 0, lastHook = null, lastShade = 0, lastPhase = 0, won = null, rideT = 0, watchT = 0, hush = 0;
    const chainN = () => chain;
    function refresh() {
      if (G.S !== seenS) { caps = []; won = null; rideT = 0; lastShade = 0; }
      seenRoom = G.room; seenS = G.S; wasEcho = !!G.echo; bubble = null; chain = 0; lastHook = null; lastPhase = G.phase; here = []; marks = []; if (!G.room) return;
      if (G.echo) return;   // 기억 속의 싸움에는 아무도 없음
      for (const id of IDS) { const q = spotOf(id), p = q && q.room === G.room.id && settle(q); if (p) here.push({ id, x: p.x * T + 12, y: (p.y + 1) * T, face: -1, said: false, bow: 0, hot: 0 }); }
      for (const m of MEMS) if (m.room === G.room.id) { const p = settle(m); if (p) marks.push({ m, x: p.x * T + 12, y: (p.y + 1) * T, t: 0 }); }
      const s = st(), line = STAGE[G.room.id]; if (line && !s.stage[G.room.id]) { s.stage[G.room.id] = 1; say(line, '#ece4cc', 6.5, 1.2); }
    }
    function say(text, col = '#ece4cc', dur = 3.6, delay = 0) { caps.push({ text: tr(text), col, t: -delay, dur }); }
    const fighting = () => G.bosses().some(b => b && b.state !== 'sleep') || !!(G.fight && G.fight.on);
    // 가까이 있는 이나 기억 자국 (휴식처가 먼저)
    function near() {
      if (!G.room || P.dead || !P.onGround || G.transition || P.hazardT > 0 || G.nearBench() || fighting()) return null;
      let best = null, bd = 54; for (const o of [...here, ...marks]) { const d = Math.abs(HERO() - o.x); if (d < bd && Math.abs(P.y + P.h - o.y) < 30) { bd = d; best = o; } }
      return best;
    }
    // ── 다음에 할 이야기 ──
    const nextNode = (id, k = facts()) => WHO[id].talk.find(n => !k.s.seen[`${id}:${n.id}`] && (!n.if || n.if(k)) && !(n.done && !(k.q(n.done) || n.id === 'm12')) && !(n.quest && k.q(n.quest))) || null;
    const fresh = id => { const n = nextNode(id); return !!n; };
    // ── 대화 ──
    let talk = null;
    const L = (text, w) => ({ text: tr(text), w });
    function openTalk(o) { zAt = { x: o.npc ? (o.npc.x + HERO()) / 2 : HERO(), y: o.npc ? o.npc.y : P.y + P.h }; talk = Object.assign({ i: 0, n: 0, sel: 0, t: 0, wait: 0.12 }, o); G.mode = 'talk'; P.vx = 0; cut(); G.snd('select'); }
    function start(id) {
      const s = st(), k = facts(), node = nextNode(id, k), npc = here.find(h => h.id === id); s.met[id] ||= 1; s.last[id] = G.room.id;
      if (npc) npc.face = Math.sign(HERO() - npc.x) || npc.face;
      if (node) openTalk({ who: id, npc, node, lines: node.say.map(v => L(v)), ask: node.ask });
      else { const list = WHO[id].idle[k.ch] || WHO[id].idle[1], i = s.say[id] = (s.say[id] ?? -1) + 1; openTalk({ who: id, npc, lines: list[i % list.length].map(v => L(v)), end: id === 'post' && G.shop ? () => G.shop() : null }); }   // 소인은 인사 뒤에 소포 보관소를 엶
    }
    const custom = (id, lines, end) => openTalk({ who: id, npc: here.find(h => h.id === id), lines: lines.map(v => L(v)), end });
    const letterLines = kind => LETTERS[kind].say.map(v => L(v, kind));
    function advance() {
      const D = talk, line = D.lines[D.i]; if (!line) return closeTalk();
      if (D.n < line.text.length) { D.n = line.text.length; return; }
      if (D.i < D.lines.length - 1) { D.i++; D.n = 0; D.wait = 0; G.snd('tick'); return; }
      if (D.ask) return choose(D.sel);
      closeTalk();
    }
    const asking = () => talk && talk.ask && talk.i === talk.lines.length - 1 && talk.n >= talk.lines[talk.i].text.length;
    function choose(i) {
      const D = talk, s = st(), re = D.node.re[i]; s.pick[`${D.who}:${D.node.id}`] = i; D.ask = null; D.put = D.node.wait === i; G.snd('select');
      D.lines = re.map(v => L(v)); D.i = 0; D.n = 0;
    }
    function skipTalk() { const D = talk; if (D.ask) { if (asking()) return; D.i = D.lines.length - 1; D.n = 1e4; } else closeTalk(true); }
    // 너무 붙어 섰으면 겹쳐 보이지 않게 반걸음 물러섬 (설 수 있는 바닥에서만)
    function makeRoom(npc, dt) {
      const dx = HERO() - npc.x, d = Math.sign(dx) || -P.face || 1, want = npc.id === 'moro' ? 48 : 40; if (Math.abs(dx) >= want) return; const x = HERO() + d * 110 * dt, ty = Math.round((P.y + P.h) / T) - 1;
      if (stands(G.room, Math.floor((x + d * 9) / T), ty)) { P.x = x - 8; P.face = -d; }
    }
    function closeTalk() {
      const D = talk, s = st(), n = D.node;
      if (n && n.letter && !D.read && !D.put) { D.read = true; D.lines = letterLines(n.letter); D.i = D.n = 0; G.snd('map'); return; }
      talk = null; back(); if (D.who && WHO[D.who] && WHO[D.who].bye && D.npc) bubble = { npc: D.npc, text: tr(facts().ch === 4 ? '또 와.' : WHO[D.who].bye), t: 1.8 };
      if (D.npc) D.npc.said = true;
      if (n && !D.put) {
        s.seen[`${D.who}:${n.id}`] = 1;
        if (n.carry) { s.ride = 1; here = here.filter(h => h.id !== 'bell'); G.snd('pogo'); }
        if (n.gem) { G.S.shards += n.gem; G.snd('shard'); }
        if (n.quest && !s.q[n.quest]) accept(n.quest);
        if (n.done) finish(n.done);
        G.save(); if (n.then === 'dawn' && G.S.hartDead) return openScene({ kind: 'epi', cards: DAWN.map((v, i) => ({ dawn: i, text: v })) });
        if (n.then === 'shop') return G.shop();
      }
      if (D.end) D.end();
    }
    function accept(id) { st().q[id] = 1; G.snd('item'); G.popup(tr(QUESTS[id].name), tr(UI.took)); }
    function finish(id) { const s = st(); if (s.q[id] === 2) return; s.q[id] = 2; G.S.shards += QUESTS[id].gem; G.snd('ability'); G.popup(tr(QUESTS[id].name), `${tr(UI.done)}  ·  ${tr(UI.gem)} +${QUESTS[id].gem}`); G.save(); }
    // 창을 닫을 때: 넘기느라 누르고 있던 공격·점프가 그대로 이어지지 않게
    function cut() { for (const a of ['attack', 'jump', 'dash', 'up', 'heal', 'skill', 'shade']) { G.held[a] = false; G.pressed[a] = false; } Object.assign(P, { atkBuf: 0, jumpBuf: 0, dashBuf: 0, skillBuf: 0, shadeBuf: 0 }); }
    function back() { cut(); G.mode = 'play'; hush = 0.25; }

    // ── 그림자극 (도입 · 기억 · 뒷이야기) ──
    let scene = null;
    function openScene(o) { scene = Object.assign({ t: 0, i: 0, side: 0, flipT: 9, ret: 'play' }, o); G.mode = 'scene'; P.vx = 0; cut(); }
    function openMem(m, ret = 'play') {
      const s = st(), first = !s.mem[m.id]; if (ret === 'play') { s.mem[m.id] ||= 1; G.save(); }
      G.snd('toll', 0, 0.4); G.snd('gather'); openScene({ kind: 'mem', m, first, ret });
    }
    function flipMem() {
      if (!G.S.shade) { G.snd('deny'); return; }
      const s = st(); scene.side ^= 1; scene.flipT = 0; scene.t = Math.min(scene.t, 0.8); G.snd('release', 0, 0.5); G.snd('star');
      if (scene.side) { s.mem[scene.m.id] = 3; G.save(); }
    }
    const CARD = o => o.kind === 'intro' ? 3.5 : 4.6;
    function nextCard() { if (++scene.i >= scene.cards.length) closeScene(); else scene.t = 0; }
    function closeScene() {
      const o = scene; scene = null; cut();
      if (o.ret === 'journal') { G.mode = 'journal'; return; }
      if (o.kind === 'epi') { if (o.cards.some(c => c.dawn != null)) { st().dawn = 1; G.save(); } if (o.ret === 'ending') { G.mode = 'ending'; G.endT = G.END_EPI; return; } }
      back();
      if (o.kind === 'mem' && o.first) { const n = Object.keys(st().mem).length; G.popup(tr(o.m.title), `${tr(UI.mem)} ${n} / ${MEMS.length}`); G.snd('ready'); }
      if (o.kind === 'intro') { G.snd('wake'); G.banner(tr(G.room.name), '', 2.6); }
    }
    function startEpilogue() {
      const k = facts(), cards = IDS.filter(id => k.s.met[id]).map(id => ({ who: id, text: EPILOGUE[id].if(k) ? EPILOGUE[id].yes : EPILOGUE[id].no }));
      if (k.mem >= MEMS.length) cards.push(...DAWN.map((v, i) => ({ dawn: i, text: v }))); else if (cards.length || k.mem) cards.push({ text: NOTYET, seat: 1 });
      if (cards.length) openScene({ kind: 'epi', cards, ret: 'ending' });
    }

    // ── 매 순간 ──
    let zk = 0, zAt = null;   // 대화할 때 두 사람 쪽으로 다가가는 카메라 (글상자 위로 보이게)
    function zoom() {
      if (!zAt || zk < 0.01) return null; const e = ez(zk), z = 1 + 0.34 * e, fy = zAt.y - G.cam.y, to = fy + (Math.min(fy, 350) - fy) * e; return { x: cl((zAt.x - G.cam.x) / 960) * 960, y: (fy * z - to) / (z - 1), z };
    }
    function step(dt) {
      if (!G.room || G.mode === 'title') return;
      zk = cl(zk + (G.mode === 'talk' ? dt * 3.2 : -dt * 4.5));
      if (G.room !== seenRoom || G.S !== seenS || !!G.echo !== wasEcho) refresh();
      if (G.mode === 'talk' && talk) {
        const D = talk, line = D.lines[D.i]; D.t += dt; if (D.npc) makeRoom(D.npc, dt); if ((D.wait -= dt) > 0) return;
        if (line && D.n < line.text.length) { const was = Math.floor(D.n), c = line.text[was]; D.n += dt * ('…'.includes(c) ? 9 : /[.,?!]/.test(c) ? 12 : 34); const now = Math.floor(D.n); if (now > was && now % 4 === 0 && /[^\s.,…“”?!]/.test(line.text[now] || '')) voice(D.who, line.w); }
        return;
      }
      if (G.mode === 'scene' && scene) { scene.t += dt; scene.flipT += dt; if (scene.cards && scene.t > CARD(scene)) nextCard(); return; }
      if (G.mode === 'ending') { if (G.endInfo && !G.endInfo.story && G.endT >= G.END_EPI - 0.12) { G.endInfo.story = true; startEpilogue(); } return; }
      if (G.mode !== 'play') return;

      hush = Math.max(0, hush - dt); for (const m of marks) m.t += dt;
      if (caps.length) { const c = caps[0]; c.t += dt; if (c.t > c.dur) caps.shift(); }
      if (bubble && (bubble.t -= dt) <= 0) bubble = null;
      const S = G.S, s = st();
      // 보스의 한마디
      const b = G.coming(), d = G.dying();
      if (b && b.come && !b.come.said) { b.come.said = true; const B = BOSS[b.come.kind]; if (B) { caps = []; if (G.echo) say(tr(B.again), B.col, 3.4, 0.2); else if (b.come.full) say(tr(G.bossLine && G.bossLine(b.come.kind) || B.come), B.col, 3.7, 0.15); } }
      if (d && !d.saidDie && G.dieQ(d) > 0.3) { d.saidDie = true; const B = BOSS[d.dieKind]; if (G.echo) won = d.dieKind; else if (B) { caps = []; say(tr(B.die), B.col, 4); } }
      // 편지: 기억 속에서 이긴 뒤, 잠든 곁에
      if (won && !d && !G.echo && !G.bosses().some(Boolean) && P.onGround) { const w = won; won = null; if (LETTERS[w] && s.q.letters === 1 && !s.let[w]) { s.let[w] = 1; G.save(); openTalk({ who: null, lines: letterLines(w), end: () => G.popup(tr(UI.deliver), `${tr(QUESTS.letters.name)}  ${Object.keys(s.let).length} / 3`) }); return; } }
      if (P.dead) { chain = 0; won = null; return; }
      // 별 고리 이어 울리기
      if (P.hook && P.hook !== lastHook) { chain++; if (s.q.rings === 1 && !s.rings3) { G.snd('ready'); if (chain >= 3) { s.rings3 = 1; G.save(); } } } lastHook = P.hook;
      if (P.onGround && !P.hook) chain = 0;
      // 모로의 해시계
      const flip = P.shadeT > lastShade || G.phase !== lastPhase; lastShade = P.shadeT; lastPhase = G.phase;
      if (flip && s.q.dial === 1 && !s.dial) { const m = here.find(h => h.id === 'moro'); if (m && Math.abs(HERO() - m.x) < 110) { s.dial = 1; m.wait = 0.7; } }
      for (const h of here) if (h.wait && (h.wait -= dt) <= 0) { h.wait = 0; if (P.onGround) { start(h.id); return; } h.wait = 0.1; }
      // 뭉근의 화덕
      const tea = here.find(h => h.id === 'simmer');
      if (tea) for (const e of G.embers) if (Math.abs(e.x + 6 - tea.x) < 26 && e.y + 6 > tea.y - 44 && e.y < tea.y + 4) {
        e.life = 0; tea.hot = 6; G.burst(tea.x - 8, tea.y - 8, 18, '#ffb35a', 200, 0.6, 3); G.snd('flame', tea.x);
        if (s.q.tea === 1 && (!s.tea || (s.tea === 1 && s.seen['simmer:tea2']))) { const n = s.tea = (s.tea || 0) + 1; P.hp = S.maxHp; G.snd('heal'); G.save(); custom('simmer', TEA[n - 1], () => { if (n >= 2) finish('tea'); }); return; }
      }
      if (tea) tea.hot = Math.max(s.tea ? 0.6 : 0, tea.hot - dt);
      // 갓 위의 딸랑
      if (s.ride) {
        const w = (G.room.wind || []).find(w => w.fy < 0 && HERO() > w.x0 * T && HERO() < (w.x1 + 1) * T && P.y > w.y0 * T && P.y < (w.y1 + 1) * T); rideT -= dt;
        if (w && P.vy < -60 && rideT <= 0) { rideT = 5; s.rideN = (s.rideN || 0) + 1; say(tr(RIDE[s.rideN % RIDE.length]), '#ffe9a8', 2.2); G.snd('ready', HERO()); G.snd('shard', HERO()); }
        const W = WINDMILL, tx = HERO() / T, ty = (P.y + P.h - 2) / T;
        if (G.room.id === W.room && P.onGround && tx >= W.x0 && tx <= W.x1 + 1 && ty >= W.y0 && ty <= W.y1 + 1) { s.ride = 0; s.seen['bell:wind'] = 1; G.snd('toll', HERO(), 0.5); G.snd('release', HERO()); custom('bell', WINDTOP, () => finish('wind')); return; }
      }
      // 인사: 가까이 오면 한마디, 칼로 치면 한마디
      for (const h of here) {
        const dx = HERO() - h.x; if (Math.abs(dx) < 220) h.face = Math.sign(dx) || h.face;
        if (!h.said && Math.abs(dx) < 130 && Math.abs(P.y + P.h - h.y) < 60 && !bubble) { h.said = true; if (s.met[h.id]) bubble = { npc: h, text: tr(WHO[h.id].hi), t: 1.8 }; }
        if (P.atkT > 0 && !h.struck && Math.abs(dx) < 48 && Math.abs(P.y + P.h - h.y) < 44) { h.struck = 1.2; h.bow = 0.3; bubble = { npc: h, text: tr(WHO[h.id].hit), t: 1.6 }; G.snd(h.id === 'simmer' || h.id === 'bell' ? 'clink' : 'pop', h.x); }
        h.struck = Math.max(0, (h.struck || 0) - dt); h.bow = Math.max(0, h.bow - dt);
      }
      // 부탁이 다 되면 한 번 알림
      if ((watchT -= dt) <= 0) { watchT = 0.5; if (!G.popupOn && !fighting()) tell(); }
    }
    function tell() {
      const k = facts(), s = k.s, ready = { gems: k.gems >= 3, geode: k.geode, letters: k.letters >= 3, rings: k.rings >= 3, under: k.under >= 6, glow4: k.mem >= 4, glow8: k.mem >= 8, glow12: k.mem >= 12 };
      for (const id in ready) { const q = id.replace(/\d+/, ''); if (ready[id] && s.q[q] === 1 && !s.told[id]) { s.told[id] = 1; const node = nextNode(QUESTS[q].who, k); if (id.startsWith('glow') && !/^m\d/.test(node ? node.id : '')) continue; say(`${tr(QUESTS[q].name)}  ·  ${tr(UI.enough)}`, '#ffe9a8', 3.2); G.snd('ready'); return; } }
    }
    function voice(id, letter) { if (letter || !id) { G.snd('step', 0); return; } G.snd(WHO[id].voice, here.find(h => h.id === id)?.x ?? null); }

    // ── 입력 (메뉴 처리 맨 앞에서 부름. 여기서 처리했으면 true) ──
    const use = (...a) => a.some(k => G.consume(k)), ANY = ['jump', 'attack', 'confirm', 'skill', 'heal'];
    function menu() {
      if (G.mode === 'talk') {
        if (!talk) { G.mode = 'play'; return true; }
        if (asking()) { if (use('up', 'left')) { talk.sel = (talk.sel + talk.ask.length - 1) % talk.ask.length; G.snd('tick'); } if (use('down', 'right')) { talk.sel = (talk.sel + 1) % talk.ask.length; G.snd('tick'); } if (use(...ANY)) choose(talk.sel); use('dash', 'pause'); return true; }
        if (use('dash', 'pause')) skipTalk(); else if (use(...ANY, 'up', 'down')) advance(); return true;
      }
      if (G.mode === 'scene') {
        if (!scene) { G.mode = 'play'; return true; }
        if (scene.kind === 'mem') { if (use('shade', 'left', 'right')) flipMem(); else if (use('dash', 'pause')) closeScene(); else if (use(...ANY, 'up', 'down')) memNext(); return true; }
        if (use('dash', 'pause')) { scene.i = scene.cards.length; closeScene(); } else if (use(...ANY)) { if (scene.t > 0.25) nextCard(); } return true;
      }
      if (G.mode === 'journal') { journalKeys(); return true; }
      if (G.mode !== 'play') return false;
      if (G.pressed.journal) { G.consume('journal'); if (!P.dead) openJournal('play'); return true; }
      if (G.pressed.up && hush <= 0) { const o = near(); if (o) { G.consume('up'); o.m ? openMem(o.m) : start(o.id); return true; } }
      return false;
    }
    const memLines = () => scene.m[scene.side ? 'shade' : 'light'].length;
    const memShown = () => Math.min(memLines(), Math.floor(Math.max(0, scene.t - 0.7) / 1.7) + 1);
    function memNext() { if (scene.t < 0.7 + (memLines() - 1) * 1.7) scene.t = 0.7 + (memLines() - 1) * 1.7 + 0.6; else closeScene(); }

    // ── 기록장 ──
    let jr = null;
    function openJournal(ret = 'pause') { jr = { tab: jr ? jr.tab : 0, sel: [0, 0, 0, 0], ret }; G.mode = 'journal'; cut(); G.snd('map'); }
    function closeJournal() { const r = jr.ret; if (r === 'pause') { cut(); G.mode = 'pause'; } else back(); G.snd('map'); }
    const jrCount = () => jr.tab === 3 ? G.relics.n : jr.tab === 0 ? IDS.length : jr.tab === 1 ? Math.max(1, Object.keys(QUESTS).filter(q => st().q[q]).length) : MEMS.length + (st().dawn ? 1 : 0);
    function setTab(i) { jr.tab = (i + 4) % 4; G.snd('tick'); }
    function jrOpen() { if (jr.tab !== 2) return; const i = jr.sel[2], m = MEMS[i]; if (!m) { openScene({ kind: 'epi', ret: 'journal', cards: DAWN.map((v, j) => ({ dawn: j, text: v })) }); return; } if (st().mem[m.id]) openMem(m, 'journal'); else G.snd('deny'); }
    function journalKeys() {
      if (use('pause', 'journal', 'dash', 'map')) return closeJournal();
      if (use('shade')) return setTab(jr.tab - 1); if (use('skill')) return setTab(jr.tab + 1);   // 패드 LB·RB, 키보드 Q·E
      const n = jrCount(), c = jr.tab === 3 ? G.relics.cols : jr.tab === 2 ? 4 : 1; let i = jr.sel[jr.tab];
      if (use('left')) { if (c > 1 && i % c) i--; else return setTab(jr.tab - 1); }
      else if (use('right')) { if (c > 1 && i % c < c - 1 && i < n - 1) i++; else return setTab(jr.tab + 1); }
      else if (use('up')) i = i - c < 0 ? i : i - c; else if (use('down')) i = i + c >= n ? i : i + c;
      else { if (use('jump', 'confirm', 'attack')) jrOpen(); return; }
      if (i !== jr.sel[jr.tab]) { jr.sel[jr.tab] = i; G.snd('tick'); }
    }

    // ═════════════ 인물 그림: 발밑이 원점, 오른쪽을 봄. o = {talk: 입 벌림 0~1, bow: 절 0~1, hot: 화덕 불, lamp: 되찾은 기억 0~1} ═════════════
    const { mass, limb, poly, ell, dots, strokes, halo, litSprite, hexA, rnd, toadstool, INK } = G.draw, sw = (t, a, b = 0) => Math.sin(t * a + b);
    const shut = (t, i) => (t + i * 1.37) % 4.1 < 0.13;
    function eyes(list, closed, r = 1.7, col = '#2a1712', white = false) {
      if (closed) { strokes(col, 1.2, () => { for (const [x, y] of list) { G.ctx.moveTo(x - r, y); G.ctx.quadraticCurveTo(x, y + r * 0.9, x + r, y); } }); return; }
      if (white) for (const [x, y] of list) mass(ell(x, y, r * 1.7, r * 1.8), '#fffaf0', x - r * 2, y - r * 2, r * 4, r * 4, { lw: 1.1, s: 0.8 });
      dots(col, list.map(([x, y]) => [x + (white ? 0.6 : 0), y, r, 1.25])); dots('#fff', list.map(([x, y]) => [x - r * 0.3 + (white ? 0.6 : 0), y - r * 0.55, r * 0.36]));
    }
    const mouth = (x, y, w, k, col = '#6b2a2a') => k > 0.12 ? dots(col, [[x, y, w, 0.35 + k * 0.75]]) : strokes('rgba(50,20,20,0.85)', 1, () => { G.ctx.moveTo(x - w, y - 0.4); G.ctx.quadraticCurveTo(x, y + w * 0.6, x + w, y - 0.4); });
    const DRAW = {
      // 깜빡: 유리 꼬리등을 단 통통한 반딧불. 깨진 등불 고리를 스카프처럼 두름
      blink(t, o) {
        const c = G.ctx, y = -22 + sw(t, 2.1) * 2.4, on = Math.max(0, Math.min(1, 0.35 + 0.65 * sw(t, 3.3) + (sw(t, 11) > 0.8 ? -0.6 : 0))) * (0.45 + 0.55 * (o.lamp || 0)), lit = '#ffe98a';
        c.save(); c.translate(0, y);
        for (const s of [1, 0.7]) { c.save(); c.translate(-4, -5); c.rotate(-0.7 - s * 0.35 + sw(t, 34, s) * 0.22); mass(ell(-9 * s, 0, 10 * s, 3.8), 'rgba(214,240,255,0.55)', -19 * s, -4, 20 * s, 8, { lw: 1, s: 1 }); c.restore(); }
        c.save(); c.translate(-5, 9); c.rotate(0.35 + sw(t, 2.1, 1) * 0.08); halo(14 + 22 * on, lit, 0.25 + 0.6 * on);
        mass(poly([[-4.6, -5], [4.6, -5], [7.6, 1, 5.2, 7.4], [0, 11.4, -5.2, 7.4], [-7.6, 1, -4.6, -5]]), on > 0.4 ? '#fff0a0' : '#b7a25c', -6, -5, 12, 15, { lw: 1.4, s: 2 });
        strokes('rgba(120,80,20,0.55)', 0.9, () => { c.moveTo(-5.6, 0); c.quadraticCurveTo(0, 2, 5.6, 0); c.moveTo(-5, 4.6); c.quadraticCurveTo(0, 6.4, 5, 4.6); }); dots(`rgba(255,255,240,${0.35 + on * 0.6})`, [[-1.6, 2, 2.2]]); c.restore();
        mass(ell(0, 0, 7.4, 8.4), '#8a5a44', -7, -8, 15, 17, { lw: 1.5, s: 2 });
        mass(poly([[-6.6, 2.6], [0, 6, 7, 1.8], [7.6, 4, 6, 5], [0, 9, -6, 5.6], [-7.8, 4.4, -6.6, 2.6]]), '#c8a24e', -7, 2, 14, 6, { lw: 1.2, s: 1 });   // 등불 고리
        for (const q of [-1, 1]) limb([[3 + q, 3], [7 + q, 5 + q * 1.4 + sw(t, 3, q) * 0.8]], 1.5, '#8a5a44');
        mass(ell(3, -9, 8.2, 7), '#a8705a', -5, -16, 16, 14, { lw: 1.5, s: 1.8 });
        for (const q of [0, 1]) { const ax = 1 + q * 5, tx = ax + 2 + q * 3 + sw(t, 2.6, q) * 1.2; strokes(INK, 2.2, () => { c.moveTo(ax, -15); c.quadraticCurveTo(ax, -21, tx, -23); }); strokes('#a8705a', 1, () => { c.moveTo(ax, -15); c.quadraticCurveTo(ax, -21, tx, -23); }); dots('#ffe98a', [[tx, -23.4, 1.7]]); }
        eyes([[2.4, -9.4], [8, -9.2]], shut(t, 1), 1.9, '#2a1712', true); dots('rgba(255,140,120,0.6)', [[0, -5.4, 1.6, 0.7]]); mouth(5.6, -4.8, 1.5, o.talk || 0); c.restore();
      },
      // 소인: 절하는 방아깨비. 날개는 접은 편지 봉투, 이마에는 우표
      post(t, o) {
        const c = G.ctx, b = o.bow || 0, br = sw(t, 1.8) * 0.5, G1 = '#a9c65a', G2 = '#7c9a40';
        for (const [x, q] of [[-5, 1], [-2, 0]]) limb([[x, -13], [x - 9 - q, -31 + br + b * 4], [x - 12 - q * 2, 0]], q ? 2.2 : 2.8, q ? G2 : G1);
        for (const x of [2, 6]) limb([[x, -11 + b * 3], [x + 4, -7], [x + 3.4, 0]], 1.8, G2);
        c.save(); c.translate(-2, -12); c.rotate(-0.42 + b * 0.5);
        mass(poly([[-17, 3], [-8, -5, 6, -5.4], [11, -3, 9, 3], [-2, 7, -17, 3]]), G1, -17, -5, 27, 11, { lw: 1.5, s: 2 });
        mass(poly([[-20, -1], [-3, -10.4], [6.6, -6], [-9, 4]]), '#fff3d8', -20, -10, 27, 14, { lw: 1.4, s: 1.4 }); strokes('rgba(140,96,60,0.7)', 0.9, () => { c.moveTo(-20, -1); c.lineTo(-6, -3); c.lineTo(-3, -10.4); }); dots('#d8574a', [[-6.2, -3.2, 2]]);
        c.save(); c.translate(9, -4); c.rotate(b * 0.9 + sw(t, 1.8) * 0.03);
        limb([[4, -5], [10, -14], [15 + sw(t, 2) * 1.4, -13]], 0.7, G2); limb([[2, -6], [5, -16], [10 + sw(t, 2, 1) * 1.4, -18]], 0.7, G1);
        mass(poly([[-4, 3], [-3.4, -7, 5, -9], [13.6, -6, 14.6, 0.4], [10, 5, -4, 3]]), G1, -4, -9, 18, 13, { lw: 1.5, s: 1.8 });
        c.save(); c.translate(2.4, -6.6); c.rotate(-0.4); mass(poly([[-2.6, -3], [2.6, -3], [2.6, 3], [-2.6, 3]]), '#e2705c', -2.6, -3, 5.2, 6, { lw: 1, s: 0.8 }); dots('#fff3d8', [[0, 0, 1.2]]); c.restore();
        eyes([[7.4, -3.4]], shut(t, 2), 1.9, '#26220f', true); mouth(11.6, 1.6, 1.7, o.talk || 0); c.restore(); c.restore();
        mass(poly([[-9, -12 + b * 2], [2, -11 + b * 2], [1, -3 + b], [-8, -4 + b]]), '#a06a44', -9, -12, 11, 9, { lw: 1.3, s: 1.2 }); strokes('#e8c890', 1, () => { c.moveTo(-8.4, -9 + b * 2); c.lineTo(1.4, -8 + b * 2); });   // 우편 가방
      },
      // 모로: 까만 안경을 쓴 두더지가 해시계에 옆으로 기대 있음
      moro(t, o) {
        const c = G.ctx, br = sw(t, 1.5) * 0.6, a = o.sun ? t * 0.35 : -0.5;
        mass(poly([[8, 0], [10, -9], [22, -9], [24, 0]]), '#9a92a6', 8, -9, 16, 9, { lw: 1.4, s: 1.6 }); mass(ell(16, -10.6, 12.4, 4), '#c9c2d4', 4, -14.6, 25, 8, { lw: 1.5, s: 1.2 });
        c.save(); ell(16, -10.6, 11, 3)(); c.clip(); c.fillStyle = 'rgba(40,26,66,0.6)'; c.beginPath(); c.moveTo(15, -10.6); c.lineTo(16 + Math.cos(a) * 14, -10.6 + Math.sin(a) * 4.4 - 1.2); c.lineTo(16 + Math.cos(a) * 14, -10.6 + Math.sin(a) * 4.4 + 1.6); c.closePath(); c.fill(); c.restore();
        mass(poly([[14, -10.4], [18, -10.4], [19, -21]]), '#ffd06a', 14, -21, 5, 11, { lw: 1.2, s: 0.9 }); dots('rgba(90,70,110,0.8)', [[7, -10.6, 0.8], [25, -10.6, 0.8], [16, -13.4, 0.8], [16, -7.8, 0.8]]);
        mass(poly([[-19, 0], [-22, -13, -12, -21 + br], [-2, -27 + br, 5, -17 + br], [9, -8, 5, 0]]), '#6d5a78', -20, -24, 27, 24, { lw: 1.7, s: 3 });
        mass(poly([[-9, 0], [-9, -9, -3, -10], [4, -9, 3, 0]]), '#b9a4bd', -9, -10, 12, 10, { lw: 1.1, s: 1.4 });
        c.save(); c.translate(-2, -20 + br); c.rotate(-0.14 + sw(t, 1.5, 1) * 0.03);
        mass(poly([[-9, 4], [-10, -8, 0, -9], [9, -8, 15, 0.6], [16, 3, 13, 4], [4, 9, -9, 4]]), '#7d6a88', -9, -9, 24, 15, { lw: 1.6, s: 2 });
        mass(ell(15, 0.4, 2.5, 2.2), '#ff9aa8', 12, -2, 5, 5, { lw: 1.2, s: 0.8 }); strokes('rgba(30,20,40,0.7)', 0.7, () => { for (const d of [-2, 0.6, 3]) { c.moveTo(10, 2); c.lineTo(17.5, 3 + d); } });
        mass(ell(1.6, -2.4, 3.6, 3.4), '#1c1626', -2, -6, 7, 7, { lw: 1.2, s: 0.8 }); mass(ell(9, -2.2, 3.3, 3.2), '#1c1626', 5, -6, 7, 7, { lw: 1.2, s: 0.8 }); strokes('#c8a24e', 1, () => { c.moveTo(4.8, -3); c.lineTo(6, -3); c.moveTo(-2, -3); c.lineTo(-8, -4.4); }); dots('rgba(255,255,255,0.85)', [[0.6, -3.8, 0.9], [8, -3.6, 0.9]]);
        mouth(8, 4, 2, o.talk || 0); c.restore();
        for (const [x, y] of [[4, -13 + br], [-13, -5]]) { mass(poly([[x - 3, y - 3], [x + 4, y - 5, x + 7, y], [x + 4, y + 4, x - 3, y + 3]]), '#f0b0a8', x - 3, y - 4, 10, 8, { lw: 1.3, s: 1.2 }); strokes('#fff0e0', 1.1, () => { for (const d of [-1.6, 0.4, 2.2]) { c.moveTo(x + 5, y + d); c.lineTo(x + 8.4, y + d * 1.4); } }); }
      },
      // 왼짝: 손가락 끝으로 서는 가죽 장갑. 소매 속 어둠에서 눈이 내다봄
      glove(t, o) {
        const c = G.ctx, br = sw(t, 2) * 0.6, tap = Math.max(0, sw(t, 1.1) - 0.86) * 18, col = '#c98a4e';
        for (const [x, l, k] of [[-8, 0, 0], [-3, 0.4, 0], [2.4, 0, 0], [7.4, 0, tap]]) mass(poly([[x - 2.8, -14], [x - 3.4, -5, x - 2.6, -1.6 - k], [x, 1.4 - k + l * 0.2, x + 2.6, -1.6 - k], [x + 3.2, -6, x + 2.8, -14]]), col, x - 3, -14, 6, 14, { lw: 1.4, s: 1.3 });
        limb([[7, -16 + br], [14, -17 + br + sw(t, 2.4) * 1.2], [16.6, -12 + br]], 4.6, col);   // 엄지
        mass(poly([[-10.6, -11], [-13, -20 + br, -10, -25 + br], [0, -28 + br, 10, -25 + br], [12.6, -19 + br, 10, -11], [0, -8, -10.6, -11]]), col, -12, -26, 24, 16, { lw: 1.6, s: 2.4 });
        mass(poly([[-3, -21 + br], [4, -21.6 + br], [4.4, -15 + br], [-2.6, -14.4 + br]]), '#8fa3b8', -3, -22, 7, 8, { lw: 1, s: 0.9 }); strokes('#fff0d0', 0.9, () => { for (const [a, b, q, r] of [[-3.6, -19, -1.8, -19], [-3.4, -16.4, -1.6, -16.4], [3, -19.4, 5, -19.4], [3.2, -16.6, 5.2, -16.6]]) { c.moveTo(a, b + br); c.lineTo(q, r + br); } });
        c.save(); c.translate(0, -25 + br); c.rotate(sw(t, 0.9) * 0.04);
        mass(poly([[-10, 2], [-13.4, -12], [0, -15, 13.4, -12], [10, 2], [0, 5, -10, 2]]), '#a8683a', -13, -13, 26, 16, { lw: 1.6, s: 2 }); strokes('rgba(255,226,170,0.8)', 1, () => { for (let i = -4; i <= 4; i++) { c.moveTo(i * 2.6, 0.6); c.lineTo(i * 2.6 + 1.2, 0.6); } });
        mass(ell(0, -11.4, 12.4, 4.6), '#1a1210', -12, -16, 25, 9, { lw: 1.4, s: 0.6 }); eyes([[1, -11.6], [7, -11.4]], shut(t, 4), 1.7, '#ffe6a0'); strokes('#ffe6a0', 1.2, () => { c.moveTo(-1.4, -14.4); c.lineTo(2.6, -13.6); c.moveTo(9, -14); c.lineTo(5.4, -13.4); });
        c.restore(); if (o.talk > 0.12) strokes('#fff0d0', 1.4, () => { c.moveTo(-5, -12.6 + br); c.quadraticCurveTo(0, -12.6 + br + o.talk * 3, 6, -12.8 + br); });
      },
      // 딸랑: 입이 곧 소리 틈인 놋쇠 방울
      bell(t, o) {
        const c = G.ctx, hop = o.ride ? 0 : Math.abs(sw(t, 3.2)) * 1.6, r = sw(t, 3.2) * 0.1 + (o.talk || 0) * sw(t, 30) * 0.07, up = o.ride ? 0 : -hop;
        if (!o.ride) for (const s of [-1, 1]) { limb([[s * 3, -8 + up], [s * 4.4, -4], [s * 3.8 + 0.8, 0]], 1.7, '#8a5a3a'); dots(INK, [[s * 3.8 + 2, 0, 2.3, 0.5]]); }
        c.save(); c.translate(0, -16 + up + (o.ride ? 6 : 0)); c.rotate(r);
        strokes(INK, 4, () => { c.moveTo(-2.6, -10); c.ellipse(0, -12.4, 3, 3.6, 0, 2.6, 0.5 + Math.PI * 2 - 6.2 + 6.28); }); mass(ell(0, -12.4, 3.4, 3.8), '#c98f2e', -3.4, -16, 7, 8, { lw: 1.3, s: 0.8 }); dots('#2a1a10', [[0, -12.6, 1.4, 1.2]]);
        mass(ell(0, 0, 10.4, 10), '#ffc94e', -10, -10, 21, 20, { lw: 1.7, s: 2.8 }); strokes('rgba(150,84,20,0.8)', 1.2, () => { c.moveTo(-10, -1.4); c.quadraticCurveTo(0, 1.4, 10, -1.4); });
        mass(poly([[-5, -9.6], [-12, -15, -13, -9], [-10, -6, -5, -9.6]]), '#ff7f6e', -13, -14, 9, 8, { lw: 1.2, s: 1 }); mass(poly([[-4, -9.4], [-9, -4, -12, -3], [-13, -7, -4, -9.4]]), '#ff9a80', -12, -9, 9, 7, { lw: 1.1, s: 0.8 });   // 리본
        eyes([[0.4, -3.6], [6, -3.8]], shut(t, 5), 1.6); const k = 1.2 + (o.talk || 0) * 3; mass(poly([[-3, 4.4], [2.6, 4.4 - k * 0.4, 8, 3.6], [2.8, 4.8 + k, -3, 4.4]]), '#3a1c14', -3, 3, 11, 5, { lw: 1.1, s: 0.5 }); dots('#fff0c0', [[2.8, 5.4 + k * 0.2, 1]]); c.restore();
      },
      // 뭉근: 찌그러진 구리 주전자를 진 달팽이. 돌 화덕 위에 앉아 있음
      simmer(t, o) {
        const c = G.ctx, br = sw(t, 1.2) * 0.6, hot = Math.min(1, o.hot || 0);
        mass(poly([[-19, 0], [-20, -8, -13, -9], [6, -9.6], [13, -8, 12, 0]]), '#8d8794', -19, -9, 31, 9, { lw: 1.6, s: 2 }); mass(poly([[-10, 0], [-10, -6, -3.6, -6.4], [3, -6, 3, 0]]), hot > 0.05 ? '#5a2412' : '#241c22', -10, -6, 13, 6, { lw: 1.2, s: 0.6 });
        if (hot > 0.05) { c.save(); c.translate(-3.5, -3); halo(20 * hot + 8, '#ff9a4a', 0.6 * hot); c.restore(); for (const q of [-1, 0, 1]) { const h = (4 + 2 * sw(t, 9, q * 2)) * hot; mass(poly([[-5.4 + q * 3, -0.4], [-5.6 + q * 3, -h, -3.5 + q * 3, -h - 1.4], [-1.4 + q * 3, -h * 0.6, -1.8 + q * 3, -0.4]]), q ? '#ff9a3c' : '#ffd45a', -5 + q * 3, -h, 4, h, { lw: 0.8, s: 0.5 }); } }
        c.save(); c.translate(0, -9);
        mass(poly([[-20, 0.4], [-12, -4.4, 2, -4.4], [12, -4, 15, -13 + br], [21, -15 + br, 21.6, -8 + br], [21, 0.6, 12, 0.6]]), '#d9b48c', -20, -14, 42, 15, { lw: 1.5, s: 2 });
        for (const q of [0, 1]) { const x = 16.4 + q * 4, d = sw(t, 1.4, q) * 0.8; limb([[x, -12 + br], [x + 1 + d, -19 + br]], 1.5, '#d9b48c'); eyes([[x + 1.2 + d, -20 + br]], shut(t, 6), 1.3, '#2a1712', true); strokes('#a87a56', 1.6, () => { c.moveTo(x - 1.4 + d, -21.6 + br); c.lineTo(x + 3.6 + d, -21.2 + br); }); }
        mouth(19.4, -7.4 + br, 1.5, o.talk || 0);
        strokes(INK, 4.4, () => { c.moveTo(-14, -17 + br); c.quadraticCurveTo(-3, -34 + br, 8, -17 + br); }); strokes('#8a5a3a', 2.2, () => { c.moveTo(-14, -17 + br); c.quadraticCurveTo(-3, -34 + br, 8, -17 + br); });   // 손잡이
        limb([[-13, -9 + br], [-20, -13 + br], [-22, -19 + br]], 3.4, '#c0703e');   // 주둥이
        mass(poly([[-14, -3], [-17, -14 + br, -9, -18 + br], [4, -18 + br], [12, -14 + br, 9, -3], [-2, -0.6, -14, -3]]), '#d07c46', -15, -18, 25, 17, { lw: 1.7, s: 3 }); strokes('rgba(255,220,180,0.8)', 1, () => { c.moveTo(-3, -4); c.arc(-3, -9, 5, 1.57, -2.6, true); c.moveTo(-0.6, -9); c.arc(-3, -9, 2.2, 0, 3.6); });
        const lid = hot > 0.3 ? Math.max(0, sw(t, 13)) * 1.4 : 0; mass(poly([[-9, -17.4 + br - lid], [-3, -22 + br - lid, 4, -17.4 + br - lid]]), '#e09a5e', -9, -21, 13, 4, { lw: 1.4, s: 1 }); mass(ell(-2.6, -21.4 + br - lid, 1.9, 1.7), '#ffd98a', -4, -23, 4, 4, { lw: 1.1, s: 0.7 });
        if (hot > 0.3) for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i / 4) % 1; dots(`rgba(255,250,240,${0.42 * (1 - u) * hot})`, [[-22 + sw(t, 2, i) * 3 - u * 4, -20 - u * 22, 2 + u * 4]]); }
        c.restore();
      },
    };
    const lampOf = k => k.q('glow') === 2 ? 1 : k.mem / MEMS.length;
    const stateOf = (id, k, h) => ({ hot: id === 'simmer' ? (h ? h.hot : k.tea ? 1 : 0) : 0, lamp: lampOf(k), sun: k.dial || k.ch !== 1 && k.ch !== 3 });
    const FACE = { blink: [2.4, 0, 4], post: [2, -10, 0], moro: [2.2, -6, 2], glove: [2.4, -4, 0], bell: [2.7, 0, 0], simmer: [2.1, 0, 0] };   // 초상: 크기, 옮김
    // 크게 세우기 (초상, 뒷이야기, 기록장)
    function big(id, x, y, k, face, t, o) { const c = G.ctx; c.save(); c.translate(x, y); c.scale(k, k); try { litSprite(0, -20, 62, 12, () => { G.flip(face); G.ctx.scale(face, 1); DRAW[id](t, o); }, 'rgba(255,240,205,0.5)'); } finally { c.restore(); } }

    // 정표: 부탁마다 다른 작은 물건 (원점 중심, 반지름 약 8)
    const CHARM = {
      glow: t => { halo(18, '#ffe98a', 0.5 + 0.15 * sw(t, 3)); mass(poly([[-5, -4], [5, -4], [6, 5], [-6, 5]]), '#fff0a8', -6, -4, 12, 9, { lw: 1.2, s: 1 }); mass(poly([[-6, -4], [0, -9, 6, -4]]), '#b87c4c', -6, -8, 12, 4, { lw: 1.2, s: 0.8 }); },
      gems: () => { for (const [x, y, k] of [[-4, 2, 0.8], [4, 2, 0.8], [0, -3, 1]]) mass(poly([[x, y - 6 * k], [x + 4 * k, y], [x, y + 6 * k], [x - 4 * k, y]]), '#ffd05e', x - 4, y - 6, 8, 12, { lw: 1.1, s: 0.9 }); },
      geode: () => { mass(ell(0, 0, 6.4, 6.4), '#c98a4e', -6, -6, 13, 13, { lw: 1.2, s: 1.4 }); strokes('#fff0d0', 1, () => { for (const y of [-3, 0, 3]) { G.ctx.moveTo(-5, y); G.ctx.quadraticCurveTo(0, y + 2, 5, y - 1); } }); },
      wind: t => { G.ctx.save(); G.ctx.rotate(t * 1.4); for (let i = 0; i < 4; i++) { G.ctx.rotate(Math.PI / 2); mass(poly([[0, 0], [3, -8, 8, -5], [5, -1, 0, 0]]), i % 2 ? '#ff9a80' : '#fff3d8', 0, -7, 8, 7, { lw: 1.1, s: 0.8 }); } G.ctx.restore(); dots('#ffc94e', [[0, 0, 2]]); },
      letters: () => { mass(poly([[-8, -5], [8, -5], [8, 5], [-8, 5]]), '#fff3d8', -8, -5, 16, 10, { lw: 1.2, s: 1 }); strokes('rgba(140,96,60,0.8)', 1, () => { G.ctx.moveTo(-8, -5); G.ctx.lineTo(0, 1); G.ctx.lineTo(8, -5); }); dots('#d8574a', [[0, 1, 2]]); },
      tea: t => { mass(poly([[-6, -4], [6, -4], [5, 5, 0, 5.4], [-5, 5, -6, -4]]), '#8fc0b0', -6, -4, 12, 10, { lw: 1.2, s: 1.4 }); mass(ell(0, -4, 6, 1.8), '#c07a3e', -6, -6, 12, 4, { lw: 1, s: 0.5 }); dots(`rgba(255,250,240,${0.3 + 0.15 * sw(t, 2)})`, [[-1, -9, 2], [1.6, -12, 1.6]]); },
      rings: t => { for (const [i, x] of [-6, 0, 6].entries()) { const y = (i === 1 ? 2 : -2) + sw(t, 2, i); mass(poly(Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 1.9 : 4.4; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; })), '#ffe9a0', x - 4, y - 4, 8, 8, { lw: 1, s: 0.7 }); } },
      dial: t => { mass(ell(0, 2, 8, 4), '#c9c2d4', -8, -2, 16, 8, { lw: 1.2, s: 1 }); strokes('rgba(40,26,66,0.7)', 1.6, () => { G.ctx.moveTo(0, 2); G.ctx.lineTo(Math.cos(t * 0.35) * 6, 2 + Math.sin(t * 0.35) * 2.6); }); mass(poly([[-1.6, 2], [1.6, 2], [2, -7]]), '#ffd06a', -2, -7, 4, 9, { lw: 1, s: 0.6 }); },
      under: t => orb(0, 0, 7, t, 1),
    };
    // 반은 밝고 반은 어두운 동그라미. 천천히 돌며 밝은 쪽과 그늘 쪽이 자리를 바꿈
    function orb(x, y, r, t, on) {
      const c = G.ctx; c.save(); c.translate(x, y); c.rotate(-0.5 + t * 0.55); ell(0, 0, r, r)(); c.fillStyle = '#26305c'; c.fill();
      c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); c.quadraticCurveTo(-r * 0.7, 0, 0, r); c.closePath(); c.fillStyle = on ? '#fff0be' : '#ffe08a'; c.fill();
      strokes(INK, Math.max(1, r * 0.16), () => c.arc(0, 0, r, 0, 7)); dots('rgba(255,255,255,0.7)', [[-r * 0.36, -r * 0.42, r * 0.17]]); c.restore();
    }
    function drawMark(q, t) {
      const s = st(), v = s.mem[q.m.id], c = G.ctx, y = q.y - 34 + sw(t, 1.6, q.x) * 3;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; if (Math.sin(a) < 0.2) toadstool(q.x + Math.cos(a) * 17, q.y + 1 + Math.sin(a) * 2, 4 + i % 3, 2.8, v ? '#8a86a8' : i % 2 ? '#ffe08a' : '#7f8ad8', '#f2ecff', 0.4); }
      c.save(); c.translate(q.x, y); halo(v ? 24 : 40 + 5 * sw(t, 2.4), i2(v), v ? 0.35 : 0.65); c.restore(); if (!v) for (let i = 0; i < 6; i++) { const u = (t * 0.3 + i / 6) % 1; dots(hexA(i % 2 ? '#ffe9a8' : '#aab4ff', 0.8 * Math.sin(u * Math.PI)), [[q.x + sw(t, 0.9, i * 2.1) * 16, q.y - 4 - u * 46, 1.4]]); }
      orb(q.x, y, v ? 8 : 10.5, v ? (v === 3 ? 0.9 : 0) : t, v);
    }
    const i2 = v => v ? '#c9c4f0' : '#fff0b8';
    // 새 이야기가 있으면 금빛, 없으면 흐린 말풍선 표시
    function sign(x, y, on, t) { const c = G.ctx; y += sw(t, 3) * 1.6; c.save(); c.translate(x, y); if (on) halo(20, '#ffd86a', 0.5); mass(poly([[-9, -6], [0, -9, 9, -6], [11, 0, 8, 4], [2, 6, 0, 5.4], [-1, 10], [-4, 5], [-11, 3, -9, -6]]), on ? '#ffe08a' : 'rgba(210,205,190,0.8)', -10, -8, 20, 16, { lw: 1.4, s: 1.4 }); dots('#3a2416', [[-4.4, -1, 1.4], [0, -1, 1.4], [4.4, -1, 1.4]]); c.restore(); }
    function drawWorld(t) {
      if (!G.room || (!here.length && !marks.length && !st().ride && G.room.id !== GARLAND.room)) return;
      const k = facts(); if (G.room.id === GARLAND.room) drawGarland(t, k);
      for (const m of marks) if (!off(m.x)) drawMark(m, t);
      for (const h of here) {
        if (off(h.x)) continue;
        const T1 = talk && talk.who === h.id && talk.lines[talk.i], sp = T1 && !T1.w && talk.n < T1.text.length, tk = sp ? Math.abs(sw(t, 17)) : 0, bow = h.id === 'post' ? Math.max(0, sw(t, 0.8, 1) - 0.72) * 3 : 0;
        G.shadow(h.x, h.y, 16); litSprite(h.x, h.y - 20, 58, 9, () => { const c = G.ctx; c.translate(h.x, h.y); G.flip(h.face); c.scale(h.face * (1 + (h.bow || 0) * 0.3), 1 - (h.bow || 0) * 0.4); DRAW[h.id](t, { ...stateOf(h.id, k, h), talk: tk, bow: Math.min(1, bow) }); }, 'rgba(255,240,205,0.55)');
      }
      if (k.s.ride && !P.dead) litSprite(HERO(), P.y - 12, 40, 7, () => { const c = G.ctx; c.translate(HERO(), P.y - 4 - Math.min(5, Math.max(-5, P.vy * 0.006))); G.flip(P.face); c.scale(P.face * 0.72, 0.72); DRAW.bell(t * (P.vx || P.vy ? 2 : 1), { ride: true, talk: rideT > 3 ? Math.abs(sw(t, 17)) : 0 }); }, 'rgba(255,240,205,0.5)');
      if (chain > 0 && k.q('rings') === 1) for (let i = 0; i < Math.min(3, chain); i++) { const c = G.ctx; c.save(); c.translate(HERO() + (i - 1) * 18, P.y - 26 + sw(t, 4, i) * 2); halo(16, '#ffe9a0', 0.6); c.scale(0.9, 0.9); mass(poly(Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 2.6 : 6; return [Math.cos(a) * r, Math.sin(a) * r]; })), '#ffe9a0', -6, -6, 12, 12, { lw: 1.2, s: 0.9 }); c.restore(); }
    }
    const charms = {};   // 줄에 걸린 정표는 한 번만 그려 둠
    function charmPic(id) { if (charms[id]) return charms[id]; const q = document.createElement('canvas'); q.width = q.height = 120; G.on(q.getContext('2d'), () => { G.ctx.translate(60, 60); G.ctx.scale(3, 3); CHARM[id](0.6); }); return charms[id] = q; }
    const off = x => x < G.cam.x - 80 || x > G.cam.x + 1040;
    // 끝낸 부탁의 정표를 매단 균사 줄
    function drawGarland(t, k) {
      const ids = Object.keys(QUESTS).filter(q => k.q(q) === 2); if (!ids.length) return; const q = settle(GARLAND), c = G.ctx; if (!q) return;
      const x0 = q.x * T - 40, x1 = q.x * T + 170, y0 = (q.y + 1) * T - 92, Y = u => y0 + Math.sin(u * Math.PI) * 18 + sw(t, 1.1, u * 4) * 1.2;
      for (const [w, col] of [[3, INK], [1.4, '#e8dcb4']]) strokes(col, w, () => { for (let u = 0; u <= 1.001; u += 0.1) u ? c.lineTo(x0 + (x1 - x0) * u, Y(u)) : c.moveTo(x0, Y(0)); });
      ids.forEach((id, i) => { const u = (i + 1) / (ids.length + 1), x = x0 + (x1 - x0) * u, y = Y(u); c.save(); c.translate(x, y); c.rotate(sw(t, 1.3, i) * 0.09); strokes('#e8dcb4', 1, () => { c.moveTo(0, 0); c.lineTo(0, 8); }); c.translate(0, 17); c.drawImage(charmPic(id), -20, -20, 40, 40); c.restore(); });
    }
    function lights(out) {
      for (const h of here) out.push({ x: h.x, y: h.y - 22, r: h.id === 'blink' ? 130 : 100 + (h.hot > 0 ? 40 : 0), i: 0.75, c: h.id === 'blink' ? '#ffe98a' : h.hot > 0.3 ? '#ffb35a' : '#fff0d0' });
      const s = st(); for (const m of marks) out.push({ x: m.x, y: m.y - 34, r: s.mem[m.m.id] ? 80 : 135, i: s.mem[m.m.id] ? 0.5 : 0.85, c: '#fff0c0' });
      if (G.room && G.room.id === GARLAND.room && Object.values(s.q).includes(2)) out.push({ x: GARLAND.x * T + 60, y: GARLAND.y * T - 40, r: 130, i: 0.6, c: '#ffe9b8' });
    }

    // ═════════════ 그림자극: 종이 막 뒤의 인형들. 밝은 쪽은 등불을 켠 막(먹색 인형), 그늘 쪽은 달빛 막(흰 인형) ═════════════
    const SW = 820, SH = 356, SX = 70, SY = 34, GY = 300, PAPER = [
      { a: '#fff0c4', b: '#eebf72', c: '#a8632f', ink: '#2b1a18', mid: '#8a5530', far: '#d29a58', glow: '#fffbe6', hot: '#d8542e' },
      { a: '#3c4c8c', b: '#1c2654', c: '#070b1c', ink: '#e6ecff', mid: '#7f8fcb', far: '#3f4d8a', glow: '#ffffff', hot: '#ffb0c8' }];
    let c = null, p = null;   // 지금 그리는 막
    const F = (path, col = p.ink) => { path(); c.fillStyle = col; c.fill(); }, S1 = (w, f, col = p.ink) => { c.lineJoin = 'round'; strokes(col, w, f); };
    const disc = (x, y, r, col = p.glow) => { c.save(); c.translate(x, y); halo(r * 2.6, col, 0.5); c.restore(); dots(col, [[x, y, r]]); };
    const hillY = (x, y, a, q) => y + Math.sin(x * 0.009 + q) * a + Math.sin(x * 0.023 + q * 2) * a * 0.35;
    const hill = (y, a, q, col) => F(() => { c.beginPath(); c.moveTo(-10, SH + 10); for (let x = -10; x <= SW + 10; x += 20) c.lineTo(x, hillY(x, y, a, q)); c.lineTo(SW + 10, SH + 10); c.closePath(); }, col);
    const stick = x => S1(1.6, () => { c.moveTo(x, GY); c.lineTo(x - 6, SH + 6); }, hexA(p.ink, 0.3));
    const tuft = (x, y, n, h, t) => S1(1.5, () => { for (let i = 0; i < n; i++) { const q = x + i * 5; c.moveTo(q, y + 2); c.quadraticCurveTo(q, y - h * 0.5, q + sw(t, 1.2, q) * 2 + (i - n / 2), y - h * (0.6 + rnd(i + x) * 0.6)); } });
    const cap = (x, y, h, r, col) => { F(poly([[x - r * 0.16, y], [x - r * 0.1, y - h], [x + r * 0.1, y - h], [x + r * 0.16, y]]), col); F(poly([[x - r, y - h + r * 0.24], [x - r * 0.9, y - h - r, x + r * 0.9, y - h - r, x + r, y - h + r * 0.24], [x, y - h + r * 0.02, x - r, y - h + r * 0.24]]), col); };
    const tree = (x, y, h, col, q = 1) => { S1(h * 0.06, () => { c.moveTo(x, y + 4); c.quadraticCurveTo(x + 4 * q, y - h * 0.5, x + 10 * q, y - h); }, col); S1(h * 0.03, () => { for (const [u, l, d] of [[0.45, 0.32, 1], [0.6, 0.3, -1], [0.75, 0.22, 1], [0.86, 0.18, -1]]) { const bx = x + 10 * q * u * u, by = y - h * u; c.moveTo(bx, by); c.quadraticCurveTo(bx + d * h * l * 0.5, by - h * 0.04, bx + d * h * l, by - h * l * 0.7); } }, col); };
    // 여섯 사람: 광부 · 종지기 · 사공 · 도공 · 별지기 · 아이
    function fig(kind, x, y, k, t, o = {}) {
      const w = o.walk ? sw(t, 6, x) : 0, kid = kind === 'kid', q = k * (kid ? 0.66 : 1); if (o.stick !== false) stick(x);
      c.save(); c.translate(x, y - Math.abs(w) * 2 * q); c.scale(q * (o.face || 1), q); c.rotate(o.walk ? 0.04 + w * 0.02 : 0);
      S1(4, () => { c.moveTo(-3, -12); c.lineTo(-5 - w * 5, 0); c.lineTo(-1 - w * 5, 0); c.moveTo(4, -12); c.lineTo(4 + w * 5, 0); c.lineTo(8 + w * 5, 0); });
      F(poly([[-5, -44], [5, -44], [14, -26, 13, -8], [0, -4, -13, -8], [-13, -28, -5, -44]])); dots(p.ink, [[1, -50, 8]]); S1(3.6, () => { c.moveTo(3, -36); c.lineTo(15, -28 + w * 2); });
      if (kind === 'miner') { F(dome2(1, -52, 10, 9)); dots(p.glow, [[10, -54, 2.6]]); S1(3, () => { c.moveTo(-14, -30); c.lineTo(10, -66); c.moveTo(0, -72); c.quadraticCurveTo(12, -68, 18, -56); }); }
      if (kind === 'ringer') { F(poly([[-8, -53], [-7, -68, 4, -72], [10, -66, 10, -53]])); F(poly([[11, -26], [19, -26], [22, -14], [8, -14]])); dots(p.ink, [[15, -12, 2.4]]); }
      if (kind === 'ferry') { F(poly([[-17, -50], [1, -68], [19, -50], [1, -54, -17, -50]])); S1(3, () => { c.moveTo(18, -74); c.lineTo(15, 0); }); F(ell(18.4, -80, 4.4, 11)); }
      if (kind === 'potter') { F(poly([[-8, -58], [-12, -74, -4, -80], [6, -80], [14, -74, 10, -58]])); F(poly([[-6, -84], [8, -84], [7, -79], [-5, -79]])); }
      if (kind === 'star') { F(poly([[-8, -50], [-6, -66, -14, -80], [6, -70, 10, -50]])); S1(2.6, () => { c.moveTo(15, 0); c.lineTo(17, -76); }); dots(p.glow, [[17, -80, 4.4]]); }
      if (kid) { if (!o.bare) F(poly([[-17, -50], [-15, -72, 17, -72, 19, -50], [1, -45, -17, -50]])); else S1(2, () => { c.moveTo(-6, -56); c.lineTo(-9, -61); c.moveTo(1, -58); c.lineTo(1, -64); c.moveTo(7, -56); c.lineTo(11, -60); }); if (!o.dark) lamp(18, -16, 1, t); }
      c.restore();
    }
    const dome2 = (x, y, rx, ry) => () => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.closePath(); };
    const lamp = (x, y, k, t, on = 1) => { if (on) { c.save(); c.translate(x, y); halo(30 * k, p.glow, 0.6 * on); c.restore(); } S1(2 * k, () => { c.moveTo(x - 6 * k, y + 9 * k); c.lineTo(x + 6 * k, y + 9 * k); c.moveTo(x - 5 * k, y - 7 * k); c.lineTo(x + 5 * k, y - 7 * k); c.moveTo(x - 5 * k, y - 7 * k); c.lineTo(x - 6 * k, y + 9 * k); c.moveTo(x + 5 * k, y - 7 * k); c.lineTo(x + 6 * k, y + 9 * k); c.moveTo(x - 4 * k, y - 8 * k); c.quadraticCurveTo(x, y - 17 * k, x + 4 * k, y - 8 * k); }); if (on) dots(p.glow, [[x, y + 1 * k, 3.6 * k + sw(t, 7) * 0.4]]); };
    const bench2 = (x, y, k = 1) => { F(poly([[x - 32 * k, y - 18 * k], [x + 32 * k, y - 18 * k], [x + 30 * k, y - 10 * k], [x - 30 * k, y - 10 * k]])); for (const d of [-1, 1]) F(poly([[x + d * 22 * k - 4 * k, y - 11 * k], [x + d * 22 * k + 4 * k, y - 11 * k], [x + d * 24 * k + 3 * k, y + 2], [x + d * 24 * k - 3 * k, y + 2]])); };
    const hook = (x, y, k = 1) => S1(5 * k, () => { c.moveTo(x, y + 3); c.bezierCurveTo(x + 6 * k, y - 60 * k, x + 8 * k, y - 104 * k, x - 34 * k, y - 100 * k); });
    const hat = (x, y, k, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); F(poly([[-20, 4], [-18, -20, 18, -20, 20, 4], [0, 10, -20, 4]])); dots(p.b, [[-8, -6, 3, 0.8], [4, -10, 2.6, 0.8], [11, -2, 2, 0.9]]); c.restore(); };
    const bellS = (x, y, k, a) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); F(poly([[-6, 0], [6, 0], [16, 8, 16, 30], [24, 44], [-24, 44], [-16, 30], [-16, 8, -6, 0]])); dots(p.ink, [[-a * 40, 48, 6]]); c.restore(); };
    const wave = (x, y, r, a) => S1(2, () => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }, hexA(p.ink, a));
    function owlS(x, y, k, t) { c.save(); c.translate(x, y); c.scale(k, k); F(poly([[-16, 0], [-24, -24, -14, -46], [-15, -58], [-6, -50], [6, -50], [15, -58], [14, -46], [24, -24, 16, 0]])); const b = shut(t, 3) ? 0.2 : 1; dots(p.b, [[-7, -38, 5.4, b], [7, -38, 5.4, b]]); dots(p.ink, [[-6, -38, 2.2, b], [8, -38, 2.2, b]]); F(poly([[-3, -33], [3, -33], [0, -27]]), p.b); c.restore(); }
    function deerS(x, y, k, t, moon, face = 1) {
      c.save(); c.translate(x, y); c.scale(k * face, k); const n = sw(t, 0.9) * 1.6;
      S1(6, () => { for (const [a, b] of [[-34, -38], [-24, -20], [20, 18], [30, 34]]) { c.moveTo(a, -52); c.lineTo(b, 0); } }); F(ell(-2, -64, 42, 19)); F(poly([[22, -70], [46, -116 + n], [62, -112 + n], [44, -56]]));
      F(poly([[42, -120 + n], [58, -128 + n], [84, -110 + n], [82, -102 + n], [56, -104 + n]])); F(poly([[-42, -72], [-56, -78, -54, -62], [-46, -58, -40, -64]]));
      S1(4.4, () => { for (const d of [-1, 1]) { const bx = 50 + d * 3, by = -124 + n; c.moveTo(bx, by); c.bezierCurveTo(bx + d * 6, by - 26, bx + d * 42, by - 30, bx + d * 34, by - 74); c.moveTo(bx + d * 20, by - 27); c.quadraticCurveTo(bx + d * 34, by - 24, bx + d * 44, by - 40); c.moveTo(bx + d * 33, by - 44); c.quadraticCurveTo(bx + d * 22, by - 52, bx + d * 20, by - 64); } });
      dots(p.b, [[60, -117 + n, 2]]); if (moon) { S1(1.4, () => { for (const d of [-1, 1]) { c.moveTo(50 + d * 32, -186 + n); c.quadraticCurveTo(50 + d * 10, -190 + n, 50, -176 + n); } }, p.mid); disc(50, -168 + n, 21); } c.restore();
    }
    const toadS = (x, y, k, t, boat = true) => { c.save(); c.translate(x, y); c.scale(k, k); F(poly([[-40, 0], [-46, -26, -18, -34], [0, -46, 18, -34], [46, -26, 40, 0]])); dots(p.b, [[-13, -36, 6, shut(t, 2) ? 0.2 : 1], [13, -36, 6, shut(t, 2) ? 0.2 : 1]]); dots(p.ink, [[-12, -36, 2.6], [14, -36, 2.6]]); S1(2, () => { c.moveTo(-18, -20); c.quadraticCurveTo(0, -13 + sw(t, 3) * 2, 18, -20); }, p.b); if (boat) F(poly([[-84, -30], [-50, -72, 0, -76], [50, -72, 84, -30], [40, -46, 0, -48], [-40, -46, -84, -30]])); c.restore(); };
    const kilnS = (x, y, k, t, door) => { F(poly([[x - 60 * k, y], [x - 62 * k, y - 80 * k, x, y - 92 * k], [x + 62 * k, y - 80 * k, x + 60 * k, y]])); F(poly([[x + 14 * k, y - 84 * k], [x + 14 * k, y - 122 * k], [x + 36 * k, y - 122 * k], [x + 36 * k, y - 74 * k]])); F(dome2(x - 6 * k, y, 24 * k, 40 * k), door || p.hot); };
    const note = (x, y, k, a) => { c.save(); c.globalAlpha *= a; dots(p.ink, [[x, y, 4 * k, 0.8]]); S1(2 * k, () => { c.moveTo(x + 3.6 * k, y); c.lineTo(x + 3.6 * k, y - 15 * k); c.lineTo(x + 9 * k, y - 11 * k); }); c.restore(); };
    const cupS = (x, y, k) => { F(poly([[x - 9 * k, y - 14 * k], [x + 9 * k, y - 14 * k], [x + 8 * k, y, x, y], [x - 8 * k, y, x - 9 * k, y - 14 * k]])); };
    const lordS = (x, y, k, t) => { c.save(); c.translate(x, y); c.scale(k, k); F(poly([[-34, 0], [-28, -60, -20, -78], [20, -78], [28, -60, 34, 0]])); F(poly([[-78, -66], [-70, -148, 70, -148, 78, -66], [0, -88, -78, -66]])); const b = shut(t, 5) ? 0.2 : 1; dots(p.b, [[-9, -58, 3.4, b], [11, -58, 3.4, b]]); S1(3, () => { for (const d of [-1, 1]) { c.moveTo(d * 30, -20); c.quadraticCurveTo(d * 60, -14, d * 70, 0); } }); c.restore(); };
    const SIX = ['miner', 'ringer', 'ferry', 'potter', 'star'], walkers = (x, gap, t, o = {}) => { SIX.forEach((v, i) => fig(v, x - i * gap, GY + 4, 1, t + i, { walk: !o.still, ...o })); fig('kid', x + gap * 0.9, GY + 4, 1, t, { walk: !o.still, ...o }); };
    const stars = (n, t, a = 1) => { for (let i = 0; i < n; i++) dots(hexA(p.glow, a * (0.35 + 0.4 * Math.abs(sw(t, 1.1, i)))), [[rnd(i + 3) * SW, rnd(i + 90) * 170 + 8, 0.9 + rnd(i + 40) * 1.3]]); };
    const PIC = {
      promise(t, s) { if (s) stars(50, t); disc(610, 78, 34); hill(262, 14, 1, p.far); hill(290, 7, 3, p.mid); if (!s) walkers(250 + t * 11, 54, t); else { for (const [x, h, r] of [[90, 70, 34], [180, 44, 22], [690, 60, 30]]) cap(x, GY + 6, h, r); owlS(330, GY + 4, 0.95, t); toadS(470, GY + 6, 0.8, t, false); deerS(600, GY + 6, 0.72, t, false); } hill(GY + 6, 3, 0, p.ink); if (s) S1(1.2, () => { for (const x of [330, 470, 640]) { c.setLineDash([3, 7]); c.moveTo(x, 230); c.lineTo(610, 116); } }, hexA(p.glow, 0.35)); c.setLineDash([]); },
      spring(t, s) { if (s) stars(26, t, 0.6); hill(270, 10, 2, p.far); F(poly([[330, GY + 8], [470, 90, 500, 86], [540, 100, 690, GY + 8]]), p.mid); F(poly([[470, 116], [500, 86], [530, 112], [512, 108], [500, 118], [486, 108]]), p.glow);
        if (!s) { disc(700, 150, 30, p.hot); for (let i = 0; i < 9; i++) { const x = 640 + i * 21, h = 22 + rnd(i) * 30; S1(2, () => { c.moveTo(x, GY + 4); c.quadraticCurveTo(x + 3, GY - h * 0.5, x + sw(t, 1.4, i) * 4, GY - h); }); for (let j = 0; j < 5; j++) { const a = j / 5 * 6.28 + 0.3; dots(p.hot, [[x + sw(t, 1.4, i) * 4 + Math.cos(a) * 5, GY - h + Math.sin(a) * 5, 3.4]]); } } SIX.forEach((v, i) => fig(v, 130 + i * 44 + t * 4, GY + 4, 0.8, t + i, { walk: true })); }
        else { S1(2, () => { for (let i = 0; i < 11; i++) { const x = 40 + i * 74; c.moveTo(x, GY + 6); c.lineTo(x + 10, GY + 22); c.lineTo(x + 2, GY + 34); c.lineTo(x + 16, GY + 50); } }, p.b); tree(150, GY + 6, 130, p.ink); tree(740, GY + 6, 110, p.ink, -1); cap(260, GY + 6, 26, 14); fig('potter', 360, GY + 4, 0.9, t, { face: -1 }); fig('kid', 316, GY + 4, 0.9, t); } hill(GY + 6, 3, 0, p.ink); if (s) S1(2.2, () => { for (let i = 0; i < 12; i++) { const x = 26 + i * 70; c.moveTo(x, GY + 10); c.lineTo(x + 12, GY + 24); c.lineTo(x + 3, GY + 36); c.lineTo(x + 18, GY + 52); } }, p.c); },
      tools(t, s) { F(poly([[0, 0], [SW, 0], [SW, 60], [600, 44, 420, 66], [220, 90, 0, 56]]), p.mid); for (const [x, y, h] of [[90, GY + 6, 46], [130, GY + 6, 70], [690, GY + 6, 80], [740, GY + 6, 50]]) F(poly([[x - 14, y], [x - 4, y - h], [x + 6, y - h * 0.9], [x + 16, y]]), p.far);
        const pick = (x, a) => { c.save(); c.translate(x, GY + 4); c.rotate(a); S1(6, () => { c.moveTo(0, 0); c.lineTo(0, -120); }); S1(7, () => { c.moveTo(-34, -106); c.quadraticCurveTo(0, -132, 34, -106); }); c.restore(); }, ham = (x, a) => { c.save(); c.translate(x, GY + 4); c.rotate(a); S1(6, () => { c.moveTo(0, 0); c.lineTo(0, -96); }); F(poly([[-20, -108], [20, -108], [20, -88], [-20, -88]])); c.restore(); };
        if (!s) { F(poly([[330, GY + 8], [338, 70], [360, 62], [368, GY + 8]]), p.mid); pick(400, -0.22); ham(440, -0.36); lamp(500, GY - 6, 1.3, t); fig('miner', 620 + t * 8, GY + 4, 1.15, t, { walk: true }); }
        else { pick(360, -0.5); ham(470, 0.5); F(poly([[330, GY + 6], [310, 210, 352, 176], [410, 140, 470, 176], [516, 214, 494, GY + 6]])); F(poly([[380, 250], [412, 214], [446, 250], [412, 282]]), p.mid); S1(3, () => { for (const x of [392, 434]) { c.moveTo(x - 8, 204); c.quadraticCurveTo(x, 211, x + 8, 204); } }, p.b); S1(12, () => { c.moveTo(336, 246); c.quadraticCurveTo(372, 272, 404, 262); c.moveTo(488, 246); c.quadraticCurveTo(452, 272, 420, 262); }); } hill(GY + 6, 3, 0, p.ink); },
      toll(t, s) { if (s) stars(40, t); hill(266, 12, 4, p.far); const a = s ? sw(t, 2.6) * 0.3 : Math.sin(Math.max(0, t - 0.6) * 2.2) * 0.34 * Math.exp(-Math.max(0, t - 0.6) * 0.16), bx = 420, by = 92; F(poly([[320, GY + 8], [330, 50], [344, 50], [348, GY + 8]])); F(poly([[492, GY + 8], [496, 50], [510, 50], [520, GY + 8]])); F(poly([[300, 58], [420, 8], [540, 58], [530, 66], [310, 66]])); S1(6, () => { c.moveTo(334, 84); c.lineTo(506, 84); }); bellS(bx, by - 8, 1.5, a);
        for (let i = 0; i < (s ? 5 : 3); i++) { const u = (t * (s ? 0.5 : 0.28) + i / (s ? 5 : 3)) % 1; wave(bx, by + 44, 50 + u * (s ? 170 : 330), 0.5 * (1 - u)); } if (!s) { fig('ringer', 620 + t * 10, GY + 4, 1, t, { walk: true }); S1(1.6, () => { c.moveTo(bx - 10, by + 60); c.quadraticCurveTo(404, 230, 400, GY - 20); }, p.mid); } else { owlS(420, 86, 0.9, t); for (const x of [180, 660]) cap(x, GY + 6, 40, 22); } hill(GY + 6, 3, 0, p.ink); },
      boat(t, s) { if (s) stars(24, t, 0.6); hill(256, 9, 5, p.far); F(() => { c.beginPath(); c.rect(-5, GY - 18, SW + 10, 90); }, p.mid); S1(1.4, () => { for (let i = 0; i < 8; i++) { const x = (i * 118 + t * 9) % 900 - 40; c.moveTo(x, GY - 6 + (i % 3) * 10); c.quadraticCurveTo(x + 22, GY - 10 + (i % 3) * 10, x + 44, GY - 6 + (i % 3) * 10); } }, hexA(p.glow, 0.5)); F(poly([[-10, GY + 60], [-10, GY - 14], [260, GY - 20, 420, GY - 2], [500, GY + 10, 560, GY + 60]]));
        if (!s) { F(poly([[180, GY - 14], [226, GY - 62, 290, GY - 64], [356, GY - 62, 400, GY - 8], [290, GY - 30, 180, GY - 14]])); toadS(470, GY + 4, 0.42, t, false); fig('ferry', 560, GY + 2, 1.05, t, { face: -1, stick: false }); F(poly([[500, GY + 10], [640, GY - 2], [720, GY + 60], [500, GY + 60]])); } else { toadS(290, GY - 8, 1.1, t); for (let i = 0; i < 4; i++) { const u = (t * 0.22 + i / 4) % 1; note(360 + u * 230 + sw(t, 2, i) * 8, GY - 80 - u * 110, 1.2, Math.sin(u * Math.PI)); } lamp(394, GY - 82, 1, t); S1(3, () => { c.moveTo(340, GY - 74); c.quadraticCurveTo(376, GY - 116, 394, GY - 98); }); } for (const x of [30, 610, 700]) tuft(x, GY + 8, 7, 48, t); },
      count(t, s) { if (s) { S1(3, () => { const n = Math.min(120, 12 + Math.floor(t * 18)); for (let i = 0; i < n; i++) { const g = Math.floor(i / 5), x = 40 + (g % 13) * 58, y = 26 + Math.floor(g / 13) * 48, j = i % 5; if (j < 4) { c.moveTo(x + j * 9, y); c.lineTo(x + j * 9 + 1, y + 30); } else { c.moveTo(x - 5, y + 25); c.lineTo(x + 33, y + 5); } } }, p.far); } else disc(660, 74, 28); hill(270, 8, 2, s ? p.b : p.far); F(poly([[300, GY + 8], [314, 246], [506, 246], [520, GY + 8]]), p.mid); lordS(410, 250, 1.15, t); if (!s) { owlS(170, GY + 4, 0.7, t); toadS(250, GY + 6, 0.5, t, false); deerS(600, GY + 6, 0.5, t, false, -1); cap(700, GY + 6, 30, 16); } hill(GY + 6, 3, 0, p.ink); },
      fire(t, s) { const G0 = 176, warm = 0.5 + 0.14 * sw(t, 3); F(() => { c.beginPath(); c.rect(-5, G0, SW + 10, 220); }); F(ell(410, 268, 130, 60), p.mid); c.save(); c.translate(410, 280); halo(150, p.hot, warm); c.restore(); for (let i = 0; i < 7; i++) { const x = 354 + i * 19, h = 26 + 18 * Math.abs(sw(t, 4, i * 1.7)) + (i === 3 ? 14 : 0); F(poly([[x - 12, 306], [x - 12, 306 - h * 0.6, x + sw(t, 5, i) * 4, 306 - h], [x + 12, 306 - h * 0.5, x + 12, 306]]), i % 2 ? p.glow : p.hot); } S1(3, () => { for (const [x, d] of [[300, -40], [360, 10], [470, -10], [530, 44]]) { c.moveTo(x, G0); c.quadraticCurveTo(x + d * 0.3, G0 + 30, x + d, G0 + 62); } }, p.mid);
        if (!s) { lordS(410, G0 + 2, 0.86, t); fig('star', 210, G0 + 2, 0.8, t, { stick: false }); const a = sw(t, 0.8) * 0.5; F(poly([[204, G0 + 1], [216, G0 + 1], [230 + a * 90, G0 + 14], [212 + a * 90, G0 + 14]]), p.mid); disc(690, 60, 24); } else { stars(34, t); for (const [x, k, q] of [[270, 0.5, 0], [350, 0.42, 1], [430, 0.5, 2], [520, 0.4, 3]]) { c.save(); c.translate(x, G0 + 1); c.scale(k, k * (1 + sw(t, 1.6, q) * 0.05)); F(poly([[-36, 0], [-40, -38, 0, -40], [40, -38, 36, 0]])); F(poly([[-30, -26], [-34, -48], [-16, -36]])); F(poly([[30, -26], [34, -48], [16, -36]])); S1(4, () => { for (const d of [-13, 13]) { c.moveTo(d - 6, -18); c.quadraticCurveTo(d, -13, d + 6, -18); } }, p.b); c.restore(); const u = (t * 0.3 + q * 0.27) % 1; S1(2, () => { const zx = x + 16 + u * 14, zy = G0 - 32 - u * 40, z = 4 + u * 5; c.moveTo(zx, zy); c.lineTo(zx + z, zy); c.lineTo(zx, zy + z); c.lineTo(zx + z, zy + z); }, hexA(p.glow, Math.sin(u * Math.PI) * 0.8)); } } },
      kiln(t, s) { if (s) stars(24, t, 0.6); hill(262, 10, 6, p.far); if (!s) { kilnS(330, GY + 6, 1.35, t); for (let i = 0; i < 6; i++) { const u = (t * 0.16 + i / 6) % 1; dots(hexA(p.mid, 0.5 * (1 - u)), [[364 + u * 90 + sw(t, 1, i) * 8, 134 - u * 120, 9 + u * 26]]); } fig('potter', 500, GY + 4, 1.15, t, { face: -1 }); for (let i = 0; i < 3; i++) { const x = 590 + i * 34; S1(2, () => { c.moveTo(x, GY - 40); c.lineTo(x, GY - 58); }, p.mid); S1(3, () => { c.moveTo(x - 9, GY - 44); c.lineTo(x + 9, GY - 44); }); disc(x, GY - 72, 8 - 0, i === 2 ? p.hot : p.glow); } }
        else { const br = sw(t, 1.4) * 2; kilnS(430, GY - 14 + br, 1.25, t, p.c); S1(7, () => { for (const [x, d] of [[330, -30], [356, -20], [500, 20], [530, 32]]) { c.moveTo(x, GY - 26 + br); c.lineTo(x + d, GY - 36); c.lineTo(x + d * 1.5, GY + 4); } }); F(poly([[300, GY - 10], [250, GY - 54, 236, GY - 30], [226, GY - 8, 262, GY - 12], [250, GY - 26, 276, GY - 24], [284, GY - 4, 300, GY - 10]])); S1(4, () => { c.moveTo(330, GY - 30 + br); c.lineTo(312, GY - 62 + br); c.moveTo(346, GY - 34 + br); c.lineTo(338, GY - 68 + br); }); dots(p.ink, [[311, GY - 65 + br, 6], [337, GY - 71 + br, 6]]); for (let i = 0; i < 7; i++) cupS(560 + i * 28, GY + 2, 0.8); } hill(GY + 6, 3, 0, p.ink); },
      letter(t, s) { hill(250, 16, 3, p.far); F(poly([[60, GY + 8], [220, 120, 260, 116], [320, 130, 420, 230], [520, 130, 580, 124], [660, 140, 780, GY + 8]]), p.mid); if (!s) { disc(410, 70, 34); const x = 180 + (t * 46) % 560, y = 150 + sw(t, 1.6) * 16; S1(1.4, () => { c.setLineDash([4, 8]); c.moveTo(-10, 210); c.quadraticCurveTo(x * 0.6, y + 40, x - 26, y + 4); }, hexA(p.ink, 0.5)); c.setLineDash([]); c.save(); c.translate(x, y); c.rotate(sw(t, 1.6, 1) * 0.12); c.scale(1.5, 1.5); F(poly([[-16, -10], [16, -10], [16, 10], [-16, 10]])); S1(1.6, () => { c.moveTo(-16, -10); c.lineTo(0, 2); c.lineTo(16, -10); }, p.a); for (const d of [-1, 1]) F(poly([[d * 12, -8], [d * 24, -22 + sw(t, 9) * 6, d * 34, -8 + sw(t, 9) * 8], [d * 22, -2, d * 12, 0]])); c.restore(); } else { stars(12, t, 0.5); SIX.forEach((v, i) => fig(v, 470 + i * 34, 196 - Math.sin((i + 1) * 0.55) * 54 + (i > 2 ? (i - 2) * 6 : 0), 0.62, t, { stick: false, face: -1 })); fig('kid', 440, 206, 0.72, t, { stick: false, face: -1 }); S1(2.4, () => c.ellipse(410, 70, 34, 34, 0, 0, 7), hexA(p.mid, 0.6)); } hill(GY + 6, 3, 0, p.ink); for (const x of [90, 700]) tree(x, GY + 6, 90, p.ink, x > 400 ? -1 : 1); },
      deer(t, s) { stars(s ? 46 : 18, t); if (!s) { hill(268, 9, 2, p.far); for (const [x, h, r] of [[120, 60, 30], [190, 38, 20], [700, 66, 32]]) cap(x, GY + 6, h, r, p.mid); deerS(380, GY + 6, 1.3, t, true); } else { S1(2.4, () => { c.setLineDash([6, 8]); c.ellipse(200, 78, 34, 34, 0, 0, 7); }, hexA(p.mid, 0.8)); c.setLineDash([]); F(poly([[330, GY + 8], [520, 120, 600, 116], [700, 120, 830, 190], [830, GY + 8]]), p.far); S1(3, () => { c.setLineDash([10, 9]); c.moveTo(780, 176); c.quadraticCurveTo(640, 118, 588, 150); c.lineTo(566, 176); }, hexA(p.ink, 0.6)); c.setLineDash([]); SIX.forEach((v, i) => fig(v, 612 + i * 32, 124 + i * i * 1.6, 0.6, t, { stick: false, face: -1 })); fig('kid', 582, 132, 0.7, t, { stick: false, face: -1 }); } hill(GY + 6, 3, 0, p.ink); },
      hat(t, s) { if (s) stars(40, t); hill(266, 10, 1, p.far); for (const [x, h] of [[80, 170], [730, 150]]) tree(x, GY + 6, h, p.mid, x > 400 ? -1 : 1); bench2(360, GY + 6, 1.5); hook(452, GY + 6, 1.25); if (!s) { const w = sw(t, 1.5) * 0.1; hat(410, GY - 106, 1.15, w); lamp(384, GY - 60, 1.1, t); S1(1.6, () => { c.moveTo(410, GY - 118); c.lineTo(384, GY - 78); }, p.mid); fig('kid', 560, GY + 4, 1.2, t, { face: -1, bare: true, dark: true }); } else { lamp(410, GY - 86, 1.1, t); const x = 540 + t * 12, h = Math.abs(sw(t, 5)) * 5; S1(4.4, () => { c.moveTo(x - 7, GY - 22 - h); c.lineTo(x - 10 - sw(t, 5) * 6, GY + 3); c.lineTo(x - 4 - sw(t, 5) * 6, GY + 3); c.moveTo(x + 7, GY - 22 - h); c.lineTo(x + 6 + sw(t, 5) * 6, GY + 3); c.lineTo(x + 12 + sw(t, 5) * 6, GY + 3); }); hat(x, GY - 26 - h, 1.25, sw(t, 5) * 0.05); dots(p.c, [[x - 1, GY - 16 - h, 0.01]]); for (let i = 0; i < 8; i++) { const u = (t * 0.2 + i / 8) % 1; dots(hexA(p.glow, 0.8 * (1 - u)), [[x - 20 - u * 60, GY - 40 - u * 60 + sw(t, 2, i) * 8, 1.8]]); } } hill(GY + 6, 3, 0, p.ink); },
      lamp(t, s) { if (!s) { F(() => { c.beginPath(); c.rect(-5, 96, SW + 10, 300); }); for (const x of [150, 410, 680]) { tree(x, 100, 90, p.ink, x > 400 ? -1 : 1); } F(poly([[120, 318], [110, 190, 240, 176], [410, 150, 580, 176], [710, 190, 700, 318]]), p.mid); for (let i = 0; i < 7; i++) lamp(182 + i * 76, 262 + (i % 2) * 14, 1.3, t + i, cl((t - 0.5 - i * 0.22) / 0.5)); S1(4, () => { for (let i = 0; i < 9; i++) { const x = 90 + i * 80; c.moveTo(x, 100); c.quadraticCurveTo(x + 10, 140, x + sw(1, i, 2) * 26, 186); } }, p.mid); }
        else { stars(30, t); hill(262, 12, 2, p.far); const x = 300 + t * 16; c.save(); const g = c.createRadialGradient(x + 30, GY - 40, 8, x + 30, GY - 40, 320); g.addColorStop(0, hexA(p.glow, 0.55)); g.addColorStop(1, hexA(p.glow, 0)); c.fillStyle = g; c.fillRect(-10, -10, SW + 20, SH + 20); c.restore(); S1(4.4, () => { const q = sw(t, 5) * 6; c.moveTo(x - 7, GY - 22); c.lineTo(x - 9 - q, GY + 3); c.lineTo(x - 3 - q, GY + 3); c.moveTo(x + 7, GY - 22); c.lineTo(x + 6 + q, GY + 3); c.lineTo(x + 12 + q, GY + 3); c.moveTo(x + 8, GY - 22); c.lineTo(x + 32, GY - 30); }); hat(x, GY - 27, 1.25, sw(t, 5) * 0.05); lamp(x + 34, GY - 14, 1.1, t); for (const q of [120, 720]) cap(q, GY + 6, 56, 28); } hill(s ? GY + 6 : 336, 3, 0, p.ink); },
      // 도입
      hold(t) { stars(20, t); hill(270, 10, 2, p.far); disc(410, 84, 38); S1(1.8, () => { for (let i = 0; i < 9; i++) { const x = 60 + i * 88, u = cl(t * 0.9 - i * 0.05), ex = 410 + (i - 4) * 7, ey = 100; c.moveTo(x, GY); c.quadraticCurveTo(x + (ex - x) * 0.4 * u, GY - 160 * u, x + (ex - x) * u, GY + (ey - GY) * u); } }); for (const [x, h, r] of [[60, 40, 20], [148, 74, 34], [236, 48, 24], [324, 34, 16], [500, 40, 20], [588, 66, 32], [676, 50, 24], [764, 80, 38]]) cap(x, GY + 6, h, r); hill(GY + 6, 3, 0, p.ink); },
      still(t) { stars(20, t); disc(410, 60, 26); hill(262, 10, 1, p.far); S1(1, () => { for (const x of [130, 330, 520, 700]) { c.moveTo(x, 200); c.lineTo(410, 88); } }, hexA(p.ink, 0.35)); bellS(130, 176, 0.9, 0); S1(4, () => { c.moveTo(90, 172); c.lineTo(170, 172); c.moveTo(94, 172); c.lineTo(90, GY + 4); c.moveTo(166, 172); c.lineTo(170, GY + 4); }); owlS(130, 172, 0.7, t); toadS(330, GY + 6, 0.8, t); kilnS(520, GY + 6, 0.72, t); deerS(690, GY + 6, 0.8, t, false, -1); hill(GY + 6, 3, 0, p.ink); },
      rise(t) { disc(640, 70, 30); hill(266, 10, 1, p.far); tree(90, GY + 6, 170, p.mid); bench2(360, GY + 6, 1.5); hook(452, GY + 6, 1.25); const u = ez((t - 0.9) / 0.9), y = GY - 106 + (106 - 48) * u, x = 410 - 46 * u; if (u > 0.4) S1(4.4, () => { const l = (u - 0.4) / 0.6 * 20; c.moveTo(x - 7, y + 2); c.lineTo(x - 8, y + 2 + l); c.lineTo(x - 2, y + 2 + l); c.moveTo(x + 7, y + 2); c.lineTo(x + 7, y + 2 + l); c.lineTo(x + 13, y + 2 + l); }); hat(x, y, 1.2, u < 1 ? sw(t, 4) * 0.12 * (1 - u) : sw(t, 2) * 0.03); for (let i = 0; i < 9; i++) { const q = cl(t * 0.7 - i * 0.05); dots(hexA(p.hot, 0.9 * (1 - q * 0.6)), [[410 + (rnd(i) - 0.5) * 120 * (1 - q), 40 + (GY - 160) * q, 2.4]]); } hill(GY + 6, 3, 0, p.ink); },
    };
    function paper(pic, side, t) {
      p = PAPER[side]; const g = c.createRadialGradient(SW * 0.52, SH * 0.42, 20, SW * 0.52, SH * 0.5, SW * 0.66); g.addColorStop(0, p.a); g.addColorStop(0.55, p.b); g.addColorStop(1, p.c); c.fillStyle = g; c.fillRect(0, 0, SW, SH);
      for (let i = 0; i < 26; i++) { c.fillStyle = hexA(i % 2 ? '#ffffff' : '#000000', 0.03); c.fillRect(0, rnd(i + 200) * SH, SW, 0.8 + rnd(i) * 1.4); }   // 종이 결
      c.save(); PIC[pic](t, side); c.restore();
    }
    // 막 하나를 (x, y)에 k배로. side가 방금 바뀌었으면 가운데서부터 동그랗게 뒤집힘
    function theatre(pic, side, t, x = SX, y = SY, k = 1, flipT = 9) {
      c = G.ctx; c.save(); c.translate(x, y); c.scale(k, k); G.roundRect(0, 0, SW, SH, 14); c.clip();
      const u = ez(flipT / 0.55); if (u < 1) { paper(pic, side ^ 1, t + 3); c.save(); c.beginPath(); c.arc(SW / 2, SH / 2, 6 + u * 480, 0, 7); c.clip(); paper(pic, side, t); c.restore(); S1(8 * (1 - u) + 1, () => c.arc(SW / 2, SH / 2, 6 + u * 480, 0, 7), PAPER[side].glow); } else paper(pic, side, t);
      c.restore(); c.save(); c.translate(x, y); c.scale(k, k); G.roundRect(0, 0, SW, SH, 14); c.strokeStyle = 'rgba(0,0,0,0.65)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = 'rgba(236,228,204,0.35)'; c.lineWidth = 1.5; c.stroke(); c.restore();
    }

    // ═════════════ 화면: 말풍선 · 자막 · 기억 · 기록장 ═════════════
    const W0 = 960, H0 = 540, BONE = '#ece4cc', GOLD = '#f2c35b', DIM = 'rgba(236,228,204,0.68)';
    const key = a => G.TOUCH ? { up: '↑' }[a] || '' : G.lab(a);
    // 두 줄이면 길이를 비슷하게 나눔
    // 글자 크기 설정만큼 키우되, 정해진 줄 수와 폭에 들어갈 때까지 줄임
    function fit(text, base, font, w, rows, cap = 1.4) { const c = G.ctx; let z = Math.round(base * Math.min(cap, G.textScale())); for (; z > 14; z--) { c.font = `${z}px ${font}`; const ls = G.wrap(text, w); if (ls.length <= rows(z) && ls.every(v => c.measureText(v).width <= w)) break; } return z; }
    const even = (text, w) => { const ls = G.wrap(text, w); return ls.length === 2 ? G.wrap(text, Math.min(w, G.ctx.measureText(text).width / 2 + 50)) : ls; };
    const center = (text, x, y, size, col, font = G.FONT, maxW = 0) => { const c = G.ctx; c.font = `${size}px ${font}`; c.textAlign = 'center'; c.fillStyle = col; const ls = maxW ? even(text, maxW) : [text]; ls.forEach((s, i) => c.fillText(s, x, y + i * size * 1.45)); return ls.length; };
    // 배우는 손짓이 없는 휴대폰에서는 '화면을 눌러'로
    function hintRow(list, x, y) { G.hints(G.TOUCH ? [['↑', tr(UI.tapNext)]].concat(list.filter(l => l[2])).map(l => l.slice(0, 2)) : list.map(l => l.slice(0, 2)), x, y, DIM); }
    function tapButton(label, x, y, w, act) { const c = G.ctx; G.roundRect(x, y, w, 34, 9); c.fillStyle = 'rgba(9,18,20,0.75)'; c.fill(); c.strokeStyle = 'rgba(236,228,204,0.4)'; c.lineWidth = 1; c.stroke(); center(label, x + w / 2, y + 22, 14, BONE); G.zone(x, y, w, 34, act); }
    function drawTalk(t) {
      const D = talk, c = G.ctx, line = D.lines[D.i]; if (!line) return;
      const x = 48, y = 372, w = 864, h = 154, letter = !!line.w, full = D.n >= line.text.length, sp = !full && !letter ? Math.abs(sw(t, 17)) : 0;
      const g = c.createLinearGradient(0, 330, 0, 430); g.addColorStop(0, 'rgba(3,7,9,0)'); g.addColorStop(1, 'rgba(3,7,9,0.97)'); c.save(); c.globalAlpha = ez(D.t / 0.3); c.fillStyle = g; c.fillRect(0, 330, W0, 210); c.restore();
      G.panel(x, y, w, h);
      c.save(); c.beginPath(); c.arc(x + 82, y + 74, 58, 0, 7); const rg = c.createRadialGradient(x + 70, y + 50, 6, x + 82, y + 74, 60); rg.addColorStop(0, letter ? '#54688a' : '#4d7a68'); rg.addColorStop(1, '#0f2224'); c.fillStyle = rg; c.fill(); c.clip();
      if (letter) { c.save(); c.translate(x + 82, y + 76); c.scale(4.6, 4.6); CHARM.letters(t); c.restore(); } else if (D.who) { const k = facts(); big(D.who, x + 82 + FACE[D.who][1], y + 124 + FACE[D.who][2], FACE[D.who][0], 1, t, { ...stateOf(D.who, k, D.npc), talk: sp, bow: D.who === 'post' ? Math.max(0, sw(D.t, 1.7)) * 0.7 : 0, ride: false }); }
      c.restore(); c.beginPath(); c.arc(x + 82, y + 74, 58, 0, 7); c.strokeStyle = 'rgba(236,228,204,0.5)'; c.lineWidth = 2; c.stroke();
      const name = tr(letter ? LETTERS[line.w].to : WHO[D.who].name); c.textAlign = 'left'; c.font = `24px ${G.DISPLAY}`; c.fillStyle = GOLD; c.fillText(name, x + 164, y + 40); const nw = c.measureText(name).width; if (!letter) { c.font = `13px ${G.FONT}`; c.fillStyle = DIM; c.fillText(tr(WHO[D.who].kind), x + 176 + nw, y + 39); }
      const face0 = letter ? G.DISPLAY : G.FONT, key0 = line.text + G.textScale(); if (D.wrapKey !== key0) { D.wrapKey = key0; D.size = fit(line.text, letter ? 25 : 23, face0, 660, z => z > 27 ? 2 : 3); c.font = `${D.size}px ${face0}`; D.wrapped = G.wrap(line.text, 660); } c.font = `${D.size}px ${face0}`; const lh0 = D.wrapped.length > 2 ? 33 : Math.max(33, D.size * 1.36);
      let left = Math.floor(D.n); c.fillStyle = letter ? '#fff3d8' : '#fbf6e6'; D.wrapped.forEach((s, i) => { if (left > 0) c.fillText(s.slice(0, left), x + 164, y + (D.wrapped.length > 2 ? 72 : 78) + i * lh0); left -= s.length + 1; });
      if (full && !asking()) { c.save(); c.translate(x + w - 38, y + h - 30 + sw(t, 5) * 2.4); poly([[-8, -4], [8, -4], [0, 7]])(); c.fillStyle = GOLD; c.fill(); c.restore(); }
      if (asking()) {
        const n = D.ask.length, bw = 330, bh = 44, bx = x + w - bw, by = y - 14 - n * (bh + 8);
        D.ask.forEach((a, i) => { const yy = by + i * (bh + 8), sel = i === D.sel; G.roundRect(bx, yy, bw, bh, 11); c.fillStyle = sel ? 'rgba(66,52,22,0.97)' : 'rgba(12,24,26,0.94)'; c.fill(); c.strokeStyle = sel ? GOLD : 'rgba(236,228,204,0.35)'; c.lineWidth = sel ? 2 : 1.2; c.stroke(); c.textAlign = 'left'; c.font = `20px ${G.FONT}`; c.fillStyle = sel ? '#fff' : BONE; c.fillText(tr(a), bx + 40, yy + 29); if (sel) G.knot(bx + 22, yy + bh / 2, 4.4, GOLD, true); G.zone(bx, yy, bw, bh, () => { talk && asking() && choose(i); }, () => { if (talk && talk.sel !== i) { talk.sel = i; G.snd('tick'); } }); });
        if (!G.TOUCH) G.hints([[G.sys('move'), tr(UI.pick)], [G.lab('jump'), tr(UI.ok)]], bx + bw / 2, by - 18, DIM);
      } else { if (G.TOUCH) tapButton(tr(UI.skip), x + w - 124, y + 16, 104, skipTalk); else G.hints([[G.lab('jump'), tr(UI.next)], [G.lab('dash'), tr(UI.skip)]], x + w - 126, y + 32, DIM); G.zone(0, 0, W0, H0, advance); }
    }
    function dark(a = 1) { const c = G.ctx; c.fillStyle = `rgba(5,8,11,${a})`; c.fillRect(0, 0, W0, H0); }
    function drawMem(t) {
      const o = scene, m = o.m, c = G.ctx, open = ez(o.t0 = Math.max(o.t0 || 0, o.t / 0.5)); dark(open);
      c.save(); c.globalAlpha = open; theatre(m.id, o.side, o.t + (o.side ? 2 : 0), SX, SY, 1, o.flipT);
      const lines = m[o.side ? 'shade' : 'light'], n = memShown();
      c.textAlign = 'left'; c.font = `17px ${G.DISPLAY}`; c.fillStyle = GOLD; c.fillText(tr(m.title), SX + 6, SY - 10); c.textAlign = 'right'; c.font = `14px ${G.FONT}`; c.fillStyle = o.side ? '#b9c4ff' : '#ffdf9a'; if (G.S.shade) c.fillText(tr(o.side ? UI.shade : UI.light), SX + SW - 6, SY - 11);
      lines.forEach((s, i) => { if (i >= n) return; c.save(); c.globalAlpha = open * cl((o.t - 0.5 - i * 1.7) / 0.6); center(tr(s), W0 / 2, 432 + i * 38, fit(tr(s), 24, G.DISPLAY, 880, () => 1, 1.2), o.side ? '#dfe6ff' : '#fff3d8', G.DISPLAY); c.restore(); });
      c.restore(); const y = 524;
      if (G.TOUCH) { if (G.S.shade) tapButton(tr(UI.flip), W0 / 2 - 100, 494, 200, flipMem); tapButton(tr(UI.close), SX + SW - 90, 494, 90, closeScene); } else G.hints([[G.lab('jump'), tr(o.t < 2.4 ? UI.next : UI.close)], ...(G.S.shade ? [[G.lab('shade'), tr(UI.flip)]] : [])], W0 / 2, y, DIM);
      G.zone(0, 0, W0, H0, memNext);
    }
    function drawIntro(t) {
      const o = scene, k = o.cards[o.i], c = G.ctx, D = CARD(o), a = cl(o.t / 0.45) * cl((D - o.t) / 0.4); dark(1); c.save(); c.globalAlpha = a; theatre(k.pic, 0, o.t + 0.6); c.globalAlpha = a * cl((o.t - 0.35) / 0.5); center(tr(k.text), W0 / 2, 452, 28, '#fff3d8', G.DISPLAY, 860); c.restore();
      for (let j = 0; j < o.cards.length; j++) G.knot(W0 / 2 + (j - (o.cards.length - 1) / 2) * 18, 494, j === o.i ? 3.5 : 2.5, j <= o.i ? GOLD : 'rgba(236,228,204,0.35)', j === o.i); skipHint();
    }
    function skipHint() { if (G.TOUCH) tapButton(tr(UI.skip), W0 - 128, 494, 108, () => { scene && (scene.i = scene.cards.length, closeScene()); }); else G.hints([[G.lab('jump'), tr(UI.next)], [G.lab('dash'), tr(UI.skip)]], W0 - 130, 520, DIM); G.zone(0, 0, W0, H0, () => { if (scene && scene.t > 0.25) nextCard(); }); }
    // 뒷이야기: 아침이 오는 숲. 만난 이들이 하나씩, 기억을 다 모았으면 마중 장면
    let skyC = null;
    function sky(k) {   // k 0 새벽 → 1 아침 (그러데이션은 단계마다 한 번만 만들어 둠)
      const i = Math.round(k * 12); skyC ||= {}; if (!skyC[i]) { const q = document.createElement('canvas'); q.width = 4; q.height = 270; const x = q.getContext('2d'), mix = window.ART.mix, u = i / 12, g = x.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, mix('#141c3c', '#5f86b4', u)); g.addColorStop(0.5, mix('#4a3a62', '#f0b98a', u)); g.addColorStop(0.8, mix('#a8646a', '#ffe2ac', u)); g.addColorStop(1, mix('#d89a72', '#fff0c8', u)); x.fillStyle = g; x.fillRect(0, 0, 4, 270); skyC[i] = q; }
      G.ctx.drawImage(skyC[i], 0, 0, W0, H0);
    }
    function ridge(y, a, q, col, dx = 0) { const c = G.ctx; c.beginPath(); c.moveTo(0, H0); for (let x = 0; x <= W0; x += 24) c.lineTo(x, y + Math.sin((x + dx) * 0.008 + q) * a + Math.sin((x + dx) * 0.021 + q) * a * 0.4); c.lineTo(W0, H0); c.closePath(); c.fillStyle = col; c.fill(); }
    function drawEpi(t) {
      const o = scene, k = o.cards[o.i], c = G.ctx, D = CARD(o), a = cl(o.t / 0.6) * cl((D - o.t) / 0.45), u = o.i / Math.max(1, o.cards.length - 1), text = () => { c.save(); c.globalAlpha = a; c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 10; const ls = (c.font = `27px ${G.DISPLAY}`, G.wrap(tr(k.text), 800)); center(tr(k.text), W0 / 2, ls.length > 1 ? 104 : 124, 27, k.dawn === 3 ? '#ffe9a8' : '#fffaf0', G.DISPLAY, 800); c.restore(); };
      if (k.dawn != null) { drawDawn(t, k.dawn, o.t); const g = c.createLinearGradient(0, 40, 0, 210); g.addColorStop(0, 'rgba(10,14,24,0)'); g.addColorStop(0.45, 'rgba(30,24,48,0.3)'); g.addColorStop(1, 'rgba(10,14,24,0)'); c.fillStyle = g; c.fillRect(0, 40, W0, 170); text(); }
      else {
        sky(0.15 + 0.5 * u); ridge(330, 26, 1, '#3d3a5c'); ridge(372, 18, 3, '#2a3a4c'); const gy = x => 446 + Math.sin(x * 0.011 + 0.6) * 7; G.stageGround(gy, -12, 972, t, 7);
        for (const [x, q, l] of [[90, 1.7, -2], [130, 1.1, 1], [820, 1.5, 1], [866, 2.1, -2]]) G.stageShroom(x, gy(x), q, 1, t, l);
        c.save(); c.globalAlpha = cl(o.t / 0.5); if (k.who) { const f = facts(); big(k.who, W0 / 2, gy(W0 / 2) + 2, 4.2, 1, t, { ...stateOf(k.who, f), hot: k.who === 'simmer' && f.tea ? 1 : 0, sun: 1, talk: 0, bow: k.who === 'post' ? Math.max(0, sw(o.t, 1.6)) : 0 }); } else { c.translate(W0 / 2, gy(W0 / 2) + 1); c.scale(2.4, 2.4); G.drawRest({ x: -22, y: -14, w: 44 }, t); } c.restore();
        const g = c.createLinearGradient(0, 40, 0, 210); g.addColorStop(0, 'rgba(10,14,24,0)'); g.addColorStop(0.45, 'rgba(10,14,24,0.6)'); g.addColorStop(1, 'rgba(10,14,24,0)'); c.fillStyle = g; c.fillRect(0, 40, W0, 170); text();
      }
      const f = o.i === 0 ? cl(1 - o.t / 0.8) : 0; if (f > 0) { c.fillStyle = `rgba(255,246,225,${f})`; c.fillRect(0, 0, W0, H0); } skipHint();
    }
    // 마중: 의자에 앉은 나그네의 그림자가 아침 해에 길게 늘어나 숲 밖, 돌아온 이의 신발에 닿음
    function drawDawn(t, i, q) {
      const c = G.ctx, E = 4.6, e = i * E + q, pan = ez((e - 4.2) / 7.4) * 1090, gy = x => 440 + Math.sin(x * 0.006 + 0.6) * 9 + Math.sin(x * 0.031) * 2, HX = 420, len = ez((e - 0.6) / 10) * 1395 + 70, FX = HX + 1395 + 92;
      sky(cl(0.35 + e / 12)); c.save(); c.translate(150 - pan * 0.03, 316 - 40 * cl(e / 14)); halo(300, '#fff2c0', 0.85); c.restore(); dots('#fffbe8', [[150 - pan * 0.03, 316 - 40 * cl(e / 14), 30]]);
      ridge(318, 30, 1, '#8a7a92', pan * 0.12); ridge(356, 22, 3, '#5d6a80', pan * 0.25); ridge(392, 14, 5, '#3c5a5c', pan * 0.45);
      c.save(); c.translate(-pan, 0); const x0 = Math.floor(pan / 12) * 12 - 24; G.stageGround(gy, x0, x0 + 1020, t, 3);
      for (const [x, k, l] of [[96, 1.8, -2], [150, 1.2, 1], [620, 1.6, 2], [660, 1, -1], [930, 2, -2], [1180, 1.3, 1], [1230, 1.8, 2]]) if (x > pan - 60 && x < pan + 1020) G.stageShroom(x, gy(x), k, 1, t, l);
      // 그림자: 갓 모양의 머리가 앞으로 쭉 늘어남
      const tip = HX + len, top = x => gy(x) + 3, half = x => { const r = tip - x; return r < 0 ? 0 : r < 90 ? 15 * Math.sqrt(1 - ((r - 45) / 46) ** 2 > 0 ? 1 - ((r - 45) / 46) ** 2 : 0) + 2 : 6; }; c.fillStyle = 'rgba(8,16,30,0.62)'; c.beginPath(); c.moveTo(HX, top(HX) - 4); for (let x = HX; x <= tip; x += 9) c.lineTo(x, top(x) + 6 - half(x) * 0.42); for (let x = tip; x >= HX; x -= 9) c.lineTo(x, top(x) + 6 + half(x) * 0.62); c.closePath(); c.fill();
      if (pan < 700) { c.save(); c.translate(HX, gy(HX) + 1); c.scale(2, 2); G.drawRest({ x: -22, y: -14, w: 44 }, t); c.restore(); G.stageHero(HX, gy(HX) + 1, 2, 1, 'sit', t, { sit: 1, sx: -8, blur: 12, rim: 'rgba(255,244,205,0.8)' }); big('blink', HX - 74, gy(HX) - 40, 1.5, 1, t, { lamp: 1 }); }
      if (pan > 700) {   // 아이의 신발과 다리, 땅에 내려놓은 오른짝 장갑. 얼굴은 화면 밖
        const y = gy(FX) + 4; c.save(); c.translate(FX, y); c.scale(1.9, 1.9); const L1 = '#6d5a78';
        for (const [x, b] of [[26, 1], [0, 0]]) { const s = b ? 0 : Math.max(0, sw(t, 2)) * (i === 3 ? 1.6 : 0); mass(poly([[x - 7, -16], [x - 9, -140], [x + 11, -140], [x + 9, -16]]), b ? '#574764' : L1, x - 9, -140, 20, 124, { lw: 1.7, s: 3 }); mass(poly([[x - 10, -26], [x + 11, -26], [x + 11, -16], [x - 10, -16]]), '#fff0d2', x - 10, -26, 21, 10, { lw: 1.5, s: 1.4 }); mass(poly([[x + 11, 0], [x + 12, -18], [x - 9, -18], [x - 12, -12, x - 24, -10 - s], [x - 32, -7 - s, x - 29, 0]]), b ? '#a8523e' : '#d0674c', x - 30, -18, 42, 18, { lw: 1.8, s: 2.6 }); strokes('#fff0d2', 1.5, () => { for (const d of [0, 5]) { G.ctx.moveTo(x - 10 + d, -14); G.ctx.lineTo(x - 5 + d, -9); } }); }
        mass(poly([[-20, -84], [14, -78, 48, -84], [42, -150], [38, -290], [-10, -290], [-14, -150]]), '#4fa38c', -20, -290, 68, 208, { lw: 1.8, s: 5 }); strokes('rgba(255,240,205,0.75)', 1.4, () => { G.ctx.setLineDash([3, 4]); G.ctx.moveTo(-17, -90); G.ctx.quadraticCurveTo(14, -84, 45, -90); }); c.setLineDash([]);
        // 장갑 낀 오른손을 모자 쪽으로 내밂 (왼손은 맨손)
        const rch = ez((e - 9.6) / 3.4), hx = -22 - 20 * rch, hy = -112 - 6 * rch; limb([[40, -200], [54, -150], [50, -112]], 9, '#3f8a76'); dots('#e8b896', [[50, -106, 6.4]]); limb([[-6, -200], [-24 - 6 * rch, -154], [hx, hy]], 10, '#58b098');
        c.save(); c.translate(hx, hy); c.rotate(0.25 + 0.75 * rch); mass(poly([[-7.4, -3], [7.4, -3], [8, 12], [5, 21, 2.4, 20], [-1, 23, -4, 19], [-8, 18, -7.4, -3]]), '#c98a4e', -8, -3, 16, 25, { lw: 1.6, s: 2.4 }); mass(poly([[-8.6, -7], [8.6, -7], [8.2, 1], [-8.2, 1]]), '#a8683a', -8.6, -7, 17, 8, { lw: 1.4, s: 1.4 }); limb([[6, 4], [11, 9], [10, 14]], 4, '#c98a4e'); c.restore(); for (let j = 0; j < 5; j++) { const x = -32 + j * 7.4; G.ctx.save(); G.ctx.translate(x - 30, 1); strokes('#5a9a5c', 2, () => { G.ctx.moveTo(0, 0); G.ctx.quadraticCurveTo(-2, -10, sw(t, 1.4, j) * 2, -18 - rnd(j) * 8); }); dots(['#ff9a80', '#ffd86a', '#fff3d8'][j % 3], [[sw(t, 1.4, j) * 2, -20 - rnd(j) * 8, 4]]); G.ctx.restore(); } c.restore();
      }
      c.restore();
    }

    // ── 기록장 화면 ──
    const thumbs = {};
    function thumb(id, side) {   // 기억 그림 작은 판: 한 번만 그려 둠
      const k = id + side; if (thumbs[k]) return thumbs[k]; const q = document.createElement('canvas'); q.width = 410; q.height = 178;
      G.on(q.getContext('2d'), () => { G.ctx.scale(0.5, 0.5); c = G.ctx; paper(id, side, 2.4); }); return thumbs[k] = q;
    }
    function circleFace(id, x, y, r, t, k, dim) {
      const c = G.ctx; c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = dim ? '#101c1e' : '#28504a'; c.fill(); c.clip();
      if (!dim) big(id, x + FACE[id][1] * r / 58, y + (50 + FACE[id][2]) * r / 58, FACE[id][0] * r / 58, 1, t, { ...stateOf(id, k), ride: false }); c.restore();
      c.beginPath(); c.arc(x, y, r, 0, 7); c.strokeStyle = dim ? 'rgba(236,228,204,0.22)' : 'rgba(236,228,204,0.5)'; c.lineWidth = 1.6; c.stroke();
    }
    const put = (s, x, y, size, col, font = G.FONT, align = 'left') => { const c = G.ctx; c.font = `${size}px ${font}`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y); return c.measureText(s).width; };
    const block = (s, x, y, size, col, w, lh = 1.6) => { const c = G.ctx; c.font = `${size}px ${G.FONT}`; c.textAlign = 'left'; c.fillStyle = col; const ls = G.wrap(s, w); ls.forEach((v, i) => c.fillText(v, x, y + i * size * lh)); return y + ls.length * size * lh; };
    function rowBox(x, y, w, h, on, act, i) { const c = G.ctx; G.roundRect(x, y, w, h, 10); c.fillStyle = on ? 'rgba(242,195,91,0.17)' : 'rgba(236,228,204,0.045)'; c.fill(); c.strokeStyle = on ? 'rgba(242,195,91,0.8)' : 'rgba(236,228,204,0.16)'; c.lineWidth = 1.1; c.stroke(); G.zone(x, y, w, h, () => { if (!jr) return; if (jr.sel[jr.tab] === i) act && act(); else { jr.sel[jr.tab] = i; G.snd('tick'); if (G.TOUCH && act) act(); } }); }
    function drawJournal(t) {
      const c = G.ctx, k = facts(), s = k.s, X = 44, Y = 26, W = 872, H = 488; c.fillStyle = '#060d0f'; c.fillRect(0, 0, W0, H0); G.panel(X, Y, W, H);
      put(tr(UI.journal), X + 34, Y + 50, 30, BONE, G.DISPLAY);
      UI.tabs.forEach((n, i) => { const x = X + 210 + i * 132, on = jr.tab === i; put(tr(n), x + 58, Y + 48, 21, on ? '#fff' : DIM, G.DISPLAY, 'center'); if (on) { c.fillStyle = GOLD; c.fillRect(x + 22, Y + 58, 72, 2); G.knot(x + 58, Y + 59, 3.6, GOLD, true); } G.zone(x, Y + 16, 118, 48, () => setTab(i)); });
      if (G.TOUCH) tapButton(tr(UI.close), X + W - 122, Y + 24, 92, closeJournal); else put(`${tr(UI.mem)} ${k.mem} / ${MEMS.length}`, X + W - 34, Y + 48, 15, DIM, G.FONT, 'right');
      const top = Y + 82, DX = X + 346, DW = W - 346 - 38;
      if (jr.tab === 0) {
        IDS.forEach((id, i) => { const y = top + i * 60, met = s.met[id], on = jr.sel[0] === i; rowBox(X + 28, y, 290, 53, on, null, i); circleFace(id, X + 60, y + 26, 21, on ? t : i, k, !met); put(met ? tr(WHO[id].name) : tr(UI.unknown), X + 94, y + 34, 21, met ? (on ? '#fff' : BONE) : DIM, G.DISPLAY); });
        const id = IDS[jr.sel[0]], w = WHO[id]; if (!s.met[id]) put(tr(Object.keys(s.met).length ? UI.unknown : UI.nobody), DX + DW / 2, top + 170, 18, DIM, G.FONT, 'center');
        else {
          circleFace(id, DX + 76, top + 78, 74, t, k); put(tr(w.name), DX + 176, top + 58, 34, '#fff', G.DISPLAY); put(tr(w.kind), DX + 178, top + 86, 16, DIM);
          const spot = SPOTS[id][k.ch], room = ROOMS[spot.room], where = s.ride && id === 'bell' ? tr(UI.riding) : room && G.S.visited[spot.room] ? tr(room.name) : tr(UI.unknown); put(`${tr(UI.where)}   ${where}`, DX + 178, top + 116, 15, '#ffdca0');
          const mine = Object.keys(QUESTS).filter(q => QUESTS[q].who === id), all = mine.every(q => k.q(q) === 2); let y = block(tr(w.want), DX, top + 194, 18, BONE, DW); if (all || (k.ch === 4 && mine.some(q => k.q(q) === 2))) y = block(tr(w.after), DX, y + 14, 18, '#ffe9a8', DW);
          mine.filter(q => k.q(q) === 2).forEach((q, i) => { const x = DX + 22 + i * 210; c.save(); c.translate(x, top + 332); c.scale(1.5, 1.5); CHARM[q](t); c.restore(); put(tr(QUESTS[q].charm), x + 28, top + 338, 15, BONE); });
        }
      } else if (jr.tab === 1) {
        const list = Object.keys(QUESTS).filter(q => k.q(q)).sort((a, b) => k.q(a) - k.q(b)); jr.sel[1] = Math.min(jr.sel[1], Math.max(0, list.length - 1));
        if (!list.length) put(tr(UI.noquest), W0 / 2, top + 170, 18, DIM, G.FONT, 'center');
        list.forEach((q, i) => { const y = top + i * 38, on = jr.sel[1] === i, fin = k.q(q) === 2; rowBox(X + 28, y, 290, 34, on, null, i); G.knot(X + 48, y + 17, 4, fin ? GOLD : 'rgba(236,228,204,0.5)', fin); put(tr(QUESTS[q].name), X + 66, y + 24, 18, on ? '#fff' : fin ? DIM : BONE, G.DISPLAY); if (QUESTS[q].max > 1) put(`${progress(q, k)} / ${QUESTS[q].max}`, X + 304, y + 23, 13, DIM, G.FONT, 'right'); });
        const q = list[jr.sel[1]]; if (q) {
          const o = QUESTS[q], fin = k.q(q) === 2; circleFace(o.who, DX + 44, top + 44, 42, t, k); put(tr(o.name), DX + 106, top + 42, 30, '#fff', G.DISPLAY); put(tr(WHO[o.who].name), DX + 108, top + 68, 16, DIM); let y = block(tr(o.desc), DX, top + 128, 18, fin ? DIM : BONE, DW);
          if (o.max > 1) { put(tr(UI.prog), DX, y + 22, 15, DIM); for (let i = 0; i < o.max; i++) G.knot(DX + 100 + i * 20, y + 17, 5, i < progress(q, k) ? GOLD : 'rgba(236,228,204,0.25)', i < progress(q, k)); y += 34; }
          if (fin) { y = block(tr(o.done), DX, y + 24, 18, '#ffe9a8', DW); c.save(); c.translate(DX + 24, y + 26); c.scale(1.7, 1.7); CHARM[q](t); c.restore(); put(`${tr(UI.charm)}   ${tr(o.charm)}`, DX + 58, y + 32, 16, BONE); }
        }
        put(tr(UI.garland), X + 34, Y + H - 24, 14, DIM);
      } else if (jr.tab === 3) G.relics.draw({ X, Y, W, H, top, sel: jr.sel[3], t, pick: i => { if (jr) { jr.sel[3] = i; G.snd('tick'); } } });   // 모은 것 (growth.js)
      else {
        const cw = 192, ch = 88, n = MEMS.length + (s.dawn ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const m = MEMS[i], col = i % 4, row = i < 12 ? Math.floor(i / 4) : 3, x = X + 32 + col * (cw + 13), y = top + row * (ch + 34), v = m && s.mem[m.id], on = jr.sel[2] === i; if (!m) { rowBox(X + W - 214, Y + H - 46, 180, 32, on, jrOpen, i); put(tr(UI.dawn), X + W - 124, Y + H - 24, 18, '#ffe9a8', G.DISPLAY, 'center'); continue; }
          G.roundRect(x, y, cw, ch, 9); c.save(); c.clip(); if (v) c.drawImage(thumb(m.id, 0), x, y, cw, ch); else { c.fillStyle = 'rgba(236,228,204,0.05)'; c.fill(); } if (v === 3) { c.beginPath(); c.moveTo(x + cw, y); c.lineTo(x + cw, y + ch); c.lineTo(x + cw * 0.42, y + ch); c.lineTo(x + cw * 0.62, y); c.closePath(); c.clip(); c.drawImage(thumb(m.id, 1), x, y, cw, ch); } c.restore();
          if (!v) orb(x + cw / 2, y + ch / 2, 9, 0.9, 0); G.roundRect(x, y, cw, ch, 9); c.strokeStyle = on ? GOLD : 'rgba(236,228,204,0.25)'; c.lineWidth = on ? 2.4 : 1.1; c.stroke();
          put(v ? tr(m.title) : tr(UI.unknown), x + cw / 2, y + ch + 21, 16, v ? (on ? '#fff' : BONE) : DIM, G.DISPLAY, 'center'); G.zone(x, y, cw, ch + 28, () => { if (!jr) return; if (jr.sel[2] === i || G.TOUCH) { jr.sel[2] = i; jrOpen(); } else { jr.sel[2] = i; G.snd('tick'); } });
        }
      }
      if (!G.TOUCH) { const list = [['←→', UI.tabs.map(tr).join(' · ')], ...(jr.tab === 2 && s.mem[(MEMS[jr.sel[2]] || {}).id] ? [[G.sys('ok'), tr(UI.view)]] : []), [G.sys('back'), tr(UI.close)]]; if (jr.tab !== 1) G.hints(list, jr.tab === 2 && s.dawn ? W0 / 2 - 120 : W0 / 2, Y + H - 20, DIM); else G.hints(list, W0 / 2 + 200, Y + H - 28, DIM); }
    }
    // 플레이 중에 겹쳐 그리는 것: 말 걸기 표시, 짧은 말풍선, 아래 자막
    function pop(text, x, y, a) { const c = G.ctx; c.save(); c.globalAlpha = a; c.font = `16px ${G.FONT}`; const w = c.measureText(text).width + 26; x = Math.max(w / 2 + 8, Math.min(W0 - w / 2 - 8, x)); G.roundRect(x - w / 2, y - 26, w, 32, 11); c.fillStyle = 'rgba(255,248,226,0.95)'; c.fill(); poly([[x - 6, y + 5], [x + 6, y + 5], [x, y + 13]])(); c.fill(); c.textAlign = 'center'; c.fillStyle = '#2a1d1a'; c.fillText(text, x, y - 4); c.restore(); }
    function drawPlay(t) {
      if (G.transition) return; const o = near(), cam = G.cam;
      if (!G.popupOn) for (const h of here) if (o !== h && !(bubble && bubble.npc === h) && !fighting()) { const x = h.x - cam.x, y = h.y - cam.y - 62; if (x > -30 && x < W0 + 30 && (h.newT = h.newT > 0 ? h.newT - 1 : (h.isNew = fresh(h.id), 20), h.isNew)) sign(x, y, true, t); }
      if (o) { const x = Math.max(90, Math.min(W0 - 90, o.x - cam.x)), y = Math.max(54, o.y - cam.y - (o.m ? 66 : 74)); G.hints([[G.TOUCH ? '↑' : G.lab('up'), tr(o.m ? UI.look : UI.talk)]], x, y, '#ffdca0'); }
      if (bubble && bubble.npc !== o) pop(bubble.text, bubble.npc.x - cam.x, bubble.npc.y - cam.y - 66, cl(bubble.t / 0.3));
      const q = caps[0]; if (q && q.t > 0 && !P.dead) {
        const c = G.ctx, a = cl(q.t / 0.35) * cl((q.dur - q.t) / 0.5), y = 519; c.save(); c.globalAlpha = a; const z = q.z ||= fit(q.text, 23, G.DISPLAY, G.TOUCH ? 520 : 760, () => 2, 1.2); c.font = `${z}px ${G.DISPLAY}`; const ls = q.ls ||= even(q.text, G.TOUCH ? 520 : 760), w = Math.max(...ls.map(v => c.measureText(v).width)) + 90, top = y - 28 - (ls.length - 1) * 32, h = 42 + (ls.length - 1) * 32;
        const g = c.createLinearGradient(W0 / 2 - w / 2, 0, W0 / 2 + w / 2, 0); g.addColorStop(0, 'rgba(4,8,10,0)'); g.addColorStop(0.16, 'rgba(4,8,10,0.74)'); g.addColorStop(0.84, 'rgba(4,8,10,0.74)'); g.addColorStop(1, 'rgba(4,8,10,0)'); c.fillStyle = g; c.fillRect(W0 / 2 - w / 2, top, w, h);
        c.textAlign = 'center'; c.fillStyle = q.col; ls.forEach((v, i) => c.fillText(v, W0 / 2, y - (ls.length - 1 - i) * 32)); c.restore();
      }
    }
    function drawUI(t) {
      if (!G.room) return;
      if (G.mode === 'play') drawPlay(t); else if (G.mode === 'talk' && talk) drawTalk(t); else if (G.mode === 'journal' && jr) drawJournal(t);
      else if (G.mode === 'scene' && scene) { if (scene.kind === 'mem') drawMem(t); else if (scene.kind === 'intro') drawIntro(t); else drawEpi(t); }
    }
    return {
      step, menu, zoom, drawWorld, drawUI, lights, openJournal, intro(cards) { openScene({ kind: 'intro', cards: cards || INTRO.map(([pic, text]) => ({ pic, text })) }); }, figure: (id, x, y, k, t, o) => big(id, x, y, k, 1, t, { ...stateOf(id, facts()), talk: 0, ...o }),
      covers: () => G.mode === 'journal' || (G.mode === 'scene' && !!scene && (scene.kind !== 'mem' || scene.t0 >= 1)),   // 화면을 다 덮으면 뒤의 방을 그리지 않음
      // 테스트용
      facts, near, nextNode, start, spotOf, settle, stands, startEpilogue, openMem, advance, choose, say, chapter, get talk() { return talk; }, get scene() { return scene; }, get here() { return here; }, get marks() { return marks; }, get caps() { return caps; }, get journal() { return jr; }, DRAW, CHARM, PIC, asking: () => !!asking(),
    };
  }
})();
