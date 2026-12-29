// Quelle musique la page de la télé joue, écran par écran. Le plateau Godot joue les siennes (partie.gd, `_musique`) : jamais
// deux musiques à la fois.

export interface MomentTele {
  /** Groupe d’écrans affiché : « lobby », « introduction », « mini_jeu »… */
  ecran: string;
  /** Musique du mini-jeu affiché, pour la vue du moment (registre des mini-jeux). */
  musiqueMiniJeu?: string | null | undefined;
  /** Le mini-jeu est une scène du plateau : elle a sa propre musique, du début à la fin. */
  parLePlateau?: boolean;
  sousPhase: string | null;
  pause: boolean;
}

/** Celle qui attend au retour sur le plateau : elle accompagne les résultats et les récompenses. */
const RETOUR = "musique_plateau";

/** Clé du manifeste (ou mélange de clés, « a+b »), ou null : la page se tait. */
export function musiqueDeLaPage(m: MomentTele): string | null {
  // La musique du lobby continue jusqu’au plateau (elle se tait d’elle-même sous la voix du film).
  if (m.ecran === "lobby" || m.ecran === "introduction") return "musique_lobby";
  if (m.pause) return null;
  if (m.ecran === "recompenses") return RETOUR;
  if (m.ecran !== "mini_jeu" || m.parLePlateau) return null;
  return m.musiqueMiniJeu ?? (m.sousPhase === "resultats" ? RETOUR : null);
}
