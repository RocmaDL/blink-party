// Capture de la planche et des simulations de vision (Chromium via Playwright).
// Usage : NODE_PATH=<dossier node_modules contenant playwright> node outils/capture.js <fichier.html> <sortie.png> [largeur] [hauteur] [vision]
// vision : none | protanopia | deuteranopia | tritanopia | achromatopsia | blurredVision
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [src, out, w = '1440', h = '900', vision = 'none', full = 'full'] = process.argv.slice(2);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const erreurs = [];
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  page.on('pageerror', e => erreurs.push(String(e)));
  if (vision !== 'none') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: vision });
  }
  await page.goto('file://' + path.resolve(src), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  const polices = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight));
  await page.screenshot({ path: out, fullPage: full === 'full' });
  console.log(JSON.stringify({ out, polices: [...new Set(polices)], erreurs }));
  await browser.close();
})();
