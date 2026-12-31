// Construction des vues envoyées aux clients : état public (tous) et état privé (un joueur).
import {
  navetteOuverteAuTour,
  type ActionAttendue,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
  type JoueurPublic,
  type ProchainDe,
} from "@blink/shared";
import { REGISTRE_BONUS } from "../bonus/index.js";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import { attentePublique } from "./attente-moteur.js";
import { attractionOuverte, attractionPublique } from "./attraction-moteur.js";
import { prixBlinkJoueur, prixPleinBlink } from "./blink-moteur.js";
import { citerneActive } from "./citerne-moteur.js";
import { crepusculeActif } from "./crepuscule-moteur.js";
import { actionDuel, duelPublic, participeAuDuel } from "./duel-moteur.js";
import { aUnSecondDe, deCommun } from "./evenements-effets.js";
import { consigneEvenement, doitRepondre, evenementPublic } from "./evenements-moteur.js";
import { ouvertes } from "./evolution-moteur.js";
import { actionBlink, actionHalte } from "./halte-moteur.js";
import { entrainementPublic } from "./mini-jeu-moteur.js";
import { ciblesPossibles, objetsUtilisables } from "./objets-moteur.js";
import { parisAvancePrive } from "./paris-avance-moteur.js";
import { pariPrive } from "./paris-moteur.js";
import type { Partie } from "./partie.js";
import { montantPeage, poussesActives, stadePousse, tourDePlantation } from "./pousses-moteur.js";
import { presentationPublique } from "./presentation-moteur.js";
import { objetAChoisir } from "./recompenses.js";
import { dureeTourSecondes } from "./reglages.js";
import { listeNavettesOuvertes, routeParDefaut } from "./route-moteur.js";
import { souvenirsPublics } from "./souvenirs-moteur.js";
import { achatsRestants, fenetreStationOuverte, offresPourJoueur, offresPubliques } from "./station-moteur.js";
import { tournesolActif } from "./tournesol-moteur.js";
import type { EtatMoteur, JoueurEtat } from "./types.js";

function effetsPublics(p: Partie, j: JoueurEtat): string[] {
  const effets: string[] = [];
  if (j.tour.modif.bouclier) effets.push("bouclier");
  if (j.tour.modif.ancre) effets.push("ancre");
  if (j.chaos?.prison) effets.push("prison"); // case Chaos : son prochain tour saute
  if (j.immuniteVol > 0) effets.push("immunite_vol");
  if (p.estVeille(j)) effets.push("veille");
  if (j.retire) effets.push("retire");
  if (p.s.enRattrapage.includes(j.id) && p.s.rattrapageActif) effets.push("rattrapage");
  if (!p.estActif(j) && !j.retire && p.s.phase !== "lobby") effets.push("arrive_au_prochain_tour");
  return effets;
}

/** Le dé de ce joueur à la manche en cours, s’il sort de l’ordinaire : la carte de son téléphone annonce où il peut aller. */
function prochainDe(p: Partie, j: JoueurEtat): ProchainDe | null {
  // Hors de son tour, `modif` garde les objets du tour précédent.
  const modif = p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id ? j.tour.modif : null;
  const connu = modif?.deChoisi ?? deCommun(p);
  const des = (connu === null ? 1 : 0) + (modif?.deDouble ? 1 : 0) + (aUnSecondDe(p, j) ? 1 : 0);
  if (connu === null && des === 1 && !modif?.demiTour) return null;
  return { des, connu: connu ?? 0, ...(modif?.demiTour ? { arriere: true as const } : {}) };
}

