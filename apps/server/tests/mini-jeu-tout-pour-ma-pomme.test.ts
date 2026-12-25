// Tests du mini-jeu « Tout pour ma pomme ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Ce que le banc ne regarde pas : deux parties jumelles pour le secret, l’équilibre, les caractères des bots, les phrases.
import { describe, expect, it } from "vitest";
import type { ChoixPomme, MessagePomme, PromessePomme, VerdictPomme, VueTelephonePomme, VueTelePomme } from "@blink/shared";
import { toutPourMaPomme } from "../src/mini-jeux/tout-pour-ma-pomme.js";
import { caractereDe, envieDeRafler, soupcon } from "../src/mini-jeux/tout-pour-ma-pomme-bot.js";
import { creerConteur, PHRASE_MAX, PHRASES_POMME, type InstantPomme } from "../src/mini-jeux/tout-pour-ma-pomme-phrases.js";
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
const pieces = (p: PartieEssai, id: string) => tele(p).joueurs.find((x) => x.joueurId === id)!.pieces;
const promettre = (p: PartieEssai, id: string, promesse: PromessePomme) => p.envoyer(id, { manche: tele(p).manche.numero, promesse });
const choisir = (p: PartieEssai, id: string, choix: ChoixPomme) => p.envoyer(id, { manche: tele(p).manche.numero, choix });

type Plan = Record<string, [PromessePomme | null, ChoixPomme | null]>;
/** Joue la manche en cours et s’arrête au bilan. Qui n’est pas dans le plan partage sans rien promettre. */
function manche(p: PartieEssai, plan: Plan = {}): VerdictPomme[] {
  p.jusqua(() => mode(p) === "parole" || mode(p) === "choix", "la parole");
  if (mode(p) === "parole") for (const [id, [promesse]] of Object.entries(plan)) if (promesse) expect(promettre(p, id, promesse)).toBeNull();
  jusquaMode(p, "choix");
  for (const id of p.joueurs) {
    const choix = plan[id] ? plan[id][1] : "partage";
    if (choix) expect(choisir(p, id, choix)).toBeNull();
  }
  jusquaMode(p, "bilan");
  return tele(p).verdicts;
}
const suivante = (p: PartieEssai) => p.jusqua(() => mode(p) === "annonce", "la manche suivante");
/** Avance, tout le monde partageant, jusqu’à une manche qui remplit la condition. Rend `null` si la partie finit avant. */
function chercher(t: TableEssai, n: number, condition: (v: Tele) => boolean): PartieEssai {
  for (let graine = 1; graine < 60; graine++) {
    const p = t.partie(n, { graine });
    for (let i = 0; i < 12; i++) {
      p.jusqua(() => mode(p) === "annonce" || p.etat.sousPhase !== "jeu", "une manche");
      if (p.etat.sousPhase !== "jeu") break;
      if (condition(tele(p))) return p;
      manche(p);
      p.jusqua(() => mode(p) !== "bilan", "la suite");
    }
  }
  throw new Error("aucune manche ne remplit la condition");
}
/** Vues de la télé, la première de chaque mode. */
function instants(p: PartieEssai): (Tele & { a: number })[] {
  const vues = new Map<number, Tele & { a: number }>();
  for (const { cible, vue, a } of p.vues) if (cible === "tele" && (vue as VueTelePomme).etape === "jeu" && !vues.has((vue as Tele).coup)) vues.set((vue as Tele).coup, { ...(vue as Tele), a });
  return [...vues.values()];
}
const bots = (t: TableEssai, n: number, graine: number) => {
  const p = t.partie(n, { humains: 0, graine });
  p.finir();
  return p;
};
/** À l’écran, `quoi` écrit juste après le pseudo de cette personne. */
const aCoteDe = (p: PartieEssai, id: string, quoi: string) => new RegExp(`${p.etat.joueurs.find((x) => x.id === id)!.pseudo}\\s+${quoi}`);
const issueAttendue = (v: VerdictPomme) => (["partage", "rafle"] as const)[v.devoiles.filter((x) => x.choix === "rafle").length] ?? "bagarre";

// Qui lit la table : il ose quand la voie a l’air libre, sans rafler si souvent que la table lui barre la route.
// En cas de fuite, il montre d’abord le contraire, et ne dit la vérité qu’à la dernière seconde.
const parfait = ({ vue: v, maintenant }: { vue: VueTelephonePomme; maintenant: number }): MessagePomme | null => {
  if (v.etape !== "jeu") return null;
  const { numero, derniere } = v.manche;
  if (v.mode === "parole") return v.maPromesse === null ? { manche: numero, promesse: "partage" } : null;
  if (v.mode !== "choix" || (v.monChoix !== null && (v.fuite === null || maintenant < v.finA - 800))) return null;
  const promesses = new Map(v.promesses.map((x) => [x.joueurId, x.promesse]));
  const membres = v.groupes[v.groupe]!.membres;
  const libre = v.joueurs.filter((x) => x.joueurId !== v.moi.joueurId && membres.includes(x.joueurId)).reduce((p, x) => p * (1 - soupcon(x, promesses.get(x.joueurId), numero - 1)), 1);
  const grille = !derniere && numero >= 3 && (v.moi.rafles + 1) / numero > 0.6;
  const voulu: ChoixPomme = !grille && libre > 0.2 ? "rafle" : "partage";
  if (v.fuite !== null && v.monChoix === null) return { manche: numero, choix: voulu === "rafle" ? "partage" : "rafle" };
  return v.monChoix === voulu ? null : { manche: numero, choix: voulu };
};

