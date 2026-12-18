// Identifiant d’appareil : généré une fois par téléphone et gardé dans localStorage.
// Pas de crypto.randomUUID() : absent en HTTP sur certains navigateurs.

const CLE = "blink:appareilId";

function hasard(): string {
  const octets = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(octets);
  } else {
    for (let i = 0; i < octets.length; i++) octets[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(octets, (o) => o.toString(16).padStart(2, "0")).join("");
}

export function lireAppareilId(): string {
  try {
    const existant = window.localStorage.getItem(CLE);
    if (existant && existant.length >= 16) return existant;
    const neuf = `${hasard()}${Date.now().toString(36)}`;
    window.localStorage.setItem(CLE, neuf);
    return neuf;
  } catch {
    // Stockage refusé (navigation privée stricte) : identifiant valable le temps de la page.
    return `tmp${hasard()}`;
  }
}
