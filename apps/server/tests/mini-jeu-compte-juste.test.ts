// Essais du mini-jeu « Compte juste », rangés par famille (voir docs/mini-jeux/normes.md). Le banc commun ajoute la
// conformité au contrat, les mesures des bots, le rythme, la durée, les fuites et les écrans.
import { expect } from "vitest";
import { COMPTE_JUSTE_MAX, COMPTE_JUSTE_MIN, type VueTeleCompteJuste, type VueTelephoneCompteJuste } from "@blink/shared";
import { compteJuste } from "../src/mini-jeux/compte-juste.js";
import { chargerEcrans, rendreHtml } from "./conformite/ecrans.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

type Tele<E extends VueTeleCompteJuste["etape"]> = Extract<VueTeleCompteJuste, { etape: E }>;
type Telephone<E extends VueTelephoneCompteJuste["etape"]> = Extract<VueTelephoneCompteJuste, { etape: E }>;

/** Un nombre à `ecart` du bon, toujours dans les bornes. */
function aEcart(p: PartieEssai, ecart: number): { valeur: number } {
  const bon = p.reponse<number>();
  return { valeur: bon + ecart <= COMPTE_JUSTE_MAX ? bon + ecart : bon - ecart };
}

/** Joue le pot en cours : l’écart de chacun, ou `null` pour qui se tait. Tous les présents doivent y être pour qu’il se ferme. */
function jouerPot(p: PartieEssai, ecarts: Record<string, number>): void {
  p.jusquaQuestion(Object.keys(ecarts)[0]);
  for (const [id, ecart] of Object.entries(ecarts)) expect(p.envoyer(id, aEcart(p, ecart)), id).toBeNull();
}

/** Le pot est fermé pour j1 : sans attendre si tout le monde a répondu. */
const fermer = (p: PartieEssai): void => p.jusqua(() => p.question("j1") === null, "la fin du pot");

/** Joue toute la partie avec les mêmes écarts à chaque pot, et rend les pots vus par la télé. */
function jouerTout(p: PartieEssai, ecarts: Record<string, number>): Tele<"saisie">[] {
  const pots: Tele<"saisie">[] = [];
  for (;;) {
    p.jusqua(() => p.question("j1") !== null || p.etat.sousPhase !== "jeu", "un pot ou la fin");
    if (p.etat.sousPhase !== "jeu") return pots;
    pots.push(p.vue<Tele<"saisie">>("tele"));
    jouerPot(p, ecarts);
    fermer(p);
  }
}

/** Tape un nombre sans l’envoyer. */
const taper = (p: PartieEssai, id: string, valeur: number | null): string | null => p.envoyer(id, { valeur, brouillon: true });

