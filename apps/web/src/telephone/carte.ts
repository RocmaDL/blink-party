// Ce que la carte du téléphone a le droit de montrer. Fonctions pures (testées avec `node --test`), sans React.

import type { CoteTournesol, EtatPublic, IdCase, Plateau, PoussePublique } from "@blink/shared";

/** Ce qui change sur le plateau sans être un pion ni le Blink. */
export interface Decor {
  tournesol: CoteTournesol | null;
  citerne: number;
  pousses: readonly PoussePublique[];
}

export interface Cliche {
  positions: Readonly<Record<string, IdCase | null>>;
  caseBlink: IdCase;
  decor: Decor;
}

export interface Suivi {
  etat: EtatPublic;
  /** Étape du tour : quand elle change, la télé a fini de jouer la précédente. */
  cle: string;
  recu: Cliche;
  montre: Cliche;
}

const cliche = (e: EtatPublic): Cliche => ({ positions: Object.fromEntries(e.joueurs.map((j) => [j.id, j.position])), caseBlink: e.plateau.caseBlink, decor: { tournesol: e.plateau.tournesol?.cote ?? null, citerne: e.plateau.citerne ?? 0, pousses: e.plateau.pousses ?? [] } });
const cle = (e: EtatPublic): string => [e.phase, e.tour, e.joueurActifId, e.etape].join(":");
const pareil = (a: Cliche, b: Cliche): boolean => {
  const ids = Object.keys(b.positions);
  return a.caseBlink === b.caseBlink && ids.length === Object.keys(a.positions).length && ids.every((id) => a.positions[id] === b.positions[id]);
};

/**
 * Étapes où le serveur publie déjà le résultat d’un mouvement que la télé est en train de jouer : pions (`deplacement`,
 * `case`), Blink (`blink`, Lunette à l’`attraction`, événement du plateau à l’annonce du tour), Citerne et Tournesol.
 */
const EN_MOUVEMENT: ReadonlySet<EtatPublic["etape"]> = new Set(["deplacement", "case", "blink", "attraction", "duel"]);
const enMouvement = (e: EtatPublic): boolean => e.phase === "annonce_tour" || (e.phase === "tour_joueur" && EN_MOUVEMENT.has(e.etape));

/** Premier état reçu. En plein mouvement (retour après une coupure), le pion qui joue n’est pas montré : on ignore d’où il part. */
export function debuterSuivi(e: EtatPublic): Suivi {
  const recu = cliche(e);
  const cache = e.phase === "tour_joueur" && e.etape === "deplacement" && e.joueurActifId !== null;
  return { etat: e, cle: cle(e), recu, montre: cache ? { ...recu, positions: { ...recu.positions, [e.joueurActifId as string]: null } } : recu };
}

/**
 * La carte ne devance jamais la télé. L’état public donne la case d’arrivée dès le départ du pion ; le serveur ne quitte
 * l’étape, et n’ordonne un autre mouvement, qu’après le « fini » de la télé (ou son délai de secours). On retient donc le
 * dernier mouvement reçu jusqu’à l’étape ou au mouvement suivant : aucun délai à deviner ici.
 */
export function suivre(s: Suivi, e: EtatPublic): Suivi {
  if (s.etat === e) return s;
  const recu = cliche(e);
  if (!enMouvement(e)) return { etat: e, cle: cle(e), recu, montre: recu };
  const nouvelle = cle(e) !== s.cle;
  const suite = nouvelle || !pareil(recu, s.recu);
  // Le décor, lui, attend toujours l’étape suivante : un pion qui repart ne dit rien de la Citerne.
  return { etat: e, cle: cle(e), recu, montre: { ...(suite ? s.recu : s.montre), decor: nouvelle ? s.recu.decor : s.montre.decor } };
}

/** Lien praticable sans rien payer : navette à quai, et sortie de la Clairière du côté du Tournesol. */
export const estOuvert = (l: Plateau["liens"][number], navettes: readonly number[], cote: CoteTournesol | null = null): boolean =>
  (l.navette === undefined || navettes.includes(l.navette)) && (l.aiguillage === undefined || cote === null || l.aiguillage === cote);

const REBOURS = new WeakMap<object, Plateau>();

/** Le même plateau parcouru à reculons : ni navette, ni Tournesol, et la place de départ se quitte toujours par l’avant (comme au serveur). */
export function aRebours(plateau: Plateau): Plateau {
  const garde = REBOURS.get(plateau);
  if (garde) return garde;
  const departs = new Set(plateau.cases.filter((c) => c.type === "depart").map((c) => c.id));
  const liens = plateau.liens.flatMap((l) => departs.has(l.de) ? [{ de: l.de, vers: l.vers }] : l.sensUnique ? [] : [{ de: l.vers, vers: l.de }]);
  const retourne = { ...plateau, liens };
  REBOURS.set(plateau, retourne);
  return retourne;
}

/** Les cases au plus court et vers l’avant, départ et arrivée compris, par les routes ouvertes. Null si on ne peut pas y aller. */
export function cheminCourt(plateau: Pick<Plateau, "liens">, de: IdCase | null, vers: IdCase, navettes: readonly number[], cote: CoteTournesol | null = null): IdCase[] | null {
  if (de === null) return null;
  const venue = new Map<IdCase, IdCase | null>([[de, null]]);
  let bord = [de];
  while (bord.length > 0 && !venue.has(vers)) {
    bord = bord.flatMap((c) => plateau.liens.filter((l) => l.de === c && !venue.has(l.vers) && estOuvert(l, navettes, cote)).map((l) => (venue.set(l.vers, c), l.vers)));
  }
  if (!venue.has(vers)) return null;
  const cases: IdCase[] = [];
  for (let c: IdCase | null = vers; c !== null; c = venue.get(c) ?? null) cases.unshift(c);
  return cases;
}

/** Les navettes qu’on peut prendre avec `pas` cases à parcourir : s’envoler en coûte une. Au-delà, le quai aura changé d’ici là. */
export function navettesAPortee(plateau: Pick<Plateau, "liens">, de: IdCase | null, navettes: readonly number[], cote: CoteTournesol | null, pas: number): number[] {
  return plateau.liens.flatMap((l) => {
    if (l.navette === undefined || !navettes.includes(l.navette)) return [];
    const loin = distance(plateau, de, l.de, navettes, cote);
    return loin !== null && loin < pas ? [l.navette] : [];
  });
}

/** Nombre de cases, au plus court et vers l’avant, par les routes ouvertes. Null si on ne peut pas y aller. */
export function distance(plateau: Pick<Plateau, "liens">, de: IdCase | null, vers: IdCase, navettes: readonly number[], cote: CoteTournesol | null = null): number | null {
  const cases = cheminCourt(plateau, de, vers, navettes, cote);
  return cases && cases.length - 1;
}
