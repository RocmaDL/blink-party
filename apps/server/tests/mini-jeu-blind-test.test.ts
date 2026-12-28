// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « Blind test ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Les fonctions pures : catalogues, points, lettres cachées. Le jugement des réponses (fautes tolérées, artistes
//    acceptés) est testé dans blind-test-reponse.test.ts.
import { describe, expect, it } from "vitest";
import type { VueTeleBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import { blindTest, cataloguesJouables, masquer, pointsArtiste, pointsTitre, tirerSeries } from "../src/mini-jeux/blind-test.js";
import { CATALOGUES_BLIND_TEST } from "../src/mini-jeux/blind-test-catalogues/index.js";
import { instanceTest } from "./aides-mini-jeu.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Morceau = { titre: string; artiste: string };
type Saisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;
type Resultats = Extract<VueTeleBlindTest, { etape: "resultats" }>;
type Ecoute = Extract<VueTeleBlindTest, { etape: "ecoute" }>;
type Provisoire = Extract<VueTeleBlindTest, { etape: "classement" }>;

/** Premier nom de l’artiste (avant « , » ou « & »). */
const premierArtiste = (artiste: string) => artiste.split(/,|&/)[0]!.trim();

/** Tape le titre (ou l’artiste) du morceau en cours. */
function taper(p: PartieEssai, id: string, quoi: "titre" | "artiste" | "rien"): string | null {
  const m = p.reponse<Morceau>();
  const manche = p.vue<{ manche: number }>(id).manche;
  return p.envoyer(id, { manche, texte: quoi === "titre" ? m.titre : quoi === "artiste" ? premierArtiste(m.artiste) : "zzzz qqqq" });
}

/** Vues de la télé d’une étape donnée, sans les répétitions (une par extrait ou par classement). */
function etapesTele<E extends VueTeleBlindTest["etape"]>(p: PartieEssai, etape: E): Extract<VueTeleBlindTest, { etape: E }>[] {
  const vues = p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => v.vue as VueTeleBlindTest);
  return vues.filter((v, i) => v.etape === etape && vues[i - 1]?.etape !== etape) as Extract<VueTeleBlindTest, { etape: E }>[];
}

/** Avance jusqu’au premier extrait de cette série : la seconde ou la dernière. */
const jusquaSerie = (p: PartieEssai, mode: Ecoute["mode"]): void =>
  p.jusqua(() => { const v = p.vue<VueTeleBlindTest>("tele"); return v.etape === "ecoute" && v.mode === mode; }, `la série « ${mode} »`);

