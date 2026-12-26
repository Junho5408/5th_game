# 포자의 숲 설치판 (Electron)

**아직 확인하지 못했습니다.** 이 폴더는 글로만 준비해 둔 것이라 설치도, 실행도, 묶기도 해 보지 않았습니다. 게임 쪽 다리(`window.sporeDesk`)만 가짜 다리로 검사했습니다(검사 118번).

## 만드는 법

1. Node.js를 깔고 이 폴더에서 `npm install`. 판 번호는 적어 둔 때의 것이니 `package.json`의 `electron`·`electron-builder`를 그때의 새 판으로 올립니다.
2. `npm start` : 바로 위 폴더의 게임을 창으로 띄웁니다.
3. `npm run dist` : `dist/`에 실행 폴더가 나옵니다. 게임 파일(`index.html`, `src`, `assets`)은 `game/`으로 함께 들어갑니다. 윈도우 것은 윈도우에서, 맥 것은 맥에서 묶습니다.
4. 아이콘(`build/icon.ico`, `icon.icns`, `icon.png`)과 서명은 아직 없습니다.

## 저장

- 게임은 평소처럼 브라우저 저장(localStorage)을 쓰고, 저장할 때마다 `sporewood-*` 칸을 모두 모아 파일 하나에도 남깁니다: 앱 자료 폴더의 `sporewood-save.json` (앞의 것은 `.bak`).
- 켤 때 이 파일이 있으면 그 내용이 먼저입니다. 다른 컴퓨터의 저장을 가져오려면 이 파일을 옮기거나, 게임 안 저장 칸의 내보내기·불러오기를 씁니다.

## 스팀을 이을 자리

- **클라우드 저장**: 코드 없이 스팀웍스의 Auto-Cloud에 위 파일 하나를 적으면 됩니다. 윈도우는 `%APPDATA%`, 맥은 `~/Library/Application Support`, 리눅스는 `~/.config` 아래의 앱 폴더입니다. 폴더 이름은 `npm start` 뒤에 실제로 생긴 것을 보고 적습니다.
- **스팀 업적**: `main.js`의 `steam` 자리. 스팀웍스를 부르는 모듈을 골라 켤 때 `steam = { unlock(id) { … } }`로 넣으면, 게임이 업적을 얻는 순간 `desk:unlock`으로 업적 이름을 보냅니다. 이름은 `src/platform.js`의 `ACH`와 `MORE_ACH`의 `id`이고, 스팀웍스에도 같은 이름으로 등록합니다. 이미 얻은 업적을 뒤늦게 맞추는 일은 아직 하지 않습니다.
- **오버레이**: Electron에서는 스팀 오버레이가 안 뜨는 일이 있습니다. 묶은 뒤 꼭 확인합니다.
- **전체 화면**: 게임 안의 전체 화면 단추와 Alt+Enter를 그대로 씁니다.
