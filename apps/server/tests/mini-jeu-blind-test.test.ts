// Mini-jeu « Blind test ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Le tirage, l’entraînement, les indices et les points, puis la voix (écran web, fonction pure).
// Le jugement des réponses a ses propres essais : blind-test-reponse.test.ts.
import { describe, expect, it } from "vitest";
import type { MessageBlindTest, VueTeleBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import { blindTest, decrire, ECOUTE_MS, ESSAIS_MAX, INDICES_MS, indicesDe, masquer, pointsMoitie, REPONDRE_MAX_MS, REPONDRE_MIN_MS, SILENCE_MS } from "../src/mini-jeux/blind-test.js";
import type { ReponseBlindTest } from "../src/mini-jeux/blind-test-bot.js";
import { CATEGORIES_BLIND_TEST, MORCEAUX_BLIND_TEST } from "../src/mini-jeux/blind-test-catalogues/index.js";
import { ENTRAINEMENT, tirerCategories, tirerMorceaux } from "../src/mini-jeux/blind-test-tirage.js";
import { Alea } from "../src/moteur/alea.js";
import { voixBlind } from "../../web/src/mini-jeux/blind-test/voix.js";
import { instanceTest } from "./aides-mini-jeu.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Saisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;
type Ecoute = Extract<VueTeleBlindTest, { etape: "ecoute" }>;
type Revelation = Extract<VueTeleBlindTest, { etape: "revelation" }>;
type Resultats = Extract<VueTeleBlindTest, { etape: "resultats" }>;

/** Ce que tape un joueur : l’essentiel (titre, ou œuvre pour un écran), l’autre moitié, les deux, ou n’importe quoi. */
type Quoi = "principal" | "second" | "tout" | "rien";
function texteDe(r: ReponseBlindTest, quoi: Quoi): string {
  const principal = r.oeuvre ?? r.titre;
  if (quoi === "rien") return "zzzz qqqq";
  return quoi === "principal" ? principal : quoi === "second" ? (r.artiste === r.oeuvre ? r.titre : r.artiste) : `${principal} ${r.artiste}`;
}
function taper(p: PartieEssai, id: string, quoi: Quoi): string | null {
  return p.envoyer(id, { manche: p.vue<Saisie>(id).manche, texte: texteDe(p.reponse<ReponseBlindTest>(), quoi) });
}

/** Vues de la télé d’une étape donnée, sans les répétitions (une par extrait). */
function etapesTele<E extends VueTeleBlindTest["etape"]>(p: PartieEssai, etape: E): Extract<VueTeleBlindTest, { etape: E }>[] {
  const vues = p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => v.vue as VueTeleBlindTest);
  return vues.filter((v, i) => v.etape === etape && vues[i - 1]?.etape !== etape) as Extract<VueTeleBlindTest, { etape: E }>[];
}

const etapeTele = (p: PartieEssai): string => p.vue<VueTeleBlindTest>("tele").etape;
const enSaisie = (p: PartieEssai, manche: number) => (): boolean => {
  const v = p.vue<VueTelephoneBlindTest>("j1");
  return v.etape === "saisie" && v.manche === manche;
};
/** Une partie arrêtée au début du premier extrait, la musique partie. */
function auPremierExtrait(p: PartieEssai): PartieEssai {
  p.jusquaQuestion();
  return p;
}
/** Avance jusqu’au premier extrait d’écran (film, série…). */
const jusquaUnEcran = (p: PartieEssai): void => p.jusqua(() => etapeTele(p) === "ecoute" && p.vue<Ecoute>("tele").categorie.ecran, "un extrait d’écran");

