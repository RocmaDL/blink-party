// Vues d’exemple du « Grand quiz » pour /apercu : chaque moment de la télé et du téléphone, à six joueurs.
import { GRAND_QUIZ_REPONSE_MS, type ChoixQuiz, type EtatPublic, type VueTeleGrandQuiz, type VueTelephoneGrandQuiz } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";

export function etatQuiz(sous: "intro" | "jeu" | "resultats"): EtatPublic {
  const base = etatMiniJeu(sous);
  return { ...base, miniJeu: base.miniJeu && { ...base.miniJeu, id: "grand-quiz", nom: "Grand quiz", regle: "Quatre réponses, une seule juste\u00a0: plus tu réponds vite, plus tu marques." } };
}

type Quatre = [ChoixQuiz, ChoixQuiz, ChoixQuiz, ChoixQuiz];
const textes = (...t: [string, string, string, string]): Quatre => t.map((texte) => ({ texte })) as Quatre;
const drapeaux = (...d: [string, string, string, string]): Quatre => d.map((drapeau) => ({ drapeau })) as Quatre;

const ids = () => joueurs().map((j) => j.id);
const tete = { numero: 4, total: 10, niveau: "moyen" as const };
const ouverte = (reste: number) => ({ ouverteA: Date.now() + reste - GRAND_QUIZ_REPONSE_MS, fermeA: Date.now() + reste });
const enCours = () => ({ ...ouverte(9_000), repondus: ids().slice(0, 2), attendus: ids().slice(2) });

const capitale = { ...tete, categorie: "Capitales", enonce: "Quelle est la capitale de ce pays\u00a0: Australie\u00a0?", support: { forme: "texte" as const }, choix: textes("Sydney", "Canberra", "Melbourne", "Wellington") };
const leDrapeau = { ...tete, numero: 2, niveau: "facile" as const, categorie: "Drapeaux", enonce: "À quel pays est ce drapeau\u00a0?", support: { forme: "drapeau" as const, iso2: "br" }, choix: textes("Argentine", "Brésil", "Portugal", "Saint-Vincent-et-les-Grenadines") };
const quatreDrapeaux = { ...tete, numero: 6, categorie: "Drapeaux", enonce: "Quel est le drapeau de ce pays\u00a0: Irlande\u00a0?", support: { forme: "texte" as const }, choix: drapeaux("it", "ci", "ie", "in") };
const carte = { ...tete, numero: 8, niveau: "difficile" as const, categorie: "Carte", enonce: "Quel est ce pays\u00a0?", support: { forme: "carte" as const, numerique: "422" }, choix: textes("Liban", "Chypre", "Jordanie", "Israël") };

export function vuesTeleQuiz(): Record<"annonce" | "texte" | "drapeau" | "quatreDrapeaux" | "carte" | "carteGrande" | "revelation" | "revelationCarte" | "resultats", VueTeleGrandQuiz> {
  const js = ids();
  const gains = js.map((joueurId, i) => ({ joueurId, juste: i % 3 !== 2, points: i % 3 !== 2 ? 148 - i * 7 : 0, ms: i === 5 ? null : 600 + i * 1_100 }));
  const totaux = js.map((joueurId, i) => ({ joueurId, points: 1_250 - i * 160 }));
  const tableau = js.map((joueurId, i) => ({ joueurId, points: Array.from({ length: 10 }, (_, q) => ((q + i) % 4 === 3 ? 0 : 150 - ((q * 7 + i * 11) % 50))) }));
  const classement = tableau.map((t) => ({ joueurId: t.joueurId, points: t.points.reduce((a, b) => a + b, 0) })).sort((a, b) => b.points - a.points);
  return {
    annonce: { etape: "annonce", ...tete, categorie: "Capitales" },
    texte: { etape: "question", ...capitale, ...enCours() },
    drapeau: { etape: "question", ...leDrapeau, ...enCours() },
    quatreDrapeaux: { etape: "question", ...quatreDrapeaux, ...enCours() },
    carte: { etape: "question", ...carte, ...enCours() },
    carteGrande: { etape: "question", ...carte, support: { forme: "carte", numerique: "076" }, choix: textes("Argentine", "Brésil", "Colombie", "Pérou"), ...enCours() },
    revelation: { etape: "revelation", ...capitale, bonne: 1, gains, plusRapide: js[0] ?? null, totaux },
    revelationCarte: { etape: "revelation", ...carte, bonne: 0, gains, plusRapide: js[0] ?? null, totaux },
    resultats: { etape: "resultats", classement, tableau: classement.map((c) => tableau.find((t) => t.joueurId === c.joueurId)!), issue: { gagnant: true, departage: null } },
  };
}

export function vuesTelephoneQuiz(): Record<"texte" | "drapeaux" | "envoyee" | "juste" | "fausse" | "resultats", VueTelephoneGrandQuiz> {
  const question = (q: { numero: number; total: number; categorie: string; enonce: string; choix: Quatre }) => ({ etape: "question" as const, numero: q.numero, total: q.total, categorie: q.categorie, enonce: q.enonce, choix: q.choix, fermeA: Date.now() + 9_000, maReponse: null });
  return {
    texte: question(capitale),
    drapeaux: question(quatreDrapeaux),
    envoyee: { ...question(capitale), maReponse: 2 },
    juste: { etape: "revelation", bonne: 1, maReponse: 1, juste: true, points: 142, cumul: 862 },
    fausse: { etape: "revelation", bonne: 1, maReponse: 2, juste: false, points: 0, cumul: 720 },
    resultats: { etape: "resultats", rang: 2, cumul: 1_090, issue: { gagnant: true, departage: null } },
  };
}