verifierMiniJeu<VueTelephoneBlindTest, Morceau>(blindTest, {
  parfait: ({ vue, reponse }) => (vue.etape === "saisie" && vue.trouve !== "titre" ? { manche: vue.manche, texte: reponse.titre } : null),

  regle: {
    "le titre bat l’artiste, qui bat celui qui ne trouve rien": (t) => {
      const p = t.partie(3);
      taper(p, "j1", "rien");
      taper(p, "j2", "artiste");
      taper(p, "j3", "titre");
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
    },
    "plus le titre arrive tôt, plus il rapporte": (t) => {
      const p = t.partie(3);
      p.avancer(3_000);
      taper(p, "j2", "titre");
      p.avancer(9_000);
      taper(p, "j1", "titre");
      expect(p.vue<Saisie>("j2").points).toBeGreaterThan(p.vue<Saisie>("j1").points);
      expect(p.couper()).toEqual(["j2", "j1", "j3"]);
    },
    "après l’artiste, le titre remplace les points au lieu de s’y ajouter": (t) => {
      const p = t.partie(3);
      taper(p, "j1", "artiste");
      expect(p.vue<Saisie>("j1")).toMatchObject({ trouve: "artiste", points: 500 });
      p.avancer(10_000);
      taper(p, "j1", "titre");
      expect(p.vue<Saisie>("j1")).toMatchObject({ trouve: "titre", points: 750 });
    },
    "dès que tout le monde a le titre, la réponse s’affiche": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) taper(p, id, "titre");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation", manche: 1 });
      p.avancer(5_000);
      expect(p.vue("tele")).toMatchObject({ etape: "ecoute", manche: 2 });
    },
    "trois temps : première série, seconde série d’un autre catalogue, un seul dernier extrait": (t) => {
      const p = t.partie(3);
      const { catalogues } = t.partie(3, { intro: true }).vue<{ catalogues: string[] }>("tele");
      expect(new Set(catalogues).size).toBe(2);
      p.finir();
      const modes = etapesTele(p, "ecoute").map((v) => v.mode);
      expect([...new Set(modes)]).toEqual(["premiere", "double", "finale"]);
      expect(modes.filter((m) => m === "finale")).toHaveLength(1);
      expect(modes.at(-1)).toBe("finale");
      expect(etapesTele(p, "classement").map((v) => [v.mode, v.fois, v.catalogue])).toEqual([["double", 2, catalogues[1]], ["finale", 3, catalogues[1]]]);
    },
    "aucun titre ne revient dans une partie, même quand tout le monde trouve aussitôt": (t) => {
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(3, { graine });
        for (;;) {
          p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "un extrait ou la fin");
          if (p.etat.sousPhase !== "jeu") break;
          for (const id of p.joueurs) expect(taper(p, id, "titre")).toBeNull();
          p.jusqua(() => p.question("j1") === null, "la réponse");
        }
        const titres = etapesTele(p, "revelation").map((v) => v.morceau.titre.toLowerCase());
        expect(titres.length).toBeGreaterThan(45);
        expect(new Set(titres).size).toBe(titres.length);
      }
    },
  },

  score: {
    "le score final est la somme des extraits, avec le compte des titres et des artistes": (t) => {
      const p = t.partie(3);
      p.avancer(10_000);
      taper(p, "j1", "titre"); // 750
      p.finDeQuestion("j2");
      p.jusquaQuestion("j2");
      p.avancer(10_000);
      taper(p, "j1", "artiste"); // 375
      p.couper();
      expect(p.vue<Resultats>("tele").classement[0]).toEqual({ joueurId: "j1", score: 1125, titres: 1, artistes: 1 });
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 1, score: 1125 });
    },
    "le meilleur total gagne, pas le plus de réponses": (t) => {
      const p = t.partie(3);
      taper(p, "j1", "titre"); // 1000
      p.avancer(18_000);
      taper(p, "j2", "artiste"); // 275
      p.finDeQuestion("j3");
      p.jusquaQuestion("j3");
      p.avancer(18_000);
      taper(p, "j2", "artiste"); // 275
      expect(p.couper()).toEqual(["j1", "j2", "j3"]);
      expect(p.vue<Resultats>("tele").classement.map((c) => c.score)).toEqual([1000, 550, 0]);
    },
    "les points doublent à la seconde série et triplent au dernier extrait": (t) => {
      const p = t.partie(3);
      jusquaSerie(p, "double");
      taper(p, "j1", "titre");
      taper(p, "j2", "artiste");
      expect(p.vue<Saisie>("j1").points).toBe(2000);
      expect(p.vue<Saisie>("j2").points).toBe(1000);
      jusquaSerie(p, "finale");
      taper(p, "j1", "titre");
      expect(p.vue<Saisie>("j1").points).toBe(3000);
      expect(p.finir()[0]).toBe("j1");
      expect(p.vue("j1")).toMatchObject({ score: 5000, titres: 2 });
    },
    "le classement provisoire donne les scores du moment, et chacun lit son rang": (t) => {
      const p = t.partie(3);
      taper(p, "j2", "titre");
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "classement", "le classement provisoire");
      expect(p.vue<Provisoire>("tele").classement[0]).toEqual({ joueurId: "j2", score: 1000 });
      expect(p.vue("j2")).toMatchObject({ etape: "classement", rang: 1, score: 1000 });
    },
  },

  departage: {
    "à score égal, celui qui a le plus de titres passe devant": (t) => {
      const p = t.partie(3);
      // j2 : l’artiste deux fois tout de suite (500 + 500) ; j3 : un titre tout de suite (1000).
      taper(p, "j2", "artiste");
      taper(p, "j3", "titre");
      p.finDeQuestion("j1");
      p.jusquaQuestion("j1");
      taper(p, "j2", "artiste");
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
      const v = p.vue<Resultats>("tele").classement;
      expect(v[0]!.score).toBe(v[1]!.score);
    },
  },

  messages: {
    "un texte vide est refusé avec ce qu’il faut faire": (t) => {
      const p = t.partie(3);
      expect(p.envoyer("j1", { manche: 1, texte: "   " })).toBe("Tape un titre ou un artiste.");
      expect(p.vue<Saisie>("j1").essais).toBe(0);
    },
    "une réponse d’un extrait passé est refusée": (t) => {
      const p = t.partie(3);
      const titre = p.reponse<Morceau>().titre;
      p.finDeQuestion();
      expect(p.envoyer("j1", { manche: 1, texte: titre })).toBe("Attends le prochain extrait.");
      p.jusquaQuestion();
      expect(p.envoyer("j1", { manche: 1, texte: titre })).toBe("Trop tard\u00A0: cet extrait est fini.");
    },
    "après le titre, on ne rejoue plus ; après 25 essais non plus": (t) => {
      const p = t.partie(3);
      taper(p, "j1", "titre");
      expect(taper(p, "j1", "titre")).toBe("Tu as déjà trouvé le titre.");
      for (let i = 0; i < 25; i++) {
        p.avancer(200);
        expect(taper(p, "j2", "rien")).toBeNull();
      }
      expect(taper(p, "j2", "titre")).toBe("Plus d’essai pour cet extrait.");
    },
    "un message mal formé est refusé": (t) => {
      const p = t.partie(3);
      for (const m of [{ manche: 1, choix: 2 }, { texte: "a" }, { manche: 0, texte: "a" }, "titre", null]) expect(p.envoyer("j1", m)).toBe("Message invalide.");
      expect(p.vue<Saisie>("j1").essais).toBe(0);
    },
  },

  bots: {
    "sur plusieurs parties, un bot trouve des titres, des artistes, et sèche aussi": (t) => {
      const trouves: Record<string, number> = { titre: 0, artiste: 0, rien: 0 };
      for (let graine = 1; graine <= 10; graine++) {
        const p = t.partie(4, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const vue = v.vue as VueTelephoneBlindTest;
          if (v.cible !== "tele" && vue.etape === "revelation") trouves[vue.trouve ?? "rien"]!++;
        }
      }
      expect(Object.values(trouves).reduce((a, b) => a + b, 0)).toBeGreaterThan(10 * 4 * 12);
      for (const [quoi, combien] of Object.entries(trouves)) expect(combien, quoi).toBeGreaterThan(20);
    },
    "sans la bonne réponse, un bot tape quand même un titre qui existe": (t) => {
      const titres = new Set(CATALOGUES_BLIND_TEST.flatMap((c) => c.morceaux.map((m) => m.titre)));
      const p = t.partie(3);
      const vue = p.vue<VueTelephoneBlindTest>("j1");
      const essais = Array.from({ length: 40 }, (_, i) => [...p.module.bot.repondre({ vue, reponse: undefined, niveau: 0.5, joueur: { id: "j1", pseudo: "Inès", avatar: "comete", couleur: "pomme", connecte: true }, joueurs: [], alea: aleaFixe(i + 1), maintenant: p.maintenant, finJeuA: p.finJeuA })]).flat();
      expect(essais.length).toBeGreaterThan(5);
      for (const e of essais) expect(titres.has((e.message as { texte: string }).texte)).toBe(true);
    },
  },

  absences: {
    "le dernier à chercher s’en va : la réponse s’affiche aussitôt": (t) => {
      const p = t.partie(4);
      for (const id of ["j1", "j2", "j3"]) taper(p, id, "titre");
      expect(p.vue("tele")).toMatchObject({ etape: "ecoute" });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
    },
    "un joueur parti est dernier, même s’il menait": (t) => {
      const p = t.partie(4);
      taper(p, "j1", "titre");
      p.deconnecter("j1");
      expect(p.couper().at(-1)).toBe("j1");
    },
  },

  reconnexion: {
    "revenu pendant l’extrait, on garde ses points et on peut encore trouver": (t) => {
      const p = t.partie(4);
      taper(p, "j2", "artiste");
      p.deconnecter("j2");
      p.avancer(2_000);
      p.reconnecter("j2");
      expect(p.vue<Saisie>("j2")).toMatchObject({ etape: "saisie", trouve: "artiste", points: 500 });
      expect(taper(p, "j2", "titre")).toBeNull();
      expect(p.vue<Saisie>("j2").trouve).toBe("titre");
    },
    "revenu à l’extrait suivant, on joue comme les autres": (t) => {
      const p = t.partie(4);
      p.deconnecter("j3");
      p.jusqua(() => p.vue<{ manche: number }>("j1").manche === 2, "le deuxième extrait");
      p.reconnecter("j3");
      expect(p.vue<Saisie>("j3")).toMatchObject({ etape: "saisie", manche: 2 });
      expect(taper(p, "j3", "titre")).toBeNull();
      expect(p.couper()[0]).toBe("j3");
    },
  },

  bornes: {
    "à 3 joueurs, la télé suit les trois et les classe": (t) => {
      const p = t.partie(3);
      expect(p.vue<{ joueurs: unknown[] }>("tele").joueurs).toHaveLength(3);
      taper(p, "j3", "titre");
      expect(p.couper()).toHaveLength(3);
      expect(p.classement[0]).toBe("j3");
    },
    "à 8 joueurs, l’écoute attend le huitième": (t) => {
      const p = t.partie(8);
      for (const id of p.joueurs.slice(0, 7)) taper(p, id, "titre");
      expect(p.vue("tele")).toMatchObject({ etape: "ecoute" });
      taper(p, "j8", "titre");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
      expect(p.couper()).toHaveLength(8);
    },
  },

  temps: {
    "personne ne répond : chaque extrait va au bout, et la partie dure ses 5 minutes": (t) => {
      const p = t.partie(3);
      p.finir();
      expect(p.temps).toBeGreaterThanOrEqual(300_000);
      expect(p.maintenant).toBeLessThan(p.finJeuA);
      const joues = etapesTele(p, "revelation").length;
      expect(joues).toBeGreaterThanOrEqual(13);
      expect(p.vue<Resultats>("tele").manches).toBe(joues);
    },
    "phase raccourcie par le moteur : l’extrait final est annoncé et se termine à temps": (t) => {
      const p = t.partie(3, { dureeJeuMs: 60_000 });
      jusquaSerie(p, "finale");
      expect(p.vue<Ecoute>("tele").finA).toBeLessThanOrEqual(p.finJeuA);
      p.finir();
      expect(p.maintenant).toBeLessThanOrEqual(p.finJeuA);
    },
    "la seconde série s’écoute 15 s, et l’indice arrive avant la fin": (t) => {
      const p = t.partie(3);
      const debut = p.vue<Ecoute>("tele");
      expect([debut.ecouteMs, debut.indiceA - p.maintenant]).toEqual([20_000, 12_000]);
      jusquaSerie(p, "double");
      const v = p.vue<Ecoute>("tele");
      expect(v.ecouteMs).toBe(15_000);
      expect(v.finA - p.maintenant).toBeGreaterThan(14_800);
      expect(p.vue<Saisie>("j1").finA).toBe(v.finA);
    },
    "le chrono de l’extrait dure 20 s, celui de la réponse 5 s": (t) => {
      const p = t.partie(3);
      expect(p.vue<Saisie>("j1").finA - p.maintenant).toBe(20_000);
      p.finDeQuestion();
      expect(p.vue<{ finA: number }>("tele").finA - p.maintenant).toBe(5_000);
      p.jusquaQuestion();
      expect(p.temps).toBe(25_000);
    },
  },

  secret: {
    "pendant l’écoute, aucun téléphone ne reçoit le titre, l’artiste ni l’adresse de l’extrait": (t) => {
      const p = t.partie(3);
      const m = p.reponse<Morceau>();
      taper(p, "j2", "rien");
      const vues = p.vues.filter((v) => v.cible !== "tele" && v.sousPhase === "jeu").map((v) => JSON.stringify(v.vue));
      expect(vues.length).toBeGreaterThan(3);
      for (const v of vues) {
        expect(v).not.toMatch(/https?:/);
        expect(v).not.toContain(m.titre);
        expect(v).not.toContain(m.artiste);
      }
    },
    "les autres voient qu’un joueur a trouvé, jamais ce qu’il a tapé": (t) => {
      const p = t.partie(3);
      taper(p, "j1", "rien");
      expect(p.vue("tele")).toMatchObject({ joueurs: [{ joueurId: "j1", trouve: null }, { trouve: null }, { trouve: null }] });
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain("zzzz");
    },
    "l’indice arrive au téléphone à la même heure qu’à la télé, jamais avant": (t) => {
      const p = t.partie(3);
      const { indiceA, indice } = p.vue<Ecoute & { indice: Morceau }>("tele");
      expect(p.vue<Saisie>("j1").indice).toBeNull();
      p.avancer(indiceA - p.maintenant - 100);
      expect(p.vue<Saisie>("j1").indice).toBeNull();
      p.avancer(200);
      for (const id of ["j1", "j2", "j3"]) expect(p.vue<Saisie>(id).indice, id).toEqual(indice);
      p.finDeQuestion();
      expect(JSON.stringify(p.vue("j1"))).not.toContain("indice");
    },
    "l’indice de secours cache le titre et l’artiste": (t) => {
      const p = t.partie(3);
      const m = p.reponse<Morceau>();
      const { indice } = p.vue<{ indice: Morceau }>("tele");
      expect(indice).toEqual({ titre: masquer(m.titre), artiste: masquer(m.artiste) });
      expect(indice.titre).not.toBe(m.titre);
      const telephone = JSON.stringify(p.vue("j1"));
      expect(telephone).not.toContain(indice.titre);
      expect(telephone).not.toContain(m.titre);
    },
  },

  rendu: {
    "télé en écoute : la consigne et qui a trouvé quoi": async (t) => {
      const p = t.partie(3);
      taper(p, "j1", "titre");
      taper(p, "j2", "artiste");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Extrait\u00a01");
      for (const texte of ["titre trouvé", "artiste trouvé", "cherche"]) expect(ecran).toContain(texte);
    },
    "classement provisoire et dernier extrait : la télé annonce ce qui vient et ce que ça vaut": async (t) => {
      const p = t.partie(3);
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "classement", "le classement provisoire");
      const v = p.vue<Provisoire>("tele");
      expect(await p.ecran("tele")).toContain(`Seconde série\u00a0: ${v.catalogue}. Moins de temps, points doubles.`);
      expect(await p.ecran("j1")).toContain("points doubles");
      jusquaSerie(p, "finale");
      expect(await p.ecran("tele")).toContain("Dernier extrait, points triples");
      expect(await p.ecran("j1")).toContain("Dernier extrait, points triples");
    },
    "téléphone : l’essai raté est rappelé, le titre trouvé est fêté": async (t) => {
      const p = t.partie(3);
      taper(p, "j1", "rien");
      expect(await p.ecran("j1")).toContain("zzzz qqqq");
      taper(p, "j1", "titre");
      expect(await p.ecran("j1")).toContain("+1\u00a0000");
    },
    "réponse et résultats : le titre et l’artiste, puis les scores": async (t) => {
      const p = t.partie(3);
      const m = p.reponse<Morceau>();
      taper(p, "j2", "titre");
      p.finDeQuestion("j1");
      const revelation = await p.ecran("tele");
      expect(revelation).toContain(m.titre);
      expect(revelation).toContain(m.artiste);
      p.couper();
      expect(await p.ecran("tele")).toContain("1\u00a0000");
    },
  },
});

