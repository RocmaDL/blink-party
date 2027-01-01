// Scénarios de la page /apercu : un état d’exemple par écran (sans serveur).

import { ASTRES, COULEURS, PLATEAU_POTAGER_SATURNE, dureeMs, tournesolAuTour, type ActionAttendue, type ActionJoueur, type AttractionPublique, type ChoixPari, type Couleur, type EtatPrive, type EtatPublic, type Evenement, type IdObjet, type OffreStation } from "@blink/shared";
import { enEntrainement, enPresentation, etatBase, joueurs, etatFin, etatLobby, etatMiniJeu, etatTour, evenementsFilants, evenementsParles, evenementsRecompenses, privePour, vuesCompteJuste } from "./fixtures";
import { etatMemePasPeur, vuesMemePasPeur } from "./meme-pas-peur";
import { etatRoulette, vuesRoulette } from "./roulette-a-tartes";
import { DERNIERS, etatPari, priveMise, privePari, priveResultat, repondrePari, SUITE_PARI, TICKETS } from "./paris";
import { etatPomme, vuesPomme } from "./tout-pour-ma-pomme";
import { scenariosBalade } from "./balade-mystere";
import { etatBlind, scenariosBlind, vuesTeleBlind, vuesTelephoneBlind } from "./blind-test";
import { scenariosCompte } from "./compte-juste";
import { scenariosPassager } from "./passager-clandestin";
import { etatQuiz, scenariosQuiz, vuesTelephoneQuiz, vuesTeleQuiz } from "./grand-quiz";
import { etatCaVaSauter, vuesTelephoneSauter, vuesTeleSauter } from "./ca-va-sauter";
import { etatTrait, vuesTelephoneTrait, vuesTeleTrait } from "./trait-pour-trait";
import { etiquetteChoix } from "../telephone/tickets";
import { etatDepart, etatJeu, etatObjetAChoisir, vueBalade, vueTeleBalade } from "./un-ecran-a-la-fois";
import { SCENARIOS_PLATEAUX } from "./deux-plateaux";

export interface ScenarioTele {
  type: "tele";
  titre: string;
  etat: () => EtatPublic;
  evenements?: () => Evenement[];
  vue?: () => unknown;
  /** La vue d’après, au bout de tant de millisecondes : pour voir un passage, pas seulement un état. */
  vueSuivante?: [number, () => unknown];
  /** Les états d’après, chacun tant de millisecondes après le précédent, une fois le plateau 3D chargé. */
  suite?: [number, () => EtatPublic][];
  statut?: "introuvable";
}
export interface ScenarioTel {
  type: "tel";
  titre: string;
  etat: () => EtatPublic;
  prive: () => ReturnType<typeof privePour>;
  vue?: () => unknown;
  statut?: "connexion" | "connecte" | "reconnexion" | "introuvable" | "retire" | "parti" | "ailleurs";
  /** Vrai : aucun état reçu (première connexion). */
  sansEtat?: boolean;
  /** Message d’erreur du serveur, affiché dès l’ouverture. */
  erreur?: string;
  bandeau?: boolean;
  /** Imite la réponse du serveur à une action du joueur : l’aperçu devient manipulable. */
  repondre?: (prive: EtatPrive, action: ActionJoueur) => EtatPrive;
  /** Le serveur refuse chaque action, avec ce message. */
  refuser?: string;
  /** États reçus ensuite, avec leur moment en millisecondes : pour voir la carte suivre un déplacement. */
  suite?: [number, (avant: EtatPublic) => EtatPublic][];
  /** Même chose pour l’état privé : ce que le serveur dit à ce téléphone seul. */
  suitePrive?: [number, (avant: EtatPrive) => EtatPrive][];
  /** Boutons touchés dès l’ouverture, par leur nom : un réglage que le serveur ne connaît pas. */
  toucher?: string[];
}

const act = (a: ActionAttendue) => () => privePour({ actionAttendue: a });
/** Quelqu’un qui arrive : le serveur lui propose le premier astre libre. */
const arrivant = (pseudo: string) => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9", profilPropose: { pseudo, astre: "croissant", couleur: "ciel" } });
/** Nina entre au lobby, puis repart. */
const ARRIVEE: ScenarioTel["suite"] = [
  [2000, (e) => ({ ...e, joueurs: [...e.joueurs, { ...joueurs(5)[4]!, position: null, pieces: 0, blinks: 0 }] })],
  [6000, (e) => ({ ...e, joueurs: e.joueurs.filter((j) => j.pseudo !== "Nina") })],
];

/** La vraie offre d’une Station : neuf objets, prix de `reglages.json`. */
const PRIX_STATION: [IdObjet, number][] = [["de_double", 11], ["main_baladeuse", 13], ["echangeur", 22], ["bouclier", 11], ["de_choisi", 20], ["peau_de_banane", 11], ["ancre", 13], ["cle_navette", 11], ["demi_tour", 13]];
const offresStation = (bourse: number, remise = 0): OffreStation[] =>
  PRIX_STATION.map(([objet, base]) => {
    const prix = Math.max(1, base - Math.min(remise, Math.floor(base * 0.3)));
    const epuise = objet === "bouclier";
    return { objet, prix, ...(prix < base ? { prixInitial: base } : {}), achetable: !epuise && prix <= bourse, ...(epuise ? { raison: "Épuisé" } : prix > bourse ? { raison: "Pas assez de pièces" } : {}) };
  });

/** Un achat à la boutique : comme sur le serveur, la bourse et l’inventaire ne bougent pas avant la fermeture. */
const repondreStation = (bourse: number) => (p: EtatPrive, a: ActionJoueur): EtatPrive => {
  const s = p.actionAttendue;
  if (s?.type !== "station") return p;
  if (a.type === "station_fermer") return { ...p, actionAttendue: { type: "attente" } };
  if (a.type !== "station_acheter") return p;
  const achetes = s.offres.filter((o) => o.objet === a.objet || (o.raison === "Épuisé" && o.objet !== "bouclier"));
  const reste = bourse - achetes.reduce((n, o) => n + o.prix, 0);
  return { ...p, actionAttendue: { ...s, achatsRestants: s.achatsRestants - 1, offres: s.offres.map((o) => (o.objet === a.objet ? { ...o, achetable: false, raison: "Épuisé" } : o.raison === "Épuisé" ? o : o.prix > reste ? { ...o, achetable: false, raison: "Pas assez de pièces" } : o)) } };
};

const PLACES = ["P02", "P11", "P24", "P33", "P16", "B1c", "P29", "P07"];

/** La partie de démonstration sur le vrai plateau, celui que dessine la carte du téléphone. */
const surPotager = (e: EtatPublic, caseBlink = "P19", navettes = [2]): EtatPublic => ({
  ...e,
  joueurs: e.joueurs.map((j, i) => ({ ...j, position: j.position && PLACES[i % PLACES.length]! })),
  plateau: {
    ...e.plateau, id: PLATEAU_POTAGER_SATURNE.id, caseBlink, navettesOuvertes: navettes, navetteOuverte: navettes[0]!,
    tournesol: { cote: tournesolAuTour(e.tour), prix: 5 }, citerne: 17, peage: 5, pousses: [["P08", "j3"], ["P27", "j1"], ["EB1", "j2"]].map(([caseId, joueurId]) => ({ caseId: caseId!, joueurId: joueurId!, stade: 2 as const, peage: 5 })),
  },
});
const placer = (e: EtatPublic, id: string, position: string): EtatPublic => ({ ...e, joueurs: e.joueurs.map((j) => (j.id === id ? { ...j, position } : j)) });

/** Le chemin du plateau à partir d’une case, tout droit : les cases ne sont jamais recopiées ici. */
const toutDroit = (de: string, pas: number): string[] => {
  const lien = PLATEAU_POTAGER_SATURNE.liens.find((l) => l.de === de && l.navette === undefined);
  return pas <= 1 || !lien ? [de] : [de, ...toutDroit(lien.vers, pas - 1)];
};
const choix = (direction: string, pas: number, libelle: string) => ({ direction, libelle, chemin: toutDroit(direction, pas) });

/** Une halte à une attraction, comme le serveur la publie : dans l’état de tous, et dans l’action du joueur. */
const halte = (joueurId: string, a: Omit<AttractionPublique, "joueurId" | "finA">, surcharge: Partial<EtatPublic> = {}) => {
  const attraction: AttractionPublique = { ...a, joueurId, finA: null };
  return { etat: () => etatTour("attraction", joueurId, { attraction, pasRestants: 2, ...surcharge }), prive: () => privePour({ joueurId, estCapitaine: joueurId === "j1", actionAttendue: { type: "attraction", attraction } }) };
};
const SERRE = { id: "serre", nom: "La Serre", consigne: "Achète une Graine à planter", options: [{ id: "graine", libelle: "Une Graine", detail: "Qui passe sur ta Pousse te paie 5 pièces", prix: 5, disponible: true }] } as const satisfies Omit<AttractionPublique, "joueurId" | "finA">;
const LUNETTE: Omit<AttractionPublique, "joueurId" | "finA"> = { id: "lunette", nom: "La Lunette", consigne: "Où envoyer le Blink ?", options: ([["port", "Port"], ["verger", "Verger"], ["clairiere", "Clairière"], ["observatoire", "Observatoire"]] as const).map(([quartier, libelle]) => ({ id: `quartier:${quartier}`, libelle, quartier, prix: 10, disponible: true })) };
/** Les victimes de la Pie : mêmes raisons que le serveur, une option par adversaire et par butin. */
const pie = (voleur: string, prix: number, bourse: number, autour = joueurs()): Omit<AttractionPublique, "joueurId" | "finA"> => ({
  id: "pie",
  nom: "La Pie",
  consigne: "Que veux-tu prendre ?",
  options: autour.filter((j) => j.id !== voleur).flatMap((j) => {
    const abri = j.id === "j3" ? "Protégé" : !j.connecte ? "En veille" : undefined;
    const option = (type: "pieces" | "blink", raison: string | undefined, plus: object) => ({ id: `${type}:${j.id}`, libelle: j.pseudo, joueurId: j.id, disponible: !raison, ...(raison ? { raison } : {}), ...plus });
    return [
      option("pieces", abri ?? (j.pieces === 0 ? "Aucune pièce" : undefined), { detail: `${Math.min(5, j.pieces)} pièces` }),
      option("blink", bourse < prix ? `Il te manque ${prix - bourse} pièces` : (abri ?? (j.blinks === 0 ? "Aucun Blink" : undefined)), { prix }),
    ];
  }),
});
const verger = (cueillies: number): Omit<AttractionPublique, "joueurId" | "finA"> => ({ id: "cueillette", nom: "La Cueillette", consigne: "Six pommes, dont une véreuse", cueillette: { panier: 3 * cueillies, cueillies, pommes: 6 }, options: [{ id: "cueillir", libelle: cueillies ? "Encore une" : "Cueillir", disponible: true }, ...(cueillies ? [{ id: "garder", libelle: "Je garde", disponible: true }] : [])] });
/** Chaque pomme est bonne ici : au bout de cinq, le panier est gardé. */
const repondreVerger = (p: EtatPrive, a: ActionJoueur): EtatPrive => {
  const x = p.actionAttendue;
  if (a.type !== "choisir_attraction" || x?.type !== "attraction") return p;
  const n = (x.attraction.cueillette?.cueillies ?? 0) + 1;
  return a.option !== "cueillir" || n >= 5 ? { ...p, actionAttendue: { type: "attente" } } : { ...p, actionAttendue: { type: "attraction", attraction: { ...x.attraction, ...verger(n) } } };
};
const duel = (attaquantId: string, defenseurId: string, valeurs: Record<string, number> = {}): EtatPublic => etatTour("duel", attaquantId, { duel: { attaquantId, defenseurId, mise: 5, valeurs, finA: null } });
const crepuscule = (e: EtatPublic): EtatPublic => { const p = surPotager({ ...e, tour: 10 }); return { ...p, plateau: { ...p.plateau, crepuscule: true, peage: 10, pousses: p.plateau.pousses?.map((x) => ({ ...x, peage: 10 })) } }; };

