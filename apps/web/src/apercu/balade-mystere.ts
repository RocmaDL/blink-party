// Vues d’exemple de « Balade ministère » pour /apercu, sans vidéo : le lecteur n’est jamais chargé. La télé d’un bout à l’autre, et les
// moments du téléphone que le jeu ne montre qu’un instant.
import type { EtatPublic, VueTeleBaladeMystere, VueTelephoneBaladeMystere } from "@blink/shared";
import { etatBlind } from "./blind-test";
import { enEntrainement, privePour } from "./fixtures";
import type { ScenarioTel, ScenarioTele } from "./scenarios";
import { vueBalade } from "./un-ecran-a-la-fois";

type Tele<M> = Extract<VueTeleBaladeMystere, { mode: M }>;

const REGLE = "Une vidéo se promène quelque part. Devine où, et pose ton épingle sur la carte.";
const etat = (sous: "intro" | "jeu" | "resultats", n = 8): EtatPublic => {
  const e = etatBlind(sous, n);
  return { ...e, miniJeu: e.miniJeu && { ...e.miniJeu, id: "balade-mystere", nom: "Balade ministère", regle: REGLE } };
};
const ids = Array.from({ length: 8 }, (_, i) => `j${i + 1}`);
const tour = { manche: 0, manches: 4, fois: 1, derniere: false, entrainement: false } as const;
const dernier = { manche: 3, fois: 2, derniere: true } as const;
const essai = { manche: 0, manches: 1, entrainement: true } as const;
const totaux = ids.map((joueurId, i) => ({ joueurId, total: 2_640 - i * 290 }));

/** `depuis` : temps écoulé depuis le lever du rideau, négatif pendant le chargement. */
const devinette = (depuis: number, de: Partial<Tele<"devinette">> = {}): Tele<"devinette"> => {
  const ouvertA = Date.now() - depuis;
  return { etape: "jeu", mode: "devinette", ...tour, video: { id: "", debut: 0 }, son: false, ouvertA, finMancheA: ouvertA + 90_000, chargementMs: 11_000, devinetteMs: 90_000, poses: [], finis: [], attendus: ids, indices: [], secours: ["À 1 450 km au sud-est de Paris", "Italie"], classement: null, ...de };
};
const LIEUX = {
  rome: { ville: "Rome", pays: "Italie", lat: 41.9028, lon: 12.4964, chaine: "Roma Walks | Roma Walking Tours" },
  carthagene: { ville: "Carthagène des Indes", pays: "Colombie", lat: 10.4236, lon: -75.5478, chaine: "Wonderful World | Warsaw Walking Tours 4K" },
  dubai: { ville: "Dubaï", pays: "Émirats arabes unis", lat: 25.1972, lon: 55.2744, chaine: "Walk With Me" },
};
const poser = (points: readonly (readonly [lat: number, lon: number, distanceKm: number, points: number])[]) => points.map(([lat, lon, distanceKm, p], i) => ({ joueurId: ids[(i * 3) % 8]!, lat, lon, distanceKm, points: p }));
const revelation = (lieu: keyof typeof LIEUX, estimations: Tele<"revelation">["estimations"], de: Partial<Tele<"revelation">> = {}): Tele<"revelation"> => ({
  etape: "jeu", mode: "revelation", ...tour, prochaine: null, lieu: LIEUX[lieu], estimations, sansEpingle: ids.filter((id) => !estimations.some((e) => e.joueurId === id)), totaux, finRevelationA: Date.now() + 10_000, ...de,
});
const MONDE = poser([[43.77, 11.25, 231, 962], [37.98, 23.73, 1_052, 731], [48.85, 2.35, 1_106, 720], [38.71, -9.14, 1_864, 580], [30.04, 31.23, 2_134, 536], [40.76, -73.98, 6_889, 123], [-22.9, -43.17, 9_180, 63], [-33.87, 151.2, 16_320, 50]]);
const EUROPE = poser([[41.9, 12.5, 0, 1_000], [41.95, 12.6, 9, 998], [43.77, 11.25, 231, 962], [45.46, 9.19, 477, 919], [40.85, 14.27, 189, 969], [48.85, 2.35, 1_106, 720]]).sort((a, b) => a.distanceKm - b.distanceKm);
const DEPARTAGE = "En cas d’égalité, la plus petite distance cumulée, puis un tirage au sort.";
const PERSONNE = "Personne n’a posé d’épingle\u00a0: rangs tirés au sort.";
const resultats = (total: (i: number) => number, issue: Extract<VueTeleBaladeMystere, { etape: "resultats" }>["issue"]): VueTeleBaladeMystere => ({
  etape: "resultats", classement: ids.map((joueurId, i) => ({ joueurId, total: total(i), distanceTotaleKm: 2_000 + i * 900 })), issue, lieux: [{ ville: "Rome", pays: "Italie" }], meilleure: issue.gagnant || issue.departage === DEPARTAGE ? { joueurId: "j3", distanceKm: 12, ville: "Rome" } : null,
});

