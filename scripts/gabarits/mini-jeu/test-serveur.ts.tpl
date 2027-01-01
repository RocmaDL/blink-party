// Créé par « npm run nouveau-mini-jeu » : essais du mini-jeu « __NOM__ ».
// `verifierMiniJeu` ajoute seul la conformité au contrat, les mesures des bots, le rythme, les fuites et les écrans.
// À toi : les essais de TA règle, rangés par famille (docs/mini-jeux/normes.md, « Essais »). Une famille absente ou trop
// maigre est refusée, et un essai qui réussit encore quand le jeu est cassé exprès ne compte pas.
// Lancer : npm run verifier-mini-jeu -- __ID__ --rapide
import { expect } from "vitest";
import { __UPPER___MAX, __UPPER___MIN, type VueTele__PASCAL__, type VueTelephone__PASCAL__ } from "@blink/shared";
import { __CAMEL__ } from "../src/mini-jeux/__ID__.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Tele<E> = Extract<VueTele__PASCAL__, { etape: E }>;
type Saisie = Extract<VueTelephone__PASCAL__, { etape: "saisie" }>;

/** Envoie, pour la question en cours, une réponse à `ecart` du bon total (toujours dans la fourchette permise). */
function repondre(p: PartieEssai, id: string, ecart: number): string | null {
  const total = p.reponse<number>();
  return p.envoyer(id, { manche: p.vue<Saisie>(id).manche, valeur: total + (total > 100 ? -ecart : ecart) });
}

/** Joue toutes les questions jusqu’aux résultats ; `ecarts(derniere, manche)` donne l’écart de chacun. */
function jouerTout(p: PartieEssai, ecarts: (derniere: boolean, manche: number) => Record<string, number>): void {
  for (;;) {
    p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "une question ou la fin");
    if (p.etat.sousPhase !== "jeu") return;
    const { derniere, manche } = p.vue<Tele<"jeu">>("tele");
    for (const [id, ecart] of Object.entries(ecarts(derniere, manche))) repondre(p, id, ecart);
    p.jusqua(() => p.question("j1") === null, "la fin de la question");
  }
}

