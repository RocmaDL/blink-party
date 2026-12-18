// Second enregistrement : télé 1920 x 1080 et téléphone 390 x 844, interface propre (sans badge Next ni bouton du son).
const { chromium } = require('playwright');
const V = process.env.V;
const CSS = 'nextjs-portal{display:none!important}.btn-son{display:none!important}';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctxT = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: V + '/partie2/tele', size: { width: 1920, height: 1080 } } });
  await ctxT.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, CSS);
  const tele = await ctxT.newPage();
  const t0 = Date.now(); const marques = [];
  const marque = (m) => { const t = ((Date.now() - t0) / 1000).toFixed(1); marques.push([t, m]); console.log(t, m); };
  await tele.goto('http://localhost:3000/'); await tele.getByText('Scanne pour embarquer').waitFor({ timeout: 60000 }); marque('lobby');
  const code = tele.url().split('/').pop();
  await tele.waitForFunction(() => window.__plateauTele && window.__plateauTele.pret, null, { timeout: 180000 }).catch(() => {});
  marque('plateau_pret');
  await tele.waitForTimeout(2000);
  const ctxP = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, recordVideo: { dir: V + '/partie2/tel', size: { width: 390, height: 844 } } });
  await ctxP.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, CSS);
  const tel = await ctxP.newPage();
  await tel.goto('http://localhost:3000/j/' + code); marque('tel_arrive');
  await tel.locator('#pseudo').waitFor(); await tel.waitForTimeout(1500);
  await tel.locator('#pseudo').pressSequentially('Rocma', { delay: 160 }); await tel.waitForTimeout(900);
  await tel.getByRole('button', { name: 'Embarquer' }).click(); marque('embarque');
  await tel.waitForTimeout(2500);
  for (let i = 0; i < 4; i++) { await tel.getByRole('button', { name: 'Ajouter un bot' }).click(); await tel.waitForTimeout(1600); marque('bot'); }
  await tel.waitForTimeout(2500);
  await tel.getByRole('button', { name: 'Lancer la partie' }).click(); marque('lancer');
  const vu = new Set();
  while (Date.now() - t0 < 900000) {
    const txtT = (await tele.locator('body').textContent().catch(() => '')).replace(/\s+/g, ' ');
    for (const [cle, re] of [['mini_jeu', /Clin d’œil n°/], ['gains', /Les gains du clin d’œil/], ['filant', /Un Blink filant va tomber/], ['podium', /soirée, c’est/]]) if (re.test(txtT) && !vu.has(cle)) { vu.add(cle); marque(cle); }
    for (const nom of ['Lancer', 'Lancer le dé', 'Acheter le Blink', 'Garder mes pièces', 'Rien pour moi']) { const l = tel.getByRole('button', { name: nom, exact: true }); if (await l.count() && await l.first().isEnabled().catch(() => false)) { await tel.waitForTimeout(1200); await l.first().click({ timeout: 800 }).catch(() => {}); marque('clic ' + nom); } }
    const r = tel.locator('button.bp-route').first(); if (await r.count()) { await tel.waitForTimeout(1800); await r.click({ timeout: 800 }).catch(() => {}); marque('route'); }
    const champ = tel.getByLabel(/Ton estimation/); if (await champ.count() && !vu.has('estimation')) { await tel.waitForTimeout(1800); await champ.pressSequentially('140', { delay: 300 }).catch(() => {}); await tel.waitForTimeout(800); await tel.getByRole('button', { name: 'Envoyer' }).click({ timeout: 800 }).catch(() => {}); vu.add('estimation'); marque('estimation'); }
    if (vu.has('podium')) { await tele.waitForTimeout(10000); break; }
    await tel.waitForTimeout(600);
  }
  marque('fin');
  require('fs').writeFileSync(V + '/partie2/marques.json', JSON.stringify(marques, null, 1));
  await ctxP.close(); await ctxT.close(); await b.close();
})();
