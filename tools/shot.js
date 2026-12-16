// 사용: node tools/shot.js <legend종류> 0.5,1,2   (종류 예: kraken, trex, eclipse, circle8, kibeam, judgement ...)
const { open, OUT } = require('./_common');
const path = require('path');
(async () => {
  const type = process.argv[2], times = (process.argv[3] || '1').split(',').map(Number);
  const { browser, page, errs } = await open();
  await page.evaluate(t => {
    startMatch('1v1'); setState('resolving');
    spawnLegend(t, { x: 800, y: groundAt(800) }, players[0], 1, { hits: {}, dir: 1, base: groundAt(800),
      paths: Array.from({ length: 12 }, (_, i) => { const side = i % 2 ? 1 : -1; return { sx: 800 + side * 600, sy: -20, bx: 800 + side * 200, by: -100, off: (i % 5 - 2) * 10, spread: (i - 5.5) * 34 }; }),
      lock: players[1] });
    players[1].x = 860; players[1].y = groundAt(860) - 20;
  }, type);
  for (const T of times) {
    await page.evaluate(T => { const f = G.fields[G.fields.length - 1]; let n = 0; while (G.fields.includes(f) && f.t < T && n++ < 900) { G.time += 1 / 60; update(1 / 60); } draw(); }, T);
    await page.screenshot({ path: path.join(OUT, `${type}_${T}.png`) });
  }
  console.log(errs.length ? errs : 'done → tools/out/');
  await browser.close();
})();
