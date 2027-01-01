// Vues d’exemple du « Passager clandestin » pour /apercu : chaque moment de la télé et du téléphone, à trois, cinq, six et dix joueurs,
// avec les pseudos et les mots les plus longs.
import type { EnTetePassager, EtatPublic, IndicesJoueur, RolePassager, VueTelePassagerClandestin, VueTelephonePassagerClandestin } from "@blink/shared";
import { etatBlind } from "./blind-test";
import { enEntrainement, privePour } from "./fixtures";
import type { ScenarioTel, ScenarioTele } from "./scenarios";

function etatPassager(sous: "intro" | "jeu" | "resultats", n = 10): EtatPublic {
  const base = etatBlind(sous, n);
  return { ...base, miniJeu: base.miniJeu && { ...base.miniJeu, id: "passager-clandestin", nom: "Passager clandestin", regle: "Tous ont le même mot, sauf le passager clandestin\u00a0: un indice chacun, puis votez pour le démasquer." } };
}

const MOTS = [["Mer", "Lumière"], ["Nuit", "Souvent"], ["Rocher", "Escalier"], ["Lampe", null], ["Bateau", "Tourne"], ["Naufrage", "Gardien"], ["Phosphorescent", "Signalisation"], ["Tour", "Rayures"], ["Tempête", "Hauteur"], ["Côte", "Avertissement"]] as const;
/** Les indices des `manches` premières manches, pour les joueurs `ids`. */
const indices = (ids: readonly number[], manches: number): IndicesJoueur[] => ids.map((i) => ({ joueurId: `j${i}`, indices: MOTS[i - 1]!.slice(0, manches) }));
const manche = (numero: number, essai = false): EnTetePassager => ({ numero, manches: essai ? 1 : 3, essai });
const temps = (reste: number) => ({ finA: Date.now() + reste, dureeMs: 60_000 });
const tous = [3, 7, 10, 1, 5, 8, 2, 9, 6, 4];
const equipage = "equipage" as RolePassager;
const departage = "À égalité\u00a0: le plus de votes contre le vrai passager, puis les réponses les plus rapides.";
/** Les points de la fin, à dix : `passager` est le numéro du passager clandestin. */
const points = (gagnant: RolePassager, passager = 2) => Array.from({ length: 10 }, (_, i) => { const lui = i + 1 === passager; const gain = gagnant === "passager" ? (lui ? 3 : 0) : lui ? 0 : 1; return { joueurId: `j${i + 1}`, gain, total: gain }; });
const voix = (...liste: [number, number][]) => liste.map(([i, combien]) => ({ joueurId: `j${i}`, voix: combien }));

const crew = { role: equipage, mot: "phare", enJeu: true };
const clandestin = { role: "passager" as RolePassager, mot: null, enJeu: true };
/** Le téléphone de l’aperçu est celui de j1 : il ne vote pas contre lui-même. */
const candidats = (ids: readonly number[], manches = 1) => ids.map((i) => ({ joueurId: `j${i}`, indice: MOTS[i - 1]![manches - 1] ?? null }));