verifierMiniJeu<VueTelephoneBlindTest, ReponseBlindTest>(blindTest, {
  delaisCourts: "L’extrait qui passe EST le chrono : 25 s au moins, jusqu’à 32 s tant que quelqu’un écrit. Attendre 60 s sur un extrait fini serait un écran vide.",
  parfait: ({ vue, reponse }) => (vue.etape === "saisie" && !vue.complet ? { manche: vue.manche, texte: texteDe(reponse, "tout") } : null),

  regle: {
    "titre et artiste battent un seul des deux, qui bat celui qui ne trouve rien": (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j1", "rien");
      taper(p, "j2", "second");
      taper(p, "j3", "tout");
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
    },
    "les deux moitiés se trouvent en une fois ou en deux, et chacune reste acquise": (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j1", "tout");
      expect(p.vue<Saisie>("j1")).toMatchObject({ complet: true, dernier: { trouve: ["principal", "second"] } });
      taper(p, "j2", "second");
      expect(p.vue<Saisie>("j2").cases.map((c) => c.trouve !== null)).toEqual([false, true]);
      taper(p, "j2", "rien");
      taper(p, "j2", "principal");
      expect(p.vue<Saisie>("j2")).toMatchObject({ complet: true, essais: 3 });
      expect(p.vue<Saisie>("j2").cases.every((c) => c.trouve !== null)).toBe(true);
    },
    "plus la réponse arrive tôt, plus elle rapporte": (t) => {
      const p = auPremierExtrait(t.partie(3));
      p.avancer(3_000);
      taper(p, "j2", "principal");
      p.avancer(9_000);
      taper(p, "j1", "principal");
      expect(p.vue<Saisie>("j2").points).toBeGreaterThan(p.vue<Saisie>("j1").points);
      expect(p.couper()).toEqual(["j2", "j1", "j3"]);
    },
    "dès que tout le monde a tout trouvé, la réponse s’affiche, puis une autre catégorie": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const { id } = p.vue<Ecoute>("tele").categorie;
      for (const j of p.joueurs) taper(p, j, "tout");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation", manche: 1 });
      p.avancer(5_000);
      expect(p.vue("tele")).toMatchObject({ etape: "annonce", manche: 2 });
      expect(p.vue<Ecoute>("tele").categorie.id).not.toBe(id);
    },
    "douze extraits, douze catégories, cinq écrans jamais côte à côte": (t) => {
      const p = t.partie(3);
      p.finir();
      const annonces = etapesTele(p, "annonce");
      expect(annonces).toHaveLength(12);
      expect(new Set(annonces.map((v) => v.categorie.id)).size).toBe(12);
      const ecrans = annonces.map((v) => v.categorie.ecran);
      expect(ecrans.filter(Boolean)).toHaveLength(5);
      expect(ecrans.some((e, i) => e && ecrans[i + 1])).toBe(false);
    },
    "un écran se gagne avec le nom de l’œuvre ; l’interprète n’est qu’un bonus": (t) => {
      const p = t.partie(3);
      jusquaUnEcran(p);
      taper(p, "j1", "principal");
      taper(p, "j2", "second");
      const [j1, j2] = [p.vue<Saisie>("j1"), p.vue<Saisie>("j2")];
      expect(j1).toMatchObject({ complet: true });
      expect(j2).toMatchObject({ complet: false });
      expect(j1.points).toBeGreaterThan(4 * j2.points);
      expect(j1.cases[1]!.bonus).toBe(true);
    },
  },

  score: {
    "le score final est la somme des extraits, avec le compte des titres et des artistes": (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j1", "principal");
      const premier = p.vue<Saisie>("j1").points;
      p.finDeQuestion("j2");
      p.jusqua(enSaisie(p, 2), "le deuxième extrait");
      p.avancer(5_000);
      taper(p, "j1", "second");
      const deuxieme = p.vue<Saisie>("j1").points;
      p.couper();
      expect(p.vue<Resultats>("tele").classement[0]).toEqual({ joueurId: "j1", score: premier + deuxieme, titres: 1, artistes: 1 });
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 1, score: premier + deuxieme });
    },
    "le meilleur total gagne, pas le plus de réponses": (t) => {
      const p = auPremierExtrait(t.partie(3));
      // j2 : deux bonus d’écran ; j1 : un seul titre.
      taper(p, "j1", "principal");
      for (let i = 0; i < 2; i++) {
        jusquaUnEcran(p);
        taper(p, "j2", "second");
        p.finDeQuestion("j3");
      }
      expect(p.couper()).toEqual(["j1", "j2", "j3"]);
      expect(p.vue<Resultats>("tele").classement.map((c) => c.titres + c.artistes)).toEqual([1, 2, 0]);
    },
    "le classement provisoire arrive à la moitié, et chacun y lit son rang": (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j2", "principal");
      const { points } = p.vue<Saisie>("j2");
      p.jusqua(() => etapeTele(p) === "classement", "le classement provisoire");
      expect(p.vue("tele")).toMatchObject({ joues: 6, manches: 12 });
      expect(p.vue<{ classement: unknown[] }>("tele").classement[0]).toEqual({ joueurId: "j2", score: points });
      expect(p.vue("j2")).toMatchObject({ etape: "classement", rang: 1, score: points });
    },
  },

  departage: {
    "à score égal, celui qui a le plus de titres passe devant": (t) => {
      const p = auPremierExtrait(t.partie(3));
      // Au même instant, un titre et un artiste valent autant.
      taper(p, "j2", "second");
      taper(p, "j3", "principal");
      expect(p.couper()).toEqual(["j3", "j2", "j1"]);
      const v = p.vue<Resultats>("tele").classement;
      expect(v[0]!.score).toBe(v[1]!.score);
    },
  },

  messages: {
    "un texte vide est refusé avec ce qu’il faut faire": (t) => {
      const p = auPremierExtrait(t.partie(3));
      expect(p.envoyer("j1", { manche: 1, texte: "   " })).toBe("Écris un titre ou un artiste.");
      expect(p.vue<Saisie>("j1").essais).toBe(0);
    },
    "avant la musique et après l’extrait, une réponse est refusée": (t) => {
      const p = t.partie(3);
      expect(p.envoyer("j1", { manche: 1, texte: "a" })).toBe("La musique arrive\u00A0: attends le début.");
      p.jusquaQuestion();
      const titre = p.reponse<ReponseBlindTest>().titre;
      p.finDeQuestion();
      expect(p.envoyer("j1", { manche: 1, texte: titre })).toBe("Attends le prochain extrait.");
      p.jusqua(enSaisie(p, 2), "le deuxième extrait");
      expect(p.envoyer("j1", { manche: 1, texte: titre })).toBe("Trop tard\u00A0: cet extrait est fini.");
    },
    "autant d’essais que l’on veut, sauf pour un robot": (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j1", "tout");
      expect(taper(p, "j1", "tout")).toBe("Tu as déjà tout trouvé.");
      for (let i = 0; i < ESSAIS_MAX; i++) {
        p.avancer(200);
        expect(taper(p, "j2", "rien")).toBeNull();
      }
      expect(taper(p, "j2", "tout")).toBe("Trop d’essais sur cet extrait\u00A0: attends le suivant.");
    },
    "un message mal formé est refusé": (t) => {
      const p = auPremierExtrait(t.partie(3));
      for (const m of [{ manche: 1, choix: 2 }, { texte: "a" }, { manche: 0, texte: "a" }, { manche: 1, ecrit: false }, "titre", null]) expect(p.envoyer("j1", m)).toBe("Message invalide.");
      expect(p.vue<Saisie>("j1").essais).toBe(0);
    },
  },

  bots: {
    "sur plusieurs parties, un bot trouve des titres, des artistes, les deux, et sèche aussi": (t) => {
      const trouves: Record<string, number> = { deux: 0, principal: 0, second: 0, rien: 0 };
      for (let graine = 1; graine <= 10; graine++) {
        const p = t.partie(4, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const vue = v.vue as VueTelephoneBlindTest;
          if (v.cible === "tele" || vue.etape !== "revelation") continue;
          const [a, b] = vue.cases.map((c) => c.trouve !== null);
          trouves[a && b ? "deux" : a ? "principal" : b ? "second" : "rien"]!++;
        }
      }
      expect(Object.values(trouves).reduce((a, b) => a + b, 0)).toBe(10 * 4 * 12);
      for (const [quoi, combien] of Object.entries(trouves)) expect(combien, quoi).toBeGreaterThan(10);
    },
    "sans la bonne réponse, un bot tape quand même le nom d’un morceau de la catégorie": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const vue = p.vue<Saisie>("j1");
      const noms = MORCEAUX_BLIND_TEST.filter((m) => m.categorie === vue.categorie.id).map((m) => m.oeuvre ?? m.titre);
      const essais = Array.from({ length: 40 }, (_, i) => [...p.module.bot.repondre({ vue, reponse: undefined, niveau: 0.5, joueur: { id: "j1", pseudo: "Inès", avatar: "comete", couleur: "pomme", connecte: true }, joueurs: [], alea: new Alea(i + 1), maintenant: p.maintenant, finJeuA: p.finJeuA })]).flat();
      expect(essais.length).toBeGreaterThan(5);
      const textes = essais.map((e) => (e.message as { texte: string }).texte);
      expect(textes.filter((x) => noms.includes(x)).length).toBeGreaterThan(textes.length / 2); // les autres ont une faute de frappe
    },
  },

  absences: {
    "le dernier à chercher s’en va : la réponse s’affiche aussitôt": (t) => {
      const p = auPremierExtrait(t.partie(4));
      for (const id of ["j1", "j2", "j3"]) taper(p, id, "tout");
      expect(etapeTele(p)).toBe("ecoute");
      p.deconnecter("j4");
      expect(etapeTele(p)).toBe("revelation");
    },
    "un joueur parti est dernier, même s’il menait": (t) => {
      const p = auPremierExtrait(t.partie(4));
      taper(p, "j1", "tout");
      p.deconnecter("j1");
      expect(p.couper().at(-1)).toBe("j1");
    },
  },

  reconnexion: {
    "revenu pendant l’extrait, on garde ce qu’on a trouvé et on peut encore chercher": (t) => {
      const p = auPremierExtrait(t.partie(4));
      taper(p, "j2", "second");
      const { points } = p.vue<Saisie>("j2");
      p.deconnecter("j2");
      p.avancer(2_000);
      p.reconnecter("j2");
      expect(p.vue<Saisie>("j2")).toMatchObject({ etape: "saisie", points, complet: false });
      expect(taper(p, "j2", "principal")).toBeNull();
      expect(p.vue<Saisie>("j2").complet).toBe(true);
    },
    "revenu à l’extrait suivant, on joue comme les autres": (t) => {
      const p = auPremierExtrait(t.partie(4));
      p.deconnecter("j3");
      p.jusqua(enSaisie(p, 2), "le deuxième extrait");
      p.reconnecter("j3");
      expect(p.vue<Saisie>("j3")).toMatchObject({ etape: "saisie", manche: 2 });
      expect(taper(p, "j3", "tout")).toBeNull();
      expect(p.couper()[0]).toBe("j3");
    },
  },

  bornes: {
    "à 3 joueurs, la télé suit les trois et les classe": (t) => {
      const p = auPremierExtrait(t.partie(3));
      expect(p.vue<Ecoute>("tele").joueurs).toHaveLength(3);
      taper(p, "j3", "principal");
      expect(p.couper()).toHaveLength(3);
      expect(p.classement[0]).toBe("j3");
    },
    "à 10 joueurs, l’extrait attend le dixième": (t) => {
      const p = auPremierExtrait(t.partie(10));
      for (const id of p.joueurs.slice(0, 9)) taper(p, id, "tout");
      expect(p.vue("tele")).toMatchObject({ etape: "ecoute", complets: 9, attendus: 10 });
      taper(p, "j10", "tout");
      expect(etapeTele(p)).toBe("revelation");
      expect(p.couper()).toHaveLength(10);
    },
  },

  temps: {
    "personne n’écrit : la réponse vient 7 s après le dernier indice, et la partie reste sous 7 minutes": (t) => {
      const p = auPremierExtrait(t.partie(3));
      expect(REPONDRE_MIN_MS).toBe(INDICES_MS[2] + SILENCE_MS);
      expect(p.vue<Ecoute>("tele").finA - p.maintenant).toBeGreaterThan(REPONDRE_MIN_MS - 200);
      p.finir();
      expect(p.temps).toBeLessThan(7 * 60_000);
      expect(p.maintenant).toBeLessThan(p.finJeuA);
      expect(p.vue<Resultats>("tele").manches).toBe(12);
    },
    "celui qui écrit encore repousse la fin, mais jamais sans limite": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const { debutA } = p.vue<Ecoute>("tele").extrait;
      p.jusqua(() => p.maintenant >= debutA + REPONDRE_MIN_MS - 1_000, "la fin toute proche");
      expect(p.envoyer("j1", { manche: 1, ecrit: true } satisfies MessageBlindTest)).toBeNull();
      const reculee = p.vue<Ecoute>("tele").finA;
      expect(reculee).toBeGreaterThan(debutA + REPONDRE_MIN_MS + 3_000);
      expect(p.vue<Saisie>("j2").finA).toBe(reculee);
      expect(p.vue<Saisie>("j1").essais).toBe(0);
      while (etapeTele(p) === "ecoute") {
        p.envoyer("j1", { manche: 1, ecrit: true });
        p.avancer(1_000);
      }
      expect(p.maintenant - debutA).toBeLessThanOrEqual(REPONDRE_MAX_MS + 1_000);
    },
    "écrire partout jusqu’au bout tient dans la durée déclarée": (t) => {
      const p = t.partie(3);
      p.jusqua(() => {
        const v = p.vue<VueTelephoneBlindTest>("j1");
        if (p.etat.sousPhase === "jeu" && v.etape === "saisie" && v.finA - p.maintenant < 2_000) p.envoyer("j1", { manche: v.manche, ecrit: true });
        return p.etat.sousPhase !== "jeu";
      }, "la fin du jeu");
      expect(p.vue<Resultats>("tele").manches).toBe(12);
      expect(p.temps).toBeLessThan(8.2 * 60_000);
    },
    "phase raccourcie par le moteur : aucun extrait n’est coupé avant sa réponse": (t) => {
      const p = t.partie(3, { dureeJeuMs: 100_000 });
      p.finir();
      expect(p.maintenant).toBeLessThanOrEqual(p.finJeuA);
      expect(etapesTele(p, "revelation")).toHaveLength(etapesTele(p, "ecoute").length);
    },
    "personne n’a rien trouvé : la révélation passe plus vite": (t) => {
      const p = auPremierExtrait(t.partie(3));
      p.finDeQuestion();
      const vide = p.vue<Revelation>("tele").finA - p.maintenant;
      p.jusqua(enSaisie(p, 2), "le deuxième extrait");
      taper(p, "j1", "principal");
      p.finDeQuestion("j2");
      expect(p.vue<Revelation>("tele").finA - p.maintenant).toBeGreaterThan(vide);
    },
  },

  secret: {
    "pendant l’écoute, aucun téléphone ne reçoit la réponse, la pochette ni l’adresse de l’extrait": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const m = p.reponse<ReponseBlindTest>();
      taper(p, "j2", "rien");
      p.avancer(INDICES_MS[2] + 500);
      expect(p.vue<Saisie>("j1").indices).toHaveLength(3);
      const vues = p.vues.filter((v) => v.cible !== "tele" && v.sousPhase === "jeu").map((v) => JSON.stringify(v.vue));
      expect(vues.length).toBeGreaterThan(6);
      for (const v of vues) {
        expect(v).not.toMatch(/https?:/);
        expect(v).not.toContain(m.titre);
        expect(v).not.toContain(m.artiste);
      }
      expect(JSON.stringify(p.vue("tele"))).not.toContain("400x400bb");
    },
    "les autres voient ce qu’un joueur a trouvé, jamais ce qu’il a tapé": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const m = p.reponse<ReponseBlindTest>();
      taper(p, "j1", "principal");
      taper(p, "j2", "rien");
      expect(p.vue<Ecoute>("tele").joueurs[0]).toEqual({ joueurId: "j1", trouve: { principal: true, second: false } });
      expect(JSON.stringify(p.vue("j1"))).toContain(m.titre);
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain(m.titre);
      for (const cible of ["tele", "j1", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain("zzzz");
    },
    "les indices arrivent un par un, à la même heure à la télé et au téléphone": (t) => {
      const p = auPremierExtrait(t.partie(3));
      const { debutA } = p.vue<Ecoute>("tele").extrait;
      INDICES_MS.forEach((ms, i) => {
        p.avancer(debutA + ms - 200 - p.maintenant);
        expect(p.vue<Saisie>("j1").indices).toHaveLength(i);
        p.avancer(400);
        expect(p.vue<Saisie>("j1").indices).toHaveLength(i + 1);
        expect(p.vue<Saisie>("j1").indices).toEqual(p.vue<Ecoute>("tele").indices);
      });
      expect(p.vue<Ecoute>("tele").indices.map((x) => x.etiquette)).toEqual(["Année", "Artiste", "Titre"]);
    },
    "l’exemple du champ ne donne aucun morceau de la partie": (t) => {
      for (const graine of [1, 2, 3, 4, 5]) {
        const p = t.partie(3, { graine });
        const exemples = new Set<string>();
        p.jusqua(() => {
          const v = p.vue<VueTelephoneBlindTest>("j1");
          if (v.etape === "saisie") exemples.add(v.exemple);
          return p.etat.sousPhase !== "jeu";
        }, "la fin");
        for (const { morceau } of etapesTele(p, "revelation")) for (const e of exemples) expect(e.includes(morceau.oeuvre ?? morceau.titre), `${e} / ${morceau.titre}`).toBe(false);
      }
    },
  },

  rendu: {
    "télé en écoute : la catégorie, les indices étiquetés, qui a trouvé quoi": async (t) => {
      const p = auPremierExtrait(t.partie(3));
      taper(p, "j1", "principal");
      p.avancer(INDICES_MS[1] + 500);
      const v = p.vue<Ecoute>("tele");
      const ecran = await p.ecran("tele");
      for (const texte of ["Extrait\u00a01 sur\u00a012", v.categorie.nom, "Année", v.indices[0]!.texte, "Titre", "Artiste"]) expect(ecran).toContain(texte);
      expect(ecran).toContain("trouvé");
      expect(ecran).toContain("pas encore");
    },
    "téléphone : l’exemple, l’essai raté rappelé, la moitié trouvée écrite dans sa case": async (t) => {
      const p = auPremierExtrait(t.partie(3));
      const m = p.reponse<ReponseBlindTest>();
      taper(p, "j1", "rien");
      expect(await p.ecran("j1")).toContain("zzzz qqqq");
      taper(p, "j1", "principal");
      const ecran = await p.ecran("j1");
      expect(ecran).toContain("C’est le titre");
      expect(ecran).toContain(m.titre);
      expect(ecran).toContain("à trouver");
    },
    "réponse et résultats : le titre et l’artiste, puis les scores": async (t) => {
      const p = auPremierExtrait(t.partie(3));
      const m = p.reponse<ReponseBlindTest>();
      taper(p, "j2", "tout");
      const { points } = p.vue<Saisie>("j2");
      p.finDeQuestion("j1");
      const revelation = await p.ecran("tele");
      expect(revelation).toContain(m.titre);
      expect(revelation).toContain(m.artiste);
      p.couper();
      expect(await p.ecran("tele")).toContain(points >= 1000 ? `1\u202f${String(points).slice(1)}` : String(points));
    },
  },
});