verifierMiniJeu<VueTelephonePomme, never>(toutPourMaPomme, {
  parfait,
  choixPublics: "Seules les promesses sont publiques, c’est la règle. Le choix secret est prouvé par les parties jumelles plus bas.",

  sansBonneReponse: {
    raison: "dilemme : partager ou rafler ne vaut que par ce que les autres choisissent au même moment",
    hasard: ({ vue: v, tirer }) => {
      if (v.etape !== "jeu") return null;
      const manche = v.manche.numero;
      if (v.mode === "parole") return v.maPromesse === null ? { manche, promesse: (["partage", "rafle", "mystere"] as const)[Math.floor(tirer() * 3)] } : null;
      return v.mode === "choix" && v.monChoix === null ? { manche, choix: tirer() < 0.5 ? "partage" : "rafle" } : null;
    },
  },

  regle: {
    "une manche : annonce, parole, choix, révélation, bilan ; le premier coffre vaut dix pièces par joueur": (t) => {
      const p = t.partie(4);
      expect(tele(p)).toMatchObject({ mode: "annonce", manche: { numero: 1, format: "table", coup: null, derniere: false }, cagnotte: 0, verdicts: [] });
      expect(tele(p).groupes).toHaveLength(1);
      expect(tele(p).groupes[0]!.coffre).toBe(40);
      expect([...tele(p).groupes[0]!.membres].sort()).toEqual(p.joueurs);
      expect(tel(p, "j1")).toMatchObject({ siTousPartagent: 10, siSeulARafler: 40, monChoix: null, maPromesse: null, primes: { partage: 4, rafle: 2 } });
      expect(tele(p).primes).toEqual({ partage: 4, rafle: 2 });
      manche(p);
      expect(instants(p).map((v) => v.mode)).toEqual(["annonce", "parole", "choix", "revelation", "bilan"]);
    },
    "personne ne rafle : parts égales, et le coffre de table suivant contient moitié plus": (t) => {
      const p = t.partie(3);
      expect(manche(p)[0]).toMatchObject({ issue: "partage", reste: 0 });
      for (const id of p.joueurs) expect(pieces(p, id)).toBe(10);
      suivante(p);
      const { manche: m, groupes } = tele(p);
      expect(groupes[0]!.coffre).toBe(Math.round(3 * 13 * (m.coup === "double" ? 2 : 1) * 1.5));
    },
    "une seule personne rafle : elle prend tout le coffre, les autres n’ont rien": (t) => {
      const p = t.partie(4);
      const [v] = manche(p, { j2: [null, "rafle"] });
      expect(v!.issue).toBe("rafle");
      expect(v!.devoiles.at(-1)).toMatchObject({ joueurId: "j2", choix: "rafle", gain: 40 });
      expect(p.joueurs.map((id) => pieces(p, id))).toEqual([0, 40, 0, 0]);
      expect(tele(p).phrase).toContain(p.etat.joueurs.find((x) => x.id === "j2")!.pseudo);
    },
    "plusieurs raflent : rien pour eux, la moitié pour qui partage, le reste dans le coffre de table suivant": (t) => {
      const p = t.partie(3);
      const [v] = manche(p, { j1: [null, "rafle"], j3: [null, "rafle"] });
      expect(v).toMatchObject({ issue: "bagarre", reste: 15 });
      expect(v!.devoiles.at(-1)!.choix).toBe("rafle");
      expect(p.joueurs.map((id) => pieces(p, id))).toEqual([0, 15, 0]);
      suivante(p);
      expect(tele(p).cagnotte).toBe(15);
      expect(tele(p).groupes[0]!.coffre).toBe(3 * 13 * (tele(p).manche.coup === "double" ? 2 : 1) + 15);
    },
    "tout le monde rafle : personne n’a rien, tout le coffre attend la suite": (t) => {
      const p = t.partie(3);
      const [v] = manche(p, { j1: [null, "rafle"], j2: [null, "rafle"], j3: [null, "rafle"] });
      expect(v).toMatchObject({ issue: "bagarre", reste: 30 });
      expect(PHRASES_POMME.rafleGenerale).toContain(tele(p).phrase);
    },
    "en duos, chacun a un seul coffre, et un nombre impair fait un groupe de trois": (t) => {
      for (const n of [4, 5, 7, 8]) {
        const p = chercher(t, n, (v) => v.manche.format === "duo");
        const { groupes, manche: m } = tele(p);
        expect(groupes.flatMap((g) => g.membres).sort()).toEqual(p.joueurs);
        expect(groupes.map((g) => g.membres.length).sort()).toEqual([...Array(Math.floor(n / 2) - (n % 2)).fill(2), ...(n % 2 ? [3] : [])]);
        const parJoueur = (10 + 3 * (m.numero - 1)) * (m.coup === "double" ? 2 : 1);
        for (const g of groupes) expect(g.coffre).toBe(parJoueur * g.membres.length);
        const verdicts = manche(p, { j1: [null, "rafle"] });
        expect(verdicts.map((v) => v.membres)).toEqual(groupes.map((g) => g.membres));
        for (const v of verdicts) expect(v.issue).toBe(v.membres.includes("j1") ? "rafle" : "partage");
      }
    },
    "coups de théâtre : jamais au premier ni au dernier coffre, qui est double et réunit toute la table": (t) => {
      const vus = new Set<string>();
      for (const n of [3, 6]) {
        for (const graine of [1, 2, 3, 4, 5, 6]) {
          const annonces = instants(bots(t, n, graine)).filter((v) => v.mode === "annonce");
          expect(annonces[0]!.manche.coup).toBeNull();
          const fin = annonces.at(-1)!;
          expect(fin.manche).toMatchObject({ titre: "Dernier coffre", derniere: true, coup: null, format: "table" });
          expect(fin.groupes[0]!.coffre).toBeGreaterThanOrEqual(2 * n * (10 + 3 * (fin.manche.numero - 1)));
          expect(annonces.filter((v) => v.manche.derniere)).toHaveLength(1);
          for (const v of annonces) {
            if (v.manche.coup) vus.add(v.manche.coup);
            if (v.manche.coup === "fuite") expect(v.manche.format).toBe("table");
            if (n === 3) expect(v.manche.format).toBe("table");
          }
        }
      }
      expect([...vus].sort()).toEqual(["double", "fuite", "silence"]);
    },
    "silence : on passe de l’annonce au choix, sans promesse": (t) => {
      const p = chercher(t, 3, (v) => v.manche.coup === "silence");
      expect(promettre(p, "j1", "partage")).toBe("Silence\u00a0: pas de promesse pour ce coffre.");
      p.jusqua(() => mode(p) !== "annonce", "la suite");
      expect(mode(p)).toBe("choix");
      expect(manche(p).flatMap((v) => v.devoiles.map((x) => x.tenue))).toEqual([null, null, null]);
    },
  },

  score: {
    "promesse tenue : « Je partage » rapporte selon le coffre, « Je rafle » deux pièces ; rompue : comptée ; mystère : rien": (t) => {
      const p = t.partie(4);
      const [v] = manche(p, { j1: ["partage", "partage"], j2: ["mystere", "partage"], j3: ["partage", "rafle"], j4: ["rafle", "rafle"] });
      const de = (id: string) => v!.devoiles.find((x) => x.joueurId === id)!;
      expect(de("j1")).toMatchObject({ tenue: true, gain: 14 });
      expect(de("j2")).toMatchObject({ tenue: null, gain: 10 });
      expect(de("j3")).toMatchObject({ tenue: false, gain: 0 });
      expect(de("j4")).toMatchObject({ tenue: true, gain: 2 });
      for (const id of p.joueurs) {
        expect(tel(p, id).gain).toBe(de(id).gain);
        expect(tel(p, id).moi).toEqual({ joueurId: id, pieces: de(id).gain, rafles: id === "j3" || id === "j4" ? 1 : 0, mensonges: id === "j3" ? 1 : 0 });
      }
    },
    "aucune pièce ne se perd ni n’apparaît : gains, promesses tenues et reste font le coffre": (t) => {
      for (const [n, graine] of [[3, 4], [5, 5], [8, 6]] as const) {
        const total = new Map<string, number>();
        const p = bots(t, n, graine);
        for (const [v, prime] of instants(p).filter((x) => x.mode === "bilan").flatMap((x) => x.verdicts.map((w) => [w, x.primes] as const))) {
          const primes = v.devoiles.filter((x) => x.tenue).reduce((s, x) => s + prime[x.choix], 0);
          expect(v.devoiles.reduce((s, x) => s + x.gain, 0) - primes + v.reste).toBe(v.coffre);
          expect(v.issue).toBe(issueAttendue(v));
          for (const x of v.devoiles) total.set(x.joueurId, (total.get(x.joueurId) ?? 0) + x.gain);
        }
        for (const x of p.vue<Fin>("tele").classement) expect(x.pieces).toBe(total.get(x.joueurId));
      }
    },
    "l’écran final range par pièces et dit les mêmes nombres au téléphone": (t) => {
      const p = t.partie(4);
      manche(p, { j3: ["partage", "rafle"] });
      const c = p.couper();
      const { classement, issue } = p.vue<Fin>("tele");
      expect(c[0]).toBe("j3");
      expect(classement.map((x) => x.joueurId)).toEqual(c);
      expect(classement[0]).toEqual({ joueurId: "j3", pieces: 40, rafles: 1, mensonges: 1, plusGrosCoup: 40 });
      expect(p.vue("j3")).toEqual({ etape: "resultats", rang: 1, pieces: 40, rafles: 1, mensonges: 1, plusGrosCoup: 40, issue });
    },
  },

  departage: {
    "à égalité de pièces, le moins de promesses rompues passe devant, et l’écran le dit": (t) => {
      for (const graine of [1, 2, 3, 4]) {
        const p = t.partie(4, { graine });
        // j1 et j2 raflent ensemble : zéro pièce chacun. Seul j1 avait promis de partager.
        manche(p, { j1: ["partage", "rafle"], j2: ["mystere", "rafle"] });
        const c = p.couper();
        expect(c.indexOf("j2")).toBeLessThan(c.indexOf("j1"));
        const lignes = p.vue<Fin>("tele").classement.filter((x) => x.joueurId === "j1" || x.joueurId === "j2");
        expect(lignes.map((x) => [x.pieces, x.mensonges])).toEqual([[0, 0], [0, 1]]);
      }
      const p = t.partie(3);
      manche(p, { j1: ["partage", "rafle"], j2: ["mystere", "rafle"], j3: ["mystere", "rafle"] });
      suivante(p);
      expect(p.couper().at(-1)).toBe("j1");
      const q = t.partie(3);
      manche(q);
      q.couper();
      expect(q.vue<Fin>("tele").issue).toEqual({ gagnant: true, departage: toutPourMaPomme.declaration.regleDepartage.fr });
    },
  },

  messages: {
    "promettre ou choisir hors de son moment : refusé avec la raison": (t) => {
      const p = t.partie(3);
      expect(promettre(p, "j1", "partage")).toBe("Attends, le coffre arrive.");
      expect(choisir(p, "j1", "rafle")).toBe("Pas encore, on se parle d’abord.");
      jusquaMode(p, "parole");
      expect(choisir(p, "j1", "rafle")).toBe("Pas encore, on se parle d’abord.");
      jusquaMode(p, "choix");
      expect(promettre(p, "j1", "partage")).toBe("Trop tard pour promettre.");
      for (const id of p.joueurs) choisir(p, id, "partage");
      jusquaMode(p, "revelation");
      expect(choisir(p, "j1", "rafle")).toBe("Trop tard, la partie a avancé.");
    },
    "une promesse et un choix se changent tant que c’est ouvert ; le dernier compte": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "parole");
      expect(promettre(p, "j1", "rafle")).toBeNull();
      expect(promettre(p, "j1", "partage")).toBeNull();
      expect(tele(p).promesses).toEqual([{ joueurId: "j1", promesse: "partage" }]);
      expect(tel(p, "j1").maPromesse).toBe("partage");
      jusquaMode(p, "choix");
      expect(choisir(p, "j1", "rafle")).toBeNull();
      expect(choisir(p, "j1", "partage")).toBeNull();
      expect(tel(p, "j1").monChoix).toBe("partage");
      jusquaMode(p, "bilan");
      expect(tele(p).verdicts[0]!.devoiles.find((x) => x.joueurId === "j1")).toMatchObject({ choix: "partage", tenue: true });
    },
    "un message d’une autre manche est refusé": (t) => {
      const p = t.partie(3);
      manche(p);
      p.jusqua(() => mode(p) === "choix", "le choix suivant");
      expect(p.envoyer("j1", { manche: 1, choix: "rafle" })).toBe("Trop tard, la partie a avancé.");
      expect(p.envoyer("j1", { manche: 3, choix: "rafle" })).toBe("Trop tard, la partie a avancé.");
      expect(tel(p, "j1").monChoix).toBeNull();
    },
    "un message mal formé est refusé": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "choix");
      for (const m of [null, "rafle", {}, { manche: 1 }, { manche: 1, choix: "tout" }, { manche: 1, promesse: "jure" }, { manche: "1", choix: "rafle" }, { manche: 1.5, choix: "rafle" }, { manche: 1, choix: "rafle", promesse: "partage" }]) {
        expect(p.envoyer("j1", m), JSON.stringify(m)).toBe("Message invalide.");
        p.avancer(200);
      }
      expect(tel(p, "j1").monChoix).toBeNull();
    },
  },

  bots: {
    "les bots promettent les trois choses, partagent et raflent, et il leur arrive de mentir": (t) => {
      const vus = new Set<string>();
      let mensonges = 0;
      for (const graine of [1, 2, 3, 4, 5]) {
        const p = bots(t, 5, graine);
        for (const { message } of p.messages) vus.add(JSON.stringify({ ...(message as object), manche: 0 }));
        mensonges += p.vue<Fin>("tele").classement.reduce((s, x) => s + x.mensonges, 0);
      }
      expect(vus.size).toBe(5);
      expect(mensonges).toBeGreaterThan(5);
    },
    "un bot parle après 2 à 11 secondes et choisit après 1,5 à 6,5 secondes, jamais toujours pareil": (t) => {
      const delais = { parole: [] as number[], choix: [] as number[] };
      for (const graine of [1, 2, 3]) {
        const p = bots(t, 5, graine);
        const vues = instants(p);
        const vus = new Set<string>();
        for (const { message, joueur, a } of p.messages) {
          const m = "promesse" in (message as object) ? "parole" : "choix";
          const cle = `${m}-${(message as MessagePomme).manche}-${joueur}`;
          if (vus.has(cle)) continue;
          vus.add(cle);
          const debut = vues.find((v) => v.mode === m && v.manche.numero === (message as MessagePomme).manche)!;
          // En cas de fuite, le compte qui bouge fait hésiter.
          if (debut.manche.coup !== "fuite" || m === "parole") delais[m].push(a - debut.a);
        }
      }
      for (const [m, min, max] of [["parole", 2_000, 11_000], ["choix", 1_500, 6_500]] as const) {
        expect(delais[m].length).toBeGreaterThan(60);
        expect(Math.min(...delais[m])).toBeGreaterThanOrEqual(min);
        expect(Math.max(...delais[m])).toBeLessThanOrEqual(max);
        expect(new Set(delais[m].map((d) => Math.round(d / 500))).size).toBeGreaterThan(6);
      }
    },
  },

  absences: {
    "ni promesse ni choix : on compte comme « partage », la part va au coffre suivant, et la télé le dit": (t) => {
      const p = t.partie(4);
      const [v] = manche(p, { j4: [null, null] });
      expect(v).toMatchObject({ issue: "partage", reste: 10 });
      expect(v!.devoiles.find((x) => x.joueurId === "j4")).toMatchObject({ choix: "partage", tenue: null, gain: 0 });
      expect(tel(p, "j4").monChoix).toBeNull();
      expect(tele(p).phrase).toBe(`${p.etat.joueurs.find((x) => x.id === "j4")!.pseudo} n’a pas choisi\u00a0: sa part va au prochain coffre.`);
    },
    "avoir promis sans choisir compte comme « partage », avec sa part": (t) => {
      const p = t.partie(3);
      const [v] = manche(p, { j1: ["partage", null], j2: ["rafle", null] });
      expect(v!.devoiles.find((x) => x.joueurId === "j1")).toMatchObject({ choix: "partage", tenue: true, gain: 14 });
      expect(v!.devoiles.find((x) => x.joueurId === "j2")).toMatchObject({ choix: "partage", tenue: false, gain: 10 });
    },
    "la dernière personne attendue s’en va : la parole et le choix n’attendent plus": (t) => {
      const p = t.partie(4);
      jusquaMode(p, "parole");
      p.avancer(9_000);
      for (const id of ["j1", "j2", "j3"]) promettre(p, id, "partage");
      const avant = tele(p).finA;
      p.deconnecter("j4");
      expect(tele(p).finA).toBe(p.maintenant + 4_000);
      expect(tele(p).finA).toBeLessThan(avant);
      jusquaMode(p, "choix");
      for (const id of ["j1", "j2", "j3"]) choisir(p, id, "partage");
      p.avancer(800);
      expect(mode(p)).toBe("revelation");
    },
    "deux absents se retrouvent dans le même duo : personne ne gagne un coffre sans adversaire": (t) => {
      const p = t.partie(6);
      p.deconnecter("j2");
      p.deconnecter("j5");
      p.jusqua(() => mode(p) === "annonce" && tele(p).manche.format === "duo", "les duos");
      expect(tele(p).groupes.some((g) => g.membres.includes("j2") && g.membres.includes("j5"))).toBe(true);
    },
  },

  reconnexion: {
    "revenu pendant le choix, on retrouve sa promesse et son choix": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "parole");
      promettre(p, "j2", "partage");
      jusquaMode(p, "choix");
      choisir(p, "j2", "rafle");
      p.deconnecter("j2");
      p.avancer(500);
      p.reconnecter("j2");
      expect(tel(p, "j2")).toMatchObject({ mode: "choix", maPromesse: "partage", monChoix: "rafle" });
      expect(choisir(p, "j2", "partage")).toBeNull();
    },
    "revenu à la manche suivante, on rejoue avec ses pièces": (t) => {
      const p = t.partie(4);
      manche(p, { j1: ["partage", "partage"] });
      p.deconnecter("j1");
      suivante(p);
      p.reconnecter("j1");
      expect(tel(p, "j1").moi.pieces).toBe(14);
      p.jusqua(() => mode(p) === "choix", "le choix");
      expect(choisir(p, "j1", "rafle")).toBeNull();
      expect(tel(p, "j1").monChoix).toBe("rafle");
    },
  },

  bornes: {
    "à 3 joueurs : toujours un seul coffre, et trois rangs": (t) => {
      const p = t.partie(3);
      expect(p.finir()).toHaveLength(3);
      expect(new Set(instants(p).map((v) => v.groupes.length))).toEqual(new Set([1]));
      expect(p.vue<Fin>("tele").classement).toHaveLength(3);
    },
    "à 8 joueurs : un coffre de 80 pièces, et on attend le choix du huitième": (t) => {
      const p = t.partie(8);
      expect(tele(p).groupes[0]!.coffre).toBe(80);
      jusquaMode(p, "choix");
      for (const id of p.joueurs.slice(0, 7)) choisir(p, id, "partage");
      p.avancer(1_500);
      expect(mode(p)).toBe("choix");
      expect(tele(p).ontChoisi).toHaveLength(7);
      choisir(p, "j8", "rafle");
      p.avancer(800);
      expect(mode(p)).toBe("revelation");
      jusquaMode(p, "bilan");
      expect(pieces(p, "j8")).toBe(80);
      expect(p.couper()).toHaveLength(8);
    },
  },

  temps: {
    "personne ne touche son téléphone : la partie va au bout sans une pièce, et ne couronne personne": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const { finJeuA } = p;
        p.finir();
        expect(p.temps).toBeGreaterThanOrEqual(300_000);
        expect(p.maintenant).toBeLessThan(finJeuA);
        expect(p.vue<Fin>("tele").issue).toEqual({ gagnant: false, departage: "Personne n’a gagné de pièce\u00a0: rangs tirés au sort." });
      }
    },
    "les heures affichées sont les vraies, et tout le monde a la même": (t) => {
      const p = bots(t, 5, 3);
      const vues = instants(p);
      expect(vues.length).toBeGreaterThan(30);
      vues.forEach((v, i) => {
        const derniere = p.vues.filter((x) => x.cible === "tele" && (x.vue as Tele).coup === v.coup).at(-1)!.vue as Tele;
        expect(derniere.finA - v.a).toBe(derniere.dureeMs);
        if (vues[i + 1]) expect(vues[i + 1]!.a).toBe(derniere.finA);
      });
      for (const { cible, vue, a } of p.vues) if (cible !== "tele" && (vue as Tel).etape === "jeu") expect((vue as Tel).finA).toBeGreaterThanOrEqual(a);
    },
    "tout le monde a promis : encore au moins 4 s pour se parler, et 10 s en tout": (t) => {
      const p = t.partie(3);
      jusquaMode(p, "parole");
      const debut = p.maintenant;
      p.avancer(1_000);
      for (const id of p.joueurs) promettre(p, id, "mystere");
      expect(tele(p).finA).toBe(debut + 10_000);
      jusquaMode(p, "choix");
      expect(p.maintenant).toBe(debut + 10_000);
    },
    "phase raccourcie par le moteur : le Dernier coffre a lieu, et la partie finit d’elle-même": (t) => {
      for (const dureeJeuMs of [60_000, 120_000]) {
        for (const graine of [1, 2, 3]) {
          const p = t.partie(4, { dureeJeuMs, humains: 0, graine });
          const { finJeuA } = p;
          p.finir();
          expect(p.maintenant).toBeLessThan(finJeuA);
          expect(instants(p).at(-1)!.manche.derniere).toBe(true);
        }
      }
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
        expect(tele(p)).toMatchObject({ ontChoisi: ["j2"], verdicts: [], fuite: null });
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
    "fuite : la télé dit combien de mains, toutes les 2 s, jamais qui a choisi": (t) => {
      const p = chercher(t, 5, (v) => v.manche.coup === "fuite");
      jusquaMode(p, "choix");
      const debut = p.maintenant;
      p.avancer(500);
      choisir(p, "j1", "rafle");
      choisir(p, "j2", "partage");
      expect(tele(p)).toMatchObject({ fuite: 0, ontChoisi: [] });
      p.avancer(1_500);
      expect(p.maintenant).toBe(debut + 2_000);
      expect(tele(p)).toMatchObject({ fuite: 1, ontChoisi: [] });
      choisir(p, "j1", "partage");
      expect(tele(p).fuite).toBe(1);
      p.avancer(2_000);
      expect(tele(p)).toMatchObject({ fuite: 0, ontChoisi: [] });
      for (const { cible, vue } of p.vues) if (cible !== "j1" && (vue as Tel).mode === "choix" && (vue as Tel).manche.coup === "fuite") expect((vue as Tel).monChoix ?? null).toBe(cible === "j2" ? (vue as Tel).monChoix : null);
    },
  },

  rendu: {
    "télé : le contenu du coffre, puis chaque promesse à côté de son pseudo": async (t) => {
      const p = t.partie(4);
      expect(await p.ecran("tele")).toMatch(/40\s+pièces dans le coffre/);
      jusquaMode(p, "parole");
      const muette = await p.ecran("tele");
      for (const x of p.etat.joueurs) expect(muette).toContain(x.pseudo);
      expect(muette).not.toMatch(/dit (partager|rafler)|mystère/);
      promettre(p, "j1", "partage");
      promettre(p, "j2", "rafle");
      promettre(p, "j3", "mystere");
      for (const quand of ["parole", "choix"] as const) {
        jusquaMode(p, quand);
        const ecran = await p.ecran("tele");
        expect(ecran).toMatch(aCoteDe(p, "j1", "dit partager"));
        expect(ecran).toMatch(aCoteDe(p, "j2", "dit rafler"));
        expect(ecran).toMatch(aCoteDe(p, "j3", "mystère"));
        expect(ecran.match(/dit (partager|rafler)|mystère/g)).toHaveLength(3);
      }
    },
    "téléphone : ce que rapporte chaque promesse, puis la sienne et les deux gains possibles au moment de choisir": async (t) => {
      const p = t.partie(4);
      expect(await p.ecran("j1")).toMatch(/Un coffre pour toute la table\s+Regarde la télé/);
      jusquaMode(p, "parole");
      const parole = await p.ecran("j1");
      expect(parole).toMatch(/Je partage\s+\+4 si tu tiens parole/);
      expect(parole).toMatch(/Je rafle\s+\+2 si tu tiens parole/);
      expect(parole).toContain("Toute la table le verra.");
      promettre(p, "j1", "partage");
      expect(await p.ecran("j1")).toContain("Toute la table le voit.");
      expect(await p.ecran("j2")).toContain("Toute la table le verra.");
      jusquaMode(p, "choix");
      const choix = await p.ecran("j1");
      expect(choix).toContain("Partage promis. Parole tenue\u00a0: +4.");
      expect(choix).toMatch(/Partager\s+\+10 si tout le monde partage/);
      expect(choix).toMatch(/Rafler\s+\+40 si personne d’autre ne rafle\s+Rien si une autre main rafle/);
      expect(await p.ecran("j2")).not.toContain("promis. Parole");
    },
    "aucun écran ne montre un choix avant sa cloche : partagé ou raflé, tous disent la même chose": async (t) => {
      const jumelle = (choixDeJ2: ChoixPomme) => {
        const p = t.partie(4);
        jusquaMode(p, "choix");
        choisir(p, "j2", choixDeJ2);
        return p;
      };
      const [a, b] = [jumelle("partage"), jumelle("rafle")];
      const memes = async () => {
        for (const cible of ["tele", ...a.joueurs]) expect(await a.ecran(cible), cible).toBe(await b.ecran(cible));
      };
      await memes();
      expect(await a.ecran("j2")).toContain("Choix enregistré");
      expect(await a.ecran("j1")).toContain("Que fais-tu");
      for (const p of [a, b]) {
        for (const id of ["j1", "j3", "j4"]) choisir(p, id, "partage");
        jusquaMode(p, "revelation");
      }
      expect(await a.ecran("tele")).toContain("Les cloches se lèvent");
      await memes();
      // Le téléphone n’en dit pas plus que la télé, même une fois toutes les cloches levées.
      for (const p of [a, b]) p.avancer(tele(p).dureeMs - 200);
      for (const cible of a.joueurs) expect(await a.ecran(cible), cible).toBe(await b.ecran(cible));
      expect(await a.ecran("tele")).not.toBe(await b.ecran("tele"));
    },
    "télé : les cloches se lèvent une par une, dans l’ordre du serveur": async (t) => {
      const p = t.partie(4);
      jusquaMode(p, "choix");
      for (const [id, choix] of [["j1", "rafle"], ["j2", "partage"], ["j3", "rafle"], ["j4", "partage"]] as const) choisir(p, id, choix);
      jusquaMode(p, "revelation");
      const { devoiles } = tele(p).verdicts[0]!;
      const pseudo = (id: string) => p.etat.joueurs.find((x) => x.id === id)!.pseudo;
      p.avancer(1_700);
      expect(await p.ecran("tele")).toContain("Les cloches se lèvent");
      p.avancer(200);
      for (const [i, x] of devoiles.entries()) {
        const ecran = await p.ecran("tele");
        expect(ecran).toContain(`${pseudo(x.joueurId)} ${x.choix}`);
        for (const [k, y] of devoiles.entries()) {
          if (k <= i) expect(ecran, `cloche ${i + 1}`).toMatch(aCoteDe(p, y.joueurId, y.choix));
          else expect(ecran, `cloche ${i + 1}`).not.toMatch(aCoteDe(p, y.joueurId, "(partage|rafle)"));
        }
        if (i < devoiles.length - 1) p.avancer(1_200);
      }
    },
    "bilan : à la télé et au téléphone, le même gain, et la parole tenue ou rompue": async (t) => {
      const p = t.partie(4);
      manche(p, { j1: ["partage", "partage"], j2: ["partage", "rafle"], j3: ["mystere", "partage"] });
      const ecran = await p.ecran("tele");
      expect(ecran).toContain(`${p.etat.joueurs.find((x) => x.id === "j2")!.pseudo} rafle tout`);
      expect(ecran).toMatch(aCoteDe(p, "j1", "a partagé\\s+\\+4"));
      expect(ecran).toMatch(aCoteDe(p, "j2", "a menti\\s+\\+40"));
      expect(ecran).toMatch(aCoteDe(p, "j3", "a partagé\\s+0"));
      expect(await p.ecran("j1")).toMatch(/Coffre vide\s+\+4\s.*Promesse tenue\u00a0: \+4\s.*Tu en es à 4\s+pièces/s);
      expect(await p.ecran("j2")).toMatch(/Tout pour ta pomme\u00a0!\s+\+40\s.*Promesse rompue.*Tu en es à 40\s+pièces/s);
      const j3 = await p.ecran("j3");
      expect(j3).toMatch(/Coffre vide\s+Rien\s/);
      expect(j3).not.toContain("Promesse");
    },
    "qui n’a rien choisi sait où est passée sa part, et la télé le dit aussi": async (t) => {
      const p = t.partie(4);
      manche(p, { j4: [null, null] });
      expect(await p.ecran("j4")).toMatch(/Rien\s+Tu n’as pas choisi\u00a0: ta part va dans le prochain coffre\./);
      expect(await p.ecran("tele")).toMatch(/n’a pas choisi\u00a0: sa part va au prochain\s+coffre/);
      expect(await p.ecran("j1")).toContain("Coffre partagé");
    },
    "écrans de fin : les pièces de chacun à la télé, son rang et ses promesses rompues au téléphone": async (t) => {
      const p = t.partie(4);
      manche(p, { j3: ["partage", "rafle"] });
      p.couper();
      const { classement } = p.vue<Fin>("tele");
      const ecran = await p.ecran("tele");
      for (const x of classement) expect(ecran).toMatch(new RegExp(`${p.etat.joueurs.find((y) => y.id === x.joueurId)!.pseudo}.*?${x.pieces}\\s+pièces`, "s"));
      expect(await p.ecran("j3")).toMatch(/Ton rang\s+1\s+40\s+pièces en chocolat\s+1\s+rafle, 1\s+promesse rompue/);
    },
  },
});

