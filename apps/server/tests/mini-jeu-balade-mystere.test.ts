// Tests du mini-jeu « Balade ministère ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Les fonctions pures (distance, points, indices), la liste des lieux, et une partie entière dans le vrai moteur.
import { describe, expect, it } from "vitest";
import { ID_BALADE_MYSTERE, type PositionBalade, type VueTeleBaladeMystere, type VueTelephoneBaladeMystere } from "@blink/shared";
import { baladeMystere, distanceKm, pointsPour } from "../src/mini-jeux/balade-mystere.js";
import { Alea } from "../src/moteur/alea.js";
import { LIEUX_BALADE } from "../src/mini-jeux/balade-mystere-lieux.js";
import { directionSurLaCarte, indicesPour } from "../src/mini-jeux/balade-mystere-indices.js";
import { avancerJusqua, banc3 } from "./aides.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Tele<M> = Extract<VueTeleBaladeMystere, { mode: M }>;
type Resultats = Extract<VueTeleBaladeMystere, { etape: "resultats" }>;
type Devinette = Extract<VueTelephoneBaladeMystere, { etape: "devinette" }>;

/** Attend l’ouverture du chrono de la manche en cours (la vidéo se charge). */
function ouvrir(p: PartieEssai): void {
  p.jusqua(() => p.maintenant >= p.vue<{ ouvertA: number }>("j1").ouvertA, "l’ouverture de la manche");
}

/** Pose une épingle à `decalage` degrés de latitude du lieu (1 degré ≈ 111 km), en restant sur la carte. Sans « J’ai fini ». */
function poser(p: PartieEssai, id: string, decalage = 0, verrou = false): string | null {
  const lieu = p.reponse<PositionBalade>();
  const lat = lieu.lat + (lieu.lat > 0 ? -decalage : decalage);
  return p.envoyer(id, { manche: p.vue<{ manche: number }>(id).manche, lat, lon: lieu.lon, verrou });
}

/** Pose et dit « J’ai fini ». */
const finir = (p: PartieEssai, id: string, decalage = 0): string | null => poser(p, id, decalage, true);

/** Vues de la télé pendant le jeu, dans ce mode, une seule par balade. */
function vuesTele<M extends "devinette" | "revelation">(p: PartieEssai, mode: M): Tele<M>[] {
  const parManche = new Map<number, Tele<M>>();
  for (const { cible, vue } of p.vues) {
    const v = vue as VueTeleBaladeMystere;
    if (cible === "tele" && v.etape === "jeu" && v.mode === mode && !parManche.has(v.manche)) parManche.set(v.manche, v as Tele<M>);
  }
  return [...parManche.values()];
}

const enDevinette = (p: PartieEssai) => p.vue<VueTeleBaladeMystere>("tele").etape === "jeu" && p.vue<Tele<"devinette">>("tele").mode === "devinette";

/** Avance jusqu’à la dernière balade, son chargement compris. */
function jusquaDerniere(p: PartieEssai): void {
  p.jusqua(() => enDevinette(p) && p.vue<Tele<"devinette">>("tele").derniere, "la dernière balade");
}

/** Avance jusqu’à la révélation de la balade en cours. */
function jusquaRevelation(p: PartieEssai): void {
  p.jusqua(() => p.vue<Tele<"revelation">>("tele").mode === "revelation", "la révélation");
}