/** Hasard déterministe minimal pour tester le tirage hors moteur. */
function aleaFixe(graine: number) {
  let s = graine >>> 0;
  const suivant = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  return {
    suivant,
    entier: (min: number, max: number) => min + Math.floor(suivant() * (max - min + 1)),
    choisir: <T,>(l: readonly T[]) => l[Math.floor(suivant() * l.length)] as T,
  };
}

type Vue = { cible: string; vue: unknown };

function derniereVueTele<E extends VueTeleBlindTest["etape"]>(vues: Vue[], etape: E) {
  const v = [...vues].reverse().find((x) => x.cible === "tele" && (x.vue as VueTeleBlindTest).etape === etape);
  return v?.vue as Extract<VueTeleBlindTest, { etape: E }> | undefined;
}

function derniereVueTel<E extends VueTelephoneBlindTest["etape"]>(vues: Vue[], joueur: string, etape: E) {
  const v = [...vues].reverse().find((x) => x.cible === joueur && (x.vue as VueTelephoneBlindTest).etape === etape);
  return v?.vue as Extract<VueTelephoneBlindTest, { etape: E }> | undefined;
}

function nouvellePartie(n = 3) {
  const t = instanceTest(blindTest, n);
  t.fixerFinJeuA(t.h.maintenant() + 346_000, t.h.maintenant() + 300_000);
  t.inst.demarrerIntro();
  t.inst.demarrerJeu();
  return t;
}

