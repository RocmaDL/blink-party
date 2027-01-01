// Tests du mini-jeu « Tout pour ma pomme ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Ce que le banc ne regarde pas : deux parties jumelles pour le secret, l’entraînement, l’équilibre, la durée, les
//    caractères des bots, les phrases.
import { describe, expect, it } from "vitest";
import type { ChoixPomme, MessagePomme, VerdictPomme, VueTelephonePomme, VueTelePomme } from "@blink/shared";
import { POMME_MISE } from "@blink/shared";
import { HoteLocal } from "../src/mini-jeux/hote-local.js";
import { toutPourMaPomme } from "../src/mini-jeux/tout-pour-ma-pomme.js";
import { CARACTERES_POMME, caractereDe, envieDeRafler, esperances, lireTable, type CaracterePomme, type TablePomme } from "../src/mini-jeux/tout-pour-ma-pomme-bot.js";
import { CONSIGNES_POMME, detailDuVerdict, PHRASE_MAX, PHRASES_POMME, titreDuVerdict, type InstantPomme } from "../src/mini-jeux/tout-pour-ma-pomme-phrases.js";
import { Alea } from "../src/moteur/alea.js";
import { jouerParfait } from "./conformite/mesures.js";
import { PartieEssai, verifierMiniJeu, type TableEssai } from "./conformite/verifier.js";

type Tele = Extract<VueTelePomme, { etape: "jeu" }>;
type Tel = Extract<VueTelephonePomme, { etape: "jeu" }>;
type Fin = Extract<VueTelePomme, { etape: "resultats" }>;

const tele = (p: PartieEssai) => p.vue<Tele>("tele");
const tel = (p: PartieEssai, id: string) => p.vue<Tel>(id);
const mode = (p: PartieEssai) => (p.etat.sousPhase === "jeu" && tele(p).etape === "jeu" ? tele(p).mode : null);
const jusquaMode = (p: PartieEssai, m: Tele["mode"]) => p.jusqua(() => mode(p) === m, `le mode ${m}`);
const lignePublique = (p: PartieEssai, id: string) => tele(p).joueurs.find((x) => x.joueurId === id)!;
const piecesDe = (p: PartieEssai) => p.joueurs.map((id) => lignePublique(p, id).pieces);
const pseudo = (p: PartieEssai, id: string) => p.etat.joueurs.find((x) => x.id === id)!.pseudo;
const choisir = (p: PartieEssai, id: string, choix: ChoixPomme) => p.envoyer(id, { manche: tele(p).manche.numero, choix });

/** Joue la manche en cours et s’arrête au bilan. Qui n’est pas nommé partage ; `null` : ne touche à rien. */
function manche(p: PartieEssai, plan: Record<string, ChoixPomme | null> = {}): VerdictPomme {
  jusquaMode(p, "choix");
  for (const id of p.joueurs) {
    const choix = id in plan ? plan[id] : "partage";
    if (choix) expect(choisir(p, id, choix)).toBeNull();
  }
  jusquaMode(p, "bilan");
  return tele(p).verdict!;
}
const suivante = (p: PartieEssai) => jusquaMode(p, "annonce");
/** Vues de la télé, la dernière de chaque instant, avec l’heure de la première. */
function instants(p: PartieEssai): (Tele & { a: number })[] {
  const vues = new Map<number, Tele & { a: number }>();
  for (const { cible, vue, a } of p.vues) if (cible === "tele" && (vue as VueTelePomme).etape === "jeu") vues.set((vue as Tele).coup, { ...(vue as Tele), a: vues.get((vue as Tele).coup)?.a ?? a });
  return [...vues.values()];
}
const bots = (t: TableEssai, n: number, graine: number) => {
  const p = t.partie(n, { humains: 0, graine });
  p.finir();
  return p;
};
/** À l’écran, `quoi` écrit juste après le pseudo de cette personne. */
const aCoteDe = (p: PartieEssai, id: string, quoi: string) => new RegExp(`${pseudo(p, id)}\\s+${quoi}`);

/** Chances de rafler de chacun, pour qui connaît les quatre caractères et a compté les rafles : ce qu’un joueur attentif devine. */
const chances = (t: TablePomme): number[] =>
  t.autres.map((x) => {
    const vu: TablePomme = { ...t, moi: x, autres: [t.moi, ...t.autres.filter((y) => y !== x)] };
    const n = t.autres.length + 1;
    const moyenne: Record<CaracterePomme, number> = { honnete: 0.11, rancunier: 0.17 + 0.8 / n, flambeur: 1.86 / n, calculateur: 0.19 + 0.6 / n };
    let [tot, p] = [0, 0];
    for (const c of CARACTERES_POMME) {
      const poids = moyenne[c] ** x.rafles * (1 - moyenne[c]) ** (t.ouverts - x.rafles);
      tot += poids;
      p += poids * envieDeRafler(vu, c);
    }
    return p / tot;
  });
const lire = (v: Tel): ChoixPomme => {
  const t = lireTable(v);
  const e = esperances(t, chances(t));
  return e.rafle > e.partage ? "rafle" : "partage";
};
type Conduite = (v: Tel) => ChoixPomme;
const suivre = (conduite: Conduite) => ({ vue: v }: { vue: VueTelephonePomme }): MessagePomme | null =>
  v.etape === "jeu" && v.mode === "choix" && v.monChoix === null ? { manche: v.manche.numero, choix: conduite(v) } : null;