verifierMiniJeu<VueTelephoneBaladeMystere, PositionBalade>(baladeMystere, {
  parfait: ({ vue, reponse, maintenant }) =>
    vue.etape === "devinette" && !vue.fini && maintenant >= vue.ouvertA ? { manche: vue.manche, ...reponse, verrou: true } : null,

  regle: {
    "l’épingle la plus proche gagne la manche": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      finir(p, "j1", 20);
      finir(p, "j2", 5);
      finir(p, "j3", 0);
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", estimations: [{ joueurId: "j3", distanceKm: 0 }, { joueurId: "j2" }, { joueurId: "j1" }] });
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
    },
    "une épingle posée sans « J’ai fini » compte à la fin du temps, là où elle est restée": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1", 40);
      poser(p, "j1", 12);
      poser(p, "j1", 0);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", poses: ["j1"], finis: [], attendus: ["j1", "j2", "j3"] });
      jusquaRevelation(p);
      expect(p.vue("j1")).toMatchObject({ etape: "revelation", mien: { distanceKm: 0, points: 1000 }, total: 1000, rang: 1 });
      expect(p.vue("j2")).toMatchObject({ mien: null, total: 0 });
    },
    "« J’ai fini » se défait : la manche attend, et l’épingle bouge encore": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      finir(p, "j1", 30);
      finir(p, "j2", 30);
      expect(poser(p, "j1", 30, false)).toBeNull();
      expect(p.vue("j1")).toMatchObject({ fini: false, finis: 1, presents: 3 });
      finir(p, "j3", 30);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", finis: ["j2", "j3"], attendus: ["j1"] });
      finir(p, "j1", 0);
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", estimations: [{ joueurId: "j1", distanceKm: 0 }, {}, {}] });
    },
    "quatre balades, dans quatre pays différents, jamais celle de l’entraînement": (t) => {
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(3, { graine });
        p.finir();
        const lieux = vuesTele(p, "revelation").map((v) => v.lieu);
        expect(lieux).toHaveLength(4);
        expect(new Set(lieux.map((l) => l.pays)).size).toBe(4);
        expect(lieux.map((l) => l.ville)).not.toContain("Paris");
        expect(vuesTele(p, "devinette").map((v) => [v.manche, v.manches, v.derniere])).toEqual([[0, 4, false], [1, 4, false], [2, 4, false], [3, 4, true]]);
        expect(p.vue<Resultats>("tele").lieux).toHaveLength(4);
      }
    },
  },

  score: {
    "à l’entraînement, une seule balade : Paris, sans points doublés, en moins de 90 s": (t) => {
      const p = t.partie(4, { entrainement: true });
      const v = p.vue<Tele<"devinette">>("tele");
      expect(v).toMatchObject({ entrainement: true, manches: 1, fois: 1, derniere: false, classement: null });
      expect(LIEUX_BALADE.find((l) => l.video === v.video.id)!.ville).toBe("Paris");
      jusquaRevelation(p);
      expect(p.vue<Tele<"revelation">>("tele").prochaine).toBeNull();
      p.finir();
      expect(p.temps).toBeLessThan(90_000);
    },
    "dans la ville : 1 000 points, affichés partout": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1");
      p.couper();
      expect(p.vue<Resultats>("tele").classement[0]).toEqual({ joueurId: "j1", total: 1000, distanceTotaleKm: 0 });
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 1, total: 1000 });
    },
    "seule la dernière balade double les points": (t) => {
      const p = t.partie(3);
      const points: number[] = [];
      for (let k = 0; k < 4; k++) {
        p.jusqua(() => enDevinette(p), "une balade");
        ouvrir(p);
        poser(p, "j1");
        jusquaRevelation(p);
        points.push(p.vue<Tele<"revelation">>("tele").estimations[0]!.points);
      }
      expect(points).toEqual([1000, 1000, 1000, 2000]);
      expect(p.finir()[0]).toBe("j1");
      expect(p.vue("j1")).toMatchObject({ total: 5000 });
    },
    "le classement provisoire ne s’affiche qu’avant la dernière, avec les totaux du moment": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j2");
      expect(p.vue<Tele<"devinette">>("tele").classement).toBeNull();
      jusquaRevelation(p);
      expect(p.vue("j2")).toMatchObject({ rang: 1, total: 1000 });
      jusquaDerniere(p);
      expect(p.vue<Tele<"devinette">>("tele").classement?.[0]).toEqual({ joueurId: "j2", total: 1000 });
    },
  },

  departage: {
    "à égalité de points, la plus petite distance cumulée passe devant": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      // 0,3 degré font 33 km : tous les deux sont dans la ville, et marquent autant.
      poser(p, "j1", 0.3);
      poser(p, "j2", 0);
      expect(p.couper()).toEqual(["j2", "j1", "j3"]);
      const { classement, issue } = p.vue<Resultats>("tele");
      expect(classement.map((c) => c.total)).toEqual([1000, 1000, 0]);
      expect(issue.departage).toContain("la plus petite distance");
    },
  },

  messages: {
    "une épingle mal formée ou hors de la carte est refusée": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      const bon = { manche: 0, lat: 0, lon: 0, verrou: false };
      for (const m of [{ ...bon, lat: 120 }, { ...bon, lon: 200 }, { ...bon, lat: "x" }, { ...bon, verrou: "oui" }, { manche: 0, lat: 0, lon: 0 }, { lat: 0, lon: 0, verrou: true }, null]) {
        expect(p.envoyer("j1", m)).toBe("Message invalide.");
      }
      expect(p.vue("j1")).toMatchObject({ epingle: null });
    },
    "pendant le chargement de la vidéo, l’épingle se pose déjà mais « J’ai fini » attend": (t) => {
      const p = t.partie(3);
      expect(poser(p, "j2")).toBeNull();
      expect(finir(p, "j1")).toBe("Attends\u00A0: la balade commence.");
      expect(p.vue("j1")).toMatchObject({ etape: "devinette", fini: false, epingle: {} });
      expect(p.vue<Devinette>("j1").epingle).not.toBeNull();
      ouvrir(p);
      for (const id of p.joueurs) expect(finir(p, id)).toBeNull();
      expect(p.vue("tele")).toMatchObject({ mode: "revelation" });
    },
    "la dernière position reçue remplace les autres, et le téléphone la relit": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      for (const lat of [10, 20, 30.12345]) p.envoyer("j1", { manche: 0, lat, lon: 5, verrou: false });
      expect(p.vue<Devinette>("j1").epingle).toEqual({ lat: 30.1235, lon: 5 });
    },
    "une épingle d’une manche finie est refusée": (t) => {
      const p = t.partie(3);
      const message = { manche: 0, lat: 10, lon: 10, verrou: true };
      jusquaRevelation(p);
      expect(p.envoyer("j1", message)).toBe("Trop tard\u00A0: la manche est finie.");
      p.jusqua(() => enDevinette(p), "la balade suivante");
      expect(p.envoyer("j1", message)).toBe("Trop tard\u00A0: la manche est finie.");
      expect(p.vue("j1")).toMatchObject({ epingle: null });
    },
  },

  bots: {
    "sur quarante parties, un bot trouve parfois la région, parfois rien de proche": (t) => {
      const distances: number[] = [];
      for (let graine = 1; graine <= 40; graine++) {
        const p = t.partie(4, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const vue = v.vue as VueTelephoneBaladeMystere;
          if (v.cible !== "tele" && vue.etape === "revelation" && vue.mien) distances.push(vue.mien.distanceKm);
        }
      }
      const part = (jusqua: number) => distances.filter((d) => d < jusqua).length / distances.length;
      expect(distances.length).toBe(40 * 4 * 4); // un bot pose toujours une épingle
      expect(part(1_000)).toBeGreaterThan(0.2);
      expect(part(1_000)).toBeLessThan(0.7);
      expect(1 - part(4_000)).toBeGreaterThan(0.05);
    },
    "un bot pose, retouche parfois, puis finit ; sans la bonne réponse il vise quand même une ville": (t) => {
      const p = t.partie(3);
      const vue = p.vue<VueTelephoneBaladeMystere>("j1");
      const joueur = { id: "j1", pseudo: "Inès", avatar: "comete", couleur: "pomme", connecte: true };
      let oublis = 0;
      for (let i = 1; i <= 60; i++) {
        const etapes = [...p.module.bot.repondre({ vue, reponse: undefined, niveau: 0.5, joueur, joueurs: [], alea: new Alea(i), maintenant: p.maintenant, finJeuA: p.finJeuA })];
        const messages = etapes.map((e) => e.message as PositionBalade & { verrou: boolean });
        expect(etapes[0]!.apresMs).toBeGreaterThanOrEqual(11_000 + 8_000); // jamais avant d’avoir vu la vidéo
        expect(messages[0]!.verrou).toBe(false);
        expect(messages.filter((m) => m.verrou).length).toBeLessThanOrEqual(1);
        if (!messages.at(-1)!.verrou) oublis++;
        for (const m of messages) expect(Math.min(...LIEUX_BALADE.map((l) => distanceKm(l, m)))).toBeLessThan(450);
      }
      expect(oublis).toBeGreaterThan(0);
      expect(oublis).toBeLessThan(25);
    },
  },

  absences: {
    "le dernier attendu s’en va : la révélation arrive aussitôt": (t) => {
      const p = t.partie(4);
      ouvrir(p);
      for (const id of ["j1", "j2", "j3"]) finir(p, id, 2);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", attendus: ["j4"] });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", sansEpingle: ["j4"] });
    },
    "parti après avoir posé, son épingle reste sur la carte": (t) => {
      const p = t.partie(4);
      ouvrir(p);
      poser(p, "j4", 0);
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", poses: ["j4"], attendus: ["j1", "j2", "j3"] });
      for (const id of ["j1", "j2", "j3"]) finir(p, id, 2);
      expect(p.vue<Tele<"revelation">>("tele").estimations[0]).toMatchObject({ joueurId: "j4", distanceKm: 0 });
    },
    "un joueur parti est dernier, même s’il menait": (t) => {
      const p = t.partie(4);
      ouvrir(p);
      poser(p, "j1");
      p.deconnecter("j1");
      expect(p.finir().at(-1)).toBe("j1");
    },
  },

  reconnexion: {
    "revenu pendant la devinette, on retrouve son épingle et on la déplace encore": (t) => {
      const p = t.partie(4);
      ouvrir(p);
      p.envoyer("j2", { manche: 0, lat: 12, lon: 34, verrou: false });
      p.deconnecter("j2");
      p.reconnecter("j2");
      expect(p.vue("j2")).toMatchObject({ etape: "devinette", manche: 0, epingle: { lat: 12, lon: 34 }, fini: false });
      expect(poser(p, "j2")).toBeNull();
    },
    "revenu pendant la révélation, le compte à rebours de la télé ne repart pas de zéro": (t) => {
      const p = t.partie(4);
      p.deconnecter("j2");
      jusquaRevelation(p);
      const { finRevelationA } = p.vue<Tele<"revelation">>("tele");
      p.avancer(3_000);
      p.reconnecter("j2");
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", finRevelationA });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", mien: null, total: 0 });
    },
  },

  bornes: {
    "à 3 joueurs, les trois épingles sont sur la carte": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      for (const [i, id] of p.joueurs.entries()) finir(p, id, i);
      expect(p.vue<Tele<"revelation">>("tele").estimations).toHaveLength(3);
      expect(p.vue<Tele<"revelation">>("tele").totaux).toHaveLength(3);
    },
    "à 8 joueurs, la manche attend le huitième": (t) => {
      const p = t.partie(8);
      ouvrir(p);
      for (const id of p.joueurs.slice(0, 7)) finir(p, id, 6);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", attendus: ["j8"] });
      finir(p, "j8", 0);
      expect(p.vue<Tele<"revelation">>("tele").estimations.map((e) => e.joueurId)[0]).toBe("j8");
      expect(p.couper()).toHaveLength(8);
    },
  },

  temps: {
    "personne ne touche à rien : 11 s de chargement, 90 s pour poser, 10 s de révélation, et le jeu finit de lui-même": (t) => {
      const p = t.partie(3);
      const { ouvertA, finMancheA, chargementMs, devinetteMs } = p.vue<Tele<"devinette">>("tele");
      expect([ouvertA - p.maintenant, finMancheA - p.maintenant]).toEqual([11_000, 101_000]);
      expect([chargementMs, devinetteMs]).toEqual([11_000, 90_000]);
      jusquaRevelation(p);
      expect(p.vue<Tele<"revelation">>("tele").finRevelationA - p.maintenant).toBe(10_000);
      p.finir();
      expect(p.maintenant).toBeLessThan(p.finJeuA);
    },
    "tout le monde a fini : la manche s’arrête aussitôt": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      const debut = p.maintenant;
      for (const id of p.joueurs) finir(p, id, 1);
      expect(p.vue("tele")).toMatchObject({ mode: "revelation" });
      expect(p.maintenant).toBe(debut);
    },
    "un indice à 35 s, un second à 60 s, à la télé comme sur les téléphones": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      const nombre = () => ["tele", "j1", "j3"].map((c) => p.vue<{ indices: string[] }>(c).indices.length);
      p.avancer(34_000);
      expect(nombre()).toEqual([0, 0, 0]);
      p.avancer(2_000);
      expect(nombre()).toEqual([1, 1, 1]);
      p.avancer(25_000);
      expect(nombre()).toEqual([2, 2, 2]);
      expect(p.vue<Tele<"devinette">>("tele").secours).toEqual(p.vue<Devinette>("j1").indices);
    },
    "la vidéo suivante est annoncée à la télé dès la révélation, et jamais aux téléphones": (t) => {
      const p = t.partie(3);
      for (let i = 0; i < 3; i++) {
        jusquaRevelation(p);
        const { prochaine, finRevelationA } = p.vue<Tele<"revelation">>("tele");
        expect(prochaine).not.toBeNull();
        for (const id of ["j1", "j2", "j3"]) expect(JSON.stringify(p.vue(id))).not.toContain(prochaine!.id);
        p.jusqua(() => enDevinette(p), "la balade suivante");
        const suivante = p.vue<Tele<"devinette">>("tele");
        expect({ ...suivante.video, son: suivante.son }).toEqual(prochaine);
        expect(suivante.ouvertA - finRevelationA).toBe(5_000);
      }
      jusquaRevelation(p);
      expect(p.vue<Tele<"revelation">>("tele").prochaine).toBeNull();
    },
    "phase raccourcie par le moteur : le chrono de la manche s’arrête à la vraie fin": (t) => {
      const p = t.partie(3, { dureeJeuMs: 25_000 });
      expect(p.vue<Tele<"devinette">>("tele").finMancheA - p.maintenant).toBe(25_000);
      expect(p.vue<{ finMancheA: number }>("j1").finMancheA - p.maintenant).toBe(25_000);
    },
  },

  secret: {
    "avant la révélation, aucun téléphone ne reçoit le lieu ni la vidéo, et les indices attendent leur heure": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      const { video, secours } = p.vue<Tele<"devinette">>("tele");
      const lieu = LIEUX_BALADE.find((l) => l.video === video.id)!;
      const devinettes = p.vues.filter((v) => v.cible !== "tele" && v.sousPhase === "jeu").map((v) => JSON.stringify(v.vue));
      expect(devinettes.length).toBeGreaterThan(0);
      for (const v of devinettes) for (const secret of [lieu.ville, lieu.pays, lieu.video, String(lieu.lat), String(lieu.lon), ...secours]) expect(v).not.toContain(secret);
    },
    "la télé dit qui a posé son épingle, jamais où": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      p.envoyer("j1", { manche: 0, lat: 12.3456, lon: 65.4321, verrou: true });
      expect(p.vue("tele")).toMatchObject({ poses: ["j1"], finis: ["j1"], attendus: ["j2", "j3"] });
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toMatch(/12\.3456|65\.4321/);
    },
  },

  rendu: {
    "télé pendant la devinette : quelle balade, qui a fini, et qui a posé": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      finir(p, "j2", 3);
      poser(p, "j3", 3);
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Balade\u00a01 sur 4");
      expect(ecran).toMatch(/a fini[^]*épingle posée|épingle posée[^]*a fini/);
      expect(ecran).toContain("cherche");
    },
    "téléphone : la carte tout de suite, l’épingle comptée, puis « J’ai fini » qui se défait": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      expect(await p.ecran("j1")).toMatch(/À toi[^]*Pose ton épingle sur la carte[^]*J’ai fini/);
      poser(p, "j1", 3);
      expect(await p.ecran("j1")).toContain("Ton épingle compte déjà.");
      finir(p, "j1", 3);
      expect(await p.ecran("j1")).toMatch(/On attend les autres[^]*Déplacer mon épingle/);
    },
    "révélation : la ville, les distances, et ceux qui n’ont rien posé": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1", 0);
      jusquaRevelation(p);
      const v = p.vue<Tele<"revelation">>("tele");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain(v.lieu.ville);
      expect(ecran).toContain("0\u00a0km");
      expect(ecran).toMatch(/Sans épingle/);
      expect(await p.ecran("j2")).toContain("Tu n’as pas posé d’épingle.");
    },
    "avant la dernière balade, le classement provisoire et les points doubles": async (t) => {
      const p = t.partie(3);
      jusquaDerniere(p);
      expect(await p.ecran("tele")).toMatch(/Avant la dernière balade[^]*points doubles/);
      expect(await p.ecran("j1")).toContain("points doubles");
    },
    "résultats : le total de chacun et l’épingle la plus proche": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1");
      p.couper();
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("1\u00a0000\u00a0pts");
      expect(ecran).toContain(`à 0\u00a0km de ${p.vue<Resultats>("tele").lieux[0]!.ville}`);
    },
  },
});

