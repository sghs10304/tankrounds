// node tools/menu.js — 같은 메뉴 재진입, 테마, 창 뒤 그리기 회귀 검사
const assert = require('node:assert/strict');
const { open } = require('./_common');
(async () => {
  const { browser, page, errs } = await open();
  try {
    const result = await page.evaluate(() => {
      winterIntroPending = false;
      G.stateT = G.time = 2;
      const elapsed = [];
      for (const mode of ['battle', 'ai']) {
        for (let i = 0; i < 2; i++) {
          activateMenu(mode);
          draw();
          G.time += .1;
          draw();
          elapsed.push(Math.round(1000 * (G.time - menuView.at)));
          G.time += 1;
          menuKey('Escape');
          draw();
        }
      }
      const before = xmasOn();
      toggleXmas();
      const themeOK = document.body.classList.contains('xmas') === xmasOn() &&
        (!xmasSeason() || before !== xmasOn());
      toggleXmas();
      openPass();
      const old = drawTitle;
      let paints = 0;
      drawTitle = () => { paints++; old(); };
      try {
        for (let i = 0; i < 60; i++) frame(last + 1000 / 60);
        winterDialog.close();
        frame(last + 1000 / 60);
      } finally { drawTitle = old; }
      return { elapsed, themeOK, paints };
    });
    assert.deepEqual(result.elapsed, [100, 100, 100, 100]);
    assert.ok(result.themeOK);
    assert.ok(result.paints >= 9 && result.paints <= 12);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.evaluate(() => menuMotion()), false);
    assert.deepEqual(errs, []);
    console.log('OK', result);
  } finally { await browser.close(); }
})();
