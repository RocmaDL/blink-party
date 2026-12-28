// Vues d’exemple du « Blind test » pour /apercu : trois et huit joueurs, chaque moment de la télé et du téléphone.
import { ASTRES, COULEURS, type Couleur, type EtatPublic, type VueTeleBlindTest, type VueTelephoneBlindTest } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";

const PSEUDOS = ["Maximilienne", "Tom", "Anne-Sophie!", "Wilhelmina M", "Léa", "Konstantinos", "Mohammed-Ali", "Bot Orion"];

export function etatBlind(sous: "intro" | "jeu" | "resultats", n = 8): EtatPublic {
  const base = etatMiniJeu(sous);
  const js = PSEUDOS.slice(0, n).map((pseudo, i) => ({ ...joueurs()[i % 6]!, id: `j${i + 1}`, pseudo, astre: ASTRES[i]!, couleur: (Object.keys(COULEURS) as Couleur[])[i]!, estBot: i === 7, connecte: true }));
  return { ...base, joueurs: js, classement: js.map((j) => j.id), miniJeu: base.miniJeu && { ...base.miniJeu, id: "blind-test", nom: "Blind test", regle: "Écris le titre, l’artiste, ou les deux\u00a0: plus tu es rapide, plus ça rapporte." } };
}

const espacer = (mots: string) => mots.split(" ").map((m) => [...m].join("\u00a0")).join(" ");
const chanson = { id: "fr-80", nom: "Années 80", precision: "Chanson française", ecran: false, demande: "Écris le titre et l’artiste." };
const film = { id: "film", nom: "Film", precision: null, ecran: true, demande: "Écris le nom du film." };
const tour = { manche: 3, manches: 12, categorie: chanson, entrainement: false };
const indices = [
  { etiquette: "Année", texte: "1984" },
  { etiquette: "Artiste", texte: espacer("J___-J______ G______") },
  { etiquette: "Titre", texte: "2\u00a0mots, commence par E" },
];
const indicesFilm = [
  { etiquette: "Année", texte: "2001" },
  { etiquette: "Film", texte: "2\u00a0mots, commence par H" },
  { etiquette: "Film", texte: espacer("H____ P_____") },
];
const temps = (reste: number) => ({ finA: Date.now() + reste, dureeMs: 25_000 });
const trouve = (principal: boolean, second: boolean) => ({ principal, second });
const pas = (faits: number) => ["Écoute l’extrait à la télé.", "Écris le titre, l’artiste, ou les deux.", "Une case se coche\u00a0? Cherche l’autre."].map((texte, i) => ({ texte, fait: i < faits }));

type Ecoute = Extract<VueTeleBlindTest, { etape: "ecoute" }>;
type Saisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;

/** `depuis` : musique déjà jouée, en ms. L’extrait est absent : l’aperçu montre l’écran sans aller chercher de son. */
function ecoute(n: number, combien: number, surcharge: Partial<Ecoute> = {}): Ecoute {
  const trouves = [trouve(true, true), trouve(true, false), trouve(false, false), trouve(false, true), trouve(false, false), trouve(true, true), trouve(false, false), trouve(true, false)];
  return {
    etape: "ecoute", ...tour, ...temps(9_000), extrait: { url: "", debutA: Date.now() + 60_000 }, attendus: n, complets: 2, indicesTotal: 3, secours: indices, pas: [], prochainExtrait: null,
    indices: indices.slice(0, combien), joueurs: Array.from({ length: n }, (_, i) => ({ joueurId: `j${i + 1}`, trouve: trouves[i]! })), ...surcharge,
  };
}