verifierMiniJeu<VueTelephonePomme, never>(toutPourMaPomme, {
  parfait: suivre(lire),

  // Aucun choix n’est public. Le banc cherche les mots « partage » et « rafle » à l’écran, et la règle les écrit.
  choixPublics: "Rien n’est public avant la révélation : ces deux mots sont dans la règle, affichée pendant le choix. Le secret est prouvé par les parties jumelles plus bas.",

  sansBonneReponse: {
    raison: "dilemme : partager ou rafler ne vaut que par ce que les autres choisissent au même moment",
    hasard: ({ vue: v, tirer }) => suivre(() => (tirer() < 0.5 ? "partage" : "rafle"))({ vue: v }),
  },

  regle: {
    "cinq coffres, et pour chacun : annonce, choix, révélation, bilan": (t) => {
      const p = t.partie(4);
      expect(tele(p)).toMatchObject({ mode: "annonce", manche: { numero: 1, titre: "Coffre 1", derniere: false }, coffre: 8, report: 0, mise: POMME_MISE, verdict: null, entrainement: false });
      for (let i = 1; i <= 5; i++) {
        expect(tele(p).manche).toMatchObject({ numero: i, derniere: i === 5 });
        manche(p);
        p.jusqua(() => mode(p) !== "bilan", "la suite");
      }
      expect(p.etat.sousPhase).not.toBe("jeu");
      expect(instants(p).map((v) => v.mode)).toEqual(Array.from({ length: 5 }, () => ["annonce", "choix", "revelation", "bilan"]).flat());
      expect(instants(p).at(-1)!.manche.titre).toBe("Dernier coffre");
    },
    "un petit coffre, de 5 à 12 pièces, plus au dernier, toujours partageable en parts égales": (t) => {
      for (const n of [3, 4, 5, 6, 7, 8]) {
        const p = t.partie(n);
        const coffres: number[] = [];
        for (let i = 0; i < 5; i++) {
          suivante(p);
          expect(tele(p).report).toBe(0);
          coffres.push(tele(p).coffre);
          manche(p);
        }
        for (const c of coffres) expect(c % n, `${c} à ${n}`).toBe(0);
        for (const c of coffres.slice(0, 4)) expect(c >= 5 && c <= 12, `${c} à ${n}`).toBe(true);
        expect(coffres[4]).toBeGreaterThan(Math.max(...coffres.slice(0, 4)));
        expect(coffres[4]).toBeLessThanOrEqual(18);
      }
    },
    "personne ne rafle : parts égales": (t) => {
      const p = t.partie(4);
      expect(manche(p)).toMatchObject({ issue: "partage", titre: "Tout le monde partage\u00a0!", detail: "2\u00a0pièces chacun.", reste: 0 });
      expect(piecesDe(p)).toEqual([2, 2, 2, 2]);
    },
    "une seule personne rafle : elle prend tout, les autres n’ont rien": (t) => {
      const p = t.partie(4);
      const v = manche(p, { j2: "rafle" });
      expect(v).toMatchObject({ issue: "rafle", titre: `${pseudo(p, "j2")} rafle tout\u00a0!`, reste: 0 });
      expect(piecesDe(p)).toEqual([0, 8, 0, 0]);
    },
    "plusieurs raflent : ils perdent la mise, et le coffre va à ceux qui partagent": (t) => {
      const p = t.partie(4);
      manche(p);
      manche(p, { j1: "rafle" });
      expect(piecesDe(p)).toEqual([10, 2, 2, 2]);
      const v = manche(p, { j1: "rafle", j2: "rafle" });
      expect(v).toMatchObject({ issue: "voleurs", titre: "Trop de voleurs\u00a0!", reste: 0 });
      expect(piecesDe(p)).toEqual([8, 0, 6, 6]);
    },
    "tout le monde rafle : chacun perd sa mise, le coffre se referme et ne revient pas": (t) => {
      const p = t.partie(3);
      manche(p);
      manche(p);
      expect(manche(p, { j1: "rafle", j2: "rafle", j3: "rafle" })).toMatchObject({ issue: "personne", titre: "Tout le monde a raflé\u00a0!", reste: 0 });
      expect(piecesDe(p)).toEqual([2, 2, 2]);
      suivante(p);
      expect(tele(p)).toMatchObject({ report: 0, coffre: 9 });
    },
    "les cloches se lèvent une par une : ceux qui partagent d’abord, puis les voleurs": (t) => {
      for (const graine of [1, 2, 3, 4, 5]) {
        const p = t.partie(6, { graine });
        jusquaMode(p, "choix");
        for (const [i, id] of p.joueurs.entries()) choisir(p, id, i % 2 ? "rafle" : "partage");
        jusquaMode(p, "revelation");
        const { mains } = tele(p).verdict!;
        expect(mains.map((x) => x.choix)).toEqual(["partage", "partage", "partage", "rafle", "rafle", "rafle"]);
        mains.forEach((x, i) => i > 0 && expect(x.leveeMs - mains[i - 1]!.leveeMs).toBeGreaterThanOrEqual(700));
        expect(mains[0]!.leveeMs).toBeGreaterThanOrEqual(1_000);
        expect(tele(p).dureeMs - mains.at(-1)!.leveeMs).toBeGreaterThanOrEqual(1_000);
      }
    },
  },

  score: {
    "la mise se perd sans jamais descendre sous zéro, et le gain affiché est le vrai": (t) => {
      const p = t.partie(4);
      const v = manche(p, { j1: "rafle", j2: "rafle" });
      expect(piecesDe(p)).toEqual([0, 0, 4, 4]);
      const gains = Object.fromEntries(v.mains.map((x) => [x.joueurId, x.gain]));
      expect(gains).toEqual({ j1: 0, j2: 0, j3: 4, j4: 4 });
      for (const id of p.joueurs) expect(tel(p, id)).toMatchObject({ gain: gains[id], moi: lignePublique(p, id) });
      expect(tel(p, "j1").moi.rafles).toBe(1);
      manche(p, { j3: "rafle", j4: "rafle" });
      expect(piecesDe(p)).toEqual([4, 4, 2, 2]);
    },
    "un partage qui tombe mal : l’arrondi est dit à la télé et va dans le coffre suivant": (t) => {
      const p = t.partie(4);
      const v = manche(p, { j1: "rafle", j2: null, j3: "rafle", j4: "partage" });
      // Deux parts de 4 : j2 n’a rien touché, la sienne reste.
      expect(v).toMatchObject({ issue: "voleurs", reste: 4 });
      const q = t.partie(5);
      manche(q);
      const w = manche(q, { j1: "rafle", j2: "rafle" });
      expect(w).toMatchObject({ issue: "voleurs", reste: 1, detail: "Voleurs\u00a0: −2\u00a0pièces. Les autres\u00a0: +3. 1\u00a0pièce pour le coffre suivant." });
      expect(tele(q).phrase).toBe(w.detail);
      suivante(q);
      expect(tele(q)).toMatchObject({ report: 1, coffre: 11 });
    },
    "aucune pièce ne se perd ni n’apparaît sans être dite": (t) => {
      for (const [n, graine] of [[3, 4], [5, 5], [7, 7], [8, 6]] as const) {
        const total = new Map<string, number>();
        const p = bots(t, n, graine);
        for (const { verdict: v, coffre } of instants(p).filter((x) => x.mode === "bilan") as (Tele & { verdict: VerdictPomme })[]) {
          const recu = v.mains.reduce((s, x) => s + Math.max(0, x.gain), 0);
          expect(recu + v.reste).toBe(v.issue === "personne" ? 0 : coffre);
          const mains = v.mains.filter((x) => x.choix === "rafle").length;
          expect(v.issue).toBe(mains === 0 ? "partage" : mains === 1 ? "rafle" : mains === n ? "personne" : "voleurs");
          for (const x of v.mains) total.set(x.joueurId, (total.get(x.joueurId) ?? 0) + x.gain);
        }
        for (const x of p.vue<Fin>("tele").classement) expect(x.pieces).toBe(total.get(x.joueurId));
      }
    },
    "l’écran final range par pièces et dit les mêmes nombres au téléphone": (t) => {
      const p = t.partie(4);
      manche(p, { j3: "rafle" });
      const c = p.couper();
      const { classement, issue } = p.vue<Fin>("tele");
      expect(c[0]).toBe("j3");
      expect(classement.map((x) => x.joueurId)).toEqual(c);
      expect(classement[0]).toEqual({ joueurId: "j3", pieces: 8, rafles: 1, plusGrosCoup: 8 });
      expect(p.vue("j3")).toEqual({ etape: "resultats", rang: 1, pieces: 8, rafles: 1, plusGrosCoup: 8, issue });
    },
  },

  departage: {
    "à égalité de pièces : le plus gros coup, puis le plus de rafles, et l’écran le dit": (t) => {
      for (const graine of [1, 2, 3, 4]) {
        const p = t.partie(4, { graine });
        // j1 rafle 8 ; j2, j3 et j4 touchent deux fois 4 quand les autres se gênent : 8 aussi, mais en deux fois.
        manche(p, { j1: "rafle" });
        manche(p, { j3: "rafle", j4: "rafle", j1: null });
        expect(piecesDe(p)).toEqual([8, 4, 0, 0]);
        const c = p.couper();
        // j3 et j4 : zéro chacun, une rafle chacun ; le sort les départage. Devant, le plus gros coup.
        expect(c.slice(0, 2)).toEqual(["j1", "j2"]);
      }
      for (const graine of [1, 2, 3, 4]) {
        const p = t.partie(4, { graine });
        manche(p, { j1: null, j2: "rafle", j3: "rafle", j4: null });
        const c = p.couper();
        // Zéro pièce partout : ceux qui ont mis la main au coffre passent devant.
        expect(new Set(c.slice(0, 2))).toEqual(new Set(["j2", "j3"]));
        expect(p.vue<Fin>("tele").issue).toEqual({ gagnant: false, departage: "Personne n’a gagné de pièce." });
      }
      const r = t.partie(3);
      jusquaMode(r, "choix");
      choisir(r, "j1", "rafle");
      for (const id of ["j2", "j3"]) choisir(r, id, "partage");
      jusquaMode(r, "revelation");
      expect(r.couper()[0], "coupée pendant la révélation, la rafle vue à l’écran compte").toBe("j1");
      expect(r.vue<Fin>("tele").issue.gagnant).toBe(true);
      const q = t.partie(3);
      manche(q);
      q.couper();
      expect(q.vue<Fin>("tele").issue).toEqual({ gagnant: true, departage: toutPourMaPomme.declaration.regleDepartage.fr });
    },
  },

  messages: {
    "choisir hors de son moment : refusé avec la raison": (t) => {
      const p = t.partie(3);
      expect(choisir(p, "j1", "rafle")).toBe("Attends, le coffre arrive.");
      jusquaMode(p, "choix");
      for (const id of p.joueurs) choisir(p, id, "partage");
      expect(choisir(p, "j1", "rafle")).toBe("Trop tard, tout le monde a choisi.");
      jusquaMode(p, "revelation");
      expect(choisir(p, "j1", "rafle")).toBe("Trop tard, la partie a avancé.");
      expect(tele(p).verdict!.issue).toBe("partage");
    },
    "un choix se change tant que tout le monde n’a pas choisi ; le dernier compte": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "choix");
      expect(choisir(p, "j1", "rafle")).toBeNull();
      expect(choisir(p, "j1", "partage")).toBeNull();
      expect(tel(p, "j1").monChoix).toBe("partage");
      expect(choisir(p, "j1", "rafle")).toBeNull();
      for (const id of ["j2", "j3"]) choisir(p, id, "partage");
      jusquaMode(p, "bilan");
      expect(tele(p).verdict).toMatchObject({ issue: "rafle" });
      expect(piecesDe(p)).toEqual([6, 0, 0]);
    },
    "un message d’une autre manche est refusé": (t) => {
      const p = t.partie(3);
      manche(p);
      jusquaMode(p, "choix");
      expect(p.envoyer("j1", { manche: 1, choix: "rafle" })).toBe("Trop tard, la partie a avancé.");
      expect(p.envoyer("j1", { manche: 3, choix: "rafle" })).toBe("Trop tard, la partie a avancé.");
      expect(tel(p, "j1").monChoix).toBeNull();
    },
    "un message mal formé est refusé, une promesse aussi : elles n’existent plus": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "choix");
      for (const m of [null, "rafle", {}, { manche: 1 }, { manche: 1, choix: "tout" }, { manche: 1, promesse: "partage" }, { manche: "1", choix: "rafle" }, { manche: 1.5, choix: "rafle" }, { manche: 1, choix: "rafle", promesse: "partage" }]) {
        expect(p.envoyer("j1", m), JSON.stringify(m)).toBe("Message invalide.");
        p.avancer(200);
      }
      expect(tel(p, "j1").monChoix).toBeNull();
    },
  },

  bots: {
    "les bots partagent et raflent, chacun à son rythme, sans jamais répondre tout de suite": (t) => {
      const delais: number[] = [];
      const vus = new Set<unknown>();
      for (const graine of [1, 2, 3, 4, 5]) {
        const p = bots(t, 5, graine);
        const choix = instants(p).filter((v) => v.mode === "choix");
        expect(p.messages).toHaveLength(5 * 5);
        for (const { message, a } of p.messages) {
          const m = message as MessagePomme;
          vus.add(m.choix);
          delais.push(a - choix.find((v) => v.manche.numero === m.manche)!.a);
        }
      }
      expect(vus).toEqual(new Set(["partage", "rafle"]));
      expect(Math.min(...delais)).toBeGreaterThanOrEqual(1_800);
      expect(Math.max(...delais)).toBeLessThanOrEqual(8_500);
      expect(new Set(delais.map((d) => Math.round(d / 500))).size).toBeGreaterThan(8);
    },
    "un bot n’envoie que son choix pour le coffre en cours, une fois, et il est accepté": (t) => {
      const p = bots(t, 4, 7);
      const vus = p.messages.map(({ joueur, message, refus }) => {
        expect(refus).toBeNull();
        expect(Object.keys(message as MessagePomme).sort()).toEqual(["choix", "manche"]);
        return `${joueur}:${(message as MessagePomme).manche}`;
      });
      expect(vus).toHaveLength(4 * 5);
      expect(new Set(vus).size).toBe(4 * 5);
    },
  },

  absences: {
    "sans choix, on compte comme « partage », et sa part reste pour le coffre suivant": (t) => {
      const p = t.partie(4);
      const v = manche(p, { j4: null });
      expect(v).toMatchObject({ issue: "partage", reste: 2, detail: "2\u00a0pièces chacun. 2\u00a0pièces pour le coffre suivant." });
      expect(v.mains.find((x) => x.joueurId === "j4")).toMatchObject({ choix: "partage", aChoisi: false, gain: 0 });
      suivante(p);
      expect(tele(p)).toMatchObject({ report: 2, coffre: 10 });
    },
    "personne n’a choisi : la télé le dit, et rien n’est gagné": (t) => {
      const p = t.partie(4);
      const v = manche(p, { j1: null, j2: null, j3: null, j4: null });
      expect(v).toMatchObject({ titre: "Personne n’a choisi\u00a0!", detail: "Le coffre garde ses 8\u00a0pièces.", reste: 8 });
      suivante(p);
      expect(tele(p).coffre).toBe(16);
    },
    "la dernière personne attendue s’en va : le choix n’attend plus": (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      p.avancer(5_000);
      for (const id of ["j1", "j2", "j3"]) choisir(p, id, "partage");
      expect(tele(p)).toMatchObject({ attendus: 4 });
      p.deconnecter("j4");
      expect(tele(p)).toMatchObject({ attendus: 3 });
      expect(tele(p).finA).toBe(p.maintenant + 800);
      p.avancer(800);
      expect(mode(p)).toBe("revelation");
    },
    "partir après avoir choisi : son choix compte": (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      choisir(p, "j1", "rafle");
      p.deconnecter("j1");
      for (const id of ["j2", "j3", "j4"]) choisir(p, id, "partage");
      jusquaMode(p, "bilan");
      expect(piecesDe(p)).toEqual([8, 0, 0, 0]);
    },
  },

  reconnexion: {
    "revenu pendant le choix, on retrouve son choix et on peut encore en changer": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "choix");
      choisir(p, "j2", "rafle");
      p.deconnecter("j2");
      p.avancer(500);
      p.reconnecter("j2");
      expect(tel(p, "j2")).toMatchObject({ mode: "choix", monChoix: "rafle" });
      expect(choisir(p, "j2", "partage")).toBeNull();
    },
    "revenu au coffre suivant, on rejoue avec ses pièces": (t) => {
      const p = t.partie(4);
      manche(p);
      p.deconnecter("j1");
      suivante(p);
      p.reconnecter("j1");
      expect(tel(p, "j1").moi.pieces).toBe(2);
      jusquaMode(p, "choix");
      expect(choisir(p, "j1", "rafle")).toBeNull();
      expect(tel(p, "j1").monChoix).toBe("rafle");
    },
  },

  bornes: {
    "à 3 joueurs : un coffre de 6 pièces, et trois rangs": (t) => {
      const p = t.partie(3);
      expect(tele(p).coffre).toBe(6);
      expect(tel(p, "j1").part).toBe(2);
      expect(p.finir()).toHaveLength(3);
      expect(p.vue<Fin>("tele").classement).toHaveLength(3);
    },
    "à 10 joueurs : un coffre de 10 pièces, et on attend le choix du dixième": (t) => {
      const p = t.partie(10);
      expect(tele(p).coffre).toBe(10);
      jusquaMode(p, "choix");
      for (const id of p.joueurs.slice(0, 9)) choisir(p, id, "partage");
      p.avancer(1_500);
      expect(mode(p)).toBe("choix");
      expect(tele(p).ontChoisi).toHaveLength(9);
      choisir(p, "j10", "rafle");
      p.avancer(800);
      expect(mode(p)).toBe("revelation");
      jusquaMode(p, "bilan");
      expect(piecesDe(p).at(-1)).toBe(10);
      expect(p.couper()).toHaveLength(10);
    },
  },

  temps: {
    "60 s pour choisir, et la suite arrive dès que tout le monde a répondu": (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      expect(tele(p).dureeMs).toBe(60_000);
      p.avancer(3_000);
      for (const id of p.joueurs) choisir(p, id, "partage");
      p.avancer(800);
      expect(mode(p)).toBe("revelation");
    },
    "la révélation et le bilan tiennent de 10 à 14 s, à toutes les tailles de table": (t) => {
      for (const n of [3, 4, 5, 6, 7, 8]) {
        const p = t.partie(n);
        manche(p);
        const [revelation, bilan] = instants(p).slice(-2);
        const total = revelation!.dureeMs + bilan!.dureeMs;
        expect(total >= 10_000 && total <= 14_000, `${total} ms à ${n}`).toBe(true);
      }
    },
    "personne ne touche son téléphone : la partie va au bout toute seule, et ne couronne personne": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const { finJeuA } = p;
        p.finir();
        expect(p.maintenant).toBeLessThan(finJeuA);
        expect(instants(p).filter((v) => v.mode === "bilan")).toHaveLength(5);
        expect(p.vue<Fin>("tele").issue).toEqual({ gagnant: false, departage: "Personne n’a gagné de pièce." });
      }
    },
    "le moteur coupe plus tôt : la fin affichée ne dépasse jamais la sienne": (t) => {
      const p = t.partie(4, { dureeJeuMs: 30_000 });
      const { finJeuA } = p;
      jusquaMode(p, "choix");
      expect(tele(p).finA).toBe(finJeuA);
      expect(tele(p).dureeMs).toBe(finJeuA - p.maintenant);
      p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin");
      expect(p.maintenant - finJeuA).toBeLessThan(1_000);
    },
    "les heures affichées sont les vraies": (t) => {
      const vues = instants(bots(t, 5, 3));
      expect(vues).toHaveLength(20);
      vues.forEach((v, i) => {
        expect(v.finA - v.a).toBe(v.dureeMs);
        if (vues[i + 1]) expect(vues[i + 1]!.a).toBe(v.finA);
      });
    },
  },

  secret: {
    "avant la révélation, un choix n’est que sur le téléphone de qui l’a fait": (t) => {
      for (const choix of ["partage", "rafle"] as const) {
        const p = t.partie(4);
        jusquaMode(p, "choix");
        choisir(p, "j2", choix);
        expect(tel(p, "j2").monChoix).toBe(choix);
        for (const cible of ["tele", "j1", "j3", "j4"]) expect(JSON.stringify(p.vue(cible)), cible).not.toMatch(/:"(partage|rafle)"/);
        expect(tele(p)).toMatchObject({ ontChoisi: ["j2"], verdict: null });
      }
    },
    "changer d’avis ne se voit nulle part : ni vue, ni heure": (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      choisir(p, "j2", "partage");
      const avant = p.vues.length;
      p.avancer(300);
      choisir(p, "j2", "rafle");
      expect(p.vues.slice(avant).map((v) => v.cible)).toEqual(["j2"]);
    },
  },

  rendu: {
    "télé : le contenu du coffre, puis qui a choisi, sans dire quoi": async (t) => {
      const p = t.partie(4);
      const annonce = await p.ecran("tele");
      expect(annonce).toMatch(/8\s+pièces dans le coffre/);
      expect(annonce).toContain("Le coffre arrive");
      jusquaMode(p, "choix");
      expect(await p.ecran("tele")).toMatch(/Tout le monde joue\s+0\s+sur 4/);
      choisir(p, "j1", "rafle");
      choisir(p, "j2", "partage");
      const ecran = await p.ecran("tele");
      expect(ecran).toMatch(/Tout le monde joue\s+2\s+sur 4/);
      expect(ecran).toContain("Partager ou rafler");
      for (const x of p.etat.joueurs) expect(ecran).toContain(x.pseudo);
      expect(ecran).not.toMatch(/a (partagé|raflé)/);
    },
    "téléphone : à toi, les deux gestes et ce qu’ils rapportent, la règle dessous, puis l’attente": async (t) => {
      const p = t.partie(4);
      expect(await p.ecran("j1")).toMatch(/Regarde la télé\s.*Coffre 1\s+8\s+pièces dans le coffre/s);
      jusquaMode(p, "choix");
      const choix = await p.ecran("j1");
      expect(choix).toMatch(/À toi\s+!\s+Choisis en secret/);
      expect(choix).toMatch(/Partager\s+Si tous partagent\s+: 2\s+pièces chacun/);
      expect(choix).toMatch(/Rafler\s+Seul à rafler\s+: tu prends les 8\s+pièces/);
      expect(choix).toMatch(/À plusieurs à rafler\s+: 2\s+pièces de moins chacun, et le coffre va à ceux qui partagent\./);
      choisir(p, "j1", "rafle");
      expect(await p.ecran("j1")).toMatch(/On attend les autres\s+1\s+sur 4/);
      expect(await p.ecran("j2")).toMatch(/À toi/);
    },
    "aucun écran ne montre un choix avant sa cloche : partagé ou raflé, tous disent la même chose": async (t) => {
      const [a, b] = (["partage", "rafle"] as const).map((choixDeJ2) => {
        const p = t.partie(4);
        jusquaMode(p, "choix");
        choisir(p, "j2", choixDeJ2);
        return p;
      }) as [PartieEssai, PartieEssai];
      const memes = async (cibles: string[]) => {
        for (const cible of cibles) expect(await a.ecran(cible), cible).toBe(await b.ecran(cible));
      };
      await memes(["tele", ...a.joueurs]);
      expect(await a.ecran("j2")).toContain("Choix enregistré");
      for (const p of [a, b]) {
        for (const id of ["j1", "j3", "j4"]) choisir(p, id, "partage");
        jusquaMode(p, "revelation");
      }
      expect(await a.ecran("tele")).toContain("Les cloches se lèvent");
      await memes(["tele", ...a.joueurs]);
      // Le téléphone n’en dit pas plus que la télé, même une fois toutes les cloches levées.
      for (const p of [a, b]) p.avancer(tele(p).dureeMs - 200);
      await memes(a.joueurs);
      expect(await a.ecran("tele")).not.toBe(await b.ecran("tele"));
    },
    "télé : les cloches se lèvent une par une, à l’heure du serveur": async (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      for (const [id, choix] of [["j1", "rafle"], ["j2", "partage"], ["j3", "rafle"], ["j4", "partage"]] as const) choisir(p, id, choix);
      jusquaMode(p, "revelation");
      const debut = p.maintenant;
      const { mains } = tele(p).verdict!;
      const dit = { partage: "a partagé", rafle: "a raflé" };
      expect(await p.ecran("tele")).toMatch(/Qui a raflé/);
      for (const [i, x] of mains.entries()) {
        p.avancer(debut + x.leveeMs + 50 - p.maintenant);
        const ecran = await p.ecran("tele");
        for (const [k, y] of mains.entries()) {
          if (k <= i) expect(ecran, `cloche ${i + 1}`).toMatch(aCoteDe(p, y.joueurId, dit[y.choix]));
          else expect(ecran, `cloche ${i + 1}`).not.toMatch(aCoteDe(p, y.joueurId, "a (partagé|raflé)"));
        }
      }
    },
    "bilan : le verdict en grand, puis le geste, le gain et le total de chacun": async (t) => {
      const p = t.partie(4);
      manche(p);
      manche(p, { j1: "rafle", j2: "rafle" });
      const ecran = await p.ecran("tele");
      expect(ecran).toMatch(/Trop de voleurs\s+!/);
      expect(ecran).toMatch(aCoteDe(p, "j1", "a raflé\\s+−2\\s*0\\s+pièce"));
      expect(ecran).toMatch(aCoteDe(p, "j3", "a partagé\\s+\\+4\\s*6\\s+pièces"));
      expect(await p.ecran("j1")).toMatch(/Trop de voleurs\s+!\s+−2\s+Vous étiez 2 à rafler\.\s+Tu as 0\s+pièce/);
      expect(await p.ecran("j3")).toMatch(/Le coffre est pour les honnêtes\s+\+4\s.*Tu as 6\s+pièces/s);
      manche(p, { j4: "rafle" });
      expect(await p.ecran("tele")).toContain(`${pseudo(p, "j4")} rafle tout`);
      expect(await p.ecran("j4")).toMatch(/Tout pour ta pomme\s+!\s+\+8/);
      expect(await p.ecran("j1")).toContain(`${pseudo(p, "j4")} a tout raflé.`);
    },
    "qui n’a rien choisi sait où est passée sa part": async (t) => {
      const p = t.partie(4);
      manche(p, { j4: null });
      expect(await p.ecran("j4")).toMatch(/Pas de choix, pas de part\s+0\s+Ta part va dans le coffre suivant\./);
      expect(await p.ecran("tele")).toMatch(aCoteDe(p, "j4", "n’a rien choisi"));
    },
    "écrans de fin : les pièces de chacun à la télé, son rang et ses rafles au téléphone": async (t) => {
      const p = t.partie(4);
      manche(p, { j3: "rafle" });
      p.couper();
      const { classement } = p.vue<Fin>("tele");
      const ecran = await p.ecran("tele");
      // L’unité est au-dessus du classement : « 1 pièces » ne s’écrit nulle part.
      expect(ecran).toContain("Pièces en chocolat");
      expect(ecran).not.toMatch(/\d\s+pièces/);
      for (const x of classement) expect(ecran).toMatch(new RegExp(`${pseudo(p, x.joueurId)}\\s+${x.pieces}\\s+${x.rafles}\\s+rafles?`));
      expect(await p.ecran("j3")).toMatch(/Ton rang\s+1er\s+8\s+pièces en chocolat\s+1\s+rafle/);
    },
  },
});

