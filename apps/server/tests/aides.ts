// Aides de test : parties pilotées par une horloge simulée, sans réseau ni base de données.
import type { Evenement, EtatPublic, EtatPrive, IdJoueur } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie, type EcouteurPartie, type OptionsPartie } from "../src/moteur/partie.js";

export interface Enregistrement {
  etats: EtatPublic[];
  prives: Map<IdJoueur, EtatPrive[]>;
  evenements: Evenement[];
  erreurs: { joueurId: IdJoueur; code: string; message: string }[];
  vues: { cible: string; miniJeuId: string; vue: unknown }[];
}

export function enregistreur(): { ecouteur: EcouteurPartie; rec: Enregistrement } {
  const rec: Enregistrement = { etats: [], prives: new Map(), evenements: [], erreurs: [], vues: [] };
  const ecouteur: EcouteurPartie = {
    etat: (e) => rec.etats.push(e),
    prive: (id, e) => {
      const l = rec.prives.get(id) ?? [];
      l.push(e);
      rec.prives.set(id, l);
    },
    evenements: (l) => rec.evenements.push(...l),
    erreur: (joueurId, e) => rec.erreurs.push({ joueurId, ...e }),
    vueMiniJeu: (cible, miniJeuId, vue) => rec.vues.push({ cible: "tele" in cible ? "tele" : cible.joueurId, miniJeuId, vue }),
  };
  return { ecouteur, rec };
}

export interface Banc {
  partie: Partie;
  horloge: HorlogeSimulee;
  rec: Enregistrement;
  /** Identifiant du Capitaine (premier humain). */
  capitaine: IdJoueur;
}

/** Crée une partie en lobby avec `humains` joueurs connectés (profil validé) et `bots` bots. */
export function creerBanc(options: { humains?: number; bots?: number; graine?: number; partie?: Partial<OptionsPartie> } = {}): Banc {
  const horloge = new HorlogeSimulee();
  const { ecouteur, rec } = enregistreur();
  const partie = new Partie({ code: "ABCD", horloge, graine: options.graine ?? 12345, ecouteur, ...options.partie });
  let capitaine = "";
  const humains = options.humains ?? 0;
  for (let i = 0; i < humains; i++) {
    const r = partie.rejoindre(`appareil-${i + 1}`);
    if (!r.joueurId) throw new Error("entrée refusée");
    const j = partie.joueur(r.joueurId);
    partie.definirProfil(j.id, { pseudo: `Joueur${i + 1}`, astre: j.astre, couleur: j.couleur });
    if (i === 0) capitaine = j.id;
  }
  if (!capitaine) {
    // Il faut un Capitaine humain pour piloter le lobby.
    const r = partie.rejoindre("appareil-capitaine");
    capitaine = r.joueurId as string;
    const j = partie.joueur(capitaine);
    partie.definirProfil(capitaine, { pseudo: "Capitaine", astre: j.astre, couleur: j.couleur });
  }
  for (let i = 0; i < (options.bots ?? 0); i++) partie.ajouterBot(capitaine);
  return { partie, horloge, rec, capitaine };
}

/** Avance l’horloge par pas jusqu’à ce que `condition` soit vraie (ou lève après `maxMs`). */
export function avancerJusqua(banc: Banc, condition: () => boolean, maxMs = 6 * 3600_000, pasMs = 250): void {
  let ecoule = 0;
  while (!condition()) {
    if (ecoule > maxMs) throw new Error(`Condition non atteinte après ${maxMs} ms (phase ${banc.partie.s.phase}, tour ${banc.partie.s.tour})`);
    banc.horloge.avancer(pasMs);
    ecoule += pasMs;
  }
}

export function avancerJusquaPhase(banc: Banc, phase: string, maxMs?: number): void {
  avancerJusqua(banc, () => banc.partie.s.phase === phase, maxMs);
}

/** Partie lancée à `humains` joueurs (sans bots actifs), arrêtée au début de la phase objets et dé du tour 1. */
export function banc3(options: { humains?: number; graine?: number; partie?: Partial<OptionsPartie> } = {}): Banc {
  const banc = creerBanc({ humains: options.humains ?? 3, graine: options.graine ?? 99, partie: { botsActifs: false, ...options.partie } });
  banc.partie.lancer(banc.capitaine);
  avancerJusquaPhase(banc, "objets_de");
  return banc;
}

export function joueurs(banc: Banc) {
  return banc.partie.s.joueurs;
}

/** Tous les joueurs lancent leur dé avec la valeur imposée (le dé tiré est remplacé pour le test). */
export function imposerDes(banc: Banc, valeurs: number | Record<string, number>): void {
  for (const j of banc.partie.s.joueurs) {
    j.tour.de = typeof valeurs === "number" ? valeurs : (valeurs[j.id] ?? 1);
  }
}

/** Place les joueurs : positions, pièces, Blinks, inventaires. */
export function installer(
  banc: Banc,
  reglages: Record<string, { position?: string; pieces?: number; blinks?: number; inventaire?: string[] }>,
): void {
  for (const [id, r] of Object.entries(reglages)) {
    const j = banc.partie.joueur(id);
    if (r.position !== undefined) j.position = r.position;
    if (r.pieces !== undefined) j.pieces = r.pieces;
    if (r.blinks !== undefined) j.blinks = r.blinks;
    if (r.inventaire !== undefined) j.inventaire = r.inventaire as typeof j.inventaire;
  }
}

/** Événements d’un type donné reçus par l’écouteur. */
export function evenementsDe<T extends Evenement["type"]>(banc: Banc, type: T): Extract<Evenement, { type: T }>[] {
  return banc.rec.evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type);
}
