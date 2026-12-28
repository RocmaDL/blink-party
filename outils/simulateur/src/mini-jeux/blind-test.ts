import type { MessageBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import type { ModuleReponseMiniJeu } from "./registre.js";

/** Réponses au hasard : le simulateur n’entend pas l’extrait. */
const TITRES = ["Billie Jean", "Get Lucky", "Alors on danse", "Rolling in the Deep", "Take On Me", "Bad Guy"];

function saisie(vue: unknown): Extract<VueTelephoneBlindTest, { etape: "saisie" }> | null {
  const v = vue as VueTelephoneBlindTest | null;
  return v?.etape === "saisie" ? v : null;
}

export const blindTest: ModuleReponseMiniJeu = {
  id: "blind-test",
  manche: (vue) => saisie(vue)?.manche ?? 0,
  attenteMs: () => 3000 + Math.random() * 8000,
  creerMessage(vue): MessageBlindTest | null {
    const v = saisie(vue);
    return v ? { manche: v.manche, texte: TITRES[Math.floor(Math.random() * TITRES.length)]! } : null;
  },
};
