/* Service worker de Blink Party : il ne met en cache que la page hors ligne.
   Jamais l’API, ni le WebSocket (port 2567), ni les pages du jeu.
   La page hors ligne est réactualisée depuis le réseau : à l’installation, puis au plus une fois par heure
   après une navigation réussie. Le nom du cache ne change donc plus d’une version à l’autre. */
const CACHE = "blink-hors-ligne";
const PAGE_HORS_LIGNE = "/hors-ligne.html";
const RAFRAICHIR_TOUTES_LES_MS = 60 * 60 * 1000;
let dernierRafraichissement = 0;

async function rafraichirPageHorsLigne() {
  try {
    const reponse = await fetch(PAGE_HORS_LIGNE, { cache: "reload" });
    if (!reponse.ok) return;
    const cache = await caches.open(CACHE);
    await cache.put(PAGE_HORS_LIGNE, reponse);
    dernierRafraichissement = Date.now();
  } catch {
    /* hors ligne : on garde la copie existante */
  }
}

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(rafraichirPageHorsLigne().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  // Seulement les navigations : tout le reste passe directement par le réseau.
  if (requete.mode !== "navigate") return;
  evenement.respondWith(
    fetch(requete).then(
      (reponse) => {
        if (Date.now() - dernierRafraichissement > RAFRAICHIR_TOUTES_LES_MS) evenement.waitUntil(rafraichirPageHorsLigne());
        return reponse;
      },
      () => caches.match(PAGE_HORS_LIGNE).then((r) => r || Response.error()),
    ),
  );
});
