// Quelle musique la page de la télé joue, écran par écran. Le plateau Godot joue les siennes (partie.gd, `_musique`) : jamais
// deux musiques à la fois.

export interface MomentTele {
  /** Groupe d’écrans affiché : « lobby », « introduction », « mini_jeu »… */
  ecran: string;
  /** Étape de l’introduction, null hors de cette phase. */
  introduction: "regles" | "prets" | "visite" | null;
  /** Musique déclarée par le mini-jeu affiché (registre des mini-jeux). */
  musiqueMiniJeu?: string | undefined;
  sousPhase: string | null;
  plateauPret: boolean;
}

/** Clé du manifeste, ou null : la page se tait. */
export function musiqueDeLaPage(m: MomentTele): string | null {
  if (m.ecran === "lobby") return "musique_lobby";
  // La présentation garde la musique du lobby jusqu’à la visite, que le plateau accompagne lui-même s’il est là.
  if (m.ecran === "introduction") return m.introduction === "visite" && m.plateauPret ? null : "musique_lobby";
  if (m.ecran === "mini_jeu" && m.sousPhase !== "resultats") return m.musiqueMiniJeu ?? null;
  return null;
}
