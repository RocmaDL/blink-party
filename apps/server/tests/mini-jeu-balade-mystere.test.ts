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

/** Attend l’ouverture du chrono de la manche en cours (la vidéo se charge). */
function ouvrir(p: PartieEssai): void {
  p.jusqua(() => p.maintenant >= p.vue<{ ouvertA: number }>("j1").ouvertA, "l’ouverture de la manche");
}

/** Pose une épingle à `decalage` degrés de latitude du lieu (1 degré ≈ 111 km), en restant sur la carte. */
function poser(p: PartieEssai, id: string, decalage = 0): string | null {
  const lieu = p.reponse<PositionBalade>();
  const lat = lieu.lat + (lieu.lat > 0 ? -decalage : decalage);
  return p.envoyer(id, { manche: p.vue<{ manche: number }>(id).manche, lat, lon: lieu.lon });
}

/** Vues de la télé pendant le jeu, dans ce mode, une seule par balade. */
function vuesTele<M extends "devinette" | "revelation">(p: PartieEssai, mode: M): Tele<M>[] {
  const parManche = new Map<number, Tele<M>>();
  for (const { cible, vue } of p.vues) {
    const v = vue as VueTeleBaladeMystere;
    if (cible === "tele" && v.etape === "jeu" && v.mode === mode && !parManche.has(v.manche)) parManche.set(v.manche, v as Tele<M>);
  }
  return [...parManche.values()];
}

/** Avance jusqu’à la première balade de cette série, chrono ouvert. */
function jusquaSerie(p: PartieEssai, serie: Tele<"devinette">["serie"]): void {
  p.jusqua(() => { const v = p.vue<VueTeleBaladeMystere>("tele"); return v.etape === "jeu" && v.mode === "devinette" && v.serie === serie; }, `la série « ${serie} »`);
}

