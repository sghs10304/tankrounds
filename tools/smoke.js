const { open } = require('./_common');
(async () => {
  const { browser, page, errs } = await open();
  await page.evaluate(() => { startMatch('1v1'); setState('aiming'); startRound(); for (let i = 0; i < 120; i++) { G.time += 1 / 60; update(1 / 60); } draw(); });
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'OK (no page errors)');
  await browser.close(); process.exit(errs.length ? 1 : 0);
})();
