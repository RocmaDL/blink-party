// Tests du mini-jeu « Ça va sauter ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. La tension (calcul pur), l’heure de l’explosion qui reste secrète, l’entraînement.
// 3. Le dictionnaire, les lettres et les mots courants, puis des parties de bots en nombre.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SAUTER_PANIQUE,
  SAUTER_PREMIER_TOUR_MS,
  SAUTER_SOUFFLE_MS,
  SAUTER_TOUR_MIN_MS,
  type FaitSauter,
  type VueTeleCaVaSauter,
  type VueTelephoneCaVaSauter,
} from "@blink/shared";
import { caVaSauter } from "../src/mini-jeux/ca-va-sauter.js";
import { courantsAvec, enCapitales, existe, LETTRES } from "../src/mini-jeux/ca-va-sauter-dico/index.js";
import { MOTS_COURANTS } from "../src/mini-jeux/ca-va-sauter-dico/courants.js";
import { NOMBRE_DE_MOTS } from "../src/mini-jeux/ca-va-sauter-dico/mots.js";
import { avantNonRetour, CADENCE_MAX, cadence, chauffe, tensionMontante, tensionPanique, tirerHumeur } from "../src/mini-jeux/ca-va-sauter-tension.js";
import type { ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { RACINE } from "./conformite/criteres.js";
import { PartieEssai, verifierMiniJeu } from "./conformite/verifier.js";

type Tele<E extends VueTeleCaVaSauter["etape"]> = Extract<VueTeleCaVaSauter, { etape: E }>;
type Tel<E extends VueTelephoneCaVaSauter["etape"]> = Extract<VueTelephoneCaVaSauter, { etape: E }>;
type Jeu = Tele<"jeu">;

const LECTURE_MS = 400;
/** Sous ce temps, même mèche brûlée depuis longtemps, une bombe ne saute pas. */
const PLANCHER_MS = 1_800;
const tele = (p: PartieEssai): Jeu => p.vue<Jeu>("tele");
const enTour = (p: PartieEssai): boolean => tele(p).etape === "jeu" && tele(p).mode === "tour";
const jusquaTour = (p: PartieEssai): Jeu => (p.jusqua(() => enTour(p), "un tour"), tele(p));
const jusquaMode = (p: PartieEssai, mode: Jeu["mode"]): Jeu => (p.jusqua(() => tele(p).etape === "jeu" && tele(p).mode === mode, `le mode « ${mode} »`), tele(p));
const actif = (p: PartieEssai): string => tele(p).actifId as string;
const joueur = (v: { joueurs: Jeu["joueurs"] }, id: string) => v.joueurs.find((j) => j.joueurId === id)!;
const debout = (v: { joueurs: Jeu["joueurs"] }): string[] => v.joueurs.filter((j) => j.place === null).map((j) => j.joueurId);

/** Vues de la télé pendant le jeu, avec leur heure. */
const vuesJeu = (p: PartieEssai): (Jeu & { a: number })[] =>
  p.vues.filter((v) => v.cible === "tele" && (v.vue as VueTeleCaVaSauter).etape === "jeu").map((v) => ({ ...(v.vue as Jeu), a: v.a }));
/** Chaque fait une fois, dans l’ordre, avec l’heure où la télé l’a montré. */
const faits = (p: PartieEssai): (FaitSauter & { a: number })[] => {
  const vus = new Map<number, FaitSauter & { a: number }>();
  for (const v of vuesJeu(p)) if (v.fait && !vus.has(v.fait.n)) vus.set(v.fait.n, { ...v.fait, a: v.a });
  return [...vus.values()];
};
const explosions = (p: PartieEssai) => faits(p).filter((f) => f.type === "boum");
/** Chaque passage de la bombe : chez qui, avec quelles lettres, de quand à quand, et s’il a fini en explosion. */
function passages(p: PartieEssai): { tour: number; id: string; lettres: string; debutA: number; finA: number; saute: boolean; tensions: { t: number; a: number }[] }[] {
  const liste: ReturnType<typeof passages> = [];
  for (const v of vuesJeu(p)) {
    const dernier = liste.at(-1);
    if (v.mode === "tour" && dernier?.tour !== v.tour) liste.push({ tour: v.tour, id: v.actifId!, lettres: v.lettres, debutA: v.a, finA: v.a, saute: false, tensions: [{ t: v.tension, a: v.a }] });
    else if (dernier && v.tour === dernier.tour) {
      if (v.mode === "tour") dernier.tensions.push({ t: v.tension, a: v.a });
      else if (v.mode === "boum" && !dernier.saute) [dernier.finA, dernier.saute] = [v.a, true];
    }
  }
  return liste;
}

/** Chaque bombe, de son premier passage à son explosion : les vues de la télé tant que quelqu’un cherche. */
function bombes(p: PartieEssai): { vues: (Jeu & { a: number })[]; boumA: number }[] {
  const liste: ReturnType<typeof bombes> = [];
  let vues: (Jeu & { a: number })[] = [];
  let sautee = false;
  for (const v of vuesJeu(p)) {
    if (v.mode === "tour") vues.push(v), (sautee = false);
    else if (v.mode === "boum" && !sautee) liste.push({ vues, boumA: v.a }), (vues = []), (sautee = true);
  }
  return liste;
}

const debutDuTour = (p: PartieEssai): number => {
  const { tour } = tele(p);
  let a = p.maintenant;
  for (let i = p.vues.length - 1; i >= 0; i--) {
    const v = p.vues[i]!;
    if (v.cible !== "tele") continue;
    if ((v.vue as Jeu).tour !== tour || (v.vue as Jeu).mode !== "tour") break;
    a = v.a;
  }
  return a;
};
/** Envoie un mot dans le tour en cours, après le temps qu’il faut au moins pour lire les lettres. */
function envoyerMot(p: PartieEssai, mot = p.reponse<string>(), id = actif(p)): string | null {
  if (enTour(p) && p.maintenant - debutDuTour(p) < LECTURE_MS) p.avancer(LECTURE_MS);
  return p.envoyer(id, { tour: tele(p).tour, mot });
}
/** Joue le mot attendu à chaque tour, pour les joueurs choisis, jusqu’à ce que la condition soit vraie. */
function jouer(p: PartieEssai, jusqua: () => boolean, qui: (id: string) => boolean = () => true, delaiMs = LECTURE_MS): void {
  p.jusqua(() => {
    if (jusqua() || p.etat.sousPhase !== "jeu") return true;
    if (enTour(p) && qui(actif(p)) && p.maintenant - debutDuTour(p) >= delaiMs) envoyerMot(p);
    return jusqua();
  }, "la suite des mots");
}
const parfaits = (p: PartieEssai, delaiMs = 1_000): void => jouer(p, () => p.etat.sousPhase !== "jeu", undefined, delaiMs);
/** Toutes les clés et tous les nombres d’une vue. */
function contenu(v: unknown, cles = new Set<string>(), nombres: number[] = []): { cles: Set<string>; nombres: number[] } {
  if (typeof v === "number") nombres.push(v);
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      if (!Array.isArray(v)) cles.add(k);
      contenu(x, cles, nombres);
    }
  return { cles, nombres };
}
const moyenne = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;