/** Une partie de bots, ou d’un joueur commandé contre des bots, sans passer par la table d’essai. */
const jouer = (n: number, graine: number, conduite?: Conduite): PartieEssai => {
  const p = new PartieEssai(toutPourMaPomme, n, { humains: conduite ? 1 : 0, graine });
  if (conduite) jouerParfait(p, { parfait: suivre(conduite) } as never, ["j1"], 3000);
  else p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
  return p;
};

describe("tout pour ma pomme : deux parties jumelles, un seul choix diffère", () => {
  /** Même graine, mêmes gestes aux mêmes heures, sauf le choix de j1 à la manche `cible`. */
  const jumelles = (n: number, graine: number, cible: number, choixDeJ1: ChoixPomme) => {
    const p = new PartieEssai(toutPourMaPomme, n, { graine });
    const de = new Alea(graine * 31);
    for (let m = 1; m <= cible; m++) {
      p.jusqua(() => mode(p) === "choix" && tele(p).manche.numero === m, `la manche ${m}`);
      for (const id of p.joueurs) {
        p.avancer(de.entier(100, 700));
        const tire = de.choisir(["partage", "rafle"] as const);
        choisir(p, id, m === cible && id === "j1" ? choixDeJ1 : tire);
      }
      p.jusqua(() => mode(p) === "revelation", "la révélation");
    }
    return p;
  };
  it("toutes les vues, sauf celles de cette personne, sont identiques jusqu’à la révélation, heures comprises", () => {
    for (const n of [3, 5, 8]) {
      for (const graine of [1, 2, 3, 4]) {
        for (const cible of [1, 2, 3]) {
          const [a, b] = [jumelles(n, graine, cible, "partage"), jumelles(n, graine, cible, "rafle")];
          const avant = (p: PartieEssai) => p.vues.filter((v) => v.cible !== "j1" && !((v.vue as Tele).mode === "revelation" && (v.vue as Tele).manche.numero === cible)).map((v) => JSON.stringify([v.cible, v.a, v.vue]));
          expect(avant(a)).toEqual(avant(b));
          // L’heure de la révélation, sa durée et sa phrase non plus ne disent rien d’avance.
          const heure = (p: PartieEssai) => [p.maintenant, tele(p).finA, tele(p).dureeMs, tele(p).phrase, tele(p).verdict!.mains.map((x) => x.leveeMs)];
          expect(heure(a)).toEqual(heure(b));
          // Et la révélation, elle, diffère bien.
          expect(tele(a).verdict).not.toEqual(tele(b).verdict);
        }
      }
    }
  });
  it("`verdict` est vide hors de la révélation et du bilan, et aucune vue ne parle de promesse", () => {
    for (const n of [3, 8]) for (const graine of [1, 2, 3]) for (const { vue } of jouer(n, graine).vues) {
      const v = vue as Tele;
      if (v.etape === "jeu") expect(v.verdict !== null).toBe(v.mode === "revelation" || v.mode === "bilan");
      expect(JSON.stringify(vue)).not.toMatch(/prome/i);
    }
  });
});

