// Quand montrer la vidéo de la « Balade ministère » ?
//
// À chaque démarrage, le lecteur YouTube affiche pendant quelques secondes son bouton pause et le titre de la vidéo,
// ville comprise. Rien ne permet de l’en empêcher : on garde donc le rideau, ou les indices, le temps qu’il s’efface.

/** Durée de l’habillage du lecteur après le début de la lecture (3 à 6 s mesurées le 22/12/2026, PC très chargé). */
export const HABILLAGE_MS = 6000;
/** Le rideau ne vole pas plus de temps que cela aux joueurs, même si l’habillage est encore là. */
export const RETARD_MAX_MS = 2500;

export type EcranBalade = "rideau" | "indices" | "video";

export interface MomentBalade {
  maintenant: number;
  /** Début de la devinette, heure du serveur. */
  ouvertA: number;
  /** Depuis quand la vidéo avance sans arrêt ; `null` si elle n’avance pas. */
  litDepuis: number | null;
}

export function ecranBalade({ maintenant, ouvertA, litDepuis }: MomentBalade): EcranBalade {
  if (maintenant < ouvertA) return "rideau";
  if (litDepuis === null) return "indices";
  if (maintenant >= litDepuis + HABILLAGE_MS) return "video";
  // Partie pendant le chargement : un peu de rideau en plus. Partie en retard : les indices sont déjà là, ils restent.
  if (litDepuis <= ouvertA) return maintenant < ouvertA + RETARD_MAX_MS ? "rideau" : "video";
  return "indices";
}

/** Prochaine heure où `ecranBalade` peut changer d’avis, ou `null`. */
export function prochainChangement({ maintenant, ouvertA, litDepuis }: MomentBalade): number | null {
  const heures = [ouvertA, ...(litDepuis === null ? [] : [ouvertA + RETARD_MAX_MS, litDepuis + HABILLAGE_MS])];
  const suivantes = heures.filter((h) => h > maintenant);
  return suivantes.length > 0 ? Math.min(...suivantes) : null;
}