// TODO : réécrire chaque essai pour ton jeu. `t.partie(n)` lance une vraie partie dont les n joueurs (j1, j2…) attendent tes
// messages ; `p.envoyer`, `p.avancer`, `p.deconnecter`, `p.reconnecter`, `p.finir`, `p.vue`, `p.ecran` font le reste.
verifierMiniJeu<VueTelephone__PASCAL__, number>(__CAMEL__, {
  // Le message d’un joueur parfait pour cette vue, ou null s’il n’a rien à faire. Sert à mesurer les bots, le rythme et la durée.
  parfait: ({ vue, reponse }) => (vue.etape === "saisie" && vue.valeurEnvoyee === null ? { manche: vue.manche, valeur: reponse } : null),

  regle: {
    "les trois plus proches marquent 3, 2 et 1 points, quel que soit l’ordre des réponses": (t) => {
      const p = t.partie(4);
      repondre(p, "j1", 20);
      repondre(p, "j2", 3);
      repondre(p, "j3", 12);
      repondre(p, "j4", 0);
      expect(p.vue<Tele<"revelation">>("tele").reponses.map((r) => [r.joueurId, r.points])).toEqual([["j4", 3], ["j2", 2], ["j3", 1], ["j1", 0]]);
    },
    "au-dessus ou au-dessous, seul l’écart compte": (t) => {
      const p = t.partie(3);
      const total = p.reponse<number>();
      p.envoyer("j1", { manche: 1, valeur: total - 6 });
      p.envoyer("j2", { manche: 1, valeur: total + 5 });
      p.envoyer("j3", { manche: 1, valeur: total + 7 });
      expect(p.vue<Tele<"revelation">>("tele").reponses.map((r) => r.joueurId)).toEqual(["j2", "j1", "j3"]);
    },
    "les questions s’enchaînent, et seule la dernière est annoncée et comptée double": (t) => {
      const p = t.partie(3);
      const vues: Tele<"jeu">[] = [];
      jouerTout(p, () => {
        vues.push(p.vue<Tele<"jeu">>("tele"));
        return { j1: 0 };
      });
      expect(vues.map((v) => v.manche)).toEqual(vues.map((_, i) => i + 1));
      expect(vues.map((v) => v.derniere)).toEqual(vues.map((_, i) => i === vues.length - 1));
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 1, score: 3 * (vues.length + 1) });
    },
  },

  score: {
    "la réponse montre le total, la valeur et l’écart de chacun": (t) => {
      const p = t.partie(3);
      const total = p.reponse<number>();
      repondre(p, "j1", 0);
      repondre(p, "j2", 9);
      p.finDeQuestion("j3");
      expect(p.vue("tele")).toMatchObject({
        etape: "revelation",
        total,
        reponses: [
          { joueurId: "j1", valeur: total, ecart: 0, points: 3 },
          { joueurId: "j2", ecart: 9, points: 2 },
          { joueurId: "j3", valeur: null, ecart: null, points: 0 },
        ],
      });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", ecart: 9, points: 2, score: 2 });
    },
    "les résultats additionnent les points de toutes les questions": (t) => {
      const p = t.partie(3);
      repondre(p, "j1", 0);
      repondre(p, "j2", 9);
      p.finir();
      expect(p.vue<Tele<"resultats">>("tele").classement).toEqual([{ joueurId: "j1", score: 3 }, { joueurId: "j2", score: 2 }, { joueurId: "j3", score: 0 }]);
      expect(p.vue("j2")).toMatchObject({ etape: "resultats", rang: 2, score: 2 });
    },
    "quand deux joueurs se tiennent, la dernière question fait la différence": (t) => {
      const p = t.partie(3);
      jouerTout(p, (derniere, manche) => (derniere || manche % 2 === 0 ? { j2: 1, j1: 4, j3: 9 } : { j1: 1, j2: 4, j3: 9 }));
      expect(p.classement[0]).toBe("j2");
    },
  },

  departage: {
    "à points égaux, celui qui a le plus de totaux justes passe devant": (t) => {
      const p = t.partie(3);
      // Trois points chacun : j3 en une question, sans tomber juste, j2 en une question, pile dessus.
      repondre(p, "j3", 5);
      p.finDeQuestion("j1");
      p.jusquaQuestion();
      repondre(p, "j2", 0);
      p.finDeQuestion("j1");
      expect(p.finir()).toEqual(["j2", "j3", "j1"]);
    },
    "à écart égal, le premier à avoir répondu passe devant": (t) => {
      const p = t.partie(3);
      for (const id of ["j3", "j2", "j1"]) {
        repondre(p, id, 5);
        p.avancer(10);
      }
      expect(p.vue<Tele<"revelation">>("tele").reponses.map((r) => r.joueurId)).toEqual(["j3", "j2", "j1"]);
    },
  },

  messages: {
    "hors de la fourchette ou pas entier : refus qui rappelle la fourchette": (t) => {
      const p = t.partie(3);
      const refus = `Entre un nombre entier entre ${__UPPER___MIN} et ${__UPPER___MAX}.`;
      for (const valeur of [__UPPER___MIN - 1, __UPPER___MAX + 1, 50.5]) expect(p.envoyer("j1", { manche: 1, valeur }), String(valeur)).toBe(refus);
      expect(p.vue<Saisie>("j1").valeurEnvoyee).toBeNull();
    },
    "une deuxième réponse est refusée, la première est gardée": (t) => {
      const p = t.partie(3);
      expect(p.envoyer("j1", { manche: 1, valeur: 60 })).toBeNull();
      expect(p.envoyer("j1", { manche: 1, valeur: 61 })).toBe("Tu as déjà répondu.");
      expect(p.vue<Saisie>("j1").valeurEnvoyee).toBe(60);
    },
    "une réponse en retard ne compte pas pour la question suivante": (t) => {
      const p = t.partie(3);
      p.finDeQuestion();
      expect(p.envoyer("j1", { manche: 1, valeur: 60 })).toBe("Trop tard\u00a0: la question est finie.");
      p.jusquaQuestion();
      expect(p.envoyer("j1", { manche: 1, valeur: 60 })).toBe("Trop tard\u00a0: la question est finie.");
      expect(p.vue<Saisie>("j1").valeurEnvoyee).toBeNull();
    },
    "un message mal formé est refusé et ne compte pas comme une réponse": (t) => {
      const p = t.partie(3);
      for (const m of [{ manche: 1, valeur: "60" }, { valeur: 60 }, null, 60]) expect(p.envoyer("j1", m)).toBe("Message invalide.");
      expect(p.envoyer("j1", { manche: 1, valeur: 60 })).toBeNull();
    },
  },

  bots: {
    "chaque bot répond une fois par question, dans la fourchette affichée": (t) => {
      const p = t.partie(8, { humains: 0 });
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "revelation", "la réponse");
      expect(p.messages.map((m) => m.joueur).sort()).toEqual(p.joueurs);
      for (const { message } of p.messages) {
        const { valeur } = message as { valeur: number };
        expect(valeur).toBeGreaterThanOrEqual(__UPPER___MIN);
        expect(valeur).toBeLessThanOrEqual(__UPPER___MAX);
      }
    },
    "les bots ne répondent ni tous la même chose, ni tous ensemble": (t) => {
      const p = t.partie(8, { humains: 0, graine: 3 });
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "revelation", "la réponse");
      expect(new Set(p.messages.map((m) => (m.message as { valeur: number }).valeur)).size).toBeGreaterThan(2);
      expect(new Set(p.messages.map((m) => m.a)).size).toBeGreaterThan(6);
    },
  },

  absences: {
    "le dernier attendu s’en va : la réponse arrive sans attendre le chrono": (t) => {
      const p = t.partie(4);
      for (const id of ["j1", "j2", "j3"]) repondre(p, id, 10);
      expect(p.vue("tele")).toMatchObject({ etape: "jeu", attendus: ["j4"] });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
      expect(p.finir().at(-1)).toBe("j4");
    },
    "un joueur parti est dernier, même s’il menait": (t) => {
      const p = t.partie(4);
      repondre(p, "j1", 0);
      p.deconnecter("j1");
      expect(p.finir().at(-1)).toBe("j1");
    },
  },

  reconnexion: {
    "revenu à temps, on peut encore répondre et gagner": (t) => {
      const p = t.partie(4);
      p.deconnecter("j2");
      p.avancer(5_000);
      p.reconnecter("j2");
      expect(p.vue<Saisie>("j2")).toMatchObject({ etape: "saisie", finA: p.vue<Tele<"jeu">>("tele").finA, valeurEnvoyee: null });
      expect(repondre(p, "j2", 0)).toBeNull();
      expect(p.finir()[0]).toBe("j2");
    },
    "revenu après avoir répondu, on retrouve sa réponse": (t) => {
      const p = t.partie(4);
      p.envoyer("j3", { manche: 1, valeur: 77 });
      p.deconnecter("j3");
      p.avancer(1_000);
      p.reconnecter("j3");
      expect(p.vue<Saisie>("j3").valeurEnvoyee).toBe(77);
      expect(p.envoyer("j3", { manche: 1, valeur: 78 })).toBe("Tu as déjà répondu.");
    },
  },

  bornes: {
    "à 3 joueurs, tout le monde répond et tout le monde est classé": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) repondre(p, id, 1);
      expect(p.vue<Tele<"revelation">>("tele").reponses).toHaveLength(3);
      p.finir();
      expect(p.vue<Tele<"resultats">>("tele").classement).toHaveLength(3);
    },
    "à 10 joueurs, le dixième est attendu, classé et montré": (t) => {
      const p = t.partie(10);
      for (const id of p.joueurs.slice(0, 9)) repondre(p, id, 9);
      expect(p.vue("tele")).toMatchObject({ etape: "jeu", attendus: ["j10"] });
      repondre(p, "j10", 0);
      expect(p.finir()[0]).toBe("j10");
    },
  },

  temps: {
    "personne ne répond : chaque question laisse 60 s, et la partie s’arrête seule après la sixième": (t) => {
      const p = t.partie(3);
      expect(p.vue<Saisie>("j1").finA - p.maintenant).toBe(60_000);
      p.finDeQuestion();
      expect(p.vue("tele")).toMatchObject({ etape: "revelation", manche: 1, manches: 6 });
      p.finir();
      expect(p.temps).toBe(6 * 65_000);
      expect(p.maintenant).toBeLessThan(p.finJeuA);
      expect(new Set(p.classement).size).toBe(3);
    },
    "l’entraînement pose une seule question, facile et sans points doubles": (t) => {
      const p = t.partie(3, { entrainement: true });
      expect(p.vue("tele")).toMatchObject({ manche: 1, manches: 1, derniere: false });
      expect(p.vue<Tele<"jeu">>("tele").nombres).toHaveLength(3);
      p.finir();
      expect(p.temps).toBe(65_000);
    },
    "phase raccourcie par le moteur : le chrono affiché s’arrête à la vraie fin": (t) => {
      const p = t.partie(3, { dureeJeuMs: 12_000 });
      expect(p.vue<Tele<"jeu">>("tele").finA - p.maintenant).toBe(12_000);
      expect(p.vue<Saisie>("j2").finA - p.maintenant).toBe(12_000);
    },
  },

  secret: {
    "aucun écran ne reçoit le total avant la réponse": (t) => {
      const p = t.partie(3);
      const total = p.reponse<number>();
      p.envoyer("j1", { manche: 1, valeur: total === 60 ? 61 : 60 });
      const enJeu = p.vues.filter((v) => v.sousPhase === "jeu");
      expect(enJeu.length).toBeGreaterThan(0);
      for (const { vue } of enJeu) expect(Object.values(vue as object)).not.toContain(total);
    },
    "la télé dit qui a répondu, jamais quoi": (t) => {
      const p = t.partie(3);
      p.envoyer("j1", { manche: 1, valeur: 123 });
      expect(p.vue("tele")).toMatchObject({ repondus: ["j1"], attendus: ["j2", "j3"] });
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible))).not.toContain("123");
    },
  },

  rendu: {
    "télé en jeu : le calcul, et qui a répondu": async (t) => {
      const p = t.partie(3);
      const { nombres } = p.vue<Tele<"jeu">>("tele");
      p.envoyer("j1", { manche: 1, valeur: 60 });
      const ecran = await p.ecran("tele");
      for (const n of nombres) expect(ecran).toContain(String(n));
      expect(ecran).toContain("a répondu");
      expect(ecran).toContain("calcule");
    },
    "téléphone en jeu : la fourchette, puis la réponse envoyée": async (t) => {
      const p = t.partie(3);
      expect(await p.ecran("j1")).toContain(`(${__UPPER___MIN} à ${__UPPER___MAX})`);
      p.envoyer("j1", { manche: 1, valeur: 142 });
      expect(await p.ecran("j1")).toContain("142");
    },
    "réponse : le total et les points ; à la fin, le rang sur chaque téléphone": async (t) => {
      const p = t.partie(3);
      const total = p.reponse<number>();
      repondre(p, "j2", 0);
      p.finDeQuestion("j1");
      expect(await p.ecran("tele")).toContain(String(total));
      expect(await p.ecran("j2")).toContain("+3");
      p.finir();
      expect(await p.ecran("j2")).toMatch(/Ton rang\n1/);
    },
  },
});