describe("tout pour ma pomme : l’entraînement", () => {
  const essayer = (n: number, humains: number) => {
    const vues: VueTelePomme[] = [];
    const hote = new HoteLocal({ module: toutPourMaPomme, joueurs: n, humains, graine: 5, entrainement: true, ecouteur: { vueTele: (v) => vues.push(v as VueTelePomme) } });
    hote.demarrer();
    hote.forcerFin();
    const debut = hote.maintenant();
    while (hote.etat().sousPhase === "jeu" && hote.maintenant() - debut < 200_000) hote.avancer(100);
    return { duree: hote.maintenant() - debut, jeu: vues.filter((v): v is Tele => v.etape === "jeu") };
  };
  it("une seule manche, expliquée pas à pas, en 90 s au plus même si personne ne répond", () => {
    for (const n of [3, 8]) {
      for (const humains of [0, n]) {
        const { duree, jeu } = essayer(n, humains);
        expect(duree).toBeLessThanOrEqual(90_000);
        expect(new Set(jeu.map((v) => v.manche.numero))).toEqual(new Set([1]));
        expect(jeu.at(-1)!.mode).toBe("bilan");
        for (const v of jeu) {
          expect(v).toMatchObject({ entrainement: true, manche: { titre: "Essai" }, coffre: 2 * n });
          if (v.mode !== "bilan") expect(v.phrase).toBe(CONSIGNES_POMME[v.mode]);
        }
      }
    }
  });
});

