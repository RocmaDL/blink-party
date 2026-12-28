// Balade ministère : distances, et indices écrits pour le soir où la vidéo ne se lance pas (réseau lent, vidéo retirée,
// lecture refusée par YouTube). Tout est calculé à partir des coordonnées : rien n’est inventé, rien à tenir à jour.
import type { PositionBalade } from "@blink/shared";

export const RAYON_TERRE_KM = 6371;

/** Distance du grand cercle entre deux positions, en kilomètres (formule de haversine). */
export function distanceKm(a: PositionBalade, b: PositionBalade): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Villes que tout le monde situe à peu près sur une carte, avec leur complément (« de Paris », « du Caire »). */
const REPERES: readonly (PositionBalade & { nom: string; de: string })[] = [
  { nom: "Paris", de: "de Paris", lat: 48.8566, lon: 2.3522 },
  { nom: "New York", de: "de New York", lat: 40.758, lon: -73.9855 },
  { nom: "Rio de Janeiro", de: "de Rio de Janeiro", lat: -22.9068, lon: -43.1729 },
  { nom: "Le Caire", de: "du Caire", lat: 30.0444, lon: 31.2357 },
  { nom: "Le Cap", de: "du Cap", lat: -33.9249, lon: 18.4241 },
  { nom: "Tokyo", de: "de Tokyo", lat: 35.6764, lon: 139.65 },
  { nom: "Sydney", de: "de Sydney", lat: -33.8688, lon: 151.2093 },
  { nom: "Los Angeles", de: "de Los Angeles", lat: 34.0522, lon: -118.2437 },
];

/** Un repère trop proche donnerait la réponse (ou serait le lieu lui-même). */
const DISTANCE_MIN_KM = 500;

const DIRECTIONS = ["au nord", "au nord-est", "à l’est", "au sud-est", "au sud", "au sud-ouest", "à l’ouest", "au nord-ouest"] as const;

/** Direction vue sur la carte (et non le cap d’un avion) : c’est la carte du téléphone que le joueur regarde. */
export function directionSurLaCarte(depuis: PositionBalade, vers: PositionBalade): (typeof DIRECTIONS)[number] {
  const dLon = ((vers.lon - depuis.lon + 540) % 360) - 180;
  const milieu = (((depuis.lat + vers.lat) / 2) * Math.PI) / 180;
  const angle = (Math.atan2(dLon * Math.cos(milieu), vers.lat - depuis.lat) * 180) / Math.PI;
  return DIRECTIONS[Math.round(((angle + 360) % 360) / 45) % 8]!;
}

/** Deux distances à des villes connues : de quoi poser une épingle sans avoir vu une image. */
export function indicesPour(lieu: PositionBalade & { ville: string }): string[] {
  return REPERES.map((r) => ({ r, d: distanceKm(r, lieu) }))
    .filter(({ r, d }) => d >= DISTANCE_MIN_KM && r.nom !== lieu.ville)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2)
    .map(({ r, d }) => `À ${(Math.round(d / 50) * 50).toLocaleString("fr-FR")}\u00A0km ${directionSurLaCarte(r, lieu)} ${r.de}`);
}
