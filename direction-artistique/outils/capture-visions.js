// Captures d’un élément de la planche sous les 4 simulations de vision de Chromium
// (Emulation.setEmulatedVisionDeficiency, modèle de Machado et al. 2009).
// Usage : NODE_PATH=<node_modules avec playwright> node outils/capture-visions.js planche.html '.ecran-tele' captures/tele
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [src, sel, prefixe] = process.argv.slice(2);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await p.goto('file://' + path.resolve(src), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const noms = { none: 'normale', protanopia: 'protanopie', deuteranopia: 'deuteranopie', tritanopia: 'tritanopie', achromatopsia: 'achromatopsie', blurredVision: 'flou' };
  for (const v of Object.keys(noms)) {
    await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: v });
    await p.waitForTimeout(150);
    await p.locator(sel).first().screenshot({ path: `${prefixe}-${noms[v]}.png` });
  }
  console.log('ok');
  await b.close();
})();
