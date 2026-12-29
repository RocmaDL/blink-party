// Écriture de l’album en base, avec de nouveaux essais : une base occupée quelques secondes ne doit pas faire perdre un dessin.
import type { SouvenirsPartie } from "../moteur/souvenirs-moteur.js";
import type { Persistance } from "../persistance/interface.js";

/** Attente avant chaque nouvel essai. Le podium vient bien après : l’album a le temps d’arriver. */
export const REPRISES_MS = [2_000, 10_000, 30_000];

/** Vrai si les souvenirs sont en base, faux si tous les essais ont échoué. Ne lève jamais d’exception. */
export async function enregistrerAvecReprises(
  persistance: Pick<Persistance, "enregistrerSouvenirs">,
  ajout: SouvenirsPartie,
  reprises: readonly number[] = REPRISES_MS,
): Promise<boolean> {
  for (let essai = 0; ; essai++) {
    try {
      await persistance.enregistrerSouvenirs(ajout);
      return true;
    } catch (e) {
      console.error(`[persistance] souvenirs, essai ${essai + 1} sur ${reprises.length + 1} :`, e);
      const attente = reprises[essai];
      if (attente === undefined) return false;
      await new Promise<void>((suite) => void setTimeout(suite, attente).unref?.());
    }
  }
}