/** A déjà agi pendant la phase en cours (dé lancé, route choisie…), pour l’affichage. */
function aAgi(p: Partie, j: JoueurEtat): boolean {
  switch (p.s.phase) {
    case "ordre_passage":
      return !p.s.ordreAttendus.includes(j.id);
    case "annonce_tour":
      return p.s.evenement?.etape === "choix" && p.s.evenement.reponses?.[j.id] !== undefined;
    case "tour_joueur":
      if (p.s.etape === "duel") return p.s.duel?.valeurs[j.id] !== undefined;
      if (p.s.joueurActifId !== j.id) return false;
      if (p.s.etape === "choix") return j.tour.de !== null || !!j.tour.lancerDemande;
      if (p.s.etape === "station") return j.tour.presentStation && j.tour.stationFerme;
      if (p.s.etape === "attraction") return !p.s.attraction?.ouverte;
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
  // Heure de la montre : les pauses de secours repoussent la fin d’autant.
  const heureFinEstimee = s.phase === "podium" ? null : debut + p.horloge.retardMs + (p.reglages.duree.ouverture_et_fin_s + s.toursTotal * dureeTour) * 1000;

  const joueurs: JoueurPublic[] = visibles.map((j) => {
    const de = prochainDe(p, j);
    return {
      id: j.id,
      pseudo: j.pseudo,
      astre: j.astre,
      couleur: j.couleur,
      estBot: j.estBot,
      connecte: j.estBot || j.connecte,
      position: j.position,
      pieces: j.pieces,
      blinks: j.blinks,
      prixBlink: prixBlinkJoueur(p, j),
      nbObjets: j.inventaire.length,
      rang: rang.get(j.id) ?? 0,
      effets: effetsPublics(p, j),
      aAgi: aAgi(p, j),
      tourArrivee: j.tourArrivee,
      ...(de ? { prochainDe: de } : {}),
    };
  });

  const mj = s.miniJeu;
  const declaration = mj ? REGISTRE_MINI_JEUX.get(mj.id)?.declaration : undefined;
  const entrainement = entrainementPublic(p);
  // Au lobby aussi : la télé construit le plateau derrière le quai, et l’annonce « Qui commence ? » peut passer avant l’état suivant.
  const nouveautes = s.phase === "lobby" && p.reglages.evolution.actif ? [] : ouvertes(p);
  const station = s.station && s.station.presents.length > 0 && s.phase === "tour_joueur" && s.etape === "station"
    ? {
        offres: offresPubliques(p),
        presents: [...s.station.presents],
        fenetreFinA: null,
      }
    : null;

  return {
    version: s.version,
    code: s.code,
    phase: s.phase,
    sousPhase: s.sousPhase,
    maintenantServeur: p.horloge.maintenant(),
    phaseFinA: s.phaseFinA,
    attente: attentePublique(p),
    halte: s.halte ?? null,
    blinkPropose: s.blinkPropose ?? null,
    reglages: { dureeMinutes: s.dureeMinutes, toursTotal: s.toursTotal, modeTest: visibles.some((j) => j.estBot && !j.confie), preset: s.preset, sonTele: s.sonTele !== false, introduction: s.introductionActive !== false, ...(s.choixPlateau ? { plateau: s.choixPlateau } : {}) },
    // Le film `intro` a remplacé les étapes « prets » et « visite » : gardé pour les écrans qui lisent encore ce champ.
    introduction: s.phase === "introduction" ? { etape: "regles", prets: [] } : null,
    presentation: presentationPublique(p),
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
      navetteOuverte: p.graphe.aDesNavettes() ? navetteOuverteAuTour(Math.max(1, s.tour)) : 0,
      navettesOuvertes: listeNavettesOuvertes(p, s.phase === "tour_joueur" && s.joueurActifId ? p.joueur(s.joueurActifId) : null),
      caseBlink: s.caseBlink,
      prixBlink: prixPleinBlink(p),
      ...(nouveautes ? { nouveautes } : {}),
      ...(p.reglages.attractions.actif
        ? {
            ...(tournesolActif(p) ? { tournesol: { cote: s.tournesol, prix: p.reglages.attractions.tournesol.prix } } : {}),
            ...(citerneActive(p) ? { citerne: s.citerne } : {}),
            ...(poussesActives(p)
              ? { pousses: s.pousses.map((x) => ({ caseId: x.caseId, joueurId: x.joueurId, stade: stadePousse(p, x), peage: montantPeage(p, x) })), peage: montantPeage(p, tourDePlantation(p)) }
              : {}),
            crepuscule: s.phase !== "lobby" && crepusculeActif(p),
          }
        : {}),
    },
    attraction: attractionPublique(p),
    ...(objetAChoisir(p) ? { objetAChoisir: objetAChoisir(p)! } : {}),
    duel: duelPublic(p),
    categoriesBlinksFilants: s.categoriesBlinksFilants.flatMap((id) => {
      const m = REGISTRE_BONUS.get(id);
      return m ? [{ id, libelle: m.libelle, statistique: m.statistique }] : [];
    }),
    miniJeu:
      mj && declaration && (s.phase === "mini_jeu" || s.phase === "recompenses")
        ? {
            id: mj.id,
            nom: declaration.nom.fr,
            // Déjà joué dans cette partie : l’intro est courte, son rappel aussi.
            regle: (s.historiqueMiniJeux.filter((id) => id === mj.id).length > 1 ? declaration.rappelEnUnePhrase : declaration.regleEnUnePhrase).fr,
            numero: mj.numero,
            sousPhase: mj.sousPhase,
            ...(entrainement ? { entrainement } : {}),
          }
        : null,
    numeroClin: s.phase === "transition_mini_jeu" ? s.historiqueMiniJeux.length + 1 : null,
    ...(s.phase === "transition_mini_jeu" && s.roue ? { roueMiniJeu: roueMiniJeu(s.roue) } : {}),
    fin: s.fin,
    souvenirs: souvenirsPublics(p),
    pieges: s.pieges.map((t) => ({ caseId: t.caseId, poseurId: t.poseurId, jusquAuTour: t.jusquAuTour })),
    station,
    evenement: evenementPublic(p),
    pause: s.pause ? { message: s.pause.message, ...(s.pause.par ? { par: s.pause.par } : {}) } : null,
    ...(p.annonces.length > 0 ? { annoncesSecours: p.annonces.map((a) => a.texte) } : {}),
  };
}

