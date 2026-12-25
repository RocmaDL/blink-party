// Tests du mini-jeu « Ça va sauter ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Le dictionnaire, les lettres et les mots courants, puis 200 parties de bots.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  longueurMeche,
  SAUTER_ALPHABET,
  SAUTER_ECHECS_MEMES_LETTRES,
  SAUTER_PREMIER_TOUR_MIN_MS,
  SAUTER_TOUR_MIN_MS,
  SAUTER_VIES,
  SAUTER_VIES_MAX,
  type FaitSauter,
  type MecheSauter,
  type VueTeleCaVaSauter,
  type VueTelephoneCaVaSauter,
} from "@blink/shared";
import { caVaSauter } from "../src/mini-jeux/ca-va-sauter.js";
import { courantsAvec, enCapitales, existe, LETTRES } from "../src/mini-jeux/ca-va-sauter-dico/index.js";
import { MOTS_COURANTS } from "../src/mini-jeux/ca-va-sauter-dico/courants.js";
import { NOMBRE_DE_MOTS } from "../src/mini-jeux/ca-va-sauter-dico/mots.js";
import type { ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { RACINE } from "./conformite/criteres.js";
import { PartieEssai, verifierMiniJeu } from "./conformite/verifier.js";

type Tele<E extends VueTeleCaVaSauter["etape"]> = Extract<VueTeleCaVaSauter, { etape: E }>;
type Tel<E extends VueTelephoneCaVaSauter["etape"]> = Extract<VueTelephoneCaVaSauter, { etape: E }>;
type Jeu = Tele<"jeu">;

const LECTURE_MS = 400;
const tele = (p: PartieEssai): Jeu => p.vue<Jeu>("tele");
const enTour = (p: PartieEssai): boolean => tele(p).etape === "jeu" && tele(p).mode === "tour";
const jusquaTour = (p: PartieEssai): Jeu => (p.jusqua(() => enTour(p), "un tour"), tele(p));
const jusquaMode = (p: PartieEssai, mode: Jeu["mode"]): Jeu => (p.jusqua(() => tele(p).etape === "jeu" && tele(p).mode === mode, `le mode « ${mode} »`), tele(p));
const enManche = (p: PartieEssai): boolean => p.vue<VueTeleCaVaSauter>("tele").etape === "manche";
const jusquaManche = (p: PartieEssai): Tele<"manche"> => (p.jusqua(() => enManche(p), "la fin de la manche"), p.vue<Tele<"manche">>("tele"));
const actif = (p: PartieEssai): string => tele(p).actifId as string;
const joueur = (v: { joueurs: Jeu["joueurs"] }, id: string) => v.joueurs.find((j) => j.joueurId === id)!;
/** Envoie un mot dans le tour en cours, après le temps qu’il faut au moins pour lire les lettres. */
function envoyerMot(p: PartieEssai, mot = p.reponse<string>(), id = actif(p)): string | null {
  if (enTour(p) && p.maintenant - debutDuTour(p) < LECTURE_MS) p.avancer(LECTURE_MS);
  return p.envoyer(id, { tour: tele(p).tour, mot });
}

/** Vues de la télé pendant le jeu, avec leur heure. */
const vuesJeu = (p: PartieEssai): (Jeu & { a: number })[] =>
  p.vues.filter((v) => v.cible === "tele" && (v.vue as VueTeleCaVaSauter).etape === "jeu").map((v) => ({ ...(v.vue as Jeu), a: v.a }));
const vuesManche = (p: PartieEssai): Tele<"manche">[] => p.vues.filter((v) => v.cible === "tele" && (v.vue as VueTeleCaVaSauter).etape === "manche").map((v) => v.vue as Tele<"manche">);
/** Chaque fait une fois ; leurs numéros se suivent d’une manche à l’autre. */
const faits = (p: PartieEssai): FaitSauter[] => [...new Map(vuesJeu(p).flatMap((v) => (v.fait ? [[v.fait.n, v.fait] as const] : []))).values()];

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
/** Joue le mot attendu à chaque tour, pour les joueurs choisis, jusqu’à ce que la condition soit vraie. */
function jouer(p: PartieEssai, jusqua: () => boolean, qui: (id: string) => boolean = () => true, delaiMs = LECTURE_MS): void {
  p.jusqua(() => {
    if (jusqua() || p.etat.sousPhase !== "jeu") return true;
    if (enTour(p) && qui(actif(p)) && p.maintenant - debutDuTour(p) >= delaiMs) envoyerMot(p);
    return jusqua();
  }, "la suite des mots");
}
const parfaits = (p: PartieEssai): void => jouer(p, () => p.etat.sousPhase !== "jeu", undefined, 1_000);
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

verifierMiniJeu<VueTelephoneCaVaSauter, string>(caVaSauter, {
  parfait: ({ vue, reponse }) => (vue.etape === "jeu" && vue.aMoi ? { tour: vue.tour, mot: reponse } : null),
  choixPublics: "Chacun tape devant tout le monde : la télé montre la frappe en direct, puis le mot accepté, comme à voix haute.",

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
        expect(apres).toMatchObject({ mode: "tour", tour: avant.tour + 1, frappe: "", fait: { type: "valide", joueurId: avant.actifId, mot, vie: false } });
        expect(joueur(apres, avant.actifId!).mots).toBe(joueur(avant, avant.actifId!).mots + 1);
      }
      expect(tele(p).joueurs.map((j) => j.joueurId)).toEqual(cercle);
    },
    "mot refusé : lettres absentes, inconnu, déjà dit ; on retente autant qu’on veut": (t) => {
      const p = t.partie(3);
      jusquaTour(p);
      const id = actif(p);
      const { lettres, tour } = tele(p);
      const essayer = (mot: string, raison: string): void => {
        expect(envoyerMot(p, mot)).toBeNull();
        expect(tele(p)).toMatchObject({ tour, actifId: id, lettres, frappe: mot, fait: { type: "refus", joueurId: id, mot, raison } });
        expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, fait: { type: "refus", raison } });
      };
      essayer(["ZOO", "CHAT", "LUNDI"].find((m) => !m.includes(lettres))!, "lettres");
      for (let i = 0; i < 4; i++) essayer(`${lettres}XQZ${"K".repeat(i)}`, "inconnu");
      const dits = [p.reponse<string>()];
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p).tour).toBe(tour + 1);
      // Plus loin dans la même manche, les lettres du moment sont dans un mot déjà dit.
      while (!dits.some((m) => m.includes(tele(p).lettres))) {
        dits.push(p.reponse<string>());
        envoyerMot(p);
        p.avancer(100);
      }
      expect(envoyerMot(p, dits.find((m) => m.includes(tele(p).lettres)))).toBeNull();
      expect(tele(p)).toMatchObject({ manche: { numero: 1 }, fait: { type: "refus", raison: "deja_dit" } });
    },
    "explosion : une vie en moins, les mêmes lettres au suivant, deux échecs au plus, et aucun mot donné": (t) => {
      const p = t.partie(3);
      const lettres: string[] = [];
      for (let i = 0; i < 4; i++) {
        const avant = jusquaTour(p);
        lettres.push(avant.lettres);
        const boum = jusquaMode(p, "boum");
        expect(boum.fait).toEqual({ n: expect.any(Number), type: "boum", joueurId: avant.actifId, elimine: joueur(avant, avant.actifId!).vies === 1 });
        expect(boum).toMatchObject({ frappe: "", meche: null });
        expect(joueur(boum, avant.actifId!).vies).toBe(joueur(avant, avant.actifId!).vies - 1);
      }
      expect(SAUTER_ECHECS_MEMES_LETTRES).toBe(2);
      expect([lettres[0] === lettres[1], lettres[1] === lettres[2], lettres[2] === lettres[3]]).toEqual([true, false, true]);
    },
    "un mot valable tapé mais pas envoyé avant l’explosion : la table l’a lu, le suivant ne peut pas le recopier": (t) => {
      const p = t.partie(3);
      const avant = jusquaTour(p);
      const mot = p.reponse<string>();
      p.envoyer(avant.actifId!, { tour: avant.tour, frappe: mot });
      expect(tele(p).frappe).toBe(mot);
      expect(jusquaMode(p, "boum").frappe).toBe("");
      expect(jusquaTour(p).lettres).toBe(avant.lettres);
      p.avancer(LECTURE_MS);
      envoyerMot(p, mot);
      expect(tele(p).fait).toMatchObject({ type: "refus", raison: "deja_dit" });
    },
    "la mèche brûle sans jamais repousser, la même à la télé et sur les téléphones ; la bombe saute au moins 1 s après": (t) => {
      let transmisesDedans = 0;
      for (const n of [3, 5, 8]) {
        for (let graine = 1; graine <= 4; graine++) {
          const p = t.partie(n, { humains: 0, graine });
          p.finir();
          let mode = "";
          let vue: { meche: MecheSauter; a: number } | null = null;
          for (const x of p.vues) {
            const v = x.vue as Jeu;
            if (x.sousPhase !== "jeu" || v.etape !== "jeu") continue;
            if (x.cible !== "tele") {
              if (vue && x.a === vue.a) expect(v.meche).toEqual(vue.meche);
              continue;
            }
            if (v.mode !== "tour") {
              expect(v.meche).toBeNull();
              if (v.mode === "boum" && mode === "tour") expect(x.a - vue!.meche.finA).toBeGreaterThanOrEqual(995);
              vue = null;
            } else {
              const m = v.meche!;
              if (mode !== "tour") expect(m).toMatchObject({ reste: 1, debutA: x.a });
              else {
                const avant = longueurMeche(vue!.meche, x.a);
                expect(longueurMeche(m, x.a)).toBeLessThanOrEqual(avant);
                expect(longueurMeche(m, x.a)).toBeGreaterThanOrEqual(avant - 0.001);
                if (m.reste === 0 && m !== vue!.meche) transmisesDedans++;
              }
              vue = { meche: m, a: x.a };
            }
            mode = v.mode;
          }
        }
      }
      expect(transmisesDedans).toBeGreaterThan(0);
    },
    "premier passage de la manche : au moins 7 s et des lettres faciles, même après une explosion": (t) => {
      const faciles = new Set(LETTRES.slice(0, Math.ceil(LETTRES.length * 0.2) + 1).map(([l]) => l));
      for (const n of [3, 8]) {
        for (let graine = 1; graine <= 4; graine++) {
          const p = t.partie(n, { humains: 0, graine });
          p.finir();
          let manche = 0;
          let recue = 0;
          let premier = false;
          let tour = 0;
          let servis = new Set<string>();
          for (const x of p.vues) {
            const v = x.vue as Jeu;
            if (x.cible !== "tele" || x.sousPhase !== "jeu" || v.etape !== "jeu") continue;
            if (v.manche.numero !== manche) [manche, servis] = [v.manche.numero, new Set()];
            if (v.mode === "tour" && v.tour !== tour) {
              [tour, recue, premier] = [v.tour, x.a, !servis.has(v.actifId!)];
              servis.add(v.actifId!);
              if (premier) expect(faciles.has(v.lettres), v.lettres).toBe(true);
            }
            if (v.mode === "boum") expect(x.a - recue).toBeGreaterThanOrEqual((premier ? SAUTER_PREMIER_TOUR_MIN_MS : SAUTER_TOUR_MIN_MS) - 5);
          }
        }
      }
    },
    "in extremis : le mot trouvé la flamme déjà dedans, compté dans le sang-froid ; duel : plus que deux en vie": (t) => {
      let sauvetages = 0;
      for (const n of [3, 8]) {
        const p = t.partie(n, { humains: 0, graine: 5 });
        p.finir();
        const compte = new Map<string, number>();
        let finA = 0;
        let n0 = 0;
        for (const x of p.vues) {
          const v = x.vue as Jeu;
          if (x.cible !== "tele" || x.sousPhase !== "jeu" || v.etape !== "jeu") continue;
          expect(v.duel).toBe(v.joueurs.filter((j) => j.vies > 0).length === 2);
          if (v.fait?.type === "valide" && v.fait.n !== n0) {
            expect(v.fait.inExtremis).toBe(x.a >= finA);
            if (v.fait.inExtremis) compte.set(v.fait.joueurId, (compte.get(v.fait.joueurId) ?? 0) + 1);
          }
          n0 = v.fait?.n ?? n0;
          finA = v.meche?.finA ?? finA;
        }
        for (const l of p.vue<Tele<"resultats">>("tele").classement) {
          expect(l.sangFroid).toBe(compte.get(l.joueurId) ?? 0);
          expect(p.vue<Tel<"resultats">>(l.joueurId).sangFroid).toBe(l.sangFroid);
          sauvetages += l.sangFroid;
        }
      }
      expect(sauvetages).toBeGreaterThan(0);
    },
    "la bombe court d’un joueur à l’autre, et laisse toujours au moins cinq secondes à celui qui la reçoit": (t) => {
      for (const graine of [1, 2, 3, 4]) {
        // Personne ne répond : la première bombe dure de 7 à 31 s.
        const muets = t.partie(3, { graine });
        jusquaTour(muets);
        const debut = muets.maintenant;
        jusquaMode(muets, "boum");
        expect(muets.maintenant - debut).toBeGreaterThanOrEqual(SAUTER_PREMIER_TOUR_MIN_MS - 5);
        expect(muets.maintenant - debut).toBeLessThanOrEqual(31_100);
        // Tout le monde répond en 4,6 s pendant 40 s, puis plus personne : la bombe attendait, elle laisse 5 s et saute.
        const p = t.partie(3, { graine });
        jusquaTour(p);
        const depart = p.maintenant;
        jouer(p, () => p.maintenant - depart > 40_000, undefined, 4_600);
        const recue = debutDuTour(p);
        expect(faits(p).some((f) => f.type === "boum")).toBe(false);
        jusquaMode(p, "boum");
        expect(p.maintenant - recue).toBeGreaterThanOrEqual(SAUTER_TOUR_MIN_MS - 5);
        expect(p.maintenant - recue).toBeLessThanOrEqual(SAUTER_TOUR_MIN_MS + 2_100);
      }
    },
    "toutes les lettres de l’alphabet employées : une vie de plus, trois au plus, et l’alphabet repart de zéro": (t) => {
      const p = t.partie(3);
      const dits = new Set<string>();
      let complets = 0;
      let bonus = 0;
      jusquaTour(p);
      for (let i = 0; i < 1_500 && complets < 8 && enTour(p); i++) {
        const avant = tele(p);
        // Des joueurs malins : le mot qui apporte le plus de lettres nouvelles.
        const deja = joueur(avant, avant.actifId!).lettres;
        const apport = (m: string): number => new Set([...m].filter((l) => SAUTER_ALPHABET.includes(l) && !deja.includes(l))).size;
        const mot = courantsAvec(avant.lettres).filter((m) => !dits.has(m)).reduce((x, y) => (apport(y) > apport(x) ? y : x));
        dits.add(mot);
        envoyerMot(p, mot);
        const [a, b] = [joueur(avant, avant.actifId!), joueur(tele(p), avant.actifId!)];
        const employees = new Set([...a.lettres, ...[...mot].filter((l) => SAUTER_ALPHABET.includes(l))]);
        const complet = employees.size === SAUTER_ALPHABET.length;
        const vie = complet && a.vies < SAUTER_VIES_MAX;
        expect(b.lettres).toBe(complet ? "" : [...employees].sort().join(""));
        expect(b.vies).toBe(a.vies + (vie ? 1 : 0));
        expect(tele(p).fait).toMatchObject({ type: "valide", vie });
        p.avancer(100);
        complets += complet ? 1 : 0;
        bonus += vie ? 1 : 0;
      }
      // Plus d’alphabets complets que de vies gagnées : le plafond a joué.
      expect(complets).toBe(8);
      expect(bonus).toBeGreaterThanOrEqual(1);
      expect(bonus).toBeLessThanOrEqual(3);
    },
    "dernier en vie : il gagne la manche, et les éliminés ont leur place dans l’ordre": (t) => {
      const p = t.partie(4);
      expect(jusquaTour(p).joueurs.map((j) => j.vies)).toEqual([SAUTER_VIES, SAUTER_VIES, SAUTER_VIES, SAUTER_VIES]);
      jouer(p, () => enManche(p), (id) => id === "j3", 1_000);
      const m = jusquaManche(p);
      const elimines = faits(p).flatMap((f) => (f.type === "boum" && f.elimine ? [f.joueurId] : []));
      expect(elimines).toHaveLength(3);
      expect(m.gagnantId).toBe("j3");
      expect(m.gains.map((g) => g.joueurId)).toEqual(["j3", ...elimines.reverse()]);
      expect(joueur(m, "j3").place).toBe(1);
    },
  },

  score: {
    "les points de chaque manche s’ajoutent, et le classement final les suit": (t) => {
      const p = t.partie(4, { humains: 0, graine: 3 });
      p.finir();
      const manches = vuesManche(p);
      expect(manches.length).toBeGreaterThan(1);
      const total = new Map(p.joueurs.map((id) => [id, 0]));
      for (const m of manches) {
        for (const [i, g] of m.gains.entries()) {
          expect(m.manche.double).toBe(m.derniere);
          expect([0, (4 - i) * (m.derniere ? 2 : 1)]).toContain(g.gain);
          total.set(g.joueurId, total.get(g.joueurId)! + g.gain);
        }
        for (const j of m.joueurs) expect(j.points).toBe(total.get(j.joueurId));
      }
      const { classement } = p.vue<Tele<"resultats">>("tele");
      expect(classement.map((l) => [l.joueurId, l.points])).toEqual(p.classement.map((id) => [id, total.get(id)]));
      expect(classement.map((l) => l.points)).toEqual([...total.values()].sort((a, b) => b - a));
      for (const [i, l] of classement.entries()) expect(p.vue(l.joueurId)).toMatchObject({ etape: "resultats", rang: i + 1, points: l.points, mots: l.mots });
    },
    "la dernière manche compte double, et c’est annoncé avant qu’elle commence": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n, { humains: 0, graine: 4 });
        p.finir();
        const manches = vuesManche(p);
        const departs = vuesJeu(p).filter((v) => v.mode === "depart");
        expect(departs.map((v) => [v.manche.titre, v.manche.double])).toEqual(manches.map((_, i) => (i === manches.length - 1 ? ["Dernière manche", true] : [`Manche ${i + 1}`, false])));
        for (const m of manches) expect(m.gains[0]!.gain).toBe(n * (m.derniere ? 2 : 1));
        for (const { cible, vue } of p.vues) if (cible === "j1" && (vue as Tel<"jeu">).manche) expect((vue as Tel<"jeu">).manche.double).toBe((vue as Tel<"jeu">).manche.titre === "Dernière manche");
      }
    },
    "le dernier en vie qui n’a jamais eu la bombe marque ses points ; les autres muets, zéro": (t) => {
      let jamaisServis = 0;
      for (let graine = 1; graine <= 30; graine++) {
        const p = t.partie(3, { graine });
        p.finir();
        const servis = new Set<string>();
        for (const { cible, vue, sousPhase } of p.vues) {
          const v = vue as Jeu | Tele<"manche">;
          if (cible !== "tele" || sousPhase !== "jeu") continue;
          if (v.etape === "jeu" && v.mode === "depart") servis.clear();
          else if (v.etape === "jeu" && v.actifId) servis.add(v.actifId);
          if (v.etape !== "manche") continue;
          const gagnant = servis.has(v.gagnantId) ? null : v.gagnantId;
          if (gagnant) jamaisServis++;
          for (const g of v.gains) expect(g.gain).toBe(g.joueurId === gagnant ? 3 * (v.derniere ? 2 : 1) : 0);
        }
      }
      expect(jamaisServis).toBeGreaterThan(0);
    },
    "sans un mot trouvé, zéro point ; celui qui joue seul finit premier": (t) => {
      const p = t.partie(3);
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id === "j2", 1_000);
      expect(p.classement[0]).toBe("j2");
      const lignes = p.vue<Tele<"resultats">>("tele").classement;
      expect(lignes[0]!.points).toBe(3 * (vuesManche(p).length + 1));
      expect(lignes.slice(1).map((l) => [l.points, l.mots, l.plusLong])).toEqual([[0, 0, ""], [0, 0, ""]]);
    },
  },

  departage: {
    "à égalité de points : le plus de mots, puis le mot le plus long": (t) => {
      let egalites = 0;
      for (let graine = 1; graine <= 12; graine++) {
        const p = t.partie(8, { humains: 0, graine });
        p.finir();
        const lignes = p.vue<Tele<"resultats">>("tele").classement;
        for (const [i, b] of lignes.entries()) {
          const a = lignes[i - 1];
          if (!a || a.points !== b.points) continue;
          if (a.mots !== b.mots) egalites++;
          expect(a.mots > b.mots || (a.mots === b.mots && a.plusLong.length >= b.plusLong.length)).toBe(true);
        }
      }
      expect(egalites).toBeGreaterThan(0);
    },
  },

  messages: {
    "un mot envoyé par un autre joueur est refusé, sa frappe est ignorée": (t) => {
      const p = t.partie(3);
      const avant = jusquaTour(p);
      const autre = p.joueurs.find((id) => id !== avant.actifId)!;
      expect(envoyerMot(p, p.reponse(), autre)).toBe("La bombe n’est pas chez toi.");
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
      const encore = tele(p);
      p.avancer(1_000);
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
    "tout ce qui n’est pas un mot en A-Z de 25 lettres au plus est refusé": (t) => {
      const p = t.partie(3);
      const avant = jusquaTour(p);
      const { tour } = avant;
      const refuses = [null, "CHAT", {}, { tour }, { tour, mot: "" }, { tour, mot: 5 }, { mot: "CHAT" }, { tour, mot: "A".repeat(26) }, { tour, frappe: "A".repeat(26) }, { tour, mot: "chat" }, { tour, mot: "ÉTÉ" }, { tour, mot: "CHAT NOIR" }, { tour, frappe: "<b>" }, { tour: 0, mot: "CHAT" }, { tour, mot: "CHAT", triche: 1 }];
      for (const message of refuses) {
        expect(p.envoyer(actif(p), message), JSON.stringify(message)).toEqual(expect.any(String));
        expect(tele(p)).toEqual(avant);
        p.avancer(200);
      }
    },
    "la frappe s’affiche en direct à la télé, et s’efface au tour suivant": (t) => {
      const p = t.partie(3);
      const { tour } = jusquaTour(p);
      for (const frappe of ["B", "BA", "BAT", "BA", ""]) {
        expect(p.envoyer(actif(p), { tour, frappe })).toBeNull();
        expect(tele(p).frappe).toBe(frappe);
      }
      p.envoyer(actif(p), { tour, frappe: "BATE" });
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
        const m = message as { tour: number; frappe?: string; mot?: string };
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
      expect(mots).toBeGreaterThan(20);
    },
    "un bot a peur : plus de mots refusés quand la flamme est dedans que quand la mèche est longue": (t) => {
      const compte = { calme: { mots: 0, refus: 0 }, peur: { mots: 0, refus: 0 } };
      for (let graine = 1; graine <= 30; graine++) {
        const p = t.partie(3 + (graine % 6), { humains: 0, graine });
        p.finir();
        let n = -1;
        let meche: MecheSauter | null = null;
        for (const v of vuesJeu(p)) {
          if (v.fait && v.fait.n !== n && (v.fait.type === "valide" || v.fait.type === "refus") && meche) {
            const longueur = longueurMeche(meche, v.a);
            const c = longueur > 0.6 ? compte.calme : longueur === 0 ? compte.peur : null;
            if (c) c.mots++;
            if (c && v.fait.type === "refus") c.refus++;
          }
          n = v.fait?.n ?? n;
          meche = v.meche;
        }
      }
      expect(Math.min(compte.calme.mots, compte.peur.mots)).toBeGreaterThan(80);
      expect(compte.peur.refus / compte.peur.mots).toBeGreaterThan(1.5 * (compte.calme.refus / compte.calme.mots));
    },
    "à huit bots, la manche est disputée : des mots, des erreurs, des explosions, et pas toujours le même gagnant": (t) => {
      const gagnants = new Set<string>();
      const compte = { valide: 0, refus: 0, boum: 0, absent: 0 };
      for (let graine = 1; graine <= 8; graine++) {
        const p = t.partie(8, { humains: 0, graine });
        p.finir();
        for (const f of faits(p)) compte[f.type]++;
        gagnants.add(p.classement[0]!);
        expect(p.vue<Tele<"resultats">>("tele").classement.filter((l) => l.points > 0).length).toBeGreaterThanOrEqual(5);
      }
      expect(gagnants.size).toBeGreaterThanOrEqual(4);
      expect(compte.valide).toBeGreaterThan(8 * 18);
      expect(compte.refus).toBeGreaterThan(8);
      expect(compte.boum).toBeGreaterThan(8 * 7);
      expect(compte.absent).toBe(0);
    },
  },

  absences: {
    "parti avec la bombe : elle passe après 2 s sans coûter de vie ; toujours absent au passage suivant, éliminé": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      const parti = actif(p);
      p.deconnecter(parti);
      p.avancer(1_900);
      expect(actif(p)).toBe(parti);
      p.avancer(200);
      expect(actif(p)).not.toBe(parti);
      expect(tele(p).fait).toMatchObject({ type: "absent", joueurId: parti });
      expect(joueur(tele(p), parti)).toMatchObject({ vies: SAUTER_VIES, place: null });
      jouer(p, () => joueur(tele(p), parti).vies === 0, (id) => id !== parti);
      expect(joueur(tele(p), parti).place).toBe(4);
      expect(faits(p).filter((f) => f.type === "boum")).toEqual([]);
      // Les autres continuent sans lui, jusqu’au bout.
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id !== parti, 1_000);
      expect(p.classement.at(-1)).toBe(parti);
    },
    "tous partis sauf un : il gagne la manche, et la suivante commence": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      for (const id of ["j1", "j2", "j4"]) p.deconnecter(id);
      jouer(p, () => enManche(p), (id) => id === "j3");
      expect(vuesManche(p)[0]).toMatchObject({ gagnantId: "j3", manche: { numero: 1 } });
      jusquaTour(p);
      expect(tele(p).manche.numero).toBe(2);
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
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, tour, vies: SAUTER_VIES });
      expect(envoyerMot(p)).toBeNull();
      expect(tele(p)).toMatchObject({ tour: tour + 1, fait: { type: "valide", joueurId: id } });
    },
    "revenu avant le passage suivant, il reste en jeu ; revenu éliminé, il rejoue à la manche suivante": (t) => {
      const p = t.partie(4);
      jusquaTour(p);
      const id = actif(p);
      p.deconnecter(id);
      p.avancer(2_100);
      p.reconnecter(id);
      jouer(p, () => enTour(p) && actif(p) === id);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, vies: SAUTER_VIES });
      p.deconnecter(id);
      jouer(p, () => joueur(tele(p), id).vies === 0, (j) => j !== id);
      p.reconnecter(id);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ etape: "jeu", vies: 0, avantMoi: null, aMoi: false });
      jouer(p, () => tele(p).etape === "jeu" && tele(p).manche.numero === 2 && enTour(p) && actif(p) === id);
      expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ aMoi: true, avantMoi: 0, place: null });
    },
  },

  bornes: {
    "à trois joueurs, chacun reçoit la bombe à son tour, et sait combien de passages l’en séparent": (t) => verifierTable(t.partie(3), 3),
    "à huit joueurs, chacun reçoit la bombe à son tour, et sait combien de passages l’en séparent": (t) => verifierTable(t.partie(8), 8),
  },

  temps: {
    "de trois à huit joueurs : un vrai dernier en vie le plus souvent, et un éliminé n’attend pas longtemps": (t) => {
      for (const [tailles, median, pire] of [[[3, 4, 5, 6], 30_000, 60_000], [[7, 8], 35_000, 75_000]] as const) {
        const attentes: number[] = [];
        for (const n of tailles) {
          let manches = 0;
          let survivant = 0;
          let lignes = 0;
          let sansMot = 0;
          for (let graine = 50; graine < 62; graine++) {
            const p = t.partie(n, { humains: 0, graine });
            p.finir();
            const elimineA = new Map<string, number>();
            let [manche, motsDe, n0] = [0, new Map<string, number>(), -1];
            for (const { cible, vue, a, sousPhase } of p.vues) {
              const v = vue as Jeu | Tele<"manche">;
              if (cible !== "tele" || sousPhase !== "jeu") continue;
              if (v.etape === "jeu" && v.mode === "depart") {
                // Tout le monde part à égalité : deux vies à la première manche jusqu’à cinq, une seule au-delà.
                const vies = new Set(v.joueurs.map((j) => j.vies));
                expect(vies.size).toBe(1);
                if (n >= 6 || v.manche.numero === 1) expect([...vies], `${n} joueurs`).toEqual([n >= 6 ? 1 : SAUTER_VIES]);
              }
              if (v.etape === "jeu" && v.manche.numero !== manche) [manche, motsDe, n0] = [v.manche.numero, new Map(), n0];
              if (v.etape === "jeu" && v.fait?.type === "valide" && v.fait.n !== n0) motsDe.set(v.fait.joueurId, (motsDe.get(v.fait.joueurId) ?? 0) + 1);
              if (v.etape === "jeu") n0 = v.fait?.n ?? n0;
              if (v.etape === "manche") {
                // Un mot trouvé juste avant la fin au temps passe droit à l’écran des points, sans vue pour lui.
                expect(v.gains.reduce((total, g) => total + g.mots - (motsDe.get(g.joueurId) ?? 0), 0)).toBeLessThanOrEqual(1);
                for (const g of v.gains) {
                  expect(g.mots).toBeGreaterThanOrEqual(motsDe.get(g.joueurId) ?? 0);
                  lignes++;
                  if (g.mots === 0) sansMot++;
                }
                manches++;
                if (v.joueurs.filter((j) => j.vies > 0).length === 1) survivant++;
              }
              for (const j of v.joueurs) {
                const cle = `${v.manche.numero}/${j.joueurId}`;
                if (v.etape === "jeu" && j.vies === 0 && !elimineA.has(cle)) elimineA.set(cle, a);
                if (v.etape === "manche" && elimineA.has(cle)) attentes.push(a - elimineA.get(cle)!);
              }
            }
          }
          // Le but est de 7 sur 10, mesuré sur 80 parties ; sur 12, le hasard compte davantage.
          expect(survivant / manches, `${n} joueurs`).toBeGreaterThanOrEqual(0.6);
          // Finir sans aucun mot doit rester l’exception : moins d’un joueur sur quatre, au hasard près.
          expect(sansMot / lignes, `${n} joueurs`).toBeLessThan(0.3);
        }
        attentes.sort((x, y) => x - y);
        expect(attentes[attentes.length >> 1]).toBeLessThan(median);
        expect(attentes.at(-1)).toBeLessThan(pire);
      }
    },
    "de trois à huit joueurs, muets ou parfaits : de 300 à 390 s de jeu": (t) => {
      for (let n = 3; n <= 8; n++) {
        for (const graine of [1, 2]) {
          const muets = t.partie(n, { graine });
          muets.finir();
          const rapides = t.partie(n, { graine });
          parfaits(rapides);
          for (const p of [muets, rapides]) {
            expect(p.temps, `${n} joueurs`).toBeGreaterThanOrEqual(300_000);
            expect(p.temps, `${n} joueurs`).toBeLessThanOrEqual(390_000);
          }
        }
      }
    },
    "la dernière manche est annoncée et se règle avant la fin imposée, sur les vies puis les mots": (t) => {
      for (const n of [3, 5, 8]) {
        const p = t.partie(n);
        parfaits(p);
        const manches = vuesManche(p);
        expect(manches.map((m) => m.derniere)).toEqual(manches.map((_, i) => i === manches.length - 1));
        const finale = manches.at(-1)!;
        expect(finale.manche.titre).toBe("Dernière manche");
        const jeu = vuesJeu(p).filter((v) => v.manche.numero === finale.manche.numero);
        const mots = (id: string): number => joueur(finale, id).mots - joueur(jeu[0]!, id).mots;
        const ordre = finale.gains.map((g) => [joueur(finale, g.joueurId).vies, mots(g.joueurId)] as const);
        for (const [i, [vies, m]] of ordre.entries()) if (i > 0) expect(ordre[i - 1]![0] > vies || (ordre[i - 1]![0] === vies && ordre[i - 1]![1] >= m)).toBe(true);
        expect(p.finJeuA - p.maintenant).toBeGreaterThan(0);
      }
    },
  },

  secret: {
    "l’heure de l’explosion n’est dans aucune vue : aucune heure ni durée hors de la mèche, ni champ de plus": (t) => {
      const cles = new Set<string>();
      for (const [n, humains] of [[3, 3], [8, 0]] as const) {
        const p = t.partie(n, { graine: 5, humains });
        p.finir();
        for (const { vue, sousPhase, a } of p.vues) {
          if (sousPhase !== "jeu") continue;
          contenu(vue, cles);
          const { meche, ...reste } = vue as Partial<Jeu>;
          for (const x of contenu(reste).nombres) expect(Math.abs(x)).toBeLessThan(1_000);
          if (!meche) continue;
          expect(Object.keys(meche).sort()).toEqual(["debutA", "finA", "reste"]);
          expect(meche.debutA).toBeLessThanOrEqual(a);
        }
      }
      const connues = "etape mode manche numero titre double tour joueurs joueurId vies place points mots lettres actifId frappe fait n type mot vie raison elimine meche reste debutA finA duel inExtremis sangFroid aMoi avantMoi lettresFaites gagnantId gains gain derniere".split(" ");
      expect([...cles].filter((c) => !connues.includes(c))).toEqual([]);
    },
    "la flamme entrée, le délai avant l’explosion ne se devine pas : il varie, sans lien avec la mèche qu’on a vue": (t) => {
      const delais: number[] = [];
      const longueurs: number[] = [];
      for (let graine = 1; graine <= 40; graine++) {
        const p = t.partie(3 + (graine % 6), { graine });
        p.finir();
        let meche: MecheSauter | null = null;
        for (const v of vuesJeu(p)) {
          if (v.mode === "boum" && meche) {
            delais.push(v.a - meche.finA);
            longueurs.push(meche.finA - meche.debutA);
          }
          meche = v.meche;
        }
      }
      expect(delais.length).toBeGreaterThan(400);
      expect(Math.min(...delais)).toBeGreaterThanOrEqual(995);
      expect(Math.max(...delais)).toBeLessThanOrEqual(3_005);
      // Chaque quart de l’intervalle sort à peu près aussi souvent.
      for (let k = 0; k < 4; k++) {
        const part = delais.filter((d) => d >= 1_000 + 500 * k && d < 1_500 + 500 * k).length / delais.length;
        expect(part, `quart ${k + 1}`).toBeGreaterThan(0.17);
        expect(part, `quart ${k + 1}`).toBeLessThan(0.33);
      }
      const moyenne = (l: number[]): number => l.reduce((x, y) => x + y, 0) / l.length;
      const [md, ml] = [moyenne(delais), moyenne(longueurs)];
      const cov = moyenne(delais.map((d, i) => (d - md) * (longueurs[i]! - ml)));
      const lien = cov / Math.sqrt(moyenne(delais.map((d) => (d - md) ** 2)) * moyenne(longueurs.map((l) => (l - ml) ** 2)));
      expect(Math.abs(lien)).toBeLessThan(0.15);
    },
    "aucune vue ne contient un mot valable pas encore dit, sauf ce que le joueur est en train de taper": (t) => {
      let lus = 0;
      const textes = (v: unknown, cle = ""): string[] =>
        typeof v === "string" ? (["lettres", "lettresFaites"].includes(cle) ? [] : [v]) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => textes(x, k)) : [];
      for (const n of [3, 5, 8]) {
        for (let graine = 1; graine <= 5; graine++) {
          const p = t.partie(n, { humains: 0, graine });
          p.finir();
          let dits = new Set<string>();
          let manche = 0;
          let avant: Jeu | null = null;
          let recents = "";
          for (const x of p.vues) {
            const v = x.vue as Jeu;
            if (x.sousPhase !== "jeu" || v.etape !== "jeu") continue;
            if (v.manche.numero !== manche) [manche, dits] = [v.manche.numero, new Set()];
            if (x.cible === "tele") {
              if (v.fait?.type === "valide") dits.add(v.fait.mot);
              // Tapé en entier devant tout le monde, puis la bombe a sauté : il compte comme dit.
              if (v.mode === "boum" && avant?.mode === "tour" && avant.frappe.includes(avant.lettres) && existe(avant.frappe)) dits.add(avant.frappe);
              avant = v;
              recents = v.mode === "tour" ? v.frappe : "";
            }
            for (const mot of textes(v)) {
              lus++;
              if (!/^[A-Z]{2,}$/.test(mot) || !mot.includes(v.lettres) || mot === recents) continue;
              expect(existe(mot) && !dits.has(mot), `${mot} pour ${v.lettres}`).toBe(false);
            }
          }
        }
      }
      expect(lus).toBeGreaterThan(10_000);
    },
    "rien ne prévient : pendant qu’un joueur cherche, aucune vue ne part avant l’explosion": (t) => {
      const p = t.partie(5);
      for (let i = 0; i < 5; i++) {
        jusquaTour(p);
        const deja = p.vues.length;
        p.jusqua(() => !enTour(p), "l’explosion");
        expect(new Set(p.vues.slice(deja).map((v) => v.a)).size).toBe(1);
      }
    },
    "le mot attendu et la frappe des autres n’arrivent sur aucun téléphone": (t) => {
      const p = t.partie(3);
      const { tour } = jusquaTour(p);
      const reponse = p.reponse<string>();
      expect(p.envoyer(actif(p), { tour, frappe: "XYLOPHONE" })).toBeNull();
      for (const id of p.joueurs) expect(JSON.stringify(p.vue(id))).not.toContain(reponse);
      expect(JSON.stringify(p.vue("tele"))).not.toContain(reponse);
      expect(envoyerMot(p, "XYLOPHONE")).toBeNull();
      for (const id of p.joueurs) if (id !== actif(p)) expect(JSON.stringify(p.vue(id))).not.toContain("XYLOPHONE");
    },
  },

  rendu: {
    "la télé montre les lettres de la bombe et tous les joueurs": async (t) => {
      const p = t.partie(4);
      const { lettres } = jusquaTour(p);
      const texte = await p.ecran("tele");
      expect(texte.replace(/\s/g, "")).toContain(lettres);
      for (const j of p.etat.joueurs) expect(texte).toContain(j.pseudo);
    },
    "le téléphone de celui qui a la bombe montre ses lettres et un clavier": async (t) => {
      const p = t.partie(3);
      const { lettres } = jusquaTour(p);
      const texte = (await p.ecran(actif(p))).replace(/\s/g, "");
      expect(texte).toContain(lettres);
      for (const touche of "AZERTYUIOPQSDFGHJKLMWXCVBN") expect(texte).toContain(touche);
    },
    "l’écran final montre les joueurs et leur score": async (t) => {
      const p = t.partie(3);
      jouer(p, () => p.etat.sousPhase !== "jeu", (id) => id === "j2", 1_000);
      const texte = await p.ecran("tele");
      for (const j of p.etat.joueurs) expect(texte).toContain(j.pseudo);
      expect(texte).toContain(String(p.vue<Tele<"resultats">>("tele").classement[0]!.points));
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
    for (const [k, id] of ordre.entries()) expect(p.vue<Tel<"jeu">>(id)).toMatchObject({ avantMoi: (k - depart + n) % n, aMoi: k === depart });
    vus.add(actif(p));
    envoyerMot(p);
  }
  expect([...vus].sort()).toEqual([...p.joueurs].sort());
  parfaits(p);
  expect(new Set(p.classement).size).toBe(n);
}

