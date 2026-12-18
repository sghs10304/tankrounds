// 사용: node tools/exp.js 4 9 14 19 24 29 34 39 44 49 54 59 (한 원정의 0부터 시작하는 칸 번호)
const { open, OUT } = require('./_common');
const path = require('path');
(async () => {
  const nodes = process.argv.slice(2).map(Number);
  const { browser, page, errs } = await open();
  const order = await page.evaluate(() => {
    expStart();
    expTheme(0);
    return G.exp.lapTheme;
  });
  for (const node of nodes) {
    const r = await page.evaluate(({node, order}) => {
      expStart(); G.exp.lapTheme = order.slice(); G.exp.node = node; G.exp.phase = 'fight';
      G.exp.type = expPlan(node).find(t => ['battle', 'elite', 'boss'].includes(t)) || 'battle';
      G.cardQueue = []; expFight(G.exp.type);
      const e = players[1], cnt = {}; e.cards.forEach(c => cnt[c] = (cnt[c] || 0) + 1);
      const bad = Object.entries(e.cos).filter(([t, id]) => !(COSMETICS[t] && (COSMETICS[t][id] || id === 'none')));
      const theme = expTheme(node);
      const type = G.exp.type;
      for (const id of theme.forced[type] || []) {
        if (cnt[id] !== 3 || rarityOf(id) !== (type === 'elite' ? 'epic' : 'legend')) throw Error(theme.id + ': ' + id);
      }
      if (bad.length || G.biome !== theme.biome) throw Error('테마 설정 오류 ' + theme.id);
      for (let i = 0; i < 30; i++) { G.time += 1 / 60; update(1 / 60); } draw();
      return { node, type: G.exp.type, biome: G.biome, name: e.name, threeStar: Object.entries(cnt).filter(([, v]) => v >= 3), badCosmeticIds: bad };
    }, { node, order });
    console.log(JSON.stringify(r));
    await page.screenshot({ path: path.join(OUT, `exp_${node}.png`) });
  }
  console.log(errs.length ? errs : 'no page errors');
  await browser.close();
})();
