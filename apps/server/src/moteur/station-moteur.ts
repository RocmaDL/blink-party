// La Station (boutique) : offre commune à la manche, stock partagé par tous les joueurs de la manche, remise de
// rattrapage ; en tour par tour, seul le joueur actif arrêté sur la case y accède et ses achats sont réglés à la
// fermeture de sa fenêtre de 8 s (game-design/04-objets-et-boutique.md).
import { dureeMs, type IdObjet, type OffreStation } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { presenterNotionSiNouvelle } from "./notions.js";
import { finStation } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

/** Tire l’offre du tour : `boutique.objets_proposes` objets actifs (reglages.json), 2 exemplaires chacun. */
export function tirerOffre(p: Partie): { objet: IdObjet; stock: number; prixBase: number }[] {
  const actifs = [...REGISTRE_OBJETS.keys()].filter((o) => p.reglages.objets[o]?.actif !== false);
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
  const station = p.s.station;
  if (!station) return [];
  const { total, valeur } = simulerDemandes(p, j);
  const disponible = j.pieces - total;
  const restants = achatsRestants(p, j);
  return station.offres.map((o) => {
    const { prix, remise } = prixPourJoueur(p, j, o.prixBase, valeur);
    let raison: string | undefined;
    if (o.stock <= 0) raison = "Épuisé";
    else if (j.inventaire.length + j.tour.stationDemandes.length >= p.reglages.inventaire_max) raison = "Inventaire plein";
    else if (j.tour.stationDemandes.length >= p.reglages.cases.boutique_achats_max) raison = "2 achats au plus par passage";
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

/** Vrai si le joueur peut acheter au moins une offre de la Station (sinon la fenêtre ne s’ouvre pas). */
export function peutAcheterStation(p: Partie, j: JoueurEtat): boolean {
  return offresPourJoueur(p, j).some((o) => o.achetable);
}

/** Ouvre la fenêtre d’achat (8 s) du joueur actif ; le minuteur est posé par l’étape « station ». */
export function ouvrirFenetreStation(p: Partie): void {
  const station = p.s.station;
  if (!station) return;
  station.ouverte = true;
  station.fenetreFinA = p.horloge.maintenant() + dureeMs("achat_max");
}

export function acheterStation(p: Partie, j: JoueurEtat, objet: IdObjet): void {
  if (!fenetreStationOuverte(p, j)) throw new ErreurJeu("hors_phase", "La Station n’est pas ouverte pour toi.");
  const offre = offresPourJoueur(p, j).find((o) => o.objet === objet);
  if (!offre) throw new ErreurJeu("objet_inconnu", "Cet objet n’est pas proposé.");
  if (!offre.achetable) throw new ErreurJeu("achat_refuse", `${offre.raison ?? "Achat impossible"}.`);
  j.tour.stationDemandes.push(objet);
  if (achatsRestants(p, j) === 0) j.tour.stationFerme = true;
  p.signaler();
  verifierFermetureStation(p);
}

export function fermerStationJoueur(p: Partie, j: JoueurEtat): void {
  if (!fenetreStationOuverte(p, j)) throw new ErreurJeu("hors_phase", "La Station n’est pas ouverte pour toi.");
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
  station.fenetreFinA = null;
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
      if (p.s.phase === "tour_joueur" && p.s.etape === "station") presenterNotionSiNouvelle(p, "objets");
      if (remise > 0) p.evenement({ type: "rattrapage", joueurId: j.id, description: `Remise de rattrapage : ${remise} pièce${remise > 1 ? "s" : ""} de moins à la Station.` });
    }
    j.tour.stationDemandes = [];
    j.tour.stationFerme = true;
  }
  p.signaler();
  // La fenêtre fermée, l’étape « station » du tour passe à la suite.
  if (p.s.phase === "tour_joueur" && p.s.etape === "station") finStation(p, avant);
}