describe("« Ça va sauter » : l’heure de l’explosion reste secrète", () => {
  it("deux bombes de durées différentes donnent les mêmes vues, jusqu’à la seconde où la première saute", () => {
    // Le même jeu, mais la bombe dure plus ou moins longtemps : si une vue en disait quoi que ce soit, elle changerait.
    const avecBombe = (rallongeMs: number): ModuleMiniJeu => ({
      ...caVaSauter,
      creer: (ctx) => caVaSauter.creer({ ...ctx, horloge: { maintenant: () => ctx.horloge.maintenant(), apres: (ms, suite) => ctx.horloge.apres(ms >= 8_000 ? ms + rallongeMs : ms, suite) } }),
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

  it("les lettres deviennent plus rares au fil de la partie", () => {
    const rang = new Map(LETTRES.map(([l], i) => [l, i]));
    const debut: number[] = [];
    const fin: number[] = [];
    for (let graine = 1; graine <= 10; graine++) {
      const p = new PartieEssai(caVaSauter, 4, { humains: 0, graine });
      p.finir();
      const vues = vuesJeu(p);
      const rangs = (l: typeof vues): number[] => [...new Map(l.map((v) => [v.tour, rang.get(v.lettres)!])).values()];
      // Dès le premier éliminé, la panique : les lettres rares arrivent, même à la première manche.
      const elimine = vues.findIndex((v) => v.joueurs.some((j) => j.vies === 0));
      debut.push(...rangs(vues.slice(0, elimine)).slice(0, 8));
      fin.push(...rangs(vues).slice(-8));
    }
    const moyenne = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
    expect(Math.max(...debut)).toBeLessThan(LETTRES.length * 0.35);
    expect(moyenne(fin)).toBeGreaterThan(moyenne(debut) * 3);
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
  it("toutes finissent, entre 300 et 390 s, avec un classement complet", { timeout: 60_000 }, () => {
    for (let i = 0; i < 200; i++) {
      const n = 3 + (i % 6);
      const p = new PartieEssai(caVaSauter, n, { humains: 0, graine: 1_000 + i });
      p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
      expect(p.temps, `partie ${i}`).toBeGreaterThanOrEqual(300_000);
      expect(p.temps, `partie ${i}`).toBeLessThanOrEqual(390_000);
      expect(new Set(p.classement).size).toBe(n);
      expect(p.messages.filter((m) => m.refus !== null)).toEqual([]);
      // La dernière manche annoncée est bien la dernière : elle compte double, et aucune ne la suit.
      expect(vuesManche(p).map((m) => m.manche.double), `partie ${i}`).toEqual(vuesManche(p).map((m) => m.derniere));
      expect(vuesManche(p).at(-1)!.manche.titre, `partie ${i}`).toBe("Dernière manche");
    }
  });
});
