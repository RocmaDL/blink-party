import { formaterHeure } from "./format.ts";

// Valeur de `JOUEURS_MIN` (@blink/shared). Non importée : l’index de `shared` réexporte
// avec des spécifieurs « .js » que `node --test` ne résout pas vers les fichiers .ts.
const JOUEURS_MIN = 3;

/** Ligne 1 : l’état du lobby seul (joueurs manquants ou Capitaine prêt). */
export function ligneEtatLobby(nbJoueurs: number, pseudoCapitaine: string | null): string {
  const manque = JOUEURS_MIN - nbJoueurs;
  return manque > 0
    ? `Encore ${manque} joueur${manque === 1 ? "" : "s"} pour décoller`
    : `${pseudoCapitaine || "Le Capitaine"} peut lancer la partie`;
}

export interface MorceauxReglages {
  duree: string;
  esprit: string;
  /** `null` tant que l’heure de fin n’est pas connue. */
  fin: string | null;
}

/** Les trois morceaux de la ligne 2, pour animer chacun séparément. */
export function morceauxReglagesLobby(
  dureeMinutes: number,
  preset: "fete" | "competition" | undefined,
  heureFinEstimee: number | null,
): MorceauxReglages {
  return {
    duree: `${dureeMinutes} min`,
    esprit: (preset ?? "fete") === "fete" ? "Fête" : "Compétition",
    fin: heureFinEstimee === null ? null : `fin vers ${formaterHeure(heureFinEstimee)}`,
  };
}

/** Ligne 2 : « 60 min · Fête · fin vers 12 h 34 » (sans la fin si inconnue). */
export function ligneReglagesLobby(
  dureeMinutes: number,
  preset: "fete" | "competition" | undefined,
  heureFinEstimee: number | null,
): string {
  const { duree, esprit, fin } = morceauxReglagesLobby(dureeMinutes, preset, heureFinEstimee);
  return [duree, esprit, fin].filter((m) => m !== null).join(" · ");
}
