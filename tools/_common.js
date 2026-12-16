const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out');
require('fs').mkdirSync(OUT, { recursive: true });
async function open(opts = {}) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/^https?:\/\/(?!localhost|127)/, r => r.abort());
  await page.addInitScript(opts.seed ? (() => {
    window.requestAnimationFrame = () => 0; Date.now = () => 1700000000000;
    let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  }) : (() => { window.requestAnimationFrame = () => 0; try { localStorage.setItem('tankrounds.expHelp', '1'); } catch (e) {} }));
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  await page.waitForTimeout(800);
  return { browser, page, errs };
}
module.exports = { open, OUT };