/** Le cas le plus large : dix joueurs, noms de douze lettres, pièces à trois chiffres. */
const joueursLarges = () =>
  ["Maximilienne", "Bartholomé W", "Anne-Sophie!", "Wilhelmina M", "Christopher", "Konstantinos", "Mohammed-Ali", "Bot Orion", "Marie-Pierre", "Jean-Baptist"].map((pseudo, i) => ({
    ...joueurs()[i % 6]!,
    id: `j${i + 1}`,
    pseudo,
    astre: ASTRES[i]!,
    couleur: (Object.keys(COULEURS) as Couleur[])[i]!,
    pieces: 128 - i * 7,
    blinks: 10 - i,
    prixBlink: 30 * (11 - i),
    rang: i + 1,
    estBot: i === 7,
    connecte: i !== 4,
  }));
const enLarge = (e: EtatPublic): EtatPublic => ({ ...e, joueurs: joueursLarges(), classement: joueursLarges().map((j) => j.id), ordre: ["j2", "j1", "j3", "j5", "j4", "j6", "j7", "j8", "j9", "j10"] });
/** Podium sans plateau 3D, avec une égalité : les neuf derniers tiennent sous les marches. */
const podiumLarge = (): EtatPublic => {
  const etat = enLarge(etatFin("podium"));
  return { ...etat, fin: { ...etat.fin!, tirage: true, classement: etat.joueurs.map((j) => ({ joueurId: j.id, rang: j.rang, blinks: j.blinks, pieces: j.pieces })) } };
};

/** L’onglet, tel qu’il se lit pendant qu’un dé attend les paris. */
const ONGLET_PARIS = "Paris, un dé à parier";
/** Le nom du bouton qui pose ce choix sur le ticket. */
const poser = (choix: ChoixPari, pseudo: string): string => etiquetteChoix(choix, pseudo, false);
/** « 2 ou plus », sur le dé de Léa : son nom dit ce qu’il rapporte, pas une cote. */
const PARI_SUR = "Le dé de Léa, 2\u00A0ou\u00A0plus, rapporte 1\u00A0pièce pour 5\u00A0misées";
/** L’album de la partie : un jeton de 22 caractères, comme le serveur les tire. */
const ALBUM: NonNullable<EtatPublic["souvenirs"]> = { jeton: "apercu_-0123456789abcd", nombre: 12 };
/** Le tout début : rien n’est ouvert, les cases à venir ne sont que de petites cases. */
const premierTour = (e: EtatPublic): EtatPublic => {
  const debut = surPotager({ ...e, tour: 1 });
  const plateau: EtatPublic["plateau"] = { ...debut.plateau, nouveautes: [], navettesOuvertes: [], navetteOuverte: 0, pousses: [], citerne: 4 };
  delete plateau.tournesol;
  return { ...debut, plateau };
};

/** Données de démonstration : en partie, la liste vient du registre du serveur. */
const ROUE_DEMO = [["grand-quiz", "Grand quiz"], ["compte-juste", "Compte juste"], ["passager-clandestin", "Passager clandestin"], ["balade-mystere", "Balade ministère"], ["blind-test", "Blind test"], ["meme-pas-peur", "Mème pas peur"], ["ca-va-sauter", "Ça va sauter"], ["roulette-a-tartes", "Roulette à tartes"], ["tout-pour-ma-pomme", "Tout pour ma pomme"], ["trait-pour-trait", "Trait pour trait"]].map(([id, nom]) => ({ id: id!, nom: nom! }));

