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

/**
 * Une vidéo pas encore partie à cette heure montrerait la ville au lever du rideau, même en l’attendant `RETARD_MAX_MS`. Inutile
 * de laisser la tablée devant un rideau jusqu’au bout : les indices arrivent tout de suite, avant même l’ouverture.
 */
const tropTard = (ouvertA: number): number => ouvertA + RETARD_MAX_MS - HABILLAGE_MS;

export function ecranBalade({ maintenant, ouvertA, litDepuis }: MomentBalade): EcranBalade {
  const propre = litDepuis === null ? Infinity : litDepuis + HABILLAGE_MS;
  // Partie à temps : le rideau, puis la vidéo dès que l’habillage est effacé (`RETARD_MAX_MS` après l’ouverture au plus).
  if (litDepuis !== null && litDepuis <= tropTard(ouvertA)) return maintenant < Math.max(ouvertA, propre) ? "rideau" : "video";
  // Pas partie, ou trop tard : les indices, et ils restent jusqu’à ce que l’image soit propre.
  if (maintenant >= propre) return "video";
  return maintenant < tropTard(ouvertA) ? "rideau" : "indices";
}

/** Prochaine heure où `ecranBalade` peut changer d’avis, ou `null`. */
export function prochainChangement({ maintenant, ouvertA, litDepuis }: MomentBalade): number | null {
  const heures = [tropTard(ouvertA), ouvertA, ...(litDepuis === null ? [] : [litDepuis + HABILLAGE_MS])];
  const suivantes = heures.filter((h) => h > maintenant);
  return suivantes.length > 0 ? Math.min(...suivantes) : null;
}
