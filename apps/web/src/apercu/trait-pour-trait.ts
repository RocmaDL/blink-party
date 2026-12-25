// Vues d’exemple du mini-jeu « Trait pour trait » pour /apercu : à 3 et à 8 joueurs, pseudos de 12 lettres et mot en trois morceaux compris.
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
];
const POINTS = [420, 310, 295, 180, 120, 90, 40, 0];

export function etatTrait(nombre: number, sous: "intro" | "jeu" | "resultats" = "jeu"): EtatPublic {
  const etat = etatMiniJeu(sous);
  const modele = joueurs(1)[0]!;
  const js = TABLE.slice(0, nombre).map(([pseudo, astre, couleur], i) => ({ ...modele, id: `j${i + 1}`, pseudo, astre, couleur, rang: i + 1 }));
  return { ...etat, joueurs: js, classement: js.map((j) => j.id), miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "trait-pour-trait", nom: "Trait pour trait", regle: REGLE } };
}

const TRAITS: TraitDessine[] = DESSIN_EXEMPLE.map((t) => ({ ...t, points: encoderPoints(t.points) }));
/** « _ » : lettre cachée ; une majuscule : lettre dévoilée ; le reste sépare deux mots. */
const cases = (motif: string): CaseMot[] => [...motif].map((l) => (l === "_" ? { lettre: null } : /[A-Z]/.test(l) ? { lettre: l } : { lettre: l, separateur: true }));
const tour = (dessinateurId = "j2") => ({ tour: 3, titre: "Dessin 3 sur 8", fois: 1, dessinateurId });
const temps = (reste: number, duree = 60) => ({ finA: Date.now() + reste * 1000, dureeMs: duree * 1000 });
const table = (nombre: number, trouves: Record<string, number> = {}) => TABLE.slice(0, nombre).map((_, i) => ({ joueurId: `j${i + 1}`, points: POINTS[i]!, trouve: trouves[`j${i + 1}`] ?? null }));

export function vuesTeleTrait() {
  return {
    intro: { etape: "intro", regle: REGLE },
    choix: { ...tour(), etape: "jeu", mode: "choix", joueurs: table(8), ...temps(7, 8) },
    blanche: { ...tour(), etape: "jeu", mode: "dessin", joueurs: table(3), traits: [], theme: "Dans le ciel", cases: cases("_______"), essais: [], ...temps(59) },
    trois: { ...tour(), etape: "jeu", mode: "dessin", joueurs: table(3), traits: TRAITS, theme: "Dans le ciel", cases: cases("__T__N_"), essais: [{ id: 4, joueurId: "j1", mot: "GRENIER" }], ...temps(31) },
    huit: {
      ...tour(), titre: "Dernier dessin, points doublés", fois: 2, etape: "jeu", mode: "dessin", joueurs: table(8, { j3: 1, j6: 2 }), traits: TRAITS, theme: "À la campagne", cases: cases("P_M__ _E T____"),
      essais: [{ id: 4, joueurId: "j1", mot: "TARTE AU CITRON" }, { id: 5, joueurId: "j8", mot: "MONTGOLFIERES" }, { id: 6, joueurId: "j5", mot: "SOUCOUPE" }], ...temps(18),
    },
    revelation: { ...tour(), etape: "jeu", mode: "revelation", joueurs: table(8, { j3: 1, j6: 2, j1: 3 }), traits: TRAITS, mot: "POMME DE TERRE", gains: [{ joueurId: "j3", gain: 120 }, { joueurId: "j6", gain: 95 }, { joueurId: "j2", gain: 90 }, { joueurId: "j1", gain: 70 }], ...temps(5, 5) },
    personne: { ...tour(), etape: "jeu", mode: "revelation", joueurs: table(3), traits: TRAITS, mot: "SATURNE", gains: [], ...temps(5, 5) },
    resultats: { etape: "resultats", classement: table(8).map((j, i) => ({ joueurId: j.joueurId, points: j.points * 2, trouves: 7 - i })), meilleur: { dessinateurId: "j2", mot: "SATURNE", traits: TRAITS }, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTeleTrait>;
}

export function vuesTelephoneTrait() {
  const devine = { ...tour(), etape: "devine" as const, commence: true, traits: TRAITS, theme: "Dans le ciel", cases: cases("__T__N_"), essai: null, trouve: null, gain: 0, ...temps(41) };
  return {
    choix: { ...tour("j1"), etape: "choix", mots: [{ mot: "CAROTTE", theme: "Au potager" }, { mot: "MONTGOLFIERE", theme: "Dans le ciel" }, { mot: "TIR A L’ARC", theme: "Sports" }], ...temps(8, 8) },
    attente: { ...tour(), etape: "choix", mots: null, ...temps(8, 8) },
    feuille: { ...tour("j1"), etape: "dessine", mot: "MONTGOLFIERE", traits: [], trouves: 0, sur: 7, ...temps(59) },
    reprise: { ...tour("j1"), etape: "dessine", mot: "SATURNE", traits: TRAITS, trouves: 2, sur: 7, ...temps(40) },
    clavier: devine,
    long: { ...devine, cases: cases("P____ _E T____"), commence: false, traits: [], theme: "À la campagne" },
    faux: { ...devine, essai: { id: 3, mot: "COMETES", verdict: "faux" } },
    presque: { ...devine, essai: { id: 4, mot: "SATURNA", verdict: "presque" } },
    trouve: { ...devine, essai: { id: 5, mot: "SATURNE", verdict: "juste" }, traits: [], trouve: 2, gain: 95 },
    revelation: { ...tour(), etape: "revelation", mot: "POMME DE TERRE", gain: 95, points: 515, rang: 2 },
    resultats: { etape: "resultats", rang: 2, points: 840, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTelephoneTrait>;
}
