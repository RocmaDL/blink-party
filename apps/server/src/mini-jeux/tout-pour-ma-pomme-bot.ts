// Mini-jeu « Tout pour ma pomme » : quatre caractères de bots, reconnaissables en deux ou trois coffres.
// Un bot ne garde aucun état et ne connaît que la vue de son téléphone : les promesses affichées, et sur chaque pion le nombre
// de rafles et de promesses rompues. Son caractère vient de `niveau`, tiré une fois pour toute la partie.
import type { JoueurPomme, MessagePomme, PromessePomme, VueTelephonePomme } from "@blink/shared";
import type { AleaMiniJeu, BotMiniJeu } from "./contrat.js";

/**
 * - `loyal` : dit ce qu’il fait, et partage presque toujours.
 * - `rancunier` : partage, mais rend chaque coup, et prévient avant.
 * - `bluffeur` : fait le contraire de ce qu’il annonce.
 * - `profiteur` : promet de partager, et se sert dès que la voie a l’air libre.
 */
export type CaracterePomme = "loyal" | "rancunier" | "bluffeur" | "profiteur";
const CARACTERES: readonly CaracterePomme[] = ["loyal", "rancunier", "bluffeur", "profiteur"];
export const caractereDe = (niveau: number): CaracterePomme => CARACTERES[Math.min(3, Math.floor(niveau * 4))] as CaracterePomme;

type VueJeu = Extract<VueTelephonePomme, { etape: "jeu" }>;

const autresDe = (v: VueJeu): JoueurPomme[] => v.joueurs.filter((x) => x.joueurId !== v.moi.joueurId && v.groupes[v.groupe]?.membres.includes(x.joueurId));

/** Quelqu’un de mon coffre a raflé plus souvent que moi : le compte n’y est pas. */
const compteARendre = (v: VueJeu): boolean => autresDe(v).some((x) => x.rafles > v.moi.rafles);

/** Chances que cette personne rafle, vues de la table : ce qu’elle annonce, ce que vaut sa parole, ce qu’elle a déjà fait. */
export function soupcon(x: JoueurPomme, promesse: PromessePomme | undefined, manchesJouees: number): number {
  const habitude = (x.rafles + 0.7) / (manchesJouees + 2);
  if (!promesse || promesse === "mystere") return habitude;
  const ment = (x.mensonges + 0.5) / (manchesJouees + 2);
  const annonce = promesse === "rafle" ? 1 - ment : ment;
  return annonce * 0.7 + habitude * 0.3;
}

/**
 * Plus il y a de mains autour d’un coffre, moins on a de chances d’être seul à y plonger la sienne : on ose moins souvent.
 * 1 à deux ou trois, moins de la moitié à huit.
 */
const audace = (v: VueJeu, vitesse: number): number => Math.min(1, 3 / (v.groupes[v.groupe]?.membres.length ?? 3)) ** vitesse;

const soupcons = (v: VueJeu): number[] => {
  const promesses = new Map(v.promesses.map((p) => [p.joueurId, p.promesse]));
  return autresDe(v).map((x) => soupcon(x, promesses.get(x.joueurId), v.manche.numero - 1));
};
/** Deux rafles en trois manches, ou au moins trois et presque une manche sur deux : toute la table a compris. */
const seSertToujours = (v: VueJeu): boolean =>
  autresDe(v).some((x) => {
    const part = x.rafles / Math.max(1, v.manche.numero - 1);
    return (x.rafles >= 2 && part > 0.6) || (x.rafles >= 3 && part > 0.46);
  });
/**
 * Quelqu’un de ce coffre se sert à chaque fois : partager le laisserait partir avec tout, alors la table lui barre la route.
 * Chacun s’en charge avec la même chance, réglée pour qu’au moins une personne le fasse presque toujours, quelle que soit la
 * taille du coffre. Sinon, à huit, tout le monde s’y mettrait. Rend 0 si personne n’exagère.
 */
const barrer = (v: VueJeu): number => (seSertToujours(v) ? 1 - 0.06 ** (1 / Math.max(1, autresDe(v).length * 0.75)) : 0);

