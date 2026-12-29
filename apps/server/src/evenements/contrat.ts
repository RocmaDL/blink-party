// Contrat d’un événement du plateau (docs/superpowers/specs/2026-12-22-evenements-aleatoires.md). Un fichier par
// événement. Un module décrit : où il se passe, ce qu’il dit, ce qu’il fait à l’annonce, au coup annoncé ou après un
// choix. Les effets qui durent un tour sont lus par le moteur dans l’état (moteur/evenements-effets.ts).
import type { CoteTournesol, IdCase, IdEvenement, IdJoueur, OptionEvenement, QuartierPlateau } from "@blink/shared";
import type { Alea } from "../moteur/alea.js";
import type { ApiEffets } from "../moteur/api.js";
import type { ReglagesEvenement } from "../moteur/reglages.js";
import type { EvenementEtat, JoueurEtat } from "../moteur/types.js";

export interface ContexteEvenement {
  api: ApiEffets;
  /** Réglages de cet événement (`evenements.liste.<id>` de reglages.json). */
  params: ReglagesEvenement;
  /** Navettes ouvertes pendant le tour qui commence. */
  ouvertes: ReadonlySet<number>;
  /** Sortie de la Clairière ouverte pendant ce tour, ou null si les deux le sont. */
  cote: CoteTournesol | null;
  /** Coup de pouce aux derniers permis (faux en préréglage « Compétition »). */
  aidePermise: boolean;
  /** Places permises pour le Blink dans ce quartier (jamais sur un joueur, ni juste devant lui) ; vide : aucune. */
  placesBlink(quartier: QuartierPlateau): IdCase[];
  /** Déplace le Blink sur cette case (événement `blink_deplace`), prise dans `placesBlink`. */
  deplacerBlink(vers: IdCase): void;
}

/** Ce que le tirage décide : la zone, les joueurs visés, le nombre à montrer. */
export interface CibleEvenement {
  quartier?: QuartierPlateau;
  cases?: IdCase[];
  joueurs?: IdJoueur[];
  valeur?: number;
  options?: OptionEvenement[];
}

/** Ce que donne un choix ou un danger : la phrase d’abord (la scène s’ouvre dessus), puis l’effet. */
export interface ResultatEvenement {
  texte: string;
  /** Joueurs et cases à montrer pendant la scène, s’ils diffèrent de ceux de l’annonce. */
  joueurs?: IdJoueur[];
  cases?: IdCase[];
  appliquer?(): void;
}

export interface ChoixEvenement {
  consigne: string;
  /** Réponse d’un joueur absent, ou que le Capitaine a passé ; null : il s’abstient. */
  parDefaut: string | null;
  bot(ctx: ContexteEvenement, joueur: JoueurEtat, options: OptionEvenement[], alea: Alea): string;
  /** `reponses` : celles des joueurs, complétées par `parDefaut` ; une abstention n’y figure pas. */
  resoudre(ctx: ContexteEvenement, e: EvenementEtat, reponses: Record<IdJoueur, string>): ResultatEvenement;
}

export interface ModuleEvenement {
  id: IdEvenement;
  nom: string;
  /** Nombre de tours où l’effet compte, celui de l’annonce compris. 0 : tout est dit et fait à l’annonce. */
  dureeTours: 0 | 1 | 2;
  /** Vrai : annoncé un tour à l’avance, `frapper` est appelé au début du tour suivant. */
  danger?: boolean;
  /** Vrai s’il facilite l’achat d’un Blink : écarté dès qu’un joueur a `blinks_max_pour_aide` Blinks. */
  aideBlink?: boolean;
  /** Tire la zone, les joueurs ou le nombre. Null : l’événement n’a pas de sens maintenant, un autre est tiré. */
  preparer(ctx: ContexteEvenement): CibleEvenement | null;
  /** Phrase de l’annonce : 20 mots au plus, elle se lit à trois mètres. */
  texte(ctx: ContexteEvenement, cible: CibleEvenement): string;
  /** Rappel pendant le tour : 6 mots au plus. */
  rappel(ctx: ContexteEvenement, cible: CibleEvenement): string;
  /** Effet immédiat, juste après l’annonce. */
  appliquer?(ctx: ContexteEvenement, e: EvenementEtat): void;
  /** Le danger annoncé frappe. */
  frapper?(ctx: ContexteEvenement, e: EvenementEtat): ResultatEvenement;
  choix?: ChoixEvenement;
}

export function nombre(params: ReglagesEvenement, cle: string): number {
  const v = params[cle];
  if (typeof v !== "number") throw new Error(`Réglage d’événement manquant : ${cle}`);
  return v;
}

/** « 1 pièce », « 8 pièces ». */
export function nPieces(n: number): string {
  return `${n}\u00a0pièce${n > 1 ? "s" : ""}`; // insécable : « 8 » ne finit pas une ligne de titre
}

/** « Léa », « Léa et Tom », « Léa, Tom et Zoé ». */
export function liste(noms: string[]): string {
  return noms.length <= 1 ? (noms[0] ?? "") : `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`;
}
