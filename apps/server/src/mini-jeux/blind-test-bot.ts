// Bot du blind test. Il « connaît » certains morceaux, pas d’autres, tape parfois un mauvais titre d’abord, fait des fautes de
// frappe et met plusieurs secondes à écrire. À travers le réseau (simulateur), il n’a pas la réponse : il ne tape que des
// titres au hasard.
import type { MessageBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import { MORCEAUX_BLIND_TEST } from "./blind-test-catalogues/index.js";
import type { AleaMiniJeu, BotMiniJeu } from "./contrat.js";

export interface ReponseBlindTest {
  titre: string;
  artiste: string;
  oeuvre?: string;
}

/** Une lettre en trop, en moins ou à la mauvaise place dans un mot long, comme sur un petit clavier. */
function fauteDeFrappe(texte: string, alea: AleaMiniJeu): string {
  const mots = texte.split(" ");
  const longs = mots.flatMap((m, i) => (/^\p{L}{6,}$/u.test(m) ? [i] : []));
  if (longs.length === 0) return texte;
  const i = alea.choisir(longs);
  const mot = mots[i] as string;
  const k = alea.entier(2, mot.length - 2);
  mots[i] = alea.suivant() < 0.5 ? mot.slice(0, k) + mot.slice(k + 1) : mot.slice(0, k) + mot.charAt(k + 1) + mot.charAt(k) + mot.slice(k + 2);
  return mots.join(" ");
}

export const botBlindTest: BotMiniJeu<VueTelephoneBlindTest, MessageBlindTest, ReponseBlindTest> = {
  question: (vue) => (vue.etape === "saisie" && !vue.complet ? `extrait-${vue.manche}` : null),
  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape !== "saisie") return [];
    const taper = (apresMs: number, texte: string) => ({ apresMs, message: { manche: vue.manche, texte: alea.suivant() < 0.25 ? fauteDeFrappe(texte, alea) : texte } });
    const dernier = Math.max(3_000, vue.finA - maintenant - 1_000);
    const quand = Math.min(dernier, alea.entier(5_000, 21_000 - Math.round(8_000 * niveau)));

    // Une fois sur trois, il confond d’abord avec un autre morceau de la même catégorie.
    const etapes: { apresMs: number; message: MessageBlindTest }[] = [];
    const autres = MORCEAUX_BLIND_TEST.filter((m) => m.categorie === vue.categorie.id && m.titre !== reponse?.titre);
    if (alea.suivant() < 1 / 3 && autres.length > 0) {
      const autre = alea.choisir(autres);
      etapes.push(taper(Math.round(quand * 0.6), autre.oeuvre ?? autre.titre));
    }
    if (!reponse) return etapes;

    const sait = (chance: number): boolean => alea.suivant() < chance;
    if (reponse.oeuvre !== undefined) {
      if (sait(0.35 + 0.45 * niveau)) etapes.push(taper(quand, sait(0.15) ? `${reponse.oeuvre} ${reponse.artiste}` : reponse.oeuvre));
      return etapes;
    }
    const titre = sait(0.35 + 0.4 * niveau);
    const artiste = sait(0.3 + 0.4 * niveau);
    if (titre && artiste && sait(0.5)) etapes.push(taper(quand, `${reponse.titre} ${reponse.artiste}`));
    else {
      if (titre) etapes.push(taper(quand, reponse.titre));
      if (artiste) etapes.push(taper(Math.min(dernier, quand + alea.entier(2_000, 6_000)), reponse.artiste));
    }
    return etapes;
  },
};