describe("Blind test : le catalogue", () => {
  it("de 260 à 340 morceaux, tous complets, sans doublon, trois au plus par artiste", () => {
    expect(MORCEAUX_BLIND_TEST.length).toBeGreaterThanOrEqual(260);
    expect(MORCEAUX_BLIND_TEST.length).toBeLessThanOrEqual(340);
    expect(new Set(MORCEAUX_BLIND_TEST.map((m) => m.id)).size).toBe(MORCEAUX_BLIND_TEST.length);
    const parArtiste = new Map<string, number>();
    for (const m of MORCEAUX_BLIND_TEST) {
      expect(m.extrait, m.titre).toMatch(/^https:\/\//);
      expect(m.pochette, m.titre).toMatch(/^https:\/\//);
      expect(m.annee, m.titre).toBeGreaterThan(1930);
      expect(m.annee, m.titre).toBeLessThanOrEqual(2026);
      expect(m.oeuvre !== undefined, m.titre).toBe(CATEGORIES_BLIND_TEST[m.categorie].famille === "ecran");
      parArtiste.set(m.artiste, (parArtiste.get(m.artiste) ?? 0) + 1);
    }
    expect([...parArtiste].filter(([, n]) => n > 3)).toEqual([]);
  });

  it("chaque catégorie a de quoi tenir une soirée, et l’année d’une chanson est dans sa décennie", () => {
    for (const [id, c] of Object.entries(CATEGORIES_BLIND_TEST)) {
      const morceaux = MORCEAUX_BLIND_TEST.filter((m) => m.categorie === id);
      expect(morceaux.filter((m) => m.niveau === 1).length, id).toBeGreaterThanOrEqual(5);
      expect(morceaux.length, id).toBeGreaterThanOrEqual(8);
      const decennie = /-(\d{4}|\d0)$/.exec(id)?.[1];
      if (c.famille !== "france" && c.famille !== "monde") continue;
      const debut = id.endsWith("60-70") ? 1960 : decennie!.length === 2 ? 1900 + Number(decennie) : Number(decennie);
      for (const m of morceaux) {
        expect(m.annee, `${id} ${m.titre}`).toBeGreaterThanOrEqual(debut);
        expect(m.annee, `${id} ${m.titre}`).toBeLessThan(debut + (id.endsWith("60-70") ? 20 : 10));
      }
    }
  });
});

describe("Blind test : le tirage", () => {
  const ctx = (graine: number, plus: Partial<Parameters<typeof tirerMorceaux>[0]> = {}) => ({ alea: new Alea(graine), manches: 12, numeroTour: 1, entrainement: false, dejaJoue: false, graineSoiree: graine * 31, ...plus });

  it("les cinq premiers extraits sont parmi les plus connus, et le premier est toujours une chanson", () => {
    let niveau2 = 0;
    for (let graine = 1; graine <= 80; graine++) {
      const morceaux = tirerMorceaux(ctx(graine));
      expect(morceaux).toHaveLength(12);
      expect(morceaux[0]!.oeuvre).toBeUndefined();
      expect(morceaux.slice(0, 5).every((m) => m.niveau === 1)).toBe(true);
      niveau2 += morceaux.filter((m) => m.niveau === 2).length;
    }
    // La difficulté monte à peine : un à quatre morceaux de niveau 2 par partie, en moyenne.
    expect(niveau2 / 80).toBeGreaterThan(1);
    expect(niveau2 / 80).toBeLessThan(4);
  });

  it("deux parties de la même soirée n’ont aucun morceau en commun", () => {
    for (let graine = 1; graine <= 80; graine++) {
      const soiree = { graineSoiree: graine * 31 };
      const premiere = new Set(tirerMorceaux(ctx(graine, soiree)).map((m) => m.id));
      for (let tour = 2; tour <= 12; tour++) {
        const suite = tirerMorceaux(ctx(graine * 1000 + tour, { ...soiree, numeroTour: tour, dejaJoue: true }));
        expect(suite.filter((m) => premiere.has(m.id)).map((m) => m.titre)).toEqual([]);
      }
    }
  });

  it("film, dessin animé et série reviennent à chaque partie ; les décennies et les autres écrans tournent", () => {
    const vues = new Set<string>();
    for (let graine = 1; graine <= 60; graine++) {
      const categories = tirerCategories(new Alea(graine), 12);
      expect(categories).toEqual(expect.arrayContaining(["film", "dessin-anime", "serie", "rap", "dance"]));
      categories.forEach((c) => vues.add(c));
    }
    expect(vues.size).toBe(Object.keys(CATEGORIES_BLIND_TEST).length);
  });

  it("les morceaux d’entraînement existent, et ne sortent jamais dans le vrai jeu", () => {
    for (const titre of ENTRAINEMENT) expect(MORCEAUX_BLIND_TEST.some((m) => m.titre === titre), titre).toBe(true);
    for (let graine = 1; graine <= 80; graine++) {
      expect(ENTRAINEMENT).toContain(tirerMorceaux(ctx(graine, { entrainement: true, manches: 1 }))[0]!.titre);
      expect(tirerMorceaux(ctx(graine)).some((m) => m.oeuvre === undefined && ENTRAINEMENT.includes(m.titre))).toBe(false);
    }
  });
});

describe("Blind test : l’entraînement", () => {
  it("un seul extrait ultra connu, la règle pas à pas, puis la fin signalée", () => {
    const t = instanceTest(blindTest, 3, { entrainement: true });
    t.fixerFinJeuA(t.h.maintenant() + 90_000);
    t.inst.demarrerIntro();
    t.inst.demarrerJeu();
    t.h.avancer(3_000);
    const derniere = <T>(cible: string): T => t.vues.filter((v) => v.cible === cible).at(-1)!.vue as T;
    const m = t.inst.bonneReponse!() as ReponseBlindTest;
    expect(ENTRAINEMENT).toContain(m.titre);
    expect(derniere<Saisie>("j1").pas.map((p) => p.fait)).toEqual([false, false, false]);
    t.inst.recevoir("j1", { manche: 1, texte: "zzzz" });
    expect(derniere<Saisie>("j1").pas.map((p) => p.fait)).toEqual([true, false, false]);
    t.inst.recevoir("j1", { manche: 1, texte: m.artiste });
    expect(derniere<Saisie>("j1").pas.map((p) => p.fait)).toEqual([true, true, false]);
    for (const id of ["j1", "j2", "j3"]) t.inst.recevoir(id, { manche: 1, texte: `${m.titre} ${m.artiste}` });
    expect(derniere<Revelation>("tele")).toMatchObject({ etape: "revelation", entrainement: true });
    t.h.avancer(6_000);
    expect(t.signaux.jeu).toBe(1);
    t.inst.detruire();
  });
});

describe("Blind test : les indices", () => {
  it("masque chaque lettre sauf la première de chaque mot", () => {
    const n = "\u00a0";
    expect(masquer("Indila")).toBe(`I${n}_${n}_${n}_${n}_${n}_`);
    expect(masquer("Daft Punk")).toBe(`D${n}_${n}_${n}_ P${n}_${n}_${n}_`);
    expect(masquer("AC/DC")).toBe(`A${n}_${n}_${n}_`);
  });

  it("dit le nombre de mots et la première lettre", () => {
    expect(decrire("Dernière danse")).toBe("2\u00a0mots, commence par D");
    expect(decrire("Papaoutai")).toBe("1\u00a0mot de 9\u00a0lettres, commence par P");
    expect(decrire("Waka Waka (This Time for Africa)")).toBe("2\u00a0mots, commence par W");
  });

  it("aucun indice du catalogue n’écrit la réponse", () => {
    for (const m of MORCEAUX_BLIND_TEST) {
      const texte = indicesDe(m).map((i) => i.texte).join(" | ").toLowerCase();
      for (const nom of [m.oeuvre, m.oeuvre === undefined ? m.titre : undefined, m.artiste]) if (nom && nom.length > 3 && !/^\d+$/.test(nom)) expect(texte, m.titre).not.toContain(nom.toLowerCase());
    }
  });
});

describe("Blind test : les points", () => {
  it("chaque moitié d’une chanson vaut de 500 à 250 ; un écran de 1000 à 500, son bonus de 200 à 100", () => {
    expect([0, ECOUTE_MS / 2, ECOUTE_MS, REPONDRE_MAX_MS].map((d) => pointsMoitie("principal", false, d))).toEqual([500, 375, 250, 250]);
    expect(pointsMoitie("second", false, 0)).toBe(500);
    expect([pointsMoitie("principal", true, 0), pointsMoitie("principal", true, ECOUTE_MS)]).toEqual([1000, 500]);
    expect([pointsMoitie("second", true, 0), pointsMoitie("second", true, ECOUTE_MS)]).toEqual([200, 100]);
  });
});

describe("Blind test : la voix", () => {
  const annonce = (manche: number, voix: string | null) => ({ etape: "annonce", manche, voix });
  it("parle une fois à l’annonce et à la révélation, jamais pendant l’extrait", () => {
    const intro = { etape: "intro" };
    expect(voixBlind(annonce(1, "blind.ecoute"), intro)).toEqual([{ id: "blind.ecoute" }]);
    expect(voixBlind(annonce(1, "blind.ecoute"), annonce(1, "blind.ecoute"))).toEqual([]);
    expect(voixBlind(annonce(2, null), { etape: "revelation", manche: 1 })).toEqual([]);
    expect(voixBlind({ etape: "ecoute", manche: 1, voix: "blind.film" }, annonce(1, "blind.film"))).toEqual([]);
    expect(voixBlind({ etape: "revelation", manche: 1, voix: "blind.reponse" }, { etape: "ecoute", manche: 1 })).toEqual([{ id: "blind.reponse" }]);
  });
  it("se tait quand la télé est rechargée en pleine partie, ou reçoit n’importe quoi", () => {
    expect(voixBlind(annonce(3, "blind.film"), null)).toEqual([]);
    for (const vue of [null, undefined, 3, "annonce", {}]) expect(voixBlind(vue, { etape: "intro" })).toEqual([]);
  });
  it("sur une vraie partie, chaque réplique tient avant la musique", () => {
    const t = instanceTest(blindTest, 3, { manches: 12, graine: 11 });
    t.fixerFinJeuA(t.h.maintenant() + 900_000);
    t.inst.demarrerIntro();
    t.inst.demarrerJeu();
    t.h.avancer(500_000);
    const vues = t.vues.filter((v) => v.cible === "tele").map((v) => v.vue);
    const dites = vues.flatMap((v, i) => (i === 0 ? [] : voixBlind(v, vues[i - 1]))).map((r) => r.id);
    expect(dites.filter((d) => d === "blind.film")).toHaveLength(1);
    expect(dites[0]).toBe("blind.ecoute");
    expect(dites).toContain("blind.reponse");
    t.inst.detruire();
  });
});