verifierMiniJeu<VueTelephoneCaVaSauter, string>(caVaSauter, {
  // Sauté, il lui reste un geste : souffler, une fois toutes les 3 s (le banc le regarde tous les dixièmes de seconde).
  parfait: ({ vue, reponse, maintenant }) =>
    vue.etape !== "jeu" ? null : vue.aMoi ? { tour: vue.tour, mot: reponse } : vue.place !== null && maintenant % SAUTER_SOUFFLE_MS < 100 ? { souffle: true } : null,
  choixPublics: "Chacun tape devant tout le monde : la télé et les téléphones montrent la frappe en direct, comme à voix haute.",
  delaisCourts: "La bombe qui saute sans prévenir EST le jeu : une fois la panique lancée, il reste de 5 à 13 secondes et personne ne sait combien. La peur vient de là.",

  regle: {
    "mot accepté : la bombe passe au suivant du cercle, avec d’autres lettres": (t) => {
      const p = t.partie(4);
      const cercle = jusquaTour(p).joueurs.map((j) => j.joueurId);
      for (let i = 0; i < 9; i++) {
        const avant = tele(p);
        const mot = p.reponse<string>();
        expect(mot).toContain(avant.lettres);
        expect(envoyerMot(p)).toBeNull();
        const apres = tele(p);
        expect(apres.actifId).toBe(cercle[(cercle.indexOf(avant.actifId!) + 1) % 4]);
        expect(apres.lettres).not.toBe(avant.lettres);
        expect(apres).toMatchObject({ mode: "tour", tour: avant.tour + 1, frappe: "", fait: { type: "valide", joueurId: avant.actifId, mot } });
        expect(joueur(apres, avant.actifId!).mots).toBe(joueur(avant, avant.actifId!).mots + 1);
      }
      expect(tele(p).joueurs.map((j) => j.joueurId)).toEqual(cercle);
    },
    "mot refusé : lettres absentes, inconnu, déjà dit, et on dit pourquoi ; on retente autant qu’on veut": (t) => {
      const p = t.partie(3);
      jusquaTour(p);
      const id = actif(p);
      const { lettres, tour } = tele(p);
      const essayer = (mot: string, raison: string): void => {
        expect(envoyerMot(p, mot)).toBeNull();
        expect(tele(p)).toMatchObject({ tour, actifId: id, lettres, frappe: mot, fait: { type: "refus", joueurId: id, mot, raison, lettres } });
        expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, fait: { type: "refus", raison, lettres } });
      };
      essayer(["ZOO", "CHAT", "LUNDI"].find((m) => !m.includes(lettres))!, "lettres");
      for (let i = 0; i < 4; i++) essayer(`${lettres}XQZ${"K".repeat(i)}`, "inconnu");
      const dits = [p.reponse<string>()];
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p).tour).toBe(tour + 1);
      // Plus loin dans la partie, les lettres du moment sont dans un mot déjà dit.
      while (enTour(p) && !dits.some((m) => m.includes(tele(p).lettres))) {
        dits.push(p.reponse<string>());
        envoyerMot(p);
        p.avancer(100);
      }
      expect(envoyerMot(p, dits.find((m) => m.includes(tele(p).lettres)))).toBeNull();
      expect(tele(p)).toMatchObject({ fait: { type: "refus", raison: "deja_dit" } });
    },
    "une seule vie : une explosion élimine, le premier sauté est dernier, le dernier debout gagne": (t) => {
      const p = t.partie(4);
      expect(jusquaTour(p).joueurs.every((j) => j.place === null)).toBe(true);
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id === "j3", 1_000);
      const sautes = explosions(p).map((f) => f.joueurId);
      expect(sautes).toHaveLength(3);
      expect(new Set(sautes).size).toBe(3);
      expect(p.classement).toEqual(["j3", ...[...sautes].reverse()]);
      for (const f of explosions(p)) {
        expect(f).toMatchObject({ elimine: true });
        const vue = vuesJeu(p).find((v) => v.fait?.n === f.n)!;
        // La place se joue à l’instant où l’on saute : le premier est dernier.
        expect(joueur(vue, f.joueurId).place).toBe(4 - sautes.indexOf(f.joueurId));
        expect(vuesJeu(p).filter((v) => v.a > f.a && v.mode === "tour").every((v) => v.actifId !== f.joueurId)).toBe(true);
      }
    },
    "après l’explosion, un mot qui marchait est montré, et les lettres changent": (t) => {
      const p = t.partie(5);
      for (let i = 0; i < 3; i++) {
        const { fait, lettres } = jusquaMode(p, "boum");
        const exemple = fait?.type === "boum" ? fait.exemple : "";
        expect(exemple).toContain(lettres);
        expect(existe(exemple)).toBe(true);
        expect(jusquaTour(p).lettres).not.toBe(lettres);
      }
    },
    "au premier tour de table, la bombe est froide : des lettres faciles, 15 s, et elle passe sans éliminer personne": (t) => {
      const faciles = new Set(LETTRES.slice(0, Math.ceil(LETTRES.length * 0.2) + 1).map(([l]) => l));
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const recus = new Set<string>();
        for (let i = 0; i < n; i++) {
          const { lettres, actifId, tour } = jusquaTour(p);
          expect(faciles.has(lettres), lettres).toBe(true);
          recus.add(actifId!);
          p.avancer(debutDuTour(p) + SAUTER_PREMIER_TOUR_MS - 200 - p.maintenant);
          expect(tele(p)).toMatchObject({ mode: "tour", tour, actifId });
          p.avancer(300);
          const { fait } = tele(p);
          expect(fait).toMatchObject({ type: "passe", joueurId: actifId, pourquoi: "temps" });
          expect(fait?.type === "passe" && fait.exemple.includes(lettres)).toBe(true);
          expect(tele(p)).toMatchObject({ mode: "tour", tour: tour + 1 });
        }
        // Froide, elle ne joue pas la grande scène de la panique pour rien.
        expect(Math.max(...vuesJeu(p).filter((v) => v.tour <= n + 1).map((v) => v.tension))).toBeLessThan(SAUTER_PANIQUE);
        expect(recus.size).toBe(n);
        expect(debout(tele(p))).toHaveLength(n);
        expect(jusquaMode(p, "boum").fait).toMatchObject({ elimine: true });
      }
    },
    "la tension ne redescend jamais, et chaque bombe finit en panique, tout près de 1": (t) => {
      const [paliers, finales]: [number[], number[]] = [[], []];
      for (const n of [3, 4, 6, 8]) for (let graine = 1; graine <= 8; graine++) {
        const p = t.partie(n, { humains: 0, graine });
        p.finir();
        for (const { vues } of bombes(p)) {
          vues.forEach((v, i) => expect(v.tension, `n=${n} graine=${graine}`).toBeGreaterThanOrEqual(vues[i - 1]?.tension ?? 0));
          paliers.push(new Set(vues.map((v) => v.tension)).size);
          finales.push(vues.at(-1)!.tension);
        }
      }
      expect(Math.min(...finales)).toBeGreaterThanOrEqual(0.95);
      expect(moyenne(paliers)).toBeGreaterThan(20);
    },
    "un mot trouvé en pleine panique refile la bombe sans la calmer : elle reste perdue": (t) => {
      const p = t.partie(4);
      jouer(p, () => faits(p).length >= 4);
      p.jusqua(() => tele(p).tension >= SAUTER_PANIQUE, "la panique");
      const [avant, a] = [tele(p), p.maintenant];
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p)).toMatchObject({ mode: "tour", fait: { type: "valide", inExtremis: true } });
      expect(tele(p).tension).toBeGreaterThanOrEqual(avant.tension);
      expect(tele(p).actifId).not.toBe(avant.actifId);
      jusquaMode(p, "boum");
      expect(p.maintenant - a).toBeLessThan(13_500);
    },
    "qui sèche chauffe la bombe plus vite que qui répond": (t) => {
      const restes = [2_000, 9_000].map((delai) => {
        const p = t.partie(4, { graine: 3 });
        jouer(p, () => faits(p).length === 4);
        const depart = p.maintenant;
        p.avancer(delai);
        envoyerMot(p);
        jusquaMode(p, "boum");
        return p.maintenant - depart - delai;
      });
      expect(restes[1]).toBeLessThan(restes[0]! - 2_000);
    },
    "ensuite, une bombe laisse 5 s, puis de moins en moins quand la mèche est brûlée, sans descendre sous 1,8 s": (t) => {
      let courts = 0;
      for (const n of [3, 5, 8]) for (let graine = 1; graine <= 5; graine++) {
        const p = t.partie(n, { humains: 0, graine });
        p.finir();
        for (const x of passages(p).filter((y) => y.saute)) {
          expect(x.finA - x.debutA).toBeGreaterThanOrEqual(PLANCHER_MS - 5);
          if (x.finA - x.debutA < SAUTER_TOUR_MIN_MS) courts++;
        }
      }
      expect(courts).toBeGreaterThan(0);
    },
    "une table qui répond en moins d’une seconde finit quand même par sauter": (t) => {
      const p = t.partie(3);
      jouer(p, () => explosions(p).length === 2);
      expect(explosions(p)).toHaveLength(2);
      expect(p.temps).toBeLessThan(180_000);
    },
    "la mèche raccourcit au fil des éliminations, et les lettres se corsent": (t) => {
      const rang = new Map(LETTRES.map(([l], i) => [l, i]));
      const premieres: number[] = [];
      const dernieres: number[] = [];
      const debut: number[] = [];
      const fin: number[] = [];
      for (let graine = 1; graine <= 12; graine++) {
        const p = t.partie(6, { graine });
        parfaits(p, 3_000);
        // De la première fois que la bombe est chez quelqu’un à l’explosion, sans les annonces.
        const bombes: number[] = [];
        let debutA = 0;
        for (const x of passages(p)) {
          debutA ||= x.debutA;
          if (x.saute) bombes.push(x.finA - debutA), (debutA = 0);
        }
        premieres.push(bombes[0]!);
        dernieres.push(bombes.at(-1)!);
        const rangs = passages(p).map((x) => rang.get(x.lettres)!);
        debut.push(...rangs.slice(0, 6));
        fin.push(...rangs.slice(-6));
      }
      expect(moyenne(dernieres)).toBeLessThan(moyenne(premieres) * 0.8);
      expect(Math.max(...debut)).toBeLessThan(LETTRES.length * 0.25);
      expect(moyenne(fin)).toBeGreaterThan(moyenne(debut) * 4);
    },
    "les mots qui s’enchaînent font un combo ; un mot lent, une explosion, et il retombe": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      const vus = Array.from({ length: 4 }, () => (envoyerMot(p), tele(p).combo));
      expect(vus).toEqual([0, 2, 3, 4]);
      p.avancer(5_200);
      expect(enTour(p)).toBe(true);
      envoyerMot(p);
      expect(tele(p).combo).toBe(0);
      envoyerMot(p);
      expect(tele(p).combo).toBe(2);
      expect(jusquaMode(p, "boum").combo).toBe(0);
    },
    "plus la table va vite, plus la bombe chauffe et plus tôt elle saute": (t) => {
      const durees = { vite: [] as number[], lent: [] as number[] };
      const mesures = { vite: [] as number[], lent: [] as number[] };
      for (let graine = 1; graine <= 12; graine++) for (const [cle, delai] of [["vite", 900], ["lent", 4_800]] as const) {
        const p = t.partie(4, { graine });
        const debutA = p.maintenant;
        jouer(p, () => tele(p).mode === "boum", undefined, delai);
        durees[cle].push(p.maintenant - debutA);
        // À la même distance du début : seule la cadence change.
        mesures[cle].push(...vuesJeu(p).filter((v) => v.mode === "tour" && v.a - debutA > 13_000 && v.a - debutA < 25_000).map((v) => v.tension));
      }
      expect(moyenne(durees.vite)).toBeLessThan(moyenne(durees.lent) * 0.85);
      expect(moyenne(mesures.vite)).toBeGreaterThan(moyenne(mesures.lent) + 0.1);
    },
    "à deux survivants, le duel s’annonce avant de repartir": (t) => {
      const p = t.partie(4);
      jouer(p, () => explosions(p).length === 2, () => false);
      const boum = tele(p);
      expect(boum).toMatchObject({ mode: "boum", duel: true });
      const annonce = jusquaMode(p, "depart");
      expect(annonce).toMatchObject({ duel: true, lettres: "" });
      expect(debout(annonce)).toHaveLength(2);
      expect(debout(jusquaTour(p))).toContain(actif(p));
      const departs = vuesJeu(p).filter((v) => v.mode === "depart");
      expect(new Set(departs.map((v) => v.tour)).size).toBe(2);
    },
    "in extremis : un mot trouvé en pleine panique compte dans le sang-froid": (t) => {
      let sauvetages = 0;
      for (const n of [3, 8]) {
        const p = t.partie(n, { humains: 0, graine: 5 });
        p.finir();
        const compte = new Map<string, number>();
        let avant: Jeu | null = null;
        for (const v of vuesJeu(p)) {
          if (v.fait?.type === "valide" && v.fait.n !== avant?.fait?.n) {
            expect(v.fait.inExtremis).toBe(avant!.tension >= SAUTER_PANIQUE);
            if (v.fait.inExtremis) compte.set(v.fait.joueurId, (compte.get(v.fait.joueurId) ?? 0) + 1);
          }
          avant = v;
        }
        for (const l of p.vue<Tele<"resultats">>("tele").classement) {
          expect(l.sangFroid).toBe(compte.get(l.joueurId) ?? 0);
          sauvetages += l.sangFroid;
        }
      }
      expect(sauvetages).toBeGreaterThan(0);
    },
    "un éliminé souffle, une fois toutes les 3 s : la télé le montre, et la bombe saute à la même heure": (t) => {
      const [calme, vent] = [t.partie(4), t.partie(4)];
      jusquaMode(calme, "boum");
      jusquaMode(vent, "boum");
      const saute = actif(vent);
      const encore = debout(tele(vent))[0]!;
      expect(vent.envoyer(encore, { souffle: true })).toContain("garde ton souffle");
      jusquaTour(vent);
      let souffles = 0;
      vent.jusqua(() => {
        if (tele(vent).mode !== "tour") return true;
        expect(vent.envoyer(saute, { souffle: true })).toBeNull();
        souffles++;
        expect(vent.envoyer(saute, { souffle: true })).toBe("Reprends ton souffle.");
        vent.avancer(200);
        expect(tele(vent).souffle).toEqual({ n: souffles, joueurId: saute });
        expect(vent.vue<Tel<"jeu">>(saute).souffles).toBe(souffles);
        return false;
      }, "l’explosion suivante", () => SAUTER_SOUFFLE_MS);
      expect(souffles).toBeGreaterThan(1);
      calme.jusqua(() => explosions(calme).length === 2, "la deuxième explosion");
      expect(explosions(vent).map((f) => f.a).slice(0, 2)).toEqual(explosions(calme).map((f) => f.a).slice(0, 2));
    },
  },

  score: {
    "le classement est l’ordre des explosions à l’envers, à la télé comme sur les téléphones": (t) => {
      for (const n of [3, 5, 8]) {
        const p = t.partie(n, { humains: 0, graine: 3 });
        p.finir();
        const sautes = explosions(p).map((f) => f.joueurId);
        expect(sautes).toHaveLength(n - 1);
        expect(p.classement.slice(1)).toEqual([...sautes].reverse());
        const { classement, issue } = p.vue<Tele<"resultats">>("tele");
        expect(classement.map((l) => l.joueurId)).toEqual(p.classement);
        expect(issue).toEqual({ gagnant: true, departage: null });
        for (const [i, l] of classement.entries()) {
          expect(p.vue(l.joueurId)).toMatchObject({ etape: "resultats", rang: i + 1, mots: l.mots, plusLong: l.plusLong, sangFroid: l.sangFroid });
          expect(l.mots).toBe(faits(p).filter((f) => f.type === "valide" && f.joueurId === l.joueurId).length);
        }
      }
    },
    "celui qui joue seul finit premier, les muets n’ont pas un mot": (t) => {
      const p = t.partie(3);
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id === "j2", 1_000);
      expect(p.classement[0]).toBe("j2");
      expect(p.vue<Tele<"resultats">>("tele").classement.slice(1).map((l) => [l.mots, l.plusLong])).toEqual([[0, ""], [0, ""]]);
    },
  },

  departage: {
    "partie arrêtée par le moteur : ceux qui restent sont à égalité, le plus de mots puis le mot le plus long décident": (t) => {
      let longs = 0;
      for (let graine = 1; graine <= 12; graine++) {
        const p = t.partie(5, { graine });
        // Un joueur saute, puis chacun trouve plus ou moins de mots, et le moteur coupe.
        jouer(p, () => explosions(p).length === 1, () => false);
        const premier = explosions(p)[0]!.joueurId;
        for (let i = 0; i < 5 + (graine % 4); i++) if (jusquaTour(p)) envoyerMot(p);
        p.hote.forcerFin();
        const { classement, issue } = p.vue<Tele<"resultats">>("tele");
        expect(classement.at(-1)!.joueurId).toBe(premier);
        for (const [i, b] of classement.slice(0, 4).entries()) {
          const a = classement[i - 1];
          if (!a) continue;
          expect(a.mots > b.mots || (a.mots === b.mots && a.plusLong.length >= b.plusLong.length), JSON.stringify([a, b])).toBe(true);
          if (a.mots === b.mots && a.plusLong.length > b.plusLong.length) longs++;
        }
        expect(issue.departage).toContain("le plus de mots");
      }
      expect(longs).toBeGreaterThan(0);
    },
  },

  messages: {
    "un mot envoyé par un autre joueur est refusé, sa frappe est ignorée": (t) => {
      const p = t.partie(3);
      const avant = jusquaTour(p);
      const autre = p.joueurs.find((id) => id !== avant.actifId)!;
      expect(p.envoyer(autre, { tour: avant.tour, mot: p.reponse() })).toBe("La bombe n’est pas chez toi.");
      expect(p.envoyer(autre, { tour: avant.tour, frappe: "COUCOU" })).toBeNull();
      expect(tele(p)).toEqual(avant);
    },
    "un message en retard d’un tour ne change rien et ne dérange personne": (t) => {
      const p = t.partie(3);
      const { tour, actifId } = jusquaTour(p);
      envoyerMot(p);
      const apres = tele(p);
      expect(p.envoyer(actifId!, { tour, mot: "CHAT" })).toBeNull();
      expect(p.envoyer(actifId!, { tour, frappe: "CHA" })).toBeNull();
      expect(tele(p)).toEqual(apres);
      // Même s’il a de nouveau la bombe : l’ancien numéro de tour ne vaut plus.
      jouer(p, () => enTour(p) && actif(p) === actifId);
      p.avancer(600);
      const encore = tele(p);
      expect(p.envoyer(actifId!, { tour, mot: p.reponse() })).toBeNull();
      expect(tele(p)).toEqual(encore);
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p).tour).toBe(encore.tour + 1);
    },
    "un mot envoyé moins de 0,4 s après l’arrivée de la bombe est refusé : c’est un programme": (t) => {
      const p = t.partie(3);
      const { tour } = jusquaTour(p);
      expect(p.envoyer(actif(p), { tour, mot: p.reponse() })).toBe("Pas si vite.");
      p.avancer(LECTURE_MS);
      expect(p.envoyer(actif(p), { tour, mot: p.reponse() })).toBeNull();
      expect(tele(p).tour).toBe(tour + 1);
    },
    "un mot arrivé à l’instant où la bombe saute est perdu, sans message d’erreur": (t) => {
      const p = t.partie(3);
      jusquaTour(p);
      const mot = p.reponse<string>();
      const boum = jusquaMode(p, "boum");
      expect(envoyerMot(p, mot, boum.actifId!)).toBeNull();
      expect(tele(p)).toEqual(boum);
      expect(envoyerMot(p, mot, p.joueurs.find((id) => id !== boum.actifId))).toBe("La bombe n’est pas chez toi.");
    },
    "tout ce qui n’est ni un mot en A-Z de 25 lettres au plus ni un souffle est refusé": (t) => {
      const p = t.partie(3);
      const { tour, actifId, lettres } = jusquaTour(p);
      const refuses = [null, "CHAT", {}, { tour }, { tour, mot: "" }, { tour, mot: 5 }, { mot: "CHAT" }, { tour, mot: "A".repeat(26) }, { tour, frappe: "A".repeat(26) }, { tour, mot: "chat" }, { tour, mot: "ÉTÉ" }, { tour, mot: "CHAT NOIR" }, { tour, frappe: "<b>" }, { tour: 0, mot: "CHAT" }, { tour, mot: "CHAT", triche: 1 }, { souffle: false }, { souffle: true, tour }];
      for (const message of refuses) {
        expect(p.envoyer(actifId!, message), JSON.stringify(message)).toEqual(expect.any(String));
        expect(tele(p)).toMatchObject({ tour, actifId, lettres, frappe: "", fait: null, souffle: null });
        p.avancer(200);
      }
    },
    "la frappe s’affiche en direct à la télé et chez ceux qui attendent, et s’efface au tour suivant": (t) => {
      const p = t.partie(3);
      const { tour, actifId } = jusquaTour(p);
      const autre = p.joueurs.find((id) => id !== actifId)!;
      for (const frappe of ["B", "BA", "BAT", "BA", ""]) {
        p.avancer(170);
        expect(p.envoyer(actifId!, { tour, frappe })).toBeNull();
        p.avancer(150);
        expect(tele(p).frappe).toBe(frappe);
        expect(p.vue<Tel<"jeu">>(autre).frappe).toBe(frappe);
        expect(p.vue<Tel<"jeu">>(actifId!).frappe, "son téléphone tient sa propre frappe").toBe("");
      }
      p.envoyer(actifId!, { tour, frappe: "BATE" });
      envoyerMot(p);
      expect(tele(p).frappe).toBe("");
    },
  },

  bots: {
    "un bot tape lettre par lettre, puis envoie le mot qu’il vient de taper": (t) => {
      const p = t.partie(4, { humains: 0, graine: 2 });
      p.finir();
      const parTour = new Map<string, { a: number; frappe?: string; mot?: string }[]>();
      for (const { joueur: id, message, a } of p.messages) {
        const m = message as { tour?: number; frappe?: string; mot?: string };
        if (m.tour === undefined) continue;
        const cle = `${id}/${m.tour}`;
        parTour.set(cle, [...(parTour.get(cle) ?? []), { ...m, a }]);
      }
      let mots = 0;
      for (const suite of parTour.values()) {
        for (const [i, m] of suite.entries()) {
          const avant = suite[i - 1];
          if (m.mot !== undefined) expect([avant?.frappe, ++mots > 0]).toEqual([m.mot, true]);
          else if (m.frappe!.length > 1) expect(m.frappe!.slice(0, -1)).toBe(avant?.frappe);
          if (avant) expect(m.a - avant.a).toBeGreaterThanOrEqual(80);
        }
      }
      expect(mots).toBeGreaterThan(12);
    },
    "un bot a peur : plus de mots refusés en pleine panique qu’au calme": (t) => {
      const compte = { calme: { mots: 0, refus: 0 }, peur: { mots: 0, refus: 0 } };
      for (let graine = 1; graine <= 40; graine++) {
        const p = t.partie(3 + (graine % 6), { humains: 0, graine });
        p.finir();
        let avant: Jeu | null = null;
        for (const v of vuesJeu(p)) {
          if (avant && v.fait && v.fait.n !== avant.fait?.n && (v.fait.type === "valide" || v.fait.type === "refus")) {
            const c = avant.tension < 0.35 ? compte.calme : avant.tension >= 0.75 ? compte.peur : null;
            if (c) c.mots++;
            if (c && v.fait.type === "refus") c.refus++;
          }
          avant = v;
        }
      }
      expect(Math.min(compte.calme.mots, compte.peur.mots)).toBeGreaterThan(80);
      expect(compte.peur.refus / compte.peur.mots).toBeGreaterThan(1.4 * (compte.calme.refus / compte.calme.mots));
    },
    "un bot éliminé souffle de temps en temps, sans jamais se faire refuser": (t) => {
      const p = t.partie(6, { humains: 0, graine: 4 });
      p.finir();
      expect(p.messages.filter((m) => (m.message as { souffle?: true }).souffle).length).toBeGreaterThan(3);
      expect(p.messages.filter((m) => m.refus !== null)).toEqual([]);
    },
    "à huit bots, la partie est disputée : des mots, des erreurs, sept explosions, et pas toujours le même gagnant": (t) => {
      const gagnants = new Set<string>();
      const compte = { valide: 0, refus: 0, boum: 0, passe: 0 };
      for (let graine = 1; graine <= 8; graine++) {
        const p = t.partie(8, { humains: 0, graine });
        p.finir();
        for (const f of faits(p)) compte[f.type]++;
        gagnants.add(p.classement[0]!);
      }
      expect(gagnants.size).toBeGreaterThanOrEqual(4);
      expect(compte.valide).toBeGreaterThan(8 * 18);
      expect(compte.refus).toBeGreaterThan(8);
      expect(compte.boum).toBe(8 * 7);
      // Un bot sèche parfois au premier tour de table, comme tout le monde ; pas toute la table.
      expect(compte.passe).toBeLessThan(8 * 3);
    },
  },

  absences: {
    "parti avec la bombe : elle passe après 2 s sans exploser ; toujours absent au troisième passage, il est éliminé": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      const parti = actif(p);
      p.deconnecter(parti);
      p.avancer(1_900);
      expect(actif(p)).toBe(parti);
      p.avancer(200);
      expect(actif(p)).not.toBe(parti);
      expect(tele(p).fait).toMatchObject({ type: "passe", joueurId: parti, pourquoi: "absent" });
      expect(joueur(tele(p), parti).place).toBeNull();
      jouer(p, () => joueur(tele(p), parti).place !== null, (id) => id !== parti);
      expect(joueur(tele(p), parti).place).toBe(4);
      expect(explosions(p)).toEqual([]);
      // Les autres continuent sans lui, jusqu’au bout.
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id !== parti, 1_000);
      expect(p.classement.at(-1)).toBe(parti);
    },
    "un absent éliminé à trois : la télé annonce le duel, et la nouvelle bombe repart de zéro": (t) => {
      const p = t.partie(3);
      jusquaTour(p);
      p.deconnecter("j3");
      jouer(p, () => debout(tele(p)).length === 2, (id) => id !== "j3", 1_000);
      expect(explosions(p)).toEqual([]);
      expect(tele(p)).toMatchObject({ mode: "depart", tension: 0 });
    },
    "deux joueurs partis sur cinq : ils finissent derniers, et la partie va au bout sans les attendre": (t) => {
      const p = t.partie(5);
      jusquaTour(p);
      for (const id of ["j2", "j4"]) p.deconnecter(id);
      jouer(p, () => debout(tele(p)).length === 3, (id) => id !== "j2" && id !== "j4", 1_000);
      expect(explosions(p)).toEqual([]);
      expect(p.temps).toBeLessThan(45_000);
      parfaits(p);
      expect(p.classement.slice(3).sort()).toEqual(["j2", "j4"]);
    },
    "tous partis : le jeu s’arrête tout de suite": (t) => {
      const p = t.partie(3);
      jusquaTour(p);
      for (const id of p.joueurs) p.deconnecter(id);
      expect(p.etat.sousPhase).not.toBe("jeu");
    },
  },

  reconnexion: {
    "revenu avant les 2 s : la bombe est toujours chez lui, il peut répondre": (t) => {
      const p = t.partie(3);
      const { tour } = jusquaTour(p);
      const id = actif(p);
      p.deconnecter(id);
      p.avancer(1_000);
      p.reconnecter(id);
      p.avancer(4_500);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, tour, place: null });
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p)).toMatchObject({ tour: tour + 1, fait: { type: "valide", joueurId: id } });
    },
    "une coupure pendant le premier tour ne réchauffe pas la bombe : elle passe, elle ne saute pas": (t) => {
      for (let n = 3; n <= 10; n++) {
        const p = t.partie(n);
        const { tour } = jusquaTour(p);
        const id = actif(p);
        p.avancer(1_000);
        p.deconnecter(id);
        p.avancer(500);
        p.reconnecter(id);
        p.avancer(SAUTER_PREMIER_TOUR_MS + 300);
        expect(vuesJeu(p).filter((v) => v.fait?.type === "boum")).toEqual([]);
        expect(tele(p).tour).toBe(tour + 1);
        expect(joueur(tele(p), id).place).toBeNull();
      }
    },
    "revenu avant le troisième passage, il reste en jeu ; revenu éliminé, il retrouve sa place et peut souffler": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      const id = actif(p);
      p.deconnecter(id);
      p.avancer(2_100);
      p.reconnecter(id);
      jouer(p, () => enTour(p) && actif(p) === id);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, place: null });
      p.deconnecter(id);
      jouer(p, () => joueur(tele(p), id).place !== null, (j) => j !== id);
      p.reconnecter(id);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ etape: "jeu", place: 4, avantMoi: null, aMoi: false });
      expect(p.envoyer(id, { souffle: true })).toBeNull();
    },
  },

  bornes: {
    "à trois joueurs, chacun reçoit la bombe à son tour, et sait combien de passages l’en séparent": (t) => verifierTable(t.partie(3), 3),
    "à dix joueurs, chacun reçoit la bombe à son tour, et sait combien de passages l’en séparent": (t) => verifierTable(t.partie(10), 10),
  },

  temps: {
    "de 2 à 3 minutes à quatre joueurs, 6 minutes au plus à huit, 6 et demie à dix, sans jamais atteindre le garde-fou": (t) => {
      const mediane = (n: number): number => {
        const durees: number[] = [];
        for (let graine = 1; graine <= 15; graine++) {
          const p = t.partie(n, { humains: 0, graine });
          p.finir();
          durees.push(p.temps);
          expect(p.temps, `${n} joueurs`).toBeLessThanOrEqual(n <= 8 ? 360_000 : 390_000);
        }
        return durees.sort((a, b) => a - b)[7]!;
      };
      const [quatre, huit, dix] = [mediane(4), mediane(8), mediane(10)];
      expect(quatre).toBeGreaterThanOrEqual(115_000);
      expect(quatre).toBeLessThanOrEqual(190_000);
      expect(huit).toBeGreaterThan(quatre);
      expect(dix).toBeGreaterThan(huit);
    },
    "de trois à dix joueurs, muets ou très rapides : la partie finit seule, loin du garde-fou": (t) => {
      for (let n = 3; n <= 10; n++) {
        const muets = t.partie(n);
        muets.finir();
        const rapides = t.partie(n);
        parfaits(rapides);
        for (const p of [muets, rapides]) {
          expect(explosions(p), `${n} joueurs`).toHaveLength(n - 1);
          expect(p.temps, `${n} joueurs`).toBeGreaterThan(35_000);
          expect(p.temps, `${n} joueurs`).toBeLessThan(400_000);
          expect(p.finJeuA - p.maintenant).toBeGreaterThan(60_000);
        }
      }
    },
    "phase raccourcie par le moteur : tout raccourcit d’autant, et la partie finit seule avant la coupure": (t) => {
      for (const n of [4, 8, 10]) {
        const p = t.partie(n, { dureeJeuMs: 20_000 });
        p.finir();
        expect(explosions(p), `${n} joueurs`).toHaveLength(n - 1);
        expect(p.temps, `${n} joueurs`).toBeLessThan(18_000);
      }
    },
    "l’explosion dure 4 s, puis la bombe repart": (t) => {
      const p = t.partie(5);
      jusquaMode(p, "boum");
      const a = p.maintenant;
      p.avancer(3_800);
      expect(tele(p).mode).toBe("boum");
      jusquaTour(p);
      expect(p.maintenant - a).toBeLessThanOrEqual(4_200);
    },
  },

  secret: {
    "l’heure de l’explosion n’est dans aucune vue : aucune heure, aucune durée, aucun champ de plus": (t) => {
      const cles = new Set<string>();
      for (const [n, humains] of [[3, 3], [8, 0]] as const) {
        const p = t.partie(n, { graine: 5, humains });
        p.finir();
        for (const { vue, sousPhase } of p.vues) {
          if (sousPhase !== "jeu") continue;
          for (const x of contenu(vue, cles).nombres) expect(Math.abs(x)).toBeLessThan(1_000);
          const v = vue as Jeu;
          expect(v.tension).toBeGreaterThanOrEqual(0);
          expect(v.tension).toBeLessThanOrEqual(1);
        }
      }
      const connues = "etape mode tour joueurs joueurId place mots lettres actifId frappe fait n type mot raison elimine exemple pourquoi inExtremis tension combo duel entrainement souffle souffles aMoi avantMoi debout".split(" ");
      expect([...cles].filter((c) => !connues.includes(c))).toEqual([]);
    },
    "la panique annonce l’explosion sans dire quand : de 5 s à plus de 12 s, et la tension touche 1 à un moment imprévisible": (t) => {
      const [paniques, aBloc]: [number[], number[]] = [[], []];
      for (let graine = 1; graine <= 30; graine++) {
        const p = t.partie(3 + (graine % 6), { humains: 0, graine });
        p.finir();
        for (const { vues, boumA } of bombes(p)) {
          paniques.push(boumA - vues.find((v) => v.tension >= SAUTER_PANIQUE)!.a);
          aBloc.push(boumA - (vues.find((v) => v.tension === 1)?.a ?? boumA));
        }
      }
      for (const l of [paniques, aBloc]) l.sort((x, y) => x - y);
      const part = (l: number[], q: number): number => l[Math.floor(l.length * q)]!;
      expect(paniques.length).toBeGreaterThan(80);
      expect(paniques[0]).toBeGreaterThanOrEqual(4_400);
      expect(part(paniques, 0.9) - part(paniques, 0.1)).toBeGreaterThan(4_000);
      expect(part(aBloc, 0.1)).toBeLessThan(800);
      expect(part(aBloc, 0.9)).toBeGreaterThan(3_000);
    },
    "aucune vue ne contient un mot valable pas encore dit, sauf ce que le joueur est en train de taper": (t) => {
      let lus = 0;
      const textes = (v: unknown, cle = ""): string[] =>
        typeof v === "string" ? (cle === "lettres" ? [] : [v]) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => textes(x, k)) : [];
      for (const n of [3, 5, 8]) for (let graine = 1; graine <= 4; graine++) {
        const p = t.partie(n, { humains: 0, graine });
        p.finir();
        const connus = new Set<string>();
        for (const x of p.vues) {
          const v = x.vue as Jeu;
          if (x.sousPhase !== "jeu" || v.etape !== "jeu") continue;
          if (v.fait?.type === "valide") connus.add(v.fait.mot);
          // Donné après coup : les lettres ont changé, il ne sert plus à personne.
          if (v.fait?.type === "boum" || v.fait?.type === "passe") connus.add(v.fait.exemple);
          for (const mot of textes(v)) {
            lus++;
            if (!/^[A-Z]{2,}$/.test(mot) || !mot.includes(v.lettres) || mot === v.frappe || connus.has(mot)) continue;
            expect(existe(mot), `${mot} pour ${v.lettres}`).toBe(false);
          }
        }
      }
      expect(lus).toBeGreaterThan(10_000);
    },
    "le mot attendu n’arrive sur aucun écran avant l’explosion": (t) => {
      const p = t.partie(3);
      // Au deuxième tour de table : la bombe ne passe plus toute seule.
      jouer(p, () => enTour(p) && faits(p).length === 3);
      const { tour } = tele(p);
      const reponse = p.reponse<string>();
      p.envoyer(actif(p), { tour, frappe: "XYLOPHONE" });
      p.jusqua(() => {
        if (!enTour(p)) return true;
        for (const cible of ["tele", ...p.joueurs]) expect(JSON.stringify(p.vue(cible))).not.toContain(reponse);
        return false;
      }, "l’explosion");
      expect(tele(p).fait).toMatchObject({ type: "boum", exemple: reponse });
    },
  },

  rendu: {
    "la télé montre les lettres de la bombe, tous les joueurs, et à qui c’est": async (t) => {
      const p = t.partie(4);
      const { lettres } = jusquaTour(p);
      const texte = await p.ecran("tele");
      expect(texte.replace(/\s/g, "")).toContain(lettres);
      for (const j of p.etat.joueurs) expect(texte).toContain(j.pseudo);
      expect(texte).toMatch(/Au tour d/);
    },
    "le téléphone de celui qui a la bombe montre ses lettres et un clavier ; celui des autres aussi, à qui c’est en plus": async (t) => {
      const p = t.partie(3);
      const { lettres, actifId } = jusquaTour(p);
      const autre = p.joueurs.find((id) => id !== actifId)!;
      for (const id of [actifId!, autre]) {
        const texte = (await p.ecran(id)).replace(/\s/g, "");
        expect(texte).toContain(lettres);
        for (const touche of "AZERTYUIOPQSDFGHJKLMWXCVBN") expect(texte).toContain(touche);
      }
      expect(await p.ecran(actifId!)).toMatch(/À toi/);
      expect(await p.ecran(autre)).toContain(p.etat.joueurs.find((j) => j.id === actifId)!.pseudo);
    },
    "le téléphone d’un éliminé montre sa place et le bouton « Souffler »": async (t) => {
      const p = t.partie(4);
      jusquaMode(p, "boum");
      const saute = actif(p);
      jusquaTour(p);
      const texte = await p.ecran(saute);
      expect(texte).toContain("Souffler");
      expect(texte).toContain("4e");
    },
    "l’écran final montre les joueurs dans l’ordre et leurs mots": async (t) => {
      const p = t.partie(3);
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id === "j2", 1_000);
      const texte = await p.ecran("tele");
      const ou = p.classement.map((id) => texte.indexOf(p.etat.joueurs.find((j) => j.id === id)!.pseudo));
      expect(ou.every((x, i) => x >= 0 && (i === 0 || x > ou[i - 1]!))).toBe(true);
      expect(texte).toContain(String(p.vue<Tele<"resultats">>("tele").classement[0]!.mots));
    },
  },
});

