// Construction des vues envoyées aux clients : état public (tous) et état privé (un joueur).
import {
  navetteOuverteAuTour,
  type ActionAttendue,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
  type JoueurPublic,
} from "@blink/shared";
import { REGISTRE_BONUS } from "../bonus/index.js";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import { joueursPrets } from "./introduction.js";
import { ciblesPossibles, objetsUtilisables } from "./objets-moteur.js";
import type { Partie } from "./partie.js";
import { dureeTourSecondes } from "./reglages.js";
import { routeParDefaut } from "./route-moteur.js";
import { achatsRestants, fenetreStationOuverte, offresPourJoueur } from "./station-moteur.js";
import type { JoueurEtat } from "./types.js";

function effetsPublics(p: Partie, j: JoueurEtat): string[] {
  const effets: string[] = [];
  if (j.tour.modif.bouclier) effets.push("bouclier");
  if (j.tour.modif.ancre) effets.push("ancre");
  if (j.immuniteVol > 0) effets.push("immunite_vol");
  if (p.estVeille(j)) effets.push("veille");
  if (j.retire) effets.push("retire");
  if (p.s.enRattrapage.includes(j.id) && p.s.rattrapageActif) effets.push("rattrapage");
  if (!p.estActif(j) && !j.retire && p.s.phase !== "lobby") effets.push("arrive_au_prochain_tour");
  return effets;
}

/** A déjà agi pendant la phase en cours (dé lancé, route choisie…), pour l’affichage. */
function aAgi(p: Partie, j: JoueurEtat): boolean {
  switch (p.s.phase) {
    case "ordre_passage":
      return !p.s.ordreAttendus.includes(j.id);
    case "tour_joueur":
      if (p.s.joueurActifId !== j.id) return false;
      if (p.s.etape === "choix") return j.tour.de !== null;
      if (p.s.etape === "blink") return j.tour.reponseBlink !== null;
      if (p.s.etape === "station") return j.tour.presentStation && j.tour.stationFerme;
      return false;
    case "recompenses":
      return !!p.s.recompenses && p.s.recompenses.gagnant === j.id && p.s.recompenses.choixFait;
    default:
      return false;
  }
}

export function construireEtatPublic(p: Partie): EtatPublic {
  const s = p.s;
  // Dans le lobby, un joueur qui n’a pas encore appuyé sur « Embarquer » n’existe pas pour les autres.
  const visibles = s.phase === "lobby" ? s.joueurs.filter((j) => j.profilValide) : s.joueurs;
  const idsVisibles = new Set(visibles.map((j) => j.id));
  const classement = (s.fin ? s.fin.classement.map((c) => c.joueurId) : p.classement().map((j) => j.id)).filter((id) => idsVisibles.has(id));
  // Les joueurs absents du classement final (ex. arrivés après) suivent.
  for (const j of visibles) if (!classement.includes(j.id)) classement.push(j.id);
  const rang = new Map(classement.map((id, i) => [id, i + 1]));

  const nbPrevus = s.phase === "lobby" ? Math.max(3, p.participantsPrevus().length) : visibles.length;
  const dureeTour = dureeTourSecondes(nbPrevus, p.reglages);
  const debut = s.phase === "lobby" ? p.horloge.maintenant() : (s.debutPartieA ?? p.horloge.maintenant());
  const heureFinEstimee = s.phase === "podium" ? null : debut + (p.reglages.duree.ouverture_et_fin_s + s.toursTotal * dureeTour) * 1000;

  const joueurs: JoueurPublic[] = visibles.map((j) => ({
    id: j.id,
    pseudo: j.pseudo,
    astre: j.astre,
    couleur: j.couleur,
    estBot: j.estBot,
    connecte: j.estBot || j.connecte,
    position: j.position,
    pieces: j.pieces,
    blinks: j.blinks,
    nbObjets: j.inventaire.length,
    rang: rang.get(j.id) ?? 0,
    effets: effetsPublics(p, j),
    aAgi: aAgi(p, j),
    tourArrivee: j.tourArrivee,
  }));

  const mj = s.miniJeu;
  const declaration = mj ? REGISTRE_MINI_JEUX.get(mj.id)?.declaration : undefined;
  const station = s.station && s.station.presents.length > 0 && s.phase === "tour_joueur" && s.etape === "station"
    ? {
        offres: s.station.offres.map((o) => ({ objet: o.objet, prix: o.prixBase, stock: o.stock })),
        presents: [...s.station.presents],
        fenetreFinA: s.station.ouverte ? s.station.fenetreFinA : null,
      }
    : null;

  return {
    version: s.version,
    code: s.code,
    phase: s.phase,
    sousPhase: s.sousPhase,
    maintenantServeur: p.horloge.maintenant(),
    phaseFinA: s.phaseFinA,
    reglages: { dureeMinutes: s.dureeMinutes, toursTotal: s.toursTotal, modeTest: visibles.some((j) => j.estBot), preset: s.preset, sonTele: s.sonTele !== false, introduction: s.introductionActive !== false },
    introduction: s.phase === "introduction" && s.intro ? { etape: s.intro.etape, prets: joueursPrets(p) } : null,
    notion: s.notionEnCours ?? null,
    heureFinEstimee,
    tour: s.tour,
    ordre: [...s.ordre],
    joueurActifId: s.phase === "tour_joueur" ? s.joueurActifId : null,
    etape: s.phase === "tour_joueur" ? s.etape : null,
    pasRestants: s.phase === "tour_joueur" ? s.pasRestants : null,
    capitaineId: s.capitaineId,
    joueurs,
    classement,
    plateau: {
      id: p.graphe.plateau.id,
      navetteOuverte: navetteOuverteAuTour(Math.max(1, s.tour)),
      caseBlink: s.caseBlink,
      prixBlink: s.prixBlink,
    },
    categoriesBlinksFilants: s.categoriesBlinksFilants.flatMap((id) => {
      const m = REGISTRE_BONUS.get(id);
      return m ? [{ id, libelle: m.libelle, statistique: m.statistique }] : [];
    }),
    miniJeu:
      mj && declaration && (s.phase === "mini_jeu" || s.phase === "recompenses")
        ? {
            id: mj.id,
            nom: declaration.nom.fr,
            regle: declaration.regleEnUnePhrase.fr,
            numero: mj.numero,
            sousPhase: mj.sousPhase,
          }
        : null,
    fin: s.fin,
    pieges: s.pieges.map((t) => ({ caseId: t.caseId, poseurId: t.poseurId, jusquAuTour: t.jusquAuTour })),
    station,
  };
}

