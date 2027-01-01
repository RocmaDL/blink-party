// Essais du mini-jeu « Grand quiz », rangés par famille (voir docs/mini-jeux/normes.md). Le banc commun ajoute la
// conformité au contrat, les mesures des bots, le rythme, la durée, les fuites et les écrans.
import { expect } from "vitest";
import { GRAND_QUIZ_REPONSE_MS, type IndexChoixQuiz, type VueTeleGrandQuiz, type VueTelephoneGrandQuiz } from "@blink/shared";
import { grandQuiz, type ReponseGrandQuiz } from "../src/mini-jeux/grand-quiz.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Tele<E extends VueTeleGrandQuiz["etape"]> = Extract<VueTeleGrandQuiz, { etape: E }>;
type Telephone<E extends VueTelephoneGrandQuiz["etape"]> = Extract<VueTelephoneGrandQuiz, { etape: E }>;

const bonne = (p: PartieEssai): IndexChoixQuiz => p.reponse<ReponseGrandQuiz>().bonne;
const faux = (p: PartieEssai): IndexChoixQuiz => ((bonne(p) + 1) % 4) as IndexChoixQuiz;
const ouverte = (p: PartieEssai): Tele<"question"> => p.vue<Tele<"question">>("tele");

/** Répond juste ou faux à la question ouverte. */
const repondre = (p: PartieEssai, id: string, juste: boolean): string | null => p.envoyer(id, { reponse: juste ? bonne(p) : faux(p), question: ouverte(p).numero });

/** Avance jusqu’à `ms` après l’ouverture de la question (sans reculer). */
function a(p: PartieEssai, ms: number): void {
  const reste = ouverte(p).ouverteA + ms - p.maintenant;
  if (reste > 0) p.avancer(reste);
}

/** Ce que fait chacun à une question : juste ou faux, et quand (ms après l’ouverture ; aussitôt par défaut). */
type Plan = Record<string, boolean | readonly [boolean, number]>;

/** Joue la prochaine question (dans l’ordre du plan), et rend la vue télé de la question. */
function jouerQuestion(p: PartieEssai, plan: Plan): Tele<"question"> {
  p.jusquaQuestion(Object.keys(plan)[0]);
  const vue = ouverte(p);
  for (const [id, quoi] of Object.entries(plan)) {
    const [juste, ms] = typeof quoi === "boolean" ? [quoi, 0] : quoi;
    a(p, ms);
    expect(repondre(p, id, juste), id).toBeNull();
  }
  return vue;
}

/** La question est close pour ce joueur : sans attendre si tout le monde a répondu. */
const fermer = (p: PartieEssai, id = "j1"): void => p.jusqua(() => p.question(id) === null, "la fin de la question");

/** Joue toute la partie avec le même plan, et rend les questions vues par la télé. */
function jouerTout(p: PartieEssai, plan: Plan): Tele<"question">[] {
  const questions: Tele<"question">[] = [];
  for (;;) {
    p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "une question ou la fin");
    if (p.etat.sousPhase !== "jeu") return questions;
    questions.push(jouerQuestion(p, plan));
    // Attendre la fermeture : sur un jeu cassé qui ignore les réponses, la boucle ne doit pas rejouer la même question.
    fermer(p, Object.keys(plan)[0]);
  }
}

const revelation = (p: PartieEssai): Tele<"revelation"> => p.vue<Tele<"revelation">>("tele");
const gainsDe = (p: PartieEssai): [string, boolean, number][] => revelation(p).gains.map((g) => [g.joueurId, g.juste, g.points]);

/** Toutes les clés d’un objet JSON, à toute profondeur. */
function cles(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(cles);
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => [k, ...cles(x)]);
  return [];
}