function verifierTable(p: PartieEssai, n: number): void {
  const { joueurs } = jusquaTour(p);
  expect(joueurs).toHaveLength(n);
  const vus = new Set<string>();
  const ordre = joueurs.map((j) => j.joueurId);
  for (let i = 0; i < n; i++) {
    const depart = ordre.indexOf(actif(p));
    for (const [k, id] of ordre.entries()) expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ avantMoi: (k - depart + n) % n, aMoi: k === depart, debout: n });
    vus.add(actif(p));
    envoyerMot(p);
  }
  expect([...vus].sort()).toEqual([...p.joueurs].sort());
  parfaits(p);
  expect(new Set(p.classement).size).toBe(n);
}

describe("« Ça va sauter » : la tension, calcul pur", () => {
  const humeurs = Array.from({ length: 40 }, (_, k) => {
    let x = k * 7919 + 1;
    return tirerHumeur(() => (x = (x * 48271) % 2147483647) / 2147483647);
  });
  const pas = Array.from({ length: 21 }, (_, i) => i / 20);

  it("la cadence compte les mots des dix dernières secondes, et plafonne", () => {
    expect(cadence([], 50_000)).toBe(0);
    expect(cadence([10_000, 39_000], 50_000)).toBe(0);
    expect(cadence([41_000, 45_000, 49_000], 50_000)).toBeCloseTo(3 / CADENCE_MAX);
    expect(cadence(Array.from({ length: 30 }, (_, i) => 41_000 + i * 200), 50_000)).toBe(1);
  });

  const combustion = { meche: 50_000, repit: 3_500, secheresse: 10_000 };

  it("monte avec la chaleur, avec la cadence et avec le fond, sans jamais atteindre la panique avant le point de non-retour", () => {
    for (const h of humeurs) {
      const montee = pas.map((c) => tensionMontante(c, 0, 0, h));
      expect(montee[0]).toBe(0);
      expect(montee.every((x, i) => i === 0 || x >= montee[i - 1]!)).toBe(true);
      for (const c of [0.1, 0.4, 0.7]) {
        expect(tensionMontante(c, 1, 0, h)).toBeGreaterThan(tensionMontante(c, 0, 0, h));
        expect(tensionMontante(c, 0, 0.3, h)).toBeGreaterThan(tensionMontante(c, 0, 0, h));
      }
      expect(tensionMontante(1, 1, 0.34, h)).toBeLessThan(SAUTER_PANIQUE);
    }
  });

  it("passé le point de non-retour, elle file de la panique à 1, et l’atteint au plus tard à l’explosion", () => {
    for (const h of humeurs) {
      const montee = pas.map((e) => tensionPanique(e, h));
      expect(montee[0]).toBe(SAUTER_PANIQUE);
      expect(montee.every((x, i) => i === 0 || x >= montee[i - 1]!)).toBe(true);
      expect(montee.at(-1)).toBe(1);
      expect(tensionPanique(3, h)).toBe(1);
    }
  });

  it("garder la bombe la chauffe de plus en plus vite, et le point de non-retour se calcule au plus juste", () => {
    const parSeconde = [1, 5, 9].map((s) => chauffe((s + 1) * 1000, combustion) - chauffe(s * 1000, combustion));
    expect(parSeconde[1]).toBeGreaterThan(parSeconde[0]!);
    expect(parSeconde[2]).toBeGreaterThan(parSeconde[1]!);
    for (const c of [0, 0.3, 0.8, 0.99]) expect(c + chauffe(avantNonRetour(c, combustion), combustion)).toBeCloseTo(1, 6);
    expect(avantNonRetour(1, combustion)).toBe(0);
  });

  it("à chaleur égale, deux bombes ne montrent pas la même tension", () => {
    const ecart = (vues: number[]): number => Math.max(...vues) - Math.min(...vues);
    expect(ecart(humeurs.map((h) => tensionMontante(0.5, 0.4, 0, h)))).toBeGreaterThan(0.08);
    expect(ecart(humeurs.map((h) => tensionPanique(0.6, h)))).toBeGreaterThan(0.03);
  });
});

