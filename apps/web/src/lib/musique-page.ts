// Quelle musique la page de la télé joue, écran par écran. Le plateau Godot joue les siennes (partie.gd, `_musique`) : jamais
// deux musiques à la fois.

export interface MomentTele {
  /** Groupe d’écrans affiché : « lobby », « introduction », « mini_jeu »… */
  ecran: string;
  /** Musique déclarée par le mini-jeu affiché (registre des mini-jeux). */
  musiqueMiniJeu?: string | undefined;
  sousPhase: string | null;
  pause: boolean;
}

/** Clé du manifeste, ou null : la page se tait. */
export function musiqueDeLaPage(m: MomentTele): string | null {
  // La musique du lobby continue jusqu’au plateau (elle se tait d’elle-même sous la voix du film).
  if (m.ecran === "lobby" || m.ecran === "introduction") return "musique_lobby";
  if (m.ecran === "mini_jeu" && m.sousPhase !== "resultats" && !m.pause) return m.musiqueMiniJeu ?? null;
  return null;
}
