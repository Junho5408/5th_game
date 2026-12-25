// 게임(src/platform.js)이 찾는 다리. 저장 글은 localStorage의 sporewood-* 칸을 모은 JSON 하나
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sporeDesk', {
  load: () => ipcRenderer.sendSync('desk:load'),
  save: text => ipcRenderer.sendSync('desk:save', text),
  unlock: id => ipcRenderer.send('desk:unlock', id),
  quit: () => ipcRenderer.send('desk:quit'),
});