function actionAttendue(p: Partie, j: JoueurEtat): ActionAttendue | null {
  const s = p.s;
  const attente: ActionAttendue = { type: "attente" };
  if (s.phase === "lobby") return j.profilValide ? attente : { type: "profil" };
  if (!j.profilValide && !j.retire) return { type: "profil" };
  if (j.retire || j.confie || !p.estActif(j)) return attente;
  switch (s.phase) {
    case "ordre_passage":
      return s.ordreAttendus.includes(j.id) ? { type: "de_ordre" } : attente;
    case "annonce_tour": {
      const e = doitRepondre(p, j);
      return e ? { type: "evenement", evenement: e.id, titre: e.nom, consigne: consigneEvenement(e), options: e.options ?? [] } : attente;
    }
    case "tour_joueur": {
      if (participeAuDuel(p, j.id)) return actionDuel(p, j) ?? attente;
      if (s.joueurActifId !== j.id) return attente;
      switch (s.etape) {
        case "choix":
          if (j.tour.ciblePendante) return { type: "cible", objet: j.tour.ciblePendante, ciblesPossibles: ciblesPossibles(p, j) };
          return { type: "mon_tour", objetsUtilisables: objetsUtilisables(p, j), deJaLance: j.tour.de !== null || !!j.tour.lancerDemande };
        case "de":
          return { type: "mon_tour", objetsUtilisables: [], deJaLance: true };
        case "route":
          if (j.tour.routes.length > 1) {
            return {
              type: "route",
              choix: j.tour.routes.map((r) => ({
                direction: r.suivante,
                libelle: r.libelle,
                chemin: r.chemin,
                ...(r.prix === undefined ? {} : { prix: r.prix }),
                ...(r.aiguillage ? { aiguillage: r.aiguillage } : {}),
              })),
              parDefaut: routeParDefaut(p, j),
            };
          }
          return attente;
        case "blink":
          return actionBlink(p, j) ?? attente;
        case "halte":
          return actionHalte(p) ?? attente;
        case "station":
          if (fenetreStationOuverte(p, j)) return { type: "station", offres: offresPourJoueur(p, j), achatsRestants: achatsRestants(p, j) };
          return attente;
        case "attraction": {
          const attraction = attractionOuverte(p, j) ? attractionPublique(p) : null;
          return attraction ? { type: "attraction", attraction } : attente;
        }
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

/**
 * Ce que montre le téléphone incrusté à la télé : l’écran du joueur dont c’est le tour (ou, pendant un vote, celui du
 * premier joueur de l’ordre). Tout le salon le voit : ses objets et ses Blinks filants n’y figurent jamais.
 */
export function construireEtatMiroir(p: Partie): EtatPrive | null {
  const id = p.s.phase === "tour_joueur" ? p.s.joueurActifId : p.s.phase === "annonce_tour" ? p.s.ordre[0] : null;
  const j = id ? p.trouver(id) : undefined;
  if (!j) return null;
  const { blinksFilants: _secret, parisAvance: _paris, ...prive } = construireEtatPrive(p, j);
  let action = prive.actionAttendue;
  // Choisir une cible, ou pouvoir utiliser un objet, dirait ce qu’il a dans son sac.
  if (action?.type === "cible") action = { type: "mon_tour", objetsUtilisables: [], deJaLance: false };
  else if (action?.type === "mon_tour") action = { ...action, objetsUtilisables: [] };
  return { ...prive, inventaire: [], actionAttendue: action, profilPropose: null };
}

export function construireEtatPrive(p: Partie, j: JoueurEtat): EtatPrive {
  const autres = p.s.joueurs.filter((x) => x.id !== j.id && x.profilValide);
  const inventaire: IdObjet[] = [...j.inventaire];
  // Le dé : celui d’ordre de passage au début de la partie, puis celui du tour (visible du joueur actif seulement).
  let deTire: number | null = null;
  if (p.s.phase === "ordre_passage") deTire = (p.s.ordreJets[j.id] ?? []).at(-1) ?? null;
  else if (p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id) deTire = j.tour.deFinal;
  const pari = pariPrive(p, j);
  const parisAvance = parisAvancePrive(p, j);
  return {
    joueurId: j.id,
    estCapitaine: p.s.capitaineId === j.id,
    inventaire,
    deTire,
    ...(p.s.phase !== "lobby" && !j.retire ? { blinksFilants: positionsBlinksFilants(p, j) } : {}),
    actionAttendue: actionAttendue(p, j),
    ...(pari ? { pari } : {}),
    ...(parisAvance ? { parisAvance } : {}),
    ...(j.confie ? { confie: true as const } : {}),
    profilPropose: j.profilValide ? null : j.profilPropose,
    astresPris: autres.map((x) => x.astre),
    couleursPrises: autres.map((x) => x.couleur),
  };
}

function roueMiniJeu(r: NonNullable<EtatMoteur["roue"]>): NonNullable<EtatPublic["roueMiniJeu"]> {
  const choix = r.choix.map((id) => ({ id, nom: REGISTRE_MINI_JEUX.get(id)?.declaration.nom.fr ?? id }));
  return { choix, tireId: r.tireId, arretA: r.arretA };
}
