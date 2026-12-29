// Quels mots proposer au dessinateur de « Trait pour trait », et quand leurs lettres tombent. Un mot proposé ne revient pas dans
// la même partie ; d’un tour à l’autre de la soirée, on lit la suite de la même liste mélangée, donc d’autres mots.
import type { ContexteMiniJeu } from "./contrat.js";
import { Alea } from "../moteur/alea.js";
import { DESSINS } from "./trait-pour-trait-dessins.js";
import { MOTS, type MotTrait } from "./trait-pour-trait-mots.js";

/** Mots de chaque difficulté réservés à un tour de la soirée : plus qu’une partie n’en propose. */
const PAR_TOUR = 15;
/** Même chose pour les mots des bots : un seul des trois sert vraiment. */
const PAR_TOUR_BOT = 11;
/** Sans la graine de la soirée, la liste est coupée en quatre : deux tours voisins n’ont aucun mot en commun. */
const PARTS = 4;

/** Les lettres tombent entre ces deux parts du temps de dessin. */
const LETTRES_DE = 0.25;
const LETTRES_A = 0.88;

/** Jamais plus de la moitié du mot. */
export const lettresAuPlus = (lettres: number): number => Math.floor(lettres / 2);

/** La part du temps de dessin (0 à 1) où tombe la lettre de rang `k`, ou `null` si elles sont toutes tombées. */
export const partDeLaLettre = (k: number, lettres: number): number | null =>
  k < lettresAuPlus(lettres) ? LETTRES_DE + ((LETTRES_A - LETTRES_DE) * k) / lettresAuPlus(lettres) : null;

export interface TirageMots {
  /** Trois mots, du plus facile au plus difficile. `faciles` : trois mots faciles, pour l’entraînement. */
  proposer(pourUnBot: boolean, faciles?: boolean): MotTrait[];
  /** Le mot choisi ne servira plus. */
  retirer(mot: MotTrait): void;
}

export function creerTirage(ctx: Pick<ContexteMiniJeu, "alea" | "numeroTour"> & { graineSoiree?: number }, avecBots: boolean): TirageMots {
  const { graineSoiree } = ctx;
  const melange = new Alea(graineSoiree ?? ctx.alea.entier(0, 2 ** 31 - 1));
  const tour = Math.max(0, ctx.numeroTour - 1);
  const pile = (mots: MotTrait[], parTour: number): MotTrait[] => {
    if (graineSoiree === undefined) {
      const part = mots.filter((_, i) => i % PARTS === tour % PARTS);
      return melange.melanger(part.length >= parTour ? part : mots);
    }
    const tous = melange.melanger(mots);
    const debut = (tour * parTour) % tous.length;
    return [...tous.slice(debut), ...tous.slice(0, debut)];
  };
  const dessinables = MOTS.filter((m) => m.mot in DESSINS);
  // Un mot qu’un bot dessinera peut-être n’est pas proposé à un joueur.
  const libres = avecBots ? MOTS.filter((m) => !(m.mot in DESSINS)) : [...MOTS];
  const piles = [0, 1, 2].map((d) => pile(libres.filter((m) => m.difficulte === d), PAR_TOUR));
  const pileBots = pile(dessinables, PAR_TOUR_BOT);

  return {
    proposer(pourUnBot, faciles = false) {
      // L’essai prend la fin des listes : ses mots ne reviennent pas dans la partie qui suit.
      if (faciles) return (pourUnBot ? pileBots.filter((m) => m.difficulte === 0) : (piles[0] as MotTrait[])).slice(-3);
      // Les mots qu’un bot écarte, personne ne les a vus : le prochain bot les retrouve.
      if (pourUnBot) return pileBots.slice(0, 3).sort((a, b) => a.difficulte - b.difficulte);
      return piles.map((p) => {
        const mot = p.shift() as MotTrait;
        p.push(mot);
        return mot;
      });
    },
    retirer(mot) {
      const i = pileBots.indexOf(mot);
      if (i >= 0) pileBots.push(...pileBots.splice(i, 1));
    },
  };
}
