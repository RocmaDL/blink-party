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
    texte: "Le Blink s’achète en passant dessus. Plus tu en as, plus il te coûte cher. Le plus de Blinks gagne.",
    rappel: "Plus tu as de Blinks, plus le suivant coûte cher.",
  },
  station: {
    texte: "La Station : en passant devant ou en t’y arrêtant, achète des objets avec tes pièces.",
    rappel: "La Station : des objets contre des pièces.",
  },
  navette: {
    texte: "Une navette est un raccourci : un seul pas pour changer de quartier. Elle part si son vaisseau est à quai.",
    rappel: "Une navette part si son vaisseau est à quai.",
  },
  chaos: {
    texte: "La case Chaos tire un événement au hasard : bon ou mauvais, personne ne sait avant.",
    rappel: "Chaos : un événement au hasard.",
  },
  objets: {
    texte: "Un objet se joue au début de ton tour, avant le dé. Tu peux en porter trois au plus.",
    rappel: "Un objet se joue avant le dé.",
  },
  rattrapage: {
    texte: "Le rattrapage aide les derniers : remise à la Station et prime de pièces au mini-jeu.",
    rappel: "Rattrapage : remise et prime pour les derniers.",
  },
  tournesol: {
    texte: "Le Grand Tournesol n’ouvre qu’une route à la fois. Paie pour le tourner vers l’autre.",
    rappel: "Paie pour tourner le Tournesol.",
  },
  citerne: {
    texte: "Les pièces perdues coulent dans la Citerne, au centre. Arrête-toi pile dessus : tout est pour toi.",
    rappel: "Pile sur la Citerne : tout est pour toi.",
  },
  serre: {
    texte: "La Serre vend des Graines. Plante-en une sur ta case : qui passe dessus te paie.",
    rappel: "Une Graine plantée te rapporte des pièces.",
  },
  lunette: {
    texte: "La Lunette fait partir le Blink. C’est toi qui choisis son quartier.",
    rappel: "La Lunette envoie le Blink ailleurs.",
  },
  pie: {
    texte: "La Pie chipe pour toi. Des pièces, c’est gratuit ; un Blink, c’est très cher.",
    rappel: "La Pie chipe des pièces, ou un Blink.",
  },
  cueillette: {
    texte: "Chaque pomme remplit ton panier. Une seule est véreuse : elle fait tout perdre.",
    rappel: "Garde ton panier avant la pomme véreuse.",
  },
  duel: {
    texte: "Tu finis ton lancer sur une case occupée : duel de dés. Le plus petit dé paie l’autre.",
    rappel: "Case occupée : duel de dés.",
  },
  crepuscule: {
    texte: "Le soir tombe. Cases bleues, cases rouges, péages et duels comptent double jusqu’à la fin.",
    rappel: "Le soir, tout compte double.",
  },
  paris: {
    texte: "Pendant le tour des autres, parie tes pièces sur leur dé. Dès trois bonnes réponses d’affilée, chaque nouvelle rapporte un bonus.",
    rappel: "Parie sur le dé des autres.",
  },
  blinks_filants: {
    texte: "Les Blinks filants : à la fin, des catégories offrent un Blink de plus au meilleur joueur.",
    rappel: "Rappel : à la fin, les Blinks filants offrent un Blink de plus.",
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
