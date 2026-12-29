// Types partagés du mini-jeu « Trait pour trait » : un joueur dessine au doigt sur son téléphone, son dessin se trace en
// direct sur la télé, et les autres écrivent le mot qu’ils reconnaissent. Des lettres tombent peu à peu pour les aider.
// Le serveur envoie ces vues dans « miniJeu:vue » et reçoit les messages dans « miniJeu ».
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { Souvenir } from "../souvenirs.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_TRAIT_POUR_TRAIT = "trait-pour-trait";

/** La feuille est carrée. Chaque coordonnée va de 0 à `TRAIT_GRILLE` - 1. */
export const TRAIT_GRILLE = 512;
/** Points gardés pour un dessin entier : au-delà, le crayon est usé. Une vue ne doit pas dépasser 16 Ko. */
export const TRAIT_POINTS_MAX = 4000;
export const TRAIT_TRAITS_MAX = 120;
/** Points au plus dans un message de téléphone (2 Ko). */
export const TRAIT_POINTS_PAR_MESSAGE = 200;
export const TRAIT_MOT_MAX = 20;
/** Épaisseurs du crayon, en unités de la grille. */
export const TRAIT_TAILLES = [6, 14, 34] as const;
/** Nombre de couleurs de la palette. La dernière est celle du papier : c’est la gomme. */
export const TRAIT_COULEURS = 9;
export const TRAIT_GOMME = TRAIT_COULEURS - 1;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Points à plat (x, y, x, y…) vers trois caractères par point. Arrondit et ramène dans la feuille. */
export function encoderPoints(points: readonly number[]): string {
  const borner = (n: number) => Math.min(TRAIT_GRILLE - 1, Math.max(0, Math.round(n)));
  let texte = "";
  for (let i = 0; i + 1 < points.length; i += 2) {
    const n = borner(points[i]!) * TRAIT_GRILLE + borner(points[i + 1]!);
    texte += ALPHABET[n >> 12]! + ALPHABET[(n >> 6) & 63]! + ALPHABET[n & 63]!;
  }
  return texte;
}

/** L’inverse d’`encoderPoints`. Un texte abîmé donne `null`. */
export function decoderPoints(texte: string): number[] | null {
  if (texte.length % 3 !== 0) return null;
  const points: number[] = [];
  for (let i = 0; i < texte.length; i += 3) {
    const [a, b, c] = [ALPHABET.indexOf(texte[i]!), ALPHABET.indexOf(texte[i + 1]!), ALPHABET.indexOf(texte[i + 2]!)];
    if (a < 0 || b < 0 || c < 0) return null;
    const n = a * 4096 + b * 64 + c;
    points.push(Math.floor(n / TRAIT_GRILLE), n % TRAIT_GRILLE);
  }
  return points;
}

export interface TraitDessine {
  /** Donné par le téléphone, croissant dans un même dessin. */
  id: number;
  /** De 0 à `TRAIT_COULEURS` - 1. */
  couleur: number;
  /** Rang dans `TRAIT_TAILLES`. */
  taille: number;
  /** Voir `encoderPoints`. */
  points: string;
}

/** Message d’un téléphone. `tour` : le numéro du dessin auquel il répond. */
export type MessageTrait =
  /** Dessinateur : le mot choisi parmi les trois. */
  | { tour: number; choix: number }
  /**
   * Dessinateur : une portion de trait. `depuis` : rang du premier point envoyé, pour qu’une portion reçue deux fois ne
   * change rien. Quatre à huit messages par seconde au plus.
   */
  | { tour: number; trait: TraitDessine & { depuis: number } }
  /** Dessinateur : retirer ce trait. Le numéro évite d’en retirer deux si le message arrive deux fois. */
  | { tour: number; annuler: number }
  /** Dessinateur : retirer tous les traits jusqu’à ce numéro compris. */
  | { tour: number; effacer: number }
  /** Les autres : leur réponse, en lettres de A à Z, espace et trait d’union compris. */
  | { tour: number; mot: string };

/** Une case du mot : une lettre dévoilée, une lettre cachée (`null`), ou un séparateur montré dès le début. */
export type CaseMot = { lettre: string | null; separateur?: boolean };

export interface JoueurTrait {
  joueurId: IdJoueur;
  points: number;
  /** Rang d’arrivée de sa bonne réponse sur ce dessin, à partir de 1 ; `null` s’il cherche encore. */
  trouve: number | null;
}

