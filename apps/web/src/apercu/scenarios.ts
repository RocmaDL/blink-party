// Scénarios de la page /apercu : un état d’exemple par écran (sans serveur).

import type { ActionAttendue, EtatPublic, Evenement } from "@blink/shared";
import { etatBase, etatFin, etatLobby, etatMiniJeu, evenementsExemple, evenementsRecompenses, privePour, vuesCompteJuste } from "./fixtures";

export interface ScenarioTele {
  type: "tele";
  titre: string;
  etat: () => EtatPublic;
  evenements?: () => Evenement[];
  vue?: () => unknown;
}
export interface ScenarioTel {
  type: "tel";
  titre: string;
  etat: () => EtatPublic;
  prive: () => ReturnType<typeof privePour>;
  vue?: () => unknown;
  statut?: "connecte" | "reconnexion" | "introuvable";
  bandeau?: boolean;
}

const act = (a: ActionAttendue) => () => privePour({ actionAttendue: a });

const SCENE_VOL: Evenement[] = [{ id: "s1", tour: 4, type: "scene", nom: "Vol de pièces", dureeMs: 12000, donnees: { voleurId: "j3", victimeId: "j2" } }];
const SCENE_ACHAT: Evenement[] = [{ id: "s2", tour: 4, type: "blink_achete", joueurId: "j2", prix: 20 }];
const SCENE_CHAOS: Evenement[] = [{ id: "s3", tour: 4, type: "chaos", joueurId: "j5", evenementChaos: "tourbillon", libelle: "Tourbillon", description: "Tout le monde change de place avec son voisin de droite." }];