/** Une partie de bots, ou d’un joueur commandé contre des bots, sans passer par la table d’essai. */
const jouer = (n: number, graine: number, coup?: (ctx: { vue: VueTelephonePomme }) => MessagePomme | null): PartieEssai => {
  const p = new PartieEssai(toutPourMaPomme, n, { humains: coup ? 1 : 0, graine });
  if (coup) jouerParfait(p, { parfait: coup } as never, ["j1"], 3000);
  else p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
  return p;
};

describe("tout pour ma pomme : deux parties jumelles, un seul choix diffère", () => {
  /** Même graine, mêmes gestes aux mêmes heures, sauf le choix de j1 à la manche `cible`. */
  const jumelles = (n: number, graine: number, cible: number, choixDeJ1: ChoixPomme) => {
    const p = new PartieEssai(toutPourMaPomme, n, { graine });
    const de = new Alea(graine * 31);
    for (let m = 1; m <= cible; m++) {
      p.jusqua(() => (mode(p) === "parole" || mode(p) === "choix") && tele(p).manche.numero === m, `la manche ${m}`);
      if (mode(p) === "parole") for (const id of p.joueurs) (p.avancer(de.entier(100, 900)), promettre(p, id, de.choisir(["partage", "rafle", "mystere"] as const)));
      jusquaMode(p, "choix");
      if (m === cible && tele(p).manche.coup === "fuite") return null;
      for (const id of p.joueurs) {
        p.avancer(de.entier(100, 700));
        const tire = de.choisir(["partage", "rafle"] as const);
        choisir(p, id, m === cible && id === "j1" ? choixDeJ1 : tire);
      }
      const coup = tele(p).coup;
      p.jusqua(() => mode(p) === "revelation", "la révélation");
      expect(tele(p).coup).toBe(coup + 1);
    }
    return p;
  };
  it("toutes les vues, sauf celles de cette personne, sont identiques jusqu’à la révélation, heures comprises", () => {
    let comparees = 0;
    for (const n of [3, 5, 8]) {
      for (const graine of [1, 2, 3, 4]) {
        for (const cible of [1, 2, 3]) {
          const [a, b] = [jumelles(n, graine, cible, "partage"), jumelles(n, graine, cible, "rafle")];
          if (!a || !b) continue;
          const avant = (p: PartieEssai) => p.vues.filter((v) => v.cible !== "j1" && !((v.vue as Tele).mode === "revelation" && (v.vue as Tele).manche.numero === cible)).map((v) => JSON.stringify([v.cible, v.a, v.vue]));
          expect(avant(a)).toEqual(avant(b));
          // L’heure de la révélation, sa durée et sa phrase non plus ne disent rien d’avance.
          const heure = (p: PartieEssai) => [p.maintenant, tele(p).finA, tele(p).dureeMs, tele(p).phrase];
          expect(heure(a)).toEqual(heure(b));
          // Et la révélation, elle, diffère bien.
          expect(tele(a).verdicts).not.toEqual(tele(b).verdicts);
          comparees++;
        }
      }
    }
    expect(comparees).toBeGreaterThan(25);
  });
  it("la télé ne reçoit pas une vue de plus, et `verdicts` reste vide hors de la révélation et du bilan", () => {
    for (const n of [3, 8]) for (const graine of [1, 2, 3]) for (const { vue } of jouer(n, graine).vues) {
      const v = vue as Tele;
      if (v.etape === "jeu") expect(v.verdicts.length > 0).toBe(v.mode === "revelation" || v.mode === "bilan");
    }
  });
});

