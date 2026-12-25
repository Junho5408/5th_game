// 가짜 게임패드: `await page.evaluate(require('./pad.js'))` 뒤에 페이지 안에서 PAD.on() · PAD.tap(단추…) · PAD.set(단추, 값) · PAD.stick(x, y) · PAD.off()
module.exports = () => {
  const g = window.__game;
  window.PADS = []; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => window.PADS });
  window.PAD = {
    on(id = 'Xbox Wireless Controller') { window.RUMBLE = []; window.PADS = [{ index: 0, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect(k, o) { window.RUMBLE.push(o); return Promise.resolve(); } } }]; },
    off() { window.PADS = []; }, set(i, v) { window.PADS[0].buttons[i] = { pressed: !!v, value: +v }; }, stick(x, y) { window.PADS[0].axes[0] = x; window.PADS[0].axes[1] = y; },
    tap(...L) { for (const i of L) { PAD.set(i, 1); g.frames(1); PAD.set(i, 0); g.frames(1); } },
  };
};
