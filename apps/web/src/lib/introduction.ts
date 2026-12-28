// Règles d’affichage de l’introduction et du dé d’ordre : fonctions pures (testées avec `node --test`).
// Contrat : `EtatPublic.introduction` et `joueurs[].aAgi`, voir `packages/shared/src/protocole.ts`.

import type { EtatPublic, JoueurPublic } from "@blink/shared";

/** Durées affichées par les barres de temps : clés `intro_regles`, `intro_prets_max` et `choix_max` du rythme partagé
 * (`packages/shared/src/rythme.json`, lu par le serveur). Copiées ici pour les tests `node --test` ; un test vérifie
 * qu’elles restent égales au fichier. */
export const DUREE_REGLES_MS = 20_000;
export const DUREE_PRETS_MS = 30_000;
export const DUREE_DE_ORDRE_MS = 20_000;

/** Nombre de mots d’un texte (les ponctuations isolées ne comptent pas). */
export function compterMots(texte: string): number {
  return texte.split(/[\s\u00A0\u202F]+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
}

/** Durée de lecture de référence du contrat : 2 s plus 0,35 s par mot. */
export function dureeLectureMs(texte: string): number {
  return Math.round(2000 + 350 * compterMots(texte));
}

export interface ReglesIllustrees {
  icone: "de" | "piece" | "mira" | "blink" | "filant";
  texte: string;
}

/** Règles de la télé : lisibles en 20 s (testé). Espaces insécables avant « : ». */
export const TITRE_REGLES_TELE = "Comment on joue";
export const REGLES_TELE: readonly ReglesIllustrees[] = [
  { icone: "de", texte: "Lance le dé, choisis ta route, visite les attractions." },
  { icone: "piece", texte: "Case bleue\u00A0: des pièces. Case rouge\u00A0: tu en perds." },
  { icone: "mira", texte: "Entre les tours, un mini-jeu pour tous." },
  { icone: "blink", texte: "Le plus de Blinks gagne. Le Blink s’achète en pièces." },
  { icone: "filant", texte: "À la fin, des Blinks filants en offrent encore." },
];

/** Résumé pour le téléphone : trois lignes, pas plus. */
export const TITRE_REGLES_TEL = "Comment on joue";
export const REGLES_TEL: readonly string[] = [
  "À ton tour, lance le dé. Aux croisements, choisis ta route.",
  "Gagne des pièces pour acheter des Blinks, de plus en plus chers.",
  "Le plus de Blinks gagne. Des Blinks filants tombent à la fin.",
];

/** Joueurs concernés par « Tous prêts ? » : ceux qui n’ont pas été retirés de la partie. */
function joueursDeLIntro(etat: EtatPublic): JoueurPublic[] {
  return etat.joueurs.filter((j) => !j.effets.includes("retire"));
}

export interface CartePret {
  joueur: JoueurPublic;
  pret: boolean;
}

/** Les bots et les absents comptent comme prêts (contrat) ; les autres, quand ils ont appuyé. Le serveur ajoute à
 * `prets` les joueurs qu’il n’attend pas (profil pas encore validé), pour que la télé, le téléphone et lui comptent pareil. */
export function cartesPrets(etat: EtatPublic): CartePret[] {
  const prets = new Set(etat.introduction?.prets ?? []);
  return joueursDeLIntro(etat).map((joueur) => ({ joueur, pret: prets.has(joueur.id) || joueur.estBot || !joueur.connecte }));
}

export function decomptePrets(etat: EtatPublic): { prets: number; total: number } {
  const cartes = cartesPrets(etat);
  return { prets: cartes.filter((c) => c.pret).length, total: cartes.length };
}

/** Ce joueur a-t-il déjà appuyé sur « Je suis prêt » ? */
export function suisPret(etat: EtatPublic, joueurId: string): boolean {
  return (etat.introduction?.prets ?? []).includes(joueurId);
}

/**
 * Le calque « Qui commence ? » de la télé est visible pendant l’attente des dés : phase
 * `ordre_passage`, ordre pas encore fixé, et au moins un joueur qui n’a pas encore lancé (`aAgi` faux).
 * Dès que tous ont lancé (`aAgi` partout vrai : le serveur vide `ordreAttendus`), la révélation Godot
 * prend le relais ; à une égalité, seuls les ex æquo repassent à `aAgi` faux et le calque revient.
 */
export function calqueOrdreVisible(etat: EtatPublic): boolean {
  if (etat.phase !== "ordre_passage" || etat.ordre.length > 0) return false;
  return etat.joueurs.some((j) => !j.aAgi);
}
