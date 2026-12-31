// Les moments où le regard passe de la télé au téléphone (retours de la première partie) : décompte commun, balade à
// regarder avant la carte, objet offert que la télé annonce.
import type { EtatPublic, VueTeleBaladeMystere, VueTelephoneBaladeMystere } from "@blink/shared";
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
export function vueBalade(depuis: number, de: Partial<Extract<VueTelephoneBaladeMystere, { etape: "devinette" }>> = {}): Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> {
  const ouvertA = Date.now() - depuis;
  return { etape: "devinette", manche: 1, manches: 4, fois: 1, derniere: false, entrainement: false, ouvertA, finMancheA: ouvertA + 90_000, epingle: null, fini: false, finis: 1, presents: 5, ...de };
}

/** La même balade à la télé. La vidéo vient de YouTube : sans réseau, l’aperçu montre les deux phrases de secours. */
export function vueTeleBalade(depuis: number): Extract<VueTeleBaladeMystere, { mode: "devinette" }> {
  const { ouvertA, finMancheA } = vueBalade(depuis);
  return {
    etape: "jeu", mode: "devinette", manche: 1, manches: 4, fois: 1, derniere: false, entrainement: false, ouvertA, finMancheA, son: false,
    video: { id: "KddgxG8u4W4", debut: 600 }, chargementMs: 5_000, devinetteMs: 90_000,
    poses: ["j1", "j2", "j3"], finis: ["j1"], attendus: ["j2", "j3", "j4", "j5"], secours: ["À 1 100\u00a0km au sud-est de Paris", "À 2 150\u00a0km au nord-ouest du Caire"], classement: null,
  };
}