describe("« Ça va sauter » : l’heure de l’explosion reste secrète", () => {
  it("deux bombes qui sautent à des heures différentes donnent les mêmes vues, jusqu’à la seconde où la première saute", () => {
    // Le même jeu, mais le minuteur de l’explosion dure plus ou moins : si une vue en disait quoi que ce soit, elle changerait.
    const avecBombe = (rallongeMs: number): ModuleMiniJeu => ({
      ...caVaSauter,
      creer: (ctx) => caVaSauter.creer({ ...ctx, horloge: { maintenant: () => ctx.horloge.maintenant(), apres: (ms, suite) => ctx.horloge.apres(ms > 8_000 && ms !== SAUTER_PREMIER_TOUR_MS ? ms + rallongeMs : ms, suite) } }),
    });
    for (let graine = 1; graine <= 20; graine++) {
      const [courte, longue] = [0, 4_000].map((ms) => new PartieEssai(avecBombe(ms), 4, { graine })) as [PartieEssai, PartieEssai];
      courte.jusqua(() => tele(courte).etape === "jeu" && tele(courte).mode === "boum", "l’explosion");
      const heure = courte.maintenant;
      longue.avancer(heure - longue.maintenant);
      const jusque = (p: PartieEssai) => p.vues.filter((v) => v.a < heure - 100);
      expect(jusque(longue)).toEqual(jusque(courte));
      expect(tele(longue).mode).toBe("tour");
    }
  });
});

