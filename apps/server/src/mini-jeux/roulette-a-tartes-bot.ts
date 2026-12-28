// Mini-jeu « La roulette à tartes » : comment un bot vise, sort ses gadgets et parie.
// Il compte ce qui reste dans le canon, plus ou moins bien selon son niveau, et prend plus ou moins de risques selon son
// caractère. Il ne lit jamais le prochain projectile dans `reponse` : seulement les deux nombres qu’un joueur attentif
// aurait gardés en tête. Sans `reponse` (simulateur), il joue comme quelqu’un qui a oublié de compter.
import type { IdJoueur, MessageRoulette, ProjectileRoulette, VueTelephoneRoulette } from "@blink/shared";
import type { AleaMiniJeu, BotMiniJeu } from "./contrat.js";

/** Temps pour viser, et temps rendu après un gadget. S’il est rogné, la partie finit : plus de gadgets. */
export const CHOIX_MS = 12_000;
export const CHOIX_APRES_GADGET_MS = 7_000;

/** Ce que rend `bonneReponse()`. */
export interface ReponseRoulette {
  projectile: ProjectileRoulette;
  /** Tout le canon, dans l’ordre : une lettre par projectile. */
  ordre: string;
  tartes: number;
  confettis: number;
  actifId: IdJoueur;
}

type VueJeu = Extract<VueTelephoneRoulette, { etape: "jeu" }>;

/** De 0 (prudent) à 1 (tête brûlée) : tiré du niveau, sans lien visible avec lui, et constant pour toute la partie. */
export const audaceDe = (niveau: number): number => (niveau * 97.31) % 1;

/** La part de tartes que ce bot croit rester dans le canon. Distrait, il se trompe d’un projectile, ou ne sait plus. */
export function partDeTartes(reponse: Pick<ReponseRoulette, "tartes" | "confettis"> | undefined, niveau: number, alea: AleaMiniJeu): number {
  if (!reponse || alea.suivant() < 0.3 - 0.28 * niveau) return 0.5;
  const ecart = alea.suivant() < 0.45 - 0.35 * niveau ? alea.choisir([-1, 1]) : 0;
  const total = reponse.tartes + reponse.confettis;
  return Math.max(0, Math.min(total, reponse.tartes + ecart)) / Math.max(1, total);
}

/** Sur qui tirer : un peu plus souvent qui mène, ou qui n’a plus qu’une vie ; jamais toujours la même personne. */
function proie(cibles: readonly IdJoueur[], vue: VueJeu, alea: AleaMiniJeu): IdJoueur {
  const lignes = vue.joueurs.filter((x) => cibles.includes(x.joueurId));
  const tete = Math.max(...lignes.map((x) => x.points));
  const poids = lignes.map((x) => 1 + (x.points === tete && tete > 0 ? 0.6 : 0) + (x.vies === 1 && x.viesMax > 1 ? 0.5 : 0));
  let reste = alea.suivant() * poids.reduce((somme, p) => somme + p, 0);
  for (const [i, x] of lignes.entries()) if ((reste -= poids[i] as number) <= 0) return x.joueurId;
  return cibles[0] as IdJoueur;
}

/** Le gadget que ce bot sort maintenant, ou `null`. */
function gadgetDeBot(vue: VueJeu, part: number, audace: number, alea: AleaMiniJeu): MessageRoulette | null {
  const { moi, coup, vu } = vue;
  const envie = (g: (typeof moi.gadgets)[number], chance: number): boolean => moi.gadgets.includes(g) && alea.suivant() < chance;
  if (moi.vies < moi.viesMax && envie("serviette", 0.85)) return { coup, gadget: "serviette" };
  if (vu === null && part > 0.15 && part < 0.85 && envie("loupe", 0.55)) return { coup, gadget: "loupe" };
  if (!vue.doubleCreme && (vu === "tarte" || (vu === null && part >= 0.6)) && envie("double_creme", vu ? 0.85 : 0.45)) return { coup, gadget: "double_creme" };
  if (vu === null && part > 0.35 && part < 0.75 && envie("gouteur", 0.3)) return { coup, gadget: "gouteur" };
  const libres = vue.joueurs.filter((x) => x.joueurId !== moi.joueurId && x.vies > 0 && !x.ficele).map((x) => x.joueurId);
  if (libres.length > 0 && envie("ficelle", 0.25 + 0.2 * audace)) return { coup, gadget: "ficelle", victime: proie(libres, vue, alea) };
  return null;
}

