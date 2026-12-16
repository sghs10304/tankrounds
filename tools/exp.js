// 사용: node tools/exp.js 4 9 14 24 29   (원정 칸 번호: 0~9 마왕, 10~19 천사, 20~29 제우스, 30+ 무작위)
const { open, OUT } = require('./_common');
const path = require('path');
(async () => {
  const nodes = process.argv.slice(2).map(Number);
  const { browser, page, errs } = await open();
  for (const node of nodes) {
    const r = await page.evaluate(node => {
      expStart(); G.exp.node = node; G.exp.phase = 'fight';
      G.exp.type = ['battle', 'battle', 'battle', 'battle', 'elite', 'battle', 'battle', 'battle', 'elite', 'boss'][node % 10];
      G.cardQueue = []; expFight(G.exp.type);
      const e = players[1], cnt = {}; e.cards.forEach(c => cnt[c] = (cnt[c] || 0) + 1);
      const bad = Object.entries(e.cos).filter(([t, id]) => !(COSMETICS[t] && (COSMETICS[t][id] || id === 'none')));
      for (let i = 0; i < 30; i++) { G.time += 1 / 60; update(1 / 60); } draw();
      return { node, type: G.exp.type, biome: G.biome, name: e.name, threeStar: Object.entries(cnt).filter(([, v]) => v >= 3), badCosmeticIds: bad };
    }, node);
    console.log(JSON.stringify(r));
    await page.screenshot({ path: path.join(OUT, `exp_${node}.png`) });
  }
  console.log(errs.length ? errs : 'no page errors');
  await browser.close();
})();