export const scenariosPassager: Record<string, ScenarioTele | ScenarioTel> = Object.fromEntries([
  ...Object.entries({
    intro: [() => etatPassager("intro"), () => ({ etape: "intro", regle: "", rappel: false })],
    essai: [() => enEntrainement(etatPassager("jeu"), ["j2"]), () => ({ etape: "indices", ...manche(1, true), ...temps(18_000), enJeu: indices([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0), elimines: [], ontEnvoye: ["j1", "j4", "j5"] })],
    indices: [() => etatPassager("jeu"), () => ({ etape: "indices", ...manche(3), ...temps(9_500), enJeu: indices([1, 2, 4, 5, 7, 8, 9, 10], 2), elimines: [{ joueurId: "j3", role: equipage }, { joueurId: "j6", role: equipage }], ontEnvoye: ["j2", "j7"] })],
    vote: [() => etatPassager("jeu"), () => ({ etape: "vote", ...manche(1), ...temps(16_000), second: false, enJeu: indices(tous, 1), candidats: tous.map((i) => `j${i}`), elimines: [], ontVote: ["j2", "j3", "j4"] })],
    "vote-trois": [() => etatPassager("jeu", 3), () => ({ etape: "vote", ...manche(1), ...temps(50_000), second: false, enJeu: indices([3, 1, 2], 1), candidats: ["j3", "j1", "j2"], elimines: [], ontVote: [] })],
    "vote-cinq": [() => etatPassager("jeu", 5), () => ({ etape: "vote", ...manche(2), ...temps(9_500), second: false, enJeu: indices([3, 1, 2, 4], 2), candidats: ["j3", "j1", "j2", "j4"], elimines: [{ joueurId: "j5", role: equipage }], ontVote: ["j1", "j2", "j4"] })],
    revote: [() => etatPassager("jeu"), () => ({ etape: "vote", ...manche(2), ...temps(40_000), second: true, enJeu: indices(tous.filter((i) => i !== 5), 2), candidats: ["j2", "j7"], elimines: [{ joueurId: "j5", role: equipage }], ontVote: ["j2"] })],
    verdict: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), voix: voix([1, 6], [2, 3], [7, 1], [3, 0], [4, 0], [5, 0], [6, 0], [8, 0], [9, 0], [10, 0]), elimine: { joueurId: "j1", role: equipage }, egalite: false })],
    demasque: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), voix: voix([2, 8], [4, 2], [1, 0], [3, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0]), elimine: { joueurId: "j2", role: "passager" }, egalite: false })],
    egalite: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), voix: voix([2, 4], [7, 4], [1, 2], [3, 0], [4, 0], [5, 0], [6, 0], [8, 0], [9, 0], [10, 0]), elimine: null, egalite: true })],
    "egalite-trois": [() => etatPassager("jeu", 3), () => ({ etape: "revelation", ...manche(1), voix: voix([1, 1], [2, 1], [3, 1]), elimine: null, egalite: true })],
    "egalite-cinq": [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), voix: voix([1, 2], [4, 2], [6, 2], [8, 2], [10, 2], [2, 0], [3, 0], [5, 0], [7, 0], [9, 0]), elimine: null, egalite: true })],
    "sans-voix": [() => etatPassager("jeu", 5), () => ({ etape: "revelation", ...manche(1), voix: voix([1, 0], [2, 0], [3, 0], [4, 0], [5, 0]), elimine: null, egalite: false })],
    chance: [() => etatPassager("jeu"), () => ({ etape: "chance", ...manche(1), ...temps(9_500), passager: "j2" })],
    bilan: [() => etatPassager("jeu"), () => ({ etape: "bilan", ...manche(1), mot: "phare", passager: "j2", gagnant: equipage, raison: "Tom est démasqué et se trompe de mot\u00a0: l’équipage gagne.", proposition: "bougie", points: points(equipage) })],
    evade: [() => etatPassager("jeu"), () => ({ etape: "bilan", ...manche(3), mot: "bibliothécaire", passager: "j1", gagnant: "passager" as RolePassager, raison: "Plus que deux à bord\u00a0: Maximilienne, le passager, gagne la traversée.", proposition: null, points: points("passager", 1) })],
    resultats: [() => etatPassager("resultats"), () => ({ etape: "resultats", classement: points("passager").sort((a, b) => b.total - a.total).map((p) => ({ joueurId: p.joueurId, score: p.total })), issue: { gagnant: true, departage: null } })],
    departage: [() => etatPassager("resultats"), () => ({ etape: "resultats", classement: points(equipage).sort((a, b) => b.total - a.total).map((p) => ({ joueurId: p.joueurId, score: p.total })), issue: { gagnant: true, departage } })],
  } satisfies Record<string, [() => EtatPublic, () => VueTelePassagerClandestin]>).map(([nom, [etat, vue]]): [string, ScenarioTele] => [`tele-passager-${nom}`, { type: "tele", titre: `Télé : Passager clandestin, ${nom.replaceAll("-", " ")}`, etat, vue }]),
  ...Object.entries({
    intro: [() => etatPassager("intro"), () => ({ etape: "intro", regle: "Tous ont le même mot." })],
    mot: [() => etatPassager("jeu"), () => ({ etape: "indices", ...manche(1), ...temps(50_000), ...crew, mot: "bibliothécaire", monIndice: null, idees: [] })],
    clandestin: [() => etatPassager("jeu"), () => ({ etape: "indices", ...manche(1), ...temps(9_500), ...clandestin, monIndice: null, idees: ["souvent", "pratique", "classique"] })],
    essai: [() => enEntrainement(etatPassager("jeu")), () => ({ etape: "indices", ...manche(1, true), ...temps(18_000), ...crew, monIndice: null, idees: [] })],
    envoye: [() => etatPassager("jeu"), () => ({ etape: "indices", ...manche(1), ...temps(50_000), ...crew, monIndice: "Mer", idees: [] })],
    vote: [() => etatPassager("jeu"), () => ({ etape: "vote", ...manche(1), ...temps(9_500), ...crew, second: false, candidats: candidats(tous.filter((i) => i !== 1)), monVote: null })],
    "vote-choisi": [() => enEntrainement(etatPassager("jeu")), () => ({ etape: "vote", ...manche(1, true), ...temps(9_500), ...clandestin, second: false, candidats: candidats(tous.filter((i) => i !== 1)), monVote: "j7" })],
    "vote-quatre": [() => etatPassager("jeu", 5), () => ({ etape: "vote", ...manche(2), ...temps(50_000), ...crew, second: false, candidats: candidats([3, 2, 4, 5], 2), monVote: "j2" })],
    revote: [() => etatPassager("jeu"), () => ({ etape: "vote", ...manche(1), ...temps(50_000), ...crew, second: true, candidats: candidats([2, 7]), monVote: null })],
    verdict: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), ...crew, elimine: { joueurId: "j2", role: "passager" as RolePassager }, egalite: false })],
    demasque: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), ...clandestin, elimine: { joueurId: "j1", role: "passager" as RolePassager }, egalite: false })],
    descends: [() => etatPassager("jeu"), () => ({ etape: "revelation", ...manche(1), ...crew, elimine: { joueurId: "j1", role: equipage }, egalite: false })],
    descendu: [() => etatPassager("jeu"), () => ({ etape: "vote", ...manche(2), ...temps(50_000), ...crew, enJeu: false, second: false, candidats: [], monVote: null })],
    chance: [() => etatPassager("jeu"), () => ({ etape: "chance", ...manche(1), ...temps(9_500), ...clandestin, passager: "j1", moi: true, maProposition: null })],
    "chance-autre": [() => etatPassager("jeu"), () => ({ etape: "chance", ...manche(1), ...temps(50_000), ...crew, passager: "j2", moi: false, maProposition: null })],
    gagne: [() => etatPassager("jeu"), () => ({ etape: "bilan", ...manche(1), ...crew, motSecret: "phare", gagnant: equipage, raison: "Tom est démasqué et se trompe de mot\u00a0: l’équipage gagne.", gain: 1, total: 1 })],
    perdu: [() => etatPassager("jeu"), () => ({ etape: "bilan", ...manche(3), ...crew, motSecret: "bibliothécaire", gagnant: "passager" as RolePassager, raison: "Plus que deux à bord\u00a0: Maximilienne, le passager, gagne la traversée.", gain: 0, total: 0 })],
    premier: [() => etatPassager("resultats"), () => ({ etape: "resultats", rang: 1, score: 1, issue: { gagnant: false, departage } })],
  } satisfies Record<string, [() => EtatPublic, () => VueTelephonePassagerClandestin]>).map(([nom, [etat, vue]]): [string, ScenarioTel] => [`tel-passager-${nom}`, { type: "tel", titre: `Téléphone : Passager clandestin, ${nom.replaceAll("-", " ")}`, etat, vue, prive: () => privePour({ actionAttendue: { type: "mini_jeu" } }) }]),
]);