describe("Balade ministère : distance et points", () => {
  it("mesure la distance Paris–Londres à environ 344 km", () => {
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeGreaterThan(335);
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeLessThan(350);
  });

  it("donne 1 000 points dans la ville, moins en s’éloignant, et jamais zéro pour une épingle posée", () => {
    expect([0, 50, 100, 1_000, 5_000, 10_000].map((d) => pointsPour(d))).toEqual([1000, 1000, 984, 742, 232, 84]);
    expect(pointsPour(20_015)).toBeGreaterThanOrEqual(50);
    for (let d = 0; d < 20_000; d += 100) expect(pointsPour(d + 100)).toBeLessThanOrEqual(pointsPour(d));
  });

  it("vérifie la liste des lieux : coordonnées valides, vidéos uniques, durée de plus de 20 minutes", () => {
    expect(LIEUX_BALADE.length).toBeGreaterThanOrEqual(30);
    expect(new Set(LIEUX_BALADE.map((l) => l.video)).size).toBe(LIEUX_BALADE.length);
    for (const l of LIEUX_BALADE) {
      expect(Math.abs(l.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(l.lon)).toBeLessThanOrEqual(180);
      expect(l.dureeS).toBeGreaterThanOrEqual(1200);
    }
  });
});

describe("Balade ministère : indices de secours", () => {
  it("donne deux phrases par lieu, sans la ville ni le pays, à 500 km au moins de chaque repère", () => {
    for (const l of LIEUX_BALADE) {
      const indices = indicesPour(l);
      expect(indices, l.ville).toHaveLength(2);
      for (const phrase of indices) {
        expect(phrase).toMatch(/^À [\d\u202f]+\u00a0km (au|à l’)/);
        expect(phrase, l.ville).not.toContain(l.ville);
        expect(phrase, l.ville).not.toContain(l.pays);
        expect(Number(phrase.match(/[\d\u202f]+/)![0].replace(/\u202f/g, ""))).toBeGreaterThanOrEqual(500);
      }
    }
  });

  it("donne la direction telle qu’on la lit sur la carte du monde", () => {
    const paris = { lat: 48.86, lon: 2.35 };
    expect(directionSurLaCarte(paris, { lat: 40.42, lon: -3.7 })).toBe("au sud-ouest");
    expect(directionSurLaCarte(paris, { lat: 48.2, lon: 116 })).toBe("à l’est");
  });
});

describe("Balade ministère dans une vraie partie (moteur, plateau, récompenses)", () => {
  it("tirée par le moteur, jouée jusqu’au bout, elle désigne le gagnant des récompenses", () => {
    const avant = process.env["BLINK_MINI_JEU"];
    process.env["BLINK_MINI_JEU"] = ID_BALADE_MYSTERE;
    try {
      const banc = banc3();
      const p = banc.partie;
      avancerJusqua(banc, () => p.s.phase === "mini_jeu" && p.s.sousPhase === "jeu");
      expect(p.s.miniJeu?.id).toBe(ID_BALADE_MYSTERE);

      // À chaque manche ouverte : j1 vise juste, j2 à côté, j3 loin. Le lieu se lit dans la vidéo que montre la télé.
      const joues = new Set<number>();
      avancerJusqua(banc, () => {
        const derniere = [...banc.rec.vues].reverse().find((v) => v.cible === "tele")?.vue as VueTeleBaladeMystere | undefined;
        if (derniere?.etape === "jeu" && derniere.mode === "devinette" && !joues.has(derniere.manche) && banc.horloge.maintenant() >= derniere.ouvertA) {
          joues.add(derniere.manche);
          const lieu = LIEUX_BALADE.find((l) => l.video === derniere.video.id)!;
          p.envoyerMiniJeu("j1", { manche: derniere.manche, lat: lieu.lat, lon: lieu.lon, verrou: true });
          p.envoyerMiniJeu("j2", { manche: derniere.manche, lat: lieu.lat + 2, lon: lieu.lon, verrou: true });
          p.envoyerMiniJeu("j3", { manche: derniere.manche, lat: -lieu.lat, lon: lieu.lon > 0 ? lieu.lon - 180 : lieu.lon + 180, verrou: true });
        }
        return p.s.phase !== "mini_jeu";
      });

      expect(joues.size).toBe(4);
      expect(banc.rec.erreurs).toEqual([]);
      expect(p.s.recompenses?.gagnant).toBe("j1");
      // Pendant les devinettes, aucun téléphone ne reçoit le lieu.
      let devinettes = 0;
      for (const v of banc.rec.vues) {
        if (v.cible === "tele" || (v.vue as { etape?: string }).etape !== "devinette") continue;
        devinettes++;
        expect(JSON.stringify({ ...(v.vue as object), epingle: null })).not.toMatch(/ville|lat"|video/);
      }
      expect(devinettes).toBeGreaterThanOrEqual(12);
    } finally {
      if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
      else process.env["BLINK_MINI_JEU"] = avant;
    }
  });
});
