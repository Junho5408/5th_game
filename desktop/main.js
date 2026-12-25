// 포자의 숲 설치판. 게임 파일은 그대로 두고 창만 만들어 띄움. (아직 실제로 실행해 보지 못했음: desktop/README.md)
const { app, BrowserWindow, ipcMain, session, Menu } = require('electron');
const fs = require('fs'), path = require('path');

const packed = path.join(__dirname, 'game', 'index.html'), page = fs.existsSync(packed) ? packed : path.join(__dirname, '..', 'index.html');
const saveFile = () => path.join(app.getPath('userData'), 'sporewood-save.json');   // 스팀 클라우드에 올릴 파일은 이것 하나

let win = null, steam = null;   // steam: 스팀 연결 자리 (README.md의 '스팀 업적')

// 저장: 임시 파일에 다 쓴 뒤 이름을 바꿔, 쓰는 도중에 꺼져도 앞의 저장이 남음. 하나 앞의 저장은 .bak으로
function writeSave(text) {
  const f = saveFile(), tmp = f + '.tmp'; JSON.parse(text); fs.writeFileSync(tmp, text, 'utf8');
  if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); fs.renameSync(tmp, f);
}
function readSave() {
  for (const f of [saveFile(), saveFile() + '.bak']) try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch (e) { /* 다음 것 */ }
  return null;
}
ipcMain.on('desk:load', e => { e.returnValue = readSave(); });
ipcMain.on('desk:save', (e, text) => { try { writeSave(String(text)); e.returnValue = true; } catch (err) { e.returnValue = false; } });
ipcMain.on('desk:unlock', (e, id) => { if (steam) steam.unlock(String(id)); });
ipcMain.on('desk:quit', () => app.quit());

function open() {
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 360, backgroundColor: '#050b0d', autoHideMenuBar: true, fullscreenable: true, title: 'Sporewood', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(page);
}

if (!app.requestSingleInstanceLock()) app.quit();   // 두 개를 같이 켜면 저장이 서로 덮어씀
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);   // 메뉴 단축키(다시 읽기 등)가 게임 키와 겹치지 않게
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, done) => done({ cancel: true }));   // 게임은 바깥과 주고받는 것이 없음
    open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
