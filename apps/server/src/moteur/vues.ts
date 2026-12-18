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
import { ciblesPossibles, objetsUtilisables } from "./objets-moteur.js";
import type { Partie } from "./partie.js";
import { dureeTourSecondes } from "./reglages.js";
import { routeParDefaut } from "./route-moteur.js";
import { achatsRestants, fenetreStationOuverte, offresPourJoueur } from "./station-moteur.js";
import type { JoueurEtat } from "./types.js";

function effetsPublics(p: Partie, j: JoueurEtat): string[] {
  const effets: string[] = [];
  const revele = p.s.phase !== "annonce" && p.s.phase !== "objets_de" && p.s.phase !== "lobby";
  if (revele && j.tour.modif.bouclier) effets.push("bouclier");
  if (revele && j.tour.modif.ancre) effets.push("ancre");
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
    case "objets_de":
      return j.tour.de !== null;
    case "route":
      return j.tour.routeChoisie !== null;
    case "blink":
      return j.tour.reponseBlink !== null;
    case "resolution":
    case "station":
      return j.tour.presentStation && j.tour.stationFerme;
    case "recompenses":
      return !!p.s.recompenses && p.s.recompenses.gagnant === j.id && p.s.recompenses.choixFait;
    default:
      return false;
  }
}

export function construireEtatPublic(p: Partie): EtatPublic {
  const s = p.s;
  const classement = s.fin ? s.fin.classement.map((c) => c.joueurId) : p.classement().map((j) => j.id);
  // Les joueurs absents du classement final (ex. arrivés après) suivent.
  for (const j of s.joueurs) if (!classement.includes(j.id)) classement.push(j.id);
  const rang = new Map(classement.map((id, i) => [id, i + 1]));

  const nbPrevus = s.phase === "lobby" ? Math.max(3, p.participantsPrevus().length) : s.joueurs.length;
  const dureeTour = dureeTourSecondes(nbPrevus, p.reglages);
  const debut = s.phase === "lobby" ? p.horloge.maintenant() : (s.debutPartieA ?? p.horloge.maintenant());
  const heureFinEstimee = s.phase === "podium" ? null : debut + (p.reglages.duree.ouverture_et_fin_s + s.toursTotal * dureeTour) * 1000;

  const joueurs: JoueurPublic[] = s.joueurs.map((j) => ({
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
  const station = s.station && s.station.presents.length > 0 && (s.phase === "resolution" || s.phase === "station")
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
    reglages: { dureeMinutes: s.dureeMinutes, toursTotal: s.toursTotal, modeTest: s.joueurs.some((j) => j.estBot), preset: s.preset },
    heureFinEstimee,
    tour: s.tour,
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
      return m ? [{ id, libelle: m.libelle }] : [];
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
    case "objets_de": {
      if (j.tour.ciblePendante) {
        return { type: "cible", objet: j.tour.ciblePendante, ciblesPossibles: ciblesPossibles(p, j) };
      }
      return { type: "objets_de", objetsUtilisables: objetsUtilisables(p, j), deJaLance: j.tour.de !== null };
    }
    case "route": {
      if (j.tour.routes.length > 1 && j.tour.routeChoisie === null) {
        return {
          type: "route",
          choix: j.tour.routes.map((r) => ({ direction: r.arrivee, libelle: r.libelle, chemin: r.chemin })),
          parDefaut: routeParDefaut(p, j),
        };
      }
      return attente;
    }
    case "blink":
      if (j.tour.acheteurBlink && j.tour.reponseBlink === null) {
        return { type: "blink", prix: s.prixBlink, peutPayer: j.pieces >= s.prixBlink };
      }
      return attente;
    case "resolution":
    case "station":
      if (fenetreStationOuverte(p, j)) {
        return { type: "station", offres: offresPourJoueur(p, j), achatsRestants: achatsRestants(p, j) };
      }
      return attente;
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

export function construireEtatPrive(p: Partie, j: JoueurEtat): EtatPrive {
  const autres = p.s.joueurs.filter((x) => x.id !== j.id);
  const revele = p.s.phase !== "annonce" && p.s.phase !== "objets_de" && p.s.phase !== "lobby";
  const inventaire: IdObjet[] = [...j.inventaire];
  // Le dé tiré reste privé jusqu’à la révélation ; ensuite, c’est la valeur finale du déplacement.
  let deTire: number | null = null;
  if (p.s.phase === "objets_de") deTire = j.tour.de;
  else if (revele && ["revelation", "route", "deplacement", "blink"].includes(p.s.phase)) deTire = j.tour.deFinal ?? j.tour.de;
  return {
    joueurId: j.id,
    estCapitaine: p.s.capitaineId === j.id,
    inventaire,
    deTire,
    actionAttendue: actionAttendue(p, j),
    profilPropose: j.profilValide ? null : j.profilPropose,
    astresPris: autres.map((x) => x.astre),
    couleursPrises: autres.map((x) => x.couleur),
  };
}
