// Scénarios de la page /apercu : un état d’exemple par écran (sans serveur).

import { ASTRES, COULEURS, PLATEAU_POTAGER_SATURNE, tournesolAuTour, type ActionAttendue, type ActionJoueur, type AttractionPublique, type Couleur, type EtatPrive, type EtatPublic, type Evenement, type IdObjet, type OffreStation } from "@blink/shared";
import { etatBase, joueurs, etatFin, etatLobby, etatMiniJeu, etatTour, evenementsRecompenses, privePour, vuesCompteJuste } from "./fixtures";
import { etatMemePasPeur, vuesMemePasPeur } from "./meme-pas-peur";
import { etatRoulette, vuesRoulette } from "./roulette-a-tartes";
import { etatPari, priveMise, privePari, priveResultat, repondrePari, SUITE_PARI } from "./paris";
import { etatPomme, vuesPomme } from "./tout-pour-ma-pomme";
import { etatCaVaSauter, vuesTelephoneSauter, vuesTeleSauter } from "./ca-va-sauter";
import { etatTrait, vuesTelephoneTrait, vuesTeleTrait } from "./trait-pour-trait";
import { etatDepart, etatJeu, etatObjetAChoisir, vueBalade, vueBlindTest } from "./un-ecran-a-la-fois";

export interface ScenarioTele {
  type: "tele";
  titre: string;
  etat: () => EtatPublic;
  evenements?: () => Evenement[];
  vue?: () => unknown;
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

/** La vraie offre d’une Station : neuf objets, prix de `reglages.json`. */
const PRIX_STATION: [IdObjet, number][] = [["de_double", 11], ["main_baladeuse", 13], ["echangeur", 22], ["bouclier", 11], ["de_choisi", 20], ["peau_de_banane", 11], ["ancre", 13], ["cle_navette", 11], ["demi_tour", 13]];
const offresStation = (bourse: number, remise = 0): OffreStation[] =>
  PRIX_STATION.map(([objet, base]) => {
    const prix = Math.max(1, base - Math.min(remise, Math.floor(base * 0.3)));
    const epuise = objet === "bouclier";
    return { objet, prix, ...(prix < base ? { prixInitial: base } : {}), achetable: !epuise && prix <= bourse, ...(epuise ? { raison: "Épuisé" } : prix > bourse ? { raison: "Pas assez de pièces" } : {}) };
  });

/** Un achat à la Station : comme sur le serveur, la bourse et l’inventaire ne bougent pas avant la fermeture. */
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
    tournesol: { cote: tournesolAuTour(e.tour), prix: 5 }, citerne: 17, peage: 5, pousses: [{ caseId: "P08", joueurId: "j3" }, { caseId: "P27", joueurId: "j1" }, { caseId: "EB1", joueurId: "j2" }],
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
  const attraction: AttractionPublique = { ...a, joueurId, finA: Date.now() + (a.id === "cueillette" ? 17000 : 11000) };
  return { etat: () => etatTour("attraction", joueurId, { attraction, phaseFinA: attraction.finA, pasRestants: 2, ...surcharge }), prive: () => privePour({ joueurId, estCapitaine: joueurId === "j1", actionAttendue: { type: "attraction", attraction } }) };
};
const SERRE = { id: "serre", nom: "La Serre", consigne: "Achète une Graine à planter", options: [{ id: "graine", libelle: "Acheter une Graine", prix: 5, disponible: true }] } as const satisfies Omit<AttractionPublique, "joueurId" | "finA">;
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
  return a.option !== "cueillir" || n >= 5 ? { ...p, actionAttendue: { type: "attente" } } : { ...p, actionAttendue: { type: "attraction", attraction: { ...x.attraction, ...verger(n), finA: Date.now() + 14000 } } };
};
const duel = (attaquantId: string, defenseurId: string, valeurs: Record<string, number> = {}): EtatPublic => etatTour("duel", attaquantId, { duel: { attaquantId, defenseurId, mise: 5, valeurs, finA: Date.now() + 7000 }, phaseFinA: Date.now() + 7000 });
const crepuscule = (e: EtatPublic): EtatPublic => { const p = surPotager({ ...e, tour: 10 }); return { ...p, plateau: { ...p.plateau, crepuscule: true, peage: 10 } }; };