describe("« Ça va sauter » : l’entraînement", () => {
  it("chacun a la bombe une fois, avec des lettres très faciles ; la tension grimpe ; une explosion pour de faux ; 90 s au plus", () => {
    const faciles = new Set(LETTRES.slice(0, Math.ceil(LETTRES.length * 0.1) + 1).map(([l]) => l));
    for (const n of [3, 5, 8]) for (const muets of [true, false]) {
      const p = new PartieEssai(caVaSauter, n, { entrainement: true, graine: n });
      if (muets) p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin de l’essai");
      else parfaits(p, 3_000);
      expect(p.temps, `${n} joueurs`).toBeLessThan(90_000);
      const tours = passages(p);
      // Chacun une fois, puis le premier de nouveau : c’est chez lui qu’elle saute, pour de faux.
      expect(tours.slice(0, n).map((x) => x.id).sort()).toEqual([...p.joueurs].sort());
      expect(tours.slice(n)).toMatchObject([{ id: tours[0]!.id, saute: true }]);
      expect(tours.every((x) => faciles.has(x.lettres))).toBe(true);
      const boums = explosions(p);
      expect(boums).toHaveLength(1);
      expect(boums[0]).toMatchObject({ elimine: false });
      expect(vuesJeu(p).every((v) => v.entrainement && v.joueurs.every((j) => j.place === null))).toBe(true);
      expect(Math.max(...tours[0]!.tensions.map((x) => x.t))).toBeLessThan(0.4);
      expect(tours.at(-1)!.tensions.at(-1)!.t).toBeGreaterThan(SAUTER_PANIQUE);
      expect(faits(p).filter((f) => f.type === (muets ? "passe" : "valide"))).toHaveLength(n);
    }
  });

  it("un joueur parti n’arrête pas l’essai", () => {
    const p = new PartieEssai(caVaSauter, 4, { entrainement: true });
    p.deconnecter("j2");
    p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin de l’essai");
    expect(passages(p).map((x) => x.id)).not.toContain("j2");
    expect(passages(p)).toHaveLength(4);
  });
});