describe("tout pour ma pomme : équilibre et durée", () => {
  const PARTIES = 80;
  const victoires = (n: number, conduite: Conduite) => Array.from({ length: PARTIES }, (_, i) => jouer(n, (i + 1) * 7919, conduite)).filter((p) => p.classement[0] === "j1").length / PARTIES;

  it("ni « toujours partager », ni « toujours rafler », ni le hasard ne domine ; lire la table paie davantage", () => {
    for (const n of [3, 4, 6, 8]) {
      const de = new Alea(n * 97);
      const fixes = { partager: victoires(n, () => "partage"), rafler: victoires(n, () => "rafle"), hasard: victoires(n, () => (de.suivant() < 0.5 ? "rafle" : "partage")) };
      // Sur 400 parties (fiche), aucune ne dépasse une fois et demie la part équitable ; sur 80, le hasard ajoute jusqu’à 12 points.
      for (const [nom, v] of Object.entries(fixes)) expect(v, `${nom} à ${n}`).toBeLessThanOrEqual(1.5 / n + 0.12);
      expect(victoires(n, lire), `lire la table à ${n}`).toBeGreaterThan(1.2 / n);
    }
  }, 240_000);
  it("les fins de coffre varient : partage, rafle et voleurs arrivent toutes, et la partie tient en trois minutes", () => {
    for (const n of [3, 4, 6, 8]) {
      const issues = { partage: 0, rafle: 0, voleurs: 0, personne: 0 };
      for (let i = 1; i <= PARTIES; i++) {
        const p = jouer(n, i * 104_729);
        expect(p.temps).toBeGreaterThan(80_000);
        expect(p.temps).toBeLessThan(180_000);
        for (const v of instants(p)) if (v.mode === "bilan") issues[v.verdict!.issue]++;
      }
      const total = PARTIES * 5;
      expect(issues.partage / total, `partage à ${n}`).toBeGreaterThan(0.07);
      expect(issues.rafle / total, `rafle à ${n}`).toBeGreaterThan(0.2);
      expect((issues.voleurs + issues.personne) / total, `voleurs à ${n}`).toBeLessThan(0.65);
    }
  }, 120_000);
});

