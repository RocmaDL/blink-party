// Rendu image par image d’une scène de motion.html : node rendre.js <scene> <durée s> <dossier> [requête] [fps] [transparent]
const { chromium } = require('playwright');
const [scene, duree, dossier, req = '', fps = '30', transp = ''] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`file://${__dirname}/motion/motion.html?scene=${scene}&${req}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  require('fs').mkdirSync(dossier, { recursive: true });
  const n = Math.round(parseFloat(duree) * parseInt(fps));
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.allerA(t), (i * 1000) / parseInt(fps));
    await p.screenshot({ path: `${dossier}/${String(i).padStart(5, '0')}.png`, omitBackground: !!transp });
  }
  await b.close();
})();