export const SCENARIOS: Record<string, ScenarioTele | ScenarioTel> = {
  "tele-lobby": { type: "tele", titre: "Télé : lobby", etat: () => etatLobby() },
  "tele-lobby-vide": { type: "tele", titre: "Télé : lobby, personne encore", etat: () => etatLobby({ joueurs: etatLobby().joueurs.slice(0, 0) }) },
  "tele-lobby-seul": { type: "tele", titre: "Télé : lobby, un joueur", etat: () => etatLobby({ joueurs: etatLobby().joueurs.slice(0, 1) }) },
  "tele-lobby-deux": { type: "tele", titre: "Télé : lobby, deux joueurs", etat: () => etatLobby({ joueurs: etatLobby().joueurs.slice(0, 2) }) },
  "tele-lobby-dix": { type: "tele", titre: "Télé : lobby, dix joueurs", etat: () => { const e = enLarge(etatLobby()); return { ...e, joueurs: e.joueurs.map((j) => ({ ...j, pieces: 0, blinks: 0, position: null })), ordre: [] }; } },
  "tele-ordre": { type: "tele", titre: "Télé : ordre de passage, révélation (plateau Godot)", etat: () => etatBase("ordre_passage", { phaseFinA: null, joueurs: joueurs().map((j) => ({ ...j, aAgi: true })) }) },
  "tele-ordre-attente": { type: "tele", titre: "Télé : Qui commence ?", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 14000 }) },
  "tele-ordre-dix": { type: "tele", titre: "Télé : Qui commence ?, à dix", etat: () => ({ ...enLarge(etatBase("ordre_passage", { phaseFinA: Date.now() + 14000 })), ordre: [] }) },
  "tele-pause": { type: "tele", titre: "Télé : partie en pause, corrections annoncées", etat: () => etatTour("choix", "j3", { pause: { message: null }, annoncesSecours: ["Correction\u00a0: Lou récupère 10 pièces.", "Correction\u00a0: le Blink change de case."] }) },
  "tele-pause-dix": { type: "tele", titre: "Télé : partie en pause, à dix", etat: () => enLarge(etatTour("choix", "j3", { pause: { message: null } })) },
  "tele-pause-capitaine": { type: "tele", titre: "Télé : pause du Capitaine", etat: () => etatTour("choix", "j3", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }) },
  "tele-annonce": { type: "tele", titre: "Télé : correction annoncée en pleine partie", etat: () => ({ ...etatMiniJeu("jeu"), annoncesSecours: ["Correction\u00a0: Lou récupère 10 pièces, 1 Blink et 1 objet et change de case."] }), vue: () => vuesCompteJuste().tele.jeu },
  "tele-tour": { type: "tele", titre: "Télé : tour d’un joueur (plateau Godot)", etat: () => etatTour("choix", "j3") },
  "tele-station": {
    type: "tele",
    titre: "Télé : la boutique",
    etat: () =>
      etatTour("station", "j3", {
        station: {
          offres: [
            { objet: "de_double", prix: 11, stock: 2 }, { objet: "de_choisi", prix: 20, stock: 2 }, { objet: "demi_tour", prix: 13, stock: 2 },
            { objet: "cle_navette", prix: 11, stock: 2 }, { objet: "main_baladeuse", prix: 13, stock: 2 }, { objet: "ancre", prix: 13, stock: 0 },
            { objet: "peau_de_banane", prix: 11, stock: 2 }, { objet: "echangeur", prix: 22, stock: 2 }, { objet: "bouclier", prix: 11, stock: 1 },
          ],
          presents: ["j3"],
          fenetreFinA: Date.now() + 10000,
        },
      }),
  },
  "tele-station-trois": {
    type: "tele",
    titre: "Télé : la boutique, trois objets",
    etat: () =>
      etatTour("station", "j3", {
        station: { offres: [{ objet: "de_double", prix: 11, stock: 2 }, { objet: "ancre", prix: 13, stock: 0 }, { objet: "bouclier", prix: 11, stock: 1 }], presents: ["j3"], fenetreFinA: Date.now() + 10000 },
      }),
  },
  "tele-clin": { type: "tele", titre: "Télé : Clin d’œil n° 2", etat: () => etatBase("transition_mini_jeu", { miniJeu: { id: "compte-juste", nom: "Compte juste", regle: "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points.", numero: 2, sousPhase: "intro" } }) },
  // La roue tourne à l’ouverture de la page ; `arretA` est l’heure où elle doit être posée.
  "tele-clin-roue": { type: "tele", titre: "Télé : la roue des mini-jeux", etat: () => etatBase("transition_mini_jeu", { numeroClin: 2, phaseFinA: Date.now() + 8_000, roueMiniJeu: { choix: ROUE_DEMO, tireId: "trait-pour-trait", arretA: Date.now() + 4_500 } }) },
  // La même au milieu du plateau 3D : un tour de joueur, la roue, puis le rideau et la règle du jeu tiré.
  "tele-roue-plateau": { type: "tele", titre: "Télé : la roue, au milieu du plateau", etat: () => etatBase("tour_joueur"), vue: () => vuesCompteJuste().tele.intro, suite: [
    // le temps que Godot taille les personnages, comme pendant un lobby
    [8_000, () => etatBase("transition_mini_jeu", { numeroClin: 2, phaseFinA: Date.now() + dureeMs("roue_mini_jeu") + dureeMs("roue_resultat"), roueMiniJeu: { choix: ROUE_DEMO, tireId: "compte-juste", arretA: Date.now() + dureeMs("roue_mini_jeu") } })],
    [dureeMs("roue_mini_jeu") + dureeMs("roue_resultat"), () => etatMiniJeu("intro")],
  ] },
  "tele-mj-intro": { type: "tele", titre: "Télé : mini-jeu, intro", etat: () => etatMiniJeu("intro"), vue: () => vuesCompteJuste().tele.intro },
  "tele-mj-depart": { type: "tele", titre: "Télé : mini-jeu, décompte, ça commence à la télé", etat: () => etatDepart(20_000), vue: () => vuesCompteJuste().tele.intro },
  "tele-meme-depart": { type: "tele", titre: "Télé : Mème pas peur, décompte, ça commence sur le téléphone", etat: () => ({ ...etatMemePasPeur("intro"), phaseFinA: Date.now() + 20_000 }), vue: () => ({ etape: "intro", regle: "", exemple: vuesMemePasPeur().tele.ecriture.modele }) },
  "tele-mj-jeu": { type: "tele", titre: "Télé : mini-jeu, jeu", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.jeu },
  "tele-mj-presque": { type: "tele", titre: "Télé : mini-jeu, les dix dernières secondes", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.presque },
  "tele-mj-revelation": { type: "tele", titre: "Télé : mini-jeu, la révélation", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.revelation },
  "tele-mj-essai": { type: "tele", titre: "Télé : mini-jeu, entraînement", etat: () => enEntrainement(etatMiniJeu("jeu"), ["j1", "j3"]), vue: () => ({ ...vuesCompteJuste().tele.jeu, essai: true }) },
  "tele-voix": { type: "tele", titre: "Télé : nouveauté, astuce et Chaos dits à voix haute", etat: () => etatTour("case", "j1"), evenements: evenementsParles },
  "tele-film-intro": { type: "tele", titre: "Télé : film du début (carte s’il manque)", etat: () => enPresentation(etatBase("introduction", { introduction: { etape: "regles", prets: [] }, phaseFinA: null }), "intro") },
  "tele-film-objets": { type: "tele", titre: "Télé : film de la boutique (carte s’il manque)", etat: () => enPresentation(etatBase("tour_joueur"), "objets", ["j1"]) },
  "tele-film-mini-jeu": { type: "tele", titre: "Télé : film d’un mini-jeu (carte s’il manque)", etat: () => enPresentation(etatMiniJeu("intro"), "compte-juste", ["j1", "j3"]), vue: () => vuesCompteJuste().tele.intro },
  "tele-mj-resultats": { type: "tele", titre: "Télé : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), vue: () => vuesCompteJuste().tele.resultats },
  "tele-meme-ecriture": { type: "tele", titre: "Télé : Mème pas peur, écriture", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.ecriture },
  "tele-meme-vote": { type: "tele", titre: "Télé : Mème pas peur, vote", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.vote },
  "tele-meme-verdict": { type: "tele", titre: "Télé : Mème pas peur, verdict", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.verdict },
  "tele-meme-lecture": { type: "tele", titre: "Télé : Mème pas peur, un mème s’affiche", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.lecture },
  "tele-meme-coeur-3": { type: "tele", titre: "Télé : Mème pas peur, coup de cœur, à 3", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.coeur3 },
  "tele-meme-coeur-10": { type: "tele", titre: "Télé : Mème pas peur, coup de cœur, à 10, fin proche", etat: () => etatMemePasPeur("jeu", true), vue: () => vuesMemePasPeur().tele.coeur10 },
  "tele-meme-auteurs-5": { type: "tele", titre: "Télé : Mème pas peur, les auteurs, à 5", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.auteurs5 },
  "tele-meme-auteurs-10": { type: "tele", titre: "Télé : Mème pas peur, les auteurs, à 10", etat: () => etatMemePasPeur("jeu", true), vue: () => vuesMemePasPeur().tele.auteurs10 },
  "tele-meme-essai": { type: "tele", titre: "Télé : Mème pas peur, l’essai", etat: () => enEntrainement(etatMemePasPeur("jeu"), ["j1"]), vue: () => vuesMemePasPeur().tele.essai },
  "tele-meme-resultats": { type: "tele", titre: "Télé : Mème pas peur, résultats", etat: () => etatMemePasPeur("resultats"), vue: () => vuesMemePasPeur().tele.resultats },
  "tele-blind-annonce": { type: "tele", titre: "Télé : Blind test, la catégorie", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().annonce },
  "tele-blind-ecoute": { type: "tele", titre: "Télé : Blind test, l’extrait, à 8", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().ecoute },
  "tele-blind-ecoute-trois": { type: "tele", titre: "Télé : Blind test, l’extrait, à 3", etat: () => etatBlind("jeu", 3), vue: () => vuesTeleBlind(3).ecoute },
  "tele-blind-film": { type: "tele", titre: "Télé : Blind test, un film, trois indices", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().film },
  "tele-blind-essai": { type: "tele", titre: "Télé : Blind test, entraînement, pas à pas", etat: () => enEntrainement(etatBlind("jeu", 3)), vue: () => vuesTeleBlind(3).entrainement },
  "tele-blind-reponse": { type: "tele", titre: "Télé : Blind test, la réponse", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().revelation },
  "tele-blind-reponse-film": { type: "tele", titre: "Télé : Blind test, la réponse, un film", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().revelationFilm },
  "tele-blind-classement": { type: "tele", titre: "Télé : Blind test, classement provisoire", etat: () => etatBlind("jeu"), vue: () => vuesTeleBlind().classement },
  "tele-blind-resultats": { type: "tele", titre: "Télé : Blind test, résultats", etat: () => etatBlind("resultats"), vue: () => vuesTeleBlind().resultats },
  "tele-quiz-annonce": { type: "tele", titre: "Télé : Grand quiz, la catégorie", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().annonce },
  "tele-quiz-texte": { type: "tele", titre: "Télé : Grand quiz, question en mots", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().texte },
  "tele-quiz-drapeau": { type: "tele", titre: "Télé : Grand quiz, à quel pays est ce drapeau", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().drapeau },
  "tele-quiz-quatre-drapeaux": { type: "tele", titre: "Télé : Grand quiz, quatre drapeaux", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().quatreDrapeaux },
  "tele-quiz-carte": { type: "tele", titre: "Télé : Grand quiz, un petit pays sur la carte", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().carte },
  "tele-quiz-carte-grande": { type: "tele", titre: "Télé : Grand quiz, un grand pays sur la carte", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().carteGrande },
  "tele-quiz-revelation": { type: "tele", titre: "Télé : Grand quiz, la bonne réponse", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().revelation },
  "tele-quiz-revelation-carte": { type: "tele", titre: "Télé : Grand quiz, la bonne réponse, sur la carte", etat: () => etatQuiz("jeu"), vue: () => vuesTeleQuiz().revelationCarte },
  "tele-quiz-resultats": { type: "tele", titre: "Télé : Grand quiz, résultats et tableau", etat: () => etatQuiz("resultats"), vue: () => vuesTeleQuiz().resultats },
  "tele-sauter-intro": { type: "tele", titre: "Télé : Ça va sauter, introduction", etat: () => etatCaVaSauter(10, "intro"), vue: () => vuesTeleSauter().intro },
  "tele-sauter-depart": { type: "tele", titre: "Télé : Ça va sauter, la partie s’annonce", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().depart },
  "tele-sauter-calme": { type: "tele", titre: "Télé : Ça va sauter, palier calme", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().calme },
  "tele-sauter-inquiet": { type: "tele", titre: "Télé : Ça va sauter, palier inquiet", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().inquiet },
  "tele-sauter-mue": { type: "tele", titre: "Télé : Ça va sauter, la bombe devient une ogive", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().avantMue, vueSuivante: [1_200, () => vuesTeleSauter().mue] },
  "tele-sauter-alerte": { type: "tele", titre: "Télé : Ça va sauter, palier alerte, combo de 4", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().alerte },
  "tele-sauter-panique": { type: "tele", titre: "Télé : Ça va sauter, palier panique", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().panique },
  "tele-sauter-trois": { type: "tele", titre: "Télé : Ça va sauter, panique à 3 joueurs", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().trois },
  "tele-sauter-quatre": { type: "tele", titre: "Télé : Ça va sauter, panique à 4 joueurs, combo de 6", etat: () => etatCaVaSauter(4), vue: () => vuesTeleSauter().quatre },
  "tele-sauter-dix": { type: "tele", titre: "Télé : Ça va sauter, panique, mot de 25 lettres", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().dix },
  "tele-sauter-refus": { type: "tele", titre: "Télé : Ça va sauter, mot hors du dictionnaire", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().refus },
  "tele-sauter-manque": { type: "tele", titre: "Télé : Ça va sauter, les lettres manquent", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().manque },
  "tele-sauter-ouf": { type: "tele", titre: "Télé : Ça va sauter, sauvé in extremis", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().ouf },
  "tele-sauter-souffle": { type: "tele", titre: "Télé : Ça va sauter, un éliminé souffle", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().souffle },
  "tele-sauter-boum": { type: "tele", titre: "Télé : Ça va sauter, explosion", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().boum },
  "tele-sauter-boum-trois": { type: "tele", titre: "Télé : Ça va sauter, explosion à 3 joueurs", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().boumTrois },
  "tele-sauter-annonce-duel": { type: "tele", titre: "Télé : Ça va sauter, le duel s’annonce", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().annonceDuel },
  "tele-sauter-duel": { type: "tele", titre: "Télé : Ça va sauter, duel en panique", etat: () => etatCaVaSauter(10), vue: () => vuesTeleSauter().duel },
  "tele-sauter-essai": { type: "tele", titre: "Télé : Ça va sauter, l’essai", etat: () => enEntrainement(etatCaVaSauter(4), ["j1"]), vue: () => vuesTeleSauter().essai },
  "tele-sauter-essai-boum": { type: "tele", titre: "Télé : Ça va sauter, explosion pour de faux", etat: () => enEntrainement(etatCaVaSauter(4), ["j1"]), vue: () => vuesTeleSauter().essaiBoum },
  "tele-sauter-resultats": { type: "tele", titre: "Télé : Ça va sauter, résultats", etat: () => etatCaVaSauter(10, "resultats"), vue: () => vuesTeleSauter().resultats },
  "tele-trait-intro": { type: "tele", titre: "Télé : Trait pour trait, introduction", etat: () => etatTrait(10, "intro"), vue: () => vuesTeleTrait().intro },
  "tele-trait-choix": { type: "tele", titre: "Télé : Trait pour trait, le choix du mot", etat: () => etatTrait(10), vue: () => vuesTeleTrait().choix },
  "tele-trait-essai": { type: "tele", titre: "Télé : Trait pour trait, l’essai, à 3", etat: () => enEntrainement(etatTrait(3), ["j1"]), vue: () => vuesTeleTrait().essai },
  "tele-trait-passe": { type: "tele", titre: "Télé : Trait pour trait, aucun mot choisi", etat: () => etatTrait(10), vue: () => vuesTeleTrait().passe },
  "tele-trait-blanche": { type: "tele", titre: "Télé : Trait pour trait, feuille blanche, à 3", etat: () => etatTrait(3), vue: () => vuesTeleTrait().blanche },
  "tele-trait-trois": { type: "tele", titre: "Télé : Trait pour trait, le dessin, à 3", etat: () => etatTrait(3), vue: () => vuesTeleTrait().trois },
  "tele-trait-dix": { type: "tele", titre: "Télé : Trait pour trait, le dessin, à 10, mot en trois morceaux", etat: () => etatTrait(10), vue: () => vuesTeleTrait().dix },
  "tele-trait-revelation": { type: "tele", titre: "Télé : Trait pour trait, la révélation", etat: () => etatTrait(10), vue: () => vuesTeleTrait().revelation },
  "tele-trait-personne": { type: "tele", titre: "Télé : Trait pour trait, personne n’a trouvé", etat: () => etatTrait(3), vue: () => vuesTeleTrait().personne },
  "tele-trait-resultats": { type: "tele", titre: "Télé : Trait pour trait, résultats", etat: () => etatTrait(10, "resultats"), vue: () => vuesTeleTrait().resultats },
  "tele-recompenses": { type: "tele", titre: "Télé : récompenses", etat: () => etatBase("recompenses", { phaseFinA: null }), evenements: evenementsRecompenses },
  "tele-recompenses-choix": { type: "tele", titre: "Télé : récompenses, le gagnant choisit son objet", etat: etatObjetAChoisir, evenements: () => evenementsRecompenses().filter((e) => e.type !== "objet_gagne") },
  "tele-recompenses-dix": { type: "tele", titre: "Télé : récompenses, à dix", etat: () => enLarge(etatBase("recompenses", { phaseFinA: null })), evenements: () => [...evenementsRecompenses(), { id: "r8", tour: 4, type: "pieces", joueurId: "j7", delta: 1, raison: "clin d’œil, rang 7" }, { id: "r9", tour: 4, type: "pieces", joueurId: "j8", delta: 1, raison: "clin d’œil, rang 8" }] },
  "tele-filants": { type: "tele", titre: "Télé : Blinks filants, introduction", etat: () => etatFin("bonus_fin", 500) },
  "tele-filants-dix": { type: "tele", titre: "Télé : Blinks filants, introduction, à dix", etat: () => enLarge(etatFin("bonus_fin", 500)) },
  "tele-filants-regle": { type: "tele", titre: "Télé : Blinks filants, règle de la catégorie", etat: () => etatFin("bonus_fin", 5000) },
  "tele-filants-podium": { type: "tele", titre: "Télé : Blinks filants, podium des trois premiers", etat: () => etatFin("bonus_fin", 13_000) },
  "tele-filants-gagnant": { type: "tele", titre: "Télé : Blinks filants, gagnant", etat: () => etatFin("bonus_fin", 16_000), evenements: evenementsFilants },
  "tele-filants-suivant": { type: "tele", titre: "Télé : Blinks filants, le premier a déjà le sien, le deuxième gagne", etat: () => etatFin("bonus_fin", 46_000), evenements: evenementsFilants },
  "tele-podium": { type: "tele", titre: "Télé : podium", etat: () => etatFin("podium") },
  "tele-podium-dix": { type: "tele", titre: "Télé : podium à dix, noms de douze lettres", etat: podiumLarge },
  "tele-podium-album": { type: "tele", titre: "Télé : podium, QR code de l’album (à 8 s)", etat: () => ({ ...etatFin("podium"), souvenirs: ALBUM }) },
  "tele-podium-dix-album": { type: "tele", titre: "Télé : podium à dix, QR code de l’album (à 8 s)", etat: () => ({ ...podiumLarge(), souvenirs: ALBUM }) },
  "tele-podium-trois-album": { type: "tele", titre: "Télé : podium à trois, QR code de l’album (à 8 s)", etat: () => { const e = etatFin("podium"); const trois = ["j1", "j2", "j3"]; return { ...e, joueurs: e.joueurs.slice(0, 3), classement: trois, fin: e.fin && { ...e.fin, classement: e.fin.classement.filter((c) => trois.includes(c.joueurId)).map((c, i) => ({ ...c, rang: i + 1 })) }, souvenirs: ALBUM }; } },
  "tele-podium-fermee": { type: "tele", titre: "Télé : podium, salle fermée depuis", etat: () => etatFin("podium"), statut: "introuvable" },

  "tel-profil": { type: "tel", titre: "Téléphone : profil, première fois", etat: () => etatLobby(), prive: () => arrivant("") },
  "tel-profil-connu": { type: "tel", titre: "Téléphone : profil, déjà venu", etat: () => etatLobby(), prive: () => arrivant("Nina") },
  "tel-profil-dix": { type: "tel", titre: "Téléphone : profil, neuf joueurs déjà à bord, noms de douze lettres", etat: () => { const e = enLarge(etatLobby()); return { ...e, joueurs: e.joueurs.filter((j) => j.astre !== "croissant") }; }, prive: () => arrivant("Maximilienne") },
  "tel-profil-navigateur": { type: "tel", titre: "Téléphone : profil, navigateur intégré", etat: () => etatLobby(), prive: () => arrivant("Nina"), bandeau: true },
  "tel-pause": { type: "tel", titre: "Téléphone : partie en pause", etat: () => etatTour("choix", "j1", { pause: { message: "On remet le Blink à sa place." } }), prive: act({ type: "mon_tour", objetsUtilisables: [], deJaLance: false }) },
  "tel-pause-capitaine": { type: "tel", titre: "Téléphone : le Capitaine a mis en pause", etat: () => etatTour("choix", "j1", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }), prive: () => privePour() },
  "tel-pause-joueur": { type: "tel", titre: "Téléphone : pause du Capitaine, vue d’un autre joueur", etat: () => etatTour("choix", "j1", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-confie": { type: "tel", titre: "Téléphone : un bot joue à ta place", etat: () => etatTour("choix", "j3"), prive: () => privePour({ confie: true, actionAttendue: { type: "attente" } }) },
  "tel-attente-capitaine": { type: "tel", titre: "Téléphone : à bord (Capitaine)", etat: () => etatLobby(), prive: () => privePour() },
  "tel-attente": { type: "tel", titre: "Téléphone : à bord", etat: () => etatLobby(), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-attente-seul": { type: "tel", titre: "Téléphone : à bord, le Capitaine est seul", etat: () => etatLobby({ joueurs: etatLobby().joueurs.slice(0, 1) }), prive: () => privePour() },
  "tel-attente-manque": { type: "tel", titre: "Téléphone : à bord, il manque un joueur pour lancer", etat: () => etatLobby({ joueurs: etatLobby().joueurs.slice(0, 3).map((j) => ({ ...j, connecte: j.id !== "j3" })) }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-attente-arrivee": { type: "tel", titre: "Téléphone : à bord, Nina arrive (à 2 s) puis s’en va (à 6 s)", etat: () => etatLobby(), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }), suite: ARRIVEE },
  "tel-attente-capitaine-arrivee": { type: "tel", titre: "Téléphone : à bord (Capitaine), Nina arrive (à 2 s) puis s’en va (à 6 s)", etat: () => etatLobby(), prive: () => privePour(), suite: ARRIVEE },
  "tel-attente-reglages": { type: "tel", titre: "Téléphone : à bord (Capitaine), les réglages", etat: () => etatLobby(), prive: () => privePour(), toucher: ["Réglages\u00a0: 90 min · Fête"] },
  "tel-attente-retirer": { type: "tel", titre: "Téléphone : à bord (Capitaine), retirer un joueur", etat: () => etatLobby(), prive: () => privePour(), toucher: ["Retirer Léa"] },
  "tel-attente-inviter": { type: "tel", titre: "Téléphone : à bord, inviter quelqu’un", etat: () => etatLobby(), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }), toucher: ["Inviter quelqu’un"] },
  "tel-attente-menu": { type: "tel", titre: "Téléphone : à bord (Capitaine), le menu ouvert", etat: () => etatLobby(), prive: () => privePour(), toucher: ["Menu"] },
  "tel-attente-rang": { type: "tel", titre: "Téléphone : à bord (Capitaine), donner son rang", etat: () => etatLobby(), prive: () => privePour(), toucher: ["Menu", "Changer de Capitaine"] },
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
        blinksFilants: ["As des mini-jeux", "Grand voyage", "Sans-faute", "Cible fidèle", "Touche-à-tout", "Panier percé", "Pickpocket", "Casse-cou", "Tirelire", "Métronome", "Belle collection", "Chasse au Blink"].map((libelle, k) => ({ id: `c${k}`, libelle, rang: [1, 3, 0, 2, 5, 0, 4, 1, 2, 6, 0, 3][k] ?? 0, sur: 6 })),
      }),
  },
  "tel-attente-ordre": { type: "tel", titre: "Téléphone : ordre de passage, position connue", etat: () => etatBase("ordre_passage", { phaseFinA: null, ordre: ["j2", "j1", "j3"] }), prive: () => privePour({ deTire: 5, actionAttendue: { type: "attente" } }) },
  "tel-mon-tour": { type: "tel", titre: "Téléphone : à toi de jouer", etat: () => etatTour("choix", "j1"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }) },
  "tel-mon-tour-raccourci": { type: "tel", titre: "Téléphone : à toi de jouer, une navette à portée", etat: () => placer(surPotager(etatTour("choix", "j1"), "P37", [2, 3]), "j1", "P10"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }) },
  "tel-de-lance": { type: "tel", titre: "Téléphone : dé lancé", etat: () => etatTour("de", "j1", { phaseFinA: null }), prive: () => privePour({ deTire: 5, actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: true } }) },
  "tel-de-attend-paris": {
    type: "tel",
    titre: "Téléphone : dé frappé, les autres parient encore (le dé tombe à 4 s)",
    etat: () => etatTour("choix", "j1", { phaseFinA: Date.now() + 4000 }),
    prive: () => privePour({ actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: true } }),
    suite: [[4000, (e) => ({ ...e, etape: "de", phaseFinA: null })]],
    suitePrive: [[4000, (p) => ({ ...p, deTire: 5 })]],
  },
  "tel-au-tour-de": { type: "tel", titre: "Téléphone : au tour d’un autre (déplacement)", etat: () => surPotager(etatTour("de", "j3")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }), suite: [[60, (e) => ({ ...placer(e, "j3", "P29"), etape: "deplacement", pasRestants: 5 })]] },
  "tel-carte-depart": { type: "tel", titre: "Téléphone : la carte au départ, dix joueurs sur la même case", etat: () => { const e = surPotager(enLarge(etatTour("choix", "j2"))); return { ...e, joueurs: e.joueurs.map((j) => ({ ...j, position: PLATEAU_POTAGER_SATURNE.cases[0]!.id })) }; }, prive: () => privePour({ joueurId: "j1", inventaire: [], actionAttendue: { type: "attente" } }) },
  "tel-carte-depart-moi": { type: "tel", titre: "Téléphone : à toi de jouer, trois joueurs au départ", etat: () => { const e = surPotager(etatTour("choix", "j3")); return { ...e, joueurs: e.joueurs.slice(0, 3).map((j) => ({ ...j, position: PLATEAU_POTAGER_SATURNE.cases[0]!.id })) }; }, prive: () => privePour({ joueurId: "j3", estCapitaine: false, inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: false } }) },
  "tel-carte-suivi": { type: "tel", titre: "Téléphone : la carte attend la télé, puis le pion avance", etat: () => surPotager(etatTour("de", "j3")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }), suite: [[1000, (e) => ({ ...placer(e, "j3", "P30"), etape: "deplacement", pasRestants: 6 })], [4000, (e) => ({ ...e, etape: "case", pasRestants: null })]] },
  "tel-au-tour-de-choix": { type: "tel", titre: "Téléphone : au tour d’un autre (il choisit)", etat: () => etatTour("choix", "j3"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "attente" } }) },
  "tel-pari": { type: "tel", titre: "Téléphone : Paris, le dé de Léa et les suivants, 13 pièces, série de 2", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari, toucher: [ONGLET_PARIS] },
  "tel-pari-appel": { type: "tel", titre: "Téléphone : la carte est ouverte, un pari s’ouvre sur le dé de Léa", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari },
  "tel-pari-ticket": { type: "tel", titre: "Téléphone : Paris, un choix posé sur le ticket", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari, toucher: [ONGLET_PARIS, poser("grand", "Léa")] },
  "tel-pari-sur": { type: "tel", titre: "Téléphone : Paris, « 2 ou plus » sur le dé en cours", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari, toucher: [ONGLET_PARIS, PARI_SUR] },
  "tel-pari-sur-combine": { type: "tel", titre: "Téléphone : Paris, « 2 ou plus » ne se combine pas", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari, toucher: [ONGLET_PARIS, PARI_SUR, "Le dé de Samir", poser("petit", "Samir")] },
  "tel-pari-combine": { type: "tel", titre: "Téléphone : Paris, un combiné de trois dés", etat: () => etatPari(31), prive: () => privePari(), repondre: repondrePari, toucher: [ONGLET_PARIS, poser("grand", "Léa"), "Le dé de Samir", poser("petit", "Samir"), "Le dé de Bot Lune", poser("4", "Bot Lune")] },
  "tel-pari-zero": { type: "tel", titre: "Téléphone : Paris sans aucune pièce, la mise est offerte", etat: () => etatPari(0), prive: () => privePari({ serie: 0 }), repondre: repondrePari, toucher: [ONGLET_PARIS, poser("petit", "Léa")] },
  "tel-pari-peu": { type: "tel", titre: "Téléphone : Paris avec 3 pièces, nom de douze lettres", etat: () => etatPari(3, { pseudo: "Wilhelmina-W" }), prive: () => privePari({ serie: 1 }), repondre: repondrePari, toucher: [ONGLET_PARIS, poser("petit", "Wilhelmina-W")] },
  "tel-pari-mise": { type: "tel", titre: "Téléphone : Paris, mise posée, on peut encore changer", etat: () => etatPari(13), prive: priveMise, repondre: repondrePari, toucher: ["Paris"] },
  "tel-pari-passe": { type: "tel", titre: "Téléphone : j’ai passé, on peut encore parier", etat: () => { const e = surPotager(etatPari(13, { pseudo: "Wilhelmina-W" })); return { ...e, evenement: { id: "grand_depart", nom: "Grand départ", texte: "Les trois navettes sont ouvertes.", rappel: "trois navettes ouvertes", etape: "actif", tourFin: 10 } }; }, prive: () => privePari({ passe: true }), repondre: repondrePari },
  "tel-pari-avance": { type: "tel", titre: "Téléphone : Paris, le dé de Léa est parti, on parie sur les suivants", etat: () => etatPari(31, { etape: "deplacement" }), prive: () => privePari({ ouvert: false }), repondre: repondrePari, toucher: ["Paris"] },
  "tel-pari-tickets": { type: "tel", titre: "Téléphone : Paris, mes tickets et les derniers résultats", etat: () => etatPari(31), prive: () => privePari({ passe: true }, { tickets: TICKETS, derniers: DERNIERS }), repondre: repondrePari, toucher: ["Paris, 3", "Mes tickets (3)"] },
  "tel-pari-refus": { type: "tel", titre: "Téléphone : pari refusé par le serveur, le ticket reste là", etat: () => etatPari(13), prive: () => privePari(), refuser: "Tu n’as pas assez de pièces.", toucher: [ONGLET_PARIS, poser("grand", "Léa")] },
  "tel-pari-gagne": { type: "tel", titre: "Téléphone : pari gagné, avec le bonus de série, puis l’onglet revient", etat: () => etatPari(21, { etape: "deplacement" }), prive: () => priveResultat(3, { gagne: true, delta: 8, bonus: 3 }) },
  "tel-pari-perdu": { type: "tel", titre: "Téléphone : pari perdu", etat: () => etatPari(10, { etape: "deplacement" }), prive: () => priveResultat(0, { gagne: false, delta: -5, bonus: 0 }) },
  "tel-pari-rendu": { type: "tel", titre: "Téléphone : Dé choisi, mise rendue", etat: () => etatPari(13, { etape: "deplacement" }), prive: () => priveResultat(2, { rendu: true, gagne: false, delta: 0, bonus: 0 }) },
  "tel-pari-combine-gagne": { type: "tel", titre: "Téléphone : un combiné tombe juste (1 s)", etat: () => etatPari(101, { etape: "deplacement" }), prive: () => privePari({ ouvert: false }, { tickets: TICKETS }), suitePrive: [[1000, (p) => ({ ...p, parisAvance: { ...p.parisAvance!, tickets: TICKETS.slice(0, 1), derniers: DERNIERS.slice(0, 1) } })]] },
  "tel-pari-suite": { type: "tel", titre: "Téléphone : les paris s’ouvrent (1,5 s), le dé part (9 s), les pièces changent (11 s), le résultat arrive (12 s)", etat: () => surPotager(etatPari(13)), prive: () => ({ ...privePari(), pari: undefined }), repondre: repondrePari, suitePrive: SUITE_PARI, suite: [[11_000, (e) => ({ ...e, joueurs: e.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces: 21 } : j)) })]] },
  "tel-onglet-objets": { type: "tel", titre: "Téléphone : Mes objets, en attendant son tour", etat: () => etatTour("deplacement", "j3"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["de_double", "peau_de_banane"], blinksFilants: [{ id: "a", libelle: "Pickpocket", rang: 1, sur: 6 }, { id: "b", libelle: "Tirelire", rang: 4, sur: 6 }, { id: "c", libelle: "Sans-faute", rang: 0, sur: 6 }] }), toucher: ["Mes objets, 2"] },
  "tel-onglet-objets-vide": { type: "tel", titre: "Téléphone : Mes objets, sac vide", etat: () => etatTour("deplacement", "j3"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [] }), toucher: ["Mes objets"] },
  "tel-premier-tour": { type: "tel", titre: "Téléphone : premier tour, plateau simple, ni paris ni boutique", etat: () => premierTour(etatTour("deplacement", "j3")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: [] }) },
  "tel-carte-gardee": { type: "tel", titre: "Téléphone : une demande passe par-dessus la carte (8 s), puis on la retrouve (11 s)", etat: () => surPotager(etatTour("deplacement", "j3")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }), suitePrive: [[8000, (p) => ({ ...p, actionAttendue: { type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"] } })], [11_000, (p) => ({ ...p, actionAttendue: { type: "attente" } })]] },
  "tel-carte-dix": { type: "tel", titre: "Téléphone : la carte à explorer, dix joueurs, pièges et navettes", etat: () => { const e = surPotager(enLarge(etatTour("deplacement", "j4")), "P19", [1, 2, 3]); return { ...e, pieges: [{ caseId: "P31", poseurId: "j2", jusquAuTour: 6 }, { caseId: "P09", poseurId: "j5", jusquAuTour: 5 }] }; }, prive: () => privePour({ joueurId: "j7", estCapitaine: false }) },
  "tel-carte-raccourci": { type: "tel", titre: "Téléphone : la carte, une navette rapproche du Blink, l’autre non", etat: () => placer(surPotager(etatTour("choix", "j3"), "P37", [2, 3]), "j2", "P10"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-carte-raccourci-loin": { type: "tel", titre: "Téléphone : la carte, trois raccourcis, le Tournesol compris", etat: () => placer(surPotager(etatTour("choix", "j3"), "P36", [1, 2, 3]), "j2", "B1b"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-passer": { type: "tel", titre: "Téléphone du Capitaine : Léa tarde depuis 40 s, il peut la passer", etat: () => etatTour("choix", "j3", { attente: { joueurs: ["j3"], depuis: Date.now() - 40_000 } }), prive: () => privePour() },
  "tel-passer-pari": { type: "tel", titre: "Téléphone du Capitaine : les paris sont ouverts et Léa tarde depuis 40 s", etat: () => ({ ...etatPari(13), capitaineId: "j5", attente: { joueurs: ["j3"], depuis: Date.now() - 40_000 } }), prive: () => ({ ...privePari(), estCapitaine: true }), repondre: repondrePari, toucher: [ONGLET_PARIS] },
  "tel-passer-confirmer": { type: "tel", titre: "Téléphone du Capitaine : passer Léa, la confirmation", etat: () => etatTour("choix", "j3", { attente: { joueurs: ["j3"], depuis: Date.now() - 40_000 } }), prive: () => privePour(), toucher: ["Ça traîne\u00a0? Passer Léa"] },
  "tel-passer-bientot": { type: "tel", titre: "Téléphone du Capitaine : le bouton arrive dans 3 s", etat: () => etatTour("route", "j3", { attente: { joueurs: ["j3"], depuis: Date.now() - 27_000 } }), prive: () => privePour() },
  "tel-passer-capitaine": { type: "tel", titre: "Téléphone d’un autre joueur : on attend le Capitaine depuis 95 s, il peut le passer", etat: () => etatTour("choix", "j1", { attente: { joueurs: ["j1"], depuis: Date.now() - 95_000 } }), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-passer-pas-moi": { type: "tel", titre: "Téléphone d’un autre joueur : Léa tarde depuis 95 s, seul le Capitaine peut la passer", etat: () => etatTour("choix", "j3", { attente: { joueurs: ["j3"], depuis: Date.now() - 95_000 } }), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-tour-suivant": { type: "tel", titre: "Téléphone : tu joues juste après", etat: () => etatTour("case", "j2"), prive: () => privePour({ joueurId: "j1", actionAttendue: { type: "attente" } }) },
  "tel-cible": { type: "tel", titre: "Téléphone : choisir une cible", etat: () => etatTour("choix", "j1"), prive: act({ type: "cible", objet: "main_baladeuse", ciblesPossibles: ["j2", "j3", "j4", "j5"] }) },
  "tel-route": { type: "tel", titre: "Téléphone : route, deux trajets certains", etat: () => surPotager(etatTour("route", "j1"), "P05"), prive: act({ type: "route", choix: [choix("P03", 6, "Route principale · vers le Potager · 6 cases · passe par le Blink"), choix("B1a", 6, "Vers la Serre · vers le Potager · 6 cases · passe par la Serre")], parDefaut: "P03" }) },
  "tel-route-pauvre": { type: "tel", titre: "Téléphone : route, une navette, Blink trop cher", etat: () => placer(surPotager(etatTour("route", "j2"), "P35"), "j2", "P13"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P14", 4, "Route principale · vers le Port · 4 cases"), choix("P34", 4, "Navette vers le Verger · vers le Verger · 4 cases · passe par le Blink")], parDefaut: "P14" } }) },
  "tel-route-suite": { type: "tel", titre: "Téléphone : route, un autre choix attend plus loin", etat: () => placer(surPotager(etatTour("route", "j3"), "P19", [3, 1]), "j3", "P22"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P23", 6, "Route principale · vers le Port · 6 cases"), choix("B3a", 6, "Vers la Pie · vers le Port · 6 cases · passe par la Pie")], parDefaut: "P23" } }) },
  "tel-route-demi-tour": { type: "tel", titre: "Téléphone : route à reculons, après un Demi-tour", etat: () => placer(surPotager(etatTour("route", "j3"), "P19", [3, 1]), "j3", "P28"), prive: () => { const arriere = (de: string, pas: number): string[] => { const l = PLATEAU_POTAGER_SATURNE.liens.find((x) => x.vers === de && !x.sensUnique); return pas <= 1 || !l ? [de] : [de, ...arriere(l.de, pas - 1)]; }; const depart = PLATEAU_POTAGER_SATURNE.liens.filter((l) => l.vers === "P28" && !l.sensUnique).map((l) => l.de); return privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: depart.map((d) => ({ direction: d, libelle: "Route principale · vers le Port · 4 cases", chemin: arriere(d, 4) })), parDefaut: depart[0]! } }); } },
  "tel-route-trois": { type: "tel", titre: "Téléphone : route, trois choix (le plateau actuel n’en a jamais plus de deux)", etat: () => placer(surPotager(etatTour("route", "j3"), "P15"), "j3", "P12"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P13", 5, "Route principale · vers l’Observatoire · 5 cases · passe par le Blink"), choix("B2a", 5, "Vers la Lunette · vers l’Observatoire · 5 cases"), choix("P11", 1, "Navette vers le Verger · vers le Verger · 1 case")], parDefaut: "P13" } }) },
  "tel-route-tournesol": { type: "tel", titre: "Téléphone : la Clairière, tourner le Tournesol pour 5 pièces", etat: () => placer(placer(surPotager(etatTour("route", "j2", { pasRestants: 4 })), "j2", "C0"), "j5", "CO3"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [{ ...choix("CO1", 4, "Vers le Verger · vers le Verger · 4 cases"), aiguillage: "ouest" }, { ...choix("CE1", 4, "Tourner le Tournesol · vers l’Observatoire · 4 cases"), prix: 5, aiguillage: "est" }], parDefaut: "CO1" } }) },
  "tel-route-pousse": { type: "tel", titre: "Téléphone : route, une Pousse et un duel en chemin", etat: () => { const e = placer(placer(surPotager(etatTour("route", "j2"), "P19"), "j2", "P02"), "j3", "P06"); return { ...e, plateau: { ...e.plateau, pousses: [{ caseId: "P05", joueurId: "j3", stade: 2, peage: 5 }] } }; }, prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P03", 4, "Route principale · vers le Potager · 4 cases"), choix("B1a", 4, "Vers la Serre · vers le Potager · 4 cases")], parDefaut: "P03" } }) },
  "tel-serre": { type: "tel", titre: "Téléphone : la Serre", ...halte("j1", SERRE) },
  "tel-serre-pleine": { type: "tel", titre: "Téléphone : la Serre, trois objets déjà", ...halte("j1", { ...SERRE, options: [{ ...SERRE.options[0], disponible: false, raison: "Tes 3 places sont prises" }] }) },
  "tel-lunette": { type: "tel", titre: "Téléphone : la Lunette", ...halte("j2", LUNETTE) },
  "tel-pie": { type: "tel", titre: "Téléphone : la Pie, pièces ou Blink", ...halte("j1", pie("j1", 120, 124)) },
  "tel-pie-large": { type: "tel", titre: "Téléphone : la Pie, neuf victimes, noms de douze lettres", ...halte("j1", pie("j1", 120, 128, joueursLarges())), etat: () => enLarge(halte("j1", pie("j1", 120, 128, joueursLarges())).etat()) },
  "tel-pie-pauvre": { type: "tel", titre: "Téléphone : la Pie, pas assez de pièces pour un Blink", ...halte("j2", pie("j2", 100, 31)) },
  "tel-cueillette": { type: "tel", titre: "Téléphone : la Cueillette, première pomme", ...halte("j2", verger(0)), repondre: repondreVerger },
  "tel-cueillette-suite": { type: "tel", titre: "Téléphone : la Cueillette, deux pommes au panier", ...halte("j2", verger(2)), repondre: repondreVerger },
  "tel-attraction-autre": { type: "tel", titre: "Téléphone : un autre joueur est à la Pie", etat: () => halte("j3", pie("j3", 100, 12)).etat(), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-duel": { type: "tel", titre: "Téléphone : le duel, au joueur actif", etat: () => duel("j2", "j3"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "duel", adversaireId: "j3", mise: 5, deJaLance: false } }) },
  "tel-duel-defenseur": { type: "tel", titre: "Téléphone : le duel, au joueur défié (l’autre a lancé)", etat: () => duel("j2", "j3", { j2: 4 }), prive: () => privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "duel", adversaireId: "j2", mise: 5, deJaLance: false } }) },
  "tel-duel-lance": { type: "tel", titre: "Téléphone : le duel, mon dé est lancé", etat: () => duel("j2", "j3", { j2: 4 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "duel", adversaireId: "j3", mise: 5, deJaLance: true } }) },
  "tel-duel-large": { type: "tel", titre: "Téléphone : le duel au Crépuscule, nom de douze lettres", etat: () => crepuscule(enLarge(duel("j2", "j1"))), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "duel", adversaireId: "j1", mise: 10, deJaLance: false } }) },
  "tel-duel-autre": { type: "tel", titre: "Téléphone : le duel de deux autres joueurs", etat: () => duel("j2", "j3"), prive: () => privePour({ joueurId: "j5", estCapitaine: false }) },
  "tel-graine": { type: "tel", titre: "Téléphone : à toi de jouer, une Graine à planter", etat: () => etatTour("choix", "j1"), prive: () => privePour({ inventaire: ["graine", "bouclier"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["graine", "bouclier"], deJaLance: false } }) },
  "tel-graine-refus": { type: "tel", titre: "Téléphone : à toi de jouer, la case ne convient pas à la Graine", etat: () => placer(surPotager(etatTour("choix", "j1")), "j1", "P04"), prive: () => privePour({ inventaire: ["graine", "bouclier"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["bouclier"], deJaLance: false } }) },
  "tel-crepuscule-evenement": { type: "tel", titre: "Téléphone : événement au Crépuscule, au tour d’un autre", etat: () => crepuscule(etatTour("deplacement", "j3", { evenement: { id: "grand_depart", nom: "Grand départ", texte: "Les trois navettes sont ouvertes.", rappel: "trois navettes ouvertes", etape: "actif", tourFin: 10 } })), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-crepuscule": { type: "tel", titre: "Téléphone : à toi de jouer, au Crépuscule", etat: () => crepuscule(etatTour("choix", "j2")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: false } }) },
  "tel-blink": { type: "tel", titre: "Téléphone : acheter le Blink, ou le laisser", etat: () => etatTour("blink", "j2", { blinkPropose: { joueurId: "j2", prix: 30 }, pasRestants: 2 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "blink", prix: 30, pieces: 31, reste: 1 } }) },
  "tel-halte-boutique": { type: "tel", titre: "Téléphone : la boutique est sur ma route, entrer ou passer", etat: () => etatTour("halte", "j1", { halte: { joueurId: "j1", lieu: "boutique", nom: "La boutique", caseId: "P11" }, pasRestants: 3 }), prive: act({ type: "halte", lieu: "boutique", nom: "La boutique", description: "", enPassant: true }) },
  "tel-halte-pie": { type: "tel", titre: "Téléphone : arrêté chez la Pie, entrer ou passer", etat: () => etatTour("halte", "j2", { halte: { joueurId: "j2", lieu: "pie", nom: "La Pie", caseId: "B3a" }, pasRestants: 0 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "halte", lieu: "pie", nom: "La Pie", description: "", enPassant: false } }) },
  "tel-halte-autre": { type: "tel", titre: "Téléphone : un autre joueur hésite devant la boutique", etat: () => etatTour("halte", "j3", { halte: { joueurId: "j3", lieu: "boutique", nom: "La boutique", caseId: "P11" }, pasRestants: 3 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-blink-autre": { type: "tel", titre: "Téléphone : un autre joueur choisit d’acheter le Blink ou non", etat: () => etatTour("blink", "j3", { blinkPropose: { joueurId: "j3", prix: 90 } }), prive: act({ type: "attente" }) },
  "tel-station": { type: "tel", titre: "Téléphone : la boutique, 31 pièces", etat: () => etatTour("station", "j2"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["bouclier"], actionAttendue: { type: "station", achatsRestants: 2, offres: offresStation(31) } }), repondre: repondreStation(31) },
  "tel-objet-gratuit": { type: "tel", titre: "Téléphone : objet gratuit", etat: () => etatBase("recompenses"), prive: act({ type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"] }) },
  "tel-objet-gratuit-plein": { type: "tel", titre: "Téléphone : objet gratuit, inventaire plein", etat: () => etatBase("recompenses"), prive: () => privePour({ inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"], inventairePlein: true } }) },
  "tel-station-passage": { type: "tel", titre: "Téléphone : la boutique en passant, 3 cases ensuite", etat: () => etatTour("station", "j2", { pasRestants: 3 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["bouclier"], actionAttendue: { type: "station", achatsRestants: 2, offres: offresStation(31) } }), repondre: repondreStation(31) },
  "tel-station-passage-rien": { type: "tel", titre: "Téléphone : la boutique en passant, rien à portée, 1 case ensuite", etat: () => etatTour("station", "j5", { pasRestants: 1 }), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(7) } }) },
  "tel-station-pleine": { type: "tel", titre: "Téléphone : la boutique, sac plein", etat: () => etatTour("station", "j2"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "station", achatsRestants: 0, offres: offresStation(31).map((o) => (o.raison === "Épuisé" ? o : { ...o, achetable: false, raison: "Inventaire plein" })) } }) },
  "tel-attente-competition": { type: "tel", titre: "Téléphone : à bord, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }), prive: () => privePour() },
  "tele-lobby-competition": { type: "tele", titre: "Télé : lobby, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }) },
  "tel-mj-depart": { type: "tel", titre: "Téléphone : mini-jeu, décompte, ça commence à la télé", etat: () => etatDepart(4_500), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.intro },
  "tel-meme-depart": { type: "tel", titre: "Téléphone : Mème pas peur, décompte, ça commence ici", etat: () => ({ ...etatMemePasPeur("intro"), phaseFinA: Date.now() + 4_500 }), prive: act({ type: "mini_jeu" }) },
  "tele-balade": { type: "tele", titre: "Télé : Balade ministère, on cherche", etat: () => etatJeu("balade-mystere", "Balade ministère"), vue: () => vueTeleBalade(30_000) },
  "tel-balade-chargement": { type: "tel", titre: "Téléphone : Balade ministère, la vidéo se charge", etat: () => etatJeu("balade-mystere", "Balade ministère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(-8_000) },
  "tel-balade-carte": { type: "tel", titre: "Téléphone : Balade ministère, la carte", etat: () => etatJeu("balade-mystere", "Balade ministère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(10_000) },
  "tel-balade-essai": { type: "tel", titre: "Téléphone : Balade ministère, l’essai", etat: () => enEntrainement(etatJeu("balade-mystere", "Balade ministère")), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(4_000, { manche: 0, manches: 1, entrainement: true, finis: 0 }) },
  "tel-quiz-texte": { type: "tel", titre: "Téléphone : Grand quiz, quatre réponses", etat: () => etatQuiz("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().texte },
  "tel-quiz-drapeaux": { type: "tel", titre: "Téléphone : Grand quiz, quatre drapeaux", etat: () => etatQuiz("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().drapeaux },
  "tel-quiz-envoyee": { type: "tel", titre: "Téléphone : Grand quiz, réponse envoyée", etat: () => etatQuiz("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().envoyee },
  "tel-quiz-juste": { type: "tel", titre: "Téléphone : Grand quiz, bonne réponse", etat: () => etatQuiz("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().juste },
  "tel-quiz-fausse": { type: "tel", titre: "Téléphone : Grand quiz, mauvaise réponse", etat: () => etatQuiz("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().fausse },
  "tel-quiz-resultats": { type: "tel", titre: "Téléphone : Grand quiz, résultats", etat: () => etatQuiz("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneQuiz().resultats },
  "tel-balade-epingle": { type: "tel", titre: "Téléphone : Balade ministère, épingle posée", etat: () => etatJeu("balade-mystere", "Balade ministère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(62_000, { epingle: { lat: 41.9, lon: 12.5 }, finis: 3 }) },
  "tel-blind": { type: "tel", titre: "Téléphone : Blind test, saisie", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().saisie },
  "tel-blind-annonce": { type: "tel", titre: "Téléphone : Blind test, la catégorie arrive", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().annonce },
  "tel-blind-indice": { type: "tel", titre: "Téléphone : Blind test, les trois indices", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().indices },
  "tel-blind-presque": { type: "tel", titre: "Téléphone : Blind test, presque", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().presque },
  "tel-blind-rate": { type: "tel", titre: "Téléphone : Blind test, essai raté", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().rate },
  "tel-blind-moitie": { type: "tel", titre: "Téléphone : Blind test, l’artiste trouvé, pas le titre", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().moitie },
  "tel-blind-tout": { type: "tel", titre: "Téléphone : Blind test, tout trouvé", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().tout },
  "tel-blind-film": { type: "tel", titre: "Téléphone : Blind test, un film trouvé, reste le bonus", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().film },
  "tel-blind-essai": { type: "tel", titre: "Téléphone : Blind test, entraînement, pas à pas", etat: () => enEntrainement(etatBlind("jeu", 3)), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().entrainement },
  "tel-blind-reponse": { type: "tel", titre: "Téléphone : Blind test, la réponse", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().revelation },
  "tel-blind-classement": { type: "tel", titre: "Téléphone : Blind test, classement provisoire", etat: () => etatBlind("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().classement },
  "tel-blind-resultats": { type: "tel", titre: "Téléphone : Blind test, résultats", etat: () => etatBlind("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneBlind().resultats },
  "tel-mj-saisie": { type: "tel", titre: "Téléphone : mini-jeu, saisie", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.saisie },
  "tel-mj-essai": { type: "tel", titre: "Téléphone : mini-jeu, entraînement", etat: () => enEntrainement(etatMiniJeu("jeu")), prive: act({ type: "mini_jeu" }), vue: () => ({ ...vuesCompteJuste().telephone.saisie, essai: true }) },
  "tel-mj-essai-vote": { type: "tel", titre: "Téléphone : mini-jeu, entraînement, j’ai voté pour passer", etat: () => enEntrainement(etatMiniJeu("jeu"), ["j1", "j3"]), prive: act({ type: "mini_jeu" }), vue: () => ({ ...vuesCompteJuste().telephone.saisie, essai: true }) },
  "tel-film": { type: "tel", titre: "Téléphone : film en cours", etat: () => enPresentation(etatMiniJeu("intro"), "ca-va-sauter"), prive: act({ type: "mini_jeu" }) },
  "tel-film-vote": { type: "tel", titre: "Téléphone : film en cours, j’ai voté pour passer", etat: () => enPresentation(etatBase("tour_joueur"), "objets", ["j1", "j3"]), prive: () => privePour() },
  "tel-mj-envoye": { type: "tel", titre: "Téléphone : mini-jeu, envoyé", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.envoye },
  "tel-mj-resultats": { type: "tel", titre: "Téléphone : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.resultats },
  "tel-meme-ecriture": { type: "tel", titre: "Téléphone : Mème pas peur, écriture", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.ecriture },
  "tel-meme-envoye": { type: "tel", titre: "Téléphone : Mème pas peur, envoyé", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.envoye },
  "tel-meme-vote": { type: "tel", titre: "Téléphone : Mème pas peur, vote", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.vote },
  "tel-meme-verdict": { type: "tel", titre: "Téléphone : Mème pas peur, verdict", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.verdict },
  "tel-meme-essai": { type: "tel", titre: "Téléphone : Mème pas peur, entraînement, écriture", etat: () => enEntrainement(etatMemePasPeur("jeu")), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.essai },
  "tel-meme-lecture": { type: "tel", titre: "Téléphone : Mème pas peur, son mème passe à la télé", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.lecture },
  "tel-meme-vote-mien": { type: "tel", titre: "Téléphone : Mème pas peur, vote pour son propre mème", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.vote_mien },
  "tel-meme-coeur": { type: "tel", titre: "Téléphone : Mème pas peur, coup de cœur, la galerie", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.coeur },
  "tel-meme-coeur-donne": { type: "tel", titre: "Téléphone : Mème pas peur, coup de cœur donné", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.coeur_donne },
  "tel-meme-resultats": { type: "tel", titre: "Téléphone : Mème pas peur, résultats", etat: () => etatMemePasPeur("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.resultats },
  "tel-meme-auteurs": { type: "tel", titre: "Téléphone : Mème pas peur, les auteurs", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.auteurs },
  "tel-sauter-depart": { type: "tel", titre: "Téléphone : Ça va sauter, la partie s’annonce", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().depart },
  "tel-sauter-attente": { type: "tel", titre: "Téléphone : Ça va sauter, la bombe est chez un autre", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().attente },
  "tel-sauter-juste": { type: "tel", titre: "Téléphone : Ça va sauter, juste après", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().juste },
  "tel-sauter-clavier": { type: "tel", titre: "Téléphone : Ça va sauter, à moi, calme", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().clavier },
  "tel-sauter-alerte": { type: "tel", titre: "Téléphone : Ça va sauter, à moi, alerte", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().alerte },
  "tel-sauter-panique": { type: "tel", titre: "Téléphone : Ça va sauter, à moi, panique", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().panique },
  "tel-sauter-refus": { type: "tel", titre: "Téléphone : Ça va sauter, mot refusé (tape TABLO)", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().refus },
  "tel-sauter-boum": { type: "tel", titre: "Téléphone : Ça va sauter, explosion chez un autre", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().boum },
  "tel-sauter-elimine": { type: "tel", titre: "Téléphone : Ça va sauter, sauté, je souffle", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().elimine },
  "tel-sauter-essai": { type: "tel", titre: "Téléphone : Ça va sauter, l’essai", etat: () => enEntrainement(etatCaVaSauter(10)), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().essai },
  "tel-sauter-resultats": { type: "tel", titre: "Téléphone : Ça va sauter, résultats", etat: () => etatCaVaSauter(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().resultats },
  "tel-trait-choix": { type: "tel", titre: "Téléphone : Trait pour trait, choisir son mot", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().choix },
  "tel-trait-essai": { type: "tel", titre: "Téléphone : Trait pour trait, l’essai, choisir son mot", etat: () => enEntrainement(etatTrait(3)), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().essai },
  "tel-trait-passe": { type: "tel", titre: "Téléphone : Trait pour trait, un autre passe son tour", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().passe },
  "tel-trait-attente": { type: "tel", titre: "Téléphone : Trait pour trait, un autre choisit", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().attente },
  "tel-trait-feuille": { type: "tel", titre: "Téléphone : Trait pour trait, la feuille blanche", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().feuille },
  "tel-trait-reprise": { type: "tel", titre: "Téléphone : Trait pour trait, le dessin revenu après une coupure", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().reprise },
  "tel-trait-clavier": { type: "tel", titre: "Téléphone : Trait pour trait, deviner, le clavier", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().clavier },
  "tel-trait-long": { type: "tel", titre: "Téléphone : Trait pour trait, deviner, mot en trois morceaux", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().long },
  "tel-trait-faux": { type: "tel", titre: "Téléphone : Trait pour trait, réponse fausse", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().faux },
  "tel-trait-presque": { type: "tel", titre: "Téléphone : Trait pour trait, presque", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().presque },
  "tel-trait-trouve": { type: "tel", titre: "Téléphone : Trait pour trait, trouvé", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().trouve },
  "tel-trait-revelation": { type: "tel", titre: "Téléphone : Trait pour trait, la révélation", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().revelation },
  "tel-trait-resultats": { type: "tel", titre: "Téléphone : Trait pour trait, résultats", etat: () => etatTrait(10), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().resultats },
  "tel-regarde": { type: "tel", titre: "Téléphone : regarde la télé", etat: () => etatBase("transition_mini_jeu", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-fin": { type: "tel", titre: "Téléphone : fin de partie", etat: () => etatFin("podium"), prive: () => privePour() },
  "tel-fin-fermee": { type: "tel", titre: "Téléphone : fin, salle fermée depuis", etat: () => etatFin("podium"), prive: () => privePour(), statut: "introuvable" },
  "tel-fin-joueur": { type: "tel", titre: "Téléphone : fin, joueur", etat: () => etatFin("podium"), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-fin-souvenirs": { type: "tel", titre: "Téléphone : fin, avec l’album de la partie", etat: () => ({ ...etatFin("podium"), souvenirs: ALBUM }), prive: () => privePour() },
  "tel-reconnexion": { type: "tel", titre: "Téléphone : reconnexion", etat: () => etatTour("route", "j3"), prive: act({ type: "attente" }), statut: "reconnexion" },
  "tel-station-riche": { type: "tel", titre: "Téléphone : la boutique, tout est à portée", etat: () => etatTour("station", "j1"), prive: () => privePour({ inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(124) } }) },
  "tel-station-rien": { type: "tel", titre: "Téléphone : la boutique, rien à portée", etat: () => etatTour("station", "j5"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(7) } }) },
  "tel-station-pauvre": { type: "tel", titre: "Téléphone : la boutique, peu de pièces et remise", etat: () => etatTour("station", "j3"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(12, 4) } }) },
  "tel-mon-tour-nu": { type: "tel", titre: "Téléphone : à toi de jouer, aucun objet", etat: () => etatTour("choix", "j1"), prive: () => privePour({ inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: false } }) },
  "tel-mon-tour-large": { type: "tel", titre: "Téléphone : à toi de jouer, trois objets, noms longs", etat: () => enLarge(etatTour("choix", "j1", { notion: { notion: "objets", texte: "Joue un objet avant de lancer le dé : tu peux en utiliser deux par tour.", premiere: true } })), prive: () => privePour({ inventaire: ["de_choisi", "echangeur", "peau_de_banane"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["de_choisi", "echangeur", "peau_de_banane"], deJaLance: false } }) },
  "tel-au-tour-large": { type: "tel", titre: "Téléphone : au tour d’un autre, dix joueurs, noms longs", etat: () => enLarge(etatTour("deplacement", "j4")), prive: () => privePour({ joueurId: "j7", estCapitaine: false, inventaire: ["de_choisi", "echangeur", "peau_de_banane"], actionAttendue: { type: "attente" } }) },
  "tel-cible-banane": { type: "tel", titre: "Téléphone : choisir une cible, Peau de banane", etat: () => etatTour("choix", "j1"), prive: act({ type: "cible", objet: "peau_de_banane", ciblesPossibles: ["j2", "j3", "j5", "j6"] }) },
  "tel-cible-large": { type: "tel", titre: "Téléphone : choisir une cible, neuf joueurs", etat: () => enLarge(etatTour("choix", "j1")), prive: act({ type: "cible", objet: "echangeur", ciblesPossibles: ["j2", "j3", "j4", "j5", "j6", "j7", "j8", "j9", "j10"] }) },
  "tel-attente-dix": { type: "tel", titre: "Téléphone : à bord, dix joueurs (Capitaine)", etat: () => { const e = enLarge(etatLobby()); return { ...e, joueurs: e.joueurs.map((j) => ({ ...j, pieces: 0, blinks: 0, position: null })), ordre: [] }; }, prive: () => privePour() },
  "tel-attente-dix-joueur": { type: "tel", titre: "Téléphone : à bord, dix joueurs, noms de douze lettres", etat: () => enLarge(etatLobby()), prive: () => privePour({ estCapitaine: false, joueurId: "j3" }) },
  "tel-evenement-choix": { type: "tel", titre: "Téléphone : événement, choix secret", etat: () => etatBase("annonce_tour", { phaseFinA: Date.now() + 13000 }), prive: act({ type: "evenement", evenement: "citrouille_geante", titre: "La citrouille géante", consigne: "Personne ne voit ton choix avant la fin.", options: [{ id: "partager", libelle: "Partager", detail: "4 pièces, à coup sûr" }, { id: "tout_prendre", libelle: "Tout prendre", detail: "15 pièces si personne d’autre n’ose, sinon rien" }] }) },
  "tel-evenement-vote": { type: "tel", titre: "Téléphone : événement, vote à trois réponses", etat: () => etatBase("annonce_tour", { phaseFinA: Date.now() + 13000 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "evenement", evenement: "vote_blink", titre: "Le Blink déménage", consigne: "Le quartier le plus choisi gagne.", options: [{ id: "potager", libelle: "Le Potager" }, { id: "port", libelle: "Le Port" }, { id: "observatoire", libelle: "L’Observatoire" }] } }) },
  "tel-evenement-repondu": { type: "tel", titre: "Téléphone : événement, réponse envoyée", etat: () => etatBase("annonce_tour", { phaseFinA: Date.now() + 9000, evenement: { id: "citrouille_geante", nom: "La citrouille géante", texte: "", rappel: "partager ou tout prendre", etape: "choix", tourFin: 7, repondu: ["j1", "j4", "j6"], attendus: 6 } }), prive: act({ type: "attente" }) },
  "tel-evenement-rappel": { type: "tel", titre: "Téléphone : événement en cours, au tour d’un autre", etat: () => etatTour("deplacement", "j3", { evenement: { id: "floraison", nom: "Floraison", texte: "Le Port fleurit : ses cases bleues donnent 4 pièces de plus.", rappel: "+4 pièces au Port", etape: "actif", tourFin: 7, quartier: "port" } }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }) },
  "tel-annonce-tour": { type: "tel", titre: "Téléphone : un nouveau tour commence", etat: () => etatBase("annonce_tour", { phaseFinA: null, ordre: ["j2", "j1", "j3", "j5", "j4", "j6"] }), prive: () => privePour({ actionAttendue: { type: "attente" } }) },
  "tel-recompenses": { type: "tel", titre: "Téléphone : récompenses", etat: () => etatBase("recompenses", { phaseFinA: null }), prive: () => privePour({ actionAttendue: { type: "attente" } }) },
  "tel-bonus-fin": { type: "tel", titre: "Téléphone : Blinks filants", etat: () => etatFin("bonus_fin", 5000), prive: () => privePour({ actionAttendue: { type: "attente" } }) },
  "tel-erreur": { type: "tel", titre: "Téléphone : message d’erreur du serveur", etat: () => etatTour("choix", "j1"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }), erreur: "Tu as déjà utilisé 2 objets ce tour-ci." },
  "tel-connexion": { type: "tel", titre: "Téléphone : première connexion", etat: () => etatLobby(), prive: () => privePour(), statut: "connexion", sansEtat: true },
  "tel-retire": { type: "tel", titre: "Téléphone : retiré par le Capitaine", etat: () => etatLobby(), prive: () => privePour(), statut: "retire" },
  "tel-parti": { type: "tel", titre: "Téléphone : partie quittée", etat: () => etatTour("choix", "j3"), prive: () => privePour(), statut: "parti" },
  "tel-ailleurs": { type: "tel", titre: "Téléphone : ouvert dans un autre onglet", etat: () => etatLobby(), prive: () => privePour(), statut: "ailleurs" },
  "tel-reconnexion-action": { type: "tel", titre: "Téléphone : réseau coupé pendant mon tour", etat: () => etatTour("choix", "j1"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double"], deJaLance: false }), statut: "reconnexion" },
  "tel-introuvable": { type: "tel", titre: "Téléphone : partie introuvable", etat: () => etatLobby(), prive: () => privePour(), statut: "introuvable" },
};

// « La roulette à tartes » : un aperçu par vue d’exemple, à son nombre de joueurs.
for (const [surface, vues] of Object.entries(vuesRoulette()) as ["tele" | "telephone", Record<string, { etape: string; joueurs?: unknown[] }>][]) {
  for (const [nom, { etape, joueurs: js }] of Object.entries(vues)) {
    const commun = {
      titre: `${surface === "tele" ? "Télé" : "Téléphone"} : La roulette à tartes, ${nom.replaceAll("-", " ")}`,
      etat: () => {
        const e = etatRoulette(etape === "intro" || etape === "resultats" ? etape : "jeu", js?.length);
        return nom.endsWith("-essai") ? enEntrainement(e) : e;
      },
      vue: () => (vuesRoulette() as Record<string, Record<string, unknown>>)[surface]![nom],
    };
    SCENARIOS[`${surface === "tele" ? "tele" : "tel"}-roulette-${nom}`] = surface === "tele" ? { type: "tele", ...commun } : { type: "tel", ...commun, prive: act({ type: "mini_jeu" }) };
  }
}

// « Tout pour ma pomme » : de vraies vues, une page par écran.
for (const [surface, vues] of Object.entries(vuesPomme()) as ["tele" | "telephone", Record<string, { etape: string; joueurs?: unknown[]; classement?: unknown[]; moi?: { joueurId: string } }>][]) {
  for (const [nom, v] of Object.entries(vues)) {
    const commun = {
      titre: `${surface === "tele" ? "Télé" : "Téléphone"} : Tout pour ma pomme, ${nom.replaceAll("-", " ")}`,
      etat: () => {
        const e = etatPomme(v.etape === "intro" || v.etape === "resultats" ? v.etape : "jeu", (v.joueurs ?? v.classement)?.length);
        return nom.startsWith("essai-") ? enEntrainement(e) : e;
      },
      vue: () => vuesPomme()[surface][nom],
    };
    SCENARIOS[`${surface === "tele" ? "tele" : "tel"}-pomme-${nom}`] = surface === "tele" ? { type: "tele", ...commun } : { type: "tel", ...commun, prive: () => privePour({ joueurId: v.moi?.joueurId ?? "j1", estCapitaine: false, actionAttendue: { type: "mini_jeu" } }) };
  }
}

Object.assign(SCENARIOS, scenariosQuiz, scenariosBlind, scenariosCompte, scenariosPassager, scenariosBalade);

// Les plateaux du lobby. Les autres scénarios de partie se jouent sur l’ancien parcours de 78 cases, qui les a toutes.
Object.assign(SCENARIOS, SCENARIOS_PLATEAUX);
