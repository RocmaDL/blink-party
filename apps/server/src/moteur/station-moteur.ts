// La Station (boutique) : offre commune à la manche, stock partagé par tous les joueurs de la manche, remise de
// rattrapage ; en tour par tour, seul le joueur actif y accède, en passant devant ou en s’y arrêtant, une fois par tour.
// Il prend son temps : ses achats sont réglés quand il ferme (game-design/04-objets-et-boutique.md).
import { objetsEnVente, type IdCase, type IdObjet, type OffreStation } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { ErreurJeu } from "./erreurs.js";
import { ouvertes, typeCase } from "./evolution-moteur.js";
import type { Partie } from "./partie.js";
import { presenterNotion } from "./notions.js";
import { finStation } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

/** Tire l’offre du tour : `boutique.objets_proposes` objets (reglages.json) parmi ceux qui sont déjà en vente, 2 exemplaires chacun. */
export function tirerOffre(p: Partie): { objet: IdObjet; stock: number; prixBase: number }[] {
  const enVente = objetsEnVente(ouvertes(p));
  const actifs = [...REGISTRE_OBJETS.keys()].filter((o) => enVente.includes(o) && p.reglages.objets[o]?.actif !== false && !p.reglages.objets[o]?.hors_station);
  return p.rng
    .melanger(actifs)
    .slice(0, p.reglages.boutique.objets_proposes)
    .map((objet) => ({ objet, stock: 2, prixBase: p.reglages.objets[objet]?.prix ?? 0 }));
}

function enRattrapage(p: Partie, j: JoueurEtat): boolean {
  return p.s.rattrapageActif && p.s.enRattrapage.includes(j.id);
}

/** Prix payé par ce joueur, compte tenu de la remise de rattrapage et du plafond de valeur par tour. */
function prixPourJoueur(p: Partie, j: JoueurEtat, prixBase: number, valeurDejaUtilisee: number): { prix: number; remise: number } {
  if (!enRattrapage(p, j)) return { prix: prixBase, remise: 0 };
  const r = p.reglages.rattrapage;
  const remisee = Math.max(1, Math.ceil(prixBase * (1 - r.remise_boutique)));
  const permis = Math.max(0, r.plafond_pieces_par_tour - valeurDejaUtilisee);
  const remise = Math.min(prixBase - remisee, permis);
  return { prix: prixBase - remise, remise };
}

/** Prix successifs des demandes déjà enregistrées (la remise consomme le plafond au fur et à mesure). */
function simulerDemandes(p: Partie, j: JoueurEtat): { total: number; valeur: number } {
  let valeur = j.tour.valeurRattrapage;
  let total = 0;
  for (const objet of j.tour.stationDemandes) {
    const base = p.s.station?.offres.find((o) => o.objet === objet)?.prixBase ?? 0;
    const { prix, remise } = prixPourJoueur(p, j, base, valeur);
    valeur += remise;
    total += prix;
  }
  return { total, valeur };
}

export function achatsRestants(p: Partie, j: JoueurEtat): number {
  const parPassage = p.reglages.cases.boutique_achats_max - j.tour.stationDemandes.length;
  const place = p.reglages.inventaire_max - j.inventaire.length - j.tour.stationDemandes.length;
  return Math.max(0, Math.min(parPassage, place));
}

export function fenetreStationOuverte(p: Partie, j: JoueurEtat): boolean {
  return (
    !!p.s.station?.ouverte &&
    j.tour.presentStation &&
    !j.tour.stationFerme &&
    p.s.phase === "tour_joueur" &&
    p.s.joueurActifId === j.id &&
    p.s.etape === "station"
  );
}

/** Offres affichées sur le téléphone d’un joueur présent, avec prix remisé et raison d’un éventuel refus. */
export function offresPourJoueur(p: Partie, j: JoueurEtat): OffreStation[] {
  // Avant la première visite de la manche, la Station n’existe pas encore : son offre est déjà tirée.
  const offres = p.s.station?.offres ?? p.s.offreTour;
  const { total, valeur } = simulerDemandes(p, j);
  const disponible = j.pieces - total;
  const restants = achatsRestants(p, j);
  return offres.map((o) => {
    const { prix, remise } = prixPourJoueur(p, j, o.prixBase, valeur);
    let raison: string | undefined;
    if (o.stock <= 0) raison = "Épuisé";
    else if (j.inventaire.length + j.tour.stationDemandes.length >= p.reglages.inventaire_max) raison = "Inventaire plein";
    else if (j.tour.stationDemandes.length >= p.reglages.cases.boutique_achats_max) raison = `${p.reglages.cases.boutique_achats_max} achats au plus par passage`;
    else if (disponible < prix) raison = "Pas assez de pièces";
    return {
      objet: o.objet,
      prix,
      ...(remise > 0 ? { prixInitial: o.prixBase } : {}),
      achetable: raison === undefined && restants > 0,
      ...(raison ? { raison } : {}),
    };
  });
}

