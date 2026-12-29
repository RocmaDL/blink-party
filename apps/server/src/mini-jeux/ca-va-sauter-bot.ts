// Les bots de « Ça va sauter » : ils cherchent un mot courant, le tapent lettre par lettre, se trompent parfois, et
// sèchent parfois assez longtemps pour que la bombe leur saute dans les mains. Plus la tension monte, plus ils tapent
// vite et mal, et plus ils envoient n’importe quoi. Éliminés, ils soufflent de temps en temps sur la bombe des autres.
import { ID_CA_VA_SAUTER, SAUTER_MOT_MAX, type MessageCaVaSauter, type VueTelephoneCaVaSauter } from "@blink/shared";
import type { AleaMiniJeu, BotMiniJeu, EtapeBot } from "./contrat.js";
import { courantsAvec, LETTRES } from "./ca-va-sauter-dico/index.js";

/** De 0 (tout le monde a une idée) à 1 (les lettres les plus rares). */
const RARETE = new Map(LETTRES.map(([lettres], i) => [lettres, i / LETTRES.length]));
/** Un premier mot, puis d’autres idées s’il a déjà été dit. */
const ESSAIS = 3;
const LETTRES_MAX = 12;
/** Un éliminé regarde surtout : il souffle au plus une fois tous les tant de passages. */
const PASSAGES_PAR_SOUFFLE = 3;

/** Une faute de frappe : deux lettres échangées, ou une lettre oubliée. */
function fauteDeFrappe(mot: string, alea: AleaMiniJeu): string {
  const i = alea.entier(1, mot.length - 2);
  const [a, b] = [mot[i] as string, mot[i + 1] as string];
  return alea.suivant() < 0.5 && a !== b ? mot.slice(0, i) + b + a + mot.slice(i + 2) : mot.slice(0, i) + mot.slice(i + 1);
}

export const botCaVaSauter: BotMiniJeu<VueTelephoneCaVaSauter, MessageCaVaSauter, string> = {
  question(vue) {
    if (vue.etape !== "jeu" || vue.mode !== "tour") return null;
    if (vue.aMoi) return `${ID_CA_VA_SAUTER}-${vue.tour}`;
    return vue.place === null ? null : `souffle-${Math.floor(vue.tour / PASSAGES_PAR_SOUFFLE)}`;
  },

  repondre({ vue, reponse, niveau, alea }) {
    if (vue.etape !== "jeu") return [];
    if (!vue.aMoi) return alea.suivant() < 0.6 ? [{ apresMs: Math.round(3_200 + alea.suivant() * 5_000), message: { souffle: true } }] : [];
    const { tour, lettres } = vue;
    const rarete = RARETE.get(lettres) ?? 0.5;
    const idees = courantsAvec(lettres).filter((m) => m.length <= LETTRES_MAX);
    const mots: string[] = [];
    for (let i = 0; i < ESSAIS && idees.length > 0; i++) mots.push(...idees.splice(alea.entier(0, idees.length - 1), 1));
    // La dernière idée est la bonne réponse du serveur : jamais déjà dite. Par le réseau, le bot ne la connaît pas.
    if (reponse) mots.splice(ESSAIS - 1, 1, reponse);

    const etapes: EtapeBot<MessageCaVaSauter>[] = [];
    /** De 0 (tout va bien) à 1 (la panique), au moment où il tape : ce qu’il voyait en recevant la bombe, et le temps qui file. */
    const peur = (apresMs: number): number => (vue.entrainement ? 0 : Math.min(1, vue.tension + apresMs / 24_000) ** 2);
    const parTouche = 135 + (1 - niveau) * 120;
    let t = 1_050 + alea.suivant() * (1_300 + (1 - niveau) * 1_500 + rarete * 1_500);
    // Le trou : il finira par trouver, si la bombe lui en laisse le temps.
    if (alea.suivant() < 0.2 + (1 - niveau) * 0.14 + rarete * 0.14 + 0.14 * peur(0)) t += 3_000 + alea.suivant() * 13_000;

    const taper = (mot: string): void => {
      for (let i = 1; i <= mot.length; i++) {
        etapes.push({ apresMs: Math.round(t), message: { tour, frappe: mot.slice(0, i) } });
        // Même affolé, personne ne tape plus vite que ça.
        t += Math.max(105, parTouche * (0.6 + alea.suivant() * 0.9) * (1 - 0.25 * peur(t)));
      }
      t += 120 + alea.suivant() * 260;
      etapes.push({ apresMs: Math.round(t), message: { tour, mot } });
      t += 700 + alea.suivant() * 900;
    };
    for (const mot of mots) {
      const effroi = peur(t);
      // Dans la panique : un mot qui n’existe pas, ou coupé trop court.
      if (alea.suivant() < 0.12 * effroi * (1.3 - niveau)) taper(mot.slice(0, Math.max(3, mot.length - alea.entier(1, 3))));
      if (mot.length > 3 && alea.suivant() < 0.08 + 0.2 * effroi) taper(fauteDeFrappe(mot, alea).slice(0, SAUTER_MOT_MAX));
      taper(mot);
    }
    return etapes;
  },
};
