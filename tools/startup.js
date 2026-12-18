// 초기 스크립트가 늦거나 누락돼도 실제 애니메이션과 메뉴 클릭이 이어지는지 확인.
const { chromium } = require('playwright');
const { OUT } = require('./_common');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch();
  try {
    for (const fail of [false, true]) {
      const page = await browser.newPage({viewport:{width:1600,height:900}});
      const errors = [];
      page.on('pageerror', e => {errors.push(e.message);console.log(e.stack?.slice(0,330));});
      await page.addInitScript(() => localStorage.setItem('tankrounds.christmas2026.seen','1'));
      await page.route(/^https?:/, r => r.abort());
      let release;
      const delayed = new Promise(resolve => { release = resolve; });
      await page.route('**/js/clan.js*', async r => {
        if (fail) return r.abort();
        await delayed;
        await r.continue();
      });
      const navigation = page.goto(pathToFileURL(path.join(__dirname,'../index.html')).href);
      try {
        await page.waitForFunction(() => typeof G !== 'undefined', null, {timeout:15000,polling:50});
        await page.waitForFunction(() => G.time > 0.4, null, {timeout:8000});
        console.log('startup',fail?'missing':'slow',await page.evaluate(()=>G.stateT),errors);
      } finally { release(); await navigation; }
      await page.waitForFunction(() => G.stateT > 1.3, null, {timeout:10000});
      await page.screenshot({path:path.join(OUT,'startup-'+(fail?'missing':'slow')+'.png')});
      await page.mouse.click(300,330);
      const started = await page.evaluate(() => [G.time,G.menuPage]);
      await page.waitForTimeout(500);
      const ended = await page.evaluate(() => [G.time,G.menuPage]);
      console.log('click',started,ended);
      assert.deepEqual(errors,[]);
      assert.equal(ended[1],'ai');
      assert.ok(ended[0] > started[0]);
      await page.screenshot({path:path.join(OUT,'startup-ai.png')});
      await page.keyboard.press('Escape');
      await page.mouse.click(120,211);
      assert.equal(await page.locator('#clan').isVisible(),!fail);
      if (fail) assert.equal(await page.evaluate(()=>publicProfile().clan),null);
      await page.close();
    }
  } finally { await browser.close(); }
})();