/** Morceau de la manche 1 pour la graine de test : lu à la révélation d’une première partie identique. */
function morceauManche1(n = 3) {
  const t = nouvellePartie(n);
  t.h.avancer(20_000);
  const rev = derniereVueTele(t.vues, "revelation");
  t.inst.detruire();
  return rev!.morceau;
}

describe("Blind test : catalogues", () => {
  it("chaque catalogue a des titres distincts et des extraits https, assez pour une moitié de partie", () => {
    expect(CATALOGUES_BLIND_TEST.length).toBeGreaterThan(0);
    for (const c of CATALOGUES_BLIND_TEST) {
      const titres = new Set(c.morceaux.map((m) => m.titre));
      expect(titres.size, c.id).toBe(c.morceaux.length);
      expect(titres.size, c.id).toBeGreaterThanOrEqual(40);
      for (const m of c.morceaux) expect(m.extrait, `${c.id} ${m.titre}`).toMatch(/^https:\/\//);
    }
    expect(cataloguesJouables()).toHaveLength(CATALOGUES_BLIND_TEST.length);
  });

  it("écarte un catalogue trop court", () => {
    const court = { id: "court", nom: "Court", morceaux: CATALOGUES_BLIND_TEST[0]!.morceaux.slice(0, 39) };
    expect(cataloguesJouables([court])).toHaveLength(0);
  });

  it("tire deux catalogues différents sans titre commun, assez longs pour la partie la plus rapide", () => {
    for (let graine = 1; graine <= 60; graine++) {
      const [a, b] = tirerSeries(CATALOGUES_BLIND_TEST, aleaFixe(graine * 977));
      if (!a || !b) throw new Error("deux séries attendues");
      expect(a.nom).not.toBe(b.nom);
      const titres = new Set(a.morceaux.map((m) => m.titre.toLowerCase()));
      expect(b.morceaux.filter((m) => titres.has(m.titre.toLowerCase()))).toEqual([]);
      // Une réponse toutes les 5 s pendant une moitié de partie, plus l’extrait final.
      expect(Math.min(a.morceaux.length, b.morceaux.length)).toBeGreaterThanOrEqual(32);
    }
  });
});

describe("Blind test : points", () => {
  it("le titre vaut de 1000 (immédiat) à 500 (dernière seconde), l’artiste la moitié", () => {
    expect(pointsTitre(0)).toBe(1000);
    expect(pointsTitre(10_000)).toBe(750);
    expect(pointsTitre(20_000)).toBe(500);
    expect(pointsArtiste(0)).toBe(500);
    expect(pointsArtiste(10_000)).toBe(375);
  });

  it("à la seconde série, l’échelle se resserre sur 15 s et double ; au dernier extrait, elle triple", () => {
    expect([pointsTitre(0, "double"), pointsTitre(15_000, "double")]).toEqual([2000, 1000]);
    expect([pointsTitre(0, "finale"), pointsTitre(20_000, "finale"), pointsArtiste(0, "finale")]).toEqual([3000, 1500, 1500]);
  });

  it("l’artiste retrouvé une deuxième fois ne rapporte rien de plus", () => {
    const morceau = morceauManche1();
    const { inst, h, vues } = nouvellePartie();
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    h.avancer(5_000);
    inst.recevoir("j1", { manche: 1, texte: premierArtiste(morceau.artiste) });
    expect(derniereVueTel(vues, "j1", "saisie")).toMatchObject({ trouve: "artiste", points: 500, essais: 2 });
    inst.detruire();
  });
});

describe("Blind test : lettres cachées de l’indice de secours", () => {
  it("garde la première lettre de chaque mot, et jamais le texte entier", () => {
    expect(masquer("Alors on danse")).toBe("A•••• o• d••••");
    expect(masquer("L’été indien")).toBe("L’é•• i•••••");
    expect(masquer("A")).toBe("•");
    for (const c of CATALOGUES_BLIND_TEST) for (const m of c.morceaux) expect(masquer(m.titre), m.titre).not.toBe(m.titre);
  });
});
