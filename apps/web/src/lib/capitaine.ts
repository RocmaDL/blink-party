// Le Capitaine côté écran : qui peut prendre son rang, qui peut relancer sa pause, et ce que la pause dit à la table.
import type { EtatPublic, JoueurPublic } from "@blink/shared";

type EtatPause = Pick<EtatPublic, "pause" | "capitaineId" | "joueurs">;

/** Phrase d’une pause de dépannage sans explication. */
export const PHRASE_PAUSE = "On règle un petit souci.";

/** Qui peut devenir Capitaine : un vrai joueur, téléphone branché. Le serveur vérifie les mêmes choses. */
export function candidatsCapitaine(etat: Pick<EtatPublic, "joueurs">, moi: string): JoueurPublic[] {
  return etat.joueurs.filter((j) => j.id !== moi && !j.estBot && j.connecte);
}

const capitaineDe = (etat: EtatPause): JoueurPublic | undefined => etat.joueurs.find((j) => j.id === etat.capitaineId);

/** Le Capitaine lève sa pause ; si son téléphone est coupé, n’importe quel joueur le peut. Jamais une pause de dépannage. */
export function peutReprendre(etat: EtatPause, moi: string | null): boolean {
  if (etat.pause?.par !== "capitaine" || moi === null) return false;
  return moi === etat.capitaineId || !capitaineDe(etat)?.connecte;
}

/** La phrase sous « Partie en pause » : la table sait qui attendre. */
export function phrasePause(etat: EtatPause): string {
  if (etat.pause?.message) return etat.pause.message;
  if (etat.pause?.par !== "capitaine") return PHRASE_PAUSE;
  const capitaine = capitaineDe(etat);
  return capitaine?.connecte ? `${capitaine.pseudo} relance quand vous êtes prêts.` : "Relancez depuis un téléphone quand vous êtes prêts.";
}