function promettre(v: VueJeu, caractere: CaracterePomme, alea: AleaMiniJeu): PromessePomme {
  const de = alea.suivant();
  switch (caractere) {
    case "loyal":
      // Même pour barrer la route, il le dit avant.
      return de < barrer(v) ? "rafle" : de < 0.94 ? "partage" : "mystere";
    case "rancunier":
      // Il prévient avant de rendre un coup. À grande table, il choisit son moment.
      return de < Math.max(barrer(v), compteARendre(v) ? 0.5 * audace(v, 1.8) : 0) ? "rafle" : de < 0.96 ? "partage" : "mystere";
    case "bluffeur":
      // Entouré de monde, il annonce surtout qu’il va rafler : ça fait peur, et ça ne coûte rien.
      return de < 0.45 * audace(v, 1.6) ? "partage" : "rafle";
    case "profiteur":
      return de < 0.65 ? "partage" : "mystere";
  }
}

/** Chances de rafler, de 0 à 1. */
export function envieDeRafler(v: VueJeu, caractere: CaracterePomme): number {
  /** Chances que personne d’autre ne rafle. */
  const voieLibre = soupcons(v).reduce((p, s) => p * (1 - s), 1);
  const gros = v.manche.derniere || v.manche.coup === "double" ? 0.05 * audace(v, 1) : 0;
  switch (caractere) {
    case "loyal":
      return v.maPromesse === "rafle" ? 0.97 : v.maPromesse === "partage" ? 0.03 : Math.max(0.06, barrer(v));
    case "rancunier":
      if (v.maPromesse === "rafle") return 0.95;
      return v.maPromesse === "partage" ? 0.04 : Math.max(barrer(v), compteARendre(v) ? 0.5 * audace(v, 1.8) : 0.04);
    case "bluffeur":
      return v.maPromesse === "partage" ? 0.88 : v.maPromesse === "rafle" ? 0.08 : 0.4 * audace(v, 1.2);
    case "profiteur":
      return Math.min(0.85, Math.max(barrer(v), (0.08 + 0.8 * voieLibre) * audace(v, 1.1)) + gros);
  }
}

export const botPomme: BotMiniJeu<VueTelephonePomme, MessagePomme> = {
  question(vue) {
    if (vue.etape !== "jeu") return null;
    if (vue.mode === "parole") return vue.maPromesse === null ? `parole-${vue.manche.numero}` : null;
    if (vue.mode !== "choix") return null;
    // La télé compte les mains : chaque nouveau compte repose la question, même à qui a déjà choisi.
    if (vue.fuite !== null) return `choix-${vue.manche.numero}-${vue.fuite}`;
    return vue.monChoix === null ? `choix-${vue.manche.numero}` : null;
  },

  repondre({ vue, niveau, alea }) {
    if (vue.etape !== "jeu") return [];
    const caractere = caractereDe(niveau);
    const manche = vue.manche.numero;
    if (vue.mode === "parole") {
      // On écoute un peu, puis on se lance ; de temps en temps, on préfère ne rien promettre.
      if (alea.suivant() < 0.03) return [];
      return [{ apresMs: Math.round(2_000 + alea.suivant() ** 1.3 * 9_000), message: { manche, promesse: promettre(vue, caractere, alea) } }];
    }
    if (vue.monChoix === null) {
      const choix = alea.suivant() < envieDeRafler(vue, caractere) ? "rafle" : "partage";
      // Le compte vient de bouger : on se décide avant qu’il bouge encore.
      const apresMs = vue.fuite ? 1_000 + alea.suivant() * 900 : 1_500 + alea.suivant() * 5_000;
      return [{ apresMs: Math.round(apresMs), message: { manche, choix } }];
    }
    // Celui qui profite et celui qui bluffe suivent le compte : d’autres mains que la leur, ils reculent ; aucune, ils osent,
    // et d’autant moins qu’on est nombreux à voir ce même zéro.
    if (caractere !== "profiteur" && caractere !== "bluffeur") return [];
    if (vue.fuite === null) return [];
    const autresMains = vue.fuite - (vue.monChoix === "rafle" ? 1 : 0);
    const mieux = autresMains >= 1 ? "partage" : "rafle";
    if (mieux === vue.monChoix || alea.suivant() > (mieux === "partage" ? 0.6 : 0.4 * audace(vue, 1.4))) return [];
    return [{ apresMs: Math.round(1_000 + alea.suivant() * 1_500), message: { manche, choix: mieux } }];
  },
};