/** Offres montrées à la télé : prix de base, et prix après remise de rattrapage pour l’acheteur s’il y a droit. */
export function offresPubliques(p: Partie): { objet: IdObjet; prix: number; stock: number; prixRemise?: number }[] {
  const station = p.s.station;
  if (!station) return [];
  const id = station.presents[0];
  const acheteur = id ? p.joueur(id) : undefined;
  return station.offres.map((o) => {
    const { prix, remise } = acheteur ? prixPourJoueur(p, acheteur, o.prixBase, acheteur.tour.valeurRattrapage) : { prix: o.prixBase, remise: 0 };
    return { objet: o.objet, prix: o.prixBase, stock: o.stock, ...(remise > 0 ? { prixRemise: prix } : {}) };
  });
}

/** Vrai si le joueur peut acheter au moins une offre de la Station (sinon elle ne se propose pas). */
export function peutAcheterStation(p: Partie, j: JoueurEtat): boolean {
  return offresPourJoueur(p, j).some((o) => o.achetable);
}

/**
 * Propose-t-on cette Station ? Seulement si le joueur peut y acheter quelque chose, et une fois par tour : toutes les
 * Stations de la manche vendent la même offre.
 */
export function halteStation(p: Partie, j: JoueurEtat, caseId: IdCase): boolean {
  return typeCase(p, caseId) === "boutique" && !j.tour.presentStation && peutAcheterStation(p, j);
}

/** Ouvre la fenêtre d’achat du joueur actif. */
export function ouvrirFenetreStation(p: Partie): void {
  const station = p.s.station;
  if (!station) return;
  station.ouverte = true;
  station.regarde = null;
}

/** L’acheteur regarde un objet sur son téléphone (null : plus aucun) : la télé le montre. */
export function regarderStation(p: Partie, j: JoueurEtat, objet: IdObjet | null): void {
  const station = p.s.station;
  if (!station || !fenetreStationOuverte(p, j)) throw new ErreurJeu("hors_phase", "La boutique n’est pas ouverte pour toi.");
  if (objet !== null && !station.offres.some((o) => o.objet === objet)) throw new ErreurJeu("objet_inconnu", "Cet objet n’est pas proposé.");
  station.regarde = objet;
  p.signaler();
}

export function acheterStation(p: Partie, j: JoueurEtat, objet: IdObjet): void {
  if (!fenetreStationOuverte(p, j)) throw new ErreurJeu("hors_phase", "La boutique n’est pas ouverte pour toi.");
  const offre = offresPourJoueur(p, j).find((o) => o.objet === objet);
  if (!offre) throw new ErreurJeu("objet_inconnu", "Cet objet n’est pas proposé.");
  if (!offre.achetable) throw new ErreurJeu("achat_refuse", `${offre.raison ?? "Achat impossible"}.`);
  j.tour.stationDemandes.push(objet);
  if (achatsRestants(p, j) === 0) j.tour.stationFerme = true;
  p.signaler();
  verifierFermetureStation(p);
}

export function fermerStationJoueur(p: Partie, j: JoueurEtat): void {
  if (!fenetreStationOuverte(p, j)) throw new ErreurJeu("hors_phase", "La boutique n’est pas ouverte pour toi.");
  j.tour.stationFerme = true;
  p.signaler();
  verifierFermetureStation(p);
}

/** Ferme la Station dès que tous les présents ont terminé. */
export function verifierFermetureStation(p: Partie): void {
  const station = p.s.station;
  if (!station?.ouverte) return;
  if (station.presents.every((id) => p.joueur(id).tour.stationFerme)) fermerStation(p);
}

/** Règle les demandes dans l’ordre de priorité (le dernier du classement d’abord) ; un refus ne coûte rien. */
export function fermerStation(p: Partie): void {
  const station = p.s.station;
  if (!station?.ouverte) return;
  const avant = p.s.compteurEvenements;
  station.ouverte = false;
  station.regarde = null;
  const ordre = new Map(p.s.ordrePriorite.map((id, i) => [id, i]));
  const presents = station.presents.map((id) => p.joueur(id)).sort((a, b) => (ordre.get(a.id) ?? 99) - (ordre.get(b.id) ?? 99));
  for (const j of presents) {
    for (const objet of j.tour.stationDemandes) {
      const offre = station.offres.find((o) => o.objet === objet);
      if (!offre || offre.stock <= 0 || j.inventaire.length >= p.reglages.inventaire_max) continue;
      const { prix, remise } = prixPourJoueur(p, j, offre.prixBase, j.tour.valeurRattrapage);
      if (j.pieces < prix) continue;
      j.pieces -= prix;
      offre.stock -= 1;
      j.inventaire.push(objet);
      j.stats.piecesDepensees += prix;
      j.stats.objetsAchetes += 1;
      j.tour.valeurRattrapage += remise;
      p.evenement({ type: "pieces", joueurId: j.id, delta: -prix, raison: "Station" });
      p.evenement({ type: "objet_gagne", joueurId: j.id, source: "station" });
      if (p.s.phase === "tour_joueur" && p.s.etape === "station") presenterNotion(p, "objets");
      if (remise > 0) p.evenement({ type: "rattrapage", joueurId: j.id, description: `Remise de rattrapage : ${remise} pièce${remise > 1 ? "s" : ""} de moins à la boutique.` });
    }
    j.tour.stationDemandes = [];
    j.tour.stationFerme = true;
  }
  p.signaler();
  // La fenêtre fermée, l’étape « station » du tour passe à la suite.
  if (p.s.phase === "tour_joueur" && p.s.etape === "station") finStation(p, avant);
}