verifierMiniJeu<VueTelephoneGrandQuiz, ReponseGrandQuiz>(grandQuiz, {
  delaisCourts: "Le temps est le jeu : on répond vite à une question de quiz, comme à l’extrait du Blind test.",
  parfait: ({ vue, reponse }) => (vue.etape === "question" && vue.maReponse === null ? { reponse: reponse.bonne, question: vue.numero } : null),

  regle: {
    "dix questions, trois faciles, quatre moyennes, trois difficiles, jamais deux fois la même catégorie de suite, puis la fin": (t) => {
      for (const graine of [1, 2, 3]) {
        const p = t.partie(3, { graine });
        const questions = jouerTout(p, { j1: true, j2: false, j3: true });
        expect(questions.map((q) => q.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(questions.map((q) => q.niveau)).toEqual(["facile", "facile", "facile", "moyen", "moyen", "moyen", "moyen", "difficile", "difficile", "difficile"]);
        for (let i = 1; i < questions.length; i++) expect(questions[i]!.categorie, `question ${i + 1}`).not.toBe(questions[i - 1]!.categorie);
        expect(new Set(questions.map((q) => q.enonce + JSON.stringify(q.support))).size).toBe(10);
        expect(p.maintenant).toBeLessThan(p.finJeuA);
      }
    },
    "juste aussitôt vaut 150, juste à mi-temps 125, faux 0": (t) => {
      const p = t.partie(3);
      jouerQuestion(p, { j1: true, j2: [true, 7_500], j3: [false, 7_600] });
      expect(gainsDe(p)).toEqual([["j1", true, 150], ["j2", true, 125], ["j3", false, 0]]);
      expect(revelation(p).plusRapide).toBe("j1");
      expect(revelation(p).gains.find((g) => g.joueurId === "j2")!.ms).toBe(7_500);
    },
    "juste à la dernière seconde vaut encore 100": (t) => {
      const p = t.partie(3);
      jouerQuestion(p, { j2: false, j3: false, j1: [true, 14_900] });
      expect(gainsDe(p)[0]).toEqual(["j1", true, 100]);
    },
    "personne ne répond : personne ne marque et la question suivante arrive": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      p.finDeQuestion();
      expect(revelation(p).gains).toEqual(["j1", "j2", "j3"].map((joueurId) => ({ joueurId, juste: false, points: 0, ms: null })));
      expect(revelation(p).plusRapide).toBeNull();
      p.jusquaQuestion();
      expect(ouverte(p).numero).toBe(2);
    },
    "la question se ferme dès que tout le monde a répondu, sans attendre les 15 s": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const debut = p.maintenant;
      repondre(p, "j1", true);
      repondre(p, "j2", true);
      expect(p.vue("tele")).toMatchObject({ etape: "question", repondus: ["j1", "j2"] });
      repondre(p, "j3", false);
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
      expect(p.maintenant).toBe(debut);
    },
    "à l’entraînement, une seule question facile, sans points, finie en moins de 90 s": (t) => {
      const p = t.partie(3, { entrainement: true });
      const questions = jouerTout(p, { j1: true, j2: true, j3: false });
      expect(questions.map((q) => [q.numero, q.total, q.niveau])).toEqual([[1, 1, "facile"]]);
      const rev = p.vues.map((v) => v.vue as VueTeleGrandQuiz).find((v): v is Tele<"revelation"> => v.etape === "revelation")!;
      expect(rev.gains.map((g) => [g.juste, g.points])).toEqual([[true, 0], [true, 0], [false, 0]]);
      expect(p.temps).toBeLessThan(90_000);
    },
  },

  score: {
    "les points s’ajoutent de question en question, et le téléphone dit le total": (t) => {
      const p = t.partie(3);
      jouerQuestion(p, { j1: true, j2: [true, 7_500], j3: false });
      expect(p.vue("j1")).toMatchObject({ etape: "revelation", juste: true, points: 150, cumul: 150 });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", juste: true, points: 125, cumul: 125 });
      expect(p.vue("j3")).toMatchObject({ etape: "revelation", juste: false, points: 0, cumul: 0 });
      jouerQuestion(p, { j2: true, j1: false, j3: false });
      expect(p.vue("j1")).toMatchObject({ points: 0, cumul: 150 });
      expect(p.vue("j2")).toMatchObject({ points: 150, cumul: 275 });
      expect(revelation(p).totaux).toEqual([{ joueurId: "j2", points: 275 }, { joueurId: "j1", points: 150 }, { joueurId: "j3", points: 0 }]);
    },
    "le classement final suit le total des points, avec le détail question par question": (t) => {
      const p = t.partie(3);
      jouerTout(p, { j3: true, j1: [true, 7_500], j2: [false, 7_600] });
      const v = p.vue<Tele<"resultats">>("tele");
      expect(v.classement).toEqual([{ joueurId: "j3", points: 1500 }, { joueurId: "j1", points: 1250 }, { joueurId: "j2", points: 0 }]);
      expect(v.tableau).toEqual([
        { joueurId: "j3", points: Array(10).fill(150) },
        { joueurId: "j1", points: Array(10).fill(125) },
        { joueurId: "j2", points: Array(10).fill(0) },
      ]);
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 2, cumul: 1250 });
      expect(p.classement).toEqual(["j3", "j1", "j2"]);
    },
  },

  departage: {
    "à points égaux, le plus de bonnes réponses passe devant": (t) => {
      const p = t.partie(3);
      // j1 : trois bonnes réponses lentes (3 × 100). j2 : deux rapides (2 × 150), puis une fausse.
      for (const j2 of [true, true, false]) jouerQuestion(p, { j2, j3: false, j1: [true, 14_900] });
      expect(p.vue("j1")).toMatchObject({ cumul: 300 });
      expect(p.vue("j2")).toMatchObject({ cumul: 300 });
      expect(p.couper()).toEqual(["j1", "j2", "j3"]);
      expect(p.vue<Tele<"resultats">>("tele").issue).toEqual({ gagnant: true, departage: grandQuiz.declaration.regleDepartage.fr });
    },
    "points et bonnes réponses égaux : le plus rapide au total passe devant": (t) => {
      for (const [vite, lent] of [["j1", "j2"], ["j2", "j1"]] as const) {
        const p = t.partie(3);
        jouerQuestion(p, { [vite]: true, j3: false, [lent]: [true, 140] });
        expect(p.vue(vite)).toMatchObject({ cumul: 150 });
        expect(p.vue(lent)).toMatchObject({ cumul: 150 });
        expect(p.couper()).toEqual([vite, lent, "j3"]);
      }
    },
  },

  messages: {
    "un message mal formé est refusé et ne compte pas": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      for (const m of [{ reponse: "1", question: 1 }, { reponse: 1 }, null, 2, { reponse: 1.5, question: 1 }, { choix: 1, question: 1 }]) expect(p.envoyer("j1", m), JSON.stringify(m)).toBe("Message invalide.");
      expect(p.vue<Telephone<"question">>("j1").maReponse).toBeNull();
      expect(repondre(p, "j1", true)).toBeNull();
    },
    "hors des quatre réponses : refusé": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      for (const reponse of [4, -1, 9]) expect(p.envoyer("j1", { reponse, question: 1 }), String(reponse)).toBe("Message invalide.");
      expect(ouverte(p).repondus).toEqual([]);
    },
    "une deuxième réponse est refusée, la première est gardée": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(repondre(p, "j1", false)).toBeNull();
      const premiere = p.vue<Telephone<"question">>("j1").maReponse;
      expect(premiere).not.toBeNull();
      expect(repondre(p, "j1", true)).toBe("Tu as déjà répondu.");
      expect(p.vue<Telephone<"question">>("j1").maReponse).toBe(premiere);
      repondre(p, "j2", false);
      repondre(p, "j3", false);
      expect(gainsDe(p)[0]).toEqual(["j1", false, 0]);
    },
    "une réponse pour une autre question est ignorée": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(p.envoyer("j1", { reponse: bonne(p), question: 2 })).toBeNull();
      expect(p.vue<Telephone<"question">>("j1").maReponse).toBeNull();
      expect(ouverte(p).repondus).toEqual([]);
    },
    "avant la question ou après sa fermeture, une réponse est refusée": (t) => {
      const p = t.partie(3);
      expect(p.vue("tele")).toMatchObject({ etape: "annonce" });
      expect(p.envoyer("j1", { reponse: 0, question: 1 })).toBe("Attends la question.");
      jouerQuestion(p, { j1: true, j2: true, j3: true });
      expect(p.envoyer("j1", { reponse: 0, question: 1 })).toBe("Trop tard\u00a0: la question est finie.");
    },
  },

  bots: {
    "chaque bot répond une fois par question, une des quatre réponses, à la question en cours": (t) => {
      const p = t.partie(8, { humains: 0 });
      p.finir();
      for (const id of p.joueurs) {
        const siens = p.messages.filter((m) => m.joueur === id);
        expect(siens.map((m) => (m.message as { question: number }).question)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      }
      for (const { message, refus } of p.messages) {
        expect(refus).toBeNull();
        expect([0, 1, 2, 3]).toContain((message as { reponse: number }).reponse);
      }
    },
    "ils trouvent plus souvent les faciles que les difficiles, jamais tout, et à des moments différents": (t) => {
      const justes = { facile: [0, 0], moyen: [0, 0], difficile: [0, 0] };
      const delais: number[] = [];
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(6, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const r = v.vue as VueTeleGrandQuiz;
          if (v.cible !== "tele" || r.etape !== "revelation") continue;
          for (const g of r.gains) {
            justes[r.niveau][g.juste ? 0 : 1]! += 1;
            if (g.ms !== null) delais.push(g.ms);
          }
        }
      }
      const taux = ([oui, non]: number[]): number => oui! / (oui! + non!);
      expect(taux(justes.facile)).toBeGreaterThan(taux(justes.moyen));
      expect(taux(justes.moyen)).toBeGreaterThan(taux(justes.difficile));
      expect(taux(justes.facile)).toBeLessThan(0.97);
      expect(taux(justes.difficile)).toBeGreaterThan(0.1);
      expect(Math.min(...delais)).toBeGreaterThanOrEqual(1_000);
      expect(Math.max(...delais) - Math.min(...delais)).toBeGreaterThan(8_000);
    },
  },

  absences: {
    "le dernier attendu s’en va : la question se ferme sans attendre, et il marque 0": (t) => {
      const p = t.partie(4);
      jouerQuestion(p, { j1: true, j2: true, j3: false });
      expect(p.vue("tele")).toMatchObject({ etape: "question", repondus: ["j1", "j2", "j3"] });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
      expect(revelation(p).gains.find((g) => g.joueurId === "j4")).toEqual({ joueurId: "j4", juste: false, points: 0, ms: null });
    },
    "un joueur parti en pleine question n’est pas attendu, marque 0 et finit dernier": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.deconnecter("j1");
      const debut = p.maintenant;
      jouerQuestion(p, { j2: true, j3: true, j4: false });
      expect(p.maintenant).toBe(debut);
      expect(gainsDe(p).find(([id]) => id === "j1")).toEqual(["j1", false, 0]);
      jouerQuestion(p, { j2: true, j3: false, j4: true });
      expect(p.finir().at(-1)).toBe("j1");
    },
    "tout le monde s’en va : le jeu s’arrête au lieu d’enchaîner les questions": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      for (const id of ["j1", "j2", "j3"]) p.hote.deconnecter(id);
      p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu");
      expect(p.temps).toBeLessThan(30_000);
    },
    "tout le monde part pendant l’annonce : la question se ferme dès son ouverture, sans attendre 15 s": (t) => {
      const p = t.partie(3);
      p.jusqua(() => (p.vue("tele") as { etape?: string } | null)?.etape === "annonce", "l’annonce");
      for (const id of ["j1", "j2", "j3"]) p.hote.deconnecter(id);
      p.avancer(2_000);
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
    },
  },

  reconnexion: {
    "revenu à temps, on retrouve la question et on peut encore marquer": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.deconnecter("j2");
      p.avancer(3_000);
      p.reconnecter("j2");
      expect(p.vue<Telephone<"question">>("j2")).toMatchObject({ etape: "question", numero: 1, maReponse: null, fermeA: ouverte(p).fermeA });
      expect(repondre(p, "j2", true)).toBeNull();
      jouerQuestion(p, { j1: false, j3: false, j4: false });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", juste: true, points: 140 });
    },
    "revenu après avoir répondu, on retrouve sa réponse et on ne peut pas en changer": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      repondre(p, "j3", false);
      const choisie = p.vue<Telephone<"question">>("j3").maReponse;
      p.deconnecter("j3");
      p.avancer(1_000);
      p.reconnecter("j3");
      expect(p.vue<Telephone<"question">>("j3").maReponse).toBe(choisie);
      expect(repondre(p, "j3", true)).toBe("Tu as déjà répondu.");
    },
  },

  bornes: {
    "à 3 joueurs, tout le monde répond et tout le monde est classé": (t) => {
      const p = t.partie(3);
      jouerTout(p, { j1: true, j2: [true, 7_500], j3: false });
      expect(p.classement).toEqual(["j1", "j2", "j3"]);
      expect(p.vue<Tele<"resultats">>("tele").classement).toHaveLength(3);
    },
    "à 10 joueurs, le dixième est attendu, compté et classé": (t) => {
      const p = t.partie(10);
      jouerQuestion(p, { j1: false, j2: false, j3: false, j4: false, j5: false, j6: false, j7: false, j8: false, j9: false });
      expect(p.vue("tele")).toMatchObject({ etape: "question" });
      expect(repondre(p, "j10", true)).toBeNull();
      expect(revelation(p).gains).toHaveLength(10);
      expect(revelation(p).plusRapide).toBe("j10");
      expect(p.couper()[0]).toBe("j10");
    },
  },

  temps: {
    "personne ne répond : chaque question se ferme au bout de 15 s, et le jeu s’arrête après la dixième": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(ouverte(p).fermeA - ouverte(p).ouverteA).toBe(GRAND_QUIZ_REPONSE_MS);
      expect(p.vue<Telephone<"question">>("j1").fermeA).toBe(ouverte(p).fermeA);
      p.finir();
      expect(p.maintenant).toBeLessThan(p.finJeuA);
      expect(p.vues.filter((v) => v.cible === "tele" && (v.vue as { etape: string }).etape === "revelation")).toHaveLength(10);
      expect(new Set(p.classement).size).toBe(3);
    },
    "à 15 s pile ou après, la réponse est refusée et ne rapporte rien": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const question = ouverte(p).numero;
      const b = bonne(p);
      a(p, GRAND_QUIZ_REPONSE_MS);
      expect(p.envoyer("j1", { reponse: b, question })).toBe("Trop tard\u00a0: la question est finie.");
      expect(gainsDe(p)[0]).toEqual(["j1", false, 0]);
    },
    "phase raccourcie par le moteur : la question se ferme à la vraie fin": (t) => {
      const p = t.partie(3, { dureeJeuMs: 10_000 });
      p.jusquaQuestion();
      expect(ouverte(p).fermeA).toBe(p.finJeuA);
      expect(p.vue<Telephone<"question">>("j2").fermeA).toBe(p.finJeuA);
    },
    "coupé en pleine question, les réponses déjà envoyées comptent": (t) => {
      const p = t.partie(3);
      jouerQuestion(p, { j2: true });
      expect(p.couper()[0]).toBe("j2");
      expect(p.vue("j2")).toMatchObject({ etape: "resultats", rang: 1, cumul: 150 });
    },
  },

  secret: {
    "aucune vue de téléphone pendant une question ne contient la bonne réponse": (t) => {
      const p = t.partie(4, { humains: 1 });
      const secrets: string[] = [];
      for (let i = 0; i < 10; i++) {
        p.jusquaQuestion();
        secrets.push(p.reponse<ReponseGrandQuiz>().cle);
        repondre(p, "j1", i % 2 === 0);
        fermer(p);
      }
      const enQuestion = p.vues.filter((v) => v.cible !== "tele" && (v.vue as { etape: string }).etape === "question");
      expect(enQuestion.length).toBeGreaterThan(10);
      for (const { vue } of enQuestion) {
        expect(Object.keys(vue as object).sort()).toEqual(["categorie", "choix", "enonce", "etape", "fermeA", "maReponse", "numero", "ouverteA", "total"]);
        expect(cles(vue)).not.toContain("bonne");
        for (const cle of secrets) expect(JSON.stringify(vue)).not.toContain(cle);
      }
    },
    "la télé dit qui a répondu, jamais quoi": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const avant = ouverte(p);
      expect(repondre(p, "j1", true)).toBeNull();
      expect(ouverte(p)).toEqual({ ...avant, repondus: ["j1"], attendus: ["j2", "j3"] });
      expect(p.vue<Telephone<"question">>("j2").maReponse).toBeNull();
    },
    "la bonne réponse change de place d’une question à l’autre": (t) => {
      const places = new Set<number>();
      for (const graine of [1, 2, 3, 4]) {
        const p = t.partie(3, { graine });
        p.jusquaQuestion();
        places.add(bonne(p));
      }
      expect(places.size).toBeGreaterThan(1);
    },
  },

  rendu: {
    "télé, question ouverte : l’énoncé, la catégorie et les réponses en mots": async (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const ecran = await p.ecran("tele");
      expect(ecran).toContain(ouverte(p).enonce);
      expect(ecran).toContain(ouverte(p).categorie);
      expect(ouverte(p).choix.some((c) => "texte" in c)).toBe(true);
      for (const c of ouverte(p).choix) if ("texte" in c) expect(ecran).toContain(c.texte);
    },
    "téléphone, question ouverte : l’énoncé, puis la réponse envoyée": async (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const avant = await p.ecran("j1");
      expect(avant).toContain(p.vue<Telephone<"question">>("j1").enonce);
      expect(avant).not.toContain("Réponse envoyée");
      repondre(p, "j1", true);
      expect(await p.ecran("j1")).toContain("Réponse envoyée");
    },
    "résultats : le total de chacun": async (t) => {
      const p = t.partie(3);
      jouerTout(p, { j3: true, j1: [true, 7_500], j2: false });
      const ecran = await p.ecran("tele");
      expect(ecran).toMatch(/1[\s\u00a0\u202f]?500/);
      expect(ecran).toMatch(/1[\s\u00a0\u202f]?250/);
    },
  },
});