describe("tout pour ma pomme : équilibre et durée", () => {
  const TAILLES = [3, 5, 8];
  const PARTIES = 60;
  const fixe = (choix: ChoixPomme, promesse: PromessePomme) => ({ vue: v }: { vue: VueTelephonePomme }): MessagePomme | null =>
    v.etape !== "jeu" ? null : v.mode === "parole" && v.maPromesse === null ? { manche: v.manche.numero, promesse } : v.mode === "choix" && v.monChoix === null ? { manche: v.manche.numero, choix } : null;
  const victoires = (n: number, coup: Parameters<typeof jouer>[2]) => Array.from({ length: PARTIES }, (_, i) => jouer(n, (i + 1) * 7919, coup)).filter((p) => p.classement[0] === "j1").length / PARTIES;

  it("ni « toujours partager » ni « toujours rafler » ne suffit pour gagner", () => {
    for (const n of TAILLES) {
      // La cible est de 35 % sur 200 parties (fiche) ; sur 60 parties, le hasard ajoute jusqu’à 12 points.
      expect(victoires(n, fixe("partage", "partage")), `partager à ${n}`).toBeLessThanOrEqual(0.47);
      expect(victoires(n, fixe("rafle", "rafle")), `rafler à ${n}`).toBeLessThanOrEqual(0.47);
      expect(victoires(n, fixe("rafle", "partage")), `rafler en douce à ${n}`).toBeLessThanOrEqual(0.47);
    }
  }, 120_000);
  it("de 300 à 390 secondes, et les trois issues arrivent souvent", () => {
    for (const n of TAILLES) {
      const issues = { partage: 0, rafle: 0, bagarre: 0 };
      for (let i = 1; i <= PARTIES; i++) {
        const p = jouer(n, i * 104_729);
        expect(p.temps).toBeGreaterThanOrEqual(300_000);
        expect(p.temps).toBeLessThanOrEqual(390_000);
        for (const v of instants(p)) if (v.mode === "bilan" && v.manche.format === "table") issues[v.verdicts[0]!.issue]++;
      }
      const total = issues.partage + issues.rafle + issues.bagarre;
      for (const [issue, x] of Object.entries(issues)) expect(x / total, `${issue} à ${n}`).toBeGreaterThan(0.15);
    }
  }, 120_000);
});