export const SCENARIOS: Record<string, ScenarioTele | ScenarioTel> = {
  "tele-lobby": { type: "tele", titre: "Télé : lobby", etat: () => etatLobby() },
  "tele-annonce": { type: "tele", titre: "Télé : annonce du tour", etat: () => etatBase("annonce") },
  "tele-objets-de": { type: "tele", titre: "Télé : objets et dé", etat: () => etatBase("objets_de") },
  "tele-revelation": { type: "tele", titre: "Télé : révélation", etat: () => etatBase("revelation", { phaseFinA: null }), evenements: evenementsExemple },
  "tele-route": { type: "tele", titre: "Télé : route", etat: () => etatBase("route") },
  "tele-blink": { type: "tele", titre: "Télé : Blink", etat: () => etatBase("blink") },
  "tele-resolution": { type: "tele", titre: "Télé : récap express", etat: () => etatBase("resolution", { phaseFinA: null }), evenements: evenementsExemple },
  "tele-station": {
    type: "tele",
    titre: "Télé : la Station",
    etat: () =>
      etatBase("station", {
        station: { offres: [{ objet: "de_double", prix: 6, stock: 2 }, { objet: "bouclier", prix: 6, stock: 1 }, { objet: "echangeur", prix: 12, stock: 1 }], presents: ["j3", "j5"], fenetreFinA: Date.now() + 10000 },
      }),
  },
  "tele-scene-vol": { type: "tele", titre: "Télé : scène de vol de pièces", etat: () => etatBase("resolution", { phaseFinA: null }), evenements: () => SCENE_VOL },
  "tele-scene-achat": { type: "tele", titre: "Télé : achat du Blink", etat: () => etatBase("resolution", { phaseFinA: null }), evenements: () => SCENE_ACHAT },
  "tele-scene-chaos": { type: "tele", titre: "Télé : case Chaos", etat: () => etatBase("resolution", { phaseFinA: null }), evenements: () => SCENE_CHAOS },
  "tele-clin": { type: "tele", titre: "Télé : Clin d’œil n° 2", etat: () => etatBase("transition_mini_jeu", { miniJeu: { id: "compte-juste", nom: "Compte juste", regle: "Devine le nombre de pièces dans le pot : le plus proche gagne.", numero: 2, sousPhase: "intro" } }) },
  "tele-mj-intro": { type: "tele", titre: "Télé : mini-jeu, intro", etat: () => etatMiniJeu("intro"), vue: () => vuesCompteJuste().tele.intro },
  "tele-mj-jeu": { type: "tele", titre: "Télé : mini-jeu, jeu", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.jeu },
  "tele-mj-resultats": { type: "tele", titre: "Télé : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), vue: () => vuesCompteJuste().tele.resultats },
  "tele-recompenses": { type: "tele", titre: "Télé : récompenses", etat: () => etatBase("recompenses", { phaseFinA: null }), evenements: evenementsRecompenses },
  "tele-filants": { type: "tele", titre: "Télé : Blinks filants", etat: () => etatFin("bonus_fin") },
  "tele-podium": { type: "tele", titre: "Télé : podium", etat: () => etatFin("podium") },

  "tel-profil": { type: "tel", titre: "Téléphone : profil", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }) },
  "tel-profil-navigateur": { type: "tel", titre: "Téléphone : profil, navigateur intégré", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }), bandeau: true },
  "tel-attente-capitaine": { type: "tel", titre: "Téléphone : à bord (Capitaine)", etat: () => etatLobby(), prive: () => privePour() },
  "tel-attente": { type: "tel", titre: "Téléphone : à bord", etat: () => etatLobby(), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-objets-de": { type: "tel", titre: "Téléphone : objets et dé", etat: () => etatBase("objets_de"), prive: act({ type: "objets_de", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }) },
  "tel-de-lance": { type: "tel", titre: "Téléphone : dé lancé", etat: () => etatBase("objets_de"), prive: () => privePour({ deTire: 5, actionAttendue: { type: "objets_de", objetsUtilisables: ["de_double", "bouclier"], deJaLance: true } }) },
  "tel-cible": { type: "tel", titre: "Téléphone : choisir une cible", etat: () => etatBase("objets_de"), prive: act({ type: "cible", objet: "main_baladeuse", ciblesPossibles: ["j2", "j3", "j4", "j5"] }) },
  "tel-route": { type: "tel", titre: "Téléphone : route", etat: () => etatBase("route", { phaseFinA: Date.now() + 4000 }), prive: act({ type: "route", choix: [{ direction: "A3", libelle: "Continuer sur l’anneau" }, { direction: "A18", libelle: "Prendre la navette 2" }], parDefaut: "A3" }) },
  "tel-blink": { type: "tel", titre: "Téléphone : acheter le Blink", etat: () => etatBase("blink", { phaseFinA: Date.now() + 3000 }), prive: act({ type: "blink", prix: 20, peutPayer: true }) },
  "tel-blink-pauvre": { type: "tel", titre: "Téléphone : Blink, pas assez de pièces", etat: () => etatBase("blink", { phaseFinA: Date.now() + 3000 }), prive: () => privePour({ joueurId: "j5", actionAttendue: { type: "blink", prix: 20, peutPayer: false } }) },
  "tel-station": {
    type: "tel",
    titre: "Téléphone : la Station",
    etat: () => etatBase("station"),
    prive: () => privePour({ joueurId: "j5", estCapitaine: false, actionAttendue: { type: "station", achatsRestants: 1, offres: [
      { objet: "de_double", prix: 5, prixInitial: 6, achetable: true },
      { objet: "bouclier", prix: 5, prixInitial: 6, achetable: true },
      { objet: "echangeur", prix: 10, prixInitial: 12, achetable: false, raison: "Il te manque 3 pièces" },
    ] } }),
  },
  "tel-objet-gratuit": { type: "tel", titre: "Téléphone : objet gratuit", etat: () => etatBase("recompenses"), prive: act({ type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"] }) },
  "tel-objet-gratuit-plein": { type: "tel", titre: "Téléphone : objet gratuit, inventaire plein", etat: () => etatBase("recompenses"), prive: () => privePour({ inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"], inventairePlein: true } }) },
  "tel-station-pleine": { type: "tel", titre: "Téléphone : Station, inventaire plein", etat: () => etatBase("station"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "station", achatsRestants: 1, offres: [{ objet: "ancre", prix: 6, achetable: true }, { objet: "demi_tour", prix: 4, achetable: true }] } }) },
  "tel-attente-competition": { type: "tel", titre: "Téléphone : à bord, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }), prive: () => privePour() },
  "tele-lobby-competition": { type: "tele", titre: "Télé : lobby, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }) },
  "tel-mj-saisie": { type: "tel", titre: "Téléphone : mini-jeu, saisie", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.saisie },
  "tel-mj-envoye": { type: "tel", titre: "Téléphone : mini-jeu, envoyé", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.envoye },
  "tel-mj-resultats": { type: "tel", titre: "Téléphone : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.resultats },
  "tel-regarde": { type: "tel", titre: "Téléphone : regarde la télé", etat: () => etatBase("deplacement", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-fin": { type: "tel", titre: "Téléphone : fin de partie", etat: () => etatFin("podium"), prive: () => privePour() },
  "tel-fin-joueur": { type: "tel", titre: "Téléphone : fin, joueur", etat: () => etatFin("podium"), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-reconnexion": { type: "tel", titre: "Téléphone : reconnexion", etat: () => etatBase("route"), prive: act({ type: "attente" }), statut: "reconnexion" },
  "tel-introuvable": { type: "tel", titre: "Téléphone : partie introuvable", etat: () => etatLobby(), prive: () => privePour(), statut: "introuvable" },
};