function actionAttendue(p: Partie, j: JoueurEtat): ActionAttendue | null {
  const s = p.s;
  const attente: ActionAttendue = { type: "attente" };
  if (s.phase === "lobby") return j.profilValide ? attente : { type: "profil" };
  if (!j.profilValide && !j.retire) return { type: "profil" };
  if (j.retire || !p.estActif(j)) return attente;
  switch (s.phase) {
    case "ordre_passage":
      return s.ordreAttendus.includes(j.id) ? { type: "de_ordre" } : attente;
    case "tour_joueur": {
      if (s.joueurActifId !== j.id) return attente;
      switch (s.etape) {
        case "choix":
          if (j.tour.ciblePendante) return { type: "cible", objet: j.tour.ciblePendante, ciblesPossibles: ciblesPossibles(p, j) };
          return { type: "mon_tour", objetsUtilisables: objetsUtilisables(p, j), deJaLance: j.tour.de !== null };
        case "de":
          return { type: "mon_tour", objetsUtilisables: [], deJaLance: true };
        case "route":
          if (j.tour.routes.length > 1) {
            return {
              type: "route",
              choix: j.tour.routes.map((r) => ({ direction: r.suivante, libelle: r.libelle, chemin: r.chemin })),
              parDefaut: routeParDefaut(p, j),
            };
          }
          return attente;
        case "blink":
          if (j.tour.reponseBlink === null) return { type: "blink", prix: s.prixBlink, peutPayer: j.pieces >= s.prixBlink };
          return attente;
        case "station":
          if (fenetreStationOuverte(p, j)) return { type: "station", offres: offresPourJoueur(p, j), achatsRestants: achatsRestants(p, j) };
          return attente;
        default:
          return attente;
      }
    }
    case "mini_jeu":
      return s.miniJeu?.participants.includes(j.id) ? { type: "mini_jeu" } : attente;
    case "recompenses": {
      const r = s.recompenses;
      if (r && r.gagnant === j.id && !r.choixFait && r.propositions.length > 0) {
        return { type: "objet_gratuit", propositions: r.propositions, ...(r.inventairePlein ? { inventairePlein: true } : {}) };
      }
      return attente;
    }
    default:
      return attente;
  }
}

/**
 * Rappel du téléphone : la place du joueur dans chaque catégorie annoncée. Classement par valeur décroissante parmi les
 * joueurs éligibles (même mesure que la fin de partie, sans le départage) ; `rang` 0 : pas encore éligible.
 */
export function positionsBlinksFilants(p: Partie, j: JoueurEtat): NonNullable<EtatPrive["blinksFilants"]> {
  const joueurs = p.s.joueurs.filter((x) => !x.retire && x.profilValide);
  return p.s.categoriesBlinksFilants.flatMap((id) => {
    const m = REGISTRE_BONUS.get(id);
    if (!m) return [];
    const eligibles = joueurs.filter((x) => m.eligible(x));
    const v = m.valeur(j);
    const rang = m.eligible(j) ? 1 + eligibles.filter((x) => m.valeur(x) > v).length : 0;
    return [{ id, libelle: m.libelle, rang, sur: joueurs.length }];
  });
}

export function construireEtatPrive(p: Partie, j: JoueurEtat): EtatPrive {
  const autres = p.s.joueurs.filter((x) => x.id !== j.id && x.profilValide);
  const inventaire: IdObjet[] = [...j.inventaire];
  // Le dé : celui d’ordre de passage au début de la partie, puis celui du tour (visible du joueur actif seulement).
  let deTire: number | null = null;
  if (p.s.phase === "ordre_passage") deTire = (p.s.ordreJets[j.id] ?? []).at(-1) ?? null;
  else if (p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id) deTire = j.tour.deFinal;
  return {
    joueurId: j.id,
    estCapitaine: p.s.capitaineId === j.id,
    inventaire,
    deTire,
    ...(p.s.phase !== "lobby" && !j.retire ? { blinksFilants: positionsBlinksFilants(p, j) } : {}),
    actionAttendue: actionAttendue(p, j),
    profilPropose: j.profilValide ? null : j.profilPropose,
    astresPris: autres.map((x) => x.astre),
    couleursPrises: autres.map((x) => x.couleur),
  };
}
