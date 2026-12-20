// Implémentation de l’API d’effets offerte aux modules (cases, Chaos, objets).
import { RYTHME, type IdJoueur, type IdObjet } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import type { ApiObjets, EvenementSansId } from "./api.js";
import { presenterNotionSiNouvelle } from "./notions.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

export function creerApi(p: Partie): ApiObjets {
  const j = (id: IdJoueur): JoueurEtat => p.joueur(id);

  return {
    get tour() {
      return p.s.tour;
    },
    get reglages() {
      return p.reglages;
    },
    get rng() {
      return p.rng;
    },
    get plateau() {
      return p.graphe;
    },
    get caseBlink() {
      return p.s.caseBlink;
    },

    joueur: j,
    actifs: () => p.actifs(),
    classement: () => p.classement().filter((x) => p.estActif(x)),
    estEnRattrapage: (id) => p.s.rattrapageActif && p.s.enRattrapage.includes(id),
    estVeille: (id) => p.estVeille(j(id)),

    gagnerPieces(id, n, raison) {
      const cible = j(id);
      const gain = Math.max(0, Math.floor(n));
      if (gain === 0) return 0;
      cible.pieces += gain;
      p.evenement({ type: "pieces", joueurId: id, delta: gain, raison });
      return gain;
    },

    perdrePieces(id, n, raison) {
      const cible = j(id);
      const perte = Math.min(cible.pieces, Math.max(0, Math.floor(n)));
      if (perte === 0) return 0;
      cible.pieces -= perte;
      p.evenement({ type: "pieces", joueurId: id, delta: -perte, raison });
      return perte;
    },

    transfererPieces(de, vers, n, raison) {
      const donneur = j(de);
      const receveur = j(vers);
      const montant = Math.min(donneur.pieces, Math.max(0, Math.floor(n)));
      if (montant === 0) return 0;
      donneur.pieces -= montant;
      receveur.pieces += montant;
      receveur.stats.piecesPrises += montant;
      p.evenement({ type: "pieces", joueurId: de, delta: -montant, raison });
      p.evenement({ type: "pieces", joueurId: vers, delta: montant, raison });
      return montant;
    },

    donnerObjetGratuit(id, source) {
      const cible = j(id);
      if (cible.inventaire.length >= p.reglages.inventaire_max) return null;
      const possibles = p.reglages.objets_gratuits.filter((o) => p.reglages.objets[o]?.actif && REGISTRE_OBJETS.has(o as IdObjet)) as IdObjet[];
      if (possibles.length === 0) return null;
      const objet = p.rng.choisir(possibles);
      cible.inventaire.push(objet);
      p.evenement({ type: "objet_gagne", joueurId: id, source });
      if (p.s.phase === "tour_joueur" && p.s.etape === "case") presenterNotionSiNouvelle(p, "objets");
      return objet;
    },

    transfererBlink(de, vers) {
      const victime = j(de);
      const voleur = j(vers);
      if (victime.blinks <= 0) return;
      victime.blinks -= 1;
      voleur.blinks += 1;
      p.evenement({ type: "blink_vole", voleurId: vers, victimeId: de });
    },

    envolerBlink() {
      p.s.blinkEnvole = true;
    },

    deplacerPlusTard(id, vers) {
      p.deplacementsForces.push({ id, vers });
    },

    echangerPlusTard(a, b) {
      p.echangesDifferes.push({ a, b });
    },

    poserPiege(poseur, caseId, dureeTours) {
      p.s.pieges.push({ caseId, poseurId: poseur, jusquAuTour: p.s.tour + Math.max(1, dureeTours) - 1 });
      p.evenement({ type: "message", texte: `${j(poseur).pseudo} pose un piège sur le plateau.` });
    },

    ouvrirStation(id) {
      const joueur = j(id);
      joueur.tour.presentStation = true;
      if (!p.s.station) {
        p.s.station = { offres: p.s.offreTour.map((o) => ({ ...o })), presents: [], fenetreFinA: null, ouverte: false };
      }
      if (!p.s.station.presents.includes(id)) p.s.station.presents.push(id);
    },

    evenement: (e: EvenementSansId) => p.evenement(e),

    scene(nom, dureeMs, donnees) {
      // Une scène dure 8 s au plus (table de rythme) : le tour d’un joueur reste court.
      p.s.scenesCeTour += 1;
      p.evenement({ type: "scene", nom, dureeMs: Math.min(dureeMs, RYTHME.scene_max * 1000), ...(donnees ? { donnees } : {}) });
    },

    message: (texte) => p.evenement({ type: "message", texte }),

    modif: (id) => j(id).tour.modif,

    passeBouclier(cible) {
      const m = j(cible).tour.modif;
      if (m.bouclier) {
        m.bouclier = false;
        return false;
      }
      return true;
    },

    echangerPositions(a, b) {
      const ja = j(a);
      const jb = j(b);
      if (ja.position && jb.position) {
        p.evenement({ type: "deplacement", joueurId: a, chemin: [ja.position, jb.position] });
        p.evenement({ type: "deplacement", joueurId: b, chemin: [jb.position, ja.position] });
      }
      [ja.position, jb.position] = [jb.position, ja.position];
    },
  };
}