describe("tout pour ma pomme : le caractère des bots", () => {
  const vue = (extra: Partial<Tel> = {}, joueurs: Partial<Tel["joueurs"][number]>[] = [{}, {}, {}, {}]): Tel => {
    const lignes = joueurs.map((x, i) => ({ joueurId: `j${i + 1}`, pieces: 0, rafles: 0, mensonges: 0, ...x }));
    return {
      etape: "jeu", mode: "choix", manche: { numero: 5, titre: "Manche 5", format: "table", coup: null, derniere: false }, coup: 1,
      joueurs: lignes, groupes: [{ membres: lignes.map((x) => x.joueurId), coffre: 80 }], cagnotte: 0, primes: { partage: 4, rafle: 2 },
      promesses: lignes.slice(1).map((x) => ({ joueurId: x.joueurId, promesse: "partage" as const })), fuite: null, verdicts: [], finA: 0, dureeMs: 0,
      moi: lignes[0]!, groupe: 0, maPromesse: null, monChoix: null, gain: 0, siTousPartagent: 20, siSeulARafler: 80, ...extra,
    };
  };
  it("quatre caractères, un quart chacun", () => {
    expect([0, 0.3, 0.6, 0.99, 1].map(caractereDe)).toEqual(["loyal", "rancunier", "bluffeur", "profiteur", "profiteur"]);
  });
  it("le loyal fait ce qu’il dit, le bluffeur le contraire", () => {
    expect(envieDeRafler(vue({ maPromesse: "partage" }), "loyal")).toBeLessThan(0.1);
    expect(envieDeRafler(vue({ maPromesse: "rafle" }), "loyal")).toBeGreaterThan(0.9);
    expect(envieDeRafler(vue({ maPromesse: "partage" }), "bluffeur")).toBeGreaterThan(0.8);
    expect(envieDeRafler(vue({ maPromesse: "rafle" }), "bluffeur")).toBeLessThan(0.15);
  });
  it("le rancunier rend les coups : il rafle quand quelqu’un a raflé plus que lui", () => {
    const calme = envieDeRafler(vue(), "rancunier");
    const fache = envieDeRafler(vue({}, [{}, { rafles: 1 }, {}, {}]), "rancunier");
    expect(calme).toBeLessThan(0.1);
    expect(fache).toBeGreaterThan(3 * calme);
  });
  it("le profiteur se sert quand la voie a l’air libre, et se retient quand la table ment", () => {
    const libre = envieDeRafler(vue(), "profiteur");
    const louche = envieDeRafler(vue({}, [{}, { rafles: 2, mensonges: 2 }, { rafles: 2, mensonges: 2 }, {}]), "profiteur");
    expect(libre).toBeGreaterThan(louche + 0.1);
  });
  it("une promesse vaut ce que vaut la parole : plus on a menti, plus on est suspect", () => {
    const x = (mensonges: number) => soupcon({ joueurId: "j2", pieces: 0, rafles: 1, mensonges }, "partage", 4);
    expect(x(0)).toBeLessThan(x(1));
    expect(x(1)).toBeLessThan(x(3));
  });
});