export const botRoulette: BotMiniJeu<VueTelephoneRoulette, MessageRoulette, ReponseRoulette> = {
  question(vue) {
    if (vue.etape !== "jeu") return null;
    if (vue.aMoi) return vue.mode === "choix" ? `viser-${vue.coup}` : null;
    // Les paris restent ouverts pendant qu’un gadget sert : pas besoin d’attendre qu’il ait fini.
    if (!vue.peutParier || vue.pari !== null) return null;
    // Une question par projectile, la même avant et après un gadget : l’hésitation en cours continue. Un gadget coûte deux
    // coups et une place en main, leur somme ne bouge donc pas. Le goûteur, lui, annule les paris : la question change.
    const enMain = vue.joueurs.find((x) => x.joueurId === vue.actifId)?.gadgets ?? [];
    const repere = vue.coup + enMain.length * 2 + (vue.mode === "gadget" ? 1 : 0);
    return `parier-${vue.actifId}-${repere}-${enMain.includes("gouteur")}`;
  },

  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape !== "jeu") return [];
    const part = partDeTartes(reponse, niveau, alea);
    const audace = audaceDe(niveau);
    // Plus c’est incertain, plus on hésite : entre 1,5 et 6 s, moins quand le temps manque.
    const doute = 1 - Math.abs(part - 0.5) * 2;
    // Après un gadget, tout le monde a déjà réfléchi : le temps donné est plus court, la réponse aussi.
    const longueur = vue.dureeMs === CHOIX_MS ? 4_500 : 2_500;
    const hesite = 1_500 + (alea.suivant() * 0.75 + doute * 0.25) * longueur;
    const pressant = (vue.finA - maintenant) * (0.5 + alea.suivant() * 0.4);
    // Pendant un gadget, `finA` est la fin du gadget, pas celle des paris.
    const apresMs = Math.round(vue.mode === "choix" ? Math.min(hesite, pressant) : hesite);

    if (!vue.aMoi) {
      // Il parie ce qu’il croit, parfois l’inverse, pour le plaisir ; et de temps en temps il regarde la télé.
      if (alea.suivant() < 0.05) return [];
      const croit = part === 0.5 ? alea.suivant() < 0.5 : part > 0.5;
      const tarte = alea.suivant() < 0.22 - 0.14 * niveau ? !croit : croit;
      return [{ apresMs, message: { coup: vue.coup, pari: tarte ? "tarte" : "confettis" } }];
    }

    const presse = vue.dureeMs !== CHOIX_MS && vue.dureeMs !== CHOIX_APRES_GADGET_MS;
    const gadget = presse ? null : gadgetDeBot(vue, part, audace, alea);
    if (gadget) return [{ apresMs, message: gadget }];
    const autres = vue.cibles.filter((id) => id !== vue.moi.joueurId);
    // Une tête brûlée se vise encore à une chance sur deux ; un prudent, à une sur quatre. Sur sa dernière vie, on se calme.
    const seuil = 0.26 + 0.27 * audace - (vue.moi.vies === 1 ? 0.07 : 0);
    const risque = vue.vu === null ? part + (alea.suivant() - 0.5) * 0.12 : vue.vu === "tarte" ? 1 : 0;
    const cible = autres.length === 0 || risque < seuil ? vue.moi.joueurId : proie(autres, vue, alea);
    return [{ apresMs, message: { coup: vue.coup, cible } }];
  },
};