verifierMiniJeu<VueTelephoneBaladeMystere, PositionBalade>(baladeMystere, {
  parfait: ({ vue, reponse, maintenant }) =>
    vue.etape === "devinette" && vue.envoye === null && maintenant >= vue.ouvertA ? { manche: vue.manche, ...reponse } : null,

  regle: {
    "l’épingle la plus proche gagne la manche": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1", 20);
      poser(p, "j2", 5);
      poser(p, "j3", 0);
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", estimations: [{ joueurId: "j3", distanceKm: 0 }, { joueurId: "j2" }, { joueurId: "j1" }] });
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
    },
    "à distance égale, l’épingle posée tôt rapporte un peu plus": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j2", 3);
      p.avancer(16_000);
      poser(p, "j1", 3);
      p.finDeQuestion("j3");
      const { estimations } = p.vue<Tele<"revelation">>("tele");
      const [j1, j2] = ["j1", "j2"].map((id) => estimations.find((e) => e.joueurId === id)!);
      expect(j2!.points).toBeGreaterThan(j1!.points);
      expect(j2!.points / j1!.points).toBeLessThan(1.1);
    },
    "trois temps : première série, seconde série, une seule dernière balade, puis les résultats": (t) => {
      const p = t.partie(3);
      p.finir();
      const series = vuesTele(p, "devinette").map((v) => v.serie);
      expect([...new Set(series)]).toEqual(["premiere", "double", "finale"]);
      expect(series.filter((s) => s === "finale")).toHaveLength(1);
      expect(series.at(-1)).toBe("finale");
      expect(p.vue<Resultats>("tele").lieux).toHaveLength(series.length);
    },
    "aucun lieu ne revient et le pays change à chaque balade, même quand tout le monde pose aussitôt": (t) => {
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(3, { graine });
        for (;;) {
          p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "une balade ou la fin");
          if (p.etat.sousPhase !== "jeu") break;
          ouvrir(p);
          for (const id of p.joueurs) expect(poser(p, id, 1)).toBeNull();
          p.jusqua(() => p.question("j1") === null, "la révélation");
        }
        const lieux = vuesTele(p, "revelation").map((v) => v.lieu);
        expect(lieux.length).toBeGreaterThanOrEqual(20);
        expect(new Set(lieux.map((l) => l.ville)).size).toBe(lieux.length);
        lieux.forEach((l, i) => expect(l.pays).not.toBe(lieux[i - 1]?.pays));
      }
    },
  },

  score: {
    "pile dessus dès l’ouverture : 1 100 points, affichés partout": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1");
      p.couper();
      expect(p.vue<Resultats>("tele").classement[0]).toEqual({ joueurId: "j1", total: 1100, distanceTotaleKm: 0 });
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 1, total: 1100 });
    },
    "les points doublent à la seconde série et triplent à la dernière balade": (t) => {
      const p = t.partie(3);
      const points: number[] = [];
      for (const serie of ["double", "finale"] as const) {
        jusquaSerie(p, serie);
        ouvrir(p);
        poser(p, "j1");
        p.finDeQuestion("j2");
        points.push(p.vue<Tele<"revelation">>("tele").estimations[0]!.points);
      }
      expect(points).toEqual([2200, 3300]);
      expect(p.finir()[0]).toBe("j1");
      expect(p.vue("j1")).toMatchObject({ total: 5500 });
    },
    "le classement provisoire donne les totaux du moment, et chacun lit son rang": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j2");
      expect(p.vue<Tele<"devinette">>("tele").classement).toBeNull();
      jusquaSerie(p, "double");
      expect(p.vue<Tele<"devinette">>("tele").classement?.[0]).toEqual({ joueurId: "j2", total: 1100 });
      expect(p.vue("j2")).toMatchObject({ rang: 1 });
    },
    "le total additionne les manches": (t) => {
      const p = t.partie(3);
      const points: number[] = [];
      for (let k = 0; k < 2; k++) {
        p.jusquaQuestion();
        ouvrir(p);
        poser(p, "j2", 4 + k);
        p.finDeQuestion("j1");
        points.push(p.vue<Tele<"revelation">>("tele").estimations[0]!.points);
      }
      expect(points[0]).toBeGreaterThan(points[1]!);
      p.couper();
      expect(p.vue("j2")).toMatchObject({ rang: 1, total: points[0]! + points[1]! });
    },
  },

  departage: {
    "à égalité de points, la plus petite distance cumulée passe devant": (t) => {
      const p = t.partie(3);
      // Personne ne marque : j1 et j2 ne posent rien, j3 vise près de l’antipode (0 point, mais moins loin que « rien »).
      for (;;) {
        p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "une balade ou la fin");
        if (p.etat.sousPhase !== "jeu") break;
        ouvrir(p);
        const { lat, lon } = p.reponse<PositionBalade>();
        p.envoyer("j3", { manche: p.vue<{ manche: number }>("j3").manche, lat: -lat + (lat > 0 ? 5 : -5), lon: lon > 0 ? lon - 180 : lon + 180 });
        p.finDeQuestion("j1");
      }
      expect(p.finir()[0]).toBe("j3");
      expect(p.vue<Resultats>("tele").classement.map((c) => c.total)).toEqual([0, 0, 0]);
    },
  },

  messages: {
    "une épingle mal formée ou hors de la carte est refusée": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      for (const m of [{ manche: 0, lat: 120, lon: 0 }, { manche: 0, lat: 0, lon: 200 }, { manche: 0, lat: "x", lon: 0 }, { lat: 0, lon: 0 }, null]) {
        expect(p.envoyer("j1", m)).toBe("Message invalide.");
      }
      expect(p.vue("j1")).toMatchObject({ envoye: null });
    },
    "pendant le chargement de la vidéo, l’épingle est refusée et reste à poser": (t) => {
      const p = t.partie(3);
      expect(poser(p, "j1")).toBe("Attends\u00A0: la balade commence.");
      expect(p.vue("j1")).toMatchObject({ etape: "devinette", envoye: null });
      ouvrir(p);
      expect(poser(p, "j1")).toBeNull();
    },
    "la première épingle est gardée, la deuxième refusée": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1", 0);
      expect(poser(p, "j1", 30)).toBe("Ton épingle est déjà posée.");
      p.finDeQuestion("j2");
      expect(p.vue("j1")).toMatchObject({ mien: { distanceKm: 0 } });
    },
    "une épingle d’une manche finie est refusée": (t) => {
      const p = t.partie(3);
      const message = { manche: 0, lat: 10, lon: 10 };
      p.finDeQuestion();
      expect(p.envoyer("j1", message)).toBe("Trop tard\u00A0: la manche est finie.");
      p.jusquaQuestion();
      expect(p.envoyer("j1", message)).toBe("Trop tard\u00A0: la manche est finie.");
    },
  },

  bots: {
    "sur vingt parties, un bot trouve parfois la région, parfois rien de proche": (t) => {
      const distances: number[] = [];
      for (let graine = 1; graine <= 20; graine++) {
        const p = t.partie(4, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const vue = v.vue as VueTelephoneBaladeMystere;
          if (v.cible !== "tele" && vue.etape === "revelation" && vue.mien) distances.push(vue.mien.distanceKm);
        }
      }
      const part = (jusqua: number) => distances.filter((d) => d < jusqua).length / distances.length;
      expect(distances.length).toBeGreaterThanOrEqual(20 * 4 * 8);
      expect(part(1_000)).toBeGreaterThan(0.2);
      expect(part(1_000)).toBeLessThan(0.7);
      expect(1 - part(4_000)).toBeGreaterThan(0.05);
    },
    "sans la bonne réponse, un bot vise quand même une ville de la terre ferme": (t) => {
      const p = t.partie(3);
      const vue = p.vue<VueTelephoneBaladeMystere>("j1");
      const joueur = { id: "j1", pseudo: "Inès", avatar: "comete", couleur: "pomme", connecte: true };
      for (let i = 1; i <= 20; i++) {
        const [etape] = [...p.module.bot.repondre({ vue, reponse: undefined, niveau: 0.5, joueur, joueurs: [], alea: new Alea(i), maintenant: p.maintenant, finJeuA: p.finJeuA })];
        const vise = etape!.message as PositionBalade;
        expect(Math.min(...LIEUX_BALADE.map((l) => distanceKm(l, vise)))).toBeLessThan(400);
        expect(etape!.apresMs).toBeGreaterThan(8_000);
      }
    },
  },

  absences: {
    "le dernier attendu s’en va : la révélation arrive aussitôt": (t) => {
      const p = t.partie(4);
      ouvrir(p);
      for (const id of ["j1", "j2", "j3"]) poser(p, id, 2);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", attendus: ["j4"] });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ mode: "revelation", sansEpingle: ["j4"] });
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
    "revenu pendant la devinette, on pose encore son épingle": (t) => {
      const p = t.partie(4);
      p.deconnecter("j2");
      ouvrir(p);
      p.reconnecter("j2");
      expect(p.vue("j2")).toMatchObject({ etape: "devinette", manche: 0, envoye: null });
      expect(poser(p, "j2")).toBeNull();
      expect(p.vue("tele")).toMatchObject({ repondus: ["j2"] });
    },
    "revenu pendant la révélation, le compte à rebours de la télé ne repart pas de zéro": (t) => {
      const p = t.partie(4);
      p.deconnecter("j2");
      p.finDeQuestion("j1");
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
      for (const [i, id] of p.joueurs.entries()) poser(p, id, i);
      expect(p.vue<Tele<"revelation">>("tele").estimations).toHaveLength(3);
      expect(p.vue<Tele<"revelation">>("tele").totaux).toHaveLength(3);
    },
    "à 8 joueurs, la manche attend le huitième": (t) => {
      const p = t.partie(8);
      ouvrir(p);
      for (const id of p.joueurs.slice(0, 7)) poser(p, id, 6);
      expect(p.vue("tele")).toMatchObject({ mode: "devinette", attendus: ["j8"] });
      poser(p, "j8", 0);
      expect(p.vue<Tele<"revelation">>("tele").estimations.map((e) => e.joueurId)[0]).toBe("j8");
      expect(p.couper()).toHaveLength(8);
    },
  },

  temps: {
    "personne ne pose rien : 11 s avant la première balade, 32 s pour poser, 7 s de révélation, et la partie dure ses 5 minutes": (t) => {
      const p = t.partie(3);
      const { ouvertA, finMancheA } = p.vue<Tele<"devinette">>("tele");
      expect([ouvertA - p.maintenant, finMancheA - p.maintenant]).toEqual([11_000, 43_000]);
      p.finDeQuestion();
      expect(p.vue<Tele<"revelation">>("tele").finRevelationA - p.maintenant).toBe(7_000);
      p.finir();
      expect(p.temps).toBeGreaterThanOrEqual(300_000);
      expect(p.maintenant).toBeLessThan(p.finJeuA);
    },
    "la vidéo suivante est annoncée à la télé dès la révélation, 8 s de chargement en plus, et jamais aux téléphones": (t) => {
      const p = t.partie(3);
      for (let i = 0; i < 3; i++) {
        p.finDeQuestion();
        const { prochaine, finRevelationA } = p.vue<Tele<"revelation">>("tele");
        expect(prochaine).not.toBeNull();
        for (const id of ["j1", "j2", "j3"]) expect(JSON.stringify(p.vue(id))).not.toContain(prochaine!.id);
        p.finDeQuestion();
        const suivante = p.vue<Tele<"devinette">>("tele");
        expect({ ...suivante.video, son: suivante.son }).toEqual(prochaine);
        expect(suivante.ouvertA - finRevelationA).toBe(8_000);
      }
      jusquaSerie(p, "finale");
      p.finDeQuestion();
      expect(p.vue<Tele<"revelation">>("tele").prochaine).toBeNull();
    },
    "la seconde série laisse 24 s, la dernière balade 32 s": (t) => {
      const p = t.partie(3);
      for (const [serie, ms] of [["double", 24_000], ["finale", 32_000]] as const) {
        jusquaSerie(p, serie);
        const v = p.vue<Tele<"devinette">>("tele");
        expect(v.finMancheA - v.ouvertA).toBe(ms);
        expect(p.vue<{ finMancheA: number }>("j1").finMancheA).toBe(v.finMancheA);
      }
    },
    "phase raccourcie par le moteur : le chrono de la manche s’arrête à la vraie fin": (t) => {
      const p = t.partie(3, { dureeJeuMs: 25_000 });
      expect(p.vue<Tele<"devinette">>("tele").finMancheA - p.maintenant).toBe(25_000);
      expect(p.vue<{ finMancheA: number }>("j1").finMancheA - p.maintenant).toBe(25_000);
    },
  },

  secret: {
    "avant la révélation, aucun téléphone ne reçoit le lieu, la vidéo ni les indices": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      const lieu = LIEUX_BALADE.find((l) => l.video === p.vue<Tele<"devinette">>("tele").video.id)!;
      const devinettes = p.vues.filter((v) => v.cible !== "tele" && v.sousPhase === "jeu").map((v) => JSON.stringify(v.vue));
      expect(devinettes.length).toBeGreaterThan(0);
      for (const v of devinettes) for (const secret of [lieu.ville, lieu.pays, lieu.video, String(lieu.lat), String(lieu.lon), "indices"]) expect(v).not.toContain(secret);
    },
    "la télé dit qui a posé son épingle, jamais où": (t) => {
      const p = t.partie(3);
      ouvrir(p);
      p.envoyer("j1", { manche: 0, lat: 12.3456, lon: 65.4321 });
      expect(p.vue("tele")).toMatchObject({ repondus: ["j1"], attendus: ["j2", "j3"] });
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toMatch(/12\.3456|65\.4321/);
    },
  },

  rendu: {
    "télé pendant la devinette : la manche, et qui a posé son épingle": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j2", 3);
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Balade\u00a01");
      expect(ecran).toContain("a posé son épingle");
      expect(ecran).toContain("cherche");
    },
    "téléphone : la télé d’abord, puis l’épingle envoyée": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      expect(await p.ecran("j1")).toMatch(/Regarde la télé[^]*Ouvrir la carte/);
      poser(p, "j1", 3);
      expect(await p.ecran("j1")).toContain("Envoyé");
    },
    "révélation : la ville, les distances, et ceux qui n’ont rien posé": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1", 0);
      p.finDeQuestion("j2");
      const v = p.vue<Tele<"revelation">>("tele");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain(v.lieu.ville);
      expect(ecran).toContain("0\u00a0km");
      expect(ecran).toMatch(/Sans épingle/);
      expect(await p.ecran("j2")).toContain("Tu n’as pas posé d’épingle.");
    },
    "entre deux séries, le classement provisoire et ce que vaut la suite": async (t) => {
      const p = t.partie(3);
      jusquaSerie(p, "double");
      expect(await p.ecran("tele")).toContain("Seconde série\u00a0: points doubles, 24\u00a0secondes par balade.");
      expect(await p.ecran("j1")).toContain("points doubles");
      jusquaSerie(p, "finale");
      expect(await p.ecran("tele")).toContain("Une dernière balade, points triples.");
      expect(await p.ecran("j1")).toContain("Dernière balade, points triples");
    },
    "résultats : le total de chacun et l’épingle la plus proche": async (t) => {
      const p = t.partie(3);
      ouvrir(p);
      poser(p, "j1");
      p.couper();
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("1\u00a0100\u00a0pts");
      expect(ecran).toContain(`à 0\u00a0km de ${p.vue<Resultats>("tele").lieux[0]!.ville}`);
    },
  },
});

