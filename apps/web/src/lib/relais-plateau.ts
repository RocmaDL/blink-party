import type { EtatPublic, Evenement } from "@blink/shared";
import type { ConfigPlateau, PontPlateau } from "./pont-plateau";

/**
 * Relais entre la salle (serveur) et le pont de l’iframe Godot. Une seule instance par page télé :
 * l’iframe n’est jamais rechargée, même quand le plateau est masqué pendant un mini-jeu.
 *
 * - `majEtat` : garde le dernier état et le transmet au plateau ;
 * - `recevoir` : transmet chaque lot d’événements, dans l’ordre, sans doublon d’identifiant ;
 * - `majVisible(true)` : au retour sur le plateau, renvoie l’état courant (Godot se recale) ;
 * - chaque `fini` de Godot est relayé au serveur (`confirmer`), une seule fois par identifiant.
 */
export interface RelaisPlateau {
  majEtat(etat: EtatPublic): void;
  recevoir(lot: Evenement[]): void;
  majVisible(visible: boolean): void;
  detruire(): void;
}

export interface OptionsRelais {
  pont: PontPlateau;
  config: ConfigPlateau;
  /** Reçoit les identifiants des événements que Godot a fini de jouer (envoi `tele:fini` au serveur). */
  confirmer: (ids: string[]) => void;
}

export function creerRelaisPlateau({ pont, config, confirmer }: OptionsRelais): RelaisPlateau {
  const transmis = new Set<string>();
  const acquittes = new Set<string>();
  let dernierEtat: EtatPublic | null = null;
  let visible = false;

  pont.envoyerConfig(config);
  const arretFini = pont.surFini((ids) => {
    const neufs = ids.filter((id) => !acquittes.has(id));
    if (neufs.length === 0) return;
    neufs.forEach((id) => acquittes.add(id));
    confirmer(neufs);
  });

  return {
    majEtat(etat) {
      dernierEtat = etat;
      pont.envoyerEtat(etat);
    },
    recevoir(lot) {
      const neufs = lot.filter((e) => !transmis.has(e.id));
      if (neufs.length === 0) return;
      neufs.forEach((e) => transmis.add(e.id));
      pont.envoyerEvenements(neufs);
    },
    majVisible(v) {
      const revient = v && !visible;
      visible = v;
      if (revient && dernierEtat) pont.envoyerEtat(dernierEtat);
    },
    detruire() {
      arretFini();
    },
  };
}
