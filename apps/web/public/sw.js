/* Service worker de Blink Party : il ne met en cache que la page hors ligne.
   Jamais l’API, ni le WebSocket (port 2567), ni les pages du jeu. */
const CACHE = "blink-hors-ligne-v1";
const PAGE_HORS_LIGNE = "/hors-ligne.html";

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(PAGE_HORS_LIGNE)).then(() => self.skipWaiting()),
  );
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
    fetch(requete).catch(() => caches.match(PAGE_HORS_LIGNE).then((r) => r || Response.error())),
  );
});