describe("« Ça va sauter » : dictionnaire", () => {
  it("connaît pluriels, féminins, verbes conjugués, ligatures et mots composés, tous en A-Z", () => {
    for (const mot of ["Chat", "chevaux", "heureuses", "mangeassions", "finirent", "œuf", "arc-en-ciel", "aujourd’hui", "prud’hommes", "chef-d’œuvre", "presqu’île", "quelqu’un", "garçon", "centimètre", "anticonstitutionnellement"]) {
      expect(enCapitales(mot)).toMatch(/^[A-Z]+$/);
      expect(existe(enCapitales(mot)), mot).toBe(true);
    }
  });

  it("refuse noms propres, sigles, mots inventés et mots de moins de trois lettres", () => {
    for (const mot of ["", "A", "OU", "SNCF", "MARSEILLE", "XQZ", "CHATT", "AAAA", "ZZZZZZ", "chat", "\n", "CHAT\nCHIEN", "B".repeat(400)]) expect(existe(mot), mot).toBe(false);
  });

  it("chaque mot courant est au dictionnaire, et chaque suite de lettres en a plusieurs", () => {
    const courants = MOTS_COURANTS.trim().split(/\s+/).map(enCapitales);
    expect(courants.filter((m) => !existe(m))).toEqual([]);
    expect(NOMBRE_DE_MOTS).toBeGreaterThan(300_000);
    expect(LETTRES.length).toBeGreaterThan(500);
    for (const [lettres, mots] of LETTRES) {
      expect(lettres).toMatch(/^[A-Z]{2,3}$/);
      expect(mots).toBeGreaterThanOrEqual(250);
      expect(courantsAvec(lettres).length, lettres).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("« Ça va sauter » : le dictionnaire reste hors du site", () => {
  it("le code du serveur, donc le dictionnaire, n’est chargé que par les pages de développement (« jouer seul »)", () => {
    const web = join(RACINE, "apps/web/src");
    const fichiers = readdirSync(web, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    const importe = (motif: RegExp) => fichiers.filter((f) => motif.test(readFileSync(join(web, f), "utf8")));
    const versServeur = importe(/(from|import\(|require\()\s*["'](@serveur|[./]*\/server\/src)\//).filter((f) => !/\.test\.tsx?$/.test(f));
    expect(versServeur.length).toBeGreaterThan(0);
    expect(versServeur.filter((f) => !f.startsWith("dev/"))).toEqual([]);
    // Et rien n’importe ce dossier, sauf les pages « page.dev.tsx », absentes du site en production.
    const versDev = importe(/(from|import\(|require\()\s*["']\.[./]*\/dev\//).filter((f) => !f.startsWith("dev/"));
    expect(versDev.filter((f) => !/\.dev\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))).toEqual([]);
    expect(readdirSync(join(RACINE, "packages/shared/src"), { recursive: true, encoding: "utf8" }).filter((f) => f.includes("dico"))).toEqual([]);
  });
});

describe("« Ça va sauter » : 200 parties de bots", () => {
  it("toutes finissent d’elles-mêmes, en 6 minutes au plus, avec un seul debout et aucun message refusé", { timeout: 60_000 }, () => {
    for (let i = 0; i < 200; i++) {
      const n = 3 + (i % 6);
      const p = new PartieEssai(caVaSauter, n, { humains: 0, graine: 1_000 + i });
      p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
      expect(p.temps, `partie ${i}`).toBeGreaterThanOrEqual(45_000);
      expect(p.temps, `partie ${i}`).toBeLessThanOrEqual(375_000);
      expect(new Set(p.classement).size).toBe(n);
      expect(explosions(p), `partie ${i}`).toHaveLength(n - 1);
      expect(p.messages.filter((m) => m.refus !== null)).toEqual([]);
    }
  });
});
