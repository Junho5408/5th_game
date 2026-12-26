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
    blink: { 1: { room: 'start', x: 11, y: 19 }, 2: { room: 'ember1', x: 7, y: 19 }, 3: { room: 'frost3', x: 5, y: 41 }, 4: { room: 'start', x: 9, y: 19 } },
    post: { 1: { room: 'start', x: 31, y: 19 }, 2: { room: 'ember9', x: 6, y: 19 }, 3: { room: 'frost2', x: 6, y: 19 }, 4: { room: 'start', x: 31, y: 19 } },
    moro: { 1: { room: 'chasm', x: 6, y: 19 }, 2: { room: 'ember3', x: 4, y: 41 }, 3: { room: 'frost10', x: 4, y: 19 }, 4: { room: 'start', x: 18, y: 19 } },
    glove: { 1: { room: 'mine3', x: 3, y: 19 }, 2: { room: 'ember2', x: 14, y: 19 }, 3: { room: 'frost9', x: 4, y: 19 }, 4: { room: 'start', x: 28, y: 19 } },
    bell: { 1: { room: 'sky1', x: 18, y: 19 }, 2: { room: 'ember11', x: 5, y: 43 }, 3: { room: 'frost5', x: 5, y: 19 }, 4: { room: 'start', x: 25, y: 19 } },
    simmer: { 1: { room: 'sanctum', x: 10, y: 19 }, 2: { room: 'ember10', x: 8, y: 19 }, 3: { room: 'frost1', x: 10, y: 19 }, 4: { room: 'start', x: 12, y: 19 } },
    hush: { 1: { room: 'echo1', x: 8, y: 19 }, 2: { room: 'echo1', x: 8, y: 19 }, 3: { room: 'echo1', x: 8, y: 19 }, 4: { room: 'start', x: 34, y: 19 } },
    lid: { 1: { room: 'kiln1', x: 20, y: 19 }, 2: { room: 'kiln1', x: 20, y: 19 }, 3: { room: 'kiln1', x: 20, y: 19 }, 4: { room: 'start', x: 15, y: 19 } },
  };
  // 모로는 겹달 골짜기에 발을 들이면 땅을 파고 내려와 있음 (3장. 4장에는 맡긴 일이 남았을 때만)
  const MOON = { room: 'moon1', x: 19, y: 19 };
  // 부탁을 들어준 뒤 방에 남는 것들 (칸)
  const KEEP = { dial: { room: 'start', x: 13, y: 15 }, echo: { room: 'start', x: 20, y: 12 }, wind: { room: 'sky4' } };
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
      shade: ['숲의 땅은 그때 이미 깊이 얼어 있었다.', '떠나는 이들은 걱정할까 봐 그 말을 하지 않았다.'] },
    { id: 'tools', room: 'mine1', x: 10, y: 19, title: '벽에 기댄 연장',
      light: ['광부는 망치와 정을 벽에 기대 놓았다.', '“금방 쓸 거니까 치우지 마.”'],
      shade: ['돌은 치우지 않았다. 녹이 슬까 봐 품에 안았다.', '안은 채로 굳었다. 망치 자루가 가슴에 박혀 있다.'] },
    { id: 'toll', room: 'chasm', x: 11, y: 19, title: '한 번 친 종',
      light: ['종지기는 떠나며 종을 딱 한 번 쳤다.', '그 소리가 그치기 전에 한 번 더 돌아보려고.'],
      shade: ['올빼미는 소리가 그치지 않게 다시 쳤다. 또 쳤다.', '종채를 쥔 발톱이 다 닳았다.'] },
    { id: 'boat', room: 'fen2', x: 55, y: 16, title: '뒤집어 둔 배',
      light: ['사공은 나룻배를 뒤집어 놓고 갔다.', '“비 오면 들어가 있어.” 두꺼비에게 한 말이었다.'],
      shade: ['두꺼비는 배 밑에서 사공의 노래를 따라 불렀다.', '모르는 가사는 개구리 소리로 때웠다.'] },
    { id: 'count', room: 'sanctum', x: 14, y: 19, title: '하루만 더',
      light: ['“하루만 더 기다리자.” 숲의 주인이 말했다.', '모두 고개를 끄덕였다. 어렵지 않은 말이었다.'],
      shade: ['하루만 더, 는 세기 쉬운 말이다.', '그래서 아무도 몇 번째인지 세지 않았다.'] },
    { id: 'fire', room: 'ember2', x: 42, y: 19, title: '묻은 불',
      light: ['불이 있으면 그림자가 움직이고, 그림자가 움직이면 시간이 간다.', '그래서 숲은 왕좌 아래에 불을 묻었다.'],
      shade: ['묻은 자리가 따뜻해서, 추운 것들이 밤마다 모여 잤다.', '깨고 나면 재 묻은 발로 흩어졌다.'] },
    { id: 'kiln', room: 'ember7', x: 22, y: 6, title: '사흘 뒤의 가마',
      light: ['도공은 가마를 봉하며 말했다. “사흘 뒤에 열면 돼.”', '안에는 돌아와서 함께 쓸 찻잔이 들어 있었다.'],
      shade: ['소라게는 사흘째 되는 날에도 열지 않았다.', '문틈에 귀를 대고, 잔이 식는 소리를 들었다.'] },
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
      light: ['숲은 맨 처음에 등불 일곱 개를 땅에 묻었다.', '돌아오는 길에 켜 주려고 아껴 둔 것이었다.'],
      shade: ['등불은 한 번도 들려 본 적이 없다.', '심지는 아직 새것이다.'] },
  ];

  // ═════════════ 흔적: 여섯이 돌아오던 길에 남긴 것 (메아리 뿌리굴 · 옹기골 · 겹달 골짜기) ═════════════
  // 기억 열두 개(업적 · 마지막 이야기)와는 따로 셈. S.story.trace에 저장
  const TRACES = [
    { id: 'call', room: 'echo4', x: 5, y: 16, title: '셋이 된 메아리',
      light: ['종지기는 떠나는 길에 굴에 대고 소리쳤다. “어이—”', '대답이 돌아올 때까지만 서 있을 생각이었다.'],
      shade: ['메아리는 셋이 돌아왔다. 하나는 제 목소리가 아니었다.', '숲이 따라 부른 것이다. 가지 말라는 말은 쑥스러워서.'] },
    { id: 'tune', room: 'echo6', x: 19, y: 17, title: '흥얼거린 뒷소절',
      light: ['사공은 굴 안에서 노래를 불렀다. 뒷소절은 늘 흥얼흥얼 넘겼다.', '“가사는 돌아오는 길에 지을 거야.”'],
      shade: ['굴은 흥얼거린 데까지 그대로 외웠다.', '비가 오면 뿌리들이 지금도 틀린 노래를 부른다.'] },
    { id: 'soot', room: 'kiln2', x: 6, y: 19, title: '그을음 손도장',
      light: ['광부는 불을 쬐다가 벽에 손도장을 찍었다. 오른손은 장갑째로.', '“나 다녀감. 찾지 마. 금방 옴.”'],
      shade: ['왼손은 맨손이라 손금까지 찍혔다.', '한 짝을 두고 온 것이 생각나, 밤새 주머니에 손을 넣고 있었다.'] },
    { id: 'saucer', room: 'kiln4', x: 33, y: 19, title: '하나 남은 흙',
      light: ['도공은 잔을 여섯 벌 굽고, 흙이 남아서 하나를 더 빚었다.', '“누구 거냐고? 문 앞에 제일 오래 서 있는 녀석 거.”'],
      shade: ['그 잔의 받침이 선반 뒤로 굴러 들어갔다.', '아무도 찾지 않아서, 받침은 제가 뚜껑인 줄 알게 되었다.'] },
    { id: 'lens', room: 'moon4', x: 36, y: 19, title: '사흘째 흐림',
      light: ['별지기는 골짜기에서 달을 재려고 사흘을 기다렸다.', '공책에는 사흘 내내 같은 말이 적혔다. “흐림. 아마도.”'],
      shade: ['사실은 맑은 밤이었다. 달만 없었다.', '별지기는 그 말을 적지 못하고, 연필만 세 번 깎았다.'] },
    { id: 'snow', room: 'moon5', x: 47, y: 19, title: '눈에 그린 모자',
      light: ['아이는 고갯마루 눈밭에 모자를 그렸다. 제 것보다 조금 크게.', '“내일 달이 뜨면 내려가자.”'],
      shade: ['달은 뜨지 않았고, 눈은 밤마다 그림을 지웠다.', '아이는 아침마다 다시 그렸다. 챙이 조금씩 넓어졌다.'] },
  ];

  // ═════════════ 부탁 ═════════════
  // gem 결정, keep 결정 대신 남는 것(겉모습 · 방의 변화 · 기록장에서 다시 볼 것)
  const QUESTS = {
    glow: { who: 'blink', name: '잊고 간 것들', desc: '반은 밝고 반은 어두운 동그라미를 찾아 만져 보기. 네 개, 여덟 개, 열두 개를 볼 때마다 깜빡에게 들려주기.', done: '깜빡은 등불 안에 살던 불빛이었다. 모자와 나란히 걸려 있던.', gem: 0, keep: '모자 곁에 작은 불빛 하나가 따라다닌다', max: 12, charm: '되찾은 등불' },
    gems: { who: 'glove', name: '셋까지만', desc: '손이 잘 닿지 않는 곳에 숨은 결정 더미 셋을 찾고 왼짝에게 돌아가기.', done: '광부는 셋까지만 캤다. 넷부터는 땅의 몫이라고.', gem: 30, max: 3, charm: '세 알의 결정' },
    geode: { who: 'glove', name: '오른짝의 행방', desc: '광맥 수호자의 방에 돋은 기억 버섯에서 다시 겨루기. ‘수정 솟기’를 한 번도 맞지 않고 넘겨 품 안을 들여다보기.', done: '오른짝은 없었다. 광부가 한 짝만 끼고 떠난 것이다.', gem: 40, max: 1, charm: '장갑 실밥' },
    wind: { who: 'bell', name: '바람 제일 센 데', desc: '딸랑을 갓 위에 태우고 바람개비 언덕의 풍차 기둥 꼭대기까지 올라가기.', done: '딸랑은 풍차 꼭대기에서 실컷 딸랑거렸다. 지나던 구름이 돌아봤다.', gem: 0, keep: '풍차 꼭대기에 바람 방울이 달렸다', max: 1, charm: '바람 방울' },
    letters: { who: 'post', name: '늦은 편지', desc: '기억 버섯에서 늪의 등롱지기, 균사 군주, 화로지기와 다시 겨뤄 이기고, 잠든 곁에 편지를 놓아두기.', done: '마지막 한 통은 ‘내 모자’에게 온 편지였다.', gem: 0, keep: '아이의 편지는 기록장에서 다시 읽을 수 있다', max: 3, charm: '뜯은 봉투' },
    tea: { who: 'simmer', name: '뭉근한 불', desc: '뭉근의 화덕에 불씨를 던져 물 끓이기. 식으면 추운 곳에서 한 번 더.', done: '두물이 제일 맛있다. 잔은 돌려주지 말고 또 와서 쓰라고 했다.', gem: 0, keep: '쉬는 자리마다 김 나는 찻잔이 놓인다', max: 2, charm: '일곱째 찻잔' },
    rings: { who: 'bell', name: '별 방울 셋', desc: '별 덩굴로 별 고리 셋을, 땅에 발을 대지 않고 이어서 울리기.', done: '딴, 딴, 딴. 딸랑은 그것이 노래라고 우겼다.', gem: 40, max: 3, charm: '별 방울' },
    dial: { who: 'moro', name: '멈춘 해시계', desc: '모로의 해시계 앞에서 달그림자로 빛과 그림자를 뒤집기.', done: '그림자가 한 뼘 움직였다. 아주 늦은 저녁이 왔다.', gem: 0, keep: '숲 입구 발판에 해시계가 섰다. 걸은 만큼 그림자가 돈다', max: 1, charm: '움직이는 그림자' },
    under: { who: 'moro', name: '그늘 쪽', desc: '기억 여섯 개의 그늘 쪽을 읽기. 기억 자국 앞이나 기록장에서 달그림자로 뒤집을 수 있음.', done: '여섯 사람이 하지 못하고 간 말을 여섯 개 읽었다.', gem: 40, max: 6, charm: '두 빛 동그라미' },
    echo: { who: 'hush', name: '조각난 메아리', desc: '메아리 뿌리굴의 서로 다른 방 셋에서 울림버섯을 울려, 갇혀 있던 말 조각을 모으고 쉿에게 돌아가기.', done: '“모자야— 금방— 갈게—.” 아이가 떠나며 굴에 대고 외친 말이었다.', gem: 0, keep: '숲 입구 높은 발판에 작은 울림버섯이 자랐다', max: 3, charm: '도토리 병' },
    spark: { who: 'lid', name: '밑면의 글자', desc: '옹기골의 풀무를 쳐서 솟는 바람을 일으키고, 그 바람에 불씨를 태워 높이 올려 보내기. 뚜껑 곁에서 하면 바로 읽어 줌.', done: '뚜껑이 아니었다. “일곱째 잔 받침.” 마흔두 번을 거꾸로 앉아 본 셈이다.', gem: 0, keep: '옹기골 하늘에 불씨 등이 떠다닌다', max: 1, charm: '일곱째 잔받침' },
    still: { who: 'moro', name: '멈춘 것 밟기', desc: '겹달 골짜기에서 달그림자로 뒤집어, 굳은 별과 언 물과 멈춘 두레박을 한 번씩 밟아 보기.', done: '별은 밟으면 “딱” 하고, 물은 “쩍” 하고, 두레박은 아무 말도 안 했다.', gem: 0, keep: '발밑에 달빛 그림자가 하나 더 생겼다', max: 3, charm: '달빛 발자국' },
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
        { id: 'm12', if: k => k.mem >= 12, done: 'glow', say: ['등불이요. 저, 등불 안에 살았어요. 그 아이 등불이요.', '떠나던 밤에 아이가 유리문을 열어 줬어요. “길은 달이 비춰 줄 테니까, 너는 여기서 쉬어.”', '그러고는 모자를 벗어서 제 옆 가지에 걸었어요.', '…그 모자가 당신이네요. 우리, 같이 걸려 있었잖아요.', '어쩐지 그 모자, 볼 때마다 자꾸 앉고 싶더라고요.'], then: 'dawn' },
        { id: 'c2', if: k => k.ch === 2, say: ['여기는 벽에 제가 커다랗게 있어요! 움직이면 따라 움직여요.', '이게 그림자래요. 위에서는 한 번도 안 움직였는데.', '저만큼 컸으면 좋겠다. …어, 뭐가요? 뭐가 컸으면 좋겠다고요?'] },
        { id: 'c3', if: k => k.ch === 3, say: ['추우면 기억이 또렷해져요. 대신 말이… 느려… 져… 요.', '저 위에 흰 사슴이 있어요. 욕심쟁이는 아니에요.', '손이 없어서, 뿔로 들고 있는 거예요. 아주 오래요.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['아침이에요. 이거 아침 맞죠? 처음이라서요.', '이렇게 밝은데도 제 꼬리가 보여요? …보인다고요? 다행이다.'] },
      ],
      idle: { 1: [['방금 저 버섯한테 인사했는데, 답을 안 해요.'], ['제가 숫자를 세어 볼게요. 하나, 둘, 어… 하나.'], ['어디까지 얘기했죠? …아직 시작 안 했구나.']], 2: [['벽에 있는 까만 애가 아까부터 저만 따라와요. …어, 저예요?']], 3: [['코끝에 눈이 앉았어요. …저 코가 없는데. 그럼 어디에 앉은 거죠?']], 4: [['오늘은 아무것도 안 잊었어요. 아마도요.']] },
    },
    post: {
      name: '소인', kind: '절하는 우편배달 방아깨비', voice: 'talk5', hi: '소인, 여기 있사옵니다.', hit: '아이고, 등기 우편이!', want: '떠난 이들이 보낸 편지를 받을 이에게 전하고 싶어 한다. 문을 두드리면 다들 덤비지만.',
      after: '가방이 가벼워졌다. 마지막 편지의 주소는 ‘숲 입구 의자, 내 모자 앞’이었다.',
      talk: [
        { id: 'meet', say: ['소인, 인사 올립니다. 이름도 소인이옵고, 찍는 것도 소인이올시다.', '떠나신 분들이 보낸 편지를 맡고 있습니다만, 받으실 분들이 통 문을 안 열어 주십니다.', '두드리면 덤비시지요. 소인은 다리만 길지 싸움은 못 합니다.'] },
        { id: 'letters', if: k => k.S.fenDead || k.S.bossDead || k.S.crabDead, quest: 'letters', say: ['지키던 분들이 하나둘 잠드신다 들었습니다. 이제야 편지를 드릴 수 있겠군요.', '주무시는 분께 어찌 전하느냐고요? 그 방에 푸른 버섯이 돋았을 겁니다. 기억 속의 그분은 깨어 계십니다.', '한 판 겨뤄 드리고, 곁에 놓아만 주십시오. 늪의 등롱지기, 왕좌의 군주, 가마의 화로지기. 모두 세 통입니다.'] },
        { id: 'one', if: k => k.letters >= 1 && k.letters < 3, say: ['전하셨군요! 받으신 분이 뭐라 하시던가요?', '…아무 말씀도요? 하긴 주무시는 분이지요. 소인이 또 바보 같은 것을 여쭈었습니다.'] },
        { id: 'last', if: k => k.letters >= 3, done: 'letters', say: ['세 통, 모두 배달하였습니다. 소인의 가방이 이렇게 가벼운 것은 처음이올시다.', '그런데 바닥에 한 통이 남았습니다. 주소가 묘하군요. “숲 입구 의자, 내 모자 앞.”', '…소인이 눈치가 없어 이제야 알아보았습니다. 받으시지요.'], letter: 'hat' },
        { id: 'c2', if: k => k.ch === 2, say: ['더운 곳에서는 우표가 저절로 떨어집니다. 편지들이 모두 벌거숭이가 되었습니다.', '부끄럽지 않게 뒤집어 두었습니다.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['눈길에는 발자국이 남지요. 누가 다녀갔는지 편지보다 먼저 압니다.', '그런데 이 앞 고개에, 숲으로 오다가 멈춰 선 발자국이 여섯 쌍 있습니다.', '길이 어두워서였겠지요. 달만 있었어도.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['오늘은 배달할 것이 없습니다. 보내신 분들이 직접 오신다니까요.', '이렇게 기쁜 실업은 처음이올시다.'] },
      ],
      idle: { 1: [['소인이 하루에 절을 이백 번 합니다. 그중 백 번은 미끄러진 것이올시다.'], ['뒷걸음질은 못 합니다. 하오니 부디, 비켜 주시옵소서.']], 2: [['재가 앉으면 글씨가 흐려집니다. 후, 하고 불어 드리겠습니다.']], 3: [['발이 곱아 도장이 떨립니다. 그래도 받는 분 이름만은 반듯하게 모십니다.']], 4: [['답장을 쓰실 분은 소인에게 맡기십시오. 이번에는 금방 갑니다.']] },
    },
    moro: {
      name: '모로', kind: '거꾸로 말하는 두더지', voice: 'talk1', hi: '잘 가!', bye: '어서 와.', hit: '고맙군. …안 고맙다는 뜻이야.', want: '해시계의 그림자가 움직이는 것을 보고 싶어 한다. 그래야 저녁밥 때가 오니까.',
      after: '드디어 저녁을 먹었다. 밀린 저녁이 아직 많다.',
      talk: [
        { id: 'meet', if: k => !k.S.dash, say: ['잘 가.', '만날 때 하는 말이 아니라고? 나는 거꾸로 하지. 그래야 헤어질 때 “어서 와” 하거든.', '이건 해시계야. 해가 없으니 달시계고, 달이 안 움직이니… 그냥 돌이지.', '저 건너로 가고 싶거든 내려가게. 건너는 법은 늘 아래쪽에 있어.'] },
        { id: 'meet', say: ['잘 가.', '만날 때 하는 말이 아니라고? 나는 거꾸로 하지. 그래야 헤어질 때 “어서 와” 하거든.', '이건 해시계야. 해가 없으니 달시계고, 달이 안 움직이니… 그냥 돌이지.'] },
        { id: 'stillok', if: k => k.still >= 3, done: 'still', say: ['밟히던가? 별이?', '나는 여태 별이 높은 데만 있는 줄 알았지. 발목 높이로 다니는 것도 있었구먼. 어쩐지 자꾸 걸리더라.', '어, 자네 발밑에 달빛이 묻어 왔네. 털지 말게. 어울려.'] },
        { id: 'still', if: k => k.S.visited.moon1 && k.S.shade && k.ch >= 3, quest: 'still', say: ['여기 좋더군. 밝을 때 흐르고, 어두울 때 멈춰. 온 골짜기가 거꾸로야.', '고향 같아. 와 본 적은 없지만.', '뒤집어 놓고, 멈춘 것들을 좀 밟아 봐 주게. 별 하나, 물 하나, 두레박 하나.', '내가 하면 되지 않느냐고? 했네. 세 번 다 안 멈춘 걸 밟았어.'] },
        { id: 'dialok', if: k => k.dial, done: 'dial', say: ['움직였다! 한 뼘이나!', '방금 저녁이 됐어. 그것도 아주 늦은 저녁이.', '…배고프군. 이렇게 반가운 배고픔은 처음이야.'] },
        { id: 'dial', if: k => k.S.shade, quest: 'dial', say: ['오, 등에 달을 붙이고 왔군. 뒤집을 줄 알게 됐어.', '부탁 하나 하세. 이 돌 앞에서 한 번 뒤집어 봐.', '빛이 안 움직이면 그림자를 움직이면 될 것 아닌가. 왜 아무도 그 생각을 못 했을까.'] },
        { id: 'under', if: k => k.q('dial') === 2, quest: 'under', say: ['기억에도 그늘진 쪽이 있네. 밝은 쪽은 남기고 간 말이고, 그늘 쪽은 못 하고 간 말이지.', '동그라미 앞에서, 아니면 기록장에서 뒤집어 봐. 여섯 개쯤 읽으면 내 말을 알 걸세.'] },
        { id: 'both', if: k => k.under >= 6 && k.q('under') >= 1, done: 'under', say: ['그래, 읽어 보니 어느 쪽이 진짜던가?'], ask: ['밝은 쪽', '그늘 쪽', '둘 다'], re: [['남긴 말을 믿는군. 떠난 쪽이 들으면 좋아할 대답이야.'], ['못 한 말이 더 무겁긴 하지. 그래도 무겁다고 다 진짜는 아니야.'], ['맞았어. 잎사귀도 뒤집어 봐야 한 장이지.']] },
        { id: 'night', if: k => k.ch < 4, say: ['저 그림자 보이나? 손톱만큼도 안 움직여. 덕분에 나는 늙지를 않아.', '대신 저녁밥 때도 안 오지. 얼마나 굶었는지 셀 수도 없어.', '자네는 어떤가. 이 밤이 끝나면 좋겠나?'], ask: ['끝나면 좋겠다', '조금만 더 이대로'], re: [['그럼 누군가는 “늦은 사람”이 되겠구먼. …늦어도 오는 게 낫지만.'], ['다들 그러더군. 그러는 사이에 내 저녁만 식었어.']] },
        { id: 'lord', if: k => k.S.bossDead, say: ['주인 양반을 재웠다지. 코는 골던가?', '골면 됐네. 그 양반, 한숨도 안 자고 손가락만 꼽고 있었거든.'] },
        { id: 'c2', if: k => k.ch === 2, say: ['봐, 움직인다! 벽에서 내 코가 걸어 다녀.', '그림자가 움직이면 시간이 가거든. 그게 싫어서 다들 이 불을 묻은 거야.', '묻어도 여태 타고 있었다니. 시간도 고집이 세군.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['어서 와. …아차, 똑바로 말해 버렸네. 아침은 두더지를 이상하게 만들어.', '저게 해라는 거지? 눈부셔서 하나도 안 보이는군. 훌륭해.'] },
      ],
      idle: { 1: [['눈이 나빠서 말이야. 방금까지 저 바위한테 인사하고 있었네. 과묵하더군.'], ['나는 밤에 일하고 낮에 자는데, 계속 밤이니 쉬는 날이 없어.'], ['안경 멋지지? 까만 이유는 나도 몰라. 안 보여서.']], 2: [['그림자가 춤을 추니 어지럽군. 눈은 원래 안 보이지만.']], 3: [['별이 참 많다더군. 나한테는 하나도 없네. 안경 탓이야.'], ['추운 데서는 뒤로 걷게. 콧물이 늦게 언다네.']], 4: [['저녁 먹고 잤더니 또 아침이라니. 하루가 이렇게 바쁜 것이었나.']] },
    },
    glove: {
      name: '왼짝', kind: '걸어 다니는 왼손 장갑', voice: 'talk7', hi: '뭐.', hit: '…때렸냐?', want: '함께 있던 오른짝을 찾는다. 걱정하는 티는 내지 않는다.',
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
      idle: { 1: [['박수? 혼자는 못 쳐.'], ['실밥 당기지 마. 간지러워.'], ['가위바위보 하자. …보. 난 늘 보야.']], 2: [['그 돌 뜨거워. 비켜, 내가 들게.']], 3: [['주머니 없지? 그럼 입김 불어.']], 4: [['오른짝 오면 뭐라고 하지. …“뭐.” 하지, 뭐.']] },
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
      idle: { 1: [['저기 바람개비 하나만 거꾸로 돌아! 봐, 봐!'], ['방금 누가 딸랑 했어! …아, 나구나.']], 2: [['덜렁. 덜렁. 이 소리도 나쁘지 않아.']], 3: [['별은 떨어질 때 소리가 나? 나는 났는데!']], 4: [['딸랑딸랑딸랑! 이건 “벌써 왔어?”야!']] },
    },
    simmer: {
      name: '뭉근', kind: '주전자를 진 달팽이', voice: 'talk6', hi: '앉게, 앉게.', hit: '어허, 찌그러지네.', want: '늦는 손님들에게 알맞게 끓인 차를 내고 싶어 한다. 서두르지는 않는다.',
      after: '잔을 일곱 개 놓았다. 하나는 늘 넉넉하게.',
      talk: [
        { id: 'meet', say: ['앉게. 물은 아직 안 끓었네.', '언제 끓느냐고? 불이 없어서 모르겠네. 누가 불을 죄다 땅에 묻어 버렸거든.', '나는 뭉근이야. 주전자를 졌더니 다들 달팽이인 줄 아는데… 음, 달팽이가 맞네.'] },
        { id: 'tea2', if: k => k.ch >= 3 && k.tea === 1, say: ['식었네. 잠깐 존다는 게 그만. 달팽이의 잠깐은 사흘이거든.', '불씨 하나만 더 부탁해도 되겠나?'] },
        { id: 'tea', if: k => k.S.ember, quest: 'tea', say: ['자네 손에서 불 냄새가 나는군. 반가운 냄새야.', '내 화덕에 불씨 하나만 던져 주게. 세게 말고, 뭉근하게.'] },
        { id: 'kiln', say: ['이 주전자도 저 아래 가마에서 났지. 굽던 사람이 그러더군. “급하게 식히면 금이 가요.”', '그 사람 떠나고 여태 식히는 중이라네. 급하지 않게.'] },
        { id: 'cups', if: k => k.S.crabDead, say: ['가마가 열렸다면서. 찻잔이 여섯이랬는데 일곱이 나왔다네.', '하나는 문지기 몫이었던 게지. 그것도 모르고 여태 문 앞을 지켰으니, 원.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['추운 데서는 김이 잘 보여 좋아. 따뜻한 것이 어디 있는지 다 보이거든.', '손님들도 저 고개에서 이 김을 보았으면 좋겠네.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['손님 오는 소리보다 물이 먼저 끓었네. 이런 날도 있군.', '자네도 앉게. 이번에는 정말로 앉아도 되네.'] },
      ],
      idle: { 1: [['내가 제일 빨리 갔던 게 언제더라. …비탈에서 굴렀을 때군.'], ['주전자에 뭐가 들었느냐고? 물. 그리고 지난주에 들어간 개구리.']], 2: [['아래가 이렇게 따뜻한 줄 알았으면 진작 올 것을. …진작 출발했는데 지금 온 거라네.']], 3: [['눈으로 끓인 찻물은 하늘 맛이 난다네. 싱겁다는 뜻이야.']], 4: [['잔을 일곱 개 놓았네. 하나는 늘 넉넉하게.']] },
    },
    // 쉿: 낱말만 뱉음. 문장이 길어지면 싫어함
    hush: {
      name: '쉿', kind: '소리를 줍는 큰귀박쥐', voice: 'talk2', hi: '쉿.', hit: '(아야.)', want: '굴에 떨어진 소리를 주워 병에 담는다. 큰 소리는 크게 싫어한다.',
      after: '병마다 이름표를 붙였다. “재채기.” “또 재채기.” “모자야.”',
      talk: [
        { id: 'meet', say: ['쉿.', '…더 쉿.', '나. 소리 주워. 바닥에 떨어진 거.', '이 병은 하품. 이 병은 방귀. …누구 건지는 비밀.'] },
        { id: 'echook', if: k => k.shout >= 3, done: 'echo', say: ['줘 봐. 붙인다. …풀 없어서, 침으로.', '“모자야— 금방— 갈게—.”', '…너 부르네.', '가져. 난 또 주우면 돼. 방금 너 코 훌쩍한 거.'] },
        { id: 'echo', quest: 'echo', say: ['큰 소리 하나. 깨져 있어. 조각 셋.', '버섯 셋. 다른 방 셋. 뎅, 뎅, 뎅.', '난 못 해. 시끄러워.'], ask: ['(소리 없이 끄덕인다)', '“네!”'], re: [['…좋다. 너, 조용해.'], ['아. 귀. …그래도 고마워.']] },
        { id: 'c4', if: k => k.ch === 4, say: ['밖. 시끄러워. 새. 물. 딸랑.', '…근데 안 아프네.'] },
      ],
      idle: { 1: [['발소리. 왼발이 더 커.'], ['그 병 열지 마. 천둥이야.'], ['방금 그거. 네 배야?']], 2: [['위에서 누가 코 골아. 왕 코야.']], 3: [['눈 오는 소리 주웠어. 들어 봐.', '…', '좋지.']], 4: [['쉿. …아니다. 해도 돼.']] },
    },
    // 뚜껑: 말이 많고 자신만만하고 늘 틀림
    lid: {
      name: '뚜껑', kind: '제 항아리를 찾는 뚜껑', voice: 'talk3', hi: '혹시 항아리세요?', hit: '깨진다, 깨져! …안 깨졌네!', want: '꼭 맞는 항아리를 찾아 앉고 싶어 한다. 벌써 마흔두 개에 앉아 보았다.',
      after: '알고 보니 잔받침이었다. 이름은 부르기 편하니 그대로 두기로 했다.',
      talk: [
        { id: 'meet', say: ['혹시 항아리세요? 아니라고요? 위가 그렇게 둥그신데? 실례했습니다!', '저로 말씀드리면 이 골에서 제일가는 뚜껑입니다. 뚜껑이 저 하나뿐이거든요!', '한 가지 흠이라면 항아리가 없다는 겁니다. 마흔두 개에 앉아 봤는데, 서른 번은 빠지고 열두 번은 물렸습니다.'] },
        { id: 'sparkok', if: k => k.spark, done: 'spark', say: ['보인다, 보인다! 뭐라고 쓰여 있습니까? “일곱째… 잔… 받침.”', '…받침이요?', '그럼 제가 밑에 까는 물건이었습니까? 마흔두 번을 거꾸로 앉은 거예요?', '잔이 제 위에 앉는다니. 세상에, 저는 누워만 있으면 되잖아요! 이렇게 좋은 자리를!'] },
        { id: 'spark', if: k => k.S.ember, quest: 'spark', say: ['제 밑면에 글자가 있답니다! 분명히 제 항아리 주소예요. 그런데 어두워서 읽을 수가 없습니다.', '저 풀무를 치면 바람이 솟지요? 거기에 불씨를 하나 태워 주세요. 높이, 아주 높이!', '환해지는 순간 제가 멋지게 뒤집히겠습니다. …못 일어나면 그것도 좀 부탁드리고요.'] },
        { id: 'c3', if: k => k.ch === 3, say: ['저 위는 꽁꽁 언다면서요? 저야 천 도에서 구운 몸이라 끄떡… 에취!', '방금 건 금 가는 소리가 아닙니다. 재채기입니다. 맞을 겁니다.'] },
        { id: 'c4', if: k => k.ch === 4, say: ['해가 저를 닮았네요! 둥글고, 따뜻하고, 자기 항아리가 없고!'] },
      ],
      idle: { 1: [['접시냐고요? 접시는 저보다 납작하고, 농담도 납작합니다.']], 2: [['걸어 다니는 항아리는 조심하세요. 앉아도 되냐고 물었다가 물렸습니다. 정중하게 물었는데도요!'], ['접시냐고요? 접시는 저보다 납작하고, 농담도 납작합니다.']], 3: [['제가 코가 없는데 재채기는 어디로 나온 걸까요. 무섭습니다.']], 4: [['여기 항아리 계십니까! 아, 주전자시군요. 실례했습니다!']] },
    },
  };
  // 갇혀 있던 말 조각 (울림버섯을 울린 차례대로)
  const SHOUT = ['“모자야—”', '“금방—”', '“갈게—”'];
  // 그림자에서 굳은 것을 밟았을 때
  const STILL = { star: '딱. 별이 발밑에서 멎었다.', ice: '쩍. 물이 놀라서 굳었다.', lift: '두레박은 아무 말도 하지 않았다.' };
  // 불씨가 뭉근의 화덕에 닿았을 때 (첫물, 두물)
  const TEA = [
    ['김이 오르는군. 이 소리를 얼마 만에 듣나.', '첫물은 버리는 거라고들 하지. 나는 기다린 사람에게 준다네. 마시게.'],
    ['두물이 제일 맛있지. 세물은 그냥 뜨거운 물이고.', '이 잔은 자네 걸세. 돌려줄 생각 말고, 또 와서 쓰게.'],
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
  const STAGE = { ember1: '왕좌 아래는 따뜻했다. 묻어 둔 불이 아직 타고 있었다.', frost1: '그림자가 다시 움직인다. 그런데 하늘에 달이 없다.' };

  // ═════════════ 도입 · 뒷이야기 · 마중 ═════════════
  const INTRO = [['promise', '“달이 이지러지기 전에 돌아올게.”'], ['hold', '그래서 숲은, 달이 이지러지지 못하게 했다.'], ['still', '그날 밤이 아직 끝나지 않았다.'], ['rise', '기다리던 것 하나가, 의자에서 일어선다.']];
  const EPILOGUE = {
    blink: { if: k => k.q('glow') === 2, yes: '깜빡은 요즘 모자 위에서 산다. 등불에는 비 오는 날에만 들어간다.', no: '깜빡은 아침을 보고 누구시냐고 물었다.' },
    post: { if: k => k.q('letters') === 2, yes: '소인은 빈 가방을 메고 전보다 두 배 높이 뛰었다.', no: '소인은 남은 편지를 안고 길목에서 인사를 연습했다.' },
    moro: { if: k => k.q('dial') === 2, yes: '모로는 저녁을 세 번 먹었다. 밀린 저녁이 아직 많이 남았다.', no: '모로의 해시계에 해가 들었다. 모로는 눈이 부셔서 보지 못했다.' },
    glove: { if: k => k.q('geode') === 2, yes: '왼짝은 시린 손을 마중하러 나섰다. 뭐라고 인사할지는 정하지 못했다.', no: '왼짝은 숲 입구에서 손을 흔들었다. 손이 곧 몸이라, 온몸으로 흔들었다.' },
    bell: { if: k => k.q('wind') === 2, yes: '딸랑은 새 시간을 쳤다. 숲은 세어 보다가 그냥 아침이라고 부르기로 했다.', no: '딸랑은 아침을 몇 번 쳐야 하는지 몰라서 그냥 많이 쳤다.' },
    simmer: { if: k => k.q('tea') === 2, yes: '뭉근은 잔을 일곱 개 놓고 물을 올렸다. 개구리는 미리 꺼냈다.', no: '뭉근의 물은 아직 미지근하다. 개구리만 좋아한다.' },
    hush: { if: k => k.q('echo') === 2, yes: '쉿은 아침을 병 세 개에 담았다. 이름표는 전부 “새”.', no: '쉿은 새소리에 귀를 막았다. 한쪽만.' },
    lid: { if: k => k.q('spark') === 2, yes: '뚜껑은 일곱째 잔을 이고 앉아 뜨겁다고 소리쳤다. 내려 주랴 물으니 싫단다.', no: '뚜껑은 마흔세 번째 항아리에게 인사했다. 그것은 주전자였다.' },
  };
  const NOTYET = '숲 입구 의자에는 아직 누군가를 기다리는 자리가 있다.';
  // 기억이 여섯 개를 넘었지만 다 모으지는 못했을 때의 짧은 마중 (첫 장은 DAWN[0])
  const HALF = 6, DUSK = ['길 끝에서 모자 없는 아이가 손을 흔들고 있었다.', '눈이 부셔서 얼굴이 보이지 않는다. 남은 기억을 찾으면 누군지 알 것 같다.'];
  const DAWN = ['숲에 첫 아침이 왔다. 그림자들이 다시 길어졌다.', '나그네의 그림자는 언덕을 넘어 길 끝까지 닿았다.', '그 끝에 누군가의 신발이 있었다.', '“거기 있었구나. 내 모자.”'];

  // 화면 글
  const UI = {
    talk: '말 걸기', look: '기억 만지기', next: '다음', skip: '건너뛰기', pick: '고르기', ok: '정하기', flip: '빛과 그늘 뒤집기', light: '밝은 쪽', shade: '그늘 쪽', close: '닫기', mem: '기억', tapNext: '화면을 눌러 넘기기',
    took: '부탁을 맡았다', deliver: '편지를 곁에 놓아두었다', enough: '들려줄 이야기가 생겼다', chain: '이어 울린 고리',
    journal: '기록장', tabs: ['인물', '부탁', '기억', '모은 것'], nobody: '아직 만난 이가 없다', noquest: '아직 맡은 부탁이 없다', unmet: '아직 만나지 못했다', nowhere: '아직 모르는 곳', where: '지금 있는 곳', riding: '갓 위', charm: '정표', reward: '받은 것', prog: '지금까지', dawn: '마중', flipNote: '달그림자를 얻으면 뒤집어 볼 수 있다', notyet: '어딘가에 아직 떠 있다', view: '펼쳐 보기', garland: '끝낸 부탁의 정표는 숲 입구 휴식처에 걸린다', trace: '흔적', traces: '돌아오던 길의 흔적', hold: '꾹 눌러 건너뛰기', tabKeys: '칸 넘기기',
  };
  const TEXT = { MEMS, QUESTS, WHO, TEA, WINDTOP, RIDE, LETTERS, BOSS, STAGE, INTRO, EPILOGUE, NOTYET, DAWN, DUSK, TRACES, SHOUT, STILL, UI };
  window.STORY = { TEXT, SPOTS, MOON, KEEP, MEMS, TRACES, WINDMILL, GARLAND, create: G => create(G) };
  // ═════════════ 움직임 ═════════════
  function create(G) {
    const T = 24, ROOMS = window.WORLD.rooms, P = G.P, IDS = Object.keys(WHO), ALL = [...MEMS, ...TRACES], TRACE = new Set(TRACES.map(m => m.id));
    const tr = s => window.L10N && window.L10N.t ? window.L10N.t(s) : s;   // 줄바꿈·한 글자씩 나오기 전에 문장째로 옮김
    const cl = v => Math.max(0, Math.min(1, v)), ez = v => { v = cl(v); return v * v * (3 - 2 * v); }, HERO = () => P.x + 8;
    // 저장: S.story 하나. met 만난 이, seen 들은 이야기, q 부탁(1 맡음 2 끝남), mem 기억(1 밝은 쪽 3 그늘 쪽까지), trace 흔적(같은 값), shout 말 조각을 모은 방, still 밟아 본 것, let 전한 편지, pick 고른 답
    const n1 = o => Object.keys(o).length, bag = m => st()[TRACE.has(m.id) ? 'trace' : 'mem'];   // 그 기억·흔적이 담기는 칸
    const st = () => { const s = G.S.story ||= {}; for (const k of ['met', 'seen', 'q', 'mem', 'trace', 'let', 'pick', 'say', 'told', 'stage', 'last', 'shout', 'still']) s[k] ||= {}; return s; };
    const chapter = S => S.hartDead ? 4 : S.crabDead ? 3 : S.bossDead ? 2 : 1;
    let gemKeys = null;
    const gems = S => { gemKeys ||= Object.values(ROOMS).flatMap(r => r.ents.filter(e => e.type === 'G').map(e => `${r.id}:${e.x},${e.y}`)); return gemKeys.filter(k => S.got[k]).length; };
    function facts() {
      const S = G.S, s = st();
      return { S, s, ch: chapter(S), q: id => s.q[id] || 0, mem: Object.keys(s.mem).length, trace: n1(s.trace), shout: n1(s.shout), still: n1(s.still), spark: !!s.spark, under: [...Object.values(s.mem), ...Object.values(s.trace)].filter(v => v === 3).length, gems: gems(S), geode: !!(S.perfect || {}).geode, dial: !!s.dial, rings: s.rings3 ? 3 : 0, letters: Object.keys(s.let).length, tea: s.tea || 0 };
    }
    const progress = (id, k) => Math.min(QUESTS[id].max, k.q(id) === 2 ? QUESTS[id].max : { glow: k.mem, gems: k.gems, geode: k.geode ? 1 : 0, wind: 0, letters: k.letters, tea: k.tea, rings: k.rings || chainN(), dial: k.dial ? 1 : 0, under: k.under, echo: k.shout, spark: k.spark ? 1 : 0, still: k.still }[id]);
    // 바닥이 바뀌었어도 공중에 뜨거나 벽에 박히지 않게, 가장 가까운 설 자리로
    function stands(r, x, y) { const g = r.grid, sol = c => c && '#=X'.includes(c), free = c => c === '.'; return x > 0 && x < r.w - 1 && y > 1 && y < r.h - 1 && sol(g[y + 1][x]) && free(g[y][x]) && (free(g[y - 1][x]) || g[y - 1][x] === '='); }
    function settle(q) {
      const r = ROOMS[q.room]; if (!r) return null; if (stands(r, q.x, q.y)) return q;
      let best = null, bd = 1e9; for (let y = 2; y < r.h - 1; y++) for (let x = 1; x < r.w - 1; x++) { const d = Math.abs(x - q.x) + Math.abs(y - q.y) * 1.5; if (d < bd && stands(r, x, y)) { bd = d; best = { room: q.room, x, y }; } }
      return best;
    }
    const digs = (S, c = chapter(S), q = ((S.story || {}).q || {}).still) => S.visited && S.visited[MOON.room] && (c === 3 || c === 4 && q === 1);   // 모로가 골짜기에 내려와 있는가
    const spotOf = (id, S = G.S) => S.story && S.story.ride && id === 'bell' ? null : id === 'moro' && digs(S) ? MOON : SPOTS[id][chapter(S)];

    // ── 방에 있는 것들 ──
    let here = [], marks = [], seenRoom = null, seenS = null, wasEcho = false, bubble = null, caps = [], chain = 0, lastHook = null, lastShade = 0, lastPhase = 0, won = null, rideT = 0, watchT = 0, hush = 0;
    const chainN = () => chain;
    function refresh() {
      if (G.S !== seenS) { caps = []; note = null; fly.on = false; won = null; rideT = 0; lastShade = 0; }
      seenRoom = G.room; seenS = G.S; wasEcho = !!G.echo; bubble = null; chain = 0; lastHook = null; lastPhase = G.phase; here = []; marks = []; if (!G.room) return;
      if (G.echo) return;   // 기억 속의 싸움에는 아무도 없음
      for (const id of IDS) { const q = spotOf(id), p = q && q.room === G.room.id && settle(q); if (p) here.push({ id, x: p.x * T + 12, y: (p.y + 1) * T, face: -1, said: false, bow: 0, hot: 0 }); }
      for (const m of ALL) if (m.room === G.room.id) { const p = settle(m); if (p) marks.push({ m, x: p.x * T + 12, y: (p.y + 1) * T, t: 0 }); }
      const s = st(), line = STAGE[G.room.id]; if (line && !s.stage[G.room.id]) { s.stage[G.room.id] = 1; say(line, '#ece4cc', 6.5, 1.2); }
    }
    function say(text, col = '#ece4cc', dur = 3.6, delay = 0) { caps.push({ text: tr(text), col, t: -delay, dur }); }
    const fighting = () => G.bosses().some(b => b && b.state !== 'sleep') || !!(G.fight && G.fight.on);
    // 작은 알림: 화면 위 가운데에 한 줄 반. 사람과 구슬을 가리지 않게, 떠 있는 동안 '말 걸기'도 숨김
    let note = null;
    function tellTop(title, sub, icon = null, dur = 3) { G.dropBanner(); note = { title: tr(title), sub, icon, t: 0, dur }; }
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
        if (n.then === 'shop' || D.who === 'post' && G.shop && s.seen['post:shop']) return G.shop();   // 소포 이야기를 들은 뒤로는 인사가 끝날 때마다 좌판이 열림
      }
      if (D.end) D.end();
    }
    function accept(id) { st().q[id] = 1; G.snd('item'); tellTop(QUESTS[id].name, tr(UI.took)); }
    function finish(id) { const s = st(); if (s.q[id] === 2) return; s.q[id] = 2; G.S.shards += QUESTS[id].gem; G.snd('quest'); const o = QUESTS[id]; tellTop(o.name, tr(o.keep || `포자 결정 ${o.gem}개를 받았다`), id, 4.4); G.save(); }
    // 창을 닫을 때: 넘기느라 누르고 있던 공격·점프가 그대로 이어지지 않게
    function cut() { for (const a of ['attack', 'jump', 'dash', 'up', 'heal', 'skill', 'shade']) { G.held[a] = false; G.pressed[a] = false; } Object.assign(P, { atkBuf: 0, jumpBuf: 0, dashBuf: 0, skillBuf: 0, shadeBuf: 0 }); }
    function back() { cut(); G.mode = 'play'; hush = 0.25; }

    // ── 그림자극 (도입 · 기억 · 뒷이야기) ──
    let scene = null;
    function openScene(o) { scene = Object.assign({ t: 0, i: 0, side: 0, flipT: 9, ret: 'play' }, o); G.mode = 'scene'; P.vx = 0; cut(); }
    function openMem(m, ret = 'play') {
      const s = bag(m), first = !s[m.id]; if (ret === 'play') { s[m.id] ||= 1; G.save(); }
      G.snd('memory'); openScene({ kind: 'mem', m, first, ret });
    }
    function flipMem() {
      if (!G.S.shade) { G.snd('deny'); return; }
      scene.side ^= 1; scene.flipT = 0; scene.t = Math.min(scene.t, 0.8); G.snd('release', 0, 0.5); G.snd('star');
      if (scene.side) { bag(scene.m)[scene.m.id] = 3; G.save(); }
    }
    const CARD = o => o.kind === 'intro' ? 3.5 : 4.6;
    function nextCard() { if (++scene.i >= scene.cards.length) closeScene(); else scene.t = 0; }
    function closeScene() {
      const o = scene; scene = null; cut();
      if (o.ret === 'journal') { G.mode = 'journal'; return; }
      if (o.kind === 'epi') { if (o.cards.some(c => c.dawn === 3)) { st().dawn = 1; G.save(); } if (o.ret === 'ending') { G.mode = 'ending'; G.endT = G.END_EPI; return; } }
      back();
      if (o.kind === 'mem' && o.first) { const far = TRACE.has(o.m.id); tellTop(o.m.title, `${tr(far ? UI.trace : UI.mem)} ${n1(bag(o.m))} / ${(far ? TRACES : MEMS).length}`, 'orb', 2.6); G.snd('ready'); }
      if (o.kind === 'intro') { G.snd('wake'); G.banner(tr(G.room.name), '', 2.6); }
    }
    function startEpilogue() {
      const k = facts(), cards = IDS.filter(id => k.s.met[id]).map(id => ({ who: id, yes: !!EPILOGUE[id].if(k), text: EPILOGUE[id].if(k) ? EPILOGUE[id].yes : EPILOGUE[id].no }));
      if (k.mem >= MEMS.length) cards.push(...DAWN.map((v, i) => ({ dawn: i, text: v }))); else if (k.mem + k.trace >= HALF) cards.push({ dawn: 0, text: DAWN[0] }, ...DUSK.map((v, i) => ({ far: i, text: v }))); else if (cards.length || k.mem) cards.push({ text: NOTYET, seat: 1 });
      if (cards.length) openScene({ kind: 'epi', cards, ret: 'ending' });
    }

    // 결말을 넘길 때: 누르면 다음 장, Shift를 꾹 누르고 있으면 끝까지 (도입과 기록장에서 다시 볼 때는 한 번에)
    let hold = 0; const slow = o => o.kind === 'epi' && o.ret !== 'journal', HOLD = 0.7;
    function skipAll() { if (scene && scene.cards) { scene.i = scene.cards.length; closeScene(); } }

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
      if (G.mode === 'scene' && scene) { scene.t += dt; scene.flipT += dt; if (scene.cards && slow(scene)) { hold = G.held.dash ? hold + dt : 0; if (hold > HOLD) { hold = 0; skipAll(); return; } } if (scene.cards && scene.t > CARD(scene)) nextCard(); return; }
      if (G.mode === 'ending') { if (G.endInfo && !G.endInfo.story && G.endT >= G.END_EPI - 0.12) { G.endInfo.story = true; startEpilogue(); } return; }
      if (G.mode !== 'play') return;

      hush = Math.max(0, hush - dt); if (note && !G.bannerUp && (note.t += dt) > note.dur) note = null; for (const m of marks) m.t += dt;
      if (caps.length) { const c = caps[0]; c.t += dt; if (c.t > c.dur) caps.shift(); }
      if (bubble && (bubble.t -= dt) <= 0) bubble = null;
      const S = G.S, s = st();
      // 보스의 한마디
      const b = G.coming(), d = G.dying();
      if (b && b.come && !b.come.said) { b.come.said = true; const B = BOSS[b.come.kind]; if (B) { caps = []; if (G.echo) say(tr(B.again), B.col, 3.4, 0.2); else if (b.come.full) say(tr(G.bossLine && G.bossLine(b.come.kind) || B.come), B.col, 3.7, 0.15); } }
      if (d && !d.saidDie && G.dieQ(d) > 0.3) { d.saidDie = true; const B = BOSS[d.dieKind]; if (G.echo) won = d.dieKind; else if (B) { caps = []; say(tr(B.die), B.col, 4); } }
      // 편지: 기억 속에서 이긴 뒤, 잠든 곁에
      if (won && !d && !G.echo && !G.bosses().some(Boolean) && P.onGround) { const w = won; won = null; if (LETTERS[w] && s.q.letters === 1 && !s.let[w]) { s.let[w] = 1; G.save(); openTalk({ who: null, lines: letterLines(w), end: () => tellTop(UI.deliver, `${tr(QUESTS.letters.name)}  ${n1(s.let)} / 3`) }); return; } }
      if (P.dead) { chain = 0; won = null; return; }
      // 별 고리 이어 울리기
      if (P.hook && P.hook !== lastHook) { chain++; if (s.q.rings === 1 && !s.rings3) { G.snd('ready'); if (chain >= 3) { s.rings3 = 1; G.save(); } } } lastHook = P.hook;
      if (P.onGround && !P.hook) chain = 0;
      // 모로의 해시계
      const flip = P.shadeT > lastShade || G.phase !== lastPhase; lastShade = P.shadeT; lastPhase = G.phase;
      if (flip && s.q.dial === 1 && !s.dial) { const m = here.find(h => h.id === 'moro'); if (m && Math.abs(HERO() - m.x) < 110) { s.dial = 1; m.wait = 0.7; } }
      for (const h of here) if (h.wait && (h.wait -= dt) <= 0) { h.wait = 0; if (P.onGround) { start(h.id); return; } h.wait = 0.1; }
      // 갇힌 말 조각: 메아리 뿌리굴의 서로 다른 방에서 울림버섯을 울림
      if (s.q.echo === 1 && G.room.theme === 'echo' && n1(s.shout) < 3 && !s.shout[G.room.id] && G.hums.some(b => b.sw > 0.9)) { say(SHOUT[n1(s.shout)], '#c8f6ee', 2.8, 0.35); s.shout[G.room.id] = 1; G.snd('hum', null, 0.5); G.save(); }
      // 뚜껑의 밑면: 풀무 바람에 실려 높이 오른 불씨
      if (s.q.spark === 1 && !s.spark) for (const e of G.embers) if ((G.room.wind || []).some(z => z.bel && z.fy && z.live() && e.x / T >= z.x0 - 0.5 && e.x / T < z.x1 + 1 && e.y / T < z.y1 - 4)) { s.spark = 1; G.snd('flame', e.x); const m = here.find(h => h.id === 'lid'); if (m && P.onGround && Math.abs(HERO() - m.x) < 380) m.wait = 0.9; else tellTop(QUESTS.spark.name, tr(UI.enough)); G.save(); break; }
      // 멈춘 것 밟기: 겹달 골짜기의 그림자 속에서
      if (s.q.still === 1 && G.room.still && G.phase === 1 && P.onGround) {
        const r = G.WB.B.ride, k = r && r.star != null ? 'star' : r && r.key && r.key.to ? 'lift' : !r && (G.grid[Math.floor((P.y + P.h + 2) / T)] || [])[Math.floor(HERO() / T)] === 'I' ? 'ice' : null;
        if (k && !s.still[k]) { s.still[k] = 1; say(STILL[k], '#dfe6ff', 2.8); G.snd('ready'); G.snd('ice', HERO(), 0.5); G.save(); }
      }
      if (s.q.echo === 2 || s.q.wind === 2) keepsakes(dt); if (s.q.glow === 2) follow(dt);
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
      const k = facts(), s = k.s, ready = { gems: k.gems >= 3, geode: k.geode, letters: k.letters >= 3, rings: k.rings >= 3, under: k.under >= 6, echo: k.shout >= 3, still: k.still >= 3, glow4: k.mem >= 4, glow8: k.mem >= 8, glow12: k.mem >= 12 };
      for (const id in ready) { const q = id.replace(/\d+/, ''); if (ready[id] && s.q[q] === 1 && !s.told[id]) { s.told[id] = 1; const node = nextNode(QUESTS[q].who, k); if (id.startsWith('glow') && !/^m\d/.test(node ? node.id : '')) continue; tellTop(QUESTS[q].name, tr(UI.enough)); G.snd('ready'); return; } }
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
        if (slow(scene) ? (use('dash'), use('pause')) && false : use('dash', 'pause')) skipAll(); else if (use(...ANY)) { if (scene.t > 0.25) nextCard(); } return true;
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
    const jrCount = () => jr.tab === 3 ? G.relics.n : jr.tab === 0 ? IDS.length : jr.tab === 1 ? Math.max(1, Object.keys(QUESTS).filter(q => st().q[q]).length) : ALL.length + (st().dawn ? 1 : 0);
    function setTab(i) { jr.tab = (i + 4) % 4; G.snd('tick'); }
    function jrOpen() { if (jr.tab !== 2) return; const i = jr.sel[2], m = ALL[i]; if (!m) { openScene({ kind: 'epi', ret: 'journal', cards: DAWN.map((v, j) => ({ dawn: j, text: v })) }); return; } if (bag(m)[m.id]) openMem(m, 'journal'); else G.snd('deny'); }
    function journalKeys() {
      if (use('pause', 'journal', 'dash', 'map')) return closeJournal();
      if (use('shade')) return setTab(jr.tab - 1); if (use('skill')) return setTab(jr.tab + 1);   // 패드 LB·RB, 키보드 Q·E
      const n = jrCount(), c = jr.tab === 3 ? G.relics.cols : jr.tab === 2 ? 6 : 1; let i = jr.sel[jr.tab];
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
      // 쉿: 몸보다 귀가 큰 박쥐. 날개를 망토처럼 여미고 도토리 병을 안음
      hush(t, o) {
        const c = G.ctx, br = sw(t, 1.7) * 0.5, tw = Math.max(0, sw(t, 0.7, 2) - 0.86) * 1.6, tk = o.talk || 0;
        for (const s of [-1, 1]) limb([[s * 3.4, -5], [s * 4, 0]], 1.9, '#4a3a5a');
        for (const [s, a] of [[-1, -0.46], [1, 0.36]]) {
          c.save(); c.translate(1 + s * 5.4, -22 + br); c.rotate(a + tw * s + sw(t, 1.3, s) * 0.04);
          mass(poly([[-5, 3], [-10, -12, -2, -26], [8, -15, 5, 3]]), '#6d5a86', -9, -26, 17, 29, { lw: 1.6, s: 2.2 }); mass(poly([[-2.6, 1], [-5.6, -11, -1.4, -20], [4, -12, 2.8, 1]]), '#e39ab4', -5, -20, 9, 21, { lw: 0.9, s: 1.2 }); strokes('rgba(120,40,70,0.4)', 0.8, () => { c.moveTo(-0.6, -2); c.quadraticCurveTo(-2.4, -9, -1, -15); }); c.restore();
        }
        mass(poly([[-9.6, -1], [-13, -12, -6, -18 + br], [0, -21 + br, 6, -18 + br], [13, -12, 9.6, -1], [6, -3, 4, 0.6], [0, -2.4, -4, 0.6], [-6, -3, -9.6, -1]]), '#57466c', -12, -20, 25, 21, { lw: 1.6, s: 2.6 });
        strokes('rgba(24,12,40,0.4)', 0.9, () => { c.moveTo(-1, -16 + br); c.quadraticCurveTo(-3, -8, -4, 0); c.moveTo(3, -16 + br); c.quadraticCurveTo(5, -8, 4, 0); });
        mass(poly([[-9, -15 + br], [-5, -11 + br, 0, -13 + br], [5, -10.6 + br, 9, -15 + br], [6, -19 + br, 0, -19 + br], [-7, -19 + br, -9, -15 + br]]), '#cbb9de', -9, -19, 18, 8, { lw: 1.1, s: 1.2 });
        mass(ell(1, -21 + br, 9.6, 8), '#8370a0', -8, -29, 19, 16, { lw: 1.5, s: 2 });
        eyes([[-1.8, -21.6 + br], [5.4, -21.6 + br]], shut(t, 7), 1.9, '#241733', true); dots('#f2a0b4', [[2.2, -18 + br, 1.3, 0.8]]); mouth(2.4, -15.6 + br, 1.2 + tk * 0.4, tk * 0.6);
        mass(ell(9.6, -6, 4.8, 5.4), 'rgba(188,240,232,0.82)', 5, -11, 10, 11, { lw: 1.2, s: 1.3 }); dots(`rgba(255,250,210,${0.6 + 0.35 * sw(t, 5)})`, [[9.6 + sw(t, 3.1) * 2, -6 + sw(t, 4.3) * 2, 1.5]]); mass(poly([[4.6, -10.4], [9.6, -15, 14.6, -10.4], [9.6, -8.8, 4.6, -10.4]]), '#8f5f3a', 4, -15, 11, 6, { lw: 1.1, s: 0.9 });
        limb([[6, -13 + br], [5.6, -8], [6.6, -4.6]], 1.8, '#6d5a86'); if (tk < 0.05) limb([[-6, -12 + br], [-3, -12.4 + br], [1.8, -15 + br]], 1.7, '#6d5a86');   // 입에 댄 손가락
      },
      // 뚜껑: 제가 뚜껑인 줄 아는 잔받침. 테두리를 모자챙처럼 들썩임
      lid(t, o) {
        const c = G.ctx, tk = o.talk || 0, up = -Math.abs(sw(t, 2.6)) * 1.4 - tk * 2.4;
        for (const s of [-1, 1]) { limb([[s * 5, -9 + up], [s * 6.4, -4.6], [s * 6 + 0.6, -0.6]], 2.2, '#a8623c'); dots(INK, [[s * 6 + 2, -0.3, 2.6, 0.5]]); }
        c.save(); c.translate(0, -12 + up); c.rotate(sw(t, 1.3) * 0.05 + tk * sw(t, 22) * 0.05);
        mass(ell(0, 1.4, 16, 5), '#7c4630', -16, -4, 32, 10, { lw: 1.5, s: 1.4 });
        mass(poly([[-17.4, 0], [-17, -5, -12, -8], [-7, -13.4, 0, -13.6], [7, -13.4, 12, -8], [17, -5, 17.4, 0], [10, 4.6, 0, 4.8], [-10, 4.6, -17.4, 0]]), '#dd905c', -17, -14, 35, 19, { lw: 1.7, s: 3 });
        mass(poly([[-12, -8], [-7, -13.4, 0, -13.6], [7, -13.4, 12, -8], [10, -5.4, 8, -7.4], [6, -3.6, 3.4, -7], [0, -8, -3, -6.6], [-5, -2.4, -7, -6.6], [-10, -6, -12, -8]]), '#6fb3a6', -12, -14, 24, 11, { lw: 1.1, s: 1.8 });   // 흘러내린 유약
        if (o.cup) { mass(poly([[-6.4, -24], [6.4, -24], [5.4, -14.4, 0, -14], [-5.4, -14.4, -6.4, -24]]), '#8fc0b0', -6, -24, 13, 10, { lw: 1.3, s: 1.6 }); mass(ell(0, -24, 6.4, 1.9), '#c07a3e', -6, -26, 13, 4, { lw: 1, s: 0.5 }); for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3) % 1; dots(`rgba(255,250,240,${0.4 * (1 - u)})`, [[sw(t, 2, i) * 3, -27 - u * 14, 1.6 + u * 2.6]]); } }
        else { mass(poly([[-2.6, -13], [-3, -15.6], [3, -15.6], [2.6, -13]]), '#4f8a80', -3, -16, 6, 3, { lw: 1.1, s: 0.6 }); mass(ell(0, -17.6, 4.4, 3.2), '#6fb3a6', -4, -21, 9, 7, { lw: 1.3, s: 1.1 }); }
        eyes([[1, -1.6], [8.4, -1.8]], shut(t, 8), 1.9, '#2a1712', true); strokes('#8a4a2c', 1.5, () => { c.moveTo(-1.6, -6.2 - tk); c.lineTo(2.6, -5.4 - tk); c.moveTo(11.4, -6 - tk); c.lineTo(7.4, -5.6 - tk); }); mouth(5.4, 2.2, 2, tk);
        strokes('rgba(90,40,24,0.65)', 0.9, () => { c.moveTo(-15, -1); c.lineTo(-11, -0.4); c.lineTo(-12, 2); c.lineTo(-8.6, 3); }); c.restore();   // 앉아 보다 생긴 금
        limb([[-15, -10 + up], [-20, -8 + up - tk * 5], [-21 - tk, -12 + up - tk * 8]], 1.9, '#a8623c'); limb([[15, -10 + up], [19, -7 + up], [21, -9 + up - tk * 3]], 1.9, '#a8623c');
      },
    };
    const lampOf = k => k.q('glow') === 2 ? 1 : k.mem / MEMS.length;
    const stateOf = (id, k, h) => ({ hot: id === 'simmer' ? (h ? h.hot : k.tea ? 1 : 0) : 0, lamp: lampOf(k), sun: k.dial || k.ch !== 1 && k.ch !== 3, cup: k.ch === 4 && k.q('spark') === 2 });
    const FACE = { blink: [2.4, 0, 4], post: [2, -10, 0], moro: [2.2, -6, 2], glove: [2.4, -4, 0], bell: [2.7, 0, 0], simmer: [2.1, 0, 0], hush: [2.3, -2, 6], lid: [2.7, 0, 2] };   // 초상: 크기, 옮김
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
      echo: t => { mass(ell(0, 1.4, 6, 6.6), 'rgba(188,240,232,0.85)', -6, -5, 12, 13, { lw: 1.2, s: 1.4 }); strokes('#2f8f84', 1.1, () => { for (const r of [1.6, 3.6]) { G.ctx.moveTo(-1 + r, 2); G.ctx.arc(-1, 2, r, 0, 5); } }); mass(poly([[-6, -4], [0, -10, 6, -4], [0, -2, -6, -4]]), '#8f5f3a', -6, -9, 12, 7, { lw: 1.2, s: 0.9 }); },
      spark: () => { mass(ell(0, 4, 9.4, 3), '#dd905c', -9, 1, 19, 6, { lw: 1.2, s: 1 }); mass(poly([[-5.4, -5], [5.4, -5], [4.4, 3, 0, 3.4], [-4.4, 3, -5.4, -5]]), '#6fb3a6', -5, -5, 11, 9, { lw: 1.2, s: 1.3 }); mass(ell(0, -5, 5.4, 1.6), '#c07a3e', -5, -7, 11, 3, { lw: 1, s: 0.5 }); },
      still: () => { for (const [x, y, a] of [[-4, 4, -0.3], [4, -3, 0.2]]) { G.ctx.save(); G.ctx.translate(x, y); G.ctx.rotate(a); mass(poly([[-2.4, 3], [-3.4, -3, 0, -5], [3.4, -3, 2.4, 3], [0, 5, -2.4, 3]]), '#cfd6ff', -3, -5, 7, 9, { lw: 1.1, s: 0.9 }); G.ctx.restore(); } dots('#fff', [[-7, -5, 1], [7, 5, 1]]); },
      cup: () => CHARM.tea(1),
      lantern: () => { halo(19, '#ffb45a', 0.55); mass(poly([[-5, -6], [0, -8.4, 5, -6], [7, 1, 4, 6], [0, 7.4, -4, 6], [-7, 1, -5, -6]]), '#ffc872', -6, -8, 12, 15, { lw: 1.1, s: 1.8 }); strokes('rgba(160,70,20,0.6)', 0.8, () => { for (const d of [-2.4, 2.4]) { G.ctx.moveTo(d * 0.7, -7); G.ctx.quadraticCurveTo(d * 1.7, 0, d * 0.7, 6.6); } }); dots('#fffbe0', [[0, 2.6, 2]]); },
    };
    // 반은 밝고 반은 어두운 동그라미. 천천히 돌며 밝은 쪽과 그늘 쪽이 자리를 바꿈
    function orb(x, y, r, t, on, far = false) {
      const c = G.ctx; c.save(); c.translate(x, y); c.rotate(-0.5 + t * 0.55); ell(0, 0, r, r)(); c.fillStyle = far ? '#5a2c4e' : '#26305c'; c.fill();
      c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); c.quadraticCurveTo(-r * 0.7, 0, 0, r); c.closePath(); c.fillStyle = far ? (on ? '#d8fff2' : '#9ff0d8') : on ? '#fff0be' : '#ffe08a'; c.fill();
      strokes(INK, Math.max(1, r * 0.16), () => c.arc(0, 0, r, 0, 7)); dots('rgba(255,255,255,0.7)', [[-r * 0.36, -r * 0.42, r * 0.17]]); c.restore();
    }
    function drawMark(q, t) {
      const far = TRACE.has(q.m.id), v = bag(q.m)[q.m.id], c = G.ctx, y = q.y - 34 + sw(t, 1.6, q.x) * 3;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; if (Math.sin(a) < 0.2) toadstool(q.x + Math.cos(a) * 17, q.y + 1 + Math.sin(a) * 2, 4 + i % 3, 2.8, v ? '#8a86a8' : i % 2 ? (far ? '#9ff0d8' : '#ffe08a') : far ? '#e08aa8' : '#7f8ad8', '#f2ecff', 0.4); }
      c.save(); c.translate(q.x, y); halo(v ? 24 : 40 + 5 * sw(t, 2.4), i2(v), v ? 0.35 : 0.65); c.restore(); if (!v) for (let i = 0; i < 6; i++) { const u = (t * 0.3 + i / 6) % 1; dots(hexA(i % 2 ? '#ffe9a8' : '#aab4ff', 0.8 * Math.sin(u * Math.PI)), [[q.x + sw(t, 0.9, i * 2.1) * 16, q.y - 4 - u * 46, 1.4]]); }
      orb(q.x, y, v ? 8 : 10.5, v ? (v === 3 ? 0.9 : 0) : t, v, far);
      if (far) for (let i = 0; i < 4; i++) dots(hexA('#c8f6ee', 0.5 - i * 0.1), [[q.x - 12 - i * 11, q.y - 1 + (i % 2) * 1.6, 3, 0.45]]);   // 흔적에는 발자국이 이어짐
    }
    const i2 = v => v ? '#c9c4f0' : '#fff0b8';
    // 새 이야기가 있으면 금빛, 없으면 흐린 말풍선 표시
    function sign(x, y, on, t) { const c = G.ctx; y += sw(t, 3) * 1.6; c.save(); c.translate(x, y); if (on) halo(20, '#ffd86a', 0.5); mass(poly([[-9, -6], [0, -9, 9, -6], [11, 0, 8, 4], [2, 6, 0, 5.4], [-1, 10], [-4, 5], [-11, 3, -9, -6]]), on ? '#ffe08a' : 'rgba(210,205,190,0.8)', -10, -8, 20, 16, { lw: 1.4, s: 1.4 }); dots('#3a2416', [[-4.4, -1, 1.4], [0, -1, 1.4], [4.4, -1, 1.4]]); c.restore(); }
    function drawWorld(t) {
      if (!G.room) return; if (!G.echo) drawKeeps(t); drawAura(t); if (!here.length && !marks.length && !st().ride && G.room.id !== GARLAND.room) return;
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
    // ═════════════ 부탁이 남긴 것들: 모자 곁의 불빛 · 달빛 그림자 · 해시계 · 작은 울림버섯 · 바람 방울 · 찻잔 · 불씨 등 ═════════════
    const kept = q => ((G.S.story || {}).q || {})[q] === 2, fly = { x: 0, y: 0, on: false };
    let chimeY = 0, chimeT = 0, echoT = 0;
    const roof = () => { if (chimeY) return chimeY; const W = WINDMILL, r = ROOMS[W.room]; for (let y = W.y0; y <= W.y1; y++) for (let x = W.x0; x <= W.x1; x++) if (stands(r, x, y)) return chimeY = { x: x * T + 30, y: (y + 1) * T }; return chimeY = { x: W.x0 * T, y: W.y1 * T }; };
    function keepsakes(dt) {
      chimeT = Math.max(0, chimeT - dt); echoT = Math.max(0, echoT - dt); const hit = P.atkT > 0, at = (x, y, w) => Math.abs(HERO() - x) < w && Math.abs(P.y + P.h - y) < 50;
      if (kept('wind') && G.room.id === KEEP.wind.room && !chimeT) { const q = roof(); if (at(q.x, q.y, 40)) { chimeT = 5; G.snd('ready', q.x); G.snd('shard', q.x); } }
      if (kept('echo') && G.room.id === KEEP.echo.room && !echoT && hit) { const x = KEEP.echo.x * T + 12, y = (KEEP.echo.y + 1) * T; if (at(x, y, 56)) { echoT = 2.6; G.snd('hum', x); G.burst(x, y - 14, 12, '#c8f6ee', 160, 0.6, 3, 0); bubble = { npc: { x, y }, text: tr(SHOUT[0]) + ' ' + tr(SHOUT[2]), t: 2.2 }; } }
    }
    function follow(dt) {   // 모자 곁의 불빛: 조금 늦게 따라옴
      const x = HERO() - P.face * 19, y = P.y - 9; if (!fly.on || Math.hypot(fly.x - x, fly.y - y) > 260) Object.assign(fly, { x, y, on: true }); fly.x += (x - fly.x) * Math.min(1, dt * 4.5); fly.y += (y - fly.y) * Math.min(1, dt * 5.5);
    }
    function drawKeeps(t) {
      const c = G.ctx, r = G.room; if (kept('tea')) for (const e of r.ents) if (e.type === 'R') { const x = e.x * T - 6, y = (e.y + 1) * T - 15; if (off(x)) continue; c.drawImage(charmPic('cup'), x - 14, y - 16, 28, 28); for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; dots(`rgba(255,250,240,${0.34 * Math.sin(u * Math.PI)})`, [[x + sw(t, 1.8, i) * 2.4, y - 8 - u * 20, 1.4 + u * 2.4]]); } }
      if (r.id === KEEP.dial.room && kept('dial')) { const x = KEEP.dial.x * T + 12, y = (KEEP.dial.y + 1) * T, a = G.S.time * 0.012 - 0.4; litSprite(x, y - 14, 40, 6, () => { c1(x, y); mass(poly([[-8, 0], [-6, -9], [6, -9], [8, 0]]), '#9a92a6', -8, -9, 16, 9, { lw: 1.4, s: 1.6 }); mass(ell(0, -10.6, 12.4, 4), '#c9c2d4', -12, -14.6, 25, 8, { lw: 1.5, s: 1.2 }); strokes('rgba(40,26,66,0.7)', 2, () => { G.ctx.moveTo(0, -10.6); G.ctx.lineTo(Math.cos(a) * 9.6, -10.6 + Math.sin(a) * 3); }); mass(poly([[-2, -10.4], [2, -10.4], [3, -21]]), '#ffd06a', -2, -21, 5, 11, { lw: 1.2, s: 0.9 }); }, 'rgba(255,240,205,0.4)'); }
      if (r.id === KEEP.echo.room && kept('echo')) { const x = KEEP.echo.x * T + 12, y = (KEEP.echo.y + 1) * T, k = echoT > 2 ? (echoT - 2) / 0.6 : 0; c.save(); c.translate(x, y - 12); halo(34 + k * 30, '#9ff0e2', 0.4 + k * 0.4); c.restore(); for (const [d, h, w] of [[-11, 7, 5], [0, 14, 10], [11, 8, 6]]) toadstool(x + d, y, w, h * 0.6, d ? '#5fb8aa' : '#8fe8d8', '#e8fff8', d * 0.12 + sw(t, 1.4, d) * 0.8 + k * sw(t, 40) * 2); if (k > 0) for (const q of [1, 0.5]) { c.save(); c.globalAlpha = k * q; strokes('#c8f6ee', 1.6, () => c.arc(x, y - 12, 16 + (1 - k) * 60 * q, 0, 7)); c.restore(); } }
      if (r.id === KEEP.wind.room && kept('wind')) { const q = roof(), s = sw(t, 2.2) * 0.16 + (chimeT > 4 ? sw(t, 14) * 0.4 : 0); litSprite(q.x, q.y - 22, 60, 6, () => { c1(q.x, q.y); limb([[0, 0], [1, -30], [10, -38], [18, -36]], 2.4, '#8a5a3a'); const g = G.ctx; g.translate(17, -36); g.rotate(s); strokes(INK, 1.2, () => { g.moveTo(0, 0); g.lineTo(0, 7); }); mass(poly([[-5, 16], [-5, 7, 0, 7], [5, 7, 5, 16], [0, 18, -5, 16]]), '#ffc94e', -5, 7, 10, 10, { lw: 1.3, s: 1.4 }); strokes('#fff0d2', 1, () => { g.moveTo(0, 17); g.lineTo(0, 23); }); mass(poly([[-3, 22], [3, 22], [2.4, 31], [-2.4, 31]]), '#ff9a80', -3, 22, 6, 9, { lw: 1, s: 0.8 }); }, 'rgba(255,240,205,0.4)'); }
      if (kept('spark') && /^kiln/.test(r.theme)) for (let i = 0; i < 9; i++) {   // 하늘로 오르는 불씨 등
        const w = r.w * T, h = r.h * T, z = 0.7 + rnd(i + 4) * 0.5, u = (rnd(i + 20) + t * 0.008 * z) % 1, x = ((rnd(i + 60) * w + sw(t, 0.4, i) * 26) % w), y = h - 90 - u * (h - 150); if (off(x) || y < G.cam.y - 40 || y > G.cam.y + 580) continue; c.save(); c.globalAlpha = 0.85 * Math.min(1, Math.sin(u * Math.PI) * 3); c.drawImage(charmPic('lantern'), x - 26 * z, y - 26 * z, 52 * z, 52 * z); c.restore();
      }
    }
    const c1 = (x, y) => { G.ctx.translate(x, y); G.flip(1); };
    // 주인공보다 뒤에 깔리는 겉모습
    function drawAura(t) {
      if (P.dead) return; const c = G.ctx;
      if (kept('still') && P.onGround) {   // 달빛 그림자: 갓 쓴 모습이 바닥에 비스듬히 하나 더
        c.save(); c.translate(HERO(), P.y + P.h); c.transform(1, 0, P.face * 1.5, 0.36, 0, 0); c.globalAlpha = 0.3 + 0.08 * sw(t, 1.7); c.fillStyle = '#c4ccff'; poly([[-5, 0], [-6, -12], [-13, -14], [-14, -29, 0, -31], [14, -29, 13, -14], [6, -12], [5, 0]])(); c.fill(); c.restore();
      }
      if (kept('glow') && fly.on) { const x = fly.x + sw(t, 2.3) * 4, y = fly.y + sw(t, 3.1, 1) * 4, a = 0.6 + 0.4 * sw(t, 3.3); c.save(); c.translate(x, y); halo(17, '#ffe98a', 0.34 + 0.3 * a); c.rotate(sw(t, 2) * 0.3); for (const s of [-1, 1]) dots('rgba(226,244,255,0.6)', [[s * 2.6, -2.2 + sw(t, 38, s) * 0.8, 2.2, 0.6]]); dots(INK, [[0, 0, 2.9]]); dots('#8a5a44', [[0, -0.8, 1.9]]); dots(a > 0.45 ? '#fff0a0' : '#c8b060', [[0, 1.3, 1.8]]); c.restore(); }
    }
    function keepLights(out) {
      if (kept('glow') && fly.on && !P.dead) out.push({ x: fly.x, y: fly.y, r: 74, i: 0.5, c: '#ffe98a' }); if (!G.room) return;
      if (kept('dial') && G.room.id === KEEP.dial.room) out.push({ x: KEEP.dial.x * T + 12, y: KEEP.dial.y * T, r: 70, i: 0.5, c: '#fff0d0' }); if (kept('echo') && G.room.id === KEEP.echo.room) out.push({ x: KEEP.echo.x * T + 12, y: KEEP.echo.y * T + 8, r: 90 + echoT * 20, i: 0.6, c: '#9ff0e2' });
      if (kept('wind') && G.room.id === KEEP.wind.room) { const q = roof(); out.push({ x: q.x + 14, y: q.y - 24, r: 80, i: 0.6, c: '#ffe9b8' }); }
    }
    // 작은 알림 그림: 위쪽 가운데, 틀 없이 어두운 바탕에 글 두 줄
    function drawNote() {
      const n = note; if (!n || G.bannerUp) return; const c = G.ctx, k = G.TOUCH ? 1.15 : 1, a = cl(n.t / 0.25) * cl((n.dur - n.t) / 0.4), z = 16 * k * Math.min(1.25, G.textScale()); c.save(); c.globalAlpha = a; c.font = `${24 * k}px ${G.DISPLAY}`; const w1 = Math.min(420, c.measureText(n.title).width); c.font = `${z}px ${G.FONT}`; const w2 = Math.min(420, c.measureText(n.sub).width), ic = n.icon ? 46 : 0, w = Math.max(w1, w2) + ic, h = 62 * k, x = W0 / 2 - w / 2, y = (G.TOUCH ? 64 : 54) - 8 * (1 - ez(n.t / 0.25));   // 위에 늘어진 체력 줄 아래
      window.UIK.pool(x - 40, y - 4, w + 80, h + 8, 0.94);
      if (n.icon === 'orb') orb(x + 18, y + h / 2, 12, n.t, 1); else if (n.icon) c.drawImage(charmPic(n.icon), x - 6, y + h / 2 - 23, 46, 46);
      c.textAlign = 'left'; c.font = `${24 * k}px ${G.DISPLAY}`; c.fillStyle = '#fff6df'; c.fillText(n.title, x + ic, y + 27 * k, 420); c.font = `${z}px ${G.FONT}`; c.fillStyle = BONE; c.fillText(n.sub, x + ic, y + 51 * k, 420); c.restore();
    }
    const charms = {};   // 줄에 걸린 정표는 한 번만 그려 둠
    function charmPic(id) { if (charms[id]) return charms[id]; const q = document.createElement('canvas'); q.width = q.height = 120; G.on(q.getContext('2d'), () => { G.ctx.translate(60, 60); G.ctx.scale(3, 3); CHARM[id](0.6); }); return charms[id] = q; }
    const off = x => x < G.cam.x - 80 || x > G.cam.x + 1040;
    // 끝낸 부탁의 정표를 매단 균사 줄
    function drawGarland(t, k) {
      const ids = Object.keys(QUESTS).filter(q => k.q(q) === 2); if (!ids.length) return; const q = settle(GARLAND), c = G.ctx; if (!q) return;
      const x0 = q.x * T - 40, x1 = q.x * T + 170 + Math.max(0, ids.length - 8) * 20, y0 = (q.y + 1) * T - 92, Y = u => y0 + Math.sin(u * Math.PI) * 18 + sw(t, 1.1, u * 4) * 1.2;
      for (const [w, col] of [[3, INK], [1.4, '#e8dcb4']]) strokes(col, w, () => { for (let u = 0; u <= 1.001; u += 0.1) u ? c.lineTo(x0 + (x1 - x0) * u, Y(u)) : c.moveTo(x0, Y(0)); });
      ids.forEach((id, i) => { const u = (i + 1) / (ids.length + 1), x = x0 + (x1 - x0) * u, y = Y(u); c.save(); c.translate(x, y); c.rotate(sw(t, 1.3, i) * 0.09); strokes('#e8dcb4', 1, () => { c.moveTo(0, 0); c.lineTo(0, 8); }); c.translate(0, 17); c.drawImage(charmPic(id), -20, -20, 40, 40); c.restore(); });
    }
    function lights(out) {
      for (const h of here) out.push({ x: h.x, y: h.y - 22, r: h.id === 'blink' ? 130 : 100 + (h.hot > 0 ? 40 : 0), i: 0.75, c: h.id === 'blink' ? '#ffe98a' : h.hot > 0.3 ? '#ffb35a' : '#fff0d0' });
      const s = st(); for (const m of marks) { const v = bag(m.m)[m.m.id]; out.push({ x: m.x, y: m.y - 34, r: v ? 80 : 135, i: v ? 0.5 : 0.85, c: TRACE.has(m.m.id) ? '#c8f6e8' : '#fff0c0' }); } keepLights(out);
      if (G.room && G.room.id === GARLAND.room && Object.values(s.q).includes(2)) out.push({ x: GARLAND.x * T + 60, y: GARLAND.y * T - 40, r: 130, i: 0.6, c: '#ffe9b8' });
    }

    // ═════════════ 그림자극: 종이 막 뒤의 인형들. 밝은 쪽은 등불을 켠 막(먹색 인형), 그늘 쪽은 달빛 막(흰 인형) ═════════════
    const SW = 820, SH = 356, SX = 70, SY = 34, GY = 300, PAPER = [
      { a: '#fff0c4', b: '#eebf72', c: '#a8632f', ink: '#2b1a18', mid: '#8a5530', far: '#d29a58', glow: '#fffbe6', hot: '#d8542e' },
      { a: '#3c4c8c', b: '#1c2654', c: '#070b1c', ink: '#e6ecff', mid: '#7f8fcb', far: '#3f4d8a', glow: '#ffffff', hot: '#ffb0c8' },
      { a: '#fff4de', b: '#f3bb92', c: '#7d5c7e', ink: '#2c2740', mid: '#94697a', far: '#d69a82', glow: '#fffbe8', hot: '#e8705a' }];   // 셋째: 뒷이야기, 새벽빛이 드는 막
    let c = null, p = null;   // 지금 그리는 막
    const F = (path, col = p.ink) => { path(); c.fillStyle = col; c.fill(); }, S1 = (w, f, col = p.ink) => { c.lineJoin = 'round'; strokes(col, w, f); };
    const disc = (x, y, r, col = p.glow) => { c.save(); c.translate(x, y); halo(r * 2.6, col, 0.5); c.restore(); dots(col, [[x, y, r]]); };
    const hillY = (x, y, a, q) => y + Math.sin(x * 0.009 + q) * a + Math.sin(x * 0.023 + q * 2) * a * 0.35;
    const hill = (y, a, q, col) => F(() => { c.beginPath(); c.moveTo(-10, SH + 10); for (let x = -10; x <= SW + 10; x += 20) c.lineTo(x, hillY(x, y, a, q)); c.lineTo(SW + 10, SH + 10); c.closePath(); }, col);
    const stick = x => S1(1.6, () => { c.moveTo(x, GY); c.lineTo(x - 6, SH + 6); }, hexA(p.ink, 0.3));
    const tuft = (x, y, n, h, t) => S1(1.5, () => { for (let i = 0; i < n; i++) { const q = x + i * 5; c.moveTo(q, y + 2); c.quadraticCurveTo(q, y - h * 0.5, q + sw(t, 1.2, q) * 2 + (i - n / 2), y - h * (0.6 + rnd(i + x) * 0.6)); } });
    const cap = (x, y, h, r, col) => { F(poly([[x - r * 0.16, y], [x - r * 0.1, y - h], [x + r * 0.1, y - h], [x + r * 0.16, y]]), col); F(poly([[x - r, y - h + r * 0.24], [x - r * 0.9, y - h - r, x + r * 0.9, y - h - r, x + r, y - h + r * 0.24], [x, y - h + r * 0.02, x - r, y - h + r * 0.24]]), col); };
    const tree = (x, y, h, col, q = 1) => { S1(h * 0.06, () => { c.moveTo(x, y + 4); c.quadraticCurveTo(x + 4 * q, y - h * 0.5, x + 10 * q, y - h); }, col); S1(h * 0.03, () => { for (const [u, l, d] of [[0.45, 0.32, 1], [0.6, 0.3, -1], [0.75, 0.22, 1], [0.86, 0.18, -1]]) { const bx = x + 10 * q * u * u, by = y - h * u; c.moveTo(bx, by); c.quadraticCurveTo(bx + d * h * l * 0.5, by - h * 0.04, bx + d * h * l, by - h * l * 0.7); } }, col); };
    // 여섯 사람: 광부 · 종지기 · 사공 · 도공 · 별지기 · 아이. 종이를 오려 물감을 먹인 인형처럼, 옷마다 다른 색이 먹색 밑에 비침
    const mix = window.ART.mix, CLOTH = { miner: '#a86a34', ringer: '#8a63b8', ferry: '#3f8f98', potter: '#c86a42', star: '#5a70c8', kid: '#4fb092' }, tone = (col, k = 0.5) => mix(p.ink, col, p === PAPER[1] ? k * 0.62 : k), soft = (a = 0.24) => hexA(p === PAPER[1] ? p.b : p.a, a);
    // 다리 한 쪽: 허벅지에서 가늘어져 장화로. a 앞뒤로 내민 정도, up 들린 높이
    function leg(x, h, a, up, col, w = 3.6) { const f = x + a * 8, m = x + a * 3 + 1.4; F(poly([[x - w, -h], [x + w, -h], [m + w * 0.9, -h * 0.5, f + 2.4, -5 - up], [f - 2.6, -5 - up], [m - w, -h * 0.5, x - w, -h]]), col); F(poly([[f - 3.4, -7 - up], [f + 2.8, -7.4 - up], [f + 3.6, -4 - up, f + 8, -3 - up], [f + 9.6, -up, f + 7, -up], [f - 3.8, -up], [f - 4.4, -4 - up, f - 3.4, -7 - up]]), tone('#5a3424', 0.35)); }
    function arm(x, y, ex, ey, hx, hy, w, col, glove) { F(poly([[x - w, y - 1], [x + w, y - 2], [ex + w * 0.9, ey, hx + 1.8, hy - 2], [hx - 1.4, hy + 2.4], [ex - w * 0.9, ey + 2, x - w, y + 4]]), col); dots(glove || tone('#f0c09a', 0.66), [[hx + 0.6, hy, 2.7]]); }
    function fig(kind, x, y, k, t, o = {}) {
      const kid = kind === 'kid', q = k * (kid ? 0.74 : 1), ph = t * 6 + x * 0.3, w = o.walk ? Math.sin(ph) : 0, br = o.walk ? Math.abs(w) * -1.4 : sw(t, 1.5, x) * 0.5, col = tone(CLOTH[kind], 0.52), dk = tone(CLOTH[kind], 0.26), skin = tone('#f0c09a', 0.66), sway = sw(t, 1.8, x) * 1.2 - (o.walk ? 2.4 : 0); if (o.stick !== false) stick(x);
      c.save(); c.translate(x, y); c.scale(q * (o.face || 1), q); c.rotate(o.walk ? 0.05 : 0); const H = kid ? 15 : 19;
      leg(-3, H, -w, o.walk ? Math.max(0, Math.cos(ph)) * 3 : 0, tone('#4a3a4a', 0.3)); leg(3, H, w, o.walk ? Math.max(0, -Math.cos(ph)) * 3 : 0, tone('#5a4a58', 0.36));
      c.translate(0, br); arm(-4, -39, -9 - w * 2, -30, -9 - w * 6, -21, 3.2, dk);
      F(poly([[-5, -45], [0, -47, 6, -45], [12, -37, 12, -24], [13, -15, 15 + sway * 0.4, -9], [9, -6.4, 4, -8.6], [-1, -5.6, -7, -8.4], [-11, -6.4, -15 + sway, -10], [-12, -18, -12, -26], [-12, -38, -5, -45]]), col);   // 외투
      F(poly([[1, -46], [6, -45], [12, -37, 12, -24], [13, -15, 15 + sway * 0.4, -9], [9, -6.4, 5, -8.4], [7, -24, 1, -46]]), hexA(p === PAPER[1] ? p.c : '#000000', 0.2)); S1(0.9, () => { for (const [a, b] of [[-7, -9.4], [-1.4, -8.4], [5, -9.4]]) { c.moveTo(a * 0.5, -34); c.quadraticCurveTo(a * 0.8, -22, a + sway * 0.5, b); } }, soft(0.3)); S1(1.5, () => { c.moveTo(-14 + sway, -12); c.quadraticCurveTo(-6, -8.6, 0, -9); c.quadraticCurveTo(8, -8.6, 14 + sway * 0.4, -11); }, soft(0.36));
      const hr = kid ? 10.4 : 7.6, hy = kid ? -53 : -51;
      F(poly([[-5, -44], [-14, -42, -19, -36 + sw(t, 2.4, x) * 2], [-15, -44, -4, -47]]), tone('#e8d2a0', 0.4)); F(poly([[-7, -43], [0, -39, 7, -43], [7.4, -47, 0, -47.6], [-7.6, -47, -7, -43]]), tone('#e8d2a0', 0.5));   // 목도리
      F(ell(1, hy, hr, hr * 0.96), skin); const hair = tone('#5a3420', 0.3);
      if (kind !== 'ringer') F(poly([[2, hy - hr], [-hr * 1.1, hy - hr * 1.2, -hr - 0.4, hy + 1], [-hr * 0.8, hy + hr * 0.9, -hr * 0.3, hy + hr * 0.7], [-hr * 0.5, hy, 0, hy - hr * 0.42], [hr * 0.6, hy - hr * 0.3, hr * 0.95, hy - hr * 0.2], [hr * 1.1, hy - hr, 2, hy - hr]]), hair);
      dots(p.ink, [[hr * 0.62, hy + 0.6, kid ? 1.3 : 1]]); dots(tone('#e87a6a', 0.55), [[hr * 0.36, hy + 3.2, 1.7, 0.7]]); dots(skin, [[hr + 0.8, hy + 1.8, 1.4]]);
      const front = () => arm(4, -39, 10, -31, 15 + w * 3, -25 + w * 1.6, 3.4, dk, kind === 'miner' ? tone('#c98a4e', 0.6) : null), hand = 15 + w * 3;
      if (kind === 'miner') { S1(2.6, () => { c.moveTo(-15, -27); c.lineTo(9, -67); }, tone('#8a5a34', 0.5)); F(poly([[-6, -70], [6, -74, 17, -57], [7, -66, -5, -65]]), tone('#a8b4c0', 0.4)); F(dome2(1, -53, 10, 9.6), tone('#d8a04a', 0.45)); F(poly([[-10, -54.6], [12.4, -54.6], [14, -52], [-10, -52]]), tone('#a8742e', 0.4)); dots(p.glow, [[9, -57, 2.6]]); front(); }
      if (kind === 'ringer') { F(poly([[-9, -47], [-11, -60, -2, -64], [2, -72, -6, -76], [9, -72, 11, -52], [8, -58, 3, -58], [-3, -56, -5, -47]]), dk); front(); c.save(); c.translate(hand, -21); c.rotate(sw(t, 3, x) * 0.2 + w * 0.2); F(poly([[-2, -3], [2, -3], [6, 3, 7.4, 10], [-7.4, 10], [-6, 3, -2, -3]]), tone('#f0c04a', 0.6)); dots(p.ink, [[0, 11, 2]]); c.restore(); }
      if (kind === 'ferry') { S1(2.8, () => { c.moveTo(hand + 4, -78); c.quadraticCurveTo(hand + 2, -40, hand, -1); }, tone('#8a5a34', 0.5)); F(ell(hand + 4.4, -82, 4, 10.4), tone('#8a5a34', 0.5)); front(); F(poly([[-17, -51], [-6, -58, 1, -69], [9, -58, 19, -51], [1, -55.4, -17, -51]]), tone('#e0b45e', 0.5)); S1(0.9, () => { for (const d of [-9, -3, 5, 11]) { c.moveTo(1, -68); c.quadraticCurveTo(d * 0.6, -60, d, -54); } }, soft(0.3)); }
      if (kind === 'potter') { front(); F(ell(1, -61, 9, 7.6), tone('#e07a4a', 0.55)); F(poly([[-8, -58], [1, -54.6, 10, -58], [10, -55], [1, -51.4, -8, -55]]), tone('#f0d8a8', 0.55)); F(poly([[-6, -57], [-15, -55, -17, -47 + sw(t, 2.2, x)], [-10, -51, -5, -53]]), tone('#e07a4a', 0.5)); F(poly([[-3, -32], [8, -32], [9, -13], [-4, -13]]), tone('#f0d8a8', 0.4)); }
      if (kind === 'star') { front(); S1(2.4, () => { c.moveTo(hand, -1); c.lineTo(hand + 2, -76); }, tone('#8a5a34', 0.5)); c.save(); c.translate(hand + 2, -80); halo(13, p.glow, 0.5); c.restore(); dots(p.glow, [[hand + 2, -80, 4]]); F(poly([[-9, -52], [-6, -66, -15, -82 + sw(t, 1.7, x) * 2], [2, -76, 11, -52], [1, -56, -9, -52]]), dk); dots(p.glow, [[-2, -62, 1.2], [3, -58, 0.9], [-7, -73, 1]]); }
      if (kid) {
        if (o.wave) arm(4, -38, 13, -46, 17, -58 + sw(t, 7) * 3, 3.2, dk); else front();
        if (!o.bare) { F(poly([[-17, hy - 1], [-15, hy - 25, 17, hy - 25, 19, hy - 1], [10, hy + 3, 1, hy + 1.6], [-8, hy + 3, -17, hy - 1]]), tone('#e8c890', 0.55)); dots(soft(0.7), [[-6, hy - 9, 3, 0.8], [6, hy - 13, 2.6, 0.8], [12, hy - 5, 2, 0.9]]); }
        else S1(2, () => { for (const [a, b, d, e] of [[-5, -8, -9, -13], [0, -9, 0, -16], [5, -8, 10, -12]]) { c.moveTo(a, hy + b); c.quadraticCurveTo(a, hy + b - 3, d + sw(t, 2, a), hy + e); } }, hair);
        if (!o.dark) lamp(hand + 1, -14, 0.9, t);
      }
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
    const note2 = (x, y, k, a) => { c.save(); c.globalAlpha *= a; dots(p.ink, [[x, y, 4 * k, 0.8]]); S1(2 * k, () => { c.moveTo(x + 3.6 * k, y); c.lineTo(x + 3.6 * k, y - 15 * k); c.lineTo(x + 9 * k, y - 11 * k); }); c.restore(); };
    const cupS = (x, y, k, col) => { F(poly([[x - 9 * k, y - 14 * k], [x + 9 * k, y - 14 * k], [x + 8 * k, y, x, y], [x - 8 * k, y, x - 9 * k, y - 14 * k]]), col); };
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
        if (!s) { F(poly([[180, GY - 14], [226, GY - 62, 290, GY - 64], [356, GY - 62, 400, GY - 8], [290, GY - 30, 180, GY - 14]])); toadS(470, GY + 4, 0.42, t, false); fig('ferry', 560, GY + 2, 1.05, t, { face: -1, stick: false }); F(poly([[500, GY + 10], [640, GY - 2], [720, GY + 60], [500, GY + 60]])); } else { toadS(290, GY - 8, 1.1, t); for (let i = 0; i < 4; i++) { const u = (t * 0.22 + i / 4) % 1; note2(360 + u * 230 + sw(t, 2, i) * 8, GY - 80 - u * 110, 1.2, Math.sin(u * Math.PI)); } lamp(394, GY - 82, 1, t); S1(3, () => { c.moveTo(340, GY - 74); c.quadraticCurveTo(376, GY - 116, 394, GY - 98); }); } for (const x of [30, 610, 700]) tuft(x, GY + 8, 7, 48, t); },
      count(t, s) { if (s) { S1(3, () => { const n = Math.min(120, 12 + Math.floor(t * 18)); for (let i = 0; i < n; i++) { const g = Math.floor(i / 5), x = 40 + (g % 13) * 58, y = 26 + Math.floor(g / 13) * 48, j = i % 5; if (j < 4) { c.moveTo(x + j * 9, y); c.lineTo(x + j * 9 + 1, y + 30); } else { c.moveTo(x - 5, y + 25); c.lineTo(x + 33, y + 5); } } }, p.far); } else disc(660, 74, 28); hill(270, 8, 2, s ? p.b : p.far); F(poly([[300, GY + 8], [314, 246], [506, 246], [520, GY + 8]]), p.mid); lordS(410, 250, 1.15, t); if (!s) { owlS(170, GY + 4, 0.7, t); toadS(250, GY + 6, 0.5, t, false); deerS(600, GY + 6, 0.5, t, false, -1); cap(700, GY + 6, 30, 16); } hill(GY + 6, 3, 0, p.ink); },
      fire(t, s) { const G0 = 176, warm = 0.5 + 0.14 * sw(t, 3); F(() => { c.beginPath(); c.rect(-5, G0, SW + 10, 220); }); F(ell(410, 268, 130, 60), p.mid); c.save(); c.translate(410, 280); halo(150, p.hot, warm); c.restore(); for (let i = 0; i < 7; i++) { const x = 354 + i * 19, h = 26 + 18 * Math.abs(sw(t, 4, i * 1.7)) + (i === 3 ? 14 : 0); F(poly([[x - 12, 306], [x - 12, 306 - h * 0.6, x + sw(t, 5, i) * 4, 306 - h], [x + 12, 306 - h * 0.5, x + 12, 306]]), i % 2 ? p.glow : p.hot); } S1(3, () => { for (const [x, d] of [[300, -40], [360, 10], [470, -10], [530, 44]]) { c.moveTo(x, G0); c.quadraticCurveTo(x + d * 0.3, G0 + 30, x + d, G0 + 62); } }, p.mid);
        if (!s) { lordS(410, G0 + 2, 0.86, t); fig('star', 210, G0 + 2, 0.8, t, { stick: false }); const a = sw(t, 0.8) * 0.5; F(poly([[204, G0 + 1], [216, G0 + 1], [230 + a * 90, G0 + 14], [212 + a * 90, G0 + 14]]), p.mid); disc(690, 60, 24); } else { stars(34, t); for (const [x, k, q] of [[270, 0.5, 0], [350, 0.42, 1], [430, 0.5, 2], [520, 0.4, 3]]) { c.save(); c.translate(x, G0 + 1); c.scale(k, k * (1 + sw(t, 1.6, q) * 0.05)); F(poly([[-36, 0], [-40, -38, 0, -40], [40, -38, 36, 0]])); F(poly([[-30, -26], [-34, -48], [-16, -36]])); F(poly([[30, -26], [34, -48], [16, -36]])); S1(4, () => { for (const d of [-13, 13]) { c.moveTo(d - 6, -18); c.quadraticCurveTo(d, -13, d + 6, -18); } }, p.b); c.restore(); const u = (t * 0.3 + q * 0.27) % 1; S1(2, () => { const zx = x + 16 + u * 14, zy = G0 - 32 - u * 40, z = 4 + u * 5; c.moveTo(zx, zy); c.lineTo(zx + z, zy); c.lineTo(zx, zy + z); c.lineTo(zx + z, zy + z); }, hexA(p.glow, Math.sin(u * Math.PI) * 0.8)); } } },
      kiln(t, s) { if (s) stars(24, t, 0.6); hill(262, 10, 6, p.far); if (!s) { kilnS(330, GY + 6, 1.35, t); for (let i = 0; i < 6; i++) { const u = (t * 0.16 + i / 6) % 1; dots(hexA(p.mid, 0.5 * (1 - u)), [[364 + u * 90 + sw(t, 1, i) * 8, 134 - u * 120, 9 + u * 26]]); } fig('potter', 500, GY + 4, 1.15, t, { face: -1 }); for (let i = 0; i < 3; i++) { const x = 590 + i * 34; S1(2, () => { c.moveTo(x, GY - 40); c.lineTo(x, GY - 58); }, p.mid); S1(3, () => { c.moveTo(x - 9, GY - 44); c.lineTo(x + 9, GY - 44); }); disc(x, GY - 72, 8 - 0, i === 2 ? p.hot : p.glow); } }
        else { const br = sw(t, 1.4) * 2; kilnS(430, GY - 14 + br, 1.25, t, p.c); S1(7, () => { for (const [x, d] of [[330, -30], [356, -20], [500, 20], [530, 32]]) { c.moveTo(x, GY - 26 + br); c.lineTo(x + d, GY - 36); c.lineTo(x + d * 1.5, GY + 4); } }); F(poly([[300, GY - 10], [250, GY - 54, 236, GY - 30], [226, GY - 8, 262, GY - 12], [250, GY - 26, 276, GY - 24], [284, GY - 4, 300, GY - 10]])); S1(4, () => { c.moveTo(330, GY - 30 + br); c.lineTo(312, GY - 62 + br); c.moveTo(346, GY - 34 + br); c.lineTo(338, GY - 68 + br); }); dots(p.ink, [[311, GY - 65 + br, 6], [337, GY - 71 + br, 6]]); for (let i = 0; i < 7; i++) cupS(560 + i * 28, GY + 2, 0.8); } hill(GY + 6, 3, 0, p.ink); },
      letter(t, s) { hill(250, 16, 3, p.far); F(poly([[60, GY + 8], [220, 120, 260, 116], [320, 130, 420, 230], [520, 130, 580, 124], [660, 140, 780, GY + 8]]), p.mid); if (!s) { disc(410, 70, 34); const x = 180 + (t * 46) % 560, y = 150 + sw(t, 1.6) * 16; S1(1.4, () => { c.setLineDash([4, 8]); c.moveTo(-10, 210); c.quadraticCurveTo(x * 0.6, y + 40, x - 26, y + 4); }, hexA(p.ink, 0.5)); c.setLineDash([]); c.save(); c.translate(x, y); c.rotate(sw(t, 1.6, 1) * 0.12); c.scale(1.5, 1.5); F(poly([[-16, -10], [16, -10], [16, 10], [-16, 10]])); S1(1.6, () => { c.moveTo(-16, -10); c.lineTo(0, 2); c.lineTo(16, -10); }, p.a); for (const d of [-1, 1]) F(poly([[d * 12, -8], [d * 24, -22 + sw(t, 9) * 6, d * 34, -8 + sw(t, 9) * 8], [d * 22, -2, d * 12, 0]])); c.restore(); } else { stars(12, t, 0.5); SIX.forEach((v, i) => fig(v, 470 + i * 34, 196 - Math.sin((i + 1) * 0.55) * 54 + (i > 2 ? (i - 2) * 6 : 0), 0.62, t, { stick: false, face: -1 })); fig('kid', 440, 206, 0.72, t, { stick: false, face: -1 }); S1(2.4, () => c.ellipse(410, 70, 34, 34, 0, 0, 7), hexA(p.mid, 0.6)); } hill(GY + 6, 3, 0, p.ink); for (const x of [90, 700]) tree(x, GY + 6, 90, p.ink, x > 400 ? -1 : 1); },
      deer(t, s) { stars(s ? 46 : 18, t); if (!s) { hill(268, 9, 2, p.far); for (const [x, h, r] of [[120, 60, 30], [190, 38, 20], [700, 66, 32]]) cap(x, GY + 6, h, r, p.mid); deerS(380, GY + 6, 1.3, t, true); } else { S1(2.4, () => { c.setLineDash([6, 8]); c.ellipse(200, 78, 34, 34, 0, 0, 7); }, hexA(p.mid, 0.8)); c.setLineDash([]); F(poly([[330, GY + 8], [520, 120, 600, 116], [700, 120, 830, 190], [830, GY + 8]]), p.far); S1(3, () => { c.setLineDash([10, 9]); c.moveTo(780, 176); c.quadraticCurveTo(640, 118, 588, 150); c.lineTo(566, 176); }, hexA(p.ink, 0.6)); c.setLineDash([]); SIX.forEach((v, i) => fig(v, 612 + i * 32, 124 + i * i * 1.6, 0.6, t, { stick: false, face: -1 })); fig('kid', 582, 132, 0.7, t, { stick: false, face: -1 }); } hill(GY + 6, 3, 0, p.ink); },
      hat(t, s) { if (s) stars(40, t); hill(266, 10, 1, p.far); for (const [x, h] of [[80, 170], [730, 150]]) tree(x, GY + 6, h, p.mid, x > 400 ? -1 : 1); bench2(360, GY + 6, 1.5); hook(452, GY + 6, 1.25); if (!s) { const w = sw(t, 1.5) * 0.1; hat(410, GY - 106, 1.15, w); lamp(384, GY - 60, 1.1, t); S1(1.6, () => { c.moveTo(410, GY - 118); c.lineTo(384, GY - 78); }, p.mid); fig('kid', 560, GY + 4, 1.2, t, { face: -1, bare: true, dark: true }); } else { lamp(410, GY - 86, 1.1, t); const x = 540 + t * 12, h = Math.abs(sw(t, 5)) * 5; S1(4.4, () => { c.moveTo(x - 7, GY - 22 - h); c.lineTo(x - 10 - sw(t, 5) * 6, GY + 3); c.lineTo(x - 4 - sw(t, 5) * 6, GY + 3); c.moveTo(x + 7, GY - 22 - h); c.lineTo(x + 6 + sw(t, 5) * 6, GY + 3); c.lineTo(x + 12 + sw(t, 5) * 6, GY + 3); }); hat(x, GY - 26 - h, 1.25, sw(t, 5) * 0.05); dots(p.c, [[x - 1, GY - 16 - h, 0.01]]); for (let i = 0; i < 8; i++) { const u = (t * 0.2 + i / 8) % 1; dots(hexA(p.glow, 0.8 * (1 - u)), [[x - 20 - u * 60, GY - 40 - u * 60 + sw(t, 2, i) * 8, 1.8]]); } } hill(GY + 6, 3, 0, p.ink); },
      lamp(t, s) { F(() => { c.beginPath(); c.rect(-5, 96, SW + 10, 300); }); for (const x of [150, 410, 680]) { tree(x, 100, 90, p.ink, x > 400 ? -1 : 1); } F(poly([[120, 318], [110, 190, 240, 176], [410, 150, 580, 176], [710, 190, 700, 318]]), p.mid); for (let i = 0; i < 7; i++) lamp(182 + i * 76, 262 + (i % 2) * 14, 1.3, t + i, s ? 0 : cl((t - 0.5 - i * 0.22) / 0.5)); S1(4, () => { for (let i = 0; i < 9; i++) { const x = 90 + i * 80; c.moveTo(x, 100); c.quadraticCurveTo(x + 10, 140, x + sw(1, i, 2) * 26, 186); } }, p.mid); if (s) stars(12, t, 0.6); hill(336, 3, 0, p.ink); },
      // 흔적
      call(t, s) { if (s) stars(24, t, 0.6); cave(t); const u = (t * 0.32) % 1; if (!s) { fig('ringer', 210, GY + 4, 1.35, t); for (let i = 0; i < 4; i++) { const q = (u + i / 4) % 1; S1(3, () => c.arc(250, 216, 30 + q * 330, -0.5, 0.42), hexA(p.ink, 0.6 * (1 - q))); } } else { fig('ringer', 150, GY + 4, 1.05, t); for (const [y, d, b] of [[120, 0, 0], [186, 0.33, 0], [250, 0.6, 1]]) for (let i = 0; i < 3; i++) { const q = (u + d + i / 3) % 1; S1(b ? 5 : 2.6, () => c.arc(720, y, 24 + q * 420, 2.86, 3.42), hexA(b ? p.hot : p.glow, 0.7 * (1 - q))); } for (const [x, h, r] of [[600, 60, 28], [668, 92, 42], [752, 50, 26]]) { cap(x, GY + 6, h, r, tone('#5fb8aa', 0.8)); S1(2, () => { c.moveTo(x - 7, GY - h * 0.32); c.quadraticCurveTo(x, GY - h * 0.32 + 6 + sw(t, 3, x) * 3, x + 7, GY - h * 0.32); }, p.b); } } hill(GY + 6, 3, 0, p.ink); },
      tune(t, s) { if (s) stars(16, t, 0.5); cave(t); if (!s) { fig('ferry', 330, GY + 4, 1.35, t); for (let i = 0; i < 6; i++) { const u = (t * 0.2 + i / 6) % 1, y = 190 - Math.sin(u * 5 + i) * 26 - u * 40; if (u < 0.55) note2(390 + u * 380, y, 1.5, Math.sin(u / 0.55 * Math.PI)); else S1(2.4, () => { const x = 390 + u * 380; c.moveTo(x - 12, y); c.quadraticCurveTo(x - 6, y - 7, x, y); c.quadraticCurveTo(x + 6, y + 7, x + 12, y); }, hexA(p.ink, Math.sin((u - 0.55) / 0.45 * Math.PI) * 0.8)); } } else { S1(1.4, () => { for (let i = 0; i < 26; i++) { const x = rnd(i) * SW, y = ((t * 190 * (0.8 + rnd(i + 9) * 0.4) + rnd(i + 30) * 400) % 400) - 20; c.moveTo(x, y); c.lineTo(x - 4, y + 16); } }, hexA(p.glow, 0.4)); for (const [x, l, d] of [[190, 120, 0], [300, 150, 1], [420, 128, 2], [540, 156, 3], [650, 118, 4]]) { const b = sw(t, 1.6, d) * 12, y = 36 + l; const bend = d % 2 ? 16 : -16; F(poly([[x - 21, 10], [x - 17 + bend, l * 0.55, x + b - 11, y - 14], [x + b - 10, y + 3, x + b + 3, y], [x + b + 14, y - 4, x + b + 11, y - 18], [x + 17 + bend, l * 0.5, x + 23, 10]]), tone('#a87a4a', 0.8)); dots(p.c, [[x + b - 4, y - 19, 2.2], [x + b + 5, y - 19, 2.2], [x + b, y - 9, 3, 0.4 + Math.abs(sw(t, 3, d)) * 0.8]]); } } hill(GY + 6, 3, 0, p.ink); },
      soot(t, s) { F(poly([[0, 0], [SW, 0], [SW, GY + 10], [0, GY + 10]]), hexA(p.mid, 0.35)); const hand = (x, y, k, f, glove, col) => { c.save(); c.translate(x, y); c.scale(f * k, k); c.rotate(-0.08); const w = glove ? 1.25 : 1; for (const [a, b, l] of [[-0.42, -13, 27], [-0.12, -5, 33], [0.12, 4, 32], [0.4, 12, 25]]) { c.save(); c.translate(b, -14); c.rotate(a); F(poly([[-4.4 * w, 4], [-4 * w, -l, 0, -l - 3], [4 * w, -l, 4.4 * w, 4]]), col); c.restore(); } c.save(); c.translate(17, 2); c.rotate(1.02); F(poly([[-5 * w, 4], [-4 * w, -20, 0, -23], [5 * w, -20, 5 * w, 4]]), col); c.restore(); F(poly([[-18 * w, -18], [18 * w, -18], [20 * w, 4, 12 * w, 20], [-12 * w, 20], [-21 * w, 4, -18 * w, -18]]), col); if (glove) F(poly([[-14, 20], [14, 20], [17, 33], [-17, 33]]), col); else S1(1.6, () => { c.moveTo(-13, -4); c.quadraticCurveTo(0, -11, 13, -8); c.moveTo(-14, 4); c.quadraticCurveTo(0, -2, 12, 3); c.moveTo(-6, 15); c.quadraticCurveTo(-3, 2, -13, -9); }, hexA(p.a, 0.75)); c.restore(); }, sc = p.ink; if (!s) { hand(330, 130, 1.9, 1, true, sc); hand(520, 134, 1.7, -1, false, sc); fig('miner', 660, GY + 4, 1.3, t, { face: -1 }); fireS(150, GY + 6, 1.2, t); } else { hand(560, 130, 2.5, -1, false, sc); fig('miner', 230, GY + 4, 1.5, t); fireS(360, GY + 6, 0.6, t); } hill(GY + 6, 3, 0, p.ink); },
      saucer(t, s) { if (!s) { F(poly([[70, 214], [470, 206], [470, 220], [70, 228]]), tone('#8a5a34', 0.5)); for (let i = 0; i < 6; i++) cupS(110 + i * 58, 212 - i, 1.7, tone('#6fb3a6', 0.5)); fig('potter', 560, GY + 4, 1.4, t); F(poly([[618, GY + 6], [630, GY - 34], [718, GY - 34], [730, GY + 6]]), tone('#8a5a34', 0.45)); F(ell(674, GY - 36, 46, 8), tone('#a8b4c0', 0.4)); const w = sw(t, 5) * 1.4; F(poly([[650 + w, GY - 38], [646, GY - 62, 650 + w, GY - 78], [698 - w, GY - 78], [702, GY - 62, 698 + w, GY - 38]]), tone('#e07a4a', 0.6)); F(ell(674, GY - 78, 24, 6), tone('#a8502e', 0.4)); } else { stars(12, t, 0.5); F(poly([[90, 118], [600, 110], [600, 124], [90, 132]]), tone('#8a5a34', 0.7)); for (const [x, h] of [[150, 60], [250, 44], [340, 70]]) F(poly([[x - 26, 118], [x - 34, 118 - h * 0.7, x - 12, 116 - h], [x + 12, 116 - h], [x + 34, 118 - h * 0.7, x + 26, 117]]), tone('#e07a4a', 0.6)); const u = Math.min(1, t / 3.4), x = 420 + u * 240, y = GY - 24; S1(1.6, () => { c.setLineDash([4, 9]); c.moveTo(560, 126); c.quadraticCurveTo(590, 220, 440, GY - 6); c.lineTo(x - 34, GY - 4); }, hexA(p.glow, 0.5)); c.setLineDash([]); c.save(); c.translate(x, y); c.rotate(u * 12.57 + sw(t, 2) * 0.06); F(ell(0, 0, 28, 28), tone('#dd905c', 1)); F(ell(0, 0, 18, 18), tone('#6fb3a6', 0.9)); const b = shut(t, 1) ? 0.2 : 1; dots('#1c1626', [[-6, -3, 2.6, b], [6, -3, 2.6, b]]); S1(1.8, () => { c.moveTo(-4, 5); c.quadraticCurveTo(0, 8, 4, 5); }, '#1c1626'); c.restore(); } hill(GY + 6, 3, 0, p.ink); },
      lens(t, s) { stars(s ? 54 : 6, t); hill(256, 16, 3, p.far); const tel = () => { S1(5, () => { c.moveTo(430, GY - 66); c.lineTo(396, GY + 4); c.moveTo(430, GY - 66); c.lineTo(430, GY + 4); c.moveTo(430, GY - 66); c.lineTo(466, GY + 4); }, tone('#8a5a34', 0.6)); c.save(); c.translate(430, GY - 70); c.rotate(-0.5); F(poly([[-56, -8], [60, -14], [60, 14], [-56, 8]]), tone('#c8a24e', 0.6)); F(poly([[48, -17], [66, -18], [66, 18], [48, 17]]), tone('#8a6a2e', 0.5)); c.restore(); }; if (!s) { for (let i = 0; i < 3; i++) dots(hexA(p.mid, 0.4), [[560 + i * 70 + sw(t, 0.4, i) * 20, 78 + (i % 2) * 22, 54, 0.42]]); tel(); fig('star', 330, GY + 4, 1.35, t); } else { S1(2.6, () => { c.setLineDash([6, 8]); c.arc(600, 84, 34, 0, 7); }, hexA(p.ink, 0.6)); c.setLineDash([]); tel(); fig('star', 270, GY + 4, 1.35, t, { face: -1 }); for (let i = 0; i < 9; i++) F(poly([[300 + i * 9, GY + 4], [305 + i * 9, GY - 4 - rnd(i) * 5], [310 + i * 9, GY + 3]]), tone('#e8c890', 0.8)); } hill(GY + 6, 3, 0, p.ink); },
      snow(t, s) { stars(s ? 40 : 14, t); if (!s) S1(1.6, () => { c.setLineDash([4, 8]); c.arc(650, 74, 28, 0, 7); }, hexA(p.ink, 0.4)); c.setLineDash([]); F(poly([[-10, 210], [200, 150, 420, 190], [640, 226, 830, 170], [830, SH + 10], [-10, SH + 10]]), mix(p.far, p.glow, s ? 0.4 : 0.7)); const line = s ? '#26305c' : mix(p.ink, p.far, 0.3), n = s ? 4 : 1; for (let i = 0; i < n; i++) { const k = s ? 0.62 + i * 0.16 : 1.5, x = s ? 110 + i * 130 : 300, y = s ? 270 - i * 4 : 268, a = s ? (i === 3 ? 1 : 0.22 + i * 0.16) : 1; S1(4 * k, () => { c.moveTo(x - 60 * k, y); c.bezierCurveTo(x - 54 * k, y - 58 * k, x + 54 * k, y - 58 * k, x + 60 * k, y); c.quadraticCurveTo(x, y + 15 * k, x - 60 * k, y); c.moveTo(x - 20 * k, y - 22 * k); c.arc(x - 26 * k, y - 22 * k, 6 * k, 0, 7); c.moveTo(x + 23 * k, y - 26 * k); c.arc(x + 18 * k, y - 26 * k, 5 * k, 0, 7); }, hexA(line, a)); } fig('kid', s ? 690 : 480, GY + 8, 1.9, t, { face: -1, bare: true, dark: true, stick: false }); S1(3, () => { const x = s ? 668 : 458; c.moveTo(x, GY - 28); c.lineTo(x - 22, GY + 6 + sw(t, 3) * 2); }, tone('#8a5a34', 0.6)); for (let i = 0; i < 34; i++) dots(hexA(p.glow, 0.8), [[(rnd(i) * SW + sw(t, 0.7, i) * 20 + SW) % SW, (rnd(i + 50) * SH + t * (s ? 34 : 14) * (0.6 + rnd(i + 7))) % SH, 1.2 + rnd(i + 3) * 1.8]]); },
      // 뒷이야기: 새벽빛을 뒤에 둔 막. 인물은 제 색을 그대로 가진 인형. s: 부탁을 들어주었는가
      e_blink(t, s) { dawnP(t, 640); cap(150, GY + 6, 74, 34); cap(210, GY + 6, 46, 22, p.mid); if (s) { hat(410, GY - 8, 3.4, sw(t, 1.2) * 0.02); actor('blink', 410, GY - 56, 3.2, t); } else { actor('blink', 410, GY, 3.8, t); for (const x of [560, 610, 668]) cap(x, GY + 6, 30 + (x % 40), 16); } ground(); },
      e_post(t, s) { dawnP(t, 180); hill(276, 12, 4, p.mid); if (s) { const h = Math.abs(sw(t, 2.6)); dots(hexA(p.ink, 0.35), [[420, GY + 6, 60 - h * 26, 0.12]]); actor('post', 420, GY - h * 92, 3.6, t); } else { S1(8, () => { c.moveTo(590, GY + 8); c.lineTo(590, 150); }, tone('#8a5a34', 0.45)); F(poly([[560, 158], [660, 154], [684, 172], [660, 190], [560, 188]]), tone('#8a5a34', 0.55)); actor('post', 410, GY + 4, 3.6, t, { bow: Math.max(0, sw(t, 1.6)) }); } ground(); },
      e_moro(t, s) { dawnP(t, s ? 660 : 480, s ? 0 : 12); if (s) for (let i = 0; i < 3; i++) { const x = 250 + (i % 2) * 5, y = GY + 6 - i * 17; F(poly([[x - 26, y - 17], [x + 26, y - 17], [x + 17, y, x, y], [x - 17, y, x - 26, y - 17]]), tone(['#6fb3a6', '#e07a4a', '#f0d8a8'][i], 0.75)); } actor('moro', s ? 430 : 380, GY + 4, 3.8, t); ground(); },
      e_glove(t, s) { dawnP(t, 700); if (s) { hill(270, 14, 6, p.mid); actor('glove', 470 + sw(t, 0.5) * 8, GY + 4 - Math.abs(sw(t, 4)) * 4, 3.6, t); for (let i = 0; i < 7; i++) dots(hexA(p.ink, 0.6 - i * 0.07), [[390 - i * 44, GY + 3, 9, 0.24]]); } else { c.save(); c.translate(410, GY + 4); c.rotate(sw(t, 5) * 0.16); actor('glove', 0, 0, 3.7, t); c.restore(); } ground(); },
      e_bell(t, s) { dawnP(t, 410, 22); const h = s ? Math.abs(sw(t, 3)) * 26 : 0; for (let i = 0; i < 4; i++) { const u = (t * 0.45 + i / 4) % 1; wave(410, GY - 60 - h, 46 + u * 230, 0.5 * (1 - u)); } actor('bell', 410, GY + 4 - h, 4, t, { talk: Math.abs(sw(t, 8)) }); if (s) for (const x of [170, 650]) cap(x, GY + 6, 60, 30); ground(); },
      e_simmer(t, s) { dawnP(t, 150); actor('simmer', 360, GY + 4, 3.8, t, { hot: s ? 1 : 0 }); for (let i = 0; i < 7; i++) { cupS(500 + i * 38, GY + 4, 1.25, tone(i === 6 ? '#e07a4a' : '#6fb3a6', 0.6)); if (s) { const u = (t * 0.4 + i * 0.21) % 1; dots(hexA(p.glow, 0.5 * (1 - u)), [[500 + i * 38 + sw(t, 2, i) * 3, GY - 18 - u * 34, 3 + u * 5]]); } } ground(); },
      e_hush(t, s) { dawnP(t, 640); tree(120, GY + 6, 210, p.mid); actor('hush', 410, GY + 4, 3.8, t); for (const [i, x] of (s ? [540, 590, 640] : []).entries()) { F(poly([[x - 15, GY - 34], [x + 15, GY - 34], [x + 18, GY - 12, x + 14, GY + 5], [x - 14, GY + 5], [x - 18, GY - 12, x - 15, GY - 34]]), tone('#bff0e8', 0.6)); F(poly([[x - 13, GY - 34], [x, GY - 48, x + 13, GY - 34]]), tone('#8f5f3a', 0.5)); dots(p.glow, [[x + sw(t, 3, i) * 6, GY - 14 + sw(t, 4.1, i) * 7, 3]]); } for (let i = 0; i < 4; i++) { const x = 210 + i * 40 + sw(t, 0.8, i) * 16, y = 96 + (i % 2) * 24 + sw(t, 1.3, i) * 8, f = sw(t, 9, i) * 7; S1(3, () => { c.moveTo(x - 13, y - f); c.quadraticCurveTo(x - 5, y - 5, x, y); c.quadraticCurveTo(x + 5, y - 5, x + 13, y - f); }); } ground(); },
      e_lid(t, s) { dawnP(t, 650); if (!s) { F(poly([[540, GY + 6], [512, GY - 40, 548, GY - 74], [546, GY - 88], [604, GY - 88], [602, GY - 74], [638, GY - 40, 610, GY + 6]]), tone('#e07a4a', 0.4)); } else kilnS(610, GY + 6, 0.8, t); actor('lid', 390, GY + 4, 4, t, { cup: s, talk: Math.abs(sw(t, 6)) * 0.8 }); ground(); },
      e_seat(t) { dawnP(t, 640); tree(120, GY + 6, 200, p.mid); bench2(400, GY + 6, 1.9); hook(512, GY + 6, 1.5); S1(1.5, () => { c.moveTo(461, GY - 144); c.lineTo(461, GY - 122 + sw(t, 1.3) * 2); }); for (let i = 0; i < 9; i++) { const u = (t * 0.1 + i / 9) % 1; dots(hexA(p.glow, 0.8 * Math.sin(u * Math.PI)), [[300 + i * 34 + sw(t, 0.8, i) * 14, GY - 20 - u * 190, 2.2]]); } ground(); },
      // 도입
      hold(t) { stars(20, t); hill(270, 10, 2, p.far); disc(410, 84, 38); S1(1.8, () => { for (let i = 0; i < 9; i++) { const x = 60 + i * 88, u = cl(t * 0.9 - i * 0.05), ex = 410 + (i - 4) * 7, ey = 100; c.moveTo(x, GY); c.quadraticCurveTo(x + (ex - x) * 0.4 * u, GY - 160 * u, x + (ex - x) * u, GY + (ey - GY) * u); } }); for (const [x, h, r] of [[60, 40, 20], [148, 74, 34], [236, 48, 24], [324, 34, 16], [500, 40, 20], [588, 66, 32], [676, 50, 24], [764, 80, 38]]) cap(x, GY + 6, h, r); hill(GY + 6, 3, 0, p.ink); },
      still(t) { stars(20, t); disc(410, 60, 26); hill(262, 10, 1, p.far); S1(1, () => { for (const x of [130, 330, 520, 700]) { c.moveTo(x, 200); c.lineTo(410, 88); } }, hexA(p.ink, 0.35)); bellS(130, 176, 0.9, 0); S1(4, () => { c.moveTo(90, 172); c.lineTo(170, 172); c.moveTo(94, 172); c.lineTo(90, GY + 4); c.moveTo(166, 172); c.lineTo(170, GY + 4); }); owlS(130, 172, 0.7, t); toadS(330, GY + 6, 0.8, t); kilnS(520, GY + 6, 0.72, t); deerS(690, GY + 6, 0.8, t, false, -1); hill(GY + 6, 3, 0, p.ink); },
      rise(t) { disc(640, 70, 30); hill(266, 10, 1, p.far); tree(90, GY + 6, 170, p.mid); bench2(360, GY + 6, 1.5); hook(452, GY + 6, 1.25); const u = ez((t - 0.9) / 0.9), y = GY - 106 + (106 - 48) * u, x = 410 - 46 * u; if (u > 0.4) S1(4.4, () => { const l = (u - 0.4) / 0.6 * 20; c.moveTo(x - 7, y + 2); c.lineTo(x - 8, y + 2 + l); c.lineTo(x - 2, y + 2 + l); c.moveTo(x + 7, y + 2); c.lineTo(x + 7, y + 2 + l); c.lineTo(x + 13, y + 2 + l); }); hat(x, y, 1.2, u < 1 ? sw(t, 4) * 0.12 * (1 - u) : sw(t, 2) * 0.03); for (let i = 0; i < 9; i++) { const q = cl(t * 0.7 - i * 0.05); dots(hexA(p.hot, 0.9 * (1 - q * 0.6)), [[410 + (rnd(i) - 0.5) * 120 * (1 - q), 40 + (GY - 160) * q, 2.4]]); } hill(GY + 6, 3, 0, p.ink); },
    };
    const cave = t => { F(poly([[0, 0], [SW, 0], [SW, 46], [640, 20, 520, 58], [400, 30, 270, 62], [120, 26, 0, 70]]), p.mid); S1(7, () => { for (const [x, l, d] of [[60, 120, 20], [760, 140, -24], [470, 60, 14]]) { c.moveTo(x, 20); c.quadraticCurveTo(x + d, l * 0.5, x + d * 0.4 + sw(t, 0.8, x) * 3, l); } }, p.mid); };
    const fireS = (x, y, k, t) => { c.save(); c.translate(x, y - 20 * k); halo(110 * k, p.hot, 0.5 + 0.1 * sw(t, 6)); c.restore(); S1(6 * k, () => { c.moveTo(x - 24 * k, y); c.lineTo(x + 20 * k, y - 8 * k); c.moveTo(x + 24 * k, y); c.lineTo(x - 20 * k, y - 8 * k); }, tone('#8a5a34', 0.4)); for (const [d, h, col] of [[-11, 30, p.hot], [11, 34, p.hot], [0, 52, p.hot], [0, 28, p.glow]]) { const q = h * k * (1 + sw(t, 9, d) * 0.12); F(poly([[x + (d - 11) * k, y - 5 * k], [x + (d - 13) * k, y - q * 0.6, x + (d + sw(t, 7, d) * 3) * k, y - q], [x + (d + 13) * k, y - q * 0.5, x + (d + 11) * k, y - 5 * k]]), col); } };
    const dawnP = (t, x, up = 0) => { disc(x, 196 - up - Math.min(18, t * 3), 36); hill(268, 12, 2, p.far); }, ground = () => hill(GY + 6, 3, 0, p.ink);
    const actor = (id, x, y, k, t, o = {}) => { c.save(); c.translate(x, y); c.scale(k, k); G.flip(1); DRAW[id](t, { ...stateOf(id, facts()), sun: 1, talk: 0, ...o }); c.restore(); };
    // 막의 뒤 그림: 그 일이 일어난 곳의 배경 그림을 종이색으로 물들이고, 풍경 조각과 붓자국을 얹음. 몇 장만 들고 있음
    const VIEW = { promise: ['forest', 'bigShroom', 'hollowTree'], spring: ['dusk', 'pennants', 'archBridge'], tools: ['mine', 'trestle', 'mineWheel'], toll: ['stone', 'columns', 'archBridge'], boat: ['fen', 'droopTree', 'stiltHut'], count: ['royal', 'curtainArch', 'crownRoots'], fire: ['ember', 'charTree', 'charTree'], kiln: ['dusk', 'chimneys', 'kiln'], letter: ['sky', 'floatRocks', 'windmill'], deer: ['frost', 'mossBoulders', 'iceArch'], hat: ['forest', 'hollowTree', 'bigShroom'], lamp: ['grove', 'giantFern', 'mossBoulders'], call: ['fungus', 'podTower', 'columns'], tune: ['fungus', 'rootArch', 'podTower'], soot: ['ember', 'chimneys', 'bellows'], saucer: ['dusk', 'kiln', 'halfBell'], lens: ['sky', 'observatory', 'iceArch'], snow: ['sky', 'iceArch', 'mossBoulders'], hold: ['forest', 'bigShroom', 'stoneRing'], still: ['stone', 'bellTower', 'columns'], rise: ['forest', 'hollowTree', 'bigShroom'],
      e_blink: ['forest', 'bigShroom', 'hollowTree'], e_post: ['dusk', 'archBridge', 'pennants'], e_moro: ['mine', 'mossBoulders', 'trestle'], e_glove: ['sky', 'pennants', 'windmill'], e_bell: ['dusk', 'bellTower', 'halfBell'], e_simmer: ['grove', 'stumpTable', 'giantFern'], e_hush: ['forest', 'hollowTree', 'bigShroom'], e_lid: ['dusk', 'kiln', 'chimneys'], e_seat: ['forest', 'hollowTree', 'stoneRing'] };
    const backs = new Map(), BZ = 1.25; let pup = null, pupT = null;
    const sheet = (w, h) => { const q = document.createElement('canvas'); q.width = Math.ceil(w); q.height = Math.ceil(h); return q; };
    const paint = (x, art, W, H, u, z = 1) => { const im = art.im || art, hw = im.width, k = Math.min(hw / W, im.height / H) / z, a = W * k, b = H * k; x.drawImage(im, u * (hw - a), (im.height - b) * 0.6, a, b, 0, 0, W, H); };   // 배경 그림의 한 곳을 잘라 채움
    const TALL = new Set(['hollowTree', 'curtainArch']), fadeTop = (x, w, h) => { x.save(); x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.restore(); };   // 화면 위로 이어지는 나무는 꼭대기가 흐려짐
    function backdrop(pic, pal) {
      const id = pic + pal; const A = window.ART, [bg, l0, l1] = VIEW[pic] || VIEW.promise, im = A.painted[bg]; let q = backs.get(id); if (q && (q.im || !im)) return q; const C = PAPER[pal], r = A.rng('veil' + id), night = pal === 1; q = sheet(SW * BZ, SH * BZ); const x = q.getContext('2d'); x.scale(BZ, BZ);
      const g = x.createRadialGradient(SW * 0.52, SH * 0.36, 20, SW * 0.52, SH * 0.5, SW * 0.66); g.addColorStop(0, C.a); g.addColorStop(0.55, C.b); g.addColorStop(1, C.c); x.fillStyle = g; x.fillRect(0, 0, SW, SH);
      if (im) { const u = r(); x.save(); x.globalCompositeOperation = night ? 'overlay' : 'multiply'; x.globalAlpha = night ? 0.75 : pal ? 0.36 : 0.5; paint(x, im, SW, SH, u, 1.1); x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 0.6; paint(x, im, SW, SH, u, 1.1); x.globalCompositeOperation = 'color'; x.globalAlpha = 0.72; x.fillStyle = g; x.fillRect(0, 0, SW, SH); x.globalCompositeOperation = night ? 'screen' : 'soft-light'; x.globalAlpha = night ? 0.3 : 0.95; x.fillRect(0, 0, SW, SH); x.restore(); }
      const K = { s: mix(C.a, C.b, 0.5), b: mix(C.b, C.mid, 0.42), d: mix(C.b, C.mid, 0.66), l: mix(C.a, C.b, 0.3), l2: mix(C.a, C.b, 0.7), g: C.glow, q: [] };
      for (const [n, px, s, f] of [[l0, 104, 0.74, 1], [l1, 726, 0.82, -1]]) { const w = 540 * s, h = 410 * s, e = sheet(w * BZ, h * BZ), y = e.getContext('2d'); y.scale(BZ, BZ); y.translate(w / 2, h * 0.92); y.scale(s * f, s); K.q = []; A.LAND[n](y, K, r); y.setTransform(BZ, 0, 0, BZ, 0, 0); y.globalCompositeOperation = 'source-atop'; A.brushFill(y, 0, 0, w, h, 0.8, 0.8); const u = y.createLinearGradient(0, 0, 0, h); u.addColorStop(0, hexA(C.a, 0.45)); u.addColorStop(0.7, hexA(C.b, 0.06)); u.addColorStop(1, hexA(C.c, 0.3)); y.fillStyle = u; y.fillRect(0, 0, w, h); if (TALL.has(n)) fadeTop(y, w, h); x.globalAlpha = 0.5; x.drawImage(e, px - w / 2, GY + 8 - h * 0.92, w, h); x.globalAlpha = 1; e.width = 0; }
      A.brushFill(x, 0, 0, SW, SH, 0.26, 1.15); const v = x.createRadialGradient(SW / 2, SH * 0.45, SH * 0.5, SW / 2, SH / 2, SW * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, night ? 'rgba(2,4,18,0.6)' : 'rgba(60,20,6,0.5)'); x.fillStyle = v; x.fillRect(0, 0, SW, SH);
      q.im = !!im; backs.set(id, q); if (backs.size > 5) { const k = backs.keys().next().value; backs.get(k).width = 0; backs.delete(k); } return q;
    }
    // 인형 층: 따로 한 장에 그려 붓자국과 등불빛을 먹이고, 종이 두께만큼 그림자와 밝은 테두리를 둠. pal 막의 색(밝은 등불 · 달빛 · 새벽)
    function paper(pic, side, t, pal = pic.startsWith('e_') ? 2 : side) {
      const z = 1.5, P0 = PAPER[pal], out = G.ctx, W = Math.ceil(SW * z), H = Math.ceil(SH * z), night = pal === 1; out.drawImage(backdrop(pic, pal), 0, 0, SW, SH); if (!pup) { pup = sheet(W, H); pupT = sheet(W, H); }
      const x = pup.getContext('2d'), y = pupT.getContext('2d'), wc = c, wp = p; p = P0; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.setTransform(z, 0, 0, z, 0, 0);
      try { G.on(x, () => { c = G.ctx; c.save(); PIC[pic](t, side); c.restore(); }); } finally { c = wc; p = wp; }
      x.setTransform(z, 0, 0, z, 0, 0); x.globalCompositeOperation = 'source-atop'; window.ART.brushFill(x, 0, 0, SW, SH, 0.34, 0.62); const g = x.createLinearGradient(0, 30, 0, SH); g.addColorStop(0, hexA(P0.glow, 0.16)); g.addColorStop(0.5, hexA(P0.hot, night ? 0.02 : 0.08)); g.addColorStop(1, night ? 'rgba(8,12,44,0.5)' : 'rgba(20,4,10,0.35)'); x.fillStyle = g; x.fillRect(0, 0, SW, SH);
      const tint = (col, dx, dy, a) => { y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'copy'; y.drawImage(pup, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, W, H); out.save(); out.globalAlpha *= a; out.drawImage(pupT, dx, dy, SW, SH); out.restore(); };
      tint(night ? '#04081e' : '#4a1c10', 4, 5, 0.34); tint(night ? '#ffffff' : P0.a, -1.2, -1.2, 0.5); out.drawImage(pup, 0, 0, SW, SH);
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
    // 상자 없는 글자 단추 (src/ui.js). 터치에서도 넉넉히 눌리게 자리는 그대로
    function tapButton(label, x, y, w, act, mat) { center(label, x + w / 2, y + 23, 17, mat ? INKS.fg : BONE, G.DISPLAY); G.zone(x, y - 4, w, 42, act); }
    // 기록장은 종이라 글이 먹색이다. 어둠 위에서 쓰는 색을 넘겨도 종이에 맞는 먹으로 바뀜
    const INKS = window.UIK.INK, inkOf = window.UIK.inkOf;
    function drawTalk(t) {
      const D = talk, c = G.ctx, line = D.lines[D.i]; if (!line) return;
      const x = 48, y = 372, w = 864, h = 154, letter = !!line.w, full = D.n >= line.text.length, sp = !full && !letter ? Math.abs(sw(t, 17)) : 0;
      const g = c.createLinearGradient(0, 330, 0, 430); g.addColorStop(0, 'rgba(3,7,9,0)'); g.addColorStop(1, 'rgba(3,7,9,0.97)'); c.save(); c.globalAlpha = ez(D.t / 0.3); c.fillStyle = g; c.fillRect(0, 330, W0, 210); c.restore();
      c.save(); c.translate(x + 82, y + 84); G.draw.halo(92, letter ? '#7a94c4' : '#6fae98', 0.4); c.restore();   // 틀 없이, 말하는 이가 어둠 속에 서 있음
      if (letter) { c.save(); c.translate(x + 82, y + 76); c.scale(4.6, 4.6); CHARM.letters(t); c.restore(); } else if (D.who) { const k = facts(); c.save(); c.beginPath(); c.rect(x - 48, 0, 236, H0); c.clip(); big(D.who, x + 82 + FACE[D.who][1], y + 124 + FACE[D.who][2], FACE[D.who][0], 1, t, { ...stateOf(D.who, k, D.npc), talk: sp, bow: D.who === 'post' ? Math.max(0, sw(D.t, 1.7)) * 0.7 : 0, ride: false }); c.restore(); }
      const name = tr(letter ? LETTERS[line.w].to : WHO[D.who].name); c.textAlign = 'left'; const zk = Math.min(1.3, G.textScale()), ny = y + 40 - (zk - 1) * 26; c.font = `${24 * Math.min(1.15, zk)}px ${G.DISPLAY}`; c.fillStyle = BONE; c.fillText(name, x + 164, ny); const nw = c.measureText(name).width; if (!letter) { c.font = `${14 * zk}px ${G.FONT}`; c.fillStyle = 'rgba(236,228,204,0.8)'; c.fillText(tr(WHO[D.who].kind), x + 178 + nw, ny - 1, 300); }
      const face0 = letter ? G.DISPLAY : G.FONT, key0 = line.text + G.textScale(); if (D.wrapKey !== key0) { D.wrapKey = key0; D.size = fit(line.text, letter ? 25 : 23, face0, 660, z => z > 27 ? 2 : 3); c.font = `${D.size}px ${face0}`; D.wrapped = G.wrap(line.text, 660); } c.font = `${D.size}px ${face0}`; const lh0 = D.wrapped.length > 2 ? 33 : Math.max(33, D.size * 1.36);
      let left = Math.floor(D.n); c.fillStyle = letter ? '#fff3d8' : '#fbf6e6'; D.wrapped.forEach((s, i) => { if (left > 0) c.fillText(s.slice(0, left), x + 164, y + (D.wrapped.length > 2 ? 72 : 78) + i * lh0); left -= s.length + 1; });
      if (full && !asking()) { c.save(); c.translate(x + w - 38, y + h - 30 + sw(t, 5) * 2.4); poly([[-8, -4], [8, -4], [0, 7]])(); c.fillStyle = GOLD; c.fill(); c.restore(); }
      if (asking()) {
        const n = D.ask.length, U = window.UIK, bh = 44, by = y - 14 - n * (bh + 8); c.font = `22px ${G.DISPLAY}`; const bw = Math.min(520, Math.max(...D.ask.map(a => c.measureText(tr(a)).width)) + 70), bx = x + w - bw;
        U.pool(bx - 10, by - 6, bw + 20, n * (bh + 8) + 12, 0.95);
        D.ask.forEach((a, i) => { const yy = by + i * (bh + 8), sel = i === D.sel; U.word(tr(a), bx + 40, yy + 30, { size: 22, on: sel, max: bw - 60, act: null }); G.zone(bx, yy, bw, bh, () => { talk && asking() && choose(i); }, () => { if (talk && talk.sel !== i) { talk.sel = i; G.snd('tick'); } }); });
        if (!G.TOUCH) G.hints([[G.sys('move'), tr(UI.pick)], [G.sys('ok'), tr(UI.ok)]], x + w - 126, y + 32, DIM);
      } else { if (G.TOUCH) tapButton(tr(UI.skip), x + w - 124, y + 16, 104, skipTalk); else G.hints([[G.lab('jump'), tr(UI.next)], [G.lab('dash'), tr(UI.skip)]], x + w - 126, y + 32, DIM); G.zone(0, 0, W0, H0, advance); }
    }
    function dark(a = 1) { const c = G.ctx; c.fillStyle = `rgba(5,8,11,${a})`; c.fillRect(0, 0, W0, H0); }
    function drawMem(t) {
      const o = scene, m = o.m, c = G.ctx, open = ez(o.t0 = Math.max(o.t0 || 0, o.t / 0.5)); dark(open);
      c.save(); c.globalAlpha = open; theatre(m.id, o.side, o.t + (o.side ? 2 : 0), SX, SY, 1, o.flipT);
      const lines = m[o.side ? 'shade' : 'light'], n = memShown();
      c.textAlign = 'left'; c.font = `17px ${G.DISPLAY}`; c.fillStyle = BONE; c.fillText(tr(m.title), SX + 6, SY - 10); c.textAlign = 'right'; c.font = `14px ${G.FONT}`; c.fillStyle = o.side ? '#b9c4ff' : '#ffdf9a'; if (G.S.shade) c.fillText(tr(o.side ? UI.shade : UI.light), SX + SW - 6, SY - 11);
      lines.forEach((s, i) => { if (i >= n) return; c.save(); c.globalAlpha = open * cl((o.t - 0.5 - i * 1.7) / 0.6); center(tr(s), W0 / 2, 432 + i * 38, fit(tr(s), 24, G.DISPLAY, 880, () => 1, 1.2), o.side ? '#dfe6ff' : '#fff3d8', G.DISPLAY); c.restore(); });
      c.restore(); const y = 524;
      if (G.TOUCH) { if (G.S.shade) tapButton(tr(UI.flip), W0 / 2 - 100, 494, 200, flipMem); tapButton(tr(UI.close), SX + SW - 90, 494, 90, closeScene); } else G.hints([[G.lab('jump'), tr(o.t < 2.4 ? UI.next : UI.close)], ...(G.S.shade ? [[G.lab('shade'), tr(UI.flip)]] : [])], W0 / 2, y, DIM);
      G.zone(0, 0, W0, H0, memNext);
    }
    function drawIntro(t) {
      const o = scene, k = o.cards[o.i], c = G.ctx, D = CARD(o), a = cl(o.t / 0.45) * cl((D - o.t) / 0.4); dark(1); c.save(); c.globalAlpha = a; theatre(k.pic, 0, o.t + 0.6); c.globalAlpha = a * cl((o.t - 0.35) / 0.5); center(tr(k.text), W0 / 2, 452, 28, '#fff3d8', G.DISPLAY, 860); c.restore();
      skipHint();
    }
    function skipHint() { if (slow(scene)) { const o = scene.cards[scene.i] || {}; endHint(hold / HOLD, skipAll, o.dawn != null || o.far != null ? 16 : 494); } else if (G.TOUCH) tapButton(tr(UI.skip), W0 - 128, 494, 108, skipAll); else G.hints([[G.lab('jump'), tr(UI.next)], [G.lab('dash'), tr(UI.skip)]], W0 - 130, 520, DIM); G.zone(0, 0, W0, H0, () => { if (scene && scene.t > 0.25) nextCard(); }); }
    // 결말에서 쓰는 안내: 누르면 다음, 꾹 누르면 건너뛰기. u는 누르고 있은 만큼 0~1
    function endHint(u, act, y = 16) { const c = G.ctx; if (G.TOUCH) return tapButton(tr(UI.skip), W0 - 128, y, 108, act); G.hints([[G.lab('jump'), tr(UI.next)], [G.lab('dash'), tr(UI.hold)]], W0 - 160, 524, DIM); if (u > 0) { c.fillStyle = 'rgba(236,228,204,0.2)'; c.fillRect(W0 - 270, 536, 220, 3); c.fillStyle = GOLD; c.fillRect(W0 - 270, 536, 220 * cl(u), 3); } }
    // 뒷이야기: 만난 이들이 그림자극으로 하나씩, 기억을 모았으면 마중 장면
    // ── 마중의 무대: 게임 배경 그림·풍경 조각·붓자국으로 한 번 칠해 둔 새벽 숲 두 장 (먼 하늘 / 가까운 숲) ──
    let stageArt = null;
    function dawnArt() {
      const A = window.ART, im = A.painted.forest || A.painted.grove; if (stageArt && (stageArt.im || !im)) return stageArt; const r = A.rng('dawn'), Z = 0.75, W1 = 1120, W2 = 1760;
      const far = sheet(W1 * Z, H0 * Z), x = far.getContext('2d'); x.scale(Z, Z); let g = x.createLinearGradient(0, 0, 0, H0); for (const [u, v] of [[0, '#33507e'], [0.34, '#8a82a6'], [0.56, '#f0ac84'], [0.72, '#ffdca4'], [1, '#ffe9c0']]) g.addColorStop(u, v); x.fillStyle = g; x.fillRect(0, 0, W1, H0);
      if (im) { x.save(); x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 0.7; paint(x, im, W1, H0, 0.5); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.2; paint(x, im, W1, H0, 0.2, 1.3); x.restore(); }
      x.lineCap = 'round'; for (let i = 0; i < 90; i++) { const y = 30 + r() * 300, w = 60 + r() * 220, a = 0.05 + r() * 0.12; x.strokeStyle = hexA(r() < 0.6 ? '#ffe2bc' : '#5a5c8c', a); x.lineWidth = 3 + r() * 11; const q = r() * W1; x.beginPath(); x.moveTo(q - w, y); x.bezierCurveTo(q - w * 0.3, y - 12 - r() * 10, q + w * 0.3, y + 8, q + w, y - 6); x.stroke(); }   // 붓으로 그은 구름
      A.brushFill(x, 0, 0, W1, H0, 0.16, 1.5);
      const rid = (c, w, y, a, q, col, lit) => { c.beginPath(); c.moveTo(-10, H0 + 10); for (let u = -10; u <= w + 10; u += 18) c.lineTo(u, y + Math.sin(u * 0.0072 + q) * a + Math.sin(u * 0.021 + q * 2) * a * 0.34); c.lineTo(w + 10, H0 + 10); c.closePath(); const v = c.createLinearGradient(0, y - a, 0, y + 170); v.addColorStop(0, col); v.addColorStop(1, lit); c.fillStyle = v; c.fill(); };
      const land = (c, name, px, y, s, f, b, haze) => { const w = 560 * s, h = 430 * s, e = sheet(w * Z, h * Z), q = e.getContext('2d'); q.scale(Z, Z); q.translate(w / 2, h * 0.92); q.scale(s * f, s); A.LAND[name](q, { b, d: mix(b, '#141c30', 0.4), l: mix(b, '#ffd8a0', 0.6), l2: mix(b, '#ffd8a0', 0.3), g: '#ffe6b0', s: mix(b, '#ffd8a0', 0.2), q: [] }, r); q.setTransform(Z, 0, 0, Z, 0, 0); q.globalCompositeOperation = 'source-atop'; A.brushFill(q, 0, 0, w, h, 0.55, 0.9); const v = q.createLinearGradient(0, h * 0.2, 0, h * 0.92); v.addColorStop(0, hexA('#ffd9a6', haze * 0.4)); v.addColorStop(1, hexA('#ffe2b4', haze)); q.fillStyle = v; q.fillRect(0, 0, w, h); if (TALL.has(name)) fadeTop(q, w, h); c.drawImage(e, px - w / 2, y - h * 0.92, w, h); e.width = 0; };
      rid(x, W1, 318, 26, 1, '#9c88a0', '#f4c49c'); for (const [n, px, s, f] of [['bigShroom', 250, 0.3, 1], ['hollowTree', 470, 0.34, -1], ['bellTower', 700, 0.36, 1], ['windmill', 930, 0.32, -1]]) land(x, n, px, 336, s, f, '#8c7c98', 0.42); rid(x, W1, 356, 18, 4, '#77769a', '#e8b89a'); A.brushFill(x, 0, 280, W1, 260, 0.3, 1);
      const mid = sheet(W2 * Z, H0 * Z), m = mid.getContext('2d'); m.scale(Z, Z); for (const [n, px, s, f] of [['hollowTree', 120, 0.72, 1], ['bigShroom', 420, 0.56, -1], ['stoneRing', 760, 0.5, 1], ['giantFern', 1000, 0.5, 1], ['bigShroom', 1280, 0.5, 1], ['rootArch', 1560, 0.55, -1]]) land(m, n, px, 424, s, f, '#4c5a78', 0.3); rid(m, W2, 404, 13, 2, '#435a6c', '#7c8088'); m.globalCompositeOperation = 'source-atop'; A.brushFill(m, 0, 60, W2, 480, 0.3, 1);
      return stageArt = { far, mid, W1, W2, im: !!im };
    }
    // k 0 새벽 → 1 아침, pan 옆으로 흐른 거리, (sx, sy) 해
    function drawStage(t, k, pan = 0, sx = 480, sy = 300) {
      const c = G.ctx, A = window.ART, S = dawnArt(), glow = A.glowSprite('#ffe6ae'); c.drawImage(S.far, -Math.min(S.W1 - W0, 40 + pan * 0.09), 0, S.W1, H0); c.save(); c.globalCompositeOperation = 'lighter'; const R = 330 + 14 * sw(t, 0.6); c.globalAlpha = 0.3 + 0.2 * k; c.drawImage(glow, sx - R, sy - R, R * 2, R * 2); c.globalAlpha = 0.45; c.drawImage(A.glowSprite('#fff0c8'), sx - 74, sy - 74, 148, 148); c.restore(); dots('#fffbea', [[sx, sy, 25]]);
      c.drawImage(S.mid, -Math.min(S.W2 - W0, 20 + pan * 0.55), 0, S.W2, H0); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { c.save(); c.translate(sx, sy); c.rotate(0.5 + i * 0.52 + sw(t, 0.13, i) * 0.06); c.globalAlpha = (0.1 + 0.05 * sw(t, 0.5, i * 1.7)) * (0.5 + k * 0.5); const g = c.createLinearGradient(0, 0, 640, 0); g.addColorStop(0, 'rgba(255,232,180,0.9)'); g.addColorStop(1, 'rgba(255,232,180,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -5); c.lineTo(640, -62); c.lineTo(640, 62); c.lineTo(0, 5); c.closePath(); c.fill(); c.restore(); } c.restore();   // 해에서 퍼지는 빛줄기
      if (k < 1) { c.fillStyle = `rgba(24,28,66,${0.5 * (1 - k)})`; c.fillRect(0, 0, W0, H0); }
    }
    function motesUp(t, n, a = 0.8) { const c = G.ctx, g = window.ART.glowSprite('#fff0bc'); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const u = (rnd(i + 5) + t * (0.02 + rnd(i) * 0.03)) % 1, x = (rnd(i + 70) * 1000 + sw(t, 0.5, i) * 26) % 1000 - 20, r = 3 + rnd(i + 33) * 6; c.globalAlpha = Math.max(0, a * Math.sin(u * Math.PI) * (0.5 + 0.5 * sw(t, 1.7, i * 2))); if (c.globalAlpha > 0.02) c.drawImage(g, x - r, 520 - u * 440 - r, r * 2, r * 2); } c.restore(); }
    function flowers(list, gy, t, k = 1) { for (const [x, h, col] of list) { const s = sw(t, 1.3, x) * 2.4, y = gy(x), pet = (c1, r) => { for (let j = 0; j < 5; j++) { const a = j / 5 * 6.28 + 0.4 + s * 0.05; dots(c1, [[x + s + Math.cos(a) * 3.6 * k, y - h + Math.sin(a) * 3.6 * k, r * k]]); } }; limb([[x, y + 3], [x - 1, y - h * 0.5], [x + s, y - h]], 1.6 * k, '#4f8f5e'); mass(poly([[x, y - 3], [x - 7 * k, y - 9 * k, x - 10 * k, y - 4], [x - 4 * k, y - 1, x, y - 3]]), '#6fae72', x - 10, y - 9, 10, 8, { lw: 1, s: 0.7 }); pet(INK, 3.1); pet(col, 2.4); dots('#ffe28a', [[x + s, y - h, 1.8 * k]]); } }
    function drawEpi(t) {
      const o = scene, k = o.cards[o.i], c = G.ctx, D = CARD(o), a = cl(o.t / 0.6) * cl((D - o.t) / 0.45);
      if (k.dawn == null && k.far == null) {   // 만난 이들: 새벽빛이 드는 그림자극 한 장씩
        dark(1); c.save(); c.globalAlpha = a; theatre(k.who ? 'e_' + k.who : 'e_seat', k.yes ? 1 : 0, o.t + 0.6); c.globalAlpha = a * cl((o.t - 0.3) / 0.5); center(tr(k.text), W0 / 2, 446, fit(tr(k.text), 27, G.DISPLAY, 820, () => 2, 1.1), '#fff3d8', G.DISPLAY, 820); c.restore(); return skipHint();
      }
      if (k.dawn != null) drawDawn(t, k.dawn, o.t); else drawFar(t, k.far, o.t);
      const g = c.createLinearGradient(0, 456, 0, H0); g.addColorStop(0, 'rgba(24,18,32,0)'); g.addColorStop(0.42, 'rgba(24,18,32,0.72)'); g.addColorStop(1, 'rgba(16,12,24,0.92)'); c.fillStyle = g; c.fillRect(0, 456, W0, H0 - 456);   // 글은 발밑의 흙 위에
      c.save(); c.globalAlpha = a; center(tr(k.text), W0 / 2, 500, fit(tr(k.text), k.dawn === 3 ? 30 : 26, G.DISPLAY, 880, () => 1, 1.1), k.dawn === 3 ? '#fff0b4' : '#fffaf0', G.DISPLAY); c.restore();
      const first = !o.i || o.cards[o.i - 1].dawn == null && o.cards[o.i - 1].far == null, f = first ? cl(1 - o.t / 0.9) : 0; if (f > 0) { c.fillStyle = `rgba(255,246,225,${f})`; c.fillRect(0, 0, W0, H0); } skipHint();
    }
    function warmth(k) { const c = G.ctx, g = c.createLinearGradient(0, 400, 0, H0); g.addColorStop(0, `rgba(255,206,140,${0.22 * k})`); g.addColorStop(1, 'rgba(255,206,140,0)'); c.fillStyle = g; c.fillRect(0, 400, W0, 140); }   // 땅에 앉은 아침 빛

    // ── 아이: 게임 속 인물과 같은 외곽선·명암으로. 발밑(또는 무릎)이 원점, 오른쪽을 봄 ──
    const COAT = '#4aa58e', HAIR = '#7a4630', SKIN = '#f6cda8', CREAM = '#fff0d2', LEATHER = '#c98a4e';
    function boot(x, y, k, col, tip = 0) {   // 코가 둥근 가죽 장화 한 짝
      const c = G.ctx; c.save(); c.translate(x, y); c.scale(k, k); c.rotate(-tip);
      mass(poly([[-9, -26], [9, -27], [10, -13, 15, -11], [29, -8, 30, -1], [30, 1, 27, 1], [-10, 1], [-12, -10, -9, -26]]), col, -11, -27, 41, 28, { lw: 1.7, s: 3.4 }); mass(poly([[-11, -2], [30, -2], [31, 3, 27, 3.4], [-9, 3.4], [-12, 3, -11, -2]]), '#5e3626', -11, -2, 42, 6, { lw: 1.4, s: 1 });
      mass(poly([[-11, -32], [0, -35, 11, -32.6], [12, -25, 10, -23.4], [0, -21, -11, -23], [-13, -27, -11, -32]]), CREAM, -12, -34, 24, 12, { lw: 1.5, s: 2 }); strokes(CREAM, 1.5, () => { for (const d of [0, 5, 10]) { c.moveTo(5 + d * 0.9, -20 + d); c.lineTo(11 + d * 0.9, -17.6 + d * 0.8); } }); strokes('rgba(255,236,200,0.5)', 1.3, () => { c.moveTo(18, -6.4); c.quadraticCurveTo(24, -5, 26, -2.4); }); c.restore();
    }
    // 장갑 낀 손(손목이 원점, 아래로 뻗음). bare면 맨손
    function handAt(x, y, a, k, bare) { const c = G.ctx; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); if (bare) { mass(poly([[-4, -2], [4, -2], [6.4, 5, 4.4, 9], [3, 13.6, 0.8, 11.4], [-1.4, 14.4, -2.8, 11], [-6, 11, -5.4, 5], [-4, -2]]), SKIN, -6, -2, 12, 16, { lw: 1.4, s: 1.6 }); limb([[4.4, 2.6], [7.4, 5], [6.8, 8.4]], 2.2, SKIN); strokes('rgba(150,80,60,0.5)', 0.8, () => { c.moveTo(-1.8, 7); c.lineTo(-2, 10.6); c.moveTo(1.4, 7); c.lineTo(1.6, 10.8); }); } else { mass(poly([[-6, 0], [6, 0], [8.6, 7, 6.6, 12], [4.6, 18, 1.6, 15], [-1.2, 19, -3.4, 15], [-8, 15.4, -7.4, 8], [-6, 0]]), LEATHER, -8, 0, 16, 18, { lw: 1.6, s: 2.2 }); limb([[6, 4], [10.4, 7], [9.8, 11.6]], 3.4, LEATHER); mass(poly([[-7.6, -4.4], [7.6, -4.4], [7.2, 2], [-7.2, 2]]), '#a8683a', -7.6, -4.4, 15, 6.4, { lw: 1.4, s: 1.2 }); strokes('rgba(90,44,20,0.5)', 0.9, () => { c.moveTo(-2, 9); c.lineTo(-2.4, 14); c.moveTo(2, 9); c.lineTo(2.2, 13.6); }); } c.restore(); }
    // 모자를 되찾은 아이: 한쪽 무릎을 꿇고 두 손을 내밂. near 0→1 손이 모자에 닿음
    function kneel(t, near) {
      const c = G.ctx, br = sw(t, 1.6) * 0.8, wd = sw(t, 1.9) * 2;
      boot(-25, 0, 0.72, '#a8523e'); mass(poly([[-30, -4], [-34, -16, -16, -22], [6, -20], [10, -6, 2, 0], [-20, 1, -30, -4]]), '#5d4c6c', -32, -22, 42, 23, { lw: 1.6, s: 3 });
      mass(poly([[-6, -24], [18, -27], [25, -24, 24, -15], [21, -7, 21, -5], [10, -5], [9, -14, -4, -12]]), '#6d5a78', -6, -27, 31, 22, { lw: 1.6, s: 3 }); boot(14, 0, 0.74, '#cf6a4c');
      const hx = 37 + near * 6, hy = -21 - near * 1.5; mass(poly([[8, -45 + br], [20, -44 + br, 32, -28], [hx - 3, hy - 4], [hx - 6, hy + 5], [24, -20, 6, -30 + br]]), '#3d8c78', 6, -45, 32, 26, { lw: 1.6, s: 2.6 }); handAt(hx - 3, hy - 0.5, -1.2, 0.86, true);   // 뒤쪽 팔 (맨손)
      // 외투: 뒤로 끌리는 자락이 바람에 들썩임
      mass(poly([[-7, -52 + br], [4, -57 + br, 13, -51 + br], [21, -42 + br, 21, -30], [22, -21, 17, -15], [6, -9, -4, -10], [-18, -6, -34 - wd, -5 - Math.abs(wd) * 0.6], [-31, -18, -24, -28], [-19, -46, -7, -52 + br]]), COAT, -34, -56, 56, 50, { lw: 1.9, s: 5.4 });
      strokes('rgba(12,58,54,0.42)', 1.3, () => { c.moveTo(-7, -42 + br); c.quadraticCurveTo(-13, -26, -25 - wd * 0.6, -8); c.moveTo(1, -38 + br); c.quadraticCurveTo(-2, -24, -10 - wd * 0.3, -9.6); c.moveTo(14, -38 + br); c.quadraticCurveTo(15, -26, 9, -13); }); strokes(CREAM, 2, () => { c.moveTo(-32 - wd, -7.6 - Math.abs(wd) * 0.6); c.quadraticCurveTo(-18, -9, -4, -12.6); c.quadraticCurveTo(8, -12, 16, -17.6); }); dots(CREAM, [[12, -42 + br, 1.7], [15, -34 + br * 0.6, 1.7]]);
      mass(poly([[-9, -54 + br], [-22, -55 + wd, -31, -48 + wd * 1.6], [-27, -44 + wd, -21, -47 + wd], [-16, -46, -6, -48 + br]]), '#f2c35b', -31, -55, 25, 11, { lw: 1.5, s: 1.8 });   // 목도리
      c.save(); c.translate(5, -70 + br * 1.3); c.rotate(0.13 + near * 0.05);
      mass(poly([[-15, 1], [-20, -13, -9, -20], [2, -26, 13, -18], [20, -10, 17, 1], [14, 12, 2, 13], [-12, 13, -15, 1]]), HAIR, -18, -23, 38, 36, { lw: 1.8, s: 4 });
      mass(poly([[-5, -4], [0, -11, 9, -10], [17, -8, 16.6, 1], [17, 6, 14.6, 9], [9, 14.6, 2, 13], [-7, 11, -5, -4]]), SKIN, -6, -11, 23, 25, { lw: 1.4, s: 2.6 });
      mass(poly([[-9, -14], [2, -22, 13, -15.6], [19, -9, 17, -4], [13, -9.4, 9.4, -9.6], [9.8, -5, 6, -3], [4, -8, 1.6, -8.6], [0, -2, -4.4, 1], [-11, -4, -9, -14]]), '#8d5438', -10, -20, 29, 21, { lw: 1.4, s: 2.8 });
      for (const [x, y, a, l] of [[-8, -17, -0.95, 9], [-2, -20, -0.35, 10], [5, -20, 0.5, 8]]) { c.save(); c.translate(x, y + 3); c.rotate(a + sw(t, 2.1, x) * 0.09); mass(poly([[-4.4, 1], [-5, -l * 0.6, -1, -l], [3, -l * 1.15, 5, -l * 0.7], [1.6, -l * 0.6, 4.4, 1]]), '#8d5438', -4, -l, 9, l, { lw: 1.3, s: 1 }); c.restore(); }   // 모자에 눌려 있다 솟은 머리
      mass(ell(-4.4, 1.8, 3, 3.8), SKIN, -7, -2, 6, 8, { lw: 1.2, s: 1 });
      strokes('#4a2418', 1.7, () => { for (const x of [5, 12.8]) { c.moveTo(x - 2.6, 1.8); c.quadraticCurveTo(x, -1.6, x + 2.6, 1.6); } }); strokes('#8a4a34', 1.2, () => { c.moveTo(2.8, -4.6); c.quadraticCurveTo(5, -6.4, 7.4, -5.2); c.moveTo(11, -5.4); c.quadraticCurveTo(13, -6.4, 15, -4.8); }); dots('rgba(255,120,96,0.45)', [[3.4, 5.6, 2.8, 0.7], [14, 5.4, 2.4, 0.7]]); mass(poly([[6.6, 6.4], [9.4, 7.6, 12, 6.2], [11.4, 10, 9.2, 10], [7.2, 9.8, 6.6, 6.4]]), '#a8483e', 6, 6, 6, 4, { lw: 1, s: 0.6 }); dots('#bfe8ff', [[3.4, 4 + ((t * 0.5) % 1) * 5, 1.1 * Math.sin(((t * 0.5) % 1) * Math.PI)]]);   // 웃으며 맺힌 눈물 한 방울
      c.restore();
      mass(poly([[-9, -53 + br], [2, -48 + br, 14, -53 + br], [18, -49 + br, 13, -45 + br], [2, -41 + br, -9, -46 + br], [-13, -50 + br, -9, -53 + br]]), '#f2c35b', -11, -53, 28, 11, { lw: 1.5, s: 1.8 });
      // 앞쪽 팔 (장갑): 모자 위로
      const gx = 34 + near * 13, gy = -47 + near * 6 - Math.sin(near * 3.14) * 8; mass(poly([[-3, -47 + br], [9, -48 + br, 22, -44 + br * 0.5], [gx - 2, gy - 6], [gx + 2, gy + 5], [20, -31, 2, -31 + br], [-8, -37, -3, -47 + br]]), '#57b59c', -5, -50, 46, 20, { lw: 1.8, s: 3 }); handAt(gx - 1, gy - 0.4, -1.5 + near * 0.55, 1, false);
    }
    const kidSheet = {};   // 큰 아이 그림: 화면마다 새로 칠하면 느려서, 종이에 1초에 열다섯 번만 그려 두고 옮겨 붙임. up은 발밑에서 그림 가운데까지
    function onSprite(x, y, k, size, up, face, t, f) {
      const c = G.ctx, R = Math.round(Math.min(c.getTransform().a * k, 3.4) * 5) / 5, w = Math.ceil(size * 2 * R), n = Math.floor(t * 15); let s = kidSheet[size]; if (!s || s.q.width !== w) s = kidSheet[size] = { q: sheet(w, w), n: null };
      if (s.n !== n) { s.n = n; const q = s.q.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, w); q.setTransform(R, 0, 0, R, size * R, size * R); G.on(q, () => litSprite(0, 0, size, 14, () => { G.ctx.translate(0, up); G.flip(face); G.ctx.scale(face, 1); f(); }, null, { wash: 0.3, dab: 0.8, rim: '#fff0c4' })); }
      c.drawImage(s.q, x - size * k, y - (up + size) * k, w / R * k, w / R * k);
    }
    // 길 위의 다섯: 언덕 위 역광 (짧은 마중에서는 아이도 여기에)
    function company(x, y, k, t, o = {}) { const was = p, wc = c; p = { ...PAPER[0], ink: '#2e2c48' }; c = G.ctx; SIX.forEach((v, i) => fig(v, x + i * 46 * k, y + Math.sin(i * 1.7) * 3 * k, k, t + i * 0.4, { stick: false, face: -1, walk: o.walk })); if (o.kid) fig('kid', x - 50 * k, y + 4 * k, k * 1.1, t, { stick: false, face: -1, bare: true, dark: true, wave: true }); p = was; c = wc; }
    function backGlow(x, y, w, h, a) { const c = G.ctx; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(window.ART.glowSprite('#ffe6ae'), x, y, w, h); c.restore(); }
    function drawFar(t, i, q) {   // 짧은 마중: 길 끝, 빛 속에서 손을 흔드는 아이
      const e = i * 4.6 + q, c = G.ctx, z = 1 + ez(e / 9) * 0.14; drawStage(t, 0.75 + 0.05 * i, 700, 640, 300); c.save(); c.translate(640, 340); c.scale(z, z); c.translate(-640, -340); company(690, 412, 0.8, t, { kid: 1 }); c.restore(); backGlow(490, 190, 330, 290, 0.4);
      const gy = x => 440 - Math.max(0, x - 300) * 0.03 + Math.sin(x * 0.011 + 0.6) * 7; G.stageGround(gy, -12, 972, t, 5); warmth(0.7); for (const [x, k, l] of [[60, 1.8, -2], [104, 1.1, 1], [900, 1.6, 1]]) G.stageShroom(x, gy(x), k, 1, t, l); G.stageHero(270, gy(270) + 1, 2.3, 1, 'stand', t, { blur: 12, rim: 'rgba(255,244,205,0.8)' }); if (facts().q('glow') === 2) big('blink', 206, gy(206) - 46, 1.5, 1, t, { lamp: 1 }); motesUp(t, 34);
    }
    // 마중: ① 의자의 나그네, 아침 해에 그림자가 늘어남 ② 그림자가 길을 따라감 ③ 그 끝의 신발 ④ 모자를 되찾은 아이
    function drawDawn(t, i, q) {
      const c = G.ctx, e = i * 4.6 + q;
      if (i < 2) {
        const pan = ez((e - 3.4) / 5.6) * 1010, gy = x => 430 + Math.sin(x * 0.006 + 0.6) * 9 + Math.sin(x * 0.031) * 2, HX = 420, len = ez((e - 0.6) / 8.4) * 1330 + 70; drawStage(t, cl(0.35 + e / 12), pan, 170 - pan * 0.05, 322 - 40 * cl(e / 14)); c.save(); c.translate(-pan, 0); const x0 = Math.floor(pan / 12) * 12 - 24; G.stageGround(gy, x0, x0 + 1020, t, 3);
        for (const [x, k, l] of [[96, 1.8, -2], [150, 1.2, 1], [620, 1.6, 2], [660, 1, -1], [930, 2, -2], [1180, 1.3, 1], [1230, 1.8, 2], [1560, 1.4, -1], [1700, 2, 1]]) if (x > pan - 60 && x < pan + 1020) G.stageShroom(x, gy(x), k, 1, t, l);
        shadowTo(gy, HX, HX + len, 1); flowers([[560, 22, '#ff9a80'], [590, 16, '#fff3d8'], [1040, 24, '#ffd86a'], [1072, 17, '#ff9a80'], [1420, 22, '#fff3d8'], [1450, 28, '#ffd86a']].filter(([x]) => x > pan - 30 && x < pan + 990), gy, t);
        if (pan < 700) { c.save(); c.translate(HX, gy(HX) + 1); c.scale(2, 2); G.drawRest({ x: -22, y: -14, w: 44 }, t); c.restore(); G.stageHero(HX, gy(HX) + 1, 2, 1, 'sit', t, { sit: 1, sx: -8, blur: 12, rim: 'rgba(255,244,205,0.8)' }); big('blink', HX - 74, gy(HX) - 40, 1.5, 1, t, { lamp: 1 }); }
        c.restore(); warmth(0.6); motesUp(t, 26); return;
      }
      if (i === 2) {   // 신발: 땅 가까이에서. 외투 자락이 숨에 맞춰 흔들리고, 그림자의 갓이 발끝에 닿음
        const gy = x => 424 + Math.sin(x * 0.005 + 1) * 6, z = 1 + ez(q / 4.6) * 0.05, br = sw(t, 1.6), wd = sw(t, 1.9) * 3; drawStage(t, 0.9, 900, 120, 290); c.save(); c.translate(560, 430); c.scale(z, z); c.translate(-560, -430); G.stageGround(gy, -40, 1000, t, 9); shadowTo(gy, -30, 380 + ez(q / 1.6) * 92, 2.5);
        onSprite(630, gy(630) + 9, 2.5, 110, 90, -1, t, () => {
          const g = G.ctx, tap = Math.max(0, sw(t, 2.2)) * 0.05; boot(-23, 0, 1.12, '#a8523e'); mass(poly([[-35, -34], [-11, -34], [-9, -80], [-37, -80]]), '#5d4c6c', -36, -80, 27, 46, { lw: 1.7, s: 3.6 }); boot(16, 1, 1.2, '#cf6a4c', tap); mass(poly([[4, -36], [29, -36], [31, -84], [2, -84]]), '#6d5a78', 3, -84, 28, 48, { lw: 1.7, s: 3.8 });
          mass(poly([[-44 - wd, -58 - br], [-24, -51, -4, -54 + br], [18, -50, 43 - wd * 0.4, -58], [45, -92, 38, -182], [-36, -182], [-44, -92, -44 - wd, -58 - br]]), COAT, -46, -182, 90, 132, { lw: 2, s: 7 }); strokes('rgba(12,58,54,0.42)', 1.6, () => { for (const [a, b] of [[-26, -30], [-6, -8], [14, 17], [30, 33]]) { g.moveTo(a * 0.8, -176); g.quadraticCurveTo(a, -90, b - wd * 0.5, -57); } }); strokes(CREAM, 2.6, () => { g.moveTo(-42 - wd, -62 - br); g.quadraticCurveTo(-24, -55.6, -4, -58 + br); g.quadraticCurveTo(18, -54, 41 - wd * 0.4, -62); });
          mass(poly([[18, -182], [36, -182], [47, -120, 45, -92], [32, -90], [30, -120, 18, -182]]), '#57b59c', 18, -182, 29, 92, { lw: 1.8, s: 3 }); handAt(38.6, -88 + br * 0.4, -0.06 + sw(t, 1.2) * 0.04, 1.12, false);
        });
        flowers([[446, 30, '#ff9a80'], [476, 20, '#fff3d8'], [742, 34, '#ffd86a'], [776, 24, '#ff9a80'], [806, 30, '#fff3d8'], [90, 26, '#ffd86a'], [130, 18, '#fff3d8']], gy, t, 1.5); c.restore(); warmth(0.9); motesUp(t, 30); return;
      }
      const near = ez((q - 0.5) / 1.5), gy = x => 442 + Math.sin(x * 0.007 + 0.8) * 7, z = 1 + ez(q / 5) * 0.05; drawStage(t, 1, 620, 700, 268); c.save(); c.translate(470, 420); c.scale(z, z); c.translate(-470, -420); company(690, 404, 0.6, t, { walk: true }); backGlow(560, 180, 330, 280, 0.2);
      G.stageGround(gy, -40, 1000, t, 4); for (const [x, w, a] of [[336, 92, 0.34], [548, 120, 0.4]]) { c.fillStyle = `rgba(8,16,30,${a})`; c.beginPath(); c.ellipse(x - 26, gy(x) + 5, w, 9, 0, 0, 7); c.fill(); }
      for (const [x, k, l] of [[84, 2, -2], [132, 1.3, 1], [860, 1.7, 1], [904, 1.1, 2]]) G.stageShroom(x, gy(x), k, 1, t, l); G.stageHero(388, gy(388) + 2, 3.1, 1, 'stand', t, { blur: 12, rim: 'rgba(255,244,205,0.8)' }); onSprite(562, gy(562) + 5, 3, 92, 48, -1, t, () => kneel(t, near)); big('blink', 296, gy(296) - 92, 1.9, 1, t, { lamp: 1 });
      flowers([[236, 26, '#ffd86a'], [262, 18, '#ff9a80'], [668, 28, '#ff9a80'], [700, 20, '#fff3d8'], [728, 30, '#ffd86a']], gy, t, 1.3); c.restore(); warmth(1); motesUp(t, 44, 0.95);
    }
    // 갓 모양 머리를 한 긴 그림자: a에서 b까지 땅을 따라
    function shadowTo(gy, a, b, k) {
      const c = G.ctx, z = k > 2 ? k : 1.7, half = x => { const r = (b - x) / z; return r < 0 ? 0 : r < 90 ? 15 * Math.sqrt(Math.max(0, 1 - ((r - 45) / 45) ** 2)) + Math.min(2, r / 8) : 6; }, y = x => gy(x) + (k > 2 ? 14 : 17), x0 = a;
      const g = c.createLinearGradient(0, 414, 0, 482); g.addColorStop(0, 'rgba(255,214,146,0)'); g.addColorStop(0.35, 'rgba(255,214,146,0.5)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-60, gy(-60) + 1); for (let x = -60; x <= 2060; x += 30) c.lineTo(x, gy(x) + 1); c.lineTo(2060, 490); c.lineTo(-60, 490); c.closePath(); c.fill();   // 아침 빛이 앉은 길
      c.fillStyle = 'rgba(14,12,40,0.86)'; c.beginPath(); c.moveTo(x0, y(x0) - 4 * z); for (let x = x0; x <= b; x += 8) c.lineTo(x, y(x) - half(x) * 0.42 * z); c.lineTo(b, y(b)); for (let x = b; x >= x0; x -= 8) c.lineTo(x, y(x) + half(x) * 0.62 * z); c.closePath(); c.fill();
    }

    // ── 기록장 화면 ──
    const thumbs = {};
    let made = 0;
    function thumb(id, side) {   // 기억 그림 작은 판: 한 번만, 한 화면에 한 장씩 그려 둠
      const k = id + side; if (thumbs[k]) return thumbs[k]; if (made++) return null; const q = sheet(410, 178);
      G.on(q.getContext('2d'), () => { G.ctx.scale(0.5, 0.5); paper(id, side, 2.4); }); if (window.ART.painted[VIEW[id][0]]) thumbs[k] = q; return q;
    }
    function circleFace(id, x, y, r, t, k, dim) {
      const c = G.ctx; c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = dim ? 'rgba(43,26,24,0.16)' : '#2f5a50'; c.fill(); c.clip();
      if (!dim) big(id, x + FACE[id][1] * r / 58, y + (50 + FACE[id][2]) * r / 58, FACE[id][0] * r / 58, 1, t, { ...stateOf(id, k), ride: false }); c.restore();
      c.beginPath(); c.arc(x, y, r, 0, 7); c.strokeStyle = dim ? INKS.dim : INKS.fg; c.lineWidth = 1.6; c.stroke();
    }
    const put = (s, x, y, size, col, font = G.FONT, align = 'left', max) => { const c = G.ctx; c.font = `${(size * G.textK(size)).toFixed(1)}px ${font}`; c.textAlign = align; c.fillStyle = inkOf(col); max ? c.fillText(s, x, y, max) : c.fillText(s, x, y); return c.measureText(s).width; };
    const block = (s, x, y, size, col, w, lh = 1.6) => { const c = G.ctx; if (G.textK(size) > 1) { size *= G.textK(size); lh = 1.45; } c.font = `${size}px ${G.FONT}`; c.textAlign = 'left'; c.fillStyle = inkOf(col); const ls = G.wrap(s, w); ls.forEach((v, i) => c.fillText(v, x, y + i * size * lh)); return y + ls.length * size * lh; };
    // 기록장의 줄: 상자 없음. 고른 줄 앞에만 붉은 먹으로 잎칼
    const dot = (x, y, r, full) => { const c = G.ctx; c.beginPath(); c.arc(x, y, r, 0, 7); if (full) { c.fillStyle = INKS.fg; c.fill(); } else { c.strokeStyle = INKS.mid; c.lineWidth = 1.4; c.stroke(); } };
    function rowBox(x, y, w, h, on, act, i) { if (on) window.UIK.mark(x + 5, y + h / 2, 'paper', 18); G.zone(x, y, w, h, () => { if (!jr) return; if (jr.sel[jr.tab] === i) act && act(); else { jr.sel[jr.tab] = i; G.snd('tick'); if (G.TOUCH && act) act(); } }); }
    function drawJournal(t) {
      const c = G.ctx, k = facts(), s = k.s, X = 44, Y = 26, W = 872, H = 488; c.fillStyle = '#060a0d'; c.fillRect(0, 0, W0, H0); window.UIK.paper(X, Y, W, H);
      put(tr(UI.journal), X + 34, Y + 50, 30, BONE, G.DISPLAY);
      let tx = X + 34 + c.measureText(tr(UI.journal)).width + 48; UI.tabs.forEach((n, i) => { const on = jr.tab === i, tw = put(tr(n), tx, Y + 48, 21, on ? '#fff' : DIM, G.DISPLAY); if (on) { c.strokeStyle = INKS.hot; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(tx - 3, Y + 57); c.quadraticCurveTo(tx + tw / 2, Y + 60, tx + tw + 4, Y + 56); c.stroke(); } G.zone(tx - 18, Y + 16, tw + 36, 48, () => setTab(i)); tx += tw + 40; });   // 갈래 사이는 글 폭과 상관없이 늘 같음
      made = 0; if (G.TOUCH) tapButton(tr(UI.close), X + W - 122, Y + 24, 92, closeJournal, 1); else put(jr.tab !== 2 ? '' : `${k.mem} / ${MEMS.length}`, X + W - 34, Y + 48, 15, DIM, G.FONT, 'right');
      const top = Y + 82, DX = X + 346, DW = W - 346 - 38;
      if (jr.tab === 0) {
        IDS.forEach((id, i) => { const y = top + i * 46, met = s.met[id], on = jr.sel[0] === i; rowBox(X + 28, y, 290, 41, on, null, i); circleFace(id, X + 56, y + 20.5, 17, on ? t : i, k, !met); if (met) put(tr(WHO[id].name), X + 86, y + 28, 20, on ? '#fff' : BONE, G.DISPLAY); });
        const id = IDS[jr.sel[0]], w = WHO[id]; if (!s.met[id]) put(tr(Object.keys(s.met).length ? UI.unmet : UI.nobody), DX + DW / 2, top + 170, 18, DIM, G.FONT, 'center');
        else {
          circleFace(id, DX + 76, top + 78, 74, t, k); put(tr(w.name), DX + 176, top + 58, 34, '#fff', G.DISPLAY); put(tr(w.kind), DX + 178, top + 86, 16, DIM);
          const spot = spotOf(id) || SPOTS[id][k.ch], room = ROOMS[spot.room], where = s.ride && id === 'bell' ? tr(UI.riding) : room && G.S.visited[spot.room] ? tr(room.name) : tr(UI.nowhere); put(`${tr(UI.where)}   ${where}`, DX + 178, top + 116, 15, '#ffdca0');
          const mine = Object.keys(QUESTS).filter(q => QUESTS[q].who === id), all = mine.every(q => k.q(q) === 2); let y = block(tr(w.want), DX, top + 194, 18, BONE, DW); if (all || (k.ch === 4 && mine.some(q => k.q(q) === 2))) y = block(tr(w.after), DX, y + 14, 18, '#ffe9a8', DW);
          mine.filter(q => k.q(q) === 2).forEach((q, i) => { const w = mine.length > 2 ? 160 : 210, x = DX + 22 + i * w; c.save(); c.translate(x, top + 332); c.scale(1.5, 1.5); CHARM[q](t); c.restore(); put(tr(QUESTS[q].charm), x + 26, top + 338, 15, BONE, G.FONT, 'left', w - 32); });
        }
      } else if (jr.tab === 1) {
        const list = Object.keys(QUESTS).filter(q => k.q(q)).sort((a, b) => k.q(a) - k.q(b)); jr.sel[1] = Math.min(jr.sel[1], Math.max(0, list.length - 1));
        if (!list.length) put(tr(UI.noquest), W0 / 2, top + 170, 18, DIM, G.FONT, 'center');
        const rh = list.length > 9 ? 29.5 : 38; list.forEach((q, i) => { const y = top + i * rh, on = jr.sel[1] === i, fin = k.q(q) === 2; rowBox(X + 28, y, 290, rh - 4, on, null, i); dot(X + 48, y + rh / 2 - 2, 4, fin); put(tr(QUESTS[q].name), X + 66, y + rh / 2 + 4.5, rh > 30 ? 18 : 16, on ? '#fff' : fin ? DIM : BONE, G.DISPLAY, 'left', QUESTS[q].max > 1 ? 188 : 236); if (QUESTS[q].max > 1) put(`${progress(q, k)} / ${QUESTS[q].max}`, X + 304, y + rh / 2 + 3, 13, DIM, G.FONT, 'right'); });
        const q = list[jr.sel[1]]; if (q) {
          const o = QUESTS[q], fin = k.q(q) === 2; circleFace(o.who, DX + 44, top + 44, 42, t, k); put(tr(o.name), DX + 106, top + 42, 30, '#fff', G.DISPLAY); put(tr(WHO[o.who].name), DX + 108, top + 68, 16, DIM); const mail = fin && q === 'letters'; let y = mail ? top + 92 : block(tr(o.desc), DX, top + 128, 18, fin ? DIM : BONE, DW);
          if (o.max > 1 && !fin) { put(tr(UI.prog), DX, y + 22, 15, DIM); for (let i = 0; i < o.max; i++) dot(DX + 100 + i * 20, y + 17, 5, i < progress(q, k)); y += 34; }
          if (fin) { y = block(tr(o.done), DX, y + 24, 18, '#ffe9a8', DW); c.save(); c.translate(DX + 24, y + 26); c.scale(1.7, 1.7); CHARM[q](t); c.restore(); put(`${tr(UI.charm)}   ${tr(o.charm)}`, DX + 58, y + (o.keep ? 22 : 32), 16, BONE); if (o.keep) put(tr(o.keep), DX + 58, y + 46, 15, '#bfe8d8', G.FONT, 'left', DW - 60); if (mail) LETTERS.hat.say.forEach((v, i) => put(tr(v), DX, y + 88 + i * 30, 19, '#fff3d8', G.DISPLAY, 'left', DW)); }
        }
        put(tr(UI.garland), X + 34, Y + H - 24, 14, DIM);
      } else if (jr.tab === 3) G.relics.draw({ X, Y, W, H, top, sel: jr.sel[3], t, pick: i => { if (jr) { jr.sel[3] = i; G.snd('tick'); } } });   // 모은 것 (growth.js)
      else {
        const cw = 122, ch = 58, n = ALL.length + (s.dawn ? 1 : 0); put(tr(UI.traces), X + 34, top + 218, 17, '#bfe8d8', G.DISPLAY); put(`${tr(UI.trace)} ${k.trace} / ${TRACES.length}`, X + W - 34, top + 218, 15, DIM, G.FONT, 'right'); 
        for (let i = 0; i < n; i++) {
          const m = ALL[i], col = i % 6, row = Math.floor(i / 6), x = X + 32 + col * (cw + 12.8), y = top + [2, 104, 244][Math.min(2, row)], v = m && bag(m)[m.id], on = jr.sel[2] === i; if (!m) { rowBox(X + W - 214, Y + H - 46, 180, 32, on, jrOpen, i); put(tr(UI.dawn), X + W - 124, Y + H - 24, 18, '#ffe9a8', G.DISPLAY, 'center'); continue; }
          // 기억은 줄에 집게로 건 그림이고, 흔적은 벽에서 떠 온 둥근 탁본. 아직 못 본 것은 빈 집게와 달 구슬만
          const cx0 = x + cw / 2, wall = i >= MEMS.length, rope = q => y - 9 + 7 * (1 - (2 * (q - X - 20) / (W - 40) - 1) ** 2);
          if (!wall && !col) { c.strokeStyle = INKS.mid; c.lineWidth = 1.5; c.beginPath(); for (let q = X + 20; q <= X + W - 20; q += 12) c.lineTo(q, rope(q)); c.stroke(); }
          c.save(); c.translate(cx0, wall ? y + ch / 2 : rope(cx0)); c.rotate(on ? 0 : wall ? [0.03, -0.05, 0.02, 0.06, -0.03, 0.04][col] : [-0.045, 0.03, 0.055, -0.03, -0.06, 0.04][(col + row * 2) % 6]); if (!wall) c.translate(0, ch / 2 + 6);
          const th = v && thumb(m.id, 0), th2 = v === 3 && thumb(m.id, 1), shape = () => { if (wall) { c.beginPath(); for (let k = 0; k <= 28; k++) { const a = k / 28 * 6.2832, r = 1 + 0.035 * Math.sin(a * 5 + i) + 0.025 * Math.sin(a * 9 + i * 2); c.lineTo(Math.cos(a) * cw * 0.47 * r, Math.sin(a) * ch * 0.54 * r); } c.closePath(); } else { c.beginPath(); c.rect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8); } };
          if (v) {
            if (!wall) { c.fillStyle = 'rgba(70,36,18,0.28)'; c.fillRect(-cw / 2 + 2, -ch / 2 + 3, cw, ch); c.fillStyle = '#f7ecd2'; c.fillRect(-cw / 2, -ch / 2, cw, ch); }
            c.save(); shape(); c.clip(); if (th) c.drawImage(th, -cw / 2, -ch / 2, cw, ch); else { c.fillStyle = 'rgba(70,36,18,0.2)'; c.fill(); } if (th2) { c.beginPath(); c.moveTo(cw / 2, -ch / 2); c.lineTo(cw / 2, ch / 2); c.lineTo(-cw * 0.08, ch / 2); c.lineTo(cw * 0.12, -ch / 2); c.closePath(); c.clip(); c.drawImage(th2, -cw / 2, -ch / 2, cw, ch); } c.restore();
            if (on) { c.strokeStyle = INKS.hot; c.lineWidth = 2.4; if (wall) shape(); else { c.beginPath(); c.rect(-cw / 2 - 1, -ch / 2 - 1, cw + 2, ch + 2); } c.stroke(); }
          } else { if (!wall) { c.strokeStyle = INKS.mid; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -ch / 2 - 4); c.lineTo(0, -10); c.stroke(); } orb(0, 0, 8, 0.9, 0, wall); if (on) { c.strokeStyle = INKS.hot; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 15, 0.3, 6.1); c.stroke(); } }
          if (!wall) for (const d of v ? [-cw * 0.3, cw * 0.3] : [0]) { c.fillStyle = on ? INKS.hot : '#7a4a2a'; c.fillRect(d - 2.6, -ch / 2 - 11, 5.2, 14); }
          c.restore();
          if (v) put(tr(m.title), x + cw / 2, y + ch + 20, 15 / G.textK(15), on ? '#fff' : BONE, G.DISPLAY, 'center', cw + 8); G.zone(x, y, cw, ch + 28, () => { if (!jr) return; if (jr.sel[2] === i || G.TOUCH) { jr.sel[2] = i; jrOpen(); } else { jr.sel[2] = i; G.snd('tick'); } });
        }
      }
      if (!G.TOUCH) { const list = [...(jr.tab === 2 || jr.tab === 3 ? [[G.sys('move4'), tr(UI.pick)]] : []), [G.sys('tabL') === 'Q' ? `${G.lab('shade')} ${G.lab('skill')}` : `${G.sys('tabL')} ${G.sys('tabR')}`, tr(UI.tabKeys)], ...(jr.tab === 2 && ALL[jr.sel[2]] && bag(ALL[jr.sel[2]])[ALL[jr.sel[2]].id] ? [[G.sys('ok'), tr(UI.view)]] : []), [G.sys('back'), tr(UI.close), closeJournal]]; if (jr.tab !== 1) G.hints(list, jr.tab === 2 && s.dawn ? W0 / 2 - 120 : W0 / 2, Y + H - 20, INKS.mid, 'paper'); else G.hints(list, W0 / 2 + 200, Y + H - 28, INKS.mid, 'paper'); }
    }
    // 플레이 중에 겹쳐 그리는 것: 말 걸기 표시, 짧은 말풍선, 아래 자막
    function pop(text, x, y, a) { const c = G.ctx; c.save(); c.globalAlpha = a; c.font = `16px ${G.FONT}`; const w = c.measureText(text).width + 26; x = Math.max(w / 2 + 8, Math.min(W0 - w / 2 - 8, x)); G.roundRect(x - w / 2, y - 26, w, 32, 11); c.fillStyle = 'rgba(255,248,226,0.95)'; c.fill(); poly([[x - 6, y + 5], [x + 6, y + 5], [x, y + 13]])(); c.fill(); c.textAlign = 'center'; c.fillStyle = '#2a1d1a'; c.fillText(text, x, y - 4); c.restore(); }
    function drawPlay(t) {
      if (G.transition) return; const o = note || G.popupOn ? null : near(), cam = G.cam; drawNote();
      if (!G.popupOn && !note) for (const h of here) if (o !== h && !(bubble && bubble.npc === h) && !fighting()) { const x = h.x - cam.x, y = h.y - cam.y - 62; if (x > -30 && x < W0 + 30 && (h.newT = h.newT > 0 ? h.newT - 1 : (h.isNew = fresh(h.id), 20), h.isNew)) sign(x, y, true, t); }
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
      facts, near, nextNode, start, spotOf, settle, stands, startEpilogue, openMem, advance, choose, say, chapter, get talk() { return talk; }, get scene() { return scene; }, get here() { return here; }, get marks() { return marks; }, get note() { return note; }, get hold() { return hold; }, endHint, get caps() { return caps; }, get journal() { return jr; }, DRAW, CHARM, PIC, asking: () => !!asking(),
    };
  }
})();
// ═════════════ 영어: 이 파일에서 새로 쓰거나 고친 글 (나머지는 l10n.js) ═════════════
(window.MORE_EN ||= []).push({
  // 기억
  '떠나는 이들은 걱정할까 봐 그 말을 하지 않았다.': 'The six kept that to themselves, so no one would worry.', '안은 채로 굳었다. 망치 자루가 가슴에 박혀 있다.': 'It hardened that way, with the hammer handle in its chest.', '종채를 쥔 발톱이 다 닳았다.': 'Its claws wore down to stubs around the clapper.', '모르는 가사는 개구리 소리로 때웠다.': 'Where it forgot the words, it croaked.',
  '깨고 나면 재 묻은 발로 흩어졌다.': 'When they woke they scattered, ash still on their feet.', '문틈에 귀를 대고, 잔이 식는 소리를 들었다.': 'It put an ear to the door and listened to the cups cooling.', '숲은 맨 처음에 등불 일곱 개를 땅에 묻었다.': 'The first things the forest ever buried were seven lanterns.', '돌아오는 길에 켜 주려고 아껴 둔 것이었다.': 'It was saving them for the road home.', '등불은 한 번도 들려 본 적이 없다.': 'No one has ever carried them.', '심지는 아직 새것이다.': 'The wicks are still new.',
  // 흔적
  '셋이 된 메아리': 'Three Echoes', '종지기는 떠나는 길에 굴에 대고 소리쳤다. “어이—”': 'On the way out, the bell ringer shouted into the cave. “Hey—”', '대답이 돌아올 때까지만 서 있을 생각이었다.': 'The plan was to wait there for one echo.', '메아리는 셋이 돌아왔다. 하나는 제 목소리가 아니었다.': 'Three came back. One was in somebody else’s voice.', '숲이 따라 부른 것이다. 가지 말라는 말은 쑥스러워서.': 'It was the forest, calling along. It was too shy to say “stay”.',
  '흥얼거린 뒷소절': 'The Hummed Half', '사공은 굴 안에서 노래를 불렀다. 뒷소절은 늘 흥얼흥얼 넘겼다.': 'The ferryman sang in the cave, and hummed through the second half as usual.', '“가사는 돌아오는 길에 지을 거야.”': '“I’ll write the rest on the way back.”', '굴은 흥얼거린 데까지 그대로 외웠다.': 'The cave learned it all by heart, humming included.', '비가 오면 뿌리들이 지금도 틀린 노래를 부른다.': 'When it rains, the roots still sing it wrong.',
  '그을음 손도장': 'Soot Handprints', '광부는 불을 쬐다가 벽에 손도장을 찍었다. 오른손은 장갑째로.': 'By the fire, the miner pressed both hands to the wall, the right one still gloved.', '“나 다녀감. 찾지 마. 금방 옴.”': '“Was here. Don’t look for me. Back soon.”', '왼손은 맨손이라 손금까지 찍혔다.': 'The left hand was bare. You can read its palm.', '한 짝을 두고 온 것이 생각나, 밤새 주머니에 손을 넣고 있었다.': 'The miner remembered the glove left at home, and kept that hand in a pocket all night.',
  '하나 남은 흙': 'Clay for One More', '도공은 잔을 여섯 벌 굽고, 흙이 남아서 하나를 더 빚었다.': 'The potter made six cups, had clay left over, and made one more.', '“누구 거냐고? 문 앞에 제일 오래 서 있는 녀석 거.”': '“Whose is it? Whoever’s been standing at the door the longest.”', '그 잔의 받침이 선반 뒤로 굴러 들어갔다.': 'The saucer for that cup rolled off behind the shelf.', '아무도 찾지 않아서, 받침은 제가 뚜껑인 줄 알게 되었다.': 'Nobody came looking, so the saucer decided it was a lid.',
  '사흘째 흐림': 'Cloudy, Day Three', '별지기는 골짜기에서 달을 재려고 사흘을 기다렸다.': 'The stargazer waited three nights in the vale to measure the moon.', '공책에는 사흘 내내 같은 말이 적혔다. “흐림. 아마도.”': 'All three nights, the notebook says the same thing. “Cloudy. Probably.”', '사실은 맑은 밤이었다. 달만 없었다.': 'In truth the sky was clear. Only the moon was missing.', '별지기는 그 말을 적지 못하고, 연필만 세 번 깎았다.': 'The stargazer could not write that down, and sharpened the pencil three times.',
  '눈에 그린 모자': 'A Cap in the Snow', '아이는 고갯마루 눈밭에 모자를 그렸다. 제 것보다 조금 크게.': 'Up on the pass, the child drew a cap in the snow, a little bigger than the real one.', '“내일 달이 뜨면 내려가자.”': '“When the moon comes up tomorrow, let’s go down.”', '달은 뜨지 않았고, 눈은 밤마다 그림을 지웠다.': 'The moon never came, and every night the snow covered the drawing.', '아이는 아침마다 다시 그렸다. 챙이 조금씩 넓어졌다.': 'Every morning the child drew it again. The brim kept getting wider.',
  // 부탁
  '모자 곁에 작은 불빛 하나가 따라다닌다': 'A tiny light follows your cap around', '딸랑은 풍차 꼭대기에서 실컷 딸랑거렸다. 지나던 구름이 돌아봤다.': 'Jingle jingled at the top of the windmill till a passing cloud turned to look.', '풍차 꼭대기에 바람 방울이 달렸다': 'A wind bell hangs at the top of the windmill', '아이의 편지는 기록장에서 다시 읽을 수 있다': 'You can read the child’s letter again in the journal', '쉬는 자리마다 김 나는 찻잔이 놓인다': 'A steaming cup waits at every resting place', '딴, 딴, 딴. 딸랑은 그것이 노래라고 우겼다.': 'Ting, ting, ting. Jingle insists that is a song.', '숲 입구 발판에 해시계가 섰다. 걸은 만큼 그림자가 돈다': 'A sundial stands on a ledge at the Forest Edge. Its shadow turns as you travel', '여섯 사람이 하지 못하고 간 말을 여섯 개 읽었다.': 'You read six things the travelers never managed to say.',
  '조각난 메아리': 'A Broken Echo', '메아리 뿌리굴의 서로 다른 방 셋에서 울림버섯을 울려, 갇혀 있던 말 조각을 모으고 쉿에게 돌아가기.': 'Ring echo mushrooms in three different rooms of the Echoroot Caves to free the pieces of a shout, then go back to Hush.', '“모자야— 금방— 갈게—.” 아이가 떠나며 굴에 대고 외친 말이었다.': '“Cap— I’ll be— right back—” The child shouted it into the cave on the way out.', '숲 입구 높은 발판에 작은 울림버섯이 자랐다': 'A small echo mushroom has grown on a high ledge at the Forest Edge', '도토리 병': 'Acorn Jar',
  '밑면의 글자': 'Fine Print', '옹기골의 풀무를 쳐서 솟는 바람을 일으키고, 그 바람에 불씨를 태워 높이 올려 보내기. 뚜껑 곁에서 하면 바로 읽어 줌.': 'In the Potters’ Dell, strike a bellows to raise a wind, and let it carry an ember up high. Do it near Lid to get the words read on the spot.', '뚜껑이 아니었다. “일곱째 잔 받침.” 마흔두 번을 거꾸로 앉아 본 셈이다.': 'Not a lid after all. “Saucer, seventh cup.” That makes forty-two pots tried upside down.', '옹기골 하늘에 불씨 등이 떠다닌다': 'Ember lanterns drift over the Potters’ Dell', '일곱째 잔받침': 'The Seventh Saucer',
  '멈춘 것 밟기': 'Stepping on Still Things', '겹달 골짜기에서 달그림자로 뒤집어, 굳은 별과 언 물과 멈춘 두레박을 한 번씩 밟아 보기.': 'In Twinmoon Vale, flip with Moonshade and stand once each on a set star, frozen water and a stopped bucket.', '별은 밟으면 “딱” 하고, 물은 “쩍” 하고, 두레박은 아무 말도 안 했다.': 'The star went “tock”. The water went “crack”. The bucket had no comment.', '발밑에 달빛 그림자가 하나 더 생겼다': 'You have a second shadow now, made of moonlight', '달빛 발자국': 'Moonlit Footprints',
  // 깜빡
  '어쩐지 그 모자, 볼 때마다 자꾸 앉고 싶더라고요.': 'No wonder I keep wanting to sit on that cap.', '방금 저 버섯한테 인사했는데, 답을 안 해요.': 'I just said hello to that mushroom. It won’t answer.', '제가 숫자를 세어 볼게요. 하나, 둘, 어… 하나.': 'Watch me count. One, two, um… one.', '벽에 있는 까만 애가 아까부터 저만 따라와요. …어, 저예요?': 'That dark one on the wall keeps following me. …Oh, is that me?', '코끝에 눈이 앉았어요. …저 코가 없는데. 그럼 어디에 앉은 거죠?': 'Snow landed on my nose. …I don’t have a nose. So where did it land?',
  // 소인
  '…아무 말씀도요? 하긴 주무시는 분이지요. 소인이 또 바보 같은 것을 여쭈었습니다.': '…Nothing at all? Ah, but of course. They are asleep. What a foolish thing to ask.', '소인이 하루에 절을 이백 번 합니다. 그중 백 번은 미끄러진 것이올시다.': 'I bow two hundred times a day. A hundred of those, I slip.', '뒷걸음질은 못 합니다. 하오니 부디, 비켜 주시옵소서.': 'I am unable to walk backward. If you would be so very kind as to move.',
  // 모로
  '밟히던가? 별이?': 'It held your weight? A star?', '나는 여태 별이 높은 데만 있는 줄 알았지. 발목 높이로 다니는 것도 있었구먼. 어쩐지 자꾸 걸리더라.': 'Here I thought stars stayed up high. Some of them run at ankle height. So that’s what I keep tripping on.', '어, 자네 발밑에 달빛이 묻어 왔네. 털지 말게. 어울려.': 'Hm, you’ve tracked some moonlight in on your feet. Leave it. Suits you.', '여기 좋더군. 밝을 때 흐르고, 어두울 때 멈춰. 온 골짜기가 거꾸로야.': 'I like it here. Runs in the light, stops in the dark. The whole valley’s backward.', '고향 같아. 와 본 적은 없지만.': 'Feels like home. Never been here in my life.', '뒤집어 놓고, 멈춘 것들을 좀 밟아 봐 주게. 별 하나, 물 하나, 두레박 하나.': 'Flip it over and go step on the things that stop. One star, one water, one bucket.', '내가 하면 되지 않느냐고? 했네. 세 번 다 안 멈춘 걸 밟았어.': 'Why don’t I do it? I did. Three tries, and none of them had stopped.',
  '다들 그러더군. 그러는 사이에 내 저녁만 식었어.': 'That’s what they all say. Meanwhile my supper went cold.', '주인 양반을 재웠다지. 코는 골던가?': 'Put his lordship to bed, I hear. Did he snore?', '골면 됐네. 그 양반, 한숨도 안 자고 손가락만 꼽고 있었거든.': 'Good, if he did. Hadn’t slept a wink. Just sat there counting on his fingers.', '그림자가 움직이면 시간이 가거든. 그게 싫어서 다들 이 불을 묻은 거야.': 'When shadows move, time moves. Nobody wanted that, so they buried this fire.', '눈이 나빠서 말이야. 방금까지 저 바위한테 인사하고 있었네. 과묵하더군.': 'My eyes are bad. I’ve been greeting that boulder for a while. Quiet fellow.', '안경 멋지지? 까만 이유는 나도 몰라. 안 보여서.': 'Fine glasses, eh? Couldn’t tell you why they’re black. I can’t see them.', '별이 참 많다더군. 나한테는 하나도 없네. 안경 탓이야.': 'Lots of stars out, they tell me. I count none. Must be the glasses.', '추운 데서는 뒤로 걷게. 콧물이 늦게 언다네.': 'Walk backward in the cold. Your nose freezes later.',
  // 왼짝 · 딸랑
  '박수? 혼자는 못 쳐.': 'Clap? With what?', '가위바위보 하자. …보. 난 늘 보야.': 'Rock, paper, scissors. …Paper. It’s always paper.', '그 돌 뜨거워. 비켜, 내가 들게.': 'That rock’s hot. Move. I’ll get it.', '저기 바람개비 하나만 거꾸로 돌아! 봐, 봐!': 'One of those pinwheels is going backward! Look, look!', '방금 누가 딸랑 했어! …아, 나구나.': 'Somebody just jingled! …Oh. Me.',
  // 뭉근
  '식었네. 잠깐 존다는 게 그만. 달팽이의 잠깐은 사흘이거든.': 'It’s gone cold. I only nodded off for a moment. For a snail, that’s three days.', '내가 제일 빨리 갔던 게 언제더라. …비탈에서 굴렀을 때군.': 'When was I ever at my fastest? …Ah. When I rolled down that hill.', '주전자에 뭐가 들었느냐고? 물. 그리고 지난주에 들어간 개구리.': 'What’s in the kettle? Water. And a frog, since last week.', '두물이 제일 맛있지. 세물은 그냥 뜨거운 물이고.': 'The second pour is the best. The third is just hot water.',
  // 쉿
  '쉿': 'Hush', '소리를 줍는 큰귀박쥐': 'A big-eared bat who picks up sounds', '쉿.': 'Shh.', '(아야.)': '(Ow.)', '굴에 떨어진 소리를 주워 병에 담는다. 큰 소리는 크게 싫어한다.': 'Picks up sounds dropped in the caves and keeps them in jars. Dislikes loud noise, loudly.', '병마다 이름표를 붙였다. “재채기.” “또 재채기.” “모자야.”': 'Every jar has a label now. “Sneeze.” “Another sneeze.” “Cap—.”', '…더 쉿.': '…More shh.', '나. 소리 주워. 바닥에 떨어진 거.': 'Me. I pick up sounds. Off the floor.', '이 병은 하품. 이 병은 방귀. …누구 건지는 비밀.': 'This jar, a yawn. This jar, a fart. …Not saying whose.',
  '줘 봐. 붙인다. …풀 없어서, 침으로.': 'Give. I’ll stick them. …No glue. Spit, then.', '“모자야— 금방— 갈게—.”': '“Cap— I’ll be— right back—”', '…너 부르네.': '…It’s calling you.', '가져. 난 또 주우면 돼. 방금 너 코 훌쩍한 거.': 'Keep it. I’ll find more. You just sniffled. That’ll do.', '큰 소리 하나. 깨져 있어. 조각 셋.': 'One big sound. Broken. Three bits.', '버섯 셋. 다른 방 셋. 뎅, 뎅, 뎅.': 'Three mushrooms. Three rooms. Bong, bong, bong.', '난 못 해. 시끄러워.': 'Not me. Too loud.', '(소리 없이 끄덕인다)': '(Nod without a sound)', '“네!”': '“YES!”', '…좋다. 너, 조용해.': '…Good. You’re quiet.', '아. 귀. …그래도 고마워.': 'Ow. Ears. …Thanks anyway.', '밖. 시끄러워. 새. 물. 딸랑.': 'Outside. Loud. Birds. Water. Jingle.', '…근데 안 아프네.': '…Doesn’t hurt, though.',
  '발소리. 왼발이 더 커.': 'Your steps. The left one’s louder.', '그 병 열지 마. 천둥이야.': 'Leave that jar shut. It’s thunder.', '방금 그거. 네 배야?': 'That just now. Your stomach?', '위에서 누가 코 골아. 왕 코야.': 'Someone’s snoring up there. Royal nose.', '눈 오는 소리 주웠어. 들어 봐.': 'Got the sound of snow. Listen.', '좋지.': 'Nice, huh.', '쉿. …아니다. 해도 돼.': 'Shh. …No, go on. It’s fine.',
  // 뚜껑
  '뚜껑': 'Lid', '제 항아리를 찾는 뚜껑': 'A lid looking for its pot', '혹시 항아리세요?': 'Are you a pot, by any chance?', '깨진다, 깨져! …안 깨졌네!': 'I’m breaking, I’m breaking! …I’m fine!', '꼭 맞는 항아리를 찾아 앉고 싶어 한다. 벌써 마흔두 개에 앉아 보았다.': 'Wants to find the pot that fits. Has sat on forty-two so far.', '알고 보니 잔받침이었다. 이름은 부르기 편하니 그대로 두기로 했다.': 'Turned out to be a saucer. The name stays. Everyone’s used to it.',
  '혹시 항아리세요? 아니라고요? 위가 그렇게 둥그신데? 실례했습니다!': 'Are you a pot, by any chance? No? With a top that round? My mistake!', '저로 말씀드리면 이 골에서 제일가는 뚜껑입니다. 뚜껑이 저 하나뿐이거든요!': 'You are looking at the finest lid in the dell. I’m the only one, you see!', '한 가지 흠이라면 항아리가 없다는 겁니다. 마흔두 개에 앉아 봤는데, 서른 번은 빠지고 열두 번은 물렸습니다.': 'My one flaw is that I have no pot. I’ve sat on forty-two. Thirty times I fell in, and twelve times I got bitten.', '보인다, 보인다! 뭐라고 쓰여 있습니까? “일곱째… 잔… 받침.”': 'Light! Light! What does it say? “Saucer… seventh… cup.”', '…받침이요?': '…Saucer?', '그럼 제가 밑에 까는 물건이었습니까? 마흔두 번을 거꾸로 앉은 거예요?': 'You mean I go underneath? I sat on forty-two pots the wrong way up?', '잔이 제 위에 앉는다니. 세상에, 저는 누워만 있으면 되잖아요! 이렇게 좋은 자리를!': 'So the cup sits on me. And I just lie there! What a wonderful job!',
  '제 밑면에 글자가 있답니다! 분명히 제 항아리 주소예요. 그런데 어두워서 읽을 수가 없습니다.': 'There’s writing on my underside! It’s my pot’s address, no question. But it’s too dark to read.', '저 풀무를 치면 바람이 솟지요? 거기에 불씨를 하나 태워 주세요. 높이, 아주 높이!': 'Strike that bellows and up goes the wind, yes? Put an ember on it. High, very high!', '환해지는 순간 제가 멋지게 뒤집히겠습니다. …못 일어나면 그것도 좀 부탁드리고요.': 'The moment it’s bright, I shall flip over, magnificently. …If I can’t get up again, do help.', '저 위는 꽁꽁 언다면서요? 저야 천 도에서 구운 몸이라 끄떡… 에취!': 'Freezing up there, is it? I was fired at a thousand degrees, so it can’t bother… achoo!', '방금 건 금 가는 소리가 아닙니다. 재채기입니다. 맞을 겁니다.': 'That wasn’t me cracking. That was a sneeze. I’m fairly sure.', '해가 저를 닮았네요! 둥글고, 따뜻하고, 자기 항아리가 없고!': 'The sun looks just like me! Round, warm, and no pot of its own!',
  '접시냐고요? 접시는 저보다 납작하고, 농담도 납작합니다.': 'Am I a plate? Plates are flatter than me, and so are their jokes.', '걸어 다니는 항아리는 조심하세요. 앉아도 되냐고 물었다가 물렸습니다. 정중하게 물었는데도요!': 'Watch out for the pots that walk. I asked one for a seat and it bit me. And I asked politely!', '제가 코가 없는데 재채기는 어디로 나온 걸까요. 무섭습니다.': 'I have no nose. So where did that sneeze come out of? I’m frightened.', '여기 항아리 계십니까! 아, 주전자시군요. 실례했습니다!': 'Is there a pot in the house? Ah, you’re a kettle. Beg your pardon!',
  // 스테이지 · 말 조각 · 멈춘 것
  '왕좌 아래는 따뜻했다. 묻어 둔 불이 아직 타고 있었다.': 'It was warm under the throne. The buried fire was still burning.', '그림자가 다시 움직인다. 그런데 하늘에 달이 없다.': 'The shadows are moving again. But there is no moon in the sky.', '“모자야—”': '“Cap—”', '“금방—”': '“I’ll be—”', '“갈게—”': '“right back—”', '딱. 별이 발밑에서 멎었다.': 'Tock. The star has stopped under your feet.', '쩍. 물이 놀라서 굳었다.': 'Crack. The water froze in surprise.', '두레박은 아무 말도 하지 않았다.': 'The bucket had nothing to say.',
  // 뒷이야기 · 마중
  '깜빡은 요즘 모자 위에서 산다. 등불에는 비 오는 날에만 들어간다.': 'Flicker lives on top of the cap these days, and uses the lantern only when it rains.', '깜빡은 아침을 보고 누구시냐고 물었다.': 'Flicker met the morning and asked who it was.', '소인은 빈 가방을 메고 전보다 두 배 높이 뛰었다.': 'Postmark hopped twice as high as before, with an empty satchel.', '소인은 남은 편지를 안고 길목에서 인사를 연습했다.': 'Postmark stood at the crossroads with the last letters, practicing a bow.', '딸랑은 새 시간을 쳤다. 숲은 세어 보다가 그냥 아침이라고 부르기로 했다.': 'Jingle rang a new hour. The forest tried to count it, then settled on “morning”.', '딸랑은 아침을 몇 번 쳐야 하는지 몰라서 그냥 많이 쳤다.': 'Jingle had no idea how many times to ring for morning, so it rang a lot.', '뭉근은 잔을 일곱 개 놓고 물을 올렸다. 개구리는 미리 꺼냈다.': 'Simmer set out seven cups and put the water on. The frog had been taken out first.', '뭉근의 물은 아직 미지근하다. 개구리만 좋아한다.': 'Simmer’s water is still lukewarm. The frog likes it.',
  '쉿은 아침을 병 세 개에 담았다. 이름표는 전부 “새”.': 'Hush put the morning in three jars. All the labels say “birds”.', '쉿은 새소리에 귀를 막았다. 한쪽만.': 'Hush covered an ear against the birdsong. Just the one.', '뚜껑은 일곱째 잔을 이고 앉아 뜨겁다고 소리쳤다. 내려 주랴 물으니 싫단다.': 'Lid sat under the seventh cup, yelling that it was hot. Asked if it wanted the cup taken off, it said no.', '뚜껑은 마흔세 번째 항아리에게 인사했다. 그것은 주전자였다.': 'Lid introduced itself to its forty-third pot. It was a kettle.', '숲 입구 의자에는 아직 누군가를 기다리는 자리가 있다.': 'On the seat at the forest’s edge, there is still a place saved for someone.',
  '나그네의 그림자는 언덕을 넘어 길 끝까지 닿았다.': 'The wanderer’s shadow crossed the hill and reached the end of the road.', '그 끝에 누군가의 신발이 있었다.': 'Where it stopped, there was somebody’s shoe.', '길 끝에서 모자 없는 아이가 손을 흔들고 있었다.': 'At the end of the road, a child with no cap was waving.', '눈이 부셔서 얼굴이 보이지 않는다. 남은 기억을 찾으면 누군지 알 것 같다.': 'The light is too bright to see the face. The missing memories might tell you who it is.', '이제 숲에 불 꺼진 갓은 하나도 없다.': 'Not one cap in the forest is dark now.', '의자는 아직 따뜻했다. 나그네는 잠깐 졸았다.': 'The seat was still warm. The wanderer dozed off for a bit.',
  // 화면 글
  '흔적': 'Traces', '돌아오던 길의 흔적': 'Traces on the Road Home', '꾹 눌러 건너뛰기': 'Hold to skip', '칸 넘기기': 'Switch tab', '포자 결정 {}개를 받았다': 'Got {0} spore crystals',
});
