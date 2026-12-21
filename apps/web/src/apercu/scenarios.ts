// Scénarios de la page /apercu : un état d’exemple par écran (sans serveur).

import type { ActionAttendue, EtatPublic, Evenement } from "@blink/shared";
import { etatBase, joueurs, etatFin, etatLobby, etatMiniJeu, etatTour, evenementsRecompenses, privePour, vuesCompteJuste } from "./fixtures";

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

export const SCENARIOS: Record<string, ScenarioTele | ScenarioTel> = {
  "tele-lobby": { type: "tele", titre: "Télé : lobby", etat: () => etatLobby() },
  "tele-ordre": { type: "tele", titre: "Télé : ordre de passage, révélation (plateau Godot)", etat: () => etatBase("ordre_passage", { phaseFinA: null, joueurs: joueurs().map((j) => ({ ...j, aAgi: true })) }) },
  "tele-ordre-attente": { type: "tele", titre: "Télé : Qui joue en premier ?", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 14000 }) },
  "tele-intro-regles": { type: "tele", titre: "Télé : introduction, règles", etat: () => etatBase("introduction", { introduction: { etape: "regles", prets: [] }, phaseFinA: Date.now() + 14000 }) },
  "tele-intro-prets": { type: "tele", titre: "Télé : introduction, Tous prêts ?", etat: () => etatBase("introduction", { introduction: { etape: "prets", prets: ["j1", "j3"] }, phaseFinA: Date.now() + 22000 }) },
  "tele-intro-visite": { type: "tele", titre: "Télé : introduction, visite (plateau Godot seul)", etat: () => etatBase("introduction", { introduction: { etape: "visite", prets: [] }, phaseFinA: Date.now() + 27000 }) },
  "tele-tour": { type: "tele", titre: "Télé : tour d’un joueur (plateau Godot)", etat: () => etatTour("choix", "j3") },
  "tele-station": {
    type: "tele",
    titre: "Télé : la Station",
    etat: () =>
      etatTour("station", "j3", {
        station: { offres: [{ objet: "de_double", prix: 6, stock: 2 }, { objet: "bouclier", prix: 6, stock: 1 }, { objet: "echangeur", prix: 12, stock: 1 }], presents: ["j3"], fenetreFinA: Date.now() + 10000 },
      }),
  },
  "tele-clin": { type: "tele", titre: "Télé : Clin d’œil n° 2", etat: () => etatBase("transition_mini_jeu", { miniJeu: { id: "compte-juste", nom: "Compte juste", regle: "Devine le nombre de pièces dans le pot : le plus proche gagne.", numero: 2, sousPhase: "intro" } }) },
  "tele-mj-intro": { type: "tele", titre: "Télé : mini-jeu, intro", etat: () => etatMiniJeu("intro"), vue: () => vuesCompteJuste().tele.intro },
  "tele-mj-jeu": { type: "tele", titre: "Télé : mini-jeu, jeu", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.jeu },
  "tele-mj-resultats": { type: "tele", titre: "Télé : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), vue: () => vuesCompteJuste().tele.resultats },
  "tele-recompenses": { type: "tele", titre: "Télé : récompenses", etat: () => etatBase("recompenses", { phaseFinA: null }), evenements: evenementsRecompenses },
  "tele-filants": { type: "tele", titre: "Télé : Blinks filants, introduction", etat: () => etatFin("bonus_fin", 500) },
  "tele-filants-regle": { type: "tele", titre: "Télé : Blinks filants, règle de la catégorie", etat: () => etatFin("bonus_fin", 5000) },
  "tele-filants-podium": { type: "tele", titre: "Télé : Blinks filants, podium des trois premiers", etat: () => etatFin("bonus_fin", 13_000) },
  "tele-filants-gagnant": { type: "tele", titre: "Télé : Blinks filants, gagnant", etat: () => etatFin("bonus_fin", 16_000) },
  "tele-podium": { type: "tele", titre: "Télé : podium", etat: () => etatFin("podium") },

  "tel-profil": { type: "tel", titre: "Téléphone : profil", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }) },
  "tel-profil-navigateur": { type: "tel", titre: "Téléphone : profil, navigateur intégré", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }), bandeau: true },
  "tel-attente-capitaine": { type: "tel", titre: "Téléphone : à bord (Capitaine)", etat: () => etatLobby(), prive: () => privePour() },
  "tel-attente": { type: "tel", titre: "Téléphone : à bord", etat: () => etatLobby(), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-de-ordre": { type: "tel", titre: "Téléphone : dé d’ordre (dé neutre)", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 14000 }), prive: act({ type: "de_ordre" }) },
  "tel-de-ordre-obtenu": { type: "tel", titre: "Téléphone : dé d’ordre, valeur obtenue", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 9000 }), prive: () => privePour({ deTire: 4, actionAttendue: { type: "attente" } }) },
  "tel-de-ordre-egalite": { type: "tel", titre: "Téléphone : dé d’ordre, égalité (relance)", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 18000 }), prive: () => privePour({ deTire: 4, actionAttendue: { type: "de_ordre" } }) },
  "tel-filants": {
    type: "tel",
    titre: "Téléphone : onglet Filants (douze catégories)",
    etat: () => etatTour("choix", "j3"),
    prive: () =>
      privePour({
        actionAttendue: { type: "attente" },
        blinksFilants: ["Roi des mini-jeux", "Voyageur", "Sans-faute", "Cible fidèle", "Gâchette", "Gros dépensier", "Pickpocket", "Casse-cou", "Tirelire", "Régulier", "Collectionneur", "Chasseur de Blink"].map((libelle, k) => ({ id: `c${k}`, libelle, rang: [1, 3, 0, 2, 5, 0, 4, 1, 2, 6, 0, 3][k] ?? 0, sur: 6 })),
      }),
  },
  "tel-attente-ordre": { type: "tel", titre: "Téléphone : ordre de passage, position connue", etat: () => etatBase("ordre_passage", { phaseFinA: null, ordre: ["j2", "j1", "j3"] }), prive: () => privePour({ deTire: 5, actionAttendue: { type: "attente" } }) },
  "tel-intro-regles": { type: "tel", titre: "Téléphone : introduction, règles (joueur)", etat: () => etatBase("introduction", { introduction: { etape: "regles", prets: [] }, phaseFinA: Date.now() + 14000 }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-intro-regles-capitaine": { type: "tel", titre: "Téléphone : introduction, règles (Capitaine, Passer)", etat: () => etatBase("introduction", { introduction: { etape: "regles", prets: [] }, phaseFinA: Date.now() + 14000 }), prive: () => privePour() },
  "tel-intro-prets": { type: "tel", titre: "Téléphone : Tous prêts ? (joueur)", etat: () => etatBase("introduction", { introduction: { etape: "prets", prets: ["j1"] }, phaseFinA: Date.now() + 22000 }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-intro-prets-capitaine": { type: "tel", titre: "Téléphone : Tous prêts ? (Capitaine, Passer)", etat: () => etatBase("introduction", { introduction: { etape: "prets", prets: [] }, phaseFinA: Date.now() + 22000 }), prive: () => privePour() },
  "tel-intro-pret-envoye": { type: "tel", titre: "Téléphone : prêt envoyé, en attente des autres", etat: () => etatBase("introduction", { introduction: { etape: "prets", prets: ["j1", "j2", "j3"] }, phaseFinA: Date.now() + 22000 }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-intro-visite": { type: "tel", titre: "Téléphone : visite du plateau (joueur)", etat: () => etatBase("introduction", { introduction: { etape: "visite", prets: [] }, phaseFinA: Date.now() + 27000 }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-intro-visite-capitaine": { type: "tel", titre: "Téléphone : visite du plateau (Capitaine, Passer)", etat: () => etatBase("introduction", { introduction: { etape: "visite", prets: [] }, phaseFinA: Date.now() + 27000 }), prive: () => privePour() },
  "tel-notion-premiere": { type: "tel", titre: "Téléphone : notion, première fois (Station)", etat: () => etatTour("station", "j5", { notion: { notion: "station", texte: "La Station vend des objets contre des pièces. Chaque joueur peut y acheter une fois par passage.", premiere: true } }), prive: () => privePour({ joueurId: "j5", estCapitaine: false, actionAttendue: { type: "station", achatsRestants: 1, offres: [{ objet: "de_double", prix: 5, prixInitial: 6, achetable: true }, { objet: "bouclier", prix: 5, prixInitial: 6, achetable: true }, { objet: "echangeur", prix: 10, prixInitial: 12, achetable: false, raison: "Il te manque 3 pièces" }] } }) },
  "tel-notion-rappel": { type: "tel", titre: "Téléphone : notion, rappel (Blink)", etat: () => etatTour("blink", "j1", { notion: { notion: "blink", texte: "Le Blink compte pour gagner.", premiere: false } }), prive: act({ type: "blink", prix: 20, peutPayer: true }) },
  "tel-notion-mon-tour": { type: "tel", titre: "Téléphone : notion pendant mon tour (Chaos)", etat: () => etatTour("case", "j2", { notion: { notion: "chaos", texte: "Une case Chaos mélange la partie : tout peut arriver, pour le meilleur comme pour le pire.", premiere: true } }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-mon-tour": { type: "tel", titre: "Téléphone : à toi de jouer", etat: () => etatTour("choix", "j1"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }) },
  "tel-de-lance": { type: "tel", titre: "Téléphone : dé lancé", etat: () => etatTour("de", "j1", { phaseFinA: null }), prive: () => privePour({ deTire: 5, actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: true } }) },
  "tel-au-tour-de": { type: "tel", titre: "Téléphone : au tour d’un autre (déplacement)", etat: () => etatTour("deplacement", "j3"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-au-tour-de-choix": { type: "tel", titre: "Téléphone : au tour d’un autre (il choisit)", etat: () => etatTour("choix", "j3"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "attente" } }) },
  "tel-tour-suivant": { type: "tel", titre: "Téléphone : tu joues juste après", etat: () => etatTour("case", "j2"), prive: () => privePour({ joueurId: "j1", actionAttendue: { type: "attente" } }) },
  "tel-cible": { type: "tel", titre: "Téléphone : choisir une cible", etat: () => etatTour("choix", "j1"), prive: act({ type: "cible", objet: "main_baladeuse", ciblesPossibles: ["j2", "j3", "j4", "j5"] }) },
  "tel-route": { type: "tel", titre: "Téléphone : route (deux choix)", etat: () => etatTour("route", "j1"), prive: act({ type: "route", choix: [{ direction: "P04", libelle: "Route principale · vers le Potager · 5 cases", chemin: ["P04", "P05", "P06", "P07", "P08"] }, { direction: "B1a", libelle: "Détour · vers le Potager · 5 cases", chemin: ["B1a", "B1b", "B1c", "B1d", "P09"] }], parDefaut: "P04" }) },
  "tel-route-trois": { type: "tel", titre: "Téléphone : route (trois choix, libellés les plus longs)", etat: () => etatTour("route", "j1"), prive: act({ type: "route", choix: [{ direction: "P13", libelle: "Route principale · vers l’Observatoire · 5 cases · passe par le Blink", chemin: ["P13", "P14", "P15", "P16", "P17"] }, { direction: "B2a", libelle: "Détour · vers l’Observatoire · 5 cases", chemin: ["B2a", "B2b", "B2c", "B2d", "P18"] }, { direction: "N2a", libelle: "Navette 2 · vers le Verger · 5 cases", chemin: ["N2a", "N2b", "N2c", "P30", "P31"] }], parDefaut: "P13" }) },
  "tel-blink": { type: "tel", titre: "Téléphone : acheter le Blink", etat: () => etatTour("blink", "j1"), prive: act({ type: "blink", prix: 20, peutPayer: true }) },
  "tel-blink-pauvre": { type: "tel", titre: "Téléphone : Blink, pas assez de pièces", etat: () => etatTour("blink", "j5"), prive: () => privePour({ joueurId: "j5", actionAttendue: { type: "blink", prix: 20, peutPayer: false } }) },
  "tel-station": {
    type: "tel",
    titre: "Téléphone : la Station",
    etat: () => etatTour("station", "j5"),
    prive: () => privePour({ joueurId: "j5", estCapitaine: false, actionAttendue: { type: "station", achatsRestants: 1, offres: [
      { objet: "de_double", prix: 5, prixInitial: 6, achetable: true },
      { objet: "bouclier", prix: 5, prixInitial: 6, achetable: true },
      { objet: "echangeur", prix: 10, prixInitial: 12, achetable: false, raison: "Il te manque 3 pièces" },
    ] } }),
  },
  "tel-objet-gratuit": { type: "tel", titre: "Téléphone : objet gratuit", etat: () => etatBase("recompenses"), prive: act({ type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"] }) },
  "tel-objet-gratuit-plein": { type: "tel", titre: "Téléphone : objet gratuit, inventaire plein", etat: () => etatBase("recompenses"), prive: () => privePour({ inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"], inventairePlein: true } }) },
  "tel-station-pleine": { type: "tel", titre: "Téléphone : Station, inventaire plein", etat: () => etatTour("station", "j5"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "station", achatsRestants: 1, offres: [{ objet: "ancre", prix: 6, achetable: true }, { objet: "demi_tour", prix: 4, achetable: true }] } }) },
  "tel-attente-competition": { type: "tel", titre: "Téléphone : à bord, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }), prive: () => privePour() },
  "tele-lobby-competition": { type: "tele", titre: "Télé : lobby, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }) },
  "tel-mj-saisie": { type: "tel", titre: "Téléphone : mini-jeu, saisie", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.saisie },
  "tel-mj-envoye": { type: "tel", titre: "Téléphone : mini-jeu, envoyé", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.envoye },
  "tel-mj-resultats": { type: "tel", titre: "Téléphone : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.resultats },
  "tel-regarde": { type: "tel", titre: "Téléphone : regarde la télé", etat: () => etatBase("transition_mini_jeu", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-fin": { type: "tel", titre: "Téléphone : fin de partie", etat: () => etatFin("podium"), prive: () => privePour() },
  "tel-fin-joueur": { type: "tel", titre: "Téléphone : fin, joueur", etat: () => etatFin("podium"), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-reconnexion": { type: "tel", titre: "Téléphone : reconnexion", etat: () => etatTour("route", "j3"), prive: act({ type: "attente" }), statut: "reconnexion" },
  "tel-introuvable": { type: "tel", titre: "Téléphone : partie introuvable", etat: () => etatLobby(), prive: () => privePour(), statut: "introuvable" },
};

