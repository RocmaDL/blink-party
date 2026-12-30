// Vues d’exemple de « Compte juste » pour /apercu : ce que la démonstration (tele-mj-…, tel-mj-…) ne montre pas. Les quatre épreuves,
// le plus gros pot, huit joueurs, l’entraînement, l’égalité, et chaque moment du téléphone.
import type { EpreuveCompteJuste, EtatPublic, MouvementPiece, PotCompteJuste, VueTeleCompteJuste, VueTelephoneCompteJuste } from "@blink/shared";
import { etatBlind } from "./blind-test";
import { enEntrainement, etatMiniJeu, privePour, vuesCompteJuste } from "./fixtures";
import type { ScenarioTel, ScenarioTele } from "./scenarios";

const huit = (sous: "jeu" | "resultats"): EtatPublic => ({ ...etatMiniJeu(sous), joueurs: etatBlind("jeu").joueurs });
const ids = Array.from({ length: 8 }, (_, i) => `j${i + 1}`);
const pot = (mode: EpreuveCompteJuste, surcharge: Partial<PotCompteJuste> = {}): PotCompteJuste => ({ pot: 3, pots: 5, essai: false, dernier: false, points: 200, mode, ...surcharge });
const dernier = { pot: 5, dernier: true, points: 300 };
const essai = { pot: 1, pots: 1, essai: true, points: 100 };

/** Le pot ouvert, tel qu’on le voit deux secondes après le début. */
const montre = (p: PotCompteJuste, pieces: number, surcharge: Partial<Extract<VueTeleCompteJuste, { etape: "montre" }>> = {}): VueTeleCompteJuste => ({ etape: "montre", ...p, debutA: Date.now(), ouvre: 700, ferme: 60_000, pieces, des: 0, depart: null, mouvements: [], ...surcharge });
/** Une pièce toutes les 450 ms, sans fin prévisible : l’aperçu en montre toujours une en l’air. */
const mouvements = (sens: (i: number) => 1 | -1): MouvementPiece[] => Array.from({ length: 40 }, (_, i) => ({ a: 600 + i * 450, sens: sens(i) }));
const saisie = (p: PotCompteJuste, surcharge: Partial<Extract<VueTeleCompteJuste, { etape: "saisie" }>> = {}): VueTeleCompteJuste => ({ etape: "saisie", ...p, finA: Date.now() + 40_000, dureeMs: 60_000, depart: null, repondus: ids.filter((_, i) => i % 2 === 0), attendus: ids.filter((_, i) => i % 2 === 1), ...surcharge });
const reponses = (bon: number, ecarts: (number | null)[], gains: number[]) => ecarts.map((e, i) => ({ joueurId: ids[(i * 3) % 8]!, valeur: e === null ? null : bon + e, ecart: e === null ? null : Math.abs(e), gain: gains[i] ?? 0 }));
const classement = ids.map((joueurId, i) => ({ joueurId, points: 1_250 - i * 150, justes: i % 3 }));
const departage = "En cas d’égalité, celui qui a le plus de comptes justes, puis un tirage au sort.";

