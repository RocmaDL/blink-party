import type { EtatPublic, Evenement } from "@blink/shared";
import { garderEtat } from "./heure-serveur.ts";
import type { ConfigPlateau, PontPlateau } from "./pont-plateau";

/**
 * Relais entre la salle (serveur) et le pont de l’iframe Godot. Une seule instance par page télé :
 * l’iframe n’est jamais rechargée, même quand le plateau est masqué pendant un mini-jeu.
 *
 * - `majEtat` : garde le dernier état et le transmet au plateau ;
 * - `recevoir` : transmet chaque lot d’événements, dans l’ordre, sans doublon d’identifiant ;
 * - `majVisible(true)` : au retour sur le plateau, renvoie l’état courant, à l’heure du moment (Godot se recale) ;
 * - un rechargement de l’iframe (nouveau `pret`) : après config et état, les lots non acquittés sont renvoyés dans l’ordre ;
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
  // Lots transmis dont tous les événements ne sont pas encore acquittés, dans l’ordre d’envoi :
  // renvoyés après l’état si l’iframe se recharge en plein lot (Godot a tout perdu).
  let enAttente: Evenement[][] = [];
  let dejaPret = pont.estPret();
  let dernierEtat: (() => EtatPublic) | null = null;
  let visible = false;

  pont.envoyerConfig(config);
  const arretFini = pont.surFini((ids) => {
    const neufs = ids.filter((id) => !acquittes.has(id));
    if (neufs.length === 0) return;
    neufs.forEach((id) => acquittes.add(id));
    enAttente = enAttente
      .map((lot) => lot.filter((e) => !acquittes.has(e.id)))
      .filter((lot) => lot.length > 0);
    confirmer(neufs);
  });
  const arretPret = pont.surPret(() => {
    // Le pont a déjà renvoyé config et état ; le premier `pret` vide aussi sa propre file.
    if (!dejaPret) {
      dejaPret = true;
      return;
    }
    for (const lot of enAttente) pont.envoyerEvenements(lot);
  });

  return {
    majEtat(etat) {
      dernierEtat = garderEtat(etat);
      pont.envoyerEtat(etat);
    },
    recevoir(lot) {
      const neufs = lot.filter((e) => !transmis.has(e.id));
      if (neufs.length === 0) return;
      neufs.forEach((e) => transmis.add(e.id));
      enAttente.push(neufs);
      pont.envoyerEvenements(neufs);
    },
    majVisible(v) {
      const revient = v && !visible;
      visible = v;
      if (revient && dernierEtat) pont.envoyerEtat(dernierEtat());
    },
    detruire() {
      arretFini();
      arretPret();
    },
  };
}