const revele = (de: Partial<Extract<VueTelephoneBaladeMystere, { etape: "revelation" }>> = {}): VueTelephoneBaladeMystere => ({ etape: "revelation", ...tour, lieu: LIEUX.rome, mien: { joueurId: "j1", lat: 43.77, lon: 11.25, distanceKm: 231, points: 962 }, total: 2_640, rang: 2, ...de });
const PEKIN = { joueurId: "j1", lat: 39.9, lon: 116.4, distanceKm: 14_890, points: 50 };

export const scenariosBalade: Record<string, ScenarioTele | ScenarioTel> = Object.fromEntries([
  ...Object.entries({
    intro: [() => etat("intro"), () => ({ etape: "intro", regle: REGLE, rappel: false })],
    rideau: [() => etat("jeu"), () => devinette(-9_000, { poses: ["j3"] })],
    // Sans vidéo, la télé finit toujours par montrer les indices : c’est aussi l’écran de secours.
    secours: [() => etat("jeu"), () => devinette(20_000, { poses: ["j1", "j3", "j4", "j6"], finis: ["j3", "j6"], attendus: ["j1", "j2", "j4", "j5", "j7", "j8"] })],
    provisoire: [() => etat("jeu"), () => devinette(-4_500, { ...dernier, classement: totaux })],
    essai: [() => enEntrainement(etat("jeu", 4), ["j1"]), () => devinette(-9_000, { ...essai, attendus: ids.slice(0, 4) })],
    revelation: [() => etat("jeu"), () => revelation("rome", MONDE)],
    "revelation-serree": [() => etat("jeu"), () => revelation("rome", EUROPE)],
    "revelation-longue": [() => etat("jeu", 3), () => revelation("carthagene", poser([[-12.05, -77.04, 2_510, 484], [51.5, -0.12, 8_220, 86]]).map((e, i) => ({ ...e, joueurId: ids[i]! })), { sansEpingle: ["j3"], ...dernier })],
    "revelation-pays": [() => etat("jeu", 5), () => revelation("dubai", poser([[24.45, 54.38, 121, 980]]), { sansEpingle: ["j2", "j3", "j4", "j5"] })],
    "revelation-personne": [() => etat("jeu", 4), () => revelation("rome", [], { sansEpingle: ids.slice(0, 4) })],
    "essai-revelation": [() => enEntrainement(etat("jeu", 4), []), () => revelation("rome", MONDE.slice(0, 4).map((e, i) => ({ ...e, joueurId: ids[i]! })), { ...essai, sansEpingle: [] })],
    resultats: [() => etat("resultats"), () => resultats((i) => 3_420 - i * 380, { gagnant: true, departage: null })],
    egalite: [() => etat("resultats"), () => resultats((i) => (i < 2 ? 3_420 : 3_000 - i * 300), { gagnant: true, departage: DEPARTAGE })],
    personne: [() => etat("resultats"), () => resultats(() => 0, { gagnant: false, departage: PERSONNE })],
  } satisfies Record<string, [() => EtatPublic, () => VueTeleBaladeMystere]>).map(([nom, [e, vue]]): [string, ScenarioTele] => [`tele-balade-${nom}`, { type: "tele", titre: `Télé : Balade ministère, ${nom.replaceAll("-", " ")}`, etat: e, vue }]),
  ...Object.entries({
    intro: [() => etat("intro"), () => ({ etape: "intro", regle: REGLE })],
    fini: [() => etat("jeu"), () => vueBalade(30_000, { epingle: { lat: 41.9, lon: 12.5 }, fini: true, finis: 3 })],
    doubles: [() => etat("jeu"), () => vueBalade(-4_500, { ...dernier })],
    "indice-long": [() => etat("jeu"), () => vueBalade(84_000, { indices: ["À 1 450 km au sud-est de Paris", "À 10 050 km au sud-ouest de Rio de Janeiro"] })],
    "essai-pose": [() => enEntrainement(etat("jeu")), () => vueBalade(12_000, { ...essai, epingle: { lat: 41.9, lon: 12.5 } })],
    revelation: [() => etat("jeu"), () => revele()],
    "revelation-loin": [() => etat("jeu"), () => revele({ ...dernier, lieu: LIEUX.carthagene, mien: PEKIN, rang: 8 })],
    "revelation-sans": [() => etat("jeu"), () => revele({ mien: null })],
    "essai-revelation": [() => enEntrainement(etat("jeu")), () => revele({ ...essai })],
    resultats: [() => etat("resultats"), () => ({ etape: "resultats", rang: 2, total: 2_640, issue: { gagnant: true, departage: DEPARTAGE } })],
    personne: [() => etat("resultats"), () => ({ etape: "resultats", rang: 3, total: 0, issue: { gagnant: false, departage: PERSONNE } })],
  } satisfies Record<string, [() => EtatPublic, () => VueTelephoneBaladeMystere]>).map(([nom, [e, vue]]): [string, ScenarioTel] => [`tel-balade-${nom}`, { type: "tel", titre: `Téléphone : Balade ministère, ${nom.replaceAll("-", " ")}`, etat: e, vue, prive: () => privePour({ actionAttendue: { type: "mini_jeu" } }) }]),
]);