describe("tout pour ma pomme : le caractère des bots", () => {
  const table = (extra: Partial<TablePomme> = {}, rafles: number[] = [0, 0, 0]): TablePomme => ({ coffre: 8, mise: 2, ouverts: 3, dernier: false, moi: { pieces: 4, rafles: 0 }, autres: rafles.map((r) => ({ pieces: 4, rafles: r })), ...extra });
  it("quatre caractères, un quart chacun", () => {
    expect([0, 0.3, 0.6, 0.99, 1].map(caractereDe)).toEqual(["honnete", "rancunier", "flambeur", "calculateur", "calculateur"]);
  });
  it("l’honnête partage presque toujours, le flambeur ose, et encore plus au dernier coffre", () => {
    expect(envieDeRafler(table(), "honnete")).toBeLessThan(0.2);
    expect(envieDeRafler(table(), "flambeur")).toBeGreaterThan(2 * envieDeRafler(table(), "honnete"));
    expect(envieDeRafler(table({ dernier: true }), "flambeur")).toBeGreaterThan(envieDeRafler(table(), "flambeur"));
  });
  it("le rancunier rend les coups : il rafle quand quelqu’un a raflé plus que lui", () => {
    expect(envieDeRafler(table({}, [1, 0, 0]), "rancunier")).toBeGreaterThan(2 * envieDeRafler(table(), "rancunier"));
  });
  it("le calculateur se sert quand la voie est libre, et se retient quand tout le monde se sert", () => {
    expect(envieDeRafler(table({ ouverts: 4 }), "calculateur")).toBeGreaterThan(envieDeRafler(table({ ouverts: 4 }, [2, 2, 2]), "calculateur"));
  });
  it("quelqu’un se sert à chaque coffre : même les sages lui barrent la route, et il n’est presque plus jamais seul", () => {
    const envies = CARACTERES_POMME.map((c) => envieDeRafler(table({}, [3, 0, 0]), c));
    expect(Math.min(...envies)).toBeGreaterThan(0.4);
    for (const c of ["honnete", "rancunier"] as const) expect(envieDeRafler(table({}, [3, 0, 0]), c), c).toBeGreaterThan(2.5 * envieDeRafler(table(), c));
    // Trois autres joueurs, au plus sages : qui se sert encore se retrouve seul moins d’une fois sur cinq.
    expect((1 - Math.min(...envies)) ** 3).toBeLessThan(0.2);
  });
});