describe("tout pour ma pomme : ce que dit la télé", () => {
  const instantsDits = Object.keys(PHRASES_POMME) as InstantPomme[];
  it("court, bien écrit, jamais « voler », et `{a}` seulement là où quelqu’un est nommé", () => {
    for (const instant of instantsDits) {
      for (const texte of PHRASES_POMME[instant]) {
        const dit = texte.replaceAll("{a}", "Maximilienne");
        expect(dit.length, dit).toBeLessThanOrEqual(PHRASE_MAX);
        expect(texte, texte).not.toMatch(/['"]|[^\u00a0«][?!:;»]|\bvol(e|er|é|eur|euse)\b|(de|que|d’|qu’) ?\{a\}/i);
        expect(texte.includes("{a}"), texte).toBe(["rafle", "mensonge", "absent"].includes(instant));
      }
      expect(new Set(PHRASES_POMME[instant]).size).toBe(PHRASES_POMME[instant].length);
    }
  });
  it("une bagarre où quelqu’un a partagé ne dit jamais que tout le monde s’est cogné ou que personne n’a rien", () => {
    for (const texte of [...PHRASES_POMME.bagarre, ...PHRASES_POMME.duos]) expect(texte).not.toMatch(/tout le monde|personne|pas une pièce|partout|intact|résisté|reste plein/i);
    const vus = { bagarre: 0, rafleGenerale: 0, duos: 0 };
    for (const n of [3, 5, 8]) for (let graine = 1; graine <= 12; graine++) {
      for (const v of instants(jouer(n, graine)).filter((x) => x.mode === "bilan")) {
        const mains = v.verdicts[0]!.devoiles.filter((x) => x.choix === "rafle").length;
        const attendu = v.verdicts.length > 1 ? "duos" : mains === v.verdicts[0]!.devoiles.length ? "rafleGenerale" : mains > 1 ? "bagarre" : null;
        if (!attendu || v.phrase.includes("prochain coffre") || v.phrase.includes("Pas de choix")) continue;
        vus[attendu]++;
        expect([...PHRASES_POMME[attendu], ...PHRASES_POMME.duos], `${attendu} à ${n}, graine ${graine}`).toContain(v.phrase);
      }
    }
    for (const [cas, x] of Object.entries(vus)) expect(x, cas).toBeGreaterThan(5);
  });
  it("aucune blague deux fois dans une partie, et toujours quelque chose à dire", () => {
    for (const n of [3, 8]) for (const graine of [1, 2, 3, 4, 5]) {
      const dites = instants(jouer(n, graine)).map((v) => v.phrase);
      expect(dites).not.toContain("");
      expect(new Set(dites).size).toBe(dites.length);
    }
  });
  it("un pseudo farceur reste tel quel, et une règle à dire se répète", () => {
    const conter = creerConteur((l) => [...l]);
    expect(conter("rafle", "$& $1")).toContain("$& $1");
    expect(conter("absent", "Zoé")).toBe(conter("absent", "Zoé"));
  });
});