export interface TourTrait {
  /** Numéro du dessin, à partir de 1. */
  tour: number;
  /** « Dessin 3 sur 8 », « Dessin d’essai ». */
  titre: string;
  dessinateurId: IdJoueur;
  /** Entraînement : rien ne compte. */
  essai: boolean;
}

/** `Souvenir.donnees` d’un dessin (`genre: "dessin"`) : les traits, dans l’ordre où ils ont été faits. */
export interface DonneesDessin {
  mot: string;
  traits: TraitDessine[];
  /** Combien l’ont trouvé. */
  trouves: number;
}

/** Le dessin d’un souvenir, ou `null` si ses données ne sont pas celles d’un dessin (elles sortent d’une base, on ne s’y fie pas). */
export function lireSouvenirDessin({ genre, donnees }: Pick<Souvenir, "genre" | "donnees">): DonneesDessin | null {
  const d = donnees as Partial<DonneesDessin> | null;
  if (genre !== "dessin" || typeof d !== "object" || d === null || typeof d.mot !== "string" || !Array.isArray(d.traits)) return null;
  const justes = d.traits.every((t: Partial<TraitDessine> | null) => typeof t?.points === "string" && decoderPoints(t.points) !== null && TRAIT_TAILLES[t.taille as number] !== undefined && Number(t.couleur) >= 0 && Number(t.couleur) < TRAIT_COULEURS);
  return justes ? { mot: d.mot, traits: d.traits, trouves: Number(d.trouves) || 0 } : null;
}

/** Vue de la Télé. Le mot n’y est jamais avant la révélation. */
export type VueTeleTrait =
  | { etape: "intro"; regle: string }
  | (TourTrait & { etape: "jeu"; mode: "choix"; joueurs: JoueurTrait[]; finA: number; dureeMs: number })
  /** Aucun mot choisi à temps : ce joueur passe son tour. */
  | (TourTrait & { etape: "jeu"; mode: "passe"; joueurs: JoueurTrait[] })
  | (TourTrait & {
      etape: "jeu";
      mode: "dessin";
      joueurs: JoueurTrait[];
      traits: TraitDessine[];
      cases: CaseMot[];
      /** Les dernières réponses fausses, la plus récente à la fin. Jamais une réponse presque juste. */
      essais: { id: number; joueurId: IdJoueur; mot: string }[];
      finA: number;
      dureeMs: number;
    })
  | (TourTrait & {
      etape: "jeu";
      mode: "revelation";
      joueurs: JoueurTrait[];
      traits: TraitDessine[];
      mot: string;
      gains: { joueurId: IdJoueur; gain: number }[];
      finA: number;
      dureeMs: number;
    })
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; points: number; trouves: number }[];
      /** Le dessin deviné par le plus de monde, à revoir une dernière fois. */
      meilleur: { dessinateurId: IdJoueur; mot: string; traits: TraitDessine[] } | null;
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. Le mot n’est envoyé qu’au dessinateur, et aux autres à la révélation. */
export type VueTelephoneTrait =
  | { etape: "intro"; regle: string }
  | (TourTrait & { etape: "choix"; /** Le dessinateur seulement : trois mots, du plus facile au plus difficile. */ mots: string[] | null; finA: number; dureeMs: number })
  | (TourTrait & { etape: "passe" })
  | (TourTrait & { etape: "dessine"; mot: string; /** Pour reprendre après une coupure. */ traits: TraitDessine[]; trouves: number; sur: number; finA: number; dureeMs: number })
  | (TourTrait & {
      etape: "devine";
      /** Faux tant que la feuille est blanche. */
      commence: boolean;
      /** Le dessin de la télé, en petit au-dessus du clavier : on n’a pas à lever les yeux à chaque lettre. Vide une fois trouvé. */
      traits: TraitDessine[];
      cases: CaseMot[];
      /** Mon dernier essai : `presque` à une lettre près, dit à moi seul. */
      dernier: { id: number; mot: string; verdict: "faux" | "presque" | "juste" } | null;
      trouve: number | null;
      gain: number;
      finA: number;
      dureeMs: number;
    })
  | (TourTrait & { etape: "revelation"; mot: string; gain: number; points: number; rang: number })
  | { etape: "resultats"; rang: number; points: number; issue: IssueMiniJeu };