verifierMiniJeu<VueTelephoneCompteJuste, number>(compteJuste, {
  parfait: ({ vue, reponse }) => (vue.etape === "saisie" && vue.valeurEnvoyee === null ? { valeur: reponse } : null),

  regle: {
    "le plus proche emporte les points du pot, au-dessus comme au-dessous": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      const bon = p.reponse<number>();
      for (const [id, d] of [["j1", 9], ["j2", -3], ["j3", 6], ["j4", 12]] as const) p.envoyer(id, { valeur: bon + d });
      const v = p.vue<Tele<"revelation">>("tele");
      expect(v.reponses.map((r) => [r.joueurId, r.ecart, r.gain])).toEqual([["j2", 3, 100], ["j3", 6, 50], ["j1", 9, 25], ["j4", 12, 0]]);
    },
    "un compte juste vaut le double, et deux joueurs à égalité gagnent autant": (t) => {
      const p = t.partie(4);
      jouerPot(p, { j1: 0, j2: 0, j3: 5, j4: 8 });
      expect(p.vue<Tele<"revelation">>("tele").reponses.map((r) => [r.joueurId, r.gain]).sort()).toEqual([["j1", 200], ["j2", 200], ["j3", 50], ["j4", 25]]);
    },
    "personne ne répond : le pot ne rapporte rien et la partie continue": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      p.finDeQuestion();
      expect(p.vue<Tele<"revelation">>("tele").reponses.every((r) => r.gain === 0 && r.valeur === null)).toBe(true);
      p.jusquaQuestion();
      expect(p.vue<Tele<"saisie">>("tele").pot).toBe(2);
    },
    "cinq pots qui grossissent, 100, 100, 200, 200, puis un dernier à 300 annoncé d’avance": (t) => {
      const p = t.partie(3);
      const pots = jouerTout(p, { j1: 1, j2: 2, j3: 3 });
      expect(pots.map((v) => [v.pot, v.pots, v.points, v.dernier])).toEqual([[1, 5, 100, false], [2, 5, 100, false], [3, 5, 200, false], [4, 5, 200, false], [5, 5, 300, true]]);
      const provisoires = p.vues.filter((v) => v.cible === "tele" && (v.vue as { etape: string }).etape === "classement").map((v) => v.vue);
      expect(provisoires).toMatchObject([{ points: 300, dernier: true }]);
    },
    "un pot plein pour commencer et pour finir, et entre les deux chacune des trois autres épreuves": (t) => {
      const ordres = new Set<string>();
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const modes = jouerTout(t.partie(3, { graine }), { j1: 1, j2: 2, j3: 3 }).map((v) => v.mode);
        expect([modes[0], modes[4]]).toEqual(["coup-d-oeil", "coup-d-oeil"]);
        expect(modes.slice(1, 4).sort()).toEqual(["perce", "tri", "une-par-une"]);
        ordres.add(modes.join());
      }
      expect(ordres.size).toBeGreaterThan(1);
    },
    "les pots se corsent : le dernier contient plus de pièces que le premier": (t) => {
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(3, { graine });
        const pleins: number[] = [];
        while (pleins.length < 5) {
          p.jusquaQuestion();
          pleins.push(p.reponse<number>());
          jouerPot(p, { j1: 1, j2: 2, j3: 3 });
        }
        expect(pleins[0]).toBeLessThanOrEqual(90);
        expect(pleins[4]).toBeGreaterThanOrEqual(150);
      }
    },
    "à l’entraînement, un seul pot de quelques pièces, marqué comme un essai": (t) => {
      const p = t.partie(4, { entrainement: true });
      const pots = jouerTout(p, { j1: 0, j2: 1, j3: 2, j4: 3 });
      expect(pots).toMatchObject([{ pot: 1, pots: 1, essai: true, dernier: false, mode: "coup-d-oeil" }]);
      const revelation = p.vues.find((v) => (v.vue as { etape: string }).etape === "revelation")!.vue as Tele<"revelation">;
      expect(revelation.bonNombre).toBeLessThanOrEqual(12);
    },
    "le nombre à trouver est bien celui que la télé montre, à chaque épreuve": (t) => {
      const p = t.partie(3, { graine: 8 });
      const vus = new Set<string>();
      for (let i = 0; i < 5; i++) {
        p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "montre", "un pot montré");
        const v = p.vue<Tele<"montre">>("tele");
        vus.add(v.mode);
        const attendu = v.mode === "coup-d-oeil" || v.mode === "tri" ? v.pieces : v.mouvements.reduce((s, m) => s + m.sens, v.depart ?? 0);
        expect(p.reponse<number>(), v.mode).toBe(attendu);
        if (v.mode === "tri") expect(v.des).toBeGreaterThan(5);
        jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      }
      expect(vus.size).toBe(4);
    },
  },

  score: {
    "les points s’ajoutent de pot en pot, et le téléphone dit le total": (t) => {
      const p = t.partie(3);
      jouerPot(p, { j1: 0, j2: 4, j3: 9 });
      expect(p.vue("j1")).toMatchObject({ etape: "revelation", ecart: 0, gain: 200, total: 200 });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", ecart: 4, gain: 50, total: 50 });
      jouerPot(p, { j1: 9, j2: 0, j3: 4 });
      expect(p.vue("j1")).toMatchObject({ gain: 25, total: 225 });
      expect(p.vue("j2")).toMatchObject({ gain: 200, total: 250 });
    },
    "le classement final suit les points, avec le nombre de comptes justes": (t) => {
      const p = t.partie(3);
      const pots = jouerTout(p, { j3: 0, j1: 2, j2: 5 });
      const v = p.vue<Tele<"resultats">>("tele");
      const somme = pots.reduce((s, x) => s + x.points, 0);
      expect(v.classement).toEqual([
        { joueurId: "j3", points: 2 * somme, justes: pots.length },
        { joueurId: "j1", points: somme / 2, justes: 0 },
        { joueurId: "j2", points: somme / 4, justes: 0 },
      ]);
      expect(p.vue("j1")).toMatchObject({ etape: "resultats", rang: 2, total: somme / 2 });
    },
    "mené de deux pots, on repasse devant grâce au dernier": (t) => {
      const p = t.partie(3);
      for (let pot = 1; pot <= 5; pot++) {
        // j1 gagne les pots 1 et 2, j2 le 3, puis j1 le 4 ; j2 tombe juste au dernier.
        jouerPot(p, pot === 5 ? { j2: 0, j1: 2, j3: 9 } : pot === 3 ? { j2: 1, j1: 2, j3: 9 } : { j1: 1, j2: 2, j3: 9 });
        if (pot === 4) expect(p.vue<Telephone<"revelation">>("j1").total).toBeGreaterThan(p.vue<Telephone<"revelation">>("j2").total);
        fermer(p);
      }
      expect(p.finir()[0]).toBe("j2");
    },
  },

  departage: {
    "à points égaux, celui qui a le plus de comptes justes passe devant": (t) => {
      const p = t.partie(4);
      // j3 : trois fois le plus proche (100 + 100 + 200). j2 : un compte juste au pot 4 (200, doublés). Ils ne marquent rien d’autre.
      for (let pot = 1; pot <= 3; pot++) jouerPot(p, { j3: 1, j1: 2, j4: 3, j2: 40 });
      jouerPot(p, { j2: 0, j1: 2, j4: 3, j3: 40 });
      expect(p.vue("j2")).toMatchObject({ total: 400 });
      expect(p.vue("j3")).toMatchObject({ total: 400 });
      const ordre = p.couper();
      expect(ordre.indexOf("j2")).toBeLessThan(ordre.indexOf("j3"));
      expect(p.vue<Tele<"resultats">>("tele").issue).toEqual({ gagnant: true, departage: compteJuste.declaration.regleDepartage.fr });
    },
    "égalité parfaite : le tirage au sort décide, le même pour la même graine": (t) => {
      const jouer = (graine: number): string[] => {
        const p = t.partie(4, { graine, dureeJeuMs: 30_000 });
        jouerPot(p, { j1: 3, j2: 3, j3: 3, j4: 3 });
        return p.couper();
      };
      expect(jouer(11)).toEqual(jouer(11));
      expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((g) => jouer(g)[0])).size).toBeGreaterThan(1);
    },
  },

  messages: {
    "hors des bornes ou pas entier : refus qui rappelle les bornes": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const refus = `Entre un nombre entier entre ${COMPTE_JUSTE_MIN} et ${COMPTE_JUSTE_MAX}.`;
      for (const valeur of [COMPTE_JUSTE_MIN - 1, COMPTE_JUSTE_MAX + 1, 50.5]) expect(p.envoyer("j1", { valeur }), String(valeur)).toBe(refus);
      expect(p.vue<Telephone<"saisie">>("j1").valeurEnvoyee).toBeNull();
    },
    "une deuxième réponse est refusée, la première est gardée": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(p.envoyer("j1", { valeur: 60 })).toBeNull();
      expect(p.envoyer("j1", { valeur: 61 })).toBe("Tu as déjà répondu.");
      expect(p.vue<Telephone<"saisie">>("j1").valeurEnvoyee).toBe(60);
    },
    "un nombre tapé sans être envoyé est gardé, rendu à son auteur, et on l’attend encore": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(taper(p, "j1", 42)).toBeNull();
      expect(p.vue<Telephone<"saisie">>("j1")).toMatchObject({ brouillon: 42, valeurEnvoyee: null });
      expect(p.vue("tele")).toMatchObject({ repondus: [], attendus: ["j1", "j2", "j3"] });
      expect(p.vue<Telephone<"saisie">>("j2").brouillon).toBeNull();
      expect(taper(p, "j1", null)).toBeNull();
      expect(p.vue<Telephone<"saisie">>("j1").brouillon).toBeNull();
      expect(p.envoyer("j1", { valeur: 43 })).toBeNull();
      expect(taper(p, "j1", 44)).toBe("Tu as déjà répondu.");
      expect(p.vue<Telephone<"saisie">>("j1")).toMatchObject({ valeurEnvoyee: 43, brouillon: null });
    },
    "avant que le pot se ferme ou après la révélation, une réponse est refusée": (t) => {
      const p = t.partie(3);
      expect(p.envoyer("j1", { valeur: 60 })).toBe("Attends que le pot se ferme.");
      jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      expect(p.envoyer("j1", { valeur: 60 })).toBe("Ce pot est terminé.");
    },
    "un message mal formé est refusé et ne compte pas comme une réponse": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      for (const m of [{ valeur: "60" }, { nombre: 60 }, null, 60, { valeur: null }, { valeur: 60, brouillon: false }]) expect(p.envoyer("j1", m)).toBe("Message invalide.");
      expect(p.envoyer("j1", { valeur: 60 })).toBeNull();
    },
  },

  bots: {
    "chaque bot donne un seul nombre par pot, dans les bornes, et répond à presque tous les pots": (t) => {
      const p = t.partie(8, { humains: 0 });
      p.finir();
      const pots = new Set(p.vues.filter((v) => v.cible === "tele").map((v) => (v.vue as { pot?: number }).pot).filter((n) => n !== undefined)).size;
      for (const id of p.joueurs) expect(p.messages.filter((m) => m.joueur === id)).toHaveLength(pots);
      for (const { message, refus } of p.messages) {
        const { valeur } = message as { valeur: number };
        expect(refus).toBeNull();
        expect(valeur).toBeGreaterThanOrEqual(COMPTE_JUSTE_MIN);
        expect(valeur).toBeLessThanOrEqual(COMPTE_JUSTE_MAX);
      }
    },
    "ils comptent mieux les pièces une par une que d’un coup d’œil, sans jamais être parfaits": (t) => {
      const justes = { facile: [0, 0], difficile: [0, 0] };
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = t.partie(6, { humains: 0, graine });
        p.finir();
        for (const v of p.vues) {
          const r = v.vue as VueTeleCompteJuste;
          if (v.cible !== "tele" || r.etape !== "revelation") continue;
          const s = justes[r.mode === "une-par-une" || r.mode === "perce" ? "facile" : "difficile"] as [number, number];
          for (const x of r.reponses) s[x.ecart === 0 ? 0 : 1]++;
        }
      }
      const taux = ([oui, non]: number[]): number => oui! / (oui! + non!);
      expect(taux(justes.facile)).toBeGreaterThan(taux(justes.difficile) + 0.2);
      expect(taux(justes.facile)).toBeLessThan(0.8);
    },
  },

  absences: {
    "le dernier attendu s’en va : le pot se ferme sans attendre le chrono": (t) => {
      const p = t.partie(4);
      jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      expect(p.vue("tele")).toMatchObject({ etape: "saisie", attendus: ["j4"] });
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ etape: "revelation" });
    },
    "un joueur parti dès le premier pot finit dernier, et personne ne l’attend": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.deconnecter("j1");
      const debut = p.maintenant;
      jouerPot(p, { j2: 1, j3: 2, j4: 3 });
      expect(p.maintenant).toBe(debut);
      expect(p.finir().at(-1)).toBe("j1");
    },
    "tout le monde s’en va : le jeu n’enchaîne pas des pots pour personne": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      for (const id of ["j1", "j2", "j3"]) p.hote.deconnecter(id);
      p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu");
      expect(p.temps).toBeLessThan(15_000);
    },
  },

  reconnexion: {
    "revenu à temps, on peut encore répondre et emporter le pot": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.deconnecter("j2");
      p.avancer(5_000);
      p.reconnecter("j2");
      const finA = p.vue<Tele<"saisie">>("tele").finA;
      expect(p.vue<Telephone<"saisie">>("j2")).toMatchObject({ etape: "saisie", finA, valeurEnvoyee: null });
      jouerPot(p, { j2: 0, j1: 2, j3: 3, j4: 4 });
      expect(p.vue("j2")).toMatchObject({ etape: "revelation", gain: 200 });
    },
    "revenu après avoir répondu, on retrouve sa réponse": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.envoyer("j3", { valeur: 77 });
      p.deconnecter("j3");
      p.avancer(1_000);
      p.reconnecter("j3");
      expect(p.vue<Telephone<"saisie">>("j3").valeurEnvoyee).toBe(77);
      expect(p.envoyer("j3", { valeur: 78 })).toBe("Tu as déjà répondu.");
    },
    "revenu après une coupure en pleine frappe, on retrouve le nombre commencé": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      taper(p, "j3", 7);
      p.deconnecter("j3");
      p.avancer(1_000);
      p.reconnecter("j3");
      expect(p.vue<Telephone<"saisie">>("j3").brouillon).toBe(7);
    },
    "revenu deux pots plus tard, on garde ses points et on reprend au pot en cours": (t) => {
      const p = t.partie(4);
      jouerPot(p, { j4: 0, j1: 1, j2: 2, j3: 3 });
      p.deconnecter("j4");
      for (let i = 0; i < 2; i++) jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      p.reconnecter("j4");
      jouerPot(p, { j4: 0, j1: 1, j2: 2, j3: 3 });
      expect(p.vue<Telephone<"revelation">>("j4")).toMatchObject({ pot: 4, total: 600 });
    },
  },

  bornes: {
    "à 3 joueurs, tout le monde répond et tout le monde est classé": (t) => {
      const p = t.partie(3);
      jouerTout(p, { j1: 1, j2: 2, j3: 3 });
      expect(p.classement).toEqual(["j1", "j2", "j3"]);
      expect(p.vue<Tele<"resultats">>("tele").classement).toHaveLength(3);
    },
    "à 10 joueurs, le dixième est attendu, classé et montré": (t) => {
      const p = t.partie(10);
      jouerPot(p, { j1: 9, j2: 9, j3: 9, j4: 9, j5: 9, j6: 9, j7: 9, j8: 9, j9: 9 });
      expect(p.vue("tele")).toMatchObject({ etape: "saisie", attendus: ["j10"] });
      p.envoyer("j10", aEcart(p, 0));
      expect(p.vue<Tele<"revelation">>("tele").reponses[0]).toMatchObject({ joueurId: "j10", gain: 200 });
      expect(p.vue<Tele<"revelation">>("tele").reponses).toHaveLength(10);
    },
  },

  temps: {
    "personne ne répond : chaque pot se ferme au bout de 60 s, et la partie s’arrête après le cinquième": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      expect(p.vue<Telephone<"saisie">>("j1")).toMatchObject({ finA: p.maintenant + 60_000, dureeMs: 60_000 });
      p.finir();
      expect(p.maintenant).toBeLessThan(p.finJeuA);
      expect(p.vues.filter((v) => v.cible === "tele" && (v.vue as { etape: string }).etape === "revelation")).toHaveLength(5);
      expect(new Set(p.classement).size).toBe(3);
    },
    "tout le monde répond aussitôt : cinq pots en moins de deux minutes": (t) => {
      const p = t.partie(3);
      expect(jouerTout(p, { j1: 1, j2: 2, j3: 3 })).toHaveLength(5);
      expect(p.temps).toBeLessThan(120_000);
    },
    "le temps s’arrête : un nombre tapé mais pas envoyé compte comme une réponse": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const bon = p.reponse<number>();
      taper(p, "j2", bon);
      p.envoyer("j1", { valeur: bon + 2 });
      p.finDeQuestion("j3");
      expect(p.vue<Tele<"revelation">>("tele").reponses).toMatchObject([{ joueurId: "j2", valeur: bon, gain: 200 }, { joueurId: "j1", gain: 50 }, { joueurId: "j3", valeur: null, gain: 0 }]);
    },
    "phase raccourcie par le moteur : le chrono affiché est la vraie fin": (t) => {
      const p = t.partie(3, { dureeJeuMs: 20_000 });
      p.jusquaQuestion();
      expect(p.vue<Tele<"saisie">>("tele").finA).toBe(p.finJeuA);
      expect(p.vue<Telephone<"saisie">>("j2").finA).toBe(p.finJeuA);
    },
    "coupé en pleine saisie, les réponses déjà envoyées comptent": (t) => {
      const p = t.partie(3);
      jouerPot(p, { j2: 0 });
      expect(p.couper()[0]).toBe("j2");
      expect(p.vue("j2")).toMatchObject({ etape: "resultats", total: 200, justes: 1 });
    },
  },

  secret: {
    "aucun téléphone ne reçoit le bon compte avant la révélation": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const bon = p.reponse<number>();
      p.envoyer("j1", { valeur: bon === 60 ? 61 : 60 });
      const enJeu = p.vues.filter((v) => v.sousPhase === "jeu" && v.cible !== "tele");
      expect(enJeu.length).toBeGreaterThan(0);
      for (const { vue } of enJeu) expect(Object.values(vue as object)).not.toContain(bon);
    },
    "pot fermé, la télé ne sait plus combien il en contenait ; elle dit qui a répondu, jamais quoi": (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      p.envoyer("j1", { valeur: 123 });
      const v = p.vue<Tele<"saisie">>("tele");
      expect(v).toEqual({ etape: "saisie", pot: 1, pots: 5, essai: false, dernier: false, points: 100, mode: "coup-d-oeil", finA: v.finA, dureeMs: 60_000, depart: null, repondus: ["j1"], attendus: ["j2", "j3"] });
      expect(JSON.stringify(p.vue("j2"))).not.toContain("123");
      taper(p, "j3", 321);
      for (const cible of ["tele", "j1", "j2"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain("321");
    },
    "un joueur parti n’est plus attendu à la télé, et l’est de nouveau à son retour": (t) => {
      const p = t.partie(4);
      p.jusquaQuestion();
      p.deconnecter("j4");
      expect(p.vue<Tele<"saisie">>("tele").attendus).toEqual(["j1", "j2", "j3"]);
      p.reconnecter("j4");
      expect(p.vue<Tele<"saisie">>("tele").attendus).toEqual(["j1", "j2", "j3", "j4"]);
    },
  },

  rendu: {
    "télé, pot fermé : la question, sa valeur, et qui a répondu": async (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      p.envoyer("j1", { valeur: 60 });
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Combien de pièces dans le pot\u00a0?");
      expect(ecran).toContain("Pot\u00a01 sur\u00a05, 100\u00a0points");
      expect(ecran).toContain("Tout le monde joue");
      expect(ecran).toMatch(/1\s+sur 3/);
      expect(ecran).toContain("a répondu");
      expect(ecran).toContain("réfléchit");
    },
    "téléphone : il renvoie à la télé pendant que le pot est ouvert, puis montre la réponse envoyée": async (t) => {
      const p = t.partie(3);
      expect(await p.ecran("j1")).toContain("Regarde la télé");
      p.jusquaQuestion();
      expect(await p.ecran("j1")).toContain("Ton compte");
      expect(await p.ecran("j1")).toContain("À toi\u00a0!");
      p.envoyer("j1", { valeur: 142 });
      expect(await p.ecran("j1")).toContain("142");
      expect(await p.ecran("j1")).toContain("On attend les autres");
    },
    "le compte à rebours reste caché jusqu’aux dix dernières secondes": async (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const ecrans = (await chargerEcrans("compte-juste"))!;
      const montre = (cible: string): boolean => /role="(timer|progressbar)"/.test(rendreHtml(ecrans, cible, p.vue(cible) as object, p));
      p.avancer(45_000);
      expect([montre("tele"), montre("j1")]).toEqual([false, false]);
      p.avancer(7_000);
      expect([montre("tele"), montre("j1")]).toEqual([true, true]);
    },
    "révélation : le bon compte en grand, les réponses de la plus proche à la plus lointaine": async (t) => {
      const p = t.partie(3);
      p.jusquaQuestion();
      const bon = p.reponse<number>();
      jouerPot(p, { j1: 4, j2: 0, j3: 9 });
      const ecran = await p.ecran("tele");
      expect(ecran).toContain(String(bon));
      expect(ecran).toContain(`${bon}, compte juste`);
      expect(ecran.indexOf("+200")).toBeLessThan(ecran.indexOf("+50"));
      expect(await p.ecran("j2")).toContain("Compte juste\u00a0!");
    },
    "avant le dernier pot, la télé montre le classement et ce que vaut ce pot": async (t) => {
      const p = t.partie(3);
      for (let pot = 1; pot <= 4; pot++) jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "classement", "le classement");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Avant le dernier pot");
      expect(ecran).toContain("Le dernier pot vaut 300\u00a0points");
      expect(await p.ecran("j1")).toContain("600\u00a0points");
    },
    "l’entraînement dit que rien ne compte": async (t) => {
      const p = t.partie(3, { entrainement: true });
      expect(await p.ecran("j1")).toContain("Pot d’essai");
      jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      expect(await p.ecran("j1")).toContain("rien ne compte");
    },
    "le pot montre exactement le nombre de pièces à compter, ouvert comme à la révélation": async (t) => {
      const p = t.partie(3);
      p.jusqua(() => p.vue<{ etape: string }>("tele").etape === "montre", "le pot");
      const ouvert = p.vue("tele") as object;
      jouerPot(p, { j1: 1, j2: 2, j3: 3 });
      const revele = p.vue("tele") as object;
      const ecrans = (await chargerEcrans("compte-juste"))!;
      const compter = (vue: object, motif: string): number => rendreHtml(ecrans, "tele", vue, p).split(motif).length - 1;
      for (const n of [10, 57, 160, 300]) {
        expect(compter({ ...ouvert, pieces: n, des: 12 }, '<img src="/da/piece.svg"'), `pot ouvert, ${n} pièces`).toBe(n);
        expect(compter({ ...ouvert, pieces: n, des: 12 }, '<img src="/da/de-'), "12 dés").toBe(12);
        expect(compter({ ...revele, bonNombre: n, des: 0 }, '<img src="/da/piece.svg"'), `révélation, ${n} pièces`).toBe(n);
      }
    },
  },
});
