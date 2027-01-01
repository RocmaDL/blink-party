// Vues d’exemple du mini-jeu « Trait pour trait » pour /apercu : à 3 et à 10 joueurs, pseudos de 12 lettres et mot en trois morceaux compris.
import { encoderPoints, type Astre, type CaseMot, type Couleur, type EtatPublic, type TraitDessine, type VueTelephoneTrait, type VueTeleTrait } from "@blink/shared";
import { DESSIN_EXEMPLE } from "../mini-jeux/trait-pour-trait/dessin-exemple";
import { etatMiniJeu, joueurs } from "./fixtures";

const REGLE = "Un joueur dessine un mot, les autres l’écrivent\u00a0: plus vite c’est trouvé, plus ça rapporte.";
const TABLE: [string, Astre, Couleur][] = [
  ["Inès", "comete", "pomme"],
  ["Maximilienne", "anneau", "tomate"],
  ["Léa", "soleil", "mandarine"],
  ["Samir", "nuage", "lagon"],
  ["Papi Gérard", "croissant", "ciel"],
  ["Bot Lune", "fusee", "lune"],
  ["Tante Odette", "satellite", "lilas"],
  ["Christophine", "caillou", "rose"],
  ["Marie-Pierre", "soucoupe", "canard"],
  ["Jean-Baptist", "ballon", "caramel"],
];
const POINTS = [420, 310, 295, 180, 120, 90, 40, 20, 10, 0];

export function etatTrait(nombre: number, sous: "intro" | "jeu" | "resultats" = "jeu"): EtatPublic {
  const etat = etatMiniJeu(sous);
  const modele = joueurs(1)[0]!;
  const js = TABLE.slice(0, nombre).map(([pseudo, astre, couleur], i) => ({ ...modele, id: `j${i + 1}`, pseudo, astre, couleur, rang: i + 1 }));
  return { ...etat, joueurs: js, classement: js.map((j) => j.id), miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "trait-pour-trait", nom: "Trait pour trait", regle: REGLE } };
}

const TRAITS: TraitDessine[] = DESSIN_EXEMPLE.map((t) => ({ ...t, points: encoderPoints(t.points) }));
/** « _ » : lettre cachée ; une majuscule : lettre dévoilée ; le reste sépare deux mots. */
const cases = (motif: string): CaseMot[] => [...motif].map((l) => (l === "_" ? { lettre: null } : /[A-Z]/.test(l) ? { lettre: l } : { lettre: l, separateur: true }));
const tour = (dessinateurId = "j2") => ({ tour: 3, titre: "Dessin 3 sur 10", dessinateurId, essai: false });
const ESSAI = { tour: 1, titre: "Dessin d’essai", essai: true };
const temps = (reste: number, duree = 90) => ({ finA: Date.now() + reste * 1000, dureeMs: duree * 1000 });
const table = (nombre: number, trouves: Record<string, number> = {}) => TABLE.slice(0, nombre).map((_, i) => ({ joueurId: `j${i + 1}`, points: POINTS[i]!, trouve: trouves[`j${i + 1}`] ?? null }));

export function vuesTeleTrait() {
  return {
    intro: { etape: "intro", regle: REGLE },
    choix: { ...tour(), etape: "jeu", mode: "choix", joueurs: table(10), ...temps(52, 60) },
    essai: { ...tour(), ...ESSAI, etape: "jeu", mode: "choix", joueurs: table(3).map((j) => ({ ...j, points: 0 })), ...temps(22, 25) },
    passe: { ...tour(), etape: "jeu", mode: "passe", joueurs: table(10) },
    blanche: { ...tour(), etape: "jeu", mode: "dessin", joueurs: table(3), traits: [], cases: cases("_______"), essais: [], ...temps(84) },
    trois: { ...tour(), etape: "jeu", mode: "dessin", joueurs: table(3), traits: TRAITS, cases: cases("__T__N_"), essais: [{ id: 4, joueurId: "j1", mot: "GRENIER" }], ...temps(31) },
    dix: {
      ...tour(), titre: "Dessin 10 sur 10", etape: "jeu", mode: "dessin", joueurs: table(10, { j3: 1, j6: 2 }), traits: TRAITS, cases: cases("P_M__ _E T____"),
      essais: [{ id: 4, joueurId: "j1", mot: "TARTE AU CITRON" }, { id: 5, joueurId: "j8", mot: "MONTGOLFIERES" }, { id: 6, joueurId: "j5", mot: "SOUCOUPE" }], ...temps(8),
    },
    revelation: { ...tour(), etape: "jeu", mode: "revelation", joueurs: table(10, { j3: 1, j6: 2, j1: 3 }), traits: TRAITS, mot: "POMME DE TERRE", gains: [{ joueurId: "j3", gain: 95 }, { joueurId: "j6", gain: 83 }, { joueurId: "j1", gain: 70 }, { joueurId: "j2", gain: 35 }], ...temps(5, 5) },
    personne: { ...tour(), etape: "jeu", mode: "revelation", joueurs: table(3), traits: TRAITS, mot: "SATURNE", gains: [], ...temps(5, 5) },
    resultats: { etape: "resultats", classement: table(10).map((j, i) => ({ joueurId: j.joueurId, points: j.points, trouves: 9 - i })), meilleur: { dessinateurId: "j2", mot: "SATURNE", traits: TRAITS }, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTeleTrait>;
}

export function vuesTelephoneTrait() {
  const devine = { ...tour(), etape: "devine" as const, commence: true, traits: TRAITS, cases: cases("__T__N_"), dernier: null, trouve: null, gain: 0, ...temps(41) };
  return {
    choix: { ...tour("j1"), etape: "choix", mots: ["CAROTTE", "MONTGOLFIERE", "TIR A L’ARC"], ...temps(52, 60) },
    essai: { ...tour("j1"), ...ESSAI, etape: "choix", mots: ["ESCARGOT", "SOLEIL", "BATEAU"], ...temps(22, 25) },
    attente: { ...tour(), etape: "choix", mots: null, ...temps(52, 60) },
    passe: { ...tour(), etape: "passe" },
    feuille: { ...tour("j1"), etape: "dessine", mot: "MONTGOLFIERE", traits: [], trouves: 0, sur: 9, ...temps(84) },
    reprise: { ...tour("j1"), etape: "dessine", mot: "SATURNE", traits: TRAITS, trouves: 2, sur: 9, ...temps(40) },
    clavier: devine,
    long: { ...devine, cases: cases("P____ _E T____"), commence: false, traits: [] },
    faux: { ...devine, dernier: { id: 3, mot: "COMETES", verdict: "faux" } },
    presque: { ...devine, dernier: { id: 4, mot: "SATURNA", verdict: "presque" } },
    trouve: { ...devine, dernier: { id: 5, mot: "SATURNE", verdict: "juste" }, traits: [], trouve: 2, gain: 95 },
    revelation: { ...tour(), etape: "revelation", mot: "POMME DE TERRE", gain: 95, points: 515, rang: 2 },
    resultats: { etape: "resultats", rang: 2, points: 515, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTelephoneTrait>;
}
