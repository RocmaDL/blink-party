// Contrat d’une attraction de quartier (docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md, section 4).
// Un fichier par attraction. Un module décrit ce qu’il propose et ce que fait chaque réponse ; le moteur
// (moteur/halte-moteur.ts et attraction-moteur.ts) s’occupe de la halte, des absents et de la télé.
import type { IdAttraction, IdCase, OptionAttraction, QuartierPlateau, TypeCase } from "@blink/shared";
import type { Alea } from "../moteur/alea.js";
import type { ApiObjets } from "../moteur/api.js";
import type { ReglagesAttractions } from "../moteur/reglages.js";
import type { AttractionEtat, JoueurEtat } from "../moteur/types.js";

export interface ContexteAttraction {
  api: ApiObjets;
  /** `attractions` de reglages.json. */
  reglages: ReglagesAttractions;
  joueur: JoueurEtat;
  /** Halte en cours, ou null quand le moteur demande seulement s’il y a quelque chose à faire ici. */
  halte: AttractionEtat | null;
  /** Ce que rapporte une Pousse, stade après stade ; un seul montant là où elle ne grandit pas. */
  peagesPousse: number[];
  /** Places permises pour le Blink dans ce quartier (jamais sur un joueur, ni juste devant lui) ; vide : aucune. */
  placesBlink(quartier: QuartierPlateau): IdCase[];
  /** Déplace le Blink sur cette case (événement `blink_deplace`), prise dans `placesBlink`. */
  deplacerBlink(vers: IdCase): void;
}

/** Ce que donne une réponse : le temps que la télé met à la montrer, et si la question se repose après. */
export interface SuiteAttraction {
  dureeMs: number;
  encore?: boolean;
}

export interface ModuleAttraction {
  id: IdAttraction;
  /** Type de case du plateau qui porte cette attraction. */
  typeCase: TypeCase;
  nom: string;
  /** Ce que l’on peut y faire, en 45 signes au plus : le téléphone l’écrit sous le nom. */
  consigne(ctx: ContexteAttraction): string;
  /** Réponses proposées, sans `passer`. Celles qui sont hors de portée restent, avec leur raison (courte : 24 signes). */
  options(ctx: ContexteAttraction): OptionAttraction[];
  /** Applique une réponse disponible. */
  choisir(ctx: ContexteAttraction, option: OptionAttraction): SuiteAttraction;
  /** Joueur absent, ou `passer` : la réponse jouée alors ; null, ou absente : repartir sans rien faire. */
  parDefaut?(ctx: ContexteAttraction): string | null;
  /** Réponse d’un bot parmi les options disponibles, ou `passer`. */
  bot(ctx: ContexteAttraction, options: OptionAttraction[], alea: Alea): string;
}

/** « 1 pièce », « 8 pièces », insécables. */
export function nPieces(n: number): string {
  return `${n}\u00a0pièce${n > 1 ? "s" : ""}`;
}

/** Raison d’un prix hors de portée, ou undefined si le joueur peut payer. */
export function manque(joueur: JoueurEtat, prix: number): string | undefined {
  return joueur.pieces >= prix ? undefined : `Il te manque ${nPieces(prix - joueur.pieces)}`;
}

/** Option complète : disponible s’il n’y a pas de raison de la refuser. */
export function option(o: Omit<OptionAttraction, "disponible" | "raison">, raison?: string): OptionAttraction {
  return { ...o, disponible: raison === undefined, ...(raison === undefined ? {} : { raison }) };
}