describe("tout pour ma pomme : ce que dit la télé", () => {
  it("court, bien écrit, sans promesse", () => {
    for (const instant of Object.keys(PHRASES_POMME) as InstantPomme[]) {
      for (const texte of [...PHRASES_POMME[instant], ...Object.values(CONSIGNES_POMME)]) {
        expect(texte.length, texte).toBeLessThanOrEqual(PHRASE_MAX);
        expect(texte, texte).not.toMatch(/['"]|[^\u00a0«][?!:;»]|prome/i);
      }
      expect(new Set(PHRASES_POMME[instant]).size).toBe(PHRASES_POMME[instant].length);
    }
  });
  it("le verdict tient en gros, même avec le plus long des pseudos, et son détail aussi", () => {
    for (const issue of ["partage", "rafle", "voleurs", "personne"] as const) {
      const compte = { issue, coffre: 18, mise: 2, part: 9, reste: 2, voleur: "Maximilienne", derniere: false };
      expect(titreDuVerdict(compte).length).toBeLessThanOrEqual(26);
      expect(detailDuVerdict(compte).length, detailDuVerdict(compte)).toBeLessThanOrEqual(75);
      expect(detailDuVerdict(compte)).not.toMatch(/['"]|[^\u00a0«][?!:;»]/);
    }
  });
  it("deux raflent, l’autre n’a rien choisi : la télé n’annonce pas des pièces que personne ne reçoit", () => {
    const compte = { issue: "voleurs", coffre: 9, mise: 2, part: 9, reste: 9, voleur: "Lou", derniere: false } as const;
    expect(detailDuVerdict(compte)).toBe("Voleurs\u00a0: −2\u00a0pièces. Personne d’autre n’a choisi. 9\u00a0pièces pour le coffre suivant.");
    expect(detailDuVerdict({ ...compte, coffre: 18, part: 18, reste: 18 }).length).toBeLessThanOrEqual(90);
    expect(detailDuVerdict({ ...compte, reste: 0 })).toContain("Les autres\u00a0: +9.");
  });
  it("aucune blague deux fois dans une partie, et toujours quelque chose à dire", () => {
    for (const n of [3, 8]) for (const graine of [1, 2, 3, 4, 5]) {
      const dites = instants(jouer(n, graine)).filter((v) => v.mode !== "bilan").map((v) => v.phrase);
      expect(dites).not.toContain("");
      expect(new Set(dites).size).toBe(dites.length);
    }
  });
});