describe("Balade ministère : distance et points", () => {
  it("mesure la distance Paris–Londres à environ 344 km", () => {
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeGreaterThan(335);
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeLessThan(350);
  });

  it("donne 1 100 points pile au bon endroit et sur le champ, moins en s’éloignant", () => {
    expect(pointsPour(0, 1)).toBe(1100);
    expect(pointsPour(0, 0)).toBe(1000);
    expect(pointsPour(100, 0)).toBeGreaterThan(pointsPour(1000, 0));
    expect(pointsPour(20000, 1)).toBe(0);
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
          p.envoyerMiniJeu("j1", { manche: derniere.manche, lat: lieu.lat, lon: lieu.lon });
          p.envoyerMiniJeu("j2", { manche: derniere.manche, lat: lieu.lat + 2, lon: lieu.lon });
          p.envoyerMiniJeu("j3", { manche: derniere.manche, lat: -lieu.lat, lon: lieu.lon > 0 ? lieu.lon - 180 : lieu.lon + 180 });
        }
        return p.s.phase !== "mini_jeu";
      });

      expect(joues.size).toBeGreaterThanOrEqual(20); // les trois répondent aussitôt : une balade toutes les 15 s
      expect(banc.rec.erreurs).toEqual([]);
      expect(p.s.recompenses?.gagnant).toBe("j1");
      // Pendant les devinettes, aucun téléphone ne reçoit le lieu.
      let devinettes = 0;
      for (const v of banc.rec.vues) {
        if (v.cible === "tele" || (v.vue as { etape?: string }).etape !== "devinette") continue;
        devinettes++;
        expect(JSON.stringify({ ...(v.vue as object), envoye: null })).not.toMatch(/ville|lat"|video/);
      }
      expect(devinettes).toBeGreaterThanOrEqual(60);
    } finally {
      if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
      else process.env["BLINK_MINI_JEU"] = avant;
    }
  });
});