export function vuesTeleBlind(n = 8): Record<"intro" | "annonce" | "ecoute" | "film" | "entrainement" | "revelation" | "revelationFilm" | "classement" | "resultats", VueTeleBlindTest> {
  const points = [934, 450, 0, 412, 0, 880, 0, 395].slice(0, n);
  const pointsManche = points.map((p, i) => ({ joueurId: `j${i + 1}`, points: p, trouve: ecoute(8, 0).joueurs[i]!.trouve })).sort((a, b) => b.points - a.points);
  const scores = points.map((p, i) => ({ joueurId: `j${i + 1}`, score: p * 7 + 1_210 })).sort((a, b) => b.score - a.score);
  return {
    intro: { etape: "intro", regle: "", rappel: false, manches: 12, categories: ["Années 80", "Film", "Rap français", "Années 2010"], prochainExtrait: null },
    annonce: { etape: "annonce", ...tour, finA: Date.now() + 2_000, voix: null, prochainExtrait: null },
    ecoute: ecoute(n, 2),
    film: ecoute(n, 3, { categorie: film, manche: 5, indices: indicesFilm, joueurs: ecoute(n, 0).joueurs }),
    entrainement: ecoute(n, 1, { entrainement: true, manche: 1, manches: 1, pas: pas(1) }),
    revelation: { etape: "revelation", ...tour, morceau: { oeuvre: null, titre: "Envole-moi", artiste: "Jean-Jacques Goldman", annee: 1984, pochette: "/icones/icone-512.png" }, finA: Date.now() + 5_000, voix: null, pointsManche, prochainExtrait: null },
    revelationFilm: { etape: "revelation", ...tour, manche: 5, categorie: film, morceau: { oeuvre: "Le Bon, la Brute et le Truand", titre: "The Good, the Bad and the Ugly", artiste: "Ennio Morricone", annee: 1966, pochette: "/icones/icone-512.png" }, finA: Date.now() + 5_000, voix: null, pointsManche, prochainExtrait: null },
    classement: { etape: "classement", joues: 6, manches: 12, finA: Date.now() + 5_000, classement: scores, prochainExtrait: null },
    resultats: { etape: "resultats", classement: scores.map((s, i) => ({ ...s, titres: 10 - i, artistes: 8 - i })), issue: { gagnant: true, departage: null }, manches: 12, faitsMarquants: ["Tom a trouvé «\u00a0Envole-moi\u00a0» en 3\u00a0s."] },
  };
}

const cases = (titre: string | null, artiste: string | null): Saisie["cases"] => [
  { cle: "principal", nom: "Titre", bonus: false, trouve: titre, points: titre ? 450 : 0 },
  { cle: "second", nom: "Artiste", bonus: false, trouve: artiste, points: artiste ? 412 : 0 },
];
const casesFilm = (nom: string | null, bonus: string | null): Saisie["cases"] => [
  { cle: "principal", nom: "Film", bonus: false, trouve: nom, points: nom ? 910 : 0 },
  { cle: "second", nom: "Bonus", bonus: true, trouve: bonus, points: bonus ? 160 : 0 },
];

/** Le téléphone de quelqu’un qui cherche. */
function saisie(surcharge: Partial<Saisie> = {}): Saisie {
  return { etape: "saisie", ...tour, ...temps(16_000), cases: cases(null, null), complet: false, points: 0, dernier: null, essais: 0, indices: [], exemple: "Zaz Je veux", pas: [], attendus: 8, complets: 2, ...surcharge };
}

export function vuesTelephoneBlind(): Record<"intro" | "annonce" | "saisie" | "indices" | "presque" | "rate" | "moitie" | "tout" | "film" | "entrainement" | "revelation" | "classement" | "resultats", VueTelephoneBlindTest> {
  const goldman = "Jean-Jacques Goldman";
  return {
    intro: { etape: "intro", regle: "Écris le titre, l’artiste, ou les deux\u00a0: plus tu es rapide, plus ça rapporte.", manches: 12 },
    annonce: { etape: "annonce", ...tour, finA: Date.now() + 2_000 },
    saisie: saisie(),
    indices: saisie({ ...temps(7_000), indices }),
    presque: saisie({ indices: indices.slice(0, 1), dernier: { texte: "envolez moi", trouve: [], presque: "principal" }, essais: 1 }),
    rate: saisie({ indices: indices.slice(0, 1), dernier: { texte: "la musique est bonne", trouve: [], presque: null }, essais: 2 }),
    moitie: saisie({ indices: indices.slice(0, 2), cases: cases(null, goldman), points: 412, dernier: { texte: "goldmann", trouve: ["second"], presque: null }, essais: 3 }),
    tout: saisie({ cases: cases("Envole-moi", goldman), complet: true, points: 862, dernier: { texte: "envole moi", trouve: ["principal"], presque: null }, essais: 4 }),
    film: saisie({ manche: 5, categorie: film, cases: casesFilm("Harry Potter", null), complet: true, points: 910, dernier: { texte: "hary poter", trouve: ["principal"], presque: null }, essais: 1, exemple: "Titanic" }),
    entrainement: saisie({ manche: 1, manches: 1, entrainement: true, pas: pas(1), dernier: { texte: "la musique est bonne", trouve: [], presque: null }, essais: 1 }),
    revelation: { etape: "revelation", ...tour, morceau: { oeuvre: null, titre: "Envole-moi", artiste: goldman, annee: 1984 }, cases: cases(null, goldman), points: 412, score: 2_318 },
    classement: { etape: "classement", joues: 6, manches: 12, rang: 2, score: 2_318 },
    resultats: { etape: "resultats", rang: 2, score: 5_120, titres: 8, artistes: 6, manches: 12, issue: { gagnant: true, departage: null } },
  };
}
