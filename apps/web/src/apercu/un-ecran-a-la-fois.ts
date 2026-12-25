// Les moments où le regard passe de la télé au téléphone (retours de la première partie) : décompte commun, balade à
// regarder avant la carte, indice du blind test recopié sur le téléphone, objet offert que la télé annonce.
import type { EtatPublic, VueTelephoneBaladeMystere, VueTelephoneBlindTest } from "@blink/shared";
import { etatBase, etatMiniJeu } from "./fixtures";

/** Une intro qui finit dans `dans` ms ; `jeu` : un autre mini-jeu que celui des exemples. */
export function etatDepart(dans: number, jeu?: { id: string; nom: string; regle: string }): EtatPublic {
  const e = etatMiniJeu("intro");
  return { ...e, phaseFinA: Date.now() + dans, miniJeu: e.miniJeu && { ...e.miniJeu, ...jeu } };
}

export const etatJeu = (id: string, nom: string): EtatPublic => {
  const e = etatMiniJeu("jeu");
  return { ...e, miniJeu: e.miniJeu && { ...e.miniJeu, id, nom, regle: "" } };
};

export const etatObjetAChoisir = (): EtatPublic => etatBase("recompenses", { phaseFinA: Date.now() + 15_000, objetAChoisir: "j3" });

/** `depuis` : temps écoulé depuis le début de la balade, négatif pendant le chargement. */
export function vueBalade(depuis: number): Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> {
  const ouvertA = Date.now() - depuis;
  return { etape: "devinette", manche: 2, serie: "premiere", fois: 1, ouvertA, finMancheA: ouvertA + 30_000, envoye: null, rang: null };
}

export function vueBlindTest(indice: boolean): Extract<VueTelephoneBlindTest, { etape: "saisie" }> {
  return {
    etape: "saisie", manche: 3, mode: "premiere", fois: 1, ecouteMs: 20_000, finA: Date.now() + (indice ? 7_000 : 16_000), trouve: null, points: 0,
    dernier: null, essais: 0, indice: indice ? { titre: "A•••• o• d••••", artiste: "S••••••" } : null,
  };
}
