// 같은 시드로 3연발+산탄+암탉 3성을 쏘고 지형/체력 해시를 출력. 렌더링 변경 전후로 값이 같아야 한다.
const { open } = require('./_common');
(async () => {
  const fx = process.env.FX;
  const { browser, page } = await open({ seed: true });
  const r = await page.evaluate(fx => {
    if (fx !== undefined) fxLv = Number(fx);
    startMatch('1v1'); setState('aiming'); startRound();
    const pl = players[0];
    pl.cards = ['chicken', 'chicken', 'chicken', 'burst', 'burst', 'burst', 'buckshot', 'buckshot', 'buckshot'];
    pl.stats = buildStats(pl); G.turn = 0; fire(pl);
    for (let i = 0; i < 400; i++) { G.time += 1 / 60; update(1 / 60); if (i % 2) draw(); }
    Terrain.flushCuts && Terrain.flushCuts();
    let h = 0; const m = Terrain.mask; for (let i = 0; i < m.length; i += 7) h = (h * 31 + m[i]) | 0;
    let t = 0; for (let x = 0; x < WW; x++) t = (t * 31 + Terrain.top[x]) | 0;
    return { maskHash: h, topHash: t, hp: players.map(p => p.hp) };
  }, fx);
  console.log(r);
  await browser.close();
})();