export const scenariosCompte: Record<string, ScenarioTele | ScenarioTel> = Object.fromEntries([
  ...Object.entries({
    "coup-d-oeil": [() => huit("jeu"), () => montre(pot("coup-d-oeil", { pot: 1, points: 100 }), 57)],
    "dernier-pot": [() => huit("jeu"), () => montre(pot("coup-d-oeil", dernier), 300)],
    tri: [() => huit("jeu"), () => montre(pot("tri"), 38, { des: 27 })],
    "une-par-une": [() => huit("jeu"), () => montre(pot("une-par-une"), 0, { ferme: 0, mouvements: mouvements(() => 1) })],
    perce: [() => huit("jeu"), () => montre(pot("perce"), 0, { ferme: 0, depart: 48, mouvements: mouvements((i) => (i % 3 === 1 ? 1 : -1)) })],
    "perce-question": [() => huit("jeu"), () => saisie(pot("perce"), { depart: 48, finA: Date.now() + 9_000 })],
    huit: [() => huit("jeu"), () => saisie(pot("une-par-une", { pot: 4 }))],
    "reponse-huit": [() => huit("jeu"), () => ({ etape: "revelation", ...pot("coup-d-oeil", dernier), bonNombre: 242, des: 0, reponses: reponses(242, [0, -8, 11, 11, 23, -61, 104, null], [600, 150, 75, 75]) })],
    "reponse-perce": [() => huit("jeu"), () => ({ etape: "revelation", ...pot("perce"), bonNombre: 37, des: 0, reponses: reponses(37, [1, -1, 2, 3, -4, 5, 8, -12], [200, 200, 100, 50]) })],
    "essai-pot": [() => enEntrainement(huit("jeu"), []), () => montre(pot("coup-d-oeil", essai), 9)],
    "essai-reponse": [() => enEntrainement(huit("jeu"), ["j1"]), () => ({ etape: "revelation", ...pot("coup-d-oeil", essai), bonNombre: 9, des: 0, reponses: reponses(9, [0, 0, 0, 1, -1, 1, 2, null], [200, 200, 200, 50, 50, 50, 25]) })],
    classement: [() => huit("jeu"), () => ({ etape: "classement", points: 300, dernier: true, classement })],
    egalite: [() => huit("resultats"), () => ({ etape: "resultats", classement: classement.map((c, i) => ({ ...c, points: i < 2 ? 1_250 : c.points })), issue: { gagnant: true, departage } })],
  } satisfies Record<string, [() => EtatPublic, () => VueTeleCompteJuste]>).map(([nom, [etat, vue]]): [string, ScenarioTele] => [`tele-mj-${nom}`, { type: "tele", titre: `Télé : Compte juste, ${nom.replaceAll("-", " ")}`, etat, vue }]),
  ...Object.entries({
    intro: [() => etatMiniJeu("intro"), () => vuesCompteJuste().telephone.intro],
    pot: [() => etatMiniJeu("jeu"), () => ({ etape: "montre", ...pot("coup-d-oeil"), depart: null })],
    perce: [() => etatMiniJeu("jeu"), () => ({ etape: "montre", ...pot("perce"), depart: 48 })],
    "perce-saisie": [() => etatMiniJeu("jeu"), () => ({ ...(vuesCompteJuste().telephone.saisie), ...pot("perce"), depart: 48, finA: Date.now() + 9_000, brouillon: 41 })],
    gagne: [() => etatMiniJeu("jeu"), () => ({ etape: "revelation", ...pot("tri"), bonNombre: 34, maReponse: 32, ecart: 2, gain: 100, total: 725 })],
    juste: [() => etatMiniJeu("jeu"), () => ({ etape: "revelation", ...pot("tri"), bonNombre: 34, maReponse: 34, ecart: 0, gain: 400, total: 1_025 })],
    rate: [() => etatMiniJeu("jeu"), () => ({ etape: "revelation", ...pot("tri"), bonNombre: 34, maReponse: 51, ecart: 17, gain: 0, total: 625 })],
    "essai-reponse": [() => enEntrainement(etatMiniJeu("jeu")), () => ({ etape: "revelation", ...pot("coup-d-oeil", essai), bonNombre: 9, maReponse: null, ecart: null, gain: 0, total: 0 })],
    classement: [() => etatMiniJeu("jeu"), () => ({ etape: "classement", rang: 3, total: 1_025, points: 300, dernier: true })],
    premier: [() => etatMiniJeu("resultats"), () => ({ etape: "resultats", rang: 1, total: 1_250, justes: 2, issue: { gagnant: false, departage } })],
  } satisfies Record<string, [() => EtatPublic, () => VueTelephoneCompteJuste]>).map(([nom, [etat, vue]]): [string, ScenarioTel] => [`tel-mj-${nom}`, { type: "tel", titre: `Téléphone : Compte juste, ${nom.replaceAll("-", " ")}`, etat, vue, prive: () => privePour({ actionAttendue: { type: "mini_jeu" } }) }]),
]);
