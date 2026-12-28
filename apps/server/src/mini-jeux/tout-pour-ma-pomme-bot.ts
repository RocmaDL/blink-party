// Mini-jeu « Tout pour ma pomme » : quatre caractères de bots, reconnaissables en deux ou trois coffres.
// Un bot ne garde aucun état et ne connaît que la vue de son téléphone : le coffre, et sur chaque pion le nombre de rafles déjà
// révélées. Son caractère vient de `niveau`, tiré une fois pour toute la partie.
// Les nombres viennent de la simulation d’équilibre (fiche du jeu) : contre eux, aucune conduite fixe ne gagne à coup sûr.
import type { MessagePomme, VueTelephonePomme } from "@blink/shared";
import type { BotMiniJeu } from "./contrat.js";

/**
 * - `honnete` : partage presque toujours.
 * - `rancunier` : partage, mais plonge la main à son tour dès qu’un autre a raflé plus que lui.
 * - `flambeur` : tente sa chance, d’autant plus que le dernier coffre approche.
 * - `calculateur` : compte ce que rapporte chaque geste d’après les habitudes de la table.
 */
export type CaracterePomme = "honnete" | "rancunier" | "flambeur" | "calculateur";
export const CARACTERES_POMME: readonly CaracterePomme[] = ["honnete", "rancunier", "flambeur", "calculateur"];
export const caractereDe = (niveau: number): CaracterePomme => CARACTERES_POMME[Math.min(3, Math.floor(niveau * 4))] as CaracterePomme;

type VueJeu = Extract<VueTelephonePomme, { etape: "jeu" }>;
type Compte = { pieces: number; rafles: number };

/** Ce qu’on sait en regardant la table : rien d’autre que ce qui a déjà été révélé. */
export interface TablePomme {
  coffre: number;
  mise: number;
  /** Coffres déjà ouverts. */
  ouverts: number;
  dernier: boolean;
  moi: Compte;
  autres: Compte[];
}

export const lireTable = (v: VueJeu): TablePomme => ({
  coffre: v.coffre,
  mise: v.mise,
  ouverts: v.manche.numero - 1,
  dernier: v.manche.derniere,
  moi: v.moi,
  autres: v.joueurs.filter((x) => x.joueurId !== v.moi.joueurId),
});

const joueursDe = (t: TablePomme): number => t.autres.length + 1;
/** Plus il y a de mains autour du coffre, moins on a de chances d’être seul à y plonger la sienne : on ose moins souvent. */
const oser = (t: TablePomme, mains: number): number => Math.min(0.85, mains / joueursDe(t));

/** Quelqu’un se sert presque à chaque fois : toute la table l’a vu. */
const seSertToujours = (t: TablePomme): boolean => t.autres.some((x) => x.rafles >= 2 && x.rafles / t.ouverts > 0.6);
/**
 * Partager laisserait cette personne partir avec tout, alors la table lui barre la route. Chacun s’en charge avec la même chance,
 * réglée pour que quelqu’un le fasse neuf fois sur dix quel que soit le nombre de joueurs. Rend 0 si personne n’exagère.
 */
const barrer = (t: TablePomme): number => (seSertToujours(t) ? 1 - 0.11 ** (1 / Math.max(1, t.autres.length * 0.75)) : 0);

/** Chances que cette personne rafle, d’après ce qu’elle a déjà fait. Au premier coffre, un peu moins d’une main par table. */
const habitude = (t: TablePomme, x: Compte): number => (x.rafles + 2.7 / joueursDe(t)) / (t.ouverts + 3);

/** Ce que rapportent en moyenne les deux gestes, si chaque autre joueur rafle avec cette chance-là. */
export function esperances(t: TablePomme, chances: readonly number[]): Record<"partage" | "rafle", number> {
  /** `mains[k]` : chances que k autres raflent. */
  let mains = [1];
  for (const p of chances) {
    const suite = Array<number>(mains.length + 1).fill(0);
    mains.forEach((x, k) => {
      suite[k] = (suite[k] ?? 0) + x * (1 - p);
      suite[k + 1] = (suite[k + 1] ?? 0) + x * p;
    });
    mains = suite;
  }
  const n = joueursDe(t);
  const aucune = mains[0] ?? 0;
  let partage = aucune * Math.floor(t.coffre / n);
  for (let k = 2; k < n; k++) partage += (mains[k] ?? 0) * Math.floor(t.coffre / (n - k));
  return { partage, rafle: aucune * t.coffre - (1 - aucune) * Math.min(t.mise, t.moi.pieces) };
}

/** Chances de rafler, de 0 à 1. */
export function envieDeRafler(t: TablePomme, caractere: CaracterePomme): number {
  switch (caractere) {
    case "honnete":
      return Math.max(0.11, barrer(t));
    case "rancunier":
      return Math.max(barrer(t), t.autres.some((x) => x.rafles > t.moi.rafles) ? oser(t, 1.95) : 0.17);
    case "flambeur":
      return oser(t, t.dernier ? 2.3 : 1.86);
    case "calculateur": {
      const e = esperances(t, t.autres.map((x) => habitude(t, x)));
      return Math.max(barrer(t), e.rafle > e.partage ? oser(t, 2.06) : 0.19);
    }
  }
}

export const botPomme: BotMiniJeu<VueTelephonePomme, MessagePomme> = {
  question(vue) {
    return vue.etape === "jeu" && vue.mode === "choix" && vue.monChoix === null ? `choix-${vue.manche.numero}` : null;
  },

  repondre({ vue, niveau, alea }) {
    if (vue.etape !== "jeu" || vue.mode !== "choix" || vue.monChoix !== null) return [];
    const choix = alea.suivant() < envieDeRafler(lireTable(vue), caractereDe(niveau)) ? "rafle" : "partage";
    // Le temps de lire les deux boutons, puis d’hésiter. Rien dans ce délai ne dépend du choix : la télé montre qui a choisi.
    return [{ apresMs: Math.round(1_800 + alea.suivant() ** 1.4 * 6_500), message: { manche: vue.manche.numero, choix } }];
  },
};
