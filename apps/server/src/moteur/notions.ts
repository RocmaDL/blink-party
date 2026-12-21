// « Une notion, un moment » : chaque notion du jeu est présentée en entier la première fois qu’elle sert, puis
// rappelée par une demi-phrase. Le registre des notions vues vit dans l’état de la partie (`s.notionsVues`, remis à
// zéro au lancement). Une seule notion par lot d’événements : la seconde attend sa prochaine occurrence.
// Le serveur émet l’événement `notion` ; la télé (Godot) l’affiche en légende pendant `dureeMs` puis l’acquitte.
// L’attente de la télé de l’étape en cours est allongée de cette durée par `attendreTele` (voir `synchro-tele.ts`).
import type { Partie } from "./partie.js";

export interface TexteNotion {
  /** Texte complet, à la première rencontre. */
  texte: string;
  /** Demi-phrase de rappel, ensuite. */
  rappel: string;
}

/** Table des notions. Les identifiants sont ceux du contrat commun (section 6). */
export const NOTIONS: Record<string, TexteNotion> = {
  blink: {
    texte: "Le Blink : avec assez de pièces, achète-le en passant dessus. Le plus de Blinks gagne la partie.",
    rappel: "Le Blink s’achète avec assez de pièces.",
  },
  station: {
    texte: "La Station : arrête-toi sur cette case pour acheter des objets avec tes pièces.",
    rappel: "La Station : des objets contre des pièces.",
  },
  navette: {
    texte: "Une navette est un raccourci. Une seule est ouverte par manche, et la télé annonce laquelle.",
    rappel: "Une seule navette est ouverte par manche.",
  },
  chaos: {
    texte: "La case Chaos tire un événement au hasard : bon ou mauvais, personne ne sait avant.",
    rappel: "Chaos : un événement au hasard.",
  },
  objets: {
    texte: "Un objet se joue au début de ton tour, avant le dé. Tu peux en porter trois au plus.",
    rappel: "Un objet se joue avant le dé.",
  },
  rattrapage: {
    texte: "Le rattrapage aide les derniers : remise à la Station et prime de pièces au mini-jeu.",
    rappel: "Rattrapage : remise et prime pour les derniers.",
  },
  blinks_filants: {
    texte: "Les Blinks filants : à la fin, des catégories offrent un Blink de plus au meilleur joueur.",
    rappel: "Rappel : à la fin, les Blinks filants offrent un Blink de plus.",
  },
};

/** Durée de lecture plafonnée (ms) : une notion ne retient jamais la table plus de 11 s. */
export const DUREE_NOTION_MAX_MS = 11_000;

/** Durée de lecture d’un texte : 2 s + 0,35 s par mot, arrondie à 100 ms, plafonnée à 11 s. */
export function dureeLectureMs(texte: string): number {
  const mots = texte.trim().split(/\s+/).filter((m) => m.length > 0).length;
  const brut = 2000 + 350 * mots;
  return Math.min(DUREE_NOTION_MAX_MS, Math.round(brut / 100) * 100);
}

export function notionVue(p: Partie, id: string): boolean {
  return (p.s.notionsVues ?? []).includes(id);
}

/**
 * Présente une notion : émet l’événement `notion`, l’enregistre comme vue et allonge l’attente de la télé du lot.
 * Texte complet à la première fois, demi-phrase ensuite ; `rappel: true` impose la demi-phrase (rappels du lot P3).
 * Renvoie la durée de lecture (ms), ou 0 si rien n’a été émis (notion inconnue, ou une notion déjà présentée dans
 * ce lot d’événements : celle-ci attend sa prochaine occurrence).
 */
export function presenterNotion(p: Partie, id: string, options: { rappel?: boolean } = {}): number {
  const definition = NOTIONS[id];
  if (!definition || p.notionLot !== null) return 0;
  const premiere = !notionVue(p, id) && options.rappel !== true;
  const texte = premiere ? definition.texte : definition.rappel;
  const dureeMs = dureeLectureMs(texte);
  const evenementId = p.evenement({ type: "notion", notion: id, texte, premiere, dureeMs });
  if (!notionVue(p, id)) (p.s.notionsVues ??= []).push(id);
  p.s.notionEnCours = { notion: id, texte, premiere };
  p.notionLot = { dureeMs, ids: [evenementId] };
  p.signaler();
  return dureeMs;
}

/** Présente la notion seulement à sa première rencontre (cas des étapes du tour). */
export function presenterNotionSiNouvelle(p: Partie, id: string): number {
  return notionVue(p, id) ? 0 : presenterNotion(p, id);
}