/** Le cas le plus large : huit joueurs, noms de douze lettres, pièces à trois chiffres. */
const joueursLarges = () =>
  ["Maximilienne", "Bartholomé W", "Anne-Sophie!", "Wilhelmina M", "Christopher", "Konstantinos", "Mohammed-Ali", "Bot Orion"].map((pseudo, i) => ({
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
const enLarge = (e: EtatPublic): EtatPublic => ({ ...e, joueurs: joueursLarges(), classement: joueursLarges().map((j) => j.id), ordre: ["j2", "j1", "j3", "j5", "j4", "j6", "j7", "j8"] });
/** Podium sans plateau 3D, avec une égalité : les cinq derniers tiennent sous les marches. */
const podiumLarge = (): EtatPublic => {
  const etat = enLarge(etatFin("podium"));
  return { ...etat, fin: { ...etat.fin!, tirage: true, classement: etat.joueurs.map((j) => ({ joueurId: j.id, rang: j.rang, blinks: j.blinks, pieces: j.pieces })) } };
};

export const SCENARIOS: Record<string, ScenarioTele | ScenarioTel> = {
  "tele-lobby": { type: "tele", titre: "Télé : lobby", etat: () => etatLobby() },
  "tele-ordre": { type: "tele", titre: "Télé : ordre de passage, révélation (plateau Godot)", etat: () => etatBase("ordre_passage", { phaseFinA: null, joueurs: joueurs().map((j) => ({ ...j, aAgi: true })) }) },
  "tele-ordre-attente": { type: "tele", titre: "Télé : Qui commence ?", etat: () => etatBase("ordre_passage", { phaseFinA: Date.now() + 14000 }) },
  "tele-intro-regles": { type: "tele", titre: "Télé : introduction, règles", etat: () => etatBase("introduction", { introduction: { etape: "regles", prets: [] }, phaseFinA: Date.now() + 14000 }) },
  "tele-intro-prets": { type: "tele", titre: "Télé : introduction, Tous prêts ?", etat: () => etatBase("introduction", { introduction: { etape: "prets", prets: ["j1", "j3"] }, phaseFinA: Date.now() + 22000 }) },
  "tele-intro-visite": { type: "tele", titre: "Télé : introduction, visite (plateau Godot seul)", etat: () => etatBase("introduction", { introduction: { etape: "visite", prets: [] }, phaseFinA: Date.now() + 27000 }) },
  "tele-pause": { type: "tele", titre: "Télé : partie en pause, corrections annoncées", etat: () => etatTour("choix", "j3", { pause: { message: null }, annoncesSecours: ["Correction\u00a0: Lou récupère 10 pièces.", "Correction\u00a0: le Blink change de case."] }) },
  "tele-pause-capitaine": { type: "tele", titre: "Télé : pause du Capitaine", etat: () => etatTour("choix", "j3", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }) },
  "tele-annonce": { type: "tele", titre: "Télé : correction annoncée en pleine partie", etat: () => ({ ...etatMiniJeu("jeu"), annoncesSecours: ["Correction\u00a0: Lou récupère 10 pièces, 1 Blink et 1 objet et change de case."] }), vue: () => vuesCompteJuste().tele.jeu },
  "tele-tour": { type: "tele", titre: "Télé : tour d’un joueur (plateau Godot)", etat: () => etatTour("choix", "j3") },
  "tele-station": {
    type: "tele",
    titre: "Télé : la Station",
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
  "tele-clin": { type: "tele", titre: "Télé : Clin d’œil n° 2", etat: () => etatBase("transition_mini_jeu", { miniJeu: { id: "compte-juste", nom: "Compte juste", regle: "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points.", numero: 2, sousPhase: "intro" } }) },
  "tele-mj-intro": { type: "tele", titre: "Télé : mini-jeu, intro", etat: () => etatMiniJeu("intro"), vue: () => vuesCompteJuste().tele.intro },
  "tele-mj-depart": { type: "tele", titre: "Télé : mini-jeu, décompte, ça commence à la télé", etat: () => etatDepart(20_000), vue: () => vuesCompteJuste().tele.intro },
  "tele-meme-depart": { type: "tele", titre: "Télé : Mème pas peur, décompte, ça commence sur le téléphone", etat: () => ({ ...etatMemePasPeur("intro"), phaseFinA: Date.now() + 20_000 }), vue: () => ({ etape: "intro", regle: "", exemple: vuesMemePasPeur().tele.ecriture.modele }) },
  "tele-mj-jeu": { type: "tele", titre: "Télé : mini-jeu, jeu", etat: () => etatMiniJeu("jeu"), vue: () => vuesCompteJuste().tele.jeu },
  "tele-mj-resultats": { type: "tele", titre: "Télé : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), vue: () => vuesCompteJuste().tele.resultats },
  "tele-meme-ecriture": { type: "tele", titre: "Télé : Mème pas peur, écriture", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.ecriture },
  "tele-meme-vote": { type: "tele", titre: "Télé : Mème pas peur, vote", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.vote },
  "tele-meme-verdict": { type: "tele", titre: "Télé : Mème pas peur, verdict", etat: () => etatMemePasPeur("jeu"), vue: () => vuesMemePasPeur().tele.verdict },
  "tele-meme-resultats": { type: "tele", titre: "Télé : Mème pas peur, résultats", etat: () => etatMemePasPeur("resultats"), vue: () => vuesMemePasPeur().tele.resultats },
  "tele-sauter-intro": { type: "tele", titre: "Télé : Ça va sauter, introduction", etat: () => etatCaVaSauter(8, "intro"), vue: () => vuesTeleSauter().intro },
  "tele-sauter-depart": { type: "tele", titre: "Télé : Ça va sauter, la manche s’annonce", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().depart },
  "tele-sauter-trois": { type: "tele", titre: "Télé : Ça va sauter, cercle à 3", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().trois },
  "tele-sauter-double": { type: "tele", titre: "Télé : Ça va sauter, la dernière manche compte double", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().double },
  "tele-sauter-huit": { type: "tele", titre: "Télé : Ça va sauter, cercle à 8, mot de 25 lettres", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().huit },
  "tele-sauter-refus": { type: "tele", titre: "Télé : Ça va sauter, mot refusé", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().refus },
  "tele-sauter-boum": { type: "tele", titre: "Télé : Ça va sauter, explosion", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().boum },
  "tele-sauter-vie": { type: "tele", titre: "Télé : Ça va sauter, vie regagnée", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().vie },
  "tele-sauter-manche": { type: "tele", titre: "Télé : Ça va sauter, fin de manche", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().manche },
  "tele-sauter-temps": { type: "tele", titre: "Télé : Ça va sauter, dernière manche finie au temps", etat: () => etatCaVaSauter(3), vue: () => vuesTeleSauter().temps },
  "tele-sauter-resultats": { type: "tele", titre: "Télé : Ça va sauter, résultats", etat: () => etatCaVaSauter(8, "resultats"), vue: () => vuesTeleSauter().resultats },
  "tele-sauter-calme": { type: "tele", titre: "Télé : Ça va sauter, mèche longue", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().calme },
  "tele-sauter-inquiet": { type: "tele", titre: "Télé : Ça va sauter, moitié de mèche", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().inquiet },
  "tele-sauter-panique": { type: "tele", titre: "Télé : Ça va sauter, mèche presque brûlée", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().panique },
  "tele-sauter-dedans": { type: "tele", titre: "Télé : Ça va sauter, flamme dans la bombe", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().dedans },
  "tele-sauter-froid": { type: "tele", titre: "Télé : Ça va sauter, sauvé in extremis", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().froid },
  "tele-sauter-duel": { type: "tele", titre: "Télé : Ça va sauter, duel", etat: () => etatCaVaSauter(8), vue: () => vuesTeleSauter().duel },
  "tele-trait-intro": { type: "tele", titre: "Télé : Trait pour trait, introduction", etat: () => etatTrait(8, "intro"), vue: () => vuesTeleTrait().intro },
  "tele-trait-choix": { type: "tele", titre: "Télé : Trait pour trait, le choix du mot", etat: () => etatTrait(8), vue: () => vuesTeleTrait().choix },
  "tele-trait-blanche": { type: "tele", titre: "Télé : Trait pour trait, feuille blanche, à 3", etat: () => etatTrait(3), vue: () => vuesTeleTrait().blanche },
  "tele-trait-trois": { type: "tele", titre: "Télé : Trait pour trait, le dessin, à 3", etat: () => etatTrait(3), vue: () => vuesTeleTrait().trois },
  "tele-trait-huit": { type: "tele", titre: "Télé : Trait pour trait, le dessin, à 8, mot en trois morceaux", etat: () => etatTrait(8), vue: () => vuesTeleTrait().huit },
  "tele-trait-revelation": { type: "tele", titre: "Télé : Trait pour trait, la révélation", etat: () => etatTrait(8), vue: () => vuesTeleTrait().revelation },
  "tele-trait-personne": { type: "tele", titre: "Télé : Trait pour trait, personne n’a trouvé", etat: () => etatTrait(3), vue: () => vuesTeleTrait().personne },
  "tele-trait-resultats": { type: "tele", titre: "Télé : Trait pour trait, résultats", etat: () => etatTrait(8, "resultats"), vue: () => vuesTeleTrait().resultats },
  "tele-recompenses": { type: "tele", titre: "Télé : récompenses", etat: () => etatBase("recompenses", { phaseFinA: null }), evenements: evenementsRecompenses },
  "tele-recompenses-choix": { type: "tele", titre: "Télé : récompenses, le gagnant choisit son objet", etat: etatObjetAChoisir, evenements: () => evenementsRecompenses().filter((e) => e.type !== "objet_gagne") },
  "tele-filants": { type: "tele", titre: "Télé : Blinks filants, introduction", etat: () => etatFin("bonus_fin", 500) },
  "tele-filants-regle": { type: "tele", titre: "Télé : Blinks filants, règle de la catégorie", etat: () => etatFin("bonus_fin", 5000) },
  "tele-filants-podium": { type: "tele", titre: "Télé : Blinks filants, podium des trois premiers", etat: () => etatFin("bonus_fin", 13_000) },
  "tele-filants-gagnant": { type: "tele", titre: "Télé : Blinks filants, gagnant", etat: () => etatFin("bonus_fin", 16_000) },
  "tele-podium": { type: "tele", titre: "Télé : podium", etat: () => etatFin("podium") },
  "tele-podium-huit": { type: "tele", titre: "Télé : podium à huit, noms de douze lettres", etat: podiumLarge },
  "tele-podium-fermee": { type: "tele", titre: "Télé : podium, salle fermée depuis", etat: () => etatFin("podium"), statut: "introuvable" },

  "tel-profil": { type: "tel", titre: "Téléphone : profil", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }) },
  "tel-profil-navigateur": { type: "tel", titre: "Téléphone : profil, navigateur intégré", etat: () => etatLobby(), prive: () => privePour({ actionAttendue: { type: "profil" }, estCapitaine: false, joueurId: "j9" }), bandeau: true },
  "tel-pause": { type: "tel", titre: "Téléphone : partie en pause", etat: () => etatTour("choix", "j1", { pause: { message: "On remet le Blink à sa place." } }), prive: act({ type: "mon_tour", objetsUtilisables: [], deJaLance: false }) },
  "tel-pause-capitaine": { type: "tel", titre: "Téléphone : le Capitaine a mis en pause", etat: () => etatTour("choix", "j1", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }), prive: () => privePour() },
  "tel-pause-joueur": { type: "tel", titre: "Téléphone : pause du Capitaine, vue d’un autre joueur", etat: () => etatTour("choix", "j1", { pause: { message: null, par: "capitaine" }, capitaineId: "j1" }), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-confie": { type: "tel", titre: "Téléphone : un bot joue à ta place", etat: () => etatTour("choix", "j3"), prive: () => privePour({ confie: true, actionAttendue: { type: "attente" } }) },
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
        blinksFilants: ["As des mini-jeux", "Grand voyage", "Sans-faute", "Cible fidèle", "Touche-à-tout", "Panier percé", "Pickpocket", "Casse-cou", "Tirelire", "Métronome", "Belle collection", "Chasse au Blink"].map((libelle, k) => ({ id: `c${k}`, libelle, rang: [1, 3, 0, 2, 5, 0, 4, 1, 2, 6, 0, 3][k] ?? 0, sur: 6 })),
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
  "tel-mon-tour": { type: "tel", titre: "Téléphone : à toi de jouer", etat: () => etatTour("choix", "j1"), prive: act({ type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false }) },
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
  "tel-carte-depart": { type: "tel", titre: "Téléphone : la carte au départ, huit joueurs sur la même case", etat: () => { const e = surPotager(enLarge(etatTour("choix", "j2"))); return { ...e, joueurs: e.joueurs.map((j) => ({ ...j, position: PLATEAU_POTAGER_SATURNE.cases[0]!.id })) }; }, prive: () => privePour({ joueurId: "j1", inventaire: [], actionAttendue: { type: "attente" } }) },
  "tel-carte-depart-moi": { type: "tel", titre: "Téléphone : à toi de jouer, trois joueurs au départ", etat: () => { const e = surPotager(etatTour("choix", "j3")); return { ...e, joueurs: e.joueurs.slice(0, 3).map((j) => ({ ...j, position: PLATEAU_POTAGER_SATURNE.cases[0]!.id })) }; }, prive: () => privePour({ joueurId: "j3", estCapitaine: false, inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: false } }) },
  "tel-carte-suivi": { type: "tel", titre: "Téléphone : la carte attend la télé, puis le pion avance", etat: () => surPotager(etatTour("de", "j3")), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "attente" } }), suite: [[1000, (e) => ({ ...placer(e, "j3", "P30"), etape: "deplacement", pasRestants: 6 })], [4000, (e) => ({ ...e, etape: "case", pasRestants: null })]] },
  "tel-au-tour-de-choix": { type: "tel", titre: "Téléphone : au tour d’un autre (il choisit)", etat: () => etatTour("choix", "j3"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "attente" } }) },
  "tel-pari": { type: "tel", titre: "Téléphone : parier sur le dé de Léa, 13 pièces, série de 2", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari },
  "tel-pari-tout": { type: "tel", titre: "Téléphone : pari, tout miser", etat: () => etatPari(13), prive: () => privePari(), repondre: repondrePari, toucher: ["Tout miser"] },
  "tel-pari-zero": { type: "tel", titre: "Téléphone : pari sans aucune pièce, la mise est offerte", etat: () => etatPari(0), prive: () => privePari({ serie: 0 }), repondre: repondrePari },
  "tel-pari-peu": { type: "tel", titre: "Téléphone : pari avec 3 pièces, nom de douze lettres", etat: () => etatPari(3, { pseudo: "Wilhelmina-W" }), prive: () => privePari({ serie: 1 }), repondre: repondrePari },
  "tel-pari-riche": { type: "tel", titre: "Téléphone : pari avec 248 pièces, nom de douze lettres", etat: () => etatPari(248, { pseudo: "Maximilienne" }), prive: () => privePari({ serie: 4 }), repondre: repondrePari, toucher: ["Tout miser"] },
  "tel-pari-mise": { type: "tel", titre: "Téléphone : pari envoyé, regarde la télé", etat: () => etatPari(13), prive: priveMise, repondre: repondrePari },
  "tel-pari-passe": { type: "tel", titre: "Téléphone : j’ai passé, on peut encore parier", etat: () => { const e = surPotager(etatPari(13, { pseudo: "Wilhelmina-W" })); return { ...e, evenement: { id: "grand_depart", nom: "Grand départ", texte: "Les trois navettes sont ouvertes.", rappel: "trois navettes ouvertes", etape: "actif", tourFin: 10 } }; }, prive: () => privePari({ passe: true }), repondre: repondrePari },
  "tel-pari-refus": { type: "tel", titre: "Téléphone : pari refusé par le serveur, l’écran redevient utilisable", etat: () => etatPari(13), prive: () => privePari(), refuser: "Tu n’as pas assez de pièces." },
  "tel-pari-gagne": { type: "tel", titre: "Téléphone : pari gagné, avec le bonus de série (3 s, puis l’attente)", etat: () => etatPari(21, { etape: "deplacement" }), prive: () => priveResultat(3, { gagne: true, delta: 8, bonus: 3 }) },
  "tel-pari-perdu": { type: "tel", titre: "Téléphone : pari perdu", etat: () => etatPari(8, { etape: "deplacement" }), prive: () => priveResultat(0, { gagne: false, delta: -5, bonus: 0 }) },
  "tel-pari-rendu": { type: "tel", titre: "Téléphone : Dé choisi, mise rendue", etat: () => etatPari(13, { etape: "deplacement" }), prive: () => priveResultat(2, { rendu: true, gagne: false, delta: 0, bonus: 0 }) },
  "tel-pari-suite": { type: "tel", titre: "Téléphone : les paris s’ouvrent (1,5 s), le dé part (9 s), les pièces changent (11 s), le résultat arrive (12 s)", etat: () => surPotager(etatPari(13)), prive: () => ({ ...privePari(), pari: undefined }), repondre: repondrePari, suitePrive: SUITE_PARI, suite: [[11_000, (e) => ({ ...e, joueurs: e.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces: 21 } : j)) })]] },
  "tel-tour-suivant": { type: "tel", titre: "Téléphone : tu joues juste après", etat: () => etatTour("case", "j2"), prive: () => privePour({ joueurId: "j1", actionAttendue: { type: "attente" } }) },
  "tel-cible": { type: "tel", titre: "Téléphone : choisir une cible", etat: () => etatTour("choix", "j1"), prive: act({ type: "cible", objet: "main_baladeuse", ciblesPossibles: ["j2", "j3", "j4", "j5"] }) },
  "tel-route": { type: "tel", titre: "Téléphone : route, deux trajets certains", etat: () => surPotager(etatTour("route", "j1"), "P05"), prive: act({ type: "route", choix: [choix("P03", 6, "Route principale · vers le Potager · 6 cases · passe par le Blink"), choix("B1a", 6, "Vers la Serre · vers le Potager · 6 cases · passe par la Serre")], parDefaut: "P03" }) },
  "tel-route-pauvre": { type: "tel", titre: "Téléphone : route, une navette, Blink trop cher", etat: () => placer(surPotager(etatTour("route", "j2"), "P35"), "j2", "P13"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P14", 4, "Route principale · vers le Port · 4 cases"), choix("P34", 4, "Navette vers le Verger · vers le Verger · 4 cases · passe par le Blink")], parDefaut: "P14" } }) },
  "tel-route-suite": { type: "tel", titre: "Téléphone : route, un autre choix attend plus loin", etat: () => placer(surPotager(etatTour("route", "j3"), "P19", [3, 1]), "j3", "P22"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P23", 6, "Route principale · vers le Port · 6 cases"), choix("B3a", 6, "Vers la Pie · vers le Port · 6 cases · passe par la Pie")], parDefaut: "P23" } }) },
  "tel-route-demi-tour": { type: "tel", titre: "Téléphone : route à reculons, après un Demi-tour", etat: () => placer(surPotager(etatTour("route", "j3"), "P19", [3, 1]), "j3", "P28"), prive: () => { const arriere = (de: string, pas: number): string[] => { const l = PLATEAU_POTAGER_SATURNE.liens.find((x) => x.vers === de && !x.sensUnique); return pas <= 1 || !l ? [de] : [de, ...arriere(l.de, pas - 1)]; }; const depart = PLATEAU_POTAGER_SATURNE.liens.filter((l) => l.vers === "P28" && !l.sensUnique).map((l) => l.de); return privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: depart.map((d) => ({ direction: d, libelle: "Route principale · vers le Port · 4 cases", chemin: arriere(d, 4) })), parDefaut: depart[0]! } }); } },
  "tel-route-trois": { type: "tel", titre: "Téléphone : route, trois choix (le plateau actuel n’en a jamais plus de deux)", etat: () => placer(surPotager(etatTour("route", "j3"), "P15"), "j3", "P12"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P13", 5, "Route principale · vers l’Observatoire · 5 cases · passe par le Blink"), choix("B2a", 5, "Vers la Lunette · vers l’Observatoire · 5 cases"), choix("P11", 1, "Navette vers le Verger · vers le Verger · 1 case")], parDefaut: "P13" } }) },
  "tel-route-tournesol": { type: "tel", titre: "Téléphone : la Clairière, tourner le Tournesol pour 5 pièces", etat: () => placer(placer(surPotager(etatTour("route", "j2", { pasRestants: 4 })), "j2", "C0"), "j5", "CO3"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [{ ...choix("CO1", 4, "Vers le Verger · vers le Verger · 4 cases"), aiguillage: "ouest" }, { ...choix("CE1", 4, "Tourner le Tournesol · vers l’Observatoire · 4 cases"), prix: 5, aiguillage: "est" }], parDefaut: "CO1" } }) },
  "tel-route-pousse": { type: "tel", titre: "Téléphone : route, une Pousse et un duel en chemin", etat: () => { const e = placer(placer(surPotager(etatTour("route", "j2"), "P19"), "j2", "P02"), "j3", "P06"); return { ...e, plateau: { ...e.plateau, pousses: [{ caseId: "P05", joueurId: "j3" }] } }; }, prive: () => privePour({ joueurId: "j2", estCapitaine: false, actionAttendue: { type: "route", choix: [choix("P03", 4, "Route principale · vers le Potager · 4 cases"), choix("B1a", 4, "Vers la Serre · vers le Potager · 4 cases")], parDefaut: "P03" } }) },
  "tel-serre": { type: "tel", titre: "Téléphone : la Serre", ...halte("j1", SERRE) },
  "tel-serre-pleine": { type: "tel", titre: "Téléphone : la Serre, trois objets déjà", ...halte("j1", { ...SERRE, options: [{ ...SERRE.options[0], disponible: false, raison: "Tes 3 places sont prises" }] }) },
  "tel-lunette": { type: "tel", titre: "Téléphone : la Lunette", ...halte("j2", LUNETTE) },
  "tel-pie": { type: "tel", titre: "Téléphone : la Pie, pièces ou Blink", ...halte("j1", pie("j1", 130, 124 + 30)) },
  "tel-pie-large": { type: "tel", titre: "Téléphone : la Pie, sept victimes, noms de douze lettres", ...halte("j1", pie("j1", 130, 154, joueursLarges())), etat: () => enLarge(halte("j1", pie("j1", 130, 154, joueursLarges())).etat()) },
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
  "tel-blink": { type: "tel", titre: "Téléphone : je passe sur le Blink, il est à moi", etat: () => etatTour("blink", "j1", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-blink-autre": { type: "tel", titre: "Téléphone : un autre joueur prend le Blink", etat: () => etatTour("blink", "j3", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-station": { type: "tel", titre: "Téléphone : la Station, 31 pièces", etat: () => etatTour("station", "j2"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["bouclier"], actionAttendue: { type: "station", achatsRestants: 2, offres: offresStation(31) } }), repondre: repondreStation(31) },
  "tel-objet-gratuit": { type: "tel", titre: "Téléphone : objet gratuit", etat: () => etatBase("recompenses"), prive: act({ type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"] }) },
  "tel-objet-gratuit-plein": { type: "tel", titre: "Téléphone : objet gratuit, inventaire plein", etat: () => etatBase("recompenses"), prive: () => privePour({ inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "objet_gratuit", propositions: ["ancre", "demi_tour", "peau_de_banane"], inventairePlein: true } }) },
  "tel-station-passage": { type: "tel", titre: "Téléphone : la Station en passant, 3 cases ensuite", etat: () => etatTour("station", "j2", { pasRestants: 3 }), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["bouclier"], actionAttendue: { type: "station", achatsRestants: 2, offres: offresStation(31) } }), repondre: repondreStation(31) },
  "tel-station-passage-rien": { type: "tel", titre: "Téléphone : la Station en passant, rien à portée, 1 case ensuite", etat: () => etatTour("station", "j5", { pasRestants: 1 }), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(7) } }) },
  "tel-station-pleine": { type: "tel", titre: "Téléphone : Station, inventaire plein", etat: () => etatTour("station", "j2"), prive: () => privePour({ joueurId: "j2", estCapitaine: false, inventaire: ["de_double", "bouclier", "echangeur"], actionAttendue: { type: "station", achatsRestants: 0, offres: offresStation(31).map((o) => (o.raison === "Épuisé" ? o : { ...o, achetable: false, raison: "Inventaire plein" })) } }) },
  "tel-attente-competition": { type: "tel", titre: "Téléphone : à bord, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }), prive: () => privePour() },
  "tele-lobby-competition": { type: "tele", titre: "Télé : lobby, Compétition", etat: () => etatLobby({ reglages: { dureeMinutes: 60, toursTotal: 12, modeTest: false, preset: "competition" } }) },
  "tel-mj-depart": { type: "tel", titre: "Téléphone : mini-jeu, décompte, ça commence à la télé", etat: () => etatDepart(4_500), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.intro },
  "tel-meme-depart": { type: "tel", titre: "Téléphone : Mème pas peur, décompte, ça commence ici", etat: () => ({ ...etatMemePasPeur("intro"), phaseFinA: Date.now() + 4_500 }), prive: act({ type: "mini_jeu" }) },
  "tel-balade-chargement": { type: "tel", titre: "Téléphone : Balade mystère, la vidéo se charge", etat: () => etatJeu("balade-mystere", "Balade mystère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(-20_000) },
  "tel-balade-regarde": { type: "tel", titre: "Téléphone : Balade mystère, la télé d’abord", etat: () => etatJeu("balade-mystere", "Balade mystère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(0) },
  "tel-balade-carte": { type: "tel", titre: "Téléphone : Balade mystère, la carte", etat: () => etatJeu("balade-mystere", "Balade mystère"), prive: act({ type: "mini_jeu" }), vue: () => vueBalade(10_000) },
  "tel-blind": { type: "tel", titre: "Téléphone : Blind test, saisie", etat: () => etatJeu("blind-test", "Blind test"), prive: act({ type: "mini_jeu" }), vue: () => vueBlindTest(false) },
  "tel-blind-indice": { type: "tel", titre: "Téléphone : Blind test, l’indice", etat: () => etatJeu("blind-test", "Blind test"), prive: act({ type: "mini_jeu" }), vue: () => vueBlindTest(true) },
  "tel-mj-saisie": { type: "tel", titre: "Téléphone : mini-jeu, saisie", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.saisie },
  "tel-mj-envoye": { type: "tel", titre: "Téléphone : mini-jeu, envoyé", etat: () => etatMiniJeu("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.envoye },
  "tel-mj-resultats": { type: "tel", titre: "Téléphone : mini-jeu, résultats", etat: () => etatMiniJeu("resultats"), prive: act({ type: "mini_jeu" }), vue: () => vuesCompteJuste().telephone.resultats },
  "tel-meme-ecriture": { type: "tel", titre: "Téléphone : Mème pas peur, écriture", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.ecriture },
  "tel-meme-envoye": { type: "tel", titre: "Téléphone : Mème pas peur, envoyé", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.envoye },
  "tel-meme-vote": { type: "tel", titre: "Téléphone : Mème pas peur, vote", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.vote },
  "tel-meme-verdict": { type: "tel", titre: "Téléphone : Mème pas peur, verdict", etat: () => etatMemePasPeur("jeu"), prive: act({ type: "mini_jeu" }), vue: () => vuesMemePasPeur().telephone.verdict },
  "tel-sauter-attente": { type: "tel", titre: "Téléphone : Ça va sauter, attente", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().attente },
  "tel-sauter-boum": { type: "tel", titre: "Téléphone : Ça va sauter, la bombe a sauté chez moi", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().boum },
  "tel-sauter-depart": { type: "tel", titre: "Téléphone : Ça va sauter, je commence la manche", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().depart },
  "tel-sauter-double": { type: "tel", titre: "Téléphone : Ça va sauter, la dernière manche compte double", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().double },
  "tel-sauter-clavier": { type: "tel", titre: "Téléphone : Ça va sauter, à moi, le clavier", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().clavier },
  "tel-sauter-refus": { type: "tel", titre: "Téléphone : Ça va sauter, mot refusé (tape TABLO)", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().refus },
  "tel-sauter-elimine": { type: "tel", titre: "Téléphone : Ça va sauter, éliminé", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().elimine },
  "tel-sauter-manche": { type: "tel", titre: "Téléphone : Ça va sauter, fin de manche", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().manche },
  "tel-sauter-resultats": { type: "tel", titre: "Téléphone : Ça va sauter, résultats", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().resultats },
  "tel-sauter-juste": { type: "tel", titre: "Téléphone : Ça va sauter, juste après", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().juste },
  "tel-sauter-panique": { type: "tel", titre: "Téléphone : Ça va sauter, mèche presque brûlée", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().panique },
  "tel-sauter-dedans": { type: "tel", titre: "Téléphone : Ça va sauter, flamme dans la bombe", etat: () => etatCaVaSauter(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneSauter().dedans },
  "tel-trait-choix": { type: "tel", titre: "Téléphone : Trait pour trait, choisir son mot", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().choix },
  "tel-trait-attente": { type: "tel", titre: "Téléphone : Trait pour trait, un autre choisit", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().attente },
  "tel-trait-feuille": { type: "tel", titre: "Téléphone : Trait pour trait, la feuille blanche", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().feuille },
  "tel-trait-reprise": { type: "tel", titre: "Téléphone : Trait pour trait, le dessin revenu après une coupure", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().reprise },
  "tel-trait-clavier": { type: "tel", titre: "Téléphone : Trait pour trait, deviner, le clavier", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().clavier },
  "tel-trait-long": { type: "tel", titre: "Téléphone : Trait pour trait, deviner, mot en trois morceaux", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().long },
  "tel-trait-faux": { type: "tel", titre: "Téléphone : Trait pour trait, réponse fausse", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().faux },
  "tel-trait-presque": { type: "tel", titre: "Téléphone : Trait pour trait, presque", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().presque },
  "tel-trait-trouve": { type: "tel", titre: "Téléphone : Trait pour trait, trouvé", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().trouve },
  "tel-trait-revelation": { type: "tel", titre: "Téléphone : Trait pour trait, la révélation", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().revelation },
  "tel-trait-resultats": { type: "tel", titre: "Téléphone : Trait pour trait, résultats", etat: () => etatTrait(8), prive: act({ type: "mini_jeu" }), vue: () => vuesTelephoneTrait().resultats },
  "tel-regarde": { type: "tel", titre: "Téléphone : regarde la télé", etat: () => etatBase("transition_mini_jeu", { phaseFinA: null }), prive: act({ type: "attente" }) },
  "tel-fin": { type: "tel", titre: "Téléphone : fin de partie", etat: () => etatFin("podium"), prive: () => privePour() },
  "tel-fin-fermee": { type: "tel", titre: "Téléphone : fin, salle fermée depuis", etat: () => etatFin("podium"), prive: () => privePour(), statut: "introuvable" },
  "tel-fin-joueur": { type: "tel", titre: "Téléphone : fin, joueur", etat: () => etatFin("podium"), prive: () => privePour({ joueurId: "j2", estCapitaine: false }) },
  "tel-reconnexion": { type: "tel", titre: "Téléphone : reconnexion", etat: () => etatTour("route", "j3"), prive: act({ type: "attente" }), statut: "reconnexion" },
  "tel-station-riche": { type: "tel", titre: "Téléphone : la Station, tout est à portée", etat: () => etatTour("station", "j1"), prive: () => privePour({ inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(124) } }) },
  "tel-station-rien": { type: "tel", titre: "Téléphone : la Station, rien à portée", etat: () => etatTour("station", "j5"), prive: () => privePour({ joueurId: "j5", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(7) } }) },
  "tel-station-pauvre": { type: "tel", titre: "Téléphone : la Station, peu de pièces et remise", etat: () => etatTour("station", "j3"), prive: () => privePour({ joueurId: "j3", estCapitaine: false, inventaire: [], actionAttendue: { type: "station", achatsRestants: 3, offres: offresStation(12, 4) } }) },
  "tel-mon-tour-nu": { type: "tel", titre: "Téléphone : à toi de jouer, aucun objet", etat: () => etatTour("choix", "j1"), prive: () => privePour({ inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [], deJaLance: false } }) },
  "tel-mon-tour-large": { type: "tel", titre: "Téléphone : à toi de jouer, trois objets, noms longs", etat: () => enLarge(etatTour("choix", "j1", { notion: { notion: "objets", texte: "Joue un objet avant de lancer le dé : tu peux en utiliser deux par tour.", premiere: true } })), prive: () => privePour({ inventaire: ["de_choisi", "echangeur", "peau_de_banane"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["de_choisi", "echangeur", "peau_de_banane"], deJaLance: false } }) },
  "tel-au-tour-large": { type: "tel", titre: "Téléphone : au tour d’un autre, huit joueurs, noms longs", etat: () => enLarge(etatTour("deplacement", "j4")), prive: () => privePour({ joueurId: "j7", estCapitaine: false, inventaire: ["de_choisi", "echangeur", "peau_de_banane"], actionAttendue: { type: "attente" } }) },
  "tel-cible-banane": { type: "tel", titre: "Téléphone : choisir une cible, Peau de banane", etat: () => etatTour("choix", "j1"), prive: act({ type: "cible", objet: "peau_de_banane", ciblesPossibles: ["j2", "j3", "j5", "j6"] }) },
  "tel-cible-large": { type: "tel", titre: "Téléphone : choisir une cible, sept joueurs", etat: () => enLarge(etatTour("choix", "j1")), prive: act({ type: "cible", objet: "echangeur", ciblesPossibles: ["j2", "j3", "j4", "j5", "j6", "j7", "j8"] }) },
  "tel-attente-huit": { type: "tel", titre: "Téléphone : à bord, huit joueurs (Capitaine)", etat: () => { const e = enLarge(etatLobby()); return { ...e, joueurs: e.joueurs.map((j) => ({ ...j, pieces: 0, blinks: 0, position: null })), ordre: [] }; }, prive: () => privePour() },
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
      etat: () => etatRoulette(etape === "intro" || etape === "resultats" ? etape : "jeu", js?.length),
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
      etat: () => etatPomme(v.etape === "intro" || v.etape === "resultats" ? v.etape : "jeu", (v.joueurs ?? v.classement)?.length),
      vue: () => vuesPomme()[surface][nom],
    };
    SCENARIOS[`${surface === "tele" ? "tele" : "tel"}-pomme-${nom}`] = surface === "tele" ? { type: "tele", ...commun } : { type: "tel", ...commun, prive: () => privePour({ joueurId: v.moi?.joueurId ?? "j1", estCapitaine: false, actionAttendue: { type: "mini_jeu" } }) };
  }
}

for (const s of Object.values(SCENARIOS)) {
  if (s.type !== "tel") continue;
  const { etat } = s;
  s.etat = () => {
    const e = etat();
    return e.phase === "lobby" || e.plateau.id === PLATEAU_POTAGER_SATURNE.id ? e : surPotager(e);
  };
}
