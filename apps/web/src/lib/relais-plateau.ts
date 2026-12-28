import type { EtatPublic, Evenement } from "@blink/shared";
import { garderEtat } from "./heure-serveur.ts";
import type { ConfigPlateau, PontPlateau } from "./pont-plateau";

/**
 * Âge au-delà duquel un lot n’est plus rejoué quand le plateau revient. Le serveur n’attend une étape que sa durée prévue
 * plus 8 s (`secours_marge`) : la partie est en général passée à la suite. S’il attendait encore, il avance.
 */
const LOT_PERIME_MS = 22_000;

/**
 * Relais entre la salle (serveur) et le pont de l’iframe Godot. Une seule instance par page télé :
 * l’iframe n’est jamais rechargée, même quand le plateau est masqué pendant un mini-jeu.
 *
 * - `majEtat` : garde le dernier état et le transmet au plateau ;
 * - `recevoir` : transmet chaque lot d’événements, dans l’ordre, sans doublon d’identifiant ;
 * - `majVisible(true)` : au retour sur le plateau, renvoie l’état courant, à l’heure du moment (Godot se recale) ;
 * - à chaque `pret` (premier chargement ou iframe rechargée) : après config et état, les lots non acquittés partent dans l’ordre ;
 *   les plus vieux sont acquittés sans être rejoués (l’état courant dit déjà leur résultat) ;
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
  // Lots dont tous les événements ne sont pas encore acquittés, dans l’ordre d’arrivée : envoyés après l’état quand Godot
  // est prêt, ou de nouveau si l’iframe se recharge en plein lot (il a tout perdu).
  let enAttente: { lot: Evenement[]; recuA: number }[] = [];
  let dernierEtat: (() => EtatPublic) | null = null;
  let visible = false;

  pont.envoyerConfig(config);
  const arretFini = pont.surFini((ids) => {
    const neufs = ids.filter((id) => !acquittes.has(id));
    if (neufs.length === 0) return;
    neufs.forEach((id) => acquittes.add(id));
    enAttente = enAttente
      .map(({ lot, recuA }) => ({ lot: lot.filter((e) => !acquittes.has(e.id)), recuA }))
      .filter(({ lot }) => lot.length > 0);
    confirmer(neufs);
  });
  const arretPret = pont.surPret(() => {
    // Le pont a déjà renvoyé config et état.
    const limite = performance.now() - LOT_PERIME_MS;
    const perimes = enAttente.filter(({ recuA }) => recuA < limite).flatMap(({ lot }) => lot.map((e) => e.id));
    enAttente = enAttente.filter(({ recuA }) => recuA >= limite);
    if (perimes.length > 0) {
      perimes.forEach((id) => acquittes.add(id));
      confirmer(perimes);
    }
    for (const { lot } of enAttente) pont.envoyerEvenements(lot);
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
      enAttente.push({ lot: neufs, recuA: performance.now() });
      if (pont.estPret()) pont.envoyerEvenements(neufs);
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
